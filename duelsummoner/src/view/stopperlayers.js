// The show-stopper's look as DATA (view only, no THREE, no DOM, no sim reads: the unit test runs it in node). A Fusion's show-stopper is built from per-element parts, never hand-made per mix:
//   each element it carries contributes ONE part in its own ramp colours, drawn in fuse order, one colour band for each; the first element fused leads and is the biggest;
//   the same parts, scaled to the screen, are the God Attack (a four-element Fusion): a short build-up, a peak that reaches the screen edges, a fade.
// The order is part of the look: it sets the size of each part (lead biggest), the colour of every band from the outside in, the turn of each part and its direction, so the 24 orders of one element set draw 24 different things.
// Output is a list of flat primitives (ring, disc, fan, wall) in a reused buffer; src/view/showstopper.js hands them to the own-effect areas (src/view/ownfx.js), where the ink rule, the keyhole round the duelist and the governor apply.
import { RAMP, ELEMENTS } from '../data/fxramp.js';
import { FUSION as F } from '../data/fusion.js';
import { ownColour } from './fxcolour.js';

const TAU = Math.PI * 2, cos = Math.cos, sin = Math.sin;
// instance caps (the own-effect buffer holds 144 areas and 16 walls in all; the sim's own rings use some, so this stays well under)
export const CAPS = { areas: 28, godAreas: 56, walls: 2, godWalls: 5, perLayer: 10, godPerLayer: 14, layers: 4, spikes: 8, godSpikes: 14, prims: 80 };
export const WEIGHT = [1, 0.8, 0.68, 0.56];       // the size of the part fused 1st, 2nd, 3rd, 4th (the lead is biggest; the sim's own hit weights for a God Attack are F.god.lead, the same order)
export const TIMES = { normal: { dur: 1.8, build: 0.2, peakAt: 0.7, fadeAt: 1.2 }, god: { dur: F.god.dur, build: 0.5, peakAt: 1.3, fadeAt: 2.2 } };
export const GOD_R_MAX = 36;
const WALL_EL = { fire: 0, ice: 1, dark: 7 };       // the elements whose own silhouette the wall draws (src/view/ownfx.js: flame tongues, shards, void slabs)
export const KIND = { ring: 0, disc: 1, fan: 2, outline: 3, wall: 4 };
export const COL = { layer: 0, carry: 1, body: 2 };

// a flat primitive buffer (no allocation after the constructor): kind, x, z, r, fade, colour selector, dx, dz, half-arc degrees, extra
export class Prims {
  constructor(max) { this.max = max || CAPS.prims; this.a = new Float32Array(this.max * 10); this.lay = new Uint8Array(this.max); this.n = 0; this.walls = 0; this.cur = 0; }
  clear() { this.n = 0; this.walls = 0; }
  add(kind, x, z, r, fade, c, dx, dz, half, extra) { if (this.n >= this.max) return false; this.lay[this.n] = this.cur; const o = this.n++ * 10, a = this.a; a[o] = kind; a[o + 1] = x; a[o + 2] = z; a[o + 3] = r; a[o + 4] = fade; a[o + 5] = c; a[o + 6] = dx; a[o + 7] = dz; a[o + 8] = half; a[o + 9] = extra; return true; }
  ring(x, z, r, fade, c) { return this.add(KIND.ring, x, z, r, fade, c || 0, 0, 1, 0, 0); }
  disc(x, z, r, fade, c) { return this.add(KIND.disc, x, z, r, fade, c || 0, 0, 1, 0, 0); }
  fan(x, z, r, fade, c, ang, half, outline) { return this.add(outline ? KIND.outline : KIND.fan, x, z, r, fade, c || 0, cos(ang), sin(ang), half, 0); }
  count(kind) { let n = 0; for (let i = 0; i < this.n; i++) if (this.a[i * 10] === kind) n++; return n; }
}
// a wall keeps its height in `fade` and its element code in `extra`
Prims.prototype.wallH = function (r, h, el) { this.walls++; return this.add(KIND.wall, 0, 0, r, h, 0, 0, 1, 0, el); };

const hashOrder = els => { let h = 2166136261; for (const ch of els.join(',')) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; };
const ease = u => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };

