// The ledger drafts D1 and D3 to D7 (Randall's yes 11 Dec 1:04 PM ET): the two riding boons, the Loupe, the four ground and push items, Core and Song traits, the Gilded Ring offer, the Fourth Socket.
// Headless only: nothing here was seen in a real match.
import './sig-all-on.mjs';
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js'; import { spawnEnemy } from '../src/sim/enemies.js';
import { addBlessing, addItem, recompute } from '../src/sim/field.js';
import { BLESSINGS, ITEMS, landPipSec, comboWinSec, itemCap } from '../src/data/items.js';
import { fusionState, statusOn, makeBuild, knock, fusionTick } from '../src/sim/fusion.js';
import { damageEnemy } from '../src/sim/combat.js';
import { gildedRingOffer } from '../src/sim/world.js';
import { traitDmg, traitDeath, famOf } from '../src/sim/traits.js';
import { MONSTERS } from '../src/data/cards.js';

const mk = () => { const g = new Game(5, { mode: 'run', duelist: 'kael', offers: false, difficulty: 'easy' }); g.spawnAcc = -1e9; g.god = true; g.field.monsters.fill(null); g.en.alive.fill(0); return g; };
const husk = (g, dx, dz) => { spawnEnemy(g, 'husk', { x: g.p.x + dx, z: g.p.z + dz }); const i = g.lastSlot; g.en.hp[i] = g.en.mhp[i] = 1e6; return i; };
const B = () => makeBuild('ember-wyvern', 0, null);
const take = (g, id) => { g.items.push(id); recompute(g); g.v2 = g.v2 || {}; };
const grid = g => { g.grid.rebuild(g.en.max, g.en.x, g.en.z, g.en.alive); };
const hurt = (g, i, n = 100) => { const h = g.en.hp[i]; damageEnemy(g, i, n, { noCrit: true, noChain: true }); return h - g.en.hp[i]; };

