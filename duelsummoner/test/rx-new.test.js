// The 12 reactions of light and dark (ATK-22, decided 11 Dec): each element pair with Light or Dark has its own reaction in place of the Prism and Hex fallbacks,
// once both elements are remade (src/data/moves.js SIG_ON). Rules: src/sim/fusion.js rx12(); names and numbers: src/data/fusion.js RX_NEW, RX12.
import './sig-all-on.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { spawnEnemy } from '../src/sim/enemies.js';
import { FUSION, RX_NEW, RX12, reactionOf } from '../src/data/fusion.js';
import { SIG_ON, CC } from '../src/data/moves.js';
import { ELEMENTS } from '../src/data/elements.js';
import { damageEnemy } from '../src/sim/combat.js';
import { makeBuild, fusionState, fusionTick, applyStatus } from '../src/sim/fusion.js';

const B = makeBuild('ember-wyvern', 0, null);
const mk = () => { const g = new Game(5, { mode: 'run', duelist: 'kael', offers: false, difficulty: 'easy' }); g.spawnAcc = -1e9; g.god = true; for (let i = 0; i < g.en.max; i++) g.en.alive[i] = 0; return g; };
// enemies at offsets [dx, dz] from a spot 6 m in front of the duelist, with plenty of health
const put = (g, offs) => { const x0 = g.p.x + 6, z0 = g.p.z, out = []; for (const [dx, dz] of offs) { spawnEnemy(g, 'husk', { x: x0 + dx, z: z0 + dz }); g.en.hp[g.lastSlot] = 1e6; out.push(g.lastSlot); }
  g.grid.rebuild(g.en.max, g.en.x, g.en.z, g.en.alive); return out; };
const run = (g, s) => { for (let k = 0; k < Math.round(s * 60); k++) { g.t += 1 / 60; fusionTick(g, 1 / 60); g.grid.rebuild(g.en.max, g.en.x, g.en.z, g.en.alive); } };
const BIT = el => ELEMENTS[el].bit, has = (g, i, el) => !!(fusionState(g).el[i] & BIT(el));
// the hits a step lands, by enemy: [damage, crit]
function hits(g, fn) { const out = [], em = g.emit.bind(g); g.emit = (ty, a, b, c, d) => { if (ty === 'hit') out.push([a, d & 1, b, c]); return em(ty, a, b, c, d); }; fn(); g.emit = em; return out; }
const at = (g, out, i) => out.filter(h => Math.abs(h[2] - g.en.x[i]) < 1e-6 && Math.abs(h[3] - g.en.z[i]) < 1e-6);
const react = (g, i, first, then) => { applyStatus(g, i, first, B); applyStatus(g, i, then, B); };
const fired = (g, name) => fusionState(g).reactBy[name] | 0;

test('every pair with Light or Dark has its own reaction once both elements are remade; until then Prism and Hex stand', () => {
  assert.equal(Object.keys(RX_NEW).length, 12); assert.deepEqual(Object.keys(RX12).sort(), Object.values(RX_NEW).sort());
  for (const [k, name] of Object.entries(RX_NEW)) { const [a, b] = k.split('+'); assert.equal(reactionOf(a, b), name, k); assert.equal(reactionOf(b, a), name, k + ' either way round'); }
  assert.equal(reactionOf('light', 'dark'), 'Eclipse', 'Eclipse stays'); assert.equal(reactionOf('fire', 'ice'), 'Steam', 'the 15 of the other elements stay');
  SIG_ON.delete('dark'); try { assert.equal(reactionOf('fire', 'dark'), 'Hex'); assert.equal(reactionOf('fire', 'light'), 'Solar Flare'); } finally { SIG_ON.add('dark'); }
  SIG_ON.delete('fire'); try { assert.equal(reactionOf('fire', 'light'), 'Prism'); } finally { SIG_ON.add('fire'); }
});

test('Solar Flare: the Burning in the flash are Revealed, and its hit on everything in it always crits', () => {
  const g = mk(), [a, b, c] = put(g, [[0, 0], [1.5, 0], [0, 1.5]]); applyStatus(g, b, 'fire', B);
  const out = hits(g, () => react(g, a, 'fire', 'light')); assert.equal(fired(g, 'Solar Flare'), 1);
  assert.ok(has(g, b, 'light'), 'the Burning neighbour is Revealed'); assert.ok(!has(g, c, 'light'), 'one not Burning is not');
  for (const i of [a, b, c]) { const h = at(g, out, i); assert.ok(h.length >= 1, 'all three are hit'); assert.ok(h.every(x => x[1] === 1), 'every hit of the flash crits'); }
});

