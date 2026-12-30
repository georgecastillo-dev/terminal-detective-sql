import { test, describe, before } from 'node:test';
import assert from 'node:assert/strict';
import { loadSQL, testLevel } from './helpers.js';
import { createDatabase, runQuery } from '../src/engine/sql-runner.js';
import { translateError } from '../src/engine/error-translator.js';
import { validate } from '../src/engine/query-validator.js';

let SQL;
before(async () => {
  SQL = await loadSQL();
});

function run(sql) {
  const db = createDatabase(SQL, testLevel);
  try {
    return runQuery(db, sql);
  } finally {
    db.close();
  }
}

function dilig(expectedSql, extra = {}) {
  return {
    expectedResult: run(expectedSql),
    requiredClauses: ['SELECT'],
    requireOrder: false,
    orderBy: [],
    ...extra,
  };
}

describe('sql-runner: ejecución en memoria', () => {
  test('SELECT devuelve columnas, filas y contrato completo', () => {
    const r = run('SELECT nombre, sueldo FROM empleados WHERE id = 2');
    assert.equal(r.ok, true);
    assert.deepEqual(r.columns, ['nombre', 'sueldo']);
    assert.deepEqual(r.rows, [['Carmen Salgado', 9800]]);
    assert.deepEqual(r.warnings, []);
    assert.equal(r.error, undefined);
  });

  test('acepta ; final, comentarios y WITH', () => {
    assert.equal(run('SELECT 1;').ok, true);
    assert.equal(run('-- hola\nSELECT 1').ok, true);
    assert.equal(run('/* x */ SELECT 1').ok, true);
    assert.equal(run('WITH t AS (SELECT 1 AS a) SELECT a FROM t').ok, true);
  });

  test('un ; dentro de un string no separa sentencias', () => {
    const r = run("SELECT ';' AS x");
    assert.equal(r.ok, true);
    assert.deepEqual(r.rows, [[';']]);
  });

  test('cada base se crea limpia (reinicio por expediente/intento)', () => {
    const a = createDatabase(SQL, testLevel);
    a.run('DELETE FROM empleados'); // manipulación directa solo en la prueba
    const b = createDatabase(SQL, testLevel);
    assert.deepEqual(runQuery(a, 'SELECT COUNT(*) AS n FROM empleados').rows, [[0]]);
    assert.deepEqual(runQuery(b, 'SELECT COUNT(*) AS n FROM empleados').rows, [[4]]);
    a.close();
    b.close();
  });

  test('una base distinta por nivel no ve las tablas de otro', () => {
    const other = {
      database: { ddl: ['CREATE TABLE gastos (id INTEGER PRIMARY KEY, monto REAL)'], dml: [] },
    };
    const db = createDatabase(SQL, other);
    assert.equal(runQuery(db, 'SELECT * FROM empleados').error.code, 'NO_SUCH_TABLE');
    db.close();
  });
});

describe('sql-runner: sandbox', () => {
  const blocked = [
    'DROP TABLE empleados',
    'DELETE FROM empleados',
    'UPDATE empleados SET sueldo = 0',
    'INSERT INTO empleados (id, nombre, departamento, sueldo) VALUES (9, \'x\', \'y\', 1)',
    'ALTER TABLE empleados ADD COLUMN x INTEGER',
    "ATTACH DATABASE 'otra.db' AS otra",
    'PRAGMA table_info(empleados)',
    'CREATE TABLE x (a INTEGER)',
    'drop table empleados',
    '/* truco */ DROP TABLE empleados',
    'WITH t AS (SELECT 1) DELETE FROM empleados',
    "SELECT load_extension('x')",
  ];
  for (const sql of blocked) {
    test(`bloquea: ${sql.slice(0, 40)}`, () => {
      const db = createDatabase(SQL, testLevel);
      const r = runQuery(db, sql);
      assert.equal(r.ok, false);
      assert.equal(r.error.code, 'BLOCKED_STATEMENT');
      assert.ok(r.error.messageEs.length > 5);
      // la base sigue intacta
      assert.deepEqual(runQuery(db, 'SELECT COUNT(*) FROM empleados').rows, [[4]]);
      db.close();
    });
  }

  test('varias sentencias → MULTI_STATEMENT', () => {
    assert.equal(run('SELECT 1; SELECT 2').error.code, 'MULTI_STATEMENT');
    assert.equal(run('SELECT 1; DROP TABLE empleados').error.code, 'MULTI_STATEMENT');
  });

  test('consulta vacía o solo comentarios → EMPTY', () => {
    assert.equal(run('').error.code, 'EMPTY');
    assert.equal(run('   ').error.code, 'EMPTY');
    assert.equal(run('-- nada').error.code, 'EMPTY');
  });

  test('más de 2.000 caracteres se rechaza', () => {
    const r = run(`SELECT '${'a'.repeat(2100)}'`);
    assert.equal(r.ok, false);
  });
});

