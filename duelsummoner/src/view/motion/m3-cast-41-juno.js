// ---------- Motion cast: Juno, Storm Courier (The Open Desert, Wind). DESIGN ONLY. Parts: card trail legs torso armL armR head scarf kite.
// How she moves: small, quick and light as a blown letter. She bounces on the off-beats, pops far higher than her size, and lets the kite
// carry her: every big move starts with the kite taking the wind and ends with the tall bent hat and the scarf whipping after her.
// Seen on the sheets: her back arm (armR) is tucked into the jacket and mailbag (almost nothing of it is left after the parts are deduped), so she
// talks, waves and points with her front hand, the one holding the kite string. The string is part of that arm (shoulder 3.6, 14.6, 0 to the kite
// at about -9.6, 39.4, -5), so K() moves the kite with the hand whenever the arm turns. For her raised arm: armL.rx > 0 brings the kite
// down in front of her, armL.rx < 0 lifts it straight up and back, armL.rz < 0 swings it out ahead (+x), armL.rz > 0 back over her head.
// The kite keeps its own sway, and its painted eye turns (kite.ry) to look back. Tempo 120/132/104: snap and air.
(function (G) {
'use strict';
const M = G.DSMotion, { poses, merge, osc, TAU, PI } = M;
const B = (b, L) => b / L;
const V0 = [-13.2, 24.8, -5];
const rot = (v, rx, ry, rz) => { let [x, y, z] = v, c = Math.cos(rz), s = Math.sin(rz); [x, y] = [x * c - y * s, x * s + y * c];
  c = Math.cos(ry); s = Math.sin(ry); [x, z] = [x * c + z * s, -x * s + z * c]; c = Math.cos(rx); s = Math.sin(rx); [y, z] = [y * c - z * s, y * s + z * c]; return [x, y, z]; };
// how far the kite moves when the string arm turns (three.js XYZ order, like the rig)
const kOff = (rx, ry, rz) => { const w = rot(V0, rx || 0, ry || 0, rz || 0); return [w[0] - V0[0], w[1] - V0[1], w[2] - V0[2]]; };
// keep the kite on the end of the string in a list of poses (any kite.p* the pose names is added on top)
const K = list => list.map(([t, p, e]) => { const q = Object.assign({}, p), rx = p['armL.rx'] || 0, ry = p['armL.ry'] || 0, rz = p['armL.rz'] || 0;
  if (rx || ry || rz) { const w = kOff(rx, ry, rz); q['kite.px'] = (p['kite.px'] || 0) + w[0]; q['kite.py'] = (p['kite.py'] || 0) + w[1]; q['kite.pz'] = (p['kite.pz'] || 0) + w[2]; }
  return [t, q, e]; });
const KP = (list, opt) => poses(K(list), opt);
// a held string arm (rx0, rz0) with a small tug oscillating on top (a, b: rx and rz amplitude): arm and kite tracks for loops
const KO = (rx0, rz0, a, b, cyc, ph, kite) => { kite = kite || {}; const w = kOff(rx0, 0, rz0), y = 24.8, z = -5, x = -13.2;
  return { 'armL.rx': { k: [[0, rx0]], o: [[a, cyc, ph]] }, 'armL.rz': { k: [[0, rz0]], o: [[b, cyc, ph]] },
    'kite.px': { k: [[0, w[0]]], o: [[-y * b, cyc, ph]].concat(kite.px || []) }, 'kite.py': { k: [[0, w[1]]], o: [[x * b - z * a, cyc, ph]].concat(kite.py || []) },
    'kite.pz': { k: [[0, w[2]]], o: [[y * a, cyc, ph]].concat(kite.pz || []) } }; };
const circle = (b0, b1, L, R, dir) => { const px = [[0, 0], [b0 / L, 0]], pz = [[0, 0], [b0 / L, 0]], ry = [[0, 0], [b0 / L, 0]], N = 12;
  for (let i = 1; i <= N; i++) { const u = i / N, s = u * u * (3 - 2 * u), th = TAU * s, t = (b0 + (b1 - b0) * u) / L;
    px.push([t, R * Math.sin(th), 'l']); pz.push([t, dir * R * (1 - Math.cos(th)), 'l']); ry.push([t, -dir * th, 'l']); }
  px.push([1, 0]); pz.push([1, 0]); ry.push([1, -dir * TAU]); return { 'demo.px': px, 'demo.pz': pz, 'demo.ry': ry }; };
const L20 = 20;
M.cast('juno', {
  name: 'Juno', about: 'Small, quick and light as a blown letter: off-beat bounces, pops higher than her size, talks with her kite hand; the kite takes the wind first and the bent hat and scarf whip after.',
  style: { w: .22, snap: .8, float: .9, flair: .7, bounce: .8, lean: .7, tuck: .75, arms: 'none', spin: 1, el: 'Wind', glow: 0xb8f4ff, accent: 0xa8302a },
  clips: {
    idle: S => ({ len: 4, loop: true, q: 'bar', mood: true, name: 'Bouncing on her toes, string in hand',
      tr: Object.assign({ 'lift.py': osc(.9, 1, 0), 'lift.rz': osc(.03, 2, .1), 'lift.rx': osc(.02, 1, .25),
        'rider.py': { k: [[0, .3]], o: [[.3, 4, 0, 1]] }, 'rider.crouch': { k: [[0, .15]], o: [[-.12, 4, 0, 2]] },
        'torso.rx': { k: [[0, .05]], o: [[-.03, 4, .06, 2]] }, 'torso.ry': osc(.06, 2, .2), 'head.rx': osc(-.07, 4, .12, 2), 'head.rz': osc(.06, 2, .3), 'head.ry': { k: [[0, .12]], o: [[.28, 1, 0]] },
        'kite.rz': osc(.14, 1, .2), 'kite.ry': osc(.3, 1, .5), 'kite.rx': osc(.06, 2, .1), 'scarf.rz': osc(.12, 4, .2), 'scarf.ry': osc(.16, 2, 0) },
        KO(0, 0, .06, .05, 2, 0, { py: [[1.2, 1, .25]] })),
      note: 'Up on her toes between the beats and down into her knees on them, giving the string a little tug every other beat, the mailbag swinging and the hat wobbling; overhead the kite swings and its painted eye turns to look back at you.' }),
    fidget_a: { name: 'Asks the kite which way', len: 8, q: 'bar',
      tr: KP([[0, {}], [B(.75, 8), { 'rider.crouch': .3, 'armL.rx': -.25, 'head.rx': -.3, 'head.ry': -.2 }, 'o'],
        [B(1.5, 8), { 'rider.py': .5, 'rider.crouch': .12, 'armL.rx': .95, 'armL.rz': .1, 'kite.rx': -.3, 'head.rx': -.45, 'head.ry': -.1 }, 'b'],
        [B(3, 8), { 'rider.crouch': .15, 'armL.rx': 1, 'armL.rz': .1, 'kite.rx': -.25, 'kite.ry': .5, 'head.rx': -.4, 'head.ry': -.15, 'head.rz': .16, 'fx.glow': .6 }, 's'],
        [B(3.5, 8), { 'rider.crouch': .15, 'armL.rx': 1, 'armL.rz': .1, 'kite.rx': .2, 'kite.ry': .5, 'head.rx': -.4, 'head.ry': -.15, 'head.rz': .16 }, 'o'],
        [B(4, 8), { 'rider.crouch': .15, 'armL.rx': 1, 'armL.rz': .1, 'kite.rx': -.35, 'kite.ry': .5, 'head.rx': -.4, 'head.ry': -.15, 'head.rz': .1 }, 'o'],
        [B(5, 8), { 'rider.crouch': .2, 'armL.rx': .9, 'armL.rz': .1, 'kite.ry': .3, 'head.rx': -.2, 'head.ry': .1, 'head.rz': -.14, 'upper.ry': .1 }, 's'],
        [B(5.5, 8), { 'rider.crouch': .25, 'armL.rx': .9, 'armL.rz': .1, 'kite.ry': .3, 'head.rx': .15, 'head.ry': .1, 'head.rz': -.14, 'upper.ry': .1 }, 'o'],
        [B(6, 8), { 'rider.py': 1.6, 'rider.crouch': -.12, 'armL.rx': -.35, 'kite.py': 2, 'head.rx': -.4, 'scarf.rz': .35 }, 'o'],
        [B(7.25, 8), { 'rider.crouch': .32, 'head.rx': -.05, 'scarf.rz': .1 }, 'i'], [1, {}, 'e']]),
      ev: [[B(3, 8), 'glyph'], [B(7.25, 8), 'land', 'light']],
      note: 'She reels the kite down in front of her and looks it in the eye; the painted eye turns to her and nods twice, she nods back with a squint, then flings it up into the wind again and lands a little hop.' },
    fidget_b: { name: 'The wind changes its mind', len: 8, q: 'bar',
      tr: KP([[0, {}], [B(1, 8), { 'armL.rz': -.3, 'kite.px': 4, 'kite.rz': -.5, 'upper.rz': -.12, 'head.ry': .35, 'head.rx': -.3, 'rider.crouch': .1 }, 'o'],
        [B(1.5, 8), { 'armL.rz': -.4, 'armL.rx': -.1, 'kite.px': 5, 'kite.rz': -.55, 'rider.py': 1.4, 'rider.crouch': -.18, 'upper.rz': -.18, 'head.rx': -.45, 'head.ry': .3, 'scarf.rz': .3 }, 'o'],
        [B(2.5, 8), { 'armL.rz': -.2, 'kite.px': 2, 'kite.rz': -.25, 'rider.crouch': .5, 'upper.rx': -.18, 'head.rx': -.35, 'scarf.rz': .45 }, 's'],
        [B(3.5, 8), { 'armL.rz': .4, 'kite.px': -5, 'kite.rz': .6, 'rider.crouch': .35, 'upper.rz': .14, 'upper.ry': -.3, 'head.ry': -.55, 'head.rx': -.4, 'scarf.rz': -.2, 'scarf.ry': .5 }, 'x'],
        [B(4.5, 8), { 'armL.rz': .25, 'kite.px': -3, 'kite.rz': .35, 'rider.ry': -.6, 'rider.crouch': .45, 'upper.ry': -.2, 'head.ry': -.4, 'head.rx': -.35, 'scarf.ry': .3 }, 'b'],
        [B(5.5, 8), { 'armL.rx': -.3, 'kite.py': 1.5, 'rider.crouch': .2, 'head.rx': -.55, 'head.ry': -.1 }, 's'],
        [B(6.25, 8), { 'armL.rx': -.2, 'kite.py': 1, 'rider.crouch': .15, 'upper.ry': .2, 'head.ry': .35, 'head.rz': -.12, 'scarf.rz': .55, 'scarf.ry': .45 }, 'o'],
        [B(7, 8), { 'rider.crouch': .2, 'scarf.rz': .12, 'head.ry': .15 }, 's'], [1, {}, 's']]),
      note: 'The kite lurches out ahead and pulls her up on tiptoe; she leans back and hauls. Then the wind swings round behind and drags her half about on the card, until the kite settles high and still. She tosses her head so the scarf flicks out, as if she meant it all along.' },
    taunt: { name: 'Return to sender', len: 2, q: 'beat',
      tr: KP([[0, {}], [.2, { 'rider.crouch': .3, 'armL.rx': -.45, 'armL.rz': .2, 'upper.ry': -.2, 'head.ry': -.2, 'head.rx': -.2 }, 'o'],
        [.5, { 'rider.crouch': .45, 'armL.rx': 1, 'armL.rz': -.35, 'kite.rx': .5, 'upper.ry': .3, 'head.ry': .3, 'head.rx': .15, 'scarf.rz': .35, 'fx.glow': .9 }, 'o'],
        [.72, { 'rider.crouch': .2, 'armL.rx': .85, 'armL.rz': -.3, 'kite.rx': .35, 'upper.ry': .28, 'head.ry': .3, 'head.rz': -.18 }, 's'], [1, {}, 's']]),
      ev: [[.5, 'taunt']], note: 'She winds the kite back and then, stamping on the beat, sends it diving straight at you with its eye glaring, and yanks it home with a tilt of the hat: returned to sender.' },
    signature: { name: 'Air Mail (signature: kite tow, double heelflip, 540)', len: 3, unit: 'sim', q: 'now', grp: 'Specials',
      tr: merge(KP([[0, { 'rider.crouch': .8, 'torso.rx': .3 }], [.08, { 'rider.crouch': .95, 'torso.rx': .35, 'kite.py': -3, 'armL.rx': .2, 'head.rx': -.3 }, 'i'],
        [.16, { 'rider.py': 3, 'rider.crouch': -.25, 'armL.rx': -.45, 'kite.py': 4, 'kite.rz': .2, 'head.rx': -.4, 'demo.py': 12, 'fx.trail': 1.5, 'scarf.rz': .4 }, 'o'],
        [.4, { 'rider.py': 7, 'board.py': 3, 'rider.crouch': .6, 'armL.rx': -.4, 'kite.py': 5, 'head.rx': .35, 'demo.py': 34, 'fx.glow': 1.5, 'fx.trail': 2, 'scarf.rz': .6 }, 'o'],
        [.6, { 'rider.py': 7.5, 'board.py': 3, 'rider.crouch': .35, 'armL.rx': -.35, 'kite.py': 4, 'head.rx': -.25, 'demo.py': 36, 'fx.glow': 2, 'fx.trail': 2, 'scarf.rz': .5 }, 's'],
        [.78, { 'rider.py': 3, 'rider.crouch': .3, 'armL.rx': -.1, 'kite.py': 2, 'demo.py': 14, 'fx.glow': 1 }, 's'],
        [.9, { 'rider.crouch': .85, 'torso.rx': .35, 'armL.rx': .15, 'lift.py': -1.2, 'demo.py': 0 }, 'i'], [1, {}, 'b']]),
        { 'demo.ry': [[0, 0], [.16, 0], [.82, 3 * PI, 'x'], [1, 3 * PI]], 'board.rx': [[0, 0], [.2, 0], [.78, 2 * TAU, 's'], [1, 2 * TAU]] }),
      ev: [[.16, 'pop'], [.18, 'trick', 'Air Mail'], [.4, 'element'], [.9, 'land', 'special']],
      note: 'The kite dips, catches a gust and tows her straight up by her outstretched arm, far higher than a gnome should go; tucked under it she spins a full 540 while the card double heelflips below, then lets the string run and drops onto the card as it comes round.' },
    story_entrance: { name: 'Out of the Courier, with one letter nobody claims', len: L20, q: 'bar', mouthOpen: 4,
      tr: merge(KP([[0, { 'rider.crouch': 1, 'upper.rx': .3, 'head.rx': .4, 'armL.rx': .4, 'kite.py': -4, 'fx.dim': .4 }],
        [B(4, L20), { 'rider.crouch': 1, 'upper.rx': .3, 'head.rx': .4, 'armL.rx': .4, 'kite.py': -4, 'fx.dim': .3 }, 's'],
        [B(4.75, L20), { 'rider.crouch': .8, 'upper.rx': .15, 'head.rx': -.3, 'armL.rx': -.45, 'kite.py': 4, 'kite.rz': .3, 'fx.dim': .1 }, 'o'],
        [B(5.5, L20), { 'rider.py': 1.5, 'rider.crouch': -.1, 'head.rx': -.4, 'armL.rx': -.4, 'kite.py': 3, 'scarf.rz': .5 }, 'o'],
        [B(6.5, L20), { 'rider.crouch': .3, 'head.ry': .5, 'head.rx': -.1, 'kite.ry': .5 }, 's'],
        [B(7.5, L20), { 'rider.crouch': .35, 'head.ry': -.3, 'kite.ry': -.4 }, 's'],
        [B(8.5, L20), { 'rider.crouch': .45, 'lift.rx': .3, 'upper.rz': -.08, 'armL.rz': -.2, 'head.ry': .35, 'scarf.rz': .5, 'scarf.ry': .3 }, 's'],
        [B(11, L20), { 'rider.crouch': .45, 'lift.rx': .32, 'upper.rz': -.08, 'armL.rz': -.2, 'head.ry': .3, 'scarf.rz': .5, 'scarf.ry': .3 }, 's'],
        [B(12, L20), { 'rider.crouch': .35, 'head.ry': .15 }, 'o'],
        [B(13, L20), { 'rider.crouch': .3, 'torso.ry': -.3, 'upper.ry': -.15, 'head.ry': -.5, 'head.rx': .45, 'armL.rx': .35, 'kite.rx': .3 }, 's'],
        [B(14, L20), { 'rider.crouch': .3, 'torso.ry': -.25, 'upper.ry': -.15, 'head.ry': -.45, 'head.rx': .5, 'head.rz': .1, 'armL.rx': .55, 'kite.rx': .45, 'kite.ry': -.4, 'fx.glow': 1.1 }, 's'],
        [B(15, L20), { 'rider.crouch': .4, 'upper.ry': .1, 'head.ry': .2, 'head.rx': .1, 'head.rz': .18, 'armL.rx': .3, 'kite.rx': .1, 'scarf.rz': -.1 }, 's'],
        [B(16, L20), { 'rider.crouch': .3, 'head.ry': .25, 'head.rx': -.1, 'head.rz': -.1 }, 's'],
        [B(17, L20), { 'rider.py': 1.4, 'rider.crouch': -.1, 'torso.ry': .35, 'upper.ry': -.25, 'head.rx': -.25, 'head.ry': -.3, 'armL.rx': -.3, 'kite.ry': .6 }, 'o'],
        [B(18, L20), { 'rider.crouch': .4, 'torso.ry': -.4, 'upper.ry': .35, 'head.ry': .35, 'head.rx': 0, 'armL.rz': -.3, 'scarf.rz': .45, 'fx.glow': 1.6 }, 'b'],
        [B(19, L20), { 'rider.crouch': .2, 'head.ry': .2, 'scarf.rz': .1 }, 's'], [1, {}, 's']], { zero: true }),
        circle(8, 12, L20, 14, 1)),
      ev: [[0, 'mouth_rise'], [B(4, L20), 'mouth_open'], [B(5.5, L20), 'mouth_out'], [B(14, L20), 'glyph'], [B(17, L20), 'trick', 'bag flap'], [B(18, L20), 'summon', 'Gale Ferret']],
      line: 'One letter in this bag has no one to take it. I keep carrying it anyway.',
      note: 'The Courier face opens on beat four and the kite comes out first, towing her up after it by her outstretched arm. She rides one quick circle round the mouth to read the wind, stops in front of you, and looks down at the mailbag where the one unclaimed letter is; the wax seal glows and even the kite bends its eye down to look. A small shrug, a hop, a swing of the hip that throws the bag flap open, and the Gale Ferret springs out of the post.' },
    select_pose: S => { const k = KO(-.4, 0, .05, .04, 2, 0, { py: [[1, 1, .25]] }); return { name: 'Picked: kite held high', len: 8, loop: true, q: 'bar',
      tr: Object.assign({ 'lift.py': osc(1.2, 2, 0), 'rider.py': { k: [[0, .2]], o: [[.2, 8, 0, 1]] }, 'rider.crouch': { k: [[0, .15]], o: [[-.1, 8, 0, 2]] },
        'upper.ry': { k: [[0, .35]], o: [[.06, 1, 0]] }, 'head.ry': { k: [[0, .4]], o: [[.1, 1, .2]] }, 'head.rz': { k: [[0, -.14]], o: [[.05, 2, 0]] }, 'head.rx': { k: [[0, -.12]], o: [[-.05, 8, .12, 2]] },
        'scarf.rz': osc(.15, 4, .2), 'scarf.ry': osc(.2, 2, 0), 'kite.ry': { k: [[0, -.9]], o: [[.2, 1, .5]] }, 'kite.rz': osc(.15, 2, 0) }, k),
      note: 'Three-quarter to you, chin up and hat cocked, the kite held high at arm\'s length, bouncing on her toes; the scarf streams and the kite eye swings round to look at you.' }; },
    summon_in: { name: 'Special delivery', len: 2, q: 'beat',
      tr: KP([[0, {}], [.2, { 'armL.rx': -.35, 'rider.crouch': .35, 'head.rx': -.35, 'upper.ry': -.1 }, 'o'],
        [.5, { 'armL.rx': 1.05, 'armL.rz': -.25, 'kite.rx': .6, 'kite.ry': .3, 'rider.py': .8, 'rider.crouch': .1, 'upper.ry': .25, 'head.ry': .3, 'head.rx': .1, 'scarf.rz': .4, 'fx.glow': 1.8 }, 'o'],
        [.72, { 'armL.rx': .35, 'kite.rx': .15, 'rider.crouch': .25, 'upper.ry': .15, 'head.ry': .2 }, 's'], [1, {}, 's']]),
      ev: [[.5, 'summon']], note: 'She sends the kite up and then swooping down in front of her on the beat, like a post bird dropping a parcel: the summon lands where it dives.' },
    victory: { name: 'Victory: delivered', len: 8, q: 'bar',
      tr: merge(KP([[0, {}], [B(.75, 8), { 'rider.crouch': .7, 'torso.rx': .25, 'head.rx': .2, 'armL.rx': .2 }, 'i'],
        [B(1, 8), { 'rider.py': 4, 'board.py': 2, 'rider.crouch': -.2, 'armL.rx': -.45, 'kite.py': 4, 'lift.py': 6, 'head.rx': -.4, 'scarf.rz': .5, 'fx.glow': 1.6 }, 'o'],
        [B(2, 8), { 'rider.py': 5, 'board.py': 3, 'rider.crouch': .6, 'armL.rx': -.4, 'kite.py': 5, 'lift.py': 9, 'head.rx': .2, 'scarf.rz': .5 }, 's'],
        [B(3, 8), { 'rider.py': 4, 'board.py': 2.5, 'rider.crouch': .15, 'armL.rx': -.4, 'armL.rz': -.25, 'kite.py': 4, 'lift.py': 8, 'head.rx': -.3, 'fx.glow': 1 }, 's'],
        [B(3.5, 8), { 'rider.py': 4, 'board.py': 2.5, 'rider.crouch': .15, 'armL.rx': -.4, 'armL.rz': .25, 'kite.py': 4, 'lift.py': 8, 'head.rx': -.3, 'head.rz': .1 }, 'o'],
        [B(4, 8), { 'rider.py': 3.5, 'board.py': 2, 'rider.crouch': .15, 'armL.rx': -.4, 'armL.rz': -.25, 'kite.py': 3, 'lift.py': 7, 'head.rx': -.25, 'head.rz': -.1 }, 'o'],
        [B(4.75, 8), { 'rider.crouch': .65, 'torso.rx': .2, 'armL.rx': .1, 'lift.py': 0 }, 'i'],
        [B(5.25, 8), { 'rider.py': 1.2, 'rider.crouch': -.05 }, 'o'], [B(5.75, 8), { 'rider.crouch': .3 }, 'i'],
        [B(6.5, 8), { 'rider.crouch': .05, 'armL.rx': -.4, 'kite.py': 1, 'head.rx': -.15, 'head.rz': -.18, 'upper.ry': .3, 'head.ry': .35, 'fx.glow': .8 }, 'b'],
        [B(7.25, 8), { 'rider.crouch': .1, 'armL.rx': -.38, 'kite.py': 1, 'head.rz': -.15, 'upper.ry': .28, 'head.ry': .3 }, 's'], [1, {}, 's']]),
        { 'demo.ry': [[0, 0], [B(1, 8), 0], [B(3.5, 8), TAU, 'x'], [1, TAU]] }),
      ev: [[B(1, 8), 'victory'], [B(4.75, 8), 'land', 'light'], [B(6.5, 8), 'glyph']],
      note: 'The kite yanks her high into the air by her raised arm; she tucks, turns one full circle under it and waves the kite side to side from the top, drops back onto the card with two little bounces, and holds the kite up high with her hat cocked at you: delivered.' },
    defeat: { name: 'Defeat: the string goes slack', len: 8, q: 'bar',
      tr: KP([[0, {}], [.1, { 'upper.rx': -.25, 'head.rx': -.4, 'head.rz': .25, 'board.rx': .25, 'lift.px': -2, 'kite.rz': .4, 'fx.dim': .3 }, 'o'],
        [.3, { 'rider.crouch': 1, 'upper.rx': .08, 'head.rx': .25, 'armL.rx': .45, 'armL.rz': .15, 'kite.rz': .6, 'kite.rx': .3, 'board.rx': -.08, 'lift.py': -4, 'fx.dim': .55, 'fx.trail': -1 }, 's'],
        [.55, { 'rider.crouch': 1, 'upper.rx': .1, 'head.rx': .3, 'head.rz': .1, 'armL.rx': .75, 'armL.rz': .2, 'kite.rz': .9, 'kite.rx': .5, 'lift.py': -6, 'fx.dim': .68, 'fx.trail': -1 }, 's'],
        [.8, { 'rider.crouch': 1, 'upper.rx': .12, 'head.rx': .32, 'head.rz': .12, 'armL.rx': .9, 'armL.rz': .2, 'kite.rz': 1, 'kite.rx': .6, 'lift.py': -7, 'lift.rz': -.08, 'fx.dim': .78, 'fx.trail': -1 }, 's'],
        [1, { 'rider.crouch': 1, 'upper.rx': .12, 'head.rx': .32, 'head.rz': .12, 'armL.rx': .9, 'armL.rz': .2, 'kite.rz': 1, 'kite.rx': .6, 'lift.py': -7.5, 'fx.dim': .8, 'fx.trail': -1 }, 's']], { zero: false }),
      ev: [[.05, 'ko'], [.1, 'defeat']], note: 'Knocked down to her knees on the sinking card, hat drooping over her face. Her string arm sinks and the kite comes down with it, tipping over until its eye looks at the ground. She stays on the card.' },
    meet_talk: S => ({ name: 'Talking at the ring', len: 4, loop: true, q: 'bar',
      tr: Object.assign({ 'lift.py': osc(.7, 1, 0), 'rider.py': { k: [[0, .15]], o: [[.15, 4, 0, 1]] }, 'rider.crouch': { k: [[0, .15]], o: [[-.08, 4, 0, 2]] },
        'upper.ry': { k: [[0, .15]], o: [[.06, 1, .2]] }, 'head.rx': osc(.08, 4, .1), 'head.ry': { k: [[0, .2]], o: [[.12, 1, 0]] }, 'head.rz': osc(.06, 2, .5),
        'torso.ry': osc(.05, 2, .3), 'scarf.rz': osc(.12, 4, .2), 'kite.ry': { k: [[0, -.7]], o: [[.25, 1, 0]] }, 'kite.rz': osc(.1, 1, .3) }, KO(.15, -.1, .18, .12, 2, .1)),
      note: 'Talks fast and with her kite hand: every point made with a little jab of the string, so the kite bobs along with her words; the hat nods on each beat and the kite eye keeps watching you.' }),
    hit_heavy: { name: 'Hit, heavy (blown like a leaf)', len: 1.5, q: 'now', add: true,
      tr: KP([[0, {}], [.1, { 'upper.rx': -.22, 'head.rx': -.3, 'head.rz': .22, 'rider.py': 2, 'rider.crouch': .3, 'armL.rz': -.25, 'board.rx': .4, 'board.ry': .5, 'lift.px': -4, 'lift.rz': .2, 'scarf.rz': .6, 'fx.dim': .5 }, 'o'],
        [.35, { 'rider.ry': -.6, 'rider.py': .5, 'rider.crouch': .7, 'upper.rx': .15, 'head.rz': -.15, 'board.ry': -.3, 'board.rx': -.15, 'armL.rz': .1, 'fx.dim': .25 }, 's'],
        [.6, { 'rider.ry': .15, 'rider.crouch': .35, 'board.rx': .08, 'head.rz': .05 }, 's'], [1, {}, 'e']]),
      ev: [[.05, 'hit', 'heavy']], note: 'The blow lifts her right off her feet for a moment, hat whipping; the card spins her half round, she lands crouched and bounces back up, the kite tugging her upright.' },
    // ---------- shared moves she does her own way
    ollie: S => ({ len: 1.5, unit: 'sim', q: 'now', name: 'Ollie (knees to her chin)',
      tr: KP([[0, { 'rider.crouch': .7, 'torso.rx': .3 }], [.12, { 'rider.crouch': -.25, 'rider.py': 2, 'board.rz': .55, 'armL.rx': -.2, 'head.sy': .08, 'demo.py': 5 }, 'o'],
        [.32, { 'rider.py': 5, 'rider.crouch': .75, 'board.rz': -.06, 'board.py': 3, 'armL.rx': -.25, 'head.rx': .2, 'scarf.rz': .45, 'demo.py': 20 }, 'o'],
        [.6, { 'rider.py': 3.5, 'rider.crouch': .4, 'board.py': 2, 'armL.rx': -.15, 'scarf.rz': .35, 'demo.py': 21 }, 's'],
        [.88, { 'rider.crouch': .55, 'torso.rx': .25, 'head.sy': -.06, 'armL.rx': .1, 'demo.py': 2 }, 'i'], [1, {}, 'b']]),
      ev: [[.12, 'pop'], [.88, 'land']], note: 'A pop far bigger than she is: knees right up to her chin, the kite hand thrown up, the hat stretching as she leaves and squashing as she lands.' }),
    kickflip: (S, base) => Object.assign({}, base, { name: 'Kickflip (with a body varial)',
      tr: merge(base.tr, { 'rider.ry': [[0, 0], [.14, 0], [.8, TAU * S.spin, 'x'], [1, TAU * S.spin]], 'scarf.ry': [[0, 0], [.3, .5], [.7, -.3], [1, 0]] }),
      note: 'The card flips once under her while she spins a whole turn of her own above it, the scarf wrapping round, and both land together.' }),
    pop_shuvit: S => ({ len: 1.5, unit: 'sim', q: 'now', wrap: true, name: 'Pop Shuvit (on the spot)',
      tr: merge(KP([[0, { 'rider.crouch': .5 }], [.12, { 'rider.py': 1.8, 'rider.crouch': -.1, 'armL.rx': -.2, 'demo.py': 5 }, 'o'],
        [.45, { 'rider.py': 4.5, 'rider.crouch': .4, 'board.py': .8, 'head.rx': .45, 'head.ry': -.25, 'scarf.ry': .6, 'demo.py': 14 }, 'o'],
        [.85, { 'rider.crouch': .5, 'head.rx': .1, 'demo.py': 1 }, 'i'], [1, {}, 'b']]), { 'board.ry': [[0, 0], [.1, 0], [.75, PI, 'x'], [1, PI]] }),
      ev: [[.12, 'pop'], [.13, 'trick', 'Pop Shuvit'], [.85, 'land']], note: 'A hop and a half-turn shuvit on the spot; in the air she ducks her head to check the address on the bag, scarf whirling.' }),
    air: S => ({ len: 2, loop: true, q: 'now', name: 'In the air (towed by the kite)',
      tr: Object.assign({ 'rider.py': { k: [[0, 2]], o: [[.6, 1, .25]] }, 'rider.crouch': { k: [[0, .45]], o: [[.12, 2, 0]] }, 'board.py': { k: [[0, 1.2]] }, 'board.rz': osc(.06, 1, .1),
        'head.rx': { k: [[0, -.3]], o: [[.06, 1, 0]] }, 'head.ry': osc(.15, 1, .3), 'kite.rz': osc(.2, 1, .2), 'scarf.rz': { k: [[0, .4]], o: [[.15, 2, 0]] },
        'lift.py': osc(.6, 1, 0), 'demo.py': { k: [[0, 22]], o: [[2.5, 1, 0]] } }, KO(-.4, 0, .05, .06, 1, 0, { py: [[1, 1, 0]] })),
      note: 'Hanging off the kite string at arm\'s length: knees up, looking up at the kite as it tows her, swinging a little under it.' }),
    land: S => ({ len: 1, unit: 'beat', q: 'now', name: 'Land (tiptoe double bounce)',
      tr: KP([[0, { 'demo.py': 3 }], [.12, { 'rider.crouch': .5, 'torso.rx': .2, 'head.sy': -.07, 'armL.rx': .15, 'lift.py': -.8, 'demo.py': 0 }, 'i'],
        [.35, { 'rider.py': .9, 'rider.crouch': -.05, 'head.sy': .04, 'armL.rx': -.1, 'scarf.rz': .3 }, 'o'],
        [.55, { 'rider.crouch': .25, 'head.sy': -.03 }, 'i'], [1, {}, 'e']]),
      ev: [[.12, 'land', 'light'], [.55, 'land', 'light']], note: 'Tiptoe: she touches down, bounces once more, and settles, the hat squashing and springing back.' }),
    boost: S => ({ len: 1, q: 'now', unit: 'beat', name: 'Boost (kite tow)',
      tr: KP([[0, {}], [.18, { 'rider.crouch': .55, 'upper.rx': -.2, 'armL.rz': -.35, 'kite.px': 3, 'head.rx': -.2, 'board.rz': -.1, 'fx.trail': 1 }, 'o'],
        [.45, { 'rider.crouch': .4, 'upper.rx': -.25, 'armL.rz': -.4, 'kite.px': 5, 'board.rz': .08, 'scarf.rz': .55, 'demo.px': 6, 'fx.trail': 2, 'fx.glow': 1 }, 'o'],
        [1, { 'demo.px': 10, 'fx.trail': .8 }, 's']]),
      ev: [[.18, 'pop', 'boost']], note: 'The kite surges out ahead on a gust and tows her; she leans back on the string, the scarf snapping straight out.' }),
    stun: S => ({ len: 4, loop: true, q: 'now', name: 'Stunned (tangled in her own kite)',
      tr: Object.assign({ 'board.rx': osc(.3, 4, 0), 'board.ry': { k: [[0, 0], [1, TAU]] }, 'lift.py': { k: [[0, -.8]], o: [[.7, 4, 0, 1]] }, 'rider.crouch': { k: [[0, .6]], o: [[.1, 4, 0]] },
        'upper.rx': osc(-.15, 4, .1), 'head.ry': osc(.35, 2, 0), 'head.rz': osc(.2, 4, .3), 'kite.rz': osc(.6, 2, 0), 'scarf.ry': osc(.5, 2, .25), 'fx.dim': .3, 'fx.trail': -.4 }, KO(0, 0, .1, .3, 2, 0)),
      note: 'Tangled in her own kite: the card turns slowly round under her while the kite swings her arm side to side and the hat flops. She never falls.' })
  }
});
})(typeof window !== 'undefined' ? window : globalThis);
