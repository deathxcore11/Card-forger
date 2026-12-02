// ---------- Motion: the Open Desert's sky arena bosses, their own moves (animation thread, 1 Dec 2026). DESIGN ONLY until the owner says yes.
// Map 1 first (the owner, 1 Dec 2:34 PM ET: only the Open Desert gets the full treatment now). Parts are the models thread's (voxel-look/gen/gen33.js,
// gen35.js), checked against the Bible's BOSS-09 row by row. The models' own baked motion (ring spins, pulses) stays underneath; everything here is added on top.
// Every attack keeps BOSS-03: a tell of two beats you can read on the body, the hit on the bar line, and an answer by riding. BOSS-04: the game drops the
// chunk parts; 'hurt' is the flinch the body makes when one goes. Hooks for sound: tell, impact, toll, roar, phase, ko (the sound thread keys to these beats).
// Frame: creatures face +z. A part hanging down swings forward with -rx; an arm on +x spreads with +rz; the whole body leans forward with +rider.rx.
(function (G) {
'use strict';
const M = G.DSMotion, { poses, merge, osc, TAU, PI } = M;
const own = M.BOSSOWN || (M.BOSSOWN = {});
const has = (parts, n) => parts.indexOf(n) >= 0;
const only = (parts, tr) => { const o = {}; for (const c in tr) { const n = c.split('.')[0]; if (n === 'rider' || n === 'fx' || has(parts, n)) o[c] = tr[c]; } return o; };       // never a channel for a part the model lacks
// an attack starts on a bar line: the tell builds for tl beats (the last 0.15 beat is the wind-up), the hit lands exactly on beat tl (beat 3 of the bar for tl 2), a hold, back to rest by the next bar.
const attack = (parts, name, tl, tell, hit, after, note, hook, arg) => ({ name, grp: 'Attack', len: tl + 2, q: 'bar',
  tr: only(parts, poses([[0, {}], [(tl - .15) / (tl + 2) * .55, tell[0] || tell, 's'], [(tl - .15) / (tl + 2), tell[1] || tell, 'i'], [tl / (tl + 2), hit, 'o'], [(tl + 1) / (tl + 2), after || hit, 's'], [1, {}, 'e']])),
  ev: [[0, 'tell', arg || name], [tl / (tl + 2), hook || 'impact', arg || name]], note });       // the impact lands exactly on a beat: beat 3 of the bar the attack starts on
const hurt = (parts, extra, note) => ({ name: 'Hurt (a chunk falls)', grp: 'Hit', len: 1, q: 'now',
  tr: only(parts, poses([[0, {}], [.15, Object.assign({ 'rider.rx': -.12, 'rider.rz': .08, 'rider.py': 1.5, 'fx.glow': 1 }, extra), 'o'], [.5, { 'rider.rx': .04, 'rider.rz': -.03 }, 's'], [1, {}, 'e']])),
  ev: [[.1, 'hit', 'chunk']], note: note || 'A chunk of armour falls: the body jolts and settles, the core shows a little more.' });

// ============================ 1. THE BELLWETHER ============================
// A walking bell tower on four legs. leg1 back right, leg2 back left, leg3 front right, leg4 front left (hips at y 30). The bell hangs from the belfry (pivot at its crown),
// the clapper from inside the bell, the chain down the front to the sand (grind it to silence the clapper: its seal). toll is the ground ring.
own['bs-bellwether'] = parts => {
  const C = {};
  C.idle = { name: 'Idle: the tower breathes, the bell keeps time', grp: 'Idle and move', len: 4, loop: true, q: 'bar',
    tr: only(parts, {
      'rider.py': osc(-1.2, 2, 0, 2), 'rider.rz': osc(.025, 1, 0), 'rider.rx': osc(.015, 1, .25),
      'bell.rx': osc(.14, 2, .1), 'bell.rz': osc(.04, 1, .3), 'clapper.rx': osc(-.22, 2, .22), 'clapper.rz': osc(-.06, 1, .45),       // the clapper lags the bell, so the swing reads heavy
      'chain.rz': osc(.035, 1, .5), 'chain.rx': osc(.03, 2, .35), 'bannerL.rz': osc(.08, 2, .1), 'bannerR.rz': osc(-.08, 2, .35), 'bannerL.rx': osc(.05, 4, 0), 'bannerR.rx': osc(.05, 4, .5),
      'belfry.ry': osc(.03, 1, .6),
      'leg1.rx': osc(.05, 1, 0), 'leg4.rx': osc(.05, 1, 0), 'leg2.rx': osc(-.05, 1, 0), 'leg3.rx': osc(-.05, 1, 0),       // the weight shifts from one diagonal pair to the other
      'toll.s': { k: [[0, 0]], o: [[.15, 4, 0, 2]] }, 'fx.glow': { k: [[0, .3]], o: [[.25, 4, 0, 2]] } }),
    note: 'Leans a hair from side to side over a bar. The bell swings on the beat and the clapper lags it, the banners stir, and the sand ring pulses on every beat.' };
  C.move = { name: 'Walk', grp: 'Idle and move', len: 2, loop: true, q: 'beat',
    tr: only(parts, {
      'leg1.rx': osc(.4, 1, 0), 'leg4.rx': osc(.4, 1, 0), 'leg2.rx': osc(.4, 1, .5), 'leg3.rx': osc(.4, 1, .5),
      'leg1.rz': osc(.06, 1, .25), 'leg2.rz': osc(-.06, 1, .75), 'leg3.rz': osc(.06, 1, .75), 'leg4.rz': osc(-.06, 1, .25),
      'rider.py': osc(-1.8, 2, 0, 2), 'rider.rz': osc(.04, 1, .25), 'bell.rx': osc(.25, 2, .15), 'clapper.rx': osc(-.35, 2, .3), 'chain.rx': osc(.08, 2, .4),
      'bannerL.rz': osc(.12, 2, .2), 'bannerR.rz': osc(-.12, 2, .45) }),
    note: 'A slow four-legged walk, the diagonal pairs together; every footfall dips the tower and swings the bell.' };
  C.toll = attack(parts, 'The Toll', 2,
    [{ 'rider.rx': -.08, 'bell.rx': .5, 'clapper.rx': .2, 'fx.glow': 1 }, { 'rider.rx': -.16, 'rider.py': 2, 'bell.rx': .7, 'clapper.rx': .5, 'belfry.rx': -.05, 'bannerL.rz': .3, 'bannerR.rz': -.3, 'fx.glow': 1.8 }],
    { 'rider.rx': .1, 'rider.py': -2.5, 'rider.sy': -.04, 'bell.rx': -.6, 'clapper.rx': -1.2, 'belfry.rx': .06, 'toll.s': 2.6, 'fx.glow': 3, 'bannerL.rz': -.2, 'bannerR.rz': .2 },
    { 'rider.rx': .02, 'bell.rx': .35, 'clapper.rx': .6, 'toll.s': 4, 'fx.glow': 1.2 },
    'Draws the bell back over two beats (the belfry creaks back, the clapper hangs), then swings it through on the bar: the clapper strikes, the tower drops its weight and the ring of sound rolls out from its foot along the sand. Jump it on the beat (15%).', 'toll', 'toll');
  C.quake = attack(parts, 'Quake March', 2,
    [{ 'rider.rx': -.1, 'leg3.rx': -.4, 'leg4.rx': -.4 }, { 'rider.rx': -.3, 'rider.py': 4, 'leg3.rx': -1, 'leg4.rx': -1, 'leg1.rx': .25, 'leg2.rx': .25, 'bell.rx': .5, 'clapper.rx': .4 }],
    { 'rider.rx': .14, 'rider.py': -3, 'leg3.rx': .2, 'leg4.rx': .2, 'leg1.rx': -.1, 'leg2.rx': -.1, 'bell.rx': -.55, 'clapper.rx': -.9, 'toll.s': 1.6, 'fx.glow': 2 },
    { 'rider.rx': .04, 'bell.rx': .25, 'clapper.rx': .4, 'toll.s': 2.4 },
    'Spare, not in BOSS-15. Rears up on its back legs for two beats, front feet lifted, then stamps on the bar: a short ring and the husks come up out of it. Jump the ring or ride it.');
  C.call = attack(parts, 'Husk Call', 2,
    [{ 'rider.py': 2, 'bell.rz': .25, 'clapper.rz': .35 }, { 'rider.py': 3, 'bell.rz': -.35, 'clapper.rz': -.6, 'bell.rx': .2, 'fx.glow': 1.6 }],
    { 'rider.py': 1, 'bell.rz': .4, 'clapper.rz': .9, 'bell.rx': -.3, 'clapper.rx': -.5, 'toll.s': 1.2, 'fx.glow': 2.4 },
    { 'bell.rz': -.2, 'clapper.rz': -.3, 'toll.s': 2 },
    'Rocks the bell side to side for two beats, then rings it crosswise on the bar: the call that raises a husk wave, six more each time. No ring to ride: the answer is to be on the chain.', 'impact', 'call');
  C.silenced = { name: 'Silenced (the chain is ground)', grp: 'Hit', len: 4, q: 'now',
    tr: only(parts, merge(poses([[0, {}], [.1, { 'rider.rx': -.18, 'rider.rz': .1, 'bell.rx': .5, 'clapper.rx': .9, 'chain.rx': -.3, 'fx.dim': .5 }, 'o'], [.5, { 'rider.rx': .06, 'rider.rz': -.04, 'bell.rx': -.12, 'clapper.rx': 0, 'fx.dim': .4 }, 's'], [1, { 'fx.dim': .2 }, 's']]),
      { 'bell.rz': { k: [[0, 0]], o: [[.06, 12, 0]], env: [[0, 0], [.1, 1], [.6, 0]] } })),
    ev: [[.08, 'phase', 'seal']], note: 'The clapper jams against the bell: a shudder from the crown down, then a dead swing with no sound. The waves stop.' };
  // ---- BOSS-15 sheet moves (1 Dec): sand wall, chain lash, double toll. Fight data: motion/fights-desert.json ----
  C.sandwall = attack(parts, 'Sand Wall', 1,
    [{ 'rider.py': 1, 'leg1.rz': .1, 'leg2.rz': -.1, 'leg3.rz': .1, 'leg4.rz': -.1, 'bell.rx': .15 }, { 'rider.py': 2.5, 'rider.sy': .03, 'leg1.rz': .2, 'leg2.rz': -.2, 'leg3.rz': .2, 'leg4.rz': -.2, 'bell.rx': .25, 'clapper.rx': .3, 'fx.glow': 1.2 }],
    { 'rider.py': -3, 'rider.sy': -.05, 'leg1.rz': -.15, 'leg2.rz': .15, 'leg3.rz': -.15, 'leg4.rz': .15, 'bell.rx': -.3, 'clapper.rx': -.5, 'toll.s': 1, 'fx.glow': 2 },
    { 'rider.py': -1, 'toll.s': .6 },
    'Braces all four legs outward for one beat while the ground round it trembles red, then drops its weight on the beat: a ring wall of sand rises round its feet. Ride it as a quarter pipe; a flat hit costs 8%.', 'impact', 'sandwall');
  C.lash = attack(parts, 'Chain Lash', 2,
    [{ 'rider.ry': .4, 'chain.rx': -.15, 'chain.rz': .25, 'belfry.ry': .1 }, { 'rider.ry': 1.1, 'rider.rx': -.08, 'chain.rx': -.3, 'chain.rz': .6, 'bell.rz': .25, 'clapper.rz': .4, 'belfry.ry': .2, 'fx.glow': 1.4 }],
    { 'rider.ry': .9, 'chain.rx': -.45, 'chain.rz': .2, 'bell.rz': -.2, 'clapper.rz': -.4, 'fx.glow': 2 },
    { 'rider.ry': -1.5, 'chain.rx': -.45, 'chain.rz': -.4, 'bell.rz': .3, 'clapper.rz': .5 },
    'Twists the whole tower round for two beats, the chain swinging out from its front, then whips it out low on the beat and turns back through a half circle over the next beat, the chain skimming the sand at waist height. Duck it in a crouch.', 'impact', 'lash');
  { const up = [{ 'rider.rx': -.08, 'bell.rx': .5, 'clapper.rx': .2, 'fx.glow': 1 }, { 'rider.rx': -.16, 'rider.py': 2, 'bell.rx': .7, 'clapper.rx': .5, 'belfry.rx': -.05, 'bannerL.rz': .3, 'bannerR.rz': -.3, 'fx.glow': 1.8 }],
      hit = { 'rider.rx': .1, 'rider.py': -2.5, 'rider.sy': -.04, 'bell.rx': -.6, 'clapper.rx': -1.2, 'belfry.rx': .06, 'toll.s': 2.6, 'fx.glow': 3, 'bannerL.rz': -.2, 'bannerR.rz': .2 };
    C.doubletoll = { name: 'Double Toll (below half)', grp: 'Attack', len: 8, q: 'bar',
      tr: only(parts, poses([[0, {}], [1 / 8, up[0], 's'], [1.85 / 8, up[1], 'i'], [2 / 8, hit, 'o'], [3 / 8, { 'rider.rx': .02, 'bell.rx': .35, 'clapper.rx': .6, 'toll.s': 4, 'fx.glow': 1.2 }, 's'],
        [4.6 / 8, Object.assign({}, up[1], { 'bell.rx': .8, 'fx.glow': 2.2 }), 'i'], [5.85 / 8, Object.assign({}, up[1], { 'bell.rx': .85, 'clapper.rx': .6, 'fx.glow': 2.4 }), 'i'], [6 / 8, Object.assign({}, hit, { 'bell.rx': -.7, 'toll.s': 3.2, 'fx.glow': 3.4 }), 'o'],
        [7 / 8, { 'rider.rx': .02, 'bell.rx': .4, 'clapper.rx': .7, 'toll.s': 4.4, 'fx.glow': 1.4 }, 's'], [1, {}, 'e']])),
      ev: [[0, 'tell', 'toll'], [2 / 8, 'toll', 'toll'], [4 / 8, 'tell', 'toll2'], [6 / 8, 'toll', 'toll2']],
      note: 'Below half. The toll twice, a bar apart: the second draw-back is quicker and higher, and its ring runs out faster. Jump each ring on its beat.' }; }
  C.hurt = hurt(parts, { 'bell.rx': .3, 'clapper.rx': .45, 'bannerL.rz': .25, 'bannerR.rz': -.25 }, 'A plate falls off the tower: it jolts, the bell clangs once off-beat and the banners kick.');
  C.defeat = { name: 'The fall', grp: 'Hit', len: 8, q: 'bar', keepEnd: true,
    tr: only(parts, poses([[0, {}], [.15, { 'bell.rx': .7, 'clapper.rx': .7, 'rider.rx': -.15, 'fx.glow': 2 }, 'o'], [.25, { 'bell.rx': -.65, 'clapper.rx': -1.2, 'toll.s': 3, 'fx.glow': 2.5 }, 'o'],
      [.5, { 'rider.rx': .1, 'leg3.rx': .6, 'leg4.rx': .6, 'rider.py': -6, 'bell.rx': .4 }, 'i'], [.75, { 'rider.rx': .5, 'rider.rz': .15, 'leg3.rx': 1, 'leg4.rx': 1, 'rider.py': -14, 'bell.rx': -.3, 'fx.dim': .4 }, 'i'],
      [1, { 'rider.rx': 1.2, 'rider.rz': .25, 'rider.py': -36, 'leg1.rx': .6, 'leg2.rx': .6, 'leg3.rx': 1.1, 'leg4.rx': 1.1, 'bell.rx': -.8, 'fx.dim': 1 }, 'i']])),
    ev: [[.25, 'toll', 'last'], [.5, 'impact'], [.75, 'ko']], note: 'One last toll, the loudest. Then the front legs fold, the tower kneels and topples forward into the sand, the bell still swinging.' };
  return C;
};

// ============================ 2. THE BLACK SUN COLOSSUS ============================
// A sundial giant. The dial on its chest carries ringA, ringB, the core, the corona and the gnomon (the clock hand you ride as a rail up to its face).
// head with its halo; armL / armR at the shoulders. Its shadow sweeps the arena.
own['bs-black-sun-colossus'] = parts => {
  const C = {}, gn = [[0, 0, 's']]; for (let i = 1; i <= 16; i++) { gn.push([i / 16 - .012, -(i - 1) * TAU / 16, 's']); gn.push([i / 16, -i * TAU / 16, 'b']); }
  C.idle = { name: 'Idle: the gnomon keeps the beat', grp: 'Idle and move', len: 16, loop: true, q: 'bar',
    tr: only(parts, {
      'gnomon.rz': gn,       // one sixteenth of a turn on every beat, with a small overshoot, so four bars make one turn and the loop closes
      'rider.py': osc(-1, 8, 0, 2), 'rider.rx': osc(.012, 4, .2), 'body.ry': osc(.05, 2, 0), 'head.ry': osc(.22, 2, .15), 'head.rx': osc(.05, 4, .3),
      'armL.rz': { k: [[0, .12]], o: [[.05, 4, 0]] }, 'armR.rz': { k: [[0, -.12]], o: [[.05, 4, .5]] }, 'armL.rx': osc(.06, 2, .1), 'armR.rx': osc(.06, 2, .6),
      'core.s': { k: [[0, 0]], o: [[.08, 16, 0, 2]] }, 'corona.s': { k: [[0, 0]], o: [[.05, 16, .1, 2]] }, 'fx.glow': { k: [[0, .4]], o: [[.2, 16, 0, 2]] } }),
    note: 'The gnomon ticks round one notch on every beat, a full turn every four bars. The giant breathes on each bar, its head slowly scanning the arena, the core pulsing with the kick.' };
  C.move = { name: 'Walk', grp: 'Idle and move', len: 2, loop: true, q: 'beat',
    tr: only(parts, { 'rider.py': osc(-2.2, 2, 0, 2), 'rider.rz': osc(.05, 1, .25), 'body.ry': osc(.08, 1, .25), 'armL.rx': osc(.3, 1, .5), 'armR.rx': osc(.3, 1, 0), 'head.rx': osc(.04, 2, .1), 'gnomon.rz': osc(.06, 2, .2), 'fx.glow': .3 }),
    note: 'Heavy steps, one a beat, the arms swinging against them and the whole dial shuddering on each footfall.' };
  C.sweep = attack(parts, 'Shadow Sweep', 2,
    [{ 'rider.ry': .35, 'body.ry': .2, 'armL.rz': 1.2, 'armR.rz': -.3, 'gnomon.rz': .9, 'head.ry': .4 }, { 'rider.ry': .7, 'body.ry': .35, 'armL.rz': 1.9, 'armR.rz': -.5, 'armL.rx': -.3, 'gnomon.rz': 1.6, 'head.ry': .6, 'fx.dim': .4 }],
    { 'rider.ry': -.9, 'body.ry': -.4, 'armL.rz': .4, 'armR.rz': -1.6, 'armR.rx': -.5, 'gnomon.rz': -1.4, 'head.ry': -.5, 'fx.dim': .6 },
    { 'rider.ry': -1.1, 'body.ry': -.45, 'armR.rz': -1.2, 'gnomon.rz': -1.6, 'fx.dim': .3 },
    'Winds its whole body round for two beats, the gnomon swinging with it like the hour turning, then turns back through on the bar: its shadow sweeps the arena. Stay in the light (ride over it or outrun it).', 'impact', 'shadow');
  C.noon = attack(parts, 'Black Noon (spare, not in BOSS-15)', 2,
    [{ 'armL.rz': 1.6, 'armR.rz': -1.6, 'head.rx': -.3, 'core.s': .2, 'fx.glow': 1 }, { 'rider.py': 4, 'rider.rx': -.15, 'armL.rz': 2.8, 'armR.rz': -2.8, 'head.rx': -.55, 'core.s': .5, 'corona.s': .35, 'gnomon.rz': 0, 'fx.glow': 2.4 }],
    { 'rider.py': -3, 'rider.rx': .2, 'armL.rz': .3, 'armR.rz': -.3, 'armL.rx': -1.6, 'armR.rx': -1.6, 'head.rx': .3, 'core.s': -.15, 'corona.s': .6, 'fx.glow': 3.2 },
    { 'rider.rx': .1, 'armL.rx': -1.2, 'armR.rx': -1.2, 'core.s': .1, 'corona.s': .3, 'fx.glow': 1.6 },
    'Raises both arms over the dial for two beats while the core swells and the gnomon stands straight up (noon), then brings them down on the bar: a beam of black light along the gnomon\'s line on the ground. Grind along its edge.', 'attack', 'beam');
  C.fist = attack(parts, 'Hour Hand', 2,
    [{ 'armR.rx': -1.4, 'armR.rz': -.4, 'body.ry': -.2, 'head.ry': -.3 }, { 'rider.py': 2, 'armR.rx': -2.7, 'armR.rz': -.2, 'body.ry': -.3, 'head.ry': -.35, 'rider.rx': -.1 }],
    { 'rider.py': -2, 'rider.rx': .25, 'armR.rx': -.5, 'armR.rz': -.1, 'body.ry': .15, 'gnomon.rz': -.5, 'fx.glow': 1.5 },
    { 'rider.rx': .12, 'armR.rx': -.6 },
    'Lifts one arm high for two beats, then brings it down like a hand of the clock on the bar: a ring of sand to ride where it lands.');
  // ---- BOSS-15 sheet moves (1 Dec): obelisk rise, scarab pour, eclipse. Dial slam is the Hour Hand (fist). ----
  C.rise = attack(parts, 'Obelisk Rise', 1,
    [{ 'armL.rz': .6, 'armR.rz': -.6, 'armL.rx': -.4, 'armR.rx': -.4, 'head.rx': .2, 'halo.s': .1 }, { 'rider.py': -1.5, 'armL.rz': .9, 'armR.rz': -.9, 'armL.rx': -.9, 'armR.rx': -.9, 'head.rx': .35, 'halo.s': .2, 'fx.dim': .3 }],
    { 'rider.py': 2, 'armL.rz': 1.8, 'armR.rz': -1.8, 'armL.rx': -1.6, 'armR.rx': -1.6, 'head.rx': -.25, 'halo.s': .1, 'fx.dim': .4 },
    { 'armL.rz': 1.5, 'armR.rz': -1.5, 'armL.rx': -1.3, 'armR.rx': -1.3, 'fx.dim': .2 },
    'Crouches with both palms down for one beat while a red line runs across the sand, then flings both arms wide and up on the beat: obelisk shadows stand up along that line as walls. Wallride them; a flat hit costs 8%.', 'impact', 'obelisks');
  C.pour = attack(parts, 'Scarab Pour', 2,
    [{ 'ringA.rz': .6, 'ringB.rz': -.6, 'core.s': .15, 'rider.rx': .05 }, { 'ringA.rz': 1.4, 'ringB.rz': -1.4, 'core.s': .35, 'corona.s': .2, 'rider.rx': .15, 'head.rx': .2, 'armL.rz': .5, 'armR.rz': -.5, 'fx.glow': 1.6 }],
    { 'ringA.rz': 2.2, 'ringB.rz': -2.2, 'core.s': -.2, 'corona.s': .5, 'rider.rx': .3, 'rider.py': -1, 'head.rx': .3, 'armL.rz': .9, 'armR.rz': -.9, 'fx.glow': 2.2 },
    { 'ringA.rz': 2.6, 'ringB.rz': -2.6, 'core.s': 0, 'corona.s': .2, 'rider.rx': .2 },
    'The dial rings wind open against each other for two beats and the black sun swells, then it bows its chest to the arena on the beat and the dial empties: a scarab swarm streams out. Once an hour mark (every four bars, when the gnomon passes the top).', 'attack', 'scarabs');
  C.eclipse = attack(parts, 'Eclipse (below half)', 2,
    [{ 'halo.s': .2, 'corona.s': .3, 'core.s': .2, 'head.rx': -.3, 'armL.rz': 1, 'armR.rz': -1 }, { 'rider.py': 3, 'halo.s': .5, 'corona.s': .6, 'core.s': .4, 'head.rx': -.6, 'armL.rz': 2.2, 'armR.rz': -2.2, 'armL.rx': -.4, 'armR.rx': -.4, 'fx.glow': 2 }],
    { 'halo.s': .9, 'corona.s': -.6, 'core.s': -.5, 'head.rx': -.2, 'armL.rz': 2.6, 'armR.rz': -2.6, 'armL.rx': -1.2, 'armR.rx': -1.2, 'fx.dim': 1 },
    { 'halo.s': .7, 'corona.s': -.4, 'core.s': -.4, 'armL.rz': 2.2, 'armR.rz': -2.2, 'armL.rx': -1, 'armR.rx': -1, 'fx.dim': .8 },
    'Below half. Reaches both arms over its head for two beats as the halo swells and the corona flares, then closes its hands over the black sun on the beat: the halo eats the light and the arena goes dark but for one moving pool (the game holds the dark for 6 s; the body goes back to its idle under it).', 'phase', 'eclipse');
  C.hurt = hurt(parts, { 'gnomon.rz': .4, 'core.s': .25, 'head.rx': .25 }, 'A plate breaks off: the giant rocks, the gnomon skips a notch and the core flares.');
  C.defeat = { name: 'The fall: the sun goes out', grp: 'Hit', len: 8, q: 'bar', keepEnd: true,
    tr: only(parts, poses([[0, {}], [.125, { 'rider.rx': -.2, 'armL.rz': 2.4, 'armR.rz': -2.4, 'head.rx': -.6, 'core.s': .6, 'fx.glow': 3 }, 'o'], [.375, { 'rider.py': -8, 'rider.rx': .15, 'armL.rz': .6, 'armR.rz': -.6, 'gnomon.rz': -PI, 'core.s': -.3, 'fx.dim': .4 }, 'i'],
      [.75, { 'rider.py': -16, 'rider.rx': .35, 'rider.rz': .1, 'armL.rx': -.8, 'armR.rx': -.8, 'head.rx': .5, 'gnomon.rz': -PI * 1.2, 'core.s': -.6, 'fx.dim': .8 }, 's'],
      [1, { 'rider.py': -40, 'rider.rx': .9, 'rider.rz': .2, 'armL.rx': -1.2, 'armR.rx': -1.2, 'head.rx': .7, 'gnomon.rz': -PI * 1.25, 'core.s': -.9, 'fx.dim': 1 }, 'i']])),
    ev: [[.125, 'roar'], [.375, 'impact'], [.75, 'ko']], note: 'Throws its arms up as the core flares, then the gnomon falls half a turn, it drops to its knees and sinks forward as the black sun dims to nothing.' };
  return C;
};

// ============================ 3. THE GRAVEDIGGER OF THE BONE MOON ============================
// legs, cloak, body (in the cloak), slabs (gravestones on its back), head with jaw, the moon behind it with its chimes, the shovel (left hand, +x), the lantern (right, -x) and its wisp.
own['bs-gravedigger'] = parts => {
  const C = {};
  C.idle = { name: 'Idle: leaning on the shovel', grp: 'Idle and move', len: 4, loop: true, q: 'bar',
    tr: only(parts, {
      'rider.py': osc(-.8, 4, 0, 2), 'body.rx': { k: [[0, .12]], o: [[.03, 4, .1, 2]] }, 'head.rx': { k: [[0, .1]], o: [[.05, 2, .2]] }, 'head.rz': osc(.08, 1, .3), 'head.ry': osc(.15, 1, 0),
      'jaw.rx': { k: [[0, 0]], o: [[.18, 2, .25, 1]] },       // a dry chatter on beats two and four
      'lantern.rz': osc(.22, 2, 0), 'lantern.rx': osc(.06, 2, .25), 'wisp.rz': osc(-.3, 2, .15), 'wisp.py': osc(1.2, 4, 0),
      'shovel.rx': { k: [[0, .08]], o: [[.04, 4, 0, 2]] }, 'shovel.rz': osc(.03, 1, .5),
      'moon.ry': osc(.06, 1, 0), 'chimes.rz': osc(.12, 4, .1), 'chimes.rx': osc(.08, 4, .35), 'cloak.rx': osc(.03, 2, .5), 'cloak.ry': osc(.03, 1, .2), 'slabs.rx': osc(.02, 4, .2) }),
    note: 'Stooped over its shovel, head cocked, jaw chattering on two and four. The lantern swings like a pendulum and the wisp trails it, the chimes on the moon tinkle on the beat.' };
  C.move = { name: 'Shamble', grp: 'Idle and move', len: 2, loop: true, q: 'beat',
    tr: only(parts, { 'rider.py': osc(-1.5, 2, 0, 2), 'rider.rz': osc(.06, 1, 0), 'body.rx': .18, 'body.rz': osc(.05, 1, .25), 'head.rz': osc(-.1, 1, .3), 'lantern.rz': osc(.35, 1, .2), 'wisp.rz': osc(-.4, 1, .35),
      'shovel.rx': osc(.15, 1, .5), 'cloak.rx': osc(.06, 2, .3), 'chimes.rz': osc(.2, 2, .1), 'jaw.rx': { k: [[0, 0]], o: [[.12, 2, 0, 1]] } }),
    note: 'A lopsided shamble, the lantern swinging wide on every step.' };
  C.dig = attack(parts, 'Fill a Grave', 2,
    [{ 'body.rx': -.1, 'shovel.rx': -1.2, 'shovel.rz': .2, 'head.rx': -.1, 'lantern.rz': -.3 }, { 'rider.py': 3, 'body.rx': -.28, 'shovel.rx': -2.4, 'shovel.rz': .3, 'head.rx': -.3, 'jaw.rx': .35, 'lantern.rz': -.5, 'fx.glow': 1 }],
    { 'rider.py': -2, 'body.rx': .45, 'shovel.rx': .9, 'shovel.rz': -.1, 'head.rx': .35, 'jaw.rx': 0, 'lantern.rz': .6, 'chimes.rz': .4, 'fx.glow': 1.8 },
    { 'body.rx': .25, 'shovel.rx': -.6, 'head.rx': .1, 'lantern.rz': -.2 },
    'Hauls the shovel up over its shoulder for two beats, then drives it into the sand on the bar and flings the earth into an open grave: the grave fills and husks climb out of it.', 'impact', 'fill');
  C.lantern = attack(parts, 'The Lantern Call (spare, not in BOSS-15)', 2,
    [{ 'lantern.rz': -.8, 'lantern.rx': -.6, 'head.ry': -.4, 'wisp.py': 3 }, { 'rider.py': 2, 'lantern.rz': -2.2, 'lantern.rx': -.9, 'head.ry': -.5, 'head.rx': -.4, 'jaw.rx': .6, 'wisp.py': 8, 'wisp.s': .5, 'fx.glow': 2 }],
    { 'lantern.rz': -.4, 'lantern.rx': .5, 'head.rx': .2, 'jaw.rx': .1, 'wisp.py': -4, 'wisp.s': .8, 'chimes.rz': -.5, 'fx.glow': 2.6 },
    { 'lantern.rz': .3, 'wisp.s': .2, 'fx.glow': 1 },
    'Raises the lantern high for two beats, jaw open, the wisp rising out of it, then swings it down on the bar: every filled grave coughs up husks. Hit the open graves before they fill.', 'attack', 'call');
  C.moonrise = attack(parts, 'Bone Moon', 2,
    [{ 'moon.rx': -.2, 'moon.py': 4, 'chimes.rz': .6, 'body.rx': -.1 }, { 'moon.rx': -.35, 'moon.py': 10, 'moon.s': .15, 'chimes.rz': -.8, 'body.rx': -.25, 'head.rx': -.5, 'fx.glow': 1.6 }],
    { 'moon.rx': .3, 'moon.py': -2, 'moon.s': .05, 'chimes.rz': .9, 'body.rx': .3, 'head.rx': .3, 'fx.glow': 2.4 },
    { 'moon.rx': .1, 'chimes.rz': -.4 },
    'Lifts the moon off its back for two beats, the chimes ringing out of time, then tips it forward on the bar: its light lands as a beam along the sand. Grind along it; the body of the beam costs 15%.', 'impact', 'moon');
  C.buried = { name: 'Buried (slam drop on the shovel)', grp: 'Hit', len: 4, q: 'now',
    tr: only(parts, poses([[0, {}], [.08, { 'shovel.rx': 1.2, 'body.rx': .5, 'rider.py': -3, 'head.rx': .5, 'jaw.rx': .7, 'fx.dim': .4 }, 'o'], [.3, { 'shovel.rx': 1.1, 'body.rx': .55, 'body.rz': .15, 'head.rz': .3, 'jaw.rx': .3 }, 's'],
      [.5, { 'shovel.rx': 1.15, 'body.rx': .5, 'body.rz': .05, 'head.rz': .1, 'lantern.rz': -1.1, 'lantern.rx': 1, 'lantern.py': -14, 'wisp.s': -.3 }, 'i'],
      [.7, { 'shovel.rx': 1.15, 'body.rx': .4, 'body.rz': -.1, 'head.rz': -.2, 'lantern.rz': -1.2, 'lantern.rx': 1.4, 'lantern.py': -30, 'wisp.s': -.6 }, 'i'], [1, {}, 'e']])),
    ev: [[.06, 'hit', 'shovel'], [.5, 'phase', 'lantern']], note: 'The slam drop pins the shovel arm: it lurches over it and wrenches at it, jaw hanging, and on beat 2 the lantern tears off its hand and falls to the sand (the game hides the lantern part from then and puts the breakable lantern on the ground; it shows the part again when the seal comes back at half).' };
  // ---- BOSS-15 sheet moves (1 Dec): shovel arc, open grave, mass grave. Fill is 'dig'; the lantern falls in 'buried'. ----
  C.arc = attack(parts, 'Shovel Arc', 2,
    [{ 'rider.ry': .4, 'body.ry': .3, 'shovel.rz': .6, 'shovel.rx': -.3, 'head.ry': -.3, 'lantern.rz': -.3 }, { 'rider.ry': .9, 'rider.py': -1.5, 'body.ry': .5, 'body.rx': .2, 'shovel.rz': 1.2, 'shovel.rx': -.5, 'head.ry': -.5, 'jaw.rx': .3, 'lantern.rz': -.6, 'fx.glow': 1 }],
    { 'rider.ry': .6, 'rider.py': -2, 'body.ry': .2, 'body.rx': .3, 'shovel.rz': 1.35, 'shovel.rx': .1, 'head.ry': 0, 'jaw.rx': .1, 'lantern.rz': .4, 'fx.glow': 1.6 },
    { 'rider.ry': -1.6, 'body.ry': -.4, 'body.rx': .25, 'shovel.rz': 1.3, 'shovel.rx': .3, 'head.ry': .4, 'lantern.rz': .8, 'chimes.rz': .5 },
    'Draws the shovel back low and level for two beats, coiled the other way, then swings it flat round on the beat, a hand above the sand, through a half circle over the next beat. Duck it in a crouch.', 'impact', 'arc');
  C.opengrave = attack(parts, 'Open Grave', 1,
    [{ 'shovel.rx': -.6, 'head.rx': .2, 'head.ry': .2 }, { 'shovel.rx': -.9, 'shovel.rz': -.2, 'head.rx': .35, 'jaw.rx': .4, 'body.rx': .15, 'fx.glow': 1 }],
    { 'rider.py': -1, 'shovel.rx': .5, 'shovel.rz': 0, 'body.rx': .3, 'head.rx': .3, 'jaw.rx': 0, 'fx.glow': 1.4 },
    { 'shovel.rx': .3, 'body.rx': .2 },
    'Points the shovel blade at you for one beat while a red grave outline opens under you, then stabs it into the sand on the beat: the grave drops open as a bowl. Ride it; falling in flat costs 8%.', 'impact', 'grave');
  C.massgrave = attack(parts, 'Mass Grave (below half)', 2,
    [{ 'shovel.rx': -1.6, 'body.rx': -.2, 'head.rx': -.4, 'jaw.rx': .5, 'moon.py': 4, 'chimes.rz': .6, 'lantern.rz': -1 }, { 'rider.py': 5, 'shovel.rx': -2.8, 'body.rx': -.35, 'head.rx': -.6, 'jaw.rx': .9, 'moon.py': 8, 'moon.s': .15, 'chimes.rz': -.9, 'lantern.rz': -1.8, 'wisp.s': .5, 'fx.glow': 2 }],
    { 'rider.py': -4, 'rider.sy': -.05, 'shovel.rx': 1.1, 'body.rx': .55, 'head.rx': .4, 'jaw.rx': .2, 'moon.py': -2, 'moon.rx': .3, 'chimes.rz': .9, 'lantern.rz': .9, 'wisp.s': .2, 'fx.glow': 2.6 },
    { 'rider.py': -2, 'shovel.rx': 1, 'body.rx': .4, 'moon.rx': .15 },
    'Below half. Rises tall with the shovel over its head for two beats, jaw wide, the moon lifting off its back, then drives it into the sand with its whole weight on the beat: the floor opens in a ring of graves at once. Land in them on your wheels, not flat.', 'impact', 'massgrave');
  C.hurt = hurt(parts, { 'jaw.rx': .5, 'lantern.rz': .6, 'chimes.rz': .5, 'head.rx': -.3 }, 'A slab falls off its back: it jerks upright, the jaw drops and the lantern swings wild.');
  C.defeat = { name: 'The fall: into its own grave', grp: 'Hit', len: 8, q: 'bar', keepEnd: true,
    tr: only(parts, poses([[0, {}], [.125, { 'head.rx': -.6, 'jaw.rx': .9, 'lantern.rz': -1.6, 'shovel.rx': -1.5, 'fx.glow': 2 }, 'o'], [.375, { 'shovel.rx': .9, 'body.rx': .4, 'rider.py': -3 }, 'i'],
      [.625, { 'rider.py': -14, 'body.rx': .2, 'head.rx': .4, 'jaw.rx': .5, 'lantern.rz': .9, 'moon.rx': .4, 'fx.dim': .4 }, 's'],
      [1, { 'rider.py': -46, 'rider.rz': .1, 'body.rx': .3, 'head.rx': .6, 'jaw.rx': .8, 'lantern.rz': 1.4, 'moon.rx': .9, 'moon.py': -10, 'fx.dim': 1 }, 'i']])),
    ev: [[.125, 'roar'], [.375, 'impact'], [.625, 'ko']], note: 'A last cry with the lantern thrown high, then it drives the shovel down one more time and sinks straight down into the grave it dug, the moon tipping in after it.' };
  return C;
};

// ============================ 4. THE STONE ARBITER ============================
// Seated on its throne: it never walks. legs, body, head with its feather, armL holds the balance (scale, with panL / panR hanging from it), armR rests the gavel on
// the armrest, cards circle the seat. The four masks (mask1 left shoulder, mask2 right shoulder, mask3 chest, mask4 face) break in that order; the blank face shows last.
own['bs-stone-arbiter'] = parts => {
  const C = {};
  C.idle = { name: 'Idle: weighing you', grp: 'Idle and move', len: 4, loop: true, q: 'bar',
    tr: only(parts, {
      'body.rx': { k: [[0, .04]], o: [[.02, 4, 0, 2]] }, 'head.ry': osc(.18, 1, .1), 'head.rx': { k: [[0, .12]], o: [[.04, 2, .3]] }, 'feather.rz': osc(.06, 2, .2),
      'armR.rx': { k: [[0, 0]], o: [[-.12, 1, .75, 1]] }, 'gavel.rx': { k: [[0, 0]], o: [[-.1, 1, .78, 1]] },       // the gavel lifts and taps the armrest once a bar, on four
      'armL.rx': osc(.03, 2, 0), 'scale.rz': osc(.05, 1, .2), 'panL.rz': osc(-.05, 1, .2), 'panR.rz': osc(-.05, 1, .2),
      'mask1.rz': osc(.03, 2, 0), 'mask2.rz': osc(-.03, 2, .25), 'mask3.s': { k: [[0, 0]], o: [[.04, 4, 0, 2]] }, 'cards.py': osc(1, 2, 0), 'fx.glow': { k: [[0, .3]], o: [[.2, 4, 0, 2]] } }),
    note: 'Still as a statue but never quite at rest: the blank head turns slowly over the arena, the balance sways, the cards float on their ring and the gavel taps the armrest once a bar, on four.' };
  C.move = Object.assign({}, C.idle, { name: 'Turn on the throne (it does not walk)', tr: only(parts, { 'rider.ry': osc(.12, 1, 0), 'head.ry': osc(.3, 1, .1), 'cards.py': osc(1.5, 2, 0) }), note: 'It turns the whole throne a little toward you instead of walking.' });
  C.sentence = attack(parts, 'The Sentence', 2,
    [{ 'armR.rx': -.6, 'gavel.rx': -.3, 'head.rx': .2, 'body.rx': -.05 }, { 'armR.rx': -1.2, 'gavel.rx': -.7, 'head.rx': .35, 'body.rx': -.12, 'rider.py': 1, 'mask3.s': .15, 'fx.glow': 1.6 }],
    { 'armR.rx': .1, 'gavel.rx': 1.25, 'head.rx': .1, 'body.rx': .12, 'rider.py': -1.5, 'fx.glow': 2.6 },
    { 'armR.rx': .05, 'gavel.rx': 1.1, 'body.rx': .05 },
    'The gavel rises over two beats while the blank face bows to look at you, then comes down on the armrest on the beat: a shock ring runs out along the ground. Ride it like a quarter pipe.', 'impact', 'gavel');
  C.weigh = attack(parts, 'Judgement (the Weighing)', 2,
    [{ 'armL.rx': -.5, 'scale.rz': -.2, 'panL.rz': .2, 'panR.rz': .2, 'head.ry': .35 }, { 'armL.rx': -1, 'armL.rz': .2, 'scale.rz': -.35, 'panL.rz': .35, 'panR.rz': .35, 'head.ry': .45, 'head.rx': -.1, 'fx.glow': 1.8 }],
    { 'armL.rx': -.7, 'scale.rz': .45, 'panL.rz': -.45, 'panR.rz': -.45, 'head.ry': 0, 'head.rx': .15, 'fx.glow': 2.8 },
    { 'scale.rz': .3, 'panL.rz': -.3, 'panR.rz': -.3 },
    'Lifts the balance high and lets it settle for two beats, then the losing pan drops on the beat: the pans glow the element it now resists, for 20 s. Change your line, not your build.', 'attack', 'weigh');
  C.cards = attack(parts, 'The Five Cards (spare, not in BOSS-15)', 2,
    [{ 'cards.py': 4, 'cards.s': .05, 'body.rx': -.05, 'armL.rz': .2 }, { 'cards.py': 10, 'cards.s': .12, 'cards.ry': .8, 'body.rx': -.15, 'head.rx': -.2, 'armL.rz': .35, 'armR.rz': -.35, 'fx.glow': 2 }],
    { 'cards.py': 0, 'cards.s': .9, 'cards.ry': 1.6, 'body.rx': .1, 'head.rx': .1, 'fx.glow': 2.6 },
    { 'cards.s': .4, 'cards.ry': 2 },
    'The ring of cards rises and spins up for two beats, then flies outward on the beat as a widening ring at sand level: jump it.', 'impact', 'cards');
  for (let n = 1; n <= 4; n++) C['crack' + n] = { name: 'Mask ' + n + ' breaks', grp: 'Hit', len: 2, q: 'now', keepEnd: true,
    tr: only(parts, merge(poses([[0, {}], [.3, { ['mask' + n + '.s']: .12, 'rider.rx': -.08, 'head.rx': n === 4 ? -.3 : 0, 'fx.glow': 2 }, 'o'], [.55, { ['mask' + n + '.pz']: 3, ['mask' + n + '.s']: .2 }, 'i'], [1, { ['mask' + n + '.pz']: 14, ['mask' + n + '.py']: -30, ['mask' + n + '.rx']: 1.4, ['mask' + n + '.s']: -.3 }, 'i']]),
      { ['mask' + n + '.rz']: { k: [[0, 0]], o: [[.08, 12, 0]], env: [[0, 0], [.05, 1], [.5, 1], [.55, 0]] } })),
    ev: [[.05, 'hit', 'mask'], [.55, 'phase', 'mask' + n]], note: n < 4 ? 'The mask shakes on its stone for half a beat, then cracks free and falls: a new line opens in the arena.' : 'The last mask, the face itself, shudders off: the blank face is all that is left.' };
  // ---- BOSS-15 sheet moves (1 Dec): face pillars, mask call, the verdict beam. Judgement is 'weigh', the gavel is 'sentence'. ----
  C.pillars = attack(parts, 'Face Pillars', 1,
    [{ 'armR.rx': -.5, 'armR.rz': -.3, 'head.rx': -.1, 'body.rx': -.05 }, { 'rider.py': 1, 'armR.rx': -1.4, 'armR.rz': -.5, 'gavel.rx': -.4, 'head.rx': -.25, 'body.rx': -.1, 'fx.glow': 1.4 }],
    { 'rider.py': 1.5, 'armR.rx': -2, 'armR.rz': -.2, 'gavel.rx': -.6, 'head.rx': -.35, 'body.rx': -.15, 'fx.glow': 2 },
    { 'armR.rx': -1.6, 'gavel.rx': -.4, 'head.rx': -.2 },
    'Raises the gavel hand for one beat as four red squares mark the sand, then lifts it high on the beat: the four carved faces rise there as pillars. Ride between them or wallride them; a flat hit costs 8%.', 'impact', 'pillars');
  C.maskcall = attack(parts, 'Mask Call', 2,
    [{ 'mask1.s': .08, 'mask2.s': .08, 'mask3.s': .08, 'mask4.s': .08, 'head.ry': .3, 'feather.rz': .2 }, { 'mask1.s': .18, 'mask2.s': .18, 'mask3.s': .18, 'mask4.s': .18, 'mask1.rz': .2, 'mask2.rz': -.2, 'head.ry': -.3, 'head.rx': -.2, 'body.rx': -.08, 'feather.rz': -.3, 'fx.glow': 1.8 }],
    { 'rider.py': -1, 'mask1.s': -.05, 'mask2.s': -.05, 'mask3.s': -.05, 'mask4.s': -.05, 'mask1.rz': 0, 'mask2.rz': 0, 'head.ry': 0, 'head.rx': .15, 'body.rx': .08, 'fx.glow': 2.4 },
    { 'head.rx': .05 },
    'Every mask still standing swells on its stone while the head turns from one to the next for two beats, then they all shut like mouths on the beat: each standing mask calls back one earlier boss\'s minions.', 'attack', 'maskcall');
  C.verdict = attack(parts, 'The Verdict (below half)', 2,
    [{ 'faceL.ry': .3, 'faceR.ry': -.3, 'verdict.s': .1, 'head.rx': -.15, 'body.rx': -.05, 'rider.ry': .3 }, { 'faceL.ry': .9, 'faceR.ry': -.9, 'verdict.s': .35, 'head.rx': -.3, 'body.rx': -.12, 'rider.ry': .8, 'fx.glow': 2 }],
    { 'faceL.ry': 1.2, 'faceR.ry': -1.2, 'verdict.s': .6, 'head.rx': -.2, 'rider.ry': .7, 'fx.glow': 3 },
    { 'faceL.ry': 1.2, 'faceR.ry': -1.2, 'verdict.s': .5, 'head.rx': -.15, 'rider.ry': -.8, 'fx.glow': 2.4 },
    'Below half. The blank face splits down the middle and swings open like two doors for two beats while the throne turns to one side, then the fifth face burns open on the beat and the throne turns back across over the next beat, sweeping its beam over the arena. Grind it or jump it.', 'attack', 'verdict');
  C.hurt = hurt(parts, { 'head.rx': -.2, 'scale.rz': .25, 'panL.rz': -.25, 'panR.rz': -.25, 'gavel.rx': -.2 }, 'A plate falls: it jolts in the seat, the balance tips and rights itself.');
  C.defeat = { name: 'The fall: the verdict is yours', grp: 'Hit', len: 8, q: 'bar', keepEnd: true,
    tr: only(parts, poses([[0, {}], [.125, { 'head.rx': -.5, 'armR.rx': -1.4, 'gavel.rx': -.5, 'scale.rz': -.4, 'fx.glow': 2.4 }, 'o'], [.375, { 'head.rx': .5, 'armR.rx': .5, 'gavel.rx': 1.2, 'scale.rz': .9, 'panL.rz': -.9, 'panR.rz': -.9, 'body.rx': .25 }, 'i'],
      [.75, { 'head.rx': .8, 'body.rx': .45, 'armL.rx': .6, 'armR.rx': .6, 'scale.rz': 1.3, 'cards.py': -20, 'rider.py': -6, 'fx.dim': .5 }, 's'], [1, { 'head.rx': .9, 'body.rx': .5, 'rider.py': -30, 'cards.py': -40, 'cards.s': -.5, 'fx.dim': 1 }, 'i']])),
    ev: [[.125, 'roar'], [.375, 'impact'], [.75, 'ko']], note: 'It lifts the gavel one last time and lets it fall from its hand; the balance tips all the way, the head bows to you, and the throne sinks with the cards into the sand.' };
  return C;
};

// ============================ 5. THE ELDEST GLASS (secret mega boss, BOSS-10) ============================
// A living sandglass. frame, lower bulb (the desert, with the sleeping face and its eye), upper bulb (the night), stream (the sand between), masks (the five circling),
// ringA / ringB (tilted rings on planes that disagree), arms (twelve gnomon arms). Its maker's own spins and the eye's opening run underneath.
own['bs-x-desert'] = parts => {
  const C = {};
  C.idle = { name: 'Idle: the sand runs', grp: 'Idle and move', len: 8, loop: true, q: 'bar',
    tr: only(parts, {
      'rider.py': osc(2, 2, 0), 'rider.rz': osc(.02, 1, .2), 'frame.rx': osc(.015, 1, .4),
      'stream.sy': { k: [[0, 0]], o: [[.06, 8, 0, 2]] }, 'stream.sx': { k: [[0, 0]], o: [[-.08, 8, .1, 2]] },       // the sand pulses on every beat
      'ringA.rx': { k: [[0, .35]], o: [[.06, 1, 0]] }, 'ringB.rz': { k: [[0, -.3]], o: [[.06, 1, .3]] }, 'masks.py': osc(2.5, 2, .1), 'masks.s': { k: [[0, 0]], o: [[.03, 8, 0, 2]] },
      'arms.s': { k: [[0, 0]], o: [[.03, 4, .2, 2]] }, 'face.s': { k: [[0, 0]], o: [[.02, 2, 0]] }, 'fx.glow': { k: [[0, .5]], o: [[.3, 8, 0, 2]] } }),
    note: 'Breathes over two bars. The sand stream pulses on every beat, the rings turn on planes that never agree, the masks rise and fall around it and the sleeping face stirs.' };
  C.move = Object.assign({}, C.idle, { name: 'Drift', len: 4, tr: only(parts, { 'rider.py': osc(3, 1, 0), 'rider.rx': osc(.06, 1, .25), 'rider.rz': osc(.05, 1, 0), 'stream.rz': osc(.08, 1, .3), 'masks.ry': osc(.3, 1, 0) }), note: 'It does not walk: it tilts and drifts, the stream bending behind it.' });
  C.turn = attack(parts, 'The Turning', 2,
    [{ 'rider.rz': .25, 'rider.py': 14, 'stream.sy': -.4, 'fx.glow': 1 }, { 'rider.rz': .7, 'rider.py': 40, 'stream.sy': -.9, 'masks.s': .2, 'fx.glow': 2 }],
    { 'rider.rz': PI, 'rider.py': 100, 'stream.sy': .3, 'masks.s': .35, 'arms.s': .2, 'fx.glow': 3 },       // turned about its foot, so it is lifted its own height (100 blocks) to stand on its head
    { 'rider.rz': PI, 'rider.py': 100, 'stream.sy': .1 },
    'Rises and leans over for two beats while the stream thins to a thread, then turns itself over on the beat: night falls on the arena and the sand pours the other way (the ground\'s pull flips for a bar). Ride with the new slope.', 'attack', 'turn');
  C.hands = attack(parts, 'Every Hour at Once', 2,
    [{ 'arms.ry': .3, 'arms.s': .08, 'ringA.rx': .6 }, { 'arms.ry': .6, 'arms.s': .18, 'ringA.rx': .9, 'ringB.rz': -.7, 'rider.py': 4, 'fx.glow': 2 }],
    { 'arms.ry': -.5, 'arms.s': .45, 'arms.py': -6, 'rider.py': -3, 'ringA.rx': .2, 'ringB.rz': -.1, 'fx.glow': 3 },
    { 'arms.s': .25, 'arms.ry': -.6 },
    'The twelve arms wind back and lengthen for two beats, then stab the arena all at once on the beat: twelve lines, each a rail the instant it lands.', 'impact', 'hands');
  C.wake = attack(parts, 'The Eye Opens', 2,
    [{ 'face.s': .1, 'eye.sy': .5, 'lower.py': 2, 'masks.ry': .6 }, { 'face.s': .2, 'eye.sy': 1.4, 'eye.s': .2, 'lower.py': 4, 'masks.ry': 1.2, 'masks.s': .15, 'fx.glow': 2.4 }],
    { 'face.s': .05, 'eye.sy': 2.2, 'eye.s': .5, 'masks.ry': 2.4, 'masks.s': .5, 'fx.glow': 3.4 },
    { 'eye.sy': .8, 'masks.s': .2, 'masks.ry': 2.6 },
    'The sleeping face in the sand stirs for two beats and the masks speed round it, then the eye opens wide on the beat: wherever it looks the sand becomes a bowl. Pump it.', 'attack', 'eye');
  C.hurt = hurt(parts, { 'stream.sy': -.5, 'ringA.rx': .3, 'masks.s': .15, 'eye.sy': .6 }, 'A pane cracks out of the frame: the sand stutters, the rings jolt and the eye flickers open for a moment.');
  C.defeat = { name: 'The fall: the last grain', grp: 'Hit', len: 16, q: 'bar', keepEnd: true,
    tr: only(parts, poses([[0, {}], [.125, { 'eye.sy': 2.4, 'eye.s': .6, 'masks.s': .5, 'fx.glow': 3 }, 'o'], [.375, { 'stream.sy': -.95, 'stream.sx': -.8, 'masks.py': -10, 'ringA.rx': 1.2, 'ringB.rz': -1.2, 'fx.glow': 2 }, 's'],
      [.625, { 'rider.rz': .4, 'rider.py': -6, 'arms.s': -.4, 'arms.py': -10, 'masks.py': -30, 'eye.sy': -.8, 'fx.dim': .4 }, 'i'], [1, { 'rider.rz': .9, 'rider.rx': .4, 'rider.py': -60, 'arms.s': -.8, 'masks.py': -60, 'masks.s': -.6, 'eye.sy': -.95, 'fx.dim': 1 }, 'i']])),
    ev: [[.125, 'roar'], [.375, 'phase', 'stream'], [.625, 'impact'], [1, 'ko']], note: 'The eye opens fully one last time; the stream runs out to a thread and stops; the masks fall away into the sand, the arms wither, and the glass tips over and sinks. Four bars.' };
  return C;
};

// ============================ 6. THE ARENA PORTAL (RUN-34) ============================
// Rises out of the sand on Hard when the night stage boss falls. dais, monoliths, ringA (outer, carved), ringB (inner, gold), vortex, flare, beam (up into the sky), shards.
// The opening is four bars and its big moment (the vortex ignites, the beam goes up) lands on the downbeat of bar three (beat 8), so the band's downbeat and the look land together.
own['pt-desert'] = parts => {
  const C = {};
  C.open = { name: 'Rises and opens (4 bars)', grp: 'Arrive and grow', len: 16, q: 'bar', keepEnd: true,
    tr: only(parts, merge(poses([[0, { 'dais.py': -12, 'monoliths.py': -80, 'ringA.s': -1, 'ringB.s': -1, 'vortex.s': -1, 'flare.s': -1, 'beam.sy': -1, 'beam.s': -1, 'shards.py': -60, 'fx.dim': .5 }],
      [.25, { 'dais.py': 0, 'monoliths.py': -40, 'ringA.s': -1, 'ringB.s': -1, 'vortex.s': -1, 'flare.s': -1, 'beam.sy': -1, 'beam.s': -1, 'shards.py': -50, 'fx.dim': .3 }, 'o'],
      [.45, { 'monoliths.py': 0, 'ringA.s': -.1, 'ringB.s': -.6, 'vortex.s': -1, 'flare.s': -1, 'beam.sy': -1, 'beam.s': -1, 'shards.py': -30 }, 's'],
      [.49, { 'ringA.s': 0, 'ringB.s': -.15, 'vortex.s': -.9, 'flare.s': -1, 'beam.sy': -1, 'beam.s': -1, 'shards.py': -20, 'fx.glow': 1.5 }, 'i'],
      [.5, { 'ringA.s': .08, 'ringB.s': .1, 'vortex.s': .25, 'flare.s': .4, 'beam.sy': 0, 'beam.s': .3, 'shards.py': 6, 'fx.glow': 4 }, 'o'],       // beat 8: the big moment, on the bar line
      [.75, { 'ringA.s': 0, 'ringB.s': 0, 'vortex.s': 0, 'flare.s': .1, 'beam.s': 0, 'shards.py': 0, 'fx.glow': 1.6 }, 's'], [1, { 'fx.glow': 1 }, 's']]),
      { 'monoliths.rz': { k: [[0, 0]], o: [[.01, 24, 0]], env: [[0, 0], [.1, 1], [.45, 1], [.5, 0]] }, 'ringA.rz': [[0, 0], [.45, -2.4, 'i'], [.5, -2.7, 'o'], [1, -3.4, 's']], 'ringB.rz': [[0, 0], [.45, 3.6, 'i'], [.5, 4.2, 'o'], [1, 5.2, 's']] })),
    ev: [[0, 'tell', 'portal'], [.25, 'impact', 'dais'], [.4375, 'impact', 'monoliths'], [.5, 'phase', 'portal_open']],
    note: 'Bar one: the dais heaves up out of the sand, shaking. Bar two: the eight monoliths grind up around it and the rings unfold from nothing, spinning faster. On the downbeat of bar three the vortex ignites, the flare blooms and the beam shoots into the sky; bar four settles into the open loop.' };
  C.idle = { name: 'Open: waiting for you', grp: 'Idle and move', len: 4, loop: true, q: 'bar',
    tr: only(parts, { 'vortex.s': { k: [[0, 0]], o: [[.06, 4, 0, 2]] }, 'flare.s': { k: [[0, 0]], o: [[.08, 4, .05, 2]] }, 'ringB.s': { k: [[0, 0]], o: [[.03, 4, .1, 2]] }, 'beam.s': { k: [[0, 0]], o: [[.12, 4, 0, 2]] },
      'shards.py': osc(2.5, 1, 0), 'ringA.rx': osc(.03, 1, .25), 'ringB.ry': osc(.05, 1, 0), 'fx.glow': { k: [[0, 1]], o: [[.5, 4, 0, 2]] } }),
    note: 'The vortex and the flare pulse on every beat, the beam throbs with the kick, the shards float. Ride into it.' };
  C.enter = { name: 'The rider goes in', grp: 'Arrive and grow', len: 2, q: 'now',
    tr: only(parts, poses([[0, {}], [.2, { 'vortex.s': .4, 'flare.s': .5, 'ringA.s': -.05, 'ringB.s': -.1, 'beam.s': .6, 'fx.glow': 4 }, 'o'], [1, { 'vortex.s': .1, 'fx.glow': 1.5 }, 's']])),
    ev: [[0, 'phase', 'portal_enter']], note: 'The vortex swallows the rider: it swells, the rings draw in, the beam flares.' };
  C.close = { name: 'Closes and sinks (2 bars)', grp: 'Arrive and grow', len: 8, q: 'bar', keepEnd: true,
    tr: only(parts, poses([[0, {}], [.25, { 'vortex.s': -.9, 'flare.s': -1, 'beam.s': -1, 'beam.sy': -1, 'fx.glow': .5 }, 'i'], [.6, { 'ringA.s': -1, 'ringB.s': -1, 'vortex.s': -1, 'flare.s': -1, 'beam.s': -1, 'beam.sy': -1, 'shards.py': -60 }, 'i'],
      [1, { 'ringA.s': -1, 'ringB.s': -1, 'vortex.s': -1, 'flare.s': -1, 'beam.s': -1, 'beam.sy': -1, 'shards.py': -60, 'monoliths.py': -80, 'dais.py': -12, 'fx.dim': .6 }, 'i']])),
    ev: [[0, 'phase', 'portal_close'], [.625, 'impact', 'monoliths']], note: 'The vortex winks out, the rings fold away, and the monoliths and the dais sink back into the sand.' };
  return C;
};
})(typeof window !== 'undefined' ? window : globalThis);
