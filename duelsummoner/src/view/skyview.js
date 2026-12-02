// The sky arena as it is drawn (sim/sky.js): the Fifth Seat's floor and its ring of half pipes from the place's own exact view heights and paint, what
// stands on it and hangs under it (the pillars, the altar, the upside-down stepped pyramid, the four used seats) from the skate places' mesh, the
// disc's stone rim, the omega over the altar and the gold ring that floats high over the middle.
// The sim lays the arena at its own height; the land is drawn LAND_DROP lower while the arena is up, so the whole map lies far below and is never reached.
import { Builder } from './mapMesh.js';
import { buildPlaceMesh, placePaint, PAL } from './placeView.js';
import { evalLocal, MODE_VIEW } from '../gen/world/places.js';
import { SKY_R, SKY_FLOOR, SKY_DAIS, SKY_COPE, SKY_FLOOR_R } from '../data/parks/desert-sky.js';
const T = window.THREE;
export const LAND_DROP = 400;
const STONE = [0xb59a74, 0xa58a66, 0x9a7f5c, 0x8c7352];
const dim2 = c => ((((c >> 16) & 255) * 0.72) << 16) | ((((c >> 8) & 255) * 0.72) << 8) | ((c & 255) * 0.72 | 0);
export function buildSkyArena(S) {
  const P = S.P, B = new Builder(), st = 0.5, R = SKY_R, V = -50;
  const at = (x, z) => { const h = S.fn(x, z); if (h <= V) return null; const o = evalLocal(P, x - P.x, z - P.z, MODE_VIEW); const c = placePaint(P, x, z, o); return { y: P.hc + o.h, c: c || PAL.desert.pave[0] }; };
  // the floor, in 0.5 m cells out to RIN: a cell is drawn where all four corners are arena (a fallen section leaves sky)
  const RIN = SKY_FLOOR_R - 3.5, n = Math.round(2 * R / st), row = []; for (let j = 0; j <= n; j++) { const r = []; for (let i = 0; i <= n; i++) r.push(at(P.x - R + i * st, P.z - R + j * st)); row.push(r); }
  B.plain = true;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x0 = P.x - R + i * st, z0 = P.z - R + j * st, cu = x0 + st / 2 - P.x, cv = z0 + st / 2 - P.z; if (cu * cu + cv * cv > (RIN + 0.7) * (RIN + 0.7)) continue;
    const a = row[j][i], b = row[j][i + 1], c = row[j + 1][i + 1], d = row[j + 1][i]; if (!a || !b || !c || !d) continue;
    B.quad([x0, a.y, z0], [x0 + st, b.y, z0], [x0 + st, c.y, z0 + st], [x0, d.y, z0 + st], [0, 1, 0], a.c);
  }
  // the ring of pipe and the deck behind it, in rings that follow the curve (square cells on an 88 degree wall drew it as saw teeth): from inside the
  // floor's edge (a hair low, under the cells it overlaps) up the wall in 20 cm rows to the coping, then the deck out to the edge
  { const rs = []; for (let r = RIN - 0.5; r < SKY_FLOOR_R; r += 0.6) rs.push(r); for (let r = SKY_FLOOR_R; r < SKY_COPE - 0.01; r += 0.2) rs.push(r); rs.push(SKY_COPE - 0.02, SKY_COPE + 0.02); for (let r = SKY_COPE + 0.75; r < R; r += 0.75) rs.push(r); rs.push(R - 0.02);
    const NA = 760, ring0 = []; for (const r of rs) { const L = []; for (let q = 0; q < NA; q++) { const t = q / NA * 6.2831853, v = at(P.x + Math.cos(t) * r, P.z + Math.sin(t) * r); if (v && r < SKY_FLOOR_R) v.y -= 0.003; L.push(v ? [P.x + Math.cos(t) * r, v.y, P.z + Math.sin(t) * r, v.c] : null); } ring0.push(L); }
    for (let k = 0; k + 1 < rs.length; k++) for (let q = 0; q < NA; q++) { const q1 = (q + 1) % NA, a = ring0[k][q], b = ring0[k][q1], c = ring0[k + 1][q1], d = ring0[k + 1][q]; if (!a || !b || !c || !d) continue;
      const t = (q + 0.5) / NA * 6.2831853, nx = -Math.cos(t), nz = -Math.sin(t), up = Math.max(0.05, 1 - Math.abs(c[1] - a[1]) / 0.25); B.quad([a[0], a[1], a[2]], [b[0], b[1], b[2]], [c[0], c[1], c[2]], [d[0], d[1], d[2]], [nx * (1 - up), up, nz * (1 - up)], a[3]); } }
  // the rim's edge: three courses of stone down from the deck to the pyramid's top, cut where the sky has taken the floor
  const ring = (r0, r1, y0, y1, k) => { const N = 64; for (let q = 0; q < N; q++) { const t0 = q / N * 6.2831853, t1 = (q + 1) / N * 6.2831853, mx = Math.cos((t0 + t1) / 2), mz = Math.sin((t0 + t1) / 2);
    if (!at(P.x + mx * Math.min(r0, 50), P.z + mz * Math.min(r0, 50))) continue;
    const A = [P.x + Math.cos(t0) * r0, y0, P.z + Math.sin(t0) * r0], Bp = [P.x + Math.cos(t1) * r0, y0, P.z + Math.sin(t1) * r0], C = [P.x + Math.cos(t1) * r1, y1, P.z + Math.sin(t1) * r1], D = [P.x + Math.cos(t0) * r1, y1, P.z + Math.sin(t0) * r1];
    B.quad(A, Bp, C, D, [mx, -0.4, mz], STONE[(q + k) % STONE.length]); } };
  const top = P.hc - 0.05, base = P.hc + SKY_FLOOR - 0.4; ring(R, R, top, top - 2.2, 0); ring(R, R - 1.2, top - 2.2, top - 2.6, 1); ring(R - 1.2, R - 1.2, top - 2.6, base, 2); ring(R - 1.2, 2, base, base, 3);
  // the upside-down stepped pyramid the disc sits on (the owner's brief, the sketch's side cut): six square courses hanging under the rim, each 9 m deep and
  // stepped in, a glowing seam under each, down to a point far under the floor; a few broken blocks hang loose round it
  { const HALF = (R - 1.2) * 0.72, CO = 6, DEEP = 9, SEAM = 0xffa04a, cx = P.x, cz = P.z, sq = (h, y0, y1, h1, col) => { const c4 = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; for (let e = 0; e < 4; e++) { const [a0, b0] = c4[e], [a1, b1] = c4[(e + 1) % 4], nx = (a0 + a1) / 2, nz = (b0 + b1) / 2;
      B.quad([cx + a0 * h, y0, cz + b0 * h], [cx + a1 * h, y0, cz + b1 * h], [cx + a1 * h1, y1, cz + b1 * h1], [cx + a0 * h1, y1, cz + b0 * h1], [nx, -0.35, nz], col); } };
    let y = base, h = HALF; for (let k = 0; k < CO; k++) { const h1 = HALF * (1 - (k + 1) / CO) + 1.5, col = STONE[k % STONE.length]; sq(h, y, y - DEEP + 0.6, h - (h - h1) * 0.35, col); const hm = h - (h - h1) * 0.35;
      sq(hm, y - DEEP + 0.6, y - DEEP + 0.6, h1, dim2(col)); sq(h1 + 0.02, y - DEEP + 0.6, y - DEEP, h1 + 0.02, SEAM); y -= DEEP; h = h1; }
    sq(h, y, y - 5, 0.2, STONE[2]);
    const box = (x, yy, z, s2, col) => { for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const tx = -nz, tz = nx; B.quad([x + nx * s2 - tx * s2, yy - s2, z + nz * s2 - tz * s2], [x + nx * s2 + tx * s2, yy - s2, z + nz * s2 + tz * s2], [x + nx * s2 + tx * s2, yy + s2, z + nz * s2 + tz * s2], [x + nx * s2 - tx * s2, yy + s2, z + nz * s2 - tz * s2], [nx, 0, nz], col); }
      B.quad([x - s2, yy + s2, z - s2], [x + s2, yy + s2, z - s2], [x + s2, yy + s2, z + s2], [x - s2, yy + s2, z + s2], [0, 1, 0], col); B.quad([x - s2, yy - s2, z - s2], [x + s2, yy - s2, z - s2], [x + s2, yy - s2, z + s2], [x - s2, yy - s2, z + s2], [0, -1, 0], dim2(col)); };
    for (let k = 0; k < 10; k++) { const t = k * 2.39996 + 0.4, rr = 40 + (k * 7) % 22, yy = base - 10 - (k * 13) % 34; box(cx + Math.cos(t) * rr, yy, cz + Math.sin(t) * rr, 1.2 + (k % 3) * 0.7, STONE[k % STONE.length]); } }
  // the omega over the altar: a gold horseshoe on its two feet, standing square to the way the card comes in, seen from both sides
  { const GOLD = 0xf2c25a, cx = P.x, cz = P.z, y0 = P.hc + SKY_FLOOR + SKY_DAIS.H + 2.3, Ro = 1.9, Ri = 1.35, oy = y0 + 2.2, N = 22, a0 = -0.95, a1 = Math.PI + 0.95;
    const pt = (a, r, dz) => [cx + Math.cos(a) * r, oy + Math.sin(a) * r, cz + dz];
    for (const dz of [-0.18, 0.18]) for (let q = 0; q < N; q++) { const t0 = a0 + (a1 - a0) * q / N, t1 = a0 + (a1 - a0) * (q + 1) / N; B.quad(pt(t0, Ri, dz), pt(t1, Ri, dz), pt(t1, Ro, dz), pt(t0, Ro, dz), [0, 0, dz], GOLD); }
    for (let q = 0; q < N; q++) { const t0 = a0 + (a1 - a0) * q / N, t1 = a0 + (a1 - a0) * (q + 1) / N; for (const r of [Ri, Ro]) B.quad(pt(t0, r, -0.18), pt(t1, r, -0.18), pt(t1, r, 0.18), pt(t0, r, 0.18), [Math.cos((t0 + t1) / 2) * (r === Ro ? 1 : -1), Math.sin((t0 + t1) / 2) * (r === Ro ? 1 : -1), 0], GOLD); }
    for (const sx of [-1, 1]) { const fx = cx + sx * Math.cos(a0) * (Ri + Ro) / 2, fy = oy + Math.sin(a0) * Ro - 0.1, x0 = fx - 0.25 + sx * 0.05, x1 = fx + 0.95 * sx; for (const dz of [-0.18, 0.18]) B.quad([Math.min(x0, x1), fy - 0.45, cz + dz], [Math.max(x0, x1), fy - 0.45, cz + dz], [Math.max(x0, x1), fy, cz + dz], [Math.min(x0, x1), fy, cz + dz], [0, 0, dz], GOLD);
      B.quad([Math.min(x0, x1), fy, cz - 0.18], [Math.max(x0, x1), fy, cz - 0.18], [Math.max(x0, x1), fy, cz + 0.18], [Math.min(x0, x1), fy, cz + 0.18], [0, 1, 0], GOLD); } }
  // the ring: a gold band floating high over the middle, the arena's mark seen from anywhere on the floor and from far below
  { const GOLD = 0xe9b44c, RR = 16, th = 0.9, yR = P.hc + 30, N = 72, M = 8;
    for (let q = 0; q < N; q++) for (let m = 0; m < M; m++) { const t0 = q / N * 6.2831853, t1 = (q + 1) / N * 6.2831853, s0 = m / M * 6.2831853, s1 = (m + 1) / M * 6.2831853;
      const V3 = (t, sg) => { const rr = RR + Math.cos(sg) * th; return [P.x + Math.cos(t) * rr, yR + Math.sin(sg) * th, P.z + Math.sin(t) * rr]; }, sm = (s0 + s1) / 2, tm = (t0 + t1) / 2;
      B.quad(V3(t0, s0), V3(t1, s0), V3(t1, s1), V3(t0, s1), [Math.cos(tm) * Math.cos(sm), Math.sin(sm), Math.sin(tm) * Math.cos(sm)], GOLD); } }
  buildPlaceMesh(P, B);
  const g = new T.Group(); g.add(B.mesh(false, undefined)); g.userData.fallen = S.fallen ? S.fallen.size : 0; return g;
}
