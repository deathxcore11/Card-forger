// ---------- Motion cast: Rook, the Wire Engineer (Frostbound Archive, Earth; the map's second rival). DESIGN ONLY. Parts: card trail legs torso armL armR head.
// A goblin sapper: an upside-down cooking pot for a helmet with candles burning on it, round glowing goggles, ears out wide. armL (the front hand)
// holds the frost bomb; armR (the back hand) the copper wire spool; a rack of three more bombs rides on his back (torso). The model has no
// separate bomb or spool part, so they go where the hands go.
// How he moves: a twitchy little engineer on a silent map. His knees run double time (every half beat) under the slow 76/88/66 tempo, his head
// darts on the half beats, every move is a flinch first and a grin after. He hunches over the bomb hand to keep it safe. He lands like a dropped
// toolbox and pops straight back up. Spin: he turns the other way from most.
(function (G) {
'use strict';
const M = G.DSMotion, { poses, merge, osc, TAU, PI } = M;
const seq = list => { const tr = poses(list, { keep: true }), last = list[list.length - 1][1]; for (const c in tr) if (!(c in last)) tr[c][tr[c].length - 1][1] = 0; return tr; };
const fnk = (f, n) => { n = n || 96; const k = []; for (let i = 0; i <= n; i++) k.push([i / n, f(i / n), 'l']); return k; };
const bump = (t, a, b) => t <= a || t >= b ? 0 : Math.sin(PI * (t - a) / (b - a));
const ramp = (t, a, b) => t <= a ? 0 : t >= b ? 1 : (t - a) / (b - a);
// add a function of t on top of a channel already in the tracks
const plus = (tr, ch, f, n) => { const old = tr[ch]; tr[ch] = fnk(t => (old == null ? 0 : M.at(old, t, 1)) + f(t), n); return tr; };
const turn = (t0, t1, r, e) => [[0, 0], [t0, 0], [t1, r, e || 'x'], [Math.min(1, t1 + .004), 0, 'h']];
// lighting the fuse on a helmet candle: the bomb hand comes up to the pot
const LIGHT = { 'armL.rx': -2.55, 'armL.rz': -.35, 'head.rx': -.15, 'head.ry': .2 };
const PANIC = { 'rider.py': 2, 'rider.crouch': -.15, 'armL.rz': 1.5, 'armL.rx': -.6, 'armR.rz': -1.2, 'armR.rx': -.3, 'head.rx': -.3, 'head.ry': .6, 'upper.rx': -.15, 'fx.glow': 1 };
const PINCH = { 'rider.py': 0, 'rider.crouch': .35, 'armL.rz': .3, 'armL.rx': -1.25, 'armR.rx': -1.35, 'armR.rz': .65, 'head.rx': .35, 'head.ry': .25, 'upper.rx': 0, 'torso.rx': .2 };

M.cast('rook', {
  name: 'Rook', about: 'A twitchy little sapper: knees in double time, head darting on the half beats, hunched over the bomb hand. Every move is a flinch, then a grin. Lands like a dropped toolbox and pops back up.',
  style: { w: .25, snap: .85, float: .45, flair: .7, bounce: .85, lean: .6, tuck: .7, arms: 'prop', spin: -1, el: 'Earth', glow: 0x9fe6ff, accent: 0xc9893a },
  clips: {
    idle: S => ({ len: 4, loop: true, q: 'bar', mood: true, name: 'Hunched over the bomb',
      tr: { 'lift.py': osc(.5, 1, 0), 'lift.rx': osc(.02, 1, .25), 'rider.crouch': { k: [[0, .3]], o: [[-.1, 8, 0, 2]] }, 'torso.rx': { k: [[0, .15]], o: [[-.02, 8, .05, 2]] },
        'head.ry': [[0, 0], [.125, .45, 'o'], [.375, .45], [.5, -.35, 'o'], [.625, -.35], [.75, .1, 'o'], [.875, .1], [1, 0, 's']], 'head.rx': { k: [[0, -.05]], o: [[.03, 8, .1, 2]] },
        'head.rz': osc(.04, 8, 0), 'upper.ry': osc(.06, 2, .2), 'armL.rx': { k: [[0, -.55]], o: [[.05, 4, 0]] }, 'armL.rz': -.1, 'armR.rx': -.4, 'armR.ry': osc(.4, 4, 0), 'armR.rz': -.15 },
      note: 'Hunched over the frost bomb held close to his chest, knees bobbing twice a beat, the head darting left and right on the half beats as if someone might take it. The back hand keeps turning the wire spool.' }),
    fidget_a: S => { const L = 8, b = n => n / L;
      const tr = seq([[0, {}], [b(.75), { 'armL.rx': -1.2, 'armL.rz': -.25, 'head.rx': .3, 'head.ry': .3, 'torso.rx': .2, 'rider.crouch': .35 }, 'o'],
        [b(1.5), Object.assign({}, LIGHT, { 'torso.rx': .05 }), 'x'], [b(2), { 'fx.glow': 1.4, 'head.rx': -.25 }, 'o'], [b(2.5), PANIC, 'o'], [b(3), { 'rider.py': 0, 'rider.crouch': .4 }, 'i'],
        [b(3.5), PINCH, 'o'], [b(4), { 'fx.glow': 0, 'armR.rx': -1.2 }, 's'],
        [b(4.5), { 'head.rz': .25, 'head.rx': -.1, 'head.ry': .5, 'armR.rx': -.4, 'armR.rz': 0, 'armL.rx': -.6, 'armL.rz': -.1, 'torso.rx': 0, 'rider.crouch': .2 }, 'b'],
        [b(5), Object.assign({}, LIGHT, { 'head.rz': 0 }), 'o'], [b(5.5), { 'fx.glow': 1.4, 'head.rx': -.25 }, 'o'], [b(6), PANIC, 'o'], [b(6.5), Object.assign({}, PINCH, { 'fx.glow': 0 }), 'o'],
        [b(7), { 'head.rz': .32, 'head.ry': .5, 'head.rx': -.12, 'armR.rx': -.4, 'armR.rz': 0, 'armL.rx': -.6, 'armL.rz': -.1, 'torso.rx': 0, 'rider.crouch': .2 }, 'b'], [1, {}, 's']]);
      plus(tr, 'upper.rz', t => .07 * Math.sin(t * L * 4 * TAU) * (bump(t, b(2.25), b(3.25)) + bump(t, b(5.75), b(6.5))), 256);
      return { name: 'Short fuse, again', len: L, q: 'bar', tr, ev: [[b(2), 'element'], [b(4), 'glyph'], [b(5.5), 'element'], [b(6.5), 'glyph']],
        note: 'He lifts the bomb to a candle on his pot and lights the fuse, panics, hops and holds it out at arm\'s length shaking, then pinches it out with both hands and grins at you. Then he does it again, faster, and grins wider.' }; },
    fidget_b: S => { const L = 8, b = n => n / L;
      return { name: 'Strings a tripwire', len: L, q: 'bar',
        tr: seq([[0, {}], [b(1), { 'armR.rz': -1.35, 'armR.rx': -.6, 'head.ry': -.5, 'head.rx': .1, 'upper.ry': -.15 }, 'x'],
          [b(2), { 'armR.rz': -1.5, 'armL.rx': -1.1, 'armL.rz': -.35, 'head.ry': -.2, 'torso.rx': .15 }, 's'], [b(2.5), { 'armL.rx': -.85, 'armL.rz': -.15, 'head.rz': .3, 'head.ry': -.4 }, 'b'],
          [b(3), { 'armL.rx': -1.1, 'armL.rz': -.35 }, 's'], [b(3.5), { 'armL.rx': -.85, 'armL.rz': -.15, 'head.rz': .36 }, 'b'],
          [b(4.25), { 'head.rz': 0, 'armL.rx': -.5, 'armL.rz': 0, 'armR.rz': -.6, 'armR.rx': -.4, 'head.ry': -1.3, 'upper.ry': -.45, 'torso.rx': .05 }, 'x'],
          [b(4.5), { 'head.rx': .22 }, 'o'], [b(4.75), { 'head.rx': 0 }, 's'], [b(5), { 'head.rx': .22 }, 'o'], [b(5.25), { 'head.rx': 0 }, 's'], [b(5.5), { 'head.rx': .22 }, 'o'], [b(5.75), { 'head.rx': 0 }, 's'],
          [b(6.5), { 'head.ry': .4, 'upper.ry': .1, 'head.rz': -.15, 'armR.rx': -1.0, 'armR.rz': -.2 }, 'x'], [b(7), { 'head.rx': .18 }, 'o'], [b(7.4), { 'head.rx': 0 }, 's'], [1, {}, 's']]),
        ev: [[b(2.5), 'glyph'], [b(3.5), 'glyph']], note: 'He swings the spool out wide and lets the wire play out, plucks it twice with a fingertip and cocks his head at the twang, then looks back over his shoulder and counts the three bombs on his back rack with three nods. Satisfied nod to you.' }; },
    taunt: S => { const tr = seq([[0, {}], [.125, { 'rider.crouch': .45, 'armL.rx': -.5 }, 'i'], [.25, { 'armL.rx': -2.6, 'armL.rz': .25, 'head.rx': -.4, 'rider.crouch': 0, 'rider.py': 1 }, 'o'],
        [.5, { 'armL.rx': -1.6, 'armL.rz': .1, 'head.rx': .1, 'rider.py': 0, 'rider.crouch': .35, 'head.rz': .2 }, 'b'],
        [.75, { 'armR.rx': -1.7, 'armR.rz': .15, 'armR.ry': .6, 'head.ry': .45, 'head.rz': .25, 'rider.crouch': .2 }, 'b'], [.92, {}, 's'], [1, {}, 's']]);
      plus(tr, 'armR.rz', t => .1 * Math.sin(t * 2 * 4 * TAU) * bump(t, .6, .95));
      return { name: 'Still got all ten', len: 2, q: 'beat', tr, ev: [[.25, 'taunt']], note: 'He tosses the frost bomb up, catches it with a wince and a grin, then holds the other hand up to you and waggles all ten fingers. Well, five of them.' }; },
    signature: S => { const L = 3, b = n => n / L;
      const tr = merge(seq([[0, { 'rider.crouch': .9, 'torso.rx': .35, 'armL.rx': .5, 'armL.rz': .2, 'armR.rx': -2.3, 'armR.rz': .3, 'head.rx': .2 }],
        [b(.5), { 'rider.crouch': -.2, 'rider.py': 3, 'torso.rx': 0, 'armL.rx': -2.6, 'armL.rz': .3, 'armR.rx': -.2, 'armR.rz': -1.2, 'head.rx': -.3, 'board.rz': .4, 'demo.py': 10, 'fx.glow': 1 }, 'o'],
        [b(1), { 'rider.py': 6, 'rider.crouch': .5, 'board.py': 2, 'board.rz': 0, 'armL.rx': .4, 'armL.rz': -.1, 'head.rx': .55, 'torso.rx': .45, 'demo.py': 18 }, 'i'],
        [b(1.5), { 'rider.py': 8, 'rider.crouch': .85, 'board.py': 2.5, 'armL.rz': 2.2, 'armL.rx': -.3, 'armR.rz': -2.4, 'armR.rx': 0, 'head.rx': -.35, 'torso.rx': .2, 'demo.py': 32, 'lift.py': 2, 'fx.glow': 2, 'fx.trail': 2 }, 'o'],
        [b(2.1), { 'rider.py': 6, 'rider.crouch': .7, 'demo.py': 28 }, 's'],
        [b(2.5), { 'rider.py': 0, 'board.py': 0, 'rider.crouch': 1, 'torso.rx': .4, 'armL.rz': .6, 'armR.rz': -.6, 'armL.rx': -.3, 'armR.rx': -.3, 'head.rx': .25, 'demo.py': 0, 'lift.py': -2, 'fx.glow': 1, 'fx.trail': .5 }, 'i'],
        [b(2.75), { 'rider.crouch': .25, 'torso.rx': .05, 'head.rz': .25, 'head.rx': -.1, 'armL.rz': .2, 'armR.rz': -.2, 'armL.rx': -.6, 'armR.rx': -.2, 'lift.py': .3, 'fx.glow': .3 }, 'o'], [1, {}, 's']]),
        { 'board.rx': turn(b(1.5), b(2.4), -2 * TAU) });
      plus(tr, 'armL.rx', t => .55 * Math.sin((t - b(1.5)) * L * 2 * TAU) * bump(t, b(1.5), b(2.4)), 144);
      plus(tr, 'armR.rx', t => .55 * Math.sin((t - b(1.5)) * L * 2 * TAU + PI) * bump(t, b(1.5), b(2.4)), 144);
      return { name: 'Short Fuse (signature)', len: L, unit: 'sim', q: 'now', grp: 'Specials', wrap: true, tr,
        ev: [[0, 'glyph'], [b(.5), 'pop'], [b(.55), 'trick', 'Short Fuse'], [b(1.5), 'element'], [b(2.5), 'land', 'special']],
        note: 'Fuse lit off his helmet candle, he pops with the bomb held overhead, slams it down under his own card at the top, and the frost blast throws him twice as high: arms windmilling, the card double kickflipping under him. He lands it in a heap and pops up grinning.' }; },
    story_entrance: S => { const L = 20, b = n => n / L, R = 12;
      const HIDE = { 'rider.crouch': 1, 'torso.rx': .5, 'armL.rx': -1, 'armR.rx': -1, 'head.rx': .4 };
      const th = t => TAU * (t <= b(9) ? 0 : t >= b(13) ? 1 : (u => u * u * (3 - 2 * u))(ramp(t, b(9), b(13))));
      const tr = merge(seq([[0, Object.assign({ 'fx.glow': .8 }, HIDE)], [b(5), Object.assign({ 'head.ry': .5 }, HIDE), 'o'], [b(5.5), { 'head.ry': -.5 }, 'o'], [b(6.5), { 'head.ry': 0 }, 's'],
        [b(8), { 'rider.crouch': .2, 'torso.rx': .1, 'armL.rx': -.7, 'armR.rx': -.4, 'head.rx': -.1, 'head.ry': .7, 'fx.glow': .3 }, 'o'], [b(8.5), { 'head.ry': -.7 }, 'o'],
        [b(9), { 'head.ry': -.6, 'armR.rz': -1.4, 'armR.rx': -.5, 'rider.crouch': .5, 'torso.rx': .2, 'upper.rx': .12 }, 's'], [b(12.5), { 'head.ry': -.5 }, 's'],
        [b(13), { 'head.ry': .3, 'armR.rz': -.2, 'armR.rx': -.3, 'rider.crouch': .25, 'upper.rx': 0, 'torso.rx': .12 }, 'o'],
        [b(13.5), { 'armR.rx': -1.5, 'armR.rz': -.3, 'head.ry': .1 }, 'b'], [b(14.25), {}, 's'],
        [b(14.5), { 'armR.rx': -.4, 'armL.rx': -2.0, 'armL.rz': -.1, 'head.rx': -.2, 'head.ry': .35 }, 'b'], [b(15.25), {}, 's'],
        [b(15.5), { 'armL.rx': -.8, 'armL.rz': .6, 'armR.rz': -.6, 'armR.rx': -.1, 'head.rz': .3, 'head.rx': 0, 'head.ry': .2, 'torso.rx': -.05 }, 'b'],
        [b(16), Object.assign({}, LIGHT, { 'head.rz': 0, 'armR.rz': -.2, 'torso.rx': .1 }), 'x'], [b(16.5), { 'fx.glow': 1.4, 'head.rx': -.25 }, 'o'], [b(17), PANIC, 'o'],
        [b(17.5), { 'rider.py': 0, 'rider.crouch': .5, 'armL.rx': .4, 'armL.rz': .1, 'torso.rx': .3, 'head.rx': .1, 'armR.rz': -.4, 'armR.rx': -.2, 'upper.rx': 0, 'head.ry': .3 }, 'i'],
        [b(18), { 'armL.rx': -1.6, 'armL.rz': .2, 'rider.crouch': .4, 'torso.rx': .3, 'fx.glow': 2 }, 'b'],
        [b(18.5), { 'armR.rx': -2.5, 'armR.rz': .4, 'head.rx': .35, 'rider.crouch': .8, 'armL.rx': -1.1, 'fx.glow': .8 }, 'o'], [b(19), { 'armR.rx': -1.6, 'head.rx': 0, 'head.ry': .45, 'rider.crouch': .4 }, 's'],
        [b(19.5), { 'head.rz': .28, 'armR.rx': -.3, 'armR.rz': 0, 'armL.rx': -.6, 'rider.crouch': .2, 'torso.rx': .05, 'fx.glow': .2 }, 'b'], [1, {}, 's']]),
        { 'demo.px': fnk(t => ramp(t, b(7), b(9)) * 4 * (1 - ramp(t, b(19), 1)) + R * Math.sin(th(t)), 320), 'demo.pz': fnk(t => R * (Math.cos(th(t)) - 1), 320),
          'demo.ry': turn(b(9), b(13), TAU, 's') });
      plus(tr, 'upper.rz', t => .07 * Math.sin(t * L * 4 * TAU) * bump(t, b(16.75), b(17.5)), 320);
      return { name: 'Out of the Goblin Engineer', len: L, q: 'bar', mouthOpen: 4, tr,
        ev: [[0, 'mouth_rise'], [b(3), 'mouth_part'], [b(4), 'mouth_open'], [b(6), 'mouth_out'], [b(8), 'glyph'], [b(9), 'mouth_close'], [b(10), 'grind_on', 'wire'], [b(13), 'grind_off'],
          [b(16.5), 'element'], [b(18), 'summon', 'Burrow Mole'], [b(18.02), 'land', 'heavy']],
        line: "Every seal in here's rigged. You'll hear a bell before you lose a finger. Probably.",
        note: 'The Goblin Engineer\'s mouth opens and Rook is dragged out crouched round his bomb, peeking left and right. He pops up, looks about twice, and rides one quick circle of the ring paying out wire from the spool, then stops in front of you: points at the ring (every seal is rigged), holds up his bomb hand and counts his fingers, shrugs (probably). Then he lights the bomb on a helmet candle, panics, lobs it at the ground, and ducks with his arm over his pot as the Burrow Mole bursts up where it hit. He peeks out and grins.' }; },
    select_pose: { name: 'Picked', len: 8, loop: true, q: 'bar',
      tr: { 'lift.py': osc(.8, 2, 0), 'rider.crouch': { k: [[0, .3]], o: [[-.08, 16, 0, 2]] }, 'torso.rx': .12, 'upper.ry': { k: [[0, .25]], o: [[.05, 1, 0]] },
        'head.ry': { k: [[0, .45]], o: [[.08, 2, .2]] }, 'head.rz': { k: [[0, .15]], o: [[.06, 2, 0]] }, 'head.rx': -.08,
        'armL.rx': [[0, -1.4], [.47, -1.4], [.5, -1.95, 'o'], [.56, -1.4, 'b'], [1, -1.4]], 'armL.rz': .1, 'armR.rz': -.5, 'armR.rx': .3, 'armR.ry': osc(.25, 4, 0) },
      note: 'Three-quarter to you, hunched and grinning with his head cocked, the frost bomb held up by his goggles like a prize, the spool hand on his hip. Knees bounce on the half beats; on beat five he flips the bomb a little and catches it.' },
    summon_in: { name: 'Lights it, lobs it, ducks', len: 2, q: 'beat',
      tr: seq([[0, {}], [.2, { 'armL.rx': -2.6, 'armL.rz': -.35, 'head.rx': -.2, 'rider.crouch': .2 }, 'o'], [.35, { 'armL.rx': .5, 'armL.rz': .1, 'rider.crouch': .5, 'torso.rx': .25, 'head.rx': .1, 'fx.glow': 1 }, 's'],
        [.5, { 'armL.rx': -1.7, 'armL.rz': .2, 'torso.rx': .3, 'rider.crouch': .4, 'fx.glow': 1.8 }, 'b'], [.62, { 'armR.rx': -2.5, 'armR.rz': .4, 'head.rx': .35, 'rider.crouch': .75, 'armL.rx': -1.2, 'fx.glow': .8 }, 'o'],
        [.85, { 'armR.rx': -1.6, 'head.rx': 0, 'head.ry': .4, 'rider.crouch': .4 }, 's'], [1, {}, 's']]),
      ev: [[.2, 'glyph'], [.5, 'summon']], note: 'Bomb up to a helmet candle, a wind-up, and an underhand lob on the beat; then he ducks with his arm over the pot and peeks out at what came up.' },
    victory: S => { const L = 8, b = n => n / L;
      const tr = merge(seq([[0, {}], [b(.75), { 'rider.crouch': .7 }, 'i'],
        [b(1), { 'rider.py': 3, 'rider.crouch': -.1, 'armL.rx': -2.7, 'armR.rx': -2.7, 'armL.rz': .4, 'armR.rz': -.4, 'head.rx': -.35, 'lift.py': 2, 'fx.glow': 1.5 }, 'o'],
        [b(4.5), { 'rider.py': 1, 'armL.rx': -2.5, 'armR.rx': -2.5, 'lift.py': 2, 'fx.glow': .8 }, 's'],
        [b(5), { 'rider.py': 0, 'armL.rx': -1.7, 'armR.rx': -1.7, 'armL.rz': .1, 'armR.rz': -.1, 'armL.ry': .5, 'armR.ry': -.5, 'head.rx': .1, 'head.ry': .3, 'lift.py': 1, 'fx.glow': .4 }, 's'],
        [b(6.5), { 'head.rz': .3 }, 's'], [1, {}, 's']]), { 'demo.ry': turn(b(2), b(4), -TAU) });
      plus(tr, 'rider.py', t => 2.2 * Math.abs(Math.sin(t * L * PI)) * bump(t, b(1.5), b(4.5)), 256);
      plus(tr, 'armL.ry', t => .25 * Math.sin(t * L * 4 * TAU) * bump(t, b(5), b(7.5)), 256); plus(tr, 'armR.ry', t => -.25 * Math.sin(t * L * 4 * TAU) * bump(t, b(5), b(7.5)), 256);
      return { name: 'Victory: all ten fingers', len: L, q: 'bar', tr, ev: [[b(1), 'victory'], [b(5), 'glyph']],
        note: 'A leap with bomb and spool flung up over his head, a hopping jig on every beat while the card spins him round, then he holds out both hands to you and wiggles every finger: still all there.' }; },
    defeat: { name: 'Defeat: the fuse goes out', len: 8, q: 'bar',
      tr: seq([[0, {}], [.1, { 'upper.rx': -.3, 'head.rx': -.4, 'board.rx': .25, 'lift.px': -2, 'armL.rz': .8, 'fx.dim': .3 }, 'o'],
        [.3, { 'rider.crouch': 1.1, 'upper.rx': .32, 'head.rx': .5, 'armL.rz': .05, 'armL.rx': -.9, 'armR.rx': -.5, 'armR.rz': .1, 'board.rx': -.06, 'lift.px': 0, 'lift.py': -4, 'fx.dim': .55, 'fx.trail': -1 }, 's'],
        [.5, { 'head.ry': .4, 'head.rx': .4 }, 's'], [.5625, { 'head.ry': 0, 'armL.rx': -.6 }, 'o'], [.8, { 'head.rx': .45, 'lift.py': -7, 'lift.rz': -.06, 'fx.dim': .75 }, 's'],
        [1, { 'rider.crouch': 1.1, 'upper.rx': .32, 'head.rx': .45, 'armL.rx': -.6, 'armL.rz': .05, 'armR.rx': -.5, 'armR.rz': .1, 'lift.py': -7.5, 'lift.rz': -.06, 'fx.dim': .8, 'fx.trail': -1 }, 's']]),
      ev: [[.05, 'ko'], [.1, 'defeat']], note: 'Knocked back with the bomb flung out wide, he sinks to his knees on the sinking card, cradling it. One last twitchy look at the bomb, then the head drops. The candles dim. He stays on the card.' },
    meet_talk: { name: 'Talks fast', len: 4, loop: true, q: 'bar',
      tr: { 'lift.py': osc(.4, 1, 0), 'rider.crouch': { k: [[0, .25]], o: [[-.06, 8, 0, 2]] }, 'torso.rx': .1, 'armL.rx': { k: [[0, -1.0]], o: [[.25, 4, 0]] }, 'armL.rz': osc(.1, 2, .25),
        'head.rx': osc(.08, 8, .1), 'head.ry': { k: [[0, .3]], o: [[.15, 2, 0]] }, 'head.rz': osc(.05, 4, .3), 'armR.ry': osc(.3, 4, .5), 'armR.rx': -.3 },
      note: 'Talks too fast: jabbing the bomb at you on every beat, the head bobbing twice a beat, the spool hand fiddling.' },
    hit_heavy: { name: 'Hit, heavy (juggles the bomb)', len: 1.5, q: 'now', add: true,
      tr: seq([[0, {}], [.12, { 'upper.rx': -.45, 'head.rx': -.45, 'rider.crouch': .5, 'armL.rz': 1.4, 'armL.rx': -.3, 'armR.rz': -1.3, 'board.rx': .45, 'board.ry': .35, 'lift.px': -2.8, 'lift.rx': .25, 'fx.dim': .5 }, 'o'],
        [.333, { 'armL.rz': .3, 'armL.rx': -1.8, 'head.rx': -.2, 'upper.rx': .1 }, 'o'], [.45, { 'armL.rx': -.7, 'armL.rz': .6, 'head.rx': .3 }, 'o'],
        [.667, { 'armL.rx': -1.4, 'armL.rz': 0, 'armR.rx': -1.3, 'armR.rz': .5, 'head.rx': .4, 'rider.crouch': .7, 'board.rx': -.2, 'board.ry': -.1, 'lift.px': -.5, 'lift.rx': 0, 'fx.dim': .2 }, 'b'],
        [.85, { 'rider.crouch': .3, 'upper.rx': .15, 'head.rx': .1, 'board.rx': .05, 'board.ry': 0, 'lift.px': 0, 'armR.rz': .2 }, 's'], [1, {}, 'e']]),
      ev: [[.05, 'hit', 'heavy']], note: 'Blown back, the bomb flies out of his hand; he fumbles it once, twice, and clutches it to his chest with both hands on the beat. A long relieved slump.' },
    wire_pin: { name: 'Pins the wire (on landing)', len: .75, q: 'now', add: true,       // 5 Dec: the Wire Engineer lays a tripwire where he lands; additive, so the landing and the ride never wait for it
      tr: seq([[0, {}], [.22, { 'rider.crouch': .45, 'torso.rx': .3, 'armR.rx': .9, 'armR.rz': -.35, 'head.rx': .35, 'head.ry': .25 }, 'o'],
        [.4, { 'rider.crouch': .5, 'torso.rx': .32, 'armR.rx': 1.05, 'armR.rz': -.2, 'head.rx': .4, 'head.ry': .3, 'fx.glow': .8 }, 'b'],
        [.65, { 'rider.crouch': .1, 'torso.rx': .05, 'armR.rx': -.4, 'armR.rz': -.6, 'head.rx': -.1, 'head.ry': -.2 }, 'o'], [1, {}, 's']]),
      ev: [[.4, 'trick', 'wire']], note: 'He touches down, ducks, and jabs the spool hand at the sand: the copper wire snaps tight on the ground with a spark. Then he flicks the hand up, grinning. All in under a beat, on top of the landing.' },
    // ---- shared moves he does his own way
    cruise: { name: 'Cruise (double-time knees)', len: 2, loop: true, q: 'beat', mood: true,
      tr: { 'lift.py': osc(.5, 1, 0), 'lift.rz': osc(.015, 1, .1), 'rider.crouch': { k: [[0, .45]], o: [[-.12, 4, 0, 2]] }, 'torso.rx': .25, 'head.rx': -.12, 'head.ry': osc(.2, 1, 0), 'head.rz': osc(.04, 4, .2),
        'armL.rx': { k: [[0, -.7]], o: [[.08, 2, 0]] }, 'armL.rz': .25, 'armR.rz': { k: [[0, -.5]], o: [[.08, 2, .5]] }, 'armR.rx': -.2, 'fx.trail': .6 },
      note: 'Hunched low and quick, knees pumping twice a beat, the bomb held forward like a lantern and the spool arm out for balance.' },
    land_heavy: { name: 'Land, heavy (dropped toolbox)', len: 1.5, unit: 'beat', q: 'now',
      tr: seq([[0, { 'demo.py': 8 }], [.1, { 'rider.crouch': 1.15, 'torso.rx': .6, 'head.rx': .35, 'armL.rz': 1.0, 'armR.rz': -1.0, 'armL.rx': -.4, 'board.rz': -.08, 'lift.py': -2.6, 'demo.py': 0, 'fx.glow': .8 }, 'i'],
        [.333, { 'rider.crouch': 1.05, 'head.rx': .45, 'head.rz': .15, 'board.rz': 0, 'fx.glow': 0 }, 's'],
        [.667, { 'rider.crouch': -.15, 'rider.py': 1.8, 'torso.rx': -.05, 'head.rx': -.2, 'head.rz': 0, 'armL.rz': 1.2, 'armR.rz': -1.2, 'armL.rx': -.2, 'lift.py': .5 }, 'o'], [1, {}, 's']]),
      ev: [[.1, 'land', 'heavy']], note: 'He lands like a dropped toolbox: folded flat, arms out, dazed for a half beat. Then he springs straight up with a little hop, arms out: fine, fine.' },
    kickflip: (S, base) => Object.assign({}, base, { name: 'Kickflip (holds his pot on)',
      tr: merge(base.tr, { 'armR.rx': [[0, 0], [.1, -.8], [.3, -2.6, 'o'], [.75, -2.5], [.88, -.6, 's'], [1, 0, 's']], 'armR.rz': [[0, 0], [.3, .4, 'o'], [.75, .35], [.9, -.2], [1, 0]],
        'head.rx': [[0, 0], [.35, .45], [.75, .4], [.9, 0], [1, 0]], 'head.rz': [[0, 0], [.86, 0], [.94, .25, 'o'], [1, 0, 's']] }),
      note: 'The card flicks round under him while he clamps his pot helmet on with the spool hand and stares down at it; a cackle and a head tilt on the catch.' }),
    stun: { name: 'Stunned (keeps the bomb high)', len: 4, loop: true, q: 'now',
      tr: { 'board.rx': osc(.32, 4, 0), 'board.rz': osc(.18, 3, .2), 'board.ry': osc(.15, 2, .5), 'lift.py': { k: [[0, -1.2]], o: [[.8, 4, 0, 1]] }, 'rider.crouch': { k: [[0, .7]], o: [[.1, 8, 0]] },
        'upper.rz': osc(.15, 4, .3), 'upper.rx': osc(-.12, 4, .1), 'armL.rx': { k: [[0, -2.4]], o: [[.2, 4, 0]] }, 'armL.rz': .3, 'armR.rz': { k: [[0, -1.4]], o: [[.7, 8, 0]] },
        'head.ry': osc(.5, 4, 0), 'head.rx': -.2, 'fx.dim': .3, 'fx.trail': -.4 },
      note: 'The card bucks and wobbles; he windmills the spool arm twice as fast as anyone else, but keeps the frost bomb held high over his head, well away from the card.' }
  }
});
})(typeof window !== 'undefined' ? window : globalThis);
