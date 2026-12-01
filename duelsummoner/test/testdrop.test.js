// The test drop (?test=<place id>): the URL forms, the drop point from a room's first gate, a room given as json, and the run it makes (no clock, no offers, no enemies, a reset back to the gate).
// Also the keyboard Boost: Shift on the card sends dash with kb, which the sim reads as the boost and never as a flip.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseTestDrop, dropPoint, useTestRoom, testDrop } from '../src/sim/testdrop.js';
import { placeSpec } from '../src/gen/world/places.js';
import { PLANS } from '../src/data/plans/index.js';
import { heightAt } from '../src/sim/terrain.js';
import { enemyCount } from '../src/sim/enemies.js';
import { flowOf, LAUNCH } from '../src/sim/ride.js';
import { STEP, PI, I, mk, run, saw, flatSpot, put } from './ride-rig.mjs';

test('the URL forms: ?test=<id>, #test=<id>, #test-<id>, with or without gym=1, and husks', () => {
  assert.deepEqual(parseTestDrop('?test=desert-chest-01', ''), { id: 'desert-chest-01', husks: 0 });
  assert.deepEqual(parseTestDrop('?gym=1&test=desert-rival-15&husks=40', ''), { id: 'desert-rival-15', husks: 40 });
  assert.deepEqual(parseTestDrop('?gym=1', '#test=desert-chest-01'), { id: 'desert-chest-01', husks: 0 });
  assert.deepEqual(parseTestDrop('', '#test-desert-chest-01'), { id: 'desert-chest-01', husks: 0 });
  assert.deepEqual(parseTestDrop('', '#test=desert-chest-01&husks=40'), { id: 'desert-chest-01', husks: 40 });
  assert.deepEqual(parseTestDrop('?husks=12', '#test-desert-chest-01'), { id: 'desert-chest-01', husks: 12 });
  assert.equal(parseTestDrop('?gym=1', ''), null); assert.equal(parseTestDrop('?latest=1', '#desert'), null); assert.equal(parseTestDrop('?test=', ''), null);
});

test('the drop point: inside the first gate, facing in, turned with the room', () => {
  const room = { A: 50, B: 60, gates: [{ side: '-v', u: 3, v: -60, w: 16 }, { side: '+u', u: 50, v: 0, w: 16 }] }, near = (a, b) => Math.abs(a - b) < 1e-6;
  let d = dropPoint(room, { x: 100, z: 200, rot: 0 }); assert.deepEqual([d.x, d.z], [103, 144]); assert.ok(near(Math.sin(d.heading), 0) && near(Math.cos(d.heading), 1), 'travel +z'); assert.ok(near(Math.abs(d.yaw), PI), 'the camera looks +z');
  d = dropPoint(room, { x: 100, z: 200, rot: 1 }); assert.deepEqual([d.x, d.z], [156, 203]); assert.ok(near(Math.sin(d.heading), -1), 'a quarter turn: travel -x');
  d = dropPoint({ A: 50, B: 60, gates: [{ side: '+u', u: 50, v: 5, w: 16 }] }, { x: 0, z: 0, rot: 0 }, 6); assert.deepEqual([d.x, d.z], [44, 5]); assert.ok(near(Math.sin(d.heading), -1));
  d = dropPoint({ A: 40, B: 30 }, { x: 0, z: 0, rot: 0 }); assert.deepEqual([d.x, d.z], [0, -26], 'no gates: the south side');
  for (const q of PLANS.desert.places) { const sp = placeSpec(q[0]); assert.ok(sp, q[0]); const p = dropPoint(sp, { x: q[2], z: q[3], rot: q[4] }); assert.ok(Math.abs(p.x - q[2]) <= sp.A + 0.01 && Math.abs(p.z - q[3]) <= Math.max(sp.A, sp.B) + 0.01 && Math.abs(p.yaw) <= PI + 1e-9, q[0] + ' drops inside its own room'); }
});

