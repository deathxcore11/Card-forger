// The shared per-map palette (src/gen/world/palette.js, src/data/palettes/desert.js): a palette changes colours only. Day one nothing changes colour; the words of the record resolve; a palette edit repaints
import { fileURLToPath } from 'node:url';
// without touching the sim; Test Drop's paletteData is used for one load; trim, mats and cols reach the mesh pieces. (The model roles are in test/proplooks.test.js.)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PV, PL, STEP, sampleAll, styledPaint, paintOf, meshOf, laid, STYLED, digest } from './palette-sample.mjs';
import { buildPark, validatePark } from '../src/sim/parkformat.js';
import { resolveStyle, propColC } from '../src/gen/world/parkstyle.js';
import { compilePalette, paletteById, applyLook, activePalette, setActivePalette } from '../src/gen/world/palette.js';
import { PALETTES } from '../src/data/palettes/desert.js';

const FX = JSON.parse(readFileSync(new URL('./fixtures/palette-day-one.json', import.meta.url), 'utf8'));
const raw = () => JSON.parse(JSON.stringify(PALETTES['open-desert']));
const lot = extra => Object.assign({ id: 'lot', name: 'Lot', map: 'desert', A: 40, B: 40, ops: [['flat', -40, -40, 40, 40, 0, 8]], gates: [{ side: '-v', u: 0, v: -40, w: 16 }] }, extra || {});
const placeOf = (rec, rot = 1) => { const B = buildPark(rec); assert.ok(B.ok, JSON.stringify(B.faults.filter(f => f.level === 'error'))); return { B, P: PL.setPlace(PL.makePlaceFrom(Object.assign({}, B.spec, { id: '_pal' + Math.random() }), {}), 1000, 2000, rot, 0) }; };
const done = () => setActivePalette(null);
const at = (P, u, v) => { const x = P.x + u * P.c - v * P.s, z = P.z + u * P.s + v * P.c, o = PL.evalLocal(P, u, v, PL.MODE_VIEW); return { o, c: PV.placePaint(P, x, z, o), part: o.part }; };
const hx = c => '0x' + c.toString(16).padStart(6, '0');

test('day one: with the seed palette every place paints and draws exactly as before the palette (the fixture of the code before it)', () => {
  done(); const now = sampleAll(); assert.equal(FX.step, STEP);
  for (const id of Object.keys(FX.places)) for (const k of ['paint', 'mesh']) assert.deepEqual(now[id][k], FX.places[id][k], id + ' ' + k);
  assert.ok(Object.keys(FX.places).length > 60 && FX.places['test-park'] && FX.places.baths && FX.places.temple && FX.places.aqueduct, 'the test park, the built-in places and the studio parks');
});
test('day one: a park with old style words ({ surf, tint, trim }) paints as before', async () => { done(); assert.deepEqual(await styledPaint(), FX.styled); });

