import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { damageSpecial } from '../src/sim/specials.js';
import { emptyRecord } from '../src/sim/input.js';
import { runResults } from '../src/sim/results.js';
import { defaultMeta, simMeta, applyRun } from '../src/core/meta.js';
import { SECRET_AREAS, SECRET, secretSpot } from '../src/sim/secret.js';
import { gapSpots, gapTick } from '../src/sim/gap.js';
import { heightAt } from '../src/sim/terrain.js';

const run = (g, n) => { for (let i = 0; i < n; i++) g.tick(emptyRecord()); };
test('a secret area on the desert wakes its boss in its own body, and the win is recorded with gold for the end of the run', () => {
  const meta = defaultMeta(), g = new Game(5, { mode: 'run', difficulty: 'medium', duelist: 'kael', offers: false, terrain: 'open', plan: true, theme: 'desert', flow: 'v2', meta: simMeta(meta) });
  run(g, 2);
  for (const A of SECRET_AREAS) { const s = secretSpot(A); assert.ok(s && s.y < 38 && Math.abs(heightAt(s.x + 1, s.z) - s.y) < 0.4, A.id + ' has a standable hidden spot'); }
  g.t = Math.max(g.t, 60);       // a run pays nothing inside its first minute (the economy): read the gold past it
  const A = SECRET_AREAS[0], s = secretSpot(A), gold0 = g.starChips();
  g.p.x = s.x + 20; g.p.z = s.z; g.p.y = heightAt(g.p.x, g.p.z); run(g, 2); assert.ok(!g.sp.some(o => o.kind === 'secret'), 'nothing wakes away from the spot');
  g.p.x = s.x; g.p.z = s.z; g.p.y = s.y; run(g, 2);
  const B = g.sp.find(o => o.kind === 'secret' && o.alive); assert.ok(B, 'the secret boss wakes'); assert.equal(B.look, 'b-ds-unsealed');
  for (let k = 0; k < 60 && B.alive; k++) damageSpecial(g, B, B.maxHp, B.x, B.z, { noCrit: true });
  assert.ok(!B.alive); assert.ok(g.secretGold === SECRET.gold && g.starChips() - gold0 >= SECRET.gold, 'gold, paid when the run ends');
  const r = runResults(g, {}); assert.deepEqual(r.secretsBeaten, ['unsealed']); applyRun(meta, r); assert.equal(meta.secrets.unsealed, 'medium');
  g.p.x = s.x + 1; run(g, 2); assert.equal(g.sp.filter(o => o.kind === 'secret').length, 1, 'once a run');
});
test('the Starless Dealer comes when the Dealer\'s Gap is won twice in one run: win, ride out, come back, win again; a loss between does not reset it', () => {
  const g = new Game(6, { mode: 'run', difficulty: 'easy', duelist: 'kael', offers: false, terrain: 'open', plan: true, theme: 'desert', flow: 'v2' }); g.god = true; g.spawnAcc = -1e9; run(g, 2);
  const M = gapSpots(), dealer = () => g.sp.some(o => o.kind === 'secret' && o.secret === 'starless-dealer');
  const at = (x, z, y, o) => { g.spawnAcc = -1e9; g.en.alive.fill(0); g.p.x = x; g.p.z = z; g.p.y = y === undefined ? heightAt(x, z) : y; g.p.vx = g.p.vz = g.p.vy = 0; g.p.grounded = !(o && o.air); if (g.p.ride) { g.p.ride.speed = 0; g.p.ride.grind = o && o.grind ? { s: [0, 0, 0, 0, 0, 0, 'rail'] } : null; } };
  const tick = buttons => { const r = emptyRecord(); r.buttons = buttons || 0; g.tick(r); };
  const stake = () => { at(M.x, M.z - 200); tick(); at(M.stake.x, M.stake.z); tick(); assert.ok(/stake at the Dealer's Gap/.test(g.stagePrompt)); const s0 = g.stakesAdd || 0; tick(8); assert.equal(g.gap.state, 'staked'); assert.ok((g.stakesAdd || 0) - s0 >= 5, 'the stake raises Stakes'); };
  const prize = () => { at(M.prize.x, M.prize.z); tick(); };
  g.coins = 0; at(M.prize.x, M.prize.z); tick(); tick(); assert.ok(!dealer(), 'empty hands wake nothing now');
  // a win: over the pit in the air, then the prize
  stake(); at(M.x, M.z - 4, M.floor + 3, { air: true }); tick(); assert.equal(g.gap.state, 'staked'); prize(); assert.deepEqual([g.gap.wins, g.gap.losses, g.gap.state], [1, 0, 'idle']); assert.ok(!dealer(), 'one win is not enough');
  // not again until the rider has ridden out and come back
  at(M.stake.x, M.stake.z); tick(); tick(8); assert.equal(g.gap.state, 'idle', 'the wager is shut until you ride out');
  // a loss between: into the pit
  stake(); at(M.x, M.z - 4); assert.ok(g.p.y < M.floor - 0.8, 'the pit is deep'); tick(); assert.deepEqual([g.gap.wins, g.gap.losses], [1, 1]); prize(); assert.equal(g.gap.wins, 1, 'a lost stake collects nothing');
  // riding round the pit is no win either
  stake(); at(M.x + 30, M.z - 4); tick(); assert.equal(g.gap.losses, 2);
  // the second win, the safe way (the rail): the Dealer appears
  stake(); at(M.x + 8, M.z - 4, M.floor + 0.9, { air: true }); { const r0 = g.p.ride; g.p.ride = { on: true, grind: { s: [] } }; gapTick(g); g.p.ride = r0; }       /* on the rail across the pit (the wager's own tick, with the rider grinding) */ assert.equal(g.gap.state, 'staked'); assert.ok(g.gap.safe); assert.ok(!dealer()); prize(); assert.equal(g.gap.wins, 2);
  tick(); assert.ok(dealer(), 'the Starless Dealer appears on the second win'); assert.equal(g.sp.filter(o => o.kind === 'secret').length, 1); tick(); assert.equal(g.sp.filter(o => o.kind === 'secret').length, 1, 'once a run');
});
