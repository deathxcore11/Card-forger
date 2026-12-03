// The Deck Box's The World tab showed only Stakes and Oaths: the bridge takes every kit row the game does not sell
// off the shelves, and The Press, The map lends, The boss's echo and The Gilded Ring were not in src/data/systems.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave } from '../src/core/save.js';
import { priceTable, applyKitToSave, kitStateFromSave } from '../src/ui/dsui-map.js';

const src = readFileSync(new URL('../src/ui/kit/dsui-screens.js', import.meta.url), 'utf8');
const rows = [...src.matchAll(/\{ sh: (\d), id: '([a-z0-9]+)', .*?cost: (\d+)/g)].map(m => ({ sh: +m[1], id: m[2], cost: +m[3] }));

test('every kit row of the menu and world shelves is a feature the game sells, at the kit price', () => {
  const sys = priceTable().sys;
  assert.ok(rows.length >= 25);
  for (const r of rows.filter(r => r.sh === 0 || r.sh === 3)) { assert.ok(r.id in sys, r.id + ' is not sold by the game, so the bridge would take it off the shelf'); assert.equal(sys[r.id], r.cost, r.id + ' price'); }
});
test('The World tab has its six rows: Stakes, Oaths, The Press, The map lends, the boss\'s echo, the Gilded Ring', () => {
  const sys = priceTable().sys;
  for (const id of ['stakes', 'oaths', 'press', 'natives', 'echo', 'ring']) assert.ok(id in sys, id);
});
test('a World row bought in the kit is kept in the save', () => {
  const s = freshSave(); s.starChips = 700;
  assert.ok(applyKitToSave(s, { gold: 100, unl: { press: true }, ranks: {} }));
  assert.deepEqual(s.meta.systems, ['press']); assert.equal(kitStateFromSave(s).unl.press, true);
});
