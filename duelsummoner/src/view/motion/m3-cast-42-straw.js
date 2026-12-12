// ---------- Motion cast: Straw, Practice Duelist (The Open Desert, rival). DESIGN ONLY. Parts: card (the barn door) trail legs (the post) torso head arm.
// How it moves: it does not. Nobody has seen it move. The barn door floats, creaks and flips under it, the crow on the back end of the
// crossbar hops, pecks and caws (the crow is part of 'arm', so the crossbar dips and rocks with the bird's weight), and Straw itself stays
// as rigid as a post. When it does change pose it happens between one frame and the next (ease 'h': held, then stepped), as if you had
// looked away: the head is suddenly cocked, the crossbar suddenly tipped like a raised arm, the whole of it suddenly a little further along.
// Tricks: the door does all the work and the dummy rides it stiff as a plank (rider.rx / rider.rz tilt it whole; never upper.*, which would
// break it off its post). Landings are a thud and a wobble, like a practice dummy on a spring. Only twice does it move slowly where you can
// see it: pointing down your route in its entrance, and slumping in defeat. Seen on the sheets: arm.rz > 0 lifts the front (+x) end of the
// crossbar and dips the crow's end; arm.rx tips the crossbar about its length (the crow bows forward). Tempo 120/132/104.
(function (G) {
'use strict';
const M = G.DSMotion, { poses, merge, osc, TAU, PI } = M;
const B = (b, L) => b / L;
// a channel that snaps between held values: snap(L, [[beat, value], ...]) starts at 0 and ends at `end` (0 unless told)
const snap = (L, list, end) => { const k = [[0, 0]]; for (const [b, v] of list) k.push([b / L, v, 'h']); k.push([1, end == null ? 0 : end, 'h']); return k; };
// the crossbar's dip when the crow lands at beat b, and a little wobble after
const hop = (L, b, d) => [[b / L, 0], [(b + .1) / L, d, 'o'], [(b + .35) / L, -d * .4, 's'], [(b + .6) / L, 0, 'e']];
// Straw has one crossbar ('arm') instead of armL/armR. Every shared move it does not write itself is passed through crossbar():
// the two arms' raise (armL.rz + armR.rz) becomes a tilt of the crossbar, so a one-arm-up grab tips the bar and a both-arms-wide pose
// leaves it level; the arms' other turns are dropped. Nothing else in the move changes.
const crossbar = (S, base) => { if (!base || !base.tr) return base; const tr = {}, L = base.tr['armL.rz'], R = base.tr['armR.rz'];
  for (const c in base.tr) if (!/^arm[LR]\./.test(c)) tr[c] = base.tr[c];
  if (L != null || R != null) { const k = []; for (let i = 0; i <= 40; i++) { const t = i / 40; k.push([t, .15 * ((L == null ? 0 : M.at(L, t, 1)) + (R == null ? 0 : M.at(R, t, 1))), 'l']); } tr['arm.rz'] = k; }
  const bal = base.bal ? Object.fromEntries(Object.entries(base.bal).filter(([c]) => !/^arm[LR]\./.test(c))) : base.bal;
  return Object.assign({}, base, { tr, bal }); };
const L20 = 20;
const def = M.cast('straw', {
  name: 'Straw', about: 'Never seen to move: rigid as its post while the barn door floats and flips under it and the crow does the living. Poses change between frames.',
  style: { w: .6, snap: .95, float: .55, flair: .2, bounce: .05, lean: .3, tuck: .1, arms: 'none', spin: -1, el: 'None', glow: 0xffe08a, accent: 0xa8322a },
  clips: {
    idle: { len: 4, loop: true, q: 'bar', mood: true, name: 'Standing still (the crow is not)',
      tr: { 'lift.py': osc(.5, 1, 0), 'lift.rx': osc(.02, 4, 0, 2), 'lift.rz': osc(.012, 1, .3), 'board.rz': osc(.012, 2, .3),
        'arm.rx': osc(.14, 4, .1, 2), 'arm.rz': { o: [[-.05, 4, 0, 2], [.015, 1, .5]] }, 'fx.glow': osc(.25, 1, 0) },
      note: 'The barn door rocks on the swell and creaks on every beat. Straw does not move at all. The crow on the crossbar bobs on the beat, and the crossbar dips a little under its weight.' },
    fidget_a: { name: 'The crow walks the crossbar', len: 8, q: 'bar',
      tr: { 'arm.rz': [[0, 0]].concat(hop(8, 1, .07), hop(8, 2, .07), hop(8, 3, .09)).concat([[B(7, 8), 0], [B(7.2, 8), .05, 'o'], [1, 0, 'e']]),
        'arm.rx': [[0, 0], [B(3.75, 8), 0], [B(3.9, 8), .3, 'o'], [B(4.1, 8), 0, 's'], [B(4.25, 8), .3, 'o'], [B(4.5, 8), 0, 's'],
          [B(5, 8), 0], [B(5.1, 8), -.25, 'o'], [B(5.3, 8), .18, 's'], [B(5.5, 8), -.1, 's'], [B(6, 8), 0, 'e'], [1, 0]],
        'head.ry': snap(8, [[5, -.9], [6.5, 0]]), 'head.rz': snap(8, [[5, .22], [6.5, 0]]), 'head.rx': snap(8, [[5, .12], [6.5, 0]]),
        'lift.py': osc(.5, 2, 0), 'fx.glow': [[0, 0], [B(4.5, 8), 0], [B(5.5, 8), .8], [B(7, 8), 0]] },
      ev: [[B(1, 8), 'land', 'crow'], [B(2, 8), 'land', 'crow'], [B(3, 8), 'land', 'crow'], [B(5, 8), 'taunt']],
      note: 'The crow hops along the crossbar, one hop a beat, the bar dipping under it, and pecks twice at the straw in the cuff. Then Straw\'s sack head is suddenly turned to look at it, though nobody saw it turn; the crow startles. A beat and a half later the head is facing front again.' },
    fidget_b: { name: 'A little further along', len: 8, q: 'bar',
      tr: { 'lift.px': snap(8, [[2, 3], [4, 6], [7, 0]]), 'rider.ry': snap(8, [[2, .4], [4, .55], [7, 0]]), 'head.rz': snap(8, [[4, .3], [7, 0]]), 'head.rx': snap(8, [[4, .1], [7, 0]]),
        'board.rx': [[0, 0], [B(2, 8), 0], [B(2.1, 8), .06, 'o'], [B(2.6, 8), 0, 'e'], [B(4, 8), 0], [B(4.1, 8), .06, 'o'], [B(4.6, 8), 0, 'e'], [B(7, 8), 0], [B(7.1, 8), .06, 'o'], [1, 0, 'e']],
        'arm.rx': [[0, 0], [B(2, 8), 0], [B(2.1, 8), -.2, 'o'], [B(2.4, 8), .12, 's'], [B(2.8, 8), 0, 'e'], [B(4, 8), 0], [B(4.1, 8), -.25, 'o'], [B(4.4, 8), .15, 's'], [B(4.9, 8), 0, 'e'], [1, 0]],
        'lift.py': osc(.5, 2, 0) },
      ev: [[B(2, 8), 'land', 'creak'], [B(4, 8), 'land', 'creak'], [B(7, 8), 'land', 'creak']],
      note: 'Nothing moves. Then, between one frame and the next, it is a little further along and turned a little more toward you, the door rocking as if it had just been set down and the crow flapping to keep its footing. Then further still, head cocked. Then it is back where it was, as if it had never left.' },
    taunt: { name: 'Head cocked', len: 2, q: 'beat',
      tr: { 'head.rz': snap(2, [[1, -.35], [1.85, 0]]), 'head.ry': snap(2, [[1, .3], [1.85, 0]]), 'head.rx': snap(2, [[1, -.08], [1.85, 0]]),
        'arm.rx': [[0, 0], [.4, 0], [.5, .3, 'o'], [.6, -.05, 's'], [.7, .25, 'o'], [.85, 0, 'e'], [1, 0]], 'fx.glow': [[0, 0], [.4, 0], [.55, 1.2, 's'], [.9, .2], [1, 0]] },
      ev: [[.5, 'taunt']], note: 'The crow caws twice on the beat; when you look back at Straw its sack head is cocked at you, stitched grin and all, the eyes glowing a little warmer. Then it is straight again.' },
    signature: { name: 'Nobody Saw It (signature: barn-door tre flip)', len: 3, unit: 'sim', q: 'now', grp: 'Specials',
      tr: { 'rider.py': [[0, 0], [.12, 0], [.2, 3, 'o'], [.45, 7, 'o'], [.65, 6.5, 's'], [.85, 0, 'i'], [1, 0]],
        'board.py': [[0, 0], [.15, 0], [.25, 2.5, 'o'], [.45, 3, 'o'], [.7, 2.5, 's'], [.85, 0, 'i'], [1, 0]],
        'demo.py': [[0, 0], [.15, 0], [.45, 32, 'o'], [.65, 30, 's'], [.85, 0, 'i'], [1, 0]],
        'board.rz': [[0, 0], [.1, -.12, 's'], [.17, .4, 'o'], [.3, 0, 's'], [1, 0]],
        'board.rx': [[0, 0], [.18, 0], [.78, -TAU, 's'], [1, -TAU]], 'board.ry': [[0, 0], [.18, 0], [.78, -TAU, 's'], [1, -TAU]],
        'rider.rz': [[0, 0], [.2, 0], [.45, -.12, 's'], [.75, .08, 's'], [.85, 0, 's'], [1, 0]],
        'rider.rx': [[0, 0], [.85, 0], [.9, .16, 'o'], [.95, -.08, 's'], [1, 0, 'e']],
        'head.ry': [[0, 0], [.45, PI, 'h'], [.8, 0, 'h'], [1, 0]],
        'arm.rx': [[0, 0], [.15, 0], [.2, -.3, 'o'], [.25, .2, 's'], [.3, -.2, 's'], [.35, .1, 's'], [.45, 0, 'e'], [.86, 0], [.9, .25, 'o'], [1, 0, 'e']],
        'arm.rz': [[0, 0], [.3, 0], [.5, .12, 's'], [.8, 0, 's'], [1, 0]],
        'lift.py': [[0, 0], [.85, 0], [.88, -2, 'i'], [1, 0, 'e']],
        'fx.glow': [[0, 0], [.3, 1], [.45, 2], [.7, 1.5], [.9, .5], [1, 0]], 'fx.trail': [[0, 0], [.2, 2], [.8, 2], [1, 0]] },
      ev: [[.17, 'pop'], [.2, 'trick', 'Nobody Saw It'], [.45, 'glyph'], [.86, 'land', 'special']],
      note: 'The barn door snaps its tail and does a full 360 flip under a scarecrow that hangs in the air as stiff as a post, arms out like a cross, the crow flapping. At the top its head is suddenly turned right round, looking back at you. On the way down it is facing front again. It lands with a thud and a wobble.' },
    story_entrance: { name: 'Out of the Sack Face, already standing there', len: L20, q: 'bar', mouthOpen: 4,
      tr: { 'fx.dim': [[0, .4], [B(4, L20), .3], [B(6, L20), 0, 's'], [1, 0]],
        'head.rx': [[0, .3], [B(8, L20), .3], [B(8.01, L20), 0, 'h'], [1, 0]],
        'head.ry': [[0, 0], [B(8, L20), .45, 'h'], [B(13.5, L20), .45], [B(15.5, L20), .85, 's'], [B(16, L20), 0, 'h'], [1, 0]],
        'head.rz': snap(L20, [[12, .3], [16, 0]]),
        'rider.ry': snap(L20, [[10, .35], [16, .2], [19, 0]]),
        'demo.px': snap(L20, [[10, 6], [12, 12], [19, 0]]),
        'arm.rz': [[0, 0], [B(13.5, L20), 0], [B(15.5, L20), .35, 's'], [B(16, L20), 0, 'h'], [B(18, L20), 0], [B(18.1, L20), -.08, 'o'], [B(18.6, L20), 0, 'e'], [1, 0]],
        'arm.rx': [[0, 0], [B(4, L20), 0], [B(4.5, L20), .1], [B(5, L20), 0], [B(6, L20), .1], [B(6.5, L20), 0],
          [B(9, L20), 0], [B(9.25, L20), .2, 'o'], [B(9.5, L20), 0], [B(9.75, L20), .2, 'o'], [B(10, L20), 0], [B(10.5, L20), .18, 'o'], [B(10.75, L20), 0],
          [B(11, L20), .2, 'o'], [B(11.25, L20), 0], [B(11.75, L20), .22, 'o'], [B(12, L20), 0], [B(12.25, L20), .2, 'o'], [B(12.5, L20), 0],
          [B(17, L20), 0], [B(17.15, L20), -.15, 'o'], [B(17.35, L20), .12, 's'], [B(17.55, L20), -.1, 's'], [B(18, L20), 0], [B(18.12, L20), -.4, 'o'], [B(18.8, L20), 0, 'e'], [1, 0]],
        'board.rx': [[0, 0], [B(10, L20), 0], [B(10.1, L20), .06, 'o'], [B(10.6, L20), 0, 'e'], [B(12, L20), 0], [B(12.1, L20), .06, 'o'], [B(12.6, L20), 0, 'e'], [1, 0]],
        'lift.py': osc(.5, 5, 0), 'fx.glow': [[0, 0], [B(13.5, L20), 0], [B(15, L20), 1.2, 's'], [B(16.5, L20), .3], [B(18, L20), 1.5, 's'], [1, 0]] },
      ev: [[0, 'mouth_rise'], [B(4, L20), 'mouth_open'], [B(5.5, L20), 'mouth_out'], [B(9, L20), 'taunt'], [B(14, L20), 'glyph'], [B(18, L20), 'summon', 'Field Crow']],
      line: '(Its crow speaks for it.) It\'s won more than you have. It can wait longer than you can.',
      note: 'The burlap Sack Face opens on beat four and Straw is simply in it, standing, head bowed, as if it had been there all along. Its head is suddenly up. The crow does the talking, bobbing on every half beat, and each time you look back Straw is a little nearer, a little more turned toward you, its head cocked. Then the one slow thing anyone has seen it do: the crossbar tips like a lifted arm and the head turns to look down your route, the way the kite with the cut string went. In a blink it is straight again, the crow shakes out its feathers and leaps off the bar on the beat: the Field Crow.' },
    select_pose: { name: 'Picked: it is looking at you', len: 8, loop: true, q: 'bar',
      tr: { 'lift.py': osc(.6, 2, 0), 'lift.rx': osc(.02, 8, 0, 2), 'rider.ry': .45, 'head.ry': snap(8, [[4, .55]], 0), 'head.rz': snap(8, [[4, -.15]], 0),
        'arm.rx': osc(.13, 8, .1, 2), 'arm.rz': { o: [[-.05, 8, 0, 2], [.02, 1, .5]] }, 'fx.glow': [[0, 0], [.5, .8, 's'], [1, 0, 's']] },
      note: 'Three-quarter to you, perfectly still on its floating barn door while the crow bobs on the beat. Halfway through the bar its head is turned to look straight at you, and the eyes glow; at the top of the loop it is looking away again.' },
    summon_in: { name: 'The crow carries the card', len: 2, q: 'beat',
      tr: { 'arm.rz': snap(2, [[1, .25], [1.7, 0]]), 'head.rz': snap(2, [[1, -.2], [1.7, 0]]), 'rider.rz': snap(2, [[1, -.05], [1.7, 0]]),
        'arm.rx': [[0, 0], [.35, 0], [.42, .12, 'i'], [.5, -.35, 'o'], [.7, 0, 'e'], [1, 0]], 'fx.glow': [[0, 0], [.3, .4], [.5, 1.6, 's'], [.85, .3], [1, 0]] },
      ev: [[.5, 'summon']], note: 'The crow crouches and leaps off the bar with the card in its beak on the beat. In the same instant Straw\'s crossbar is tipped up like a flung arm and its head cocked, though nobody saw it do it. Then it is level again.' },
    victory: { name: 'Victory: undefeated', len: 8, q: 'bar',
      tr: { 'demo.ry': [[0, 0], [B(.5, 8), 0], [B(4.5, 8), -TAU, 's'], [1, -TAU]], 'lift.py': [[0, 0], [B(.5, 8), 0], [B(2.5, 8), 4, 's'], [B(4.5, 8), 2, 's'], [B(6, 8), 2], [B(7.5, 8), 0, 's'], [1, 0]],
        'arm.rz': snap(8, [[5, .45], [7.5, 0]]), 'head.rx': snap(8, [[5, -.3], [7.5, 0]]), 'head.rz': snap(8, [[5, .15], [7.5, 0]]),
        'arm.rx': [[0, 0], [B(5, 8), 0], [B(5.1, 8), -.2, 'o'], [B(5.35, 8), .15, 's'], [B(5.6, 8), -.18, 's'], [B(5.85, 8), .12, 's'], [B(6.1, 8), -.12, 's'], [B(6.6, 8), 0, 'e'], [1, 0]],
        'fx.glow': [[0, 0], [B(1, 8), .5], [B(4.5, 8), .5], [B(5.5, 8), 1.8, 's'], [B(7, 8), .6], [1, 0]] },
      ev: [[B(.5, 8), 'victory'], [B(5, 8), 'glyph'], [B(5, 8), 'taunt']],
      note: 'The barn door rises and turns one slow full circle like a music box, the dummy rigid on it. Then, between frames, its crossbar is tipped up like a fist to the sky and its head thrown back, while the crow flaps and caws. Another tally on the win record.' },
    defeat: { name: 'Defeat: the stuffing goes out of it', len: 8, q: 'bar',
      tr: poses([[0, {}], [.1, { 'rider.rx': -.15, 'head.rx': -.3, 'board.rx': .2, 'lift.px': -2, 'arm.rx': -.25, 'fx.dim': .3 }, 'o'],
        [.35, { 'rider.rx': .18, 'rider.crouch': .8, 'head.rx': .35, 'head.rz': .3, 'arm.rz': -.2, 'arm.rx': .1, 'board.rx': -.06, 'lift.py': -4, 'fx.dim': .55, 'fx.trail': -1 }, 's'],
        [.55, { 'rider.rx': .24, 'rider.crouch': .95, 'head.rx': .35, 'head.rz': .3, 'arm.rz': -.3, 'arm.rx': .25, 'lift.py': -6, 'fx.dim': .68, 'fx.trail': -1 }, 's'],
        [.65, { 'rider.rx': .24, 'rider.crouch': .95, 'head.rx': .35, 'head.rz': .3, 'arm.rz': -.32, 'arm.rx': -.1, 'lift.py': -6.5, 'fx.dim': .72, 'fx.trail': -1 }, 'o'],
        [.8, { 'rider.rx': .25, 'rider.crouch': 1, 'head.rx': .38, 'head.rz': .32, 'arm.rz': -.33, 'arm.rx': .2, 'lift.py': -7, 'lift.rz': -.06, 'fx.dim': .78, 'fx.trail': -1 }, 's'],
        [1, { 'rider.rx': .25, 'rider.crouch': 1, 'head.rx': .38, 'head.rz': .32, 'arm.rz': -.33, 'arm.rx': .2, 'lift.py': -7.5, 'fx.dim': .8, 'fx.trail': -1 }, 's']], { zero: false }),
      ev: [[.05, 'ko'], [.1, 'defeat']], note: 'For once you see it move: the post sags and slumps on the sinking door, the crossbar droops, the sack head lolls to one side and the glow in its eyes dims. The crow hops anxiously on the bar. It stays on the door.' },
    meet_talk: { name: 'The crow talks', len: 4, loop: true, q: 'bar',
      tr: { 'lift.py': osc(.5, 1, 0), 'lift.rx': osc(.02, 4, 0, 2), 'arm.rx': { k: [[0, .08]], o: [[.14, 8, 0, 1]] }, 'arm.rz': { o: [[-.05, 8, 0, 2], [.02, 2, .2]] },
        'head.ry': snap(4, [[2, .2]], 0), 'fx.glow': osc(.3, 1, 0) },
      note: 'The crow does the talking, bobbing its beak on every half beat; the crossbar rocks under it. Straw is still, but halfway through the bar its head is a little more turned toward you.' },
    hit_heavy: { name: 'Hit, heavy (a struck practice dummy)', len: 1.5, q: 'now', add: true,
      tr: poses([[0, {}], [.1, { 'rider.rx': -.55, 'rider.ry': 1.1, 'head.rz': .4, 'arm.rz': .25, 'arm.rx': -.4, 'board.rx': .35, 'lift.px': -3.5, 'fx.dim': .5 }, 'o'],
        [.3, { 'rider.rx': .32, 'rider.ry': -.5, 'head.rz': -.2, 'arm.rz': -.18, 'arm.rx': .26, 'board.rx': -.14, 'fx.dim': .25 }, 's'],
        [.5, { 'rider.rx': -.18, 'rider.ry': .25, 'arm.rz': .09, 'head.rz': .1 }, 's'], [.7, { 'rider.rx': .08, 'rider.ry': -.08 }, 's'], [1, {}, 'e']]),
      ev: [[.05, 'hit', 'heavy']], note: 'Hit square on the target: the whole dummy rocks back stiff on its post and spins a quarter turn, then wobbles back and forth like a practice dummy on a spring, straw flying, until it is still again.' },
    // ---------- shared moves it does its own way (rigid: the door does the work)
    cruise: { len: 2, loop: true, q: 'beat', mood: true, name: 'Cruise (stiff as a post)',
      tr: { 'lift.py': osc(.5, 1, 0), 'lift.rx': osc(.03, 1, .25), 'rider.rx': .05, 'arm.rx': osc(.04, 2, 0, 2), 'board.rz': osc(.02, 2, 0), 'fx.trail': .5 },
      note: 'It does not pump or lean. The barn door carries it along on the swell, the crow riding the bar.' },
    ollie: { len: 1.5, unit: 'sim', q: 'now', name: 'Ollie (the door jumps, not the dummy)',
      tr: poses([[0, {}], [.12, { 'rider.py': 2.5, 'board.rz': .5, 'arm.rx': -.2, 'demo.py': 5 }, 'o'],
        [.35, { 'rider.py': 5, 'board.py': 3, 'rider.rz': -.05, 'arm.rx': .1, 'demo.py': 18 }, 'o'], [.62, { 'rider.py': 4, 'board.py': 2.5, 'demo.py': 19 }, 's'],
        [.88, { 'lift.py': -1, 'rider.rx': .1, 'demo.py': 2 }, 'i'], [1, {}, 'e']]),
      ev: [[.12, 'pop'], [.88, 'land']], note: 'No crouch, no spring in the knees: the door pops and the rigid dummy rises with it like a plank, and comes down with a thud and a wobble.' },
    air: { len: 2, loop: true, q: 'now', name: 'In the air (a cross on the sky)',
      tr: { 'rider.py': { k: [[0, 2]], o: [[.4, 1, .25]] }, 'board.py': { k: [[0, 1.4]] }, 'rider.rz': osc(.06, 1, 0), 'rider.rx': osc(.04, 1, .25), 'arm.rz': osc(.04, 1, .5), 'arm.rx': osc(.08, 2, 0),
        'lift.py': osc(.4, 1, 0), 'demo.py': { k: [[0, 18]], o: [[2, 1, 0]] } },
      note: 'Hanging in the air as stiff as a cross, tilting slowly like a scarecrow blown off its field, the crow flapping to stay on.' },
    land: { len: 1, unit: 'beat', q: 'now', name: 'Land (thud and wobble)',
      tr: poses([[0, { 'demo.py': 3 }], [.12, { 'lift.py': -1.4, 'board.rz': -.05, 'rider.rx': .12, 'arm.rx': .15, 'demo.py': 0 }, 'i'], [.3, { 'rider.rx': -.08, 'arm.rx': -.1, 'lift.py': .3 }, 's'],
        [.5, { 'rider.rx': .04, 'arm.rx': .05 }, 's'], [1, {}, 'e']]),
      ev: [[.12, 'land', 'heavy']], note: 'Lands with a dead thud, no knees at all, and wobbles back and forth on its post until it is still.' },
    stun: { len: 4, loop: true, q: 'now', name: 'Stunned (a dummy on a spring)',
      tr: { 'board.rx': osc(.3, 4, 0), 'board.ry': osc(.2, 2, .5), 'lift.py': { k: [[0, -1]], o: [[.6, 4, 0, 1]] }, 'rider.rx': osc(.18, 2, 0), 'rider.rz': osc(.14, 3, .3),
        'head.rz': osc(.25, 2, .2), 'arm.rz': osc(.2, 4, 0), 'arm.rx': osc(.15, 4, .25), 'fx.dim': .3, 'fx.trail': -.4 },
      note: 'The door bucks under it and the whole rigid dummy sways back and forth on its post like a practice dummy on a spring, head lolling, the crow flapping. It never falls.' }
  }
});
for (const id of M.CAT) if (!def.clips[id]) def.clips[id] = crossbar;
})(typeof window !== 'undefined' ? window : globalThis);