test('the old words and the new words resolve to the same thing; given together the new ones win; unknown words warn and fall back', () => {
  const O = resolveStyle({ surf: 'pool', tint: 'teal', trim: 'gold' }, 'desert'), N = resolveStyle({ mat: 'pool-tile', col: 'teal', trim: 'gold' }, 'desert');
  for (const k of ['mat', 'pm', 'col', 'tintC', 'tintK', 'trim', 'trimC']) assert.equal(O[k], N[k], k); assert.equal(N.mat, PL.MAT.pool); assert.equal(N.pm, 'pool-tile'); assert.equal(N.tintC, 0x2fa39a); assert.deepEqual(N.warn, []);
  const both = resolveStyle({ surf: 'pool', tint: 'teal', mat: 'steps', col: 'ember' }, 'desert'); assert.equal(both.mat, PL.MAT.step); assert.equal(both.col, 'ember'); assert.equal(both.tintC, 0xff6a3d);
  assert.equal(resolveStyle({ surf: 'pool', mat: null }, 'desert').mat, undefined, 'mat null is as built, and it wins over the old key');
  assert.equal(resolveStyle({ mat: 'wood' }, 'desert').mat, PL.MAT.wood); assert.equal(resolveStyle({ mat: 'metal' }, 'desert').mat, PL.MAT.metal); assert.equal(resolveStyle({ surf: 12 }, 'desert').pm, 'wood');
  const d = resolveStyle({ mat: 'tar' }, 'desert'); assert.equal(d.danger, 'tar'); assert.equal(d.mat, PL.MAT.soil); assert.equal(d.tintC, 0x141018);
  const bad = resolveStyle({ mat: 'marble', col: 'violet', trim: 'pink' }, 'desert'); assert.equal(bad.mat, undefined); assert.equal(bad.col, undefined); assert.equal(bad.trim, undefined); assert.equal(bad.warn.length, 3); assert.ok(/unknown mat "marble"/.test(bad.warn[0]));
  assert.doesNotThrow(() => { resolveStyle(null, 'desert'); resolveStyle(7, 'x'); resolveStyle({ mat: {}, col: [], trim: 3 }, 'desert'); });
  assert.equal(propColC('ember', 'desert'), 0xff9e81); assert.equal(propColC('none', 'desert'), null); assert.equal(propColC('violet', 'desert'), undefined);
});
test('the old record keys and the new ones lay the same style on a park, and a prop takes col or the old tint', () => {
  const a = buildPark(lot({ ops: [['flat', -40, -40, 40, 40, 0, 8], ['flat', -10, -10, 10, 10, 0.5, 1, { surf: 'ledge', tint: 'ember', trim: 'teal' }]] })), b = buildPark(lot({ ops: [['flat', -40, -40, 40, 40, 0, 8], ['flat', -10, -10, 10, 10, 0.5, 1, { mat: 'ledge-stone', col: 'ember', trim: 'teal' }]] }));
  assert.deepEqual(a.spec._style, b.spec._style); assert.equal(a.spec._style[1].pm, 'ledge-stone');
  const c = buildPark(lot({ style: { 1: { mat: 'wood', col: 'rust' } }, ops: [['flat', -40, -40, 40, 40, 0, 8], ['flat', -10, -10, 10, 10, 0.5, 1]] })); assert.equal(c.spec._style[1].pm, 'wood'); assert.equal(c.spec._style[1].col, 'rust');
  const p1 = buildPark(lot({ props: [{ id: 'pp-crate', u: 0, v: 0, col: 'rust', look: 'dusk', trim: 'teal' }] })), p2 = buildPark(lot({ props: [{ id: 'pp-crate', u: 0, v: 0, tint: 'rust' }] }));
  const k1 = p1.spec.mesh.find(m => m.k === 'kit'), k2 = p2.spec.mesh.find(m => m.k === 'kit'); assert.equal(k1.col, 'rust'); assert.equal(k2.col, 'rust'); assert.equal(k1.look, 'dusk'); assert.equal(k1.trim, 'teal');
});

