// The park record the level editor sends ("Ride it") and the game's own parks share: { id, name, map, A, B, ops, mesh, gates, lines, sizes, style?, props?, marks?, area? }.
// Units: metres in the park's own frame, u east, v north, heights over the park's ground; face and rot in degrees (face: the way the rider looks, counter-clockwise from +u, so 90 is north;
// rot: a model turned counter-clockwise seen from above, 0 with its front (+z) to the north). Pure: no page, no game. Read by src/sim/parkload.js and by node tests.
//   parkOps()            every op kind of gen/world/places.js with its arguments (name, unit, range, default)
//   parkModels()         every map 1 model a park can place (src/data/parkModels.gen.js) with its footprint, ride kinds, breakable flag, danger tag and category
//   validatePark(rec)    the faults of a record: [{ level: 'error' | 'warn', code, text, op?, prop?, mark?, at?: [u, v] }]; a park with an error is not built
//   buildPark(rec)       the place spec the game builds (props turned into ops by their ride blocks, styles resolved per map) and the faults
import { makePlaceFrom, placeSpec, sizeFaults, sizeRules, CRUISE, PART_T, MAT, poolDepthAt, evalLocal, MODE_SIM } from '../gen/world/places.js';
import { MAP_SHAPES } from '../data/shapes/index.js';
import { PARK_MODELS } from '../data/parkModels.gen.js';
import { resolveStyle, isStyle, styleKeys } from '../gen/world/parkstyle.js';

export const FORMAT_V = 1;
const r2 = v => Math.round(v * 100) / 100, TAU = 6.283185307179586, D2R = Math.PI / 180;
const LIMIT = { A: [8, 400], ops: 6000, props: 2000, marks: 2000 };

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
  kit: { args: [A('id', 'id', { note: 'a model that rides its own shape (parkModels kinds: shape)' }), A('u', 'u'), A('v', 'v'), A('kr', 'int', { min: 0, max: 3, def: 0, note: 'quarter turns counter-clockwise' }), A('y', 'y', { def: 0, opt: 1 })], note: 'a model of the map ridden as its own height grid' },
  rail: { args: [A('a', 'pt'), A('b', 'pt'), A('type', 'type', { opt: 1, def: 'rail', of: ['rail', 'coping', 'ledge', 'park'] })], note: 'a grind line from [u, y, v] to [u, y, v] (no look; add a mesh entry)' },
  solid: { args: [A('u', 'u'), A('v', 'v'), A('y', 'y'), A('r', 'len', { min: 0.1, max: 20 }), A('h', 'len', { min: 0.1, max: 60 })], note: 'a round solid post (a trunk, a statue)' },
  stairSet: { args: [A('ax', 'axis'), A('dir', 'dir'), A('a0', 'len', { min: -400, max: 400 }), A('a1', 'len', { min: -400, max: 400 }), A('b0', 'len', { min: -400, max: 400 }), A('b1', 'len', { min: -400, max: 400 }), A('y0', 'y'), A('y1', 'y'), A('n', 'int', { min: 1, max: 64 }), A('rails', 'list', { opt: 1, note: 'across positions of handrails' }), A('cheeks', 'flag', { opt: 1, def: 0 })], note: 'stairs with handrails and cheek ledges' },
  ledgeLine: { args: [...RECT, A('y', 'y'), A('mat', 'mat', { def: MAT.ledge, opt: 1 })], note: 'a ledge with its grind line and gold edge down the long side' },
  planter: { args: [A('cu', 'u'), A('cv', 'v'), A('r', 'len', { min: 1.2, max: 12 }), A('y0', 'y', { def: 0 }), A('palm', 'len', { opt: 1, def: 0, min: 0, max: 3, note: 'palm scale, 0 none' })], note: 'a round planter, its rim a grind line' },
  ringRail: { args: [A('cu', 'u'), A('cv', 'v'), A('r', 'len', { min: 0.3, max: 200 }), A('y', 'y'), A('a0', 'rad'), A('a1', 'rad'), A('n', 'int', { min: 1, max: 256 })], note: 'a round run of coping' },
  railLine: { args: [...RECT.map((a, i) => Object.assign({}, a, { n: ['u0', 'v0', 'u1', 'v1'][i], note: i < 2 ? 'start' : 'end' })), A('y', 'y', { note: 'rail top' }), A('y0', 'y', { opt: 1, def: 0, note: 'floor under it' })], note: 'a standing rail on feet' },
  railArc: { args: [A('cu', 'u'), A('cv', 'v'), A('r', 'len', { min: 1, max: 200 }), A('y', 'y'), A('a0', 'rad'), A('a1', 'rad'), A('n', 'int', { min: 1, max: 256 }), A('y0', 'y', { opt: 1, def: 0 })], note: 'a curved standing rail' },
};
const UNIT = { u: 'm', v: 'm', y: 'm', len: 'm', rad: 'rad', pt: 'm', uv: 'm', lobes: 'm' };
export const NOT_YET = { sweep: 'the sweep (a quarter laid along a path) is not in this loadPark yet', roller: 'the roller op is not in this loadPark yet (a prop roller block rides as a drift)' };
export function parkOps() {
  return Object.keys(OPS).map(kind => ({ kind, note: OPS[kind].note, args: OPS[kind].args.map(a => { const o = { name: a.n, type: a.t, unit: UNIT[a.t] || '' }; if (a.t === 'y') { o.min = -30; o.max = 60; } if (a.min !== undefined) o.min = a.min; if (a.max !== undefined) o.max = a.max; if (a.t === 'u' || a.t === 'v') o.range = a.t === 'u' ? '-A..A' : '-B..B'; if (a.def !== undefined) o.def = a.def; if (a.opt) o.optional = true; if (a.of) o.of = a.of.slice(); if (a.keys) o.keys = Object.assign({}, a.keys); if (a.t === 'axis') o.of = [0, 1]; if (a.t === 'dir') o.of = [-1, 1]; if (a.t === 'mat') o.of = Object.assign({}, MAT); if (a.note) o.note = a.note; return o; }) }));
}

