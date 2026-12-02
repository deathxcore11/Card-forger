// ---------- Motion cast: The Looking Sky, the Sky That Looks Back (Court god 2 of 5, the vortex skies that look back). DESIGN ONLY.
// Parts (every skin, same names; a skin lacks some, the engine skips them): card trail legs torso cape head armL held armR, plus the head's own lid (the great eyelid, lid.pz > 0 slides it
//   out over the whirlpool: 9 is shut, 5 is heavy-lidded) and ringA (the four spiral arms round the head); halo (the silhouette piece behind the head: dish of moons, sun fan, big moon, anvil,
//   crescent, hole, sun; halo.s opens it, halo.rz turns it); skin pieces drowse (the drooping lid), bough, auraA (curtains), bolts, peek (the back eye's lid: peek.px > 0 slides it open),
//   orbA (ring of eyes), tide, sunburst (spikes), kites (hung on the open hand), scarf (streamers), stalks, auraB (six lids), ringB (ring of eyes at the waist) and sigil (the Seal under the card).
//   armL (+x, the front arm) holds up the eclipse (its own part, held): every armL move is copied onto it here so it stays in the hand (the hand is (6, 2.3, 9.2) from the shoulder;
//   armL.rx -.9 with armL.ry -.9 and armL.rz -.3 puts it in front of the face: it hides behind it). armR (-x) hangs open with an eye in the palm facing you; armR.rz < 0 lifts it out sideways with the
//   palm still to you. kites hang on armR's hand in the kite skin and are copied the same way.
// How it moves: colossal and utterly calm. It barely rides: it hangs over the card and watches. The head turns like a lamp, the lid slides over the great iris on the beat, the vortex arms and the
//   wheel of moons turn on their own, the cape of weather streams. It rarely uses its arms; when it does they are huge and slow. And then, once in a while, everything turns to look at you at once.
//   Court tempo 62 / 68 / 54: it owns the slowest beat in the game.
(function (G) {
'use strict';
const M = G.DSMotion, { poses, merge, osc, TAU, PI } = M;
const seq = list => { const tr = poses(list, { keep: true }), last = list[list.length - 1][1]; for (const c in tr) if (!(c in last)) tr[c][tr[c].length - 1][1] = 0; return tr; };
const fnk = (f, n) => { n = n || 120; const k = []; for (let i = 0; i <= n; i++) k.push([i / n, f(i / n), 'l']); return k; };
const bump = (t, a, b) => t <= a || t >= b ? 0 : Math.sin(PI * (t - a) / (b - a));
const turn = (t0, t1, r, e) => [[0, 0], [t0, 0], [t1, r, e || 'x'], [Math.min(1, t1 + .004), 0, 'h']];
// add track sets together (a channel named in two sets is summed by sampling), for the one-shots
const mg = (...sets) => { const o = {}; for (const t of sets) for (const c in t) o[c] = c in o ? ((a, b) => fnk(x => M.at(a, x, 1) + M.at(b, x, 1), 192))(o[c], t[c]) : t[c]; return o; };

// ---- the eclipse (held) stays in the front hand, the palm-hung kites stay on the back hand: copy every arm turn onto the part, moved round the shoulder
const HAND = { held: ['armL', [6, 2.3, 9.2]], kites: ['armR', [-5.4, -18.9, 4.6]] };
function couple(c) {
  if (!c || !c.tr || c._ls) return c; c._ls = true; const tr = c.tr, N = 160;
  for (const part in HAND) { const arm = HAND[part][0], H = HAND[part][1];
    if (!(tr[arm + '.rx'] || tr[arm + '.ry'] || tr[arm + '.rz'])) continue;
    const g = (ch, t) => tr[ch] ? M.at(tr[ch], t, 1) : 0, out = { px: [], py: [], pz: [], rx: [], ry: [], rz: [] };
    for (let i = 0; i <= N; i++) { const t = i / N, a = g(arm + '.rx', t), b = g(arm + '.ry', t), z = g(arm + '.rz', t);
      let x = H[0], y = H[1], w = H[2], x1 = x * Math.cos(z) - y * Math.sin(z), y1 = x * Math.sin(z) + y * Math.cos(z); x = x1; y = y1;
      x1 = x * Math.cos(b) + w * Math.sin(b); const w1 = -x * Math.sin(b) + w * Math.cos(b); x = x1; w = w1;
      y1 = y * Math.cos(a) - w * Math.sin(a); const w2 = y * Math.sin(a) + w * Math.cos(a); y = y1; w = w2;
      out.px.push(x - H[0]); out.py.push(y - H[1]); out.pz.push(w - H[2]); out.rx.push(a); out.ry.push(b); out.rz.push(z); }
    for (const ax of ['px', 'py', 'pz', 'rx', 'ry', 'rz']) { const ch = part + '.' + ax, old = tr[ch];
      tr[ch] = fnk(t => out[ax][Math.round(t * N)] + (old ? M.at(old, t, 1) : 0), N); } }
  return c; }
// the shared moves are made by m2-lib for everyone: for this god alone (its style says coupleHeld) the eclipse is kept in the hand in every one of them
if (M.LIB && !G._lsHooked) { G._lsHooked = true;
  for (const id in M.LIB) { const L = M.LIB[id], g = L.gen; if (typeof g !== 'function') continue; L.gen = function (S, C) { const c = g.apply(this, arguments); return S && S.coupleHeld ? couple(c) : c; }; } }

// ---- every extra the ten skins can carry, alive on the beat. L beats; k how much; env fades it in and out for a one-shot (so it starts and ends at rest)
const ex = (L, k, env) => { k = k == null ? 1 : k; const c = Math.max(1, Math.round(L / 4)), T = o => env ? { o, env } : { o };
  return {
    'ringA.rz': T([[.2 * k, c, 0]]), 'ringA.s': T([[.03 * k, c, .25]]), 'halo.rz': T([[.03 * k, c, 0]]), 'halo.ry': T([[.05 * k, c, .25]]), 'halo.s': T([[.014 * k, c, .1]]),
    'drowse.rx': T([[.07 * k, c, .2]]), 'bough.rz': T([[.05 * k, c, .1]]), 'bough.rx': T([[.04 * k, 2 * c, .3]]), 'auraA.ry': T([[.14 * k, c, 0]]), 'auraA.sy': T([[.03 * k, c, .2]]),
    'bolts.rz': T([[.04 * k, c, .5]]), 'orbA.rz': T([[.1 * k, c, 0]]), 'orbA.s': T([[.02 * k, c, .3]]), 'tide.ry': T([[.08 * k, c, 0]]), 'tide.sx': T([[.03 * k, c, .25]]), 'tide.sz': T([[.025 * k, c, .6]]),
    'sunburst.rz': T([[.14 * k, c, 0]]), 'kites.rz': T([[.07 * k, c, .1]]), 'kites.rx': T([[.05 * k, 2 * c, .4]]), 'scarf.ry': T([[.15 * k, c, 0]]), 'scarf.rz': T([[.1 * k, 2 * c, .3]]),
    'stalks.rz': T([[.05 * k, c, .2]]), 'stalks.rx': T([[.04 * k, 2 * c, .5]]), 'auraB.s': T([[.025 * k, c, 0]]), 'auraB.rx': T([[.03 * k, c, .3]]),
    'ringB.ry': T([[.12 * k, c, 0]]), 'sigil.ry': T([[.1 * k, c, .3]]), 'sigil.s': T([[.012 * k, c, 0]]), 'cape.rx': T([[.05 * k, c, .2]]), 'cape.rz': T([[.04 * k, 2 * c, .6]]),
    'peek.px': env ? { o: [[.6 * k, c, -.25]], env } : { k: [[0, .6 * k]], o: [[.6 * k, c, -.25]] } }; };
// the great lid sliding over the iris: blink(L, [beats]) shuts and opens on each beat given (amp 9 is shut, 5 is half)
const blink = (L, list, amp, dur) => { amp = amp == null ? 9 : amp; dur = dur || 1; const k = [[0, 0]];
  for (const b of list) k.push([(b - .05) / L, 0, 's'], [(b + .3 * dur) / L, amp, 's'], [(b + .5 * dur) / L, amp, 's'], [(b + 1.0 * dur) / L, 0, 's']); k.push([1, 0, 's']); return { 'lid.pz': k }; };
const GLOW = (L, a) => ({ k: [[0, .3]], o: [[-(a == null ? .22 : a), Math.max(1, Math.round(L / 4)), 0, 2]] });
// a lean of the whole standing body from the feet (the robe leans part of the way, so the join at the waist does not shear)
const LEAN = a => ({ 'upper.rx': a, 'legs.rx': a * .55 }), LEANZ = a => ({ 'upper.rz': a, 'legs.rz': a * .55 });
const HIDE = k => { k = k == null ? 1 : k; return { 'armL.rx': -1.0 * k, 'armL.ry': -.9 * k, 'armL.rz': -.3 * k }; };     // the eclipse in front of the face
const OPEN = a => ({ 'armL.rz': a, 'armR.rz': -a });
const PALM = { 'armR.rz': -1.15, 'armR.rx': -.3 };                                                                 // the back hand lifted out, the eye in the palm to you
const BIG = (a, b, c) => ({ 'halo.s': a, 'ringA.s': b, 'auraB.s': c });                                              // the pieces behind and round the head swell open
const MEET = 'You have looked up at me every day of your life. Today I look back.';
const L8 = 8, L24 = 24, b = (n, L) => n / L;

M.cast('lookingsky', {
  name: 'The Looking Sky', about: 'Colossal and utterly calm: it hangs over the card and watches. The head turns like a lamp, the lid slides over the great iris on the beat, the vortex arms and the wheel of moons turn on their own; then everything turns to look at you at once.',
  style: { w: .85, snap: .1, float: .55, flair: .65, bounce: .04, lean: .15, tuck: .1, arms: 'prop', spin: 1, el: 'Dark', glow: 0x3ee0cc, accent: 0xf4cf73, coupleHeld: true, noSpin: ['halo', 'held'] },
  clips: {
    idle: S => ({ len: 4, loop: true, q: 'bar', mood: true, name: 'Idle, watching',
      tr: mg(ex(4, 1), blink(4, [2.5]), {
        'lift.py': osc(.9, 1, 0), 'lift.rx': osc(.012, 1, .25), 'lift.rz': osc(.008, 1, 0), 'rider.crouch': { k: [[0, .04]], o: [[-.02, 4, 0, 2]] }, 'upper.rx': { k: [[0, .03]], o: [[-.008, 4, .05, 2]] },
        'torso.sy': osc(.012, 1, .1), 'legs.sx': osc(.01, 1, 0), 'legs.sz': osc(.01, 1, .25), 'legs.rz': osc(.012, 1, .3),
        'head.ry': { k: [[0, .12]], o: [[.34, 1, 0], [.08, 2, .3]] }, 'head.rx': { k: [[0, .03]], o: [[-.03, 4, .1, 2]] }, 'head.rz': osc(.05, 1, .25),
        'armL.rx': { k: [[0, -.06]], o: [[.03, 2, 0]] }, 'armL.ry': osc(.03, 1, .2), 'armR.rz': { k: [[0, -.06]], o: [[.03, 2, .3]] }, 'armR.rx': osc(.05, 1, .1), 'fx.glow': GLOW(4) }),
      note: 'It hangs over the card holding the eclipse up and does not move. The head slowly sweeps across the road and back, the great lid slides shut and open once a bar, the spiral arms and moons turn, the cape of weather breathes.' }),
    fidget_a: S => { const L = L8, B = n => n / L;
      const tr = mg(seq([[0, {}], [B(1), { 'head.rx': -.42, 'head.ry': -.3, ...LEAN(-.03), 'halo.s': .1, 'ringA.s': .1 }, 'x'], [B(3), { 'head.rx': -.4, 'head.ry': .25, ...LEAN(-.03), 'halo.s': .16, 'ringA.s': .15, 'auraB.s': .15, 'fx.glow': 1.1 }, 's'],
        [B(4), { 'head.rx': -.1, 'head.ry': -1.15, ...LEAN(-.02), 'halo.s': .1, 'ringA.s': 0, 'auraB.s': .1, 'fx.glow': .5 }, 'x'], [B(5.5), { 'head.rx': -.05, 'head.ry': -1.2, 'halo.s': .08, 'fx.glow': .6 }, 's'],
        [B(6.5), { 'head.rx': .25, 'head.ry': .2, 'head.rz': .18, 'halo.s': 0, 'auraB.s': 0, 'fx.glow': .3 }, 'x'], [B(7.5), { 'head.rx': .05, 'head.ry': .1, 'head.rz': 0 }, 's'], [1, {}, 's']]),
        { 'ringA.rz': turn(B(1), B(5), PI), 'halo.rz': fnk(t => .35 * bump(t, B(1), B(5.5)) * Math.sin((t - B(1)) / (B(5.5) - B(1)) * TAU)),
          'sunburst.rz': turn(B(1), B(5), PI), 'orbA.rz': turn(B(1), B(5), -PI), 'lid.pz': blink(L, [3.2, 6.4, 7.0], 9, .5)['lid.pz'] },
        ex(L, .8, [[0, 0], [.1, 1], [.9, 1], [1, 0]]));
      return { name: 'The slow survey', len: L, q: 'bar', tr, ev: [[B(3), 'glyph'], [B(4), 'glyph']],
        note: 'It tips its head back to look at its own sky, the vortex arms and the wheel of moons turning one full round; then the head swings slowly right round to the eye on its other side, and settles back on you with a double blink.' }; },
    fidget_b: S => { const L = L8, B = n => n / L;
      const tr = mg(seq([[0, {}], [B(1.5), { ...HIDE(1.1), 'head.rx': .22, 'head.ry': .1, ...LEAN(.04), 'fx.dim': .2 }, 'x'], [B(3), { ...HIDE(1.1), ...PALM, 'head.rx': .15, 'head.rz': .2, 'head.ry': .12, 'fx.dim': .25 }, 's'],
        [B(4.2), { ...HIDE(.7), ...PALM, 'armR.rz': -1.3, 'head.rz': -.16, 'head.ry': -.25, 'head.rx': .1, 'fx.dim': .15 }, 's'],
        [B(5), { 'armL.rz': 1.7, 'armL.rx': -.3, 'armL.ry': .1, 'armR.rz': -1.5, 'armR.rx': -.2, 'head.rx': -.25, 'head.rz': 0, 'head.ry': .1, 'halo.s': .22, 'ringA.s': .2, 'auraB.s': .2, 'fx.dim': 0, 'fx.glow': 1.5 }, 'b'],
        [B(6.4), { 'armL.rz': .5, 'armL.rx': -.3, 'armR.rz': -.3, 'armR.rx': 0, 'head.rx': 0, 'halo.s': .06, 'ringA.s': .05, 'auraB.s': .05, 'fx.glow': .5 }, 's'], [B(7.5), { 'armL.rz': .05, 'armL.rx': -.06, 'head.ry': .1 }, 's'], [1, {}, 's']]),
        { 'ringA.rz': turn(B(4.8), B(7), PI), 'lid.pz': blink(L, [2.2, 5.3, 6.4], 9, 1)['lid.pz'] },
        ex(L, .7, [[0, 0], [.1, 1], [.9, 1], [1, 0]]));
      return { name: 'Hides behind the eclipse', len: L, q: 'bar', tr, ev: [[B(5), 'glyph']],
        note: 'It lifts the eclipse in front of its face and the light dims; the palm eye lifts out and watches you over the top of it, the head tilting one way and the other. Then the eclipse sweeps aside and the whole sky opens at once, wide and staring.' }; },
    taunt: S => ({ name: 'The slow blink', len: 2, q: 'beat',
      tr: mg(seq([[0, {}], [.25, { ...PALM, 'armR.rz': -.8, 'head.rz': .22, 'head.rx': -.08, 'head.ry': .2, 'halo.s': .08, 'fx.glow': .8 }, 'x'], [.6, { ...PALM, 'armR.rz': -.85, 'head.rz': .24, 'head.rx': .1, 'head.ry': .2, 'halo.s': .12, 'ringA.s': .15, 'fx.glow': 1.4 }, 's'], [1, {}, 's']]),
        { 'lid.pz': [[0, 0], [.2, 0, 's'], [.42, 9, 's'], [.6, 9, 's'], [.85, 0, 's'], [1, 0]], 'ringA.rz': turn(.2, .95, PI) }),
      ev: [[.25, 'taunt']], note: 'It lifts the open hand with the eye in the palm, tips its great head to one side, and slowly slides the lid shut over the iris and open again, looking at you the whole time it does it.' }),
    signature: S => { const L = 3, B = n => n / L;
      const tr = mg(seq([[0, { 'rider.crouch': .55, ...LEAN(.06), 'head.rx': .25, ...HIDE(.6), 'halo.s': -.06 }],
        [B(.5), { 'rider.crouch': -.1, 'rider.py': 3, ...LEAN(-.03), 'head.rx': -.15, 'armL.rz': 1.5, 'armL.rx': -.2, 'armR.rz': -1.5, ...BIG(.14, .15, .12), 'board.rz': .15, 'demo.py': 10, 'fx.glow': 1 }, 'o'],
        [B(1.25), { 'rider.py': 6, 'board.py': 3, 'rider.crouch': .05, ...LEAN(-.06), 'head.rx': -.45, 'armL.rz': 2.6, 'armL.rx': -.15, 'armR.rz': -2.7, 'armR.rx': -.15, ...BIG(.32, .4, .32), 'board.rz': 0, 'demo.py': 24, 'fx.glow': 2, 'fx.trail': 2, 'cape.rx': -.5 }, 'q'],
        [B(1.9), { 'rider.py': 5.6, 'demo.py': 25, 'head.rx': -.4, 'armL.rz': 2.5, 'armR.rz': -2.6, ...BIG(.36, .4, .34), 'fx.glow': 2 }, 's'],
        [B(2.5), { 'rider.py': 0, 'board.py': 0, 'rider.crouch': .5, ...LEAN(.08), 'head.rx': .22, 'armL.rz': .9, 'armL.rx': -.4, 'armR.rz': -.7, ...BIG(.1, .1, .08), 'demo.py': 0, 'lift.py': -1.3, 'fx.glow': 1.2, 'fx.trail': .5 }, 's'],
        [B(2.75), { 'rider.crouch': .15, 'armL.rz': .1, 'armR.rz': -.1, 'lift.py': -.3, 'fx.glow': .3 }, 's'], [1, {}, 'e']]),
        { 'demo.ry': turn(B(.5), B(2.4), TAU), 'head.ry': turn(B(.5), B(2.4), -TAU), 'board.rx': turn(B(.6), B(2.2), -TAU, 's'),
          'ringA.rz': turn(B(.3), B(2.6), PI), 'halo.rz': fnk(t => .6 * bump(t, B(.4), B(2.5)) * Math.sin((t - B(.4)) / (B(2.5) - B(.4)) * TAU)), 'sunburst.rz': turn(B(.3), B(2.6), PI), 'orbA.rz': turn(B(.3), B(2.6), -PI), 'ringB.ry': turn(B(.3), B(2.6), TAU),
          'auraA.ry': fnk(t => .7 * bump(t, B(.4), B(2.5)) * Math.sin((t - B(.4)) / (B(2.5) - B(.4)) * TAU)), 'bough.rz': fnk(t => .35 * bump(t, B(.4), B(2.6)) * Math.sin((t - B(.4)) / (B(2.6) - B(.4)) * TAU * 1.5)),
          'scarf.rz': fnk(t => .6 * bump(t, B(.4), B(2.6)) * Math.sin(t * TAU * 2)), 'kites.rz': fnk(t => .5 * bump(t, B(.4), B(2.6)) * Math.sin(t * TAU * 2 + 1)), 'stalks.rz': fnk(t => .3 * bump(t, B(.4), B(2.6)) * Math.sin(t * TAU * 2)),
          'tide.sx': fnk(t => .18 * bump(t, B(.5), B(2.6))), 'sigil.ry': turn(B(.3), B(2.6), TAU), 'sigil.s': fnk(t => .1 * bump(t, B(.5), B(2.6))), 'peek.px': fnk(t => 2.5 * bump(t, B(.8), B(2.2))), 'drowse.rx': fnk(t => -.3 * bump(t, B(.6), B(2.2))),
          'lid.pz': [[0, 0], [B(1.3), 0], [B(1.5), 9, 's'], [B(1.85), 9, 's'], [B(2.15), 0, 's'], [1, 0]] });
      return { name: 'The Hour It Looks (signature)', len: L, unit: 'sim', q: 'now', grp: 'Specials', tr,
        ev: [[B(.5), 'pop'], [B(.55), 'trick', 'The Hour It Looks'], [B(1.25), 'glyph'], [B(1.5), 'element'], [B(2.5), 'land', 'special']],
        note: 'It rises with the eclipse flung wide and the eye-palm lifted, the card turning slowly over beneath it, and at the top the whole sky opens round it: the wheel of moons and the vortex arms spin out to their full spread and the great lid slides shut once and open. It turns a full circle in the air with its head turning against it so its eyes never leave you, and settles back onto the card.' }; },
    story_entrance: S => { const L = L24, B = n => n / L;
      const FOLD = { 'rider.crouch': 1, ...LEAN(.4), 'head.rx': .65, ...HIDE(.5), 'armR.rx': -.6, 'armR.rz': -.2, ...BIG(-.4, -.35, -.4), 'fx.dim': .55, 'lift.py': -1 };
      const tr = mg(seq([[0, FOLD], [B(3.5), { ...FOLD, 'fx.dim': .4 }, 's'], [B(4), { ...FOLD, 'rider.crouch': .95, 'fx.dim': .3, 'fx.glow': .6 }, 's'], [B(5.5), { ...FOLD, 'rider.crouch': .6, ...LEAN(.25), 'head.rx': .32, 'fx.dim': .1, 'fx.glow': 1.1, 'lift.py': -.4, ...HIDE(.3) }, 's'],
        [B(7), { 'rider.crouch': .15, ...LEAN(-.02), 'head.rx': -.08, 'armL.rx': -.1, 'armR.rz': -.2, ...BIG(.14, .12, .12), 'fx.glow': 1.3, 'lift.py': 1 }, 'o'], [B(8), { 'rider.crouch': .05, 'head.ry': .1, 'halo.s': .06, 'ringA.s': .05, 'auraB.s': .05, 'fx.glow': .4, 'lift.py': .6 }, 's'],
        [B(10.5), { 'rider.crouch': .05, 'head.ry': .1, 'lift.py': .5, 'fx.glow': .2 }, 's'], [B(11), { 'head.ry': .65, 'head.rx': .1, 'upper.ry': .12 }, 'x'], [B(12), { 'head.ry': -.45, 'head.rx': -.1, 'upper.ry': -.08 }, 'x'],
        [B(13), { ...HIDE(1.1), 'head.ry': .1, 'head.rx': .2, ...LEAN(.05), 'fx.dim': .45, 'halo.s': -.1 }, 'x'], [B(14.6), { ...HIDE(1.1), 'armR.rz': -1.15, 'armR.rx': -.3, 'head.rz': .18, 'head.ry': .1, 'head.rx': .2, 'fx.dim': .6, 'halo.s': -.12 }, 's'],
        [B(15), { 'armL.rz': 1.9, 'armL.rx': -.2, 'armL.ry': .1, 'armR.rz': -1.6, 'armR.rx': -.2, 'head.rz': 0, 'head.ry': .1, 'head.rx': -.3, ...LEAN(-.05), ...BIG(.3, .32, .3), 'fx.dim': 0, 'fx.glow': 2 }, 'b'],
        [B(16.5), { 'armL.rz': 1.5, 'armL.rx': -.3, 'armR.rz': -1.4, 'armR.rx': -.2, 'head.ry': .35, 'head.rx': -.15, ...BIG(.22, .22, .2), 'fx.glow': 1.2 }, 's'],
        [B(17), { 'armL.rz': 1.2, 'armR.rz': -.4, 'armR.rx': -1.9, 'head.ry': .3, 'head.rx': -.2, 'fx.glow': 1.9 }, 'b'], [B(17.7), { 'armR.rx': -1.2, 'armR.rz': -.5, 'fx.glow': 1.1 }, 's'],
        [B(18), { 'armL.rz': .3, 'armL.rx': .6, 'armL.ry': .5, 'armR.rx': -.5, 'armR.rz': -.9, 'rider.crouch': .25, 'head.rx': .2, 'fx.dim': .35, 'fx.glow': 1.2 }, 'o'], [B(18.8), { 'armL.rx': .2, 'armL.rz': .6, 'rider.crouch': .1, 'fx.dim': 0 }, 's'],
        [B(19), { 'armL.rz': 1.0, 'armL.rx': 0, 'armR.rz': -1.0, 'armR.rx': 0, 'rider.crouch': .4, ...LEAN(.08), 'head.rx': .15, 'head.ry': 0, 'fx.glow': 1.9, ...BIG(.2, .2, .35) }, 'b'], [B(19.8), { 'rider.crouch': .15, ...LEAN(0), 'fx.glow': 1 }, 's'],
        [B(20), { 'armL.rz': .9, 'armL.rx': -.4, 'armR.rz': -.9, 'armR.rx': -.4, 'head.rx': -.35, 'head.ry': .2, ...BIG(.34, .3, .3), 'fx.glow': 2 }, 'b'], [B(21.5), { 'armL.rz': .4, 'armR.rz': -.4, 'head.rx': -.05, 'head.ry': .3, ...BIG(.12, .1, .1), 'fx.glow': .8 }, 's'],
        [B(22.6), { 'head.rx': .04, 'head.ry': .15, 'armL.rz': .06, 'armL.rx': -.06, 'armR.rz': -.05, 'armR.rx': 0, 'halo.s': .02, 'ringA.s': 0, 'auraB.s': 0, 'fx.glow': .1, 'lift.py': .2 }, 'x'], [1, {}, 's']]),
        { 'demo.px': [[0, 0], [B(7.5), 0], [B(10.5), 8, 's'], [B(21), 8], [1, 0, 's']],
          'ringA.rz': [[0, 0], [B(5), 0], [B(8), PI * .5, 's'], [B(14.5), PI * .5], [B(16.5), PI, 'x'], [B(16.6), PI], [B(16.604), 0, 'h'], [1, 0]],
          'halo.rz': fnk(t => .4 * bump(t, B(15), B(19)) * Math.sin((t - B(15)) / (B(19) - B(15)) * TAU)), 'sunburst.rz': turn(B(14.8), B(18), PI), 'orbA.rz': turn(B(14.8), B(18), -PI),
          'lid.pz': [[0, 9.5], [B(4), 8, 's'], [B(5.5), 0, 's'], [B(12.4), 0], [B(12.8), 9, 's'], [B(13.4), 9], [B(13.9), 0, 's'], [B(20), 0], [B(20.3), 9, 's'], [B(20.9), 9], [B(21.6), 0, 's'], [1, 0]],
          'kites.rz': fnk(t => .5 * bump(t, B(16.8), B(19.5)) * Math.sin((t - B(16.8)) * L * 2)), 'scarf.rz': fnk(t => .5 * bump(t, B(16.8), B(20)) * Math.sin((t - B(16.8)) * L * 1.6)),
          'tide.sx': fnk(t => .16 * bump(t, B(18.8), B(21.5))), 'ringB.ry': [[0, 0], [B(18.5), 0], [B(21.5), TAU, 'x'], [1, TAU]], 'peek.px': fnk(t => 2.4 * bump(t, B(12.5), B(15.2))) },
        ex(L, .6, [[0, 0], [B(7), 0], [B(8), 1], [B(22), 1], [1, 0]]));
      return { name: 'Out of the Waking Sky, and it looks back', len: L, q: 'bar', mouthOpen: 4, tr, line: MEET,
        ev: [[0, 'mouth_rise'], [B(3), 'mouth_part'], [B(4), 'mouth_open'], [B(5.5), 'mouth_out'], [B(10), 'glyph'], [B(13), 'taunt'], [B(15), 'glyph'], [B(15), 'element'],
          [B(17), 'summon', 'The Faceless Flyer'], [B(18), 'summon', 'The Colour That Fell'], [B(19), 'summon', 'The Many-Eyed Tide'], [B(20), 'summon', 'The Moon That Blinks'], [B(20), 'element']],
        note: 'It rises out of the Waking Sky folded small with every eye shut, the lid slides open on four and it unfolds into the light. It drifts forward and slowly surveys the road, then lifts the eclipse in front of its face and the world dims; it sweeps the eclipse aside and everything turns to look at you at once, the moons and spiral arms spinning wide. It summons four on four beats: the palm eye flicked up for the Faceless Flyer, the eclipse dropped across for the Colour That Fell, both arms thrown down and wide for the Many-Eyed Tide, and one slow blink for the Moon That Blinks.' }; },
    select_pose: S => ({ name: 'Picked: the sky turns to look', len: 8, loop: true, q: 'bar',
      tr: mg(ex(8, 1), blink(8, [5.5]), { 'ringA.rz': osc(.35, 1, 0), 'lift.py': osc(1, 2, 0), 'rider.crouch': { k: [[0, .05]], o: [[-.02, 8, 0, 2]] }, 'upper.ry': { k: [[0, .35]], o: [[.05, 1, 0]] }, 'head.ry': { k: [[0, -.22]], o: [[.1, 1, .2]] },
        'head.rx': { k: [[0, -.04]], o: [[-.02, 8, .1, 2]] }, 'head.rz': osc(.06, 1, 0), 'armL.rx': -.45, 'armL.ry': -.35, 'armL.rz': .1, 'armR.rz': -.5, 'armR.rx': osc(-.05, 2, 0), 'legs.rz': osc(.012, 1, .3),
        'halo.s': { k: [[0, .1]], o: [[.015, 2, 0]] }, 'fx.glow': GLOW(8, .3) }),
      note: 'Three-quarter to you, the eclipse lifted like a shield beside its head and the open hand with the eye in the palm turned out to you. The head turns slowly toward you, the vortex arms sway slowly across the eight beats, the lid slides shut and open once.' }),
    summon_in: S => ({ name: 'Opens the palm and looks', len: 2, q: 'beat',
      tr: mg(seq([[0, {}], [.2, { ...PALM, 'armR.rz': -.7, 'head.rx': -.12, 'head.ry': .25, ...LEAN(-.03), 'halo.s': .08, 'fx.glow': .7 }, 'x'], [.5, { 'armR.rz': -1.35, 'armR.rx': -1.4, 'head.rx': .1, 'head.ry': .3, 'halo.s': .2, 'ringA.s': .2, 'fx.glow': 1.8 }, 'b'], [.75, { 'armR.rz': -.9, 'armR.rx': -.7, 'halo.s': .08, 'fx.glow': .8 }, 's'], [1, {}, 's']]),
        { 'lid.pz': [[0, 0], [.1, 0], [.26, 9, 's'], [.4, 9], [.55, 0, 's'], [1, 0]], 'ringA.rz': [[0, 0], [.15, 0], [.6, TAU * .5, 'x'], [.61, 0, 'h'], [1, 0]] }),
      ev: [[.2, 'glyph'], [.5, 'summon']], note: 'It turns the open hand toward the ground and the eye in the palm looks; the great lid slides shut and open once, and on the beat the summon is looked into being.' }),
    victory: S => { const L = L8, B = n => n / L;
      const tr = mg(seq([[0, {}], [B(1), { 'rider.crouch': .2, ...LEAN(.06), 'head.rx': .2, ...HIDE(.5) }, 's'],
        [B(2), { 'rider.crouch': -.1, 'rider.py': 2, ...LEAN(-.05), 'head.rx': -.4, 'armL.rz': 2.5, 'armL.rx': -.2, 'armR.rz': -2.6, 'armR.rx': -.2, ...BIG(.36, .35, .35), 'lift.py': 3, 'fx.glow': 2, 'cape.rx': -.4 }, 'x'],
        [B(5), { 'rider.py': 1.4, 'head.rx': -.3, 'armL.rz': 2.2, 'armR.rz': -2.3, ...BIG(.28, .3, .28), 'lift.py': 3.4, 'fx.glow': 1.5 }, 's'], [B(6.5), { 'rider.py': 0, 'rider.crouch': .05, ...LEAN(.02), 'head.rx': .1, 'armL.rz': .4, 'armR.rz': -.4, ...BIG(.1, .1, .1), 'lift.py': 1, 'fx.glow': .6 }, 's'],
        [B(7.5), { 'armL.rz': .05, 'armL.rx': -.06, 'armR.rz': -.05, 'head.rx': .03, 'lift.py': .3, 'fx.glow': .1 }, 's'], [1, {}, 's']]),
        { 'demo.ry': turn(B(2), B(6), TAU, 's'), 'head.ry': fnk(t => -M.at(turn(B(2), B(6), TAU, 's'), t, 1) + .1 * bump(t, B(2), B(6)), 200),
          'ringA.rz': turn(B(1.5), B(6), PI), 'halo.rz': fnk(t => .3 * bump(t, B(2), B(6.5)) * Math.sin((t - B(2)) / (B(6.5) - B(2)) * TAU)), 'lid.pz': blink(L, [6.2])['lid.pz'] },
        ex(L, 1, [[0, 0], [.2, 1], [.85, 1], [1, 0]]));
      return { name: 'Victory: the whole sky opens', len: L, q: 'bar', tr, ev: [[B(2), 'victory'], [B(4), 'glyph']],
        note: 'It rises a little off the card and throws both arms up with the eclipse overhead; the wheel of moons, the vortex arms and every lid behind it open to their fullest, and it turns one slow full circle with its eyes never leaving you before the lid slides shut once and it settles.' }; },
    defeat: { name: 'Defeat: the great eye closes', len: 8, q: 'bar', keepEnd: true,
      tr: seq([[0, {}], [.08, { ...LEAN(-.15), 'head.rx': -.4, 'lift.px': -2, 'board.rx': .2, 'armL.rz': 1.3, 'armR.rz': -1.0, ...BIG(.16, .12, .12), 'halo.rz': .12, 'fx.dim': .3 }, 'o'],
        [.3, { 'rider.crouch': 1.1, ...LEAN(.42), 'head.rx': .55, 'armL.rx': .7, 'armL.rz': .5, 'armR.rx': .3, 'armR.rz': -.1, ...BIG(-.25, -.3, -.4), 'halo.rz': -.2, 'ringA.rz': -.3, 'lid.pz': 4, 'board.rx': -.05, 'lift.px': 0, 'lift.py': -4, 'fx.dim': .55, 'fx.trail': -1 }, 's'],
        [.6, { 'rider.crouch': 1.2, ...LEAN(.45), 'head.rx': .62, 'head.ry': .15, 'armL.rx': .8, 'armL.rz': .45, 'armR.rx': .3, 'armR.rz': -.08, ...BIG(-.3, -.35, -.45), 'halo.rz': -.25, 'ringA.rz': -.5, 'lid.pz': 8.5, 'lift.py': -6.5, 'fx.dim': .72, 'fx.trail': -1 }, 's'],
        [1, { 'rider.crouch': 1.2, ...LEAN(.46), 'head.rx': .64, 'head.ry': .15, 'armL.rx': .85, 'armL.rz': .45, 'armR.rx': .3, 'armR.rz': -.08, ...BIG(-.32, -.38, -.48), 'halo.rz': -.27, 'ringA.rz': -.55, 'lid.pz': 8.5, 'lift.py': -7.5, 'fx.dim': .8, 'fx.trail': -1 }, 's']]),
      ev: [[.05, 'ko'], [.1, 'defeat']], note: 'Struck, it flings the eclipse wide; then it sinks to its knees on the sinking, dimming card, the head bowed, the eclipse lowered, the wheel of moons sagging and the vortex arms slowing and stopping, and the great lid slides slowly shut over the iris. It stays on the card.' },
    meet_talk: S => ({ name: 'Speaks, watching', len: 4, loop: true, q: 'bar',
      tr: mg(ex(4, .8), blink(4, [2.4]), { 'lift.py': osc(.6, 1, 0), 'rider.crouch': .05, 'head.rx': osc(.05, 4, .1, 2), 'head.ry': { k: [[0, .12]], o: [[.08, 1, 0]] }, 'head.rz': osc(.04, 2, .3), 'armR.rx': { k: [[0, -.7]], o: [[.14, 2, .1]] }, 'armR.rz': { k: [[0, -.35]], o: [[.08, 2, .4]] },
        'armL.rx': -.12, 'armL.ry': osc(.04, 1, 0), 'halo.s': .06, 'fx.glow': GLOW(4, .3) }),
      note: 'It speaks without moving its body: one open hand with the eye in the palm turns slowly as the words come, the head nods once on each beat and holds on you, the lid slides over the iris once.' }),
    hit_heavy: { name: 'Hit, heavy (the lid slams)', len: 1.5, q: 'now', add: true,
      tr: seq([[0, {}], [.1, { ...LEAN(-.2), 'head.rx': -.4, 'head.ry': .45, 'armL.rx': -.8, 'armL.ry': -.7, 'armL.rz': -.1, 'armR.rz': -.8, 'lid.pz': 9, 'halo.s': -.14, 'halo.rz': .18, 'ringA.rz': -.5, 'ringA.s': -.15, 'auraB.s': -.2, 'lift.px': -2.2, 'board.rx': .3, 'board.ry': .25, 'cape.rx': -.5, 'fx.dim': .45 }, 'o'],
        [.35, { ...LEAN(.1), 'rider.crouch': .55, 'head.rx': .1, 'head.ry': -.2, 'armL.rx': -.4, 'armL.ry': -.3, 'armR.rz': -.3, 'lid.pz': 7, 'halo.s': .05, 'halo.rz': -.06, 'ringA.rz': -.2, 'lift.px': -.5, 'board.rx': -.12, 'board.ry': -.08, 'fx.dim': .2 }, 's'],
        [.65, { 'rider.crouch': .2, 'lid.pz': 2, 'halo.rz': .02, 'ringA.rz': -.05 }, 's'], [1, {}, 'e']]),
      ev: [[.05, 'hit', 'heavy']], note: 'Struck, it jerks the eclipse up in front of its face, the great lid slams shut and the wheel of moons shudders and flinches back, then it sinks a little onto the card and the lid slides open again, already looking at where the blow came from.' },
    // ---- shared moves it does its own way
    cruise: S => ({ name: 'Glide, looking', len: 2, loop: true, q: 'beat', mood: true,
      tr: mg(ex(2, .9), blink(2, [.7]), { 'lift.py': osc(.8, 1, 0), 'lift.rx': osc(.015, 1, .25), 'rider.crouch': { k: [[0, .08]], o: [[-.02, 2, 0, 2]] }, ...LEAN(.05), 'head.ry': { k: [[0, .1]], o: [[.5, 1, .25]] }, 'head.rx': osc(-.03, 2, .1, 2),
        'armL.rx': -.1, 'armL.rz': osc(.03, 1, 0), 'armR.rz': { k: [[0, -.18]], o: [[.04, 1, .5]] }, 'cape.rx': osc(.1, 1, .2), 'fx.trail': .6 }),
      note: 'It glides over the card upright and unhurried, the head sweeping slowly from the road ahead to the sky behind and back, the cape of weather streaming out behind it.' }),
    air: S => ({ name: 'In the air (the wheel opens)', len: 2, loop: true, q: 'now',
      tr: mg(ex(2, .9), { 'rider.crouch': .1, 'rider.py': { k: [[0, 1.6]], o: [[.5, 1, .25]] }, 'board.py': .8, 'armL.rz': { k: [[0, 1.4]], o: [[.1, 1, 0]] }, 'armR.rz': { k: [[0, -1.4]], o: [[.1, 1, .3]] }, 'head.rx': -.18, 'head.ry': osc(.25, 1, .25),
        'halo.s': { k: [[0, .16]], o: [[.03, 1, 0]] }, 'ringA.s': .12, 'auraB.s': .12, 'cape.rx': -.4, 'lift.py': osc(.5, 1, 0), 'demo.py': { k: [[0, 19]], o: [[2.5, 1, .05]] } }),
      note: 'In the air both arms open wide with the eclipse held out, the head tipped up, and the wheel of moons and the lids behind it spread to their fullest, breathing slowly.' }),
    land_heavy: S => ({ name: 'Land, heavy (the sky settles)', len: 1.5, unit: 'beat', q: 'now',
      tr: seq([[0, { 'demo.py': 8 }], [.12, { 'rider.crouch': .8, ...LEAN(.2), 'head.rx': .2, 'armL.rz': .8, 'armL.rx': -.4, 'armR.rz': -.7, 'lid.pz': 9, ...BIG(-.12, -.1, -.14), 'lift.py': -2.2, 'demo.py': 0, 'fx.glow': 1 }, 'i'],
        [.45, { 'rider.crouch': .5, ...LEAN(.1), 'head.rx': .08, 'armL.rz': .3, 'armR.rz': -.25, 'lid.pz': 5, ...BIG(.04, .04, .03), 'lift.py': -1, 'fx.glow': .4 }, 's'], [.8, { 'rider.crouch': .1, 'lid.pz': 0, 'halo.s': 0, 'ringA.s': 0, 'auraB.s': 0, 'lift.py': .2 }, 'x'], [1, {}, 's']]),
      ev: [[.12, 'land', 'heavy']], note: 'A long deep drop: it settles onto the card like weather coming down, the great lid sliding shut as it lands, the wheel of moons dipping and floating back up after it.' }),
    kickflip: S => ({ name: 'Kickflip (the card turns under its gaze)', len: 1.5, unit: 'sim', q: 'now', wrap: true,
      tr: mg(seq([[0, { 'rider.crouch': .4, ...LEAN(.08) }], [.1, { 'rider.py': 1.8, 'rider.crouch': -.05, 'armL.rz': 1.0, 'armR.rz': -1.0, 'demo.py': 5 }, 'o'],
        [.42, { 'rider.py': 4.5, 'rider.crouch': .12, 'board.py': 2.2, 'head.rx': .38, 'armL.rz': 1.5, 'armR.rz': -1.5, ...BIG(.2, .15, .15), 'demo.py': 15, 'fx.glow': .9 }, 'o'],
        [.72, { 'rider.py': 2.6, 'rider.crouch': .3, 'board.py': 1.2, 'head.rx': .25, 'armL.rz': .9, 'armR.rz': -.9, 'halo.s': .08, 'demo.py': 11 }, 's'], [.88, { 'rider.crouch': .45, ...LEAN(.1), 'demo.py': 2 }, 'i'], [1, {}, 'e']]),
        { 'board.rx': [[0, 0], [.1, 0], [.78, -TAU, 's'], [1, -TAU]], 'lid.pz': [[0, 0], [.3, 0], [.42, 9, 's'], [.62, 9], [.74, 0, 's'], [1, 0]], 'halo.rz': fnk(t => .3 * bump(t, .1, .86) * Math.sin((t - .1) / .76 * TAU)),
          'ringA.rz': turn(.1, .8, PI) }),
      ev: [[.1, 'pop'], [.12, 'trick', 'Kickflip'], [.86, 'land']], note: 'The card turns once along its length like a page of night sky while the giant hangs over it looking down at it, the lid sliding shut as the card is upside down and open as it comes round.' }),
    method: S => ({ name: 'Method (the eclipse held to the sun)', len: 2, unit: 'sim', q: 'now', hold: [.28, .72],
      tr: mg(seq([[0, { 'rider.crouch': .3 }], [.12, { 'rider.py': 1.8, 'armL.rz': 1.2, 'armR.rz': -1.2, 'demo.py': 5 }, 'o'],
        [.28, { 'rider.py': 3.2, 'rider.crouch': .3, ...LEAN(-.1), 'head.rx': -.42, 'armL.rz': 2.6, 'armL.rx': -.2, 'armR.rz': -2.4, 'board.rx': .55, 'board.rz': .15, 'board.py': 2.2, ...BIG(.36, .3, .3), 'demo.py': 14, 'fx.glow': 1.4 }, 'o'],
        [.72, { 'rider.py': 3, 'rider.crouch': .35, ...LEAN(-.11), 'head.rx': -.45, 'armL.rz': 2.7, 'armL.rx': -.2, 'armR.rz': -2.5, 'board.rx': .58, 'board.rz': .18, 'board.py': 2.2, ...BIG(.38, .3, .3), 'demo.py': 15, 'fx.glow': 1.5 }, 's'],
        [.88, { 'rider.crouch': .45, 'halo.s': .02, 'demo.py': 2 }, 'i'], [1, {}, 'e']]),
        { 'halo.rz': { k: [[0, 0]], o: [[.1, 2, 0]], env: [[0, 0], [.3, 1], [.72, 1], [.88, 0]] }, 'ringA.rz': { k: [[0, 0]], o: [[.5, 2, 0]], env: [[0, 0], [.3, 1], [.72, 1], [.88, 0]] } }),
      ev: [[.12, 'pop'], [.28, 'trick', 'Method'], [.88, 'land']], note: 'Arched back with the eclipse held high over its head like a black sun, the other hand thrown wide, the card tilted up behind it, the wheel of moons and the vortex arms spread to their full width and turning.' }),
    boardslide: S => ({ name: 'Boardslide (square across the rail)', len: 2, loop: true, q: 'now',
      tr: mg(ex(2, .7), { 'board.ry': PI / 2, 'upper.ry': -.3, 'head.ry': { k: [[0, .55]], o: [[.2, 1, 0]] }, 'head.rx': .08, 'rider.crouch': .1, 'armL.rz': { k: [[0, 1.0]], o: [[.05, 1, 0]] }, 'armR.rz': { k: [[0, -1.0]], o: [[.05, 1, .5]] }, 'halo.s': .06, 'lift.rz': osc(.012, 2, 0), 'fx.trail': .6, 'fx.glow': { k: [[0, .4]], o: [[.3, 2, 0, 2]] } }),
      bal: { 'upper.rx': .15, 'lift.rx': .08, 'armL.rz': .5, 'armR.rz': -.5 }, note: 'The card turned across the rail and the giant standing square on it, both arms out for balance with the eclipse held wide, the head turned to look steadily down the rail.' }),
    stun: S => ({ name: 'Stunned (every eye looking at once)', len: 4, loop: true, q: 'now',
      tr: mg(ex(4, 1.2), { 'board.rx': osc(.3, 4, 0), 'board.rz': osc(.16, 3, .2), 'board.ry': osc(.14, 2, .5), 'lift.py': { k: [[0, -1.2]], o: [[.8, 4, 0, 1]] }, 'rider.crouch': { k: [[0, .3]], o: [[.05, 4, 0]] }, 'upper.rz': osc(.06, 3, .3), 'upper.rx': osc(-.05, 4, .1),
        'head.ry': osc(.5, 4, 0), 'head.rx': osc(.1, 3, .2), 'armL.rz': { k: [[0, .8]], o: [[.3, 4, 0]] }, 'armR.rz': { k: [[0, -.8]], o: [[.3, 4, .5]] }, 'halo.s': { k: [[0, .12]], o: [[.05, 4, 0]] }, 'halo.rz': osc(.12, 4, 0), 'ringA.rz': osc(.9, 4, .2), 'lid.pz': osc(1.5, 4, 0, 1), 'fx.dim': .25, 'fx.trail': -.4 }),
      note: 'The card stalls and wobbles under it and the god sways with it, but the head snaps from side to side, the vortex arms whirl and the lid flutters: the whole sky looks everywhere at once. It never falls.' }),
    spin_360: (S, base) => { const tr = Object.assign({}, base.tr), dr = tr['demo.ry'];
      tr['head.ry'] = fnk(t => t >= .995 ? 0 : -(M.at(dr, t, 1) + (base.tr['upper.ry'] ? M.at(base.tr['upper.ry'], t, 1) : 0)), 120); tr['ringA.rz'] = turn(.1, .86, PI);
      return Object.assign({}, base, { tr, name: '360 Spin (the head stays on you)', note: 'The card and the body turn a full circle while the head turns against it all the way round, so the great eye never leaves you, and the vortex arms whirl twice.' }); },
    hurt_idle: S => ({ name: 'Idle, low on life (heavy-lidded)', len: 4, loop: true, q: 'bar',
      tr: mg(ex(4, .6), { 'lift.py': osc(.5, 1, 0), 'rider.crouch': { k: [[0, .35]], o: [[-.04, 2, 0, 2]] }, ...LEAN(.1), 'head.rx': { k: [[0, .3]], o: [[.03, 2, .1]] }, 'head.ry': osc(.1, 1, 0), 'lid.pz': { k: [[0, 5]], o: [[1.2, 1, 0]] }, 'armL.rx': .15, 'armL.rz': .12, 'armR.rz': -.05,
        'halo.s': -.1, 'ringA.s': -.1, 'auraB.s': -.12, 'fx.dim': .3 }),
      note: 'Bowed and heavy: the head hangs forward, the great lid sinks half shut over the iris and lifts again with every breath, the wheel of moons dimmed and smaller.' }),
    look_back: { name: 'Look back (head right round)', len: 2, q: 'beat', add: true,
      tr: seq([[0, {}], [.25, { 'head.ry': -2.9, 'upper.ry': -.12, 'halo.s': .1, 'ringA.s': .1 }, 'o'], [.7, { 'head.ry': -2.85, 'upper.ry': -.1, 'halo.s': .08 }, 's'], [1, {}, 's']]),
      note: 'The body never moves: the great head swings slowly round all the way to show the Seal on the back of its skull, and back to you.' },
    hit_light: { name: 'Hit, light (a blink)', len: .75, q: 'now', add: true,
      tr: seq([[0, {}], [.2, { ...LEAN(-.06), 'head.rx': -.12, 'head.ry': .2, 'lid.pz': 8, 'halo.s': -.05, 'lift.px': -.8, 'fx.dim': .15 }, 'o'], [.55, { 'lid.pz': 4, 'halo.s': .02, 'lift.px': -.2 }, 's'], [1, {}, 's']]),
      ev: [[.1, 'hit', 'light']], note: 'A sharp blink: the lid slides shut over the iris and open again, the head tipping back a little, the wheel of moons flinching.' },
    mouth_exit: S => ({ name: 'Rises out of the Waking Sky', len: 10, q: 'bar', unit: 'mouth', mouthOpen: 3,
      tr: seq([[0, { 'rider.crouch': 1, ...LEAN(.4), 'head.rx': .6, ...HIDE(.5), 'lid.pz': 9.5, ...BIG(-.4, -.35, -.4), 'fx.glow': .6, 'lift.py': -1 }], [.3, { 'rider.crouch': 1, ...LEAN(.4), 'head.rx': .55, ...HIDE(.5), 'lid.pz': 8, ...BIG(-.4, -.35, -.4), 'fx.glow': 1, 'lift.py': -.8 }, 's'],
        [.45, { 'rider.crouch': .6, ...LEAN(.22), 'head.rx': .22, ...HIDE(.25), 'lid.pz': 3, ...BIG(-.2, -.15, -.2), 'fx.glow': 1.3, 'lift.py': -.3 }, 's'],
        [.62, { 'rider.crouch': .15, ...LEAN(-.03), 'head.rx': -.1, 'lid.pz': 0, ...BIG(.15, .12, .12), 'fx.trail': 2, 'fx.glow': 1.6, 'lift.py': .4 }, 'o'], [.8, { 'rider.crouch': .05, 'halo.s': .04, 'ringA.s': .03, 'auraB.s': .03, 'fx.trail': 1, 'fx.glow': .5, 'lift.py': .2 }, 's'], [1, {}, 's']]),
      ev: [[0, 'mouth_rise'], [.3, 'mouth_open'], [.62, 'mouth_out']], note: 'Folded small inside the vortex with every lid shut and the eclipse held to its face, it is drawn out as the card clears the lips; the great lid slides open, it unfolds and the wheel of moons opens behind its head.' })
  }
});
// every move of its own keeps the eclipse in the hand
for (const id in M.CAST.lookingsky.clips) { const o = M.CAST.lookingsky.clips[id];
  if (typeof o === 'function') M.CAST.lookingsky.clips[id] = (S, base, C) => couple(o(S, base, C)); else couple(o); }
})(typeof window !== 'undefined' ? window : globalThis);
