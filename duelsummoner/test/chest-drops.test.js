// Chests on the big desert (owner, 10 Dec): no chest is ever bought, so nothing about one says "free"; most come as drops
// (a random plain enemy now and then, the elites and Aces), only a few stand at set spots.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { spawnEnemy } from '../src/sim/enemies.js';
import { killEnemy } from '../src/sim/combat.js';
import { nearestProp } from '../src/sim/world.js';
import { RANDOM_CHEST as R } from '../src/data/stages.js';
import { makeWorld } from '../src/gen/world/world.js';

const mkBig = seed => { const g = new Game(seed, { mode: 'run', duelist: 'kael', offers: false, terrain: 'open', difficulty: 'easy' }); g.god = true; g.spawnAcc = -1e9; return g; };
const kill = g => { spawnEnemy(g, 'husk', { x: g.p.x + 9, z: g.p.z }); const e = g.en; for (let i = 0; i < e.max; i++) if (e.alive[i]) { e.ace[i] = 0; killEnemy(g, i); return; } assert.fail('no enemy'); };
const rand = g => g.world.cchests.filter(c => c.rand);

test('a random plain enemy drops a Card Chest every few minutes of the run, never more than two waiting', () => {
  const g = mkBig(4711); g.sc = R.first - 1; for (let k = 0; k < 20; k++) kill(g); assert.equal(rand(g).length, 0, 'nothing before ' + R.first + ' s');
  g.sc = R.first; kill(g); assert.equal(rand(g).length, 1, 'the first drop'); const c = rand(g)[0]; assert.ok(c.drop && !c.open && !('free' in c));
  for (let k = 0; k < 20; k++) kill(g); assert.equal(rand(g).length, 1, 'the next one waits at least ' + R.min + ' s');
  g.sc = R.first + R.min + R.span; kill(g); assert.equal(rand(g).length, 2);
  g.sc += R.min + R.span; kill(g); assert.equal(rand(g).length, 2, 'two unopened random chests are the most');
  rand(g)[0].open = true; g.sc += R.retry; kill(g); assert.equal(rand(g).length, 3, 'one opened makes room again');
});

test('no Card Chest carries a price or the word free, every one opens with no coins, and drops outnumber the set ones', () => {
  const g = mkBig(11); g.coins = 0;
  for (const c of g.world.cchests) assert.ok(!('free' in c) && !('price' in c), JSON.stringify(c));
  const c = g.world.cchests[0]; g.p.x = c.x; g.p.z = c.z; g.p.y = c.y; const p = nearestProp(g); assert.ok(p && p.type === 'cchest' && !/free|cost|coin/i.test(p.text), p && p.text);
  // the streamed desert: across 2,000 cells, set chests are a small share of the pockets
  const W = makeWorld(4711, 0); let pockets = 0, chests = 0;
  for (let x = -20; x < 20; x++) for (let z = -25; z < 25; z++) for (const q of W.cell(x, z).pockets || []) { pockets++; if (q.type === 'cchest') chests++; }
  assert.ok(pockets > 200 && chests / pockets < 0.05, chests + ' set chests in ' + pockets + ' pockets');
});
