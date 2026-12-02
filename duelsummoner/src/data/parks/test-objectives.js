// The objectives test park (?test=test-objectives): the park objectives and pickups of the DECIDED spec (2 Dec: park-design/park-objectives-pickups-1202.md) on two small parks,
// to ride and to shoot. A park holds at most four beacons, so the six signs stand in two: The Sign Yard (the drop, at the middle: Boon, Pick 1 of 3, The Press, Wager) and
// The Echo Bowl 190 m north (Boss echo, The Draw), a timed park with its tokens, hourglasses, card shards, a keepsake, hoops and gold. Goal amounts are starting values.
// Nothing in it is new art: the desert's own stone, ledges, rails and pools (the ops of gen/world/places.js). u is east, v north; both are entered from their south side.
const D2R = Math.PI / 180, BOWL = [Math.cos(85 * D2R), Math.sin(85 * D2R)];
// ---- The Sign Yard: 128 m square on flat sand ----
const yard = [], ym = [];
yard.push(['flat', -64, -64, 64, 64, 0, 8]);
yard.push(['railArc', -34, 26, 10, 0.9, 0, 2 * Math.PI, 28, 0]);       // the ring rail (Boon: a lap of it in one combo), 10 m round, 63 m of grind
yard.push(['mound', 28, 20, 40, 34, 0, 2.4, [9, 9, 9, 9]]);       // the funbox (Pick 1 of 3: score in one combo round it)
yard.push(['ledgeLine', 30, -44, 31.2, -8, 0.9, 5]);       // the long ledge, 36 m (The Press: grind time on it)
yard.push(['mound', -50, -46, -38, -32, 0, 2.4, [0, 0, 12, 0]]);       // the gap's run-up deck, banked up from the south
yard.push(['mound', -50, -24, -38, -10, 0, 2.4, [0, 0, 0, 12]]);       // and its landing deck, 8 m north over the gap, banked down to the north
const yardMarks = [
  { k: 'gap', id: 'sign-gap', name: 'The Sign Gap', a: [-44, -32, 2.4], b: [-44, -24, 2.4] },
  { k: 'objective', id: 'boon', u: -34, v: 26, r: 16, sign: 'boon', goal: { kind: 'laps', n: 1 } },
  { k: 'objective', id: 'pick3', u: 34, v: 27, r: 18, sign: 'pick3', goal: { kind: 'score', n: 2400 } },
  { k: 'objective', id: 'press', u: 24, v: -26, r: 14, sign: 'press', goal: { kind: 'grind', n: 4 } },       // (its middle on the sand beside the ledge, where its ground glyph shows)
  { k: 'objective', id: 'wager', u: -44, v: -28, r: 14, sign: 'wager', goal: { kind: 'gap', gap: 'sign-gap' } },
  // three hoops on the straight from the gate, 12 m apart (a chain at cruise), square to the ride north; the rider's middle passes 1.2 m over the sand
  ...[-44, -32, -20].map((v, i) => ({ k: 'pickup', id: 'hoop' + i, u: 0, v, y: 1.2, item: 'hoop', rel: null, line: 'cruise', face: 90 })),
  // gold along the ledge's grind line (over its top) and round the ring rail
  ...[-40, -33, -26, -19, -12].map((v, i) => ({ k: 'pickup', id: 'ledge-coin' + i, u: 30.6, v, y: 1.2, item: 'coin', rel: 'ledge', line: 'cruise' })),
  ...[0, 1, 2, 3, 4, 5].map(i => { const a = i * Math.PI / 3; return { k: 'pickup', id: 'ring-coin' + i, u: Math.round((-34 + Math.cos(a) * 10) * 100) / 100, v: Math.round((26 + Math.sin(a) * 10) * 100) / 100, y: 1.2, item: 'coin', rel: 'ring', line: 'cruise' }; })
];
const signYard = { id: 'test-objectives', name: 'The Sign Yard', map: 'test', A: 64, B: 64, ops: yard, mesh: ym, marks: yardMarks,
  gates: [{ side: '-v', u: 0, v: -64, w: 16 }, { side: '+v', u: 0, v: 64, w: 16 }, { side: '-u', u: -64, v: 0, w: 16 }, { side: '+u', u: 64, v: 0, w: 16 }],
  lines: [{ name: 'The Sign Line', text: 'Through the hoops, lap the ring rail, round the funbox, grind the long ledge, then clear the Sign Gap' }] };
