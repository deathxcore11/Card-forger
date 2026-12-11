import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultMeta, applyRun } from '../src/core/meta.js';
import { boardEarned, boardOwned, buyBoard, suitOwned, suitEarned, buySuit, wear, worn, earnedBoards } from '../src/core/wardrobe.js';
import { recordsFromSave } from '../src/ui/dsui-map.js';
const tiers = ['', 'common', 'common', 'common', 'uncommon', 'uncommon', 'uncommon', 'rare', 'rare', 'rare', 'epic'];
const D = { id: 'kael', group: 'ring', suits: tiers.map((t, i) => ({ id: 'd2-kael' + (i ? '-' + i : ''), n: 'S' + i, tier: t })),
  boards: ['Comes with Kael.', 'Clear the Open Desert.', 'Ride one 20,000 combo as Kael, on any map.', 'Clear any map on Hard as Kael.', 'Win a world duel as Kael.', 'x', 'x', 'x', 'x', 'x'].map((e, k) => ({ id: 'kael-' + (k + 1), n: 'B' + k, earn: e, coins: 40 })) };
const win = (meta, o = {}) => applyRun(meta, Object.assign({ result: 'win', duelist: 'kael', map: 'ruins', difficulty: 'easy', mode: 'run', score: 1000, timeSurvived: 600, kills: 10 }, o));
test('boards: earned from the save, then bought; an untracked rule stays locked', () => {
  const m = defaultMeta(); assert.ok(boardOwned(m, D, 0) && !boardEarned(m, D, 1)); assert.ok(!buyBoard(m, D, 1));
  win(m); assert.ok(boardEarned(m, D, 1)); assert.ok(!boardEarned(m, D, 3)); assert.ok(!boardEarned(m, D, 4));
  win(m, { ride: { bestCombo: 25000 } }); assert.ok(boardEarned(m, D, 2));
  win(m, { difficulty: 'hard' }); assert.ok(boardEarned(m, D, 3));
  assert.deepEqual(earnedBoards(m, [D]).map(e => e.k), [1, 2, 3]);
  assert.ok(buyBoard(m, D, 1) && boardOwned(m, D, 1)); assert.ok(wear(m, D, 'board', 1)); assert.equal(worn(m, 'kael').board, 1); assert.ok(!wear(m, D, 'board', 5));
});
test('skins: one earned per run won, bought at the ladder price; the master skin is never bought', () => {
  const m = defaultMeta(); assert.ok(suitOwned(m, D, 0) && !suitEarned(m, D, 1)); assert.equal(buySuit(m, D, 1, 5000), -1);
  win(m); assert.ok(suitEarned(m, D, 1) && !suitEarned(m, D, 2)); assert.equal(buySuit(m, D, 1, 100), -1); assert.equal(buySuit(m, D, 1, 5000), 4700);
  assert.ok(wear(m, D, 'suit', 1)); assert.equal(worn(m, 'kael').suit, 1); assert.equal(buySuit(m, D, 10, 1e9), -1); assert.ok(!suitOwned(m, D, 10));
});
test('Records reads the save: map bests, the Court, the last runs and the totals', () => {
  const save = { meta: defaultMeta() }; win(save.meta, { score: 4321 }); win(save.meta, { result: 'loss', score: 99 }); save.meta.totals.gold = 1234; save.meta.court = { beaten: { choir: 'hard' } };
  const R = recordsFromSave(save, [{ id: 'open-desert', name: 'The Open Desert' }, { id: 'ashen-orchard', name: 'Ashen Orchard' }], id => (id === 'open-desert' ? 'ruins' : id), i => i === 0, { choir: 'The Choir Below', tallyman: 'The Tallyman' });
  assert.equal(R.rows[0].v, 'Easy'); assert.match(R.rows[0].sub, /4,321/); assert.ok(R.rows[1].off);
  assert.equal(R.rows[2].v, '1 of 2'); assert.equal(R.rows.at(-1).v, '1 won'); assert.deepEqual(R.side.find(r => r[0] === 'Tribute banked in all'), ['Tribute banked in all', '1,234']);
});
