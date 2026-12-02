import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { jumpToStage } from '../src/sim/stages.js';
import { damageSpecial } from '../src/sim/specials.js';
import { emptyRecord } from '../src/sim/input.js';
import { heightAt } from '../src/sim/terrain.js';
import { SKY } from '../src/sim/sky.js';
import { SKY_FLOOR } from '../src/data/parks/desert-sky.js';

const run = (g, n, rec) => { for (let i = 0; i < n; i++) g.tick(rec ? rec() : emptyRecord()); };
const hardNight = () => { const g = new Game(5, { oldGen: true, mode: 'run', difficulty: 'hard', duelist: 'kael', offers: false }); jumpToStage(g, g.stages.length - 1); g.gateDown = { x: g.p.x + 40, y: g.p.y, z: g.p.z, alive: false }; run(g, 2); return g; };
test('Hard: the night boss opens the last Mouth; the sky arena holds the sealed great boss, then the Last Hand', () => {
  const g = hardNight(), S = g.sky;
  assert.ok(S && S.state === 'mouth' && !g.won, 'the night is not the end on Hard');
  g.p.x = S.x; g.p.z = S.z; run(g, 2);
  assert.equal(S.state, 'fight'); const B = S.boss; assert.equal(B.id, 'arbiter'); assert.equal(B.sealK, SKY.sealK);
  assert.ok(Math.abs(g.p.y - (SKY.deck + SKY_FLOOR)) < 0.6, 'on the arena floor'); assert.equal(heightAt(S.cx + 70, S.cz), SKY.void, 'sky past the deck');       // (the floor is SKY_FLOOR under the coping: 6 m since the ring of pipe, 4 m in the old bowl)
  // falling out (now only where the Last Hand has taken the rim; the ring's wall turns every air out back in, test/sky-arena.test.js): the card deals you back, no Life Points lost
  const hp = g.p.hp; g.p.x = S.cx + 75; g.p.y = SKY.deck - 30; g.p.grounded = false; run(g, 1); assert.ok(g.p.y > SKY.deck - 6 && S.falls === 1 && g.p.hp === hp);
  // a seal: a trick held inside its ring opens the boss
  const s = S.seals[0]; for (let k = 0; k < 90 && !s.done; k++) { g.p.x = s.x; g.p.z = s.z; g.p.y = s.y + 6; g.p.vy = 4; g.p.grounded = false; run(g, 1); }
  assert.ok(s.done && B.sealK === 1, 'a broken seal opens the boss');
  for (let k = 0; k < 60 && B.alive; k++) damageSpecial(g, B, B.maxHp, B.x, B.z, { noCrit: true }); run(g, 2);
  assert.ok(g.won && g.bossKilled && S.state === 'won', 'the great boss down: the run is won');
  // the gate in the middle: hold use for a bar, then waves come
  g.p.x = S.gate.x; g.p.z = S.gate.z; g.p.y = heightAt(g.p.x, g.p.z); run(g, 400, () => Object.assign(emptyRecord(), { buttons: 8 }));
  assert.equal(S.state, 'waves', 'the Last Hand wakes'); const n0 = g.spawned; run(g, 60 * 12);
  assert.ok(g.lastHand.n >= 1 && g.spawned - n0 >= 10, 'waves come through the gate'); assert.ok(g.score() > 0);
});
test('Easy: the night boss still ends the run, no sky', () => {
  const g = new Game(5, { oldGen: true, mode: 'run', difficulty: 'easy', duelist: 'kael', offers: false }); jumpToStage(g, g.stages.length - 1); g.gateDown = { x: g.p.x + 40, y: g.p.y, z: g.p.z, alive: false }; run(g, 2);
  assert.ok(g.won && !g.sky);
});
