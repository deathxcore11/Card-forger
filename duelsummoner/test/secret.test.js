import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { damageSpecial } from '../src/sim/specials.js';
import { emptyRecord } from '../src/sim/input.js';
import { runResults } from '../src/sim/results.js';
import { defaultMeta, simMeta, applyRun } from '../src/core/meta.js';
import { SECRET_AREAS, SECRET, secretSpot } from '../src/sim/secret.js';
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
test('the Starless Dealer asks for empty hands', () => {
  const g = new Game(6, { mode: 'run', difficulty: 'easy', duelist: 'kael', offers: false, terrain: 'open', plan: true, theme: 'desert', flow: 'v2' }); run(g, 2);
  const A = SECRET_AREAS.find(a => a.id === 'starless-dealer'), s = secretSpot(A);
  g.coins = 5; g.p.x = s.x; g.p.z = s.z; g.p.y = s.y; run(g, 2); assert.ok(!g.sp.some(o => o.kind === 'secret'));
  g.coins = 0; run(g, 1); assert.ok(g.sp.some(o => o.kind === 'secret' && o.secret === 'starless-dealer'));
});
