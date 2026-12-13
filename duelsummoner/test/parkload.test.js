// A park from the level editor (src/sim/parkformat.js, src/sim/parkload.js): the validator's faults, the op list, props' ride blocks turned into ops (the new kinds too),
// styles resolved per map, and a small record loaded into a running game in node (rebuilt in place, the rider at the start, a second load keeps the rider, a bad record leaves it as it was).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPark, validatePark, parkOps, parkModels, propOps, modelOf, MARK_KINDS, moveOp, moveMesh } from '../src/sim/parkformat.js';
import { MAP_SHAPES } from '../src/data/shapes/index.js';
import { resolveStyle, styleKeys, propColC } from '../src/gen/world/parkstyle.js';
import { loadParkInto, ensureCustom, riderInPark, customPlace, CUSTOM_ID, soundProps } from '../src/sim/parkload.js';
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
  assert.ok(kinds.includes('sweep') && kinds.includes('roller'), 'the sweep and the roller are ops now');
  const q = L.find(o => o.kind === 'quarter'); assert.deepEqual(q.args.map(a => a.name), ['u0', 'v0', 'u1', 'v1', 'ax', 'dir', 'y0', 'H', 'o']); assert.equal(q.args[0].unit, 'm'); assert.equal(q.args[0].range, '-A..A'); assert.ok(q.args[8].optional && q.args[8].keys.lip);
  const f = L.find(o => o.kind === 'flat'); assert.equal(f.args[5].def, MAT.pave); assert.equal(f.args[4].min, -30);
  for (const o of L) for (const a of o.args) assert.ok(a.name && a.type, o.kind + ' ' + JSON.stringify(a));
});

test('validatePark: the studio parks and the test park have no errors; a bad record lists every fault and is not built', () => {
  for (const sp of [...PARK_FILES.test, ...PARK_FILES.desert]) assert.deepEqual(errs(validatePark(sp)).map(f => f.text), [], sp.id);
  const bad = lot({ ops: [['flat', -40, -40, 40, 40, 0, 8], ['blob', 1], ['sweep', []], ['flat', 0, 0, NaN, 5, 0, 1], ['flat', 0, 0, 90, 5, 0, 1], ['quarter', -5, 0, 5, 6, 2, 1, 0, 3], ['ledge', 0, 0, 2, 2, 1, 'x']],
    props: [{ id: 'no-such-model', u: 0, v: 0 }, { id: 'pp-crate', u: 0, v: 'a' }, { id: 'pp-bench', u: 39.5, v: 0 }], marks: [{ k: 'nonsense', u: 0, v: 0 }, { k: 'boon', u: 99, v: 0 }] });
  const F = validatePark(bad), has = (code, re) => F.some(f => f.code === code && f.level === 'error' && re.test(f.text));
  assert.ok(has('op-kind', /op 1 .*unknown op kind "blob"/), 'unknown op kind'); assert.ok(has('op-arg', /op 2 sweep: pts is not a list of 2 to 400 points/), 'an empty sweep path');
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
  assert.deepEqual(styleKeys('desert').col, ['none', 'ember', 'bone', 'rust', 'teal', 'gold', 'night', 'black']); assert.deepEqual(styleKeys('desert').tint, styleKeys('desert').col, 'the old word list'); assert.ok(!styleKeys('desert').col.includes('violet'));
  let R = resolveStyle({ surf: 'pool', tint: 'teal', trim: 'gold' }, 'desert'); assert.equal(R.mat, MAT.pool); assert.equal(R.tintC, 0x2fa39a); assert.equal(R.trim, 'gold'); assert.deepEqual(R.warn, []);
  R = resolveStyle({ surf: 6 }, 'desert'); assert.equal(R.mat, MAT.pool, 'the editor sends MAT numbers');
  R = resolveStyle({ surf: 'marble', tint: 'violet', trim: 'pink' }, 'desert'); assert.equal(R.mat, undefined); assert.equal(R.tintC, undefined); assert.equal(R.trim, undefined); assert.equal(R.warn.length, 3);
  R = resolveStyle({ surf: 'quicksand' }, 'desert'); assert.equal(R.danger, 'quicksand'); assert.equal(R.mat, MAT.sand); assert.ok(R.tintC > 0);
  R = resolveStyle({ surf: 'stone' }, 'frostbound-archive'); assert.equal(R.mat, MAT.stone); assert.ok(/no palette of its own/.test(R.warn[0]), 'another map reads the desert palette, with a warning'); assert.deepEqual(resolveStyle({ surf: 'stone' }, 'ashen-orchard').warn, [], 'the orchard has its own (13 Dec)');
  const rec = lot({ ops: [['flat', -40, -40, 40, 40, 0, 8], ['flat', -10, -10, 10, 10, 0.5, 1, { surf: 'ledge', tint: 'ember' }], ['bank', -30, -30, -20, -20, 1, 1, 0, 1, { mat: 4, tint: 'gold' }], ['flat', 20, 20, 30, 30, 0.5, 1]], style: { 3: { surf: 'pool', trim: 'teal' }, 0: { tint: 'nope' } } });
  const B = buildPark(rec); assert.ok(B.ok, JSON.stringify(errs(B.faults))); assert.ok(B.faults.some(f => f.code === 'style' && /unknown tint "nope"/.test(f.text)));
  const P = makePlaceFrom(Object.assign({}, B.spec, { id: '_styletest' }), {});
  const at = (u, v) => evalLocal(P, u, v, MODE_SIM).part;
  assert.equal(at(0, 0).mat, MAT.ledge); assert.equal(at(0, 0).col, 'ember'); assert.equal(at(-25, -25).col, 'gold'); assert.equal(at(-25, -25).mat, MAT.stone, 'the opts object keeps its own keys');
  assert.equal(at(25, 25).mat, MAT.pool); assert.equal(at(25, 25).trim, 'teal'); assert.equal(at(30.5, -30).col, undefined); assert.equal(at(0, 0).pm, 'ledge-stone'); assert.equal(at(25, 25).pm, 'pool-tile');
});