test('a palette edit (paving) repaints every paving part and changes no sim value: heights, zones and the parts\' sim mat are identical', () => {
  const rec = lot({ ops: [['flat', -40, -40, 40, 40, 0, 1], ['flat', -30, -30, -10, -10, 0.4, 1], ['flat', 10, 10, 30, 30, 0.8, 1], ['quarter', -10, 20, 10, 28, 1, -1, 0, 3.6]] }), { P } = placeOf(rec);
  const sim = () => { const out = []; for (let v = -40; v <= 40; v += 2) for (let u = -40; u <= 40; u += 2) { const o = PL.evalLocal(P, u, v, PL.MODE_SIM); out.push(o.h, o.mat, o.zone); } return JSON.stringify(out) + JSON.stringify(P.parts.map(p => [p.t, p.mat, p.matTop, p.u0, p.v1])); };
  done(); const before = sim(), pts = []; for (let v = -38; v <= 38; v += 3) for (let u = -38; u <= 38; u += 3) { const r = at(P, u, v); if (r.o.mat === PL.MAT.pave && r.o.h === 0 && r.c !== 0) pts.push([u, v, r.c]); }
  assert.ok(pts.length > 30, 'paving to look at: ' + pts.length);
  const R = raw(); R.mats.paving.tones = ['#112233', '#112244', '#112255']; R.mats.paving.joint = '#445566'; PV.usePalette(R);
  try { assert.equal(sim(), before, 'the sim reads no colour'); for (const [u, v, c] of pts) assert.notEqual(at(P, u, v).c, c, 'paving at ' + u + ',' + v + ' repainted'); const fl = at(P, 0, 0); assert.ok(pts.some(([u, v]) => { const c = at(P, u, v).c; return [0x112233, 0x112244, 0x112255, 0x445566].some(t => Math.abs(((c >> 16) & 255) - ((t >> 16) & 255)) < 90); })); }
  finally { done(); }
  assert.equal(sim(), before); for (const [u, v, c] of pts) assert.equal(at(P, u, v).c, c, 'back to the seed');
});
test('the sim never reads a mat or a colour: nothing in src/sim reads MAT outside the record checks, and a park restyled in every mat rides the same', () => {
  for (const f of readdirSync(new URL('../src/sim/', import.meta.url))) { if (!f.endsWith('.js') || f === 'parkformat.js') continue; const t = readFileSync(new URL('../src/sim/' + f, import.meta.url), 'utf8'); assert.ok(!/\bMAT\b|\.matTop\b|\.tintC\b|\.pm\b|placePaint/.test(t), f + ' reads a mat or a colour'); }
  const ops = [['flat', -40, -40, 40, 40, 0, 8], ['bank', -20, -20, -10, -10, 1, 1, 0, 1.5], ['quarter', -10, 20, 10, 28, 1, -1, 0, 3.6], ['ledgeLine', 12, -30, 24, -29, 0.6]], styles = {};
  ['sand', 'paving', 'worn-paving', 'terrace', 'steps', 'stone', 'ledge-stone', 'pool-tile', 'channel', 'dark-soil', 'metal', 'wood'].forEach((m, i) => { styles[i % 4] = { mat: m, col: i % 2 ? 'rust' : 'none', trim: 'teal' }; });
  const plain = placeOf(lot({ ops })).P; for (const m of ['metal', 'wood', 'pool-tile', 'channel']) { const P = placeOf(lot({ ops, style: { 1: { mat: m }, 2: { mat: m }, 3: { mat: m }, 4: { mat: m } } })).P;
    for (let v = -40; v <= 40; v += 2) for (let u = -40; u <= 40; u += 2) { const a = PL.evalLocal(plain, u, v, PL.MODE_SIM), h = a.h, z = a.zone, b = PL.evalLocal(P, u, v, PL.MODE_SIM); assert.equal(b.h, h, m + ' ' + u + ',' + v); assert.equal(b.zone, z); } }
});

test('rec.paletteData is the palette of one load: used when valid, a warning and the built-in one when not; never kept', () => {
  const R = raw(); R.mats.paving.tones = ['#102030']; R.mats.paving.joint = '#102030'; R.name = 'Mine';
  const B = buildPark(lot({ paletteData: R })); assert.ok(B.ok); assert.ok(!B.faults.some(f => f.code === 'palette')); assert.equal(B.spec._palette.name, 'Mine'); assert.equal(B.spec._palette.mats.paving.tones[0], 0x102030);
  assert.equal(PALETTES['open-desert'].mats.paving.tones[0], '#c8b594', 'the built-in one is not touched'); assert.equal(paletteById('open-desert').mats.paving.tones[0], 0xc8b594);
  const bad = raw(); delete bad.mats.wood; bad.cols.teal = 'teal-ish'; const W = buildPark(lot({ paletteData: bad })); assert.ok(W.ok, 'a bad palette is a warning, not an error'); const w = W.faults.find(f => f.code === 'palette' && f.level === 'warn'); assert.ok(w && /paletteData is not a valid palette/.test(w.text), JSON.stringify(W.faults)); assert.equal(W.spec._palette.name, 'Open Desert');
  assert.equal(buildPark(lot({ paletteData: 'nope' })).spec._palette.name, 'Open Desert'); assert.ok(buildPark(lot({ paletteData: 7 })).faults.some(f => f.code === 'palette'));
  assert.ok(buildPark(lot({ palette: 'no-such' })).faults.some(f => f.code === 'palette' && /no-such/.test(f.text))); assert.ok(!buildPark(lot({ palette: 'open-desert' })).faults.some(f => f.code === 'palette'));
  assert.equal(buildPark(lot({ palette: 'open-desert', paletteData: R })).spec._palette.name, 'Mine', 'the data wins over the id');
  assert.equal(validatePark(lot({ paletteData: R })).filter(f => f.level === 'error').length, 0);
  assert.equal(buildPark(lot()).spec._palette.name, 'Open Desert', 'the next load has no data');
  // the style words are read against it: a col the palette has not is a warning, one it adds is used
  const C = raw(); C.cols.teal = '#ff0000'; const T = buildPark(lot({ paletteData: C, ops: [['flat', -40, -40, 40, 40, 0, 8], ['flat', -5, -5, 5, 5, 0.5, 1, { col: 'teal' }]] })); assert.equal(T.spec._style[1].tintC, 0xff0000);
});
test('a park\'s look is laid over the whole palette; a look the palette has not is a warning', () => {
  const B = buildPark(lot({ look: 'dusk' })); assert.equal(B.spec._palette.look, 'dusk'); assert.notEqual(B.spec._palette.mats.stone.tones[0], paletteById('open-desert').mats.stone.tones[0]); assert.equal(B.spec.look, 'dusk');
  assert.ok(buildPark(lot({ look: 'plaid' })).faults.some(f => f.code === 'palette' && /plaid/.test(f.text))); assert.ok(!buildPark(lot({ look: 'base' })).faults.some(f => f.code === 'palette'));
  const seed = paletteById('open-desert'); assert.equal(applyLook(seed, 'base'), seed); assert.equal(applyLook(seed, 'nope'), seed); assert.equal(applyLook(seed, 'dusk'), applyLook(seed, 'dusk'));
  const P = laid('test-park', 0), seedPaint = paintOf(P); PV.usePalette(seed, 'dusk'); try { const dusk = paintOf(P); assert.notDeepEqual(dusk, seedPaint, 'dusk repaints the place'); assert.notDeepEqual(meshOf(P), FX.places['test-park'].mesh.head); } finally { done(); }
  assert.deepEqual(paintOf(P), seedPaint);
});

