// The attack rule's missing looks (view only; the rule is src/sim/fusion.js, read here and never changed). Audit 2 Dec: builder-notes/fx-audit-1202.md.
// The sim already draws every cast as a bolt, a fan or a ring (src/view/juice.js) and its shots as projectiles (src/view/actors.js). What it did not draw, and this file does:
//   - the element statuses the rule puts on enemies (ice, poison, wind, earth, light, dark on the body; fire as the ember band; lightning as the crawling outline), and roots (a hold);
//   - the ground zones (Magma, Plague Bloom): a lit disc for as long as they hurt;
//   - the deliveries that looked like another one: a Charge (dash) streaks along the ground, a Totem (plant) stands a post on the ground for as long as it lasts (the sim's 'fxtotem' event: planted, then each pulse), with a lit patch at its foot, an Eruption (drop) and a later-layer
//     Mortar (lob) mark the ground before they land, and the Eruption throws a column up;
//   - each reaction kind its own flourish over the shared word and spray (hold: a ring of spikes, pull: sparks drawn in, spread: sparks thrown to the neighbours, keep: a slow sigil ring);
//   - Cyclone's draw-in (a turning ring of wind before the blow-out) and the Orbit form's three satellites;
//   - the riders (the sim tells each one that goes off with an 'fxrider' event): blood (a red drip from the claw), low LP (red embers on the summon as LP falls),
//     coins (gold glints by the coins held), elite (a gold sight on the Ace), split (a spark fork), chain (a jolt where it lands), pull (sparks drawn to the summon),
//     heal (green motes to the rider), coin (a gold coin popping up), jump (a dark streak to the next one), spines (quills standing out), puddle (a splash on its zone);
//   - a Fusion's mutation on the summon: Twin-Core two cores turning round it (and a double ring when its second shot goes), Prismatic a mote turning through its elements.
// Cost: no new draw calls (it feeds the existing pools: juice particles, rings and spikes, fx sparks, the enemy status attribute and the own-effect areas).
import { buildOf, buildFor } from '../sim/fusion.js';
import { REACT_KIND, REACTIONS, RX_NEW, FUSION as FD } from '../data/fusion.js';
import { RAMP } from '../data/fxramp.js';
import { ownColour } from './fxcolour.js';
import { FUSIONS, MONSTERS } from '../data/cards.js';
import { heightAt } from '../sim/terrain.js';

const ELS = ['fire', 'lightning', 'ice', 'poison', 'wind', 'earth', 'light', 'dark'];       // the rule's bit order (S.el)
const CODE = { ice: 1, poison: 2, wind: 3, earth: 4, light: 5, dark: 6 };                    // the body status looks (src/view/status.js)
const ROW = { fire: 0, ice: 1, lightning: 2, poison: 3, wind: 4, earth: 5, light: 6, dark: 7 };     // the effect ramp rows (fx.sparkEl)
const PRI = ['ice', 'dark', 'poison', 'earth', 'wind', 'light'];
const PAIR = {}; for (const T of [REACTIONS, RX_NEW]) for (const k of Object.keys(T)) PAIR[T[k]] = k.split('+'); PAIR.Prism = ['light', 'light']; PAIR.Hex = ['dark', 'dark'];       // (the 12 of light and dark draw in their pair's colours by their kind's look until their own looks are made)
const col = el => ownColour(el), body = el => (RAMP[el] || RAMP.fire)[2];

export class FusionFx {
  constructor(fx, juice, actors) { this.fx = fx; this.juice = juice; this.actors = actors; this.seen = new WeakSet(); this.later = []; this.mine = null; this.orbitT = 0; this.zones = []; this.n = 0; this.drawn = {};       // drawn: how many of each look were drawn (tests read it)
    this.eliteT = new Map(); this.mutT = 0;
    if (actors) (actors.ownHooks || (actors.ownHooks = [])).push(own => this._zones(own)); }
  ruled(id) { const D = FUSIONS[id] || MONSTERS[id]; return !!(D && (D.from || D.roster)); }
  gy(x, z) { return Math.min(heightAt(x, z), 60); }
  nearest(g, x, z, r) { const e = g.en; let best = -1, bd = r * r; for (let i = 0; i < e.max; i++) { if (!e.alive[i]) continue; const dx = e.x[i] - x, dz = e.z[i] - z, d = dx * dx + dz * dz; if (d < bd) { bd = d; best = i; } } return best; }

