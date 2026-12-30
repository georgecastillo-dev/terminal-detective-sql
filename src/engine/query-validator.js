// Validador pedagógico por contenido de resultados, cláusulas requeridas y orden estricto
import { tokenizeSql } from './dialect-guard.js';

const NUMERIC_TOLERANCE = 0.005;
const AGGREGATES = new Set(['COUNT', 'SUM', 'AVG', 'MIN', 'MAX']);

/**
 * Detecta las cláusulas del vocabulario presentes en una consulta SQL.
 * @param {string} sql
 * @returns {Set<string>}
 */
export function detectClauses(sql) {
  const found = new Set();
  const tokens = tokenizeSql(sql || '');

  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.type === 'punct' && t.value === '*') {
      found.add('*');
      continue;
    }
    if (t.type !== 'word') continue;

    const u = t.upper;
    const next = tokens[i + 1];
    const next2 = tokens[i + 2];

    if (u === 'IS' && next?.upper === 'NOT' && next2?.upper === 'NULL') {
      found.add('IS NOT NULL');
      i += 2;
      continue;
    }
    if (u === 'IS' && next?.upper === 'NULL') {
      found.add('IS NULL');
      i += 1;
      continue;
    }
    if (u === 'ORDER' && next?.upper === 'BY') {
      found.add('ORDER BY');
      i += 1;
      continue;
    }
    if (u === 'GROUP' && next?.upper === 'BY') {
      found.add('GROUP BY');
      i += 1;
      continue;
    }
    if (AGGREGATES.has(u)) {
      if (next?.value === '(') found.add(u);
      continue;
    }
    found.add(u);
  }

  return found;
}

function valuesEqual(a, b) {
  if (a === null || a === undefined) return b === null || b === undefined;
  if (b === null || b === undefined) return false;
  if (typeof a === 'number' && typeof b === 'number') {
    return Math.abs(a - b) <= NUMERIC_TOLERANCE;
  }
  return a === b;
}

function compareValues(a, b) {
  if (valuesEqual(a, b)) return 0;
  if (a === null || a === undefined) return -1;
  if (b === null || b === undefined) return 1;
  if (typeof a === 'number' && typeof b === 'number') return a < b ? -1 : 1;
  const sa = String(a);
  const sb = String(b);
  return sa < sb ? -1 : sa > sb ? 1 : 0;
}

// Compara dos columnas como multiconjuntos (con tolerancia numérica)
function columnsMatchAsMultiset(colA, colB) {
  if (colA.length !== colB.length) return false;
  const used = new Uint8Array(colB.length);
  for (let i = 0; i < colA.length; i++) {
    let matched = false;
    for (let j = 0; j < colB.length; j++) {
      if (!used[j] && valuesEqual(colA[i], colB[j])) {
        used[j] = 1;
        matched = true;
        break;
      }
    }
    if (!matched) return false;
  }
  return true;
}

// Compara filas proyectadas por permutación de columnas como multiconjunto
function rowsMatchAsMultiset(expRows, playerRows, perm) {
  const n = expRows.length;
  const cols = perm.length;
  const used = new Uint8Array(n);

  for (let i = 0; i < n; i++) {
    const er = expRows[i];
    let found = false;
    for (let j = 0; j < n; j++) {
      if (used[j]) continue;
      const pr = playerRows[j];
      let same = true;
      for (let c = 0; c < cols; c++) {
        if (!valuesEqual(er[c], pr[perm[c]])) {
          same = false;
          break;
        }
      }
      if (same) {
        used[j] = 1;
        found = true;
        break;
      }
    }
    if (!found) return false;
  }
  return true;
}

// Verifica si las filas del jugador cumplen el orden declarado en orderBy
function checkOrder(playerRows, expColumns, perm, orderBy) {
  const specs = orderBy.map(({ column, direction }) => {
    const idx = expColumns.findIndex((c) => c.toLowerCase() === column.toLowerCase());
    return {
      playerCol: idx === -1 ? -1 : perm[idx],
      desc: String(direction || 'ASC').toUpperCase() === 'DESC',
    };
  });

  if (specs.some((s) => s.playerCol === -1)) return false;

  for (let i = 0; i < playerRows.length - 1; i++) {
    const a = playerRows[i];
    const b = playerRows[i + 1];
    for (const { playerCol, desc } of specs) {
      const cmp = compareValues(a[playerCol], b[playerCol]);
      if (cmp === 0) continue; // empate: pasa al siguiente criterio o no penaliza
      if (desc ? cmp < 0 : cmp > 0) return false;
      break;
    }
  }
  return true;
}

