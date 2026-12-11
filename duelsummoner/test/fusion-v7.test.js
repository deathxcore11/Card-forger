// Lab Version 7 rules the game now runs (src/sim/fusion.js, numbers in src/data/fusion.js; the lab's code is src/lab/fusion.js and design/fusion-lab/sim.js):
// the mutation roll and what Twin-Core and Prismatic do, riders, the Fire, Earth and Wind keystones, the lab's naming rule, and the named pairs' baked bodies.
import './sig-all-off.mjs';       // the Lab v7 rules on the old shapes (Frost Lynx's old claw is the elite example); the remade attacks: test/sig-moves.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Game } from '../src/sim/game.js';
import { spawnEnemy } from '../src/sim/enemies.js';
import { Rng, makeStreams } from '../src/sim/rng.js';
import { FUSION } from '../src/data/fusion.js';
import { FUSIONS } from '../src/data/cards.js';
import { makeBuild, buildOf, buildFor, rollMutation, mutationFor, mutated, fusionState, fusionTick, fusionAttack, cast } from '../src/sim/fusion.js';
import { anyFusion, doFusion, namedOf } from '../src/sim/field.js';
import { FUSION_LIST, GODS } from '../src/data/roster.js';
import { labIdOf } from '../src/data/basics.js';

const basic = id => makeBuild(id, 0, null);
const mk = seed => { const g = new Game(seed || 5, { mode: 'run', duelist: 'kael', offers: false, difficulty: 'easy' }); g.spawnAcc = -1e9; g.god = true; for (let i = 0; i < g.en.max; i++) g.en.alive[i] = 0; return g; };
const crowd = (g, n, x0, z0, hp) => { const out = []; for (let k = 0; k < n; k++) { spawnEnemy(g, 'husk', { x: x0 + (k % 5) * 0.8, z: z0 + Math.floor(k / 5) * 0.8 }); g.en.hp[g.lastSlot] = hp || 1e6; out.push(g.lastSlot); } if (g.map.big) g.grid.center(g.p.x, g.p.z); g.grid.rebuild(g.en.max, g.en.x, g.en.z, g.en.alive); return out; };
const run = (g, s) => { for (let k = 0; k < Math.round(s * 60); k++) { g.t += 1 / 60; fusionTick(g, 1 / 60); } };

test('the mutation roll is the lab\'s: 80% standard, 15% Twin-Core, 5% Prismatic, one draw for the kind, then the element and the rider', () => {
  const lab = readFileSync(new URL('../src/lab/fusion.js', import.meta.url), 'utf8');
  assert.ok(/m<\.05\)\{const el=FX_ELS\.filter/.test(lab) && /else if\(m<\.2\)mut=\{k:'twin'\}/.test(lab), 'the lab file still rolls at 0.05 and 0.2');
  assert.deepEqual(FUSION.mutation, { prism: 0.05, twin: 0.2 }); assert.deepEqual(FUSION.secretRiders, ['split', 'puddle', 'chain', 'pull', 'heal', 'jump', 'coin']);
  const r = new Rng(12345), n = { std: 0, twin: 0, prism: 0 }, N = 40000;
  for (let k = 0; k < N; k++) { const m = rollMutation(() => r.next(), ['fire']); n[m ? m.k : 'std']++; if (m && m.k === 'prism') { assert.notEqual(m.el, 'fire', 'Prismatic brings an element the build lacks'); assert.ok(FUSION.secretRiders.includes(m.rider)); } }
  assert.ok(Math.abs(n.std / N - 0.8) < 0.01 && Math.abs(n.twin / N - 0.15) < 0.01 && Math.abs(n.prism / N - 0.05) < 0.006, JSON.stringify(n));
  const seq = [0.5, 0.1, 0.03, 0.99, 0.0]; let i = 0; const it = () => seq[i++];
  assert.equal(rollMutation(it, []), null); assert.deepEqual(rollMutation(it, []), { k: 'twin' }); assert.deepEqual(rollMutation(it, ['fire', 'ice']), { k: 'prism', el: 'dark', rider: 'split' }, 'the lab\'s element order and rider order');
});

