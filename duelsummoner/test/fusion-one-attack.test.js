// Fusion is one attack (the folded fusion rules): echoes past the layer cap, lightning jumps that carry statuses, wind that moves the ground, element boon capstones that grant keystones.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { spawnEnemy } from '../src/sim/enemies.js';
import { FUSION } from '../src/data/fusion.js';
import { ELEMENTS } from '../src/data/elements.js';
import { makeBuild, fusionState, fusionTick, cast, applyStatus, buildFor, fusionAttack } from '../src/sim/fusion.js';
import { anyFusion, doFusion } from '../src/sim/field.js';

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

// ---- FUS-17: Lightning carries statuses, Wind carries the ground ----
const stat = (g, i) => fusionState(g).el[i];
const BIT = el => ELEMENTS[el].bit;

test('FUS-17: a Charged enemy\'s jump carries every status on it (Venom, Burn) to the enemy it lands on', () => {
  const g = mk(), B = { ...basic('rune-apprentice'), riders: ['chain'] }, [a, b] = crowd(g, 2, g.p.x + 4, g.p.z, 5000); g.en.x[b] = g.en.x[a] + 3; g.en.z[b] = g.en.z[a];
  g.grid.rebuild(g.en.max, g.en.x, g.en.z, g.en.alive);
  applyStatus(g, a, 'poison', B, 1); applyStatus(g, a, 'fire', B, 1); applyStatus(g, a, 'lightning', B, 1);
  assert.equal(stat(g, b) & (BIT('poison') | BIT('fire') | BIT('lightning')), 0, 'the far enemy starts clean');
  fusionState(g).bank = 0;       // no reaction bursts to confuse the bits
  cast(g, B, 0, g.p.x, g.p.y + 1, g.p.z, b, 1, null); run(g, 0.4);
  assert.ok(stat(g, b) & BIT('poison'), 'Venom jumped'); assert.ok(stat(g, b) & BIT('fire'), 'Burn jumped'); assert.ok(fusionState(g).venom[b] > 0);
});

test('FUS-17: a jump from an enemy that is not Charged carries nothing', () => {
  const g = mk(), B = { ...basic('ember-wyvern'), riders: ['chain'] }, [a, b] = crowd(g, 2, g.p.x + 4, g.p.z, 5000); g.en.x[b] = g.en.x[a] + 3; g.en.z[b] = g.en.z[a];
  g.grid.rebuild(g.en.max, g.en.x, g.en.z, g.en.alive); applyStatus(g, a, 'poison', B, 1); fusionState(g).bank = 0;
  cast(g, B, 0, g.p.x, g.p.y + 1, g.p.z, b, 1, null); run(g, 0.4);
  assert.equal(stat(g, b) & BIT('poison'), 0);
});

test('FUS-17: a wind hit moves the ground zones near it along the gust, and they are re-checked where they land', () => {
  const g = mk(), B = basic('ray'), [a] = crowd(g, 1, g.p.x + 6, g.p.z, 5000), S = fusionState(g), zn = { x: g.p.x + 6, z: g.p.z, r: 2, t: 6, dps: 4, el: 'fire', B: null, lvl: 1 };
  S.zones.push(zn); const x0 = zn.x; applyStatus(g, a, 'wind', B, 1); run(g, 1);
  assert.ok(zn.x > x0 + 1.5, 'the zone was blown away from the player: ' + (zn.x - x0)); assert.ok(zn.vx > 0);
  run(g, 3); assert.equal(zn.vx, 0, 'the gust dies down'); const x1 = zn.x; run(g, 1); assert.equal(zn.x, x1);
});

test('FUS-17: at most 8 zones move at once, the oldest stop first', () => {
  const g = mk(), B = basic('ray'), [a] = crowd(g, 1, g.p.x + 6, g.p.z, 5000), S = fusionState(g), Z = [];
  for (let k = 0; k < 10; k++) { const zn = { x: g.p.x + 6 + k * 0.1, z: g.p.z, r: 1, t: 8, dps: 1, el: 'fire', B: null, lvl: 1 }; Z.push(zn); S.zones.push(zn); }
  applyStatus(g, a, 'wind', B, 1); assert.equal(S.moving.length, 8); assert.ok(!(Z[0].vx > 0) && !(Z[1].vx > 0), 'the two oldest stopped'); for (let k = 2; k < 10; k++) assert.ok(Z[k].vx > 0, 'zone ' + k + ' moves');
});

test('FUS-17: a reaction cloud a wind build makes drifts with the gust and keeps its statuses on what stands in it', () => {
  const g = mk(), B = { ...basic('ray'), els: ['wind', 'poison'] }, [a, b] = crowd(g, 2, g.p.x + 6, g.p.z, 5000), S = fusionState(g);
  g.en.x[b] = g.p.x + 12; g.en.z[b] = g.p.z; g.grid.rebuild(g.en.max, g.en.x, g.en.z, g.en.alive);
  applyStatus(g, a, 'poison', B, 1); applyStatus(g, a, 'wind', B, 1); const cl = S.zones.find(z => z.cloud); assert.ok(cl, 'Miasma left a cloud'); assert.deepEqual(cl.cloud.slice().sort(), ['poison', 'wind']);
  assert.ok(cl.vx > 0, 'it drifts at once'); run(g, 2); assert.ok(cl.x > g.p.x + 8, 'it drifted along the gust: ' + (cl.x - g.p.x));
  g.en.x[b] = cl.x; g.en.z[b] = cl.z; g.grid.rebuild(g.en.max, g.en.x, g.en.z, g.en.alive); run(g, 0.5); assert.ok(stat(g, b) & BIT('poison'), 'a bystander in the cloud is poisoned');
});

// ---- FUS-20: an element boon line's capstone gives that element's keystone to every Fusion carrying the element ----
test('FUS-20: the Earth capstone gives Aftershock to a Fusion that carries Earth (not an Epic, not its Line); three takes are not enough', () => {
  const g = mk(), id = anyFusion('ember-wyvern', 'pebble-golemling'); g.field.monsters = [{ id: 'ember-wyvern', level: 10, x: 0, y: 0, z: 0 }, { id: 'pebble-golemling', level: 10, x: 0, y: 0, z: 0 }];
  assert.ok(doFusion(g, id)); g.fxMut[id] = null; const B0 = buildFor(g, id); assert.ok(B0.els.includes('earth')); assert.equal(B0.key, null, 'a rank 1 Fusion has no keystone of its own');
  crowd(g, 6, g.p.x + 6, g.p.z + 2); const m = g.field.monsters.find(Boolean); Object.assign(m, { x: g.p.x, y: g.p.y + 2, z: g.p.z });
  const again = () => { fusionState(g).q.length = 0; assert.ok(fusionAttack(g, m)); return fusionState(g).q.filter(v => v.kind === 'again').length; };
  g.blessings = ['earth', 'earth', 'earth']; assert.equal(buildFor(g, id), B0, 'three takes: no keystone'); assert.equal(again(), 0);
  g.blessings = ['earth', 'earth', 'earth', 'earth']; const B = buildFor(g, id); assert.deepEqual(B.keyx, ['earth']); assert.equal(again(), 1, 'Aftershock repeats the attack'); assert.equal(buildFor(g, id), B, 'cached');
  g.blessings = ['wind', 'wind', 'wind', 'wind']; assert.equal(buildFor(g, id), B0, 'a Wind capstone does nothing for a Fusion without Wind');
});
