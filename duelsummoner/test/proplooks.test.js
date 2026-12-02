// A park prop's look and tint (the level editor's "Model look" and tint swatches) are drawn by the game: a shape look draws that model, a palette look and a tint recolour the drawn model.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPark } from '../src/sim/parkformat.js';
import { propColC, propLooks } from '../src/gen/world/parkstyle.js';
import { paletteById, applyLook } from '../src/gen/world/palette.js';
import { ROLE_OF, ROLE_REF, MODEL_ROLE, ROLES } from '../src/data/modelRoles.gen.js';
// (src/view/looks.js reads no page: it takes the geometry it is given)
const { recolorGeo, roleOf } = await import('../src/view/looks.js');
const kitRolesOf = p => Object.values(p.roles).filter(Number.isFinite).length;

const lot = props => ({ id: 'lot', A: 40, B: 40, ops: [['flat', -40, -40, 40, 40, 0, 8]], props });
const kitOf = B => B.spec.mesh.find(m => m.k === 'kit');

test('tints: the editor\'s seven words, each taken 35% toward white; none and unknown words', () => {
  const T = { ember: 0xff6a3d, bone: 0xefe6cf, rust: 0xa4472a, teal: 0x2fa39a, gold: 0xe8b14a, night: 0x2c2a48, black: 0x1a1716 };
  for (const [k, c] of Object.entries(T)) { const ch = s => Math.round(((c >> s) & 255) + (255 - ((c >> s) & 255)) * 0.35); assert.equal(propColC(k, 'desert'), (ch(16) << 16) | (ch(8) << 8) | ch(0), k); }
  assert.equal(propColC('none', 'desert'), null); assert.equal(propColC('violet', 'desert'), undefined);
});

test('a prop\'s look and tint reach its mesh entry, with no "not drawn yet" warning', () => {
  const B = buildPark(lot([{ id: 'pp-house-tower', u: 0, v: 0, look: 'scorched', tint: 'rust' }]));
  assert.ok(B.ok); const k = kitOf(B); assert.equal(k.id, 'pp-house-tower'); assert.equal(k.look, 'scorched'); assert.equal(k.col, 'rust');
  assert.ok(!B.faults.some(f => /not drawn|not laid|untinted/.test(f.text)), JSON.stringify(B.faults));
  const shape = buildPark(lot([{ id: 'pp-house-tower', u: 0, v: 0, look: 'pp-house-tower-look3' }])); assert.equal(kitOf(shape).id, 'pp-house-tower-look3', 'a look given as a model id draws that model'); assert.equal(kitOf(shape).look, undefined);
  const plain = buildPark(lot([{ id: 'pp-house-tower', u: 0, v: 0, look: 'base', tint: 'none' }])); assert.equal(kitOf(plain).look, undefined); assert.equal(kitOf(plain).col, undefined); assert.ok(!plain.faults.some(f => /look|tint/.test(f.text)));
  const odd = buildPark(lot([{ id: 'pp-house-tower', u: 0, v: 0, look: 'plaid', tint: 'violet' }])); assert.ok(odd.ok);
  assert.ok(odd.faults.some(f => /look "plaid" is neither a look/.test(f.text))); assert.ok(odd.faults.some(f => /col "violet" is not a col/.test(f.text))); assert.equal(kitOf(odd).look, undefined);
  for (const l of propLooks()) assert.ok(buildPark(lot([{ id: 'pp-crate', u: 0, v: 0, look: l }])).ok, l);
  const bad = buildPark(Object.assign(lot([]), { mesh: [{ k: 'kit', id: 'pp-crate', u: 0, v: 0, look: 'plaid' }] })); assert.equal(bad.ok, false, 'a mesh entry with a look the game does not have is refused');
});

