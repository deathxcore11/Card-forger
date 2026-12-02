// The balance simulator (tools/balancesim.mjs): a short seeded run gives a row of the documented shape, and the same seed gives the same row.
// Also: the sparse spatial grid (src/core/grid.js) answers every query with the same indices in the same order as the dense counting sort it replaced.
import test from 'node:test';
import assert from 'node:assert/strict';
import { runOne, sourceClass } from '../tools/balancesim.mjs';
import { SpatialGrid } from '../src/core/grid.js';

const strip = r => { const o = JSON.parse(JSON.stringify(r)); delete o.wallSec; return o; };

test('balancesim: a short seeded run has the documented shape', () => {
  const r = runOne({ seed: 4, difficulty: 'easy', skill: 'avg', maxMin: 1.5 });
  for (const k of ['seed', 'result', 'endRunMin', 'endSimMin', 'stageReached', 'killedBy', 'deathPhase', 'kills', 'stages', 'damage', 'reactions', 'fusions', 'fusionCount', 'gods', 'secrets', 'level', 'levelByMin', 'killsByMin', 'goldByMin', 'gold', 'offers', 'bosses', 'lpLost', 'wallSec']) assert.ok(k in r, 'row has ' + k);
  assert.ok(['win', 'death', 'timeout'].includes(r.result));
  assert.equal(r.result, 'timeout', 'a 1.5 minute cap ends the run early');
  assert.ok(r.kills > 0 && r.level > 1, 'the bot fights and levels: kills ' + r.kills + ', level ' + r.level);
  assert.equal(r.levelByMin.length, 1); assert.equal(r.stages[0].stage, 1);
  for (const k of ['rider', 'summons', 'fusions', 'items', 'spells', 'burn', 'other']) assert.equal(typeof r.damage.byClass[k], 'number');
  assert.ok(r.damage.total > 0 && r.picks > 0, 'damage dealt and offers taken');
  assert.equal(typeof r.reactions.perMin, 'number'); assert.equal(typeof r.offers.n, 'number');
  assert.equal(sourceClass('card-throw'), 'rider'); assert.equal(sourceClass('ember-wyvern'), 'summons'); assert.equal(sourceClass('burn'), 'burn');
});

test('balancesim: the same seed gives the same run, another seed a different one', () => {
  const a = runOne({ seed: 9, difficulty: 'medium', skill: 'weak', maxMin: 1.2 }), b = runOne({ seed: 9, difficulty: 'medium', skill: 'weak', maxMin: 1.2 }), c = runOne({ seed: 10, difficulty: 'medium', skill: 'weak', maxMin: 1.2 });
  assert.deepEqual(strip(a), strip(b));
  assert.notDeepEqual(strip(a), strip(c));
});

test('spatial grid: the sparse rebuild queries exactly like a dense counting sort', () => {
  const N = 900, half = 600, cs = 2, G = new SpatialGrid(cs, half, N), xs = new Float32Array(N), zs = new Float32Array(N), alive = new Uint8Array(N), buf = new Int32Array(N), ref = [];
  let s = 12345; const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  for (let round = 0; round < 6; round++) {
    const cx = (rnd() - 0.5) * 3000, cz = (rnd() - 0.5) * 3000; G.center(cx, cz);
    for (let i = 0; i < N; i++) { alive[i] = rnd() < 0.7 ? 1 : 0; const far = rnd() < 0.05 ? 2000 : 40; xs[i] = cx + (rnd() - 0.5) * far; zs[i] = cz + (rnd() - 0.5) * far; }
    G.rebuild(N, xs, zs, alive);
    for (let q = 0; q < 40; q++) {
      const x = cx + (rnd() - 0.5) * 60, z = cz + (rnd() - 0.5) * 60, r = 1 + rnd() * 12, n = G.query(x, z, r, buf);
      ref.length = 0; const c0 = G._c(x - r, G.cx), c1 = G._c(x + r, G.cx), r0 = G._c(z - r, G.cz), r1 = G._c(z + r, G.cz);
      for (let row = r0; row <= r1; row++) for (let col = c0; col <= c1; col++) for (let i = 0; i < N; i++) if (alive[i] && G._c(zs[i], G.cz) === row && G._c(xs[i], G.cx) === col) ref.push(i);
      assert.deepEqual(Array.from(buf.subarray(0, n)), ref);
    }
  }
});
