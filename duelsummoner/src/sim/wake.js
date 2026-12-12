// Thrum's way in (UNLOCK-16; his tap "Yes, all four", 11 Dec 4:39 PM ET; data: src/data/secretWakes.js). On a Hard desert run at night (stage 3, the act the Nemesh hunt's
// summoning also uses), once the desert is beaten on Hard and its hardest Challenges are done (the hunt's own gate, huntOn): ride across the four sealers' seats in order,
// one seat per bar, then land on the altar on the next downbeat. Lightning strikes the altar and Thrum steps out (a secret duel there, src/sim/duel.js makeDuel). Win it to earn him.
// Simplest readings where the Bible is open: the seats are the Nemesh hunt's four sealers' seats (huntSpots: the old Sealers' Seats room or Tomb Field's marks), in their
// listed order; "one seat per bar" = each next seat is reached in the bar right after the last one's (the sim's own beat clock, src/sim/beat.js, 4 beats a bar); a seat out of
// order, a bar skipped or a bail starts it again from the first seat; the altar is the map's Altar of Tribute (g.world.altar), else the bare fifth seat.
// Events: thrumseat (x, z, k 1..4, bar)  a seat crossed in time   thrumbolt (x, z, 0, 0)  lightning on the altar: Thrum steps out   thrumlost (x, z, 0, 0)  the count broke
import { THRUM } from '../data/secretWakes.js';
import { beatOf } from './beat.js';
import { huntSpots, huntOn } from './hunt.js';
import { makeDuel } from './duel.js';
import { DUELISTS } from '../data/cards.js';

const near = (p, s, r) => { const dx = p.x - s.x, dz = p.z - s.z; return dx * dx + dz * dz < r * r; };
const posOf = g => beatOf(g).pos, barOf = pos => Math.floor(pos / THRUM.barSteps);
export const thrumOn = g => g.stage === 2 && !!DUELISTS.thrum && huntOn(g);
function altarOf(g, M) { const A = g.world && g.world.altar; return A ? { x: A.x, z: A.z } : M && M.seat5 ? { x: M.seat5.x, z: M.seat5.z } : null; }
function lose(g, T, why) { if (T.next > 0 || T.armed) g.emit('thrumlost', g.p.x, g.p.z, 0, 0); T.next = 0; T.bar = -9; T.armed = false; T.on = -1; if (why) T.why = why; }
export function thrumTick(g) {
  if (!thrumOn(g)) return; const T = g.thrum || (g.thrum = { next: 0, bar: -9, armed: false, woke: false, on: -1, why: '' }); if (T.woke) return;
  const M = T.spots || (T.spots = huntSpots()); if (!M || !M.seats || M.seats.length < 4) return;
  const p = g.p, r = p.ride, riding = !!(r && r.on), bar = barOf(posOf(g));
  if (T.armed && bar > T.bar + 1) { lose(g, T, 'the downbeat passed'); return; }       // the altar's downbeat is the first of the next bar; past it, the count is broken
  if (r && r.bailT > 0 && (T.next > 0 || T.armed)) { lose(g, T, 'a bail'); return; }
  if (!riding) return;
  const k = M.seats.findIndex(s => near(p, s, THRUM.seat)); if (k < 0) { T.on = -1; return; } if (k === T.on) return; T.on = k;       // one touch a seat each time it is reached
  if (T.armed) return;
  if (k !== T.next) { lose(g, T, 'a seat out of order'); if (k === 0) { T.next = 1; T.bar = bar; g.emit('thrumseat', M.seats[0].x, M.seats[0].z, 1, bar); } return; }
  if (T.next > 0 && bar !== T.bar + 1) { lose(g, T, bar === T.bar ? 'two seats in one bar' : 'a bar skipped'); if (k === 0) { T.next = 1; T.bar = bar; g.emit('thrumseat', M.seats[0].x, M.seats[0].z, 1, bar); } return; }
  T.next = k + 1; T.bar = bar; g.emit('thrumseat', M.seats[k].x, M.seats[k].z, k + 1, bar); if (T.next === 4) T.armed = true;
}
// a landing (the ride's own, src/sim/ride.js): with the four seats crossed, a clean landing on the altar on the next downbeat wakes Thrum
export function thrumLand(g, kind) {
  const T = g.thrum; if (!T || !T.armed || T.woke || !thrumOn(g)) return; const A = altarOf(g, T.spots); if (!A || !near(g.p, A, THRUM.altar)) return;
  if (kind === 'bail') { lose(g, T, 'a bail on the altar'); return; }
  const down = (T.bar + 1) * THRUM.barSteps, at = posOf(g);
  if (at < down - THRUM.early || at > down + THRUM.late) { lose(g, T, 'off the downbeat'); return; }
  T.woke = true; T.armed = false; g.emit('thrumbolt', A.x, A.z, 0, 0); g.event('banner', 'Lightning strikes the altar. Thrum steps out of it.');
  makeDuel(g, 'thrum', 'secret', A.x, A.z, A.x, A.z, null);
}
