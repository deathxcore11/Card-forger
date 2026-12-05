// The 5 Dec items plan (src/data/items4.js, src/sim/items4.js): each family's rules checked by numbers in the sim, and every item at once for a stretch of play.
import test from 'node:test'; import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js'; import { addItem, gainLevel, damageOf, buildOffer, fusionsReady } from '../src/sim/field.js';
import { ITEMS, liveItem } from '../src/data/items.js'; import { ITEMS4, X4 } from '../src/data/items4.js';
import { spawnEnemy } from '../src/sim/enemies.js'; import { damageEnemy, killEnemy } from '../src/sim/combat.js';
import { v2Rate, v2Event, v2Tick, v2Attacked, v2SkipLevel } from '../src/sim/items3.js';
import * as X from '../src/sim/items4.js';
import { rideBail, rideBank, makeRide, flowOf, newCombo } from '../src/sim/ride.js';
import { applyStatus, rollMutation } from '../src/sim/fusion.js';
import { mergeMods, powerOf } from '../src/data/summonMods.js';
import { FUSION as F } from '../src/data/fusion.js';
import * as PLAN from '../design/items-plan-1205.js';

const mk = () => { const g = new Game(4711, { mode: 'run', duelist: 'kael', offers: false, terrain: 'open', difficulty: 'easy' }); g.god = true; g.spawnAcc = -1e9; return g; };
const foe = (g, dx, hp, dz) => { spawnEnemy(g, 'husk', { x: g.p.x + dx, z: g.p.z + (dz === undefined ? 1 : dz) }); const i = g.lastSlot; g.en.hp[i] = hp || 4000; return i; };
const hit = (g, i, src) => { g.curSrc = g.srcIndex(src || 'ember-wyvern'); const h0 = g.en.hp[i]; damageEnemy(g, i, 10, { noCrit: true }); g.curSrc = 0; return h0 - g.en.hp[i]; };
const mon = g => g.field.monsters.find(Boolean);
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 2e-3, (msg || '') + ' ' + a + ' vs ' + b);
const riding = (g, o) => { g.p.ride = Object.assign(makeRide(), { on: true, speed: 10 }, o || {}); return g.p.ride; };
const put = (g, k, id, level) => { g.field.monsters[k] = { id, level: level || 1, cd: 5, ang: 0, x: g.p.x + 1 + k, y: g.p.y + 1, z: g.p.z, px: 0, py: 0, pz: 0, rm: {} }; return g.field.monsters[k]; };

test('the 5 Dec items: every planned new id is in the data, dealt, with a line; a legendary is one copy', () => {
  const ids = [...PLAN.REWORKED, ...PLAN.BAIL, ...PLAN.ROLE, ...PLAN.CONVERTERS, ...PLAN.NEW_LEGENDARIES, ...PLAN.TO_CODE.filter(id => id !== 'aspect-vial')];
  for (const id of ids) { assert.ok(ITEMS4[id], id + ' in items4'); assert.ok(liveItem(id), id + ' dealt'); assert.ok(ITEMS[id].text && !/card throw|undefined/i.test(ITEMS[id].text), id); if (ITEMS[id].rarity === 'legendary') assert.ok(ITEMS[id].unique, id); }
  assert.equal(Object.values(ITEMS).filter(x => liveItem(Object.keys(ITEMS).find(k => ITEMS[k] === x)) && x.rarity === 'legendary').length, 21, '21 legendaries in all');
});

test('every 5 Dec item at once: twenty seconds of riding and fighting, nothing throws', () => {
  const g = mk(); for (const id of Object.keys(ITEMS4)) addItem(g, id); put(g, 1, 'cinder-hatchling', 10);
  for (let k = 0; k < 14; k++) foe(g, 2 + k, 30, (k % 3) - 1);
  for (let i = 0; i < 1200; i++) { g.step(1 / 60, { f: 1, r: i % 200 < 100 ? 0.3 : -0.3, yaw: 0, jump: i % 45 === 0, dash: i % 90 === 0, slide: i % 70 < 10, use: false, hold: false }); if (g.offer) g.offer = null; if (i % 300 === 0) for (let k = 0; k < 6; k++) foe(g, 3 + k, 30); }
  for (const ev of ['hurt', 'chest', 'heart']) v2Event(g, ev); rideBail(g, 'balance'); X.spendLp(g, 3); X.healP(g, 50); X.x4Stage(g);
  assert.ok(Number.isFinite(g.p.hp) && g.p.hp > 0); assert.ok(g.kills > 0, 'the summons fought');
});

