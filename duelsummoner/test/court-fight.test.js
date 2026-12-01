import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { jumpToStage } from '../src/sim/stages.js';
import { damageSpecial } from '../src/sim/specials.js';
import { emptyRecord } from '../src/sim/input.js';
import { runResults } from '../src/sim/results.js';
import { defaultMeta, simMeta, applyRun } from '../src/core/meta.js';
import { courtMeta } from '../src/core/court.js';
import { godToMeet, godDeck, courtOpenFor } from '../src/sim/court-fight.js';

const run = (g, n) => { for (let i = 0; i < n; i++) g.tick(emptyRecord()); };
test('the god a run meets: the four in order, the King last; the Court opens on every map cleared on Hard', () => {
  assert.equal(godToMeet({}), 'doorwright'); assert.equal(godToMeet({ doorwright: 'hard', lookingsky: 'hard' }), 'tallyman');
  assert.equal(godToMeet({ doorwright: 'hard', lookingsky: 'hard', tallyman: 'hard', choir: 'hard' }), 'kinginyellow');
  assert.equal(godDeck('choir')[0], 'cg-choir-drowned-bell'); assert.equal(godDeck('choir').length, 4);
  assert.ok(!courtOpenFor(['a', 'b'], m => m === 'a')); assert.ok(courtOpenFor(['a', 'b'], () => true));
});
test('a god fight starts after the last boss on Hard, deals its summons by act, and a win records the unlock', () => {
  const meta = defaultMeta(), g = new Game(5, { oldGen: true, mode: 'run', difficulty: 'hard', duelist: 'kael', offers: false, court: 'doorwright', meta: simMeta(meta) }); g.god = true;
  jumpToStage(g, g.stages.length - 1);
  g.gateDown = { x: g.p.x + 40, y: g.p.y, z: g.p.z, alive: false }; run(g, 2);
  assert.ok(g.sky && g.sky.state === 'mouth' && !g.court, 'the last Mouth opens after the night boss');
  g.p.x = g.sky.x; g.p.z = g.sky.z; run(g, 2);
  assert.ok(g.court && g.court.god === 'doorwright' && g.sky.state === 'fight', 'the god is met in the sky arena');
  const god = g.sp.find(s => s.kind === 'god' && s.alive); assert.ok(god, 'the god is on the field'); assert.equal(g.court.state, 'fight');
  assert.equal(god.look, 'd2-doorwright'); assert.equal(god.role, 'gate');
  assert.deepEqual(g.sp.filter(s => s.kind === 'godling').map(s => s.look), [godDeck('doorwright')[0]], 'it opens with its starting summon');
  assert.equal(god.sealK, 0.1, 'sealed in the arena'); god.sealK = 1;       // (a seal broken: sim/sky.js)
  damageSpecial(g, god, god.maxHp * 0.3, god.x, god.z, { noCrit: true }); run(g, 2);
  assert.equal(g.sp.filter(s => s.kind === 'godling').length, 2, 'the second act deals the next summon');
  for (let k = 0; k < 50 && god.alive; k++) damageSpecial(g, god, god.maxHp, god.x, god.z, { noCrit: true });
  assert.ok(!god.alive && g.godWon && g.godWon.god === 'doorwright'); run(g, 2); assert.ok(g.won && g.sky.state === 'won', 'the god down wins the run in the arena');
  const r = runResults(g, {}); assert.equal(r.godBeaten, 'doorwright');
  applyRun(meta, r); const c = courtMeta(meta); assert.equal(c.beaten.doorwright, 'hard'); assert.equal(c.summons.length, 4, 'won on Hard at night: all four of its summons');
});
test('no god without the Court: an Easy run never opens the mouth', () => {
  const g = new Game(5, { oldGen: true, mode: 'run', difficulty: 'easy', duelist: 'kael', offers: false }); g.god = true;
  jumpToStage(g, g.stages.length - 1); g.gateDown = { x: g.p.x + 10, y: g.p.y, z: g.p.z, alive: false }; run(g, 2); assert.ok(g.won && !g.court);
});
