// Dunes, sand ripples, pools, low slabs and stepping stones placed in the maker had nothing to ride: the card went straight through a 10 m dune (owner, 5 Dec: 'some lore and other
// assets have clipping and skate through it'). Each is now ridden as its own ground: the top of the drawn model as a 1 m height grid (src/data/propForms.gen.js, tools/prop-bodies.mjs), at the
// prop's own turn (any angle) and scale. Soft flora (flowers, reeds, lotus, hanging vines) is ridden through, never a post.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { propOps, modelOf } from '../src/sim/parkformat.js';
import { PROP_FORMS } from '../src/data/propForms.gen.js';
import { bodyless, FORM } from '../src/data/propBodyRule.js';
import { PARK_MODELS } from '../src/data/parkModels.gen.js';
import { loadParkInto, ensureCustom, customPlace, CUSTOM_ID } from '../src/sim/parkload.js';
import { toWorld } from '../src/gen/world/places.js';
import { heightAt } from '../src/sim/terrain.js';
import { solidAt } from '../src/sim/colliders.js';
import { mk, run, I } from './ride-rig.mjs';

test('every form model has a height grid, rides as one form op at its turn and scale, and has no posts', () => {
  const ids = Object.keys(PARK_MODELS).filter(id => FORM.test(id) && PARK_MODELS[id].art && !PARK_MODELS[id].shape);
  for (const want of ['pp2-dune-barchan', 'pp2-dune-crest', 'pp2-dune-ridge', 'pp2-sand-ripples', 'pp2-pool-l', 'pp2-pool-s', 'pp2-pool-lava', 'pp2-pool-poison', 'pp2-slab-sanded', 'pp2-stepstones']) assert.ok(ids.includes(want), want);
  for (const id of ids) {
    assert.ok(PROP_FORMS[id], id + ' has a grid'); const F = PROP_FORMS[id], M = PARK_MODELS[id]; assert.ok(Math.abs(F.top - M.h) < 0.6, id + ' top ' + F.top + ' vs model ' + M.h);
    const o = propOps({ id, u: 3, v: -2, y: 0, rot: 37, s: 1.5 }, modelOf(id)); assert.deepEqual(o.ops, [['form', id, 3, -2, 37, 0, 1.5]], id + ': ' + JSON.stringify(o.ops));
    assert.ok(!o.warn.some(w => /quarter turn/.test(w)), id + ' keeps its own angle'); assert.equal(o.mesh[0].rot, 37, id + ' drawn at that angle too'); assert.ok(bodyless(id, M));
  }
  assert.ok(!propOps({ id: 'pp2-dune-crest', u: 0, v: 0, y: 0 }, modelOf('pp2-dune-crest')).ops.some(q => q[0] === 'bank'), 'the crest rides its own shape, not its rough bank');
  for (const id of ['pp2-flowers-red', 'pp2-flowers-gold', 'pp2-reeds-l', 'pp2-vines-hang', 'pp2-lotus-bloom']) assert.ok(!propOps({ id, u: 0, v: 0, y: 0 }, modelOf(id)).ops.some(q => q[0] === 'solid'), id + ' is soft');
});

test('in a loaded park: the card rides over a turned, scaled dune and a pool, and the open sand round them stays flat', () => {
  ensureCustom(); const g = mk({ plan: true, test: { id: CUSTOM_ID, husks: 0 } }); run(g, 1, I);
  const rec = { id: 'forms', name: 'Forms', map: 'desert', A: 120, B: 120, ops: [['flat', -120, -120, 120, 120, 0, 8]], gates: [{ side: '-v', u: 0, v: -120, w: 16 }], marks: [],
    props: [{ id: 'pp2-dune-barchan', u: 0, v: 40, y: 0, rot: 30, s: 1.2 }, { id: 'pp2-pool-s', u: -60, v: -40, y: 0 }, { id: 'pp2-flowers-red', u: 60, v: -40, y: 0 }] };
  const res = loadParkInto(g, rec, { mechanics: true, start: { u: 0, v: -100 } }); assert.ok(res.ok, JSON.stringify(res.faults)); const P = customPlace(g);
  const H = (u, v) => { const w = toWorld(P, u, v); return heightAt(w[0], w[1]) - heightAt(toWorld(P, 0, -100)[0], toWorld(P, 0, -100)[1]); };
  let top = 0; for (let u = -30; u <= 30; u += 1) for (let v = 15; v <= 65; v += 1) top = Math.max(top, H(u, v));
  assert.ok(top > 10 && top < 12.5, 'the dune stands about 10 m x 1.2 high: ' + top);
  assert.ok(Math.abs(H(0, -100)) < 0.01 && Math.abs(H(90, 90)) < 0.01, 'flat sand away from it');
  const pool = H(-60, -40); assert.ok(pool > 0.05 && pool < 0.4, 'the pool rides at its water: ' + pool);
  const w = toWorld(P, 60, -40); if (g.colliders.ensure) g.colliders.ensure(w[0] - 8, w[1] - 8, w[0] + 8, w[1] + 8); assert.ok(!solidAt(g.colliders, w[0], w[1], 2), 'the flowers are soft');
});
