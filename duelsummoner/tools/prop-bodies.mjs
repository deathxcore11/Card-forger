// Dev tool. Reads every placeable model's baked file (assets/models/maps/<id>.ewv3) and writes src/data/propBodies.gen.js and src/data/propForms.gen.js. propBodies: the solid body of each model that has no ride blocks of its own,
// as a few round posts [x, z, r, h] in the model's frame (metres from its foot centre, +z front). The posts cover what stands in the rider's way (the slice from 0.6 m to 2 m over the foot), so an arch
// keeps its opening, a wall is solid from end to end and a low crate can be jumped. What is seen is what is hit (owner, 5 Dec: 'some lore and other assets have clipping and skate through it').
// propForms: the models ridden as their own ground (FORM in src/data/propBodyRule.js: dunes, ripples, pools, low slabs; the grid wins over a form's rough ride blocks) as 1 m height grids in the kit format of src/data/shapes (heights over the foot
// in quarter metres, run-length coded), their voxel steps smoothed so a dune's terraces ride as one slope and its foot rolls out of the sand.
//   node tools/prop-bodies.mjs [assets dir = assets/models/maps]
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { PARK_MODELS } from '../src/data/parkModels.gen.js';
import { bodyless, FORM } from '../src/data/propBodyRule.js';

