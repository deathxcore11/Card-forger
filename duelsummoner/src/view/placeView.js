// How a skate place looks (gen/world/places.js): the paint of every 25 cm ground column of its floor, pools, stairs and ledges, and one mesh per place for what stands up out of it:
// the walls in courses with blind arches, the columns and their lintels, handrails, the gold grind edges, statues, palms, urns, the aqueduct's arcade, the map's structure model.
// All of it in the place's own frame (u, v, height over the deck), turned into the world by the place's quarter turn, so a box stays a box on the block grid.
import { MAT, MAT_NAME, Z_LIP, Z_WALL, Z_FLOOR, Z_DECK, MODE_VIEW, evalLocal, PART_T } from '../gen/world/places.js';
import { activePalette, setActivePalette, applyLook, paletteById, defaultPaletteFor } from '../gen/world/palette.js';
import { partTint, TINT_K } from '../gen/world/parkstyle.js';
const mixc = (a, b, t) => { const m = s => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t); return (m(16) << 16) | (m(8) << 8) | m(0); };
const dim = (c, k) => ((Math.min(255, Math.round(((c >> 16) & 255) * k)) << 16) | (Math.min(255, Math.round(((c >> 8) & 255) * k)) << 8) | Math.min(255, Math.round((c & 255) * k)));
const hash = (a, b) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const fr = (x, m) => { const t = x / m; return t - Math.floor(t); };
// What a place is painted in comes from the map's palette (src/data/palettes, src/gen/world/palette.js): one palette for every piece. usePalette sets the one in force, a palette object as the
// level editor holds it (raw '#rrggbb' JSON or compiled), with a look of its own laid over it when look is given; applyLook(palette, look) gives that effective palette on its own.
export { applyLook };
// the models a place stands (palms, a prop's baked model) come from src/view/openDressing.js, which registers them here when it loads: this file reads no page, so the level editor imports it whole
let dress = null;
export function setPlaceDressing(d) { dress = d || null; }
// placed models that could not be drawn (no baked file, or it failed to load): id -> { w, d, h } footprint. Each is drawn as a loud red marker, never as nothing or a plain box,
// so a missing model is seen at once in Test Drop (the bench lists them in its faults, code model-missing).
let missingKits = new Map();
export function setMissingKits(m) { missingKits = m instanceof Map ? m : new Map(Object.entries(m || {})); }
export function setPlacePalette(id) { return setActivePalette(paletteById(id) || defaultPaletteFor('desert')); }       // (deprecated: usePalette takes the palette itself; this takes a built-in palette's id)
export function usePalette(p, look) { return setActivePalette(look ? applyLook(p, look) : p); }
let landSand = null;
export function setPlaceSand(f) { landSand = f || null; }
let goneAt = null; export function setPlaceGone(f) { goneAt = f || null; }       // a park prop the rider smashed (src/sim/smash.js): its model is left out when its place is laid again (view/openMesh.js)       // the land's own sand colour at a point (view/openMesh.js), so drifts and dust match the dunes
const sandAt0 = (x, z) => (landSand ? landSand(x, z) : activePalette().mats.sand.tones[0]);
export const fallbackPaint = () => activePalette().mats.paving.tones[0];
// the colour of one ground column of a place (o: the place's own reading of that point, h its height over the deck)
const vn = (x, z, S) => { const gx = x / S, gz = z / S, i = Math.floor(gx), j = Math.floor(gz), tx = gx - i, tz = gz - j, sx = tx * tx * (3 - 2 * tx), sz = tz * tz * (3 - 2 * tz), a = hash(i, j), b = hash(i + 1, j), cc = hash(i, j + 1), d = hash(i + 1, j + 1); return (a * (1 - sx) + b * sx) * (1 - sz) + (cc * (1 - sx) + d * sx) * sz; };       // smooth value noise
// how far each metre of a place's deck lies from open sand (its own sand pad or the land past its edge), worked out once per place: 1 m cells, a two pass chamfer
function chamfer(D, nu, nv) {
  const R2 = 1.4142;
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { let d = D[j * nu + i]; if (i) d = Math.min(d, D[j * nu + i - 1] + 1); if (j) { d = Math.min(d, D[(j - 1) * nu + i] + 1); if (i) d = Math.min(d, D[(j - 1) * nu + i - 1] + R2); if (i < nu - 1) d = Math.min(d, D[(j - 1) * nu + i + 1] + R2); } D[j * nu + i] = d; }
  for (let j = nv - 1; j >= 0; j--) for (let i = nu - 1; i >= 0; i--) { let d = D[j * nu + i]; if (i < nu - 1) d = Math.min(d, D[j * nu + i + 1] + 1); if (j < nv - 1) { d = Math.min(d, D[(j + 1) * nu + i] + 1); if (i < nu - 1) d = Math.min(d, D[(j + 1) * nu + i + 1] + R2); if (i) d = Math.min(d, D[(j + 1) * nu + i - 1] + R2); } D[j * nu + i] = d; }
}
const FLATS = new Set([MAT.pave, MAT.terr, MAT.sand]);       /* pave2 (mat 2) at ground is laid paving that keeps its edge: a road, a court (map thread, 29 Nov); it counts as something a rider uses */
// a place's open paving fades the farther it lies from anything a rider uses (a pool, stairs, a ledge, a bank), so an apron follows the shape it serves instead of ending in a square corner
// (steps: given a list, it is worked out a row a step instead and kept on the place by the last one, P._sand; cnt.w counts the work: a point read 10, a cell of the passes 0.25)
function sandGrid(P, steps, cnt) {
  const nu = Math.ceil(P.A * 2) + 1, nv = Math.ceil(P.B * 2) + 1, D = new Float32Array(nu * nv), F = new Float32Array(nu * nv), BIG = 40, run = steps ? f => steps.push(f) : f => f();
  for (let j = 0; j < nv; j++) run(() => { for (let i = 0; i < nu; i++) { const u = i - P.A, v = j - P.B, e = Math.min(P.A - Math.abs(u), P.B - Math.abs(v)), q = evalLocal(P, u, v, MODE_VIEW), k = j * nu + i;
    D[k] = q.mat === MAT.sand && q.zone === Z_DECK ? 0 : Math.min(BIG, Math.max(0, e)); F[k] = q.zone !== Z_DECK || !FLATS.has(q.mat) || Math.abs(q.h) > 0.3 ? 0 : BIG; } if (cnt) cnt.w += nu * 10; });
  run(() => { chamfer(D, nu, nv); chamfer(F, nu, nv);
    for (let k = 0; k < D.length; k++) D[k] = Math.max(0, D[k] - Math.max(0, F[k] - 5) * 0.7);
    if (steps) P._sand = { D, nu, nv }; if (cnt) cnt.w += D.length / 4; });
  return { D, nu, nv };
}
const sandAt = (G, P, u, v) => { const fu = Math.max(0, Math.min(G.nu - 1.001, u + P.A)), fv = Math.max(0, Math.min(G.nv - 1.001, v + P.B)), i = Math.floor(fu), j = Math.floor(fv), tu = fu - i, tv = fv - j, D = G.D, k = j * G.nu + i;
  return (D[k] * (1 - tu) + D[k + 1] * tu) * (1 - tv) + (D[k + G.nu] * (1 - tu) + D[k + G.nu + 1] * tu) * tv; };
