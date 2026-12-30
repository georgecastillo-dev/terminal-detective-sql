// Análisis léxico, sandbox y guardia de compatibilidad SQLite ↔ T-SQL

const MAX_SQL_LENGTH = 2000;

const BLOCKED_KEYWORDS = new Set([
  'INSERT', 'UPDATE', 'DELETE', 'DROP', 'ALTER', 'CREATE', 'REPLACE',
  'TRUNCATE', 'PRAGMA', 'ATTACH', 'DETACH', 'VACUUM', 'REINDEX',
  'BEGIN', 'COMMIT', 'ROLLBACK', 'SAVEPOINT', 'RELEASE', 'EXPLAIN', 'ANALYZE',
]);

const BLOCKED_FUNCTIONS = new Set(['LOAD_EXTENSION', 'READFILE', 'WRITEFILE']);
const AGGREGATE_FUNCTIONS = new Set(['COUNT', 'SUM', 'AVG', 'MIN', 'MAX']);

const SQL_KEYWORDS = new Set([
  'SELECT', 'DISTINCT', 'ALL', 'FROM', 'WHERE', 'GROUP', 'BY', 'HAVING',
  'ORDER', 'ASC', 'DESC', 'LIMIT', 'OFFSET', 'AS', 'AND', 'OR', 'NOT',
  'IN', 'BETWEEN', 'LIKE', 'IS', 'NULL', 'TRUE', 'FALSE', 'CASE', 'WHEN',
  'THEN', 'ELSE', 'END', 'WITH', 'TOP', 'CAST', 'EXISTS', 'UNION',
  'COUNT', 'SUM', 'AVG', 'MIN', 'MAX',
]);

/**
 * Tokeniza SQL ignorando espacios y comentarios (-- y /* *\/), respetando strings.
 * @param {string} sql
 * @returns {Array<{ type: string, value: string, upper: string }>}
 */
export function tokenizeSql(sql) {
  const tokens = [];
  let i = 0;
  const n = sql.length;

  while (i < n) {
    const ch = sql[i];

    // Espacios
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    // Comentario de línea --
    if (ch === '-' && sql[i + 1] === '-') {
      i += 2;
      while (i < n && sql[i] !== '\n') i++;
      continue;
    }

    // Comentario de bloque /* ... */
    if (ch === '/' && sql[i + 1] === '*') {
      i += 2;
      while (i < n && !(sql[i] === '*' && sql[i + 1] === '/')) i++;
      i = Math.min(n, i + 2);
      continue;
    }

    // String con comillas simples
    if (ch === "'") {
      let j = i + 1;
      while (j < n) {
        if (sql[j] === "'" && sql[j + 1] === "'") {
          j += 2;
        } else if (sql[j] === "'") {
          j++;
          break;
        } else {
          j++;
        }
      }
      const value = sql.slice(i, j);
      tokens.push({ type: 'string', value, upper: value });
      i = j;
      continue;
    }

    // Comillas dobles
    if (ch === '"') {
      let j = i + 1;
      while (j < n) {
        if (sql[j] === '"' && sql[j + 1] === '"') {
          j += 2;
        } else if (sql[j] === '"') {
          j++;
          break;
        } else {
          j++;
        }
      }
      const value = sql.slice(i, j);
      tokens.push({ type: 'dquote', value, upper: value });
      i = j;
      continue;
    }

    // Números
    if (/[0-9]/.test(ch)) {
      let j = i + 1;
      while (j < n && /[0-9.]/.test(sql[j])) j++;
      const value = sql.slice(i, j);
      tokens.push({ type: 'number', value, upper: value });
      i = j;
      continue;
    }

    // Identificadores y palabras clave
    if (/[A-Za-z_]/.test(ch)) {
      let j = i + 1;
      while (j < n && /[A-Za-z0-9_]/.test(sql[j])) j++;
      const value = sql.slice(i, j);
      tokens.push({ type: 'word', value, upper: value.toUpperCase() });
      i = j;
      continue;
    }

    // Operadores de 2 caracteres
    const two = sql.slice(i, i + 2);
    if (two === '<=' || two === '>=' || two === '<>' || two === '!=' || two === '||') {
      tokens.push({ type: 'punct', value: two, upper: two });
      i += 2;
      continue;
    }

    // Otros símbolos
    tokens.push({ type: 'punct', value: ch, upper: ch });
    i++;
  }

  return tokens;
}

