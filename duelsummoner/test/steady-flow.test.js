// CARD-13 (Randall's yes 12 Dec 7:07 PM ET, Bible v146): the Steady Sleeve keeps part of your Flow after a bail, not only points.
// The bail still drops its steps (Catch Breath and Scar Ledger unchanged); then the new step's meter is filled to min(0.75, Steady) of what that step needs.
import test from 'node:test'; import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js'; import { recompute, addItem } from '../src/sim/field.js';
import { rideBail, makeRide, flowOf, FLOW } from '../src/sim/ride.js';
import { steadyKeep } from '../src/sim/tomes.js';

const mk = () => { const g = new Game(808, { mode: 'run', duelist: 'kael', offers: false, terrain: 'open', difficulty: 'easy' }); g.god = true; g.spawnAcc = -1e9; return g; };
const hold = (g, id, sum) => { const i = g.field.spells.findIndex(s => !s); g.field.spells[i] = { id, level: 1, sum, cd: 0, rootFx: 0 }; recompute(g); };
const ride = (g, step) => { const r = g.p.ride = Object.assign(makeRide(), { on: true, speed: 10 }); r.combo.pts = 1000; r.combo.n = 3; r.combo.names = { Kickflip: 1 }; const F = flowOf(g); F.step = step; F.xp = FLOW.need[step] - 1; return F; };

test('Steady 50%: a bail at Flow step 3 leaves step 2 with its meter half full (2100 of 4200)', () => {
  const g = mk(); hold(g, 'tome-steady', 12.5); assert.equal(steadyKeep(g), 0.5);
  const F = ride(g, 3); rideBail(g, 'balance'); assert.equal(F.step, 2); assert.equal(F.xp, 2100);
});

test('no Steady: the bail empties the meter, as before', () => {
  const g = mk(); recompute(g); assert.equal(steadyKeep(g), 0);
  const F = ride(g, 3); rideBail(g, 'balance'); assert.equal(F.step, 2); assert.equal(F.xp, 0);
});

test('Scar Ledger with Steady 50%: two steps down from 3, then step 1 half full (900 of 1800)', () => {
  const g = mk(); addItem(g, 'scar-ledger'); hold(g, 'tome-steady', 12.5); assert.equal(steadyKeep(g), 0.5);
  const F = ride(g, 3); rideBail(g, 'balance'); assert.equal(F.step, 1); assert.equal(F.xp, 900);
});

test('the share is capped at 75%, and Soft Wheels adds points only, never Flow', () => {
  const g = mk(); hold(g, 'tome-steady', 30); assert.equal(steadyKeep(g), 0.75, 'the Sleeve stops at 75%');
  const F = ride(g, 4); rideBail(g, 'balance'); assert.equal(F.step, 3); assert.equal(F.xp, Math.round(0.75 * FLOW.need[3]));
  const s = mk(); addItem(s, 'soft-wheels'); addItem(s, 'soft-wheels'); const S = ride(s, 3); const b0 = S.banked; rideBail(s, 'balance'); assert.ok(S.banked > b0, 'points kept'); assert.equal(S.xp, 0, 'no Flow kept');
});

test('Catch Breath holds the step; Steady then fills that same step\'s meter', () => {
  const g = mk(); addItem(g, 'catch-breath'); hold(g, 'tome-steady', 12.5);
  const F = ride(g, 4); rideBail(g, 'balance'); assert.equal(F.step, 4); assert.equal(F.xp, Math.round(0.5 * FLOW.need[4]));
});
