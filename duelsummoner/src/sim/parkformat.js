// The park record the level editor sends ("Ride it") and the game's own parks share: { id, name, map, A, B, ops, mesh, gates, lines, sizes, style?, props?, marks?, area?, ground?, liquids?, liquidGrid?, places? }.
// Units: metres in the park's own frame, u east, v north, heights over the park's ground; face and rot in degrees (face: the way the rider looks, counter-clockwise from +u, so 90 is north;
// rot: a model turned counter-clockwise seen from above, 0 with its front (+z) to the north). Pure: no page, no game. Read by src/sim/parkload.js and by node tests.
//   parkOps()            every op kind of gen/world/places.js with its arguments (name, unit, range, default)
//   parkModels()         every map 1 model a park can place (src/data/parkModels.gen.js) with its footprint, ride kinds, breakable flag, danger tag and category
//   validatePark(rec)    the faults of a record: [{ level: 'error' | 'warn', code, text, op?, prop?, mark?, at?: [u, v] }]; a park with an error is not built
//   buildPark(rec)       the place spec the game builds (props turned into ops by their ride blocks, styles resolved per map, the ground grid laid as the floor) and the faults
//   moveOp(op, du, dv, dy), moveMesh(m, du, dv, dy)   an op or a mesh entry moved (not turned) in the park frame: how an area lays its places into its own ops (src/gen/world/areas.js)
import { makePlaceFrom, placeSpec, sizeFaults, sizeRules, CRUISE, PART_T, MAT, poolDepthAt, evalLocal, MODE_SIM, sweepBuild, sweepBandAt, SWEEP_PROFILES, PATH_DEF, kitTopAt } from '../gen/world/places.js';
import { MAP_SHAPES } from '../data/shapes/index.js';
import { sin as dsin, cos as dcos } from './dmath.js';
import { PARK_MODELS } from '../data/parkModels.gen.js';
import { PROP_BODIES } from '../data/propBodies.gen.js';
import { bodyless } from '../data/propBodyRule.js';
import { PROP_FORMS } from '../data/propForms.gen.js';
import { resolveStyle, isStyle, styleKeys, propLooks, propColC } from '../gen/world/parkstyle.js';
import { compilePalette, applyLook, paletteById, defaultPaletteFor } from '../gen/world/palette.js';
import { checkLiquids } from '../gen/world/liquids.js';
import { PLAYER_BUILD } from '../core/devgate.js';
import { parkObjectives, objectiveFit } from './parkobjformat.js';

export const FORMAT_V = 1;
const r2 = v => Math.round(v * 100) / 100, TAU = 6.283185307179586, D2R = Math.PI / 180, TAN60 = 1.7320508075688767;       // TAN60: the value Math.tan(60 degrees) gave here, as a constant (src/sim does no platform maths)
const LIMIT = { A: [8, 400], ops: 6000, props: 2000, marks: 2000, mesh: 20000 };

// ---------- the ops: every kind places.js builds, argument by argument ----------
// t: u | v (a position along u or v, inside the park), y (a height, -30 to 60), len (a length over 0), int, axis (0: along u, 1: along v), dir (-1 or 1), mat (a MAT number),
// pt ([u, y, v]), uv ([u, v]), cs ([cos, sin] of a lip angle), lobes, list, opts, flag (0/1 or true/false), type (a word of a set), id (a model id), rad (radians)
const A = (n, t, o) => Object.assign({ n, t }, o || {});
const RECT = [A('u0', 'u', { note: 'west edge' }), A('v0', 'v', { note: 'south edge' }), A('u1', 'u', { note: 'east edge' }), A('v1', 'v', { note: 'north edge' })];
const OPS = {
  flat: { args: [...RECT, A('y', 'y', { def: 0, note: 'deck height' }), A('mat', 'mat', { def: MAT.pave, opt: 1 })], note: 'a level floor or deck; later ops lie over earlier ones' },
  disc: { args: [A('cu', 'u'), A('cv', 'v'), A('r', 'len', { min: 0.5, max: 200 }), A('y', 'y', { def: 0 }), A('mat', 'mat', { def: MAT.pave, opt: 1 })], note: 'a round level floor' },
  stairs: { args: [...RECT, A('ax', 'axis'), A('dir', 'dir', { note: '+1 climbs toward +ax' }), A('y0', 'y'), A('y1', 'y'), A('n', 'int', { min: 1, max: 64, note: 'steps' })], note: 'a flight of steps (no rails; stairSet adds them)' },
  bank: { args: [...RECT, A('ax', 'axis'), A('dir', 'dir', { note: '+1 climbs toward +ax' }), A('y0', 'y', { note: 'foot' }), A('y1', 'y', { note: 'top' }), A('o', 'opts', { opt: 1, keys: { taper: 'len: rounds the two ends down to y0', add: 'flag: only ever raises the ground', mat: 'mat', ease: 'int 0-3: 1 rounds foot and crest, 2 the foot, 3 the crest' } })], note: 'a straight slope' },
  quarter: { args: [...RECT, A('ax', 'axis'), A('dir', 'dir', { note: '+1 rises toward +ax' }), A('y0', 'y', { note: 'floor at its foot' }), A('H', 'len', { min: 0, max: 12, note: 'lip height when o.R is not given (0 with o.R)' }), A('o', 'opts', { opt: 1, keys: { R: 'len: arc radius', lip: 'cs: [cos, sin] of the lip angle (62 degrees when not given; 70 or more is vert)', mat: 'mat', edge: 'len: stone side panels', arc: 'flag: ridden along its arc', ext: 'len: straight vertical wall over the arc' } })], note: 'a quarter pipe: one arc from its floor to its lip; vert or bank by its lip angle' },
  pool: { args: [A('C', 'lobes', { note: '[[cu, cv, r] or [cu, cv, r, hu, hv], ...] circles or rounded rectangles in a smooth union' }), A('y0', 'y', { note: 'lip height' }), A('ds', 'len', { min: 0.3, max: 12, note: 'depth at the shallow point' }), A('dd', 'len', { min: 0.3, max: 12, note: 'depth at the deep point' }), A('a', 'uv', { note: 'shallow point' }), A('b', 'uv', { note: 'deep point' }), A('k', 'len', { opt: 1, def: 3.5, min: 0.5, max: 12, note: 'blend between lobes' }), A('lip', 'cs', { opt: 1, note: '[cos, sin] of the wall at the coping, 62 degrees when not given' }), A('arc', 'flag', { opt: 1, def: 0 })], note: 'a bowl dug into the deck' },
  chan: { args: [A('ax', 'axis'), A('a0', 'len', { min: -400, max: 400, note: 'start along ax' }), A('a1', 'len', { min: -400, max: 400, note: 'end along ax' }), A('c', 'len', { min: -400, max: 400, note: 'middle across' }), A('B', 'len', { min: 1, max: 40, note: 'middle to each lip' }), A('wall', 'len', { min: 0, max: 6 }), A('D', 'len', { min: 0.3, max: 12, note: 'depth' }), A('F', 'list', { note: '[[a, floor height], ...] along ax' }), A('notch', 'opts', { opt: 1, keys: { s: 'dir: which wall', a0: 'len', a1: 'len' } })], note: 'a channel (an aqueduct) with two lips' },
  ledge: { args: [...RECT, A('y', 'y'), A('mat', 'mat', { def: MAT.ledge, opt: 1 })], note: 'a raised block (no grind line; ledgeLine adds one)' },
  wall: { args: [...RECT, A('y', 'y', { note: 'top' })], note: 'a wall to ride (solid to the sim; its look is a mesh entry { k: wall })' },
  ring: { args: [A('cu', 'u'), A('cv', 'v'), A('ri', 'len', { min: 0.1, max: 200 }), A('ro', 'len', { min: 0.2, max: 200 }), A('y', 'y'), A('box', 'list', { opt: 1, note: '[u0, v0, u1, v1] keeps only that part of the ring' })], note: 'a round raised rim' },
  drift: { args: [A('cu', 'u'), A('cv', 'v'), A('ru', 'len', { min: 0.5, max: 200 }), A('rv', 'len', { min: 0.5, max: 200 }), A('y0', 'y'), A('H', 'len', { min: 0.1, max: 30 })], note: 'a rounded sand hump (also a roller)' },
  mound: { args: [...RECT.map(a => Object.assign({}, a, { note: 'top ' + a.note })), A('y0', 'y'), A('H', 'len', { min: 0.1, max: 30 }), A('runs', 'list', { note: '[west, east, south, north] skirt runs in metres, 0 a sheer face' }), A('o', 'opts', { opt: 1, keys: { ease: 'int 0-3 as bank', mat: 'mat (skirts)', matTop: 'mat (top)' } })], note: 'a level top with a sloped skirt on each side: a start deck, a pyramid, a funbox' },
  kit: { args: [A('id', 'id', { note: 'a model that rides its own shape (parkModels kinds: shape)' }), A('u', 'u'), A('v', 'v'), A('kr', 'int', { min: 0, max: 3, def: 0, note: 'quarter turns counter-clockwise' }), A('y', 'y', { def: 0, opt: 1 }), A('s', 'len', { opt: 1, def: 1, min: 0.25, max: 4, note: 'look scale (it rides its shape at scale 1)' })], note: 'a model of the map ridden as its own height grid' },
  form: { args: [A('id', 'form', { note: 'a park prop ridden as its own ground (src/data/propForms.gen.js)' }), A('u', 'u'), A('v', 'v'), A('rot', 'len', { min: -720, max: 720, def: 0, note: 'degrees counter-clockwise, any angle' }), A('y', 'y', { def: 0 }), A('s', 'len', { opt: 1, def: 1, min: 0.25, max: 4, note: 'scale' })], note: 'a dune, ripples, a pool or a low slab: the card rides the top of the drawn model (the sim only; the prop draws itself)' },
  rail: { args: [A('a', 'pt'), A('b', 'pt'), A('type', 'type', { opt: 1, def: 'rail', of: ['rail', 'coping', 'ledge', 'park'] })], note: 'a grind line from [u, y, v] to [u, y, v] (no look; add a mesh entry)' },
  solid: { args: [A('u', 'u'), A('v', 'v'), A('y', 'y'), A('r', 'len', { min: 0.1, max: 20 }), A('h', 'len', { min: 0.1, max: 60 }), A('brk', 'int', { min: 0, max: 4, def: 0, opt: 1, note: '4: a park prop made breakable in the maker, smashed by the rider only' }), A('pts', 'int', { min: 0, max: 100000, def: 0, opt: 1, note: 'the Smash points a breakable prop scores' })], note: 'a round solid post (a trunk, a statue)' },
  stairSet: { args: [A('ax', 'axis'), A('dir', 'dir'), A('a0', 'len', { min: -400, max: 400 }), A('a1', 'len', { min: -400, max: 400 }), A('b0', 'len', { min: -400, max: 400 }), A('b1', 'len', { min: -400, max: 400 }), A('y0', 'y'), A('y1', 'y'), A('n', 'int', { min: 1, max: 64 }), A('rails', 'list', { opt: 1, note: 'across positions of handrails' }), A('cheeks', 'flag', { opt: 1, def: 0 })], note: 'stairs with handrails and cheek ledges' },
  ledgeLine: { args: [...RECT, A('y', 'y'), A('mat', 'mat', { def: MAT.ledge, opt: 1 })], note: 'a ledge with its grind line and gold edge down the long side' },
  planter: { args: [A('cu', 'u'), A('cv', 'v'), A('r', 'len', { min: 1.2, max: 12 }), A('y0', 'y', { def: 0 }), A('palm', 'len', { opt: 1, def: 0, min: 0, max: 3, note: 'palm scale, 0 none' })], note: 'a round planter, its rim a grind line' },
  ringRail: { args: [A('cu', 'u'), A('cv', 'v'), A('r', 'len', { min: 0.3, max: 200 }), A('y', 'y'), A('a0', 'rad'), A('a1', 'rad'), A('n', 'int', { min: 1, max: 256 })], note: 'a round run of coping' },
  railLine: { args: [...RECT.map((a, i) => Object.assign({}, a, { n: ['u0', 'v0', 'u1', 'v1'][i], note: i < 2 ? 'start' : 'end' })), A('y', 'y', { note: 'rail top' }), A('y0', 'y', { opt: 1, def: 0, note: 'floor under it' })], note: 'a standing rail on feet' },
  railArc: { args: [A('cu', 'u'), A('cv', 'v'), A('r', 'len', { min: 1, max: 200 }), A('y', 'y'), A('a0', 'rad'), A('a1', 'rad'), A('n', 'int', { min: 1, max: 256 }), A('y0', 'y', { opt: 1, def: 0 })], note: 'a curved standing rail' },
  sweep: { args: [A('pts', 'path', { note: 'the coping line: [[u, v], [u, v, h], [u, v, h, r] or { u, v, h, r }, ...], 2 to ' + 400 + ' points; h the lip height there (0.3 to 12, H when not given), r the corner radius there (0 to 200; raised to the run + 1 m where the floor is the inside of the bend, cut to half the shorter side)' }),
    A('closed', 'flag', { opt: 1, def: 0, note: 'a closed loop (ends within 2 m are welded into one point either way)' }), A('y0', 'y', { def: 0, note: 'floor at its foot' }), A('H', 'len', { min: 0.3, max: 12, note: 'lip height (a point\'s h overrides; heights between points run straight along the path)' }),
    A('R', 'len', { opt: 1, def: 0, min: 0, max: 60, note: 'arc radius; 0: from H and the lip angle. Given, the lip angle follows from H (H over R is cut to R: a 90 degree lip)' }), A('lip', 'cs', { opt: 1, note: '[cos, sin] of the lip angle when R is 0 (62 degrees when not given; 70 or more is vert)' }),
    A('deck', 'len', { opt: 1, def: 3, min: 0, max: 20, note: 'deck width behind the coping, at the lip height' }), A('side', 'type', { opt: 1, def: 'inner', of: ['inner', 'outer', 'left', 'right'], note: 'the side the wall faces: inner (the inside of a loop, or of an open path\'s bend), outer, or left / right of the path as drawn' }),
    A('o', 'opts', { opt: 1, keys: { profile: 'type: quarter (default) | kicker | bank | funbox | ledge | wall | stairs | rail: the piece laid along the path (below)', mat: 'mat (the wall, slope, block or steps)', matTop: 'mat (the deck)', arc: 'flag: ridden along its arc (default 1; quarter only)',
      dig: 'flag: a closed quarter (side inner) dug into the ground: its whole inside is its floor at y0 (y0 = -depth, H = depth), its deck the ground at the coping', wall: 'flag or len 1 to 60: an invisible wall over the coping (true: 30 m), to the sim only; a rider airing out is turned back in, the coping still grinds (quarter only)', r: 'len: corner radius where a point gives none',
      run: 'len 0.5 to 60: bank and funbox, the slope\'s run from crest to foot (default 2.2 H + 0.7 m, the game\'s own banks)', ease: 'int 0-3: bank and funbox, as a bank\'s (default 1: foot and crest rounded; 2 the foot only, a crisp crest to launch from; 0 straight)',
      wide: 'len: ledge (default 1 m), wall (1 m), stairs (6 m): the width, centred on the path', rise: 'len 0.1 to 0.6: stairs, the step height (default 0.3 m; the flight is cut into whole steps)', rails: 'list: stairs, handrails across the flight, metres from the path (default [0], one down the middle; [] none)',
      cope: 'flag: bank, kicker, funbox: a ledge grind line with its gold edge along the crest (a bank to ledge)' } })],
    note: 'a piece laid along a path (open, or a closed loop with no seam), one corner rule and one weld for all: quarter (the default) the same arc as a quarter at every point, one coping grind line along its whole lip; '
      + 'kicker: the arc to a 32 degree launch lip (the path), no deck behind it unless deck is given (R and lip as the quarter); bank: a slope up to its crest (the path) with a deck behind it; funbox: a closed outline, banks down its outside, a level deck inside (H; side is always outer); '
      + 'ledge: a block wide metres across, its grind line down the middle of its top; wall: a wall to ride (solid, wall rides on its faces); stairs: steps climbing along the path from the first point (h, else y0) to the last (h, else H), wide across, ridden as a ramp, with handrails (o.rails); '
      + 'rail: a standing grind rail H over y0 along the path. Heights: a point\'s h is the lip, crest or top there (straight between points); for stairs a point with no h lies on the climb between its neighbours' },
  roller: { args: [A('u', 'u', { note: 'start of the row (the foot of its first hump), middle across' }), A('v', 'v'), A('face', 'deg', { def: 0, note: 'the way the row runs, degrees counter-clockwise from +u' }), A('n', 'int', { min: 1, max: 40, note: 'humps' }),
    A('run', 'len', { min: 1, max: 40, note: 'each hump\'s length along the row' }), A('H', 'len', { min: 0.1, max: 8, note: 'hump height' }), A('gap', 'len', { opt: 1, def: 0, min: 0, max: 60, note: 'flat floor between humps' }), A('wide', 'len', { opt: 1, def: 8, min: 1, max: 80, note: 'width across' }),
    A('y0', 'y', { opt: 1, def: 0, note: 'floor' }), A('o', 'opts', { opt: 1, keys: { mat: 'mat (default stone)', taper: 'len: its sides rounded down over this many metres (default 2, at most half the width)' } })],
    note: 'a row of rounded humps to pump through: each one smooth wave, humps meeting with no seam; it only ever raises the ground' },
};
const UNIT = { u: 'm', v: 'm', y: 'm', len: 'm', rad: 'rad', pt: 'm', uv: 'm', lobes: 'm', path: 'm', deg: 'deg' };
export const NOT_YET = {};       // op kinds named but not built yet (none: the sweep and the roller came on 1 Dec)
export function parkOps() {
  return Object.keys(OPS).map(kind => ({ kind, note: OPS[kind].note, args: OPS[kind].args.map(a => { const o = { name: a.n, type: a.t, unit: UNIT[a.t] || '' }; if (a.t === 'y') { o.min = -30; o.max = 60; } if (a.min !== undefined) o.min = a.min; if (a.max !== undefined) o.max = a.max; if (a.t === 'u' || a.t === 'v') o.range = a.t === 'u' ? '-A..A' : '-B..B'; if (a.def !== undefined) o.def = a.def; if (a.opt) o.optional = true; if (a.of) o.of = a.of.slice(); if (a.keys) o.keys = Object.assign({}, a.keys); if (a.t === 'axis') o.of = [0, 1]; if (a.t === 'dir') o.of = [-1, 1]; if (a.t === 'mat') o.of = Object.assign({}, MAT); if (a.note) o.note = a.note; return o; }) }));
}

