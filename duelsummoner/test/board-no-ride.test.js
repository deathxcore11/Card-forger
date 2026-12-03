// The board drawer must leave early when there is no ride (a menu frame before a run): 46f390a put that early return
// behind a // comment, so actors.js read rd.heading of null and threw every such frame (found by the release thread's pad run, 3 Dec).
import { test } from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';

test('Actors._board returns early with no ride: the guard is code, not part of a comment', () => {
  const src = readFileSync(new URL('../src/view/actors.js', import.meta.url), 'utf8').split('\n');
  const line = src.find(l => l.includes('const G = this.boardG;'));
  assert.ok(line, 'the board line exists');
  const guard = line.indexOf('if (!rd) { this._blockRide(g, G, null); return; }'), cmt = line.indexOf('//');
  assert.ok(guard >= 0, 'the no-ride guard is on the board line');
  assert.ok(cmt < 0 || guard < cmt, 'the no-ride guard comes before any // comment on its line');
});
