// The horizon range (owner, 28 Nov, his tap: keep the 32 km world; the horizon gets grounded far mountains): one unbroken ring of mountains 2 to 3.4 km out (tall enough to stand clear of the hazed land between) that travels with the camera,
// so it reads as the far range of the map from wherever you stand, the way a real range does from a plain. Its shape is the map's own edge range (gen/world/world.js rangeH: the same strata,
// spires or soft table hills), its colours are the ground's own rock and tops (view/openMesh.js colour), lit by the stage's sun and hazed by the stage's fog (layered: the front range keeps
// more colour than the peaks behind it). Its foot starts 40 m under the ground, inside the haze, so it always rises out of the land and never floats. The map's own far landmarks
// (the asset tool's far kits) stand in it, rising out of the second range. Nothing here is solid: the real, solid ring stands 15.6 km out (W.edgeQ, the sim's wall).
import { Builder } from './mapMesh.js';
import { BLOCKS, blockMerged } from './models.js';
import { groundLit } from './engine.js';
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
  const LK = (theme && theme.edge && theme.edge.look) || {}, night = theme && theme.time === 'night', dusk = theme && theme.time === 'evening';
  const group = new T.Group(); group.name = 'horizonRange';
  if (!map.rangeH) return group;
  const H = new Float32Array((NA + 1) * (NR + 1)), P = (a, r) => { const t = a / NA * Math.PI * 2, rr = R0 + r / NR * DEPTH; return [Math.cos(t) * rr, Math.sin(t) * rr]; };
  for (let r = 0; r <= NR; r++) for (let a = 0; a <= NA; a++) { const [x, z] = P(a % NA, r), u = r / NR * DEPTH - 150; H[r * (NA + 1) + a] = baseY + (u > 0 ? 1.35 * map.rangeH(x, z, u) : u * 0.3); /* a long rise of foothills out of the haze, then the range */ }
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
  if (LK.mist) { const R = R0 + 330, Hm = LK.mistH || 70, cyl = new T.CylinderGeometry(R, R + 60, Hm, 180, 1, true), cv = document.createElement('canvas'); cv.width = 512; cv.height = 64; const g = cv.getContext('2d'); let s3 = (seed >>> 0) ^ 0x3c6ef372; const rn = () => ((s3 = (Math.imul(s3, 1664525) + 1013904223) >>> 0) / 4294967296);
    for (let k = 0; k < 90; k++) { const x = rn() * 512, y = 22 + rn() * 22, r = 14 + rn() * 30, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,0.32)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); for (const ox of [-512, 0, 512]) { g.fillStyle = gr; g.save(); g.translate(ox, 0); g.fillRect(x - r, y - r, r * 2, r * 2); g.restore(); } }
    const tex = new T.CanvasTexture(cv); tex.wrapS = T.RepeatWrapping; tex.repeat.set(6, 1); const mm = new T.MeshBasicMaterial({ map: tex, color: LK.mist, transparent: true, opacity: LK.mistA || 0.6, depthWrite: false, side: T.DoubleSide, fog: false });
    const mist = new T.Mesh(cyl, mm); mist.position.y = baseY + (LK.mistY || 70); mist.frustumCulled = false; mist.renderOrder = 2; group.add(mist); group.userData.mist = tex; }
  // the map's far landmarks, standing in the second range
  const kinds = theme ? [...(theme.far || []), ...(theme.farRange ? [theme.farRange] : [])].filter(k => BLOCKS[k]) : [], list = [];
  if (kinds.length) {
    let s = (seed >>> 0) ^ 0x2c1b3c6d; const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
    for (let i = kinds.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
    const mat = new T.MeshLambertMaterial({ vertexColors: true }); groundLit(mat, 1); farHaze(mat, baseY - 10); const a0 = rnd() * Math.PI * 2, n = kinds.length, sz = new T.Vector3();
    for (let k = 0; k < n; k++) {
      const t = a0 + k * (Math.PI * 2 / n) + (rnd() - 0.5) * 0.4, rr = R0 + 420 + rnd() * 300, x = Math.cos(t) * rr, z = Math.sin(t) * rr, geo = blockMerged(BLOCKS[kinds[k]]).clone(); geo.computeBoundingBox();
      const bb = geo.boundingBox; bb.getSize(sz); const h = 220 + rnd() * 100, sc = h / Math.max(1, sz.y), ai = Math.round(t / (Math.PI * 2) * NA), ri = Math.round((rr - R0) / DEPTH * NR); let lo = 1e9; for (let da = -2; da <= 2; da++) for (let dr = -1; dr <= 1; dr++) lo = Math.min(lo, at(ai + da, ri + dr));
      const o = new T.Mesh(geo, mat); o.scale.setScalar(sc); o.position.set(x, lo - bb.min.y * sc - h * 0.25, z); o.rotation.y = Math.atan2(-x, -z); o.frustumCulled = false; group.add(o);       // faces the middle; nearly a fifth of it in the rock
      list.push({ kind: kinds[k], deg: Math.round(((t % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) * 57.3), h: Math.round(h) });
    }
  }
  group.userData.list = list; group.userData.follow = cam => { group.position.x = cam.x; group.position.z = cam.z; const still = document.body.classList.contains('rm'); if (!still) { FT.value = performance.now() / 1000; if (group.userData.mist) group.userData.mist.offset.x = FT.value * 0.0016; }       /* (reduce motion: the falls, the glow and the mist hold still) */ const q = map.edgeQ ? map.edgeQ(cam.x, cam.z) : -1e9, t = Math.max(0, Math.min(1, (q + 4200) / 800)), k = t * t * (3 - 2 * t); group.position.y = -700 * k; group.visible = k < 1; };       // within about 4 km of the real ring (drawn by view/openMesh.js) the horizon range sinks away below the land, so near the edge only the real mountains stand
  return group;
}
