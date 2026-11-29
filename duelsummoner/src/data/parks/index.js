// Each map's parks as data (designed in the map thread, Library duel-summoner/park-design/), in the ops of gen/world/places.js:
// { id, name, map, A, B, ops: [[opName, ...args], ...], mesh: [...], lines: [{ name, text }, { name, text }], lore }. A map listed here deals its parks by seed; a map not listed keeps its built-in places.
import desert from './desert.js';
export const PARK_FILES = { desert };
