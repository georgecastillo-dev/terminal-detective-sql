// Validador automático de los expedientes JSON (13 reglas de docs/level-schema.md §7)
import { createRequire } from 'node:module';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createDatabase, runQuery } from '../src/engine/sql-runner.js';
import { checkSandbox, checkDialect, tokenizeSql } from '../src/engine/dialect-guard.js';
import { detectClauses, validate } from '../src/engine/query-validator.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const levelsDir = join(root, 'src', 'data', 'levels');
const require = createRequire(import.meta.url);

const VOCAB = new Set([
  'SELECT', '*', 'AS', 'DISTINCT', 'FROM', 'WHERE', 'AND', 'OR', 'NOT', 'IN',
  'BETWEEN', 'LIKE', 'IS NULL', 'IS NOT NULL', 'ORDER BY', 'ASC', 'DESC',
  'GROUP BY', 'HAVING', 'COUNT', 'SUM', 'AVG', 'MIN', 'MAX',
]);
const VOCAB_WORDS = new Set(
  [...VOCAB].flatMap((k) => k.split(/\s+/)).filter((w) => /^[A-Z]+$/.test(w)),
);
const OPERATORS = new Set(['*', ',', '(', ')', '=', '<>', '<', '>', '<=', '>=', '%', '_']);
const FORBIDDEN_WORDS = new Set(['LIMIT', 'TOP', 'JOIN', 'INNER', 'LEFT', 'RIGHT', 'FULL', 'CROSS', 'OVER', 'UNION', 'EXCEPT', 'INTERSECT']);
const ACCENT_RE = /[áéíóúüñÁÉÍÓÚÜÑ]/;

async function loadSQL() {
  const init = require('sql.js');
  const wasmBinary = readFileSync(join(root, 'vendor', 'sql.js', 'sql-wasm.wasm'));
  return init({ wasmBinary });
}

function checkKeys(obj, required, optional, ctx, errors) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    errors.push(`${ctx}: se esperaba un objeto`);
    return false;
  }
  const allowed = new Set([...required, ...optional]);
  for (const k of required) {
    if (!(k in obj)) errors.push(`${ctx}: falta campo obligatorio "${k}"`);
  }
  for (const k of Object.keys(obj)) {
    if (!allowed.has(k)) errors.push(`${ctx}: campo extra no permitido "${k}"`);
  }
  return true;
}

function normalizeSpaces(s) {
  return s.replace(/;\s*$/, '').replace(/\s+/g, ' ').trim();
}

function checkForbiddenSql(sql, label, errors) {
  if (sql.length > 2000) errors.push(`${label}: supera 2000 caracteres`);
  if (/\[[^\]]+\]/.test(sql)) errors.push(`${label}: uso prohibido de corchetes [col]`);
  if (/\bN'/.test(sql)) errors.push(`${label}: uso prohibido de literal N'...'`);
  const tokens = tokenizeSql(sql);
  let selectCount = 0;
  for (const t of tokens) {
    if (t.type === 'dquote') errors.push(`${label}: comillas dobles prohibidas (${t.value})`);
    if (t.type === 'punct' && t.value === '||') errors.push(`${label}: operador || prohibido`);
    if (t.type === 'word' && t.upper === 'SELECT') selectCount++;
    if (t.type === 'word' && FORBIDDEN_WORDS.has(t.upper)) {
      errors.push(`${label}: cláusula/palabra prohibida "${t.upper}"`);
    }
  }
  if (selectCount !== 1) errors.push(`${label}: debe contener exactamente un SELECT (sin subconsultas)`);
  // Regla 10: patrones LIKE sin tildes
  for (let i = 0; i < tokens.length - 1; i++) {
    if (tokens[i].type === 'word' && tokens[i].upper === 'LIKE' && tokens[i + 1].type === 'string') {
      if (ACCENT_RE.test(tokens[i + 1].value)) {
        errors.push(`${label}: patrón LIKE con tildes/ñ prohibido (${tokens[i + 1].value})`);
      }
    }
  }
}

