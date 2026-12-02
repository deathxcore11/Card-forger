// A park given as data, ridden in the running game (the level editor, "Ride it"; dev only: reached through __dsBench and test=custom, src/core/bench.js).
// The park becomes the place 'custom' of a test world of its own (the test park's: level sand, the park at the middle), the run is rebuilt in place (no page load) and the rider is
// dropped at the start. Sandbox (the default): the test drop's run (no stage clock, no offers, no enemies) with no summons. Marks and props are carried on the place as given.
import { makePlaceFrom, placeSpec, PLACE_NAMES, toLocal, toWorld } from '../gen/world/places.js';
import { TEST_PLANS } from '../data/plans/index.js';
import { MAP_SHAPES } from '../data/shapes/index.js';
import { buildPark } from './parkformat.js';
import { setActivePalette } from '../gen/world/palette.js';
import { testDrop } from './testdrop.js';
import { jumpToStage } from './stages.js';
import { loadMap } from './terrain.js';
import { atan2, sin, cos } from './dmath.js';
import { TIMES } from '../data/themes.js';

export const CUSTOM_ID = 'custom';
const PI = 3.141592653589793, D2R = PI / 180, r2 = v => Math.round(v * 100) / 100;
const EMPTY = { id: CUSTOM_ID, name: 'A park from the Level builder', A: 64, B: 64, ops: [['flat', -64, -64, 64, 64, 0, 8]], mesh: [], gates: [{ side: '-v', u: 0, v: -64, w: 16 }], lines: [], marks: [], props: [] };
let builds = 0;

// the place 'custom' and its test world, made once (an empty sand lot until a park comes)
export function ensureCustom() {
  if (!placeSpec(CUSTOM_ID)) makePlaceFrom(JSON.parse(JSON.stringify(EMPTY)), { shapeOf: id => MAP_SHAPES.desert[id] || null });
  if (!TEST_PLANS[CUSTOM_ID]) TEST_PLANS[CUSTOM_ID] = { map: 'test', cell: 256, core: 384, fade: 320, places: [[CUSTOM_ID, 'park', 0, 0, 0, 0]], reserved: [], roads: [], trails: [], rollers: [], great: [], starts: [{ name: 'The park', at: CUSTOM_ID, side: '-v' }], land: { flat: 0 } };
  return placeSpec(CUSTOM_ID);
}
// the place spec 'custom' becomes this park (the same entry, so everything that holds it sees the new park)
function install(spec) {
  const sp = ensureCustom(); for (const k of Object.keys(sp)) delete sp[k]; Object.assign(sp, spec, { id: CUSTOM_ID, srcId: spec.id }); PLACE_NAMES[CUSTOM_ID] = spec.name || CUSTOM_ID;
  TEST_PLANS[CUSTOM_ID].core = Math.max(384, Math.max(spec.A, spec.B) + 160);       // the level sand reaches past the park's edge
  return sp;
}
export const customPlace = g => { const PK = g && g.map && g.map.world && g.map.world.parks; return (PK && PK.byId && PK.byId[CUSTOM_ID]) || null; };
export const inCustom = g => !!(g && g.opts && g.opts.test && g.opts.test.id === CUSTOM_ID && customPlace(g));

// a drop point in the world from the park's frame: start { u, v, face } (face in degrees counter-clockwise from +u); heading is the card's (travel sin, cos), yaw the camera's
export function dropAt(P, u, v, face) {
  const f = face * D2R, du = cos(f), dv = sin(f), [x, z] = toWorld(P, u, v), wx = du * P.c - dv * P.s, wz = du * P.s + dv * P.c, heading = atan2(wx, wz), y0 = heading + PI;
  return { x: r2(x), z: r2(z), heading, yaw: y0 > PI ? y0 - 2 * PI : y0, side: 'start' };
}
// where the rider is in the park's frame: { u, v, y (over the park's ground level), face (degrees counter-clockwise from +u) }
export function riderInPark(g) {
  const P = customPlace(g), p = g.p; if (!P || !p) return null; const [u, v] = toLocal(P, p.x, p.z), h = p.ride && p.ride.on ? p.ride.heading : p.face, wx = sin(h), wz = cos(h), du = wx * P.c + wz * P.s, dv = -wx * P.s + wz * P.c;
  let face = atan2(dv, du) / D2R; if (face < 0) face += 360; return { u: r2(u), v: r2(v), y: r2(p.y - P.hc), face: r2(face) };
}
// the start the record asks for, when the caller gives none: a start mark (spawn or start), else the first gate (4 m in, facing in), else the middle facing north
function startOf(spec) {
  const m = (spec.marks || []).find(k => k && (k.k === 'start' || k.k === 'spawn') && Number.isFinite(k.u) && Number.isFinite(k.v));
  if (m) return { u: m.u, v: m.v, face: Number.isFinite(m.face) ? ((m.face % 360) + 360) % 360 : 90, from: 'mark' };       // face in degrees, as the format says (the game's own rooms keep radians in src/data/parks: an area record turns them into degrees)
  if (spec.gates && spec.gates.length) return null;
  return { u: 0, v: 0, face: 90, from: 'middle' };
}

