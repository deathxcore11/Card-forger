// ---------- Motion cast: Ilse, Frost Twin (Frostbound Archive, Ice; the map's first rival). DESIGN ONLY. Parts: card trail legs twin.
// Her whole body is the one `legs` part (no separate arms or head): it leans from the ankles (legs.rx toward the toes, legs.rz along the card),
// turns (legs.ry) and squashes or stretches (legs.sy, her knees). Its pivot sits at the card's centre while she stands 3.4 blocks toward the
// nose, so every clip here runs through pin(), which adds the shift that keeps her turning and leaning about her own feet.
// `twin` is the thing that came out of the Archive ice: her shape in ice, 0.9 her size, riding behind her (-x) with a blade of ice. It pivots at
// its own feet. It moves like her, a half beat late; once in a while it moves first. When they turn to look, they turn at the same moment.
// How she moves: still and exact, like ice holding a breath. No wasted motion, a small cold lean instead of a gesture. The double is the one
// who swings the blade. Tempo 76/88/66: slow, so the echo has room to be heard.
// The shared moves are written for a rider with arms and a head; Ilse's versions of all of them are made from the base moves by fromBase(),
// which turns the knees into her squash, the torso and head into her lean and turn, and gives the twin the same move a half beat behind.
(function (G) {
'use strict';
const M = G.DSMotion, { poses, merge, osc, TAU, PI } = M;
const seq = list => { const tr = poses(list, { keep: true }), last = list[list.length - 1][1]; for (const c in tr) if (!(c in last)) tr[c][tr[c].length - 1][1] = 0; return tr; };
const fnk = (f, n) => { n = n || 96; const k = []; for (let i = 0; i <= n; i++) k.push([i / n, f(i / n), 'l']); return k; };
const bump = (t, a, b) => t <= a || t >= b ? 0 : Math.sin(PI * (t - a) / (b - a));
const ramp = (t, a, b) => t <= a ? 0 : t >= b ? 1 : (t - a) / (b - a);
const ss = u => u * u * u * (u * (u * 6 - 15) + 10);
const val = (tr, ch, t) => tr[ch] == null ? 0 : M.at(tr[ch], t, 1);
// a spin that ends a whole turn round, stepped back to 0 at the end (the same pose, so nothing unwinds in the blend)
const turn = (t0, t1, r, e) => [[0, 0], [t0, 0], [t1, r, e || 'x'], [Math.min(1, t1 + .004), 0, 'h']];
const CX = 3.4, D = .9 * 37;   // her centre off the legs pivot; the double's height in blocks
// keep her turning about her own feet: the legs part pivots at the card's centre (Euler XYZ, so v = Rx(Ry(Rz c)) and the shift is c - v)
function pin(c) {
  const tr = c.tr; if (!['legs.rx', 'legs.ry', 'legs.rz'].some(k => k in tr)) return c;
  const n = Math.max(64, Math.round((c.len || 2) * 32)), px = [], py = [], pz = [];
  for (let i = 0; i <= n; i++) { const t = i / n, ax = val(tr, 'legs.rx', t), ay = val(tr, 'legs.ry', t), az = val(tr, 'legs.rz', t);
    const x1 = CX * Math.cos(az), y1 = CX * Math.sin(az), x2 = x1 * Math.cos(ay), z2 = -x1 * Math.sin(ay), y3 = y1 * Math.cos(ax) - z2 * Math.sin(ax), z3 = y1 * Math.sin(ax) + z2 * Math.cos(ax);
    px.push([t, CX - x2 + val(tr, 'legs.px', t), 'l']); py.push([t, -y3 + val(tr, 'legs.py', t), 'l']); pz.push([t, -z3 + val(tr, 'legs.pz', t), 'l']); }
  tr['legs.px'] = px; tr['legs.py'] = py; tr['legs.pz'] = pz; return c;
}
// Ilse's version of a shared move: the knees become her squash, the torso and head her lean and turn, the arms reaching up a little stretch.
// The twin gets the same body move half a beat behind (a loop wraps round; a one-shot catches up by the end so it still ends at rest).
function fromBase(base) {
  if (!base) return null; const tr = base.tr || {}, L = base.len || 2, n = Math.max(64, Math.round(L * 32)), out = {};
  for (const ch in tr) { const tg = ch.slice(0, ch.indexOf('.')); if (/^(lift|board|demo|fx)$/.test(tg) || (tg === 'rider' && ch !== 'rider.crouch')) out[ch] = tr[ch]; }
  const body = t => { const cr = val(tr, 'rider.crouch', t), sp = Math.max(0, Math.min(6, val(tr, 'armL.rz', t) - val(tr, 'armR.rz', t)));
    return { rx: .5 * (val(tr, 'torso.rx', t) + val(tr, 'upper.rx', t)) + .15 * val(tr, 'head.rx', t) + .12 * cr,
      rz: Math.max(-.35, Math.min(.35, .55 * (val(tr, 'torso.rz', t) + val(tr, 'upper.rz', t)))),
      ry: .5 * (val(tr, 'torso.ry', t) + val(tr, 'upper.ry', t)) + .25 * val(tr, 'head.ry', t), sy: -.14 * cr + .012 * sp }; };
  const dl = base.loop ? Math.min(.25, .5 / L) : Math.min(.28, .5 / L), lag = base.loop ? (t => (((t - dl) % 1) + 1) % 1) : (t => t - dl * Math.sin(PI * t));
  const A = [], B = []; for (let i = 0; i <= n; i++) { const t = i / n; A.push(body(t)); B.push(body(lag(t))); }
  for (const ax of ['rx', 'rz', 'ry', 'sy']) { if (A.every(p => Math.abs(p[ax]) < 1e-4)) continue;
    out['legs.' + ax] = A.map((p, i) => [i / n, p[ax], 'l']); out['twin.' + ax] = B.map((p, i) => [i / n, p[ax] * (ax === 'ry' ? 1 : .9), 'l']); }
  let bal = null; if (base.bal) { const g = base.bal['upper.rx'] || 0; bal = { 'legs.rx': .5 * g, 'twin.rx': .4 * g }; if (base.bal['lift.rx']) bal['lift.rx'] = base.bal['lift.rx']; }
  return pin(Object.assign({}, base, { tr: out, bal, note: (base.note || '') + ' Her ice double does the same a half beat behind her.' }));
}
// the double vaulting over her (or her over it): u 0..1 across the swap; the one going over rises fast and comes down late so it clears the head
const over = u => u <= 0 || u >= 1 ? 0 : Math.pow(Math.sin(PI * u), .45);
const across = u => ss(ramp(u, .14, .86));

const own = {
  idle: S => pin({ len: 4, loop: true, q: 'bar', mood: true, name: 'Back to back on the card',
    tr: { 'lift.py': osc(.6, 1, 0), 'lift.rx': osc(.02, 1, .25),
      'legs.sy': osc(.022, 4, 0, 2), 'twin.sy': osc(.022, 4, .5, 2), 'legs.rx': { k: [[0, .04]], o: [[.012, 4, .1, 2]] }, 'twin.rx': { k: [[0, .03]], o: [[.012, 4, .6, 2]] },
      'twin.py': osc(.45, 2, .25), 'legs.rz': osc(.015, 1, .8), 'twin.rz': osc(.03, 1, .3),
      'legs.ry': [[0, .3], [.44, .3], [.5, 0, 'o'], [.8, 0], [1, .3, 's']], 'twin.ry': [[0, -.5], [.44, -.5], [.5, -.05, 'o'], [.8, -.05], [1, -.5, 's']] },
    note: 'Back to back: Ilse watches the road ahead and the ice double watches the road behind, breathing on alternate half beats. On beat three they both turn to you at the same moment, hold a beat, and turn away again.' }),
  fidget_a: S => { const L = 8, b = n => n / L;
    return pin({ name: 'She cannot finish the sentence', len: L, q: 'bar',
      tr: merge(seq([[0, {}], [b(1.5), { 'legs.ry': -.6, 'twin.ry': .7, 'legs.rx': .03 }, 'x'],
        [b(2.5), { 'legs.rz': .12, 'legs.rx': .08, 'legs.sy': .03 }, 's'], [b(3), { 'legs.rx': .02 }, 's'], [b(3.5), { 'legs.rx': .1 }, 's'],
        [b(4), { 'legs.rz': .03, 'legs.rx': .02, 'legs.sy': -.02, 'twin.rz': -.15, 'twin.sy': .04, 'fx.glow': 1 }, 'o'],
        [b(4.5), { 'twin.rx': .14 }, 's'], [b(5), { 'twin.rx': -.04 }, 's'], [b(5.5), { 'twin.rx': .14 }, 's'],
        [b(6), { 'twin.rx': 0, 'twin.rz': -.06, 'legs.rx': .13, 'legs.sy': -.04, 'fx.glow': .2 }, 's'], [b(6.75), {}, 's'],
        [b(7), { 'legs.ry': 0, 'twin.ry': 0, 'legs.rx': 0, 'legs.rz': 0, 'twin.rz': 0, 'legs.sy': 0, 'twin.sy': 0, 'fx.glow': 0 }, 'o'], [1, {}, 's']]),
        { 'twin.py': fnk(t => 1.2 * bump(t, b(3.5), b(6.5))) }),
      ev: [[b(4), 'glyph']], note: 'They turn to face each other. Ilse leans in and starts to say something, two small nods, and stops. The double leans in and finishes it for her, glowing, nodding the words out. She lowers her head. On beat seven they both snap back to face front at the same instant.' }); },
  fidget_b: S => { const L = 8, b = n => n / L;
    return pin({ name: 'Reads it from the end', len: L, q: 'bar',
      tr: merge(seq([[0, {}], [b(1), { 'legs.sy': -.07, 'legs.rx': .06, 'twin.sy': .05 }, 's'], [b(2), { 'legs.sy': .04, 'legs.rx': 0, 'twin.sy': -.08, 'twin.rx': .06 }, 's'],
        [b(2.5), { 'legs.sy': 0, 'twin.sy': 0, 'twin.rx': 0 }, 's'], [b(3.5), { 'legs.ry': PI, 'twin.ry': -PI, 'fx.glow': .6 }, 'x'], [b(4.5), { 'fx.glow': .9 }, 's'],
        [b(6), { 'legs.ry': 0, 'twin.ry': 0, 'fx.glow': 1.6, 'legs.sy': .03, 'twin.sy': .03 }, 'x'], [b(6.5), { 'fx.glow': .6, 'legs.sy': 0, 'twin.sy': 0 }, 's'], [1, {}, 's']]),
        { 'twin.py': fnk(t => 2.2 * bump(t, b(.2), b(1.8)) + .8 * bump(t, b(3), b(6))), 'lift.py': fnk(t => .5 * Math.sin(t * TAU * 2)) }),
      ev: [[b(6), 'element']], note: 'A seesaw: she sinks as the double rises, then the other way. Then they turn mirrored half turns, Ilse one way and the double the other, and stand with their backs to you for a beat, as if the room reads from the end. They turn back the way they came and face you together as the frost flares.' }); },
  taunt: S => pin({ name: 'Not this one', len: 2, q: 'beat',
    tr: seq([[0, {}], [.25, { 'twin.pz': 3, 'twin.rx': .3, 'twin.ry': -.5, 'twin.rz': -.08, 'legs.ry': .4, 'legs.rz': -.05, 'legs.sy': .03, 'fx.glow': 1 }, 'b'],
      [.7, { 'twin.pz': 2.7, 'twin.rx': .26, 'twin.ry': -.45 }, 's'], [1, {}, 's']]),
    ev: [[.25, 'taunt']], note: 'Ilse turns a cold shoulder and stands a little taller; the double does the talking: it lunges out toward you with the ice blade and holds it there.' }),
  signature: S => { const L = 3, b = n => n / L, u1 = t => ramp(t, b(.5), b(1.5)), u2 = t => ramp(t, b(1.5), b(2.5));
    return pin({ name: 'Finish the Sentence (signature)', len: L, unit: 'sim', q: 'now', grp: 'Specials', wrap: true,
      tr: merge(seq([[0, { 'rider.py': 0 }], [b(.25), { 'board.rz': -.06, 'lift.py': -.6 }, 'i'], [b(.5), { 'rider.py': 3, 'board.rz': .4, 'demo.py': 10, 'lift.py': 0, 'fx.glow': 1 }, 'o'],
        [b(1), { 'rider.py': 3, 'board.py': 2.2, 'board.rz': 0, 'demo.py': 16, 'fx.glow': 1.6, 'fx.trail': 2 }, 'o'], [b(2), { 'rider.py': 3, 'board.py': 2, 'demo.py': 18, 'fx.glow': 2, 'fx.trail': 2 }, 's'],
        [b(2.5), { 'rider.py': 0, 'board.py': 0, 'demo.py': 0, 'lift.py': -1.6, 'fx.glow': 1.2, 'fx.trail': .6 }, 'i'], [b(2.75), { 'lift.py': .3, 'fx.glow': .3 }, 'o'], [1, {}, 's']]),
        { 'twin.px': fnk(t => 9.6 * (across(u1(t)) - across(u2(t))), 144), 'twin.py': fnk(t => 23 * over(u1(t)), 144), 'twin.rz': fnk(t => -.3 * Math.sin(PI * u1(t)), 144),
          'legs.px': fnk(t => -9.6 * (across(u1(t)) - across(u2(t))), 144), 'legs.py': fnk(t => 23 * over(u2(t)), 144), 'legs.rz': fnk(t => -.25 * Math.sin(PI * u2(t)), 144),
          'legs.sy': fnk(t => -.12 * bump(t, 0, b(.5)) - .3 * bump(t, b(.55), b(1.45)) - .14 * bump(t, b(2.4), b(2.9)), 144), 'legs.rx': fnk(t => .4 * bump(t, b(.6), b(1.4)), 144),
          'twin.sy': fnk(t => -.12 * bump(t, 0, b(.55)) - .3 * bump(t, b(1.55), b(2.45)) - .14 * bump(t, b(2.5), b(3)), 144), 'twin.rx': fnk(t => .4 * bump(t, b(1.6), b(2.4)), 144),
          'twin.ry': turn(b(.6), b(1.45), TAU), 'legs.ry': turn(b(1.6), b(2.45), -TAU), 'board.rx': turn(b(.55), b(1.4), -TAU, 's') }),
      ev: [[b(.5), 'pop'], [b(.55), 'trick', 'Finish the Sentence'], [b(1), 'glyph'], [b(2), 'element'], [b(2.5), 'land', 'special']],
      note: 'A pop with the card kickflipping under them, then they swap places in the air: the double vaults over Ilse in a corkscrew while she ducks under it, and on the next beat she vaults back over it the other way round while it ducks. They land where they started, a half beat apart.' }); },
  story_entrance: S => { const L = 20, b = n => n / L;
    const HUD = { 'legs.sy': -.16, 'legs.rx': .3, 'twin.sy': -.16, 'twin.rx': .3, 'legs.ry': .3, 'twin.ry': -.9 };
    return pin({ name: 'Out of the Mirror Twin', len: L, q: 'bar', mouthOpen: 4,
      tr: merge(seq([[0, Object.assign({ 'fx.glow': 1 }, HUD)], [b(6.5), Object.assign({ 'fx.glow': .4 }, HUD), 's'], [b(7.25), {}, 's'],
        [b(8), { 'legs.sy': .03, 'legs.rx': 0, 'twin.sy': .03, 'twin.rx': 0, 'fx.glow': 1.2 }, 'o'], [b(9), { 'legs.sy': 0, 'twin.sy': 0, 'fx.glow': .3 }, 's'],
        [b(10.5), {}, 's'], [b(11), { 'legs.ry': .1, 'twin.ry': -.3 }, 'o'],
        [b(12), { 'legs.rx': .1 }, 'o'], [b(12.5), { 'legs.rx': .02, 'twin.rx': .1 }, 'o'], [b(13), { 'legs.rx': .1, 'twin.rx': .02 }, 'o'], [b(13.5), { 'legs.rx': .02, 'twin.rx': .1 }, 'o'],
        [b(14), { 'legs.ry': -.55, 'legs.rz': .06, 'legs.rx': 0, 'twin.rx': .1 }, 'o'], [b(14.75), {}, 's'], [b(15), { 'twin.rx': .28, 'twin.sy': -.05, 'legs.rx': .06 }, 's'], [b(15.75), {}, 's'],
        [b(16), { 'legs.ry': 0, 'legs.rz': 0, 'legs.rx': 0, 'twin.ry': 0, 'twin.rx': 0, 'twin.sy': 0, 'fx.glow': 1 }, 'o'],
        [b(17), { 'legs.rz': .07, 'legs.sy': -.06, 'twin.ry': -.7, 'twin.rz': .14, 'twin.sy': -.05, 'fx.glow': 1.2 }, 's'],
        [b(18), { 'legs.rz': -.15, 'legs.rx': .06, 'legs.sy': .04, 'twin.ry': .7, 'twin.rz': -.16, 'twin.pz': 2, 'twin.rx': .15, 'twin.sy': 0, 'fx.glow': 2 }, 'b'],
        [b(19), { 'legs.rz': -.05, 'legs.rx': 0, 'legs.sy': 0, 'twin.ry': .3, 'twin.rz': -.05, 'twin.pz': .8, 'twin.rx': .05, 'fx.glow': .6 }, 's'], [1, {}, 's']]),
        { 'demo.px': [[0, 0], [b(7.5), 0], [b(10.5), 5, 's'], [b(18.5), 5], [1, 0, 's']], 'twin.py': fnk(t => .6 * Math.sin(t * L * PI) * bump(t, b(7), b(14)) + 1.5 * bump(t, b(15.5), b(19)), 240) }),
      ev: [[0, 'mouth_rise'], [b(3), 'mouth_part'], [b(4), 'mouth_open'], [b(6), 'mouth_out'], [b(8), 'glyph'], [b(9), 'mouth_close'], [b(16), 'glyph'], [b(18), 'summon', 'Rime Sprite'], [b(18.02), 'element']],
      line: "She'd finish this sentence for me if she could. She can't. Not this one.",
      note: 'The Mirror Twin, half flesh and half ice, opens and the two of them are drawn out huddled back to back. On the bar they straighten at the same instant and ride to a stop facing you. Ilse speaks with small nods and the double echoes every one a half beat late, until she turns on it sharply: not this one. It stops dead and bows its head. They turn back to you together; Ilse leans in, the double draws the ice blade back and sweeps it across, and the Rime Sprite comes off the arc of the blade.' }); },
  select_pose: S => pin({ name: 'Picked', len: 8, loop: true, q: 'bar',
    tr: { 'lift.py': osc(1, 2, 0), 'legs.sy': osc(.016, 8, 0, 2), 'twin.sy': osc(.016, 8, .5, 2), 'twin.py': { k: [[0, 1.2]], o: [[.6, 2, .5]] },
      'legs.ry': [[0, .5], [.44, .5], [.5, .15, 'o'], [.72, .15], [.8, .5, 's'], [1, .5]], 'twin.ry': [[0, -.65], [.44, -.65], [.5, -.25, 'o'], [.72, -.25], [.8, -.65, 's'], [1, -.65]],
      'twin.rz': { k: [[0, .06]], o: [[.03, 2, 0]] }, 'legs.rz': osc(.012, 2, .5), 'legs.rx': -.02 },
    note: 'Three-quarter to you, back to back: Ilse turned to the camera, the double turned away with its blade out and riding a little higher. They breathe on alternate half beats, and on beat five they glance at each other at the same instant.' }),
  summon_in: S => pin({ name: 'The double cuts it free', len: 2, q: 'beat',
    tr: seq([[0, {}], [.25, { 'legs.rz': .06, 'legs.sy': -.05, 'twin.ry': -.6, 'twin.rz': .12, 'twin.sy': -.04 }, 's'],
      [.5, { 'legs.rz': -.14, 'legs.rx': .06, 'legs.sy': .04, 'twin.ry': .7, 'twin.rz': -.16, 'twin.pz': 2, 'twin.rx': .15, 'twin.sy': .02, 'fx.glow': 1.8 }, 'b'],
      [.7, { 'legs.rz': -.08, 'legs.rx': .02, 'legs.sy': 0, 'twin.ry': .55, 'twin.pz': 1.5, 'twin.rz': -.1, 'fx.glow': .8 }, 's'], [1, {}, 's']]),
    ev: [[.5, 'summon']], note: 'Ilse leans in toward the ring; behind her the double winds the ice blade back and sweeps it forward across her, and the summon comes off the edge of the blade on the beat.' }),
  victory: S => { const L = 8, b = n => n / L;
    return pin({ name: 'Two winters', len: L, q: 'bar',
      tr: merge(seq([[0, {}], [b(1), { 'legs.sy': -.1, 'twin.sy': -.1, 'legs.rx': .1, 'twin.rx': .1 }, 'i'],
        [b(2), { 'rider.py': 3, 'legs.sy': .06, 'twin.sy': .06, 'legs.rx': 0, 'twin.rx': 0, 'lift.py': 3, 'fx.glow': 2 }, 'o'],
        [b(5), { 'rider.py': 1, 'lift.py': 3.5, 'twin.rz': .22, 'twin.py': 2, 'legs.rz': -.05, 'fx.glow': 1.2 }, 's'], [b(6.5), { 'twin.rz': .18, 'lift.py': 2, 'fx.glow': .8 }, 's'],
        [1, {}, 's']]),
        { 'legs.ry': turn(b(2), b(4), TAU), 'twin.ry': turn(b(2), b(4), -TAU) }),
      ev: [[b(2), 'victory'], [b(4), 'glyph']], note: 'They sink together and rise together, then turn mirrored full circles, Ilse one way and her double the other, and stop facing you at the same instant. The double lifts its blade high.' }); },
  defeat: S => { const L = 8, b = n => n / L;
    const END = { 'legs.sy': -.3, 'legs.rx': .35, 'legs.rz': .1, 'twin.sy': -.3, 'twin.rx': .32, 'twin.rz': -.2, 'lift.py': -7.5, 'fx.dim': .8, 'fx.trail': -1 };
    return pin({ name: 'The ice lets go', len: L, q: 'bar',
      tr: seq([[0, {}], [b(.8), { 'legs.rx': -.2, 'board.rx': .25, 'lift.px': -2, 'fx.dim': .3 }, 'o'],
        [b(2.4), { 'legs.sy': -.3, 'legs.rx': .35, 'legs.rz': .1, 'twin.sy': -.1, 'twin.rz': -.15, 'twin.rx': .1, 'board.rx': -.06, 'lift.px': 0, 'lift.py': -4, 'fx.dim': .55, 'fx.trail': -1 }, 's'],
        [b(4), { 'twin.sy': -.22, 'twin.rx': .3, 'twin.rz': -.2, 'board.rx': 0, 'fx.dim': .65 }, 's'], [b(6.4), { 'twin.sy': -.3, 'twin.rx': .32, 'lift.py': -7, 'fx.dim': .75 }, 's'], [1, END, 's']]),
      ev: [[b(.4), 'ko'], [b(.8), 'defeat']], note: 'Struck down: Ilse sinks to her knees on the sinking card. The double leans over her, and slowly bows down over her too, until both of them kneel dim and low. They stay on the card.' }); },
  meet_talk: S => pin({ name: 'She speaks, it echoes', len: 4, loop: true, q: 'bar',
    tr: { 'lift.py': osc(.5, 1, 0), 'legs.rx': { k: [[0, .05]], o: [[.035, 4, 0]] }, 'twin.rx': { k: [[0, .05]], o: [[.035, 4, .5]] }, 'legs.ry': { k: [[0, .35]], o: [[.06, 1, 0]] },
      'twin.ry': { k: [[0, -.4]], o: [[.1, 1, .5]] }, 'legs.sy': osc(.015, 4, 0, 2), 'twin.sy': osc(.015, 4, .5, 2), 'twin.py': osc(.4, 2, .25) },
    note: 'Ilse speaks with small cold nods on the beat; behind her the double nods every word a half beat later, as if saying it back.' }),
  hit_heavy: S => pin({ name: 'The double catches her', len: 1.5, q: 'now', add: true,
    tr: seq([[0, {}], [.12, { 'legs.rx': -.25, 'legs.rz': .18, 'legs.ry': -.3, 'legs.sy': -.08, 'board.rx': .4, 'board.ry': .35, 'lift.px': -2.5, 'lift.rx': .25, 'fx.dim': .5 }, 'o'],
      [.3, { 'twin.px': 2, 'twin.rz': -.2, 'twin.sy': .04, 'legs.rz': .1 }, 'o'],
      [.55, { 'legs.rx': .08, 'legs.rz': 0, 'legs.ry': 0, 'legs.sy': -.04, 'board.rx': -.2, 'board.ry': -.1, 'lift.px': 0, 'lift.rx': 0, 'twin.px': 1, 'twin.rz': -.08, 'twin.sy': 0, 'fx.dim': .2 }, 's'],
      [.8, { 'board.rx': .05, 'board.ry': 0, 'twin.px': 0, 'twin.rz': 0, 'legs.rx': 0, 'legs.sy': 0, 'fx.dim': 0 }, 's'], [1, {}, 'e']]),
    ev: [[.05, 'hit', 'heavy']], note: 'Knocked back into her double: it slides in behind her and leans to catch her shoulder, then lets go as the card stops wobbling.' }),
  // ---- shared moves she does her own way
  cruise: S => pin({ len: 2, loop: true, q: 'beat', mood: true, name: 'Cruise, back to back',
    tr: { 'lift.py': osc(.6, 1, 0), 'lift.rz': osc(.015, 1, .1), 'legs.ry': .2, 'twin.ry': -.5, 'legs.rx': .08, 'twin.rx': .06,
      'legs.sy': { k: [[0, -.03]], o: [[.03, 2, 0, 2]] }, 'twin.sy': { k: [[0, -.03]], o: [[.03, 2, .5, 2]] }, 'twin.rz': osc(.04, 1, .25), 'twin.py': osc(.5, 1, .5), 'fx.trail': .5 },
    note: 'Riding back to back, Ilse facing the road and the double facing back along it; their knees give on alternate half beats.' }),
  stun: S => pin({ len: 4, loop: true, q: 'now', name: 'Stunned (the double steadies her)',
    tr: { 'board.rx': osc(.32, 4, 0), 'board.rz': osc(.18, 3, .2), 'board.ry': osc(.15, 2, .5), 'lift.py': { k: [[0, -1.2]], o: [[.8, 4, 0, 1]] },
      'legs.rz': osc(.12, 4, 0), 'legs.rx': osc(.1, 3, .2), 'legs.sy': { k: [[0, -.1]], o: [[.03, 4, 0]] }, 'twin.px': 1.6, 'twin.rz': { k: [[0, -.12]], o: [[.06, 4, .5]] }, 'twin.sy': -.06,
      'fx.dim': .3, 'fx.trail': -.4 },
    note: 'The card stalls and wobbles; Ilse sways with it while the double moves in close behind her and leans against each sway the other way, holding her up.' }),
  land_heavy: S => pin({ len: 1.5, unit: 'beat', q: 'now', name: 'Land, heavy (and its echo)',
    tr: seq([[0, { 'demo.py': 8 }], [.12, { 'legs.sy': -.24, 'legs.rx': .18, 'lift.py': -2.4, 'board.rz': -.06, 'demo.py': 0, 'fx.glow': 1 }, 'i'],
      [.3, { 'legs.sy': -.06, 'legs.rx': .04, 'lift.py': -.8, 'board.rz': 0, 'fx.glow': .3 }, 'o'], [.45, { 'twin.sy': -.24, 'twin.rx': .16, 'lift.py': -1.4, 'fx.glow': .8 }, 'i'],
      [.7, { 'twin.sy': -.04, 'twin.rx': .02, 'legs.sy': 0, 'legs.rx': 0, 'lift.py': .3, 'fx.glow': 0 }, 'o'], [1, {}, 'e']]),
    ev: [[.12, 'land', 'heavy'], [.45, 'land', 'light']], note: 'Ilse takes the landing deep, and the double lands its own a half beat later, like an echo off the ice.' }),
  look_back: S => pin({ len: 2, q: 'beat', add: true, name: 'Look back (together)',
    tr: seq([[0, {}], [.25, { 'legs.ry': -.9, 'twin.ry': .9 }, 'o'], [.7, { 'legs.ry': -.85, 'twin.ry': .85 }, 's'], [1, {}, 's']]),
    note: 'She looks back at her double and it looks at her, at the same instant, every time.' }),
  spin_360: (S, base) => { const c = fromBase(base); c.tr['twin.ry'] = [[0, 0], [.1, 0], [.86, -TAU * (S.spin || 1), 's'], [.99, -TAU * (S.spin || 1)], [.995, 0, 'h']];
    c.name = '360 Spin (the double keeps watching)'; c.note = 'The card and Ilse spin round together, but the double turns against the spin so its face never leaves you.'; return c; }
};
const clips = Object.assign({}, own);
for (const id of M.CAT) if (!clips[id]) clips[id] = (S, base) => fromBase(base);

M.cast('ilse', {
  name: 'Ilse', about: 'Still and exact, like ice holding a breath: small cold leans instead of gestures. Her ice double does everything a half beat behind her, and turns its head at the same instant she does.',
  style: { w: .4, snap: .6, float: .55, flair: .35, bounce: .3, lean: .55, tuck: .5, arms: 'none', spin: 1, el: 'Ice', glow: 0x9fe6ff, accent: 0xd8e8f8 },
  clips
});
})(typeof window !== 'undefined' ? window : globalThis);
