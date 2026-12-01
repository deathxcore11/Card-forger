// The Open Desert's 8 big areas (owner's choice, 1 Dec: about 512 m each), as park room records for the park editor. Dev and bench only: nothing in the game imports this file.
// LAYOUT: the areas and their squares are the PROPOSAL's (builder-notes/desert-big-parks-proposal-1201.png, "PROPOSAL SKETCH, nothing built"), read off the sketch and
// snapped to 128 m; Tomb Field follows park-design/tomb-field-content-1201.md (centred on the Card-Tomb Bowl, the Mimic's Door goes to Spine Ridge). Nothing in the game
// reads this layout yet: any centre below can be moved, and the place lists follow the squares.
// GROUND: groundAt(x, z) is the height the card rides on in the hand-built desert (sim/terrain.js heightAt on the streamed world of gen/world/map.js, built as
// sim/stages.js loadStageMap builds it for the desert with its plan): the same 1 m cells from fillSim, and a place's exact smooth ground where the sim reads it exactly.
// Left out are only the seeded flatten pads (the run's start and free chest, and the pockets the seed deals into a cell): the seed picks those, they are not part of the fixed world,
// so the run's ground differs from this one only within a pad's reach (rOut, 8 to 26 m) of a pad.
import { bigMap } from './map.js';
import { placeSpec } from './places.js';
import { PLANS } from '../../data/plans/index.js';
import { THEMES, kitOrder } from '../../data/themes.js';
import { MAP_SHAPES } from '../../data/shapes/index.js';

// [id, name, number on the sketch, centre x, centre z]: world metres, +z north toward the carved faces. Every area is a 512 m square (A = B = 256, half extents). Tomb Field first.
export const AREAS = [
  ['tomb-field', 'Tomb Field', 3, 0, 1024],
  ['heralds-court', "Herald's Court", 1, 0, -1088],
  ['the-arena', 'The Arena', 2, 0, -128],
  ['spine-ridge', 'Spine Ridge', 4, -512, 640],
  ['lighthouse-mesa', 'Lighthouse Mesa', 5, 896, 512],
  ['the-oasis', 'The Oasis', 6, -768, 0],
  ['aqueduct-run', 'Aqueduct Run', 7, -640, -768],
  ['cistern-baths', 'Cistern Baths', 8, 768, -704],
].map(([id, name, n, cx, cz]) => ({ id, name, n, cx, cz, A: 256, B: 256 }));
// a place standing on the shared edge of two squares goes to the first area in the list above, except where a design note gives it away
export const GIVE = { 'desert-chest-02': 'spine-ridge' };       // the Mimic's Door (tomb-field-content-1201.md, builder 1 Dec 3:36 PM ET)
// the riding lines between areas, as the sketch draws them
export const LINKS = [['tomb-field', 'spine-ridge'], ['tomb-field', 'the-arena'], ['tomb-field', 'lighthouse-mesa'], ['spine-ridge', 'the-oasis'], ['spine-ridge', 'the-arena'],
  ['lighthouse-mesa', 'the-arena'], ['lighthouse-mesa', 'cistern-baths'], ['the-oasis', 'the-arena'], ['the-oasis', 'aqueduct-run'], ['the-arena', 'aqueduct-run'],
  ['the-arena', 'heralds-court'], ['the-arena', 'cistern-baths'], ['aqueduct-run', 'heralds-court'], ['heralds-court', 'cistern-baths']];

const PLAN = PLANS.desert, r2 = v => Math.round(v * 100) / 100;
const inSquare = (a, x, z) => Math.abs(x - a.cx) <= a.A + 0.5 && Math.abs(z - a.cz) <= a.B + 0.5;
// which area each plan place belongs to (or none: the places on the riding lines between areas)
export function areaOfPlace(id) {
  const q = PLAN.places.find(p => p[0] === id); if (!q) return null;
  const any = AREAS.filter(a => inSquare(a, q[2], q[3])); if (!any.length) return null;
  const g = GIVE[id] && any.find(a => a.id === GIVE[id]); return (g || any[0]).id;
}
const sideOf = (dx, dz) => (Math.abs(dx) >= Math.abs(dz) ? (dx >= 0 ? '+u' : '-u') : (dz >= 0 ? '+v' : '-v'));

export function areaList() {
  return AREAS.map(a => ({ id: a.id, name: a.name, cx: a.cx, cz: a.cz, A: a.A, B: a.B, face: 0, places: PLAN.places.filter(q => areaOfPlace(q[0]) === a.id).map(q => q[0]) }));
}