const ROOT = new URL('..', import.meta.url).pathname, DIR = process.argv[2] || join(ROOT, 'assets/models/maps'), MAXN0 = 40, RMAX = 2.5, RMIN = 0.3, LO = 0.6, HI = 2.0;
// every face of level 0 as a box in metres [x0, y0, z0, x1, y1, z1] (byte layout: see src/view/models.js)
export function boxes(bytes) {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength); let o = 4; const u8 = () => dv.getUint8(o++), u16 = () => { const v = dv.getUint16(o, true); o += 2; return v; }, i16 = () => { const v = dv.getInt16(o, true); o += 2; return v; }, u32 = () => { const v = dv.getUint32(o, true); o += 4; return v; }, f32 = () => { const v = dv.getFloat32(o, true); o += 4; return v; };
  const version = u16(); u16(); const voxel = f32(); if (version >= 2) { f32(); f32(); } const nPal = u16(), nParts = u16(), nEm = u16(), nLv = u16(), H = voxel / 2; o += nPal * 4;
  const piv = []; for (let i = 0; i < nParts; i++) { const n = u8(); o += n; i16(); piv.push([i16() * H, i16() * H, i16() * H]); if (version >= 2) o += 14; }
  o += nEm * 14; const out = []; if (!nLv) return out; u8();
  for (let i = 0; i < nParts; i++) { const n = u32(), pv = piv[i]; for (let q = 0; q < n; q++) { const org = [i16(), i16(), i16()], nc = u8(), du = u16(), dw = u16(); u8(); const d = nc >> 1, u = (d + 1) % 3, w = (d + 2) % 3, a = org.slice(), b = org.slice(); b[u] += du; b[w] += dw; out.push([a[0] * H + pv[0], a[1] * H + pv[1], a[2] * H + pv[2], b[0] * H + pv[0], b[1] * H + pv[1], b[2] * H + pv[2], d, nc & 1 ? -1 : 1]); } }
  return out;
}
export function bodyOf(Q) {
  let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9, y0 = 1e9; for (const q of Q) { if (q[1] < y0) y0 = q[1]; }
  const lo = y0 + LO, hi = y0 + HI, S = Q.filter(q => q[4] > lo && q[1] < hi); if (!S.length) return [];
  for (const q of S) { if (q[0] < x0) x0 = q[0]; if (q[3] > x1) x1 = q[3]; if (q[2] < z0) z0 = q[2]; if (q[5] > z1) z1 = q[5]; }
  const c = Math.max(0.125, Math.max(x1 - x0, z1 - z0) / 160), nx = Math.ceil((x1 - x0) / c) + 4, nz = Math.ceil((z1 - z0) / c) + 4, ox = x0 - 2 * c, oz = z0 - 2 * c, occ = new Uint8Array(nx * nz), top = new Float32Array(nx * nz), up = new Float32Array(nx * nz).fill(1e9), dn = new Float32Array(nx * nz).fill(1e9);
  const span = (q, f) => { const i0 = Math.max(0, Math.floor((q[0] - ox) / c + 1e-6)), i1 = Math.min(nx - 1, Math.ceil((q[3] - ox) / c - 1e-6) - 1), j0 = Math.max(0, Math.floor((q[2] - oz) / c + 1e-6)), j1 = Math.min(nz - 1, Math.ceil((q[5] - oz) / c - 1e-6) - 1); for (let j = j0; j <= Math.max(j0, j1); j++) for (let i = i0; i <= Math.max(i0, i1); i++) f(j * nx + i); };
  for (const q of S) span(q, k => { occ[k] = 1; });
  // the inside of a closed outline is solid too: flood the empty cells from the border, what is not reached is inside
  const out = new Uint8Array(nx * nz), st = [0]; out[0] = 1; while (st.length) { const k = st.pop(), i = k % nx, j = (k / nx) | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const ii = i + a, jj = j + b; if (ii < 0 || jj < 0 || ii >= nx || jj >= nz) continue; const m = jj * nx + ii; if (out[m] || occ[m]) continue; out[m] = 1; st.push(m); } }
  for (const q of Q) if (q[4] > lo) span(q, k => { if (q[4] - y0 > top[k]) top[k] = q[4] - y0; if (q[6] === 1) { if (q[7] > 0) { if (q[1] < up[k]) up[k] = q[1]; } else if (q[1] < dn[k]) dn[k] = q[1]; } });       /* how tall it stands over each cell, and the lowest face over the slice that looks up, and that looks down */
  for (let k = 0; k < occ.length; k++) if (!out[k] && up[k] < dn[k]) occ[k] = 1;       /* inside a solid: going up from the slice the first face met is a top (a pillar's core, a tent). Under a canopy the first face met is an underside, and an open yard has none: both stay open */
  // distance of each solid cell to the nearest empty one (two chamfer passes)
  const D = new Float32Array(nx * nz), INF = 1e6; for (let k = 0; k < D.length; k++) D[k] = occ[k] ? INF : 0;
  for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) { const k = j * nx + i; if (!occ[k]) continue; D[k] = Math.min(D[k], D[k - 1] + 1, D[k - nx] + 1, D[k - nx - 1] + 1.414, D[k - nx + 1] + 1.414); }
  for (let j = nz - 2; j > 0; j--) for (let i = nx - 2; i > 0; i--) { const k = j * nx + i; if (!occ[k]) continue; D[k] = Math.min(D[k], D[k + 1] + 1, D[k + nx] + 1, D[k + nx + 1] + 1.414, D[k + nx - 1] + 1.414); }
  let best = null; const MAXN = Math.max(MAXN0, Math.min(400, Math.round((x1 - x0) * (z1 - z0) / 9)));       /* a big cliff or temple gets more posts */
  for (const reach of [0.3, 0.6, 0.9, 1.3]) {       /* how far past its own edge a post counts a cell as covered: wider when the model would need too many posts */
    const cov = new Uint8Array(nx * nz), posts = []; let left = 0; for (let k = 0; k < occ.length; k++) if (occ[k]) left++;
    const order = []; for (let k = 0; k < occ.length; k++) if (occ[k]) order.push(k); order.sort((a, b) => D[b] - D[a] || a - b);
    for (const k of order) { if (cov[k]) continue; if (posts.length >= MAXN) break; const i = k % nx, j = (k / nx) | 0, r = Math.max(RMIN, Math.min(RMAX, (D[k] - 0.5) * c + c * 0.5)), R = r + reach, n = Math.ceil(R / c); let h = 0;
      for (let b = -n; b <= n; b++) for (let a = -n; a <= n; a++) { const ii = i + a, jj = j + b; if (ii < 0 || jj < 0 || ii >= nx || jj >= nz) continue; const dd = (a * a + b * b) * c * c; if (dd > R * R) continue; const m = jj * nx + ii; if (occ[m] && !cov[m]) { cov[m] = 1; left--; } if (dd <= r * r && top[m] > h) h = top[m]; }
      posts.push([+(ox + (i + 0.5) * c).toFixed(2), +(oz + (j + 0.5) * c).toFixed(2), +r.toFixed(2), +Math.max(h, LO + 0.1).toFixed(2)]); }
    best = posts; if (left === 0) break;
  }
  return best;
}
// a model's top as a 1 m height grid { x0, z0, w, d, r, top, rle } (the kit format, model frame): each cell the mean of four looks down at the faces that face up (0 where nothing), then one soft
// blur that only ever raises (a fillet at the foot of each step, a cell of skirt round it; a wall or a stone keeps its full height), so the voxel terraces ride as a slope and the foot rolls out of the ground
export function formOf(Q) {
  let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9, y0 = 1e9; for (const q of Q) { if (q[0] < x0) x0 = q[0]; if (q[3] > x1) x1 = q[3]; if (q[2] < z0) z0 = q[2]; if (q[5] > z1) z1 = q[5]; if (q[1] < y0) y0 = q[1]; }
  const up = Q.filter(q => q[6] === 1 && q[7] > 0); if (!up.length) return null;
  const X0 = Math.floor(x0) - 1, Z0 = Math.floor(z0) - 1, w = Math.ceil(x1) - X0 + 1, d = Math.ceil(z1) - Z0 + 1, raw = new Float32Array(w * d), at = (x, z) => { let h = 0; for (const q of up) if (x >= q[0] && x < q[3] && z >= q[2] && z < q[5] && q[1] - y0 > h) h = q[1] - y0; return h; };
  for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) { let t = 0; for (const [a, b] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) t += at(X0 + i + a, Z0 + j + b); raw[j * w + i] = t / 4; }
  const K = [1, 2, 1], g = new Float32Array(w * d), cell = (i, j) => (i < 0 || j < 0 || i >= w || j >= d ? 0 : raw[j * w + i]);
  for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) { let t = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) t += K[a + 1] * K[b + 1] * cell(i + a, j + b); g[j * w + i] = Math.max(raw[j * w + i], t / 16); }       /* never under what is drawn: the blur only fills the foot of each step and rolls the edge out */
  const qv = Array.from(g, h => Math.max(0, Math.min(255, Math.round(h * 4)))), bin = []; for (let k = 0; k < qv.length;) { let n = 1; while (k + n < qv.length && qv[k + n] === qv[k] && n < 255) n++; bin.push(n, qv[k]); k += n; }
  const r = Math.ceil(Math.hypot(Math.max(-X0, X0 + w), Math.max(-Z0, Z0 + d)));
  return { x0: X0, z0: Z0, w, d, r, top: Math.max(...qv) / 4, rle: Buffer.from(bin).toString('base64') };
}
if (process.argv[1] && process.argv[1].endsWith('prop-bodies.mjs')) {
  const forms = {}; for (const id of Object.keys(PARK_MODELS).sort()) { const M = PARK_MODELS[id]; if (!FORM.test(id) || M.shape || M.danger || !M.art) continue; const f = join(DIR, id + '.ewv3'); if (!existsSync(f)) continue; const F = formOf(boxes(readFileSync(f))); if (F) forms[id] = F; }
  writeFileSync(join(ROOT, 'src/data/propForms.gen.js'), '// GENERATED by tools/prop-bodies.mjs from the baked model files. Do not edit by hand.\n// id: a model ridden as its own ground (FORM in src/data/propBodyRule.js), its top as a 1 m height grid in the model frame: { x0, z0, w, d, r, top, rle }, heights over its foot in quarter metres, run-length coded (as src/data/shapes).\nexport const PROP_FORMS = {\n'
    + Object.keys(forms).map(id => '  ' + JSON.stringify(id) + ': ' + JSON.stringify(forms[id])).join(',\n') + '\n};\n');
  console.log('forms: ' + Object.keys(forms).join(' '));
  const out = {}, miss = [], none = []; let posts = 0;
  for (const id of Object.keys(PARK_MODELS).sort()) { const M = PARK_MODELS[id]; if (M.ride || M.shape || M.danger || !M.art || bodyless(id, M)) continue; const f = join(DIR, id + '.ewv3'); if (!existsSync(f)) { miss.push(id); continue; }
    const b = bodyOf(boxes(readFileSync(f))); if (!b.length) { none.push(id); continue; } out[id] = b; posts += b.length; }
  const text = '// GENERATED by tools/prop-bodies.mjs from the baked model files. Do not edit by hand.\n// id: the solid body of a model with no ride blocks, as round posts [x, z, r, h] in the model frame (metres from its foot centre). See src/data/propBodyRule.js for which models stand solid.\nexport const PROP_BODIES = {\n'
    + Object.keys(out).map(id => '  ' + JSON.stringify(id) + ': ' + JSON.stringify(out[id])).join(',\n') + '\n};\n';
  writeFileSync(join(ROOT, 'src/data/propBodies.gen.js'), text);
  console.log(Object.keys(out).length + ' models, ' + posts + ' posts; nothing in the way (flat or overhead only): ' + none.length + '; file missing: ' + miss.length + (miss.length ? ' ' + miss.slice(0, 20).join(' ') : ''));
}
