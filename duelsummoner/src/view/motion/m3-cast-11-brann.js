// ---------- Motion cast: Brann, Golem Smith (Open Desert, Earth). DESIGN ONLY. Parts: card trail legs torso armL armR head pet.
// The rune hammer is built into armR (the back arm) and rests over his shoulder: armR.rx > 0 swings the head up over and down in front.
// How he moves: an anvil on legs. Low, square, slow to start and impossible to stop. Every move is a forge stroke: a lift, a hang, a hit on
// the beat. He lands deep and late and comes up grumbling. The doorstep golem behind him copies him a beat late and he pretends not to notice.
(function (G) {
'use strict';
const M = G.DSMotion, { poses, merge, osc, TAU, PI } = M;
// poses that hold each channel until it is named again; the last pose sends every channel it does not name back to rest
const seq = list => { const tr = poses(list, { keep: true }), last = list[list.length - 1][1]; for (const c in tr) if (!(c in last)) tr[c][tr[c].length - 1][1] = 0; return tr; };
// a track drawn from a function of t (sampled finely, so swings and shakes stay smooth)
const fnk = (f, n) => { n = n || 96; const k = []; for (let i = 0; i <= n; i++) k.push([i / n, f(i / n), 'l']); return k; };
const bump = (t, a, b) => t <= a || t >= b ? 0 : Math.sin(PI * (t - a) / (b - a));
// the forge stroke: turn the shoulders to the nose, cock the hammer high behind, bring it over and down onto the card
const COCK = { 'upper.ry': .75, 'armR.rx': -.45, 'armR.rz': -.25, 'rider.crouch': .15, 'head.ry': .45, 'head.rx': .1, 'armL.rz': .45 };
const HIT = { 'upper.ry': .85, 'upper.rx': .26, 'armR.rx': 2.15, 'armR.rz': -.05, 'rider.crouch': .62, 'head.ry': .4, 'head.rx': .3, 'armL.rz': .25, 'lift.py': -.7, 'board.rz': -.05 };
const UP = { 'upper.ry': .8, 'upper.rx': .1, 'armR.rx': .7, 'armR.rz': -.15, 'rider.crouch': .35, 'head.rx': .15, 'lift.py': 0, 'board.rz': 0 };

M.cast('brann', {
  name: 'Brann', about: 'An anvil on legs: low, square, slow to start and impossible to stop. Every move is a forge stroke on the beat; he lands deep and late, and the golem copies him a beat behind.',
  style: { w: .9, snap: .4, float: .2, flair: .35, bounce: .65, lean: .45, tuck: .7, arms: 'prop', spin: 1, el: 'Earth' },
  clips: {
    idle: S => ({ len: 4, loop: true, q: 'bar', mood: true, name: 'Idle on the card',
      tr: { 'lift.py': osc(.45, 1, 0), 'lift.rx': osc(.02, 1, .25), 'rider.crouch': { k: [[0, .24]], o: [[-.1, 4, 0, 2]] },
        'torso.rx': { k: [[0, .08]], o: [[-.03, 4, .06, 2]] }, 'upper.ry': osc(.06, 1, .2), 'upper.rz': osc(.025, 2, .1),
        'head.ry': { k: [[0, .08]], o: [[.2, 1, .3]] }, 'head.rx': osc(-.07, 2, .1, 2),
        'armR.rx': { k: [[0, .06]], o: [[.08, 2, .12, 2]] }, 'armL.rz': { k: [[0, .14]], o: [[.03, 2, 0]] }, 'armL.rx': { k: [[0, -.12]], o: [[.04, 2, .3]] },
        'pet.py': { k: [[0, .55]], o: [[.55, 4, 0, 1]] }, 'pet.rz': osc(.07, 2, .25), 'pet.ry': osc(.12, 1, .6) },
      note: 'Square on the card, the hammer weighed on his shoulder on beats one and three, the beard nodding. Behind him the doorstep golem bobs on every beat, a hair late.' }),
    fidget_a: S => { const L = 8, b = n => n / L, strikes = [2, 3, 4, 5], list = [[0, {}], [b(1), COCK, 's']];
      for (const s of strikes) { list.push([b(s - .5), Object.assign({}, COCK, { 'armR.rx': -.6, 'rider.crouch': .1 }), 'q']); list.push([b(s), HIT, 'i']); list.push([b(s + .25), UP, 'o']); }
      list.push([b(6), { 'upper.ry': .15, 'armR.rx': 0, 'head.ry': -.7, 'head.rx': .15, 'rider.crouch': .25, 'armL.rz': .3 }, 's']);
      list.push([b(7), { 'upper.ry': .05, 'head.ry': -.35, 'head.rx': .25, 'rider.crouch': .2 }, 's']); list.push([1, {}, 's']);
      return { name: 'Strikes the nose in time', len: L, q: 'bar',
        tr: merge(seq(list), { 'pet.rz': fnk(t => .28 * Math.sin(t * TAU * 12) * bump(t, b(5.6), b(7.6))), 'pet.ry': fnk(t => .35 * Math.sin(t * TAU * 2) * bump(t, b(5.5), b(8))),
          'pet.py': fnk(t => 1.4 * Math.max(0, Math.sin(t * TAU * 4)) * bump(t, b(1.5), b(5.5))) }),
        ev: [[b(2), 'element'], [b(3), 'element'], [b(4), 'element'], [b(5), 'element']],
        note: 'He turns to the nose and strikes it four times on the beat, sparks off every hit. Then he glances back: the golem is shaking the dust off itself, and he looks away before it sees him look.' }; },
    fidget_b: S => { const L = 8, b = n => n / L;
      return { name: 'Pretends not to notice the golem', len: L, q: 'bar',
        tr: seq([[0, {}], [b(1), { 'pet.px': 2.2, 'pet.py': 1.8, 'pet.rz': .15 }, 'q'], [b(1.5), { 'pet.px': 2.8, 'pet.py': 0, 'pet.rz': -.1 }, 'i'],
          [b(2), { 'head.ry': -.55, 'head.rx': .35, 'upper.ry': -.12, 'rider.crouch': .2, 'pet.rz': .2, 'pet.rx': .15 }, 's'],
          [b(2.75), { 'head.ry': .7, 'head.rx': -.22, 'upper.ry': .18, 'armL.rx': -.55, 'armL.rz': -.25, 'torso.rx': -.06, 'pet.rz': -.12, 'pet.rx': 0 }, 'b'],
          [b(4), { 'head.ry': .65, 'head.rx': -.25, 'pet.py': 0, 'pet.rz': -.2, 'pet.ry': -.4 }, 's'],
          [b(5), { 'head.ry': -.35, 'head.rx': .2, 'upper.ry': .05 }, 'q'], [b(5.25), { 'head.ry': -.4 }, 's'],
          [b(5.75), { 'pet.py': 2.6, 'pet.ry': .2, 'pet.rz': .2 }, 'o'], [b(6), { 'head.ry': .6, 'head.rx': -.2, 'upper.ry': .15, 'pet.py': 0 }, 'b'],
          [b(7), { 'head.ry': .1, 'head.rx': .3, 'armL.rx': -.2, 'armL.rz': .1, 'pet.rz': 0, 'pet.ry': 0 }, 's'], [b(7.4), { 'head.rx': .05 }, 's'], [1, {}, 's']]),
        note: 'The golem shuffles up and bumps his boot. He looks down, then sharply away, chin up. A sneaked glance back, caught; away again. Then the smallest gruff nod, to nobody.' }; },
    taunt: { name: 'Thumps his chest', len: 2, q: 'beat',
      tr: seq([[0, {}], [.18, { 'armL.rx': -1.25, 'armL.rz': -.45, 'upper.rx': -.08, 'rider.crouch': .35, 'head.rx': -.1, 'pet.py': .5 }, 'o'], [.3, { 'armL.rx': -.7, 'armL.rz': -.1, 'rider.crouch': .15 }, 's'],
        [.43, { 'armL.rx': -1.3, 'armL.rz': -.5, 'rider.crouch': .4, 'lift.py': -.5, 'pet.py': 2 }, 'o'], [.62, { 'armL.rx': -.4, 'armL.rz': .15, 'head.rx': -.3, 'upper.rx': -.12, 'torso.rx': -.08, 'rider.crouch': .1, 'lift.py': .4, 'pet.py': 0 }, 'b'],
        [.85, { 'head.rx': -.25 }, 's'], [1, {}, 's']]),
      ev: [[.18, 'taunt'], [.43, 'element']], note: 'Two thumps of the fist on the chest, on the beat, then the chin goes up: try me. The golem hops on the second thump.' },
    signature: S => ({ name: 'The Fourth Stone (signature)', len: 3, unit: 'sim', q: 'now', grp: 'Specials', wrap: true,
      tr: merge(seq([[0, { 'rider.crouch': 1, 'torso.rx': .4, 'armR.rx': -.35, 'armL.rz': .3, 'pet.py': 0 }],
        [.1, { 'rider.crouch': -.1, 'rider.py': 2.5, 'torso.rx': .1, 'board.rz': .4, 'armR.rx': -.7, 'armL.rz': 1.1, 'demo.py': 6, 'fx.trail': 1.2, 'pet.py': 2 }, 'o'],
        [.3, { 'rider.crouch': .75, 'rider.py': 5, 'board.py': 2.5, 'board.rz': 0, 'torso.rx': .3, 'armR.rx': -.85, 'armR.rz': -.4, 'armL.rz': 1.5, 'demo.py': 18, 'pet.py': 0 }, 'o'],
        [.5, { 'rider.crouch': .35, 'rider.py': 6, 'board.py': 2.2, 'torso.rx': 0, 'upper.rx': -.18, 'upper.ry': .5, 'armR.rx': -2.5, 'armR.rz': -.3, 'armL.rz': 1.9, 'head.rx': -.35, 'demo.py': 22, 'fx.glow': 1.5, 'fx.trail': 2 }, 's'],
        [.62, { 'rider.crouch': .55, 'rider.py': 4.5, 'board.py': 1.4, 'upper.ry': .7, 'upper.rx': -.1, 'armR.rx': -2.3, 'armR.rz': -.3, 'head.rx': -.1, 'demo.py': 18 }, 's'],
        [.78, Object.assign({}, HIT, { 'upper.rx': .38, 'armR.rx': 2.3, 'rider.crouch': 1.05, 'rider.py': 0, 'board.py': 0, 'armL.rz': .3, 'head.rx': .35, 'demo.py': 0, 'lift.py': -2.8, 'fx.glow': 2, 'fx.trail': .5 }), 'i'],
        [.88, Object.assign({}, UP, { 'armR.rx': 1.4, 'rider.crouch': .5, 'lift.py': .5, 'fx.glow': 1, 'pet.py': 3 }), 'o'], [1, {}, 'e']]),
        { 'board.rx': [[0, 0], [.12, 0], [.62, -TAU, 's'], [1, -TAU]] }),
      ev: [[.1, 'pop'], [.12, 'trick', 'The Fourth Stone'], [.5, 'glyph'], [.78, 'land', 'slam'], [.79, 'element']],
      note: 'He hauls the anvil slab up off the sand in one slow kickflip, cocks the hammer overhead at the top, then drives the card back down hammer first like a headstone set in the road. The ground rings and the golem is bounced into the air.' }),
    story_entrance: S => { const L = 20, b = n => n / L, cock = n => [b(n - .5), Object.assign({}, COCK, { 'armR.rx': -.6 }), 'q'], hit = n => [b(n), HIT, 'i'], up = n => [b(n + .25), UP, 'o'];
      return { name: 'Out of the Anvil Beard', len: L, q: 'bar', mouthOpen: 4,
        tr: merge(seq([[0, { 'rider.crouch': 1, 'upper.rx': .4, 'head.rx': .4, 'armR.rx': -.3, 'armL.rx': -.6, 'fx.glow': 1 }], [b(4), { 'rider.crouch': 1, 'upper.rx': .4, 'head.rx': .35 }, 's'],
          [b(5), { 'rider.crouch': .55, 'upper.rx': .1, 'head.rx': -.1, 'armL.rx': -.2, 'fx.glow': .5 }, 'q'], [b(6), { 'rider.crouch': .7, 'upper.rx': .05, 'head.rx': .1, 'lift.py': -1.2, 'armR.rx': -.4, 'fx.glow': 0 }, 'i'],
          [b(6.5), { 'rider.crouch': .25, 'lift.py': 0, 'head.rx': -.15, 'armR.rx': 0, 'armL.rx': 0 }, 'o'],
          [b(7), { 'head.ry': -.6, 'upper.ry': -.15, 'head.rx': .15 }, 's'], [b(8), { 'head.ry': .1, 'upper.ry': 0, 'head.rx': -.05, 'rider.crouch': .35, 'torso.rx': .1 }, 's'],
          [b(9), { 'head.ry': .25, 'rider.crouch': .45, 'torso.rx': -.05, 'lift.rx': -.15 }, 'o'], [b(9.5), { 'lift.rx': 0, 'rider.crouch': .2 }, 's'],
          cock(10), hit(10), up(10), cock(11), hit(11), up(11), cock(12), hit(12), up(12), cock(13), hit(13), up(13),
          [b(14), Object.assign({}, COCK, { 'armR.rx': -.9, 'armR.rz': -.45, 'head.rx': -.25, 'rider.crouch': .05, 'upper.rx': -.1 }), 's'],
          [b(15), Object.assign({}, COCK, { 'armR.rx': -.95, 'armR.rz': -.45, 'head.rx': -.3, 'rider.crouch': .05, 'upper.rx': -.12 }), 's'],
          [b(16), { 'upper.ry': .1, 'upper.rx': 0, 'armR.rx': 0, 'armR.rz': 0, 'head.ry': 0, 'head.rx': .3, 'rider.crouch': .3, 'armL.rz': .1 }, 'x'],
          [b(16.5), { 'armL.rx': .45, 'armL.rz': .05, 'head.rx': .2, 'head.ry': .2 }, 's'],
          [b(17), { 'armL.rx': -1.45, 'armL.rz': .5, 'upper.ry': -.1, 'head.rx': -.05, 'head.ry': .35, 'rider.crouch': .3, 'fx.glow': 1.6 }, 'b'],
          [b(18), { 'armL.rx': -1.2, 'armL.rz': .4, 'fx.glow': .6 }, 's'], [b(19), { 'armL.rx': -.2, 'armL.rz': .1, 'head.rx': .15, 'head.ry': .1, 'rider.crouch': .2, 'fx.glow': 0 }, 's'], [1, {}, 's']]),
          { 'head.rz': fnk(t => .22 * Math.sin((t - b(16)) * L * PI * 2) * bump(t, b(16), b(17))), 'demo.px': [[0, 0], [b(7), 0], [b(9), 4, 's'], [b(18), 4], [1, 0, 's']],
            'pet.py': [[0, 0], [b(6.5), 0], [b(7.25), 5, 'o'], [b(7.75), 0, 'i'], [b(17), 0], [b(17.4), 2.5, 'o'], [b(17.8), 0, 'i'], [1, 0]],
            'pet.rz': fnk(t => .3 * Math.sin(t * L * PI * 4) * bump(t, b(7.75), b(9.25)) + .2 * Math.sin(t * L * PI) * bump(t, b(10), b(14))) }),
        ev: [[0, 'mouth_rise'], [b(3), 'mouth_part'], [b(4), 'mouth_open'], [b(5), 'mouth_out'], [b(6), 'land', 'heavy'], [b(7.75), 'land', 'light'], [b(8), 'mouth_close'],
          [b(10), 'element'], [b(11), 'element'], [b(12), 'element'], [b(13), 'element'], [b(14), 'glyph'], [b(17), 'summon', 'Pebble Golemling']],
        line: 'Four stones. I cut four. Don\'t ask me about the fifth.',
        note: 'The Anvil Beard opens and he stumps out crouched, stands, and stamps the card down; the doorstep golem tumbles out after him and shakes off the dust. He rides up, faces you, and strikes the nose four times: one for each headstone he cut. He cocks the hammer for a fifth, holds it, and lowers it with a shake of the head. Then he flicks a card out and the Pebble Golemling drops in on the beat.' }; },
    select_pose: { name: 'Picked', len: 8, loop: true, q: 'bar',
      tr: { 'lift.py': osc(.6, 2, 0), 'rider.crouch': { k: [[0, .22]], o: [[-.07, 8, 0, 2]] }, 'upper.ry': { k: [[0, .32]], o: [[.05, 1, 0]] }, 'upper.rx': -.05,
        'head.ry': { k: [[0, .4]], o: [[.1, 1, .2]] }, 'head.rx': { k: [[0, -.14]], o: [[.04, 2, .1]] }, 'head.rz': osc(.03, 1, .4),
        'armR.rx': { k: [[0, .18]], o: [[.05, 2, .2, 2]] }, 'armL.rz': { k: [[0, .42]], o: [[.03, 2, 0]] }, 'armL.rx': .25, 'torso.rx': -.06,
        'pet.py': { k: [[0, .5]], o: [[.5, 2, 0, 1]] }, 'pet.ry': { k: [[0, .45]], o: [[.15, 1, 0]] }, 'pet.rz': osc(.06, 4, .2) },
      note: 'Three-quarter to you, chest out, the hammer cocked a little proud on his shoulder and the free fist on his hip. The golem peeks round his boots and hops twice a bar.' },
    summon_in: { name: 'Slaps a card on the nose', len: 2, q: 'beat',
      tr: seq([[0, {}], [.2, { 'armL.rx': .45, 'armL.rz': .05, 'upper.ry': .3, 'head.ry': .35, 'head.rx': .2, 'rider.crouch': .3, 'armR.rx': -.4 }, 'o'],
        [.45, { 'armL.rx': -1.35, 'armL.rz': .35, 'upper.ry': .7, 'upper.rx': .22, 'armR.rx': 1.7, 'head.rx': .3, 'rider.crouch': .6, 'lift.py': -.6, 'fx.glow': 1.6 }, 'i'],
        [.6, { 'armL.rx': -1.2, 'armL.rz': .3, 'upper.ry': .55, 'upper.rx': .08, 'armR.rx': .6, 'rider.crouch': .35, 'lift.py': 0, 'fx.glow': .8 }, 'o'], [1, {}, 's']]),
      ev: [[.45, 'summon'], [.46, 'element']], note: 'A card pulled from the apron and slapped down on the nose with the hammer coming down behind it: the summon is struck out on the beat.' },
    victory: S => ({ name: 'Hammer to the sky, then leans on it', len: 8, q: 'bar',
      tr: merge(seq([[0, {}], [.1, { 'rider.crouch': .8, 'torso.rx': .3, 'armR.rx': -.3 }, 'i'],
        [.2, { 'rider.crouch': -.15, 'rider.py': 3, 'lift.py': 2, 'armR.rx': -1.0, 'armR.rz': -1.25, 'armL.rz': 2.4, 'head.rx': -.45, 'torso.rx': -.05, 'fx.glow': 2 }, 'o'],
        [.32, { 'rider.crouch': .9, 'rider.py': 0, 'lift.py': -1.3, 'armR.rx': -.9, 'armR.rz': -1.1, 'armL.rz': 2, 'head.rx': -.2, 'torso.rx': .25, 'fx.glow': 1.2 }, 'i'],
        [.45, Object.assign({}, HIT, { 'lift.py': 0, 'rider.crouch': .45, 'armL.rz': .5, 'armL.rx': .2, 'head.rx': -.15, 'head.ry': .2, 'fx.glow': .8 }), 'i'],
        [.75, Object.assign({}, HIT, { 'lift.py': 0, 'rider.crouch': .4, 'upper.rx': .2, 'armL.rz': .5, 'armL.rx': .2, 'head.rx': -.2, 'head.ry': .1, 'fx.glow': .4 }), 's'],
        [.88, { 'armR.rx': .1, 'upper.ry': .1, 'head.rx': .2, 'rider.crouch': .2 }, 's'], [1, {}, 's']]),
        { 'pet.py': fnk(t => 2.2 * Math.max(0, Math.sin(t * 8 * PI)) * bump(t, .4, .85)), 'pet.rz': fnk(t => .15 * Math.sin(t * 8 * PI) * bump(t, .4, .85)) }),
      ev: [[.2, 'victory'], [.32, 'land', 'heavy'], [.45, 'element']], note: 'A short heavy hop with the hammer thrown up to the sky, a landing that shakes the card, then the hammer head planted on the nose and both weight and grin leaned on it. The golem bounces beside him.' }),
    defeat: { name: 'Down on one knee', len: 8, q: 'bar',
      tr: seq([[0, {}], [.1, { 'upper.rx': -.3, 'head.rx': -.4, 'board.rx': .25, 'lift.px': -2, 'armR.rx': -.4, 'fx.dim': .3 }, 'o'],
        [.32, { 'rider.crouch': 1.15, 'upper.rx': .5, 'head.rx': .6, 'armR.rx': 1.9, 'upper.ry': .3, 'armL.rx': -.5, 'armL.rz': .05, 'board.rx': -.08, 'lift.px': 0, 'lift.py': -4, 'fx.dim': .6, 'fx.trail': -1 }, 's'],
        [.6, { 'pet.px': 2.4, 'pet.rz': .15, 'armL.rx': -.75 }, 's'],
        [.8, { 'rider.crouch': 1.2, 'upper.rx': .55, 'head.rx': .7, 'armR.rx': 1.95, 'upper.ry': .3, 'armL.rx': -.8, 'armL.rz': .05, 'board.rx': 0, 'lift.py': -7, 'lift.rz': -.06, 'pet.px': 2.4, 'pet.rz': .1, 'fx.dim': .75, 'fx.trail': -1 }, 's'],
        [1, { 'rider.crouch': 1.2, 'upper.rx': .55, 'head.rx': .7, 'armR.rx': 1.95, 'upper.ry': .3, 'armL.rx': -.8, 'armL.rz': .05, 'lift.py': -7.5, 'lift.rz': -.06, 'pet.px': 2.4, 'pet.rz': .1, 'fx.dim': .8, 'fx.trail': -1 }, 's']]),
      ev: [[.05, 'ko'], [.1, 'defeat']], note: 'Knocked back, he drops to one knee on the sinking card, the hammer head slumped onto the nose. The golem shuffles up against him and he lets it. Dim, but still on the card.' },
    meet_talk: { name: 'Gruff at the ring', len: 4, loop: true, q: 'bar',
      tr: { 'lift.py': osc(.4, 1, 0), 'rider.crouch': { k: [[0, .22]], o: [[-.08, 4, 0, 2]] }, 'armL.rx': { k: [[0, -.75]], o: [[-.22, 4, .1, 2]] }, 'armL.rz': { k: [[0, .2]], o: [[.06, 2, 0]] },
        'head.rx': osc(-.09, 4, .1, 2), 'head.ry': osc(.15, 1, 0), 'armR.rx': { k: [[0, .08]], o: [[.08, 2, .15, 2]] }, 'upper.ry': osc(.06, 1, .25),
        'pet.py': { k: [[0, .4]], o: [[.4, 2, .25, 1]] }, 'pet.rz': osc(.05, 2, 0) },
      note: 'He talks like he forges: the front fist chops down on every beat, the beard nods with it, the hammer weighed on the shoulder each half bar.' },
    hit_heavy: { name: 'Takes it like a rock', len: 1.5, q: 'now', add: true,
      tr: seq([[0, {}], [.12, { 'upper.rx': -.25, 'head.rx': -.32, 'head.ry': .2, 'rider.crouch': .55, 'armR.rx': -.35, 'armL.rz': .6, 'board.rx': .32, 'board.ry': .2, 'lift.px': -1.2, 'lift.py': -1.2, 'pet.py': 2.6, 'pet.rz': .35, 'fx.dim': .45 }, 'o'],
        [.4, { 'upper.rx': .18, 'head.rx': .1, 'head.ry': 0, 'rider.crouch': .5, 'armR.rx': .2, 'armL.rz': .2, 'board.rx': -.12, 'board.ry': -.05, 'lift.px': -.4, 'lift.py': 0, 'pet.py': 0, 'pet.rz': -.2, 'fx.dim': .2 }, 'i'],
        [.7, { 'rider.crouch': .2, 'upper.rx': .05, 'board.rx': .04, 'pet.rz': .08 }, 's'], [1, {}, 'e']]),
      ev: [[.05, 'hit', 'heavy']], note: 'The card skids, but he barely moves: he sinks into his knees, the hammer jolts on his shoulder, and he leans back into the blow. The golem is knocked into the air.' },
    land_heavy: { name: 'Land, heavy (anvil drop)', len: 1.5, unit: 'beat', q: 'now',
      tr: seq([[0, { 'demo.py': 9 }], [.1, { 'rider.crouch': 1.15, 'torso.rx': .55, 'head.rx': .25, 'armR.rx': .6, 'armL.rz': .2, 'armL.rx': -.3, 'board.rz': -.08, 'board.rx': .06, 'lift.py': -3, 'pet.py': 3, 'demo.py': 0, 'fx.glow': 1.2 }, 'i'],
        [.35, { 'rider.crouch': 1.05, 'torso.rx': .45, 'armR.rx': .35, 'lift.py': -2.4, 'board.rz': 0, 'board.rx': 0, 'pet.py': 0, 'fx.glow': .4 }, 's'],
        [.7, { 'rider.crouch': .3, 'torso.rx': .12, 'armR.rx': 0, 'head.rx': -.05, 'lift.py': .3, 'armL.rz': .3, 'armL.rx': 0 }, 'q'], [1, {}, 'e']]),
      ev: [[.1, 'land', 'heavy'], [.11, 'element']], note: 'He lands like a dropped anvil: knees all the way down, the hammer swinging forward with the weight, a long hold at the bottom, then up slow. The golem is bounced off the card.' },
    slam_drop: { name: 'Slam Drop (hammer first)', len: 1.5, unit: 'beat', q: 'now',
      tr: seq([[0, { 'demo.py': 20 }], [.25, Object.assign({}, COCK, { 'armR.rx': -1.05, 'armR.rz': -.55, 'armL.rz': 1.9, 'rider.py': 3, 'rider.crouch': -.1, 'head.rx': -.35, 'board.rz': .3, 'demo.py': 22 }), 'o'],
        [.62, Object.assign({}, HIT, { 'armR.rx': 2.3, 'rider.crouch': 1.05, 'upper.rx': .4, 'demo.py': 1, 'rider.py': 0, 'board.rz': -.15 }), 'i'],
        [.7, Object.assign({}, HIT, { 'armR.rx': 2.25, 'rider.crouch': 1.1, 'upper.rx': .42, 'lift.py': -2.8, 'demo.py': 0, 'fx.glow': 2, 'pet.py': 3 }), 'i'], [1, {}, 'e']]),
      ev: [[.68, 'land', 'slam'], [.7, 'element']], note: 'The hammer goes up overhead and he rides it down: hammer head and card hit the ground together and the ring goes out round him.' },
    ollie: S => ({ name: 'Ollie (heavy)', len: 1.5, unit: 'sim', q: 'now',
      tr: seq([[0, { 'rider.crouch': .95, 'torso.rx': .4, 'armR.rx': -.2 }], [.15, { 'rider.crouch': -.1, 'rider.py': 1.4, 'board.rz': .45, 'torso.rx': .1, 'armL.rz': .9, 'armR.rx': -.5, 'demo.py': 4 }, 'o'],
        [.38, { 'rider.py': 2.6, 'rider.crouch': .7, 'board.py': 1.6, 'board.rz': -.04, 'armL.rz': .7, 'armR.rx': -.3, 'demo.py': 11 }, 'o'], [.6, { 'rider.py': 2, 'rider.crouch': .6, 'board.py': 1.2, 'demo.py': 11 }, 's'],
        [.84, { 'rider.crouch': 1.05, 'torso.rx': .4, 'armL.rz': .3, 'armR.rx': .4, 'lift.py': -1.2, 'demo.py': 0 }, 'i'], [1, {}, 's']]),
      ev: [[.15, 'pop'], [.84, 'land', 'heavy']], note: 'A low, stubborn pop: the knees come up tight, the card barely clears the sand, and the landing goes all the way down.' }),
    stun: { name: 'Stunned (plants the hammer)', len: 4, loop: true, q: 'now',
      tr: { 'board.rx': osc(.3, 4, 0), 'board.rz': osc(.16, 3, .2), 'board.ry': osc(.14, 2, .5), 'lift.py': { k: [[0, -1.2]], o: [[.7, 4, 0, 1]] }, 'rider.crouch': { k: [[0, .8]], o: [[.08, 4, 0]] },
        'upper.ry': .7, 'upper.rx': { k: [[0, .2]], o: [[-.12, 4, .1]] }, 'upper.rz': osc(.1, 3, .3), 'armR.rx': { k: [[0, 2.05]], o: [[.08, 4, .2]] }, 'armL.rz': { k: [[0, 1.3]], o: [[.5, 4, 0]] },
        'head.ry': osc(.3, 2, 0), 'head.rx': .2, 'pet.rz': osc(.3, 4, .5), 'pet.py': { k: [[0, .6]], o: [[.6, 4, .25, 1]] }, 'fx.dim': .3, 'fx.trail': -.4 },
      note: 'The card bucks under him, so he jams the hammer head down on the nose and holds on to it, the free arm flailing. The golem rattles about behind him. He never falls.' },
    cruise: S => ({ name: 'Cruise (stumping)', len: 2, loop: true, q: 'beat', mood: true,
      tr: { 'lift.py': osc(.5, 1, 0), 'lift.rz': osc(.02, 1, .1), 'rider.crouch': { k: [[0, .35]], o: [[-.12, 2, 0, 2]] }, 'torso.rx': { k: [[0, .2]], o: [[-.04, 2, .05, 2]] },
        'armR.rx': { k: [[0, .05]], o: [[.07, 2, .1, 2]] }, 'armL.rz': { k: [[0, .3]], o: [[.05, 1, 0]] }, 'armL.rx': osc(-.18, 1, 0), 'head.rx': osc(-.06, 2, .12, 2), 'head.ry': .1,
        'pet.py': { k: [[0, .5]], o: [[.5, 2, 0, 1]] }, 'pet.rz': osc(.06, 1, .3), 'fx.trail': .5 },
      note: 'Leaning into it like he is walking uphill into the wind: knees pump hard on each beat, the free fist swinging, the hammer bouncing on the shoulder.' })
  }
});
})(typeof window !== 'undefined' ? window : globalThis);
