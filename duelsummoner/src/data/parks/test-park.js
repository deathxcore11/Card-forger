// The test park (owner, 1 Dec 2026): one park for the feel of the ride and nothing else, opened by ?test=test-park. No enemies, no summons, no clock. Nothing in it is new art: it is the desert's own
// stone, paving, pools, stairs, rails, ledges, walls and palms (the ops of gen/world/places.js), arranged as a designed skate park on flat sand.
// Every size comes from the card's own speeds (src/data/feel.js: cruise 14 m/s, pushing 18, crouched 26; gravity 28):
//   a transition is ridden for 0.6 s or more at cruise, so its run is 8.3 m or more: one arc of 9.4 m radius to a 62 degree lip 5 m up (the spine and the bowl's shallow end: 3.6 m, 6 m of run)
//   between two pieces there is 1.5 to 3 s of flat at cruise to land and line up: 20 to 40 m
//   a rail or a ledge is a second or more of grind at cruise: 16 m or more (the long ledge 50 m, the curved rail 35 m)
//   a bowl is carved, not crossed: 40 m and more from lip to lip, its floor flat for 20 m between the walls
// Three lanes run south to north from the start deck and every one comes back to it: the middle (roll-in, pyramid with its rail, the bowl), the west (the half pipe, the spine),
// the east (terrace, stairs and down rail, manual pad, long ledge, flat rail, bank to ledge, the wall, the curved rail home). u is east, v is north; the way in is the south side.
const LIP_C = 0.4694716, LIP_S = 0.8829476, run = H => H * LIP_S / (1 - LIP_C), r2 = v => Math.round(v * 100) / 100;
const H = 5, W5 = r2(run(H)), HS = 3.6, WS = r2(run(HS));       // the big transition (8.32 m of run) and the spine's (5.99 m)
const ops = [], mesh = [];
const op = (...a) => ops.push(a);
const cope = (u0, v0, u1, v1, y) => { op('rail', [u0, y, v0], [u1, y, v1], 'coping'); mesh.push({ k: 'edge', a: [u0, y, v0], b: [u1, y, v1] }); };       // a lip's coping: a grind line with its gold edge
const bar = (a, b, f0, f1) => { op('rail', a, b, 'rail'); mesh.push({ k: 'hand', a, b, foot: [f0, f1] }); };       // a standing rail between two points, its feet on the ground under each end
const wall = (u0, v0, u1, v1, y1, face) => { op('wall', u0, v0, u1, v1, y1); mesh.push({ k: 'wall', u0, v0, u1, v1, y0: 0, y1, face, arches: 1 }); };
const A = 124, B = 104;
op('flat', -A, -B, A, B, 0, 8);       // the sand the park stands on
// ---- the start: a deck 5 m up, a roll-in north, a bank home on each side (one mound: its skirts meet in hips)
op('mound', -18, -B, 18, -82, 0, H, [26, 26, 0, 24]);
// ---- the middle lane: the pyramid (a funbox: level top, four rounded banks) with a rail up, over and down it, then the bowl
op('mound', -9, -36, 9, -22, 0, 2.4, [12, 12, 12, 12]);
bar([5, 0.9, -48], [5, 3.3, -36], 0, 2.4); bar([5, 3.3, -36], [5, 3.3, -22], 2.4, 2.4); bar([5, 3.3, -22], [5, 0.9, -10], 2.4, 0);
op('flat', -44, 8, 60, 88, 0, 1);       // the bowl's deck
op('pool', [[-14, 58, 22], [10, 50, 19]], 0, 3.6, 5.6, [22, 46], [-18, 60], 4);       // the bowl: a kidney 55 m long, 3.6 m at its shallow east end, 5.6 m at its deep west end
op('pool', [[36, 30, 18]], 0, 3.6, 3.6, [36, 30], [36.1, 30]);       // the round shallow bowl, crossing the kidney at a hip
// ---- the west lane: the half pipe (two facing 5 m quarters, 38 m of flat for a manual), a deck, then quarter, spine, quarter
op('flat', -116, -56, -68, 96, 0, 1);
op('quarter', -116, 96 - 8 - W5, -68, 96 - 8, 1, 1, 0, H); op('flat', -116, 96 - 8, -68, 96, H, 2); cope(-115.6, 96 - 8, -68.4, 96 - 8, H + 0.05);
op('quarter', -116, 40, -68, 40 + W5, 1, -1, 0, H); op('flat', -116, 30, -68, 40, H, 2); cope(-115.6, 40, -68.4, 40, H + 0.05);
op('quarter', -116, 30 - W5, -68, 30, 1, 1, 0, H); cope(-115.6, 30, -68.4, 30, H + 0.05);
op('quarter', -110, -12 - WS, -74, -12, 1, 1, 0, HS); op('quarter', -110, -12, -74, -12 + WS, 1, -1, 0, HS); cope(-109.6, -12, -74.4, -12, HS + 0.05);       // the spine: two transitions back to back, 36 m wide, room to pass at both ends
op('quarter', -116, -48, -68, -48 + W5, 1, -1, 0, H); op('flat', -116, -56, -68, -48, H, 2); cope(-115.6, -48, -68.4, -48, H + 0.05);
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
  gates: [{ side: '-v', u: 0, v: -B, w: 16 }, { side: '+v', u: 0, v: B, w: 16 }, { side: '-u', u: -A, v: 0, w: 16 }, { side: '+u', u: A, v: 0, w: 16 }],
  lines: [{ name: 'The Middle', text: 'Roll in, over the pyramid or along its rail, drop into the bowl, carve it over the hip, air out' }, { name: 'The Loop', text: 'Up the terrace, down the stairs or their rail, manual the pad, the long ledge, the flat rail, round the curved rail and up the bank home' }],
  sizes: { H, run: W5, spineH: HS, spineRun: WS }
};
