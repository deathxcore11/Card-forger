// MAP-31: the desert's 3 by 3 layout record. Headless only. Nothing is saved yet, so this proves the reader, not a ridden square.
import test from 'node:test'; import assert from 'node:assert/strict';
import { readLayout, placedSquares, slotCentre, slotAt, CELL, BAND, STEP } from '../src/data/layoutDesert.js';
import { PARK_FILES } from '../src/data/parks/index.js';

test('layout: the shipped record is empty, so the desert keeps today\'s rooms', () => { const r = placedSquares(1); assert.deepEqual(r.squares, []); assert.deepEqual(r.missing, []); });
test('layout: squares are 768 m with 128 m bands, nine slots in reading order, the hub in the middle', () => {
  assert.equal(STEP, 896); assert.deepEqual(slotCentre(4), { x: 0, z: 0 }); assert.deepEqual(slotCentre(0), { x: -896, z: -896 }); assert.deepEqual(slotCentre(8), { x: 896, z: 896 }); assert.deepEqual(slotCentre(5), { x: 896, z: 0 });
  for (let i = 0; i < 9; i++) { const c = slotCentre(i); assert.equal(slotAt(c.x, c.z), i); assert.equal(slotAt(c.x + CELL / 2 - 1, c.z), i); }
  assert.equal(slotAt(0, 1e5), -1); assert.equal(slotAt(-1e5, 0), -1);
});
test('layout: a record is read slot by slot; a wrong cell, a bad slot and a join between non-neighbours are said and left out', () => {
  const W = []; const L = readLayout({ cell: 512, band: 128, slots: ['a', null, 7, null, 'hub-1', null, null, '', 'z'], hubs: ['hub-1', 'hub-2', 'hub-2'], join: [[0, 1], [2, 3], [1, 4], [4, 5], 'x'] }, (k, m) => W.push(k));
  assert.deepEqual(L.slots, ['a', null, null, null, 'hub-1', null, null, null, 'z']); assert.deepEqual(L.hubs, ['hub-1', 'hub-2']); assert.deepEqual(L.join, [[0, 1], [1, 4], [4, 5]]);
  assert.deepEqual(W.sort(), ['cell', 'join', 'join', 'slot']);
});
test('layout: a filled slot builds only if its map is one of the game\'s parks; the hub deals one of its layouts by the seed', () => {
  const ids = PARK_FILES.desert.map(p => p.id), a = ids[0], b = ids[1];
  const r = placedSquares(5, { slots: [a, null, null, null, null, null, null, null, 'not-a-map'], hubs: [a, b] });
  assert.deepEqual(r.missing, [{ slot: 8, id: 'not-a-map' }]); assert.equal(r.squares.length, 2); assert.ok(r.squares.some(s => s.slot === 0 && s.id === a && s.x === -896 && !s.hub)); const hub = r.squares.find(s => s.hub); assert.ok(hub && [a, b].includes(hub.id) && hub.x === 0 && hub.z === 0);
  const seen = new Set(); for (let s = 1; s < 80; s++) seen.add(placedSquares(s, { hubs: [a, b] }).squares[0].id); assert.equal(seen.size, 2, 'both hub layouts are dealt over many seeds'); assert.equal(placedSquares(9, { hubs: [a, b] }).squares[0].id, placedSquares(9, { hubs: [a, b] }).squares[0].id, 'the same seed deals the same hub');
});
