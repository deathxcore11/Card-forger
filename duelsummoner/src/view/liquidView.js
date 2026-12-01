// The liquids of a park and the danger tiles' surfaces (src/gen/world/liquids.js lays the quads): one mesh per park, one small material shared by every park.
// Looks only. The material is the game's Lambert (so the time of day lights it and the fog takes it) with the colour worked out per kind in the fragment, on 25 cm texels so it sits in the block look:
// water blue-teal, a little see-through, a gentle ripple; lava glowing red-orange under a slow crust (emissive, so it reads at night); quicksand a slow tan swirl; poison a sickly green glow with slow bubbles;
// tar black with a slow sheen; scarab nest sand with dark specks crawling; a danger tile's edge a dull red glow. No per-frame CPU work: the clock is the engine's shared uT (view/engine.js).
import { engineUniforms } from './engine.js';
import { liquidQuads, placeLiquids, LIQUID_KINDS } from '../gen/world/liquids.js';
import { evalLocal, MODE_VIEW, placeSpec } from '../gen/world/places.js';
const T = window.THREE;

const FS = `
uniform float uT; uniform sampler2D uN; uniform vec3 uSkyH; uniform vec3 uSkyT; varying float vK; varying vec3 vLW;
vec4 Nz(vec2 u) { return texture2D(uN, u); }
float hs(vec2 t) { return texture2D(uN, (floor(t) + 0.5) / 64.0).b; }
void liquidLook(out vec3 col, out float alpha, out vec3 glow) {
  vec2 p = (floor(vLW.xz * 4.0) + 0.5) * 0.25; float k = floor(vK + 0.5), t = uT; alpha = 1.0; glow = vec3(0.0);
  if (k < 1.5) {                                                         // water, deep water
    float r = Nz(p * 0.045 + vec2(t * 0.010, t * 0.006)).r * 0.6 + Nz(p * 0.11 - vec2(t * 0.016, -t * 0.009)).a * 0.4;
    float rip = step(0.82, fract(r * 4.0 + t * 0.12));
    col = mix(vec3(0.10, 0.46, 0.56), vec3(0.22, 0.68, 0.72), r) + vec3(0.30, 0.42, 0.40) * rip;
    alpha = 0.72; if (k > 0.5) { col *= 0.62; alpha = 0.86; } glow = col * 0.22 + mix(uSkyH, uSkyT, 0.5) * 0.10 + vec3(0.12, 0.2, 0.2) * rip;
  } else if (k < 3.5) {                                                  // lava, lava crust
    vec2 q = p * 0.07 + vec2(t * 0.004, -t * 0.003); float c = Nz(q).g, n = Nz(p * 0.05 - t * 0.006).r;
    float crack = smoothstep(k > 2.5 ? 0.62 : 0.42, k > 2.5 ? 0.85 : 0.70, c + (n - 0.5) * 0.35), pulse = 0.82 + 0.18 * sin(t * 1.1 + n * 6.0);
    vec3 hot = mix(vec3(1.0, 0.32, 0.05), vec3(1.0, 0.70, 0.22), n);
    col = mix(vec3(0.14, 0.04, 0.03), hot, crack); glow = hot * (crack * 1.5 + 0.16) * pulse;
  } else if (k < 4.5) {                                                  // poison
    float n = Nz(p * 0.06 + vec2(t * 0.007, t * 0.004)).r; vec2 cell = floor(p / 1.5), f = p / 1.5 - cell - 0.5; float h = hs(cell + 17.0), ph = fract(t * (0.12 + 0.1 * h) + h);
    float bub = step(abs(length(f) - ph * 0.45), 0.08) * step(0.55, h) * (1.0 - ph);
    col = mix(vec3(0.20, 0.42, 0.06), vec3(0.45, 0.78, 0.14), n) + vec3(0.5, 0.8, 0.2) * bub; glow = col * (0.45 + 0.1 * sin(t * 0.9 + n * 5.0)) + vec3(0.3, 0.6, 0.1) * bub;
  } else if (k < 6.5) {                                                  // quicksand, mud: a slow swirl round centres 6 m apart
    vec2 c = floor(p / 6.0) * 6.0 + 3.0, d = p - c; float r = length(d), a = t * 0.12 * (1.0 - smoothstep(0.0, 3.2, r)); d = mat2(cos(a), -sin(a), sin(a), cos(a)) * d;
    float n = Nz((c + d) * 0.09).r, band = step(0.5, fract(r * 0.9 - t * 0.05 + n));
    col = mix(vec3(0.55, 0.41, 0.24), vec3(0.78, 0.63, 0.40), n) * (0.84 + 0.16 * band); if (k > 5.5) col *= vec3(0.55, 0.5, 0.48); glow = col * 0.3;
  } else if (k < 7.5) {                                                  // salt flat
    float c = Nz(p * 0.12).g; col = vec3(0.92, 0.89, 0.83) * (c > 0.8 ? 0.82 : 1.0); glow = col * 0.25;
  } else if (k < 8.5) {                                                  // tar
    float s = Nz(p * 0.05 + vec2(t * 0.005, 0.0)).a, sh = smoothstep(0.55, 0.8, s); col = vec3(0.07, 0.065, 0.06) + vec3(0.2, 0.21, 0.24) * sh; glow = vec3(0.1, 0.11, 0.13) * sh + vec3(0.03);
  } else if (k < 9.5) {                                                  // scarab nest: sand, dark beetles crawling
    vec2 m = p + vec2(sin(t * 0.3), cos(t * 0.23)) * 0.75; float b = step(0.86, hs(m * 2.0)); col = mix(vec3(0.56, 0.40, 0.22), vec3(0.06, 0.05, 0.03), b); glow = col * 0.25 * (1.0 - b) + vec3(0.04, 0.10, 0.07) * b;
  } else { col = vec3(0.45, 0.06, 0.03); glow = vec3(0.55, 0.06, 0.02) * (0.75 + 0.25 * sin(t * 0.8)); }       // a danger tile's red edge (a slow breath, never a flash)
  glow += col * clamp(dot(uSkyH, vec3(0.3, 0.5, 0.2)) * 0.6, 0.18, 0.45);       // a little self light from the sky's horizon tone: the night keeps every liquid readable, the day adds little
}
`;
let shared = null;
export function liquidMaterial() {
  if (shared) return shared;
  const m = new T.MeshLambertMaterial({ color: 0xffffff, transparent: true, depthWrite: true, side: T.DoubleSide });
  const U = engineUniforms();
  m.onBeforeCompile = sh => { sh.uniforms.uT = U.uT; sh.uniforms.uN = U.uN; sh.uniforms.uSkyH = U.uSkyH; sh.uniforms.uSkyT = U.uSkyT;
    sh.vertexShader = 'attribute float aK; varying float vK; varying vec3 vLW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vK = aK; vLW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = FS + sh.fragmentShader.replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'vec3 lqC, lqG; float lqA; liquidLook(lqC, lqA, lqG);\n vec4 diffuseColor = vec4(lqC, lqA);')
      .replace('vec3 totalEmissiveRadiance = emissive;', 'vec3 totalEmissiveRadiance = lqG;'); };
  m.customProgramCacheKey = () => 'ds-liquid-1';
  return (shared = m);
}

