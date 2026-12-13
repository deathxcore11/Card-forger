// The Spells since the 5 Dec plan (owner's yes, 2:07 PM ET): 27 tomes, each one stat in one word, always on, lifting all four summons and every Fusion made from them
// (the tome rule of 29 Nov). Twelve are open from the first run and fifteen are earned by doing what the tome is about (src/data/quests.js, Spells tab).
// A tome levels from 1 to 99. Each level-up card rolls a rarity, as a summon's level step does, and the rarity sets how big that level's step is (TOME_MUL, the owner's own table).
// A tome's power is its base step times the sum of its steps (spell.sum). src/sim/field.js recompute reads them; src/sim/tomes.js holds the rules no stat sheet carries.

export const TOME_MAX = 99;
export const TOME_MUL = { common: 1, uncommon: 1.2, rare: 1.4, epic: 1.6, mythic: 2.0 };       // the tome steps by rarity (owner, 29 Nov 8:59 PM ET, Bible chapter 7, DECIDED); the summon level steps are their own table
// unit: how a step reads ('%' a share, 'n' a whole number, 's' seconds, 'jump' a chain jump every 3 steps)
const T = (stat, name, step, unit, what, earn) => ({ id: 'tome-' + stat, stat, name, card: name + ' Sleeve', step, unit, what, earn: earn || null });       // card: the name the player reads (Sleeves, owner's yes 5 Dec 4:46 PM ET)
export const TOME_LIST = [
  T('might', 'Might', 0.07, '%', 'Summon damage'),
  T('tempo', 'Tempo', 0.05, '%', 'Summon attack speed'),
  T('reach', 'Reach', 0.06, '%', 'How far summons attack'),
  T('width', 'Width', 0.08, '%', 'How wide attacks land'),
  T('growth', 'Growth', 0.04, '%', 'Extra damage per summon level'),
  T('edge', 'Edge', 0.03, '%', 'Crit chance'),
  T('ruin', 'Ruin', 0.12, '%', 'Crit damage'),
  T('linger', 'Linger', 0.08, '%', 'Every status lasts longer (burn, chill, poison, shock, mark)'),
  T('brand', 'Brand', 0.06, '%', 'Marked enemies take more'),
  T('heart', 'Heart', 12, 'n', 'Max health'),
  T('pull', 'Pull', 0.15, '%', 'Pickup range'),
  T('luck', 'Luck', 0.03, '%', 'Better rolls on summons, sleeves and chests'),
  T('affinity', 'Affinity', 0.05, '%', 'Damage per summon of the same element', { stat: 'best.tfElement4', goal: 1, text: 'Field four summons of one element.' }),
  T('chain', 'Chain', 1, 'jump', 'Lightning and chains jump once more every 3 levels', { stat: 'total.tfChainKills', goal: 500, text: 'Defeat 500 enemies with chain jumps.' }),
  T('spread', 'Spread', 0.08, '%', 'Statuses jump to a neighbour when their host dies', { stat: 'total.tfStatusKills', goal: 300, text: 'Defeat 300 enemies that carry a status.' }),
  T('echo', 'Echo', 0.03, '%', 'Layers past the Fusion cap hit harder', { stat: 'total.tfQuads', goal: 1, text: 'Make a Fusion of four summons.' }),
  T('bulwark', 'Bulwark', 0.08, '%', 'Ward shields hold more and burn back harder', { stat: 'total.tfWardBlocks', goal: 200, text: 'Block 200 hits with Wards.' }),
  T('mend', 'Mend', 0.06, '%', 'Mend pulses heal more and come sooner', { stat: 'total.tfMendHeal', goal: 2000, text: 'Heal 2,000 with Mend.' }),
  T('grudge', 'Grudge', 0.08, '%', 'Answer summons hit back harder', { stat: 'total.tfAnswerKills', goal: 100, text: 'Defeat 100 enemies with Answer summons.' }),
  T('hold', 'Hold', 0.06, '%', 'Roots and slows last longer', { stat: 'total.tfRoots', goal: 500, text: 'Root 500 enemies.' }),
  T('overture', 'Overture', 0.05, '%', 'Show-stoppers charge faster', { stat: 'total.tfStoppers', goal: 20, text: 'Fire 20 show-stoppers.' }),
  T('flow', 'Flow', 0.3, 's', 'Flow holds longer before it falls', { stat: 'best.tfFlow', goal: 5, text: 'Reach Flow x5.' }),
  T('balance', 'Balance', 0.05, '%', 'Grind and manual balance drift slower', { stat: 'best.tfGrindSec', goal: 60, text: 'Grind for 60 s in one run.' }),
  T('steady', 'Steady', 0.04, '%', 'Part of your open combo is kept when you bail, and that share of your Flow too', { stat: 'total.tfBails', goal: 50, text: 'Bail 50 times.' }),
  T('toll', 'Toll', 0.10, '%', 'More damage, and every 5 s it costs 3% of your health', { stat: 'best.tfLowWin', goal: 1, text: 'Clear a stage below 20% health.' }),
  T('gamble', 'Gamble', 0.07, '%', 'Each level rolls anywhere from half to double a Might step', { stat: 'total.tfLegendChests', goal: 3, text: 'Open 3 legendary chests.' }),
  T('dread', 'Dread', 0.05, '%', 'More enemies, and more XP and Tribute (+4% each a step)', { stat: 'total.tfWagers', goal: 1, text: 'Clear a Wager.' })
];
// the stat's short name, for the zone tiles and the HUD ("Damage +35% for every summon")
const SHORT = { might: 'Damage', tempo: 'Attack speed', reach: 'Range', width: 'Size', growth: 'Damage per level', edge: 'Crit chance', ruin: 'Crit damage', linger: 'Status time', brand: 'Mark damage',
  heart: 'Life Points', pull: 'Pickup range', luck: 'Luck', affinity: 'Kinship', chain: 'Chain jumps', spread: 'Status spread', echo: 'Echo layers', bulwark: 'Ward', mend: 'Mend', grudge: 'Answer',
  hold: 'Root time', overture: 'Show-stopper charge', flow: 'Flow hold', balance: 'Balance', steady: 'Combo kept', toll: 'Toll damage', gamble: 'Damage', dread: 'Enemies, XP, Tribute' };
