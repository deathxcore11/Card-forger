// The maker's "Make it breakable" (a crate, water jar, carpet bale, camp stool, barrel or urn with breaks { drop, score, regrow }) says "Ride through it to smash it in a run",
// and the game ignored it: the prop stayed solid for ever (owner, 5 Dec: things that should answer did not). Now such a prop is one breakable post at its middle that the
// rider smashes at speed, scoring its own points and dropping nothing (drop 'none'); a summon's blast leaves it for the rider. A prop left solid in the maker stays solid.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { propOps, modelOf } from '../src/sim/parkformat.js';
import { loadParkInto, ensureCustom, customPlace, CUSTOM_ID } from '../src/sim/parkload.js';
import { solidAt } from '../src/sim/colliders.js';
import { smashProps } from '../src/sim/smash.js';
import { toWorld } from '../src/gen/world/places.js';
import { mk, run, I } from './ride-rig.mjs';
const BR = { drop: 'none', score: 250, regrow: 0 };

test('a prop the maker made breakable is one breakable post that scores its points; left solid it keeps its body; the rest are untouched', () => {
  const ops = (id, o) => propOps(Object.assign({ id, u: 3, v: -2, y: 0 }, o || {}), modelOf(id)).ops;
  for (const id of ['pp-water-jar', 'pp-crate', 'pp-camp-stool', 'pp-carpet-bale', 'pp-barrel']) {
    const B = ops(id, { breaks: BR }); assert.equal(B.length, 1, id + ': ' + JSON.stringify(B)); const [k, u, v, y, r, h, brk, pts] = B[0];
    assert.deepEqual([k, u, v, y, brk, pts], ['solid', 3, -2, 0, 4, 250], id); assert.ok(r >= 0.4 && r <= 2.5 && h > 0.3, id);
  }
  assert.ok(ops('pp-crate').some(o => o[0] === 'ledge'), 'a crate left solid is still a block to land on'); assert.ok(ops('pp-water-jar').every(o => o[0] !== 'solid' || o[6] === undefined), 'a jar left solid has its plain body');
  assert.equal(ops('pp-water-jar', { breaks: { score: 900 } })[0][7], 900, 'its own score');
  assert.ok(!ops('w-wall', { breaks: BR }).some(o => o[6]), 'a model that is not breakable ignores breaks');
});

test('in a loaded park: the rider at speed smashes a breakable jar and scores it, a summon blast does not, a plain jar stays solid', () => {
  ensureCustom(); const g = mk({ plan: true, test: { id: CUSTOM_ID, husks: 0 } }); run(g, 1, I);
  const rec = { id: 'breakables', name: 'Breakables', map: 'desert', A: 48, B: 48, ops: [['flat', -48, -48, 48, 48, 0, 8]], gates: [{ side: '-v', u: 0, v: -48, w: 16 }], marks: [],
    props: [{ id: 'pp-water-jar', u: 0, v: 10, y: 0, breaks: BR }, { id: 'pp-water-jar', u: 10, v: 10, y: 0 }] };
  const res = loadParkInto(g, rec, { mechanics: true, start: { u: 0, v: -40 } }); assert.ok(res.ok, JSON.stringify(res.faults)); const P = customPlace(g), col = g.colliders;
  const at = (u, v) => { const w = toWorld(P, u, v); if (col.ensure) col.ensure(w[0] - 8, w[1] - 8, w[0] + 8, w[1] + 8); return w; };
  const a = at(0, 10), b = at(10, 10), c = solidAt(col, a[0], a[1], 0.3); assert.ok(c && c.brk === 4 && c.pts === 250, 'the breakable jar: ' + JSON.stringify(c));
  assert.equal(smashProps(g, a[0], a[1], 2), 0, 'a summon\'s blast leaves it for the rider'); assert.ok(solidAt(col, a[0], a[1], 0.3));
  const got = []; g.drainEvents(() => {}); assert.equal(smashProps(g, a[0], a[1], 0.8, true, q => got.push(q.pts)), 1); assert.deepEqual(got, [250]); assert.ok(!solidAt(col, a[0], a[1], 0.3), 'gone');
  const ev = []; g.drainEvents((t, k, x, z) => ev.push([t, k])); assert.ok(ev.some(e => e[0] === 'smash' && e[1] === 3), 'it breaks like a camp piece: ' + JSON.stringify(ev));
  assert.equal(smashProps(g, b[0], b[1], 0.8, true), 0, 'the plain jar does not break'); assert.ok(solidAt(col, b[0], b[1], 0.3), 'and stays solid');
  assert.match(readFileSync(new URL('../src/sim/ride.js', import.meta.url), 'utf8'), /smashProps\(g, p\.x, p\.z, CFG\.player\.radius \+ 0\.3, true, c => \{ r\.speed \*= 0\.93; addTrick\(g, r, 'Smash', c\.pts \|\| POINTS\.smash\); \}\);/, 'the card at speed smashes it and the line scores its points');
});

test('the view leaves a smashed park prop out when its place is laid again', () => {
  const v = readFileSync(new URL('../src/view/placeView.js', import.meta.url), 'utf8'), m = readFileSync(new URL('../src/view/openMesh.js', import.meta.url), 'utf8');
  assert.match(v, /if \(goneAt && goneAt\(w\[0\], w\[2\]\)\) break;/); assert.match(m, /e\.dirty = true/); assert.match(m, /if \(e\.dirty && \(now \|\| !PR\)\) \{ PR = placeJob\(e\.P, e\);/); assert.match(m, /if \(e\) e\.dirty = false;/);       // laid again over frames (PR), the old mesh kept until the new one is in
  assert.match(m, /if \(PJ && Math\.hypot\(x - PJ\.P\.x, z - PJ\.P\.z\) < PJ\.P\.R0 \+ 8\) PJ\.dirty = true;/); assert.match(m, /if \(PJ && PJ\.dirty\) PJ = placeJob\(PJ\.P, null\);/);       // a place still being made when a prop in it is smashed starts again
});
