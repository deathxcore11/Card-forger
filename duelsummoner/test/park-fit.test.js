// The owner's map (2 Dec 2026): three arcade houses stood at their made size, a door 1.98 m tall beside the rider ("that would be a small house, rider couldn't fit"). A first fix
// grew buildings at load until the door was 3.1 m, for a 2.4 m rider; but the rider is drawn 2.70 m (Kael) on a 0.2 m board, and he saw it ("no way that's scaled"). His rule since:
// every model is made at rider scale in its own file and checked next to the rider; nothing is scaled at load. These tests check the baked files themselves (tools/park-fit.mjs doorOf).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { buildPark, modelOf, propScale } from '../src/sim/parkformat.js';
import { PARK_MODELS } from '../src/data/parkModels.gen.js';
import { doorOf, DOOR, RIDER, BOARD } from '../tools/park-fit.mjs';

// the three houses exactly as he placed them (bible/parks/randall-test-1202.json), on a plain lot
const HOUSES = [{ id: 'pp-house-arcade', u: -60, v: 10, y: 0.21, on: 'deck', rot: 270 }, { id: 'pp-house-arcade', u: -60, v: 18, y: 0.19, on: 'floor', rot: 270 }, { id: 'pp-house-arcade', u: -60, v: 27, y: 0, on: 'floor', rot: 270 }];
const lot = props => ({ A: 96, B: 96, ops: [['flat', -96, -96, 96, 96, 0, 8]], props });
const IX = JSON.parse(readFileSync(new URL('../assets/models/maps/index.json', import.meta.url), 'utf8')), row = id => IX.find(x => x.id === id);

test('his arcade houses: drawn as made, the door is 1.3 riders or more, and Wend, Senna and Kael on the board pass under it', () => {
  assert.equal(row('d2-kael').footprint.height, RIDER, 'RIDER is Kael as drawn');
  const D = doorOf('pp-house-arcade'); assert.ok(D && D.door >= DOOR, 'the door in the file: ' + JSON.stringify(D) + ', needs ' + DOOR);
  const B = buildPark(lot(HOUSES)); assert.ok(B.ok, JSON.stringify(B.faults.filter(f => f.level === 'error')));
  const drawn = B.spec.mesh.filter(m => m.k === 'kit' && m.id === 'pp-house-arcade'); assert.equal(drawn.length, 3);
  for (const m of drawn) assert.equal(m.s, 1, 'drawn at the size it was made');
  for (const id of ['d2-wend', 'd2-senna', 'd2-kael']) { const h = row(id).footprint.height + BOARD; assert.ok(D.door >= h + 0.25, id + ' (' + h.toFixed(2) + ' m on the board) under a ' + D.door.toFixed(2) + ' m door'); }
});

test('nothing is scaled at load: no fit in the park model table, a prop\'s scale is only its own s', () => {
  assert.ok(!existsSync(new URL('../src/data/parkFit.gen.js', import.meta.url)), 'the load-time fit table is gone');
  for (const [id, M] of Object.entries(PARK_MODELS)) assert.equal(M.fit, undefined, id + ' carries no fit');
  assert.equal(propScale({ id: 'pp-house-arcade' }), 1); assert.equal(propScale({ id: 'pp-house-arcade', s: 2 }), 2); assert.equal(propScale({ id: 'pp-house-arcade', scale: 0.5, s: 2 }), 0.5);
  const two = buildPark(lot([{ id: 'pp-house-arcade', u: 0, v: 0, rot: 0, s: 2 }])).spec.mesh.find(m => m.id === 'pp-house-arcade'); assert.equal(two.s, 2);
});