// ---------- marks: carried into the place; the ones that stand as a model are drawn as that model (MARK_MODEL: the kind's model when the mark names none) ----------
export const MARK_MODEL = { altar: m => 'pp-altar-' + (m.who === 'pell' ? 'pell' : 'brann'), chest: m => 'pp-chest-' + (m.size === 'lesser' ? 'lesser' : 'super'), 'chest-super': () => 'pp-chest-super', 'chest-lesser': () => 'pp-chest-lesser',
  checkpoint: () => 'pp-checkpoint', camp: () => 'pp-camp-fire', story: () => 'pp-story-tablet', duelmeet: () => 'pp-duelist-meet', bossarrive: () => 'pp-boss-arrival' };
export const markModel = m => (typeof m.model === 'string' && PARK_MODELS[m.model] ? m.model : MARK_MODEL[m.k] ? MARK_MODEL[m.k](m) : null);
export const MARK_KINDS = ['spawn', 'start', 'gate', 'vendor', 'trader', 'brazier', 'rival', 'ace', 'pack', 'shrine', 'wager', 'prize', 'reactor', 'zone', 'objective', 'chest', 'chest-super', 'chest-lesser', 'pickup', 'story', 'secretlore', 'duelmeet', 'den', 'rivalring', 'camp', 'portal',
  'bossarrive', 'enemyzone', 'checkpoint', 'trigger', 'boon', 'letter', 'altar', 'boss', 'elite', 'gap', 'secret'];

// ---------- models ----------
// a model only the level editor shows (its mark pins, pin-*, editorOnly): never drawn in a run and never listed in a player build
export const isEditorOnly = (id, M) => (typeof id === 'string' && /^pin-/.test(id)) || !!(M && M.editorOnly);
export function parkModels(o) {
  const player = o && o.player !== undefined ? !!o.player : PLAYER_BUILD;
  return Object.keys(PARK_MODELS).filter(id => !(player && isEditorOnly(id, PARK_MODELS[id]))).map(id => { const m = PARK_MODELS[id], o = { id, name: m.name, cat: m.cat, w: m.w, d: m.d, h: m.h, kinds: m.kinds.slice(), ride: m.ride ? JSON.parse(JSON.stringify(m.ride)) : null, art: m.art, breakable: !!m.breakable };
    if (m.danger) o.danger = m.danger; if (m.knock) o.knock = true; if (m.stack) o.stack = m.stack; if (isEditorOnly(id, m)) o.editorOnly = true; return o; });
}
export const modelOf = id => PARK_MODELS[id] || null;
export const RIDE_KINDS = ['top', 'top2', 'top3', 'box', 'ledge', 'ledge2', 'ledge3', 'wall', 'wall2', 'bank', 'roller', 'pool', 'rail', 'pyramid', 'steps', 'shape'];