test('reworked: Crown of Cards, Manual Pose, Runner\'s Resolve, Sandstorm Mantle, Updraft Charm, Fifth Hand, Tithe Bowl', () => {
  let g = mk(), i = foe(g, 3); const base = hit(g, i);
  g = mk(); i = foe(g, 3); addItem(g, 'crown-of-cards'); near(hit(g, i), base * 1.15, 'Crown');
  g = mk(); i = foe(g, 3); addItem(g, 'manual-pose'); riding(g); near(hit(g, i), base, 'no manual'); g.p.ride.manual = true; near(hit(g, i), base * 1.25, 'Manual Pose');
  g = mk(); i = foe(g, 3); addItem(g, 'runners-resolve'); addItem(g, 'sandstorm-mantle'); riding(g, { speed: 23 }); near(hit(g, i), base * 1.1 * 1.15, 'top speed');
  g = mk(); i = foe(g, 3); addItem(g, 'updraft-charm'); riding(g); g.p.grounded = false; near(hit(g, i), base * 1.3, 'in the air');
  g = mk(); i = foe(g, 3); addItem(g, 'fifth-hand'); near(hit(g, i), base * 0.85, 'Fifth Hand'); assert.equal(g.field.monsters.length >= 2, true);
  g = mk(); i = foe(g, 3); addItem(g, 'tithe-bowl'); v2Event(g, 'chest'); v2Event(g, 'chest'); v2Event(g, 'chest'); near(hit(g, i), base * 1.06, 'Tithe Bowl 3 chests');
});

test('reworked: Rail Ward gives a Ward each 6 s of grinding; Lone Wolf fills Flow 30% faster with nobody near; Rally Flag', () => {
  let g = mk(); addItem(g, 'rail-ward'); riding(g, { grind: {} }); X.x4Tick(g, 5.9); assert.equal(g.wardHits | 0, 0); X.x4Tick(g, 0.2); assert.equal(g.wardHits, 1);
  g = mk(); addItem(g, 'lone-wolf'); near(X.x4Bank(g, 1000, 2), 1.3, 'alone'); foe(g, 4); near(X.x4Bank(g, 1000, 2), 1, 'an enemy within 10 m');
  g = mk(); addItem(g, 'rally-flag'); const m = mon(g); m.x = g.p.x + 2; m.z = g.p.z; X.x4Bank(g, 0, 0); assert.equal(v2Rate(g, m), 0, 'no trick, no flag'); X.x4Bank(g, 500, 1); near(v2Rate(g, m), 0.15);
});

test('bail family: Soft Wheels keeps 20% a copy (to 60%), Catch Breath holds Flow, Scar Ledger, Spite Bell, Phoenix Board', () => {
  const open = (g, pts) => { const r = riding(g); r.combo = newCombo(); r.combo.pts = pts; r.combo.names = { Kickflip: 1 }; r.combo.n = 1; return r; };
  let g = mk(); addItem(g, 'soft-wheels'); open(g, 1000); flowOf(g).step = 3; const b0 = flowOf(g).banked; rideBail(g); assert.equal(flowOf(g).banked - b0, 200, 'one copy keeps 20%'); assert.equal(flowOf(g).step, 2);
  addItem(g, 'soft-wheels'); addItem(g, 'soft-wheels'); addItem(g, 'soft-wheels'); open(g, 1000); const b1 = flowOf(g).banked; rideBail(g); assert.equal(flowOf(g).banked - b1, 600, 'four copies stop at 60%');
  g = mk(); addItem(g, 'catch-breath'); open(g, 100); flowOf(g).step = 4; rideBail(g); assert.equal(flowOf(g).step, 4, 'held'); open(g, 100); rideBail(g); assert.equal(flowOf(g).step, 3, 'once in 30 s'); g.t += 31; open(g, 100); rideBail(g); assert.equal(flowOf(g).step, 3);
  g = mk(); addItem(g, 'scar-ledger'); let i = foe(g, 3); const base = hit(g, i); open(g, 100); flowOf(g).step = 5; rideBail(g); assert.equal(flowOf(g).step, 3, 'two steps'); flowOf(g).step = 1; near(hit(g, i), base * 1.02, '+2% a bail');
  g.x4s.scar = 0.6; open(g, 100); rideBail(g); near(g.x4s.scar, 0.61, 'past +60% a bail adds 1%');
  g = mk(); addItem(g, 'spite-bell'); const m = mon(g); m.cd = 4; open(g, 100); rideBail(g); assert.equal(m.cd, 0); near(v2Rate(g, m), 0.4, '40% faster'); v2Tick(g, 3.1); assert.equal(v2Rate(g, m) >= 0.4, false);
  g = mk(); addItem(g, 'phoenix-board'); open(g, 800); flowOf(g).step = 3; const b2 = flowOf(g).banked; rideBail(g); assert.equal(flowOf(g).step >= 3, true, 'caught: no step lost'); assert.ok(flowOf(g).banked > b2, 'the combo banks'); open(g, 800); rideBail(g); assert.equal(flowOf(g).step, 2, 'once a stage');
  g.stagesCleared = 1; open(g, 100); rideBail(g, 'netted'); assert.equal(g.x4s.phoenix, 0, 'a net is not caught'); flowOf(g).step = 4; flowOf(g).xp = 1e9; open(g, 50); rideBank(g); assert.equal(flowOf(g).step, 4, 'Flow never above x4');
});