// The plan of one show-stopper from the sim's 'showstopper' event: { god, n, dur, R, layers: [{ k, el, row, R, hex, body, carryHex, carryEl, ang0, dir, start, big, wallEl }], caps }
export function planOf(ev) {
  const els = (ev && (ev.order || ev.els) || []).filter(e => ELEMENTS.includes(e)).slice(0, CAPS.layers), n = els.length, god = !!(ev && ev.god) && n >= F.god.elements, T = god ? TIMES.god : TIMES.normal;
  const rank = Math.max(0, Math.min(4, +(ev && ev.rank) || 0)), R0 = god ? Math.max(24, Math.min(GOD_R_MAX, (ev && ev.radius) || 30)) : 6 + 1.2 * rank;
  const h = hashOrder(els), areas = god ? CAPS.godAreas : CAPS.areas, per = Math.max(3, Math.min(god ? CAPS.godPerLayer : CAPS.perLayer, Math.floor(areas / Math.max(1, n))));
  const layers = els.map((el, k) => ({ k, el, row: ELEMENTS.indexOf(el), R: R0 * WEIGHT[Math.min(k, 3)], hex: ownColour(el), body: RAMP[el][2], carryEl: k ? els[k - 1] : null, carryHex: k ? ownColour(els[k - 1]) : 0,
    ang0: ((h >>> (k * 3)) & 7) / 8 * TAU + k * 0.9, dir: (h >>> (k + 9)) & 1 ? 1 : -1, start: k * (god ? F.god.stagger : 0.12), big: k === 0, wallEl: WALL_EL[el] === undefined ? -1 : WALL_EL[el], per }));
  return { god, n, dur: T.dur, times: T, R: R0, order: els, hash: h, layers, areaCap: areas, wallCap: god ? CAPS.godWalls : CAPS.walls, spikeCap: god ? CAPS.godSpikes : CAPS.spikes };
}
// how far the plan has grown (0..1 of its radius) and how strong it is (0..1) at t seconds in: a build-up, a peak, a fade
export function phase(plan, t, out) {
  const T = plan.times, o = out || {};
  o.grow = t < T.build ? 0.12 + 0.28 * ease(t / T.build) : Math.min(1, 0.4 + 0.6 * ease((t - T.build) / (T.peakAt - T.build)));
  o.alpha = t < T.build ? 0.45 + 0.55 * (t / T.build) : t < T.fadeAt ? 1 : Math.max(0, 1 - (t - T.fadeAt) / (T.dur - T.fadeAt));
  return o;
}

// ---- the eight parts. P: the buffer, L: the layer, R: its radius so far, t: seconds since the plan started, w: the animation clock (0 when calm), a: strength, m: how many repeated bits it may use ----
const bits = (P, L, R, a, w, m, f) => { for (let i = 0; i < m; i++) f(i, L.ang0 + L.dir * w * 0.5 + i / m * TAU); };
const PART = {
  // fire: a rising flame ring: the ring on the ground, an inner ring, flame beads that flicker round it, and the flame wall standing on it
  fire(P, L, R, t, w, a, m, wall) { P.ring(0, 0, R, a, 0); P.ring(0, 0, R * 0.7, a * 0.8, 0); bits(P, L, R, a, w, m, (i, ang) => P.disc(cos(ang) * R * 0.85, sin(ang) * R * 0.85, R * 0.1 * (0.65 + 0.35 * sin(w * 5 + i * 2.1)) * (i % 2 ? 0.8 : 1), a, 0)); wall(P, L, R * 0.9, R, t); },
  // ice: a shard ring: the ring, shards of mixed length standing out of the middle, and the shard wall
  ice(P, L, R, t, w, a, m, wall) { P.ring(0, 0, R, a, 0); bits(P, L, R, a, 0, m, (i, ang) => P.fan(0, 0, R * (i % 2 ? 0.62 : 0.94), a, 0, ang, 3.2, false)); wall(P, L, R * 0.92, R, t); },
  // lightning: forked bolts: each bolt a thin wedge from the middle, a fork off it two thirds along; the angles step 8 times a second (a calm clock holds them still)
  lightning(P, L, R, t, w, a, m) { P.ring(0, 0, R, a * 0.7, 0); const nb = Math.max(1, Math.floor(m / 2)), step = Math.floor(w * 8);
    for (let i = 0; i < nb; i++) { const j = ((step * 7 + i * 13) % 17) / 17 - 0.5, ang = L.ang0 + i / nb * TAU + j * 0.35, len = R * (0.62 + 0.38 * (((i * 5 + step) % 4) / 3)), fa = ang + (i % 2 ? 0.6 : -0.6);
      P.fan(0, 0, len, a, 0, ang, 3.4, false); P.fan(cos(ang) * len * 0.62, sin(ang) * len * 0.62, len * 0.38, a, 0, fa, 3, false); } },
  // poison: a bubbling pool: the pool, its rim, and bubbles that grow and pop at different times
  poison(P, L, R, t, w, a, m) { P.disc(0, 0, R * 0.82, a * 0.7, 0); P.ring(0, 0, R, a, 0);
    for (let i = 0; i < m; i++) { const ang = L.ang0 + i * 2.399, d = R * (0.15 + 0.62 * (((i * 37) % 11) / 11)), u = (w * 0.9 + i * 0.311) % 1; P.disc(cos(ang) * d, sin(ang) * d, R * 0.075 * (u < 0.85 ? 0.3 + u : 0.05), a, 0); } },
  // wind: a spiral gust: blades turning at three radii, each a wedge outline, and the outer ring
  wind(P, L, R, t, w, a, m) { P.ring(0, 0, R, a * 0.8, 0); const nb = Math.max(2, Math.floor(m / 2));
    for (let i = 0; i < nb; i++) { const k = i % 3, rr = R * (0.45 + 0.27 * k), ang = L.ang0 + L.dir * (w * (1.1 + 0.4 * k)) + i / nb * TAU; P.fan(0, 0, rr, a, 0, ang, 17, true); } },
  // earth: rising slabs: the ring, the inner ring, and slab feet standing round it (the slabs themselves are raised by the view)
  earth(P, L, R, t, w, a, m) { P.ring(0, 0, R, a, 0); P.ring(0, 0, R * 0.62, a * 0.75, 0);
    bits(P, L, R, a, 0, m, (i, ang) => { const d = R * (i % 2 ? 0.92 : 0.62); P.disc(cos(ang) * d, sin(ang) * d, Math.max(0.7, R * 0.045), a, 0); }); },
  // light: rays: wedges out of the middle turning slowly, the ring
  light(P, L, R, t, w, a, m) { P.ring(0, 0, R, a, 0); bits(P, L, R, a, w, m, (i, ang) => P.fan(0, 0, R * (i % 2 ? 0.8 : 1), a * (0.75 + 0.25 * sin(w * 2 + i)), 0, ang, 3.6, false)); },
  // dark: a collapsing ring: three rings falling inward at different phases, and a void in the middle (the body tone, ringed in moon-white)
  dark(P, L, R, t, w, a, m, wall) { for (let j = 0; j < 3; j++) { const v = (w * 0.8 + j / 3 + L.k * 0.17) % 1; P.ring(0, 0, Math.max(0.5, R * (1 - 0.85 * v)), a * (0.35 + 0.65 * (1 - v)), 0); }
    P.disc(0, 0, R * 0.2, a, COL.body); P.ring(0, 0, R * 0.2, a, 0); wall(P, L, R * 0.9, R, t); }
};
// the fixed parts each element draws before its repeated bits: how many areas, so m is what is left of the layer's share
const FIXED = { fire: 2, ice: 1, lightning: 1, poison: 2, wind: 1, earth: 2, light: 1, dark: 5 };
// a wall (fire, ice, dark only) rises with the plan: its height is a share of the radius; the lead's is the tallest. The plan's wall cap and the layer's wall element decide whether it is drawn.
let curPlan = null;
function wall(P, L, r, R, t) { if (L.wallEl < 0 || P.walls >= curPlan.wallCap) return; const g = Math.min(1, R / L.R), h = (2.5 + L.R * (L.big ? 0.55 : 0.4)) * g * Math.min(1, 0.3 + t * 0.7); P.wallH(r, h, L.wallEl); }