// ---------- a prop's ride blocks as ops (model frame: x right, z front, metres from its foot centre) ----------
// a prop's scale: `scale`, or `s` as the level editor writes it (scale wins when both are given)
// (a model is drawn at the size it was made: every placeable is made at rider scale in its own file, 2 Dec 2026; nothing is scaled at load)
export const propScale = pr => { const v = pr.scale !== undefined && pr.scale !== null ? pr.scale : pr.s; return v > 0 ? +v : 1; };
const R4 = [[1, 0], [0, 1], [-1, 0], [0, -1]];
// { ops, mesh, style: [per op or null], warn: [] } for one prop: its ride blocks turned into ops, its look as a mesh entry
export function propOps(pr, M, mapId, pal) {
  // look: a shape look (a model id) draws and rides that model; a palette look and a tint are laid on the drawn model (src/view/looks.js)
  const LOOKS = propLooks(pal), LK = typeof pr.look === 'string' && pr.look && pr.look !== pr.id && pr.look !== 'base' ? pr.look : null, LM = LK && !LOOKS.includes(LK) ? PARK_MODELS[LK] || null : null, drawId = LM ? LK : pr.id;
  if (LM) M = LM;
  const colW = pr.col !== undefined ? pr.col : pr.tint, tintC = typeof colW === 'string' && colW ? propColC(colW, mapId, pal) : null, trimW = typeof pr.trim === 'string' && pr.trim && pr.trim !== 'off' ? pr.trim : null;       // (col: a palette col word; tint, the old key, is read for ever)
  const out = { ops: [], mesh: [], style: [], warn: [] }, s = propScale(pr), rot = +pr.rot || 0, q = Math.round(rot / 90), kr = ((q % 4) + 4) % 4, [kc, ks] = R4[kr], y = +pr.y || 0, offQ = Math.abs(rot - q * 90) > 0.5;
  const P = (x, z) => [r2(pr.u + (x * kc - z * ks) * s), r2(pr.v + (x * ks + z * kc) * s)];
  const rect = (x0, z0, x1, z1, minT) => { const a = P(x0, z0), b = P(x1, z1); let u0 = Math.min(a[0], b[0]), v0 = Math.min(a[1], b[1]), u1 = Math.max(a[0], b[0]), v1 = Math.max(a[1], b[1]);
    if (minT) { if (u1 - u0 < minT) { const c = (u0 + u1) / 2; u0 = r2(c - minT / 2); u1 = r2(c + minT / 2); } if (v1 - v0 < minT) { const c = (v0 + v1) / 2; v0 = r2(c - minT / 2); v1 = r2(c + minT / 2); } } return [u0, v0, u1, v1]; };
  const dirZ = d => { const du = -d * ks, dv = d * kc; return du !== 0 ? [0, du > 0 ? 1 : -1] : [1, dv > 0 ? 1 : -1]; };       // a direction along the model's z as [ax, dir] in the park
  const add = (op, st) => { if ((art || !M.danger) && op[0] !== 'pool' && op[0] !== 'rail' && op[0] !== 'ringRail') st = Object.assign({}, st || {}, { simOnly: true }); out.ops.push(op); out.style.push(st || null); };       // a prop with its own baked art: its ride blocks are ridden but never drawn (the model is what is seen, as the editor shows it)
  const num = a => Array.isArray(a) && a.every(x => typeof x === 'number' && Number.isFinite(x));
  const R = M.ride || {}, art = !!M.art, H = h => r2(y + h * s);
  const topH = R.top && num(R.top) ? Math.max(Math.abs(R.top[0]), Math.abs(R.top[2]), Math.abs(R.top[1]), Math.abs(R.top[3])) : 0.5;
  // the pyramid's four faces first and its steps, then blocks, banks over them, then grind lines
  // a breakable model the maker made breakable (pr.breaks { drop, score, regrow }: 'Ride through it to smash it in a run'): no ride blocks, one breakable post at its middle the rider smashes at speed
  const brk = !!(pr.breaks && typeof pr.breaks === 'object' && M.breakable && art); if (brk) add(['solid', r2(pr.u), r2(pr.v), y, r2(Math.max(0.4, Math.min(2.5, Math.max(M.w, M.d) * s * 0.4))), r2(Math.max(0.3, M.h * s)), 4, Math.max(0, Math.round(+pr.breaks.score || 250))]);
  // a form (a dune, ripples, a pool, a low slab): its own height grid is ridden at its turn and scale (src/data/propForms.gen.js); a rough ride block of its own gives way to it
  const formId = !brk && art && !M.danger ? (PROP_FORMS[drawId] ? drawId : M.lookOf && PROP_FORMS[M.lookOf] ? M.lookOf : null) : null;
  const order = brk || formId ? [] : Object.keys(R).sort((a, b) => (/^pyramid|^steps/.test(a) ? 0 : /^bank/.test(a) ? 2 : /^rail/.test(a) ? 3 : 1) - (/^pyramid|^steps/.test(b) ? 0 : /^bank/.test(b) ? 2 : /^rail/.test(b) ? 3 : 1));
  for (const k of order) { const b = R[k];
    if (/^note/.test(k)) continue;
    if (typeof b === 'string') { const m = /r(?:adius)?\s*([\d.]+)\s*m.*?height\s*([\d.]+)/i.exec(b); if (/^rail/.test(k) && m) { const c = P(0, 0); add(['ringRail', c[0], c[1], r2(+m[1] * s), H(+m[2]), 0, r2(TAU), 24]); continue; } out.warn.push('ride block ' + k + ' is described in words only ("' + b.slice(0, 60) + '"): not ridden yet'); continue; }
    if (/^(top\d*|box)$/.test(k) && num(b) && b.length >= 5) add(['ledge', ...rect(b[0], b[1], b[2], b[3], 1), H(b[4]), MAT.stone]);
    else if (/^ledge\d*$/.test(k) && num(b) && b.length >= 5) add(['ledgeLine', ...rect(b[0], b[1], b[2], b[3], 0.5), H(b[4]), MAT.ledge]);
    else if (/^wall\d*$/.test(k) && num(b) && b.length >= 5) { const r = rect(b[0], b[1], b[2], b[3], 1); add(['wall', ...r, H(b[4])]); if (!art) out.mesh.push({ k: 'wall', u0: r[0], v0: r[1], u1: r[2], v1: r[3], y0: y, y1: H(b[4]), face: 0 }); }
    else if (/^bank\d*$/.test(k) && Array.isArray(b)) { for (const e of (Array.isArray(b[0]) ? b : [b])) { if (!num(e) || e.length < 6) { out.warn.push('ride block ' + k + ' is not [x0, z0, x1, z1, h0, h1]: skipped'); continue; } const [ax, dir] = dirZ(e[3] >= e[1] ? 1 : -1); add(['bank', ...rect(e[0], e[1], e[2], e[3]), ax, dir, H(e[4]), H(e[5]), { mat: MAT.stone, ease: 2 }]); } }
    else if (/^roller\d*$/.test(k) && num(b) && b.length >= 5) { const c = P((b[0] + b[2]) / 2, (b[1] + b[3]) / 2), hu = Math.abs(b[2] - b[0]) / 2 * s, hv = Math.abs(b[3] - b[1]) / 2 * s, odd = kr & 1; add(['drift', c[0], c[1], r2(odd ? hv : hu), r2(odd ? hu : hv), y, r2(b[4] * s)], { mat: MAT.stone }); }
    else if (/^pool\d*$/.test(k) && num(b) && b.length >= 4) { const c = P(b[0], b[1]); add(['pool', [[c[0], c[1], r2(b[2] * s)]], y, r2(b[3] * s), r2(b[3] * s), [c[0], c[1]], [r2(c[0] + 0.1), c[1]]]); }
    else if (/^rail\d*$/.test(k) && Array.isArray(b) && b.length >= 2 && b.every(p => num(p) && p.length >= 3)) { for (let i = 0; i + 1 < b.length; i++) { const a = P(b[i][0], b[i][2]), c = P(b[i + 1][0], b[i + 1][2]), A3 = [a[0], H(b[i][1]), a[1]], C3 = [c[0], H(b[i + 1][1]), c[1]]; add(['rail', A3, C3, 'rail']); if (!art) out.mesh.push({ k: 'edge', a: A3, b: C3 }); } }
    else if (k === 'pyramid' && num(b) && b.length >= 2) { const half = b[0] * s, t = Math.min(topH * s, half - 0.5), run = r2(half - t), c = P(0, 0); add(['mound', r2(c[0] - t), r2(c[1] - t), r2(c[0] + t), r2(c[1] + t), y, r2(b[1] * s), [run, run, run, run], { ease: 2, mat: MAT.stone, matTop: MAT.stone }]); }
    else if (k === 'steps' && Array.isArray(b)) { for (const e of b.slice().sort((p, q2) => (p[1] || 0) - (q2[1] || 0))) { if (!num(e) || e.length < 2 || !(e[0] > 0)) { out.warn.push('ride block steps [' + e + '] has no square half size (a curved tier?): not ridden yet'); continue; } add(['ledge', ...rect(-e[0], -e[0], e[0], e[0]), H(e[1]), MAT.stone]); } }
    else out.warn.push('ride block ' + k + ' is not a kind the park loader knows: not ridden');
  }
  const ridden = out.ops.length > 0 && !brk, kits = !brk && !ridden && M.shape && MAP_SHAPES.desert[pr.id];
  if (formId) add(s !== 1 ? ['form', formId, r2(pr.u), r2(pr.v), r2(rot), y, s] : ['form', formId, r2(pr.u), r2(pr.v), r2(rot), y]);
  if (offQ && (ridden || kits || M.danger)) out.warn.push('turned ' + rot + ' degrees: its ride blocks and look stand at the nearest quarter turn (' + q * 90 + ')');       // (scenery with nothing to ride stands at its own angle)
  if (kits) { if (s !== 1) out.warn.push('rides its own shape at scale 1 (scale ' + s + ' is for the look only)'); add(s !== 1 ? ['kit', pr.id, r2(pr.u), r2(pr.v), kr, y, s] : ['kit', pr.id, r2(pr.u), r2(pr.v), kr, y]); }       // (the kit op draws its own look, at s)
  else { const me = { k: 'kit', id: drawId, u: r2(pr.u), v: r2(pr.v), kr, y, s }; if (offQ && !ridden && !M.danger) me.rot = r2(rot); if (LK && !LM && LOOKS.includes(LK)) me.look = LK; if (tintC) me.col = colW; if (trimW && styleKeys(mapId, pal).trim.includes(trimW)) me.trim = trimW; if (!art && !M.danger) { me.missing = { w: M.w, d: M.d, h: M.h }; out.missing = drawId; } out.mesh.push(me); }
  if (LK && !LM && !LOOKS.includes(LK)) out.warn.push('look "' + LK + '" is neither a look (' + LOOKS.join(', ') + ') nor a model: the base model is shown');
  else if (LK && kits) out.warn.push('look "' + LK + '": a model that rides its own shape is drawn as made');
  if (tintC === undefined) out.warn.push('col "' + colW + '" is not a col (' + styleKeys(mapId, pal).col.join(', ') + '): drawn without it');
  else if (tintC && kits) out.warn.push('col "' + colW + '": a model that rides its own shape is drawn without it');
  if (typeof pr.trim === 'string' && pr.trim && pr.trim !== 'off' && !styleKeys(mapId, pal).trim.includes(pr.trim)) out.warn.push('trim "' + pr.trim + '" is not a trim (' + styleKeys(mapId, pal).trim.join(', ') + '): drawn without it');
  if (M.danger) { const r = rect(-M.w / 2, -M.d / 2, M.w / 2, M.d / 2); add(['ledge', ...r, r2(y + 0.02), MAT.sand], { surf: M.danger }); out.danger = { id: pr.id, danger: M.danger, u: r2(pr.u), v: r2(pr.v), u0: r[0], v0: r[1], u1: r[2], v1: r[3], y: r2(y + 0.02), art: art }; }       // a danger tile: its look only (the hazard comes later); with no baked art its surface is drawn in its liquid's look (src/gen/world/liquids.js)
  else if (!brk && !formId && !ridden && !kits && art && PROP_BODIES[drawId] && !bodyless(drawId, M)) { const ra = offQ ? rot * Math.PI / 180 : 0, bc = offQ ? dcos(ra) : kc, bs = offQ ? dsin(ra) : ks;       /* its own shape as round posts (src/data/propBodies.gen.js), turned as the model is drawn: what is seen is hit, an arch keeps its opening, a wall is solid end to end */
    for (const b of PROP_BODIES[drawId]) add(['solid', r2(pr.u + (b[0] * bc - b[1] * bs) * s), r2(pr.v + (b[0] * bs + b[1] * bc) * s), y, r2(Math.min(20, Math.max(0.1, b[2] * s))), r2(Math.min(60, Math.max(0.1, b[3] * s)))]); }
  else if (!brk && !formId && !ridden && !kits && art && !PROP_BODIES[drawId] && !bodyless(drawId, M) && M.h * s >= 2.2 && !/arch/.test(pr.id)) add(['solid', r2(pr.u), r2(pr.v), y, r2(Math.max(0.3, Math.min(2.5, Math.min(M.w, M.d) * s * 0.3))), r2(M.h * s)]);       // a tall model with no ride blocks: a round solid at its middle, so what is seen is hit
  if (!art && M.danger) out.warn.push('has no art baked into the game yet: its tile is drawn in the ' + M.danger + ' look');       // (a model with no file at all: out.missing, a model-missing fault and a red marker)
  return out;
}

