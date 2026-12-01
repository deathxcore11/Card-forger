// A park from the level editor (src/sim/parkformat.js, src/sim/parkload.js): the validator's faults, the op list, props' ride blocks turned into ops (the new kinds too),
// styles resolved per map, and a small record loaded into a running game in node (rebuilt in place, the rider at the start, a second load keeps the rider, a bad record leaves it as it was).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPark, validatePark, parkOps, parkModels, propOps, modelOf, MARK_KINDS } from '../src/sim/parkformat.js';
import { resolveStyle, styleKeys } from '../src/gen/world/parkstyle.js';
import { loadParkInto, ensureCustom, riderInPark, customPlace, CUSTOM_ID } from '../src/sim/parkload.js';
import { PARK_FILES } from '../src/data/parks/index.js';
import { evalLocal, MODE_SIM, MAT, PART_T, makePlaceFrom, evalLocal as ev } from '../src/gen/world/places.js';
import { heightAt } from '../src/sim/terrain.js';
import { enemyCount } from '../src/sim/enemies.js';
import { mk, run, I } from './ride-rig.mjs';

const lot = (extra) => Object.assign({ id: 'lot', name: 'Lot', map: 'desert', A: 40, B: 40, ops: [['flat', -40, -40, 40, 40, 0, 8]], gates: [{ side: '-v', u: 0, v: -40, w: 16 }] }, extra || {});
const errs = f => f.filter(x => x.level === 'error');

test('the op list: every kind places.js builds, each argument with a unit, its range and default; the record shape the editor sends', () => {
  const L = parkOps(), kinds = L.map(o => o.kind);
  for (const k of ['flat', 'mound', 'bank', 'quarter', 'pool', 'wall', 'rail', 'railLine', 'railArc', 'ledgeLine', 'stairSet', 'planter', 'kit', 'chan', 'disc', 'drift', 'ring', 'ringRail', 'solid', 'ledge', 'stairs']) assert.ok(kinds.includes(k), k);
  assert.ok(!kinds.includes('sweep'), 'the sweep is not in this loadPark yet');
  const q = L.find(o => o.kind === 'quarter'); assert.deepEqual(q.args.map(a => a.name), ['u0', 'v0', 'u1', 'v1', 'ax', 'dir', 'y0', 'H', 'o']); assert.equal(q.args[0].unit, 'm'); assert.equal(q.args[0].range, '-A..A'); assert.ok(q.args[8].optional && q.args[8].keys.lip);
  const f = L.find(o => o.kind === 'flat'); assert.equal(f.args[5].def, MAT.pave); assert.equal(f.args[4].min, -30);
  for (const o of L) for (const a of o.args) assert.ok(a.name && a.type, o.kind + ' ' + JSON.stringify(a));
});

test('validatePark: the studio parks and the test park have no errors; a bad record lists every fault and is not built', () => {
  for (const sp of [...PARK_FILES.test, ...PARK_FILES.desert]) assert.deepEqual(errs(validatePark(sp)).map(f => f.text), [], sp.id);
  const bad = lot({ ops: [['flat', -40, -40, 40, 40, 0, 8], ['blob', 1], ['sweep', []], ['flat', 0, 0, NaN, 5, 0, 1], ['flat', 0, 0, 90, 5, 0, 1], ['quarter', -5, 0, 5, 6, 2, 1, 0, 3], ['ledge', 0, 0, 2, 2, 1, 'x']],
    props: [{ id: 'no-such-model', u: 0, v: 0 }, { id: 'pp-crate', u: 0, v: 'a' }, { id: 'pp-bench', u: 39.5, v: 0 }], marks: [{ k: 'nonsense', u: 0, v: 0 }, { k: 'boon', u: 99, v: 0 }] });
  const F = validatePark(bad), has = (code, re) => F.some(f => f.code === code && f.level === 'error' && re.test(f.text));
  assert.ok(has('op-kind', /op 1 .*unknown op kind "blob"/), 'unknown op kind'); assert.ok(has('op-kind', /sweep.*not in this loadPark/), 'the sweep is named');
  assert.ok(has('op-arg', /op 3 flat: u1 is NaN/), 'NaN'); assert.ok(has('outside', /op 4 flat: u1 90 is outside/), 'outside A'); assert.ok(has('op-arg', /op 5 quarter: ax is 2/), 'a bad axis'); assert.ok(has('op-arg', /op 6 ledge: mat/), 'a bad material');
  assert.ok(has('model', /unknown model id "no-such-model"/), 'unknown model'); assert.ok(has('prop', /prop 1 pp-crate: u and v/), 'a prop with no place'); assert.ok(has('outside', /prop 2 pp-bench .* reaches outside/), 'a prop over the edge');
  assert.ok(has('mark-kind', /unknown kind "nonsense"/), 'unknown mark kind'); assert.ok(has('outside', /mark 1 boon/), 'a mark outside');
  const B = buildPark(bad); assert.equal(B.ok, false); assert.equal(B.spec, null);
  for (const r of [null, 7, 'park', [], {}, { A: NaN, B: 10, ops: [] }, { A: 1000, B: 10, ops: [] }]) { const f = validatePark(r); assert.ok(errs(f).length > 0, JSON.stringify(r)); }
});

