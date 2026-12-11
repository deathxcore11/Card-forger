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

test('exiling card after card: every offer dealt has three cards, or two real ones (11 Dec: a Coin Purse only fills a hand with fewer than two real cards); once nothing is left a level-up deals Coin Purses, and taking one pays and closes it', async () => {
  const { chooseCard } = await import('../src/sim/field.js'); const { OFFER } = await import('../src/data/cards.js');
  const g = mk(5); g.field.banishes = 1e6; g.pendingLevels = 1; g.offer = { type: 'level', cards: buildOffer(g), leave: false }; const coins0 = g.coins;
  const pool = c => c.kind !== 'coins';
  let n = 0; for (; n < 400 && g.offer.cards.some(pool); n++) { { const C = g.offer.cards, r = C.filter(pool).length; assert.ok(C.length === OFFER.size || (C.length === 2 && r === 2), 'offer ' + n + ' deals ' + C.length); } assert.ok(g.offer.cards.every(c => !g.field.banished.has(c.id)), 'an exiled card came back'); banish(g, g.offer.cards.findIndex(pool)); }
  assert.equal(candidates(g).length, 0, 'everything was exiled (after ' + n + ' exiles)');
  assert.ok(g.offer.cards.length === OFFER.size && g.offer.cards.every(c => c.kind === 'coins' && c.amount > 0), 'nothing left: Coin Purses ' + g.offer.cards.map(c => c.id + ':' + c.amount).join(', '));
  assert.equal(new Set(g.offer.cards.map(c => c.rarity)).size, g.offer.cards.length, 'no two Coin Purses of one tier in a hand: ' + g.offer.cards.map(c => c.rarity).join(', '));
  const rl = g.rl; g.rl = () => 0; const low = buildOffer(g); g.rl = rl;       // every roll asks for the bottom tier: the second and third purse step up
  assert.deepEqual(low.map(c => c.rarity), ['common', 'rare', 'epic'], 'same roll three times: ' + low.map(c => c.rarity + ':' + c.amount).join(', '));
  assert.deepEqual(low.map(c => c.amount), low.map(c => OFFER.coinCard[c.rarity]), 'each pays its own tier');
  banish(g, 0); assert.ok(g.offer && g.offer.cards.every(c => c.kind === 'coins'), 'exiling a Coin Purse deals the offer again');
  const pay = g.offer.cards[1].amount; chooseCard(g, 1); assert.equal(g.offer, null, 'taken: the level-up closes'); assert.equal(g.coins, coins0 + pay, 'it paid its coins'); assert.equal(g.pendingLevels, 0);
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