test('Refract: three rays out of the frozen enemy hit the next ones on their lines and Chill them', () => {
  const g = mk(), [a, b, c] = put(g, [[0, 0], [3, 0], [5.5, 0]]), S = fusionState(g);       // straight on, away from the duelist: the first ray
  const out = hits(g, () => react(g, a, 'ice', 'light')); assert.equal(fired(g, 'Refract'), 1);
  for (const i of [b, c]) { assert.ok(at(g, out, i).length >= 1, 'hit by the ray'); assert.ok(has(g, i, 'ice') && S.chill[i] >= 1, 'and Chilled'); }
});

test('Judgement: a pillar on the enemy, then its chain, and every hit of it crits', () => {
  const g = mk(), [a, b] = put(g, [[0, 0], [2.5, 0]]);
  const out = hits(g, () => react(g, a, 'lightning', 'light')); assert.equal(fired(g, 'Judgement'), 1);
  for (const i of [a, b]) { const h = at(g, out, i); assert.ok(h.length >= 1); assert.ok(h.every(x => x[1] === 1), 'crit'); }
});

test('Purge: the Venom near is spent at once as one hit, and the duelist heals a little', () => {
  const g = mk(), [a, b] = put(g, [[0, 0], [1.5, 0]]), S = fusionState(g); for (let k = 0; k < 6; k++) { applyStatus(g, a, 'poison', B); applyStatus(g, b, 'poison', B); }
  g.p.hp = g.p.maxHp * 0.5; const hp0 = g.p.hp, eb = g.en.hp[b];
  applyStatus(g, a, 'light', B); assert.equal(fired(g, 'Purge'), 1);
  assert.equal(S.venom[a], 0); assert.equal(S.venom[b], 0); assert.ok(!has(g, b, 'poison'), 'the Venom is burnt off');
  assert.ok(g.en.hp[b] < eb, 'it landed as a hit'); assert.ok(g.p.hp > hp0, 'healed'); assert.ok(g.p.hp - hp0 <= g.p.maxHp * RX12.Purge.heal * RX12.Purge.most + 1e-9, 'a little');
});

test('Aurora: a curtain drifts away from the duelist, Revealing and pushing what it passes', () => {
  const g = mk(), [a, b] = put(g, [[0, 0], [4, 0]]), S = fusionState(g); react(g, a, 'wind', 'light'); assert.equal(fired(g, 'Aurora'), 1);
  const zn = S.zones.find(z => z.rx === 'Aurora'); assert.ok(zn, 'a curtain stands'); const x0 = zn.x;
  run(g, 1.5); assert.ok(zn.x > x0 + 2, 'it drifts away from the duelist: ' + (zn.x - x0)); assert.ok(has(g, b, 'light'), 'what it passes is Revealed'); assert.ok(S.kvx[b] > 0 || g.en.x[b] > g.p.x + 10, 'and pushed on');
});

test('Gild: a gold statue for a moment; killed while gilded, it drops a coin', () => {
  const g = mk(), [a, b] = put(g, [[0, 0], [3, 0]]), S = fusionState(g); react(g, a, 'earth', 'light'); assert.equal(fired(g, 'Gild'), 1);
  assert.equal(g.en.cc[a], CC.stop, 'held'); assert.ok(S.gild[a] > 0);
  const c0 = g.coins + g.coinFrac; g.en.hp[a] = 1; damageEnemy(g, a, 10, { noCrit: true }); assert.ok(!g.en.alive[a]); assert.ok(g.coins + g.coinFrac > c0, 'a coin');
  const c1 = g.coins + g.coinFrac; g.en.hp[b] = 1; damageEnemy(g, b, 10, { noCrit: true }); assert.equal(g.coins + g.coinFrac, c1, 'an enemy never gilded drops none');
});

