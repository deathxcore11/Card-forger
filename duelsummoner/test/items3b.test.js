// The second batch of new-design items (17 more, 28 Nov): each rule checked by numbers in the sim.
import test from 'node:test'; import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js'; import { addItem, chooseCard, fusionsReady } from '../src/sim/field.js';
import { ITEMS, itemCap, ONE_COPY } from '../src/data/items.js'; import { ITEMS3 } from '../src/data/items3.js';
import { spawnEnemy } from '../src/sim/enemies.js'; import { damageEnemy, killEnemy } from '../src/sim/combat.js';
import { v2Tick, v2Attacked, v2Trap, v2Sleeve, v2Took, v2Rate } from '../src/sim/items3.js';
import { makeBuild, buildOf, fusionState } from '../src/sim/fusion.js';
import { damageOf } from '../src/sim/field.js';
const mk = () => { const g = new Game(4711, { mode: 'run', duelist: 'kael', offers: false, terrain: 'open', difficulty: 'easy' }); g.god = true; g.spawnAcc = -1e9; return g; };
const foe = (g, dx, hp, dz) => { spawnEnemy(g, 'husk', { x: g.p.x + dx, z: g.p.z + (dz === undefined ? 1 : dz) }); const i = g.lastSlot; g.en.hp[i] = hp || 4000; return i; };
const mon = g => g.field.monsters.find(Boolean);
const NEW = ['graftwrights-needle', 'razor-deck', 'seventh-bell', 'spectrum-seal', 'loop-seal', 'crown-of-many', 'mirror-card', 'storm-jar', 'frost-mirror', 'overgrowth-seed', 'tailwind-feather', 'blood-purse', 'prism-lens', 'reaction-flask', 'card-sharps-sleeve', 'trap-spring', 'stray-card'];