/**
 * Verifica las reglas del sandbox (longitud, vacío, multi-sentencia, bloqueos).
 * @param {string} sql
 * @returns {{ ok: boolean, tokens?: Array, error?: { code: string, messageEs: string } }}
 */
export function checkSandbox(sql) {
  if (typeof sql !== 'string') {
    return { ok: false, error: { code: 'EMPTY', messageEs: 'Escribe una consulta SQL antes de ejecutar.' } };
  }

  if (sql.length > MAX_SQL_LENGTH) {
    return {
      ok: false,
      error: {
        code: 'BLOCKED_STATEMENT',
        messageEs: `La consulta supera el límite de ${MAX_SQL_LENGTH} caracteres.`,
      },
    };
  }

  const tokens = tokenizeSql(sql);
  if (tokens.length === 0) {
    return { ok: false, error: { code: 'EMPTY', messageEs: 'Escribe una consulta SQL antes de ejecutar.' } };
  }

  // Verificar múltiples sentencias (cualquier token después de ;)
  const semiIdx = tokens.findIndex((t) => t.type === 'punct' && t.value === ';');
  if (semiIdx !== -1) {
    const rest = tokens.slice(semiIdx + 1).filter((t) => !(t.type === 'punct' && t.value === ';'));
    if (rest.length > 0) {
      return {
        ok: false,
        error: {
          code: 'MULTI_STATEMENT',
          messageEs: 'Solo se permite una consulta por ejecución. Quita las sentencias adicionales.',
        },
      };
    }
  }

  // Quitar punto y coma final para el resto del análisis
  const cleanTokens = semiIdx === -1 ? tokens : tokens.slice(0, semiIdx);
  if (cleanTokens.length === 0) {
    return { ok: false, error: { code: 'EMPTY', messageEs: 'Escribe una consulta SQL antes de ejecutar.' } };
  }

  const first = cleanTokens[0];
  if (first.type === 'word' && BLOCKED_KEYWORDS.has(first.upper)) {
    return {
      ok: false,
      error: {
        code: 'BLOCKED_STATEMENT',
        messageEs: `Sentencia bloqueada (${first.upper}). En la terminal solo se permiten consultas SELECT.`,
      },
    };
  }

  // Bloquear palabras clave destructivas en cualquier posición (p. ej. WITH ... DELETE) y funciones peligrosas
  for (let i = 0; i < cleanTokens.length; i++) {
    const t = cleanTokens[i];
    if (t.type !== 'word') continue;
    if (BLOCKED_KEYWORDS.has(t.upper)) {
      return {
        ok: false,
        error: {
          code: 'BLOCKED_STATEMENT',
          messageEs: `Sentencia bloqueada (${t.upper}). En la terminal solo se permiten consultas SELECT.`,
        },
      };
    }
    if (BLOCKED_FUNCTIONS.has(t.upper) && cleanTokens[i + 1]?.value === '(') {
      return {
        ok: false,
        error: {
          code: 'BLOCKED_STATEMENT',
          messageEs: `La función ${t.value} está bloqueada por seguridad.`,
        },
      };
    }
  }

  return { ok: true, tokens: cleanTokens };
}

// Divide tokens de un SELECT de nivel superior en sus cláusulas
function splitSelectClauses(tokens) {
  const clauses = { SELECT: [], FROM: [], WHERE: [], 'GROUP BY': [], HAVING: [], 'ORDER BY': [], LIMIT: [] };
  let current = null;
  let depth = 0;

  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.value === '(') { depth++; if (current) clauses[current].push(t); continue; }
    if (t.value === ')') { depth = Math.max(0, depth - 1); if (current) clauses[current].push(t); continue; }

    if (depth === 0 && t.type === 'word') {
      if (t.upper === 'SELECT' && !current) { current = 'SELECT'; continue; }
      if (t.upper === 'FROM') { current = 'FROM'; continue; }
      if (t.upper === 'WHERE') { current = 'WHERE'; continue; }
      if (t.upper === 'GROUP' && tokens[i + 1]?.upper === 'BY') { current = 'GROUP BY'; i++; continue; }
      if (t.upper === 'HAVING') { current = 'HAVING'; continue; }
      if (t.upper === 'ORDER' && tokens[i + 1]?.upper === 'BY') { current = 'ORDER BY'; i++; continue; }
      if (t.upper === 'LIMIT') { current = 'LIMIT'; continue; }
    }
    if (current) clauses[current].push(t);
  }
  return clauses;
}

