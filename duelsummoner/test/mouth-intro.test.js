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
