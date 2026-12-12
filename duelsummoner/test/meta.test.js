import { brokerOffer } from '../src/sim/world.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultMeta, deckMods, simMeta, buyUpgrade, upgradeCost, applyRun, rankOf, claim } from '../src/core/meta.js';
import { Game } from '../src/sim/game.js';
import { buildOffer } from '../src/sim/field.js';
import { EARNED_TOMES } from '../src/data/tomes.js';
import { STARTER, QUESTS, DECK_BOX } from '../src/data/meta.js';
import { QUEST_TABS, RARITIES } from '../src/data/quests.js';

test('Deck Box: 12 upgrades, 5 ranks each, bought with Star Chips', () => {
  assert.equal(Object.keys(DECK_BOX).length, 12); for (const k of Object.keys(DECK_BOX)) assert.equal(DECK_BOX[k].cost.length, 5);
  const m = defaultMeta(); assert.equal(upgradeCost(m, 'maxLp'), 20);
  assert.equal(buyUpgrade(m, 10, 'maxLp'), null, 'not enough chips');
  assert.equal(buyUpgrade(m, 100, 'maxLp'), 80); assert.equal(rankOf(m, 'maxLp'), 1);
  for (let i = 0; i < 4; i++) buyUpgrade(m, 3000, 'maxLp'); assert.equal(rankOf(m, 'maxLp'), 5); assert.equal(upgradeCost(m, 'maxLp'), null, 'max rank');
  assert.equal(deckMods(m).maxLp, 25);
});

test('Deck Box modifiers reach the run: LP, Redraws, starting level, Opening Hand', () => {
  const m = defaultMeta(); m.deck = { maxLp: 3, redraws: 4, startLevel: 5, openingHand: 1, armour: 4, luck: 2 }; m.systems = ['redraw'];
  const g = new Game(5, { meta: simMeta(m) });
  assert.equal(g.p.maxHp, 115); assert.equal(g.field.redraws, 2 + 2); assert.equal(g.field.monsters[0].level, 3);
  assert.equal(g.field.spells.filter(Boolean).length, 1, 'one random Spell to start'); assert.equal(g.mods.armour, 2); assert.ok(Math.abs(g.mods.luck - 0.04) < 1e-9);
});

test('Card Library: locked cards and items never appear; a quest makes them ready and Claim opens them (UNLOCK-18)', () => {
  const m = defaultMeta(); const g = new Game(8, { meta: simMeta(m) }); g.level = 2;
  const locked = new Set(EARNED_TOMES); assert.equal(locked.size, 15, 'the fifteen earned tomes start locked');
  for (let k = 0; k < 60; k++) for (const c of buildOffer(g)) assert.ok(!locked.has(c.id), c.id + ' is locked');
  const done = applyRun(m, { timeSurvived: 400, kills: 600, level: 16, fusions: 1, bossKills: 0, wardenKilled: true, overtimeSeconds: 0, tomeLevel: 10, chestsOpened: 0, vasesBroken: 0, tf: { tfQuads: 1, tfElement4: 1 } });
  for (const id of ['fuse1', 'husks500', 'level15', 'survive6', 'trapset', 'warden', 'tome-echo', 'tome-affinity']) assert.ok(done.some(q => q.id === id), id + ' done');       // (the unlock ladder of the big desert adds first-run quests on top)
  for (const id of ['tome-echo', 'tome-affinity']) { assert.ok(m.ready.includes(id) && !m.unlockedCards.includes(id), id + ' waits for Claim'); assert.notEqual(claim(m, 1e6, id), null, id); assert.ok(m.unlockedCards.includes(id), id); }       // a tome's own feat makes it ready (the 5 Dec plan); Claim pays its price (UNLOCK-18)
  assert.ok(!m.unlockedCards.includes('tome-chain'), 'a feat not done keeps its tome locked');
  assert.ok(!applyRun(m, { timeSurvived: 10, kills: 1, level: 1, fusions: 0, bossKills: 0 }).some(q => ['fuse1', 'husks500', 'level15', 'survive6', 'trapset', 'warden'].includes(q.id)), 'a quest pays out once');
  const g2 = new Game(8, { meta: simMeta(m) }); g2.level = 2; let seen = false;
  for (let k = 0; k < 200 && !seen; k++) for (const c of buildOffer(g2)) if (c.id === 'tome-echo' || c.id === 'tome-affinity') seen = true;
  assert.ok(seen, 'unlocked card can be offered now');
});

test('items are filtered by unlocks too (stone and broker)', () => {
  const m = defaultMeta(); for (let seed = 1; seed <= 20; seed++) { const g = new Game(seed, { meta: simMeta(m) }); const B = g.world.broker; for (const t of ['common', 'rare', 'epic', 'legendary']) { g.offer = null; if (brokerOffer(g, B, t)) for (const c of g.offer.cards) assert.ok(STARTER.items.includes(c.id), c.id + ' locked'); } }
});

test('quests are data: tab, rarity, goal, stat and a reward on every entry', () => {
  assert.ok(QUESTS.length >= 40);
  for (const q of QUESTS) { assert.ok(QUEST_TABS.includes(q.tab), q.id + ' tab'); assert.ok(RARITIES.includes(q.rarity), q.id + ' rarity'); assert.ok(q.goal > 0 && q.stat && q.reward, q.id); }
  assert.equal(new Set(QUESTS.map(q => q.id)).size, QUESTS.length, 'ids are unique');
  assert.ok(QUESTS.filter(q => q.reward.card || q.reward.item).length >= 11, 'the original eleven unlocks are kept');
});


