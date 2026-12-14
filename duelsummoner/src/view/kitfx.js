// The duelists' kits on screen (view only): what the sim's 'kit' events (src/sim/kits.js: x, z, n, name) and the kits' passives look like.
// Each kit draws in its duelist's own element and lore, from the shared pieces (fx sparks, rings, words, cards; juice spikes, flashes, zaps), never over the rider
// (Hero lane: at the rider only rings on the ground and low sparks that go out along it; no flash or burst at the rider). It reads the sim, never writes it.
//   Pell    Wild Card    heads: gold cards fan out of the deck, "Heads" (x n)
//   Nemesh  Tablet       the fifth trick: five gold stones rise round the landing in a five-sided ring, "Fifth Face"
//           Riddle       the named enemy: a gold sun disc turns over its head and a ring pulses at its feet on the beat; when it falls, gold sand streams
//                        into the summon that killed it, which carries a turning disc until its doubled attack is spent
//   Thrum   Keeps Time   on beats one and three a blue tick ring under each summon; every fourth bar a white pillar of lightning on the biggest enemy (the chain is the sim's)
//           Metronome    a landing on the beat: a blue ring and "On the beat"
//   Corvin  Grave Marker an air kill frees a pale soul that flies to the rider and feeds Flow
//           Last Rites   a summon that leaves fights on as a shade: its own body in see-through violet (src/view/actors.js), rising and fading in dark motes
//   Vesh    Hollow Hand  the 1 LP save: a bone-white ring and a dark breath inward. Empty Hand (below half LP): dark motes trail off the card
//   Brann   Anvil Slab   a landing slam rings like an anvil: forge sparks and four stones (the Stagger stars are the shared crowd-control look)
//   Juno    Tailwind     riding fast: wind streaks peel off the card
//   Straw   Barn Door    a banked combo throws a puff of straw
//   Wend, Senna          for 3 s after their trigger, each summon sheds a few motes (Wend pale veil, Senna gold ribbon): the quicker attacks
import { heightAt } from '../sim/terrain.js';
import { BEAT } from '../sim/beat.js';
import { onTheBeat, veshLow, kitHaste, kitTop, kitShades } from '../sim/kits.js';
import { RIDE } from '../sim/ride.js';

const GOLD = 0xe0b765, SUN = 0xffd56a, PALE = 0xfff0b8, BLUE = 0x7fb8ff, WHITE = 0xf4f9ff, SOUL = 0xd8e4f4, VIOLET = 0xb26bff, DUSK = 0x46445a, WIND = 0xd9fff0, STRAW = 0xe8c890;
const who = g => (g.field && g.field.duelist) || '';
const gy = (x, z) => Math.min(heightAt(x, z), 60);
const ahead = g => { const cy = g.camYaw || 0; return [-Math.sin(cy), -Math.cos(cy)]; };       // the camera's forward on the ground (as src/sim/monsters.js places summons): pieces round the rider go ahead of him, never at the lens

