// The Options screen (owner 29 Nov 2026: "Make the settings actually work in the game", "Do not make up stuff").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { OPTIONS, OPT_TABS, optionsFor, getOpt, setOpt, stepOpt, pressOpt, resetTab } from '../src/ui/options.js';
import { defaultFor } from '../src/ui/settings-schema.js';

const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), audio = readFileSync(new URL('../src/view/audio.js', import.meta.url), 'utf8');

test('three tabs, and every key a row writes is one the game reads', () => {
  assert.deepEqual(OPT_TABS, ['controls', 'sound', 'visual']);
  for (const o of OPTIONS) for (const k of o.keys) {
    const disk = k === 'camShake' ? 'shake' : k;
    const read = new RegExp("V\\('" + k + "'|s\\." + disk + "\\b|settings\\." + disk + "\\b").test(main) || new RegExp("'" + k + "'").test(audio);
    assert.ok(read, o.id + ' writes ' + k + ', which nothing reads');
  }
});
test('regression: Frame rate is stored where the game reads it (the old screen wrote fpsCap, which nothing reads)', () => {
  const s = { fpsCap: 60 };
  assert.equal(getOpt(s, 'frameRate', { cls: 'thor' }), 120, 'shows what the Thor really runs at');
  setOpt(s, 'frameRate', { cls: 'thor' }, 60); assert.equal(s.frameRate, 60);
  assert.match(main, /s\.frameRate !== undefined \? s\.frameRate/);
});
test('the volumes show the level the game plays when a slider was never moved', () => {
  for (const k of ['volBattle', 'volWorld', 'volRewards', 'volInterface', 'volMusic']) assert.equal(defaultFor(k, 'pc'), 70, k);
  assert.match(audio, /v\(SLIDER\[b\], 70\)/); assert.equal(defaultFor('volMaster', 'pc'), 80); assert.match(audio, /v\('volMaster', 80\)/);
});
test('merged rows write all their keys: camera speed, invert camera, effects', () => {
  const s = {}, c = { cls: 'pc', input: 'keys' };
  setOpt(s, 'camSpeed', c, 8); assert.deepEqual([s.lookSpeed, s.dragLook, s.mouseLook], [8, 8, 8]);
  setOpt(s, 'invertCam', c, 'vertical'); assert.equal(s.invertLook, 'vertical'); assert.equal(s.invertMouse, true);
  setOpt(s, 'invertCam', c, 'horizontal'); assert.equal(s.invertMouse, undefined, 'the mouse flips up and down only, so Left and right leaves it at its default');
  setOpt(s, 'volEffects', c, 40); assert.deepEqual([s.volBattle, s.volWorld, s.volRewards], [40, 40, 40]);
  assert.equal(getOpt(s, 'volEffects', c), 40);
});
test('left and right step and stop at the ends; A flips a switch and wraps a list', () => {
  const s = {}, c = { cls: 'thor', input: 'pad' };
  assert.equal(stepOpt(s, 'fov', c, 1), 105); assert.equal(s.fov, 105);
  s.fov = 115; assert.equal(stepOpt(s, 'fov', c, 1), 115);
  assert.equal(stepOpt(s, 'detail', c, 1), 'high', 'High is the end');
  assert.equal(pressOpt(s, 'reduceMotion', c), true); assert.equal(pressOpt(s, 'reduceMotion', c), false);
  s.damageNumbers = 'all'; assert.equal(pressOpt(s, 'damageNumbers', c), 'off');
});
test('rows for things you do not have stay hidden', () => {
  const ids = (t, c) => optionsFor(t, c).map(o => o.id);
  assert.ok(!ids('controls', { cls: 'pc', pad: false }).includes('vibration'));
  assert.ok(ids('controls', { cls: 'pc', pad: true }).includes('glyphs'));
  assert.ok(ids('controls', { cls: 'thor' }).includes('vibration'), 'the Thor has its own pad');
  assert.ok(ids('controls', { cls: 'phone' }).includes('rideHelpers') && !ids('controls', { cls: 'thor' }).includes('rideHelpers'));
  assert.equal(ids('sound', { cls: 'pc' }).length, 4); assert.equal(ids('visual', { cls: 'pc' }).length, 8);       /* Effects joined on 5 Dec */
});
test('Defaults puts back only the tab it is on', () => {
  const s = { fov: 90, shake: 20, volMusic: 30, lookSpeed: 9 }, c = { cls: 'pc' };
  resetTab(s, 'visual', c); assert.equal(s.fov, 100); assert.equal(s.shake, 80); assert.equal(s.volMusic, 30); assert.equal(s.lookSpeed, 9);
  resetTab(s, 'controls', c); assert.equal(s.lookSpeed, undefined);
});
