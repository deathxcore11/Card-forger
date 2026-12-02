// The owner's map (2 Dec 2026): three arcade houses stood at their made size, a door 1.98 m tall beside a 2.4 m rider ("that would be a small house, rider couldn't fit").
// tools/park-fit.mjs measures every building's doors from its baked model and grows it until the rider fits; the park loader and the editor's table carry that fit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPark, modelOf } from '../src/sim/parkformat.js';
import { PARK_FIT } from '../src/data/parkFit.gen.js';
import { PARK_MODELS } from '../src/data/parkModels.gen.js';
import { doorOf, DOOR, RIDER } from '../tools/park-fit.mjs';

// the three houses exactly as he placed them (bible/parks/randall-test-1202.json), on a plain lot
const HOUSES = [{ id: 'pp-house-arcade', u: -60, v: 10, y: 0.21, on: 'deck', rot: 270 }, { id: 'pp-house-arcade', u: -60, v: 18, y: 0.19, on: 'floor', rot: 270 }, { id: 'pp-house-arcade', u: -60, v: 27, y: 0, on: 'floor', rot: 270 }];
const lot = props => ({ A: 96, B: 96, ops: [['flat', -96, -96, 96, 96, 0, 8]], props });

test('his arcade houses are drawn big enough that the rider fits through the door', () => {
  const D = doorOf('pp-house-arcade'); assert.ok(D && D.door > 1.2, 'the house has a door: ' + JSON.stringify(D));
  assert.ok(D.door < RIDER, 'at its made size the door is lower than the rider (' + D.door.toFixed(2) + ' m): the bug he saw');
  const B = buildPark(lot(HOUSES)); assert.ok(B.ok, JSON.stringify(B.faults));
  const drawn = B.spec.mesh.filter(m => m.k === 'kit' && m.id === 'pp-house-arcade'); assert.equal(drawn.length, 3);
  for (const m of drawn) assert.ok(D.door * m.s >= DOOR - 0.05, 'door drawn ' + (D.door * m.s).toFixed(2) + ' m at scale ' + m.s + ', needs ' + DOOR);
});

test('every grown model: its measured door times its fit reaches the door height (or the 3x cap), looks share their model\'s fit, the editor\'s table carries it', () => {
  for (const [id, k] of Object.entries(PARK_FIT)) {
    assert.equal(PARK_MODELS[id].fit, k, id + ': the park model table (the editor reads it) carries the same fit');
    assert.equal(modelOf(id).fit, k);
    const base = PARK_MODELS[id].lookOf; if (base) { assert.equal(k, PARK_FIT[base], id + ' is a look of ' + base); continue; }
    const D = doorOf(id); assert.ok(D && D.door > 0, id + ' has a door');
    assert.ok(D.door * k >= DOOR - 0.05 || k >= 3, id + ': door ' + D.door.toFixed(2) + ' x ' + k);
  }
  for (const [id, M] of Object.entries(PARK_MODELS)) if (M.fit) assert.equal(PARK_FIT[id], M.fit, id + ' has a fit only from the measured table');
});

test('a fitted prop\'s scale still multiplies: s 2 on a grown house is twice its grown size', () => {
  const one = buildPark(lot([{ id: 'pp-house-arcade', u: 0, v: 0, rot: 0 }])).spec.mesh.find(m => m.id === 'pp-house-arcade');
  const two = buildPark(lot([{ id: 'pp-house-arcade', u: 0, v: 0, rot: 0, s: 2 }])).spec.mesh.find(m => m.id === 'pp-house-arcade');
  assert.equal(one.s, PARK_FIT['pp-house-arcade']); assert.ok(Math.abs(two.s - 2 * one.s) < 1e-9);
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
