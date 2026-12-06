// Enemies clipped into solid props (a statue, a wall's posts, a crate) while the rider could not (owner, 5 Dec: "janky and glitchy", "clipping"). A walker's own step already
// slid round a solid (src/sim/steer.js walk); every other way an enemy moves did not: thrown back by a blast or a gust, the pack's push apart, an outrider's run, a rule's
// own move, or standing to strike beside the rider. Now every walker ends its tick outside every solid; a flyer passes over.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadParkInto, ensureCustom, customPlace, CUSTOM_ID } from '../src/sim/parkload.js';
import { solidAt } from '../src/sim/colliders.js';
import { spawnEnemy } from '../src/sim/enemies.js';
import { KIND_LIST } from '../src/data/enemies.js';
import { toWorld } from '../src/gen/world/places.js';
import { mk, run, I } from './ride-rig.mjs';

test('a walker cannot pass through a solid prop; it goes round', () => {
  ensureCustom(); const g = mk({ plan: true, test: { id: CUSTOM_ID, husks: 0 } }); run(g, 1, I);
  const rec = { id: 'foes-props', name: 'Foes and props', map: 'desert', A: 48, B: 48, ops: [['flat', -48, -48, 48, 48, 0, 8]], gates: [{ side: '-v', u: 0, v: -48, w: 16 }], marks: [],
    props: [{ id: 'w-wall', u: 0, v: 0, y: 0 }, { id: 'pp2-crate-broken', u: 14, v: 0, y: 0 }] };
  const res = loadParkInto(g, rec, { mechanics: true, start: { u: 0, v: 20 } }); assert.ok(res.ok, JSON.stringify(res.faults)); const P = customPlace(g), col = g.colliders;
  const w0 = toWorld(P, 0, 0); if (col.ensure) col.ensure(w0[0] - 40, w0[1] - 40, w0[0] + 40, w0[1] + 40);
  const you = toWorld(P, 0, 20); g.p.x = you[0]; g.p.z = you[1]; for (let k = 0; k < g.field.monsters.length; k++) g.field.monsters[k] = null;       // no summons: only the walk is watched
  const foes = []; for (const [u, v] of [[0, -12], [1.5, -12], [14, -12]]) { const w = toWorld(P, u, v); spawnEnemy(g, 'husk', { x: w[0], z: w[1] }); const i = g.lastSlot; g.en.x[i] = w[0]; g.en.z[i] = w[1]; g.en.hp[i] = 1e6; foes.push(i); }
  let inside = 0, minV = 1e9; for (let t = 0; t < 600; t++) { g.p.x = you[0]; g.p.z = you[1]; run(g, 1, I);
    for (const i of foes) { if (!g.en.alive[i]) continue; const K = KIND_LIST[g.en.kind[i]]; if (solidAt(col, g.en.x[i], g.en.z[i], K.radius * 0.5)) inside++; } }
  assert.equal(inside, 0, 'never inside a solid');
  const v0 = toWorld(P, 0, 0), v1 = toWorld(P, 0, 1), ax = v1[0] - v0[0], az = v1[1] - v0[1], past = foes.filter(i => g.en.alive[i]).map(i => (g.en.x[i] - v0[0]) * ax + (g.en.z[i] - v0[1]) * az);       // v in the park's frame
  assert.ok(past.some(v => v > 2), 'they get round to the rider\'s side: ' + past.map(v => v.toFixed(1)));
});

test('an enemy thrown into a solid, or standing to strike beside one, is pushed out of it at once; a flyer is not', () => {
  ensureCustom(); const g = mk({ plan: true, test: { id: CUSTOM_ID, husks: 0 } }); run(g, 1, I);
  const rec = { id: 'foes-props-2', name: 'Foes and props 2', map: 'desert', A: 48, B: 48, ops: [['flat', -48, -48, 48, 48, 0, 8]], gates: [{ side: '-v', u: 0, v: -48, w: 16 }], marks: [], props: [{ id: 'w-wall', u: 0, v: 0, y: 0 }] };
  const res = loadParkInto(g, rec, { mechanics: true, start: { u: 0, v: 3 } }); assert.ok(res.ok, JSON.stringify(res.faults)); const P = customPlace(g), col = g.colliders;
  const w0 = toWorld(P, 0, 0); if (col.ensure) col.ensure(w0[0] - 40, w0[1] - 40, w0[0] + 40, w0[1] + 40); for (let k = 0; k < g.field.monsters.length; k++) g.field.monsters[k] = null;
  const post = solidAt(col, w0[0], w0[1], 3); assert.ok(post, 'a post of the wall');
  const you = toWorld(P, 0, 1.6); const put = kind => { spawnEnemy(g, kind, { x: post.x, z: post.z }); const i = g.lastSlot; g.en.x[i] = post.x + 0.05; g.en.z[i] = post.z; g.en.hp[i] = 1e6; return i; };
  const h = put('husk'), o = put('husk'), s = put('scarab'); g.en.out[o] = 1; g.en.oT[o] = 5; g.en.oSide[o] = 1; g.p.x = you[0]; g.p.z = you[1]; run(g, 1, I);       // o: an outrider pacing the rider (src/sim/threat.js)
  for (const [i, who] of [[h, 'the husk'], [o, 'the outrider']]) assert.ok(Math.hypot(g.en.x[i] - post.x, g.en.z[i] - post.z) >= post.r + KIND_LIST[g.en.kind[i]].radius - 1e-3, who + ' is out of the post: ' + Math.hypot(g.en.x[i] - post.x, g.en.z[i] - post.z).toFixed(2));
  assert.ok(Math.hypot(g.en.x[s] - post.x, g.en.z[s] - post.z) < post.r, 'the scarab flies over it');
});