test('the roll comes from the run\'s own fusion dice: the same seed gives the same mutations, and the four older streams do not move', () => {
  // the four streams as they were before the fusion stream was added (splitmix32 chain over four names)
  const sm = x => { x = (x + 0x9E3779B9) | 0; let z = x; z = Math.imul(z ^ (z >>> 16), 0x85EBCA6B); z = Math.imul(z ^ (z >>> 13), 0xC2B2AE35); return (z ^ (z >>> 16)) >>> 0; };
  for (const seed of [1, 5, 99991]) { const S = makeStreams(seed); let k = sm(seed >>> 0); for (const name of ['spawn', 'loot', 'combat', 'cosmetic']) { k = sm(k); assert.equal(S[name].next(), new Rng(k).next(), name + ' unchanged'); } }
  const roll = seed => { const g = mk(seed), out = []; for (const [a, b] of [['cinder-hatchling', 'kiln-snail'], ['ember-wyvern', 'frost-lynx'], ['bog-toad', 'gale-ferret'], ['hollow-shade', 'ash-fledgling']]) { const id = anyFusion(a, b); out.push(JSON.stringify(mutationFor(g, id))); assert.equal(JSON.stringify(mutationFor(g, id)), out[out.length - 1], 'rolled once per Fusion per run'); } return out.join(); };
  assert.equal(roll(7), roll(7)); let differs = false; for (let s = 8; s < 60 && !differs; s++) differs = roll(s) !== roll(7); assert.ok(differs, 'another seed rolls otherwise');
  assert.equal(mutationFor(mk(), 'twinflare-tyrant'), null, 'the lab\'s named pairs never roll');
});

test('doFusion rolls the mutation; a Twin-Core build fires its attack again at 60% 0.15 s later', () => {
  const g = mk(); const id = anyFusion('cinder-hatchling', 'kiln-snail'); g.field.monsters = [{ id: 'cinder-hatchling', level: 10, x: 0, y: 0, z: 0 }, { id: 'kiln-snail', level: 10, x: 0, y: 0, z: 0 }];
  assert.ok(doFusion(g, id)); assert.ok(id in g.fxMut, 'rolled at the fusion');
  g.fxMut[id] = { k: 'twin' }; const B = buildFor(g, id); assert.equal(B.twin, true); assert.equal(B.mut, 'twin'); assert.equal(buildFor(g, id), B, 'cached');
  crowd(g, 6, g.p.x + 6, g.p.z + 2); const m = g.field.monsters.find(Boolean); Object.assign(m, { x: g.p.x, y: g.p.y + 2, z: g.p.z });
  assert.ok(fusionAttack(g, m)); const again = fusionState(g).q.filter(v => v.kind === 'again'); assert.equal(again.length, 1); assert.equal(again[0].sc, FUSION.twin.scale); assert.ok(Math.abs(again[0].t - g.t - FUSION.twin.delay) < 1e-9);
  g.fxMut[id] = null; fusionState(g).q.length = 0; assert.ok(fusionAttack(g, m)); assert.equal(fusionState(g).q.filter(v => v.kind === 'again').length, 0, 'standard: no second shot');
});

test('Prismatic: an extra element past the cap of four, put on by layer 1, and a secret rider', () => {
  const A = makeBuild('f1', 1, [basic('ember-wyvern'), basic('rime')]), P = mutated(A, { k: 'prism', el: 'poison', rider: 'puddle' });
  assert.deepEqual(P.els, ['fire', 'ice', 'poison']); assert.deepEqual(P.extra, ['poison']); assert.ok(P.riders.includes('puddle')); assert.equal(P.mut, 'prism'); assert.deepEqual(A.els, ['fire', 'ice'], 'the plain build is untouched');
  const T = makeBuild('t', 3, [makeBuild('a', 2, [makeBuild('a1', 1, [basic('ember-wyvern'), basic('rime')]), basic('rune-apprentice')]), basic('shade')]); assert.equal(T.els.length, 4); assert.equal(mutated(T, { k: 'prism', el: 'wind', rider: 'pull' }).els.length, 5, 'past the cap');
  const g = mk(), B = mutated(basic('rime'), { k: 'prism', el: 'poison', rider: 'puddle' }), ids = crowd(g, 3, g.p.x + 2, g.p.z + 2), S = fusionState(g);
  cast(g, B, 0, g.p.x + 2.5, g.p.y + 1, g.p.z + 2.5, -1, 1, null);
  assert.ok(ids.some(i => S.el[i] & 8), 'poison is on (layer 1 carries the extra element)'); assert.equal(S.zones.length, 1, 'the puddle rider leaves one ground zone a cast');
});

