// Regression (owner 29 Nov 2026): pressing B on the controller backed out of the game. On Android B falls back to the system Back.
// Before this guard nothing caught a Back, so every one left the page; these cases must never answer 'leave'.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decideBack, PAD_WINDOW, LEAVE_WINDOW } from '../src/core/backguard.js';

test('a Back that came with a pad press never leaves, in any mode', () => {
  for (const mode of ['play', 'pause', 'offer', 'start', 'dead']) {
    assert.equal(decideBack({ mode, now: 10, padSeen: 10 }), 'swallow', mode);
    assert.equal(decideBack({ mode, now: 10, padSeen: 10 - PAD_WINDOW + 0.01, armedAt: 9.5 }), 'swallow', mode + ' just released');
  }
});
test('the system Back while riding pauses, and on the pause screen resumes', () => {
  assert.equal(decideBack({ mode: 'play', now: 10, padSeen: 2 }), 'pause');
  assert.equal(decideBack({ mode: 'pause', now: 10 }), 'resume');
});
test('a menu with a back control steps back one screen; a locked offer is kept', () => {
  assert.equal(decideBack({ mode: 'start', now: 10, canStepBack: true }), 'menu');
  assert.equal(decideBack({ mode: 'offer', now: 10, canStepBack: true }), 'menu');
  assert.equal(decideBack({ mode: 'offer', now: 10, canStepBack: false, armedAt: 9.9 }), 'swallow');
});
test('the main menu leaves only on a second Back inside the window', () => {
  assert.equal(decideBack({ mode: 'start', now: 10 }), 'arm');
  assert.equal(decideBack({ mode: 'start', now: 11, armedAt: 10 }), 'leave');
  assert.equal(decideBack({ mode: 'start', now: 10 + LEAVE_WINDOW + 0.1, armedAt: 10 }), 'arm');
});
