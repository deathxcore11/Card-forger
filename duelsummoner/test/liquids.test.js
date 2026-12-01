// Liquids and danger tiles, looks only (src/gen/world/liquids.js, drawn by src/view/liquidView.js): the editor's run-length cells decoded, checked and carried; the surface laid only where
// the ground is below the level (a dug hollow fills by itself), in merged quads; danger tiles carry their tag onto the place and get a surface in their liquid's look; editor pins never placed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPark, parkModels, isEditorOnly } from '../src/sim/parkformat.js';
import { checkLiquids, decodeCells, liquidQuads, liquidKind, placeLiquids, liquidSummary, SUB } from '../src/gen/world/liquids.js';
import { loadParkInto, ensureCustom, customPlace } from '../src/sim/parkload.js';
import { makePlaceFrom, evalLocal, MODE_VIEW } from '../src/gen/world/places.js';
import { mk, run, I } from './ride-rig.mjs';

const lot = extra => Object.assign({ id: 'lq', name: 'Liquid lot', map: 'desert', A: 40, B: 40, ops: [['flat', -40, -40, 40, 40, 0, 8]], gates: [{ side: '-v', u: 0, v: -40, w: 16 }] }, extra || {});
const errs = f => f.filter(x => x.level === 'error');
// the editor's own encoder (bible-parkeditor.js record()): row by row, a run of the same kind and level is [i, j, run], grouped by kind and level
function editorEncode(K, LV, nu, nv) { const LIQ = [null, 'water', 'water-deep', 'lava', 'lava-crust', 'poison', 'quicksand', 'mud', 'salt'], by = new Map();
  for (let j = 0; j < nv; j++) { let i = 0; while (i < nu) { const c = j * nu + i, k = K[c]; if (!k) { i++; continue; } const lv = Math.round(LV[c] * 10) / 10; let n = 1; while (i + n < nu && K[c + n] === k && Math.round(LV[c + n] * 10) / 10 === lv) n++; const key = k + '|' + lv; if (!by.has(key)) by.set(key, { k: LIQ[k], level: lv, cells: [] }); by.get(key).cells.push([i, j, n]); i += n; } }
  return [...by.values()]; }
const nu = 41;       // the editor's grid for a 40 m park: step 2, 41 x 41
// a dug hollow: the ground 1.5 m down within 6 m of (-20, -20); water painted over a 20 x 20 m square round it at level -0.3 (the hollow fills, the rest of the paint is dry)
const H = new Array(nu * nu).fill(0); for (let j = 0; j < nu; j++) for (let i = 0; i < nu; i++) { const u = -40 + i * 2, v = -40 + j * 2, d = Math.hypot(u + 20, v + 20); H[j * nu + i] = d < 6 ? -1.5 : d < 9 ? -1.5 * (9 - d) / 3 : 0; }
const K = new Array(nu * nu).fill(0), LV = new Array(nu * nu).fill(0);
for (let j = 0; j < nu; j++) for (let i = 0; i < nu; i++) { const u = -40 + i * 2, v = -40 + j * 2;
  if (Math.abs(u + 20) <= 10 && Math.abs(v + 20) <= 10) { K[j * nu + i] = 1; LV[j * nu + i] = -0.3; }       // water over the hollow
  if (u >= 10 && u <= 18 && v >= 10 && v <= 16) { K[j * nu + i] = 3; LV[j * nu + i] = 0.06; }       // lava on flat ground, a hair over it
  if (u >= -30 && u <= -24 && v >= 14 && v <= 20) { K[j * nu + i] = 6; LV[j * nu + i] = 0.05; } }      // quicksand
const liquids = editorEncode(K, LV, nu, nu), rec = lot({ ground: { step: 2, nu, nv: nu, h: H }, liquids, liquidGrid: { step: 2, nu, nv: nu } });

