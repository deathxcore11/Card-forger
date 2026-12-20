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
// the haze on the far range: the whole height of it reads as one solid hazed shape (never thinning to the sky at its foot), only a touch paler at its very foot (a strong pale band there read as a painted strip along the land: owner's review desk, 14 Dec)
function farHaze(mat, base, glow) {
  mat.userData.hzB = { value: base }; if (glow) { GLOW.c.value.copy(glow.c); GLOW.k.value = glow.k; }
  const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey ? mat.customProgramCacheKey.bind(mat) : () => '';
  mat.onBeforeCompile = sh => { if (prev) prev(sh); sh.uniforms.uHzB = mat.userData.hzB; if (glow) { sh.uniforms.uGlowC = GLOW.c; sh.uniforms.uGlowK = GLOW.k; sh.uniforms.uFT = FT; sh.vertexShader = 'attribute float glow; varying float vGlow;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vGlow = glow;'); sh.fragmentShader = 'uniform vec3 uGlowC; uniform float uGlowK; uniform float uFT; varying float vGlow;\n' + sh.fragmentShader.replace(/\}\s*$/, ' gl_FragColor.rgb += uGlowC * vGlow * uGlowK * (0.8 + 0.2 * sin(uFT * 0.9 + vWP.x * 0.004 + vWP.z * 0.003));\n}'); } sh.fragmentShader = 'uniform float uHzB;\n' + sh.fragmentShader.replace('0.0, 1.00);', '0.0, mix(0.46, 0.7, smoothstep(2000.0, 3400.0, fogDepth)) + 0.1 * (1.0 - smoothstep(uHzB, uHzB + 20.0, vWP.y)));').replace('float fd = smoothstep(fogNear, fogFar, fogDepth) * mix(1.3, 0.8, clamp(vWP.y / 30.0, 0.0, 1.0));', 'float fd = 1.0;'); };
  mat.customProgramCacheKey = () => key() + 'farhaze' + (glow ? 'g' : '');
}
const FT = { value: 0 }, GLOW = { c: { value: new T.Color() }, k: { value: 0 } };
const R0 = 2000, DEPTH = 1400, NA = 1080, NR = 16, TAU = Math.PI * 2, D2R = Math.PI / 180;
// the carved faces' frames (data/skyVibe.js MOUNTAIN_FACE), in units: a row is a mountain carved with heads L apart at rr metres out (the row's step sets the unit), end crags
// crag wide, the forecourt foot units under the heads' level, the ridge at crown over each head and about saddle between them, the heads at head of their first size;
// a single face stands rr out at k of its old size
const TEMPLE = { rr: 2200, L: 48, crag: 14, foot: 46, saddle: 11, crown: 25, head: 1.1 }, SINGLE = { rr: 2130, k: 0.75 };