test('validatePark: pieces crossed where the card cannot ride them, and sizes under the ride rules', () => {
  const cross = lot({ ops: [['flat', -40, -40, 40, 40, 0, 8], ['quarter', -10, 0, 10, 6, 1, 1, 0, 3.6], ['quarter', -2, -10, 4, 10, 0, 1, 0, 3.6], ['wall', -10, 20, 10, 22, 6], ['quarter', -10, 16, 10, 22, 1, 1, 0, 3.6]] });
  const F = validatePark(cross), ov = F.filter(f => f.code === 'overlap');
  assert.ok(ov.length >= 2 && ov.every(f => f.level === 'error' && Array.isArray(f.at)), JSON.stringify(ov));
  assert.ok(ov.some(f => /quarter \(op 1\) and quarter \(op 2\)/.test(f.text)), 'two quarters crossing'); assert.ok(ov.some(f => /wall/.test(f.text)), 'a wall in a transition');
  const back = lot({ ops: [['flat', -40, -40, 40, 40, 0, 8], ['quarter', -10, -6, 10, 0, 1, -1, 0, 3.6], ['quarter', -10, 0, 10, 6, 1, 1, 0, 3.6]] });       // a spine: two quarters back to back
  assert.deepEqual(validatePark(back).filter(f => f.code === 'overlap'), [], 'a spine is not a crossing');
  const small = validatePark(lot({ ops: [['flat', -40, -40, 40, 40, 0, 8], ['railLine', 0, 0, 0, 4, 0.9, 0]] }));
  assert.ok(small.some(f => f.code === 'size' && f.level === 'warn' && /rail length 4/.test(f.text)), 'a short rail is a warning (sizeRules), the park still rides');
});

test('style: surf, tint and trim words resolved per map; unknown words fall back with a warning; the editor\'s style by op index and a trailing style object both land on the parts', () => {
  assert.deepEqual(styleKeys('desert').tint, ['none', 'ember', 'bone', 'rust', 'teal', 'gold', 'night', 'black']); assert.ok(!styleKeys('desert').tint.includes('violet'));
  let R = resolveStyle({ surf: 'pool', tint: 'teal', trim: 'gold' }, 'desert'); assert.equal(R.mat, MAT.pool); assert.equal(R.tintC, 0x2fa39a); assert.equal(R.trim, 'gold'); assert.deepEqual(R.warn, []);
  R = resolveStyle({ surf: 6 }, 'desert'); assert.equal(R.mat, MAT.pool, 'the editor sends MAT numbers');
  R = resolveStyle({ surf: 'marble', tint: 'violet', trim: 'pink' }, 'desert'); assert.equal(R.mat, undefined); assert.equal(R.tintC, undefined); assert.equal(R.trim, undefined); assert.equal(R.warn.length, 3);
  R = resolveStyle({ surf: 'quicksand' }, 'desert'); assert.equal(R.danger, 'quicksand'); assert.equal(R.mat, MAT.sand); assert.ok(R.tintC > 0);
  R = resolveStyle({ surf: 'stone' }, 'ashen-orchard'); assert.equal(R.mat, MAT.stone); assert.ok(/no palette of its own/.test(R.warn[0]), 'another map reads the desert palette, with a warning');
  const rec = lot({ ops: [['flat', -40, -40, 40, 40, 0, 8], ['flat', -10, -10, 10, 10, 0.5, 1, { surf: 'ledge', tint: 'ember' }], ['bank', -30, -30, -20, -20, 1, 1, 0, 1, { mat: 4, tint: 'gold' }], ['flat', 20, 20, 30, 30, 0.5, 1]], style: { 3: { surf: 'pool', trim: 'teal' }, 0: { tint: 'nope' } } });
  const B = buildPark(rec); assert.ok(B.ok, JSON.stringify(errs(B.faults))); assert.ok(B.faults.some(f => f.code === 'style' && /unknown tint "nope"/.test(f.text)));
  const P = makePlaceFrom(Object.assign({}, B.spec, { id: '_styletest' }), {});
  const at = (u, v) => evalLocal(P, u, v, MODE_SIM).part;
  assert.equal(at(0, 0).mat, MAT.ledge); assert.equal(at(0, 0).tintC, 0xff6a3d); assert.equal(at(-25, -25).tintC, 0xe8b14a); assert.equal(at(-25, -25).mat, MAT.stone, 'the opts object keeps its own keys');
  assert.equal(at(25, 25).mat, MAT.pool); assert.equal(at(25, 25).trim, 'teal'); assert.equal(at(30.5, -30).tintC, undefined);
});

