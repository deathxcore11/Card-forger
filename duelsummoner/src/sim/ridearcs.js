// Ride arcs (park objectives, DECIDED 2 Dec: park-design/park-objectives-pickups-1202.md section 4): the lines a rider takes through the air over each placed pipe, kicker,
// rail and named gap, from the ride sim's own numbers (src/sim/ride.js, src/data/feel.js), so the map maker can snap a pickup onto a ride line and badge whether a rider can take it.
//   rideArcs(x, o)        x: a built place, a park record, one op ([kind, ...]), an editor piece { ops }, a prop { id, u, v }, or a gap mark { k: 'gap', a, b }.
//                         Returns [{ line: 'cruise' | 'fast' | 'vert', kind: 'lip' | 'kicker' | 'rail' | 'gap', at: [u, v], pts: [[u, y, v], ...] }] in the park's frame,
//                         y over the park's ground. Every point is the rider's MIDDLE (the card plus 1.2 m: a rider is 2.4 m), where a pickup is caught.
//   reachCheck(pt, arcs, o)   pt [u, y, v]: a pickup's middle. { pass, d, miss, line, kind, at } : pass when the nearest arc passes within o.catch (1 m) of it; miss is how far
//                         past the catch it is (0 on a pass). o.line keeps only that line's arcs; o.ground (the floor's height under pt) adds the line of a rider rolling on
//                         the ground, its middle 1.2 m over the floor (line and kind 'ground').
// The lines: cruise is the push speed with no pop, fast the crouch's speed with a full timed pop stacked on a lip, vert the card's top speed with the same stack.
//   lip (a quarter, a bowl, a channel wall, a swept quarter): the card goes straight up over the coping and back (the launch lock), so each lip gives a column per line;
//   kicker (a swept kicker): the card leaves its lip with the climb it carried (at most a 31 degree ramp's) and its speed along the ground, cruise and fast;
//   rail: the grind line itself (cruise; a path rail's pieces joined into one line, its per-point heights kept) and the hop off each end (fast; a closed loop has none); gap (a gap mark a to b): the throw that lands on b from a at cruise and at fast speed (none when the
//   card cannot make it). Banks and crests are not drawn: their launch depends on the ground behind them.
import { RIDE, ARC, CTRL } from './ride.js';
import { FEEL } from '../data/feel.js';
import { evalLocal, lastEval, MODE_SIM, placePieces, PART_T, placeSpec } from '../gen/world/places.js';
import { buildPark, parkPlace, modelOf } from './parkformat.js';
import { RIDER_MID, PARKOBJ } from '../data/parkobj.js';