function splitByComma(tokens) {
  const items = [];
  let cur = [];
  let depth = 0;
  for (const t of tokens) {
    if (t.value === '(') depth++;
    else if (t.value === ')') depth = Math.max(0, depth - 1);
    if (depth === 0 && t.value === ',') {
      items.push(cur);
      cur = [];
    } else {
      cur.push(t);
    }
  }
  if (cur.length > 0) items.push(cur);
  return items;
}

// Inspecciona tipos de columnas de las tablas citadas en FROM
function getColumnTypes(db, fromTokens) {
  const types = new Map();
  if (!db) return types;
  for (const t of fromTokens) {
    if (t.type !== 'word' || SQL_KEYWORDS.has(t.upper)) continue;
    try {
      const res = db.exec(`PRAGMA table_info(${t.value})`);
      if (res[0]) {
        for (const row of res[0].values) {
          types.set(String(row[1]).toLowerCase(), String(row[2] || '').toUpperCase());
        }
      }
    } catch {
      // ignorar si no es un nombre de tabla válido
    }
  }
  return types;
}

// Analiza un ítem del SELECT: alias, si tiene agregado y columnas sueltas fuera de agregados
function analyzeSelectItem(item) {
  let expr = item;
  let alias = null;

  // Quitar DISTINCT / ALL inicial del primer ítem
  if (expr[0]?.type === 'word' && (expr[0].upper === 'DISTINCT' || expr[0].upper === 'ALL')) {
    expr = expr.slice(1);
  }

  // Detectar alias al final: ... AS alias
  if (expr.length >= 3 && expr[expr.length - 2].upper === 'AS' && expr[expr.length - 1].type === 'word') {
    alias = expr[expr.length - 1].value;
    expr = expr.slice(0, -2);
  } else if (
    expr.length >= 2 &&
    expr[expr.length - 1].type === 'word' &&
    !SQL_KEYWORDS.has(expr[expr.length - 1].upper) &&
    (expr[expr.length - 2].value === ')' || expr[expr.length - 2].type === 'word')
  ) {
    alias = expr[expr.length - 1].value;
    expr = expr.slice(0, -1);
  }

  let hasAggregate = false;
  let aggDepth = 0;
  let depth = 0;
  const freeCols = [];

  for (let i = 0; i < expr.length; i++) {
    const t = expr[i];
    if (t.type === 'word' && AGGREGATE_FUNCTIONS.has(t.upper) && expr[i + 1]?.value === '(') {
      hasAggregate = true;
      if (aggDepth === 0) aggDepth = depth + 1;
      continue;
    }
    if (t.value === '(') { depth++; continue; }
    if (t.value === ')') {
      if (aggDepth === depth) aggDepth = 0;
      depth = Math.max(0, depth - 1);
      continue;
    }
    if (aggDepth > 0) continue;

    if (t.type === 'word' && !SQL_KEYWORDS.has(t.upper) && expr[i + 1]?.value !== '(') {
      // Si es tabla.columna, tomar la columna
      if (expr[i + 1]?.value === '.') continue;
      freeCols.push(t.value.toLowerCase());
    }
  }

  return { alias, hasAggregate, freeCols };
}

/**
 * Revisa compatibilidad SQLite ↔ SQL Server sin costo de vida.
 * @param {Array} tokens
 * @param {object} db
 * @returns {{ error?: { code: string, messageEs: string }, warnings: string[] }}
 */
