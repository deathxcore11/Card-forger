// ELEM-17 (Randall's tap 12 Dec 4:18 PM ET): every poison hit also lands, at once, one second of the Venom already on the target
// (stacks x F.venom). Tick rate, cap 20 and keystone cap 40 stay as they were. ITEM-10 the same day: Lunge Spur 2 -> 1.4.
import test from 'node:test'; import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { spawnEnemy } from '../src/sim/enemies.js';
import { makeBuild, fusionState, applyStatus, venomSting } from '../src/sim/fusion.js';
import { FUSION as F } from '../src/data/fusion.js';
import { X4, ITEMS4 } from '../src/data/items4.js';
import { addItem } from '../src/sim/field.js';
import { lungeMul } from '../src/sim/items4.js';

const mk = () => { const g = new Game(5, { mode: 'run', duelist: 'kael', offers: false, difficulty: 'easy' }); g.spawnAcc = -1e9; g.god = true; for (let i = 0; i < g.en.max; i++) g.en.alive[i] = 0; return g; };
const foe = g => { spawnEnemy(g, 'husk', { x: g.p.x + 4, z: g.p.z }); const i = g.lastSlot; g.en.hp[i] = 1e6; g.grid.rebuild(g.en.max, g.en.x, g.en.z, g.en.alive); return i; };
const B = makeBuild('toad', 0, null);

test('ELEM-17: a poison hit on a Venomed enemy bites for one second of the Venom already on it', () => {
  const g = mk(), i = foe(g), S = fusionState(g); S.bank = 0;
  const h0 = g.en.hp[i]; applyStatus(g, i, 'poison', B, 1);
  assert.equal(g.en.hp[i], h0, 'the first stack has nothing to sting with'); assert.equal(S.venom[i], 1);
  S.venom[i] = 10; const h1 = g.en.hp[i], want = 10 * F.venom * F.venomSting; near(venomSting(g, S, i), want);
  applyStatus(g, i, 'poison', B, 1);
  assert.ok(Math.abs((h1 - g.en.hp[i]) - want) < 0.05, 'stung for ' + (h1 - g.en.hp[i]) + ', want ' + want);
  assert.equal(S.venom[i], 11, 'then the new stack lands');
  assert.equal(F.venom, 0.15); assert.equal(F.venomCap, 20); assert.equal(F.venomCapKey, 40);
});

test('ELEM-17: the sting does not lift the cap; at 20 stacks a hit still bites for 20 stacks', () => {
  const g = mk(), i = foe(g), S = fusionState(g); S.bank = 0; applyStatus(g, i, 'poison', B, 1); S.venom[i] = F.venomCap;
  const h1 = g.en.hp[i]; applyStatus(g, i, 'poison', B, 1);
  assert.equal(S.venom[i], F.venomCap); assert.ok(Math.abs((h1 - g.en.hp[i]) - F.venomCap * F.venom) < 0.05);
});

test('ITEM-10: Lunge Spur lunges 40% farther, not twice', () => {
  assert.equal(X4.lungeSpur, 1.4); assert.match(ITEMS4['lunge-spur'].text, /40% farther/);
  const g = mk(); assert.equal(lungeMul(g), 1); addItem(g, 'lunge-spur'); assert.equal(lungeMul(g), 1.4);
});

function near(a, b) { assert.ok(Math.abs(a - b) < 1e-6, a + ' vs ' + b); }