const DT = 1 / 120, r2 = v => Math.round(v * 100) / 100;
// the three lines' numbers, read from the ride sim each call (the feel table can move them)
export function lineNumbers() {
  const R = FEEL.ride || {}, g = RIDE.gravity, cruise = R.cruise || RIDE.pushTo || 14, fast = R.push || RIDE.pushMax || 18, top = R.top || RIDE.top || 30;
  const stack = 2 * g * RIDE.popHi * ARC.stack, lip = s => Math.min(ARC.popHi, Math.max(ARC.popLo, s * 0.62));       // the lip's launch (ride.js pop) and a full crouch let go on the way up (its timed stack)
  return { g, fall: CTRL.fallMul, hang: CTRL.hang, hangVy: CTRL.hangVy, hangAfter: CTRL.hangAfter, speed: { cruise, fast, vert: top },
    lipVy: { cruise: lip(cruise), fast: Math.sqrt(lip(fast) * lip(fast) + stack), vert: Math.sqrt(lip(top) * lip(top) + stack) }, hopVy: Math.sqrt(2 * g * RIDE.popHi), climb: 0.6 };
}
// one air from (u, y, v) moving (hu, hv) m/s along the ground and vy up, under the ride's gravity (heavier on the way down, a short hang at the top of a long air), until it
// comes down through floor(u, v) or T seconds pass. Points are the rider's middle.
function fly(N, u, y, v, hu, hv, vy, floor, T) {
  const pts = [[r2(u), r2(y + RIDER_MID), r2(v)]]; let t = 0, k = 0;
  while (t < (T || 4)) {
    const Gk = N.g * (vy < 0 ? N.fall : 1) * (t > N.hangAfter && vy < N.hangVy && vy > -N.hangVy ? N.hang : 1);
    vy -= Gk * DT; u += hu * DT; v += hv * DT; y += vy * DT; t += DT; k++;
    const f = floor ? floor(u, v) : -1e9; if (vy < 0 && y <= f) { pts.push([r2(u), r2(f + RIDER_MID), r2(v)]); break; }
    if (k % 6 === 0) pts.push([r2(u), r2(y + RIDER_MID), r2(v)]);
  }
  return pts;
}
const apexOf = (N, vy) => vy * vy / (2 * N.g);
// the ground of a built place under a point (a sweep's invisible wall is not ground)
function groundOf(P) {
  return (u, v) => { const uu = Math.max(-P.A, Math.min(P.A, u)), vv = Math.max(-P.B, Math.min(P.B, v)); const h = evalLocal(P, uu, vv, MODE_SIM).h; const o = lastEval(); return o.fence ? h - 30 : h; };
}
// the vert lines of every lip, in the place's own frame (placePieces on a copy laid at the origin)
function lipLines(P) {
  const L = Object.assign({}, P, { x: 0, z: 0, c: 1, s: 0, hc: 0, pieces: undefined }); return placePieces(L).quarters;
}
function arcsOfPlace(P, marks) {
  const N = lineNumbers(), out = [], G = groundOf(P);
  for (const q of lipLines(P)) {       // [u, y, v, ou, ov, len, 'park']: a point 0.3 m down the wall from the rim, the way out over the deck
    const u = q[0], v = q[2], top = G(u + q[3] * 0.28, v + q[4] * 0.28);
    for (const line of ['cruise', 'fast', 'vert']) { const a = apexOf(N, N.lipVy[line]), pts = [];
      for (let h = 0; h <= a + 1e-6; h += 0.5) pts.push([r2(u), r2(top + h + RIDER_MID), r2(v)]);
      pts.push([r2(u), r2(top + a + RIDER_MID), r2(v)]); out.push({ line, kind: 'lip', at: [r2(u), r2(v)], top: r2(top), apex: r2(a), pts }); }
  }
  for (const p of P.parts) if (p.t === PART_T.sweep && p.sw.pro === 'kicker') {       // a path kicker's lip: launched along its outward way with the climb it carried
    const S = p.sw, slope = Math.min(N.climb, (S.ls || 0.53) / Math.max(0.05, S.lc || 0.85));
    for (const c of S.cope) { const u = (c.a[0] + c.b[0]) / 2, v = (c.a[2] + c.b[2]) / 2, y = G(u - c.ou * 0.1, v - c.ov * 0.1);
      for (const line of ['cruise', 'fast']) { const s = N.speed[line]; out.push({ line, kind: 'kicker', at: [r2(u), r2(v)], pts: fly(N, u, y, v, c.ou * s, c.ov * s, s * slope, G) }); } }
  }
  for (const C of railChains(P.rails)) {       // a rail, a ledge's line, a pole, a path rail (its per-point heights, a closed loop, two joined): the grind (cruise) and the hop off each end (fast)
    const Q = C.pts, pts = [[r2(Q[0][0]), r2(Q[0][1] + RIDER_MID), r2(Q[0][2])]];
    for (let i = 1; i < Q.length; i++) { const a = Q[i - 1], b = Q[i], n = Math.max(1, Math.ceil(Math.sqrt((b[0] - a[0]) * (b[0] - a[0]) + (b[2] - a[2]) * (b[2] - a[2])))); for (let k = 1; k <= n; k++) { const t = k / n; pts.push([r2(a[0] + (b[0] - a[0]) * t), r2(a[1] + (b[1] - a[1]) * t + RIDER_MID), r2(a[2] + (b[2] - a[2]) * t)]); } }
    const mid = pts[Math.floor(pts.length / 2)]; out.push({ line: 'cruise', kind: 'rail', at: [mid[0], mid[2]], closed: C.closed, pts });
    if (C.closed) continue; const s = N.speed.cruise;       // a closed loop has no end to hop off
    for (const [e, f] of [[Q[Q.length - 1], Q[Q.length - 2]], [Q[0], Q[1]]]) { const du = e[0] - f[0], dv = e[2] - f[2], L = Math.sqrt(du * du + dv * dv) || 1; out.push({ line: 'fast', kind: 'rail', at: [r2(e[0]), r2(e[2])], pts: fly(N, e[0], e[1], e[2], du / L * s, dv / L * s, N.hopVy, G, 2) }); }
  }
  for (const m of marks || []) if (m && m.k === 'gap') for (const A of gapArcs(N, m, G)) out.push(A);
  return out;
}
// a place's grind lines joined end to end into chains (a path rail is built as many short pieces; a closed loop comes back to its first point; rails of a kind that share an
// end are one line). Each chain: { pts: [[u, y, v], ...], closed, type }
export function railChains(rails) {
  const segs = (rails || []).filter(R => R.type !== 'coping' && (R.b[0] - R.a[0]) * (R.b[0] - R.a[0]) + (R.b[2] - R.a[2]) * (R.b[2] - R.a[2]) >= 0.0025), key = (p, t) => t + ':' + Math.round(p[0] * 50) + ',' + Math.round(p[1] * 50) + ',' + Math.round(p[2] * 50);
  const ends = new Map(); segs.forEach((R, i) => { for (const e of [R.a, R.b]) { const k = key(e, R.type); if (!ends.has(k)) ends.set(k, []); ends.get(k).push(i); } });
  const used = new Uint8Array(segs.length), out = [], next = (p, t) => (ends.get(key(p, t)) || []).find(j => !used[j]);
  for (let i = 0; i < segs.length; i++) { if (used[i]) continue; used[i] = 1; const t = segs[i].type, pts = [segs[i].a, segs[i].b];
    for (let j; (j = next(pts[pts.length - 1], t)) !== undefined;) { used[j] = 1; const R = segs[j]; pts.push(key(R.a, t) === key(pts[pts.length - 1], t) ? R.b : R.a); }
    for (let j; (j = next(pts[0], t)) !== undefined;) { used[j] = 1; const R = segs[j]; pts.unshift(key(R.a, t) === key(pts[0], t) ? R.b : R.a); }
    let L = 0; for (let k = 1; k < pts.length; k++) L += Math.sqrt((pts[k][0] - pts[k - 1][0]) * (pts[k][0] - pts[k - 1][0]) + (pts[k][2] - pts[k - 1][2]) * (pts[k][2] - pts[k - 1][2]));
    if (L >= 0.5) out.push({ pts, closed: pts.length > 3 && key(pts[0], t) === key(pts[pts.length - 1], t), type: t }); }
  return out;
}
// a named gap: the throw from a that comes down on b, at cruise and at fast speed (both ways); a line the card cannot make (it would need more than the biggest lip's launch) is left out
function gapArcs(N, m, G) {
  const out = []; if (!Array.isArray(m.a) || !Array.isArray(m.b)) return out;
  for (const [A, B] of [[m.a, m.b], [m.b, m.a]]) { const au = A[0], av = A[1], bu = B[0], bv = B[1], du = bu - au, dv = bv - av, D = Math.sqrt(du * du + dv * dv); if (D < 0.5) continue;
    const ya = G ? Math.max(G(au, av), A[2] || 0) : A[2] || 0, yb = G ? Math.max(G(bu, bv), B[2] || 0) : B[2] || 0;
    for (const line of ['cruise', 'fast']) { const s = N.speed[line], hu = du / D * s, hv = dv / D * s, land = () => yb;
      let lo = 0, hi = N.lipVy.vert, ok = false; for (let it = 0; it < 30; it++) { const vy = (lo + hi) / 2, P = fly(N, au, ya, av, hu, hv, vy, land, 6), e = P[P.length - 1], got = (e[0] - au) * du / D + (e[2] - av) * dv / D; if (got >= D) { hi = vy; ok = true; } else lo = vy; }
      if (!ok) continue; out.push({ line, kind: 'gap', at: [r2((au + bu) / 2), r2((av + bv) / 2)], name: m.name || null, pts: fly(N, au, ya, av, hu, hv, hi, land, 6) }); }
    if (!m.both) break; }
  return out;
}
// ---- the inputs the map maker has: a whole park, one op, one piece, one prop, one gap ----
const CACHE = new Map();
function recordOf(x) {
  if (Array.isArray(x) && typeof x[0] === 'string') return { A: 200, B: 200, ops: [x] };
  if (x && Array.isArray(x.ops) && (x.A > 0 || x.B > 0)) return x;
  if (x && Array.isArray(x.ops)) return { A: 200, B: 200, ops: x.ops };
  if (x && typeof x.id === 'string' && modelOf(x.id) && Number.isFinite(x.u) && Number.isFinite(x.v)) return { A: 200, B: 200, ops: [], props: [x] };
  return null;
}
export function rideArcs(x, o) {
  o = o || {}; if (!x) return [];
  if (x.k === 'gap') return gapArcs(lineNumbers(), Object.assign({ both: true }, x), null);
  if (Array.isArray(x.parts) && x.bins) return arcsOfPlace(x, o.marks || x.marks || (placeSpec(x.kind) || {}).marks || []);
  const rec = recordOf(x); if (!rec) return [];
  const key = JSON.stringify(rec); if (CACHE.has(key)) return CACHE.get(key);
  const B = buildPark(rec), P = B.ok ? parkPlace(B.spec) : null, out = P ? arcsOfPlace(P, rec.marks) : [];
  CACHE.set(key, out); if (CACHE.size > 32) CACHE.delete(CACHE.keys().next().value);
  return out;
}
// the nearest point of a polyline to p, and how far
function nearSeg(p, a, b, best) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L2 = dx * dx + dy * dy + dz * dz; let t = L2 > 1e-9 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy + (p[2] - a[2]) * dz) / L2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
  const x = a[0] + dx * t, y = a[1] + dy * t, z = a[2] + dz * t, d = Math.sqrt((p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y) + (p[2] - z) * (p[2] - z));
  if (d < best.d) { best.d = d; best.at = [r2(x), r2(y), r2(z)]; } return best;
}
export function reachCheck(pt, arcs, o) {
  o = o || {}; const C = o.catch > 0 ? o.catch : PARKOBJ.catch, out = { pass: false, d: Infinity, miss: Infinity, line: null, kind: null, at: null };
  if (!Array.isArray(pt) || !Array.isArray(arcs)) return out;
  for (const A of arcs) { if (o.line && A.line !== o.line) continue; const P = A.pts, b = { d: Infinity, at: null };
    if (P.length === 1) nearSeg(pt, P[0], P[0], b); for (let i = 1; i < P.length; i++) nearSeg(pt, P[i - 1], P[i], b);
    if (b.d < out.d) { out.d = r2(b.d); out.at = b.at; out.line = A.line; out.kind = A.kind; } }
  if (Number.isFinite(o.ground)) { const d = r2(Math.abs(pt[1] - (o.ground + RIDER_MID))); if (d <= C + 1e-9 && d < out.d) { out.d = d; out.at = [pt[0], r2(o.ground + RIDER_MID), pt[2]]; out.line = 'ground'; out.kind = 'ground'; } }       // rolling on the ground under it: the rider's middle passes 1.2 m over the floor
  if (out.d < Infinity) { out.pass = out.d <= C + 1e-9; out.miss = out.pass ? 0 : r2(out.d - C); }
  return out;
}
