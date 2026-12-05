// The Dealer's Gap (the desert's Wager room X04, desert-special-04): stake at the gold mark, clear the pit off the kicker, land on the far bank and
// collect at the prize. The safe way, grinding the rail across the pit, pays less. Fall into the pit, ride round it or leave the room, and the Stakes
// stay raised with nothing paid. After a win or a loss the wager is open again once the rider has ridden out of the room and come back.
// g.gap = { state: 'idle' | 'staked', wins, losses }: the wins of this run are what the Starless Dealer counts (sim/secret.js: two wins in one run).
// Simplest readings where the Bible is open: the Gap is always lit (the seed does not deal the special rooms yet); the stake raises Stakes as a Wager
// Shrine does (5 to 10%); a win pays gold at once from the places share (60, the safe way 35: the shrine's own two numbers).
// Events: wagerstake(x, z), wagerwon(x, z, safe 0 | 1, wins this run), wagerlost(x, z).
import { tf } from './tomes.js';
import PLAN from '../data/plans/desert.js';
import { PARK_FILES } from '../data/parks/index.js';
import { STAKES, stakesOf } from './stakes.js';
import { payGold } from './econ.js';

export const GAP = { place: 'desert-special-04', reach: 2.5, prize: 3, pit: [-8, 0], lane: 5, rail: 10, deep: 0.8, pay: 60, paySafe: 35 };
const PLAN_Y = 11;
const Q = PLAN.places.find(q => q[0] === GAP.place), S = (PARK_FILES.desert || []).find(s => s.id === GAP.place);
const mark = k => { const m = S && S.marks.find(x => x.k === k); return m && Q ? { x: Q[2] + m.u, z: Q[3] + m.v } : null; };       // (the plan's rooms are not turned)
export const gapSpots = () => ({ stake: mark('wager'), prize: mark('prize'), x: Q ? Q[2] : 0, z: Q ? Q[3] : 0, floor: Q ? Q[5] + PLAN_Y : 0 });
export function gapTick(g) {
  if (!Q || !S) return; const G = g.gap || (g.gap = { state: 'idle', wins: 0, losses: 0, away: true, useWas: true });
  const p = g.p, u = p.x - Q[2], v = p.z - Q[3], inRoom = Math.abs(u) <= S.A && Math.abs(v) <= S.B, cmd = g._cmd, use = !!(cmd && cmd.use), M = gapSpots();
  if (G.state === 'idle') {
    if (!inRoom) { G.away = true; G.useWas = use; return; }
    const dx = p.x - M.stake.x, dz = p.z - M.stake.z;
    if (G.away && dx * dx + dz * dz < GAP.reach * GAP.reach) {
      g.stagePrompt = '{use}: stake at the Dealer\'s Gap (Stakes up ' + STAKES.wager[0] + ' to ' + STAKES.wager[1] + '%)';
      if (use && !G.useWas) { const lo = STAKES.wager[0], hi = STAKES.wager[1], add = lo + Math.floor(g.rl() * (hi - lo + 1)); g.stakesAdd = (g.stakesAdd || 0) + add; g.wagersTaken = (g.wagersTaken | 0) + 1; g.stakes = stakesOf(g);
        G.state = 'staked'; G.over = 0; G.safe = false; g.emit('wagerstake', M.stake.x, M.stake.z); g.event('banner', 'The stake is down: Stakes +' + add + '%. Clear the pit and collect.'); }
    }
    G.useWas = use; return;
  }
  G.useWas = use;
  const lose = why => { G.state = 'idle'; G.away = false; G.losses++; g.emit('wagerlost', p.x, p.z); g.event('banner', why + ' The stake is lost.'); };
  if (!inRoom) { lose('You left the Gap.'); G.away = true; return; }
  const r = p.ride, grinding = !!(r && r.on && r.grind);
  if (v > GAP.pit[0] && v < GAP.pit[1]) {       // over the pit
    if (grinding && Math.abs(u) <= GAP.rail) { G.over = 1; G.safe = true; }
    else if (Math.abs(u) > GAP.lane) { if (!grinding) return lose('You rode round the pit.'); }
    else if (p.grounded && p.y < M.floor - GAP.deep) return lose('You fell into the pit.');
    else if (!G.over) G.over = 1;
  } else if (v >= GAP.pit[1] && G.over) {
    const dx = p.x - M.prize.x, dz = p.z - M.prize.z;
    if (p.grounded && dx * dx + dz * dz < GAP.prize * GAP.prize) {
      G.state = 'idle'; G.away = false; G.wins++; payGold(g, 'places', G.safe ? GAP.paySafe : GAP.pay); tf(g, 'tfWagers');       // a Wager won counts toward the Dread tome
      g.emit('wagerwon', M.prize.x, M.prize.z, G.safe ? 1 : 0, G.wins); g.event('banner', G.safe ? 'The safe way pays, and pays less.' : 'The bet is won. The prize is yours.');
    }
  } else if (v >= GAP.pit[1] && !G.over) return lose('You rode round the pit.');
}
