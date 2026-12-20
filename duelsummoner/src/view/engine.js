// The shared engine pieces (engine plan, amendment 4: one of each, shared by water, sky, wind and the spectacle effects): the noise texture, the clock, the one gust field, the sky gradient and the Bayer function.
// Everything here is view only. The noise is built from an integer hash so every device gets the same bits (0 KB on disk).
const T = window.THREE;
const cl = (v, a, b) => (v < a ? a : v > b ? b : v);
function hash2(x, y) { let h = (Math.imul(x, 0x9E3779B1) ^ Math.imul(y, 0x85EBCA77)) >>> 0; h ^= h >>> 15; h = Math.imul(h, 0x2C1B3C6D) >>> 0; h ^= h >>> 12; return (h >>> 0) / 4294967296; }
// 64 x 64 RGBA8, REPEAT, LINEAR. R = value noise (2 octaves), G = cell distance, B = white hash, A = second value noise. All four tile.
function buildNoise() {
  const n = 64, d = new Uint8Array(n * n * 4);
  const val = (x, y, per, seed) => { const fx = x * per / n, fy = y * per / n, ix = Math.floor(fx), iy = Math.floor(fy); let tx = fx - ix, ty = fy - iy; tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
    const r = (i, j) => hash2(i % per + seed * 131, j % per + seed * 17); return (r(ix, iy) * (1 - tx) + r(ix + 1, iy) * tx) * (1 - ty) + (r(ix, iy + 1) * (1 - tx) + r(ix + 1, iy + 1) * tx) * ty; };
  const per = 6, cs = n / per, pts = []; for (let j = 0; j < per; j++) for (let i = 0; i < per; i++) pts.push([(i + 0.15 + 0.7 * hash2(i + 71, j + 13)) * cs, (j + 0.15 + 0.7 * hash2(i + 29, j + 57)) * cs]);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const o = (y * n + x) * 4;
    d[o] = cl(((0.62 * val(x, y, 8, 1) + 0.38 * val(x, y, 16, 2)) - 0.5) * 1.7 + 0.5, 0, 1) * 255;
    let m = 1e9; for (const p of pts) { let dx = Math.abs(x + 0.5 - p[0]), dy = Math.abs(y + 0.5 - p[1]); dx = Math.min(dx, n - dx); dy = Math.min(dy, n - dy); m = Math.min(m, dx * dx + dy * dy); }
    d[o + 1] = cl(Math.sqrt(m) / (cs * 0.78), 0, 1) * 255; d[o + 2] = hash2(x + 977, y + 131) * 255;
    d[o + 3] = cl(((0.6 * val(x, y, 4, 3) + 0.4 * val(x, y, 8, 4)) - 0.5) * 1.7 + 0.5, 0, 1) * 255;
  }
  const tex = new T.DataTexture(d, n, n, T.RGBAFormat, T.UnsignedByteType); tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.minFilter = tex.magFilter = T.LinearFilter; tex.generateMipmaps = false; tex.needsUpdate = true; return tex;
}
// the uniform bus: shared by every engine shader, updated once a frame by updateEngine()
export const E = {
  noise: { value: buildNoise() }, T: { value: 0 }, wind: { value: new T.Vector3(1, 0.4, 0.5) },       // wind: x,y = direction on the ground, z = strength (0 to 1)
  skyM: { value: new T.Color(0x4fc6d8) }, cldL: { value: new T.Color(0xffffff) }, cldS: { value: new T.Color(0x8fc0da) }, disc: { value: new T.Color(0xfff3b8) }, cover: { value: 0.55 }, sunOn: { value: 1 }, dither: { value: 1 },
  skyT: { value: new T.Color(0x8fb2cc) }, skyH: { value: new T.Color(0xe8d6b0) }, skyG: { value: new T.Color(0xd9c29a) },
  pl: { value: new T.Vector3() }, tintC: { value: new T.Color(0, 0, 0) }, tintA: { value: 0 }, flameC: { value: new T.Color(0, 0, 0) }, skyMode: { value: 0 }, mist: { value: new T.Color(0x7fae9c) }, glow: { value: new T.Color(0x4f7f88) }, star: { value: new T.Color(0xe8eef8) }, moonL: { value: new T.Color(0xe4eaf2) }, moonD: { value: new T.Color(0x04060b) }, ash: { value: new T.Color(0x9c9078) },
  sunD: { value: new T.Vector3(0.5, 0.8, 0.3).normalize() }, sunK: { value: new T.Color(0xffe2b0) },
  vxK: { value: 0 }, vxA: { value: new T.Color() }, vxB: { value: new T.Color() }, vxD: { value: new T.Vector3(0, 1, 0) }, vxArms: { value: 3 }, vxT: { value: 0 },       // the map's sky set piece (data/skyVibe.js): the vortex, the starbursts, the great moon
  sunR: { value: 0.9985 }, sunH: { value: 0 }, sunRays: { value: 0 }, sunBlack: { value: 0 }, ringC: { value: new T.Color(0xffdc90) }, rayC: { value: new T.Color(0xff9a30) }, ringK: { value: 1 }, sunP: { value: 0 },       // sunP: the sky light's swell on the beat (view/beatvis.js sunPulse, set by main.js each frame; 0 still). rays round the sun, and the evening's black sun (its ring and corona brightness ringK is driven by the bells, view/horizon.js)
        // the sun disc's size (cos of its radius) and the halo round it (data/skyVibe.js sun)
  buK: { value: 0 }, buC: { value: new T.Color() }, mfK: { value: 0 }, mfD: { value: new T.Vector3(0, 1, 0) }, mfR: { value: 0.1 }, mfL: { value: new T.Color() }, mfS: { value: new T.Color() }
};
const dirOf = (v, a) => (a === 'sun' ? v.copy(E.sunD.value) : v.set(Math.cos(a[1] * Math.PI / 180) * Math.cos(a[0] * Math.PI / 180), Math.sin(a[1] * Math.PI / 180), Math.cos(a[1] * Math.PI / 180) * Math.sin(a[0] * Math.PI / 180)));
let vibeWas = null;
export const setSunRing = k => { E.ringK.value = k; };       // the black sun's ring and corona, 0..1 (the bells step it up, the hush drops it to an ember)
const SUN0 = new T.Vector3(0.5, 0.8, 0.3).normalize();
function setVibe(v) { if (v === vibeWas) return; vibeWas = v; const x = v && v.vortex, b = v && v.bursts, m = v && v.moon, su = v && v.sun;
  if (su) { dirOf(E.sunD.value, su.dir); E.sunR.value = Math.cos(su.r || 0.055); E.sunH.value = su.halo || 0; if (su.c) E.disc.value.setHex(su.c); E.sunRays.value = su.rays || 0; E.sunBlack.value = su.style === 'blacksun' ? 1 : 0; if (su.ring) E.ringC.value.setHex(su.ring); if (su.ray) E.rayC.value.setHex(su.ray); E.ringK.value = su.ringK ?? 1; } else { E.sunD.value.copy(SUN0); E.sunR.value = 0.9985; E.sunH.value = 0; E.disc.value.setHex(0xfff3b8); E.sunRays.value = 0; E.sunBlack.value = 0; E.ringK.value = 1; }       /* a map's own sun: where it stands in the sky (the desert's rises and sets behind the blank fifth face), how big, its halo */
  E.vxK.value = x ? x.k : 0; if (x) { E.vxA.value.setHex(x.a); E.vxB.value.setHex(x.b); E.vxArms.value = x.arms || 3; dirOf(E.vxD.value, x.dir); }
  E.buK.value = b ? b.k : 0; if (b) E.buC.value.setHex(b.c);
  E.mfK.value = m ? m.k : 0; if (m) { E.mfR.value = m.r; E.mfL.value.setHex(m.l); E.mfS.value.setHex(m.s); dirOf(E.mfD.value, m.dir); } }
