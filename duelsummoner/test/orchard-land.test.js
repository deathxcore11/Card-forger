// Ashen Orchard as its own 3x3 (Randall 13 Dec): its palette is one of the game's map palettes, and its land steps down from the north row to the Kiln yard in the south.
// Headless only: nothing here has been ridden; no run uses the orchard plan yet.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compilePalette, paletteById, defaultPaletteFor, paletteIds } from '../src/gen/world/palette.js';
import { bandLevel, rowLevel } from '../src/gen/world/bands.js';
import { ORCHARD_PLAN, PLANS } from '../src/data/plans/index.js';
import { squarePlan } from '../src/sim/squares.js';
import { makeWorld } from '../src/gen/world/world.js';
import { resolveStyle } from '../src/gen/world/parkstyle.js';

test('orchard palette: the seed compiles clean, is built in and is the orchard map\'s default; the desert keeps its own', () => {
  const raw = JSON.parse(readFileSync(new URL('../tools/palette-seed/ashen-orchard.json', import.meta.url), 'utf8')), c = compilePalette(raw);
  assert.ok(c.ok, c.faults.join('; ')); assert.deepEqual(c.warn, []);
  assert.ok(paletteIds().includes('ashen-orchard') && paletteIds().includes('open-desert'));
  assert.equal(defaultPaletteFor('ashen-orchard'), paletteById('ashen-orchard')); assert.equal(defaultPaletteFor('desert'), paletteById('open-desert'));
  assert.equal(paletteById('ashen-orchard').map, 'ashen-orchard', 'the palette names the game\'s map id, so parkstyle matches it');
  const st = resolveStyle({ mat: 'sand', col: 'teal', trim: 'gold' }, 'ashen-orchard'); assert.deepEqual(st.warn, [], 'an orchard record styles in its own palette, not the desert\'s');
  assert.equal(st.tintC, paletteById('ashen-orchard').cols.teal); assert.notEqual(st.tintC, paletteById('open-desert').cols.teal);
  assert.deepEqual(Object.keys(paletteById('ashen-orchard').mats).sort(), Object.keys(paletteById('open-desert').mats).sort(), 'the same mat names as the desert');
});

test('orchard land: rows step 15 m each, north high to the Kiln in the south, in 5 m terraces, ramps run the whole band', () => {
  const B = ORCHARD_PLAN.land.bands;
  assert.equal(rowLevel(B, 0), 15); assert.equal(rowLevel(B, 1), 0); assert.equal(rowLevel(B, 2), -15);
  for (const x of [-1300, -500, 200, 1300]) { assert.equal(bandLevel(B, x, 896), 15); assert.equal(bandLevel(B, x, 0), 0); assert.equal(bandLevel(B, x, -896), -15); }
  const x = 200, lv = []; for (let z = 512; z >= -512; z -= 1) lv.push(bandLevel(B, x, z));
  for (let i = 1; i < lv.length; i++) assert.ok(lv[i] <= lv[i - 1] + 1e-9, 'never rises going south');
  const treads = new Set(lv.map(v => Math.round(v * 1000) / 1000).filter(v => Number.isInteger(v))); assert.deepEqual([...treads].sort((a, b) => a - b), [-15, -10, -5, 0, 5, 10, 15]);
  let steep = 0; for (let i = 1; i < lv.length; i++) steep = Math.max(steep, lv[i - 1] - lv[i]); assert.ok(steep > 2, 'a riser is a drop'); 
  let rmax = 0; for (let z = 512; z > 384; z -= 1) rmax = Math.max(rmax, bandLevel(B, 0, z) - bandLevel(B, 0, z - 1)); assert.ok(rmax < 0.2, 'the ramp lane at x = 0 has no step: ' + rmax);
});

test('orchard squares: a square sits on its row\'s terrace, the world reads the orchard land, the desert plan is left alone', () => {
  const rec = id => ({ id, name: id, map: 'ashen-orchard', A: 384, B: 384, ops: [['flat', -384, -384, 384, 384, 0, 8]], gates: [{ side: '-v', u: 0, v: -384, w: 16 }] });
  const S = squarePlan({ a: rec('oq-a'), b: rec('oq-b') }, { 1: 'a', 7: 'b' }, ORCHARD_PLAN); assert.deepEqual(S.faults, []);
  assert.deepEqual(S.placed.map(p => [p.slot, p.y]), [[1, 15], [7, -15]]); assert.equal(S.plan.map, 'ashen-orchard');
  const W = makeWorld(3, 0, { mapId: 'ashen-orchard', plan: true, planObj: ORCHARD_PLAN, landform: 'terraces' });
  assert.equal(W.planLand(300, 896) - W.planLand(300, 0), 15); assert.equal(W.planLand(300, 0) - W.planLand(300, -896), 15);
  assert.equal(PLANS['ashen-orchard'], ORCHARD_PLAN, 'a run on the orchard picks its plan by map id (14 Dec: the squares are in)');
});