// ---- The Echo Bowl: 112 m square, a round bowl at its middle, timed (90 s from the way in; the hourglasses add to it) ----
const bowl = [];
bowl.push(['flat', -56, -56, 56, 56, 0, 8]);
bowl.push(['flat', -24, -18, 24, 30, 0, 1]);       // the bowl's deck
bowl.push(['pool', [[0, 6, 16]], 0, 3.4, 3.4, [0, 6], [0.1, 6], 3.5, BOWL, 1]);       // the bowl (The Draw: pump laps of it), 32 m across, 3.4 m deep, its wall one arc to 85 degrees
bowl.push(['ledgeLine', 40, -40, 48, -38.8, 0.6, 5]);       // three low ledges off the lines, each with a card shard over it
bowl.push(['ledgeLine', -48, 38.8, -40, 40, 0.6, 5]);
bowl.push(['ledgeLine', 40, 38.8, 48, 40, 0.6, 5]);
bowl.push(['planter', -40, -40, 3.2, 0, 1.1]);       // the echo ring's planter (Boss echo: hold your ground in it)
const bowlMarks = [
  { k: 'objective', id: 'draw', u: 0, v: 6, r: 20, sign: 'draw', goal: { kind: 'pump', n: 2 } },
  { k: 'objective', id: 'echo', u: -36, v: -36, r: 10, sign: 'echo', goal: { kind: 'survive', n: 15 } },
  // five tokens round the park (the last clears it), two hourglasses by the gate
  ...[[-30, -10], [30, -10], [-30, 40], [30, 40], [0, 46]].map(([u, v], i) => ({ k: 'pickup', id: 'token' + i, u, v, y: 1.2, item: 'token', rel: null })),
  { k: 'pickup', id: 'glass0', u: -8, v: -44, y: 1.2, item: 'hourglass', rel: null }, { k: 'pickup', id: 'glass1', u: 8, v: -44, y: 1.2, item: 'hourglass', rel: null },
  // three card shards over the low ledges, a keepsake in the far corner
  { k: 'pickup', id: 'shard0', u: 44, v: -39.4, y: 1.4, item: 'shard', rel: 'ledge-se' }, { k: 'pickup', id: 'shard1', u: -44, v: 39.4, y: 1.4, item: 'shard', rel: 'ledge-nw' }, { k: 'pickup', id: 'shard2', u: 44, v: 39.4, y: 1.4, item: 'shard', rel: 'ledge-ne' },
  { k: 'pickup', id: 'keepsake', u: -50, v: 50, y: 1.4, item: 'keepsake', rel: null },
  // hoops over the bowl's east and west lips, flat over the coping where a cruise lip air tops out; gold round the deck
  { k: 'pickup', id: 'lip-hoop0', u: 15.7, v: 6, y: 3.6, item: 'hoop', rel: 'bowl', line: 'cruise' }, { k: 'pickup', id: 'lip-hoop1', u: -15.7, v: 6, y: 3.6, item: 'hoop', rel: 'bowl', line: 'cruise' },
  ...[0, 1, 2, 3, 4, 5, 6, 7].map(i => { const a = i * Math.PI / 4 + Math.PI / 8; return { k: 'pickup', id: 'deck-coin' + i, u: Math.round(Math.cos(a) * 20 * 100) / 100, v: Math.round((6 + Math.sin(a) * 20) * 100) / 100, y: 1.2, item: 'coin', rel: null }; })
];
const echoBowl = { id: 'test-objectives-b', name: 'The Echo Bowl', map: 'test', A: 56, B: 56, ops: bowl, mesh: [], marks: bowlMarks, secs: 90,
  gates: [{ side: '-v', u: 0, v: -56, w: 16 }, { side: '+v', u: 0, v: 56, w: 16 }, { side: '-u', u: -56, v: 0, w: 16 }, { side: '+u', u: 56, v: 0, w: 16 }],
  lines: [{ name: 'The Echo Line', text: 'Drop in, pump the bowl twice round, air out over the hoops, take the tokens before the clock runs out' }] };
export default [signYard, echoBowl];
