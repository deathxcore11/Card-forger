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

// 1 Dec, the owner's desk: a USB microphone that shows up as a HID "gamepad" was named as the controller, hid the touch layer and could steer.
test('a device that is no controller (a microphone or headset shown as a gamepad) is never a pad', async () => {
  const { realPad } = await import('../src/core/appbridge.js'); const btn = n => Array.from({ length: n }, () => ({ pressed: false, value: 0 }));
  assert.equal(realPad({ id: 'USB microphone', connected: true, mapping: '', buttons: btn(3), axes: [] }), false);
  assert.equal(realPad({ id: 'Headset', connected: true, mapping: '', buttons: btn(11), axes: [0, 0] }), false);
  assert.equal(realPad({ id: 'Xbox', connected: true, mapping: 'standard', buttons: btn(17), axes: [0, 0, 0, 0] }), true);
  assert.equal(realPad({ id: 'Old pad', connected: true, mapping: '', buttons: btn(12), axes: [0, 0, 0, 0] }), true);
  const nav = Object.getOwnPropertyDescriptor(globalThis, 'navigator'); Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { userAgent: 'desktop', getGamepads: () => [{ id: 'USB microphone', index: 0, connected: true, mapping: '', buttons: [{ pressed: true, value: 1 }, { pressed: false, value: 0 }], axes: [] }] } });
  try { assert.equal(allPads().filter(p => p !== bridgePad).length, 0, 'the microphone is not among the pads the game reads, even with its button held'); } finally { if (nav) Object.defineProperty(globalThis, 'navigator', nav); else delete globalThis.navigator; }
});
