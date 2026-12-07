// Builds one flat-shaded, vertex-coloured mesh from the same primitives the collision uses.
import { MAP } from '../data/map.js';
import { seeMap } from './seethrough.js';
import { groundLit } from './engine.js';
import { STAGE_LOOK, rampColour } from '../data/look.js';
import { addSampleProps } from './sampleKit.js';
import { buildOpen } from './openMesh.js';

const T = window.THREE, DEG = Math.PI / 180;

export class Builder {
  constructor(uv) { this.pos = []; this.nor = []; this.col = []; this.uv = uv ? [] : null; this.seed = 12345; }
  rnd() { this.seed = (this.seed * 1664525 + 1013904223) >>> 0; return this.seed / 4294967296; }
  // quad a,b,c,d (any winding); `out` is a vector pointing away from the solid so we can face it correctly
  quadN(a, b, c, d, out, nrm, color) { const s = this.smooth, o = this.plain; this.plain = true; this.smooth = false; const i0 = this.nor.length; this.quad(a, b, c, d, out, color); for (let k = i0; k < this.nor.length; k += 3) { this.nor[k] = nrm[0]; this.nor[k + 1] = nrm[1]; this.nor[k + 2] = nrm[2]; } this.smooth = s; this.plain = o; }       // the block ground: walls lit like the tops, their colour carries the step
  // a baked model's merged geometry (position, normal and colour), turned by yaw, scaled and placed at (x, y, z)
  addModel(geo, x, y, z, yaw, s, k0 = 0, k1 = Infinity) { const P = geo.attributes.position.array, N = geo.attributes.normal.array, C = geo.attributes.color.array, c = Math.cos(yaw), sn = Math.sin(yaw), S = Array.isArray(s) ? s : [s, s, s], e = Math.min(P.length, k1); for (let k = k0; k < e; k += 3) { const px = P[k] * S[0], py = P[k + 1] * S[1], pz = P[k + 2] * S[2]; this.pos.push(x + px * c + pz * sn, y + py, z - px * sn + pz * c); let nx = N[k] / S[0], ny = N[k + 1] / S[1], nz = N[k + 2] / S[2]; const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl; this.nor.push(nx * c + nz * sn, ny, -nx * sn + nz * c); this.col.push(C[k], C[k + 1], C[k + 2]); if (this.uv) this.uv.push(0, 0); } }
  quad(a, b, c, d, out, color) { this.tri(a, b, c, out, color); this.tri(a, c, d, out, color); }
  // a triangle with its own normal and colour at each corner (the ground: lit and coloured smoothly across the facets)
  triV(P, N, C) { for (let k = 0; k < 3; k++) { const p = P[k], n = N[k], c = C[k]; this.pos.push(p[0], p[1], p[2]); this.nor.push(n[0], n[1], n[2]); this.col.push(((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255); if (this.uv) this.uv.push(p[0] / 26, p[2] / 26); } }
  tri(a, b, c, out, color) {
    let ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.sqrt(nx * nx + ny * ny + nz * nz); if (l < 1e-9) return;
    nx /= l; ny /= l; nz /= l;
    if (nx * out[0] + ny * out[1] + nz * out[2] < 0) { const t = b; b = c; c = t; nx = -nx; ny = -ny; nz = -nz; }
    const j = this.plain ? 1 : 0.97 + this.rnd() * 0.06, r = ((color >> 16) & 255) / 255 * j, g = ((color >> 8) & 255) / 255 * j, bl = (color & 255) / 255 * j;
    if (this.smooth) { const ol = Math.hypot(out[0], out[1], out[2]) || 1; nx = out[0] / ol; ny = out[1] / ol; nz = out[2] / ol; }       // the ground passes its own smoothed normal (lit by the slope, not the facet)
    [a, b, c].forEach(p => { this.pos.push(p[0], p[1], p[2]); this.nor.push(nx, ny, nz); this.col.push(r, g, bl); if (this.uv) this.uv.push(p[0] / 26, p[2] / 26); });
  }
  mesh(far, fade, sand) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.col, 3)); if (this.uv) g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2));
    const mat = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true }); if (this.uv) mat.map = groundTex();
    if (fade) seeMap(mat);                            // anything solid between the camera and the duelist opens a screen-space porthole round the duelist (walls, pylons, columns, ruins, the rim)
    groundLit(mat, far ? 0.55 : 1, sand);                   // shadow mask, cloud shadows and the one fog formula (far pieces never fog past 55%, so the rim and the landmarks stay readable silhouettes)
    return new T.Mesh(g, mat);
  }
}

function addBox(B, p) {
  const y0 = p.y0 || 0, y1 = p.h, cx = (p.x0 + p.x1) / 2, cz = (p.z0 + p.z1) / 2, hw = (p.x1 - p.x0) / 2, hd = (p.z1 - p.z0) / 2;
  const c = Math.cos((p.rot || 0) * DEG), s = Math.sin((p.rot || 0) * DEG);
  const P = (lx, lz, y) => [cx + lx * c - lz * s, y, cz + lx * s + lz * c];
  const A = P(-hw, -hd, 0), Bq = P(hw, -hd, 0), C = P(hw, hd, 0), D = P(-hw, hd, 0);
  B.quad(P(-hw, -hd, y1), P(hw, -hd, y1), P(hw, hd, y1), P(-hw, hd, y1), [0, 1, 0], p.c);
  const sides = [[A, Bq, [0, 0, -1]], [Bq, C, [1, 0, 0]], [C, D, [0, 0, 1]], [D, A, [-1, 0, 0]]];
  sides.forEach(sd => {
    const a = sd[0], b = sd[1], o = [(a[0] + b[0]) / 2 - cx, 0, (a[2] + b[2]) / 2 - cz];
    B.quad([a[0], y0, a[2]], [b[0], y0, b[2]], [b[0], y1, b[2]], [a[0], y1, a[2]], o, p.c);
  });
}