// ---------- checks ----------
const isNum = v => typeof v === 'number' && Number.isFinite(v);
function argFault(a, v, rec, push) {
  const bad = t => push('op-arg', a.n + ' ' + t), A0 = rec.A, B0 = rec.B;
  if (v === undefined || v === null) { if (!a.opt) bad('is missing'); return; }
  switch (a.t) {
    case 'u': case 'v': { if (!isNum(v)) return bad(Number.isNaN(v) ? 'is NaN' : 'is not a number'); const L = a.t === 'u' ? A0 : B0; if (Math.abs(v) > L + 0.01) push('outside', a.n + ' ' + v + ' is outside the park (' + (a.t === 'u' ? 'A' : 'B') + ' ' + L + ')'); return; }
    case 'y': if (!isNum(v)) return bad(Number.isNaN(v) ? 'is NaN' : 'is not a number'); if (v < -30 || v > 60) bad(v + ' is out of range (-30 to 60)'); return;
    case 'len': case 'rad': if (!isNum(v)) return bad(Number.isNaN(v) ? 'is NaN' : 'is not a number'); if (a.min !== undefined && v < a.min - 1e-9) bad(v + ' is under ' + a.min); if (a.max !== undefined && v > a.max + 1e-9) bad(v + ' is over ' + a.max); return;
    case 'int': if (!Number.isInteger(v)) return bad('is not a whole number'); if (a.min !== undefined && v < a.min) bad(v + ' is under ' + a.min); if (a.max !== undefined && v > a.max) bad(v + ' is over ' + a.max); return;
    case 'axis': if (v !== 0 && v !== 1) bad('is ' + v + ', not 0 or 1'); return;
    case 'dir': if (v !== 1 && v !== -1) bad('is ' + v + ', not -1 or 1'); return;
    case 'mat': if (!Object.values(MAT).includes(v)) bad('is ' + JSON.stringify(v) + ', not a MAT number'); return;
    case 'flag': if (!(v === 0 || v === 1 || v === true || v === false)) bad('is not 0, 1, true or false'); return;
    case 'type': if (!a.of.includes(v)) bad('is "' + v + '", not one of ' + a.of.join(', ')); return;
    case 'id': if (typeof v !== 'string' || !MAP_SHAPES.desert[v]) bad('"' + v + '" is not a model that rides its own shape'); return;
    case 'form': if (typeof v !== 'string' || !PROP_FORMS[v]) bad('"' + v + '" is not a model ridden as its own ground'); return;
    case 'pt': if (!Array.isArray(v) || v.length !== 3 || !v.every(isNum)) return bad('is not [u, y, v]'); if (Math.abs(v[0]) > A0 + 0.01 || Math.abs(v[2]) > B0 + 0.01) push('outside', a.n + ' [' + v + '] is outside the park'); return;
    case 'uv': if (!Array.isArray(v) || v.length !== 2 || !v.every(isNum)) bad('is not [u, v]'); return;
    case 'cs': if (!Array.isArray(v) || v.length !== 2 || !v.every(isNum) || Math.abs(v[0] * v[0] + v[1] * v[1] - 1) > 0.02 || v[1] <= 0) bad('is not [cos, sin] of an angle from 0 to 180 degrees'); return;
    case 'lobes': if (!Array.isArray(v) || !v.length || !v.every(c => Array.isArray(c) && (c.length === 3 || c.length === 5) && c.every(isNum) && c[2] > 0)) bad('is not [[cu, cv, r] or [cu, cv, r, hu, hv], ...]'); return;
    case 'list': if (!Array.isArray(v) || !v.every(x => isNum(x) || (Array.isArray(x) && x.every(isNum)))) bad('is not a list of numbers'); return;
    case 'deg': if (!isNum(v)) bad(Number.isNaN(v) ? 'is NaN' : 'is not a number'); return;
    case 'path': { if (!Array.isArray(v) || v.length < 2 || v.length > 400) return bad('is not a list of 2 to 400 points'); let out = 0;
      for (let i = 0; i < v.length; i++) { const q = v[i], P = Array.isArray(q) ? q : q && typeof q === 'object' ? [q.u, q.v, q.h, q.r] : null; if (!P || P.length < 2 || P.length > 4 || !isNum(P[0]) || !isNum(P[1])) return bad('point ' + i + ' is not [u, v], [u, v, h], [u, v, h, r] or { u, v, h, r }');
        if (P[2] !== undefined && P[2] !== null && (!isNum(P[2]) || P[2] < 0.3 || P[2] > 12)) return bad('point ' + i + ': h ' + P[2] + ' is not a height from 0.3 to 12');
        if (P[3] !== undefined && P[3] !== null && (!isNum(P[3]) || P[3] < 0 || P[3] > 200)) return bad('point ' + i + ': r ' + P[3] + ' is not a radius from 0 to 200');
        if (!out && (Math.abs(P[0]) > A0 + 0.01 || Math.abs(P[1]) > B0 + 0.01)) { out = 1; push('outside', a.n + ' point ' + i + ' [' + P[0] + ', ' + P[1] + '] is outside the park'); } } return; }
    case 'opts': if (typeof v !== 'object' || Array.isArray(v)) bad('is not an object'); else for (const [k, x] of Object.entries(v)) if (typeof x === 'number' && !Number.isFinite(x)) bad('.' + k + ' is NaN'); return;
  }
}
// the parts the sim cannot ride where they cross (a transition through another, a wall or a model in one): [a kind, b kind]
// (stairs, a model or an island's quarters built into a bowl or a channel are designed that way and ride: not listed)
const T = PART_T, CROSS = [[T.quarter, T.quarter], [T.quarter, T.stairs], [T.quarter, T.chan], [T.wall, T.quarter], [T.wall, T.pool], [T.wall, T.chan], [T.kit, T.quarter], [T.sweep, T.sweep], [T.sweep, T.quarter], [T.sweep, T.stairs], [T.sweep, T.chan], [T.wall, T.sweep], [T.kit, T.sweep]];
const T_NAME = Object.fromEntries(Object.entries(PART_T).map(([k, v]) => [v, k]));
const claims = (p, u, v) => u > p.u0 + 0.05 && u < p.u1 - 0.05 && v > p.v0 + 0.05 && v < p.v1 - 0.05 && (p.t !== T.pool || poolDepthAt(p, u, v) > 0.05) && (p.t !== T.sweep || sweepBandAt(p, u, v)) && (p.t !== T.kit || !p.s || kitTopAt(p, u, v) > p.y);       // (a sweep claims its wall, not the floor its loop rings; a form, only where it stands over the ground)
function overlaps(P, push) {
  const parts = P.parts, n = parts.length, seen = new Set();
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const a = parts[i], b = parts[j]; if (a.op === b.op && a.op !== undefined) continue;
    if (!CROSS.some(([x, y]) => (a.t === x && b.t === y) || (a.t === y && b.t === x))) continue;
    const u0 = Math.max(a.u0, b.u0), u1 = Math.min(a.u1, b.u1), v0 = Math.max(a.v0, b.v0), v1 = Math.min(a.v1, b.v1); if (u1 - u0 < 0.3 || v1 - v0 < 0.3) continue;
    let hit = 0, hu = 0, hv = 0; for (let u = u0 + 0.25; u < u1; u += 0.5) for (let v = v0 + 0.25; v < v1; v += 0.5) if (claims(a, u, v) && claims(b, u, v)) { hit++; hu += u; hv += v; }
    if (hit * 0.25 < 1) continue; const key = a.op + ':' + b.op; if (seen.has(key)) continue; seen.add(key);
    push('overlap', T_NAME[a.t] + ' (op ' + a.op + ') and ' + T_NAME[b.t] + ' (op ' + b.op + ') cross over ' + r2(hit * 0.25) + ' m2: the card cannot ride a transition through another piece', { op: b.op, ops: [a.op, b.op], at: [r2(hu / hit), r2(hv / hit)] });
  }
}

