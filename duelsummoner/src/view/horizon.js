// The horizon range (owner, 28 Nov, his tap: keep the 32 km world; the horizon gets grounded far mountains): one unbroken ring of mountains 2 to 3.4 km out (tall enough to stand clear of the hazed land between) that travels with the camera,
// so it reads as the far range of the map from wherever you stand, the way a real range does from a plain. Its shape is the map's own edge range (gen/world/world.js rangeH: the same strata,
// spires or soft table hills), its colours are the ground's own rock and tops (view/openMesh.js colour), lit by the stage's sun and hazed by the stage's fog (layered: the front range keeps
// more colour than the peaks behind it). Its foot starts 40 m under the ground, inside the haze, so it always rises out of the land and never floats. The map's own far landmarks
// (the asset tool's far kits) stand in it, rising out of the second range. Nothing here is solid: the real, solid ring stands 15.6 km out (W.edgeQ, the sim's wall).
import { Builder } from './mapMesh.js';
import { BLOCKS, blockMerged } from './models.js';
import { groundLit } from './engine.js';
import { MOUNTAIN_FACE } from '../data/skyVibe.js';
const T = window.THREE;
// the haze on the far range: the whole height of it reads as one solid hazed shape (never thinning to the sky at its foot), a little paler low down where the air is thicker
function farHaze(mat, base, glow) {
  mat.userData.hzB = { value: base }; if (glow) { GLOW.c.value.copy(glow.c); GLOW.k.value = glow.k; }
  const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey ? mat.customProgramCacheKey.bind(mat) : () => '';
  mat.onBeforeCompile = sh => { if (prev) prev(sh); sh.uniforms.uHzB = mat.userData.hzB; if (glow) { sh.uniforms.uGlowC = GLOW.c; sh.uniforms.uGlowK = GLOW.k; sh.uniforms.uFT = FT; sh.vertexShader = 'attribute float glow; varying float vGlow;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vGlow = glow;'); sh.fragmentShader = 'uniform vec3 uGlowC; uniform float uGlowK; uniform float uFT; varying float vGlow;\n' + sh.fragmentShader.replace(/}\s*$/, ' gl_FragColor.rgb += uGlowC * vGlow * uGlowK * (0.8 + 0.2 * sin(uFT * 0.9 + vWP.x * 0.004 + vWP.z * 0.003));\n}'); } sh.fragmentShader = 'uniform float uHzB;\n' + sh.fragmentShader.replace('0.0, 1.00);', '0.0, mix(0.95, mix(0.4, 0.66, smoothstep(2000.0, 3400.0, fogDepth)), smoothstep(uHzB, uHzB + 45.0, vWP.y)));').replace('float fd = smoothstep(fogNear, fogFar, fogDepth) * mix(1.3, 0.8, clamp(vWP.y / 30.0, 0.0, 1.0));', 'float fd = 1.0;'); };
  mat.customProgramCacheKey = () => key() + 'farhaze' + (glow ? 'g' : '');
}
const FT = { value: 0 }, GLOW = { c: { value: new T.Color() }, k: { value: 0 } };
const R0 = 2000, DEPTH = 1400, NA = 1080, NR = 16;

