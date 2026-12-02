// Each map's parks as data (designed in the map thread, Library duel-summoner/park-design/), in the ops of gen/world/places.js:
// { id, name, map, A, B, ops: [[opName, ...args], ...], mesh: [...], lines: [{ name, text }, { name, text }], lore }. A map listed here deals its parks by seed; a map not listed keeps its built-in places.
import desert from './desert.js';
import desertRival from './desert-rival.js';
import desertVendor from './desert-vendor.js';
import desertChest from './desert-chest.js';
import desertSecret from './desert-secret.js';
import desertSpecial from './desert-special.js';
import testPark from './test-park.js';
import testObjectives from './test-objectives.js';
// a spec with room: '<type>' is a room of that type (a rival ring, a rest camp...), dealt only to the grid's cells of that type
export const PARK_FILES = { desert: [...desert, ...desertRival, ...desertVendor, ...desertChest, ...desertSecret, ...desertSpecial],
  test: [testPark, ...testObjectives] };       // (test: the feel park of ?test=test-park and the two objective parks of ?test=test-objectives, on no map's list; src/data/plans/index.js gives them plans of their own)
