// ---------- Motion cast: Mossmere, the Rot Stag (Sporefen secret duelist, Poison). DESIGN ONLY. Parts: card trail legs torso cape armL armR head ringA.
// The bog-oak staff with the caged wisp is in armL (the front hand, at +x); its foot rests on the card. The back hand (armR) trails roots.
// ringA is the cloud of spores turning round him; cape is the moss cloak; the spore heart is in the torso (fx.glow swells its halo).
// How he moves: hardly at all, and that is the menace. A slow, deep sway like a drowned tree in current, the skull tilting the way a stag
// listens. The fen moves for him: the spores circle and spread, the moss drags, the wisp leans out ahead. Everything he does lands late and heavy.
// The staff stays planted: whenever he sinks into his knees, the front arm rises by the same amount (and the staff tips a little forward),
// so its foot stays on the card. Every shared move gets the same correction (staffFix below).
(function (G) {
'use strict';
const M = G.DSMotion, { poses, merge, osc, TAU, PI, at } = M;
const bt = L => b => b / L;
const B2 = bt(2), B3 = bt(3), B8 = bt(8), B24 = bt(24);
const KP = 3.4, KR = -.25;                       // per unit of crouch: armL.py up, armL.rx forward (keeps the staff foot on the card)
// a pose with the staff kept planted for its crouch
const st = o => { const c = o['rider.crouch'] || 0; if (!c) return o; const r = Object.assign({}, o); r['armL.py'] = (r['armL.py'] || 0) + KP * c; r['armL.rx'] = (r['armL.rx'] || 0) + KR * c; return r; };
const sp = list => list.map(p => [p[0], st(p[1]), p[2]]);
// the same correction on any finished clip: armL tracks are resampled with the crouch folded in
const staffFix = c => { if (!c || !c.tr) return c; const cr = c.tr['rider.crouch'], N = 48, py = [], rx = [], rz = [], a = c.tr['armL.py'], b = c.tr['armL.rx'], z = c.tr['armL.rz'];
  const lim = (v, k, m) => { v *= k; return v < -m ? -m : v > m ? m : v; };      // the shared moves throw armL about like a free arm: keep the staff near upright
  for (let i = 0; i <= N; i++) { const t = i / N, v = cr ? at(cr, t, 1) : 0; py.push([t, +((a == null ? 0 : at(a, t, 1)) + KP * v).toFixed(4), 'l']);
    rx.push([t, +(lim(b == null ? 0 : at(b, t, 1), .3, .45) + KR * v).toFixed(4), 'l']); rz.push([t, +lim(z == null ? 0 : at(z, t, 1), .25, .4).toFixed(4), 'l']); }
  const tr = Object.assign({}, c.tr, { 'armL.py': py, 'armL.rx': rx, 'armL.rz': rz }); return Object.assign({}, c, { tr }); };
const SPORE = s => ({ 'ringA.s': s, 'ringA.py': s * 6 });            // the spore cloud spreading (s > 0) or drawing in (s < 0)
M.cast('mossmere', {
  name: 'Mossmere', about: 'Hardly moves, and that is the menace: a slow, deep sway like a drowned tree in current, the skull tilting the way a stag listens. The fen moves for him: spores circle, moss drags, the wisp leans out ahead.',
  style: { w: .95, snap: .2, float: .35, flair: .3, bounce: .15, lean: .35, tuck: .25, arms: 'prop', spin: 1, el: 'Poison' },
  clips: {
    idle: S => ({ len: 4, loop: true, q: 'bar', mood: true, name: 'Idle on the card',
      tr: { 'lift.py': osc(.5, 1, 0), 'lift.rz': osc(.015, 1, .3), 'upper.rz': osc(.03, 1, 0), 'upper.rx': { k: [[0, .03]], o: [[.015, 1, .25]] },
        'rider.crouch': { k: [[0, .06]], o: [[-.03, 4, 0, 2]] }, 'armL.py': { k: [[0, .06 * KP]], o: [[-.03 * KP, 4, 0, 2]] }, 'armL.rx': { k: [[0, .06 * KR]], o: [[-.03 * KR, 4, 0, 2]] },
        'head.rz': osc(.08, 1, .25), 'head.ry': { k: [[0, .1]], o: [[.12, 1, 0]] }, 'head.rx': osc(-.03, 4, .1, 2),
        'armR.rx': osc(.05, 1, .5), 'armR.rz': { k: [[0, .03]], o: [[.02, 2, .2]] }, 'cape.rz': osc(.03, 1, .3), 'cape.rx': { k: [[0, .05]], o: [[.02, 1, .4]] },
        'ringA.py': osc(1.4, 1, 0), 'ringA.s': osc(.05, 2, .1), 'fx.glow': { k: [[0, .3]], o: [[.3, 1, .1]] } },
      note: 'Barely moving: a slow sway with the bar, the skull tilting as if listening, the spore heart swelling and fading once a bar while the spores rise and sink round him and the moss cloak drifts.' }),
    fidget_a: { name: 'The wisp wanders', len: 8, q: 'bar',
      tr: poses(sp([[0, {}], [B8(1.5), Object.assign({ 'head.ry': .1 }, SPORE(.25)), 's'],
        [B8(3), Object.assign({ 'armL.rx': .32, 'armL.ry': -.22, 'head.ry': .45, 'head.rx': .08, 'head.rz': .15, 'upper.rx': .05, 'fx.glow': 1.2 }, SPORE(.3)), 's'],
        [B8(4), Object.assign({ 'armL.rx': .36, 'armL.ry': -.25, 'head.ry': .55, 'head.rx': .12, 'head.rz': .22, 'upper.rx': .07, 'fx.glow': 1.5 }, SPORE(.32)), 's'],
        [B8(5), Object.assign({ 'armL.rx': .34, 'armL.ry': -.24, 'head.ry': .5, 'head.rx': .1, 'head.rz': .2, 'upper.rx': .06, 'fx.glow': 1.3 }, SPORE(.28)), 's'],
        [B8(6.25), Object.assign({ 'armL.rx': .03, 'armL.ry': 0, 'head.ry': .4, 'head.rx': .06, 'head.rz': .12, 'fx.glow': .6 }, SPORE(.15)), 's'],
        [B8(7), { 'head.ry': .1, 'head.rz': .05 }, 's'], [1, {}, 's']])),
      ev: [[B8(4), 'element']], note: 'He stands still while the spores drift wide; the caged wisp leans out ahead on its staff toward you as if it wants to go, the skull turning slowly after it, and then he draws it back.' },
    fidget_b: { name: 'Sheds spores from the antlers', len: 8, q: 'bar',
      tr: poses(sp([[0, {}], [B8(2), Object.assign({ 'head.rx': .38, 'upper.rx': .1, 'rider.crouch': .1, 'cape.rx': -.05 }, SPORE(-.15)), 's'],
        [B8(3), { 'head.rx': .4, 'head.rz': .18, 'upper.rx': .1, 'upper.rz': .03, 'rider.crouch': .12 }, 's'],
        [B8(3.5), { 'head.rx': .4, 'head.rz': -.18, 'upper.rx': .1, 'upper.rz': -.03, 'rider.crouch': .12 }, 's'],
        [B8(4), Object.assign({ 'head.rx': .36, 'head.rz': .1, 'upper.rx': .08, 'rider.crouch': .15, 'cape.rz': .08, 'fx.glow': .8 }, SPORE(.45)), 'o'],
        [B8(5.5), Object.assign({ 'head.rx': -.22, 'head.rz': 0, 'upper.rx': -.04, 'rider.crouch': 0, 'armR.rx': -.45, 'armR.rz': -.2, 'fx.glow': 1.5 }, SPORE(.35)), 's'],
        [B8(6.5), Object.assign({ 'head.rx': -.15, 'armR.rx': -.3, 'fx.glow': 1 }, SPORE(.15)), 's'], [1, {}, 's']])),
      ev: [[B8(4), 'element']], note: 'He lowers the great head slowly and shakes the antlers once, left, right, on the beat; spores pour off the shelf fungus and spread round him. Then he lifts the skull high, the heart glowing, and the root fingers of the back hand open.' },
    taunt: { name: 'Follow the light', len: 2, q: 'beat',
      tr: poses(sp([[0, {}], [B2(.5), { 'armL.rx': .3, 'upper.rx': .06, 'armR.rx': -1, 'armR.rz': -.15, 'head.rz': .2, 'head.ry': .1, 'fx.glow': 1 }, 's'],
        [B2(1), { 'armL.rx': .32, 'upper.rx': .07, 'armR.rx': -.55, 'armR.rz': -.1, 'head.rz': .25, 'fx.glow': 1.3 }, 's'],
        [B2(1.5), { 'armL.rx': .3, 'upper.rx': .06, 'armR.rx': -1, 'armR.rz': -.15, 'head.rz': .22, 'fx.glow': 1.1 }, 's'], [1, {}, 's']])),
      ev: [[B2(.5), 'taunt']], note: 'He leans the wisp out toward you and beckons twice with the root fingers of his other hand, the skull tilted: this way, little rider.' },
    signature: { name: 'Will-o\'-Wisp 540 (signature)', len: 3, unit: 'sim', q: 'now', grp: 'Specials',
      tr: merge(poses(sp([[0, { 'rider.crouch': .5, 'upper.rx': .1, 'armL.py': -.6 }],
        [B3(.35), Object.assign({ 'rider.py': 3, 'rider.crouch': -.1, 'armL.py': 1.5, 'demo.py': 6, 'cape.rx': .2, 'fx.glow': 1 }, SPORE(.2)), 'q'],
        [B3(1.3), Object.assign({ 'rider.py': 7, 'board.py': 1.5, 'rider.crouch': .1, 'armL.py': 6, 'armL.rz': .15, 'armR.rx': -1.6, 'armR.rz': -.6, 'head.rx': -.3, 'cape.rx': .5, 'demo.py': 22, 'fx.glow': 2, 'fx.trail': 2 }, SPORE(.6)), 's'],
        [B3(1.8), Object.assign({ 'rider.py': 6.5, 'board.py': 1.2, 'rider.crouch': .15, 'armL.py': 5.5, 'armL.rz': .12, 'armR.rx': -1.3, 'armR.rz': -.5, 'head.rx': -.2, 'cape.rx': .45, 'demo.py': 20, 'fx.glow': 1.8 }, SPORE(.5)), 's'],
        [B3(2.5), { 'rider.crouch': .75, 'upper.rx': .15, 'head.rx': .2, 'armL.py': -.4, 'demo.py': 0, 'lift.py': -2, 'cape.rx': .1, 'fx.glow': 1.5 }, 'i'],
        [B3(2.75), Object.assign({ 'rider.crouch': .45, 'upper.rx': .08, 'lift.py': -.6 }, SPORE(.3)), 's'], [1, {}, 's']])),
        // review: the card does the 540 (a slow 540 shove-it) while he barely turns, a half turn the other way with the skull looking back
        // over the shoulder; this keeps him still where every other spinner whirls, and parts it from Saba's 540 bigspin
        { 'board.ry': [[0, 0], [B3(.45), 0], [B3(2.35), -TAU * 1.5, 's'], [1, -TAU * 1.5]], 'demo.ry': [[0, 0], [B3(.6), 0], [B3(2.45), PI, 'x'], [1, PI]],
          'head.ry': [[0, 0], [B3(.7), 0], [B3(1.5), -.55, 's'], [B3(2.2), .3, 's'], [B3(2.8), 0, 's'], [1, 0]] }),
      ev: [[B3(.3), 'pop'], [B3(.35), 'trick', 'Will-o\'-Wisp 540'], [B3(1.3), 'element'], [B3(2.5), 'land', 'special']],
      note: 'He plants the bog-oak staff and rises off it, slow as smoke, the staff lifted high and the wisp blazing; the moss cloak streams and the spores blow wide while the card turns a slow 540 shove-it flat under his hooves and he only turns half round the other way, the skull looking back at you over his shoulder. He comes down late and heavy, the staff foot striking the card.' },
    story_entrance: { name: 'Out of the Rot Mouth: the light that leads', len: 24, q: 'bar', mouthOpen: 4,
      line: 'Follow the light, little rider. Everyone does.',
      tr: merge(poses(sp([[0, Object.assign({ 'rider.crouch': .8, 'upper.rx': .3, 'head.rx': .55, 'armR.rx': -.3, 'cape.rx': -.05, 'fx.dim': .5 }, SPORE(-.2))],
        [B24(4), Object.assign({ 'rider.crouch': .8, 'upper.rx': .28, 'head.rx': .5, 'armR.rx': -.3, 'fx.dim': .2 }, SPORE(-.2)), 's'],
        // rising out of the mouth, antlers first, slower than anything else in the fen
        [B24(6), Object.assign({ 'rider.crouch': .45, 'upper.rx': .15, 'head.rx': .4, 'armR.rx': -.15, 'fx.glow': .6 }, SPORE(0)), 's'],
        [B24(7), Object.assign({ 'rider.crouch': .15, 'upper.rx': .05, 'head.rx': .1, 'fx.glow': 1.2 }, SPORE(.2)), 's'],
        [B24(8), Object.assign({ 'rider.crouch': 0, 'upper.rx': -.02, 'head.rx': -.15, 'fx.glow': 1 }, SPORE(.25)), 's'],
        // a slow glide toward you, the wisp held out ahead
        [B24(10), Object.assign({ 'armL.rx': .25, 'upper.rx': .03, 'head.rx': 0, 'head.ry': .1, 'cape.rx': .25, 'fx.glow': .8 }, SPORE(.2)), 's'],
        [B24(12), Object.assign({ 'armL.rx': .28, 'upper.rx': .04, 'head.ry': 0, 'cape.rx': .05, 'fx.glow': 1 }, SPORE(.2)), 's'],
        // the lore: the light held out to you, the stag tilt, the beckoning roots
        [B24(13.5), { 'armL.rx': .35, 'upper.rx': .08, 'head.rz': .25, 'head.ry': .2, 'head.rx': .05, 'fx.glow': 1.4 }, 's'],
        [B24(14), { 'armL.rx': .35, 'upper.rx': .08, 'head.rz': .26, 'head.ry': .2, 'armR.rx': -1, 'armR.rz': -.15, 'fx.glow': 1.5 }, 's'],
        [B24(14.5), { 'armL.rx': .35, 'upper.rx': .08, 'head.rz': .26, 'head.ry': .2, 'armR.rx': -.55, 'armR.rz': -.1 }, 's'],
        [B24(15), { 'armL.rx': .35, 'upper.rx': .08, 'head.rz': .25, 'head.ry': .2, 'armR.rx': -1, 'armR.rz': -.15, 'fx.glow': 1.5 }, 's'],
        [B24(15.5), { 'armL.rx': .33, 'upper.rx': .07, 'head.rz': .2, 'head.ry': .15, 'armR.rx': -.55, 'armR.rz': -.1 }, 's'],
        [B24(16.5), { 'armL.rx': .05, 'head.rz': -.1, 'head.ry': -.05, 'armR.rx': -.2, 'fx.glow': 1 }, 's'],
        // the staff raised; four strikes on the card, one a beat, four summons
        [B24(17.5), Object.assign({ 'armL.py': 4.5, 'armL.rz': .1, 'head.rx': -.25, 'armR.rx': -.6, 'armR.rz': -.4, 'cape.rx': .15, 'fx.glow': 2 }, SPORE(.5)), 's'],
        [B24(18), { 'armL.py': -.4, 'rider.crouch': .25, 'head.rx': .15, 'armR.rx': -.3, 'armR.rz': -.2, 'fx.glow': 2 }, 'i'],
        [B24(18.5), { 'armL.py': 2.5, 'rider.crouch': .05, 'head.rx': -.1, 'armR.rx': -.3 }, 'q'],
        [B24(19), { 'armL.py': -.4, 'rider.crouch': .25, 'head.rx': .45, 'upper.rx': .08, 'fx.glow': 1.8 }, 'i'],
        [B24(19.5), { 'armL.py': 2.5, 'rider.crouch': .05, 'head.rx': .1 }, 'q'],
        [B24(20), { 'armL.py': -.4, 'rider.crouch': .3, 'armR.rx': .4, 'armR.rz': .3, 'upper.rx': .1, 'fx.glow': 1.8 }, 'i'],
        [B24(20.5), { 'armL.py': 2.5, 'rider.crouch': .05, 'armR.rx': .1 }, 'q'],
        [B24(21), Object.assign({ 'armL.py': -.4, 'rider.crouch': .25, 'head.rz': .2, 'head.rx': -.1, 'fx.glow': 2 }, SPORE(.45)), 'i'],
        [B24(21.5), { 'head.rz': -.15, 'rider.crouch': .15 }, 's'], [B24(22), { 'head.rz': .1, 'rider.crouch': .1 }, 's'],
        [B24(23), Object.assign({ 'head.rz': .05, 'head.rx': -.1, 'fx.glow': .6 }, SPORE(.1)), 's'], [1, {}, 's']])),
        { 'demo.px': [[0, 0], [B24(7.5), 0], [B24(12.5), 16, 's'], [1, 16]] }),
      ev: [[0, 'mouth_rise'], [B24(4), 'mouth_open'], [B24(6), 'mouth_out'], [B24(7), 'glyph'], [B24(13.5), 'element'],
        [B24(18), 'summon', 'Rot Fawn'], [B24(19), 'summon', 'Antler Sprout'], [B24(20), 'summon', 'Root Leech'], [B24(21), 'summon', 'Sporebell Snail'], [B24(22), 'mouth_close']],
      note: 'The Rot Mouth opens and he rises out of it antlers first, slower than anything else in the fen, the wisp waking in its cage and the spores lifting round him. He glides toward you without hurry, holds the light out, tilts the skull like a listening stag and beckons twice with his roots. Then he raises the bog-oak staff and strikes the card four times, one a beat: the Rot Fawn, an Antler Sprout, a Root Leech and a Sporebell Snail come up out of the bog.' },
    select_pose: { name: 'Picked: the lantern-bearer', len: 8, loop: true, q: 'bar',
      tr: { 'lift.py': osc(.7, 2, 0), 'upper.ry': { k: [[0, .3]], o: [[.04, 1, 0]] }, 'head.ry': { k: [[0, .25]], o: [[.08, 1, .2]] }, 'head.rz': { k: [[0, .12]], o: [[.08, 1, .3]] },
        'armL.rx': { k: [[0, .2]], o: [[.03, 2, 0]] }, 'armR.rx': osc(.06, 2, .5), 'cape.rz': osc(.04, 2, 0), 'ringA.py': osc(1.6, 2, 0), 'ringA.s': { k: [[0, .15]], o: [[.06, 4, 0]] },
        'fx.glow': { k: [[0, .7]], o: [[.4, 2, .1]] } },
      note: 'Three-quarter to you, tall and still, the wisp leaned a little toward you, the skull tilted; the spores rise and fall round him and the heart breathes light twice a phrase.' },
    summon_in: { name: 'Strikes the staff on the card', len: 2, q: 'beat',
      tr: poses(sp([[0, {}], [B2(.6), { 'armL.py': 3.5, 'armL.rz': .08, 'head.rx': -.15, 'armR.rx': -.7, 'armR.rz': -.3, 'fx.glow': 1 }, 's'],
        [B2(1), Object.assign({ 'armL.py': -.4, 'rider.crouch': .3, 'upper.rx': .06, 'head.rx': .2, 'armR.rx': -.9, 'armR.rz': -.4, 'fx.glow': 2 }, SPORE(.4)), 'i'],
        [B2(1.5), Object.assign({ 'rider.crouch': .15, 'head.rx': .05, 'armR.rx': -.5, 'fx.glow': 1 }, SPORE(.2)), 's'], [1, {}, 's']])),
      ev: [[B2(1), 'summon'], [B2(1), 'land', 'staff']], note: 'He lifts the bog-oak staff slowly and strikes the card with its foot on the beat, the root hand open; spores burst out round him and the summon climbs up out of them.' },
    victory: { name: 'Victory: the fen closes', len: 8, q: 'bar',
      tr: merge(poses(sp([[0, {}], [B8(1.5), Object.assign({ 'rider.crouch': -.1, 'head.rx': -.15, 'fx.glow': 1 }, SPORE(.2)), 's'],
        [B8(3), Object.assign({ 'armL.py': 5, 'armL.rz': .12, 'head.rx': -.4, 'armR.rx': -1.1, 'armR.rz': -.6, 'cape.rx': .2, 'lift.py': 2, 'fx.glow': 2 }, SPORE(.6)), 's'],
        [B8(5.5), Object.assign({ 'armL.py': 4.5, 'armL.rz': .1, 'head.rx': -.3, 'armR.rx': -.9, 'armR.rz': -.5, 'cape.rx': .25, 'lift.py': 2.5, 'fx.glow': 1.6 }, SPORE(.5)), 's'],
        [B8(6.5), { 'armL.py': -.3, 'rider.crouch': .25, 'head.rx': .15, 'lift.py': 0, 'fx.glow': 1.2 }, 'i'], [1, {}, 's']])),
        { 'demo.ry': [[0, 0], [B8(2), 0], [B8(6), TAU, 's'], [1, TAU]] }),
      ev: [[B8(3), 'victory'], [B8(6.5), 'land', 'staff']], note: 'He draws himself up, raises the staff high with the wisp blazing, lifts the skull in a silent bellow while the spores spread wide, turns one slow full circle, and sets the staff down on the card.' },
    defeat: { name: 'Defeat: leans on the staff', len: 8, q: 'bar',
      tr: poses(sp([[0, {}], [B8(.8), { 'upper.rx': -.2, 'head.rx': -.35, 'board.rx': .15, 'lift.px': -1.5, 'fx.dim': .3 }, 'o'],
        [B8(3), Object.assign({ 'rider.crouch': 1, 'upper.rx': .3, 'head.rx': .5, 'head.rz': .1, 'armR.rx': -.3, 'armR.rz': .2, 'armL.py': 5.5, 'armR.py': 3, 'board.rx': -.05, 'lift.py': -4, 'cape.rx': -.1, 'fx.dim': .55, 'fx.trail': -1 }, SPORE(-.2)), 's'],
        [B8(5.5), Object.assign({ 'rider.crouch': 1.1, 'upper.rx': .35, 'head.rx': .62, 'head.rz': .15, 'armR.rx': -.35, 'armR.rz': .25, 'armL.py': 8, 'armR.py': 6, 'lift.py': -6.5, 'lift.rz': -.06, 'cape.rx': -.12, 'fx.dim': .75, 'fx.trail': -1 }, SPORE(-.35)), 's'],
        [1, Object.assign({ 'rider.crouch': 1.1, 'upper.rx': .36, 'head.rx': .65, 'head.rz': .15, 'armR.rx': -.35, 'armR.rz': .25, 'armL.py': 8, 'armR.py': 6, 'lift.py': -7.5, 'lift.rz': -.06, 'cape.rx': -.12, 'fx.dim': .8, 'fx.trail': -1 }, SPORE(-.35)), 's']]), { zero: false }),
      ev: [[.05, 'ko'], [.1, 'defeat']], note: 'Struck, he sinks slowly onto his knees on the sinking card, leaning on the bog-oak staff, the antlered skull bowing to the bog; the wisp and the heart dim and the spores settle in close. He stays on the card.' },
    meet_talk: { name: 'Talking at the ring', len: 4, loop: true, q: 'bar',
      tr: { 'lift.py': osc(.45, 1, 0), 'upper.rz': osc(.02, 1, 0), 'head.rz': { k: [[0, .1]], o: [[.1, 2, .2]] }, 'head.rx': osc(.05, 2, 0, 2), 'head.ry': { k: [[0, .12]], o: [[.06, 1, 0]] },
        'armR.rx': { k: [[0, -.5]], o: [[.2, 2, .1]] }, 'armR.rz': { k: [[0, -.1]] }, 'armL.rx': { k: [[0, .12]], o: [[.02, 1, .3]] }, 'cape.rz': osc(.03, 1, .3),
        'ringA.py': osc(1.2, 1, 0), 'fx.glow': { k: [[0, .5]], o: [[.3, 2, 0]] } },
      note: 'Speaks without moving much: the skull tilting slowly on beats one and three, the root fingers of the back hand opening and closing, the heart glowing with the words.' },
    hit_heavy: { name: 'Hit, heavy (antlers rattle)', len: 1.5, q: 'now', add: true,
      tr: poses(sp([[0, {}], [.1, Object.assign({ 'upper.rx': -.18, 'head.rx': -.3, 'head.rz': .14, 'rider.crouch': .3, 'armR.rz': -.5, 'board.rx': .2, 'board.ry': .15, 'lift.px': -1.2, 'cape.rx': .2, 'fx.dim': .45 }, SPORE(.35)), 'o'],
        [.25, { 'head.rz': -.12, 'head.rx': -.15, 'rider.crouch': .35, 'board.rx': -.1, 'fx.dim': .3 }, 's'], [.4, { 'head.rz': .08, 'rider.crouch': .3, 'board.rx': .05 }, 's'],
        [.6, { 'head.rz': -.04, 'head.rx': .1, 'rider.crouch': .15 }, 's'], [1, {}, 'e']])),
      ev: [[.05, 'hit', 'heavy']], note: 'The blow barely moves him: the skull jerks back and the antlers rattle side to side, spores shaken loose in a cloud; the staff stays planted and he lowers his head again.' },
    // ---- shared moves he does his own way
    cruise: S => ({ name: 'Cruise (the lantern-bearer)', len: 2, loop: true, q: 'beat', mood: true,
      tr: { 'lift.py': osc(.45, 1, 0), 'lift.rz': osc(.012, 1, .1), 'rider.crouch': { k: [[0, .08]], o: [[-.04, 2, 0, 2]] }, 'armL.py': { k: [[0, .08 * KP]], o: [[-.04 * KP, 2, 0, 2]] },
        'armL.rx': { k: [[0, .2 + .08 * KR]], o: [[-.04 * KR, 2, 0, 2]] }, 'upper.rx': { k: [[0, .04]] }, 'cape.rx': { k: [[0, .2]], o: [[.03, 1, .3]] }, 'head.rz': osc(.05, 1, .2),
        'armR.rx': osc(.05, 1, .5), 'ringA.py': osc(1, 1, 0), 'fx.trail': .4 },
      note: 'Upright and unhurried, the wisp leaned ahead like a lantern, the moss cloak streaming back, the knees hardly giving.' }),
    ollie: S => ({ name: 'Ollie (off the staff)', len: 1.5, unit: 'sim', q: 'now',
      tr: poses(sp([[0, { 'rider.crouch': .45, 'upper.rx': .1 }], [.15, { 'rider.crouch': -.1, 'rider.py': 1.5, 'board.rz': .4, 'armL.py': -1.2, 'demo.py': 3 }, 'q'],
        [.38, { 'rider.py': 3, 'rider.crouch': .2, 'board.py': 1.6, 'board.rz': -.05, 'armL.py': 2, 'cape.rx': .3, 'demo.py': 12 }, 'o'], [.62, { 'rider.py': 2.4, 'rider.crouch': .2, 'board.py': 1.2, 'armL.py': 1.5, 'cape.rx': .35, 'demo.py': 13 }, 's'],
        [.88, { 'rider.crouch': .55, 'upper.rx': .12, 'armL.py': -.3, 'demo.py': 2, 'lift.py': -1 }, 'i'], [1, {}, 's']])),
      ev: [[.15, 'pop'], [.88, 'land']], note: 'He pushes off the staff rather than jumping: a heavy, low pop, the cloak lifting, and a landing that sinks deep and slow.' }),
    air: S => ({ name: 'In the air (cloak spread)', len: 2, loop: true, q: 'now',
      tr: { 'rider.crouch': { k: [[0, .15]], o: [[.03, 1, 0]] }, 'armL.py': { k: [[0, 1.5]], o: [[.3, 1, .1]] }, 'rider.py': { k: [[0, 1.6]], o: [[.4, 1, .25]] }, 'board.py': { k: [[0, 1]] },
        'armR.rz': { k: [[0, -.5]], o: [[.08, 1, .5]] }, 'cape.rx': { k: [[0, .45]], o: [[.06, 1, .2]] }, 'head.rx': -.1, 'board.rz': osc(.04, 1, .1), 'lift.py': osc(.3, 1, 0),
        'ringA.s': { k: [[0, .3]] }, 'ringA.py': { k: [[0, 2]], o: [[1, 1, 0]] }, 'demo.py': { k: [[0, 16]], o: [[1.5, 1, 0]] } },
      note: 'Hanging like a drowned thing in deep water: the moss cloak spread behind, roots trailing, the spores blown out round him.' }),
    land: S => ({ name: 'Land (rooted)', len: 1, unit: 'beat', q: 'now',
      tr: poses(sp([[0, { 'demo.py': 3 }], [.15, { 'rider.crouch': .5, 'upper.rx': .1, 'head.rx': .15, 'lift.py': -1.4 }, 'i'], [.6, { 'rider.crouch': .25, 'lift.py': -.3 }, 's'], [1, {}, 's']])),
      ev: [[.15, 'land', 'heavy']], note: 'Lands and stays down a long moment, the staff foot and the hooves settling into the card like roots.' }),
    land_heavy: S => ({ name: 'Land, heavy (the bog shakes)', len: 1.5, unit: 'beat', q: 'now',
      tr: poses(sp([[0, { 'demo.py': 8 }], [.12, Object.assign({ 'rider.crouch': .8, 'upper.rx': .15, 'head.rx': .3, 'armL.py': -.6, 'armR.rz': -.4, 'board.rz': -.06, 'lift.py': -2.6, 'cape.rx': -.15, 'fx.glow': 1.2 }, SPORE(.5)), 'i'],
        [.5, Object.assign({ 'rider.crouch': .4, 'upper.rx': .08, 'head.rx': .1, 'lift.py': -.4 }, SPORE(.25)), 's'], [1, {}, 's']])),
      ev: [[.12, 'land', 'heavy']], note: 'He comes down like a falling oak: knees deep, the staff struck down with him, a ring of spores blown out across the bog.' }),
    stun: S => ({ name: 'Stunned (rooted, antlers swaying)', len: 4, loop: true, q: 'now',
      tr: { 'board.rx': osc(.22, 4, 0), 'board.rz': osc(.12, 3, .2), 'board.ry': osc(.1, 2, .5), 'lift.py': { k: [[0, -1]], o: [[.6, 4, 0, 1]] },
        'rider.crouch': { k: [[0, .35]], o: [[.05, 4, 0]] }, 'armL.py': { k: [[0, .35 * KP]], o: [[.05 * KP, 4, 0]] }, 'armL.rx': { k: [[0, .35 * KR]], o: [[.05 * KR, 4, 0]] },
        'upper.rz': osc(.06, 2, .3), 'head.rz': osc(.22, 2, 0), 'head.rx': { k: [[0, .2]], o: [[.05, 4, .2]] }, 'armR.rz': osc(.3, 2, .25), 'cape.rz': osc(.08, 2, .4), 'ringA.s': osc(.15, 2, 0), 'fx.dim': .3, 'fx.trail': -.4 },
      note: 'The card wobbles and he does not: he leans on the planted staff while the great antlered head sways heavily side to side and the root hand swings for balance.' }),
    ...Object.fromEntries(['ollie_load', 'pump', 'boost', 'tuck', 'powerslide', 'carve_toe', 'carve_heel', 'kickflip', 'heelflip', 'impossible', 'pop_shuvit', 'double_flip', 'nosegrab', 'indy', 'method', 'melon',
      'spin_180', 'spin_360', 'spin_540', 'revert', 'manual', 'grind_in', 'grind_5050', 'nosegrind', 'grind_50', 'boardslide', 'grind_out', 'air_jump', 'slam_drop', 'wallie', 'wall_ride', 'wallplant',
      'special_deck_shuffle', 'special_tableflip', 'special_seal_grind', 'special_straight_flush', 'special_four_kind', 'hit_light', 'bail', 'hurt_idle', 'look_back', 'summon_fusion', 'command', 'cast_spell',
      'set_trap', 'pickup', 'level_up', 'mouth_exit', 'leave', 'run_start', 'ride_into_mouth', 'gate_drop', 'outfit_turn'].map(k => [k, (S, base) => staffFix(base)]))
  }
});
})(typeof window !== 'undefined' ? window : globalThis);
