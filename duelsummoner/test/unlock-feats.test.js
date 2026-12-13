// UNLOCK-14 (Randall, 11 Dec): the desert's duelists open by feats, and the seven new counters count. Headless only: nothing here was seen in a real match.
import './sig-all-on.mjs';
import test from 'node:test'; import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { spawnEnemy } from '../src/sim/enemies.js';
import { damageEnemy } from '../src/sim/combat.js';
import { fusionState, statusOn, fusionTick, makeBuild } from '../src/sim/fusion.js';
import { defaultMeta, applyRun, statValue } from '../src/core/meta.js';
import { runResults } from '../src/sim/results.js';
import { FEATS, altarWord, ALTAR_NAMES } from '../src/data/unlockFeats.js';
import { DUELISTS } from '../src/data/cards.js';
import { duelistState, buyDuelist } from '../src/core/duelists.js';
import { huntSpots, huntTick } from '../src/sim/hunt.js';
import { heightAt } from '../src/sim/terrain.js';
import { emptyRecord } from '../src/sim/input.js';

const rep = o => Object.assign({ duelist: 'wend', map: 'desert', difficulty: 'easy', mode: 'run', result: 'loss', kills: 5, stagesCleared: 0, timeSurvived: 60 }, o);
// UNLOCK-14 + UNLOCK-01: a feat EARNS the rival; its use is then bought with Tribute (the feat used to hand it over free, fixed 13 Dec)
const earnedOf = (m, id) => duelistState(m, id).state === 'earned';
test('feats: each desert duelist opens when its stat reaches its goal, and not before', () => {
  const m = defaultMeta(); assert.deepEqual(FEATS.map(f => f.id), ['straw', 'brann', 'juno', 'pell', 'vesh', 'corvin', 'oren', 'mira']);
  for (const f of FEATS) assert.ok(!earnedOf(m, f.id), f.id + ' is not in a fresh save');
  applyRun(m, rep({})); applyRun(m, rep({})); assert.ok(!earnedOf(m, 'straw')); applyRun(m, rep({})); assert.ok(earnedOf(m, 'straw'), 'Straw: the 3rd run');
  applyRun(m, rep({ ride: { slams: 299 } })); assert.ok(!earnedOf(m, 'brann')); applyRun(m, rep({ ride: { slams: 1 } })); assert.ok(earnedOf(m, 'brann'), 'Brann: 300 slams in total');
  applyRun(m, rep({ tf: { tfGraveRoad: 1 } })); assert.ok(earnedOf(m, 'juno'), 'Juno: the Grave Road');
  applyRun(m, rep({ tf: { tfWagers: 2 } })); assert.ok(!earnedOf(m, 'pell')); applyRun(m, rep({ tf: { tfWagers: 1 } })); assert.ok(earnedOf(m, 'pell'), 'Pell: 3 wagers won');
  applyRun(m, rep({ tf: { tfHuskKills: 999 } })); assert.ok(!earnedOf(m, 'vesh')); applyRun(m, rep({ tf: { tfHuskKills: 1 } })); assert.ok(earnedOf(m, 'vesh'), 'Vesh: 1,000 Dust Husks');
  applyRun(m, rep({ tomeLevel: 29 })); assert.ok(!earnedOf(m, 'oren')); applyRun(m, rep({ tomeLevel: 30 })); assert.ok(earnedOf(m, 'oren'), 'Oren: a Sleeve to level 30');
  applyRun(m, rep({ ride: { grindSec: 599 } })); assert.ok(!earnedOf(m, 'mira')); applyRun(m, rep({ ride: { grindSec: 1 } })); assert.ok(earnedOf(m, 'mira'), 'Mira: 10 minutes of grind in total');
  assert.ok(!earnedOf(m, 'corvin')); applyRun(m, rep({ secretsBeaten: ['sleeping-ace'] })); assert.ok(earnedOf(m, 'corvin'), 'Corvin: the Sleeping Ace beaten');
});
test('feats: a done feat makes the rival buyable, not owned, and buying it with Tribute adds it to the riders', () => {
  const m = defaultMeta(); for (let i = 0; i < 3; i++) applyRun(m, rep({}));
  assert.ok(!m.duelists.includes('straw'), 'the feat does not hand Straw over');
  const st = duelistState(m, 'straw'); assert.equal(st.state, 'earned'); assert.ok(st.price > 0, 'Straw has a Tribute price');
  assert.equal(buyDuelist(m, 'straw', st.price - 1), -1, 'short of Tribute: refused');
  assert.equal(buyDuelist(m, 'straw', st.price + 5), 5, 'bought'); assert.ok(m.duelists.includes('straw')); assert.equal(duelistState(m, 'straw').state, 'open');
});
test('feats: the duelist screen says the feat, not a duel, for a locked duelist', () => {
  for (const f of FEATS) { const st = duelistState(defaultMeta(), f.id); assert.equal(st.state, 'locked', f.id); assert.equal(st.line, f.short, f.id); }
  assert.ok(/Beat Nemesh|Find and beat Nemesh/.test(duelistState(defaultMeta(), 'nemesh').line), 'the hunt keeps its words');
});
test('altar words: held (UNLOCK-16): every altar spells SUMMON until the new ways to wake a secret duelist are decided', () => { assert.equal(ALTAR_NAMES, false); assert.equal(altarWord('thrum'), 'SUMMON'); assert.equal(altarWord(), 'SUMMON'); });
test('counters: Dust Husk kills, burn kills, enemies poisoned and frozen at once, elite kills and air time are counted by the sim and kept by the save', () => {
  const g = new Game(5, { mode: 'run', duelist: 'kael', offers: false, difficulty: 'easy' }); g.spawnAcc = -1e9; g.god = true; g.field.monsters.fill(null); g.en.alive.fill(0);
  const mk = (k, dx) => { spawnEnemy(g, k, { x: g.p.x + dx, z: g.p.z + 8 }); const i = g.lastSlot; g.en.hp[i] = 5; return i; };
  const a = mk('husk', 3); damageEnemy(g, a, 99, { noCrit: true }); assert.equal(g.tf.tfHuskKills, 1, 'a Dust Husk');
  const b = mk('seer', 4); damageEnemy(g, b, 99, { noCrit: true }); assert.equal(g.tf.tfHuskKills, 1, 'not a seer');
  const c = mk('husk', 5); g.en.burn[c] = 3; g.en.burnDps[c] = 1; damageEnemy(g, c, 99, { noCrit: true }); assert.equal(g.tf.tfBurnKills, 1, 'a kill while burning'); assert.equal(g.tf.tfHuskKills, 2);
  const B = makeBuild('ember-wyvern', 0, null), S = fusionState(g), ids = []; for (let k = 0; k < 12; k++) ids.push(mk('husk', 6 + k * 0.5));
  for (const i of ids) { g.en.hp[i] = 1e6; statusOn(g, i, 'poison', B, 0, 1); } fusionTick(g, 1 / 60); assert.equal(g.tf.tfPoisoned, 12, 'twelve poisoned at once');
  for (const i of ids.slice(0, 5)) { S.el[i] |= 4; S.elT[i * 8 + 2] = 5; g.en.root[i] = 3; } fusionTick(g, 1 / 60); assert.equal(g.tf.tfFrozen, 5, 'five frozen at once (Ice on them and held)');
  for (const i of ids.slice(5)) { S.el[i] |= 4; S.elT[i * 8 + 2] = 5; } fusionTick(g, 1 / 60); assert.equal(g.tf.tfFrozen, 5, 'Chilled but not held is not frozen');
  g.elitesKilled = 4; g.rflow = { step: 1, xp: 0, idle: 0, best: 0, slams: 0, banked: 0, airSec: 7.5, grindSec: 0 };
  const r = runResults(g); assert.equal(r.tf.tfPoisoned, 12); assert.equal(r.elitesKilled, 4); assert.equal(r.ride.airSec, 7.5);
  const m = defaultMeta(); applyRun(m, rep(r)); applyRun(m, rep(Object.assign({}, r, { tf: { tfPoisoned: 5, tfHuskKills: 3 } })));
  assert.equal(statValue(m, 'best.tfPoisoned'), 12, 'a best keeps the best run'); assert.equal(statValue(m, 'total.tfHuskKills'), 2 + 3, 'a total adds up'); assert.equal(statValue(m, 'total.elitesKilled'), 8); assert.equal(statValue(m, 'total.airSec'), 14, 'whole seconds, 7 a run');
});
test('counters: the Grave Road ridden end to end counts on any difficulty, once; leaving it or bailing starts it again', () => {
  const mkg = d => { const g = new Game(77, { mode: 'run', difficulty: d, duelist: 'kael', offers: false, terrain: 'open', plan: true, theme: 'desert', flow: 'v2' }); g.god = true; g.spawnAcc = -1e9; g.tick(emptyRecord()); return g; };
  const pose = (g, x, z, bail) => { const p = g.p; p.x = x; p.z = z; p.y = heightAt(x, z); p.vx = p.vz = p.vy = 0; p.grounded = true; p.ride = { on: true, speed: 0, heading: 0, manual: false, bailT: bail ? 0.5 : 0, combo: { n: 0, pts: 0, names: {}, list: [], seals: {} } }; huntTick(g, 1 / 60); };
  const ride = (g, M, xf, bailAt) => { pose(g, 9999, M.road.a - 500); for (let z = M.road.a + 2; z <= M.road.b; z += 8) pose(g, xf ? xf(z) : M.road.x, z, bailAt && z > bailAt); pose(g, M.road.x, M.road.b - 1); };
  const M = huntSpots();
  for (const d of ['easy', 'medium']) { const g = mkg(d); assert.ok(!(g.tf && g.tf.tfGraveRoad)); ride(g, M, z => (z > 100 && z < 120 ? 40 : M.road.x)); assert.ok(!(g.tf && g.tf.tfGraveRoad), d + ': left the Road on the way'); ride(g, M, null, (M.road.a + M.road.b) / 2); assert.ok(!(g.tf && g.tf.tfGraveRoad), d + ': bailed on the way'); ride(g, M); assert.equal(g.tf.tfGraveRoad, 1, d + ': end to end'); ride(g, M); assert.equal(g.tf.tfGraveRoad, 1, d + ': once'); }
});
