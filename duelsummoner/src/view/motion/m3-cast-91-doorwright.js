// ---------- Motion cast: The Doorwright, the Mouth That Opens Worlds (Court god 1 of 5, the god of every mouth and door). DESIGN ONLY.
// Parts (every skin, same names): card trail legs torso head armL armR held arm tail halo pend. Pend (the knocker ring) hangs on the head and turns with it.
//   legs = the jambs of a gate; torso = the portal of four nested arches with teeth (the mouth) and the two gatehouses; head = one tall door with a keyhole eye;
//   tail = the spine of keys down the back; halo = the FAN of eight doors behind it (halo.rz swings the fan, halo.ry sways it, halo.s opens it wider);
//   armL (+x, the front arm) holds up the small door it is about to open; armR (-x) leans on the master key (held, the Fifth Seal bow on top: it is its own part, so
//   every armR move is copied onto it here and it stays in the hand); arm = the lower pair that hang with iron knocker rings (arm.rx lifts both, arm.ry sets them counter-swinging).
// Skin parts, one skin each (parts a skin lacks are skipped): lid (base: the escutcheon over the keyhole, rz < 0 swings it off the eye), lamp (Lychgate corpse-lantern),
//   flake (Winter Door, six snowflakes round the knees), lock (Bricked Up padlock), faceleaf (Left Ajar and Every Door: the face leaf on its hinge), gear and skey (Lockwork),
//   mphase (Moon Gate: the black moon over the pale), rose (Rose Window), jaw (Ossuary: jaw rx > 0 drops it open), gyro and gyro2 (Wrong Angle: two tumbling frames),
//   ringA (Every Door: the eight orbiting doors), slab (Every Door: the Seal on the ground), rays (Every Door: the sunburst behind the fan).
// How it moves: architecture that has decided to open. It never rushes: every move is one huge slow arc with a long hold, doors swing and creak on the beat, the keyring neck
// jangles a beat late, and the fan of doors opens and closes like breath. It barely crouches (it is colossal and the card is the one thing under it): it bows from the
// waist, lifts the small door, hangs the key, and lets the hinges, the fan and the hounds do the talking. Court tempo 62 / 68 / 54: it owns the slowest beat in the game.
(function (G) {
'use strict';
const M = G.DSMotion, { poses, merge, osc, TAU, PI } = M;
const seq = list => { const tr = poses(list, { keep: true }), last = list[list.length - 1][1]; for (const c in tr) if (!(c in last)) tr[c][tr[c].length - 1][1] = 0; return tr; };
const fnk = (f, n) => { n = n || 120; const k = []; for (let i = 0; i <= n; i++) k.push([i / n, f(i / n), 'l']); return k; };
const bump = (t, a, b) => t <= a || t >= b ? 0 : Math.sin(PI * (t - a) / (b - a));
const ramp = (t, a, b) => t <= a ? 0 : t >= b ? 1 : (t - a) / (b - a);
const fr = x => x - Math.floor(x);
// add track sets together (a channel in two sets is summed, so an envelope on one never drops), for the one-shots
const mg = (...sets) => { const o = {}; for (const t of sets) for (const c in t) o[c] = c in o ? ((a, b) => fnk(x => M.at(a, x, 1) + M.at(b, x, 1), 160))(o[c], t[c]) : t[c]; return o; };

// ---- the master key is its own part: copy every armR turn onto it so it stays in the hand (the hand is (-4.6, -17, 7) from the shoulder)
const HAND = [-4.6, -17, 7];
function coupleKey(c) {
  const tr = c.tr; if (!(tr['armR.rx'] || tr['armR.ry'] || tr['armR.rz'])) return c;
  const N = 160, g = (ch, t) => tr[ch] ? M.at(tr[ch], t, 1) : 0, out = { px: [], py: [], pz: [], rx: [], ry: [], rz: [] };
  for (let i = 0; i <= N; i++) { const t = i / N, a = g('armR.rx', t), b = g('armR.ry', t), z = g('armR.rz', t);
    let [x, y, w] = HAND, x1 = x * Math.cos(z) - y * Math.sin(z), y1 = x * Math.sin(z) + y * Math.cos(z); x = x1; y = y1;
    x1 = x * Math.cos(b) + w * Math.sin(b); const w1 = -x * Math.sin(b) + w * Math.cos(b); x = x1; w = w1;
    y1 = y * Math.cos(a) - w * Math.sin(a); const w2 = y * Math.sin(a) + w * Math.cos(a); y = y1; w = w2;
    out.px.push(x - HAND[0]); out.py.push(y - HAND[1]); out.pz.push(w - HAND[2]); out.rx.push(a); out.ry.push(b); out.rz.push(z); }
  for (const ax of ['px', 'py', 'pz', 'rx', 'ry', 'rz']) { const ch = 'held.' + ax;
    tr[ch] = fnk(t => out[ax][Math.round(t * N)] + (tr[ch] ? M.at(tr[ch], t, 1) : 0), N); }
  return c;
}

// ---- every extra the ten skins can carry, alive on the beat. L beats; k how much; env fades it in and out for a one-shot (so it starts and ends at rest)
const ex = (L, k, env) => { k = k == null ? 1 : k; const c = Math.max(1, Math.round(L / 4)), T = o => env ? { o, env } : { o };
  const t = {
    'halo.rz': T([[.03 * k, c, 0]]), 'halo.ry': T([[.05 * k, c, .25]]), 'halo.s': T([[.012 * k, c, .1]]),
    'pend.rz': T([[.12 * k, c, .4]]), 'tail.ry': T([[.14 * k, c, 0]]), 'tail.rx': T([[.08 * k, 2 * c, .2]]),
    'arm.rx': T([[.05 * k, c, .5]]), 'arm.ry': T([[.07 * k, c, 0]]),
    'lid.rz': T([[.5 * k, c, .5, 2]]), 'jaw.rx': T([[-.38 * k, c, .6, 2]]),
    'lamp.rz': T([[.16 * k, c, 0]]), 'lamp.rx': T([[.1 * k, 2 * c, .3]]),
    'flake.ry': T([[.35 * k, c, 0]]), 'flake.rz': T([[.04 * k, c, .5]]),
    'lock.rz': T([[.12 * k, c, .2]]), 'lock.rx': T([[.05 * k, 2 * c, 0]]),
    'faceleaf.ry': T([[.24 * k, c, 0]]), 'gear.rx': T([[.4 * k, 2 * c, 0]]),
    'mphase.rz': T([[.5 * k, c, 0]]), 'rose.rz': T([[.35 * k, c, .25]]),
    'gyro.ry': T([[.6 * k, c, 0]]), 'gyro2.rx': T([[.8 * k, 2 * c, .25]]),
    'ringA.rz': T([[.07 * k, c, 0]]), 'ringA.s': T([[.02 * k, c, .5]]),
    'slab.ry': T([[.08 * k, c, 0]]), 'slab.s': T([[.015 * k, c, .25]]),
    'rays.rz': T([[.12 * k, c, 0]]), 'rays.s': T([[.025 * k, c, .25]]) };
  if (env) t['skey.rz'] = { o: [[.3 * k, c, 0]], env };
  else { const n = Math.max(4, Math.round(L)), d = PI / 4, kk = [[0, 0]]; for (let j = 0; j < 3; j++) { kk.push([(j * n / 4 + .12) / n, -j * d, 's'], [(j * n / 4 + .4) / n, -(j + 1) * d, 'b']); } kk.push([.76, -3 * d, 's'], [.98, 0, 'x'], [1, 0, 's']); t['skey.rz'] = kk; }
  return t; };
// a knocker's knock: the ring is lifted slowly and dropped on the beat, then rings out. n knocks over the clip
const knock = (n, a) => fnk(t => { const f = fr(t * n); return a * (f < .55 ? .12 * Math.exp(-f * 6) * Math.sin(f * 40) : ((f - .55) / .45) * ((f - .55) / .45)); }, 160);
// the creak of a hinge: a slow swing with a hitch at each beat
const creak = (n, a, ph) => fnk(t => a * (Math.sin(t * n * TAU + (ph || 0)) + .18 * Math.sin(t * n * TAU * 3 + 1)), 160);
const GLOW = (L, a) => ({ k: [[0, .3]], o: [[-(a == null ? .18 : a), Math.max(1, Math.round(L / 4)), 0, 2]] });
// the eye stares: the lid swings off the keyhole, the glow swells
const EYE = { 'lid.rz': -1.3 };

const FAN = (s, rz, ry) => ({ 'halo.s': s, 'halo.rz': rz || 0, 'halo.ry': ry || 0 });

M.cast('doorwright', {
  name: 'The Doorwright', about: 'Architecture that has decided to open. Colossal and never rushed: one huge slow arc, a long hold, a creak on the beat. The doors, the fan and the keyring do the talking.',
  style: { w: .8, snap: .15, float: .3, flair: .7, bounce: .05, lean: .2, tuck: .15, arms: 'prop', spin: 1, stance: 1, el: 'Dark', glow: 0xffd88a, accent: 0xb58a3c, noSpin: ['halo', 'held'] },
  clips: {
    idle: S => ({ len: 4, loop: true, q: 'bar', mood: true, name: 'Standing in its own doorway',
      tr: merge(ex(4, 1), {
        'lift.py': osc(.6, 1, 0), 'lift.rx': osc(.01, 1, .25), 'rider.crouch': { k: [[0, .05]], o: [[-.02, 4, 0, 2]] }, 'torso.sy': osc(.014, 1, 0), 'torso.sx': osc(.01, 1, .3),
        'upper.ry': osc(.04, 1, 0), 'upper.rx': { k: [[0, .02]], o: [[-.012, 4, .1, 2]] }, 'head.ry': osc(.14, 1, 0), 'head.rz': osc(.03, 1, .5), 'head.rx': { k: [[0, .02]], o: [[-.03, 4, .12, 2]] },
        'armL.rz': { k: [[0, .1]], o: [[.03, 1, 0]] }, 'armL.rx': { k: [[0, -.12]], o: [[.05, 1, .25]] }, 'armR.rz': { k: [[0, -.06]], o: [[.025, 1, .3]] }, 'armR.rx': { k: [[0, .06]], o: [[.03, 1, .6]] },
        'pend.rx': knock(1, .35), 'tail.rz': osc(.06, 2, .2), 'fx.glow': GLOW(4) }),
      note: 'It stands in its own doorway, huge and still. The chest-portal swells and settles once a bar, the fan of doors drifts open and closed behind it, the knocker ring is lifted and dropped once, and the keys down its back chime a beat late.' }),
    fidget_a: S => { const L = 8, b = n => n / L;
      return { name: 'Opens the small door and looks in', len: L, q: 'bar',
        tr: mg(seq([[0, {}], [b(2), { 'armL.rx': -1.45, 'armL.rz': .22, 'upper.ry': .14, 'head.ry': .5, 'head.rx': .22, 'halo.ry': .1, 'fx.glow': .5 }, 'x'],
          [b(3), { 'armL.rx': -1.55, 'armL.rz': .26, 'armL.ry': -.25, 'head.ry': .55, 'head.rx': .3, 'lid.rz': -1.3, 'halo.s': .06, 'fx.glow': 1.2 }, 's'],
          [b(5), { 'armL.rx': -1.55, 'armL.rz': .26, 'armL.ry': -.25, 'head.ry': .55, 'head.rx': .32, 'lid.rz': -1.3, 'halo.s': .08, 'fx.glow': 1.5 }, 's'],
          [b(5.8), { 'armL.rx': -1.4, 'armL.ry': 0, 'head.ry': -.3, 'head.rx': -.05, 'lid.rz': -.3, 'halo.s': .02, 'fx.glow': .8 }, 'x'],
          [b(7.2), { 'armL.rx': -.2, 'armL.rz': .1, 'head.ry': 0, 'head.rx': 0, 'upper.ry': 0, 'lid.rz': 0, 'halo.s': 0, 'fx.glow': 0 }, 'x'], [1, {}, 's']]),
          { 'halo.rz': fnk(t => .05 * Math.sin(t * TAU) + .06 * bump(t, b(3), b(5.8)) * Math.sin((t - b(3)) * L * PI)), 'tail.ry': creak(2, .12), 'tail.rx': fnk(t => .22 * bump(t, b(2.5), b(6.5))),
            'pend.rz': fnk(t => .22 * bump(t, b(3), b(5)) * Math.sin((t - b(3)) * L * TAU / 2)), 'armL.ry': { o: [[.03, 8, 0]], env: [[0, 0], [.35, 1], [.65, 1], [.75, 0], [1, 0]] },
            'faceleaf.ry': creak(2, .22), 'gear.rx': creak(2, .35), 'mphase.rz': fnk(t => 3.1 * bump(t, b(2), b(6))), 'lamp.rz': creak(2, .2), 'lock.rz': creak(2, .15) },
          ex(L, .6, [[0, 0], [.2, 1], [.8, 1], [1, 0]])),
        ev: [[b(3), 'glyph'], [b(4.5), 'element']], note: 'It lifts the small door in its hand to its face and opens it: a world pours out of the gap and lights the keyhole eye, which swings its lid wide to look. It watches for a long breath, closes the door and lowers it.' }; },
    fidget_b: S => { const L = 8, b = n => n / L, kn = (n, d) => [b(n - .2), { 'arm.rx': -.7, 'pend.rx': -.3 }, 's'], dn = n => [b(n), { 'arm.rx': -.2, 'pend.rx': .05 }, 'i'];
      return { name: 'Knocks on itself and listens', len: L, q: 'bar',
        tr: mg(seq([[0, {}], [b(1.3), { 'arm.rx': -.75, 'arm.ry': .15, 'head.rz': -.14, 'head.ry': -.2, 'upper.ry': -.05 }, 'x'], [b(2), { 'arm.rx': -.2, 'arm.ry': .12, 'head.rz': -.14, 'head.ry': -.2, 'torso.sy': .006 }, 'i'],
          [b(2.3), { 'arm.rx': -.75, 'arm.ry': .1 }, 's'], [b(3), { 'arm.rx': -.2, 'torso.sy': .008 }, 'i'], [b(3.3), { 'arm.rx': -.75, 'arm.ry': .1 }, 's'], [b(4), { 'arm.rx': -.2, 'torso.sy': .01, 'head.rz': -.16 }, 'i'],
          [b(4.4), { 'arm.rx': -.1, 'arm.ry': 0, 'head.rz': -.2, 'head.ry': -.28, 'head.rx': .05, 'lid.rz': -.9, 'fx.glow': .5 }, 's'], [b(5.7), { 'head.rz': -.2, 'head.ry': -.28, 'lid.rz': -.9, 'torso.sy': .0 }, 's'],
          [b(6), { 'torso.sy': .03, 'torso.sx': .02, 'head.rz': -.05, 'head.ry': -.1, 'lid.rz': -1.1, 'jaw.rx': .3, 'fx.glow': 1.2 }, 'o'], [b(6.4), { 'torso.sy': -.005, 'jaw.rx': .1 }, 's'],
          [b(6.9), { 'torso.sy': .035, 'torso.sx': .02, 'jaw.rx': .4, 'head.rz': 0, 'head.rx': -.08, 'fx.glow': 1.4 }, 'o'], [b(7.5), { 'torso.sy': 0, 'torso.sx': 0, 'jaw.rx': 0, 'head.rx': 0, 'head.ry': 0, 'lid.rz': 0, 'fx.glow': 0 }, 'x'], [1, {}, 's']]),
          { 'pend.rx': fnk(t => -.5 * (bump(t, b(1.8), b(2.0)) + bump(t, b(2.8), b(3.0)) + bump(t, b(3.8), b(4.0))) + .1 * Math.exp(-(t - b(4)) * 40) * (t > b(4) && t < b(5) ? 1 : 0)),
            'tail.ry': fnk(t => .1 * Math.sin(t * TAU * 4) * bump(t, b(2), b(5)) + .25 * Math.sin((t - b(6)) * L * PI) * bump(t, b(6), b(8))), 'tail.rx': fnk(t => .1 * (bump(t, b(2), b(2.4)) + bump(t, b(3), b(3.4)) + bump(t, b(4), b(4.4)))),
            'halo.rz': fnk(t => .07 * bump(t, b(5.8), b(7.5)) * Math.sin((t - b(5.8)) * L * TAU)), 'halo.s': fnk(t => .08 * bump(t, b(5.9), b(7.4))) },
          ex(L, .5, [[0, 0], [.2, 1], [.8, 1], [1, 0]])),
        ev: [[b(2), 'trick', 'knock'], [b(3), 'trick', 'knock'], [b(4), 'trick', 'knock'], [b(6), 'element'], [b(6.9), 'element']], note: 'It lifts its lower pair of knocker rings and knocks three times on its own chest, tilting its tall head to listen. Silence. Then something inside knocks back, twice, and the portal of its chest swells to the knock and the jaw of teeth drops a little.' }; },
    taunt: { name: 'Hold the key up: open', len: 2, q: 'beat',
      tr: mg(seq([[0, {}], [.3, { 'armR.rx': -1.1, 'armR.rz': -1.5, 'upper.rx': -.08, 'upper.ry': -.1, 'head.rx': -.25, 'head.rz': .06, 'lid.rz': -1.3, 'halo.s': .12, 'fx.glow': 1.3 }, 'x'],
        [.78, { 'armR.rx': -1.15, 'armR.rz': -1.55, 'upper.rx': -.08, 'head.rx': -.28, 'lid.rz': -1.3, 'halo.s': .14, 'fx.glow': 1.2 }, 's'], [1, {}, 'x']]),
        { 'held.ry': fnk(t => .6 * bump(t, .3, .9)), 'halo.rz': fnk(t => .06 * bump(t, .3, 1) * Math.sin(t * TAU * 2)), 'tail.ry': creak(2, .18), 'jaw.rx': fnk(t => .3 * bump(t, .35, .85)), 'faceleaf.ry': creak(2, .3) }),
      ev: [[.3, 'taunt']], note: 'It lifts the master key high on its back arm, the fifth-spoke bow blazing, tilts its door of a face back and swings the lid off the keyhole: the eye stares down at you and the fan opens behind it, as if asking you to try the lock.' },
    signature: S => ({ name: 'Every Door Open (signature)', len: 3, unit: 'sim', q: 'now', grp: 'Specials', wrap: true,
      tr: mg(seq([[0, { 'upper.rx': .12, 'head.rx': .2, 'armL.rx': -.3, 'armR.rx': .2, 'halo.s': -.05 }],
        [.14, { 'upper.rx': .3, 'head.rx': .3, 'rider.crouch': .55, 'armL.rz': .3, 'armR.rz': -.3, 'armL.rx': -.5, 'halo.s': -.2, 'lift.py': -2.2, 'fx.glow': .8 }, 'i'],
        [.3, { 'upper.rx': -.12, 'head.rx': -.4, 'rider.crouch': -.1, 'rider.py': 2.6, 'board.py': 1.2, 'armL.rz': 2.3, 'armR.rz': -2.3, 'armL.rx': -.3, 'armR.rx': -.3, 'arm.rx': -1.2, 'halo.s': .32, 'lid.rz': -1.4, 'jaw.rx': .65, 'lift.py': 0, 'demo.py': 10, 'fx.glow': 2, 'fx.trail': 2 }, 'o'],
        [.58, { 'upper.rx': -.1, 'head.rx': -.35, 'rider.py': 3.2, 'board.py': 1.6, 'armL.rz': 2.5, 'armR.rz': -2.5, 'arm.rx': -1.4, 'halo.s': .38, 'lid.rz': -1.4, 'jaw.rx': .7, 'demo.py': 12, 'fx.glow': 2, 'fx.trail': 2 }, 's'],
        [.84, { 'upper.rx': .25, 'head.rx': .1, 'rider.py': 1.2, 'board.py': .4, 'armL.rz': .5, 'armR.rz': -.5, 'armL.rx': -1.2, 'armR.rx': -.9, 'arm.rx': -.4, 'halo.s': .05, 'lid.rz': -.5, 'jaw.rx': .2, 'demo.py': 3, 'fx.glow': 1.2 }, 'i'],
        [.9, { 'upper.rx': .3, 'rider.crouch': .8, 'rider.py': 0, 'board.py': 0, 'lift.py': -3.2, 'halo.s': -.15, 'armL.rx': -1.1, 'armR.rx': -.7, 'demo.py': 0, 'fx.glow': 1.6, 'lid.rz': 0, 'jaw.rx': 0 }, 'i'], [1, {}, 'e']]),
        { 'board.rx': [[0, 0], [.3, 0], [.84, -TAU, 's'], [1, -TAU]], 'demo.ry': [[0, 0], [.3, 0], [.86, TAU, 'x'], [1, TAU]],
          'halo.ry': fnk(t => 1.1 * Math.sin(PI * ramp(t, .3, .86) * 2) * bump(t, .28, .9)), 'halo.rz': fnk(t => .5 * bump(t, .3, .84) * Math.sin(t * TAU * 3)), 'tail.rx': fnk(t => .5 * bump(t, .25, .9)), 'tail.ry': fnk(t => .4 * Math.sin(t * TAU * 2) * bump(t, .25, .92)),
          'faceleaf.ry': fnk(t => .8 * bump(t, .3, .85)), 'gear.rx': fnk(t => 3.2 * bump(t, .3, .9)), 'mphase.rz': fnk(t => 3.1 * bump(t, .3, .9)), 'rose.rz': fnk(t => 3.1 * bump(t, .3, .9)),
          'flake.ry': [[0, 0], [.3, 0], [.86, TAU, 's'], [1, TAU]], 'gyro.ry': [[0, 0], [.3, 0], [.86, TAU, 's'], [1, TAU]], 'gyro2.rx': fnk(t => 3.2 * bump(t, .3, .9)), 'ringA.ry': [[0, 0], [.3, 0], [.86, TAU, 's'], [1, TAU]],
          'lock.rz': fnk(t => .5 * bump(t, .3, .9) * Math.sin(t * TAU * 5)), 'lamp.rz': fnk(t => .5 * bump(t, .3, .9) * Math.sin(t * TAU * 2)), 'ringA.s': fnk(t => .22 * bump(t, .3, .88)), 'rays.s': fnk(t => .3 * bump(t, .3, .88)), 'slab.s': fnk(t => .2 * bump(t, .3, .9)),
          'skey.rz': fnk(t => -3.1 * bump(t, .3, .9)), 'pend.rx': fnk(t => .3 * Math.sin(t * TAU * 3) * bump(t, .3, .9)) }),
      ev: [[.14, 'pop'], [.3, 'trick', 'Every Door Open'], [.33, 'glyph'], [.58, 'element'], [.9, 'land', 'special'], [.91, 'element']],
      note: 'A slow, enormous rise: it spreads all four arms like a gate flung open, the eight doors of the fan swinging wide, the eye staring and the jaw dropping, while the card makes one whole slow roll under it like a trapdoor and it turns once like a door round its hinge. It lands closing every door at once, and the ground rings.' }),
    story_entrance: S => { const L = 24, b = n => n / L, call = (n, p, e) => [b(n), p, e || 'b'];
      const BOW = { 'upper.rx': .3, 'head.rx': .5, 'armL.rx': -.5, 'armL.rz': .05, 'armR.rx': .35, 'arm.rx': .25, 'halo.s': -.35, 'halo.rz': .1, 'lift.py': -1.2 };
      return { name: 'Out of the Great Door, to be met', len: L, q: 'bar', mouthOpen: 4,
        tr: mg(seq([[0, Object.assign({ 'fx.dim': .55, 'fx.glow': 1 }, BOW)], [b(3), Object.assign({ 'fx.dim': .3, 'fx.glow': 1.2 }, BOW), 's'],
          [b(4.6), Object.assign({}, BOW, { 'head.rx': .5, 'fx.dim': .1, 'fx.glow': 1.5, 'halo.s': -.3 }), 's'],
          [b(7), { 'upper.rx': .12, 'head.rx': .1, 'armL.rx': -.4, 'armR.rx': .12, 'arm.rx': .1, 'halo.s': -.05, 'halo.rz': 0, 'lift.py': 0, 'fx.dim': 0, 'fx.glow': 1, 'lid.rz': -.6 }, 'x'],
          [b(8.5), { 'upper.rx': -.04, 'head.rx': -.14, 'armL.rx': -.2, 'armR.rx': 0, 'arm.rx': 0, 'halo.s': .12, 'lid.rz': -1.2, 'jaw.rx': .3, 'fx.glow': 1.8 }, 'b'],
          [b(10), { 'upper.rx': 0, 'upper.ry': .22, 'head.rx': 0, 'head.ry': .35, 'halo.s': .04, 'lid.rz': -.4, 'jaw.rx': 0, 'fx.glow': .5 }, 'x'],
          [b(11.5), { 'upper.ry': .26, 'head.ry': .4, 'armL.rx': -.9, 'armL.rz': .2, 'lid.rz': -.4, 'fx.glow': .5 }, 's'],
          [b(12.2), { 'armL.rx': -1.5, 'armL.rz': .28, 'armL.ry': -.25, 'upper.ry': .16, 'head.ry': .55, 'head.rx': .28, 'lid.rz': -1.3, 'halo.s': .08, 'fx.glow': 1.4 }, 'x'],
          [b(14), { 'armL.rx': -1.5, 'armL.rz': .28, 'armL.ry': -.25, 'upper.ry': .12, 'head.ry': .5, 'head.rx': .3, 'lid.rz': -1.3, 'halo.s': .1, 'fx.glow': 1.7 }, 's'],
          [b(15), { 'armL.rx': -.9, 'armL.ry': 0, 'upper.ry': .08, 'head.ry': 0, 'head.rx': -.08, 'armR.rx': -.8, 'armR.rz': -.9, 'lid.rz': -.8, 'halo.s': .06, 'fx.glow': 1.2 }, 'x'],
          [b(16.4), { 'armL.rx': -.9, 'armR.rx': -.95, 'armR.rz': -.95, 'upper.ry': 0, 'head.ry': 0, 'head.rx': -.1, 'lid.rz': -.8, 'fx.glow': 1 }, 's'],
          [b(18), { 'armL.rx': -.3, 'armL.rz': .12, 'armR.rx': -.3, 'armR.rz': -.2, 'upper.rx': .04, 'head.rx': .08, 'lid.rz': -.3, 'halo.s': -.04, 'fx.glow': .4 }, 'x'],
          call(19, { 'armL.rx': -1.65, 'armL.rz': .18, 'armR.rx': -.3, 'upper.rx': .1, 'head.rx': .16, 'head.ry': .3, 'lid.rz': -1.2, 'halo.s': .06, 'fx.glow': 1.5 }),
          [b(19.55), { 'armL.rx': -1.0, 'armL.rz': .15, 'armR.rx': -.3, 'upper.rx': .02, 'head.ry': .1, 'head.rx': -.04, 'fx.glow': .8 }, 's'],
          call(20, { 'arm.rx': -1.4, 'arm.ry': .2, 'armL.rx': -.8, 'head.rx': -.1, 'head.ry': -.25, 'upper.ry': -.1, 'jaw.rx': .25, 'lid.rz': -1.3, 'fx.glow': 1.6 }),
          [b(20.55), { 'arm.rx': -.3, 'arm.ry': 0, 'head.ry': -.1, 'upper.ry': 0, 'jaw.rx': 0, 'fx.glow': .8 }, 's'],
          call(21, { 'armL.rz': 2.2, 'armR.rz': -2.2, 'armL.rx': -.3, 'armR.rx': -.3, 'arm.rx': -1.1, 'head.rx': -.35, 'head.ry': 0, 'upper.rx': -.1, 'halo.s': .38, 'lid.rz': -1.4, 'jaw.rx': .7, 'lift.py': 1.2, 'fx.glow': 2.2 }),
          [b(21.6), { 'armL.rz': 2.2, 'armR.rz': -2.2, 'halo.s': .35, 'lift.py': 1.4, 'fx.glow': 1.8 }, 's'],
          call(22, { 'armR.rx': .08, 'armR.rz': -.04, 'armL.rz': .6, 'armL.rx': -1.0, 'arm.rx': -.4, 'upper.rx': .3, 'head.rx': .35, 'rider.crouch': .5, 'halo.s': -.1, 'jaw.rx': .1, 'lift.py': -3, 'fx.glow': 2 }, 'i'),
          [b(23), { 'armL.rx': -.4, 'armL.rz': .1, 'armR.rx': -.3, 'armR.rz': 0, 'arm.rx': 0, 'upper.rx': .06, 'head.rx': .06, 'rider.crouch': .08, 'halo.s': 0, 'lid.rz': -.2, 'lift.py': -.4, 'fx.glow': .5 }, 'x'], [1, {}, 's']]),
          { 'demo.px': [[0, 0], [b(7.5), 0], [b(10), 4, 's'], [b(22.5), 4], [1, 0, 's']],
            'tail.ry': fnk(t => .15 * Math.sin(t * L * PI / 2) * (.3 + .7 * bump(t, b(8), b(21)))), 'tail.rx': fnk(t => .3 * bump(t, b(8), b(10)) - .15 * bump(t, b(13), b(16))),
            'halo.rz': fnk(t => .08 * bump(t, b(8), b(22)) * Math.sin((t - b(8)) * L * TAU / 8)), 'faceleaf.ry': fnk(t => .5 * bump(t, b(4), b(9)) * Math.sin((t - b(4)) * L * TAU / 5)),
            'pend.rx': knock(L / 4, .3), 'held.ry': fnk(t => .9 * bump(t, b(15), b(18.5))), 'gear.rx': fnk(t => 3.2 * bump(t, b(4), b(21))), 'mphase.rz': fnk(t => 3.1 * bump(t, b(4), b(21))),
            'rose.rz': fnk(t => 3.1 * bump(t, b(4), b(21))), 'flake.ry': [[0, 0], [b(4), 0], [b(21), TAU, 's'], [1, TAU]], 'ringA.s': fnk(t => .2 * bump(t, b(20.8), b(23))), 'rays.s': fnk(t => .3 * bump(t, b(20.8), b(23))), 'slab.s': fnk(t => .35 * bump(t, b(21.9), b(23.6))),
            'ringA.ry': [[0, 0], [b(19.5), 0], [b(21), TAU, 's'], [1, TAU]], 'skey.rz': fnk(t => -3.1 * bump(t, b(4), b(21))) },
          ex(L, .5, [[0, 0], [b(8), 1], [b(22), 1], [1, 0]])),
        ev: [[0, 'mouth_rise'], [b(3), 'mouth_part'], [b(4), 'mouth_open'], [b(6), 'mouth_out'], [b(8), 'land', 'start'], [b(8.5), 'glyph'], [b(9), 'mouth_close'], [b(12.5), 'glyph'],
          [b(19), 'summon', 'The Hound Through Corners'], [b(20), 'summon', 'The Keyhole Eye'], [b(21), 'summon', 'The Hinge Leviathan'], [b(21.02), 'element'], [b(22), 'summon', 'The Threshold Eater'], [b(22.02), 'land', 'heavy']],
        line: 'Every mouth you rode out of was one of my doors, and I held each one for you. Now knock, rider, and see what answers.',
        note: 'Bowed and folded small inside its own mouth, the Great Door groans open and it is drawn out, the fan of eight doors unfolding behind it one creak at a time. It stands to full height, turns to you, opens the small door in its palm and lets a world spill out of it, and lifts the master key. Then it calls four on four beats: a pointing hand for the Hound Through Corners, the knocker rings thrown out for the Keyhole Eye, every door flung wide for the Hinge Leviathan, and the key brought down into the card for the Threshold Eater.' }; },
    select_pose: S => ({ name: 'Picked: the door stands open', len: 8, loop: true, q: 'bar',
      tr: merge(ex(8, 1.1), { 'lift.py': osc(.9, 2, 0), 'rider.crouch': { k: [[0, .03]], o: [[-.02, 8, 0, 2]] }, 'torso.sy': osc(.014, 2, 0), 'upper.ry': { k: [[0, .3]], o: [[.03, 1, 0]] }, 'upper.rx': -.02, 'head.ry': { k: [[0, .5]], o: [[.1, 1, .2]] }, 'head.rx': { k: [[0, -.1]], o: [[.02, 2, 0]] },
        'armL.rx': { k: [[0, -.95]], o: [[.05, 2, .25]] }, 'armL.rz': { k: [[0, .22]], o: [[.03, 2, 0]] }, 'armR.rx': { k: [[0, -.15]], o: [[.03, 1, .3]] }, 'armR.rz': { k: [[0, -.35]], o: [[.03, 1, 0]] },
        'arm.rx': { k: [[0, -.12]], o: [[.06, 2, .5]] }, 'halo.s': { k: [[0, .1]], o: [[.015, 2, .1]] }, 'lid.rz': { k: [[0, -.9]], o: [[.2, 2, .25, 2]] }, 'pend.rx': knock(2, .3), 'tail.rz': osc(.08, 2, .2), 'fx.glow': { k: [[0, .5]], o: [[-.2, 2, 0, 2]] } }),
      note: 'Three-quarter to you, standing to its full height: the small door held up and open in its front hand, the master key planted on its back side, the eye uncovered and the fan of eight doors stood open behind it like a crown.' }),
    summon_in: { name: 'Opens the small door, a hound steps out', len: 2, q: 'beat',
      tr: mg(seq([[0, {}], [.25, { 'armL.rx': -1.15, 'armL.rz': .2, 'upper.rx': .04, 'head.rx': .1, 'head.ry': .2, 'halo.s': -.05, 'fx.glow': .6 }, 'x'],
        [.5, { 'armL.rx': -1.55, 'armL.rz': .3, 'armL.ry': -.3, 'upper.rx': .1, 'head.rx': .18, 'head.ry': .3, 'lid.rz': -1.2, 'halo.s': .12, 'jaw.rx': .2, 'fx.glow': 1.9 }, 'b'],
        [.75, { 'armL.rx': -1.4, 'armL.ry': -.1, 'upper.rx': .05, 'head.ry': .2, 'lid.rz': -.6, 'halo.s': .05, 'jaw.rx': 0, 'fx.glow': .8 }, 's'], [1, {}, 's']]),
        { 'halo.rz': fnk(t => .08 * bump(t, .3, 1) * Math.sin(t * TAU * 2)), 'faceleaf.ry': creak(2, .3), 'pend.rx': fnk(t => -.3 * bump(t, .4, .6)), 'tail.ry': creak(2, .15) }),
      ev: [[.4, 'glyph'], [.5, 'summon']], note: 'The front hand swings the small door forward and opens it: the fan breathes wide, the keyhole eye stares and the summon steps out of the gap on the beat.' },
    victory: S => ({ name: 'Every door, open', len: 8, q: 'bar',
      tr: mg(seq([[0, {}], [.14, { 'upper.rx': .2, 'head.rx': .2, 'armL.rz': .3, 'armR.rz': -.3, 'halo.s': -.15, 'rider.crouch': .35, 'lift.py': -1.4 }, 'i'],
        [.3, { 'upper.rx': -.12, 'head.rx': -.38, 'rider.crouch': -.1, 'armL.rz': 2.3, 'armR.rz': -2.3, 'armL.rx': -.2, 'armR.rx': -.2, 'arm.rx': -1.3, 'halo.s': .36, 'lid.rz': -1.4, 'jaw.rx': .7, 'lift.py': 3.5, 'fx.glow': 2.1 }, 'o'],
        [.6, { 'upper.rx': -.1, 'head.rx': -.3, 'armL.rz': 2.2, 'armR.rz': -2.2, 'arm.rx': -1.2, 'halo.s': .32, 'lid.rz': -1.3, 'jaw.rx': .55, 'lift.py': 4, 'fx.glow': 1.6 }, 's'],
        [.82, { 'upper.rx': 0, 'head.rx': 0, 'armL.rz': .5, 'armR.rz': -.4, 'armL.rx': -1.1, 'arm.rx': -.3, 'halo.s': .08, 'lid.rz': -.5, 'jaw.rx': .1, 'lift.py': 2, 'fx.glow': 1 }, 'x'], [1, {}, 'x']]),
        { 'demo.ry': [[0, 0], [.3, 0], [.78, TAU, 'x'], [1, TAU]], 'halo.ry': fnk(t => .6 * bump(t, .3, .8) * Math.sin((t - .3) / .5 * TAU)), 'halo.rz': fnk(t => .1 * bump(t, .3, .85) * Math.sin(t * TAU * 4)),
          'tail.ry': fnk(t => .35 * Math.sin(t * TAU * 2) * bump(t, .2, .9)), 'tail.rx': fnk(t => .4 * bump(t, .25, .85)), 'faceleaf.ry': creak(3, .5), 'gear.rx': fnk(t => 3.2 * bump(t, .3, .85)),
          'mphase.rz': fnk(t => 3.1 * bump(t, .3, .85)), 'rose.rz': fnk(t => 3.1 * bump(t, .3, .85)), 'flake.ry': [[0, 0], [.3, 0], [.8, TAU, 's'], [1, TAU]], 'ringA.s': fnk(t => .25 * bump(t, .28, .85)), 'rays.s': fnk(t => .3 * bump(t, .28, .85)),
          'skey.rz': fnk(t => -3.1 * bump(t, .3, .85)), 'gyro.ry': [[0, 0], [.3, 0], [.8, TAU, 's'], [1, TAU]], 'lock.rz': fnk(t => .4 * bump(t, .3, .8) * Math.sin(t * TAU * 6)), 'lamp.rz': fnk(t => .4 * bump(t, .3, .85) * Math.sin(t * TAU * 3)) }),
      ev: [[.3, 'victory'], [.34, 'glyph'], [.6, 'element']], note: 'It rises to full height and throws every arm wide, the whole fan of eight doors swinging open behind it, the eye staring and the jaw of teeth falling open. It turns one slow full turn like a door round its hinge, then lets each door close in turn.' }),
    defeat: { name: 'Every door closes', len: 8, q: 'bar',
      tr: seq([[0, {}], [.1, { 'upper.rx': -.18, 'head.rx': -.3, 'board.rx': .12, 'lift.px': -1.5, 'halo.s': .08, 'halo.rz': .12, 'fx.dim': .25 }, 'o'],
        [.34, { 'rider.crouch': .85, 'upper.rx': .46, 'head.rx': .5, 'armL.rx': -.2, 'armL.rz': .05, 'armR.rx': .1, 'armR.rz': -.05, 'arm.rx': .15, 'halo.s': -.3, 'halo.rz': .22, 'lid.rz': 0, 'jaw.rx': 0, 'board.rx': -.04, 'lift.px': 0, 'lift.py': -4.5, 'fx.dim': .6, 'fx.trail': -1, 'fx.glow': 0, 'tail.rx': -.2 }, 'x'],
        [.62, { 'rider.crouch': .95, 'upper.rx': .52, 'head.rx': .6, 'head.ry': .12, 'armL.rx': -.1, 'armR.rx': .08, 'halo.s': -.4, 'halo.rz': .3, 'lift.py': -6.5, 'lift.rz': -.04, 'fx.dim': .75, 'fx.trail': -1, 'tail.rx': -.3 }, 's'],
        [1, { 'rider.crouch': .95, 'upper.rx': .52, 'head.rx': .62, 'head.ry': .12, 'armL.rx': -.1, 'armR.rx': .08, 'halo.s': -.4, 'halo.rz': .3, 'lift.py': -7.5, 'lift.rz': -.04, 'fx.dim': .82, 'fx.trail': -1, 'tail.rx': -.3 }, 's']]),
      ev: [[.05, 'ko'], [.1, 'defeat']], note: 'Struck down, it bows from the waist and sinks onto one knee on the card, the head lowered like a door swung to, the eye covered and the whole fan folding shut behind it, one door after another. It stays on the sinking, dimmed card.' },
    meet_talk: S => ({ name: 'Speaking through the door', len: 4, loop: true, q: 'bar',
      tr: merge(ex(4, .8), { 'lift.py': osc(.5, 1, 0), 'rider.crouch': .04, 'torso.sy': osc(.016, 2, 0), 'upper.ry': { k: [[0, .16]], o: [[.03, 1, .2]] }, 'head.rx': osc(.07, 4, .1), 'head.ry': { k: [[0, .3]], o: [[.08, 1, 0]] },
        'armL.rx': { k: [[0, -.9]], o: [[.1, 2, .1]] }, 'armL.rz': .2, 'armL.ry': osc(.12, 2, .3), 'armR.rx': .1, 'armR.rz': -.12, 'arm.rx': { k: [[0, -.08]], o: [[.04, 2, .4]] }, 'jaw.rx': { k: [[0, 0]], o: [[-.2, 4, .2, 2]] },
        'lid.rz': { k: [[0, -.5]], o: [[.15, 2, .5, 2]] }, 'pend.rx': knock(2, .22), 'fx.glow': { k: [[0, .4]], o: [[-.2, 4, 0, 2]] } }),
      note: 'It speaks slowly: the small door held open in the front hand and tipped to each phrase, the chest-portal swelling and the jaw of teeth parting on the beat, the tall head nodding and the keys down its back chiming after.' }),
    hit_heavy: { name: 'A door slammed on it', len: 1.5, q: 'now', add: true,
      tr: mg(seq([[0, {}], [.12, { 'upper.rx': -.3, 'upper.rz': .06, 'head.rx': -.35, 'head.rz': .1, 'rider.crouch': .22, 'board.rx': .4, 'board.ry': .28, 'lift.px': -1.8, 'lift.py': -1.1, 'arm.rx': .35, 'halo.s': -.07, 'halo.rz': .14, 'tail.rx': .5, 'fx.dim': .4 }, 'o'],
        [.4, { 'upper.rx': .1, 'head.rx': .04, 'rider.crouch': .3, 'board.rx': -.12, 'board.ry': -.05, 'lift.px': -.3, 'lift.py': 0, 'arm.rx': -.15, 'halo.s': .02, 'halo.rz': -.06, 'fx.dim': .2 }, 's'], [.7, { 'board.rx': .03, 'rider.crouch': .1 }, 's'], [1, {}, 'e']]),
        { 'pend.rx': fnk(t => -.6 * Math.exp(-(t - .12) * 7) * Math.sin(Math.max(0, t - .12) * 60) * (t > .12 ? 1 : 0)), 'lock.rz': fnk(t => .5 * Math.exp(-(t - .1) * 6) * Math.sin(t * 70) * (t > .1 ? 1 : 0)), 'tail.ry': fnk(t => .5 * Math.exp(-(t - .1) * 5) * Math.sin(t * 40) * (t > .1 ? 1 : 0)),
          'faceleaf.ry': fnk(t => .6 * Math.exp(-(t - .1) * 5) * Math.sin(t * 36) * (t > .1 ? 1 : 0)), 'lamp.rz': fnk(t => .5 * Math.exp(-(t - .1) * 4) * Math.sin(t * 30) * (t > .1 ? 1 : 0)), 'lid.rz': fnk(t => -.9 * bump(t, .08, .5)), 'jaw.rx': fnk(t => .4 * bump(t, .08, .45)) }),
      ev: [[.05, 'hit', 'heavy']], note: 'The blow slams into it like a door into its frame: the card is knocked aside under it, the whole fan rattles on its hinges, the knocker ring and the padlock and the keys all clatter, and the great body barely gives.' },
    hit_light: { name: 'A knock', len: .75, q: 'now', add: true,
      tr: mg(seq([[0, {}], [.2, { 'upper.rx': -.07, 'head.rx': -.12, 'head.ry': .1, 'board.rx': .1, 'lift.px': -.4, 'halo.rz': .06, 'fx.dim': .25 }, 'o'], [.55, { 'upper.rx': .02, 'board.rx': -.03, 'fx.dim': .08 }, 's'], [1, {}, 'e']]),
        { 'pend.rx': fnk(t => -.4 * Math.exp(-(t - .2) * 8) * Math.sin(Math.max(0, t - .2) * 50) * (t > .2 ? 1 : 0)), 'tail.ry': fnk(t => .25 * Math.exp(-(t - .2) * 6) * Math.sin(t * 40) * (t > .2 ? 1 : 0)) }),
      ev: [[.05, 'hit', 'light']], note: 'A knock on the door: the head tips, the knocker ring swings and the keys chime. It does not give a step.' },
    cruise: S => ({ name: 'Cruise (a gate carried)', len: 2, loop: true, q: 'beat', mood: true,
      tr: merge(ex(2, .8), { 'lift.py': osc(.45, 1, 0), 'lift.rz': osc(.008, 1, .1), 'rider.crouch': .06, 'upper.rx': .05, 'torso.sy': osc(.01, 1, 0), 'head.rx': -.04, 'head.ry': osc(.06, 1, 0), 'armL.rx': { k: [[0, -.3]], o: [[.04, 1, 0]] }, 'armL.rz': .1, 'armR.rx': .1, 'armR.rz': -.1,
        'arm.rx': { k: [[0, .06]], o: [[.05, 1, .5]] }, 'halo.s': .02, 'tail.rx': { k: [[0, .3]], o: [[-.06, 1, 0]] }, 'tail.ry': osc(.1, 1, 0), 'fx.trail': .6 }),
      note: 'It rides like a gate being carried through the air: no pumping, the small door held level, the fan trailing out behind and the keys streaming along its back.' }),
    ollie: S => ({ name: 'Ollie (the door heaves up)', len: 1.5, unit: 'sim', q: 'now',
      tr: seq([[0, { 'upper.rx': .12, 'rider.crouch': .5, 'armL.rx': -.3, 'halo.s': -.05 }], [.12, { 'upper.rx': -.05, 'rider.crouch': -.1, 'rider.py': 1.5, 'board.rz': .35, 'armL.rz': .9, 'armR.rz': -.9, 'arm.rx': -.5, 'halo.s': .14, 'tail.rx': .4, 'demo.py': 4 }, 'o'],
        [.34, { 'rider.py': 3, 'rider.crouch': .3, 'board.py': 1.8, 'board.rz': -.04, 'armL.rz': 1.1, 'armR.rz': -1.1, 'arm.rx': -.7, 'halo.s': .2, 'demo.py': 14 }, 'o'],
        [.62, { 'rider.py': 2.4, 'rider.crouch': .3, 'board.py': 1.4, 'armL.rz': .9, 'armR.rz': -.9, 'halo.s': .14, 'demo.py': 15 }, 's'],
        [.88, { 'rider.crouch': .55, 'upper.rx': .15, 'armL.rz': .4, 'armR.rz': -.4, 'halo.s': 0, 'demo.py': 2 }, 'i'], [1, {}, 'e']]),
      ev: [[.12, 'pop'], [.88, 'land']], note: 'The great gate heaves up off the card in one slow lift, the fan opening wide behind it and the keys swinging out, then comes down heavy.' }),
    air: S => ({ name: 'In the air (the fan spread)', len: 2, loop: true, q: 'now',
      tr: merge(ex(2, .8), { 'rider.crouch': .12, 'rider.py': { k: [[0, 1.2]], o: [[.3, 1, .25]] }, 'board.py': .8, 'armL.rz': { k: [[0, 1.1]], o: [[.06, 1, 0]] }, 'armR.rz': { k: [[0, -1.1]], o: [[.06, 1, .5]] }, 'arm.rx': { k: [[0, -.5]], o: [[.06, 1, .2]] },
        'head.rx': -.12, 'halo.s': { k: [[0, .2]], o: [[.02, 1, 0]] }, 'tail.rx': .4, 'tail.ry': osc(.2, 1, 0), 'board.rz': osc(.03, 1, .1), 'lift.py': osc(.4, 1, 0), 'demo.py': { k: [[0, 14]], o: [[1.2, 1, 0]] } }),
      note: 'Hanging in the air with its arms open like a gate swung wide, the fan of doors spread to its full width and the keys streaming up its back.' }),
    land: S => ({ name: 'Land (a door set in its frame)', len: 1, unit: 'beat', q: 'now',
      tr: seq([[0, { 'demo.py': 3 }], [.14, { 'rider.crouch': .45, 'upper.rx': .14, 'armL.rx': -.6, 'armR.rx': .2, 'arm.rx': .2, 'halo.s': -.08, 'board.rz': -.04, 'lift.py': -1.4, 'demo.py': 0, 'tail.rx': .4, 'fx.glow': .5 }, 'i'],
        [.5, { 'rider.crouch': .12, 'upper.rx': .04, 'halo.s': .02, 'lift.py': .3 }, 'o'], [1, {}, 'e']]),
      ev: [[.14, 'land', 'light']], note: 'It settles onto the card like a door swung into its frame: one deep give, the fan shivering shut and open again.' }),
    land_heavy: S => ({ name: 'Land, heavy (the gate slams)', len: 1.5, unit: 'beat', q: 'now',
      tr: seq([[0, { 'demo.py': 10 }], [.12, { 'rider.crouch': .75, 'upper.rx': .24, 'head.rx': .12, 'armL.rx': -.9, 'armR.rx': .3, 'arm.rx': .3, 'halo.s': -.14, 'halo.rz': .08, 'board.rz': -.07, 'lift.py': -3.2, 'demo.py': 0, 'tail.rx': .7, 'fx.glow': 1.3 }, 'i'],
        [.45, { 'rider.crouch': .6, 'upper.rx': .2, 'halo.s': .02, 'halo.rz': -.04, 'tail.rx': -.1, 'lift.py': -2.4, 'fx.glow': .4 }, 's'], [.82, { 'rider.crouch': .12, 'upper.rx': .03, 'halo.s': 0, 'lift.py': .2, 'tail.rx': 0 }, 'x'], [1, {}, 's']]),
      ev: [[.12, 'land', 'heavy'], [.13, 'element']], note: 'It comes down like a great gate slammed in its frame: a long deep give, the fan rattling shut, the keys swinging, then a slow rise with the doors easing open again.' }),
    kickflip: S => ({ name: 'Kickflip (the trapdoor)', len: 1.5, unit: 'sim', q: 'now', wrap: true,
      tr: mg(seq([[0, { 'upper.rx': .12, 'rider.crouch': .4, 'halo.s': -.05 }], [.1, { 'rider.py': 1.8, 'rider.crouch': -.1, 'armL.rz': 1.2, 'armR.rz': -1.2, 'arm.rx': -.4, 'halo.s': .1, 'demo.py': 5 }, 'o'],
        [.42, { 'rider.py': 4, 'rider.crouch': .25, 'board.py': 1.8, 'upper.rx': .05, 'head.rx': .3, 'armL.rz': 1.6, 'armR.rz': -1.6, 'arm.rx': -.8, 'halo.s': .22, 'demo.py': 15 }, 'o'],
        [.72, { 'rider.py': 2.4, 'rider.crouch': .3, 'board.py': 1.2, 'armL.rz': 1, 'armR.rz': -1, 'halo.s': .1, 'demo.py': 11 }, 's'], [.88, { 'rider.crouch': .45, 'upper.rx': .15, 'halo.s': 0, 'demo.py': 2 }, 'i'], [1, {}, 'e']]),
        { 'board.rx': [[0, 0], [.1, 0], [.78, -TAU, 's'], [1, -TAU]], 'halo.rz': fnk(t => .3 * bump(t, .1, .86) * Math.sin((t - .1) / .76 * TAU)), 'tail.ry': fnk(t => .5 * Math.sin(t * TAU * 2) * bump(t, .1, .9)) }),
      ev: [[.1, 'pop'], [.12, 'trick', 'Kickflip'], [.86, 'land']], note: 'The card turns once along its length under it like a trapdoor swinging open and shut, while the giant hangs above it with the fan swung wide.' }),
    method: S => ({ name: 'Method (the gate flung open)', len: 2, unit: 'sim', q: 'now', hold: [.28, .72],
      tr: mg(seq([[0, { 'rider.crouch': .3 }], [.12, { 'rider.py': 1.8, 'armL.rz': 1.2, 'armR.rz': -1.2, 'halo.s': .1, 'demo.py': 5 }, 'o'],
        [.28, { 'rider.py': 3.2, 'rider.crouch': .35, 'upper.rx': -.3, 'head.rx': -.3, 'armL.rz': 2.4, 'armR.rz': -2.4, 'armL.rx': .3, 'arm.rx': -1.1, 'board.rx': .55, 'board.rz': .18, 'board.py': 2.2, 'halo.s': .34, 'lid.rz': -1.3, 'demo.py': 14, 'fx.glow': 1.4 }, 'o'],
        [.72, { 'rider.py': 3, 'rider.crouch': .4, 'upper.rx': -.32, 'head.rx': -.32, 'armL.rz': 2.5, 'armR.rz': -2.5, 'armL.rx': .35, 'arm.rx': -1.2, 'board.rx': .58, 'board.rz': .2, 'board.py': 2.2, 'halo.s': .36, 'lid.rz': -1.3, 'demo.py': 15, 'fx.glow': 1.5 }, 's'],
        [.88, { 'rider.crouch': .45, 'halo.s': .02, 'demo.py': 2 }, 'i'], [1, {}, 'e']]),
        { 'halo.rz': { k: [[0, 0]], o: [[.09, 2, 0]], env: [[0, 0], [.3, 1], [.72, 1], [.88, 0]] }, 'tail.rx': fnk(t => .5 * bump(t, .2, .9)) }),
      ev: [[.12, 'pop'], [.28, 'trick', 'Method'], [.88, 'land']], note: 'Arched back with all its arms flung wide, the card tilted up behind it like a door flung back on its hinge, the fan spread to its full width and the eye wide open.' }),
    boardslide: S => ({ name: 'Boardslide (a door across the rail)', len: 2, loop: true, q: 'now',
      tr: merge(ex(2, .7), { 'board.ry': PI / 2, 'upper.ry': -.4, 'head.ry': -.35, 'rider.crouch': .12, 'armL.rz': { k: [[0, 1.1]], o: [[.05, 1, 0]] }, 'armR.rz': { k: [[0, -1.1]], o: [[.05, 1, .5]] }, 'arm.rx': -.3,
        'halo.s': .06, 'lift.rz': osc(.015, 2, 0), 'tail.rx': .3, 'fx.trail': .6, 'fx.glow': { k: [[0, .4]], o: [[.3, 2, 0, 2]] } }),
      bal: { 'upper.rx': .2, 'lift.rx': .1, 'armL.rz': .5, 'armR.rz': .5 }, note: 'The card turned across the rail and the giant standing square on it like a door laid across a threshold, arms out for balance and the fan spread behind.' }),
    stun: { name: 'Stunned (the frame shakes)', len: 4, loop: true, q: 'now',
      tr: merge(ex(4, 1), { 'board.rx': osc(.3, 4, 0), 'board.rz': osc(.16, 3, .2), 'board.ry': osc(.14, 2, .5), 'lift.py': { k: [[0, -1.2]], o: [[.8, 4, 0, 1]] }, 'rider.crouch': .2, 'upper.rx': osc(-.08, 4, .1), 'upper.rz': osc(.06, 2, .3),
        'armL.rz': { k: [[0, .9]], o: [[.3, 4, 0]] }, 'armR.rz': { k: [[0, -.9]], o: [[.3, 4, .3]] }, 'arm.rx': osc(.2, 4, 0), 'head.ry': osc(.2, 2, 0), 'halo.rz': osc(.12, 4, 0), 'halo.s': -.05, 'pend.rx': osc(.4, 4, 0), 'tail.ry': osc(.5, 4, 0), 'fx.dim': .3, 'fx.trail': -.4 }),
      note: 'The card stalls and wobbles and the whole frame of the god shakes in it like a door in an earthquake: the fan rattles on its hinges, the knocker rings and the keys clatter. It never falls.' },
    mouth_exit: S => ({ name: 'Ride out of the Great Door', len: 10, q: 'bar', unit: 'mouth', mouthOpen: 3,
      tr: seq([[0, { 'upper.rx': .3, 'head.rx': .5, 'armL.rx': -.5, 'armR.rx': .3, 'arm.rx': .25, 'halo.s': -.35, 'fx.glow': 1.3, 'lift.py': -1 }], [.3, { 'upper.rx': .3, 'head.rx': .46, 'armL.rx': -.5, 'armR.rx': .3, 'arm.rx': .25, 'halo.s': -.3, 'fx.glow': 1.4, 'lift.py': -.8 }, 's'],
        [.45, { 'upper.rx': .18, 'head.rx': .2, 'armL.rx': -.4, 'halo.s': -.1, 'lid.rz': -.7, 'fx.glow': 1.2, 'lift.py': -.3 }, 's'], [.62, { 'upper.rx': -.04, 'head.rx': -.14, 'armL.rx': -.2, 'armR.rx': 0, 'arm.rx': 0, 'halo.s': .12, 'lid.rz': -1.2, 'fx.trail': 2, 'fx.glow': 1.6, 'lift.py': 0 }, 'o'],
        [.8, { 'upper.rx': 0, 'head.rx': 0, 'lid.rz': -.4, 'halo.s': .05, 'fx.trail': 1, 'fx.glow': .5 }, 's'], [1, {}, 's']]),
      ev: [[0, 'mouth_rise'], [.3, 'mouth_open'], [.62, 'mouth_out']], note: 'Bowed and folded small inside the vortex, it is drawn out of the lips as the card clears them, and unfolds: the head lifts, the fan of doors opens behind it and the eye uncovers.' })
  }
});
// every armR move is copied onto the key it holds
for (const id in M.CAST.doorwright.clips) { const o = M.CAST.doorwright.clips[id];
  if (typeof o === 'function') M.CAST.doorwright.clips[id] = (S, base, C) => coupleKey(o(S, base, C)); else coupleKey(o); }
})(typeof window !== 'undefined' ? window : globalThis);
