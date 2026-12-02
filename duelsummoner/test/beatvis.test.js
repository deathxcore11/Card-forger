import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SUN, sunPulse, sunEnvelope, flowFull, MUFFLE, muffleWanted, muffleTarget, muffleFreqAt, bounceAt, bounceMs } from '../src/view/beatvis.js';
// the music in the picture (owner, 2 Dec): no world-wide beat look; the sky's light swells by Flow and speed; the music is muffled under an offer or the pause screen

test('beatvis: the sun is still at rest on an empty Flow meter, whatever the beat', () => {
  for (let ph = 0; ph < 1; ph += 0.05) assert.equal(sunPulse(ph, flowFull(1), 0, false), 0);
});

test('beatvis: the sun swells on the beat and at most SUN.max at full Flow and top speed', () => {
  const top = sunPulse(0, flowFull(5), SUN.top, false); assert.ok(Math.abs(top - SUN.max) < 1e-12, 'full: ' + top);
  assert.ok(SUN.max <= 0.15, 'a small swell, not a flash');
  let hi = 0; for (let ph = 0; ph < 1; ph += 0.01) for (const st of [1, 2, 3, 4, 5]) for (const sp of [0, 10, 26, 40]) hi = Math.max(hi, sunPulse(ph, flowFull(st), sp, false));
  assert.ok(hi <= SUN.max + 1e-12, 'never above max: ' + hi);
  assert.ok(sunPulse(0.5, 1, 30, false) < 1e-12, 'off the beat it is back to nothing');
});

test('beatvis: the swell grows with Flow and with speed', () => {
  const a = sunPulse(0, flowFull(2), 0, false), b = sunPulse(0, flowFull(4), 0, false), c = sunPulse(0, flowFull(4), 20, false);
  assert.ok(a > 0 && b > a && c > b, [a, b, c].join(' '));
  assert.ok(sunPulse(0, 0, 13, false) > 0, 'speed alone counts');
  assert.ok(sunPulse(0, 1, 0, false) > 0, 'a full meter alone counts');
});

test('beatvis: reduce motion or reduce flashing holds the sun still', () => {
  assert.equal(sunPulse(0, 1, 30, true), 0);
});

test('beatvis: the envelope eases in and out (no step bigger than a frame can show)', () => {
  assert.equal(sunEnvelope(0), 1); assert.ok(sunEnvelope(0.5) < 1e-12);
  for (let ph = 0; ph < 1; ph += 0.01) assert.ok(Math.abs(sunEnvelope(ph + 0.01) - sunEnvelope(ph)) < 0.05);
});

test('beatvis: the muffle is on under an offer and the pause screen, off everywhere else', () => {
  assert.equal(muffleWanted('offer'), true); assert.equal(muffleWanted('pause'), true);
  for (const m of ['play', 'start', 'dead', undefined]) assert.equal(muffleWanted(m), false, String(m));
});

test('beatvis: muffle on and off: the low-pass and the gain, ramped over about 300 ms', () => {
  const on = muffleTarget(true), off = muffleTarget(false);
  assert.ok(on.freq < 1000 && off.freq >= 18000, 'muffled under 1 kHz, open at the top of hearing');
  assert.ok(on.gain < off.gain && on.gain >= 0.6, 'a little quieter, not silent');
  assert.ok(MUFFLE.ramp >= 0.25 && MUFFLE.ramp <= 0.35);
  // in: from open to shut, halfway is between, the end is shut; out is the same the other way
  assert.equal(muffleFreqAt(off.freq, on.freq, 0), off.freq);
  const mid = muffleFreqAt(off.freq, on.freq, MUFFLE.ramp / 2); assert.ok(mid < off.freq && mid > on.freq);
  assert.ok(Math.abs(muffleFreqAt(off.freq, on.freq, MUFFLE.ramp) - on.freq) < 1e-6);
  assert.ok(Math.abs(muffleFreqAt(on.freq, off.freq, 5) - off.freq) < 1e-6);
});

test('beatvis: the offer bounce lifts and lands inside a beat', () => {
  assert.equal(bounceAt(0), 0); assert.ok(Math.abs(bounceAt(0.3) - 1) < 1e-12); assert.ok(bounceAt(1) < 1e-12);
  for (const bpm of [84, 96, 102, 113, 180]) assert.ok(bounceMs(bpm) <= 0.7 * 60000 / bpm + 1e-9 && bounceMs(bpm) <= 380);
});

test('beatvis: the world-wide beat look is gone from the post pass and the world (only the UI keeps --beat)', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  for (const w of ['uBeat', 'uLit', 'uRip', 'heatNow', 'ledBegin', 'juice.led(']) assert.ok(!main.includes(w), 'main.js still has ' + w);
  const juice = readFileSync(new URL('../src/view/juice.js', import.meta.url), 'utf8');
  assert.ok(!/ledBegin|pulse/.test(juice), 'juice.js keeps no beat');
  assert.ok(main.includes("setProperty('--beat'"), 'the UI keeps its beat');
});

test('beatvis: every uniform the post pass mist reads is still declared by the post pass', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), gfx = readFileSync(new URL('../src/view/groundfx.js', import.meta.url), 'utf8');
  const mist = /export const MIST_GLSL = '([^']*)'/.exec(gfx)[1], used = new Set(mist.match(/\bu[A-Z]\w*/g));
  for (const u of used) assert.ok(new RegExp('uniform \\w+ ' + u + ';').test(main), u + ' is read by MIST_GLSL but not declared in the blit shader');
});
