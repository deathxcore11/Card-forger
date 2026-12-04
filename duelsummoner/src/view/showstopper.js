// The show-stopper, the God Attack, the status signatures and the role cues, drawn (view only: it reads the sim's events and effect records and never writes the sim).
//   'showstopper' (one per Fusion when its meter fills) is queued; 'stopper' (the move starts, with where the duelist stands) starts its plan: src/view/stopperlayers.js turns the event into per-element parts,
//   drawn here through the own-effect areas and walls (src/view/ownfx.js: the ink rule, the keyhole round the duelist, the governor), plus sparks from the one particle pool and raised slabs from the juice pool.
//   A God Attack follows the duelist, dims the world a little (never with Reduce flashing, half with Reduce motion) and plays over 3 s: build-up, peak, fade.
//   'rolemoment' draws a ring in each carried element's colour; 'rolemend' a soft green pulse. Status signatures (src/view/statussig.js) are drawn for each own effect record by the shape of its delivery.
// Nothing here allocates per frame: plans are made on events, the primitive buffers and scratch arrays are made once.
import { planOf, emitPlan, phase, Prims, KIND, COL, SPARK, SPARK_FRAME_MAX, CAPS } from './stopperlayers.js';
import { STATUS, SHAPE, anchors, emitSig, MAX_ANCHORS } from './statussig.js';
import { ELEMENTS, RAMP } from '../data/fxramp.js';
import { ownColour } from './fxcolour.js';
import { heightAt } from '../sim/terrain.js';

const TAU = Math.PI * 2, HEAL = 0x7cf08a, DIM_MAX = 0.2, SIG_MAX = 18, CUES = 8;
const gy = (x, z) => Math.min(heightAt(x, z), 60);

