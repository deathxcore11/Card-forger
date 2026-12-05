// The Deck Box tiles for Pass, Redraw and Exile wear their own polished icons (ui-*, models thread 5 Dec), not the cut Spells' card icons,
// and every pickup kind (12 and 13 too) has a model and a colour for its pickup burst.
import test from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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
