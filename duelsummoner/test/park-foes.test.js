// Level Builder marks that stood in a park and did nothing: elite spots, guardian spots, enemy zones, camps, duelist meeting spots and the boss's landing (src/sim/parkfoes.js).
// Each test loads a park with ensureCustom + loadParkInto(g, rec, { mechanics: true }) and drives the rider by toWorld positions through g.step, as test/park-marks.test.js does.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadParkInto, ensureCustom, customPlace, CUSTOM_ID } from '../src/sim/parkload.js';
import { parkObjectives } from '../src/sim/parkobjformat.js';
import { parkResults } from '../src/sim/parkobj.js';
import { damageSpecial, startBoss } from '../src/sim/specials.js';
import { rivalRings, duelTick } from '../src/sim/duel.js';
import { bossArrival, zoneSpawn, CAMP } from '../src/sim/parkfoes.js';
import { nearestProp, useProp } from '../src/sim/world.js';
import { enemyCount } from '../src/sim/enemies.js';
import { RUNSPEC } from '../src/data/stages.js';
import { toWorld, placeSpec } from '../src/gen/world/places.js';
import { applyParks } from '../src/core/meta.js';
import { mk, run, I } from './ride-rig.mjs';

const rec = (marks, extra) => Object.assign({ id: 'foes', name: 'Foes', map: 'desert', A: 80, B: 80, ops: [['flat', -80, -80, 80, 80, 0, 8]], gates: [{ side: '-v', u: 0, v: -80, w: 16 }], marks }, extra || {});
function load(r, start) {
  ensureCustom(); const g = mk({ plan: true, test: { id: CUSTOM_ID, husks: 0 } }); run(g, 1, I);
  const res = loadParkInto(g, r, { mechanics: true, start: start || { u: 0, v: -60 } }); assert.ok(res.ok, JSON.stringify(res.faults));
  const ev = [], e0 = g.emit.bind(g); g.emit = (t, a, b, c, d) => { ev.push([t, a, b, c, d]); return e0(t, a, b, c, d); };
  return { g, P: customPlace(g), ev };
}
// the rider on the ground at (u, v) in the park for n ticks of the whole game
function ride(g, P, u, v, n) { for (let i = 0; i < (n || 1); i++) { const w = toWorld(P, u, v), p = g.p; p.x = w[0]; p.z = w[1]; p.y = P.hc; p.vx = p.vz = 0; p.grounded = true; if (p.ride) { p.ride.speed = 0; p.ride.on = false; } run(g, 1, I); } }       // (standing: a rider with speed would be led by a chaser) }
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

test('the record: elite, guardian, enemy zone, camp and meeting spot are read, with the editor\'s defaults and a warning for a leash inside its ring', () => {
  const w = [], PO = parkObjectives(rec([{ k: 'elite', who: 'herald', u: 0, v: 10 }, { k: 'boss', who: 'warden', u: 5, v: 40, r: 20, leash: 10, unlock: 'card-x' }, { k: 'enemyzone', u: -30, v: 0 }, { k: 'enemyzone', u: 30, v: 0, r: 10, wave: 'scarabs' }, { k: 'camp', u: 0, v: 0 }, { k: 'duelmeet', u: 9, v: 9 }]), c => w.push(c));
  assert.deepEqual(PO.foes.map(f => [f.kind, f.r, f.leash, f.chest, f.unlock]), [['elite', 14, 24, 'lesser', null], ['boss', 20, 20, 'super', 'card-x']]); assert.ok(w.includes('foe-leash'));
  assert.deepEqual(PO.ezones.map(z => [z.r, z.wave]), [[24, 'husks'], [10, 'scarabs']]); assert.equal(PO.camps.length, 1); assert.equal(PO.meets.length, 1);
});

