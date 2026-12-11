// ---------- Motion cast: Matins, the Dawn That Kneels (secret duelist of the secret map, Light). DESIGN ONLY.
// Parts: card trail legs torso armL armR head halo wingAL wingAR wingBL wingBR wingCL wingCR.
// How it moves: a seraph that has knelt on the hidden road for a thousand years, waiting for a morning that is always almost here. Everything
// it does is liturgy: slow, symmetrical, in order. Its six wings move like bells rung in a peal, top pair, middle pair, bottom pair, never all
// at once unless something great is happening. Its helm (a half-risen sun) lifts toward the east and the light swells, and then it does not
// rise, and the seraph kneels again. When it strikes it is sudden and total, like the sun finally breaking the horizon. Tempo 92/100/80.
// Rig notes (seen on the sheets): wings at rest are A raised over the head, B spread wide, C hanging low. For each pair, lift (L.rz +,
// R.rz -) raises the tips and fold (L.ry +, R.ry -) sweeps them back behind the body: fold 1.45 to 1.5 with a little negative lift reads as
// folded. The spear of light is in armL and runs through the hand below the shoulder: armL.rx > 0 levels the tip toward you, armL.py lifts
// it. The great bell hangs from armR: armR.rx < 0 rings it forward (-1.6 out in front), armR.rz < 0 holds it out to the side. Its robe
// reaches near the card and the torso pivots high, so rider.crouch above about .5 sinks the robe hem into the card: its kneel is crouch .45.
(function (G) {
'use strict';
const M = G.DSMotion, { poses, merge, osc, TAU, PI } = M;
const B = (b, L) => b / L;
const seq = (list, end) => { const ch = new Set(); for (const p of list) for (const c in p[1]) ch.add(c);
  const last = list[list.length - 1][1]; if (end !== false) for (const c of ch) if (!(c in last)) last[c] = 0; return poses(list, { keep: true }); };
const circle = (b0, b1, L, R, dir) => { const px = [[0, 0], [b0 / L, 0]], pz = [[0, 0], [b0 / L, 0]], ry = [[0, 0], [b0 / L, 0]], N = 12;
  for (let i = 1; i <= N; i++) { const u = i / N, s = u * u * (3 - 2 * u), th = TAU * s, t = (b0 + (b1 - b0) * u) / L;
    px.push([t, R * Math.sin(th), 'l']); pz.push([t, dir * R * (1 - Math.cos(th)), 'l']); ry.push([t, -dir * th, 'l']); }
  px.push([1, 0]); pz.push([1, 0]); ry.push([1, -dir * TAU]); return { 'demo.px': px, 'demo.pz': pz, 'demo.ry': ry }; };
// one pair of wings: lift (tips up +), fold (swept back behind the body +)
const Wp = (p, lift, fold) => ({ ['wing' + p + 'L.rz']: lift, ['wing' + p + 'R.rz']: -lift, ['wing' + p + 'L.ry']: fold, ['wing' + p + 'R.ry']: -fold });
const W6 = (a, b, c) => Object.assign({}, Wp('A', a[0], a[1]), Wp('B', b[0], b[1]), Wp('C', c[0], c[1]));
const FA = [-.25, 1.45], FB = [-.3, 1.5], FC = [-.15, 1.3], OP = [.35, -.2];             // folded pairs, and a pair thrown wide open
const FOLD = () => W6(FA, FB, FC), OPEN = () => W6(OP, OP, [.3, -.15]), ALL = (l, f) => W6([l, f], [l, f], [l, f]);
const KNEEL = () => Object.assign({ 'rider.crouch': .45, 'upper.rx': .15, 'head.rx': .35, 'armR.py': -2.5 }, FOLD());   // = the idle at its downbeat
const wing = (p, keysL, keysF) => { const o = {}; o['wing' + p + 'L.rz'] = keysL; o['wing' + p + 'R.rz'] = keysL.map(k => [k[0], -k[1], k[2]]);
  o['wing' + p + 'L.ry'] = keysF; o['wing' + p + 'R.ry'] = keysF.map(k => [k[0], -k[1], k[2]]); return o; };
const wingO = (p, lift, fold, amp, cyc, ph) => { const o = {}; o['wing' + p + 'L.rz'] = { k: [[0, lift]], o: [[amp, cyc, ph]] }; o['wing' + p + 'R.rz'] = { k: [[0, -lift]], o: [[-amp, cyc, ph]] };
  o['wing' + p + 'L.ry'] = fold; o['wing' + p + 'R.ry'] = -fold; return o; };
const L8 = 8, L24 = 24;
M.cast('matins', {
  name: 'Matins', about: 'A kneeling seraph waiting a thousand years for morning: slow, symmetrical liturgy, six wings rung in a peal, top to bottom. When it strikes, it is the sun breaking.',
  style: { w: .55, snap: .35, float: .85, flair: .5, bounce: .1, lean: .45, tuck: .2, arms: 'prop', spin: 1, el: 'Light', glow: 0xfff0b0, accent: 0xc8a040 },
  clips: {
    idle: S => ({ len: 4, loop: true, q: 'bar', mood: true, name: 'Kneeling, one pair opens',
      tr: Object.assign({ 'lift.py': osc(.5, 1, 0), 'lift.rx': osc(.012, 1, .25), 'rider.crouch': { k: [[0, .42]], o: [[-.03, 4, 0, 2]] },
        'upper.rx': { k: [[0, .15]], o: [[.02, 1, .5]] }, 'head.rx': { k: [[0, .35]], o: [[.03, 1, .5]] }, 'armR.py': -2.5, 'torso.sx': osc(.015, 1, 0), 'torso.sz': osc(.015, 1, 0),
        'armR.rx': osc(.05, 1, .5), 'armL.rz': osc(.015, 1, .25),
        'fx.glow': [[0, 0], [.25, 0], [.55, .9, 's'], [.9, 0, 's'], [1, 0]] },
        wingO('A', FA[0], FA[1], .03, 1, .5), wingO('C', FC[0], FC[1], .02, 1, .6),
        wing('B', [[0, FB[0]], [.25, FB[0]], [.5, .25, 's'], [.62, .22], [.9, FB[0], 's'], [1, FB[0]]], [[0, FB[1]], [.25, FB[1]], [.5, -.05, 's'], [.62, -.05], [.9, FB[1], 's'], [1, FB[1]]])),
      note: 'It kneels on its card with all six wings folded down its back, the sun-helm bowed. On every bar the great middle pair opens wide on beat two, holds, and folds again by beat four, and the bells on them catch the light. The great bell sways after.' }),
    fidget_a: { name: 'The peal', len: L8, q: 'bar', keepEnd: true,
      tr: seq([[0, KNEEL()],
        [B(1, L8), Object.assign({ 'head.rx': .2, 'fx.glow': .6 }, Wp('A', .3, -.1)), 's'],
        [B(2, L8), Object.assign({ 'head.rx': .15, 'fx.glow': .8 }, Wp('A', FA[0], FA[1]), Wp('B', .3, -.1)), 's'],
        [B(3, L8), Object.assign({ 'fx.glow': .6 }, Wp('B', FB[0], FB[1]), Wp('C', .25, -.1)), 's'],
        [B(4, L8), Object.assign({ 'head.rx': .3, 'fx.glow': .15 }, Wp('C', FC[0], FC[1])), 's'],
        [B(5.5, L8), { 'rider.crouch': .3, 'upper.rx': 0, 'head.rx': 0, 'fx.glow': .5 }, 's'],
        [B(6, L8), Object.assign({ 'rider.crouch': .2, 'upper.rx': -.08, 'head.rx': -.25, 'lift.py': 2, 'armR.rx': -.6, 'armL.py': 2, 'fx.glow': 1.6 }, OPEN()), 'o'],
        [B(6.75, L8), { 'lift.py': 2.3, 'fx.glow': 1.2 }, 's'],
        [1, KNEEL(), 's']]),
      ev: [[B(1, L8), 'element'], [B(2, L8), 'element'], [B(3, L8), 'element'], [B(6, L8), 'element'], [B(6, L8), 'glyph']],
      note: 'It rings its wings like a peal of bells: the top pair opens on one, the middle on two, the bottom on three, each folding as the next opens. Then it straightens and all six open at once on the sixth beat, lifting the card, before folding and kneeling again.' },
    fidget_b: { name: 'Almost morning', len: L8, q: 'bar', keepEnd: true,
      tr: seq([[0, KNEEL()],
        [B(1, L8), { 'head.ry': .55, 'head.rx': -.1, 'upper.ry': .12 }, 's'],
        [B(2, L8), Object.assign({ 'rider.crouch': .15, 'upper.rx': -.04, 'head.rx': -.25, 'lift.py': 1.5, 'fx.glow': .7 }, W6([.1, .6], [0, .8], [0, .7])), 's'],
        [B(3.5, L8), Object.assign({ 'rider.crouch': .05, 'head.rx': -.35, 'armL.py': 2, 'lift.py': 2.5, 'fx.glow': 1.6 }, W6([.3, -.05], [.25, -.05], [.2, 0])), 's'],
        [B(4.5, L8), { 'fx.glow': 1.7, 'lift.py': 2.6 }, 's'],
        [B(5.5, L8), Object.assign({ 'fx.glow': .4, 'head.rx': 0, 'rider.crouch': .3, 'lift.py': 1, 'armL.py': 0 }, W6([0, .8], [0, .9], [0, .8])), 's'],
        [B(6.5, L8), Object.assign({ 'head.rx': .45, 'upper.rx': .16, 'head.ry': .1, 'upper.ry': 0, 'rider.crouch': .45, 'lift.py': 0, 'fx.glow': .1 }, FOLD()), 's'],
        [1, KNEEL(), 's']]),
      ev: [[B(3.5, L8), 'glyph']],
      note: 'It lifts its sun-helm to the east and rises a little off its knees, the wings loosening, the half sun on its face swelling brighter over two beats as if this time it will clear the horizon. It does not. The light ebbs, and the seraph sinks back to its knees with its head bowed lower than before.' },
    taunt: { name: 'The spear levelled', len: 2, q: 'beat',
      tr: seq([[0, {}], [.25, Object.assign({ 'upper.rx': -.1, 'armL.py': 3, 'head.rx': -.15 }, Wp('B', .2, -.1)), 'i'],
        [.5, Object.assign({ 'armL.rx': 1.1, 'armL.rz': .35, 'armL.py': 0, 'upper.rx': .1, 'head.rx': .1, 'armR.rx': -.6, 'fx.glow': 1.5 }, Wp('A', .2, -.1), Wp('B', .35, -.2)), 'o'],
        [.8, { 'armL.rx': 1.05, 'fx.glow': .8 }, 's'], [1, {}, 's']]),
      ev: [[.5, 'taunt']], note: 'It draws itself up and lowers the spear of light at you on the beat, the bell raised in the other hand and the great wings mantling behind.' },
    signature: { name: 'Seraph Cross (signature: a cross air at full six-wing spread)', len: 3, unit: 'sim', q: 'now', grp: 'Specials',
      tr: merge(seq([[0, Object.assign({ 'rider.crouch': .35, 'upper.rx': .1 }, ALL(-.1, 1))],
        [B(.25, 3), Object.assign({ 'rider.crouch': .45, 'upper.rx': .15 }, ALL(.3, .2)), 'i'],
        [B(.4, 3), Object.assign({ 'rider.py': 3, 'rider.crouch': -.1, 'upper.rx': -.05, 'demo.py': 10, 'fx.glow': 1 }, ALL(-.5, 0)), 'o'],
        [B(.9, 3), Object.assign({ 'rider.py': 3.5, 'board.py': 1.8, 'armL.py': 3, 'armR.rz': -.8, 'demo.py': 11 }, ALL(.3, -.1)), 's'],
        [B(1.3, 3), Object.assign({ 'rider.py': 4, 'board.py': 2, 'armR.rz': -1.45, 'armR.rx': -.2, 'armL.py': 5, 'head.rx': -.35, 'upper.rx': -.08, 'demo.py': 15, 'fx.glow': 2, 'fx.trail': 2 }, OPEN()), 'o'],
        [B(1.9, 3), Object.assign({ 'rider.py': 3.8, 'demo.py': 16 }, ALL(.3, -.2)), 's'],
        [B(2.3, 3), Object.assign({ 'rider.py': 3, 'board.py': 1.2, 'armR.rz': -.4, 'armL.py': 1, 'head.rx': .2, 'upper.rx': .05, 'demo.py': 7, 'fx.glow': 1.4 }, ALL(-.1, 1.1)), 's'],
        [B(2.6, 3), Object.assign({ 'rider.py': 0, 'board.py': 0, 'rider.crouch': .5, 'upper.rx': .15, 'head.rx': .3, 'armL.py': -1.5, 'armR.rz': 0, 'armR.rx': 0, 'lift.py': -1.5, 'demo.py': 0, 'fx.glow': 2, 'fx.trail': .5 }, ALL(-.4, .2)), 'i'],
        [B(2.8, 3), Object.assign({ 'rider.crouch': .3, 'lift.py': -.4, 'armL.py': 0, 'fx.glow': .8 }, ALL(0, .3)), 'o'], [1, {}, 'e']]),
        { 'demo.ry': [[0, 0], [B(.4, 3), 0], [B(2.5, 3), TAU, 'x'], [1, TAU]] }),
      ev: [[B(.4, 3), 'pop'], [B(.45, 3), 'trick', 'Seraph Cross'], [B(1.3, 3), 'glyph'], [B(1.3, 3), 'element'], [B(2.6, 3), 'land', 'special'], [B(2.6, 3), 'element']],
      note: 'One downstroke of all six wings throws it up; at the top it hangs in a cross, the spear of light raised high, the great bell held out at arm\'s length and every wing thrown wide, the half sun blazing, turning one slow full circle; then it folds and drops and lands kneeling, the spear butt striking the card.' },
    story_entrance: { name: 'Out of the Dawn Face, almost morning', len: L24, q: 'bar', mouthOpen: 4,
      tr: merge(seq([[0, Object.assign(KNEEL(), { 'head.rx': .45, 'fx.dim': .5 })],
        [B(4, L24), { 'fx.dim': .35 }, 's'],
        [B(6, L24), { 'fx.dim': .1, 'head.rx': .35 }, 's'],
        [B(8, L24), Object.assign({ 'head.rx': .15, 'armR.py': 0, 'fx.glow': .6, 'fx.dim': 0 }, Wp('A', .3, -.1)), 'o'],
        [B(9, L24), Object.assign({ 'rider.crouch': .25, 'upper.rx': .02, 'fx.glow': 1 }, Wp('B', .3, -.1)), 'o'],
        [B(10, L24), Object.assign({ 'rider.crouch': .05, 'upper.rx': 0, 'head.rx': -.1, 'lift.py': 3, 'fx.glow': 1.4 }, Wp('C', .25, -.1)), 'o'],
        [B(11.5, L24), Object.assign({ 'lift.py': 4, 'head.ry': .3, 'head.rx': 0, 'fx.glow': .8, 'fx.trail': 1 }, W6([.15, 0], [.1, 0], [.1, 0])), 's'],
        [B(12.5, L24), Object.assign({ 'lift.py': 4.5 }, W6([.35, -.15], [.35, -.15], [.3, -.1])), 's'],
        [B(13.5, L24), Object.assign({ 'lift.py': 4 }, W6([.15, 0], [.1, 0], [.1, 0])), 's'],
        [B(14.5, L24), Object.assign({ 'lift.py': 3, 'head.ry': 0, 'fx.trail': 0 }, W6([.3, -.15], [.3, -.15], [.25, -.1])), 's'],
        [B(15.5, L24), { 'armR.rx': -1.5, 'head.ry': .5, 'head.rx': -.2, 'upper.ry': .12, 'fx.glow': 1.2 }, 's'],
        [B(16.5, L24), { 'armR.rx': -.7 }, 'o'], [B(17.5, L24), { 'armR.rx': -1.6, 'fx.glow': 1.5 }, 'o'],
        [B(18.5, L24), Object.assign({ 'rider.crouch': .45, 'upper.rx': .15, 'head.rx': .35, 'armR.py': -1.5, 'head.ry': 0, 'upper.ry': 0, 'armR.rx': 0, 'lift.py': 0, 'fx.glow': .3 }, FOLD()), 's'],
        [B(19, L24), Object.assign({ 'armR.rx': -1.3, 'armR.py': 0, 'head.rx': .2, 'fx.glow': 1.2 }, Wp('B', .25, 0)), 'o'],
        [B(20, L24), Object.assign({ 'armR.rx': -.2, 'armL.rx': .5, 'armL.rz': .2, 'fx.glow': 1.2 }, Wp('B', FB[0], FB[1])), 'o'],
        [B(21, L24), Object.assign({ 'armL.rx': 0, 'armL.rz': 0, 'rider.crouch': .3, 'head.rx': 0, 'fx.glow': 1.6 }, OPEN()), 'o'],
        [B(22, L24), { 'armL.py': 4, 'head.rx': -.25, 'rider.crouch': .15, 'upper.rx': 0, 'fx.glow': 2 }, 'o'],
        [B(23, L24), Object.assign({ 'armL.py': 0, 'armR.rx': 0, 'rider.crouch': .1, 'head.rx': 0, 'fx.glow': .6 }, ALL(0, .3)), 's'], [1, {}, 's']]),
        circle(11, 14.5, L24, 18, 1)),
      ev: [[0, 'mouth_rise'], [B(4, L24), 'mouth_open'], [B(7, L24), 'mouth_out'], [B(8, L24), 'element'], [B(9, L24), 'element'], [B(10, L24), 'element'],
        [B(15.5, L24), 'glyph'], [B(16.5, L24), 'element'], [B(17.5, L24), 'element'],
        [B(19, L24), 'summon', 'Bell Finch'], [B(20, L24), 'summon', 'Kneeling Lamb'], [B(21, L24), 'summon', 'Six-Wing Mite'], [B(22, L24), 'summon', 'Censer Bee']],
      line: 'It is almost morning. It has been almost morning for a thousand years.',
      note: 'The Dawn Face opens its stone lips and the seraph is kneeling inside, wings folded, dim. It is drawn out still kneeling. Then its wings open one pair a beat, top to bottom, each with a chime, and it rises off its knees and lifts the card into the air. It processes once round you on slow wing beats, stops facing you, raises the great bell to the east and rings it twice, slow, and kneels again. Then it calls its four, one on each beat: the bell rung for the Bell Finch, the spear lowered for the Kneeling Lamb, all six wings thrown open for the Six-Wing Mite, the spear raised for the Censer Bee.' },
    select_pose: { name: 'Picked: full spread', len: 8, loop: true, q: 'bar',
      tr: Object.assign({ 'lift.py': { k: [[0, 2]], o: [[1, 2, 0]] }, 'rider.crouch': .05, 'upper.ry': { k: [[0, .3]], o: [[.03, 1, 0]] }, 'head.ry': .25,
        'head.rx': { k: [[0, -.1]], o: [[.03, 2, 0]] }, 'armR.rx': { k: [[0, -.5]], o: [[.1, 1, 0]] }, 'armL.rz': .1, 'fx.glow': { k: [[0, .8]], o: [[.4, 2, 0]] } },
        wingO('A', .25, -.15, .08, 2, 0), wingO('B', .25, -.15, .08, 2, .06), wingO('C', .2, -.1, .08, 2, .12)),
      note: 'Standing for once, three-quarter to you, all six wings spread and breathing in a slow ripple top to bottom, the spear of light upright, the great bell held out and swaying, the half sun on its helm shining.' },
    summon_in: { name: 'Rings the summons down', len: 2, q: 'beat',
      tr: seq([[0, {}], [.25, Object.assign({ 'armR.rx': .3, 'upper.rx': -.05 }, Wp('A', .2, -.1)), 'i'],
        [.5, Object.assign({ 'armR.rx': -1.5, 'upper.rx': .05, 'fx.glow': 1.8 }, Wp('A', .3, -.1), Wp('B', .3, -.15)), 'o'],
        [.75, Object.assign({ 'armR.rx': -.6, 'fx.glow': .7 }, Wp('A', .1, 0), Wp('B', .1, 0)), 's'], [1, {}, 's']]),
      ev: [[.5, 'summon'], [.5, 'element']], note: 'It lifts the great bell and tolls it once on the beat, the upper wings flaring; the summon comes down out of the sound.' },
    hit_heavy: { name: 'Hit, heavy (wings as a shield)', len: 1.5, q: 'now', add: true,
      tr: seq([[0, {}], [.1, Object.assign({ 'upper.rx': -.15, 'head.rx': -.2, 'board.rx': .25, 'board.ry': .2, 'lift.px': -2, 'lift.py': -1.5, 'armR.rx': -.8, 'rider.crouch': .15, 'fx.dim': .45 }, ALL(.3, -.8)), 'o'],
        [.35, Object.assign({ 'upper.rx': .06, 'head.rx': 0, 'board.rx': -.1, 'board.ry': -.05, 'lift.px': 0, 'lift.py': -.4, 'armR.rx': .4, 'rider.crouch': .05, 'fx.dim': .2 }, ALL(.1, -.3)), 's'],
        [.6, Object.assign({ 'armR.rx': -.15, 'board.rx': .04, 'board.ry': 0, 'lift.py': 0, 'upper.rx': 0, 'rider.crouch': 0, 'fx.dim': 0 }, ALL(0, 0)), 's'], [1, {}, 'e']]),
      ev: [[.05, 'hit', 'heavy'], [.1, 'element']], note: 'It hardly moves: the six wings snap open round it like a shield, the card dips, the great bell clangs once, and the wings settle back.' },
    defeat: { name: 'Defeat: the sun sets', len: 8, q: 'bar',
      tr: seq([[0, {}], [B(.8, 8), Object.assign({ 'upper.rx': -.2, 'head.rx': -.3, 'board.rx': .2, 'lift.px': -2, 'fx.dim': .3 }, ALL(-.4, .2)), 'o'],
        [B(2.4, 8), Object.assign({ 'rider.crouch': .5, 'upper.rx': .2, 'head.rx': .5, 'armR.py': -3, 'armR.rx': .2, 'armL.rx': .15, 'armL.rz': -.25, 'board.rx': -.06, 'lift.px': 0, 'lift.py': -4, 'fx.dim': .55, 'fx.trail': -1 }, W6([-.45, 1.2], [-.5, 1.3], [-.35, 1.1])), 's'],
        [B(4.4, 8), { 'head.rx': .6, 'upper.rx': .24, 'lift.py': -5.5, 'fx.dim': .65 }, 's'],
        [B(6.4, 8), Object.assign({ 'lift.py': -7, 'fx.dim': .75 }, W6([-.55, 1.35], [-.6, 1.4], [-.45, 1.25])), 's'],
        [1, { 'lift.py': -7.5, 'fx.dim': .8 }, 's']], false),
      ev: [[B(.5, 8), 'ko'], [B(.8, 8), 'defeat']], note: 'Struck, its wings fling out and then droop; it kneels lower than it ever has, the helm bowed to the card, the great bell set down, the spear leaning, and the half sun on its face going down. It stays on the card.' },
    victory: { name: 'Victory: morning, almost', len: 8, q: 'bar',
      tr: merge(seq([[0, {}], [B(1, 8), Object.assign({ 'rider.crouch': .4, 'upper.rx': .1, 'head.rx': .3 }, ALL(-.1, 1.2)), 'i'],
        [B(2, 8), Object.assign({ 'rider.crouch': -.05, 'upper.rx': -.06, 'armL.py': 5, 'armR.rz': -.9, 'armR.rx': -.6, 'head.rx': -.35, 'lift.py': 4, 'fx.glow': 2 }, OPEN()), 'o'],
        [B(3, 8), Object.assign({ 'lift.py': 5 }, ALL(-.2, 0)), 's'],
        [B(4, 8), Object.assign({ 'lift.py': 4.5, 'fx.glow': 1.8 }, OPEN()), 's'],
        [B(5, 8), Object.assign({ 'lift.py': 4.5 }, ALL(-.15, 0)), 's'],
        [B(6, 8), Object.assign({ 'rider.crouch': .45, 'upper.rx': .14, 'head.rx': .4, 'armL.py': 0, 'armR.rz': 0, 'armR.rx': 0, 'lift.py': 1, 'fx.glow': 1 }, FOLD()), 's'],
        [B(7, 8), { 'fx.glow': .4, 'lift.py': .3, 'rider.crouch': .3, 'head.rx': .2 }, 's'], [1, {}, 's']]),
        { 'demo.ry': [[0, 0], [B(2, 8), 0], [B(5.5, 8), TAU, 's'], [1, TAU]] }),
      ev: [[B(2, 8), 'victory'], [B(2, 8), 'element'], [B(4, 8), 'element'], [B(6, 8), 'glyph']],
      note: 'It rises off its knees with all six wings thrown open and the spear lifted high, beating slowly on the beat as it turns once in the air with the half sun blazing; then it folds its wings and kneels again, giving thanks for a morning that has almost come.' },
    meet_talk: { name: 'Speaking at the ring', len: 4, loop: true, q: 'bar',
      tr: Object.assign({ 'lift.py': osc(.4, 1, 0), 'rider.crouch': .35, 'upper.rx': .08, 'head.rx': { k: [[0, .15]], o: [[.05, 2, .1]] }, 'head.ry': osc(.08, 1, 0),
        'armR.rx': { k: [[0, -.5]], o: [[.2, 2, 0]] }, 'fx.glow': { k: [[0, .4]], o: [[.25, 2, 0]] } },
        Wp('A', FA[0], FA[1]), Wp('C', FC[0], FC[1]),
        { 'wingBL.ry': { k: [[0, .8]], o: [[.4, 2, 0]] }, 'wingBR.ry': { k: [[0, -.8]], o: [[-.4, 2, 0]] }, 'wingBL.rz': osc(.12, 2, 0), 'wingBR.rz': osc(-.12, 2, 0) }),
      note: 'Half kneeling, it speaks slowly: the great bell lifts a little with each phrase and the middle wings open and close twice a bar like a breath.' },
    // ---- shared moves it does its own way
    air: { name: 'In the air, wing beats', len: 2, loop: true, q: 'now',
      tr: Object.assign({ 'rider.crouch': .1, 'rider.py': { k: [[0, 1.5]], o: [[.6, 2, .25]] }, 'board.py': .8, 'head.rx': -.1, 'lift.py': osc(.4, 1, 0),
        'armR.rz': { k: [[0, -.4]], o: [[.06, 2, .5]] }, 'demo.py': { k: [[0, 18]], o: [[2, 1, 0]] }, 'fx.glow': { k: [[0, .6]], o: [[.3, 2, 0]] } },
        wingO('A', .05, -.1, .35, 2, 0), wingO('B', .05, -.1, .35, 2, .08), wingO('C', .05, -.1, .3, 2, .16)),
      note: 'Hanging on six wings that beat on every beat in a ripple, top pair first, the body lifting a little on each downstroke and the bell held out.' },
    ollie: { name: 'Ollie (wing downstroke)', len: 1.5, unit: 'sim', q: 'now',
      tr: seq([[0, Object.assign({ 'rider.crouch': .4, 'upper.rx': .1 }, ALL(.3, .1))],
        [.12, Object.assign({ 'rider.crouch': -.1, 'rider.py': 2, 'upper.rx': 0, 'board.rz': .45, 'demo.py': 5 }, ALL(-.45, 0)), 'q'],
        [.32, Object.assign({ 'rider.py': 4.5, 'rider.crouch': .2, 'board.py': 2.2, 'board.rz': -.05, 'demo.py': 17 }, ALL(.25, -.1)), 'o'],
        [.6, Object.assign({ 'rider.py': 3.5, 'board.py': 1.6, 'demo.py': 19 }, ALL(-.2, 0)), 's'],
        [.88, Object.assign({ 'rider.py': 0, 'board.py': 0, 'board.rz': 0, 'rider.crouch': .45, 'upper.rx': .1, 'demo.py': 2 }, ALL(-.35, .2)), 'i'], [1, {}, 's']]),
      ev: [[.12, 'pop'], [.88, 'land']], note: 'The wings come down hard together as the tail snaps, lifting it with the card; a second slow beat at the top, then they cup forward to brake the landing.' },
    land: { name: 'Land (wings brake)', len: 1, unit: 'beat', q: 'now',
      tr: seq([[0, { 'demo.py': 3 }], [.12, Object.assign({ 'demo.py': 0, 'rider.crouch': .45, 'upper.rx': .1, 'head.rx': .15, 'armR.rx': -.4, 'lift.py': -1, 'fx.glow': .3 }, ALL(-.35, .2)), 'i'],
        [.45, Object.assign({ 'rider.crouch': .15, 'upper.rx': 0, 'head.rx': 0, 'armR.rx': .25, 'lift.py': .3, 'fx.glow': 0 }, ALL(.1, 0)), 'o'], [.75, { 'armR.rx': -.08, 'lift.py': 0 }, 's'], [1, {}, 'e']]),
      ev: [[.12, 'land', 'light']], note: 'The wings cup down and forward to brake it, it dips into a half kneel, and the bell swings on after.' },
    land_heavy: { name: 'Land, heavy (comes down kneeling)', len: 1.5, unit: 'beat', q: 'now',
      tr: seq([[0, { 'demo.py': 8 }], [.12, Object.assign({ 'demo.py': 0, 'rider.crouch': .5, 'upper.rx': .2, 'head.rx': .35, 'armL.py': -2, 'armR.rx': -.7, 'lift.py': -2, 'board.rz': -.05, 'fx.glow': 1.2 }, ALL(-.5, .1)), 'i'],
        [.35, Object.assign({ 'rider.crouch': .45, 'upper.rx': .15, 'armL.py': -1, 'armR.rx': .4, 'lift.py': -.6, 'board.rz': 0, 'fx.glow': .5 }, ALL(-.2, .6)), 'o'],
        [.65, Object.assign({ 'rider.crouch': .2, 'upper.rx': .05, 'head.rx': .1, 'armL.py': 0, 'armR.rx': -.15, 'lift.py': .2, 'fx.glow': 0 }, ALL(0, .2)), 's'], [1, {}, 'e']]),
      ev: [[.12, 'land', 'heavy'], [.12, 'element']], note: 'It comes down into its kneel, the spear butt striking the card and every bell on its wings ringing, the wings folding half down and then lifting again.' },
    stun: { name: 'Stunned (the peal breaks)', len: 4, loop: true, q: 'now',
      tr: Object.assign({ 'board.rx': osc(.28, 4, 0), 'board.rz': osc(.14, 3, .2), 'board.ry': osc(.12, 2, .5), 'lift.py': { k: [[0, -1.2]], o: [[.8, 4, 0, 1]] },
        'rider.crouch': { k: [[0, .4]], o: [[.05, 4, 0]] }, 'upper.rx': osc(-.06, 4, .1), 'upper.rz': osc(.06, 3, .3),
        'armR.rx': { k: [[0, -.3]], o: [[.5, 4, 0]] }, 'head.rz': osc(.1, 2, 0), 'head.rx': osc(.08, 2, .3), 'fx.dim': .3, 'fx.trail': -.4 },
        wingO('A', .1, .2, .25, 3, 0), wingO('B', 0, .3, .3, 2, .3), wingO('C', 0, .3, .25, 4, .6)),
      note: 'The card wobbles under it and its peal breaks: the three pairs of wings beat out of order and out of time, the bells jangling, while the great bell swings wild.' }
  }
});
})(typeof window !== 'undefined' ? window : globalThis);