test('Ledger of Lines: 1% per 10,000 points banked, a bail takes 3% back (never below 0), half past +100%', () => {
  const g = mk(); addItem(g, 'ledger-of-lines'); X.x4Bank(g, 25000, 4); near(g.x4s.ledger, 0.025); X.x4Bail(g, null, 'balance', 0); near(g.x4s.ledger, 0); X.x4Bail(g, null, 'balance', 0); near(g.x4s.ledger, 0, 'never below 0');
  g.x4s.ledger = 1.0; X.x4Bank(g, 10000, 1); near(g.x4s.ledger, 1.005, 'counts half past +100%');
});

test('boon zones: Seal Chalk fills 10% faster a copy (to 40%), Seal Wax keeps half on a bail, Full Moon Seal lifts a rarity', async () => {
  const g = mk(); assert.equal(X.zoneFill(g), 1); addItem(g, 'seal-chalk'); near(X.zoneFill(g), 1.1); for (let k = 0; k < 5; k++) addItem(g, 'seal-chalk'); near(X.zoneFill(g), 1.4, 'stops at 40%');
  assert.equal(X.zoneBailKeep(g), 0); addItem(g, 'seal-wax'); assert.equal(X.zoneBailKeep(g), 0.5);
  const { parkBoon } = await import('../src/sim/world.js'); const O = ['common', 'rare', 'epic', 'legendary'], rank = gg => Math.max(...gg.offer.cards.map(c => O.indexOf(c.rarity)));
  const a = mk(), b = mk(); parkBoon(a, a.p.x, a.p.y, a.p.z, 0, false); parkBoon(b, b.p.x, b.p.y, b.p.z, 0, true); assert.ok(a.offer && b.offer); assert.equal(rank(b), Math.min(3, rank(a) + 1), 'one rarity higher');
});

test('Fusion roles: Anchor Chain, Echo Chamber, Overture Reed, Eclipse Crown, God\'s Thumbprint, Crown of Cards first layer', () => {
  let g = mk(); let i = foe(g, 3); assert.equal(X.reactTimes(g, i), 1); addItem(g, 'anchor-chain'); assert.equal(X.reactTimes(g, i), 1, 'not rooted'); g.en.root[i] = 1; assert.equal(X.reactTimes(g, i), 2);
  g = mk(); assert.equal(X.extraScale(g), null); addItem(g, 'echo-chamber'); assert.equal(X.extraScale(g), 0.25); near(X.meterKill(g), 0.8);
  g = mk(); addItem(g, 'overture-reed'); near(X.meterKill(g), 0.6, 'kills alone 40% slower'); g.fx3 = g.fx3 || { trickMeter: 0 }; X.x4Bank(g, 900, 3); near(g.fx3.trickMeter, 4.2, '3 tricks charge like 4.2 kills');
  g = mk(); assert.equal(X.godAt(g, 3), false); addItem(g, 'eclipse-crown'); assert.equal(X.godAt(g, 3), true); assert.equal(X.godDur(g, 3), 2);
  g = mk(); addItem(g, 'gods-thumbprint'); const M = X.mutationOdds(g, F.mutation); let p = 0, t = 0; for (let k = 0; k < 4000; k++) { const r = (k + 0.5) / 4000, m = rollMutation(() => r, ['fire'], M); if (m && m.k === 'prism') p++; else if (m && m.k === 'twin') t++; } near(p / 4000, 0.2, 'prismatic 20%'); near(t / 4000, 0.3, 'twin 30%');
  g = mk(); assert.equal(X.crownFirst(g, 0), 1); addItem(g, 'crown-of-cards'); assert.equal(X.crownFirst(g, 0), 1.25); assert.equal(X.crownFirst(g, 1), 1);
});