function parseOrderBy(sql) {
  const tokens = tokenizeSql(sql.replace(/;\s*$/, ''));
  let idx = -1;
  for (let i = 0; i < tokens.length - 1; i++) {
    if (tokens[i].upper === 'ORDER' && tokens[i + 1].upper === 'BY') {
      idx = i + 2;
      break;
    }
  }
  if (idx === -1) return [];
  const rest = tokens.slice(idx);
  const specs = [];
  let cur = [];
  for (const t of rest) {
    if (t.value === ',') {
      specs.push(cur);
      cur = [];
    } else {
      cur.push(t);
    }
  }
  if (cur.length) specs.push(cur);
  return specs.map((item) => {
    const col = item[0]?.value || '';
    const dir = item[1]?.upper === 'DESC' ? 'DESC' : 'ASC';
    return { column: col, direction: dir };
  });
}

function checkBlocksSolvable(sql, table, chips, label, errors) {
  const tokens = tokenizeSql(sql.replace(/;\s*$/, ''));
  const schemaSet = new Set([
    table.name.toLowerCase(),
    ...table.columns.map((c) => c.name.toLowerCase()),
    ...(chips.aliases || []).map((a) => a.toLowerCase()),
  ]);
  const opSet = new Set(chips.operators || []);
  const litSet = new Set(chips.literals || []);
  const kwSet = new Set((chips.keywords || []).map((k) => k.toUpperCase()));

  let i = 0;
  while (i < tokens.length) {
    const t = tokens[i];
    const next = tokens[i + 1];
    const next2 = tokens[i + 2];

    // Keywords multipalabra
    if (t.type === 'word' && next?.type === 'word' && next2?.type === 'word') {
      const tri = `${t.upper} ${next.upper} ${next2.upper}`;
      if (kwSet.has(tri)) { i += 3; continue; }
    }
    if (t.type === 'word' && next?.type === 'word') {
      const bi = `${t.upper} ${next.upper}`;
      if (kwSet.has(bi)) { i += 2; continue; }
    }
    if (t.type === 'word' && (kwSet.has(t.upper) || schemaSet.has(t.value.toLowerCase()))) {
      i++;
      continue;
    }
    if (t.type === 'punct' && (opSet.has(t.value) || kwSet.has(t.value))) {
      i++;
      continue;
    }
    if (t.type === 'string' && litSet.has(t.value)) {
      i++;
      continue;
    }
    if (t.type === 'number') {
      // Cubierto por el mini-teclado [ 123 ] o literals
      i++;
      continue;
    }
    errors.push(`${label}: token "${t.value}" no resoluble en modo BLOQUES (falta en suggestedChips o esquema)`);
    i++;
  }
}

