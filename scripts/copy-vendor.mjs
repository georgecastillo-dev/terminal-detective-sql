// Copia sql.js (JS + WASM) desde node_modules a vendor/sql.js/
import { copyFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const from = join(root, 'node_modules', 'sql.js', 'dist');
const to = join(root, 'vendor', 'sql.js');
mkdirSync(to, { recursive: true });
for (const f of ['sql-wasm.js', 'sql-wasm.wasm']) {
  copyFileSync(join(from, f), join(to, f));
  console.log(`copiado ${f}`);
}