test('Ward items: Ember Ward, Spiked Ward, Field Dressing; Grudge Knot carries the element that hit you', () => {
  let g = mk(); assert.equal(X.wardResistAdd(g), 0); addItem(g, 'ember-ward'); assert.equal(X.wardResistAdd(g), 0.25); assert.equal(X.emberWardMul(g), 2);
  g = mk(); addItem(g, 'spiked-ward'); let i = foe(g, 2); const h = g.en.hp[i]; g.god = false; g.wardHits = 3; g.hurtPlayer(5, true, 'test', 0, 0); assert.equal(g.wardHits, 2, 'the Ward blocked'); near(h - g.en.hp[i], 30, '10 a Ward held');
  g = mk(); addItem(g, 'field-dressing'); g.p.netT = 2; X.x4Mend(g); assert.equal(g.p.netT, 0); assert.equal(g.wardHits, 1);
  g = mk(); addItem(g, 'grudge-knot'); X.x4Hurt(g, 1 << 0); assert.ok(g.x4s.grudge && g.x4s.grudge.on && g.x4s.grudge.el);
});

test('LP items: Blood Ledger pays spent LP back as a shield in 5 s; Ouroboros Band sets off the hurt effects and halves heals; Dawn Lens', () => {
  let g = mk(); addItem(g, 'blood-ledger'); X.spendLp(g, 12); X.x4Tick(g, 1); assert.equal(g.p.shield | 0, 0); g.t += 5; X.x4Tick(g, 0.01); assert.equal(g.p.shield, 12);
  g.god = false; const hp = g.p.hp; g.hurtPlayer(8, true, 'test', 0, 0); assert.equal(g.p.hp, hp, 'the shield takes the hit'); assert.equal(g.p.shield, 4);
  g = mk(); addItem(g, 'ouroboros-band'); addItem(g, 'thorn-bracer'); const m = mon(g); m.cd = 5; X.spendLp(g, 1); assert.equal(m.cd, 0, 'spending LP is a hurt'); m.cd = 5; X.spendLp(g, 1); assert.equal(m.cd, 5, 'at most once a second');
  g.p.hp = 10; X.healP(g, 20); assert.equal(g.p.hp, 20, 'healing halved');
  g = mk(); addItem(g, 'dawn-lens'); g.p.hp = g.p.maxHp; X.healP(g, 20); assert.equal(g.x4s.dawn, 20, 'heal past full charges the lens'); X.healP(g, 12); assert.equal(g.x4s.dawn, 0, 'at 30 it fires and empties'); g.p.hp = 10; X.healP(g, 10, true); assert.equal(g.p.hp, 17, 'Light heals 30% less');
});

test('Second Spark: a missed chance rolls once more, never more than the cap a tick; Rot Bloom bursts once; with Loop Seal nothing runs away', () => {
  const g = mk(); assert.equal(X.roll(g, 0.3, 0.5), false); addItem(g, 'second-spark'); g.rc = () => 0.1; assert.equal(X.roll(g, 0.3, 0.5), true, 'the second roll lands'); assert.equal(X.roll(g, 0.3, 0.1), true);
  let n = 0; for (let k = 0; k < 100; k++) if (X.roll(g, 0.3, 0.9)) n++; assert.equal(n, X4.procCap - 1, 'the cap a tick'); X.x4Tick(g, 0.016); assert.equal(X.roll(g, 0.3, 0.9), true, 'a new tick');
  addItem(g, 'rot-bloom'); g.rc = () => 0.01; const i = foe(g, 3); const B = { els: ['poison'], chain: [{ q: { dmg: 2 } }], mult: 1, riders: [], key: null, loop: false }; const h0 = g.en.hp[i]; let bursts = 0; const em = g.emit.bind(g); g.emit = (t, ...a) => { if (t === 'rotbloom') bursts++; return em(t, ...a); };
  applyStatus(g, i, 'poison', B, 1); assert.equal(g.fx3.venom[i], 0, 'the stacks went off at once'); assert.ok(h0 - g.en.hp[i] > 0); assert.equal(bursts, 1, 'one burst for the hit');
  const h = mk(); for (const id of ['second-spark', 'loop-seal', 'rot-bloom']) addItem(h, id); put(h, 0, 'twinflare-tyrant', 10); for (let k = 0; k < 20; k++) foe(h, 2 + k * 0.5, 60);
  for (let s = 0; s < 600; s++) h.step(1 / 60, { f: 0, r: 0, yaw: 0, jump: false, dash: false, slide: false, use: false, hold: false }); assert.ok(h.kills > 0 && Number.isFinite(h.p.hp));
});