  // a summon attacked ('fire': its x, z, slot, id): its own layer's extra look
  onFire(g, x, z, slot, id) {
    if (g.fusionRule !== 3 || !this.ruled(id)) return; const B = buildOf(id), L = B && B.chain[0]; if (!L) return;
    const m = g.field.monsters[slot]; this.deliver(g, L, m ? m.x : x, m ? m.y - 0.6 : this.gy(x, z) + 1, m ? m.z : z, null, 0, B);
    const R = buildFor(g, id).riders, mx = m ? m.x : x, my = m ? m.y : this.gy(x, z) + 1.5, mz = m ? m.z : z, P = g.p;
    if (R.includes('lowlp') && P && P.maxHp && P.hp < P.maxHp) { const w = 1 - P.hp / P.maxHp, n = 1 + Math.round(w * 6); this.tally('rider:lowlp');       // low LP: red embers on the summon, more as LP falls (its hits grow up to 2x)
      for (let j = 0; j < n; j++) { const a = Math.random() * 6.2832, r = 0.6 + Math.random() * 0.6; this.fx.spark(mx + Math.cos(a) * r, my - 0.4 + Math.random() * 0.8, mz + Math.sin(a) * r, 0, 2.5 + w * 3, 0, w > 0.5 ? 0xff4a2a : 0xd86a3a, 0.2 + w * 0.12, 0.45); } }
    if (R.includes('coins') && (g.coins | 0) > 0) { const n = Math.min(6, 1 + Math.floor((g.coins | 0) / 25)); this.tally('rider:coins');       // coins held: gold glints on the summon, more with a fuller purse (1% a coin)
      for (let j = 0; j < n; j++) { const a = j / n * 6.2832 + g.t; this.fx.spark(mx + Math.cos(a) * 0.9, my + 0.3, mz + Math.sin(a) * 0.9, Math.cos(a) * 1.2, 2, Math.sin(a) * 1.2, 0xffd56a, 0.22, 0.4); } }
  }
  // a rider went off ('fxrider': x, z, c, name; c is the target's slot for elite, chain, jump, the heading back to the summon for pull, the claw's heading for blood)
  onRider(g, x, z, c, name) {
    const J = this.juice, fx = this.fx, y = this.gy(x, z), P = g.p; let ok = true;
    if (name === 'blood') { for (let j = 0; j < 6; j++) fx.spark(x + (Math.random() - 0.5) * 0.8, y + 1.4 + Math.random() * 0.6, z + (Math.random() - 0.5) * 0.8, Math.sin(c) * 2 + (Math.random() - 0.5), 0.6, Math.cos(c) * 2 + (Math.random() - 0.5), j % 2 ? 0xb01a2a : 0xe03040, 0.2, 0.5);       // the claw fed on the rider's LP: a red drip off it
      J.ring(x, y + 0.08, z, 1.1, null, 0xc0203a, 0.3); }
    else if (name === 'elite') { const t = this.eliteT.get(c) || -1; if (g.t - t < 0.4) return; this.eliteT.set(c, g.t); if (this.eliteT.size > 64) this.eliteT.clear();       // hunts elites: a gold sight closes on the Ace (at most 2.5 a second each)
      fx.ring(x, y + 0.15, z, 2.2, 0xffd23f, 0.35); fx.ring(x, y + 0.15, z, 1.2, 0xfff0a0, 0.25); for (let j = 0; j < 4; j++) { const a = j * 1.5708 + 0.785; fx.spark(x + Math.cos(a) * 2.4, y + 1.2, z + Math.sin(a) * 2.4, -Math.cos(a) * 5, 0, -Math.sin(a) * 5, 0xffd23f, 0.26, 0.3); } }
    else if (name === 'split') { fx.burst(x, y + 1, z, 6, 0xfff0c0, 4, 1.5, 0.16, 0.25, 4); }       // the shot forks: a bright spark where the three small shots leave
    else if (name === 'chain') { const e = g.en; if (c >= 0 && c < e.max && e.alive[c]) { const ty = this.gy(e.x[c], e.z[c]); fx.burst(e.x[c], ty + 1, e.z[c], 8, 0xfff0a0, 3.5, 2, 0.16, 0.3, 6); J.ring(e.x[c], ty + 0.1, e.z[c], 1.2, null, 0xffe680, 0.22); } }       // the jump lands: a jolt on the next enemy
    else if (name === 'pull') { const r = FD.rider.pull.r, ux = Math.sin(c), uz = Math.cos(c); for (let j = 0; j < 12; j++) { const a = j / 12 * 6.2832, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; fx.spark(px, y + 0.7, pz, ux * 7 + (x - px) * 1.2, 0.3, uz * 7 + (z - pz) * 1.2, 0x9fd8ff, 0.2, 0.4); }       // the crowd drawn toward the summon: sparks from the edge, leaning its way
      J.ring(x, y + 0.08, z, r, null, 0x9fd8ff, 0.3); }
    else if (name === 'heal' && P) { const py = (P.y || y) + 1.2; for (let j = 0; j < 6; j++) { const dx = P.x - x, dz = P.z - z, d = Math.hypot(dx, dz) || 1, s = Math.min(14, d * 2.2) / d; fx.spark(x + (Math.random() - 0.5), y + 1 + Math.random(), z + (Math.random() - 0.5), dx * s, (py - y) * 1.5 + 1, dz * s, 0x7cf08a, 0.24, 0.5); }       // a kill heals the rider: green motes fly from the body to the rider
      fx.ring(P.x, (P.y || y) + 0.2, P.z, 1.4, 0x7cf08a, 0.35); }
    else if (name === 'coin') { J.flash(x, y + 1.6, z, 0xffd56a, 1.4, 0.18); fx.burst(x, y + 1.2, z, 7, 0xffd56a, 2.2, 5, 0.2, 0.55, 12); }       // a kill drops a coin: a gold pop, straight into the purse
    else if (name === 'jump') { const e = g.en; if (c >= 0 && c < e.max && e.alive[c]) { J.beam(x, y + 0.9, z, e.x[c], this.gy(e.x[c], e.z[c]) + 0.9, e.z[c], 'dark', body('dark'), 0.3); fx.burstEl(e.x[c], this.gy(e.x[c], e.z[c]) + 1, e.z[c], 6, ROW.dark, 2, 2, 0.2, 0.4, 3); } }       // the curse jumps on: a dark streak to the next one
    else if (name === 'spines') { const m = g.field.monsters[c], gy0 = m ? this.gy(m.x, m.z) : y; for (let j = 0; j < 8; j++) { const a = j * 0.7854, r = 1.1; J.spike(x + Math.sin(a) * r, z + Math.cos(a) * r, 0.22, 1.2 + (j % 2) * 0.5, j % 2 ? 0xe8dcc0 : 0xb8a888, 0.4, j * 0.01); } J.ring(x, gy0 + 0.08, z, 1.6, null, 0xe8dcc0, 0.25); }       // crowded: quills stand out all round before the spines fly
    else if (name === 'puddle') { fx.burst(x, y + 0.3, z, 10, 0x9fd8ff, 3, 2.5, 0.18, 0.4, 10); }
    else ok = false;
    if (ok) this.tally('rider:' + name);
  }
  // one layer's delivery look at (x, y, z); face: the heading when it fires without a target
  deliver(g, L, x, y, z, face, k, B) {
    this.tally('cast:' + L.d); const d = L.d, q = L.q || {}, el = L.el, J = this.juice, fx = this.fx, sz = (B && B.size || 1) * (k ? 0.65 : 1);
    if (d === 'charge') { const R = (q.range || 10) * sz, t = this.nearest(g, x, z, R); let ux, uz; if (t >= 0) { const dx = g.en.x[t] - x, dz = g.en.z[t] - z, l = Math.hypot(dx, dz) || 1; ux = dx / l; uz = dz / l; } else if (face !== null && face !== undefined) { ux = Math.sin(face); uz = Math.cos(face); } else return;
      const len = Math.min(R, 8), gy0 = this.gy(x, z); J.beam(x, gy0 + 0.35, z, x + ux * len, this.gy(x + ux * len, z + uz * len) + 0.35, z + uz * len, el, body(el), 0.5);       // the charge's ground streak
      for (let s = 1; s <= 4; s++) { const f = s / 4, px = x + ux * len * f, pz = z + uz * len * f; J.debris(px, this.gy(px, pz) + 0.1, pz, 2, 0x8f8372, 3, 0.18); fx.sparkEl(px, this.gy(px, pz) + 0.6, pz, -ux * 2, 1.5, -uz * 2, ROW[el] || 0, 0.22, 0.35); }       // dust kicked up along it, afterimage sparks
      J.ring(x + ux * len, this.gy(x + ux * len, z + uz * len) + 0.1, z + uz * len, 1.4, el, body(el), 0.25); return; }
    if (d === 'plant') return;       // the totem itself is drawn from the sim's 'fxtotem' event, where it really stands (onTotem)
    if (k > 0 && (d === 'burrow' || d === 'lob')) { const R = k ? 9 : (q.range || 10) * sz, t = this.nearest(g, x, z, R); let tx, tz; if (t >= 0) { tx = g.en.x[t]; tz = g.en.z[t]; } else if (face !== null && face !== undefined) { tx = x + Math.sin(face) * 6; tz = z + Math.cos(face) * 6; } else return;
      const r = (q.splash || q.radius || 3) * sz, fl = d === 'burrow' ? 0.3 : 0.35; this._tell(g, tx, tz, r, el, fl, d); if (d === 'lob') J.beam(tx, this.gy(tx, tz) + 9, tz, tx, this.gy(tx, tz) + 0.5, tz, el, body(el), 0.28); return; }       // the mark on the ground before it lands (a later-layer Mortar also falls as a streak)
  }
  // a totem ('fxtotem': x, z, c, T; c 0 planted, 1 a pulse; T the sim's totem, read only): a post in its element for its lifetime (the lab's box: 1.1 m by 2.2 m, a later layer's 0.7 by 1.4)
  // with a bright core, stones at its foot; each pulse lights its head and throws sparks out over its reach (the pulse ring itself is the sim's ring)
  onTotem(g, x, z, c, T) {
    if (!T || !T.B) return; const el = T.el, J = this.juice, fx = this.fx, y = this.gy(x, z), big = T.k === 0, w = big ? 1.1 : 0.7, h = big ? 2.2 : 1.4;
    if (c === 0) { this.tally('totem:plant'); J.spike(x, z, w, h, body(el), T.life); J.spike(x, z, w * 0.45, h * 1.25, RAMP[el] ? RAMP[el][0] : 0xffffff, T.life, 0.05);
      for (let j = 0; j < 4; j++) { const a = j * 1.5708 + 0.4; J.spike(x + Math.cos(a) * w * 0.8, z + Math.sin(a) * w * 0.8, w * 0.35, h * 0.25, col(el), T.life, 0.02 * j); }
      J.debris(x, y + 0.1, z, 6, 0x8f8372, 3, 0.2); J.ring(x, y + 0.08, z, w * 1.4, el, body(el), 0.4); return; }
    this.tally('totem:pulse'); J.flash(x, y + h + 0.3, z, col(el), big ? 2.2 : 1.6, 0.18);
    const n = big ? 12 : 8; for (let j = 0; j < n; j++) { const a = j / n * 6.2832 + g.t; fx.sparkEl(x + Math.cos(a) * 0.5, y + h * 0.8, z + Math.sin(a) * 0.5, Math.cos(a) * T.r * 2.2, 1.5, Math.sin(a) * T.r * 2.2, ROW[el] || 0, 0.22, 0.42); }
  }
  tally(k) { this.drawn[k] = (this.drawn[k] | 0) + 1; }
  _tell(g, x, z, r, el, fl, d) { this.tally('tell:' + d); const y = this.gy(x, z); this.juice.ring(x, y + 0.06, z, r, el, body(el), fl + 0.05); this.later.push({ t: g.t + fl, kind: d === 'burrow' ? 'erupt' : 'none', x, z, r, el }); }
  _erupt(x, z, r, el) { this.tally('erupt'); const J = this.juice, n = 6; for (let j = 0; j < n; j++) { const a = j / n * 6.2832 + Math.random() * 0.5, rr = r * (0.3 + Math.random() * 0.5); J.spike(x + Math.cos(a) * rr, z + Math.sin(a) * rr, 0.45, 1.6 + Math.random() * 1.6, j % 2 ? col(el) : body(el), 0.55, j * 0.015); }
    this.fx.burstEl(x, this.gy(x, z) + 0.3, z, 16, ROW[el] || 0, 2.5, 9, 0.24, 0.6, 12); }       // the eruption: rock (or ice, or light) thrown up through the ring

