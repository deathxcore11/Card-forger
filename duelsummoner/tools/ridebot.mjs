// The riding layer for the Map 2 balance runner (round 3, 12 Dec). SIM-ONLY: a test tool, it changes no game number and no game file.
// tools/goodbot.mjs rides the card but hops off every rail after 0.8 s and never rides a shrine, so the riding items and Sleeves (Rail Echo, Rail Ward,
// Full Moon Seal, Flow, Balance, Steady) never did anything in its runs. addRiding(bot) puts a rider on top of it that:
//   - when nothing is hunting it (no boss or elite up, no portal open, no offer), rides to the nearest rail it can take (within 45 m) and presses GRIND
//     beside it, or ollies onto it when the top is high; a rail it cannot take in 8 s is left alone for 30 s;
//   - stays on: it steers against the lean until the rail runs out (a rail in pieces is one rail), and hops only for a red tell or a finished shrine;
//   - is not perfect: about every 4 s of grinding it looks away (avg), for 0.3 to 0.7 s, more often in a crowd, so long grinds can tip into a bail
//     (that is what Balance and Steady are about, and what a real rider does);
//   - rides the shrines that are ridden: a Ring Shrine's ring rail (two laps, then off) and a Bowl Shrine's three laps inside its stones, within 120 m.
//     (Round 3: shrines stream in a few hundred metres off, so it met almost none; with the reach at 400 m it tried a Bowl Shrine 10 times and never
//     finished the three laps in 20 s, and bailed far more. Shrine riding is not good enough yet to read Full Moon Seal.)
// Everything it decides uses its own generator, so the sim's streams are never touched. stats() reads what it did.
import { railsNear } from '../src/sim/rails.js';
import { shrineCourse } from '../src/gen/world/world.js';
import { heightAt } from '../src/sim/terrain.js';

const lcg = seed => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };
export const RIDE_SKILL = {
  avg:    { lapse: 0.25, lapseCrowd: 0.6, look: [0.3, 0.7], gain: 4, damp: 0.5, reach: 160, perM: 2.5 },
  strong: { lapse: 0.08, lapseCrowd: 0.2, look: [0.2, 0.4], gain: 5, damp: 0.6, reach: 220, perM: 3 }
};
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

function busy(g) {       // something more important than riding: a boss or an elite up, the portal open, an offer, the sky arena
  if (g.offer || g.circle || g.sky) return true;
  for (const s of g.sp) if (s.alive && !s.dead && !s.asleep) return true;
  return false;
}
// the nearest point of a rail segment to (x, z), kept off its very ends
function onSeg(s, x, z) { const dx = s[3] - s[0], dz = s[5] - s[2], L2 = dx * dx + dz * dz || 1; const t = clamp(((x - s[0]) * dx + (z - s[2]) * dz) / L2, 0.12, 0.88); return { x: s[0] + dx * t, z: s[2] + dz * t, y: s[1] + (s[4] - s[1]) * t, t }; }
const segLen = s => Math.hypot(s[3] - s[0], s[5] - s[2]);
// how long the line is that this piece belongs to (pieces that meet end to end, of the same kind, as the grind carries on along them), capped at 300 m; cached per piece
const LINE = new WeakMap();
function lineLen(g, s0) {
  let L = LINE.get(s0); if (L !== undefined) return L;
  const seen = new Set([s0]), stack = [s0], all = []; L = 0;
  while (stack.length && L < 300) { const s = stack.pop(); all.push(s); L += segLen(s);
    for (const [x, z] of [[s[0], s[2]], [s[3], s[5]]]) for (const n of railsNear(g, x, z, 0.5)) { if (seen.has(n) || n[6] !== s[6]) continue; if (Math.hypot(n[0] - x, n[2] - z) < 0.25 || Math.hypot(n[3] - x, n[5] - z) < 0.25) { seen.add(n); stack.push(n); } } }
  for (const s of all) LINE.set(s, L); return L;
}