for (const t of TOME_LIST) t.short = SHORT[t.stat];
export const TOMES = Object.fromEntries(TOME_LIST.map(t => [t.id, t]));
export const FIRST_TOMES = TOME_LIST.filter(t => !t.earn).map(t => t.id);
export const EARNED_TOMES = TOME_LIST.filter(t => t.earn).map(t => t.id);
// Dread's other two numbers, and its ceilings (the Bible thread's rule, 5 Dec): enemies stop at +150%; XP and gold count half past +100%
export const DREAD = { xp: 0.04, gold: 0.04, enemyCap: 1.5, soft: 1.0 };
export const TOLL = { every: 5, share: 0.03 };
// Oren, the Page Binder (Randall's yes, 5 Dec 5:59 PM ET): Bound Pages, all summons attack faster for every Sleeve level held (to a cap);
// his Bound Folio, every hundredth trick gives his oldest Sleeve a free level-up roll. Sim, 5 Dec (Medium, avg bot, about 2 tricks a second): every tenth trick
// gave 100 to 280 free levels a run (Sleeves at 99, stage bosses down in 17 s); every hundredth gives about 25 (one a minute), and +2% a level reaches +60% late in a run.
export const BOUND_PAGES = { perLevel: 0.02, cap: 0.60, every: 100 };
// the old Spells, as the tome that took each one's place (a save that held one holds the tome now)
export const OLD_SPELL_TOME = { 'pack-drill': 'tome-might', 'widening-rite': 'tome-width', 'kindling-rite': 'tome-linger', 'deep-marks': 'tome-brand', 'heart-of-the-cards': 'tome-heart',
  'collectors-eye': 'tome-pull', 'elemental-litany': 'tome-affinity', 'pit-of-seals': 'tome-hold', 'toll-of-ash': 'tome-toll' };

