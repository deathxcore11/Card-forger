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
function farHaze(mat, base) {
  mat.userData.hzB = { value: base };
  const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey ? mat.customProgramCacheKey.bind(mat) : () => '';
  mat.onBeforeCompile = sh => { if (prev) prev(sh); sh.uniforms.uHzB = mat.userData.hzB; sh.fragmentShader = 'uniform float uHzB;\n' + sh.fragmentShader.replace('0.0, 1.00);', '0.0, mix(0.95, mix(0.4, 0.66, smoothstep(2000.0, 3400.0, fogDepth)), smoothstep(uHzB, uHzB + 45.0, vWP.y)));').replace('float fd = smoothstep(fogNear, fogFar, fogDepth) * mix(1.3, 0.8, clamp(vWP.y / 30.0, 0.0, 1.0));', 'float fd = 1.0;'); };
  mat.customProgramCacheKey = () => key() + 'farhaze';
}
const R0 = 2000, DEPTH = 1400, NA = 1080, NR = 16;

// map: the big map (rangeH); colour(x, z, y, nx, ny, nz): the ground's colour rule; baseY: the land's level; seed: the run seed; theme: the map theme (far kits)
export function buildHorizon(map, colour, baseY, seed, theme) {
  const group = new T.Group(); group.name = 'horizonRange';
  if (!map.rangeH) return group;
  const H = new Float32Array((NA + 1) * (NR + 1)), P = (a, r) => { const t = a / NA * Math.PI * 2, rr = R0 + r / NR * DEPTH; return [Math.cos(t) * rr, Math.sin(t) * rr]; };
  for (let r = 0; r <= NR; r++) for (let a = 0; a <= NA; a++) { const [x, z] = P(a % NA, r), u = r / NR * DEPTH - 150; H[r * (NA + 1) + a] = baseY + (u > 0 ? 1.35 * map.rangeH(x, z, u) : u * 0.3); /* a long rise of foothills out of the haze, then the range */ }
  const at = (a, r) => H[Math.max(0, Math.min(NR, r)) * (NA + 1) + ((a % NA) + NA) % NA];
  const N = (a, r) => { const [x, z] = P(a, r), [xa, za] = P(a + 1, r), [xb, zb] = P(a - 1, r), [xc, zc] = P(a, r + 1), [xd, zd] = P(a, r - 1);
    const ux = xa - xb, uy = at(a + 1, r) - at(a - 1, r), uz = za - zb, vx = xc - xd, vy = at(a, r + 1) - at(a, r - 1), vz = zc - zd; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; } const l = Math.hypot(nx, ny, nz) || 1; void x; void z; return [nx / l, ny / l, nz / l]; };
  const B = new Builder(), NV = [], CV = [];
  for (let r = 0; r <= NR; r++) for (let a = 0; a <= NA; a++) { const n = N(a, r), [x, z] = P(a % NA, r), y = at(a, r); NV.push(n); CV.push(colour(x, z, y - baseY + 11, n[0], n[1], n[2])); }
  const V = (a, r) => { const [x, z] = P(a % NA, r); return [x, at(a, r), z]; }, I = (a, r) => r * (NA + 1) + a;
  for (let r = 0; r < NR; r++) for (let a = 0; a < NA; a++) { const A = [a, r], Bq = [a + 1, r], C = [a + 1, r + 1], D = [a, r + 1], tv = (p, q, s) => B.triV([V(...p), V(...q), V(...s)], [NV[I(...p)], NV[I(...q)], NV[I(...s)]], [CV[I(...p)], CV[I(...q)], CV[I(...s)]]);
    if (Math.abs(at(a, r) - at(a + 1, r + 1)) < Math.abs(at(a + 1, r) - at(a, r + 1))) { tv(A, Bq, C); tv(A, C, D); } else { tv(A, Bq, D); tv(Bq, C, D); } }       /* (wound to face up in polar order) */
  const m = B.mesh(false); m.material.flatShading = false; farHaze(m.material, baseY - 10); m.material.needsUpdate = true; m.frustumCulled = false; group.add(m);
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
  group.userData.list = list; group.userData.follow = cam => { group.position.x = cam.x; group.position.z = cam.z; const q = map.edgeQ ? map.edgeQ(cam.x, cam.z) : -1e9, t = Math.max(0, Math.min(1, (q + 4200) / 800)), k = t * t * (3 - 2 * t); group.position.y = -700 * k; group.visible = k < 1; };       // within about 4 km of the real ring (drawn by view/openMesh.js) the horizon range sinks away below the land, so near the edge only the real mountains stand
  return group;
}
