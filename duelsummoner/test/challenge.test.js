import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { challengeTick, challengeResult } from '../src/sim/challenge.js';
import { defaultMeta, applyRun, challengesOpen, huntOpen, hardWon } from '../src/core/meta.js';
import { flowOf } from '../src/sim/ride.js';
test('Flow Held: five minutes above the first step in a row; a fall starts it again', () => {
  const g = new Game(3, { mode: 'run', map: 'ruins', challenge: 'flow5' }); challengeTick(g, 0.01); assert.equal(g.challenge.id, 'flow5');
  flowOf(g).step = 2; challengeTick(g, 200); flowOf(g).step = 1; challengeTick(g, 1); assert.equal(g.challenge.v, 0); flowOf(g).step = 2; challengeTick(g, 300); assert.ok(g.challenge.done);
});
test('Untouched: done only on a win with no hit; Thousand Down: 1,000 kills before stage 1 ends', () => {
  let g = new Game(3, { mode: 'run', map: 'ruins', challenge: 'nohit' }); challengeTick(g, 0.01); g.won = true; assert.equal(challengeResult(g).done, true); g.hitsTaken = 1; assert.equal(challengeResult(g).done, false);
  g = new Game(3, { mode: 'run', map: 'ruins', challenge: 'kills1k' }); challengeTick(g, 0.01); g.kills = 1000; challengeTick(g, 0.01); assert.ok(g.challenge.done);
  g = new Game(3, { mode: 'run', map: 'ruins', challenge: 'kills1k' }); challengeTick(g, 0.01); g.kills = 999; g.stage = 1; challengeTick(g, 0.01); assert.ok(g.challenge.failed);
});
test('Challenges open after a Hard win; a done one is saved and counts; the hunt waits for all of them', () => {
  const m = defaultMeta(); assert.equal(challengesOpen(m, 'ruins'), false);
  m.maps['ruins:hard'] = { bestScore: 1, bestTime: 900, cleared: [] }; assert.ok(hardWon(m, 'ruins') && challengesOpen(m, 'ruins'));
  const ids = ['flow5', 'kills1k', 'nohit']; assert.equal(huntOpen(m, 'ruins', ids), false);
  for (const id of ids) applyRun(m, { map: 'ruins', difficulty: 'hard', mode: 'run', result: 'loss', stagesCleared: 0, tf: {}, challenge: { id, done: true } });
  assert.equal(m.totals.challenges, 3); assert.ok(huntOpen(m, 'ruins', ids));
});
