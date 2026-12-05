// Owner, 5 Dec: 'some lore and other assets have clipping and skate through it'. A placed model with no ride blocks got one thin round post at its middle when it was 2.2 m or taller
// (so a 10 m wall, a tent, a statue's base were open at both ends) and nothing at all when shorter (crates, urns, carts' low ends). Of 1,304 placeable models 467 had no body and
// 410 a post much smaller than their footprint. Now each such model stands solid in its own shape (src/data/propBodies.gen.js, read from its baked file by tools/prop-bodies.mjs),
// except the ones the rider is meant to go through (src/data/propBodyRule.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { PARK_MODELS } from '../src/data/parkModels.gen.js';
import { PROP_BODIES } from '../src/data/propBodies.gen.js';
import { bodyless } from '../src/data/propBodyRule.js';
import { propOps, modelOf } from '../src/sim/parkformat.js';
import { loadParkInto, ensureCustom, customPlace, CUSTOM_ID } from '../src/sim/parkload.js';
import { solidAt, resolveColliders } from '../src/sim/colliders.js';
import { toWorld } from '../src/gen/world/places.js';
import { mk, run, I } from './ride-rig.mjs';

const solids = (id, o) => propOps(Object.assign({ id, u: 0, v: 0, y: 0 }, o || {}), modelOf(id)).ops.filter(x => x[0] === 'solid');

test('every placeable model with art and no ride blocks stands solid in its own shape, or is one the rider goes through by rule', () => {
  const open = [];
  for (const id of Object.keys(PARK_MODELS)) { const M = PARK_MODELS[id]; if (M.ride || M.shape || M.danger || !M.art) continue; if (bodyless(id, M)) { assert.equal(solids(id).length, 0, id + ' is gone through'); continue; }
    if (!PROP_BODIES[id]) { open.push(id); continue; } const S = solids(id); assert.equal(S.length, PROP_BODIES[id].length, id); for (const s of S) assert.ok(s[4] >= 0.1 && s[4] <= 2.5 && s[5] >= 0.6, id + ' post ' + s); }
  assert.deepEqual(open, [], 'models with no body made yet (run tools/prop-bodies.mjs): ' + open.join(' '));
  for (const id of ['w-wall', 'w-tent', 'w-sarcophagus', 'pp2-crate-broken', 'urn', 'w-cart', 'pp-lore-pillar-l', 'pp2-skull-wyrm', 'w-statue-feet', 'pp2-lantern-post']) assert.ok(solids(id).length >= 1, id + ' is solid');
  for (const id of ['pp-grass-long', 'pp-pk-coin', 'pin-start', 'pp-chest-lesser', 'pp2-dune-barchan']) assert.equal(solids(id).length, 0, id + ' is gone through');
});

test('a body is the model\'s own shape: a wall is solid along its length, an arch keeps its opening, and both turn with the model (quarter turns and free angles)', () => {
  const W = solids('w-wall'), xs = W.map(s => s[1]); assert.ok(Math.min(...xs) < -4 && Math.max(...xs) > 4, 'posts out to both ends of the 10.5 m wall: ' + xs);
  const A = solids('w-arch'); assert.ok(A.every(s => Math.abs(s[1]) > 1.5), 'no post in the arch\'s opening: ' + A.map(s => s[1])); assert.ok(A.some(s => s[1] < -2) && A.some(s => s[1] > 2), 'a post in each leg');
  const Q = solids('w-arch', { rot: 90 }); assert.ok(Q.every(s => Math.abs(s[2]) > 1.5 && Math.abs(s[1]) < 1.5), 'a quarter turn: the legs stand along v');
  const F = solids('w-arch', { rot: 45 }); assert.ok(F.every(s => Math.hypot(s[1], s[2]) > 1.5) && F.every(s => s[1] * s[2] > 0), 'turned 45 degrees: the legs stand on the diagonal, as the model is drawn');
  const S = solids('w-arch', { s: 2 }); assert.ok(Math.abs(S[0][1] - A[0][1] * 2) < 0.02 && Math.abs(S[0][4] - A[0][4] * 2) < 0.02, 'scaled with the model');
});

test('in a loaded park: the rider cannot pass through a wall or a crate, and rides through the arch\'s opening', () => {
  ensureCustom(); const g = mk({ plan: true, test: { id: CUSTOM_ID, husks: 0 } }); run(g, 1, I);
  const rec = { id: 'bodies', name: 'Bodies', map: 'desert', A: 48, B: 48, ops: [['flat', -48, -48, 48, 48, 0, 8]], gates: [{ side: '-v', u: 0, v: -48, w: 16 }], marks: [],
    props: [{ id: 'w-wall', u: -20, v: 0, y: 0 }, { id: 'w-arch', u: 20, v: 0, y: 0 }, { id: 'pp2-crate-broken', u: 0, v: 20, y: 0 }] };
  const res = loadParkInto(g, rec, { mechanics: true, start: { u: 0, v: -40 } }); assert.ok(res.ok, JSON.stringify(res.faults)); const P = customPlace(g), col = g.colliders;
  const hit = (u, v) => { const w = toWorld(P, u, v); if (col.ensure) col.ensure(w[0] - 8, w[1] - 8, w[0] + 8, w[1] + 8); return !!solidAt(col, w[0], w[1], 0.45); };
  for (const du of [-4.5, -3, 2, 3.5, 4.6]) assert.ok(hit(-20 + du, 0), 'the wall is solid ' + du + ' m from its middle');
  assert.ok(!hit(20, 0) && !hit(20.8, 0) && !hit(19.2, 0), 'the arch\'s opening is free'); assert.ok(hit(17.3, 0) && hit(22.7, 0), 'its legs are solid');
  assert.ok(hit(0, 20), 'a 1.7 m crate is solid');
  const w = toWorld(P, 0, 20), o = { x: w[0] + 0.1, z: w[1], y: P.hc, vx: 0, vz: 0 }; resolveColliders(col, o, 0.45); assert.ok(Math.hypot(o.x - w[0], o.z - w[1]) > 0.8, 'a rider on the ground is pushed out of the crate');
  const j = { x: w[0] + 0.1, z: w[1], y: P.hc + 2.4, vx: 0, vz: 0 }; resolveColliders(col, j, 0.45); assert.ok(Math.abs(j.x - w[0] - 0.1) < 1e-6, 'and passes over it in the air');
});

test('the made bodies match the baked model files (when the models are here)', { skip: !existsSync(new URL('../assets/models/maps/w-wall.ewv3', import.meta.url)) }, async () => {
  const { bodyOf, boxes } = await import('../tools/prop-bodies.mjs'), { readFileSync } = await import('node:fs');
  for (const id of ['w-wall', 'w-arch', 'w-tent', 'urn', 'pp-lore-pillar-l']) assert.deepEqual(bodyOf(boxes(readFileSync(new URL('../assets/models/maps/' + id + '.ewv3', import.meta.url)))), PROP_BODIES[id], id);
});