// ---------- mesh: the look-only entries src/view/placeView.js draws, each kind with the fields it reads ----------
// pos: positions in the park ('u' along u, 'v' along v, 'y' a height, 'a' along the entry's own axis ax), each a number; pts: [u, y, v] points; opt: numbers it may have
const MESH = {
  wall: { pos: { u0: 'u', v0: 'v', u1: 'u', v1: 'v', y0: 'y', y1: 'y' }, opt: ['face'] }, col: { pos: { u: 'u', v: 'v', y: 'y', h: 'h' } }, lintel: { pos: { u0: 'u', u1: 'u', v: 'v', y: 'y' } },
  drum: { pos: { u: 'u', v: 'v', y: 'y' } }, urn: { pos: { u: 'u', v: 'v', y: 'y' } }, edge: { pts: ['a', 'b'] }, cope: { pts: ['a', 'b'] }, hand: { pts: ['a', 'b'], foot: 1 },
  palm: { pos: { u: 'u', v: 'v', y: 'y' }, opt: ['s'] }, statue: { pos: { u: 'u', v: 'v', y: 'y' }, opt: ['face'] }, water: { pos: { u0: 'u', v0: 'v', u1: 'u', v1: 'v', y: 'y' } },
  pier: { pos: { u: 'u', v: 'v', y: 'y', h: 'h' } }, obelisk: { pos: { u: 'u', v: 'v', y: 'y', h: 'h' } }, brazier: { pos: { u: 'u', v: 'v', y: 'y' } },
  aqueduct: { pos: { a0: 'a', a1: 'a', c: 'c', B: 'len', wall: 'len', D: 'len' }, F: 1, opt: ['ax'] }, kit: { pos: { u: 'u', v: 'v' }, id: 1, opt: ['y', 'kr', 's', 'rot'], look: 1 },
};
export const MESH_KINDS = Object.keys(MESH);
// the faults of one mesh entry (push(code, text, level)); a fixed copy of it when it can be drawn, else null
function meshFault(m, i, A0, B0, push, looks) {
  const bad = t => { push('mesh', 'mesh ' + i + (m && typeof m.k === 'string' ? ' ' + m.k : '') + ': ' + t, 'error'); return null; };
  if (!m || typeof m !== 'object' || Array.isArray(m)) return bad('is not an object { k, ... }');
  if (typeof m.k !== 'string') return bad('has no kind k');
  const S = MESH[m.k]; if (!S) { push('mesh', 'mesh ' + i + ': unknown look kind "' + m.k + '", not drawn (' + MESH_KINDS.join(', ') + ')', 'warn'); return null; }
  const L = { u: A0 + 1, v: B0 + 1, a: 400, c: 400 }, out = Object.assign({}, m);
  for (const [f, t] of Object.entries(S.pos || {})) { const x = m[f]; if (!isNum(x)) return bad(f + ' is ' + (x === undefined ? 'missing' : 'not a number'));
    if (L[t] !== undefined && Math.abs(x) > L[t]) return bad(f + ' ' + x + ' is outside the park'); if ((t === 'y' || t === 'h') && Math.abs(x) > 200) return bad(f + ' ' + x + ' is out of range (-200 to 200)'); if (t === 'len' && (x < 0 || x > 400)) return bad(f + ' ' + x + ' is out of range (0 to 400)'); }
  for (const f of S.pts || []) { const p = m[f]; if (!Array.isArray(p) || p.length !== 3 || !p.every(isNum)) return bad(f + ' is not [u, y, v]'); if (Math.abs(p[0]) > L.u || Math.abs(p[2]) > L.v) return bad(f + ' [' + p + '] is outside the park'); }
  if (S.foot && !(Array.isArray(m.foot) && m.foot.length === 2 && m.foot.every(isNum))) return bad('foot is not [y0, y1]');
  if (S.F && !(Array.isArray(m.F) && m.F.length && m.F.every(q => Array.isArray(q) && q.length >= 2 && isNum(q[0]) && isNum(q[1])))) return bad('F is not [[a, floor height], ...]');
  if (S.id && (typeof m.id !== 'string' || !m.id)) return bad('id is not a model id');
  for (const f of S.opt || []) if (m[f] !== undefined && m[f] !== null && !isNum(m[f])) return bad(f + ' is not a number');
  if (S.look && m.look !== undefined && m.look !== null && !looks.includes(m.look)) return bad('look "' + m.look + '" is not a look (' + looks.join(', ') + ')');
  if (m.k === 'kit' && !isNum(m.y)) out.y = 0;
  return out;
}

// ---------- the ground grid: { step, nu, nv, h } from the park's south-west corner (-A, -B), h row-major (h[j * nu + i] at (-A + i * step, -B + j * step)), metres over the park ground ----------
// the level editor's terrain brush makes this grid (step 4 over a park whose half extent is over 160 m, else 2; nu = round(2A / step) + 1); the game lays it as the park's floor under every op
export const groundStep = (A, B) => (Math.max(A, B) > 160 ? 4 : 2);
function groundFault(G, rec, err, warn) {
  if (!G || typeof G !== 'object' || Array.isArray(G)) { err('ground', 'ground is not { step, nu, nv, h }'); return null; }
  if (!isNum(G.step) || G.step < 0.5 || G.step > 64) { err('ground', 'ground.step ' + G.step + ' is not a length from 0.5 to 64 m'); return null; }
  if (!Number.isInteger(G.nu) || !Number.isInteger(G.nv) || G.nu < 2 || G.nv < 2 || G.nu * G.nv > 400000) { err('ground', 'ground.nu and nv are not whole numbers from 2 up (at most 400000 points)'); return null; }
  if (!Array.isArray(G.h) || G.h.length !== G.nu * G.nv) { err('ground', 'ground.h has ' + (Array.isArray(G.h) ? G.h.length : 'no') + ' heights, not nu x nv = ' + G.nu * G.nv); return null; }
  for (let k = 0; k < G.h.length; k++) { const x = G.h[k]; if (!isNum(x) || x < -60 || x > 150) { err('ground', 'ground.h[' + k + '] is ' + (isNum(x) ? x + ', out of range (-60 to 150)' : 'not a number') + ' (heights are over the park ground, not world heights)', { at: [r2(-rec.A + (k % G.nu) * G.step), r2(-rec.B + Math.floor(k / G.nu) * G.step)] }); return null; } }
  if ((isNum(G.u0) && Math.abs(G.u0 + rec.A) > 0.01) || (isNum(G.v0) && Math.abs(G.v0 + rec.B) > 0.01)) warn('ground', 'ground.u0, v0 [' + G.u0 + ', ' + G.v0 + '] are not the park corner [' + -rec.A + ', ' + -rec.B + ']: the grid is read from the corner, as the editor reads it');
  const st = groundStep(rec.A, rec.B), nu = Math.round(2 * rec.A / st) + 1, nv = Math.round(2 * rec.B / st) + 1;
  if (G.step !== st || G.nu !== nu || G.nv !== nv) warn('ground', 'ground is ' + G.nu + ' x ' + G.nv + ' at step ' + G.step + ' m; the level editor\'s grid for this park is ' + nu + ' x ' + nv + ' at step ' + st + ' m, and its brush starts a new flat grid over any other');
  if ((G.nu - 1) * G.step > 2 * rec.A + 0.01 || (G.nv - 1) * G.step > 2 * rec.B + 0.01) warn('ground', 'ground reaches past the park\'s north or east edge: cut there');
  let worst = 0, at = null; const lim = G.step * TAN60;
  for (let j = 0; j < G.nv; j++) for (let i = 0; i < G.nu; i++) { const c = j * G.nu + i, h = G.h[c]; for (const n of [i + 1 < G.nu ? c + 1 : -1, j + 1 < G.nv ? c + G.nu : -1]) if (n >= 0) { const d = Math.abs(G.h[n] - h); if (d > worst) { worst = d; at = [r2(-rec.A + i * G.step), r2(-rec.B + j * G.step)]; } } }
  if (worst > lim) warn('ground-steep', 'the ground rises ' + r2(worst) + ' m over one ' + G.step + ' m cell (steeper than 60 degrees): a wall of sand the card cannot ride', { at });
  return { step: G.step, nu: G.nu, nv: G.nv, h: G.h.slice() };
}

// ---------- moving an op or a mesh entry (an area laying its places into its own frame): shifted by du, dv and raised by dy, never turned ----------
export function moveOp(op, du, dv, dy) {
  const k = op[0], S = OPS[k]; if (!S) return null; const a = JSON.parse(JSON.stringify(op.slice(1)));
  S.args.forEach((d, j) => { const x = a[j];
    if (x === undefined || x === null) { if (d.t === 'y' && dy && j === a.length) a[j] = r2((d.def || 0) + dy); return; }       // a height left out (its default) still moves up with the place
    if (d.t === 'u') a[j] = r2(x + du); else if (d.t === 'v') a[j] = r2(x + dv); else if (d.t === 'y') a[j] = r2(x + dy);
    else if (d.t === 'pt') a[j] = [r2(x[0] + du), r2(x[1] + dy), r2(x[2] + dv)]; else if (d.t === 'uv') a[j] = [r2(x[0] + du), r2(x[1] + dv)];
    else if (d.t === 'lobes') a[j] = x.map(c => [r2(c[0] + du), r2(c[1] + dv), ...c.slice(2)]);
    else if (d.t === 'path') a[j] = x.map(c => (Array.isArray(c) ? [r2(c[0] + du), r2(c[1] + dv), ...c.slice(2)] : Object.assign({}, c, { u: r2(c.u + du), v: r2(c.v + dv) }))); });       // (a sweep point's h is a height over its own floor: it does not move up)
  const al = ax => (ax === 0 ? du : dv), ac = ax => (ax === 0 ? dv : du);
  if (k === 'chan') { const ax = a[0]; a[1] = r2(a[1] + al(ax)); a[2] = r2(a[2] + al(ax)); a[3] = r2(a[3] + ac(ax)); if (Array.isArray(a[7])) a[7] = a[7].map(q => [r2(q[0] + al(ax)), r2(q[1] + dy)]); if (a[8] && typeof a[8] === 'object') { if (isNum(a[8].a0)) a[8].a0 = r2(a[8].a0 + al(ax)); if (isNum(a[8].a1)) a[8].a1 = r2(a[8].a1 + al(ax)); } }
  if (k === 'stairSet') { const ax = a[0]; a[2] = r2(a[2] + al(ax)); a[3] = r2(a[3] + al(ax)); a[4] = r2(a[4] + ac(ax)); a[5] = r2(a[5] + ac(ax)); if (Array.isArray(a[9])) a[9] = a[9].map(b => r2(b + ac(ax))); }
  if (k === 'ring' && Array.isArray(a[5]) && a[5].length === 4) a[5] = [r2(a[5][0] + du), r2(a[5][1] + dv), r2(a[5][2] + du), r2(a[5][3] + dv)];
  return [k, ...a];
}
const MOVE_F = { u: 'u', u0: 'u', u1: 'u', v: 'v', v0: 'v', v1: 'v', y: 'y', y0: 'y', y1: 'y' };
export function moveMesh(m, du, dv, dy) {
  const o = JSON.parse(JSON.stringify(m)), D = { u: du, v: dv, y: dy };
  if (o.k === 'aqueduct') { const ax = o.ax || 0, al = ax === 0 ? du : dv, ac = ax === 0 ? dv : du; for (const f of ['a0', 'a1']) if (isNum(o[f])) o[f] = r2(o[f] + al); if (isNum(o.c)) o.c = r2(o.c + ac); if (Array.isArray(o.F)) o.F = o.F.map(q => [r2(q[0] + al), r2(q[1] + dy)]); return o; }
  for (const [f, t] of Object.entries(MOVE_F)) if (isNum(o[f])) o[f] = r2(o[f] + D[t]);
  for (const f of ['a', 'b']) if (Array.isArray(o[f]) && o[f].length === 3) o[f] = [r2(o[f][0] + du), r2(o[f][1] + dy), r2(o[f][2] + dv)];
  if (Array.isArray(o.foot)) o.foot = o.foot.map(y => r2(y + dy));
  return o;
}

