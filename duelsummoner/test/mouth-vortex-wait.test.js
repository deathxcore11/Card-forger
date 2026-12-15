// The run's opening (review desk item 5, 14 Dec): the menu draws the duelist's face, so the face model was often in before the opening's vortex data,
// and buildMouth gave up (no vortex) on the first frame: the opening was dropped and the run started plain. The opening now waits for the vortex as it
// waits for the face, and the vortex loads with the menu.
import test from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), intro = readFileSync(new URL('../src/view/mouthintro.js', import.meta.url), 'utf8');

test('the opening waits for the vortex data as well as the face before it builds the mouth', () => {
  assert.match(intro, /export const vortexReady = \(\) =>/);
  const wait = main.match(/if \(!M \|\|([^{]*)\) \{ if \(I\.wait >/); assert.ok(wait, 'the wait line'); assert.match(wait[1], /!vortexReady\(\)/);
});

test('the vortex data loads with the menu, not only when a run starts', () => {
  assert.match(main, /\nif \(RUN_OPEN\) loadVortex\(\);/);
});
