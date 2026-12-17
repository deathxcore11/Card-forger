// The sky arena as it is drawn (sim/sky.js): the Fifth Seat's floor and its ring of half pipes from the place's own exact view heights and paint, what
// stands on it and hangs under it (the pillars, the altar, the upside-down stepped pyramid, the four used seats) from the skate places' mesh, the
// disc's stone rim, the omega over the altar and the gold ring that floats high over the middle.
// The look pieces are the hand-made sky arena kit (assets/models/maps, group sky-arena: the underside slab and its hanging pyramid, the pillars, the omega altar,
// the rim of posts, the arrival pad, chains and broken blocks, the floating tomb); a piece whose file did not load keeps its code-drawn stand-in below.
// The sim lays the arena at its own height; the land is drawn LAND_DROP lower while the arena is up, so the whole map lies far below and is never reached.
import { Builder } from './mapMesh.js';
import { buildPlaceMesh, placePaint, fallbackPaint, placeSandSteps } from './placeView.js';
import { evalLocal, MODE_VIEW } from '../gen/world/places.js';
import { SKY_R, SKY_FLOOR, SKY_DAIS, SKY_COPE, SKY_FLOOR_R, SKY_PILLARS, SKY_CARD, SKY_SEALS } from '../data/parks/desert-sky.js';
import { SEE, seeMap } from './seethrough.js';
import { BLOCKS, blockGroup, blockMats, animateBlocks, loadMapModels } from './models.js';
import { skyPlace, skyTemplate, heightFn, SKY } from '../sim/sky.js';
const T = window.THREE;
export const LAND_DROP = 400;
const STONE = [0xb59a74, 0xa58a66, 0x9a7f5c, 0x8c7352];
const dim2 = c => ((((c >> 16) & 255) * 0.72) << 16) | ((((c >> 8) & 255) * 0.72) << 8) | ((c & 255) * 0.72 | 0);
// the arena's own geometry into B: its floor, its ring of pipe and deck, the rim's stone courses, the pyramid, the omega, the gold ring, then the place's own pieces. steps: given a
// list, the calls that lay it are handed back in order instead (a row of the floor's heights or cells, a quarter of a ring of the pipe, a course, a piece of the place), to be made
// over frames; the same calls in the same order as making it at once, so it is the same mesh. cnt.n counts the height reads (the dear part: the place's exact surface and paint)
function skyGeo(S, B, steps, cnt) {
  const P = S.P, st = 0.5, R = SKY_R, V = -50, has = id => !!BLOCKS[id], run = steps ? f => steps.push(f) : f => f(), HU = has('ds-a-underside'), HC = has('ds-a-chunk'), HA = has('ds-a-altar');
  if (steps && !P._sand) placeSandSteps(P, steps, cnt);       // (the place's sand grid a row a step first: the first paint would make it whole)
  const at = (x, z) => { if (cnt) cnt.n++; const h = S.fn(x, z); if (h <= V) return null; const o = evalLocal(P, x - P.x, z - P.z, MODE_VIEW); const c = placePaint(P, x, z, o); return { y: P.hc + o.h, c: c || fallbackPaint() }; };
  // the floor, in 0.5 m cells out to RIN: a cell is drawn where all four corners are arena (a fallen section leaves sky)
  const RIN = SKY_FLOOR_R - 3.5, n = Math.round(2 * R / st), row = []; for (let j = 0; j <= n; j++) run(() => { const r = []; for (let i = 0; i <= n; i++) r.push(at(P.x - R + i * st, P.z - R + j * st)); row.push(r); });
  run(() => { B.plain = true; });
  for (let j = 0; j < n; j++) run(() => { for (let i = 0; i < n; i++) {
    const x0 = P.x - R + i * st, z0 = P.z - R + j * st, cu = x0 + st / 2 - P.x, cv = z0 + st / 2 - P.z; if (cu * cu + cv * cv > (RIN + 0.7) * (RIN + 0.7)) continue;
    const a = row[j][i], b = row[j][i + 1], c = row[j + 1][i + 1], d = row[j + 1][i]; if (!a || !b || !c || !d) continue;
    B.quad([x0, a.y, z0], [x0 + st, b.y, z0], [x0 + st, c.y, z0 + st], [x0, d.y, z0 + st], [0, 1, 0], a.c);
  } });
  // the ring of pipe and the deck behind it, in rings that follow the curve (square cells on an 88 degree wall drew it as saw teeth): from inside the
  // floor's edge (a hair low, under the cells it overlaps) up the wall in 20 cm rows to the coping, then the deck out to the edge
  { const rs = []; for (let r = RIN - 0.5; r < SKY_FLOOR_R; r += 0.6) rs.push(r); for (let r = SKY_FLOOR_R; r < SKY_COPE - 0.01; r += 0.2) rs.push(r); rs.push(SKY_COPE - 0.02, SKY_COPE + 0.02); for (let r = SKY_COPE + 0.75; r < R; r += 0.75) rs.push(r); rs.push(R - 0.02);
    const NA = 760, ring0 = []; for (const r of rs) { const L = []; for (let q0 = 0; q0 < NA; q0 += NA / 4) run(() => { for (let q = q0; q < q0 + NA / 4; q++) { const t = q / NA * 6.2831853, v = at(P.x + Math.cos(t) * r, P.z + Math.sin(t) * r); if (v && r < SKY_FLOOR_R) v.y -= 0.003; L.push(v ? [P.x + Math.cos(t) * r, v.y, P.z + Math.sin(t) * r, v.c] : null); } }); ring0.push(L); }       // (a quarter of a ring a step)
    for (let k = 0; k + 1 < rs.length; k++) run(() => { for (let q = 0; q < NA; q++) { const q1 = (q + 1) % NA, a = ring0[k][q], b = ring0[k][q1], c = ring0[k + 1][q1], d = ring0[k + 1][q]; if (!a || !b || !c || !d) continue;
      const t = (q + 0.5) / NA * 6.2831853, nx = -Math.cos(t), nz = -Math.sin(t), up = Math.max(0.05, 1 - Math.abs(c[1] - a[1]) / 0.25); B.quad([a[0], a[1], a[2]], [b[0], b[1], b[2]], [c[0], c[1], c[2]], [d[0], d[1], d[2]], [nx * (1 - up), up, nz * (1 - up)], a[3]); } }); }
  // the rim's edge: three courses of stone down from the deck to the pyramid's top, cut where the sky has taken the floor
  const ring = (r0, r1, y0, y1, k) => { const N = 64; for (let q = 0; q < N; q++) { const t0 = q / N * 6.2831853, t1 = (q + 1) / N * 6.2831853, mx = Math.cos((t0 + t1) / 2), mz = Math.sin((t0 + t1) / 2);
    if (!at(P.x + mx * Math.min(r0, 50), P.z + mz * Math.min(r0, 50))) continue;
    const A = [P.x + Math.cos(t0) * r0, y0, P.z + Math.sin(t0) * r0], Bp = [P.x + Math.cos(t1) * r0, y0, P.z + Math.sin(t1) * r0], C = [P.x + Math.cos(t1) * r1, y1, P.z + Math.sin(t1) * r1], D = [P.x + Math.cos(t0) * r1, y1, P.z + Math.sin(t0) * r1];
    B.quad(A, Bp, C, D, [mx, -0.4, mz], STONE[(q + k) % STONE.length]); } };
  // (with the underside model the last course stops at the floor's height, where the model's slab and its gold lip take over, and no flat underside is drawn)
  const top = P.hc - 0.05, base = HU ? P.hc + SKY_FLOOR - 0.05 : P.hc + SKY_FLOOR - 0.4; run(() => ring(R, R, top, top - 2.2, 0)); run(() => ring(R, R - 1.2, top - 2.2, top - 2.6, 1)); run(() => ring(R - 1.2, R - 1.2, top - 2.6, base, 2)); run(() => ring(R - 1.2, HU ? R - 3.5 : 2, base, base, 3));       // with the model, only a band under the last course (no sliver of sky between it and the slab's stepped edge)
  // the upside-down stepped pyramid the disc sits on (the owner's brief, the sketch's side cut): six square courses hanging under the rim, each 9 m deep and
  // stepped in, a glowing seam under each, down to a point far under the floor; a few broken blocks hang loose round it
  if (!HU) run(() => { const HALF = (R - 1.2) * 0.72, CO = 6, DEEP = 9, SEAM = 0xffa04a, cx = P.x, cz = P.z, sq = (h, y0, y1, h1, col) => { const c4 = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; for (let e = 0; e < 4; e++) { const [a0, b0] = c4[e], [a1, b1] = c4[(e + 1) % 4], nx = (a0 + a1) / 2, nz = (b0 + b1) / 2;
      B.quad([cx + a0 * h, y0, cz + b0 * h], [cx + a1 * h, y0, cz + b1 * h], [cx + a1 * h1, y1, cz + b1 * h1], [cx + a0 * h1, y1, cz + b0 * h1], [nx, -0.35, nz], col); } };
    let y = base, h = HALF; for (let k = 0; k < CO; k++) { const h1 = HALF * (1 - (k + 1) / CO) + 1.5, col = STONE[k % STONE.length]; sq(h, y, y - DEEP + 0.6, h - (h - h1) * 0.35, col); const hm = h - (h - h1) * 0.35;
      sq(hm, y - DEEP + 0.6, y - DEEP + 0.6, h1, dim2(col)); sq(h1 + 0.02, y - DEEP + 0.6, y - DEEP, h1 + 0.02, SEAM); y -= DEEP; h = h1; }
    sq(h, y, y - 5, 0.2, STONE[2]);
    const box = (x, yy, z, s2, col) => { for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const tx = -nz, tz = nx; B.quad([x + nx * s2 - tx * s2, yy - s2, z + nz * s2 - tz * s2], [x + nx * s2 + tx * s2, yy - s2, z + nz * s2 + tz * s2], [x + nx * s2 + tx * s2, yy + s2, z + nz * s2 + tz * s2], [x + nx * s2 - tx * s2, yy + s2, z + nz * s2 - tz * s2], [nx, 0, nz], col); }
      B.quad([x - s2, yy + s2, z - s2], [x + s2, yy + s2, z - s2], [x + s2, yy + s2, z + s2], [x - s2, yy + s2, z + s2], [0, 1, 0], col); B.quad([x - s2, yy - s2, z - s2], [x + s2, yy - s2, z - s2], [x + s2, yy - s2, z + s2], [x - s2, yy - s2, z + s2], [0, -1, 0], dim2(col)); };
    if (!HC) for (let k = 0; k < 10; k++) { const t = k * 2.39996 + 0.4, rr = 40 + (k * 7) % 22, yy = base - 10 - (k * 13) % 34; box(cx + Math.cos(t) * rr, yy, cz + Math.sin(t) * rr, 1.2 + (k % 3) * 0.7, STONE[k % STONE.length]); } });
  // the omega over the altar: a gold horseshoe on its two feet, standing square to the way the card comes in, seen from both sides
  if (!HA) run(() => { const GOLD = 0xf2c25a, cx = P.x, cz = P.z, y0 = P.hc + SKY_FLOOR + SKY_DAIS.H + 2.3, Ro = 1.9, Ri = 1.35, oy = y0 + 2.2, N = 22, a0 = -0.95, a1 = Math.PI + 0.95;
    const pt = (a, r, dz) => [cx + Math.cos(a) * r, oy + Math.sin(a) * r, cz + dz];
    for (const dz of [-0.18, 0.18]) for (let q = 0; q < N; q++) { const t0 = a0 + (a1 - a0) * q / N, t1 = a0 + (a1 - a0) * (q + 1) / N; B.quad(pt(t0, Ri, dz), pt(t1, Ri, dz), pt(t1, Ro, dz), pt(t0, Ro, dz), [0, 0, dz], GOLD); }
    for (let q = 0; q < N; q++) { const t0 = a0 + (a1 - a0) * q / N, t1 = a0 + (a1 - a0) * (q + 1) / N; for (const r of [Ri, Ro]) B.quad(pt(t0, r, -0.18), pt(t1, r, -0.18), pt(t1, r, 0.18), pt(t0, r, 0.18), [Math.cos((t0 + t1) / 2) * (r === Ro ? 1 : -1), Math.sin((t0 + t1) / 2) * (r === Ro ? 1 : -1), 0], GOLD); }
    for (const sx of [-1, 1]) { const fx = cx + sx * Math.cos(a0) * (Ri + Ro) / 2, fy = oy + Math.sin(a0) * Ro - 0.1, x0 = fx - 0.25 + sx * 0.05, x1 = fx + 0.95 * sx; for (const dz of [-0.18, 0.18]) B.quad([Math.min(x0, x1), fy - 0.45, cz + dz], [Math.max(x0, x1), fy - 0.45, cz + dz], [Math.max(x0, x1), fy, cz + dz], [Math.min(x0, x1), fy, cz + dz], [0, 0, dz], GOLD);
      B.quad([Math.min(x0, x1), fy, cz - 0.18], [Math.max(x0, x1), fy, cz - 0.18], [Math.max(x0, x1), fy, cz + 0.18], [Math.min(x0, x1), fy, cz + 0.18], [0, 1, 0], GOLD); } });
  // the ring: a gold band floating high over the middle, the arena's mark seen from anywhere on the floor and from far below
  run(() => { const GOLD = 0xe9b44c, RR = 16, th = 0.9, yR = P.hc + 30, N = 72, M = 8;
    for (let q = 0; q < N; q++) for (let m = 0; m < M; m++) { const t0 = q / N * 6.2831853, t1 = (q + 1) / N * 6.2831853, s0 = m / M * 6.2831853, s1 = (m + 1) / M * 6.2831853;
      const V3 = (t, sg) => { const rr = RR + Math.cos(sg) * th; return [P.x + Math.cos(t) * rr, yR + Math.sin(sg) * th, P.z + Math.sin(t) * rr]; }, sm = (s0 + s1) / 2, tm = (t0 + t1) / 2;
      B.quad(V3(t0, s0), V3(t1, s0), V3(t1, s1), V3(t0, s1), [Math.cos(tm) * Math.cos(sm), Math.sin(sm), Math.sin(tm) * Math.cos(sm)], GOLD); } });
  // the place's own kit pieces, less the ones the sky kit stands in for (the fluted pillars, the altar stone)
  const swap = { 'pp2-pillar-fluted': 'ds-a-pillar', 'pp2-altar-stone': 'ds-a-altar' };
  const PM = P.mesh.some(m => m && m.k === 'kit' && swap[m.id] && has(swap[m.id])) ? Object.assign({}, P, { mesh: P.mesh.filter(m => !(m && m.k === 'kit' && swap[m.id] && has(swap[m.id]))) }) : P;
  if (steps) steps.push(() => { const r = []; buildPlaceMesh(PM, B, r); return r; }); else buildPlaceMesh(PM, B);       // (its pieces a step each, handed back to run next)
}
// the arena's group made now: its geometry, then the kit's models round it (dressSky); userData.sky: the run's own sky state, which the kit's tick reads
export function buildSkyArena(S) { const B = new Builder(), g = new T.Group(); skyGeo(S, B); g.add(B.mesh(false, undefined)); g.userData.fallen = S.fallen ? S.fallen.size : 0; g.userData.sky = S; dressSky(S, g); return g; }
// ---- made ahead (Godot port finding, 8 Dec: made at once, the arena held one frame for about 0.3 s on a desktop and about 1 s in the port). The arena the run needs next is
// made a slice a frame: the floor it is let out onto while the last Mouth is open (the same place the sim lays, sim/sky.js skyPlace), the rim with its next eighth gone while
// the Last Hand takes it (the order is known: S.fallOrder), or the arena as it is when the kit's models land late (the old one stays till then). Counted work, never timed
// (10 units are about a microsecond of a desktop browser): a call 12, a number laid 1, a height read 40, a corner packed 1, measured 0.25 (as the big world's ground, view/openMesh.js),
// a kit model put 800; work a step counts itself in cnt.w (the place made 24,000: a frame of its own)
const AT_U = 40, PUT_U = 800; let AJ = null;
// the arena's place for the Mouth's job, made once and laid where each Mouth opens: made with its sand grid behind the run's opening (skyPrep, main.js beginNow), else in the job's first slices
let SKY_T = null;
export function skyPrep() { if (!SKY_T) SKY_T = skyTemplate(); if (!SKY_T._sand) { const st = []; placeSandSteps(SKY_T, st); for (const f of st) f(); } }
// the key of the arena as drawn: when it changes, the arena is made again
export const skyKeyOf = (mapKey, cx, cz, nf) => mapKey + '|' + cx + '|' + cz + '|' + nf + '|' + skyModelsKey();
export const skyKeyOfRun = (mapKey, S) => (S && S.P && S.state !== 'mouth' ? skyKeyOf(mapKey, S.cx, S.cz, S.fallen ? S.fallen.size : 0) : '');
// two keys for the same arena, only the kit's models differ
export const skySameArena = (a, b) => !!a && !!b && a.slice(0, a.lastIndexOf('|')) === b.slice(0, b.lastIndexOf('|'));
// what to make next (shown: the key of the arena on screen): [its key, its state (made only when its job starts), how fast]
const skyNext = (S, mapKey, shown) => {
  if (S.state === 'mouth') { const cx = Math.round(S.x), cz = Math.round(S.z); return [skyKeyOf(mapKey, cx, cz, 0), () => { const S2 = { cx, cz, P: skyPlace(cx, cz, SKY_T) }; S2.fn = heightFn(S2); return S2; }, 1, true]; }       // (the view's own place, laid here)
  if (!S.P) return null; const nf = S.fallen ? S.fallen.size : 0, now = skyKeyOf(mapKey, S.cx, S.cz, nf);
  if (now !== shown) return [now, () => S, 1];
  if (!S.fallen || !S.fallOrder || nf >= SKY.sectors) return null;
  return [skyKeyOf(mapKey, S.cx, S.cz, nf + 1), () => { const S2 = { cx: S.cx, cz: S.cz, P: S.P, fallen: new Set(S.fallen).add(S.fallOrder[nf]) }; S2.fn = heightFn(S2); return S2; }, 0.25];       // (15 s between falls: a quarter of the pace)
};
// a run of the job's corners packed away as they are laid (no list grows big: growing one copies it, and a big one stalls the page to collect), the box found on the way as three.js finds it
const skyFlush = J => { const B = J.B, n = B.pos.length; if (!n) return 0; const P = new Float32Array(B.pos), lo = J.lo, hi = J.hi;
  for (let k = 0; k < n; k += 3) { const x = P[k], y = P[k + 1], z = P[k + 2]; if (x < lo[0]) lo[0] = x; if (y < lo[1]) lo[1] = y; if (z < lo[2]) lo[2] = z; if (x > hi[0]) hi[0] = x; if (y > hi[1]) hi[1] = y; if (z > hi[2]) hi[2] = z; }
  J.seg.push([P, new Float32Array(B.nor), new Float32Array(B.col)]); J.nf += n; B.pos = []; B.nor = []; B.col = []; return n / 4; };