function validateLevel(SQL, fileName, raw) {
  const errors = [];
  if (raw.charCodeAt(0) === 0xfeff) errors.push('archivo contiene BOM UTF-8');

  let level;
  try {
    level = JSON.parse(raw);
  } catch (e) {
    return [`JSON inválido: ${e.message}`];
  }

  // Regla 1 y 2: Forma general y metadatos
  checkKeys(
    level,
    ['levelSchemaVersion', 'id', 'order', 'slug', 'titleEs', 'clauseFocus', 'estimatedMinutes', 'narrative', 'manual', 'database', 'diligences'],
    [],
    'root',
    errors,
  );
  if (level.levelSchemaVersion !== 1) errors.push('levelSchemaVersion debe ser 1');
  const m = fileName.match(/^(\d{2})-([a-z0-9-]+)\.json$/);
  if (!m) {
    errors.push(`nombre de archivo inválido: ${fileName}`);
  } else {
    if (level.id !== m[1]) errors.push(`id "${level.id}" no coincide con prefijo "${m[1]}"`);
    if (level.order !== Number(m[1])) errors.push(`order ${level.order} no coincide con ${Number(m[1])}`);
    if (level.slug !== m[2]) errors.push(`slug "${level.slug}" no coincide con "${m[2]}"`);
  }
  if (typeof level.titleEs !== 'string' || level.titleEs.length < 4 || level.titleEs.length > 60) {
    errors.push('titleEs debe tener 4–60 caracteres');
  }
  if (!Array.isArray(level.clauseFocus) || level.clauseFocus.length < 1 || level.clauseFocus.length > 4) {
    errors.push('clauseFocus debe tener 1–4 elementos');
  } else {
    for (const c of level.clauseFocus) if (!VOCAB.has(c)) errors.push(`clauseFocus inválido: "${c}"`);
  }
  if (!Number.isInteger(level.estimatedMinutes) || level.estimatedMinutes < 5 || level.estimatedMinutes > 10) {
    errors.push('estimatedMinutes debe ser entero 5–10');
  }

  // Narrative
  if (checkKeys(level.narrative, ['briefingEs', 'closingEs'], [], 'narrative', errors)) {
    if (!level.narrative.briefingEs?.trim()) errors.push('narrative.briefingEs vacío');
    if (!level.narrative.closingEs?.trim()) errors.push('narrative.closingEs vacío');
  }

  // Manual
  const man = level.manual;
  if (checkKeys(man, ['refCode', 'titleEs', 'conceptEs', 'syntax', 'evidence'], ['tsqlNote'], 'manual', errors)) {
    if (man.refCode !== `REF-${level.id}`) errors.push(`manual.refCode debe ser REF-${level.id}`);
    if (typeof man.titleEs !== 'string' || man.titleEs.length > 60) errors.push('manual.titleEs > 60 chars');
    if (typeof man.conceptEs !== 'string' || man.conceptEs.length > 280) errors.push('manual.conceptEs > 280 chars');
    if (checkKeys(man.syntax, ['query', 'anatomy'], [], 'manual.syntax', errors)) {
      checkForbiddenSql(man.syntax.query, 'manual.syntax.query', errors);
      const qClauses = detectClauses(man.syntax.query);
      if (!Array.isArray(man.syntax.anatomy) || man.syntax.anatomy.length < 2 || man.syntax.anatomy.length > 4) {
        errors.push('manual.syntax.anatomy debe tener 2–4 entradas');
      } else {
        for (const a of man.syntax.anatomy) {
          checkKeys(a, ['keyword', 'functionEs'], [], 'manual.syntax.anatomy[]', errors);
          if (!VOCAB.has(a.keyword)) errors.push(`manual.syntax.anatomy keyword inválido: "${a.keyword}"`);
          if (!qClauses.has(a.keyword)) errors.push(`manual.syntax.anatomy keyword "${a.keyword}" no aparece en syntax.query`);
        }
      }
    }
    const ev = man.evidence;
    if (checkKeys(ev, ['captionEs', 'columns', 'rows'], ['highlightColumns'], 'manual.evidence', errors)) {
      if (!Array.isArray(ev.columns) || ev.columns.length < 2 || ev.columns.length > 4) {
        errors.push('manual.evidence.columns debe tener 2–4 columnas');
      } else {
        for (const c of ev.columns) {
          checkKeys(c, ['name', 'type'], [], 'manual.evidence.columns[]', errors);
          if (!['number', 'text', 'money'].includes(c.type)) errors.push(`evidence column type inválido: ${c.type}`);
        }
      }
      if (!Array.isArray(ev.rows) || ev.rows.length < 3 || ev.rows.length > 6) {
        errors.push('manual.evidence.rows debe tener 3–6 filas');
      } else {
        for (const r of ev.rows) {
          checkKeys(r, ['values'], ['match'], 'manual.evidence.rows[]', errors);
          if (!Array.isArray(r.values) || r.values.length !== ev.columns.length) {
            errors.push('manual.evidence.rows[].values no coincide con el número de columnas');
          }
        }
      }
      const hasMatch = ev.rows?.some((r) => r.match === true);
      const hasHl = Array.isArray(ev.highlightColumns) && ev.highlightColumns.length > 0;
      if (!hasMatch && !hasHl) errors.push('manual.evidence debe tener al menos un match:true o highlightColumns');
    }
  }

  // Regla 4, 5, 6: Database
  const dbSpec = level.database;
  if (!checkKeys(dbSpec, ['tables', 'ddl', 'dml'], [], 'database', errors)) return errors;
  if (!Array.isArray(dbSpec.tables) || dbSpec.tables.length !== 1) {
    errors.push('database.tables debe tener exactamente 1 tabla');
    return errors;
  }
  const table = dbSpec.tables[0];
  checkKeys(table, ['name', 'descriptionEs', 'columns'], [], 'database.tables[0]', errors);
  if (!/^[a-z][a-z0-9_]*$/.test(table.name)) errors.push(`nombre de tabla inválido: "${table.name}"`);
  for (const col of table.columns || []) {
    checkKeys(col, ['name', 'type', 'descriptionEs'], ['money'], `column ${col?.name}`, errors);
    if (!/^[a-z][a-z0-9_]*$/.test(col.name)) errors.push(`nombre de columna inválido: "${col.name}"`);
    if (!/^(INTEGER|REAL|VARCHAR\(\d+\))$/.test(col.type)) {
      errors.push(`tipo de columna no permitido en "${col.name}": "${col.type}"`);
    }
  }
  for (const stmt of dbSpec.ddl || []) {
    if (!/^\s*CREATE\s+TABLE\b/i.test(stmt)) errors.push(`DDL solo permite CREATE TABLE: ${stmt}`);
    if (/\b(TEXT|DEFAULT|CHECK|AUTOINCREMENT|UNIQUE)\b/i.test(stmt)) {
      errors.push(`DDL contiene restricción o tipo prohibido: ${stmt}`);
    }
  }
  for (const stmt of dbSpec.dml || []) {
    if (!/^\s*INSERT\s+INTO\b/i.test(stmt)) errors.push(`DML solo permite INSERT INTO: ${stmt}`);
  }

  let db;
  try {
    db = createDatabase(SQL, level);
  } catch (e) {
    errors.push(`error ejecutando DDL/DML en sql.js: ${e.message}`);
    return errors;
  }

  try {
    // Regla 5: PRAGMA table_info coincide con database.tables
    const info = db.exec(`PRAGMA table_info(${table.name})`)[0];
    if (!info) {
      errors.push(`tabla "${table.name}" no existe tras ejecutar DDL`);
    } else {
      const actual = info.values.map((r) => ({ name: String(r[1]), type: String(r[2]).toUpperCase() }));
      if (actual.length !== table.columns.length) {
        errors.push(`PRAGMA table_info tiene ${actual.length} columnas, JSON declara ${table.columns.length}`);
      } else {
        for (let i = 0; i < actual.length; i++) {
          if (actual[i].name !== table.columns[i].name || actual[i].type !== table.columns[i].type.toUpperCase()) {
            errors.push(`columna #${i + 1} no coincide: DDL(${actual[i].name} ${actual[i].type}) vs JSON(${table.columns[i].name} ${table.columns[i].type})`);
          }
        }
      }
    }

    // Regla 6: sin valores de texto que difieran solo por mayúsculas
    for (const col of table.columns) {
      if (!col.type.startsWith('VARCHAR')) continue;
      const res = db.exec(`SELECT DISTINCT ${col.name} FROM ${table.name} WHERE ${col.name} IS NOT NULL`)[0];
      if (!res) continue;
      const seen = new Map();
      for (const [val] of res.values) {
        const s = String(val);
        const low = s.toLowerCase();
        if (seen.has(low) && seen.get(low) !== s) {
          errors.push(`columna "${col.name}" tiene valores que difieren solo por mayúsculas: "${seen.get(low)}" vs "${s}"`);
        }
        seen.set(low, s);
      }
    }

    // Validar manual.syntax.query contra dialect-guard
    const manSb = checkSandbox(man.syntax.query);
    if (!manSb.ok) {
      errors.push(`manual.syntax.query falla sandbox: ${manSb.error.messageEs}`);
    } else {
      const manDia = checkDialect(manSb.tokens, db);
      if (manDia.error) errors.push(`manual.syntax.query falla dialect-guard: ${manDia.error.messageEs}`);
      if (manDia.warnings.length > 0) errors.push(`manual.syntax.query genera warnings: ${manDia.warnings.join('; ')}`);
    }

    // Regla 3 y 7–13: Diligences
    if (!Array.isArray(level.diligences) || level.diligences.length < 2 || level.diligences.length > 3) {
      errors.push('diligences debe tener 2 o 3 elementos');
      return errors;
    }

    const colTypes = new Map(table.columns.map((c) => [c.name.toLowerCase(), c.type.toUpperCase()]));
    const validSchemaWords = new Set([table.name.toLowerCase(), ...table.columns.map((c) => c.name.toLowerCase())]);

    for (let idx = 0; idx < level.diligences.length; idx++) {
      const d = level.diligences[idx];
      const tag = `diligence[${idx}] (${d?.id || '?'})`;
      checkKeys(
        d,
        ['id', 'objectiveEs', 'requiredClauses', 'suggestedChips', 'hints', 'expectedQuery', 'requireOrder', 'orderBy'],
        [],
        tag,
        errors,
      );
      if (d.id !== `${level.id}-D${idx + 1}`) errors.push(`${tag}: id esperado "${level.id}-D${idx + 1}"`);
      if (typeof d.objectiveEs !== 'string' || d.objectiveEs.length > 300) errors.push(`${tag}: objectiveEs > 300 chars`);

      // Hints (Regla 3, 11, 12)
      if (!Array.isArray(d.hints) || d.hints.length !== 2) {
        errors.push(`${tag}: debe tener exactamente 2 hints`);
      } else {
        checkKeys(d.hints[0], ['type', 'textEs'], [], `${tag}.hints[0]`, errors);
        checkKeys(d.hints[1], ['type', 'textEs'], [], `${tag}.hints[1]`, errors);
        if (d.hints[0].type !== 'conceptual') errors.push(`${tag}.hints[0] debe ser "conceptual"`);
        if (d.hints[1].type !== 'structural') errors.push(`${tag}.hints[1] debe ser "structural"`);

        const p2 = d.hints[1].textEs || '';
        const blanks = (p2.match(/___/g) || []).length;
        if (blanks < 1 || blanks > 3) errors.push(`${tag}: P2 debe tener 1–3 huecos "___" (tiene ${blanks})`);

        // Regla 12: esqueleto consistente
        const normP2 = normalizeSpaces(p2);
        const normExp = normalizeSpaces(d.expectedQuery || '');
        const pattern =
          '^' +
          normP2
            .split('___')
            .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
            .join('.+?') +
          '$';
        if (!new RegExp(pattern, 'i').test(normExp)) {
          errors.push(`${tag}: P2 no coincide con expectedQuery al rellenar "___"`);
        }

        // Regla 11: identificadores en P2 pertenecen al esquema o aliases
        const aliasSet = new Set((d.suggestedChips?.aliases || []).map((a) => a.toLowerCase()));
        const p2Tokens = tokenizeSql(p2.replace(/___/g, ' '));
        for (const t of p2Tokens) {
          if (t.type !== 'word') continue;
          if (VOCAB_WORDS.has(t.upper)) continue;
          const low = t.value.toLowerCase();
          if (!validSchemaWords.has(low) && !aliasSet.has(low)) {
            errors.push(`${tag}: P2 menciona identificador inexistente "${t.value}"`);
          }
        }
      }

      // Chips (Regla 1 y 11)
      const chips = d.suggestedChips;
      if (checkKeys(chips, ['keywords', 'operators', 'literals', 'aliases'], [], `${tag}.suggestedChips`, errors)) {
        for (const kw of chips.keywords || []) if (!VOCAB.has(kw)) errors.push(`${tag}: chip keyword inválido "${kw}"`);
        for (const op of chips.operators || []) if (!OPERATORS.has(op)) errors.push(`${tag}: chip operator inválido "${op}"`);
        for (const al of chips.aliases || []) {
          if (!/^[a-z][a-z0-9_]*$/.test(al)) errors.push(`${tag}: chip alias inválido "${al}"`);
        }
      }

      // Regla 7: expectedQuery pasa sandbox, dialect-guard, prohibidos y devuelve >= 1 fila
      checkForbiddenSql(d.expectedQuery, `${tag}.expectedQuery`, errors);
      const qRes = runQuery(db, d.expectedQuery);
      if (!qRes.ok) {
        errors.push(`${tag}: expectedQuery falló ejecución: ${qRes.error?.messageEs}`);
        continue;
      }
      if (qRes.warnings.length > 0) {
        errors.push(`${tag}: expectedQuery generó warnings T-SQL: ${qRes.warnings.join('; ')}`);
      }
      if (qRes.rows.length < 1) {
        errors.push(`${tag}: expectedQuery devolvió 0 filas`);
      }

      // Regla 8: requiredClauses y AVG solo sobre REAL
      const detected = detectClauses(d.expectedQuery);
      if (!Array.isArray(d.requiredClauses) || d.requiredClauses.length < 1) {
        errors.push(`${tag}: requiredClauses debe tener al menos 1 cláusula`);
      } else {
        for (const req of d.requiredClauses) {
          if (!VOCAB.has(req)) errors.push(`${tag}: requiredClause inválida "${req}"`);
          if (!detected.has(req)) errors.push(`${tag}: requiredClause "${req}" no detectada en expectedQuery`);
        }
      }
      const qTokens = tokenizeSql(d.expectedQuery);
      for (let i = 0; i < qTokens.length - 3; i++) {
        if (qTokens[i].upper === 'AVG' && qTokens[i + 1].value === '(' && qTokens[i + 2].type === 'word') {
          const colType = colTypes.get(qTokens[i + 2].value.toLowerCase());
          if (colType !== 'REAL') errors.push(`${tag}: AVG(${qTokens[i + 2].value}) debe aplicarse solo a columnas REAL`);
        }
      }

      // Regla 9: requireOrder & orderBy
      if (typeof d.requireOrder !== 'boolean') errors.push(`${tag}: requireOrder debe ser boolean`);
      if (!d.requireOrder) {
        if (!Array.isArray(d.orderBy) || d.orderBy.length !== 0) {
          errors.push(`${tag}: orderBy debe ser [] cuando requireOrder es false`);
        }
      } else {
        if (!Array.isArray(d.orderBy) || d.orderBy.length < 1) {
          errors.push(`${tag}: orderBy no puede estar vacío cuando requireOrder es true`);
        } else {
          const outCols = new Set(qRes.columns.map((c) => c.toLowerCase()));
          const parsedOrder = parseOrderBy(d.expectedQuery);
          if (parsedOrder.length !== d.orderBy.length) {
            errors.push(`${tag}: orderBy (${d.orderBy.length}) no coincide con ORDER BY de expectedQuery (${parsedOrder.length})`);
          }
          for (let j = 0; j < d.orderBy.length; j++) {
            const ob = d.orderBy[j];
            checkKeys(ob, ['column', 'direction'], [], `${tag}.orderBy[${j}]`, errors);
            if (!['ASC', 'DESC'].includes(ob.direction)) errors.push(`${tag}.orderBy[${j}].direction inválido`);
            if (!outCols.has(ob.column.toLowerCase())) {
              errors.push(`${tag}.orderBy[${j}].column "${ob.column}" no existe en la salida de expectedQuery`);
            }
            if (parsedOrder[j]) {
              if (
                parsedOrder[j].column.toLowerCase() !== ob.column.toLowerCase() ||
                parsedOrder[j].direction !== ob.direction
              ) {
                errors.push(`${tag}.orderBy[${j}] no coincide con ORDER BY de expectedQuery`);
              }
            }
          }
        }
      }

      // Autovalidación con query-validator
      const selfCheck = validate(qRes, {
        expectedResult: qRes,
        requiredClauses: d.requiredClauses,
        requireOrder: d.requireOrder,
        orderBy: d.orderBy,
      });
      if (selfCheck.verdict !== 'correct') {
        errors.push(`${tag}: validate(expectedQuery) devolvió "${selfCheck.verdict}": ${selfCheck.diagnosticsEs.join('; ')}`);
      }

      // Regla 13: resoluble en modo BLOQUES
      checkBlocksSolvable(d.expectedQuery, table, chips, tag, errors);
    }
  } finally {
    db.close();
  }

  return errors;
}

async function main() {
  const SQL = await loadSQL();
  const files = readdirSync(levelsDir).filter((f) => f.endsWith('.json')).sort();
  if (files.length !== 5) {
    console.error(`✕ Se esperaban 5 expedientes en src/data/levels/, encontrados: ${files.length}`);
    process.exit(1);
  }

  let totalErrors = 0;
  for (const file of files) {
    const raw = readFileSync(join(levelsDir, file), 'utf8');
    const errs = validateLevel(SQL, file, raw);
    if (errs.length === 0) {
      console.log(`√ ${file} — 13/13 reglas OK`);
    } else {
      totalErrors += errs.length;
      console.error(`✕ ${file} — ${errs.length} error(es):`);
      for (const e of errs) console.error(`  - ${e}`);
    }
  }

  if (totalErrors > 0) {
    console.error(`\nValidación fallida con ${totalErrors} error(es).`);
    process.exit(1);
  }
  console.log(`\n√ Todos los expedientes (${files.length}/5) cumplen el contrato levelSchemaVersion 1.`);
}

main();