let gustT = 0;
export function setSkyTint(hex, flameHex, a) { E.tintC.value.setHex(hex || 0); E.flameC.value.setHex(flameHex || 0); E.tintA.value = a || 0; }       // Tier 5: the dome tints toward the lead element and its lowest quarter runs a stepped flame band
export function updateEngine(dt, look) {
  if (E.hold) return;       // the lab and the pixel tests freeze the world's clock (wind, sway, flicker) so two frames of a frozen sim are pixel-identical
  E.T.value += dt; gustT += dt;
  E.wind.value.z = 0.35 + 0.35 * (0.5 + 0.5 * Math.sin(gustT * 0.31)) + 0.2 * (0.5 + 0.5 * Math.sin(gustT * 0.83 + 1.7));       // a slow overall strength; the travelling fronts come from the noise field in gust()
  if (look) { const d = look.dome; E.skyT.value.setHex(d.top); E.skyM.value.setHex(d.mid); E.skyH.value.setHex(d.hor); E.skyG.value.setHex(d.gnd); E.cldL.value.setHex(d.cldL); E.cldS.value.setHex(d.cldS); E.cover.value = d.cover; E.sunOn.value = d.sun ? 1 : 0; E.skyMode.value = d.mode || 0; if (d.mist) E.mist.value.setHex(d.mist); if (d.glow) E.glow.value.setHex(d.glow); setVibe(look.vibe || null); if (look.vibe && look.vibe.vortex && look.vibe.vortex.dir === 'sun') E.vxD.value.copy(E.sunD.value); }
  if (!(typeof document !== 'undefined' && document.body && document.body.classList.contains('rm'))) E.vxT.value += dt * ((vibeWas && vibeWas.vortex && vibeWas.vortex.speed) || 1);       // the sky's slow turn and twinkle hold still with reduce motion
}
// GLSL shared by the engine shaders. N() reads the noise at a normalised coordinate; gust() is the ONE wind field (grass, trees, water, particles); skyBase() is the banded sky gradient the dome, the fog and the water agree on;
// bayer() is the one 4x4 ordered-dither threshold (sky, fog and haze only: amendment 1).
export const GLSL = `
uniform sampler2D uN; uniform float uT; uniform vec3 uWind; uniform vec3 uSkyT; uniform vec3 uSkyH; uniform vec3 uSkyG; uniform vec3 uSunD; uniform vec3 uSunK;
vec4 N(vec2 u) { return texture2D(uN, u); }
float hsh(vec2 t) { return texture2D(uN, (floor(t) + 0.5) / 64.0).b; }
float gust(vec2 p) {                                       // a travelling front: a sharp leading edge, a long tail behind it, broken into patches by the noise, crossing the ground at about 9 m/s with 40 m between fronts
  vec2 d = normalize(uWind.xy);
  float s = dot(p, d) * 0.025 - uT * 0.22 + 0.35 * (N(p * 0.013).r - 0.5), ph = fract(s);
  float front = smoothstep(0.0, 0.05, ph) * (1.0 - smoothstep(0.05, 0.5, ph));
  float gp = smoothstep(0.25, 0.65, N(p * 0.015 + 0.2).a);
  return mix(0.15, 1.0, front * gp) * uWind.z;
}
vec3 skyBase(vec3 d) {
  float k = floor(sqrt(max(d.y, 0.0)) * 12.0 + 0.5) / 12.0;
  vec3 c = mix(uSkyH, uSkyT, k);
  float s = max(dot(d, uSunD), 0.0); c += uSunK * pow(s, 6.0) * 0.18 * (1.0 - 0.5 * k);
  return mix(c, uSkyG, smoothstep(0.0, -0.1, d.y));
}
float bayer() { vec2 f = floor(gl_FragCoord.xy); float x0 = mod(f.x, 2.0), x1 = floor(mod(f.x, 4.0) / 2.0), y0 = mod(f.y, 2.0), y1 = floor(mod(f.y, 4.0) / 2.0); return (abs(x0 - y0) * 8.0 + y0 * 4.0 + abs(x1 - y1) * 2.0 + y1 + 0.5) / 16.0; }
`;
export function engineUniforms() { return { uN: E.noise, uT: E.T, uWind: E.wind, uSkyT: E.skyT, uSkyH: E.skyH, uSkyG: E.skyG, uSunD: E.sunD, uSunK: E.sunK }; }

