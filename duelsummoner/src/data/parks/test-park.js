// The test park (owner, 1 Dec 2026): one park for the feel of the ride and nothing else, opened by ?test=test-park. No enemies, no summons, no clock. Nothing in it is new art: it is the desert's own
// stone, paving, pools, stairs, rails, ledges, walls and palms (the ops of gen/world/places.js), arranged as a designed skate park on flat sand.
// Every size comes from the card's own speeds (src/data/feel.js: cruise 14 m/s, pushing 18, crouched 26; gravity 28). A speed v climbs v2 / 2g: 3.5 m at cruise, 5.8 m pushing, 12 m crouched.
//   the mini ramp and its spine are 2.65 m high (cruise carries over the coping), the half pipe 5.15 m (a push does), the vert ramp 6.85 m (dropped into from its deck, or pumped)
//   a transition is one arc of constant radius from a flat bottom to its coping, ridden for 0.4 s or more at cruise (5.6 m of run or more); the flat bottom is 2 radii long
//   off a lip the card leaves at 9 m/s at cruise and 13 m/s at speed: 1.45 to 3 m over the coping, 0.65 to 0.95 s in the air
//   between two pieces there is 1.5 to 3 s of flat at cruise to land and line up: 20 to 40 m
//   a rail or a ledge is a second or more of grind at cruise: 16 m or more (the long ledge 52 m, the curved rail 35 m)
//   a bowl is carved, not crossed: 36 to 65 m from lip to lip, its floor flat for 24 m and more between the walls, its walls one arc to 72 degrees
// Three lanes run south to north from the start deck and every one comes back to it: the middle (roll-in, pyramid with its rail, the bowl), the west (the mini ramp with its spine, the half pipe, the vert ramp),
// the east (terrace, stairs and down rail, manual pad, long ledge, flat rail, bank to ledge, the wall, the curved rail home). u is east, v is north; the way in is the south side.
const r2 = v => Math.round(v * 100) / 100, D2R = Math.PI / 180;
// a transition: radius R, the angle of its wall at the coping. Its height is R (1 - cos), its run R sin.
const TR = (R, deg) => ({ R, lip: [Math.cos(deg * D2R), Math.sin(deg * D2R)], H: r2(R * (1 - Math.cos(deg * D2R))), w: r2(R * Math.sin(deg * D2R)), deg });
export const RIDER = 2.4;       // the rider from the soles to the top of the hat, in metres (measured on the ride model in the page)
// a ramp by proportion: so many riders high, its arc to an angle, so much straight vertical wall over the arc (ext), its flat a multiple of its height
const PR = (riders, deg, ext, flatK) => { const H = r2(riders * RIDER), R = r2((H - ext) / (1 - Math.cos(deg * D2R))); return { R, lip: deg === 90 ? [0, 1] : [Math.cos(deg * D2R), Math.sin(deg * D2R)], H, w: deg === 90 ? R : r2(R * Math.sin(deg * D2R)), deg, ext, arc: 1, flat: r2(flatK * H), riders }; };
const MINI = PR(1.5, 70, 0, 1.4), HALF = PR(2.5, 88, 0, 1.1), VERT = PR(3.125, 90, 0.6, 1), BIG = Object.assign(TR(6.5, 78), { arc: 1, ext: 0 }), BOWL = [Math.cos(85 * D2R), Math.sin(85 * D2R)];       // the bowl's walls are the half pipe's: one arc to 85 degrees, 1.75 to 2.3 riders deep, ridden along the arc
const ops = [], mesh = [];
const op = (...a) => ops.push(a);
const cope = (u0, v0, u1, v1, y) => { op('rail', [u0, y, v0], [u1, y, v1], 'coping'); mesh.push({ k: 'edge', a: [u0, y, v0], b: [u1, y, v1] }); };       // a lip's coping: a grind line with its gold edge
const bar = (a, b, f0, f1) => { op('rail', a, b, 'rail'); mesh.push({ k: 'hand', a, b, foot: [f0, f1] }); };       // a standing rail between two points, its feet on the ground under each end
const wall = (u0, v0, u1, v1, y1, face) => { op('wall', u0, v0, u1, v1, y1); mesh.push({ k: 'wall', u0, v0, u1, v1, y0: 0, y1, face, arches: 1 }); };
const A = 124, B = 104;
op('flat', -A, -B, A, B, 0, 8);       // the sand the park stands on
// ---- the start: a deck 5 m up, a roll-in north, a bank home on each side (one mound: its skirts meet in hips)
op('mound', -18, -92, 18, -78, 0, 5, [26, 26, 12, 24]);
// ---- the middle lane: the pyramid (a funbox: level top, four rounded banks) with a rail up, over and down it, then the bowl
op('mound', -9, -30, 9, -16, 0, 2.4, [12, 12, 12, 12]);
bar([5, 0.9, -42], [5, 3.3, -30], 0, 2.4); bar([5, 3.3, -30], [5, 3.3, -16], 2.4, 2.4); bar([5, 3.3, -16], [5, 0.9, -4], 2.4, 0);
op('flat', -44, 8, 60, 88, 0, 1);       // the bowl's deck
op('pool', [[-14, 58, 22], [10, 50, 19]], 0, 4.2, 5.6, [22, 46], [-18, 60], 4, BOWL, 1);       // the bowl: a kidney 65 m long, 4.2 m at its shallow east end, 5.6 m at its deep west end
op('pool', [[36, 30, 18]], 0, 4.2, 4.2, [36, 30], [36.1, 30], 3.5, BOWL, 1);       // the round shallow bowl, crossing the kidney at a hip
// ---- the west lane: four ramps in a row, each a flat bottom, one arc of constant radius each side, a round coping proud of the lip, a level deck behind it and open ends. Their proportions are those of
// built ramps, sized in rider heights (RIDER, 2.4 m from the soles to the top of the hat) and not in metres off a plan. South to north:
//   the mini ramp with a spine in its middle: 1.5 riders high (3.6 m), its arc to 70 degrees (radius 5.47 m), its flat 1.4 heights (5.04 m)
//   the half pipe: 2.5 riders high (6 m), its arc to 88 degrees (radius 6.22 m), its flat 1.1 heights (6.6 m)
//   the vert ramp: 3.1 riders high (7.5 m): an arc of 6.9 m to 90 degrees and 0.6 m of straight vertical wall over it, its flat 1 height (7.5 m)
//   the big half pipe (the long one kept to ride against the others: radius 6.5 m to 78 degrees, 5.15 m high, 13 m of flat)
// The three new ones are ridden along their arcs (arc: 1): the card keeps its speed over the curve, so a wall is climbed in the time its arc takes (0.48, 0.68 and 0.77 s at cruise) and the lip lets it go straight up.
op('flat', -116, -70, -68, 101, 0, 6);       // (the lane is tiled like the bowl: pale flat bottoms and transitions with the teal band under each coping, so a ramp reads against the sand)
const W0 = -107, W1 = -77, DECK = 4;       // the new ramps are 30 m wide: wider than they are long between the copings, as a built half pipe is
const quarter = (T, u0, v0, u1, v1, dir) => op('quarter', u0, v0, u1, v1, 1, dir, 0, 0, T.arc ? { R: T.R, lip: T.lip, mat: 6, edge: 0.75, arc: 1, ext: T.ext } : { R: T.R, lip: T.lip, mat: 6, edge: 0.75 });
const lipBar = (T, u0, u1, v) => { if (!T.arc) return cope(u0 + 0.4, v, u1 - 0.4, v, T.H + 0.08); op('rail', [u0 + 0.3, T.H + 0.16, v], [u1 - 0.3, T.H + 0.16, v], 'coping'); mesh.push({ k: 'cope', a: [u0, T.H + 0.03, v], b: [u1, T.H + 0.03, v] }); };       // a new ramp's coping: a round bar standing 13 cm over the deck and as far out over the wall
const ramp = (T, vTop, flat, deck, u0, u1) => {       // two facing quarters from vTop southward: deck, transition, flat, transition, deck. Returns the v of its south end
  const a = vTop - deck, b = a - T.w, c = b - flat, d = c - T.w;
  op('flat', u0, a, u1, vTop, T.H, 2); quarter(T, u0, b, u1, a, 1); lipBar(T, u0, u1, a);
  quarter(T, u0, d, u1, c, -1); op('flat', u0, d - deck, u1, d, T.H, 2); lipBar(T, u0, u1, d); return r2(d - deck); };
