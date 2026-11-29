import { test } from 'node:test';
import assert from 'node:assert/strict';
import { padToCommand, padFamily, faceLabel, BTN } from '../src/core/padmap.js';
import { quantise, decode } from '../src/sim/input.js';
// the controller map (owner 29 Nov: the skate layout he sent, context-sensitive action button, controller-first)
const pad = (down, axes) => ({ id: 'test', buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i), value: down.includes(i) ? 1 : 0 })), axes: axes || [0, 0, 0, 0] });
const kb = () => ({ f: 0, r: 0, yaw: 0, jump: false, dash: false, slide: false, use: false, hold: false, kb: true });
const ride = (down, near, was) => padToCommand(pad(down), kb(), { riding: true, layout: 'classic', actionNear: !!near, was: was || {} });

test('pad on the card: bottom ollie, left flip, right grab, top grind, L1/R1 spin, L2 revert, R2 boost, R3 special', () => {
  assert.ok(ride([BTN.BOTTOM]).jump); assert.ok(ride([BTN.LEFT]).flip); assert.ok(ride([BTN.RIGHT]).grab); assert.ok(ride([BTN.TOP]).grind);
  assert.equal(ride([BTN.L1]).spin, -1); assert.equal(ride([BTN.R1]).spin, 1); assert.ok(ride([BTN.L2]).revert); assert.ok(ride([BTN.R3]).special);
  const b = ride([BTN.R2]); assert.ok(b.dash && b.kb, 'R2 is the boost (dash with kb), never a flip');
  const left = ride([BTN.LEFT]); assert.ok(!left.dash, 'the flip button does not boost');
});

test('pad: L1 and R1 together are the special, not a spin', () => { const c = ride([BTN.L1, BTN.R1]); assert.ok(c.special); assert.ok(!c.spin); });

test('pad: the top button acts when something here answers it (one press, held for gates), and grinds when nothing does', () => {
  const was = {}; let c = ride([BTN.TOP], true, was); assert.ok(c.use && c.hold && !c.grind, 'acts');
  c = ride([BTN.TOP], true, was); assert.ok(!c.use && c.hold, 'held: no second press'); c = ride([], true, was); assert.ok(!c.use && !c.hold);
  c = ride([BTN.TOP], false, {}); assert.ok(c.grind && !c.use, 'grinds');
});

test('pad: the command survives the sim input record (every riding bit reaches the sim)', () => {
  for (const [b, k] of [[BTN.BOTTOM, 'jump'], [BTN.LEFT, 'flip'], [BTN.RIGHT, 'grab'], [BTN.TOP, 'grind'], [BTN.L2, 'revert'], [BTN.R3, 'special']]) { const d = decode(quantise(ride([b]))); assert.ok(d[k], k + ' reaches the sim'); }
  const d = decode(quantise(ride([BTN.R2]))); assert.ok(d.dash && d.kb, 'boost reaches the sim');
});

test('pad: triggers count from half pressure; sticks have a dead zone', () => {
  const p = pad([]); p.buttons[BTN.R2] = { pressed: false, value: 0.6 }; assert.ok(padToCommand(p, kb(), { riding: true }).dash);
  const q = pad([], [0.1, -0.9, 0, 0]); const c = padToCommand(q, kb(), { riding: true }); assert.equal(c.r, 0); assert.ok(c.f > 0.8);
});

test('pad: face marks follow the pad family by position', () => {
  assert.equal(padFamily('DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)'), 'ps'); assert.equal(padFamily('Pro Controller (Vendor: 057e)'), 'nin'); assert.equal(padFamily('Xbox Wireless Controller'), 'xbox'); assert.equal(padFamily(''), 'xbox');
  assert.equal(faceLabel('ps', 3), '△'); assert.equal(faceLabel('xbox', 3), 'Y'); assert.equal(faceLabel('nin', 3), 'X'); assert.equal(faceLabel('ps', 0), '✕');
});

test('pad in hand: with two pads connected, the prompts follow the one last used', async () => {
  const { pickPad } = await import('../src/core/padnav.js');
  const thor = { ...pad([]), id: 'AYN Thor gamepad', index: 0, connected: true }, ds = { ...pad([]), id: 'DualSense Wireless Controller Vendor: 054c', index: 1, connected: true };
  assert.equal(pickPad([thor, ds]).index, 0, 'before any input: the first');
  ds.buttons[BTN.BOTTOM].pressed = true; assert.equal(pickPad([thor, ds]).index, 1, 'the DualSense pressed'); ds.buttons[BTN.BOTTOM].pressed = false;
  assert.equal(pickPad([thor, ds]).index, 1, 'stays with the pad in hand while idle');
  thor.axes = [0, -0.9, 0, 0]; assert.equal(pickPad([thor, ds]).index, 0, 'back to the Thor when its stick moves');
});

test('pad: Settings, Button glyphs overrides the detected marks', async () => {
  const { marksFor } = await import('../src/core/padmap.js');
  assert.equal(marksFor('Xbox Wireless Controller', 'shapes'), 'ps'); assert.equal(marksFor('054c', 'letters'), 'xbox'); assert.equal(marksFor('054c', 'auto'), 'ps'); assert.equal(faceLabel(marksFor('', 'plain'), 3), 'North');
});
