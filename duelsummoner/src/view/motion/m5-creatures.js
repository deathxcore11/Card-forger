// ---------- Duel Summoner motion: summons, enemies and bosses (29 Nov 2026). Approved.
// Every creature model already has its maker's idle (M.anim: wings, tails, sacs). That stays as the bottom layer, run in real time.
// On top, every creature gets a full set of moves made from its own parts (its body plan) and flavoured by its element:
//   summons: idle on the beat, move, follow the rider, its attack by delivery (the game's lob, plant, bolt, beam, bite, mark, dash, pulse,
//   seeker, drop, cone), hit, death, called out of the card, evolve, born from a Fusion, level up, the combo slam;
//   enemies: rise from the ground, move, the tell and the strike of their job (swarm, rusher, shooter, charger, exploder, flyer, controller,
//   support, shielded, trickster), hit, stagger, death, and the crowned elite;
//   bosses: arrival, idle, four attacks each with a tell of at least one beat (BOSS-03), the change at half health, enraged, the fall.
// Creatures face +z. Wings flap about z (left +, right -), arms and claws swing about x, tails wag about y, the jaw opens about x.
(function (G) {
'use strict';
const M = G.DSMotion, { poses, merge, osc, TAU, PI } = M;
const side = n => /L$/.test(n) ? 1 : /R$/.test(n) ? -1 : 0;
const ROLE = n => /^head/.test(n) ? 'head' : /^neck/.test(n) ? 'neck' : /^tail/.test(n) ? 'tail' : /^(wing|hind)/.test(n) ? 'wing' : /^(arm|fist)/.test(n) ? 'arm' : /^claw/.test(n) ? 'claw' : /^fin/.test(n) ? 'fin' : n === 'legs' ? 'hips' : /^leg/.test(n) ? 'leg' : n === 'jaw' ? 'jaw' : n === 'body' ? 'body' : /^(shell|lid)$/.test(n) ? 'shell' : n === 'sac' ? 'sac' : /^(ring|wisp|crown|halo)/.test(n) ? 'orbit' : 'other';
// what the body plan is, from the parts
function plan(parts) {
  const has = r => parts.some(n => ROLE(n) === r);
  if (has('wing')) return 'fly'; if (has('fin')) return 'swim'; if (has('leg') || has('claw')) return 'scuttle'; if (has('arm')) return 'biped';
  if (has('shell')) return 'shell'; if (!has('head')) return 'blob'; return 'beast';
}
// element flavour: how it moves on top of the body plan
const ELF = {
  fire: { rate: 1.2, amp: 1, jit: .05, lift: 0, ease: 'o', note: 'flickers like a flame' }, lightning: { rate: 1.4, amp: .9, jit: .09, lift: 0, ease: 'h', note: 'moves in snaps, like a spark' },
  ice: { rate: .85, amp: .7, jit: .015, lift: 0, ease: 'o', note: 'stiff and brittle, short sharp holds' }, light: { rate: .8, amp: 1.1, jit: 0, lift: 2, ease: 's', note: 'floats and glides' },
  dark: { rate: .75, amp: .9, jit: .02, lift: -1, ease: 'i', note: 'creeps low, the body lagging its head' }, earth: { rate: .7, amp: .8, jit: 0, lift: -1, ease: 'q', note: 'heavy, every step lands' },
  poison: { rate: .9, amp: 1.2, jit: .02, lift: 0, ease: 's', note: 'sways and wobbles' }, wind: { rate: 1.1, amp: 1.3, jit: .02, lift: 3, ease: 's', note: 'drifts and spirals' }
};
const MAPEL = { od: 'earth', ao: 'fire', fa: 'ice', ks: 'wind', sf: 'lightning', sp: 'poison', dc: 'light', sv: 'dark' };
const JOB = { husk: 'swarm', runner: 'swarm', hound: 'rusher', scarab: 'flyer', moth: 'flyer', seer: 'shooter', bloat: 'exploder', keeper: 'support', crawler: 'trickster', wraith: 'trickster', mimic: 'trickster', toll: 'clock', wight: 'controller', hunter: 'clock', ram: 'charger' };
// a channel for every part of a role: fn(name, side) -> value or track
function each(parts, role, fn) { const o = {}; for (const n of parts) if (ROLE(n) === role) { const v = fn(n, side(n)); if (v != null) for (const k in v) o[n + '.' + k] = v[k]; } return o; }
const has = (parts, r) => parts.some(n => ROLE(n) === r);
// ---------- the moves
function summonSet(parts, F, info) {
  const pl = plan(parts), fly = pl === 'fly' || pl === 'swim', a = F.amp, r = F.rate, C = {};
  const bob = fly ? 2.2 + F.lift : 1;
  const breathe = { 'rider.py': { k: [[0, fly ? 4 + F.lift : 0]], o: [[-bob * a, 4, 0, 2]] }, 'rider.sy': osc(.035 * a, 4, .05, 2), 'rider.rz': osc(.03 * a, 1, .2) };
  const headL = each(parts, 'head', () => ({ rx: osc(-.08 * a, 4, .12, 2), ry: { k: [[0, 0]], o: [[.25 * a, 1, 0]] } }));       // no fast jitter on the head (the owner, 1 Dec: "a shaky head looks odd"); an element's snap is in its body moves, not a shiver
  const tailL = each(parts, 'tail', (n, s) => ({ ry: osc(.35 * a, 2, s * .25 + .1), rx: osc(.1, 4, .2) }));
  const wingL = each(parts, 'wing', (n, s) => ({ rz: osc(s * .28 * a, Math.round(8 * r), 0) }));
  const finL = each(parts, 'fin', (n, s) => ({ rz: osc(s * .3 * a, 4, 0) }));
  const armL = each(parts, 'arm', (n, s) => ({ rx: osc(.15 * a, 2, s > 0 ? 0 : .5) }));
  const clawL = each(parts, 'claw', (n, s) => ({ ry: osc(s * .2, 4, 0) }));
  const sacL = each(parts, 'sac', () => ({ s: osc(.2, 2, 0, 1) }));
  const orb = each(parts, 'orbit', () => ({ ry: [[0, 0], [1, TAU, 'l']] }));
  C.idle = { name: 'Idle on the beat', len: 4, loop: true, q: 'bar', mood: true, tr: merge(breathe, headL, tailL, wingL, finL, armL, clawL, sacL, orb), note: 'Breathes and bobs on every beat; it ' + F.note + '.' };
  // move: the body plan's own way of getting about
  const strideN = Math.max(2, Math.round(4 * r));
  const moveTr = pl === 'fly' ? merge({ 'rider.py': { k: [[0, 6 + F.lift]], o: [[2, 2, 0]] }, 'rider.rx': .25, 'rider.rz': osc(.12, 1, 0) }, each(parts, 'wing', (n, s) => ({ rz: osc(s * .6, strideN * 2, 0) })), each(parts, 'tail', () => ({ rx: osc(.2, 2, .3) })))
    : pl === 'swim' ? merge({ 'rider.py': { k: [[0, 4]], o: [[1.5, 2, 0]] }, 'rider.ry': osc(.15, 2, 0) }, each(parts, 'tail', () => ({ ry: osc(.6, 2, .2) })), each(parts, 'fin', (n, s) => ({ rz: osc(s * .5, 4, 0) })))
    : pl === 'scuttle' ? merge({ 'rider.py': osc(.6, strideN * 2, 0, 1), 'rider.rz': osc(.06, strideN, 0) }, each(parts, 'leg', (n, s) => ({ rx: osc(.5, strideN, s * .25 + (/\d/.test(n) ? +n.match(/\d/)[0] * .33 : 0)) })), each(parts, 'claw', (n, s) => ({ rx: osc(-.3, strideN, s > 0 ? 0 : .5) })))
    : pl === 'biped' ? merge({ 'rider.py': osc(1.2 * a, strideN * 2, 0, 1), 'rider.rz': osc(.08, strideN, 0) }, each(parts, 'arm', (n, s) => ({ rx: osc(.6 * a, strideN, s > 0 ? 0 : .5) })), each(parts, 'head', () => ({ rz: osc(.06, strideN, .2) })))
    : pl === 'blob' || pl === 'shell' ? { 'rider.py': osc(1.4, strideN, 0, 1), 'rider.sy': osc(.12, strideN, .5, 1), 'rider.sx': osc(-.08, strideN, .5, 1) }
    : merge({ 'rider.py': osc(1.6 * a, strideN, 0, 1), 'rider.rx': osc(.08, strideN, .25) }, each(parts, 'head', () => ({ rx: osc(.12, strideN, .4) })), each(parts, 'tail', () => ({ rx: osc(.25, strideN, .1), ry: osc(.2, strideN / 2, 0) })));
  C.move = { name: 'Move', len: 2, loop: true, q: 'beat', mood: true, tr: moveTr, note: { fly: 'Wing beats, on the beat.', swim: 'It swims through the air, tail driving.', scuttle: 'Scuttles: legs in waves.', biped: 'Bounding on its arms.', blob: 'Squashes and stretches along.', shell: 'Rolls and hops in its shell.', beast: 'Bounding, on the beat.' }[pl] };
  C.follow = { name: 'Follow the rider', len: 8, loop: true, q: 'bar', tr: merge(moveTr, { 'demo.ry': [[0, 0], [1, TAU, 'l']], 'demo.px': osc(18, 1, .25), 'demo.pz': osc(18, 1, 0) }), note: 'Circles round its duelist between attacks.' };
  // the attack, by how the game delivers it. Wind-up, the strike on the beat, recover. The strike lands at t .5 (beat 1 of 2).
  const d = info.d || 'bite', wind = { 'rider.rx': -.25, 'rider.py': fly ? 3 : 0, 'rider.sy': .08, ...each(parts, 'head', () => ({ rx: -.35 })), ...each(parts, 'jaw', () => ({ rx: .1 })), ...each(parts, 'wing', (n, s) => ({ rz: s * .9 })), ...each(parts, 'arm', () => ({ rx: .8 })), ...each(parts, 'claw', () => ({ rx: .6 })) };
  const STR = {
    bite: { 'rider.pz': 10, 'rider.rx': .3, 'rider.sy': -.1, ...each(parts, 'head', () => ({ rx: .3 })), ...each(parts, 'jaw', () => ({ rx: .9 })), ...each(parts, 'arm', () => ({ rx: -1.2 })), ...each(parts, 'claw', (n, s) => ({ ry: s * -.5, rx: -.4 })) },
    dash: { 'rider.pz': 26, 'rider.rx': .35, 'rider.sz': .25, 'rider.sy': -.12, ...each(parts, 'wing', (n, s) => ({ rz: s * -.4 })), ...each(parts, 'head', () => ({ rx: .2 })) },
    bolt: { 'rider.pz': -3, 'rider.rx': -.1, ...each(parts, 'head', () => ({ rx: .1 })), ...each(parts, 'jaw', () => ({ rx: .7 })), ...each(parts, 'arm', () => ({ rx: -1.4 })) },
    lob: { 'rider.py': 3, 'rider.rx': -.2, ...each(parts, 'head', () => ({ rx: -.5 })), ...each(parts, 'jaw', () => ({ rx: .7 })), ...each(parts, 'arm', () => ({ rx: -2.2 })) },
    cone: { 'rider.pz': 3, 'rider.rx': .15, ...each(parts, 'head', () => ({ rx: .25, ry: .0 })), ...each(parts, 'jaw', () => ({ rx: 1 })), ...each(parts, 'wing', (n, s) => ({ rz: s * .5 })) },
    beam: { 'rider.py': 2, 'rider.rx': -.05, 'rider.s': .08, ...each(parts, 'head', () => ({ rx: 0 })), ...each(parts, 'jaw', () => ({ rx: .8 })), ...each(parts, 'arm', () => ({ rx: -1.5 })), ...each(parts, 'wing', (n, s) => ({ rz: s * 1.1 })) },
    pulse: { 'rider.py': -1, 'rider.s': .2, 'rider.sy': -.15, ...each(parts, 'wing', (n, s) => ({ rz: s * 1.2 })), ...each(parts, 'arm', (n, s) => ({ rz: s * 1.2 })), ...each(parts, 'orbit', () => ({ s: .4 })) },
    plant: { 'rider.py': -2, 'rider.sy': -.2, 'rider.sx': .12, ...each(parts, 'head', () => ({ rx: .4 })), ...each(parts, 'arm', () => ({ rx: -.6 })), ...each(parts, 'claw', () => ({ rx: -.6 })) },
    mark: { 'rider.ry': .3, ...each(parts, 'head', () => ({ rx: .1, ry: -.4 })), ...each(parts, 'tail', () => ({ ry: .8 })), ...each(parts, 'arm', (n, s) => ({ rx: s > 0 ? -1.6 : 0 })) },
    seeker: { 'rider.py': 4, 'rider.ry': -.4, ...each(parts, 'head', () => ({ ry: .6 })), ...each(parts, 'jaw', () => ({ rx: .6 })), ...each(parts, 'wing', (n, s) => ({ rz: s * .8 })) },
    drop: { 'rider.py': 10, 'rider.rx': .5, ...each(parts, 'head', () => ({ rx: .6 })), ...each(parts, 'wing', (n, s) => ({ rz: s * -.3 })), ...each(parts, 'arm', () => ({ rx: -2.6 })) }
  };
  const strike = STR[d] || STR.bite;
  C.attack = { name: 'Attack: ' + ({ bite: 'bite', dash: 'dash', bolt: 'bolt', lob: 'lob', cone: 'breath cone', beam: 'beam', pulse: 'pulse', plant: 'plant', mark: 'mark', seeker: 'seekers', drop: 'drop' }[d] || d), len: 2, q: 'beat',
    tr: poses([[0, {}], [.35, wind, F.ease === 'h' ? 'h' : 'i'], [.5, strike, d === 'bite' || d === 'dash' || d === 'drop' ? 'o' : 'b'], [d === 'beam' ? .8 : .62, strike, 's'], [1, {}, 'e']]),
    ev: [[.5, 'attack', d]], note: 'Winds up on the beat before, and the ' + d + ' lands on the beat. The game fires it on its own cooldown, waiting for the next sixteenth.' };
  C.hit = { name: 'Hit', len: .75, q: 'now', add: true, tr: poses([[0, {}], [.15, { 'rider.rx': -.3, 'rider.pz': -3, 'rider.sy': -.08, 'fx.dim': .4, ...each(parts, 'head', () => ({ rx: -.4 })) }, 'o'], [1, {}, 'e']]), ev: [[.05, 'hit']], note: 'Knocked back a step and dimmed for a moment. Never a flash.' };
  C.death = { name: 'Death', len: 2, q: 'now', keepEnd: true, tr: poses([[0, {}], [.15, { 'rider.rx': -.4, 'rider.py': 3, 'rider.s': .1, 'fx.dim': .3 }, 'o'], [.6, { 'rider.rx': .9, 'rider.rz': .5, 'rider.py': -4, 'rider.s': -.4, 'fx.dim': .7 }, 'i'], [1, { 'rider.rx': 1.2, 'rider.rz': .6, 'rider.py': -8, 'rider.s': -.99, 'fx.dim': 1 }, 'i']]),
    ev: [[.6, 'ko']], note: 'Rears, tips and falls apart into its blocks.' };
  C.summon_in = { name: 'Called out of the card', len: 2, q: 'beat', tr: poses([[0, { 'rider.s': -.97, 'rider.py': 24, 'rider.pz': -10, 'rider.rx': -1 }], [.4, { 'rider.s': -.2, 'rider.py': 6, 'rider.pz': 2, 'rider.rx': .4 }, 'o'], [.5, { 'rider.s': .05, 'rider.py': 0, 'rider.sy': -.3, 'rider.sx': .2 }, 'i'], [.7, { 'rider.sy': .12, 'rider.py': 2 }, 'o'], [1, {}, 'e']]),
    ev: [[0, 'summon'], [.5, 'land', 'summon']], note: 'Flung from its duelist\'s card: it grows in flight and lands on the beat with a squash and a bounce.' };
  C.evolve = { name: 'Evolve', len: 8, q: 'bar', keepEnd: true, tr: merge(poses([[0, {}], [.25, { 'rider.sy': -.15, 'rider.py': -1, 'fx.glow': 1 }, 's'], [.5, { 'rider.py': 10, 'rider.sy': .2, 'fx.glow': 2 }, 'o'], [.75, { 'rider.py': 14, 'rider.s': .25, 'fx.glow': 2.5 }, 's'], [1, { 'rider.py': 0, 'fx.glow': 1 }, 'b']]), { 'rider.ry': [[0, 0], [.3, 0], [.9, TAU * 2, 'x'], [1, TAU * 2]], 'rider.rz': osc(.06, 16, 0) }),
    ev: [[.5, 'evolve']], note: 'Shakes on every beat, lifts, spins twice and bursts into its next form on the last beat (the game swaps the model with the block reassembly).' };
  C.fuse_in = { name: 'Born from a Fusion', len: 4, q: 'bar', tr: poses([[0, { 'rider.s': -.9, 'rider.py': 30, 'fx.glow': 2.5 }], [.5, { 'rider.s': -.1, 'rider.py': 8, 'fx.glow': 2 }, 'o'], [.65, { 'rider.py': 0, 'rider.sy': -.25, 'rider.sx': .15 }, 'i'], [.8, { 'rider.sy': .1, 'rider.py': 3 }, 'o'], [1, {}, 'e']]),
    ev: [[0, 'fuse'], [.65, 'land', 'fuse']], note: 'Drops out of the light where two summons met, landing on the bar.' };
  C.level_up = { name: 'Level up', len: 2, q: 'beat', add: true, tr: poses([[0, {}], [.3, { 'rider.py': 5, 'rider.s': .15, 'fx.glow': 1.5 }, 'o'], [.6, { 'rider.py': 0, 'rider.sy': -.12 }, 'i'], [1, {}, 'e']]), ev: [[.3, 'evolve']], note: 'A hop and a swell of light.' };
  C.combo_slam = { name: 'Combo slam (every summon at once)', len: 1, q: 'now', tr: poses([[0, {}], [.3, { 'rider.py': 8, 'rider.rx': -.3, ...each(parts, 'wing', (n, s) => ({ rz: s * 1 })) }, 'o'], [.5, { 'rider.py': -2, 'rider.sy': -.3, 'rider.sx': .2 }, 'i'], [1, {}, 'e']]), ev: [[.5, 'impact', 'slam']], note: 'When the rider lands a combo, every summon leaps and slams the ground at once.' };
  return C;
}
function enemySet(parts, F, info) {
  const C = summonSet(parts, F, info), job = info.job || 'swarm', pl = plan(parts);
  delete C.follow; delete C.evolve; delete C.fuse_in; delete C.level_up; delete C.combo_slam; delete C.summon_in;
  C.spawn = { name: 'Rises from the ground', len: 2, q: 'beat', tr: poses([[0, { 'rider.py': -24, 'rider.rx': .6, 'fx.dim': .5 }], [.6, { 'rider.py': 2, 'rider.rx': -.2, 'fx.dim': .2 }, 'o'], [.8, { 'rider.py': 0, 'rider.sy': -.1 }, 'i'], [1, {}, 'e']]), ev: [[.1, 'spawn']], note: 'Claws up out of the ground in a burst of sand, on the beat.' };
  // the tell: never shorter than one beat (and a boss's is in its music one beat early)
  const TELL = {
    swarm: [{ 'rider.sy': -.15, 'rider.rx': .2 }, { 'rider.pz': 8, 'rider.rx': .3 }, 'A short crouch, then a lunge.'],
    rusher: [{ 'rider.rx': .45, 'rider.py': -1, ...each(parts, 'head', () => ({ rx: .4 })) }, { 'rider.pz': 18, 'rider.rx': .35 }, 'Head down for a beat, then it rushes.'],
    shooter: [{ 'rider.rx': -.3, 'rider.pz': -3, ...each(parts, 'arm', () => ({ rx: 1 })), ...each(parts, 'head', () => ({ rx: -.3 })) }, { 'rider.pz': -5, 'rider.rx': -.15, ...each(parts, 'arm', () => ({ rx: -1.3 })) }, 'Rears back and aims for a whole beat, then the shot kicks it back.'],
    charger: [{ 'rider.rx': .5, 'rider.py': -2, 'rider.sy': -.15, 'rider.rz': osc(.05, 8, 0) }, { 'demo.px': 0, 'rider.pz': 40, 'rider.rx': .3, 'rider.sz': .2 }, 'Paws the ground and shakes for two beats, then charges in a straight line: ride aside.'],
    exploder: [{ 'rider.s': .45, 'rider.rz': osc(.08, 12, 0), ...each(parts, 'sac', () => ({ s: .8 })), 'fx.glow': 1.5 }, { 'rider.s': .7, 'fx.glow': 2.5 }, 'Swells and shakes faster and faster for two beats, then bursts.'],
    flyer: [{ 'rider.py': 10, 'rider.rx': -.4, ...each(parts, 'wing', (n, s) => ({ rz: s * 1 })) }, { 'rider.py': -6, 'rider.pz': 20, 'rider.rx': .7 }, 'Climbs for a beat, then swoops.'],
    controller: [{ 'rider.py': 4, 'rider.s': .1, ...each(parts, 'arm', (n, s) => ({ rz: s * 1.6 })), ...each(parts, 'orbit', () => ({ s: .4 })) }, { 'rider.py': 4, 'rider.s': .12, ...each(parts, 'arm', () => ({ rx: -1.5 })) }, 'Rises and spreads its arms for a beat, then casts its hold.'],
    support: [{ 'rider.py': 2, 'fx.glow': 1, ...each(parts, 'arm', (n, s) => ({ rz: s * 2.4 })) }, { 'rider.py': 3, 'rider.s': .15, 'fx.glow': 2 }, 'Lifts its light for a beat, then pulses it out to the pack.'],
    shielded: [{ 'rider.rx': .3, 'rider.sy': -.1, ...each(parts, 'shell', () => ({ rx: -.6 })), ...each(parts, 'claw', () => ({ rx: -1 })) }, { 'rider.pz': 6, 'rider.rx': .2 }, 'Braces behind its front, then shoves forward. Get behind it.'],
    trickster: [{ 'rider.s': -.4, 'rider.ry': [[0, 0], [1, TAU, 'i']], 'fx.dim': .6 }, { 'rider.px': 16, 'rider.s': .05, 'fx.dim': 0 }, 'Shrinks and spins away for a beat, then reappears to one side.'],
    clock: [{ 'rider.py': 3, 'rider.s': .2, 'fx.dim': .4 }, { 'rider.pz': 10, 'rider.s': .2 }, 'Slow, certain, unkillable: it rises and leans in.']
  }[job] || null;
  if (TELL) {
    const tl = job === 'charger' || job === 'exploder' ? 2 : 1;
    C.tell = { name: 'Tell (' + job + ')', len: tl, q: 'beat', keepEnd: true, tr: poses([[0, {}], [1, TELL[0], 'i']], { zero: true }), ev: [[0, 'tell', job]], note: TELL[2] };
    C.attack = { name: 'Attack (' + job + ')', len: tl + 1, q: 'beat', tr: poses([[0, {}], [tl / (tl + 1) * .9, TELL[0], 'i'], [tl / (tl + 1), TELL[1], job === 'trickster' ? 'h' : 'o'], [Math.min(.95, tl / (tl + 1) + .2), TELL[1], 's'], [1, {}, 'e']]),
      ev: [[0, 'tell', job], [tl / (tl + 1), job === 'exploder' ? 'impact' : 'attack', job]], note: TELL[2] + ' The tell is never shorter than a beat.' };
  }
  C.stagger = { name: 'Stagger', len: 1.5, q: 'now', tr: poses([[0, {}], [.12, { 'rider.rx': -.5, 'rider.pz': -6, 'rider.rz': .3, 'fx.dim': .4 }, 'o'], [.5, { 'rider.rx': .2, 'rider.rz': -.2, 'rider.sy': -.1 }, 's'], [1, {}, 'e']]), ev: [[.05, 'hit', 'stagger']], note: 'Rocked back and reeling: its next tell is late.' };
  C.elite = { name: 'Elite (crowned) idle', len: 4, loop: true, q: 'bar', tr: merge(C.idle.tr, { 'rider.s': { k: [[0, .0]], o: [[.04, 4, 0, 2]] }, 'fx.glow': { k: [[0, .6]], o: [[.4, 4, 0, 2]] } }), note: 'Twice the size in the game, with one more move; it swells on every beat so it reads in the horde.' };
  return C;
}
function bossSet(parts, F, info) {
  const C = enemySet(parts, F, info); delete C.tell; delete C.elite; delete C.attack;   // a boss's attacks are its own four, below
  const big = (o, k) => { const r = {}; for (const c in o) r[c] = typeof o[c] === 'number' ? o[c] * k : o[c]; return r; };
  C.idle.len = 4; C.idle.note = 'A slow, heavy breath on every beat. ' + C.idle.note;
  C.arrival = { name: 'Arrival', len: 16, q: 'bar', tr: merge(poses([[0, { 'rider.py': 120, 'rider.rx': -.3, 'fx.dim': .6 }], [.25, { 'rider.py': 60, 'rider.rx': -.2, 'fx.dim': .3 }, 's'], [.375, { 'rider.py': 0, 'rider.sy': -.2, 'rider.sx': .1 }, 'i'],
    [.5, { 'rider.sy': .05 }, 'o'], [.625, { 'rider.rx': -.45, 'rider.py': 4, ...each(parts, 'head', () => ({ rx: -.6 })), ...each(parts, 'jaw', () => ({ rx: 1 })), ...each(parts, 'arm', (n, s) => ({ rz: s * 1.8 })), ...each(parts, 'wing', (n, s) => ({ rz: s * 1.3 })), 'fx.glow': 2 }, 'o'],
    [.85, { 'rider.rx': -.4, 'rider.py': 3, ...each(parts, 'head', () => ({ rx: -.55 })), ...each(parts, 'jaw', () => ({ rx: .9 })), 'fx.glow': 1.5 }, 's'], [1, {}, 's']]), { 'rider.rz': { k: [[0, 0]], o: [[.02, 32, 0]], env: [[0, 0], [.6, 0], [.625, 1], [.85, 1], [.9, 0]] } }),
    ev: [[.375, 'land', 'boss'], [.625, 'roar']], note: 'Comes down out of the sky over two bars, lands on the downbeat, and roars for the whole third bar with the music.' };
  const att = (nm, tellP, hitP, tl, note, hook) => ({ name: nm, len: tl + 2, q: 'bar', tr: poses([[0, {}], [tl / (tl + 2), tellP, 'i'], [(tl + .25) / (tl + 2), hitP, 'o'], [(tl + 1.2) / (tl + 2), hitP, 's'], [1, {}, 'e']]),
    ev: [[0, 'tell'], [(tl + .25) / (tl + 2), hook || 'impact']], note });
  C.slam = att('Slam', { 'rider.py': 10, 'rider.rx': -.4, ...each(parts, 'arm', () => ({ rx: -2.6 })), ...each(parts, 'head', () => ({ rx: -.4 })) }, { 'rider.py': -4, 'rider.rx': .5, 'rider.sy': -.15, ...each(parts, 'arm', () => ({ rx: -.4 })) }, 2,
    'Rises for two beats (the danger ring is red on the ground), then slams on the bar: the sand ring it throws up rides like a quarter pipe.');
  C.sweep = att('Sweep', { 'rider.ry': .9, 'rider.py': 2, ...each(parts, 'arm', (n, s) => ({ rz: s * 1.5 })), ...each(parts, 'tail', () => ({ ry: -1 })) }, { 'rider.ry': -1.2, ...each(parts, 'arm', (n, s) => ({ rz: s * .8 })), ...each(parts, 'tail', () => ({ ry: 1.4 })) }, 1, 'Winds round for a beat, then sweeps low: jump it.');
  C.beam = att('Beam', { 'rider.rx': -.3, 'rider.py': 4, 'fx.glow': 2, ...each(parts, 'head', () => ({ rx: -.3 })), ...each(parts, 'jaw', () => ({ rx: .6 })) }, { 'rider.rx': .1, 'rider.py': 4, 'fx.glow': 2.5, ...each(parts, 'jaw', () => ({ rx: 1 })) }, 2, 'Draws light into its mouth for two beats, then fires a line along the ground: grind along it.', 'attack');
  C.charge = att('Charge', { 'rider.rx': .5, 'rider.py': -2, 'rider.sy': -.15 }, { 'rider.pz': 60, 'rider.rx': .3, 'rider.sz': .2 }, 2, 'Lowers itself and shakes for two beats, then charges: step aside onto a rail.');
  C.half = { name: 'The change at half health', len: 8, q: 'bar', tr: poses([[0, {}], [.125, { 'rider.rx': .5, 'rider.py': -3, 'rider.s': -.08, 'fx.dim': .4 }, 'o'], [.5, { 'rider.rx': .6, 'rider.py': -4, 'rider.rz': .1, 'fx.dim': .3 }, 's'], [.75, { 'rider.rx': -.5, 'rider.py': 6, 'rider.s': .08, 'fx.glow': 2.5, ...each(parts, 'jaw', () => ({ rx: 1 })), ...each(parts, 'arm', (n, s) => ({ rz: s * 2 })) }, 'o'], [1, {}, 's']]),
    ev: [[.125, 'phase'], [.75, 'roar']], note: 'Armour falls away in chunks (BOSS-04), it sags for a bar, then rears up roaring with the core showing.' };
  C.enraged = { name: 'Enraged', len: 2, loop: true, q: 'beat', tr: merge(C.idle.tr, { 'rider.rz': osc(.05, 8, 0), 'rider.py': { k: [[0, 0]], o: [[-1.5, 2, 0, 2]] }, 'fx.glow': { k: [[0, 1]], o: [[.5, 2, 0, 2]] } }), note: 'Faster, shaking on every beat, the core glowing.' };
  C.defeat = { name: 'The fall', len: 8, q: 'bar', keepEnd: true, tr: poses([[0, {}], [.2, { 'rider.rx': -.6, 'rider.py': 8, 'fx.glow': 2 }, 'o'], [.45, { 'rider.rx': .3, 'rider.rz': .2, 'rider.py': 0, 'fx.dim': .3 }, 'i'], [.7, { 'rider.rx': .9, 'rider.rz': .4, 'rider.py': -10, 'rider.s': -.2, 'fx.dim': .6 }, 'i'], [1, { 'rider.rx': 1.3, 'rider.rz': .5, 'rider.py': -40, 'rider.s': -.5, 'fx.dim': 1 }, 'i']]),
    ev: [[.2, 'roar'], [.45, 'impact'], [.7, 'ko']], note: 'A last roar, it buckles on the bar, breaks into blocks and sinks.' };
  delete C.stagger; return C;
}
// what a model is, from its definition and the Codex
function info(id) {
  const d = (typeof DEFS !== "undefined" ? DEFS : {})[id]; if (!d) return null; const B = (G.DSB && G.DSB.B) || G.BIBLE || {}; const nm = String(d.name || id).split(',')[0].split(':')[0].trim();
  const row = (B.codex || []).find(x => x.n === nm) || null; let el = row && row.el ? row.el : null, job = null, dl = row && row.a ? row.a[0] : null;
  const m = /^[enb]-([a-z]{2})-/.exec(id); if (m) el = MAPEL[m[1]] || el;
  if (/^[en]-[a-z]{2}-[a-z]+$/.test(id) && !/^[en]-ds-/.test(id)) job = id.split('-').pop(); else if (JOB[id]) job = JOB[id]; else if (row && /Swarm|Rusher|Shooter|Charger|Exploder|Flyer|Controller|Support|Shielded|Trickster/.test(row.sub || '')) job = /Swarm|Rusher|Shooter|Charger|Exploder|Flyer|Controller|Support|Shielded|Trickster/.exec(row.sub)[0].toLowerCase();
  const kind = d.kind === 'boss' ? 'boss' : d.kind === 'enemy' ? 'enemy' : d.kind === 'prop' ? 'prop' : 'summon';
  return { id, name: d.name, kind, el: String(el || (kind === 'summon' ? 'earth' : 'earth')).toLowerCase(), job, d: dl, family: row ? row.sub : '' };
}
// make (once) the cast entry for a creature model
function creature(id, parts) {
  const key = 'c:' + id; if (M.CAST[key]) return M.CAST[key]; const I = info(id); if (!I) return null; const F = ELF[I.el] || ELF.earth;
  const clips = I.kind === 'prop' && M.BOSSOWN && M.BOSSOWN[id] ? {} : I.kind === 'boss' ? bossSet(parts, F, I) : I.kind === 'enemy' ? enemySet(parts, F, I) : summonSet(parts, F, I);       // a prop (the arena portal) has only the moves it is given
  if (M.BOSSOWN && M.BOSSOWN[id]) { const O = M.BOSSOWN[id](parts, I); for (const k of ['slam', 'sweep', 'beam', 'charge']) if (!O[k]) delete clips[k]; Object.assign(clips, O); }       // a boss with moves of its own (m3-cast-96-desert-bosses.js and later maps): they replace the shared ones of the same name
  const C = M.cast(key, { name: I.name, creature: true, info: I, plan: plan(parts), clips: {}, about: 'A ' + plan(parts) + ', ' + I.el + ': it ' + F.note + '.' });
  for (const k in clips) C._c[k] = Object.assign({ id: k, grp: k === 'idle' || k === 'move' || k === 'follow' || k === 'elite' || k === 'enraged' ? 'Idle and move' : /attack|tell|slam|sweep|beam|charge|combo/.test(k) ? 'Attack' : /hit|stagger|death|defeat/.test(k) ? 'Hit' : 'Arrive and grow', own: true }, clips[k]);
  C.list = Object.keys(clips); return C;
}
M.creature = creature; M.creatureInfo = info; M.creaturePlan = plan; M.ELF = ELF;
const clipsOf0 = M.clipsOf; M.clipsOf = id => { const C = M.CAST[id]; if (C && C.creature) return C.list.map(k => C._c[k]); return clipsOf0(id); };
})(typeof window !== 'undefined' ? window : globalThis);