test('Ghostfire: the Burn cannot go out while Cursed, and on death it jumps with the Curse', () => {
  const g = mk(), [a, b] = put(g, [[0, 0], [3, 0]]), S = fusionState(g); react(g, a, 'fire', 'dark'); assert.equal(fired(g, 'Ghostfire'), 1);
  S.elT[a * 8 + 7] = 20;       // kept Cursed
  run(g, FUSION.statusT + 2); assert.ok(has(g, a, 'fire'), 'still Burning past the Burn\'s own time'); assert.ok(g.en.burn[a] > 0);
  g.en.hp[a] = 1; damageEnemy(g, a, 10, { noCrit: true }); assert.ok(has(g, b, 'fire') && has(g, b, 'dark'), 'fire and Curse jumped'); assert.equal(S.ghost[b], RX12.Ghostfire.jumps, 'one jump spent');
  S.elT[b * 8 + 7] = 0.1; run(g, FUSION.statusT + 1); assert.ok(!has(g, b, 'fire'), 'no longer Cursed, it goes out'); assert.equal(S.ghost[b], 0);
});

test('Gravefrost: the Cursed enemy Freezes and bursts into shards that Curse those near', () => {
  const g = mk(), [a, b] = put(g, [[0, 0], [2, 0]]), eb = g.en.hp[b];
  react(g, a, 'ice', 'dark'); assert.equal(fired(g, 'Gravefrost'), 1);
  assert.ok(g.en.root[a] >= 2, 'frozen'); assert.ok(has(g, b, 'dark'), 'the shards Curse'); assert.ok(g.en.hp[b] < eb, 'and hurt');
});

test('Black Arc: the chain jumps only between Cursed enemies, and never weakens', () => {
  const g = mk(), [a, b, c, d] = put(g, [[0, 0], [3, 0], [0, 2], [6, 0]]); applyStatus(g, b, 'dark', B); applyStatus(g, d, 'dark', B);
  const out = hits(g, () => react(g, a, 'lightning', 'dark')); assert.equal(fired(g, 'Black Arc'), 1);
  const hb = at(g, out, b), hd = at(g, out, d); assert.equal(hb.length, 1); assert.equal(hd.length, 1); assert.equal(at(g, out, c).length, 0, 'the nearer one not Cursed is passed over');
  assert.ok(Math.abs(hb[0][0] - hd[0][0]) < 1e-6, 'the second jump hits as hard as the first');
});

test('Blight: the Venom doubles, stacks to twice the cap, and does not run out while Cursed', () => {
  const g = mk(), [a, b] = put(g, [[0, 0], [3, 0]]), S = fusionState(g); for (let k = 0; k < 5; k++) applyStatus(g, a, 'poison', B);
  assert.equal(S.venom[a], 5); applyStatus(g, a, 'dark', B); assert.equal(fired(g, 'Blight'), 1); assert.equal(S.venom[a], 10, 'doubled');
  S.rc[a] = 1e3; S.elT[a * 8 + 7] = 30; for (let k = 0; k < 60; k++) applyStatus(g, a, 'poison', B); assert.equal(S.venom[a], FUSION.venomCap * 2, 'twice the cap');
  S.rc[b] = 1e3; applyStatus(g, b, 'dark', B); for (let k = 0; k < 60; k++) applyStatus(g, b, 'poison', B); assert.equal(S.venom[b], FUSION.venomCap, 'a Cursed enemy never Blighted keeps the cap');
  run(g, FUSION.poisonT + 2); assert.ok(has(g, a, 'poison') && S.venom[a] > 0, 'still Venomed past the Venom\'s own time');
});

test('Shroud: a dark cloud where enemies are Cursed and wander', () => {
  const g = mk(), [a, b] = put(g, [[0, 0], [1.5, 0]]), S = fusionState(g); react(g, a, 'wind', 'dark'); assert.equal(fired(g, 'Shroud'), 1);
  assert.ok(S.zones.find(z => z.rx === 'Shroud' && z.cloud)); run(g, 0.3);
  assert.equal(g.en.cc[b], CC.wander, 'it wanders'); assert.ok(has(g, b, 'dark'), 'Cursed');
});

test('Sinkhole: a pit that holds and Curses what falls in, and drags those near toward it', () => {
  const g = mk(), [a, b] = put(g, [[0, 0], [4, 0]]), S = fusionState(g), ea = g.en.hp[a]; react(g, a, 'earth', 'dark'); assert.equal(fired(g, 'Sinkhole'), 1);
  run(g, 0.3); assert.equal(g.en.cc[a], CC.stop, 'held'); assert.ok(g.en.hp[a] < ea, 'hurt'); assert.ok(has(g, a, 'dark'));
  assert.ok(S.kvx[b] < 0 || g.en.x[b] < g.p.x + 10, 'the one near is dragged toward the pit');
});