test('an elite spot: stands still outside r, wakes inside r and chases, goes home and heals past leash, drops a lesser chest at its spot, once per load', () => {
  const { g, P, ev } = load(rec([{ k: 'elite', who: 'herald', u: 0, v: 20, r: 14, leash: 24 }]));
  ride(g, P, 0, -40, 2); const E = g.sp.filter(s => s.alive && s.park); assert.equal(E.length, 1, 'one elite stands'); const sp = E[0], home = toWorld(P, 0, 20); assert.ok(far(sp, { x: home[0], z: home[1] }) < 0.01, 'at its spot');
  assert.equal(sp.name, 'Grave Herald'); assert.equal(sp.role, 'elite'); assert.ok(ev.some(e => e[0] === 'parkfoe' && e[3] === 0));
  const hp0 = g.p.hp; ride(g, P, 0, 0, 20); assert.equal(sp.park.eng, false, 'rider 20 m off (outside r 14, inside leash): it stays'); assert.ok(far(sp, { x: home[0], z: home[1] }) < 0.01, 'and does not move'); assert.equal(g.p.hp, hp0, 'and does not attack');
  ride(g, P, 0, -30, 200); assert.equal(sp.park.eng, false, 'far off: still asleep'); assert.equal(sp.hp, sp.maxHp, 'unhurt');
  ride(g, P, 0, 12, 30); assert.equal(sp.park.eng, true, 'inside r: it wakes');
  const d0 = far(sp, { x: home[0], z: home[1] }); ride(g, P, 0, -2, 180); assert.equal(sp.park.eng, true, 'inside leash 24 (22 m): still fighting'); assert.ok(far(sp, { x: home[0], z: home[1] }) > d0 + 2, 'it chased');
  sp.hp = sp.maxHp * 0.5; ride(g, P, 0, -30, 5); assert.equal(sp.park.eng, false, 'past leash: it lets go'); ride(g, P, 0, -30, 900); assert.ok(far(sp, { x: home[0], z: home[1] }) < 1, 'it walked home'); assert.equal(sp.hp, sp.maxHp, 'whole again');
  ride(g, P, 0, 12, 5); damageSpecial(g, sp, 1e9, g.p.x, g.p.z, { area: true }); assert.equal(sp.alive, false);
  const ch = g.chests.filter(c => !c.open); assert.equal(ch.length, 1, 'a chest'); assert.equal(ch[0].kind, 'park', 'a lesser chest: the Chest table'); assert.ok(far(ch[0], sp) < 0.01, 'at its spot'); assert.ok(ev.some(e => e[0] === 'parkfoefall'));
  ride(g, P, 0, -60, 5); ride(g, P, 0, 12, 5); assert.equal(g.sp.filter(s => s.alive && s.park).length, 0, 'it does not come back in this load');
  // a reload makes it again
  loadParkInto(g, rec([{ k: 'elite', who: 'herald', u: 0, v: 20 }]), { mechanics: true, start: { u: 0, v: -60 } }); ride(g, P, 0, -40, 2); assert.equal(g.sp.filter(s => s.alive && s.park).length, 1, 'a new load: a new elite');
});

test('a guardian spot: a boss-class foe, a super chest (the sealed chest), its unlock in the run\'s results and kept by applyParks; a hit from outside r wakes it', () => {
  const { g, P, ev } = load(rec([{ k: 'boss', who: 'warden', u: 0, v: 30, r: 20, leash: 32, unlock: 'brann-key' }]));
  ride(g, P, 0, -40, 2); const sp = g.sp.find(s => s.alive && s.park); assert.ok(sp && sp.guardian, 'a guardian stands'); assert.ok(sp.maxHp > 0);
  assert.equal(sp.name, 'Sealed Warden', 'the stage\'s mini boss, by name');
  ride(g, P, 0, -20, 3); assert.equal(sp.park.eng, false); damageSpecial(g, sp, 1, g.p.x, g.p.z, { area: true }); assert.equal(sp.park.eng, true, 'hit: it fights');
  damageSpecial(g, sp, 1e9, g.p.x, g.p.z, { area: true }); const ch = g.chests.filter(c => !c.open); assert.equal(ch.length, 1); assert.equal(ch[0].kind, 'sealed', 'a super chest');
  assert.ok(ev.some(e => e[0] === 'parkunlock' && e[4] === 'brann-key')); const R = parkResults(g); assert.deepEqual(R.unlocks, ['brann-key']);
  const meta = {}; applyParks(meta, R); assert.deepEqual(meta.parkUnlocks, ['brann-key']);
});

