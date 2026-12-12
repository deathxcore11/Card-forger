// ---------- Motion cast: Corvin, Gravekeeper (The Open Desert, Dark). DESIGN ONLY. Parts: card trail legs torso armL armR head.
// How he moves: still as a headstone, then a crow. He stands bolt upright in his long coat, leans on the lantern pole, and almost nothing
// moves, until the beak snaps round to one side as if somebody said his name. Bows and leans come from the ankles, stiff as a plank: he has
// no give in the knees and wants none. The lantern is his only flourish: it sways, it is raised to see you by, and it is lowered over the
// open plot. Polite, patient, faintly menacing. Map tempo 62/68/54: long stillness broken by sharp head ticks that land on the beat.
// Rig notes (seen on the sheets): the lantern pole is part of armR and runs from the card to above his hat; armR.rx > 0 tips the lantern
// forward toward you, armR.rz > 0 plants the foot of the pole toward the nose and swings the lantern back, armR.py lifts the whole pole.
// The shovel and the crow are fixed to his back and hat. His torso pivot is at his boots, so the coat is the whole body: here torso
// rotations carry head and arms with them (spine), and the shared moves' waist bends are halved into a stiff lean from the ankles.
(function (G) {
'use strict';
const M = G.DSMotion, { merge, osc, TAU, PI } = M;
const P = { torso: [0, 4, 0], armL: [4, 24, 0], armR: [-4, 24, 0], head: [0, 27, 0] };
const KIDS = ['head', 'armL', 'armR'];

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
const maxAbs = (q) => { if (q == null) return 0; let m = 0; for (let i = 0; i <= 40; i++) m = Math.max(m, Math.abs(M.at(q, i / 40, 1))); return m; };
const hasRot = (tr, n, lim) => ['rx', 'ry', 'rz'].some(a => maxAbs(tr[n + '.' + a]) > lim);
const write = (tr, part, L, add) => { for (let k = 0; k < 6; k++) { const ch = part + '.' + AXS[k], own = tr[ch], o = oscOf(own); let any = false;
  const n = add.length - 1, keys = add.map((d, i) => { const t = i / n, v = (own == null ? 0 : (o ? keysOnly(own, t) : M.at(own, t, 1))) + d[k]; if (Math.abs(d[k]) > 1e-4) any = true; return [t, v, 'l']; });
  if (any) tr[ch] = o ? { k: keys, o } : keys; } };
// the coat carries the head and arms: a lean is the whole man tipping from the boots
const spine = c => { const tr = c.tr; if (!hasRot(tr, 'torso', .015)) return; const L = c.len || 2, n = Math.max(32, Math.ceil(L * 20)), adds = {}; KIDS.forEach(k => adds[k] = []);
  for (let i = 0; i <= n; i++) { const t = i / n, g = a => { const q = tr['torso.' + a]; return q == null ? 0 : M.at(q, t, 1); }, rx = g('rx'), ry = g('ry'), rz = g('rz');
    for (const k of KIDS) { const pp = a => { const q = tr[k + '.' + a]; return q == null ? 0 : M.at(q, t, 1); };
      const v = [P[k][0] + pp('px') - P.torso[0], P[k][1] + pp('py') - P.torso[1], P[k][2] + pp('pz') - P.torso[2]], w = rot(rx, ry, rz, v);
      adds[k].push([w[0] - v[0], w[1] - v[1], w[2] - v[2], rx, ry, rz]); } }
  for (const k of KIDS) write(tr, k, L, adds[k]); };
const fin = c => { c = Object.assign({}, c); c.tr = Object.assign({}, c.tr); spine(c); return c; };
// a shared move's waist bend becomes half as much lean from the ankles
const stiff = c => { c = Object.assign({}, c); c.tr = Object.assign({}, c.tr); for (const n of ['torso', 'upper']) for (const a of ['rx', 'rz']) { const q = c.tr[n + '.' + a]; if (q != null && (n === 'torso' || maxAbs(q) > .25)) c.tr[n + '.' + a] = bake(c.len || 2, t => .5 * M.at(q, t, 1)); } return fin(c); };
const B = (b, L) => b / L;
const circle = (b0, b1, R, L) => { const px = [[0, 0], [B(b0, L), 0]], pz = [[0, 0], [B(b0, L), 0]], ry = [[0, 0], [B(b0, L), 0]];
  for (let i = 1; i <= 32; i++) { const u = i / 32, th = TAU * M.EASE.s(u), t = B(b0 + (b1 - b0) * u, L); px.push([t, R * Math.sin(th), 'l']); pz.push([t, R * (1 - Math.cos(th)), 'l']); ry.push([t, -th, 'l']); }
  return { 'demo.px': px, 'demo.pz': pz, 'demo.ry': ry }; };
// a crow's head tick: hold, then snap to the new angle so it lands on beat b
const tick = (L, list) => { const k = [[0, list[0][1]]]; for (let i = 1; i < list.length; i++) { const [b, v] = list[i]; k.push([B(Math.max(0, b - .18), L), list[i - 1][1], 's'], [B(b, L), v, 'o']); } k.push([1, list[list.length - 1][1], 's']); return k; };

const LINE = "I keep a plot open. Not for you. Not yet.";
const def = {
  name: 'Corvin', about: 'Still as a headstone, then a crow: bolt upright in the long coat, leaning on the lantern pole, the beak snapping round on the beat as if someone said his name. Bows from the ankles, never from the knees.',
  style: { w: .62, snap: .72, float: .3, flair: .3, bounce: .15, lean: .35, tuck: .3, arms: 'tight', spin: 1, el: 'Dark', glow: 0xffc46a, accent: 0x4a4a58 },
  clips: {
    idle: S => fin({ len: 4, loop: true, q: 'bar', mood: true, name: 'Keeps the vigil',
      tr: { 'lift.py': osc(.5, 1, 0), 'lift.rx': osc(.015, 1, .25), 'rider.crouch': { k: [[0, .08]], o: [[-.03, 4, 0, 2]] }, 'torso.rz': { k: [[0, .035]], o: [[.006, 4, 0, 2]] },
        'head.ry': [[0, 0], [.2, 0], [.25, .3, 'o'], [.58, .3], [.625, -.16, 'o'], [.83, -.16], [.875, 0, 'o'], [1, 0]],
        'head.rz': [[0, 0], [.2, 0], [.25, .12, 'o'], [.58, .12], [.625, -.08, 'o'], [.83, -.08], [.875, 0, 'o'], [1, 0]],
        'armR.rz': osc(.02, 1, .3), 'armR.rx': { k: [[0, .06]], o: [[.025, 2, .1]] }, 'armL.rx': -.15, 'armL.rz': .05,
        'fx.glow': { k: [[0, .25]], o: [[-.2, 2, 0, 2]] } },
      note: 'Stands like a headstone, leaning a little on the lantern pole; the lantern sways and breathes every other beat. The beak ticks to one side on beat two, to the other on the and of three, like a crow listening.' }),
    fidget_a: S => { const L = 8, tr = seq([[0, {}],
        [B(1, L), { 'head.ry': -1.1, 'head.rz': -.15 }, 'o'],
        [B(2.5, L), { 'upper.ry': -.45, 'head.ry': -.8 }, 's'],
        [B(3, L), { 'armR.rx': .35, 'armR.rz': -.2, 'armR.py': 1.5, 'fx.glow': 1.2 }, 's'],
        [B(3.5, L), { 'head.rz': .3 }, 'o'], [B(4, L), { 'head.rz': -.22 }, 'o'], [B(5, L), { 'head.rz': 0, 'head.rx': .1 }, 's'],
        [B(6.5, L), { 'upper.ry': 0, 'head.ry': .15, 'head.rx': 0, 'armR.rx': 0, 'armR.rz': 0, 'armR.py': 0, 'fx.glow': .3 }, 's'],
        [B(7, L), { 'head.ry': -.55, 'head.rz': -.1 }, 'o'], [B(7.5, L), { 'head.ry': 0, 'head.rz': 0 }, 'o'], [1, {}, 's']]);
      return fin({ name: 'Somebody said his name', len: L, q: 'bar', tr, ev: [[B(1, L), 'glyph']],
        note: 'The beak snaps over his shoulder on the beat as if somebody said his name; his body follows slowly and he lifts the lantern toward the sound, cocking his head one way, then the other. Nobody. He turns back, and snaps round once more just to be sure.' }); },
    fidget_b: S => { const L = 8, tr = seq([[0, {}],
        [B(1, L), { 'head.rx': .45, 'armR.rx': .45 }, 's'],
        [B(2.5, L), { 'torso.rx': .16, 'head.rx': .5, 'armL.rx': -2.55, 'armL.rz': .3 }, 's'],
        [B(3.5, L), { 'torso.rx': .2, 'head.rx': .62, 'armL.rx': -2.4, 'fx.dim': .2 }, 's'],
        [B(5.5, L), { 'torso.rx': .2, 'head.rx': .6 }, 's'],
        [B(6, L), { 'torso.rx': 0, 'head.rx': -.05, 'armL.rx': -.55, 'armL.rz': .1, 'armR.rx': 0, 'fx.dim': 0 }, 'o'],
        [B(6.5, L), { 'armL.rx': -.3 }, 's'], [B(6.75, L), { 'armL.rx': -.55 }, 's'], [B(7, L), { 'armL.rx': -.2, 'head.ry': .3 }, 'o'], [1, {}, 's']]);
      return fin({ name: 'Tips his hat to the open plot', len: L, q: 'bar', tr,
        note: 'He looks down at the grave-marker card and holds the lantern out over it, bows stiffly from the ankles and tips his hat. A moment of silence while the lantern dims; then he straightens with a snap, tugs his coat twice, and ticks his beak back to you.' }); },
    taunt: S => { const L = 2, tr = seq([[0, {}], [B(.4, L), { 'armL.rx': -1.5, 'armL.rz': .2, 'head.rz': .25, 'head.ry': .2 }, 'o'],
        [B(.9, L), { 'armL.rx': -1.78, 'head.rz': -.2 }, 'o'], [B(1.3, L), { 'armL.rx': -1.3 }, 's'], [B(1.6, L), { 'armL.rx': -.4, 'head.rx': .25, 'head.rz': 0, 'head.ry': .1 }, 's'], [1, {}, 's']]);
      return fin({ name: 'Measured for a plot', len: L, q: 'beat', tr, ev: [[B(.4, L), 'taunt']],
        note: 'He holds a gloved hand up at arm\'s length and sizes you up from hat to boots, the beak cocked one way and then the other, then gives one slow nod. You will fit.' }); },
    signature: S => { const L = 3, tr = merge(seq([[0, { 'torso.rx': .06 }],
        [.1, { 'armR.rz': .4, 'torso.rz': -.12, 'torso.rx': .1, 'head.rx': .2, 'rider.crouch': .6, 'fx.glow': .8 }, 'o'],
        [.25, { 'rider.py': 5, 'board.py': 3.5, 'demo.py': 16, 'torso.rz': -.2, 'armR.rz': .1, 'armL.rz': 1.3, 'armL.rx': -.3, 'rider.crouch': .4, 'head.rx': 0, 'fx.trail': 1.5 }, 'o'],
        [.45, { 'rider.py': 7.5, 'board.py': 5, 'demo.py': 30, 'torso.rz': 0, 'torso.rx': -.08, 'armL.rz': 2, 'armL.rx': 0, 'armR.rz': -1.05, 'head.rx': -.3, 'fx.glow': 2, 'fx.trail': 2 }, 'o'],
        [.6, { 'rider.py': 7.8, 'board.py': 5.2, 'demo.py': 31, 'armL.rz': 2.05, 'armR.rz': -1.1, 'head.rx': -.25 }, 's'],
        [.7, { 'rider.py': 5, 'board.py': 3.5, 'demo.py': 22, 'armL.rz': .3, 'armL.rx': -.6, 'armR.rz': -.1, 'rider.crouch': .7, 'torso.rx': .12, 'head.rx': .3, 'fx.glow': 1 }, 's'],
        [.86, { 'rider.py': 0, 'board.py': 0, 'demo.py': 0, 'lift.py': -1.6, 'rider.crouch': .9, 'torso.rx': .1, 'head.rx': .15, 'armL.rz': .1, 'armL.rx': -.2, 'fx.trail': .5 }, 'i'],
        [1, {}, 'b']]),
        { 'board.rz': [[0, 0], [.15, 0], [.72, TAU, 's'], [1, TAU]], 'head.ry': tick(L, [[0, 0], [1.4, .35], [1.9, -.3], [2.4, 0]]) });
      return fin({ name: 'The Lantern Boneless (signature)', len: L, unit: 'sim', q: 'now', grp: 'Specials', tr,
        ev: [[.1, 'pop'], [.12, 'trick', 'The Lantern Boneless'], [.45, 'glyph'], [.86, 'land', 'special']],
        note: 'He plants the foot of the lantern pole and vaults off it, the card wrapping end over end round his boots underneath him. At the top he hangs like a crow with the coat and the lantern flung wide, the beak ticking left and right, then folds and drops straight down onto the card like a dropped stone.' }); },
    story_entrance: S => { const L = 20, tr = merge(seq([[0, { 'torso.rx': .12, 'head.rx': .5, 'armR.rx': -.2, 'fx.dim': .5, 'fx.glow': 1 }],
        [B(4, L), {}, 's'],
        [B(5.5, L), { 'armR.rx': .3, 'armR.py': 1.5, 'fx.glow': 1.6 }, 's'],
        [B(6.5, L), { 'torso.rx': 0, 'head.rx': -.05, 'fx.dim': 0 }, 'o'],
        [B(7.5, L), { 'armR.rx': .38, 'armR.py': 1, 'fx.glow': .8 }, 's'],
        [B(11, L), { 'armR.rx': .3, 'armR.py': .5 }, 's'],
        [B(12.5, L), { 'armR.rx': .5, 'armR.rz': -.2, 'armR.py': 2, 'fx.glow': 1.4 }, 's'],
        [B(13.5, L), { 'armL.rx': -.75, 'armL.rz': -.3, 'head.rx': .35 }, 's'],
        [B(14.5, L), { 'armL.rx': -1.6, 'armL.rz': .1, 'head.rx': 0 }, 'o'],
        [B(15.5, L), { 'armL.rx': -.3, 'armL.rz': 0, 'armR.rx': .55, 'armR.rz': 0, 'armR.py': 0, 'torso.rx': .1, 'head.rx': .3, 'fx.glow': .6 }, 's'],
        [B(16, L), { 'armR.rx': -.1, 'armR.rz': -.35, 'armR.py': 2.5, 'torso.rx': -.03, 'head.rx': -.35, 'fx.glow': 2 }, 'b'],
        [B(17, L), { 'armR.rx': .1, 'armR.rz': -.2, 'armR.py': 1.5, 'head.rx': -.2, 'fx.glow': .8 }, 's'],
        [B(18, L), { 'armL.rx': -2.55, 'armL.rz': .3, 'head.rx': .3, 'torso.rx': .1 }, 's'],
        [B(19, L), { 'armL.rx': -.4, 'armL.rz': .05, 'head.rx': 0, 'torso.rx': 0 }, 's'],
        [1, {}, 's']]),
        circle(7, 11, 16, L),
        { 'head.ry': tick(L, [[0, 0], [8, .45], [9, -.35], [10, .5], [11, 0], [11.5, .15], [16, 0]]), 'head.rz': tick(L, [[0, 0], [11.5, .22], [14.5, -.18], [16, 0]]) });
      addTo(tr, 'armL.ry', L, shake(L, .3, 2, 14.5, 15.5));
      return fin({ name: 'The lantern comes first', len: L, q: 'bar', mouthOpen: 4, tr, line: LINE,
        ev: [[B(3, L), 'mouth_rise'], [B(4, L), 'mouth_open'], [B(6.5, L), 'mouth_out'], [B(13.5, L), 'glyph'], [B(16, L), 'summon', 'Hollow Shade']],
        note: 'Out of the beak mask the lantern comes first, then the bowed hat, and his head comes up with a snap. He rides one slow circle with the lantern held out, the beak ticking to each side on the beat as if counting graves. Facing you, he cocks his head, raises the lantern to see you by, points down at the open plot and lifts one finger: not yet. He lowers the lantern over the card and the Hollow Shade rises out of its light on the beat. He tips his hat.' }); },
    select_pose: S => fin({ len: 8, loop: true, q: 'bar', name: 'Picked: lantern raised',
      tr: { 'lift.py': osc(.8, 2, 0), 'rider.crouch': { k: [[0, .08]], o: [[-.03, 8, 0, 2]] }, 'upper.ry': { k: [[0, .3]], o: [[.03, 1, 0]] },
        'armR.rx': { k: [[0, .3]], o: [[.03, 2, .2]] }, 'armR.rz': { k: [[0, -.15]], o: [[.02, 2, 0]] }, 'armR.py': 1.2, 'armL.rx': -.9, 'armL.rz': -.45,
        'head.ry': [[0, .35], [.45, .35], [.5, .05, 'o'], [.95, .05], [1, .35, 'o']], 'head.rz': { k: [[0, .12]], o: [[.05, 2, .3]] },
        'fx.glow': { k: [[0, .6]], o: [[-.4, 4, 0, 2]] } },
      note: 'Three-quarter to you, the lantern raised forward to see you by, a gloved hand at his lapel, the beak cocked and ticking away and back every bar.' }),
    summon_in: S => fin({ len: 2, q: 'beat', name: 'Lantern call',
      tr: seq([[0, {}], [.2, { 'armR.rx': .5, 'torso.rx': .1, 'head.rx': .35 }, 's'],
        [.45, { 'armR.rx': -.15, 'armR.rz': -.3, 'armR.py': 2, 'torso.rx': -.03, 'head.rx': -.3, 'fx.glow': 2 }, 'b'],
        [.7, { 'armR.rx': -.1, 'armR.rz': -.25, 'armR.py': 1.8, 'head.rx': -.2, 'fx.glow': 1 }, 's'], [1, {}, 's']]),
      ev: [[.45, 'summon']], note: 'He swings the lantern low over the card as if over a grave, then raises it on the beat: the summon climbs out of the light.' }),
    victory: S => { const L = 8, tr = merge(seq([[0, {}], [.1, { 'head.ry': -.4 }, 'o'],
        [.22, { 'torso.rx': .2, 'head.rx': .5, 'head.ry': 0, 'armL.rx': -2.5, 'armL.rz': .3 }, 's'],
        [.4, { 'torso.rx': -.04, 'head.rx': -.25, 'armL.rx': -.3, 'armL.rz': .1, 'armR.py': 2.5, 'armR.rz': -.35, 'armR.rx': .1, 'lift.py': 3, 'fx.glow': 2 }, 'o'],
        [.7, { 'lift.py': 3.5, 'head.rx': -.1, 'head.rz': .2, 'fx.glow': 1.2 }, 's'],
        [.9, { 'armR.py': .5, 'armR.rz': -.05, 'lift.py': 1, 'head.rz': 0 }, 's'], [1, {}, 's']]),
        { 'demo.ry': [[0, 0], [.4, 0], [.8, TAU, 's'], [1, TAU]] });
      return fin({ name: 'Victory: another for the plot', len: L, q: 'bar', tr, ev: [[.4, 'victory']],
        note: 'A tick of the beak toward the fallen, a stiff bow and a tip of the hat, then the lantern raised high in salute while he turns once, slowly, on the beat.' }); },
    defeat: S => { const L = 8, tr = seq([[0, {}],
        [.08, { 'torso.rx': -.22, 'head.rx': -.3, 'head.ry': .3, 'board.rx': .2, 'lift.px': -2, 'armR.rz': -.3, 'fx.dim': .3 }, 'o'],
        [.3, { 'rider.crouch': 1.2, 'torso.rx': .22, 'head.rx': .5, 'head.ry': 0, 'armR.rx': -.12, 'armR.rz': .05, 'armL.rx': -.4, 'board.rx': -.06, 'lift.px': 0, 'lift.py': -4, 'fx.dim': .5, 'fx.trail': -1 }, 's'],
        [.5, { 'armL.rx': -2.5, 'armL.rz': .3, 'head.rx': .6, 'fx.dim': .6 }, 's'],
        [.65, { 'armL.rx': -2.45, 'lift.py': -5.5 }, 's'],
        [.8, { 'armL.rx': -.5, 'armL.rz': .05, 'head.rx': .7, 'torso.rx': .2, 'lift.py': -7, 'lift.rz': .05, 'fx.dim': .8 }, 's'],
        [1, { 'lift.py': -7.5, 'fx.dim': .82 }, 's']], true);
      return fin({ name: 'Defeat: not yet', len: L, q: 'bar', tr, ev: [[.05, 'ko'], [.1, 'defeat']],
        note: 'Knocked stiffly back, he sinks with the card and leans his weight on the lantern pole like a man at a graveside. He tips his hat to himself as the lantern dims, and bows his head. He stays on the card.' }); },
    meet_talk: S => fin({ len: 4, loop: true, q: 'bar', name: 'Speaks low',
      tr: { 'lift.py': osc(.5, 1, 0), 'rider.crouch': { k: [[0, .08]], o: [[-.03, 4, 0, 2]] }, 'armL.rx': { k: [[0, -1.15]], o: [[-.12, 4, 0, 2]] }, 'armL.rz': .12,
        'head.ry': [[0, .1], [.45, .1], [.5, -.15, 'o'], [.95, -.15], [1, .1, 'o']], 'head.rz': osc(.12, 2, .2), 'head.rx': osc(-.04, 4, .1, 2),
        'armR.rz': osc(.02, 1, .3), 'armR.rx': .08 },
      note: 'He talks the way he stands: still, one gloved finger raised and tapping the air on each beat, the beak cocking from side to side.' }),
    hit_heavy: S => { const L = 1.5, tr = seq([[0, {}],
        [.1, { 'torso.rx': -.28, 'head.rx': -.4, 'head.ry': .3, 'armR.rz': -.4, 'armL.rz': .9, 'board.rx': .35, 'board.ry': .3, 'lift.px': -2.5, 'fx.dim': .45 }, 'o'],
        [.35, { 'torso.rx': .1, 'head.rx': .1, 'head.ry': -.1, 'armR.rz': .25, 'armL.rz': .2, 'board.rx': -.15, 'board.ry': -.1, 'lift.px': 0, 'fx.dim': .2 }, 's'],
        [.55, { 'torso.rx': -.03, 'armR.rz': -.1, 'board.rx': .04 }, 's'], [.78, { 'armL.rx': -.55, 'armR.rz': .03 }, 's'], [1, {}, 'e']]);
      return fin({ name: 'Hit, heavy (rocks like a plank)', len: L, q: 'now', add: true, tr, ev: [[.05, 'hit', 'heavy']],
        note: 'He rocks back stiff as a plank from the boots, the lantern swinging wildly on its pole, then rights himself and tugs his coat straight as if nothing happened.' }); },
    cruise: S => fin({ len: 2, loop: true, q: 'beat', mood: true, name: 'Cruise (the hearse)',
      tr: { 'lift.py': osc(.5, 1, 0), 'lift.rx': osc(.015, 1, .25), 'rider.crouch': { k: [[0, .1]], o: [[-.03, 2, 0, 2]] }, 'torso.rz': .03,
        'armR.rx': { k: [[0, .25]], o: [[.04, 1, 0]] }, 'armR.rz': osc(.03, 1, .25), 'armL.rx': -.2,
        'head.ry': [[0, .12], [.4, .12], [.5, -.1, 'o'], [.9, -.1], [1, .12, 'o']], 'fx.trail': .4 },
      note: 'Rides like a hearse: bolt upright, the lantern held out ahead and swinging, the beak ticking from side to side on the beat.' }),
    land_heavy: S => { const L = 1.5, tr = seq([[0, { 'demo.py': 8 }],
        [.12, { 'torso.rx': .1, 'rider.crouch': .5, 'head.rx': .28, 'armR.rz': -.25, 'lift.py': -2.4, 'board.rz': -.1, 'demo.py': 0, 'fx.glow': 1 }, 'i'],
        [.3, { 'head.rx': -.15, 'armR.rz': .2, 'torso.rx': 0, 'rider.crouch': .1 }, 'o'], [.55, { 'armR.rz': -.08, 'head.rx': 0, 'lift.py': .3, 'fx.glow': .2 }, 's'], [1, {}, 'e']]);
      return fin({ name: 'Land, heavy (dropped like a coffin)', len: L, unit: 'beat', q: 'now', tr, ev: [[.12, 'land', 'heavy']],
        note: 'Straight-legged and stiff: he comes down like a dropped coffin, no give in the knees, the beak snaps up and the lantern swings on after him.' }); },
    bail: S => fin({ len: 1.5, unit: 'sim', q: 'now', name: 'Bail (rides it out stiff)',
      tr: seq([[0, {}], [.15, { 'board.rx': .9, 'board.ry': .6, 'lift.rx': .15, 'torso.rx': .12, 'armR.rz': -.5, 'armL.rz': 1.2, 'head.rx': .3, 'head.ry': .4, 'lift.py': -2, 'fx.dim': .4 }, 'o'],
        [.45, { 'board.rx': -.5, 'board.ry': -.3, 'lift.rx': -.1, 'torso.rx': -.06, 'armR.rz': .3, 'armL.rz': .5, 'head.rx': .1, 'head.ry': -.3, 'lift.py': -1.5, 'fx.dim': .3 }, 's'],
        [.75, { 'board.rx': .15, 'board.ry': 0, 'lift.rx': 0, 'torso.rx': 0, 'armR.rz': -.1, 'armL.rz': .1, 'armL.rx': -.5, 'head.ry': 0, 'head.rx': 0, 'lift.py': 0, 'fx.dim': .1 }, 's'], [1, {}, 'e']]),
      ev: [[.1, 'hit', 'bail']], note: 'The card bucks and spins out under him; he stays upright as a post, the lantern flung out and swinging back, and tugs his coat straight as Flow resets.' }),
    look_back: S => ({ len: 2, q: 'beat', add: true, name: 'Look back (crow snap)',
      tr: seq([[0, {}], [.1, { 'head.ry': -1.15, 'head.rz': -.1 }, 'o'], [.3, { 'head.rz': .2 }, 'o'], [.45, { 'upper.ry': -.18 }, 's'], [.7, { 'head.ry': -1.1 }, 's'], [.78, { 'head.ry': 0, 'head.rz': 0, 'upper.ry': 0 }, 'o'], [1, {}, 's']]),
      note: 'The beak snaps over the shoulder like a crow and holds there, cocked; the body barely follows. Then it snaps back.' }),
    stun: S => fin({ len: 4, loop: true, q: 'now', name: 'Stunned (the lantern swings)',
      tr: { 'board.rx': osc(.3, 4, 0), 'board.rz': osc(.16, 3, .2), 'board.ry': osc(.14, 2, .5), 'lift.py': { k: [[0, -1.1]], o: [[.7, 4, 0, 1]] }, 'rider.crouch': { k: [[0, .5]] },
        'torso.rx': osc(.06, 4, .1), 'torso.rz': osc(.06, 3, .3), 'armR.rz': osc(.3, 2, 0), 'armR.rx': osc(.2, 2, .25), 'armL.rz': { k: [[0, .9]], o: [[.4, 4, 0]] },
        'head.rz': osc(.3, 4, 0), 'head.ry': osc(.35, 2, .2), 'fx.dim': .3, 'fx.trail': -.4 },
      note: 'The card wobbles under him and the lantern swings in great arcs on its pole; he keeps his feet, the beak lolling like a dazed crow. He never falls.' })
  }
};
// every other shared move: a waist bend becomes a stiff lean from the ankles, and the head and arms go with it
{ const S = Object.assign({}, M.STYLE0, def.style);
  for (const id of M.CAT) { if (def.clips[id]) continue; const L = M.LIB[id]; let b = null; try { b = L.gen(S, def); } catch (e) { b = null; } if (!b || !b.tr) continue;
    if (hasRot(b.tr, 'torso', .12) || hasRot(b.tr, 'upper', .25)) def.clips[id] = (S, base) => stiff(base); } }
M.cast('corvin', def);
})(typeof window !== 'undefined' ? window : globalThis);
