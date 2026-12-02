// ---------- Motion cast: Thrum, the Storm That Keeps Time (Stormglass Flats secret duelist, Lightning). DESIGN ONLY. Parts: card trail legs torso pend armL armR head.
// How it moves: metronomic. Every move lands dead on the beat and nothing moves between beats that does not have to: a sharp tick down on the
// beat, a slow rise after, holds in between. Huge and heavy, but exact. It counts in threes (its line: "One, two, three"). Its forearms are
// drums: DR() brings them together in front of the belly to be struck. The copper pendulum on its chest (pend) is the heart of it: the engine
// swings every pend by .35 sin(PI * beat); in bar-quantised clips this file cancels that and drives the pendulum itself, so its swing peaks
// exactly on every beat, stops dead when Thrum listens for the missing beat, and stops for good when it is beaten. Tempo 118/126/108: snap.
(function (G) {
'use strict';
const M = G.DSMotion, { poses, merge, osc, TAU, PI } = M;
const B = (b, L) => b / L;
const circle = (b0, b1, L, R, dir) => { const px = [[0, 0], [b0 / L, 0]], pz = [[0, 0], [b0 / L, 0]], ry = [[0, 0], [b0 / L, 0]], N = 12;
  for (let i = 1; i <= N; i++) { const u = i / N, s = u * u * (3 - 2 * u), th = TAU * s, t = (b0 + (b1 - b0) * u) / L;
    px.push([t, R * Math.sin(th), 'l']); pz.push([t, dir * R * (1 - Math.cos(th)), 'l']); ry.push([t, -dir * th, 'l']); }
  px.push([1, 0]); pz.push([1, 0]); ry.push([1, -dir * TAU]); return { 'demo.px': px, 'demo.pz': pz, 'demo.ry': ry }; };
const ENG = b => .35 * Math.sin(PI * b);                         // what the engine's own pendulum adds at beat b (clip started on a bar line)
const TICK = b => .45 * Math.cos(PI * b);                        // our swing: a full swing each beat, its peak on the beat
const pk = (L, fn, n) => { n = n || 8; const k = []; for (let i = 0; i <= L * n; i++) { const b = i / n; k.push([b / L, Math.round(fn(b) * 1e4) / 1e4, 'l']); } return k; };
const ramp = (b, a0, a1, b0, b1) => b <= a0 || b >= b1 ? 0 : b < a1 ? (b - a0) / (a1 - a0) : b <= b0 ? 1 : (b1 - b) / (b1 - b0);
// one-shots: our tick fades in over the first beat and out over the last, so the clip starts and ends at rest
const pendShot = (L, extra) => pk(L, b => ramp(b, 0, 1, L - 1, L) * (TICK(b) - ENG(b)) + (extra ? extra(b) : 0));
// the knees: a sharp tick down on every beat, a slow rise, a hold
const ticks = (L, base, dip) => { const k = [[0, base + dip]]; for (let i = 0; i < L; i++) k.push([(i + .18) / L, base, 'o'], [(i + .8) / L, base, 's'], [(i + 1) / L, base + dip, 'i']); return k; };
const DR = (l, r) => ({ 'armL.rx': l, 'armL.rz': -.3, 'armR.rx': r, 'armR.rz': .3 });      // the drum forearms brought together in front
const MEET = 'One, two, three. One, two, three. You came in on the off-beat. Let\'s fix that.';
const L8 = 8, L3 = 3, L24 = 24;
M.cast('thrum', {
  name: 'Thrum', about: 'Metronomic: every move ticks down dead on the beat and holds; huge and heavy but exact, counting in threes, the pendulum peaking on every beat.',
  style: { w: .95, snap: .9, float: .45, flair: .4, bounce: .9, lean: .4, tuck: .3, arms: 'wide', spin: 1, el: 'Lightning', glow: 0x8fe0ff, accent: 0xb87333 },
  clips: {
    idle: S => ({ len: 4, loop: true, q: 'bar', mood: true, name: 'Idle, keeping time',
      tr: { 'lift.py': osc(.5, 1, 0), 'rider.crouch': ticks(4, .18, .12), 'upper.rx': { k: [[0, .04]], o: [[-.02, 4, 0, 2]] },
        'head.rz': osc(.06, 2, 0, 3), 'head.rx': osc(-.04, 4, .05, 2),
        'armL.rx': { k: [[0, -.25]], o: [[-.06, 4, .04, 2]] }, 'armR.rx': { k: [[0, -.2]], o: [[-.06, 4, .04, 2]] }, 'armL.rz': .1, 'armR.rz': -.1,
        'torso.sx': osc(.02, 1, 0), 'torso.sz': osc(.02, 1, 0), 'pend.rz': pk(4, b => TICK(b) - ENG(b)),
        'fx.glow': { k: [[0, .15]], o: [[-.5, 1, 0, 2]] } },
      note: 'It stands and keeps time: the knees tick down sharply on every beat and rise slowly, the glass mask tilts left, right, left like a metronome, the pendulum on its chest swings to the end of its arc exactly on each beat, and the cloud body swells and the crown sparks on every downbeat.' }),
    fidget_a: { name: 'Drums the count in threes', len: L8, q: 'bar',
      tr: merge(poses([[0, {}], [B(.75, L8), { ...DR(-1.1, -1.1), 'rider.crouch': .2, 'head.rx': .15 }, 's'],
        ...[1, 2, 3, 4, 5, 6].flatMap(h => { const one = h === 1 || h === 4, two = h === 2 || h === 5, tz = h % 2 ? .08 : -.08;
          const lift = one ? DR(-1.5, -1.5) : two ? DR(-1.55, -1.05) : DR(-1.05, -1.55), hit = one ? DR(-.95, -.95) : two ? DR(-.95, -1.05) : DR(-1.05, -.95);
          return [[B(h - .45, L8), { ...lift, 'rider.crouch': one ? .1 : .18, 'head.rx': .1, 'head.rz': -tz * .5 }, 'o'],
            [B(h, L8), { ...hit, 'rider.crouch': one ? .38 : .26, 'head.rx': one ? .25 : .15, 'head.rz': tz, 'upper.rx': one ? .08 : .03, 'fx.glow': one ? .8 : .35 }, 'i']]; }),
        [B(6.5, L8), { 'armL.rz': 2.5, 'armR.rz': -2.5, 'armL.rx': -.3, 'armR.rx': -.3, 'head.rx': -.4, 'upper.rx': -.15, 'rider.crouch': 0, 'fx.glow': 1 }, 'o'],
        [B(7, L8), { 'armL.rz': 2.6, 'armR.rz': -2.6, 'armL.rx': -.25, 'armR.rx': -.25, 'head.rx': -.5, 'upper.rx': -.2, 'rider.crouch': .3, 'torso.sx': .06, 'torso.sz': .06, 'fx.glow': 2 }, 'i'],
        [B(7.5, L8), { 'armL.rz': .6, 'armR.rz': -.6, 'head.rx': 0, 'rider.crouch': .15, 'fx.glow': .6 }, 's'], [1, {}, 's']]),
        { 'pend.rz': pendShot(L8) }),
      ev: [[B(1, L8), 'glyph'], [B(4, L8), 'glyph'], [B(7, L8), 'element']],
      note: 'It brings its drum forearms together and drums the count: ONE (both), two (left), three (right), ONE, two, three, the knees and the mask nodding with every stroke while the pendulum swings. On seven it throws both arms up and lightning answers out of the storm, the cloud body swelling.' },
    fidget_b: { name: 'Stops the pendulum, listens for the missing beat', len: L8, q: 'bar',
      tr: merge(poses([[0, {}], [B(1, L8), { 'armL.rx': -1.0, 'armL.rz': -.55, 'head.rx': .3, 'rider.crouch': .25 }, 's'],
        [B(2, L8), { 'armL.rx': -1.0, 'armL.rz': -.55, 'head.rx': .05, 'head.rz': .25, 'head.ry': .35, 'upper.ry': .1, 'rider.crouch': .22, 'fx.dim': .2 }, 's'],
        [B(3, L8), { 'armL.rx': -1.0, 'armL.rz': -.55, 'head.rx': .05, 'head.rz': -.15, 'head.ry': -.3, 'upper.ry': -.08, 'rider.crouch': .22, 'fx.dim': .25 }, 's'],
        [B(4, L8), { 'armL.rx': -1.0, 'armL.rz': -.55, 'head.rx': -.05, 'rider.crouch': .2, 'fx.dim': .25 }, 'o'],
        [B(4.5, L8), { 'armL.rx': -.6, 'armL.rz': .3, 'head.rx': -.05, 'rider.crouch': .3 }, 'o'],
        [B(5, L8), { 'armL.rx': -.4, 'armL.rz': .3, 'upper.rx': -.08, 'head.rx': -.25, 'rider.crouch': .1, 'torso.sx': .05, 'torso.sz': .05, 'fx.glow': 1.6 }, 'o'],
        [B(6, L8), { 'upper.rx': .05, 'head.rx': .1, 'rider.crouch': .32, 'fx.glow': .5 }, 'i'],
        [B(7, L8), { 'rider.crouch': .28, 'head.rx': .08 }, 'i'], [1, {}, 'i']]),
        { 'pend.rz': pk(L8, b => ramp(b, 1, 1.5, 4.5, 4.62) * (-.3 - ENG(b)) + (b > 4.5 ? .35 * Math.exp(-.7 * (b - 4.5)) * Math.sin(PI * b) : 0)) }),
      ev: [[B(4.5, L8), 'glyph'], [B(5, L8), 'element']],
      note: 'It puts one drum hand over its chest and stops the pendulum dead, then cocks its mask one way and the other, listening hard for the one beat the storm misses. Nothing. On the and of four it lets go with a flick, the pendulum swings wide, the crown sparks and the ticking starts again.' },
    taunt: { name: 'Tsk, off the beat', len: 2, q: 'beat',
      tr: poses([[0, {}], [.12, { 'armL.rx': -2.3, 'armL.rz': .1, 'head.rz': -.1, 'rider.crouch': .15 }, 'o'],
        [.25, { 'armL.rx': -2.35, 'armL.rz': .4, 'head.rz': .1, 'head.ry': .15, 'rider.crouch': .2 }, 'o'],
        [.5, { 'armL.rx': -2.35, 'armL.rz': -.25, 'head.rz': -.12, 'head.ry': .15, 'rider.crouch': .2, 'fx.glow': .6 }, 'o'],
        [.75, { 'armL.rx': -2.3, 'armL.rz': .4, 'head.rz': .12, 'head.ry': .15, 'rider.crouch': .28, 'fx.glow': 1 }, 'o'],
        [.9, { 'armL.rx': -.6, 'armL.rz': .1, 'rider.crouch': .1 }, 's'], [1, {}, 's']]),
      ev: [[.25, 'taunt']], note: 'It raises one forearm and wags it side to side like a metronome arm, tick, tock, tick, on the half beats, the glass mask tilting against it: tsk, you are off the beat.' },
    signature: { name: 'The Downbeat (signature: a tre flip struck down like a gavel)', len: L3, unit: 'sim', q: 'now', grp: 'Specials',
      tr: merge(poses([[0, { 'rider.crouch': .9, 'torso.rx': .3, 'armL.rx': -.4, 'armR.rx': -.4 }],
        [B(.5, L3), { 'rider.py': 2.5, 'rider.crouch': -.15, 'armL.rz': 1.6, 'armR.rz': -1.6, 'demo.py': 7, 'fx.glow': .8 }, 'o'],
        [B(1.25, L3), { 'rider.py': 7, 'board.py': 3, 'rider.crouch': .1, 'armL.rz': 2.8, 'armR.rz': -2.8, 'armL.rx': -.3, 'armR.rx': -.3, 'head.rx': -.35, 'upper.rx': -.1, 'torso.sx': .06, 'torso.sz': .06, 'demo.py': 26, 'fx.glow': 1.4, 'fx.trail': 2 }, 'o'],
        [B(1.5, L3), { 'rider.py': 7, 'board.py': 3, 'rider.crouch': .7, ...DR(-1.2, -1.2), 'armL.rz': -.2, 'armR.rz': .2, 'upper.rx': .15, 'head.rx': .35, 'demo.py': 27, 'fx.glow': 2, 'fx.trail': 2 }, 'i'],
        [B(2, L3), { 'rider.py': 4.5, 'board.py': 1.5, 'rider.crouch': .5, ...DR(-.9, -.9), 'upper.rx': .08, 'demo.py': 16, 'fx.glow': 1.3 }, 's'],
        [B(2.5, L3), { 'rider.crouch': 1.0, 'torso.rx': .2, 'upper.rx': .1, 'lift.py': -2.5, 'torso.sx': .06, 'torso.sz': .06, 'demo.py': 0, 'fx.glow': 1.6 }, 'i'],
        [B(2.75, L3), { 'rider.crouch': .6, 'lift.py': -1 }, 'o'], [1, {}, 'e']]),
        { 'board.rx': [[0, 0], [B(.5, L3), 0], [B(2.25, L3), -TAU, 'x'], [1, -TAU]], 'board.ry': [[0, 0], [B(.5, L3), 0], [B(2.25, L3), TAU, 'x'], [1, TAU]],
          'pend.rz': [[0, 0], [B(1.5, L3), 0], [B(1.6, L3), .7, 'o'], [B(2, L3), -.5, 's'], [B(2.5, L3), .3, 's'], [1, 0, 's']] }),
      ev: [[B(.5, L3), 'pop'], [B(.55, L3), 'trick', 'The Downbeat'], [B(1.5, L3), 'element'], [B(1.5, L3), 'glyph'], [B(2.5, L3), 'land', 'special'], [B(2.5, L3), 'element']],
      note: 'It rises with both drum arms climbing high over the crown; at the top, dead on the beat, it brings them crashing down onto each other like a gavel and the sky answers with lightning, while the card under it pops a 360 flip, spinning and flipping at once. It lands on the next downbeat with the whole storm behind it.' },
    story_entrance: { name: 'Out of the Storm Mask, counting you in', len: L24, q: 'bar', mouthOpen: 4,
      tr: merge(poses([[0, { 'rider.crouch': 1, 'upper.rx': .2, 'head.rx': .55, 'armL.rx': -.6, 'armR.rx': -.6, 'armL.rz': -.2, 'armR.rz': .2, 'fx.dim': .5 }],
        [B(4, L24), { 'rider.crouch': 1, 'upper.rx': .2, 'head.rx': .55, 'armL.rx': -.6, 'armR.rx': -.6, 'armL.rz': -.2, 'armR.rz': .2, 'fx.dim': .25, 'fx.glow': .4 }, 's'],
        [B(5, L24), { 'rider.crouch': .9, 'upper.rx': .15, 'head.rx': -.1, 'armL.rx': -.6, 'armR.rx': -.6, 'armL.rz': -.2, 'armR.rz': .2, 'fx.glow': 1 }, 'o'],
        [B(6.5, L24), { 'rider.crouch': .2, 'upper.rx': -.1, 'head.rx': -.25, 'armL.rz': 1.2, 'armR.rz': -1.2, 'armL.rx': -.3, 'armR.rx': -.3, 'torso.sx': .06, 'torso.sz': .06, 'fx.glow': 1.2 }, 's'],
        [B(7, L24), { 'rider.crouch': -.1, 'armL.rz': 2.6, 'armR.rz': -2.6, 'armL.rx': -.2, 'armR.rx': -.2, 'head.rx': -.4, 'upper.rx': -.2, 'torso.sx': .08, 'torso.sz': .08, 'fx.glow': 2 }, 'o'],
        [B(8, L24), { 'rider.crouch': .35, 'armL.rz': .5, 'armR.rz': -.5, 'armL.rx': -.4, 'armR.rx': -.4, 'fx.glow': .8 }, 's'],
        ...[9, 10, 11].flatMap(b => [[B(b - .8, L24), { 'rider.crouch': .25, 'armL.rx': b % 2 ? -.2 : -.6, 'armR.rx': b % 2 ? -.6 : -.2, 'armL.rz': .3, 'armR.rz': -.3, 'head.ry': .35, 'lift.rx': .15, 'fx.trail': 1.2 }, 'o'],
          [B(b, L24), { 'rider.crouch': .45, 'upper.rx': .1, 'armL.rx': b % 2 ? -.6 : -.2, 'armR.rx': b % 2 ? -.2 : -.6, 'armL.rz': .3, 'armR.rz': -.3, 'head.ry': .35, 'lift.rx': .15, 'fx.trail': 1.2, 'fx.glow': .5 }, 'i']]),
        [B(12, L24), { 'rider.crouch': .8, 'upper.rx': .1, 'armL.rz': .5, 'armR.rz': -.5, 'lift.py': -2, 'fx.glow': 1.2 }, 'i'],
        [B(12.5, L24), { 'rider.crouch': .3, 'armL.rz': .2, 'armR.rz': -.2 }, 'o'],
        [B(13, L24), { 'armL.rx': -1.0, 'armL.rz': 0, 'rider.crouch': .35, 'head.rx': .2, 'fx.glow': .7 }, 'o'],
        [B(14, L24), { 'armL.rx': -1.1, 'armL.rz': .9, 'rider.crouch': .25, 'head.rx': .05, 'head.rz': .08 }, 'o'],
        [B(15, L24), { 'armL.rx': -1.9, 'armL.rz': .3, 'rider.crouch': .25, 'head.rx': 0, 'head.rz': -.08 }, 'o'],
        [B(16, L24), { 'armL.rx': -1.0, 'armL.rz': 0, 'rider.crouch': .35, 'head.rx': .2, 'fx.glow': .7 }, 'o'],
        [B(17, L24), { 'armL.rx': -1.1, 'armL.rz': .9, 'rider.crouch': .25, 'head.rx': .05, 'head.rz': .08 }, 'o'],
        [B(17.5, L24), { 'armL.rx': -1.55, 'armL.rz': .1, 'upper.ry': .1, 'head.ry': .15, 'head.rz': .15, 'rider.crouch': .3, 'fx.glow': 1 }, 'b'],
        [B(18.5, L24), { 'armL.rx': -1.5, 'armL.rz': .1, 'upper.ry': .1, 'head.ry': .1, 'head.rz': .12, 'rider.crouch': .25, 'fx.glow': .6 }, 's'],
        [B(19, L24), { 'armL.rx': -1.3, 'armL.rz': -.5, 'upper.ry': -.2, 'rider.crouch': .35, 'fx.glow': 1.5 }, 'o'],
        [B(20, L24), { ...DR(-.95, -.95), 'rider.crouch': .45, 'head.rx': .2, 'fx.glow': 1.6 }, 'i'],
        [B(21, L24), { 'armR.rz': -2.9, 'armR.rx': -.2, 'armL.rz': .3, 'head.rx': -.4, 'rider.crouch': .05, 'fx.glow': 2 }, 'o'],
        [B(22, L24), { 'rider.crouch': .7, 'lift.py': -1.5, 'upper.rz': .12, 'head.rz': -.1, 'armL.rz': .6, 'armR.rz': -.6, 'fx.glow': 1.4 }, 'i'],
        [B(22.5, L24), { 'rider.crouch': .4, 'upper.rz': -.1, 'armL.rz': .4, 'armR.rz': -.4, 'fx.glow': .8 }, 'o'],
        [B(23.25, L24), { 'rider.crouch': .2 }, 's'], [1, {}, 's']]),
        circle(8, 12, L24, 16, 1),
        { 'pend.rz': pk(L24, b => (b > 19 ? .55 * Math.exp(-.9 * (b - 19)) * Math.sin(PI * (b - 19)) : 0) * ramp(b, 19, 19.2, 23, 24)) }),
      ev: [[0, 'mouth_rise'], [B(4, L24), 'mouth_open'], [B(5.5, L24), 'mouth_out'], [B(7, L24), 'element'], [B(12, L24), 'land', 'heavy'],
        [B(13, L24), 'glyph'], [B(16, L24), 'glyph'], [B(17.5, L24), 'taunt'],
        [B(19, L24), 'summon', 'Pendulum Mantis'], [B(20, L24), 'summon', 'Drumskin Toad'], [B(21, L24), 'summon', 'Rod Heron'], [B(21, L24), 'element'], [B(22, L24), 'summon', 'Metronome Crab']],
      line: MEET,
      note: 'Inside the Storm Mask only the pendulum moves, ticking the bar in. The mask opens on four; Thrum lifts its head, the cloud body builds and on seven both arms go up and lightning strikes its crown. It marches a slow circle round you, one heavy tick per beat, and stops with a thud. Then it conducts at you in three: down, out, up, down, out, and points at you on the and, the off-beat, head cocked. And it fixes it: four summons, one per beat. The Pendulum Mantis swung out of its arm like a pendulum; the Drumskin Toad struck off the drums; the Rod Heron called down by a lightning-rod arm with a bolt; the Metronome Crab stamped out of the card.' },
    select_pose: { name: 'Picked: the baton raised', len: L8, loop: true, q: 'bar',
      tr: { 'lift.py': osc(.6, 2, 0), 'rider.crouch': ticks(8, .15, .08), 'upper.ry': { k: [[0, .3]], o: [[.04, 1, 0]] }, 'head.ry': { k: [[0, .35]], o: [[.05, 1, .2]] },
        'head.rz': osc(.05, 4, 0, 3), 'head.rx': -.05, 'armL.rx': { k: [[0, -2.0]], o: [[.12, 8, 0, 2]] }, 'armL.rz': .3, 'armR.rx': -.9, 'armR.rz': -.3,
        'torso.sx': osc(.025, 2, 0), 'torso.sz': osc(.025, 2, 0), 'pend.rz': pk(8, b => TICK(b) - ENG(b)), 'fx.glow': { k: [[0, .4]], o: [[-.5, 2, 0, 2]] } },
      note: 'Three-quarter to you like a conductor before the downbeat: one drum arm raised and twitching on the beat, the other ready, the mask ticking side to side, the pendulum swinging and the crown sparking every bar.' },
    summon_in: { name: 'Strikes the summon off the drum', len: 2, q: 'beat',
      tr: poses([[0, {}], [.25, { ...DR(-1.6, -1.0), 'rider.crouch': .1, 'upper.ry': .15, 'head.rx': -.1 }, 'o'],
        [.5, { ...DR(-.95, -1.0), 'rider.crouch': .45, 'upper.ry': .1, 'head.rx': .2, 'torso.sx': .05, 'torso.sz': .05, 'fx.glow': 2 }, 'i'],
        [.7, { ...DR(-.9, -.9), 'rider.crouch': .25, 'fx.glow': .8 }, 's'], [1, {}, 's']]),
      ev: [[.5, 'summon'], [.5, 'element']], note: 'It lifts one drum arm and brings it down on the other exactly on the beat: the boom of the drum is the summon arriving.' },
    victory: { name: 'Victory: conducts the storm', len: L8, q: 'bar',
      tr: merge(poses([[0, {}], [B(.75, L8), { 'armL.rz': 1.0, 'armR.rz': -1.0, 'armL.rx': -.8, 'armR.rx': -.8, 'rider.crouch': .3 }, 's'],
        [B(1, L8), { 'armL.rx': -2.5, 'armR.rx': -2.5, 'armL.rz': .3, 'armR.rz': -.3, 'head.rx': -.3, 'rider.crouch': 0, 'fx.glow': .8 }, 'o'],
        ...[2, 3, 4].flatMap(b => [[B(b, L8), { 'armL.rx': -.9, 'armR.rx': -.9, 'armL.rz': .3, 'armR.rz': -.3, 'head.rx': .15, 'upper.rx': .1, 'rider.crouch': .45, 'torso.sx': .05, 'torso.sz': .05, 'fx.glow': 2 }, 'i'],
          [B(b + .5, L8), b < 4 ? { 'armL.rx': -2.4, 'armR.rx': -2.4, 'armL.rz': .3, 'armR.rz': -.3, 'head.rx': -.3, 'rider.crouch': .05, 'fx.glow': .8 }
            : { 'armL.rz': 1.6, 'armR.rz': -1.6, 'armL.rx': -.4, 'armR.rx': -.4, 'head.rx': -.2, 'rider.crouch': .1, 'fx.glow': 1 }, 'o']]),
        ...[5, 6, 7].flatMap(b => [[B(b, L8), { 'armL.rz': 1.6, 'armR.rz': -1.6, 'armL.rx': -.4, 'armR.rx': -.4, 'head.rx': -.15, 'rider.crouch': .3, 'fx.glow': .6 }, 'i'],
          [B(b + .25, L8), { 'armL.rz': 1.6, 'armR.rz': -1.6, 'armL.rx': -.4, 'armR.rx': -.4, 'head.rx': -.15, 'rider.crouch': .12, 'fx.glow': .5 }, 'o']]),
        [B(7.75, L8), { 'armL.rz': .3, 'armR.rz': -.3, 'rider.crouch': .15 }, 's'], [1, {}, 'i']]),
        { 'demo.ry': [[0, 0], [B(4.75, L8), 0], [B(5, L8), PI / 2, 'o'], [B(5.75, L8), PI / 2], [B(6, L8), PI, 'o'], [B(6.75, L8), PI], [B(7, L8), 1.5 * PI, 'o'], [B(7.75, L8), 1.5 * PI], [1, TAU, 'o']],
          'pend.rz': pendShot(L8) }),
      ev: [[B(2, L8), 'victory'], [B(2, L8), 'element'], [B(3, L8), 'element'], [B(4, L8), 'element']],
      note: 'It raises both arms like a conductor and gives the storm three downbeats, and lightning falls on each one; then it cuts the storm off with both arms flung wide and turns a full circle in four exact quarter turns, one per beat, like the hand of a clock.' },
    defeat: { name: 'Defeat: the pendulum stops', len: L8, q: 'bar',
      tr: merge(poses([[0, {}], [.1, { 'upper.rx': -.15, 'head.rx': -.4, 'board.rx': .2, 'lift.px': -2, 'armL.rz': .8, 'armR.rz': -.8, 'fx.dim': .3 }, 'o'],
        [.3, { 'rider.crouch': 1.15, 'upper.rx': .22, 'head.rx': .6, 'armL.rx': -.3, 'armR.rx': -.3, 'armL.rz': .1, 'armR.rz': -.1, 'board.rx': -.05, 'lift.py': -4, 'fx.dim': .55, 'fx.trail': -1 }, 's'],
        [.6, { 'rider.crouch': 1.18, 'upper.rx': .25, 'head.rx': .7, 'board.rx': 0, 'lift.py': -6, 'fx.dim': .7 }, 's'],
        [1, { 'rider.crouch': 1.2, 'upper.rx': .26, 'head.rx': .75, 'lift.py': -7.5, 'lift.rz': -.05, 'torso.sy': -.04, 'fx.dim': .82, 'fx.trail': -1 }, 's']], { zero: false }),
        { 'pend.rz': pk(L8, b => .6 * Math.exp(-.55 * b) * Math.sin(PI * b) * (b < 6 ? 1 : Math.max(0, 7 - b)) - ENG(b) * Math.min(1, b)) }),
      ev: [[.05, 'ko'], [.1, 'defeat']], note: 'Struck, it rocks back and the pendulum flies; it sinks to one knee on the sinking card, arms hanging, mask bowed, while the pendulum swings slower and slower and then stops. The storm has missed its beat. It stays on the card.' },
    meet_talk: { name: 'Speaks in time', len: 4, loop: true, q: 'bar',
      tr: { 'lift.py': osc(.4, 1, 0), 'rider.crouch': ticks(4, .2, .07), 'head.rx': osc(-.06, 4, .05, 2), 'head.rz': osc(.06, 2, 0, 3),
        'armL.rx': { k: [[0, -1.0]], o: [[.15, 4, 0, 2]] }, 'armL.rz': { k: [[0, .35]], o: [[.15, 2, .25]] }, 'armR.rx': -.3, 'armR.rz': -.1,
        'torso.sx': osc(.02, 1, 0), 'pend.rz': pk(4, b => TICK(b) - ENG(b)), 'fx.glow': { k: [[0, .2]], o: [[-.3, 1, 0, 2]] } },
      note: 'Every word on the beat: the raised drum hand beats time as it speaks, the mask nods on each beat and tilts like a metronome, the pendulum never stops.' },
    hit_heavy: { name: 'Hit, heavy (the pendulum flies)', len: 1.5, q: 'now', add: true,
      tr: poses([[0, {}], [.1, { 'upper.rx': -.18, 'head.rx': -.4, 'head.ry': .25, 'rider.crouch': .45, 'armL.rz': 1.0, 'armR.rz': -1.0, 'board.rx': .3, 'board.ry': .25, 'lift.px': -2, 'torso.sx': .06, 'pend.rz': .7, 'fx.dim': .45 }, 'o'],
        [.35, { 'upper.rx': .08, 'rider.crouch': .6, 'board.rx': -.12, 'pend.rz': -.5, 'torso.sx': -.03, 'fx.dim': .2 }, 's'],
        [.6, { 'rider.crouch': .3, 'pend.rz': .25, 'board.rx': .04, 'head.rz': .1 }, 's'], [.8, { 'pend.rz': -.1 }, 's'], [1, {}, 'e']]),
      ev: [[.05, 'hit', 'heavy']], note: 'The blow jolts the whole cloud body and throws the pendulum to the end of its chain; the card skids and wobbles, the pendulum swings back and forth wildly, and Thrum ticks back into time.' },
    // ---- the shared moves it does its own way
    cruise: S => ({ len: 2, loop: true, q: 'beat', mood: true, name: 'Cruise, marching on the beat',
      tr: { 'lift.py': osc(.4, 1, 0), 'rider.crouch': ticks(2, .25, .12), 'torso.rx': .12, 'head.rz': osc(.05, 1, 0, 3),
        'armL.rx': { k: [[0, -.3]], o: [[.25, 1, .25]] }, 'armR.rx': { k: [[0, -.3]], o: [[-.25, 1, .25]] }, 'armL.rz': .15, 'armR.rz': -.15, 'fx.trail': .5 },
      note: 'It rides like a march: a heavy tick of the knees on every beat, the drum arms swinging left and right in time, the mask tilting like a metronome.' }),
    land_heavy: S => ({ len: 1.5, unit: 'beat', q: 'now', name: 'Land, heavy (a thunderclap)',
      tr: poses([[0, { 'demo.py': 8 }], [.12, { 'rider.crouch': 1.0, 'upper.rx': .12, 'head.rx': .25, 'armL.rz': .9, 'armR.rz': -.9, 'armL.rx': -.3, 'armR.rx': -.3, 'lift.py': -3, 'board.rz': -.08, 'torso.sx': .08, 'torso.sz': .08, 'pend.rz': .5, 'fx.glow': 2 }, 'i'],
        [.3, { 'rider.crouch': .9, 'upper.rx': .1, 'armL.rz': .5, 'armR.rz': -.5, 'lift.py': -2.6, 'torso.sx': .03, 'pend.rz': -.3, 'fx.glow': 1.2 }, 's'],
        [.66, { 'rider.crouch': .35, 'lift.py': .3, 'pend.rz': .1 }, 'o'], [1, {}, 'e']]),
      ev: [[.12, 'land', 'heavy'], [.12, 'element']], note: 'It comes down like a thunderclap: the cloud body squashes out, the arms fling wide, the pendulum jumps and the crown flares, and it rises out of the crouch on the next tick.' }),
    stun: (S, base) => Object.assign({}, base, { name: 'Stunned (loses the count)',
      tr: merge(base.tr, { 'pend.rz': osc(.6, 6, 0), 'head.rz': osc(.2, 3, .1, 3), 'head.ry': osc(.25, 3, .3) }),
      note: 'The card stalls and wobbles; the pendulum swings wild and fast and the mask ticks side to side off the beat, three to the bar: it has lost the count. It never falls.' }),
    spin_360: (S, base) => Object.assign({}, base, { name: '360 Spin, like a clock hand',
      tr: merge(base.tr, { 'demo.ry': [[0, 0], [.12, 0], [.22, PI / 2, 'o'], [.36, PI / 2], [.46, PI, 'o'], [.6, PI], [.7, 1.5 * PI, 'o'], [.78, 1.5 * PI], [.86, TAU, 'o'], [1, TAU]],
        'head.rz': [[0, 0], [.22, .1, 'o'], [.46, -.1, 'o'], [.7, .1, 'o'], [.86, 0, 'o'], [1, 0]] }),
      note: 'It does not spin, it ticks: four exact quarter turns in the air, each one snapped and held, like the hand of a clock going round.' })
  }
});
})(typeof window !== 'undefined' ? window : globalThis);
