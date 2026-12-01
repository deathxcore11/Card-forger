import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/core/save.js';
import { kitStateFromSave, applyKitToSave, optFromSettings, applyOpt, handFromField, priceTable, UPGRADE_KEYS } from '../src/ui/dsui-map.js';
import { DECK_BOX } from '../src/data/meta.js';

test('a fresh save gives the kit no unlocks and no ranks', () => {
  const k = kitStateFromSave(freshSave()); assert.deepEqual(k.unl, {}); assert.deepEqual(k.ranks, {}); assert.equal(k.gold, 0);
});
test('what the kit bought goes into the save, gold and a rank included', () => {
  const s = freshSave(); s.starChips = 500;
  const ok = applyKitToSave(s, { gold: 350, unl: { mz2: true, mz3: true }, ranks: { 0: 2 } });
  assert.ok(ok); assert.deepEqual(s.meta.systems, ['mz2', 'mz3']); assert.equal(s.meta.deck[UPGRADE_KEYS[0]], 2); assert.equal(s.starChips, 350);
});
test('a system whose needs are not owned, or one the game does not sell, is never taken', () => {
  const s = freshSave(); applyKitToSave(s, { gold: 0, unl: { mz4: true, pin: true }, ranks: {} });
  assert.deepEqual(s.meta.systems, []);
});
test('the kit reads the save back to the same state', () => {
  const s = freshSave(); s.starChips = 40; applyKitToSave(s, { gold: 40, unl: { bestiary: true }, ranks: { 3: 1 } });
  const k = kitStateFromSave(s); assert.deepEqual(k.unl, { bestiary: true }); assert.deepEqual(k.ranks, { 3: 1 });
});
test('the twelve upgrades stand in the kit order and the prices come from the game', () => {
  assert.equal(UPGRADE_KEYS.length, 12); assert.deepEqual(priceTable().deck[7], DECK_BOX[UPGRADE_KEYS[7]].cost);
});
test('options round trip through the settings', () => {
  const st = {}; assert.ok(applyOpt(st, 'vMusic=35')); assert.equal(st.volMusic, 35); assert.ok(applyOpt(st, 'reduce=1')); assert.equal(st.reduceMotion, true);
  assert.ok(applyOpt(st, 'gfx=0')); assert.equal(st.detail, 'low'); assert.equal(applyOpt(st, 'nothing=1'), false);
  const o = optFromSettings(st, () => undefined); assert.equal(o.vMusic, 35); assert.equal(o.reduce, 1); assert.equal(o.gfx, 0);
});
test('a field becomes the kit zones', () => {
  const h = handFromField([{ id: 'a', level: 3, rar: 'rare' }, null], m => ({ name: 'A', art: 'x', el: 'fire' }));
  assert.equal(h[0].lv, 3); assert.equal(h[0].r, 'r'); assert.equal(h[0].main, true); assert.equal(h[1], null); assert.equal(h.length, 4);
});

import { loreFromSave } from '../src/ui/dsui-map.js';
test('lore: line 2 opens after ten summoning runs, line 3 at level 10', () => {
  const names = id => [{ a: 'Rune Newt' }[id], { a: 'Rune Apprentice' }[id]];
  const L = loreFromSave({ sumRuns: { a: 10 }, sumBest: { a: 10, b: 3 } }, names);
  assert.equal(L.summoned['Rune Newt'], 10); assert.equal(L.summoned['Rune Apprentice'], 10); assert.equal(L.maxed['Rune Newt'], true);
  const M = loreFromSave({ sumRuns: { a: 4 }, sumBest: { a: 9 } }, names);
  assert.equal(M.summoned['Rune Newt'], 4); assert.ok(!M.maxed['Rune Newt']);
});