test('a test drop run: the plan desert, the rider at the gate facing in, no clock, no offers, no enemies; a reset puts the rider back', () => {
  const id = 'desert-chest-01', g = mk({ plan: true, test: { id, husks: 0 } }); g.god = false; run(g, 1, I);
  const P = g.map.world.parks.byId[id], d = g.tdrop; assert.ok(P && d, 'the place is in the plan');
  assert.deepEqual([d.x, d.z], (q => [q.x, q.z])(dropPoint(placeSpec(id), P)));
  assert.ok(Math.hypot(g.p.x - d.x, g.p.z - d.z) < 1.5, 'the rider is at the drop point'); assert.equal(g.map.startYaw, d.yaw);
  const toC = Math.atan2(P.x - d.x, P.z - d.z), dh = Math.atan2(Math.sin(toC - d.heading), Math.cos(toC - d.heading)); assert.ok(Math.abs(dh) < 0.8, 'facing into the room: ' + dh.toFixed(2));
  run(g, 600, { ...I, f: 1, yaw: d.yaw }); assert.ok(Math.hypot(g.p.x - d.x, g.p.z - d.z) > 20, 'rode off');
  assert.equal(enemyCount(g.en), 0, 'no enemies'); assert.equal(g.sc || 0, 0, 'the stage clock stands'); assert.ok(!g.offer && g.opts.offers === false, 'no offers'); assert.ok(!g.over);
  const back = testDrop(g); assert.equal(back, d); assert.deepEqual([g.p.x, g.p.z, g.p.vx, g.p.vz], [d.x, d.z, 0, 0]); assert.equal(g.p.y, heightAt(d.x, d.z)); assert.equal(g.p.ride.speed, 0); assert.equal(g.p.ride.heading, d.heading);
  run(g, 2, I); assert.ok(Math.hypot(g.p.x - d.x, g.p.z - d.z) < 2, 'and stays there');
});

test('husks: n keeps husks round the rider; an unknown place leaves the map start', () => {
  const g = mk({ plan: true, test: { id: 'desert-chest-01', husks: 40 } }); run(g, 120, I); const n = enemyCount(g.en); assert.ok(n > 30 && n <= 40, 'husks: ' + n);
  const h = mk({ plan: true, test: { id: 'no-such-place', husks: 0 } }), sx = h.map.spawn.x, sz = h.map.spawn.z; run(h, 1, I); assert.equal(h.tdrop, null); assert.equal(testDrop(h), null); assert.ok(Math.hypot(h.p.x - sx, h.p.z - sz) < 2);
});

test('a room given as json takes the place of the room of the same id', () => {
  const id = 'desert-chest-02', old = placeSpec(id), was = JSON.parse(JSON.stringify(old));
  assert.equal(useTestRoom({ id: 'not-a-room', A: 10, B: 10, ops: [] }), false); assert.equal(useTestRoom(null), false);
  const room = { id, name: 'A new room', A: 40, B: 40, ops: [['flat', -40, -40, 40, 40, 0, 8], ['flat', -10, -10, 10, 10, 3, 2]], mesh: [], gates: [{ side: '+v', u: 0, v: 40, w: 16 }] };
  try {
    assert.equal(useTestRoom(room), true); assert.equal(placeSpec(id), old, 'the same entry, so everything that holds it sees the new room'); assert.equal(old.name, 'A new room'); assert.equal(old.room, was.room, 'its room type is kept'); assert.equal(old.marks, undefined);
    const g = mk({ plan: true, test: { id, husks: 0 } }); run(g, 1, I); const P = g.map.world.parks.byId[id], d = g.tdrop;
    assert.deepEqual([d.x, d.z], [P.x + 0 * P.c - 36 * P.s, P.z + 0 * P.s + 36 * P.c], 'the drop is at the new room\'s gate'); assert.ok(Math.abs(heightAt(P.x, P.z) - heightAt(P.x + 30 * P.c, P.z + 30 * P.s) - 3) < 0.05, 'the new room\'s raised pad is in the ground');
  } finally { for (const k of Object.keys(old)) delete old[k]; Object.assign(old, was); }
});

test('keyboard Boost: Shift sends dash with kb, and the sim boosts and does not flip', async () => {
  const none = { addEventListener() {} }, had = { w: globalThis.window, d: globalThis.document }; globalThis.window = none; globalThis.document = none;
  try {
    const { Input } = await import('../src/core/input.js'), inp = new Input(none);
    assert.equal(inp.command().kb, false, 'no key: no kb'); inp.keys.ShiftLeft = true; const c = inp.command(); assert.equal(c.dash, true); assert.equal(c.kb, true, 'Shift is the keyboard boost');
    inp.keys = {}; inp.touch = { dash: true }; const t = inp.command(); assert.equal(t.dash, true); assert.equal(t.kb, false, 'the touch FLIP button stays a flip'); inp.touch = { boost: true }; const tb = inp.command(); assert.ok(tb.dash && tb.kb, 'the touch Boost button boosts'); inp.touch = null;
    const g = mk(), [x, z] = flatSpot(g), F = flowOf(g), r = put(g, x, z, 14, PI); run(g, 2, I); const v0 = r.speed, b0 = F.boost;
    run(g, 1, { ...I, dash: c.dash, kb: c.kb }); assert.ok(saw(g, 'boost'), 'boost'); assert.ok(r.speed - v0 > LAUNCH.boostSpeed - 0.5 && b0 - F.boost > LAUNCH.boostCost - 0.01); assert.ok(!(r.flipT > 0), 'no flip');
  } finally { globalThis.window = had.w; globalThis.document = had.d; }
});
