// Level Builder marks that stood in a park and did nothing: danger floors, chests, checkpoints and named gaps (src/sim/parkmarks.js). Each test loads a park with
// ensureCustom + loadParkInto(g, rec, { mechanics: true }) and drives the rider with toWorld positions and parkObjTick, as test/park-letters.test.js does.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadParkInto, ensureCustom, customPlace, CUSTOM_ID } from '../src/sim/parkload.js';
import { parkObjTick } from '../src/sim/parkobj.js';
import { testDrop } from '../src/sim/testdrop.js';
import { toWorld } from '../src/gen/world/places.js';
import { mk, run, I } from './ride-rig.mjs';

const DT = 1 / 60;
const rec = (marks, extra) => Object.assign({ id: 'marks', name: 'Marks', map: 'desert', A: 48, B: 48, ops: [['flat', -48, -48, 48, 48, 0, 8]], gates: [{ side: '-v', u: 0, v: -48, w: 16 }], marks }, extra || {});
function load(r, start) {
  ensureCustom(); const g = mk({ plan: true, test: { id: CUSTOM_ID, husks: 0 } }); run(g, 1, I);
  const res = loadParkInto(g, r, { mechanics: true, start: start || { u: 0, v: -40 } }); assert.ok(res.ok, JSON.stringify(res.faults));
  const ev = [], e0 = g.emit.bind(g); g.emit = (t, a, b, c, d) => { ev.push([t, a, b, c, d]); return e0(t, a, b, c, d); };
  return { g, P: customPlace(g), ev };
}
// put the rider at (u, v) in the park, on the ground (or y metres up in the air), and tick the park's objectives
function at(g, P, u, v, o) {
  o = o || {}; const p = g.p, w = toWorld(P, u, v); p.x = w[0]; p.z = w[1]; p.y = P.hc + (o.y || 0); p.grounded = !o.air;
  if (g.pobj && !o.keep) { g.pobj.px = p.x; g.pobj.py = p.y; g.pobj.pz = p.z; } g.t += DT; parkObjTick(g, DT);
}
const step = (g, P, u, v, o) => at(g, P, u, v, Object.assign({ keep: true }, o));

test('danger floors: riding onto quicksand, embers, tar or scarabs on the ground costs 5% of full LP, bails and brings the rider back; the air over one does nothing', () => {
  for (const name of ['quicksand', 'embers', 'tar', 'scarabs']) {
    const R = rec([], { ops: [['flat', -48, -48, 48, 48, 0, 8], ['flat', -4, 0, 4, 8, 0.04, 8]], style: { 1: { mat: name } } });
    const { g, P, ev } = load(R); const p = g.p; g.god = false; p.ride.on = true; at(g, P, 0, -20); const hp0 = p.hp, mx = p.maxHp;
    assert.ok(g.pobj, 'the park is live'); at(g, P, 0, 4, { air: true, y: 3 }); assert.equal(p.hp, hp0, name + ': in the air, nothing');
    for (let i = 0; i < 4; i++) at(g, P, 0, -20 + i);       // safe ground first (a return point)
    at(g, P, 0, 4);
    assert.ok(Math.abs(hp0 - p.hp - mx * 0.05) < 1e-6, name + ': 5% of full LP lost, got ' + (hp0 - p.hp));
    assert.ok(ev.some(e => e[0] === 'dangerfall'), name + ': dangerfall event'); assert.ok(ev.some(e => e[0] === 'bail'), name + ': the rider falls (bail)');
    const L = (p.x - P.x) * -P.s + (p.z - P.z) * P.c; assert.ok(L < 0, name + ': back before the tile, v ' + L);
  }
});

