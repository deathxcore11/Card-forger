// A Fusion's later layers on the music (ATK-23) and the 'payload' event the sound plays them by (src/sim/fusion.js later, onBeatT, runEvent; src/view/sound-director.js payload).
// Without the sim's beat clock (opts.beat off: sims, bots, goldens) the fixed wait stands; with it, the second layer lands on the off-beat after a carrier on the beat.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { spawnEnemy } from '../src/sim/enemies.js';
import { FUSION } from '../src/data/fusion.js';
import { BEAT, beatOf } from '../src/sim/beat.js';
import { makeBuild, fusionState, fusionTick, cast } from '../src/sim/fusion.js';

const basic = id => makeBuild(id, 0, null), B = makeBuild('tb', 1, [basic('imp'), basic('crab')]);       // a Fang, then an earth Fang from where it bit
const mk = beat => { const g = new Game(5, { mode: 'run', duelist: 'kael', offers: false, difficulty: 'easy', beat }); g.spawnAcc = -1e9; g.god = true; for (let i = 0; i < g.en.max; i++) g.en.alive[i] = 0;
  spawnEnemy(g, 'husk', { x: g.p.x + 2, z: g.p.z }); g.en.hp[g.lastSlot] = 1e6; g.grid.rebuild(g.en.max, g.en.x, g.en.z, g.en.alive); return g; };
const second = g => { cast(g, B, 0, g.p.x, g.p.y + 1, g.p.z, -1, 1, null); const L = fusionState(g).q.filter(v => v.kind === 'layer' && v.k === 1); assert.ok(L.length, 'the bite set off the second layer'); return L[0].t - g.t; };

test('without the beat clock a later layer waits the fixed time', () => {
  assert.ok(Math.abs(second(mk(false)) - FUSION.layerDelay) < 1e-9);
});

test('with the beat clock the second layer lands on the next eighth at least a quarter beat after the hit: the off-beat after a carrier on the beat', () => {
  const st = g => 60 / (g.beat.bpm * BEAT.sub);
  let g = mk(true); beatOf(g).pos = 8; assert.ok(Math.abs(second(g) - 2 * st(g)) < 1e-9, 'on the beat: half a beat on');
  g = mk(true); beatOf(g).pos = 10.5; assert.ok(Math.abs(second(g) - 1.5 * st(g)) < 1e-9, 'half a step past the off-beat: the next eighth a quarter beat on or more');
  g = mk(true); beatOf(g).pos = 9.2; assert.ok(Math.abs(second(g) - 2.8 * st(g)) < 1e-9, 'never sooner than a quarter beat');
});

test('a later layer that goes off tells the sound which layer of which attack it was (payload)', () => {
  const g = mk(false), got = [], em = g.emit.bind(g); g.emit = (ty, a, b, c, d) => { if (ty === 'payload') got.push([c, d]); return em(ty, a, b, c, d); };
  cast(g, B, 0, g.p.x, g.p.y + 1, g.p.z, -1, 1, null); for (let k = 0; k < 12; k++) { g.t += 1 / 60; fusionTick(g, 1 / 60); }
  assert.deepEqual(got[0], [1, 'tb']);
});