// One layer's primitives at t seconds into the plan. calm: Reduce motion or Reduce flashing (nothing turns, steps or pulses).
export function emitLayer(P, plan, L, t, ph, calm) {
  const lt = t - L.start; if (lt < 0) return; curPlan = plan; P.cur = L.k;
  const R = L.R * ph.grow * (0.5 + 0.5 * ease(lt / 0.35)), a = ph.alpha * Math.min(1, lt / 0.2), w = calm ? 0 : lt, fixed = FIXED[L.el] + (L.k ? 1 : 0), m = Math.max(2, L.per - fixed);
  PART[L.el](P, L, R, lt, w, a, m, wall);
  if (L.k) P.ring(0, 0, R * 0.94, a * 0.9, COL.carry);       // the colour of the element fused before it, as a thin band inside: what this element carries
}
export function emitPlan(P, plan, t, calm, ph) {
  P.clear(); const p = phase(plan, t, ph || {}); for (const L of plan.layers) emitLayer(P, plan, L, t, p, calm); return p;
}
// worst case the plan can ever draw at once (for the caps check)
export const areaCount = P => P.n - P.walls;

// ---- what the view adds on top (spark and slab rates), by element: spark rows are the effect ramp rows ----
// rate: sparks a second for a layer (normal, god); the view multiplies by 0.35 when calm. mode: how they move.
export const SPARK = { fire: { rate: [16, 36], mode: 'rise' }, ice: { rate: [10, 26], mode: 'drift' }, lightning: { rate: [8, 20], mode: 'jolt' }, poison: { rate: [14, 30], mode: 'bubble' }, wind: { rate: [18, 40], mode: 'swirl' }, earth: { rate: [10, 24], mode: 'rise' }, light: { rate: [12, 30], mode: 'rise' }, dark: { rate: [14, 32], mode: 'in' } };
export const SPARK_FRAME_MAX = 40;       // sparks one frame may add for all plans together
export const slabsPerBurst = (plan, L) => (L.el === 'earth' ? plan.spikeCap : 0);