// map: the big map (rangeH); colour(x, z, y, nx, ny, nz): the ground's colour rule; baseY: the land's level; seed: the run seed; theme: the map theme (far kits)
export function buildHorizon(map, colour, baseY, seed, theme) {
  const LK = Object.assign({}, (theme && theme.edge && theme.edge.look) || {}, theme && theme.storm ? { mist: theme.storm.c, mistA: theme.storm.a, mistH: theme.storm.h, mistY: theme.storm.h * 0.42, mistV: theme.storm.v, mistR: -80 } : {}), night = theme && theme.time === 'night', dusk = theme && theme.time === 'evening';
  const group = new T.Group(); group.name = 'horizonRange';
  if (!map.rangeH) return group;
  const H = new Float32Array((NA + 1) * (NR + 1)), P = (a, r) => { const t = a / NA * Math.PI * 2, rr = R0 + r / NR * DEPTH; return [Math.cos(t) * rr, Math.sin(t) * rr]; };
  const hs = (seed >>> 0) ^ 0x7f4a7c15, hh = (i, j) => { let k = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ hs; k = Math.imul(k ^ (k >>> 13), 1274126177); return ((k ^ (k >>> 16)) >>> 0) / 4294967296; };
  const vn = (x, z) => { const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz), a0 = hh(i, j), a1 = hh(i + 1, j), b0 = hh(i, j + 1), b1 = hh(i + 1, j + 1); return (a0 + (a1 - a0) * ux) * (1 - uz) + (b0 + (b1 - b0) * ux) * uz; };
  const ss = (e0, e1, v) => { const t = Math.max(0, Math.min(1, (v - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  for (let r = 0; r <= NR; r++) for (let a = 0; a <= NA; a++) { const [x, z] = P(a % NA, r), u = r / NR * DEPTH - 150, tr = r / NR; let v = u > 0 ? 1.35 * map.rangeH(x, z, u) : u * 0.3;
    if (u > 0) { const back = ss(0.4, 0.9, tr), n1 = 1 - Math.abs(2 * vn(x / 420, z / 420) - 1), n2 = 1 - Math.abs(2 * vn(x / 170 + 31.7, z / 170 - 12.3) - 1), pk = n1 * n1 * n1 * 0.75 + n2 * n2 * 0.25; v *= 1 - back * (0.55 - 1.25 * pk) - 0.5 * ss(0.88, 1, tr); }       /* the back of the range: summits and saddles, never a level plateau, and its far edge falls away behind the crest (from inside it read as flat grey slabs over the ridge) */
    H[r * (NA + 1) + a] = baseY + v; /* a long rise of foothills out of the haze, then the range */ }
  const at = (a, r) => H[Math.max(0, Math.min(NR, r)) * (NA + 1) + ((a % NA) + NA) % NA];
  const N = (a, r) => { const [x, z] = P(a, r), [xa, za] = P(a + 1, r), [xb, zb] = P(a - 1, r), [xc, zc] = P(a, r + 1), [xd, zd] = P(a, r - 1);
    const ux = xa - xb, uy = at(a + 1, r) - at(a - 1, r), uz = za - zb, vx = xc - xd, vy = at(a, r + 1) - at(a, r - 1), vz = zc - zd; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; } const l = Math.hypot(nx, ny, nz) || 1; void x; void z; return [nx / l, ny / l, nz / l]; };
  const B = new Builder(), NV = [], CV = [], GV = new Float32Array((NA + 1) * (NR + 1)), GL = [], snowC = new T.Color(LK.snowC || 0xf2f6ff), tmp = new T.Color();
  for (let r = 0; r <= NR; r++) for (let a = 0; a <= NA; a++) { const n = N(a, r), [x, z] = P(a % NA, r), y = at(a, r), up = y - baseY; NV.push(n); let c = colour(x, z, up + 11, n[0], n[1], n[2]);
    const avg = (at(a - 2, r) + at(a + 2, r) + at(a, r - 1) + at(a, r + 1)) / 4, gully = Math.max(0, Math.min(1, (avg - y) / 14)), crest = Math.max(0, Math.min(1, (y - avg) / 14)), hi = Math.max(0, Math.min(1, (up - 60) / 260));
    if (LK.snow) { const k = Math.max(0, Math.min(1, (up - LK.snow) / 50)) * Math.max(0.25, Math.min(1, (n[1] - 0.35) / 0.4)); if (k > 0) { tmp.setHex(c).lerp(snowC, k); c = tmp.getHex(); } }       // snow lies on the high ground that is flat enough to hold it
    if (LK.glow) { const w = LK.glowAt === 'crest' ? crest * hi : LK.glowAt === 'peak' ? hi * hi : gully * (0.4 + 0.6 * hi); GV[r * (NA + 1) + a] = Math.min(1, w * 1.6); }       // the map's own light in the rock: ember seams, gold veins, glowing gullies, lit spire tips
    CV.push(c); }
  const V = (a, r) => { const [x, z] = P(a % NA, r); return [x, at(a, r), z]; }, I = (a, r) => r * (NA + 1) + a;
  for (let r = 0; r < NR; r++) for (let a = 0; a < NA; a++) { const A = [a, r], Bq = [a + 1, r], C = [a + 1, r + 1], D = [a, r + 1], tv = (p, q, s) => { B.triV([V(...p), V(...q), V(...s)], [NV[I(...p)], NV[I(...q)], NV[I(...s)]], [CV[I(...p)], CV[I(...q)], CV[I(...s)]]); GL.push(GV[I(...p)], GV[I(...q)], GV[I(...s)]); };
    if (Math.abs(at(a, r) - at(a + 1, r + 1)) < Math.abs(at(a + 1, r) - at(a, r + 1))) { tv(A, Bq, C); tv(A, C, D); } else { tv(A, Bq, D); tv(Bq, C, D); } }       /* (wound to face up in polar order) */
  const m = B.mesh(false); m.material.flatShading = false; farHaze(m.material, baseY - 10, LK.glow ? { c: new T.Color(LK.glow), k: (night ? 1.9 : dusk ? 1.3 : 0.75) * (LK.glowK || 1) } : null); m.geometry.setAttribute('glow', new T.Float32BufferAttribute(GL, 1)); m.material.needsUpdate = true; m.frustumCulled = false; group.add(m);
  // falls: white water down the steepest faces of the front range, the streaks running down (view only)
  if (LK.falls) { let s2 = (seed >>> 0) ^ 0x6a09e667; const rn = () => ((s2 = (Math.imul(s2, 1664525) + 1013904223) >>> 0) / 4294967296); const FB = new T.BufferGeometry(), pos = [], uv = [];
    for (let k = 0; k < LK.falls; k++) { const a = Math.floor((k + 0.2 + 0.6 * rn()) / LK.falls * NA); let best = 0, bi = 1; for (let r = 1; r < NR - 2; r++) { const d = at(a, r + 1) - at(a, r); if (d > best) { best = d; bi = r; } }
      const top = at(a, bi + 1) - 4, bot = Math.max(baseY - 20, at(a, bi) - 30), [x0, z0] = P(a, bi), [x1, z1] = P(a, bi + 1), cx = x0 * 0.55 + x1 * 0.45, cz = z0 * 0.55 + z1 * 0.45, t = a / NA * Math.PI * 2, w = 14 + rn() * 22, tx = -Math.sin(t) * w / 2, tz = Math.cos(t) * w / 2, back = 1.5;
      const bx = cx + Math.cos(t) * back * 30, bz = cz + Math.sin(t) * back * 30;       // the top sits back on the crest, the foot out at the base: the ribbon leans on the face
      pos.push(bx - tx, top, bz - tz, bx + tx, top, bz + tz, cx + tx, bot, cz + tz, bx - tx, top, bz - tz, cx + tx, bot, cz + tz, cx - tx, bot, cz - tz); const L = (top - bot) / w; uv.push(0, L, 1, L, 1, 0, 0, L, 1, 0, 0, 0); }
    FB.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); FB.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    const fm = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, fog: true, uniforms: Object.assign(T.UniformsUtils.clone(T.UniformsLib.fog), { uC: { value: new T.Color(LK.fallsC || 0xf4fbff) }, uT: FT, uA: { value: LK.fallsA || 0.8 } }),
      vertexShader: 'varying vec2 vU; varying float vY;\n#include <fog_pars_vertex>\nvoid main() { vU = uv; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); vY = position.y; gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
      fragmentShader: 'uniform vec3 uC; uniform float uT; uniform float uA; varying vec2 vU; varying float vY;\n#include <fog_pars_fragment>\nfloat h(float n) { return fract(sin(n) * 43758.5453); }\nvoid main() { float col = floor(vU.x * 9.0); float sp = 0.35 + 0.4 * h(col); float st = fract(vU.y * 0.9 + uT * sp + h(col + 3.0)); float streak = smoothstep(0.0, 0.25, st) * (1.0 - smoothstep(0.55, 1.0, st)); float edge = smoothstep(0.0, 0.18, vU.x) * smoothstep(1.0, 0.82, vU.x); float foot = smoothstep(0.0, 0.6, vU.y); gl_FragColor = vec4(uC, uA * edge * (0.45 + 0.55 * streak) * foot);\n#ifdef USE_FOG\n float fd = smoothstep(fogNear, fogFar, fogDepth); gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, min(fd, 0.5));\n#endif\n}' });
    const fmesh = new T.Mesh(FB, fm); fmesh.frustumCulled = false; fmesh.renderOrder = 3; group.add(fmesh); }
  // mist: a slow drifting band of cloud in the valley between the front range and the peaks behind, so the ranges read one behind the other
  if (LK.mist) { const R = R0 + (LK.mistR !== undefined ? LK.mistR : 330), Hm = LK.mistH || 70, cyl = new T.CylinderGeometry(R, R + 60, Hm, 180, 1, true), cv = document.createElement('canvas'); cv.width = 512; cv.height = 64; const g = cv.getContext('2d'); let s3 = (seed >>> 0) ^ 0x3c6ef372; const rn = () => ((s3 = (Math.imul(s3, 1664525) + 1013904223) >>> 0) / 4294967296);
    for (let k = 0; k < 90; k++) { const x = rn() * 512, y = 22 + rn() * 22, r = 14 + rn() * 30, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,0.32)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); for (const ox of [-512, 0, 512]) { g.fillStyle = gr; g.save(); g.translate(ox, 0); g.fillRect(x - r, y - r, r * 2, r * 2); g.restore(); } }
    const tex = new T.CanvasTexture(cv); tex.wrapS = T.RepeatWrapping; tex.repeat.set(6, 1); const mm = new T.MeshBasicMaterial({ map: tex, color: LK.mist, transparent: true, opacity: LK.mistA || 0.6, depthWrite: false, side: T.DoubleSide, fog: false });
    const mist = new T.Mesh(cyl, mm); mist.position.y = baseY + (LK.mistY || 70); mist.frustumCulled = false; mist.renderOrder = 2; group.add(mist); group.userData.mist = tex; group.userData.mistV = LK.mistV || 1; }
  // the map's far landmarks, standing in the second range
  const kinds = theme ? [...(theme.far || []), ...(theme.farRange ? [theme.farRange] : [])].filter(k => BLOCKS[k]) : [], list = [];
  if (kinds.length) {
    let s = (seed >>> 0) ^ 0x2c1b3c6d; const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
    for (let i = kinds.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
    const mat = new T.MeshLambertMaterial({ vertexColors: true }); groundLit(mat, 1); farHaze(mat, baseY - 10); const a0 = rnd() * Math.PI * 2, n = kinds.length, sz = new T.Vector3();
    for (let k = 0; k < n; k++) {
      const geo = blockMerged(BLOCKS[kinds[k]]).clone(); geo.computeBoundingBox(); const bb = geo.boundingBox; bb.getSize(sz); if (Math.max(sz.x, sz.z) > sz.y * 1.6) continue;       /* a long low one (a mesa city, an aqueduct, a range piece) never reads out here: behind the crest only its level top showed over the ridge as a grey slab, and in the foothills it hung in the haze */
      const t = a0 + k * (Math.PI * 2 / n) + (rnd() - 0.5) * 0.4, rr = R0 + 420 + rnd() * 300, x = Math.cos(t) * rr, z = Math.sin(t) * rr;
      const h = 220 + rnd() * 100, sc = h / Math.max(1, sz.y), ai = Math.round(t / (Math.PI * 2) * NA), ri = Math.round((rr - R0) / DEPTH * NR); let lo = 1e9; void ai; void ri;
      { const yw = Math.atan2(-x, -z), cy = Math.cos(yw), sy = Math.sin(yw); for (let i = 0; i <= 6; i++) for (let j = 0; j <= 6; j++) { const lx = (bb.min.x + (bb.max.x - bb.min.x) * i / 6) * sc, lz = (bb.min.z + (bb.max.z - bb.min.z) * j / 6) * sc, wx = x + lx * cy + lz * sy, wz = z - lx * sy + lz * cy, ta = Math.atan2(wz, wx), ra = Math.hypot(wx, wz); lo = Math.min(lo, at(Math.round(((ta / (Math.PI * 2)) % 1 + 1) % 1 * NA), Math.floor((ra - R0) / DEPTH * NR)), at(Math.round(((ta / (Math.PI * 2)) % 1 + 1) % 1 * NA), Math.ceil((ra - R0) / DEPTH * NR))); } }       // the lowest ground under the whole of its footprint (every leg and corner, not just its middle), so no part of it stands over a valley in the air
      const o = new T.Mesh(geo, mat); o.scale.setScalar(sc); o.position.set(x, lo - bb.min.y * sc - h * 0.42, z); o.rotation.y = Math.atan2(-x, -z); o.frustumCulled = false; group.add(o);       // faces the middle; nearly a fifth of it in the rock
      list.push({ kind: kinds[k], deg: Math.round(((t % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) * 57.3), h: Math.round(h) });
    }
  }
  // the great face carved into the front range, between two landmarks, looking at the middle of the map (data/skyVibe.js MOUNTAIN_FACE): a stepped rock massif rising out of the foothills with shoulders
  // falling away each side, the face cut into its front: a brow over deep dark sockets, a long nose, cheekbones, a set mouth, a beard in bands, a crown of rock spires; its eyes burn after sundown.
  // Every box is shaded by the way its faces turn (tops lit, sides darker, undersides darkest), so the carving reads from 2 km in flat light.
  const FC = theme && MOUNTAIN_FACE[theme.id];
  if (FC) { let s4 = (seed >>> 0) ^ 0x51ed270b; const rf = () => ((s4 = (Math.imul(s4, 1664525) + 1013904223) >>> 0) / 4294967296);
    const hz = (theme && theme.now && theme.now.sky && theme.now.sky[1]) || 0xe8d6b0, eyesK = theme && theme.now && theme.now.eyes !== undefined ? theme.now.eyes : night ? 1 : dusk ? 1 : 0;
    const mixC = (c, h2, t2) => { const m = sft => Math.round(((c >> sft) & 255) * (1 - t2) + ((h2 >> sft) & 255) * t2); return (m(16) << 16) | (m(8) << 8) | m(0); }, kC = (c, k) => { const m = sft => Math.min(255, Math.round(((c >> sft) & 255) * k)); return (m(16) << 16) | (m(8) << 8) | m(0); };
    const pick = (v, i) => (Array.isArray(v) ? v[i % v.length] : v) || 0, Bf = new Builder(), Be = new Builder(), Bd = new Builder();
    // one carved head at angle t, S metres a unit; blank: the smooth uncarved stone of a face never cut; lamp: its eyes burn now
    const carve = (t, S, idx, blank, lamp, eyeB, haloB) => {
      const rr = R0 + 320, fx = -Math.cos(t), fz = -Math.sin(t), rx = -fz, rz = fx, cx = Math.cos(t) * rr, cz = Math.sin(t) * rr;
      let lo = 1e9; for (let i = -24; i <= 24; i += 3) for (let j = -16; j <= 2; j += 3) { const wx = cx + (rx * i + fx * j) * S, wz = cz + (rz * i + fz * j) * S, ta = Math.atan2(wz, wx), ra = Math.hypot(wx, wz); lo = Math.min(lo, at(Math.round(((ta / (Math.PI * 2)) % 1 + 1) % 1 * NA), Math.max(0, Math.round((ra - R0) / DEPTH * NR)))); }
      const rock = colour(cx, cz, 220, fx * 0.6, 0.8, fz * 0.6), lit = kC(rock, 1.16), mid = rock, dark = kC(rock, 0.42);       // the carving is the range's own rock: lit faces, the rock, the shadow in the cuts
      const y0 = lo - 3 * S, Wp = (u, y, w) => [cx + (rx * u + fx * w) * S, y0 + y * S, cz + (rz * u + fz * w) * S];
      const box = (B, u0, u1, ya, yb, w0, w1, col0, glow) => { const col = glow ? col0 : mixC(kC(col0, night ? (FC.row ? 0.5 : 0.34) : dusk ? 0.78 : 1), night ? 0x1c2448 : hz, night ? 0.3 : 0.3), c = [Wp(u0, ya, w0), Wp(u1, ya, w0), Wp(u1, ya, w1), Wp(u0, ya, w1), Wp(u0, yb, w0), Wp(u1, yb, w0), Wp(u1, yb, w1), Wp(u0, yb, w1)], F = [fx, 0, fz], Rr = [rx, 0, rz], k = glow ? [1, 1, 1, 1, 1] : [1.12, 1.0, 0.74, 0.74, 0.55];
        B.quad(c[4], c[5], c[6], c[7], [0, 1, 0], kC(col, k[0])); B.quad(c[3], c[2], c[6], c[7], F, kC(col, k[1])); B.quad(c[0], c[3], c[7], c[4], [-Rr[0], 0, -Rr[2]], kC(col, k[2])); B.quad(c[1], c[2], c[6], c[5], Rr, kC(col, k[3])); B.quad(c[0], c[1], c[5], c[4], [-F[0], 0, -F[2]], kC(col, k[4])); B.quad(c[0], c[1], c[2], c[3], [0, -1, 0], kC(col, 0.45)); };
      // the massif: stepped strata, widest at the foot, the shoulders falling away to both sides in ledges
      for (let i = 0; i < 10; i++) { const hw = 24 - i * 2 + rf() * 3, du = (rf() - 0.5) * 3, top = 2 + i * 2.9 + rf() * 2, col = kC(rock, 0.92 + rf() * 0.14); box(Bf, du - hw, du + hw, -3, top, -22 + rf() * 4, -1.6 - rf() * 1.4, col); }       // the massif: rough strata of the range's own rock, each a little off the last
      for (const sd of [-1, 1]) for (let i = 0; i < 7; i++) { const a = 11 + i * 2.4 + rf() * 1.5, wdt = 2 + rf() * 2.5, top = 28 - i * 3.4 + rf() * 5; box(Bf, sd < 0 ? -a - wdt : a, sd < 0 ? -a : a + wdt, -3, top, -10 - rf() * 6, -0.6 - rf() * 2.4, kC(rock, 0.9 + rf() * 0.2)); }       // crags and spires falling away down both shoulders
      if (FC.halo && !blank && haloB) {       // the sun disc carved behind the hood (map design v4): a slab-cut disc, sixteen stone rays long and short by turns, a key-pattern ring of old gold that the bells light
        const H = FC.halo, r = H.r, cy = H.y, Fn = [fx, 0, fz], P = (rad, a) => [Math.cos(a) * rad, cy + Math.sin(a) * rad], tone = (c, k) => mixC(kC(c, (night ? (FC.row ? 0.5 : 0.34) : dusk ? 0.78 : 1) * k), night ? 0x1c2448 : hz, 0.3);
        const seg = (B, r0, r1, a0, a1, w, col) => { const p0 = P(r0, a0), p1 = P(r1, a0), p2 = P(r1, a1), p3 = P(r0, a1); B.quad(Wp(p0[0], p0[1], w), Wp(p1[0], p1[1], w), Wp(p2[0], p2[1], w), Wp(p3[0], p3[1], w), Fn, col); };
        const NS = 32, TAU = Math.PI * 2;
        for (let i = 0; i < NS; i++) { const a0 = i / NS * TAU, a1 = (i + 1) / NS * TAU; seg(Bf, 0, r * 0.55, a0, a1, -0.75, tone(H.stone, 0.96 + 0.08 * rf())); seg(Bf, r * 0.55, r, a0, a1, -0.75, tone(H.stone, (i & 1 ? 0.9 : 1.02) + 0.06 * rf())); }       // the disc, cut in blocks
        for (let i = 0; i < (H.rays || 16); i++) { const n = H.rays || 16, a = i / n * TAU, hw = TAU / n * 0.22, L = i & 1 ? 1.16 : 1.32; seg(Bf, r * 0.98, r * L, a - hw, a + hw * 0.6, -0.8, tone(H.stone, 1.08)); seg(Bf, r * L, r * (L + 0.04), a - hw * 0.5, a + hw * 0.3, -0.8, tone(H.stone, 1.18)); }       // the stone rays, long and short by turns, a lit edge on each tip
        for (let i = 0; i < NS; i++) { const a0 = i / NS * TAU, a1 = (i + 1) / NS * TAU; seg(haloB, r * 0.69, r * 0.73, a0, a1, -0.6, H.lit); seg(haloB, r * 0.91, r * 0.95, a0, a1, -0.6, H.lit);       // the two gold lines
          const am = (a0 + a1) / 2, tw = (a1 - a0) * 0.22; if (i & 1) seg(haloB, r * 0.73, r * 0.86, am - tw, am + tw, -0.6, H.lit); else seg(haloB, r * 0.78, r * 0.91, am - tw, am + tw, -0.6, H.lit); }       // the key teeth, locking between the lines
      }
      if (blank) {       // the face never cut: a smooth dressed head of stone, rounded in courses, no brow, no eyes, no mouth
        for (let k = 0; k < 9; k++) { const y = -1 + k * 2.6, hw = 9.6 * Math.sqrt(Math.max(0.05, 1 - ((y - 10) / 13) * ((y - 10) / 13))); box(Bf, -hw, hw, y, y + 2.6, -3, 0.2 + 0.5 * Math.sqrt(Math.max(0, hw / 9.6)), kC(mid, k & 1 ? 1.02 : 1.08)); }
        return { lo, y0 }; }
      box(Bf, -10, 10, -2, 22, -3, -0.4, kC(rock, 1.06));       // the face plane, dressed smoother than the rock round it
      for (let k = 0; k < 4; k++) box(Bf, -9.5 + k * 0.4, 9.5 - k * 0.4, 16 + k * 1.4, 17.4 + k * 1.4, -0.4, 0.5 - k * 0.15, k & 1 ? kC(lit, 0.93) : lit);       // the forehead in courses
      box(Bf, -8.6, 8.6, 12.9, 13.8, -0.4, 2.2, kC(dark, 0.8));       // its shadow line
      for (const sd of [-1, 1]) { const a0 = sd < 0 ? -7.2 : 1.6, a1 = sd < 0 ? -1.6 : 7.2;
        box(Bf, a0, a1, 10.2, 12.9, -0.4, 0.05, kC(dark, 0.55));       // the deep sockets
        box(eyeB ? eyeB : lamp ? Be : Bd, a0 + 1.0, a1 - 1.0, 11.0, 12.2, 0.05, 0.4, eyeB || lamp ? FC.eye : kC(dark, 0.4), eyeB || lamp);       // the eyes: dark stone by day, burning after sundown (in a row each face's eyes are their own mesh, so the bells can kindle them one by one)
        box(Bf, sd < 0 ? -8.8 : 4.4, sd < 0 ? -4.4 : 8.8, 7.6, 10.2, -0.4, 1.5, lit); box(Bf, sd < 0 ? -8.6 : 4.0, sd < 0 ? -4.0 : 8.6, 5.0, 7.6, -0.4, 0.7, kC(mid, 0.82)); }       // the cheekbones and the hollows under them
      box(Bf, -1.5, 1.5, 6.4, 13.8, -0.4, 2.6, lit); box(Bf, -2.4, 2.4, 5.4, 7.0, -0.4, 3.6, kC(lit, 0.97)); box(Bf, -2.0, -0.6, 5.0, 5.6, 2.0, 3.0, kC(dark, 0.5)); box(Bf, 0.6, 2.0, 5.0, 5.6, 2.0, 3.0, kC(dark, 0.5));       // the nose and its nostrils
      box(Bf, -5.5, 5.5, 4.2, 5.0, -0.4, 1.6, lit); box(Bf, -5, 5, 3.3, 4.2, -0.4, 0.1, kC(dark, 0.5)); box(Bf, -5.8, 5.8, 2.2, 3.3, -0.4, 1.4, kC(lit, 0.9));       // the lips and the shut mouth
      if (pick(FC.beard, idx)) for (let k = 0; k < 6; k++) box(Bf, -6.2 + k * 0.7, 6.2 - k * 0.7, -3 - k * 1.5, 2.2 - k * 1.5, -0.4, 1.6 - k * 0.12, k & 1 ? kC(mid, 0.85) : lit);       // the beard in bands, its foot in the foothills
      const crown = pick(FC.crown, idx); for (let k = 0; k < crown; k++) { const u = -8 + k * 16 / Math.max(1, crown - 1), hh = k === (crown >> 1) ? 12 : 8; for (let j = 0; j < 5; j++) box(Bf, u - 1.8 + j * 0.34, u + 1.8 - j * 0.34, 22.6 + j * hh / 5, 22.6 + (j + 1) * hh / 5, -2.6, 0.1 - j * 0.25, j & 1 ? mid : lit); }       // the crown: rock spires
      box(Bf, -10.6, 10.6, 21.4, 23, -3.2, 0.9, kC(lit, 1.04)); box(Bf, -10.2, 10.2, 21.0, 21.4, -3, 0.7, kC(dark, 0.7));       // the crown's band and its shadow
      return { lo, y0 }; };
    const deg = t => Math.round(((t % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) * 57.3);
    if (FC.row) {       // a row of heads along one stretch of the ridge (the desert: four sealers and the fifth face left blank, the sun rising and setting behind the blank one)
      const R = FC.row, n = R.n || 5, mid0 = (n - 1) / 2, lamps = Math.round(eyesK * (n - (R.blank !== undefined ? 1 : 0)) + 0.01); let lit3 = 0;
      const EB = [];
      for (let k = 0; k < n; k++) { const t = (R.az0 + (k - mid0) * R.step) * Math.PI / 180, blank = k === R.blank, order = R.kindle ? R.kindle.indexOf(k) : k, lamp = !blank && order >= 0 && order < lamps, eb = !blank && order >= 0 ? new Builder() : null, hb = eb && FC.halo ? new Builder() : null; if (lamp) lit3++; if (eb) EB.push({ B: eb, H: hb, order, base: lamp ? 1 : 0.12 }); carve(t, FC.h / 27, k, blank, lamp, eb, hb); list.push({ kind: blank ? 'blank face' : 'face', deg: deg(t), h: FC.h }); }
      void lit3; EB.sort((a, b) => a.order - b.order);
      const mk = B => { const m = new T.MeshBasicMaterial({ vertexColors: true, fog: false }), me = new T.Mesh(B.mesh(false).geometry, m); me.frustumCulled = false; group.add(me); return m; };
      const G0 = FC.halo ? [((FC.halo.gold >> 16) & 255) / Math.max(1, (FC.halo.lit >> 16) & 255), ((FC.halo.gold >> 8) & 255) / Math.max(1, (FC.halo.lit >> 8) & 255), (FC.halo.gold & 255) / Math.max(1, FC.halo.lit & 255)] : [0, 0, 0];
      const F4 = EB.map(e => ({ eye: mk(e.B), halo: e.H ? mk(e.H) : null, base: e.base, ve: e.base, vh: 0 }));
      const paint = (f, ve, vh) => { f.eye.color.setScalar(ve); if (f.halo) f.halo.color.setRGB(G0[0] + (1 - G0[0]) * Math.min(1, vh) + 0.4 * Math.max(0, vh - 1), G0[1] + (1 - G0[1]) * Math.min(1, vh), G0[2] + (1 - G0[2]) * Math.min(1, vh)); };       // a halo at 0 is old gold, at 1 burning
      for (const f of F4) paint(f, f.ve, f.vh);
      // the bells (map design v4 kindle rules, data/skyVibe.js): toll n lights the sealer kindle order[n-1], from the far end toward the blank face; 'flare' glows and falls back, 'hold' stays lit;
      // on the fifth (the hush) everything drops to low, then breathes back over back s; the black sun's ring steps up with each toll. Every change ramps (never a flash); reduce motion keeps the ramps, not the flares
      const BS = { n: 0, was: 0, last: -99, hushed: false, back: 0, t: -1, flare: [0, 0, 0, 0], sun: -1 };
      group.userData.bell = (bell, hush, now, still, K, ring) => {
        const dt = BS.t < 0 ? 0 : Math.min(0.1, Math.max(0, now - BS.t)); BS.t = now; if (!K) K = { mode: 'flare', eyes: [eyesK, eyesK], halo: [0.1, 0.8], decay: 1.5, low: 0.05, ramp: 0.4, back: 1 };
        if (bell > 0.8 && BS.was <= 0.8 && !hush) { if (BS.n < F4.length) BS.flare[BS.n] = 1; BS.n = Math.min(F4.length, BS.n + 1); BS.last = now; } BS.was = bell;
        if (hush) { BS.hushed = true; BS.back = 0; } else if (BS.hushed) { BS.hushed = false; BS.n = 0; BS.back = K.back || 1; BS.flare = [0, 0, 0, 0]; }
        if (now - BS.last > 20) BS.n = 0;
        const up = dt / Math.max(0.25, K.ramp || 0.4), down = dt / Math.max(0.25, K.decay || K.ramp || 0.4), backK = BS.back > 0 ? dt / BS.back : 1;
        for (let k = 0; k < F4.length; k++) { const f = F4[k], on = k < BS.n, fl = BS.flare[k];
          let te, th; if (hush) { te = K.low; th = K.low; } else if (K.mode === 'hold') { te = on ? K.eyes[1] : K.eyes[0]; th = on ? K.halo[1] : K.halo[0]; } else { te = K.eyes[0] + (K.eyes[1] - K.eyes[0]) * fl; th = K.halo[0] + (K.halo[1] - K.halo[0]) * fl * (still ? 0.6 : 1); }
          if (fl > 0 && K.mode !== 'hold') BS.flare[k] = Math.max(0, fl - down);
          const rate = hush ? up : BS.back > 0 && !on ? backK * 2 : up; f.ve += Math.max(-rate * 2, Math.min(rate * 2, te - f.ve)); f.vh += Math.max(-rate * 2, Math.min(rate * 2, th - f.vh)); paint(f, f.ve, f.vh); }
        if (BS.back > 0) BS.back = Math.max(0, BS.back - dt);
        if (ring && K.sun) { const ts = hush ? K.sun.low : K.sun.base + K.sun.step * BS.n; BS.sun = BS.sun < 0 ? ts : BS.sun + Math.max(-up, Math.min(up, ts - BS.sun)); ring(BS.sun); } };
    }
    else { const n0 = Math.max(1, list.length), t = (list.length ? list[0].deg / 57.3 : rf() * Math.PI * 2) + Math.PI / n0 + (rf() - 0.5) * 0.2; carve(t, FC.h / 27, 0, false, eyesK > 0); list.push({ kind: 'face', deg: deg(t), h: FC.h }); }
    const fm = new T.MeshBasicMaterial({ vertexColors: true, fog: false }); for (const B of [Bf, Bd]) { const face = new T.Mesh(B.mesh(false).geometry, fm); face.frustumCulled = false; group.add(face); }
    const em = new T.MeshBasicMaterial({ vertexColors: true, fog: false }); const eyes = new T.Mesh(Be.mesh(false).geometry, em); eyes.frustumCulled = false; group.add(eyes); }
  group.userData.list = list; group.userData.follow = cam => { group.position.x = cam.x; group.position.z = cam.z; const still = document.body.classList.contains('rm'); if (!still) { FT.value = performance.now() / 1000; if (group.userData.mist) group.userData.mist.offset.x = FT.value * 0.0016 * group.userData.mistV; }       /* (reduce motion: the falls, the glow and the mist hold still) */ const q = map.edgeQ ? map.edgeQ(cam.x, cam.z) : -1e9, t = Math.max(0, Math.min(1, (q + 4200) / 800)), k = t * t * (3 - 2 * t); group.position.y = -700 * k; group.visible = k < 1; };       // within about 4 km of the real ring (drawn by view/openMesh.js) the horizon range sinks away below the land, so near the edge only the real mountains stand
  return group;
}
