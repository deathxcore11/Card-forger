// ---------- Motion cast: Hush, the Last Word (Frostbound Archive, Ice; SECRET duelist). DESIGN ONLY. Parts: card trail legs torso armL armR head ringA tail.
// The Archive's keeper: a great owl in a scholar's stole with spectacles of ice. armL, the front wing, holds the open book of ice in front of the
// breast (armL.rx < 0 lifts it toward you). armR, the back wing, is RAISED at rest with the ice quill in it, so its signs run the other way from an
// arm that hangs: armR.rx > 0 brings it forward over the head (1.3 with armR.rz -.9 puts the tip at the beak: shh), armR.rz > 0 opens it outward.
// ringA is the halo of frozen letters over its head (the engine spins it; ringA.s swells it). tail: the owl's tail behind (tail.sx fans it).
// How it moves: silent and enormous. It glides more than it rides, the body level, and its head works on its own like a lamp being turned:
// when the body turns, the head stays fixed on you (the owl's head-lock), and it can look straight behind itself. Nothing it does makes a sound;
// every landing is a feather settling, wings out to brake. Tempo 76/88/66, and Hush owns the slow night.
(function (G) {
'use strict';
const M = G.DSMotion, { poses, merge, osc, TAU, PI } = M;
const seq = list => { const tr = poses(list, { keep: true }), last = list[list.length - 1][1]; for (const c in tr) if (!(c in last)) tr[c][tr[c].length - 1][1] = 0; return tr; };
const fnk = (f, n) => { n = n || 96; const k = []; for (let i = 0; i <= n; i++) k.push([i / n, f(i / n), 'l']); return k; };
const bump = (t, a, b) => t <= a || t >= b ? 0 : Math.sin(PI * (t - a) / (b - a));
const plus = (tr, ch, f, n) => { const old = tr[ch]; tr[ch] = fnk(t => (old == null ? 0 : M.at(old, t, 1)) + f(t), n); return tr; };
const turn = (t0, t1, r, e) => [[0, 0], [t0, 0], [t1, r, e || 'x'], [Math.min(1, t1 + .004), 0, 'h']];
const SHH = { 'armR.rx': 1.3, 'armR.rz': -.9 };
// reading: the head bowed to the book in the front wing
const READ = { 'head.rx': .32, 'head.ry': .2 };

M.cast('hush', {
  name: 'Hush', about: 'Silent and enormous: glides more than rides, body level, while the head turns on its own and stays locked on you through every spin. No move makes a sound; every landing is a feather settling.',
  style: { w: .6, snap: .2, float: .9, flair: .35, bounce: .1, lean: .35, tuck: .3, arms: 'prop', spin: 1, el: 'Ice', glow: 0x9fe6ff, accent: 0x2a3a6a },
  clips: {
    idle: { name: 'Reads', len: 4, loop: true, q: 'bar', mood: true,
      tr: { 'lift.py': osc(.5, 1, 0), 'lift.rz': osc(.01, 1, .2), 'rider.crouch': { k: [[0, .12]], o: [[-.03, 4, 0, 2]] }, 'torso.sy': osc(.012, 1, .1), 'torso.rx': .05,
        'head.rx': { k: [[0, .32]], o: [[.02, 4, .1, 2]] }, 'head.ry': { k: [[0, .2]], o: [[.1, 2, 0, 3]] },
        'armR.rx': { k: [[0, -.08]], o: [[.06, 4, 0]] }, 'armR.ry': osc(.12, 4, .25), 'armR.rz': osc(.04, 2, .3), 'armL.rx': -.05, 'armL.rz': osc(.02, 1, .5),
        'tail.ry': osc(.1, 1, 0), 'tail.rx': osc(.04, 2, .3), 'ringA.s': osc(.04, 1, .25) },
      note: 'Reads the open book in its front wing, head bowed, eyes running along the lines and back twice a bar. The raised quill writes small loops in the air on every beat by itself. The letters overhead turn and breathe.' },
    fidget_a: S => { const L = 8, b = n => n / L;
      const tr = seq([[0, {}], [b(1), { 'head.rx': .4, 'head.ry': .25, 'armR.rx': .9, 'armR.rz': -.5, 'upper.rx': .06 }, 'x'],
        [b(2), { 'armR.rx': 1.15, 'armR.rz': -.25, 'armL.rz': .12, 'armL.ry': -.2, 'head.rx': .45 }, 's'],
        [b(3), { 'armR.rx': .6, 'armR.rz': -.6, 'armR.ry': .4, 'armL.rz': 0, 'armL.ry': 0, 'fx.glow': .8, 'ringA.s': .15 }, 'x'],
        [b(3.5), { 'head.pz': 1, 'head.py': -.5, 'head.rx': .35 }, 'o'], [b(4), { 'head.pz': 0, 'head.py': .4 }, 'o'], [b(4.5), { 'head.pz': 1, 'head.py': -.5 }, 'o'],
        [b(5), { 'head.pz': 0, 'head.py': 0, 'armR.rx': 0, 'armR.rz': 0, 'armR.ry': 0, 'upper.rx': 0, 'fx.glow': .2 }, 's'],
        [b(6), { 'head.ry': -2.5, 'head.rx': -.05, 'ringA.s': .1 }, 'x'], [b(7), { 'head.ry': -2.45 }, 's'], [b(7.75), { 'head.ry': .2, 'head.rx': .32, 'ringA.s': 0, 'fx.glow': 0 }, 'x'], [1, {}, 's']]);
      plus(tr, 'armR.ry', t => .18 * Math.sin(t * L * TAU) * bump(t, b(5), b(7.6)), 192);
      return { name: 'Turns a page', len: L, q: 'bar', tr, ev: [[b(3), 'glyph'], [b(6), 'glyph']],
        note: 'The quill wing comes down to the book and turns a page of ice. Two owl bobs of the head at the new page. Then the quill goes back up and keeps writing on its own, and the head swivels right round to read what it wrote in the air behind, and swivels back to the book.' }; },
    fidget_b: { name: 'Shh', len: 8, q: 'bar',
      tr: seq([[0, {}], [.125, { 'head.rx': 0, 'head.ry': .4, 'ringA.s': .05 }, 'x'], [.25, Object.assign({ 'head.rx': .05 }, SHH), 'x'], [.3125, { 'fx.dim': .25, 'ringA.s': -.1 }, 's'],
        [.4375, { 'head.rz': .8, 'head.ry': .3 }, 'x'], [.5625, { 'head.rz': -.6 }, 'x'], [.65, { 'head.rz': 0, 'armR.rx': 0, 'armR.rz': 0, 'fx.dim': 0, 'ringA.s': 0 }, 's'],
        [.75, { 'tail.rx': -.35, 'tail.sx': .25, 'torso.s': .04 }, 'o'], [.875, { 'tail.rx': 0, 'tail.sx': 0, 'torso.s': 0, 'head.ry': .2, 'head.rx': .32 }, 's'], [1, {}, 's']]),
      ev: [[.25, 'glyph']], note: 'It looks up from the book at you and lifts the quill wing to its beak: shh. The light drops a little. A slow owl tilt of the head one way, then the other, as if listening for you to make a sound. It ruffles, fans its tail, and goes back to reading.' },
    taunt: { name: 'Shh.', len: 2, q: 'beat',
      tr: seq([[0, {}], [.25, Object.assign({ 'head.rz': .2, 'head.rx': -.05, 'fx.glow': .8 }, SHH), 'x'], [.5, { 'head.rz': 1.2, 'fx.glow': 1.2, 'ringA.s': .15 }, 'b'], [.8, { 'head.rz': 1.15 }, 's'], [1, {}, 's']]),
      ev: [[.25, 'taunt']], note: 'Quill to the beak, and the great round head tips over sideways on the beat and stares at you, upside down and unblinking.' },
    signature: S => { const L = 3, b = n => n / L;
      const tr = merge(seq([[0, { 'rider.crouch': .45, 'upper.rx': .15, 'armL.rz': -.1, 'head.rx': .2, 'tail.rx': -.2 }],
        [b(.5), { 'rider.crouch': -.1, 'rider.py': 3, 'upper.rx': -.05, 'head.rx': 0, 'armL.rz': 1.6, 'armL.rx': -.5, 'armR.rz': .3, 'armR.rx': -.3, 'tail.rx': .3, 'tail.sx': .3, 'board.rz': .25, 'demo.py': 10, 'fx.glow': 1 }, 'o'],
        [b(1.25), { 'rider.py': 4.5, 'rider.crouch': .1, 'board.py': 2.5, 'board.rz': 0, 'armL.rz': 2.3, 'armL.rx': -.2, 'armR.rz': .55, 'armR.rx': -.4, 'head.rx': -.1, 'ringA.s': .7, 'ringA.py': 3, 'demo.py': 22, 'fx.glow': 2, 'fx.trail': 2 }, 'q'],
        [b(1.9), { 'rider.py': 4.2, 'demo.py': 23, 'ringA.s': .8 }, 's'],
        [b(2.5), { 'rider.py': 0, 'board.py': 0, 'rider.crouch': .35, 'armL.rz': 1.0, 'armL.rx': -.1, 'armR.rz': .2, 'armR.rx': 0, 'upper.rx': .1, 'head.rx': .05, 'tail.sx': .2, 'tail.rx': 0, 'ringA.s': .2, 'ringA.py': 0, 'demo.py': 0, 'lift.py': -.8, 'fx.glow': 1, 'fx.trail': .5 }, 's'],
        [b(2.75), { 'armL.rz': .2, 'armR.rz': 0, 'rider.crouch': .1, 'lift.py': 0, 'tail.sx': 0, 'fx.glow': .3 }, 's'], [1, {}, 's']]),
        { 'demo.ry': turn(b(.5), b(2.4), TAU), 'head.ry': turn(b(.5), b(2.4), -TAU), 'board.rx': turn(b(.6), b(2.2), -TAU, 's'), 'ringA.ry': turn(b(.5), b(2.5), -TAU, 's') });
      return { name: 'Turn the Page (signature)', len: L, unit: 'sim', q: 'now', grp: 'Specials', wrap: true, tr,
        ev: [[b(.5), 'pop'], [b(.55), 'trick', 'Turn the Page'], [b(1.25), 'glyph'], [b(2.5), 'land', 'special']],
        note: 'A silent rise on spread wings; the card turns over beneath it slowly like a page, the halo of letters opens into a great ring, and the whole owl turns one full circle in the air while its face never leaves you. It comes down like a feather, wings out to brake.' }; },
    story_entrance: S => { const L = 24, b = n => n / L;
      const IN = { 'rider.crouch': .4, 'armL.rz': -.1, 'armR.rx': -.35, 'head.ry': PI * .95, 'head.rx': .2, 'tail.rx': .1, 'fx.glow': .6 };
      const tr = merge(seq([[0, IN], [b(6.5), IN, 's'], [b(8), { 'head.ry': .05, 'head.rx': 0, 'rider.crouch': .1, 'fx.glow': 1.2 }, 'x'],
        [b(9), { 'armL.rz': .6, 'armR.rz': .3, 'armR.rx': 0, 'tail.sx': .2, 'fx.glow': .4 }, 's'], [b(10.5), {}, 's'],
        [b(11.5), { 'armL.rz': 0, 'armR.rz': 0, 'tail.sx': 0, 'rider.crouch': .2, 'head.ry': 0 }, 's'],
        [b(12), Object.assign({ 'rider.crouch': .1, 'fx.dim': .2, 'fx.glow': 0 }, SHH), 'x'], [b(13), { 'head.rz': .7 }, 'x'],
        [b(14), { 'head.rz': 0, 'armR.rx': .3, 'armR.rz': .2, 'head.rx': -.3, 'head.ry': -.3, 'fx.dim': 0 }, 'x'], [b(14.75), {}, 's'],
        [b(15), { 'head.rz': -.5, 'head.ry': .1, 'head.rx': 0, 'armR.rx': 0, 'armR.rz': 0 }, 'x'],
        [b(16), { 'head.rz': 0, 'armL.rx': -1.4, 'armL.rz': .3, 'ringA.s': .5, 'fx.glow': 1.5 }, 'x'], [b(16.5), {}, 's'],
        [b(17), { 'armR.rx': .9, 'armR.rz': -.4, 'head.ry': .3, 'fx.glow': 1.8 }, 'b'], [b(17.5), { 'armR.rx': .5, 'armR.rz': -.1, 'fx.glow': 1 }, 's'],
        [b(18), { 'armR.rx': 1.6, 'armR.rz': -.2, 'armR.ry': -.5, 'head.ry': .1, 'head.rx': .2, 'fx.glow': 1.8 }, 'b'], [b(18.5), { 'armR.rx': .4, 'armR.ry': 0, 'fx.glow': 1 }, 's'],
        [b(19), { 'armL.rx': -.3, 'armL.rz': .1, 'rider.crouch': .35, 'head.rx': .3, 'fx.glow': 1.8 }, 'b'], [b(19.5), { 'rider.crouch': .1, 'head.rx': .05, 'fx.glow': 1 }, 's'],
        [b(20), Object.assign({ 'head.ry': .2, 'head.rx': .05, 'fx.dim': .25, 'ringA.s': .3, 'fx.glow': .8 }, SHH), 'x'], [b(21), {}, 's'],
        [b(22.5), Object.assign({}, READ, { 'armR.rx': 0, 'armR.rz': 0, 'armL.rx': 0, 'armL.rz': 0, 'ringA.s': 0, 'fx.dim': 0, 'fx.glow': 0, 'rider.crouch': .12 }), 'x'], [1, {}, 's']]),
        { 'demo.px': [[0, 0], [b(7.5), 0], [b(11), 6, 's'], [b(21), 6], [1, 0, 's']], 'lift.py': fnk(t => 1.4 * bump(t, b(8), b(11.5)), 384) });
      plus(tr, 'armR.ry', t => .2 * Math.sin(t * L * 2 * TAU) * bump(t, b(14), b(15)), 384);
      return { name: 'Out of the Reader', len: L, q: 'bar', mouthOpen: 4, tr,
        ev: [[0, 'mouth_rise'], [b(3), 'mouth_part'], [b(4), 'mouth_open'], [b(6), 'mouth_out'], [b(8), 'glyph'], [b(9), 'mouth_close'], [b(12), 'glyph'], [b(14.5), 'glyph'], [b(16), 'glyph'],
          [b(17), 'summon', 'Margin Owl'], [b(18), 'summon', 'Inkfrost Moth'], [b(19), 'summon', 'Footnote Hare'], [b(20), 'summon', 'Hushwren']],
        line: 'Shh. You came for the last word. Everyone does. Nobody leaves with it.',
        note: 'The Reader opens and Hush is drawn out of it wings folded, its head turned all the way round, still looking back into the mouth. On the bar the head swivels slowly round to you and the spectacles light. It glides forward without a sound and settles, lifts the quill to its beak (shh), tilts its head, writes a word in the air, tilts the other way. Then it raises the book, the letters overhead swell, and it calls four on four beats: the quill flicked out for the Margin Owl, a line drawn low across the air for the Inkfrost Moth, a bow over the book for the Footnote Hare, and shh again for the Hushwren. Then it goes back to reading.' }; },
    select_pose: { name: 'Picked', len: 8, loop: true, q: 'bar',
      tr: { 'lift.py': osc(.7, 2, 0), 'rider.crouch': { k: [[0, .08]], o: [[-.03, 8, 0, 2]] }, 'upper.ry': .3, 'head.ry': { k: [[0, .5]], o: [[.06, 1, .3]] }, 'head.rz': osc(.15, 1, 0), 'head.rx': -.05,
        'armL.rx': -.6, 'armL.rz': .3, 'armR.rx': .15, 'armR.ry': osc(.15, 4, 0), 'tail.ry': osc(.12, 2, 0), 'ringA.s': osc(.06, 2, 0) },
      note: 'Standing to its full height, three-quarter to you, the open book held out in the front wing and the quill up high still writing. The head turns to you with one slow owl tilt across the eight beats; the letters overhead breathe.' },
    summon_in: S => { const tr = seq([[0, {}], [.15, { 'armR.rx': .4, 'armR.rz': .2, 'head.rx': -.2, 'head.ry': -.2 }, 's'], [.4, { 'armR.rx': .6, 'armR.rz': -.1, 'head.rx': -.1 }, 's'],
        [.5, { 'armR.rx': 1.3, 'armR.rz': -.5, 'head.ry': .3, 'head.rx': .05, 'upper.ry': .1, 'ringA.s': .3, 'fx.glow': 1.8 }, 'b'], [.7, { 'armR.rx': 1.0, 'fx.glow': .8, 'ringA.s': .15 }, 's'], [1, {}, 's']]);
      plus(tr, 'armR.ry', t => .22 * Math.sin(t * 2 * 2 * TAU) * bump(t, .1, .45));
      return { name: 'Writes its name in the air', len: 2, q: 'beat', tr, ev: [[.25, 'glyph'], [.5, 'summon']], note: 'The quill writes a name in the air in two quick loops, the head following it, then flicks it out over the book on the beat and the summon drops from the words.' }; },
    victory: S => { const L = 8, b = n => n / L;
      const tr = merge(seq([[0, {}], [b(1), { 'rider.crouch': .3, 'upper.rx': .1 }, 's'],
        [b(2), { 'rider.crouch': -.1, 'rider.py': 2.5, 'upper.rx': 0, 'armL.rz': 2.0, 'armL.rx': -.3, 'armR.rz': .5, 'armR.rx': -.2, 'tail.sx': .35, 'tail.rx': -.3, 'ringA.s': .6, 'lift.py': 3, 'head.rx': -.15, 'fx.glow': 2 }, 'x'],
        [b(6), { 'rider.py': 1, 'armL.rz': 1.6, 'armR.rz': .3, 'ringA.s': .4, 'lift.py': 2, 'fx.glow': 1 }, 's'],
        [b(7), Object.assign({}, READ, { 'rider.py': 0, 'armL.rz': 0, 'armL.rx': 0, 'armR.rz': 0, 'armR.rx': 0, 'tail.sx': 0, 'tail.rx': 0, 'ringA.s': 0, 'lift.py': 0, 'rider.crouch': .15, 'fx.glow': 0 }), 'x'], [1, {}, 's']]),
        { 'demo.ry': turn(b(2), b(6), TAU, 's') });
      plus(tr, 'head.ry', t => -M.at(turn(b(2), b(6), TAU, 's'), t, 1), 256);
      return { name: 'Victory: the book closes on you', len: L, q: 'bar', tr, ev: [[b(2), 'victory'], [b(4), 'glyph']],
        note: 'It spreads its wings to their full span and rises a little off the card while the letters open into a crown, then turns one slow full circle with its eyes never leaving you. It folds its wings and goes back to reading, as if you were never there.' }; },
    defeat: { name: 'Defeat: the last word falls', len: 8, q: 'bar',
      tr: seq([[0, {}], [.1, { 'upper.rx': -.25, 'head.rx': -.35, 'board.rx': .2, 'lift.px': -2, 'armL.rz': .6, 'armR.rz': .4, 'tail.sx': .3, 'fx.dim': .3 }, 'o'],
        [.3, { 'rider.crouch': 1.1, 'upper.rx': .3, 'head.rx': .55, 'armL.rz': -.05, 'armL.rx': -.4, 'armR.rz': 2.3, 'armR.rx': 0, 'tail.sx': 0, 'ringA.py': -3, 'ringA.s': -.3, 'board.rx': -.05, 'lift.px': 0, 'lift.py': -4, 'fx.dim': .55, 'fx.trail': -1 }, 's'],
        [.56, { 'head.ry': -1.4, 'head.rx': .4 }, 'x'], [.8, { 'lift.py': -7, 'fx.dim': .75, 'ringA.py': -4, 'board.rx': 0 }, 's'],
        [1, { 'rider.crouch': 1.1, 'upper.rx': .3, 'head.rx': .4, 'head.ry': -1.4, 'armL.rz': -.05, 'armL.rx': -.4, 'armR.rz': 2.5, 'armR.rx': 0, 'ringA.py': -4, 'ringA.s': -.3, 'lift.py': -7.5, 'fx.dim': .8, 'fx.trail': -1 }, 's']]),
      ev: [[.05, 'ko'], [.1, 'defeat']], note: 'Struck, its feathers flare once; then it sinks to its knees on the sinking card, wings drooping round the book, the halo of letters falling and shrinking round its head. Slowly the head turns away from you, the last word unread. It stays on the card.' },
    meet_talk: { name: 'Speaks, barely', len: 4, loop: true, q: 'bar',
      tr: { 'lift.py': osc(.4, 1, 0), 'rider.crouch': .12, 'head.rx': { k: [[0, .05]], o: [[.04, 4, 0]] }, 'head.rz': osc(.12, 1, .25), 'head.ry': .25,
        'armR.rx': { k: [[0, .15]], o: [[.1, 2, 0]] }, 'armR.ry': osc(.15, 2, .25), 'armL.rx': -.25, 'tail.ry': osc(.1, 1, 0), 'ringA.s': osc(.04, 1, 0) },
      note: 'Hardly moves to speak: a small nod on each beat, one slow tilt of the head across the bar, the quill gesturing as if underlining the words.' },
    hit_heavy: { name: 'Hit, heavy (puffs up)', len: 1.5, q: 'now', add: true,
      tr: seq([[0, {}], [.12, { 'upper.rx': -.3, 'head.rx': -.3, 'head.ry': .6, 'torso.s': .07, 'armL.rz': .9, 'armR.rz': .5, 'tail.sx': .4, 'tail.rx': -.3, 'board.rx': .35, 'board.ry': .3, 'lift.px': -2, 'lift.rx': .2, 'ringA.s': .25, 'fx.dim': .45 }, 'o'],
        [.4, { 'upper.rx': .1, 'head.rx': .05, 'head.ry': -.4, 'torso.s': .04, 'armL.rz': .2, 'armR.rz': .1, 'tail.sx': .15, 'tail.rx': 0, 'board.rx': -.15, 'board.ry': -.08, 'lift.px': -.5, 'lift.rx': 0, 'ringA.s': .1, 'fx.dim': .2 }, 's'],
        [.7, { 'torso.s': .01, 'head.ry': 0, 'upper.rx': 0, 'head.rx': 0, 'tail.sx': 0, 'board.rx': .04, 'board.ry': 0, 'lift.px': 0, 'ringA.s': 0, 'fx.dim': 0 }, 's'], [1, {}, 'e']]),
      ev: [[.05, 'hit', 'heavy']], note: 'Struck, it puffs up to twice its size the way owls do, wings and tail flared, and the head snaps round to glare at where the blow came from before it smooths its feathers down.' },
    // ---- shared moves it does its own way
    cruise: { name: 'Glide', len: 2, loop: true, q: 'beat', mood: true,
      tr: { 'lift.py': osc(.6, 1, 0), 'rider.crouch': { k: [[0, .2]], o: [[-.04, 2, 0, 2]] }, 'upper.rx': .08, 'armL.rz': { k: [[0, .35]], o: [[.05, 1, 0]] }, 'armL.rx': -.2, 'armR.rz': .15,
        'tail.rx': -.1, 'tail.ry': osc(.08, 1, 0), 'head.rx': .05, 'head.ry': osc(.35, 1, .25), 'fx.trail': .5 },
      note: 'It glides rather than rides: body level, the book wing a little out like a sail, and the head slowly sweeping the road from side to side.' },
    air: { name: 'In the air (wing beats)', len: 2, loop: true, q: 'now',
      tr: { 'rider.crouch': .15, 'rider.py': { k: [[0, 1.6]], o: [[.5, 1, .25]] }, 'board.py': .8, 'armL.rz': { k: [[0, 1.3]], o: [[.5, 1, 0]] }, 'armR.rz': { k: [[0, .25]], o: [[.3, 1, 0]] }, 'armR.rx': -.2,
        'tail.sx': .25, 'tail.rx': -.15, 'head.rx': -.05, 'lift.py': osc(.5, 1, 0), 'demo.py': { k: [[0, 19]], o: [[2.5, 1, .05]] }, 'ringA.s': .1 },
      note: 'In the air it opens both wings and beats them once every two beats, slow and silent, tail fanned to steer.' },
    land: { name: 'Land (a feather)', len: 1, unit: 'beat', q: 'now',
      tr: seq([[0, { 'demo.py': 3 }], [.12, { 'rider.crouch': .35, 'armL.rz': 1.1, 'armR.rz': .35, 'tail.sx': .3, 'torso.rx': .1, 'lift.py': -.6, 'demo.py': 0 }, 'q'],
        [.5, { 'rider.crouch': .15, 'armL.rz': .4, 'armR.rz': .1, 'tail.sx': .1, 'torso.rx': 0, 'lift.py': .2 }, 's'], [1, {}, 's']]),
      ev: [[.12, 'land', 'light']], note: 'Wings out to brake, it settles onto the card like a feather. Barely a bend in the knees.' },
    land_heavy: { name: 'Land, heavy (wings brake)', len: 1.5, unit: 'beat', q: 'now',
      tr: seq([[0, { 'demo.py': 8 }], [.12, { 'rider.crouch': .7, 'upper.rx': .25, 'armL.rz': 1.8, 'armL.rx': -.4, 'armR.rz': .6, 'armR.rx': -.3, 'tail.sx': .45, 'tail.rx': -.35, 'lift.py': -1.6, 'demo.py': 0, 'ringA.py': -2, 'fx.glow': .6 }, 'q'],
        [.45, { 'rider.crouch': .4, 'upper.rx': .1, 'armL.rz': .9, 'armR.rz': .3, 'armL.rx': -.1, 'armR.rx': 0, 'tail.sx': .2, 'tail.rx': 0, 'ringA.py': .5, 'lift.py': .3, 'fx.glow': .2 }, 's'],
        [.75, { 'rider.crouch': .1, 'upper.rx': 0, 'armL.rz': .2, 'armR.rz': 0, 'tail.sx': 0, 'ringA.py': 0, 'lift.py': 0, 'fx.glow': 0 }, 's'], [1, {}, 's']]),
      ev: [[.12, 'land', 'heavy']], note: 'A big drop: it throws both wings wide and fans the tail to brake, sinks deep but slow, and the halo of letters dips and floats back up after it.' },
    look_back: { name: 'Look back (head right round)', len: 2, q: 'beat', add: true,
      tr: seq([[0, {}], [.25, { 'head.ry': -2.6 }, 'o'], [.7, { 'head.ry': -2.55 }, 's'], [1, {}, 's']]),
      note: 'The body never moves: only the head swivels right round to look behind, and back.' },
    spin_360: (S, base) => { const tr = Object.assign({}, base.tr), dr = tr['demo.ry'];
      tr['head.ry'] = fnk(t => t >= .995 ? 0 : -(M.at(dr, t, 1) + (tr['upper.ry'] ? M.at(base.tr['upper.ry'], t, 1) : 0)), 120);
      return Object.assign({}, base, { tr, name: '360 Spin (the head stays on you)', note: 'The card and body turn a full circle; the owl\'s head turns against it the whole way, so its eyes never leave you.' }); },
    stun: { name: 'Stunned (the head stays level)', len: 4, loop: true, q: 'now',
      tr: { 'board.rx': osc(.3, 4, 0), 'board.rz': osc(.16, 3, .2), 'board.ry': osc(.14, 2, .5), 'lift.py': { k: [[0, -1.2]], o: [[.8, 4, 0, 1]] }, 'rider.crouch': { k: [[0, .4]], o: [[.06, 4, 0]] },
        'upper.rz': osc(.08, 3, .3), 'head.rz': osc(-.08, 3, .3), 'upper.rx': osc(-.06, 4, .1), 'head.rx': osc(.06, 4, .1), 'armL.rz': { k: [[0, 1.0]], o: [[.3, 4, 0]] }, 'armR.rz': { k: [[0, .3]], o: [[.2, 4, .5]] },
        'tail.ry': osc(.4, 4, 0), 'ringA.s': -.1, 'fx.dim': .3, 'fx.trail': -.4 },
      note: 'The card wobbles and the body sways with it, wings out for balance, but the owl\'s head stays perfectly level and still, staring.' }
  }
});
})(typeof window !== 'undefined' ? window : globalThis);
