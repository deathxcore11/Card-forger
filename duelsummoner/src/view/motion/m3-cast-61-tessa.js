// ---------- Motion cast: Tessa, Beast Warden (Ashen Orchard, Poison). DESIGN ONLY. Parts: card trail legs torso armL armR head pet.
// The staff and its mushroom lamp are in armR (the back hand, at -x); the Bog Toad (pet) sits on the nose of the card at +x.
// How she moves: a small gnome who bobs on every beat like the bog breathing. Busy, careful front hand (counting, patting, pointing);
// the lamp swings a half beat behind her, and the toad copies whatever she does a beat late. The staff stays upright: it swings round
// her shoulder (armR.ry) or is hoisted (armR.py), never tipped into the cap. Sporefen is slow (78/86/66): she is quick inside a slow bar.
(function (G) {
'use strict';
const M = G.DSMotion, { poses, merge, osc, TAU, PI, at } = M;
const bt = L => b => b / L;                      // beat -> t for a clip L beats long
const B2 = bt(2), B3 = bt(3), B8 = bt(8), B20 = bt(20);
// the toad: a hop (py), a squash (sy < 0) or a throat puff (sx, sy > 0)
const puff = a => ({ 'pet.sx': a, 'pet.sz': a * .8, 'pet.sy': a * .6 }), squash = a => ({ 'pet.sy': -a, 'pet.sx': a * .5, 'pet.sz': a * .5 });
// a slow circle on the spot: radius r blocks, from beat b0 to b1, out toward the camera (+z) and back, the heading turning with it
const circle = (b0, b1, r) => { const px = [[0, 0], [B20(b0), 0]], pz = [[0, 0], [B20(b0), 0]], ry = [[0, 0], [B20(b0), 0]];
  for (let i = 1; i <= 8; i++) { const th = -PI / 2 + i * PI / 4, t = B20(b0 + (b1 - b0) * i / 8), e = i === 1 ? 'i' : i === 8 ? 'o' : 'l';
    px.push([t, +(r * Math.cos(th)).toFixed(3), e]); pz.push([t, +(r + r * Math.sin(th)).toFixed(3), e]); ry.push([t, -i * PI / 4, e]); }
  return { 'demo.px': px, 'demo.pz': pz, 'demo.ry': ry }; };
// The staff stays upright. The shared moves throw armR out sideways or forward like a free arm, which would tip the lamp-staff flat across her
// face. This resamples any finished clip's armR tracks: the swing is cut to a small tilt and the rest of it becomes a hoist of the staff (armR.py).
const stave = c => { if (!c || !c.tr || !(c.tr['armR.rz'] || c.tr['armR.rx'])) return c; const N = 48, z = c.tr['armR.rz'], x = c.tr['armR.rx'], rz = [], rx = [], py = [], hp = c.tr['armR.py'];
  const cl = (v, a) => v < -a ? -a : v > a ? a : v;
  for (let i = 0; i <= N; i++) { const t = i / N, vz = z ? at(z, t, 1) : 0, vx = x ? at(x, t, 1) : 0, h = hp ? at(hp, t, 1) : 0;
    rz.push([t, +cl(vz * .2, .3).toFixed(4), 'l']); rx.push([t, +cl(vx * .2, .3).toFixed(4), 'l']);
    py.push([t, +(h + Math.min(2, Math.max(0, -vz) * .8 + Math.max(0, -vx) * .6)).toFixed(4), 'l']); }
  const tr = Object.assign({}, c.tr, { 'armR.rz': rz, 'armR.rx': rx, 'armR.py': py }); return Object.assign({}, c, { tr }); };
M.cast('tessa', {
  name: 'Tessa', about: 'Small and springy: bobs on every beat like the bog breathing. Busy counting hands, a lamp that swings a half beat behind, and a Bog Toad that copies her a beat late.',
  style: { w: .3, snap: .45, float: .6, flair: .45, bounce: .75, lean: .5, tuck: .7, arms: 'prop', spin: 1, el: 'Poison' },
  clips: {
    ...Object.fromEntries(M.CAT.map(k => [k, (S, base) => stave(base)])),
    idle: S => ({ len: 4, loop: true, q: 'bar', mood: true, name: 'Idle on the card',
      tr: { 'lift.py': osc(.7, 1, 0), 'lift.rz': osc(.02, 1, .25), 'rider.crouch': { k: [[0, .2]], o: [[-.12, 4, 0, 2]] },
        'upper.rz': osc(.05, 1, 0), 'upper.ry': osc(.05, 1, .3), 'torso.rx': { k: [[0, .04]], o: [[-.03, 4, .05, 2]] },
        'head.ry': { k: [[0, .18]], o: [[.2, 1, .3]] }, 'head.rz': osc(.07, 1, .12), 'head.rx': { k: [[0, .06]], o: [[-.06, 4, .12, 2]] },
        'armR.rz': { k: [[0, .06]], o: [[.05, 1, .125]] }, 'armR.ry': { k: [[0, .1]], o: [[.04, 2, .2]] },
        'armL.rx': { k: [[0, .1]], o: [[.06, 2, 0]] }, 'armL.rz': osc(.04, 2, .25),
        'pet.sx': osc(-.06, 2, .5, 2), 'pet.sy': osc(-.04, 2, .5, 2), 'pet.ry': osc(.18, 1, .4), 'fx.glow': { k: [[0, .2]], o: [[.2, 1, 0]] } },
      note: 'Knees bobbing on every beat, swaying slowly with the bar; the lamp swings a half beat behind her, her eyes keep drifting to the toad, and the toad puffs its throat on the off-beat.' }),
    fidget_a: { name: 'Counts her summons, loses count', len: 8, q: 'bar',
      tr: poses([[0, {}], [B8(.75), { 'armL.rx': -1.05, 'armL.ry': .3, 'armL.rz': .05, 'head.ry': .35, 'head.rx': .2, 'rider.crouch': .15 }, 's'],
        [B8(1), { 'armL.rx': -1.1, 'armL.ry': .3, 'armL.rz': .14, 'head.ry': .35, 'head.rx': .32, 'rider.crouch': .25 }, 'o'],
        [B8(1.5), { 'armL.rx': -1.05, 'armL.ry': .3, 'armL.rz': .06, 'head.ry': .35, 'head.rx': .18, 'rider.crouch': .15 }, 's'],
        [B8(2), { 'armL.rx': -1.1, 'armL.ry': .34, 'armL.rz': .16, 'head.ry': .38, 'head.rx': .32, 'rider.crouch': .25 }, 'o'],
        [B8(2.5), { 'armL.rx': -1.05, 'armL.ry': .34, 'armL.rz': .08, 'head.ry': .38, 'head.rx': .18, 'rider.crouch': .15 }, 's'],
        [B8(3), { 'armL.rx': -1.1, 'armL.ry': .38, 'armL.rz': .18, 'head.ry': .4, 'head.rx': .32, 'rider.crouch': .25 }, 'o'],
        [B8(3.5), { 'armL.rx': -1.05, 'armL.ry': .38, 'armL.rz': .1, 'head.ry': .4, 'head.rx': .18, 'rider.crouch': .15 }, 's'],
        [B8(4), { 'armL.rx': -1.1, 'armL.ry': .42, 'armL.rz': .2, 'head.ry': .42, 'head.rx': .32, 'rider.crouch': .25 }, 'o'],
        // ... five? she looks at the toad, the toad blinks
        [B8(4.75), { 'armL.rx': -.9, 'armL.ry': .3, 'head.ry': .75, 'head.rx': .4, 'head.rz': .12, 'upper.rz': -.06, 'rider.crouch': .2 }, 's'],
        [B8(5), Object.assign({ 'armL.rx': -.9, 'armL.ry': .3, 'head.ry': .75, 'head.rx': .38, 'head.rz': .25, 'upper.rz': -.06, 'rider.crouch': .2 }, squash(.22)), 'o'],
        [B8(5.5), { 'armL.rx': -.85, 'armL.ry': .25, 'head.ry': .1, 'head.rx': .1, 'head.rz': .1, 'rider.crouch': .2 }, 's'],
        [B8(5.75), { 'armL.rx': -.85, 'head.ry': -.3, 'head.rx': .1, 'rider.crouch': .2 }, 's'],
        [B8(6), { 'armL.rx': -.85, 'head.ry': .3, 'head.rx': .1, 'rider.crouch': .2 }, 's'],
        [B8(6.25), { 'armL.rx': -.9, 'head.ry': -.1, 'head.rx': .15, 'rider.crouch': .2 }, 's'],
        // start again, faster
        [B8(6.5), { 'armL.rx': -1.1, 'armL.ry': .3, 'armL.rz': .14, 'head.ry': .35, 'head.rx': .32, 'rider.crouch': .28 }, 'o'],
        [B8(7), { 'armL.rx': -1.1, 'armL.ry': .34, 'armL.rz': .18, 'head.ry': .38, 'head.rx': .32, 'rider.crouch': .28 }, 'o'],
        [B8(7.5), { 'armL.rx': -.4, 'head.ry': .15, 'head.rx': .1, 'rider.crouch': .1 }, 's'], [1, {}, 's']]),
      ev: [[B8(1), 'glyph'], [B8(5), 'glyph']], note: 'She counts her summons off on her fingers, nodding on each beat: one, two, three, four... then stops, looks down at the toad, which blinks. A shake of the head, and she starts again, faster.' },
    fidget_b: { name: 'Lamp in the dark, a pat for the toad', len: 8, q: 'bar',
      tr: poses([[0, {}], [B8(1), { 'armR.ry': .7, 'armR.py': 1.5, 'head.ry': -.45, 'head.rx': -.05, 'upper.ry': -.12, 'rider.crouch': .1, 'fx.glow': .8 }, 's'],
        [B8(2), { 'armR.ry': .55, 'armR.py': 1.8, 'head.ry': -.6, 'head.rx': -.1, 'upper.ry': -.28, 'rider.crouch': .15, 'fx.glow': 1.2 }, 's'],
        [B8(3), { 'armR.ry': .75, 'armR.py': 1.8, 'head.ry': .15, 'head.rx': -.08, 'upper.ry': .22, 'rider.crouch': .15, 'fx.glow': 1 }, 's'],
        [B8(3.5), { 'armR.ry': .7, 'armR.py': 1.6, 'head.ry': .5, 'head.rx': .3, 'upper.ry': .2, 'rider.crouch': .2, 'fx.glow': .8 }, 's'],
        // down to the toad: a lean to the nose and a pat
        [B8(4.5), { 'armR.ry': .2, 'armR.py': .4, 'armL.rx': .45, 'armL.rz': .3, 'upper.rz': -.16, 'head.ry': .55, 'head.rx': .45, 'rider.crouch': .45, 'fx.glow': .5 }, 's'],
        [B8(5), Object.assign({ 'armR.ry': .2, 'armL.rx': .6, 'armL.rz': .22, 'upper.rz': -.2, 'head.ry': .55, 'head.rx': .5, 'rider.crouch': .5 }, squash(.18)), 'o'],
        [B8(5.5), { 'armR.ry': .15, 'armL.rx': .2, 'armL.rz': .4, 'upper.rz': -.1, 'head.ry': .5, 'head.rx': .3, 'rider.crouch': .3, 'pet.py': 3.2, 'pet.sy': .12 }, 'o'],
        [B8(6), Object.assign({ 'armL.rx': .1, 'armL.rz': .3, 'head.ry': .45, 'head.rx': .25, 'rider.crouch': .25 }, squash(.15)), 'i'],
        [B8(6.5), Object.assign({ 'armL.rx': -.2, 'head.ry': .4, 'head.rx': .1, 'head.rz': -.1, 'rider.crouch': .15 }, puff(.12)), 's'],
        [B8(7.25), { 'head.ry': .1, 'rider.crouch': .1 }, 's'], [1, {}, 's']]),
      ev: [[B8(2), 'element'], [B8(5), 'land', 'pet']], note: 'She swings the lamp round in front of her and peers left and right into the dark of the fen; then she leans down to the nose and pats the toad, which hops up to her hand and puffs its throat.' },
    taunt: { name: 'One more than I called', len: 2, q: 'beat',
      tr: poses([[0, {}], [B2(.5), { 'armL.rx': -1.2, 'armL.ry': .35, 'armL.rz': .25, 'head.rz': -.18, 'head.ry': .2, 'armR.rz': .2, 'rider.crouch': .1 }, 'b'],
        [B2(1), Object.assign({ 'armL.rx': -1.25, 'armL.ry': .35, 'armL.rz': .3, 'head.rz': -.22, 'head.ry': .3, 'armR.rz': .22, 'rider.crouch': .25, 'fx.glow': 1 }, puff(.32)), 'b'],
        [B2(1.5), Object.assign({ 'armL.rx': -1.1, 'armL.ry': .3, 'head.rz': -.1, 'armR.rz': .1, 'rider.crouch': .15 }, puff(.12)), 's'], [1, {}, 's']]),
      ev: [[B2(.5), 'taunt'], [B2(1), 'element']], note: 'One finger up, head cocked at you: one more than she called. On the beat the Bog Toad swells its throat like a bellows.' },
    signature: { name: 'Toadstool Vault (signature)', len: 3, unit: 'sim', q: 'now', grp: 'Specials',
      tr: merge(poses([[0, { 'rider.crouch': .7, 'torso.rx': .2, 'armR.py': -1.4, 'upper.rz': .12, 'armL.rz': .3 }],
        [B3(.3), Object.assign({ 'rider.py': 3, 'rider.crouch': -.2, 'armR.py': 1.5, 'armR.rz': .2, 'upper.rz': .05, 'armL.rz': 1.4, 'demo.py': 8, 'fx.glow': 1, 'pet.py': 2 }, squash(.1)), 'o'],
        [B3(1.2), { 'rider.py': 7.5, 'board.py': 2.4, 'rider.crouch': .75, 'torso.rx': .3, 'armR.py': 2.5, 'armR.ry': .45, 'armL.rx': -.9, 'armL.rz': .5, 'head.rx': .3, 'demo.py': 27, 'pet.py': 13, 'pet.rz': .6, 'pet.sy': .2, 'fx.glow': 2, 'fx.trail': 2 }, 'o'],
        [B3(1.9), { 'rider.py': 6.5, 'board.py': 1.4, 'rider.crouch': .35, 'armR.py': 2, 'armR.ry': .2, 'armL.rz': 1.7, 'head.rx': -.2, 'demo.py': 22, 'pet.py': 12, 'pet.rz': -.3, 'pet.sy': .1, 'fx.glow': 1.4 }, 's'],
        [B3(2.55), { 'rider.crouch': .8, 'torso.rx': .3, 'armL.rz': .6, 'armR.py': -.5, 'demo.py': 0, 'lift.py': -1.3, 'pet.py': 5 }, 'i'],
        [B3(2.8), Object.assign({ 'rider.crouch': .35, 'armL.rz': .4, 'lift.py': .3 }, squash(.3)), 'i'], [1, {}, 'e']]),
        { 'board.rx': [[0, 0], [B3(.35), 0], [B3(2.3), -TAU, 's'], [1, -TAU]], 'board.ry': [[0, 0], [B3(.35), 0], [B3(2.3), PI, 's'], [1, PI]], 'demo.ry': [[0, 0], [B3(.3), 0], [B3(2.4), TAU, 'x'], [1, TAU]] }),
      ev: [[B3(.25), 'pop'], [B3(.3), 'trick', 'Toadstool Vault'], [B3(1.2), 'element'], [B3(2.55), 'land', 'special'], [B3(2.8), 'land', 'pet']],
      note: 'She plants the lamp-staff on the card and vaults off it like a boneless; up high, tucked, the lamp blazing, she turns a full circle while the card varial-kickflips under her, and the Bog Toad leaps with her and lands on the nose a half beat after she does.' },
    story_entrance: { name: 'Out of the Mushroom Warden, counting', len: 20, q: 'bar', mouthOpen: 4,
      line: 'I count them every night. There\'s always one more than I called.',
      tr: merge(poses([[0, { 'rider.crouch': .9, 'upper.rx': .35, 'head.rx': .45, 'armR.ry': .6, 'armR.py': 1, 'armL.rx': -.6, 'fx.dim': .4, 'pet.py': -2 }],
        [B20(4), { 'rider.crouch': .9, 'upper.rx': .3, 'head.rx': .35, 'armR.ry': .65, 'armR.py': 1.5, 'armL.rx': -.6, 'fx.dim': .1, 'fx.glow': 1, 'pet.py': -2 }, 's'],
        // pulled out of the hole: the lamp first, then her, then the toad hopping out after
        [B20(5.5), { 'rider.crouch': .55, 'upper.rx': .15, 'head.rx': 0, 'armR.ry': .7, 'armR.py': 2.4, 'head.ry': -.3, 'fx.glow': 1.6 }, 's'],
        [B20(6.5), Object.assign({ 'rider.crouch': .3, 'head.ry': .4, 'head.rx': .3, 'armR.ry': .4, 'armR.py': 1.5, 'pet.py': 4, 'fx.glow': 1 }, {}), 'o'],
        [B20(7), Object.assign({ 'rider.crouch': .25, 'head.ry': .35, 'head.rx': .25, 'armR.ry': .2, 'armR.py': .8 }, squash(.2)), 'i'],
        // a slow loop round the clearing
        [B20(9), { 'rider.crouch': .35, 'upper.rx': .1, 'lift.rx': -.15, 'armR.ry': .1, 'head.ry': -.25, 'armL.rz': .4 }, 's'],
        [B20(11), { 'rider.crouch': .35, 'upper.rx': .1, 'lift.rx': -.18, 'armR.ry': .1, 'head.ry': -.3, 'armL.rz': .4 }, 's'],
        [B20(12.5), { 'rider.crouch': .2, 'head.ry': .1 }, 's'],
        // the count: four beats, four nods
        [B20(13), { 'armL.rx': -1.1, 'armL.ry': .3, 'armL.rz': .14, 'head.ry': .35, 'head.rx': .32, 'rider.crouch': .25 }, 'o'],
        [B20(13.5), { 'armL.rx': -1.05, 'armL.ry': .3, 'armL.rz': .06, 'head.ry': .35, 'head.rx': .18, 'rider.crouch': .15 }, 's'],
        [B20(14), { 'armL.rx': -1.1, 'armL.ry': .34, 'armL.rz': .16, 'head.ry': .38, 'head.rx': .32, 'rider.crouch': .25 }, 'o'],
        [B20(14.5), { 'armL.rx': -1.05, 'armL.ry': .34, 'armL.rz': .08, 'head.ry': .38, 'head.rx': .18, 'rider.crouch': .15 }, 's'],
        [B20(15), { 'armL.rx': -1.1, 'armL.ry': .38, 'armL.rz': .18, 'head.ry': .4, 'head.rx': .32, 'rider.crouch': .25 }, 'o'],
        [B20(15.5), { 'armL.rx': -1.05, 'armL.ry': .38, 'armL.rz': .1, 'head.ry': .4, 'head.rx': .18, 'rider.crouch': .15 }, 's'],
        [B20(16), { 'armL.rx': -1.15, 'armL.ry': .42, 'armL.rz': .22, 'head.ry': .42, 'head.rx': .32, 'rider.crouch': .25 }, 'o'],
        // ... and one more she never called: a look over the shoulder, a shiver
        [B20(16.75), { 'armL.rx': -.7, 'armL.ry': .2, 'head.ry': -1.05, 'head.rx': -.05, 'upper.ry': -.3, 'rider.crouch': .3, 'fx.dim': .2 }, 's'],
        [B20(17), { 'armL.rx': -.7, 'head.ry': -1.1, 'upper.ry': -.32, 'upper.rz': .05, 'rider.crouch': .35, 'fx.dim': .25 }, 's'],
        [B20(17.25), { 'armL.rx': -.7, 'head.ry': -1.05, 'upper.ry': -.3, 'upper.rz': -.05, 'rider.crouch': .35 }, 's'],
        [B20(17.5), { 'armL.rx': -.5, 'head.ry': -.2, 'upper.ry': 0, 'armR.py': 2.6, 'armR.ry': .25, 'rider.crouch': .1, 'fx.glow': 1 }, 'o'],
        // the lamp-staff comes down on the card: the Bog Toad answers
        [B20(18), Object.assign({ 'armR.py': -1.4, 'armR.ry': .2, 'armL.rz': 1.2, 'armL.rx': -.8, 'head.ry': .45, 'head.rx': .1, 'rider.crouch': .45, 'fx.glow': 2 }, squash(.2)), 'i'],
        [B20(18.5), Object.assign({ 'armR.py': 0, 'armL.rz': 1, 'armL.rx': -.7, 'head.ry': .45, 'rider.crouch': .2, 'pet.py': 4, 'fx.glow': 1.2 }, puff(.3)), 'o'],
        [B20(19.25), { 'armL.rz': .3, 'head.ry': .2, 'rider.crouch': .15 }, 's'], [1, {}, 's']]),
        circle(7, 13, 10)),
      ev: [[0, 'mouth_rise'], [B20(4), 'mouth_open'], [B20(5.5), 'mouth_out'], [B20(7), 'land', 'pet'], [B20(13), 'glyph'], [B20(16.75), 'glyph'], [B20(18), 'summon', 'Bog Toad'], [B20(19), 'mouth_close']],
      note: 'Out of the Mushroom Warden\'s mouth the lamp comes first, then Tessa, then the Bog Toad hopping out after her. She rides one slow loop round the clearing and stops facing you, counts her summons on her fingers, one a beat, and on the fifth looks over her shoulder at something that is not there. She brings the lamp-staff down on the card and the Bog Toad answers.' },
    select_pose: { name: 'Picked: lamp up, toad ready', len: 8, loop: true, q: 'bar',
      tr: { 'lift.py': osc(1, 2, 0), 'rider.crouch': { k: [[0, .15]], o: [[-.1, 8, 0, 2]] }, 'upper.ry': { k: [[0, .35]], o: [[.06, 1, 0]] }, 'head.ry': { k: [[0, .1]], o: [[.12, 1, .2]] },
        'head.rz': osc(.06, 2, .1), 'head.rx': { k: [[0, -.05]], o: [[-.04, 8, .1, 2]] }, 'armR.py': { k: [[0, 1.6]], o: [[.3, 2, .3]] }, 'armR.rz': { k: [[0, .12]], o: [[.03, 2, .4]] },
        'armL.rx': { k: [[0, -.55]], o: [[.06, 2, 0]] }, 'armL.rz': { k: [[0, .45]] }, 'pet.sx': osc(-.1, 4, 0, 2), 'pet.sy': osc(-.07, 4, 0, 2), 'pet.ry': { k: [[0, -.5]], o: [[.1, 1, 0]] }, 'fx.glow': { k: [[0, .5]], o: [[.3, 2, 0]] } },
      note: 'Three-quarter to you, the lamp-staff hoisted proudly, the front hand open toward the toad; the toad turns to look at you and puffs on every other beat.' },
    summon_in: { name: 'Lamp-staff on the card', len: 2, q: 'beat',
      tr: poses([[0, {}], [B2(.4), { 'armR.py': 2.6, 'armR.ry': .3, 'armL.rx': -.5, 'armL.rz': .3, 'head.ry': .2, 'head.rx': -.1, 'rider.crouch': .05, 'fx.glow': .8 }, 'o'],
        [B2(1), Object.assign({ 'armR.py': -1.4, 'armR.ry': .25, 'armL.rx': -1.2, 'armL.rz': .6, 'head.ry': .4, 'head.rx': .1, 'rider.crouch': .45, 'fx.glow': 2 }, squash(.2)), 'i'],
        [B2(1.35), Object.assign({ 'armR.py': 0, 'armL.rx': -1.1, 'armL.rz': .5, 'rider.crouch': .2, 'pet.py': 2.5, 'fx.glow': 1 }, puff(.25)), 'o'], [1, {}, 's']]),
      ev: [[B2(1), 'summon'], [B2(1), 'land', 'staff']], note: 'She hoists the lamp-staff and brings it down on the card on the beat, the front hand flung open: the summon comes out of the light, and the toad croaks at it.' },
    victory: { name: 'Victory: counted, all of them', len: 8, q: 'bar',
      tr: merge(poses([[0, {}], [B8(.75), { 'rider.crouch': .7, 'torso.rx': .2, 'head.rx': .2 }, 'i'],
        [B8(1.25), { 'rider.py': 4, 'rider.crouch': -.15, 'armR.py': 2.8, 'armR.rz': .2, 'armL.rz': 2.3, 'head.rx': -.35, 'lift.py': 3, 'pet.py': 6, 'fx.glow': 1.8 }, 'o'],
        [B8(3), { 'rider.py': 1, 'armR.py': 2.4, 'armL.rz': 2, 'head.rx': -.2, 'lift.py': 3.5, 'pet.py': 3, 'fx.glow': 1.2 }, 's'],
        [B8(4.5), { 'armL.rx': .45, 'armL.rz': .3, 'upper.rz': -.16, 'head.ry': .55, 'head.rx': .45, 'rider.crouch': .45, 'lift.py': 1.5 }, 's'],
        [B8(5), Object.assign({ 'armL.rx': .6, 'armL.rz': .22, 'upper.rz': -.2, 'head.ry': .55, 'head.rx': .5, 'rider.crouch': .5, 'lift.py': 1 }, squash(.15)), 'o'],
        [B8(6), Object.assign({ 'armL.rx': -1.1, 'armL.ry': .3, 'armL.rz': .14, 'head.ry': .3, 'head.rx': .3, 'rider.crouch': .25, 'lift.py': .5 }, puff(.25)), 'o'],
        [B8(7), { 'armL.rx': -.4, 'head.ry': -.1, 'head.rx': -.1, 'rider.crouch': .1 }, 's'], [1, {}, 's']]),
        { 'demo.ry': [[0, 0], [B8(1.25), 0], [B8(3.5), TAU, 'x'], [1, TAU]] }),
      ev: [[B8(1.25), 'victory'], [B8(5), 'land', 'pet'], [B8(6), 'glyph']], note: 'A hop with the lamp hoisted and a fist up, the toad jumping with her, one full turn; then she pats the toad and counts it off on one finger: one, and that is all of them.' },
    defeat: { name: 'Defeat: holds on to the toad', len: 8, q: 'bar',
      tr: poses([[0, {}], [B8(.8), { 'upper.rx': -.3, 'head.rx': -.4, 'board.rx': .25, 'lift.px': -2, 'armR.rz': .3, 'fx.dim': .3 }, 'o'],
        [B8(2.4), { 'rider.crouch': 1.1, 'upper.rx': .25, 'upper.rz': -.2, 'head.rx': .55, 'head.ry': .45, 'armL.rx': .55, 'armL.rz': .25, 'armR.rz': .22, 'armR.ry': .3, 'board.rx': -.08, 'lift.py': -4, 'fx.dim': .55, 'fx.trail': -1, 'pet.sy': -.15 }, 's'],
        [B8(5), { 'rider.crouch': 1.15, 'upper.rx': .3, 'upper.rz': -.22, 'head.rx': .6, 'head.ry': .5, 'head.rz': .1, 'armL.rx': .6, 'armL.rz': .22, 'armR.rz': .25, 'armR.ry': .3, 'lift.py': -6, 'fx.dim': .7, 'fx.trail': -1, 'pet.sy': -.18, 'pet.ry': PI * .6 }, 's'],
        [B8(6.4), { 'rider.crouch': 1.15, 'upper.rx': .32, 'upper.rz': -.22, 'head.rx': .65, 'head.ry': .5, 'head.rz': .12, 'armL.rx': .6, 'armL.rz': .22, 'armR.rz': .25, 'armR.ry': .3, 'lift.py': -7, 'lift.rz': -.08, 'fx.dim': .78, 'fx.trail': -1, 'pet.sy': -.18, 'pet.ry': PI * .7 }, 's'],
        [1, { 'rider.crouch': 1.15, 'upper.rx': .32, 'upper.rz': -.22, 'head.rx': .65, 'head.ry': .5, 'head.rz': .12, 'armL.rx': .6, 'armL.rz': .22, 'armR.rz': .25, 'armR.ry': .3, 'lift.py': -7.5, 'fx.dim': .8, 'fx.trail': -1, 'pet.sy': -.18, 'pet.ry': PI * .7 }, 's']], { zero: false }),
      ev: [[.05, 'ko'], [.1, 'defeat']], note: 'Struck down to her knees on the sinking card, curled up under her cap like a mushroom, the lamp tipping low and dimming; she leans over the Bog Toad and keeps one hand on it; the toad turns round to her. She stays on the card.' },
    meet_talk: { name: 'Talking at the ring', len: 4, loop: true, q: 'bar',
      tr: { 'lift.py': osc(.6, 1, 0), 'rider.crouch': { k: [[0, .2]], o: [[-.1, 4, 0, 2]] }, 'upper.ry': { k: [[0, .12]], o: [[.05, 1, .2]] },
        'armL.rx': { k: [[0, -.95]], o: [[.18, 2, .1]] }, 'armL.ry': { k: [[0, .25]], o: [[.15, 2, .3]] }, 'armL.rz': osc(.08, 4, 0, 2),
        'armR.rz': { k: [[0, .08]], o: [[.05, 1, .125]] }, 'head.rx': { k: [[0, .05]], o: [[.08, 4, .1, 2]] }, 'head.ry': { k: [[0, .2]], o: [[.12, 1, 0]] }, 'head.rz': osc(.06, 2, .2),
        'pet.ry': { k: [[0, -.45]], o: [[.12, 1, .3]] }, 'pet.sx': osc(-.06, 2, .5, 2) },
      note: 'Talks with the front hand, ticking points off on her fingers on the beat; the lamp sways behind and the toad stares at you.' },
    hit_heavy: { name: 'Hit, heavy (cap knocked askew)', len: 1.5, q: 'now', add: true,
      tr: poses([[0, {}], [.1, { 'upper.rx': -.4, 'head.rx': -.45, 'head.rz': .35, 'rider.crouch': .5, 'armL.rz': 1.3, 'armR.rz': .35, 'armR.py': 1, 'board.rx': .4, 'board.ry': .3, 'lift.px': -2.5, 'lift.rx': .2, 'pet.py': 4, 'fx.dim': .5 }, 'o'],
        [.4, { 'upper.rx': .15, 'head.rz': -.15, 'rider.crouch': .7, 'board.rx': -.2, 'board.ry': -.1, 'pet.py': 0, 'pet.sy': -.25, 'fx.dim': .25 }, 'i'],
        [.7, { 'board.rx': .06, 'head.rz': .08, 'rider.crouch': .3, 'pet.sy': .05 }, 's'], [1, {}, 'e']]),
      ev: [[.05, 'hit', 'heavy'], [.4, 'land', 'pet']], note: 'Knocked back, the cap jolts askew and the lamp swings wide; the toad is bounced into the air and lands flat with a splat. She bobs back up.' },
    // ---- shared moves she does her own way
    kickflip: S => ({ name: 'Kickflip (toad hops the flip)', len: 1.5, unit: 'sim', q: 'now', wrap: true,
      tr: merge(poses([[0, { 'rider.crouch': .6, 'torso.rx': .25 }], [.1, { 'rider.py': 2, 'rider.crouch': -.1, 'armL.rz': .9, 'armR.py': 1.2, 'demo.py': 5, 'pet.py': 1.5 }, 'o'],
        [.42, { 'rider.py': 6.5, 'rider.crouch': .85, 'board.py': 1.4, 'torso.rx': .3, 'head.rx': .4, 'armL.rz': 1.3, 'armL.rx': -.5, 'armR.py': 2.2, 'demo.py': 19, 'pet.py': 7, 'pet.rz': .4 }, 'o'],
        [.56, { 'rider.py': 5.8, 'rider.crouch': .7, 'board.py': .8, 'armL.rz': 1.2, 'armR.py': 2, 'demo.py': 17, 'pet.py': 6.5 }, 's'],
        [.72, { 'rider.py': 3.5, 'rider.crouch': .4, 'board.py': 1.2, 'armL.rz': 1, 'armR.py': 1.2, 'demo.py': 14, 'pet.py': 5, 'pet.rz': -.2 }, 's'],
        [.86, { 'rider.crouch': .7, 'torso.rx': .3, 'armL.rz': .5, 'demo.py': 2, 'pet.py': 2 }, 'i'], [.94, Object.assign({ 'rider.crouch': .3 }, squash(.25)), 'i'], [1, {}, 'o']]),
        { 'board.rx': [[0, 0], [.1, 0], [.78, -TAU, 's'], [1, -TAU]] }),
      ev: [[.1, 'pop'], [.12, 'trick', 'Kickflip'], [.86, 'land'], [.94, 'land', 'pet']], note: 'A springy pop with the knees pulled right up; the toad hops the flip with her and lands on the nose a moment after.' }),
    land: S => ({ name: 'Land (double bounce)', len: 1, unit: 'beat', q: 'now',
      tr: poses([[0, { 'demo.py': 3 }], [.12, Object.assign({ 'rider.crouch': .75, 'torso.rx': .3, 'head.rx': .2, 'armL.rz': .5, 'armR.py': -.8, 'lift.py': -1.4, 'fx.glow': .3 }, squash(.2)), 'i'],
        [.4, { 'rider.crouch': -.1, 'rider.py': .8, 'armL.rz': .7, 'lift.py': .6, 'pet.py': 1.5 }, 'o'], [.62, Object.assign({ 'rider.crouch': .35, 'lift.py': -.3 }, squash(.1)), 'i'], [.8, { 'rider.crouch': .05 }, 'o'], [1, {}, 's']]),
      ev: [[.12, 'land', 'light'], [.62, 'land', 'pet']], note: 'Lands soft, springs up once like a gnome on a mushroom, and settles; the toad bounces with her.' }),
    air: S => ({ name: 'In the air (lamp up, toad paddling)', len: 2, loop: true, q: 'now',
      tr: { 'rider.crouch': { k: [[0, .4]], o: [[.08, 1, 0]] }, 'rider.py': { k: [[0, 1.4]], o: [[.5, 1, .25]] }, 'board.py': { k: [[0, .9]] }, 'armR.py': { k: [[0, 2]], o: [[.3, 1, .125]] },
        'armL.rz': { k: [[0, .9]], o: [[.12, 1, 0]] }, 'board.rz': osc(.05, 1, .1), 'head.rx': -.1, 'lift.py': osc(.4, 1, 0), 'pet.py': { k: [[0, 2]], o: [[.6, 2, 0]] }, 'pet.rz': osc(.15, 2, .25),
        'demo.py': { k: [[0, 18]], o: [[2, 1, 0]] }, 'fx.glow': { k: [[0, .6]] } },
      note: 'Hanging with knees up and the lamp hoisted; the toad floats off the nose and paddles the air on the beat.' }),
    stun: S => ({ name: 'Stunned (lamp wobbling, toad clinging)', len: 4, loop: true, q: 'now',
      tr: { 'board.rx': osc(.3, 4, 0), 'board.rz': osc(.16, 3, .2), 'board.ry': osc(.14, 2, .5), 'lift.py': { k: [[0, -1]], o: [[.7, 4, 0, 1]] }, 'rider.crouch': { k: [[0, .7]], o: [[.1, 4, 0]] },
        'upper.rx': osc(-.15, 4, .1), 'upper.rz': osc(.14, 3, .3), 'armL.rz': { k: [[0, 1.2]], o: [[.5, 4, 0]] }, 'armR.rz': osc(.12, 4, .3), 'armR.ry': osc(.2, 2, .1),
        'head.ry': osc(.3, 2, 0), 'head.rz': osc(.12, 4, .2), 'pet.sy': { k: [[0, -.2]] }, 'pet.sx': { k: [[0, .1]] }, 'pet.rz': osc(.2, 4, .1), 'fx.dim': .3, 'fx.trail': -.4 },
      note: 'The card wobbles under her; one arm windmills, the lamp-staff wags, the cap rocks, and the toad flattens itself on the nose and holds on.' }),
    cruise: S => ({ name: 'Cruise (lamp out like a headlight)', len: 2, loop: true, q: 'beat', mood: true,
      tr: { 'lift.py': osc(.6, 1, 0), 'lift.rz': osc(.02, 1, .1), 'rider.crouch': { k: [[0, .25]], o: [[-.12, 2, 0, 2]] }, 'torso.rx': { k: [[0, .08]] }, 'upper.rz': { k: [[0, -.06]] },
        'armR.ry': { k: [[0, .45]], o: [[.06, 1, .25]] }, 'armR.py': { k: [[0, .8]] }, 'armL.rz': { k: [[0, .5]], o: [[.06, 2, 0]] }, 'head.ry': osc(.12, 1, 0),
        'pet.sx': osc(-.06, 2, .5, 2), 'pet.rz': osc(.04, 1, .2), 'fx.trail': .5 },
      note: 'The everyday ride: leaning a little to the nose, knees bobbing on the beat, the lamp swung forward to light the way, the toad riding up front.' })
  }
});
})(typeof window !== 'undefined' ? window : globalThis);