// the palette mat a column is painted in: the piece's own (a style's mat), else the one its sim mat is named for
const nameOf = o => (o.part && o.part.pm) || MAT_NAME[o.mat] || 'paving';
const DUSTY = new Set(['paving', 'worn-paving', 'terrace', 'steps']);       // old paving holds a film of the desert's dust
const NO_DRIFT = new Set(['pool-tile', 'channel', 'sand', 'worn-paving', 'metal', 'wood']);       // where the sand does not blow over (worn-paving: laid paving that keeps its edge; metal and wood are made things)
// a place's sand grid made over frames, before its first paint would make it whole (the sky arena's job, view/skyview.js)
export const placeSandSteps = (P, steps, cnt) => { sandGrid(P, steps, cnt); };
export function placePaint(P, x, z, o) {
  if (!P._sand) { const keep = { h: o.h, mat: o.mat, zone: o.zone, d: o.d, w: o.w, part: o.part, k: o.k, top: o.top }; P._sand = sandGrid(P); Object.assign(o, keep); }       // (evalLocal shares its answer object with the caller, so the caller's reading is put back)
  const A = activePalette(), p = o.part, nm = nameOf(o), T = p && partTint(p, A);
  if (T) return mixc(placePaintBase(P, x, z, o, A, nm), T.c, T.k);       // a park op's col or danger look (gen/world/parkstyle.js): laid over the surface's own paint, no sand blown over it
  if (o.h < 0.3 && o.zone !== Z_WALL && o.zone !== Z_FLOOR && !NO_DRIFT.has(nm)) {       // the desert has blown in over every edge where paving meets sand: tongues and drifts, thickest at the edge, never a hard line
    const dx = x - P.x, dz = z - P.z, u = dx * P.c + dz * P.s, v = -dx * P.s + dz * P.c, e = sandAt(P._sand, P, u, v), n = vn(x, z, 5) * 0.7 + vn(x, z, 1.7) * 0.3, reach = 0.8 + 5.2 * n * n;
    if (e < reach) return 0;       // 0: the land's own sand, so a drift is the same sand as the dunes round the place
    if (e < reach + 3.5) { const t = 1 - (e - reach) / 3.5, c = placePaintBase(P, x, z, o, A, nm); return mixc(c, sandAt0(x, z), 0.6 * t * t * (0.6 + 0.4 * vn(x, z, 1.1))); }       // a dusting of sand beyond the drift, fading in over 3.5 m
  }
  if (nm === 'sand' && o.zone === Z_DECK) return 0;       // a place's sand pad is the land's sand, never a square of another tone
  const c = placePaintBase(P, x, z, o, A, nm); return DUSTY.has(nm) ? mixc(c, sandAt0(x, z), 0.16 + 0.14 * vn(x, z, 3.3)) : c;       // old paving holds a film of the desert's dust, more in some hollows than others
}
// the paint of a mat by its pattern (src/data/palettes/desert.js): the pattern lays the tones out, the piece it is on (its sim mat) sets the layout's size where the old stone did
function placePaintBase(P, x, z, o, A, nm) {
  const p = o.part, M = A.mats[nm] || A.mats.paving, T = M.tones, n = T.length;
  switch (M.pattern) {
    case 'paving': { const S = o.mat === MAT.terr ? 3 : 2, row = Math.floor(z / S), off = o.mat === MAT.pave2 && (row & 1) ? S / 2 : 0;
      if (fr(x + off, S) < 0.125 || fr(z, S) < 0.125) return M.joint !== undefined ? M.joint : dim(T[0], 0.92); return T[(hash(Math.floor((x + off) / S), row) * n) | 0]; }       // slabs with a joint between each, a few tones laid at random
    case 'stone': { const dk = M.dark !== undefined ? M.dark : dim(T[0], 0.8);
      if (o.mat === MAT.step) return T[(o.k & 1) % n];       // treads, in turn
      if (o.mat === MAT.ledge) return T[(hash(Math.floor(x / 1.5), Math.floor(z / 1.5)) * n) | 0];
      if (o.mat === MAT.chan) { if (o.zone === Z_FLOOR) return Math.abs(o.d - o.w) < 0.4 ? dk : T[0]; if (o.zone === Z_WALL && o.w - o.d < 1.2) return dk; return T[(hash(Math.floor(x / 1.2), Math.floor(z / 1.2)) * n) | 0]; }       // the channel: worn stone, a water stain low on its walls
      const row = Math.floor((o.h + 40) / 0.6); return T[(hash(Math.floor((x + (row & 1) * 0.6) / 1.2), Math.floor(z / 1.2) + row * 7) * n) | 0]; }       // blocks in courses
    case 'tile': { const band = M.band !== undefined ? M.band : dim(T[0], 0.6), bandHi = M.bandHi !== undefined ? M.bandHi : mixc(band, 0xffffff, 0.12), wall = M.wall !== undefined ? M.wall : T[0];
      if (o.zone === Z_LIP) return band; const below = p ? (o.top === o.top ? o.top : p.R && p.H ? p.y0 + p.H : p.y0) - o.h : 9;       /* (a sweep gives its own lip height at the point: o.top) */       /* (a tiled quarter pipe: its coping is its top) */ if (o.zone === Z_WALL) return below < 0.55 ? (below < 0.25 ? bandHi : band) : wall;
      if (fr(x, 2) < 0.125 || fr(z, 2) < 0.125) return M.joint !== undefined ? M.joint : dim(T[0], 0.85); return T[(hash(Math.floor(x / 2), Math.floor(z / 2)) * n) | 0]; }       // a drained bath: a teal tile band under the coping, faded tile walls, a tiled floor
    case 'sand': return dim(T[0], 0.97 + 0.06 * hash(Math.floor(x / 0.75), Math.floor(z / 0.75)));
    case 'soil': return T[0];
    case 'metal': { if (fr(x, 1.5) < 0.05 || fr(z, 1.5) < 0.05) return M.dark !== undefined ? M.dark : dim(T[0], 0.7); return T[(hash(Math.floor(x / 1.5), Math.floor(z / 1.5)) * n) | 0]; }       // plates with a seam between
    case 'wood': { const row = Math.floor(z / 0.4); if (fr(z, 0.4) < 0.07) return M.dark !== undefined ? M.dark : dim(T[0], 0.7);
      const len = 2.4, off = hash(row, 17) * len, c = T[(hash(Math.floor((x + off) / len), row) * n) | 0]; return fr(x + off, len) < 0.03 ? dim(c, 0.8) : dim(c, 0.95 + 0.05 * hash(Math.floor(x / 0.3), row)); }       // planks along u, their ends staggered
  }
  return T[0];
}