test('props: ride blocks become ops (top, ledge, wall, bank, roller, pool, rail, and the new pyramid, steps, top2, top3, wall2), turned and placed; models list', () => {
  const kinds = id => propOps({ id, u: 0, v: 0, y: 0, rot: 0 }, modelOf(id)).ops.map(o => o[0]);
  assert.deepEqual(kinds('pp-pyramid-s'), ['mound', 'ledge'], 'pyramid: four bank faces (a mound), its top');
  const pyr = propOps({ id: 'pp-pyramid-s', u: 10, v: 20, y: 1 }, Object.assign({}, modelOf('pp-pyramid-s'), { ride: { pyramid: [5, 6.5], top: [-0.5, -0.5, 0.5, 0.5, 6.5] } })).ops[0];       // (a fixed pyramid, so the numbers are the loader's, not a model's)
  assert.deepEqual(pyr.slice(1, 8), [9.5, 19.5, 10.5, 20.5, 1, 6.5, [4.5, 4.5, 4.5, 4.5]]);
  assert.deepEqual(kinds('pp-pyramid-stepped'), modelOf('pp-pyramid-stepped').ride.steps.map(() => 'ledge').concat('bank'), 'steps: one block per tier, the stair bank up the front last');
  assert.deepEqual(kinds('pp-gatehouse').sort(), ['ledge', 'ledge', 'ledge', 'wall'], 'top, top2, top3, wall');
  assert.deepEqual(kinds('pp-temple-front').sort(), ['ledgeLine', 'wall', 'wall'], 'ledge, wall, wall2');
  assert.deepEqual(kinds('pp-dune-hump'), ['drift'], 'roller'); assert.deepEqual(kinds('pp-scale-pan'), ['pool']); assert.equal(kinds('pp-sundial').filter(k => k === 'rail').length, 16, 'a ring of rail');
  assert.deepEqual(kinds('pp-duel-dais'), ['ledge', 'ringRail'], 'a rail given in words as a ring is read');
  assert.deepEqual(kinds('w-king-statue'), ['kit'], 'a model with a ride height grid rides its own shape');
  assert.ok(kinds('w-palm').length >= 1 && kinds('w-palm').every(k => k === 'solid'), 'a model with no ride blocks stands solid in its own shape (round posts)'); assert.deepEqual(kinds('pp-danger-embers'), ['ledge'], 'a danger tile: its look');
  // turned a quarter: the bench's ledge [-1.63, -0.38, 1.63, 0.38] at u 5, v 5 runs along v
  const t = propOps({ id: 'pp-bench', u: 5, v: 5, rot: 90 }, Object.assign({}, modelOf('pp-bench'), { ride: { ledge: [-1.63, -0.38, 1.63, 0.38, 0.63] } })).ops[0]; assert.equal(t[0], 'ledgeLine'); assert.deepEqual(t.slice(1, 5), [4.62, 3.37, 5.38, 6.63]);
  // a bank rising toward +z, turned a quarter (+z goes to -u): it climbs toward -u
  const tent = propOps({ id: 'pp-tent-large', u: 0, v: 0, rot: 90 }, modelOf('pp-tent-large')).ops.filter(o => o[0] === 'bank'); assert.deepEqual(tent.map(o => [o[5], o[6]]).sort(), [[0, -1], [0, 1]].sort());
  const w = propOps({ id: 'pp-bench', u: 0, v: 0, rot: 45 }, modelOf('pp-bench')); assert.ok(w.warn.some(x => /nearest quarter turn/.test(x)));
  // the models list
  const M = parkModels(), by = Object.fromEntries(M.map(m => [m.id, m]));
  assert.ok(M.length >= 700, M.length + ' models'); assert.ok(M.filter(m => /^f-/.test(m.id)).every(m => m.cat === 'skyline'), 'the far skyline, offered by the editor\'s panel, is its own group');
  assert.ok(M.filter(m => /^pin-/.test(m.id)).every(m => m.editorOnly), 'editor pins are listed (dev build) as editor-only');
  assert.ok(by['pp-house-tower'].art && by['pp-house-tower-look3'].art && by['pp-crate-break'].art, 'the baked park props have art: the Tower house, its looks, a break piece');
  assert.ok(by['pp-crate'].breakable && by.urn.breakable && by['pp-barrel'].breakable && !by['pp-bench'].breakable);
  assert.equal(by['pp-danger-tar'].danger, 'tar'); assert.equal(by['pp-danger-tar'].cat, 'danger'); assert.deepEqual(by['pp-pyramid-s'].kinds, ['pyramid', 'top']); assert.equal(by['pp-pyramid-s'].cat, 'buildings');
  assert.ok(by['w-palm'].art && by['w-palm'].w > 0 && by['w-palm'].h > 5); assert.deepEqual(by['k-duelists-tomb'].kinds, ['shape']);
  for (const m of M) assert.ok(m.w > 0 && m.d > 0 && m.h > 0 && m.cat, m.id);
  // the whole park: ride blocks in the ground, the ground under a prop given no height
  const rec = lot({ A: 70, B: 70, gates: [{ side: '-v', u: 0, v: -70, w: 16 }], ops: [['flat', -70, -70, 70, 70, 0, 8], ['flat', 10, 10, 30, 30, 2, 1]], props: [{ id: 'pp-crate', u: 20, v: 20 }, { id: 'pp-pyramid-s', u: -40, v: 0 }, { id: 'urn', u: 0, v: 20, breaks: { drop: 'gold' } }, { id: 'pp-bench', u: 0, v: 0, breaks: { drop: 'gold' } }] });
  const B = buildPark(rec); assert.ok(B.ok); assert.equal(B.spec.props[0].y, 2, 'the crate stands on the raised floor'); assert.ok(B.spec.props[2].breaks, 'breaks kept on a breakable model'); assert.equal(B.spec.props[3].breaks, undefined); assert.ok(B.faults.some(f => /breaks is only for breakable/.test(f.text)));
  const P = makePlaceFrom(Object.assign({}, B.spec, { id: '_proptest' }), {});
  const crH = modelOf('pp-crate').ride.top[4]; assert.ok(Math.abs(ev(P, 20, 20, MODE_SIM).h - (2 + crH)) < 0.02, 'the crate top'); const PY = modelOf('pp-pyramid-s').ride.pyramid; assert.ok(Math.abs(ev(P, -40, 0, MODE_SIM).h - PY[1]) < 0.02, 'the pyramid top'); assert.ok(ev(P, -40 + PY[0] * 0.6, 0, MODE_SIM).h > 0.5 && ev(P, -40 + PY[0] * 0.6, 0, MODE_SIM).h < PY[1] - 0.5, 'its face'); assert.equal(ev(P, -40, 0, MODE_SIM).part.t, PART_T.mound);
  assert.ok(MARK_KINDS.includes('boon') && MARK_KINDS.includes('spawn'));
});

