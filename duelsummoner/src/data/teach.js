// The thresholds the item unlock tasks' counters check in the sim (UNLOCK-19, Randall's tap 12 Dec 2:01 PM ET "Yes, use the full list").
// The task text in src/data/quests2.js reads the same numbers, so the sim and the words never drift apart.
export const TEACH = {
  openSec: 20,        // Opening Bell: a kill in a stage's first 20 seconds
  loneR: 10,          // Lone Wolf: no enemy within 10 metres
  holdR: 4,           // Pit Seal: enemies within 4 metres of a Hold summon
  fewHits: 3,         // Glass Deck: a stage cleared taking this many hits or fewer
  earlySec: 360,      // Seventh Bell: a Fusion in a stage's first 6 minutes
  fiveField: 5,       // Fifth Hand: a stage cleared with five summons on the field
  sampleSec: 0.25     // how often the ride and crowd counters look (time counters add whole samples)
};
// the summons' own first moves that count as melee (Lunge Spur) and as a beam (Prism Lens); src/sim/fusion.js cast names them
export const MELEE_MOVES = ['slash', 'bite', 'sting', 'grab', 'pounce', 'tail', 'roll'];
export const BEAM_MOVES = ['beam'];
