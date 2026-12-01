// The 8 desert areas as park room records (src/gen/world/areas.js, dev only): their ground is the ground the game rides on, every place inside an area is listed once.
import test from 'node:test';
import assert from 'node:assert/strict';
import { areaList, areaRecord, groundAt, AREAS, areaOfPlace } from '../src/gen/world/areas.js';
import { PLANS } from '../src/data/plans/index.js';
import { Game } from '../src/sim/game.js';
import { heightAt } from '../src/sim/terrain.js';

const rng = s => () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
const recs = {};
const rec = id => recs[id] || (recs[id] = areaRecord(id, { step: 4 }));

test('8 areas of 512 m, Tomb Field first, inside the hand-built map and not overlapping', () => {
  const L = areaList(); assert.equal(L.length, 8); assert.equal(L[0].id, 'tomb-field'); assert.equal(L[0].cx, 0); assert.equal(L[0].cz, 1024);
  for (const a of L) { assert.equal(a.A, 256); assert.equal(a.B, 256); assert.ok(Math.abs(a.cx) + a.A <= PLANS.desert.core && Math.abs(a.cz) + a.B <= PLANS.desert.core, a.id); }
  for (const a of L) for (const b of L) if (a !== b) assert.ok(Math.abs(a.cx - b.cx) >= a.A + b.A || Math.abs(a.cz - b.cz) >= a.B + b.B, a.id + ' overlaps ' + b.id);
  assert.ok(L[0].places.includes('desert-the-card-tomb-bowl')); assert.ok(!L[0].places.includes('desert-chest-02')); assert.ok(L.find(a => a.id === 'spine-ridge').places.includes('desert-chest-02'));
});

test('every place inside an area is listed exactly once, in an area whose square holds it', () => {
  const L = areaList(), seen = new Map();
  for (const a of L) for (const id of a.places) { assert.ok(!seen.has(id), id + ' twice'); seen.set(id, a); }
  for (const q of PLANS.desert.places) {
    const inside = AREAS.filter(a => Math.abs(q[2] - a.cx) <= a.A + 0.5 && Math.abs(q[3] - a.cz) <= a.B + 0.5);
    if (!inside.length) { assert.ok(!seen.has(q[0]), q[0] + ' is in no square'); continue; }
    assert.ok(seen.has(q[0]), q[0] + ' is inside a square but listed nowhere'); assert.ok(inside.some(a => a.id === seen.get(q[0]).id)); assert.equal(areaOfPlace(q[0]), seen.get(q[0]).id);
  }
  for (const a of L) { const r = rec(a.id); assert.deepEqual(r.places.map(p => p.id), a.places); for (const p of r.places) { assert.ok(Math.abs(p.u) <= r.A + 0.5 && Math.abs(p.v) <= r.B + 0.5); assert.ok(Array.isArray(p.ops) && p.ops.length, p.id + ' ops'); } }
});

test('the records are plain JSON in the park format', () => {
  for (const a of areaList()) {
    const r = rec(a.id), s = JSON.stringify(r), back = JSON.parse(s); assert.equal(JSON.stringify(back), s); assert.ok(s.length < 2e6);
    for (const k of ['id', 'name', 'map', 'area', 'A', 'B', 'ground', 'ops', 'mesh', 'marks', 'places', 'edges']) assert.ok(k in r, k);
    assert.equal(r.map, 'desert'); assert.equal(r.area, a.id); const G = r.ground; assert.equal(G.nu, 2 * r.A / G.step + 1); assert.equal(G.h.length, G.nu * G.nv);
    assert.ok(G.h.every(h => typeof h === 'number' && isFinite(h) && Math.round(h * 100) === Math.round(h * 100 * 1e6) / 1e6 && h > -50 && h < 120));
    assert.ok(r.edges.neighbours.length >= 2);
  }
});

test('the record ground is the ground the game rides on (within 1 cm, away from the run pads), whatever the seed', () => {
  for (const seed of [5, 77]) {
    const g = new Game(seed, { mode: 'run', difficulty: 'medium', duelist: 'kael', offers: false, terrain: 'open', plan: true, theme: 'desert', flow: 'v2' });
    const GW = g.map.world, r = rng(seed); let n = 0, padded = 0;
    const onPad = (x, z) => GW.extra.some(p => Math.hypot(x - p.x, z - p.z) < p.rOut + 1) || GW.gather(x - 1, z - 1, x + 1, z + 1, 1).pads.length > 0;       // the seeded pads: the run's own ground
    for (const id of ['tomb-field', 'the-arena', 'heralds-court']) {
      const R = rec(id), G = R.ground;
      for (let k = 0; k < 300; k++) {
        const i = (r() * G.nu) | 0, j = (r() * G.nv) | 0, x = R.cx + G.u0 + i * G.step, z = R.cz + G.v0 + j * G.step;
        if (onPad(x, z)) { padded++; continue; }
        const h = heightAt(x, z); assert.ok(Math.abs(G.h[j * G.nu + i] - h) <= 0.01, id + ' at ' + x + ',' + z + ': ' + G.h[j * G.nu + i] + ' vs ' + h); n++;
        const px = x + r() * 0.98, pz = z + r() * 0.98; assert.ok(Math.abs(groundAt(px, pz) - heightAt(px, pz)) <= 0.01, 'groundAt ' + px + ',' + pz);
      }
    }
    assert.ok(n > 700, 'points checked ' + n + ', on a pad ' + padded);
  }
});