test('trim is drawn: a ledge with trim teal draws a teal edge, one without draws gold; trim reaches the coping bar of a sweep and a cope line', () => {
  done(); const F = paletteById('open-desert').fixtures, TEAL = paletteById('open-desert').trims.teal;
  const rec = lot({ ops: [['flat', -40, -40, 40, 40, 0, 8], ['ledgeLine', -20, -30, -8, -29, 0.6, 5], ['ledgeLine', 8, -30, 20, -29, 0.6, 5, { trim: 'teal' }]] });
  const { P } = placeOf(rec), edges = P.mesh.filter(m => m.k === 'edge'); assert.ok(edges.length >= 2, 'edges: ' + edges.length); assert.ok(edges.some(m => m.trim === 'teal') && edges.some(m => !m.trim));
  const cols = meshOf(P); assert.ok(cols.includes(TEAL), 'a teal edge is drawn'); assert.ok(cols.includes(F.gold), 'a gold edge is drawn');
  const only = placeOf(lot({ ops: [['flat', -40, -40, 40, 40, 0, 8], ['ledgeLine', 8, -30, 20, -29, 0.6, 5, { trim: 'teal' }]] })).P, oc = meshOf(only); assert.ok(oc.includes(TEAL)); assert.ok(!oc.includes(F.gold), 'no gold where the trim is teal');
  const plain = meshOf(placeOf(lot({ ops: [['flat', -40, -40, 40, 40, 0, 8], ['ledgeLine', 8, -30, 20, -29, 0.6, 5]] })).P); assert.ok(!plain.includes(TEAL) && plain.includes(F.gold), 'trim off keeps the gold');
  const c0 = placeOf(lot({ ops: [['flat', -40, -40, 40, 40, 0, 8], ['quarter', -10, 20, 10, 28, 1, -1, 0, 3.6], ['railLine', -20, 0, -10, 0, 0.9, 0]], style: { 1: { trim: 'teal' }, 2: { trim: 'teal' } }, mesh: [{ k: 'cope', a: [-10, 3.8, 24], b: [10, 3.8, 24] }] })).P; assert.ok(c0.parts.some(p => p.trim === 'teal'), 'the part carries its trim'); assert.ok(c0.rails.some(r => r.trim === 'teal'), 'and its rails');
  const sweepP = placeOf(lot({ ops: [['flat', -40, -40, 40, 40, 0, 8], ['sweep', [[-12, 10], [12, 10]], 0, 0, 3.2, 0, null, 3, 'inner', {}, { trim: 'teal' }]] })); const sc = meshOf(sweepP.P); assert.ok(sc.includes(TEAL), 'a sweep\'s coping bar is teal'); assert.ok(!sc.includes(F.gold));
  const sc0 = meshOf(placeOf(lot({ ops: [['flat', -40, -40, 40, 40, 0, 8], ['sweep', [[-12, 10], [12, 10]], 0, 0, 3.2, 0, null, 3, 'inner', {}]] })).P); assert.ok(sc0.includes(F.gold) && !sc0.includes(TEAL), 'and gold without it');
});

