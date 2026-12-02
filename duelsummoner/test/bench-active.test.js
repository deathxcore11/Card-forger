// __dsBench.active([i, j]) (dev only): two of the up to four hand summons are out and attack, the others stay in the hand; state() says which. list().summons names every summon and Fusion.
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.location = { search: '?dev=1', hash: '' };       // the dev gate reads the address once, at load: this file runs as a dev page
const { bootBench } = await import('../src/core/bench.js');
const { Game } = await import('../src/sim/game.js');
const { DEV } = await import('../src/core/devgate.js');

test('active([i, j]) puts two hand summons out and keeps the rest in the hand; list().summons has id, name, element, rank and lab id', { skip: !DEV && 'the dev gate is off' }, () => {
  const g = new Game(5, { mode: 'run', duelist: 'kael', offers: false, difficulty: 'easy' }); g.field.monsters.length = 4; g.field.bonusM = [0, 0, 0, 0];
  const B = bootBench({ game: g, host: { save: {} }, save: {}, mode: () => 'play', writeSave() {}, chimera: () => ({ state: 'ready' }) });
  assert.ok(B, 'the bench boots on a dev page');
  assert.equal(B.setHand('cinder-hatchling+kiln-snail@8,ember-wyvern+frost-lynx@8,bog-toad@5,gale-ferret@5'), 4);
  const ids = B.state().hand.map(h => h.id); assert.equal(ids.length, 4);
  assert.deepEqual(B.active([1, 3]), [1, 3]);
  const S = B.state(); assert.deepEqual(S.hand.map(h => h.id), ids, 'the hand keeps its order'); assert.deepEqual(S.hand.map(h => h.out), [false, true, false, true]);
  assert.deepEqual(g.field.monsters.filter(Boolean).map(m => m.id), [ids[1], ids[3]], 'only the two are on the field (they attack)'); assert.equal(S.chimera.state, 'ready');
  assert.deepEqual(B.active([0, 1]), [0, 1]); assert.deepEqual(g.field.monsters.filter(Boolean).map(m => m.id), [ids[0], ids[1]]);
  assert.equal(S.hand[1].lab, 'fx_wyv3__lynx'); assert.ok(S.hand[0].attack, 'the attack name');
  const L = B.list().summons, fx = L.find(r => r.id === ids[0]), basic = L.find(r => r.id === 'kiln-snail');
  assert.deepEqual(Object.keys(basic).sort(), ['element', 'elements', 'fused', 'id', 'lab', 'name', 'rank'].sort()); assert.equal(basic.lab, 'hm-kiln-snail-3'); assert.equal(basic.rank, 0); assert.equal(basic.element, 'fire');
  assert.equal(fx.rank, 1); assert.equal(fx.lab, 'fx_hat3__hm-kiln-snail-3'); assert.equal(fx.name, 'Kiln Hatchling');
});
