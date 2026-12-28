import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const read = (file) => readFileSync(new URL(`../docs/${file}`, import.meta.url), 'utf8');

test('start.js checks every file the pages load, so an update cannot mix old and new ones', () => {
  const listed = [...read('start.js').match(/FILES = \[([^\]]*)\]/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  const needed = new Set();
  const visit = (file) => {
    if (needed.has(file)) return;
    needed.add(file);
    for (const [, next] of read(file).matchAll(/(?:from|import)\s*\(?\s*['"](\.[^'"]+)['"]/g)) visit(path.posix.join(path.posix.dirname(file), next));
  };
  visit('host.js');
  visit('player.js');
  assert.deepEqual([...listed].sort(), [...needed].sort());
});

test('both pages start through start.js', () => {
  for (const file of ['host.html', 'index.html']) assert.deepEqual([...read(file).matchAll(/type="module" src="([^"]+)"/g)].map((m) => m[1]), ['start.js']);
});