// ---- the actor light (per stage, in look.js): a flat fill and a soft key from above and behind the camera, added to ACTORS ONLY (duelist, summons, enemies, bosses), never to scenery or the floor.
// It is added in the material's own fragment shader, so the floor under an actor is untouched. Stage 1's values are zero, so its picture is exactly today's. k scales it (enemies a little weaker).
export const ACTOR = { lift: { value: new T.Color(0, 0, 0) }, key: { value: new T.Color(0, 0, 0) } };
export function setActorLight(a) { if (a) { ACTOR.lift.value.setRGB(a.lift[0], a.lift[1], a.lift[2]); ACTOR.key.value.setRGB(a.key[0], a.key[1], a.key[2]); } else { ACTOR.lift.value.setRGB(0, 0, 0); ACTOR.key.value.setRGB(0, 0, 0); } }
export function actorLit(mat, k = 1) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = sh => {
    if (prev) prev(sh); sh.uniforms.uALift = ACTOR.lift; sh.uniforms.uAKey = ACTOR.key;
    sh.vertexShader = 'varying vec3 vANormal;\n' + sh.vertexShader.replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>\n vANormal = transformedNormal;');       // r128's Lambert has no normal in the fragment: send the view-space one
    sh.fragmentShader = 'uniform vec3 uALift; uniform vec3 uAKey; varying vec3 vANormal;\n' + sh.fragmentShader.replace('#include <envmap_fragment>', '#include <envmap_fragment>\n outgoingLight += (uALift * (0.55 + 0.45 * dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11))) + uAKey * diffuseColor.rgb * max(dot(normalize(vANormal), vec3(0.0, 0.62, 0.78)), 0.0)) * ' + k.toFixed(2) + ';');
  };
  const key = mat.customProgramCacheKey ? mat.customProgramCacheKey.bind(mat) : null; mat.customProgramCacheKey = () => (key ? key() : '') + 'actorlit' + k.toFixed(2);
  return mat;
}

// ---- wind on instanced scenery: bends each instance along the gust direction by its height, read from the one gust() field at the instance's own spot (grass: tip lean and flutter; trees: a slow lean that lags the front).
// k = { h: height that counts as full bend (m), lean: metres of lean at full height in a full gust, flut: flutter in metres }. View only; vertex shader, so no per-frame upload.
export function windify(mat, k) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = sh => {
    if (prev) prev(sh); const u = engineUniforms(); for (const n in u) sh.uniforms[n] = u[n];
    sh.vertexShader = GLSL.slice(0, GLSL.indexOf('float bayer()')) + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
 { mat3 im_ = mat3(modelMatrix * instanceMatrix); vec3 ip_ = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; float g_ = gust(ip_.xz), hh_ = clamp(transformed.y / ${k.h.toFixed(2)}, 0.0, 1.0); hh_ *= hh_;
  float fl_ = sin(uT * 4.3 + ip_.x * 1.7 + ip_.z * 2.3 + transformed.x * 3.0) * ${k.flut.toFixed(3)} * g_;
  vec2 wd_ = normalize(uWind.xy); vec3 dw_ = vec3(wd_.x, 0.0, wd_.y) * (0.12 + 0.88 * g_) * ${k.lean.toFixed(3)} * hh_ + vec3(fl_ * hh_, 0.0, -fl_ * hh_);
  transformed += vec3(dot(im_[0], dw_), dot(im_[1], dw_), dot(im_[2], dw_)) / max(dot(im_[0], im_[0]), 1e-4); }
#endif`);
  };
  const key = mat.customProgramCacheKey ? mat.customProgramCacheKey.bind(mat) : null; mat.customProgramCacheKey = () => (key ? key() : '') + 'windify' + k.h + k.lean + k.flut;
  return mat;
}

