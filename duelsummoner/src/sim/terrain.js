// Collision heightfield: the map primitives rasterised at 1 m. heightAt(x,z) is the standing height there.
import { MAP, PRIMS } from '../data/map.js';

import { rasterizeInto, primHeight, WALL } from './raster.js';
import { groundAt } from '../gen/open/terrain.js';
export { primHeight, WALL };

// the grid is 1 m cells; the old maps are 400 x 400, the open desert 840 x 840 (MAP.half follows the loaded map, so the fog, the flow field and the minimap follow it too)
let HALF = 200, N = 400, grid, SLX, SLZ, PB, LO, HI, SL;
function alloc(h) { HALF = h; N = h * 2; MAP.half = h; grid = new Float32Array(N * N); SLX = new Float32Array(N * N); SLZ = new Float32Array(N * N); PB = new Float32Array(N * N); LO = new Float32Array(N * N); HI = new Float32Array(N * N); SL = { x: SLX, z: SLZ, pb: PB, lo: LO, hi: HI }; }
alloc(MAP.half);
let currentKey = '', farGround = null, SKY = null;
// The big streamed world: the heights live in a ring of 64 m chunks (16 x 16 of them, 1 m cells) filled from the generator on demand. A chunk that is not there is built the moment something asks for it, so every answer is the same whatever was loaded before.
let ST = null, ring = null, rmask = null, tagX = null, tagZ = null, verOf = null, loadCount = 0; const RN = 1024, RM = 1023, tmpC = new Float32Array(64 * 64), tmpM = new Int32Array(64 * 64);
function stLoad(ci, cj) {
  const s = ((cj & 15) << 4) | (ci & 15); if (rmask) tmpM.fill(0); ST.fillSim(ci * 64, cj * 64, 64, tmpC, rmask ? tmpM : undefined);
  for (let j = 0; j < 64; j++) { const b = ((cj * 64 + j) & RM) * RN; for (let i = 0; i < 64; i++) { ring[b + ((ci * 64 + i) & RM)] = tmpC[j * 64 + i]; if (rmask) rmask[b + ((ci * 64 + i) & RM)] = tmpM[j * 64 + i]; } }
  tagX[s] = ci; tagZ[s] = cj; verOf[s] = ++loadCount;
}
// A spot parked far off the world (the gate and its arena wait at 1e7 until the door rises, gen/world/map.js) is read from a small side store, never the ring:
// its chunk shares a ring slot with one near the rider, so reading it through the ring threw that chunk out and the next tick built it again (two 64 m fills a tick
// for a whole gate fight). The heights are the same either way: a chunk is built from the generator alone.
const PARKED = 4096, FAR_N = 8; let far = new Map();       // up to 8 parked chunks (a parked arena's five seal spots straddle up to four), the oldest dropped first
function farAt(ci, cj, i, j, x, z) {
  const key = ci * 1048576 + cj; let F = far.get(key);
  if (!F) { F = { c: new Float32Array(64 * 64), m: rmask ? new Int32Array(64 * 64) : null }; ST.fillSim(ci * 64, cj * 64, 64, F.c, F.m || undefined); if (far.size >= FAR_N) far.delete(far.keys().next().value); far.set(key, F); }
  const k = (j - cj * 64) * 64 + (i - ci * 64); if (F.m && F.m[k]) { const e = ST.exactAt(F.m[k], x, z); if (e === e) return e; } return F.c[k];
}
export const isStreamed = () => !!ST;
export const chunkLoaded = (ci, cj) => { const s = ((cj & 15) << 4) | (ci & 15); return tagX[s] === ci && tagZ[s] === cj; };
export function ensureChunk(ci, cj) { if (!chunkLoaded(ci, cj)) stLoad(ci, cj); return verOf[((cj & 15) << 4) | (ci & 15)]; }       // the load number of this chunk (it changes when the chunk is rebuilt)
// load the chunks nearest (x, z) that are missing, nearest first, at most max of them; returns how many were loaded
export function streamTo(x, z, max, rad) {
  if (!ST) return 0; const cx = Math.floor(x / 64), cz = Math.floor(z / 64), R = rad || 6; let n = 0;
  for (let r = 0; r <= R && n < max; r++) for (let dz = -r; dz <= r && n < max; dz++) for (let dx = -r; dx <= r && n < max; dx++) { if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue; if (!chunkLoaded(cx + dx, cz + dz)) { stLoad(cx + dx, cz + dz); n++; } }
  return n;
}

// Loads a map's primitives into the collision grid. The live terrain is one global: the sim checks mapKey() each tick and reloads if needed.
export function loadMap(map) {
  SKY = null;
  far = new Map();
  if (map.big) { ST = map; ring = new Float32Array(RN * RN); rmask = map.exactAt ? new Int32Array(RN * RN) : null; tagX = new Int32Array(256).fill(0x7fffffff); tagZ = new Int32Array(256).fill(0x7fffffff); verOf = new Int32Array(256); loadCount = 0; MAP.half = map.half || 420; farGround = null; currentKey = map.key; return; }
  ST = null; rmask = null;
  const want = map.half || 200; if (want !== HALF) alloc(want);
  farGround = map.open ? (x, z) => groundAt(map, x, z) : null;       // the open desert carries on past its boundary line: the camera (view only) reads the sand drawn there, the sim still sees wall
  if (map.heights) { grid.set(map.heights); SLX.fill(0); SLZ.fill(0); PB.fill(0); LO.fill(0); HI.fill(0); currentKey = map.key; return; }       // a designed (v2) map is already a heightfield: 1 m cells, no ramp slopes inside a cell
  rasterizeInto(grid, N, HALF, map.prims, MAP.boundaryR, SL); currentKey = map.key;
}
export const mapKey = () => currentKey;
// view only: the ground under the camera. Past the boundary line of an open map the sim has wall, but the camera must not rise over it: it reads the sand that is drawn there.
export function camGround(x, z) {
  if (SKY) return SKY(x, z, true);
  const h = heightAt(x, z); return h >= 50 && farGround ? farGround(x, z) : h; }
