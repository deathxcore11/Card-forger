// ---------- Motion cast: Sorrel, Chimera Keeper (Ashen Orchard, Fire). DESIGN ONLY. Parts: card trail legs torso armR armL heart head.
// How she moves: crooked and tender. She sways like a lantern on a hook, her horned head cocked like a bird listening, and her joints catch and
// then melt. The patchwork coat (the torso) is alive: it breathes half a beat after she does, twitches where an eye opens, and swells when
// something inside it wants out. Her back hand (armR) carries the caged stitched heart out in front like a lantern; the heart is its own part,
// so every pose that moves armR moves the heart with the hand (withHeart below). Map tempo 72/80/62: slow, smouldering, a little off-kilter.
(function (G) {
'use strict';
const M = G.DSMotion, { poses, merge, osc, TAU, PI } = M;
const B = (b, L) => b / L;
// where her hand (holding the heart's chain) goes when armR turns: three.js XYZ order, the hand 7 blocks down and 5 forward of the shoulder
const HAND = [-0.6, -7, 5];
function handDelta(rx, ry, rz) {
  let [x, y, z] = HAND, c = Math.cos(rz), s = Math.sin(rz); [x, y] = [x * c - y * s, x * s + y * c];
  c = Math.cos(ry); s = Math.sin(ry); [x, z] = [x * c + z * s, -x * s + z * c];
  c = Math.cos(rx); s = Math.sin(rx); [y, z] = [y * c - z * s, y * s + z * c];
  return [x - HAND[0], y - HAND[1], z - HAND[2]];
}
const r2 = v => Math.round(v * 100) / 100;
const withHeart = p => { const d = handDelta(p['armR.rx'] || 0, p['armR.ry'] || 0, p['armR.rz'] || 0); return Object.assign({}, p, { 'heart.px': r2(d[0]), 'heart.py': r2(d[1]), 'heart.pz': r2(d[2]) }); };
// poses() with the heart kept in the hand at every key
const hposes = (list, opt) => poses(list.map(k => [k[0], withHeart(k[1]), k[2]]), opt);
const keys0 = list => [[0, 0]].concat(list).concat([[1, 0]]);
const circle = (b0, b1, L, R, dir) => { const px = [[0, 0], [b0 / L, 0]], pz = [[0, 0], [b0 / L, 0]], ry = [[0, 0], [b0 / L, 0]], N = 12;
  for (let i = 1; i <= N; i++) { const u = i / N, s = u * u * (3 - 2 * u), th = TAU * s, t = (b0 + (b1 - b0) * u) / L;
    px.push([t, R * Math.sin(th), 'l']); pz.push([t, dir * R * (1 - Math.cos(th)), 'l']); ry.push([t, -dir * th, 'l']); }
  px.push([1, 0]); pz.push([1, 0]); ry.push([1, -dir * TAU]); return { 'demo.px': px, 'demo.pz': pz, 'demo.ry': ry }; };
const L20 = 20;
M.cast('sorrel', {
  name: 'Sorrel', about: 'Crooked and tender: sways like a lantern on a hook, head cocked like a listening bird, joints that catch and then melt. The coat moves half a beat after she does.',
  style: { w: .35, snap: .3, float: .65, flair: .7, bounce: .6, lean: .45, tuck: .65, arms: 'tight', spin: -1, el: 'Fire', glow: 0xff9a4a, accent: 0x6a3a5a },
  clips: {
    idle: S => ({ len: 4, loop: true, q: 'bar', mood: true, name: 'Sways, the coat breathing',
      tr: { 'lift.py': osc(.7, 1, 0), 'lift.rz': osc(.03, 1, .1), 'rider.crouch': { k: [[0, .2]], o: [[-.07, 4, 0, 2]] },
        'upper.rx': .1, 'upper.rz': osc(.05, 1, 0), 'head.rz': { k: [[0, .18]], o: [[.06, 1, .25]] }, 'head.ry': osc(.15, 1, .1), 'head.rx': osc(-.04, 4, .15, 2),
        'torso.sx': osc(.025, 4, .25), 'torso.sz': osc(.02, 4, .25), 'heart.rz': osc(.1, 2, 0), 'heart.rx': osc(.06, 1, .3),
        'armR.rx': osc(-.03, 2, 0), 'heart.py': osc(.15, 2, 0), 'heart.pz': osc(.21, 2, 0),
        'armL.rx': { k: [[0, -.1]], o: [[.04, 1, 0]] }, 'fx.glow': { k: [[0, .3]], o: [[.3, 1, 0]] } },
      note: 'She sways slowly from hip to hip with her horned head cocked, the caged heart swinging in front of her like a lantern. The coat breathes on every beat, half a beat after she does.' }),
    fidget_a: { name: 'Strokes the eyes shut', len: 8, q: 'bar',
      tr: merge(hposes([[0, {}], [B(1, 8), { 'torso.sx': .06, 'torso.rz': .05, 'head.rx': .35, 'head.ry': .3, 'head.rz': .2, 'rider.crouch': .2 }, 'o'],
        [B(1.5, 8), { 'torso.sx': .02, 'torso.rz': .02, 'armL.rx': -.85, 'armL.rz': -.45, 'upper.rx': .15, 'head.rx': .4, 'head.ry': .2, 'head.rz': .25, 'rider.crouch': .25 }, 's'],
        [B(2, 8), { 'torso.sx': 0, 'armL.rx': -.35, 'armL.rz': -.35, 'upper.rx': .12, 'head.rx': .4, 'head.ry': .1, 'head.rz': .25, 'rider.crouch': .25 }, 's'],
        [B(2.5, 8), { 'torso.sx': .05, 'torso.rz': -.05, 'armL.rx': -.4, 'armL.rz': -.3, 'upper.rx': .12, 'head.rx': .35, 'head.ry': -.3, 'head.rz': -.1, 'rider.crouch': .25 }, 'o'],
        [B(3, 8), { 'torso.sx': .02, 'armL.rx': -1.0, 'armL.rz': -.6, 'upper.rx': .15, 'head.rx': .4, 'head.ry': -.2, 'head.rz': .1, 'rider.crouch': .3 }, 's'],
        [B(3.5, 8), { 'torso.sx': 0, 'armL.rx': -.5, 'armL.rz': -.5, 'upper.rx': .15, 'head.rx': .4, 'head.ry': -.1, 'head.rz': .15, 'rider.crouch': .3 }, 's'],
        [B(4, 8), { 'torso.sz': .06, 'torso.sx': .03, 'armL.rx': -.55, 'armL.rz': -.4, 'upper.rx': .2, 'head.rx': .55, 'head.ry': .05, 'head.rz': .2, 'rider.crouch': .35 }, 'o'],
        [B(4.5, 8), { 'torso.sz': .02, 'armL.rx': -.8, 'armL.rz': -.3, 'upper.rx': .2, 'head.rx': .5, 'head.rz': .25, 'rider.crouch': .35 }, 's'],
        [B(5, 8), { 'torso.sz': 0, 'armL.rx': -.3, 'armL.rz': -.3, 'upper.rx': .15, 'head.rx': .4, 'head.rz': .3, 'rider.crouch': .3 }, 's'],
        [B(5.5, 8), { 'armL.rx': -.3, 'armL.rz': -.25, 'upper.rx': .05, 'head.rx': .1, 'head.rz': .35, 'head.ry': .2, 'rider.crouch': .2, 'fx.glow': .7 }, 's'],
        [B(6.5, 8), { 'armL.rx': -.4, 'armL.rz': -.3, 'head.rx': .15, 'head.rz': .3, 'head.ry': .15, 'rider.crouch': .2, 'fx.glow': .4 }, 's'], [1, {}, 's']]),
        { 'heart.rz': [[0, 0], [B(1, 8), .15], [B(2, 8), -.12], [B(3, 8), .1], [B(4, 8), -.15], [B(5, 8), .1], [B(6.5, 8), -.05], [1, 0]] }),
      ev: [[B(1, 8), 'glyph']], note: 'The coat twitches where an eye opens; her head snaps to it like a bird. She strokes it shut, and another opens on the other side, then a third at her belly. When the last is shut she tilts her head, fond, and hums to it.' },
    fidget_b: { name: 'Whispers to the coat', len: 8, q: 'bar',
      tr: merge(hposes([[0, {}], [B(1, 8), { 'armL.rx': -1.3, 'armL.rz': .4, 'upper.rx': .2, 'upper.ry': .3, 'head.rx': .4, 'head.ry': .45, 'head.rz': .25, 'torso.sx': .04 }, 's'],
        [B(2, 8), { 'armL.rx': -1.3, 'armL.rz': .4, 'upper.rx': .22, 'upper.ry': .3, 'head.rx': .5, 'head.ry': .45, 'head.rz': .3, 'torso.sx': .04 }, 's'],
        [B(3, 8), { 'armL.rx': -1.3, 'armL.rz': .4, 'upper.rx': .2, 'upper.ry': .3, 'head.rx': .42, 'head.ry': .5, 'head.rz': .25, 'torso.sx': .05 }, 's'],
        [B(3.5, 8), { 'armL.rx': -1.25, 'armL.rz': .4, 'upper.rx': .2, 'upper.ry': .32, 'head.rx': .35, 'head.ry': .55, 'head.rz': -.2, 'torso.sx': .07 }, 'o'],
        [B(4.5, 8), { 'armL.rx': -.6, 'armL.rz': .2, 'upper.rx': -.15, 'upper.ry': .1, 'head.rx': -.25, 'head.ry': .2, 'head.rz': .1, 'torso.sx': .02 }, 'b'],
        [B(5.5, 8), { 'armL.rx': -.5, 'upper.rx': -.1, 'upper.ry': .05, 'head.rx': -.2, 'head.ry': .1, 'head.rz': .15, 'armR.rx': -.6, 'armR.rz': -.2 }, 's'],
        [B(6.5, 8), { 'armL.rx': -.4, 'upper.rx': .05, 'upper.ry': -.25, 'head.rx': .1, 'head.ry': -.4, 'head.rz': -.35, 'armR.rx': -1.25, 'armR.rz': -.15, 'fx.glow': 1 }, 's'],
        [B(7.2, 8), { 'upper.ry': -.15, 'head.ry': -.25, 'head.rz': -.25, 'armR.rx': -.9, 'armR.rz': -.1, 'fx.glow': .6 }, 's'], [1, {}, 's']]),
        { 'upper.rz': keys0([[B(4.5, 8), 0], [B(4.75, 8), .07], [B(5, 8), -.06], [B(5.25, 8), .05], [B(5.5, 8), -.03], [B(5.9, 8), 0]]),
          'heart.rz': keys0([[B(4.5, 8), 0], [B(5, 8), .25], [B(5.5, 8), -.2], [B(6, 8), .1], [B(7, 8), -.05], [B(7.8, 8), 0]]) }),
      note: 'She lifts the lapel of the coat and bends her horned head down into it to whisper; she listens, head tipped the other way, then laughs with her shoulders. She raises the caged heart to her ear as if it had answered too.' },
    taunt: { name: 'Room for one more', len: 2, q: 'beat',
      tr: merge(hposes([[0, {}], [.25, { 'armR.rx': -1.0, 'armR.rz': -.35, 'head.rz': .3, 'head.rx': .1, 'upper.ry': -.25, 'rider.crouch': .2, 'fx.glow': .5 }, 'b'],
        [.5, { 'armR.rx': -1.05, 'armR.rz': -.35, 'head.rz': .35, 'upper.ry': -.25, 'armL.rx': -1.2, 'armL.rz': .6, 'rider.crouch': .25, 'fx.glow': 1.2 }, 's'],
        [.75, { 'armR.rx': -1.05, 'armR.rz': -.35, 'head.rz': .3, 'upper.ry': -.2, 'armL.rx': -.9, 'armL.rz': .3, 'rider.crouch': .2, 'fx.glow': 1 }, 's'], [1, {}, 's']]),
        { 'heart.s': [[0, 0], [.375, 0], [.5, .16, 'o'], [.6, 0], [.75, .16, 'o'], [.85, 0], [1, 0]] }),
      ev: [[.25, 'taunt'], [.5, 'glyph']], note: 'She holds the caged heart out at you, head cocked, and it beats twice, swelling on the beat. With the other hand she beckons: there is room in the coat for one more.' },
    signature: { name: 'Unpicked Seam (signature: a varial kickflip with a late shuvit back)', len: 3, unit: 'sim', q: 'now', grp: 'Specials',
      tr: merge(hposes([[0, { 'rider.crouch': .7, 'upper.rx': .15 }], [B(.5, 3), { 'rider.py': 2.5, 'rider.crouch': -.15, 'armL.rz': .9, 'armL.rx': -.5, 'armR.rz': -.3, 'head.rz': .3, 'demo.py': 8, 'fx.glow': .8 }, 'o'],
        [B(1.5, 3), { 'rider.py': 7, 'board.py': 2.5, 'rider.crouch': .6, 'armL.rz': 2.2, 'armR.rz': -.45, 'head.rz': -.3, 'head.rx': .35, 'torso.sx': .07, 'demo.py': 24, 'fx.glow': 1.6, 'fx.trail': 2 }, 'o'],
        [B(2, 3), { 'rider.py': 6, 'board.py': 2, 'rider.crouch': .5, 'armL.rz': 1.6, 'armR.rz': -.35, 'head.ry': -.4, 'head.rz': .2, 'head.rx': .3, 'torso.sx': .04, 'demo.py': 22, 'fx.glow': 1.2 }, 's'],
        [B(2.5, 3), { 'rider.crouch': .95, 'upper.rx': .25, 'armL.rz': .5, 'head.rz': .25, 'head.rx': .2, 'torso.sx': .05, 'torso.sy': -.03, 'demo.py': 0, 'lift.py': -1.2 }, 'i'], [1, {}, 'e']]),
        { 'board.rx': [[0, 0], [B(.5, 3), 0], [B(1.6, 3), -TAU, 's'], [1, -TAU]],
          'board.ry': [[0, 0], [B(.5, 3), 0], [B(1.5, 3), PI, 's'], [B(1.8, 3), PI], [B(2.4, 3), 0, 'x'], [1, 0]],
          'demo.ry': [[0, 0], [B(.5, 3), 0], [B(2.4, 3), -TAU, 'x'], [1, -TAU]],
          'heart.rz': [[0, 0], [B(.5, 3), -.2], [B(1.5, 3), .55], [B(2, 3), -.4], [B(2.5, 3), .3], [B(2.75, 3), -.12], [1, 0]] }),
      ev: [[B(.5, 3), 'pop'], [B(.55, 3), 'trick', 'Unpicked Seam'], [B(1.5, 3), 'glyph'], [B(2, 3), 'trick', 'late shuvit'], [B(2.5, 3), 'land', 'special']],
      note: 'She pops, the card turns a varial kickflip under her while she spins the other way like a scarecrow with one arm flung out and the heart swinging wide on its chain; then, late, she unpicks it, kicking the card a half turn back the way it came just before her feet find it.' },
    story_entrance: { name: 'Out of the Patchwork Face, the keeper of shapes', len: L20, q: 'bar', mouthOpen: 3,
      tr: merge(hposes([[0, { 'rider.crouch': 1, 'upper.rx': .55, 'head.rx': .5, 'armL.rx': -.6, 'armL.rz': -.4, 'torso.sx': -.05, 'fx.dim': .3 }],
        [B(3, L20), { 'rider.crouch': 1, 'upper.rx': .55, 'head.rx': .5, 'armL.rx': -.6, 'armL.rz': -.4, 'torso.sx': -.05, 'fx.dim': .1, 'fx.glow': .8 }, 's'],
        [B(4.5, L20), { 'rider.crouch': .95, 'upper.rx': .5, 'head.rx': .35, 'head.ry': .3, 'armL.rx': -.6, 'armL.rz': -.4, 'torso.sx': .06, 'torso.rz': .05, 'fx.glow': 1 }, 'o'],
        [B(6, L20), { 'rider.crouch': .3, 'upper.rx': .05, 'upper.rz': .15, 'head.rx': -.15, 'head.rz': .35, 'armL.rz': .6, 'torso.sx': .03, 'fx.glow': .7 }, 's'],
        [B(7, L20), { 'rider.crouch': -.1, 'upper.rz': -.1, 'head.rx': -.3, 'head.rz': .1, 'armL.rz': 2.4, 'armL.rx': -.3, 'torso.sx': .05 }, 'b'],
        [B(8, L20), { 'rider.crouch': .25, 'upper.rx': .08, 'head.rz': .2, 'armL.rz': .3, 'lift.rx': -.2 }, 's'],
        [B(8.5, L20), { 'rider.crouch': .25, 'head.ry': .5, 'head.rz': .25, 'lift.rx': -.22 }, 'o'], [B(9.5, L20), { 'rider.crouch': .25, 'head.ry': -.45, 'head.rz': -.1, 'lift.rx': -.22 }, 'o'],
        [B(10.5, L20), { 'rider.crouch': .25, 'head.ry': .3, 'head.rz': .3, 'lift.rx': -.15 }, 'o'],
        [B(11, L20), { 'rider.crouch': .35, 'head.ry': .1, 'head.rz': .25, 'lift.py': -.6 }, 'o'],
        [B(12, L20), { 'rider.crouch': .2, 'armR.rx': -1.1, 'armR.rz': -.2, 'head.rz': .3, 'head.rx': .05, 'upper.ry': -.15, 'fx.glow': 1.2 }, 's'],
        [B(13.5, L20), { 'rider.crouch': .25, 'armR.rx': -.6, 'armR.rz': -.1, 'armL.rx': -.9, 'armL.rz': -.5, 'head.rz': .2, 'head.rx': .35, 'upper.rx': .12, 'fx.glow': .8 }, 's'],
        [B(14, L20), { 'rider.crouch': .25, 'armR.rx': -.5, 'armL.rx': -.4, 'armL.rz': -.4, 'head.rx': .35, 'head.rz': .25, 'upper.rx': .12 }, 's'],
        [B(14.5, L20), { 'rider.crouch': .28, 'armR.rx': -.5, 'armL.rx': -.9, 'armL.rz': -.5, 'torso.sx': .05, 'head.rx': .4, 'head.ry': .3, 'upper.rx': .12 }, 'o'],
        [B(15, L20), { 'rider.crouch': .3, 'armR.rx': -.45, 'armL.rx': -.4, 'armL.rz': -.4, 'torso.sx': .02, 'head.rx': .3, 'head.ry': .1, 'upper.rx': .15 }, 's'],
        [B(15.5, L20), { 'rider.crouch': .5, 'armR.rx': -.3, 'armL.rx': -.7, 'armL.rz': -.6, 'torso.sx': -.03, 'upper.rx': .2, 'head.rx': .3, 'fx.glow': .8 }, 'i'],
        [B(16, L20), { 'rider.crouch': -.05, 'armR.rx': -.5, 'armR.rz': -.45, 'armL.rx': -.4, 'armL.rz': 1.6, 'torso.sx': .09, 'torso.sz': .05, 'upper.rx': -.15, 'head.rx': -.2, 'head.rz': .1, 'fx.glow': 2 }, 'b'],
        [B(17.5, L20), { 'rider.crouch': .2, 'armR.rx': -.2, 'armL.rz': .4, 'torso.sx': 0, 'head.rz': .25, 'head.rx': .05, 'fx.glow': .6 }, 's'], [1, {}, 's']]),
        circle(6.5, 11, L20, 10, -1),
        { 'heart.rz': [[0, 0], [B(6, L20), 0], [B(7, L20), .3], [B(8, L20), -.25], [B(9, L20), .2], [B(10, L20), -.15], [B(11, L20), .25], [B(12, L20), 0], [B(16, L20), 0], [B(16.5, L20), .4], [B(17.5, L20), -.25], [B(18.5, L20), .1], [1, 0]] }),
      ev: [[0, 'mouth_rise'], [B(3, L20), 'mouth_open'], [B(4.5, L20), 'mouth_out'], [B(4.5, L20), 'glyph'], [B(16, L20), 'summon', 'Smolder Imp'], [B(16, L20), 'element']],
      line: 'Every shape the first summon left behind ended up in my coat. Almost every one.',
      note: 'The sewn lips of the Patchwork Face open on beat three and the heart-lantern glows first in the dark. She is curled up inside; the coat stirs before she does, then she unfolds crookedly and stretches one arm up like someone woken. She rides a slow wandering circle, head snapping from side to side, stops, and holds the caged heart up to you while she speaks. She strokes two eyes shut, then throws the coat open on beat sixteen and lets the Smolder Imp out of it.' },
    select_pose: { name: 'Picked: the lantern and the horn', len: 8, loop: true, q: 'bar',
      tr: merge({ 'lift.py': osc(.8, 2, 0), 'rider.crouch': { k: [[0, .2]], o: [[-.06, 8, 0, 2]] }, 'upper.ry': { k: [[0, .3]], o: [[.05, 1, 0]] }, 'upper.rz': osc(.04, 2, 0),
        'head.ry': { k: [[0, .3]], o: [[.1, 1, .3]] }, 'head.rz': { k: [[0, .28]], o: [[.06, 2, .2]] }, 'armL.rx': { k: [[0, -2.45]], o: [[.05, 2, .1]] }, 'armL.rz': -.3,
        'torso.sx': osc(.025, 8, .25), 'heart.rz': osc(.12, 2, 0), 'fx.glow': { k: [[0, .6]], o: [[.3, 2, 0]] } },
        (() => { const p = withHeart({ 'armR.rx': -.5, 'armR.rz': -.12 }); return { 'armR.rx': p['armR.rx'], 'armR.rz': p['armR.rz'], 'heart.px': p['heart.px'], 'heart.py': p['heart.py'], 'heart.pz': p['heart.pz'] }; })()),
      note: 'Three-quarter to you with her head cocked, fingers curled round one ram horn, the caged heart held out like a lantern and swinging; the coat breathes on every beat.' },
    summon_in: { name: 'Plucks the summon from her coat', len: 2, q: 'beat',
      tr: merge(hposes([[0, {}], [.25, { 'armL.rx': -.6, 'armL.rz': -.6, 'upper.rx': .2, 'torso.sx': .05, 'head.rx': .35, 'head.rz': .2, 'rider.crouch': .35 }, 's'],
        [.5, { 'armL.rx': -2.3, 'armL.rz': .5, 'upper.rx': -.15, 'head.rx': -.25, 'head.rz': .1, 'torso.sx': -.02, 'rider.crouch': .05, 'fx.glow': 1.6 }, 'b'],
        [.65, { 'armL.rx': -2.2, 'armL.rz': .45, 'upper.rx': -.1, 'head.rx': -.2, 'rider.crouch': .1, 'fx.glow': 1 }, 's'], [1, {}, 's']]),
        { 'heart.rz': [[0, 0], [.25, .2], [.5, -.35, 'o'], [.75, .15], [1, 0]] }),
      ev: [[.5, 'summon']], note: 'Her hand goes into the coat (the cloth bulges) and comes out with something, tossed up underhand on the beat as if letting a bird go.' },
    victory: { name: 'The coat applauds', len: 8, q: 'bar',
      tr: merge(hposes([[0, {}], [B(1, 8), { 'armL.rx': -1.1, 'armL.rz': -.7, 'upper.rx': .2, 'head.rx': .3, 'rider.crouch': .4, 'torso.sx': -.04 }, 'i'],
        [B(2, 8), { 'armL.rz': 2.6, 'armR.rz': -.5, 'armR.rx': -.8, 'upper.rx': -.2, 'head.rx': -.4, 'head.rz': .2, 'rider.crouch': -.15, 'rider.py': 2, 'lift.py': 2.5, 'torso.sx': .08, 'fx.glow': 2 }, 'b'],
        [B(4, 8), { 'armL.rz': 2.4, 'armR.rz': -.45, 'armR.rx': -.75, 'upper.rx': -.15, 'head.rx': -.3, 'head.rz': -.15, 'rider.py': 1.2, 'lift.py': 2, 'torso.sx': .05, 'fx.glow': 1.4 }, 's'],
        [B(6, 8), { 'rider.crouch': .6, 'upper.rx': .3, 'head.rx': .4, 'head.rz': .2, 'armL.rz': .8, 'armL.rx': .3, 'lift.py': 0 }, 's'],
        [B(7, 8), { 'rider.crouch': .58, 'upper.rx': .3, 'head.rx': .4, 'head.rz': .22, 'armL.rz': .75, 'armL.rx': .3 }, 's'], [1, {}, 's']]),
        { 'demo.ry': [[0, 0], [B(2, 8), 0], [B(5.5, 8), TAU, 'x'], [1, TAU]],
          'upper.ry': keys0([[B(2, 8), 0], [B(2.5, 8), .12], [B(3, 8), -.1], [B(3.5, 8), .1], [B(4, 8), -.08], [B(4.5, 8), .05], [B(5, 8), 0]]),
          'heart.rz': keys0([[B(2, 8), 0], [B(2.5, 8), .35], [B(3.5, 8), -.3], [B(4.5, 8), .25], [B(5.5, 8), -.15], [B(6.5, 8), .05], [B(7.5, 8), 0]]) }),
      ev: [[B(2, 8), 'victory'], [B(2, 8), 'glyph']], note: 'She hugs herself, then throws her arms and the coat wide with the heart held high and spins slowly the contrary way, cackling with her shoulders; it ends in a crooked little curtsey.' },
    defeat: { name: 'Kneels, hugging the heart', len: 8, q: 'bar',
      tr: poses([[0, withHeart({})], [.1, withHeart({ 'upper.rx': -.3, 'head.rx': -.45, 'head.rz': .3, 'board.rx': .2, 'lift.px': -2, 'armL.rz': .6, 'torso.sx': -.03, 'fx.dim': .3 }), 'o'],
        [.3, withHeart({ 'rider.crouch': 1.15, 'upper.rx': .32, 'head.rx': .62, 'head.rz': .25, 'armL.rx': -1.0, 'armL.rz': -.6, 'armR.rx': -.4, 'armR.rz': .05, 'torso.sx': -.05, 'board.rx': -.06, 'lift.px': -2, 'lift.py': -4, 'fx.dim': .55, 'fx.trail': -1 }), 'i'],
        [.8, withHeart({ 'rider.crouch': 1.2, 'upper.rx': .36, 'head.rx': .72, 'head.rz': .3, 'armL.rx': -1.05, 'armL.rz': -.62, 'armR.rx': -.45, 'armR.rz': .05, 'torso.sx': -.05, 'board.rx': 0, 'lift.px': -2, 'lift.py': -7, 'lift.rz': .08, 'fx.dim': .75, 'fx.trail': -1 }), 's'],
        [1, withHeart({ 'rider.crouch': 1.2, 'upper.rx': .37, 'head.rx': .74, 'head.rz': .32, 'armL.rx': -1.05, 'armL.rz': -.62, 'armR.rx': -.45, 'armR.rz': .05, 'torso.sx': -.06, 'board.rx': 0, 'lift.px': -2, 'lift.py': -7.5, 'lift.rz': .08, 'fx.dim': .82, 'fx.trail': -1 }), 's']]),
      ev: [[.05, 'ko'], [.1, 'defeat']], note: 'Struck, her head snaps back; then she folds down onto her knees on the sinking card, both arms round the caged heart, the coat drawn in tight as if every eye in it had shut at once. She stays on the card.' },
    meet_talk: S => ({ len: 4, loop: true, q: 'bar', name: 'Talks with her hands and her head',
      tr: { 'lift.py': osc(.45, 1, 0), 'rider.crouch': { k: [[0, .2]], o: [[-.05, 4, 0, 2]] }, 'upper.rx': .08, 'upper.rz': osc(.04, 1, .5),
        'head.rz': { k: [[0, .1]], o: [[.15, 1, 0]] }, 'head.ry': osc(.12, 2, .2), 'head.rx': osc(.06, 4, .1),
        'armL.rx': { k: [[0, -.7]], o: [[.25, 2, 0]] }, 'armL.rz': { k: [[0, .35]], o: [[.2, 2, .25]] }, 'heart.rz': osc(.2, 2, .1), 'torso.sx': osc(.02, 4, .25),
        'fx.glow': { k: [[0, .4]], o: [[.2, 2, 0]] } },
      note: 'Speaking her line: her free hand draws shapes in the air, her head tips from one shoulder to the other, and the heart sways in time.' }),
    hit_heavy: { name: 'The coat flinches', len: 1.5, q: 'now', add: true,
      tr: poses([[0, {}], [.12, { 'upper.rx': -.4, 'head.rx': -.4, 'head.rz': .4, 'rider.crouch': .5, 'armL.rz': 1.2, 'torso.sx': -.08, 'torso.sy': .05, 'heart.rz': .7, 'heart.rx': .4, 'board.rx': .35, 'board.ry': -.3, 'lift.px': -2.5, 'lift.rx': .2, 'fx.dim': .5 }, 'o'],
        [.4, { 'upper.rx': .15, 'rider.crouch': .7, 'torso.sx': .04, 'torso.sy': -.02, 'heart.rz': -.45, 'heart.rx': -.2, 'board.rx': -.18, 'board.ry': .1, 'head.rz': -.15, 'fx.dim': .25 }, 's'],
        [.7, { 'heart.rz': .2, 'board.rx': .05, 'rider.crouch': .3, 'head.rz': .05 }, 's'], [1, {}, 'e']]),
      ev: [[.05, 'hit', 'heavy']], note: 'The whole coat flinches and squashes in, her head twists away, and the caged heart swings out wide on its chain and back while the card skids.' },
    // ---- the shared moves she does her own way
    air: S => ({ len: 2, loop: true, q: 'now', name: 'In the air, a scarecrow on the wind',
      tr: { 'rider.crouch': { k: [[0, .35]], o: [[.05, 1, 0]] }, 'rider.py': { k: [[0, 1.5]], o: [[.6, 1, .25]] }, 'board.py': .8, 'armL.rz': { k: [[0, .7]], o: [[.15, 1, 0]] }, 'armL.rx': { k: [[0, .2]], o: [[.1, 1, .25]] },
        'head.rz': osc(.2, 1, 0), 'head.rx': -.05, 'torso.sx': osc(.05, 1, .25), 'heart.rz': osc(.3, 1, .3), 'heart.rx': osc(.15, 1, 0), 'upper.rz': osc(.05, 1, .5),
        'lift.py': osc(.4, 1, 0), 'demo.py': { k: [[0, 20]], o: [[2, 1, 0]] } },
      note: 'She hangs like a scarecrow on the wind: one arm loose and drifting, the head lolling from shoulder to shoulder, the coat billowing and the heart swinging under her.' }),
    land: S => ({ len: 1, unit: 'beat', q: 'now', name: 'Land, folding like cloth',
      tr: poses([[0, { 'demo.py': 3 }], [.15, { 'rider.crouch': .85, 'upper.rx': .3, 'head.rx': .3, 'head.rz': .3, 'torso.sx': .06, 'torso.sy': -.04, 'armL.rz': .6, 'heart.rz': .45, 'lift.py': -1.2 }, 'i'],
        [.45, { 'rider.crouch': .35, 'upper.rx': .1, 'head.rz': -.15, 'torso.sx': -.02, 'torso.sy': .02, 'heart.rz': -.3, 'armL.rz': .2 }, 's'], [.7, { 'heart.rz': .12, 'head.rz': .05, 'rider.crouch': .12 }, 's'], [1, {}, 'e']]),
      ev: [[.15, 'land', 'light']], note: 'She folds onto the card like dropped cloth, the coat puffing out, the head flopping to one side; the heart swings on after she has stopped.' }),
    stun: S => ({ len: 4, loop: true, q: 'now', name: 'Stunned, every eye spinning',
      tr: { 'board.rx': osc(.3, 4, 0), 'board.rz': osc(.15, 3, .2), 'board.ry': osc(.12, 2, .5), 'lift.py': { k: [[0, -1]], o: [[.7, 4, 0, 1]] }, 'rider.crouch': { k: [[0, .6]], o: [[.08, 4, 0]] },
        'head.rz': osc(.3, 2, 0), 'head.rx': osc(.2, 2, .25), 'upper.rz': osc(.15, 2, .5), 'upper.rx': osc(-.1, 4, .1), 'armL.rz': { k: [[0, 1.0]], o: [[.5, 2, 0]] }, 'armL.rx': osc(.3, 2, .25),
        'torso.sx': osc(.05, 4, 0), 'heart.rz': osc(.45, 2, .1), 'fx.dim': .3, 'fx.trail': -.4 },
      note: 'The card wobbles under her while her horned head rolls round in slow circles, the coat twitching all over and the heart swinging wildly; she clutches the lantern and keeps her feet.' })
  }
});
})(typeof window !== 'undefined' ? window : globalThis);
