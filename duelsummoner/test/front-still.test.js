// duelist select holds still (owner, 14 Dec: the rider "is not centered ... and in view", it drifted left and right): the camera does not wander there, and the
// framing the screen asks for (frontState adj, set by main.js frameRider) moves the camera and its look target
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { frontState, frontStep, frontCam } from '../src/view/frontCam.js';

const settle = (F, name) => { for (let i = 0; i < 200; i++) frontStep(F, { name, duelist: 'wend' }, 0.05, true, () => true); return F; };

test('duelist select: the camera holds still over time', () => {
  const F = settle(frontState(), 'duelist'), a = frontCam(F, 0, 0, 0, 0, 0, false), b = frontCam(F, 0, 0, 0, 0, 13.7, false);
  for (const k of ['x', 'y', 'z', 'lx', 'ly', 'lz']) assert.ok(Math.abs(a[k] - b[k]) < 1e-9, k + ' moved ' + (b[k] - a[k]));
});

test('duelist select: the screen\'s framing moves the camera back and the look target', () => {
  const F = settle(frontState(), 'duelist'), a = frontCam(F, 0, 0, 0, 0, 0, false); F.adj = { k: 1.5, s: 0.4, l: 0.3 }; const b = frontCam(F, 0, 0, 0, 0, 0, false);
  assert.ok(Math.hypot(b.x, b.z) > Math.hypot(a.x, a.z) * 1.4, 'farther'); assert.ok(Math.abs(b.ly - a.ly - 0.3) < 1e-9, 'look target up');
});

test('the start screen still drifts slowly', () => {
  const F = settle(frontState(), 'start'), a = frontCam(F, 0, 0, 0, 0, 0, false), b = frontCam(F, 0, 0, 0, 0, 5, false);
  assert.ok(Math.abs(a.x - b.x) + Math.abs(a.z - b.z) > 1e-3);
});