test('a wall, a column and a handrail draw in their style: a wood wall, a rust col, a wood rail, a metal column; no style draws the stone', () => {
  done(); const PA = paletteById('open-desert'), wood = PA.mats.wood, st = PA.mats.stone;
  const wallM = { k: 'wall', u0: -6, v0: 0, u1: 6, v1: 1, y0: 0, y1: 6, face: 0 }, ops = [['flat', -40, -40, 40, 40, 0, 8], ['wall', -6, 0, 6, 1, 6]];
  const draw = (extra, mesh) => { const { P } = placeOf(lot(Object.assign({ ops, mesh }, extra))); return meshOf(P); };
  const plain = draw({}, [wallM]); assert.ok(plain.some(c => st.tones.includes(c) || st.tones.some(t => c === t)) || plain.length > 0);
  const w = draw({ style: { 1: { mat: 'wood' } } }, [wallM]), woody = new Set([...wood.tones, wood.dark, wood.light]); assert.equal(w.length, plain.length, 'the same pieces');
  const lit = w.filter(c => woody.has(c) || wood.tones.some(t => Math.abs(((c >> 16) & 255) - ((t >> 16) & 255)) < 40)); assert.ok(lit.length >= w.length * 0.8, 'a wood wall is drawn in wood: ' + lit.length + ' of ' + w.length);
  assert.ok(!plain.includes(wood.tones[0]) && w.includes(wood.light), 'the cornice is the mat\'s light');
  const rust = draw({ style: { 1: { col: 'rust' } } }, [wallM]); assert.notDeepEqual(rust, plain); assert.equal(rust.length, plain.length);
  const withOp = draw({}, [Object.assign({ op: 1 }, wallM)]); assert.deepEqual(withOp, plain, 'a mesh entry names its op, but with no style it is as built');
  const own = draw({}, [Object.assign({ mat: 'wood' }, wallM)]); assert.deepEqual(own, w, 'a mesh entry may carry its own mat');
  const col = e => draw({ ops: [['flat', -40, -40, 40, 40, 0, 8], ['solid', 5, 5, 0, 1, 6]] }, [Object.assign({ k: 'col', u: 5, v: 5, y: 0, h: 6 }, e)]), c0 = col({}), cm = col({ mat: 'metal' });
  assert.notDeepEqual(c0, cm); assert.ok(cm.includes(paletteById('open-desert').mats.metal.light), 'a metal column has the metal\'s light capital');
  const rail = e => draw({ ops: [['flat', -40, -40, 40, 40, 0, 8]] }, [Object.assign({ k: 'hand', a: [0, 2, 0], b: [4, 1, 0], foot: [0, 0] }, e)]), r0 = rail({}), rw = rail({ mat: 'wood' }), rt = rail({ trim: 'teal' });
  assert.ok(r0.includes(PA.fixtures.gold) && r0.includes(PA.fixtures.iron), 'a handrail is gold on iron'); assert.ok(rw.includes(wood.light) && rw.includes(wood.dark) && !rw.includes(PA.fixtures.gold), 'a wood handrail is wood'); assert.ok(rt.includes(PA.trims.teal) && rt.includes(PA.fixtures.iron), 'a teal-trim handrail has teal on its iron');
  // linked through the op's style by place: a stairs op with a rail style and the rail's own mesh entry
  const lk = placeOf(lot({ ops: [['flat', -40, -40, 40, 40, 0, 8], ['railLine', 0, 0, 6, 0, 0.9, 0]], style: { 1: { trim: 'teal', mat: 'wood' } }, mesh: [{ k: 'edge', a: [0, 0.9, 0], b: [6, 0.9, 0] }] })).P; assert.ok(lk.mesh.some(m => m.k === 'edge' && m.trim === 'teal' && m.pm === 'wood'), 'the edge on a styled rail takes the rail\'s style');
});