// a model's colours play roles (src/data/modelRoles.gen.js); the palette's roles say what each becomes. A model with one sand tone, one gold, one glowing colour and one unknown:
const geoOf = (cols) => ({ attributes: { color: { array: new Float32Array(cols.flatMap(c => [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255])) } }, clone() { return { attributes: { color: { array: new Float32Array(this.attributes.color.array), needsUpdate: false } } }; } });
const rgb = (a, i) => (Math.round(a[i * 3] * 255) << 16) | (Math.round(a[i * 3 + 1] * 255) << 8) | Math.round(a[i * 3 + 2] * 255);
test('model roles: the seed palette recolours nothing; a role override changes that role\'s colours and no others; glow is read from the model\'s own flag', () => {
  const first = r => Number(Object.keys(ROLE_OF).find(k => ROLE_OF[k] === r)), SAND = first('stone'), GOLD = first('trim'), GLOW = 0xffb030, ODD = 0x123456, P = (c, glow) => ({ r: ((c >> 16) & 255) / 255, g: ((c >> 8) & 255) / 255, b: (c & 255) / 255, glow }), pal = [P(SAND, false), P(GOLD, false), P(GLOW, true)];
  const geo = geoOf([SAND, GOLD, GLOW, ODD]), seed = paletteById('open-desert');
  assert.equal(recolorGeo(geo, pal, seed.roles, null, 'x'), null, 'the seed palette: every role as made');
  assert.equal(kitRolesOf(seed), 0, 'and no look is laid');
  assert.equal(roleOf(SAND, false, 'x'), 'stone'); assert.equal(roleOf(GLOW, true, 'x'), 'glow');
  const g = recolorGeo(geo, pal, Object.assign({}, seed.roles, { stone: 0x405060 }), null, 'x'), a = g.attributes.color.array;
  assert.notEqual(rgb(a, 0), SAND, 'the stone colour changed'); assert.equal(rgb(a, 1), GOLD, 'trim did not'); assert.equal(rgb(a, 2), GLOW, 'glow did not'); assert.equal(rgb(a, 3), ODD, 'a colour with no role did not');
  const L = c => ((c >> 16) & 255) + ((c >> 8) & 255) + (c & 255), st = Object.keys(ROLE_OF).filter(k => ROLE_OF[k] === 'stone').map(Number).sort((a, b) => L(a) - L(b)), dark = st[Math.floor(st.length * 0.2)], light = st[Math.floor(st.length * 0.8)];
  const hi = recolorGeo(geoOf([light, dark]), [], { stone: 0x405060 }, null, 'x').attributes.color.array;
  assert.ok(L(rgb(hi, 0)) > L(rgb(hi, 1)), 'the lighter stone stays the lighter one');
  const gl = recolorGeo(geo, pal, Object.assign({}, seed.roles, { glow: 0x00ffcc }), null, 'x').attributes.color.array; assert.notEqual(rgb(gl, 2), GLOW, 'glow takes the glow role'); assert.equal(rgb(gl, 0), SAND);
  const t = recolorGeo(geo, pal, null, 0x808080, 'x').attributes.color.array; assert.ok(Math.abs(a[0] - 0) >= 0 && Math.abs(t[0] - geo.attributes.color.array[0] * 128 / 255) < 1e-6, 'a col multiplies, as the old tint did');
  assert.equal(geo.attributes.color.array[0], Math.fround(((SAND >> 16) & 255) / 255), 'the shared geometry is untouched');
});
test('model roles: a per-model override is read before the global table, and the block starts empty', () => {
  assert.deepEqual(MODEL_ROLE, {}, 'the override block starts empty'); const k = Number(Object.keys(ROLE_OF).find(c => ROLE_OF[c] === 'stone'));
  assert.equal(roleOf(k, false, 'any-model'), 'stone'); MODEL_ROLE['any-model'] = { [k]: 'trim' }; try { assert.equal(roleOf(k, false, 'any-model'), 'trim'); assert.equal(roleOf(k, false, 'other'), 'stone'); } finally { delete MODEL_ROLE['any-model']; } });
test('looks as roles: each look of the seed palette sets a colour for every role, dusk darkens the stone', () => {
  const seed = paletteById('open-desert'); for (const n of ['dusk', 'bleached', 'scorched', 'gilt', 'verdigris', 'bone']) { const E = applyLook(seed, n); for (const r of ROLES) assert.ok(Number.isFinite(E.roles[r]), n + ' ' + r); }
  const lum = c => ((c >> 16) & 255) + ((c >> 8) & 255) + (c & 255); assert.ok(lum(applyLook(seed, 'dusk').roles.stone) < lum(ROLE_REF.stone), 'dusk stone is darker than made');
});