  // a reaction went off ('reaction': x, z, name)
  onReaction(g, x, z, name) {
    this.tally('reaction:' + (REACT_KIND[name] || 'burst')); const kind = REACT_KIND[name], P = PAIR[name] || ['fire', 'fire'], y = this.gy(x, z), J = this.juice, fx = this.fx;
    if (kind === 'hold') { for (let j = 0; j < 8; j++) { const a = j / 8 * 6.2832; J.spike(x + Math.cos(a) * 2.6, z + Math.sin(a) * 2.6, 0.4, 1.3 + (j % 2) * 0.6, j % 2 ? col(P[0]) : col(P[1]), 1.4, j * 0.02); } J.ring(x, y + 0.08, z, 3, P[0], body(P[0]), 1.2); }       // a hold: a ring of spikes round the held crowd for as long as it holds (1.6 s)
    else if (kind === 'pull') { for (let j = 0; j < 18; j++) { const a = j / 18 * 6.2832, r = 5; fx.sparkEl(x + Math.cos(a) * r, y + 0.8, z + Math.sin(a) * r, -Math.cos(a) * 11, 0.5, -Math.sin(a) * 11, ROW[j % 2 ? P[0] : P[1]] || 0, 0.2, 0.42); } J.ring(x, y + 0.1, z, 5, P[0], body(P[0]), 0.4); }       // drawn in from 5 m
    else if (kind === 'spread') { for (let j = 0; j < 14; j++) { const a = j / 14 * 6.2832; fx.sparkEl(x, y + 1, z, Math.cos(a) * 9, 2.5, Math.sin(a) * 9, ROW[j % 2 ? P[0] : P[1]] || 0, 0.2, 0.45); } }       // thrown out to the neighbours within 4 m
    else if (kind === 'keep') { fx.ring(x, y + 0.1, z, 1.8, col(P[0]), 1.0); fx.ring(x, y + 0.1, z, 1.2, col(P[1]), 1.2); }       // the statuses held: a slow sigil ring
    else if (kind === 'zone') J.ring(x, y + 0.06, z, 2.6, P[0], body(P[0]), 0.5);       // (the zone itself is drawn while it lasts, below)
  }