test('the rider-scale buildings: each door read from its file is 1.3 riders or more; the table\'s sizes and ride metres are the file\'s own', () => {
  // (the gen41 houses' doors are painted on, and the palace gate's opening sits mid-span: the ray reads their eaves, so they are not in this list)
  for (const id of ['pp-house-arcade', 'pp-house-s', 'pp-house-l', 'pp-mastaba', 'w-wall', 'pp-rock-arch', 'pp-pyramid-s', 'w-tent', 'pp-awning', 'pp-market-row', 'pp-gatehouse', 'w-well']) {
    const D = doorOf(id); assert.ok(D && D.door >= DOOR - 0.01, id + ': door ' + (D && D.door.toFixed(2)) + ' m, needs ' + DOOR);
    const r = row(id), M = PARK_MODELS[id]; assert.deepEqual([M.w, M.d, M.h], [r.footprint.width, r.footprint.depth, r.footprint.height].map(v => Math.round(v * 100) / 100), id + ': the table has the file\'s size');
    if (r.ride) assert.deepEqual(M.ride, r.ride, id + ': the ride metres are the file\'s');
  }
});

// The owner's Test Drop of the same map (2 Dec 2026): "assets are not rendered right": each house was drawn as plain brown boxes, because its ride blocks (the roof top and the
// counter ledge) were drawn as stone over the model. They are ridden (MODE_SIM) and never drawn (MODE_VIEW).
test('his houses: their ride blocks are ridden but not drawn over the model', async () => {
  const { makePlaceFrom, evalLocal, MODE_SIM, MODE_VIEW } = await import('../src/gen/world/places.js');
  const B = buildPark(Object.assign(lot(HOUSES), { id: 'his', name: 'His', map: 'desert', gates: [{ side: '-v', u: 0, v: -96, w: 16 }] })); assert.ok(B.ok, JSON.stringify(B.faults));
  const P = makePlaceFrom(Object.assign({}, B.spec, { id: '_hishouses' }), {});
  const roof = evalLocal(P, -60, 27, MODE_SIM).h, seen = evalLocal(P, -60, 27, MODE_VIEW).h;
  assert.ok(roof > 3, 'the rider can land on the roof: ' + roof); assert.ok(seen < 0.5, 'nothing drawn there but the model (drawn ground ' + seen + ')');
});

// The models thread, 2 Dec: placed stage props showed as pale sand boxes in a Test Drop (an old ride copy drew their ride blocks). A model the ride can't draw is now a loud red
// marker and a model-missing fault naming its id, never a plain box and never nothing.
test('a placed model with no file, or one that fails to load, is a red marker and a model-missing fault', async () => {
  const { propOps } = await import('../src/sim/parkformat.js');
  const M = Object.assign({}, modelOf('pp-house-arcade'), { art: false, fit: undefined }), R = propOps({ id: 'pp-house-arcade', u: 0, v: 0, rot: 0 }, M);
  assert.equal(R.missing, 'pp-house-arcade'); assert.deepEqual(R.mesh[0].missing, { w: M.w, d: M.d, h: M.h }); assert.ok(R.style.every(s => s && s.simOnly), 'its ride blocks are ridden, not drawn as boxes');
  const PV = await import('../src/view/placeView.js'), PL = await import('../src/gen/world/places.js');
  const B = buildPark(lot([{ id: 'pp-house-arcade', u: 0, v: 0, rot: 0 }])); const P = PL.makePlaceFrom(Object.assign({}, B.spec, { id: '_missing' }), {});
  const cols = () => { const c = []; const own = { plain: false, quad: (a, b, cc, d, n, col) => c.push(col) }; PV.buildPlaceMesh(P, new Proxy(own, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } })); return c; };
  assert.ok(!cols().includes(0xff2a2a), 'a model that loads (or is still loading) has no marker');
  PV.setMissingKits({ 'pp-house-arcade': { w: 7.25, d: 3.75, h: 3.25 } }); const red = cols().filter(c => c === 0xff2a2a || c === 0xb01818).length; PV.setMissingKits({});
  assert.ok(red >= 13 * 5, 'one that failed to load is drawn as a red frame and post (' + red + ' red faces)');
  const P2 = PL.makePlaceFrom({ ...B.spec, id: '_missing2', mesh: B.spec.mesh.map(m => m.k === 'kit' ? { ...m, missing: { w: 2, d: 2, h: 2 } } : m) }, {});
  const c2 = []; PV.buildPlaceMesh(P2, new Proxy({ plain: false, quad: (a, b, cc, d, n, col) => c2.push(col) }, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } })); assert.ok(c2.includes(0xff2a2a), 'a model with no baked file is drawn red');
});
