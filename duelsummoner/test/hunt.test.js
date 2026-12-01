// The hunt for Nemesh, the desert's secret duelist (Bible DUEL-16, DUEL-17, DUEL-20): Hard only, a part in each act, then his mouth at the fifth plot, his four summons, and the win that earns him.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { jumpToStage } from '../src/sim/stages.js';
import { damageSpecial } from '../src/sim/specials.js';
import { emptyRecord } from '../src/sim/input.js';
import { runResults } from '../src/sim/results.js';
import { defaultMeta, simMeta, applyRun } from '../src/core/meta.js';
import { duelMeta, duelistState, buyDuelist } from '../src/core/duelists.js';
import { DUELISTS } from '../src/data/cards.js';
import { DUEL } from '../src/sim/duel.js';
import { HUNT, BELL, huntSpots, huntTick, lastToll } from '../src/sim/hunt.js';
import { heightAt } from '../src/sim/terrain.js';

const mk = (difficulty, meta) => { const g = new Game(77, { mode: 'run', difficulty, duelist: 'kael', offers: false, terrain: 'open', plan: true, theme: 'desert', flow: 'v2', meta: meta ? simMeta(meta) : undefined }); g.god = true; g.spawnAcc = -1e9; return g; };
const log = g => { const L = []; g.drainEvents((type, a, b, c, data) => L.push({ type, a, b, c, data })); return L; };
// the rider put somewhere in a set state, and the hunt's own tick run on it (the ride itself is the ride's tests)
const pose = (g, s, o = {}) => { const p = g.p; p.x = s.x; p.z = s.z; p.y = heightAt(s.x, s.z) + (o.air ? 3 : 0); p.vx = p.vz = p.vy = 0; p.grounded = !o.air; p.ride = { on: true, speed: 0, heading: 0, manual: !!o.manual, bailT: o.bail ? 0.5 : 0, combo: { n: o.tricks || 0, pts: 0, names: {}, list: [], seals: {} } }; huntTick(g, 1 / 60); };
const trickOn = (g, s, o = {}) => { pose(g, s, { air: true }); pose(g, s, { air: true, tricks: 1 }); pose(g, s, { tricks: 0, bail: o.bail }); };
const things = L => L.filter(e => e.type === 'hunt').map(e => e.c);
const rideRoad = (g, M, x) => { for (let z = M.road.a + 2; z <= M.road.b; z += 8) pose(g, { x: typeof x === 'function' ? x(z) : M.road.x, z }); pose(g, { x: M.road.x, z: M.road.b - 1 }); };

