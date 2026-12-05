// Exile and Redraw (the 5 Dec plan): a rarity with nothing left in it falls back to the next one, and an offer is never dealt empty.
import test from 'node:test'; import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js'; import { buildOffer, banish, redraw, candidates } from '../src/sim/field.js';
const mk = seed => { const g = new Game(seed, { mode: 'run', duelist: 'kael', offers: false }); g.god = true; g.spawnAcc = -1e9; g.level = 5; return g; };

test('a rolled rarity with nothing in it falls back to the next one down: every slot is still dealt', () => {
  const g = mk(3), rl = g.rl; let k = 0; g.rl = () => (k++ % 2 ? rl() : 0.99999);       // every rarity roll asks for the top tier, which the pool does not hold
  const cards = buildOffer(g); g.rl = rl;
  assert.equal(cards.length, 3, 'three cards dealt: ' + cards.map(c => c.id + ':' + c.rarity).join(', '));
  assert.equal(new Set(cards.map(c => c.id)).size, cards.length, 'no card twice');
});

test('exiling card after card: every offer dealt has cards, and an offer with nothing left closes as a pass and pays', () => {
  const g = mk(5); g.field.banishes = 1e6; g.pendingLevels = 1; g.offer = { type: 'level', cards: buildOffer(g), leave: false }; const coins0 = g.coins;
  let n = 0; for (; n < 400 && g.offer; n++) { assert.ok(g.offer.cards.length > 0, 'offer ' + n + ' is empty'); assert.ok(g.offer.cards.every(c => !g.field.banished.has(c.id)), 'an exiled card came back'); banish(g, 0); }
  assert.equal(g.offer, null, 'the offer closed once nothing was left (after ' + n + ' exiles)');
  assert.ok(g.coins > coins0 || g.coinsGained > 0 || g.pendingLevels === 0, 'the closed level-up paid its gold');
  assert.equal(candidates(g).length, 0, 'everything was exiled');
});

test('a chest whose rarity floor is exiled out falls back to any rarity rather than an empty chest', () => {
  const g = mk(7); g.field.banishes = 1e6;
  const pool = candidates(g, 'rare'); for (const c of pool) g.field.banished.add(c.id);       // nothing left at or above the chest's floor
  const left = candidates(g); assert.ok(left.length > 0, 'commons are still in the pool');
  g.offer = { type: 'chest', cards: [left[0]], leave: false, floor: 'rare' };
  assert.equal(banish(g, 0), true); assert.ok(g.offer && g.offer.cards.length > 0, 'the chest deals again from below its floor'); assert.ok(g.offer.cards.every(c => !g.field.banished.has(c.id)));
});

test('a Redraw with nothing left closes the offer too, never an empty one', () => {
  const g = mk(9); for (const c of candidates(g)) g.field.banished.add(c.id); g.field.redraws = 3; g.pendingLevels = 1;
  g.offer = { type: 'level', cards: [{ id: 'x', kind: 'monster' }], leave: false };
  assert.equal(redraw(g), true); assert.ok(!g.offer || g.offer.cards.length > 0, 'no empty offer');
});