test('the cells: the editor\'s run-length rows decode to exactly the points it painted; checked and carried on the spec', () => {
  const D = decodeCells(liquids), painted = K.reduce((s, k) => s + (k ? 1 : 0), 0); assert.equal(D.length, painted);
  for (const c of D) assert.equal(K[c.j * nu + c.i], liquidKind(c.k) === liquidKind('water') ? 1 : liquidKind(c.k) === liquidKind('lava') ? 3 : 6, JSON.stringify(c));
  const B = buildPark(rec); assert.ok(B.ok, JSON.stringify(errs(B.faults))); assert.ok(!B.faults.some(f => f.code === 'not-yet'), 'no not-yet warning for liquids');
  assert.deepEqual(B.spec.liquidGrid, { step: 2, nu, nv: nu }); assert.deepEqual(B.spec.liquids.map(q => q.k).sort(), ['lava', 'quicksand', 'water']);
  assert.deepEqual(liquidSummary(B.spec.liquids).find(q => q.k === 'water').cells, 121);
  // bad and odd records
  const F = [], ck = r => { F.length = 0; return checkLiquids(Object.assign({ A: 40, B: 40 }, r), (c, t) => F.push({ level: 'error', code: c, text: t }), (c, t) => F.push({ level: 'warn', code: c, text: t })); };
  assert.equal(ck({ liquids: [{ k: 'water', level: 'x', cells: [[0, 0, 1]] }], liquidGrid: { step: 2, nu, nv: nu } }), null); assert.ok(F.some(f => f.level === 'error' && /level/.test(f.text)));
  ck({ liquids: [{ k: 'water', level: 0, cells: [[0.5, 0, 1]] }], liquidGrid: { step: 2, nu, nv: nu } }); assert.ok(F.some(f => f.level === 'error' && /whole numbers/.test(f.text)));
  const cut = ck({ liquids: [{ k: 'water', level: 0, cells: [[39, 0, 5], [0, 99, 2]] }], liquidGrid: { step: 2, nu, nv: nu } }); assert.deepEqual(cut.liquids[0].cells, [[39, 0, 2]]); assert.ok(F.some(f => f.level === 'warn' && /cut there/.test(f.text)));
  const unk = ck({ liquids: [{ k: 'jelly', level: 0, cells: [[0, 0, 1]] }, { k: 'mud', level: 0, cells: [[0, 0, 1]] }], liquidGrid: { step: 2, nu, nv: nu } }); assert.equal(unk.liquids.length, 1); assert.ok(F.some(f => f.level === 'warn' && /unknown kind "jelly"/.test(f.text)));
  const nog = ck({ liquids: [{ k: 'lava', level: 0, cells: [[0, 0, 1]] }] }); assert.deepEqual(nog.grid, { step: 2, nu, nv: nu }); assert.ok(F.some(f => /no liquidGrid/.test(f.text)));
  assert.equal(buildPark(lot({ liquids: [{ k: 'water', level: 0, cells: 'x' }], liquidGrid: { step: 2, nu, nv: nu } })).ok, false, 'cells not a list: an error');
});

test('the mesh: only where the ground is below the level, merged quads, skirts on the open edges, the same quads for the same record', () => {
  const B = buildPark(rec), P = makePlaceFrom(Object.assign({}, B.spec, { id: '_lqcheck' }), {}), gr = (u, v) => evalLocal(P, u, v, MODE_VIEW).h;
  const L = placeLiquids({}, B.spec); assert.ok(L && L.data); const Q = liquidQuads(P.A, P.B, L.data, gr, []);
  assert.ok(Q.blocks > 0 && Q.dry > 0, 'some blocks wet, some dry: ' + Q.blocks + ' / ' + Q.dry);
  // every top quad lies at its level over ground that is below it (sampled at each top's corners pulled in a little and its middle)
  const lvl = Object.fromEntries(liquids.map(q => [liquidKind(q.k), q.level])); assert.equal(lvl[liquidKind('lava')], 0.1, 'the editor writes levels to 0.1 m');
  let tops = 0, wetArea = 0;
  for (let q = 0; q < Q.quads; q++) { const p = Q.pos.slice(q * 12, q * 12 + 12), ys = [p[1], p[4], p[7], p[10]]; if (!ys.every(y => y === ys[0])) continue; tops++;
    assert.equal(ys[0], lvl[Q.kind[q]]); const u0 = Math.min(p[0], p[6]), u1 = Math.max(p[0], p[6]), v0 = Math.min(p[2], p[8]), v1 = Math.max(p[2], p[8]); wetArea += (u1 - u0) * (v1 - v0);
    for (let a = u0 + SUB / 2; a < u1; a += SUB) for (let b = v0 + SUB / 2; b < v1; b += SUB) assert.ok(gr(a, b) < ys[0], 'ground under a liquid block is below its level at ' + a + ', ' + b); }
  assert.equal(tops, Q.tops); assert.ok(Math.abs(wetArea - Q.blocks * SUB * SUB) < 1e-6, 'the tops cover exactly the wet blocks');
  assert.ok(Q.tops < Q.blocks / 4, 'merged: ' + Q.tops + ' quads for ' + Q.blocks + ' blocks'); assert.ok(Q.skirts > 0);
  // the hollow: water only inside it (the paint reaches 10 m out, the hollow is under -0.3 within about 8.8 m)
  const water = []; for (let q = 0; q < Q.quads; q++) if (Q.kind[q] === liquidKind('water')) water.push(q);
  for (const q of water) for (let k = 0; k < 4; k++) assert.ok(Math.hypot(Q.pos[q * 12 + k * 3] + 20, Q.pos[q * 12 + k * 3 + 2] + 20) < 10.5);
  const wetW = Q.blocks; const Q2 = liquidQuads(P.A, P.B, L.data, gr, []); assert.deepEqual(Q2.pos, Q.pos, 'the same record lays the same quads');
  // a level under the whole ground draws nothing; on a flat lot the lava square (5 x 4 points, 2 m each) is 10 x 8 m: 320 blocks, one top
  const dryQ = liquidQuads(40, 40, { liquids: [{ k: 'water', kind: 0, level: -0.5, cells: [[0, 0, 10]] }], grid: { step: 2, nu, nv: nu } }, () => 0, []); assert.equal(dryQ.quads, 0); assert.equal(dryQ.blocks, 0); assert.ok(dryQ.dry > 0);
  const flat = liquidQuads(40, 40, { liquids: [{ k: 'lava', kind: 2, level: 0.06, cells: [[25, 25, 5], [25, 26, 5], [25, 27, 5], [25, 28, 5]] }], grid: { step: 2, nu, nv: nu } }, () => 0, []);
  assert.equal(flat.blocks, 320); assert.equal(flat.tops, 1); assert.equal(flat.skirts, 4); assert.ok(wetW > 0);
});

