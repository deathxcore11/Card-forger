// The open desert drawn as it is: 840 m of heightfield (the playable ground about 720 m across, ringed by steep mountains) cut into 84 m chunks. Each chunk has a coarse ground mesh (6 m cells) that is always there within 520 m
// and a fine one (2 m cells, true heights) built the first time the camera comes within 120 m (and freed again beyond 380 m), plus its own mesh of dressing (cacti, dead trees, beams, pots, blocks) shown within 340 m. Cracks between fine and coarse chunks
// are hidden by a 3 m skirt round every chunk. One material is shared by all of them. Flat-shaded facets.
// Ground look: pale cream sand on the sun side of every dune, orange on the lee side; fine ripple streaks along the wind (a tiling streak map, view only); steep faces (mountains, blocks) are banded sandstone, lit and shaded.
import { Builder } from './mapMesh.js';
import { vnoise, groundAt, duneH, blockProf, viewH } from '../gen/open/terrain.js';
import { addDressing, themeCol, GONE, SMASH, goneKey } from './openDressing.js';
import { blocksOn } from './models.js';
import { Q as WQ, LC as WLC, EDGE as WEDGE } from '../gen/world/world.js';
import { groundPattern } from './groundfx.js';
import { detailLevel } from './grass.js';
import { placeExact, lastEval, MODE_VIEW } from '../gen/world/places.js';
import { placePaint, buildPlaceMesh, setPlaceSand, setPlaceGone } from './placeView.js';
import { buildLiquidMesh } from './liquidView.js';
const T = window.THREE;
const mixc = (a, b, t) => { const m = s => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t); return (m(16) << 16) | (m(8) << 8) | m(0); };
const dim = (c, k) => ((Math.min(255, Math.round(((c >> 16) & 255) * k)) << 16) | (Math.min(255, Math.round(((c >> 8) & 255) * k)) << 8) | Math.min(255, Math.round((c & 255) * k)));
let LIT = 0xf0d49a, LEE = 0xd0832f, TINT_A = 0xe9bd6c, TINT_B = 0xedc67c, GTINT = 0, GTINT_K = 0, SANDY = true;       // sunlit slopes warm cream (never near white, even close to the camera), flat sand warm yellow, lee slopes orange
let ROCK = 0xd49a60, ROCK_LIT = 0xf0c394, ROCK_SH = 0xa56a3e;
// the map theme (src/data/themes.js) sets the ground colours before the chunks are built; a time of day can tint them
let OWN_G = false;       // a map other than the desert colours its block ground from its own theme
const ownBlock = (x, z) => { const n = vnoise(91, x / 70, z / 70), m = vnoise(47, x / 23, z / 23) * 0.25 + n * 0.75, top = Math.max((LIT >> 16) & 255, (LIT >> 8) & 255, LIT & 255); return dim(mixc(TINT_A, m > 0.5 ? LIT : LEE, Math.min(1, Math.abs(m - 0.5) * 1.6)), Math.min(0.86, 168 / top)); };       // three ground tones in soft patches, held under the light's white point so a pale ground (snow, bright grass) keeps its shading
export function setGroundTheme(th) { OWN_G = !!th.id && th.id !== 'desert'; const G = th.ground, t = th.now && th.now.groundTint; SANDY = G.material === 'sand'; LIT = G.lit; LEE = G.lee; TINT_A = G.tintA; TINT_B = G.tintB; GTINT = t ? t[0] : 0; GTINT_K = t ? t[1] : 0; if (G.rock) { ROCK = G.rock[0]; ROCK_LIT = G.rock[1]; ROCK_SH = G.rock[2]; } else if (G.material !== 'sand') { ROCK = mixc(G.lee, G.lit, 0.45); ROCK_LIT = G.lit; ROCK_SH = G.lee; } else { ROCK = 0xd49a60; ROCK_LIT = 0xf0c394; ROCK_SH = 0xa56a3e; } }                  // mountain faces: banded sandstone, sun side light, shade side deep warm brown
const CH = 84, HALF = 420, NCH = 10, NEAR_ON = 120, NEAR_OFF = 150, FAR_MAX = 1100, DRESS_ON = 340, DRESS_OFF = 370;

// the ripple streak map: long thin pale and dark lines along u (the wind), repeating every 24 m by 12 m
function streakTex() {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const c = cv.getContext('2d'); c.fillStyle = '#ebebeb'; c.fillRect(0, 0, 512, 256);
  let s = 12345; const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let k = 0; k < 260; k++) { const y = r() * 256, x = r() * 512, len = 40 + r() * 120, light = r() < 0.5, a = 0.03 + r() * 0.06; c.strokeStyle = light ? 'rgba(255,255,255,' + a + ')' : 'rgba(170,170,170,' + a + ')'; c.lineWidth = 2; for (const ox of [-512, 0, 512]) { c.beginPath(); c.moveTo(x + ox, y); c.lineTo(x + ox + len, y + (r() - 0.5) * 2); c.stroke(); } }       // soft wide ripples, low contrast: never read as scratches or drawn lines
  const tex = new T.CanvasTexture(cv); tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.anisotropy = 4; return tex;
}

// the far range must stay a readable pale shape: on the upper faces of the mountains (more than about 34 m up) the fog is capped (42 percent at 500 m rising to 74 percent at 4 km), so they never fade to the colour of the sky; the dunes keep the normal fog
// how fast the big world's ground is made, set by the host from what a frame costs on its device (1: the desktop rates; a phone running slower code about 0.35 to 1). It scales
// the steady per-frame work (fine ground coming near, dressing, far chunks, skate places, landmarks); work that is urgent keeps its full rate: fine ground needed inside 120 m
// (8 times, 24 at a new drop), far ground missing inside 400 m (8 times), a chunk or place laid again after a smash (8 times)
let GROUND_RATE = 1;
export function setGroundRate(k) { GROUND_RATE = Number.isFinite(k) && k > 0 ? k : 1; }
export function mountainFog(mat) {
  const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey ? mat.customProgramCacheKey.bind(mat) : () => '';
  mat.onBeforeCompile = sh => { if (prev) prev(sh); if (!sh.fragmentShader.includes('0.0, 1.00);')) return; sh.fragmentShader = sh.fragmentShader.replace('0.0, 1.00);', '0.0, mix(1.0, mix(0.57, 0.79, smoothstep(500.0, 4200.0, fogDepth)), smoothstep(34.0, 46.0, vWP.y)));'); };       // layered: a near range keeps more of its colour than the peaks behind it
  mat.customProgramCacheKey = () => key() + 'mtnfog';
}