// ---------- gates and starts: where the rider is dropped must be clear ----------
const IN = { '-u': [1, 0], '+u': [-1, 0], '-v': [0, 1], '+v': [0, -1] };
// what stands at (u, v) that the rider cannot be put in or ride into from y0: a wall, a raised block more than 1 m over y0, or a round post
function blockAt(P, u, v, y0) {
  if (Math.abs(u) > P.A || Math.abs(v) > P.B) return null;
  for (const q of P.solids || []) if (Math.sqrt((u - q.u) * (u - q.u) + (v - q.v) * (v - q.v)) < q.r + 0.3 && q.y + q.h > y0 + 1) return 'a post';
  const e = evalLocal(P, u, v, MODE_SIM), p = e.part; if (!p) return null;
  if (p.t === T.wall) return 'a wall'; if (p.t === T.sweep && e.fence) return 'a sweep\'s invisible wall'; if (p.t === T.sweep && p.sw.pro === 'wall' && e.h > y0 + 1) return 'a path wall'; if ((p.t === T.ledge || p.t === T.ring || p.t === T.kit) && e.h > y0 + 1) return 'a ' + T_NAME[p.t] + ' ' + r2(e.h - y0) + ' m high';
  return null;
}
function dropChecks(P, spec, err, warn) {
  const A0 = spec.A, B0 = spec.B, st = (spec.marks || []).filter(m => m && (m.k === 'start' || m.k === 'spawn') && isNum(m.u) && isNum(m.v));
  for (const m of st) warn('start', 'mark ' + spec.marks.indexOf(m) + ' ' + m.k + ': maps carry no start point; a run always drops at the centre of the middle square (the starting zone). The mark is kept only for riding this park alone in the editor');
  (spec.gates || []).forEach((g, i) => {
    const n = IN[g.side], edge = { '-u': Math.abs(g.u + A0), '+u': Math.abs(g.u - A0), '-v': Math.abs(g.v + B0), '+v': Math.abs(g.v - B0) }[g.side];
    if (edge > 1.5) warn('gate-side', 'gate ' + i + ' says side ' + g.side + ' but stands at [' + g.u + ', ' + g.v + '], ' + r2(edge) + ' m off that edge: the rider is dropped 4 m from it facing ' + { '-u': 'east', '+u': 'west', '-v': 'north', '+v': 'south' }[g.side], { gate: i, at: [g.u, g.v] });
    const cu = Math.max(-A0, Math.min(A0, g.u + n[0] * 0.5)), cv = Math.max(-B0, Math.min(B0, g.v + n[1] * 0.5)), y0 = evalLocal(P, cu, cv, MODE_SIM).h;
    const du = g.u + n[0] * 4, dv = g.v + n[1] * 4, b = blockAt(P, du, dv, y0);
    if (b) { (i === 0 && !st.length ? err : warn)('gate-blocked', 'gate ' + i + ': its drop point [' + r2(du) + ', ' + r2(dv) + '] (4 m in) is inside ' + b, { gate: i, at: [r2(du), r2(dv)] }); return; }
    const hw = Math.min(4, (g.w || 16) / 2); let hit = null;
    for (let d = 0.5; d <= 8 && !hit; d += 0.5) for (let c = -hw; c <= hw && !hit; c += 1) { const u = g.u + n[0] * d + n[1] * c, v = g.v + n[1] * d + n[0] * c, x = blockAt(P, u, v, y0); if (x) hit = { x, at: [r2(u), r2(v)] }; }
    if (hit) warn('gate-blocked', 'gate ' + i + ' is blocked by ' + hit.x + ' within 8 m of its mouth', { gate: i, at: hit.at });
  });
  for (const m of st) { const i = spec.marks.indexOf(m), y0 = isNum(m.y) ? m.y : 0, b = blockAt(P, m.u, m.v, y0); if (b) err('start-blocked', 'mark ' + i + ' ' + m.k + ' at [' + m.u + ', ' + m.v + '] stands inside ' + b + ': the rider cannot start there', { mark: i, at: [m.u, m.v] }); }
}