/**
 * Valida el resultado del jugador contra una diligencia.
 * @param {object} result - Resultado de runQuery
 * @param {object} diligence - { expectedResult, requiredClauses, requireOrder, orderBy }
 * @returns {{ verdict: 'correct'|'wrong'|'invalid', diagnosticsEs: string[] }}
 */
export function validate(result, diligence) {
  // 1. Error de ejecución o guardia → invalid (sin costo)
  if (!result || !result.ok) {
    return {
      verdict: 'invalid',
      diagnosticsEs: [result?.error?.messageEs || 'La consulta no es válida.'],
    };
  }

  // 2. Cláusulas requeridas → invalid (sin costo)
  const required = diligence.requiredClauses || [];
  if (required.length > 0 && typeof result.sql === 'string') {
    const present = detectClauses(result.sql);
    const missing = required.filter((c) => !present.has(c.toUpperCase()));
    if (missing.length > 0) {
      return {
        verdict: 'invalid',
        diagnosticsEs: missing.map((c) => `Falta usar la cláusula ${c} en tu consulta.`),
      };
    }
  }

  const exp = diligence.expectedResult;
  const expCols = exp.columns || [];
  const expRows = exp.rows || [];
  const playerCols = result.columns || [];
  const playerRows = result.rows || [];

  // 3a. Cantidad de columnas
  if (playerCols.length !== expCols.length) {
    return {
      verdict: 'wrong',
      diagnosticsEs: [`Esperaba ${expCols.length} columnas, pero devolviste ${playerCols.length}.`],
    };
  }

  // 3b. Cantidad de filas
  if (playerRows.length !== expRows.length) {
    const diff = playerRows.length - expRows.length;
    const msg =
      diff > 0
        ? `Hay ${diff} fila${diff === 1 ? '' : 's'} de más (esperaba ${expRows.length}).`
        : `Hay ${-diff} fila${-diff === 1 ? '' : 's'} de menos (esperaba ${expRows.length}).`;
    return { verdict: 'wrong', diagnosticsEs: [msg] };
  }

  // 3c. Emparejamiento de columnas por contenido (backtracking con poda)
  const colCount = expCols.length;
  const expColData = Array.from({ length: colCount }, (_, c) => expRows.map((r) => r[c]));
  const playerColData = Array.from({ length: colCount }, (_, c) => playerRows.map((r) => r[c]));
  const candidates = expColData.map((ec) =>
    playerColData.map((pc, idx) => (columnsMatchAsMultiset(ec, pc) ? idx : -1)).filter((idx) => idx !== -1),
  );

  if (candidates.some((list) => list.length === 0)) {
    return {
      verdict: 'wrong',
      diagnosticsEs: ['Los valores devueltos no coinciden con la evidencia esperada.'],
    };
  }

  const perm = new Array(colCount);
  const usedCols = new Uint8Array(colCount);
  let multisetMatched = false;

  function search(depth) {
    if (depth === colCount) {
      if (!rowsMatchAsMultiset(expRows, playerRows, perm)) return false;
      multisetMatched = true;
      if (!diligence.requireOrder) return true;
      return checkOrder(playerRows, expCols, perm, diligence.orderBy || []);
    }
    for (const pc of candidates[depth]) {
      if (usedCols[pc]) continue;
      usedCols[pc] = 1;
      perm[depth] = pc;
      if (search(depth + 1)) return true;
      usedCols[pc] = 0;
    }
    return false;
  }

  if (search(0)) {
    return { verdict: 'correct', diagnosticsEs: [] };
  }

  if (multisetMatched && diligence.requireOrder) {
    return {
      verdict: 'wrong',
      diagnosticsEs: ['Las filas son correctas pero el orden no coincide con lo solicitado.'],
    };
  }

  return {
    verdict: 'wrong',
    diagnosticsEs: ['Los datos devueltos no coinciden con la evidencia esperada.'],
  };
}
