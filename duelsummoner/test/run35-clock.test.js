// RUN-35 (Randall, 1 Dec 3:22 PM ET): on the big desert the 3:00 elite stays, the two timed mini-bosses come at 5:00 and 8:00, the stage boss at 12:00.
// The build had them at 6:25 and 9:25 (3:00, 6:25, 9:25 on stages 1 and 2; 3:25, 7:10, 10:40 on stage 3) until 13 Dec.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STAGES_BIG } from '../src/data/stages.js';
import { Game } from '../src/sim/game.js';

test('every big-desert stage: elite first, mini bosses at 5:00 and 8:00, stage boss at the 12:00 clock end', () => {
  for (const S of STAGES_BIG) {
    const [el, a, b] = S.timeline;
    assert.equal(el.role, 'elite'); assert.ok(el.t <= 210, S.name + ' elite at ' + el.t);
    assert.equal(a.role, 'bossA'); assert.equal(a.t, 300, S.name + ' first mini boss at 5:00');
    assert.equal(b.role, 'bossB'); assert.equal(b.t, 480, S.name + ' second mini boss at 8:00');
    assert.equal(S.clock, 720, S.name + ' stage boss when the 12:00 clock ends');
  }
});

test('in a big flow v2 run the first mini boss is announced 5 s before 5:00 and arrives at 5:00', () => {
  const g = new Game(4711, { mode: 'run', duelist: 'wend', offers: false, terrain: 'open', difficulty: 'easy', flow: 'v2' }); g.god = true; g.spawnAcc = -1e9;
  assert.ok(g.flow2, 'flow v2 on the big desert');
  const seen = []; const drain = () => g.drainEvents((t, a, b, c, d) => { if (t === 'announce') seen.push(['announce', g.sc, d === null ? a : a]); });
  g.evState[0] = 2;       // the 3:00 elite is not under test
  const idle = { mx: 0, mz: 0, yaw: 0, buttons: 0, menu: 0 };
  g.sc = 294; for (let i = 0; i < 30; i++) { g.step(1 / 60, idle); drain(); }
  assert.equal(g.evState[1], 0, 'nothing before 4:55');
  g.sc = 295.2; g.step(1 / 60, idle); drain();
  assert.equal(g.evState[1], 1, 'announced at 4:55');
  g.sc = 300.1; g.step(1 / 60, idle); drain();
  assert.equal(g.evState[1], 2, 'arrived at 5:00');
  assert.ok(g.sp.some(s => s.alive && s.role === 'bossA'), 'the Sealed Warden is on the field');
  assert.equal(g.evState[2], 0, 'the second mini boss still waits for 8:00');
});
