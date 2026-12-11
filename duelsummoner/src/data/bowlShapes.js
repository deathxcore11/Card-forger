// Bowl shapes: dug-in pool outlines for the Level Builder's pool piece and for maps.
// Each shape gives a closed coping line in metres around its own centre (u across, v along),
// sized to the rider (2.7 m tall): depth is the dig in metres, the coping is the ground's edge.
// bowlOp() lays one out as a park 'sweep' op (profile quarter, dug in, one coping grind line round its lip).
import { sin, cos } from '../sim/dmath.js';       // maps and the ride read these outlines: no platform sine (test/purity.test.js)
const r2 = x => Math.round(x * 100) / 100;
// a closed band round a centre line (a few points): each side offset by w with mitred joins, square ends (their corners rounded by the sweep)
function band(line, w) {
  const n = line.length, side = sg => line.map((p, i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), nx = -dz / l, nz = dx / l;
    let k = 1; if (i > 0 && i < n - 1) { const d1 = [p[0] - a[0], p[1] - a[1]], d2 = [b[0] - p[0], b[1] - p[1]], l1 = Math.hypot(...d1), l2 = Math.hypot(...d2), c = (d1[0] * d2[0] + d1[1] * d2[1]) / (l1 * l2); k = 1 / Math.sqrt((1 + c) / 2); }
    return [p[0] + sg * nx * w * k, p[1] + sg * nz * w * k]; });
  return [...side(1), ...side(-1).reverse()];
}
// every shape: a few corners [u, v, r] (r the corner radius there; the sweep rounds the rest); hips are the corners that push into the floor
const P = (pts, r) => () => pts.map(([u, v, rr]) => [r2(u), r2(v), undefined, rr || r]);
export const BOWLS = {
  oval: { name: 'Oval bowl', note: 'A long round-ended bowl, like a backyard wooden bowl: carve the ends, pump the sides.', depth: 3,
    pts: P([[-15, -9], [15, -9], [15, 9], [-15, 9]], 9) },
  kidney: { name: 'Kidney pool', note: 'The classic backyard pool: a big round deep end, a smaller shallow end and a hip pushed in on one side.', depth: 3,
    pts: P([[-16, -10], [15, -8], [15, 7], [6, 9], [0, 2, 6], [-7, 10], [-16, 8]], 7) },
  peanut: { name: 'Peanut pool', note: 'Two round ends joined by a waist pinched in on both sides: line it up and carve end to end.', depth: 3,
    pts: P([[-19, -10], [-7, -10], [0, -5, 6], [7, -10], [19, -10], [19, 10], [7, 10], [0, 5, 6], [-7, 10], [-19, 10]], 8) },
  clover: { name: 'Cloverleaf', note: 'Four round pockets round one floor, a hip between each: lines in every direction.', depth: 3,
    pts: P([[0, -8, 6], [10, -19], [19, -10], [8, 0, 6], [19, 10], [10, 19], [0, 8, 6], [-10, 19], [-19, 10], [-8, 0, 6], [-19, -10], [-10, -19]], 7) },
  snake: { name: 'Snake run', note: 'A long winding run that swings left and right: a flowing line from one end to the other.', depth: 3,
    pts: () => band(Array.from({ length: 7 }, (_, i) => [-36 + i * 12, 6 * sin(i / 6 * Math.PI * 2.5)]), 7.5).map(([u, v]) => [r2(u), r2(v), undefined, 6]) },
  deep: { name: 'Deep round bowl', note: 'A big deep round bowl with a flat bottom, a little longer than wide: steep walls and real vert at the top.', depth: 3.6,
    pts: P(Array.from({ length: 16 }, (_, i) => { const a = i / 16 * Math.PI * 2; return [15 * cos(a), 13 * sin(a)]; }), 7) },
};
export const BOWL_KEYS = Object.keys(BOWLS);
// one bowl as a park sweep op at (cu, cv), turned rot quarter turns counter-clockwise
export function bowlOp(key, cu, cv, rot = 0, depth) {
  const B = BOWLS[key]; if (!B) return null; const D = depth || B.depth, a = rot * Math.PI / 2, c = cos(a), s = sin(a);
  const pts = B.pts().map(([u, v, , r]) => [r2(cu + u * c - v * s), r2(cv + u * s + v * c), D, r]);
  return ['sweep', pts, 1, -D, D, 0, null, 3, 'inner', { profile: 'quarter', dig: true, r: 2 }];
}
