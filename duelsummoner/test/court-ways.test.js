// The Court's ways in (UNLOCK-15, his tap "Yes, all of it" 11 Dec 12:35 PM ET; src/sim/court-ways.js) and the old gate's end (every map cleared on Hard).
// Headless only: the rider is put on each spot and the act's clock is set by hand. Nothing here was ridden, and no god was met in a real match.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { courtWaysTick, wordsOfMap, WAYS, openWay } from '../src/sim/court-ways.js';
import { huntSpots, BELL, HUNT } from '../src/sim/hunt.js';
import { DUEL } from '../src/sim/duel.js';
import { jumpToStage } from '../src/sim/stages.js';
import { emptyRecord } from '../src/sim/input.js';
import { runResults } from '../src/sim/results.js';
import { defaultMeta, simMeta } from '../src/core/meta.js';
import { courtMeta, beatGod } from '../src/core/court.js';
import { loadParkInto, ensureCustom, customPlace, CUSTOM_ID } from '../src/sim/parkload.js';
import { parkObjTick } from '../src/sim/parkobj.js';
import { toWorld } from '../src/gen/world/places.js';
import { put, mk as rig, run as rigRun, I } from './ride-rig.mjs';

const DT = 1 / 60;
const mk = (o) => { const g = new Game(77, Object.assign({ mode: 'run', duelist: 'kael', offers: false, terrain: 'open', plan: true, theme: 'desert', flow: 'v2', difficulty: 'hard', tidy: false, card: true }, o || {})); g.god = true; g.spawnAcc = -1e9; g.en.alive.fill(0); g.ev = []; return g; };
const beaten = (g, ...gods) => { g.opts.meta = Object.assign({}, g.opts.meta || {}, { gods }); };
const tick = g => courtWaysTick(g, DT);
const FOUR = ['doorwright', 'choir', 'tallyman', 'lookingsky'];

// ---- the Doorwright ----
const wonDuel = (g, t) => { const M = huntSpots(), D = { id: 'brann', state: 'won', t, x: M.seat5.x + 40, z: M.seat5.z, y: 0 }; put(g, D.x + 1, D.z, 0, 0, 0, 0); D.y = g.p.y; g.duels = { stage: g.stage, list: [D] }; return D; };
test('the Doorwright: ride into a beaten duelist\'s mouth before it shuts (3 s): the Doorwright waits in the sky arena', () => {
  const g = mk(); wonDuel(g, 1.5); tick(g); assert.deepEqual(g.courtWay && [g.courtWay.god, g.courtWay.how], ['doorwright', 'mouth']);
});
test('the Doorwright: the mouth shut, a duelist not beaten, Medium, or the Doorwright already beaten: nothing opens', () => {
  { const g = mk(); wonDuel(g, DUEL.leaveSec + 0.1); tick(g); assert.equal(g.courtWay, undefined, 'the mouth has shut'); }
  { const g = mk(); const D = wonDuel(g, 1); D.state = 'wait'; tick(g); assert.equal(g.courtWay, undefined, 'not beaten'); }
  { const g = mk({ difficulty: 'medium' }); wonDuel(g, 1); tick(g); assert.equal(g.courtWay, undefined, 'Medium'); }
  { const g = mk(); beaten(g, 'doorwright'); wonDuel(g, 1); tick(g); assert.equal(g.courtWay, undefined, 'already beaten: the arena boss stays'); }
  { const g = mk(); const D = wonDuel(g, 1); g.p.x = D.x + WAYS.door + 1; tick(g); assert.equal(g.courtWay, undefined, 'beside the mouth, not in it'); }
});