// the mesh of a place's liquids and danger surfaces in the world, or null when it has none
export function buildLiquidMesh(P) {
  const L = placeLiquids(P, placeSpec(P.kind)); if (!L) return null;
  const Q = liquidQuads(P.A, P.B, L.data, (u, v) => evalLocal(P, u, v, MODE_VIEW).h, L.dangers.filter(d => !d.art)); if (!Q.quads) return null;
  const n = Q.quads, pos = new Float32Array(n * 12), nor = new Float32Array(n * 12), ak = new Float32Array(n * 4), idx = new Uint32Array(n * 6), c = P.c, s = P.s;
  for (let q = 0; q < n; q++) {
    for (let k = 0; k < 4; k++) { const o = q * 12 + k * 3, u = Q.pos[o], y = Q.pos[o + 1], v = Q.pos[o + 2]; pos[o] = P.x + u * c - v * s; pos[o + 1] = P.hc + y; pos[o + 2] = P.z + u * s + v * c; ak[q * 4 + k] = Q.kind[q]; }
    const o = q * 12, ax = pos[o + 3] - pos[o], ay = pos[o + 4] - pos[o + 1], az = pos[o + 5] - pos[o + 2], bx = pos[o + 9] - pos[o], by = pos[o + 10] - pos[o + 1], bz = pos[o + 11] - pos[o + 2];
    let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; if (ny < -0.01) { nx = -nx; ny = -ny; nz = -nz; }
    for (let k = 0; k < 4; k++) { nor[o + k * 3] = nx; nor[o + k * 3 + 1] = ny; nor[o + k * 3 + 2] = nz; }
    const b = q * 4; idx.set([b, b + 1, b + 2, b, b + 2, b + 3], q * 6);
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('aK', new T.BufferAttribute(ak, 1)); g.setIndex(new T.BufferAttribute(idx, 1));
  g.computeBoundingSphere(); const m = new T.Mesh(g, liquidMaterial()); m.renderOrder = 2; m.userData.liquids = { quads: n, tops: Q.tops, skirts: Q.skirts, kinds: [...new Set(Q.kind)].map(k => LIQUID_KINDS[k]) }; return m;
}