test('loadPark in a running game (node): built in place, the rider at the start, sandbox, marks carried; a reload keeps the rider; a bad park changes nothing', () => {
  ensureCustom(); const g = mk({ plan: true, test: { id: CUSTOM_ID, husks: 0 } }); run(g, 1, I);
  assert.ok(customPlace(g), 'the empty lot is there before any park');
  const rec = lot({ ops: [['flat', -40, -40, 40, 40, 0, 8], ['flat', -10, -10, 10, 10, 3, 2]], props: [{ id: 'pp-crate', u: 20, v: 20 }], marks: [{ k: 'boon', u: 1, v: 2, r: 5, goal: { t: 'air', n: 3 } }] });
  const key0 = g.map.key, r = loadParkInto(g, rec, { sandbox: true, start: { u: 0, v: -30, face: 90 } });
  assert.ok(r.ok, JSON.stringify(errs(r.faults))); assert.notEqual(g.map.key, key0, 'a new map key: the view builds it again');
  const P = customPlace(g); assert.equal(P.parkId, 'lot'); assert.deepEqual(P.marks, rec.marks); assert.notEqual(P.marks, rec.marks, 'a copy');
  assert.ok(Math.abs(heightAt(P.x, P.z) - P.hc - 3) < 0.05, 'the raised floor is in the ground'); assert.ok(Math.abs(heightAt(P.x + 20, P.z + 20) - P.hc - modelOf('pp-crate').ride.top[4]) < 0.05, 'the crate top is in the ground');
  let q = riderInPark(g); assert.deepEqual([q.u, q.v, q.face], [0, -30, 90], 'the rider stands at the start facing north');
  run(g, 90, { ...I, f: 1, yaw: g.tdrop.yaw }); q = riderInPark(g); assert.ok(q.v > -25, 'rode north: ' + JSON.stringify(q)); assert.equal(enemyCount(g.en), 0); assert.ok(g.field.monsters.every(m => !m), 'no summons');
  const rec2 = JSON.parse(JSON.stringify(rec)); rec2.ops[1][5] = 1.2; const before = riderInPark(g);
  assert.ok(loadParkInto(g, rec2, {}).ok); const after = riderInPark(g); assert.ok(Math.hypot(after.u - before.u, after.v - before.v) < 0.5, 'kept: ' + JSON.stringify([before, after]));
  assert.ok(Math.abs(heightAt(P.x, P.z) - customPlace(g).hc - 1.2) < 0.05, 'the new floor height');
  const key1 = g.map.key, bad = loadParkInto(g, { A: 'x' }, {}); assert.equal(bad.ok, false); assert.ok(errs(bad.faults).length); assert.equal(g.map.key, key1, 'a refused park leaves the ride as it was');
  assert.equal(loadParkInto(g, rec, { start: { u: 999, v: 0 } }).ok, false, 'a start outside the park is refused');
  const gate = loadParkInto(g, Object.assign({}, rec, { marks: [] }), { start: null }); assert.ok(gate.ok);
});