test('D1: Swiftness, Plenty, Keen Sight and the socket boon are gone; the two riding boons are in', () => {
  for (const id of ['swiftness', 'plenty', 'keensight', 'socket']) assert.equal(BLESSINGS[id], undefined, id);
  for (const id of ['cleanlanding', 'longline']) assert.ok(BLESSINGS[id].ride && BLESSINGS[id].big, id);
  assert.deepEqual([1, 1.5, 2, 3].map(landPipSec), [8, 5.5, 4, 3]); assert.deepEqual([1, 1.5, 2, 3].map(comboWinSec), [0.4, 0.6, 0.8, 1.2]);
});
test('D1: the Long Line holds the combo open longer on the ground, by rarity', async () => {
  const { CTRL } = await import('../src/sim/ride.js'); const g = mk(); assert.equal(g.mods.comboWin, 0); addBlessing(g, 'longline', 3); assert.ok(Math.abs(g.mods.comboWin - 1.2) < 1e-9, 'Legendary +1.2 s over ' + CTRL.comboT);
  const h = mk(); addBlessing(h, 'longline', 1.5); assert.ok(Math.abs(h.mods.comboWin - 0.6) < 1e-9);
});
test('D3 D4: the items exist at the drafted rarities, with their ITEM-01 copies', () => {
  const want = { 'appraisers-loupe': 'rare', 'masons-trowel': 'common', 'trap-layers-spool': 'rare', 'long-lever': 'common', 'rebound-coil': 'rare', 'fourth-socket': 'legendary' };
  for (const [id, r] of Object.entries(want)) { assert.equal(ITEMS[id].rarity, r, id); assert.ok(ITEMS[id].v2, id); assert.equal(itemCap(id), r === 'legendary' ? 1 : r === 'common' ? 5 : 3, id + ': copies by ITEM-01'); }
});
test('D3: the Loupe makes a Revealed enemy take 15% more from a summon that is not Light, and Reveal lasts 1 s longer', () => {
  const g = mk(), i = husk(g, 6, 0); statusOn(g, i, 'light', B(), 0, 1); const t0 = fusionState(g).elT[i * 8 + 6]; const base = hurt(g, i);
  const h = mk(); addItem(h, 'appraisers-loupe'); const j = husk(h, 6, 0); statusOn(h, j, 'light', B(), 0, 1); assert.ok(Math.abs(fusionState(h).elT[j * 8 + 6] - t0 - 1) < 1e-6);
  const more = hurt(h, j); assert.ok(more > base * 1.1, more + ' vs ' + base);
});
test('D4: Long Lever pushes 40% further and the pushed take 10% more; Mason\'s Trowel slows a ground effect\'s clock', () => {
  const g = mk(), i = husk(g, 6, 0); knock(g, i, 1, 0, 10); const v0 = fusionState(g).kvx[i];
  const h = mk(); addItem(h, 'long-lever'); const j = husk(h, 6, 0); knock(h, j, 1, 0, 10); assert.ok(Math.abs(fusionState(h).kvx[j] / v0 - 1.4) < 1e-9);
  assert.ok(hurt(h, j) > hurt(g, i) * 1.05);
  const a = mk(), b = mk(); addItem(b, 'masons-trowel'); for (const x of [a, b]) { fusionState(x).zones.push({ x: x.p.x, z: x.p.z, r: 2, t: 4, dps: 0, el: 'fire', B: null, lvl: 1 }); }
  for (let k = 0; k < 60; k++) { fusionTick(a, 0.05); fusionTick(b, 0.05); } assert.ok(fusionState(b).zones[0].t - fusionState(a).zones[0].t > 0.7, 'Trowel: ' + fusionState(b).zones[0].t + ' vs ' + fusionState(a).zones[0].t);
});
test('D4: Trap-Layer\'s Spool hits an enemy once when it first stands in a ground effect; Rebound Coil hits the one it runs into', () => {
  const g = mk(); addItem(g, 'trap-layers-spool'); g.field.monsters[0] = { id: Object.keys(MONSTERS)[0], level: 4, cd: 99, ang: 0, x: g.p.x + 2, y: g.p.y + 1, z: g.p.z, px: 0, py: 0, pz: 0 };
  const i = husk(g, 6, 0); fusionState(g).zones.push({ x: g.en.x[i], z: g.en.z[i], r: 3, t: 9, dps: 0, el: 'fire', B: null, lvl: 1 }); const h0 = g.en.hp[i]; grid(g);
  for (let k = 0; k < 20; k++) fusionTick(g, 0.05); const h1 = g.en.hp[i]; assert.ok(h1 < h0, 'the first entry hits'); for (let k = 0; k < 20; k++) fusionTick(g, 0.05); assert.equal(g.en.hp[i], h1, 'only once');
  const r = mk(); addItem(r, 'rebound-coil'); const a = husk(r, 6, 0), b = husk(r, 7.0, 0); r.en.hp[b] = r.en.mhp[b] = 1000; grid(r); knock(r, a, 1, 0, 12); for (let k = 0; k < 10; k++) fusionTick(r, 0.05); assert.ok(r.en.hp[b] < 1000, 'the one it hits takes 8% of its max health');
});
test('D5: the Core families and Song carry a trait', () => {
  const fam = f => Object.values(MONSTERS).length && Object.keys(MONSTERS).find(id => famOf(id) === f);
  for (const f of ['core-fire', 'core-lightning', 'core-ice', 'core-light', 'core-dark', 'core-earth', 'core-poison', 'core-wind', 'song']) assert.ok(fam(f), f);
  const g = mk(), i = husk(g, 6, 0), id = Object.keys(MONSTERS).find(x => famOf(x) === 'core-fire'), m = { id, level: 4, cd: 99, ang: 0, x: g.p.x + 2, y: g.p.y + 1, z: g.p.z, px: 0, py: 0, pz: 0 };
  assert.equal(traitDmg(g, m, i), 1.2, 'Core Fire: a fresh enemy'); statusOn(g, i, 'fire', B(), 0, 1); assert.equal(traitDmg(g, m, i), 1, 'Core Fire: a Burning one');
  const s = { ...m, id: Object.keys(MONSTERS).find(x => famOf(x) === 'song') }; g.beat = { pos: 4 * 3 + 0.2 }; assert.equal(traitDmg(g, s, i), 1.15, 'Song: on the beat'); g.beat = { pos: 4 * 3 + 2 }; assert.equal(traitDmg(g, s, i), 1, 'Song: off the beat');
});
test('D6: plain boons cap at x2, riding boons keep x3; the Gilded Ring offers Epic or Legendary only', () => {
  const g = mk(); let epic = 0, leg = 0;
  for (let k = 0; k < 60; k++) { g.offer = null; const s = gildedRingOffer(g, g.p.x, g.p.y, g.p.z); for (const c of s.cards) { assert.ok(c.rarity === 'epic' || c.rarity === 'legendary'); c.rarity === 'epic' ? epic++ : leg++; assert.ok(c.mult <= (BLESSINGS[c.id].ride ? 3 : 2), c.id + ' x' + c.mult); } }
  assert.ok(leg > 0 && epic > leg * 2, 'about 80/20: ' + epic + '/' + leg);
});
test('D7: only the Fourth Socket opens slot 4', () => {
  const g = mk(); const id = Object.keys(MONSTERS)[0]; g.field.monsters[0] = { id, level: 1, cd: 99, ang: 0, x: 0, y: 0, z: 0, px: 0, py: 0, pz: 0, rar: 'common' };
  addItem(g, Object.keys(ITEMS).find(k => ITEMS[k].rarity === 'legendary' && k !== 'fourth-socket' && ITEMS[k].v2)); recompute(g); assert.ok(!g.field.monsters[0].slot4, 'another Legendary does not');
  addItem(g, 'fourth-socket'); recompute(g); assert.ok(g.field.monsters[0].slot4, 'the Fourth Socket does');
});
test('SUM-14: Shadow keeps a hit enemy off you for 1 s once every 5 s; Fossil saves one death a stage and rests 20 s', async () => {
  const { traitHit, traitSave, TRAIT } = await import('../src/sim/traits.js');
  const g = mk(), i = husk(g, 1, 0), sh = Object.keys(MONSTERS).find(x => famOf(x) === 'shadow'), m = { id: sh, level: 4, cd: 99, ang: 0, x: g.p.x + 2, y: g.p.y + 1, z: g.p.z, px: 0, py: 0, pz: 0 };
  traitHit(g, B(), m, i, false, () => {}, 1); assert.equal(g.en.shy[i], 1); assert.equal(g.en.shyCd[i], 5); g.en.shy[i] = 0; traitHit(g, B(), m, i, false, () => {}, 1); assert.equal(g.en.shy[i], 0, 'not again inside 5 s');
  const f = mk(); f.god = false; f.stageN = 1; const fid = Object.keys(MONSTERS).find(x => famOf(x) === 'fossil'); const fm = { id: fid, level: 4, cd: 0, ang: 0, x: f.p.x + 2, y: f.p.y + 1, z: f.p.z, px: 0, py: 0, pz: 0 }; f.field.monsters[0] = fm;
  f.p.hp = 3; f.hurtPlayer(50, true, 'test'); assert.ok(!f.over && f.p.hp === 1, 'left at 1 LP'); assert.equal(fm.rest, 20);
  f.p.hp = 3; f.grace = 0; f.hurtPlayer(50, true, 'test'); assert.ok(f.over, 'only once a stage');
  const h = mk(); h.god = false; h.stageN = 1; h.field.monsters[0] = { ...fm, rest: 0 }; assert.ok(traitSave(h)); h.stageN = 2; h.field.monsters[0].rest = 0; assert.ok(traitSave(h), 'a new stage');
});
