// The run's pool (Bible LOAD-02, the owner, 29 Nov 2026 8:48 PM ET: "8 is the minimume and 14 is the top"): only the summons switched on
// for a run are dealt as new cards; four sit on the field at a time.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { POOL, poolOk, MONSTERS, FIELD_RULES } from '../src/data/cards.js';
import { Game } from '../src/sim/game.js';
import { candidates } from '../src/sim/field.js';
import { ROSTER_IDS } from '../src/data/basics.js';

test('the pool is 8 to 14 summons, four on the field', () => {
  assert.deepEqual([POOL.min, POOL.max, FIELD_RULES.monsterZones], [8, 14, 4]);
  const ids = ROSTER_IDS;
  assert.equal(poolOk(ids.slice(0, 7)), false); assert.equal(poolOk(ids.slice(0, 8)), true); assert.equal(poolOk(ids.slice(0, 14)), true); assert.equal(poolOk(ids.slice(0, 15)), false);
});
test('a run with a pool deals no new summon from outside it', () => {
  const free = ROSTER_IDS.filter(id => MONSTERS[id]), pool = free.slice(0, 8);
  const g = new Game(5, { duelist: 'kael', mode: 'run', roster: true, pool });
  let dealt = 0;
  assert.ok(g.pool && g.pool.size === 8);
  for (let i = 0; i < 40; i++) for (const c of candidates(g)) if (c.isNew && MONSTERS[c.id] && ++dealt) assert.ok(pool.includes(c.id), c.id + ' is outside the pool');
  assert.ok(dealt > 0, 'the pool still deals');
  const g2 = new Game(5, { duelist: 'kael', mode: 'run', roster: true, pool: free.slice(0, 3) });
  assert.equal(g2.pool, null, 'a wrong count deals as before');
});