// ---- faults found on the park-load branch (each test uses the input that broke)
test('mesh entries are checked: a null entry or a cope with no points is refused with a fault, not built (the view threw on them)', () => {
  for (const m of [null, { k: 'cope', a: null, b: null }, { k: 'wall', u0: 0 }, { k: 'water', u0: -1e9, v0: 0, u1: 1e9, v1: 1, y: 0 }, { k: 'hand', a: [0, 1, 0], b: [1, 1, 0] }]) {
    const B = buildPark(lot({ mesh: [m] })); assert.equal(B.ok, false, JSON.stringify(m)); assert.ok(errs(B.faults).some(f => f.code === 'mesh'), JSON.stringify(B.faults));
  }
  const op = buildPark(lot({ ops: [['flat', -40, -40, 40, 40, 0, 8], ['$m', { k: 'edge', a: [0, 1, 0], b: null }]] })); assert.equal(op.ok, false, 'a mesh entry given in ops is checked too');
  const unk = buildPark(lot({ mesh: [{ k: 'banner', u: 0, v: 0 }] })); assert.ok(unk.ok); assert.ok(unk.faults.some(f => f.code === 'mesh' && f.level === 'warn'), 'an unknown look kind: a warning, not drawn'); assert.equal(unk.spec.mesh.length, 0);
  const good = buildPark(lot({ mesh: [{ k: 'cope', a: [0, 1, 0], b: [4, 1, 0] }, { k: 'kit', id: 'pp-crate', u: 0, v: 0 }] })); assert.ok(good.ok, JSON.stringify(errs(good.faults))); assert.equal(good.spec.mesh[1].y, 0, 'a kit look with no y stands at 0');
  const P = makePlaceFrom(Object.assign({}, good.spec, { id: '_meshcheck' }), {}); assert.ok(P.mesh.every(m => m && typeof m.k === 'string'));
});