test('chests: sealed until the park is cleared (a park with objectives), open from the start with none; once per visit; pays through the chest offer', () => {
  const R = rec([{ k: 'chest', size: 'super', u: 10, v: -20 }, { k: 'chest-lesser', u: -10, v: -20 }]);
  { const { g, P, ev } = load(R); at(g, P, 0, -30); at(g, P, 10, -20); assert.ok(ev.some(e => e[0] === 'parkchest' && e[3] === 1), 'the super chest opened');
    assert.ok(g.offer, 'it paid an offer'); g.offer = null; at(g, P, 10, -20); assert.equal(ev.filter(e => e[0] === 'parkchest').length, 1, 'once'); at(g, P, -10, -20); assert.equal(ev.filter(e => e[0] === 'parkchest').length, 2, 'the lesser one too'); }
  const T = rec([{ k: 'chest', size: 'super', u: 10, v: -20 }, { k: 'pickup', item: 'token', u: 0, v: 0, y: 1.2 }]);
  { const { g, P, ev } = load(T); at(g, P, 0, -30); at(g, P, 10, -20); assert.ok(!ev.some(e => e[0] === 'parkchest') && ev.some(e => e[0] === 'chestlocked') && !g.offer, 'locked while the park is not cleared');
    at(g, P, 0, 0); assert.ok(Object.values(g.pobj.parks).find(q => q.tokens > 0).cleared, 'cleared by its token'); at(g, P, 30, 30); at(g, P, 10, -20); assert.ok(ev.some(e => e[0] === 'parkchest'), 'open once cleared'); assert.ok(g.offer, 'and paid'); }
});

test('checkpoints: riding past one makes it the return point; a reset comes back there, facing its way, instead of the drop point', () => {
  const R = rec([{ k: 'checkpoint', u: 20, v: 10, face: 180 }]);
  const { g, P, ev } = load(R); at(g, P, 0, -30); const d0 = testDrop(g), w0 = toWorld(P, 0, -40); assert.ok(Math.hypot(d0.x - w0[0], d0.z - w0[1]) < 0.1, 'before: the drop point');
  at(g, P, 18, 10); assert.ok(ev.some(e => e[0] === 'checkpoint'), 'touched');
  const d = testDrop(g), w = toWorld(P, 20, 10); assert.ok(Math.hypot(g.p.x - w[0], g.p.z - w[1]) < 0.1, 'the reset brings the rider to the checkpoint');
  const hx = -P.c, hz = -P.s; assert.ok(Math.abs(Math.sin(d.heading) - hx) < 1e-6 && Math.abs(Math.cos(d.heading) - hz) < 1e-6, 'facing the checkpoint\'s way');
});

test('named gaps: crossing the a-b line in the air scores its name as a trick, once per air', () => {
  const R = rec([{ k: 'gap', name: 'Pharaoh\'s Leap', a: [-5, 0, 2], b: [5, 0, 2] }]);
  const { g, P, ev } = load(R); const r = g.p.ride; r.on = true; const tricks = []; const e0 = g.event.bind(g); g.event = (t, x) => { if (t === 'trick') tricks.push(x); return e0(t, x); };
  at(g, P, 0, -6); step(g, P, 0, -4, { air: true, y: 2 }); const pts0 = r.combo.pts; step(g, P, 0, -1, { air: true, y: 2 }); assert.ok(!tricks.length, 'not yet across');
  step(g, P, 0, 1, { air: true, y: 2 }); assert.deepEqual(tricks, ['Pharaoh\'s Leap']); assert.ok(r.combo.pts > pts0, 'it pays score'); assert.ok(ev.some(e => e[0] === 'parkgap' && e[4] === 'Pharaoh\'s Leap'));
  step(g, P, 0, -1, { air: true, y: 2 }); step(g, P, 0, 1, { air: true, y: 2 }); assert.equal(tricks.length, 1, 'once per air');
  step(g, P, 0, 3, { air: false }); step(g, P, 0, 4, { air: true, y: 2 }); step(g, P, 0, 3, { air: true, y: 2 }); step(g, P, 0, 1, { air: true, y: 2 }); step(g, P, 0, -1, { air: true, y: 2 }); assert.equal(tricks.length, 2, 'a new air scores again');
  step(g, P, 20, -1, { air: true, y: 2 }); step(g, P, 20, 1, { air: true, y: 2 }); assert.equal(tricks.length, 2, 'outside the posts\' span: nothing');
});
