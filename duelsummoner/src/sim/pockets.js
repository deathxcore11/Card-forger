// The map's Wager Shrines and Witness Stones, ridden (his tap "Yes, build all six", 11 Dec 4:53 PM ET). No button press and no coin flip: like every park goal, they are won by riding.
// WAGER (ridden like the Dealer's Gap, src/sim/gap.js): ride over the shrine's gold mark and the stake is down (Stakes +5 to 10% for the run). Then, within POCKET.wagerSecs and
//   inside POCKET.wagerR of the shrine, land one air that carries the card at least POCKET.gap m (the Dealer's Gap's pit is 8 m) and it pays the Gap's prize (60 Tribute);
//   a shorter clean air (at least POCKET.safeGap m) is the safe way and pays less (35, the Gap's safe pay). A bail, riding out of the ring or the clock running out loses
//   the stake with nothing paid. One stake per shrine.
// WITNESS STONES (folded into Pick 1 of 3, GOAL-07): build score inside the stones' ring without bailing, in three steps (POCKET.stoneN points in all); leaving after the first
//   step still pays. Step 1 gives one item, step 2 a choice of two, step 3 a choice of three, each card's tier rolled like a chest's (pickOffer, src/sim/field.js). A bail
//   empties what the ring holds. Nothing is free: the old three Commons for walking up are gone.
// Hooks from the ride (src/sim/ride.js): pocketBank(g, v) when a combo is banked, pocketBail(g) on a bail, pocketLand(g, kind) on every landing.
// Events: wagerstake (x, z), wagerwon (x, z, safe 0 | 1, 0), wagerlost (x, z)   stonefill (x, z, step 0..3, 0)
import { STAKES, stakesOf } from './stakes.js';
import { payGold } from './econ.js';
import { GAP } from './gap.js';
import { pickOffer } from './field.js';
import { tf } from './tomes.js';

export const POCKET = { stake: 2.5, wagerR: 30, wagerSecs: 20, gap: 8, safeGap: 4, stoneR: 14, stoneN: 3000 };
const near = (p, o, r) => { const dx = p.x - o.x, dz = p.z - o.z; return dx * dx + dz * dz <= r * r && Math.abs(p.y - o.y) < 6; };
const riding = g => !!(g.p && g.p.ride && g.p.ride.on);

export function pocketTick(g, dt) {
  const W = g.world, p = g.p; if (!W || !p) return;
  for (const s of W.wagers || []) {
    if (s.used) continue;
    if (!s.staked) {
      if (riding(g) && near(p, s, POCKET.stake)) { const lo = STAKES.wager[0], hi = STAKES.wager[1], add = lo + Math.floor(g.rl() * (hi - lo + 1)); g.stakesAdd = (g.stakesAdd || 0) + add; g.wagersTaken = (g.wagersTaken | 0) + 1; g.stakes = stakesOf(g);
        s.staked = true; s.t = POCKET.wagerSecs; s.air = null; g.emit('wagerstake', s.x, s.z); g.event('banner', 'The stake is down: Stakes +' + add + '%. Land a long air here before the sand runs out.'); }
      continue;
    }
    s.t -= dt; if (!near(p, s, POCKET.wagerR)) { wagerLose(g, s, 'You rode away from the Wager.'); continue; } if (s.t <= 0) { wagerLose(g, s, 'The sand ran out.'); continue; }
    if (!p.grounded && !s.air) s.air = { x: p.x, z: p.z }; else if (p.grounded) s.air = null;       // where the card left the ground (the landing reads it first: pocketLand, in the ride's step)
  }
  for (const st of W.stones || []) {
    if (st.used) continue; const inside = near(p, st, POCKET.stoneR);
    if (!inside && st.inside) { st.inside = false; if (st.pts >= POCKET.stoneN / 3) stonePay(g, st); else st.pts = 0; }       // leaving after step 1 still pays; before it, the ring empties
    else if (inside) st.inside = true;
  }
}
function wagerLose(g, s, why) { s.used = true; s.staked = false; g.emit('wagerlost', g.p.x, g.p.z); g.event('banner', why + ' The stake is lost.'); }
export function pocketLand(g, kind) {
  const W = g.world, p = g.p; if (!W) return;
  for (const s of W.wagers || []) { if (s.used || !s.staked || !s.air) continue; const dx = p.x - s.air.x, dz = p.z - s.air.z, span = Math.sqrt(dx * dx + dz * dz); s.air = null;
    if (kind === 'bail') { wagerLose(g, s, 'A bail.'); continue; }
    if (span < POCKET.safeGap) continue; const safe = span < POCKET.gap; s.used = true; s.staked = false; payGold(g, 'places', safe ? GAP.paySafe : GAP.pay); tf(g, 'tfWagers');       // a Wager won counts toward the Dread tome, as the Gap's does
    g.emit('wagerwon', p.x, p.z, safe ? 1 : 0, 0); g.event('banner', safe ? 'The short air pays, and pays less.' : 'The bet is won. The prize is yours.'); }
}
export function pocketBank(g, v) {
  const W = g.world, p = g.p; if (!W || !p) return;
  for (const st of W.stones || []) { if (st.used || !near(p, st, POCKET.stoneR)) continue; const was = Math.min(3, Math.floor((st.pts || 0) * 3 / POCKET.stoneN + 1e-9)); st.pts = (st.pts || 0) + v; st.inside = true;
    const now = Math.min(3, Math.floor(st.pts * 3 / POCKET.stoneN + 1e-9)); if (now > was) g.emit('stonefill', st.x, st.z, now, 0); if (now >= 3) stonePay(g, st); }
}
export function pocketBail(g) {
  const W = g.world, p = g.p; if (!W || !p) return;
  for (const st of W.stones || []) if (!st.used && near(p, st, POCKET.stoneR)) st.pts = 0;       // a bail empties what the stones hold
}
function stonePay(g, st) { const n = Math.max(1, Math.min(3, Math.floor(st.pts * 3 / POCKET.stoneN + 1e-9))); st.used = true; st.inside = false; pickOffer(g, n, st); }