// what one tome holding `sum` steps gives (its own unit)
export const tomeValue = (id, sum) => { const t = TOMES[id]; if (!t) return 0; return t.unit === 'jump' ? Math.floor(sum / 3 + 1e-9) : t.step * sum; };
const pct = v => Math.round(v * 1000) / 10;
// a step's line on a card: "+7% Summon damage" (or "+12 Max health", "+0.3 s ...")
export function stepLine(id, mul) {
  const t = TOMES[id], v = t.step * (mul || 1);
  if (t.unit === '%') return '+' + pct(v) + '% ' + t.what; if (t.unit === 'n') return '+' + Math.round(v) + ' ' + t.what; if (t.unit === 's') return '+' + (Math.round(v * 10) / 10) + ' s: ' + t.what;
  return t.what + ' (' + Math.round(mul * 100) / 100 + ' of 3 steps for a jump)';
}
// the UI kit's units (src/ui/kit/dsui-screens.js SPELL: [stat, a common step, unit, opened by a feat]) and a held tome's total in them
export const kitUnit = id => { const t = TOMES[id]; return [t.short, t.unit === '%' ? Math.round(t.step * 1000) / 10 : t.unit === 'jump' ? 0.33 : t.step, t.unit === '%' ? '%' : t.unit === 's' ? ' s' : t.unit === 'jump' ? ' jumps' : '', t.earn ? 1 : 0]; };
export const kitTotal = (id, sum) => { const t = TOMES[id], v = tomeValue(id, sum); return t.unit === '%' ? Math.round(v * 1000) / 10 : Math.round(v * 10) / 10; };
// the card's own line: "Summon damage: +7% a level. A rarer card is a bigger step. Up to level 99."
export function cardText(id) {
  const t = TOMES[id], amt = t.unit === '%' ? '+' + pct(t.step) + '%' : t.unit === 'n' ? '+' + t.step : t.unit === 's' ? '+' + t.step + ' s' : '';
  if (t.stat === 'gamble') return 'Summon damage: each level rolls anywhere from +' + pct(t.step / 2) + '% to +' + pct(t.step * 2) + '%. Up to level ' + TOME_MAX + '.';
  if (t.stat === 'dread') return 'More enemies, +' + pct(t.step) + '% a level (up to +' + pct(DREAD.enemyCap) + '%), and +' + pct(DREAD.xp) + '% XP and Tribute a level. A rarer card is a bigger step. Up to level ' + TOME_MAX + '.';
  return (t.unit === 'jump' ? t.what + '.' : t.what + ': ' + amt + ' a level.') + ' A rarer card is a bigger step. Up to level ' + TOME_MAX + '.';
}
// the whole tome as held: "Summon damage +35%"
export function heldLine(id, sum) {
  const t = TOMES[id], v = tomeValue(id, sum);
  if (t.unit === '%') return t.what + ' +' + pct(v) + '%'; if (t.unit === 'n') return t.what + ' +' + Math.round(v); if (t.unit === 's') return t.what + ' +' + (Math.round(v * 10) / 10) + ' s';
  return t.what + ': +' + v + ' jump' + (v === 1 ? '' : 's');
}
// Rook, the Wire Engineer (the owner's yes, 5 Dec 6:51 PM ET; plan doc "Rook, the last Trap kit"): a landing leaves a tripwire across the line he rode, where he
// touched down; the first enemy across it is held for hold s (longer with the Hold Sleeve) and the nearest summon strikes it at once, and the wire is spent.
// max wires are out at once (a new one takes the oldest's place), each len m long, snapping on an enemy within snap m of it. His passive, Tripwire: Hold Sleeve
// steps are step bigger (+40%). Sim, 5 Dec (Medium, avg bot, 6 seeds, 24 min runs): he lays about 980 wires a run and about a third snap before a newer one takes
// their place: 3 out gives a median of 316 snaps (max 328), 5 out gives 443; a 1.5 s hold changed nothing the sim could see. Kept: 1 s, 3 out, so 300 in one run is a good run.
export const TRIPWIRE = { hold: 1, max: 3, len: 8, snap: 0.9, step: 0.4 };
