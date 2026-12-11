// The 14 boon lines: one for each element and one for each of the six engines (Pack, Card Storm, Reaction, Pain, Greed, Mark).
// A line is one boon taken again and again from a park's Seal Ring: each take is the next rank, three ranks and then the capstone.
// Each rank is a Common step, multiplied by the rarity the ring rolled (the same multipliers as every boon). Mod keys are the run's
// stats (src/sim/field.js recompute); `aff` is damage in the line's element(s), the Ledger's bracket 3, as an element index 0-7 or 'all'.
const r1 = n => Math.round(n * 10) / 10;
const AFF = { fire: 0, lightning: 1, ice: 2, poison: 3, wind: 4, earth: 5, light: 6, dark: 7 };
export const LINE_RANKS = 3;                  // ranks 1 to 3, then the capstone as the fourth take
const el = (id, name, extra, capExtra) => ({ name, el: id, aff: AFF[id], rank: { aff: 0.10, mods: extra ? extra.mods : {} }, cap: { aff: 0.20, mods: capExtra ? capExtra.mods : {} },
  says: (m, cap) => '+' + r1((cap ? 20 : 10) * m) + '% ' + name + ' damage' + ((cap ? capExtra : extra) ? ', ' + (cap ? capExtra : extra).say(m) : '') + '.' });
export const BOON_LINES = {
  fire:        el('fire', 'Fire', { mods: { burnDur: 0.5 }, say: m => 'burns last ' + r1(0.5 * m) + ' s longer' }, { mods: { burnDps: 1 }, say: m => 'burns deal ' + r1(m) + ' more a second' }),
  ice:         el('ice', 'Ice', { mods: { durIce: 0.5 }, say: m => 'Chill lasts ' + r1(0.5 * m) + ' s longer' }, { mods: { iceCap: 1 }, say: () => 'every 4th Ice hit adds two Chills' }),
  lightning:   el('lightning', 'Lightning', { mods: { durLightning: 0.5 }, say: m => 'Charge lasts ' + r1(0.5 * m) + ' s longer' }, { mods: { chargeChain: 1 }, say: () => 'a Charged enemy chains to 1 more' }),
  poison:      el('poison', 'Poison', { mods: { durPoison: 0.5 }, say: m => 'Venom lasts ' + r1(0.5 * m) + ' s longer' }, { mods: { venomCap: 5 }, say: m => 'Venom cap +' + Math.round(5 * m) }),
  wind:        el('wind', 'Wind', { mods: { durWind: 0.2 }, say: m => 'a lift lasts ' + r1(0.2 * m) + ' s longer' }, { mods: { liftMore: 0.1 }, say: () => 'lifted enemies take 10% more' }),
  earth:       el('earth', 'Earth', { mods: { durEarth: 0.1 }, say: m => 'Stagger lasts ' + r1(0.1 * m) + ' s longer' }, { mods: { staggerMore: 0.1 }, say: () => 'Staggered enemies take 10% more' }),
  light:       el('light', 'Light', { mods: { durLight: 0.5 }, say: m => 'Reveal lasts ' + r1(0.5 * m) + ' s longer' }, { mods: { revealCrit: 0.05 }, say: () => 'Revealed enemies take +5% crit chance' }),
  dark:        el('dark', 'Dark', { mods: { durDark: 0.5 }, say: m => 'Curse lasts ' + r1(0.5 * m) + ' s longer' }, { mods: { curseJump: 1 }, say: () => 'a Curse jumps to 1 more on death' }),
  pack:        { name: 'Pack', rank: { mods: { monsterRate: 0.06 } }, cap: { mods: { drillMon: 0.15 } }, says: (m, cap) => cap ? 'Summons deal ' + r1(15 * m) + '% more damage.' : 'Summons attack ' + r1(6 * m) + '% faster.' },
  'card-storm':{ name: 'Card Storm', rank: { mods: { sleeveLuck: 0.08 } }, cap: { mods: { sleeveBoost: 0.10 } }, says: (m, cap) => cap ? 'Every Sleeve\'s stat +' + r1(10 * m) + '%.' : 'Sleeve level-ups roll ' + r1(8 * m) + '% luckier.' },       /* feeds Sleeves (Randall's yes, 5 Dec 5:59 PM ET) */
  reaction:    { name: 'Reaction', rank: { mods: { reactDmg: 0.08 } }, cap: { mods: { reactTwice: 1 } }, says: (m, cap) => cap ? 'Every 5th reaction goes off twice.' : 'Reactions deal ' + r1(8 * m) + '% more damage.' },
  pain:        { name: 'Pain', rank: { mods: { thorns: 8 } }, cap: { mods: { killHeal: 2 } }, says: (m, cap) => cap ? 'Every 20th kill heals ' + Math.round(2 * m) + ' LP.' : 'Being hurt bursts ' + Math.round(8 * m) + ' damage back.' },
  greed:       { name: 'Greed', rank: { mods: { coinMult: 0.05 } }, cap: { mods: { luck: 0.05 } }, says: (m, cap) => cap ? '+' + r1(5 * m) + '% luck.' : '+' + r1(5 * m) + '% Tribute picked up.' },
  mark:        { name: 'Mark', rank: { mods: { markBonus: 0.08, markDur: 0.5 } }, cap: { mods: { markBonus: 0.20 } }, says: (m, cap) => cap ? 'Marked enemies take ' + r1(20 * m) + '% more.' : 'Marked enemies take ' + r1(8 * m) + '% more; marks last ' + r1(0.5 * m) + ' s longer.' }
};
// the take after `held` takes: 1-3 a rank, 4 the capstone, 0 when the line is finished
export const nextRank = held => (held < LINE_RANKS + 1 ? held + 1 : 0);
export const rankLabel = (lineId, rank) => BOON_LINES[lineId].name + ' line · ' + (rank > LINE_RANKS ? 'capstone' : 'rank ' + rank + ' of ' + LINE_RANKS);
export const lineSays = (lineId, rank, m) => BOON_LINES[lineId].says(m || 1, rank > LINE_RANKS);
// the boon entries the shrine pool reads (merged into BLESSINGS): id is the line id, so the kit's picture is 'bl-' + id
export function lineBlessings() {
  const out = {};
  for (const id of Object.keys(BOON_LINES)) { const L = BOON_LINES[id];
    out[id] = { big: true, line: true, name: L.name + ' line', text: L.says(1, false), fmt: m => L.says(m, false), mods: L.rank.mods }; }
  return out;
}
// add the line's stats for one take (rank 1-3 or the capstone at 4) into M, at rarity multiplier m
export function addLineTake(M, lineId, rank, m) {
  const L = BOON_LINES[lineId], R = rank > LINE_RANKS ? L.cap : L.rank;
  for (const k of Object.keys(R.mods)) if (k in M && typeof M[k] === 'number') M[k] += R.mods[k] * m;
  if (R.aff && L.aff !== undefined) { if (L.aff === 'all') for (let k = 0; k < 8; k++) M.aff[k] += R.aff * m; else M.aff[L.aff] += R.aff * m; }
}