function addRamp(B, p) {
  const ax = p.axis === 'x';
  const V = (a, b, y) => (ax ? [a, y, b] : [b, y, a]);
  const mid = [(p.a0 + p.a1) / 2, (p.b0 + p.b1) / 2], dirA = Math.sign(p.a1 - p.a0);
  const O = (da, db, dy) => (ax ? [da, dy, db] : [db, dy, da]);
  B.quad(V(p.a0, p.b0, p.h0), V(p.a1, p.b0, p.h1), V(p.a1, p.b1, p.h1), V(p.a0, p.b1, p.h0), [0, 1, 0], p.c);
  [[p.b0, -1], [p.b1, 1]].forEach(s => {                       // two side walls (triangles/trapezoids)
    B.quad(V(p.a0, s[0], 0), V(p.a1, s[0], 0), V(p.a1, s[0], p.h1), V(p.a0, s[0], p.h0), O(0, s[1], 0), p.c);
  });
  if (p.h1 > 0) B.quad(V(p.a1, p.b0, 0), V(p.a1, p.b1, 0), V(p.a1, p.b1, p.h1), V(p.a1, p.b0, p.h1), O(dirA, 0, 0), p.c);
  if (p.h0 > 0) B.quad(V(p.a0, p.b0, 0), V(p.a0, p.b1, 0), V(p.a0, p.b1, p.h0), V(p.a0, p.b0, p.h0), O(-dirA, 0, 0), p.c);
}

function addRing(B, p) {
  const y0 = p.y0 || 0, y1 = p.h, step = 5, n = Math.max(1, Math.ceil((p.a1 - p.a0) / step));
  const pt = (r, a, y) => [p.cx + r * Math.cos(a * DEG), y, p.cz + r * Math.sin(a * DEG)];
  for (let i = 0; i < n; i++) {
    const a = p.a0 + (p.a1 - p.a0) * i / n, b = p.a0 + (p.a1 - p.a0) * (i + 1) / n, m = (a + b) / 2 * DEG;
    B.quad(pt(p.r0, a, y1), pt(p.r1, a, y1), pt(p.r1, b, y1), pt(p.r0, b, y1), [0, 1, 0], p.c);
    B.quad(pt(p.r1, a, y0), pt(p.r1, b, y0), pt(p.r1, b, y1), pt(p.r1, a, y1), [Math.cos(m), 0, Math.sin(m)], p.c);
    B.quad(pt(p.r0, a, y0), pt(p.r0, b, y0), pt(p.r0, b, y1), pt(p.r0, a, y1), [-Math.cos(m), 0, -Math.sin(m)], p.c);
  }
  [[p.a0, -1], [p.a1, 1]].forEach(e => {                        // end caps
    const a = e[0] * DEG, o = [-Math.sin(a) * e[1], 0, Math.cos(a) * e[1]];
    B.quad(pt(p.r0, e[0], y0), pt(p.r1, e[0], y0), pt(p.r1, e[0], y1), pt(p.r0, e[0], y1), o, p.c);
  });
}

// a slab tilted back by tiltDeg about its width axis and turned by yawDeg: w wide, t thick, hgt tall from y0 up (the mega landmark)
function addTilt(B, cx, cy, cz, w, t, hgt, yawDeg, tiltDeg, color, y0) {
  const ct = Math.cos(tiltDeg * DEG), st = Math.sin(tiltDeg * DEG), ca = Math.cos(yawDeg * DEG), sa = Math.sin(yawDeg * DEG), P = (sx, y, sz) => { const lx = sx * w / 2, lz = sz * t / 2, y2 = y * ct - lz * st, z2 = y * st + lz * ct; return [cx + lx * ca + z2 * sa, cy + y2, cz - lx * sa + z2 * ca]; };
  const lo = y0 || 0, c = [P(0, (lo + hgt) / 2, 0)][0], V = (a, b, d) => P(a, b, d), face = (pts, mid) => B.quad(pts[0], pts[1], pts[2], pts[3], [mid[0] - c[0], mid[1] - c[1], mid[2] - c[2]], color);
  face([V(-1, lo, 1), V(1, lo, 1), V(1, hgt, 1), V(-1, hgt, 1)], P(0, (lo + hgt) / 2, 2)); face([V(-1, lo, -1), V(1, lo, -1), V(1, hgt, -1), V(-1, hgt, -1)], P(0, (lo + hgt) / 2, -2));
  face([V(1, lo, -1), V(1, lo, 1), V(1, hgt, 1), V(1, hgt, -1)], P(2, (lo + hgt) / 2, 0)); face([V(-1, lo, -1), V(-1, lo, 1), V(-1, hgt, 1), V(-1, hgt, -1)], P(-2, (lo + hgt) / 2, 0));
  face([V(-1, hgt, -1), V(1, hgt, -1), V(1, hgt, 1), V(-1, hgt, 1)], P(0, hgt + 2, 0));
}

function addCyl(B, p) {
  const y0 = p.y0 || 0, n = 8, pt = (a, y) => [p.x + p.r * Math.cos(a), y, p.z + p.r * Math.sin(a)];
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2, m = (a + b) / 2;
    B.tri([p.x, p.h, p.z], pt(a, p.h), pt(b, p.h), [0, 1, 0], p.c);
    B.quad(pt(a, y0), pt(b, y0), pt(b, p.h), pt(a, p.h), [Math.cos(m), 0, Math.sin(m)], p.c);
  }
}

