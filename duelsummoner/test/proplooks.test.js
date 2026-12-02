// A park prop's look and tint (the level editor's "Model look" and tint swatches) are drawn by the game: a shape look draws that model, a palette look and a tint recolour the drawn model.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';
import { buildPark } from '../src/sim/parkformat.js';
import { propTintC, PROP_LOOKS } from '../src/gen/world/parkstyle.js';
import { recolorGeo } from '../src/view/looks.js';

const lot = props => ({ id: 'lot', A: 40, B: 40, ops: [['flat', -40, -40, 40, 40, 0, 8]], props });
const kitOf = B => B.spec.mesh.find(m => m.k === 'kit');

test('tints: the editor\'s seven words, each taken 35% toward white; none and unknown words', () => {
  const T = { ember: 0xff6a3d, bone: 0xefe6cf, rust: 0xa4472a, teal: 0x2fa39a, gold: 0xe8b14a, night: 0x2c2a48, black: 0x1a1716 };
  for (const [k, c] of Object.entries(T)) { const ch = s => Math.round(((c >> s) & 255) + (255 - ((c >> s) & 255)) * 0.35); assert.equal(propTintC(k, 'desert'), (ch(16) << 16) | (ch(8) << 8) | ch(0), k); }
  assert.equal(propTintC('none', 'desert'), null); assert.equal(propTintC('violet', 'desert'), undefined);
});

test('a prop\'s look and tint reach its mesh entry, with no "not drawn yet" warning', () => {
  const B = buildPark(lot([{ id: 'pp-house-tower', u: 0, v: 0, look: 'scorched', tint: 'rust' }]));
  assert.ok(B.ok); const k = kitOf(B); assert.equal(k.id, 'pp-house-tower'); assert.equal(k.look, 'scorched'); assert.equal(k.tintC, propTintC('rust', 'desert'));
  assert.ok(!B.faults.some(f => /not drawn|not laid|untinted/.test(f.text)), JSON.stringify(B.faults));
  const shape = buildPark(lot([{ id: 'pp-house-tower', u: 0, v: 0, look: 'pp-house-tower-look3' }])); assert.equal(kitOf(shape).id, 'pp-house-tower-look3', 'a look given as a model id draws that model'); assert.equal(kitOf(shape).look, undefined);
  const plain = buildPark(lot([{ id: 'pp-house-tower', u: 0, v: 0, look: 'base', tint: 'none' }])); assert.equal(kitOf(plain).look, undefined); assert.equal(kitOf(plain).tintC, undefined); assert.ok(!plain.faults.some(f => /look|tint/.test(f.text)));
  const odd = buildPark(lot([{ id: 'pp-house-tower', u: 0, v: 0, look: 'plaid', tint: 'violet' }])); assert.ok(odd.ok);
  assert.ok(odd.faults.some(f => /look "plaid" is neither a look/.test(f.text))); assert.ok(odd.faults.some(f => /tint "violet" is not a tint/.test(f.text))); assert.equal(kitOf(odd).look, undefined);
  for (const l of PROP_LOOKS) assert.ok(buildPark(lot([{ id: 'pp-crate', u: 0, v: 0, look: l }])).ok, l);
  const bad = buildPark(Object.assign(lot([]), { mesh: [{ k: 'kit', id: 'pp-crate', u: 0, v: 0, look: 'plaid' }] })); assert.equal(bad.ok, false, 'a mesh entry with a look the game does not have is refused');
});

// the models thread's look recipes, as the game loads them (assets/models/looks-desert.js); skipped where the shared assets are not mounted
const LOOKS_JS = new URL('../assets/models/looks-desert.js', import.meta.url).pathname;
test('recolour: the look recipe per palette colour (glow kept as glow), then the tint multiplied over it', { skip: !existsSync(LOOKS_JS) && 'assets/models/looks-desert.js is not here' }, () => {
  const ctx = {}; vm.runInNewContext(readFileSync(LOOKS_JS, 'utf8'), ctx); const L = ctx.DS_LOOKS; assert.ok(L && L.apply);
  const pal = [{ r: 0xc8 / 255, g: 0xa0 / 255, b: 0x6e / 255, glow: false }, { r: 1, g: 0xb0 / 255, b: 0x30 / 255, glow: true }];
  const col = new Float32Array([pal[0].r, pal[0].g, pal[0].b, pal[1].r, pal[1].g, pal[1].b]);
  const geo = { attributes: { color: { array: col } }, clone() { return { attributes: { color: { array: new Float32Array(this.attributes.color.array), needsUpdate: false } } }; } };
  assert.equal(recolorGeo(geo, pal, null, null, L), null, 'nothing to change');
  const tc = propTintC('teal', 'desert'), g = recolorGeo(geo, pal, 'scorched', tc, L), out = g.attributes.color.array;
  const want = (c, glow) => { const o = L.apply(c, glow, 'scorched'); return [((o >> 16) & 255) / 255 * ((tc >> 16) & 255) / 255, ((o >> 8) & 255) / 255 * ((tc >> 8) & 255) / 255, (o & 255) / 255 * (tc & 255) / 255]; };
  const w = [...want(0xc8a06e, false), ...want(0xffb030, true)];
  for (let i = 0; i < 6; i++) assert.ok(Math.abs(out[i] - w[i]) < 1e-6, i + ': ' + out[i] + ' vs ' + w[i]);
  assert.notDeepEqual([...out.slice(0, 3)], [...col.slice(0, 3)], 'scorched changes the sand'); assert.equal(col[0], Math.fround(pal[0].r), 'the shared geometry is untouched');
  assert.ok(g.attributes.color.needsUpdate);
});