// ---- the shadow mask and the fog, on the ground and wall materials (engine plan step 8). The mask is baked once per stage (view/scenery.js) as tree, boulder and bush shadows on a top-down texture; the shader reads it at the pixel's own
// spot, nudged by the gust so the shadows sway with the canopies, and darkens the ground by a stepped amount; cloud shadows come from the same noise as the sky clouds, drifting with the wind. Fog is one formula here: height-dense low, capped
// (0.55 on far pieces so the rim keeps its silhouette) with continuous coverage to avoid crawling dots. Everything is view only and costs no extra draws.
const blackTex = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1, T.RGBAFormat); blackTex.needsUpdate = true;
export const MASK = { tex: { value: blackTex }, box: { value: new T.Vector4(-232, -232, 464, 464) }, k: { value: 0 }, ck: { value: 0 } };
// the stain map (spec 6.7, Tier 5): up to 6 stamped discs the ground shader recolours in an element's tone while the ground's own pattern stays visible (a mix, never a solid fill), ragged at the edge, 30% calmer inside 3 m of the duelist (the quiet eye)
export const STAIN = { a: { value: Array.from({ length: 6 }, () => new T.Vector4()) }, c: { value: Array.from({ length: 6 }, () => new T.Color()) }, k: { value: Array.from({ length: 6 }, () => new T.Color()) }, n: { value: 0 } };
// enemy warnings stay exactly as drawn: the ground stain leaves out every live telegraph footprint (up to 12 nearest the duelist). kind 0 lane, 1 disc, 2 fan
export const TELE = { a: { value: Array.from({ length: 12 }, () => new T.Vector4()) }, b: { value: Array.from({ length: 12 }, () => new T.Vector4()) }, n: { value: 0 } };
export function setTele(list, px, pz) { const c = []; for (const o of list) if (o.on) c.push(o); c.sort((p, q) => ((p.x - px) ** 2 + (p.z - pz) ** 2) - ((q.x - px) ** 2 + (q.z - pz) ** 2)); const n = Math.min(12, c.length); for (let i = 0; i < n; i++) { const o = c[i]; if (o.type === 0) { TELE.a.value[i].set(o.x, o.z, o.len, 0); TELE.b.value[i].set(o.dx, o.dz, o.w, 0); } else if (o.type === 1) { TELE.a.value[i].set(o.x, o.z, o.r, 0); TELE.b.value[i].set(0, 1, 0, 1); } else { TELE.a.value[i].set(o.x, o.z, o.r, 0); TELE.b.value[i].set(o.dx, o.dz, Math.cos((o.arc || 360) * Math.PI / 360), 2); } } TELE.n.value = n; }
export function setStains(list) { const n = Math.min(6, list.length); for (let i = 0; i < n; i++) { { const t = list[i].t, w = t === undefined ? 1 : Math.max(0, Math.min(1, t / 0.25, (8 - t) / 2.5)); STAIN.a.value[i].set(list[i].x, list[i].z, list[i].r, w); } /* w: a mark fades in over 0.25 s and out over its last 2.5 s instead of popping */ STAIN.c.value[i].setHex(list[i].hex); STAIN.k.value[i].setHex(list[i].hexK || list[i].hex); } STAIN.n.value = n; }
export function setShadeMask(tex, look) { MASK.tex.value = tex || blackTex; const d = look && look.dome; MASK.k.value = tex && d ? (d.shade || 0) : 0; MASK.ck.value = d && d.cover > 0.02 ? 0.12 : 0; }
// terrain blending: the ground tone is chosen per pixel from two octaves of the shared noise plus a fine ragged term, so the borders between the three sand tones wander instead of running along the 8 m cells (hard borders, no cross-fade)
const TERRAIN = `#include <color_fragment>
 { vec2 q = vWP.xz; float tn = N(q * 0.008 + 0.3).a * 0.65 + N(q * 0.022 + 0.6).r * 0.35 + (N(q * 0.35).g - 0.5) * 0.14 + (N(q * 1.1 + 0.2).r - 0.5) * 0.05;
   diffuseColor.rgb *= tn < 0.4 ? uS2 : tn < 0.6 ? uS0 : uS1; }`;
export function groundLit(mat, cap = 1, sand = null) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = sh => {
    if (prev) prev(sh); const u = engineUniforms(); for (const n in u) sh.uniforms[n] = u[n]; sh.uniforms.uStainA = STAIN.a; sh.uniforms.uStainC = STAIN.c; sh.uniforms.uStainK = STAIN.k; sh.uniforms.uStainN = STAIN.n; sh.uniforms.uTeleA = TELE.a; sh.uniforms.uTeleB = TELE.b; sh.uniforms.uTeleN = TELE.n; sh.uniforms.uPl = E.pl; sh.uniforms.uMask = MASK.tex; sh.uniforms.uMaskB = MASK.box; sh.uniforms.uMaskK = MASK.k; sh.uniforms.uCloudK = MASK.ck; sh.uniforms.uCover = E.cover; if (sand) { sh.uniforms.uS0 = { value: new T.Color(sand[0]) }; sh.uniforms.uS1 = { value: new T.Color(sand[1]) }; sh.uniforms.uS2 = { value: new T.Color(sand[2]) }; }
    sh.vertexShader = 'varying vec3 vWP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = GLSL + (sand ? 'uniform vec3 uS0; uniform vec3 uS1; uniform vec3 uS2;\n' : '') + 'uniform vec4 uStainA[6]; uniform vec3 uStainC[6]; uniform vec3 uStainK[6]; uniform int uStainN; uniform vec4 uTeleA[12]; uniform vec4 uTeleB[12]; uniform int uTeleN; bool inTele(vec2 p) { for (int k = 0; k < 12; k++) { if (k >= uTeleN) break; vec4 A = uTeleA[k], B = uTeleB[k]; vec2 d = p - A.xy; if (B.w < 0.5) { float a = dot(d, B.xy), c = -d.x * B.y + d.y * B.x; if (a > -0.3 && a < A.z + 0.3 && abs(c) < B.z * 0.5 + 0.3) return true; } else if (B.w < 1.5) { if (length(d) < A.z + 0.3) return true; } else { float l = length(d); if (l < A.z + 0.3 && (l < 0.5 || dot(d / l, B.xy) > B.z)) return true; } } return false; } uniform vec3 uPl; uniform sampler2D uMask; uniform vec4 uMaskB; uniform float uMaskK; uniform float uCloudK; uniform float uCover; varying vec3 vWP;\n' + (sand ? sh.fragmentShader.replace('#include <color_fragment>', TERRAIN) : sh.fragmentShader).replace('#include <fog_fragment>', `#ifdef USE_FOG
 { vec2 wxz = vWP.xz; float gg = gust(wxz); vec2 wd = normalize(uWind.xy), sp = wxz - wd * (0.12 + 0.88 * gg) * 0.6;
  float tm = smoothstep(0.42, 0.58, texture2D(uMask, (sp - uMaskB.xy) / uMaskB.zw).r);
  float cn = N(wxz * 0.012 + uWind.xy * uT * 0.0012).r * 0.62 + N(wxz * 0.032 + 3.0).a * 0.38, cs = smoothstep(0.927 - uCover, 1.095 - uCover, cn);
  gl_FragColor.rgb *= 1.0 - uMaskK * tm - uCloudK * cs;
  gl_FragColor.rgb += vec3(0.018,0.022,0.048)*cs*uCloudK;
  float quiet = 0.3 + 0.7 * smoothstep(1.5, 4.5, length(wxz - uPl.xz)); float luma = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
  for (int si = 0; si < 6; si++) { if (si >= uStainN) break; float sd = length(wxz - uStainA[si].xy) / uStainA[si].z + (N(wxz * 0.35).g - 0.5) * 0.14; if (sd < 1.0 && !inTele(wxz)) { float cd = N(wxz * 0.09).g, crack = smoothstep(0.80, 0.93, cd), pls = 0.5 + 0.5 * sin(uT * 1.1 + floor(wxz.x * 0.09) * 1.7 + floor(wxz.y * 0.09) * 2.3); vec3 plate = uStainC[si] * (0.45 + 0.7 * luma), ck = min(uStainK[si] * (1.0 + 0.35 * pls), vec3(1.0)); gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(plate, ck, crack), (0.3 + 0.5 * crack) * quiet * uStainA[si].w); } }
  float fd = smoothstep(fogNear, fogFar, fogDepth) * mix(1.3, 0.8, clamp(vWP.y / 30.0, 0.0, 1.0));
  fd = max(fd, smoothstep(fogFar, fogFar * 1.15, fogDepth));
  fd = clamp(fd, 0.0, ${cap.toFixed(2)}); gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fd); }
