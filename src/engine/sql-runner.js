// Ejecutor SQL en memoria sobre sql.js con sandbox, guardia T-SQL y traducción de errores
import { checkSandbox, checkDialect } from './dialect-guard.js';
import { translateError } from './error-translator.js';

/**
 * Crea una base de datos limpia en memoria con el DDL y DML del expediente.
 * @param {object} SQL - Fábrica de sql.js inicializada
 * @param {object} level - Expediente con database.ddl y database.dml
 */
export function createDatabase(SQL, level) {
  const db = new SQL.Database();
  const { ddl = [], dml = [] } = level.database || {};
  for (const stmt of ddl) db.run(stmt);
  for (const stmt of dml) db.run(stmt);
  return db;
}

/**
 * Ejecuta una consulta SELECT del jugador bajo sandbox y guardia de dialecto.
 * @param {object} db - Instancia de sql.js Database
 * @param {string} sql - Consulta escrita por el jugador
 * @returns {{ ok: boolean, columns: string[], rows: any[][], error?: { code: string, messageEs: string }, warnings: string[], sql: string }}
 */
export function runQuery(db, sql) {
  const sandbox = checkSandbox(sql);
  if (!sandbox.ok) {
    return {
      ok: false,
      columns: [],
      rows: [],
      error: sandbox.error,
      warnings: [],
      sql: typeof sql === 'string' ? sql : '',
    };
  }

  const dialect = checkDialect(sandbox.tokens, db);
  if (dialect.error) {
    return {
      ok: false,
      columns: [],
      rows: [],
      error: dialect.error,
      warnings: dialect.warnings,
      sql,
    };
  }

  try {
    const res = db.exec(sql);
    const first = res[0];
    return {
      ok: true,
      columns: first ? first.columns : [],
      rows: first ? first.values : [],
      warnings: dialect.warnings,
      sql,
    };
  } catch (err) {
    return {
      ok: false,
      columns: [],
      rows: [],
      error: translateError(err?.message || String(err)),
      warnings: dialect.warnings,
      sql,
    };
  }
}
