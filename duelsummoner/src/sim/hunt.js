// The hunt for the desert's secret duelist, Nemesh (Bible DUEL-16, DUEL-17, DUEL-19; the four steps are the duelist thread's, data/duelists.gen.js).
// Hard only. A thing or two in each act, each with what the map already has, and nothing on the HUD says so: each done thing answers with an event
// (a sound and a change in the skyline, for the view) and stays done for the run.
//   Morning: land a trick on each of the four sealers' discs, and ride the Grave Road end to end without leaving it.
//   Evening: hold a manual across each of the four sealers' seats, and be at the empty fifth seat when the evening's last toll comes.
//   Night:   be in the air over the empty fifth plot in the silence where the fifth toll would be.
//   Then his mouth opens at the fifth plot, at the head of the Grave Road: ride there and press the action button. He says his piece, fields his four
//   summons one by one, and the duel is fought there (sim/duel.js). Beating him earns him and his four summons (core/duelists.js).
// An act's things must be done in that act: miss them and the chance is gone until the next Hard run.
// Simplest readings where the Bible is open:
//   the four discs are the four empty cradles at The Fifth Disc, the seats the four thrones of The Sealers' Seats and its bare fifth footing, the plot the
//   open grave of The Four Graves; a trick landed within HUNT.disc of a cradle counts; the Road is its lane (16 m wide, a little verge) and the rooms that
//   stand on it; the bell is the map's 40 s loop on the act's clock (tolls at 20, 22.5, 25 and 27.5 s, the silent fifth at 30 s), the evening's last toll
//   the fourth toll of the last loop the evening's clock holds, and the silence lasts HUNT.hush; having both of the map's other duelists is not asked.
// Events: belltoll(n 1..5, act) on a Hard desert run (5 is the silence): the bell the hunt counts, for the sound to ring;
//   hunt(x, z, thing, id): a thing done (1 a disc, 2 the Road, 3 a seat, 4 the fifth seat at the last toll, 5 the air over the fifth plot);
//   huntstep(x, z, step 1..3, id): an act's part of the hunt is whole. The mouth then opens with duelmouth (sim/duel.js).
import PLAN from '../data/plans/desert.js';
import { PARK_FILES } from '../data/parks/index.js';
import { DUELISTS } from '../data/cards.js';
import { duelMap, makeDuel } from './duel.js';
import { tf } from './tomes.js';
import { huntOpen } from '../core/meta.js';
import { challengesOf } from '../data/challenges.js';

