import { fileURLToPath } from 'node:url';
// What a place paints and draws, sampled for the day-one test (test/palette.test.js): the paint of every ground column over a grid of points, and the colour of every quad of the place's mesh.
// The numbers in test/fixtures/palette-day-one.json were taken with the code before the shared palette; the same sampler runs on the code after it.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const ctx = { console }; ctx.window = ctx; ctx.self = ctx; vm.createContext(ctx); vm.runInContext(readFileSync(ROOT + 'vendor/three.min.js', 'utf8'), ctx); globalThis.window = globalThis.window || {}; globalThis.window.THREE = ctx.THREE;
await import('../src/view/openDressing.js');       // (the palms and models a place stands register with placeView when this loads)
const PV = await import('../src/view/placeView.js');
const PL = await import('../src/gen/world/places.js');
const { PARK_FILES } = await import('../src/data/parks/index.js');
export { PV, PL };
export const STEP = 6;
const fnv = a => { let h = 2166136261; for (const v of a) { h ^= v & 255; h = Math.imul(h, 16777619); h ^= (v >> 8) & 255; h = Math.imul(h, 16777619); h ^= (v >> 16) & 255; h = Math.imul(h, 16777619); } return (h >>> 0).toString(16); };
// a recorder with the one call buildPlaceMesh makes on a builder: every quad's colour, in order
export const recorder = () => { const cols = [], own = { plain: false, quad: (a, b, c, d, n, col) => { cols.push(col); } }, B = new Proxy(own, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } }); return { B, cols }; };       // (the palms are not the palette's: every other call is let go)
export const PLACE_IDS = () => { const ids = ['baths', 'aqueduct', 'temple']; for (const k of Object.keys(PARK_FILES)) for (const s of PARK_FILES[k]) ids.push(s.id); return ids; };
export function laid(id, rot) { const P = PL.makePlace(id, () => 0.5, { shapeOf: () => null }); return PL.setPlace(P, 1000, 2000, rot === undefined ? id.length & 3 : rot, 0); }
// the paint at every STEP metres over a place, as a flat list of colours
export function paintOf(P) {
  const out = []; for (let v = -P.B; v <= P.B; v += STEP) for (let u = -P.A; u <= P.A; u += STEP) { const x = P.x + u * P.c - v * P.s, z = P.z + u * P.s + v * P.c; const o = PL.evalLocal(P, x - P.x, z - P.z, PL.MODE_VIEW); out.push(PV.placePaint(P, x, z, o)); }
  return out;
}
export function meshOf(P) { const R = recorder(); PV.buildPlaceMesh(P, R.B); return R.cols; }
export const digest = a => ({ n: a.length, h: fnv(a), head: a.slice(0, 24) });
export function sampleAll() { const out = {}; for (const id of PLACE_IDS()) { const P = laid(id); out[id] = { paint: digest(paintOf(P)), mesh: digest(meshOf(P)) }; } return out; }
// a park that carries the old style words ({ surf, tint, trim }), built by the record's own loader
export const STYLED = () => ({ id: 'styled', name: 'Styled', map: 'desert', A: 40, B: 40, gates: [{ side: '-v', u: 0, v: -40, w: 16 }],
  ops: [['flat', -40, -40, 40, 40, 0, 8], ['flat', -10, -10, 10, 10, 0.5, 1, { surf: 'ledge', tint: 'ember' }], ['bank', -30, -30, -20, -20, 1, 1, 0, 1, { mat: 4, tint: 'gold' }], ['flat', 20, 20, 30, 30, 0.5, 1],
    ['quarter', -10, 28, 10, 36, 1, -1, 0, 3.6, { surf: 'terr', tint: 'teal', trim: 'gold' }], ['ledgeLine', 12, -30, 24, -29, 0.6, 5], ['flat', -38, 8, -30, 14, 0.4, 8, { surf: 'quicksand' }], ['flat', 30, -20, 38, -12, 0.3, 8, { surf: 'tar' }]],
  style: { 3: { surf: 'pool', trim: 'teal' }, 5: { surf: 'steps', tint: 'rust', trim: 'ember' } } });
export async function styledPaint() { const { buildPark } = await import('../src/sim/parkformat.js'); const B = buildPark(STYLED()); if (!B.ok) throw new Error(JSON.stringify(B.faults)); const P = PL.setPlace(PL.makePlaceFrom(Object.assign({}, B.spec, { id: '_styled' }), {}), 1000, 2000, 1, 0); return digest(paintOf(P)); }
