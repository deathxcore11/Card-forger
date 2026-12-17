// The baked squares plan (src/data/squares/baked.gen.js) gives the same game as building the squares live, in a FRESH process each (a shared process hides what squarePlan registers).
import { fileURLToPath } from 'node:url';
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
const run = m => execFileSync(process.execPath, [fileURLToPath(new URL('../tools/squares-hash.mjs', import.meta.url)), m], { encoding: 'utf8' }).trim().split(' ')[1];
test('squares: a fresh process built from the baked plan has the live build\'s state hash', () => { const a = run('baked'), b = run('live'); assert.match(a, /^[0-9a-f]{16}$/); assert.equal(a, b); });
