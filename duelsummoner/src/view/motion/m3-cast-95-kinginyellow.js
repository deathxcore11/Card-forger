// ---------- Motion cast: The King in Yellow, head of the Court Beyond the Seal (Court god 5 of 5, the missing fifth seat). DESIGN ONLY.
// Parts (every skin, same names; a skin lacks some, the engine skips them): card trail legs (the robe) torso tail heart (the Fifth Seal burning in the open chest) head, the head's own
//   mask (the Pallid Mask; mask.py < 0 with mask.pz > 0 slides it down off the face, mask.rx tips its top away) and ringA (the floating crown), cape (the fan of rising tatters), halo (the
//   two suns and their arms), twin, armL (+x, the front arm) with held (its child: the staff, the mask on a stick, the play, the orb), armR (-x, the back arm: the hand that goes to the mask).
//   Skin pieces: cocoon, wheel, pages, ringB, lure, censer, orbA, shadow, tendril, vortex, court. The model's own idle already turns and sways most of them; these channels add on top.
//   Cloth of Gold has no ringA. The Last Act has no mask part: the mask is already lowered in armR's hand, so every "hand to the mask" move there reads as him lifting it back toward the empty hood.
// How it moves: stately and theatrical, and above all still. He does not ride the card, he is carried on it like a king on a litter. Every gesture is a stage gesture made once, slowly, and held.
//   The stillness is the menace: when the head does turn, it is the only thing moving. His biggest beat is the hand going to the mask and the mask coming down, with nothing behind it.
//   Court tempo 62 / 68 / 54.
(function (G) {
'use strict';
const M = G.DSMotion, { poses, merge, osc, TAU, PI } = M;
const seq = list => { const tr = poses(list, { keep: true }), last = list[list.length - 1][1]; for (const c in tr) if (!(c in last)) tr[c][tr[c].length - 1][1] = 0; return tr; };
const fnk = (f, n) => { n = n || 120; const k = []; for (let i = 0; i <= n; i++) k.push([i / n, f(i / n), 'l']); return k; };
const bump = (t, a, b) => t <= a || t >= b ? 0 : Math.sin(PI * (t - a) / (b - a));
const turn = (t0, t1, r, e) => [[0, 0], [t0, 0], [t1, r, e || 'x'], [Math.min(1, t1 + .004), 0, 'h']];
const mg = (...sets) => { const o = {}; for (const t of sets) for (const c in t) o[c] = c in o ? ((a, b) => fnk(x => M.at(a, x, 1) + M.at(b, x, 1), 192))(o[c], t[c]) : t[c]; return o; };

// ---- every extra the ten looks can carry, alive on the beat. L beats; k how much; env fades it in and out for a one-shot
const ex = (L, k, env) => { k = k == null ? 1 : k; const c = Math.max(1, Math.round(L / 4)), T = o => env ? { o, env } : { o };
  return {
    'heart.s': T([[-.06 * k, L, 0, 2]]), 'ringA.py': T([[.5 * k, c, 0]]), 'ringA.ry': T([[.12 * k, c, .25]]), 'halo.s': T([[.014 * k, c, .1]]), 'halo.rz': T([[.03 * k, c, 0]]),
    'cape.rx': T([[.04 * k, c, .2]]), 'cape.rz': T([[.025 * k, 2 * c, .6]]), 'cape.sy': T([[.02 * k, c, 0]]), 'tail.ry': T([[.05 * k, c, .3]]), 'twin.py': T([[.4 * k, c, .5]]),
    'held.rz': T([[.03 * k, c, .15]]), 'cocoon.s': T([[.03 * k, c, 0]]), 'cocoon.rz': T([[.04 * k, c, .4]]), 'wheel.rz': T([[.1 * k, c, 0]]), 'pages.rz': T([[.12 * k, 2 * c, 0]]),
    'ringB.ry': T([[.14 * k, c, 0]]), 'lure.rz': T([[.12 * k, c, .1]]), 'lure.rx': T([[.08 * k, 2 * c, .35]]), 'censer.rz': T([[.16 * k, c, 0]]), 'censer.rx': T([[.08 * k, c, .25]]),
    'orbA.ry': T([[.12 * k, c, 0]]), 'orbA.s': T([[.02 * k, c, .3]]), 'shadow.sx': T([[.04 * k, c, 0]]), 'shadow.sz': T([[.04 * k, c, .5]]),
    'tendril.rz': T([[.06 * k, c, .2]]), 'tendril.rx': T([[.05 * k, 2 * c, .5]]), 'vortex.rz': T([[.12 * k, c, 0]]), 'vortex.s': T([[.02 * k, c, .25]]), 'court.ry': T([[.1 * k, c, .3]]), 'court.s': T([[.012 * k, c, 0]]) }; };
const GLOW = (L, a) => ({ k: [[0, .3]], o: [[-(a == null ? .22 : a), Math.max(1, Math.round(L / 4)), 0, 2]] });
// a lean of the whole standing body from the feet (the robe leans part of the way, so the join at the waist does not shear)
const LEAN = a => ({ 'upper.rx': a, 'legs.rx': a * .55 }), LEANZ = a => ({ 'upper.rz': a, 'legs.rz': a * .55 });
const TOUCH = k => { k = k == null ? 1 : k; return { 'armR.rx': -2.05 * k, 'armR.rz': .35 * k }; };          // the long back hand raised before the mask (the arm is too long to touch it: he commands it from a hand's breadth away)
const MASK = k => ({ 'mask.py': -9 * k, 'mask.pz': 3.5 * k, 'mask.rx': .45 * k });                                           // the mask slid down off the face (1 is fully lowered)
const LOWER = k => ({ 'armR.rx': -2.05 + .75 * k, 'armR.rz': .35, ...MASK(k) });                       // hand and mask coming down together
const PRESENT = a => ({ 'armL.rz': a, 'armL.rx': -.35 * a });                                                              // the front arm sweeps out with what it holds: "behold"
const BIG = (a, b, c) => ({ 'halo.s': a, 'heart.s': b, 'ringA.py': 6 * c, 'cape.sy': .5 * a, 'vortex.s': a, 'court.s': .6 * a });   // the suns swell, the Seal in the chest burns up, the crown lifts
const MEET = 'The fifth seat was never empty. You have been sitting in it.';
const L8 = 8, L24 = 24;

M.cast('kinginyellow', {
  name: 'The King in Yellow', about: 'Stately, theatrical and still: carried on the card like a king on a litter. Each gesture is a stage gesture, made once, slowly, and held. When the long hand goes to the Pallid Mask everything dims, and there is nothing behind it.',
  style: { w: .8, snap: .08, float: .6, flair: .7, bounce: .03, lean: .12, tuck: .08, arms: 'prop', spin: -1, el: 'Dark', glow: 0xf2b81e, accent: 0xfff1c9, noSpin: ['halo', 'held'] },
  clips: {
    idle: S => ({ len: 4, loop: true, q: 'bar', mood: true, name: 'Idle, enthroned',
      tr: mg(ex(4, 1), {
        'lift.py': osc(.7, 1, 0), 'lift.rz': osc(.006, 1, 0), 'rider.crouch': { k: [[0, .03]], o: [[-.015, 4, 0, 2]] }, 'upper.rx': { k: [[0, -.02]], o: [[-.006, 4, .05, 2]] },
        'torso.sy': osc(.01, 1, .1), 'legs.sx': osc(.008, 1, 0), 'legs.sz': osc(.008, 1, .25),
        'head.rz': [[0, 0], [.6, 0], [.68, .14, 's'], [.9, .14], [1, 0, 's']], 'head.rx': { k: [[0, -.03]], o: [[-.012, 4, .1, 2]] },
        'armL.rz': { k: [[0, .1]], o: [[.02, 1, 0]] }, 'armL.rx': -.08, 'armR.rz': { k: [[0, -.05]], o: [[.015, 1, .5]] }, 'armR.rx': osc(.02, 1, .2), 'fx.glow': GLOW(4) }),
      note: 'He does not move. He is carried on the card, upright, the mask turned to you; the Seal in his chest swells on every beat, the tatters breathe, the crown floats. Once a bar the head tips a little to one side, as if you had said something.' }),
    fidget_a: S => { const L = L8, B = n => n / L;
      const tr = mg(seq([[0, {}], [B(1.5), { ...TOUCH(1), 'head.rx': .06, 'head.rz': -.06, 'fx.dim': .15 }, 'x'], [B(2), { ...TOUCH(1), 'head.rx': .06, 'head.rz': -.06, 'fx.dim': .2 }, 's'],
        [B(3), { ...LOWER(.3), 'head.rx': .1, 'head.rz': -.08, ...BIG(-.1, .2, -.05), 'fx.dim': .5 }, 's'], [B(5), { ...LOWER(.34), 'head.rx': .1, 'head.rz': -.08, ...BIG(-.12, .3, -.05), 'fx.dim': .58 }, 's'],
        [B(5.5), { ...TOUCH(1), 'head.rx': 0, 'head.rz': 0, ...BIG(.06, .1, .04), 'fx.dim': .1, 'fx.glow': .8 }, 'x'], [B(6), { ...TOUCH(1), 'fx.glow': .4 }, 's'],
        [B(7.4), { 'armR.rx': -.1, 'armR.rz': -.05, 'head.rz': .1 }, 's'], [1, {}, 's']]), ex(L, .7, [[0, 0], [.1, 1], [.9, 1], [1, 0]]));
      return { name: 'The mask, almost', len: L, q: 'bar', tr, ev: [[B(3), 'glyph']],
        note: 'The long pale hand rises slowly before the Pallid Mask and, without touching it, draws it down a finger\'s width. The light sinks, the suns shrink back and the Seal in the chest burns up, for two whole beats. Then he sets it straight and lowers the hand, and tips his head as if nothing had happened.' }; },
    fidget_b: S => { const L = L8, B = n => n / L, P = (ry, rz) => ({ 'armL.rz': rz, 'armL.rx': -.9, 'armL.ry': ry, 'head.ry': ry * .7 });
      const tr = mg(seq([[0, {}], [B(1), { ...P(.7, .9), 'upper.ry': .08 }, 'x'], [B(1.8), { ...P(.7, .9), 'upper.ry': .08 }, 's'], [B(2), { ...P(.25, .7), 'upper.ry': .03 }, 'x'], [B(2.8), { ...P(.25, .7), 'upper.ry': .03 }, 's'],
        [B(3), { ...P(-.25, .5), 'upper.ry': -.03 }, 'x'], [B(3.8), { ...P(-.25, .5), 'upper.ry': -.03 }, 's'], [B(4), { ...P(-.7, .35), 'upper.ry': -.08 }, 'x'], [B(4.9), { ...P(-.7, .35), 'upper.ry': -.08 }, 's'],
        [B(5.5), { 'armL.rz': .15, 'armL.rx': -.1, 'head.ry': 0, 'head.rx': .05, 'armR.rx': -1.3, 'armR.rz': -.35, ...LEAN(.05), ...BIG(.08, .25, .03), 'fx.glow': 1 }, 'x'],
        [B(7), { 'armL.rz': .12, 'armL.rx': -.08, 'head.rx': .07, 'head.rz': .1, 'armR.rx': -1.35, 'armR.rz': -.4, ...LEAN(.06), ...BIG(.06, .2, .02), 'fx.glow': .7 }, 's'], [1, {}, 's']]),
        ex(L, .8, [[0, 0], [.1, 1], [.9, 1], [1, 0]]), { 'court.ry': turn(B(1), B(5), PI * .5), 'wheel.rz': turn(B(1), B(5), -PI * .5) });
      return { name: 'Counting the seats', len: L, q: 'bar', tr, ev: [[B(1), 'glyph'], [B(2), 'glyph'], [B(3), 'glyph'], [B(4), 'glyph'], [B(5.5), 'taunt']],
        note: 'With what he holds he points out four places round a table you cannot see, one on each beat, his head following each. Then he lowers it, turns the mask to you, and holds his open hand out toward the fifth: yours.' }; },
    taunt: S => ({ name: 'Your line', len: 2, q: 'beat',
      tr: seq([[0, {}], [.3, { 'armR.rx': -1.2, 'armR.rz': -.6, ...LEAN(.14), 'head.rx': .12, 'head.rz': .12, 'ringA.py': -1, 'fx.glow': .7 }, 'x'], [.65, { 'armR.rx': -1.25, 'armR.rz': -.7, ...LEAN(.16), 'head.rx': .1, 'head.rz': .16, 'heart.s': .2, 'fx.glow': 1.2 }, 's'], [1, {}, 's']]),
      ev: [[.3, 'taunt']], note: 'A small court bow from the waist with one long hand turned out to you, palm up, head tipped: the prompt an actor gives another who has forgotten the words.' }),
    signature: S => { const L = 3, B = n => n / L;
      const tr = mg(seq([[0, { 'rider.crouch': .5, ...LEAN(.1), 'head.rx': .2, ...PRESENT(.3), 'halo.s': -.06 }],
        [B(.5), { 'rider.crouch': -.1, 'rider.py': 3, ...LEAN(-.03), 'head.rx': -.1, ...PRESENT(1.3), 'armR.rz': -1.3, ...BIG(.14, .2, .1), 'board.rz': .15, 'demo.py': 10, 'fx.glow': 1 }, 'o'],
        [B(1.2), { 'rider.py': 6, 'board.py': 3, ...LEAN(-.05), 'head.rx': -.05, ...PRESENT(1.6), ...TOUCH(1), ...BIG(.3, .4, .25), 'demo.py': 24, 'fx.glow': 1.8, 'fx.trail': 2, 'cape.rx': -.4 }, 'q'],
        [B(1.5), { 'rider.py': 6, 'board.py': 3, ...LEAN(-.02), 'head.rx': .05, ...PRESENT(1.5), ...LOWER(1), ...BIG(-.1, .6, .3), 'demo.py': 25, 'fx.glow': .4, 'fx.dim': .6, 'fx.trail': 1, 'cape.rx': -.3 }, 's'],
        [B(1.95), { 'rider.py': 5.6, 'board.py': 2.5, 'head.rx': .05, ...PRESENT(1.5), ...LOWER(1), ...BIG(-.1, .6, .3), 'demo.py': 24, 'fx.dim': .6, 'fx.trail': 1 }, 's'],
        [B(2.3), { 'rider.py': 2, 'board.py': 0, 'rider.crouch': .2, ...PRESENT(1), ...TOUCH(1), ...BIG(.2, .2, .1), 'demo.py': 8, 'fx.dim': 0, 'fx.glow': 1.6, 'fx.trail': .6 }, 's'],
        [B(2.5), { 'rider.py': 0, 'rider.crouch': .5, ...LEAN(.08), 'head.rx': .15, ...PRESENT(.6), 'armR.rz': -.5, ...BIG(.08, .1, -.08), 'demo.py': 0, 'lift.py': -1.3, 'fx.glow': 1.1 }, 's'],
        [B(2.78), { 'rider.crouch': .15, 'armL.rz': .1, 'armR.rz': -.1, 'lift.py': -.3, 'fx.glow': .3 }, 's'], [1, {}, 'e']]),
        { 'demo.ry': turn(B(.5), B(2.4), -TAU), 'head.ry': turn(B(.5), B(2.4), TAU), 'board.rx': turn(B(.6), B(2.2), TAU, 's'), 'board.ry': turn(B(.6), B(2.2), PI, 's'),
          'cape.rz': fnk(t => .3 * bump(t, B(.4), B(2.6)) * Math.sin((t - B(.4)) / (B(2.6) - B(.4)) * TAU)), 'tail.ry': fnk(t => .5 * bump(t, B(.4), B(2.6)) * Math.sin(t * TAU * 1.5)),
          'ringA.ry': turn(B(.3), B(2.6), TAU), 'halo.rz': fnk(t => .5 * bump(t, B(.4), B(2.5)) * Math.sin((t - B(.4)) / (B(2.5) - B(.4)) * TAU)), 'vortex.rz': turn(B(.3), B(2.6), PI), 'court.ry': turn(B(.3), B(2.6), TAU),
          'wheel.rz': turn(B(.3), B(2.6), -PI), 'ringB.ry': turn(B(.3), B(2.6), TAU), 'orbA.ry': turn(B(.3), B(2.6), -TAU), 'censer.rz': fnk(t => .7 * bump(t, B(.4), B(2.6)) * Math.sin(t * TAU * 2)),
          'lure.rz': fnk(t => .5 * bump(t, B(.4), B(2.6)) * Math.sin(t * TAU * 2 + 1)), 'pages.rz': fnk(t => .6 * bump(t, B(.4), B(2.6)) * Math.sin(t * TAU * 4)), 'tendril.rz': fnk(t => .35 * bump(t, B(.4), B(2.6)) * Math.sin(t * TAU * 2)),
          'cocoon.s': fnk(t => .15 * bump(t, B(.5), B(2.6))), 'shadow.sx': fnk(t => .3 * bump(t, B(1.2), B(2.3))), 'shadow.sz': fnk(t => .3 * bump(t, B(1.2), B(2.3))) });
      return { name: 'Curtain Call (signature)', len: L, unit: 'sim', q: 'now', grp: 'Specials', tr,
        ev: [[B(.5), 'pop'], [B(.55), 'trick', 'Curtain Call'], [B(1.5), 'glyph'], [B(1.5), 'element'], [B(2.5), 'land', 'special']],
        note: 'He rises off the card with one arm swept out to the house, the card turning over and round beneath him, the robe and tatters swinging wide as he turns a full slow circle with the mask never leaving you. At the top the hand goes to the mask and lowers it: the light sinks, the suns draw in and only the Seal in his chest burns. He sets it back, and settles onto the card.' }; },
    story_entrance: S => { const L = L24, B = n => n / L;
      const FOLD = { 'rider.crouch': 1, ...LEAN(.38), 'head.rx': .55, 'armL.rx': -.5, 'armL.rz': -.1, 'armR.rx': -.6, 'armR.rz': .1, ...BIG(-.4, -.3, -.3), 'fx.dim': .55, 'lift.py': -1 };
      const tr = mg(seq([[0, FOLD], [B(3.5), { ...FOLD, 'fx.dim': .4 }, 's'], [B(4), { ...FOLD, 'rider.crouch': .95, 'fx.dim': .3, 'fx.glow': .6 }, 's'],
        [B(5.5), { ...FOLD, 'rider.crouch': .6, ...LEAN(.22), 'head.rx': .3, 'fx.dim': .1, 'fx.glow': 1.1, 'lift.py': -.4 }, 's'],
        [B(7), { 'rider.crouch': .1, ...LEAN(-.03), 'head.rx': -.06, 'armL.rz': .2, 'armR.rz': -.2, ...BIG(.16, .15, .12), 'fx.glow': 1.3, 'lift.py': 1 }, 'o'], [B(8), { 'rider.crouch': .04, ...BIG(.05, .05, .03), 'fx.glow': .4, 'lift.py': .6 }, 's'],
        [B(9), { ...PRESENT(1.25), 'head.ry': .5, 'upper.ry': .12, 'lift.py': .5, 'fx.glow': .5 }, 'x'], [B(10.5), { ...PRESENT(1.2), 'armR.rz': -1.1, 'armR.rx': -.3, 'head.ry': -.45, 'upper.ry': -.1, 'lift.py': .5, 'fx.glow': .6 }, 'x'],
        [B(11), { ...PRESENT(.9), 'armR.rz': -.9, 'armR.rx': -.3, ...LEAN(.3), 'head.rx': .25, 'rider.crouch': .2, 'ringA.py': -1.5, 'fx.glow': .4 }, 'x'], [B(12), { ...PRESENT(.8), 'armR.rz': -.8, 'armR.rx': -.3, ...LEAN(.32), 'head.rx': .27, 'rider.crouch': .22, 'ringA.py': -1.5 }, 's'],
        [B(13), { ...PRESENT(.15), ...TOUCH(1), ...LEAN(0), 'head.rx': .04, 'fx.dim': .25 }, 'x'], [B(13.6), { ...PRESENT(.15), ...TOUCH(1), 'head.rx': .04, 'fx.dim': .35 }, 's'],
        [B(14), { ...PRESENT(.2), ...LOWER(1), 'head.rx': .08, ...LEAN(.05), ...BIG(-.2, .6, .3), 'fx.dim': .68 }, 'x'], [B(15.5), { ...PRESENT(.2), ...LOWER(1), 'head.rx': .1, 'head.rz': .1, ...LEAN(.06), ...BIG(-.24, .7, .35), 'fx.dim': .72 }, 's'],
        [B(16), { ...PRESENT(.4), ...TOUCH(1), 'head.rx': -.05, ...LEAN(-.03), ...BIG(.3, .3, .2), 'fx.dim': 0, 'fx.glow': 2 }, 'x'], [B(16.6), { ...PRESENT(.5), 'armR.rx': -.6, 'armR.rz': -.3, ...BIG(.22, .2, .15), 'fx.glow': 1.2 }, 's'],
        [B(17), { 'armL.rz': 1.5, 'armL.rx': -.5, 'armR.rz': -1.5, 'armR.rx': -.5, 'head.rx': -.1, ...BIG(.24, .25, .15), 'fx.glow': 1.9 }, 'b'], [B(17.7), { 'armL.rz': 1.2, 'armL.rx': -.4, 'armR.rz': -1.2, 'armR.rx': -.4, 'fx.glow': 1.1 }, 's'],
        [B(18), { 'armL.rz': .5, 'armL.rx': -.2, 'armR.rz': -2.7, 'armR.rx': -.2, 'head.rx': -.4, ...LEAN(-.05), ...BIG(.3, .25, .3), 'fx.glow': 1.9 }, 'b'], [B(18.7), { 'armL.rz': .4, 'armR.rz': -2.3, 'head.rx': -.3, 'fx.glow': 1.1 }, 's'],
        [B(19), { 'armL.rz': .3, 'armR.rz': -.5, 'armR.rx': .7, 'upper.ry': -.3, 'head.ry': -.5, 'head.rx': .1, 'cape.rx': -.5, 'cape.sy': .2, 'fx.glow': 1.9 }, 'b'], [B(19.7), { 'armL.rz': .25, 'armR.rz': -.4, 'armR.rx': .4, 'upper.ry': -.15, 'head.ry': -.3, 'cape.rx': -.2, 'fx.glow': 1 }, 's'],
        [B(20), { 'armL.rz': .2, ...LOWER(.55), 'head.rx': .15, ...LEAN(.08), ...BIG(-.1, .5, .2), 'fx.dim': .45, 'fx.glow': 1.6 }, 'b'], [B(21.3), { 'armL.rz': .2, ...LOWER(.5), 'head.rx': .15, ...LEAN(.08), ...BIG(-.1, .4, .2), 'fx.dim': .4, 'fx.glow': 1 }, 's'],
        [B(22), { 'armL.rz': .15, ...TOUCH(1), 'head.rx': 0, ...BIG(.1, .1, .05), 'fx.dim': 0, 'fx.glow': .6 }, 'x'], [B(23.2), { 'armL.rz': .1, 'armL.rx': -.08, 'armR.rz': -.05, 'head.rz': .1, 'fx.glow': .15, 'lift.py': .2 }, 's'], [1, {}, 's']]),
        { 'demo.px': [[0, 0], [B(7.5), 0], [B(10.5), 8, 's'], [B(21), 8], [1, 0, 's']],
          'court.ry': turn(B(13.5), B(17), PI), 'vortex.rz': turn(B(15.5), B(18.5), PI), 'wheel.rz': turn(B(13.5), B(17), -PI), 'ringA.ry': turn(B(15.8), B(18), TAU),
          'shadow.sx': fnk(t => .35 * bump(t, B(13.6), B(16.2))), 'shadow.sz': fnk(t => .35 * bump(t, B(13.6), B(16.2))), 'tendril.rz': fnk(t => .3 * bump(t, B(16.8), B(20.5)) * Math.sin((t - B(16.8)) * L * 1.6)),
          'censer.rz': fnk(t => .6 * bump(t, B(8.5), B(12.5)) * Math.sin((t - B(8.5)) * L * 1.5)), 'pages.rz': fnk(t => .6 * bump(t, B(16.8), B(20.5)) * Math.sin((t - B(16.8)) * L * 3)),
          'lure.rz': fnk(t => .4 * bump(t, B(10.5), B(13)) * Math.sin((t - B(10.5)) * L * 1.5)), 'cocoon.s': fnk(t => .14 * bump(t, B(16.8), B(21))) },
        ex(L, .6, [[0, 0], [B(7), 0], [B(8), 1], [B(22.5), 1], [1, 0]]));
      return { name: 'The fifth seat rises', len: L, q: 'bar', mouthOpen: 4, tr, line: MEET,
        ev: [[0, 'mouth_rise'], [B(3), 'mouth_part'], [B(4), 'mouth_open'], [B(5.5), 'mouth_out'], [B(9), 'glyph'], [B(11), 'taunt'], [B(14), 'glyph'], [B(14), 'element'], [B(16), 'element'],
          [B(17), 'summon', 'The Pallid Players'], [B(18), 'summon', 'The Star-Headed Ancient'], [B(19), 'summon', 'The Tattered Courtier'], [B(20), 'summon', 'The Lake Behind the Mask']],
        note: 'He rises out of his own mouth bowed and folded small, and unfolds as the card clears the lips, the suns opening behind him. He drifts forward, sweeps one arm slowly across the road and the other after it, presenting the stage, and bows to you from the waist. Then the long hand goes to the mask, and on the bar he lowers it. The light sinks, the suns draw in, the Seal burns in his chest, and he holds it there for a beat and a half with nothing behind it. He sets it back and everything flares. Four summons on four beats: both hands parting a curtain for the Pallid Players, one hand thrown to the stars for the Star-Headed Ancient, a tatter flicked out behind him for the Tattered Courtier, and the mask tipped half down once more for the Lake Behind the Mask.' }; },
    select_pose: S => ({ name: 'Picked: the hand at the mask', len: 8, loop: true, q: 'bar',
      tr: mg(ex(8, 1), { 'lift.py': osc(.8, 2, 0), 'rider.crouch': { k: [[0, .04]], o: [[-.015, 8, 0, 2]] }, 'upper.ry': { k: [[0, .35]], o: [[.03, 1, 0]] }, 'head.ry': { k: [[0, -.25]], o: [[.04, 1, .2]] },
        'head.rz': { k: [[0, .08]], o: [[.04, 1, 0]] }, 'head.rx': -.03, ...PRESENT(.75), 'armL.ry': osc(.04, 1, .3), 'armR.rx': { k: [[0, -2.0]], o: [[.03, 2, 0]] }, 'armR.rz': .35,
        'mask.py': { k: [[0, -.8]], o: [[.8, 1, .25]] }, 'mask.pz': { k: [[0, .3]], o: [[.3, 1, .25]] }, 'halo.s': { k: [[0, .1]], o: [[.015, 2, 0]] }, 'ringA.py': 1, 'fx.glow': GLOW(8, .3) }),
      note: 'Three-quarter to you, one arm held out with what he carries, the other hand raised before the mask. Once in the eight beats the fingers ease it down a little and let it settle back; the suns stand open behind him.' }),
    summon_in: S => ({ name: 'Parts the curtain', len: 2, q: 'beat',
      tr: seq([[0, {}], [.2, { 'armR.rx': -1.3, 'armR.ry': .5, 'armR.rz': 0, 'head.rx': .06, ...LEAN(.03), 'heart.s': .15, 'fx.glow': .7 }, 'x'], [.5, { 'armR.rx': -1.1, 'armR.ry': -.3, 'armR.rz': -1.2, 'head.ry': -.2, 'head.rx': -.05, ...BIG(.16, .4, .1), 'fx.glow': 1.8 }, 'b'],
        [.75, { 'armR.rx': -.6, 'armR.rz': -.8, 'head.ry': -.1, 'halo.s': .06, 'heart.s': .15, 'fx.glow': .8 }, 's'], [1, {}, 's']]),
      ev: [[.2, 'glyph'], [.5, 'summon']], note: 'He reaches the long hand out in front of him, takes hold of nothing, and draws it aside like a curtain: on the beat the summon is standing where the curtain was, and the Seal in his chest burns up.' }),
    victory: S => { const L = L8, B = n => n / L;
      const tr = mg(seq([[0, {}], [B(1), { 'rider.crouch': .25, ...LEAN(.35), 'head.rx': .3, ...PRESENT(.9), 'armR.rz': -.9, 'armR.rx': -.3, 'ringA.py': -1.5 }, 'x'], [B(2), { 'rider.crouch': .25, ...LEAN(.36), 'head.rx': .3, ...PRESENT(.85), 'armR.rz': -.85, 'armR.rx': -.3, 'ringA.py': -1.5 }, 's'],
        [B(3), { 'rider.crouch': -.08, 'rider.py': 2, ...LEAN(-.05), 'head.rx': -.2, 'armL.rz': 2.3, 'armL.rx': -.2, 'armR.rz': -2.4, 'armR.rx': -.2, ...BIG(.34, .4, .3), 'lift.py': 3, 'fx.glow': 2, 'cape.rx': -.3 }, 'x'],
        [B(4.5), { 'rider.py': 1.6, 'head.rx': -.15, 'armL.rz': 2.1, 'armR.rz': -2.2, ...BIG(.28, .3, .28), 'lift.py': 3.3, 'fx.glow': 1.5 }, 's'],
        [B(5), { 'rider.py': 1.2, 'armL.rz': 1.2, 'armL.rx': -.3, ...LOWER(1), 'head.rx': .06, ...BIG(-.15, .6, .3), 'lift.py': 3, 'fx.dim': .6, 'fx.glow': .4 }, 'x'], [B(6), { 'rider.py': 1, 'armL.rz': 1.1, 'armL.rx': -.3, ...LOWER(1), 'head.rx': .08, 'head.rz': .1, ...BIG(-.18, .65, .3), 'lift.py': 2.6, 'fx.dim': .65 }, 's'],
        [B(6.6), { 'rider.py': 0, 'armL.rz': .5, ...TOUCH(1), ...BIG(.1, .15, .08), 'lift.py': 1, 'fx.dim': 0, 'fx.glow': 1 }, 'x'], [B(7.5), { 'armL.rz': .1, 'armL.rx': -.06, 'armR.rz': -.05, 'lift.py': .3, 'fx.glow': .1 }, 's'], [1, {}, 's']]),
        { 'ringA.ry': turn(B(2.5), B(6), TAU), 'vortex.rz': turn(B(2.5), B(6.5), PI), 'court.ry': turn(B(2.5), B(6.5), PI), 'halo.rz': fnk(t => .3 * bump(t, B(2.5), B(6.5)) * Math.sin((t - B(2.5)) / (B(6.5) - B(2.5)) * TAU)) },
        ex(L, 1, [[0, 0], [.2, 1], [.85, 1], [1, 0]]));
      return { name: 'Victory: the play is over', len: L, q: 'bar', tr, ev: [[B(1), 'taunt'], [B(3), 'victory'], [B(5), 'glyph']],
        note: 'A deep slow bow to the house, both arms swept out. Then he rises off the card with both arms lifted and the suns thrown open to their widest, and at the height of it the hand comes down to the mask and lowers it: the light sinks and the last thing the beaten see is that there is nothing behind it. He sets it back and settles.' }; },
    defeat: { name: 'Defeat: the mask slips', len: 8, q: 'bar', keepEnd: true,
      tr: seq([[0, {}], [.08, { ...LEAN(-.14), 'head.rx': -.3, 'lift.px': -2, 'board.rx': .2, 'armL.rz': 1.2, 'armR.rz': -1.0, 'mask.rz': .3, 'mask.py': -1.5, ...BIG(.14, .3, .15), 'halo.rz': .12, 'fx.dim': .3 }, 'o'],
        [.3, { 'rider.crouch': 1.1, ...LEAN(.4), 'head.rx': .45, 'armL.rx': .1, 'armL.rz': .9, ...TOUCH(.9), 'mask.rz': .25, ...MASK(.3), ...BIG(-.25, -.15, -.2), 'halo.rz': -.2, 'ringA.rz': .2, 'board.rx': -.05, 'lift.px': 0, 'lift.py': -4, 'fx.dim': .55, 'fx.trail': -1 }, 's'],
        [.6, { 'rider.crouch': 1.2, ...LEAN(.44), 'head.rx': .55, 'head.rz': -.1, 'armL.rx': .1, 'armL.rz': 1.0, 'armR.rx': -.5, 'armR.ry': .6, 'armR.rz': .25, 'mask.rz': .12, ...MASK(.6), ...BIG(-.32, -.35, -.3), 'halo.rz': -.25, 'ringA.rz': .35, 'lift.py': -6.5, 'fx.dim': .72, 'fx.trail': -1 }, 's'],
        [1, { 'rider.crouch': 1.2, ...LEAN(.45), 'head.rx': .58, 'head.rz': -.1, 'armL.rx': .1, 'armL.rz': 1.05, 'armR.rx': -.45, 'armR.ry': .6, 'armR.rz': .25, 'mask.rz': .1, ...MASK(.7), ...BIG(-.35, -.45, -.3), 'halo.rz': -.27, 'ringA.rz': .4, 'lift.py': -7.5, 'fx.dim': .8, 'fx.trail': -1 }, 's']]),
      ev: [[.05, 'ko'], [.1, 'defeat']], note: 'Struck, the mask is knocked askew. He sinks to his knees on the sinking, dimming card with one hand raised to it, the crown tipping, the suns drawing in; and slowly the mask slides down out of his fingers and hangs, and the Seal in his chest gutters low. He stays on the card.' },
    meet_talk: S => ({ name: 'Speaks, unmoving', len: 4, loop: true, q: 'bar',
      tr: mg(ex(4, .8), { 'lift.py': osc(.5, 1, 0), 'rider.crouch': .04, 'head.rx': osc(.03, 4, .1, 2), 'head.rz': { k: [[0, .06]], o: [[.03, 1, .3]] }, 'armR.rx': { k: [[0, -.9]], o: [[.1, 2, .1]] }, 'armR.rz': { k: [[0, -.45]], o: [[.08, 2, .4]] },
        'armR.ry': osc(.12, 1, 0), 'armL.rz': .12, 'armL.rx': -.08, 'heart.s': { k: [[0, .08]], o: [[-.08, 4, 0, 2]] }, 'halo.s': .05, 'fx.glow': GLOW(4, .3) }),
      note: 'The mask does not move when he speaks. One long hand turns slowly in the air in front of him, weighing each word, and the Seal in his chest beats with them.' }),
    hit_heavy: { name: 'Hit, heavy (the mask knocked askew)', len: 1.5, q: 'now', add: true,
      tr: seq([[0, {}], [.1, { ...LEAN(-.18), 'head.rx': -.3, 'head.ry': .4, 'mask.rz': .4, 'mask.py': -1.8, 'mask.pz': .8, 'armL.rz': .9, 'armR.rz': -.7, 'halo.s': -.12, 'halo.rz': .16, 'ringA.py': 3, 'ringA.rz': .3, 'heart.s': .3, 'lift.px': -2.2, 'board.rx': .3, 'board.ry': .25, 'cape.rx': -.4, 'fx.dim': .45 }, 'o'],
        [.35, { ...LEAN(.08), 'rider.crouch': .5, 'head.rx': .08, 'head.ry': .1, 'mask.rz': .35, 'mask.py': -1.6, 'mask.pz': .7, ...TOUCH(1), 'armL.rz': .3, 'halo.s': .04, 'halo.rz': -.05, 'ringA.py': .5, 'lift.px': -.5, 'board.rx': -.12, 'board.ry': -.08, 'fx.dim': .25 }, 's'],
        [.65, { 'rider.crouch': .2, ...TOUCH(1), 'halo.rz': .02, 'fx.dim': .05 }, 's'], [.85, { ...TOUCH(.5) }, 's'], [1, {}, 'e']]),
      ev: [[.05, 'hit', 'heavy']], note: 'Struck, the head snaps round and the Pallid Mask is knocked askew, the crown jumping, the light flinching. The long hand comes up without hurry, sets the mask straight, and goes back down.' },
    hit_light: { name: 'Hit, light (the crown jumps)', len: .75, q: 'now', add: true,
      tr: seq([[0, {}], [.2, { ...LEAN(-.05), 'head.rx': -.08, 'head.rz': .1, 'ringA.py': 2, 'mask.rz': .08, 'halo.s': -.05, 'lift.px': -.8, 'fx.dim': .15 }, 'o'], [.55, { 'ringA.py': -.4, 'halo.s': .02, 'lift.px': -.2 }, 's'], [1, {}, 's']]),
      ev: [[.1, 'hit', 'light']], note: 'He barely notices: the head tips, the floating crown jumps and settles, the suns flinch.' },
    cruise: S => ({ name: 'Carried', len: 2, loop: true, q: 'beat', mood: true,
      tr: mg(ex(2, .9), { 'lift.py': osc(.6, 1, 0), 'lift.rx': osc(.01, 1, .25), 'rider.crouch': { k: [[0, .05]], o: [[-.015, 2, 0, 2]] }, ...LEAN(.02), 'head.rx': -.03, 'head.ry': .1,
        'armL.rz': { k: [[0, .14]], o: [[.02, 1, 0]] }, 'armL.rx': -.1, 'armR.rz': { k: [[0, -.08]], o: [[.02, 1, .5]] }, 'cape.rx': { k: [[0, -.12]], o: [[.08, 1, .2]] }, 'tail.ry': osc(.1, 1, 0), 'fx.trail': .6 }),
      note: 'He does not ride, he is carried: bolt upright on the card, not one knee bent, the mask turned a little to the road, the tatters and the train streaming out behind.' }),
    air: S => ({ name: 'In the air (the suns open)', len: 2, loop: true, q: 'now',
      tr: mg(ex(2, .9), { 'rider.crouch': .06, 'rider.py': { k: [[0, 1.6]], o: [[.4, 1, .25]] }, 'board.py': .8, 'armL.rz': { k: [[0, 1.2]], o: [[.08, 1, 0]] }, 'armL.rx': -.3, 'armR.rz': { k: [[0, -1.2]], o: [[.08, 1, .3]] }, 'armR.rx': -.3,
        'head.rx': -.1, 'halo.s': { k: [[0, .16]], o: [[.03, 1, 0]] }, 'heart.s': .2, 'ringA.py': 2, 'cape.rx': -.35, 'cape.sy': .1, 'lift.py': osc(.5, 1, 0), 'demo.py': { k: [[0, 19]], o: [[2.5, 1, .05]] } }),
      note: 'In the air he simply opens both arms a little, palms up, as if the height were his due; the suns stand wide behind him and the tatters rise.' }),
    land_heavy: S => ({ name: 'Land, heavy (the court sits)', len: 1.5, unit: 'beat', q: 'now',
      tr: seq([[0, { 'demo.py': 8 }], [.12, { 'rider.crouch': .7, ...LEAN(.16), 'head.rx': .15, 'armL.rz': .8, 'armL.rx': -.3, 'armR.rz': -.7, ...BIG(-.12, .3, -.3), 'cape.rx': .3, 'lift.py': -2.2, 'demo.py': 0, 'fx.glow': 1 }, 'i'],
        [.45, { 'rider.crouch': .4, ...LEAN(.08), 'head.rx': .06, 'armL.rz': .3, 'armR.rz': -.25, ...BIG(.04, .1, .2), 'lift.py': -1, 'fx.glow': .4 }, 's'], [.8, { 'rider.crouch': .08, 'ringA.py': -.3, 'lift.py': .2 }, 'x'], [1, {}, 's']]),
      ev: [[.12, 'land', 'heavy']], note: 'He comes down like a king sitting: the robe pools, the tatters fall forward over him and lift again, and the crown, a beat late, drops onto its place above his head and bobs.' }),
    stun: S => ({ name: 'Stunned (forgot the line)', len: 4, loop: true, q: 'now',
      tr: mg(ex(4, 1.2), { 'board.rx': osc(.3, 4, 0), 'board.rz': osc(.16, 3, .2), 'board.ry': osc(.14, 2, .5), 'lift.py': { k: [[0, -1.2]], o: [[.8, 4, 0, 1]] }, 'rider.crouch': { k: [[0, .3]], o: [[.05, 4, 0]] }, 'upper.rz': osc(.06, 3, .3), 'upper.rx': osc(-.05, 4, .1),
        ...TOUCH(.95), 'mask.rz': osc(.2, 4, 0), 'mask.py': { k: [[0, -1]], o: [[.6, 4, .25]] }, 'head.rz': osc(.12, 2, .1), 'armL.rz': { k: [[0, .9]], o: [[.3, 4, 0]] }, 'ringA.py': { k: [[0, 2]], o: [[1.5, 4, 0]] }, 'ringA.rz': osc(.25, 4, .2),
        'halo.rz': osc(.12, 4, 0), 'fx.dim': .25, 'fx.trail': -.4 }),
      note: 'The card stalls and wobbles under him and for once he is not still: one hand is thrown up to hold the slipping mask in place, the other is flung out for balance, the crown rattles above him. He never falls.' }),
    hurt_idle: S => ({ name: 'Idle, low on life (the mask held on)', len: 4, loop: true, q: 'bar',
      tr: mg(ex(4, .6), { 'lift.py': osc(.4, 1, 0), 'rider.crouch': { k: [[0, .3]], o: [[-.04, 2, 0, 2]] }, ...LEAN(.1), 'head.rx': { k: [[0, .22]], o: [[.03, 2, .1]] }, ...TOUCH(.95), 'mask.rz': { k: [[0, .1]], o: [[.03, 1, 0]] },
        'mask.py': { k: [[0, -1.2]], o: [[.5, 1, .25]] }, 'armL.rx': .15, 'armL.rz': .12, 'halo.s': -.1, 'heart.s': { k: [[0, -.15]], o: [[.1, 2, 0]] }, 'ringA.py': -1.5, 'ringA.rz': .15, 'fx.dim': .3 }),
      note: 'Bowed, with one hand holding the mask on: it keeps slipping a little and he keeps setting it back. The suns are small, the crown hangs crooked, the Seal in his chest flutters.' }),
    look_back: { name: 'Look back (only the mask turns)', len: 2, q: 'beat', add: true,
      tr: seq([[0, {}], [.3, { 'head.ry': -1.5, 'head.rz': -.08, 'ringA.ry': .5 }, 'x'], [.7, { 'head.ry': -1.5, 'head.rz': -.1, 'ringA.ry': .3 }, 's'], [1, {}, 's']]),
      note: 'Nothing moves but the mask: it turns slowly over his shoulder to look behind, holds, and turns back.' },
    mouth_exit: S => ({ name: 'Rises out of his own mouth', len: 10, q: 'bar', unit: 'mouth', mouthOpen: 3,
      tr: seq([[0, { 'rider.crouch': 1, ...LEAN(.38), 'head.rx': .55, 'armL.rx': -.5, 'armR.rx': -.6, ...BIG(-.4, -.3, -.3), 'fx.glow': .6, 'lift.py': -1 }], [.3, { 'rider.crouch': 1, ...LEAN(.38), 'head.rx': .5, 'armL.rx': -.5, 'armR.rx': -.6, ...BIG(-.4, -.2, -.3), 'fx.glow': 1, 'lift.py': -.8 }, 's'],
        [.45, { 'rider.crouch': .6, ...LEAN(.2), 'head.rx': .2, 'armL.rx': -.25, 'armR.rx': -.3, ...BIG(-.2, 0, -.15), 'fx.glow': 1.3, 'lift.py': -.3 }, 's'],
        [.62, { 'rider.crouch': .1, ...LEAN(-.03), 'head.rx': -.06, 'armL.rz': .25, 'armR.rz': -.2, ...BIG(.15, .2, .12), 'fx.trail': 2, 'fx.glow': 1.6, 'lift.py': .4 }, 'o'], [.8, { 'rider.crouch': .04, 'halo.s': .04, 'ringA.py': .3, 'fx.trail': 1, 'fx.glow': .5, 'lift.py': .2 }, 's'], [1, {}, 's']]),
      ev: [[0, 'mouth_rise'], [.3, 'mouth_open'], [.62, 'mouth_out']], note: 'Bowed and folded small inside the dark, he is carried out as the card clears the lips, straightens to his full height without hurry, and the suns open behind him.' })
  }
});
})(typeof window !== 'undefined' ? window : globalThis);
