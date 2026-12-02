// SUMMON letters and the duelist's altar in a park from the level editor (Randall 2 Dec 2026: "im adding the summon to the map i made and its not ingame"). The letters
// ({ k: 'letter', ch, i }) are pickups ridden through; the last one wakes the altar's duelist ({ k: 'altar', who }), who rises at the altar and waits to be met, as a
// rival ring's duelist does. The altar and the other standing marks (chest, checkpoint, camp, story, meeting spot, boss landing) are drawn as their models.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPark } from '../src/sim/parkformat.js';
import { parkObjectives } from '../src/sim/parkobjformat.js';
import { loadParkInto, ensureCustom, customPlace, CUSTOM_ID } from '../src/sim/parkload.js';
import { parkObjTick } from '../src/sim/parkobj.js';
import { duelTick } from '../src/sim/duel.js';
import { toWorld } from '../src/gen/world/places.js';
import { mk, run, I } from './ride-rig.mjs';

const DT = 1 / 60, WORD = ['s', 'u', 'm', 'm', 'o', 'n'];
const rec = extra => Object.assign({ id: 'letters', name: 'Letters', map: 'desert', A: 48, B: 48, ops: [['flat', -48, -48, 48, 48, 0, 8]], gates: [{ side: '-v', u: 0, v: -48, w: 16 }],
  marks: [{ k: 'altar', who: 'brann', u: 0, v: 30, face: 180, model: 'pp-altar-brann' }, ...WORD.map((ch, i) => ({ k: 'letter', ch, i, model: 'pp-letter-' + ch, u: -25 + i * 10, v: 0, y: 1.2 }))] }, extra || {});

test('the record: letters are pickups in order, one altar, the altar and the standing marks drawn as their models (a chest is drawn live, src/view/parkObjView.js)', () => {
  const PO = parkObjectives(rec()); assert.equal(PO.pickups.filter(q => q.item === 'letter').map(q => q.ch).join(''), 'summon'); assert.equal(PO.altar.who, 'brann');
  const B = buildPark(rec({ marks: rec().marks.concat([{ k: 'chest', u: 10, v: -20 }, { k: 'checkpoint', u: -10, v: -20 }, { k: 'camp', u: 30, v: -30 }, { k: 'story', u: -30, v: -30 }]) }));
  assert.ok(B.ok, JSON.stringify(B.faults)); const kits = B.spec.mesh.filter(m => m.k === 'kit').map(m => m.id).sort();
  assert.deepEqual(kits, ['pp-altar-brann', 'pp-camp-fire', 'pp-checkpoint', 'pp-story-tablet']);
  const w = []; parkObjectives(rec({ marks: rec().marks.slice(1) }), (c) => w.push(c)); assert.ok(w.includes('letter-altar'), 'letters with no altar are flagged');
});

test('in a Test Drop with mechanics on: riding through the six letters wakes the altar\'s duelist, who waits to be met', () => {
  ensureCustom(); const g = mk({ plan: true, test: { id: CUSTOM_ID, husks: 0 } }); run(g, 1, I);
  const res = loadParkInto(g, rec(), { mechanics: true, start: { u: 0, v: -40 } }); assert.ok(res.ok, JSON.stringify(res.faults));
  const P = customPlace(g), ev = []; const e0 = g.emit.bind(g); g.emit = (t, a, b, c, d) => { ev.push([t, c, d]); return e0(t, a, b, c, d); };
  const ban = []; const b0 = g.event.bind(g); g.event = (t, x) => { if (t === 'banner') ban.push(x); return b0(t, x); };
  const p = g.p; for (let i = 0; i < 6; i++) { const w = toWorld(P, -25 + i * 10, 0); p.x = w[0]; p.z = w[1]; p.y = P.hc; p.grounded = true; if (g.pobj) { g.pobj.px = p.x; g.pobj.py = p.y; g.pobj.pz = p.z; } g.t += DT; parkObjTick(g, DT); }
  const picks = ev.filter(e => e[0] === 'parkpick' && e[2] === 'letter'); assert.equal(picks.length, 6, 'six letters taken'); assert.equal(picks[5][1], -1, 'the last is the word');
  assert.ok(ban.includes('S U M _ _ _'), 'the word so far: ' + ban.join(' | ')); assert.ok(ev.some(e => e[0] === 'parkword'), 'the word is spelled');
  const D = g.duels && g.duels.list.find(d => d.park); assert.ok(D, 'a duelist rose'); assert.equal(D.id, 'brann'); const aw = toWorld(P, 0, 30); assert.ok(Math.hypot(D.x - aw[0], D.z - aw[1]) < 0.01, 'at the altar');
  // ride up to it and press the action button: the meeting begins
  p.x = D.x; p.z = D.z + 3; p.y = D.y; for (let i = 0; i < 3; i++) { g._cmd = { use: i === 2 }; duelTick(g, DT); }
  assert.notEqual(D.state, 'wait', 'meeting it starts the duel (state ' + D.state + ')');
});
