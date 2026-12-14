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
const R0 = 2000, DEPTH = 1400, NA = 1080, NR = 16, TAU = Math.PI * 2, D2R = Math.PI / 180;
// the carved faces' frames (data/skyVibe.js MOUNTAIN_FACE), in units: a row is a carved cliff of heads L apart at rr metres out (the row's step sets the unit), end crags
// crag wide, the forecourt foot units under the frame's level, the cliff's crest at top at the ends and rise more over the middle, each head's round recess disc in radius round
// discY cut back to recess, the heads at head of their first size; a single face stands rr out at k of its old size
const TEMPLE = { rr: 2200, L: 48, crag: 14, foot: 24, top: 46, rise: 10, disc: 23.6, discY: 12, recess: -9, head: 1.1 }, SINGLE = { rr: 2130, k: 0.75 };

// map: the big map (rangeH); colour(x, z, y, nx, ny, nz): the ground's colour rule; baseY: the land's level; seed: the run seed; theme: the map theme (far kits)
export function buildHorizon(map, colour, baseY, seed, theme) {
  const LK = Object.assign({}, (theme && theme.edge && theme.edge.look) || {}, theme && theme.storm ? { mist: theme.storm.c, mistA: theme.storm.a, mistH: theme.storm.h, mistY: theme.storm.h * 0.42, mistV: theme.storm.v, mistR: -80 } : {}), night = theme && theme.time === 'night', dusk = theme && theme.time === 'evening';
  const group = new T.Group(); group.name = 'horizonRange';
  if (!map.rangeH) return group;
  const H = new Float32Array((NA + 1) * (NR + 1)), P = (a, r) => { const t = a / NA * Math.PI * 2, rr = R0 + r / NR * DEPTH; return [Math.cos(t) * rr, Math.sin(t) * rr]; };
  const hs = (seed >>> 0) ^ 0x7f4a7c15, hh = (i, j) => { let k = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ hs; k = Math.imul(k ^ (k >>> 13), 1274126177); return ((k ^ (k >>> 16)) >>> 0) / 4294967296; };
  const vn = (x, z) => { const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz), a0 = hh(i, j), a1 = hh(i + 1, j), b0 = hh(i, j + 1), b1 = hh(i + 1, j + 1); return (a0 + (a1 - a0) * ux) * (1 - uz) + (b0 + (b1 - b0) * ux) * uz; };
  const ss = (e0, e1, v) => { const t = Math.max(0, Math.min(1, (v - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  // the plans first, so the range can be shaped round them: the far landmarks' seeded places (drawn further down, once the range stands) and the carved faces
  // (data/skyVibe.js MOUNTAIN_FACE). The faces stand at the foot of the range, never behind its front ridge: in front of them the range is quarried away to a
  // forecourt under the land, and behind a temple front it is built up over the cornice, so the carving is the mountain's own front (owner, 14 Dec: "it must be
  // mapped to the mountain in a realistic lore way ... no slop or clipping"). A far landmark never stands in the carving.
  const kinds = theme ? [...(theme.far || []), ...(theme.farRange ? [theme.farRange] : [])].filter(k => BLOCKS[k]) : [], list = [], kitPlan = [];
  if (kinds.length) {
    let s = (seed >>> 0) ^ 0x2c1b3c6d; const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
    for (let i = kinds.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
    const a0 = rnd() * Math.PI * 2, n = kinds.length, sz = new T.Vector3();
    for (let k = 0; k < n; k++) {
      const geo = blockMerged(BLOCKS[kinds[k]]).clone(); geo.computeBoundingBox(); const bb = geo.boundingBox; bb.getSize(sz); if (Math.max(sz.x, sz.z) > sz.y * 1.6) continue;       /* a long low one (a mesa city, an aqueduct, a range piece) never reads out here: behind the crest only its level top showed over the ridge as a grey slab, and in the foothills it hung in the haze */
      const t = a0 + k * (Math.PI * 2 / n) + (rnd() - 0.5) * 0.4, rr = R0 + 420 + rnd() * 300, h = 220 + rnd() * 100;
      kitPlan.push({ kind: kinds[k], geo, bb, t, rr, h, sc: h / Math.max(1, sz.y) }); }
  }
  const FC = theme && MOUNTAIN_FACE[theme.id], deg = t => Math.round(((t % TAU) + TAU) % TAU * 57.3);
  let s4 = (seed >>> 0) ^ 0x51ed270b; const rf = () => ((s4 = (Math.imul(s4, 1664525) + 1013904223) >>> 0) / 4294967296);
  let FP = null;       // the faces' plan: their angles, S metres a unit, the frame's level y0, the span they take, the radius the range is cut back to and the one it is built up from
  if (FC && FC.row) { const R = FC.row, n = R.n || 5, mid0 = (n - 1) / 2, S = TEMPLE.rr * R.step * D2R / TEMPLE.L, foot = baseY - 4, y0 = foot + TEMPLE.foot * S, ts = [];
    for (let k = 0; k < n; k++) ts.push((R.az0 + (k - mid0) * R.step) * D2R);
    const half = (TEMPLE.L / 2 + TEMPLE.crag) * S / TEMPLE.rr;
    FP = { row: true, ts, S, rr: TEMPLE.rr, foot, y0, t0: ts[0] - half, t1: ts[n - 1] + half, cutR: TEMPLE.rr + 6.8 * S, raiseR: TEMPLE.rr + 14 * S,
      blank: R.blank !== undefined ? ts[R.blank] : null, blankHalf: (TEMPLE.L / 2 - 3) * S / TEMPLE.rr, sight: (y0 + 11 * S - baseY) / (TEMPLE.rr + 2 * S) };
    const c0 = (ts[0] + ts[n - 1]) / 2, h0 = (ts[n - 1] - ts[0]) / 2 + half; FP.topAt = ta => { const x = Math.min(1, Math.abs(wrap(ta - c0)) / h0); return TEMPLE.top + TEMPLE.rise * (1 - x * x); }; }       /* the crest: highest over the middle of the row, falling off to its ends */       /* sight: the slope of the line from the eye over the blank niche's wall: behind that face the land stays under it, so the sun sets into a clean notch, never behind a row of teeth */
  else if (FC) { const n0 = Math.max(1, kitPlan.length), t = (kitPlan.length ? deg(kitPlan[0].t) / 57.3 : rf() * TAU) + Math.PI / n0 + (rf() - 0.5) * 0.2, S = FC.h / 27 * SINGLE.k, foot = baseY - 4, half = 31 * S / SINGLE.rr;
    FP = { row: false, ts: [t], S, rr: SINGLE.rr, foot, y0: foot + 6 * S, t0: t - half, t1: t + half, cutR: SINGLE.rr + 3 * S, raiseR: Infinity, blank: null }; }       // a single face: between two landmarks as before, at the foot of the range now
  const wrap = d => d - Math.round(d / TAU) * TAU, spanOff = t => (FP ? Math.max(0, Math.abs(wrap(t - (FP.t0 + FP.t1) / 2)) - (FP.t1 - FP.t0) / 2) : 1);       // radians outside the faces' span (0 inside it)
  if (FP) for (const K of kitPlan) { const c = (FP.t0 + FP.t1) / 2, hw = (FP.t1 - FP.t0) / 2 + 3 * D2R, d = wrap(K.t - c); if (Math.abs(d) < hw) K.t = c + (d < 0 ? -hw : hw); }
  for (let r = 0; r <= NR; r++) for (let a = 0; a <= NA; a++) { const [x, z] = P(a % NA, r), u = r / NR * DEPTH - 150, tr = r / NR; let v = u > 0 ? 1.35 * map.rangeH(x, z, u) : u * 0.3;
    if (u > 0) { const back = ss(0.4, 0.9, tr), n1 = 1 - Math.abs(2 * vn(x / 420, z / 420) - 1), n2 = 1 - Math.abs(2 * vn(x / 170 + 31.7, z / 170 - 12.3) - 1), pk = n1 * n1 * n1 * 0.75 + n2 * n2 * 0.25; v *= 1 - back * (0.55 - 1.25 * pk) - 0.5 * ss(0.88, 1, tr); }       /* the back of the range: summits and saddles, never a level plateau, and its far edge falls away behind the crest (from inside it read as flat grey slabs over the ridge) */
    let y = baseY + v; /* a long rise of foothills out of the haze, then the range */
    if (FP) { const ta = a / NA * TAU, w = 1 - ss(0, 4 * D2R, spanOff(ta)); if (w > 0) { const rr = R0 + tr * DEPTH;
      if (rr < FP.cutR) y += (Math.min(y, FP.foot - 6) - y) * w;       // quarried away in front of the faces: their forecourt, under the land
      else { const bw = FP.blank === null ? 1 : ss(FP.blankHalf * 0.8, FP.blankHalf * 1.25, Math.abs(wrap(ta - FP.blank))), y1 = y;
        if (bw < 1) y += (Math.min(y1, baseY + rr * FP.sight - 2 * FP.S) - y1) * w * (1 - bw);
        if (rr >= FP.raiseR) { const pk = vn(x / 260 + 7.1, z / 260 - 3.3), up = FP.y0 + (FP.topAt(ta) - 3) * FP.S + (8 * vn(x / 90, z / 90) + (28 + 52 * pk * pk) * ss(0, 0.45, (rr - FP.raiseR) / DEPTH)) * FP.S * (1 - 0.6 * ss(0.85, 1, tr));       /* the mountain goes on up behind the carving to summits and saddles of its own, so its real ridge stands over the cliff */ y += (Math.max(y1, up) - y1) * w * bw; } } } }       // behind a temple front the range stands over its cornice; behind the blank face it stays low, the sky open for the sun
    H[r * (NA + 1) + a] = y; }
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
  // the map's far landmarks, standing in the second range (their places planned above)
  if (kitPlan.length) {
    const mat = new T.MeshLambertMaterial({ vertexColors: true }); groundLit(mat, 1); farHaze(mat, baseY - 10);
    for (const K of kitPlan) {
      const { geo, bb, t, rr, h, sc } = K, x = Math.cos(t) * rr, z = Math.sin(t) * rr; let lo = 1e9;
      { const yw = Math.atan2(-x, -z), cy = Math.cos(yw), sy = Math.sin(yw); for (let i = 0; i <= 6; i++) for (let j = 0; j <= 6; j++) { const lx = (bb.min.x + (bb.max.x - bb.min.x) * i / 6) * sc, lz = (bb.min.z + (bb.max.z - bb.min.z) * j / 6) * sc, wx = x + lx * cy + lz * sy, wz = z - lx * sy + lz * cy, ta = Math.atan2(wz, wx), ra = Math.hypot(wx, wz); lo = Math.min(lo, at(Math.round(((ta / (Math.PI * 2)) % 1 + 1) % 1 * NA), Math.floor((ra - R0) / DEPTH * NR)), at(Math.round(((ta / (Math.PI * 2)) % 1 + 1) % 1 * NA), Math.ceil((ra - R0) / DEPTH * NR))); } }       // the lowest ground under the whole of its footprint (every leg and corner, not just its middle), so no part of it stands over a valley in the air
      const o = new T.Mesh(geo, mat); o.scale.setScalar(sc); o.position.set(x, lo - bb.min.y * sc - h * 0.42, z); o.rotation.y = Math.atan2(-x, -z); o.frustumCulled = false; group.add(o);       // faces the middle; nearly a fifth of it in the rock
      list.push({ kind: K.kind, deg: deg(t), h: Math.round(h) });
    }
  }
  // the carved faces (data/skyVibe.js MOUNTAIN_FACE), in the places planned above. Every box is shaded by the way its faces turn (tops lit, sides darker,
  // undersides darkest), so the carving reads from 2 km in flat light; it is the range's own rock, dressed smoother where it was cut. Eyes burn after sundown.
  if (FC) {
    const eyesK = theme && theme.now && theme.now.eyes !== undefined ? theme.now.eyes : night ? 1 : dusk ? 1 : 0;
    const mixC = (c, h2, t2) => { const m = sft => Math.round(((c >> sft) & 255) * (1 - t2) + ((h2 >> sft) & 255) * t2); return (m(16) << 16) | (m(8) << 8) | m(0); }, kC = (c, k) => { const m = sft => Math.min(255, Math.round(((c >> sft) & 255) * k)); return (m(16) << 16) | (m(8) << 8) | m(0); };
    const pick = (v, i) => (Array.isArray(v) ? v[i % v.length] : v) || 0, Bf = new Builder(), Be = new Builder(), Bd = new Builder();
    // a frame at angle t, rr out, S metres a unit, its level y0: u across, y up, w toward the middle of the map. radial: every corner lies on the ray from the
    // middle through its own angle, so two frames side by side share their edge exactly (a temple front's niches meet with no overlap and no gap)
    const frame = (t, rr, S, y0, radial) => { const fx = -Math.cos(t), fz = -Math.sin(t), rx = -fz, rz = fx, cx = Math.cos(t) * rr, cz = Math.sin(t) * rr;
      const Wp = (u, y, w) => { const uu = radial ? u * (1 - w * S / rr) : u; return [cx + (rx * uu + fx * w) * S, y0 + y * S, cz + (rz * uu + fz * w) * S]; };
      const box = (B, u0, u1, ya, yb, w0, w1, col, glow) => { const c = [Wp(u0, ya, w0), Wp(u1, ya, w0), Wp(u1, ya, w1), Wp(u0, ya, w1), Wp(u0, yb, w0), Wp(u1, yb, w0), Wp(u1, yb, w1), Wp(u0, yb, w1)], F = [fx, 0, fz], Rr = [rx, 0, rz], k = glow ? [1, 1, 1, 1, 1] : [1.06, 1.0, 0.82, 0.82, 0.66];
        B.quad(c[4], c[5], c[6], c[7], [0, 1, 0], kC(col, k[0])); B.quad(c[3], c[2], c[6], c[7], F, kC(col, k[1])); B.quad(c[0], c[3], c[7], c[4], [-Rr[0], 0, -Rr[2]], kC(col, k[2])); B.quad(c[1], c[2], c[6], c[5], Rr, kC(col, k[3])); B.quad(c[0], c[1], c[5], c[4], [-F[0], 0, -F[2]], kC(col, k[4])); B.quad(c[0], c[1], c[2], c[3], [0, -1, 0], kC(col, glow ? 1 : 0.7)); };       // (lit by the range's own sun and hazed by its air: only a touch of shade is baked in, so a cut reads at 2 km)
      const rc = (u, y, w, k) => { const p = Wp(u, y, w); return kC(colour(p[0], p[2], p[1] - baseY + 11, fx * 0.75, 0.55, fz * 0.75), k); };       // the range's own colour at that height (its bands of rock), on a cliff facing the middle
      const rock = rc(0, 10, 0, 1.08), lum = c => ((c >> 16) & 255) * 0.3 + ((c >> 8) & 255) * 0.59 + (c & 255) * 0.11, l0 = lum(rc(0, 10, 0, 1)), band = y => lum(rc(0, y, 0, 1)) / Math.max(1, l0);       // band(y): the strata's own light and dark at that height, run through the faces too       // the carving (dressed a little paler than the cliff where it was cut) is the range's own rock: lit faces, the rock, the shadow in the cuts
      return { fx, fz, cx, cz, Wp, box, rc, band: radial ? band : null, rock, lit: kC(rock, 1.12), mid: rock, dark: kC(rock, 0.5) }; };
    // a head (g: its scale, dw: how far back it sits, cw: the crown's spires, the middle one and the rest): a brow over deep sockets, a long nose, cheekbones,
    // a set mouth, a beard in bands, a crown of rock spires on its band
    const head = (F, idx, lamp, eyeB, g, dw, cw, wb = -3, wear = 0) => { const { rock, lit, mid, dark } = F, b = (B, u0, u1, ya, yb, w0, w1, col, glow) => F.box(B, u0 * g, u1 * g, ya * g, yb * g, w0 + dw, w1 + dw, glow || !F.band ? col : kC(col, F.band((ya + yb) / 2 * g)), glow);
      for (let y = -2; y < 22 - 0.01; y += 2) { const ym = y + 1, hw = ym < 7 ? 7.6 + (ym + 2) / 9 * 2.4 : ym > 17 ? 10 - (ym - 17) / 5 * 1.4 : 10;       // the face in courses, rounded: a narrower jaw, the temples drawn in, the sides turning back into the rock
        b(Bf, -hw, hw, y, y + 2, wb, -1.3, kC(rock, 1.0)); b(Bf, -hw + 1.7, hw - 1.7, y, y + 2, -1.3, -0.4, kC(rock, 1.06)); }
      if (wear & 2) { let u = -6.5 + rf() * 2; for (let y = 21; y > 0; y -= 1.4) { b(Bf, u, u + 0.32, y - 1.4, y, -0.4, -0.3, kC(dark, 0.55)); u += (rf() - 0.35) * 1.3; } }       // a crack down the face along the rock's own bedding
      for (let k = 0; k < 4; k++) b(Bf, -9.5 + k * 0.4, 9.5 - k * 0.4, 16 + k * 1.4, 17.4 + k * 1.4, -0.4, 0.5 - k * 0.15, k & 1 ? kC(lit, 0.93) : lit);       // the forehead in courses
      b(Bf, -8.6, 8.6, 12.9, 13.8, -0.4, 2.2, kC(dark, 0.8));       // its shadow line
      for (const sd of [-1, 1]) { const a0 = sd < 0 ? -7.2 : 1.6, a1 = sd < 0 ? -1.6 : 7.2;
        b(Bf, a0, a1, 10.2, 12.9, -0.4, 0.05, kC(dark, 0.55));       // the deep sockets
        b(eyeB ? eyeB : lamp ? Be : Bd, a0 + 1.0, a1 - 1.0, 11.0, 12.2, 0.05, 0.4, eyeB || lamp ? FC.eye : kC(dark, 0.4), eyeB || lamp);       // the eyes: dark stone by day, burning after sundown (in a row each face's eyes are their own mesh, so the bells can kindle them one by one)
        b(Bf, sd < 0 ? -8.8 : 4.4, sd < 0 ? -4.4 : 8.8, 7.6, 10.2, -0.4, 1.5, lit); b(Bf, sd < 0 ? -8.6 : 4.0, sd < 0 ? -4.0 : 8.6, 5.0, 7.6, -0.4, 0.7, kC(mid, 0.82)); }       // the cheekbones and the hollows under them
      if (wear & 1) { b(Bf, -1.5, 1.5, 8.6, 13.8, -0.4, 2.6, lit); b(Bf, -1.9, 1.9, 5.4, 8.6, -0.4, 0.9, kC(mid, 0.8)); b(Bf, -1.2, 1.4, 6.2, 8.4, 0.9, 1.4, kC(dark, 0.75)); b(Bf, 2.2, 6.4, 6.6, 9.2, -0.4, -0.15, kC(mid, 0.78)); }       // the nose broken off long ago, the old break darker, a scar across the cheek
      else { b(Bf, -1.5, 1.5, 6.4, 13.8, -0.4, 2.6, lit); b(Bf, -2.4, 2.4, 5.4, 7.0, -0.4, 3.6, kC(lit, 0.97)); }
      if (!(wear & 1)) b(Bf, -2.0, -0.6, 5.0, 5.6, 2.0, 3.0, kC(dark, 0.5)); if (!(wear & 1)) b(Bf, 0.6, 2.0, 5.0, 5.6, 2.0, 3.0, kC(dark, 0.5));       // the nose and its nostrils
      b(Bf, -5.5, 5.5, 4.2, 5.0, -0.4, 1.6, lit); b(Bf, -5, 5, 3.3, 4.2, -0.4, 0.1, kC(dark, 0.5)); b(Bf, -5.8, 5.8, 2.2, 3.3, -0.4, 1.4, kC(lit, 0.9));       // the lips and the shut mouth
      if (pick(FC.beard, idx)) for (let k = 0; k < 6; k++) b(Bf, -6.2 + k * 0.7, 6.2 - k * 0.7, -3 - k * 1.5, 2.2 - k * 1.5, -0.4, 1.6 - k * 0.12, k & 1 ? kC(mid, 0.85) : lit);       // the beard in bands
      const crown = pick(FC.crown, idx); for (let k = 0; k < crown; k++) { const u = crown > 1 ? -8 + k * 16 / (crown - 1) : 0, hh = k === (crown >> 1) ? cw[0] : cw[1]; for (let j = 0; j < 5; j++) b(Bf, u - 1.8 + j * 0.34, u + 1.8 - j * 0.34, 22.6 + j * hh / 5, 22.6 + (j + 1) * hh / 5, wb, 0.1 - j * 0.25, j & 1 ? mid : lit); }       // the crown: rock spires (one alone stands in the middle)
      b(Bf, -10.6, 10.6, 21.4, 23, wb, 0.9, kC(lit, 1.04)); b(Bf, -10.2, 10.2, 21.0, 21.4, wb, 0.7, kC(dark, 0.7)); };       // the crown's band and its shadow
    // the face never cut: a smooth dressed head of stone, rounded in courses, no brow, no eyes, no mouth
    const blankHead = (F, g, dw) => { for (let k = 0; k < 9; k++) { const y = -1 + k * 2.6, hw = 9.6 * Math.sqrt(Math.max(0.05, 1 - ((y - 10) / 13) * ((y - 10) / 13))); F.box(Bf, -hw * g, hw * g, y * g, (y + 2.6) * g, -3 + dw, 0.2 + 0.5 * Math.sqrt(Math.max(0, hw / 9.6)) + dw, kC(F.mid, k & 1 ? 1.02 : 1.08)); } };
    // one great face alone (every map but the desert): a stepped rock massif rising out of the forecourt with shoulders falling away each side, the face cut into its front
    const single = (t, lamp) => { const F = frame(t, FP.rr, FP.S, FP.y0, false), { box, rock } = F;
      for (let i = 0; i < 10; i++) { const hw = 24 - i * 2 + rf() * 3, du = (rf() - 0.5) * 3, top = 2 + i * 2.9 + rf() * 2, col = kC(rock, 0.92 + rf() * 0.14); box(Bf, du - hw, du + hw, -9, top, -22 + rf() * 4, -1.6 - rf() * 1.4, col); }       // the massif: rough strata of the range's own rock, each a little off the last, its foot in the forecourt
      for (const sd of [-1, 1]) for (let i = 0; i < 7; i++) { const a = 11 + i * 2.4 + rf() * 1.5, wdt = 2 + rf() * 2.5, top = 28 - i * 3.4 + rf() * 5; box(Bf, sd < 0 ? -a - wdt : a, sd < 0 ? -a : a + wdt, -9, top, -10 - rf() * 6, -0.6 - rf() * 2.4, kC(rock, 0.9 + rf() * 0.2)); }       // crags and spires falling away down both shoulders
      head(F, 0, lamp, null, 1, 0, [12, 8]); };
    // the Four Graves (map design v4; owner 14 Dec: "have it realistically blend in the mountain like someone carved it"): no built front, no wall, no stone of
    // another colour. The sealers' heads are cut out of the living rock of the range, side by side: the mountain's own strata run through the cliff and the faces
    // (the colour the range has at that height, lit by the same sun, hazed by the same air) and its ridge stands unbroken over them, highest over the middle.
    // Each head stands in a deep round recess cut into the cliff, the overhang over it throwing its shade down, the sun ring left standing as a raised rim of rock
    // with a groove of old gold in it that the bells light (rims never touch), the shoulders rough, the grave's small door at their foot half under the sand,
    // the spoil of the cutting fallen in fans of blocks, the old cliff streaked with desert varnish, a crack across one face, the nose long broken off another.
    // The fifth was never cut: a rough empty recess under a blank head, the cliff stopped low over it, so the sun rises and sets in the notch.
    const L2 = TEMPLE.L / 2, FOOT = -TEMPLE.foot, RW = TEMPLE.recess;
    const niche = (k, t, blank, lamp, eyeB, haloB, first, last) => {
      const F = frame(t, FP.rr, FP.S, FP.y0, true), { box, rc, lit, mid, dark } = F, R = TEMPLE.disc, DY = TEMPLE.discY, sand = colour(F.cx, F.cz, 12, 0, 1, 0), fronts = [];
      const inField = (u, y) => !blank && Math.hypot(u, y - DY) < R + 0.4, top = blank ? 11 : FP.topAt(t);
      const rock = (u0, u1, y0, y1, w1, k0) => { box(Bf, u0, u1, y0, y1, -40, w1, rc((u0 + u1) / 2, (y0 + y1) / 2, w1, k0)); fronts.push([u0, u1, y0, y1, w1]); };
      // the cliff in strata, each band broken across into blocks of different depth; over the recesses it leans back into the mountain, its crest ragged
      for (let y = FOOT - 2; y < top - 0.01;) { const hg = Math.min(top - y, 2.2 + rf() * 2.6), lean = Math.max(0, y - (DY + R + 4)) * 0.6; let u = -L2;
        while (u < L2 - 0.01) { const wd = Math.min(L2 - u, 4 + rf() * 9), ym = y + hg / 2; if (!inField(u + wd / 2, ym)) rock(u, u + wd, y, y + hg, -1.2 - rf() * 1.8 - lean, 0.9 + rf() * 0.14); u += wd; }
        y += hg; }
      { let u = -L2; while (u < L2 - 0.01) { const wd = Math.min(L2 - u, 3 + rf() * 6), lean = Math.max(0, top - (DY + R + 4)) * 0.6; if (blank ? Math.abs(u + wd / 2) > 4 || rf() < 0.5 : true) rock(u, u + wd, top - 0.5, top + (blank ? 0.4 + rf() * 2.2 : -1 + rf() * 7), -3 - rf() * 3 - lean, 0.86 + rf() * 0.14); u += wd; } }       // the crest: never a level line
      if (blank) { for (let y = FOOT + 4; y < 9; y += 2.4) { const hw = 13 + rf() * 3; box(Bf, -hw, hw, y, y + 2.4, -40, RW + 1 + rf() * 1.4, rc(0, y, RW, 0.78 + rf() * 0.08)); } }       // the fifth's recess: begun, rough, never finished
      else {
        // the recess: the cliff cut back round the head in courses, deepest in the shade of the overhang and down its far side
        for (let y = DY - R; y < DY + R - 0.01; y += 1.6) { const yc = Math.min(Math.abs(y - DY), Math.abs(y + 1.6 - DY)), hw = Math.sqrt(Math.max(0, R * R - yc * yc)) + 0.3, sh = 0.84 - 0.24 * ss(DY + R * 0.2, DY + R, y + 0.8);
          box(Bf, -hw, 0, y, y + 1.6, -40, RW, rc(0, y, RW, sh * 0.9 + (rf() - 0.5) * 0.04)); box(Bf, 0, hw, y, y + 1.6, -40, RW, rc(0, y, RW, sh + (rf() - 0.5) * 0.04)); }
        // the sun ring: a rim of rock left standing proud of the recess, stepped like the rest of the cutting, and the groove of old gold cut along it
        const C = 1.2; for (let y = DY - R; y < DY + R; y += C) for (let u = -R; u < R; u += C) { const d = Math.hypot(u + C / 2, y + C / 2 - DY); if (d > R * 0.885 && d < R * 0.975) box(Bf, u, u + C, y, y + C, RW, RW + 1.5, rc(u, y, RW + 1.5, 1.0 + (rf() - 0.5) * 0.06)); }
        if (FC.halo && haloB) { const H = FC.halo, Fn = [F.fx, 0, F.fz], NS = 64, P = (rad, a) => [Math.cos(a) * rad, DY + Math.sin(a) * rad];
          for (let i = 0; i < NS; i++) { const a0 = i / NS * TAU, a1 = (i + 1) / NS * TAU, p0 = P(R * 0.915, a0), p1 = P(R * 0.945, a0), p2 = P(R * 0.945, a1), p3 = P(R * 0.915, a1); haloB.quad(F.Wp(p0[0], p0[1], RW + 1.52), F.Wp(p1[0], p1[1], RW + 1.52), F.Wp(p2[0], p2[1], RW + 1.52), F.Wp(p3[0], p3[1], RW + 1.52), Fn, H.lit); } }
        for (let i = 0; i < 5; i++) { const a = -18 + i * 7.2 + (rf() - 0.5) * 1.5; rock(a, a + 7.8, DY + R + 0.4 + rf() * 0.6, DY + R + 4 + rf() * 2.5, 0.4 + rf() * 1.4, 0.8 + rf() * 0.1); } }       // the overhang: the mountain's brow jutting over the recess
      // the shoulders, never dressed: rough courses narrowing up to the neck, a collar cut on the sealers; the head stands out of the recess on them
      let f0 = -1;
      for (let j = 0; j < 5; j++) { const hg = (-FOOT - 7) / 5, y = FOOT + j * hg, hw = 17 - j * 1.6 + rf() * 1.4, dj = (rf() - 0.5) * 1.2, fw = 0.4 - j * 0.35 - rf() * 0.4; if (!j) f0 = fw; box(Bf, -hw + dj, hw + dj, y, y + hg, RW, fw, rc(0, y, fw, 0.92 + rf() * 0.12)); }
      box(Bf, -5, 5, -9, 0, RW, -2.4, kC(mid, 0.72));       // the neck, in shadow
      if (blank) blankHead(F, TEMPLE.head, -0.6);
      else { box(Bf, -10, 10, -8.5, -7.7, RW, -1.2, kC(lit, 0.96)); head(F, k, lamp, eyeB, TEMPLE.head, 0, [4.4, 3.2], RW, pick(FC.wear, k)); }       // the collar and the sealer's head, its crown inside the ring
      // the door of the grave at the foot of the shoulders, small: the opening, its jambs and lintel cut proud, the seal stone across it (the fifth's broken open); sand half over it
      const dy = FOOT + 5.4; box(Bf, -2.8, 2.8, FOOT, dy, f0 - 0.4, f0 + 0.06, kC(dark, 0.42)); box(Bf, -3.7, -2.8, FOOT, dy + 0.7, f0 - 0.4, f0 + 0.6, lit); box(Bf, 2.8, 3.7, FOOT, dy + 0.7, f0 - 0.4, f0 + 0.6, lit); box(Bf, -4.1, 4.1, dy, dy + 0.9, f0 - 0.4, f0 + 0.85, kC(lit, 1.04));
      if (!blank) for (let j = 0; j < 5; j++) { const yy = FOOT + 0.2 + j, q = (yy + 0.5 - FOOT - 2.7) / 2.7, hw = 2.5 * Math.sqrt(Math.max(0, 1 - q * q)); box(Bf, -hw, hw, yy, yy + 1, f0 + 0.06, f0 + 1.2, kC(mid, j & 1 ? 0.9 : 0.97)); }
      else for (let j = 0; j < 3; j++) { const u = 5 + j * 2.4 + rf(), s = 0.8 + rf() * 0.6; box(Bf, u - s, u + s, FOOT, FOOT + s, f0 + 2 + j * 0.9, f0 + 2 + j * 0.9 + s * 1.4, kC(mid, 0.9 + rf() * 0.1)); }
      { const sd = rf() < 0.5 ? -1 : 1, hi = 2.2 + rf() * 1.4; for (let j = 0; j < 4; j++) box(Bf, sd < 0 ? -8 + j * 0.9 : -1.5 + j * 0.4, sd < 0 ? 1.5 - j * 0.4 : 8 - j * 0.9, FOOT - 2, FOOT + hi - j * 0.55, f0 + j * 1.6, f0 + 4 + j * 1.6, kC(sand, 1 - j * 0.03)); }       // the sand banked against the door, deeper on one side
      // the spoil of the cutting: fans of fallen blocks out from the foot of the cliff (the door's way kept clear), every one on the sand, and sand drifted over their feet
      for (let i = 0; i < 22; i++) { const s = 0.7 + rf() * 2.3, u = (rf() - 0.5) * 2 * (L2 - 2), w = f0 + 1 + rf() * 12; if (Math.abs(u) < 6 && w < f0 + 6) continue; const h = s * (0.5 + rf() * 0.7) * (1.4 - (w - f0) / 13); box(Bf, u - s, u + s, FOOT - 2, FOOT + Math.max(0.4, h), w - s * 0.9, w + s * 0.9, kC(mixC(rc(u, FOOT, w, 0.9 + rf() * 0.14), sand, Math.min(0.6, (w - f0) / 16)), 1)); }
      for (let i = 0; i < 3; i++) { const u0 = -L2 + 2 + rf() * (TEMPLE.L - 14), wd = 6 + rf() * 9; for (let j = 0; j < 3; j++) box(Bf, u0 + j * 1.2, u0 + wd - j * 1.2, FOOT - 3, FOOT + 1.4 - j * 0.45, f0 + 2 + j * 1.5, f0 + 11 - j * 1.1, kC(sand, 1 - j * 0.03)); }
      // desert varnish: dark streaks run down the old cliff from its ledges, following each block's own face
      for (let i = 0; i < 12; i++) { const u = (rf() - 0.5) * 2 * (L2 - 1), y1 = 2 + rf() * (top - 4), y0 = y1 - 5 - rf() * 14, hw = 0.2 + rf() * 0.35; if (inField(u, y1) || inField(u, y0) || inField(u, (y0 + y1) / 2)) continue;
        for (const f of fronts) if (f[0] < u - hw && f[1] > u + hw && f[3] > y0 && f[2] < y1) box(Bf, u - hw, u + hw, Math.max(f[2], y0), Math.min(f[3], y1), f[4], f[4] + 0.08, rc(u, f[2], f[4], 0.6)); }
      for (const sd of [-1, 1]) { if ((sd < 0 && !first) || (sd > 0 && !last)) continue;       // untouched rock at each end, falling back and away into the range
        for (let i = 0; i < 9; i++) { const a = L2 + i * 1.7 + rf() * 0.6, wdt = 2.4 + rf() * 2.2, tp = FP.topAt(t) + 2 - i * 5.4 + rf() * 4; rock(sd < 0 ? -a - wdt : a, sd < 0 ? -a : a + wdt, FOOT - 6, tp, -2 - rf() * 3 - i * 1.2, 0.86 + rf() * 0.2); } } };
    if (FP.row) {       // the row (the desert: four sealers and the fifth face left blank, the sun rising and setting in the blank one)
      const R = FC.row, n = FP.ts.length, lamps = Math.round(eyesK * (n - (R.blank !== undefined ? 1 : 0)) + 0.01), EB = [];
      for (let k = 0; k < n; k++) { const t = FP.ts[k], blank = k === R.blank, order = R.kindle ? R.kindle.indexOf(k) : k, lamp = !blank && order >= 0 && order < lamps, eb = !blank && order >= 0 ? new Builder() : null, hb = eb && FC.halo ? new Builder() : null; if (eb) EB.push({ B: eb, H: hb, order, base: lamp ? 1 : 0.12 }); niche(k, t, blank, lamp, eb, hb, k === 0, k === n - 1); list.push({ kind: blank ? 'blank face' : 'face', deg: deg(t), h: FC.h }); }
      EB.sort((a, b) => a.order - b.order);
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
    else { single(FP.ts[0], eyesK > 0); list.push({ kind: 'face', deg: deg(FP.ts[0]), h: FC.h }); }
    for (const B of [Bf, Bd]) { const face = B.mesh(false); farHaze(face.material, baseY - 10); face.frustumCulled = false; group.add(face); }       // the range's own material: the same sun, the same haze
    const em = new T.MeshBasicMaterial({ vertexColors: true, fog: false }); const eyes = new T.Mesh(Be.mesh(false).geometry, em); eyes.frustumCulled = false; group.add(eyes); }
  group.userData.list = list; group.userData.follow = cam => { group.position.x = cam.x; group.position.z = cam.z; const still = document.body.classList.contains('rm'); if (!still) { FT.value = performance.now() / 1000; if (group.userData.mist) group.userData.mist.offset.x = FT.value * 0.0016 * group.userData.mistV; }       /* (reduce motion: the falls, the glow and the mist hold still) */ const q = map.edgeQ ? map.edgeQ(cam.x, cam.z) : -1e9, t = Math.max(0, Math.min(1, (q + 4200) / 800)), k = t * t * (3 - 2 * t); group.position.y = -700 * k; group.visible = k < 1; };       // within about 4 km of the real ring (drawn by view/openMesh.js) the horizon range sinks away below the land, so near the edge only the real mountains stand
  return group;
}
