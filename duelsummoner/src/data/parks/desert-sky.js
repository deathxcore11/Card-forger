// The desert's sky arena (Bible RUN-27, RUN-32): the Fifth Seat, the great stone disc kept for the sealer who never came, lifted high over the map.
// One place in the skate places' own pieces (gen/world/places.js), laid by sim/sky.js, never on the land: a deck ring round a wide drained bowl about
// 120 m across whose wall banks speed back inward, a spine, two rails and a funbox from the desert kit (p-), the four used seats (w-throne) hanging round it.
// Frame: u, v in metres from the middle, heights over the rim deck; the bowl's floor is FLOOR. Gaps: the rim's open sectors (angle from +u toward +v, radians).
export const SKY_FLOOR = -4, SKY_R = 60, SKY_FLOOR_R = 46;
export const SKY_GAPS = [[1.05, 1.35], [3.2, 3.5], [5.1, 5.4]];
// the seal stations: each one clear ask on its best line (BOSS-05): a trick held inside the lit ring (in the air, on a rail or in a manual)
export const SKY_SEALS = [{ u: 0, v: 24, ask: 'Air the spine inside the ring' }, { u: -20, v: -14, ask: 'Grind the rail through the ring' }, { u: 22, v: -14, ask: 'Grind the kinked rail through the ring' }];
export const SKY_CARD = { u: 0, v: -40 };       // the card you came on waits here, lit, near the wall: riding onto it goes home with the win
export default {
  id: 'desert-sky-arena', name: 'The Fifth Seat', map: 'desert', room: 'sky', A: SKY_R, B: SKY_R,
  ops: [
    ['flat', -SKY_R, -SKY_R, SKY_R, SKY_R, 0, 1],
    ['pool', [[0, 0, 56]], 0, 4, 4, [0, -56], [0, 56], 3.5],
    ['kit', 'p-spine', 0, 24, 0, SKY_FLOOR],
    ['kit', 'p-rail', -20, -14, 0, SKY_FLOOR],
    ['kit', 'p-rail-kink', 22, -14, 0, SKY_FLOOR],
    ['kit', 'p-funbox', -26, 14, 0, SKY_FLOOR],
    ['kit', 'p-funbox', 26, 14, 0, SKY_FLOOR],
    ['rail', [-28, SKY_FLOOR + 1.0, -13.5], [-12, SKY_FLOOR + 1.0, -13.5], 'rail'],
  ],
  // what only hangs in the view: the four seats that were used, round the disc and below it
  mesh: [
    { k: 'kit', id: 'w-throne', u: 0, v: 92, kr: 2, y: -26 }, { k: 'kit', id: 'w-throne', u: 92, v: 0, kr: 3, y: -34 },
    { k: 'kit', id: 'w-throne', u: 0, v: -92, kr: 0, y: -30 }, { k: 'kit', id: 'w-throne', u: -92, v: 0, kr: 1, y: -38 },
    { k: 'kit', id: 'w-sun-disc', u: 0, v: 63, kr: 2, y: -1 }
  ]
};
