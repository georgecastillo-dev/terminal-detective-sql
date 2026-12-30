import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);

export async function loadSQL() {
  const init = require('sql.js');
  const wasmBinary = readFileSync(join(root, 'vendor', 'sql.js', 'sql-wasm.wasm'));
  return init({ wasmBinary });
}

export const testLevel = {
  database: {
    ddl: [
      'CREATE TABLE empleados (id INTEGER PRIMARY KEY, nombre VARCHAR(60) NOT NULL, departamento VARCHAR(30) NOT NULL, sueldo REAL NOT NULL)',
    ],
    dml: [
      "INSERT INTO empleados (id, nombre, departamento, sueldo) VALUES (1, 'Elena Rojas', 'Gerencia', 18500.00), (2, 'Carmen Salgado', 'Finanzas', 9800.00), (3, 'Jorge Vargas', 'Finanzas', 3200.00), (4, 'Luis Navarro', 'Contabilidad', 6400.00)",
    ],
  },
};