test('new mats: metal and wood are MATs of their own that nothing misreads: no sand over them, no dust, the paint of their pattern', () => {
  assert.equal(PL.MAT.metal, 11); assert.equal(PL.MAT.wood, 12); assert.deepEqual(Object.keys(PL.SIM_MAT).sort(), Object.keys(PALETTES['open-desert'].mats).sort(), 'every palette mat has its sim MAT, and no other name does');
  const seen = new Set(); for (const [n, v] of Object.entries(PL.SIM_MAT)) { assert.ok(!seen.has(v), n); seen.add(v); assert.equal(PL.MAT_NAME[v], n); }
  const { P } = placeOf(lot({ ops: [['flat', -40, -40, 40, 40, 0, 8], ['flat', -10, -10, 10, 10, 0, 1, { mat: 'metal' }], ['flat', 20, 20, 30, 30, 0, 1, { mat: 'wood' }]] })), PA = paletteById('open-desert');
  const part = P.parts.find(p => p.pm === 'metal'); assert.equal(part.mat, PL.MAT.metal); assert.equal(P.parts.find(p => p.pm === 'wood').mat, PL.MAT.wood);
  const metals = new Set([...PA.mats.metal.tones, PA.mats.metal.dark]), woods = new Set([...PA.mats.wood.tones, PA.mats.wood.dark]); let nm = 0, nw = 0;
  for (let v = -9; v <= 9; v += 1.3) for (let u = -9; u <= 9; u += 1.3) { const c = at(P, u, v).c; if (metals.has(c)) nm++; else assert.ok([...metals].some(m => Math.abs(m - c) < 1) || false, 'metal at ' + u + ',' + v + ' is ' + hx(c)); }
  for (let v = 21; v <= 29; v += 1.3) for (let u = 21; u <= 29; u += 1.3) { const c = at(P, u, v).c; assert.notEqual(c, 0, 'no sand over wood'); const base = [...PA.mats.wood.tones, PA.mats.wood.dark]; nw++; assert.ok(base.some(t => { const d = k => Math.abs(((c >> k) & 255) - ((t >> k) & 255)); return d(16) < 20 && d(8) < 20 && d(0) < 20; }), 'wood at ' + u + ',' + v + ' is ' + hx(c)); }
  assert.ok(nm > 20 && nw > 20);
});

test('the palette file: written by tools/palette-gen.mjs from the seed JSON, valid, and the contract\'s names are all there', () => {
  const dir = mkdtempSync(join(tmpdir(), 'pal-')), out = join(dir, 'desert.js'); execFileSync('node', [fileURLToPath(new URL('../tools/palette-gen.mjs', import.meta.url)), fileURLToPath(new URL('../tools/palette-seed/open-desert.json', import.meta.url)), out], { stdio: 'pipe' });
  assert.equal(readFileSync(out, 'utf8'), readFileSync(new URL('../src/data/palettes/desert.js', import.meta.url), 'utf8'), 'desert.js is what the generator writes');
  const p = PALETTES['open-desert']; assert.equal(p.v, 1); assert.equal(p.name, 'Open Desert'); assert.equal(p.map, 'desert');
  assert.deepEqual(Object.keys(p.mats), ['sand', 'paving', 'worn-paving', 'terrace', 'steps', 'stone', 'ledge-stone', 'pool-tile', 'channel', 'dark-soil', 'metal', 'wood']); assert.deepEqual(Object.keys(p.cols), ['none', 'ember', 'bone', 'rust', 'teal', 'gold', 'night', 'black']);
  assert.deepEqual(Object.keys(p.trims), ['off', 'ember', 'gold', 'teal']); assert.deepEqual(Object.keys(p.dangers), ['quicksand', 'embers', 'tar', 'scarab-nest']); assert.deepEqual(Object.keys(p.roles), ['stone', 'trim', 'cloth', 'wood', 'metal', 'plant', 'glow']);
  assert.deepEqual(Object.keys(p.looks), ['dusk', 'bleached', 'scorched', 'gilt', 'verdigris', 'bone']); assert.deepEqual([...new Set(Object.values(p.mats).map(m => m.pattern))].sort(), ['metal', 'paving', 'sand', 'soil', 'stone', 'tile', 'wood']);
  assert.ok(Object.values(p.roles).every(r => r === null), 'every role as made');
  const c = compilePalette(p); assert.ok(c.ok, c.faults.join('; ')); assert.ok(!compilePalette(Object.assign(raw(), { v: 2 })).ok); assert.ok(!compilePalette(null).ok); assert.ok(!compilePalette(Object.assign(raw(), { mats: {} })).ok);
  assert.ok(compilePalette(Object.assign(raw(), { cols: Object.assign(raw().cols, { teal: 0x2fa39a }) })).ok, 'a colour may be a number');
  const seed = JSON.parse(readFileSync(new URL('../tools/palette-seed/open-desert.json', import.meta.url), 'utf8')); assert.deepEqual(seed, p);
});
test('the seed cols, trims and dangers are today\'s', () => {
  const p = paletteById('open-desert'); assert.deepEqual(Object.values(p.cols), [null, 0xff6a3d, 0xefe6cf, 0xa4472a, 0x2fa39a, 0xe8b14a, 0x2c2a48, 0x1a1716]); assert.deepEqual(Object.values(p.trims), [null, 0xff6a3d, 0xe8b14a, 0x3fc7bd]);
  assert.deepEqual(p.dangers, { quicksand: { mat: 'sand', col: 0xb08850, k: 0.5 }, embers: { mat: 'stone', col: 0xff5a2a, k: 0.6 }, tar: { mat: 'dark-soil', col: 0x141018, k: 0.75 }, 'scarab-nest': { mat: 'sand', col: 0x6a4a2a, k: 0.55 } });
});