// the decks are joined: a rounded bank 6 m long steps each deck to the next ramp's, so an air out of one rolls across and drops into the next (no slot between two back walls)
const bigEnd = ramp(BIG, 101, 13, 6, -116, -68); op('bank', W0, bigEnd - 6, W1, bigEnd, 1, 1, VERT.H, BIG.H, { ease: 1, mat: 4 });
const vertEnd = ramp(VERT, r2(bigEnd - 6), VERT.flat, DECK, W0, W1); op('bank', W0, vertEnd - 6, W1, vertEnd, 1, 1, HALF.H, VERT.H, { ease: 1, mat: 4 });
const halfEnd = ramp(HALF, r2(vertEnd - 6), HALF.flat, DECK, W0, W1); op('bank', W0, halfEnd - 6, W1, halfEnd, 1, 1, MINI.H, HALF.H, { ease: 1, mat: 4 });
{ const top = r2(halfEnd - 6), T = MINI, deck = DECK, a = top - deck, b = a - T.w, sp = r2(b - T.flat - T.w), c = sp - T.w - T.flat, d = c - T.w, S0 = W0 + 5, S1 = W1 - 5;       // the mini ramp: quarter, flat, the spine (two transitions back to back, one coping), flat, quarter
  op('flat', W0, a, W1, top, T.H, 2); quarter(T, W0, b, W1, a, 1); lipBar(T, W0, W1, a);
  quarter(T, S0, sp, S1, sp + T.w, -1); quarter(T, S0, sp - T.w, S1, sp, 1); lipBar(T, S0, S1, sp);
  quarter(T, W0, d, W1, c, -1); op('flat', W0, d - deck, W1, d, T.H, 2); lipBar(T, W0, W1, d);
  op('bank', W0, d - deck - 7, W1, d - deck, 1, 1, 0, T.H, { ease: 1, mat: 4 }); }       // a bank up the back of the mini ramp's south deck: from the start side the lane is rolled into over its deck, not met as a wall
