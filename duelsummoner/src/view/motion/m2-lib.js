// ---------- Duel Summoner motion: the base moves every duelist gets, shaped by their style (29 Nov 2026). DESIGN ONLY.
// Each generator takes the style S and returns a clip. Style: w weight (heavy lands deep and late), snap (sharp catches with overshoot),
// float (hang time and height), flair (arm reach and tweak), bounce (how much the beat moves the knees), lean (how hard they carve),
// tuck (how tight the air tuck is), arms ('wide' | 'tight' | 'prop' | 'none'), spin (1 or -1, which way they like to turn).
// The cast files (m3-cast-*.js) replace any of these with the duelist's own version. Every number is a starting value, tuned by eye.
(function (G) {
'use strict';
const M = G.DSMotion, { lib, poses, merge, osc, TAU, PI, ahead, FACE } = M;
const d = S => ({ A: .55 + .8 * S.w, H: .75 + .6 * S.float, F: .55 + .8 * S.flair, B: .4 + .9 * S.bounce, L: .6 + .8 * S.lean, T: .5 + .8 * S.tuck,
  catchE: S.snap > .65 ? 'b' : S.snap < .35 ? 's' : 'o', popE: S.snap > .5 ? 'o' : 'q', heavy: S.w > .65, light: S.w < .35, sp: S.spin || 1 });
const armsOut = (S, k) => { const D = d(S), a = (S.arms === 'tight' ? .12 : S.arms === 'none' ? 0 : .26) * D.F * (k == null ? 1 : k); return { 'armL.rz': a, 'armR.rz': -a }; };
// where the eyes go (the owner's reference ride, 1 Dec): a skater looks along the line of travel over the front shoulder, never sideways at the camera; the chest opens a little the same way
const look = (S, k, down) => { const s = ahead(S), o = { 'head.ry': { k: [[0, .8 * k * s]] }, 'torso.ry': { k: [[0, .15 * k * s]] } }; if (down) o['head.rx'] = { k: [[0, down]] }; return o; };
// the hover every ride clip shares: the card floats on a slow swell, the rider breathes on the beat
const hover = (S, beats, amp) => { const D = d(S); amp = amp == null ? 1 : amp; return {
  'lift.py': osc(.7 * (.6 + S.float) * amp, beats / 4 < 1 ? 1 : beats / 4, 0),
  'lift.rx': osc(.025 * amp, Math.max(1, beats / 4), .25), 'lift.rz': osc(.018 * amp, Math.max(1, beats / 2), .1),
  'rider.crouch': { k: [[0, .1 + .06 * S.w]], o: [[-.06 * D.B * amp, beats, 0, 2]] },        // stood up and relaxed (the owner's reference ride: low only when loading a pop, pumping or landing); the knees give a little on every beat
  'head.rx': osc(-.05 * D.B * amp, beats, .12, 2), 'torso.rx': { k: [[0, .05]], o: [[-.025 * D.B * amp, beats, .06, 2]] } }; };

// ================= presence
lib('idle', 'Idle', 'Idle on the card', S => { const D = d(S); return { len: 4, loop: true, q: 'bar', mood: true,
  tr: merge(look(S, .6), hover(S, 4), { 'head.ry': osc(.16, 1, 0), 'armL.rz': { k: [[0, armsOut(S)['armL.rz']]], o: [[.04, 2, 0]] }, 'armR.rz': { k: [[0, armsOut(S)['armR.rz']]], o: [[.04, 2, .25]] },
    'torso.ry': osc(.05, 1, .2) }), note: 'Breathes on every beat. The card floats on a slow swell.' }; });
lib('look_back', 'Idle', 'Look back at the horde', S => ({ len: 2, q: 'beat', add: true,
  tr: poses([[0, {}], [.25, { 'head.ry': -1.1 * S.stance * (FACE.fwd ? 1.25 : 1), 'torso.ry': -.35, 'upper.ry': -.1 }, 'o'], [.7, { 'head.ry': -1.05 * (FACE.fwd ? 1.25 : 1), 'torso.ry': -.3 }], [1, {}, 's']]),
  note: 'A glance over the shoulder: the head leads, the shoulders follow.' }));
lib('hurt_idle', 'Idle', 'Idle, low on life', S => { const D = d(S); return { len: 4, loop: true, q: 'bar',
  tr: merge(hover(S, 4, .6), { 'rider.crouch': { k: [[0, .4]], o: [[-.08, 2, 0, 2]] }, 'torso.rx': { k: [[0, .3]], o: [[.04, 2, .1, 2]] }, 'head.rx': { k: [[0, .25]] }, 'armL.rz': .05, 'armR.rz': -.05, 'fx.dim': .25 }),
  note: 'Hunched and heavy. Breath on every other beat.' }; });

// ================= riding
lib('cruise', 'Ride', 'Cruise', S => { const D = d(S); return { len: 2, loop: true, q: 'beat', mood: true,
  tr: merge(look(S, 1), hover(S, 2), { 'torso.rx': { k: [[0, .07 + .05 * S.w]], o: [[-.025 * D.B, 2, .05, 2]] }, ...armsOut(S, .55), 'armL.rx': osc(-.05, 1, 0), 'armR.rx': osc(.05, 1, 0), 'fx.trail': .5 }),
  note: 'The everyday ride. Stood up and easy, eyes down the line ahead, the arms hanging loose for balance.' }; });
const carve = (side) => S => { const D = d(S), s = side; return { len: 2, loop: true, q: 'beat', mood: true,
  tr: merge(hover(S, 2, .7), { 'lift.rx': { k: [[0, .3 * D.L * s]] }, 'upper.rx': { k: [[0, .16 * D.L * s]] }, 'torso.rz': { k: [[0, -.06 * s]] }, 'rider.crouch': { k: [[0, .35 + .15 * S.w]], o: [[-.08 * D.B, 2, 0, 2]] },
    'armL.rz': { k: [[0, (.35 + (s > 0 ? -.15 : .2)) * D.F]] }, 'armR.rz': { k: [[0, -(.35 + (s > 0 ? .25 : -.1)) * D.F]] }, 'head.ry': { k: [[0, .8 * ahead(S) + .3 * s]] }, 'torso.ry': { k: [[0, .15 * ahead(S) + .1 * s]] }, 'fx.trail': .7 }),
  note: s > 0 ? 'Leaning onto the toes, the card banked into the turn.' : 'Leaning back onto the heels.' }; };
lib('carve_toe', 'Ride', 'Carve, toe side', carve(1));
lib('carve_heel', 'Ride', 'Carve, heel side', carve(-1));
lib('pump', 'Ride', 'Pump (bowls and ramps)', S => { const D = d(S); return { len: 2, loop: true, q: 'beat',
  tr: merge(look(S, 1), hover(S, 2, .4), { 'rider.crouch': { k: [[0, .2], [.25, .75, 'x'], [.5, .2, 'x'], [.75, .75, 'x'], [1, .2, 'x']] }, 'torso.rx': { k: [[0, .1], [.25, .35], [.5, .1], [.75, .35], [1, .1]] },
    'armL.rz': { k: [[0, .5 * D.F], [.25, .2], [.5, .5 * D.F], [.75, .2], [1, .5 * D.F]] }, 'armR.rz': { k: [[0, -.5 * D.F], [.25, -.2], [.5, -.5 * D.F], [.75, -.2], [1, -.5 * D.F]] } }),
  note: 'Crouch into the curve, stand up out of it: two pumps a bar.' }; });
lib('boost', 'Ride', 'Boost', S => { const D = d(S); return { len: 1, q: 'now', unit: 'beat',
  tr: poses([[0, {}], [.18, { 'rider.crouch': .8 * D.A, 'torso.rx': .45, 'armL.rz': .1, 'armR.rz': -.1, 'armL.rx': .6, 'armR.rx': .7, 'board.rz': -.12, 'fx.trail': 1 }, 'o'],
    [.45, { 'rider.crouch': .5, 'torso.rx': .35, 'armL.rx': .5, 'armR.rx': .6, 'board.rz': .08, 'demo.px': 6, 'fx.trail': 2, 'fx.glow': 1 }, 'o'], [1, { 'demo.px': 10, 'fx.trail': .8 }, 's']]),
  ev: [[.18, 'pop', 'boost']], note: 'Down low, arms swept back, the trail flares as the charge goes.' }; });
lib('tuck', 'Ride', 'Top speed tuck', S => { const D = d(S); return { len: 2, loop: true, q: 'beat',
  tr: { 'rider.crouch': { k: [[0, .75 * D.T]], o: [[.03, 8, 0]] }, 'torso.rx': .5, 'head.rx': -.25, 'head.ry': .6 * ahead(S), 'armL.rx': .7, 'armR.rx': .8, 'armL.rz': .05, 'armR.rz': -.05, 'lift.rz': osc(.012, 8, 0), 'lift.py': osc(.3, 1, 0), 'fx.trail': 1.6 },
  note: 'Folded small, a fine shake from the speed.' }; });
lib('powerslide', 'Ride', 'Powerslide', S => { const D = d(S); return { len: 2, q: 'now', hold: [.3, .7],
  tr: poses([[0, {}], [.3, { 'board.ry': -1.15, 'upper.ry': .7, 'lift.rx': -.38 * D.L, 'rider.crouch': .7, 'torso.rx': -.15, 'armL.rz': .9 * D.F, 'armR.rz': -.5, 'head.ry': .4 }, 'o'],
    [.7, { 'board.ry': -1.05, 'upper.ry': .65, 'lift.rx': -.34 * D.L, 'rider.crouch': .65, 'torso.rx': -.1, 'armL.rz': .85 * D.F, 'armR.rz': -.55, 'head.ry': .4 }], [1, {}, 'b']]),
  ev: [[.3, 'grind_on', 'slide']], note: 'The card skids sideways, the rider leans back against it, dust fans out.' }; });

// ================= pop and air
lib('ollie_load', 'Air', 'Ollie, loading the pop', S => { const D = d(S); return { len: 1, loop: true, q: 'now',
  tr: { 'rider.crouch': { k: [[0, .9 * D.A]], o: [[.04, 4, 0]] }, 'torso.rx': .35, 'armL.rz': .1, 'armR.rz': -.1, 'armL.rx': .3, 'armR.rx': .4, 'board.rz': -.04, 'fx.glow': .4 },
  note: 'Held low and shaking a little, ready to spring.' }; });
lib('ollie', 'Air', 'Ollie', S => { const D = d(S); return { len: 1.5, unit: 'sim', q: 'now',
  tr: merge(poses([[0, { 'rider.crouch': .8 * D.A, 'torso.rx': .35 }], [.12, { 'rider.crouch': -.2, 'rider.py': 1.5, 'board.rz': .5, 'torso.rx': .1, ...armsOut(S, 2.4), 'demo.py': 4 }, D.popE],
    [.32, { 'rider.py': 3.5 * D.H, 'rider.crouch': .45 * D.T, 'board.rz': -.06, 'board.py': 2.2 * D.H, ...armsOut(S, 2), 'demo.py': 16 * D.H }, 'o'],
    [.6, { 'rider.py': 2.5 * D.H, 'rider.crouch': .3, 'board.py': 1.6 * D.H, ...armsOut(S, 1.8), 'demo.py': 18 * D.H }, 's'],
    [.88, { 'rider.crouch': .6 * D.A, 'torso.rx': .25, ...armsOut(S, 1.2), 'demo.py': 2 }, 'i'], [1, {}, D.catchE]]), look(S, .8), { 'head.rx': [[0, .2], [.12, .32, 'o'], [.5, .15, 's'], [.85, .3, 'i'], [1, .2]] }),
  ev: [[.12, 'pop'], [.88, 'land']], note: 'The tail snaps, the card rises to the feet, knees come up, and the landing gives.' }; });
lib('air', 'Air', 'In the air', S => { const D = d(S); return { len: 2, loop: true, q: 'now',
  tr: { ...look(S, .8), 'rider.crouch': { k: [[0, .45 * D.T]], o: [[.06, 1, 0]] }, 'rider.py': { k: [[0, 1.2]], o: [[.5, 1, .25]] }, 'board.py': { k: [[0, .8]] }, 'armL.rz': { k: [[0, .55 * D.F]], o: [[.08, 1, 0]] }, 'armR.rz': { k: [[0, -.55 * D.F]], o: [[.08, 1, .5]] },
    'board.rz': osc(.05, 1, .1), 'head.rx': .28, 'lift.py': osc(.4, 1, 0), 'demo.py': { k: [[0, 18]], o: [[2, 1, 0]] } },
  note: 'Hanging: knees tucked up, arms floating, eyes down on where the card will land.' }; });
const land = heavy => S => { const D = d(S), k = heavy ? 1.6 : 1, deep = Math.min(1.1, .95 * D.A * k); return { len: heavy ? 1.5 : 1, unit: 'beat', q: 'now',
  tr: merge(poses([[0, { 'demo.py': heavy ? 8 : 3 }], [.12, { 'rider.crouch': deep, 'torso.rx': .4 * k, 'head.rx': .2, ...armsOut(S, heavy ? .4 : .8), 'armL.rx': -.2, 'armR.rx': .2, 'board.rx': .05 * k, 'board.rz': -.06 * k, 'lift.py': -1.6 * k, 'fx.glow': heavy ? 1 : .3 }, 'i'],
    [.45, { 'rider.crouch': .25 * k, 'torso.rx': .12, 'lift.py': .5, ...armsOut(S, 1.2) }, 'o'], [1, {}, 'e']]), { 'head.ry': { k: [[0, .75 * ahead(S)]] }, 'torso.ry': { k: [[0, .12 * ahead(S)]] } }),
  ev: [[.12, 'land', heavy ? 'heavy' : 'light']], note: heavy ? 'A big landing: the knees take it all, the ground rings.' : 'Feet absorb it, a small bounce back.' }; };
lib('land', 'Air', 'Land', land(false));
lib('land_heavy', 'Air', 'Land, heavy', land(true));
lib('air_jump', 'Air', 'Air jump', S => { const D = d(S); return { len: 1, unit: 'beat', q: 'now',
  tr: poses([[0, { 'rider.py': 1.2, 'demo.py': 16 }], [.2, { 'rider.crouch': .8 * D.T, 'board.py': 2.5, 'board.rz': .3, ...armsOut(S, .6), 'fx.glow': 1, 'demo.py': 17 }, 'o'], [.5, { 'rider.py': 3, 'rider.crouch': -.15, 'board.rx': .5 * D.sp, ...armsOut(S, 2.6), 'demo.py': 26 }, 'o'], [1, { 'rider.py': 1.2, 'board.py': .8, 'demo.py': 24 }, 's']]),
  ev: [[.2, 'pop', 'air']], keepEnd: true, note: 'A second pop off the charge: a tuck, a kick, arms thrown up. It ends in the air.' }; });
lib('slam_drop', 'Air', 'Slam Drop', S => { const D = d(S); return { len: 1.5, unit: 'beat', q: 'now',
  tr: poses([[0, { 'demo.py': 20 }], [.25, { 'rider.py': 3, 'rider.crouch': -.2, 'armL.rz': 2.6, 'armR.rz': -2.6, 'board.rz': .35, 'demo.py': 22 }, 'o'],
    [.6, { 'rider.crouch': 1, 'torso.rx': .55, 'armL.rz': .3, 'armR.rz': -.3, 'armL.rx': -.9, 'armR.rx': -.9, 'board.rz': -.2, 'demo.py': 1 }, 'i'], [.7, { 'rider.crouch': 1.1, 'torso.rx': .6, 'lift.py': -2.5, 'fx.glow': 2, 'demo.py': 0 }, 'i'], [1, {}, 'e']]),
  ev: [[.68, 'land', 'slam']], note: 'Arms up, then straight down fists first. The ground rings out round the card.' }; });

// ================= walls
lib('wallie', 'Walls', 'Wallie', S => { const D = d(S); return { len: 1, q: 'now',
  tr: poses([[0, {}], [.2, { 'board.rz': 1.05, 'upper.rz': .35, 'rider.crouch': .6, ...armsOut(S, 1.8), 'demo.py': 3 }, 'o'], [.55, { 'board.rz': -.15, 'rider.py': 2, ...armsOut(S, 1.4), 'demo.py': 10 }, 'o'], [1, {}, 's']]),
  ev: [[.2, 'pop', 'wall']], note: 'The nose taps the wall and the card climbs off it.' }; });
lib('wall_ride', 'Walls', 'Wall ride', S => { const D = d(S); return { len: 2, loop: true, q: 'now',
  tr: { 'lift.rx': { k: [[0, .95]] }, 'upper.rx': { k: [[0, -.45]] }, 'rider.crouch': { k: [[0, .45]], o: [[-.08, 2, 0, 2]] }, 'armL.rz': { k: [[0, .9 * D.F]], o: [[.05, 1, 0]] }, 'armR.rz': -.4, 'head.rx': -.2, 'fx.trail': 1 },
  note: 'The card on its edge against the face, the rider leaning off it like a sail.' }; });
lib('wallplant', 'Walls', 'Wallplant', S => { const D = d(S); return { len: 1.5, q: 'now',
  tr: poses([[0, {}], [.25, { 'board.rz': 1.45, 'upper.rz': .6, 'rider.crouch': 1, 'armL.rz': 1.2, 'armR.rz': -1.6, 'demo.py': 8 }, 'o'], [.45, { 'board.rz': 1.4, 'rider.crouch': .9 }], [.7, { 'board.rz': -.2, 'rider.py': 3, 'rider.crouch': -.1, ...armsOut(S, 2.2), 'demo.py': 18 }, 'o'], [1, {}, 's']]),
  ev: [[.25, 'land', 'plant'], [.6, 'pop']], note: 'The card stands straight up on the wall for a heartbeat, then springs off.' }; });

// ================= flips (the sim's FLIPS and its timer: t is 1 - flipT / RIDE.flipTime)
const flip = (axis, turns, o) => S => { const D = d(S); o = o || {}; const rot = TAU * turns * (o.dir || 1), lift = o.lift || 1;
  const spinT = {}; spinT['board.' + axis] = [[0, 0], [.1, 0], [.78, rot, S.snap > .6 ? 'x' : 's'], [1, rot]];
  if (o.yaw) spinT['board.ry'] = [[0, 0], [.1, 0], [.78, o.yaw, 's'], [1, o.yaw]];
  return { len: 1.5, unit: 'sim', q: 'now', wrap: true,
    tr: merge(poses([[0, { 'rider.crouch': .7 * D.A, 'torso.rx': .3 }], [.1, { 'rider.py': 2, 'rider.crouch': -.1, ...armsOut(S, o.arms || 2.2), 'demo.py': 5 }, D.popE],
      [.42, { 'rider.py': 5.5 * D.H * lift, 'rider.crouch': .55 * D.T, 'board.py': 1.6 * D.H * lift, 'torso.rx': .2, 'head.rx': .35, ...armsOut(S, o.arms || 2.8), 'armL.rx': o.ax || 0, 'armR.rx': -(o.ax || 0), 'demo.py': 18 * D.H }, 'o'],
      [.72, { 'rider.py': 3 * D.H, 'rider.crouch': .5, 'board.py': 1.2, ...armsOut(S, 1.8), 'demo.py': 14 * D.H }, 's'],
      [.86, { 'rider.crouch': .7 * D.A, 'torso.rx': .3, ...armsOut(S, 1.1), 'demo.py': 2 }, 'i'], [1, {}, D.catchE]]), spinT, { 'head.ry': { k: [[0, .5 * ahead(S)]] } }),
    ev: [[.1, 'pop'], [.12, 'trick', o.name], [.86, 'land']], note: o.note }; };
lib('kickflip', 'Flips', 'Kickflip', flip('rx', 1, { dir: -1, name: 'Kickflip', note: 'Flicked off the toe edge: the card turns once along its length and is caught by both feet.' }));
lib('heelflip', 'Flips', 'Heelflip', flip('rx', 1, { dir: 1, ax: -.6, arms: 1.6, name: 'Heelflip', note: 'Kicked off the heel: the card turns the other way, arms forward.' }));
lib('impossible', 'Flips', 'Impossible', flip('rz', 1, { dir: -1, lift: 1.2, arms: 2.6, name: 'Impossible', note: 'The card wraps end over end round the back foot.' }));
lib('pop_shuvit', 'Flips', 'Pop Shuvit', S => { const D = d(S); return { len: 1.5, unit: 'sim', q: 'now', wrap: true,
  tr: merge(poses([[0, { 'rider.crouch': .5 * D.A }], [.12, { 'rider.py': 1.5, ...armsOut(S, 1.8), 'demo.py': 4 }, D.popE], [.45, { 'rider.py': 3.8 * D.H, 'rider.crouch': .35, 'board.py': .6, ...armsOut(S, 2.1), 'upper.ry': .15 * D.sp, 'demo.py': 12 }, 'o'],
    [.85, { 'rider.crouch': .55 * D.A, ...armsOut(S, 1.1), 'demo.py': 1 }, 'i'], [1, {}, D.catchE]]), { 'board.ry': [[0, 0], [.1, 0], [.75, PI * D.sp, 'x'], [1, PI * D.sp]] }),
  ev: [[.12, 'pop'], [.13, 'trick', 'Pop Shuvit'], [.85, 'land']], note: 'The card spins half round flat under a small hop.' }; });
lib('double_flip', 'Flips', 'Double Flip', flip('rx', 2, { dir: -1, lift: 1.35, arms: 3, name: 'Double Flip', note: 'Two turns along its length, the rider tucked high above it.' }));

// ================= grabs (held: the in part, a hold that loops while the button is down, and the out). Facing forward (FACE.fwd) the edges move:
// the toe edge is the rider's right rail, the heel edge the left rail, the nose in front, so each grab's hands reach there instead
const grab = (name, pose, note) => S => { const D = d(S), p = pose(S, D); return { len: 2, unit: 'sim', q: 'now', hold: [.28, .72],
  tr: merge(poses([[0, { 'rider.crouch': .5 }], [.12, { 'rider.py': 2, ...armsOut(S, 2), 'demo.py': 6 }, D.popE], [.28, Object.assign({ 'rider.py': 3.5 * D.H, 'rider.crouch': .9 * D.T, 'torso.rx': .55, 'board.py': 2.5, 'demo.py': 16 }, p), 'o'],
    [.72, Object.assign({ 'rider.py': 3.3 * D.H, 'rider.crouch': .95 * D.T, 'torso.rx': .58, 'board.py': 2.5, 'demo.py': 17 }, p), 's'], [.88, { 'rider.crouch': .6, ...armsOut(S, 1.2), 'demo.py': 2 }, 'i'], [1, {}, D.catchE]]),
    { 'upper.rz': { k: [[0, 0]], o: [[.03 * D.F, 2, 0]], env: [[0, 0], [.3, 1], [.72, 1], [.85, 0]] } }),
  ev: [[.12, 'pop'], [.28, 'trick', name], [.88, 'land']], note }; };
lib('nosegrab', 'Grabs', 'Nosegrab', grab('Nosegrab', (S, D) => (FACE.fwd ? { 'armR.rx': -.95, 'armR.rz': -.1, 'armL.rz': 1.5 * D.F, 'board.rz': .45, 'torso.rx': .2, 'head.rx': .35 } : { 'armL.rx': -.7, 'armL.rz': -.15, 'armR.rz': -1.5 * D.F, 'board.rz': .45, 'torso.rz': -.25, 'head.rx': .3 }), 'The front hand takes the nose and pulls it up, the back arm thrown out.'));
lib('indy', 'Grabs', 'Indy', grab('Indy', (S, D) => (FACE.fwd ? { 'armR.rx': -.35, 'armR.rz': -.45, 'armL.rz': 1.7 * D.F, 'board.rx': -.45, 'upper.rx': .2, 'head.ry': -.3, 'head.rx': .3 } : { 'armR.rx': -1.1, 'armR.rz': .2, 'armL.rz': 1.7 * D.F, 'board.rx': -.45, 'upper.rx': .2, 'head.ry': .3 }), 'The back hand grabs the toe edge between the feet, the card tipped up to it.'));
lib('method', 'Grabs', 'Method', grab('Method', (S, D) => (FACE.fwd ? { 'armL.rx': .45, 'armL.rz': .45, 'armR.rz': -1.9 * D.F, 'board.rx': .7, 'board.rz': .2, 'torso.rx': -.15, 'upper.rx': -.35, 'head.ry': .4 } : { 'armL.rx': .9, 'armL.rz': .2, 'armR.rz': -1.9 * D.F, 'board.rx': .7, 'board.rz': .2, 'torso.rx': -.15, 'upper.rx': -.35, 'head.ry': -.4 }), 'The front hand takes the heel edge behind, the card arched up behind the back. Styled.'));
lib('melon', 'Grabs', 'Melon', grab('Melon', (S, D) => (FACE.fwd ? { 'armL.rx': .15, 'armL.rz': .35, 'armR.rz': -1.4 * D.F, 'board.rx': .45, 'upper.rx': -.15, 'head.ry': .25, 'head.rx': .3 } : { 'armL.rx': .6, 'armL.rz': -.2, 'armR.rz': -1.4 * D.F, 'board.rx': .45, 'head.rx': .3 }), 'The front hand reaches down behind the front leg to the heel edge.'));

// ================= spins (the sim turns the heading; the clip is the body's wind and lead)
const spin = halves => S => { const D = d(S), r = PI * halves * D.sp; return { len: 1.5 * halves / 2 + .5, unit: 'sim', q: 'now', wrap: true,
  tr: merge(poses([[0, { 'upper.ry': -.4 * D.sp, 'rider.crouch': .55 * D.A, 'armL.rz': .4, 'armR.rz': -.4, 'head.ry': -.2 * D.sp }], [.12, { 'upper.ry': .35 * D.sp, 'rider.py': 2.2, 'head.ry': .6 * D.sp, ...armsOut(S, 1.4), 'demo.py': 6 }, D.popE],
    [.5, { 'upper.ry': .2 * D.sp, 'head.ry': .5 * D.sp, 'rider.py': 4.2 * D.H, 'rider.crouch': .45, 'board.py': 1.2, ...armsOut(S, 1.2), 'armL.rx': -.4, 'armR.rx': .4, 'demo.py': 16 }, 's'],
    [.86, { 'upper.ry': -.08 * D.sp, 'rider.crouch': .6 * D.A, 'demo.py': 1 }, 'i'], [1, {}, D.catchE]]), { 'demo.ry': [[0, 0], [.1, 0], [.86, r, 's'], [1, r]] }),
  ev: [[.12, 'pop'], [.14, 'trick', (halves * 180) + ' Spin'], [.86, 'land']], note: 'The head leads, the shoulders wind and unwind, the card follows round.' }; };
lib('spin_180', 'Spins', '180 Spin', spin(1));
lib('spin_360', 'Spins', '360 Spin', spin(2));
lib('spin_540', 'Spins', '540 Spin', spin(3));
lib('revert', 'Spins', 'Revert', S => { const D = d(S); return { len: 1, q: 'now',
  tr: merge(poses([[0, { 'rider.crouch': .6 }], [.15, { 'rider.crouch': .7, 'upper.ry': -.5 * D.sp, 'board.rz': .1, ...armsOut(S, 1.6) }, 'o'], [.7, { 'rider.crouch': .4, 'upper.ry': .1, ...armsOut(S, 1.3) }, 's'], [1, {}, 'e']]),
    { 'demo.ry': [[0, 0], [.15, 0], [.7, PI * D.sp, 'o'], [1, PI * D.sp]], 'board.ry': [[0, 0], [.15, 0], [.5, -.35 * D.sp, 'o'], [.8, 0, 's']] }),
  ev: [[.15, 'trick', 'Revert']], note: 'On landing the card swings round a half turn on the ground, the rider riding it out.' }; });

// ================= balance (t loops; r.bal tips the pose and the arms fight it)
lib('manual', 'Balance', 'Manual', S => { const D = d(S); return { len: 2, loop: true, q: 'now',
  tr: { 'board.rz': { k: [[0, .3]], o: [[.03, 2, 0]] }, 'upper.rz': { k: [[0, .22]] }, 'rider.crouch': { k: [[0, .35]], o: [[-.06, 2, 0, 2]] }, 'armL.rz': { k: [[0, .9 * D.F]], o: [[.12, 2, 0]] }, 'armR.rz': { k: [[0, -.9 * D.F]], o: [[.12, 2, .5]] },
    'armL.rx': -.35, 'armR.rx': -.35, 'head.rx': .1 },
  bal: { 'upper.rx': .3, 'board.rx': .12, 'armL.rz': .5, 'armR.rz': .5 }, note: 'Back on the tail, nose up, arms forward and fighting the tip.' }; });
const grind = (name, pose, note) => S => { const D = d(S), p = pose(S, D); return { len: 2, loop: true, q: 'now',
  tr: merge({ 'rider.crouch': { k: [[0, .55]], o: [[-.08 * D.B, 2, 0, 2]] }, 'lift.rz': osc(.02, 4, 0), 'fx.trail': .4, 'fx.glow': { k: [[0, .3]], o: [[.3, 2, 0, 2]] } }, p),
  bal: { 'upper.rx': .35, 'lift.rx': .12, 'armL.rz': .6, 'armR.rz': .6, 'head.rz': -.2 }, note }; };
lib('grind_in', 'Grinds', 'Snap onto a rail', S => { const D = d(S); return { len: .5, q: 'now',
  tr: poses([[0, { 'demo.py': 6 }], [.4, { 'rider.crouch': .95 * D.A, 'lift.py': -1.2, ...armsOut(S, 1.6), 'fx.glow': 1.2, 'demo.py': 0 }, 'i'], [1, { 'rider.crouch': .55, ...armsOut(S, 1.5) }, 'e']]),
  ev: [[.4, 'grind_on']], keepEnd: true, note: 'Caught: knees take the snap, sparks start. It ends in the grind.' }; });
lib('grind_5050', 'Grinds', '50-50', grind('50-50', (S, D) => ({ ...Object.fromEntries(Object.entries(armsOut(S, 1.9)).map(([k, v]) => [k, { k: [[0, v]], o: [[.05, 2, 0]] }])) }), 'Square on the rail, low, arms wide.'));
lib('nosegrind', 'Grinds', 'Nosegrind', grind('Nosegrind', (S, D) => ({ 'board.rz': -.32, 'upper.rz': -.25, 'torso.rx': .2, 'armL.rz': 1.4 * D.F, 'armR.rz': -.9, 'head.rx': .2 }), 'Up on the nose, weight forward, the tail in the air.'));
lib('grind_50', 'Grinds', '5-0', grind('5-0', (S, D) => ({ 'board.rz': .34, 'upper.rz': .22, 'armL.rz': 1.2 * D.F, 'armR.rz': -1.3 * D.F, 'armL.rx': -.4, 'armR.rx': -.4, 'head.rx': .1 }), 'Back on the tail like a manual on steel.'));
lib('boardslide', 'Grinds', 'Boardslide', grind('Boardslide', (S, D) => ({ 'board.ry': PI / 2, 'upper.ry': -.6, 'head.ry': -.4, 'armL.rz': 1.5 * D.F, 'armR.rz': -1.5 * D.F }), 'The card turned across the rail, sliding on its belly.'));
lib('grind_out', 'Grinds', 'Pop off a rail', S => { const D = d(S); return { len: 1, q: 'now',
  tr: poses([[0, { 'rider.crouch': .6 }], [.2, { 'rider.crouch': .9 * D.A, 'torso.rx': .3 }, 'i'], [.45, { 'rider.py': 3, 'rider.crouch': -.1, 'board.rz': .35, ...armsOut(S, 2.2), 'demo.py': 10 }, 'o'], [1, { 'demo.py': 4 }, 's']]),
  ev: [[.2, 'grind_off'], [.22, 'pop']], note: 'A crouch and a pop off the end, the charge firing out the back.' }; });

// ================= specials (the sim's SPECIALS and the old trick poses' four; t is 1 - specialT / 0.9)
const special = (name, tr, note, extra) => S => { const D = d(S); return Object.assign({ len: 2, unit: 'sim', q: 'now', wrap: true, tr: tr(S, D), ev: [[.08, 'pop'], [.1, 'trick', name], [.9, 'land', 'special']], note, grp: 'Specials' }, extra || {}); };
const spBody = (S, D, mid, peak) => poses([[0, { 'rider.crouch': .8 * D.A }], [.1, { 'rider.py': 3, 'rider.crouch': -.2, ...armsOut(S, 2), 'demo.py': 8, 'fx.glow': 1 }, 'o'],
  [.45, Object.assign({ 'rider.py': 7 * D.H, 'board.py': 2, 'demo.py': 24 * D.H, 'fx.glow': 2, 'fx.trail': 2 }, mid), 'o'], [.75, Object.assign({ 'rider.py': 5 * D.H, 'board.py': 1.5, 'demo.py': 20 * D.H, 'fx.glow': 1.5 }, peak || mid), 's'],
  [.9, { 'rider.crouch': .9 * D.A, 'torso.rx': .35, 'lift.py': -1.5, 'demo.py': 0 }, 'i'], [1, {}, 'e']]);
lib('special_deck_shuffle', 'Specials', 'Deck Shuffle', special('Deck Shuffle', (S, D) => merge(spBody(S, D, { 'armL.rz': 2.6, 'armR.rz': -2.6, 'rider.crouch': .2 }), { 'board.ry': [[0, 0], [.1, 0], [.85, TAU * 2 * D.sp, 'x'], [1, TAU * 2 * D.sp]], 'board.rz': [[0, 0], [.3, .2], [.6, -.2], [.85, 0]] }),
  'The card spins twice flat under a spread-eagle rider, shedding a fan of cards.'));
lib('special_tableflip', 'Specials', 'Tableflip', special('Tableflip', (S, D) => merge(spBody(S, D, { 'rider.crouch': 1.1, 'armL.rx': -1.2, 'armR.rx': -1.2, 'torso.rx': .5 }), { 'board.rx': [[0, 0], [.1, 0], [.85, -TAU * 2, 'x'], [1, -TAU * 2]] }),
  'A double kickflip, the rider tucked and hugging the knees above it.'));
lib('special_seal_grind', 'Specials', 'Seal Grind', S => { const D = d(S); return { len: 2, loop: true, q: 'now', grp: 'Specials',
  tr: { 'board.ry': { k: [[0, PI / 2]] }, 'board.rx': osc(.05, 2, 0), 'rider.crouch': .95, 'upper.ry': -.7, 'torso.rx': .5, 'armR.rx': -1.2, 'armR.rz': .3, 'armL.rz': { k: [[0, 2.4]], o: [[.15, 2, 0]] }, 'head.ry': -.3, 'fx.glow': { k: [[0, 1.5]], o: [[.8, 2, 0, 2]] }, 'fx.trail': 2 },
  ev: [[0, 'trick', 'Seal Grind'], [.5, 'grind_on', 'seal']], note: 'Across the rail, one hand on the card, the Fifth Seal burning on the steel behind.' }; });
lib('special_straight_flush', 'Specials', 'Straight Flush', special('Straight Flush', (S, D) => merge(spBody(S, D, { 'rider.rz': PI * .5, 'armL.rz': 2.9, 'armR.rz': -2.9 }, { 'rider.rz': PI, 'armL.rz': 3, 'armR.rz': -3 }), { 'board.rz': [[0, 0], [.4, .3], [.8, 0]] }),
  'A handstand on the card at the top of the air.'));
lib('special_four_kind', 'Specials', 'Four of a Kind', special('Four of a Kind', (S, D) => merge(spBody(S, D, { 'armL.rx': -1.6, 'armR.rx': 1.6, 'head.ry': .8 }), { 'board.rz': [[0, 0], [.1, 0], [.85, TAU * 2, 'x'], [1, TAU * 2]], 'board.ry': [[0, 0], [.1, 0], [.85, PI, 's'], [1, PI]] }),
  'A double nose-over-tail with a half turn.'));
lib('signature', 'Specials', 'Signature trick', S => null);     // every duelist writes their own

// ================= getting hit (stuns and bails are the card wobbling under the feet, never a fall)
lib('hit_light', 'Hit', 'Hit, light', S => ({ len: .75, q: 'now', add: true,
  tr: poses([[0, {}], [.15, { 'upper.rx': -.22, 'head.rx': -.3, 'head.ry': .25, 'armL.rz': .5, 'armR.rz': -.5, 'board.rx': .12, 'lift.px': -.6, 'fx.dim': .35 }, 'o'], [.5, { 'upper.rx': .06, 'board.rx': -.05, 'fx.dim': .1 }, 's'], [1, {}, 'e']]),
  ev: [[.05, 'hit', 'light']], note: 'A flinch away from the blow, the card nudged. The model dims a moment, never flashes.' }));
lib('hit_heavy', 'Hit', 'Hit, heavy', S => { const D = d(S); return { len: 1.5, q: 'now', add: true,
  tr: poses([[0, {}], [.12, { 'upper.rx': -.45, 'head.rx': -.45, 'rider.crouch': .5, 'armL.rz': 1.4, 'armR.rz': -1.2, 'board.rx': .4, 'board.ry': .35, 'lift.px': -2.5, 'lift.rx': .25, 'fx.dim': .5 }, 'o'],
    [.4, { 'upper.rx': .15, 'rider.crouch': .7, 'board.rx': -.2, 'board.ry': -.1, 'fx.dim': .25 }, 's'], [.7, { 'board.rx': .06, 'rider.crouch': .3 }, 's'], [1, {}, 'e']]),
  ev: [[.05, 'hit', 'heavy']], note: 'Knocked back, the card skids and wobbles, and the rider rides it out.' }; });
lib('stun', 'Hit', 'Stunned (card stalls and wobbles)', S => { const D = d(S); return { len: 4, loop: true, q: 'now',
  tr: { 'board.rx': osc(.32, 4, 0), 'board.rz': osc(.18, 3, .2), 'board.ry': osc(.15, 2, .5), 'lift.py': { k: [[0, -1.2]], o: [[.8, 4, 0, 1]] }, 'rider.crouch': { k: [[0, .75]], o: [[.08, 4, 0]] },
    'upper.rx': osc(-.18, 4, .1), 'upper.rz': osc(.15, 3, .3), 'armL.rz': { k: [[0, 1.4]], o: [[.6, 4, 0]] }, 'armR.rz': { k: [[0, -1.4]], o: [[.6, 4, .3]] }, 'head.ry': osc(.3, 2, 0), 'fx.dim': .3, 'fx.trail': -.4 },
  note: 'The card stalls and wobbles under their feet, arms windmilling for balance. They never fall.' }; });
lib('bail', 'Hit', 'Bail', S => { const D = d(S); return { len: 1.5, unit: 'sim', q: 'now',
  tr: poses([[0, {}], [.15, { 'board.rx': .9, 'board.ry': .6, 'lift.rx': .3, 'rider.crouch': 1.1, 'upper.rx': .55, 'armL.rz': 2.2, 'armR.rz': -1.4, 'head.rx': .4, 'lift.py': -2, 'fx.dim': .4 }, 'o'],
    [.45, { 'board.rx': -.5, 'board.ry': -.3, 'lift.rx': -.15, 'rider.crouch': 1, 'upper.rx': .4, 'armL.rx': -1, 'armR.rx': -1, 'head.rx': .5, 'lift.py': -1.5, 'fx.dim': .3 }, 's'],
    [.75, { 'board.rx': .15, 'rider.crouch': .8, 'upper.rx': .2, 'armL.rz': .6, 'armR.rz': -.6, 'fx.dim': .1 }, 's'], [1, {}, 'e']]),
  ev: [[.1, 'hit', 'bail']], note: 'The card bucks and spins out, the rider crouches and clings on, and stands back up as Flow resets.' }; });
lib('defeat', 'Duel', 'Defeat', S => { const D = d(S); return { len: 8, q: 'bar',
  tr: poses([[0, {}], [.1, { 'upper.rx': -.3, 'head.rx': -.4, 'board.rx': .25, 'lift.px': -2, 'fx.dim': .3 }, 'o'], [.3, { 'rider.crouch': 1.15, 'upper.rx': .7, 'head.rx': .6, 'armL.rz': .1, 'armR.rz': -.1, 'armL.rx': -.5, 'armR.rx': -.4, 'board.rx': -.08, 'lift.py': -4, 'fx.dim': .6, 'fx.trail': -1 }, 's'],
    [.8, { 'rider.crouch': 1.2, 'upper.rx': .75, 'head.rx': .7, 'armL.rx': -.55, 'armR.rx': -.45, 'lift.py': -7, 'lift.rz': -.08, 'fx.dim': .75, 'fx.trail': -1 }, 's'], [1, { 'rider.crouch': 1.2, 'upper.rx': .75, 'head.rx': .7, 'lift.py': -7.5, 'fx.dim': .8, 'fx.trail': -1 }, 's']], { zero: false }),
  ev: [[.05, 'ko'], [.1, 'defeat']], note: 'Struck down: the card sinks low and dim, the duelist kneels on it, head bowed. They stay on the card.' }; });
lib('victory', 'Duel', 'Victory', S => { const D = d(S); return { len: 8, q: 'bar',
  tr: merge(poses([[0, {}], [.12, { 'rider.crouch': .8, 'torso.rx': .3 }, 'i'], [.25, { 'rider.py': 4, 'rider.crouch': -.2, 'armL.rz': 2.8, 'armR.rz': -1.2, 'head.rx': -.4, 'board.py': 1.5, 'lift.py': 3, 'fx.glow': 2 }, 'o'],
    [.5, { 'rider.py': 1, 'armL.rz': 2.7, 'armR.rz': -.9, 'head.rx': -.3, 'lift.py': 4, 'fx.glow': 1 }, 's'], [.85, { 'armL.rz': 1.2, 'armR.rz': -.5, 'lift.py': 2 }, 's'], [1, {}, 's']]),
    { 'demo.ry': [[0, 0], [.25, 0], [.6, TAU * D.sp, 'x'], [1, TAU * D.sp]] }),
  ev: [[.25, 'victory']], note: 'A jump and a fist to the sky, the card lifting, one full turn on the beat.' }; });

// ================= summoning and cards (the duelist never attacks: they call, fuse and command)
lib('summon_in', 'Summon', 'Summon a creature', S => { const D = d(S); return { len: 2, q: 'beat',
  tr: poses([[0, {}], [.2, { 'armR.rz': -.2, 'armR.rx': .5, 'upper.ry': .35, 'head.ry': .3, 'rider.crouch': .4 }, 'o'], [.45, { 'armR.rz': -1.2, 'armR.rx': -1.3, 'upper.ry': -.25, 'head.ry': -.1, 'armL.rz': .6, 'fx.glow': 1.5 }, 'b'],
    [.55, { 'armR.rz': -1.5, 'armR.rx': -1.5, 'upper.ry': -.3, 'armL.rz': .7, 'fx.glow': 2 }, 'o'], [1, {}, 's']]),
  ev: [[.45, 'summon']], note: 'A card drawn from the hip and flung out in front: the summon lands on the beat.' }; });
lib('summon_fusion', 'Summon', 'Fuse two summons', S => { const D = d(S); return { len: 4, q: 'bar',
  tr: poses([[0, {}], [.2, { 'armL.rz': 1.5, 'armR.rz': -1.5, 'armL.rx': -.6, 'armR.rx': -.6, 'rider.crouch': .5, 'head.rx': -.1 }, 's'], [.5, { 'armL.rz': 2.6, 'armR.rz': -2.6, 'armL.rx': -.4, 'armR.rx': -.4, 'rider.crouch': -.1, 'rider.py': 1.5, 'head.rx': -.4, 'fx.glow': 1.5 }, 's'],
    [.62, { 'armL.rz': 3, 'armR.rz': -3, 'rider.py': 2, 'head.rx': -.5, 'fx.glow': 2.5, 'lift.py': 2 }, 'i'], [.8, { 'armL.rz': 1.4, 'armR.rz': -1.4, 'armL.rx': -1, 'armR.rx': -1, 'rider.crouch': .6, 'fx.glow': 1.5 }, 'o'], [1, {}, 's']]),
  ev: [[.62, 'fuse']], note: 'Two cards raised and pressed together overhead; the light drops between the hands into the new creature.' }; });
lib('command', 'Summon', 'Command the summons', S => ({ len: 1, q: 'beat',
  tr: poses([[0, {}], [.3, { 'armL.rx': -1.45, 'armL.rz': .35, 'upper.ry': .2, 'head.ry': .15, 'torso.rx': .1 }, 'b'], [.7, { 'armL.rx': -1.4, 'armL.rz': .3, 'upper.ry': .18 }], [1, {}, 's']]),
  ev: [[.3, 'trick', 'command']], note: 'A sharp point forward: the summons turn where the hand points.' }));
lib('sleeve_on', 'Summon', 'Sleeve on', S => ({ len: 2, q: 'beat',       // 5 Dec: Spells became Sleeves, passive cards worn on the board; nothing is thrown
  tr: poses([[0, {}], [.2, { 'armR.rx': -1.1, 'armR.rz': -.25, 'head.rx': .2, 'head.ry': .2, 'fx.glow': .6 }, 's'],
    [.45, { 'rider.crouch': .75, 'torso.rx': .35, 'armR.rx': .55, 'armR.rz': -.35, 'armR.ry': .2, 'head.rx': .55, 'head.ry': .1, 'fx.glow': 1 }, 's'],
    [.62, { 'rider.crouch': .8, 'torso.rx': .38, 'armR.rx': .7, 'armR.rz': -.15, 'armR.ry': -.35, 'head.rx': .6, 'head.ry': -.15, 'fx.glow': 1.8, 'fx.trail': 1 }, 's'],
    [.8, { 'rider.crouch': .3, 'torso.rx': .1, 'armR.rx': -.2, 'head.rx': .25, 'fx.glow': 1.2 }, 's'], [1, {}, 's']]),
  ev: [[.62, 'summon', 'sleeve']], note: 'The new card held up for a look, then a low crouch: the hand runs it along the deck from nose to tail and the board takes the glow. Smooth, never thrown.' }));
lib('pickup', 'Summon', 'Snatch a drop', S => ({ len: .5, q: '16', add: true,
  tr: poses([[0, {}], [.4, { 'armR.rx': -1, 'armR.rz': -.9, 'rider.crouch': .4 }, 'o'], [1, {}, 's']]), ev: [[.4, 'trick', 'pickup']], note: 'A hand out to take a drop as it is ridden through.' }));
lib('level_up', 'Summon', 'Level up', S => ({ len: 2, q: 'beat', add: true,
  tr: poses([[0, {}], [.3, { 'armL.rz': 1, 'armR.rz': -1, 'head.rx': -.25, 'rider.py': 1.5, 'fx.glow': 1.5 }, 'b'], [1, {}, 's']]), ev: [[.3, 'evolve']], note: 'A small lift and open arms as a summon levels.' }));

// ================= entrances and meetings
// the mouth: rise, part, open (a downbeat), ride out a whole number of beats later, close, shut, sink. t is seconds of the mouth's 10 s cue.
lib('mouth_exit', 'Entrance', 'Ride out of the mouth', S => { const D = d(S); return { len: 10, q: 'bar', unit: 'mouth', mouthOpen: 3,
  tr: poses([[0, { 'rider.crouch': 1, 'upper.rx': .5, 'head.rx': .5, 'armL.rx': -.8, 'armR.rx': -.8, 'fx.glow': 1.5, 'lift.py': -1 }], [.3, { 'rider.crouch': 1, 'upper.rx': .5, 'head.rx': .45, 'armL.rx': -.8, 'armR.rx': -.8, 'fx.glow': 1.5 }],
    [.45, { 'rider.crouch': .8, 'upper.rx': .3, 'head.rx': .1, 'armL.rz': .3, 'armR.rz': -.3, 'fx.glow': 1 }, 's'], [.62, { 'rider.crouch': .15, 'upper.rx': -.2, 'head.rx': -.25, ...armsOut(S, 2.2), 'fx.trail': 2, 'fx.glow': 1 }, 'o'],
    [.8, { 'rider.crouch': .3, ...armsOut(S, 1.3), 'fx.trail': 1 }, 's'], [1, {}, 's']]),
  ev: [[0, 'mouth_rise'], [.3, 'mouth_open'], [.62, 'mouth_out']], note: 'Crouched inside the vortex, they rise as the card leaves the lips and stand up into the light.' }; });
lib('story_entrance', 'Entrance', 'Arrival, story and lore', S => null);       // every duelist writes their own
lib('meet_talk', 'Entrance', 'Talking at the ring', S => ({ len: 4, loop: true, q: 'bar',
  tr: merge(hover(S, 4, .6), { 'armL.rz': { k: [[0, .4]], o: [[.2, 2, 0]] }, 'armL.rx': { k: [[0, -.5]], o: [[.25, 2, .2]] }, 'head.rx': osc(.08, 4, .1), 'head.ry': osc(.12, 1, 0) }),
  note: 'Speaking their line: a hand that talks, the head nodding on the beat.' }));
lib('leave', 'Entrance', 'Beaten: leave the ring', S => ({ len: 4, q: 'bar',
  tr: merge(poses([[0, {}], [.3, { 'rider.crouch': .6, 'upper.rx': .3, 'head.rx': .3, 'fx.dim': .3 }, 's'], [.6, { 'rider.crouch': .4, 'head.ry': .6, 'upper.ry': .3 }, 's'], [1, { 'rider.crouch': .3, 'fx.dim': .6, 'lift.py': 2 }, 'i']], { zero: false }),
    { 'demo.ry': [[0, 0], [.55, 0], [.8, PI, 's'], [1, PI]], 'demo.px': [[0, 0], [.75, 0], [1, -40, 'i']] }), ev: [[.1, 'defeat']], note: 'A nod to the winner, a turn, and away into the dark.' }));
lib('run_start', 'Entrance', 'Run start', S => ({ len: 4, q: 'bar',
  tr: merge(poses([[0, { 'rider.crouch': .9, 'upper.rx': .4, 'fx.glow': 2, 'lift.py': 8 }], [.4, { 'rider.crouch': .4, 'upper.rx': .1, 'lift.py': 0, 'fx.glow': 1 }, 'i'], [.5, { 'rider.crouch': .9, 'lift.py': -1.5 }, 'o'], [.8, { 'rider.crouch': .2, ...armsOut(S, 1.6) }, 'o'], [1, {}, 's']]),
    {}), ev: [[.5, 'land', 'start']], note: 'Dropped onto the map from above, a hard landing, then standing up ready.' }));
lib('ride_into_mouth', 'Entrance', 'Ride into the stage Mouth', S => ({ len: 8, q: 'bar',
  tr: merge(poses([[0, {}], [.3, { 'rider.crouch': .7, 'torso.rx': .4, 'armL.rx': .7, 'armR.rx': .8 }, 's'], [.8, { 'rider.crouch': .9, 'torso.rx': .55, 'fx.trail': 2, 'fx.glow': 1.5 }, 's'], [1, { 'rider.crouch': .9, 'torso.rx': .55, 'fx.dim': 1 }, 'i']], { zero: false }),
    { 'demo.px': [[0, 0], [1, 120, 'i']] }), ev: [[.95, 'mouth_close']], note: 'Tucked for speed, straight into the giant mouth as the stage ends.' }));
lib('gate_drop', 'Entrance', 'Drop through the sky gate', S => ({ len: 4, q: 'bar',
  tr: merge(poses([[0, {}], [.25, { 'rider.crouch': .8, 'rider.py': 2 }, 's'], [.5, { 'rider.crouch': -.1, 'armL.rz': 2.6, 'armR.rz': -2.6, 'head.rx': .4, 'demo.py': -10 }, 'o'], [1, { 'rider.crouch': .5, ...armsOut(S, 1.8), 'demo.py': -60 }, 'i']], { zero: false }), {}),
  ev: [[.5, 'mouth_out', 'gate']], note: 'Arms flung up, dropping through the gate laid in the floor.' }));

// ================= menus
lib('select_pose', 'Menu', 'Picked in duelist select', S => null);           // every duelist writes their own
lib('taunt', 'Duel', 'Taunt', S => null);                                    // every duelist writes their own
lib('fidget_a', 'Idle', 'Idle fidget one', S => null);                       // every duelist writes their own
lib('fidget_b', 'Idle', 'Idle fidget two', S => null);                       // every duelist writes their own
lib('outfit_turn', 'Menu', 'Outfit showcase turn', S => ({ len: 8, loop: true, q: 'bar', mood: true,
  tr: merge(hover(S, 8, .7), { 'demo.ry': [[0, 0], [1, TAU, 'l']], 'head.ry': osc(.25, 1, .25) }), note: 'A slow turn on the spot to show every side of the outfit.' }));
})(typeof window !== 'undefined' ? window : globalThis);