test('riders: the build carries its parents\' riders; the chain rider jumps to the next enemy; elite hits an Ace harder', () => {
  assert.deepEqual(makeBuild('x', 1, [basic('gale-ferret'), basic('frost-lynx')]).riders, ['chain', 'elite'], 'the Line\'s, then the graft\'s');
  const g = mk(), B = basic('gale-ferret'), ids = crowd(g, 2, g.p.x + 3, g.p.z), h1 = g.en.hp[ids[1]];
  const m = { id: 'gale-ferret', x: g.p.x, y: g.p.y + 1, z: g.p.z }; cast(g, B, 0, m.x, m.y, m.z, -1, 1, m);
  assert.ok(g.en.hp[ids[1]] < h1, 'the chain rider jumps to the next enemy');
  const g2 = mk(), E = basic('frost-lynx'), [i] = crowd(g2, 1, g2.p.x + 5, g2.p.z); const h0 = g2.en.hp[i]; cast(g2, E, 0, g2.p.x, g2.p.y + 1, g2.p.z, -1, 1, null); const plain = h0 - g2.en.hp[i];
  g2.en.ace[i] = 1; const h2 = g2.en.hp[i]; cast(g2, E, 0, g2.p.x, g2.p.y + 1, g2.p.z, -1, 1, null); const ace = h2 - g2.en.hp[i]; assert.ok(ace > plain * 1.2, 'hunts elites: ' + plain.toFixed(2) + ' then ' + ace.toFixed(2));
});

test('keystones: Earth repeats the attack at 40%, Wind drags the crowd in, Fire spreads on death to all within 4 m', () => {
  const g = mk(); crowd(g, 4, g.p.x + 3, g.p.z);
  // fusionAttack reads the build by id: give a basic's build the keystone for the check
  const S = fusionState(g); S.q.length = 0; const real = buildOf('pebble-golemling'); const saved = real.key; real.key = 'earth'; try { fusionAttack(g, { id: 'pebble-golemling', level: 1, x: g.p.x, y: g.p.y + 2, z: g.p.z }); } finally { real.key = saved; }
  const ag = S.q.filter(v => v.kind === 'again'); assert.equal(ag.length, 1); assert.equal(ag[0].sc, FUSION.aftershock.scale);
  const g2 = mk(), w = buildOf('kite-ray'), ids = crowd(g2, 3, g2.p.x + 8, g2.p.z), ws = w.key; w.key = 'wind'; try { fusionAttack(g2, { id: 'kite-ray', level: 1, x: g2.p.x, y: g2.p.y + 2, z: g2.p.z }); } finally { w.key = ws; }
  assert.ok(ids.some(i => fusionState(g2).kvx[i] < -0.5), 'drawn in, toward the summon');
  const g3 = mk(), F3 = Object.assign({}, basic('ember-wyvern'), { key: 'fire' }), [a, b, c] = crowd(g3, 3, g3.p.x + 6, g3.p.z + 6), S3 = fusionState(g3);
  S3.el[a] |= 1; g3.en.hp[a] = 0.01; g3.en.hp[b] = g3.en.hp[c] = 1e6; cast(g3, Object.assign(F3, { chain: [Object.assign({}, F3.chain[0], { d: 'pulse', q: Object.assign({}, F3.chain[0].q, { radius: 0.3 }) })] }), 0, g3.en.x[a], g3.p.y + 1, g3.en.z[a], -1, 1, null);
  assert.ok(!g3.en.alive[a]); assert.ok((S3.el[b] & 1) && (S3.el[c] & 1), 'Wildfire: both neighbours burn');
});

test('names: the lab\'s rule, the newest two graft words, the Line\'s last word, Prime at rank 3, Apex at rank 4', () => {
  const x = anyFusion('hollow-shade', 'ash-fledgling'), v = anyFusion(anyFusion('static-puff', 'coil-eel'), 'volt-beetle'), z = anyFusion(x, v);
  assert.equal(FUSIONS[x].name, 'Ash Shade'); assert.equal(FUSIONS[v].name, 'Volt-Coil Puff'); assert.equal(FUSIONS[z].rank, 3); assert.equal(FUSIONS[z].name, 'Volt-Ash Shade Prime', 'the lab and the Bible name this one so');
  const a = anyFusion('cinder-hatchling', 'kiln-snail'), b = anyFusion(a, 'ember-wyvern'), c = anyFusion(b, 'volt-beetle'), d = anyFusion(c, 'frost-lynx');
  assert.deepEqual([a, b, c, d].map(id => FUSIONS[id].name), ['Kiln Hatchling', 'Ember-Kiln Hatchling', 'Volt-Ember Hatchling Prime', 'Frost-Volt Hatchling Apex']);
  assert.equal(labIdOf(z), 'fx_fx_shade__hm-ash-fledgling-3__fx_fx_hm-static-puff-3__hm-coil-eel-3__hm-volt-beetle-3', 'the lab id is the runtime\'s recipe id');
});

