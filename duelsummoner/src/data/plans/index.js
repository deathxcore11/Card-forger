// Hand-built maps (owner, 29 Nov 2:47 PM ET): a map listed here is one fixed world; the run seed picks only what is alive in it. A map not listed keeps its seeded rooms.
import desert from './desert.js';
import orchard from './orchard.js';
// Ashen Orchard's 3x3 land (src/data/plans/orchard.js): its squares are laid in by src/sim/squares.js (the page bakes them, src/data/squares/orchard-baked.gen.js); with ?squares=0 a run gets the bare terraces
export const PLANS = { desert, 'ashen-orchard': orchard };
export const ORCHARD_PLAN = orchard;
// A test place's own world (?test=<id>): the place alone at the middle of level sand, the seeded dunes and the mountain ring far off. land.flat: the designed ground is one level.
export const TEST_PLANS = { 'test-park': { map: 'test', cell: 256, core: 384, fade: 320, places: [['test-park', 'park', 0, 0, 0, 0]], reserved: [], roads: [], trails: [], rollers: [], great: [], starts: [{ name: 'The test park', at: 'test-park', side: '-v' }], land: { flat: 0 } },
  'test-objectives': { map: 'test', cell: 256, core: 384, fade: 320, places: [['test-objectives', 'park', 0, 0, 0, 0], ['test-objectives-b', 'park', 0, 190, 0, 0]], reserved: [], roads: [], trails: [], rollers: [], great: [], starts: [{ name: 'The Sign Yard', at: 'test-objectives', side: '-v' }], land: { flat: 0 } } };       // the park objectives (src/data/parks/test-objectives.js): two parks, the second 190 m north
