// The game inside the CardStashy app: the app's controller bridge and system Back (src/core/appbridge.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bridgePad, padPressBridge, padAxesBridge, allPads, installBridge } from '../src/core/appbridge.js';
import { firstPad, PadEdges } from '../src/core/padnav.js';

test('a bridged press and stick look like a standard pad to every reader', () => {
  assert.equal(allPads().includes(bridgePad), false, 'nothing until the app sends something');
  padPressBridge('a', 'down'); assert.equal(bridgePad.buttons[0].pressed, true); assert.equal(firstPad(), bridgePad);
  padPressBridge('a', 'up'); assert.equal(bridgePad.buttons[0].pressed, false);
  padAxesBridge(0.5, -2, 0, 1, 0.8, 0); assert.deepEqual(bridgePad.axes, [0.5, -1, 0, 1]); assert.equal(bridgePad.buttons[6].pressed, true); assert.equal(bridgePad.buttons[7].pressed, false);
  assert.equal(padPressBridge('nope', 'down'), false);
  padAxesBridge(0, 0, 0, 0, 0, 0);
  const E = new PadEdges(); padPressBridge('b', 'down'); assert.ok(E.poll(firstPad(), 1).includes('b'), 'the menus see B'); padPressBridge('b', 'up');
});
test('the pad maker the app names picks the button marks', async () => {
  const { padFamily } = await import('../src/core/padmap.js'); globalThis.window = globalThis.window || {};
  for (const k of ['xbox', 'ps', 'nin']) { window.DS_PAD = { kind: k }; allPads(); assert.equal(padFamily(bridgePad.id), k); }
  delete window.DS_PAD;
});
test('DS_BACK answers stay or leave, and never throws into the app', () => {
  globalThis.window = globalThis.window || {}; let next = 'pause';
  installBridge(() => next); assert.equal(window.DS_BACK(), 'stay'); next = 'leave'; assert.equal(window.DS_BACK(), 'leave');
  installBridge(() => { throw new Error('x'); }); assert.equal(window.DS_BACK(), 'stay');
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'); assert.match(main, /installBridge\(\(\) => systemBack\(false\)\)/);
});