// the job's work up to `units`: its calls in order (a call can hand back more, run next), the packed runs joined into one array each, the mesh on them (the look as B.mesh
// makes it) and its bounding sphere's centre, the sphere's radius a run of corners at a time (the same calls in the same order and the same sphere as three.js finds, so the
// same mesh), then the kit's models round it a piece a step (dressSky), and the bounding spheres three.js would find for them in the first frame drawn, one a step
const skyStep = (J, units) => { const B = J.B, C = J.cnt; let s = 0;
  while (J.ph < 7 && s < units) {
    if (J.ph === 0) { while (J.k < J.st.length && s < units) { const n0 = B.pos.length, a0 = C.n, w0 = C.w, r = J.st[J.k++](); if (r) J.st.splice(J.k, 0, ...r); s += 12 + (B.pos.length - n0) + (C.n - a0) * AT_U + (C.w - w0); if (B.pos.length > 30000) s += skyFlush(J); } if (J.k >= J.st.length) J.ph++; }
    else if (J.ph === 1) { s += skyFlush(J) + 30 + J.nf / 16; J.A = [new Float32Array(J.nf), new Float32Array(J.nf), new Float32Array(J.nf)]; J.k = 0; J.ph++; }
    else if (J.ph === 2) { while (J.k < J.seg.length && s < units) { const G = J.seg[J.k++]; for (let a = 0; a < 3; a++) J.A[a].set(G[a], J.off); J.off += G[0].length; s += G[0].length / 8; } if (J.k >= J.seg.length) { J.seg = null; J.ph++; } }
    else if (J.ph === 3) { const m = B.mesh(false, undefined), g = m.geometry, lo = J.lo, hi = J.hi;       // (B's lists are empty now: the look as B.mesh makes it, on the packed arrays)
      g.setAttribute('position', new T.BufferAttribute(J.A[0], 3)); g.setAttribute('normal', new T.BufferAttribute(J.A[1], 3)); g.setAttribute('color', new T.BufferAttribute(J.A[2], 3));
      g.boundingSphere = new T.Sphere(J.nf ? new T.Vector3(lo[0], lo[1], lo[2]).add(new T.Vector3(hi[0], hi[1], hi[2])).multiplyScalar(0.5) : new T.Vector3(), 0); J.m = m; J.g.add(m); s += 300; J.ph++; }       // (an empty box: centre 0, as three.js)
    else if (J.ph === 4) { const P = J.A[0], c = J.m.geometry.boundingSphere.center, n = J.nf / 3, e = Math.min(n, J.v + Math.max(1, Math.ceil((units - s) / 0.25)));
      let r2 = J.r2; for (let v = J.v; v < e; v++) { const dx = c.x - P[v * 3], dy = c.y - P[v * 3 + 1], dz = c.z - P[v * 3 + 2]; r2 = Math.max(r2, dx * dx + dy * dy + dz * dz); } s += (e - J.v) * 0.25; J.r2 = r2; J.v = e;
      if (e >= n) { J.m.geometry.boundingSphere.radius = Math.sqrt(r2); J.ds = []; dressSky(J.S, J.g, J.ds); J.k = 0; s += 100; J.ph++; } }
    else if (J.ph === 5) { while (J.k < J.ds.length && s < units) { J.ds[J.k++](); s += PUT_U; } if (J.k >= J.ds.length) { const gs = new Set(); J.g.traverse(o => { if (o.geometry && o.geometry !== J.m.geometry && !o.geometry.boundingSphere && !o.isSprite) gs.add(o.geometry); }); J.gs = [...gs]; J.k = 0; J.ph++; } }
    else { while (J.k < J.gs.length && s < units) { const g = J.gs[J.k++]; if (!g.boundingSphere) g.computeBoundingSphere(); s += 12 + (g.attributes.position ? g.attributes.position.count * 0.5 : 0); } if (J.k >= J.gs.length) J.ph = 7; }       // (a box pass and a sphere pass)
  }
  J.done = J.ph >= 7; return s;
};
// a slice of the arena the run needs next, `units` of work (the caller's pace: the Godot host gives less on a slower device); returns the work spent
export function skyAhead(S, mapKey, shown, units) {
  const N = S ? skyNext(S, mapKey, shown) : null; if (!N) { AJ = null; return 0; }
  if (!AJ || AJ.key !== N[0]) { const B = new Builder(), st = [], cnt = { n: 0, w: 0 }, J = AJ = { key: N[0], B, st, cnt, k: 0, ph: 0, seg: [], nf: 0, A: null, off: 0, lo: [Infinity, Infinity, Infinity], hi: [-Infinity, -Infinity, -Infinity], m: null, r2: 0, v: 0, S: null, g: new T.Group(), ds: null, gs: null, done: false };       // (a job for a state no longer next is dropped)
    if (N[3] && !SKY_T) st.push(() => { SKY_T = skyTemplate(); cnt.w += 24000; });       // (no skyPrep: the Mouth's place made in a slice of its own)
    st.push(() => { const r = []; J.S = N[1](); skyGeo(J.S, B, r, cnt); cnt.w += 2000; return r; }); }
  return AJ.done ? 0 : skyStep(AJ, units * N[2]);
}
// made ahead and finished for this key
export const skyReady = key => !!(AJ && AJ.key === key && AJ.done);
// the group made ahead and finished, not shown yet (a host that packs and uploads its meshes over frames before the swap: the Godot port's mirror); null while none is.
// It is the group skyArena hands over for that job's key; a job dropped for a newer state is never shown
export const skyAheadGroup = () => (AJ && AJ.done ? AJ.g : null);
// the arena for the run's sky state now (key: skyKeyOfRun): the one made ahead for it (any slices still left made now), else made now
export function skyArena(S, key) { const J = AJ && AJ.key === key ? AJ : null; if (!J) return buildSkyArena(S); if (!J.done) skyStep(J, Infinity); AJ = null; const g = J.g; g.userData.fallen = S.fallen ? S.fallen.size : 0; g.userData.sky = S; return g; }

