// ---------- Motion: the Open Desert's moving props (animation thread, 1 Dec 2026). DESIGN ONLY until the owner says yes.
// The models thread's baked hints (flame pulse, lantern sway, cloth bob, sand fall) keep running underneath; these clips add the beat on top,
// so every moving prop in a stage keeps time with the music ("the entire game is the music"). Parts: voxel-look/gen/gen37.js and gen39.js.
// Knock props (jar, bale, stool) have no parts of their own: their knock moves the whole prop. The builder's knock physics plays it when one is hit.
(function (G) {
'use strict';
const M = G.DSMotion, { poses, osc } = M;
const own = M.BOSSOWN || (M.BOSSOWN = {});
const has = (parts, n) => parts.indexOf(n) >= 0;
const only = (parts, tr) => { const o = {}; for (const c in tr) { const n = c.split('.')[0]; if (n === 'rider' || n === 'fx' || has(parts, n)) o[c] = tr[c]; } return o; };
const kick = (amp, per, ph) => ({ k: [[0, 0]], o: [[amp, per, ph || 0, 2]] });       // a soft swell on each beat (per = pulses in the clip)
const loop = (parts, name, len, tr, note) => ({ name, grp: 'Idle and move', len, loop: true, q: 'bar', tr: only(parts, tr), note });

own['pp-brazier'] = parts => ({ idle: loop(parts, 'Burns on the beat', 4, { 'flame.s': kick(.12, 4), 'flame.sy': kick(.18, 4, .03), 'flame.rz': osc(.06, 2, .2), 'flame.rx': osc(.04, 1, .6), 'fx.glow': { k: [[0, .5]], o: [[.4, 4, 0, 2]] } },
  'The flame swells up on every beat and leans a little with the wind over the bar.') });
own['pp-lantern-string'] = parts => ({ idle: loop(parts, 'Sways in the wind', 8, { 'lanterns.rx': osc(.06, 1, 0), 'lanterns.rz': osc(.03, 2, .25), 'fx.glow': { k: [[0, .4]], o: [[.25, 8, 0, 2]] } },
  'The string sways slowly over two bars; the lanterns glow up a little on every beat.') });
own['pp-offering-bowl'] = parts => ({ idle: loop(parts, 'The offering glows', 4, { 'glow.s': kick(.15, 1), 'glow.py': osc(.4, 1, .1), 'fx.glow': { k: [[0, .4]], o: [[.5, 1, 0, 2]] } },
  'The glow in the bowl swells once a bar, on the downbeat, and rises a hair.') });
own['pp-awning'] = parts => ({ idle: loop(parts, 'The cloth breathes', 8, { 'cloth.rx': osc(.05, 2, 0), 'cloth.sy': osc(.04, 2, .25), 'cloth.rz': osc(.02, 1, .5) },
  'The awning cloth fills and falls twice over two bars, like slow breathing in the wind.') });
own['pp-shrine-niche'] = parts => ({ idle: loop(parts, 'The eyes watch', 8, { 'eyes.s': kick(.12, 2), 'face.rx': osc(.015, 1, .3), 'fx.glow': { k: [[0, .3]], o: [[.4, 2, 0, 2]] } },
  'The carved eyes brighten on the first beat of every bar, slow as a heartbeat.') });
own['pp-wind-chimes'] = parts => ({ idle: loop(parts, 'Chimes on four', 4, {
    'chimes.rx': [[0, 0], [.7, .04, 's'], [.75, -.24, 'o'], [.84, .14, 's'], [.93, -.05, 's'], [1, 0, 's']],       // swings front to back, so the tubes never cut into the frame's posts
    'chimes.rz': osc(.02, 1, .1) },
  'Hangs nearly still, then a gust swings the tubes out on beat four of every bar and they ring and settle.') });
own['pp-sand-fall'] = parts => ({ idle: loop(parts, 'Pours with the kick', 4, { 'fall.sx': kick(.12, 4), 'fall.sz': kick(.12, 4), 'cone.s': kick(.05, 1, .1), 'cone.sy': osc(.03, 1, .3) },
  'The stream of sand thickens on every beat; the cone at its foot breathes once a bar.') });

const knock = (parts, name, tip, note) => ({ idle: loop(parts, 'At rest', 4, {}, 'Still until something hits it.'), knock: { name, grp: 'Hit', len: 2, q: 'now',
  tr: only(parts, poses([[0, {}], [.08, { 'rider.rz': tip, 'rider.rx': -tip * .5, 'rider.py': .6 }, 'o'], [.25, { 'rider.rz': -tip * .55, 'rider.rx': tip * .25, 'rider.py': 0 }, 's'], [.45, { 'rider.rz': tip * .3, 'rider.rx': -tip * .1 }, 's'], [.7, { 'rider.rz': -tip * .1 }, 's'], [1, {}, 'e']])),
  ev: [[.04, 'hit', 'knock']], note } });
own['pp-water-jar'] = parts => knock(parts, 'Knocked: rocks on its base', .35, 'Rocks hard away from the hit, hops on its base and wobbles back to rest over two beats.');
own['pp-carpet-bale'] = parts => knock(parts, 'Knocked: slumps and settles', .22, 'Heavy and soft: it slumps away from the hit and sways back once.');
own['pp-camp-stool'] = parts => knock(parts, 'Knocked: skids and wobbles', .45, 'Light: it jumps and wobbles on its legs, three times smaller each time.');
})(typeof window !== 'undefined' ? window : globalThis);
