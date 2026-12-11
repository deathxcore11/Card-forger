// The Broker's skating challenge (GOAL-19). Nothing in a run is bought: a ridden circle round the Broker.
// The first trick inside starts a 30 s attempt; combos banked inside count; his hat shows the tier live
// (Common from the first trick, Rare 2,500, Epic 6,000, Legendary 12,000); a bail inside the circle loses that combo
// (the ride does that) and costs 3 s; at the end the rider picks 1 of 3 items of the tier reached. One attempt a stage.
// No luck, item or re-roll lifts the tier.
import { brokerOffer } from './world.js';
export const BROKER = { radius: 12, sec: 30, bailCost: 3, tiers: [['legendary', 12000], ['epic', 6000], ['rare', 2500], ['common', 0]] };
const ORDER = ['common', 'rare', 'epic', 'legendary'];
export const tierFor = pts => { for (const [name, need] of BROKER.tiers) if (pts >= need) return name; return 'common'; };
export const newChallenge = () => ({ s: 'idle', t: 0, pts: 0, tier: 'common' });
const brokers = g => { const out = []; if (g.world && g.world.broker) out.push(g.world.broker); if (g.campBroker && !out.includes(g.campBroker)) out.push(g.campBroker); return out; };
const inside = (g, B) => { const dx = B.x - g.p.x, dz = B.z - g.p.z; return dx * dx + dz * dz <= BROKER.radius * BROKER.radius && Math.abs((B.y || 0) - g.p.y) < 8; };
const ch = B => B.ch || (B.ch = newChallenge());
function finish(g, B) {
  const c = ch(B); if (g.offer) return;                              // another pick is open: this one waits for it to close
  c.s = 'done'; B.tier = c.tier; g.emit('brokerEnd', B.x, B.z, ORDER.indexOf(c.tier));
  if (!brokerOffer(g, B, c.tier)) g.event('banner', 'The Broker has nothing left to offer you.');
}
export function brokerTick(g, dt) {
  for (const B of brokers(g)) {
    const c = ch(B);
    if (c.s === 'idle') { const r = g.p.ride; if (r && r.on && r.combo && r.combo.n > 0 && inside(g, B)) { c.s = 'run'; c.t = BROKER.sec; c.pts = 0; c.tier = 'common'; B.tier = 'common'; g.emit('brokerStart', B.x, B.z, 0); g.event('banner', 'The Broker watches. ' + BROKER.sec + ' s: skate your best lines round him.'); } }
    else if (c.s === 'run') { c.t -= dt; if (c.t <= 0) { c.t = 0; finish(g, B); } }
  }
}
// a banked combo of v points counts when the rider is inside the circle
export function brokerBank(g, v) {
  for (const B of brokers(g)) { const c = ch(B); if (c.s !== 'run' || !inside(g, B)) continue; c.pts += v; const t = tierFor(c.pts); if (t !== c.tier) { c.tier = t; B.tier = t; g.emit('brokerTier', B.x, B.z, ORDER.indexOf(t)); } }
}
// a bail inside the circle costs 3 s (the ride already lost the combo; points banked stay)
export function brokerBail(g) { for (const B of brokers(g)) { const c = ch(B); if (c.s === 'run' && inside(g, B)) c.t = Math.max(0, c.t - BROKER.bailCost); } }
// a new stage gives a new attempt
export function brokerReset(g) { for (const B of brokers(g)) B.ch = newChallenge(); }