  // every frame: queued layers, landings and moves seen in the rule's queue; statuses; satellites
  frame(g, dt) {
    const S = g.fx3; if (!S || g.fusionRule !== 3) { this._clear(g); return; }
    // (due ones first: a layer that ran this tick tells its own landing before the landing is read from the queue below)
    for (let i = this.later.length - 1; i >= 0; i--) { const w = this.later[i]; if (w.kind === 'cyclone' && w.t <= g.t) { this._cyclone(g, w, dt); if (g.t > w.t + w.T) this.later.splice(i, 1); continue; } if (w.t > g.t) continue; this.later.splice(i, 1);
      if (w.kind === 'layer') { const ev = w.ev, L = ev.B.chain[ev.k]; if (L) this.deliver(g, L, ev.x, this.gy(ev.x, ev.z) + 1, ev.z, ev.fixed ? ev.face : null, ev.k, ev.B); }
      else if (w.kind === 'erupt') this._erupt(w.x, w.z, w.r, w.el);
      else if (w.kind === 'twin' && w.m && g.field.monsters.includes(w.m)) { const m = w.m; this.tally('mut:twin-shot'); this.fx.ring(m.x, m.y - 0.6, m.z, 1.3, col(w.el), 0.25); this.fx.ring(m.x, m.y - 0.6, m.z, 0.8, 0xffffff, 0.2); } }       // Twin-Core's second shot: a double ring on the summon as it goes
    for (const ev of S.q) { if (this.seen.has(ev)) continue; this.seen.add(ev);
      if (ev.kind === 'layer') this.later.push({ t: ev.t, kind: 'layer', ev });
      else if (ev.kind === 'burst' && ev.B && ev.B.chain[ev.k] && !this._near(ev)) { const L = ev.B.chain[ev.k]; this._tell(g, ev.x, ev.z, ev.r, L.el, Math.max(0.05, ev.t - g.t), L.d === 'burrow' ? 'burrow' : 'lob'); }
      else if (ev.kind === 'stopper' && ev.el === 'wind') this.later.push({ t: ev.t, kind: 'cyclone', T: 1.2, x: g.p.x, z: g.p.z });
      else if (ev.kind === 'again' && ev.B && ev.B.twin && ev.sc === FD.twin.scale) this.later.push({ t: ev.t, kind: 'twin', m: ev.m, el: ev.B.chain[0].el }); }
    if (this.later.length > 300) this.later.splice(0, this.later.length - 300);
    this._status(g, S); this._orbit(g, dt); this._mutation(g, dt); this.zones = S.zones; this.totems = S.totems;
  }
  _near(ev) { for (const w of this.later) if ((w.kind === 'erupt' || w.kind === 'none') && Math.abs(w.x - ev.x) < 0.5 && Math.abs(w.z - ev.z) < 0.5) return true; return false; }       // the summon's own drop was told already at 'fire'
  _cyclone(g, w, dt) { if (!w.told) { w.told = true; this.tally('cyclone'); } const u = (g.t - w.t) / w.T, R = 24 * (1 - 0.7 * u), n = Math.min(8, Math.floor(dt * 160 + Math.random())), y = this.gy(w.x, w.z);
    for (let k = 0; k < n; k++) { const a = Math.random() * 6.2832, x = w.x + Math.cos(a) * R, z = w.z + Math.sin(a) * R; this.fx.sparkEl(x, y + 0.5 + Math.random() * 3, z, -Math.sin(a) * 10 - Math.cos(a) * 6, 1, Math.cos(a) * 10 - Math.sin(a) * 6, ROW.wind, 0.26, 0.5); } }       // the crowd drawn in: wind turning inward round the anchor
  // the statuses on the bodies, from the rule's own state (S.el, S.elT) and the enemies' roots
  _status(g, S) {
    const A = this.actors, e = g.en; if (!A || !A.labStatus) return; const n = e.max; if (!this.mine || this.mine.length !== n) { this.mine = new Uint8Array(n); A.fuseBurn = new Float32Array(n); }
    const M = this.mine, FB = A.fuseBurn; this.n = 0;
    for (let i = 0; i < n; i++) { const had = M[i]; M[i] = 0; FB[i] = 0; if (!e.alive[i]) { if (had) A.labStatus[i] = 0; continue; }
      const b = S.el[i] || 0; let code = 0; for (const el of PRI) if (b & (1 << ELS.indexOf(el))) { code = CODE[el]; break; }
      if (!code && e.root[i] > 0.05) code = CODE.earth;       // held (an earth status, a drop, a hold reaction): the stone at the feet
      if (b & 1) FB[i] = S.elT[i * 8] || 0;       // fire: the ember band climbs as the burn runs
      if ((b & 2) && ((g.t * 1.3 + i * 0.37) % 1) < 0.12 && A.arcT) A.arcT[i] = Math.max(A.arcT[i], 0.1);       // lightning: the outline crawls now and then
      if (code) { A.labStatus[i] = code; M[i] = 1; this.n++; this.tally('status:' + code); } else if (had) A.labStatus[i] = 0; }
  }
  _clear(g) { const A = this.actors; if (!this.mine || !A) return; for (let i = 0; i < this.mine.length; i++) if (this.mine[i]) { A.labStatus[i] = 0; this.mine[i] = 0; } if (A.fuseBurn) A.fuseBurn.fill(0); }
  // the Orbit form: three satellites turn round the summon (they are where its later layers fire from)
  _orbit(g, dt) { this.orbitT += dt; if (this.orbitT < 0.05) return; this.orbitT = 0;
    for (const m of g.field.monsters) { if (!m) continue; const B = buildOf(m.id); if (!B || !B.forms || !B.forms.includes('Orbit')) continue; const el = B.chain[1] ? B.chain[1].el : B.chain[0].el;
      for (let s = 0; s < 3; s++) { const a = g.t * 1.8 + s * 2.0944, x = m.x + Math.sin(a) * 5.5, z = m.z + Math.cos(a) * 5.5; this.fx.sparkEl(x, m.y, z, 0, 0.3, 0, ROW[el] || 0, 0.34, 0.12); } this.tally('orbit'); } }
  // a Fusion's mutation on its summon (the run's roll, g.fxMut): Twin-Core two small cores turning round it, opposite each other, in its Line's element and white;
  // Prismatic one mote turning above it, its colour stepping through every element the build carries (the added one too)
  _mutation(g, dt) { this.mutT += dt; if (this.mutT < 0.06 || !g.fxMut) return; this.mutT = 0;
    for (const m of g.field.monsters) { if (!m) continue; const M = g.fxMut[m.id]; if (!M) continue; const B = buildFor(g, m.id);
      if (M.k === 'twin') { const a = g.t * 3.2; for (let s = 0; s < 2; s++) { const b = a + s * 3.1416; this.fx.spark(m.x + Math.sin(b) * 1.4, m.y - 0.2, m.z + Math.cos(b) * 1.4, 0, 0.2, 0, s ? 0xffffff : col(B.chain[0].el), 0.28, 0.14); } this.tally('mut:twin'); }
      else if (M.k === 'prism') { const els = B.els, el = els[Math.floor(g.t * 2) % els.length], a = g.t * 2.4; this.fx.spark(m.x + Math.sin(a) * 1.1, m.y + 1.2, m.z + Math.cos(a) * 1.1, 0, 0.3, 0, col(el), 0.3, 0.2); this.tally('mut:prism'); } } }
  // the ground zones while they hurt: a lit disc in the element's colour, fading over its last second
  _zones(own) { for (const T of this.totems || []) { if (!(T.t > 0)) continue; this.tally('totem:foot'); const y = this.gy(T.x, T.z) + 0.08; own.area(T.x, y, T.z, T.k ? 0.8 : 1.3, col(T.el), true, 0, 1, 0, Math.min(1, T.t) * 0.8); }       // a live totem: a lit patch at its foot for as long as it stands
    for (const zn of this.zones || []) { if (!(zn.t > 0)) continue; this.tally('zone'); own.area(zn.x, this.gy(zn.x, zn.z) + 0.08, zn.z, zn.r, col(zn.el), true, 0, 1, 0, Math.min(1, zn.t)); if (Math.random() < 0.3) this.fx.sparkEl(zn.x + (Math.random() - 0.5) * zn.r, this.gy(zn.x, zn.z) + 0.3, zn.z + (Math.random() - 0.5) * zn.r, 0, 2 + Math.random() * 2, 0, ROW[zn.el] || 0, 0.2, 0.6); } }
}
