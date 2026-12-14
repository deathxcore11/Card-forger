// The desert squares by slot (MAP-31/32, 11 Dec): the Level Builder records of Claude's five (Library bible/parks/claude/desert-3x3, set-dressed in bible/parks/claude/set-dressing: the <file>-<rev>.json beside this file). Read by src/sim/squares.js only; a run
// does not use them unless it asks (opts.squares). The owner's own squares are added here when that layout is saved. Slots: 0 NW, 1 N, 5 E, 6 SW, 8 SE (the hub and Lighthouse Mesa stay the owner's).
export const SQUARE_FILES = ['spine-ridge', 'tomb-field', 'cistern-baths', 'aqueduct-run', 'duel-floor'];
// each square's record revision: the record is <file>-<rev>.json with id claude-<file>-<rev> (a new revision is one entry here plus its file)
export const SQUARE_REVS = { 'spine-ridge': 'd3', 'tomb-field': 'd3', 'cistern-baths': 'd4', 'aqueduct-run': 'd3', 'duel-floor': 'd3' };
export const squareFile = f => f + '-' + SQUARE_REVS[f] + '.json';
const sid = f => 'claude-' + f + '-' + SQUARE_REVS[f];
export const SQUARE_SLOTS = { 0: sid('spine-ridge'), 1: sid('tomb-field'), 5: sid('cistern-baths'), 6: sid('aqueduct-run'), 8: sid('duel-floor') };
// Ashen Orchard's seven (MAP-34; the owner approved their draft 3 dressing 14 Dec 8:57 AM ET), records in orchard/<file>-<rev>.json. Slots in reading order: the hub (4) and the Great Kiln yard (7) stay the owner's.
export const ORCHARD_SQUARE_FILES = ['ash-drifts', 'harvest-tower', 'mill-wheel-run', 'burnt-terraces', 'ember-hedge', 'dry-channels', 'cider-cellar'];
export const ORCHARD_SQUARE_REVS = { 'ash-drifts': 'd3', 'harvest-tower': 'd3', 'mill-wheel-run': 'd3', 'burnt-terraces': 'd3', 'ember-hedge': 'd3', 'dry-channels': 'd3', 'cider-cellar': 'd3' };
const oid = f => 'claude-' + f + '-' + ORCHARD_SQUARE_REVS[f];
export const ORCHARD_SQUARE_SLOTS = { 0: oid('ash-drifts'), 1: oid('harvest-tower'), 2: oid('mill-wheel-run'), 3: oid('burnt-terraces'), 5: oid('ember-hedge'), 6: oid('dry-channels'), 8: oid('cider-cellar') };
// every map's squares: files, revisions, slots and where their records lie beside this file (tools/squares-records.mjs bakes each set; the page takes its map's)
export const SQUARE_SETS = {
  desert: { files: SQUARE_FILES, revs: SQUARE_REVS, slots: SQUARE_SLOTS, dir: '' },
  'ashen-orchard': { files: ORCHARD_SQUARE_FILES, revs: ORCHARD_SQUARE_REVS, slots: ORCHARD_SQUARE_SLOTS, dir: 'orchard/' } };
export const setFile = (set, f) => set.dir + f + '-' + set.revs[f] + '.json';