describe('error-translator', () => {
  test('columna inexistente', () => {
    const r = run('SELECT salario FROM empleados');
    assert.equal(r.ok, false);
    assert.equal(r.error.code, 'NO_SUCH_COLUMN');
    assert.match(r.error.messageEs, /salario/);
    assert.match(r.error.messageEs, /TABLAS/);
  });

  test('tabla inexistente', () => {
    const r = run('SELECT * FROM jefes');
    assert.equal(r.error.code, 'NO_SUCH_TABLE');
    assert.match(r.error.messageEs, /jefes/);
  });

  test('error de sintaxis', () => {
    const r = run('SELEC * FROM empleados');
    assert.equal(r.error.code, 'SYNTAX');
    assert.match(r.error.messageEs, /SELEC/);
  });

  test('entrada incompleta', () => {
    assert.equal(run('SELECT * FROM').error.code, 'SYNTAX');
  });

  test('uso incorrecto de agregado', () => {
    const r = run('SELECT * FROM empleados WHERE SUM(sueldo) > 5');
    assert.equal(r.error.code, 'SYNTAX');
    assert.match(r.error.messageEs, /agregad/i);
  });

  test('columna ambigua', () => {
    const t = translateError('ambiguous column name: id');
    assert.equal(t.code, 'SYNTAX');
    assert.match(t.messageEs, /id/);
  });

  test('mensaje desconocido → genérico + detalle técnico', () => {
    const t = translateError('disk I/O error');
    assert.equal(t.code, 'UNKNOWN');
    assert.match(t.messageEs, /\[ DETALLE TÉCNICO \]/);
    assert.match(t.messageEs, /disk I\/O error/);
  });
});

describe('dialect-guard: T-SQL sin costo de vida', () => {
  test('LIMIT se ejecuta con warning de T-SQL', () => {
    const r = run('SELECT nombre FROM empleados LIMIT 2');
    assert.equal(r.ok, true);
    assert.equal(r.rows.length, 2);
    assert.ok(r.warnings.some((w) => /LIMIT/.test(w) && /TOP/.test(w)));
  });

  test('TOP → invalid TSQL_INCOMPATIBLE (no cuesta vida)', () => {
    const r = run('SELECT TOP 2 nombre FROM empleados');
    assert.equal(r.ok, false);
    assert.equal(r.error.code, 'TSQL_INCOMPATIBLE');
    assert.equal(validate(r, dilig('SELECT nombre FROM empleados')).verdict, 'invalid');
  });

  test('alias en WHERE → warning [ NOTA T-SQL ]', () => {
    const r = run('SELECT sueldo AS s FROM empleados WHERE s > 5000');
    assert.equal(r.ok, true);
    assert.ok(r.warnings.some((w) => /NOTA T-SQL/.test(w) && /\bs\b/.test(w)));
  });

  test('alias en GROUP BY y HAVING → warning, sin invalidar', () => {
    const r = run(
      'SELECT departamento AS d, COUNT(*) AS n FROM empleados GROUP BY d HAVING n > 1',
    );
    assert.equal(r.ok, true);
    assert.ok(r.warnings.filter((w) => /NOTA T-SQL/.test(w)).length >= 1);
  });

  test('alias en ORDER BY es válido: sin warning', () => {
    const r = run('SELECT sueldo AS s FROM empleados ORDER BY s');
    assert.equal(r.ok, true);
    assert.deepEqual(r.warnings, []);
  });

  test('AVG sobre entero → warning; sobre REAL → sin warning', () => {
    assert.ok(run('SELECT AVG(id) FROM empleados').warnings.some((w) => /AVG/.test(w)));
    assert.deepEqual(run('SELECT AVG(sueldo) FROM empleados').warnings, []);
  });

  test('comillas dobles para textos → warning', () => {
    const r = run('SELECT nombre FROM empleados WHERE departamento = "Finanzas"');
    assert.equal(r.ok, true);
    assert.equal(r.rows.length, 2);
    assert.ok(r.warnings.some((w) => /comillas simples/.test(w)));
  });

  test('guardia de GROUP BY: columna suelta → TSQL_INCOMPATIBLE', () => {
    const r = run('SELECT departamento, nombre FROM empleados GROUP BY departamento');
    assert.equal(r.ok, false);
    assert.equal(r.error.code, 'TSQL_INCOMPATIBLE');
    assert.match(r.error.messageEs, /GROUP BY/);
  });

  test('guardia: agregado mezclado con columna sin GROUP BY', () => {
    assert.equal(run('SELECT departamento, COUNT(*) FROM empleados').error.code, 'TSQL_INCOMPATIBLE');
  });

  test('GROUP BY correcto pasa sin warnings', () => {
    const r = run('SELECT departamento, COUNT(*) AS n FROM empleados GROUP BY departamento');
    assert.equal(r.ok, true);
    assert.deepEqual(r.warnings, []);
    assert.equal(run('SELECT COUNT(*) FROM empleados').ok, true);
  });
});