export function checkDialect(tokens, db) {
  const warnings = [];
  if (tokens[0]?.upper !== 'SELECT') return { warnings };

  const clauses = splitSelectClauses(tokens);
  const sel = clauses.SELECT;

  // 1. TOP (T-SQL no soportado en SQLite) → invalid TSQL_INCOMPATIBLE
  const topOffset = sel[0]?.upper === 'DISTINCT' || sel[0]?.upper === 'ALL' ? 1 : 0;
  if (sel[topOffset]?.upper === 'TOP') {
    return {
      error: {
        code: 'TSQL_INCOMPATIBLE',
        messageEs: '[ NOTA T-SQL ] SQLite no soporta TOP (propio de SQL Server). En estos expedientes usa consultas estándar sin TOP ni LIMIT.',
      },
      warnings,
    };
  }

  // 2. LIMIT → warning T-SQL
  if (clauses.LIMIT.length > 0) {
    warnings.push('[ NOTA T-SQL ] LIMIT funciona en SQLite, pero en SQL Server se usa TOP.');
  }

  // 3. Comillas dobles → warning T-SQL
  if (tokens.some((t) => t.type === 'dquote')) {
    warnings.push('[ NOTA T-SQL ] En SQL Server usa comillas simples para textos.');
  }

  // 4. Análisis de SELECT, alias y guardia de GROUP BY
  const items = splitByComma(sel).map(analyzeSelectItem);
  const colTypes = getColumnTypes(db, clauses.FROM);
  const aliases = new Set();
  for (const it of items) {
    if (it.alias && !colTypes.has(it.alias.toLowerCase())) {
      aliases.add(it.alias.toLowerCase());
    }
  }

  // Alias en WHERE / GROUP BY / HAVING → warning [ NOTA T-SQL ]
  const aliasWarned = new Set();
  for (const clauseName of ['WHERE', 'GROUP BY', 'HAVING']) {
    const toks = clauses[clauseName];
    for (let i = 0; i < toks.length; i++) {
      const t = toks[i];
      if (t.type !== 'word') continue;
      if (toks[i - 1]?.value === '.' || toks[i + 1]?.value === '(') continue;
      const lower = t.value.toLowerCase();
      if (aliases.has(lower) && !aliasWarned.has(`${clauseName}:${lower}`)) {
        aliasWarned.add(`${clauseName}:${lower}`);
        warnings.push(
          `[ NOTA T-SQL ] En SQL Server no puedes usar el alias "${t.value}" en ${clauseName}; usa la columna o expresión original.`,
        );
      }
    }
  }

  // Guardia de GROUP BY (T-SQL estricto)
  const hasGroupBy = clauses['GROUP BY'].length > 0;
  const hasAggregate =
    items.some((it) => it.hasAggregate) ||
    clauses.HAVING.some((t, i, arr) => t.type === 'word' && AGGREGATE_FUNCTIONS.has(t.upper) && arr[i + 1]?.value === '(');

  if (hasGroupBy || hasAggregate) {
    const groupCols = new Set();
    for (const grpItem of splitByComma(clauses['GROUP BY'])) {
      for (let i = 0; i < grpItem.length; i++) {
        const t = grpItem[i];
        if (t.type === 'word' && !SQL_KEYWORDS.has(t.upper) && grpItem[i + 1]?.value !== '.' && grpItem[i + 1]?.value !== '(') {
          groupCols.add(t.value.toLowerCase());
        }
      }
    }

    for (const it of items) {
      const aliasInGroup = it.alias && groupCols.has(it.alias.toLowerCase());
      for (const col of it.freeCols) {
        if (!groupCols.has(col) && !aliasInGroup) {
          return {
            error: {
              code: 'TSQL_INCOMPATIBLE',
              messageEs:
                'En SQL Server esto falla: toda columna del SELECT debe estar en GROUP BY o dentro de una función de agregado.',
            },
            warnings,
          };
        }
      }
    }
  }

  // 5. AVG sobre columna entera → warning T-SQL
  for (let i = 0; i < tokens.length - 3; i++) {
    if (
      tokens[i].type === 'word' &&
      tokens[i].upper === 'AVG' &&
      tokens[i + 1].value === '(' &&
      tokens[i + 2].type === 'word' &&
      tokens[i + 3].value === ')'
    ) {
      const colName = tokens[i + 2].value.toLowerCase();
      const colType = colTypes.get(colName) || '';
      if (colType.includes('INT')) {
        warnings.push(
          '[ NOTA T-SQL ] En SQL Server, AVG sobre columnas enteras trunca los decimales. Usa columnas REAL para promedios exactos.',
        );
        break;
      }
    }
  }

  return { warnings };
}
