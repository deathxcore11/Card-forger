// The run's opening (LOAD-08): while the summoner's mouth plays, the world waits. opts.intro holds the sim; skipIntro() or its length ends it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { hashHex } from '../src/sim/hash.js';

const IDLE = { f: 0, r: 0, yaw: 0, jump: false, dash: false, slide: false, use: false };
const PUSH = { f: 1, r: 0, yaw: 0, jump: true, dash: false, slide: false, use: false };
const opts = extra => Object.assign({ mode: 'run', duelist: 'kael', offers: false, terrain: 'small', arch: 'a', difficulty: 'easy' }, extra);

test('no intro by default: a run with no opts.intro ticks from the first step (bots and goldens unchanged)', () => {
  const g = new Game(11, opts()); assert.equal(g.intro, null);
  g.step(1, IDLE); assert.equal(g.tickN, 60); assert.ok(g.t > 0.99);
});

test('during the intro the clock is frozen, nothing spawns, the rider cannot be hurt or moved, and nothing is recorded', () => {
  const g = new Game(11, opts({ intro: 8 })); const x0 = g.p.x, z0 = g.p.z, hp0 = g.p.hp, n0 = g.enemyCount(), calls0 = g.callN;
  for (let i = 0; i < 6 * 60; i++) g.fixed(1 / 60, Object.assign({}, g._rec, { mx: 127, mz: 0, buttons: 1 }));
  for (let i = 0; i < 60; i++) g.step(1 / 60, PUSH);
  assert.ok(g.intro, 'still in the intro at 7 s'); assert.equal(g.t, 0); assert.equal(g.tickN, 0); assert.equal(g.callN, calls0, 'no input recorded');
  assert.equal(g.enemyCount(), n0); assert.equal(g.p.hp, hp0); assert.equal(g.p.x, x0); assert.equal(g.p.z, z0);
  assert.ok(Math.abs(g.intro.t - 7) < 0.05, 'the intro keeps its own time: ' + g.intro.t);
});

test('skipIntro ends it at once and the run starts normally on the next step', () => {
  const g = new Game(11, opts({ intro: 8 })); g.step(2, IDLE); assert.ok(g.intro); assert.equal(g.t, 0);
  assert.equal(g.skipIntro(), true); assert.equal(g.intro, null); assert.equal(g.skipIntro(), false, 'a second skip does nothing');
  g.step(1, IDLE); assert.equal(g.tickN, 60); assert.ok(Math.abs(g.t - 1) < 1e-9);
});

test('the intro runs out on its own after its length', () => {
  const g = new Game(11, opts({ intro: 1.5 })); g.step(1.4, IDLE); assert.ok(g.intro); g.step(0.2, IDLE); assert.equal(g.intro, null);
  g.step(1, IDLE); assert.ok(g.tickN >= 60 && g.tickN <= 72, 'ticks after the intro (the 0.2 s step runs on once it ends) ' + g.tickN);
});

test('a run after a skipped intro plays exactly like the same run with none (same hash, same replay)', () => {
  const a = new Game(11, opts()), b = new Game(11, opts({ intro: 8 }));
  b.step(3, PUSH); b.skipIntro();
  for (let i = 0; i < 20 * 60; i++) { const c = i % 240 < 120 ? PUSH : IDLE; a.step(1 / 60, c); b.step(1 / 60, c); }
  assert.equal(hashHex(a), hashHex(b)); assert.equal(a.callN, b.callN); assert.deepEqual(Array.from(a.runs.slice(0, a.runN)), Array.from(b.runs.slice(0, b.runN)));
});

// the view's plan (src/view/mouthplan.js): pure, so it is checked here
import { mouthTimeline, timeAt, playLength, CUT_LEN, mouthSpot, riderAt, camAt, faceAt, mouthId, seenKey, RIDE_OUT } from '../src/view/mouthplan.js';
import { MOUTH_CUES } from '../src/data/mouthcues.js';