// the palette a record is built and drawn in (see buildPark): { compiled palette with the record's look laid over it }
function pickPalette(rec, mapId, warn) {
  let base = null;
  if (rec.paletteData !== undefined && rec.paletteData !== null) { const c = compilePalette(rec.paletteData); if (c.ok) base = c.pal; else warn('palette', 'paletteData is not a valid palette (' + c.faults.slice(0, 3).join('; ') + (c.faults.length > 3 ? '; ...' : '') + '): the built-in palette is used'); }
  if (!base && typeof rec.palette === 'string' && rec.palette) { base = paletteById(rec.palette); if (!base) warn('palette', 'palette "' + rec.palette + '" is not a built-in palette: the map\'s own is used'); }
  else if (!base && rec.palette !== undefined && rec.palette !== null && typeof rec.palette !== 'string') warn('palette', 'palette is not a palette id: the map\'s own is used');
  if (!base) base = defaultPaletteFor(mapId);
  if (rec.look !== undefined && rec.look !== null && rec.look !== '' && rec.look !== 'base') { if (typeof rec.look === 'string' && base.looks[rec.look]) base = applyLook(base, rec.look); else warn('palette', 'look "' + rec.look + '" is not a look of the palette (' + Object.keys(base.looks).join(', ') + '): none laid over it'); }
  return base;
}
// The record as the game builds it, and every fault. opts: { mapId } (the palette's map; default the record's map, else the desert). Never throws.
export function buildPark(rec, opts) {
  const faults = [], F = (level, code, text, extra) => { faults.push(Object.assign({ level, code, text }, extra || {})); };
  const err = (c, t, x) => F('error', c, t, x), warn = (c, t, x) => F('warn', c, t, x);
  if (!rec || typeof rec !== 'object' || Array.isArray(rec)) { err('record', 'the park is not an object'); return { ok: false, faults, spec: null }; }
  for (const k of ['A', 'B']) { const v = rec[k]; if (!isNum(v)) err('record', k + ' (half extent, metres) is ' + (Number.isNaN(v) ? 'NaN' : v === undefined ? 'missing' : 'not a number')); else if (v < LIMIT.A[0] || v > LIMIT.A[1]) err('record', k + ' ' + v + ' is outside ' + LIMIT.A[0] + ' to ' + LIMIT.A[1] + ' m'); }
  if (!Array.isArray(rec.ops)) err('record', 'ops is not a list'); else if (rec.ops.length > LIMIT.ops) err('record', rec.ops.length + ' ops, over ' + LIMIT.ops);
  for (const k of ['mesh', 'gates', 'lines', 'props', 'marks', 'liquids', 'places']) if (rec[k] !== undefined && rec[k] !== null && !Array.isArray(rec[k])) err('record', k + ' is not a list');
  if (Array.isArray(rec.mesh) && rec.mesh.length > LIMIT.mesh) err('record', rec.mesh.length + ' mesh entries, over ' + LIMIT.mesh);
  if (rec.id !== undefined && typeof rec.id !== 'string') warn('record', 'id is not a word');
  if (faults.some(f => f.level === 'error')) return { ok: false, faults, spec: null };
  const mapId = (opts && opts.mapId) || (rec.map && rec.map !== 'test' ? rec.map : 'desert'), RB = { A: rec.A, B: rec.B };
  // the palette: the record's own data for this load (rec.paletteData: never saved), else the built-in one it names (rec.palette), else the map's; rec.look lays a look over the whole of it
  const PAL = pickPalette(rec, mapId, warn);
  const wordsOf = m => { if (m && typeof m === 'object' && (typeof m.mat === 'string' || m.col !== undefined || m.trim !== undefined)) { const R = resolveStyle({ mat: m.mat, col: m.col, trim: m.trim }, mapId, PAL); for (const w of R.warn) warn('style', 'mesh ' + m.k + ': ' + w); delete m.mat; delete m.col; delete m.trim; if (R.pm !== undefined && !R.danger) m.pm = R.pm; if (R.col) m.col = R.col; if (R.trim) m.trim = R.trim; } return m; };
  // ops: a trailing { mat, col, trim } (or the old { surf, tint, trim }) is the op's style; rec.style[i] is the same by op index
  const ops = [], style = {}, origin = [];
  const G = rec.ground !== undefined && rec.ground !== null ? groundFault(rec.ground, rec, err, warn) : null;
  // the ground grid is the floor under every op: it takes the place of the editor's first op (the sand floor over the whole park) with that op's height and surface, else it lies under op 0
  const isBase = op => Array.isArray(op) && op[0] === 'flat' && op[1] <= -rec.A + 0.01 && op[2] <= -rec.B + 0.01 && op[3] >= rec.A - 0.01 && op[4] >= rec.B - 0.01 && isNum(op[5]);
  const groundOp = (y, mat) => ['ground', -rec.A, -rec.B, G.step, G.nu, G.nv, G.h, y || 0, mat !== undefined && Object.values(MAT).includes(mat) ? mat : MAT.sand];
  if (G && !isBase(rec.ops[0])) { origin.push({ ground: true }); ops.push(groundOp(0)); }
  rec.ops.forEach((op, i) => {
    const at = { op: i }, push = (c, t, x) => err(c, 'op ' + i + ' ' + (Array.isArray(op) ? op[0] : '') + ': ' + t, Object.assign({}, at, x || {}));
    if (!Array.isArray(op) || typeof op[0] !== 'string') { push('op-kind', 'is not [kind, ...arguments]'); return; }
    let a = op.slice(1); const k = op[0], S = OPS[k];
    if (k === '$m' || k === 'm') { warn('op-kind', 'op ' + i + ': a mesh entry in ops, moved to mesh', at); return; }
    if (!S) { push('op-kind', NOT_YET[k] ? NOT_YET[k] : 'unknown op kind "' + k + '" (parkOps lists the kinds)'); return; }
    let st = rec.style && typeof rec.style === 'object' ? rec.style[i] || rec.style[String(i)] : null;
    if (a.length > S.args.length && isStyle(a[a.length - 1])) { st = Object.assign({}, st || {}, a[a.length - 1]); a = a.slice(0, -1); }
    else if (a.length && isStyle(a[a.length - 1]) && S.args[a.length - 1] && S.args[a.length - 1].t !== 'opts') { st = Object.assign({}, st || {}, a[a.length - 1]); a = a.slice(0, -1); }
    else if (a.length && isStyle(a[a.length - 1]) && S.args[a.length - 1] && S.args[a.length - 1].t === 'opts') { const o = Object.assign({}, a[a.length - 1]), x = {}; for (const key of ['surf', 'tint', 'trim', 'col']) if (key in o) { x[key] = o[key]; delete o[key]; } if (typeof o.mat === 'string' || o.mat === null) { x.mat = o.mat; delete o.mat; } st = Object.assign({}, st || {}, x); a = a.slice(0, -1); if (Object.keys(o).length) a.push(o); }       // the style words given inside the op's own options
    if (a.length > S.args.length) warn('op-arg', 'op ' + i + ' ' + k + ': ' + (a.length - S.args.length) + ' more arguments than it takes, not used', at);
    const n0 = faults.length; S.args.forEach((d, j) => argFault(d, a[j], RB, push));
    if (k === 'quarter' && a[8] && a[8].lip !== undefined) argFault(A('o.lip', 'cs'), a[8].lip, RB, push);
    if (k === 'quarter' && !(a[7] >= 0.3) && !(a[8] && a[8].R > 0)) push('op-arg', 'H under 0.3 with no o.R: the quarter has no height');
    if (k === 'sweep' && !faults.slice(n0).some(f => f.level === 'error')) { a = sweepArgs(a, i, push, (c, t, x) => warn(c, 'op ' + i + ' sweep: ' + t, Object.assign({}, at, x || {}))); }
    if (k === 'roller' && a[9] && typeof a[9] === 'object') { if (a[9].mat !== undefined) argFault(A('o.mat', 'mat'), a[9].mat, RB, push); if (a[9].taper !== undefined) argFault(A('o.taper', 'len', { min: 0, max: 40 }), a[9].taper, RB, push); }
    if (faults.length > n0 && faults.slice(n0).some(f => f.level === 'error')) return;
    if (st) { const R = resolveStyle(st, mapId, PAL); for (const w of R.warn) warn('style', 'op ' + i + ': ' + w, at); if (R.mat !== undefined || R.col || R.danger || R.trim) style[ops.length] = R; }
    origin.push({ op: i }); ops.push(G && i === 0 && isBase(op) ? groundOp(a[4], a[5]) : [k, ...a]);
  });
  const mesh = [], mpush = (c, t, lv) => F(lv, c, t), m0 = Array.isArray(rec.mesh) ? rec.mesh : [];
  m0.forEach((m, i) => { const o = meshFault(m, i, rec.A, rec.B, mpush, propLooks(PAL)); if (o) mesh.push(wordsOf(JSON.parse(JSON.stringify(o)))); });
  rec.ops.forEach((op, i) => { if (Array.isArray(op) && (op[0] === '$m' || op[0] === 'm')) { const o = meshFault(op[1], 'in op ' + i, rec.A, rec.B, mpush, propLooks(PAL)); if (o) mesh.push(wordsOf(JSON.parse(JSON.stringify(o)))); } });
  // what the game does not use yet: said, not dropped in silence
  const LQ = checkLiquids(rec, err, warn);       // liquids: drawn by the game (src/view/liquidView.js), looks only, no damage
  if (Array.isArray(rec.places) && rec.places.some(q => q && Array.isArray(q.ops) && q.ops.length)) warn('not-yet', 'places[] carry their own ops: those are not ridden. An area record lays its places into ops (node tools/area-records.mjs writes it so)');
  // gates
  const gates = []; (rec.gates || []).forEach((g, i) => { if (!g || !['-u', '+u', '-v', '+v'].includes(g.side) || !isNum(g.u) || !isNum(g.v)) { err('gate', 'gate ' + i + ' is not { side: -u|+u|-v|+v, u, v, w }', { gate: i }); return; } if (Math.abs(g.u) > rec.A + 0.01 || Math.abs(g.v) > rec.B + 0.01) err('outside', 'gate ' + i + ' at [' + g.u + ', ' + g.v + '] is outside the park', { gate: i, at: [g.u, g.v] }); gates.push({ side: g.side, u: g.u, v: g.v, w: isNum(g.w) && g.w > 0 ? g.w : 16 }); });
  // marks: checked, then carried untouched
  (rec.marks || []).forEach((m, i) => { if (!m || typeof m !== 'object' || typeof m.k !== 'string') { err('mark-kind', 'mark ' + i + ' has no kind k', { mark: i }); return; } if (!MARK_KINDS.includes(m.k)) err('mark-kind', 'mark ' + i + ': unknown kind "' + m.k + '" (list().parkMarks lists the kinds)', { mark: i });
    for (const c of ['u', 'v', 'y', 'r', 'face']) if (m[c] !== undefined && !isNum(m[c])) err('mark-arg', 'mark ' + i + ' ' + m.k + ': ' + c + ' is not a number', { mark: i });
    if (isNum(m.u) && isNum(m.v) && (Math.abs(m.u) > rec.A + 0.01 || Math.abs(m.v) > rec.B + 0.01)) err('outside', 'mark ' + i + ' ' + m.k + ' at [' + m.u + ', ' + m.v + '] is outside the park', { mark: i, at: [m.u, m.v] }); });
  if ((rec.marks || []).length > LIMIT.marks) err('record', 'over ' + LIMIT.marks + ' marks');
  const PO = parkObjectives(rec, warn);       // objective zones and pickups (src/sim/parkobjformat.js): every fault a warning, the mark left out
  // props: models placed by id, their ride blocks as ops
  const props = [], dangers = []; if ((rec.props || []).length > LIMIT.props) err('record', 'over ' + LIMIT.props + ' props');
  (rec.props || []).forEach((pr, i) => {
    const at = { prop: i }, M = pr && modelOf(pr.id);
    if (!pr || typeof pr !== 'object') { err('prop', 'prop ' + i + ' is not an object', at); return; }
    if (pr && isEditorOnly(pr.id, M)) { warn('prop', 'prop ' + i + ' ' + pr.id + ': an editor pin, never placed in a run (dropped)', at); return; }
    if (!M) { err('model', 'prop ' + i + ': unknown model id "' + pr.id + '" (list().parkModels lists them)', at); return; }
    if (!isNum(pr.u) || !isNum(pr.v)) { err('prop', 'prop ' + i + ' ' + pr.id + ': u and v must be numbers', at); return; }
    for (const c of ['y', 'rot', 'scale', 's']) if (pr[c] !== undefined && pr[c] !== null && !isNum(pr[c])) { err('prop', 'prop ' + i + ' ' + pr.id + ': ' + c + ' is not a number', at); return; }
    for (const c of ['scale', 's']) if (isNum(pr[c]) && (pr[c] < 0.25 || pr[c] > 4)) { err('prop', 'prop ' + i + ' ' + pr.id + ': ' + c + ' ' + pr[c] + ' is outside 0.25 to 4', at); return; }
    if (isNum(pr.scale) && isNum(pr.s) && Math.abs(pr.scale - pr.s) > 1e-6) warn('prop', 'prop ' + i + ' ' + pr.id + ': scale ' + pr.scale + ' and s ' + pr.s + ' differ: scale is used', at);
    const s = propScale(pr), ext = Math.max(M.w, M.d) * s / 2;
    if (Math.abs(pr.u) + ext > rec.A + 0.5 || Math.abs(pr.v) + ext > rec.B + 0.5) err('outside', 'prop ' + i + ' ' + pr.id + ' at [' + pr.u + ', ' + pr.v + '] reaches outside the park', Object.assign({ at: [pr.u, pr.v] }, at));
    const keep = JSON.parse(JSON.stringify(pr)); if (pr.breaks !== undefined && !M.breakable) { warn('prop', 'prop ' + i + ' ' + pr.id + ': breaks is only for breakable models, dropped', at); delete keep.breaks; }
    props.push({ i, pr: keep, M });
  });
  if (faults.some(f => f.level === 'error')) return { ok: false, faults, spec: null };
  // the ground under props given no height: the park's own ops, built once without them
  const base = { id: '_parkcheck', name: rec.name || 'park', A: rec.A, B: rec.B, ops, mesh: [], _style: null };
  const P0 = buildPlace(base, true);
  for (const q of props) { const pr = q.pr; if (!isNum(pr.y)) { pr.y = P0 ? r2(evalAt(P0, pr.u, pr.v)) : 0; } const R = propOps(pr, q.M, mapId, PAL); for (const w of R.warn) warn('prop', 'prop ' + q.i + ' ' + pr.id + ': ' + w, { prop: q.i, at: [pr.u, pr.v] }); if (R.missing) warn('model-missing', 'prop ' + q.i + ' ' + pr.id + ': model ' + R.missing + ' has no baked file in this ride: drawn as a red marker' + (R.ops.length ? ', its ride blocks ridden' : ''), { prop: q.i, at: [pr.u, pr.v], id: R.missing });
    R.ops.forEach((o, j) => { if (R.style[j]) { const so = !!R.style[j].simOnly, st0 = Object.assign({}, R.style[j]); delete st0.simOnly; const S = Object.keys(st0).length ? resolveStyle(st0, mapId, PAL) : {}; if (so) S.simOnly = true; if (S.mat !== undefined || S.col || S.danger || so) style[ops.length] = S; } origin.push({ prop: q.i }); ops.push(o); });
    for (const m of R.mesh) mesh.push(m); if (R.danger) dangers.push(Object.assign({ prop: q.i }, R.danger)); }
  // marks that stand as a model in the park (the altar, a chest, a checkpoint, the camp, a story tablet, a meeting spot, the boss's landing): drawn and ridden as a prop of
  // that model (its ride blocks: the camp's stone seats), from the mark's own model or its kind's. Letters, pickups and objective signs are drawn live (src/view/parkObjView.js).
  (rec.marks || []).forEach((m, i) => { if (!m || !MARK_MODEL[m.k] || /^chest/.test(m.k) || !isNum(m.u) || !isNum(m.v)) return; const id = markModel(m), M = id && PARK_MODELS[id]; if (!M) return;
    const pr = { id, u: m.u, v: m.v, y: isNum(m.y) ? m.y : P0 ? r2(evalAt(P0, m.u, m.v)) : 0, rot: isNum(m.face) ? m.face : 0 }, R = propOps(pr, M, mapId, PAL);
    R.ops.forEach((o, j) => { const st0 = R.style[j]; if (st0 && st0.simOnly) style[ops.length] = { simOnly: true }; origin.push({ mark: i }); ops.push(o); }); for (const q of R.mesh) mesh.push(Object.assign(q, { mark: i })); });
  // a named gap's two posts (a simple mesh of its own: src/view/placeView.js 'gappost'); the chests are drawn live (src/view/parkObjView.js) so an opened one can go
  (rec.marks || []).forEach((m, i) => { if (!m || m.k !== 'gap' || !Array.isArray(m.a) || !Array.isArray(m.b)) return; for (const q of [m.a, m.b]) if (isNum(q[0]) && isNum(q[1])) mesh.push({ k: 'gappost', u: r2(q[0]), v: r2(q[1]), y: isNum(q[2]) ? r2(q[2]) : P0 ? r2(evalAt(P0, q[0], q[1])) : 0, mark: i }); });
  const spec = { id: rec.id || 'park', name: rec.name || 'A park', parkMap: mapId, A: rec.A, B: rec.B, ops, mesh, gates, lines: Array.isArray(rec.lines) ? JSON.parse(JSON.stringify(rec.lines)) : [], sizes: rec.sizes || null,
    marks: JSON.parse(JSON.stringify(rec.marks || [])), props: props.map(q => q.pr), area: rec.area !== undefined ? JSON.parse(JSON.stringify(rec.area)) : undefined, _style: style, _origin: origin, _palette: PAL, paletteId: rec.palette || null, look: rec.look || null };
  if (G) spec.ground = G; if (LQ) { spec.liquids = LQ.liquids; spec.liquidGrid = LQ.grid; } spec.dangers = dangers;
  if (PO.secs) spec.secs = PO.secs;       // a timed park (its objectives' clock)
  // what the sim cannot ride: crossings (as designed), then the ride-size rule's leftovers (as the game builds it: warnings, the park still rides)
  const P1 = buildPlace(Object.assign({}, spec, { id: '_parkcheck' }), true);
  if (P1) { overlaps(P1, (c, t, x) => { const o = x.op !== undefined ? origin[x.op] : null; err(c, t, Object.assign({}, x, o && o.prop !== undefined ? { prop: o.prop, op: undefined } : o ? { op: o.op } : {})); });
    for (const p of P1.parts) if (p.u0 < -rec.A - 0.05 || p.u1 > rec.A + 0.05 || p.v0 < -rec.B - 0.05 || p.v1 > rec.B + 0.05) { const o = origin[p.op] || {}; if (!faults.some(f => f.code === 'outside' && f.op === o.op && f.prop === o.prop)) warn('outside', (o.prop !== undefined ? 'prop ' + o.prop : 'op ' + p.op) + ' ' + T_NAME[p.t] + ' reaches outside the park: cut at its edge', Object.assign({ at: [r2((p.u0 + p.u1) / 2), r2((p.v0 + p.v1) / 2)] }, o)); } }
  if (P1) dropChecks(P1, spec, (c, t, x) => err(c, t, x), (c, t, x) => warn(c, t, x));
  else err('record', 'the park could not be built');
  const P2 = buildPlace(Object.assign({}, spec, { id: '_parkcheck' }), false);
  if (P2) for (const t of sizeFaults(P2, sizeRules(CRUISE))) warn('size', t + ' (sizeRules at cruise ' + CRUISE + ' m/s)');
  if (P2 && PO.zones.length) objectiveFit(PO, P2, warn);
  return { ok: !faults.some(f => f.level === 'error'), faults, spec };
}
export const validatePark = (rec, opts) => buildPark(rec, opts).faults;
// the place a built spec makes, as the game builds it (sizes grown to the ride rule), under a scratch id: what src/sim/ridearcs.js reads its lips, kickers and rails from
export function parkPlace(spec) { return spec ? buildPlace(Object.assign({}, spec, { id: '_parkarcs' }), false) : null; }