test('an enemy zone: a Test Drop trickles its wave kind inside the ring; none spawns nothing; a run\'s horde spawns come from inside the ring in that park', () => {
  const k = w => { const { g, P } = load(rec([{ k: 'enemyzone', u: 0, v: 30, r: 12, wave: w }])); const c = toWorld(P, 0, 30), kinds = new Set(), at = []; ride(g, P, 0, -40, 1); const n0 = g.spawned | 0;
    for (let i = 0; i < 900; i++) { g.p.hp = g.p.maxHp; const n = g.spawned | 0; ride(g, P, 0, -40, 1); if ((g.spawned | 0) > n) { const s = g.lastSlot; kinds.add(g.en.kind[s]); at.push([g.en.x[s], g.en.z[s]]); } } return { g, c, at, n: (g.spawned | 0) - n0, kinds: [...kinds].sort() }; };
  const H = k('husks'), S = k('scarabs'), M = k('mixed'), N = k('none');
  assert.ok(H.n >= 4 && H.n <= 8, 'a small steady trickle: ' + H.n + ' in 15 s'); assert.deepEqual(H.kinds, [0], 'husks'); assert.deepEqual(S.kinds, [5], 'scarabs'); assert.deepEqual(M.kinds, [0, 5], 'mixed'); assert.equal(N.n, 0, 'none');
  // they come up inside the ring (a scarab hovers: x, z only)
  for (const q of H.at) assert.ok(Math.hypot(q[0] - H.c[0], q[1] - H.c[1]) <= 12 + 0.01, 'spawned inside the ring');
  // a run: the horde's spawn call reads the rider's park
  const g = mk({}); g.pobj = { ezones: [{ x: 100, z: 200, r: 10, wave: 'scarabs' }] }; for (let i = 0; i < 20; i++) { const Z = zoneSpawn(g, 'runner'); assert.equal(Z.kind, 'scarab'); assert.ok(Math.hypot(Z.at.x - 100, Z.at.z - 200) <= 10, 'inside the ring'); }
  g.pobj.ezones[0].wave = 'mixed'; assert.equal(zoneSpawn(g, 'runner').kind, 'runner', 'mixed: the stage\'s own mix'); g.pobj.ezones[0].wave = 'none'; assert.deepEqual(zoneSpawn(g, 'husk'), { none: true }); g.pobj.ezones = null; assert.equal(zoneSpawn(g, 'husk'), null, 'in no zone: the horde as always');
});

test('a camp: riding in heals the descent\'s share of the missing life once per visit, and the camp\'s Broker answers the action button', () => {
  const { g, P, ev } = load(rec([{ k: 'camp', u: 0, v: 20 }])); const p = g.p; g.god = false;
  ride(g, P, 0, -40, 2); p.hp = p.maxHp * 0.5; const hp0 = p.hp; ride(g, P, 0, 20 - CAMP.r - 3, 3); assert.equal(p.hp, hp0, 'outside the ring: nothing');
  ride(g, P, 0, 20 - CAMP.r + 1, 2); assert.ok(Math.abs(p.hp - (hp0 + (p.maxHp - hp0) * RUNSPEC.descentHeal)) < 1e-6, 'healed by ' + RUNSPEC.descentHeal + ' of the missing life: ' + p.hp); assert.ok(ev.some(e => e[0] === 'camprest'));
  const hp1 = p.hp; ride(g, P, 0, 20, 30); assert.equal(p.hp, hp1, 'once per visit');
  const hit = nearestProp(g); assert.ok(hit && hit.type === 'broker', 'the Broker is here'); useProp(g, hit); assert.equal(g.offer && g.offer.type, 'shop', 'the shop opens'); g.offer = null;
  ride(g, P, 0, -40, 3); assert.equal(g.campBroker, null, 'gone with the camp'); ride(g, P, 300, 0, 3); p.hp = p.maxHp * 0.5; ride(g, P, 0, 20, 2); assert.ok(p.hp > p.maxHp * 0.5, 'a new visit rests again');
});

