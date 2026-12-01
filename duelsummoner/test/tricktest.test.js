// The trick test hooks (src/view/tricktest.js): read from the address only, every id maps to a trick name the sim really emits, and each line is the move, a dot, its input.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TRICKS, parseTrickTest, trickLine, trickHit } from '../src/view/tricktest.js';
import { FLIPS, GRABS, GRINDS, SPECIALS } from '../src/sim/ride.js';

test('trick=<id> and special=inf are read from the query or the hash, and nothing else turns them on', () => {
  assert.deepEqual(parseTrickTest('', ''), { trick: null, special: false }); assert.deepEqual(parseTrickTest('?test=test-park&debug=1', '#test=test-park'), { trick: null, special: false });
  assert.deepEqual(parseTrickTest('?test=test-park&trick=flip-left', ''), { trick: 'flip-left', special: false }); assert.deepEqual(parseTrickTest('', '#test=test-park&trick=grind-side&special=inf'), { trick: 'grind-side', special: true });
  assert.deepEqual(parseTrickTest('?special=inf', ''), { trick: null, special: true }); assert.deepEqual(parseTrickTest('?trick=no-such-move&special=infinite', ''), { trick: null, special: false });
});

test('every id is there, names a trick the sim emits, and its line is the name, a dot, the input', () => {
  const ids = ['flip-up', 'flip-right', 'flip-down', 'flip-left', 'flip-double', 'grab-up', 'grab-right', 'grab-down', 'grab-left', 'grind-none', 'grind-up', 'grind-down', 'grind-side', 'move-manual', 'move-revert', 'move-spin', 'move-wallride', 'move-wallplant', 'move-slamdrop', 'move-powerslide', 'special-flip', 'special-grab', 'special-grind'];
  assert.deepEqual(Object.keys(TRICKS).sort(), ids.slice().sort());
  const src = readFileSync(new URL('../src/sim/ride.js', import.meta.url), 'utf8'), known = new Set([...FLIPS, ...GRABS, ...GRINDS, ...Object.values(SPECIALS)]);
  for (const id of ids) { const T = TRICKS[id], emitted = id === 'move-spin' ? "' Spin'" : "'" + T.name + "'"; assert.ok(known.has(T.name) || src.includes(emitted), id + ': the sim emits ' + T.name);
    assert.ok(trickHit(id, id === 'move-spin' ? '360 Spin' : T.name), id + ' registers on its own name'); assert.ok(!trickHit(id, 'Lip Air'), id + ' does not register on another move');
    for (const touch of [false, true]) { const line = trickLine(id, touch); assert.ok(line.startsWith(T.name + ' · ') && line.length > T.name.length + 6 && !line.includes('\n'), id + ': ' + line); } }
  assert.deepEqual(['flip-up', 'flip-right', 'flip-down', 'flip-left', 'flip-double'].map(i => TRICKS[i].name), FLIPS); assert.deepEqual(['grab-up', 'grab-right', 'grab-down', 'grab-left'].map(i => TRICKS[i].name), GRABS);
  assert.deepEqual(['grind-none', 'grind-up', 'grind-down', 'grind-side'].map(i => TRICKS[i].name), GRINDS); assert.deepEqual(['special-flip', 'special-grab', 'special-grind'].map(i => TRICKS[i].name), [SPECIALS.flip, SPECIALS.grab, SPECIALS.grind]);
});
