// The sky arena as it is drawn (sim/sky.js): the Fifth Seat's floor and wall from the place's own exact view heights and paint, what stands on it
// (the desert kit pieces, the four used seats hanging round it) from the skate places' mesh, and the stone the disc was cut from hanging under it.
// The sim lays the arena at its own height; the land is drawn LAND_DROP lower while the arena is up, so the whole map lies far below and is never reached.
import { Builder } from './mapMesh.js';
import { buildPlaceMesh, placePaint, PAL } from './placeView.js';
import { evalLocal, MODE_VIEW } from '../gen/world/places.js';
const T = window.THREE;
export const LAND_DROP = 400;
const STONE = [0xb59a74, 0xa58a66, 0x9a7f5c, 0x8c7352];
export function buildSkyArena(S) {
  const P = S.P, B = new Builder(), st = 0.5, R = 60, V = -50;
  const at = (x, z) => { const h = S.fn(x, z); if (h <= V) return null; const o = evalLocal(P, x - P.x, z - P.z, MODE_VIEW); const c = placePaint(P, x, z, o); return { y: P.hc + o.h, c: c || PAL.desert.pave[0] }; };
  // the riding surface, in 0.5 m cells: a cell is drawn where all four corners are arena (a gap or a fallen section leaves sky)
  const n = Math.round(2 * R / st), row = []; for (let j = 0; j <= n; j++) { const r = []; for (let i = 0; i <= n; i++) r.push(at(P.x - R + i * st, P.z - R + j * st)); row.push(r); }
  B.plain = true;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const a = row[j][i], b = row[j][i + 1], c = row[j + 1][i + 1], d = row[j + 1][i]; if (!a || !b || !c || !d) continue;
    const x0 = P.x - R + i * st, z0 = P.z - R + j * st;
    B.quad([x0, a.y, z0], [x0 + st, b.y, z0], [x0 + st, c.y, z0 + st], [x0, d.y, z0 + st], [0, 1, 0], a.c);
  }
  // the rim's edge and the stone under the disc: a stepped cone of courses hanging from the deck, cut where the sky has taken the floor
  const ring = (r0, r1, y0, y1, col, k) => { const N = 48; for (let q = 0; q < N; q++) { const t0 = q / N * 6.2831853, t1 = (q + 1) / N * 6.2831853, mx = Math.cos((t0 + t1) / 2), mz = Math.sin((t0 + t1) / 2);
    if (!at(P.x + mx * Math.min(r0, 52), P.z + mz * Math.min(r0, 52))) continue;
    const A = [P.x + Math.cos(t0) * r0, y0, P.z + Math.sin(t0) * r0], Bp = [P.x + Math.cos(t1) * r0, y0, P.z + Math.sin(t1) * r0], C = [P.x + Math.cos(t1) * r1, y1, P.z + Math.sin(t1) * r1], D = [P.x + Math.cos(t0) * r1, y1, P.z + Math.sin(t0) * r1];
    B.quad(A, Bp, C, D, [mx, -0.4, mz], STONE[(q + k) % STONE.length]); } };
  const top = P.hc - 0.05; let r = R, y = top;
  for (let k = 0; k < 9; k++) { const r1 = r * 0.82, y1 = y - 5 - k * 1.5; ring(r, r, y, y1 + 1.2, 0, k); ring(r, r1, y1 + 1.2, y1, 0, k + 1); r = r1; y = y1; }
  ring(r, 0.5, y, y - 8, 0, 3);
  buildPlaceMesh(P, B);
  const g = new T.Group(); g.add(B.mesh(false, undefined)); g.userData.fallen = S.fallen ? S.fallen.size : 0; return g;
}
