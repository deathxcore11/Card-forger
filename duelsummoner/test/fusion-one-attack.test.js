// Fusion is one attack (the folded fusion rules): echoes past the layer cap, lightning jumps that carry statuses, wind that moves the ground, element boon capstones that grant keystones.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { spawnEnemy } from '../src/sim/enemies.js';
import { FUSION } from '../src/data/fusion.js';
import { makeBuild, fusionState, fusionTick, cast } from '../src/sim/fusion.js';

const basic = id => makeBuild(id, 0, null);
const mk = seed => { const g = new Game(seed || 5, { mode: 'run', duelist: 'kael', offers: false, difficulty: 'easy' }); g.spawnAcc = -1e9; g.god = true; for (let i = 0; i < g.en.max; i++) g.en.alive[i] = 0; return g; };
const crowd = (g, n, x0, z0, hp) => { const out = []; for (let k = 0; k < n; k++) { spawnEnemy(g, 'husk', { x: x0 + (k % 5) * 0.8, z: z0 + Math.floor(k / 5) * 0.8 }); g.en.hp[g.lastSlot] = hp || 1e6; out.push(g.lastSlot); } if (g.map.big) g.grid.center(g.p.x, g.p.z); g.grid.rebuild(g.en.max, g.en.x, g.en.z, g.en.alive); return out; };
const run = (g, s) => { for (let k = 0; k < Math.round(s * 60); k++) { g.t += 1 / 60; fusionTick(g, 1 / 60); } };

// a rank 4 attack of four layers: fire, lightning, poison, wind (Epic cap 4)
const epic4 = () => { const b1 = makeBuild('t1', 1, [basic('ember-wyvern'), basic('rune-apprentice')]), b2 = makeBuild('t2', 2, [b1, basic('toad')]), b3 = makeBuild('t3', 3, [b2, basic('ray')]); return makeBuild('t4', 4, [b3, basic('golem')]); };

test('FUS-16: a layer past the cap folds into the last layer as an echo (element and riders), not dropped', () => {
  const B = epic4(), last = B.chain[B.chain.length - 1];
  assert.equal(B.chain.length, FUSION.layerCap[4]);
  assert.equal(last.echoes && last.echoes.length, 1, 'the golem layer is an echo on the last layer');
  assert.equal(last.echoes[0].el, 'earth'); assert.ok(last.echoes[0].riders.includes('taunt'));
  assert.ok(B.riders.includes('taunt'), 'its riders join the build');
  assert.equal(B.els.length, 4, 'four elements carried, not three'); assert.deepEqual(B.els, ['fire', 'lightning', 'poison', 'wind']);
  const C = makeBuild('t5', 4, [B, basic('crab')]); assert.equal(C.chain[C.chain.length - 1].echoes.length, 2, 'echoes keep growing; earlier echoes carry over');
});

test('FUS-16: the first echo adds 25% of the last layer\'s hit, the second 12%, later ones none', () => {
  assert.deepEqual(FUSION.echoDmg, [0.25, 0.12]);
  const hurt = B => { const g = mk(), [i] = crowd(g, 1, g.p.x + 2, g.p.z, 5000); const h0 = g.en.hp[i]; cast(g, B, B.chain.length - 1, g.p.x, g.p.y + 1, g.p.z, -1, 1, null); run(g, 0.2); return h0 - g.en.hp[i]; };
  const strip = (B, n) => { const chain = B.chain.map(l => ({ ...l })), l = chain[chain.length - 1]; l.echoes = Array.from({ length: n }, () => ({ el: l.el, riders: [] })); if (!n) delete l.echoes; return { ...B, chain }; };       // echoes of the layer's own element, so only the damage share is measured (a new element would also start reactions)
  const B = makeBuild('t6', 4, [makeBuild('t5', 4, [epic4(), basic('crab')]), basic('imp')]);       // three echoes
  assert.equal(B.chain[B.chain.length - 1].echoes.length, 3);
  const d0 = hurt(strip(B, 0)), d1 = hurt(strip(B, 1)), d2 = hurt(strip(B, 2)), d3 = hurt(strip(B, 3));
  assert.ok(d0 > 0); assert.ok(Math.abs(d1 / d0 - 1.25) < 0.02, 'first echo +25%: ' + d1 / d0); assert.ok(Math.abs(d2 / d0 - 1.37) < 0.02, 'second +12%: ' + d2 / d0); assert.equal(d3, d2, 'a third echo adds no damage');
});