test('every mouth model id has its hit times, and the phases run in order', () => {
  assert.equal(mouthId('wend', 'morning'), 'mouth-wend-m'); assert.equal(mouthId('senna', 'night'), 'mouth-senna-n'); assert.equal(seenKey('ruins', 'evening'), 'ruins|evening');
  assert.ok(Object.keys(MOUTH_CUES).length >= 93);
  for (const k of Object.keys(MOUTH_CUES)) { const T = mouthTimeline('mouth-' + k);
    assert.ok(T.rise === 0 && T.part > 0 && T.part < T.open && T.gather < T.ride && T.ride < T.land && T.land < T.close && T.close < T.shut && T.shut < T.sunk && T.fall > T.shut && T.fall < T.sunk && T.end > T.sunk, k);
    assert.equal(T.knocks.length, 4, k); assert.ok(T.knocks.every(x => x < T.part), k); }
  const W = mouthTimeline('mouth-wend-m'); assert.equal(W.open, 2.4); assert.equal(W.ride, 3.8286);       // the cue sheet's own times, not a shared default
  const D = mouthTimeline('mouth-nobody-e'); assert.equal(D.ride, 3.65);       // a face with no cue keeps the default timeline
});

test('the opening clock: full follows the cue, Reduce motion is half as long, the cut is 2 s and still shows the face open and the card out', () => {
  const T = mouthTimeline('mouth-wend-e');
  assert.ok(Math.abs(playLength('full', T) - 8.6313) < 1e-9); assert.ok(Math.abs(playLength('reduce', T) - T.end / 2) < 1e-9); assert.equal(playLength('cut', T), CUT_LEN);
  for (const mode of ['full', 'reduce', 'cut']) { let last = -1; const L = playLength(mode, T); for (let c = 0; c <= L + 1e-9; c += 0.01) { const t = timeAt(c, mode, T); assert.ok(t >= last - 1e-9, mode + ' runs forward'); last = t; } assert.ok(Math.abs(timeAt(L, mode, T) - T.end) < 1e-6, mode + ' ends at the end'); }
  const cut = c => timeAt(c, 'cut', T); assert.ok(cut(0.45) >= T.open - 1e-9, 'open by 0.45 s'); assert.ok(cut(1.45) >= T.land - 1e-9, 'the card has landed by 1.45 s');
  assert.ok(faceAt(cut(1.0), T, true).open > 0.99, 'the mouth is open while the card rides out');
});

test('the mouth stands about 7 m behind the spawn on clear ground, turning away from a wall, and the rider lands on the spawn', () => {
  const all = () => true, S = mouthSpot(10, 20, 0, all);       // yaw 0 looks along -z, so behind is +z
  assert.ok(Math.abs(Math.hypot(S.x - 10, S.z - 20) - RIDE_OUT) < 1e-9 && S.z > 20); assert.ok(Math.abs(S.dz + 1) < 1e-9, 'it faces the spawn');
  const wall = (x, z) => z < 24, W = mouthSpot(10, 20, 0, wall); assert.ok(Math.hypot(W.x - 10, W.z - 20) > 6.9);
  assert.ok(W.z < 24 || Math.abs(W.x - 10) > 1, 'turned off the wall');
  const T = mouthTimeline('mouth-wend-m'), r0 = riderAt(T.gather - 0.1, T), r1 = riderAt(T.land, T);
  assert.equal(r0.on, false); assert.ok(r1.landed && Math.abs(r1.z - RIDE_OUT) < 1e-9 && Math.abs(r1.y) < 1e-9, 'on the spawn, on the ground');
});

test('the camera: no jumps, ends exactly at the run camera; Reduce motion has no lift, shudder or shake', () => {
  const T = mouthTimeline('mouth-wend-n'); let p = camAt(0, T, false);
  for (let t = 0.01; t <= T.end + 1e-9; t += 0.01) { const c = camAt(t, T, false); for (const k of ['d', 'h', 'side', 'look', 'fall']) assert.ok(Math.abs(c[k] - p[k]) < 0.08, k + ' jumps at ' + t.toFixed(2)); p = c; }
  assert.equal(camAt(0, T, false).fall, 0); assert.equal(camAt(T.end, T, false).fall, 1);
  for (let t = 0; t <= T.end; t += 0.05) { assert.equal(camAt(t, T, true).lift, 0); const f = faceAt(t, T, true); assert.equal(f.shake, 0); assert.equal(f.ground, 0); }
  assert.ok(faceAt(T.knocks[0] + 0.02, T, false).ground > 0.5, 'the knocks shake the ground in full');
});
