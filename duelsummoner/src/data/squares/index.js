// The desert squares by slot (MAP-31/32, 11 Dec): the Level Builder records of Claude's five (Library bible/parks/claude/desert-3x3, set-dressed as d3 in bible/parks/claude/set-dressing: the *-d3.json beside this file). Read by src/sim/squares.js only; a run
// does not use them unless it asks (opts.squares). The owner's own squares are added here when his layout is saved. Slots: 0 NW, 1 N, 5 E, 6 SW, 8 SE (the hub and Lighthouse Mesa stay his).
export const SQUARE_REV = 'd3';       // the records' revision: each square is <file>-<rev>.json with id claude-<file>-<rev>
export const SQUARE_FILES = ['spine-ridge', 'tomb-field', 'cistern-baths', 'aqueduct-run', 'duel-floor'];
export const SQUARE_SLOTS = { 0: 'claude-spine-ridge-' + SQUARE_REV, 1: 'claude-tomb-field-' + SQUARE_REV, 5: 'claude-cistern-baths-' + SQUARE_REV, 6: 'claude-aqueduct-run-' + SQUARE_REV, 8: 'claude-duel-floor-' + SQUARE_REV };