test('danger tiles: drawn in their liquid look with a red edge, the tag carried onto the place; loaded into a running game', () => {
  const r = lot({ props: [{ id: 'pp-danger-quicksand', u: -20, v: 20 }, { id: 'pp-danger-embers', u: 20, v: 20 }, { id: 'pp-danger-tar', u: 20, v: -20 }, { id: 'pp-danger-scarab-nest', u: 0, v: 0 }], liquids, liquidGrid: { step: 2, nu, nv: nu } });
  const B = buildPark(r); assert.ok(B.ok, JSON.stringify(errs(B.faults)));
  assert.deepEqual(B.spec.dangers.map(d => d.danger), ['quicksand', 'embers', 'tar', 'scarab-nest']); assert.ok(B.spec.dangers.every(d => d.u1 - d.u0 > 4 && d.v1 - d.v0 > 4));
  const Q = liquidQuads(40, 40, null, () => 0, B.spec.dangers); assert.equal(Q.tops, 4 * 5, 'a surface and four edge strips a tile'); assert.ok([...new Set(Q.kind)].sort((a, b) => a - b).join() === [liquidKind('lava'), liquidKind('quicksand'), liquidKind('tar'), liquidKind('scarab'), liquidKind('rim')].sort((a, b) => a - b).join());
  ensureCustom(); const g = mk({ plan: true, test: { id: 'test-park', husks: 0 } }); run(g, 1, I);
  const L = loadParkInto(g, r, {}); assert.ok(L.ok, JSON.stringify(errs(L.faults))); const P = customPlace(g);
  assert.deepEqual(P.dangers.map(d => [d.id, d.danger]), [['pp-danger-quicksand', 'quicksand'], ['pp-danger-embers', 'embers'], ['pp-danger-tar', 'tar'], ['pp-danger-scarab-nest', 'scarab-nest']]);
  assert.equal(P.liquids.length, 3); assert.deepEqual(P.liquidGrid, { step: 2, nu, nv: nu }); const PL = placeLiquids(P, null); assert.equal(PL.dangers.length, 4); assert.equal(PL.data.liquids.length, 3);
  run(g, 1, I); assert.ok(g.p && Number.isFinite(g.p.x), 'rides on: looks only, no damage, no slowdown');
});

test('editor pins (pin-*, editorOnly) are never placed and never listed in a player build', () => {
  assert.ok(isEditorOnly('pin-start') && isEditorOnly('x', { editorOnly: true }) && !isEditorOnly('pp-crate', {}));
  assert.ok(!parkModels({ player: true }).some(m => /^pin-/.test(m.id) || m.editorOnly));
  const B = buildPark(lot({ props: [{ id: 'pin-start', u: 0, v: 0 }, { id: 'pp-crate', u: 10, v: 0 }] })); assert.ok(B.ok, JSON.stringify(errs(B.faults)));
  assert.deepEqual(B.spec.props.map(p => p.id), ['pp-crate']); assert.ok(B.faults.some(f => f.code === 'prop' && /pin-start: an editor pin/.test(f.text)));
  assert.ok(!B.spec.mesh.some(m => /^pin-/.test(m.id || '')));
});