// ---- the Choir Below ----
// one landed trick at act clock sc: an air with a trick in it, then the card down clean
function trickAt(g, sc) { const p = g.p, r = p.ride; r.on = true; r.bailT = 0; g.sc = sc - 2 * DT; p.grounded = false; r.combo.n = (r.combo.n | 0) + 1; tick(g); g.sc = sc; p.grounded = true; tick(g); }
const ready = g => { const M = huntSpots(); put(g, M.seat5.x + 60, M.seat5.z, 6, 0, 0, 0); return g; };
test('the Choir Below: a trick landed on the bell\'s silent fifth, five loops in a row; the Choir sings after the third', () => {
  const g = ready(mk()), ev = []; const e0 = g.emit.bind(g); g.emit = (t, a, b, c, d) => { ev.push([t, c, d]); return e0(t, a, b, c, d); };
  for (let k = 0; k < 4; k++) { trickAt(g, k * BELL.loop + BELL.fifth + 0.1); assert.equal(g.courtWay, undefined, 'not yet after ' + (k + 1)); }
  assert.ok(ev.some(e => e[0] === 'choirsing' && e[1] === 3), 'something sings in the empty beat after the third');
  trickAt(g, 4 * BELL.loop + BELL.fifth - 0.2); assert.equal(g.courtWay && g.courtWay.god, 'choir');
});
test('the Choir Below: a loop missed, a landing off the fifth, or a new act starts the count again', () => {
  { const g = ready(mk()); for (const k of [0, 1, 2, 4, 5]) trickAt(g, k * BELL.loop + BELL.fifth); assert.equal(g.courtWay, undefined, 'loop 3 was missed'); assert.equal(g.courtWays.choir.n, 2); }
  { const g = ready(mk()); for (let k = 0; k < 5; k++) trickAt(g, k * BELL.loop + BELL.fifth + (k === 2 ? 1 : 0)); assert.equal(g.courtWay, undefined, 'one landing a second late'); }
  { const g = ready(mk()); for (let k = 0; k < 3; k++) trickAt(g, k * BELL.loop + BELL.fifth); g.stage = 1; for (let k = 0; k < 2; k++) trickAt(g, k * BELL.loop + BELL.fifth); assert.equal(g.courtWay, undefined, 'the evening\'s bell starts again'); }
  { const g = ready(mk()); for (let k = 0; k < 5; k++) { const p = g.p; g.sc = k * BELL.loop + BELL.fifth - 2 * DT; p.grounded = false; tick(g); g.sc += 2 * DT; p.grounded = true; tick(g); } assert.equal(g.courtWay, undefined, 'airs with no trick in them'); }
});

// ---- the Tallyman ----
const WORD = ['s', 'u', 'm', 'm', 'o', 'n'];
const rec = () => ({ id: 'letters', name: 'Letters', map: 'desert', A: 48, B: 48, ops: [['flat', -48, -48, 48, 48, 0, 8]], gates: [{ side: '-v', u: 0, v: -48, w: 16 }],
  marks: [{ k: 'altar', who: 'brann', u: 0, v: 30, face: 180, model: 'pp-altar-brann' }, ...WORD.map((ch, i) => ({ k: 'letter', ch, i, model: 'pp-letter-' + ch, u: -25 + i * 10, v: 0, y: 1.2 }))] });
test('the Tallyman: a park\'s Word is counted when its last letter is taken, and the map\'s Words are the parks with letters', () => {
  ensureCustom(); const g = rig({ plan: true, test: { id: CUSTOM_ID, husks: 0 } }); rigRun(g, 1, I);
  const res = loadParkInto(g, rec(), { mechanics: true, start: { u: 0, v: -40 } }); assert.ok(res.ok, JSON.stringify(res.faults));
  assert.ok(wordsOfMap(g) >= 1, 'the letter park is one of the map\'s Words');
  const P = customPlace(g), p = g.p; for (let i = 0; i < 6; i++) { const w = toWorld(P, -25 + i * 10, 0); p.x = w[0]; p.z = w[1]; p.y = P.hc; p.grounded = true; if (g.pobj) { g.pobj.px = p.x; g.pobj.py = p.y; g.pobj.pz = p.z; } g.t += DT; parkObjTick(g, DT); assert.equal(g.wordsRead | 0, i === 5 ? 1 : 0); }
});
test('the Tallyman: every Word of the map read in one Hard run opens him; a map with no Words cannot', () => {
  { const g = ready(mk()); tick(g); g.courtWays.words = 3; g.wordsRead = 2; tick(g); assert.equal(g.courtWay, undefined, 'one Word short'); g.wordsRead = 3; tick(g); assert.equal(g.courtWay && g.courtWay.god, 'tallyman'); }
  { const g = ready(mk()); tick(g); assert.equal(g.courtWays.words, wordsOfMap(g)); if (g.courtWays.words === 0) { g.wordsRead = 0; tick(g); assert.equal(g.courtWay, undefined, 'no Words on this map'); } }
});

// ---- the Looking Sky ----
test('the Looking Sky: 60 s in the air in all of the night stage, not all at once; the vortex turns at 30 s; not in the evening', () => {
  const air = (g, s) => { const p = g.p; p.ride.on = true; for (let t = 0; t < s * 60; t++) { p.grounded = t % 120 === 119; tick(g); } };
  const g = ready(mk()), ev = []; const e0 = g.emit.bind(g); g.emit = (t, a, b, c, d) => { ev.push(t); return e0(t, a, b, c, d); };
  g.stage = 2; air(g, 31); assert.ok(ev.includes('skyturn'), 'the vortex turns to follow'); assert.equal(g.courtWay, undefined);
  air(g, 31); assert.equal(g.courtWay && g.courtWay.god, 'lookingsky');
  const h = ready(mk()); h.stage = 1; air(h, 70); assert.equal(h.courtWay, undefined, 'the evening is not the night');
  const k = ready(mk()); k.stage = 2; air(k, 40); k.stage = 3; tick(k); k.stage = 2; air(k, 30); assert.equal(k.courtWay, undefined, 'one night stage: a new act starts the count again');
});

