// Skate places (owner, 29 Nov 2026, with three skating clips: "look at skating environments and how the skater reacts and uses its environments ... clever for each map so it's not
// a bunch of AI slop around the map, mixed, matched and random"). A place is one built spot 90 to 130 m across, a building of the map's own stone whose parts are the skate pieces:
// a drained pool with a shallow and a deep end, an aqueduct's channel, stairs with handrails, ledges, sand banks against walls, quarter pipes at a wall's foot, terraces and their drops.
// Lines run piece to piece and read from the way in. Plan: Library doc "Duel Summoner skate places, map by map".
// Every place is laid square to the world (turned by whole quarter turns, its middle on a whole metre), so its straight edges fall on the block look's 25 cm columns and the sim's
// 1 m cells: stairs, ledges and walls stay crisp in the blocks, and the card meets them where they are drawn.
// Heights come in three modes: BASE is the smooth shape the 2 m ground lattice and the far ground carry (no ledges, walls or columns), SIM is the exact shape of every 1 m cell
// (walls and columns solid, stairs a ramp), VIEW is the exact shape of every 25 cm column (stairs stepped; walls, columns and the kit model are meshes drawn over it).
// Pure from (seed, cell). No Math.sin, cos or sqrt (cosA and sinA are the sim's own series, sqrt a bit-trick Newton root).
import { sstep, cosA, sinA } from '../open/terrain.js';

export const LIP_C = 0.4694716, LIP_S = 0.8829476;       // cos and sin of 62 degrees: every transition (a pool wall, the channel, a quarter) is one arc from its floor up to a 62 degree lip, as the bowls were
const TAU = 6.283185307179586, R4 = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const T_FLAT = 1, T_DISC = 2, T_STAIRS = 3, T_BANK = 4, T_QUARTER = 5, T_POOL = 6, T_CHAN = 7, T_LEDGE = 8, T_WALL = 9, T_RING = 10, T_DRIFT = 11, T_KIT = 12, T_MOUND = 13, T_GROUND = 14, T_SWEEP = 15, T_ROLLER = 16;
export const Z_DECK = 0, Z_LIP = 1, Z_WALL = 2, Z_FLOOR = 3, MODE_BASE = 0, MODE_SIM = 1, MODE_VIEW = 2;
export const KINDS = ['deck', 'lip', 'wall', 'floor'];
export const PART_T = { flat: T_FLAT, disc: T_DISC, stairs: T_STAIRS, bank: T_BANK, quarter: T_QUARTER, pool: T_POOL, chan: T_CHAN, ledge: T_LEDGE, wall: T_WALL, ring: T_RING, drift: T_DRIFT, kit: T_KIT, mound: T_MOUND, ground: T_GROUND, sweep: T_SWEEP, roller: T_ROLLER };       // the kind number of each part (the park checker, src/sim/parkformat.js)
// what a column of a place is made of (the view paints each by the map's palette)
export const MAT = { pave: 1, pave2: 2, step: 3, stone: 4, ledge: 5, pool: 6, chan: 7, sand: 8, soil: 9, terr: 10, metal: 11, wood: 12 };
// the palette's mat names (src/gen/world/palette.js) and the MAT each lays in the sim. Game code, never palette data. MAT is only what a part is made of for its paint: nothing in the sim reads it for riding.
export const SIM_MAT = { paving: MAT.pave, 'worn-paving': MAT.pave2, terrace: MAT.terr, steps: MAT.step, stone: MAT.stone, 'ledge-stone': MAT.ledge, 'pool-tile': MAT.pool, channel: MAT.chan, sand: MAT.sand, 'dark-soil': MAT.soil, metal: MAT.metal, wood: MAT.wood };
export const MAT_NAME = Object.fromEntries(Object.entries(SIM_MAT).map(([k, v]) => [v, k]));
// the places each map builds (owner's plan doc): the desert's three first
import { PARK_FILES } from '../../data/parks/index.js';
import { PROP_FORMS } from '../../data/propForms.gen.js';
// square root from + - * / and a bit-trick start only (gen is pure: the same bits on every machine; the same as gen/world/world.js)
const F64 = new Float64Array(1), I32 = new Int32Array(F64.buffer);
const sqrt = v => { if (!(v > 0)) return 0; F64[0] = v; I32[1] = (I32[1] >> 1) + 0x1FF80000; let x = F64[0]; x = 0.5 * (x + v / x); x = 0.5 * (x + v / x); x = 0.5 * (x + v / x); return 0.5 * (x + v / x); };
export const PLACE_SETS = { dunes: ['baths', 'aqueduct', 'temple'] };
export const PLACE_NAMES = { baths: 'The Drained Baths', aqueduct: 'The Aqueduct Run', temple: 'The Temple Steps' };
const smax = (a, b, k) => { const h = Math.max(0, Math.min(1, 0.5 + 0.5 * (a - b) / k)); return b + (a - b) * h + k * h * (1 - h); };       // a smooth union of pool lobes: no sharp inside corner where two circles meet

// ---- the sweep: a quarter pipe laid along a path of points (open, or a closed loop), the same one arc from its foot to its lip as a quarter, the coping along the path.
// The path is the coping line. Its corners are rounded (a fillet at each point), so the coping is one smooth curve and the wall is the same arc at every point of it: the height
// at a point is the quarter's profile at its distance from that curve (on the facing side: the transition, out to its run w; behind: the deck at the lip's height, deck metres wide).
// A corner whose inside is the floor is rounded to at least the run and a metre more, so the foot of the wall is a curve, never a crease ("the inner floor is smooth"); a fillet's
// tangent never reaches past half of the shorter side next to it. A closed loop has no seam: its curve is one cycle of pieces, its heights wrap round it and its coping is one grind line.
// Open ends within SNAP m of each other are welded into one point (a closed loop). o.wall: an invisible wall standing over the coping, to the sim only (a sky arena ringed by pipes).
const PI = 3.141592653589793, HALFPI = 1.5707963267948966;
const atanP = x => { const x2 = x * x; return x * (0.9998660 + x2 * (-0.3302995 + x2 * (0.1801410 + x2 * (-0.0851330 + x2 * 0.0208351)))); };       // atan on -1..1 (a polynomial: the same bits everywhere)
const atan2A = (y, x) => { const ax = x < 0 ? -x : x, ay = y < 0 ? -y : y; if (ax === 0 && ay === 0) return 0; let a = ax >= ay ? atanP(ay / ax) : HALFPI - atanP(ax / ay); if (x < 0) a = PI - a; return y < 0 ? -a : a; };
export const SWEEP = { snap: 2, fenceH: 30, fence0: 0.35, fence1: 1.2, cell: 4, deck: 3, rMin: 1, edgeR: 2 };       // fence0..fence1: the invisible wall's band behind the coping (m); rMin: a fillet whose inside is the floor is at least the run plus this
// the profiles of the one path system (owner's smart sweeps, 2 Dec): each a cross-section laid square to the path's curve at every point. quarter: the sweep's arc up to its lip (the path is the coping);
// kicker: the same arc to a low launch lip (32 degrees), no deck behind it by default; bank: a straight (eased) slope up to its crest (the path), a deck behind it; funbox: a closed outline, banks down its
// outside and one level deck inside; ledge, wall, stairs: a band of wide metres centred on the path (a block, a wall to ride, a flight of steps climbing along it); rail: a standing grind rail along it
export const SWEEP_PROFILES = ['quarter', 'kicker', 'bank', 'funbox', 'ledge', 'wall', 'stairs', 'rail'];
export const PATH_DEF = { kickC: 0.8480481, kickS: 0.5299193, bankK: 2.2, bankC: 0.7, wide: { ledge: 1, wall: 1, stairs: 6, rail: 0.2 }, rise: 0.3, railY: 0.9, bandR: 0.25 };       // (a bank's run: 2.2 H + 0.7 m, the game's own banks from 0.9 m over 3 m to 4.5 m over 10.5 m)
const BAND = { ledge: 1, wall: 1, stairs: 1, rail: 1 };
const swProf = (S, H) => { if (S.pro === 'bank' || S.pro === 'funbox') return { R: 0, w: S.run > 0 ? S.run : PATH_DEF.bankK * H + PATH_DEF.bankC, H }; if (S.band) return { R: 0, w: S.wide / 2, H };
  if (S.R0 > 0) { const R = S.R0, h = H < R ? H : R; return { R, w: sqrt(h * (2 * R - h)), H: h }; } const R = H / (1 - S.lc); return { R, w: R * S.ls, H }; };