// ---------- marks: carried into the place untouched (no game logic yet) ----------
export const MARK_KINDS = ['spawn', 'start', 'gate', 'vendor', 'brazier', 'rival', 'ace', 'pack', 'shrine', 'wager', 'prize', 'reactor', 'zone', 'objective', 'chest', 'chest-super', 'chest-lesser', 'pickup', 'story', 'secretlore', 'duelmeet', 'den', 'rivalring', 'camp', 'portal',
  'bossarrive', 'enemyzone', 'checkpoint', 'trigger', 'boon', 'letter', 'altar', 'boss', 'elite', 'gap', 'secret'];

// ---------- models ----------
export function parkModels() {
  return Object.keys(PARK_MODELS).map(id => { const m = PARK_MODELS[id], o = { id, name: m.name, cat: m.cat, w: m.w, d: m.d, h: m.h, kinds: m.kinds.slice(), ride: m.ride ? JSON.parse(JSON.stringify(m.ride)) : null, art: m.art, breakable: !!m.breakable };
    if (m.danger) o.danger = m.danger; if (m.knock) o.knock = true; if (m.stack) o.stack = m.stack; return o; });
}
export const modelOf = id => PARK_MODELS[id] || null;
export const RIDE_KINDS = ['top', 'top2', 'top3', 'box', 'ledge', 'ledge2', 'ledge3', 'wall', 'wall2', 'bank', 'roller', 'pool', 'rail', 'pyramid', 'steps', 'shape'];