// ---- the King in Yellow ----
const kingAt = (g, sc) => { const M = huntSpots(); put(g, M.seat5.x + 1, M.seat5.z, 0, 0, 0, 0); g.sc = sc - DT; tick(g); g.sc = sc; tick(g); };
test('the King in Yellow: the four beaten, Pell sits the empty fifth seat as the silent fifth toll passes', () => {
  const g = mk({ duelist: 'pell' }); beaten(g, ...FOUR); kingAt(g, BELL.loop + BELL.fifth + DT / 2); assert.equal(g.courtWay && g.courtWay.god, 'kinginyellow');
});
test('the King in Yellow stays last: not before the four, not as anyone but Pell, not off the seat or off the toll', () => {
  { const g = mk({ duelist: 'pell' }); beaten(g, 'doorwright', 'choir', 'tallyman'); kingAt(g, BELL.fifth + DT / 2); assert.equal(g.courtWay, undefined, 'three of four'); }
  { const g = mk(); beaten(g, ...FOUR); kingAt(g, BELL.fifth + DT / 2); assert.equal(g.courtWay, undefined, 'not as Kael'); }
  { const g = mk({ duelist: 'pell' }); beaten(g, ...FOUR); kingAt(g, BELL.fifth - 5); assert.equal(g.courtWay, undefined, 'off the toll'); }
  { const g = mk({ duelist: 'pell' }); beaten(g, ...FOUR); const M = huntSpots(); put(g, M.seat5.x + HUNT.seat5 + 2, M.seat5.z, 0, 0, 0, 0); g.sc = BELL.fifth - DT; tick(g); g.sc = BELL.fifth + DT; tick(g); assert.equal(g.courtWay, undefined, 'off the seat'); }
  { const g = mk({ duelist: 'pell' }); assert.equal(openWay(g, 'kinginyellow', 'seat', 0, 0), false, 'no save: no god counts as beaten'); }
});

// ---- one god a run, and the sky arena ----
test('one way a run: the first done holds the sky arena', () => {
  const g = mk(); assert.ok(openWay(g, 'lookingsky', 'air', 0, 0)); assert.equal(openWay(g, 'doorwright', 'mouth', 0, 0), false); assert.equal(g.courtWay.god, 'lookingsky');
});
test('the sky arena: a way done meets its god in the arena boss\'s place; with no way done the arena boss stands, even with every map cleared on Hard', () => {
  const run = (g, n) => { for (let i = 0; i < n; i++) g.tick(emptyRecord()); };
  const toArena = (g) => { jumpToStage(g, g.stages.length - 1); g.gateDown = { x: g.p.x + 40, y: g.p.y, z: g.p.z, alive: false }; run(g, 2); g.p.x = g.sky.x; g.p.z = g.sky.z; run(g, 2); };
  const meta = defaultMeta(); for (const m of ['ruins', 'orchard', 'archive']) { const R = meta.maps || (meta.maps = {}); R[m] = { hard: { run: { cleared: [0, 1, 2] } } }; }
  { const g = new Game(5, { oldGen: true, mode: 'run', difficulty: 'hard', duelist: 'kael', offers: false, meta: simMeta(meta) }); g.god = true; toArena(g);
    assert.ok(g.sky && g.sky.state === 'fight'); assert.ok(!g.court, 'no god without a way in'); assert.equal(g.sky.boss.name, 'The Stone Arbiter'); }
  { const g = new Game(5, { oldGen: true, mode: 'run', difficulty: 'hard', duelist: 'kael', offers: false, meta: simMeta(meta) }); g.god = true; g.courtWay = { god: 'choir', how: 'fifth' }; toArena(g);
    assert.equal(g.court && g.court.god, 'choir', 'the Choir rises in the arena'); assert.equal(runResults(g).courtWay.god, 'choir'); }
});
test('the save tells the run which gods are beaten (simMeta gods), and only when there are some', () => {
  const meta = defaultMeta(); assert.equal(simMeta(meta).gods, undefined, 'a new save sends nothing: run codes made before stay the same');
  beatGod(meta, 'choir', 'hard'); beatGod(meta, 'doorwright', 'hard'); assert.deepEqual(simMeta(meta).gods, ['choir', 'doorwright']); assert.ok(courtMeta(meta).beaten.choir);
});