#endif`);
  };
  const key = mat.customProgramCacheKey ? mat.customProgramCacheKey.bind(mat) : null; mat.customProgramCacheKey = () => (key ? key() : '') + 'groundlit' + cap + (sand ? 's' : '');
  return mat;
}

// ---- the sky dome (engine plan step 2): a continuous gradient in direction space, a sun disc with a stepped glow, and clouds from the one noise texture
// (two cover levels, a lit and a shade colour, scrolling with the wind, fading toward the horizon). The dither is allowed on sky only (amendment 1). Stage 2 and 3 have no sun and no clouds.
export function makeSky() {
  const u = Object.assign({ uTintC: E.tintC, uTintA: E.tintA, uFlameC: E.flameC, uMode: E.skyMode, uMist: E.mist, uGlow: E.glow, uStar: E.star, uMoonL: E.moonL, uMoonD: E.moonD, uAsh: E.ash, uCover: E.cover, uSunOn: E.sunOn, uSunP: E.sunP, uDither: E.dither, uSkyM: E.skyM, uCldL: E.cldL, uCldS: E.cldS, uDisc: E.disc, uSunR: E.sunR, uSunH: E.sunH, uSunRays: E.sunRays, uSunBlack: E.sunBlack, uRingC: E.ringC, uRayC: E.rayC, uRingK: E.ringK, uVxK: E.vxK, uVxA: E.vxA, uVxB: E.vxB, uVxD: E.vxD, uVxArms: E.vxArms, uVxT: E.vxT, uBuK: E.buK, uBuC: E.buC, uMfK: E.mfK, uMfD: E.mfD, uMfR: E.mfR, uMfL: E.mfL, uMfS: E.mfS }, engineUniforms());
  const mat = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, depthTest: true, depthFunc: T.LessEqualDepth, fog: false, uniforms: u,
    vertexShader: 'varying vec3 vD; void main() { vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w; }',
    fragmentShader: GLSL + `
    uniform vec3 uTintC; uniform float uTintA; uniform vec3 uFlameC; uniform float uMode; uniform vec3 uMist; uniform vec3 uGlow; uniform vec3 uStar; uniform vec3 uMoonL; uniform vec3 uMoonD; uniform vec3 uAsh;
    uniform float uCover; uniform float uSunOn; uniform float uDither; uniform vec3 uSkyM; uniform vec3 uCldL; uniform vec3 uCldS; uniform vec3 uDisc; uniform float uSunR; uniform float uSunH; uniform float uSunRays; uniform float uSunBlack; uniform vec3 uRingC; uniform vec3 uRayC; uniform float uRingK; uniform float uSunP; varying vec3 vD;
    uniform float uVxK; uniform vec3 uVxA; uniform vec3 uVxB; uniform vec3 uVxD; uniform float uVxArms; uniform float uVxT; uniform float uBuK; uniform vec3 uBuC; uniform float uMfK; uniform vec3 uMfD; uniform float uMfR; uniform vec3 uMfL; uniform vec3 uMfS;
    vec2 gno(vec3 d, vec3 ax) { vec3 ex = normalize(cross(ax, vec3(0.0, 1.0, 0.0)) + vec3(1e-4, 0.0, 0.0)), ey = cross(ex, ax); float ca = max(dot(d, ax), 1e-3); return vec2(dot(d, ex), dot(d, ey)) / ca; }
    void main() {
      vec3 d = normalize(vD); float th = (bayer() - 0.5) * 0.055;
      float k = sqrt(max(d.y, 0.0));
      vec3 c = k < 0.4 ? mix(uSkyH, uSkyM, k / 0.4) : mix(uSkyM, uSkyT, (k - 0.4) / 0.6);
      float s = max(dot(d, uSunD), 0.0);
      // The Fifth Seat. Lit vapour under the slate, long pennants of
      // moonlight overhead. Unroll on a sphere so the sky has no seam.
      bool highCourt = uMode > 2.5;
      if (highCourt) {
        float litSide = dot(d.xz,vec2(-.932,-.362));
        float belt = 1.-smoothstep(.0,.36,d.y);
        vec3 ink = mix(vec3(.052,.067,.205),vec3(.09,.168,.333),belt);
        vec3 pearl = mix(vec3(.53,.37,.595),vec3(.973,.654,.5),.5+.5*litSide);
        c = mix(ink,pearl,belt*belt);
        if (d.y > .012 && d.y < .6) {
          vec2 ripple = d.xz*.56+vec2(.0, .00093*uVxT);
          vec4 wisp = N(ripple);
          float sweep = d.y + d.z*.105 - .055*wisp.r;
          float silk = (1.-smoothstep(.0,.038,abs(sweep-.194)))*.57;
          silk += (1.-smoothstep(.003,.008,abs(sweep-.221)))*.4;
          float sheet = smoothstep(.11,.23,sweep)*(1.-smoothstep(.23,.398,sweep));
          float rim = smoothstep(.35,.77,wisp.a);
          c += (.32*sheet+silk) * rim * vec3(.09,.288,.233);
        }
      }
      // The Open Desert sunrise. High streamers use the wind clock which
      // holds on Reduce motion. World-space arcs stay put through a pan.
      bool dawn = uSunOn > .5 && uSunRays > .5 && uSunBlack < .5;
      if (dawn) {
        float low = 1.0 - smoothstep(.03,.41,d.y);
        float sheen = smoothstep(.54,.992,s);
        vec3 indigo = mix(vec3(.32,.27,.51),vec3(.18,.26,.5),smoothstep(.32,.95,d.y));
        vec3 bank = mix(vec3(.93,.52,.53),vec3(1.,.715,.48),sheen);
        c = mix(c,mix(indigo,bank,low),.56);
        if (d.y > .06 && d.y < .81) {
          float driftX = uVxT * .0018;
          vec2 st = d.xz*.51 + d.y*vec2(.46,.23);
          float billow = N(st + vec2(driftX, .09)).r;
          float fold = d.y + billow*.103 - d.x*.056;
          float ripple = N(vec2(d.z*.29+driftX,fold*1.44)).g;
          float bank1 = fold + .035*ripple;
          float band = smoothstep(.233,.242,bank1)*(1.-smoothstep(.258,.331,bank1));
          float silk = smoothstep(.386,.391,bank1)*(1.-smoothstep(.398,.444,bank1));
          float eddy = smoothstep(.16,.63,billow)*(1.-smoothstep(.86,.98,s));
          c = mix(c,vec3(1.,.734,.602),(.31*band+.225*silk)*eddy);
        }
      }
      if (uSunOn > 0.5) { c += uSunK * pow(s, 6.0) * 0.18 * (1.0 - 0.5 * k) * (1.0 + 2.0 * uSunP); float sr = acos(clamp(uSunR, -1.0, 1.0)) * (1.0 + uSunP), sa = acos(clamp(s, -1.0, 1.0)); float rays = 0.0; if (uSunRays > 0.5) { vec3 sx = normalize(cross(uSunD, vec3(0.0, 1.0, 0.0)) + vec3(0.0001, 0.0, 0.0)), sy = cross(sx, uSunD); float an = atan(dot(d, sy), dot(d, sx)) / 6.2832 + 0.5, q = an * uSunRays, f = fract(q) - 0.5, L = sr * (mod(floor(q), 2.0) < 0.5 ? 3.1 : 2.2), t = clamp((sa - sr) / (L - sr), 0.0, 1.0); rays = step(sr, sa) * step(sa, L) * step(abs(f), 0.2 * (1.0 - t)); }       // rays: long and short by turns, tapering, stepped like the rest of the sky
      if (uSunBlack > 0.5) { c += uRayC * uSunH * uRingK * (floor(smoothstep(sr * 3.6, sr * 1.05, sa) * 5.0 + 0.5 + th * uDither) / 5.0) * 0.5; c = mix(c, uRayC * (0.6 + 0.6 * uRingK), rays * (0.35 + 0.6 * uRingK)); c = mix(c, uRingC * (0.3 + 0.9 * uRingK), step(sa, sr * 1.12) * min(1.0, 0.25 + uRingK)); c = mix(c, uDisc, step(sa, sr * 0.88)); }       // the black sun: a dark disc, a thin burning ring and a corona of rays, all as bright as the bells have made them
      else {
        if(dawn) {
          // Two lines of beaten gold around the disc of the missing sealer.
          float rr = sa / max(sr,.001);
          float etch = 1.-smoothstep(.012,.052,abs(rr-1.27));
          etch += .52*(1.-smoothstep(.008,.043,abs(rr-1.52)));
          float bloom = 1.-smoothstep(1.,4.1,rr);
          c = mix(c,vec3(1.,.677,.344),bloom*.49);
          c += vec3(.115,.083,.044)*bloom;
          c = mix(c,vec3(1.,.854,.535),rays*.78);
          c += vec3(.13,.153,.17)*etch;
        } else {
          c += uDisc * uSunH * (1.-smoothstep(sr*1.05,sr*3.8,sa))*.55*(1.+2.*uSunP);
        }
        c = mix(c, uDisc, 1.0 - smoothstep(sr * 0.977, sr * 1.025, sa));
      } }       // the disc, and a stepped halo round it when the map asks for one
      if (uCover > 0.02 && d.y > 0.02) {
        vec2 p = d.xz / (d.y + 0.22) * 1.6 + uWind.xy * uT * 0.004;
        float n = N(p * 0.07).r * 0.62 + N(p * 0.19 + 3.0).a * 0.38, cv = smoothstep(0.948 - uCover, 1.25 - uCover, n);
        // Long cloud banks, light on their upper edge. Keep the contrast below
        // that of landmarks as a camera pans or flies through the gates.
        cv *= 0.84 + 0.16 * smoothstep(1.0 - uCover, 1.18 - uCover, n);
        float lit = N(p * 0.07 + vec2(0.03, -0.02)).r; vec3 cc = mix(uCldS, uCldL, smoothstep(-0.05, 0.18, n - lit));
        c = mix(c, cc, cv * smoothstep(0.02, 0.2, d.y) * (dawn ? 0.39 * (1.-smoothstep(.94,.99,s)) : 0.65));
      }
      if (uMode > 0.5 && uMode < 1.5 && d.y > 0.0) {
        float az = atan(d.z, d.x) / 6.2832 * 3.0;
        float b1 = smoothstep(0.05, 0.0, abs(d.y - 0.075)) * smoothstep(0.38, 0.7, N(vec2(az + uT * 0.004, 0.31)).r);
        float b2 = smoothstep(0.04, 0.0, abs(d.y - 0.17)) * smoothstep(0.42, 0.74, N(vec2(az * 1.3 - uT * 0.003, 0.67)).a) * 0.7;
        float mb = floor(max(b1, b2) * 3.0 + 0.5 + th * uDither * 0.8) / 3.0;
        c = mix(c, uMist, mb * 0.6);
        float gs = max(dot(d, normalize(vec3(-0.6, 0.14, -0.5))), 0.0);
        c += uGlow * (floor(pow(gs, 14.0) * 4.0 + 0.5 + th * uDither) / 4.0) * 0.5;
      }
      if (uVxK > 0.0 && d.y > -0.02 && dot(d, uVxD) > 0.05) {       // the vortex: banded spiral arms turning slowly round a bright core, noise-broken, fading out toward the horizon
        vec2 q = gno(d, uVxD); float r = length(q), ph = atan(q.y, q.x), sw = ph * uVxArms + log(r + 0.03) * 6.0 - uVxT * 0.06, arm = 0.5 + 0.5 * sin(sw), nn = N(q * 0.45 + vec2(uVxT * 0.002, 0.0)).r;
        float fall = smoothstep(1.7, 0.1, r), v = clamp(arm * 0.8 + nn * 0.45 - 0.3, 0.0, 1.0) * fall; v = floor(v * 4.0 + 0.5 + th * uDither * 0.8) / 4.0;
        vec3 vc = mix(uVxA, uVxB, smoothstep(0.35, 0.95, arm * fall + nn * 0.25));
        c = mix(c, vc, v * uVxK * smoothstep(0.0, 0.14, d.y)); c += uVxB * (floor(smoothstep(0.22, 0.0, r) * 4.0 + 0.5) / 4.0) * 0.55 * uVxK;
        float sr = hsh(floor(q * 90.0) + 17.0); if (sr > 0.985 && arm > 0.55) c = mix(c, vec3(1.0), 0.7 * fall * uVxK);
      }
      if (uBuK > 0.0 && d.y > 0.04) {       // starbursts: one in a few sky cells, a bright core with long cross rays and short diagonal ones, twinkling slowly
        float el = asin(clamp(d.y, -1.0, 1.0)); vec2 g = vec2(atan(d.z, d.x) * cos(el), el) * 7.0, ci = floor(g), cf = fract(g) - 0.5; float h = hsh(ci * 3.0 + vec2(13.0, 7.0));
        if (h > 0.7) { vec2 o = vec2(hsh(ci + vec2(5.0, 1.0)), hsh(ci + vec2(9.0, 3.0))) - 0.5, p = cf - o * 0.5; float w = (h - 0.7) / 0.3, tw = 0.65 + 0.35 * sin(uVxT * (0.35 + h * 0.5) + h * 40.0);
          vec2 pd = vec2(p.x + p.y, p.x - p.y) * 0.7071; float L = 0.07 + 0.15 * w;
          float b = smoothstep(0.05, 0.0, length(p)) * 1.4 + 0.85 * max(smoothstep(0.016, 0.0, abs(p.y)) * smoothstep(L, 0.0, abs(p.x)), smoothstep(0.016, 0.0, abs(p.x)) * smoothstep(L, 0.0, abs(p.y))) + 0.5 * max(smoothstep(0.01, 0.0, abs(pd.y)) * smoothstep(L * 0.45, 0.0, abs(pd.x)), smoothstep(0.01, 0.0, abs(pd.x)) * smoothstep(L * 0.45, 0.0, abs(pd.y)));
          c = mix(c, uBuC, clamp(b * (0.45 + 0.55 * w) * tw * uBuK * smoothstep(0.04, 0.2, d.y), 0.0, 1.0)); }
      }
      float mfOn = 0.0;
      if (uMfK > 0.0 && dot(d, uMfD) > 0.5) {       // the great moon with a sleeping face: craters, a shaded limb, closed eyes with lashes, brows, a small smile, soft cheeks; a halo round it
        vec2 m = gno(d, uMfD) / (uMfR * (1.0 + 0.5 * uSunP)); float r = length(m);
        if (r < 1.0) { mfOn = 1.0; vec3 mc = uMfL; float cr = N(m * 0.22 + 0.37).r, cr2 = N(m * 0.5 + 0.11).a; mc = mix(mc, uMfS, step(0.68, cr) * 0.45 + step(0.74, cr2) * 0.25);
          mc = mix(mc, uMfS, smoothstep(0.55, 1.0, length(m - vec2(-0.25, 0.3))) * 0.7);
          float ln = 0.0; for (int i = 0; i < 2; i++) { vec2 e = vec2(i == 0 ? -0.33 : 0.33, 0.1), de = m - e; float ar = abs(length(de) - 0.17); if (ar < 0.03 && de.y < -0.02) ln = 1.0; if (de.y < -0.1 && abs(abs(de.x) - 0.12) < 0.02 && length(de) < 0.27 && length(de) > 0.17) ln = 1.0;
            vec2 db = m - vec2(e.x, e.y + 0.08); if (abs(length(db) - 0.24) < 0.022 && db.y > 0.17) ln = 1.0; if (length(m - vec2(e.x * 1.25, -0.16)) < 0.13) mc = mix(mc, vec3(1.0, 0.62, 0.62), 0.28); }
          vec2 ds = m - vec2(0.0, 0.02); if (abs(length(ds) - 0.36) < 0.026 && ds.y < -0.27 && abs(ds.x) < 0.2) ln = 1.0;
          if (length(m - vec2(0.04, -0.06)) < 0.075) mc = mix(mc, uMfS, 0.35);
          mc = mix(mc, uMfS * 0.45, ln); c = mix(c, mc, uMfK); }
        else c += uMfL * (floor(smoothstep(1.9, 1.0, r) * 4.0 + 0.5 + th * uDither) / 4.0) * 0.22 * uMfK * (1.0 + 2.0 * uSunP);
      }
      if (uMode > 1.5 && d.y > 0.0 && mfOn < 0.5) {
        vec2 sc = floor(vec2(atan(d.z, d.x) * 573.0, asin(clamp(d.y, -1.0, 1.0)) * 573.0));
        vec2 so = floor(sc / 64.0).yx * vec2(23.0, 37.0);
        float h1 = hsh(sc + so), h2 = hsh(sc + so + vec2(11.0, 29.0)), h3 = hsh(sc + so + vec2(41.0, 7.0)), h4 = hsh(sc.yx + so);
        if (h1 > 0.93 && h2 > 0.93 && h3 > 0.93) { float tw = h4 > 0.5 ? 0.65 + 0.35 * sin(uT * (0.5 + h4) + h1 * 40.0) : 1.0; c = mix(c, uStar, (0.55 + 0.45 * h3) * tw * smoothstep(0.02, 0.2, d.y)); }
        vec3 ed = normalize(vec3(-0.85, 0.5, -0.25)), ex = normalize(cross(ed, vec3(0.0, 1.0, 0.0))), ey = cross(ed, ex);
        float a = acos(clamp(dot(d, ed), -1.0, 1.0)), R = 0.075 * (1.0 + 0.5 * uSunP);
        if (a < R + 0.05 && uMfK <= 0.0) {
          float phi = atan(dot(d, ey), dot(d, ex)) / 6.2832 * 28.0, fi = floor(phi), fr = phi - fi, len = 0.012 + 0.03 * hsh(vec2(fi + 3.0, 5.0)) * hsh(vec2(fi * 0.5 + 9.0, 2.0));
          if (a < R - 0.004) c = uMoonD;
          if (abs(a - R) < 0.0042) c = uMoonL;
          else if (a > R && a < R + len && abs(fr - 0.5) < 0.14 * (1.0 - (a - R) / len)) c = uAsh;
        }
      }
      if (uTintA > 0.0 && d.y > 0.0) { c = mix(c, uTintC, uTintA); float az3 = atan(d.z, d.x) / 6.2832 * 42.0, cell3 = floor(az3), cf3 = fract(az3), nh3 = N(vec2(cell3 * 0.173, floor(uT * 8.0) / 64.0 * 3.0)).r, lim3 = 0.03 + 0.2 * (0.3 + 0.7 * nh3) * (1.0 - 1.5 * abs(cf3 - 0.5)); if (d.y < lim3) c = mix(c, uFlameC, d.y < lim3 * 0.45 ? 0.95 : (d.y < lim3 * 0.8 ? 0.8 : 0.62)); }
      if (highCourt) {
        // The lower half of the dome is a slowly travelling sea of clouds.
        // Camera displacement supplies parallax at takeoff, the wind stops
        // in Reduce motion. The closest edge catches a thin line of gold.
        if (d.y < .065) {
          float pitch = max(-d.y,0.);
          vec2 p = d.xz*(.42/(.225+pitch)) + cameraPosition.xz*.0021;
          vec2 scroll = vec2(uVxT*.0021,uVxT*.00065);
          vec4 loft = N(p+scroll);
          vec4 trim = N(2.28*p-scroll*.4);
          float crest = (1.-loft.g)*.225 + .515*loft.r + trim.a*.167 + .093*trim.r;
          float fill = smoothstep(.395,.51,crest);
          float shear = N(p+scroll+vec2(.014,.024)).r;
          float lip = smoothstep(.044,.14,loft.r-shear)*smoothstep(.47,.62,crest);
          vec3 shadow = mix(vec3(.316,.263,.518),vec3(.096,.132,.294),smoothstep(.0,.66,pitch));
          vec3 billow = mix(vec3(.592,.472,.662),vec3(.213,.277,.538),smoothstep(.0,.62,pitch));
          vec3 veil = mix(shadow,billow,.8*fill+.2*loft.a);
          veil += vec3(.124,.1,.112)*smoothstep(.55,.585,crest);
          veil += vec3(.253,.17,.096)*lip;
          c = mix(c,veil,smoothstep(-.062,.193,-d.y+(crest-.5)*.12));
        }
      } else {
        c = mix(c, uSkyG, 1.-smoothstep(-0.1,0.0,d.y));
      }
      gl_FragColor = vec4(c, 1.0);
    }` });
  const m = new T.Mesh(new T.SphereGeometry(500, 24, 12), mat); m.frustumCulled = false; m.renderOrder = 100; return m;       // the sky is drawn LAST among the opaque draws, at depth 1 with LEQUAL, so it only shades the pixels nothing else covered (spec 2.12 d)
}


// Geometry already carries split face normals. The Godot mirror additionally
// uses a flat-shading tag to choose a material. The bundled WebGL Lambert in
// Three r128 has no such option and warns once per instance when given it.
export function facetedLambert(parameters) {
  const mat = new T.MeshLambertMaterial(parameters);
  if (mat.flatShading !== undefined) mat.flatShading = true;
  return mat;
}
