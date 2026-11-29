// Park rooms (owner, 28 Nov 2026): every map is a grid of themed skate-park rooms laid by the seed, with wild land between them, and the grid must never show.
// The map is read in blocks of 3 x 3 cells (the world's 256 m cells). In every block the seed deals nine cards: three are parks and six are wild land, so about one cell in three is a park
// and no stretch of the map goes without one. A park never sits square in its cell: the seed shifts and turns it, its outline is a rounded shape, and its ground fades into the land around it.
// Built so far: the bowl room and the half pipe room. Until a type has its own builder its card is laid as one of those two riding rooms (owner, 28 Nov 9:57 PM ET: the parks are the game, so they must be everywhere).
// Everything is pure from (seed, cell), so the same seed gives the same parks whatever was loaded first. No Math.sqrt, sin or cos here: the sim's heights must be the same bits on every machine.
import { sstep, rngOf, cosA, sinA } from '../open/terrain.js';
import { makePlace, setPlace, placeH, placeSurface, placePieces, rotToward } from './places.js';
const TAU = 6.283185307179586;
export const ROOM_TYPES = [['bowl', 0.16], ['halfpipe', 0.16], ['grind', 0.14], ['vendor', 0.1], ['shrine', 0.1], ['chest', 0.1], ['wager', 0.06], ['rival', 0.06], ['reactor', 0.04], ['arena', 0.04], ['secret', 0.04]];
export const ROOMS_BUILT = { bowl: 1, halfpipe: 1 };
// half pipe sizes by tier: depth, flat floor width and length (metres). The walls are the bowl's arc to a 62 degree lip; the two ends are ramps up to the deck, so a run goes in at one end, across and across, and out at the other.
export const PIPE_TIERS = { easy: { depth: [2.6, 3.2], floor: [6, 8], len: [34, 42] }, medium: { depth: [3.4, 4.2], floor: [7, 9], len: [40, 50] }, hard: { depth: [4.4, 5.4], floor: [8, 10], len: [46, 56] } };
// Bowl sizes by tier, from the park design numbers (Library duel-summoner/park-design/park-params-1128.json): depth and rim-to-rim size in metres, and how many roll-out doors.
// The wall is one circular arc from the flat floor up to a lip of 62 degrees (the ground cannot stand steeper than about 70), so its radius is depth / (1 - cos 62) and its run is radius x sin 62.
export const BOWL_TIERS = { easy: { depth: [2.2, 3], size: [22, 30], doors: 0 }, medium: { depth: [3.5, 5], size: [30, 38], doors: 0 }, hard: { depth: [5, 7], size: [38, 46], doors: 0 } };       // (owner, 28 Nov 9:57 PM ET: the bowl must hold a rider swinging back and forth): no doors. You drop in over the lip from the deck, and the jump held at the lip airs you out (a Transfer, sim/ride.js pop)
const LIP_C = 0.4694716, LIP_S = 0.8829476, DOOR_SLOPE = 0.42, DECK = 3.5, BLEND = 22;
// the rim's distance from the middle as a share of the bowl's half size, by direction (c, s = cos and sin of the angle in the bowl's own frame): a round pool, a kidney with a dent on one side, a clover of three lobes with a hip between each pair
const OUTLINES = ['round', 'kidney', 'clover'], FMIN = { round: 1, kidney: 0.62, clover: 0.77 };
const outline = (kind, c, s) => (kind === 'kidney' ? (1 + 0.12 * c - 0.16 * (c * c - s * s)) / 1.16 : kind === 'clover' ? (1 + 0.13 * (4 * c * c * c - 3 * c)) / 1.13 : 1);
const lerp = (ab, t) => ab[0] + (ab[1] - ab[0]) * t;

