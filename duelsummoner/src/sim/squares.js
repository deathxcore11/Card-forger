// MAP-31/32 (11 Dec): the desert's 3 by 3 squares placed in the world. Each of Randall's and Claude's squares is a park record (Level Builder format, A = B = 384) that stands at its slot's
// centre (STEP 896 m apart: 768 m square, 128 m band), at its own level, in a copy of the desert plan: the old rooms inside the square's footprint, and the rollers and
// reserved patches there, give way; the bands keep today's ground, and the square's edge rolls into it (the place's own blend, places.js rOut). Plan z grows north, so the layout's top row is +z.
// OFF by default: nothing reads this unless a run asks for it (opts.squares), until the squares are checked. Pure data and one pure function; buildPark is the editor's own validator.
import { PLANS } from '../data/plans/index.js';
import { buildPark } from './parkformat.js';
import { addPlace } from '../gen/world/places.js';
import { rowLevel } from '../gen/world/bands.js';
import { CELL, STEP, slotCentre } from '../data/layoutDesert.js';
import { HUNT, setHuntSquares } from './hunt.js';
import { SECRET_AREAS, setSecretSquares } from './secret.js';
import { GAP } from './gap.js';
import { SQUARE_SLOTS } from '../data/squares/index.js';

// the squares by slot (reading order NW N NE W Hub E SW S SE): Claude's five (coordinator, 11 Dec), each record under src/data/squares/<id>.js
export const CLAUDE_SLOTS = SQUARE_SLOTS;
export const squareCentre = i => { const c = slotCentre(i); return { x: c.x, z: -c.z }; };       // slotCentre has z south; the plan has z north
const half = CELL / 2;
// the old places the unlocks stand on (the Nemesh hunt's discs, seats and graves, the secret areas, the Dealer's Gap) and the Grave Road: these are PINNED, they stay where they are inside a square
// and the square leaves their ground clear (the squares' authors get the rectangles from `pinned`), so no unlock is lost (UNLOCK-14: Juno's Grave Road, Corvin's dig, Pell's wagers, Nemesh's hunt).
export const PINNED_IDS = new Set([HUNT.discs, HUNT.seats, HUNT.graves, GAP.place, ...SECRET_AREAS.map(a => a.place)]);
// 11 Dec: Tomb Field and Spine Ridge hold the Nemesh hunt, the Unsealed One, the Grave Road and the Sleeping Ace as their own marks (notes "UNLOCK <what>" with square-local u, v). Those old places are not pinned
// when a square holds their mark: only the Dealer's Gap and the First Summon's place are (they fall in none of Claude's squares).
export const ROAD_PARTS_V = [[-178, -108], [-22, 200]];       // Tomb Field's lane parts along the Funeral Road, square-local v (its README); between them the zones count as road
export const NOTE_RE = /^UNLOCK (\S+)( \d+)?/;
// the unlock spots of every placed square, in world metres: { 'nemesh.disc': [{x, z}, ...], 'nemesh.plot': [{x, z}], ... }
export function unlockSpots(recs, placed) {
  const out = {};
  for (const p of placed) { const r = recs[p.id] || recs[Object.keys(recs).find(k => recs[k] && recs[k].id === p.id)]; if (!r || !Array.isArray(r.notes)) continue;
    for (const n of r.notes) { const m = NOTE_RE.exec(n.text || ''); if (!m || !Number.isFinite(n.u) || !Number.isFinite(n.v)) continue; const k = m[1], i = m[2] ? +m[2] - 1 : 0; (out[k] = out[k] || [])[i] = { x: p.x + n.u, z: p.z + n.v, sq: p.id }; } }
  return out;
}
// the hunt's spots and the secrets' points from the unlock spots; whatever a square does not hold stays with the old places (returns which keys were taken)
export function wireUnlocks(spots) {
  const have = k => spots[k] && spots[k].length && spots[k].every(Boolean), taken = [];
  const hunt = have('nemesh.disc') && spots['nemesh.disc'].length === 4 && have('nemesh.seat') && spots['nemesh.seat'].length === 4 && have('nemesh.seat5') && have('nemesh.plot') && have('graveroad.a') && have('graveroad.b');
  if (hunt) { const a = spots['graveroad.a'][0], b = spots['graveroad.b'][0], z0 = a.z; setHuntSquares({ discs: spots['nemesh.disc'], seats: spots['nemesh.seat'], seat5: spots['nemesh.seat5'][0], plot: spots['nemesh.plot'][0], road: { x: a.x, a: a.z, b: b.z, w: 16, parts: ROAD_PARTS_V.map(([v0, v1]) => [b.sq && a.sq ? (a.z - (-360)) + v0 : v0, (a.z - (-360)) + v1]) } }); taken.push('hunt', 'graveroad'); } else setHuntSquares(null);
  const at = {}; if (have('secret.unsealed')) { at.unsealed = spots['secret.unsealed'][0]; taken.push('unsealed'); } if (have('secret.sleeping-ace')) { at['sleeping-ace'] = spots['secret.sleeping-ace'][0]; taken.push('sleeping-ace'); }
  setSecretSquares(Object.keys(at).length ? at : null); return taken;
}
export const PINNED_ROAD = HUNT.road;
const inSquare = (c, x, z) => Math.abs(x - c.x) <= half && Math.abs(z - c.z) <= half;
const mean = a => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0);