test('a duelist meeting spot: in a Test Drop the map\'s first duelist waits there to be met; in a run it is a rival ring the seed can pick', () => {
  const R = rec([{ k: 'duelmeet', u: 0, v: 20, face: 90 }]), { g, P } = load(R); ride(g, P, 0, -40, 2);
  const D = g.duels && g.duels.list.find(d => d.park); assert.ok(D, 'a duelist waits'); const w = toWorld(P, 0, 20); assert.ok(far(D, { x: w[0], z: w[1] }) < 0.01, 'at the spot'); assert.equal(D.state, 'wait');
  g.p.x = D.x; g.p.z = D.z + 3; g.p.y = D.y; g._cmd = { use: false }; duelTick(g, 1 / 60); g._cmd = { use: true }; duelTick(g, 1 / 60); assert.notEqual(D.state, 'wait', 'it can be met (' + D.state + ')');
  const fake = { map: { world: { parks: { fixed: true, byId: { [CUSTOM_ID]: P } } } } }, rings = rivalRings(fake); assert.equal(rings.length, 1); assert.ok(far({ x: rings[0].mx, z: rings[0].mz }, { x: w[0], z: w[1] }) < 0.01, 'the ring stands at the spot'); assert.equal(rings[0].x, P.x);
});

test('the boss\'s landing: a bossarrive mark of a place of the map is where the gate boss lands; no mark, the map\'s own spot; a Test Drop does nothing', () => {
  const g = mk({ plan: true, theme: 'desert' }); run(g, 1, I); const PK = g.map.world.parks, id = Object.keys(PK.byId).sort()[0], P = PK.byId[id], sp = placeSpec(P.kind || id), was = (sp.marks || []).slice(), own = Object.assign({}, g.map.arena.boss);
  assert.equal(bossArrival(g), null, 'no mark: none'); sp.marks = was.concat([{ k: 'bossarrive', u: 3, v: 4 }]);
  try { const w = toWorld(P, 3, 4), a = bossArrival(g); assert.ok(a && Math.abs(a.x - w[0]) < 1e-9 && Math.abs(a.z - w[1]) < 1e-9, 'the mark');
    assert.ok(startBoss(g, true, g.stageSpec.gate)); const b = g.sp.find(s => s.role === 'gate'); assert.ok(far(b, { x: w[0], z: w[1] }) < 1e-6, 'the gate boss lands at the mark (' + b.x + ', ' + b.z + ')'); } finally { sp.marks = was; }
  assert.deepEqual(g.map.arena.boss, own, 'the map\'s own landing spot is untouched');
  const T = load(rec([{ k: 'bossarrive', u: 0, v: 0 }])); assert.equal(bossArrival(T.g), null, 'a Test Drop: nothing');
});

test('in a run, the horde\'s spawns come from inside the enemy zone while the rider is in that park (the stage spawner), and from nowhere in a none zone', () => {
  for (const wave of ['scarabs', 'none']) {
    const g = mk({ plan: true, theme: 'desert' }); run(g, 1, I); const PK = g.map.world.parks, id = Object.keys(PK.byId).sort().filter(k => PK.byId[k].A > 30 && placeSpec(PK.byId[k].kind || k)).sort((a, b) => Math.hypot(PK.byId[a].x, PK.byId[a].z) - Math.hypot(PK.byId[b].x, PK.byId[b].z))[0], P = PK.byId[id], sp = placeSpec(P.kind || id), was = sp.marks;
    sp.marks = (was || []).concat([{ k: 'enemyzone', u: 0, v: 0, r: 10, wave }]);
    try { const w = toWorld(P, 0, 0), seen = []; g.p.x = w[0]; g.p.z = w[1]; g.p.y = P.hc; if (g.p.ride) { g.p.ride.speed = 0; g.p.ride.on = false; } run(g, 2, I); assert.ok(g.pobj && g.pobj.ezones, 'the zone is live');
      for (let i = 0; i < 90; i++) { g.spawnAcc = 2; g.p.x = w[0]; g.p.z = w[1]; g.p.y = P.hc; const n = g.spawned | 0; run(g, 1, I); if ((g.spawned | 0) > n) { const q = g.lastSlot; seen.push([g.en.kind[q], g.en.x[q], g.en.z[q]]); } }
      if (wave === 'none') assert.equal(seen.length, 0, 'a none zone: nothing spawns'); else { assert.ok(seen.length > 20, 'spawns: ' + seen.length); for (const q of seen) { assert.equal(q[0], 5, 'scarabs'); assert.ok(Math.hypot(q[1] - w[0], q[2] - w[1]) <= 10.01, 'inside the ring'); } }
    } finally { sp.marks = was; }
  }
});