test('the hunt is the duelist thread\'s four steps, on places the desert has', () => {
  assert.equal(DUELISTS.nemesh.hunt.length, 4); assert.ok(/four sealers.{1,3}discs/.test(DUELISTS.nemesh.hunt[0]) && /fifth seat/.test(DUELISTS.nemesh.hunt[1]) && /fifth plot/.test(DUELISTS.nemesh.hunt[2]) && /fifth plot/.test(DUELISTS.nemesh.hunt[3]));
  const M = huntSpots(); assert.deepEqual([M.discs.length, M.seats.length], [4, 4]); assert.ok(M.seat5 && M.plot && M.road.b - M.road.a > 2000);
  assert.equal(M.plot.x, M.road.x, 'the fifth plot lies on the Grave Road'); assert.equal(lastToll(720), 707.5);
});
test('the hunt is on Hard only', () => {
  for (const d of ['easy', 'medium']) { const g = mk(d); g.tick(emptyRecord()); const M = huntSpots(); for (const s of M.discs) trickOn(g, s); assert.ok(!g.hunt, d); }
});
test('morning, evening, night: each thing done answers once; then his mouth opens at the fifth plot, he fields four summons, and beating him earns him', () => {
  const meta = defaultMeta(), g = mk('hard', meta); g.tick(emptyRecord()); const M = huntSpots(); log(g);
  // morning: a trick landed on each of the four discs (a bail is no landing; a landing with no trick is none; off the disc is none)
  trickOn(g, M.discs[0], { bail: true }); pose(g, M.discs[0], { air: true }); pose(g, M.discs[0]); trickOn(g, { x: M.discs[0].x + 30, z: M.discs[0].z }); assert.deepEqual(g.hunt.discs, [0, 0, 0, 0]);
  for (const s of M.discs) { trickOn(g, s); trickOn(g, s); } assert.deepEqual(g.hunt.discs, [1, 1, 1, 1]); assert.deepEqual(things(log(g)), [1, 1, 1, 1], 'each disc answers once'); assert.equal(g.hunt.step, 0);
  // the Grave Road end to end: leaving it starts the ride again
  rideRoad(g, M, z => (z > 100 && z < 120 ? 40 : M.road.x)); assert.equal(g.hunt.road, 0, 'left the Road on the way'); rideRoad(g, M); assert.equal(g.hunt.road, 1);
  let L = log(g); assert.deepEqual(things(L), [2]); assert.deepEqual(L.filter(e => e.type === 'huntstep').map(e => [e.c, e.data]), [[1, 'nemesh']]); assert.ok(!L.some(e => e.type === 'banner'), 'no word on the HUD');
  // evening: a manual across each seat, and the fifth seat at the last toll
  jumpToStage(g, 1); g.tick(emptyRecord()); for (const s of M.seats) { pose(g, s); } assert.deepEqual(g.hunt.seats, [0, 0, 0, 0], 'riding over a seat is not a manual across it');
  for (const s of M.seats) pose(g, s, { manual: true }); assert.deepEqual(g.hunt.seats, [1, 1, 1, 1]);
  const T = lastToll(g.stageSpec.clock); g.sc = T - 40 - 0.01; pose(g, M.seat5); g.sc += 0.02; pose(g, M.seat5); assert.equal(g.hunt.seat5, 0, 'an earlier toll is not the evening\'s last');
  g.sc = T - 0.01; pose(g, { x: M.seat5.x + 20, z: M.seat5.z }); g.sc = T + 0.01; pose(g, { x: M.seat5.x + 20, z: M.seat5.z }); g.sc += 0.02; pose(g, M.seat5); assert.equal(g.hunt.seat5, 0, 'be there when it comes, not after');
  g.hunt.sc = g.sc = T - 0.01; pose(g, M.seat5); g.sc = T + 0.01; pose(g, M.seat5); assert.equal(g.hunt.seat5, 1); L = log(g);
  assert.deepEqual(things(L), [3, 3, 3, 3, 4]); assert.ok(L.some(e => e.type === 'huntstep' && e.c === 2)); assert.ok(L.some(e => e.type === 'belltoll' && e.a === 4), 'the bell the hunt counts is sent for the sound');
  // night: in the air over the fifth plot in the silence of the fifth toll
  jumpToStage(g, 2); g.tick(emptyRecord()); assert.ok(!g.duels.list.some(d => d.id === 'nemesh'), 'no mouth until the hunt is whole');
  g.sc = 5 * BELL.loop + BELL.tolls[3] + 0.1; pose(g, M.plot, { air: true }); pose(g, M.plot, { air: true }); assert.equal(g.hunt.step, 2, 'a toll is not the silence');
  g.sc = 5 * BELL.loop + BELL.fifth + 0.1; pose(g, M.plot); g.sc += 0.02; pose(g, M.plot); assert.equal(g.hunt.step, 2, 'on the ground is not in the air');
  g.sc += 0.02; pose(g, M.plot, { air: true }); assert.equal(g.hunt.step, 3); L = log(g); assert.deepEqual(things(L), [5]);
  const D = g.duels.list.find(d => d.id === 'nemesh'); assert.ok(D && D.role === 'secret' && D.state === 'wait'); assert.deepEqual([D.x, D.z], [M.plot.x, M.plot.z]); assert.equal(D.mouth, 'mouth-nemesh-n');
  assert.ok(L.some(e => e.type === 'duelmouth' && e.data === 'nemesh')); assert.deepEqual(D.deck, DUELISTS.nemesh.summons); assert.equal(D.pips.length, 4);
  // you have to activate it; he says his piece; four summons one by one, the main creature first
  const run = (n, buttons) => { for (let i = 0; i < n; i++) { g.spawnAcc = -1e9; g.en.alive.fill(0); g.evState.fill(2); g.sc = Math.min(g.sc, 300); const r = emptyRecord(); r.buttons = buttons || 0; g.p.x = D.x + 1; g.p.z = D.z; g.p.y = heightAt(g.p.x, g.p.z); g.p.grounded = true; g.p.vx = g.p.vz = g.p.vy = 0; g.tick(r); } };
  g.p.ride = null; run(30); assert.equal(D.state, 'wait'); run(1, 8); assert.equal(D.state, 'meet'); L = log(g); assert.ok(L.some(e => e.type === 'banner' && /who was the fifth/.test(e.data)), 'his piece');
  run(Math.round(DUEL.meet * 60) + 2); assert.equal(D.state, 'duel'); assert.equal(D.adds.length, 1); assert.equal(D.adds[0].card, 'sx-nemesh-riddle-cub');
  run(Math.round(DUEL.dealEvery * 60 * 3) + 10); assert.deepEqual(D.adds.map(a => a.card), DUELISTS.nemesh.summons, 'four summons, one every two bars');
  assert.deepEqual(log(g).filter(e => e.type === 'duelcall').map(e => e.c), [0, 1, 2, 3]);
  const hp = D.sp.hp; damageSpecial(g, D.sp, 500, D.sp.x, D.sp.z, { noCrit: true }); assert.equal(D.sp.hp, hp, 'behind four living summons nothing reaches him');
  for (const a of D.adds.slice()) damageSpecial(g, a, a.maxHp * 50, a.x, a.z, { noCrit: true }); run(2);
  for (let k = 0; k < 400 && D.sp; k++) damageSpecial(g, D.sp, D.sp.maxHp, D.sp.x, D.sp.z, { noCrit: true });
  assert.equal(D.state, 'won'); assert.ok(log(g).some(e => e.type === 'duelwon' && e.c === 1 && e.data === 'nemesh')); assert.equal(g.duelGold, DUEL.gold.secret);
  const r = runResults(g, {}); applyRun(meta, r); assert.equal(duelMeta(meta).earned.nemesh, 'hard'); assert.deepEqual(r.newSecretSummons, DUELISTS.nemesh.summons, 'his four summons are earned with him');
  assert.equal(duelistState(meta, 'nemesh').state, 'earned'); assert.equal(buyDuelist(meta, 'nemesh', 3000), 0); assert.ok(meta.duelists.includes('nemesh'));
});
test('a part left undone when its act ends is gone for the run', () => {
  const g = mk('hard'); g.tick(emptyRecord()); const M = huntSpots(); for (const s of M.discs) trickOn(g, s);
  jumpToStage(g, 1); g.tick(emptyRecord()); for (const s of M.seats) pose(g, s, { manual: true }); assert.ok(g.hunt.lost); assert.deepEqual(g.hunt.seats, [0, 0, 0, 0]);
  jumpToStage(g, 2); g.tick(emptyRecord()); g.sc = BELL.fifth + 0.1; pose(g, M.plot, { air: true }); g.sc += 0.02; pose(g, M.plot, { air: true }); assert.ok(!g.duels.list.some(d => d.id === 'nemesh'));
});