describe('validate: comparación por contenido', () => {
  test('mismo resultado → correct, sin importar orden de columnas ni alias', () => {
    const d = dilig('SELECT nombre, departamento FROM empleados');
    const p = run('SELECT departamento AS area, nombre AS persona FROM empleados');
    const v = validate(p, d);
    assert.equal(v.verdict, 'correct');
    assert.deepEqual(v.diagnosticsEs, []);
  });

  test('orden de filas distinto con requireOrder:false → correct', () => {
    const d = dilig('SELECT nombre FROM empleados ORDER BY id ASC');
    const p = run('SELECT nombre FROM empleados ORDER BY id DESC');
    assert.equal(validate(p, d).verdict, 'correct');
  });

  test('filas de menos / de más → wrong con diagnóstico', () => {
    const d = dilig('SELECT nombre FROM empleados');
    const menos = validate(run('SELECT nombre FROM empleados WHERE id > 1'), d);
    assert.equal(menos.verdict, 'wrong');
    assert.ok(menos.diagnosticsEs.some((m) => /de menos/.test(m)));
    const mas = validate(run('SELECT nombre FROM empleados'), dilig('SELECT nombre FROM empleados WHERE id > 1'));
    assert.ok(mas.diagnosticsEs.some((m) => /de más/.test(m)));
  });

  test('cantidad de columnas distinta → wrong', () => {
    const v = validate(run('SELECT nombre FROM empleados'), dilig('SELECT nombre, sueldo FROM empleados'));
    assert.equal(v.verdict, 'wrong');
    assert.ok(v.diagnosticsEs.some((m) => /2 columnas/.test(m)));
  });

  test('mismas columnas con otros valores → wrong', () => {
    const v = validate(run('SELECT nombre FROM empleados WHERE id < 3'), dilig('SELECT nombre FROM empleados WHERE id > 2'));
    assert.equal(v.verdict, 'wrong');
  });

  test('duplicados cuentan: falta DISTINCT → wrong', () => {
    const d = dilig('SELECT DISTINCT departamento FROM empleados');
    assert.equal(validate(run('SELECT departamento FROM empleados'), d).verdict, 'wrong');
    assert.equal(validate(run('SELECT DISTINCT departamento FROM empleados'), d).verdict, 'correct');
  });

  test('tolerancia numérica de 0.005', () => {
    const mk = (v) => ({ ok: true, columns: ['m'], rows: [[v]], warnings: [], sql: 'SELECT m FROM t' });
    const d = { expectedResult: mk(10), requiredClauses: ['SELECT'], requireOrder: false, orderBy: [] };
    assert.equal(validate(mk(10.004), d).verdict, 'correct');
    assert.equal(validate(mk(10.02), d).verdict, 'wrong');
  });

  test('error de ejecución → invalid con el mensaje', () => {
    const v = validate(run('SELECT x FROM empleados'), dilig('SELECT nombre FROM empleados'));
    assert.equal(v.verdict, 'invalid');
    assert.ok(v.diagnosticsEs.length >= 1);
  });

  test('falta una cláusula requerida → invalid aunque el resultado coincida', () => {
    const d = dilig('SELECT nombre FROM empleados WHERE id > 0', { requiredClauses: ['SELECT', 'WHERE'] });
    const v = validate(run('SELECT nombre FROM empleados'), d);
    assert.equal(v.verdict, 'invalid');
    assert.ok(v.diagnosticsEs.some((m) => /WHERE/.test(m)));
  });

  test('cláusulas multi-palabra y agregados se detectan', () => {
    const d = dilig('SELECT departamento, COUNT(*) AS n FROM empleados GROUP BY departamento', {
      requiredClauses: ['GROUP BY', 'COUNT', '*'],
    });
    const ok = validate(run('select departamento, count( * ) as total from empleados group   by departamento'), d);
    assert.equal(ok.verdict, 'correct');
  });
});