export const BELL = { loop: 40, tolls: [20, 22.5, 25, 27.5], fifth: 30 };
export const HUNT = { id: 'nemesh', disc: 6, seat: 4, seat5: 5, plot: 6, hush: 0.5, verge: 2, end: 12, discs: 'desert-secret-05', seats: 'desert-secret-03', graves: 'desert-secret-02', road: 'The Grave Road' };
const Q = id => PLAN.places.find(q => q[0] === id), SP = id => (PARK_FILES.desert || []).find(s => s.id === id);
const five = id => { const q = Q(id), s = SP(id), F = s && s.fives && s.fives[0]; if (!q || !F) return null; const at = k => ({ x: q[2] + F.pts[k][0], z: q[3] + F.pts[k][2] }); return { four: F.pts.map((_, k) => k).filter(k => k !== F.missing).map(at), fifth: at(F.missing) }; };
// where the hunt's things stand: { discs: [4], seats: [4], seat5, plot, road: { x, a, b, w, parts: [[a, b]] } }
// the desert's squares (src/sim/squares.js) put the hunt's discs, seats, plot and the Grave Road in a square's own marks: they replace the old places' (null: the old places)
let SQUARE = null; export const setHuntSquares = s => { SQUARE = s; };
export function huntSpots() {
  if (SQUARE) return SQUARE;
  const D = five(HUNT.discs), S = five(HUNT.seats), G = five(HUNT.graves), R = PLAN.roads.filter(r => r.lane === HUNT.road && r.axis === 'z'); if (!D || !S || !G || !R.length) return null;
  return { discs: D.four, seats: S.four, seat5: S.fifth, plot: G.fifth, road: { x: R[0].at, a: Math.min(...R.map(r => r.a)), b: Math.max(...R.map(r => r.b)), w: R[0].w, parts: R.map(r => [r.a, r.b]) } };
}
// the last toll of an act whose clock is `clock` seconds long
export const lastToll = clock => Math.floor((clock - BELL.tolls[3]) / BELL.loop) * BELL.loop + BELL.tolls[3];
const near = (p, s, r) => { const dx = p.x - s.x, dz = p.z - s.z; return dx * dx + dz * dz < r * r; };
const onRoad = (R, x, z) => { if (z < R.a || z > R.b) return false; const lane = R.parts.some(q => z >= q[0] && z <= q[1]); return Math.abs(x - R.x) <= (lane ? R.w / 2 + HUNT.verge : 50); };       // between two stretches the Road runs through a room: the room is the Road there
// UNLOCK-17/16: with a save in the run, the hunt is on only after the Hard win and the map's Challenges (a run with no save, as the tools and tests make, keeps it on)
export const huntOn = g => duelMap(g) && g.difficulty === 'hard' && !!DUELISTS[HUNT.id] && (!(g.opts.meta && g.opts.meta.maps) || huntOpen(g.opts.meta, g.opts.map || 'ruins', challengesOf(g.opts.map || 'ruins').map(c => c.id)));
// Juno's feat (UNLOCK-14): the Grave Road ridden end to end without leaving it or bailing, on any difficulty (the hunt below does the same on Hard in the morning)
function graveRoadTick(g) {
  if (g.tfRoadDone || !duelMap(g) || !DUELISTS[HUNT.id]) return;
  const J = g.graveRun || (g.graveRun = { spots: huntSpots(), run: null }); if (!J.spots) { g.tfRoadDone = 1; return; }
  const p = g.p, r = p.ride, R = J.spots.road, on = !!(r && r.on) && !(r.bailT > 0) && onRoad(R, p.x, p.z);
  if (!on) { J.run = null; return; }
  if (p.z <= R.a + HUNT.end) { if (J.run === 'n') { g.tfRoadDone = 1; tf(g, 'tfGraveRoad'); } else J.run = 's'; } else if (p.z >= R.b - HUNT.end) { if (J.run === 's') { g.tfRoadDone = 1; tf(g, 'tfGraveRoad'); } else J.run = 'n'; }
}
export function huntTick(g, dt) {
  graveRoadTick(g);
  if (!huntOn(g)) return;
  const H = g.hunt || (g.hunt = { id: HUNT.id, step: 0, lost: false, discs: [0, 0, 0, 0], road: 0, seats: [0, 0, 0, 0], seat5: 0, air5: 0, open: false, sc: g.sc || 0, stage: g.stage, wasAir: false, airTricks: 0, n: 0, run: null });
  const M = H.spots || (H.spots = huntSpots()); if (!M) return;
  const p = g.p, r = p.ride, riding = !!(r && r.on), sc = g.sc || 0;
  if (H.stage !== g.stage) { H.stage = g.stage; H.sc = sc; H.run = null; if (H.step < g.stage) H.lost = true; }       // an act left with its part undone: the chance is gone for this run
  // the bell the hunt counts
  const ph0 = H.sc % BELL.loop, ph1 = ph0 + (sc - H.sc), crossed = t => sc > H.sc && ph0 < t && ph1 >= t;
  let toll = 0; BELL.tolls.forEach((t, k) => { if (crossed(t)) toll = k + 1; }); if (crossed(BELL.fifth)) toll = 5; if (toll) g.emit('belltoll', toll, g.stage);
  const done = (thing, s) => g.emit('hunt', s.x, s.z, thing, H.id), step = (n, s) => { H.step = n; g.emit('huntstep', s.x, s.z, n, H.id); };
  // a trick landed: the tricks made in this air, counted as the combo grows, and the card down again without a bail
  const cn = r && r.combo ? r.combo.n : 0; if (!p.grounded && cn > H.n) H.airTricks += cn - H.n; H.n = cn;
  const landed = riding && H.wasAir && p.grounded && H.airTricks > 0 && !(r.bailT > 0); if (p.grounded) H.airTricks = 0; H.wasAir = !p.grounded;
  if (!H.lost && g.stage === 0 && H.step === 0) {
    if (landed) M.discs.forEach((s, k) => { if (!H.discs[k] && near(p, s, HUNT.disc)) { H.discs[k] = 1; done(1, s); } });
    if (!H.road) { const R = M.road, on = riding && onRoad(R, p.x, p.z);
      if (!on) H.run = null; else { if (p.z <= R.a + HUNT.end) { if (H.run === 'n') H.road = 1; else H.run = 's'; } else if (p.z >= R.b - HUNT.end) { if (H.run === 's') H.road = 1; else H.run = 'n'; } if (H.road) done(2, p); } }       // from one end to the other, either way, never off it
    if (H.road && H.discs.every(v => v)) step(1, p);
  } else if (!H.lost && g.stage === 1 && H.step === 1) {
    if (riding && r.manual) M.seats.forEach((s, k) => { if (!H.seats[k] && near(p, s, HUNT.seat)) { H.seats[k] = 1; done(3, s); } });
    const T = lastToll(g.stageSpec.clock); if (!H.seat5 && sc > H.sc && H.sc < T && sc >= T && near(p, M.seat5, HUNT.seat5)) { H.seat5 = 1; done(4, M.seat5); }
    if (H.seat5 && H.seats.every(v => v)) step(2, p);
  } else if (!H.lost && g.stage === 2 && H.step === 2) {
    const ph = sc % BELL.loop; if (sc > H.sc && ph >= BELL.fifth && ph < BELL.fifth + HUNT.hush && !p.grounded && near(p, M.plot, HUNT.plot)) { H.air5 = 1; done(5, M.plot); step(3, M.plot); }
  }
  if (H.step === 3 && !H.open && g.stage === 2) { H.open = true; makeDuel(g, H.id, 'secret', M.plot.x, M.plot.z, M.plot.x, M.plot.z, HUNT.graves); }       // his mouth opens at the fifth plot
  H.sc = sc;
}
