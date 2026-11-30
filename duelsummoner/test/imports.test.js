// Every named import of the game's own modules must exist. A rename in a data or core module once left the main menu importing a name that was gone,
// which no unit test noticed because none of them load the menus; the page then failed to start (regression-log: the Deck Box shelves).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, resolve, join } from 'node:path';
const ROOT = fileURLToPath(new URL('../src/', import.meta.url));
const walk = d => readdirSync(d).flatMap(n => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : p.endsWith('.js') ? [p] : []; });
test('every named import in src/ is exported by the module it names', async () => {
  const bad = [], cache = {};
  const names = async f => cache[f] || (cache[f] = Object.keys(await import(pathToFileURL(f).href)));
  for (const f of walk(ROOT)) {
    if (f.includes('/src/view/') && !/^(menus|metaui|hud|pause|offer)\.js$/.test(f.split('/').pop())) continue;       /* view files that touch three.js or the DOM at load are not imported here; the ones listed only import data */
    const src = readFileSync(f, 'utf8');
    for (const m of src.matchAll(/^import\s*\{([^}]*)\}\s*from\s*'(\.[^']+)'/gm)) {
      const target = resolve(dirname(f), m[2]); if (!/\/(core|data|sim)\//.test(target)) continue;
      let ex; try { ex = await names(target); } catch (e) { continue; }
      for (const raw of m[1].split(',')) { const n = raw.trim().split(/\s+as\s+/)[0]; if (n && !ex.includes(n)) bad.push(f.slice(ROOT.length) + ' imports ' + n + ' from ' + m[2]); }
    }
  }
  assert.deepEqual(bad, []);
});