// 2D value noise, two octaves, for the ground colour
const hash2 = (x, z) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function vnoise(x, z) { const xi = Math.floor(x), zi = Math.floor(z), fx = x - xi, fz = z - zi, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz); return (hash2(xi, zi) * (1 - u) + hash2(xi + 1, zi) * u) * (1 - v) + (hash2(xi, zi + 1) * (1 - u) + hash2(xi + 1, zi + 1) * u) * v; }

import { roadPath, poolSpots } from '../gen/road.js';
// a tiling detail texture for the ground: soft dark blotches and light and dark flecks, multiplied over the cell colours so open sand is never one flat colour (one draw, no extra triangles)
let gtex = null;
function groundTex() {
  if (gtex) return gtex; const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, 256, 256); let s = 99; const r = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  const wrap = (x, y, rad, col) => { c.fillStyle = col; for (const dx of [-256, 0, 256]) for (const dy of [-256, 0, 256]) { c.beginPath(); c.arc(x + dx, y + dy, rad, 0, 6.283); c.fill(); } };
  for (let i = 0; i < 70; i++) wrap(r() * 256, r() * 256, 12 + r() * 34, 'rgba(120,95,50,0.07)');
  for (let i = 0; i < 40; i++) wrap(r() * 256, r() * 256, 10 + r() * 24, 'rgba(255,245,215,0.09)');
  for (let i = 0; i < 900; i++) wrap(r() * 256, r() * 256, 0.8 + r() * 1.6, r() < 0.6 ? 'rgba(90,70,40,0.2)' : 'rgba(255,250,235,0.26)');
  gtex = new T.CanvasTexture(cv); gtex.wrapS = gtex.wrapT = T.RepeatWrapping; gtex.magFilter = T.LinearFilter; gtex.minFilter = T.LinearMipmapLinearFilter; return gtex;
}
// the pool lip: a low carved stone ring, 0.6 m wide and 0.21 m tall (the water sits 0.15 m below it), faceted in 40 blocks in the ruinstone ramp with a few light faces on top, and a dark wet band on the inner wall
const LIP = [0x7a6a52, 0xa89578, 0x7a6a52, 0xa89578, 0xc9b896], LIP_H = 0.21, LIP_W = 0.6, WET = 0x3a3028;
function addLip(B, p, look) {
  const col = c => (look && look.ramp ? rampColour(look.ramp, c) : c), n = 40, dim = (c, k) => ((Math.round(((c >> 16) & 255) * k) << 16) | (Math.round(((c >> 8) & 255) * k) << 8) | Math.round((c & 255) * k));
  for (let i = 0; i < n; i++) {
    const a = i / n * 2 * Math.PI, b = (i + 1) / n * 2 * Math.PI, m = (a + b) / 2, h = LIP_H + (((i * 7) % 5) - 2) * 0.012, r0 = p.r, r1 = p.r + LIP_W, base = LIP[(i * 3 + (i % 4)) % 4], top = col(i % 9 === 4 ? LIP[4] : base), side = col(dim(base, 0.82));
    const P = (r, ang, y) => [p.x + r * Math.cos(ang), y + (p.y || 0), p.z + r * Math.sin(ang)];
    B.quad(P(r0, a, h), P(r1, a, h), P(r1, b, h), P(r0, b, h), [0, 1, 0], top);
    B.quad(P(r1, a, 0), P(r1, b, 0), P(r1, b, h), P(r1, a, h), [Math.cos(m), 0, Math.sin(m)], side);
    B.quad(P(r0, a, 0.03), P(r0, b, 0.03), P(r0, b, h), P(r0, a, h), [-Math.cos(m), 0, -Math.sin(m)], col(WET));
  }
}
// ---- a designed (v2) map: the heightfield drawn as 2 m cells (flat-faceted colour, no textures). Gentle ground is one continuous surface (a corner takes the average of the neighbouring cells that are within 0.5 m of it);
// a bigger step is a cliff: the two tops stay apart and a vertical face with rock strata joins them. The rim (everything outside the playable shape, up to 8 m out) is sheer rock 22 to 27 m tall.
// The colours come from the stage's look: sand tones at the foot, rim tones on the tiers, the road colour on ramps and along the spine, a bright floor in the arena, pale stone on solid blocks.
function buildV2(map, look) {
  const SIM = 400, NC = 200, H = map.drawH || map.heights, FL = map.cellFlags, Hc = new Float32Array(NC * NC), Fc = new Uint16Array(NC * NC), Wl = new Uint8Array(NC * NC), near = new Uint8Array(NC * NC);
  for (let cz = 0; cz < NC; cz++) for (let cx = 0; cx < NC; cx++) {
    let s = 0, mx = -1e9, mn = 1e9, wall = false, f = 0;
    for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) { const k = (cz * 2 + b) * SIM + cx * 2 + a, h = H[k]; if (h >= 50) wall = true; else { s += h; if (h > mx) mx = h; if (h < mn) mn = h; } f |= FL[k]; }
    const c = cz * NC + cx; Wl[c] = wall ? 1 : 0; Fc[c] = f; Hc[c] = wall ? 0 : (mx - mn > 0.5 ? mx : s / 4);
  }
  for (let cz = 0; cz < NC; cz++) for (let cx = 0; cx < NC; cx++) if (!Wl[cz * NC + cx]) for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) { const x = cx + dx, z = cz + dz; if (x >= 0 && z >= 0 && x < NC && z < NC) near[z * NC + x] = 1; }
  { const sm = (x, z) => { const x0 = Math.floor(x), z0 = Math.floor(z), fx = x - x0, fz = z - z0, s = t => t * t * (3 - 2 * t), a = hash2(x0 * 7 + 3, z0 * 13 + 1), b = hash2((x0 + 1) * 7 + 3, z0 * 13 + 1), c = hash2(x0 * 7 + 3, (z0 + 1) * 13 + 1), d = hash2((x0 + 1) * 7 + 3, (z0 + 1) * 13 + 1); return (a + (b - a) * s(fx)) * (1 - s(fz)) + (c + (d - c) * s(fx)) * s(fz); };       // the rim's ridge line is a slow rolling line (one swell every 24 m), not a different height in every cell
  for (let c = 0; c < NC * NC; c++) if (Wl[c]) { const cx = c % NC, cz = (c / NC) | 0; Hc[c] = 23 + 4 * sm(cx / 12, cz / 12); } }
  const road = new Uint8Array(NC * NC), rd = roadPath(map);
  for (let i = 1; i < rd.main.length; i++) { const ax = rd.main[i - 1][0], az = rd.main[i - 1][1], bx = rd.main[i][0], bz = rd.main[i][1], l = Math.sqrt((bx - ax) * (bx - ax) + (bz - az) * (bz - az)) || 1, n = Math.ceil(l);
    for (let k = 0; k <= n; k++) { const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n, cx = Math.floor((x + 200) / 2), cz = Math.floor((z + 200) / 2); for (let dz = -1; dz <= 0; dz++) for (let dx = -1; dx <= 0; dx++) { const px = cx + dx, pz = cz + dz; if (px >= 0 && pz >= 0 && px < NC && pz < NC) road[pz * NC + px] = 1; } } }
  const mixc = (a, b, t) => { const m = s => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t); return (m(16) << 16) | (m(8) << 8) | m(0); };
  const dim = (c, k) => ((Math.min(255, Math.round(((c >> 16) & 255) * k)) << 16) | (Math.min(255, Math.round(((c >> 8) & 255) * k)) << 8) | Math.min(255, Math.round((c & 255) * k)));
  const ROOM_TINT = [0xd9a86a, 0xc9b27a, 0xb98a6a, 0xd8c08a, 0xa8a07a, 0xc99a80, 0xbfae92];
  const colour = (cx, cz) => {
    const c = cz * NC + cx, f = Fc[c], h = Hc[c], j = hash2(cx * 31 + 5, cz * 17 + 9);
    if (Wl[c]) return look.rim[1];
    if (f & 4096) return look.rim[1];                                                           // solid blocks: pale stone
    if (f & 8) return dim(look.road, 0.92 + 0.1 * j);                                           // ramps and stairs
    if (f & 256) return mixc(look.sand[(j * 3) | 0], 0xffffff, 0.22);                           // the arena floor
    let col = map.sample ? look.sand[1] : look.sand[(j * 2.99) | 0]; if (h > 0.4) col = mixc(col, look.rim[1], Math.min(0.7, h / 9));
    if (f & 2048 || h < -0.3) col = dim(col, 0.72);
    if (map.roomOf) { const r = map.roomOf[cz * NC + cx], TT = map.roomTint || ROOM_TINT; if (r !== 255) col = mixc(col, TT[r % TT.length], map.roomTintK || 0.16); }           // each room has its own small shift inside the stage palette
    return map.sample ? col : dim(col, 0.97 + 0.06 * hash2(cx * 5 + 1, cz * 3 + 7));
  };
  const corner = (cx, cz, a, b) => {                                                           // the height of corner (a, b) of cell (cx, cz): the average of the cells round it that are within 0.5 m of this one
    const c = cz * NC + cx, h = Hc[c]; if (Wl[c] || map.sample) return h; let s = 0, n = 0;
    for (let dz = b - 1; dz <= b; dz++) for (let dx = a - 1; dx <= a; dx++) { const x = cx + dx, z = cz + dz; if (x < 0 || z < 0 || x >= NC || z >= NC) continue; const q = z * NC + x; if (Wl[q] || Math.abs(Hc[q] - h) > 0.5) continue; s += Hc[q]; n++; }
    return n ? s / n : h;
  };
  // ground tones blend into their neighbours on the same tier (a 3 x 3 weighted average of the cell colours, ramps, solids and the arena kept crisp), and the road is a soft strip: full colour within 1.2 m of the route, fading to nothing at 2.6 m
  const raw = new Int32Array(NC * NC), fin = new Int32Array(NC * NC), rw = new Float32Array(NC * NC).fill(0);
  for (let cz = 0; cz < NC; cz++) for (let cx = 0; cx < NC; cx++) raw[cz * NC + cx] = colour(cx, cz);
  { const segs = rd.main, dseg = (x, z) => { let best = 1e9; for (let i = 1; i < segs.length; i++) { const ax = segs[i - 1][0], az = segs[i - 1][1], bx = segs[i][0], bz = segs[i][1], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1, u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)), ex = ax + dx * u - x, ez = az + dz * u - z, d2 = ex * ex + ez * ez; if (d2 < best) best = d2; } return Math.sqrt(best); };
    for (let cz = 0; cz < NC && !map.sample; cz++) for (let cx = 0; cx < NC; cx++) { const c = cz * NC + cx; if (Wl[c] || (Fc[c] & (4096 | 8 | 256))) continue; const x = cx * 2 - 200 + 1, z = cz * 2 - 200 + 1; if (Math.abs(x - rd.main[0][0]) > 400) continue; const d = dseg(x, z); rw[c] = Math.max(0, Math.min(1, (2.6 - d) / 1.4)); } }
  const chan = (v, s) => (v >> s) & 255;
  for (let cz = 0; cz < NC; cz++) for (let cx = 0; cx < NC; cx++) {
    const c = cz * NC + cx; let col = raw[c];
    if (!Wl[c] && !(Fc[c] & (4096 | 8 | 256))) { let r = chan(col, 16) * 4, g = chan(col, 8) * 4, b = chan(col, 0) * 4, w = 4;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { const x = cx + dx, z = cz + dz; if (x < 0 || z < 0 || x >= NC || z >= NC) continue; const q = z * NC + x; if (Wl[q] || (Fc[q] & (4096 | 8 | 256)) || Math.abs(Hc[q] - Hc[c]) > 0.5) continue; const wt = dx && dz ? 1 : 2; r += chan(raw[q], 16) * wt; g += chan(raw[q], 8) * wt; b += chan(raw[q], 0) * wt; w += wt; }
      col = (Math.round(r / w) << 16) | (Math.round(g / w) << 8) | Math.round(b / w);
      if (rw[c] > 0) col = mixc(col, dim(look.road, 0.92 + 0.08 * hash2(cx * 3 + 2, cz * 5 + 4)), rw[c]); }
    fin[c] = col;
  }  const B = new Builder(), F = new Builder(), group = new T.Group(); F.seed = 777;
  for (let cz = 0; cz < NC; cz++) for (let cx = 0; cx < NC; cx++) {
    const c = cz * NC + cx; if (Wl[c] && !near[c]) continue;
    const x0 = cx * 2 - 200, z0 = cz * 2 - 200, x1 = x0 + 2, z1 = z0 + 2, col = fin[c];
    const h00 = corner(cx, cz, 0, 0), h10 = corner(cx, cz, 1, 0), h11 = corner(cx, cz, 1, 1), h01 = corner(cx, cz, 0, 1);
    B.quad([x0, h00, z0], [x1, h10, z0], [x1, h11, z1], [x0, h01, z1], [0, 1, 0], col);
    // the faces towards the +x and +z neighbours (each edge once): a vertical strip wherever the two tops differ
    for (let d = 0; d < 2; d++) {
      const nx = cx + (d === 0 ? 1 : 0), nz = cz + (d === 1 ? 1 : 0); if (nx >= NC || nz >= NC) continue; const n = nz * NC + nx; if (Wl[n] && !near[n]) continue;
      const cA = d === 0 ? h10 : h01, cB = h11, nA = d === 0 ? corner(nx, nz, 0, 0) : corner(nx, nz, 0, 0), nB = d === 0 ? corner(nx, nz, 0, 1) : corner(nx, nz, 1, 0);
      const ca = d === 0 ? h10 : h01, cb = h11, na = d === 0 ? corner(nx, nz, 0, 0) : corner(nx, nz, 0, 0), nb = d === 0 ? corner(nx, nz, 0, 1) : corner(nx, nz, 1, 0);
      void cA; void cB; void nA; void nB;
      if (Math.abs(ca - na) < 0.02 && Math.abs(cb - nb) < 0.02) continue;
      const P0 = d === 0 ? [x1, z0] : [x0, z1], P1 = [x1, z1], hiC = (ca + cb) > (na + nb), hiCell = hiC ? c : n, out = hiC ? (d === 0 ? [1, 0, 0] : [0, 0, 1]) : (d === 0 ? [-1, 0, 0] : [0, 0, -1]), ym = (ca + cb + na + nb) / 4;
      const base = Wl[hiCell] ? look.rim[0] : fin[hiC ? c : n], loA = hiC ? na : ca, loB = hiC ? nb : cb, hiA = hiC ? ca : na, hiB = hiC ? cb : nb, hgt = (hiA + hiB - loA - loB) / 2;
      // rock strata: one flat tone per band, the bands horizontal and continuous along the whole wall (the tone comes from the band's height above the world floor, never from the cell), a pale lip on the top band, a darker base strip, and a slight batter:
      // the foot of the face sits 0.5 m out from the top edge, so the wall leans back like a built wall instead of standing on a cell edge
      const lo0 = Math.min(loA, loB), nb2 = Math.max(1, Math.min(16, Math.round(hgt / 1.4))), tones = [0.64, 0.78, 0.9], BAT = Math.min(0.5, hgt * 0.12);
      for (let q = 0; q < nb2; q++) {
        const t0 = q / nb2, t1 = (q + 1) / nb2, lerp = (a, b, t) => a + (b - a) * t, top = q === nb2 - 1, band = Math.round((lo0 + hgt * t0) / 1.4);
        const wc = top && nb2 > 1 ? mixc(dim(base, 0.95), 0xffffff, 0.18) : q === 0 && nb2 > 2 ? dim(base, 0.5) : dim(base, tones[((band % 3) + 3) % 3]);
        const o0 = BAT * (1 - t0), o1 = BAT * (1 - t1);
        B.quad([P0[0] + out[0] * o0, lerp(loA, hiA, t0), P0[1] + out[2] * o0], [P1[0] + out[0] * o0, lerp(loB, hiB, t0), P1[1] + out[2] * o0], [P1[0] + out[0] * o1, lerp(loB, hiB, t1), P1[1] + out[2] * o1], [P0[0] + out[0] * o1, lerp(loA, hiA, t1), P0[1] + out[2] * o1], out, wc);
      }      if (!map.sample && hgt > 5 && hash2(cx * 7 + d, cz * 11 + 3) < 0.17) {                                 // a buttress every 8 to 16 m: a faceted pier up the face, 1.8 m wide and 1.2 m proud, 80% as tall as the face, with a pale cap
        const bw = 0.9, mx = (P0[0] + P1[0]) / 2 + out[0] * 0.6, mz = (P0[1] + P1[1]) / 2 + out[2] * 0.6, y0b = Math.min(loA, loB) - 0.2, y1b = Math.min(loA, loB) + hgt * 0.8, along = out[0] ? [0, 1] : [1, 0], bc = dim(base, 0.78);
        addBox(B, { x0: mx - (along[0] ? bw : 0.6), x1: mx + (along[0] ? bw : 0.6), z0: mz - (along[1] ? bw : 0.6), z1: mz + (along[1] ? bw : 0.6), y0: y0b, h: y1b, c: bc });
        addBox(B, { x0: mx - (along[0] ? bw + 0.1 : 0.7), x1: mx + (along[0] ? bw + 0.1 : 0.7), z0: mz - (along[1] ? bw + 0.1 : 0.7), z1: mz + (along[1] ? bw + 0.1 : 0.7), y0: y1b, h: y1b + 0.4, c: mixc(dim(base, 0.95), 0xffffff, 0.2) });
      }
      if (!map.sample && hgt > 4 && hash2(cx * 3 + 1, cz * 5 + d) < 0.25) { const r = 0.7 + 0.8 * hash2(cx, cz), bx = (P0[0] + P1[0]) / 2 + out[0] * (r * 0.6), bz = (P0[1] + P1[1]) / 2 + out[2] * (r * 0.6); addBox(B, { x0: bx - r / 2, x1: bx + r / 2, z0: bz - r / 2, z1: bz + r / 2, y0: (loA + loB) / 2 - 0.2, h: (loA + loB) / 2 + r * 0.7, rot: hash2(cx + 9, cz) * 90, c: dim(base, 0.8) }); }
    }
  }
  addKits(B, map, look); if (map.props) addSampleProps(B, map, look, { addBox, addCyl, addRing, mixc });
  // far backdrop: a ring of mesas behind the rim (fogged), a wide skirt under everything, and the colossal buried card on the far side of the map from the start (view only)
  /* the ring of mesas outside the rim is gone: they read as errors beside a designed map */
  F.quad([-345, -0.2, -345], [345, -0.2, -345], [345, -0.2, 345], [-345, -0.2, 345], [0, 1, 0], look.skirt);
  if (!map.sample) { const sa = Math.atan2(map.gate.z - map.spawn.z, map.gate.x - map.spawn.x) + 2.6, mx = 250 * Math.cos(sa), mz = 250 * Math.sin(sa), yaw = sa / DEG + 90;
    addTilt(F, mx, -6, mz, 24, 3, 64, yaw, 20, look.landmark[0]); addTilt(F, mx, -6, mz, 20, 3.5, 60, yaw, 20, look.landmark[1], 2); }
  const fadeU = { cam: { value: new T.Vector3() }, pl: { value: new T.Vector3() } }; group.userData.fade = fadeU;
  group.add(B.mesh(false, fadeU), F.mesh(true, fadeU)); group.userData.tris = B.pos.length / 9 | 0;
  return group;
}
// ---- the generator's kit pieces and hero landmarks, drawn from its data in the Carved Cards look: flat-faceted stone from the stage's own colours, a dark accent for gaps and niches, no textures. Each piece is a few boxes; the same
// table serves every stage. A kit the table does not know is drawn as a plain block so nothing is ever missing.
const KIT = {
  stone_card_flat: [[0, 0, 3, 0.25, 4, 0]], stone_card_stand: [[0, 0, 1.6, 2.6, 0.35, 0]], stone_card_lean: [[0, 0, 1.6, 2.4, 0.3, 0, 12]],
  pillar_short: [[0, 0, 1.2, 3.2, 1.2, 0], [0, 0, 1.7, 0.3, 1.7, 3.2]], pillar_tall: [[0, 0, 1.4, 6.5, 1.4, 0], [0, 0, 1.9, 0.35, 1.9, 6.5]], obelisk: [[0, 0, 1.3, 3, 1.3, 0], [0, 0, 0.8, 2.4, 0.8, 3]],
  pocket_platform: [[0, 0, 5, 0.5, 5, 0]], stair_step: [[0, 0, 2.2, 0.4, 1.2, 0]], circle_dais: [[0, 0, 5.5, 0.5, 5.5, 0, 0, 'c']], roof_slab: [[0, 0, 6, 0.5, 6, 0]], awning: [[0, 0, 4, 0.2, 3, 2.6, 0, 'a'], [-1.8, -1.3, 0.25, 2.6, 0.25, 0], [1.8, -1.3, 0.25, 2.6, 0.25, 0], [-1.8, 1.3, 0.25, 2.6, 0.25, 0], [1.8, 1.3, 0.25, 2.6, 0.25, 0]],
  crate: [[0, 0, 1, 1, 1, 0]], sealed_arch_pillar: [[0, 0, 1.6, 8, 1.6, 0], [0, 0, 2.1, 0.4, 2.1, 8]], bridge_span: [[0, 0, 8, 0.4, 3, 0]], slide_lane: [[0, 0, 2.4, 0.15, 8, 0, 0, 'd']], ramp_4m: [],
  colossal_card: [[0, 0, 12, 22, 2, 0, 14]], market_awnings: [[-6, 0, 4.5, 0.2, 3.5, 3.2, 0, 'a'], [0, 0, 4.5, 0.2, 3.5, 3.2, 0, 'b'], [6, 0, 4.5, 0.2, 3.5, 3.2, 0, 'a'], [-8, 0, 0.3, 3.2, 0.3, 0], [-3, 0, 0.3, 3.2, 0.3, 0], [3, 0, 0.3, 3.2, 0.3, 0], [8, 0, 0.3, 3.2, 0.3, 0]],
  kings_stair_facade: [[-7, 0, 1.6, 9, 1.6, 0], [0, 0, 1.6, 9, 1.6, 0], [7, 0, 1.6, 9, 1.6, 0], [-3.5, 0, 6, 1.4, 1.6, 7.6], [3.5, 0, 6, 1.4, 1.6, 7.6], [0, 0, 16, 0.5, 2, 9]],
  hall_of_cards_facade: [[-7.5, 0, 3, 9, 0.7, 0], [-2.5, 0, 3, 11, 0.7, 0], [2.5, 0, 3, 11, 0.7, 0], [7.5, 0, 3, 9, 0.7, 0]],
  seventh_door_frame: [[-4, 0, 2, 9, 2, 0], [4, 0, 2, 9, 2, 0], [0, 0, 10, 2, 2, 8], [0, 0, 6, 6, 0.6, 0, 0, 'd']],
  sarcophagus_colonnade: [[-10, 0, 1.3, 6, 1.3, 0], [-6, 0, 1.3, 6, 1.3, 0], [-2, 0, 1.3, 6, 1.3, 0], [2, 0, 1.3, 6, 1.3, 0], [6, 0, 1.3, 6, 1.3, 0], [10, 0, 1.3, 6, 1.3, 0], [0, 0, 22, 0.5, 1.8, 6]],
  ossuary_arch: [[-4, 0, 2, 8, 2, 0], [4, 0, 2, 8, 2, 0], [0, 0, 10, 1.6, 2, 8], [0, 0, 6, 0.4, 0.4, 7.6, 0, 'd']],
  niche_wall_shrine: [[0, 0, 12, 5, 1.6, 0], [-3.5, -0.9, 2, 2.4, 0.3, 1, 0, 'd'], [0, -0.9, 2, 2.4, 0.3, 1, 0, 'd'], [3.5, -0.9, 2, 2.4, 0.3, 1, 0, 'd']],
  duel_table_rim: [[-8, 0, 3, 1.2, 8, 0], [8, 0, 3, 1.2, 8, 0], [0, -8, 8, 1.2, 3, 0], [0, 8, 8, 1.2, 3, 0]],
  card_shoal_spire: [[0, 0, 4, 2, 2.4, 0, 0], [0, 0, 3, 2, 1.8, 2, 20], [0, 0, 2, 2, 1.2, 4, 40]],
  throne_stair_steps: [[0, 6, 12, 0.7, 3, 0], [0, 3, 10, 1.4, 3, 0], [0, 0, 8, 2.1, 3, 0], [0, -3, 6, 2.8, 3, 0], [0, -6, 4, 3.5, 3, 0]],
  fallen_king_statue: [[0, 0, 9, 2.4, 2.6, 0], [5.5, 0, 2.8, 2.8, 2.8, 0], [-2, 0, 1.2, 1.2, 5, 2.4]],
  fossil_spine_ribs: [[-6, 0, 0.8, 9, 0.8, 0, 8], [-3, 0, 0.8, 11, 0.8, 0, 4], [0, 0, 0.8, 12, 0.8, 0, 0], [3, 0, 0.8, 11, 0.8, 0, -4], [6, 0, 0.8, 9, 0.8, 0, -8]],
  chain_winch_tower: [[0, 0, 3, 12, 3, 0], [3, 0, 7, 0.6, 0.6, 11, 0, 'd']], treasury_stack: [[0, 0, 4.5, 4, 4.5, 0], [0.4, 0.4, 3.2, 3, 3.2, 4], [-0.2, 0, 2, 2, 2, 7]], mesa_block: [[0, 0, 4, 1.2, 4, 0]]
};
function addKits(B, map, look) {
  const light = look.landmark[0], stone = look.rim[1], dark = look.landmark[1], acc = [0x3e7f80, 0xb4643f];
  const tone = (kind, i) => kind === 'd' ? dark : kind === 'a' ? acc[i & 1] : kind === 'b' ? acc[(i + 1) & 1] : (i & 1) ? stone : light;
  let n = 0;
  for (const k of map.kits || []) {
    const def = KIT[k.kit] || [[0, 0, 2, 2.4, 2, 0]], yaw = k.rot * 90 * DEG, c = Math.cos(yaw), s = Math.sin(yaw), big = k.kit.length > 14 && !/_(short|tall|flat|stand|lean|step|slab|block|platform)$/.test(k.kit);
    def.forEach((b, bi) => {
      const [dx, dz, w, h, d, y0, tilt, kind] = b, cx = k.x + dx * c - dz * s, cz = k.z + dx * s + dz * c, col = tone(kind, (n + bi) | 0);
      if (kind === 'c') addCyl(B, { x: cx, z: cz, r: w / 2, h: k.y + h, y0: k.y + y0, c: col });
      else if (tilt) addTilt(B, cx, k.y + y0, cz, w, d, h, (k.rot * 90) + 0, tilt, col);
      else addBox(B, { x0: cx - w / 2, x1: cx + w / 2, z0: cz - d / 2, z1: cz + d / 2, y0: k.y + y0, h: k.y + y0 + h, rot: k.rot * 90, c: col });
    });
    n++; void big;
  }
}export function buildMapMesh(map, look) {
  look = look || STAGE_LOOK[0];
  if (map.open) return buildOpen(map, look);
  if (map.heights) return buildV2(map, look); const SAND = look.sand, pc = p => (look.ramp ? rampColour(look.ramp, p.c0 === undefined ? p.c : p.c0) : p.c), prims = look.ramp ? map.prims.map(p => Object.assign({}, p, { c: pc(p) })) : map.prims;
  const B = new Builder(), F = new Builder(), G = new Builder(true), group = new T.Group();
  F.seed = 777;
  // the ground: 8 m cells coloured by two octaves of noise (periods 60 m and 18 m) across three sand tones
  const R = 216, cell = 8;
  for (let x = -R; x < R; x += cell) for (let z = -R; z < R; z += cell) {
    const nz = vnoise(x / 60 + 11, z / 60 + 5) * 0.65 + vnoise(x / 18 + 3, z / 18 + 9) * 0.35, col = 0xffffff;
    G.quad([x, 0, z], [x + cell, 0, z], [x + cell, 0, z + cell], [x, 0, z + cell], [0, 1, 0], col);
  }
  // the worn dirt road and its 3 m trails: top-face strips just above the ground, 15 to 25 percent darker than the sand, no kerbs
  { const rd = roadPath(map), strip = (ax, az, bx, bz, hw) => { const dx = bx - ax, dz = bz - az, l = Math.sqrt(dx * dx + dz * dz) || 1, px = -dz / l * hw, pz = dx / l * hw; B.quad([ax - px, 0.05, az - pz], [ax + px, 0.05, az + pz], [bx + px, 0.05, bz + pz], [bx - px, 0.05, bz - pz], [0, 1, 0], look.road); };
    for (let i = 1; i < rd.main.length; i++) strip(rd.main[i - 1][0], rd.main[i - 1][1], rd.main[i][0], rd.main[i][1], rd.width / 2); for (const t of rd.trails) strip(t[0][0], t[0][1], t[1][0], t[1][1], rd.trailWidth / 2); }
  // two summoning pools: an ink-blue disc, a bone rim 1.5 m wide, a ring of glyph tiles; flat and walkable, no effect
  for (const p of poolSpots(map)) { addLip(B, p, look);
    for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283, x = p.x + Math.cos(a) * (p.r + 2.2), z = p.z + Math.sin(a) * (p.r + 2.2); addBox(B, { x0: x - 0.5, x1: x + 0.5, z0: z - 0.5, z1: z + 0.5, y0: p.y || 0, h: (p.y || 0) + 0.09, rot: a / DEG, c: 0x4a4250 }); } }
  prims.forEach(p => { const T2 = p.landmark ? F : B; if (p.t === 'tilt') addTilt(B, p.x, 0, p.z, p.w, p.th, p.hgt, p.yaw, p.tilt, p.c); else if (p.t === 'box') addBox(T2, p); else if (p.t === 'ramp') addRamp(T2, p); else if (p.t === 'ring') addRing(T2, p); else addCyl(T2, p); });
  // the rim: 56 stacked buttes (a base, an inset mid band, a cap on about a third), 16 to 45 m tall, in two strata colours; 8 seeded notches only 8 to 10 m high (view only; the invisible wall stays)
  const n = 56, w = MAP.boundaryR + 6, hs = [];
  for (let i = 0; i < n; i++) {
    const notch = i % 7 === 3; let hb = 10 + F.rnd() * 4, hm = 6 + F.rnd() * 12, hc = F.rnd() < 0.34 ? 8 + F.rnd() * 5 : 0;
    if (notch) { hb = 8 + F.rnd() * 2; hm = 0; hc = 0; }
    else { const t = hb + hm + hc, p1 = hs[i - 1], p2 = hs[i - 2]; if (p1 !== undefined && p2 !== undefined && Math.abs(t - p1) < 2 && Math.abs(p1 - p2) < 2) hm += 4; }
    hs.push(hb + hm + hc);
    const a = i / n * 360, cx = w * Math.cos(a * DEG), cz = w * Math.sin(a * DEG), len = 2 * Math.PI * w / n * 0.56, ry = a + 90 + (F.rnd() - 0.5) * 16;
    addBox(F, { x0: cx - len, x1: cx + len, z0: cz - 6, z1: cz + 6, h: hb, rot: ry, c: look.rim[0] });
    if (hm > 0) addBox(F, { x0: cx - len + 3, x1: cx + len - 3, z0: cz - 3.5, z1: cz + 3.5, y0: hb, h: hb + hm, rot: ry, c: look.rim[1] });
    if (hc > 0) addBox(F, { x0: cx - len + 7, x1: cx + len - 7, z0: cz - 2, z1: cz + 2, y0: hb + hm, h: hb + hm + hc, rot: ry, c: look.rim[2] });
  }
  // a backdrop ring of 12 mesas far behind the rim (fogged), and a wide skirt of ground under them
  /* the ring of mesas outside the rim is gone: they read as errors beside a designed map */
  F.quad([-345, -0.2, -345], [345, -0.2, -345], [345, -0.2, 345], [-345, -0.2, 345], [0, 1, 0], look.skirt);
  // the mega landmark: a colossal buried card, half sunk and tilted, 64 m tall, on the far side of the map from the start (view only)
  if (!map.sample) { const sa = Math.atan2(map.gate.z - map.spawn.z, map.gate.x - map.spawn.x) + 2.6, mx = 250 * Math.cos(sa), mz = 250 * Math.sin(sa), yaw = sa / DEG + 90;
    addTilt(F, mx, -6, mz, 24, 3, 64, yaw, 20, look.landmark[0]); addTilt(F, mx, -6, mz, 20, 3.5, 60, yaw, 20, look.landmark[1], 2); }
  const fadeU = { cam: { value: new T.Vector3() }, pl: { value: new T.Vector3() } }; group.userData.fade = fadeU;
  group.add(B.mesh(false, fadeU), F.mesh(true, fadeU), G.mesh(false, undefined, SAND));
  return group;
}






