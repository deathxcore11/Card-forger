// The rarity sampler: plays the loot schedule of whole runs (Easy one stage, Medium two, Hard three, 12 minutes each) through the game's own
// rarity rolls, thousands of times a second, and writes the same lines as tools/raritytap.mjs, for tools/rarityreport.mjs.
// The schedule is what the skilled bigbot meets in a 12 minute stage (tools/bigbot.mjs with RARITY_OUT): two plain chests at the start of the
// first stage, about two more plain and three elite chests in a stage, two elite chests at the gate, two rings (three boons each), about
// forty level-ups (a Spell slot rolls a tier in each) and three new summon copies. Bots die at the first gate, so later stages repeat it.
// usage: node tools/raritysample.mjs <runs per difficulty> [--old] [--luck 0.1] [--seed0 1] > file.jsonl
//   --old  the rolls as they were before the rarity table (src/data/rarity.js), copied here, for the before/after table
import { rollTier, rarityCtx, RARITY, TIERS } from '../src/data/rarity.js';
import { rollSummon, SUMMON_TIERS, SUMMON_RARITY } from '../src/data/summonMods.js';
import { STAKES } from '../src/sim/stakes.js';
import { rollItemTier } from '../src/sim/field.js';

import { pathToFileURL } from 'node:url';
export const STAGES = { easy: 1, medium: 2, hard: 3 }, STAGE_MIN = 12;

// a small seeded stream (mulberry32), its own for each run
const rngOf = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

// ---- the rolls before this change, copied from the code as it was (src/sim/field.js, src/sim/world.js, src/data/summonMods.js) ----
const OLD_T = {
  item: { odds: { common: 62, rare: 28, epic: 8, legendary: 2 }, perClock: { rare: 6, epic: 14, legendary: 3.5 }, perStage: { epic: 6, legendary: 1.5 }, sealed: { common: 0.4, rare: 1.2, epic: 1.8, legendary: 2 }, luckGain: 2 },
  boon: { common: 55, rare: 30, epic: 12, legendary: 3 }, card: { common: 60, rare: 28, epic: 10, legendary: 2 }
};
const pickW = (w, rng) => { let t = 0; for (const k of TIERS) t += w[k]; let r = rng() * t; for (const k of TIERS) { r -= w[k]; if (r < 0) return k; } return 'common'; };
const OLD = {
  chest(g, elite, rng) { const I = OLD_T.item, f = Math.min(1, g.sc / 720), w = {}; for (const k of TIERS) { w[k] = I.odds[k] + (I.perClock[k] || 0) * f + (I.perStage[k] || 0) * g.stage; if (k === 'epic' || k === 'legendary') w[k] *= 1 + (g.mods.luck + g.stakes / 400) * I.luckGain; if (elite) w[k] *= I.sealed[k]; } return pickW(w, rng); },
  boon(g, rng) { const f = Math.min(1, g.sc / 720), st = g.stage, R = OLD_T.boon, w = { common: R.common - 30 * f, rare: R.rare + 6 * f, epic: R.epic + 10 * f + 4 * st, legendary: R.legendary + 3 * f + 1.5 * st }; return pickW(w, rng); },
  lift(rar, bump) { const i = TIERS.indexOf(rar); return bump ? TIERS[Math.min(3, i + 1)] : rar; },
  card(g, rng) { let p = pickW(OLD_T.card, rng); if (g.mods.luck > 0 && rng() < g.mods.luck) p = TIERS[Math.min(3, TIERS.indexOf(p) + 1)]; return p; },
  summon(g, rng) { const tilt = 1 + 3 * g.mods.luck; let total = 0, up = 1; const w = SUMMON_TIERS.map(t => { const v = SUMMON_RARITY[t].odds * up; up *= tilt; total += v; return v; }); let r = rng() * total; for (let i = 0; i < w.length; i++) { r -= w[i]; if (r < 0) return SUMMON_TIERS[i]; } return 'common'; }
};
// ---- the rolls as the game makes them now ----
const NOW = {
  chest(g, elite, rng) { g.rl = rng; return rollItemTier(g, elite ? { kind: 'sealed' } : {}); },       // the sim's own chest roll
  boon(g, rng) { return rollTier('boon', rarityCtx(g), rng); },
  lift(rar, bump) { const i = TIERS.indexOf(rar), top = TIERS.indexOf(RARITY.liftTop); return bump && i < top ? TIERS[i + 1] : rar; },
  card(g, rng) { return rollTier('card', rarityCtx(g), rng); },
  summon(g, rng) { return rollSummon(rng, g.mods.luck, 'any', null, rarityCtx(g)).rarity; }
};