// ---- the sky arena kit (models thread, 2 Dec: desert-sky-arena-tomb). Each piece is a block model with its parts, moved by its own baked hints every frame
// (g.userData.tick), with a little slow motion of its own on top (the chains swing, the loose blocks drift, the tomb bobs and glows). Only the look: the
// ridden floor, pipe, dais, altar stone and pillars stay the sim's (data/parks/desert-sky.js), and each model is sized so the solid the sim rides round stands
// inside it (the pillar's 2.4 m box and 9.4 m height, the altar's 3.2 x 2.2 m stone 2 m over the dais).
export const SKY_MODELS = ['ds-a-underside', 'ds-a-chain', 'ds-a-chunk', 'ds-a-pillar', 'ds-a-altar', 'ds-a-rim', 'ds-a-arrival', 'pp-floating-tomb'];
let asked = false;
// fetched with the desert's kits at boot (main.js); this is the late fetch for a run whose kits were not, a missing file is skipped and its stand-in stays
export const skyModelsWanted = () => { const want = SKY_MODELS.filter(id => !BLOCKS[id]); if (!want.length || asked) return null; asked = true; return loadMapModels(want); };
export const skyModelsKey = () => SKY_MODELS.map(id => (BLOCKS[id] ? 1 : 0)).join('');
// the kit's own pair of materials: its glow is one clone whose brightness breathes (the underside's seams and the rim's lamps are rings 100 m across, so
// they pulse in light, never in size). Where the rim has fallen away (sim/sky.js octant) the kit is cut away with it: fragments over those eighths, more
// than 8 m from the middle, are dropped.
const skyOctant = (u, v) => { const au = Math.abs(u), av = Math.abs(v), h = au >= av ? 0 : 1; if (u >= 0 && v >= 0) return h; if (u < 0 && v >= 0) return 3 - h; if (u < 0) return 4 + h; return 7 - h; };       // sim/sky.js octant, for the view
const OCT_GLSL = 'int skyOct(float u, float v) { float au = abs(u), av = abs(v); int h = au >= av ? 0 : 1; if (u >= 0.0 && v >= 0.0) return h; if (u < 0.0 && v >= 0.0) return 3 - h; if (u < 0.0) return 4 + h; return 7 - h; }\n';
function kitMats(S) {
  const B = blockMats(), fall = []; for (let k = 0; k < 8; k++) fall.push(S.fallen && S.fallen.has(k) ? 1 : 0); const cut = fall.some(f => f);
  const mk = base => { const m = base.clone(); if (!cut) return m;
    m.onBeforeCompile = sh => { sh.uniforms.uSkyC = { value: new T.Vector2(S.cx, S.cz) }; sh.uniforms.uSkyFall = { value: fall };
      sh.vertexShader = 'varying vec3 vSkyW;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvSkyW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = 'varying vec3 vSkyW; uniform vec2 uSkyC; uniform float uSkyFall[8];\n' + OCT_GLSL + sh.fragmentShader.replace('void main() {', 'void main() {\n{ float u = vSkyW.x - uSkyC.x, v = vSkyW.z - uSkyC.y; if (u * u + v * v > 64.0) { int o = skyOct(u, v); for (int k = 0; k < 8; k++) if (k == o && uSkyFall[k] > 0.5) discard; } }'); };
    m.customProgramCacheKey = () => 'skycut' + fall.join(''); return m; };
  // Ground architecture uses the map's full near clip. The global actor
  // material only cuts a rider-sized opening, too small next to a pillar.
  const column = (source, whole) => {
    const m = seeMap(whole ? source.clone() : mk(source));
    m.customProgramCacheKey = () => cut && !whole ? 'cut-column-78' : 'column-78';
    return m;
  };
  // Lip airs carry the camera outside the bowl. Clip the 32 rim posts
  // and their lamps like the rail pillars. Fracture still removes each
  // whole eighth via its own pivot, never a sliced edge of a lamp.
  const pillar = { solid:column(B.solid, false), glow:column(B.glow, false) };
  const rim = cut ? { solid:column(B.solid, true), glow:column(B.glow, true) } : pillar;
  return { pillar, rim, solid: cut ? mk(B.solid) : B.solid, glow: mk(B.glow), free: { solid: B.solid, glow: mk(B.glow) } };       // free: the pieces off the disc (chains, blocks, tomb), never cut
}
// a soft round glow for the tomb: one see-through gold sprite (an added one vanished against the bright sky), its texture drawn once
let haloTex = null;
function halo(col, size) {
  if (!haloTex) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); haloTex = new T.CanvasTexture(c); }
  const s = new T.Sprite(new T.SpriteMaterial({ map: haloTex, color: col, transparent: true, depthWrite: false, opacity: 0.7 })); s.scale.set(size, size, 1); s.userData.ownMat = true; return s;
}
const ease = u => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
const clockS = () => (typeof performance !== 'undefined' ? performance.now() / 1000 : 0);
// the altar's two lid slabs slide out sideways (k 0 shut .. 1 open), eased over sec seconds. No boss-rise moment exists to call it (sim/sky.js stands the
// Arbiter on the floor); the view opens them when the Last Hand wakes (the gate in the middle opens, S.state 'waves') and the hook is here for a rise:
// skyAltarSlabs(skyMesh, k, sec), or skyMesh.userData.slabs(k, sec).
export function skyAltarSlabs(g, k, sec) { const A = g && g.userData.altar; if (!A) return false; k = Math.max(0, Math.min(1, k)); A.from = A.now; A.to = k; A.t0 = clockS(); A.dur = sec === undefined ? 1.6 : Math.max(0, sec); return true; }
function slabsTick(A) { const u = A.dur > 0 ? (clockS() - A.t0) / A.dur : 1, k = A.from + (A.to - A.from) * ease(u); if (k === A.now && u > 1) return; A.now = k;
  for (const [n, s] of [['slabL', -1], ['slabR', 1]]) { const q = A.p[n]; if (q) q.position.x = q.userData.rest.pos.x + s * 2.6 * k; } }
// (steps: given a list, a step a piece instead, made ahead by the arena's job; the last one sets the group's tick)
// The Fifth Seat is an astrolabe. Trace the real surface (including the
// curved west lip) inside groundLit, before its shadows, attack tells and
// atmospheric perspective. No coplanar disc and no extra full-screen pass.
// Unbroken seals are jade. Each strike sends a gold wave across the deck.
// Reuse this material for the prebuilt arena and all eight falling octants.
const SEAT_UNIFORMS = `
uniform highp vec3 uCam;
uniform highp vec3 uDuelist;
uniform vec4 uSeat;
uniform vec4 uSigils;
uniform vec4 uBell;
float seatLine(float d, float w, float aa) {
  return 1.0 - smoothstep(w, w + aa, abs(d));
}
`;
const SEAT_INK = `
{
  vec2 uv5 = vWP.xz - uSeat.xy;
  float h5 = vWP.y - uSeat.z;
  float r5 = length(uv5);
  float aa5 = clamp(fwidth(r5)*0.82,0.022,0.24);
  // A rider can turn back into a vertical wall while the camera is
  // still outside the deck. Cut only the foreground coping above the
  // skates. Keep the contact point, far wall and falling sectors intact.
  if (r5 > 52.0 && vWP.y > uDuelist.y-.96) {
    vec2 toFeet = uDuelist.xz - uCam.xz;
    vec2 toWall = vWP.xz - uCam.xz;
    float along = dot(toFeet,toWall) / max(.0001,dot(toFeet,toFeet));
    if (along >= 0. && along < .998) {
      float flanks = length(toWall - toFeet*along);
      float hull = 2.2 + 3.3*(1.-along);
      if (flanks < hull) discard;
    }
  }
  vec3 gold5 = vec3(1.0,0.718,0.32);
  vec3 tide5 = vec3(0.27,0.98,0.89);
  vec3 dusk5 = vec3(0.985,0.363,0.438);
  vec3 c5 = gl_FragColor.rgb;
  if (r5 < 62.92 && h5 >= -0.15 && (r5 > 52.0 || h5 < 0.13 || r5 < 9.0)) {
    vec2 q5 = abs(uv5);
    float a5 = max(q5.x,q5.y), b5 = min(q5.x,q5.y);
    float sector5 = (a5-b5)*0.7071068;
    float spoke5 = min(b5,sector5);
    float diamond5 = max(a5,(a5+b5)*0.7071068);
    // The eight compass points are facets of a single cut star.
    float star5 = diamond5 + 0.82*spoke5;
    float lum5 = clamp(dot(c5,vec3(0.21,0.63,0.16)),0.0,1.0);
    float base5 = 0.82 + 0.24*lum5;
    float v5 = 0.5+0.5*cos(r5*0.178-0.38*uSeat.w);
    float l5 = smoothstep(8.0,36.0,r5);
    vec3 jewel5 = mix(vec3(0.208,0.185,0.337),vec3(0.162,0.267,0.388),l5);
    jewel5 = mix(jewel5,vec3(0.092,0.132,0.274),smoothstep(42.0,53.0,r5));
    vec3 ground5 = mix(jewel5*base5,c5,0.135);
    float inset5 = (1.0-smoothstep(33.4,33.8,star5))*smoothstep(9.0,10.0,r5);
    ground5 += vec3(0.008,0.043,0.056)*inset5;
    float gild5 = seatLine(star5-33.6,0.066,aa5)*0.44 + seatLine(star5-32.85,0.031,aa5)*0.26;
    gild5 += seatLine(r5-8.8,0.12,aa5)*0.8 + seatLine(r5-10.1,0.044,aa5)*0.62;
    gild5 += seatLine(r5-22.0,0.092,aa5)*0.61 + seatLine(r5-21.48,0.04,aa5)*0.24;
    gild5 += seatLine(r5-46.0,0.05,aa5)*0.46 + seatLine(r5-46.55,0.11,aa5)*0.38;
    gild5 += seatLine(diamond5-37.8,0.06,aa5)*0.34;
    float dial5 = abs(fract(atan(uv5.y,uv5.x+0.0001)*10.1859164+0.5)-0.5);
    float tick5 = (1.0-smoothstep(0.013,0.045,dial5))*seatLine(r5-45.1,0.45,aa5);
    gild5 += 0.62*tick5;
    ground5 = mix(ground5,gold5,clamp(gild5,0.0,0.84));
    // Soft light falls at the pillars and leaks from rail supports.
    float baseDist5 = length(vec2(a5-35.0,b5-14.5));
    ground5 *= 0.72+0.28*smoothstep(1.4,5.7,baseDist5);
    ground5 += tide5*(0.12*seatLine(baseDist5-2.9,0.08,aa5) + 0.026*v5);
    ground5 += tide5*0.068*exp(-abs(r5-22.0)*0.86);
    float orbit5 = 0.5+0.5*cos(atan(uv5.y,uv5.x+0.0001)*4.0 - 1.7*uSeat.w);
    float inner5 = smoothstep(18.0,22.0,r5)*(1.0-smoothstep(22.0,24.0,r5));
    ground5 += tide5*(0.08*orbit5*inner5);
    // Ink the pipe in deep sapphire with gold coping, rising arrows and
    // a travelling tide. Gaps in the Last Hand leave no floating paint.
    if (r5 > 50.0) {
      float high5 = smoothstep(0.0,5.94,h5);
      float stripe5 = seatLine(h5-4.96,0.096,aa5) + 0.6*seatLine(h5-4.44,0.035,aa5);
      float surf5 = 0.5+0.5*cos(r5*1.3+h5*1.2-uSeat.w*1.7);
      vec3 pipe5 = mix(vec3(0.102,0.222,0.354),vec3(0.061,0.087,0.224),high5);
      pipe5 += vec3(0.01,0.056,0.067)*surf5+vec3(0.032,0.105,0.123)*orbit5;
      float wing5 = r5+h5*0.66+spoke5*0.65;
      pipe5 += tide5*(seatLine(wing5-57.3,0.15,aa5)+seatLine(wing5-58.4,0.15,aa5))*(1.0-smoothstep(1.8,2.18,spoke5))*(0.39+0.23*surf5);
      pipe5 = mix(pipe5,gold5,min(1.0,stripe5*0.91+smoothstep(5.5,5.8,h5)));
      ground5 = mix(ground5,pipe5,smoothstep(50.0,54.0,r5));
      ground5 += tide5*seatLine(r5-52.6,0.089,aa5)*0.57;
    }
    // Signed distances to the two rail discs and the pipe capsule.
    float d0 = length(uv5-vec2(clamp(uv5.x,-60.0,-50.0),0.0));
    float d1 = length(uv5-vec2(24.7));
    float d2 = length(uv5+vec2(24.7));
    float sealD = min(d0,min(d1,d2));
    float charge5 = d0<=sealD ? uSigils.x : (d1<=sealD ? uSigils.y : uSigils.z);
    if (sealD < 10.5 && charge5 >= 0.0) {
      float live5 = 1.0-uSigils.w;
      float beat5 = (0.5+0.5*cos(sealD*2.0+uSeat.w*3.1))*live5;
      float ring5 = seatLine(sealD-5.0,0.127,aa5) + 0.75*seatLine(sealD-4.5,0.042,aa5);
      float ringGlow5 = exp(-abs(sealD-4.94)*0.72);
      float pulse5 = (1.0-smoothstep(4.2,5.0,sealD))*(0.1+0.1*beat5+0.18*charge5);
      vec3 sigil5 = mix(tide5,vec3(1.0,0.913,0.524),charge5);
      ground5 += sigil5*(pulse5+ringGlow5*0.28+0.84*ring5)*(0.25+0.75*live5);
    }
    // A seal opens a timed gold attack window. A soft front expands
    // from the actual break instead of flashing the entire view.
    float burstD = length(uv5-uBell.xy);
    float wave5 = seatLine(burstD-uBell.z*61.0,0.24,aa5+1.25)*max(0.0,1.0-uBell.z*0.6);
    ground5 += gold5*wave5*0.44;
    ground5 += (0.045*gold5+0.025*dusk5)*uSigils.w;
    ground5 += gold5*seatLine(r5-10.36,0.21,aa5)*uSigils.w*(0.6+0.34*v5);
    gl_FragColor.rgb = ground5;
  } else if (h5>0.62 && h5<1.14 && r5>19.0 && r5<39.0) {
    float rail5 = r5<28.0 ? 0.0 : 1.0;
    float factor5 = 0.71 + 0.29*cos(uv5.x*0.41 + uv5.y*0.31 - 3.4*uSeat.w);
    vec3 brass5 = mix(gold5,tide5,rail5);
    gl_FragColor.rgb = mix(c5,brass5,0.48+0.49*factor5);
  }
}
`;
// Cool light from the floor and a warm key keep ridden models legible
// against the backlit court. Restore the exact land palette on departure.
export function lightSeat(active, state, sun, hemi, theme) {
  if (!theme || !theme.now) return;
  const N = theme.now, open = active && (state.open > 0 || state.broken >= 3);
  if (active) {
    hemi.color.setHex(0xe3dfff); hemi.groundColor.setHex(0x8c98c9); hemi.intensity = 0.87;
    sun.color.setHex(open ? 0xffd293 : 0xffebde); sun.intensity = open ? 0.82 : 0.66;
  } else {
    hemi.color.setHex(N.hemi[0]); hemi.groundColor.setHex(N.hemi[1]); hemi.intensity = N.hemi[2];
    sun.color.setHex(N.sun.color); sun.intensity = N.sun.k;
  }
}

// A wayfinder above each unbroken seal. Eight bevelled facets and a
// suspended gold needle, one batch per seal. No texture or body collider.
function seatMarks(g, S, y) {
  const marks = [];
  for (const anchor of SKY_SEALS) {
    const b = new Builder(); b.plain = true;
    const facet = (r, h, r2, h2, a, d) => {
      const point = (i, rad, alt) => [Math.cos(i * Math.PI * 0.25) * rad, alt, Math.sin(i * Math.PI * 0.25) * rad];
      for (let j = 0; j < 8; j++) b.quad(point(j,r,h),point(j+1,r,h),point(j+1,r2,h2),point(j,r2,h2),point(j+0.5,1,0),j % 2 ? a : d);
    };
    facet(0.015, 1.27, 0.74, 0.18, 0xe3fff7,0x8fffe7);
    facet(0.74,0.18,0.74,0,0xffeaab,0xffb855);
    facet(0.74,0,0.015,-1.08,0x2599a8,0x37d4c7);
    facet(0.22,-1.32,0.012,-1.87,0xffce6b,0xfffaad);
    const m = b.mesh(false);
    m.material = new T.MeshBasicMaterial({ vertexColors:true, side:T.DoubleSide });
    m.position.set(S.cx + anchor.u,y + 4.7,S.cz + anchor.v);
    g.add(m); marks.push(m);
  }
  return (state,t) => {
    for (let i = 0; i < marks.length; i++) {
      const m = marks[i], q = state.seals && state.seals[i];
      m.visible = !!(q && !q.done && state.state === 'fight');
      if (!m.visible) continue;
      const charge = Math.min(1, q.hold / SKY.sealHold);
      m.position.y = y + 4.7 + 0.32*Math.sin(t*1.78 + i*2.1);
      m.rotation.y = t*0.96 + 3*charge;
      m.scale.setScalar(state.open>0 ? 0.34 : 0.94 + 0.34*charge);
    }
  };
}

function etchSeat(g, S, yF) {
  const mat = g.children[0].material, prev = mat.onBeforeCompile;
  const origin = new T.Vector4(S.cx, S.cz, yF, 0), charge = new T.Vector4(0,0,0,0);
  const bell = new T.Vector4(0,0,3,0);
  mat.onBeforeCompile = sh => {
    prev(sh);
    sh.uniforms.uCam = SEE.cam;
    sh.uniforms.uDuelist = SEE.duelist;
    sh.uniforms.uSeat = {value:origin};
    sh.uniforms.uSigils = {value:charge};
    sh.uniforms.uBell = {value:bell};
    sh.fragmentShader = SEAT_UNIFORMS + sh.fragmentShader.replace(' { vec2 wxz = vWP.xz;', SEAT_INK + ' { vec2 wxz = vWP.xz;');
  };
  mat.customProgramCacheKey = () => 'fifth-seat-78b';
  let last = -1, hit = -9, seen = [false,false,false];
  return (state, t) => {
    origin.w = t;
    if (!state.seals) return;
    if (state.broken !== last) {
      for (let i = 0; i < 3; i++) {
        const q = state.seals[i];
        if (last >= 0 && q.done && !seen[i]) {
          hit = t; bell.x = q.x-S.cx; bell.y = q.z-S.cz;
        }
        seen[i] = q.done;
      }
      last = state.broken;
    }
    const a = state.seals, fight = state.state === 'fight';
    charge.set(fight && !a[0].done ? a[0].hold/SKY.sealHold : -1,
      fight && !a[1].done ? a[1].hold/SKY.sealHold : -1,
      fight && !a[2].done ? a[2].hold/SKY.sealHold : -1,
      state.open > 0 || state.broken === 3 ? 1 : 0);
    bell.z = Math.min(3,Math.max(0,t-hit));
  };
}

function dressSky(S, g, steps) {
  const P = S.P, yF = P.hc + SKY_FLOOR, yD = P.hc, list = [], drift = [], MT = kitMats(S), run = steps ? f => steps.push(f) : f => f();
  const updateDeck = etchSeat(g, S, yF), moveMarks = seatMarks(g, S, yF);
  const W = (u, v) => [P.x + u * P.c - v * P.s, P.z + u * P.s + v * P.c];
  // a model at (u, v) in the place's frame, its foot at y, its +x along (du, dv); sc a number or [x, y, z]
  const put = (id, u, v, y, du, dv, sc, mats, ph) => { const M = BLOCKS[id]; if (!M) return null; const bg = blockGroup(M, 0, mats || MT), r = bg.root, [x, z] = W(u, v), [ax, az] = [du * P.c - dv * P.s, du * P.s + dv * P.c];
    r.position.set(x, y, z); r.rotation.y = Math.atan2(-az, ax); if (Array.isArray(sc)) r.scale.set(sc[0], sc[1], sc[2]); else if (sc) r.scale.setScalar(sc);
    r.traverse(o => { if (o.isMesh) o.userData.keepGeo = true; }); g.add(r); list.push({ id, bg, ph: ph || 0 }); return bg; };
  // the underside: the slab the floor lies on (its top a hair under the floor), widened to the stone rim's inner course, the upside-down stepped pyramid hanging from it
  const KU = (SKY_R - 1.2) / 60.5; run(() => put('ds-a-underside', 0, 0, yF - 1.03, 1, 0, [KU, 1, KU]));
  // the rim: 32 gold-capped posts and their low kerb on the deck, just outside the coping (opened a hair so no post foot stands over the lip)
  run(() => { const R = put('ds-a-rim', 0, 0, yD, 1, 0, 1.01, MT.rim);       // the rim comes in eight closed sections (e1..e8, lamps l1..l8, pivots at their middles): a fallen eighth hides its whole section, no cut
    if (R && S.fallen && S.fallen.size && R.p.e1) { R.root.updateMatrixWorld(true); const v3 = new T.Vector3();
      for (let k = 1; k <= 8; k++) { const e = R.p['e' + k]; if (!e) continue; e.getWorldPosition(v3); const du = v3.x - P.x, dv = v3.z - P.z, u = du * P.c + dv * P.s, v = -du * P.s + dv * P.c;
        if (S.fallen.has(skyOctant(u, v))) { e.visible = false; if (R.p['l' + k]) R.p['l' + k].visible = false; } } } });
  // the pillars, in their four pairs, each turned so its rail bracket faces its partner; 1.175 times its size, so the sim's 2.4 m square, 9.4 m solid stands inside it
  SKY_PILLARS.forEach(([u, v], i) => run(() => { const [bu, bv] = SKY_PILLARS[i ^ 1]; put('ds-a-pillar', u, v, yF, bu - u, bv - v, 1.175, MT.pillar, i * 0.7); }));
  // the omega altar on the dais: the stone (5.75 m square in the file) brought to the sim's 3.2 x 2.2 m stone, 2 m tall; its omega kept round (lifted out to a holder
  // of its own, since a spinning part under an uneven scale would warp) and hung high enough that a rider stood on the stone passes under it
  run(() => { const sy = 2 / 2.75, A = put('ds-a-altar', 0, 0, yF + SKY_DAIS.H, 1, 0, [3.4 / 5.75, sy, 2.4 / 5.75]);
    if (A) { const om = A.p.omega; if (om) { const hold = new T.Group(), k = 0.62; hold.position.copy(A.root.position); hold.position.y += 4.7 + 2 * k; hold.scale.setScalar(k); hold.rotation.y = A.root.rotation.y; om.parent.remove(om); om.position.set(0, 0, 0); om.userData.rest.pos.set(0, 0, 0); hold.add(om); g.add(hold); A.sigil=hold; A.sigilY=hold.position.y; }
      A.now = A.from = A.to = 0; A.t0 = 0; A.dur = 0; g.userData.altar = A; } });
  g.userData.slabs = (k, sec) => skyAltarSlabs(g, k, sec);
  // the arrival pad where the card waits (the way home), set so its face is flush with the floor
  run(() => put('ds-a-arrival', SKY_CARD.u, SKY_CARD.v, yF - 0.2, 1, 0, 1));
  // chains hanging under the disc from the pyramid's courses (each 23 m, swaying slowly from its top), more broken blocks drifting round and under it
  if (BLOCKS['ds-a-chain']) for (let k = 0; k < 14; k++) run(() => { const tier = k < 7 ? 0 : k < 11 ? 1 : 2, r = [56.5, 47, 35][tier] * KU, a = k * 2.39996 + 0.3, yTop = yF - 1.03 + [-17, -24, -31][tier];
    const c = put('ds-a-chain', Math.cos(a) * r, Math.sin(a) * r, yTop + 0.1, Math.cos(a * 3), Math.sin(a * 3), 1 + (k % 3) * 0.12, MT.free, k * 1.3); if (c) drift.push({ r: c.root, kind: 0, ph: k * 1.7, s: 0.6 + (k % 4) * 0.12 }); });
  // the loose blocks: kept off the rim (more than 72 m out, at most 1.25 times their size) and off the four old seats hanging at 92 m on the axes
  const seats = P.mesh.filter(m => m && m.k === 'kit' && m.id === 'w-throne').map(m => [m.u, m.v, P.hc + (m.y || 0)]);
  if (BLOCKS['ds-a-chunk']) for (let k = 0; k < 12; k++) run(() => { const a = k * 2.39996 + 1.1 + ((k % 4) === 0 ? 0.35 : 0), r = 74 + (k * 11) % 24, cu = Math.cos(a) * r, cv = Math.sin(a) * r;
    let y = yF - 4 - (k * 13) % 42; { const st = seats.find(([su, sv, sy]) => Math.hypot(cu - su, cv - sv, y - sy) < 18); if (st) y += y > st[2] ? 16 : -16; }       // never against a seat
    const c = put('ds-a-chunk', cu, cv, y, Math.cos(a * 5), Math.sin(a * 5), 0.7 + (k % 4) * 0.18, MT.free, k * 0.9); if (c) drift.push({ r: c.root, kind: 1, ph: k * 2.3, s: 0.5 + (k % 3) * 0.2 }); });
  // the floating tomb, the challenge reward: out past the north rim over a broken block of its own, in sight of the arrival pad; it bobs slowly in a soft gold
  // glow (a prop only: no reward is wired to it)
  // (its block keeps only its own baked bob, 0.6 m, and the tomb hangs high enough over it that the two never meet)
  if (BLOCKS['pp-floating-tomb']) run(() => { const u = 0, v = 80, y = yD + 4; put('ds-a-chunk', u, v, y - 2.1, 1, 0.3, 0.8, MT.free, 0);
    const tb = put('pp-floating-tomb', u, v, y + 1.6, 0, 1, 1.8, MT.free); if (tb) { const h = halo(0xffc060, 6), at = tb.p.tomb || tb.p.root; h.position.set(0, 0.6, 0); h.userData.keepGeo = true; at.add(h); drift.push({ r: tb.root, kind: 2, ph: 0, s: 1, h }); } });
  run(() => { for (const d of drift) d.rest = { y: d.r.position.y, ry: d.r.rotation.y, rx: d.r.rotation.x, rz: d.r.rotation.z };
  // every pulsing part of the disc's pieces (the underside's seams, the rim's lamps, the pillars' glyphs, the altar's and the pad's glow) pulses in light, held
  // at its size: a ring of seams 120 m across scaled by a quarter would stand off the pyramid, a glyph scaled by a third pokes out of its pillar
  const still = []; for (const L of list) if (L.id !== 'pp-floating-tomb') for (const pt of L.bg.model.parts) if (pt.motion && pt.motion.kind === 5 && L.bg.p[pt.name]) still.push(L.bg.p[pt.name]);
  const glow = [MT.glow, MT.free.glow, MT.pillar.glow];
  if (MT.rim !== MT.pillar) glow.push(MT.rim.glow);
  g.userData.tick = t => {
    updateDeck(g.userData.sky || S, t); moveMarks(g.userData.sky || S,t);
    for (const L of list) animateBlocks(L.id, L.bg, t + L.ph);
    for (const p of still) p.scale.copy(p.userData.rest.scale);
    const k = 0.82 + 0.18 * Math.sin(t * 1.1); for (const m of glow) m.color.setScalar(k);       // the seams, lamps and glyphs breathe together
    for (const d of drift) { const q = t * d.s + d.ph, R = d.rest;
      if (d.kind === 0) { d.r.rotation.x = R.rx + 0.018 * Math.sin(q * 0.5); d.r.rotation.z = R.rz + 0.015 * Math.sin(q * 0.37 + 1.3); }       // a chain: a slow swing about its top, two ways
      else if (d.kind === 1) { d.r.position.y = R.y + 0.6 * Math.sin(q * 0.3); d.r.rotation.y = R.ry + 0.12 * Math.sin(q * 0.11); d.r.rotation.z = R.rz + 0.04 * Math.sin(q * 0.23); }       // a block: drifting up and down and turning a little
      else { d.r.rotation.y = R.ry + 0.25 * Math.sin(t * 0.15); d.h.material.opacity = 0.62 + 0.14 * Math.sin(t * 1.3); } }       // the tomb: its own baked bob carries it (and the glow) up and down; here it only turns slowly and its glow breathes
    const A = g.userData.altar, play = g.userData.sky || S;
    if (A && A.sigil) {
      // The hovering omega used to sit exactly on the boss's face when
      // skating in from the home card. It rises as the Last Hand opens.
      const live=play.state==='fight', rise=live?0:play.state==='won'?Math.min(1,Math.max(0,(t-play.wonAt)/.96)):1;
      const k=window.__dsCalm && !live ? 1 : rise*rise*(3-2*rise);
      A.sigil.scale.setScalar(.14+.48*k);
      A.sigil.position.y=A.sigilY-3.3*(1-k);
      A.sigil.rotation.y=A.root.rotation.y+.45*Math.sin(t*1.7)*k;
    }
    if (A) { if (play.state === 'waves' && A.to < 1) skyAltarSlabs(g, 1, 2.4); slabsTick(A); }       // (the run's own sky state, set when the group is shown)
  };
  g.userData.kit = list.map(L => L.id); });
}
