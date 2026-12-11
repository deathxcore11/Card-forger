// ITEM-01 copies (his tap 11 Dec 6:12 PM ET): Commons stack to 5, Rares to 3, Epics and Legendaries one copy; copies by the falling returns; the Press copies them
import test from 'node:test'; import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { ITEMS, liveItem, itemCap, ONE_COPY } from '../src/data/items.js';
import { copyEff, kOf, canTake, held } from '../src/sim/copies.js';
import { addItem, itemPool, pickOffer } from '../src/sim/field.js';
import { newPress, pressOffer } from '../src/sim/press.js';
import { v2Hops } from '../src/sim/items3.js';
const mk = () => { const g = new Game(5, { mode: 'run', duelist: 'kael', offers: false, terrain: 'open', difficulty: 'easy' }); g.god = true; return g; };

test('copies: caps by rarity, the one-copy list, and the falling returns 1, 2, 2.5, 2.8', () => {
  const live = Object.keys(ITEMS).filter(liveItem);
  for (const id of live) { const r = ITEMS[id].rarity, cap = itemCap(id);
    if (r === 'epic' || r === 'legendary' || ONE_COPY.includes(id)) assert.equal(cap, 1, id); else assert.ok(cap > 1 && cap <= (r === 'common' ? 5 : 3), id + ' ' + cap); }
  assert.ok(live.filter(id => itemCap(id) > 1).length >= 50, 'most Commons and Rares stack now');
  assert.deepEqual([1, 2, 3, 4].map(n => +copyEff(n).toFixed(2)), [1, 2, 2.5, 2.8]);
});

test('copies: a held Rare is still dealt until its third copy, and the item rule grows by the curve', () => {
  const g = mk(); for (let n = 1; n <= 3; n++) { assert.ok(itemPool(g, 'rare').includes('conductor-rod'), 'dealt with ' + (n - 1) + ' held'); assert.equal(addItem(g, 'conductor-rod'), true); }
  assert.equal(held(g, 'conductor-rod'), 3); assert.equal(canTake(g, 'conductor-rod'), false); assert.equal(addItem(g, 'conductor-rod'), false, 'no fourth');
  assert.ok(!itemPool(g, 'rare').includes('conductor-rod'), 'gone from the pool at its cap'); assert.equal(Math.round(kOf(g, 'conductor-rod') * 10) / 10, 2.5); assert.equal(v2Hops(g), 8, '3 jumps x 2.5');
  assert.equal(addItem(g, 'full-moon-seal'), true); assert.equal(addItem(g, 'full-moon-seal'), false, 'a one-copy Rare');
});

test('copies: a Pick 1 of 3 card for a held item shows the next copy, and the Press copies a held Common or Rare', () => {
  const g = mk(); g.unlockedItems = new Set(['grind-wax']); addItem(g, 'grind-wax');
  pickOffer(g, 1, {}); const c = g.offer.cards[0]; assert.equal(c.id, 'grind-wax'); assert.equal(c.isNew, false); assert.equal(c.to, 2); g.offer = null;
  const P = newPress(0, 0, 0); P.plate = 'legendary'; assert.equal(pressOffer(g, P), true); assert.ok(g.offer.cards.some(x => x.id === 'grind-wax' && x.to === 2 && x.press), 'the Press offers the second copy');
});

test('copies: the offer card line says how many you hold and what the next copy acts as', async () => {
  const { offerCardsFromGame } = await import('../src/ui/dsui-map.js');
  const line = c => offerCardsFromGame({ type: 'item', cards: [c] }, () => ({ name: 'n', text: 't', art: 'a' }), () => null)[0].line;
  assert.equal(line({ id: 'grind-wax', kind: 'item', isNew: true, to: 1, rarity: 'common' }), 'Item');
  assert.equal(line({ id: 'grind-wax', kind: 'item', isNew: false, to: 3, rarity: 'common' }), 'Item · you hold 2 · next ×2.5');
});