// one stage's loot, in minutes from the stage's start
const PLAIN = [1.8, 6.0], START_PLAIN = [0.0, 0.2], ELITE = [4.0, 7.0, 9.5], GATE = [12.0, 12.0], RINGS = [4.5, 8.5], LEVELS = 40, SUMMONS = [0.5, 4, 8];
// one run's offers: opts.old plays the rolls as they were, opts.luck the duelist's luck all run
export function sampleRun(diff, seed, opts) {
  const o = opts || {}, M = o.old ? OLD : NOW, LUCK = o.luck || 0;
  const rng = rngOf(seed * 7919 + STAGES[diff]), offers = [], g = { scTotal: 0, sc: 0, stage: 0, big: true, difficulty: diff, mods: { luck: LUCK }, stakes: 0 };
  const at = (st, m) => { g.stage = st; g.scTotal = st * STAGE_MIN * 60; g.sc = m * 60; g.stakes = Math.min(STAKES.cap, (STAKES.base[diff] || 0) + (g.scTotal + g.sc) / 60 * STAKES.perMinute); };
  const push = (src, rars) => offers.push({ t: +(g.scTotal + g.sc).toFixed(1), st: g.stage, luck: LUCK, c: rars.map(r => [src, r]) });
  for (let st = 0; st < STAGES[diff]; st++) {
    const ev = [];
    if (st === 0) { ev.push([0, 'starter']); for (const m of START_PLAIN) ev.push([m, 'chest']); }
    for (const m of PLAIN) ev.push([m, 'chest']); for (const m of ELITE) ev.push([m, 'chest-elite']); for (const m of GATE) ev.push([m, 'chest-elite']);
    for (const m of RINGS) ev.push([m, 'shrine']); for (const m of SUMMONS) ev.push([m, 'summon']);
    for (let k = 0; k < LEVELS; k++) ev.push([0.3 + (STAGE_MIN - 0.3) * Math.pow(k / LEVELS, 1.3), 'spell']);       // level-ups come faster early
    ev.sort((a, b) => a[0] - b[0]);
    // a ring rolls its three boons when the stage is built (its minute 0), and a clean extra lap lifts them, one ring in two
    at(st, 0); const rings = RINGS.map(() => [0, 1, 2].map(() => M.boon(g, rng)));
    let ri = 0;
    for (const [m, kind] of ev) {
      at(st, m);
      if (kind === 'chest' || kind === 'chest-elite') push(kind, [M.chest(g, kind === 'chest-elite', rng)]);
      else if (kind === 'shrine') { const bump = rng() < 0.5; push('shrine', rings[ri++].map(r => M.lift(r, bump))); }
      else if (kind === 'summon' || kind === 'starter') push(kind, [M.summon(g, rng)]);
      else if (kind === 'spell') { const t = M.card(g, rng); push('spell', [t === 'legendary' ? 'epic' : t]); }       // no Spell is Legendary: the slot steps down
    }
  }
  return { seed, diff, offers, end: STAGES[diff] * STAGE_MIN * 60, stages: STAGES[diff], over: false, model: o.old ? 'old' : 'now', luck: LUCK };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const argv = process.argv.slice(2), val = (f, d) => (argv.includes(f) ? argv[argv.indexOf(f) + 1] : d);
  const RUNS = Number(argv.find(a => /^\d+$/.test(a)) || 200), opts = { old: argv.includes('--old'), luck: Number(val('--luck', 0)) }, SEED0 = Number(val('--seed0', 1));
  for (const d of Object.keys(STAGES)) for (let r = 0; r < RUNS; r++) process.stdout.write(JSON.stringify(sampleRun(d, SEED0 + r, opts)) + '\n');
}