test('the editor\'s words: a trader mark, prop scale written as s, a kit prop drawn once at its scale, look and tint said, scenery at any angle', () => {
  assert.ok(MARK_KINDS.includes('trader'));
  assert.deepEqual(errs(validatePark({ A: 40, B: 40, ops: [['flat', -40, -40, 40, 40, 0, 8]], marks: [{ k: 'trader', who: 'x', u: 0, v: 0, y: 0, on: 'floor', face: 90 }] })), []);
  const opOf = p => buildPark(lot({ props: [p] })).spec.ops.find(o => o[0] === 'ledge');
  assert.deepEqual(opOf({ id: 'pp-awning', u: 0, v: 0, y: 0, rot: 0, s: 2 }), opOf({ id: 'pp-awning', u: 0, v: 0, y: 0, rot: 0, scale: 2 }), 's and scale are the same');
  assert.ok(Math.abs(opOf({ id: 'pp-awning', u: 0, v: 0, y: 0, rot: 0, s: 2 })[5] - modelOf('pp-awning').ride.top[4] * 2) < 0.01, 'its roof at s 2');
  assert.equal(buildPark(lot({ props: [{ id: 'pp-awning', u: 0, v: 0, s: 9 }] })).ok, false, 's out of range is refused like scale');
  const kb = buildPark({ A: 60, B: 60, ops: [['flat', -60, -60, 60, 60, 0, 8]], props: [{ id: 'k-card-lighthouse', u: 0, v: 0, y: 0, rot: 0, scale: 2 }] }); assert.ok(kb.ok, JSON.stringify(errs(kb.faults)));
  const KP = makePlaceFrom(Object.assign({}, kb.spec, { id: '_kitcheck' }), { shapeOf: id => MAP_SHAPES.desert[id] || null }), kits = KP.mesh.filter(m => m.k === 'kit' && m.id === 'k-card-lighthouse');
  assert.equal(kits.length, 1, 'one look: ' + JSON.stringify(kits)); assert.equal(kits[0].s, 2);
  const lt = buildPark(lot({ props: [{ id: 'pp-awning', u: 0, v: 0, y: 0, rot: 45, look: 'pp-awning-look2', tint: 'ember' }] }));
  assert.ok(lt.ok); assert.ok(!lt.faults.some(f => /look "|tint "/.test(f.text)), 'a shape look and a tint are drawn: ' + JSON.stringify(lt.faults));
  const lm = lt.spec.mesh.find(m => m.k === 'kit'); assert.equal(lm.id, 'pp-awning-look2', 'the look model is drawn'); assert.equal(lm.col, 'ember', 'the col word is carried, drawn 35% toward white (propColC)'); assert.equal(propColC('ember', 'desert'), 0xff9e81);
  const sc = modelOf('pp-banner') ? 'pp-banner' : parkModels().find(m => !m.ride && m.art && !m.danger && !m.kinds.includes('shape')).id;
  const B2 = buildPark(lot({ props: [{ id: sc, u: 0, v: 0, rot: 30 }] })); assert.ok(B2.ok); const me = B2.spec.mesh.find(m => m.k === 'kit');
  assert.equal(me.rot, 30, 'scenery stands at its own angle: ' + sc); assert.ok(!B2.faults.some(f => /nearest quarter turn/.test(f.text)), 'no snap warning for look-only scenery');
});