test('props: ride blocks become ops (top, ledge, wall, bank, roller, pool, rail, and the new pyramid, steps, top2, top3, wall2), turned and placed; models list', () => {
  const kinds = id => propOps({ id, u: 0, v: 0, y: 0, rot: 0 }, modelOf(id)).ops.map(o => o[0]);
  assert.deepEqual(kinds('pp-pyramid-s'), ['mound', 'ledge'], 'pyramid: four bank faces (a mound), its top');
  const pyr = propOps({ id: 'pp-pyramid-s', u: 10, v: 20, y: 1 }, modelOf('pp-pyramid-s')).ops[0]; assert.deepEqual(pyr.slice(1, 8), [9.5, 19.5, 10.5, 20.5, 1, 6.5, [4.5, 4.5, 4.5, 4.5]]);
  assert.deepEqual(kinds('pp-pyramid-stepped'), ['ledge', 'ledge', 'ledge', 'ledge', 'ledge', 'bank'], 'steps: one block per tier, the stair bank up the front last');
  assert.deepEqual(kinds('pp-gatehouse').sort(), ['ledge', 'ledge', 'ledge', 'wall'], 'top, top2, top3, wall');
  assert.deepEqual(kinds('pp-temple-front').sort(), ['ledgeLine', 'wall', 'wall'], 'ledge, wall, wall2');
  assert.deepEqual(kinds('pp-dune-hump'), ['drift'], 'roller'); assert.deepEqual(kinds('pp-scale-pan'), ['pool']); assert.equal(kinds('pp-sundial').filter(k => k === 'rail').length, 16, 'a ring of rail');
  assert.deepEqual(kinds('pp-duel-dais'), ['ledge', 'ringRail'], 'a rail given in words as a ring is read');
  assert.deepEqual(kinds('w-king-statue'), ['kit'], 'a model with a ride height grid rides its own shape');
  assert.deepEqual(kinds('w-palm'), ['solid'], 'a tall model with no ride blocks is a solid'); assert.deepEqual(kinds('pp-danger-embers'), ['ledge'], 'a danger tile: its look');
  // turned a quarter: the bench's ledge [-1.63, -0.38, 1.63, 0.38] at u 5, v 5 runs along v
  const t = propOps({ id: 'pp-bench', u: 5, v: 5, rot: 90 }, modelOf('pp-bench')).ops[0]; assert.equal(t[0], 'ledgeLine'); assert.deepEqual(t.slice(1, 5), [4.62, 3.37, 5.38, 6.63]);
  // a bank rising toward +z, turned a quarter (+z goes to -u): it climbs toward -u
  const tent = propOps({ id: 'pp-tent-large', u: 0, v: 0, rot: 90 }, modelOf('pp-tent-large')).ops.filter(o => o[0] === 'bank'); assert.deepEqual(tent.map(o => [o[5], o[6]]).sort(), [[0, -1], [0, 1]].sort());
  const w = propOps({ id: 'pp-bench', u: 0, v: 0, rot: 45 }, modelOf('pp-bench')); assert.ok(w.warn.some(x => /nearest quarter turn/.test(x)));
  // the models list
  const M = parkModels(), by = Object.fromEntries(M.map(m => [m.id, m]));
  assert.ok(M.length >= 100, M.length + ' models'); assert.ok(!M.some(m => /^(f-|pin-)|-break$/.test(m.id)), 'no skyline, editor pins or break pieces');
  assert.ok(by['pp-crate'].breakable && by.urn.breakable && by['pp-barrel'].breakable && !by['pp-bench'].breakable);
  assert.equal(by['pp-danger-tar'].danger, 'tar'); assert.equal(by['pp-danger-tar'].cat, 'danger'); assert.deepEqual(by['pp-pyramid-s'].kinds, ['pyramid', 'top']); assert.equal(by['pp-pyramid-s'].cat, 'buildings');
  assert.ok(by['w-palm'].art && by['w-palm'].w > 0 && by['w-palm'].h > 5); assert.deepEqual(by['k-duelists-tomb'].kinds, ['shape']);
  for (const m of M) assert.ok(m.w > 0 && m.d > 0 && m.h > 0 && m.cat, m.id);
  // the whole park: ride blocks in the ground, the ground under a prop given no height
  const rec = lot({ ops: [['flat', -40, -40, 40, 40, 0, 8], ['flat', 10, 10, 30, 30, 2, 1]], props: [{ id: 'pp-crate', u: 20, v: 20 }, { id: 'pp-pyramid-s', u: -20, v: 0 }, { id: 'urn', u: 0, v: 20, breaks: { drop: 'gold' } }, { id: 'pp-bench', u: 0, v: 0, breaks: { drop: 'gold' } }] });
  const B = buildPark(rec); assert.ok(B.ok); assert.equal(B.spec.props[0].y, 2, 'the crate stands on the raised floor'); assert.ok(B.spec.props[2].breaks, 'breaks kept on a breakable model'); assert.equal(B.spec.props[3].breaks, undefined); assert.ok(B.faults.some(f => /breaks is only for breakable/.test(f.text)));
  const P = makePlaceFrom(Object.assign({}, B.spec, { id: '_proptest' }), {});
  assert.ok(Math.abs(ev(P, 20, 20, MODE_SIM).h - 3.13) < 0.01, 'the crate top'); assert.ok(Math.abs(ev(P, -20, 0, MODE_SIM).h - 6.5) < 0.01, 'the pyramid top'); assert.ok(ev(P, -16.5, 0, MODE_SIM).h > 0.5 && ev(P, -16.5, 0, MODE_SIM).h < 6, 'its face'); assert.equal(ev(P, -20, 0, MODE_SIM).part.t, PART_T.mound);
  assert.ok(MARK_KINDS.includes('boon') && MARK_KINDS.includes('spawn'));
});

