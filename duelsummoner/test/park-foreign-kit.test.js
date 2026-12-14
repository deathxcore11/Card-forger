// A kit from another map's list placed in a park (an Ashen Orchard landmark in a Level Builder park dropped into the desert test world) draws and rides.
// The world made its places with the theme's own shapes only (MAP_SHAPES.desert), so the park's 'kit' op was skipped while buildPark, which checks against
// KIT_SHAPES, passed it: nothing drawn, nothing ridden (set-dressing thread, 14 Dec, Fallen Giant in a Burnt Terraces cut). Fails on the old world.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadParkInto, ensureCustom, customPlace, CUSTOM_ID } from '../src/sim/parkload.js';
import { KIT_SHAPES, MAP_SHAPES } from '../src/data/shapes/index.js';
import { PART_T } from '../src/gen/world/places.js';
import { mk, run, I } from './ride-rig.mjs';

test('an orchard landmark in a desert test-drop park is in the place mesh and rides as a kit', () => {
  const id = 'ao-k-fallen-giant';
  assert.ok(KIT_SHAPES[id] && !MAP_SHAPES.desert[id], 'the giant is a kit of another map');
  ensureCustom(); const g = mk({ plan: true, test: { id: CUSTOM_ID, husks: 0 } }); run(g, 1, I);
  const rec = { id: 'giant-cut', name: 'Giant cut', A: 80, B: 80, ops: [['flat', -80, -80, 80, 80, 0, 8], ['kit', id, 0, 10, 0, 0]], mesh: [], gates: [{ side: '-v', u: 0, v: -80, w: 16 }], lines: [], marks: [], props: [] };
  const res = loadParkInto(g, rec, { start: { u: 0, v: -70 } }); assert.ok(res.ok, JSON.stringify(res.faults));
  const P = customPlace(g); assert.ok(P, 'the park is in the world');
  assert.ok((P.mesh || []).some(m => m.k === 'kit' && m.id === id), 'the giant is drawn (a kit entry in the place mesh)');
  assert.ok((P.parts || []).some(p => p.t === PART_T.kit && p.id === id), 'the giant rides (a kit part)');
});