// ---- the mesh of what stands up in a place
// the colours one mesh piece is drawn in (the old fixed ones when it has no style): its mat's tones, the fixtures, its col laid over them and its trim on the gold. A wood or metal mat also draws the gold and iron of rails in itself.
const ZS = new WeakMap();
function zOf(PA, pm, col, trim) {
  const key = (pm || '') + '|' + (col || '') + '|' + (trim || ''); let C = ZS.get(PA); if (!C) ZS.set(PA, (C = new Map())); let Z = C.get(key); if (Z) return Z;
  const F = PA.fixtures, S = PA.mats[pm && PA.mats[pm] ? pm : 'stone'], T = S.tones, n = T.length, dk = S.dark !== undefined ? S.dark : dim(T[0], 0.78), lt = S.light !== undefined ? S.light : mixc(T[0], 0xffffff, 0.22);
  Z = { stone: [T[0], T[1 % n], T[2 % n]], stoneHi: lt, stoneDk: dk, gold: F.gold, goldDk: F.goldDark, iron: F.iron, arch: F.arch, archRim: F.archRim, urn: F.urn, urnDk: F.urnDark, statue: F.statue, fire: F.fire, fireHi: F.fireHi, water: F.water, waterHi: F.waterHi };
  if (pm === 'wood' || pm === 'metal') { Z.gold = lt; Z.goldDk = dk; Z.iron = dk; }
  const k = col && PA.cols[col] !== undefined ? PA.cols[col] : null;
  if (k !== null) { const tc = c => mixc(c, k, TINT_K); for (const f of Object.keys(Z)) Z[f] = Array.isArray(Z[f]) ? Z[f].map(tc) : tc(Z[f]); }
  const tr = trim && PA.trims[trim] !== undefined ? PA.trims[trim] : null; if (tr !== null) { Z.gold = tr; Z.goldDk = dim(tr, 0.8); }
  C.set(key, Z); return Z;
}
// a rail post reaches down at most this far from the rail's top (0.9 m of rail over its deck, then 1.5 m more): past it the rail hovers (Randall 2 Dec, no legs down into a gap)
export const POST_DROP = 0.9 + 1.5;
const POST_FEET = [[0, 0], [0.12, 0.12], [-0.12, 0.12], [0.12, -0.12], [-0.12, -0.12]];
export function buildPlaceMesh(P, B, steps) {       // (steps: given a list, the calls that lay it are handed back in order, one a piece and one for the sweeps' coping, to be run over frames; the same calls as laying it at once)
  const PA = activePalette(); let Z = zOf(PA);
  const c = P.c, s = P.s, W = (u, y, v) => [P.x + u * c - v * s, P.hc + y, P.z + u * s + v * c], N = (nu, ny, nv) => [nu * c - nv * s, ny, nu * s + nv * c];
  const was = B.plain; B.plain = true; const run = steps ? f => steps.push(f) : f => f(), KIT_RUN = 24000;
  const quad = (a, b, cc, d, n, col) => B.quad(W(...a), W(...b), W(...cc), W(...d), N(...n), col);
  // an upright box in the place's frame; faces: which sides to draw (bit 1 -u, 2 +u, 4 -v, 8 +v, 16 top)
  const box = (u0, v0, u1, v1, y0, y1, top, side, faces) => { const f = faces === undefined ? 31 : faces, sd = side === undefined ? dim(top, 0.86) : side;
    if (f & 16) quad([u0, y1, v0], [u1, y1, v0], [u1, y1, v1], [u0, y1, v1], [0, 1, 0], top);
    if (f & 1) quad([u0, y0, v0], [u0, y0, v1], [u0, y1, v1], [u0, y1, v0], [-1, 0, 0], sd); if (f & 2) quad([u1, y0, v0], [u1, y0, v1], [u1, y1, v1], [u1, y1, v0], [1, 0, 0], sd);
    if (f & 4) quad([u0, y0, v0], [u1, y0, v0], [u1, y1, v0], [u0, y1, v0], [0, 0, -1], sd); if (f & 8) quad([u0, y0, v1], [u1, y0, v1], [u1, y1, v1], [u0, y1, v1], [0, 0, 1], sd); };
  // a model that could not be drawn: a red frame of its footprint and height with a red post and a white cap at its middle (u, v in the place's frame; its quarter turn kept)
  const missingMark = (m, F) => { const sc = m.s || 1, sw = (m.kr & 1 ? F.d : F.w) * sc / 2, sd = (m.kr & 1 ? F.w : F.d) * sc / 2, h = Math.max(1.5, (F.h || 2) * sc), y = m.y || 0, u = m.u, v = m.v, t = 0.12, R = 0xff2a2a, Rd = 0xb01818;
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(u + a * sw - t, v + b * sd - t, u + a * sw + t, v + b * sd + t, y, y + h, R, Rd);
    for (const yy of [y, y + h - t]) { box(u - sw, v - sd - t, u + sw, v - sd + t, yy, yy + t, R, Rd); box(u - sw, v + sd - t, u + sw, v + sd + t, yy, yy + t, R, Rd); box(u - sw - t, v - sd, u - sw + t, v + sd, yy, yy + t, R, Rd); box(u + sw - t, v - sd, u + sw + t, v + sd, yy, yy + t, R, Rd); }
    box(u - 0.3, v - 0.3, u + 0.3, v + 0.3, y, y + h + 1.2, R, Rd); box(u - 0.55, v - 0.55, u + 0.55, v + 0.55, y + h + 1.2, y + h + 1.7, 0xffffff, 0xffd0d0); };
  // a face of dressed stone in courses: blocks 1.2 m long and 0.6 m high, every other course set over by half a block, each block its own tone (ax: the face runs along u (0) or v (1); at: its plane; n: its outward side)
  const coursed = (ax, at, n, a0, a1, y0, y1) => { for (let y = y0, row = 0; y < y1 - 0.01; y += 0.6, row++) { const ya = y, yb = Math.min(y1, y + 0.6), off = (row & 1) * 0.6; for (let a = a0 - off; a < a1 - 0.01; a += 1.2) { const s0 = Math.max(a0, a), s1 = Math.min(a1, a + 1.2), col = dim(Z.stone[(hash(Math.round(a * 10) + 7 * row, Math.round(at * 10)) * 3) | 0], 0.88 + 0.06 * hash(row, Math.round(a * 3)));
      if (ax === 0) quad([s0, ya, at], [s1, ya, at], [s1, yb, at], [s0, yb, at], [0, 0, n], col); else quad([at, ya, s0], [at, ya, s1], [at, yb, s1], [at, yb, s0], [n, 0, 0], col); } } };
  // a blind arch on a face: a dark recess (a rectangle under a stepped half round) in a pale ring, set a hair proud of the face
  const arch = (ax, at, n, a, y0, w, h) => { const e = at + n * 0.03, e2 = at + n * 0.05, r = w / 2, spring = y0 + h - r, put = (s0, s1, ya, yb, col, ee) => (ax === 0 ? quad([s0, ya, ee], [s1, ya, ee], [s1, yb, ee], [s0, yb, ee], [0, 0, n], col) : quad([ee, ya, s0], [ee, ya, s1], [ee, yb, s1], [ee, yb, s0], [n, 0, 0], col));
    put(a - r - 0.3, a + r + 0.3, y0, spring, Z.archRim, e); for (let k = 0; k < 6; k++) { const t0 = k / 6, t1 = (k + 1) / 6, hw = Math.sqrt(Math.max(0, 1 - t0 * t0)) * r; put(a - hw - 0.3, a + hw + 0.3, spring + t0 * r, spring + t1 * r + 0.3, Z.archRim, e); }
    put(a - r, a + r, y0, spring, Z.arch, e2); for (let k = 0; k < 6; k++) { const t0 = k / 6, t1 = (k + 1) / 6, hw = Math.sqrt(Math.max(0, 1 - t1 * t1)) * r; put(a - hw, a + hw, spring + t0 * r, spring + t1 * r, Z.arch, e2); } };
  const wall = (m) => { const { u0, v0, u1, v1, y0, y1 } = m, top = y1 - 0.45;
    coursed(0, v0, -1, u0, u1, y0 - 0.2, top); coursed(0, v1, 1, u0, u1, y0 - 0.2, top); coursed(1, u0, -1, v0, v1, y0 - 0.2, top); coursed(1, u1, 1, v0, v1, y0 - 0.2, top);
    box(u0 - 0.15, v0 - 0.15, u1 + 0.15, v1 + 0.15, top, y1, Z.stoneHi, dim(Z.stoneHi, 0.84));       // the cornice, a little proud
    box(u0 - 0.08, v0 - 0.08, u1 + 0.08, v1 + 0.08, y0 - 0.2, y0 + 0.45, Z.stoneDk, dim(Z.stoneDk, 0.9), 15);       // a dark plinth course at the foot
    if (m.arches && y1 - y0 > 5) { const long = u1 - u0 >= v1 - v0, L = long ? u1 - u0 : v1 - v0, n = Math.max(1, Math.floor(L / 8)), a0 = long ? u0 : v0;
      for (let i = 0; i < n; i++) { const a = a0 + (i + 0.5) * L / n; if (long) arch(0, m.face < 0 ? v0 : v1, m.face < 0 ? -1 : 1, a, y0 + 0.45, 3.4, Math.min(4.6, y1 - y0 - 1.6)); else arch(1, m.face < 0 ? u0 : u1, m.face < 0 ? -1 : 1, a, y0 + 0.45, 3.4, Math.min(4.6, y1 - y0 - 1.6)); } } };
  // a column: a square base, a shaft of drums (a cross of two boxes, so it reads round in blocks), a capital; a broken one ends in a ragged drum
  const column = (u, v, y, h, broken) => { box(u - 0.95, v - 0.95, u + 0.95, v + 0.95, y - 0.2, y + 0.45, Z.stoneHi); const top = broken ? y + h : y + h - 0.55;
    for (let d = y + 0.45, i = 0; d < top - 0.01; d += 1.1, i++) { const e = Math.min(top, d + 1.1), col = Z.stone[i % 3]; box(u - 0.7, v - 0.5, u + 0.7, v + 0.5, d, e, col, dim(col, 0.85)); box(u - 0.5, v - 0.7, u + 0.5, v + 0.7, d, e, col, dim(col, 0.8)); }
    if (!broken) { box(u - 1.0, v - 1.0, u + 1.0, v + 1.0, top, top + 0.55, Z.stoneHi); box(u - 0.8, v - 0.8, u + 0.8, v + 0.8, top - 0.15, top, Z.stone[2]); }
    else { box(u - 0.35, v - 0.5, u + 0.4, v + 0.2, top, top + 0.45, Z.stone[1]); box(u - 0.6, v - 0.1, u - 0.1, v + 0.6, top, top + 0.25, Z.stone[0]); } };
  const edge = (a, b) => { const du = b[0] - a[0], dv = b[2] - a[2], L = Math.sqrt(du * du + dv * dv) || 1, pu = -dv / L * 0.09, pv = du / L * 0.09; quad([a[0] - pu, a[1] + 0.025, a[2] - pv], [b[0] - pu, b[1] + 0.025, b[2] - pv], [b[0] + pu, b[1] + 0.025, b[2] + pv], [a[0] + pu, a[1] + 0.025, a[2] + pv], [0, 1, 0], Z.gold); };       // the gold strip on every grind line (the game's sign for a rail)
  const bar = (a, b, w, hgt, top, side) => { const du = b[0] - a[0], dv = b[2] - a[2], L = Math.sqrt(du * du + dv * dv) || 1, pu = -dv / L * w, pv = du / L * w, A = [a[0] - pu, a[2] - pv], Bq = [b[0] - pu, b[2] - pv], C = [b[0] + pu, b[2] + pv], D = [a[0] + pu, a[2] + pv];
    quad([A[0], a[1], A[1]], [Bq[0], b[1], Bq[1]], [C[0], b[1], C[1]], [D[0], a[1], D[1]], [0, 1, 0], top); quad([A[0], a[1] - hgt, A[1]], [Bq[0], b[1] - hgt, Bq[1]], [Bq[0], b[1], Bq[1]], [A[0], a[1], A[1]], [-pu, 0, -pv], side); quad([D[0], a[1] - hgt, D[1]], [C[0], b[1] - hgt, C[1]], [C[0], b[1], C[1]], [D[0], a[1], D[1]], [pu, 0, pv], side); };
  const hand = (m) => { const a = m.a, b = m.b, du = b[0] - a[0], dv = b[2] - a[2], L = Math.sqrt(du * du + dv * dv), n = Math.max(2, Math.round(L / 1.6)); bar(a, b, 0.09, 0.14, Z.gold, Z.iron);       // a handrail: a gold-topped rail on iron posts down the stairs
    for (let i = 0; i <= n; i++) { if (m.post !== undefined && !((i === 0 && m.post & 1) || (i === n && m.post & 2))) continue;       /* (post: a path rail's piece, its posts only where it says: 1 at its start, 2 at its end) */ const t = i / n, pu = a[0] + du * t, pv = a[2] + dv * t, ty = a[1] + (b[1] - a[1]) * t, fy = postFoot(pu, pv, ty); if (fy === null) continue; box(pu - 0.07, pv - 0.07, pu + 0.07, pv + 0.07, fy - 0.35, ty - 0.12, Z.iron); } };
  // where a rail's post stands: on the drawn surface right under it (the highest of its middle and four corners 0.12 m out, so a post on a deck's edge stands on the deck), or no post
  // at all (null) where that surface is more than POST_DROP below the rail's own deck height: a rail over a gap, off a raised path's side or across a pit hovers, it grows no legs
  const postFoot = (u, v, ty) => { let h = -1e9; for (const [du, dv] of POST_FEET) { const e = evalLocal(P, u + du, v + dv, MODE_VIEW).h; if (e === e && e > h) h = e; } return h > -1e8 && ty - h <= POST_DROP && ty - h > 0.2 ? h : null; };
  const statue = (u, v, y, face) => { const st = Z.statue, f = face & 1 ? [0, 1] : [1, 0];       // a duelist in stone holding a card up: legs and robe, body, head, one arm raised with a gold-edged card
    box(u - 0.6, v - 0.45, u + 0.6, v + 0.45, y, y + 1.6, st[0], st[1]); box(u - 0.5, v - 0.38, u + 0.5, v + 0.38, y + 1.6, y + 2.6, st[0], st[1]); box(u - 0.27, v - 0.27, u + 0.27, v + 0.27, y + 2.6, y + 3.15, st[0], st[1]);
    box(u + 0.45 * f[0] - 0.15, v + 0.45 * f[1] - 0.15, u + 0.45 * f[0] + 0.15, v + 0.45 * f[1] + 0.15, y + 2.1, y + 3.5, st[1]); box(u + 0.45 * f[0] - 0.3, v + 0.45 * f[1] - 0.3, u + 0.45 * f[0] + 0.3, v + 0.45 * f[1] + 0.3, y + 3.5, y + 4.2, Z.gold, Z.goldDk); box(u - 0.62 * f[0] - 0.14, v - 0.62 * f[1] - 0.14, u - 0.62 * f[0] + 0.14, v - 0.62 * f[1] + 0.14, y + 1.4, y + 2.5, st[1]); };
  for (const m of P.mesh) { if (!(m && typeof m.k === 'string')) continue; run(() => { Z = zOf(PA, m.pm, m.col, m.trim); switch (m.k) {
    case 'wall': wall(m); break;
    case 'col': column(m.u, m.v, m.y, m.h, m.broken); break;
    case 'lintel': box(m.u0, m.v - 0.8, m.u1, m.v + 0.8, m.y, m.y + 0.8, Z.stoneHi, Z.stone[1]); break;
    case 'drum': { const col = Z.stone[0]; box(m.u - 1, m.v - 0.45, m.u + 1, m.v + 0.45, m.y - 0.1, m.y + 0.9, col, dim(col, 0.85)); box(m.u - 1, m.v - 0.32, m.u + 1, m.v + 0.32, m.y - 0.1, m.y + 0.95, col); break; }       // a fallen drum lying on its side
    case 'urn': { box(m.u - 0.3, m.v - 0.3, m.u + 0.3, m.v + 0.3, m.y, m.y + 0.2, Z.urnDk); box(m.u - 0.42, m.v - 0.42, m.u + 0.42, m.v + 0.42, m.y + 0.2, m.y + 1.0, Z.urn, Z.urnDk); box(m.u - 0.2, m.v - 0.2, m.u + 0.2, m.v + 0.2, m.y + 1.0, m.y + 1.35, Z.urn); box(m.u - 0.3, m.v - 0.3, m.u + 0.3, m.v + 0.3, m.y + 1.35, m.y + 1.5, Z.urnDk); break; }
    case 'gappost': { box(m.u - 0.18, m.v - 0.18, m.u + 0.18, m.v + 0.18, m.y - 0.1, m.y + 2.6, Z.stoneDk); box(m.u - 0.28, m.v - 0.28, m.u + 0.28, m.v + 0.28, m.y + 2.6, m.y + 2.9, Z.gold, Z.goldDk || Z.iron); break; }       // a named gap's post (src/sim/parkformat.js)
    case 'edge': edge(m.a, m.b); break;
    case 'cope': { const along = Math.abs(m.b[0] - m.a[0]) >= Math.abs(m.b[2] - m.a[2]), y = m.a[1], r = 0.13, q = 0.09, lo = along ? Math.min(m.a[0], m.b[0]) : Math.min(m.a[2], m.b[2]), hi = along ? Math.max(m.a[0], m.b[0]) : Math.max(m.a[2], m.b[2]), c = along ? m.a[2] : m.a[0], bx = (h, w, top, side) => (along ? box(lo, c - w, hi, c + w, y - h, y + h, top, side) : box(c - w, lo, c + w, hi, y - h, y + h, top, side));       // a ramp's coping: a round steel bar (three boxes that read round in blocks), its middle on the lip's edge, so it stands proud of the deck and of the wall
      bx(q, r, Z.goldDk || Z.gold, Z.iron); bx(r, q, Z.gold, Z.goldDk || Z.iron); bx(0.115, 0.115, Z.gold, Z.goldDk || Z.iron); break; }
    case 'hand': hand(m); break;
    case 'palm': { const w = W(m.u, m.y, m.v); B.plain = was; if (dress) dress.palmClump(B, w[0], w[1], w[2], m.s || 1, false, Math.floor(w[0] * 131 + w[2] * 71)); B.plain = true; break; }
    case 'statue': statue(m.u, m.v, m.y, m.face); break;
    case 'water': { for (let u = m.u0; u < m.u1 - 0.01; u += 2) for (let v = m.v0; v < m.v1 - 0.01; v += 2) { const u1 = Math.min(m.u1, u + 2), v1 = Math.min(m.v1, v + 2), k = hash(Math.round(u * 3) + 1, Math.round(v * 3) + 7); quad([u, m.y, v], [u1, m.y, v], [u1, m.y, v1], [u, m.y, v1], [0, 1, 0], k > 0.8 ? Z.waterHi : k > 0.4 ? Z.water : dim(Z.water, 0.94)); } break; }       // a still pond: a flat sheet in 2 m tiles of two blues, a few glints
    case 'pier': { coursed(0, m.v - 1, -1, m.u - 1, m.u + 1, m.y - 0.2, m.h); coursed(0, m.v + 1, 1, m.u - 1, m.u + 1, m.y - 0.2, m.h); coursed(1, m.u - 1, -1, m.v - 1, m.v + 1, m.y - 0.2, m.h); coursed(1, m.u + 1, 1, m.v - 1, m.v + 1, m.y - 0.2, m.h); box(m.u - 1, m.v - 1, m.u + 1, m.v + 1, m.h - 0.02, m.h, Z.stoneHi, Z.stoneHi, 16); break; }
    case 'obelisk': { box(m.u - 1.2, m.v - 1.2, m.u + 1.2, m.v + 1.2, m.y - 0.2, m.y + 0.8, Z.stoneDk); for (let i = 0; i < 6; i++) { const w0 = 0.95 - i * 0.07, y0 = m.y + 0.8 + i * (m.h - 2) / 6; box(m.u - w0, m.v - w0, m.u + w0, m.v + w0, y0, y0 + (m.h - 2) / 6, Z.stone[i % 2 ? 0 : 2]); } box(m.u - 0.5, m.v - 0.5, m.u + 0.5, m.v + 0.5, m.y + m.h - 1.2, m.y + m.h, Z.gold, Z.goldDk); break; }
    case 'brazier': { box(m.u - 0.5, m.v - 0.5, m.u + 0.5, m.v + 0.5, m.y, m.y + 1.4, Z.stoneDk); box(m.u - 0.85, m.v - 0.85, m.u + 0.85, m.v + 0.85, m.y + 1.4, m.y + 1.9, Z.goldDk, Z.iron); box(m.u - 0.5, m.v - 0.5, m.u + 0.5, m.v + 0.5, m.y + 1.9, m.y + 2.3, Z.fire, Z.fire); box(m.u - 0.25, m.v - 0.25, m.u + 0.25, m.v + 0.25, m.y + 2.3, m.y + 2.7, Z.fireHi, Z.fireHi); break; }
    case 'aqueduct': { const F = m.F, Fa = a => { if (a <= F[0][0]) return F[0][1]; for (let i = 1; i < F.length; i++) if (a <= F[i][0]) return F[i - 1][1] + (F[i][1] - F[i - 1][1]) * (a - F[i - 1][0]) / (F[i][0] - F[i - 1][0]); return F[F.length - 1][1]; };       // the arcade on both outer faces: a pier every 6 m, a blind arch between, sand drifted into each arch's foot; a string course under the parapet
      for (const sd of [-1, 1]) { const at = m.c + sd * (m.B + m.wall); for (let a = m.a0 + 3; a + 3 <= m.a1; a += 6) { const L = Math.min(Fa(a - 3), Fa(a + 3)) + m.D; if (L < 4.6) continue; arch(0, at, sd, a, 1.0, 3.6, Math.min(5.2, L - 1.4) - 1.0); }
        for (let a = m.a0; a < m.a1; a += 3) { const L0 = Fa(a) + m.D, L1 = Fa(Math.min(m.a1, a + 3)) + m.D, y0 = Math.min(L0, L1) - 1.0; if (y0 < 1.5) continue; quad([a, y0, at + sd * 0.06], [a + 3, y0, at + sd * 0.06], [a + 3, y0 + 0.3, at + sd * 0.06], [a, y0 + 0.3, at + sd * 0.06], [0, 0, sd], Z.stoneHi); } } break; }
    case 'kit': { const g = m.missing ? null : dress && dress.kitGeo(m.id, m.look, m.col, m.trim); if (!g) { const F = m.missing || missingKits.get(m.id); if (F) missingMark(m, F); break; } const kr = m.kr & 3, ra = Number.isFinite(m.rot) ? m.rot * Math.PI / 180 : null, KC = ra === null ? [1, 0, -1, 0][kr] : Math.cos(ra), KS = ra === null ? [0, 1, 0, -1][kr] : Math.sin(ra), cosF = KC * c - KS * s, sinF = -KS * c - KC * s, w = W(m.u, m.y, m.v); if (goneAt && goneAt(w[0], w[2])) break; B.plain = was;
      if (steps && g.attributes.position.array.length > KIT_RUN) { const yaw = Math.atan2(sinF, cosF), r = []; B.addModel(g, w[0], w[1] - 0.25, w[2], yaw, m.s || 1, 0, KIT_RUN); for (let k = KIT_RUN; k < g.attributes.position.array.length; k += KIT_RUN) { const k0 = k; r.push(() => B.addModel(g, w[0], w[1] - 0.25, w[2], yaw, m.s || 1, k0, k0 + KIT_RUN)); } B.plain = true; return r; }       // a big model (a place's structure) is laid a run of corners a step: the rest handed back to run next, in order
      B.addModel(g, w[0], w[1] - 0.25, w[2], Math.atan2(sinF, cosF), m.s || 1);       /* (m.s: a park prop's scale) */ B.plain = true; break; }
  } }); }
  // a sweep's coping: a round gold bar along every piece of its curve (each piece a hair longer, so the bends close)
  for (const p of P.parts) if (p.t === PART_T.sweep && (!p.sw.pro || p.sw.pro === 'quarter')) run(() => { Z = zOf(PA, p.pm, p.col, p.trim); for (const k of p.sw.cope) { const du = k.b[0] - k.a[0], dv = k.b[2] - k.a[2], L = Math.sqrt(du * du + dv * dv) || 1, eu = du / L * 0.06, ev = dv / L * 0.06, A = [k.a[0] - eu, k.a[1] + 0.16, k.a[2] - ev], Bq = [k.b[0] + eu, k.b[1] + 0.16, k.b[2] + ev];
    bar(A, Bq, 0.13, 0.26, Z.gold, Z.goldDk || Z.iron); bar([A[0], A[1] + 0.03, A[2]], [Bq[0], Bq[1] + 0.03, Bq[2]], 0.08, 0.05, Z.gold, Z.gold); } });
  run(() => { B.plain = was; });
}
