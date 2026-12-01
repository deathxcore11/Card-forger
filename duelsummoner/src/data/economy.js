// The run's pay in gold (one currency: picked up in a run, all of it banked on the tally, spent only in the Deck Box).
// Every act has a pot, dealt before it starts across its kills, its lines and its places; killing faster does not add to it.
// Acts: 0 morning, 1 evening, 2 night (a later stage keeps the night's pot). Pots are times potMul by difficulty and up to
// stakesTop more at top Stakes. Gold bonuses (Coin gain, Broker's Cut, Plunder, Greed...) add together and stop at bonusCap.
// The tally: what was picked up, plus the wage per whole minute survived, plus each boss's fountain; a run that ends inside
// its first minute pays nothing.
export const ECON = {
  pots: [230, 370, 500],              // all an act can pay (a steady player takes about six tenths: 140, 220, 300)
  share: { kills: 1 / 2, lines: 1 / 3, places: 1 / 6 },
  potMul: { easy: 1, medium: 1.1, hard: 1.2 },
  release: ['kills', 'lines'],         // shares dealt across the act's clock (a fast killer empties what is out, then finds less); places pay at once
  boss: [30, 50, 80], skyBoss: 150, wage: 3, firstMinute: 60,
  stakesTop: 0.30, bonusCap: 0.50,
  killChance: 0.40, killMaxDrop: 3,    // a kill drops gold 4 times in 10, worth what the act has dealt out so far (1 to 3)
  linePoints: 120                      // a banked combo throws 1 gold for each 120 points, from the lines share
};