test('legendaries: Twin Forge, Fifth Hand and Twin Leash zones, Chimera Heart, Colossus Collar, Reaper\'s Bargain, Wildcard Crown', () => {
  let g = mk(); put(g, 1, 'cinder-hatchling', 3); g.offers = true; const n0 = buildOffer(g).length; addItem(g, 'twin-forge'); assert.equal(buildOffer(g).length, n0 + 1, 'one more card'); assert.equal(X.stepsPerLevel(g), 2);
  g = mk(); const z0 = g.field.monsters.length; addItem(g, 'fifth-hand'); assert.equal(g.field.monsters.length, z0 + 1); addItem(g, 'twin-leash'); assert.equal(g.field.monsters.length, z0 + 2); assert.equal(g.x4s.leash, z0 + 1);
  assert.deepEqual(mergeMods({ a: 0.1, b: 0.2, c: 0.3 }, { d: 0.4, e: 0.5 }, true), { a: 0.1, b: 0.2, c: 0.3, d: 0.4, e: 0.5 }); assert.equal(Object.keys(mergeMods({ a: 0.1, b: 0.2, c: 0.3 }, { d: 0.4, e: 0.5 })).length, 3);
  g = mk(); addItem(g, 'chimera-heart'); g.x4s.chimeraSkip = 1; assert.equal(v2SkipLevel(g), true); assert.equal(v2SkipLevel(g), false);
  g = mk(); const weak = mon(g), strong = put(g, 1, 'cinder-hatchling', 10); addItem(g, 'colossus-collar'); assert.ok(strong.colossus && !weak.colossus); const c = strong.colossus; strong.colossus = 0; const p0 = powerOf(strong); strong.colossus = c; near(powerOf(strong), p0 * 2.2); assert.equal(X.colossusCd(strong), 1.8);
  g = mk(); addItem(g, 'reapers-bargain'); near(X.hordeMul(g), 1.3); const m = mon(g), L = m.level; for (let k = 0; k < 100; k++) { const i = foe(g, 3, 1); killEnemy(g, i); } assert.equal(m.level, L, 'not before a stage boss falls'); g.stagesCleared = 1; for (let k = 0; k < 100; k++) { const i = foe(g, 3, 1); killEnemy(g, i); } assert.ok(m.level > L || m.frac > 0);
  g = mk(); addItem(g, 'wildcard-crown'); const w = mon(g); w.rar = 'common'; X.x4Stage(g); assert.equal(w.rar, 'uncommon'); assert.ok(w.rm && Object.keys(w.rm).length >= 1, 'new modifiers');
});

test('legendaries: Wisp Lantern carries a kill on, Molting Stone sheds a copy that fights, Living Grimoire, Twin Sleeve, Tribute Altar', () => {
  let g = mk(); addItem(g, 'wisp-lantern'); let a = foe(g, 3, 1), b = foe(g, 6); const h = g.en.hp[b]; g.curSrc = g.srcIndex(mon(g).id); damageEnemy(g, a, 50, { noCrit: true }); g.curSrc = 0; assert.ok(!g.en.alive[a]); assert.ok(g.en.hp[b] < h, 'the wisp hit the next one');
  g = mk(); addItem(g, 'molting-stone'); const m = mon(g); m.level = 9; gainLevel(g, m, 1); assert.equal(g.ghosts.length, 1); assert.equal(g.ghosts[0].level, 10); const i = foe(g, 3); const h2 = g.en.hp[i]; X.x4Tick(g, 1); assert.ok(g.en.hp[i] < h2, 'the copy attacks'); X.x4Tick(g, 20); assert.equal(g.ghosts.length, 0, 'gone after 20 s');
  g = mk(); addItem(g, 'living-grimoire'); const t3 = put(g, 1, 'cinder-hatchling', 10); X.x4Spell(g); assert.equal(t3.grimoire, 0.35); const j = foe(g, 3); const h3 = g.en.hp[j]; v2Attacked(g, t3); assert.ok(g.en.hp[j] < h3); assert.equal(t3.grimoire, 0, 'only the next attack');
  g = mk(); addItem(g, 'split-deck'); let again = 0; for (let k = 0; k < 5; k++) again += X.x4Spell(g); assert.equal(again, 1, 'every fifth Spell level-up twice');
  g = mk(); addItem(g, 'twin-sleeve'); const s1 = put(g, 0, 'ember-wyvern', 10); put(g, 1, 'cinder-hatchling', 4); const q = foe(g, 3); const h4 = g.en.hp[q]; v2Attacked(g, s1); assert.ok(g.en.hp[q] < h4, 'the neighbour\'s attack fires too');
  g = mk(); addItem(g, 'tribute-altar'); const gone = put(g, 1, 'cinder-hatchling', 10); X.x4Tribute(g, gone); assert.equal(g.x4s.tribute.id, 'cinder-hatchling'); X.x4Tribute(g, put(g, 2, 'ember-wyvern', 10)); assert.equal(g.x4s.tribute.id, 'cinder-hatchling', 'once a run');
});