test('loadPark in a running game (node): built in place, the rider at the start, sandbox, marks carried; a reload keeps the rider; a bad park changes nothing', () => {
  ensureCustom(); const g = mk({ plan: true, test: { id: CUSTOM_ID, husks: 0 } }); run(g, 1, I);
  assert.ok(customPlace(g), 'the empty lot is there before any park');
  const rec = lot({ ops: [['flat', -40, -40, 40, 40, 0, 8], ['flat', -10, -10, 10, 10, 3, 2]], props: [{ id: 'pp-crate', u: 20, v: 20 }], marks: [{ k: 'boon', u: 1, v: 2, r: 5, goal: { t: 'air', n: 3 } }] });
  const key0 = g.map.key, r = loadParkInto(g, rec, { sandbox: true, start: { u: 0, v: -30, face: 90 } });
  assert.ok(r.ok, JSON.stringify(errs(r.faults))); assert.notEqual(g.map.key, key0, 'a new map key: the view builds it again');
  const P = customPlace(g); assert.equal(P.parkId, 'lot'); assert.deepEqual(P.marks, rec.marks); assert.notEqual(P.marks, rec.marks, 'a copy');
  assert.ok(Math.abs(heightAt(P.x, P.z) - P.hc - 3) < 0.05, 'the raised floor is in the ground'); assert.ok(Math.abs(heightAt(P.x + 20, P.z + 20) - P.hc - 1.13) < 0.05, 'the crate top is in the ground');
  let q = riderInPark(g); assert.deepEqual([q.u, q.v, q.face], [0, -30, 90], 'the rider stands at the start facing north');
  run(g, 90, { ...I, f: 1, yaw: g.tdrop.yaw }); q = riderInPark(g); assert.ok(q.v > -25, 'rode north: ' + JSON.stringify(q)); assert.equal(enemyCount(g.en), 0); assert.ok(g.field.monsters.every(m => !m), 'no summons');
  const rec2 = JSON.parse(JSON.stringify(rec)); rec2.ops[1][5] = 1.2; const before = riderInPark(g);
  assert.ok(loadParkInto(g, rec2, {}).ok); const after = riderInPark(g); assert.ok(Math.hypot(after.u - before.u, after.v - before.v) < 0.5, 'kept: ' + JSON.stringify([before, after]));
  assert.ok(Math.abs(heightAt(P.x, P.z) - customPlace(g).hc - 1.2) < 0.05, 'the new floor height');
  const key1 = g.map.key, bad = loadParkInto(g, { A: 'x' }, {}); assert.equal(bad.ok, false); assert.ok(errs(bad.faults).length); assert.equal(g.map.key, key1, 'a refused park leaves the ride as it was');
  assert.equal(loadParkInto(g, rec, { start: { u: 999, v: 0 } }).ok, false, 'a start outside the park is refused');
  const gate = loadParkInto(g, Object.assign({}, rec, { marks: [] }), { start: null }); assert.ok(gate.ok);
});
