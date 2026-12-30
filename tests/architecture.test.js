import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

function files(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? files(p) : p.endsWith('.js') ? [p] : [];
  });
}

const FORBIDDEN = /\b(document|window|localStorage|navigator)\b/;
const UI_IMPORT = /from\s+['"][^'"]*\/ui\//;

for (const layer of ['engine', 'state']) {
  test(`src/${layer} no usa DOM ni importa de ui/`, () => {
    const list = files(join(root, 'src', layer));
    assert.ok(list.length > 0, `sin archivos en src/${layer}`);
    for (const f of list) {
      const text = readFileSync(f, 'utf8');
      assert.doesNotMatch(text, FORBIDDEN, f);
      assert.doesNotMatch(text, UI_IMPORT, f);
    }
  });
}

test('engine no importa de state/', () => {
  for (const f of files(join(root, 'src', 'engine'))) {
    assert.doesNotMatch(readFileSync(f, 'utf8'), /from\s+['"][^'"]*\/state\//, f);
  }
});
