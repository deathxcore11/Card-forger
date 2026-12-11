// ---------- Motion cast: Gloam, the Star Eater (SECRET duelist, the secret map, Dark). DESIGN ONLY.
// Parts: card trail legs torso armL armR pet head ringA wingL wingR hindL hindR. armL/armR each hold an upper and a lower arm; pet is the black star.
// How it moves: weightless and patient. It does not ride the card so much as hang over it on slow wingbeats, one beat to a stroke, the hind
// wings a hair behind the fore wings. Every so often it shivers into a fast moth flutter. It never lets go of the black star (the last one,
// saved), cradled in front of its chest, and the crown of dead stars turns over its head. It lands like a moth: wings flared, no weight at all.
// Map tempo 62/68/54: the wings keep the beat; everything else drifts.
// Rig notes (seen on the sheets): wingL.ry > 0 folds a fore wing back behind the body, < 0 wraps it forward round the front; wingL.rz > 0
// raises it, < 0 lowers it (R mirrors with the signs flipped; hind wings the same). The star is a sibling of the arms, so every clip here
// carries it between the two arms (carry) unless the clip floats it free, and torso rotations carry head, arms, wings, star and crown (spine).
(function (G) {
'use strict';
const M = G.DSMotion, { merge, osc, TAU, PI } = M;
const P = { torso: [0, 17, 0], armL: [4.6, 27, 0], armR: [-4.6, 27, 0], pet: [0, 24.6, 7.4], head: [0, 31, 0], ringA: [0, 42, 0],
  wingL: [2.4, 29, -3.2], wingR: [-2.4, 29, -3.2], hindL: [2.2, 23, -3.4], hindR: [-2.2, 23, -3.4] };
const KIDS = ['head', 'armL', 'armR', 'pet', 'ringA', 'wingL', 'wingR', 'hindL', 'hindR'];

// ---- helpers (this file only)
const seq = (list, keep) => { const ch = new Set(); for (const p of list) for (const c in p[1]) ch.add(c); const tr = {};
  for (const c of ch) { let v = 0; tr[c] = list.map((p, i) => { const last = i === list.length - 1;
    if (c in p[1]) v = p[1][c]; else if (last && !keep) v = 0; return [p[0], v, p[2] || 's']; }); } return tr; };
const bake = (L, f) => { const n = Math.max(24, Math.ceil(L * 24)), k = []; for (let i = 0; i <= n; i++) { const t = i / n; k.push([t, f(t), 'l']); } return k; };
const addTo = (tr, ch, L, f) => { const old = tr[ch]; tr[ch] = bake(L, t => (old == null ? 0 : M.at(old, t, 1)) + f(t)); };
const shake = (L, amp, perBeat, b0, b1, ph) => t => { const b = t * L; if (b <= b0 || b >= b1) return 0; return amp * Math.sin(PI * (b - b0) / (b1 - b0)) * Math.sin(TAU * (perBeat * (b - b0) + (ph || 0))); };
const rot = (rx, ry, rz, v) => { let [x, y, z] = v, c = Math.cos(rz), s = Math.sin(rz); [x, y] = [x * c - y * s, x * s + y * c];
  c = Math.cos(ry); s = Math.sin(ry); [x, z] = [x * c + z * s, -x * s + z * c]; c = Math.cos(rx); s = Math.sin(rx); [y, z] = [y * c - z * s, y * s + z * c]; return [x, y, z]; };
const keysOnly = (q, t) => typeof q === 'number' ? q : Array.isArray(q) ? M.keysAt(q, t) : q.env ? M.at(q, t, 1) : q.k ? M.keysAt(q.k, t) : 0;
const oscOf = q => (q && !Array.isArray(q) && typeof q === 'object' && !q.env && q.o) ? q.o : null;
const AXS = ['px', 'py', 'pz', 'rx', 'ry', 'rz'];
const hasRot = (tr, n, lim) => ['rx', 'ry', 'rz'].some(a => { const q = tr[n + '.' + a]; if (q == null) return false; for (let i = 0; i <= 40; i++) if (Math.abs(M.at(q, i / 40, 1)) > lim) return true; return false; });
const write = (tr, part, L, add) => { for (let k = 0; k < 6; k++) { const ch = part + '.' + AXS[k], own = tr[ch], o = oscOf(own); let any = false;
  const n = add.length - 1, keys = add.map((d, i) => { const t = i / n, v = (own == null ? 0 : (o ? keysOnly(own, t) : M.at(own, t, 1))) + d[k]; if (Math.abs(d[k]) > 1e-4) any = true; return [t, v, 'l']; });
  if (any) tr[ch] = o ? { k: keys, o } : keys; } };
// the star rides between the two pairs of hands: the average of where each arm would carry it, a hair late
const carry = (c, lag, rk) => { const tr = c.tr; if (!hasRot(tr, 'armL', .02) && !hasRot(tr, 'armR', .02)) return; const L = c.len || 2, n = Math.max(32, Math.ceil(L * 20)), lg = (lag == null ? .08 : lag) / L, add = [];
  for (let i = 0; i <= n; i++) { const t0 = i / n; let ts = t0 - (c.loop ? lg : lg * Math.min(1, (1 - t0) / (3 * lg || 1))); ts = c.loop ? ((ts % 1) + 1) % 1 : Math.max(0, ts); const d = [0, 0, 0, 0, 0, 0];
    for (const a of ['armL', 'armR']) { const g = x => { const q = tr[a + '.' + x]; return q == null ? 0 : M.at(q, ts, 1); }, rx = g('rx'), ry = g('ry'), rz = g('rz');
      const v = P.pet.map((x, j) => x - P[a][j]), w = rot(rx, ry, rz, v); for (let j = 0; j < 3; j++) d[j] += .5 * (w[j] - v[j]); d[3] += .5 * rx * rk; d[4] += .5 * ry * rk; d[5] += .5 * rz * rk; }
    add.push(d); }
  write(tr, 'pet', L, add); };
const spine = c => { const tr = c.tr; if (!hasRot(tr, 'torso', .015)) return; const L = c.len || 2, n = Math.max(32, Math.ceil(L * 20)), adds = {}; KIDS.forEach(k => adds[k] = []);
  for (let i = 0; i <= n; i++) { const t = i / n, g = a => { const q = tr['torso.' + a]; return q == null ? 0 : M.at(q, t, 1); }, rx = g('rx'), ry = g('ry'), rz = g('rz');
    for (const k of KIDS) { const pp = a => { const q = tr[k + '.' + a]; return q == null ? 0 : M.at(q, t, 1); };
      const v = [P[k][0] + pp('px') - P.torso[0], P[k][1] + pp('py') - P.torso[1], P[k][2] + pp('pz') - P.torso[2]], w = rot(rx, ry, rz, v);
      adds[k].push([w[0] - v[0], w[1] - v[1], w[2] - v[2], rx, ry, rz]); } }
  for (const k of KIDS) write(tr, k, L, adds[k]); };
const fin = (c, free) => { c = Object.assign({}, c); c.tr = Object.assign({}, c.tr); if (!free) carry(c, .08, .3); spine(c); return c; };
const B = (b, L) => b / L;
const circle = (b0, b1, R, L) => { const px = [[0, 0], [B(b0, L), 0]], pz = [[0, 0], [B(b0, L), 0]], ry = [[0, 0], [B(b0, L), 0]];
  for (let i = 1; i <= 32; i++) { const u = i / 32, th = TAU * M.EASE.s(u), t = B(b0 + (b1 - b0) * u, L); px.push([t, R * Math.sin(th), 'l']); pz.push([t, R * (1 - Math.cos(th)), 'l']); ry.push([t, -th, 'l']); }
  return { 'demo.px': px, 'demo.pz': pz, 'demo.ry': ry }; };
// the four wings as one pose: fore rz/ry, hind rz/ry (hind default a little less), the right side mirrored
const wp = (rz, ry, hz, hy) => { hz = hz == null ? rz * .8 : hz; hy = hy == null ? ry * .9 : hy;
  return { 'wingL.rz': rz, 'wingR.rz': -rz, 'wingL.ry': ry, 'wingR.ry': -ry, 'hindL.rz': hz, 'hindR.rz': -hz, 'hindL.ry': hy, 'hindR.ry': -hy }; };
// wingbeats for a loop: whole cycles, hind wings lagging the fore wings
const beats = (amp, cyc, ry) => ({ 'wingL.rz': { o: [[amp, cyc, 0]] }, 'wingR.rz': { o: [[-amp, cyc, 0]] }, 'hindL.rz': { o: [[amp * .75, cyc, .08]] }, 'hindR.rz': { o: [[-amp * .75, cyc, .08]] },
  'wingL.ry': { o: [[ry || 0, cyc, .25]] }, 'wingR.ry': { o: [[-(ry || 0), cyc, .25]] } });
const still = (rz, ry, hz, hy) => { const p = wp(rz, ry, hz, hy), o = {}; for (const c in p) o[c] = { k: [[0, p[c]]] }; return o; };
// wingbeats inside a window of a one-shot (b0..b1 in beats, perBeat strokes a beat)
const flap = (tr, L, amp, perBeat, b0, b1) => { addTo(tr, 'wingL.rz', L, shake(L, amp, perBeat, b0, b1)); addTo(tr, 'wingR.rz', L, shake(L, -amp, perBeat, b0, b1));
  addTo(tr, 'hindL.rz', L, shake(L, amp * .75, perBeat, b0, b1, -.08)); addTo(tr, 'hindR.rz', L, shake(L, -amp * .75, perBeat, b0, b1, -.08)); };

const LINE = 'One star left. I was saving it. You will do instead.';
const def = {
  name: 'Gloam', about: 'Weightless and patient: hangs over the card on slow wingbeats, one stroke a beat, and now and then shivers into a moth flutter. The black star never leaves its arms; the crown of dead stars always turns.',
  style: { w: .25, snap: .25, float: .95, flair: .7, bounce: .3, lean: .6, tuck: .4, arms: 'tight', spin: -1, el: 'Dark', glow: 0xb8c8ff, accent: 0x2a2440 },
  clips: {
    idle: S => fin({ len: 4, loop: true, q: 'bar', mood: true, name: 'Hangs in the dark',
      tr: merge(still(.06, -.05), beats(.2, 4, .07), { 'lift.py': { k: [[0, 1]], o: [[1.2, 1, 0], [-.35, 4, 0, 2]] }, 'lift.rx': osc(.03, 1, .25), 'lift.rz': osc(.02, 2, .1),
        'rider.crouch': { k: [[0, .1]], o: [[-.05, 4, 0, 2]] }, 'torso.rx': osc(.025, 4, .15, 2), 'head.rx': osc(.04, 4, .1), 'head.ry': osc(.15, 1, 0), 'head.rz': osc(.07, 1, .4),
        'armL.rx': osc(-.05, 2, 0), 'armR.rx': osc(-.05, 2, 0), 'pet.s': osc(.06, 4, 0), 'ringA.py': osc(.6, 2, 0), 'ringA.rz': osc(.05, 1, .2), 'fx.glow': { k: [[0, .25]], o: [[-.22, 4, 0, 2]] } }),
      note: 'It hangs over the card on one slow wingbeat a beat, the hind wings a hair behind, rising a little on every stroke. The black star breathes in its arms, the crown of dead stars bobs and turns, the head tilts as if listening.' }),
    fidget_a: S => { const L = 8, tr = seq([[0, {}],
        [B(1.5, L), Object.assign(wp(.35, -.15), { 'head.rx': -.5 }), 's'],
        [B(3, L), { 'armL.rx': -2.5, 'armL.rz': .25, 'armR.rx': -2.5, 'armR.rz': -.25, 'torso.rx': -.12, 'rider.py': 1.8, 'rider.crouch': -.2, 'pet.py': 1, 'pet.pz': .5, 'head.rx': -.6, 'fx.glow': .8 }, 's'],
        [B(5, L), { 'armL.rx': -2.6, 'armR.rx': -2.6, 'rider.py': 2.2, 'head.rx': -.62 }, 's'],
        [B(6.3, L), Object.assign(wp(.05, .3), { 'armL.rx': -.1, 'armL.rz': 0, 'armR.rx': -.1, 'armR.rz': 0, 'torso.rx': .06, 'rider.py': 0, 'rider.crouch': .15, 'pet.py': 0, 'pet.pz': 0, 'head.rx': .38, 'fx.glow': .3 }), 's'],
        [B(7.2, L), Object.assign(wp(0, .1), { 'head.rx': .3 }), 's'], [1, {}, 's']]);
      flap(tr, L, .07, 4, 3, 5);
      addTo(tr, 'armL.rx', L, shake(L, .07, 2, 3, 5)); addTo(tr, 'armR.rx', L, shake(L, .07, 2, 3, 5, .5));
      return fin({ name: 'Reaches up at the sky', len: L, q: 'bar', tr, ev: [[B(3, L), 'glyph']],
        note: 'Wings raised and still, it lets the black star hang in the air on its own and reaches all four arms up at the empty sky, grasping and trembling. Nothing comes down. It gathers the star back to its chest and looks down at it.' }, true); },
    fidget_b: S => { const L = 8, step = TAU / 7, ring = [[0, 0], [B(.8, L), 0]];
      for (let i = 1; i <= 7; i++) { const b = .5 + i * .5; ring.push([B(b - .2, L), (i - 1) * step, 's'], [B(b, L), i * step, 'o']); } ring.push([1, TAU]);
      const tr = merge(seq([[0, {}], [B(.8, L), { 'head.rx': -.42, 'torso.rx': -.06 }, 's'], [B(4, L), { 'head.rx': -.42 }, 's'],
        [B(4.8, L), Object.assign(wp(.05, -.45), { 'head.rx': .4, 'torso.rx': .1, 'armL.rx': -.45, 'armR.rx': -.45, 'fx.glow': 1 }), 's'],
        [B(6, L), { 'head.rx': .35, 'fx.glow': .6 }, 's'], [1, {}, 's']]), { 'ringA.ry': ring });
      addTo(tr, 'head.rx', L, shake(L, .06, 2, 1, 4)); addTo(tr, 'head.rz', L, shake(L, .08, 1, 1, 4, .25));
      return fin({ name: 'Counts the crown', len: L, q: 'bar', tr,
        note: 'Head tipped back, it counts the seven dead stars of its crown, the crown clicking round one star on every half beat while the head nods along. Then it looks down at the last star, the one in its arms, and folds its wings round it.' }); },
    taunt: S => { const L = 2, tr = seq([[0, {}], [B(.5, L), wp(-.1, .7), 'i'],
        [B(.75, L), Object.assign(wp(.3, -.45, .25, -.6), { 'torso.rx': .12, 'head.rx': .12, 'armL.rx': -.4, 'armR.rx': -.4, 'fx.glow': 1.5 }), 'b'],
        [B(1.5, L), Object.assign(wp(.25, -.4, .2, -.55), { 'fx.glow': .8 }), 's'], [1, {}, 's']]);
      flap(tr, L, .06, 4, .8, 1.6);
      return fin({ name: 'Eyespot display', len: L, q: 'beat', tr, ev: [[B(.75, L), 'taunt']],
        note: 'Wings snap back, then flare forward and wide so the eyespots on the hind wings stare at you, the whole moth shivering as it leans in with the star held out.' }); },
    signature: S => { const L = 3, tr = merge(seq([[0, Object.assign(wp(0, .6), { 'rider.crouch': .5 })],
        [B(.3, L), Object.assign(wp(-.45, -.1), { 'rider.py': 4, 'rider.crouch': -.2, 'demo.py': 10, 'fx.glow': 1 }), 'o'],
        [B(.6, L), Object.assign(wp(.45, .05), { 'rider.py': 6, 'demo.py': 18 }), 's'],
        [B(.9, L), Object.assign(wp(-.4, -.1), { 'rider.py': 6, 'board.py': 4.5, 'demo.py': 30, 'armL.rx': -1.2, 'armR.rx': -1.2 }), 'o'],
        [B(1.35, L), Object.assign(wp(.3, -.2), { 'rider.py': 6.5, 'board.py': 5, 'demo.py': 34, 'armL.rx': -2.35, 'armL.rz': .2, 'armR.rx': -2.35, 'armR.rz': -.2, 'head.rx': -.4, 'pet.py': 15.4, 'pet.pz': -7.4, 'pet.s': .2, 'fx.glow': 2, 'fx.trail': 2 }), 's'],
        [B(1.9, L), Object.assign(wp(.28, -.2), { 'rider.py': 6.5, 'demo.py': 33, 'pet.py': 15.4, 'pet.pz': -7.4 }), 's'],
        [B(2.2, L), Object.assign(wp(-.1, .55), { 'rider.py': 5, 'board.py': 3.5, 'demo.py': 16, 'armL.rx': -.2, 'armL.rz': 0, 'armR.rx': -.2, 'armR.rz': 0, 'head.rx': .2, 'pet.py': 0, 'pet.pz': 0, 'pet.s': 0, 'fx.glow': 1, 'fx.trail': 1 }), 's'],
        [B(2.55, L), Object.assign(wp(.4, -.35), { 'rider.py': 0, 'board.py': 0, 'demo.py': 1, 'rider.crouch': .3, 'lift.py': -.6, 'head.rx': 0, 'fx.trail': .4 }), 'o'],
        [1, {}, 'e']]),
        { 'demo.ry': [[0, 0], [B(.3, L), 0], [B(2.4, L), -TAU * 2, 's'], [1, -TAU * 2]], 'board.rx': [[0, 0], [B(.35, L), 0], [B(2.4, L), TAU * 2, 's'], [1, TAU * 2]],
          'ringA.ry': [[0, 0], [B(.9, L), 0], [B(2.2, L), TAU, 's'], [1, TAU]] });
      flap(tr, L, .1, 4, 1.35, 1.9);
      return fin({ name: 'Eclipse (signature)', len: L, unit: 'sim', q: 'now', grp: 'Specials', tr,
        ev: [[.1, 'pop'], [.12, 'trick', 'Eclipse'], [B(1.35, L), 'glyph'], [.85, 'land', 'special']],
        note: 'Three great wingbeats lift it off the card and it spirals up like a moth round a lamp, two slow turns while the card falls through a double flip beneath it. At the top all four arms raise the black star into the ring of dead stars: an eclipse, the wings shivering. Then it folds and drops, and flares its wings to land without a sound.' }, true); },
    story_entrance: S => { const L = 24, tr = merge(seq([[0, Object.assign(wp(-.15, -1, -.2, -.95), { 'rider.crouch': .8, 'torso.rx': .25, 'head.rx': .5, 'armL.rx': -.3, 'armR.rx': -.3, 'fx.dim': .5, 'fx.glow': .8 })],
        [B(4, L), {}, 's'],
        [B(6.5, L), { 'rider.crouch': .5, 'torso.rx': .15, 'head.rx': .35 }, 's'],
        [B(7.5, L), Object.assign(wp(-.1, -.5, -.15, -.5), { 'fx.dim': .2 }), 's'],
        [B(8.5, L), Object.assign(wp(.35, 0, .28, 0), { 'rider.crouch': -.1, 'rider.py': 2, 'torso.rx': -.05, 'head.rx': -.2, 'armL.rx': 0, 'armR.rx': 0, 'fx.dim': 0, 'fx.glow': 1.6 }), 'o'],
        [B(10, L), Object.assign(wp(.1, 0), { 'rider.py': 2, 'head.rx': 0, 'head.ry': .35, 'lift.rx': -.2, 'fx.glow': .6 }), 's'],
        [B(14, L), Object.assign(wp(.22, -.1), { 'head.ry': 0, 'lift.rx': 0 }), 's'],
        [B(15, L), { 'armL.rx': -.9, 'armR.rx': -.9, 'pet.pz': 3, 'pet.s': .15, 'torso.rx': .08, 'fx.glow': 1.2 }, 's'],
        [B(16, L), { 'head.rz': .25 }, 's'],
        [B(17, L), Object.assign(wp(.1, -.4), { 'armL.rx': -.1, 'armR.rx': -.1, 'pet.pz': 0, 'pet.s': 0, 'torso.rx': 0, 'head.rz': 0, 'head.rx': -.3, 'fx.glow': .5 }), 's'],
        [B(17.6, L), Object.assign(wp(.4, 0), { 'head.rx': -.1 }), 's'],
        [B(18, L), Object.assign(wp(-.3, -.05), { 'armL.rz': .5, 'pet.s': .3, 'fx.glow': 1.6 }), 'o'], [B(18.5, L), Object.assign(wp(.38, 0), { 'armL.rz': 0, 'pet.s': 0 }), 's'],
        [B(19, L), Object.assign(wp(-.3, -.05), { 'armR.rz': -.5, 'pet.s': .3, 'fx.glow': 1.6 }), 'o'], [B(19.5, L), Object.assign(wp(.38, 0), { 'armR.rz': 0, 'pet.s': 0 }), 's'],
        [B(20, L), Object.assign(wp(-.3, -.05), { 'armL.rz': .5, 'pet.s': .3, 'fx.glow': 1.6 }), 'o'], [B(20.5, L), Object.assign(wp(.38, 0), { 'armL.rz': 0, 'pet.s': 0 }), 's'],
        [B(21, L), Object.assign(wp(-.3, -.05), { 'armR.rz': -.5, 'pet.s': .3, 'fx.glow': 2 }), 'o'], [B(21.6, L), Object.assign(wp(.25, 0), { 'armR.rz': 0, 'pet.s': 0, 'fx.glow': .6 }), 's'],
        [B(22.5, L), Object.assign(wp(.1, 0), { 'rider.py': .8 }), 's'],
        [1, {}, 's']]), circle(10, 14, 18, L));
      flap(tr, L, .08, 4, 7, 8.2); flap(tr, L, .32, 1, 9, 10); flap(tr, L, .22, 1, 10, 14);
      addTo(tr, 'lift.py', L, shake(L, .8, 1, 9, 14, .25));
      return fin({ name: 'Ecloses from the Moth Face', len: L, q: 'bar', mouthOpen: 4, tr, line: LINE,
        ev: [[B(3, L), 'mouth_rise'], [B(4, L), 'mouth_open'], [B(6.5, L), 'mouth_out'], [B(8.5, L), 'glyph'], [B(15, L), 'glyph'],
          [B(18, L), 'summon', 'Star Moth Larva'], [B(19, L), 'summon', 'Umbra Bat'], [B(20, L), 'summon', 'Lantern-Eater Beetle'], [B(21, L), 'summon', 'Night-Glass Spider']],
        note: 'It comes out of the moth mouth folded in its own wings like a cocoon, head bowed over the black star. The wings shiver, unfold, and open wide; two great strokes lift it, and it flies one circle round the mouth. Facing you it holds the last star out to you in all four arms, tilts its head, draws it back, and looks up at the empty sky. Then four wingbeats on four beats, and with each a summon: the Star Moth Larva, the Umbra Bat, the Lantern-Eater Beetle and the Night-Glass Spider.' }); },
    select_pose: S => fin({ len: 8, loop: true, q: 'bar', name: 'Picked: wings open',
      tr: merge(still(.22, -.12), beats(.15, 4, .05), { 'lift.py': { k: [[0, 1.5]], o: [[1.4, 2, 0]] }, 'rider.crouch': { k: [[0, .05]], o: [[-.04, 8, 0, 2]] }, 'upper.ry': { k: [[0, .35]], o: [[.04, 1, 0]] },
        'head.ry': { k: [[0, .3]], o: [[.1, 1, .2]] }, 'head.rz': osc(.08, 2, .3), 'armL.rx': { k: [[0, -.3]], o: [[-.04, 2, 0]] }, 'armR.rx': { k: [[0, -.3]], o: [[-.04, 2, 0]] },
        'pet.s': osc(.06, 4, 0), 'ringA.py': osc(.6, 2, .1), 'fx.glow': { k: [[0, .5]], o: [[-.4, 4, 0, 2]] } }),
      note: 'Three-quarter to you, all four wings open and stroking every other beat, the black star held up a little, the crown of dead stars turning overhead.' }),
    summon_in: S => fin({ len: 2, q: 'beat', name: 'Wing-gust summon',
      tr: seq([[0, {}], [.2, Object.assign(wp(.2, .7), { 'armL.rx': -.6, 'armR.rx': -.6, 'head.rx': .2 }), 's'],
        [.45, Object.assign(wp(-.25, -.7), { 'armL.rx': -1, 'armR.rx': -1, 'pet.pz': 3, 'torso.rx': .1, 'head.rx': 0, 'fx.glow': 2 }), 'o'],
        [.7, Object.assign(wp(.05, -.1), { 'armL.rx': -.3, 'armR.rx': -.3, 'pet.pz': 0, 'torso.rx': 0, 'fx.glow': .8 }), 's'], [1, {}, 's']]),
      ev: [[.45, 'summon']], note: 'Wings swept back, it lifts the star to its face, then claps all four wings forward on the beat: the summon is blown out of the star in the gust.' }),
    victory: S => { const L = 8, tr = merge(seq([[0, {}], [.1, Object.assign(wp(0, .8), { 'rider.crouch': .5 }), 'i'],
        [.22, Object.assign(wp(-.4, -.1), { 'rider.py': 4, 'lift.py': 4, 'rider.crouch': -.15, 'fx.glow': 1.5 }), 'o'],
        [.4, Object.assign(wp(.3, -.15), { 'armL.rx': -2.35, 'armL.rz': .2, 'armR.rx': -2.35, 'armR.rz': -.2, 'head.rx': -.4, 'pet.py': 15.4, 'pet.pz': -7.4, 'pet.s': .2, 'lift.py': 5, 'fx.glow': 2 }), 's'],
        [.72, Object.assign(wp(.3, -.15), { 'lift.py': 5 }), 's'],
        [.88, Object.assign(wp(.2, -.2), { 'armL.rx': -.2, 'armL.rz': 0, 'armR.rx': -.2, 'armR.rz': 0, 'head.rx': 0, 'pet.py': 0, 'pet.pz': 0, 'pet.s': 0, 'rider.py': 1, 'lift.py': 1.5, 'fx.glow': .8 }), 's'], [1, {}, 's']]),
        { 'demo.ry': [[0, 0], [.3, 0], [.75, -TAU, 's'], [1, -TAU]] });
      flap(tr, L, .25, 1, 2.4, 6);
      return fin({ name: 'Victory: night unending', len: L, q: 'bar', tr, ev: [[.22, 'victory'], [.4, 'glyph']],
        note: 'One stroke lifts it high; it raises the black star into its crown of dead stars and turns once in the air on slow, triumphant wingbeats, the eclipse held over its head, before it brings the star home to its chest.' }, true); },
    defeat: S => { const L = 8, tr = seq([[0, {}],
        [.08, Object.assign(wp(-.1, -.6), { 'torso.rx': -.25, 'head.rx': -.3, 'board.rx': .2, 'lift.px': -2, 'fx.dim': .3 }), 'o'],
        [.3, Object.assign(wp(-.45, .35, -.5, .3), { 'rider.crouch': .85, 'torso.rx': .22, 'head.rx': .35, 'armL.rx': .2, 'armR.rx': .2, 'pet.py': -6, 'pet.pz': 1, 'board.rx': -.06, 'lift.px': 0, 'lift.py': -4, 'fx.dim': .6, 'fx.trail': -1 }), 's'],
        [.6, { 'ringA.rz': .3, 'ringA.py': -3, 'pet.s': -.3, 'lift.py': -5.5, 'fx.dim': .7 }, 's'],
        [.8, Object.assign(wp(-.6, .4, -.6, .35), { 'head.rx': .45, 'lift.py': -7, 'fx.dim': .8 }), 's'],
        [1, { 'lift.py': -7.5, 'fx.dim': .82 }, 's']], true);
      return fin({ name: 'Defeat: the last star slips', len: L, q: 'bar', tr, ev: [[.05, 'ko'], [.1, 'defeat']],
        note: 'The wings snap shut, then droop; it sinks low on the dimming card with its head bowed and its arms gone slack, and the black star slips down to the card while the crown of dead stars tips askew. It stays on the card.' }, true); },
    meet_talk: S => fin({ len: 4, loop: true, q: 'bar', name: 'Speaks from the dark',
      tr: merge(still(.12, -.1), beats(.1, 2, .04), { 'lift.py': { k: [[0, .8]], o: [[.8, 1, 0]] }, 'rider.crouch': { k: [[0, .08]], o: [[-.04, 4, 0, 2]] },
        'armL.rx': { k: [[0, -.35]], o: [[.06, 2, 0]] }, 'armR.rx': { k: [[0, -.35]], o: [[.06, 2, 0]] }, 'pet.s': osc(.05, 4, 0),
        'head.rz': osc(.12, 2, .2), 'head.rx': osc(-.05, 4, .1, 2), 'head.ry': osc(.08, 1, 0) }),
      note: 'It speaks without moving its mouth: the wings fan slowly, the head tilts one way and the other, and the star in its arms pulses on every beat as if it were the one talking.' }),
    hit_heavy: S => { const L = 1.5, tr = seq([[0, {}],
        [.1, Object.assign(wp(-.2, -.7), { 'torso.rx': -.3, 'head.rx': -.4, 'rider.py': 1, 'board.rx': .35, 'board.ry': .3, 'lift.px': -2.5, 'fx.dim': .45 }), 'o'],
        [.4, Object.assign(wp(0, -.2), { 'torso.rx': .1, 'head.rx': .1, 'rider.py': 0, 'board.rx': -.15, 'board.ry': -.1, 'lift.px': 0, 'fx.dim': .2 }), 's'],
        [.65, wp(.25, -.05), 's'], [1, {}, 'e']]);
      flap(tr, L, .1, 4, .3, 1.1);
      return fin({ name: 'Hit, heavy (wings wrap)', len: L, q: 'now', add: true, tr, ev: [[.05, 'hit', 'heavy']],
        note: 'All four wings wrap round the star as it is knocked back; a shivering flutter, then the wings flare open again.' }); },
    bail: S => { const L = 1.5, tr = seq([[0, {}],
        [.15, Object.assign(wp(.5, -.5), { 'board.rx': .5, 'board.ry': .35, 'lift.rx': .1, 'rider.crouch': .5, 'torso.rx': .2, 'head.rx': .3, 'rider.py': 1.5, 'lift.py': -.5, 'fx.dim': .4 }), 'o'],
        [.45, Object.assign(wp(-.2, -.2), { 'board.rx': -.3, 'board.ry': -.2, 'lift.rx': -.08, 'rider.crouch': .4, 'torso.rx': .1, 'head.rx': .15, 'rider.py': 1, 'fx.dim': .3 }), 's'],
        [.75, Object.assign(wp(.2, 0), { 'board.rx': .1, 'rider.crouch': .15, 'torso.rx': 0, 'rider.py': .3, 'fx.dim': .1 }), 's'], [1, {}, 'e']]);
      flap(tr, L, .12, 4, .1, 1.2);
      return fin({ name: 'Bail (the card bucks, wings catch)', len: L, unit: 'sim', q: 'now', tr, ev: [[.1, 'hit', 'bail']],
        note: 'The card bucks and spins out beneath it; the wings flare and beat to hold it level, the star cradled close, and it hangs steady again as Flow resets. It never tips over.' }); },
    cruise: S => fin({ len: 2, loop: true, q: 'beat', mood: true, name: 'Cruise (gliding)',
      tr: merge(still(.1, -.05), beats(.25, 2, .06), { 'lift.py': { k: [[0, 1]], o: [[.8, 1, 0], [-.3, 2, 0, 2]] }, 'lift.rx': osc(.02, 1, .25), 'rider.crouch': { k: [[0, .1]] },
        'torso.rx': .08, 'head.rx': -.08, 'armL.rx': -.1, 'armR.rx': -.1, 'fx.trail': .6 }),
      note: 'Glides more than rides: pitched forward over the card, one wingbeat a beat, rising a little on each stroke.' }),
    air: S => fin({ len: 2, loop: true, q: 'now', name: 'In the air (wingbeats)',
      tr: merge(still(.1, -.05), beats(.4, 2, .1), { 'rider.crouch': { k: [[0, .2]] }, 'rider.py': { k: [[0, 1.6]], o: [[-.6, 2, 0, 2]] }, 'board.py': .8,
        'board.rz': osc(.04, 1, .1), 'head.rx': -.1, 'lift.py': osc(.3, 1, 0), 'demo.py': { k: [[0, 20]], o: [[2, 1, 0]] } }),
      note: 'Strong wingbeats on the beat hold it up; the body lifts on every downstroke with the card hanging under its feet.' }),
    land: S => fin({ len: 1, unit: 'beat', q: 'now', name: 'Land (feather)',
      tr: seq([[0, Object.assign(wp(0, .3), { 'demo.py': 3 })], [.12, Object.assign(wp(.35, -.3), { 'rider.crouch': .35, 'lift.py': -.6, 'demo.py': 0 }), 'i'],
        [.4, Object.assign(wp(.1, -.05), { 'rider.crouch': .1 }), 'o'], [1, {}, 'e']]),
      ev: [[.12, 'land', 'light']], note: 'Wings flared to brake, it settles onto the card without a sound.' }),
    land_heavy: S => fin({ len: 1.5, unit: 'beat', q: 'now', name: 'Land, heavy (wings brake)',
      tr: seq([[0, Object.assign(wp(-.1, .5), { 'demo.py': 8 })], [.12, Object.assign(wp(.45, -.45), { 'rider.crouch': .6, 'torso.rx': .15, 'lift.py': -1.2, 'demo.py': 0, 'fx.glow': .6 }), 'i'],
        [.35, Object.assign(wp(-.2, -.1), { 'rider.crouch': .3, 'torso.rx': .05 }), 'o'], [.6, Object.assign(wp(.1, 0), { 'rider.crouch': .12, 'lift.py': .4 }), 's'], [1, {}, 'e']]),
      ev: [[.12, 'land', 'heavy']], note: 'Even from high up it barely weighs anything: the wings flare hard, push once more, and it settles.' }),
    stun: S => fin({ len: 4, loop: true, q: 'now', name: 'Stunned (moth at a lamp)',
      tr: { 'board.rx': osc(.3, 4, 0), 'board.rz': osc(.16, 3, .2), 'board.ry': osc(.14, 2, .5), 'lift.py': { k: [[0, -.6]], o: [[.9, 4, 0, 1]] }, 'rider.crouch': { k: [[0, .5]] },
        'wingL.rz': { o: [[.3, 8, 0], [.12, 12, .3]] }, 'wingR.rz': { o: [[-.3, 8, .15], [-.12, 12, .1]] }, 'hindL.rz': { o: [[.25, 8, .1]] }, 'hindR.rz': { o: [[-.25, 8, .3]] },
        'wingL.ry': osc(.2, 4, .2), 'wingR.ry': osc(-.2, 4, .4), 'torso.rz': osc(.08, 3, .3), 'head.rz': osc(.3, 4, 0), 'head.ry': osc(.3, 2, .2), 'fx.dim': .3, 'fx.trail': -.4 },
      note: 'Wings beating out of time like a moth battering a lamp, head reeling, while the card wobbles under it. It never falls.' })
  }
};
// every other shared move: when the arms move the star goes with them, and the spine carries head, wings and crown
{ const S = Object.assign({}, M.STYLE0, def.style);
  for (const id of M.CAT) { if (def.clips[id]) continue; const L = M.LIB[id]; let b = null; try { b = L.gen(S, def); } catch (e) { b = null; } if (!b || !b.tr) continue;
    if (hasRot(b.tr, 'armL', .35) || hasRot(b.tr, 'armR', .35) || hasRot(b.tr, 'torso', .15)) def.clips[id] = (S, base) => fin(base); } }
M.cast('gloam', def);
})(typeof window !== 'undefined' ? window : globalThis);