export function addRiding(bot, { seed = 1, skill = 'avg' } = {}) {
  const sk = RIDE_SKILL[skill] || RIDE_SKILL.avg, rng = lcg(0xA5A5F00D ^ Math.imul(seed | 0, 2246822519));
  const R = bot.rb = { sk, rng, rail: null, railAt: 0, railDist: 0, tried: new Map(), shrine: null, look: 0, lastBal: 0, pressT: 0, wasGrind: false, cur: 0,
    st: { grinds: 0, grindSec: 0, longest: 0, lapses: 0, shrineTries: 0 } };
  const ug0 = bot.urgentFn, rd0 = bot.rider;

  function pickShrine(g) {       // an unfinished Ring or Bowl Shrine within 120 m
    const p = g.p; let best = null, bd = 120 * 120;
    for (const s of (g.world && g.world.shrines) || []) { if (s.done || s.form === 'stand' || R.tried.get(s) > g.t) continue; const C = s.course || (s.course = shrineCourse(s.x, s.z)); if (C.kind !== 'ring' && C.kind !== 'bowl') continue;
      const d = (s.x - p.x) ** 2 + (s.z - p.z) ** 2; if (d < bd) { bd = d; best = s; } }
    return best;
  }
  function pickRail(g) {
    const p = g.p; let best = null, bv = 0;       // the line worth the ride: its length counts sk.perM metres of travel for each metre of rail (a 40 m ledge 100 m off beats a 4 m one beside you)
    for (const s of railsNear(g, p.x, p.z, sk.reach)) {
      if (segLen(s) < 1 || R.tried.get(s) > g.t) continue;
      if (s[6] === 'ring') { const sh = (g.world.shrines || []).find(q => Math.abs(q.x - s[7]) < 1.5 && Math.abs(q.z - s[8]) < 1.5); if (sh && sh.done) continue; }       // a finished shrine's ring: nothing to ride for
      const q = onSeg(s, p.x, p.z), top = q.y - heightAt(q.x, q.z); if (top > 2.6) continue;       // higher than an ollie reaches
      const ln = lineLen(g, s); if (ln < 8) continue; const v = ln * sk.perM - Math.hypot(q.x - p.x, q.z - p.z); if (v > bv) { bv = v; best = s; }
    }
    return best;
  }
  bot.urgentFn = (g, b) => {
    const u = ug0 ? ug0(g, b) : null; if (u) return u;
    const r = g.p.ride; if (!r || !r.on || r.grind || busy(g)) { if (busy(g)) { R.rail = null; R.shrine = null; } return null; }
    const p = g.p;
    if (R.shrine && (R.shrine.done || g.t - R.railAt > 25)) { if (!R.shrine.done) R.tried.set(R.shrine, g.t + 60); R.shrine = null; }
    if (!R.shrine) { const s = pickShrine(g); if (s) { R.shrine = s; R.rail = null; R.railAt = g.t; R.st.shrineTries++; } }
    if (R.shrine) {
      const s = R.shrine, C = s.course;
      if (C.kind === 'bowl') { const a = Math.atan2(p.z - s.z, p.x - s.x) + 0.6; return { x: s.x + Math.cos(a) * 11, z: s.z + Math.sin(a) * 11 }; }       // ride round inside the stones
      let bs = null, bd = 1e18; for (const q of railsNear(g, s.x, s.z, 10)) { if (q[6] !== 'ring' || Math.abs(q[7] - s.x) > 1.5 || Math.abs(q[8] - s.z) > 1.5) continue; const o = onSeg(q, p.x, p.z), d = (o.x - p.x) ** 2 + (o.z - p.z) ** 2; if (d < bd) { bd = d; bs = q; } }
      if (bs) { R.rail = bs; const o = onSeg(bs, p.x, p.z); return { x: o.x, z: o.z }; }
      R.tried.set(s, g.t + 60); R.shrine = null;       // no ring rail found by it: not a shrine this bot can ride
    }
    if (R.rail && g.t - R.railAt > 8 + R.railDist / 10) {       // not on it in 8 s plus the ride there at 10 m/s: leave it for 30 s
      R.tried.set(R.rail, g.t + 30); R.rail = null; }
    if (!R.rail) { R.rail = pickRail(g); R.railAt = g.t; if (R.rail) { const o = onSeg(R.rail, p.x, p.z); R.railDist = Math.hypot(o.x - p.x, o.z - p.z); } }
    if (!R.rail) return null;
    const o = onSeg(R.rail, p.x, p.z); return { x: o.x, z: o.z };
  };

  bot.rider = (g, b, c) => {
    rd0(g, b, c); const p = g.p, r = p.ride; c.grind = false;
    if (!r || !r.on) { R.wasGrind = false; return; }
    if (r.grind) {
      const G = r.grind; if (!R.wasGrind) { R.st.grinds++; R.cur = 0; } R.wasGrind = true; R.cur += 1 / 60; R.st.grindSec += 1 / 60; if (R.cur > R.st.longest) R.st.longest = R.cur;
      R.rail = null; R.railAt = g.t;
      if (R.look > 0) R.look -= 1 / 60;
      else if (rng() < (b.crowd >= 3 ? sk.lapseCrowd : sk.lapse) / 60) { R.look = sk.look[0] + rng() * (sk.look[1] - sk.look[0]); R.st.lapses++; }
      const dBal = (r.bal - R.lastBal) * 60; R.lastBal = r.bal;
      c.f = 0; c.yaw = 0; c.r = R.look > 0 ? 0 : clamp(-(r.bal * sk.gain + dBal * sk.damp), -1, 1);
      const ring = G.s[6] === 'ring' ? (g.world.shrines || []).find(q => Math.abs(q.x - G.s[7]) < 1.5 && Math.abs(q.z - G.s[8]) < 1.5) : null;
      c.jump = !!b.danger || !!(ring && ring.done) || (G.s[6] === 'ring' && !ring && R.cur > 6);       // off for a red tell, or once the shrine has paid (a ring is endless)
      c.flip = false; c.grab = false; c.special = false; c.dash = false;
      return;
    }
    R.wasGrind = false; R.lastBal = 0;
    if (!R.rail || busy(g)) return;
    const o = onSeg(R.rail, p.x, p.z), d = Math.hypot(o.x - p.x, o.z - p.z), up = o.y - p.y;
    if (d < 4 && p.grounded) {
      if (up > 1.0) { c.jump = true; b.popT = 0; }       // a high rail: hold the ollie through the last metres, the release pops and the card snaps on coming down
      else { c.grind = (R.pressT++ & 1) === 0; c.jump = false; }       // GRIND beside a low rail or ledge (pressed on alternate ticks: the game reads the press, not the hold)
    } else if (!p.grounded && d < 3) c.grind = (R.pressT++ & 1) === 0;
  };
  return R;
}
export const ridingStats = bot => { const s = bot.rb ? bot.rb.st : null; return s ? { grinds: s.grinds, grindSec: Math.round(s.grindSec * 10) / 10, longest: Math.round(s.longest * 10) / 10, lapses: s.lapses, shrineTries: s.shrineTries } : null; };
