import test from 'node:test'; import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { itemChestOffer } from '../src/sim/field.js';
import { ITEMS, liveItem } from '../src/data/items.js';
import { defaultMeta, simMeta, setCardEnabled } from '../src/core/meta.js';

// a save that has unlocked every live Common and bought the Offer Pool Switch
const allCommons = () => Object.keys(ITEMS).filter(id => liveItem(id) && ITEMS[id].rarity === 'common');
const saveWithAllCommons = () => { const m = defaultMeta(); m.systems = ['bestiary', 'pool']; for (const id of allCommons()) if (!m.unlockedItems.includes(id)) m.unlockedItems.push(id); return m; };
const rollChests = (meta, n) => { const out = { common: 0, rare: 0, epic: 0, legendary: 0 };
  for (let s = 1; s <= n; s++) { const g = new Game(s, { mode: 'run', duelist: 'wend', difficulty: 'easy', terrain: 'open', offers: false, roster: true, itemArt: true, meta: simMeta(meta) }); const o = itemChestOffer(g, { kind: 'chest' }); if (o) out[o.reveal]++; }
  return out; };

// regression (qa/regression-log.md, 12 Dec): with the Offer Pool Switch every Common could be switched off (the floor of 6 counted cards and items together),
// and a Chest that rolled Common then climbed to Rare: most Chest rolls became Rares
test('switches: the exact input that broke (every Common switched off, then roll Chests) leaves Common Chests Common', () => {
  const m = saveWithAllCommons(); for (const id of allCommons()) setCardEnabled(m, id, false);
  const on = simMeta(m).items.filter(id => ITEMS[id] && ITEMS[id].rarity === 'common');
  assert.ok(on.length >= 1, 'at least one Common stays on');
  const r = rollChests(m, 120); assert.ok(r.common > r.rare, 'Common Chest rolls stay Common: ' + JSON.stringify(r));
});

import { setSwitch, switchOf, clearSwitches, restoreSwitches, setCount, switchSummary, runMust, migrateSwitches } from '../src/core/switches.js';
import { claim, claimPrice, evaluateQuests, buySystem } from '../src/core/meta.js';
import { STARTER } from '../src/data/starter.js';
import { QUESTS } from '../src/data/quests.js';
const earned = (rarity, n) => Object.keys(ITEMS).filter(id => liveItem(id) && ITEMS[id].rarity === rarity && !STARTER.items.includes(id)).slice(0, n || 1);
const tools = (...ids) => { const m = defaultMeta(); m.systems = ['bestiary', ...ids]; return m; };

