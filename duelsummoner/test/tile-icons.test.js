// The Deck Box tiles for Pass, Redraw and Exile wear their own polished icons (ui-*, models thread 5 Dec), not the cut Spells' card icons,
import { fileURLToPath } from 'node:url';
// and every pickup kind (12 and 13 too) has a model and a colour for its pickup burst.
import test from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { POWERUPS } from '../src/data/powerups.js';
const src = f => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');

test('Pass, Redraw and Exile tiles use ui-pass, ui-redraw and ui-exile', () => {
  const s = src('ui/kit/dsui-screens.js');
  assert.match(s, /pass: 'ui-pass', redraw: 'ui-redraw', exile: 'ui-exile'/);
  assert.ok(!/cd-second-wind|cd-swift-draw|cd-toll-of-ash/.test(s), 'the old card icons are gone from the kit');
});

test('every pickup kind from 2 up has its own pk- model, and the burst colours cover them all', () => {
  for (const k of Object.keys(POWERUPS)) assert.match(POWERUPS[k].model, /^pk-/, 'pickup ' + k);
  assert.match(src('main.js'), /for \(const k of Object\.keys\(POWERUPS\)\) if \(\+k >= 3\) PCOL\[\+k\] = POWERUPS\[k\]\.color;/);
});

// the 14 old Spell card icons the tomes and the new tile icons replaced (Randall's card, 5 Dec): gone from the models folder, its index and every file under src/
const OLD = 'collectors-eye deep-marks elemental-litany gust-ward heart-of-the-cards kindling-rite pack-drill pit-of-seals runners-sash second-wind storm-of-cards swift-draw toll-of-ash widening-rite'.split(' ').map(x => 'cd-' + x);
test('the 14 replaced Spell icons are not loaded, listed or named anywhere', () => {
  const maps = fileURLToPath(new URL('../assets/models/maps/', import.meta.url)), ids = new Set(JSON.parse(readFileSync(maps + 'index.json', 'utf8')).map(r => r.id));
  for (const id of OLD) { assert.ok(!ids.has(id), id + ' in the model index'); assert.ok(!existsSync(maps + id + '.ewv3'), id + ' file'); }
  const SRC = fileURLToPath(new URL('../src/', import.meta.url)), walk = d => readdirSync(d).flatMap(n => { const q = join(d, n); return statSync(q).isDirectory() ? walk(q) : /\.m?js$/.test(n) ? [q] : []; });
  const re = new RegExp('\\b(' + OLD.join('|') + ')\\b');
  for (const f of [...walk(SRC), fileURLToPath(new URL('../tools/park-extra-ids.txt', import.meta.url))]) assert.ok(!re.test(readFileSync(f, 'utf8')), f + ' names an old Spell icon');
});