// a sweep's arguments checked past their types, its points written as arrays; what the builder changes to make it ride (a corner rounded more, a weld) is said as a warning
function sweepArgs(a, i, push, warn) {
  a = a.slice(); a[0] = a[0].map(q => { const P = Array.isArray(q) ? q.slice() : [q.u, q.v, q.h, q.r]; while (P.length > 2 && (P[P.length - 1] === undefined || P[P.length - 1] === null)) P.pop(); if (P.length === 4 && (P[2] === undefined || P[2] === null)) P[2] = 0; return P; });       // (h 0: the op's H)
  const closed = a[1] === 1 || a[1] === true, H = a[3], R = a[4] > 0 ? a[4] : 0, o = a[8] && typeof a[8] === 'object' ? a[8] : {};
  if (closed && a[0].length < 3) push('op-arg', 'a closed loop needs 3 points or more');
  if (a[4] !== undefined && a[4] !== null && a[4] > 0 && a[4] < 1) push('op-arg', 'R ' + a[4] + ' is under 1 (0 takes it from H and the lip)');
  const qk = o.profile === undefined || o.profile === 'quarter' || o.profile === 'kicker';
  if (qk && R && a[5]) warn('sweep', 'R is given, so the lip angle follows from the height: lip is not used');
  if (qk && R && (H > R || a[0].some(q => q[2] > R))) warn('sweep', 'a height over R ' + R + ' is cut to R (a 90 degree lip)');
  if (o.wall !== undefined && !(o.wall === true || o.wall === false || o.wall === 0 || o.wall === 1 || (isNum(o.wall) && o.wall >= 1 && o.wall <= 60))) push('op-arg', 'o.wall is not true, false or a height from 1 to 60 m');
  if (o.arc !== undefined && !(o.arc === 0 || o.arc === 1 || o.arc === true || o.arc === false)) push('op-arg', 'o.arc is not 0, 1, true or false');
  for (const key of ['mat', 'matTop']) if (o[key] !== undefined && !Object.values(MAT).includes(o[key])) push('op-arg', 'o.' + key + ' is ' + JSON.stringify(o[key]) + ', not a MAT number');
  if (o.r !== undefined && !(isNum(o.r) && o.r >= 0 && o.r <= 200)) push('op-arg', 'o.r is not a radius from 0 to 200');
  const pro = o.profile === undefined ? 'quarter' : o.profile, band = ['ledge', 'wall', 'stairs', 'rail'].includes(pro);
  if (!SWEEP_PROFILES.includes(pro)) { push('op-arg', 'o.profile is ' + JSON.stringify(o.profile) + ', not one of ' + SWEEP_PROFILES.join(', ')); return a; }
  const lenKey = (key, lo, hi, only) => { if (o[key] === undefined) return; if (!(isNum(o[key]) && o[key] >= lo && o[key] <= hi)) push('op-arg', 'o.' + key + ' ' + JSON.stringify(o[key]) + ' is not a length from ' + lo + ' to ' + hi + ' m'); else if (only && !only.includes(pro)) warn('sweep', 'o.' + key + ' is for ' + only.join(' or ') + ', not a ' + pro + ': not used'); };
  lenKey('run', 0.5, 60, ['bank', 'funbox']); lenKey('rise', 0.1, 0.6, ['stairs']); lenKey('wide', pro === 'stairs' ? 1 : 0.3, pro === 'stairs' ? 40 : 10, ['ledge', 'wall', 'stairs']);
  if (o.ease !== undefined && !(Number.isInteger(o.ease) && o.ease >= 0 && o.ease <= 3)) push('op-arg', 'o.ease is not 0, 1, 2 or 3'); else if (o.ease !== undefined && pro !== 'bank' && pro !== 'funbox') warn('sweep', 'o.ease is for a bank or a funbox, not a ' + pro + ': not used');
  if (o.cope !== undefined && !(o.cope === 0 || o.cope === 1 || o.cope === true || o.cope === false)) push('op-arg', 'o.cope is not 0, 1, true or false'); else if (o.cope && !['bank', 'kicker', 'funbox'].includes(pro)) warn('sweep', 'o.cope is for a bank, kicker or funbox, not a ' + pro + ': not used');
  const wide = o.wide > 0 ? o.wide : PATH_DEF.wide[pro] || 1;
  if (o.rails !== undefined) { if (!Array.isArray(o.rails) || !o.rails.every(isNum)) push('op-arg', 'o.rails is not a list of numbers (metres across the flight from the path)'); else if (pro !== 'stairs') warn('sweep', 'o.rails is for stairs, not a ' + pro + ': not used'); else for (const b of o.rails) if (Math.abs(b) > wide / 2) warn('sweep', 'a handrail ' + b + ' m from the path is off the flight (' + wide + ' m wide): not built'); }
  if (pro !== 'quarter') { if (o.wall) warn('sweep', 'o.wall is for a quarter: not used'); if (o.arc !== undefined) warn('sweep', 'o.arc is for a quarter: a ' + pro + ' is ridden as ground'); }
  if (pro !== 'quarter' && pro !== 'kicker' && (R || a[5])) warn('sweep', (R ? 'R' : 'lip') + ' is for a quarter or a kicker, not a ' + pro + ': not used');
  if (band || pro === 'funbox') { if (a[7] !== undefined && a[7] !== null && a[7] !== 'inner') warn('sweep', 'side is not used by a ' + pro + (pro === 'funbox' ? ' (its banks always face out)' : ' (it is centred on the path)')); }
  if (pro === 'rail' && (H > 3 || a[0].some(q => q[2] > 3))) warn('sweep', 'a rail over 3 m high: out of reach from the ground');
  if (pro === 'ledge' && (H > 1.4 || a[0].some(q => q[2] > 1.4))) warn('sweep', 'a ledge over 1.4 m high is a block: the card does not float up onto it');
  { let tot = 0; for (let j = 1; j < a[0].length; j++) { const p0 = a[0][j - 1], p1 = a[0][j], d = Math.sqrt((p1[0] - p0[0]) * (p1[0] - p0[0]) + (p1[1] - p0[1]) * (p1[1] - p0[1])); tot += d; if (d >= 0.05 && d < 0.5) warn('sweep', 'points ' + (j - 1) + ' and ' + j + ' are ' + r2(d) + ' m apart: a span under 0.5 m (its corners cannot round there)', { at: [r2(p1[0]), r2(p1[1])] }); }
    const min = { rail: 3, ledge: 3, stairs: 1.5, bank: 2, kicker: 2, wall: 1, funbox: 0, quarter: 0 }[pro]; if (!closed && tot < min) warn('sweep', 'the path is ' + r2(tot) + ' m long: too short for a ' + pro + ' (' + min + ' m or more)'); }
  const S = sweepBuild(a[0], closed, a[2] || 0, H, { R, lip: a[5], deck: a[6], side: a[7], wall: o.wall, r: o.r, profile: pro, wide: o.wide, run: o.run, ease: o.ease, rise: o.rise });
  if (pro === 'stairs' && !S.empty) { const rise = S.stRise, tread = S.len / S.steps; if (S.steps && Math.abs((S.station[S.station.length - 1][1] - S.station[0][1])) > 0.05) { if (tread < 0.25) warn('sweep', 'stairs ' + S.steps + ' steps over ' + r2(S.len) + ' m: treads of ' + r2(tread) + ' m, under 0.25 m (steeper than stairs ride well)'); else if (rise / tread > 0.84) warn('sweep', 'stairs steeper than 40 degrees (' + r2(rise) + ' m risers on ' + r2(tread) + ' m treads)'); }
    else warn('sweep', 'stairs with no climb: the first and last points are at the same height'); }
  if (S.snapped) warn('sweep', 'its ends, ' + r2(S.snapped) + ' m apart, are welded into one point: a closed loop', { at: [r2(a[0][0][0]), r2(a[0][0][1])] });
  for (const f of S.faults) { if (f.code === 'reverse' || f.code === 'open' || f.code === 'closed') push('op-arg', f.text); else warn('sweep', f.text, f.at ? { at: f.at } : f.i !== undefined && a[0][f.i] ? { at: [r2(a[0][f.i][0]), r2(a[0][f.i][1])] } : null); }
  return a;
}
// a place built from a spec under a scratch id (never on any map's list); null when it cannot be built
function buildPlace(sp, asDesigned) {
  try { const live = placeSpec(sp.id); if (live) { for (const k of Object.keys(live)) delete live[k]; Object.assign(live, sp); }
    return makePlaceFrom(live || sp, { shapeOf: id => MAP_SHAPES.desert[id] || null, asDesigned }); } catch (e) { return null; }
}
const evalAt = (P, u, v) => evalLocal(P, Math.max(-P.A, Math.min(P.A, u)), Math.max(-P.B, Math.min(P.B, v)), MODE_SIM).h;       // the ground of the park's own ops under a point (a wall counts as its top)
// the palette words of a map, for list().parkStyle
export const parkStyle = (mapId, pal) => styleKeys(mapId || 'desert', pal);