test('switches: Off needs the Offer Pool Switch, Must needs Must Pick; a starter is never Off but can be a Must', () => {
  const [c] = earned('common'), m = tools(); m.unlockedItems.push(c);
  assert.deepEqual(setSwitch(m, c, 'off'), { ok: false, why: 'tool' }); m.systems.push('pool');
  assert.equal(setSwitch(m, c, 'off').ok, true); assert.equal(switchOf(m, c), 'off'); assert.ok(!simMeta(m).items.includes(c));
  assert.equal(setSwitch(m, STARTER.items[0], 'off').why, 'starter');
  assert.equal(setSwitch(m, c, 'must').why, 'tool'); m.systems.push('mustpick');
  assert.equal(setSwitch(m, STARTER.items[0], 'must').ok, true, 'a starter can be the Must');
});
test('switches: Must is Common or Rare items only, one item and one Sleeve at a time, and a second Must replaces the first', () => {
  const m = tools('pool', 'mustpick'), [c] = earned('common'), [r] = earned('rare'), [e] = earned('epic'), [l] = earned('legendary'); m.unlockedItems.push(c, r, e, l); m.unlockedCards.push('tome-chain');
  assert.equal(setSwitch(m, e, 'must').why, 'rarity'); assert.equal(setSwitch(m, l, 'must').why, 'rarity');
  assert.equal(setSwitch(m, c, 'must').replaced, null); assert.equal(setSwitch(m, r, 'must').replaced, c, 'the old Must is named for "X is no longer your Must."');
  assert.equal(switchOf(m, c), 'on'); assert.equal(switchOf(m, r), 'must');
  assert.equal(setSwitch(m, 'tome-chain', 'must').ok, true); assert.deepEqual(runMust(m), { item: r, sleeve: 'tome-chain' });
  assert.deepEqual(simMeta(m).must, { item: r, sleeve: 'tome-chain' }, 'the Musts ride in opts.meta, so replays and run codes keep them');
  assert.equal(switchSummary(m, id => id), 'Must: ' + r + ', tome-chain');
  setSwitch(m, r, 'off'); assert.equal(switchOf(m, r), 'off'); assert.deepEqual(runMust(m), { sleeve: 'tome-chain' }, 'switching the Must off ends it');
});
test('switches: the floor keeps one On in every rarity and in the Sleeve pool; Clear and Undo', () => {
  const m = tools('pool', 'mustpick'), ids = earned('epic', 3); m.unlockedItems.push(...ids); m.unlockedCards.push('tome-chain', 'tome-spread');
  for (const id of ids) setSwitch(m, id, 'off');
  const epicsOn = simMeta(m).items.filter(id => ITEMS[id].rarity === 'epic'); assert.ok(epicsOn.length >= 1);
  // a pool with only earned members: every one but the last may go Off
  const solo = tools('pool'); solo.unlockedItems = ids.slice(); solo.unlockedCards = ['tome-chain', 'tome-spread'];
  assert.equal(setSwitch(solo, ids[0], 'off').ok, true); assert.equal(setSwitch(solo, ids[1], 'off').ok, true); assert.equal(setSwitch(solo, ids[2], 'off').why, 'floor');
  assert.equal(setSwitch(solo, 'tome-chain', 'off').ok, true); assert.equal(setSwitch(solo, 'tome-spread', 'off').why, 'floor');
  setSwitch(m, 'tome-chain', 'must'); const n = setCount(m, 'item'); assert.ok(n >= 2);
  const snap = clearSwitches(m, 'item'); assert.equal(setCount(m, 'item'), 0); assert.equal(switchOf(m, 'tome-chain'), 'must', 'Clear on Items leaves the Sleeves alone');
  restoreSwitches(m, snap); assert.equal(setCount(m, 'item'), n, 'Undo puts every switch back');
});
test('switches: an old save with a starter Off or a whole rarity Off is put right on load', () => {
  const m = defaultMeta(); m.libraryOff = [STARTER.items[0], 'tome-tempo']; migrateSwitches(m); assert.deepEqual(m.libraryOff, []);
});
test('Must item: the first Chest that rolls its rarity gives it, the odds never change, and only once', () => {
  const m = tools('pool', 'mustpick'), [c] = earned('common'); m.unlockedItems.push(c); setSwitch(m, c, 'must');
  const plain = tools('pool'); plain.unlockedItems.push(c);
  for (let s = 1; s <= 30; s++) {
    const mk = meta => new Game(s, { mode: 'run', duelist: 'wend', difficulty: 'easy', terrain: 'open', offers: false, roster: true, itemArt: true, meta: simMeta(meta) });
    const g = mk(m), h = mk(plain), a = itemChestOffer(g, { kind: 'chest' }), b = itemChestOffer(h, { kind: 'chest' });
    assert.equal(a.reveal, b.reveal, 'the Must never changes the rolled rarity');
    if (a.reveal === 'common') { assert.equal(a.cards[0].id, c, 'the first Common Chest gives the Must'); const a2 = []; for (let k = 0; k < 12; k++) { const o = itemChestOffer(g, { kind: 'chest' }); if (o.reveal === 'common') a2.push(o.cards[0].id); } assert.ok(a2.filter(id => id === c).length < a2.length || a2.length === 0, 'it is given once, then Chests roll as before'); }
    else assert.notEqual(a.cards[0].id, c);
  }
});
test('Must Sleeve: dealt at the first level-up with a free Sleeve slot, once', async () => {
  const { openLevelOffer } = await import('../src/sim/field.js');
  const m = tools('pool', 'mustpick', 'sz2'); m.unlockedCards.push('tome-chain'); setSwitch(m, 'tome-chain', 'must');
  const g = new Game(7, { mode: 'run', duelist: 'wend', difficulty: 'easy', terrain: 'open', roster: true, itemArt: true, meta: simMeta(m) });
  const plain = new Game(7, { mode: 'run', duelist: 'wend', difficulty: 'easy', terrain: 'open', roster: true, itemArt: true, meta: simMeta(tools('pool', 'sz2')) });
  g.pendingLevels = 1; openLevelOffer(g); plain.pendingLevels = 1; openLevelOffer(plain);
  assert.ok(g.offer.cards.some(c => c.id === 'tome-chain'), 'in the first offer'); assert.equal(g.offer.cards.length, plain.offer.cards.length, 'one card of the normal offer, not an extra');
  const seen = []; for (let k = 0; k < 6; k++) { g.offer = null; g.pendingLevels = 1; openLevelOffer(g); if (g.offer) seen.push(g.offer.mustSleeve ? 1 : 0); } assert.ok(!seen.includes(1), 'not forced again after it was passed');
});
test('Claim: a finished feat makes an item ready; Claim pays its price by rarity; Must Pick is sold for 300 after the Offer Pool Switch', () => {
  const q = QUESTS.find(x => x.reward && x.reward.item && x.stat === 'best.level'), m = defaultMeta(); m.best.level = q.goal; evaluateQuests(m);       // (an item task since UNLOCK-19: Reach level N in one run)
  const id = q.reward.item; assert.ok(!m.unlockedItems.includes(id), 'the feat does not give it'); assert.ok(m.ready.includes(id));
  const p = claimPrice(id); assert.equal(claim(m, p - 1, id), null, 'short of Tribute'); assert.equal(claim(m, p + 5, id), 5); assert.ok(m.unlockedItems.includes(id)); assert.ok(!m.ready.includes(id));
  const t = tools('pool'); assert.equal(buySystem(t, 300, 'mustpick'), 0); const u = tools(); assert.equal(buySystem(u, 999, 'mustpick'), null, 'needs the Offer Pool Switch');
});