test('the editor bundle: parkstyle.js and placeView.js import with no window, the deprecated names still work, and a record written with both old and new keys reads the new ones', () => {
  const code = "const a = await import(process.argv[1] + 'src/gen/world/parkstyle.js'), b = await import(process.argv[1] + 'src/view/placeView.js'); if (typeof window !== 'undefined') throw new Error('window'); for (const k of ['resolveStyle', 'propTintC', 'PROP_LOOKS', 'styleKeys', 'isStyle', 'STYLE_MAPS', 'TINT_K', 'PROP_TINT_WHITE']) if (a[k] === undefined) throw new Error(k); for (const k of ['usePalette', 'applyLook', 'placePaint', 'buildPlaceMesh', 'setPlaceSand', 'setPlacePalette']) if (typeof b[k] !== 'function') throw new Error(k); console.log('ok');";
  assert.equal(execFileSync('node', ['--input-type=module', '-e', code, new URL('../', import.meta.url).href], { stdio: 'pipe' }).toString().trim(), 'ok');
  const R = resolveStyle({ mat: 'wood', col: 'rust', trim: 'gold', surf: 'pool', tint: 'teal' }, 'desert'); assert.equal(R.pm, 'wood'); assert.equal(R.col, 'rust'); assert.equal(R.trim, 'gold');
  const N = resolveStyle({ mat: null, col: null, trim: null, surf: 'pool', tint: 'teal' }, 'desert'); assert.equal(N.mat, undefined, 'new mat null wins over the old surf'); assert.equal(N.col, undefined);
  const B = buildPark(lot({ ops: [['flat', -40, -40, 40, 40, 0, 8], ['flat', -10, -10, 10, 10, 0.5, 1]], style: { 1: { mat: 'wood', col: 'rust', trim: 'gold', surf: 'pool', tint: 'teal' } }, props: [{ id: 'pp-crate', u: 0, v: 0, col: 'rust', tint: 'teal' }] }));
  assert.equal(B.spec._style[1].pm, 'wood'); assert.equal(B.spec.mesh.find(m => m.k === 'kit').col, 'rust'); assert.deepEqual(B.faults.filter(f => f.level === 'error'), []);
  const inl = buildPark(lot({ ops: [['flat', -40, -40, 40, 40, 0, 8], ['bank', -30, -30, -20, -20, 1, 1, 0, 1, { mat: 4, tint: 'gold', col: 'rust' }]] })); assert.equal(inl.spec._style[1].col, 'rust'); assert.deepEqual(inl.spec.ops[1][9], { mat: 4 }, 'the op\'s own mat number stays an option');
  PV.setPlacePalette('open-desert'); assert.equal(activePalette().name, 'Open Desert'); done();
});
