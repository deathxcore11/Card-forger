// ---------- Motion cast: Tether, the Kite Dragon (Frostbound Archive secret duelist, Wind). DESIGN ONLY. Parts: card trail legs torso armL armR head wingL wingR tail.
// How it moves: a festival kite the wind took, silk and paper on cane, and it never settles. It weighs nothing: every hold is a hover that
// drifts in a slow figure eight (lift.rz on one cycle, lift.rx on two), every landing barely touches and floats up again. Moves start in
// the sails and end in the tail of paper discs, which writes the wind behind it. The painted mask has eyes on springs: whenever the head stops
// it wobbles and settles (ease 'e'). It loves loops: the whole card goes round (demo.rz) the way a kite loops on a gust. The snapped string hangs
// from its chest; it keeps touching it. Wings: W(lift, open) sets both sails at once (lift > 0 raises the tips, < 0 is the downstroke; open > 0
// turns the sails flat to the front, < 0 folds them back). Tail: tail.ry swings it round toward the front, tail.rz < 0 lifts the tip.
// Tempo 120/132/104: light, snappy loops, long hang.
(function (G) {
'use strict';
const M = G.DSMotion, { poses, merge, osc, TAU, PI } = M;
const B = (b, L) => b / L;
const W = (lift, open) => ({ 'wingL.rz': lift, 'wingR.rz': -lift, 'wingL.ry': -open, 'wingR.ry': open });
const keys0 = list => [[0, 0]].concat(list).concat([[1, 0]]);
// a loop the loop: from beat b0 to b1 the whole card goes once round a circle of radius R standing on the ground (demo.rz turns with it)
const loopPath = (b0, b1, L, R) => { const px = [[0, 0], [b0 / L, 0]], py = [[0, 0], [b0 / L, 0]], rz = [[0, 0], [b0 / L, 0]], N = 16;
  for (let i = 1; i <= N; i++) { const u = i / N, s = u * u * (3 - 2 * u), th = TAU * s, t = (b0 + (b1 - b0) * u) / L;
    px.push([t, R * Math.sin(th), 'l']); py.push([t, R * (1 - Math.cos(th)), 'l']); rz.push([t, th, 'l']); }
  px.push([1, 0]); py.push([1, 0]); rz.push([1, TAU]); return { 'demo.px': px, 'demo.py': py, 'demo.rz': rz }; };
// a banked circle on the flat (demo.ry turns with it)
const circlePath = (b0, b1, L, R, dir) => { const px = [[0, 0], [b0 / L, 0]], pz = [[0, 0], [b0 / L, 0]], ry = [[0, 0], [b0 / L, 0]], N = 12;
  for (let i = 1; i <= N; i++) { const u = i / N, s = u * u * (3 - 2 * u), th = TAU * s, t = (b0 + (b1 - b0) * u) / L;
    px.push([t, R * Math.sin(th), 'l']); pz.push([t, dir * R * (1 - Math.cos(th)), 'l']); ry.push([t, -dir * th, 'l']); }
  px.push([1, 0]); pz.push([1, 0]); ry.push([1, -dir * TAU]); return { 'demo.px': px, 'demo.pz': pz, 'demo.ry': ry }; };
// both paths in one entrance: the loop first, then the circle (each starts and ends at the mouth)
const joinPaths = (a, b) => { const o = {}; for (const c of new Set(Object.keys(a).concat(Object.keys(b)))) {
  const A = a[c] || [[0, 0], [1, 0]], Bk = b[c]; if (!Bk) { o[c] = A; continue; } if (!a[c]) { o[c] = Bk; continue; }
  const end = A[A.length - 2][0], last = A[A.length - 1][1]; o[c] = A.filter(k => k[0] <= end).concat(Bk.filter(k => k[0] > end).map(k => [k[0], k[1] + last, k[2]])); }
  return o; };
const wingsLive = (lift, open, beatAmp, slowAmp, cyc) => ({ 'wingL.rz': { k: [[0, lift]], o: [[beatAmp, cyc, 0, 2], [slowAmp, 1, .2]] }, 'wingR.rz': { k: [[0, -lift]], o: [[-beatAmp, cyc, 0, 2], [-slowAmp, 1, .2]] },
  'wingL.ry': -open, 'wingR.ry': open });
const L24 = 24, S_SPIN = 1;   // the way it likes to turn
M.cast('tether', {
  name: 'Tether', about: 'Weighs nothing and never settles: hovers in a slow figure eight, loops on every gust, lands without landing. Sails lead, the disc tail follows, the mask eyes boing on springs.',
  style: { w: .15, snap: .35, float: 1, flair: .9, bounce: .45, lean: .9, tuck: .4, arms: 'wide', spin: 1, el: 'Wind', glow: 0xffc46a, accent: 0xb8402a },
  clips: {
    idle: { len: 4, loop: true, q: 'bar', mood: true, name: 'Hovering, never settling',
      tr: Object.assign({ 'lift.py': { k: [[0, 2]], o: [[1.2, 1, 0]] }, 'lift.rz': osc(.06, 1, 0), 'lift.rx': osc(.04, 2, .25),
        'rider.crouch': { k: [[0, .1]], o: [[-.08, 4, 0, 2]] }, 'upper.rz': osc(.04, 1, .15),
        'head.rz': osc(.08, 1, .3), 'head.rx': osc(-.05, 4, .12, 2), 'head.ry': osc(.15, 1, .5),
        'tail.ry': osc(.3, 1, .4), 'tail.rz': osc(.1, 2, .2), 'tail.rx': osc(.08, 1, .6),
        'armL.rz': { k: [[0, .25]], o: [[.06, 1, .3]] }, 'armR.rz': { k: [[0, -.25]], o: [[-.06, 1, .3]] }, 'armL.rx': osc(-.1, 1, .5), 'armR.rx': osc(-.1, 1, 0),
        'fx.glow': osc(.3, 1, 0) }, wingsLive(.05, .1, .06, .06, 4)),
      note: 'It hangs above its card in a slow figure eight like a kite on a steady wind, the sails giving a little on every beat, the tail of paper discs swinging round behind and the painted mask tilting after the body.' },
    fidget_a: { name: 'Looks for the hand that held the string', len: 8, q: 'bar',
      tr: merge(poses([[0, {}], [B(1, 8), Object.assign({ 'head.rx': .5, 'armL.rx': -1, 'armL.rz': -.2, 'upper.rx': .12, 'rider.crouch': .2 }, W(-.15, -.3)), 'o'],
        [B(2.5, 8), Object.assign({ 'head.rx': .45, 'head.rz': .2, 'armL.rx': -1.4, 'armL.rz': -.1, 'upper.rx': .1, 'rider.crouch': .2, 'fx.glow': .6 }, W(-.15, -.3)), 's'],
        [B(3.5, 8), Object.assign({ 'head.rx': -.5, 'head.ry': .4, 'armL.rx': -2.4, 'armL.rz': .3, 'rider.crouch': -.1, 'lift.py': 4 }, W(.3, .2)), 's'],
        [B(4.5, 8), Object.assign({ 'head.rx': -.45, 'head.ry': -.4, 'armL.rx': -2.3, 'armL.rz': .35, 'rider.crouch': -.1, 'lift.py': 4.5 }, W(.25, .2)), 's'],
        [B(5.5, 8), Object.assign({ 'head.rx': .3, 'head.ry': 0, 'armL.rx': -.4, 'rider.crouch': .3, 'lift.py': 1 }, W(-.3, -.5)), 's'],
        [B(6, 8), Object.assign({ 'head.rx': .25, 'head.rz': .2, 'rider.crouch': .25, 'lift.py': 1 }, W(-.25, -.4)), 'o'],
        [B(6.25, 8), Object.assign({ 'head.rx': .22, 'head.rz': -.15, 'rider.crouch': .22 }, W(-.2, -.3)), 's'],
        [B(6.5, 8), Object.assign({ 'head.rx': .2, 'head.rz': .08, 'rider.crouch': .2 }, W(-.15, -.2)), 'e'],
        [B(7, 8), Object.assign({ 'head.rx': 0, 'head.rz': 0 }, W(.1, .1)), 's'], [1, {}, 's']]),
        { 'tail.ry': keys0([[B(3, 8), .2], [B(4, 8), -.4], [B(5, 8), .3], [B(7, 8), .5], [B(7.5, 8), -.2]]), 'tail.rz': keys0([[B(3.5, 8), -.3], [B(5.5, 8), .2], [B(7, 8), 0]]) }),
      ev: [[B(2.5, 8), 'glyph'], [B(6, 8), 'trick', 'boing']],
      note: 'It looks down at its chest and lifts the frayed end of the snapped string in a paper claw, turning it over. Then it rises after something, reaching up and searching the sky one way and the other for the hand that held it. Nothing. It sinks back, the mask droops, and the eyes on their springs boing and settle.' },
    fidget_b: { name: 'A loop round the sky', len: 8, q: 'bar',
      tr: merge(poses([[0, {}], [B(1, 8), Object.assign({ 'rider.crouch': .4, 'head.rx': .2, 'armL.rz': .1, 'armR.rz': -.1 }, W(.35, -.1)), 'i'],
        [B(2, 8), Object.assign({ 'rider.crouch': -.05, 'head.rx': -.3, 'armL.rz': 1, 'armR.rz': -1, 'fx.trail': 2 }, W(-.6, .3)), 'o'],
        [B(3, 8), Object.assign({ 'rider.crouch': .1, 'head.rx': -.2, 'armL.rz': 1.2, 'armR.rz': -1.2, 'fx.trail': 2, 'fx.glow': 1 }, W(.3, .3)), 's'],
        [B(4, 8), Object.assign({ 'rider.crouch': .1, 'head.rx': -.1, 'armL.rz': 1.1, 'armR.rz': -1.1, 'fx.trail': 2, 'fx.glow': 1.2 }, W(-.5, .3)), 's'],
        [B(5, 8), Object.assign({ 'rider.crouch': .15, 'head.rx': .1, 'armL.rz': .9, 'armR.rz': -.9, 'fx.trail': 2 }, W(.3, .2)), 's'],
        [B(6, 8), Object.assign({ 'rider.crouch': .3, 'head.rx': .15, 'armL.rz': .4, 'armR.rz': -.4, 'fx.trail': 1 }, W(-.4, 0)), 'i'],
        [B(6.5, 8), Object.assign({ 'rider.crouch': .05, 'head.rz': .2 }, W(.15, .1)), 'o'], [B(6.75, 8), { 'head.rz': -.14 }, 's'], [B(7, 8), { 'head.rz': .06 }, 's'], [1, {}, 'e']]),
        loopPath(2, 6, 8, 28),   // review: R 16 put the head 12 blocks into the ground at the top of the loop (it is 45 tall); 28 clears it
        { 'tail.ry': keys0([[B(2, 8), -.2], [B(4, 8), .3], [B(6, 8), -.3], [B(7, 8), .25], [B(7.6, 8), -.08]]), 'tail.rz': keys0([[B(2, 8), .2], [B(4, 8), -.25], [B(6.2, 8), .2], [B(7.2, 8), 0]]) }),
      ev: [[B(2, 8), 'pop'], [B(4, 8), 'trick', 'loop'], [B(6, 8), 'land', 'light']],
      note: 'It dips, then a gust takes it and the whole card goes up and over in one great loop, sails spread, the disc tail streaming round the circle after it. It comes back to where it started as if nothing happened, and the mask eyes wobble on their springs.' },
    taunt: { name: 'Eyes on springs', len: 2, q: 'beat',
      tr: merge(poses([[0, {}], [.22, Object.assign({ 'head.rx': -.3, 'upper.rx': -.15, 'rider.crouch': -.1 }, W(.3, .2)), 'o'],
        [.5, Object.assign({ 'head.rx': .25, 'head.rz': .25, 'upper.rx': .18, 'rider.crouch': .25, 'fx.glow': 1.2 }, W(-.4, .45)), 'o'],
        [.6, Object.assign({ 'head.rx': .22, 'head.rz': -.22, 'upper.rx': .16, 'rider.crouch': .25 }, W(-.4, .45)), 'o'],
        [.7, Object.assign({ 'head.rx': .2, 'head.rz': .14, 'upper.rx': .15, 'rider.crouch': .22 }, W(-.35, .4)), 'o'],
        [.8, Object.assign({ 'head.rx': .15, 'head.rz': -.06, 'upper.rx': .1, 'rider.crouch': .15 }, W(-.2, .2)), 's'], [1, {}, 'e']]),
        { 'tail.rz': keys0([[.4, 0], [.55, -.35], [.8, .1], [.92, 0]]), 'tail.ry': keys0([[.45, 0], [.6, .45], [.85, -.15], [.95, 0]]) }),
      ev: [[.5, 'taunt']], note: 'It rears back, then thrusts its painted mask right at you with the sails mantled forward and the tail cracking up behind; the gold eyes boing on their springs, side to side, and settle.' },
    signature: { name: 'The Cut String (signature: a full loop with a 360 shuvit)', len: 3, unit: 'sim', q: 'now', grp: 'Specials',
      tr: merge(poses([[0, Object.assign({ 'rider.crouch': .5 }, W(-.2, 0))], [.1, Object.assign({ 'rider.crouch': .7, 'head.rx': .2 }, W(.45, -.2)), 'i'],
        [.2, Object.assign({ 'rider.crouch': -.1, 'rider.py': 2, 'head.rx': -.3, 'armL.rz': .9, 'armR.rz': -.9, 'fx.glow': 1, 'fx.trail': 1.5 }, W(-.6, .4)), 'o'],
        [.5, Object.assign({ 'rider.py': 3, 'board.py': 1.5, 'rider.crouch': .3, 'armL.rz': 1.3, 'armR.rz': -1.3, 'head.rx': -.2, 'fx.glow': 2, 'fx.trail': 2 }, W(-.2, .5)), 's'],
        [.75, Object.assign({ 'rider.py': 2, 'rider.crouch': .2, 'armL.rz': .8, 'armR.rz': -.8, 'fx.glow': 1.5, 'fx.trail': 2 }, W(.3, .3)), 's'],
        [.88, Object.assign({ 'rider.crouch': .45, 'lift.py': -.8, 'fx.glow': .6 }, W(-.5, .1)), 'i'], [1, {}, 'e']]),
        loopPath(.2 * 3, .85 * 3, 3, 28),   // review: R 18 put the head under the ground when upside down; 28 clears its 45-block height
        { 'board.ry': [[0, 0], [.25, 0], [.8, TAU * S_SPIN, 's'], [1, TAU * S_SPIN]],
          'tail.ry': keys0([[.2, -.3], [.5, .4], [.8, -.3], [.92, .2]]), 'tail.rz': keys0([[.2, .3], [.5, -.3], [.88, .25], [.95, 0]]) }),
      ev: [[.2, 'pop'], [.22, 'trick', 'The Cut String'], [.5, 'glyph'], [.5, 'element'], [.88, 'land', 'special']],
      note: 'Sails up, one hard downstroke, and the whole card goes up and over in a full loop like a kite on a cut string, while the card spins a 360 shuvit flat under its feet at the top. The tail of discs draws the circle in the air behind it, and it comes down lightly where it started.' },
    story_entrance: { name: 'Out of the Kite Mask: loops round its mouth', len: L24, q: 'bar', mouthOpen: 4,
      tr: merge(poses([[0, Object.assign({ 'rider.crouch': .8, 'upper.rx': .2, 'head.rx': .45, 'armL.rx': -.4, 'armR.rx': -.4, 'fx.dim': .4 }, W(-.3, -.8))],
        [B(4, L24), Object.assign({ 'rider.crouch': .8, 'upper.rx': .2, 'head.rx': .45, 'armL.rx': -.4, 'armR.rx': -.4, 'fx.dim': .3 }, W(-.3, -.8)), 's'],
        [B(5, L24), Object.assign({ 'rider.crouch': .5, 'upper.rx': .1, 'head.rx': -.2, 'fx.dim': .1, 'fx.glow': .8 }, W(.1, -.3)), 's'],
        [B(6.5, L24), Object.assign({ 'rider.crouch': 0, 'head.rx': -.35, 'armL.rz': .8, 'armR.rz': -.8, 'fx.glow': 1, 'lift.py': 3 }, W(-.5, .4)), 'o'],
        [B(7.5, L24), Object.assign({ 'rider.crouch': .3, 'head.rx': .1, 'armL.rz': .3, 'armR.rz': -.3, 'lift.py': 2 }, W(.35, .1)), 's'],
        [B(8, L24), Object.assign({ 'rider.crouch': .05, 'head.rx': -.3, 'armL.rz': 1, 'armR.rz': -1, 'fx.trail': 2 }, W(-.6, .3)), 'o'],
        [B(9.75, L24), Object.assign({ 'rider.crouch': .1, 'head.rx': -.15, 'armL.rz': 1.2, 'armR.rz': -1.2, 'fx.trail': 2, 'fx.glow': 1.2 }, W(.2, .35)), 's'],
        [B(11.5, L24), Object.assign({ 'rider.crouch': .2, 'head.rx': 0, 'armL.rz': .6, 'armR.rz': -.6, 'fx.trail': 1.5 }, W(-.3, .2)), 's'],
        [B(12.5, L24), Object.assign({ 'rider.crouch': .15, 'lift.rx': .45, 'upper.rz': -.1, 'head.ry': .3, 'armL.rz': .9, 'armR.rz': -.4, 'fx.trail': 1.5 }, W(.1, .3)), 's'],
        [B(14, L24), Object.assign({ 'rider.crouch': .15, 'lift.rx': .45, 'upper.rz': -.1, 'head.ry': .35, 'armL.rz': .9, 'armR.rz': -.4, 'fx.trail': 1.5 }, W(-.2, .3)), 's'],
        [B(15, L24), Object.assign({ 'rider.crouch': .2, 'head.ry': .1, 'head.rz': .2, 'armR.rx': -1.4, 'armR.rz': .1, 'lift.py': 1.5, 'fx.glow': 1 }, W(0, .1)), 'b'],
        [B(16, L24), Object.assign({ 'rider.crouch': .3, 'upper.rx': .15, 'head.rx': .45, 'head.ry': .15, 'head.rz': .1, 'armR.rx': -1.2, 'armR.rz': .1, 'lift.py': 1 }, W(-.1, 0)), 's'],
        [B(16.5, L24), Object.assign({ 'rider.crouch': .3, 'upper.rx': .12, 'head.rx': .3, 'head.ry': .35, 'armR.rx': -.5, 'lift.py': 1 }, W(-.1, 0)), 'o'],
        [B(17, L24), Object.assign({ 'rider.crouch': .3, 'upper.rx': .12, 'head.rx': .3, 'head.ry': -.25, 'armR.rx': -.4, 'lift.py': 1 }, W(-.1, 0)), 'o'],
        [B(17.5, L24), Object.assign({ 'rider.crouch': .3, 'upper.rx': .1, 'head.rx': .25, 'head.ry': .1, 'armR.rx': -.4, 'lift.py': 1 }, W(-.1, 0)), 'e'],
        [B(18.25, L24), Object.assign({ 'rider.crouch': -.05, 'upper.rx': -.1, 'head.rx': -.3, 'head.ry': 0, 'armL.rz': 1.5, 'armR.rz': -1.5, 'armR.rx': -.3, 'lift.py': 4, 'fx.glow': 1.4 }, W(.35, .5)), 's'],
        [B(19, L24), Object.assign({ 'rider.crouch': .1, 'armL.rz': 1, 'armR.rz': -1, 'lift.py': 3.5, 'fx.glow': 1.6 }, W(.1, .4)), 'o'],
        [B(20, L24), Object.assign({ 'rider.crouch': .15, 'armL.rx': -1.5, 'armL.rz': .9, 'armR.rz': -.6, 'head.ry': .3, 'lift.py': 3, 'fx.glow': 1.6 }, W(.1, .3)), 'o'],
        [B(21, L24), Object.assign({ 'rider.crouch': .35, 'armL.rx': -.4, 'armL.rz': .5, 'armR.rz': -.5, 'head.ry': 0, 'lift.py': 5, 'fx.glow': 1.8 }, W(-.8, .4)), 'o'],
        [B(22, L24), Object.assign({ 'rider.crouch': .4, 'upper.ry': -.25, 'armR.rx': -1.6, 'armR.rz': -.3, 'head.ry': -.3, 'lift.py': 3, 'fx.glow': 2 }, W(-.2, .2)), 'o'],
        [B(22.5, L24), Object.assign({ 'rider.crouch': .3, 'upper.ry': -.1, 'armR.rx': .3, 'armR.rz': -.2, 'head.ry': -.1, 'lift.py': 2, 'fx.glow': 1.2 }, W(-.1, .1)), 's'],
        [B(23.25, L24), Object.assign({ 'rider.crouch': .15, 'lift.py': 1 }, W(0, .1)), 's'], [1, {}, 's']]),
        joinPaths(loopPath(8, 11.5, L24, 28), circlePath(11.5, 14.5, L24, 16, 1)),
        { 'tail.ry': keys0([[B(5, L24), .3], [B(8, L24), -.3], [B(11.5, L24), .3], [B(14.5, L24), -.2], [B(18.5, L24), .1], [B(19, L24), .8], [B(19.5, L24), -.3], [B(20.5, L24), .1], [B(23, L24), 0]]),
          'tail.rz': keys0([[B(6.5, L24), -.2], [B(9.75, L24), -.35], [B(14.5, L24), .1], [B(19, L24), -.4], [B(19.6, L24), .15], [B(21, L24), -.2], [B(22, L24), .1], [B(23, L24), 0]]) }),
      ev: [[0, 'mouth_rise'], [B(4, L24), 'mouth_open'], [B(5.5, L24), 'mouth_out'], [B(8, L24), 'trick', 'loop'], [B(15, L24), 'glyph'],
        [B(19, L24), 'summon', 'Tail Kitling'], [B(20, L24), 'summon', 'String Swift'], [B(21, L24), 'summon', 'Windsock Carp'], [B(21, L24), 'element'], [B(22, L24), 'summon', 'Spool Spider']],
      line: 'Were you holding the string? No. Your hands are too small. Fly with me anyway.',
      note: 'At the end of the cut string the painted Kite Mask opens on beat four, and Tether unfolds out of it like a kite shaken out of its bag, sails opening, mask lifting. A gust takes it: one great loop up and over the mouth, then a banked circle round it, the disc tail streaming, never settling. It stops in front of you and holds out a paper claw, head tilted: were you holding the string? It leans down to look at your hands, shakes its mask (no, too small), then flings its arms and sails wide: fly with me anyway. Then its four, one a beat: the Tail Kitling cracked off the end of its tail, the String Swift flicked out on a line from its claw, the Windsock Carp blown out on one great downstroke, and the Spool Spider reeled in on the other claw.' },
    select_pose: { name: 'Picked: sails spread, mask to you', len: 8, loop: true, q: 'bar',
      tr: Object.assign({ 'lift.py': { k: [[0, 3]], o: [[1.2, 2, 0]] }, 'lift.rz': osc(.05, 1, 0), 'lift.rx': osc(.035, 2, .25), 'rider.crouch': { k: [[0, .05]], o: [[-.06, 8, 0, 2]] },
        'upper.ry': { k: [[0, .35]], o: [[.05, 1, .2]] }, 'head.ry': { k: [[0, .35]], o: [[.1, 1, .4]] }, 'head.rz': { k: [[0, -.15]], o: [[.06, 2, .3]] }, 'head.rx': osc(-.04, 8, .12, 2),
        'armL.rz': { k: [[0, .5]], o: [[.06, 2, .3]] }, 'armR.rz': -.35, 'armR.rx': { k: [[0, -.6]], o: [[.08, 2, 0]] },
        'tail.ry': osc(.35, 1, .3), 'tail.rz': osc(.12, 2, .1), 'fx.glow': osc(.3, 2, 0) }, wingsLive(.15, .35, .05, .05, 8)),
      note: 'Hanging high in the air three-quarter to you, sails spread, one paper claw raised, the painted mask turned your way with its head cocked; the whole kite drifts in a slow figure eight and the tail of discs swings round behind.' },
    summon_in: { name: 'Lets it go on the wind', len: 2, q: 'beat',
      tr: merge(poses([[0, {}], [.22, Object.assign({ 'armR.rx': -2.4, 'armR.rz': -.3, 'head.rx': -.3, 'rider.crouch': .3 }, W(.35, .1)), 'o'],
        [.5, Object.assign({ 'armR.rx': -1.6, 'armR.rz': -1.2, 'head.ry': -.2, 'head.rx': -.1, 'lift.py': 2, 'fx.glow': 1.8 }, W(-.6, .3)), 'o'],
        [.72, Object.assign({ 'armR.rx': -.8, 'armR.rz': -.5, 'lift.py': 1 }, W(-.2, .1)), 's'], [1, {}, 's']]),
        { 'tail.ry': keys0([[.45, 0], [.6, .45], [.85, -.12]]) }),
      ev: [[.5, 'summon'], [.5, 'element']], note: 'A card held high in one paper claw, then let go on the beat with a downstroke of both sails, as you let go of a kite: the summon rides the gust out.' },
    victory: { name: 'Victory: cut free', len: 8, q: 'bar',
      tr: merge(poses([[0, {}], [B(.75, 8), Object.assign({ 'rider.crouch': .45, 'head.rx': .2 }, W(.35, -.1)), 'i'],
        [B(1.25, 8), Object.assign({ 'rider.crouch': -.1, 'lift.py': 6, 'head.rx': -.35, 'armL.rz': 1, 'armR.rz': -1, 'fx.glow': 1.4 }, W(-.7, .4)), 'o'],
        [B(2, 8), Object.assign({ 'lift.py': 8, 'armL.rz': 1.1, 'armR.rz': -1.1, 'head.rx': -.2 }, W(.35, .4)), 's'],
        [B(2.5, 8), Object.assign({ 'lift.py': 9, 'armL.rz': 1.1, 'armR.rz': -1.1 }, W(-.6, .4)), 'o'],
        [B(3.25, 8), Object.assign({ 'lift.py': 9.5, 'armL.rz': 1.2, 'armR.rz': -1.2 }, W(.35, .4)), 's'],
        [B(4, 8), Object.assign({ 'lift.py': 10, 'armL.rz': 1.2, 'armR.rz': -1.2 }, W(-.6, .4)), 'o'],
        [B(5, 8), Object.assign({ 'lift.py': 10, 'rider.crouch': -.1, 'armL.rz': 2.2, 'armR.rz': -2.2, 'head.rx': -.45, 'fx.glow': 2 }, W(.4, .55)), 'b'],
        [B(6, 8), Object.assign({ 'lift.py': 8, 'armL.rz': 1.8, 'armR.rz': -1.8, 'head.rx': -.3, 'fx.glow': 1.2 }, W(.2, .5)), 's'],
        [B(7.25, 8), Object.assign({ 'lift.py': 1.5, 'rider.crouch': .15, 'armL.rz': .4, 'armR.rz': -.4, 'head.rz': .15 }, W(.1, .2)), 's'], [1, {}, 'e']]),
        { 'demo.ry': [[0, 0], [B(1.25, 8), 0], [B(4.5, 8), TAU, 's'], [1, TAU]],
          'tail.ry': keys0([[B(1.25, 8), -.3], [B(3, 8), .4], [B(5, 8), -.4], [B(6, 8), .5], [B(7, 8), -.2]]), 'tail.rz': keys0([[B(1.25, 8), .2], [B(5, 8), -.45], [B(7, 8), 0]]) }),
      ev: [[B(1.25, 8), 'victory'], [B(5, 8), 'glyph'], [B(5, 8), 'element']],
      note: 'Freed: it climbs on beat after beat of its sails, turning one full circle high over its card, then flings arms and sails wide at the top with its mask thrown back, the tail of discs whipping round, and drifts slowly back down like a kite let out on a long line.' },
    defeat: { name: 'Defeat: the kite comes down', len: 8, q: 'bar',
      tr: poses([[0, {}], [.1, Object.assign({ 'upper.rx': -.2, 'head.rx': -.35, 'head.rz': .25, 'lift.px': -3, 'lift.rz': .25, 'board.rx': .2, 'tail.ry': -.5, 'fx.dim': .3 }, W(.4, -.5)), 'o'],
        [.35, Object.assign({ 'rider.crouch': .95, 'upper.rx': .22, 'head.rx': .28, 'head.rz': .15, 'armL.rx': -.25, 'armR.rx': -.25, 'armL.rz': -.05, 'armR.rz': .05, 'lift.rz': -.08, 'tail.rz': .25, 'tail.ry': .2, 'torso.sy': -.04, 'lift.py': -4, 'fx.dim': .55, 'fx.trail': -1 }, W(-.35, -.6)), 's'],
        [.6, Object.assign({ 'rider.crouch': 1.05, 'upper.rx': .2, 'head.rx': .32, 'head.rz': .2, 'armL.rx': -.3, 'armR.rx': -.3, 'lift.rz': -.04, 'tail.rz': .3, 'tail.ry': .3, 'torso.sy': -.05, 'lift.py': -6, 'fx.dim': .7, 'fx.trail': -1 }, W(-.45, -.75)), 's'],
        [.8, Object.assign({ 'rider.crouch': 1.1, 'upper.rx': .2, 'head.rx': .35, 'head.rz': .22, 'armL.rx': -.3, 'armR.rx': -.3, 'tail.rz': .32, 'tail.ry': .32, 'torso.sy': -.05, 'lift.py': -7, 'fx.dim': .78, 'fx.trail': -1 }, W(-.5, -.8)), 's'],
        [1, Object.assign({ 'rider.crouch': 1.1, 'upper.rx': .2, 'head.rx': .35, 'head.rz': .22, 'armL.rx': -.3, 'armR.rx': -.3, 'tail.rz': .32, 'tail.ry': .32, 'torso.sy': -.05, 'lift.py': -7.5, 'fx.dim': .8, 'fx.trail': -1 }, W(-.5, -.8)), 's']], { zero: false }),
      ev: [[.05, 'ko'], [.1, 'defeat']], note: 'Struck, it tumbles like a kite when the wind drops: the sails crumple back, the tail of discs falls slack across the card, and it sinks down onto its knees, mask bowed, eyes dimming. It stays on the card.' },
    meet_talk: { name: 'Talking at the ring', len: 4, loop: true, q: 'bar',
      tr: Object.assign({ 'lift.py': { k: [[0, 1.5]], o: [[1, 1, 0]] }, 'lift.rz': osc(.05, 1, 0), 'lift.rx': osc(.03, 2, .25), 'rider.crouch': { k: [[0, .1]], o: [[-.06, 4, 0, 2]] },
        'head.rz': osc(.12, 2, .3), 'head.rx': osc(.06, 4, .1), 'head.ry': { k: [[0, .15]], o: [[.12, 1, 0]] },
        'armR.rx': { k: [[0, -.9]], o: [[.25, 2, .1]] }, 'armR.rz': { k: [[0, -.2]], o: [[.12, 2, .35]] }, 'armL.rz': { k: [[0, .25]], o: [[.05, 1, .2]] },
        'tail.ry': osc(.3, 1, .4), 'tail.rz': osc(.08, 2, .2) }, wingsLive(.05, .15, .05, .05, 4)),
      note: 'It talks with its head on one side, tilting the mask on every phrase so the eyes on their springs wobble, one paper claw turning as it speaks; the whole kite drifts and the tail never stops.' },
    hit_heavy: { name: 'Hit, heavy (paper in a gust)', len: 1.5, q: 'now', add: true,
      tr: merge(poses([[0, {}], [.1, Object.assign({ 'lift.px': -4, 'lift.rz': .5, 'lift.py': 2, 'upper.rx': -.3, 'head.rz': .3, 'head.rx': -.3, 'rider.crouch': .4, 'torso.sx': -.06, 'armL.rz': .8, 'armR.rz': -.8, 'board.rx': .3, 'fx.dim': .5 }, W(.5, -.5)), 'o'],
        [.35, Object.assign({ 'lift.rz': -.25, 'lift.py': 1, 'upper.rx': .15, 'head.rz': -.2, 'rider.crouch': .3, 'torso.sx': .03, 'board.rx': -.12, 'fx.dim': .25 }, W(-.4, .2)), 's'],
        [.6, Object.assign({ 'lift.rz': .1, 'head.rz': .1, 'rider.crouch': .1 }, W(.15, 0)), 's'], [1, {}, 'e']]),
        { 'tail.ry': keys0([[.1, -.7], [.35, .5], [.6, -.25], [.85, .08]]), 'tail.rz': keys0([[.1, -.4], [.4, .25], [.7, -.1]]) }),
      ev: [[.05, 'hit', 'heavy']], note: 'The blow crumples it like paper in a gust: the sails fold back, it tumbles sideways and up, the tail of discs whips round, and then it catches the wind again and rights itself.' },
    // ---------- shared moves it does its own way
    cruise: { len: 2, loop: true, q: 'beat', mood: true, name: 'Cruise (riding the wind)',
      tr: Object.assign({ 'lift.py': { k: [[0, 1]], o: [[.8, 1, 0]] }, 'lift.rz': osc(.05, 1, 0), 'lift.rx': osc(.04, 2, .25), 'rider.crouch': { k: [[0, .15]], o: [[-.06, 2, 0, 2]] },
        'armL.rz': .35, 'armR.rz': -.35, 'head.rz': osc(.05, 1, .4), 'tail.ry': osc(.25, 1, .3), 'tail.rz': osc(.08, 2, .1), 'fx.trail': .7 }, wingsLive(0, .2, .05, .03, 2)),
      note: 'Sails set like a kite\'s, swaying in a figure eight on the wind; the tail streams and writes the gusts.' },
    air: { len: 2, loop: true, q: 'now', name: 'In the air (sails beating)',
      tr: Object.assign({ 'rider.py': { k: [[0, 2]], o: [[.6, 1, .25]] }, 'board.py': { k: [[0, 1]] }, 'rider.crouch': { k: [[0, .2]], o: [[.06, 2, .1]] },
        'lift.rz': osc(.08, 1, 0), 'lift.rx': osc(.05, 2, .25), 'lift.py': osc(.6, 2, .1), 'head.rx': -.15, 'armL.rz': .6, 'armR.rz': -.6,
        'tail.rz': osc(.15, 2, .3), 'tail.ry': osc(.25, 1, 0), 'demo.py': { k: [[0, 24]], o: [[3, 1, 0]] } }, wingsLive(.05, .35, .35, 0, 2)),
      note: 'It does not fall, it flies: a downstroke of both sails on every beat, the body lifting after each, swaying in a figure eight while the tail streams.' },
    land: { len: 1, unit: 'beat', q: 'now', name: 'Land (barely touches)',
      tr: merge(poses([[0, Object.assign({ 'demo.py': 4 }, W(.3, .2))], [.2, Object.assign({ 'rider.crouch': .3, 'lift.py': -.5, 'demo.py': 0 }, W(-.5, .3)), 'i'],
        [.45, Object.assign({ 'lift.py': 1.5, 'rider.crouch': -.05 }, W(.2, .2)), 'o'], [.7, Object.assign({ 'lift.py': .3, 'rider.crouch': .1 }, W(-.1, 0)), 's'], [1, {}, 'e']]),
        { 'tail.rz': keys0([[.2, .2], [.45, -.2], [.75, .05]]) }),
      ev: [[.2, 'land', 'light']], note: 'It barely touches: a soft downstroke as the card meets the air cushion, a float back up, and a slow settle with the tail drifting down after.' },
    spin_360: (S, base) => Object.assign({}, base, { name: '360 Spin (the tail unwinds after)',
      tr: merge(base.tr, { 'tail.ry': keys0([[.12, .5], [.5, -.6], [.86, .45], [.95, -.1]]), 'wingL.ry': keys0([[.12, -.4], [.6, -.4], [.9, 0]]), 'wingR.ry': keys0([[.12, .4], [.6, .4], [.9, 0]]) }),
      note: 'The mask leads, the body follows round with the sails folded tight, and the tail of discs unwinds a beat behind and swings past.' }),
    stun: { len: 4, loop: true, q: 'now', name: 'Stunned (a kite in a downdraft)',
      tr: Object.assign({ 'lift.ry': { k: [[0, 0], [1, TAU]] }, 'lift.py': { k: [[0, -1.5]], o: [[.8, 4, 0, 1]] }, 'lift.rz': osc(.15, 2, 0), 'board.rx': osc(.25, 4, 0),
        'rider.crouch': { k: [[0, .5]], o: [[.08, 4, 0]] }, 'head.rz': osc(.2, 4, .3), 'head.rx': osc(.15, 2, 0), 'tail.ry': osc(.5, 2, 0), 'tail.rz': osc(.2, 4, .2),
        'armL.rz': { k: [[0, 1]], o: [[.4, 4, 0]] }, 'armR.rz': { k: [[0, -1]], o: [[.4, 4, .3]] }, 'fx.dim': .3, 'fx.trail': -.4 }, wingsLive(.1, -.3, .25, .1, 8)),
      note: 'Caught in a downdraft: it turns slowly round over its card, sails fluttering, arms flailing and the tail of discs tangling, but it never falls off.' }
  }
});
})(typeof window !== 'undefined' ? window : globalThis);
