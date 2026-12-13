// The Court's ways in (Bible UNLOCK-15, DECIDED 11 Dec 12:35 PM ET, his tap "Yes, all of it"). Each god of the Court has its own secret, fair way in, made of what map 1
// already has. A way is done in a Hard run; it opens that god's fight in the run's sky arena in place of the arena boss (sim/sky.js enterSky reads g.courtWay).
// Beat the god there, then buy its use (core/court.js). The King in Yellow stays last: his way opens only once the other four are beaten.
//   The Doorwright (any map): beat a duelist, then ride into its mouth in the 3 s before it closes (sim/duel.js: the won duelist leaves after DUEL.leaveSec).
//   The Choir Below (the desert): land a trick on the bell's silent fifth, five loops in a row (the bell is the hunt's, sim/hunt.js BELL, on the act's clock).
//   The Tallyman (any map): read every Word of the map in one run (every park whose SUMMON letters are all taken: sim/parkobj.js counts g.wordsRead).
//   The Looking Sky (any night): stay in the air 60 s in total in the night stage.
//   The King in Yellow (the desert, as no secret map is made): with the four beaten, ride as Pell and sit the empty fifth seat at the silent fifth toll.
// Simplest readings where the Bible is open (13 Dec, builder):
//   - one god a run: the first way done holds the sky arena; a god already beaten is not opened again (its arena boss stays), so a way is only ever a first meeting.
//   - "ride into its mouth": within WAYS.door of where the duelist came out (its mouth, D.x/D.z) while it stands beaten and the mouth is still open.
//   - "a trick on the silent fifth": a clean or sloppy landing of an air that held a trick, within WAYS.choirWin s of the fifth's place in the loop; five loops in a row of
//     one act (the bell starts again with each act's clock). After the third, the Choir sings in the empty beat (event choirsing, for the sound).
//   - "every Word of one map": every park on the run's map that has SUMMON letters; a map with none has no Words, and the Tallyman cannot be found there yet.
//   - "a Hard night stage": the run's third act (Night). Past 30 s the vortex turns to follow you (event skyturn, for the view).
//   - "sit the empty fifth seat": on the ground within the hunt's seat5 reach of the bare fifth footing (huntSpots().seat5) when the silent fifth passes.
//   - no save in the run (the tools and tests): no god counts as beaten, so the King cannot be found.
// Events: courtway (x, z, 0, god)  a way is done: the god waits in the sky arena (main.js loads its four summons then)
//         choirsing (x, z, n, 0)  a third clean fifth in a row        skyturn (x, z, 30, 0)  half the air the Looking Sky asks for
// Pure sim: no browser, no clock, no random of its own.
import { COURT_GODS, GOD_NAMES } from '../data/court.js';
import { DUEL, duelMap } from './duel.js';
import { BELL, HUNT, huntSpots } from './hunt.js';
import { objectivesOf } from './parkobj.js';

export const WAYS = { door: 4, choirWin: 0.35, choirLoops: 5, choirSing: 3, skyAir: 60, skyTurn: 30, night: 2, kingAs: 'pell' };
const FOUR = COURT_GODS.filter(g => g !== 'kinginyellow');
const themeOf = g => (g.opts && g.opts.theme) || 'desert';
const near = (p, s, r) => { const dx = p.x - s.x, dz = p.z - s.z; return dx * dx + dz * dz < r * r; };
export const godsBeaten = g => { const M = g.opts && g.opts.meta; return (M && Array.isArray(M.gods)) ? M.gods : []; };
// a Hard run on the big map, before the sky arena is entered
export const courtWaysOn = g => g.mode === 'run' && g.difficulty === 'hard' && !!g.big && !(g.opts && g.opts.test) && !(g.sky && g.sky.state !== 'mouth');
// a way done: the first one holds the run's sky arena; never a god already beaten; the King only after the four
export function openWay(g, god, how, x, z) {
  if (g.courtWay || (g.opts && g.opts.court) || !COURT_GODS.includes(god)) return false;
  const B = godsBeaten(g); if (B.includes(god)) return false;
  if (god === 'kinginyellow' && !FOUR.every(k => B.includes(k))) return false;
  g.courtWay = { god, how, stage: g.stage, t: g.t };
  g.emit('courtway', x, z, 0, god); g.event('banner', GOD_NAMES[god] + ' has noticed you. Beyond the last Mouth, the Court waits.');
  return true;
}
const stateOf = g => g.courtWays || (g.courtWays = { stage: -1, air: 0, turned: false, choir: { n: 0, act: -1, loop: -9 }, wasAir: false, airTricks: 0, cn: 0, sc: 0, words: -1 });