// map: the big map (rangeH); colour(x, z, y, nx, ny, nz): the ground's colour rule; baseY: the land's level; seed: the run seed; theme: the map theme (far kits)
export function buildHorizon(map, colour, baseY, seed, theme) {
  const LK = Object.assign({}, (theme && theme.edge && theme.edge.look) || {}, theme && theme.storm ? { mist: theme.storm.c, mistA: theme.storm.a, mistH: theme.storm.h, mistY: theme.storm.h * 0.42, mistV: theme.storm.v, mistR: -80 } : {}), night = theme && theme.time === 'night', dusk = theme && theme.time === 'evening';
  const group = new T.Group(); group.name = 'horizonRange';
  if (!map.rangeH) return group;
  const desert = theme && theme.id === 'desert', stone = new T.Color();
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
  // the faces' plan (data/skyVibe.js MOUNTAIN_FACE): their angles, S metres a unit, the level y0 of the heads' frame, the row's middle and half span. The carving is the
  // mountain's own surface (owner's pick, 14 Dec: "sculpt them into the mountain"): one patch of the range at a finer grain, shaped into the heads (the sheet, below), never
  // stone set against it. Inside the patch the range's own coarse surface sinks out of sight; behind it the range stays under the line of sight over the ridge, so the heads
  // are the mountain's tops; past each end the patch turns back into the range's own shape over BL, so there is no edge anywhere.
  const pick = (v, i) => (Array.isArray(v) ? v[i % v.length] : v) || 0, wrap = d => d - Math.round(d / TAU) * TAU, fract = v => v - Math.floor(v), G = (x, s) => Math.exp(-(x * x) / (2 * s * s)), band1 = (x, a, b, e) => ss(a - e, a + e, x) * (1 - ss(b - e, b + e, x));
  const mixC = (c, h2, t2) => { const m = sft => Math.round(((c >> sft) & 255) * (1 - t2) + ((h2 >> sft) & 255) * t2); return (m(16) << 16) | (m(8) << 8) | m(0); }, kC = (c, k) => { const m = sft => Math.min(255, Math.round(((c >> sft) & 255) * k)); return (m(16) << 16) | (m(8) << 8) | m(0); };
  let FP = null;
  if (FC) { const R = FC.row, n = R ? R.n || 5 : 1, foot = baseY - 4, ts = []; let S, rr;
    if (R) { rr = TEMPLE.rr; S = rr * R.step * D2R / TEMPLE.L; for (let k = 0; k < n; k++) ts.push((R.az0 + (k - (n - 1) / 2) * R.step) * D2R); }
    else { rr = SINGLE.rr; S = FC.h / 72; const n0 = Math.max(1, kitPlan.length); ts.push((kitPlan.length ? deg(kitPlan[0].t) / 57.3 : rf() * TAU) + Math.PI / n0 + (rf() - 0.5) * 0.2); }       // a single face (every map but the desert): one head cut the same way, sized to the map's face
    const L2 = TEMPLE.L / 2, tc = (ts[0] + ts[n - 1]) / 2, g = TEMPLE.head, FOOT = -TEMPLE.foot, WB = -7.2, DF = FOOT + 7, DY = FOOT + 5.4;
    FP = { n, ts, S, rr, foot, y0: foot + TEMPLE.foot * S, tc, half: (ts[n - 1] - ts[0]) / 2 + L2 * S / rr, BL: 12 * D2R, L2, g, blank: R && R.blank !== undefined ? R.blank : -1, rB: Math.ceil((rr + 25 * S - R0) / (DEPTH / NR)) };
    FP.loc = t => { let k = 0, best = 9; for (let i = 0; i < n; i++) { const d = Math.abs(wrap(t - ts[i])); if (d < best) { best = d; k = i; } } return { k, u: wrap(t - ts[k]) * rr / S, ug: wrap(t - tc) * rr / S }; };
    FP.b = t => 1 - ss(0, FP.BL, Math.max(0, Math.abs(wrap(t - tc)) - FP.half));       // the carving's share of the mountain: all of it over the row, none BL past either end
    // the ridge's line (units over the heads' level): over each head its crown, down to a rough saddle between, a deep notch over the uncut fifth (the sun rises and sets in it)
    FP.ridge = t => { const { k, u, ug } = FP.loc(t), au = Math.abs(u), sad = TEMPLE.saddle + 6 * (vn(ug / 9 + 5, 8.1) - 0.5) + 2.5 * (vn(ug / 4 + 3.3, 1.7) - 0.5);
      if (au > L2) return sad; if (k === FP.blank) return -11 + 2 * (vn(ug / 3 + 1.1, 4.4) - 0.5) + (sad + 11) * ss(8, 23, au); return sad + (25.6 - sad) * ss(19, 11.5, au); };
    FP.prof = t => { let T = FP.ridge(t); const { k, u } = FP.loc(t); if (k !== FP.blank && Math.abs(u) <= L2) { const c = pick(FC.crown, k); for (let j = 0; j < c; j++) { const us = c > 1 ? (-8 + j * 16 / (c - 1)) * g : 0, d = Math.abs(u - us) / (1.8 * g); if (d < 1) T = Math.max(T, 25.3 + (j === c >> 1 ? 4.4 : 3.2) * g * Math.min(1, 1.25 * (1 - d))); } } return T; };       // the crown's spires stand on the skyline
    FP.capAt = (t, r) => { const T = FP.ridge(t); return baseY + r * (FP.y0 + (T - 1.5) * S - baseY) / (rr + (2.5 + Math.max(0, T - 10) * 0.55) * S); };       // the line of sight over the ridge, from the middle of the map
    const dA = TAU / NA; FP.aLo = Math.floor((tc - FP.half - FP.BL) / dA) - 1; FP.aHi = Math.ceil((tc + FP.half + FP.BL) / dA) + 1; FP.inside = a => { const d = ((a - FP.aLo) % NA + NA) % NA; return d > 0 && d < FP.aHi - FP.aLo; };
    // the shape of the carved mountain, w units toward the middle of the map at height y units, for a column (FP.loc): the face of the range (out at its foot in a slope
    // of fallen stone, upright by the heads, leaning back above), rough with the rock's own bedding; round each head cut back deep, the head standing out of it
    const slope = (y, ug = 0) => { const brk = -26 + 14 * (vn(ug / 7 + 2.1, 3.3) - 0.5), d = brk - y; return -2.5 + 0.75 * 2.5 * Math.log1p(Math.exp(d / 2.5)) - (y > 10 ? (y - 10) * 0.55 : 0); };       // its crease into the fallen stone wanders, never one level line
    const rough = (ug, y) => 1.1 * (vn(ug / 3.1, y / 1.3) - 0.5) + 0.8 * (vn(ug / 9 + 40, y / 4 + 7) - 0.5) + 0.55 * ss(0.7, 1, fract(y / 3.7 + 0.6 * vn(ug / 22, 2.2)));
    const halfW = (y, beard) => Math.max(y > 26 ? 0 : y > -3 ? 11.9 : y > -12.5 ? (beard ? 7.6 : 5.8) : 0, y > -27 && y <= -5.5 ? 17 - (y + 26) / 20 * 8 : 0);
    const smax = (a, b, k) => { const h = Math.max(0, Math.min(1, 0.5 + 0.5 * (b - a) / k)); return a + (b - a) * h + k * h * (1 - h); };
    // a head (g its scale): a brow over deep sockets, a long nose, cheekbones, lips round a shut mouth, a beard under them on some, a crown band; the wear of the years
    FP.look = k => { const r = j => vn(k * 13.7 + j * 3.1, 9.9); return { W: 0.9 + 0.2 * r(1), J: 0.82 + 0.3 * r(2), M: 0.82 + 0.36 * r(4), E: 4.0 + 0.8 * r(5), B: 0.7 + 0.7 * r(6) }; };       // each sealer his own face: width, jaw, mouth, the set of the eyes, the brow
    const headW = (k, u, y) => { const V = FP.look(k), uh = u / (g * V.W), yh = y / g, au = Math.abs(uh), wear = pick(FC.wear, k), beard = pick(FC.beard, k); let best = -1e9;
      if (yh > -3.6 && yh < 23.6) { const hw = yh < 7 ? 7.6 * V.J + (Math.max(-2, yh) + 2) / 9 * (10 - 7.6 * V.J) : yh > 17 ? 10 - (yh - 17) / 5 * 1.4 : 10, ex = au / hw;
        if (ex < 1.05) { let f = -0.4 + 0.35 * band1(yh, 14.2, 20.6, 0.8);
          f += 1.3 * V.B * G(yh - 13.4, 0.55) * band1(au, -1, 8.4, 0.8);       // the brow
          for (const sd of [-1, 1]) { const d2 = ((uh - sd * V.E) / 2.7) ** 2 + ((yh - 11.5) / 1.35) ** 2; f -= 2.4 * Math.pow(Math.max(0, 1 - d2), 0.7); }       // the deep sockets
          if (wear & 1) f += 2.2 * band1(au, -1, 1.4, 0.35) * band1(yh, 9.2, 13.6, 0.4) + 0.8 * band1(au, -1, 1.9, 0.4) * band1(yh, 5.4, 9.2, 0.4) - 0.5 * G(uh - 4.3, 0.3) * band1(yh, 6.6, 9.2, 0.3);       // the nose broken off long ago, a scar
          else f += (1 + 1.7 * Math.max(0, Math.min(1, (13.6 - yh) / 7))) * band1(au, -1, 1.45, 0.35) * band1(yh, 6.2, 13.6, 0.45) + 0.8 * G(uh, 1.3) * G(yh - 6.6, 0.8) + 1.1 * G(au - 1.9, 0.7) * G(yh - 6.1, 0.6) - 0.7 * G(au - 1.15, 0.35) * G(yh - 5.5, 0.3);       // the nose, its wings, its nostrils
          f += 1.1 * G(au - V.E - 2, 1.5) * G(yh - 8.8, 1.1) - 0.7 * G(au - V.E - 1.6, 1.4) * G(yh - 6.0, 0.9);       // the cheekbones and the hollows under them
          f += 1.0 * band1(au, -1, 5.4 * V.M, 0.6) * G(yh - 4.9, 0.5) - 2.3 * band1(au, -1, 5.0 * V.M, 0.5) * G(yh - 3.8, 0.45) + 0.9 * band1(au, -1, 5.2 * V.M, 0.7) * G(yh - 2.7, 0.5);       // the lips and the shut mouth (wide enough to read from 2 km)
          if (!beard) f += 1.0 * G(uh, 3.2) * G(yh - 0.4, 1.2);       // the chin
          f += 1.4 * band1(au, -1, 10.4, 0.3) * band1(yh, 21.45, 23.0, 0.15) - 0.6 * band1(au, -1, 10.2, 0.3) * band1(yh, 21.0, 21.4, 0.12);       // the crown's band and its shadow line
          if (wear & 2) { const uc = -6.5 + 3 * (vn(yh / 2.6, 17.7 + k) - 0.5); f -= 0.8 * G(uh - uc, 0.24) * band1(yh, 0, 21, 0.5); }       // a crack down the face along the rock's bedding
          best = WB + (f - WB) * ss(1.05, 0.72, ex) * ss(-3.6, -1.2, yh); } }
      if (yh > -7 && yh < -0.5 && au < 5) best = Math.max(best, -2.4 - 2 * ss(3.8, 5, au));       // the neck, in shadow
      if (beard && yh < 2.4 && yh > -12) { let bw, ub = au; if (beard === 3) { ub = Math.abs(au - 2.3); bw = 3.2 - (2.2 - yh) * 0.24; } else if (beard === 2) bw = yh > -3.5 ? 6.6 : 6.6 * (1 - (-3.5 - yh) / 1.6); else bw = 6.2 - (2.2 - yh) * 0.47;       // forked, short and square, or long and pointed
        const eb = ub / Math.max(0.01, bw); if (bw > 0 && eb < 1) best = Math.max(best, WB + (1.2 + 0.35 * Math.sin(uh * 2.3 + yh * 0.4) + 0.3 * ss(0.65, 0.95, fract(yh / 1.5)) - WB) * ss(1, 0.6, eb) * ss(2.4, 1.9, yh)); }       // the beard, under the lips
      if (y > -27 && y < -5.5) { const shw = 17 - (y + 26) / 20 * 8, es = Math.abs(u) / shw; if (es < 1) best = Math.max(best, WB + (0.8 - (y + 26) / 20 * 1.6 + 0.6 * band1(y, -6.6, -5.8, 0.15) + 0.7 * rough(u * 1.7 + k * 31, y) - WB) * ss(1, 0.55, es) * ss(-27, -25, y)); }       // the shoulders and the collar cut on them, rough
      return best; };
    // [w, how much of it was dressed by the carvers (0..1), how dark the doorway is there]
    FP.relief = (L, y) => { const { k, u, ug } = L, au = Math.abs(u), blank = k === FP.blank, beard = !blank && pick(FC.beard, k); let w = slope(y, ug) + rough(ug, y), m = 0, dk = 0;
      if (y < -30) w += (1.8 * (vn(ug / 2.3 + 9.1, y / 2.1) - 0.4) + 3.5 * (vn(ug / 7 + 3.3, 1.3) - 0.35)) * ss(-30, -44, y);       /* (in fans) */       // the spoil of the cutting, fallen to the mountain's foot
      if (au > L2) return [w, 0, 0];
      if (blank) { const q = band1(au, -1, 13, 1.4) * ss(-28, -25, y); w += (Math.min(w, -6 + 0.15 * rough(ug, y) - 0.35 * G(fract(y / 2.3) - 0.5, 0.07)) - w) * q; m = q * 0.6; }       // the fifth: a quarry face cut back flat and left, the quarrymen's chisel lines across it
      else { const sh = halfW(y, beard) * (y > -3 ? FP.look(k).W : 1), ir = 3.5 * (vn(y / 5 + k * 7.3, 2.9 + Math.sign(u)) - 0.5), lo = -28 + 5 * (vn(ug / 3 + 7.7, 5.5) - 0.5), mk = sh > 0 ? (1 - ss(sh + 2 + ir, sh + 6 + ir, au)) * ss(lo - 2, lo + 2, y) : 0; w += (Math.min(w, WB + 0.35 * rough(ug, y)) - w) * mk;       // round the head, cut back deep (the rock beside it in shade)
        const hw = headW(k, u, y); if (hw > -1e8) { w = smax(w, hw, 0.6); m = Math.max(m, ss(WB + 1, WB + 4, hw)); } }
      const dz = band1(au, -1, 4.6, 0.5) * (1 - ss(DF - 0.6, DF + 0.6, y)), dw0 = slope(DF, ug); w += (Math.min(w, dw0) - w) * dz;       // the grave's door, small, cut into the mountain's foot
      const op = band1(au, -1, 2.8, 0.2) * (1 - ss(DY - 0.2, DY + 0.2, y)), seal = blank ? 0 : Math.sqrt(Math.max(0, 1 - (u / 2.5) ** 2 - ((y - FOOT - 2.7) / 2.7) ** 2));
      w += -1.6 * op + 0.6 * band1(au, 2.8, 3.7, 0.15) * (1 - ss(DY + 0.5, DY + 0.9, y)) + 0.85 * band1(au, -1, 4.1, 0.15) * band1(y, DY, DY + 0.9, 0.15) + 1.3 * op * seal;       // its opening, jambs and lintel, the seal stone (the fifth's broken open)
      dk = op * (1 - Math.min(1, seal * 3)); return [w, Math.max(m, dz * 0.5), dk]; };
    FP.wAt = (k, u, y) => { const t = ts[k] + u * S / rr; return FP.relief({ k, u, ug: wrap(t - tc) * rr / S }, y)[0]; };
  }
  if (FP) for (const K of kitPlan) { const hw = FP.half + FP.BL + 3 * D2R, d = wrap(K.t - FP.tc); if (Math.abs(d) < hw) K.t = FP.tc + (d < 0 ? -hw : hw); }
  for (let r = 0; r <= NR; r++) for (let a = 0; a <= NA; a++) { const [x, z] = P(a % NA, r), u = r / NR * DEPTH - 150, tr = r / NR; let v = u > 0 ? 1.35 * map.rangeH(x, z, u) : u * 0.3;
    if (u > 0) { const back = ss(0.4, 0.9, tr), n1 = 1 - Math.abs(2 * vn(x / 420, z / 420) - 1), n2 = 1 - Math.abs(2 * vn(x / 170 + 31.7, z / 170 - 12.3) - 1), pk = n1 * n1 * n1 * 0.75 + n2 * n2 * 0.25; v *= 1 - back * (0.55 - 1.25 * pk) - 0.5 * ss(0.88, 1, tr); }       /* the back of the range: summits and saddles, never a level plateau, and its far edge falls away behind the crest (from inside it read as flat grey slabs over the ridge) */
    if (desert && u > 0) {
      // Three planes of wind-cut sandstone. Keep the seeded relief along
      // the brows and the existing sight lines to the carved mountain.
      const bank = vn(x/680 + 7.1,z/680 + 9.2), shelf = vn(x/320 + 5.6,z/320 - 3.5);
      const front = (72 + 58*bank + 46*ss(.36,.52,shelf))*ss(0,100,u);
      const ridge = (46 + 98*ss(.31,.55,bank) + 35*ss(.55,.64,shelf))*ss(160,280,u);
      const mesa = (46 + 106*ss(.39,.6,shelf) + 37*ss(.66,.71,bank))*ss(420,515,u);
      const ledge = (front+ridge+mesa)*(1-.75*ss(.67,.94,tr));
      v = v*.128 + ledge*.88;
    }
    let y = baseY + v; /* a long rise of foothills out of the haze, then the range */
    if (FP) { if (r < FP.rB) { if (FP.inside(a)) y = FP.foot - 80; }       // under the carving the range's own coarse surface sinks out of sight (the sheet below is the mountain there)
      else { const ta = a / NA * TAU, w = FP.b(ta); if (w > 0) y += (Math.min(y, FP.capAt(ta, R0 + tr * DEPTH)) - y) * w; } }       // behind it the range stays under the line of sight over the ridge, so the heads are its tops
    H[r * (NA + 1) + a] = y; }
  const at = (a, r) => H[Math.max(0, Math.min(NR, r)) * (NA + 1) + ((a % NA) + NA) % NA];
  const N = (a, r) => { const [x, z] = P(a, r), [xa, za] = P(a + 1, r), [xb, zb] = P(a - 1, r), [xc, zc] = P(a, r + 1), [xd, zd] = P(a, r - 1);
    const ux = xa - xb, uy = at(a + 1, r) - at(a - 1, r), uz = za - zb, vx = xc - xd, vy = at(a, r + 1) - at(a, r - 1), vz = zc - zd; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; } const l = Math.hypot(nx, ny, nz) || 1; void x; void z; return [nx / l, ny / l, nz / l]; };
  const B = new Builder(), NV = [], CV = [], GV = new Float32Array((NA + 1) * (NR + 1)), GL = [], snowC = new T.Color(LK.snowC || 0xf2f6ff), tmp = new T.Color();
  for (let r = 0; r <= NR; r++) for (let a = 0; a <= NA; a++) { const n = N(a, r), [x, z] = P(a % NA, r), y = at(a, r), up = y - baseY; NV.push(n); let c = colour(x, z, up + 11, n[0], n[1], n[2]);
    const avg = (at(a - 2, r) + at(a + 2, r) + at(a, r - 1) + at(a, r + 1)) / 4, gully = Math.max(0, Math.min(1, (avg - y) / 14)), crest = Math.max(0, Math.min(1, (y - avg) / 14)), hi = Math.max(0, Math.min(1, (up - 60) / 260));
    if (LK.snow) { const k = Math.max(0, Math.min(1, (up - LK.snow) / 50)) * Math.max(0.25, Math.min(1, (n[1] - 0.35) / 0.4)); if (k > 0) { tmp.setHex(c).lerp(snowC, k); c = tmp.getHex(); } }       // snow lies on the high ground that is flat enough to hold it
    if (LK.glow) { const w = LK.glowAt === 'crest' ? crest * hi : LK.glowAt === 'peak' ? hi * hi : gully * (0.4 + 0.6 * hi); GV[r * (NA + 1) + a] = Math.min(1, w * 1.6); }       // the map's own light in the rock: ember seams, gold veins, glowing gullies, lit spire tips
    if (desert) {
      // Let the front range fall into cool shadow beneath sunlit ledges.
      const layer = r < 5 ? 0x855065 : r < 7 ? 0xaa5962 : 0xd98563;
      const lip = r === 3 || r === 5 || r === 8;
      tmp.setHex(c).lerp(stone.setHex(layer), night ? .26 : .72);
      if (lip) tmp.lerp(stone.setHex(0xffb477), night ? .08 : .19);
      c = tmp.getHex();
    }
    CV.push(c); }
  const V = (a, r) => { const [x, z] = P(a % NA, r); return [x, at(a, r), z]; }, I = (a, r) => r * (NA + 1) + a;
  for (let r = 0; r < NR; r++) for (let a = 0; a < NA; a++) { const A = [a, r], Bq = [a + 1, r], C = [a + 1, r + 1], D = [a, r + 1], tv = (p, q, s) => { B.triV([V(...p), V(...q), V(...s)], [NV[I(...p)], NV[I(...q)], NV[I(...s)]], [CV[I(...p)], CV[I(...q)], CV[I(...s)]]); GL.push(GV[I(...p)], GV[I(...q)], GV[I(...s)]); };
    if (Math.abs(at(a, r) - at(a + 1, r + 1)) < Math.abs(at(a + 1, r) - at(a, r + 1))) { tv(A, Bq, C); tv(A, C, D); } else { tv(A, Bq, D); tv(Bq, C, D); } }       /* (wound to face up in polar order) */
  // the carving: the mountain's own surface over the row, one patch of it at a finer grain. Each column is a section of the mountain from under the land at the range's
  // foot, up the face to the ridge and back over it to the range behind (ring rB). Over BL past each end that section turns into the range's own section at that angle,
  // point for point, so at the patch's edge it is the range. Same colour rule, same smooth light, same haze, in the same mesh: one mountain.
  if (FP) {
    const S = FP.S, Y0 = FP.y0, rB = FP.rB, YS = [];
    for (let y = -51; y < -14; y += 1.2) YS.push(y); for (let y = -14; y <= 33.01; y += 0.5) YS.push(y);
    const NRw = YS.length + 1, cols = [], dA = TAU / NA;
    for (let a = FP.aLo; a < FP.aHi; a++) { const t = a * dA, fine = FP.b(t + dA / 2) > 0.999 ? 3 : 2; for (let q = 0; q < fine; q++) cols.push(t + q * dA / fine); }
    cols.push(FP.aHi * dA);
    const NC = cols.length, PX = new Float32Array(NC * NRw * 3), WA = new Float32Array(NC * NRw), MD = new Float32Array(NC * NRw * 3), Bk = new Float32Array(NC);       // positions; the carved w (for the hollows' shade); dressed, door dark, height in units
    const hr = (t, r) => { const af = ((t / dA) % NA + NA) % NA, a0 = Math.floor(af), fr = af - a0; return at(a0, r) * (1 - fr) + at(a0 + 1, r) * fr; };
    const arc = pts => { const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); const tot = L[L.length - 1] || 1; return L.map(v => v / tot); };
    for (let i = 0; i < NC; i++) { const t = cols[i], L = FP.loc(t), b = FP.b(t), T = FP.prof(t); Bk[i] = b;
      const rrB = R0 + rB * DEPTH / NR, yB = hr(t, rB), wBack = (FP.rr - rrB) / S, yBack = (yB - Y0) / S, C = [[R0, baseY - 45]], cw = [(FP.rr - R0) / S], md = [[0, 0, -51]];
      let jt = -1, wTop = 0;
      for (let j = 0; j < YS.length; j++) { const y = YS[j];
        if (y <= T) { const [w, m, dk] = FP.relief(L, y); C.push([FP.rr - w * S, Y0 + y * S]); cw.push(w); md.push([m, dk, y]); continue; }
        if (jt < 0) { jt = j; const [w, m] = FP.relief(L, T); wTop = w; C.push([FP.rr - w * S, Y0 + T * S]); cw.push(w); md.push([m, 0, T]); continue; }
        const f = (y - YS[jt]) / (YS[YS.length - 1] - YS[jt]), w = wTop + (wBack - wTop) * f, yy = T + (yBack - T) * f * f;       // over the top and back down (or up) to the range behind, under the line of sight
        C.push([FP.rr - w * S, Y0 + yy * S]); cw.push(wTop); md.push([0, 0, yy]); }
      const Rg = []; for (let r = 0; r <= rB; r++) Rg.push([R0 + r * DEPTH / NR, hr(t, r)]);
      const sc = arc(C), sr = arc(Rg); let ri = 0;
      for (let j = 0; j < NRw; j++) { let p = C[j];
        if (b < 1) { const s = sc[j]; while (ri < sr.length - 2 && sr[ri + 1] < s) ri++; const f = Math.max(0, Math.min(1, (s - sr[ri]) / Math.max(1e-9, sr[ri + 1] - sr[ri]))), q = [Rg[ri][0] + (Rg[ri + 1][0] - Rg[ri][0]) * f, Rg[ri][1] + (Rg[ri + 1][1] - Rg[ri][1]) * f]; p = [q[0] + (p[0] - q[0]) * b, q[1] + (p[1] - q[1]) * b]; }
        const o = (i * NRw + j) * 3; PX[o] = Math.cos(t) * p[0]; PX[o + 1] = p[1]; PX[o + 2] = Math.sin(t) * p[0]; WA[i * NRw + j] = cw[j]; MD[o] = md[j][0]; MD[o + 1] = md[j][1]; MD[o + 2] = md[j][2]; } }
    // the hollows' shade: how far each point sits in from the stone round it (the sockets, the mouth, the cuts beside the heads read dark from 2 km, as they do in a real low sun)
    const BL2 = new Float32Array(NC * NRw), tmpA = new Float32Array(NC * NRw), RAD = 4;
    for (let i = 0; i < NC; i++) for (let j = 0; j < NRw; j++) { let s = 0, c = 0; for (let d = -RAD; d <= RAD; d++) { const jj = j + d; if (jj >= 0 && jj < NRw) { s += WA[i * NRw + jj]; c++; } } tmpA[i * NRw + j] = s / c; }
    for (let i = 0; i < NC; i++) for (let j = 0; j < NRw; j++) { let s = 0, c = 0; for (let d = -RAD; d <= RAD; d++) { const ii = i + d; if (ii >= 0 && ii < NC) { s += tmpA[ii * NRw + j]; c++; } } BL2[i * NRw + j] = s / c; }
    const NS = new Float32Array(NC * NRw * 3), CS = new Uint32Array(NC * NRw), pv = (i, j) => { const o = (Math.max(0, Math.min(NC - 1, i)) * NRw + Math.max(0, Math.min(NRw - 1, j))) * 3; return [PX[o], PX[o + 1], PX[o + 2]]; };
    for (let i = 0; i < NC; i++) for (let j = 0; j < NRw; j++) { const a1 = pv(i + 1, j), a0 = pv(i - 1, j), b1 = pv(i, j + 1), b0 = pv(i, j - 1), ux = a1[0] - a0[0], uy = a1[1] - a0[1], uz = a1[2] - a0[2], vx = b1[0] - b0[0], vy = b1[1] - b0[1], vz = b1[2] - b0[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; const o = (i * NRw + j) * 3; NS[o] = nx; NS[o + 1] = ny; NS[o + 2] = nz;
      const x = PX[o], y = PX[o + 1], z = PX[o + 2], up = y - baseY, b = Bk[i], [m, dk, yu] = [MD[o], MD[o + 1], MD[o + 2]], ug = FP.loc(cols[i]).ug; let c = colour(x, z, up + 11, nx, ny, nz);
      if (LK.snow) { const k = Math.max(0, Math.min(1, (up - LK.snow) / 50)) * Math.max(0.25, Math.min(1, (ny - 0.35) / 0.4)); if (k > 0) { tmp.setHex(c).lerp(snowC, k); c = tmp.getHex(); } }
      const cav = BL2[i * NRw + j] - WA[i * NRw + j]; let f = Math.max(0.42, Math.min(1.12, 1 - 0.3 * cav)) * (1 + 0.06 * m) * (1 - 0.65 * dk);
      f *= 1 - 0.2 * ss(0.6, 0.78, vn(ug * 1.4, yu / 16 + 3.1)) * (1 - m) * ss(-42, -30, yu);       // desert varnish: dark streaks down the old rock, never on a face
      c = kC(c, 1 + (f - 1) * b);
      CS[i * NRw + j] = c; }
    const sv = (i, j) => { const o = (i * NRw + j) * 3; return [PX[o], PX[o + 1], PX[o + 2]]; }, sn = (i, j) => { const o = (i * NRw + j) * 3; return [NS[o], NS[o + 1], NS[o + 2]]; }, tv = (p, q, s) => { B.triV([sv(...p), sv(...q), sv(...s)], [sn(...p), sn(...q), sn(...s)], [CS[p[0] * NRw + p[1]], CS[q[0] * NRw + q[1]], CS[s[0] * NRw + s[1]]]); GL.push(0, 0, 0); };
    for (let i = 0; i < NC - 1; i++) for (let j = 0; j < NRw - 1; j++) { tv([i, j], [i + 1, j], [i + 1, j + 1]); tv([i, j], [i + 1, j + 1], [i, j + 1]); }
  }
  const m = B.mesh(false); m.material.flatShading = false; farHaze(m.material, baseY - 10, LK.glow ? { c: new T.Color(LK.glow), k: (night ? 1.9 : dusk ? 1.3 : 0.75) * (LK.glowK || 1) } : null); m.geometry.setAttribute('glow', new T.Float32BufferAttribute(GL, 1)); m.material.needsUpdate = true; m.frustumCulled = false; group.add(m);
  // falls: white water down the steepest faces of the front range, the streaks running down (view only)
  if (LK.falls) { let s2 = (seed >>> 0) ^ 0x6a09e667; const rn = () => ((s2 = (Math.imul(s2, 1664525) + 1013904223) >>> 0) / 4294967296); const FB = new T.BufferGeometry(), pos = [], uv = [];
    for (let k = 0; k < LK.falls; k++) { const a = Math.floor((k + 0.2 + 0.6 * rn()) / LK.falls * NA); if (FP && FP.inside(a)) continue; let best = 0, bi = 1; for (let r = 1; r < NR - 2; r++) { const d = at(a, r + 1) - at(a, r); if (d > best) { best = d; bi = r; } }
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
  // the carved faces' eyes and the crowns' gold (the stone itself is the sheet above, in the range's own mesh). Eyes burn after sundown, deep in their sockets.
  if (FC) {
    const eyesK = theme && theme.now && theme.now.eyes !== undefined ? theme.now.eyes : night ? 1 : dusk ? 1 : 0, S = FP.S, rr = FP.rr, Y0 = FP.y0, g = FP.g, Be = new Builder();
    const ptAt = (t, yU, wU) => [Math.cos(t) * (rr - wU * S), Y0 + yU * S, Math.sin(t) * (rr - wU * S)], tAt = (k, u) => FP.ts[k] + u * S / rr;
    const eyeQ = (k, B) => { const V = FP.look(k), out = [-Math.cos(FP.ts[k]), 0, -Math.sin(FP.ts[k])], yc = 11.5 * g, a = 1.25 * g * V.W, h = 0.45 * g; for (const sd of [-1, 1]) { const uc = sd * V.E * g * V.W, w = FP.wAt(k, uc, yc) + 0.35; B.quad(ptAt(tAt(k, uc - a), yc - h, w), ptAt(tAt(k, uc + a), yc - h, w), ptAt(tAt(k, uc + a), yc + h, w), ptAt(tAt(k, uc - a), yc + h, w), out, FC.eye); } };       // in the sockets' floor, the socket's rim round them
    const gold = (k, B) => { const out = [-Math.cos(FP.ts[k]), 0, -Math.sin(FP.ts[k])], y0 = 21.95 * g, y1 = 22.45 * g, U = 10.4 * g * FP.look(k).W; for (let u = -U; u < U - 0.01; u += 0.6) { const u1 = Math.min(U, u + 0.6), w0 = FP.wAt(k, u, (y0 + y1) / 2) + 0.12, w1 = FP.wAt(k, u1, (y0 + y1) / 2) + 0.12; B.quad(ptAt(tAt(k, u), y0, w0), ptAt(tAt(k, u1), y0, w1), ptAt(tAt(k, u1), y1, w1), ptAt(tAt(k, u), y1, w0), out, FC.halo.lit); } };       // the crown band's groove of old gold, that the bells light
    if (FC.row) {       // the row (the desert: four sealers and the fifth face left blank, the sun rising and setting in the blank one)
      const R = FC.row, n = FP.ts.length, lamps = Math.round(eyesK * (n - (R.blank !== undefined ? 1 : 0)) + 0.01), EB = [];
      for (let k = 0; k < n; k++) { const t = FP.ts[k], blank = k === R.blank, order = R.kindle ? R.kindle.indexOf(k) : k, lamp = !blank && order >= 0 && order < lamps, eb = !blank && order >= 0 ? new Builder() : null, hb = eb && FC.halo ? new Builder() : null; if (eb) { EB.push({ B: eb, H: hb, order, base: lamp ? 1 : 0.12 }); eyeQ(k, eb); if (hb) gold(k, hb); } list.push({ kind: blank ? 'blank face' : 'face', deg: deg(t), h: FC.h }); }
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
    else { if (eyesK > 0) eyeQ(0, Be); list.push({ kind: 'face', deg: deg(FP.ts[0]), h: FC.h }); }
    const em = new T.MeshBasicMaterial({ vertexColors: true, fog: false }); const eyes = new T.Mesh(Be.mesh(false).geometry, em); eyes.frustumCulled = false; group.add(eyes); }
  group.userData.list = list; group.userData.follow = cam => { group.position.x = cam.x; group.position.z = cam.z; const still = document.body.classList.contains('rm'); if (!still) { FT.value = performance.now() / 1000; if (group.userData.mist) group.userData.mist.offset.x = FT.value * 0.0016 * group.userData.mistV; }       /* (reduce motion: the falls, the glow and the mist hold still) */ const q = map.edgeQ ? map.edgeQ(cam.x, cam.z) : -1e9, t = Math.max(0, Math.min(1, (q + 4200) / 800)), k = t * t * (3 - 2 * t); group.position.y = -700 * k; group.visible = k < 1; };       // within about 4 km of the real ring (drawn by view/openMesh.js) the horizon range sinks away below the land, so near the edge only the real mountains stand
  return group;
}