test('a pair the roster names wears its baked body: named Fusions (fx-*), Gods (god-*), Secrets (sec-*)', () => {
  const f = FUSION_LIST.find(e => e.id === 'furnace-nautilus'), id = anyFusion(f.parents[1], f.parents[0]);
  assert.equal(FUSIONS[id].named, 'furnace-nautilus'); assert.equal(FUSIONS[id].baked, 'fx-furnace-nautilus'); assert.ok(FUSIONS[id].forms.every(q => q.modelId === 'fx-furnace-nautilus'));
  const G = GODS.find(e => e.id === 'sunpyre-regent'), P = G.parents.map(p => { const N = FUSION_LIST.find(e => e.id === p); return anyFusion(N.parents[0], N.parents[1]); }), gid = anyFusion(P[0], P[1]);
  assert.equal(FUSIONS[gid].baked, 'god-sunpyre-regent'); assert.equal(namedOf(P[1], P[0]).id, 'sunpyre-regent');
  assert.equal(FUSIONS[anyFusion('cinder-hatchling', 'frost-lynx')].baked, undefined, 'an unnamed pair keeps the fused body');
});

test('the lab files the game ships are the refreshed ones (the 320-basic attack table and hm- ids)', () => {
  const lab = readFileSync(new URL('../src/lab/fusion.js', import.meta.url), 'utf8');
  assert.ok(lab.includes('const FX_AB2=') && lab.includes('/^hm-(.+)-\\d$/'), 'src/lab/fusion.js is the voxel-look copy with FX_AB2');
  const view = readFileSync(new URL('../src/view/chimera.js', import.meta.url), 'utf8'); assert.ok(view.includes("const LAB = 'src/lab/'"), 'the view loads the lab from src/, which the app ships');
});

test('a pair with a hand-made body shows that body\'s own name', async () => {
  const { anyFusion } = await import('../src/sim/field.js');
  const { FUSIONS } = await import('../src/data/cards.js');
  const id = anyFusion('kiln-snail', 'wick-moth');
  assert.equal(FUSIONS[id].baked, 'fx-furnace-nautilus');
  assert.equal(FUSIONS[id].name, 'Furnace Nautilus');
});

test('riders tell the view: every rider that goes off emits one fxrider event with its name (src/view/fusionfx.js draws it)', () => {
  const seen = {}, drain = g => g.drainEvents((t, a, b, c, d) => { if (t === 'fxrider') seen[d] = (seen[d] | 0) + 1; });
  // heal, coin, jump (a cursed kill), split, puddle: a crowd of weak enemies, one dark-cursed, killed by a ring
  const g = mk(); g.god = false; g.drainEvents(() => {}); const ids = crowd(g, 6, g.p.x + 3, g.p.z), S = fusionState(g); for (const i of ids) { g.en.hp[i] = 0.01; S.el[i] |= 128; } g.en.hp[ids[5]] = 1e6;
  g.p.hp = g.p.maxHp * 0.5; const F = basic('gale-ferret'), B = Object.assign({}, F, { riders: ['heal', 'jump', 'split', 'puddle', 'coin'], chain: [Object.assign({}, F.chain[0], { d: 'pulse', q: Object.assign({}, F.chain[0].q, { radius: 6 }) })] });
  for (let k = 0; k < 40 && !seen.coin; k++) { for (const i of ids) if (!g.en.alive[i]) { g.en.alive[i] = 1; g.en.hp[i] = 0.01; S.el[i] |= 128; } g.grid.rebuild(g.en.max, g.en.x, g.en.z, g.en.alive); g.p.hp = g.p.maxHp * 0.5; cast(g, B, 0, g.p.x, g.p.y + 1, g.p.z, -1, 1, null); run(g, 0.1); drain(g); }
  // chain, elite, pull, blood (the summon's own claw): tough enemies, an Ace among them
  const g2 = mk(); g2.god = false; g2.drainEvents(() => {}); const id2 = crowd(g2, 4, g2.p.x + 2, g2.p.z); g2.en.ace[id2[0]] = 1; const C = basic('gale-ferret'), m = { id: 'gale-ferret', x: g2.p.x, y: g2.p.y + 1, z: g2.p.z };
  cast(g2, Object.assign({}, C, { riders: ['chain', 'elite', 'pull'] }), 0, m.x, m.y, m.z, -1, 1, m); drain(g2);
  const bite = basic('smolder-imp'); cast(g2, bite, 0, m.x, m.y, m.z, -1, 1, Object.assign({}, m, { id: 'smolder-imp' })); drain(g2);
  for (const k of ['heal', 'jump', 'split', 'puddle', 'coin', 'chain', 'elite', 'pull', 'blood']) assert.ok(seen[k] > 0, k + ' told the view: ' + JSON.stringify(seen));
});
