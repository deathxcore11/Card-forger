import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { brokerTick, brokerBank, brokerBail, tierFor, BROKER } from '../src/sim/broker.js';
const mk = () => { const g = new Game(6, { mode: 'run', offers: false }); const b = g.world.broker; g.p.x = b.x + 3; g.p.z = b.z; g.p.y = b.y; g.p.ride = g.p.ride || {}; return [g, b]; };
test('tiers: Common from the first trick, Rare 2,500, Epic 6,000, Legendary 12,000', () => {
  assert.deepEqual([0, 2499, 2500, 5999, 6000, 11999, 12000].map(tierFor), ['common', 'common', 'rare', 'rare', 'epic', 'epic', 'legendary']);
});
test('the first trick inside the circle starts 30 s; banks inside count; a bail costs 3 s; the end offers 1 of 3 of the tier', () => {
  const [g, b] = mk(); const r = g.p.ride; r.on = true; r.combo = { n: 0 };
  brokerTick(g, 1); assert.equal(b.ch.s, 'idle', 'no trick yet'); r.combo = { n: 1 };
  brokerTick(g, 0.1); assert.equal(b.ch.s, 'run'); assert.ok(Math.abs(b.ch.t - 30) < 1e-9);
  brokerBank(g, 2600); assert.equal(b.tier, 'rare'); g.p.x = b.x + 40; brokerBank(g, 9000); assert.equal(b.ch.pts, 2600, 'a bank outside the circle does not count');
  g.p.x = b.x + 3; brokerBail(g); assert.ok(Math.abs(b.ch.t - 27) < 1e-9); brokerBank(g, 3500); assert.equal(b.tier, 'epic');
  brokerTick(g, 30); assert.equal(b.ch.s, 'done'); assert.equal(g.offer.type, 'item'); assert.equal(g.offer.broker, 'epic'); assert.equal(g.offer.cards.length, 3);
  const o = g.offer; g.offer = null; brokerTick(g, 5); assert.equal(b.ch.s, 'done', 'one attempt a stage'); void o; void BROKER;
});