// o: { seed, Q, EDGE, hsh, sq, r4, pre(x, z): the ground before parks, blocked(x, z, r): something the seed already fixed stands there (a landmark, a great drop), dead(P): a later fixed thing took the park's place }
export function makeParks(o) {
  const { seed, Q, EDGE, hsh, sq, r4, pre } = o, decks = new Map(), rooms = new Map(), forced = [], mod3 = v => ((v % 3) + 3) % 3, keyOf = (a, b) => (a + 4096) * 8192 + (b + 4096);
  const deckOf = (bx, bz) => { const key = keyOf(bx, bz); let D = decks.get(key); if (D) return D; const rn = rngOf(hsh(seed, bx, bz, 0x9A4B)), idx = [0, 1, 2, 3, 4, 5, 6, 7, 8]; D = [null, null, null, null, null, null, null, null, null];
    for (let i = 8; i > 0; i--) { const j = (rn() * (i + 1)) | 0, t = idx[i]; idx[i] = idx[j]; idx[j] = t; }
    for (let k = 0; k < 3; k++) { let roll = rn(), type = ROOM_TYPES[0][0]; for (const [n, w] of ROOM_TYPES) { if (roll < w) { type = n; break; } roll -= w; } D[idx[k]] = type; }
    if (o.places) { const pool = o.places.slice(); D.kinds = [null, null, null, null, null, null, null, null, null]; for (let k = 0; k < 3; k++) { const j = (rn() * pool.length) | 0; D.kinds[idx[k]] = pool[j]; if (pool.length > 1) pool.splice(j, 1); } }       // a map with built places: each block of nine cells holds one of each of its places
    decks.set(key, D); return D; };
  const typeOf = (qx, qz) => deckOf(Math.floor(qx / 3), Math.floor(qz / 3))[mod3(qz) * 3 + mod3(qx)];
  const kindOf = (qx, qz) => { const D = deckOf(Math.floor(qx / 3), Math.floor(qz / 3)); return D.kinds ? D.kinds[mod3(qz) * 3 + mod3(qx)] : null; };
  // a place's deck level: the mean of the land over its whole floor (a 5 x 5 grid), so it is sunk into a rise as much as it stands over a dip
  const levelRect = (P, x, z) => { let s = 0, n = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const u = P.A * i / 2.2, v = P.B * j / 2.2; s += pre(x + u * P.c - v * P.s, z + u * P.s + v * P.c); n++; } return s / n; };
  const roughRect = (P, x, z) => { let lo = 1e9, hi = -1e9; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const h = pre(x + P.A * i / 2.2, z + P.B * j / 2.2); if (h < lo) lo = h; if (h > hi) hi = h; } return hi - lo; };
  const shapeOf = o.shapeOf;
  function buildPlace(kind, qx, qz) {
    const x0 = qx * Q, z0 = qz * Q; if (r4(x0 + Q / 2, z0 + Q / 2) > EDGE - 500) return null;
    const rn = rngOf(hsh(seed, qx, qz, 0x9A5C)), P = makePlace(kind, rn, { shapeOf }), M = Math.max(P.A, P.B) + P.blend + 2, span = Q - 2 * M; let best = null, bs = 1e9;       // (a place turns in quarter turns, so its square footprint and blend stay inside its own cell)
    for (let t = 0; t < 10; t++) { const x = x0 + M + rn() * Math.max(0, span), z = z0 + M + rn() * Math.max(0, span); if (o.blocked(x, z, P.R)) continue; const s = roughRect(P, x, z); if (s < bs) { bs = s; best = [x, z]; } }
    if (!best || bs > 16) return null;
    setPlace(P, best[0], best[1], (rn() * 4) | 0, 0); P.hc = Math.round(levelRect(P, P.x, P.z) / 0.06) * 0.06; P.id = 'p' + qx + '_' + qz; P.qx = qx; P.qz = qz; return P;
  }
  // the level a park's deck sits at: the mean of the ground round its rim, so it is sunk into a rise as much as it stands over a dip
  const levelAt = (x, z, r) => { let s = pre(x, z), n = 1; for (let a = 0; a < 12; a++) { const t = a * TAU / 12; s += pre(x + cosA(t) * r, z + sinA(t) * r); n++; } return s / n; };
  const roughAt = (x, z, r) => { let lo = pre(x, z), hi = lo; for (const f of [0.5, 1]) for (let a = 0; a < 10; a++) { const t = a * TAU / 10, h = pre(x + cosA(t) * r * f, z + sinA(t) * r * f); if (h < lo) lo = h; if (h > hi) hi = h; } return hi - lo; };
  function bowlShape(rn, tier) {
    const T = BOWL_TIERS[tier], D = lerp(T.depth, rn()), kind = OUTLINES[(rn() * OUTLINES.length) | 0], Ra = D / (1 - LIP_C), w = Ra * LIP_S, R0 = Math.max(lerp(T.size, rn()) / 2, (w + 4) / FMIN[kind]), doors = [], a0 = rn() * TAU;
    for (let k = 0; k < T.doors; k++) { const a = a0 + k * (T.doors === 2 ? 1.9 : TAU / T.doors) + (rn() - 0.5) * 0.3; doors.push([cosA(a), sinA(a)]); }       // two doors stand about 110 degrees apart, never face to face: a rider who comes in one door and holds forward meets the far wall, not the way out
    return { type: 'bowl', tier, D, kind, Ra, w, R0, doors, doorW: 2.2, deck: DECK, blend: BLEND, R: R0 + DECK + BLEND };
  }
  function pipeShape(rn, tier) {
    const T = PIPE_TIERS[tier], D = lerp(T.depth, rn()), Ra = D / (1 - LIP_C), w = Ra * LIP_S, B = w + lerp(T.floor, rn()) / 2, A = lerp(T.len, rn()) / 2, ramp = D / DOOR_SLOPE;
    return { type: 'halfpipe', tier, D, kind: 'pipe', Ra, w, B, A, ramp, R0: sq(A * A + B * B), doors: [[1, 0], [-1, 0]], doorW: B, deck: DECK, blend: BLEND, R: sq(A * A + B * B) + DECK + BLEND };
  }
  const place = (P, x, z, yaw) => { P.x = Math.round(x * 100) / 100; P.z = Math.round(z * 100) / 100; P.yaw = yaw; P.c = cosA(yaw); P.s = sinA(yaw); P.hc = levelAt(P.x, P.z, P.R0 + P.deck); return P; };
  function build(type, qx, qz) {
    const x0 = qx * Q, z0 = qz * Q; if (r4(x0 + Q / 2, z0 + Q / 2) > EDGE - 500) return null;
    const rn = rngOf(hsh(seed, qx, qz, 0x9A4C)), tr = rn(), tier = tr < 0.5 ? 'easy' : tr < 0.85 ? 'medium' : 'hard', P = type === 'halfpipe' ? pipeShape(rn, tier) : bowlShape(rn, tier), span = Q - 2 * (P.R + 4); let best = null, bs = 1e9;
    for (let t = 0; t < 8; t++) { const x = x0 + P.R + 4 + rn() * span, z = z0 + P.R + 4 + rn() * span; if (o.blocked(x, z, P.R)) continue; const s = roughAt(x, z, P.R0 + P.deck); if (s < bs) { bs = s; best = [x, z]; } }       // the calmest of eight spots: a bowl wants ground that does not fight it
    if (!best || bs > 9) return null;       // every spot is taken or too rough: this cell stays wild
    P.id = 'p' + qx + '_' + qz; P.qx = qx; P.qz = qz; return place(P, best[0], best[1], rn() * TAU);
  }
  // a hand-built map (o.fixed, from src/data/plans): every room stands where the plan puts it, at its own level; no other cell holds one
  const byId = {}, fcell = new Map(), NONE = []; if (o.fixed) for (const F of o.fixed) { const P = makePlace(F.id, rngOf(hsh(seed, 3, 9, 0x9A60)), { shapeOf }); setPlace(P, F.x, F.z, F.rot, F.y); P.id = F.id; P.plan = F.kind; P.qx = Math.floor(F.x / Q); P.qz = Math.floor(F.z / Q); const rt = { camp: 'vendor', den: 'chest', rival: 'rival' }[F.kind]; if (rt) P.room = rt; rooms.set(keyOf(P.qx, P.qz), P); byId[F.id] = P;
    for (let j = Math.floor((P.z - P.R) / Q); j <= Math.floor((P.z + P.R) / Q); j++) for (let i = Math.floor((P.x - P.R) / Q); i <= Math.floor((P.x + P.R) / Q); i++) { const k = keyOf(i, j), L = fcell.get(k); if (L) L.push(P); else fcell.set(k, [P]); } }       /* a planned place sits on a cell corner, so it is listed in every cell it reaches (29 Nov: only its own quarter was felt) */
  const roomOf = (qx, qz) => { const key = keyOf(qx, qz); let P = rooms.get(key); if (P !== undefined) return P; if (o.fixed) { rooms.set(key, null); return null; } rooms.set(key, null);       // (null while it is being built: nothing the build reads can see a half-made park)
    const type = typeOf(qx, qz), RL = o.rooms && type && o.rooms[type], kind = RL ? RL[(hsh(seed, qx, qz, 0x9A51) >>> 0) % RL.length] : o.places && type ? kindOf(qx, qz) : null, t2 = !type ? null : ROOMS_BUILT[type] ? type : (hsh(seed, qx, qz, 0x9A4F) & 1) ? 'halfpipe' : 'bowl'; P = kind ? buildPlace(kind, qx, qz) : t2 ? build(t2, qx, qz) : null; if (P && RL) P.room = type; rooms.set(key, P); return P; };       /* a map with its own rooms (a rival ring...) deals one of them to each cell of that type */
  const live = P => P && !(o.dead && o.dead(P));
  // how far the door nearest this direction opens the wall here: 1 in the middle of a door, 0 away from one
  const doorK = (P, c, s, rho) => { let n = 0; for (const [dc, ds] of P.doors) { const cd = c * dc + s * ds; if (cd <= 0.3) continue; const k = 1 - sstep(P.doorW, P.doorW + 1.6, rho * sq(Math.max(0, 2 * (1 - cd)))); if (k > n) n = k; } return n; };
  // a point in a park's own frame: [metres inside the rim (negative outside), door weight, rim distance, cos, sin]
  const local = (P, x, z) => { const dx = x - P.x, dz = z - P.z, r = sq(dx * dx + dz * dz), u = dx * P.c + dz * P.s, v = -dx * P.s + dz * P.c, c = r > 1e-6 ? u / r : 1, s = r > 1e-6 ? v / r : 0, rho = P.R0 * outline(P.kind, c, s); return [rho - r, rho, c, s, r]; };
  // a half pipe in its own frame: [metres inside the long rim, metres inside the end, u along, v across]
  const plocal = (P, x, z) => { const dx = x - P.x, dz = z - P.z, u = dx * P.c + dz * P.s, v = -dx * P.s + dz * P.c, av = v < 0 ? -v : v, au = u < 0 ? -u : u; return [P.B - av, P.A - au, u, v]; };
  const wallY = (P, t) => t <= 0 ? -P.D : t >= P.w ? 0 : -P.D + P.Ra - sq(P.Ra * P.Ra - t * t);       // t: metres out from the edge of the flat floor
  function pipeH(P, x, z, h) {
    const L = plocal(P, x, z), dW = L[0], dE = L[1], d = dW < dE ? dW : dE; let y;
    if (d >= 0) { const k = dE >= P.ramp ? 1 : dE / P.ramp, ramp = -P.D * k * k * (3 - 2 * k); y = wallY(P, P.w - dW); if (ramp > y) y = ramp; } else y = 0;       // the floor rises to the deck at both ends; the walls stand over it
    const m = d >= -P.deck ? 1 : 1 - sstep(P.deck, P.deck + P.blend, -d);
    return h + (P.hc + y - h) * m;
  }
  function bowlH(P, x, z, h) {
    const dx = x - P.x, dz = z - P.z; if (dx * dx + dz * dz >= P.R * P.R) return h; if (P.type === 'place') return placeH(P, x, z, h); if (P.type === 'halfpipe') return pipeH(P, x, z, h);
    const L = local(P, x, z), d = L[0], t = P.w - d; let y = -P.D;       // t: metres out from the edge of the flat floor
    if (t > 0) { const wall = t >= P.w ? 0 : -P.D + P.Ra - sq(P.Ra * P.Ra - t * t), n = doorK(P, L[2], L[3], L[1]);
      if (n > 0) { const len = P.D / DOOR_SLOPE, k = t >= len ? 1 : t / len, ramp = -P.D * (1 - k * k * (3 - 2 * k)); y = wall + (ramp - wall) * n; } else y = wall; }       // a door: the wall gives way to a gentle ramp that runs out through the deck
    const m = d >= -P.deck ? 1 : 1 - sstep(P.deck, P.deck + P.blend, -d);
    return h + (P.hc + y - h) * m;
  }
  const near = (x, z, pad) => { const out = [], m = pad || 0; for (const P of forced) if (live(P) && (x - P.x) * (x - P.x) + (z - P.z) * (z - P.z) < (P.R + m) * (P.R + m)) out.push(P);
    for (let j = Math.floor((z - m) / Q); j <= Math.floor((z + m) / Q); j++) for (let i = Math.floor((x - m) / Q); i <= Math.floor((x + m) / Q); i++) { if (o.fixed) { for (const P of fcell.get(keyOf(i, j)) || NONE) if (live(P) && out.indexOf(P) < 0 && (x - P.x) * (x - P.x) + (z - P.z) * (z - P.z) < (P.R + m) * (P.R + m)) out.push(P); continue; } const P = roomOf(i, j); if (live(P) && (x - P.x) * (x - P.x) + (z - P.z) * (z - P.z) < (P.R + m) * (P.R + m)) out.push(P); } return out; };
  // a half pipe's grind lips and vert lines: along both long rims, between the end ramps; its two ends are its doors
  function pipePieces(P) { const coping = [], quarters = [], r2 = v => Math.round(v * 100) / 100, y = Math.round((P.hc + 0.3) * 100) / 100, u0 = -P.A + P.ramp * 0.6, u1 = P.A - P.ramp * 0.6, n = Math.max(4, Math.round((u1 - u0) / 2.2)), at = (u, v) => [P.x + u * P.c - v * P.s, P.z + u * P.s + v * P.c];
    for (const sd of [1, -1]) { const ox = -P.s * sd, oz = P.c * sd; for (let k = 0; k < n; k++) { const ua = u0 + (u1 - u0) * k / n, ub = u0 + (u1 - u0) * (k + 1) / n, a = at(ua, P.B * sd), b = at(ub, P.B * sd), m = at((ua + ub) / 2, (P.B - 0.3) * sd);
      coping.push([r2(a[0]), y, r2(a[1]), r2(b[0]), y, r2(b[1])]); quarters.push([r2(m[0]), r2(P.hc), r2(m[1]), r2(ox), r2(oz), r2(ub - ua + 0.8), 'park']); } }
    const doors = [1, -1].map(sd => { const e = at(P.A * sd, 0); return { x: e[0], z: e[1], ux: P.c * sd, uz: P.s * sd }; });
    return { coping, quarters, doors }; }
  const api = {
    forced, byId, fixed: !!o.fixed, roomOf: (qx, qz) => { const P = roomOf(qx, qz); return live(P) ? P : null; }, typeOf, near,
    // the ground with the parks cut into it
    h(x, z, h) { for (const P of forced) if (live(P)) h = bowlH(P, x, z, h); if (o.fixed) { for (const P of fcell.get(keyOf(Math.floor(x / Q), Math.floor(z / Q))) || NONE) if (live(P)) h = bowlH(P, x, z, h); return h; } const P = roomOf(Math.floor(x / Q), Math.floor(z / Q)); return live(P) ? bowlH(P, x, z, h) : h; },
    // every park that touches a rectangle (a dealt room stays inside its own cell; a forced or planned place can lie across cells)
    inRect(x0, z0, x1, z1) { const out = []; for (const P of forced) if (live(P) && P.x + P.R > x0 && P.x - P.R < x1 && P.z + P.R > z0 && P.z - P.R < z1) out.push(P);
      for (let j = Math.floor(z0 / Q); j <= Math.floor(z1 / Q); j++) for (let i = Math.floor(x0 / Q); i <= Math.floor(x1 / Q); i++) { if (o.fixed) { for (const P of fcell.get(keyOf(i, j)) || NONE) if (live(P) && out.indexOf(P) < 0 && P.x + P.R > x0 && P.x - P.R < x1 && P.z + P.R > z0 && P.z - P.R < z1) out.push(P); continue; } const P = roomOf(i, j); if (live(P) && P.x + P.R > x0 && P.x - P.R < x1 && P.z + P.R > z0 && P.z - P.R < z1) out.push(P); } return out; },
    // points that stand for a park's ground when other things look for room (the middle, a ring half way out, a ring at the edge)
    // every place that touches a rectangle
    placesIn(x0, z0, x1, z1) { return api.inRect(x0, z0, x1, z1).filter(P => P.type === 'place'); },
    // the start place (world.js picks the spot): its open front turned toward the start
    forcePlace(kind, x, z, sx, sz) { const P = makePlace(kind, rngOf(hsh(seed, 1, 7, 0x9A5D)), { shapeOf }); setPlace(P, x, z, rotToward(sx - x, sz - z), 0); P.hc = Math.round(levelRect(P, P.x, P.z) / 0.06) * 0.06; P.id = 'pstart'; P.start = true; forced.push(P); return P; },
    placeFor(kind) { return makePlace(kind, rngOf(hsh(seed, 1, 7, 0x9A5D)), { shapeOf }); }, roughRect: (P, x, z) => roughRect(P, x, z),
    keeps(P) { if (P.keep) return P.keep; const K = [{ x: P.x, z: P.z, park: P.id }]; for (const [f, n] of [[0.5, 6], [0.95, 12]]) for (let a = 0; a < n; a++) { const t = a * TAU / n; K.push({ x: P.x + cosA(t) * P.R * f, z: P.z + sinA(t) * P.R * f, park: P.id }); } return (P.keep = K); },
    // a start park: the same bowl room, put where the start can see it (world.js picks the spot once the start is known)
    force(x, z, yaw, tier, rnSeed) { const P = bowlShape(rngOf(hsh(seed, rnSeed | 0, 7, 0x9A4D)), tier || 'easy'); P.id = 'pstart'; P.start = true; place(P, x, z, yaw); forced.push(P); return P; },
    shapeFor(tier, rnSeed) { return bowlShape(rngOf(hsh(seed, rnSeed | 0, 7, 0x9A4D)), tier || 'easy'); },
    roughAt,
    // the pieces a bowl carries for the sim and the view: the grind lip round the rim (it stops at each door) and the lines where a rider coming up the wall goes vert
    pieces(P) { if (P.pieces) return P.pieces; if (P.type === 'place') return placePieces(P); if (P.type === 'halfpipe') return (P.pieces = pipePieces(P)); const N = Math.max(28, Math.round(TAU * P.R0 / 2.2)), V = [], coping = [], quarters = [];
      for (let k = 0; k < N; k++) { const a = k * TAU / N, c = cosA(a), s = sinA(a), rho = P.R0 * outline(P.kind, c, s), ox = c * P.c - s * P.s, oz = c * P.s + s * P.c; V.push({ x: P.x + ox * rho, z: P.z + oz * rho, ox, oz, rho, door: doorK(P, c, s, rho) > 0.5 }); }
      for (let k = 0; k < N; k++) { const A = V[k], B = V[(k + 1) % N]; if (A.door || B.door) continue; const y = Math.round((P.hc + 0.3) * 100) / 100, r2 = v => Math.round(v * 100) / 100;
        coping.push([r2(A.x), y, r2(A.z), r2(B.x), y, r2(B.z)]);
        const mx = (A.x + B.x) / 2, mz = (A.z + B.z) / 2, ux = (A.ox + B.ox) / 2, uz = (A.oz + B.oz) / 2, ul = sq(ux * ux + uz * uz) || 1, len = sq((B.x - A.x) * (B.x - A.x) + (B.z - A.z) * (B.z - A.z));
        quarters.push([r2(mx - ux / ul * 0.3), r2(P.hc), r2(mz - uz / ul * 0.3), r2(ux / ul), r2(uz / ul), r2(len + 0.8), 'park']); }
      return (P.pieces = { coping, quarters, doors: P.doors.map(([dc, ds]) => { const rho = P.R0 * outline(P.kind, dc, ds), ox = dc * P.c - ds * P.s, oz = dc * P.s + ds * P.c; return { x: P.x + ox * rho, z: P.z + oz * rho, ux: ox, uz: oz }; }) }); },
    // what the ground is made of at a point of a park: 'floor', 'wall', 'lip', 'deck', or null outside (a wall also says n, how far a door opens it there)
    surface(x, z) { for (const P of near(x, z, 0)) { if (P.type === 'place') { const ps = placeSurface(P, x, z); if (ps) return ps; continue; } if (P.type === 'halfpipe') { const L = plocal(P, x, z), dW = L[0], dE = L[1], d = dW < dE ? dW : dE; if (d < -P.deck - 6) continue; if (d < -P.deck) return { P, kind: 'skirt', k: 1 - (-d - P.deck) / 6 }; if (d < 0) return { P, kind: 'deck', k: 1, d };
        const n = dE < P.ramp * 0.6 ? 1 : 0; if (dW < 0.7 && !n) return { P, kind: 'lip', k: 1, d: dW }; return { P, kind: dW > P.w && dE > P.ramp ? 'floor' : 'wall', k: 1, d: dW < dE ? dW : dE, n, u: L[2], v: L[3] }; }
      const L = local(P, x, z), d = L[0]; if (d < -P.deck - 6) continue; if (d < -P.deck) return { P, kind: 'skirt', k: 1 - (-d - P.deck) / 6 }; if (d < 0) return { P, kind: 'deck', k: 1, d }; const n = d < 0.7 ? doorK(P, L[2], L[3], L[1]) : 0; if (d < 0.7 && n < 0.3) return { P, kind: 'lip', k: 1, d }; return { P, kind: d > P.w ? 'floor' : 'wall', k: 1, d, n }; } return null; },
  };
  return api;
}