describe('validate: orderBy estricto', () => {
  const orderDil = () =>
    dilig('SELECT nombre, sueldo FROM empleados ORDER BY sueldo DESC', {
      requireOrder: true,
      orderBy: [{ column: 'sueldo', direction: 'DESC' }],
    });

  test('orden correcto → correct (aunque cambien columnas y alias)', () => {
    const p = run('SELECT sueldo AS monto, nombre FROM empleados ORDER BY sueldo DESC');
    assert.equal(validate(p, orderDil()).verdict, 'correct');
  });

  test('dirección contraria → wrong con diagnóstico de orden', () => {
    const v = validate(run('SELECT nombre, sueldo FROM empleados ORDER BY sueldo ASC'), orderDil());
    assert.equal(v.verdict, 'wrong');
    assert.ok(v.diagnosticsEs.some((m) => /orden/.test(m)));
  });

  test('sin ORDER BY (orden de inserción) → wrong', () => {
    const v = validate(run('SELECT nombre, sueldo FROM empleados'), orderDil());
    assert.equal(v.verdict, 'wrong');
  });

  test('los empates en la columna de orden no penalizan', () => {
    const d = dilig('SELECT nombre, departamento FROM empleados ORDER BY departamento ASC', {
      requireOrder: true,
      orderBy: [{ column: 'departamento', direction: 'ASC' }],
    });
    const p = run('SELECT nombre, departamento FROM empleados ORDER BY departamento ASC, nombre DESC');
    assert.equal(validate(p, d).verdict, 'correct');
  });

  test('varias columnas de orden: el segundo criterio sí cuenta', () => {
    const d = dilig('SELECT nombre, departamento FROM empleados ORDER BY departamento ASC, nombre ASC', {
      requireOrder: true,
      orderBy: [
        { column: 'departamento', direction: 'ASC' },
        { column: 'nombre', direction: 'ASC' },
      ],
    });
    assert.equal(
      validate(run('SELECT nombre, departamento FROM empleados ORDER BY departamento ASC, nombre ASC'), d).verdict,
      'correct',
    );
    assert.equal(
      validate(run('SELECT nombre, departamento FROM empleados ORDER BY departamento ASC, nombre DESC'), d).verdict,
      'wrong',
    );
  });

  test('orderBy usa el alias de la salida esperada', () => {
    const d = dilig('SELECT nombre AS empleado, sueldo FROM empleados ORDER BY sueldo DESC', {
      requireOrder: true,
      orderBy: [{ column: 'sueldo', direction: 'DESC' }],
    });
    assert.equal(
      validate(run('SELECT sueldo, nombre FROM empleados ORDER BY sueldo DESC'), d).verdict,
      'correct',
    );
  });
});