// the name a player sees for a square: its record's title without the working notes after it ("Tomb Field, draft 3: lived-in set dressing (Claude)" is Tomb Field)
export const squareName = n => String(n || '').replace(/,\s*draft\b.*$/i, '').replace(/\s*\((?:Claude|draft)[^)]*\)\s*$/i, '').trim();
// recs: { id: Level Builder record }; slots: { slotIndex: id }. Returns { plan, placed: [{slot, id, x, z, y, removed}], faults: [{id, text}] }; a record the validator refuses is left out and said.
export function squarePlan(recs, slots, base) {
  base = base || PLANS.desert; const faults = [], placed = [], specs = [], keep = { places: base.places.slice(), reserved: base.reserved.slice(), rollers: base.rollers.slice(), great: base.great.slice(), roads: base.roads.slice(), trails: base.trails.slice() };
  const add = [], keys = new Set(); for (const id of Object.values(slots)) { const r = recs[id]; if (r && Array.isArray(r.notes)) for (const n of r.notes) { const m = NOTE_RE.exec(n.text || ''); if (m) keys.add(m[1]); } }
  const huntHeld = ['nemesh.disc', 'nemesh.seat', 'nemesh.seat5', 'nemesh.plot', 'graveroad.a', 'graveroad.b'].every(k => keys.has(k)), roadHeld = huntHeld;
  const pinned = new Set([GAP.place, ...SECRET_AREAS.filter(a => a.id !== 'unsealed' && a.id !== 'sleeping-ace').map(a => a.place)]);       // what no square holds stays where it is
  if (!huntHeld) for (const id of [HUNT.discs, HUNT.seats, HUNT.graves]) pinned.add(id);
  if (!keys.has('secret.unsealed')) pinned.add(SECRET_AREAS.find(a => a.id === 'unsealed').place);
  if (!keys.has('secret.sleeping-ace')) pinned.add(SECRET_AREAS.find(a => a.id === 'sleeping-ace').place);
  for (const k of Object.keys(slots).map(Number).sort((a, b) => a - b)) {
    const id = slots[k], rec = recs[id]; if (!rec) { faults.push({ id, text: 'no record for slot ' + k }); continue; }
    const B = buildPark(rec); if (!B.ok) { faults.push({ id, text: B.faults.filter(f => f.level === 'error').map(f => f.text).slice(0, 3).join('; ') }); continue; }
    const c = squareCentre(k), gone = keep.places.filter(q => inSquare(c, q[2], q[3]) && !pinned.has(q[0]));
    const y = base.land && base.land.bands ? rowLevel(base.land.bands, Math.floor(k / 3)) : Math.round(mean(gone.map(q => q[5])) * 4) / 4;       // a stepped 3x3 (bands.js): the square sits on its row's terrace; else the old rooms' mean level, where the ground was
    keep.places = keep.places.filter(q => !inSquare(c, q[2], q[3]) || pinned.has(q[0])); keep.reserved = keep.reserved.filter(r => !inSquare(c, r.x, r.z)); keep.rollers = keep.rollers.filter(r => !inSquare(c, r[0], r[1])); keep.great = keep.great.filter(g => !inSquare(c, g[0], g[1]));
    keep.roads = keep.roads.filter(r => (r.lane === PINNED_ROAD && !roadHeld) || !(r.axis === 'z' ? inSquare(c, r.at, (r.a + r.b) / 2) && Math.abs(r.a - c.z) <= half && Math.abs(r.b - c.z) <= half : inSquare(c, (r.a + r.b) / 2, r.at) && Math.abs(r.a - c.x) <= half && Math.abs(r.b - c.x) <= half));
    B.spec.name = squareName(rec.name) || B.spec.name;       /* the place's name in the run (the park title, the map): never the draft's working title */
    add.push([B.spec.id, 'park', c.x, c.z, 0, y]); addPlace(B.spec); specs.push(B.spec); placed.push({ slot: k, id: B.spec.id, x: c.x, z: c.z, y, removed: gone.map(q => q[0]), pinned: base.places.filter(q => inSquare(c, q[2], q[3]) && pinned.has(q[0])).map(q => ({ id: q[0], u: q[2] - c.x, v: q[3] - c.z })) });
  }
  const places = keep.places.concat(add), have = new Set(places.map(q => q[0]));
  const plan = Object.assign({}, base, keep, { places, starts: base.starts.filter(s => have.has(s.at)) });
  return { plan, placed, faults, specs };
}

// the run switch (OFF unless called): put the squares into a run's options before `new Game(seed, opts)`: opts.planObj is the desert plan with the squares, opts.plan the plan flag. recs: { id: record },
// read by the caller (node: the <file>-<rev>.json files (SQUARE_REVS) in src/data/squares; the page: fetched). Returns the report of squarePlan so the caller can say what was left out.
export function squaresInto(opts, recs, slots, baked, base) {       /* base: the map's bare plan (squarePlan's base; the desert's when not given) */
  if (baked) { for (const sp of baked.specs) addPlace(sp); opts.plan = true; opts.mapId = opts.mapId || baked.plan.map || 'desert'; opts.planObj = baked.plan; opts.squares = true; baked.taken = wireUnlocks(baked.spots); return baked; }       // the plan made once at build time (tools/squares-records.mjs): boot only wires the unlock marks
  const R = squarePlan(recs, slots, base); opts.plan = true; opts.mapId = opts.mapId || R.plan.map || 'desert'; opts.planObj = R.plan; opts.squares = true; R.taken = wireUnlocks(unlockSpots(recs, R.placed)); return R;
}
