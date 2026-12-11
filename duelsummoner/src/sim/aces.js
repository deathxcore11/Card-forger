// Ace monsters. A swarm enemy that is marked an Ace is bigger and tougher; when one falls it pays more and may drop a Trophy Chest. Every roll uses the run's loot stream,
// so the same seed and the same inputs always give the same Trophy Chests and replays still verify.
import { ACES, RANDOM_CHEST } from '../data/stages.js';
import { rollRare } from './powerups.js';
import { POWER } from '../data/powerups.js';
import { dropPickup, PICK_XP, PICK_COIN } from './combat.js';

// ENEMY-10: an Ace is an Elite (one name, a crown); so is the Overtime Hunter Captain (a special with role 'elite'). Spawns and drops are unchanged.
export const isElite = (g, i) => !!g.en.ace[i];
export const aliveAces = g => { const e = g.en; let n = 0; for (let i = 0; i < e.max; i++) if (e.alive[i] && e.ace[i]) n++; return n; };
export function trophyChance(g) { const T = ACES.trophy; return Math.max(T.min, T.first - T.decay * (g.trophies || 0)); }
export function aceFell(g, x, y, z) {
  g.acesDown = (g.acesDown || 0) + 1; g.emit('elitefall', x, z); dropPickup(g, PICK_XP, x, y, z, ACES.xp); for (let k = 0; k < ACES.coins; k++) dropPickup(g, PICK_COIN, x + 0.7 * (k - 1), y, z + 0.4);
  if (g.big && g.rl() < POWER.aceChance) { const k = rollRare(g); if (k) dropPickup(g, k, x, y, z + 0.8); }       // a crowned enemy: half the time a rare pickup
  if (g.rl() < trophyChance(g)) {
    g.world.cchests.push({ x, y, z, open: false, rarity: null, drop: true, trophy: true }); g.trophies = (g.trophies || 0) + 1; g.emit('lootdrop', x, z);       // its tier is rolled when it is opened, never before
    g.event('banner', 'An elite falls. A chest drops.'); g.emit('trophy', x, y, z);
  }
}
// a plain enemy's random Card Chest (RANDOM_CHEST): at most one each 4 to 7 minutes of run clock, dropped where it fell
export function randomChest(g, x, y, z) {
  const R = RANDOM_CHEST, t = (g.scTotal || 0) + g.sc; if (g.randAt === undefined) g.randAt = R.first; if (t < g.randAt) return;
  let waiting = 0; for (const c of g.world.cchests) if (c.rand && !c.open) waiting++;
  if (waiting >= R.maxWaiting) { g.randAt = t + R.retry; return; }
  g.randAt = t + R.min + R.span * g.rl();
  g.world.cchests.push({ x, y, z, open: false, rarity: null, drop: true, rand: true }); g.emit('lootdrop', x, z); g.event('banner', 'A chest drops.');
}
