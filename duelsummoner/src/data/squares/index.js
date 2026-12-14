// The desert squares by slot (MAP-31/32, 11 Dec): the Level Builder records of Claude's five (Library bible/parks/claude/desert-3x3, set-dressed in bible/parks/claude/set-dressing: the <file>-<rev>.json beside this file). Read by src/sim/squares.js only; a run
// does not use them unless it asks (opts.squares). The owner's own squares are added here when that layout is saved. Slots: 0 NW, 1 N, 5 E, 6 SW, 8 SE (the hub and Lighthouse Mesa stay the owner's).
export const SQUARE_FILES = ['spine-ridge', 'tomb-field', 'cistern-baths', 'aqueduct-run', 'duel-floor'];
// each square's record revision: the record is <file>-<rev>.json with id claude-<file>-<rev> (a new revision is one entry here plus its file)
export const SQUARE_REVS = { 'spine-ridge': 'd3', 'tomb-field': 'd3', 'cistern-baths': 'd4', 'aqueduct-run': 'd3', 'duel-floor': 'd3' };
export const squareFile = f => f + '-' + SQUARE_REVS[f] + '.json';
const sid = f => 'claude-' + f + '-' + SQUARE_REVS[f];
export const SQUARE_SLOTS = { 0: sid('spine-ridge'), 1: sid('tomb-field'), 5: sid('cistern-baths'), 6: sid('aqueduct-run'), 8: sid('duel-floor') };