export class ShowStopperFx {
  constructor(fx, juice, actors) {
    this.fx = fx; this.juice = juice; this.actors = actors; this.g = null; this.dt = 0.016; this.t = 0; this.pending = []; this.active = []; this.dim = 0; this.lastT = 0;
    this.P = new Prims(CAPS.prims); this.S = new Prims(SIG_MAX * 3 + 6); this.ph = { grow: 0, alpha: 0 }; this.anc = new Float32Array(MAX_ANCHORS * 5); this.seen = new WeakSet();
    this.cues = []; for (let i = 0; i < CUES; i++) this.cues.push({ on: false, t: 0, x: 0, z: 0, hex: 0, heal: false, delay: 0, r: 3 });
    this.drawn = { stopper: 0, god: 0, sig: 0, cue: 0, areas: 0, walls: 0, sparks: 0 };       // (the tests and the lab read these)
    this.sparkLeft = 0; this.lastDraw = { areas: 0, walls: 0 };
    if (actors) (actors.ownHooks || (actors.ownHooks = [])).push(own => this._draw(own));
  }
  get calm() { const s = this.fx.settings || {}; return !!(s.reduceMotion || s.reduceFlashing); }
  // the sim's events: 'showstopper' (data), 'stopper' (x, z, zone, god), 'rolemoment' (x, z, enemies hit, { role, els }), 'rolemend' (x, z, heal)
  event(g, type, a, b, c, data) {
    if (type === 'showstopper' && data) { this.pending.push(data); if (this.pending.length > 8) this.pending.shift(); }
    else if (type === 'stopper') { const i = this.pending.findIndex(e => (e.zone | 0) === (c | 0)), ev = i >= 0 ? this.pending.splice(i, 1)[0] : null; if (!ev) return; this.start(g, ev, a, b); }
    else if (type === 'rolemoment') { const els = data && data.els || [], n = Math.min(4, els.length || 1); for (let k = 0; k < n; k++) this.cue(g, a, b, els[k] ? ownColour(els[k]) : 0xf3e3c2, false, k * 0.12, 3); }
    else if (type === 'rolemend') this.cue(g, a, b, HEAL, true, 0, 2.6);
  }
  start(g, ev, x, z) {
    const plan = planOf(ev); if (!plan.n) return; this.drawn.stopper++; if (plan.god) this.drawn.god++;
    if (this.active.length >= 4) this.active.shift();
    this.active.push({ plan, t0: g.t, x, z, acc: new Float32Array(4), slab: 0 });
  }
  cue(g, x, z, hex, heal, delay, r) { for (const q of this.cues) if (!q.on) { q.on = true; q.t = -delay; q.x = x; q.z = z; q.hex = hex; q.heal = heal; q.r = r; this.drawn.cue++; return; } }
  // every frame (main): the clock, sparks, slabs and the dim; the areas themselves go in through the own-effect hook below
  frame(g, dt) {
    this.g = g; this.dt = dt; this.t = g.t; if (g.t < this.lastT - 0.5) { this.active.length = 0; this.pending.length = 0; for (const q of this.cues) q.on = false; } this.lastT = g.t;
    for (let i = this.pending.length - 1; i >= 0; i--) if (this.pending[i].at < g.t - 8) this.pending.splice(i, 1);
    const s = this.fx.settings || {}, calm = this.calm; let godA = 0; this.sparkLeft = SPARK_FRAME_MAX;
    for (let i = this.active.length - 1; i >= 0; i--) {
      const A = this.active[i], P = A.plan, t = g.t - A.t0; if (t > P.dur + 0.05) { this.active.splice(i, 1); continue; } if (t < 0) continue;
      if (P.god && g.p) { A.x = g.p.x; A.z = g.p.z; godA = Math.max(godA, this._alpha(P, t)); }
      this._sparks(A, t, dt, calm); this._slabs(A, t, calm);
    }
    const target = s.reduceFlashing ? 0 : godA * DIM_MAX * (s.reduceMotion ? 0.5 : 1);
    this.dim += (target - this.dim) * Math.min(1, dt * (target > this.dim ? 2.5 : 4)); if (this.dim < 0.002 && target === 0) this.dim = 0;
    for (const q of this.cues) if (q.on) { q.t += dt; if (q.t > 0.55) q.on = false; else if (q.t > 0 && q.heal && !calm && !q.sp) { q.sp = true; for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; this.fx.spark(q.x + Math.cos(a) * 1.2, gy(q.x, q.z) + 0.4, q.z + Math.sin(a) * 1.2, 0, 1.6, 0, HEAL, 0.2, 0.7); } } if (!q.on) q.sp = false; }
  }
  _alpha(P, t) { return phase(P, t, this.ph).alpha; }
  _sparks(A, t, dt, calm) {
    const P = A.plan, ph = this.ph; phase(P, t, ph); const gi = P.god ? 1 : 0, k = calm ? 0.35 : 1;
    for (const L of P.layers) { const lt = t - L.start; if (lt < 0) continue; const sp = SPARK[L.el]; A.acc[L.k] += sp.rate[gi] * k * dt * ph.alpha; let n = Math.floor(A.acc[L.k]); A.acc[L.k] -= n; if (n > this.sparkLeft) n = this.sparkLeft; this.sparkLeft -= n; this.drawn.sparks += n;
      const R = L.R * ph.grow, y0 = gy(A.x, A.z);
      for (let j = 0; j < n; j++) { const a = Math.random() * TAU, r = sp.mode === 'in' ? R * (0.4 + Math.random() * 0.6) : R * (0.55 + Math.random() * 0.45), x = A.x + Math.cos(a) * r, z = A.z + Math.sin(a) * r, m = sp.mode; let vx = 0, vy = 0, vz = 0;
        if (m === 'rise') vy = 3 + Math.random() * 4; else if (m === 'drift') { vy = 1.2 + Math.random(); vx = -Math.sin(a) * 1.5; vz = Math.cos(a) * 1.5; } else if (m === 'jolt') { vx = (Math.random() - 0.5) * 6; vz = (Math.random() - 0.5) * 6; vy = 1 + Math.random() * 2; }
        else if (m === 'bubble') vy = 1.6 + Math.random() * 1.6; else if (m === 'swirl') { vx = -Math.sin(a) * 8 * L.dir; vz = Math.cos(a) * 8 * L.dir; vy = 0.6; } else { vx = -Math.cos(a) * 5; vz = -Math.sin(a) * 5; vy = 0.4; }
        this.fx.sparkEl(x, y0 + 0.3, z, vx, vy, vz, L.row, P.god ? 0.34 : 0.26, 0.55); } }
  }
  _slabs(A, t, calm) {
    const P = A.plan; for (const L of P.layers) { if (L.el !== 'earth' || t < L.start || t < A.slab) continue; A.slab = t + (calm ? 0.9 : 0.45); const ph = phase(P, t, this.ph), R = L.R * ph.grow * 0.92, n = P.spikeCap;
      for (let j = 0; j < n; j++) { const a = L.ang0 + j / n * TAU + (A.slab * 0.3 * L.dir), x = A.x + Math.cos(a) * R, z = A.z + Math.sin(a) * R; this.juice.spike(x, z, 0.8 + R * 0.03, 1.4 + R * 0.1 * (j % 2 ? 0.7 : 1), j % 2 ? RAMP.earth[2] : ownColour('earth'), 0.7, j * 0.01); } }
  }
  // the own-effect hook: after the sim's own records are in, add the plans, the role cues and the signatures, each inside what the buffers have room for
  _draw(own) {
    const g = this.g; if (!g) return; const calm = this.calm, A0 = own.A, W0 = own.W; let used = 0, walls = 0;
    const head = () => Math.max(0, A0.max - A0.n - 6), wallHead = () => Math.max(0, W0.max - W0.n - 4);
    for (const A of this.active) {
      const P = A.plan, t = g.t - A.t0; if (t < 0 || t > P.dur) continue; const cx = A.x, cz = A.z, y = gy(cx, cz) + 0.15; emitPlan(this.P, P, t, calm, this.ph);
      const pr = this.P, a = pr.a; let area = 0, wl = Math.min(P.wallCap, wallHead()), room = Math.min(P.areaCap, head());
      for (let i = 0; i < pr.n; i++) { const o = i * 10, kind = a[o];
        if (kind === KIND.wall) { if (wl <= 0) continue; wl--; walls++; const L = P.layers[pr.lay[i]]; if (L) own.wall(cx, y, cz, a[o + 3], a[o + 4], L.hex, 1, a[o + 9]); continue; }
        if (area >= room) break; const L = P.layers[pr.lay[i]]; const hex = a[o + 5] === COL.carry ? L.carryHex : a[o + 5] === COL.body ? L.body : L.hex;
        own.area(cx + a[o + 1], y, cz + a[o + 2], a[o + 3], hex, kind === KIND.disc || kind === KIND.fan, a[o + 6], a[o + 7], a[o + 8], a[o + 4]); area++; used++; }
    }
    for (const q of this.cues) { if (!q.on || q.t < 0 || head() < 2) continue; const u = q.t / 0.55, y = gy(q.x, q.z) + 0.2; own.area(q.x, y, q.z, q.r * (0.25 + 0.75 * u) + 0.3, q.hex, false, 0, 1, 0, 1 - u * 0.7); used++; }
    this._sigs(own, g, head); this.lastDraw.areas = used; this.lastDraw.walls = walls; this.drawn.areas = Math.max(this.drawn.areas, used); this.drawn.walls = Math.max(this.drawn.walls, walls);
  }
  // status signatures: for each own effect record still playing, its element's status look at the anchors of its delivery (a bolt: along it; a fan: across it; a ring: round it), at most SIG_MAX areas a frame
  _sigs(own, g, head) {
    const S = this.S, calm = this.calm; let budget = Math.min(SIG_MAX, head() - 40), first = 0; if (budget <= 0 || !g.fx) return;
    for (const o of g.fx) {
      if (budget <= 0) break; if (!o.on || o.owner !== 0 || !o.el || !STATUS[o.el] || !(o.r <= 8) || !SHAPE[o.type]) continue;
      const f = Math.min(1, o.t / (o.dur || 0.3)), n = anchors(SHAPE[o.type], o, f, this.anc), a = Math.min(1, (1 - f) * 1.6) * 0.9, y = gy(o.x, o.z) + 0.2, hex = ownColour(o.el);
      for (let i = 0; i < n && budget > 0; i++) { const q = i * 5; S.clear(); emitSig(S, o.el, this.anc[q], this.anc[q + 1], this.anc[q + 4], o.t, a, calm);
        for (let j = 0; j < S.n && budget > 0; j++) { const p = j * 10, sa = S.a; own.area(sa[p + 1], y, sa[p + 2], sa[p + 3], sa[p + 5] === COL.body ? RAMP[o.el][2] : hex, sa[p] === KIND.disc || sa[p] === KIND.fan, sa[p + 6], sa[p + 7], sa[p + 8], sa[p + 4]); budget--; this.drawn.sig++; } }
      if (!this.seen.has(o)) { this.seen.add(o); if (!calm && first < 4) { first++; const row = ELEMENTS.indexOf(o.el); for (let k = 0; k < 3; k++) this.fx.sparkEl(o.x + (Math.random() - 0.5) * o.r, y + 0.4, o.z + (Math.random() - 0.5) * o.r, 0, 1.5 + Math.random() * 2, 0, row, 0.2, 0.4); } }
    }
  }
}
