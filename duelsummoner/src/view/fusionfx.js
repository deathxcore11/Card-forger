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
import { REACT_KIND, REACTIONS, RX_NEW, RX12, FUSION as FD } from '../data/fusion.js';
import { RAMP } from '../data/fxramp.js';
import { ownColour } from './fxcolour.js';
import { FUSIONS, MONSTERS } from '../data/cards.js';
import { heightAt } from '../sim/terrain.js';
import { MV, TW, CC, sigActive } from '../data/moves.js';

const ELS = ['fire', 'lightning', 'ice', 'poison', 'wind', 'earth', 'light', 'dark'];       // the rule's bit order (S.el)
const CODE = { ice: 1, poison: 2, wind: 3, earth: 4, light: 5, dark: 6 };                    // the body status looks (src/view/status.js)
const ROW = { fire: 0, ice: 1, lightning: 2, poison: 3, wind: 4, earth: 5, light: 6, dark: 7 };     // the effect ramp rows (fx.sparkEl)
const PRI = ['ice', 'dark', 'poison', 'earth', 'wind', 'light'];
const PAIR = {}; for (const T of [REACTIONS, RX_NEW]) for (const k of Object.keys(T)) PAIR[T[k]] = k.split('+'); PAIR.Prism = ['light', 'light']; PAIR.Hex = ['dark', 'dark'];       // (the 12 of light and dark draw in their pair's colours by their kind's look until their own looks are made)
// a wall by its element (w, h of each piece; the spark on its top: outward speed, upward speed): fire tongues, ice facets taller, lightning thin and tallest, poison low lumps,
// wind thin blades, earth heavy slabs, light thin columns, dark leaning shards
const WALL = { fire: [0.55, 1.6, [0.4, 3.5]], ice: [0.55, 2.2, [0.2, 0.6]], lightning: [0.22, 2.6, [2.5, 1.5]], poison: [0.9, 0.9, [0.2, 1.2]], wind: [0.2, 2.3, [5, 0.4]], earth: [0.9, 1.5, [0.3, 0.8]], light: [0.18, 2.8, [0, 2.5]], dark: [0.55, 1.8, [-0.5, 0.3]] };
const LANDS = { pounce: 1, dive: 1, drop: 1, spit: 1 };       // the moves that land from the rule's queue (src/sim/fusion.js cast: kind 'burst')
const col = el => ownColour(el), body = el => (RAMP[el] || RAMP.fire)[2];

