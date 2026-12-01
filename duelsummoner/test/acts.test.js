// Difficulty sets the acts of a run (Bible GAME-05, RUN-23): Easy is the morning; Medium the morning and the evening; Hard all three, then the sky arena.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { stagesFor, actsFor, STAGES } from '../src/data/stages.js';
import { jumpToStage } from '../src/sim/stages.js';
import { skyFor } from '../src/sim/sky.js';
import { defaultMeta, simMeta } from '../src/core/meta.js';

test('acts by difficulty: one, two, three, in every run flow; Quick Duel is one stage; the old stage ladder cuts nothing', () => {
  assert.deepEqual(['easy', 'medium', 'hard'].map(actsFor), [1, 2, 3]);
  for (const big of [false, true]) assert.deepEqual(['easy', 'medium', 'hard'].map(d => stagesFor('run', big, d).map(s => s.id)), [STAGES.slice(0, 1), STAGES.slice(0, 2), STAGES].map(L => L.map(s => s.id)));
  assert.equal(stagesFor('quick', false, 'hard').length, 1);
  const flows = [{}, { terrain: 'open' }, { terrain: 'open', flow: 'v2' }, { terrain: 'open', flow: 'v2', plan: true, theme: 'desert' }];
  for (const f of flows) for (const [d, n] of [['easy', 1], ['medium', 2], ['hard', 3]]) {
    const m = defaultMeta(); m.stagesOpen = d === 'easy' ? 3 : 1;       // the save's old ladder says otherwise: the difficulty wins
    const g = new Game(11, Object.assign({ mode: 'run', duelist: 'kael', offers: false, difficulty: d, meta: simMeta(m) }, f));
    assert.equal(g.stages.length, n, d + ' ' + JSON.stringify(f)); assert.equal(skyFor(g), d === 'hard', 'only Hard ends in the sky arena');
  }
  assert.equal(new Game(11, { mode: 'run', duelist: 'kael', offers: false }).stages.length, 2, 'no difficulty named is Medium');
});
test('acts by difficulty: the last act of the difficulty is the last stage of the run; a tool may still jump past it', () => {
  const g = new Game(12, { mode: 'run', duelist: 'kael', offers: false, difficulty: 'easy', terrain: 'open', flow: 'v2' });
  assert.equal(g.stage, g.stages.length - 1, 'on Easy the morning is the whole run');
  jumpToStage(g, 2); assert.equal(g.stages.length, 3); assert.equal(g.stageSpec.id, STAGES[2].id);
  assert.equal(new Game(12, { mode: 'run', duelist: 'kael', offers: false, difficulty: 'easy', acts: 3 }).stages.length, 3, 'opts.acts: a set count for tools and tests');
});
