// The element lines' status steps (LEDGER-12 b, c; Randall's yes 11 Dec): each element line lengthens its own status by rank and adds a capstone, and the Reaction line adds reaction damage.
import './sig-all-on.mjs';
import { test as run } from 'node:test'; import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js'; import { addBlessing } from '../src/sim/field.js';
import { spawnEnemy } from '../src/sim/enemies.js';
import { makeBuild, fusionState, statusOn } from '../src/sim/fusion.js';
import { damageEnemy } from '../src/sim/combat.js';

const HELD = false;       // the element lines' steps are held (11 Dec 12:49 PM ET): their tests wait with them
const test = (name, fn) => (HELD && !/Reaction/.test(name) ? run.skip(name, fn) : run(name, fn));
const mk = () => { const g = new Game(5, { mode: 'run', duelist: 'kael', offers: false, difficulty: 'easy' }); g.spawnAcc = -1e9; g.god = true; g.field.monsters.fill(null); g.en.alive.fill(0); return g; };
const husk = (g, dx, dz) => { spawnEnemy(g, 'husk', { x: g.p.x + dx, z: g.p.z + dz }); const i = g.lastSlot; g.en.hp[i] = g.en.mhp[i] = 1e6; return i; };
const B = () => makeBuild('ember-wyvern', 0, null);
const EI = { fire: 0, lightning: 1, ice: 2, poison: 3, wind: 4, earth: 5, light: 6, dark: 7 };
const STEP = { ice: 0.5, lightning: 0.5, poison: 0.5, wind: 0.2, earth: 0.1, light: 0.5, dark: 0.5 };

test('element lines: each rank lengthens that element\'s own status by its step, and only that element\'s', () => {
  for (const el of Object.keys(STEP)) {
    const g = mk(), i = husk(g, 6, 0); statusOn(g, i, el, B(), 0, 1); const S = fusionState(g), base = S.elT[i * 8 + EI[el]];
    const h = mk(), j = husk(h, 6, 0); for (let r = 0; r < 3; r++) addBlessing(h, el, 1);
    statusOn(h, j, el, B(), 0, 1); const T = fusionState(h); const more = T.elT[j * 8 + EI[el]] - base;
    assert.ok(Math.abs(more - 3 * STEP[el]) < 1e-6, el + ' lasts +' + 3 * STEP[el] + ' s after three ranks, got +' + more);
    const k = mk(), q = husk(k, 6, 0); for (let r = 0; r < 3; r++) addBlessing(k, el === 'ice' ? 'dark' : 'ice', 1);
    statusOn(k, q, el, B(), 0, 1); assert.ok(Math.abs(fusionState(k).elT[q * 8 + EI[el]] - base) < 1e-6, 'another element\'s line leaves ' + el + ' alone');
  }
});
test('element lines: the Poison capstone raises the Venom cap by 5; the Wind and Earth capstones add 10% to lifted and Staggered enemies', () => {
  const g = mk(), i = husk(g, 6, 0); for (let r = 0; r < 4; r++) addBlessing(g, 'poison', 1); for (let n = 0; n < 40; n++) statusOn(g, i, 'poison', B(), 0, 1);
  assert.equal(fusionState(g).venom[i], 25, 'cap 20 + 5');
  const f = mk(), a = husk(f, 6, 0), b = husk(f, 7, 0); const hp0 = f.en.hp[a]; statusOn(f, a, 'wind', B(), 0, 1); statusOn(f, a, 'earth', B(), 0, 1);
  damageEnemy(f, a, 100, { noCrit: true, noChain: true }); damageEnemy(f, b, 100, { noCrit: true, noChain: true }); const base = hp0 - f.en.hp[a], plain = hp0 - f.en.hp[b]; assert.ok(Math.abs(base - plain) < 1e-6);
  for (let r = 0; r < 4; r++) { addBlessing(f, 'wind', 1); addBlessing(f, 'earth', 1); }
  const a0 = f.en.hp[a], b0 = f.en.hp[b]; damageEnemy(f, a, 100, { noCrit: true, noChain: true }); damageEnemy(f, b, 100, { noCrit: true, noChain: true });
  assert.ok((a0 - f.en.hp[a]) > (b0 - f.en.hp[b]) * 1.2, 'lifted and Staggered takes both 10%: ' + (a0 - f.en.hp[a]) + ' vs ' + (b0 - f.en.hp[b]));
});
test('element lines: the Reaction line gives +8% reaction damage a rank, no element damage, and its capstone sets the 5th-reaction rule', () => {
  const g = mk(); const r0 = g.mods.reactDmg | 0; for (let r = 0; r < 3; r++) addBlessing(g, 'reaction', 1); assert.ok(Math.abs(g.mods.reactDmg - 0.24) < 1e-9);
  assert.equal(g.mods.reactTwice, 0); addBlessing(g, 'reaction', 1); assert.equal(g.mods.reactTwice, 1);
  for (let k = 0; k < 8; k++) assert.equal(g.mods.aff[k], 0);
});
