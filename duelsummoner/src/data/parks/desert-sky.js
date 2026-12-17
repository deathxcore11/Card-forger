// The desert's sky arena (Bible RUN-27, RUN-32, RUN-34): the Fifth Seat, the great stone disc kept for the sealer who never came, lifted high over the map.
// One place in the skate places' own pieces (gen/world/places.js), laid by sim/sky.js, never on the land. The owner's brief (1 Dec) and the approved sketch:
// a flat floor 120 m across ringed all the way round by one half pipe (a closed sweep, no gaps, no seam: 6 m to an 88 degree lip, one coping grind line),
// an invisible wall over the coping (o.wall) so an air out is turned back in and the rider never leaves; eight pillars on the floor with a rail between
// each pair; the omega altar in the middle on a low dais (a funbox: four banks up to it), where the boss rises; the card home at the violet dot near the wall.
// Under the disc hangs an upside-down stepped pyramid (view/skyview.js: the stepped pyramid model has a stair ramp cut in one face, which hung upside down reads as a wedge). Frame: u, v in metres from the middle, heights over the coping;
// the floor is SKY_FLOOR. SKY_R: the arena's edge (the deck behind the coping); past it is sky.
export const SKY_FLOOR = -6, SKY_COPE = 60, SKY_R = 63, SKY_FLOOR_R = 53;       // SKY_FLOOR_R: the foot of the pipe (60 m less its 6.2 m run, rounded down)
export const SKY_PIPE = { H: -SKY_FLOOR, lip: [0.0349, 0.9994], n: 32, wall: 30 };       // the pipe: height, the lip's [cos, sin] (88 degrees), points round the ring, the invisible wall's height over the coping
// the eight pillars, in four pairs on the diagonals, a rail between the two of each pair (the sketch's top view)
export const SKY_PILLARS = [[14.5, 35], [35, 14.5], [35, -14.5], [14.5, -35], [-14.5, -35], [-35, -14.5], [-35, 14.5], [-14.5, 35]];
export const SKY_DAIS = { r: 7, H: 1.2 };       // the altar's dais: a diamond 7 m from the middle to each point, 1.2 m high, banks down all four sides
// the seal stations: each one clear ask on its best line (BOSS-05): a trick held inside the lit ring (in the air, on a rail or in a manual)
export const SKY_SEALS = [{ u: -50, v: 0, ask: 'Air the pipe inside the ring' }, { u: 24.7, v: 24.7, ask: 'Grind the rail through the ring' }, { u: -24.7, v: -24.7, ask: 'Grind the far rail through the ring' }];
export const SKY_CARD = { u: 0, v: -43 };       // the card you came on waits here, lit, near the wall: riding onto it goes home with the win
const ring = (n, R) => { const out = []; for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * 2 * Math.PI; out.push([Math.round(R * Math.cos(a) * 100) / 100, Math.round(R * Math.sin(a) * 100) / 100]); } return out; };
const PILLAR_H = 9.4, PILLAR_W = 1.2;
const pairs = [[0, 1], [2, 3], [4, 5], [6, 7]];
// Four low, open grind lines around the altar. Six-metre gaps at the
// compass points leave straight approaches to the vert, card and gate.
// The shared sweep generates the art, the supports AND the grind paths.
// No wall or collision height is added to the arena's flat floor.
export const SKY_CUTS = [0, 1, 2, 3].map(i => {
  const points = [];
  for (let k = 0; k <= 10; k++) {
    const a = (i * 90 + 8 + 7.4 * k) * Math.PI / 180;
    points.push([22 * Math.cos(a), 22 * Math.sin(a)]);
  }
  return points;
});
const railAlong = ([a, b]) => { const A = SKY_PILLARS[a], B = SKY_PILLARS[b], du = B[0] - A[0], dv = B[1] - A[1], L = Math.hypot(du, dv), k = (PILLAR_W + 1.6) / L; return [[A[0] + du * k, A[1] + dv * k], [B[0] - du * k, B[1] - dv * k]]; };
export default {
  id: 'desert-sky-arena', name: 'The Fifth Seat', map: 'desert', room: 'sky', A: SKY_R + 1, B: SKY_R + 1,
  ops: [
    ['flat', -SKY_R - 1, -SKY_R - 1, SKY_R + 1, SKY_R + 1, SKY_FLOOR, 1],
    // the ring: one closed half pipe round the whole floor, the coping a circle 60 m from the middle (the fillets round each of the 32 points onto it), the invisible wall over it
    ['sweep', ring(SKY_PIPE.n, SKY_COPE / Math.cos(Math.PI / SKY_PIPE.n)), 1, SKY_FLOOR, SKY_PIPE.H, 0, SKY_PIPE.lip, 3, 'inner', { wall: SKY_PIPE.wall, r: SKY_COPE - 0.1, mat: 6 }],
    // the omega altar's dais: four banks up to a level top
    ['sweep', [[SKY_DAIS.r, 0], [0, SKY_DAIS.r], [-SKY_DAIS.r, 0], [0, -SKY_DAIS.r]], 1, SKY_FLOOR, SKY_DAIS.H, 0, null, 0, 'outer', { profile: 'funbox', r: 1.5 }],
    ['wall', -1.6, -1.1, 1.6, 1.1, SKY_FLOOR + SKY_DAIS.H + 2],       // the altar stone itself: solid
    // the pillars (solid) and the rail between each pair
    ...SKY_PILLARS.map(([u, v]) => ['wall', u - PILLAR_W, v - PILLAR_W, u + PILLAR_W, v + PILLAR_W, SKY_FLOOR + PILLAR_H]),
    ...SKY_CUTS.map(arc => ['sweep', arc, 0, SKY_FLOOR, 0.85, 0, null, 0, 'inner', { profile: 'rail', r: 0.6 }]),
    ...pairs.map(pr => ['sweep', railAlong(pr), 0, SKY_FLOOR, 1.0, 0, null, 0, 'inner', { profile: 'rail' }]),
  ],
  // what only stands or hangs in the view
  mesh: [
    ...SKY_PILLARS.map(([u, v]) => ({ k: 'kit', id: 'pp2-pillar-fluted', u, v, y: SKY_FLOOR, kr: 0, s: 1.3 })),
    { k: 'kit', id: 'pp2-altar-stone', u: 0, v: 0, y: SKY_FLOOR + SKY_DAIS.H, kr: 0, s: 1 },
    // the four used seats hanging round the disc (the upside-down stepped pyramid under it is drawn by view/skyview.js)
    { k: 'kit', id: 'w-throne', u: 0, v: 92, kr: 2, y: -26 }, { k: 'kit', id: 'w-throne', u: 92, v: 0, kr: 3, y: -34 },
    { k: 'kit', id: 'w-throne', u: 0, v: -92, kr: 0, y: -30 }, { k: 'kit', id: 'w-throne', u: -92, v: 0, kr: 1, y: -38 }
  ]
};
