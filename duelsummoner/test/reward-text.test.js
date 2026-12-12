import test from 'node:test'; import assert from 'node:assert/strict';
import { rewardText } from '../src/core/rewardText.js';
import { defaultMeta, closestQuests } from '../src/core/meta.js';
// regression (qa/regression-log.md, 12 Dec): after three runs the Straw feat is among the closest tasks, and its reward words threw (DUELIST_INFO knew only
// four duelists), which blanked the Deck Box and Quests
test('reward words: a feat that gives any duelist of the cast names them, and the closest tasks after three runs all read', () => {
  assert.equal(rewardText({ duelist: 'straw' }), 'Unlocks duelist: Straw');
  const m = defaultMeta(); m.totals.runs = 3; m.best.timeSurvived = 200;
  for (const { q } of closestQuests(m, 12)) assert.equal(typeof rewardText(q.reward), 'string', q.id);
});