export class FusionFx {
  constructor(fx, juice, actors) { this.fx = fx; this.juice = juice; this.actors = actors; this.seen = new WeakSet(); this.later = []; this.mine = null; this.orbitT = 0; this.zones = []; this.n = 0; this.drawn = {};       // drawn: how many of each look were drawn (tests read it)
    this.eliteT = new Map(); this.mutT = 0;
    if (actors) (actors.ownHooks || (actors.ownHooks = [])).push(own => this._zones(own)); }
  ruled(id) { const D = FUSIONS[id] || MONSTERS[id]; return !!(D && (D.from || D.roster || (D.joins && sigActive(id, D.elements[0])))); }       // the four starters too, once their element switched (they attack by the rule then: src/sim/monsters.js)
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
    this.moveLook(g, d, q, el, x, y, z, face, k, sz);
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
  // ---- the 21 moves' own looks (ATK-23: the body acts the carrier out in its clip, src/view/summonmotion.js; this is what leaves it, in its element's own shape and colours).
  // The sim's records still draw the line, fan or ring under each; a Charge and a Totem were drawn above; a Pounce, Dive, Fall and Spit land from the rule's queue (_land).
  moveLook(g, d, q, el, x, y, z, face, k, sz) {
    const J = this.juice, fx = this.fx, C = col(el), Bd = body(el), R0 = ROW[el] || 0, gy0 = this.gy(x, z);
    const aim = r => { const t = this.nearest(g, x, z, r); if (t >= 0) return [g.en.x[t], g.en.z[t]]; if (face !== null && face !== undefined) return [x + Math.sin(face) * Math.min(r, 6), z + Math.cos(face) * Math.min(r, 6)]; return null; };
    const dir = (tx, tz) => { const dx = tx - x, dz = tz - z, l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l, l]; };
    let A, ux, uz, len;
    switch (d) {
      case 'bite': { A = aim((k ? MV.bite.layer : MV.bite.reach) * 1.2 * sz); if (!A) return; [ux, uz] = dir(A[0], A[1]); const ty = this.gy(A[0], A[1]) + 0.9, px = -uz, pz = ux;       // Fang: two jaws of its element close on the one enemy, a white snap where they meet
        J.beam(A[0] + px * 1.1 - ux * 0.6, ty + 0.8, A[1] + pz * 1.1 - uz * 0.6, A[0], ty, A[1], el, Bd, 0.22); J.beam(A[0] - px * 1.1 - ux * 0.6, ty - 0.4, A[1] - pz * 1.1 - uz * 0.6, A[0], ty, A[1], el, Bd, 0.22);
        J.flash(A[0], ty, A[1], 0xffffff, 1.3, 0.12); fx.burstEl(A[0], ty, A[1], 6, R0, 3, 1.5, 0.18, 0.3, 4); break; }
      case 'slash': { A = aim(4.5 * sz); if (!A) return; [ux, uz] = dir(A[0], A[1]); const px = -uz, pz = ux, cy = y + 0.3;       // Claw: three rake lines across the front, the middle one brightest
        for (let s = -1; s <= 1; s++) { const o = s * 0.45, x0 = x + ux * (1.0 + o) + px * 1.3, z0 = z + uz * (1.0 + o) + pz * 1.3, x1 = x + ux * (2.2 + o) - px * 1.3, z1 = z + uz * (2.2 + o) - pz * 1.3; J.beam(x0, cy + 0.6, z0, x1, cy - 0.3, z1, el, s ? Bd : 0xffffff, 0.14); } break; }
      case 'sting': { A = aim((k ? MV.sting.layer : MV.sting.reach) * 1.2 * sz); if (!A) return; const ty = this.gy(A[0], A[1]) + 0.9;       // Stinger: one thin white needle out to the enemy, a pinprick of its element
        J.beam(x, y + 0.2, z, A[0], ty, A[1], el, 0xffffff, 0.08); J.flash(A[0], ty, A[1], C, 0.9, 0.1); fx.burstEl(A[0], ty, A[1], 4, R0, 2, 1, 0.14, 0.25, 2); break; }
      case 'grab': { A = aim((k ? MV.grab.layer : MV.grab.reach) * 1.2 * sz); if (!A) return; const ty = this.gy(A[0], A[1]);       // Grip: six short spikes close round the enemy it holds, sparks drawn in
        for (let j = 0; j < 6; j++) { const a = j * 1.0472; J.spike(A[0] + Math.cos(a) * 0.9, A[1] + Math.sin(a) * 0.9, 0.28, 1.1 + (j % 2) * 0.4, j % 2 ? C : Bd, MV.grab.hold, j * 0.02); fx.sparkEl(A[0] + Math.cos(a) * 1.8, ty + 1, A[1] + Math.sin(a) * 1.8, -Math.cos(a) * 6, 0, -Math.sin(a) * 6, R0, 0.2, 0.25); } break; }
      case 'pounce': J.debris(x, gy0 + 0.1, z, 5, 0x8f8372, 3, 0.18); J.ring(x, gy0 + 0.06, z, 1.0, el, Bd, 0.25); break;       // Pounce: it kicks off (the body flies there: actors _leap; the landing is _land)
      case 'roll': { A = aim(MV.roll.range * sz); if (!A) return; [ux, uz, len] = dir(A[0], A[1]); len = Math.min(len + 1, MV.roll.range);       // Wheel: a rolling streak low on the ground, sparks turning like a wheel along it, dust thrown aside
        J.beam(x, gy0 + 0.4, z, x + ux * len, this.gy(x + ux * len, z + uz * len) + 0.4, z + uz * len, el, Bd, 0.55);
        for (let s = 1; s <= 5; s++) { const f = s / 5, px = x + ux * len * f, pz = z + uz * len * f, py = this.gy(px, pz); J.debris(px, py + 0.1, pz, 1, 0x8f8372, 3, 0.16);
          for (let j = 0; j < 3; j++) { const a = j * 2.094 + s; fx.sparkEl(px, py + 0.6 + Math.sin(a) * 0.5, pz, ux * Math.cos(a) * 4, Math.cos(a) * 4, uz * Math.cos(a) * 4, R0, 0.18, 0.3); } } break; }
      case 'tail': { const r = (k ? MV.tail.layer : MV.tail.radius) * sz, f = face || 0;       // Lash: one whip all the way round, a low wave of its element
        J.swipe(x, gy0 + 0.6, z, r, Math.sin(f), Math.cos(f), 360, el, Bd); J.wave(x, gy0, z, r, el, Bd, 0.3, 14); break; }
      case 'bolt': { const f = face || 0; J.flash(x + Math.sin(f) * 0.6, y + 0.3, z + Math.cos(f) * 0.6, C, 1.3, 0.1);       // Lance: a muzzle flash and a few sparks thrown forward
        for (let j = 0; j < 4; j++) fx.sparkEl(x, y + 0.3, z, Math.sin(f + (j - 1.5) * 0.25) * 8, 0.5, Math.cos(f + (j - 1.5) * 0.25) * 8, R0, 0.18, 0.18); break; }
      case 'beam': { A = aim((q.range || MV.beam.range) * sz); if (!A) return; const ty = this.gy(A[0], A[1]) + 0.9;       // Ray: a charge-up glow at its mouth, then a thick beam of its element to the enemy
        J.flash(x, y + 0.4, z, C, 1.8, 0.14); J.beam(x, y + 0.4, z, A[0], ty, A[1], el, Bd, 0.45); J.burst(A[0], ty, A[1], el, 6, 0.8); break; }
      case 'breath': { const f = face || 0, R = (q.range || MV.breath.range) * sz, arc = (q.arc || MV.breath.arc) * 0.0174533;       // Breath: a cone of its element pouring out
        J.swipe(x, y, z, R, Math.sin(f), Math.cos(f), q.arc || MV.breath.arc, el, Bd);
        for (let j = 0; j < 14; j++) { const a = f + (Math.random() - 0.5) * arc, s = R * (1.6 + Math.random()); fx.sparkEl(x + Math.sin(f) * 0.5, y + 0.3, z + Math.cos(f) * 0.5, Math.sin(a) * s, 0.4 + Math.random(), Math.cos(a) * s, R0, 0.24, 0.42); } break; }
      case 'spit': { A = aim((q.range || MV.spit.range) * sz); if (!A) return; const ty = this.gy(A[0], A[1]);       // Spit: a glob's arc (it splats in _land)
        for (let j = 1; j <= 6; j++) { const f = j / 7, px = x + (A[0] - x) * f, pz = z + (A[1] - z) * f; fx.sparkEl(px, y + (ty + 0.9 - y) * f + Math.sin(Math.PI * f) * 1.6, pz, 0, -0.5, 0, R0, 0.22 - j * 0.015, 0.16 + j * 0.03); } break; }
      case 'swarm': fx.burstEl(x, y + 0.4, z, 8, R0, 3, 1, 0.16, 0.3, 0); break;       // Swarm: the helpers leave in a puff (each is drawn while it flies: _ground)
      case 'seeker': { J.flash(x, y + 0.4, z, C, 1.2, 0.1); for (let j = 0; j < 6; j++) { const a = j * 1.0472; fx.sparkEl(x, y + 0.4, z, Math.cos(a) * 3, 2 + Math.sin(a) * 2, Math.sin(a) * 3, R0, 0.16, 0.3); } break; }       // Seeker: it leaves in a turning spray
      case 'quills': { const R = (q.range || MV.quills.range) * sz; for (let j = 0; j < MV.quills.n; j++) { const a = (face || 0) + j * 6.2832 / MV.quills.n; J.spike(x + Math.sin(a) * 0.8, z + Math.cos(a) * 0.8, 0.16, 0.9, j % 2 ? 0xffffff : C, 0.22, 0); }       // Quills: spines stand out all round as they fly
        J.ring(x, gy0 + 0.08, z, R * 0.25, el, Bd, 0.2); break; }
      case 'lob': if (!k) fx.burstEl(x, y + 0.6, z, 6, R0, 1.5, 5, 0.2, 0.35, 6); break;       // Mortar: a puff upward as it lobs
      case 'dive': J.beam(x, gy0 + 0.5, z, x, gy0 + 7, z, el, Bd, 0.3); break;       // Dive: the climb (the plunge lands in _land)
      case 'burrow': if (!k) J.debris(x, gy0 + 0.1, z, 5, 0x8f8372, 3, 0.18); break;       // Eruption: it digs in (the ground tells and bursts: _tell, _erupt)
      case 'pulse': { const r = (q.radius || MV.pulse.radius) * sz; J.flash(x, y + 0.4, z, C, 2, 0.14); J.wave(x, gy0, z, r, el, Bd, 0.35); break; }       // Nova: a bright core and a wave of its element over the whole ring
      default: return;
    }
    this.tally('move:' + d);
  }
  // a Pounce, Dive, Fall or Spit lands (from the rule's queue, exactly where and when the sim hits)
  _land(g, w) {
    const J = this.juice, el = w.el, Bd = body(el), y = this.gy(w.x, w.z); this.tally('land:' + w.d);
    if (w.d === 'pounce') { J.ring(w.x, y + 0.06, w.z, w.r, el, Bd, 0.3); J.debris(w.x, y + 0.1, w.z, 6, 0x8f8372, 3.5, 0.2); J.burst(w.x, y + 0.6, w.z, el, 8, 0.9); }
    else if (w.d === 'dive') { if (w.k) J.beam(w.x, y + 8, w.z, w.x, y + 0.4, w.z, el, Bd, 0.35); J.blast(w.x, y, w.z, w.r, el, Bd, 0.32); }       // the summon's own plunge is its body (actors _leap); a later layer's is a streak
    else if (w.d === 'drop') { J.beam(w.x + 1.5, y + 14, w.z + 0.5, w.x, y + 0.4, w.z, el, Bd, 0.5); J.blast(w.x, y, w.z, w.r, el, Bd, 0.35); }       // Fall: it comes down out of the sky onto the warning ring
    else if (w.d === 'spit') { J.burst(w.x, y + 0.4, w.z, el, 10, 1); J.ring(w.x, y + 0.06, w.z, w.r, el, Bd, 0.3); }       // the glob splats
  }
  // ---- helpers, traps and walls (the twists' and the Swarm's; src/sim/fusion.js groundTick moves and hurts them, this only draws them)
  // a helper: a bright mote of its element with a white heart and a short trail where it flies (an orbit's a little bigger); a wall: a row of its element's own shape
  // standing for as long as it stands, sparks running along its top; a trap: a rune on the ground until something steps near (_zones draws the rune, onTwist the snap)
  _ground(g, S, dt) {
    const fx = this.fx, J = this.juice; let n = 0; this.hT = (this.hT || 0) + dt; const heart = this.hT > 0.05; if (heart) this.hT = 0;
    for (const H of S.helpers) { if (!(H.t > 0) || ++n > 40) continue; const R0 = ROW[H.el] || 0, big = H.kind === 'orbit', y = H.y || this.gy(H.x, H.z) + 1.4;
      fx.sparkEl(H.x, y, H.z, 0, 0, 0, R0, big ? 0.36 : 0.28, 0.08); if (heart) { fx.spark(H.x, y, H.z, 0, 0, 0, 0xffffff, big ? 0.18 : 0.13, 0.07); fx.sparkEl(H.x, y, H.z, (Math.random() - 0.5) * 1.5, H.el === 'fire' ? 1.5 : 0.3, (Math.random() - 0.5) * 1.5, R0, 0.16, 0.25); } }
    if (n) this.tally('helper');
    for (const W of S.walls) { if (!(W.t > 0)) continue;
      if (!this.seen.has(W)) { this.seen.add(W); this.tally('wall'); const sh = WALL[W.el] || WALL.earth, px = -W.nz, pz = W.nx, hl = TW.wall.len / 2, m = Math.round(TW.wall.len / 0.75);       // it rises: one row of its element's shape across the way
        for (let j = 0; j <= m; j++) { const s = -hl + j * TW.wall.len / m, h = sh[1] * (0.8 + ((j * 7) % 5) * 0.1); J.spike(W.x + px * s, W.z + pz * s, sh[0], h, j % 3 ? col(W.el) : body(W.el), W.t, j * 0.012); }
        J.debris(W.x, this.gy(W.x, W.z) + 0.1, W.z, 6, 0x8f8372, 3, 0.2); continue; }
      W.vt = (W.vt || 0) - dt; if (W.vt > 0) continue; W.vt = 0.08; const s = (Math.random() - 0.5) * TW.wall.len, x = W.x - W.nz * s, z = W.z + W.nx * s, sh = WALL[W.el] || WALL.earth, y = this.gy(x, z) + sh[1] * 0.9, v = sh[2];       // its top lives: fire licks up, wind runs outward, lightning cracks
      fx.sparkEl(x, y, z, W.nx * v[0], v[1], W.nz * v[0], ROW[W.el] || 0, 0.2, 0.4); }
    this.traps = S.traps;
  }
  // a twist went off ('fxtwist': x, z, c, name): a trap set (c 0) or sprung (c 1), a taunt, a decoy, a shield, a revive, a shot absorbed or reflected (the wall is drawn in _ground)
  onTwist(g, x, z, c, name) {
    const J = this.juice, fx = this.fx, y = this.gy(x, z), S = g.fx3; let ok = true;
    if (name === 'trap') { let el = 'earth'; if (S) for (const T of S.traps) if (Math.abs(T.x - x) < 0.1 && Math.abs(T.z - z) < 0.1 && T.B) { el = T.B.chain[0].el; break; }
      if (!c) J.ring(x, y + 0.06, z, TW.trap.near, el, body(el), 0.3);       // set: a quick ring where the rune lies
      else { J.blast(x, y, z, TW.trap.r, el, body(el), 0.3); for (let j = 0; j < 6; j++) { const a = j * 1.0472; J.spike(x + Math.cos(a) * 1.2, z + Math.sin(a) * 1.2, 0.3, 1.3, j % 2 ? col(el) : body(el), 0.35, 0); } } }       // sprung: jaws of its element snap up round it
    else if (name === 'taunt') { fx.ring(x, y + 0.1, z, TW.taunt.r, 0xff8fa8, 0.45); for (let j = 0; j < 10; j++) { const a = j * 0.628; fx.spark(x, y + 1.4, z, Math.cos(a) * 8, 1, Math.sin(a) * 8, 0xff8fa8, 0.2, 0.4); } }       // a call to the crowd: a pink ring out over its reach
    else if (name === 'decoy') { J.spike(x, z, 0.5, 1.7, 0xe8e0ff, TW.decoy.t, 0); J.spike(x, z, 0.2, 2.1, 0xffffff, TW.decoy.t, 0.03); fx.ring(x, y + 0.1, z, 1.4, 0xe8e0ff, 0.4); }       // a pale post the crowd runs at
    else if (name === 'shield' && g.p) { fx.ring(g.p.x, (g.p.y || y) + 0.3, g.p.z, 1.6, 0xfff0b0, 0.4); fx.burst(g.p.x, (g.p.y || y) + 1.2, g.p.z, 8, 0xfff0b0, 2, 1.5, 0.18, 0.4, 0); }
    else if (name === 'revive') { J.flash(x, y + 1.4, z, 0xfff3b0, 3, 0.25); fx.burst(x, y + 1, z, 16, 0x9cf0a0, 3, 4, 0.22, 0.6, 4); }
    else if (name === 'absorb') { for (let j = 0; j < 6; j++) { const a = j * 1.0472; fx.spark(x + Math.cos(a) * 1.2, y + 1.2, z + Math.sin(a) * 1.2, -Math.cos(a) * 5, 0, -Math.sin(a) * 5, 0x9fd8ff, 0.2, 0.25); } }       // the shot drawn in and soaked
    else if (name === 'reflect') { J.flash(x, y + 1.2, z, 0xffffff, 1.6, 0.1); fx.burst(x, y + 1.2, z, 6, 0xe8f4ff, 4, 1, 0.16, 0.25, 0); }       // the shot turned back
    else ok = false;
    if (ok) this.tally('twist:' + name);
  }
  // ---- what is on an enemy's body: crowd control (e.cc, src/data/moves.js CC) and the held reactions (Gild, Ghostfire, Blight), from the sim's own state.
  // Ten times a second, sparks only (no new draw calls), at most 60 enemies: stop: stars turning over its head; sleep: pale motes drifting up; flee: drops thrown off it;
  // wander (blind): a slow grey turn at its eyes; turn (confused, it hits its own): violet sparks spinning fast; convert (on your side): green-gold rising from its feet;
  // lure: a pink streak to where it is drawn. Gild: gold glints on a statue; Ghostfire: violet fire on it; Blight: dark green and violet bubbles.
  _body(g, S, dt) {
    this.bT = (this.bT || 0) + dt; if (this.bT < 0.1) return; this.bT = 0; const e = g.en, fx = this.fx, cc = e.cc, DK = 1 << ELS.indexOf('dark'); let n = 0;
    for (let i = 0; i < e.max && n < 60; i++) { if (!e.alive[i]) continue; const k = cc ? cc[i] : 0, gi = S.gild && S.gild[i] > 0, gh = S.ghost && S.ghost[i] && (S.el[i] & DK), bl = S.blight && S.blight[i] && (S.el[i] & DK); if (!k && !gi && !gh && !bl) continue; n++;
      const x = e.x[i], z = e.z[i], y = (e.y ? e.y[i] : this.gy(x, z)), top = y + 2.1, ph = g.t * 6 + i;
      if (k === CC.stop) for (let j = 0; j < 3; j++) { const a = ph + j * 2.094; fx.spark(x + Math.cos(a) * 0.55, top, z + Math.sin(a) * 0.55, -Math.sin(a) * 3, 0, Math.cos(a) * 3, j ? 0xffe066 : 0xffffff, 0.2, 0.14); }
      else if (k === CC.sleep) { if (((g.t * 2.5 + i * 0.37) % 1) < 0.3) fx.spark(x + 0.3, top, z, 0.5, 1.1, 0.2, 0xbfd8ff, 0.26, 0.8); }
      else if (k === CC.flee) for (let j = 0; j < 2; j++) { const a = Math.random() * 6.2832; fx.spark(x, top - 0.2, z, Math.cos(a) * 2.5, 2.5, Math.sin(a) * 2.5, 0xe8f4ff, 0.15, 0.3); }
      else if (k === CC.wander) { const a = g.t * 2 + i; fx.spark(x + Math.cos(a) * 0.5, top - 0.4, z + Math.sin(a) * 0.5, 0, 0.2, 0, 0x9a9aa8, 0.28, 0.25); }
      else if (k === CC.turn) for (let j = 0; j < 2; j++) { const a = ph * 2 + j * 3.1416; fx.spark(x + Math.cos(a) * 0.6, top - 0.2, z + Math.sin(a) * 0.6, 0, 0.3, 0, j ? 0xff6ad5 : 0xb070ff, 0.22, 0.14); }
      else if (k === CC.convert) for (let j = 0; j < 2; j++) { const a = Math.random() * 6.2832; fx.spark(x + Math.cos(a) * 0.6, y + 0.2, z + Math.sin(a) * 0.6, 0, 2.2, 0, j ? 0x7cf0c0 : 0xffd56a, 0.2, 0.45); }
      else if (k === CC.lure && e.ccX) { const dx = e.ccX[i] - x, dz = e.ccZ[i] - z, l = Math.hypot(dx, dz) || 1; fx.spark(x, top - 0.3, z, dx / l * 6, 0.3, dz / l * 6, 0xff8fa8, 0.2, 0.25); }
      if (gi) for (let j = 0; j < 2; j++) fx.spark(x + (Math.random() - 0.5) * 1.1, y + 0.4 + Math.random() * 1.6, z + (Math.random() - 0.5) * 1.1, 0, 0.3, 0, j ? 0xffd23f : 0xfff6c8, 0.24, 0.2);
      if (gh) for (let j = 0; j < 2; j++) fx.spark(x + (Math.random() - 0.5) * 0.8, y + 0.6 + Math.random() * 0.8, z + (Math.random() - 0.5) * 0.8, 0, 2.6, 0, j ? 0xb070ff : 0xff8a40, 0.24, 0.4);
      if (bl) fx.spark(x + (Math.random() - 0.5) * 0.9, y + 0.3, z + (Math.random() - 0.5) * 0.9, 0, 1.2, 0, Math.random() < 0.5 ? 0x4a8a2a : 0x7a3aa8, 0.26, 0.6);
      this.tally(k ? 'cc:' + k : gi ? 'held:gild' : gh ? 'held:ghost' : 'held:blight'); }
  }
  // ---- the second beats (ATK-24, the sim's 'reaction2': x, z, name): Permafrost lays icy ground (the frost stands in _rxZone), Thunderhead strikes one enemy from its cloud,
  // Magnetise runs one arc through the clump where the pull was, Sinkhole crushes as the pit closes. Each in its two elements' shapes (ELEM-11).
  onBeat2(g, x, z, name) {
    const J = this.juice, fx = this.fx, y = this.gy(x, z);
    if (name === 'Permafrost') { J.ring(x, y + 0.06, z, 2.8, 'ice', body('ice'), 0.45); for (let j = 0; j < 6; j++) { const a = j * 1.0472 + 0.3; J.spike(x + Math.cos(a) * 1.6, z + Math.sin(a) * 1.6, 0.35, 0.5, j % 2 ? col('ice') : col('earth'), 0.6, j * 0.02); } }       // frost spreads over the stones
    else if (name === 'Thunderhead') { J.burst(x, y + 6, z, 'wind', 8, 0.8); J.flash(x, y + 1, z, 0xffffff, 2.2, 0.12); J.burst(x, y + 0.8, z, 'lightning', 8, 1); }       // the cloud's strike (the bolt is the sim's)
    else if (name === 'Magnetise') { J.flash(x, y + 1, z, col('lightning'), 2.4, 0.14); J.debris(x, y + 0.2, z, 8, 0x8a6238, 3, 0.22); J.burst(x, y + 0.8, z, 'lightning', 10, 1.1); }       // the clump snaps: stone chips and one crack of light
    else if (name === 'Sinkhole') { J.blast(x, y, z, 2.5, 'earth', body('earth'), 0.35); J.burst(x, y + 0.6, z, 'dark', 18, 1.2); this.fx.shake && this.fx.shake(0.08); }       // the pit shuts on what is in it
    else return;
    this.tally('beat2:' + name);
  }
  // ---- the 12 new reactions' own looks (ATK-22; the sim: rx12 in src/sim/fusion.js). Each is made only of its two elements' shapes and colours (ELEM-11),
  // and keeps the shared word and spray (main.js). Aurora, Shroud and Sinkhole also stand as zones while they last (_zones).
  _rx12(g, x, z, name) {
    const J = this.juice, fx = this.fx, y = this.gy(x, z), X = RX12[name] || {}, L = body('light'), D = body('dark'), P = g.p || { x: x - 1, z };
    const face = Math.atan2(x - P.x, z - P.z), ring = (r, el, n, w, h, life, c2) => { for (let j = 0; j < n; j++) { const a = j / n * 6.2832; J.spike(x + Math.cos(a) * r, z + Math.sin(a) * r, w, h * (0.8 + (j % 3) * 0.15), j % 2 ? body(el) : c2, life, j * 0.012); } };
    switch (name) {
      case 'Solar Flare': J.flash(x, y + 1.2, z, 0xffffff, 6, 0.22); ring((X.r || 3.5) * 0.55, 'light', 8, 0.16, 6, 0.3, 0xffffff); J.burst(x, y + 0.4, z, 'fire', 14, 1.2); J.ring(x, y + 0.08, z, X.r || 3.5, 'light', L, 0.35); break;       // a white-hot flash: rays of light out of fire tongues
      case 'Refract': for (let s = 0; s < (X.rays || 3); s++) { const a = face + s * 6.2832 / (X.rays || 3), ex = x + Math.sin(a) * (X.len || 8), ez = z + Math.cos(a) * (X.len || 8); J.beam(x, y + 0.9, z, ex, y + 0.9, ez, 'light', 0xffffff, 0.2); J.burst(ex, y + 0.9, ez, 'ice', 5, 0.7); }       // light split three ways out of an ice facet
        ring(0.6, 'ice', 4, 0.4, 1.6, 0.5, 0xffffff); break;
      case 'Judgement': J.spike(x, z, 0.6, 16, 0xffffff, 0.3); J.spike(x, z, 1.1, 16, L, 0.22, 0.02); J.flash(x, y + 4, z, 0xfff3b0, 5, 0.18); J.ring(x, y + 0.08, z, 2, 'light', L, 0.35); J.burst(x, y + 0.8, z, 'lightning', 10, 1); break;       // a pillar from the sky, crackling
      case 'Purge': for (let j = 0; j < 14; j++) { const a = Math.random() * 6.2832, r = Math.random() * (X.r || 3.2); fx.sparkEl(x + Math.cos(a) * r, y + 0.3, z + Math.sin(a) * r, 0, 4 + Math.random() * 3, 0, j % 3 ? ROW.poison : ROW.light, 0.26, 0.55); }       // the Venom boils up out of them into white light
        J.spike(x, z, 0.2, 5, 0xffffff, 0.3); J.wave(x, y, z, X.r || 3.2, 'light', L, 0.35); break;
      case 'Aurora': J.ring(x, y + 0.08, z, X.r || 3, 'light', L, 0.4); J.burst(x, y + 1.5, z, 'wind', 10, 1); break;       // (the curtain itself: _zones)
      case 'Gild': J.flash(x, y + 1.2, z, 0xffd23f, 2.4, 0.2); fx.burst(x, y + 1, z, 12, 0xffd23f, 3, 3, 0.22, 0.5, 8); fx.ring(x, y + 0.1, z, 1.4, 0xffd23f, 0.6); J.spike(x, z, 1.0, 0.45, 0xd8a830, X.t || 1.5); break;       // turned to a gold statue on a gold plinth
      case 'Ghostfire': J.flash(x, y + 1.2, z, 0xb070ff, 2.2, 0.18); for (let j = 0; j < 14; j++) { const a = Math.random() * 6.2832; fx.spark(x + Math.cos(a) * 0.6, y + 0.4, z + Math.sin(a) * 0.6, Math.cos(a) * 0.6, 4 + Math.random() * 3, Math.sin(a) * 0.6, j % 2 ? 0xb070ff : 0xff8a40, 0.3, 0.55); } break;       // violet fire
      case 'Gravefrost': ring(X.r || 3.2, 'ice', 8, 0.45, 1.8, 0.6, 0xffffff); J.burst(x, y + 0.8, z, 'dark', 16, 1.2); break;       // ice shards out, dark motes falling in
      case 'Black Arc': J.flash(x, y + 1, z, 0x8a4cff, 2.2, 0.14); J.burst(x, y + 0.9, z, 'dark', 10, 1); J.burst(x, y + 0.9, z, 'lightning', 6, 0.8); break;       // (the arcs are the sim's bolts)
      case 'Blight': J.burst(x, y + 0.4, z, 'poison', 12, 1); J.burst(x, y + 0.8, z, 'dark', 8, 0.8); break;       // bubbles, then the curse drawing them in
      case 'Shroud': J.burst(x, y + 0.8, z, 'dark', 14, 1.1); J.burst(x, y + 0.6, z, 'wind', 8, 0.8); break;       // (the cloud itself: _zones)
      case 'Sinkhole': J.debris(x, y + 0.1, z, 10, 0x6a5030, 4, 0.3); J.burst(x, y + 0.4, z, 'dark', 16, 1); J.ring(x, y + 0.06, z, X.r || 2.5, 'earth', body('earth'), 0.4); break;       // (the pit itself: _zones)
      default: return false;
    }
    this.tally('rx:' + name); return true;
  }
  tally(k) { this.drawn[k] = (this.drawn[k] | 0) + 1; }
  _tell(g, x, z, r, el, fl, d) { this.tally('tell:' + d); const y = this.gy(x, z); this.juice.ring(x, y + 0.06, z, r, el, body(el), fl + 0.05); this.later.push({ t: g.t + fl, kind: d === 'burrow' ? 'erupt' : 'none', x, z, r, el }); }
  _erupt(x, z, r, el) { this.tally('erupt'); const J = this.juice, n = 6; for (let j = 0; j < n; j++) { const a = j / n * 6.2832 + Math.random() * 0.5, rr = r * (0.3 + Math.random() * 0.5); J.spike(x + Math.cos(a) * rr, z + Math.sin(a) * rr, 0.45, 1.6 + Math.random() * 1.6, j % 2 ? col(el) : body(el), 0.55, j * 0.015); }
    this.fx.burstEl(x, this.gy(x, z) + 0.3, z, 16, ROW[el] || 0, 2.5, 9, 0.24, 0.6, 12); }       // the eruption: rock (or ice, or light) thrown up through the ring

  // a reaction went off ('reaction': x, z, name)
  onReaction(g, x, z, name) {
    if (RX12[name] && this._rx12(g, x, z, name)) return;       // the 12 new ones have their own looks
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
      else if (w.kind === 'land') this._land(g, w);
      else if (w.kind === 'twin' && w.m && g.field.monsters.includes(w.m)) { const m = w.m; this.tally('mut:twin-shot'); this.fx.ring(m.x, m.y - 0.6, m.z, 1.3, col(w.el), 0.25); this.fx.ring(m.x, m.y - 0.6, m.z, 0.8, 0xffffff, 0.2); } }       // Twin-Core's second shot: a double ring on the summon as it goes
    for (const ev of S.q) { if (this.seen.has(ev)) continue; this.seen.add(ev);
      if (ev.kind === 'layer') this.later.push({ t: ev.t, kind: 'layer', ev });
      else if (ev.kind === 'burst' && ev.B && ev.B.chain[ev.k] && LANDS[ev.B.chain[ev.k].d]) { const L = ev.B.chain[ev.k]; this.later.push({ t: ev.t, kind: 'land', d: L.d, x: ev.x, z: ev.z, r: ev.r, el: L.el, k: ev.k }); }
      else if (ev.kind === 'burst' && ev.B && ev.B.chain[ev.k] && !this._near(ev)) { const L = ev.B.chain[ev.k]; this._tell(g, ev.x, ev.z, ev.r, L.el, Math.max(0.05, ev.t - g.t), L.d === 'burrow' ? 'burrow' : 'lob'); }
      else if (ev.kind === 'stopper' && ev.el === 'wind') this.later.push({ t: ev.t, kind: 'cyclone', T: 1.2, x: g.p.x, z: g.p.z });
      else if (ev.kind === 'again' && ev.B && ev.B.twin && ev.sc === FD.twin.scale) this.later.push({ t: ev.t, kind: 'twin', m: ev.m, el: ev.B.chain[0].el }); }
    if (this.later.length > 300) this.later.splice(0, this.later.length - 300);
    this._ground(g, S, dt); this._body(g, S, dt); this._status(g, S); this._orbit(g, dt); this._mutation(g, dt); this.zones = S.zones; this.totems = S.totems;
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
  // Aurora: a curtain of light drifting away, green and white columns rising along a line across its way; Shroud: a dark cloud, wisps drawn inward and turning;
  // Sinkhole: a hole with a lit rim, earth crumbling in. Returns false for a zone that keeps the plain disc.
  _rxZone(own, zn) { const fx = this.fx, y = this.gy(zn.x, zn.z), f = Math.min(1, zn.t), r = zn.r;
    if (zn.rx === 'Aurora') { const l = Math.hypot(zn.vx || 0, zn.vz || 0) || 1, px = -(zn.vz || 1) / l, pz = (zn.vx || 0) / l; own.area(zn.x, y + 0.08, zn.z, r, col('light'), true, 0, 1, 0, f * 0.5);
      for (let j = 0; j < 2; j++) { const s = (Math.random() * 2 - 1) * r, x = zn.x + px * s, z = zn.z + pz * s; fx.spark(x, y + 0.3 + Math.random() * 2.5, z, 0, 2.6, 0, j ? 0x9fffd8 : 0xfffbe8, 0.26, 0.6); } }
    else if (zn.rx === 'Shroud') { own.area(zn.x, y + 0.08, zn.z, r, 0x5a2aa0, true, 0, 1, 0, f * 0.7);
      for (let j = 0; j < 2; j++) { const a = Math.random() * 6.2832; fx.sparkEl(zn.x + Math.cos(a) * r, y + 0.5 + Math.random() * 1.5, zn.z + Math.sin(a) * r, -Math.cos(a) * r * 1.6 - Math.sin(a) * 2, 0, -Math.sin(a) * r * 1.6 + Math.cos(a) * 2, ROW.dark, 0.3, 0.5); } }
    else if (zn.rx === 'Permafrost') { own.area(zn.x, y + 0.08, zn.z, r, col('ice'), true, 0, 1, 0, f * 0.55); if (Math.random() < 0.4) { const a = Math.random() * 6.2832, d = Math.random() * r; fx.spark(zn.x + Math.cos(a) * d, y + 0.15, zn.z + Math.sin(a) * d, 0, 0.4, 0, 0xf2fdff, 0.2, 0.5); } }       // the icy ground: a pale sheet with glints while it lasts
    else if (zn.rx === 'Sinkhole') { own.area(zn.x, y + 0.08, zn.z, r, 0x2a1440, true, 0, 1, 0, f); own.area(zn.x, y + 0.1, zn.z, r, col('earth'), false, 0, 1, 0, f);
      if (Math.random() < 0.6) { const a = Math.random() * 6.2832; fx.spark(zn.x + Math.cos(a) * r, y + 0.3, zn.z + Math.sin(a) * r, -Math.cos(a) * 2.5, -0.5, -Math.sin(a) * 2.5, Math.random() < 0.5 ? 0x8a6238 : 0xb070ff, 0.24, 0.45); } }
    else return false;
    this.tally('rxzone:' + zn.rx); return true; }
  // the ground zones while they hurt: a lit disc in the element's colour, fading over its last second
  _zones(own) { for (const T of this.totems || []) { if (!(T.t > 0)) continue; this.tally('totem:foot'); const y = this.gy(T.x, T.z) + 0.08; own.area(T.x, y, T.z, T.k ? 0.8 : 1.3, col(T.el), true, 0, 1, 0, Math.min(1, T.t) * 0.8); }       // a live totem: a lit patch at its foot for as long as it stands
    for (const T of this.traps || []) { if (!(T.t > 0) || !T.B) continue; this.tally('trap'); const el = T.B.chain[0].el, pu = 0.55 + 0.25 * Math.sin(T.t * 6); own.area(T.x, this.gy(T.x, T.z) + 0.08, T.z, TW.trap.near, col(el), false, 0, 1, 0, pu); own.area(T.x, this.gy(T.x, T.z) + 0.08, T.z, TW.trap.near * 0.45, col(el), true, 0, 1, 0, pu * 0.6); }       // a set trap: a rune on the ground, breathing
    for (const zn of this.zones || []) { if (!(zn.t > 0)) continue; if (zn.rx && this._rxZone(own, zn)) continue; this.tally('zone'); own.area(zn.x, this.gy(zn.x, zn.z) + 0.08, zn.z, zn.r, col(zn.el), true, 0, 1, 0, Math.min(1, zn.t)); if (Math.random() < 0.3) this.fx.sparkEl(zn.x + (Math.random() - 0.5) * zn.r, this.gy(zn.x, zn.z) + 0.3, zn.z + (Math.random() - 0.5) * zn.r, 0, 2 + Math.random() * 2, 0, ROW[zn.el] || 0, 0.2, 0.6); } }
}
