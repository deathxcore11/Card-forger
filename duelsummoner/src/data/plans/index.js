// Hand-built maps (owner, 29 Nov 2:47 PM ET): a map listed here is one fixed world; the run seed picks only what is alive in it. A map not listed keeps its seeded rooms.
import desert from './desert.js';
export const PLANS = { desert };
// a 3x3 map's land before its squares are placed (src/sim/squares.js squarePlan takes it as the base); kept out of PLANS so no run or tool picks it up by map id yet
export { default as ORCHARD_PLAN } from './orchard.js';
// A test place's own world (?test=<id>): the place alone at the middle of level sand, the seeded dunes and the mountain ring far off. land.flat: the designed ground is one level.
export const TEST_PLANS = { 'test-park': { map: 'test', cell: 256, core: 384, fade: 320, places: [['test-park', 'park', 0, 0, 0, 0]], reserved: [], roads: [], trails: [], rollers: [], great: [], starts: [{ name: 'The test park', at: 'test-park', side: '-v' }], land: { flat: 0 } },
  'test-objectives': { map: 'test', cell: 256, core: 384, fade: 320, places: [['test-objectives', 'park', 0, 0, 0, 0], ['test-objectives-b', 'park', 0, 190, 0, 0]], reserved: [], roads: [], trails: [], rollers: [], great: [], starts: [{ name: 'The Sign Yard', at: 'test-objectives', side: '-v' }], land: { flat: 0 } } };       // the park objectives (src/data/parks/test-objectives.js): two parks, the second 190 m north
