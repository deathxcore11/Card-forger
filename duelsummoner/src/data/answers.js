// Trick answers (card riding plan section 11): every card you hold answers ONE trick (a Fusion answers two). When you land that trick the card acts, on a short cooldown so spam does not multiply.
// on: grind (every 0.4 s on a rail), flip (each flip), grab (each grab let go), spin (a landed 360 or more), land (a clean banked landing), air (landing after 1.1 s or more of air),
//     manual (each second of a manual), seal (each seal stone lit). Monsters grow their answer at level 5 (x1.5) and level 10 (x2).
export const ANSWERS = {
  'ember-wyvern':      [{ on: 'grind', cd: 0.4, text: 'Grinding: fire runs along the rail you ride.' }],
  'cinder-hatchling':  [{ on: 'land', cd: 1.2, text: 'A clean landing: a fireball bursts where you land.' }],
  'rune-apprentice':   [{ on: 'flip', cd: 0.8, text: 'Each flip marks the 3 nearest enemies.' }],
  'sigil-familiar':    [{ on: 'spin', cd: 1.2, text: 'A landed spin of 360 or more: a 5 m lightning ring.' }],
  'twinflare-tyrant':  [{ on: 'grind', cd: 0.4, text: 'Grinding: a wide fire wake.' }, { on: 'air', cd: 2, text: 'Big air: a firestorm where you land.' }],
  'astral-magus':      [{ on: 'flip', cd: 0.8, text: 'Each flip marks the 5 nearest.' }, { on: 'seal', cd: 0.6, text: 'Each seal stone lit: a star burst there.' }],
  // the Spells answered tricks too until 5 Dec; they are tomes now, one stat always on, and answer nothing
};