test('ground: the editor\'s grid is laid as the floor (bilinear, as the editor reads it), checked, and steep cells warned; liquids are carried and drawn', () => {
  const nu = 41, h = new Array(nu * nu).fill(0); for (let j = 0; j < nu; j++) for (let i = 0; i < nu; i++) h[j * nu + i] = i >= 30 ? 2 : 0;
  const B = buildPark(lot({ ground: { step: 2, nu, nv: nu, h } })); assert.ok(B.ok, JSON.stringify(errs(B.faults))); assert.equal(B.spec.ops[0][0], 'ground', 'the ground takes the first floor op\'s place');
  const P = makePlaceFrom(Object.assign({}, B.spec, { id: '_groundcheck' }), {});
  assert.ok(Math.abs(ev(P, 30, 0, MODE_SIM).h - 2) < 1e-6); assert.ok(Math.abs(ev(P, 0, 0, MODE_SIM).h) < 1e-6); assert.ok(Math.abs(ev(P, 19, 0, MODE_SIM).h - 1) < 1e-6, 'bilinear between points');
  const on = buildPark(lot({ ops: [['flat', -40, -40, 40, 40, 0, 8], ['flat', 25, -5, 35, 5, 0.5, 2]], ground: { step: 2, nu, nv: nu, h } })), P2 = makePlaceFrom(Object.assign({}, on.spec, { id: '_groundcheck2' }), {});
  assert.ok(Math.abs(ev(P2, 30, 0, MODE_SIM).h - 0.5) < 1e-6, 'never under a placed piece');
  assert.ok(B.faults.every(f => f.code !== 'ground-steep')); const st = buildPark(lot({ ground: { step: 2, nu, nv: nu, h: h.map((x, k) => (k % nu === 20 ? 9 : 0)) } }));
  assert.ok(st.faults.some(f => f.code === 'ground-steep' && f.level === 'warn'), 'over 60 degrees between two points');
  assert.equal(buildPark(lot({ ground: { step: 2, nu, nv: nu, h: h.slice(1) } })).ok, false, 'h the wrong length'); assert.equal(buildPark(lot({ ground: { step: 2, nu, nv: nu, h: h.map(() => NaN) } })).ok, false);
  assert.ok(buildPark(lot({ ground: { step: 4, nu: 21, nv: 21, h: new Array(441).fill(1) } })).faults.some(f => f.code === 'ground' && /editor's grid for this park is 41 x 41 at step 2/.test(f.text)));
  const lq = buildPark(lot({ liquids: [{ k: 'lava', level: 0, cells: [[0, 0, 5]] }], liquidGrid: { step: 2, nu, nv: nu } })); assert.ok(lq.ok); assert.ok(!lq.faults.some(f => f.code === 'not-yet' && /liquid/.test(f.text)), 'liquids are drawn now'); assert.equal(lq.spec.liquids.length, 1); assert.deepEqual(lq.spec.liquidGrid, { step: 2, nu, nv: nu });
});

test('gates and starts: a blocked gate, a gate off its edge and a start inside a wall are faults', () => {
  const wall = validatePark(lot({ ops: [['flat', -40, -40, 40, 40, 0, 8], ['wall', -20, -40, 20, -37, 6]] }));
  assert.ok(wall.some(f => f.code === 'gate-blocked'), JSON.stringify(wall));
  const side = validatePark(lot({ gates: [{ side: '+u', u: 0, v: -40, w: 16 }] })); assert.ok(side.some(f => f.code === 'gate-side'), JSON.stringify(side));
  const inWall = validatePark(lot({ ops: [['flat', -40, -40, 40, 40, 0, 8], ['wall', -5, -5, 5, 5, 6]], marks: [{ k: 'start', u: 0, v: 0, face: 90 }] }));
  assert.ok(errs(inWall).some(f => f.code === 'start-blocked'), JSON.stringify(inWall));
  const drop = validatePark(lot({ ops: [['flat', -40, -40, 40, 40, 0, 8], ['wall', -10, -38, 10, -34, 6]] })); assert.ok(errs(drop).some(f => f.code === 'gate-blocked'), 'the drop point itself in a wall: ' + JSON.stringify(drop));
  assert.deepEqual(validatePark(lot()).filter(f => /^gate|^start/.test(f.code)), [], 'a clear lot');
});

test('a start mark\'s face is degrees, always (1 to 6 too)', () => {
  ensureCustom();
  for (const f of [3, 5, 273]) { const g = mk({ plan: true, test: { id: 'test-park', husks: 0 } }); run(g, 1, I); const r = loadParkInto(g, lot({ marks: [{ k: 'start', u: 0, v: -30, face: f }] }), {}); assert.ok(r.ok); assert.equal(r.start.face, f); assert.ok(Math.abs(riderInPark(g).face - f) < 0.5 || Math.abs(riderInPark(g).face - f) > 359.5, f + ' -> ' + riderInPark(g).face); }
});

test('moveOp: every op kind moved by du, dv, dy builds the same ground, moved', () => {
  const rec = { A: 60, B: 60, ops: [['flat', -20, -20, 20, 20, 1, 2], ['chan', 0, -15, 15, 5, 3, 1, 2, [[-15, 0], [15, 1]]], ['stairSet', 1, 1, -18, -10, -15, -9, 1, 3, 4, [-14, -10], 1], ['railLine', -5, 10, 5, 10, 1.5], ['ring', 10, 10, 2, 3, 1.2, [10, 10, 14, 14]], ['pool', [[-10, 10, 4]], 1, 1, 2, [-12, 10], [-8, 10]]] };
  const B0 = buildPark(rec); assert.ok(B0.ok, JSON.stringify(errs(B0.faults)));
  const moved = Object.assign({}, rec, { ops: rec.ops.map(o => moveOp(o, 7, -5, 2)) }), B1 = buildPark(moved); assert.ok(B1.ok, JSON.stringify(errs(B1.faults)));
  const P0 = makePlaceFrom(Object.assign({}, B0.spec, { id: '_mv0' }), { asDesigned: true }), P1 = makePlaceFrom(Object.assign({}, B1.spec, { id: '_mv1' }), { asDesigned: true });
  for (let u = -25; u <= 25; u += 1.5) for (let v = -25; v <= 25; v += 1.5) assert.ok(Math.abs(ev(P1, u + 7, v - 5, MODE_SIM).h - ev(P0, u, v, MODE_SIM).h - 2) < 1e-6 || Math.abs(ev(P0, u, v, MODE_SIM).h) < 1e-9 && Math.abs(ev(P1, u + 7, v - 5, MODE_SIM).h) < 1e-9, u + ',' + v);
  assert.equal(P0.rails.length, P1.rails.length); assert.deepEqual(moveMesh({ k: 'hand', a: [0, 1, 0], b: [1, 1, 0], foot: [0, 0] }, 1, 2, 3), { k: 'hand', a: [1, 4, 2], b: [2, 4, 2], foot: [3, 3] });
});

test('a park\'s sound props (WIRE.md 1 Dec night): prop(x, z, 1, kind) for a sand fall and a wind chime, brazier(x, z, 1) for a brazier post; the next park turns them off', () => {
  ensureCustom(); const g = mk({ plan: true, test: { id: CUSTOM_ID, husks: 0 } }); run(g, 1, I);
  const evs = () => { const L = []; g.drainEvents((type, a, b, c, data) => { if (type === 'prop' || type === 'brazier') L.push({ type, a, b, c, data }); }); return L; };
  const rec = lot({ props: [{ id: 'pp-sand-fall', u: 10, v: 10 }, { id: 'pp-wind-chimes', u: -10, v: 5 }, { id: 'pp-brazier', u: 0, v: 20 }, { id: 'pp-crate', u: 20, v: 20 }] });
  evs(); assert.ok(loadParkInto(g, rec, { sandbox: true, start: { u: 0, v: -30, face: 90 } }).ok);
  const on = evs(), P = customPlace(g), S = soundProps(P);
  assert.deepEqual(on.map(e => [e.type, e.c, e.data]), [['prop', 1, 'sand fall'], ['prop', 1, 'wind chime'], ['brazier', 1, null]]);
  for (let i = 0; i < 3; i++) { assert.equal(on[i].a, S[i].x); assert.equal(on[i].b, S[i].z); }
  const [x, z] = [P.x + 10 * P.c - 10 * P.s, P.z + 10 * P.s + 10 * P.c]; assert.ok(Math.abs(on[0].a - x) < 0.01 && Math.abs(on[0].b - z) < 0.01, 'world position from the park frame');
  assert.ok(loadParkInto(g, lot(), { sandbox: true, start: { u: 0, v: -30, face: 90 } }).ok);
  const off = evs(); assert.deepEqual(off.map(e => [e.type, e.c, e.data, e.a, e.b]), on.map(e => [e.type, 0, e.data, e.a, e.b]), 'the old park\'s sounds stop; the empty one starts none');
});

test('every other model the editor\'s asset panel offers (tools/park-extra-ids.txt, the Bible\'s not-in-ride list of 2 Dec) is a park model: placed, drawn, the tall ones solid', async () => {
  const { readFileSync } = await import('node:fs'); const ids = readFileSync(new URL('../tools/park-extra-ids.txt', import.meta.url), 'utf8').split('\n').map(s => s.trim()).filter(Boolean);
  assert.ok(ids.length >= 240); /* 254 until 5 Dec, when the 14 old Spell icons the tomes replaced left the panel */ for (const id of ids) { const M = modelOf(id); assert.ok(M && M.art, id + ' is in the park model table with its baked art'); }
  const pick = ['it-graftwrights-needle', 'e-ds-spear-husk', 'ds-a-pillar', 'pp-sign-boon', 'pp-floating-tomb', 'broker'].filter(id => ids.includes(id));
  const B = buildPark(lot({ A: 60, B: 60, ops: [['flat', -60, -60, 60, 60, 0, 8]], props: pick.map((id, i) => ({ id, u: -40 + i * 16, v: 0, rot: 0 })) })); assert.ok(B.ok, JSON.stringify(errs(B.faults)));
  for (const id of pick) assert.ok(B.spec.mesh.some(m => m.k === 'kit' && m.id === id), id + ' is drawn');
  assert.ok(B.spec.ops.some(o => o[0] === 'solid'), 'a tall one stands solid');
});
