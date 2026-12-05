// Effects opacity (the 5 Dec plan, preview approved 5 Dec): a Visual row, default Auto, that fades only your own summons' effects.
import test from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FX_OPACITY, fxAutoK, fxOpacityK } from '../src/data/fxopacity.js';
import { OPT_BY_ID, getOpt, setOpt } from '../src/ui/options.js';
import { ROWS, defaultFor } from '../src/ui/settings-schema.js';
import { optFromSettings, applyOpt } from '../src/ui/dsui-map.js';
const src = f => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');

test('Auto: full strength up to 40 own effects, then down to 45% at 200 and no lower', () => {
  assert.equal(fxAutoK(0), 1); assert.equal(fxAutoK(40), 1); assert.ok(Math.abs(fxAutoK(120) - 0.725) < 1e-9); assert.equal(fxAutoK(200), 0.45); assert.equal(fxAutoK(5000), 0.45);
  for (let n = 0; n < 300; n += 10) assert.ok(fxAutoK(n + 10) <= fxAutoK(n), 'it never brightens as effects pile up');
  assert.equal(fxOpacityK('auto', 300), 0.45); assert.equal(fxOpacityK(100, 300), 1); assert.equal(fxOpacityK(25, 0), 0.25); assert.equal(fxOpacityK(50, 999), 0.5);
});

test('the row: Visual tab, Auto by default on every device, the five choices, and it round-trips through the save', () => {
  const o = OPT_BY_ID.fxOpacity; assert.equal(o.tab, 'visual'); assert.deepEqual(o.choices, FX_OPACITY.choices); assert.deepEqual(o.labels, FX_OPACITY.labels);
  const R = ROWS.find(r => r.id === 'fxOpacity'); assert.ok(R); for (const cls of ['phone', 'thor', 'portal', 'pc']) assert.equal(defaultFor('fxOpacity', cls), 'auto');
  const s = {}; assert.equal(getOpt(s, 'fxOpacity', { cls: 'pc' }), 'auto'); setOpt(s, 'fxOpacity', { cls: 'pc' }, 50); assert.equal(s.fxOpacity, 50); setOpt(s, 'fxOpacity', { cls: 'pc' }, 'auto'); assert.equal(s.fxOpacity, undefined, 'the default is not stored');
});

test('the Options screen the player sees (the kit) reads and writes the same setting', () => {
  const s = {}; assert.equal(optFromSettings(s, k => defaultFor(k, 'pc')).fxop, 0, 'Auto');
  assert.equal(applyOpt(s, 'fxop=3'), true); assert.equal(s.fxOpacity, 50); assert.equal(optFromSettings(s).fxop, 3);
  assert.match(src('ui/kit/dsui-screens.js'), /\['fxop', 'Effects', \['Auto', '100%', '75%', '50%', '25%'\]/);
});

test('only the own-effect draw fades: boss tells, warnings and rails never read it, and the game applies the setting', () => {
  const own = src('view/ownfx.js'); assert.match(own, /if \(bay >= uOp\) discard;/); assert.match(own, /vKeep \* vFade \* uOp/); assert.match(own, /Owner tags \(0 player, 1 enemy, 2 world\): only owner 0 comes here/);
  for (const f of ['view/actors.js', 'view/fx.js', 'view/minimap.js']) assert.ok(!/uOp|fxOpacity/.test(src(f)), f + ' never reads it');
  assert.match(src('main.js'), /actors\.own\.setOpacity\(V\('fxOpacity', 'auto'\)\)/);
});
