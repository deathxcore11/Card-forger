// ---------- Motion cast: The Tallyman, Who Counts Every Run (Court god 3 of 5). DESIGN ONLY.
// Parts (every skin, same names; a skin lacks some, the engine skips them): card trail legs torso cape wings held armR armL arm head halo tail pend ringA slab, plus the skin pieces
//   eclipse (Night Ledger, turns), pyre + flap (Burned Book), lamp (Grave Count), boardL + boardR (Gilt Edge, swing like doors), tendr (Ink Flood), glacier + lid (Frost Count),
//   shelves + flock (Long Archive), handsL + handsR (A Show of Hands, open and close), scales (Reckoning), vortex (Grand Total).
//   armL (+x, the front arm) holds the quill high; armR (-x) works the abacus beads; held is the great abacus and arm the lower pair of hands that hold it: every lift of the abacus here
//   moves held and arm together by the same amount (py / pz) so the hands stay on the frame. wings are the two page fans on its back; cape is the coat skirt of pages; tail the paper tape; pend the ledger on a chain.
// How it moves: it counts. Four precise strokes, then a held, silent fifth that it never makes: the quill rises to where the slash would begin and the whole colossus freezes dead for a beat and a half,
//   a breath held, before it falls back into the next count. Measured, exact, a bookkeeper the size of a tower: nothing between the strokes that does not have to be there, no bounce, no sway for its own sake.
//   Its pendulum (the ledger on its chain) swings five times to the bar against the music's four and never agrees with it. Page fans, skirt, tape and every skin's extra breathe slowly round the count.
//   Court tempo 62 / 68 / 54: it owns the slow beat, and its strokes are written on the eighths and sixteenths of it.
(function (G) {
'use strict';
const M = G.DSMotion, { poses, merge, osc, TAU, PI } = M;
const seq = list => { const tr = poses(list, { keep: true }), last = list[list.length - 1][1]; for (const c in tr) if (!(c in last)) tr[c][tr[c].length - 1][1] = 0; return tr; };
const fnk = (f, n) => { n = n || 120; const k = []; for (let i = 0; i <= n; i++) k.push([i / n, Math.round(f(i / n) * 1e4) / 1e4, 'l']); return k; };
const mg = (...sets) => { const o = {}; for (const t of sets) for (const c in t) o[c] = c in o ? ((a, b) => fnk(x => M.at(a, x, 1) + M.at(b, x, 1), 240))(o[c], t[c]) : t[c]; return o; };
// a plateau over beats: 0 before a, ramps up to 1 at b, holds to c, ramps down to 0 at d
const trapf = (L, a, b, c, d) => t => { const x = t * L; return x <= a || x >= d ? 0 : x < b ? M.EASE.s((x - a) / (b - a)) : x <= c ? 1 : M.EASE.s((d - x) / (d - c)); };
const trap = (L, a, b, c, d, amp) => fnk(t => amp * trapf(L, a, b, c, d)(t), Math.max(120, L * 30));
// sharp accents on given beats (width w beats each side): a stroke landing
const hitsf = (L, beats, w) => t => { const x = t * L; let v = 0; for (const b of beats) v = Math.max(v, Math.max(0, 1 - Math.abs(x - b) / w)); return v; };
const hits = (L, beats, w, amp) => fnk(t => amp * hitsf(L, beats, w)(t), Math.max(160, L * 40));
const LEAN = a => ({ 'upper.rx': a, 'legs.rx': a * .55 });
const PEND = L => L % 4 === 0 ? 5 * L / 4 : Math.max(1, Math.round(L * 1.5));      // five swings to the bar against four beats: it never agrees with the music
// the circle a colossus walks round you on its card (demo.px / demo.pz / demo.ry)
const circle = (b0, b1, L, R, dir) => { const px = [[0, 0], [b0 / L, 0]], pz = [[0, 0], [b0 / L, 0]], ry = [[0, 0], [b0 / L, 0]], N = 16;
  for (let i = 1; i <= N; i++) { const u = i / N, s = u * u * (3 - 2 * u), th = TAU * s, t = (b0 + (b1 - b0) * u) / L; px.push([t, R * Math.sin(th), 'l']); pz.push([t, dir * R * (1 - Math.cos(th)), 'l']); ry.push([t, -dir * th, 'l']); }
  px.push([1, 0]); pz.push([1, 0]); ry.push([1, -dir * TAU]); return { 'demo.px': px, 'demo.pz': pz, 'demo.ry': ry }; };

// ---- every extra the ten skins can carry, alive and breathing round the count. L beats; k how much; env fades it in and out for a one-shot (so it starts and ends at rest)
const ex = (L, k, env) => { k = k == null ? 1 : k; const c = Math.max(1, Math.round(L / 4)), T = o => env ? { o, env } : { o };
  return {
    'cape.rx': T([[.05 * k, c, .2]]), 'cape.rz': T([[.04 * k, 2 * c, .6]]), 'wings.rx': T([[.05 * k, c, 0]]), 'wings.sx': T([[.02 * k, c, .25]]), 'wings.sy': T([[.02 * k, 2 * c, .1]]),
    'halo.rz': T([[.25 * k, c, 0]]), 'halo.s': T([[.015 * k, c, .1]]), 'ringA.ry': T([[.35 * k, c, 0]]), 'ringA.s': T([[.025 * k, c, .25]]), 'slab.ry': T([[.14 * k, c, .2]]), 'slab.s': T([[.012 * k, c, 0]]),
    'tail.ry': T([[.14 * k, c, 0]]), 'tail.rz': T([[.1 * k, 2 * c, .3]]), 'pend.rz': T([[.4 * k, PEND(L), 0]]),
    'held.py': T([[.35 * k, c, .1]]), 'arm.py': T([[.35 * k, c, .1]]), 'torso.sy': T([[.012 * k, c, .1]]), 'legs.sx': T([[.008 * k, c, 0]]),
    'eclipse.rz': T([[.5 * k, c, 0]]), 'vortex.ry': T([[.5 * k, c, .25]]), 'flock.ry': T([[.5 * k, c, .5]]), 'vortex.s': T([[.015 * k, c, 0]]), 'flock.py': T([[.6 * k, 2 * c, 0]]),
    'pyre.py': T([[.7 * k, c, 0]]), 'pyre.s': T([[.03 * k, 2 * c, .2]]), 'flap.rz': T([[.2 * k, c, .3]]), 'flap.rx': T([[.1 * k, 2 * c, 0]]),
    'lamp.rz': T([[.1 * k, c, 0]]), 'lamp.rx': T([[.07 * k, c, .25]]), 'boardL.ry': T([[.14 * k, c, 0]]), 'boardR.ry': T([[-.14 * k, c, 0]]),
    'tendr.ry': T([[.22 * k, c, 0]]), 'tendr.sy': T([[.05 * k, 2 * c, .2]]), 'tendr.rz': T([[.06 * k, c, .4]]),
    'glacier.s': T([[.012 * k, c, 0]]), 'lid.sy': T([[.06 * k, c, .2]]), 'shelves.s': T([[.01 * k, c, 0]]), 'shelves.rz': T([[.025 * k, c, .3]]),
    'handsL.rz': T([[.14 * k, c, 0]]), 'handsR.rz': T([[-.14 * k, c, 0]]), 'handsL.rx': T([[.05 * k, 2 * c, .2]]), 'scales.rz': T([[.1 * k, c, 0], [.06 * k, 3 * c, .3]]) }; };
// every extra swung wide together over beats a..d (full open b..c): the pages open, the doors swing, the hands spread, the pyre climbs. k scales it.
const OPEN = (L, a, b, c, d, k) => { k = k == null ? 1 : k; const f = amp => trap(L, a, b, c, d, amp * k);
  return { 'wings.rx': f(-.4), 'wings.s': f(.1), 'cape.rx': f(-.3), 'halo.s': f(.14), 'ringA.s': f(.12), 'slab.s': f(.1), 'tail.rz': f(.4), 'eclipse.s': f(.1), 'vortex.s': f(.1), 'vortex.py': f(2), 'pyre.s': f(.14), 'pyre.py': f(2),
    'flap.rz': f(.5), 'lamp.rz': f(.25), 'boardL.ry': f(.6), 'boardR.ry': f(-.6), 'tendr.sy': f(.18), 'tendr.ry': f(.5), 'glacier.s': f(.05), 'shelves.s': f(.05), 'shelves.rz': f(.1),
    'flock.py': f(2), 'handsL.rz': f(.45), 'handsR.rz': f(-.45), 'scales.rz': f(.22), 'lid.sy': f(.15) }; };
// the sagging of every extra when it is beaten (held)
const SAG = k => ({ 'wings.rx': .35 * k, 'wings.s': -.1 * k, 'cape.rx': .15 * k, 'halo.s': -.3 * k, 'ringA.s': -.3 * k, 'slab.s': -.1 * k, 'eclipse.s': -.15 * k, 'vortex.s': -.2 * k, 'pyre.s': -.25 * k, 'flap.rz': -.3 * k,
  'lamp.rz': .25 * k, 'boardL.ry': -.3 * k, 'boardR.ry': .3 * k, 'tendr.sy': -.2 * k, 'glacier.s': -.04 * k, 'shelves.s': -.04 * k, 'handsL.rz': -.4 * k, 'handsR.rz': .4 * k, 'scales.rz': .3 * k, 'lid.sy': -.1 * k });

// ---- the count. The quill hand (armL): ready, then a stroke i along the line, then the fifth's start: high and right, never struck. The bead hand (armR) clicks along with it.
const QR = (i, k) => ({ 'armL.rz': .45 * k, 'armL.rx': -.15 * k, 'armL.ry': (.12 - .08 * i) * k });                  // quill raised to the head, ready
const QS = (i, k) => ({ 'armL.rz': -.2 * k, 'armL.rx': -.3 * k, 'armL.ry': (.12 - .08 * i) * k });                  // quill struck down to the chest: a stroke
const Q5 = k => ({ 'armL.rz': 1.75 * k, 'armL.rx': -.2 * k, 'armL.ry': .2 * k });                                    // overhead: where the fifth slash would start
const BR = k => ({ 'armR.rx': -1.15 * k, 'armR.rz': .35 * k, 'armR.ry': .1 * k });
const BC = (i, k) => ({ 'armR.rx': -1.3 * k, 'armR.rz': .5 * k, 'armR.ry': (.1 - .1 * i) * k });                      // the bead hand clicking along the rod
const B5 = k => ({ 'armR.rx': -1.5 * k, 'armR.rz': .1 * k, 'armR.ry': -.4 * k });                                    // the hand reaching for the ghost bead
const AB = (a, p) => ({ 'held.py': a, 'arm.py': a, 'held.pz': p || 0, 'arm.pz': p || 0 });            // the abacus lifted (and pushed out) with its hands
// a 4-beat bar as keys: four strokes on beats 0, .5, 1, 1.5 (low S), the quill rising between (R), the held silent fifth on beats 2 to 3.6 (H), then it falls into the next bar's first stroke
const cyc = (S, R, H, L) => { L = L || 4; const t = b => b / L; return [[0, S], [t(.25), R, 'o'], [t(.5), S, 'i'], [t(.75), R, 'o'], [t(1), S, 'i'], [t(1.25), R, 'o'], [t(1.5), S, 'i'], [t(2), H, 'o'], [t(3.6), H, 's'], [1, S, 'i']]; };
// the extras still while the fifth is held (fraction of clip), for the eight-beat performances
const stillEnv = (L, a, b) => [[0, 0], [.08, 1], [(a - .15) / L, 1], [a / L, .2], [b / L, .2], [(b + .3) / L, 1], [.96, 1], [1, 0]];
const MEET = 'One. Two. Three. Four. I have counted every run you ever rode, and I have never once been allowed to finish.';
const L8 = 8, L24 = 24;

M.cast('tallyman', {
  name: 'The Tallyman', about: 'It counts: four precise strokes and a held, silent fifth it never makes, the whole colossus frozen for a beat and a half. Measured and exact, page fans and skirt breathing round the count, a pendulum that swings five to the bar against the music\'s four.',
  style: { w: .9, snap: .6, float: .3, flair: .55, bounce: .08, lean: .2, tuck: .3, arms: 'prop', spin: 1, el: 'Dark', glow: 0x3fe0c0, accent: 0xc8803a, noSpin: ['halo', 'held'] },
  clips: {
    idle: S => { const L = 4, t = b => b / L;
      return { len: L, loop: true, q: 'bar', mood: true, name: 'Idle, counting',
        tr: mg(ex(L, .8), {
          'armL.rz': cyc(-.15, .4, 1.6), 'armL.rx': cyc(-.3, -.15, -.25), 'armL.ry': [[0, .1], [t(.5), .02], [t(1), -.06], [t(1.5), -.14], [t(2), .25, 'o'], [t(3.6), .25], [1, .1, 'i']],
          'armR.rx': cyc(-1.3, -1.15, -1.5), 'armR.rz': cyc(.5, .38, .1), 'head.rx': cyc(.08, 0, -.1), 'rider.crouch': cyc(.1, .06, 0), 'upper.rx': cyc(.03, 0, -.03),
          'head.ry': [[0, .1], [t(1.5), .22, 's'], [t(2), .22], [t(3.6), .22], [1, .1, 's']], 'fx.glow': cyc(.45, .22, .12), 'lift.py': osc(.8, 1, 0), 'lift.rx': osc(.012, 1, .25) }),
        note: 'It counts in the air: four quick quill strokes on the first two beats with the head nodding on each, then the quill rises to where the fifth slash would start and the whole body freezes, a breath held, for a beat and a half. The ledger swings five to the bar, never with the beat; the page fans breathe.' }; },
    fidget_a: S => { const L = L8, t = b => b / L;
      const tr = mg(seq([[0, {}], [t(.6), { ...QR(0, 1), ...BR(.8), 'head.rx': .1, 'head.ry': .2, 'rider.crouch': .12, 'fx.glow': .3 }, 'o'],
        ...[0, 1, 2, 3].flatMap(i => [[t(1 + i - .45), { ...QR(i, 1), 'head.rx': 0, 'rider.crouch': .1, 'fx.glow': .3 }, 'o'], [t(1 + i), { ...QS(i, 1), ...BC(i, 1), 'head.rx': .14, 'rider.crouch': .2, 'upper.rx': .04, 'fx.glow': .9 }, 'i']]),
        [t(4.55), { ...Q5(1), ...B5(.5), 'head.rx': -.2, 'head.ry': .3, 'rider.crouch': 0, 'upper.rx': -.04, 'fx.glow': .5 }, 'o'], [t(5), { ...Q5(1), ...B5(.5), 'head.rx': -.24, 'head.ry': .3, 'rider.crouch': 0, 'upper.rx': -.05, 'fx.dim': .15, 'fx.glow': .5 }, 's'],
        [t(6.4), { ...Q5(1), ...B5(.5), 'head.rx': -.24, 'head.ry': .3, 'rider.crouch': 0, 'upper.rx': -.05, 'fx.dim': .15, 'fx.glow': .5 }, 's'],
        [t(7), { 'armL.rz': .1, 'armL.rx': -.3, 'armL.ry': 0, 'armR.rx': -.2, 'head.rx': .22, 'head.ry': .45, 'rider.crouch': .14, 'fx.dim': 0, 'fx.glow': .2 }, 's'], [t(7.6), { 'head.rx': .05, 'head.ry': .2 }, 's'], [1, {}, 's']]),
        { 'wings.rx': hits(L, [1, 2, 3, 4], .3, -.13), 'wings.s': hits(L, [1, 2, 3, 4], .3, .03), 'ringA.s': hits(L, [1, 2, 3, 4], .3, .06) }, ex(L, .8, stillEnv(L, 5, 6.4)));
      return { name: 'Counts the run on the air', len: L, q: 'bar', tr, ev: [[t(1), 'glyph'], [t(2), 'glyph'], [t(3), 'glyph'], [t(4), 'glyph']],
        note: 'The quill rises and writes four strokes in the air, one on each beat, a bead clicking over under the other hand each time and the page fans lifting; then it lifts to start the fifth and stops dead for a beat and a half, everything still, and lowers its head to look at you: one short.' }; },
    fidget_b: S => { const L = L8, t = b => b / L;
      const tr = mg(seq([[0, {}], [t(.8), { ...AB(2.5, 1.5), ...BR(1), 'head.rx': .3, 'head.ry': -.1, 'upper.rx': .06, 'rider.crouch': .15 }, 'o'],
        ...[0, 1, 2, 3].flatMap(i => [[t(1 + i - .4), { ...BC(i, .9), 'armR.rx': -1.1, 'head.rx': .3, 'fx.glow': .3 }, 'o'], [t(1 + i), { ...BC(i, 1), 'head.rx': .38, 'held.rz': .02 * (i % 2 ? -1 : 1), 'arm.rz': .02 * (i % 2 ? -1 : 1), 'fx.glow': .9 }, 'i']]),
        [t(4.6), { ...B5(1), 'head.rx': .42, 'head.ry': .1, 'fx.glow': .4 }, 'o'], [t(5), { ...B5(1), 'head.rx': .5, 'head.ry': .12, 'fx.glow': 1.2, 'fx.dim': .1 }, 's'], [t(6.4), { ...B5(1), 'head.rx': .5, 'head.ry': .12, 'fx.glow': 1.2, 'fx.dim': .1 }, 's'],
        [t(6.9), { 'armR.rx': -1.3, 'armR.rz': .1, 'armR.ry': .5, 'head.rx': .3, 'head.ry': -.2, 'fx.glow': .5, 'fx.dim': 0, 'held.rz': .06, 'arm.rz': .06 }, 'o'], [t(7.25), { 'armR.rx': -1.3, 'armR.ry': -.5, 'held.rz': -.05, 'arm.rz': -.05, 'head.ry': .1 }, 'o'],
        [t(7.7), { 'armR.rx': -.2, 'held.py': .5, 'arm.py': .5, 'head.rx': .1 }, 's'], [1, {}, 's']]),
        { 'wings.rx': hits(L, [1, 2, 3, 4, 7], .3, -.08) }, ex(L, .8, stillEnv(L, 5, 6.4)));
      return { name: 'Slides four beads and finds the ghost', len: L, q: 'bar', tr, ev: [[t(1), 'glyph'], [t(2), 'glyph'], [t(3), 'glyph'], [t(4), 'glyph'], [t(7), 'glyph']],
        note: 'It lifts the great abacus to its chest and slides four beads along their rod, one on each beat, then the long hand reaches for the fifth bead that is only a ghost of light and closes on nothing: stillness for a beat and a half. It wipes the row clear with a flat hand and the frame rattles.' }; },
    taunt: S => { const L = 2, t = b => b / L;
      return { name: 'Four, and not a fifth', len: L, q: 'beat',
        tr: mg(seq([[0, {}], [t(.3), { ...QR(0, 1.1), 'head.rx': .1, 'head.rz': .1, 'head.ry': .2, 'rider.crouch': .1 }, 'o'],
          ...[0, 1, 2, 3].flatMap(i => [[t(.5 + i * .25 - .1), { ...QR(i, 1.1), 'head.rx': .05 }, 'o'], [t(.5 + i * .25), { ...QS(i, 1.1), 'head.rx': .16, 'rider.crouch': .16, 'fx.glow': .8 }, 'i']]),
          [t(1.45), { ...Q5(1.1), 'head.rx': -.15, 'head.rz': -.08, 'rider.crouch': 0, 'fx.glow': .6 }, 'o'], [t(1.75), { ...Q5(1.1), 'head.rx': -.15, 'head.rz': -.08, 'fx.dim': .12 }, 's'], [t(1.9), { 'head.rx': .1, 'fx.dim': 0 }, 's'], [1, {}, 's']]),
          { 'wings.rx': hits(L, [.5, .75, 1, 1.25], .15, -.1) }, ex(L, .6, [[0, 0], [.15, 1], [.85, 1], [1, 0]])),
        ev: [[t(.5), 'taunt'], [t(.75), 'glyph'], [t(1), 'glyph'], [t(1.25), 'glyph']], note: 'It writes four strokes in the air as fast as a clerk, tick tick tick tick, the head tipped down at you, then raises the quill to start the fifth and stops: no. Not that one.' }; },
    signature: S => { const L = 3, t = b => b / L, HIT = [1, 1.25, 1.5, 1.75];
      const UP = { 'rider.py': 7, 'board.py': 3, 'rider.crouch': .1, ...LEAN(-.06), 'armR.rz': -2.1, 'armR.rx': -.4, ...AB(4, 1), 'demo.py': 26, 'fx.trail': 2 };
      const tr = mg(seq([[0, { 'rider.crouch': .9, ...LEAN(.3), ...AB(-1.5), ...QR(0, .8), 'head.rx': .3 }],
        [t(.5), { 'rider.py': 3, 'rider.crouch': -.15, ...LEAN(-.05), 'armL.rz': 1.4, 'armL.rx': -.5, 'armR.rz': -1.4, 'armR.rx': -.3, ...AB(1), 'head.rx': -.15, 'demo.py': 8, 'fx.glow': .8, 'board.rz': .15 }, 'o'],
        [t(1), { ...UP, 'armL.rz': 2.6, 'armL.rx': -.5, 'armL.ry': .1, 'head.rx': -.3, 'fx.glow': 1.6, 'board.rz': 0 }, 'o'],
        [t(1.75), { ...UP, 'armL.rz': 2.9, 'armL.rx': -.6, 'armL.ry': .3, 'head.rx': -.4, 'fx.glow': 2 }, 's'],
        [t(2.55), { ...UP, 'armL.rz': 2.9, 'armL.rx': -.6, 'armL.ry': .3, 'head.rx': -.4, 'fx.glow': 2 }, 's'],
        [t(2.8), { 'rider.crouch': 1, ...LEAN(.3), 'armL.rz': .5, 'armL.rx': -.5, 'armR.rz': -.4, ...AB(-1.5), 'head.rx': .25, 'lift.py': -2, 'fx.glow': 1.4, 'fx.trail': .5 }, 'i'], [1, {}, 'e']]),
        { 'demo.ry': [[0, 0], [t(.85), 0], [t(1), PI / 2, 'o'], [t(1.1), PI / 2], [t(1.25), PI, 'o'], [t(1.35), PI], [t(1.5), 1.5 * PI, 'o'], [t(1.6), 1.5 * PI], [t(1.75), TAU, 'o'], [1, TAU]],
          'head.ry': [[0, 0], [t(.85), 0], [t(1), -PI / 2, 'o'], [t(1.1), -PI / 2], [t(1.25), -PI, 'o'], [t(1.35), -PI], [t(1.5), -1.5 * PI, 'o'], [t(1.6), -1.5 * PI], [t(1.75), -TAU, 'o'], [1, -TAU]],
          'armL.ry': hits(L, HIT, .12, -.2), 'wings.rx': hits(L, HIT, .15, -.2), 'tail.ry': trap(L, .5, 1, 2.55, 3, .6),
          'ringA.ry': [[0, 0], [t(.4), 0], [t(1.75), TAU, 'x'], [1, TAU]], 'halo.rz': [[0, 0], [t(.4), 0], [t(1.75), 3, 'x'], [t(2.55), 3], [t(2.9), 0, 's'], [1, 0]], 'slab.ry': [[0, 0], [t(.4), 0], [t(1.75), TAU, 'x'], [1, TAU]],
          'pend.rz': [[0, 0], [t(.9), 0], [t(1), .9, 'o'], [t(1.75), -.7, 's'], [t(2.55), -.7], [t(2.8), .6, 'o'], [1, 0, 'e']] },
        OPEN(L, .4, 1, 2.6, 2.95, 1), ex(L, .7, [[0, 0], [.1, .8], [.55, .8], [t(1.8), .1], [t(2.5), .1], [t(2.7), .8], [.96, .8], [1, 0]]));
      return { name: 'The Unfinished Count (signature)', len: L, unit: 'sim', q: 'now', grp: 'Specials', tr,
        ev: [[t(.5), 'pop'], [t(.55), 'trick', 'The Unfinished Count'], [t(1), 'glyph'], [t(1.25), 'glyph'], [t(1.5), 'glyph'], [t(1.75), 'glyph'], [t(2.8), 'land', 'special'], [t(2.8), 'element']],
        note: 'It rises on the card with the abacus lifted high and the quill flung up, and turns once in the air in four exact quarter turns, a burning stroke struck at each one, the page fans, rings and every extra spreading wide. At the fourth it stops dead in mid-air, quill raised for the fifth, and hangs there frozen for a beat and a half. Then it drops and lands like a ledger slammed shut.' }; },
    story_entrance: S => { const L = L24, t = b => b / L;
      const FOLD = { 'rider.crouch': 1, ...LEAN(.4), 'head.rx': .65, 'armL.rz': -.35, 'armL.rx': -.9, 'armR.rx': -.9, 'armR.rz': .3, ...AB(-1), 'fx.dim': .55, 'lift.py': -1, ...SAG(.7) };
      const STAND = { 'rider.crouch': .08, 'head.rx': -.08, 'head.ry': .1, 'lift.py': .4 };
      const HOLD5 = { ...Q5(1), ...B5(.5), ...AB(1, 1), 'head.rx': -.22, 'head.ry': 0, 'rider.crouch': .05, 'fx.dim': .15, 'fx.glow': .6 };
      const LORE = { ...AB(3, 2.5), 'armL.rz': .3, 'armL.rx': -.3, 'armL.ry': 0, 'head.ry': .15, 'rider.crouch': .12 };
      const tr = mg(seq([[0, FOLD], [t(3.7), { ...FOLD, 'fx.dim': .35 }, 's'], [t(4), { ...FOLD, 'rider.crouch': .96, 'fx.dim': .3, 'fx.glow': .5 }, 's'],
        [t(5.5), { ...FOLD, 'rider.crouch': .55, ...LEAN(.2), 'head.rx': .3, 'fx.dim': .08, 'fx.glow': 1.1, 'lift.py': -.3, 'armL.rx': -.5, 'armR.rx': -.5, ...SAG(.2) }, 's'],
        [t(7), { ...STAND, ...AB(1, 1), 'armL.rz': .6, 'armL.rx': -.45, 'armR.rx': -.6, 'armR.rz': -.2, 'fx.dim': 0, 'fx.glow': 1.3, ...LEAN(-.03) }, 'o'],
        [t(8), { ...STAND, ...AB(1, 1), ...QR(0, 1), ...BR(1), 'head.rx': .08, 'fx.glow': .6, 'lift.rx': .1 }, 's'],
        ...[0, 1, 2, 3].flatMap(i => [[t(8 + i + .6), { ...QR(i + 1, 1), ...BR(1), 'head.rx': -.02, 'head.ry': .25, 'lift.rx': .12, 'fx.glow': .5 }, 'o'], [t(9 + i), { ...QS(i + 1, 1), ...BC(i, 1), 'head.rx': .14, 'rider.crouch': .16, 'lift.rx': .12, 'fx.glow': 1, 'fx.trail': 1.2 }, 'i']]),
        [t(11.6), { ...Q5(1), ...B5(.5), 'head.rx': -.18, 'head.ry': .1, 'rider.crouch': .05, 'lift.rx': 0, 'fx.glow': .6, 'fx.trail': 0 }, 'o'], [t(12), HOLD5, 's'], [t(13.3), HOLD5, 's'],
        [t(13.8), { ...LORE, ...BR(1), 'head.rx': .3, 'rider.crouch': .12, 'fx.dim': 0, 'fx.glow': .8 }, 'o'],
        ...[0, 1, 2, 3].flatMap(i => [[t(14 + i - .4), { ...LORE, ...BC(i, .9), 'armR.rx': -1.1, 'head.rx': .32, 'fx.glow': .4 }, 'o'], [t(14 + i), { ...LORE, ...BC(i, 1), 'head.rx': .4, 'held.rz': .02 * (i % 2 ? -1 : 1), 'arm.rz': .02 * (i % 2 ? -1 : 1), 'fx.glow': .9 }, 'i']]),
        [t(17.6), { ...LORE, ...B5(1), 'head.rx': .48, 'fx.glow': .5 }, 'o'], [t(18), { ...LORE, ...B5(1), 'head.rx': .5, 'head.ry': .1, 'fx.glow': 1.3 }, 's'], [t(18.8), { ...LORE, ...B5(1), 'head.rx': .5, 'head.ry': .1, 'fx.glow': 1.3 }, 's'],
        // the four summons, one a beat: the Weeping Egg let fall from the palm, the Abacus Spider thrust out of the frame, the Ledger Moth shaken from the page fans, the Mark-Eater cut out with the missing slash
        [t(19), { ...AB(-1, 0), 'armR.rx': -1.05, 'armR.rz': -.35, 'armR.ry': .5, 'armL.rz': .3, 'armL.rx': -.3, 'head.rx': .45, 'head.ry': 0, 'rider.crouch': .3, ...LEAN(.1), 'fx.glow': 1.6 }, 'o'],
        [t(20), { ...AB(2, 5), 'armR.rx': -.5, 'armR.rz': -.8, 'armL.rz': 1.6, 'armL.rx': -.3, 'armL.ry': 0, 'head.rx': -.1, 'rider.crouch': .15, ...LEAN(-.02), 'fx.glow': 1.8 }, 'o'],
        [t(21), { ...AB(0, 0), 'armL.rz': 2.5, 'armL.rx': -.2, 'armR.rz': -2.5, 'armR.rx': -.2, 'armR.ry': 0, 'head.rx': -.35, 'rider.crouch': -.05, ...LEAN(-.06), 'fx.glow': 1.9 }, 'o'],
        [t(22), { ...AB(0, 0), 'armL.rz': -.3, 'armL.rx': -.7, 'armL.ry': .3, 'armR.rz': -.5, 'armR.rx': -.3, 'head.rx': .3, 'rider.crouch': .5, ...LEAN(.25), 'fx.glow': 2 }, 'i'],
        [t(22.4), { ...AB(0, 0), 'armL.rz': -.3, 'armL.rx': -.7, 'armL.ry': .3, 'armR.rz': -.5, 'armR.rx': -.3, 'head.rx': .3, 'rider.crouch': .5, ...LEAN(.25), 'fx.glow': 1.2 }, 's'],
        [t(23.5), { ...AB(0, 0), 'armL.rz': -.3, 'armL.rx': -.7, 'armL.ry': .3, 'armR.rz': -.5, 'armR.rx': -.3, 'head.rx': .3, 'rider.crouch': .5, ...LEAN(.25), 'fx.glow': .6 }, 's'], [1, {}, 's']]),
        circle(8, 12, L, 16, 1),
        { 'wings.rx': hits(L, [9, 10, 11, 14, 15, 16, 17], .3, -.1), 'ringA.s': hits(L, [9, 10, 11], .3, .06), 'head.rx': hits(L, [0, 1, 2, 3], .22, -.07), 'armL.rz': hits(L, [0, 1, 2, 3], .22, -.12) },
        OPEN(L, 4, 6, 7, 8.5, 1.2), OPEN(L, 19.6, 20, 20.1, 20.9, .9), OPEN(L, 20.6, 21, 21.1, 21.9, 1.4), OPEN(L, 18.6, 19, 19.1, 19.9, .4), OPEN(L, 21.6, 22, 22.1, 22.9, .5),
        ex(L, .7, [[0, 0], [t(6), 0], [t(7.5), 1], [t(23.4), 1], [1, 0]]));
      return { name: 'Out of the Ledger Face, and it counts you', len: L, q: 'bar', mouthOpen: 4, tr, line: MEET,
        ev: [[0, 'mouth_rise'], [t(3), 'mouth_part'], [t(4), 'mouth_open'], [t(5.5), 'mouth_out'], [t(7), 'land', 'heavy'], [t(8), 'glyph'], [t(9), 'glyph'], [t(10), 'glyph'], [t(11), 'glyph'], [t(14), 'glyph'], [t(15), 'glyph'], [t(16), 'glyph'], [t(17), 'glyph'],
          [t(18), 'taunt'], [t(19), 'summon', 'The Weeping Egg'], [t(20), 'summon', 'The Abacus Spider'], [t(21), 'summon', 'The Ledger Moth'], [t(21), 'element'], [t(22), 'summon', 'The Mark-Eater'], [t(22), 'glyph']],
        note: 'Inside the Ledger Face it is folded small and only the head ticks, four times, and on the fifth knock there is silence and the face opens in it. It unfolds into the light, the page fans opening, and walks a slow circle round you on its card writing one stroke per beat, and on the fifth beat stops dead, quill raised, frozen. Then it turns to you and slides four beads on the abacus, reaches for the fifth and finds a ghost. Four summons, one a beat: the Weeping Egg let fall from the palm, the Abacus Spider thrust out of the frame, the Ledger Moth shaken out of the page fans, the Mark-Eater cut out with the fifth slash it is never allowed to finish; then the silent fifth beat, held.' }; },
    select_pose: S => { const L = L8, t = b => b / L;
      const qk = (S0, R, H) => [[0, R], [t(1), S0, 'i'], [t(1.5), R, 'o'], [t(2), S0, 'i'], [t(2.5), R, 'o'], [t(3), S0, 'i'], [t(3.5), R, 'o'], [t(4), S0, 'i'], [t(4.6), H, 'o'], [t(6.2), H, 's'], [t(7), R, 's'], [1, R, 's']];
      return { name: 'Picked: the count', len: L, loop: true, q: 'bar',
        tr: mg(ex(L, 1), { 'lift.py': osc(1, 2, 0), 'upper.ry': { k: [[0, .3]], o: [[.04, 1, 0]] }, 'head.ry': { k: [[0, .5]], o: [[.1, 1, .2]] }, 'armL.rz': qk(0, .5, 1.5), 'armL.rx': qk(-.3, -.15, -.25), 'armL.ry': { k: [[0, .1]] },
          'armR.rx': qk(-1.3, -1.15, -1.5), 'armR.rz': qk(.5, .4, .1), 'head.rx': qk(.1, 0, -.15), 'rider.crouch': { k: [[0, .08]], o: [[-.03, 8, 0, 2]] }, 'held.py': 1.5, 'arm.py': 1.5, 'held.pz': 1, 'arm.pz': 1,
          'wings.rx': { k: [[0, -.2]], o: [[.04, 1, 0]] }, 'fx.glow': qk(.7, .4, .3) }),
        note: 'Three-quarter to you, the abacus held up before it and the quill raised: it writes four small strokes in the air, one every beat, then lifts the quill for the fifth and freezes, a breath held, before it lets the hand fall back and begins again. The page fans open behind it.' }; },
    summon_in: S => { const L = 2, t = b => b / L;
      return { name: 'Writes four, and the fifth arrives', len: L, q: 'beat',
        tr: mg(seq([[0, {}], [t(.3), { ...QR(0, 1), ...AB(1.5, 1), 'head.rx': .12, 'head.ry': .2, 'rider.crouch': .1 }, 'o'],
          ...[0, 1, 2, 3].flatMap(i => [[t(.5 + i * .25 - .1), { ...QR(i, 1), 'head.rx': .05 }, 'o'], [t(.5 + i * .25), { ...QS(i, 1), 'head.rx': .16, 'rider.crouch': .16, 'fx.glow': .8 }, 'i']]),
          [t(1.4), { ...Q5(1), ...AB(1.5, 1), 'head.rx': -.15, 'rider.crouch': 0, 'fx.glow': 1.2 }, 'o'], [t(1.5), { ...Q5(1), ...AB(1.5, 1), 'head.rx': -.2, 'fx.glow': 2 }, 's'], [t(1.75), { ...Q5(1), 'head.rx': -.2, 'fx.glow': 1 }, 's'], [1, {}, 's']]),
          { 'wings.rx': hits(L, [.5, .75, 1, 1.25, 1.5], .15, -.1) }, ex(L, .6, [[0, 0], [.15, 1], [.85, 1], [1, 0]])),
        ev: [[t(.5), 'glyph'], [t(.75), 'glyph'], [t(1), 'glyph'], [t(1.25), 'glyph'], [t(1.5), 'summon']], note: 'It writes four quick strokes in the air; the summon steps into the place of the fifth one, the stroke it never makes, and the quill is held up over it.' }; },
    victory: S => { const L = L8, t = b => b / L;
      const tr = mg(seq([[0, {}], [t(.6), { 'rider.crouch': .3, ...LEAN(.1), 'head.rx': .15, ...AB(0) }, 's'],
        ...[1, 2, 3, 4].flatMap((b, i) => [[t(b - .4), { 'rider.crouch': -.1, 'rider.py': 1.2 + i * .3, 'armL.rz': 2.4, 'armL.rx': -.4, 'armR.rz': -1 - i * .35, 'armR.rx': -.4, ...AB(3 + i * .5, 1), 'head.rx': -.3, 'lift.py': 2 + i * .5, 'fx.glow': .6 + i * .3 }, 'o'],
          [t(b), { 'rider.crouch': .3, 'rider.py': 0, 'armL.rz': .3, 'armL.rx': -.8, 'armL.ry': .1 - i * .06, 'armR.rz': -1 - i * .35, 'armR.rx': -.4, ...AB(3 + i * .5, 1), 'head.rx': .2, 'lift.py': 2 + i * .5, 'fx.glow': 1 + i * .35 }, 'i']]),
        [t(4.7), { 'rider.crouch': -.1, 'armL.rz': 2.9, 'armL.rx': -.5, 'armL.ry': .3, 'armR.rz': -2.5, 'armR.rx': -.3, ...AB(4.5, 1), 'head.rx': -.4, 'lift.py': 3.6, 'fx.glow': 2 }, 'o'],
        [t(6.5), { 'rider.crouch': -.1, 'armL.rz': 2.9, 'armL.rx': -.5, 'armL.ry': .3, 'armR.rz': -2.5, 'armR.rx': -.3, ...AB(4.5, 1), 'head.rx': -.4, 'lift.py': 3.6, 'fx.glow': 2 }, 's'],
        [t(7.4), { 'rider.crouch': .1, 'armL.rz': .5, 'armL.rx': -.5, 'armR.rz': -.3, ...AB(1), 'head.rx': .3, 'lift.py': 1, 'fx.glow': .7 }, 's'], [1, {}, 's']]),
        { 'wings.rx': hits(L, [1, 2, 3, 4], .3, -.25), 'ringA.s': hits(L, [1, 2, 3, 4], .3, .1) }, OPEN(L, 3.4, 4.7, 6.5, 7.6, .9), ex(L, 1, stillEnv(L, 4.7, 6.5)));
      return { name: 'Victory: four, and the fifth kept', len: L, q: 'bar', tr, ev: [[t(1), 'victory'], [t(1), 'glyph'], [t(2), 'glyph'], [t(3), 'glyph'], [t(4), 'glyph']],
        note: 'It rises and writes four great strokes in the air, one a beat, each one brighter and the abacus lifting higher, the page fans and every extra opening wider. Then both arms go up for the fifth and it stops dead, held high, for a beat and a half, before it lowers the quill and bows a little: it keeps the fifth.' }; },
    defeat: S => { const L = L8, t = b => b / L;
      const KN = { 'rider.crouch': 1.15, ...LEAN(.42), 'head.rx': .5, 'armR.rx': -.5, 'armR.rz': -.1, ...AB(-1.5), 'held.rx': -.4, 'arm.rx': -.4, 'board.rx': -.05, 'lift.py': -4, 'fx.dim': .55, 'fx.trail': -1, ...SAG(.7) };
      const tr = mg(seq([[0, {}], [t(.7), { ...LEAN(-.15), 'head.rx': -.4, 'lift.px': -2, 'board.rx': .2, 'armL.rz': 1.5, 'armL.rx': -.4, 'armR.rz': -1, 'wings.rx': -.45, 'wings.s': .1, 'cape.rx': -.4, ...AB(2), 'fx.dim': .3 }, 'o'],
        [t(2.4), { ...KN, 'armL.rz': .1, 'armL.rx': .3 }, 's'],
        [t(4.3), { ...KN, 'armL.rz': .1, 'armL.rx': .3, 'rider.crouch': 1.18, 'lift.py': -5.5, 'fx.dim': .65 }, 's'],
        [t(5), { ...KN, 'armL.rz': 1.1, 'armL.rx': -.6, 'armL.ry': .3, 'head.rx': .5, 'rider.crouch': 1.18, 'lift.py': -5.5, 'fx.dim': .65 }, 'o'], [t(5.7), { ...KN, 'armL.rz': 1.1, 'armL.rx': -.6, 'armL.ry': .3, 'head.rx': .5, 'rider.crouch': 1.18, 'lift.py': -5.6, 'fx.dim': .65 }, 's'],
        [t(6.3), { ...KN, 'armL.rz': -.1, 'armL.rx': .5, 'armL.ry': 0, 'head.rx': .66, 'rider.crouch': 1.2, 'lift.py': -7, 'fx.dim': .75, ...SAG(.9) }, 'i'],
        [1, { ...KN, 'armL.rz': -.1, 'armL.rx': .5, 'head.rx': .68, 'rider.crouch': 1.2, 'lift.py': -7.5, 'lift.rz': -.04, 'fx.dim': .8, ...SAG(1) }, 's']]),
        { 'pend.rz': fnk(x => .7 * Math.exp(-.7 * x * L) * Math.sin(TAU * 1.25 * x * L) * (x < .75 ? 1 : Math.max(0, (1 - x) / .25)), 240) });
      return { name: 'Defeat: the count stops at four', len: L, q: 'bar', keepEnd: true, tr, ev: [[t(.4), 'ko'], [t(.8), 'defeat']],
        note: 'Struck, it flings the quill up and the page fans out, then sinks to its knees on the sinking, dimming card, the abacus hanging, the head bowed. The quill lifts once more toward the fifth stroke, shaking, and falls short. The pages sag, the ledger swings slower and stops. It stays on the card.' }; },
    meet_talk: S => { const L = 4, t = b => b / L;
      return { name: 'Counts as it speaks', len: L, loop: true, q: 'bar',
        tr: mg(ex(L, .7), { 'lift.py': osc(.6, 1, 0), 'held.py': { k: [[0, 1.2]], o: [[.3, 1, .1]] }, 'arm.py': { k: [[0, 1.2]], o: [[.3, 1, .1]] }, 'held.pz': 1, 'arm.pz': 1,
          'armL.rz': cyc(-.1, .4, 1.3), 'armL.rx': cyc(-.3, -.15, -.3), 'armL.ry': [[0, .1], [t(.5), .02], [t(1), -.06], [t(1.5), -.14], [t(2), .25, 'o'], [t(3.6), .25], [1, .1, 'i']],
          'armR.rx': cyc(-1.3, -1.15, -1.45), 'armR.rz': cyc(.5, .4, .15), 'head.rx': cyc(.1, .02, -.08), 'head.ry': { k: [[0, .3]], o: [[.06, 1, 0]] }, 'rider.crouch': cyc(.12, .08, .02), 'fx.glow': cyc(.4, .2, .12) }),
        note: 'It speaks in counts: four quick strokes of the quill on the first two beats, the head nodding on each, then the quill rises and holds, frozen, through the rest of the bar as if waiting for the fifth word. The abacus is held up before it.' }; },
    hit_heavy: S => ({ name: 'Hit, heavy (the pages fly)', len: 1.5, q: 'now', add: true,
      tr: poses([[0, {}], [.1, { ...LEAN(-.2), 'head.rx': -.4, 'head.ry': .3, 'rider.crouch': .45, 'armL.rz': 1.4, 'armR.rz': -1.3, ...AB(2.5), 'wings.rx': -.6, 'wings.s': .12, 'cape.rx': -.5, 'cape.rz': .2, 'halo.s': -.1, 'ringA.s': -.1, 'tail.rz': .6,
        'pend.rz': .8, 'lamp.rz': .3, 'boardL.ry': .5, 'boardR.ry': -.5, 'tendr.sy': .2, 'handsL.rz': .5, 'handsR.rz': -.5, 'scales.rz': .3, 'lift.px': -2.2, 'board.rx': .3, 'board.ry': .25, 'fx.dim': .45 }, 'o'],
        [.35, { ...LEAN(.1), 'rider.crouch': .6, 'head.rx': .1, 'head.ry': -.1, 'armL.rz': .2, 'armR.rz': -.2, ...AB(-1), 'wings.rx': .2, 'cape.rx': .2, 'pend.rz': -.6, 'boardL.ry': -.2, 'boardR.ry': .2, 'board.rx': -.12, 'board.ry': -.08, 'fx.dim': .2 }, 's'],
        [.6, { 'rider.crouch': .3, 'head.rx': .1, 'wings.rx': -.08, 'pend.rz': .3, ...AB(.5), 'board.rx': .04 }, 's'], [.72, { 'rider.crouch': .35, 'head.rx': .12, 'armL.rz': .2, 'armL.rx': -.5, 'pend.rz': -.1 }, 'o'], [1, {}, 'e']]),
      ev: [[.05, 'hit', 'heavy']], note: 'Struck, it throws the quill up and the page fans burst open, the ledger swings wild on its chain and the abacus rattles in its hands; it sinks onto the card, the pages fall back, and it recounts with one small tick of the quill and carries on.' }),
    // ---- shared moves it does its own way
    cruise: S => ({ name: 'Cruise, in measures', len: 2, loop: true, q: 'beat', mood: true,
      tr: mg(ex(2, .9), { 'lift.py': osc(.6, 1, 0), 'lift.rx': osc(.012, 1, .25), 'rider.crouch': { k: [[0, .1]], o: [[-.03, 2, 0, 2]] }, ...LEAN(.05), 'head.ry': { k: [[0, .12]], o: [[.14, 1, .25]] }, 'head.rx': osc(.03, 2, .1, 2),
        'armL.rz': { k: [[0, .5]], o: [[.06, 2, .2, 2]] }, 'armL.rx': -.35, 'armR.rx': -.6, 'armR.rz': -.1, 'held.py': 1, 'arm.py': 1, 'cape.rx': osc(.1, 1, .2), 'fx.trail': .6 }),
      note: 'It glides upright with the abacus held up, a precise tick of the knees on each beat, the head turning in measured sweeps, the skirt of pages and the paper tape streaming back, the ledger swinging three to the two beats.' }),
    land_heavy: (S, base) => Object.assign({}, base, { name: 'Land, heavy (the ledger slams shut)',
      tr: merge(base.tr, { 'wings.rx': [[0, -.3], [.12, .6, 'i'], [.42, -.55, 'o'], [1, 0, 'e']], 'wings.s': [[0, .1], [.12, -.15, 'i'], [.42, .12, 'o'], [1, 0, 'e']], 'cape.rx': [[0, -.3], [.12, .4, 'i'], [.45, -.4, 'o'], [1, 0, 'e']],
        'held.py': [[0, 0], [.12, -2.5, 'i'], [.32, 2, 'o'], [.55, -.5, 's'], [1, 0, 'e']], 'arm.py': [[0, 0], [.12, -2.5, 'i'], [.32, 2, 'o'], [.55, -.5, 's'], [1, 0, 'e']], 'pend.rz': [[0, 0], [.12, .6, 'o'], [.4, -.5, 's'], [1, 0, 'e']],
        'boardL.ry': [[0, 0], [.12, -.4, 'i'], [.45, .4, 'o'], [1, 0, 'e']], 'boardR.ry': [[0, 0], [.12, .4, 'i'], [.45, -.4, 'o'], [1, 0, 'e']], 'handsL.rz': [[0, 0], [.12, -.4, 'i'], [.45, .5, 'o'], [1, 0, 'e']], 'handsR.rz': [[0, 0], [.12, .4, 'i'], [.45, -.5, 'o'], [1, 0, 'e']] }),
      note: 'It comes down like a ledger slammed shut: the page fans snap closed against its back, the abacus bounces in its hands, then the pages spring open again as it rises out of the crouch.' }),
    stun: (S, base) => Object.assign({}, base, { name: 'Stunned (loses the count)',
      tr: merge(base.tr, { 'pend.rz': osc(.7, 5, 0), 'head.ry': osc(.3, 5, .1), 'head.rx': osc(.1, 5, .3), 'armL.rz': { k: [[0, 1.0]], o: [[.5, 5, 0]] }, 'armL.rx': -.4, 'armR.rz': { k: [[0, -1.0]], o: [[.4, 5, .3]] }, 'wings.rx': osc(.2, 5, .2), 'cape.rz': osc(.15, 5, 0), 'tail.rz': osc(.3, 5, .4) }),
      note: 'The card stalls and wobbles; the quill hand jabs and the head ticks five times to the bar instead of four, the ledger swings wild and the pages shiver: it has lost the count. It never falls.' }),
    kickflip: (S, base) => Object.assign({}, base, { name: 'Kickflip, four strokes',
      tr: merge(base.tr, { 'board.rx': [[0, 0], [.1, 0], [.25, -PI / 2, 'o'], [.33, -PI / 2], [.43, -PI, 'o'], [.51, -PI], [.6, -1.5 * PI, 'o'], [.68, -1.5 * PI], [.78, -TAU, 'o'], [1, -TAU]],
        'wings.rx': hits(1.5, [.375, .645, .9, 1.17], .2, -.3), 'armL.rz': hits(1.5, [.375, .645, .9, 1.17], .2, -.5) }),
      ev: [[.1, 'pop'], [.12, 'trick', 'Kickflip'], [.25, 'glyph'], [.43, 'glyph'], [.6, 'glyph'], [.78, 'glyph'], [.86, 'land']],
      note: 'The card does not spin, it is written: four exact quarter rolls, each one snapped and held, a stroke of light at every one, the page fans lifting with each, and the fifth is the catch.' }),
    boardslide: (S, base) => Object.assign({}, base, { name: 'Boardslide, along the rod',
      tr: merge(base.tr, { 'held.py': 1.5, 'arm.py': 1.5, 'held.pz': 1, 'arm.pz': 1, 'armR.rx': { k: [[0, -.95]], o: [[.08, 2, 0, 2]] }, 'armR.ry': { k: [[0, 0]], o: [[.3, 2, 0]] }, 'pend.rz': osc(.4, 5, 0), 'wings.rx': -.2 }),
      note: 'The card turned across the rail like a bead on its rod: the abacus is held up and the other hand slides a bead along it in time, the pages fanned.' }),
    summon_fusion: S => { const L = 4, t = b => b / L;
      return { name: 'Two and two, and the fifth', len: L, q: 'bar',
        tr: mg(seq([[0, {}], [t(.6), { ...QR(0, 1), ...BR(1), ...AB(1.5, 1), 'head.rx': .1, 'rider.crouch': .15 }, 'o'], [t(.9), { ...QR(0, 1), ...BR(1), ...AB(1.5, 1) }, 's'], [t(1), { ...QS(0, 1), ...BR(1), 'head.rx': .16, 'fx.glow': .8 }, 'i'],
          [t(1.3), { ...QR(1, 1) }, 'o'], [t(1.5), { ...QS(1, 1), 'head.rx': .16, 'fx.glow': 1 }, 'i'], [t(1.8), { ...QR(1, 1), ...BR(1) }, 'o'], [t(2), { ...BC(0, 1), ...QR(1, 1), 'head.rx': .16, 'fx.glow': 1.2 }, 'i'], [t(2.3), { ...BR(1) }, 'o'], [t(2.5), { ...BC(1, 1), 'head.rx': .16, 'fx.glow': 1.4 }, 'i'],
          [t(2.85), { 'armL.rx': -1.4, 'armL.rz': .1, 'armR.rx': -1.4, 'armR.rz': -.1, ...AB(2, 2), 'head.rx': -.1, 'rider.crouch': .3, 'fx.glow': 1.8 }, 'o'], [t(3), { 'armL.rx': -1.45, 'armL.rz': .05, 'armR.rx': -1.45, 'armR.rz': -.05, ...AB(2, 2), 'head.rx': -.15, 'fx.glow': 2.4 }, 's'],
          [t(3.6), { 'armL.rx': -1.45, 'armL.rz': .05, 'armR.rx': -1.45, 'armR.rz': -.05, ...AB(2, 2), 'head.rx': -.15, 'fx.glow': 1.4 }, 's'], [1, {}, 's']]),
          { 'wings.rx': hits(L, [1, 1.5, 2, 2.5, 3], .3, -.12) }, OPEN(L, 2.5, 3, 3.6, 4, .8), ex(L, .7, [[0, 0], [.1, 1], [.7, 1], [.76, .2], [.9, .2], [.97, 1], [1, 0]])),
        ev: [[t(1), 'glyph'], [t(1.5), 'glyph'], [t(2), 'glyph'], [t(2.5), 'glyph'], [t(3), 'fuse']], note: 'It writes two strokes with the quill and slides two beads with the other hand, then brings both hands together in front of it on the beat where the fifth would go: the two summons fuse into that place, and it holds still over them.' }; },
    command: S => ({ name: 'Ticks off a name', len: 1, q: 'beat',
      tr: mg(poses([[0, {}], [.2, { ...QR(0, 1), 'head.rx': .05 }, 'o'], [.35, { 'armL.rx': -1.45, 'armL.rz': .35, 'armL.ry': .2, 'head.rx': .15, 'upper.ry': .15, 'torso.rx': .1, 'fx.glow': .7 }, 'i'], [.75, { 'armL.rx': -1.4, 'armL.rz': .3, 'armL.ry': .2, 'upper.ry': .12 }], [1, {}, 's']]), { 'wings.rx': hits(1, [.35], .2, -.12) }),
      ev: [[.35, 'trick', 'command']], note: 'The quill comes down on one stroke and holds, pointing: the summons are ticked off the page and turn where it points.' }),
    hurt_idle: S => ({ len: 4, loop: true, q: 'bar', name: 'Idle, the count slipping',
      tr: mg(ex(4, .5), { 'lift.py': osc(.4, 1, 0), 'rider.crouch': { k: [[0, .4]], o: [[-.05, 2, 0, 2]] }, ...LEAN(.12), 'head.rx': { k: [[0, .25]], o: [[.04, 2, .1]] }, 'head.ry': osc(.08, 1, 0), 'armL.rz': { k: [[0, .2]], o: [[.08, 2, 0]] }, 'armL.rx': -.4, 'armR.rx': -.4, 'armR.rz': -.1,
        'held.py': -.8, 'arm.py': -.8, 'wings.rx': .15, 'cape.rx': .1, 'fx.dim': .25 }),
      note: 'Hunched over the abacus, the quill hand sagging and twitching once every two beats as if it had lost its place, the pages drooping, the ledger swinging on its own count.' }),
  }
});
})(typeof window !== 'undefined' ? window : globalThis);