// ---- the ground
// the desert world, built once as loadStageMap builds it (stage 0; the seed changes only the run pads, which are dropped)
let W = null;
function world() {
  if (W) return W; const T = THEMES.desert;
  const map = bigMap(1, 0, { gym: false, shapeById: MAP_SHAPES.desert || null, mapId: 'desert', plan: true, landform: T.landform ? T.landform.style : undefined, edgeForm: (T.edge || {}).form,
    setpieces: T.dressing && T.dressing.kit ? Math.min(T.setpieces.length, T.sitesPerSeed || 15) : 0, kits: T.setpieces.length, shapes: MAP_SHAPES.desert ? kitOrder(T).map(k => MAP_SHAPES.desert[k] || null) : [] });
  W = map.world; W.extra.length = 0;       // the run's flatten pads (the seeded start, its free chest) and the seeded pockets' pads in each cell are left out: the seed picks those
  const gather = W.gather; W.gather = (x0, z0, x1, z1, m) => { const F = gather(x0, z0, x1, z1, m); F.pads = []; return F; };
  return W;
}
const chunks = new Map();
function chunk(ci, cj) {
  const key = ci * 65536 + cj; let C = chunks.get(key); if (C) return C;
  const w = world(); C = { h: new Float32Array(64 * 64), m: new Int32Array(64 * 64) }; w.fillSim(ci * 64, cj * 64, 64, C.h, C.m); chunks.set(key, C); return C;
}
// the ground height at (x, z) in world metres: the number sim/terrain.js heightAt gives the card there
export function groundAt(x, z) {
  const i = Math.floor(x), j = Math.floor(z), ci = i >> 6, cj = j >> 6, C = chunk(ci, cj), k = (j - cj * 64) * 64 + (i - ci * 64);
  if (C.m[k]) { const e = world().exactAt(C.m[k], x, z); if (e === e) return e; }
  return C.h[k];
}
export const clearGround = () => chunks.clear();       // (frees the cached 64 m chunks)

// ---- one area as a park room record
export function areaRecord(id, opts) {
  const a = AREAS.find(q => q.id === id); if (!a) return null;
  const step = (opts && opts.step) || 4, nu = Math.floor(2 * a.A / step) + 1, nv = Math.floor(2 * a.B / step) + 1, h = new Array(nu * nv);
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) h[j * nu + i] = r2(groundAt(a.cx - a.A + i * step, a.cz - a.B + j * step));
  const w = world(), places = [];
  for (const q of PLAN.places) {
    if (areaOfPlace(q[0]) !== a.id) continue;
    const sp = placeSpec(q[0]), P = w.parks && w.parks.byId ? w.parks.byId[q[0]] : null, y = P && isFinite(P.hc) ? r2(P.hc) : r2(q[5] + 11);
    const e = { id: q[0], name: sp ? sp.name : q[0], kind: q[1], u: q[2] - a.cx, v: q[3] - a.cz, y, face: q[4] & 3, ref: q[0] };
    if (sp && sp.ops) { e.A = sp.A; e.B = sp.B; e.ops = sp.ops; e.mesh = sp.mesh || []; if (sp.marks) e.marks = sp.marks; if (sp.gates) e.gates = sp.gates; }
    places.push(e);
  }
  const neighbours = LINKS.filter(l => l.includes(a.id)).map(l => { const b = AREAS.find(q => q.id === (l[0] === a.id ? l[1] : l[0])), dx = b.cx - a.cx, dz = b.cz - a.cz; return { id: b.id, name: b.name, side: sideOf(dx, dz), du: dx, dv: dz, dist: Math.round(Math.hypot(dx, dz)) }; });
  const core = PLAN.core, cell = PLAN.cell, mountain = [];       // the sides within one cell of the hand-built map's edge (constraint 8 wants a mountain ring edge there; not built)
  if (a.cx + a.A >= core - cell) mountain.push('+u'); if (a.cx - a.A <= -(core - cell)) mountain.push('-u'); if (a.cz + a.B >= core - cell) mountain.push('+v'); if (a.cz - a.B <= -(core - cell)) mountain.push('-v');
  return {
    id: 'desert-area-' + a.id, name: a.name, map: 'desert', area: a.id, role: 'area', A: a.A, B: a.B, cx: a.cx, cz: a.cz, face: 0,
    ground: { step, nu, nv, u0: -a.A, v0: -a.B, h },
    ops: [], mesh: [], marks: [], gates: [], lines: [], places, edges: { mountain, neighbours },
    note: 'Area frame: u east, v north (toward the carved faces), origin at the centre (cx, cz world metres). ground.h is row-major from the south-west corner, h[j * nu + i] at (u0 + i * step, v0 + j * step), world height in metres (the ground the card rides on, without the run pads). places: the plan places inside the square at their world level y, each with its own ops and mesh (ref = its spec id). Layout from the proposal sketch: it can be moved.',
    v: 1,
  };
}
