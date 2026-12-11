// ---------- Motion cast: Vesh, the Skeleton King (The Open Desert, Dark). DESIGN ONLY. Parts: card trail legs torso armL armR held head.
// How he moves: a dead king with all the time in the world, because he is still on his one more turn. Upright, chin high, leaning back as if
// a throne were under him, everything slow and stately; his bones rattle when he laughs or is struck, and the crown slips. His front (left)
// hand does all the gesturing. Where his right hand was, the card he would have played floats in cold fire: it follows the stump, turns over
// and over, and is never played. Map tempo 62/68/54: the slowest map, so long holds, heavy hangs, accents on the downbeat.
// Rig notes (seen on the sheets): the held card is a sibling of armR, so every clip here carries it along the arc the wrist would take
// (carry), and torso rotations carry the head, arms and card with them (spine), so a bow bends at the hips instead of the neck coming off.
(function (G) {
'use strict';
const M = G.DSMotion, { merge, osc, TAU, PI } = M;
const P = { torso: [0, 14, 0], armL: [4.2, 26.4, 0], armR: [-4.2, 26.4, 0], held: [-8.4, 13, 4], head: [0, 30, 0] };
const KIDS = ['head', 'armL', 'armR', 'held'];

// ---- helpers (this file only)
// poses that hold each channel until it is named again; the last pose sends every unnamed channel home (keep: true holds it)
const seq = (list, keep) => { const ch = new Set(); for (const p of list) for (const c in p[1]) ch.add(c); const tr = {};
  for (const c of ch) { let v = 0; tr[c] = list.map((p, i) => { const last = i === list.length - 1;
    if (c in p[1]) v = p[1][c]; else if (last && !keep) v = 0; return [p[0], v, p[2] || 's']; }); } return tr; };
// a function of t baked into dense keys (beat-locked shivers and rattles that live in a window of the move)
const bake = (L, f) => { const n = Math.max(24, Math.ceil(L * 24)), k = []; for (let i = 0; i <= n; i++) { const t = i / n; k.push([t, f(t), 'l']); } return k; };
const addTo = (tr, ch, L, f) => { const old = tr[ch]; tr[ch] = bake(L, t => (old == null ? 0 : M.at(old, t, 1)) + f(t)); };
// a shake that lives between beats b0 and b1 (perBeat whole cycles a beat), faded in and out so it never pops
const shake = (L, amp, perBeat, b0, b1, ph) => t => { const b = t * L; if (b <= b0 || b >= b1) return 0; return amp * Math.sin(PI * (b - b0) / (b1 - b0)) * Math.sin(TAU * (perBeat * (b - b0) + (ph || 0))); };
const rot = (rx, ry, rz, v) => { let [x, y, z] = v, c = Math.cos(rz), s = Math.sin(rz); [x, y] = [x * c - y * s, x * s + y * c];
  c = Math.cos(ry); s = Math.sin(ry); [x, z] = [x * c + z * s, -x * s + z * c]; c = Math.cos(rx); s = Math.sin(rx); [y, z] = [y * c - z * s, y * s + z * c]; return [x, y, z]; };
const keysOnly = (q, t) => typeof q === 'number' ? q : Array.isArray(q) ? M.keysAt(q, t) : q.env ? M.at(q, t, 1) : q.k ? M.keysAt(q.k, t) : 0;
const oscOf = q => (q && !Array.isArray(q) && typeof q === 'object' && !q.env && q.o) ? q.o : null;
const AXS = ['px', 'py', 'pz', 'rx', 'ry', 'rz'];
const hasRot = (tr, n, lim) => ['rx', 'ry', 'rz'].some(a => { const q = tr[n + '.' + a]; if (q == null) return false; for (let i = 0; i <= 40; i++) if (Math.abs(M.at(q, i / 40, 1)) > lim) return true; return false; });
// write baked offsets onto a part, keeping its own oscillators live (so the mood of the map still scales them)
const write = (tr, part, L, add) => { for (let k = 0; k < 6; k++) { const ch = part + '.' + AXS[k], own = tr[ch], o = oscOf(own); let any = false;
  const n = add.length - 1, keys = add.map((d, i) => { const t = i / n, v = (own == null ? 0 : (o ? keysOnly(own, t) : M.at(own, t, 1))) + d[k]; if (Math.abs(d[k]) > 1e-4) any = true; return [t, v, 'l']; });
  if (any) tr[ch] = o ? { k: keys, o } : keys; } };
// the card rides on the stump: it travels the arc the wrist would, a hair late, and tips with it
const carry = (c, lag, rk) => { const tr = c.tr; if (!hasRot(tr, 'armR', .02)) return; const L = c.len || 2, n = Math.max(32, Math.ceil(L * 20)), lg = (lag == null ? .12 : lag) / L, add = [];
  const v = P.held.map((x, i) => x - P.armR[i]);
  for (let i = 0; i <= n; i++) { const t0 = i / n; let ts = t0 - (c.loop ? lg : lg * Math.min(1, (1 - t0) / (3 * lg || 1))); ts = c.loop ? ((ts % 1) + 1) % 1 : Math.max(0, ts);
    const g = a => { const q = tr['armR.' + a]; return q == null ? 0 : M.at(q, ts, 1); }, rx = g('rx'), ry = g('ry'), rz = g('rz'), w = rot(rx, ry, rz, v);
    add.push([w[0] - v[0], w[1] - v[1], w[2] - v[2], rx * rk, ry * rk, rz * rk]); }
  write(tr, 'held', L, add); };
// the torso carries the head, arms and card: a bow bends at the hips
const spine = c => { const tr = c.tr; if (!hasRot(tr, 'torso', .015)) return; const L = c.len || 2, n = Math.max(32, Math.ceil(L * 20)), adds = {}; KIDS.forEach(k => adds[k] = []);
  for (let i = 0; i <= n; i++) { const t = i / n, g = a => { const q = tr['torso.' + a]; return q == null ? 0 : M.at(q, t, 1); }, rx = g('rx'), ry = g('ry'), rz = g('rz');
    for (const k of KIDS) { const pp = a => { const q = tr[k + '.' + a]; return q == null ? 0 : M.at(q, t, 1); };
      const v = [P[k][0] + pp('px') - P.torso[0], P[k][1] + pp('py') - P.torso[1], P[k][2] + pp('pz') - P.torso[2]], w = rot(rx, ry, rz, v);
      adds[k].push([w[0] - v[0], w[1] - v[1], w[2] - v[2], rx, ry, rz]); } }
  for (const k of KIDS) write(tr, k, L, adds[k]); };
const fin = (c, lag) => { c = Object.assign({}, c); c.tr = Object.assign({}, c.tr); carry(c, lag, .6); spine(c); return c; };
const B = (b, L) => b / L;
// a ridden circle that comes home (beats b0..b1, radius R, turning toward the camera), for the story entrance
const circle = (b0, b1, R, L) => { const px = [[0, 0], [B(b0, L), 0]], pz = [[0, 0], [B(b0, L), 0]], ry = [[0, 0], [B(b0, L), 0]];
  for (let i = 1; i <= 32; i++) { const u = i / 32, th = TAU * M.EASE.s(u), t = B(b0 + (b1 - b0) * u, L); px.push([t, R * Math.sin(th), 'l']); pz.push([t, R * (1 - Math.cos(th)), 'l']); ry.push([t, -th, 'l']); }
  return { 'demo.px': px, 'demo.pz': pz, 'demo.ry': ry }; };

const LINE = "One more turn. That's all I asked for. I'm still taking it.";
const def = {
  name: 'Vesh', about: 'A dead king with all the time in the world: upright, chin high, leaning back on a throne that is not there. Slow and stately, bones that rattle when he laughs, and the card where his hand was always turning.',
  style: { w: .72, snap: .3, float: .5, flair: .65, bounce: .2, lean: .4, tuck: .3, arms: 'wide', spin: -1, el: 'Dark', glow: 0x8fd0ff, accent: 0x9aa6c8 },
  clips: {
    idle: S => fin({ len: 4, loop: true, q: 'bar', mood: true, name: 'Holds court on the card',
      tr: { 'lift.py': osc(.9, 1, 0), 'lift.rx': osc(.022, 1, .25), 'rider.crouch': { k: [[0, .14]], o: [[-.05, 4, 0, 2]] }, 'torso.rx': { k: [[0, -.07]], o: [[.025, 4, .05, 2]] },
        'head.rx': { k: [[0, -.06]], o: [[-.07, 1, 0, 2], [.02, 4, .1, 2]] }, 'head.ry': { k: [[0, -.12]], o: [[.14, 1, .3]] }, 'head.rz': osc(.045, 1, .6),
        'armL.rz': { k: [[0, .24]], o: [[.03, 2, 0]] }, 'armL.rx': { k: [[0, -.38]], o: [[.05, 2, .2]] }, 'armR.rx': { k: [[0, -.6]], o: [[.06, 1, .4]] }, 'armR.rz': -.12,
        'held.rz': osc(.14, 1, .1), 'held.py': osc(.5, 2, .3), 'fx.glow': { k: [[0, .3]], o: [[-.3, 4, 0, 2]] } },
      note: 'Leaning back on a throne that is not there, chin high. The skull dips once a bar, the soul in his ribs swells on every beat, and the card where his hand was rocks and turns at his side.' }),
    fidget_a: S => { const L = 8, tr = merge(seq([[0, {}],
        [B(1.5, L), { 'rider.crouch': .75, 'torso.rx': -.2, 'armL.rz': .6, 'armL.rx': -.2, 'head.rx': -.1, 'armR.rx': -.3 }, 's'],
        [B(2.5, L), { 'armR.rx': -1.25, 'armR.rz': -.05, 'head.ry': -.4, 'head.rx': .12, 'upper.ry': -.1, 'fx.glow': .6 }, 's'],
        [B(4, L), { 'armR.rx': -1.3, 'head.ry': -.45, 'head.rz': .1 }, 's'],
        [B(5.5, L), { 'armR.rx': -1.55, 'armR.rz': -.95, 'upper.ry': -.3, 'torso.rx': -.12, 'head.ry': -.1, 'head.rz': 0, 'fx.glow': 1.4 }, 'o'],
        [B(6, L), { 'armR.rx': -1.5, 'armR.rz': -.9 }, 's'],
        [B(6.5, L), { 'armR.rx': -.7, 'armR.rz': -.2, 'upper.ry': -.05, 'head.ry': .12, 'fx.glow': .3 }, 's'],
        [B(7, L), { 'head.ry': -.12 }, 's'], [B(7.4, L), { 'head.ry': .06 }, 's'], [1, {}, 's']]),
        { 'held.ry': [[0, 0], [B(2.5, L), 0], [B(5.2, L), TAU, 's'], [1, TAU]] });
      return fin({ name: 'The throne of air: never plays it', len: L, q: 'bar', tr, ev: [[B(5.5, L), 'glyph']],
        note: 'He sits back on a throne of air and lifts the card where his hand was up to his eyes, turning it over and over. He draws it back to play it, freezes, and lowers it again with a slow shake of the skull. Not yet.' }); },
    fidget_b: S => { const L = 8, tr = seq([[0, {}],
        [B(1, L), { 'head.rz': .24, 'head.rx': .1 }, 'b'],
        [B(2, L), { 'armL.rx': -2.4, 'armL.rz': -.22, 'head.rz': .2 }, 's'],
        [B(3, L), { 'head.rz': 0, 'head.rx': -.14, 'armL.rx': -2.45 }, 'o'],
        [B(3.6, L), { 'armL.rx': -1.05, 'armL.rz': -.6, 'head.rx': .22, 'torso.rx': .06 }, 's'],
        [B(4, L), { 'torso.rx': .12, 'fx.glow': 1.3 }, 'o'], [B(4.5, L), { 'torso.rx': .04, 'fx.glow': .4 }, 's'],
        [B(5, L), { 'torso.rx': .12, 'fx.glow': 1.3 }, 'o'], [B(5.5, L), { 'torso.rx': .03, 'fx.glow': .4 }, 's'],
        [B(6.2, L), { 'armL.rz': 1.45, 'armL.rx': -.7, 'head.rx': -.45, 'torso.rx': -.1, 'fx.glow': .9 }, 's'],
        [B(7.2, L), { 'armL.rz': 1.3, 'head.rx': -.4 }, 's'], [1, {}, 's']]);
      addTo(tr, 'head.rx', L, shake(L, .05, 4, .9, 1.9));
      return fin({ name: 'Straightens the crown, counts no heartbeat', len: L, q: 'bar', tr, ev: [[B(4, L), 'glyph'], [B(5, L), 'glyph']],
        note: 'The iron crown slips with a rattle; his one hand sets it right. He taps his ribcage twice where a heart should beat and the soul flares instead, then opens his palm to the one star left in the sky.' }); },
    taunt: S => { const L = 2, tr = seq([[0, {}], [B(.4, L), { 'armL.rx': -1.65, 'armL.rz': .3, 'head.rz': .15, 'torso.rx': -.08 }, 'o'],
        [B(1, L), { 'armL.rx': -1.6, 'head.rx': -.15, 'head.rz': -.05, 'torso.rx': -.15 }, 's'], [B(1.6, L), { 'armL.rx': -.5, 'armL.rz': .3 }, 's'], [1, {}, 's']]);
      addTo(tr, 'armL.ry', L, shake(L, .32, 3, .4, 1.1)); addTo(tr, 'head.rx', L, shake(L, .1, 3, 1, 1.95)); addTo(tr, 'upper.ry', L, shake(L, .05, 3, 1, 1.95, .25));
      return fin({ name: 'One more turn (finger wag)', len: L, q: 'beat', tr, ev: [[B(.4, L), 'taunt']],
        note: 'A bony finger wags at you, slow and royal, and then the skull tips back and rattles with laughter.' }); },
    signature: S => { const L = 3, tr = merge(seq([[0, { 'rider.crouch': .9, 'torso.rx': .12, 'armR.rx': .3 }],
        [.1, { 'rider.py': 3, 'rider.crouch': -.2, 'torso.rx': -.05, 'armL.rz': 1.6, 'armR.rz': -1.6, 'armR.rx': 0, 'demo.py': 8, 'fx.glow': 1 }, 'o'],
        [.3, { 'rider.py': 6.5, 'board.py': 4.5, 'rider.crouch': .3, 'armL.rz': 2.6, 'armR.rz': -2.5, 'head.rx': -.35, 'torso.rx': -.15, 'demo.py': 26, 'fx.glow': 1.8, 'fx.trail': 2 }, 'o'],
        [.6, { 'rider.py': 7, 'board.py': 4.8, 'rider.crouch': .25, 'armL.rz': 2.7, 'armR.rz': -2.6, 'head.rx': -.4, 'demo.py': 28, 'fx.glow': 2 }, 's'],
        [.72, { 'rider.py': 5, 'board.py': 3.5, 'rider.crouch': .6, 'armL.rz': .5, 'armR.rz': -.5, 'armL.rx': -1, 'armR.rx': -1, 'head.rx': .2, 'torso.rx': .1, 'demo.py': 16, 'fx.glow': 1.2 }, 's'],
        [.86, { 'rider.py': 0, 'board.py': 0, 'rider.crouch': 1, 'torso.rx': .25, 'armL.rz': .3, 'armR.rz': -.3, 'armL.rx': -.3, 'armR.rx': -.3, 'head.rx': .25, 'lift.py': -1.8, 'demo.py': 0, 'fx.glow': 1.5, 'fx.trail': .5 }, 'i'],
        [1, {}, 'e']]),
        { 'demo.ry': [[0, 0], [.28, 0], [.72, -TAU, 's'], [1, -TAU]], 'board.rx': [[0, 0], [.12, 0], [.32, -PI * .55, 'o'], [.6, -PI * 1.05, 's'], [.8, -TAU, 'x'], [1, -TAU]],
          'board.ry': [[0, 0], [.12, 0], [.32, -PI * .5, 'o'], [.6, -PI * .95, 's'], [.8, -TAU, 'x'], [1, -TAU]] });
      return fin({ name: 'One More Turn (signature)', len: L, unit: 'sim', q: 'now', grp: 'Specials', tr,
        ev: [[.1, 'pop'], [.12, 'trick', 'One More Turn'], [.32, 'glyph'], [.86, 'land', 'special']],
        note: 'A slow 360 flip: he rises with both arms raised and the card held over the crown, and at the top time stops for him, the card hanging half-flipped under his feet while he turns once in the air. Then the turn ends: the card snaps round and he lands heavy.' }); },
    story_entrance: S => { const L = 20, tr = merge(seq([[0, { 'rider.crouch': 1, 'torso.rx': .4, 'head.rx': .5, 'armL.rx': -1.1, 'armL.rz': -.55, 'armR.rx': -1.05, 'armR.rz': .3, 'fx.dim': .45, 'fx.glow': .8 }],
        [B(4, L), {}, 's'],
        [B(6, L), { 'rider.crouch': .5, 'torso.rx': .12, 'head.rx': .22, 'armL.rx': -.6, 'armL.rz': -.1, 'armR.rx': -.5, 'armR.rz': 0, 'fx.dim': 0, 'fx.glow': 1 }, 's'],
        [B(7, L), { 'rider.crouch': .15, 'torso.rx': -.08, 'head.rx': -.18, 'armL.rx': -.3, 'armL.rz': .5, 'armR.rx': -.4, 'armR.rz': -.35, 'fx.glow': 1.6 }, 'o'],
        [B(8, L), { 'armL.rz': .95, 'armL.rx': -.45, 'head.ry': .35, 'fx.glow': .6 }, 's'],
        [B(10, L), { 'armL.rz': .85, 'head.ry': .4 }, 's'],
        [B(11, L), { 'rider.crouch': .7, 'torso.rx': -.2, 'armL.rz': .6, 'armL.rx': -.2, 'armR.rx': -.4, 'armR.rz': -.1, 'head.ry': 0, 'head.rx': -.12, 'lift.py': -1 }, 'o'],
        [B(12, L), { 'armR.rx': -1.3, 'armR.rz': 0, 'head.ry': -.4, 'head.rx': .1, 'lift.py': 0 }, 's'],
        [B(13, L), { 'armL.rx': -.9, 'armL.rz': .45, 'armL.ry': .4, 'head.rz': .1 }, 's'],
        [B(14, L), { 'armR.rx': -1.55, 'armR.rz': -.95, 'armL.rx': -.3, 'armL.rz': .6, 'armL.ry': 0, 'torso.rx': -.12, 'head.ry': -.1, 'head.rz': 0, 'fx.glow': 1.4 }, 'o'],
        [B(14.6, L), { 'armR.rx': -1.5, 'armR.rz': -.9 }, 's'],
        [B(15.3, L), { 'armR.rx': -.5, 'armR.rz': -.2, 'head.ry': .1, 'head.rx': -.05, 'fx.glow': .4 }, 's'],
        [B(15.7, L), { 'rider.crouch': .2, 'torso.rx': .05, 'armL.rx': -1.05, 'armL.rz': -.6, 'head.rx': .2, 'head.ry': 0 }, 's'],
        [B(16, L), { 'rider.crouch': 0, 'torso.rx': -.1, 'armL.rx': -1.6, 'armL.rz': 1.2, 'head.rx': -.25, 'fx.glow': 2 }, 'b'],
        [B(17.5, L), { 'armL.rx': -1.2, 'armL.rz': .8, 'head.rx': -.1, 'fx.glow': .6 }, 's'],
        [1, {}, 's']]),
        { 'held.ry': [[0, 0], [B(12, L), 0], [B(14, L), TAU, 's'], [1, TAU]] }, circle(7, 11, 18, L));
      addTo(tr, 'head.rx', L, shake(L, .07, 3, 15, 15.7));
      return fin({ name: 'Rises from the Starless Face', len: L, q: 'bar', mouthOpen: 4, tr, line: LINE,
        ev: [[B(3, L), 'mouth_rise'], [B(4, L), 'mouth_open'], [B(6.5, L), 'mouth_out'], [B(7, L), 'glyph'], [B(14, L), 'glyph'], [B(16, L), 'summon', 'Bone Pup']],
        note: 'Folded like a buried king, arms crossed on the ribs, he rises out of the skull mouth and the crown comes up last. He rides one slow royal circle with a raised hand, then sits back on a throne of air facing you. While he speaks he lifts the card where his hand was, turns it over, draws it back to play it, and does not. He reaches into his ribcage instead and flings out the Bone Pup on the beat.' }); },
    select_pose: S => fin({ len: 8, loop: true, q: 'bar', name: 'Picked: the hollow throne',
      tr: { 'lift.py': osc(1, 2, 0), 'rider.crouch': { k: [[0, .62]], o: [[-.05, 8, 0, 2]] }, 'torso.rx': { k: [[0, -.16]], o: [[.02, 8, 0, 2]] }, 'upper.ry': { k: [[0, .35]], o: [[.05, 1, 0]] },
        'head.ry': { k: [[0, .2]], o: [[.12, 1, .2]] }, 'head.rx': { k: [[0, -.08]], o: [[-.05, 2, .1, 2]] }, 'head.rz': osc(.05, 2, .4),
        'armL.rz': { k: [[0, .6]], o: [[.03, 2, 0]] }, 'armL.rx': -.28, 'armR.rx': { k: [[0, -1.05]], o: [[.06, 2, .3]] }, 'armR.rz': { k: [[0, -.35]] }, 'held.rz': osc(.12, 2, .1),
        'fx.glow': { k: [[0, .5]], o: [[-.4, 4, 0, 2]] } },
      note: 'Three-quarter to you on his throne of air: one arm on the armrest, the card where his hand was raised and turning by his shoulder, the crown fire swelling every other beat.' }),
    summon_in: S => fin({ len: 2, q: 'beat', name: 'Draws from the soul',
      tr: seq([[0, {}], [.2, { 'armL.rx': -1.05, 'armL.rz': -.6, 'head.rx': .22, 'torso.rx': .1, 'rider.crouch': .3, 'armR.rx': .15 }, 's'],
        [.36, { 'armL.rx': -1.35, 'armL.rz': -.25, 'head.rx': .1, 'fx.glow': 1.5 }, 's'],
        [.5, { 'armL.rx': -1.55, 'armL.rz': .95, 'upper.ry': .25, 'head.ry': .3, 'head.rx': -.12, 'torso.rx': -.08, 'rider.crouch': .1, 'fx.glow': 2 }, 'b'],
        [.75, { 'armL.rx': -1.4, 'armL.rz': .8, 'upper.ry': .2, 'fx.glow': .8 }, 's'], [1, {}, 's']]),
      ev: [[.36, 'glyph'], [.5, 'summon']], note: 'He reaches into his own ribcage, pulls a card of cold fire out of his soul and flings it out on the beat. The card where his hand was stays where it is: he never plays that one.' }),
    victory: S => { const L = 8, tr = merge(seq([[0, {}], [.1, { 'rider.crouch': .6, 'head.rx': .3, 'torso.rx': .1 }, 'i'],
        [.25, { 'rider.py': 3, 'lift.py': 3, 'rider.crouch': -.15, 'torso.rx': -.12, 'armL.rz': 2.7, 'armR.rz': -1.9, 'armR.rx': -.6, 'head.rx': -.4, 'fx.glow': 2 }, 'o'],
        [.45, { 'rider.py': 2, 'lift.py': 3.5, 'armL.rz': 2.5, 'head.rx': -.5, 'fx.glow': 1.4 }, 's'],
        [.62, { 'rider.py': 0, 'lift.py': 2.5, 'rider.crouch': .7, 'torso.rx': -.2, 'armL.rz': .6, 'armL.rx': -.25, 'armR.rx': -1.1, 'armR.rz': -.25, 'head.rx': -.1, 'head.ry': -.35, 'fx.glow': 1 }, 's'],
        [.88, { 'lift.py': 1.5, 'head.ry': .2 }, 's'], [1, {}, 's']]),
        { 'demo.ry': [[0, 0], [.25, 0], [.6, -TAU, 'x'], [1, -TAU]], 'held.ry': [[0, 0], [.62, 0], [.9, TAU, 's'], [1, TAU]] });
      addTo(tr, 'head.rx', L, shake(L, .09, 2, 2.4, 4.4)); addTo(tr, 'upper.ry', L, shake(L, .04, 2, 2.4, 4.4, .25));
      return fin({ name: 'Victory: still my turn', len: L, q: 'bar', tr, ev: [[.25, 'victory'], [.62, 'glyph']],
        note: 'He rises with his fist and the card raised high, the crown fire roaring, turns once on the beat while his skull rattles with laughter, then sits back down on his throne of air to admire the card he still has not played.' }); },
    defeat: S => { const L = 8, tr = seq([[0, {}],
        [.08, { 'torso.rx': -.3, 'head.rx': -.4, 'head.rz': .28, 'board.rx': .25, 'lift.px': -2, 'armL.rz': .9, 'armR.rz': -.8, 'fx.dim': .3 }, 'o'],
        [.3, { 'rider.crouch': 1.15, 'torso.rx': .5, 'head.rx': .45, 'head.rz': .2, 'armL.rx': -.7, 'armL.rz': .1, 'armR.rx': -.35, 'armR.rz': -.1, 'board.rx': -.08, 'lift.px': 0, 'lift.py': -4, 'fx.dim': .55, 'fx.trail': -1 }, 's'],
        [.55, { 'held.py': -1, 'held.rx': -.4, 'lift.py': -5.5, 'fx.dim': .65 }, 's'],
        [.78, { 'held.py': -5, 'held.pz': 2, 'held.rx': -1.45, 'head.rx': .65, 'head.rz': .24, 'lift.py': -7, 'lift.rz': -.06, 'fx.dim': .78 }, 's'],
        [1, { 'lift.py': -7.5, 'fx.dim': .82 }, 's']], true);
      return fin({ name: 'Defeat: the turn ends', len: L, q: 'bar', tr, ev: [[.05, 'ko'], [.1, 'defeat']],
        note: 'Struck, the crown knocked askew, he sinks to one knee on the dimming card with his hand on his knee. The card where his hand was finally drifts down and lies face down on the card: his turn is over. He stays on the card.' }); },
    meet_talk: S => fin({ len: 4, loop: true, q: 'bar', name: 'Holds forth',
      tr: { 'lift.py': osc(.6, 1, 0), 'rider.crouch': { k: [[0, .2]], o: [[-.05, 4, 0, 2]] }, 'torso.rx': -.1, 'upper.ry': { k: [[0, .12]], o: [[.05, 1, .2]] },
        'armL.rz': { k: [[0, .4]], o: [[.12, 2, 0]] }, 'armL.rx': { k: [[0, -.8]], o: [[.18, 2, .15]] }, 'armL.ry': osc(.25, 2, .3), 'armR.rx': -.55, 'armR.rz': -.1,
        'head.rx': { k: [[0, -.08]], o: [[-.07, 4, .1, 2]] }, 'head.ry': { k: [[0, .15]], o: [[.1, 1, 0]] }, 'head.rz': osc(.06, 2, .5) },
      note: 'He speaks like a king who has never been interrupted: one open hand turning grandly, chin high, the skull nodding on the beat.' }),
    hit_heavy: S => { const L = 1.5, tr = seq([[0, {}],
        [.1, { 'torso.rx': -.35, 'head.rx': -.45, 'head.rz': .3, 'rider.crouch': .4, 'armL.rz': 1.3, 'armR.rz': -1, 'board.rx': .35, 'board.ry': .3, 'lift.px': -2.5, 'held.px': -3, 'held.py': 2, 'held.rz': .6, 'fx.dim': .45 }, 'o'],
        [.4, { 'torso.rx': .15, 'head.rx': .1, 'head.rz': -.12, 'rider.crouch': .6, 'armL.rz': .3, 'armR.rz': -.3, 'board.rx': -.15, 'board.ry': -.1, 'lift.px': 0, 'held.px': -1, 'held.py': .5, 'held.rz': -.2, 'fx.dim': .2 }, 's'],
        [.7, { 'rider.crouch': .25, 'board.rx': .05, 'head.rz': .04, 'held.px': 0, 'held.py': 0, 'held.rz': 0 }, 's'], [1, {}, 'e']]);
      addTo(tr, 'head.ry', L, shake(L, .12, 4, .05, .9));
      return fin({ name: 'Hit, heavy (bones rattle)', len: L, q: 'now', add: true, tr, ev: [[.05, 'hit', 'heavy']],
        note: 'The blow rattles every bone: the skull snaps back and shivers, the crown tips, and the card is knocked out of the cold fire and drawn back to the stump as he settles.' }); },
    bail: S => { const L = 1.5, tr = seq([[0, {}],
        [.15, { 'board.rx': .5, 'board.ry': .35, 'lift.rx': .1, 'lift.px': -1.5, 'rider.crouch': .9, 'torso.rx': .25, 'armL.rz': 1.5, 'armR.rz': -1.1, 'head.rx': .3, 'head.rz': .2, 'held.px': -2, 'held.py': 2, 'lift.py': -1.5, 'fx.dim': .4 }, 'o'],
        [.45, { 'board.rx': -.3, 'board.ry': -.2, 'lift.rx': -.08, 'lift.px': 0, 'rider.crouch': .85, 'torso.rx': .15, 'armL.rx': -.8, 'armL.rz': .5, 'armR.rz': -.5, 'head.rz': -.1, 'held.px': -1, 'held.py': .5, 'lift.py': -1, 'fx.dim': .3 }, 's'],
        [.75, { 'board.rx': .1, 'rider.crouch': .5, 'torso.rx': 0, 'armL.rz': .4, 'head.rz': 0, 'held.px': 0, 'held.py': 0, 'fx.dim': .1 }, 's'], [1, {}, 'e']]);
      addTo(tr, 'head.ry', L, shake(L, .1, 4, .1, .8));
      return fin({ name: 'Bail (the throne bucks)', len: L, unit: 'sim', q: 'now', tr, ev: [[.1, 'hit', 'bail']],
        note: 'The card bucks and spins under him; he drops into a stately crouch with the crown rattling and the floating card knocked loose, and stands again as Flow resets. His feet never leave the card.' }); },
    cruise: S => fin({ len: 2, loop: true, q: 'beat', mood: true, name: 'Cruise (carried like a throne)',
      tr: { 'lift.py': osc(.6, 1, 0), 'lift.rx': osc(.02, 1, .25), 'rider.crouch': { k: [[0, .3]], o: [[-.05, 2, 0, 2]] }, 'torso.rx': -.08,
        'head.rx': { k: [[0, -.08]], o: [[-.04, 2, .1, 2]] }, 'head.ry': osc(.08, 1, 0), 'armL.rz': { k: [[0, .35]], o: [[.03, 1, 0]] }, 'armL.rx': -.3,
        'armR.rx': { k: [[0, -.6]], o: [[.05, 1, .3]] }, 'armR.rz': -.28, 'fx.trail': .6 },
      note: 'Rides as if carried on a throne: upright, leaning back, chin high, the knees barely giving; the card floats ahead of his hip.' }),
    air: S => fin({ len: 2, loop: true, q: 'now', name: 'In the air (royal hang)',
      tr: { 'rider.crouch': { k: [[0, .25]], o: [[.04, 1, 0]] }, 'rider.py': { k: [[0, 1.4]], o: [[.4, 1, .25]] }, 'board.py': .8, 'torso.rx': -.1,
        'armL.rz': { k: [[0, .9]], o: [[.1, 1, 0]] }, 'armR.rz': { k: [[0, -.8]], o: [[.08, 1, .5]] }, 'armR.rx': -.4, 'head.rx': -.15,
        'board.rz': osc(.04, 1, .1), 'lift.py': osc(.3, 1, 0), 'demo.py': { k: [[0, 18]], o: [[2, 1, 0]] } },
      note: 'He hangs as if the air owes him: leaning back, arms opened like a king receiving, the card held out at his side.' }),
    land_heavy: S => { const L = 1.5, tr = seq([[0, { 'demo.py': 8 }],
        [.12, { 'rider.crouch': .7, 'torso.rx': .18, 'head.rx': .32, 'head.rz': .12, 'armL.rz': .35, 'armR.rz': -.35, 'lift.py': -2.2, 'board.rz': -.08, 'demo.py': 0, 'fx.glow': 1 }, 'i'],
        [.26, { 'head.rx': -.12, 'head.rz': -.1 }, 'o'], [.5, { 'rider.crouch': .25, 'torso.rx': 0, 'head.rx': .04, 'head.rz': .02, 'lift.py': .4, 'fx.glow': .3 }, 's'], [1, {}, 'e']]);
      addTo(tr, 'head.ry', L, shake(L, .08, 4, .2, .9));
      return fin({ name: 'Land, heavy (the crown jolts)', len: L, unit: 'beat', q: 'now', tr, ev: [[.12, 'land', 'heavy']],
        note: 'Stiff old bones: he barely bends, the skull drops and bounces back with a rattle, the crown jolting on his head.' }); },
    stun: S => fin({ len: 4, loop: true, q: 'now', name: 'Stunned (skull loose)',
      tr: { 'board.rx': osc(.3, 4, 0), 'board.rz': osc(.16, 3, .2), 'board.ry': osc(.14, 2, .5), 'lift.py': { k: [[0, -1.1]], o: [[.7, 4, 0, 1]] }, 'rider.crouch': { k: [[0, .6]], o: [[.08, 4, 0]] },
        'upper.rz': osc(.12, 3, .3), 'torso.rx': { k: [[0, .1]], o: [[.08, 4, .2]] }, 'head.rz': osc(.28, 4, 0), 'head.ry': osc(.3, 2, .2), 'head.rx': { k: [[0, .15]], o: [[.1, 8, 0]] },
        'armL.rz': { k: [[0, 1.2]], o: [[.5, 4, 0]] }, 'armR.rz': { k: [[0, -1]], o: [[.4, 4, .3]] }, 'held.px': osc(2, 2, 0), 'held.pz': osc(2, 2, .25), 'fx.dim': .3, 'fx.trail': -.4 },
      note: 'The skull lolls loose on the neck and rattles, the arms flail for balance, and the card where his hand was circles the stump while the card wobbles under him. He never falls.' })
  }
};
// every other shared move: when the back arm moves or the spine bends, the card and the head go with it
{ const S = Object.assign({}, M.STYLE0, def.style);
  for (const id of M.CAT) { if (def.clips[id]) continue; const L = M.LIB[id]; let b = null; try { b = L.gen(S, def); } catch (e) { b = null; } if (!b || !b.tr) continue;
    if (hasRot(b.tr, 'armR', .25) || hasRot(b.tr, 'torso', .15)) def.clips[id] = (S, base) => fin(base); } }
M.cast('vesh', def);
})(typeof window !== 'undefined' ? window : globalThis);
