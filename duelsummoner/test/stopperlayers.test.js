// The show-stopper look as data (src/view/stopperlayers.js, src/view/statussig.js): event to layer list, order, lead, God Attack scaling, caps, status signatures.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planOf, emitPlan, Prims, CAPS, WEIGHT, KIND, GOD_R_MAX } from '../src/view/stopperlayers.js';
import { anchors, emitSig, STATUS } from '../src/view/statussig.js';
import { ELEMENTS } from '../src/data/fxramp.js';

const ev = (els, god, extra) => ({ els, order: els.slice(), god: !!god, rank: 2, radius: god ? 30 : 0, ...extra });
const perms = a => a.length < 2 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map(p => [x, ...p]));
const sig = (P, plan, calm) => { const out = []; for (const t of [0.1, 0.4, 0.8, 1.3, 2.0, 2.8]) { if (t > plan.dur) break; emitPlan(P, plan, t, calm); out.push([t, P.n - P.walls, P.walls]); } return out; };

test('layers follow the fuse order, the first fused leads and is biggest', () => {
  const p = planOf(ev(['ice', 'fire']));
  assert.deepEqual(p.layers.map(l => l.el), ['ice', 'fire']); assert.equal(p.n, 2); assert.equal(p.god, false);
  assert.ok(p.layers[0].R > p.layers[1].R); assert.equal(p.layers[1].carryEl, 'ice'); assert.equal(p.layers[0].carryEl, null);
  assert.ok(p.layers[0].big && !p.layers[1].big); assert.ok(WEIGHT[0] > WEIGHT[1]);
});
test('a God Attack: four elements, 3 s, scaled to the screen; fewer elements never are one', () => {
  const g = planOf(ev(['fire', 'ice', 'poison', 'wind'], true)), n = planOf(ev(['fire', 'ice', 'poison', 'wind'], false)), three = planOf(ev(['fire', 'ice', 'poison'], true));
  assert.equal(g.god, true); assert.equal(g.dur, 3); assert.ok(g.R >= 24 && g.R <= GOD_R_MAX); assert.ok(g.R > 2 * n.R); assert.equal(n.god, false); assert.equal(three.god, false);
  assert.equal(planOf(ev(['fire', 'ice', 'poison', 'wind'], true, { radius: 500 })).R, GOD_R_MAX);
});
test('the 24 orders of one element set draw 24 different things', () => {
  const set = ['fire', 'ice', 'lightning', 'dark'], seen = new Set(), P = new Prims();
  for (const o of perms(set)) { const p = planOf(ev(o, true)); emitPlan(P, p, 1.6, false); seen.add(Array.from(P.a.slice(0, P.n * 10), v => v.toFixed(2)).join() + '|' + p.layers.map(l => l.hex).join()); assert.equal(p.layers[0].el, o[0]); assert.equal(Math.max(...p.layers.map(l => l.R)), p.layers[0].R); }
  assert.equal(seen.size, 24);
  assert.equal(new Set(perms(set).map(o => planOf(ev(o, true)).layers.map(l => l.hex).join())).size, 24, 'the colour bands from the outside in differ for every order');
  assert.ok(new Set(perms(set).map(o => planOf(ev(o, true)).layers.map(l => l.ang0.toFixed(3) + l.dir).join())).size > 12, 'the turn and direction vary with the order');
});
test('caps: instance counts hold for every element, size and moment, calm or not', () => {
  const P = new Prims();
  for (const el of ELEMENTS) for (const god of [false, true]) { const els = god ? [el, ...ELEMENTS.filter(e => e !== el).slice(0, 3)] : [el, ELEMENTS[(ELEMENTS.indexOf(el) + 3) % 8]], p = planOf(ev(els, god));
    for (const calm of [false, true]) for (const [t, areas, walls] of sig(P, p, calm)) { assert.ok(areas <= p.areaCap, el + ' areas ' + areas + ' at ' + t); assert.ok(walls <= p.wallCap, el + ' walls ' + walls); assert.ok(areas > 0, el + ' draws something at ' + t); } }
  assert.ok(CAPS.godAreas <= 56 && CAPS.areas < CAPS.godAreas && CAPS.godWalls <= 5);
  for (const els of perms(['dark', 'fire', 'ice', 'earth'])) { const p = planOf(ev(els, true)); for (const [, a, w] of sig(P, p, false)) assert.ok(a <= CAPS.godAreas && w <= CAPS.godWalls); }
});
test('a God Attack builds up, peaks and fades: radius and strength over time', () => {
  const p = planOf(ev(['fire', 'ice', 'poison', 'wind'], true)), P = new Prims(), r = t => { const ph = emitPlan(P, p, t, false); return [ph.grow, ph.alpha]; };
  const a = r(0.1), b = r(1.5), c = r(2.9); assert.ok(a[0] < 0.4 && a[1] < 0.7, 'a short build-up'); assert.equal(b[0], 1); assert.equal(b[1], 1); assert.ok(c[1] < 0.2, 'a fade');
  assert.ok(r(0.2)[0] < r(1.0)[0]);
});
test('walls only for fire, ice and dark; the others draw areas only', () => {
  const P = new Prims(); for (const el of ELEMENTS) { const p = planOf(ev([el, 'wind'], false)); emitPlan(P, p, 1, false); const w = P.count(KIND.wall); if (['fire', 'ice', 'dark'].includes(el)) assert.ok(w >= 1, el); else assert.equal(w, 0, el); }
});
test('calm clock: nothing turns or steps (the same list at two times in the peak)', () => {
  const p = planOf(ev(['lightning', 'wind'], false)), P = new Prims(); emitPlan(P, p, 0.8, true); const a = Array.from(P.a.slice(0, P.n * 10)); emitPlan(P, p, 1.0, true); assert.deepEqual(a, Array.from(P.a.slice(0, P.n * 10)));
});
test('no primitive is non-finite and none is zero-sized', () => {
  const P = new Prims(); for (const els of [['fire', 'ice'], ['dark', 'earth', 'light', 'poison']]) { const p = planOf(ev(els, els.length === 4)); for (const t of [0, 0.05, 1, 2.9]) { emitPlan(P, p, t, false); for (let i = 0; i < P.n * 10; i++) assert.ok(Number.isFinite(P.a[i])); for (let i = 0; i < P.n; i++) assert.ok(P.a[i * 10 + 3] > 0); } }
});
test('status signatures: all eight have one look, at most three areas an anchor, anchors by delivery shape', () => {
  assert.equal(Object.keys(STATUS).length, 8); const P = new Prims(20);
  for (const el of ELEMENTS) { P.clear(); emitSig(P, el, 0, 0, 1, 0.3, 1, false); assert.ok(P.n >= 2 && P.n <= 3, el + ' ' + P.n); }
  const out = new Float32Array(25), rec = { x: 0, z: 0, x2: 10, z2: 0, dx: 1, dz: 0, r: 4, arc: 90 };
  assert.equal(anchors('point', rec, 0, out), 1); assert.equal(anchors('line', rec, 0, out), 4); assert.equal(anchors('fan', rec, 0, out), 3); assert.equal(anchors('ring', rec, 0.5, out), 5);
});
