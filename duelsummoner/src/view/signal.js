// The run's shared signal (owner, 28 Nov; contract: the sound pack's music-hooks.md): two numbers the music, the enemies and the world all follow.
//   mods   0 to 4  the modifier level of the run: how much the build has stacked (Spell and Trap levels, rolled summon modifiers, items, Fusions)
//   speed  0 to 1  the rider's speed over the speed cap, smoothed over 1.5 s
// Speed and XP gain belong to scaling and modifiers; items and boons give abilities. View only: nothing here reaches the sim.
import { RIDE } from '../sim/ride.js';

export const MOD_TIERS = [4, 10, 18, 28];       // the stack count at which the level rises to 1, 2, 3, 4 (untuned starting values)
export const runSignal = { mods: 0, speed: 0, stack: 0, raw: 0 };

export function modStack(g) {
  if (!g || !g.field) return 0; const f = g.field; let n = 0;
  for (const s of f.spells || []) if (s) n += s.level || 1;
  for (const m of f.monsters || []) if (m) n += Object.keys(m.rm || {}).length + (m.level >= 10 ? 1 : 0);
  return n + (g.items ? g.items.length : 0) + 2 * (g.fusions || 0);
}
export function updateSignal(g, dt, playing, hold = false) {
  const S = runSignal; if (!playing && hold) return S;       // an offer or a pause holds the whole signal: closing one never drops the key or the drum feel the run had; the menus fall to 0
  const p = g && g.p, r = p && p.ride;
  const v = playing && p ? (r && r.on ? r.speed : Math.sqrt((p.vx || 0) * (p.vx || 0) + (p.vz || 0) * (p.vz || 0))) : 0;
  S.raw = Math.max(0, Math.min(1, v / RIDE.top));
  S.speed += (S.raw - S.speed) * Math.min(1, dt / 1.5);
  S.stack = playing ? modStack(g) : 0; let t = 0; for (const k of MOD_TIERS) if (S.stack >= k) t++; S.mods = t;
  return S;
}