export function buildOpen(map, look) {
  const BIG = !!map.big, CHK = BIG ? 64 : CH;       // the big world is cut into 64 m chunks made when the camera nears them
  const group = new T.Group(), blocks = map.blocks || [], wind = map.dune ? map.dune.wind : 0, cw = Math.cos(wind), sw = Math.sin(wind);
  // under a block (wherever its rise has started, so the ground is continuous at its foot and no cone of ramp is left standing beside the wall) the view ground is the plain dune; the box drawn by openDressing hides it
  const gh = (x, z) => viewH(map, x, z);
  const GY = map.world && map.world.gym, plaza = (x, z) => (GY && (x - GY.x) * (x - GY.x) + (z - GY.z) * (z - GY.z) < GY.r * GY.r ? (((Math.floor(x / 4) + Math.floor(z / 4)) & 1) ? 0xb9a88c : 0xae9c80) : 0);       // the ride gym's floor: pale stone paving in 4 m slabs
  // park rooms (owner, 28 Nov): a bowl is built of the map's own stone, so it reads as a made place in the sand: pale slabs on the deck with a kerb, a dark lip, a banded wall in courses, a pale floor with rings round a centre stone
  const PK = map.world && map.world.parks, PCOL = { floor: 0xdcc394, ring: 0xc4a570, wall: 0xb58957, wall2: 0xa67a4a, lip: 0x4e3626, deck: 0xe6d2a8, deck2: 0xd9c296, kerb: 0x9b7448 }; let chunkParks = [], chunkPlaces = [];
  const parkPaint = (x, z, y) => { if (!chunkParks.length) return 0; let hit = false; for (const Q of chunkParks) { const dx = x - Q.x, dz = z - Q.z, R = Q.R0 + Q.deck + 1; if (dx * dx + dz * dz < R * R) { hit = true; break; } } if (!hit) return 0; const ps = PK.surface(x, z); if (!ps || ps.kind === 'skirt') return 0; const P = ps.P;
    if (ps.kind === 'lip') return PCOL.lip; if (ps.kind === 'deck') return ps.d < -P.deck + 0.5 ? PCOL.kerb : ((Math.floor(x / 2.4) + Math.floor(z / 2.4)) & 1) ? PCOL.deck : PCOL.deck2;
    if (ps.kind === 'wall') return (Math.floor((y - P.hc + 40) / 0.48) & 1) ? PCOL.wall : PCOL.wall2;
    if (P.type === 'halfpipe') { const u = (x - P.x) * P.c + (z - P.z) * P.s, m = ((u % 4.8) + 4.8) % 4.8; return m < 0.3 ? PCOL.ring : Math.abs(u) < 0.6 ? PCOL.lip : PCOL.floor; }       // a half pipe's floor: joints across it every 4.8 m and a dark centre slab
    const r = Math.sqrt((x - P.x) * (x - P.x) + (z - P.z) * (z - P.z)); return r < 1.4 ? PCOL.lip : r < 1.9 ? PCOL.ring : (r % 3.6) < 0.3 ? PCOL.ring : PCOL.floor; };
  const placeCol = (x, z) => { for (const P of chunkPlaces) { const e = placeExact(P, x, z, MODE_VIEW); if (e === e) return placePaint(P, x, z, lastEval()); } return 0; };       // a skate place's own stone, tile and sand (view/placeView.js)
  const sandColour = (cx, cz, cy, nx, ny, nz) => {
    if (chunkPlaces.length) { const pc = placeCol(cx, cz); if (pc) return pc; }
    if (blocksOn && plaza(cx, cz)) return plaza(cx, cz);
    if (chunkParks.length) { const pc = parkPaint(cx, cz, cy); if (pc) return pc; }
    if (blocksOn) return OWN_G ? ownBlock(cx, cz) : dim(0xc09c66, 0.97 + 0.06 * vnoise(91, cx / 90, cz / 90));       // the block look: one sand tone with a slow soft drift
    const e = 3, gx = ny ? -nx / ny : (groundAt(map, cx + e, cz) - groundAt(map, cx - e, cz)) / (2 * e), gz = ny ? -nz / ny : (groundAt(map, cx, cz + e) - groundAt(map, cx, cz - e)) / (2 * e), sh =       /* the slope from the corner normal when the grid has it (four height reads fewer a corner) */ Math.max(-1, Math.min(1, (-gx * 0.8 - gz * 0.55) * 4.2));       // the slope over a 6 m window (not the facet), so a dune reads as one lit side and one shaded side
    let base = mixc(TINT_A, TINT_B, vnoise(77, cx / 110, cz / 110)); if (map.tintAt && SANDY) { const q = map.tintAt(cx, cz); if (q.k > 0) base = mixc(base, q.c, q.k); }       // the region gives the sand its colour                          // one slow tint across the map, no blotches
    let g = sh > 0 ? mixc(base, LIT, sh) : mixc(base, LEE, -sh * 0.9); if (GTINT_K > 0) g = mixc(g, GTINT, GTINT_K); return dim(g, 0.97 + 0.05 * Math.max(0, Math.min(1, (cy - 1) / 8)));
  };
  const colour = (cx, cz, cy, nx, ny, nz) => {
    const ang = Math.acos(Math.max(0, Math.min(1, ny))) * 57.29578;
    if (ang > 24) {                                                                            // mountain faces: banded rock, lit on the sun side
      const t = ang >= 36 ? 1 : (ang - 24) / 12, sh = Math.max(-1, Math.min(1, nx * 0.8 + nz * 0.55)), band = [0.86, 0.94, 1.0][((Math.round(cy / 4) % 3) + 3) % 3];
      let g = sh >= 0 ? mixc(ROCK, ROCK_LIT, sh * 0.9) : mixc(ROCK, ROCK_SH, -sh * 0.9); g = dim(g, band * (0.92 + 0.12 * vnoise(61, cx / 18, cz / 18))); if (GTINT_K > 0) g = mixc(g, GTINT, GTINT_K);
      return t >= 1 ? g : mixc(sandColour(cx, cz, cy, nx, ny, nz), g, t);
    }
    return sandColour(cx, cz, cy, nx, ny, nz);
  };
  const tri = (Bd, a, b, c) => { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= l; ny /= l; nz /= l; if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
    const mx = (a[0] + b[0] + c[0]) / 3, mz = (a[2] + b[2] + c[2]) / 3, E = 3, sgx = (gh(mx + E, mz) - gh(mx - E, mz)) / (2 * E), sgz = (gh(mx, mz + E) - gh(mx, mz - E)) / (2 * E), sl = Math.sqrt(sgx * sgx + 1 + sgz * sgz);       // lit by the slope over 6 m, not the facet: no per-triangle blotching
    Bd.tri(a, b, c, [-sgx / sl, 1 / sl, -sgz / sl], colour((a[0] + b[0] + c[0]) / 3, (a[2] + b[2] + c[2]) / 3, (a[1] + b[1] + c[1]) / 3, nx, ny, nz)); };
  // the block look (?blocks=1), the mock's rule: square cells 24 cm wide (4 blocks), each cell's height snapped to whole 6 cm blocks, so every top is flat and level and every wall
  // a vertical rectangle. One sand tone (c09c66) with a slow soft drift of a few per cent, step sides at 88 per cent of the top, lit as the tops are (no dark wedges). Equal tops merge along a row,
  // equal walls along an edge. Under a park piece's ramp the columns are kept below its treads. The sim walks and rides the smooth unsnapped surface (unchanged).
  const SAND_B = 0xbe956b, BQ = 0.06;
  const sandBlock = (x, z, k) => plaza(x, z) ? dim(plaza(x, z), k) : (OWN_G ? dim(ownBlock(x, z), k) : dim(SAND_B, (0.97 + 0.06 * vnoise(91, x / 90, z / 90)) * k));
  setPlaceSand((x, z) => (OWN_G ? ownBlock(x, z) : dim(SAND_B, 0.97 + 0.06 * vnoise(91, x / 90, z / 90))));
  const pieceCaps = (x0, z0) => { const out = []; if (!map.dressCell) return out; const Q2 = 256; for (let qz = Math.floor((z0 - 20) / Q2); qz <= Math.floor((z0 + CHK + 20) / Q2); qz++) for (let qx = Math.floor((x0 - 20) / Q2); qx <= Math.floor((x0 + CHK + 20) / Q2); qx++) { const D = map.dressCell(qx, qz); for (const q of D.kickers || []) out.push(['k', q]); for (const q of D.quarters || []) out.push(['q', q]); } return out; };
  const capAt = (caps, x, z) => { let cap = Infinity; for (const [kind, q] of caps) { if (kind === 'k') { const [kx, ky, kz, ux, uz, len, w, h] = q, dx = x - kx, dz = z - kz, a = dx * ux + dz * uz + len / 2, b = -dx * uz + dz * ux; if (a < -0.2 || a > len + 0.2 || Math.abs(b) > w / 2 + 0.2) continue; cap = Math.min(cap, ky - 0.2 + Math.max(0, Math.floor(Math.min(1, a / len) * h / BQ)) * BQ); }
      else { const [kx, ky, kz, ux, uz, w] = q, dx = x - kx, dz = z - kz, a = dx * ux + dz * uz, b = -dx * uz + dz * ux; if (a < -0.2 || a > 3.4 || Math.abs(b) > w / 2 + 0.2) continue; cap = Math.min(cap, groundAt(map, kx, kz) - 0.2); } } return cap; };
  // The block ground of one fine chunk as a job that can stop and go on: its column heights, then its tops, its walls facing x, its walls facing z and its edge walls, each loop
  // run in the same order as one made at once, so a chunk made over several frames is the same mesh, call for call. blockStep runs rows until `units` of work are spent and
  // returns what it spent; the work is counted (columns, place reads, corners made: 10 units are about a microsecond of a desktop browser), never timed, so a replay makes the same chunk on the same frame everywhere.
  const blockJob = (Bd, x0, z0, step, n, W1, V, skip) => {
    const M = Math.round(CHK / 0.25);
    return { Bd, x0, z0, step, n, W1, V, skip, M, c: CHK / M, Hq: new Float32Array(M * M), caps: pieceCaps(x0, z0), PC: chunkParks.length || chunkPlaces.length ? new Int32Array(M * M) : null, st: 0, r: 0 };       // (PC: the park stone under each column, 0: sand)
  };
  const blockStep = (J, units) => {
    const Bd = J.Bd, x0 = J.x0, z0 = J.z0, step = J.step, n = J.n, W1 = J.W1, V = J.V, skip = J.skip, M = J.M, c = J.c, Hq = J.Hq, caps = J.caps, PC = J.PC, UP = [0, 1, 0], pcol = (i, j, k) => (PC && PC[j * M + i] ? dim(PC[j * M + i], k) : 0);
    let spent = 0;
    while (J.st < 5 && spent < units) {
      const v0 = Bd.pos.length;
      if (J.st === 0) { const j = J.r; let pe = 0, hit = 0;
    for (let i = 0; i < M; i++) { const fx = (i + 0.5) * c / step, fz = (j + 0.5) * c / step, ix = Math.min(n - 1, fx | 0), iz = Math.min(n - 1, fz | 0), tx = fx - ix, tz = fz - iz, k = iz * W1 + ix;
      let h = (V[k] * (1 - tx) + V[k + 1] * tx) * (1 - tz) + (V[k + W1] * (1 - tx) + V[k + W1 + 1] * tx) * tz; if (caps.length) { const cp = capAt(caps, x0 + (i + 0.5) * c, z0 + (j + 0.5) * c); if (h > cp) h = cp; } let pc = -1; if (chunkPlaces.length) { const X = x0 + (i + 0.5) * c, Z = z0 + (j + 0.5) * c; for (const P of chunkPlaces) { pe++; const e = placeExact(P, X, Z, MODE_VIEW); if (e === e) { h = e; pc = placePaint(P, X, Z, lastEval()); hit++; break; } } }       // inside a skate place each column is the place's exact shape: its steps, ledges, pools, the aqueduct
      Hq[j * M + i] = skip && skip(x0 + (i + 0.5) * c, z0 + (j + 0.5) * c) ? NaN : Math.round(h / BQ) * BQ; if (PC) PC[j * M + i] = pc >= 0 ? pc : parkPaint(x0 + (i + 0.5) * c, z0 + (j + 0.5) * c, h); }       // (NaN: the mountain face, drawn smooth)
        spent += M * (0.5 + caps.length + (PC && chunkParks.length ? 2 : 0)) + pe * 0.25 + hit * 4; }       // one row of column heights (a column inside a place costs most: its exact shape and paint)
      else if (J.st === 1) { const j = J.r;
    for (let i = 0; i < M;) { const h = Hq[j * M + i]; if (h !== h) { i++; continue; } let e = i + 1; while (e < M && e - i < 32 && Hq[j * M + e] === h && (!PC || PC[j * M + e] === PC[j * M + i])) e++; const col = pcol(i, j, 1) || sandBlock(x0 + (i + e) / 2 * c, z0 + j * c, 1);
      const o = 0.002; Bd.quadN([x0 + i * c - o, h, z0 + j * c - o], [x0 + e * c + o, h, z0 + j * c - o], [x0 + e * c + o, h, z0 + (j + 1) * c + o], [x0 + i * c - o, h, z0 + (j + 1) * c + o], UP, UP, col); i = e; }       // tops, 2 mm over their edges (no T-junction cracks)
      }
      else if (J.st === 2) { const i = J.r;
    for (let j = 0; j < M;) { const a = Hq[j * M + i], b = Hq[j * M + i + 1]; if (a === b || a !== a || b !== b) { j++; continue; } let e = j + 1; while (e < M && e - j < 32 && Hq[e * M + i] === a && Hq[e * M + i + 1] === b && (!PC || PC[e * M + i + (a > b ? 0 : 1)] === PC[j * M + i + (a > b ? 0 : 1)])) e++;
      const x = x0 + (i + 1) * c, lo = Math.min(a, b), hi = Math.max(a, b); Bd.quadN([x, lo - 0.002, z0 + j * c - 0.002], [x, lo - 0.002, z0 + e * c + 0.002], [x, hi + 0.002, z0 + e * c + 0.002], [x, hi + 0.002, z0 + j * c - 0.002], [a > b ? 1 : -1, 0, 0], UP, pcol(i + (a > b ? 0 : 1), j, 0.88) || sandBlock(x, z0 + j * c, OWN_G ? 0.88 : 0.96)); j = e; }       // walls facing x
      }
      else if (J.st === 3) { const j = J.r;
    for (let i = 0; i < M;) { const a = Hq[j * M + i], b = Hq[(j + 1) * M + i]; if (a === b || a !== a || b !== b) { i++; continue; } let e = i + 1; while (e < M && e - i < 32 && Hq[j * M + e] === a && Hq[(j + 1) * M + e] === b && (!PC || PC[(j + (a > b ? 0 : 1)) * M + e] === PC[(j + (a > b ? 0 : 1)) * M + i])) e++;
      const z = z0 + (j + 1) * c, lo = Math.min(a, b), hi = Math.max(a, b); Bd.quadN([x0 + i * c - 0.002, lo - 0.002, z], [x0 + e * c + 0.002, lo - 0.002, z], [x0 + e * c + 0.002, hi + 0.002, z], [x0 + i * c - 0.002, hi + 0.002, z], [0, 0, a > b ? 1 : -1], UP, pcol(i, j + (a > b ? 0 : 1), 0.88) || sandBlock(x0 + i * c, z, OWN_G ? 0.88 : 0.96)); i = e; }       // walls facing z
      }
      else {
    { const edge = (len, H, P, out) => { for (let k = 0; k < len;) { const h = H(k); if (h !== h) { k++; continue; } let e = k + 1; while (e < len && e - k < 32 && H(e) === h) e++; const [p0, p1] = P(k, e); Bd.quadN([p0[0], h - 2.4, p0[1]], [p1[0], h - 2.4, p1[1]], [p1[0], h, p1[1]], [p0[0], h, p0[1]], out, UP, sandBlock(p0[0], p0[1], 0.88)); k = e; } };       // the chunk's own edge walls, 2.4 m down: where the next chunk steps lower there is sand, not a dark seam
      edge(M, k => Hq[k], (k, e) => [[x0 + k * c, z0], [x0 + e * c, z0]], [0, 0, -1]); edge(M, k => Hq[(M - 1) * M + k], (k, e) => [[x0 + k * c, z0 + CHK], [x0 + e * c, z0 + CHK]], [0, 0, 1]);
      edge(M, k => Hq[k * M], (k, e) => [[x0, z0 + k * c], [x0, z0 + e * c]], [-1, 0, 0]); edge(M, k => Hq[k * M + M - 1], (k, e) => [[x0 + CHK, z0 + k * c], [x0 + CHK, z0 + e * c]], [1, 0, 0]); }
      }
      spent += (Bd.pos.length - v0) / 3 + (J.st ? M / 8 : 0);       // a corner made costs about one column
      if (++J.r >= [M, M, M - 1, M - 1, 1][J.st]) { J.st++; J.r = 0; }
    }
    return spent;
  };
  // one chunk's ground at a cell size, with a 3 m skirt all round. gridJob reads its heights, normals and colours; gridStep makes its mesh (a fine chunk's blocks a slice at a time,
  // see blockJob) and returns the work spent; grid makes it all at once
  const gridJob = (Bd, x0, z0, step) => {
    chunkParks = PK ? PK.inRect(x0 - 4, z0 - 4, x0 + CHK + 4, z0 + CHK + 4).filter(P => P.type !== 'place') : []; chunkPlaces = PK && PK.placesIn ? PK.placesIn(x0 - 1, z0 - 1, x0 + CHK + 1, z0 + CHK + 1) : [];
    const n = Math.round(CHK / step), W1 = n + 1, W2 = n + 3;
    return { Bd, x0, z0, step, n, W1, W2, V: new Float32Array(W1 * W1), Vp: new Float32Array(W2 * W2), NV: new Array(W1 * W1), CV: new Array(W1 * W1), sink: blocksOn && step > 2 ? 0.08 : 0, parks: chunkParks, places: chunkPlaces, st: 0, r: 0, blk: null, tail: null, tailW: 0, done: false };
  };
  const gridStep = (G, units) => {
    chunkParks = G.parks; chunkPlaces = G.places; let s = 0;       // (a far chunk made between two slices set its own)
    const Bd = G.Bd, x0 = G.x0, z0 = G.z0, step = G.step, n = G.n, W1 = G.W1, W2 = G.W2, V = G.V, Vp = G.Vp, NV = G.NV, CV = G.CV, sink = G.sink;
    while (G.st < 3 && s < units) {       // its heights, a ring of extra heights round them, then a normal and a colour at every corner, a row at a time (a height read counts 20, a corner 25)
      const j = G.r;
      if (G.st === 0) { for (let i = 0; i <= n; i++) V[j * W1 + i] = gh(x0 + i * step, z0 + j * step) - sink; s += W1 * 20; if (++G.r > n) { G.st++; G.r = -1; } }       // (block look: the far smooth ground 8 cm under the block tops)
      else if (G.st === 1) { for (let i = -1; i <= n + 1; i++) Vp[(j + 1) * W2 + i + 1] = (i >= 0 && i <= n && j >= 0 && j <= n) ? V[j * W1 + i] + sink : gh(x0 + i * step, z0 + j * step); s += j < 0 || j > n ? W2 * 20 : 40; if (++G.r > n + 1) { G.st++; G.r = 0; } }       // one ring of extra heights: the normals come from the grid itself (they used four extra height reads a corner)
      else { for (let i = 0; i <= n; i++) { const x = x0 + i * step, z = z0 + j * step, gx = (Vp[(j + 1) * W2 + i + 2] - Vp[(j + 1) * W2 + i]) / (2 * step), gz = (Vp[(j + 2) * W2 + i + 1] - Vp[j * W2 + i + 1]) / (2 * step), l = Math.sqrt(gx * gx + 1 + gz * gz), nn = [-gx / l, 1 / l, -gz / l]; NV[j * W1 + i] = nn; CV[j * W1 + i] = colour(x, z, V[j * W1 + i], nn[0], nn[1], nn[2]); } s += W1 * 25; if (++G.r > n) G.st++; }       // a normal from the slope over 6 m and a colour at every corner: the ground is lit and tinted smoothly, never per facet
    }
    if (G.st < 3) return s;
    if (!G.tail) {       // once: the block job (or nothing) and the rest of the mesh
      const P = (i, j) => [x0 + i * step, V[j * W1 + i], z0 + j * step], tv = (A, B, C) => Bd.triV([P(...A), P(...B), P(...C)], [NV[A[1] * W1 + A[0]], NV[B[1] * W1 + B[0]], NV[C[1] * W1 + C[0]]], [CV[A[1] * W1 + A[0]], CV[B[1] * W1 + B[0]], CV[C[1] * W1 + C[0]]]);
      const EQ = map.edgeQ, mtn = EQ && blocksOn && step <= 2 && [[0, 0], [CHK, 0], [0, CHK], [CHK, CHK], [CHK / 2, CHK / 2]].some(([a, b]) => EQ(x0 + a, z0 + b) > -40), face = (i, j) => EQ(x0 + i * step, z0 + j * step) > 0 || EQ(x0 + (i + 1) * step, z0 + j * step) > 0 || EQ(x0 + i * step, z0 + (j + 1) * step) > 0 || EQ(x0 + (i + 1) * step, z0 + (j + 1) * step) > 0;
      const blk = blocksOn && step <= 2 ? blockJob(Bd, x0, z0, step, n, W1, V, mtn ? (x, z) => EQ(x, z) > 0.3 : null) : null;       // the block look: 24 cm sand columns over the smooth collision surface (near chunks only); the quarter pipe and the mountain face are smooth rock
      const tail = () => {
      if (!(blocksOn && step <= 2) || mtn)
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { if (blocksOn && step <= 2 && !face(i, j)) continue; const a = [i, j], b = [i + 1, j], c = [i + 1, j + 1], d = [i, j + 1];
        if (Math.abs(V[j * W1 + i] - V[(j + 1) * W1 + i + 1]) < Math.abs(V[j * W1 + i + 1] - V[(j + 1) * W1 + i])) { tv(a, c, b); tv(a, d, c); } else { tv(a, d, b); tv(b, d, c); }       // the cut follows the smaller height change (wound to face up)
      }
      const sk = (p, q, out) => { if (blocksOn && step <= 2) return; const col = dim(sandColour((p[0] + q[0]) / 2, (p[2] + q[2]) / 2, p[1]), 0.8); Bd.quad(p, q, [q[0], q[1] - 3, q[2]], [p[0], p[1] - 3, p[2]], out, col); };
      for (let i = 0; i < n; i++) { const xa = x0 + i * step; sk([xa, V[i], z0], [xa + step, V[i + 1], z0], [0, 0, -1]); sk([xa, V[n * (n + 1) + i], z0 + CHK], [xa + step, V[n * (n + 1) + i + 1], z0 + CHK], [0, 0, 1]); }
      for (let j = 0; j < n; j++) { const za = z0 + j * step; sk([x0, V[j * (n + 1)], za], [x0, V[(j + 1) * (n + 1)], za + step], [-1, 0, 0]); sk([x0 + CHK, V[j * (n + 1) + n], za], [x0 + CHK, V[(j + 1) * (n + 1) + n], za + step], [1, 0, 0]); }
      };
      G.blk = blk; G.tail = tail; G.tailW = mtn ? n * n * 4 : n;
    }
    if (G.blk && G.blk.st < 5) { if (s >= units) return s; s += blockStep(G.blk, units - s); if (G.blk.st < 5 || units !== Infinity) return s; }
    G.tail(); G.done = true; return s + G.tailW;
  };
  const grid = (Bd, x0, z0, step) => { gridStep(gridJob(Bd, x0, z0, step), Infinity); };
  const fadeU = { cam: { value: new T.Vector3() }, pl: { value: new T.Vector3() } }; group.userData.fade = fadeU;
  const tex = streakTex(); let shared = null, tris = 0;
  const meshOf = (Bd, streaks, later) => {                                                     // every chunk mesh shares one material (later: its bounding sphere is left to the caller)
    const m = Bd.mesh(false, BIG ? undefined : fadeU); if (!shared) { shared = m.material; shared.flatShading = false; shared.map = blocksOn ? null : tex; mountainFog(shared); if (blocksOn && BIG) groundPattern(shared, detailLevel() === 'low'); shared.needsUpdate = true; } else { m.material.dispose(); m.material = shared; }
    if (streaks && shared.map) { const p = m.geometry.attributes.position, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); uv[i * 2] = (x * cw + z * sw) / 24; uv[i * 2 + 1] = (-x * sw + z * cw) / 12; } m.geometry.setAttribute('uv', new T.BufferAttribute(uv, 2)); }
    tris += Bd.pos.length / 9 | 0; if (!later) m.geometry.computeBoundingSphere(); return m;       // (the streak map's uv only when the material has the map: the block look has none)
  };
  let dshared = null; const dmesh = Bd => { const m = Bd.mesh(false, fadeU); if (!dshared) { dshared = m.material; if (blocksOn) { dshared.flatShading = false; dshared.needsUpdate = true; } } else { m.material.dispose(); m.material = dshared; } return m; };
  const chunks = [];
  for (let cj = 0; cj < (BIG ? 0 : NCH); cj++) for (let ci = 0; ci < NCH; ci++) {
    const x0 = -HALF + ci * CH, z0 = -HALF + cj * CH, c = { x0, z0, cx: x0 + CH / 2, cz: z0 + CH / 2, far: null, near: null, dress: null, nearOn: false };
    const F = new Builder(); grid(F, x0, z0, 6); c.far = meshOf(F, true); c.far.visible = false; group.add(c.far);
    const D = new Builder(); addDressing(D, map, (x, z) => x >= x0 && x < x0 + CH && z >= z0 && z < z0 + CH);
    if (D.pos.length) { c.dress = dmesh(D); c.dress.geometry.computeBoundingSphere(); c.dress.visible = false; tris += D.pos.length / 9 | 0; group.add(c.dress); }
    chunks.push(c);
  }
  // the controller: a tiny always-drawn mesh whose onBeforeRender sees the camera and shows each chunk at the right detail
  const ctl = new T.Mesh(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, 0, 0.01, 0, 0.01, 0, 0], 3)), new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); ctl.frustumCulled = false;
  let built = 0; const stats = group.userData.stats = { near: 0, far: 0, dress: 0, builtNear: 0, nearWait: 0, farWait: 0, dressWait: 0, lmWait: 0 };       // (the app's loading screen reads the four waits: all 0 = the ground, the dressing and the landmarks round the drop are in)
  // a fine ground chunk made over frames: its map reads (groundPre), its heights (gridJob), its blocks a slice at a time (gridStep), each slice's corners packed away at once (no list ever grows big: growing one
  // copies it and a big one stalls the page to collect), then one packed array each for position, normal and colour, the mesh on them as they are, and its bounding sphere found as
  // three.js finds it (the box's centre, the farthest corner) over a few frames. Then it is added hidden and the far mesh is swapped for it on the next frame. Returns the work spent
  // (10 units are about a microsecond of a desktop browser; units = Infinity makes it all at once)
  const nearStep = (c, units) => {
    const J = c.job || (c.job = { N: new Builder(), g: null, pre: null, w: 0, seg: [], nf: 0, lo: [Infinity, Infinity, Infinity], hi: [-Infinity, -Infinity, -Infinity], A: null, k: 0, off: 0, m: null, r2: 0, v: 0, st: 0 }), N = J.N; let s = 0;
    while (J.st < 6 && s < units) {
      if (J.st === 0) { if (!J.pre) J.pre = groundPre(c.x0, c.z0, blocksOn); while (J.w < J.pre.length && s < units) s += J.pre[J.w++](); if (J.w < J.pre.length) break;       // (its map reads first, groundPre)
        J.g = gridJob(N, c.x0, c.z0, 2); s += 200; J.st++; }
      else if (J.st === 1) { s += gridStep(J.g, units - s); const n = N.pos.length;
        if (n) { const P = new Float32Array(N.pos), lo = J.lo, hi = J.hi; for (let k = 0; k < n; k += 3) { const x = P[k], y = P[k + 1], z = P[k + 2]; if (x < lo[0]) lo[0] = x; if (y < lo[1]) lo[1] = y; if (z < lo[2]) lo[2] = z; if (x > hi[0]) hi[0] = x; if (y > hi[1]) hi[1] = y; if (z > hi[2]) hi[2] = z; }
          J.seg.push([P, new Float32Array(N.nor), new Float32Array(N.col)]); J.nf += n; N.pos = []; N.nor = []; N.col = []; s += n / 4; }       // (the box as three.js makes it: the same comparisons over the same float corners)
        if (J.g.done) J.st++; }
      else if (J.st === 2) { J.A = [new Float32Array(J.nf), new Float32Array(J.nf), new Float32Array(J.nf)]; s += J.nf / 16; J.st++; }
      else if (J.st === 3) { while (J.k < J.seg.length && s < units) { const S = J.seg[J.k++]; for (let a = 0; a < 3; a++) J.A[a].set(S[a], J.off); J.off += S[0].length; s += S[0].length / 8; } if (J.k >= J.seg.length) { J.seg = null; J.st++; } }
      else if (J.st === 4) {       // the mesh: on the shared material (the block look has no streak map, so no uv); a look with the map goes the long way, through meshOf
        if (shared && !shared.map) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(J.A[0], 3)); g.setAttribute('normal', new T.BufferAttribute(J.A[1], 3)); g.setAttribute('color', new T.BufferAttribute(J.A[2], 3)); J.m = new T.Mesh(g, shared); tris += J.nf / 9 | 0; }
        else { N.pos = J.A[0]; N.nor = J.A[1]; N.col = J.A[2]; J.m = meshOf(N, true, true); }
        J.m.geometry.boundingSphere = new T.Sphere(J.nf ? new T.Vector3(J.lo[0], J.lo[1], J.lo[2]).add(new T.Vector3(J.hi[0], J.hi[1], J.hi[2])).multiplyScalar(0.5) : new T.Vector3(), 0); s += 300; J.st++; }       // (an empty box: centre 0, as three.js)
      else {       // the farthest corner from the centre, a run of corners a step
        const P = J.A[0], C = J.m.geometry.boundingSphere.center, n = J.nf / 3, e = Math.min(n, J.v + Math.max(1, Math.ceil((units - s) / 0.25)));
        let r2 = J.r2; for (let v = J.v; v < e; v++) { const dx = C.x - P[v * 3], dy = C.y - P[v * 3 + 1], dz = C.z - P[v * 3 + 2]; r2 = Math.max(r2, dx * dx + dy * dy + dz * dz); } s += (e - J.v) * 0.25; J.r2 = r2; J.v = e;
        if (e >= n) { J.m.geometry.boundingSphere.radius = Math.sqrt(r2); c.near = J.m; c.near.visible = false; group.add(c.near); c.job = null; stats.builtNear++; J.st++; } }
    }
    return s;
  };
  // a dressing chunk, a far ground chunk or a landmark made over frames the same way: the map reads it needs first, one a step (J.pre: a cell is laid out the first time it is read),
  // the calls that lay it (J.steps: a prop, a row of a mesa, a piece of a skate place; a step can hand back more, run next in order; or J.g: a ground grid a slice at a time), then its corners packed into one array each a run at a time (the box as
  // three.js finds it on the way), the mesh on them (J.mk), and its bounding sphere's radius a run of corners a step. The same calls in the same order as one made at once, so it
  // is the same mesh. A landmark's corners are packed away as they are laid (J.seg: no list ever grows big). Returns the work spent (a call 12 and 1 a number laid, a corner packed 1,
  // measured 0.25; a map read see mapRead)
  const flush = J => { const N = J.N, n = N.pos.length; if (!n) return 0; const P = new Float32Array(N.pos), lo = J.lo, hi = J.hi; for (let k = 0; k < n; k += 3) { const x = P[k], y = P[k + 1], z = P[k + 2]; if (x < lo[0]) lo[0] = x; if (y < lo[1]) lo[1] = y; if (z < lo[2]) lo[2] = z; if (x > hi[0]) hi[0] = x; if (y > hi[1]) hi[1] = y; if (z > hi[2]) hi[2] = z; }
    J.seg.push([P, new Float32Array(N.nor), new Float32Array(N.col)]); J.nf += n; N.pos = []; N.nor = []; N.col = []; return n / 4; };
  const stepMesh = (J, units) => {
    const N = J.N; let s = 0;
    while (J.pre && J.w < J.pre.length && s < units) s += J.pre[J.w++]();
    if (J.pre && J.w < J.pre.length) return s;
    while (J.st < 5 && s < units) {
      if (J.st === 0) { if (J.g) { s += gridStep(J.g, units - s); if (J.g.done) J.st++; }
        else { while (J.k < J.steps.length && s < units) { const n0 = N.pos.length, r = J.steps[J.k++](); if (r) for (let i = r.length - 1; i >= 0; i--) J.steps.splice(J.k, 0, r[i]); s += 12 + (N.pos.length - n0); if (J.seg && N.pos.length > 30000) s += flush(J); } if (J.k >= J.steps.length) { J.steps = null; J.st++; } } }
      else if (J.st === 1) { if (J.seg) s += flush(J); else J.nf = N.pos.length; J.k = 0; J.A = [new Float32Array(J.nf), new Float32Array(J.nf), new Float32Array(J.nf)]; s += 30 + J.nf / 16; J.st++; }
      else if (J.st === 2 && J.seg) { while (J.k < J.seg.length && s < units) { const S = J.seg[J.k++]; for (let a = 0; a < 3; a++) J.A[a].set(S[a], J.off); J.off += S[0].length; s += S[0].length / 8; } if (J.k >= J.seg.length) { J.seg = null; J.st++; } }       // (J.k counts the segments now)
      else if (J.st === 2) { const P = J.A[0], Q = J.A[1], C = J.A[2], p = N.pos, q = N.nor, r = N.col, lo = J.lo, hi = J.hi, e = Math.min(J.nf, J.off + 3 * Math.max(1, Math.ceil(units - s)));
        for (let k = J.off; k < e; k += 3) { P[k] = p[k]; P[k + 1] = p[k + 1]; P[k + 2] = p[k + 2]; Q[k] = q[k]; Q[k + 1] = q[k + 1]; Q[k + 2] = q[k + 2]; C[k] = r[k]; C[k + 1] = r[k + 1]; C[k + 2] = r[k + 2];
          const x = P[k], y = P[k + 1], z = P[k + 2]; if (x < lo[0]) lo[0] = x; if (y < lo[1]) lo[1] = y; if (z < lo[2]) lo[2] = z; if (x > hi[0]) hi[0] = x; if (y > hi[1]) hi[1] = y; if (z > hi[2]) hi[2] = z; }       // (the same float corners and comparisons as three.js's box)
        s += (e - J.off) / 3; J.off = e; if (e >= J.nf) J.st++; }
      else if (J.st === 3) { J.m = J.mk(J); s += 300; if (!J.m) { J.st = 5; break; }
        J.m.geometry.boundingSphere = new T.Sphere(J.nf ? new T.Vector3(J.lo[0], J.lo[1], J.lo[2]).add(new T.Vector3(J.hi[0], J.hi[1], J.hi[2])).multiplyScalar(0.5) : new T.Vector3(), 0); J.st++; }       // (an empty box: centre 0, as three.js)
      else { const P = J.A[0], C = J.m.geometry.boundingSphere.center, n = J.nf / 3, e = Math.min(n, J.v + Math.max(1, Math.ceil((units - s) / 0.25)));
        let r2 = J.r2; for (let v = J.v; v < e; v++) { const dx = C.x - P[v * 3], dy = C.y - P[v * 3 + 1], dz = C.z - P[v * 3 + 2]; r2 = Math.max(r2, dx * dx + dy * dy + dz * dz); } s += (e - J.v) * 0.25; J.r2 = r2; J.v = e;
        if (e >= n) { J.m.geometry.boundingSphere.radius = Math.sqrt(r2); J.st = 5; } }
    }
    return s;
  };
  const jobOf = (N, steps, g, mk, pre, seg) => ({ N, steps, g, mk, pre, seg, k: 0, st: 0, nf: 0, A: null, off: 0, lo: [Infinity, Infinity, Infinity], hi: [-Infinity, -Infinity, -Infinity], m: null, r2: 0, v: 0, w: 0, redo: false });
  const geoOf = J => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(J.A[0], 3)); g.setAttribute('normal', new T.BufferAttribute(J.A[1], 3)); g.setAttribute('color', new T.BufferAttribute(J.A[2], 3)); return g; };
  const farMk = J => { if (shared && !shared.map) { tris += J.nf / 9 | 0; return new T.Mesh(geoOf(J), shared); } J.N.pos = J.A[0]; J.N.nor = J.A[1]; J.N.col = J.A[2]; return meshOf(J.N, true, true); };       // (as meshOf: a look with the streak map goes the long way)
  const dressMk = J => { if (!J.nf) return null; tris += J.nf / 9 | 0; if (dshared) return new T.Mesh(geoOf(J), dshared); J.N.pos = J.A[0]; J.N.nor = J.A[1]; J.N.col = J.A[2]; return dmesh(J.N); };
  const lmMk = J => { const g = geoOf(J); g.boundingBox = new T.Box3(new T.Vector3(J.lo[0], J.lo[1], J.lo[2]), new T.Vector3(J.hi[0], J.hi[1], J.hi[2])); return new T.Mesh(g, lmMat(J.lo[1], J.hi[1] - J.lo[1])); };
  const addFar = (key, x0, z0, m) => { const c = { x0, z0, cx: x0 + CHK / 2, cz: z0 + CHK / 2, far: m, near: null, dress: null, dressBuilt: false, djob: null, nearOn: false, key }; c.far.visible = false; group.add(c.far); bigChunks.set(key, c); return c; };
  // a map read before a mesh is laid: the map lays a cell out the first time anything reads it and keeps it, so a cell this view has read before costs little and a new one counts
  // as a whole frame's work (the first read is a few to 20 ms of a desktop browser): one a frame at the base rate. Returns the work counted
  const mapRead = (k, f) => { f(); if (readSeen.has(k)) return 20; readSeen.add(k); return 10000; }, cellKey = (qx, qz) => (qx + 128) * 512 + (qz + 128);
  // a ground chunk's map reads before its heights are read: each 256 m cell within 20 m of it, its height read once (the map gathers a cell's things, and lays out the cells round it,
  // the first time a height in it is read), and for a fine chunk its dressing (its park pieces cap the sand columns, pieceCaps). One a step, counted as mapRead counts them
  const groundPre = (x0, z0, fine) => { const pre = []; for (let qz = Math.floor((z0 - 20) / WQ); qz <= Math.floor((z0 + CHK + 20) / WQ); qz++) for (let qx = Math.floor((x0 - 20) / WQ); qx <= Math.floor((x0 + CHK + 20) / WQ); qx++) {
      if (map.viewFn) pre.push(() => mapRead(-1 - cellKey(qx, qz), () => map.viewFn(qx * WQ + WQ / 2, qz * WQ + WQ / 2))); if (fine && map.dressCell) pre.push(() => mapRead(cellKey(qx, qz) * 2 + 1, () => map.dressCell(qx, qz))); } return pre; };
  // a chunk's dressing over frames: the map cells it reads, one a step (a cell's dressing is laid out the first time it is read), its list of props, then its props and mesa
  // rows (stepMesh). A smashed prop starts it again; the old mesh stays until the new one is in, so nothing blinks
  const dressStep = (c, units) => {
    let J = c.djob, s = 0;
    if (!J || c.dressDirty) { const qx = Math.floor(c.x0 / WQ), qz = Math.floor(c.z0 / WQ), pre = [];
      for (let k = 0; k < 9; k++) pre.push(() => mapRead(cellKey(qx + k % 3 - 1, qz + Math.floor(k / 3) - 1) * 2 + 1, () => map.dressCell(qx + k % 3 - 1, qz + Math.floor(k / 3) - 1))); pre.push(() => mapRead(cellKey(qx, qz) * 2, () => map.cell(qx, qz)));
      pre.push(() => { J.steps = []; addDressing(J.N, subMap(qx, qz), (x, z) => x >= c.x0 && x < c.x0 + CHK && z >= c.z0 && z < c.z0 + CHK, J.steps); return 300; });
      J = c.djob = Object.assign(jobOf(new Builder(), null, null, dressMk, pre, null), { redo: c.dressDirty || !!(J && J.redo) }); c.dressDirty = false; s += 100; }
    s += stepMesh(J, units - s);
    if (J.st === 5) { c.djob = null; c.dressBuilt = true; const old = c.dress, was = old ? old.visible : false; c.dress = J.m; if (c.dress) { c.dress.visible = old ? was : false; group.add(c.dress); } if (old) { group.remove(old); old.geometry.dispose(); } }
    return s;
  };
  // a skate place's mesh over frames: its pieces one a step (buildPlaceMesh hands them back), packed, its sphere (stepMesh). e: the place's entry when it is laid again after a smash
  const placeMk = J => { if (!J.nf) return null; if (!J.e) tris += J.nf / 9 | 0; if (dshared) return new T.Mesh(geoOf(J), dshared); J.N.pos = J.A[0]; J.N.nor = J.A[1]; J.N.col = J.A[2]; return dmesh(J.N); };
  const placeJob = (P, e) => { const N = new Builder(), st = []; buildPlaceMesh(P, N, st); if (e) e.dirty = false; return Object.assign(jobOf(N, st, null, placeMk, null, []), { P, e, key: P.id + '@' + P.x, dirty: false }); };       // (its corners packed away as they are laid: no list grows big)
  // its mesh is in: a new place is added with its liquids (view/liquidView.js), hidden until the camera is within 540 m of its walls; a place laid again swaps its old mesh for the new one
  const placeIn = (J, on) => { const e = J.e || { P: J.P, m: null, lq: null, on, dirty: false }, old = e.m; e.m = J.m; if (e.m) { e.m.visible = e.on; group.add(e.m); } if (old) { group.remove(old); old.geometry.dispose(); }
    if (!J.e) { e.lq = buildLiquidMesh(J.P); if (e.lq) { e.lq.visible = e.on; group.add(e.lq); } placeMeshes.set(J.key, e); } };
  // ---- the big world: chunks and landmarks are made as the camera comes near and dropped behind it
  GONE.clear(); SMASH.fn = (x, z) => { for (const c of bigChunks.values()) if (x >= c.x0 && x < c.x0 + CHK && z >= c.z0 && z < c.z0 + CHK) c.dressDirty = true; for (const e of placeMeshes.values()) if (Math.hypot(x - e.P.x, z - e.P.z) < e.P.R0 + 8) e.dirty = true; if (PJ && Math.hypot(x - PJ.P.x, z - PJ.P.z) < PJ.P.R0 + 8) PJ.dirty = true; };       // a smashed park prop: its place is laid again without it (the new mesh is made before the old one goes, so nothing blinks)
  setPlaceGone((x, z) => { if (!GONE.size) return false; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (GONE.has(goneKey(x + a * 0.01, z + b * 0.01))) return true; return false; });       // a new map starts whole; a smashed prop marks its chunk to be laid again
  const placeMeshes = new Map(), bigChunks = new Map(), lmMeshes = new Map(), HZ = 0xe8d6b0, FARB = 520, FREEB = 700, NEAR_PRE = 170, DRESS_PRE = 380, PLACE_PRE = 600, LM_ON = 330, LM_MAX = 1900; let FJ = null, LJ = null, PJ = null, PR = null; const readSeen = new Set();       // (landmarks stop short of the horizon range, view/horizon.js, which starts 2 km out)
  const hazeC = look.sky ? look.sky[1] : HZ, tintB = B => ({ quad: (a, b, c, d, nrm, col) => B.quad(a, b, c, d, nrm, mixc(themeCol(col), hazeC, 0.42)), tri: (a, b, c, nrm, col) => B.tri(a, b, c, nrm, mixc(themeCol(col), hazeC, 0.42)) });       // a landmark far off keeps its own flat colours, pulled toward the haze (it is drawn unlit and unfogged, so it never dissolves into the sky)
  const PARK = ['kickers', 'quarters', 'ledges', 'poles'], dressNear = (qx, qz) => { const d = Object.assign({}, map.dressCell(qx, qz)); for (const k of PARK) { d[k] = []; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) d[k] = d[k].concat(map.dressCell(qx + i, qz + j)[k] || []); } return d; };       // a park piece can stand outside the cell that laid it (the kill bowl's quarter pipes): each is drawn by the chunk it stands in
  const subMap = (qx, qz) => { const C = map.cell(qx, qz); return { dress: dressNear(qx, qz), sites: map.sites, blocks: C.blocks, gate: map.gate, spawn: map.spawn, far: {}, viewFn: map.viewFn, dune: map.dune }; };
  let this_frame = 0;
  const bigUpdate = (cam, budget) => {
    const ci0 = Math.floor(cam.x / CHK), cj0 = Math.floor(cam.z / CHK), R = Math.ceil(FARB / CHK) + 1; let made = 0, dm = 0, pick = null, pickD = 0, dp = null, dpD = 0, dpR = 0; const fq = []; const stats2 = stats; stats2.near = 0; stats2.far = 0; stats2.dress = 0; stats2.nearWait = 0; stats2.dressWait = 0; stats2.lmWait = 0;
    for (let r = 0; r <= R; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue; const ci = ci0 + dx, cj = cj0 + dz, key = (ci + 600) * 1200 + (cj + 600); let c = bigChunks.get(key);
      const x0 = ci * CHK, z0 = cj * CHK; if (!c) { const fd = Math.hypot(Math.max(0, Math.abs(cam.x - x0 - CHK / 2) - CHK / 2), Math.max(0, Math.abs(cam.z - z0 - CHK / 2) - CHK / 2)); if (fd > FARB || (made >= budget.far && fq.length >= 4)) continue; if (map.outer(x0 + 32, z0 + 32)) continue;
        if (made >= budget.far) { if (!FJ || FJ.key !== key) fq.push([key, x0, z0, fd]); continue; }       // else made a slice a frame (below), nearest ring first
        const F = new Builder(); grid(F, x0, z0, 8); c = addFar(key, x0, z0, meshOf(F, true)); made++; }
    }
    for (const c of bigChunks.values()) {
      const dx = Math.max(0, Math.abs(cam.x - c.cx) - CHK / 2), dz = Math.max(0, Math.abs(cam.z - c.cz) - CHK / 2), d = Math.sqrt(dx * dx + dz * dz);
      if (d > FREEB) { group.remove(c.far); c.far.geometry.dispose(); if (c.near) { group.remove(c.near); c.near.geometry.dispose(); } if (c.dress) { group.remove(c.dress); c.dress.geometry.dispose(); } bigChunks.delete(c.key); continue; }
      const wantNear = c.nearOn ? d < NEAR_OFF : d < NEAR_ON;
      if (wantNear && !c.near && built < budget.near) { nearStep(c, Infinity); built++; }       // the first frame of a map: the fine ground round the camera at once
      else if (!c.near && d < NEAR_PRE && (!pick || d < pickD)) { pick = c; pickD = d; }       // else the nearest chunk still without it is made a slice a frame (below), from 170 m out, so it is ready before 120 m
      if (c.job && d > 380) c.job = null;       // a half-made chunk left far behind is dropped
      if (c.near && !wantNear && d > 380) { group.remove(c.near); c.near.geometry.dispose(); c.near = null; }
      c.nearOn = wantNear && !!c.near; if (c.near) c.near.visible = c.nearOn; c.far.visible = !c.nearOn && d < FARB + 40;
      if ((!c.dressBuilt || c.dressDirty) && d < DRESS_ON && (dm < budget.dress || c.dressDirty && !budget.dressU)) { dm++; c.djob = null; c.dressBuilt = true; const old = c.dressDirty ? c.dress : null, was = old ? old.visible : false; c.dressDirty = false; c.dress = null; const qx = Math.floor(c.x0 / WQ), qz = Math.floor(c.z0 / WQ), D = new Builder(); addDressing(D, subMap(qx, qz), (x, z) => x >= c.x0 && x < c.x0 + CHK && z >= c.z0 && z < c.z0 + CHK); if (D.pos.length) { c.dress = dmesh(D); c.dress.geometry.computeBoundingSphere(); c.dress.visible = false; tris += D.pos.length / 9 | 0; group.add(c.dress); } if (old) { if (c.dress) c.dress.visible = was; group.remove(old); old.geometry.dispose(); } }       // a chunk whose prop was smashed is laid again at once; the old mesh stays until the new one is in, so nothing blinks
      else if ((!c.dressBuilt || c.dressDirty || c.djob) && d < DRESS_PRE && (!dp || (c.dressDirty || (c.djob && c.djob.redo) ? 1 : 0) > dpR || d < dpD && (c.dressDirty || (c.djob && c.djob.redo) ? 1 : 0) === dpR)) { dp = c; dpD = d; dpR = c.dressDirty || (c.djob && c.djob.redo) ? 1 : 0; }       // else the nearest chunk still to dress (one with a smashed prop first) is made over frames (below), from 380 m out
      if (c.dress) c.dress.visible = c.dress.visible ? d < DRESS_OFF : d < DRESS_ON; if ((!c.dressBuilt || c.dressDirty || c.djob) && d < DRESS_PRE) stats.dressWait++;       /* dressWait: chunks inside 380 m still to dress */
      if (c.nearOn) stats.near++; else if (c.far.visible) stats.far++; if (c.dress && c.dress.visible) stats.dress++; if (wantNear && !c.near) stats.nearWait++;       // (nearWait: chunks inside 120 m still on their far mesh; 0 once the ground round a new drop is all made)
    }
    if (pick && budget.nearU) nearStep(pick, budget.nearU * (pickD >= NEAR_ON ? GROUND_RATE * (1 + (NEAR_PRE - Math.min(NEAR_PRE, pickD)) / 12) : stats.nearWait > 4 ? 24 : 8));       // a slice of a fine chunk every frame, more as it comes nearer (5 times by 120 m), so a fast rider rarely outruns it; 8 times once it is needed (inside 120 m), 24 times while a new drop's ground is made (as fast as one chunk every third frame was, without the lumps)
    if (dp && budget.dressU) dressStep(dp, budget.dressU * (dpR ? 8 : GROUND_RATE * (dpD < DRESS_ON ? 3 : 1)));       // a slice of dressing every frame; 3 times that once the chunk is inside the dressing range, 8 times to lay a chunk again after a smash
    if (FJ && (bigChunks.has(FJ.key) || Math.hypot(cam.x - FJ.x0 - CHK / 2, cam.z - FJ.z0 - CHK / 2) > FARB + 140)) FJ = null;       // (a far chunk left behind is dropped)
    if (budget.farU) { const fd = FJ ? FJ.d : fq.length ? fq[0][3] : 1e9; let u = budget.farU * (fd < 400 ? 8 : GROUND_RATE * (fq.length >= 4 ? 3 : 1));       // far chunks a slice a frame; 3 times faster while several wait (a new row at the edge), 8 times for one missing inside 400 m
      while (u > 0) { if (!FJ) { const q = fq.shift(); if (!q) break; const F = new Builder(), J = jobOf(F, null, null, farMk, groundPre(q[1], q[2], false), null); J.pre.push(() => { J.g = gridJob(F, q[1], q[2], 8); return 200; }); FJ = Object.assign(J, { key: q[0], x0: q[1], z0: q[2], d: q[3] }); u -= 200; }       // (its map reads first, groundPre; then its grid)
        u -= stepMesh(FJ, u); if (FJ.st < 5) break; addFar(FJ.key, FJ.x0, FJ.z0, FJ.m); FJ = null; } }
    stats.farWait = fq.length + (FJ ? 1 : 0);       // far chunks inside 520 m still to make (queued, or the one being made)
    // the skate places: one mesh each for what stands up in it (walls, columns, rails, palms, the structure model), made a slice a frame from 600 m out, nearest first (PJ), shown as
    // the camera comes within 540 m of its walls, dropped past 660 m. A place with a smashed prop is laid again first, 8 times faster (PR, SMASH.fn); its old mesh stays until the
    // new one is in, so nothing blinks. The first frames of a map make them at once, one a call, as before (no placeU)
    if (PK && PK.placesIn) { const pd = P => Math.max(0, Math.hypot(cam.x - P.x, cam.z - P.z) - P.R0), now = !budget.placeU;
      if (PR && (placeMeshes.get(PR.key) !== PR.e || PR.e.dirty)) PR = null;       // (its place dropped since, or a prop smashed in it again: from the start)
      if (PJ && (placeMeshes.has(PJ.key) || pd(PJ.P) > 660)) PJ = null; if (PJ && PJ.dirty) PJ = placeJob(PJ.P, null);       // (a place made at once or left behind since; a prop smashed in it while it was laid: from the start)
      for (const e of placeMeshes.values()) if (e.dirty && (now || !PR)) { PR = placeJob(e.P, e); if (now) { stepMesh(PR, Infinity); placeIn(PR); PR = null; } }
      let pm = 1, pq = null, pqD = 0; for (const P of PK.placesIn(cam.x - 760, cam.z - 760, cam.x + 760, cam.z + 760)) { const k = P.id + '@' + P.x; if (placeMeshes.has(k) || (PJ && PJ.key === k)) continue; const d = pd(P);
        if (now) { if (d <= 540 && pm-- > 0) { const J = placeJob(P, null); stepMesh(J, Infinity); placeIn(J, true); } } else if (d <= PLACE_PRE && (!pq || d < pqD)) { pq = P; pqD = d; } }
      if (!PJ && pq) PJ = placeJob(pq, null);
      const J = now ? null : PR || PJ; if (J) { stepMesh(J, budget.placeU * (J.e ? 8 : GROUND_RATE * (pd(J.P) <= 540 ? 4 : 1))); if (J.st === 5) { placeIn(J, pd(J.P) <= 540); if (J === PR) PR = null; else PJ = null; } }       // 4 times faster once it should already show
      for (const [k, e] of placeMeshes) { const d = pd(e.P); if (d > 660) { if (e.m) { group.remove(e.m); e.m.geometry.dispose(); } if (e.lq) { group.remove(e.lq); e.lq.geometry.dispose(); } placeMeshes.delete(k); }
        else if (!e.on && d <= 540) { e.on = true; if (e.m) e.m.visible = true; if (e.lq) e.lq.visible = true; } } }       // (lq: its liquids and danger surfaces, one mesh, view/liquidView.js)
    // the landmarks: tall blocks that stand out of the haze, drawn tinted toward the horizon colour (no fog) once they are too far for their chunk
    let lq = null; const l0x = Math.floor((cam.x - LM_MAX) / WLC), l1x = Math.floor((cam.x + LM_MAX) / WLC), l0z = Math.floor((cam.z - LM_MAX) / WLC), l1z = Math.floor((cam.z + LM_MAX) / WLC);
    for (let j = l0z; j <= l1z; j++) for (let i = l0x; i <= l1x; i++) { const b = map.landmark(i, j); if (!b) continue; const key = (i + 64) * 256 + (j + 64); let m = lmMeshes.get(key); const d = Math.hypot(b.cx - cam.x, b.cz - cam.z);
      if (!m && d < LM_MAX && budget.lm <= 0 && budget.lmU && (!lq || d < lq[1]) && map.inside(b.cx, b.cz)) lq = [key, d, b];       // the nearest one still to make: over frames (below)
      if (!m && d < LM_MAX && budget.lm > 0 && map.inside(b.cx, b.cz)) { budget.lm--; const D = new Builder(); addDressing(tintB(D), { dress: {}, blocks: [b], gate: { x: 1e9, z: 1e9 }, spawn: map.spawn, far: {}, viewFn: map.viewFn, dune: map.dune }, (x, z) => Math.abs(x) < 1e7); const tm = D.mesh(false, undefined); tm.material.dispose(); tm.geometry.computeBoundingBox(); const bb = tm.geometry.boundingBox; m = new T.Mesh(tm.geometry, lmMat(bb.min.y, bb.max.y - bb.min.y)); m.geometry.computeBoundingSphere(); group.add(m); lmMeshes.set(key, m); }
      if (m) m.visible = d > LM_ON && d < LM_MAX + 200; else if (d < LM_MAX && map.inside(b.cx, b.cz)) stats.lmWait++; }       // lmWait: landmarks inside their range still to make (queued, or the one being made)
    if (LJ && (lmMeshes.has(LJ.key) || Math.hypot(LJ.b.cx - cam.x, LJ.b.cz - cam.z) > LM_MAX + 300)) LJ = null;
    if (!LJ && lq) { const B = new Builder(), st = [], b = lq[2], R0 = Math.max(b.rx, b.rz) + 1, pre = []; for (let j = Math.floor((b.cz - R0) / WQ) - 1; j <= Math.floor((b.cz + R0) / WQ) + 1; j++) for (let i = Math.floor((b.cx - R0) / WQ) - 1; i <= Math.floor((b.cx + R0) / WQ) + 1; i++) pre.push(() => mapRead(cellKey(i, j) * 2, () => map.cell(i, j)));
      addDressing(tintB(B), { dress: {}, blocks: [b], gate: { x: 1e9, z: 1e9 }, spawn: map.spawn, far: {}, viewFn: map.viewFn, dune: map.dune }, (x, z) => Math.abs(x) < 1e7, st); LJ = Object.assign(jobOf(B, st, null, lmMk, pre, []), { key: lq[0], b }); }
    if (LJ && budget.lmU && stepMesh(LJ, budget.lmU * GROUND_RATE) >= 0 && LJ.st === 5) { const m = LJ.m, d = Math.hypot(LJ.b.cx - cam.x, LJ.b.cz - cam.z); m.visible = d > LM_ON && d < LM_MAX + 200; group.add(m); lmMeshes.set(LJ.key, m); LJ = null; if (stats.lmWait > 0) stats.lmWait--; }       // a landmark a slice a frame: its mesa rows, packed, its sphere
    for (const [k, m] of lmMeshes) { const i = Math.floor(k / 256) - 64, j = (k % 256) - 64, b = map.landmark(i, j); if (b && Math.hypot(b.cx - cam.x, b.cz - cam.z) > LM_MAX + 600) { group.remove(m); m.geometry.dispose(); m.material.dispose(); lmMeshes.delete(k); } }
    built = 0;
  };
  // a far landmark rises out of the haze: its foot is the fog colour, its upper part keeps its tint, so it stands on the haze band instead of hanging in it
  const lmMat = (y0, h) => { const m = new T.MeshBasicMaterial({ vertexColors: true, fog: true }); m.onBeforeCompile = sh => { sh.uniforms.uY0 = { value: y0 }; sh.uniforms.uH = { value: Math.max(1, h) };
    sh.vertexShader = 'varying float vWY;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWY = (modelMatrix * vec4(transformed, 1.0)).y;');
    sh.fragmentShader = 'uniform float uY0; uniform float uH; varying float vWY;\n' + sh.fragmentShader.replace('#include <fog_fragment>', '#ifdef USE_FOG\n float lt = smoothstep(0.08, 0.75, (vWY - uY0) / uH);\n gl_FragColor.rgb = mix(fogColor, gl_FragColor.rgb, lt * lt * 0.9);\n#endif'); }; return m; };
  const update = cam => {
    if (BIG) { const f = (this_frame = (this_frame + 1) % 3); bigUpdate(cam, f === 1 ? { far: 0, near: 0, nearU: 4000, dress: 0, dressU: 6000, placeU: 4000, lm: 0, lmU: 10000 } : { far: 0, near: 0, nearU: 8000, dress: 0, dressU: 6000, placeU: 4000, farU: 5000, lm: 0 }); return; }       // spread over frames, all counted work (10 units are about a microsecond of a desktop browser): a slice of a fine ground chunk and of a chunk's dressing every frame, far chunks two frames in three, a landmark the third
    let nn = 0, nf = 0, nd = 0;
    for (const c of chunks) {
      const dx = Math.max(0, Math.abs(cam.x - c.cx) - CH / 2), dz = Math.max(0, Math.abs(cam.z - c.cz) - CH / 2), d = Math.sqrt(dx * dx + dz * dz);
      const wantNear = c.nearOn ? d < NEAR_OFF : d < NEAR_ON;
      if (wantNear && !c.near && built < 6) { const N = new Builder(); grid(N, c.x0, c.z0, 2); c.near = meshOf(N, true); group.add(c.near); built++; stats.builtNear++; }       // at most 6 fine meshes are built in one frame
      if (c.near && !wantNear && d > 380) { group.remove(c.near); c.near.geometry.dispose(); c.near = null; }       // a fine mesh far behind the duelist is freed
      c.nearOn = wantNear && !!c.near; if (c.near) c.near.visible = c.nearOn; c.far.visible = !c.nearOn && d < FAR_MAX;
      if (c.dress) c.dress.visible = c.dress.visible ? d < DRESS_OFF : d < DRESS_ON;
      if (c.nearOn) nn++; else if (c.far.visible) nf++; if (c.dress && c.dress.visible) nd++;
    }
    built = 0; stats.near = nn; stats.far = nf; stats.dress = nd;
  };
  // ---- the mountain ring (owner, 28 Nov): near the edge the whole range is drawn, from the foot of the quarter pipe to the back peaks, in 64 m tiles on the chunk grid (16 m cells,
  // the same heights, colours and haze as the ground), made in 512 m blocks of tiles as the camera comes within 4.5 km and dropped past 6 km. A tile where a ground chunk can stand
  // hides while that chunk is drawn (within 500 m of the camera), so the fine ground and the ring never overlap; the tiles beyond the chunks are always there, 1.5 m under the true surface.
  const ringU = { uCamXZ: { value: new T.Vector2(1e7, 1e7) } }, ringBlocks = new Map(); let rmat = null, ringTick = 0;
  const ringBlock = (bi, bj) => {
    const EQ = map.edgeQ, B = new Builder(), tc = [], BS = 8 * CHK; let nt = 0;
    for (let tj = 0; tj < 8; tj++) for (let ti = 0; ti < 8; ti++) {
      const x0 = bi * BS + ti * CHK, z0 = bj * BS + tj * CHK; let lo = 1e9, hi = -1e9; for (let b = 0; b <= 2; b++) for (let a = 0; a <= 2; a++) { const q = EQ(x0 + a * CHK / 2, z0 + b * CHK / 2); if (q < lo) lo = q; if (q > hi) hi = q; }
      if (hi < -30 || lo > 960) continue;
      const cx = x0 + CHK / 2, cz = z0 + CHK / 2, v0 = B.pos.length / 3; grid(B, x0, z0, 16); const v1 = B.pos.length / 3, front = !map.outer(cx, cz);
      for (let v = v0; v < v1; v++) { B.pos[v * 3 + 1] -= 1.5; tc.push(front ? cx : 1e7, front ? cz : 1e7); } nt++;
    }
    if (!nt) return null; const m = B.mesh(false);
    if (!rmat) { rmat = m.material; rmat.flatShading = false; mountainFog(rmat); const prev = rmat.onBeforeCompile, key = rmat.customProgramCacheKey.bind(rmat);
      rmat.onBeforeCompile = sh => { prev(sh); sh.uniforms.uCamXZ = ringU.uCamXZ; sh.vertexShader = 'attribute vec2 tc; uniform vec2 uCamXZ;\n' + sh.vertexShader.replace('#include <project_vertex>', 'vec2 tq = max(abs(uCamXZ - tc) - 32.0, 0.0); if (dot(tq, tq) < 250000.0) transformed.y -= 100000.0;\n#include <project_vertex>'); };
      rmat.customProgramCacheKey = () => key() + 'ring'; rmat.needsUpdate = true; } else { m.material.dispose(); m.material = rmat; }
    m.geometry.setAttribute('tc', new T.Float32BufferAttribute(tc, 2)); m.geometry.computeBoundingSphere(); m.name = 'edgeRing'; return m;
  };
  const ringUpdate = (cam, budget) => {
    if (!BIG || !map.edgeQ || (ringTick++ % 6)) return; const BS = 8 * CHK, R = 4500, bi0 = Math.floor((cam.x - R) / BS), bi1 = Math.floor((cam.x + R) / BS), bj0 = Math.floor((cam.z - R) / BS), bj1 = Math.floor((cam.z + R) / BS);
    for (const [k, m] of ringBlocks) { const bi = Math.floor(k / 4096) - 2048, bj = (k % 4096) - 2048, dx = Math.max(0, Math.abs(cam.x - (bi + 0.5) * BS) - BS / 2), dz = Math.max(0, Math.abs(cam.z - (bj + 0.5) * BS) - BS / 2); if (dx * dx + dz * dz > 6000 * 6000) { if (m) { group.remove(m); m.geometry.dispose(); } ringBlocks.delete(k); } }
    if (map.edgeQ(cam.x, cam.z) < -R - 800) return;       // far from every edge: nothing to make
    let made = 0; for (let bj = bj0; bj <= bj1 && made < budget; bj++) for (let bi = bi0; bi <= bi1 && made < budget; bi++) { const k = (bi + 2048) * 4096 + (bj + 2048); if (ringBlocks.has(k)) continue;
      const dx = Math.max(0, Math.abs(cam.x - (bi + 0.5) * BS) - BS / 2), dz = Math.max(0, Math.abs(cam.z - (bj + 0.5) * BS) - BS / 2); if (dx * dx + dz * dz > R * R) continue;
      const cx = (bi + 0.5) * BS, cz = (bj + 0.5) * BS, q = map.edgeQ(cx, cz); if (q < -420 || q > 1350) { ringBlocks.set(k, null); continue; }       // a block that cannot hold a ring tile
      const m = ringBlock(bi, bj); ringBlocks.set(k, m); if (m) { group.add(m); made++; } }
  };
  group.userData.ring = ringBlocks; group.userData.colour = (x, z, y, nx, ny, nz) => colour(x, z, y, nx, ny, nz);
  ctl.onBeforeRender = (r, sc, cam) => { ringU.uCamXZ.value.set(cam.position.x, cam.position.z); update(cam.position); ringUpdate(cam.position, 1); }; group.add(ctl); group.userData.update = update;
  if (BIG) { for (let k = 0; k < 2; k++) bigUpdate({ x: map.spawn.x, z: map.spawn.z }, { far: 400, near: 40, dress: 40, lm: 40 }); group.userData.bigChunks = bigChunks; group.userData.ringNow = (x, z) => { ringTick = 0; ringUpdate({ x, z }, 400); for (let k = 0; k < 2; k++) bigUpdate({ x, z }, { far: 400, near: 40, dress: 40, lm: 40 }); }; /* (debug: a teleported camera gets its ground and ring at once) */ }
  else update({ x: map.spawn.x, z: map.spawn.z });
  group.userData.tris = tris; group.userData.chunks = BIG ? bigChunks.size : chunks.length;
  return group;
}