test('items v2 batch 2: 57 coded, the 17 new ones have a line, a price and their ITEM-01 copies; all at once for ten seconds throws nothing', () => {
  assert.equal(Object.keys(ITEMS3).length, 57);
  for (const id of NEW) { const it = ITEMS[id]; assert.ok(it && it.v2 && it.price > 0 && it.text, id); assert.equal(itemCap(id), it.rarity === 'epic' || it.rarity === 'legendary' || ONE_COPY.includes(id) ? 1 : it.rarity === 'common' ? 5 : 3, id + ': copies by ITEM-01'); assert.ok(!/\bLP\b|undefined/.test(it.text), id); }
  const g = mk(); for (const id of Object.keys(ITEMS3)) assert.ok(addItem(g, id), id);
  for (let k = 0; k < 10; k++) foe(g, 2 + k, 40);
  for (let i = 0; i < 600; i++) g.step(1 / 60, { f: 1, r: 0, yaw: 0, jump: i % 50 === 0, dash: i % 90 === 0, slide: false, use: false, hold: false });
  assert.ok(Number.isFinite(g.p.hp) && g.p.hp > 0);
});
test('Graftwright\'s Needle keeps one more layer, marked extra', () => {
  const a = buildOf('ember-wyvern'), two = makeBuild('t2', 1, [a, buildOf('cinder-hatchling')]);
  const base = makeBuild('t3', 1, [a, two]), more = makeBuild('t3n', 1, [a, two], 1);
  assert.equal(base.chain.length, 2); assert.equal(more.chain.length, 3); assert.ok(more.chain[2].extra && !more.chain[1].extra);
});
test('Storm Jar stores a jump with nowhere to go and lets it go on the next attack; lightning creatures 15% slower', () => {
  const g = mk(); addItem(g, 'storm-jar'); const i = foe(g, 3, 4000, 1);
  g.curSrc = g.srcIndex('ember-wyvern'); damageEnemy(g, i, 10, { noCrit: true, elem: 2 }); assert.equal(g.v2s.jar, 1);
  const m = mon(g); m.x = g.p.x; m.z = g.p.z; const h = g.en.hp[i]; v2Attacked(g, m); assert.equal(g.v2s.jar, 0); assert.ok(g.en.hp[i] < h);
  g.sc = 99; assert.ok(v2Rate(g, m) <= 0);
});
test('Overgrowth Seed: poison stacks jump to the nearest enemy on death', () => {
  const g = mk(); addItem(g, 'overgrowth-seed'); const a = foe(g, 3, 10), b = foe(g, 5, 4000); const S = fusionState(g);
  S.venom[a] = 30; g.curSrc = 0; killEnemy(g, a); assert.equal(S.venom[b], 30); assert.ok(S.el[b] & 8);
});
test('Trap Spring: the nearest creature strikes everything caught', () => {
  const g = mk(); addItem(g, 'trap-spring'); const a = foe(g, 2), b = foe(g, -2); const ha = g.en.hp[a], hb = g.en.hp[b];
  v2Trap(g, [a, b]); assert.ok(g.en.hp[a] < ha && g.en.hp[b] < hb);
});
test('Mirror Card brings a lower item and ends redraws; a common brings none', () => {
  const g = mk(); addItem(g, 'mirror-card'); assert.equal(g.field.redraws, 0);
  const n0 = g.items.length; addItem(g, 'storm-jar'); v2Took(g, 'storm-jar'); assert.equal(g.items.length, n0 + 2); assert.equal(ITEMS[g.items[g.items.length - 1]].rarity, 'rare');
  const n1 = g.items.length; addItem(g, 'stray-card'); v2Took(g, 'stray-card'); assert.equal(g.items.length, n1 + 1);
});
test('Card Sharp\'s Cuff (was Sleeve) adds a card for the lowest creature', () => {
  const g = mk(); addItem(g, 'card-sharps-sleeve'); const cards = []; v2Sleeve(g, cards); assert.equal(cards.length, 1); assert.equal(cards[0].id, mon(g).id); assert.equal(cards[0].to, mon(g).level + 1);
});
test('Crown of Many: damage at the highest level on the field, XP 25% slower', () => {
  const g = mk(); const m = mon(g); const d0 = damageOf(m), xp0 = g.mods.xp; addItem(g, 'crown-of-many'); assert.ok(Math.abs(g.mods.xp - (xp0 - 0.25)) < 1e-9);
  const big = { id: m.id, level: 9, x: 0, z: 0, cd: 0 }; g.field.monsters[3] = big; v2Tick(g, 0.016); assert.equal(m.lvShare, 9); assert.ok(damageOf(m) > d0); assert.equal(m.level, 1);
});
test('Stray Card circles after 20 s and marks the first enemy it touches', () => {
  const g = mk(); addItem(g, 'stray-card'); v2Tick(g, 19); assert.ok(!g.v2s.stray); v2Tick(g, 1.1); assert.ok(g.v2s.stray);
  const c = g.v2s.stray; v2Tick(g, 0.01); const i = foe(g, c.x - g.p.x, 4000, c.z - g.p.z); v2Tick(g, 0.001); assert.ok(g.en.mark[i] > 0); assert.equal(g.v2s.stray, null);
});
test('Blood Purse (5 Dec): a Card Chest never costs health (the purse opens a sealed park chest now: test/items4.test.js)', async () => {
  const { openCardChest } = await import('../src/sim/world.js'); const g = mk(); g.big = true; addItem(g, 'blood-purse'); g.coins = 0;
  const c = { x: g.p.x, y: g.p.y, z: g.p.z, open: false, rarity: 'common' }, hp = g.p.hp; openCardChest(g, c); assert.equal(g.p.hp, hp);
});
test('Seventh Bell: one of a pair may fuse at level 7, once a stage', async () => {
  const { newMonster } = await import('../src/sim/field.js'); const g = mk(); const f = g.field;
  f.monsters[0] = { ...(newMonster ? newMonster('ember-wyvern', 10, g.rcos) : { id: 'ember-wyvern' }), id: 'ember-wyvern', level: 10 }; f.monsters[1] = { ...(newMonster ? newMonster('cinder-hatchling', 7, g.rcos) : { id: 'cinder-hatchling' }), id: 'cinder-hatchling', level: 7 };
  assert.equal(fusionsReady(g).length, 0); addItem(g, 'seventh-bell'); assert.ok(fusionsReady(g).includes('twinflare-tyrant'));
  f.monsters[0].level = 7; assert.equal(fusionsReady(g).length, 0); f.monsters[0].level = 10;
  g.offer = { type: 'fusion', cards: [{ id: 'twinflare-tyrant', kind: 'fusion', isNew: true, to: 1 }], leave: true }; chooseCard(g, 0);
  assert.ok(f.monsters.some(m => m && m.id === 'twinflare-tyrant')); assert.equal(g.v2s.bell, g.stagesCleared | 0);
});