// the path as points { u, v, h, r }: objects { u, v, h, r } or arrays [u, v, h?, r?]; consecutive repeats dropped; ends within SNAP m welded (closed)
export function sweepPath(pts, closed, H0, noWeld) {
  const P = []; for (const q of pts || []) { const a = Array.isArray(q) ? { u: q[0], v: q[1], h: q[2], r: q[3] } : q && typeof q === 'object' ? { u: q.u, v: q.v, h: q.h, r: q.r } : null; if (!a || !(a.u === a.u && a.v === a.v) || typeof a.u !== 'number' || typeof a.v !== 'number') continue;
    const o = { u: a.u, v: a.v, hg: typeof a.h === 'number' && a.h > 0, h: typeof a.h === 'number' && a.h > 0 ? a.h : H0, r: typeof a.r === 'number' && a.r >= 0 ? a.r : undefined }; const L = P[P.length - 1]; if (L && (L.u - o.u) * (L.u - o.u) + (L.v - o.v) * (L.v - o.v) < 0.0025) continue; P.push(o); }
  let snapped = 0; if (P.length >= 3) { const a = P[0], b = P[P.length - 1], d = sqrt((a.u - b.u) * (a.u - b.u) + (a.v - b.v) * (a.v - b.v)); if (d < 0.05) { P.pop(); closed = true; } else if (!closed && !noWeld && d <= SWEEP.snap) { a.u = (a.u + b.u) / 2; a.v = (a.v + b.v) / 2; a.h = (a.h + b.h) / 2; P.pop(); closed = true; snapped = d; } }
  return { P, closed: !!closed && P.length >= 3, snapped };
}
// everything a sweep is made of, in the place's frame: { prims, cope, grid, ... } (o: { lip, R, deck, side, wall, r }); faults: what was changed to make it ride (for the validator)
export function sweepBuild(pts, closed0, y0, H0, o) {
  o = o || {}; const pro = SWEEP_PROFILES.includes(o.profile) ? o.profile : 'quarter', band = BAND[pro] ? 1 : 0;
  const W = sweepPath(pts, closed0, H0, pro === 'stairs'), P = W.P, n = P.length; let closed = W.closed;
  const S = { y0, closed, snapped: W.snapped, prims: [], cope: [], faults: [], H0, pro, band, deck: o.deck >= 0 ? o.deck : pro === 'quarter' || pro === 'bank' ? SWEEP.deck : 0, fence: pro === 'quarter' && o.wall ? (o.wall === true || o.wall === 1 ? SWEEP.fenceH : +o.wall) : 0,
    wide: o.wide > 0 ? o.wide : PATH_DEF.wide[pro] || 1, run: o.run > 0 ? o.run : 0, ease: o.ease >= 0 && o.ease <= 3 ? o.ease | 0 : 1, rise: o.rise > 0 ? o.rise : PATH_DEF.rise };
  S.R0 = (pro === 'quarter' || pro === 'kicker') && o.R > 0 ? o.R : 0; S.lc = o.lip ? o.lip[0] : pro === 'kicker' ? PATH_DEF.kickC : LIP_C; S.ls = o.lip ? o.lip[1] : pro === 'kicker' ? PATH_DEF.kickS : LIP_S;
  if (n < 2) { S.empty = true; return S; }
  if (pro === 'funbox') { if (!closed) S.faults.push({ code: 'open', text: 'a funbox is a closed outline: its ends are ' + r2s(sqrt((P[0].u - P[n - 1].u) * (P[0].u - P[n - 1].u) + (P[0].v - P[n - 1].v) * (P[0].v - P[n - 1].v))) + ' m apart (close it, or bring them within ' + SWEEP.snap + ' m)' });
    else if (P.some(q => q.hg && Math.abs(q.h - H0) > 1e-9)) S.faults.push({ code: 'level', text: 'a funbox\'s top is level: its points\' own heights are not used (H ' + r2s(H0) + ' m)' }); for (const q of P) q.h = H0; S.fill = closed; }
  if (pro === 'stairs') { if (closed) { S.faults.push({ code: 'closed', text: 'stairs cannot be a closed loop (they climb from one end to the other)' }); closed = S.closed = false; }       // the stairs climb from the first point (h if given, else the floor) to the last (h if given, else H); a point with no h lies on the straight climb between its neighbours that have one
    const L = [0]; for (let i = 1; i < n; i++) L.push(L[i - 1] + sqrt((P[i].u - P[i - 1].u) * (P[i].u - P[i - 1].u) + (P[i].v - P[i - 1].v) * (P[i].v - P[i - 1].v)));
    if (!P[0].hg) P[0].h = 0; if (!P[n - 1].hg) P[n - 1].h = H0; const K = []; for (let i = 0; i < n; i++) if (i === 0 || i === n - 1 || P[i].hg) K.push(i);
    for (let k = 0; k + 1 < K.length; k++) { const i0 = K[k], i1 = K[k + 1]; for (let i = i0 + 1; i < i1; i++) P[i].h = P[i0].h + (P[i1].h - P[i0].h) * (L[i] - L[i0]) / (L[i1] - L[i0] || 1); }
    const dh = P[n - 1].h - P[0].h, ns = Math.max(1, Math.round((dh < 0 ? -dh : dh) / S.rise)); S.st0 = P[0].h; S.stRise = dh === 0 ? S.rise : (dh < 0 ? -dh : dh) / ns; S.steps = ns; }
  for (const q of P) q.pf = swProf(S, q.h); S.varH = P.some(q => Math.abs(q.pf.H - P[0].pf.H) > 1e-9); S.p0 = P[0].pf;
  let wMax = 0; for (const q of P) if (q.pf.w > wMax) wMax = q.pf.w; S.wMax = wMax;
  // the facing side: +1 left of the path, -1 right. inner: the inside of a loop (or of an open path's overall bend), outer the other side
  let area = 0, turnSum = 0; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; area += a.u * b.v - b.u * a.v; }
  const dirOf = (a, b) => { const du = b.u - a.u, dv = b.v - a.v, L = sqrt(du * du + dv * dv); return { u: du / L, v: dv / L, L }; };
  const segs = []; for (let i = 0; i < (closed ? n : n - 1); i++) segs.push(dirOf(P[i], P[(i + 1) % n]));
  for (let i = 1; i < segs.length; i++) { const a = segs[i - 1], b = segs[i]; turnSum += atan2A(a.u * b.v - a.v * b.u, a.u * b.u + a.v * b.v); }
  const inner = closed ? (area >= 0 ? 1 : -1) : (turnSum >= 0 ? 1 : -1), side = pro === 'funbox' ? 'outer' : band ? 'left' : o.side || 'inner', fs = side === 'left' ? 1 : side === 'right' ? -1 : side === 'outer' ? -inner : inner; S.fs = fs; S.side = side;
  // corners: a fillet at each inner point (every point of a loop): tangent length t = r tan(turn/2), r at least the run + rMin where the floor is the inside of the bend, t at most half the shorter side
  const C = []; for (let i = 0; i < n; i++) { if (!closed && (i === 0 || i === n - 1)) { C.push(null); continue; }
    const din = segs[(i - 1 + segs.length) % segs.length], dout = segs[i % segs.length], cr = din.u * dout.v - din.v * dout.u, dt = din.u * dout.u + din.v * dout.v;
    if (dt < -0.9995) { S.faults.push({ code: 'reverse', i, text: 'the path doubles back on itself at point ' + i }); C.push(null); continue; }
    if (cr < 1e-6 && cr > -1e-6) { C.push(null); continue; }
    const tanH = (cr < 0 ? -cr : cr) / (1 + dt), turn = cr > 0 ? 1 : -1, insideFloor = !band && turn === fs, w = P[i].pf.w, wb = band && pro !== 'rail';       // (wb: a band's inside edge, half its width from the path, must not cross itself)
    const want = P[i].r !== undefined ? P[i].r : o.r > 0 ? o.r : insideFloor ? w + SWEEP.rMin + 1 : wb ? Math.max(SWEEP.edgeR, w + 1) : SWEEP.edgeR, rMin = insideFloor ? w + SWEEP.rMin : wb ? w + PATH_DEF.bandR : 0.3;
    let r = want < rMin ? rMin : want; if (want < rMin - 0.01 && P[i].r !== undefined) S.faults.push({ code: 'raised', i, text: 'corner at point ' + i + ': radius ' + r2s(want) + ' m raised to ' + r2s(r) + (wb ? ' m (half its width ' + r2s(w) + ' m and ' + PATH_DEF.bandR + ' m), so its inside edge has no crease' : ' m (the run ' + r2s(w) + ' m and ' + SWEEP.rMin + ' m), so the floor curves round it') });
    const endIn = !closed && i - 1 === 0, endOut = !closed && i + 1 === n - 1, tMax = Math.min(din.L * (endIn ? 0.95 : 0.5), dout.L * (endOut ? 0.95 : 0.5));
    if (r * tanH > tMax) { r = tMax / tanH; if (insideFloor && r < w + 0.05) S.faults.push({ code: 'pinch', i, text: 'corner at point ' + i + ': the sides beside it are too short for a ' + r2s(w + SWEEP.rMin) + ' m fillet; rounded to ' + r2s(r) + ' m, under the run ' + r2s(w) + ' m: the floor creases there' });
      else if (wb && r < w + 0.05) S.faults.push({ code: 'pinch', i, text: 'corner at point ' + i + ': the sides beside it are too short for a ' + r2s(w + PATH_DEF.bandR) + ' m corner; rounded to ' + r2s(r) + ' m, under half its width ' + r2s(w) + ' m: its inside edge creases there' }); }
    const t = r * tanH, nu = -din.v * turn, nv = din.u * turn, Ti = { u: P[i].u - din.u * t, v: P[i].v - din.v * t }, To = { u: P[i].u + dout.u * t, v: P[i].v + dout.v * t }, c = { u: Ti.u + nu * r, v: Ti.v + nv * r };
    C.push({ r, t, turn, th: 2 * atan2A(tanH, 1), Ti, To, c, din, dout }); }
  // the pieces in order along the path, each with its start s0 along the path: a straight between corners, then the corner's arc
  let s = 0; const prims = S.prims, station = [];
  const addSeg = (a, b) => { const du = b.u - a.u, dv = b.v - a.v, L = sqrt(du * du + dv * dv); if (L < 1e-6) return; prims.push({ k: 0, a, b, tu: du / L, tv: dv / L, L, s0: s }); s += L; };
  const addArc = (q, i) => { const d0u = (q.Ti.u - q.c.u) / q.r, d0v = (q.Ti.v - q.c.v) / q.r, d1u = (q.To.u - q.c.u) / q.r, d1v = (q.To.v - q.c.v) / q.r, L = q.r * q.th; station.push([s + L / 2, P[i].pf.H]); prims.push({ k: 1, a: q.Ti, b: q.To, cu: q.c.u, cv: q.c.v, r: q.r, turn: q.turn, d0u, d0v, d1u, d1v, th: q.th, L, s0: s }); s += L; };
  const startOf = i => (C[i] ? C[i].To : P[i]), endOf = i => (C[i] ? C[i].Ti : P[i]);
  if (closed) { for (let i = 0; i < n; i++) { const j = (i + 1) % n; if (!C[i]) station.push([s, P[i].pf.H]); addSeg(startOf(i), endOf(j)); if (C[j]) addArc(C[j], j); } }
  else { station.push([0, P[0].pf.H]); for (let i = 0; i < n - 1; i++) { if (i > 0 && !C[i]) station.push([s, P[i].pf.H]); addSeg(startOf(i), endOf(i + 1)); if (C[i + 1]) addArc(C[i + 1], i + 1); } station.push([s, P[n - 1].pf.H]); }
  S.len = s; station.sort((a, b) => a[0] - b[0]); S.station = station;
  // the coping: short pieces along the whole curve (a grind line the card follows round), the last piece of a loop ending on the first one's start
  const at = (pr, f) => { if (pr.k === 0) return { u: pr.a.u + (pr.b.u - pr.a.u) * f, v: pr.a.v + (pr.b.v - pr.a.v) * f }; if (f <= 0) return pr.a; if (f >= 1) return pr.b; const ph = pr.th * f * pr.turn, cs = cosA(ph), sn = sinA(ph); return { u: pr.cu + (pr.d0u * cs - pr.d0v * sn) * pr.r, v: pr.cv + (pr.d0v * cs + pr.d0u * sn) * pr.r }; };
  const pts2 = []; for (const pr of prims) { const m = pr.k === 0 ? Math.max(1, Math.ceil(pr.L / 2)) : Math.max(1, Math.ceil(Math.max(pr.th / 0.21, pr.L / 1.5))); for (let k = 0; k < m; k++) { const q = at(pr, k / m); pts2.push({ u: q.u, v: q.v, s: pr.s0 + pr.L * k / m }); } }
  if (closed) pts2.push(pts2[0]); else { const e = prims[prims.length - 1].b; pts2.push({ u: e.u, v: e.v, s: S.len }); }
  for (let k = 0; k + 1 < pts2.length; k++) { const a = pts2[k], b = pts2[k + 1], ya = y0 + swH(S, a.s), yb = y0 + swH(S, b.s), du = b.u - a.u, dv = b.v - a.v, L = sqrt(du * du + dv * dv) || 1;
    S.cope.push({ a: [a.u, ya, a.v], b: [b.u, yb, b.v], ou: (dv / L) * S.fs, ov: (-du / L) * S.fs, L }); }       // (ou, ov: the way out over the lip, from the wall to the deck)
  // the lookup grid: each cell lists the pieces within reach of it, so a point reads only its near pieces
  const reach = Math.max(wMax, S.deck, S.fence ? SWEEP.fence1 : 0) + 0.25; S.reach = reach;
  let u0 = 1e9, v0 = 1e9, u1 = -1e9, v1 = -1e9; for (const q of pts2) { if (q.u < u0) u0 = q.u; if (q.u > u1) u1 = q.u; if (q.v < v0) v0 = q.v; if (q.v > v1) v1 = q.v; }
  S.u0 = u0 - reach; S.v0 = v0 - reach; S.u1 = u1 + reach; S.v1 = v1 + reach; const G = SWEEP.cell; S.gn = Math.max(1, Math.ceil((S.u1 - S.u0) / G)); S.gm = Math.max(1, Math.ceil((S.v1 - S.v0) / G)); S.grid = [];
  const far = reach + G * 0.7072 + 0.01;
  for (let j = 0; j < S.gm; j++) for (let i = 0; i < S.gn; i++) { const cu = S.u0 + (i + 0.5) * G, cv = S.v0 + (j + 0.5) * G, L = [];
    prims.forEach((pr, k) => { let d; if (pr.k === 0) { let f = ((cu - pr.a.u) * pr.tu + (cv - pr.a.v) * pr.tv) / pr.L; f = f < 0 ? 0 : f > 1 ? 1 : f; const qu = pr.a.u + (pr.b.u - pr.a.u) * f - cu, qv = pr.a.v + (pr.b.v - pr.a.v) * f - cv; d = sqrt(qu * qu + qv * qv); } else { const qu = cu - pr.cu, qv = cv - pr.cv, rr = sqrt(qu * qu + qv * qv); d = rr > pr.r ? rr - pr.r : pr.r - rr; }
      if (d <= far) L.push(k); }); S.grid.push(L); }
  // where the walls meet across the floor (a loop too small for its run, or two legs too close): the foot of each piece checked against the rest of the path
  S.dig = pro === 'quarter' && closed && !!o.dig;       // a bowl dug into the ground: a closed quarter whose whole inside is its floor (y0 under the ground), its deck the ground at the coping
  if (S.fill || S.dig) S.poly = pts2.map(q => [q.u, q.v]);
  if (!band) for (const pr of prims) { const m = at(pr, 0.5); if (!sweepNear(S, m.u, m.v)) continue; const fu = m.u + SWQ.nu * S.wMax * 0.98, fv = m.v + SWQ.nv * S.wMax * 0.98, g = sweepNear(S, fu, fv); if (g && g.d < S.wMax * 0.98 - 0.15) { S.faults.push({ code: 'tight', text: 'the wall at [' + r2s(m.u) + ', ' + r2s(m.v) + '] meets another part of the same sweep across its floor (the walls need ' + r2s(2 * S.wMax) + ' m between them)', at: [r2s(m.u), r2s(m.v)] }); break; } }
  return S;
}
const r2s = v => Math.round(v * 100) / 100;
// the lip height of a sweep at s along its path (linear between its points' heights; a loop wraps round)
function swH(S, s) {
  if (!S.varH) return S.p0.H; const T = S.station, n = T.length, lerp = (a, b, x) => a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0] || 1);
  if (S.closed) { const L = S.len; s = ((s % L) + L) % L; if (s < T[0][0]) return lerp([T[n - 1][0] - L, T[n - 1][1]], T[0], s); if (s >= T[n - 1][0]) return lerp(T[n - 1], [T[0][0] + L, T[0][1]], s); }
  else { if (s <= T[0][0]) return T[0][1]; if (s >= T[n - 1][0]) return T[n - 1][1]; }
  for (let i = 1; i < n; i++) if (s <= T[i][0]) return lerp(T[i - 1], T[i], s); return T[n - 1][1];
}
// the nearest point of a sweep's curve to (u, v), read where the foot of the perpendicular falls inside a piece: SWQ { d (signed: + on the facing side), s (along the path), nu, nv (the way to the facing side) }, or null
const SWQ = { d: 0, s: 0, nu: 0, nv: 0, H: 0, R: 0, w: 0, wnu: 0, wnv: 0 };       // (wnu, wnv, H, R, w: written only by the sweep that wins a point in evalLocal)
export function sweepNear(S, u, v) {
  if (S.empty || u < S.u0 || u > S.u1 || v < S.v0 || v > S.v1) return null; const G = SWEEP.cell, i = Math.min(S.gn - 1, Math.floor((u - S.u0) / G)), j = Math.min(S.gm - 1, Math.floor((v - S.v0) / G)), L = S.grid[j * S.gn + i];
  let best = 1e9, bk = -1, bsd = 0, bf = 0, bnu = 0, bnv = 0;
  for (let n = 0; n < L.length; n++) { const pr = S.prims[L[n]];
    if (pr.k === 0) { const qu = u - pr.a.u, qv = v - pr.a.v, f = qu * pr.tu + qv * pr.tv; if (f < -1e-7 || f > pr.L + 1e-7) continue; const sd = pr.tu * qv - pr.tv * qu, ad = sd < 0 ? -sd : sd; if (ad < best) { best = ad; bk = L[n]; bsd = sd; bf = f; bnu = -pr.tv; bnv = pr.tu; } }
    else { const qu = u - pr.cu, qv = v - pr.cv, t = pr.turn; if ((pr.d0u * qv - pr.d0v * qu) * t < -1e-9 || (qu * pr.d1v - qv * pr.d1u) * t < -1e-9) continue; const rr = sqrt(qu * qu + qv * qv); if (rr < 1e-9) continue; const ad = rr > pr.r ? rr - pr.r : pr.r - rr;
      if (ad < best) { best = ad; bk = L[n]; bsd = t * (pr.r - rr); bf = -1; bnu = -t * qu / rr; bnv = -t * qv / rr; } } }       // (left of a left turn is toward the centre)
  if (bk < 0 || best > S.reach) return null; const pr = S.prims[bk];
  SWQ.d = S.fs * bsd; SWQ.nu = S.fs * bnu; SWQ.nv = S.fs * bnv;
  SWQ.s = !S.varH ? 0 : pr.k === 0 ? pr.s0 + bf : pr.s0 + pr.r * atan2A((pr.d0u * (v - pr.cv) - pr.d0v * (u - pr.cu)) * pr.turn, pr.d0u * (u - pr.cu) + pr.d0v * (v - pr.cv));
  return SWQ;
}
// is (u, v) on a sweep's wall (between its foot and its lip)? (the park checker's crossings)
export function sweepBandAt(p, u, v) { const S = p.sw; if (S.pro === 'rail' || S.pro === 'ledge') return false; const q = sweepNear(S, u, v); if (!q) return false; if (S.band) return q.d > -S.p0.w + 0.05 && q.d < S.p0.w - 0.05;       // (a ledge or a rail claims nothing: it may stand by anything; a wall or stairs their band)
  const pf = S.varH ? swProf(S, swH(S, q.s)) : S.p0; return q.d > 0.05 && q.d < pf.w - 0.05; }