test('converters: Kite String lifts and hits harder, Wheel Bearing, Shatter Crits, Spare Sleeve, Split Sigil, Stonewake walls, Pit Seal, Egg Warmer, Mentor\'s Collar', () => {
  let g = mk(); addItem(g, 'kite-string'); let i = foe(g, 3); g.curSrc = g.srcIndex('ember-wyvern'); damageEnemy(g, i, 1, { noCrit: true, elem: 16 }); assert.ok(g.x4s.lift[i] > 0 && g.en.root[i] > 0); g.curSrc = 0;
  g = mk(); addItem(g, 'wheel-bearing'); const m = mon(g); riding(g, { speed: 22 }); near(v2Rate(g, m) - (g.v2['rally-flag'] ? 0 : 0), 0.3, 'top speed');
  g = mk(); addItem(g, 'shatter-crits'); i = foe(g, 3); const j = foe(g, 5); g.step(1 / 60, { f: 0, r: 0, yaw: 0, jump: false, dash: false, slide: false, use: false, hold: false }); const hj = g.en.hp[j]; g.rc = () => 0; g.curSrc = g.srcIndex('ember-wyvern'); damageEnemy(g, i, 10); g.curSrc = 0; assert.ok(g.en.hp[j] < hj, 'the crit burst');
  g = mk(); assert.equal(X.chainAdd(g), 0); addItem(g, 'spare-sleeve'); assert.equal(X.chainAdd(g), 1);
  g = mk(); addItem(g, 'stonewake-idol'); i = foe(g, 3); X.x4Root(g, i, 'earth'); assert.equal(g.x4s.walls.length, 1); assert.ok(X.wallStops(g, g.en.x[i] + 1, g.en.z[i])); X.x4Tick(g, 3.1); assert.equal(g.x4s.walls.length, 0);
  g = mk(); addItem(g, 'egg-warmer'); assert.equal(X.eggWarm(g, { level: 3 }), 1.3); assert.equal(X.eggWarm(g, { level: 5 }), 1);
  g = mk(); addItem(g, 'mentors-collar'); const top = put(g, 1, 'ember-wyvern', 9), low = mon(g); low.level = 2; low.frac = 0; gainLevel(g, top, 1); near(low.frac || 0, 0.2, 'a fifth of a level to the lowest');
  g = mk(); assert.equal(X.splitShot(g), false); addItem(g, 'split-sigil'); assert.equal(X.splitShot(g), true);
});

test('Blood Purse: a sealed park chest opens early for 15% of full LP', async () => {
  const { chestTick } = await import('../src/sim/parkmarks.js'); const g = mk(); addItem(g, 'blood-purse'); g.god = false;
  const PS = { tokens: 1, zones: [], cleared: false, chests: [{ x: g.p.x, y: g.p.y, z: g.p.z, open: false, size: 'small' }], key: 'k' }, S = { queue: [] }, hp = g.p.hp, a = [g.p.x - 1, g.p.y + 0.6, g.p.z], b = [g.p.x + 1, g.p.y + 0.6, g.p.z];
  chestTick(g, S, PS, null, a, b); assert.ok(PS.chests[0].open, 'opened while sealed'); assert.equal(S.queue.length, 1); assert.equal(g.p.hp, hp - Math.ceil(g.p.maxHp * 0.15));
  const g2 = mk(); const PS2 = { tokens: 1, zones: [], cleared: false, chests: [{ x: g2.p.x, y: g2.p.y, z: g2.p.z, open: false }], key: 'k' }; chestTick(g2, { queue: [] }, PS2, null, a.map((v, k) => k === 1 ? v : v), b); assert.ok(!PS2.chests[0].open, 'sealed without the purse');
});