// the Doorwright: a duelist beaten and its mouth still open
function doorTick(g) {
  if (!g.duels) return; const p = g.p;
  for (const D of g.duels.list) if (D.state === 'won' && D.t < DUEL.leaveSec && near(p, D, WAYS.door) && Math.abs(p.y - D.y) < 3) { if (openWay(g, 'doorwright', 'mouth', D.x, D.z)) return; }
}
// the Words of the run's map: the parks with SUMMON letters (counted once a run)
export function wordsOfMap(g) {
  const PK = g.map && g.map.world && g.map.world.parks; if (!PK || !PK.byId) return 0; let n = 0;
  for (const id of Object.keys(PK.byId)) { const PO = objectivesOf(PK.byId[id]); if (PO && PO.pickups.some(q => q.item === 'letter')) n++; }
  return n;
}
export function courtWaysTick(g, dt) {
  if (!courtWaysOn(g) || g.courtWay || (g.opts && g.opts.court)) return;
  const W = stateOf(g), p = g.p, r = p.ride, riding = !!(r && r.on), sc = g.sc || 0;
  if (W.stage !== g.stage) { W.stage = g.stage; W.air = 0; W.turned = false; W.sc = sc; }
  // a trick landed this tick (as the hunt reads it): the tricks made in this air, and the card down again without a bail
  const cn = r && r.combo ? r.combo.n : 0; if (!p.grounded && cn > W.cn) W.airTricks += cn - W.cn; W.cn = cn;
  const landed = riding && W.wasAir && p.grounded && W.airTricks > 0 && !(r.bailT > 0); if (p.grounded) W.airTricks = 0; W.wasAir = !p.grounded;
  if (duelMap(g)) doorTick(g); if (g.courtWay) return;
  // the Tallyman: every Word of the map read in this run
  if (W.words < 0) W.words = wordsOfMap(g);
  if (W.words > 0 && (g.wordsRead | 0) >= W.words && openWay(g, 'tallyman', 'words', p.x, p.z)) return;
  // the Looking Sky: 60 s in the air in the night stage
  if (g.stage === WAYS.night && riding && !p.grounded) {
    W.air += dt; if (!W.turned && W.air >= WAYS.skyTurn) { W.turned = true; g.emit('skyturn', p.x, p.z, WAYS.skyTurn, 0); }
    if (W.air >= WAYS.skyAir && openWay(g, 'lookingsky', 'air', p.x, p.z)) return;
  }
  // the bell (the desert): the silent fifth of each 40 s loop on the act's clock
  if (themeOf(g) === 'desert' && duelMap(g)) {
    const loop = Math.floor(sc / BELL.loop), ph = sc - loop * BELL.loop, C = W.choir;
    if (landed && Math.abs(ph - BELL.fifth) <= WAYS.choirWin) {
      const L = loop; if (!(C.act === g.stage && C.loop === L)) {
        C.n = C.act === g.stage && C.loop === L - 1 ? C.n + 1 : 1; C.act = g.stage; C.loop = L;
        if (C.n === WAYS.choirSing) g.emit('choirsing', p.x, p.z, C.n, 0);
        if (C.n >= WAYS.choirLoops && openWay(g, 'choir', 'fifth', p.x, p.z)) return;
      }
    }
    // the King: the silent fifth toll passes while Pell sits the empty fifth seat
    const crossed = sc > W.sc && Math.floor((W.sc - BELL.fifth) / BELL.loop) < Math.floor((sc - BELL.fifth) / BELL.loop);
    if (crossed && g.duelist === WAYS.kingAs && p.grounded) { const M = huntSpots(); if (M && M.seat5 && near(p, M.seat5, HUNT.seat5)) openWay(g, 'kinginyellow', 'seat', M.seat5.x, M.seat5.z); }
  }
  W.sc = sc;
}
