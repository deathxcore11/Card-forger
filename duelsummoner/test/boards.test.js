// The approved boards in the ride (Bible DUEL-10, DUEL-21, DUEL-22): the rider stands on the character's own board, the Common starter unless one is picked.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { boardSpec, boardsOf, boardsState } from '../src/view/boards.js';
import { epicCode } from '../src/view/sound-director.js';

test('without the board engine the ride card stays (no board is chosen)', () => {
  assert.equal(boardsState().state, 'idle'); assert.equal(boardsOf('kael'), null); assert.equal(boardSpec('kael', 3), null);
});
test('the board the main loop asks for: ?board=k or ?board=id, else the starter, and an Epic gets its shimmer code', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(main, /loadBoards\(\)\.then/); assert.match(main, /actors\.onBoard = id => SD\.board\(id\)/); assert.match(main, /loop: loopStart, preload[,}\s]/);
  assert.match(main, /SD\.board\(actors\._board3 \? actors\._board3\.id : null\)/, 'run start and restart set the shimmer again');
  assert.equal(epicCode('kael-10'), 'EP_KAEL_10'); assert.equal(epicCode('kael-1'), null); assert.equal(epicCode('doorwright-3'), 'EP_DOORWRIGHT_3');
});
