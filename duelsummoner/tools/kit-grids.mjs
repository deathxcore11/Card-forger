// Dev tool. Remakes a map's setpiece ride-and-collide grids (src/data/shapes/<map>.js, the kit format: 1 m cells, heights over the foot in quarter metres, run-length coded) from the baked models.
// Each 1 m cell is sampled at four points; at each point the model's solid runs are found from its faces (boxes() in tools/prop-bodies.mjs). The ground the rider meets is
// climbed from the foot: a solid that starts less than CLEAR over the current floor is stood on (its top becomes the floor); a solid at CLEAR or more over the floor is overhead and
// left open, so a door, an arch, a viaduct span or a hollow trunk stays ridable under and through (doors and gaps are at least 3.6 m, rider-scale rule). A cell takes the highest of its four
// points (what is seen is what is hit). Nothing is blurred: walls stay walls.
//   node tools/kit-grids.mjs <assets dir> <map id> <model id> [model id ...]      writes the ids into src/data/shapes/<map id>.js (others kept as they are), prints each footprint
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { boxes } from './prop-bodies.mjs';

export const CLEAR = 3.6;
const EPS = 1e-4;
// the floor over the foot at (x, z): faces is [y, +1 top | -1 bottom] of every horizontal face over that point, y over the foot
export function floorAt(faces) {
  faces.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const runs = []; let inside = faces.length && faces[0][1] > 0 ? 0 : -1;       // (a solid on the ground may have no bottom face: then it starts at 0)
  for (const [y, s] of faces) { if (s < 0) { if (inside < 0) inside = y; } else if (inside >= 0) { runs.push([inside, y]); inside = -1; } else if (!runs.length) runs.push([0, y]); }
  let f = 0; for (const [a, b] of runs) { if (a - f >= CLEAR - EPS) break; if (b > f) f = b; }
  return f;
}
export function gridOf(Q) {
  let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9, y0 = 1e9; for (const q of Q) { if (q[0] < x0) x0 = q[0]; if (q[3] > x1) x1 = q[3]; if (q[2] < z0) z0 = q[2]; if (q[5] > z1) z1 = q[5]; if (q[1] < y0) y0 = q[1]; }
  const H = Q.filter(q => q[6] === 1), X0 = Math.floor(x0), Z0 = Math.floor(z0), w = Math.ceil(x1) - X0, d = Math.ceil(z1) - Z0;
  const B = 4, buckets = new Map();       // horizontal faces in 4 m buckets; a point then reads exactly the faces over it (blocks may sit on any offset, parts on their own pivots)
  for (const q of H) for (let x = Math.floor(q[0] / B); x <= Math.floor((q[3] - EPS) / B); x++) for (let z = Math.floor(q[2] / B); z <= Math.floor((q[5] - EPS) / B); z++) { const k = x * 65536 + z; let c = buckets.get(k); if (!c) buckets.set(k, (c = [])); c.push(q); }
  const at = (x, z) => { const c = buckets.get(Math.floor(x / B) * 65536 + Math.floor(z / B)); if (!c) return 0; const f = []; for (const q of c) if (x >= q[0] && x < q[3] && z >= q[2] && z < q[5]) f.push([q[1] - y0, q[7]]); return f.length ? floorAt(f) : 0; };
  const qv = new Array(w * d);
  for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) { let h = 0; for (const [a, b] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) h = Math.max(h, at(X0 + i + a, Z0 + j + b)); qv[j * w + i] = Math.max(0, Math.min(255, Math.round(h * 4))); }
  const bin = []; for (let k = 0; k < qv.length;) { let n = 1; while (k + n < qv.length && qv[k + n] === qv[k] && n < 255) n++; bin.push(n, qv[k]); k += n; }
  const r = Math.ceil(Math.hypot(Math.max(-X0, X0 + w), Math.max(-Z0, Z0 + d)));
  return { x0: X0, z0: Z0, w, d, r, top: Math.max(...qv) / 4, rle: Buffer.from(bin).toString('base64') };
}
if (process.argv[1] && process.argv[1].endsWith('kit-grids.mjs')) {
  const [dir, map, ...ids] = process.argv.slice(2); if (!dir || !map || !ids.length) { console.error('usage: node tools/kit-grids.mjs <assets dir> <map id> <model id> [model id ...]'); process.exit(2); }
  const file = new URL('../src/data/shapes/' + map + '.js', import.meta.url).pathname, src = readFileSync(file, 'utf8'), head = src.slice(0, src.indexOf('export const SHAPES = '));
  const { SHAPES } = await import(file); const out = Object.assign({}, SHAPES);
  for (const id of ids) { const g = gridOf(boxes(readFileSync(join(dir, id + '.ewv3')))); out[id] = g; console.log(id + ': x ' + g.x0 + '..' + (g.x0 + g.w) + ', z ' + g.z0 + '..' + (g.z0 + g.d) + ', top ' + g.top + ' m, r ' + g.r + (SHAPES[id] ? ' (was x ' + SHAPES[id].x0 + '..' + (SHAPES[id].x0 + SHAPES[id].w) + ', z ' + SHAPES[id].z0 + '..' + (SHAPES[id].z0 + SHAPES[id].d) + ', top ' + SHAPES[id].top + ')' : ' (new)')); }
  writeFileSync(file, head + 'export const SHAPES = ' + JSON.stringify(out) + ';\n');
}