// placed props that make their own sound (src/view/sound-director.js, the sound thread's WIRE.md "1 Dec night"): a sand fall's loop and a wind chime's strikes
// (prop(x, z, on, kind)), and a brazier post's fire (brazier(x, z, on), the loop that sits at the nearest lit one). World positions, from the park's frame.
const SOUND_PROPS = { 'pp-sand-fall': 'sand fall', 'pp-wind-chimes': 'wind chime', 'pp-brazier': 'brazier' };
export function soundProps(P) {
  const out = []; if (!P || !Array.isArray(P.props)) return out;
  for (const pr of P.props) { const kind = pr && SOUND_PROPS[pr.id]; if (!kind || !Number.isFinite(pr.u) || !Number.isFinite(pr.v)) continue; const [x, z] = toWorld(P, pr.u, pr.v); out.push({ kind, x: r2(x), z: r2(z) }); }
  return out;
}
function propSounds(g, L, on) { for (const q of L) { if (q.kind === 'brazier') g.emit('brazier', q.x, q.z, on ? 1 : 0); else g.emit('prop', q.x, q.z, on ? 1 : 0, q.kind); } }       // (propknock waits for knock physics: nothing in the sim moves a prop yet)

// Load a park into the running game g. rec: the room record; o: { sandbox = true, start: { u, v, y, face }, mechanics = false, time = 'morning' }.
// Returns { ok, faults, place, drop, start } or { ok: false, faults } (the game is left as it was). Never throws on a bad record.
export function loadParkInto(g, rec, o) {
  o = o || {}; const B = buildPark(rec); if (!B.ok) return { ok: false, faults: B.faults };
  const S = o.start; if (S !== undefined && S !== null && (typeof S !== 'object' || !Number.isFinite(S.u) || !Number.isFinite(S.v) || (S.face !== undefined && !Number.isFinite(S.face)))) return { ok: false, faults: B.faults.concat([{ level: 'error', code: 'start', text: 'start is not { u, v, y, face } in numbers' }]) };
  if (S && (Math.abs(S.u) > rec.A || Math.abs(S.v) > rec.B)) return { ok: false, faults: B.faults.concat([{ level: 'error', code: 'start', text: 'start [' + S.u + ', ' + S.v + '] is outside the park', at: [S.u, S.v] }]) };
  let keep = !S && inCustom(g) ? riderInPark(g) : null;       // a reload while riding keeps the rider where it is (when it is still inside the new park)
  if (keep && (Math.abs(keep.u) > rec.A - 1 || Math.abs(keep.v) > rec.B - 1)) keep = null;
  propSounds(g, inCustom(g) ? soundProps(customPlace(g)) : [], false);       // the park before this one: its props' sounds stop
  install(B.spec); builds++;
  setActivePalette(B.spec._palette);       // what the park is painted in (its record's palette and look; paletteData for this load only): colours, never the ride
  g.opts.test = Object.assign({}, g.opts.test || {}, { id: CUSTOM_ID, husks: 0, sandbox: o.sandbox !== false, mechanics: !!o.mechanics }); g.opts.plan = true; g.opts.offers = false;
  if (g.stages && g.mode !== 'classic') { const ti = Math.max(0, TIMES.indexOf(o.time)); g.stage = ti; jumpToStage(g, ti); }       // o.time: morning (the default), evening or night
  if (g.map) { g.map.key = g.map.hash = g.map.key.split('|park')[0] + '|park' + builds; loadMap(g.map); }       // a new key: the terrain and the view are built again even on the same seed
  if (g.en && g.en.alive) g.en.alive.fill(0); for (const s of g.sp || []) s.alive = false;       // nothing left over from before
  if (o.sandbox !== false && g.field) { const M = g.field.monsters; for (let i = 0; i < M.length; i++) M[i] = null; }
  const P = customPlace(g); if (!P) return { ok: false, faults: B.faults.concat([{ level: 'error', code: 'record', text: 'the park was built but is not in the world' }]) };
  P.marks = B.spec.marks; P.props = B.spec.props; P.parkId = rec.id || null; P.area = B.spec.area; P.liquids = B.spec.liquids || null; P.liquidGrid = B.spec.liquidGrid || null; P.dangers = B.spec.dangers || [];       // looks only (src/view/liquidView.js draws them; no damage)
  const st = S ? { u: S.u, v: S.v, face: S.face !== undefined ? S.face : 90, from: 'given' } : keep ? Object.assign({ from: 'kept' }, keep) : startOf(B.spec);
  g.tdropMap = g.map; g.tdrop = st ? Object.assign(dropAt(P, st.u, st.v, st.face), { name: P.name }) : null;
  if (!g.tdrop) g.tdropMap = null;       // the first gate (testDrop's own drop point)
  g.pobj = null; g.duels = null; g.campBroker = null;       // a new load is a new run of the park: its foes, camps and altar made again, its duelist gone, and it starts at its own drop point
  const d = testDrop(g);
  propSounds(g, soundProps(P), true);       // after the stage's own events (a new stage clears every prop sound), so these stay
  return { ok: true, faults: B.faults, place: P, drop: d, start: st ? { u: r2(st.u), v: r2(st.v), face: r2(st.face), from: st.from } : Object.assign(riderInPark(g) || {}, { from: 'gate' }) };
}