// is (u, v) inside a closed path's curve (a funbox's deck)? the crossings of a ray to +u with its curve
export function sweepInside(S, u, v) { const Q = S.poly; if (!Q || u < S.u0 || u > S.u1 || v < S.v0 || v > S.v1) return false; let c = false; for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) { const a = Q[i], b = Q[j]; if ((a[1] > v) !== (b[1] > v) && u < (b[0] - a[0]) * (v - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
// a flight of path stairs as the view draws it: the climb's height h rounded up to the next step's top (the sim rides the line of the nosings)
const stairQ = (S, h) => S.st0 + S.stRise * Math.ceil((h - S.st0) / S.stRise - 1e-6);
// a non-quarter profile's height at signed distance dd from the path (+ on the facing side), lip height Hh: { h over y0, top: 1 on its deck or top } or null where it adds nothing
function pathProfile(S, pf, dd, Hh, mode) {
  const pro = S.pro, PP = PATH_PT;
  if (S.band) { if (dd < -pf.w || dd > pf.w || pro === 'rail') return null; if (pro === 'stairs') { PP.h = mode === MODE_VIEW ? stairQ(S, Hh) : Hh; PP.top = 1; return PP; } if (mode === MODE_BASE) return null; PP.h = Hh; PP.top = 1; return PP; }
  if (dd >= 0 && dd <= pf.w) { if (pro === 'kicker') { const x = pf.w - dd; PP.h = pf.R - sqrt(pf.R * pf.R - x * x); } else PP.h = Hh * (S.ease ? bankEase(S.ease, 1 - dd / pf.w) : 1 - dd / pf.w); PP.top = 0; return PP; }
  if (dd < 0 && (dd >= -S.deck || S.fill)) { PP.h = Hh; PP.top = 1; return PP; }
  return null;
}
const PATH_PT = { h: 0, top: 0 };

// ---- the piece kit: every part is laid in the place's own frame (u along, v across, heights over the deck)
function kitOf() {
  const parts = [], mesh = [], rails = [], solids = [], lines = [];
  const R = (t, u0, v0, u1, v1, o) => { const p = Object.assign({ t, u0: Math.min(u0, u1), v0: Math.min(v0, v1), u1: Math.max(u0, u1), v1: Math.max(v0, v1) }, o); parts.push(p); return p; };
  const K = {
    parts, mesh, rails, solids, lines,
    flat: (u0, v0, u1, v1, y, mat) => R(T_FLAT, u0, v0, u1, v1, { y, mat: mat || MAT.pave }),
    // a height grid laid as the floor (a park's ground: { step, nu, nv, h } from its south-west corner u0, v0, h row-major), y added; bilinear between its points, 0 past its last row
    ground: (u0, v0, step, nu, nv, h, y, mat) => R(T_GROUND, u0, v0, u0 + (nu - 1) * step, v0 + (nv - 1) * step, { gu: u0, gv: v0, step, nu, nv, h, y: y || 0, mat: mat || MAT.sand }),
    disc: (cu, cv, r, y, mat) => R(T_DISC, cu - r, cv - r, cu + r, cv + r, { cu, cv, r2: r * r, y, mat: mat || MAT.pave }),
    // stairs: ax 0 runs along u, 1 along v; dir +1 climbs toward +ax. n steps from y0 to y1 (each riser a whole number of 6 cm blocks)
    stairs: (u0, v0, u1, v1, ax, dir, y0, y1, n) => R(T_STAIRS, u0, v0, u1, v1, { ax, dir, y0, y1, n, rise: (y1 - y0) / n, mat: MAT.step }),
    // a bank: a straight slope; taper (m) rounds its two ends down to y0 (a sand drift); add: it only ever raises the ground (a cheek wall on a stair)
    bank: (u0, v0, u1, v1, ax, dir, y0, y1, o) => R(T_BANK, u0, v0, u1, v1, Object.assign({ ax, dir, y0, y1, taper: 0, add: false, mat: MAT.stone }, o)),
    // a quarter pipe: one arc from y0 rising toward +ax (dir) to a 62 degree lip H higher; its run along the axis is fixed by H
    // (o.R with o.lip [cos, sin]: a transition of that radius up to a lip of that angle, so a mini ramp stops at 50 degrees and a vert ramp runs to 85; its height then follows from the two)
    quarter: (u0, v0, u1, v1, ax, dir, y0, H0, o) => { const lc = o && o.lip ? o.lip[0] : LIP_C, ls = o && o.lip ? o.lip[1] : LIP_S, Rr = o && o.R ? o.R : H0 / (1 - lc), H = Rr * (1 - lc), w = Rr * ls, lo = ax === 0 ? (dir > 0 ? u0 : u1 - w) : (dir > 0 ? v0 : v1 - w), ex = o && o.R, a0 = ax === 0 ? u0 : v0, a1 = ax === 0 ? u1 : v1, q0 = ex ? (dir > 0 ? a1 - w : a0) : lo, q1 = ex ? (dir > 0 ? a1 : a0 + w) : lo + w;       // (given a radius, the lip is the edge handed in, to the bit: two quarters back to back share their crest with no slot)
      return ax === 0 ? R(T_QUARTER, q0, v0, q1, v1, { ax, dir, y0, H, R: Rr, w, mat: (o && o.mat) || MAT.stone, edge: (o && o.edge) || 0, arc: (o && o.arc) || 0, ext: (o && o.ext) || 0 }) : R(T_QUARTER, u0, q0, u1, q1, { ax, dir, y0, H, R: Rr, w, mat: (o && o.mat) || MAT.stone, edge: (o && o.edge) || 0, arc: (o && o.arc) || 0, ext: (o && o.ext) || 0 }); },
    // (o.arc: the card rides this transition along its arc, at its own speed over the curve, so a lip at 90 degrees is climbed to the top and left straight up; o.ext: a straight vertical section of that many metres between the top of the arc and the coping, the deck behind it that much higher)
    // a pool: lobes [cu, cv, r] in a smooth union, its lip at y0, ds deep at the shallow point and dd at the deep point
    pool: (C, y0, ds, dd, a, b, k, lip, arc) => { let u0 = 1e9, v0 = 1e9, u1 = -1e9, v1 = -1e9; for (const c of C) { u0 = Math.min(u0, c[0] - c[2] - (c[3] || 0)); v0 = Math.min(v0, c[1] - c[2] - (c[4] || 0)); u1 = Math.max(u1, c[0] + c[2] + (c[3] || 0)); v1 = Math.max(v1, c[1] + c[2] + (c[4] || 0)); }
      const du = b[0] - a[0], dv = b[1] - a[1]; return R(T_POOL, u0, v0, u1, v1, { C, y0, ds, dd, au: a[0], av: a[1], du, dv, il2: 1 / Math.max(1e-6, du * du + dv * dv), k: k || 3.5, lc: lip ? lip[0] : LIP_C, ls: lip ? lip[1] : LIP_S, arc: arc || 0, mat: MAT.pool }); },       // (lip [cos, sin]: the angle its walls reach at the coping, 62 degrees when not given; arc: its walls are ridden along their arcs, as a quarter's)
    // a channel (an aqueduct): along ax from a0 to a1, centred on c across, B from the middle to each lip, wall thick, D deep; F: [[a, floor], ...]; notch: a gap in one wall {s, a0, a1}
    chan: (ax, a0, a1, c, B, wall, D, F, notch) => { const Rr = D / (1 - LIP_C), w = Rr * LIP_S; return ax === 0 ? R(T_CHAN, a0, c - B - wall, a1, c + B + wall, { ax, a0, a1, c, B, wall, D, Ra: Rr, w, F, notch: notch || null, mat: MAT.chan, matTop: MAT.stone }) : R(T_CHAN, c - B - wall, a0, c + B + wall, a1, { ax, a0, a1, c, B, wall, D, Ra: Rr, w, F, notch: notch || null, mat: MAT.chan, matTop: MAT.stone }); },
    ledge: (u0, v0, u1, v1, y, mat) => R(T_LEDGE, u0, v0, u1, v1, { y, mat: mat || MAT.ledge }),
    wall: (u0, v0, u1, v1, y) => R(T_WALL, u0, v0, u1, v1, { y, mat: MAT.stone }),
    ring: (cu, cv, ri, ro, y, box) => { const b = box || [cu - ro, cv - ro, cu + ro, cv + ro]; return R(T_RING, b[0], b[1], b[2], b[3], { cu, cv, ri2: ri * ri, ro2: ro * ro, y, mat: MAT.stone }); },
    drift: (cu, cv, ru, rv, y0, H) => R(T_DRIFT, cu - ru, cv - rv, cu + ru, cv + rv, { cu, cv, ru, rv, y0, H, mat: MAT.sand }),
    // a mound: a level top (u0..v1) H over y0 with a sloped skirt on each side, runs [west, east, south, north] in metres (0: a sheer face); the skirts meet in hips, so a start deck with its roll-in and
    // side banks, a pyramid or a funbox is one piece with no inside corner to be caught in. It only ever raises the ground. o.ease as a bank's (default 1: foot and crest both rounded)
    mound: (u0, v0, u1, v1, y0, H, runs, o) => R(T_MOUND, u0 - runs[0], v0 - runs[2], u1 + runs[1], v1 + runs[3], Object.assign({ cu0: u0, cv0: v0, cu1: u1, cv1: v1, y0, H, runs, ease: 1, mat: MAT.stone, matTop: MAT.pave2 }, o)),
    kit: (id, sh, cu, cv, kr, y, s) => { const [kc, ks] = R4[kr & 3], u0 = cu + Math.min(...[[sh.x0, sh.z0], [sh.x0 + sh.w, sh.z0], [sh.x0, sh.z0 + sh.d], [sh.x0 + sh.w, sh.z0 + sh.d]].map(([px, pz]) => px * kc - pz * ks)), u1 = cu + Math.max(...[[sh.x0, sh.z0], [sh.x0 + sh.w, sh.z0], [sh.x0, sh.z0 + sh.d], [sh.x0 + sh.w, sh.z0 + sh.d]].map(([px, pz]) => px * kc - pz * ks)),
      v0 = cv + Math.min(...[[sh.x0, sh.z0], [sh.x0 + sh.w, sh.z0], [sh.x0, sh.z0 + sh.d], [sh.x0 + sh.w, sh.z0 + sh.d]].map(([px, pz]) => px * ks + pz * kc)), v1 = cv + Math.max(...[[sh.x0, sh.z0], [sh.x0 + sh.w, sh.z0], [sh.x0, sh.z0 + sh.d], [sh.x0 + sh.w, sh.z0 + sh.d]].map(([px, pz]) => px * ks + pz * kc));
      const me = { k: 'kit', id, u: cu, v: cv, kr, y }; if (s > 0 && s !== 1) me.s = s; mesh.push(me); return R(T_KIT, u0, v0, u1, v1, { id, sh, cu, cv, kc, ks, y }); },
    // a park prop ridden as its own ground (src/data/propForms.gen.js): its height grid at any turn (rot degrees) and scale; the sim only, the prop draws itself (a dune, ripples, a pool, a low slab)
    form: (id, sh, cu, cv, rot, y, s) => { const a = rot * 0.017453292519943295, kc = cosA(a), ks = sinA(a), S = s > 0 ? s : 1, C = [[sh.x0, sh.z0], [sh.x0 + sh.w, sh.z0], [sh.x0, sh.z0 + sh.d], [sh.x0 + sh.w, sh.z0 + sh.d]], U = C.map(([px, pz]) => (px * kc - pz * ks) * S), V = C.map(([px, pz]) => (px * ks + pz * kc) * S);
      return R(T_KIT, cu + Math.min(...U), cv + Math.min(...V), cu + Math.max(...U), cv + Math.max(...V), { id, sh, cu, cv, kc, ks, y, s: S }); },
    // a sweep: a quarter laid along a path of points (sweepBuild above). pts [[u, v, h?, r?] or { u, v, h, r }, ...]; closed 0/1; y0 the floor at its foot; H its lip height (a point's h overrides);
    // R the arc's radius (0: from H and the lip angle); lip [cos, sin] (62 degrees when not given); deck the deck's width behind the coping; side inner | outer | left | right;
    // o: { mat, matTop, arc (default 1: ridden along its arc, as the editor's quarters), wall (true or metres: an invisible wall over the coping, to the sim only), r (corner radius) }
    sweep: (pts, closed, y0, H, Rr, lip, deck, side, o) => { o = o || {}; const S = sweepBuild(pts, !!closed, y0 || 0, H > 0 ? H : 3, { R: Rr, lip, deck, side, wall: o.wall, r: o.r, dig: o.dig, profile: o.profile, wide: o.wide, run: o.run, ease: o.ease, rise: o.rise }); if (S.empty) return null;
      const pro = S.pro, M0 = { quarter: MAT.pool, kicker: MAT.stone, bank: MAT.stone, funbox: MAT.stone, ledge: MAT.ledge, wall: MAT.stone, stairs: MAT.step, rail: MAT.stone }[pro];
      const p = R(T_SWEEP, S.u0, S.v0, S.u1, S.v1, { sw: S, y0: y0 || 0, mat: o.mat || M0, matTop: o.matTop || MAT.pave2, arc: pro !== 'quarter' ? 0 : o.arc === undefined ? 1 : o.arc ? 1 : 0, fence: S.fence });
      const Y = y0 || 0, L3 = (c, dy) => [[c.a[0], c.a[1] + dy, c.a[2]], [c.b[0], c.b[1] + dy, c.b[2]]];
      if (pro === 'quarter') for (const c of S.cope) K.rail(...L3(c, 0.16), 'coping');
      else if (pro === 'ledge' || ((pro === 'bank' || pro === 'kicker' || pro === 'funbox') && o.cope)) for (const c of S.cope) { const [A, B] = L3(c, 0); K.rail(A, B, 'ledge'); K.m({ k: 'edge', a: A, b: B }); }       // a ledge grinds down the middle of its top (as ledgeLine); a bank, kicker or funbox with o.cope along its crest (a bank to ledge)
      else if (pro === 'rail') pathRail(K, S.cope, 0, 0, Y);
      else if (pro === 'stairs') for (const b of o.rails === undefined ? [0] : o.rails) if (typeof b === 'number' && (b < 0 ? -b : b) <= S.wide / 2) pathRail(K, S.cope, b, PATH_DEF.railY, Y, S);       // a handrail up the flight at each offset across (default one down the middle)
      return p; },
    // a roller row: n rounded humps one after another from (u, v) along face (degrees counter-clockwise from +u), each run long and H high, gap of flat floor between, wide across;
    // each hump is one smooth wave (zero slope at its feet, so humps meet with no seam), its two sides rounded down over taper metres. It only ever raises the ground
    roller: (u, v, face, n, run, H, gap, wide, y0, o) => { o = o || {}; const f = (face || 0) * PI / 180, cu = cosA(f), su = sinA(f), N = Math.max(1, n | 0), g = gap > 0 ? gap : 0, Wd = wide > 0 ? wide : 8, tot = N * run + (N - 1) * g, hw = Wd / 2;
      const cs = [[0, -hw], [tot, -hw], [0, hw], [tot, hw]].map(([a, b]) => [u + a * cu - b * su, v + a * su + b * cu]);
      return R(T_ROLLER, Math.min(...cs.map(c => c[0])), Math.min(...cs.map(c => c[1])), Math.max(...cs.map(c => c[0])), Math.max(...cs.map(c => c[1])), { ou: u, ov: v, cu, su, n: N, run, gap: g, per: run + g, tot, hw, H, y0: y0 || 0, taper: Math.min(hw, o.taper >= 0 ? o.taper : Math.min(2, hw / 2)), mat: o.mat || MAT.stone }); },
    // grind lines in the place's frame: [u, y, v] to [u, y, v]
    rail: (a, b, type) => rails.push({ a, b, type: type || 'rail' }),
    solid: (u, v, y, r, h, brk, pts) => solids.push({ u, v, y, r, h, brk: brk | 0, pts: pts | 0 }),       // brk 4: a park prop the rider smashes (src/sim/smash.js)
    m: o => mesh.push(o),
  };
  return K;
}
const along = (p, u, v) => (p.ax === 0 ? (p.dir > 0 ? (u - p.u0) / (p.u1 - p.u0) : (p.u1 - u) / (p.u1 - p.u0)) : (p.dir > 0 ? (v - p.v0) / (p.v1 - p.v0) : (p.v1 - v) / (p.v1 - p.v0)));
const across = (p, u, v) => (p.ax === 0 ? Math.min(v - p.v0, p.v1 - v) : Math.min(u - p.u0, p.u1 - u));
// a bank's own line with its ends rounded (owner, 1 Dec: every transition big and smooth): ease 1 rounds foot and crest (a roll-in: level at the deck, level at the floor), 2 the foot only
// (the floor curves up into the slope, the top stays a crisp edge to launch from or to meet a ledge), 3 the crest only. Rational in f, no kink where the round part meets the straight.
const bankEase = (e, f) => { f = f < 0 ? 0 : f > 1 ? 1 : f; if (e === 1) return f * f * (3 - 2 * f); const g = e === 3 ? 1 - f : f, q = g < 0.4 ? g * g / 0.8 : g - 0.2, r = q / 0.8; return e === 3 ? 1 - r : r; };
const chanF = (F, a) => { if (a <= F[0][0]) return F[0][1]; for (let i = 1; i < F.length; i++) if (a <= F[i][0]) { const t = (a - F[i - 1][0]) / (F[i][0] - F[i - 1][0]); return F[i - 1][1] + (F[i][1] - F[i - 1][1]) * t; } return F[F.length - 1][1]; };
// how far inside one lobe a point is: a circle [cu, cv, r], or a rounded rectangle [cu, cv, r, hu, hv] (straight sides hu and hv from its middle, corners of radius r)
const lobeSd = (C, u, v) => { if (C.length < 5) { const du = u - C[0], dv = v - C[1]; return C[2] - sqrt(du * du + dv * dv); } const qx = (u < C[0] ? C[0] - u : u - C[0]) - C[3], qy = (v < C[1] ? C[1] - v : v - C[1]) - C[4], ox = qx > 0 ? qx : 0, oy = qy > 0 ? qy : 0, mx = qx > qy ? qx : qy; return C[2] - (sqrt(ox * ox + oy * oy) + (mx < 0 ? mx : 0)); };
export const poolDepthAt = (p, u, v) => { let sd = -1e9; for (const C of p.C) sd = smax(sd, lobeSd(C, u, v), p.k); return sd; };
// a kit model's own shape (src/data/shapes) under the card: the same grid and blend the world's structures use
const shGrid = sh => { if (sh.g) return sh.g; const bin = typeof atob === 'function' ? Uint8Array.from(atob(sh.rle), c => c.charCodeAt(0)) : Uint8Array.from(Buffer.from(sh.rle, 'base64')), g = new Float32Array(sh.w * sh.d); let o = 0; for (let i = 0; i < bin.length; i += 2) { const v = bin[i + 1] / 4; for (let n = bin[i]; n > 0; n--) g[o++] = v; } return (sh.g = g); };
const shCell = (sh, G, i, j) => (i < 0 || j < 0 || i >= sh.w || j >= sh.d ? 0 : G[j * sh.w + i]);
export const kitTopAt = (p, u, v) => kitH(p, u, v);       // a kit's or a form's ridden top at (u, v), -1e9 off its shape (the park checker)
function kitH(p, u, v) {
  const S = p.s || 1, du = (u - p.cu) / S, dv = (v - p.cv) / S, px = du * p.kc + dv * p.ks, pz = -du * p.ks + dv * p.kc, sh = p.sh, lx = px - sh.x0 - 0.5, lz = pz - sh.z0 - 0.5, i = Math.floor(lx), j = Math.floor(lz), G = shGrid(sh);       // (p.s: a form's scale; a kit rides at 1)
  const a = shCell(sh, G, i, j), b = shCell(sh, G, i + 1, j), c = shCell(sh, G, i, j + 1), d = shCell(sh, G, i + 1, j + 1), lo = Math.min(a, b, c, d), hi = Math.max(a, b, c, d); if (hi === 0) return -1e9;
  const fu = lx - i, fv = lz - j, h = (hi - lo) * S > 1.6 ? shCell(sh, G, fu < 0.5 ? i : i + 1, fv < 0.5 ? j : j + 1) : (a * (1 - fu) + b * fu) * (1 - fv) + (c * (1 - fu) + d * fu) * fv; return h > 0 ? p.y - 0.25 + h * S : -1e9;
}

// a ground grid's height at (u, v): bilinear between its points (the level editor's own E.dh), 0 outside it
function groundGrid(p, u, v) { const fx = (u - p.gu) / p.step, fz = (v - p.gv) / p.step; if (fx < 0 || fz < 0 || fx > p.nu - 1 || fz > p.nv - 1) return 0;       // (the last row and column are the grid's own: a point on the far edge reads them, so the edge blend starts from the painted height, not 0)
  const i = Math.min(Math.floor(fx), p.nu - 2), j = Math.min(Math.floor(fz), p.nv - 2);
  const tx = fx - i, tz = fz - j, H = p.h, n = p.nu, a = H[j * n + i], b = H[j * n + i + 1], c = H[(j + 1) * n + i], d = H[(j + 1) * n + i + 1]; return (a * (1 - tx) + b * tx) * (1 - tz) + (c * (1 - tx) + d * tx) * tz; }
// ---- one point of a place, in its own frame: the height over the deck and what it is
const OUT = { h: 0, mat: 0, zone: 0, d: 0, w: 0, part: null, k: 0, pools: 0, top: NaN, fence: 0, kf: 0 };
export function evalLocal(P, u, v, mode) {
  let h = 0, mat = MAT.pave, zone = Z_DECK, d = 0, w = 0, part = null, k = 0, inPools = 0, top = NaN, fence = 0, kf = 0;
  const bi = Math.floor((u + P.A + 1) / 8), bj = Math.floor((v + P.B + 1) / 8);
  if (bi >= 0 && bj >= 0 && bi < P.nbu && bj < P.nbv) { const L = P.bins[bj * P.nbu + bi];
    for (let n = 0; n < L.length; n++) { const p = P.parts[L[n]]; if (u < p.u0 || u > p.u1 || v < p.v0 || v > p.v1) continue;
      if (p.so && mode === MODE_VIEW) continue;       // a ride block under a prop's own model: ridden, never drawn
      switch (p.t) {
        case T_FLAT: h = p.y; mat = p.mat; zone = Z_DECK; part = p; break;
        case T_GROUND: h = p.y + groundGrid(p, u, v); mat = p.mat; zone = Z_DECK; part = p; break;
        case T_DISC: { const du = u - p.cu, dv = v - p.cv; if (du * du + dv * dv < p.r2) { h = p.y; mat = p.mat; zone = Z_DECK; part = p; } break; }
        case T_STAIRS: { const f = along(p, u, v); if (mode === MODE_VIEW) { const s = Math.min(p.n - 1, Math.floor(f * p.n)); h = p.y0 + (s + 1) * p.rise; k = s; } else h = p.y0 + f * (p.y1 - p.y0); mat = p.mat; zone = Z_DECK; part = p; break; }       // the sim rides the line of the nosings, the view draws the steps
        case T_BANK: { let f = along(p, u, v); if (p.ease) f = bankEase(p.ease, f); let y = p.y0 + f * (p.y1 - p.y0); if (p.taper) { const e = across(p, u, v); if (e < p.taper) y = p.y0 + (y - p.y0) * sstep(0, p.taper, e); } if (!p.add || y > h) { h = y; mat = p.mat; zone = Z_DECK; part = p; } break; }
        case T_QUARTER: { const s = Math.max(0, Math.min(p.w, along(p, u, v) * p.w)); h = p.y0 + p.R - sqrt(p.R * p.R - s * s); mat = p.edge && (p.ax === 0 ? (v - p.v0 < p.edge || p.v1 - v < p.edge) : (u - p.u0 < p.edge || p.u1 - u < p.edge)) ? MAT.stone : p.mat;       /* (edge: a stone side panel at each open end, so the cut of the curve reads) */ d = p.w - s; w = p.w; zone = d < 0.7 ? Z_LIP : Z_WALL; part = p; break; }
        case T_POOL: { let sd = -1e9; for (const C of p.C) sd = smax(sd, lobeSd(C, u, v), p.k); if (sd <= 0) break; inPools++;
          let t = ((u - p.au) * p.du + (v - p.av) * p.dv) * p.il2; t = t < 0 ? 0 : t > 1 ? 1 : t; t = t * t * (3 - 2 * t);
          const D = p.ds + (p.dd - p.ds) * t, Ra = D / (1 - p.lc), ww = Ra * p.ls, q = ww - sd, y = q <= 0 ? p.y0 - D : p.y0 - D + Ra - sqrt(Ra * Ra - q * q);
          if (y < h) { h = y; mat = p.mat; d = sd; w = ww; zone = sd < 0.7 ? Z_LIP : sd < ww ? Z_WALL : Z_FLOOR; part = p; } break; }       // a hip: where two pools cross, the lower wall wins, so a ridge stands between them below the deck
        case T_CHAN: { const a = p.ax === 0 ? u : v, x = (p.ax === 0 ? v : u) - p.c, ax2 = x < 0 ? -x : x, F = chanF(p.F, a), N = p.notch;
          if (N && (x < 0 ? -1 : 1) === N.s && a > N.a0 && a < N.a1 && ax2 > p.B - p.w) { h = F; mat = p.mat; zone = Z_DECK; d = -1; part = p; break; }       // the spillway: the floor runs straight out through the gap in the wall
          if (ax2 <= p.B) { const t = p.B - ax2, q = p.w - t; h = q <= 0 ? F : F + p.Ra - sqrt(p.Ra * p.Ra - q * q); mat = p.mat; d = t; w = p.w; zone = t < 0.7 ? Z_LIP : t < p.w ? Z_WALL : Z_FLOOR; part = p; }
          else { h = F + p.D; mat = p.matTop; zone = Z_DECK; d = -1; part = p; } break; }
        case T_LEDGE: if (mode !== MODE_BASE && p.y > h) { h = p.y; mat = p.mat; zone = Z_DECK; part = p; } break;
        case T_WALL: if (mode === MODE_SIM && p.y > h) { h = p.y; mat = p.mat; zone = Z_DECK; part = p; } break;
        case T_RING: if (mode !== MODE_BASE) { const du = u - p.cu, dv = v - p.cv, r2 = du * du + dv * dv; if (r2 >= p.ri2 && r2 <= p.ro2 && p.y > h) { h = p.y; mat = p.mat; zone = Z_DECK; part = p; } } break;
        case T_DRIFT: { const a = (u - p.cu) / p.ru, b = (v - p.cv) / p.rv, e = 1 - a * a - b * b; if (e > 0) { const y = p.y0 + p.H * sstep(0, 1, e * 1.6); if (y > h) { h = y; mat = p.mat; zone = Z_DECK; part = p; } } break; }
        case T_MOUND: { const rr = p.runs, du = u < p.cu0 ? (rr[0] ? (p.cu0 - u) / rr[0] : 2) : u > p.cu1 ? (rr[1] ? (u - p.cu1) / rr[1] : 2) : 0, dv = v < p.cv0 ? (rr[2] ? (p.cv0 - v) / rr[2] : 2) : v > p.cv1 ? (rr[3] ? (v - p.cv1) / rr[3] : 2) : 0, m = du > dv ? du : dv; if (m >= 1) break;
          const y = p.y0 + p.H * (m <= 0 ? 1 : p.ease ? bankEase(p.ease, 1 - m) : 1 - m); if (y > h) { h = y; mat = m <= 0 ? p.matTop : p.mat; zone = Z_DECK; part = p; } break; }
        case T_SWEEP: { const S = p.sw, q = sweepNear(S, u, v);
          if (S.pro !== 'quarter') { let e = null; if (q) { const Hh = S.varH ? swH(S, q.s) : S.p0.H; e = pathProfile(S, S.varH && !S.band ? swProf(S, Hh) : S.p0, q.d, Hh, mode); } else if (S.fill && sweepInside(S, u, v)) { PATH_PT.h = S.p0.H; PATH_PT.top = 1; e = PATH_PT; }
            if (e) { h = p.y0 + e.h; mat = e.top && !S.band ? p.matTop : p.mat; zone = Z_DECK; part = p; d = 0; w = 0; kf = S.pro === 'kicker' && !e.top ? 1 : 0; } break; }       // (a bank, kicker, funbox, ledge, wall or stairs is ground to ride, never a bowl's wall: no lip, no arc)
          if (!q) { if (S.dig && sweepInside(S, u, v)) { h = p.y0; mat = p.mat; zone = Z_FLOOR; part = p; d = 0; w = 0; } break; }       // a dug bowl's floor, past its walls' reach
          const Hh = S.varH ? swH(S, q.s) : S.p0.H, pf = S.varH ? swProf(S, Hh) : S.p0, dd = q.d;
          if (S.dig && dd > pf.w && sweepInside(S, u, v)) { h = p.y0; mat = p.mat; zone = Z_FLOOR; part = p; d = 0; w = 0; break; }       // its floor beyond the foot of a wall
          if (dd >= 0 && dd <= pf.w) { const x = pf.w - dd; h = p.y0 + pf.R - sqrt(pf.R * pf.R - x * x); mat = p.mat; d = dd; w = pf.w; zone = dd < 0.7 ? Z_LIP : Z_WALL; part = p; SWQ.H = pf.H; SWQ.R = pf.R; SWQ.w = pf.w; SWQ.wnu = q.nu; SWQ.wnv = q.nv; top = p.y0 + pf.H; fence = 0; }       // the wall: the quarter's own arc at this distance from the lip
          else if (dd < 0 && dd >= -S.deck) { h = p.y0 + Hh; mat = p.matTop; zone = Z_DECK; part = p; top = p.y0 + Hh; fence = 0; }       // the deck behind the coping
          if (mode === MODE_SIM && p.fence && dd <= -SWEEP.fence0 && dd >= -SWEEP.fence1) { h = p.y0 + Hh + p.fence; zone = Z_DECK; part = p; fence = 1; SWQ.H = Hh; SWQ.wnu = q.nu; SWQ.wnv = q.nv; }       // the invisible wall over the coping (the sim only)
          break; }
        case T_ROLLER: { const du = u - p.ou, dv = v - p.ov, a = du * p.cu + dv * p.su, b = -du * p.su + dv * p.cu; if (a < 0 || a > p.tot || b < -p.hw || b > p.hw) break; const k = Math.floor(a / p.per), x = a - k * p.per;
          let y = p.y0; if (k < p.n && x <= p.run) { y = p.y0 + p.H * 0.5 * (1 - cosA(TAU * x / p.run)); const e = p.hw - (b < 0 ? -b : b); if (e < p.taper) y = p.y0 + (y - p.y0) * sstep(0, p.taper, e); }
          if (y > h) { h = y; mat = p.mat; zone = Z_DECK; part = p; } break; }
        case T_KIT: if (mode === MODE_SIM) { const y = kitH(p, u, v); if (y > h) { h = y; zone = Z_DECK; part = p; } } break;
      } } }
  if (inPools > 1 && zone === Z_LIP) zone = Z_WALL;       // a hip (the ridge where two pools cross) is ridden over like any wall: only a rim that meets the deck is a lip that throws the card back
  OUT.h = h; OUT.mat = mat; OUT.zone = zone; OUT.d = d; OUT.w = w; OUT.part = part; OUT.k = k; OUT.pools = inPools; OUT.top = part && part.t === T_SWEEP ? top : NaN; OUT.fence = part && part.t === T_SWEEP ? fence : 0; OUT.kf = part && part.t === T_SWEEP ? kf : 0; return OUT;       // (top: a sweep's lip height here, for its paint; fence: on its invisible wall)
}
export const toLocal = (P, x, z) => { const dx = x - P.x, dz = z - P.z; return [dx * P.c + dz * P.s, -dx * P.s + dz * P.c]; };
export const toWorld = (P, u, v) => [P.x + u * P.c - v * P.s, P.z + u * P.s + v * P.c];
// the ground with a place laid in it (BASE: the smooth shape), its edge blended into the land over P.blend; the ground just outside takes the height of the place's own edge (a temple's top terrace runs back into the hill)
export function placeH(P, x, z, h) {
  const dx = x - P.x, dz = z - P.z, u = dx * P.c + dz * P.s, v = -dx * P.s + dz * P.c, ou = (u < 0 ? -u : u) - P.A, ov = (v < 0 ? -v : v) - P.B; if (ou > P.blend || ov > P.blend) return h;
  const eu = ou > 0 ? ou : 0, ev = ov > 0 ? ov : 0, e = sqrt(eu * eu + ev * ev); if (e >= P.blend) return h;
  const y = evalLocal(P, Math.max(-P.A, Math.min(P.A, u)), Math.max(-P.B, Math.min(P.B, v)), MODE_BASE).h, m = e > 0 ? 1 - sstep(0, P.blend, e) : 1;
  return h + (P.hc + y - h) * m;
}
// the exact height of a 1 m cell (SIM) or a 25 cm column (VIEW) inside the place's walls, NaN outside them
export function placeExact(P, x, z, mode) { const dx = x - P.x, dz = z - P.z, u = dx * P.c + dz * P.s, v = -dx * P.s + dz * P.c; if (u < -P.A || u > P.A || v < -P.B || v > P.B) return NaN; return P.hc + evalLocal(P, u, v, mode).h; }
export const lastEval = () => OUT;
// the parts whose ground is a smooth surface (a ramp, a bank, a transition, a drift, a sunk model's slopes): the sim reads these at the exact point, not at the middle of its 1 m cell, so the card rides the
// wall the view draws (a 62 degree lip rises almost 1 m across one cell: read at the cell's middle the card sank into the drawn wall on one side and floated on the other)
const SMOOTH = { [T_GROUND]: 1, [T_STAIRS]: 1, [T_BANK]: 1, [T_QUARTER]: 1, [T_POOL]: 1, [T_CHAN]: 1, [T_DRIFT]: 1, [T_KIT]: 1, [T_MOUND]: 1, [T_SWEEP]: 1, [T_ROLLER]: 1 };       // (a sweep's deck and invisible wall too: their edges follow its curve, not the 1 m cells)       // (a kit model's own shape blends between its 1 m cells too)
export function placeSmoothAt(P, x, z) { const e = placeExact(P, x, z, MODE_SIM); return e === e && !!OUT.part && SMOOTH[OUT.part.t] === 1; }
// what the ground of a place is at a point, in the shape the ride sim reads from a park: 'deck', 'lip', 'wall', 'floor', or 'skirt' just outside
export function placeSurface(P, x, z) {
  const dx = x - P.x, dz = z - P.z, u = dx * P.c + dz * P.s, v = -dx * P.s + dz * P.c, ou = (u < 0 ? -u : u) - P.A, ov = (v < 0 ? -v : v) - P.B;
  if (ou > 0 || ov > 0) { const eu = ou > 0 ? ou : 0, ev = ov > 0 ? ov : 0, e = sqrt(eu * eu + ev * ev); return e > 6 ? null : { P, kind: 'skirt', k: 1 - e / 6 }; }
  const o = evalLocal(P, u, v, MODE_SIM), q = o.part, out = { P, kind: KINDS[o.zone], k: 1, d: o.zone === Z_DECK ? -1 : o.d, n: 0, mat: o.mat };
  if (q && q.t === T_QUARTER && q.arc) { const t = (q.w - o.d) / q.R, du = q.ax === 0 ? q.dir : 0, dv = q.ax === 0 ? 0 : q.dir; out.arc = { R: q.R, cos: sqrt(t < 1 ? 1 - t * t : 0), ux: du * P.c - dv * P.s, uz: du * P.s + dv * P.c, top: P.hc + q.y0 + q.H + q.ext, vert: q.w > q.R * 0.985 }; }       // a transition ridden along its arc: the cosine of the wall's angle here, the way up it, the height of its coping, whether its lip is vertical
  if (q && q.t === T_POOL && q.arc && o.zone !== Z_FLOOR && o.d < o.w) { const sd0 = o.d, ww = o.w, hip = o.pools > 1, Ra = ww / q.ls, t = (ww - sd0) / Ra, e = 0.3, gu = poolDepthAt(q, u + e, v) - poolDepthAt(q, u - e, v), gv = poolDepthAt(q, u, v + e) - poolDepthAt(q, u, v - e), gl = sqrt(gu * gu + gv * gv) || 1, du = -gu / gl, dv = -gv / gl;
    out.arc = { R: Ra, cos: sqrt(t < 1 ? 1 - t * t : 0), ux: du * P.c - dv * P.s, uz: du * P.s + dv * P.c, top: P.hc + q.y0, vert: q.ls > 0.985, hip }; }       // a pool's wall ridden along its arc: the way up it is straight out from the pool (hip: the ridge where two pools cross is ridden over, it has no lip)
  if (q && q.t === T_SWEEP && (o.zone === Z_WALL || o.zone === Z_LIP)) { const t = (SWQ.w - o.d) / SWQ.R, du = -SWQ.wnu, dv = -SWQ.wnv; if (q.arc) out.arc = { R: SWQ.R, cos: sqrt(t < 1 ? 1 - t * t : 0), ux: du * P.c - dv * P.s, uz: du * P.s + dv * P.c, top: P.hc + q.y0 + SWQ.H, vert: SWQ.w > SWQ.R * 0.985 }; }       // a sweep's wall: as a quarter's, the way up it straight across the curve to the coping
  if (q && q.t === T_SWEEP && o.kf) out.kick = 1;       // on a path kicker's face: its lip throws the card (sim/ride.js), never a crest short of it
  if (q && q.t === T_SWEEP && o.fence) { const du = SWQ.wnu, dv = SWQ.wnv; out.fence = { ux: du * P.c - dv * P.s, uz: du * P.s + dv * P.c, top: P.hc + q.y0 + SWQ.H + q.fence }; }       // its invisible wall: the way back in (sim/ride.js turns the card off it)
  return out;
}

// ---- the pieces a place gives the sim and the view, in world metres: grind lips (coping), the vert lines of its transitions ('park' quarters), its other grind lines, its solid props
export function placePieces(P) {
  if (P.pieces) return P.pieces;
  const coping = [], quarters = [], rails = [], solids = [], r2 = v => Math.round(v * 100) / 100, W = (u, v) => toWorld(P, u, v), Wd = (du, dv) => [du * P.c - dv * P.s, du * P.s + dv * P.c];
  const lipLine = (mu, mv, ou, ov, len) => { const p = W(mu - ou * 0.3, mv - ov * 0.3), o = Wd(ou, ov); quarters.push([r2(p[0]), r2(P.hc), r2(p[1]), r2(o[0]), r2(o[1]), r2(len + 0.8), 'park']); };
  const pools = P.parts.filter(p => p.t === T_POOL);
  for (const p of pools) {       // a pool's rim: traced round from the middle of its lobes; where it runs inside another pool (a hip) it has no lip
    let cu = 0, cv = 0, ws = 0; for (const C of p.C) { const q = C[2] * C[2]; cu += C[0] * q; cv += C[1] * q; ws += q; } cu /= ws; cv /= ws;
    let per = 0; for (const C of p.C) per += TAU * C[2] + (C.length > 4 ? 4 * (C[3] + C[4]) : 0); const N = Math.max(40, Math.round(per / p.C.length / 1.6)), pts = [];
    for (let i = 0; i < N; i++) { const a = i * TAU / N, du = cosA(a), dv = sinA(a); let lo = 0, hi = 160; for (let it = 0; it < 28; it++) { const m = (lo + hi) / 2; if (poolDepthAt(p, cu + du * m, cv + dv * m) > 0) lo = m; else hi = m; } pts.push([cu + du * lo, cv + dv * lo]); }
    for (let i = 0; i < N; i++) { const A = pts[i], B = pts[(i + 1) % N], mu = (A[0] + B[0]) / 2, mv = (A[1] + B[1]) / 2; if (pools.some(q => q !== p && poolDepthAt(q, mu, mv) > -0.4)) continue;
      const e = 0.3, gu = poolDepthAt(p, mu + e, mv) - poolDepthAt(p, mu - e, mv), gv = poolDepthAt(p, mu, mv + e) - poolDepthAt(p, mu, mv - e), gl = sqrt(gu * gu + gv * gv) || 1, ou = -gu / gl, ov = -gv / gl, len = sqrt((B[0] - A[0]) * (B[0] - A[0]) + (B[1] - A[1]) * (B[1] - A[1]));
      const a = W(A[0], A[1]), b = W(B[0], B[1]), y = r2(P.hc + p.y0 + 0.3); coping.push([r2(a[0]), y, r2(a[1]), r2(b[0]), y, r2(b[1])]); lipLine(mu, mv, ou, ov, len); } }
  for (const p of P.parts) if (p.t === T_CHAN) {       // an aqueduct's two lips, broken where the spillway cuts the wall
    const n = Math.max(4, Math.round((p.a1 - p.a0) / 2.2)), at = (a, x) => (p.ax === 0 ? [a, x] : [x, a]);
    for (const sd of [1, -1]) for (let i = 0; i < n; i++) { const a0 = p.a0 + (p.a1 - p.a0) * i / n, a1 = p.a0 + (p.a1 - p.a0) * (i + 1) / n, N = p.notch; if (N && N.s === sd && a1 > N.a0 && a0 < N.a1) continue;
      const L0 = chanF(p.F, a0) + p.D, L1 = chanF(p.F, a1) + p.D, A = at(a0, p.c + sd * p.B), B = at(a1, p.c + sd * p.B), wa = W(A[0], A[1]), wb = W(B[0], B[1]), M = at((a0 + a1) / 2, p.c + sd * p.B), o = p.ax === 0 ? [0, sd] : [sd, 0];
      coping.push([r2(wa[0]), r2(P.hc + L0 + 0.3), r2(wa[1]), r2(wb[0]), r2(P.hc + L1 + 0.3), r2(wb[1])]); if (Math.min(L0, L1) - chanF(p.F, (a0 + a1) / 2) > 2.4) lipLine(M[0], M[1], o[0], o[1], a1 - a0); } }
  for (const p of P.parts) if (p.t === T_QUARTER) {       // a quarter's lip: the vert line along its top
    const lenA = p.ax === 0 ? p.v1 - p.v0 : p.u1 - p.u0, n = Math.max(1, Math.round(lenA / 2.2)), top = p.ax === 0 ? (p.dir > 0 ? p.u1 : p.u0) : (p.dir > 0 ? p.v1 : p.v0);
    for (let i = 0; i < n; i++) { const s = (p.ax === 0 ? p.v0 : p.u0) + lenA * (i + 0.5) / n; if (p.ax === 0) lipLine(top, s, p.dir, 0, lenA / n); else lipLine(s, top, 0, p.dir, lenA / n); } }
  for (const p of P.parts) if (p.t === T_SWEEP && p.sw.pro === 'quarter') for (const c of p.sw.cope) lipLine((c.a[0] + c.b[0]) / 2, (c.a[2] + c.b[2]) / 2, c.ou, c.ov, c.L);       // a sweep's lip: a vert line on every piece of its coping, square to the curve
  for (const R of P.rails) { const a = W(R.a[0], R.a[2]), b = W(R.b[0], R.b[2]), row = [r2(a[0]), r2(P.hc + R.a[1]), r2(a[1]), r2(b[0]), r2(P.hc + R.b[1]), r2(b[1])]; if (R.type === 'coping') coping.push(row); else rails.push(row.concat([R.type])); }
  for (const S of P.solids) { const a = W(S.u, S.v); solids.push(S.brk ? [r2(a[0]), r2(P.hc + S.y), r2(a[1]), S.r, S.h, 0, S.brk, S.pts] : [r2(a[0]), r2(P.hc + S.y), r2(a[1]), S.r, S.h]); }
  return (P.pieces = { coping, quarters, rails, solids, doors: [] });
}
// a round run of coping (a planter's rim, a cistern's parapet) from angle a0 to a1, as short pieces the grind follows round
function ringRail(K, cu, cv, r, y, a0, a1, n) { for (let i = 0; i < n; i++) { const t0 = a0 + (a1 - a0) * i / n, t1 = a0 + (a1 - a0) * (i + 1) / n; K.rail([cu + cosA(t0) * r, y, cv + sinA(t0) * r], [cu + cosA(t1) * r, y, cv + sinA(t1) * r], 'coping'); } }
// a standing rail (a round bar on feet, the stairs' handrail on level ground): from [u, v] to [u, v] at y over a floor at y0
function railLine(K, u0, v0, u1, v1, y, y0) { const f = y0 || 0, A = [u0, y, v0], B = [u1, y, v1]; K.rail(A, B, 'rail'); K.m({ k: 'hand', a: A, b: B, foot: [f, f] }); }
// a standing rail along a path's curve (its coping pieces, each moved b across it, dy over the ground under it): one grind line the card follows round, drawn as a gold bar on posts about every 2.4 m
// (S given: stairs, the posts stand on the step the view draws)
function pathRail(K, cope, b, dy, y0, S) {
  const n = cope.length, loop = n > 2 && cope[n - 1].b === cope[0].a || (n > 2 && Math.abs(cope[n - 1].b[0] - cope[0].a[0]) < 1e-9 && Math.abs(cope[n - 1].b[2] - cope[0].a[2]) < 1e-9);
  const off = (k, end) => { const c = cope[k], j = end ? (k + 1 < n ? k + 1 : loop ? 0 : -1) : (k > 0 ? k - 1 : loop ? n - 1 : -1), o = j >= 0 ? cope[j] : c; let nu = c.ou + o.ou, nv = c.ov + o.ov; const l = sqrt(nu * nu + nv * nv) || 1; nu /= l; nv /= l;
    const P = end ? c.b : c.a; return [P[0] - nu * b, P[1] + dy, P[2] - nv * b]; };       // (each end moved along the mean of the two pieces' normals, so the offset line has no gaps at the bends)
  let run = 2.4; for (let k = 0; k < n; k++) { const c = cope[k], A = b ? off(k, 0) : [c.a[0], c.a[1] + dy, c.a[2]], B = b ? off(k, 1) : [c.b[0], c.b[1] + dy, c.b[2]]; K.rail(A, B, 'rail');
    const L = sqrt((B[0] - A[0]) * (B[0] - A[0]) + (B[2] - A[2]) * (B[2] - A[2])), fa = S ? y0 + stairQ(S, c.a[1] - y0) : y0, fb = S ? y0 + stairQ(S, c.b[1] - y0) : y0; let post = 0; if (run >= 2.4) { post |= 1; run = 0; } run += L; if (k === n - 1) post |= 2;
    K.m({ k: 'hand', a: A, b: B, foot: [fa, fb], post }); }
}
// a curved rail: an arc of standing rail round (cu, cv), radius r, from angle a0 to a1 in n straight pieces the grind follows round
function railArc(K, cu, cv, r, y, a0, a1, n, y0) { for (let i = 0; i < n; i++) { const t0 = a0 + (a1 - a0) * i / n, t1 = a0 + (a1 - a0) * (i + 1) / n; railLine(K, cu + cosA(t0) * r, cv + sinA(t0) * r, cu + cosA(t1) * r, cv + sinA(t1) * r, y, y0); } }
// a stair set with its handrails and cheek walls (sloped ledges): the set climbs along ax toward dir from y0 to y1 over [a0, a1], spanning [b0, b1] across
function stairSet(K, ax, dir, a0, a1, b0, b1, y0, y1, n, rails, cheeks) {
  const P = (a, b) => (ax === 0 ? [a, b] : [b, a]), lo = dir > 0 ? a0 : a1, hi = dir > 0 ? a1 : a0, rise = (y1 - y0) / n, [su0, sv0] = P(a0, b0), [su1, sv1] = P(a1, b1);
  K.stairs(su0, sv0, su1, sv1, ax, dir, y0, y1, n);
  for (const b of rails || []) { const A = P(lo, b), B = P(hi, b); K.rail([A[0], y0 + rise + 0.9, A[1]], [B[0], y1 + 0.9, B[1]], 'rail'); K.m({ k: 'hand', a: [A[0], y0 + rise + 0.9, A[1]], b: [B[0], y1 + 0.9, B[1]], foot: [y0 + rise, y1] }); }
  if (cheeks) for (const side of [-1, 1]) { const bb = side < 0 ? b0 - 1 : b1, [cu0, cv0] = P(a0, bb), [cu1, cv1] = P(a1, bb + 1); K.bank(cu0, cv0, cu1, cv1, ax, dir, y0 + 0.6, y1 + 0.6, { add: true, mat: MAT.ledge }); const A = P(lo, bb + 0.5), B = P(hi, bb + 0.5); K.rail([A[0], y0 + 0.6, A[1]], [B[0], y1 + 0.6, B[1]], 'ledge'); K.m({ k: 'edge', a: [A[0], y0 + 0.6, A[1]], b: [B[0], y1 + 0.6, B[1]] }); }
}
// a ledge with its grind line down the middle of its top and the gold edge the view draws there
function ledgeLine(K, u0, v0, u1, v1, y, mat) { K.ledge(u0, v0, u1, v1, y, mat); const long = (u1 - u0) >= (v1 - v0), A = long ? [u0 + 0.2, y, (v0 + v1) / 2] : [(u0 + u1) / 2, y, v0 + 0.2], B = long ? [u1 - 0.2, y, (v0 + v1) / 2] : [(u0 + u1) / 2, y, v1 - 0.2]; K.rail(A, B, 'ledge'); K.m({ k: 'edge', a: A, b: B }); }
// a round planter: a stone ring (a ledge round), soil, a palm, its rim a grind line all the way round
function planter(K, cu, cv, r, y0, palm) { K.disc(cu, cv, r - 0.75, y0 + 0.36, MAT.soil); K.ring(cu, cv, r - 0.75, r, y0 + 0.6); ringRail(K, cu, cv, r - 0.37, y0 + 0.6, 0, TAU, 16); if (palm) { K.m({ k: 'palm', u: cu, v: cv, y: y0 + 0.36, s: palm }); K.solid(cu, cv, y0, 0.45, 9); } }

// ---- the desert's three places (owner's plan doc). u runs along a place, v across it; -v is the open front
function baths(K, rn) {
  const A = 58, B = 46, Y = 1.2;
  // the colonnade: a raised floor along the back with a 40 m grind edge on its front, stairs down at each end
  K.flat(-56, 18, -6, 42, Y, MAT.pave2);
  stairSet(K, 0, -1, -6, -2, 26, 38, 0, Y, 4, [32], true);       // down toward the pools at its right end: one handrail down the middle, a cheek ledge each side
  stairSet(K, 1, 1, 14, 18, -56, -46, 0, Y, 4, [-51], false);       // and down to the front at its left end
  K.rail([-46, Y, 18.2], [-6.2, Y, 18.2], 'ledge'); K.m({ k: 'edge', a: [-46, Y, 18.15], b: [-6.15, Y, 18.15] }); K.rail([-6.2, Y, 18.2], [-6.2, Y, 25.6], 'ledge'); K.m({ k: 'edge', a: [-6.15, Y, 18.15], b: [-6.15, Y, 25.8] });
  const cols = [-52, -45, -38, -31, -24, -17, -10];       // the stoa: seven columns along the front of the raised floor, a shaded walk behind them to the back wall, one lintel run over all of them
  for (const cu of cols) { K.wall(cu - 1, 23, cu + 1, 25, Y + 6.6); K.m({ k: 'col', u: cu, v: 24, y: Y, h: 6, broken: false }); }
  K.m({ k: 'lintel', u0: -53, u1: -9, v: 24, y: Y + 6 });
  for (const [cu, cv] of [[-55, 34], [-55, 22], [-24, 41]]) { K.m({ k: 'urn', u: cu, v: cv, y: Y }); K.solid(cu, cv, Y, 0.5, 1.5); }
  // the bath house walls: the back wall (a doorway out at its middle), the side walls stepping down where they broke
  K.wall(-58, 42, 0, 44, 7.2); K.wall(6, 42, 58, 44, 7.2); K.m({ k: 'wall', u0: -58, v0: 42, u1: 0, v1: 44, y0: 0, y1: 7.2, face: -1, arches: 1 }); K.m({ k: 'wall', u0: 6, v0: 42, u1: 58, v1: 44, y0: 0, y1: 7.2, face: -1, arches: 1 });
  for (const [v0, v1, h] of [[-6, 8, 2.4], [8, 24, 4.2], [24, 42, 6]]) { K.wall(-58, v0, -56, v1, h); K.m({ k: 'wall', u0: -58, v0, u1: -56, v1, y0: 0, y1: h, face: 0 }); }
  for (const [v0, v1, h] of [[4, 12, 2.4], [12, 22, 4.8], [30, 42, 6]]) { K.wall(56, v0, 58, v1, h); K.m({ k: 'wall', u0: 56, v0, u1: 58, v1, y0: 0, y1: h, face: 0 }); }
  // a drift of sand blown against the back wall: a bank to carve up and wall ride the wall above it
  K.bank(10, 34, 54, 42, 1, 1, 0, 2.4, { taper: 7, mat: MAT.sand });
  // the plunge pool (a kidney, 2.4 m at its shallow end, 4.5 m at its deep end by the colonnade) and the round warm pool, crossing it at a hip
  K.pool([[-28, 3, 10.5], [-14, 0, 9], [-1, 2, 7.5]], 0, 2.4, 4.5, [3, 2], [-32, 3], 4);
  K.pool([[12.5, 3, 8.5]], 0, 3, 3, [12.5, 3], [12.6, 3]);
  // the front court: open floor for the fights, a statue on a plinth, planters, a long bench, the stubs of the old front wall
  ledgeLine(K, -24, -21, -6, -20, 0.6); ledgeLine(K, 6, -33, 22, -32, 0.6);
  K.ledge(28, -22, 32, -18, 1.2, MAT.stone); for (const [a, b] of [[[28.2, -21.8], [31.8, -21.8]], [[31.8, -21.8], [31.8, -18.2]], [[31.8, -18.2], [28.2, -18.2]], [[28.2, -18.2], [28.2, -21.8]]]) { K.rail([a[0], 1.2, a[1]], [b[0], 1.2, b[1]], 'ledge'); K.m({ k: 'edge', a: [a[0], 1.2, a[1]], b: [b[0], 1.2, b[1]] }); }
  K.m({ k: 'statue', u: 30, v: -20, y: 1.2, face: 3 }); K.solid(30, -20, 1.2, 0.8, 4.2);
  planter(K, -36, -28, 3, 0, 1.1); planter(K, -2, -34, 3, 0, 1); planter(K, 44, -6, 3, 0, 1.2);
  for (const [u0, u1] of [[-56, -40], [-28, -12], [12, 26], [40, 56]]) ledgeLine(K, u0, -45, u1, -44, 0.9, MAT.stone);
  K.lines.push({ name: 'Plunge Line', text: 'Drop in at the deep end, carve over the hip into the warm pool, air out to the deck' }, { name: 'Colonnade Line', text: 'Grind the colonnade ledge, ollie the stairs, wall ride the back wall over the drift' });
  return { A, B };
}
function aqueduct(K, rn) {
  const A = 64, B = 40, c = 14, Bc = 6, wall = 1, D = 3, F = [[-60, 0], [-38, 3], [38, 3], [60, 0]], na = -4 + Math.round((rn() - 0.5) * 20);       // the spillway's place along the run moves with the seed
  K.chan(0, -60, 60, c, Bc, wall, D, F, { s: -1, a0: na, a1: na + 8 });
  K.bank(na, -3, na + 8, c - Bc - wall, 1, 1, 0, 3, { mat: MAT.chan });       // the spillway chute: from the channel floor down to the cistern's lip
  for (const s of [-1, 1]) { const u0 = s < 0 ? na - 1 : na + 8, u1 = u0 + 1; K.bank(u0, -3, u1, c - Bc - wall, 1, 1, 0.6, 3.6, { add: true, mat: MAT.stone }); K.rail([u0 + 0.5, 0.6, -2.8], [u0 + 0.5, 3.6, c - Bc - wall - 0.2], 'ledge'); K.m({ k: 'edge', a: [u0 + 0.5, 0.6, -2.8], b: [u0 + 0.5, 3.6, c - Bc - wall - 0.2] }); }
  const cu = na + 4, cv = -14;
  K.pool([[cu, cv, 10]], 0, 3.5, 3.5, [cu, cv], [cu, cv + 0.1]);       // the cistern
  K.ring(cu, cv, 11, 12, 0.9, [cu - 12, cv - 12, cu + 12, cv - 4]); ringRail(K, cu, cv, 11.5, 0.9, 3.6, 5.82, 14);       // its parapet round the far side, a grind line
  K.bank(-30, c + Bc + wall, 24, c + Bc + wall + 7, 1, -1, 0, 2.4, { taper: 6, mat: MAT.sand });       // sand drifted against the north face
  K.drift(-56, c - Bc - wall - 6, 9, 5, 0, 1.6); K.drift(56, c + Bc + wall + 5, 8, 5, 0, 1.4);
  ledgeLine(K, -44, -10, -28, -9, 0.66, MAT.stone);       // the old water trough
  ledgeLine(K, 22, -8, 40, -7, 0.9, MAT.stone);       // a stub of a fallen wall
  for (const [pu, pv, h] of [[30, -20, 4.8], [37, -26, 3], [44, -32, 1.8]]) { K.wall(pu - 1, pv - 1, pu + 1, pv + 1, h); K.m({ k: 'pier', u: pu, v: pv, y: 0, h }); if (h < 2) { K.rail([pu - 0.8, h, pv], [pu + 0.8, h, pv], 'ledge'); } }       // the piers of a fallen branch of the aqueduct, stepping down into the sand
  for (const [pu, pv, s] of [[cu - 15, cv - 8, 1.1], [cu + 14, cv - 6, 1], [cu - 11, cv - 16, 1.2], [cu + 18, cv + 4, 0.9]]) { K.m({ k: 'palm', u: pu, v: pv, y: 0, s }); K.solid(pu, pv, 0, 0.45, 9); }
  K.m({ k: 'aqueduct', ax: 0, a0: -60, a1: 60, c, B: Bc, wall, D, F });
  K.lines.push({ name: 'Aqueduct Run', text: 'Up the ramp into the channel, ride it wall to wall, grind both lips' }, { name: 'Spillway Drop', text: 'Out through the spillway, down the chute, drop into the cistern' });
  return { A, B };
}
function temple(K, rn, o) {
  const A = 52, B = 62, Y1 = 2.4, Y2 = 4.8, Y3 = 7.2, W = 46;
  K.flat(-W, -34, W, -10, Y1, MAT.terr); K.flat(-W, -10, W, 14, Y2, MAT.terr); K.flat(-W, 14, W, B, Y3, MAT.terr);
  for (const [v, y0, y1] of [[-34, 0, Y1], [-10, Y1, Y2], [14, Y2, Y3]]) {       // each riser: grand stairs in the middle (handrails and cheek ledges), banks up both flanks, a grind edge along the drop between
    stairSet(K, 1, 1, v - 6, v, -8, 8, y0, y1, 8, [-3.5, 3.5], true);
    for (const s of [-1, 1]) { const u0 = s < 0 ? -W : 36, u1 = s < 0 ? -36 : W; K.bank(u0, v - 8, u1, v, 1, 1, y0, y1, { mat: MAT.stone }); K.rail([s < 0 ? -35.8 : 9.2, y1, v + 0.2], [s < 0 ? -9.2 : 35.8, y1, v + 0.2], 'ledge'); K.m({ k: 'edge', a: [s < 0 ? -35.8 : 9.2, y1, v + 0.15], b: [s < 0 ? -9.2 : 35.8, y1, v + 0.15] }); }
  }
  for (const s of [-1, 1]) { K.rail([s * (W - 0.2), Y3, 14.5], [s * (W - 0.2), Y3, B - 4.5], 'ledge'); K.m({ k: 'edge', a: [s * (W - 0.15), Y3, 14.5], b: [s * (W - 0.15), Y3, B - 4.5] }); }       // the top terrace's long side edges
  // the sanctum: the Duelists' Tomb on the top terrace, a high wall behind each side court with quarter pipes along its foot
  const sh = o.shapeOf && o.shapeOf('k-duelists-tomb'); if (sh) K.kit('k-duelists-tomb', sh, 0, 45, 2, Y3);
  for (const s of [-1, 1]) { const u0 = s < 0 ? -W : 22, u1 = s < 0 ? -22 : W; K.quarter(u0, 54, u1, 58, 1, 1, Y3, 2.4); K.wall(u0, 58, u1, B, Y3 + 6); K.m({ k: 'wall', u0, v0: 58, u1, v1: B, y0: Y3, y1: Y3 + 6, face: -1, arches: 1 }); K.wall(s < 0 ? -W : W - 2, 40, s < 0 ? -W + 2 : W, 58, Y3 + 4); K.m({ k: 'wall', u0: s < 0 ? -W : W - 2, v0: 40, u1: s < 0 ? -W + 2 : W, v1: 58, y0: Y3, y1: Y3 + 4, face: 0 }); }
  // the terraces' own pieces: long planter ledges on the first, statues on the second, braziers by the top stairs
  for (const s of [-1, 1]) { ledgeLine(K, s < 0 ? -30 : 18, -23, s < 0 ? -18 : 30, -22, Y1 + 0.6, MAT.stone); K.ledge(s * 26 - 1.5, 0.5, s * 26 + 1.5, 3.5, Y2 + 1.2, MAT.stone); K.m({ k: 'statue', u: s * 26, v: 2, y: Y2 + 1.2, face: 3 }); K.solid(s * 26, 2, Y2 + 1.2, 0.8, 4.2);
    for (const [a, b] of [[[-1.3, 0.7], [1.3, 0.7]], [[1.3, 0.7], [1.3, 3.3]], [[1.3, 3.3], [-1.3, 3.3]], [[-1.3, 3.3], [-1.3, 0.7]]]) { K.rail([s * 26 + a[0], Y2 + 1.2, a[1]], [s * 26 + b[0], Y2 + 1.2, b[1]], 'ledge'); K.m({ k: 'edge', a: [s * 26 + a[0], Y2 + 1.2, a[1]], b: [s * 26 + b[0], Y2 + 1.2, b[1]] }); }
    K.m({ k: 'brazier', u: s * 11, v: 17, y: Y3 }); K.solid(s * 11, 17, Y3, 0.6, 2.2); }
  // the court below: two palms in planters, two obelisks at the way in, benches
  planter(K, -30, -50, 3.2, 0, 1.2); planter(K, 30, -50, 3.2, 0, 1.1);
  for (const s of [-1, 1]) { K.wall(s * 12 - 1, -59, s * 12 + 1, -57, 9); K.m({ k: 'obelisk', u: s * 12, v: -58, y: 0, h: 9 }); ledgeLine(K, s < 0 ? -26 : 14, -43, s < 0 ? -14 : 26, -42, 0.6); }
  K.lines.push({ name: 'Pilgrim Rails', text: 'Grind the handrails down all three stair sets' }, { name: 'Sanctum Line', text: 'Up a flank bank, carve the sanctum quarters, ride the top terrace edge' });
  return { A, B };
}
const BUILD = { baths, aqueduct, temple };
// parks given as data: each op by name, in the order it applies (deck, then banks and quarters, then pools and channels, then ledges and dressing)
const DATA = {}, MAP_KINDS = {}, MAP_ROOMS = {};
export function registerPlaces(mapId, specs) { MAP_KINDS[mapId] = []; MAP_ROOMS[mapId] = {}; for (const sp of specs || []) { DATA[sp.id] = sp; PLACE_NAMES[sp.id] = sp.name || sp.id; if (sp.room) (MAP_ROOMS[mapId][sp.room] = MAP_ROOMS[mapId][sp.room] || []).push(sp.id); else MAP_KINDS[mapId].push(sp.id); } }
export const roomsFor = mapId => { const R = MAP_ROOMS[mapId]; return R && Object.keys(R).length ? R : null; };       // a map's rooms by type: { rival: [ids], ... }
export const placeSpec = id => DATA[id] || null;
export function addPlace(sp) { DATA[sp.id] = sp; PLACE_NAMES[sp.id] = sp.name || sp.id; }       // one more place by hand, not dealt as a kind (the desert's squares, src/sim/squares.js)
for (const k of Object.keys(PARK_FILES)) registerPlaces(k, PARK_FILES[k]);
// the kinds of place a map deals: its parks from data, else its built-in places by landform
export const placesFor = (mapId, landform) => { const a = MAP_KINDS[mapId] || [], b = PLACE_SETS[landform] || []; return a.length || b.length ? [...a, ...b] : null; };       // the map's parks from data and the built-in places for its landform
function fromData(K, sp, o) {
  const ST = sp._style || null;       // a park given as data (src/sim/parkformat.js): each op's resolved style by op index, laid on the parts that op made ({ mat, pm, col, trim, danger }: the palette's names, resolved when painted)
  const lay = (t, S) => { if (S.pm !== undefined) t.pm = S.pm; if (S.col) t.col = S.col; if (S.trim) t.trim = S.trim; return t; };
  (sp.ops || []).forEach((op, i) => { const n = op[0], a = op.slice(1), p0 = K.parts.length, r0 = K.rails.length, m0 = K.mesh.length, s0 = K.solids.length;
    if (n === 'stairSet') stairSet(K, ...a); else if (n === 'ledgeLine') ledgeLine(K, ...a); else if (n === 'planter') planter(K, ...a); else if (n === 'ringRail') ringRail(K, ...a); else if (n === 'railLine') railLine(K, ...a); else if (n === 'railArc') railArc(K, ...a);
    else if (n === 'kit') { const sh = o.shapeOf && o.shapeOf(a[0]); if (sh) K.kit(a[0], sh, a[1], a[2], a[3] | 0, a[4] || 0, a[5]); }
    else if (n === 'form') { const sh = PROP_FORMS[a[0]]; if (sh) K.form(a[0], sh, a[1], a[2], a[3] || 0, a[4] || 0, a[5]); }
    else if (typeof K[n] === 'function' && n !== 'm') K[n](...a);
    if (!ST) return; const S = ST[i];
    for (let j = p0; j < K.parts.length; j++) { const p = K.parts[j]; p.op = i; if (!S) continue; if (S.mat !== undefined) { p.mat = S.mat; if (p.matTop !== undefined) p.matTop = S.mat; } lay(p, S); if (S.danger) p.danger = S.danger; if (S.simOnly) p.so = 1; }
    for (let j = r0; j < K.rails.length; j++) { K.rails[j].op = i; if (S && S.trim) K.rails[j].trim = S.trim; }
    for (let j = s0; j < K.solids.length; j++) K.solids[j].op = i;
    for (let j = m0; j < K.mesh.length; j++) { const m = K.mesh[j]; m.op = i; if (S && !S.danger) lay(m, S); } });
  // the mesh entries the record carries: each takes the style of the op it stands for (its own op index, else the wall, rail or solid it sits on)
  const near = (p, q) => Math.abs(p[0] - q[0]) < 0.02 && Math.abs(p[1] - q[1]) < 0.02 && Math.abs(p[2] - q[2]) < 0.02;
  const opOf = m => { if (Number.isInteger(m.op) && ST && ST[m.op] !== undefined) return m.op;
    if (m.k === 'wall') { const p = K.parts.find(q => q.t === T_WALL && q.op !== undefined && Math.abs(q.u0 - m.u0) < 0.02 && Math.abs(q.v0 - m.v0) < 0.02 && Math.abs(q.u1 - m.u1) < 0.02 && Math.abs(q.v1 - m.v1) < 0.02); return p ? p.op : undefined; }
    if (m.k === 'edge' || m.k === 'cope' || m.k === 'hand') { const r = K.rails.find(q => q.op !== undefined && ((near(q.a, m.a) && near(q.b, m.b)) || (near(q.a, m.b) && near(q.b, m.a)))); return r ? r.op : undefined; }
    if (Number.isFinite(m.u) && Number.isFinite(m.v)) { const q = K.solids.find(t => t.op !== undefined && Math.abs(t.u - m.u) < 0.02 && Math.abs(t.v - m.v) < 0.02); return q ? q.op : undefined; }
    return undefined; };
  for (const m of sp.mesh || []) { const i = ST ? opOf(m) : undefined, S = i !== undefined ? ST[i] : null; K.m(S && !S.danger ? lay(Object.assign({}, m, { op: i }), S) : m); }
  for (const l of sp.lines || []) K.lines.push(l);
  return { A: sp.A, B: sp.B };
}
// ---- the ride-size rule, applied when a room given as data is built (owner, 1 Dec 2026: "the ramps are small"; the design thread owns the rooms' own json, so the fix is a rule here, not an edit there).
// CRUISE is the card's cruise speed (src/data/feel.js ride.cruise; test/test-park.test.js holds the two equal). A room's pieces keep their place, their lips and their heights; what grows is the part the card rides:
//   a quarter under 0.4 s of run: its foot is pushed out along the floor it stands on, so the same lip is reached by a longer, rounder arc (never across another piece, a prop, a step in the floor or the room's edge)
//   a bowl under that: dug deeper where its smallest lobe leaves 5 m of flat floor (a bowl with stairs, ledges or floors built into it is left as designed)
//   a bank 0.9 m or more high: its foot is rounded into the floor (no kink where the slope starts)
// What the rule cannot reach is listed by sizeFaults: those rooms need the design thread.
export const CRUISE = 14;
export const RIDE_RULE = { on: true };       // (off: every room as its json has it, for a before and after)
function rideScale(K, A, B) {
  const R = sizeRules(CRUISE), P = K.parts, hit = (q, u0, v0, u1, v1) => q.u0 < u1 - 0.01 && q.u1 > u0 + 0.01 && q.v0 < v1 - 0.01 && q.v1 > v0 + 0.01;
  P.forEach((p, i) => {
    if (p.t === T_BANK && !p.add && !p.ease && (p.y1 > p.y0 ? p.y1 - p.y0 : p.y0 - p.y1) >= 0.9) { p.ease = 2; return; }
    if (p.t === T_QUARTER && !p.arc && p.w < R.transRun - 0.05) {
      const want = R.transRun - p.w, out = p.dir > 0 ? -1 : 1, foot = p.ax === 0 ? (p.dir > 0 ? p.u0 : p.u1) : (p.dir > 0 ? p.v0 : p.v1), lim = (p.ax === 0 ? A : B) - 1; let e = want;
      if (out * (foot + out * e) > lim) e = lim - out * foot;       // the room's edge
      const box = len => { const a = foot + out * len, lo = a < foot ? a : foot, hi = a < foot ? foot : a; return p.ax === 0 ? [lo, p.v0, hi, p.v1] : [p.u0, lo, p.u1, hi]; };
      const near = q => { const g = p.ax === 0 ? (out > 0 ? q.u0 - foot : foot - q.u1) : (out > 0 ? q.v0 - foot : foot - q.v1); return g < 0 ? 0 : g; };       // how far out from the foot a thing starts
      if (e > 0) { const b = box(e); P.forEach((q, j) => { if (q === p || !hit(q, b[0], b[1], b[2], b[3])) return; if (q.t === T_FLAT && j < i && q.y > p.y0 - 0.01 && q.y < p.y0 + 0.01 && q.u0 <= b[0] + 0.01 && q.u1 >= b[2] - 0.01 && q.v0 <= b[1] + 0.01 && q.v1 >= b[3] - 0.01) return; if (q.t === T_FLAT && j < i && !(q.y > p.y0 - 0.01 && q.y < p.y0 + 0.01) && q.u0 <= -A + 0.01 && q.u1 >= A - 0.01) return;       /* (the room's own first floor lies under everything) */ const g = near(q); if (g < e) e = g; });
        for (const S of K.solids) { const su = S.u, sv = S.v, r = S.r + 0.6; if (su + r > b[0] && su - r < b[2] && sv + r > b[1] && sv - r < b[3]) { const g = (p.ax === 0 ? (out > 0 ? su - r - foot : foot - su - r) : (out > 0 ? sv - r - foot : foot - sv - r)); if (g < e) e = g < 0 ? 0 : g; } } }
      if (e > 0.25) { const w = p.w + e; p.R = (w * w + p.H * p.H) / (2 * p.H); p.w = w; if (p.ax === 0) { if (out < 0) p.u0 -= e; else p.u1 += e; } else { if (out < 0) p.v0 -= e; else p.v1 += e; } p.grown = e; }
      return; }
    if (p.t === T_POOL) { const D = p.ds < p.dd ? p.ds : p.dd, need = R.transRun * (1 - p.lc) / p.ls; if (D >= need - 0.02) return;
      let rMin = 1e9; for (const C of p.C) { const r = C[2] + (C.length > 4 ? Math.min(C[3], C[4]) : 0); if (r < rMin) rMin = r; }
      if (P.some(q => q !== p && q.t !== T_POOL && hit(q, p.u0, p.v0, p.u1, p.v1) && ((q.y !== undefined && q.y < p.y0 - 0.1) || (q.y0 !== undefined && q.y0 < p.y0 - 0.1 && q.t !== T_CHAN)))) return;       // something is built into this bowl at its own depth
      const can = (rMin - 2.5) * (1 - p.lc) / p.ls, to = need < can ? need : can; if (to > D + 0.05) { const up = Math.round(to / 0.06) * 0.06; p.grown = up - D; if (p.ds < up) p.ds = up; if (p.dd < up) p.dd = up; } }
  });
}
// a place of a kind, laid in its own frame (the caller sets x, z, its quarter turn and its deck level)
export function makePlace(kind, rn, o) {
  const K = kitOf(), dims = DATA[kind] ? fromData(K, DATA[kind], o || {}) : BUILD[kind](K, rn, o || {}); if (DATA[kind] && RIDE_RULE.on && !(o && o.asDesigned)) rideScale(K, dims.A, dims.B); const P = { type: 'place', kind, name: PLACE_NAMES[kind] || kind, A: dims.A, B: dims.B, blend: 26, deck: 0, parts: K.parts, mesh: K.mesh, rails: K.rails, solids: K.solids, lines: K.lines };
  P.R0 = sqrt(P.A * P.A + P.B * P.B); P.R = P.R0 + P.blend; P.D = 4.5; P.tier = 'place';
  P.nbu = Math.ceil((2 * P.A + 2) / 8); P.nbv = Math.ceil((2 * P.B + 2) / 8); P.bins = []; for (let i = 0; i < P.nbu * P.nbv; i++) P.bins.push([]);
  P.parts.forEach((p, idx) => { const i0 = Math.max(0, Math.floor((p.u0 + P.A + 1) / 8)), i1 = Math.min(P.nbu - 1, Math.floor((p.u1 + P.A + 1) / 8)), j0 = Math.max(0, Math.floor((p.v0 + P.B + 1) / 8)), j1 = Math.min(P.nbv - 1, Math.floor((p.v1 + P.B + 1) / 8)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) P.bins[j * P.nbu + i].push(idx); });
  return P;
}
// a place from a spec that is not on any map's list (the sky arena, data/parks/desert-sky.js): the same pieces, laid by the caller
export function makePlaceFrom(sp, o) { DATA[sp.id] = DATA[sp.id] || sp; PLACE_NAMES[sp.id] = sp.name || sp.id; return makePlace(sp.id, () => 0.5, o); }
// lay a place: its middle on whole metres, a quarter turn, its deck level snapped to whole 6 cm blocks
export function setPlace(P, x, z, rot, hc) { P.x = Math.round(x); P.z = Math.round(z); P.rot = rot & 3; P.c = R4[P.rot][0]; P.s = R4[P.rot][1]; P.yaw = P.rot * TAU / 4; P.hc = Math.round(hc / 0.06) * 0.06; return P; }
// the quarter turn that points a place's open front (-v) most nearly toward (dx, dz)
export function rotToward(dx, dz) { let best = 0, bd = -1e9; for (let r = 0; r < 4; r++) { const [c, s] = R4[r], d = s * dx - c * dz; if (d > bd) { bd = d; best = r; } } return best; }

// ---- sizes (owner, 1 Dec 2026: "the ramps are small and feel bad"). A piece is big enough when the card, at its own cruise speed, is ON it long enough to feel it: the rules are seconds at cruise turned
// into metres, so they move with the feel table (src/data/feel.js), never with a guess. sizeRules(cruise) gives the minimums, placeSizes(P) measures every skate piece of a place, sizeFaults lists what is under.
// a transition's kind by its geometry alone (never by its place's name): its lip at 70 degrees or steeper is vert (the card is locked to it over the lip), under 60 degrees a bank (never locked), between them a plain transition
export const lipTag = lipCos => (lipCos <= 0.3421 ? 'vert' : lipCos > 0.5 ? 'bank' : 'transition');
export const sizeRules = cruise => ({
  cruise,
  transRun: 0.4 * cruise,       // a transition (a quarter, a bowl or channel wall): 0.4 s on the curve, so 5.6 m of run at 14 m/s (a 62 degree lip 3.4 m up); under it the wall is a bump, hit and gone in a blink
  lipWide: 1 * cruise,          // a quarter's lip is a second wide, so a carve along it has room
  bowlSpan: 2.5 * cruise,       // a bowl is carved, not crossed: 2.5 s from lip to lip
  bowlFloor: 1 * cruise,        // and a second of flat floor between its walls to set up the next wall
  chanFloor: 0.5 * cruise,
  bankRun: 0.4 * cruise, bankWide: 0.6 * cruise,       // a bank or a mound's skirt (a bank under 0.9 m high is a kerb, not a bank: not measured)
  stairRun: 0.4 * cruise,
  rail: 1 * cruise,             // a rail or a ledge is a second of grind (pieces that meet end to end and bend gently are one rail)
});
// rails that meet end to end (same kind, within 25 cm, bending under about 50 degrees) as one length each: [{ type, len, y }]
function railRuns(rails) {
  const N = rails.length, used = new Array(N).fill(false), out = [], L = r => sqrt((r.b[0] - r.a[0]) * (r.b[0] - r.a[0]) + (r.b[2] - r.a[2]) * (r.b[2] - r.a[2])), near = (p, q) => (p[0] - q[0]) * (p[0] - q[0]) + (p[2] - q[2]) * (p[2] - q[2]) < 0.0625 && (p[1] - q[1] < 0.3 && q[1] - p[1] < 0.3);
  const next = (end, dir, type) => { for (let j = 0; j < N; j++) { if (used[j] || rails[j].type !== type) continue; const r = rails[j], l = L(r) || 1; for (const fl of [0, 1]) { const a = fl ? r.b : r.a, b = fl ? r.a : r.b; if (!near(a, end)) continue; if (((b[0] - a[0]) * dir[0] + (b[2] - a[2]) * dir[1]) / l < 0.6) continue; return [j, b, [(b[0] - a[0]) / l, (b[2] - a[2]) / l]]; } } return null; };
  for (let i = 0; i < N; i++) { if (used[i]) continue; used[i] = true; const r = rails[i], l0 = L(r) || 1; let len = l0, y = Math.max(r.a[1], r.b[1]);
    for (const [e0, d0] of [[r.b, [(r.b[0] - r.a[0]) / l0, (r.b[2] - r.a[2]) / l0]], [r.a, [(r.a[0] - r.b[0]) / l0, (r.a[2] - r.b[2]) / l0]]]) { let end = e0, dir = d0, n; while ((n = next(end, dir, r.type))) { used[n[0]] = true; len += L(rails[n[0]]); end = n[1]; dir = n[2]; } }
    out.push({ type: r.type, len, y }); }
  return out;
}
const arcAng = t => { let lo = 0, hi = 1.5707963267948966; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (sinA(m) < t) lo = m; else hi = m; } return lo; };       // the angle whose sine is t (0 to 90 degrees)
export function placeSizes(P) {
  const out = [], f1 = v => Math.round(v * 10) / 10;
  for (const p of P.parts) {
    if (p.t === T_QUARTER) out.push({ kind: 'quarter', tag: lipTag((p.R - p.H) / p.R), H: f1(p.H), R: f1(p.R), run: f1(p.arc ? p.R * arcAng(p.w / p.R) : p.w) /* (ridden along its arc: the length of the curve) */, arc: p.arc, ext: p.ext, lipCos: Math.round((p.R - p.H) / p.R * 1000) / 1000, wide: f1(p.ax === 0 ? p.v1 - p.v0 : p.u1 - p.u0) });
    else if (p.t === T_BANK && !p.add) { const run = p.ax === 0 ? p.u1 - p.u0 : p.v1 - p.v0, H = p.y1 > p.y0 ? p.y1 - p.y0 : p.y0 - p.y1; out.push({ kind: 'bank', H: f1(H), run: f1(run), wide: f1(p.ax === 0 ? p.v1 - p.v0 : p.u1 - p.u0) }); }
    else if (p.t === T_MOUND) out.push({ kind: 'mound', H: p.H, run: Math.min(...p.runs.filter(r => r > 0)), top: [f1(p.cu1 - p.cu0), f1(p.cv1 - p.cv0)] });
    else if (p.t === T_POOL) { let rMax = 0; for (const C of p.C) { const r = C[2] + (C.length > 4 ? Math.min(C[3], C[4]) : 0); if (r > rMax) rMax = r; } const D = Math.max(p.ds, p.dd), runD = D * p.ls / (1 - p.lc), runS = Math.min(p.ds, p.dd) * p.ls / (1 - p.lc);
      out.push({ kind: 'pool', tag: lipTag(p.lc), arc: p.arc, depth: [Math.min(p.ds, p.dd), D], run: f1(runS), span: f1(Math.max(p.u1 - p.u0, p.v1 - p.v0)), floor: f1(2 * rMax - 2 * runD) }); }
    else if (p.t === T_CHAN) out.push({ kind: 'chan', depth: p.D, run: f1(p.w), len: f1(p.a1 - p.a0), floor: f1(2 * p.B - 2 * p.w) });
    else if (p.t === T_SWEEP && (p.sw.pro === 'bank' || p.sw.pro === 'funbox' || p.sw.pro === 'kicker')) { const S = p.sw; let lo = S.p0; for (const st of S.station) { const pf = swProf(S, st[1]); if (pf.w < lo.w) lo = pf; } out.push({ kind: S.pro === 'kicker' ? 'kicker' : 'bank', path: 1, H: f1(lo.H), run: f1(lo.w), wide: f1(S.len) }); }       // (a path kicker is a launcher, short by design: listed, not measured)
    else if (p.t === T_SWEEP && p.sw.pro === 'stairs') { const S = p.sw; out.push({ kind: 'stairs', path: 1, H: f1(Math.abs(S.station[S.station.length - 1][1] - S.station[0][1])), run: f1(S.len), wide: f1(S.wide), n: S.steps }); }
    else if (p.t === T_SWEEP && p.sw.pro !== 'quarter') continue;
    else if (p.t === T_SWEEP) { const S = p.sw; let lo = null; for (const st of S.station) { const pf = swProf(S, st[1]); if (!lo || pf.w < lo.w) lo = pf; } if (!lo) lo = S.p0; out.push({ kind: 'sweep', tag: lipTag((lo.R - lo.H) / lo.R), H: f1(lo.H), R: f1(lo.R), run: f1(p.arc ? lo.R * arcAng(lo.w / lo.R) : lo.w), arc: p.arc, len: f1(S.len), closed: S.closed }); }       // (its lowest point: the shortest run)
    else if (p.t === T_STAIRS) out.push({ kind: 'stairs', H: f1(p.y1 - p.y0), run: f1(p.ax === 0 ? p.u1 - p.u0 : p.v1 - p.v0), wide: f1(p.ax === 0 ? p.v1 - p.v0 : p.u1 - p.u0), n: p.n });
  }
  for (const r of railRuns(P.rails.filter(r => r.type !== 'coping'))) out.push({ kind: r.type, len: f1(r.len), y: f1(r.y) });
  return out;
}
export function sizeFaults(P, rules) {
  const F = [], bad = (s, what, v, min) => { if (v < min - 0.05) F.push(s.kind + ' ' + what + ' ' + v + ' m, under ' + Math.round(min * 10) / 10); };
  for (const s of placeSizes(P)) {
    if (s.kind === 'quarter') { bad(s, 'run', s.run, rules.transRun); bad(s, 'lip width', s.wide, rules.lipWide); }
    else if (s.kind === 'sweep') { bad(s, 'run', s.run, rules.transRun); bad(s, 'length', s.len, rules.lipWide); }
    else if (s.kind === 'pool') { bad(s, 'wall run', s.run, rules.transRun); bad(s, 'span', s.span, rules.bowlSpan); bad(s, 'floor', s.floor, rules.bowlFloor); }
    else if (s.kind === 'chan') { bad(s, 'wall run', s.run, rules.transRun); bad(s, 'floor', s.floor, rules.chanFloor); }
    else if ((s.kind === 'bank' && s.H >= 0.9) || s.kind === 'mound') { bad(s, 'run', s.run, rules.bankRun); if (s.kind === 'bank') bad(s, 'width', s.wide, rules.bankWide); }
    else if (s.kind === 'stairs') bad(s, 'run', s.run, rules.stairRun);
    else if (s.kind === 'rail' || s.kind === 'ledge') bad(s, 'length', s.len, rules.rail);
  }
  return F;
}