export class KitFx {
  constructor(fx, juice) { this.fx = fx; this.juice = juice; this.souls = []; this.t = 0; this.beat = -1; this.drawn = {}; }
  reset() { this.souls.length = 0; this.beat = -1; this.drawn = {}; }
  tally(k) { this.drawn[k] = (this.drawn[k] || 0) + 1; }       // test hook: what was drawn this run
  // the sim's 'kit' event
  event(g, x, z, n, name) {
    const fx = this.fx, J = this.juice, p = g.p, y = gy(x, z), [fx0, fz0] = ahead(g);
    switch (name) {
      case 'wildcard': { const py = p ? p.y : y; fx.cardRing(x + fx0 * 1.6, py - 0.6, z + fz0 * 1.6, Math.min(8, 3 + 2 * (n | 0)), 2.2); fx.word(x, py + 2.8, z, n > 1 ? 'Heads x' + n : 'Heads', '#ffe08a'); break; }
      case 'tablet': { const py = p ? Math.min(p.y, y + 1) : y; const cx = x + fx0 * 3.2, cz = z + fz0 * 3.2; for (let k = 0; k < 5; k++) { const a = k / 5 * 6.2832 - 1.5708; J.spike(cx + Math.cos(a) * 1.7, cz + Math.sin(a) * 1.7, 0.3, 0.8, k % 2 ? GOLD : SUN, 0.7, k * 0.05); }
        fx.ring(x, py + 0.08, z, 3, SUN, 0.5); fx.burst(x, py + 0.2, z, 14, 0xe8c890, 3, 1.2, 0.2, 0.5, 8); fx.word(x, (p ? p.y : y) + 2.8, z, 'Fifth Face', '#ffe08a'); break; }
      case 'riddle': fx.ring(x, y + 0.1, z, 2.2, SUN, 0.6); fx.ring(x, y + 3, z, 0.9, PALE, 0.5); for (let k = 0; k < 10; k++) { const b = k / 10 * 6.2832; fx.spark(x + Math.cos(b) * 0.9, y + 3, z + Math.sin(b) * 0.9, Math.cos(b) * 1.5, 0.4, Math.sin(b) * 1.5, k % 2 ? SUN : PALE, 0.26, 0.5); } fx.word(x, y + 3.6, z, 'Named', '#ffe08a'); break;
      case 'riddled': { const m = g.field && g.field.monsters.find(q => q && q.riddle); fx.burst(x, y + 1, z, 16, SUN, 4, 1.5, 0.22, 0.5, 8);
        if (m) for (let k = 0; k < 30; k++) { const d = 0.3 + k * 0.012, s = (k % 3) * 0.35; fx.spark(x + (Math.random() - 0.5) * 0.6, y + 1 + s, z + (Math.random() - 0.5) * 0.6, (m.x - x) / d, (m.y - y - 1 - s) / d, (m.z - z) / d, k % 2 ? SUN : 0xe8c890, 0.34, d); }
        break; }
      case 'bolt': J.zap(x + 1.5, y + 13, z - 1, x, y + 1, z, WHITE); J.zap(x - 1, y + 13, z + 1.5, x, y + 1, z, BLUE); J.spike(x, z, 0.35, 20, WHITE, 0.4); J.spike(x, z, 1.0, 20, BLUE, 0.32, 0.03); J.flash(x, y + 3, z, 0xbfdcff, 4.5, 0.16); J.ring(x, y + 0.08, z, 2.6, 'lightning', BLUE, 0.4); J.burst(x, y + 0.8, z, 'lightning', 12, 1.2); fx.shake(0.08); break;
      case 'soul': { this.souls.push({ x, y: y + 1.2, z, vy: 6, t: 0 }); fx.burst(x, y + 1, z, 6, SOUL, 2, 1.5, 0.2, 0.4, 4); if (this.souls.length > 24) this.souls.shift(); break; }
      case 'shade': if (n) { for (let k = 0; k < 14; k++) { const a = k / 14 * 6.2832; fx.spark(x + Math.cos(a) * 0.8, y + 0.4, z + Math.sin(a) * 0.8, Math.cos(a) * 0.6, 3 + (k % 3), Math.sin(a) * 0.6, k % 2 ? VIOLET : SOUL, 0.24, 0.6); } }
        else { const sy = p ? p.y + 2.6 : y + 2; for (let k = 0; k < 16; k++) fx.spark(x + (Math.random() - 0.5) * 1.4, sy + (Math.random() - 0.5) * 1.4, z + (Math.random() - 0.5) * 1.4, (Math.random() - 0.5) * 0.8, 1.5 + Math.random() * 1.5, (Math.random() - 0.5) * 0.8, k % 3 ? DUSK : VIOLET, 0.26, 0.8); }
        break;
      case 'save': { const py = p ? p.y : y; fx.ring(x, py + 0.1, z, 4.2, 0xe8e0d0, 0.6); fx.ring(x, py + 0.12, z, 2.4, VIOLET, 0.5);
        for (let k = 0; k < 20; k++) { const a = k / 20 * 6.2832, r = 3.6; fx.spark(x + Math.cos(a) * r, py + 0.3, z + Math.sin(a) * r, -Math.cos(a) * r / 0.45, 0.3, -Math.sin(a) * r / 0.45, k % 2 ? DUSK : SOUL, 0.26, 0.45); }
        fx.shake(0.25); break; }
      default: return;
    }
    this.tally(name);
  }
  // a landing slam (main.js 'slam': x, z, radius): Brann's anvil
  slam(g, x, z, r) { if (who(g) !== 'brann') return; const J = this.juice, fx = this.fx, y = gy(x, z), R = Math.min(r || 4, 6) * 0.7, [fx0, fz0] = ahead(g), f = Math.atan2(fz0, fx0);
    for (let k = 0; k < 4; k++) { const a = f + (k - 1.5) * 0.6;       /* the stones knock up in the arc ahead of the rider, never between him and the camera */ J.spike(x + Math.cos(a) * R, z + Math.sin(a) * R, 0.32, 0.55, k % 2 ? 0xc08a3e : 0x7a5428, 0.45, k * 0.03); }
    for (let k = 0; k < 16; k++) { const a = Math.random() * 6.2832, s = 4 + Math.random() * 4; fx.spark(x, y + 0.25, z, Math.cos(a) * s, 1 + Math.random() * 1.4, Math.sin(a) * s, k % 3 ? 0xff8a1f : 0xffc24a, 0.16, 0.35); }
    this.tally('anvil'); }
  // a combo banked (main.js 'banked'): Thrum's on-beat landing, Straw's straw
  banked(g) { const p = g.p, d = who(g); if (!p) return; const fx = this.fx;
    if (d === 'thrum' && onTheBeat(g)) { fx.ring(p.x, p.y + 0.08, p.z, 2.6, BLUE, 0.45); fx.ring(p.x, p.y + 0.1, p.z, 1.4, WHITE, 0.3); fx.word(p.x, p.y + 2.8, p.z, 'On the beat', '#bfdcff'); this.tally('onbeat'); }
    else if (d === 'straw') { fx.burst(p.x, p.y + 0.2, p.z, 12, STRAW, 2.8, 1.2, 0.22, 0.55, 8); this.tally('straw'); } }
  // once a frame in play: the passives that have no event
  frame(g, dt) {
    const d = who(g), p = g.p, fx = this.fx; if (!d || !p) return; this.t += dt;
    const tick = n => { const k = Math.floor(this.t * n); if (k === this['_' + n]) return false; this['_' + n] = k; return true; };
    // souls home in on the rider (Corvin)
    for (let i = this.souls.length - 1; i >= 0; i--) { const s = this.souls[i]; s.t += dt; const tx = p.x, ty = p.y + 0.8, tz = p.z, dx = tx - s.x, dy = ty - s.y, dz = tz - s.z, L = Math.hypot(dx, dy, dz) || 1, sp = 10 + s.t * 40;
      if (L < 1 || s.t > 1.6) { fx.ring(p.x, p.y + 0.1, p.z, 1.8, SOUL, 0.35); this.souls.splice(i, 1); continue; }
      s.vy *= Math.max(0, 1 - dt * 4); s.x += dx / L * sp * dt; s.y += (dy / L * sp + s.vy) * dt; s.z += dz / L * sp * dt; fx.spark(s.x, s.y, s.z, 0, 0.2, 0, SOUL, 0.34, 0.12); fx.spark(s.x, s.y, s.z, -dx / L, -dy / L, -dz / L, VIOLET, 0.2, 0.3); }
    if (d === 'corvin' && tick(10)) for (const s of kitShades(g)) { const m = s.m; for (let j = 0; j < 2; j++) fx.spark(m.x + (Math.random() - 0.5) * 1.2, m.y - 0.6 + Math.random() * 1.2, m.z + (Math.random() - 0.5) * 1.2, 0, 1 + Math.random(), 0, j ? DUSK : VIOLET, 0.24, 0.6); }       // a shade smokes as it fights
    if (d === 'nemesh') { const S = g.kitS, e = g.en, i = S ? S.riddle : -1;
      if (i >= 0 && e.alive[i] && tick(10)) { const x = e.x[i], z = e.z[i], y = (e.y ? e.y[i] : gy(x, z)) + 3, a = g.t * 2.4; for (let j = 0; j < 5; j++) { const b = a + j * 1.2566; fx.spark(x + Math.cos(b) * 0.9, y, z + Math.sin(b) * 0.9, -Math.sin(b) * 2, 0, Math.cos(b) * 2, j ? SUN : PALE, 0.22, 0.16); } }
      if (i >= 0 && e.alive[i] && this.beatTick(g)) fx.ring(e.x[i], gy(e.x[i], e.z[i]) + 0.1, e.z[i], 1.8, SUN, 0.4);
      if (g.field && tick(12)) for (const m of g.field.monsters) if (m && m.riddle) { const a = g.t * 3; for (let j = 0; j < 5; j++) { const b = a + j * 1.2566; fx.spark(m.x + Math.cos(b) * 1.1, m.y + 0.2, m.z + Math.sin(b) * 1.1, -Math.sin(b) * 2, 0.2, Math.cos(b) * 2, j ? SUN : PALE, 0.3, 0.2); } } }
    else if (d === 'thrum') { const B = this.beatTick(g); if (B >= 0 && (B === 0 || B === 2) && g.field) for (const m of g.field.monsters) if (m) { fx.ring(m.x, m.y - 0.5, m.z, 1.3, BLUE, 0.3); fx.spark(m.x, m.y - 0.4, m.z, 0, 1.4, 0, WHITE, 0.24, 0.25); } }
    else if (d === 'vesh') { if (veshLow(g) && p.ride && p.ride.on && tick(14)) fx.spark(p.x + (Math.random() - 0.5) * 0.8, p.y + 0.2, p.z + (Math.random() - 0.5) * 0.8, 0, 0.6, 0, Math.random() < 0.6 ? DUSK : SOUL, 0.32, 0.6); }
    else if (d === 'juno') { const r = p.ride; if (r && r.on && tick(20)) { const top = RIDE.top * kitTop(g); if (r.speed >= top * 0.7) { const hx = Math.sin(r.heading), hz = Math.cos(r.heading), sx = (Math.random() - 0.5) * 1.6;
      fx.spark(p.x - hx * 0.8 + hz * sx, p.y + 0.3 + Math.random() * 0.9, p.z - hz * 0.8 - hx * sx, -hx * 9, 0, -hz * 9, WIND, 0.16, 0.25); } } }
    else if ((d === 'wend' || d === 'senna') && kitHaste(g) > 0 && g.field && tick(8)) for (const m of g.field.monsters) if (m) for (let j = 0; j < 2; j++) fx.spark(m.x + (Math.random() - 0.5) * 1, m.y - 0.3 + Math.random() * 0.6, m.z + (Math.random() - 0.5) * 1, 0, 1.2, 0, d === 'wend' ? PALE : SUN, 0.3, 0.5);
  }
  // the beat in the bar (0..3) when a new beat starts this frame, else -1 (the sim's own beat clock, src/sim/beat.js, read only: none when the run has no beat)
  beatTick(g) { const B = g.beat; if (!B) return -1; const b = Math.floor(B.pos / BEAT.sub); if (b === this.beat) return -1; const was = this.beat; this.beat = b; return was < 0 ? -1 : ((b % 4) + 4) % 4; }
}