loadMap({ key: 'classic', prims: PRIMS });

// the sky arena (sim/sky.js): while it is set, it is the only ground; the land below is never reached. Setting or clearing it marks every streamed chunk stale, so the flow field re-reads its tiles
export function setSky(fn) { SKY = fn || null; far = new Map(); if (tagX) { tagX.fill(0x7fffffff); tagZ.fill(0x7fffffff); } }
export const skyOn = () => !!SKY;
export function heightAt(x, z) {
  if (SKY) return SKY(x, z);
  if (ST) { const i = Math.floor(x), j = Math.floor(z), ci = i >> 6, cj = j >> 6, s = ((cj & 15) << 4) | (ci & 15); if (ci > PARKED || ci < -PARKED || cj > PARKED || cj < -PARKED) return farAt(ci, cj, i, j, x, z); if (tagX[s] !== ci || tagZ[s] !== cj) stLoad(ci, cj); const k = (j & RM) * RN + (i & RM); if (rmask && rmask[k]) { const e = ST.exactAt(rmask[k], x, z); if (e === e) return e; } return ring[k]; }       // a skate place's smooth ground (a pool wall, a quarter, a bank) at the exact point, so the card rides the wall the view draws
  const i = Math.floor(x + HALF), j = Math.floor(z + HALF);
  if (i < 0 || j < 0 || i >= N || j >= N) return WALL;
  const k = j * N + i, h = grid[k], sx = SLX[k], sz = SLZ[k];
  if (sx === 0 && sz === 0) return h;
  const v = PB[k] + sx * (x - (i - HALF + 0.5)) + sz * (z - (j - HALF + 0.5));       // a ramp cell is the ramp's own sloped surface, clamped to the ramp's heights
  return v < LO[k] ? LO[k] : v > HI[k] ? HI[k] : v;
}
// How fast the ground rises in the direction (ax, az) at a point: 0 on the flat, the ramp's slope on a ramp. A wide body leading up a ramp has its front edge this much higher than its centre.
function riseAlong(x, z, ax, az) {
  if (ST) return 0;
  const i = Math.floor(x + HALF), j = Math.floor(z + HALF); if (i < 0 || j < 0 || i >= N || j >= N) return 0;
  const k = j * N + i, r = SLX[k] * ax + SLZ[k] * az; return r > 0 ? r : 0;
}
// Coarse cells for enemy pathing: height at the centre of each cell.
export function buildCells(size) {
  if (ST) return { n: 512, size, ring: true, h: new Float32Array(512 * 512).fill(WALL) };       // the streamed world: 2 m cells in a ring of 1024 m, filled tile by tile by the flow field
  const n = Math.floor(N / size), h = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {                // a cell is as tall as its tallest 1 m sample
    const x = i * size - HALF, z = j * size - HALF; let m = 0;
    for (let a = 0.5; a < size; a += 1) for (let b = 0.5; b < size; b += 1) m = Math.max(m, heightAt(x + a, z + b));
    h[j * n + i] = m;
  }
  return { n, size, h };
}

// Move a body horizontally. Each axis is tested separately so walls are slid along, in sub-steps of at most 0.5 m so a fast move (a dash) cannot skip a thin wall.
// A point is walkable if its surface is at most stepUp above the body's feet, plus the rise a ramp makes over the body's own radius: the front edge of a wide body on a slope is
// higher than its centre by radius x slope, and without that allowance a body of radius 1.2 m or more could not climb a 1:2 ramp at all. The limit is measured from o.y at the start.
const SUB = 0.5;
export function moveXZ(o, dx, dz, radius, stepUp) {
  let blocked = 0; const len = Math.sqrt(dx * dx + dz * dz), n = len > SUB ? Math.ceil(len / SUB) : 1, sx = dx / n, sz = dz / n; let stopX = dx === 0, stopZ = dz === 0;
  const y0 = o.y;
  for (let k = 0; k < n; k++) {
    if (!stopX) {
      const nx = o.x + sx, dir = sx > 0 ? 1 : -1, probe = nx + dir * radius, ph = heightAt(probe, o.z);
      if (ph <= y0 + stepUp || ph <= y0 + stepUp + radius * Math.max(riseAlong(o.x, o.z, dir, 0), riseAlong(probe, o.z, dir, 0))) o.x = nx; else { blocked |= 1; stopX = true; }
    }
    if (!stopZ) {
      const nz = o.z + sz, dir = sz > 0 ? 1 : -1, probe = nz + dir * radius, ph = heightAt(o.x, probe);
      if (ph <= y0 + stepUp || ph <= y0 + stepUp + radius * Math.max(riseAlong(o.x, o.z, 0, dir), riseAlong(o.x, probe, 0, dir))) o.z = nz; else { blocked |= 2; stopZ = true; }
    }
  }
  return blocked;
}


