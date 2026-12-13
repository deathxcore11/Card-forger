// The two starters' kits (Bible DUEL-15, DUEL-35; Randall's tap "Yes, as drafted" 13 Dec 9:31 AM ET). Equal in every number: Wend, the Latecomer, is paid for finishing, Senna, the Forerunner, for starting.
//   Wend, Blank Card.  Arrives Late: a clean landing that ends a grind or manual gives 25% more Flow.  The One Who Arrives: for 3 s after a clean landing, summons attack 10% faster.
//   Senna, Folded Card. Gone Ahead: the first trick of every combo gives 25% more Flow.  First Light: for 3 s after a combo starts, summons attack 10% faster.
// "Clean landing" is a bank (src/sim/ride.js bank: every clean landing, a manual set down, a line closed); a sloppy landing is still clean, a bail never banks.
export const STARTER_KIT = { flow: 0.25, haste: 0.10, hasteSec: 3 };
export const KIT_TEXT = {
  wend:  { card: 'Blank Card',  trait: 'Arrives Late: a clean landing that ends a grind or manual gives 25% more Flow.', passive: 'The One Who Arrives: for 3 s after a clean landing, summons attack 10% faster.' },
  senna: { card: 'Folded Card', trait: 'Gone Ahead: the first trick of every combo gives 25% more Flow.', passive: 'First Light: for 3 s after a combo starts, summons attack 10% faster.' }
};
const who = g => (g.field && g.field.duelist) || '';
// the attack-speed share the starters' passive gives now (read by src/sim/monsters.js with every other attack-speed step)
export const kitHaste = g => (g.kitHasteT !== undefined && g.t < g.kitHasteT ? STARTER_KIT.haste : 0);
const haste = g => { g.kitHasteT = g.t + STARTER_KIT.hasteSec; };
// a trick joins the combo: Senna's first trick of a combo is remembered and starts First Light
export function kitTrick(g, c, v) { if (c.n !== 0 || who(g) !== 'senna') return; c.first = v; haste(g); }
// a combo banks (a clean landing): the extra Flow the starter's trait gives, as a share of what the bank adds (fill and line already in), and Wend's passive
export function kitBank(g, c, xp) {
  const d = who(g);
  if (d === 'wend') { haste(g); return (c.gr > 0 || !!c.names.Manual) ? xp * STARTER_KIT.flow : 0; }
  if (d === 'senna' && c.first > 0 && c.pts > 0) return xp * STARTER_KIT.flow * Math.min(1, c.first / c.pts);
  return 0;
}