// ---------- a prop's ride blocks as ops (model frame: x right, z front, metres from its foot centre) ----------
const R4 = [[1, 0], [0, 1], [-1, 0], [0, -1]];
// { ops, mesh, style: [per op or null], warn: [] } for one prop: its ride blocks turned into ops, its look as a mesh entry
export function propOps(pr, M) {
  const out = { ops: [], mesh: [], style: [], warn: [] }, s = pr.scale > 0 ? +pr.scale : 1, rot = +pr.rot || 0, q = Math.round(rot / 90), kr = ((q % 4) + 4) % 4, [kc, ks] = R4[kr], y = +pr.y || 0;
  if (Math.abs(rot - q * 90) > 0.5) out.warn.push('turned ' + rot + ' degrees: its ride blocks and look stand at the nearest quarter turn (' + q * 90 + ')');
  const P = (x, z) => [r2(pr.u + (x * kc - z * ks) * s), r2(pr.v + (x * ks + z * kc) * s)];
  const rect = (x0, z0, x1, z1, minT) => { const a = P(x0, z0), b = P(x1, z1); let u0 = Math.min(a[0], b[0]), v0 = Math.min(a[1], b[1]), u1 = Math.max(a[0], b[0]), v1 = Math.max(a[1], b[1]);
    if (minT) { if (u1 - u0 < minT) { const c = (u0 + u1) / 2; u0 = r2(c - minT / 2); u1 = r2(c + minT / 2); } if (v1 - v0 < minT) { const c = (v0 + v1) / 2; v0 = r2(c - minT / 2); v1 = r2(c + minT / 2); } } return [u0, v0, u1, v1]; };
  const dirZ = d => { const du = -d * ks, dv = d * kc; return du !== 0 ? [0, du > 0 ? 1 : -1] : [1, dv > 0 ? 1 : -1]; };       // a direction along the model's z as [ax, dir] in the park
  const add = (op, st) => { out.ops.push(op); out.style.push(st || null); };
  const num = a => Array.isArray(a) && a.every(x => typeof x === 'number' && Number.isFinite(x));
  const R = M.ride || {}, art = !!M.art, H = h => r2(y + h * s);
  const topH = R.top && num(R.top) ? Math.max(Math.abs(R.top[0]), Math.abs(R.top[2]), Math.abs(R.top[1]), Math.abs(R.top[3])) : 0.5;
  // the pyramid's four faces first and its steps, then blocks, banks over them, then grind lines
  const order = Object.keys(R).sort((a, b) => (/^pyramid|^steps/.test(a) ? 0 : /^bank/.test(a) ? 2 : /^rail/.test(a) ? 3 : 1) - (/^pyramid|^steps/.test(b) ? 0 : /^bank/.test(b) ? 2 : /^rail/.test(b) ? 3 : 1));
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
  const ridden = out.ops.length > 0, kits = !ridden && M.shape && MAP_SHAPES.desert[pr.id];
  if (kits) { if (s !== 1) out.warn.push('rides its own shape at scale 1 (scale ' + s + ' is for the look only)'); add(['kit', pr.id, r2(pr.u), r2(pr.v), kr, y]); if (s !== 1) out.mesh.push({ k: 'kit', id: pr.id, u: r2(pr.u), v: r2(pr.v), kr, y, s }); }
  else out.mesh.push({ k: 'kit', id: pr.id, u: r2(pr.u), v: r2(pr.v), kr, y, s });
  if (M.danger) { const r = rect(-M.w / 2, -M.d / 2, M.w / 2, M.d / 2); add(['ledge', ...r, r2(y + 0.02), MAT.sand], { surf: M.danger }); }       // a danger tile: its look only (the hazard comes later)
  else if (!ridden && !kits && art && M.h * s >= 2.2 && !/arch|grass|scrub|shards|banner|lantern/.test(pr.id)) add(['solid', r2(pr.u), r2(pr.v), y, r2(Math.max(0.3, Math.min(2.5, Math.min(M.w, M.d) * s * 0.3))), r2(M.h * s)]);       // a tall model with no ride blocks: a round solid at its middle, so what is seen is hit
  if (!art) out.warn.push('has no art baked into the game yet: ' + (ridden ? 'its ride blocks are drawn as stone' : 'not shown and not solid'));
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
    case 'pt': if (!Array.isArray(v) || v.length !== 3 || !v.every(isNum)) return bad('is not [u, y, v]'); if (Math.abs(v[0]) > A0 + 0.01 || Math.abs(v[2]) > B0 + 0.01) push('outside', a.n + ' [' + v + '] is outside the park'); return;
    case 'uv': if (!Array.isArray(v) || v.length !== 2 || !v.every(isNum)) bad('is not [u, v]'); return;
    case 'cs': if (!Array.isArray(v) || v.length !== 2 || !v.every(isNum) || Math.abs(v[0] * v[0] + v[1] * v[1] - 1) > 0.02 || v[1] <= 0) bad('is not [cos, sin] of an angle from 0 to 180 degrees'); return;
    case 'lobes': if (!Array.isArray(v) || !v.length || !v.every(c => Array.isArray(c) && (c.length === 3 || c.length === 5) && c.every(isNum) && c[2] > 0)) bad('is not [[cu, cv, r] or [cu, cv, r, hu, hv], ...]'); return;
    case 'list': if (!Array.isArray(v) || !v.every(x => isNum(x) || (Array.isArray(x) && x.every(isNum)))) bad('is not a list of numbers'); return;
    case 'opts': if (typeof v !== 'object' || Array.isArray(v)) bad('is not an object'); else for (const [k, x] of Object.entries(v)) if (typeof x === 'number' && !Number.isFinite(x)) bad('.' + k + ' is NaN'); return;
  }
}
// the parts the sim cannot ride where they cross (a transition through another, a wall or a model in one): [a kind, b kind]
// (stairs, a model or an island's quarters built into a bowl or a channel are designed that way and ride: not listed)
const T = PART_T, CROSS = [[T.quarter, T.quarter], [T.quarter, T.stairs], [T.quarter, T.chan], [T.wall, T.quarter], [T.wall, T.pool], [T.wall, T.chan], [T.kit, T.quarter]];
const T_NAME = Object.fromEntries(Object.entries(PART_T).map(([k, v]) => [v, k]));
const claims = (p, u, v) => u > p.u0 + 0.05 && u < p.u1 - 0.05 && v > p.v0 + 0.05 && v < p.v1 - 0.05 && (p.t !== T.pool || poolDepthAt(p, u, v) > 0.05);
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