test('a bare save: one Monster Zone, one Spell Zone, no Fusion, Redraw, Exile or Pass; each bought feature switches its part on', () => {
  const m = defaultMeta(), g = new Game(5, { meta: simMeta(m) });
  assert.equal(g.field.redraws, 0); assert.equal(g.field.noRedraw, true); assert.equal(g.field.banishes, 0); assert.equal(g.field.noPass, true);
  assert.equal(g.field.monsters.length, 1); assert.equal(g.field.spells.length, 1); assert.equal(g.field.noFusion, true);
  m.systems = ['mz2', 'mz3'];
  assert.equal(new Game(5, { meta: simMeta(m) }).field.monsters.length, 3);
  m.systems = ['mz2', 'mz3', 'mz4', 'sz2', 'sz3', 'sz4', 'redraw', 'pass', 'exile', 'fusion'];
  const h = new Game(5, { meta: simMeta(m) });
  assert.ok(h.field.redraws > 0); assert.ok(!h.field.noRedraw); assert.ok(h.field.banishes > 0); assert.ok(!h.field.noPass); assert.ok(!h.field.noFusion);
  assert.equal(h.field.monsters.length, 4); assert.equal(h.field.spells.length, 4);
});

test('the Deck Box: a feature is bought once in gold, a zone needs the one before it, and the roster starts at 8', async () => {
  const { buySystem, systemState, hasSystem, rosterSize } = await import('../src/core/meta.js');
  const m = defaultMeta();
  assert.equal(rosterSize(m), 8); assert.equal(systemState(m, 'mz3'), 'locked'); assert.equal(systemState(m, 'mz2'), 'ready');
  assert.equal(buySystem(m, 10, 'mz2'), null, 'too poor');
  assert.equal(buySystem(m, 1000, 'mz3'), null, 'needs the second zone first');
  assert.equal(buySystem(m, 1000, 'mz2'), 950); assert.ok(hasSystem(m, 'mz2')); assert.equal(systemState(m, 'mz2'), 'owned');
  assert.equal(buySystem(m, 1000, 'mz2'), null, 'bought once');
  assert.equal(buySystem(m, 1000, 'r9'), 850); assert.equal(rosterSize(m), 9);
});

test('two summons at their cap: the next level-up offers their Fusion first, and taking it fuses them', async () => {
  const { openLevelOffer, fusionsReady, pick } = await import('../src/sim/field.js');
  const g = new Game(7, { offers: false }); const f = g.field; f.monsters[0].level = 10;
  const { MONSTERS } = await import('../src/data/cards.js'); const other = Object.keys(MONSTERS).find(id => id !== f.monsters[0].id);
  f.monsters[1] = Object.assign({}, f.monsters[0], { id: other, level: 10 });
  const ready = fusionsReady(g); assert.ok(ready.length > 0, 'a Fusion is ready');
  g.pendingLevels = 1; openLevelOffer(g); assert.equal(g.offer.type, 'level'); assert.equal(g.offer.cards[0].kind, 'fusion'); assert.equal(g.offer.cards[0].id, ready[0]);
});

test('loot is ridden through: with autoLoot a sealed drop opens as the duelist passes, with no button; without it the prompt still asks', () => {
  const I = { f: 0, r: 0, yaw: 0, jump: false, dash: false, slide: false, use: false, hold: false };
  for (const auto of [false, true]) { const g = new Game(9, { offers: false, autoLoot: auto }); g.god = true; g.spawnAcc = -1e9; g.chests.push({ x: g.p.x + 1, y: g.p.y, z: g.p.z, open: false, kind: 'sealed' }); for (let i = 0; i < 5 && !g.offer; i++) g.step(1 / 60, I); assert.equal(!!g.offer, auto, auto ? 'opened by passing' : 'waits for the button'); }
});

test('Fusion Reactor: it offers every ready Fusion and an Overcharge; Overcharge lifts each summon a level; a Fusion of a Fusion is offered only at a Reactor', async () => {
  const { openChest, chooseCard: pick, fusionsReady, isNested, openLevelOffer } = await import('../src/sim/field.js');
  const g = new Game(7, { offers: false }); const f = g.field; f.monsters[0].level = 4;
  const ch = { x: g.p.x, y: g.p.y, z: g.p.z, open: false, kind: 'reactor' }; g.chests.push(ch); openChest(g, ch);
  assert.equal(g.offer.type, 'reactor'); const oc = g.offer.cards.findIndex(c => c.kind === 'overcharge'); assert.ok(oc >= 0, 'never wasted: Overcharge is always there');
  pick(g, oc); assert.equal(f.monsters[0].level, 5, 'Overcharge: +1 level');
  for (const id of fusionsReady(g)) if (isNested(id)) { g.pendingLevels = 1; openLevelOffer(g); assert.ok(!g.offer.cards.some(c => c.id === id), 'no third parent at a level-up'); }
});

test('item art only: with opts.itemArt (the app) a chest, a shop and the Witness Stones offer only items that have their own model', async () => {
  const { Game } = await import('../src/sim/game.js'); const { itemPool, artOk } = await import('../src/sim/field.js'); const { ITEMS } = await import('../src/data/items.js');
  const g = new Game(77, { mode: 'run', duelist: 'kael', offers: false, terrain: 'open', difficulty: 'easy' });
  assert.ok(itemPool(g, 'common').some(id => !ITEMS[id].v2), 'without the option the old items are still in the pool (tests and tools)');
  g.opts.itemArt = true; for (const t of ['common', 'rare', 'epic', 'legendary']) { const L = itemPool(g, t); assert.ok(L.length > 0, 'a ' + t + ' item with a model exists'); assert.ok(L.every(id => ITEMS[id].v2 && artOk(g, id)), 'every ' + t + ' item offered has a model'); }
});
