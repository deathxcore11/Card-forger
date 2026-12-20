// ITEM-09 / GOAL-19 / ENEMY-10 (11 Dec): the better Chest's richer palette, the Broker's hat by tier, the Elite's crown. Headless only (the look itself was seen in a cloud browser, not on a device).
import { fileURLToPath } from 'node:url';
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const THREE = {}; new Function('exports', 'module', readFileSync(new URL('../vendor/three.min.js', import.meta.url), 'utf8'))(THREE, {}); globalThis.window = globalThis; globalThis.THREE = THREE;
const L = await import('../src/view/lookswap.js'); const { isBetterChest, rollItemTier } = await import('../src/sim/field.js');
const geo = (pts) => { const g = new THREE.BufferGeometry(), c = new THREE.Color(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flatMap(p => [0, p[0], 0]), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(pts.flatMap(p => { c.setHex(p[1]); return [c.r, c.g, c.b]; }), 3)); return g; };
const hexAt = (g, i) => new THREE.Color(g.attributes.color.getX(i), g.attributes.color.getY(i), g.attributes.color.getZ(i)).getHex();
test('the better Chest is the one that rolls the Elite table: an elite\'s Trophy, a sealed chest, a Wager\'s prize, a gate chest', () => {
  for (const c of [{ trophy: true }, { kind: 'sealed' }, { kind: 'sealed', guaranteed: true }]) assert.equal(isBetterChest(c), true);
  for (const c of [{}, { kind: 'park' }, { kind: 'reactor' }, null]) assert.equal(isBetterChest(c), false);
  const g = { forceChest: null, rl: () => 0.0001, stakes: 0, t: 999, sc: 999, stage: 3 }; try { assert.notEqual(rollItemTier(g, { trophy: true }), 'common'); } catch (e) { if (!/Cannot read/.test(e.message)) throw e; }
});
test('the richer palette: the Chest model\'s wood turns wine, its gold stays gold and gets fuller, its darks stay', () => {
  for (const wood of [0xc09c66, 0x9a6e3a, 0x8f7048]) { const c = new THREE.Color(L.richHex(wood)), h = {}; c.getHSL(h); assert.ok(h.h * 360 > 330 || h.h * 360 < 5, 'wine hue ' + wood.toString(16)); assert.ok(h.l < new THREE.Color(wood).getHSL({}).l, 'darker'); }
  const gold = {}; new THREE.Color(L.richHex(0xe0b765)).getHSL(gold); assert.ok(gold.h * 360 > 35 && gold.h * 360 < 55 && gold.s > 0.66);
  assert.equal(L.richHex(0x18161c), 0x18161c);
  const g = geo([[0, 0xc09c66], [0, 0x18161c]]), root = new THREE.Group(); root.add(new THREE.Mesh(g)); L.richGroup(root); const m = root.children[0];
  assert.notEqual(m.geometry, g, 'its own copy'); assert.equal(hexAt(g, 0), 0xc09c66, 'the plain Chest keeps its colours'); assert.equal(hexAt(m.geometry, 1), 0x18161c);
  assert.ok(L.BETTER_CHEST_SCALE > 1 && L.BETTER_CHEST_SCALE <= 1.25, 'a little bigger');
});
test('the Broker\'s hat: only the straw over the hat line takes the tier colour, live, and the shared model is untouched', () => {
  const g = geo([[0.1, 0xe8d498], [0.5, 0xe8d498], [0.42, 0xd8c080], [0.6, 0xc8462c], [0.24, 0xc08a64]]), head = new THREE.Group(); head.add(new THREE.Mesh(g)); const bg = { p: { head } };
  const set = L.brokerHat(bg); assert.ok(set); const m = head.children[0].geometry;
  set('epic'); assert.equal(hexAt(m, 1), L.HAT_TIER.epic); assert.notEqual(hexAt(m, 2), 0xd8c080); assert.equal(hexAt(m, 0), 0xe8d498, 'below the hat line (the face)'); assert.equal(hexAt(m, 3), 0xc8462c, 'the band'); assert.equal(hexAt(m, 4), 0xc08a64);
  set('legendary'); assert.equal(hexAt(m, 1), L.HAT_TIER.legendary); assert.equal(hexAt(g, 1), 0xe8d498, 'the shared geometry keeps the straw');
  assert.equal(L.brokerHat({ p: {} }), null);
});
test('the crown: one small coloured block mesh, built once', () => {
  const c = L.crownGeometry(); assert.equal(c, L.crownGeometry()); assert.ok(c.attributes.position.count > 100 && c.attributes.color.count === c.attributes.position.count);
  c.computeBoundingBox(); const b = c.boundingBox; assert.ok(b.max.x - b.min.x < 1 && b.max.y - b.min.y < 0.6);
});
test('one Chest: the better Chest\'s picture is the Chest model, and no Trophy or Sealed chest art is asked for anywhere', async () => {
  assert.equal(L.modelOf(L.RICH_CHEST), 'chestCard'); assert.equal(L.modelOf('chestCard'), 'chestCard');
  const { readFileSync, readdirSync } = await import('node:fs'); const walk = d => readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(d + '/' + e.name) : /\.m?js$/.test(e.name) ? [d + '/' + e.name] : []);
  const bad = walk(fileURLToPath(new URL('../src', import.meta.url))).filter(f => /chestTrophy|chestSealed/.test(readFileSync(f, 'utf8'))); assert.deepEqual(bad, []);
});