// The record as the game builds it, and every fault. opts: { mapId } (the palette's map; default the record's map, else the desert). Never throws.
export function buildPark(rec, opts) {
  const faults = [], F = (level, code, text, extra) => { faults.push(Object.assign({ level, code, text }, extra || {})); };
  const err = (c, t, x) => F('error', c, t, x), warn = (c, t, x) => F('warn', c, t, x);
  if (!rec || typeof rec !== 'object' || Array.isArray(rec)) { err('record', 'the park is not an object'); return { ok: false, faults, spec: null }; }
  for (const k of ['A', 'B']) { const v = rec[k]; if (!isNum(v)) err('record', k + ' (half extent, metres) is ' + (Number.isNaN(v) ? 'NaN' : v === undefined ? 'missing' : 'not a number')); else if (v < LIMIT.A[0] || v > LIMIT.A[1]) err('record', k + ' ' + v + ' is outside ' + LIMIT.A[0] + ' to ' + LIMIT.A[1] + ' m'); }
  if (!Array.isArray(rec.ops)) err('record', 'ops is not a list'); else if (rec.ops.length > LIMIT.ops) err('record', rec.ops.length + ' ops, over ' + LIMIT.ops);
  for (const k of ['mesh', 'gates', 'lines', 'props', 'marks']) if (rec[k] !== undefined && rec[k] !== null && !Array.isArray(rec[k])) err('record', k + ' is not a list');
  if (rec.id !== undefined && typeof rec.id !== 'string') warn('record', 'id is not a word');
  if (faults.some(f => f.level === 'error')) return { ok: false, faults, spec: null };
  const mapId = (opts && opts.mapId) || (rec.map && rec.map !== 'test' ? rec.map : 'desert'), RB = { A: rec.A, B: rec.B };
  // ops: a trailing { surf, tint, trim } is the op's style; rec.style[i] is the same by op index
  const ops = [], style = {}, origin = [];
  rec.ops.forEach((op, i) => {
    const at = { op: i }, push = (c, t, x) => err(c, 'op ' + i + ' ' + (Array.isArray(op) ? op[0] : '') + ': ' + t, Object.assign({}, at, x || {}));
    if (!Array.isArray(op) || typeof op[0] !== 'string') { push('op-kind', 'is not [kind, ...arguments]'); return; }
    let a = op.slice(1); const k = op[0], S = OPS[k];
    if (k === '$m' || k === 'm') { warn('op-kind', 'op ' + i + ': a mesh entry in ops, moved to mesh', at); return; }
    if (!S) { push('op-kind', NOT_YET[k] ? NOT_YET[k] : 'unknown op kind "' + k + '" (parkOps lists the kinds)'); return; }
    let st = rec.style && typeof rec.style === 'object' ? rec.style[i] || rec.style[String(i)] : null;
    if (a.length > S.args.length && isStyle(a[a.length - 1])) { st = Object.assign({}, st || {}, a[a.length - 1]); a = a.slice(0, -1); }
    else if (a.length && isStyle(a[a.length - 1]) && S.args[a.length - 1] && S.args[a.length - 1].t !== 'opts') { st = Object.assign({}, st || {}, a[a.length - 1]); a = a.slice(0, -1); }
    else if (a.length && isStyle(a[a.length - 1]) && S.args[a.length - 1] && S.args[a.length - 1].t === 'opts') { const o = Object.assign({}, a[a.length - 1]), x = {}; for (const key of ['surf', 'tint', 'trim']) if (key in o) { x[key] = o[key]; delete o[key]; } st = Object.assign({}, st || {}, x); a = a.slice(0, -1); if (Object.keys(o).length) a.push(o); }       // the style words given inside the op's own options
    if (a.length > S.args.length) warn('op-arg', 'op ' + i + ' ' + k + ': ' + (a.length - S.args.length) + ' more arguments than it takes, not used', at);
    const n0 = faults.length; S.args.forEach((d, j) => argFault(d, a[j], RB, push));
    if (k === 'quarter' && a[8] && a[8].lip !== undefined) argFault(A('o.lip', 'cs'), a[8].lip, RB, push);
    if (k === 'quarter' && !(a[7] >= 0.3) && !(a[8] && a[8].R > 0)) push('op-arg', 'H under 0.3 with no o.R: the quarter has no height');
    if (faults.length > n0 && faults.slice(n0).some(f => f.level === 'error')) return;
    if (st) { const R = resolveStyle(st, mapId); for (const w of R.warn) warn('style', 'op ' + i + ': ' + w, at); if (R.mat !== undefined || R.tintC !== undefined || R.trim) style[ops.length] = R; }
    origin.push({ op: i }); ops.push([k, ...a]);
  });
  const mesh = Array.isArray(rec.mesh) ? JSON.parse(JSON.stringify(rec.mesh)) : [];
  rec.ops.forEach(op => { if (Array.isArray(op) && (op[0] === '$m' || op[0] === 'm') && op[1] && typeof op[1] === 'object') mesh.push(JSON.parse(JSON.stringify(op[1]))); });
  // gates
  const gates = []; (rec.gates || []).forEach((g, i) => { if (!g || !['-u', '+u', '-v', '+v'].includes(g.side) || !isNum(g.u) || !isNum(g.v)) { err('gate', 'gate ' + i + ' is not { side: -u|+u|-v|+v, u, v, w }', { gate: i }); return; } if (Math.abs(g.u) > rec.A + 0.01 || Math.abs(g.v) > rec.B + 0.01) err('outside', 'gate ' + i + ' at [' + g.u + ', ' + g.v + '] is outside the park', { gate: i, at: [g.u, g.v] }); gates.push({ side: g.side, u: g.u, v: g.v, w: isNum(g.w) && g.w > 0 ? g.w : 16 }); });
  // marks: checked, then carried untouched
  (rec.marks || []).forEach((m, i) => { if (!m || typeof m !== 'object' || typeof m.k !== 'string') { err('mark-kind', 'mark ' + i + ' has no kind k', { mark: i }); return; } if (!MARK_KINDS.includes(m.k)) err('mark-kind', 'mark ' + i + ': unknown kind "' + m.k + '" (list().parkMarks lists the kinds)', { mark: i });
    for (const c of ['u', 'v', 'y', 'r', 'face']) if (m[c] !== undefined && !isNum(m[c])) err('mark-arg', 'mark ' + i + ' ' + m.k + ': ' + c + ' is not a number', { mark: i });
    if (isNum(m.u) && isNum(m.v) && (Math.abs(m.u) > rec.A + 0.01 || Math.abs(m.v) > rec.B + 0.01)) err('outside', 'mark ' + i + ' ' + m.k + ' at [' + m.u + ', ' + m.v + '] is outside the park', { mark: i, at: [m.u, m.v] }); });
  if ((rec.marks || []).length > LIMIT.marks) err('record', 'over ' + LIMIT.marks + ' marks');
  // props: models placed by id, their ride blocks as ops
  const props = []; if ((rec.props || []).length > LIMIT.props) err('record', 'over ' + LIMIT.props + ' props');
  (rec.props || []).forEach((pr, i) => {
    const at = { prop: i }, M = pr && modelOf(pr.id);
    if (!pr || typeof pr !== 'object') { err('prop', 'prop ' + i + ' is not an object', at); return; }
    if (!M) { err('model', 'prop ' + i + ': unknown model id "' + pr.id + '" (list().parkModels lists them)', at); return; }
    if (!isNum(pr.u) || !isNum(pr.v)) { err('prop', 'prop ' + i + ' ' + pr.id + ': u and v must be numbers', at); return; }
    for (const c of ['y', 'rot', 'scale']) if (pr[c] !== undefined && pr[c] !== null && !isNum(pr[c])) { err('prop', 'prop ' + i + ' ' + pr.id + ': ' + c + ' is not a number', at); return; }
    if (pr.scale !== undefined && (pr.scale < 0.25 || pr.scale > 4)) { err('prop', 'prop ' + i + ' ' + pr.id + ': scale ' + pr.scale + ' is outside 0.25 to 4', at); return; }
    const s = pr.scale || 1, ext = Math.max(M.w, M.d) * s / 2;
    if (Math.abs(pr.u) + ext > rec.A + 0.5 || Math.abs(pr.v) + ext > rec.B + 0.5) err('outside', 'prop ' + i + ' ' + pr.id + ' at [' + pr.u + ', ' + pr.v + '] reaches outside the park', Object.assign({ at: [pr.u, pr.v] }, at));
    const keep = JSON.parse(JSON.stringify(pr)); if (pr.breaks !== undefined && !M.breakable) { warn('prop', 'prop ' + i + ' ' + pr.id + ': breaks is only for breakable models, dropped', at); delete keep.breaks; }
    props.push({ i, pr: keep, M });
  });
  if (faults.some(f => f.level === 'error')) return { ok: false, faults, spec: null };
  // the ground under props given no height: the park's own ops, built once without them
  const base = { id: '_parkcheck', name: rec.name || 'park', A: rec.A, B: rec.B, ops, mesh: [], _style: null };
  const P0 = buildPlace(base, true);
  for (const q of props) { const pr = q.pr; if (!isNum(pr.y)) { pr.y = P0 ? r2(evalAt(P0, pr.u, pr.v)) : 0; } const R = propOps(pr, q.M); for (const w of R.warn) warn('prop', 'prop ' + q.i + ' ' + pr.id + ': ' + w, { prop: q.i, at: [pr.u, pr.v] });
    R.ops.forEach((o, j) => { if (R.style[j]) { const S = resolveStyle(R.style[j], mapId); if (S.mat !== undefined || S.tintC !== undefined) style[ops.length] = S; } origin.push({ prop: q.i }); ops.push(o); });
    for (const m of R.mesh) mesh.push(m); }
  const spec = { id: rec.id || 'park', name: rec.name || 'A park', parkMap: mapId, A: rec.A, B: rec.B, ops, mesh, gates, lines: Array.isArray(rec.lines) ? JSON.parse(JSON.stringify(rec.lines)) : [], sizes: rec.sizes || null,
    marks: JSON.parse(JSON.stringify(rec.marks || [])), props: props.map(q => q.pr), area: rec.area !== undefined ? JSON.parse(JSON.stringify(rec.area)) : undefined, _style: style, _origin: origin };
  // what the sim cannot ride: crossings (as designed), then the ride-size rule's leftovers (as the game builds it: warnings, the park still rides)
  const P1 = buildPlace(Object.assign({}, spec, { id: '_parkcheck' }), true);
  if (P1) { overlaps(P1, (c, t, x) => { const o = x.op !== undefined ? origin[x.op] : null; err(c, t, Object.assign({}, x, o && o.prop !== undefined ? { prop: o.prop, op: undefined } : o ? { op: o.op } : {})); });
    for (const p of P1.parts) if (p.u0 < -rec.A - 0.05 || p.u1 > rec.A + 0.05 || p.v0 < -rec.B - 0.05 || p.v1 > rec.B + 0.05) { const o = origin[p.op] || {}; if (!faults.some(f => f.code === 'outside' && f.op === o.op && f.prop === o.prop)) warn('outside', (o.prop !== undefined ? 'prop ' + o.prop : 'op ' + p.op) + ' ' + T_NAME[p.t] + ' reaches outside the park: cut at its edge', Object.assign({ at: [r2((p.u0 + p.u1) / 2), r2((p.v0 + p.v1) / 2)] }, o)); } }
  else err('record', 'the park could not be built');
  const P2 = buildPlace(Object.assign({}, spec, { id: '_parkcheck' }), false);
  if (P2) for (const t of sizeFaults(P2, sizeRules(CRUISE))) warn('size', t + ' (sizeRules at cruise ' + CRUISE + ' m/s)');
  return { ok: !faults.some(f => f.level === 'error'), faults, spec };
}
export const validatePark = (rec, opts) => buildPark(rec, opts).faults;

// a place built from a spec under a scratch id (never on any map's list); null when it cannot be built
function buildPlace(sp, asDesigned) {
  try { const live = placeSpec(sp.id); if (live) { for (const k of Object.keys(live)) delete live[k]; Object.assign(live, sp); }
    return makePlaceFrom(live || sp, { shapeOf: id => MAP_SHAPES.desert[id] || null, asDesigned }); } catch (e) { return null; }
}
const evalAt = (P, u, v) => evalLocal(P, Math.max(-P.A, Math.min(P.A, u)), Math.max(-P.B, Math.min(P.B, v)), MODE_SIM).h;       // the ground of the park's own ops under a point (a wall counts as its top)
// the palette words of a map, for list().parkStyle
export const parkStyle = mapId => styleKeys(mapId || 'desert');
