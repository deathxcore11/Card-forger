// MAP-31/32 (11 Dec): the desert's 3 by 3 squares placed in the world. Each of Randall's and Claude's squares is a park record (Level Builder format, A = B = 384) that stands at its slot's
// centre (STEP 896 m apart: 768 m square, 128 m band), at its own level, in a copy of the desert plan: the old rooms inside the square's footprint, and the rollers and
// reserved patches there, give way; the bands keep today's ground, and the square's edge rolls into it (the place's own blend, places.js rOut). Plan z grows north, so the layout's top row is +z.
// OFF by default: nothing reads this unless a run asks for it (opts.squares), until the squares are checked. Pure data and one pure function; buildPark is the editor's own validator.
import { PLANS } from '../data/plans/index.js';
import { buildPark } from './parkformat.js';
import { addPlace } from '../gen/world/places.js';
import { CELL, STEP, slotCentre } from '../data/layoutDesert.js';

// the squares by slot (reading order NW N NE W Hub E SW S SE): Claude's five (coordinator, 11 Dec), each record under src/data/squares/<id>.js
export const CLAUDE_SLOTS = { 0: 'claude-spine-ridge-d2', 1: 'claude-tomb-field-d2', 5: 'claude-cistern-baths-d2', 6: 'claude-aqueduct-run-d2', 8: 'claude-duel-floor-d2' };
export const squareCentre = i => { const c = slotCentre(i); return { x: c.x, z: -c.z }; };       // slotCentre has z south; the plan has z north
const half = CELL / 2;
const inSquare = (c, x, z) => Math.abs(x - c.x) <= half && Math.abs(z - c.z) <= half;
const mean = a => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0);

// recs: { id: Level Builder record }; slots: { slotIndex: id }. Returns { plan, placed: [{slot, id, x, z, y, removed}], faults: [{id, text}] }; a record the validator refuses is left out and said.
export function squarePlan(recs, slots, base) {
  base = base || PLANS.desert; const faults = [], placed = [], keep = { places: base.places.slice(), reserved: base.reserved.slice(), rollers: base.rollers.slice(), great: base.great.slice(), roads: base.roads.slice(), trails: base.trails.slice() };
  const add = [];
  for (const k of Object.keys(slots).map(Number).sort((a, b) => a - b)) {
    const id = slots[k], rec = recs[id]; if (!rec) { faults.push({ id, text: 'no record for slot ' + k }); continue; }
    const B = buildPark(rec); if (!B.ok) { faults.push({ id, text: B.faults.filter(f => f.level === 'error').map(f => f.text).slice(0, 3).join('; ') }); continue; }
    const c = squareCentre(k), gone = keep.places.filter(q => inSquare(c, q[2], q[3]));
        const y = Math.round(mean(gone.map(q => q[5])) * 4) / 4;       // the old rooms' mean level: the square sits where the ground was
    keep.places = keep.places.filter(q => !inSquare(c, q[2], q[3])); keep.reserved = keep.reserved.filter(r => !inSquare(c, r.x, r.z)); keep.rollers = keep.rollers.filter(r => !inSquare(c, r[0], r[1])); keep.great = keep.great.filter(g => !inSquare(c, g[0], g[1]));
    keep.roads = keep.roads.filter(r => !(r.axis === 'z' ? inSquare(c, r.at, (r.a + r.b) / 2) && Math.abs(r.a - c.z) <= half && Math.abs(r.b - c.z) <= half : inSquare(c, (r.a + r.b) / 2, r.at) && Math.abs(r.a - c.x) <= half && Math.abs(r.b - c.x) <= half));
    add.push([B.spec.id, 'park', c.x, c.z, 0, y]); addPlace(B.spec); placed.push({ slot: k, id: B.spec.id, x: c.x, z: c.z, y, removed: gone.map(q => q[0]) });
  }
  const places = keep.places.concat(add), have = new Set(places.map(q => q[0]));
  const plan = Object.assign({}, base, keep, { places, starts: base.starts.filter(s => have.has(s.at)) });
  return { plan, placed, faults };
}