// ---- the east lane, ridden north to south: the terrace (a bank up its west side), the stairs with their down rail, the manual pad, the long ledge, the flat rail, the bank to ledge, the curved rail home
op('mound', 74, 58, 114, 96, 0, 3.6, [18, 0, 18, 0], { ease: 2 });       // (banked on its west and south sides: no sheer face toward the bowl)
op('stairSet', 1, 1, 40, 58, 78, 92, 0, 3.6, 12, [85], true);       // 12 steps, 3.6 m down over 18 m: a gap to clear at speed, a 18 m rail to grind
op('flat', 81, 2, 89, 24, 0.36, 2); for (const u of [81.15, 88.85]) { op('rail', [u, 0.36, 2.2], [u, 0.36, 23.8], 'ledge'); mesh.push({ k: 'edge', a: [u, 0.36, 2.2], b: [u, 0.36, 23.8] }); }       // the manual pad: 8 by 22 m, one low step up
op('ledgeLine', 97, -46, 98.2, 6, 0.9, 5);       // the long ledge, 52 m
op('railLine', 77, -18, 77, -46, 0.9, 0);       // the flat rail, 28 m
op('bank', 60, -46, 68, -14, 0, -1, 0, 1.8, { ease: 2, mat: 4 }); op('bank', 50.6, -46, 58.6, -14, 0, 1, 0, 1.8, { ease: 2, mat: 4 }); op('ledgeLine', 58.6, -46, 60, -14, 2.4, 5);       // the bank to ledge: a bank up each side to the ledge along the top (no sheer back to run into from the start)
op('bank', 104, -54, 113, 50, 0, 1, 0, 2.6, { ease: 2, taper: 8, mat: 8 }); wall(113, -56, 115, 52, 12, -1);       // the wall, 108 m long and 12 m high (too tall to air over: it is ridden and planted on), sand banked against its foot: carve up the bank and ride the wall, or plant on it
op('railArc', 62, -62, 22, 0.9, 0, -Math.PI / 2, 12, 0);       // the curved rail: a quarter circle of 22 m radius that turns the east lane west toward the start
// ---- dressing that is also skated: palms in round planters (their rims grind) clear of every line
for (const [u, v, s] of [[-34, -52, 1.2], [34, -52, 1.1], [-22, 97, 1.2], [22, 97, 1.1]]) op('planter', u, v, 3.2, 0, s);
for (const u of [-34, 34]) { op('kit', 'w-king-statue', u, 97, 0, 0); mesh.push({ k: 'kit', id: 'w-king-statue', u, v: 97, kr: 0, y: 0 }); }       // two kings of the desert's own kit stand watch at the north side, off every line
export default {
  id: 'test-park', name: 'The Test Park', map: 'test', A, B, ops, mesh,
  gates: [{ side: '-v', u: 0, v: -92, w: 16 },       /* (the drop point: on the start deck) */ { side: '+v', u: 0, v: B, w: 16 }, { side: '-u', u: -A, v: 0, w: 16 }, { side: '+u', u: A, v: 0, w: 16 }],
  lines: [{ name: 'The Middle', text: 'Roll in, over the pyramid or along its rail, drop into the bowl, carve it over the hip, air out' }, { name: 'The Loop', text: 'Up the terrace, down the stairs or their rail, manual the pad, the long ledge, the flat rail, round the curved rail and up the bank home' }],
  sizes: { VERT, HALF, MINI, BIG, RIDER }
};
