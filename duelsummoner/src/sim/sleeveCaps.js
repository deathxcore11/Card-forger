// A Sleeve at its ceiling (Bible ch.7, 7.2 "A level-up is never dead", 5 Dec). Several Sleeves feed a stat that stops growing long before level 99: the tome
// ceilings (TOME_CAPS), the item ceilings every source shares (ITEM_CAPS), the clamps where the stat is read (crit damage, Magnet, Reach, Affinity, luck) and the
// Steady's own 0.75. A level of such a Sleeve adds nothing, so the Sleeve shows MAX and leaves the level-up offers, as a maxed weapon does in
// Vampire Survivors; a new Sleeve whose stat is already full is not dealt either. Read on the stat sheet after recompute (g.mods), so every other source counts.
// Only data is imported here, so the sim modules that need it (field.js, items4.js) import it without a cycle.
import { TOMES, BOUND_PAGES } from '../data/tomes.js';
import { ITEM_CAPS } from '../data/items.js';
import { K } from '../data/tuning.js';
import { RARITY } from '../data/rarity.js';
import { X4 } from '../data/items4.js';
import { ELEMENTS } from '../data/elements.js';
import { MONSTERS, FUSIONS } from '../data/cards.js';

// ceilings on what tomes add, applied in tomeStats (src/sim/tomes.js); the stats that already have one keep it (crit, crit damage, width, pickup, tempo's knee)
export const TOME_CAPS = { tReach: 1.0, linger: 2.0, hold: 2.0, spread: 1, steady: 0.75, bulwark: 1.0 };
export const STEADY_CAP = 0.75;       // Soft Wheels and the Steady tome together never keep more than three quarters of the combo
export const softWheelsShare = g => (g.v2 && g.v2['soft-wheels'] ? Math.min(X4.softWheelsMax, X4.softWheels * (g.v2['soft-wheels'] | 0)) : 0);
// luck is read three ways: the summon and Sleeve roll tilt stops at RARITY.summonLuckCap, the chest and card tiers at luckMul's top, and the sheet clips it at
// ITEM_CAPS.luck. Past the highest of the reads (and under the sheet's clip) no roll changes.
export const LUCK_TOP = Math.min(ITEM_CAPS.luck, Math.max(RARITY.summonLuckCap, (RARITY.luck.max - 1) / RARITY.luck.gain));
const EPS = 1e-9;
const full = (v, cap) => (v || 0) >= cap - EPS;
// the stat each capped Sleeve feeds, and its ceiling; a Sleeve not named here has no ceiling (a knee only bends, Dread's XP and Tribute keep growing)
const CEIL = {
  reach: g => full(g.mods.tReach, TOME_CAPS.tReach),
  width: g => full(g.mods.reach, Math.min(ITEM_CAPS.reach, K.reachCap)),
  edge: g => full(g.mods.crit, ITEM_CAPS.crit),
  ruin: g => full(g.mods.critDmg, Math.min(ITEM_CAPS.critDmg, K.critCap - K.critBase)),
  linger: g => full(g.mods.linger, TOME_CAPS.linger),
  pull: g => full(g.mods.pickup, K.magCap),
  luck: g => full(g.mods.luck, LUCK_TOP),
  spread: g => full(g.mods.spread, TOME_CAPS.spread),
  bulwark: g => full(g.mods.bulwark, TOME_CAPS.bulwark),
  hold: g => full(g.mods.hold, TOME_CAPS.hold),
  steady: g => full(g.mods.steady, TOME_CAPS.steady),       // Soft Wheels share the 0.75 of points kept, but only Steady keeps Flow (CARD-13), so Steady is full only on its own
  heart: g => !!(g.oaths && g.oaths.glass),       // Glass Oath: 1 LP, and it cannot be raised
  affinity: g => {       // Affinity lifts each element of the summons on the field, and a hit's Affinity stops at K.affCap
    const A = g.mods.aff, f = g.field; if (!A || !f) return false; let any = false;
    for (const m of f.monsters) { const D = m && (MONSTERS[m.id] || FUSIONS[m.id]); if (!D) continue; for (const el of D.elements) { any = true; if (!full(A[31 - Math.clz32(ELEMENTS[el].bit)], K.affCap)) return false; } }
    return any;
  }
};
export const CAPPED_SLEEVES = Object.keys(CEIL).map(stat => 'tome-' + stat);
// the Sleeve's own stat is full: one more level adds nothing to it (the HUD and Pause show MAX)
export function sleeveMaxed(g, id) { const t = TOMES[id]; return !!(t && g && g.mods && CEIL[t.stat] && CEIL[t.stat](g)); }
// a level of this Sleeve does nothing at all: its stat is full and no passive reads its level (Oren's Bound Pages count every Sleeve level up to their cap)
export function sleeveLevelDead(g, id) {
  if (!sleeveMaxed(g, id)) return false; const f = g.field;
  if (f && f.duelist === 'oren') { let lv = 0; for (const s of f.spells) if (s) lv += s.level; if (BOUND_PAGES.perLevel * lv < BOUND_PAGES.cap - EPS) return false; }
  return true;
}
