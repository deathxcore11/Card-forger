// sound-director.js - Duel Summoner: every game event to the right sound, in context (sound thread, 28-29 Nov). Pure logic, no Web Audio.
// It decides WHAT plays, WHERE it sits (pan, distance, filter, room), WHEN (on the band's grid, as close as each kind of sound can wait: see lock) and HOW MANY (crowds thin to a punchy layer).
// audio.js plays what it is told. The game builds one director and sends it the sim's events and a frame tick.
//
//   import { createDirector } from './sound-director.js';
//   const SD = createDirector({ play, now: () => audio.ctx.currentTime, clock: musicClock, key: () => audio.musicKey,
//                               listener: () => ({ x, z, rightX, rightZ }),        // player (or camera) position and the camera's right vector on the ground
//                               loop: loopStart,                                     // from audio.js, for grinds
//                               buildOf, cryOf: id => ({ job, els, tier, rank, god, secret, name }), hp: () => game.p.hp / game.p.maxHp, drive: () => mods / 4 });
//   onEvent(type, a, b, c, data) -> SD.event(type, a, b, c, data);   'fire' (x, z, slot, id) goes the same way
//   A map's story (29 Nov, the Open Desert first): pass herald: () => ({ x, z }) or null (the Grave Herald while he is on the field: he rings the map's bell),
//   and send 'shrinering' (part 0..7, on, speed), 'fivepass' (x, z, missing 0..4), 'brazier' (x, z, on), 'wardenstep' / 'wardenslam' (x, z),
//   'idolcall' (which 0 or 1, x, z), 'idolhurt' (which), with a world duel 'rivalcall' / 'rivalfuse' / 'rivalraise' with the rival's id as data,
//   and from the look 'eclipse' (once a stage, at the look's moment; the director takes the band's next fifth and SD.eclipse() says when).
//   every frame -> SD.frame();   out of play (pause, offer, end of a run) -> SD.quiet();
// play(code, { gain dB, rate, take, pan -1..1, lp Hz, wet 0..1, at audio time, bus, danger, duck dB, pri, dip dB, hush s, holdSet, muteBell })
import { SOUND_RULES as R, attackSounds, crySounds } from './sound-rules.js';
import { pitchRate, chordAt, nextBar, storyTimes, PITCHED } from './music-context.js';

export const CRY_BY_NAME = {"Twinflare Tyrant": "CR_FU01", "Astral Strix": "CR_FU02", "Hoarfrost Colossus": "CR_FU03", "Gloam Herald": "CR_FU04", "Bastion Tortoise": "CR_FU05", "Venomire Hydra": "CR_FU06", "Tempest Roc": "CR_FU07", "Cinder Manticore": "CR_FU08", "Hoard Drake": "CR_FU09", "Stormcrown Drake": "CR_GO01", "Thermal Sovereign": "CR_GO02", "Rimelight Seraph": "CR_GO03", "Dune Leviathan": "CR_GO04", "Pyre Hydra": "CR_GO05", "Midas Wyrm": "CR_GO06", "Ember Wyvern": "CR_SM01", "Cinder Hatchling": "CR_SM02", "Rune Newt": "CR_SM03", "Sigil Familiar": "CR_SM04", "Frost Lynx": "CR_SM05", "Rime Sprite": "CR_SM06", "Lantern Firefly": "CR_SM07", "Hollow Shade": "CR_SM08", "Burrow Mole": "CR_SM09", "Pebble Golemling": "CR_SM10", "Bog Toad": "CR_SM11", "Thornback Hedgehog": "CR_SM12", "Gale Ferret": "CR_SM13", "Kite Ray": "CR_SM14", "Smolder Imp": "CR_SM15", "Bone Pup": "CR_SM16", "Coin Crab": "CR_SM17", "Lucky Kit": "CR_SM18", "Eventide Arcanum": "CR_SX01", "The Endless Coil": "CR_SX02"};
// enemy deaths by kind id: 0 Dust Husk, 1 Husk Runner, 2 Glass Seer, 3 Ram Golem, 4 Sand Bloat, 5 Tomb Scarab, 6 Overtime Hunter
export const KILL = [
  { code: 'SF041', rate: 1.0, gain: 0 },     // husk: dry crumble
  { code: 'SF041', rate: 1.28, gain: -2 },   // runner: smaller, quicker
  { code: 'SF037', rate: 1.15, gain: -3 },   // seer: glass shatters
  { code: 'SF046', rate: 0.85, gain: 0 },    // golem: heavy crash
  { code: 'SF048', rate: 1.0, gain: -1 },    // bloat: pop
  { code: 'SF054', rate: 1.35, gain: -4 },   // scarab: shell snap
  { code: 'SF056', rate: 0.9, gain: -2 },    // hunter: wraith flicker out
];
// simple events: code, gain, where (p = at the player, xz = args a,b are x,z), danger ducks the music, duck = extra dB under it, safe = a big sound of the player's own (never a danger tell);
// when: now = at once (the rider's own input, a hit on the rider), hit = what the card hits (waits at most 40 ms), fight = the summons' fight, else on the band's grid (see lock)
const SIMPLE = {
  ollie: { code: 'RD03', gain: -2, now: 1 }, bail: { code: 'RD11', now: 1 }, grind: { code: 'RD05', gain: -2, hit: 1 }, ride: { code: 'RD01', gain: -4, now: 1 }, boost: { code: 'SF009', gain: -5, rate: 0.88, now: 1 },
  mantle: { code: 'SF006', gain: -4, now: 1 },       // (perfectpop, flowup, flowdown, banked, bailed, loop, line, lineend, trick and answer: the ride music below; land, slam, slamland, parkland, flourish and volley: one landing)
  hop: { code: 'SF095', gain: -3, now: 1 }, crest: { code: 'RD04', gain: -3, rate: 0.92, hit: 1 }, special: { code: 'SF110', gain: -2, now: 1 }, slamdrop: { code: 'RD10', hit: 1 },
  levelup: { code: 'SF104', duck: 6 }, trophy: { code: 'SF087', duck: 4 }, descent: { code: 'SF094', duck: 6 },
  elitefall: { code: 'SF041', rate: 0.7, gain: 2, xz: 1, fight: 1 }, bossphase: { code: 'SF075', danger: 1 }, gatefight: { code: 'SF060', danger: 1 }, gatedown: { code: 'SF076', danger: 1, duck: 6 },
  gatewake: { code: 'SF064', danger: 1 }, horde: { code: 'SF060', danger: 1, gain: 1 }, announce: { code: 'SF077', danger: 1, gain: -2 }, tollbell: { code: 'SF063', wet: 0.5 },
  reaction: { code: 'SF037', xz: 1, fight: 1 }, stopper: { code: 'SF071', rate: 0.9, gain: -2, safe: 1 }, stagger: { code: 'SF046', gain: -3, xz: 1, now: 1 }, brace: { code: 'NW03', rate: 0.85, gain: -3, xz: 1, fight: 1 }, bracebreak: { code: 'SF037', xz: 1, hit: 1 },
  surge: { code: 'SF071', rate: 1.2, gain: -3, danger: 1 }, ward: { code: 'NW03', now: 1 }, block: { code: 'NW03', gain: -5, fight: 1 }, dodge: { code: 'SF009', gain: -6, gap: 0.3, now: 1 },
  doorrise: { code: 'WP07', xz: 1, wet: 0.4 }, landmark: { code: 'WP08', xz: 1, gain: -3 }, shrineride: { code: 'SF091' }, cardlit: { code: 'SF106', gain: -4 },
  seal: { code: 'RD13', xz: 1 }, sealcrack: { code: 'SF037', gain: -4 }, sparks: { code: 'WP11', gain: -10, xz: 1, gap: 0.25, hit: 1 },
  sleeperwake: { code: 'SF069', xz: 1 }, shade: { code: 'SF056', gain: -4, xz: 1, fight: 1 }, shades: { code: 'SF056', gain: -2 }, arch: { code: 'WP08', gain: -6, rate: 0.8 },
  relic: { code: 'NW08' }, obelisk: { code: 'WP06', gain: -4 }, crate: { code: 'SF089', xz: 1 }, offer: { code: 'SF105', bus: 'ui' }, plaza: { code: 'SF062', gain: -6, wet: 0.5 },
  colosseum: { code: 'SF061', danger: 1 }, swipe: { code: 'JB01', gain: -6, fight: 1 }, rolllog: { code: 'WP03', xz: 1, hit: 1 }, stage: { code: 'MP01' },
};
const MAP_TITLE = { desert: 'MP01', ashen: 'MP02', frost: 'MP03', steppe: 'MP04', storm: 'MP05', fen: 'MP06', dawn: 'MP07', vault: 'MP08' };
// power-ups by pickup kind (sim data/powerups.js): 2 heart, 3 great heart, 4 purse, 5 lode (magnet), 6 stop (hourglass), 7 wind, 9 ward, 10 burst (seal bomb), 11 rumour; 8 drum is a timpani note
const PU = { 3: 'SF082', 4: 'SF081', 5: 'SF083', 6: 'SF085', 7: 'SF009', 9: 'NW03', 10: 'SF084', 11: 'SF115' };
const SMASH = { tree: 'WP02', rock: 'WP04', bone: 'WP04', mesa: 'WP05', pillar: 'WP05' };       // a smashed prop by kind (the builder may send it as data); a camp piece (brk 3) is a crate
const ITEMCUE = { 'slam-bell': 'IT01', 'chest-bell': 'IT02', 'chorus-horn': 'IT03', 'loop-seal': 'IT04', 'storm-jar': 'IT05', 'frost-mirror': 'IT06' };       // an item acting: itemfx or procfx with data = the item's id (data/items3.js)
const LEGEND = { 'graftwrights-needle': 'LG01', 'razor-deck': 'LG02', 'seventh-bell': 'LG04', 'spectrum-seal': 'LG05', 'riders-covenant': 'LG06', 'loop-seal': 'LG08', 'chorus-horn': 'LG12' };       // a legendary taken (item with rarity 3, data = its id): its own fanfare
// one acoustic room per map (audio.js builds the reverb from it): seconds of tail, pre-delay, brightness 0..1, send level
export const ROOMS = {
  desert: { tail: 1.1, pre: 0.012, bright: 0.75, send: 0.14 }, ashen: { tail: 1.6, pre: 0.018, bright: 0.45, send: 0.18 },
  frost: { tail: 2.6, pre: 0.03, bright: 0.9, send: 0.22 }, steppe: { tail: 0.9, pre: 0.01, bright: 0.7, send: 0.12 },
  storm: { tail: 1.8, pre: 0.02, bright: 0.85, send: 0.18 }, fen: { tail: 1.4, pre: 0.015, bright: 0.35, send: 0.2 },
  dawn: { tail: 2.0, pre: 0.025, bright: 0.8, send: 0.18 }, vault: { tail: 4.2, pre: 0.045, bright: 0.4, send: 0.3 },
};
const lc = s => String(s || '').toLowerCase();
const iid = s => lc(s).replace(/['\u2019]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');       // an item's id from its id or its name ('Slam Bell' -> 'slam-bell', "Graftwright's Needle" -> 'graftwrights-needle')
const cl = (x, a, b) => Math.max(a, Math.min(b, x));

// note samples the park moments are played with (recorded, one note each): base midi of each
export const NOTE_BASE = { NT_BELL: 72, NT_GLOCK: 79, NT_HARP: 67, NT_CHOIR: 60, NT_BRASS: 60, NT_TIMP: 45, NT_PLUCK: 60, NT_KALIMBA: 72 };
// the Epic boards' landing shimmers (CALL-38: one quiet shimmer on Epics): EP_<character>_<k>, every pitched part an octave of C6, so it tunes to any chord tone
export const EPIC_BASE = 84;
export const MOUTH_BASE = 48, MOUTH_PRE = 0.03;       // the menu mouths MO_<ID>_SHUT / _OPEN: rendered on C3 with only C and G ringing, the hit 30 ms into the file
export const MOUTHS = ["brann", "pell", "nemesh", "wend", "sorrel", "kael", "ashmaw", "ilse", "rook", "hush", "juno", "straw", "tether", "mira", "hale", "thrum", "tessa", "quill", "mossmere", "oren", "saba", "matins", "vesh", "corvin", "gloam", "senna", "doorwright", "lookingsky", "tallyman", "choir", "kinginyellow"];       // the 25 duelists, then Senna and the five Court gods (1 Dec): the four gods' files ring on C alone, the King's and Senna's on C and G
export const MOUTH_WARM = MOUTHS.flatMap(d => ['SHUT', 'OPEN'].map(p => 'MO_' + d.toUpperCase() + '_' + p));       // preload with the menus
export const mouthCode = (arg, part) => { const m = /^(?:mouth-)?([a-z]+)(?:-(?:m|e|n|in|drop))*$/.exec(String(arg || '').toLowerCase()); return m && MOUTHS.includes(m[1]) ? 'MO_' + m[1].toUpperCase() + '_' + part : null; };
export const COURT = ['doorwright', 'lookingsky', 'tallyman', 'choir', 'kinginyellow'];       // every board of a Court god is Epic
export const EPIC_ECHO = { EP_DOORWRIGHT_9: [1, -6], EP_KINGINYELLOW_7: [1, -8] };       // the Knocker: something knocks back a beat later; the Lake: your reflection a beat behind you (beats, dB)
export const epicCode = boardId => { const m = /^([a-z]+)-(\d+)$/.exec(String(boardId || '').toLowerCase()); return m && (+m[2] === 10 || COURT.includes(m[1])) ? 'EP_' + m[1].toUpperCase() + '_' + m[2] : null; };
const MAT = { stone: 'STONE', concrete: 'STONE', marble: 'STONE', rock: 'STONE', metal: 'METAL', steel: 'METAL', iron: 'METAL', rail: 'METAL', wood: 'WOOD', timber: 'WOOD', glass: 'GLASS', crystal: 'GLASS',
  ice: 'ICE', snow: 'ICE', chain: 'CHAIN', plank: 'PLANK', board: 'PLANK', gold: 'GOLD', 'gold kerb': 'GOLD', kerb: 'STONE', sand: 'STONE', mud: 'PLANK', grass: 'PLANK', ash: 'STONE', water: 'ICE' };
const mat = m => MAT[String(m || '').toLowerCase()] || (String(m || '').toUpperCase() in { STONE: 1, METAL: 1, WOOD: 1, GLASS: 1, ICE: 1, CHAIN: 1, PLANK: 1, GOLD: 1 } ? String(m).toUpperCase() : 'STONE');

// the codes the director plays in a usual run that main.js's warm-up list did not have (a code not decoded yet loses its first play): warm them with the old list,
// plus warmFor(materials) for the park materials of the map being played (about 1.8 MiB each). The story's own sounds warm themselves (audio.js musicPlan).
export const WARM = ['SF008', 'WP02', 'WP04', 'WP05', 'SF089', 'IT01', 'IT02', 'IT03', 'IT04', 'IT05', 'IT06', 'SF105', 'RD04', 'RD14', 'SF071', 'SF082', 'SF087', 'SF077', 'NW03', 'SF009', 'CH01', 'CH02', 'CH03', 'WP11', 'SF106', 'NW06', 'NW07', 'NW08', 'NW09', 'SF015',
  'NT_BELL', 'NT_GLOCK', 'NT_HARP', 'NT_CHOIR', 'NT_BRASS', 'NT_TIMP', 'NT_PLUCK', 'NT_KALIMBA', 'NT_TICK'];
export const warmFor = (materials = []) => [...WARM, ...[].concat(materials).flatMap(m => ['LD_', 'LP_', 'GL_'].map(p => p + mat(m)))];
export function createDirector(o) {
  const has = o.has || (() => true);       // has(code): the pack holds that code (audio.takes.has); without it every code is taken to exist
  const play = o.play, now = o.now, clock = o.clock || (() => null), key = o.key || (() => null);
  const lis = o.listener || (() => ({ x: 0, z: 0, rightX: 1, rightZ: 0 }));
  const S = { epic: null, epicT: -99, climb: null, hits: [], kills: [], landing: [], last: {}, slotT: {}, fireWin: [], heartT: 0, xp: { n: 0, t: -9 }, coin: { n: 0, t: -9 }, map: 'desert', streak: { n: 0, t: -9 }, braz: {}, props: {}, sandfall: null, chimeBar: -1, beacons: {}, beaconBar: -1, hoop: { n: 0, t: -9 } };
  // where a sound sits: distance falloff, pan from the camera's right, a darker filter and more room the further away
  function place(x, z, base = 0) {
    if (x == null || z == null || !isFinite(x) || !isFinite(z)) return { gain: base, pan: 0, wet: ROOMS[S.map].send, d: 0 };       // (a NaN never reaches a gain)
    const L = lis(), dx = x - L.x, dz = z - L.z, d = Math.hypot(dx, dz);
    const pan = d < 1 ? 0 : cl(((dx * (L.rightX ?? 1)) + (dz * (L.rightZ ?? 0))) / d, -1, 1) * cl(d / 6, 0, 1) * 0.75;
    const fall = d <= 7 ? 0 : -18 * Math.log10(d / 7);
    return { gain: base + Math.max(-30, fall), pan, lp: d > 12 ? cl(16000 * Math.pow(12 / d, 1.3), 900, 16000) : 0, wet: ROOMS[S.map].send + cl(d / 90, 0, 0.3), d };
  }
  const gap = (k, s) => { const t = now(); if (t - (S.last[k] ?? -99) < s) return false; S.last[k] = t; return true; };
  const drive = o.drive || (() => 0);       // 0..1, the run's modifier level: the higher it is, the tighter the fight locks to the band's grid
  // lock(t, w): the band's grid. The grid is the 16th, halved until a step is at most 0.14 s. A sound moves to the next grid point when that is at most w away,
  // else it plays now; one that comes up to 10 ms after a grid point is on it and plays at once. w = Infinity always waits for the grid.
  // How long each kind of sound may wait (timing feel, 29 Nov): the look fires on the sim event (hit flashes, numbers, rings, camera punch), so a wait is heard late.
  //   the rider's own inputs, danger tells and hurt: never (no lock)
  //   what the card itself hits (landings, slams, park lips, rails, bodies ridden through): at most 40 ms
  //   the summons' fight (attacks, hits, kills, chips): at most 80 ms at mods 0, growing to the whole step at mods 4, so the fight locks into the band as the run builds
  //   rewards and big moments, the XP and coin runs, the ride music: always on the grid
  const EPS = 0.01, HIT = 0.04, fightW = () => 0.08 + 0.06 * cl(drive(), 0, 1);
  // the band sounding at audio time T: a new set planned ahead (the clock's then, audio.js) counts from its own first downbeat, at its own tempo, rate and key
  const clockAt = (T, c = clock()) => {       // the band that will be sounding at audio time T: a planned set from its first downbeat, a key step from its line
    if (c && c.then && T >= c.then.at - 1e-4) return { startTime: c.then.at, bpm: c.then.bpm, rate: c.then.rate, bar: 0, next: c.then.at + 240 / c.then.bpm / (c.then.rate || 1), nextRate: c.then.rate, set: c.then.set, key: c.then.key };
    if (c && c.next != null && c.next > now() && c.nextRate && Math.abs(c.nextRate - (c.rate || 1)) > 1e-6 && T >= c.next - 1e-4) return { ...c, startTime: c.next, rate: c.nextRate, bar: (c.bar | 0) + 1, next: c.next + 240 / c.bpm / c.nextRate, nextRate: c.nextRate, then: undefined };
    return c; };
  const keyAt = T => { const c = clockAt(T); return c && c.key !== undefined ? c.key : key(); };
  const gstep = (c = clock()) => { if (!c) return 0; let s = 60 / c.bpm / (c.rate || 1) / 4; while (s > 0.14) s /= 2; return s; };
  const gridPt = (t, s, c) => c.startTime + Math.ceil((t - c.startTime) / s - 1e-9) * s;       // the first grid point at or after t
  const lock = (t, w = Infinity) => { const c = clockAt(t), s = gstep(c); if (!c || !s) return t; const n = gridPt(t - EPS, s, c); return n <= t || n - t > w ? t : n; };
  const onLine = t => { const c = clockAt(t), s = gstep(c); if (!c || !s) return t; const n = gridPt(t - EPS, s, c); return n <= t ? n : t; };       // the grid point a sound played at once belongs to (up to 10 ms back): a run steps on from it, so its later notes land on the grid
  const waitFor = (x, z) => place(x, z).d < 8 ? HIT : fightW();       // at the card (within 8 m) it is the card's own hit; further off it is the fight
  // a chain's later layers step on the grid, one step a layer (they were 0.12 s apart, off the grid at most tempos); the flams (+0.05 rider, +0.07 twin) stay with their layer
  const layerAt = (start, t) => { const s = gstep(), i = Math.floor(t / 0.12 + 1e-6), f = t - i * 0.12; return (i && s ? lock(start + (i - 0.5) * s) : start + i * 0.12) + f; };
  const runStep = () => { let s = gstep(); while (s && s < 0.1) s *= 2; return s; };       // a run of pickups steps at most 10 notes a second (the 16th at 96 bpm, not its 32nd)
  // the band's rate at audio time t: a planned set's own rate from its first downbeat, and a key change due on the next bar line from that line (so a note scheduled past it is pitched with the band)
  const rateAt = (t, c = clock()) => (c && c.then && t >= c.then.at - 1e-4 ? c.then.rate || 1 : c ? ((c.next != null && c.next > now() && t >= c.next - 0.002 ? c.nextRate : c.rate) || 1) : 1);
  function at(code, P, x = {}) { if (P.gain < -32) return false; return play(code, { pan: P.pan, lp: P.lp, wet: P.wet, ...x, gain: (x.gain || 0) + P.gain }); }

  // a summon attacks: its delivery and element for each layer of its chain, on the band's grid when it is near (see lock)
  function fire(x, z, slot, id) {
    const t = now(); S.fireWin = S.fireWin.filter(v => t - v < 0.25); if (S.fireWin.length >= 2) return;       // at most 3 attack sounds in any quarter second: a build reads as a rhythm, not a wall
    if (t - (S.slotT[slot] ?? -9) < 0.2) return; S.slotT[slot] = t; S.fireWin.push(t);
    let b = null; try { b = o.buildOf && o.buildOf(id); } catch (e) { b = null; } if (!b || !b.chain || !b.chain.length) { const P = place(x, z, -6); at('JB02', P, { at: lock(t, fightW()) }); return; }
    const big = b.rank ? R.rateRank[b.rank] || 0.6 : 1, P = place(x, z, -5 - Math.min(4, S.fireWin.length - 1)), start = lock(t, fightW());
    const moved = b.chain.some(L => L && L.mv), c = clockAt(start), beat = c ? 60 / c.bpm / (c.rate || 1) : 0.5, st = gstep(c) || 0.12;
    // the remade attacks (11 Dec): the carrier on the beat, the payload on the next eighth at least a quarter beat after the carrier's hit (half a beat on from a carrier on the beat:
    // the off-beat), a third and fourth layer a grid step apart after that; once the sim sends 'payload' for the later layers itself, they play when it lands and fire() plays the carrier alone
    const h0 = Math.max(start, t + 2 * MOUTH_PRE), pay = c ? c.startTime + Math.ceil((h0 + beat / 4 - c.startTime) / (beat / 2) - 1e-6) * (beat / 2) : h0 + 0.25;
    const when = s => { const f = s.t - (s.layer | 0) * 0.12; return !moved ? layerAt(start, s.t) : s.layer ? (S.payloadSeen ? null : pay + (s.layer - 1) * st + f) : start + f; };
    layers(attackSounds(b), P, big, when, slot);
  }
  function layers(list, P, big, when, slot) {
    const EL = new Set(Object.values(R.elementHit)), elOk = gap('el' + slot, 0.5);       // the element colour of a summon's attack at most twice a second, so its rhythm stays clear
    for (const s of list) { if (!s.cue || (EL.has(s.cue) && !elOk)) continue; const T = when(s); if (T == null) continue;
      if (s.tuned) { if (!kit(s.cue, now(), P, s.gainDb - 2, { hitAt: T, pri: 40 }) && s.d) at(s.d, P, { gain: s.gainDb, rate: big, at: T }); continue; }       // a move's own hit, tuned onto the chord at its hit (no rank rate: it would leave the key)
      at(s.cue, P, { gain: s.gainDb - (EL.has(s.cue) ? 3 : 0), rate: big * (s.cue.startsWith('SF') ? 1.15 : 1), at: T }); }
  }
  // 'payload' (x, z, layer, id): the sim lands a fused attack's later layer (on the off-beat): that layer's move and element, now or on the fight's grid
  function payload(x, z, layer, id) {
    S.payloadSeen = true; const k = layer | 0; if (k < 1 || !gap('payload' + k, 0.05)) return; let b = null; try { b = o.buildOf && o.buildOf(id); } catch (e) { b = null; } if (!b || !b.chain || !b.chain[k]) return;
    const T = lock(now(), fightW()), big = b.rank ? R.rateRank[b.rank] || 0.6 : 1;
    layers(attackSounds(b).filter(s => s.layer === k), place(x, z, -6), big, s => T + (s.t - k * 0.12), 'p' + k);
  }
  // the 12 reactions of light and dark (11 Dec) and the ELEM-10 chord: each element sounds its own note, counted from the band's chord stacked in thirds (Earth the root, Ice the 3rd,
  // Fire the 5th, Dark the 7th, Poison the 9th, Wind the 11th, Lightning the 13th, Light the root two octaves up), on its own instrument; a note a semitone above another sounding note
  // that is not a tone of the band's chord leans: a grid step later it steps to the nearest chord tone.
  const ELNOTE = { earth: [0, 'NT_BRASS'], ice: [2, 'NT_GLOCK'], fire: [4, 'NT_BRASS'], dark: [6, 'NT_CHOIR'], poison: [8, 'NT_PLUCK'], wind: [10, 'NT_HARP'], lightning: [12, 'NT_KALIMBA'], light: [14, 'NT_BELL'] };
  const RXNEW = { 'solar flare': ['RX_SOLAR_FLARE', 'fire', 'light'], refract: ['RX_REFRACT', 'ice', 'light'], judgement: ['RX_JUDGEMENT', 'lightning', 'light'], purge: ['RX_PURGE', 'poison', 'light'],
    aurora: ['RX_AURORA', 'wind', 'light'], gild: ['RX_GILD', 'earth', 'light'], ghostfire: ['RX_GHOSTFIRE', 'fire', 'dark'], gravefrost: ['RX_GRAVEFROST', 'ice', 'dark'],
    'black arc': ['RX_BLACK_ARC', 'lightning', 'dark'], blight: ['RX_BLIGHT', 'poison', 'dark'], shroud: ['RX_SHROUD', 'wind', 'dark'], sinkhole: ['RX_SINKHOLE', 'earth', 'dark'] };
  function elChord(els, T, P, g = -8) {
    const kT = keyAt(T), K = kT && kT.scale ? kT : K0, c = clockAt(T), deg = c ? chordAt(T, c, K) : 0, sc = K.scale, n = sc.length, st = gstep(c) || 0.12;
    const tone = j => K.root + sc[((deg + j) % n + n) % n] + 12 * Math.floor((deg + j) / n), base = near(tone(0), 55) - tone(0), H = harm(T).P;
    const ms = els.filter(e => ELNOTE[e]).map(e => [tone(ELNOTE[e][0]) + base, ELNOTE[e][1]]), pcs = [...H, ...ms.map(([m]) => ((m % 12) + 12) % 12)];
    for (const [m, v] of ms) { const p = ((m % 12) + 12) % 12; note(v, m, T, g, { bus: 'sfx', pan: P.pan });
      if (!H.includes(p) && pcs.includes((p + 11) % 12)) { let best = null; for (let d = 1; d < 7 && best == null; d++) for (const q of [m - d, m + d]) if (best == null && H.includes(((q % 12) + 12) % 12)) best = q; note(v, best, T + st, g - 2, { bus: 'sfx', pan: P.pan }); } }
  }
  function reaction(x, z, name) {
    const R2 = RXNEW[lc(name)]; if (!R2) return false; if (!gap('reaction', 0.06)) return true;
    const t = now(), P = place(x, z, -2), T = lock(t + 2 * MOUTH_PRE, fightW());       // (the file's 30 ms lead fits before T at any tuning, so its hit and the notes meet)
    if (!kit(R2[0], t, P, 0, { hitAt: T, pri: 60 })) at('SF037', P, { at: T });
    if (gap('rxchord', 0.25)) elChord([R2[1], R2[2]], T, P, P.gain - 8); return true;
  }
  // a summon arrives, evolves or fuses: its own cry if it has one, else the job voice with its element textures, sized by form or rank
  function cry(id, extra = 0, rateMul = 1, t0 = 0) {
    let m = null; try { m = o.cryOf && o.cryOf(id); } catch (e) { m = null; } if (!m) return;
    const named = CRY_BY_NAME[m.name], base = now() + t0;
    if (named) { const rate = m.secret ? R.rateSecret : m.god ? R.rateGod : m.rank ? 1 : R.rateBasic[m.tier || 2] / 1.0; play(named, { gain: extra, rate: rate * rateMul, at: base, wet: ROOMS[S.map].send + 0.1 }); return; }
    for (const c of crySounds({ job: m.job, els: m.els || [], tier: m.tier, rank: m.rank, god: m.god, secret: m.secret })) if (c.cue) play(c.cue, { gain: c.gainDb + extra, rate: c.rate * rateMul, at: base, wet: ROOMS[S.map].send + 0.1 });
  }
  // the XP ladder walks the scale of the music that is playing; coins climb a scale step a coin, one grid step at least apart
  function ladder(st, n, code, takes) {
    const t = now(); st.n = t - st.t < 0.6 ? st.n + 1 : 1; st.t = t;
    if (st.n > 8 && !gap('coinrun', 0.25)) return 0;       // after an octave of coins, at most 4 more a second
    const T = lock(Math.max(t, (S.coinAt || 0) + runStep())); if (T - t > 0.35) return 0;
    const k = keyAt(T), steps = k && k.scale ? k.scale : [0, 2, 4, 5, 7, 9, 11], i = Math.min(st.n - 1, 13), semi = steps[i % steps.length] + 12 * Math.floor(i / steps.length); S.coinAt = onLine(T); return play(code, { bus: 'pickup', rate: Math.pow(2, semi / 12), keep: true, take: takes, at: T });
  }
  // ---- park and world-duel moments: built from single recorded notes, chosen from the chord the band is playing, placed on its grid
  const K0 = { root: 50, scale: [0, 2, 3, 5, 7, 9, 10] };
  function chord(T = now()) { const kT = keyAt(T), K = kT && kT.scale ? kT : K0, c = clockAt(T), deg = c ? chordAt(T, c, K) : 0, sc = K.scale, n = sc.length;
    const tone = j => K.root + sc[((deg + j) % n + n) % n] + 12 * Math.floor((deg + j) / n); return { K, c, ext: [0, 2, 4, 7, 9, 11, 14].map(tone) }; }
  const near = (m, reg) => { while (m < reg - 6) m += 12; while (m > reg + 6) m -= 12; return m; };
  function grid(div = 4, t = now()) { const c = clockAt(t + 0.01); if (!c) return { t0: t + 0.02, step: 0.125 }; const s = 60 / c.bpm / (c.rate || 1) / div, n = c.startTime + Math.ceil((t + 0.01 - c.startTime) / s) * s; return { t0: n, step: s }; }
  function note(code, midi, at_, gain = 0, x = {}) { return play(code, { rate: Math.pow(2, (midi - (NOTE_BASE[code] ?? (code.startsWith('EP_') ? EPIC_BASE : code.startsWith('MO_') ? MOUTH_BASE : 60))) / 12) * rateAt(at_ ?? now()), at: at_, gain, bus: x.bus || 'pickup', wet: x.wet ?? ROOMS[S.map].send + 0.12, pan: x.pan, duck: x.duck, pri: x.pri, hush: x.hush, holdSet: x.holdSet }); }
  const grinds = {};
  function grind(material, on, speed = 0.5, id = 0) {
    const M = mat(material), k = id + ':' + M;
    if (!on) { for (const g of Object.keys(grinds)) if (g.startsWith(id + ':')) { grinds[g].h && grinds[g].h.stop(); delete grinds[g]; } return; }
    const ch = chord(), m = near(ch.ext[0], 60), c = clock(), rate = Math.pow(2, (m - 60) / 12) * (c ? c.rate || 1 : 1), gain = -10 + 6 * cl(speed, 0, 1);
    if (!grinds[k]) { for (const g of Object.keys(grinds)) if (g.startsWith(id + ':')) { grinds[g].h && grinds[g].h.stop(); delete grinds[g]; } grinds[k] = { h: o.loop ? o.loop('GL_' + M, { rate, gain }) : null, m }; }
    else if (grinds[k].h) { grinds[k].h.set(rate, gain); grinds[k].m = m; }
  }
  // ---- a map's story in sound. ctx.story (music-context.js) says where the map's bell rings and where the fifth, the silence, falls. The desert's cast:
  // the Grave Herald carries the bell (the music's bell turns out to have been him), the Stone Arbiter's first footstep is the fifth, the Seal Shrine sings,
  // every set of five plays four tones and a rest, the lit braziers are heard from far off, the evening's eclipse is a whole bar of silence with a low choir going in,
  // and the elites and rivals each have a sound of their own.
  const TOLL_BASE = 50;       // NT_TOLL is the music's own church bell, recorded on D3
  const storyCtx = (t = now()) => { const k = keyAt(t); return k && k.story ? k : null; };       // the story of the band sounding at t: through a change of time of day the old stage's bell rings at its own pitch until the new one's downbeat
  function toll(t, P, g = 0, mute = false, c = clock()) { const K = storyCtx(t); if (!K) return false; return play('NT_TOLL', { at: t, rate: Math.pow(2, (K.story.bellMidi - TOLL_BASE) / 12) * rateAt(t, c), gain: (P ? P.gain : -2) + g, pan: P ? P.pan : 0, lp: P ? P.lp : 0, wet: (P ? P.wet : ROOMS[S.map].send) + 0.15, pri: 85, bus: 'sfx', muteBell: mute }); }       // the Herald is a threat: his bell rides the battle slider
  const reach = (x, z, base) => { const P = place(x, z, base); if (P.d > 7) P.gain = base - 11 * Math.log10(P.d / 7); return P; };       // a sound that carries a long way
  function storyEvent(type, a, b, c, data) {
    const K = storyCtx(), cl0 = clock(), beatS = cl0 ? 60 / cl0.bpm / (cl0.rate || 1) : 0.6;
    switch (type) {
      case 'announce': if (K && S.map === 'desert' && data === 'elite' && /_morning_$/.test(K.stage || '') && typeof b === 'number') toll(grid(1).t0, reach(b, c, -6)); return false;       // (i, x, z, role): the Grave Herald's bell from where he will walk in; the generic warning still plays
      case 'gatefight': {
        if (!K || S.map !== 'desert') return false;
        const tb = cl0 ? nextBar(now() + 0.05, cl0.startTime, cl0.bpm, cl0.rate) : now() + 0.1, tf = tb + 4 * beatS;      // the bell four times on the beats of the next bar (the music's own bell leaves that bar to him) ...
        const c1 = cl0 && { ...cl0, next: null };       // the footstep's hold keeps the band's rate through this bar (a key step set for its line is called off), so the tolls stay at it
        for (let i = 0; i < 4; i++) toll(tb + i * beatS, null, i === 3 ? 1 : 0, i === 0, c1);
        play('SF066', { at: tf, rate: 0.55, gain: 4, pri: 99, hush: beatS, holdSet: true, force: true }); play('RD10', { at: tf, rate: 0.5, gain: 1, pri: 98, force: true }); play('WP04', { at: tf + 0.03, rate: 0.7, gain: -2, pri: 97, bus: 'sfx', force: true });       // ... and on the fifth beat, where the silence should be, its first footstep; the boss music starts after it
        return true;
      }
      case 'eclipse': {          // the evening's eclipse (the look sends it once a stage, at its own moment: desert-look.json says the first fifth after 9:00, so send it at 9:00): the band's first fifth
        // from then (within one loop) is a whole bar of silence on every difficulty, the stars come out, and a low choir (the key's root and fifth, an octave under the bell) swells in
        // through the last beats before it, holds in the silence and leads on into the Twin Jackal Idols. Black sun, near silence: the choir is the only voice, the world dips with the band.
        // The game reads the director's clock, never its own numbers: SD.eclipse() says how far off the silence is and how long it lasts (see eclipseNow).
        const cE = cl0 && cl0.then ? (String(cl0.then.set || '').startsWith('stage:') ? clockAt(cl0.then.at, cl0) : null) : cl0;       // a set planned ahead: the stage music coming back (a boss died) takes it on its own fifth; a boss or Overtime on the way takes none
        if (!K || !cE || !String(cE.set || 'stage:').startsWith('stage:') || !gap('eclipse', 60)) return true; const ST = storyTimes(now() + 0.6, cE, K, 1);
        if (ST.fifth != null) S.ecl = { f: ST.fifth, set: cE.set, bt: ST.beat || beatS, tries: 0 };       // waits in storyFrame until the fifth is near: the band's clock can move (a key lift) and a boss can come first
        return true;
      }
      case 'shrinering': {       // the Seal Shrine's gold ring: one note in key, a scale step higher for each part of the ring you hold
        const k = cl(a | 0, 0, 7), on = b !== false && b !== 0, Kk = keyAt(now()), sc = Kk && Kk.scale ? Kk.scale : [0, 2, 3, 5, 7, 8, 10];
        if (!on) { if (S.ring) { S.ring.h && S.ring.h.stop(0.25); S.ring = null; } return true; }
        const m = near(Kk ? Kk.root : 50, 62) + sc[k % sc.length] + 12 * Math.floor(k / sc.length), rate = Math.pow(2, (m - 60) / 12) * (cl0 ? cl0.rate || 1 : 1), gain = -9 + 5 * cl(typeof c === 'number' ? c : 0.5, 0, 1);
        if (!S.ring) S.ring = { h: o.loop ? o.loop('GL_GOLD', { rate, gain }) : null, k: -1 }; else if (S.ring.h) S.ring.h.set(rate, gain);
        if (S.ring.k !== k) { S.ring.k = k; const G = grid(2); note('NT_CHOIR', m, G.t0, -8); }       // each new part sings its step, on the band's 8th
        return true;
      }
      case 'fivepass': {         // a set of five with one missing (obelisks, columns, card groups): four tones and a rest as you ride past it, so the missing one is heard as well as seen
        if (!gap('five', 2.5)) return true; const P = place(a, b, -3), G = grid(1), st = G.step > 0.24 ? G.step / 2 : G.step, miss = cl(c | 0, 0, 4), X = chord(G.t0).ext;       // from a beat, so even a missing first one is heard as a rest
        for (let i = 0; i < 5; i++) if (i !== miss) note('NT_BELL', near(X[0], 72) + (X[i % 3] - X[0]) + 12 * Math.floor(i / 3), G.t0 + i * st, P.gain - 3, { pan: P.pan });
        return true;
      }
      case 'brazier': {          // the lit braziers: their fire carries a long way, so you can find one by ear (the loop sits at the nearest lit one)
        const off = b === false || c === false || c === 0, B = S.braz;
        if (off) { if (typeof a === 'number' && typeof b === 'number') delete B[Math.round(a) + ',' + Math.round(b)]; else for (const k in B) delete B[k]; }
        else if (typeof a === 'number' && typeof b === 'number') B[Math.round(a) + ',' + Math.round(b)] = { x: a, z: b };
        if (!Object.keys(B).length) { if (S.brazier) { S.brazier.h && S.brazier.h.stop(0.5); S.brazier = null; } return true; }
        if (!S.brazier && o.loop) S.brazier = { h: o.loop('WP_BRAZIER', { gain: -40, pan: 0.001, bus: 'sfx' }) };
        return true;
      }
      case 'wardenstep': {       // the Sealed Warden: slow, heavy steps that walk on the band's beats
        if (!gap('wstep', 0.45)) return true; const P = place(a, b, 0), G = grid(1), T = G.t0 - now() < 0.2 ? G.t0 : lock(now(), HIT);
        at('SF002', P, { rate: 0.5, gain: 3, at: T }); at('RD10', P, { rate: 0.42, gain: -9, at: T }); return true;
      }
      case 'wardenslam': { const P = place(a, b, 2), G = grid(1), T = G.t0 - now() < 0.18 ? G.t0 : lock(now(), HIT); at('SF066', P, { at: T, danger: 1, pri: 95 }); at('SF062', P, { at: T, gain: -10, rate: 0.7 }); return true; }       // the shield slam on the beat when the beat is close
      case 'idolcall': {         // the Twin Jackal Idols: two voices, teal high and crimson low; one calls, the other answers two beats later. When one is hurt they swap
        if (now() - (S.last.idol ?? -99) > 20) { S.idolSwap = false; S.idolHurt = -1; }       // a new fight starts as they were made
        if (!gap('idol', 1.4)) return true; const w = (cl(a | 0, 0, 1) ^ (S.idolSwap ? 1 : 0)), P = place(b, c, 0), G = grid(1);
        at('SF067', P, { rate: w ? 0.84 : 1.26, at: G.t0 }); at('SF067', P, { rate: w ? 1.26 : 0.84, gain: -3, at: G.t0 + 2 * G.step }); return true;
      }
      case 'idolhurt': { const w = cl(a | 0, 0, 1); if (S.idolHurt !== w) { S.idolHurt = w; S.idolSwap = !S.idolSwap; } return true; }       // (which): the other one being hurt swaps them; the same one again changes nothing
      case 'rivalcall': {        // a rival's own sound under the call: Brann the Golem Smith strikes an anvil, heavy and slow; Pell the Card Sharp shuffles and flips a coin
        const id = lc(data); if (id === 'brann') { const t0 = grid(1 / 4).t0; for (let i = 0; i < 2; i++) play('SF092', { at: t0 + i * 2 * beatS, rate: 0.7, gain: -2 }); }
        else if (id === 'pell') { const G = grid(4); for (let i = 0; i < 6; i++) play('SF105', { at: G.t0 + i * G.step, gain: -8 + i, rate: 1 + i * 0.03 }); play('SF081', { at: G.t0 + 8 * G.step, rate: 1.2, gain: -2, bus: 'pickup' }); }
        return false;            // the generic rival call plays too
      }
      case 'rivalfuse': case 'rivalraise': {     // Brann fuses (a forge swell), Pell raises the stakes (a riser): each ends exactly on a bar line
        const r = type === 'rivalfuse' ? 1.0 : 1.4, dur = 4 / r, ce = clockAt(now() + dur, cl0), end = ce ? nextBar(now() + dur, ce.startTime, ce.bpm, ce.rate) : now() + dur, st = Math.max(now(), end - dur);
        const cA = clockAt(end + 1e-3, cl0), bA = cA ? 60 / cA.bpm / (cA.rate || 1) : beatS;       // the anvils step on the band that plays from the end (a key step or a new set can start on that line)
        play('SF074', { at: st, rate: r, gain: -4 }); if (type === 'rivalfuse') { for (let i = 0; i < 3; i++) play('SF092', { at: end + i * bA / 2, rate: 0.62, gain: -1 - i }); note('NT_BRASS', near(chord(end).ext[0], 48), end, -4); } else play('SF081', { at: end, rate: 1.3, gain: -1, bus: 'pickup' });
        return true;
      }
    }
    return false;
  }
  // the eclipse, once its fifth is near (about 4.5 s, so a boss called from then on waits for the silence's end): the choir going in, the bar's stop and the swell after it
  function eclipseFrame(t, K) {
    const E = S.ecl, c0 = clock(); if (!E) return; const c = c0 && clockAt(E.f, c0); if (!K || !c || c.set !== E.set || (c0.then && c0.then.set !== E.set)) { S.ecl = null; return; }       // the band at the fifth: the stage music changed first, or another set is planned (a boss): under a boss's music the sky goes dark alone
    const ST = storyTimes(t + 0.6, c, K, 1), f = ST.fifth, bt = ST.beat || E.bt; if (f == null) return;       // the same lead as the event: a fifth closer than 0.6 s is left for the next loop's
    if (f > E.f + 2 * bt && t + 0.6 >= E.f) { if (++E.tries > 1) { S.ecl = null; return; } }       // its fifth went by unheard (a pause or an offer): the next loop's fifth takes it, once
    E.f = f; E.bt = bt; if (S.quietOn || f - t > 4.5) return;
    S.ecl = null; S.eclOn = { f, bt };
    const root = near(K.root, 50), q = { bus: 'music', wet: 0.42, pri: 95 }, t1 = t + 0.01;
    if (f - 2 * bt > t1) note('NT_CHOIR', root + 7, f - 2 * bt, -24, q); if (f - bt > t1) note('NT_CHOIR', root, f - bt, -20, q);       // going in: the fifth, falling to the root (the choir's notes stay within a tenth of where they were sung)
    note('NT_CHOIR', root, f, -15, { ...q, hush: 4 * bt, holdSet: true }); note('NT_CHOIR', root + 7, f, -17, q);       // the silence: root and fifth held through the bar (the root's note carries the bar's stop, and a boss arriving now comes in after it, out of the swell)
    note('NT_CHOIR', root, f + 4 * bt, -14, q); note('NT_CHOIR', root + 7, f + 4 * bt, -16, q); note('NT_CHOIR', root + 12, f + 4 * bt, -19, q);       // the band breathes back in under the swell, which carries on toward the Idols
  }
  // for the look: { in, len, sure } in seconds (in: until the silence starts, negative while it lasts; sure: its notes are already set), or null when no eclipse is coming
  function eclipseNow() {
    const t = now(), E = S.eclOn || S.ecl; if (!E) return null; const len = 4 * E.bt;
    if (t > E.f + len) { if (E === S.eclOn) S.eclOn = null; return null; }
    return { in: E.f - t, len, sure: E === S.eclOn };
  }
  function storyFrame(t) {
    const K = storyCtx(); if (S.ecl) eclipseFrame(t, K);
    const H = K && o.herald ? o.herald() : null;       // the Grave Herald on the field: the map's bell rings from him, on the music's bell beats (audio.js mutes the music's own bell)
    if (H && clock()) { const ST = storyTimes(t, clock(), K, 0); for (const tb of ST.bells) if (tb - t < 0.25 && tb > (S.heraldLast || 0) + 0.05) { S.heraldLast = tb; toll(tb, reach(H.x, H.z, 2)); } }
    if (S.portal && !S.portal.h && S.portal.openAt != null && t >= S.portal.openAt - 0.02 && o.loop && has('PT_DESERT_HUM')) S.portal.h = o.loop('PT_DESERT_HUM', { gain: -44, pan: 0.001, bus: 'sfx' });       // it hums from the moment it opens
    if (S.portal && S.portal.h) { const P = reach(S.portal.x, S.portal.z, -6); S.portal.h.set(null, Math.max(-44, P.gain - 4)); S.portal.h.pan && S.portal.h.pan(P.pan); }       // the open arena portal hums where it stands
    propFrame(t);
    if (S.brazier && S.brazier.h) { let best = null, bd = 1e9; for (const k in S.braz) { const q = S.braz[k], P = reach(q.x, q.z, -8); if (P.d < bd) { bd = P.d; best = P; } }
      if (best) { S.brazier.h.set(null, Math.max(-42, best.gain)); S.brazier.h.pan && S.brazier.h.pan(best.pan); } }
  }
  function parkEvent(type, a, b, c, data) {
    const ch = chord(), X = ch.ext, up = (i, R) => near(X[0], R) + (X[i % 3] - X[0]) + 12 * Math.floor(i / 3);       // chord tones rising from the root, in a register
    switch (type) {
      case 'parkenter': { const G = grid(4); for (let i = 0; i < 4; i++) { const T = G.t0 + i * G.step; note('NT_HARP', ctone(i, 67, T), T, -6); } note('NT_CHOIR', ctone(0, 60, G.t0), G.t0, -14); return true; }       // each note a tone of the chord sounding when it plays
      case 'goalstart': { const G = grid(2); note('NT_BELL', up(2, 72), G.t0, -6); note('NT_BELL', up(0, 72) + 12, G.t0 + G.step, -4); return true; }
      case 'goaltick': { const G = grid(1), n = cl(a | 0, 1, 5); play('NT_TICK', { at: G.t0, gain: -8 + (n <= 2 ? 3 : 0), bus: 'ui' }); if (n <= 3) note('NT_GLOCK', up(4 - n, 79), G.t0, -10); return true; }
      case 'medal': { const tier = cl(a | 0, 1, 3), G = grid(4), n = [0, 3, 5, 7][tier];
        for (let i = 0; i < n; i++) note('NT_BELL', up(i, 72), G.t0 + i * G.step, -4 + i * 0.3, { duck: i === 0 ? 3 : 0 });
        if (tier >= 2) for (let i = 0; i < 3; i++) note('NT_GLOCK', up(i, 79) + 12, G.t0 + (n + i) * G.step, -9);
        if (tier >= 3) { for (let i = 0; i < 3; i++) note('NT_CHOIR', up(i, 62), G.t0 + n * G.step, -10); note('NT_BRASS', up(0, 60), G.t0 + n * G.step, -6); note('NT_TIMP', up(0, 45), G.t0 + n * G.step, -4); }
        return true; }
      case 'goalfail': { const G = grid(2); note('NT_HARP', up(2, 67), G.t0, -10); note('NT_HARP', up(0, 67), G.t0 + G.step, -11); note('NT_TIMP', up(0, 45), G.t0 + G.step, -12); return true; }
      case 'letter': { const G = grid(4); note('NT_GLOCK', up(cl(a | 0, 0, 4), 79), G.t0, -6); return true; }
      case 'gapclear': { const G = grid(4); note('NT_HARP', up(2, 67), G.t0, -7); note('NT_HARP', up(0, 67) + 12, G.t0 + G.step, -6); play('RD08', { gain: -8, at: G.t0 }); return true; }
      case 'hiddengap': { const G = grid(2); for (let i = 0; i < 3; i++) note('NT_CHOIR', up(i, 62), G.t0, -9, { duck: i === 0 ? 4 : 0 }); for (let i = 0; i < 7; i++) note('NT_GLOCK', up(i, 79), G.t0 + i * G.step / 2, -10 + i * 0.5); return true; }
      case 'vendorwake': play('SF097', { gain: -4, ...place(a, b), at: grid(4).t0 }); return true;
      case 'rivalseen': { const P = place(typeof a === 'number' ? a : null, b, -4); at('RV01', P); return true; }
      case 'rivalcall': { const G = grid(1); play('RV03', { danger: 1 }); note('NT_BRASS', up(0, 60), G.t0, -6); note('NT_BRASS', up(2, 60), G.t0 + G.step / 2, -7); note('NT_TIMP', up(0, 45), G.t0, -6); return true; }       // the call is a danger tell and plays at once; the band answers on the next beat
      case 'duelwin': { const G = grid(4); play('RV14', { at: G.t0, gain: -2 }); for (let i = 0; i < 5; i++) note('NT_BRASS', up(i, 60), G.t0 + i * G.step, -6); for (let i = 0; i < 3; i++) note('NT_BELL', up(i, 72) + 12, G.t0 + 5 * G.step, -6); note('NT_TIMP', up(0, 45), G.t0 + 5 * G.step, -3); return true; }
      case 'duellose': { const G = grid(2); play('RV13', { at: G.t0, gain: -2 }); note('NT_TIMP', up(0, 45), G.t0, -4); note('NT_HARP', up(2, 67), G.t0 + G.step, -10); note('NT_HARP', up(0, 67), G.t0 + 2 * G.step, -11); return true; }
      case 'liptrick': { at('LP_' + mat(a), place(b, c, -3), { at: lock(now(), HIT) }); return true; }
      case 'grindloop': grind(a, b !== false && b !== 0, typeof c === 'number' ? c : 0.5, data || 0); return true;
    }
    return false;
  }
  // ---- riding, in music (fun pass, 29 Nov). What the rider does is answered by ONE note (two or three for the big moments), taken from the chord the band plays at the instant
  // the note sounds (chordAt at that time, not at the event), on the band's grid, never two ride notes on one step. Roles: PLUCK a flip, HARP a grab and a lost line, KALIMBA the
  // bowl line's ladder, GLOCK a glint (a perfect pop, a close call), BELL the ladder's top and a line's cadence. The bodies stay (pop, whoosh, one landing, slam).
  const AIR = { Impossible: 'NT_PLUCK', Heelflip: 'NT_PLUCK', 'Pop Shuvit': 'NT_PLUCK', Kickflip: 'NT_PLUCK', 'Double Flip': 'NT_PLUCK', Nosegrab: 'NT_HARP', Indy: 'NT_HARP', Method: 'NT_HARP', Melon: 'NT_HARP' };
  const FLIP = /flip|shuvit|impossible/i;
  const AUTO = { 'Lip Air': 1, 'Big Air': 1, 'Crest Launch': 1, Vert: 1, Quarter: 1 };       // what the ground does for the rider (sim ride.js AUTO): never a link's own trick
  const RG = { rung: -9, echo: -9, tick: -15, top: -12, pluck: -16, harp: -14, glint: -15, close: -17, cad: -10, bell: -12, sigh: -12 };       // dB on the pickup bus (the park moments sit at -4 to -10)
  const RS = { f: 0, air: { n: 0, last: null }, q: [], own: [], last: [], rep: 0, sig: '', est: 0, line: null, flow: 1, flowWas: 1, dropF: -1, landF: -1, lineF: -1, parkF: -1, bailF: -1, end: null, ans: -1, n: 0, taken: [] };
  const pcOf = m => ((Math.round(m) % 12) + 12) % 12;
  function harm(T) {       // the chord at audio time T: its pitch classes P (root, third, fifth), the key's S, and which notes are safe: a chord tone, or a key note a semitone from none of them
    const kT = keyAt(T), K = kT && kT.scale ? kT : K0, c = clockAt(T), deg = c ? chordAt(T, c, K) : 0, sc = K.scale, n = sc.length, P = [0, 2, 4].map(j => (K.root + sc[(deg + j) % n]) % 12), S2 = sc.map(s => (K.root + s) % 12);
    const rub = q => P.some(p => { const d = ((q - p) % 12 + 12) % 12; return d === 1 || d === 11; });
    return { K, P, S: S2, rub, tone: q => P.includes(q), safe: q => P.includes(q) || (S2.includes(q) && !rub(q)) };
  }
  const above = (m, ok) => { for (let x = Math.round(m) + 1; x <= m + 12; x++) if (ok(pcOf(x))) return x; return Math.round(m) + 12; };
  const below = (m, ok) => { for (let x = Math.round(m) - 1; x >= m - 12; x--) if (ok(pcOf(x))) return x; return Math.round(m) - 12; };
  const atOrBelow = (m, ok) => (ok(pcOf(m)) ? Math.round(m) : below(m, ok));
  function slot(t = now()) { const t1 = Math.max(t, now() + 0.008), pt = x => { const c = clockAt(x), s = gstep(c); return { T: gridPt(x, s, c), s }; }; if (!gstep(clockAt(t1))) return t1; RS.taken = RS.taken.filter(x => x > now() - 0.5); let g = pt(t1); for (let k = 0; k < 8 && RS.taken.some(x => Math.abs(x - g.T) < g.s * 0.5); k++) g = pt(g.T + g.s * 0.5); return g.T; }       // the band's next grid step (always ahead of the audio clock) no other ride note has taken
  function rn(code, m, T, gain) { RS.taken.push(T); RS.n++; return note(code, m, T, gain); }
  // the bowl line (sim ride.js: a clean landing back down a park wall is a link; a link whose trick differs from the link before raises the pay a step, 10 steps at most; a repeat
  // holds it; an air with no trick of the rider's own keeps the line and pays nothing). The KALIMBA climbs to the next safe note above its highest rung for each step won, holds
  // on a repeat (1.5 dB softer for each repeat in a row, down to -6: the line loses interest), ticks on an empty air; from mods 3 each rung has a soft echo a dotted 8th later
  // (only when it still fits the chord then). At the big multipliers (steps 4, 7 and 10, and every step won at the top) the rung resolves: it climbs to the key's home note
  // (the chord's root when the chord does not hold it) and a BELL rings with it; the first time the top is reached a bell also rings home an octave up.
  function lineLink(n, up, upTop) {
    const T = slot(), H = harm(T); if (n <= 1 || !RS.line) RS.line = { up: 0, m: null, peak: null, top: false };
    const L = RS.line, won = up > L.up, own = RS.own.length > 0 || won, top = up >= upTop, big = won && L.m != null && (top || (up >= 4 && (up - 1) % 3 === 0)); L.up = Math.max(L.up, up); RS.lineF = RS.f; RS.last = RS.own; RS.own = [];
    if (!own) { play('NT_TICKLO', { at: T, gain: RG.tick, bus: 'pickup' }); RS.taken.push(T); RS.n++; return; }       // the line lives, nothing won
    RS.rep = won || L.m == null ? 0 : RS.rep + 1; const g = RG.rung - Math.min(6, 1.5 * RS.rep);
    let m;
    if (L.m == null) { m = near(H.P[0], 64); if (m < 60) m += 12; }       // the first rung: the chord's root, in the kalimba's low octave (60 to 70)
    else if (won) { const home = pcOf(H.K.root), ok = big ? (H.tone(home) ? q => q === home : q => q === H.P[0]) : H.safe; m = above(L.peak, ok); if (m > 91) m = atOrBelow(L.peak, ok); }       // a step won: strictly above the highest rung (at the ceiling it holds); a big one lands home
    else m = atOrBelow(L.m, H.safe);       // a repeat: the same note, or the nearest safe one under it (never up: nothing was won)
    L.m = m; L.peak = Math.max(L.peak ?? m, m);
    rn('NT_KALIMBA', m, T, g);
    if (drive() >= 0.75 && gstep()) { const cT = clockAt(T), Te = T + 3 * 60 / cT.bpm / (cT.rate || 1) / 4; if (harm(Te).safe(pcOf(m)) && !RS.taken.some(x => Math.abs(x - Te) < 0.02)) rn('NT_KALIMBA', m, Te, g + RG.echo); }       // the hot run's line sings back
    if (big) rn('NT_BELL', m, T, RG.top);
    if (top) { const G = grid(2, T);
      if (!L.top) { L.top = true; const T2 = G.t0, H2 = harm(T2), home = pcOf(H2.K.root); rn('NT_BELL', H2.tone(home) ? above(m, q => q === home) : above(m, H2.tone), T2, RG.top + 1); } }       // the top: home an octave up when the chord holds it
  }
  // a line that ended clean (the timer, or a landing out of the bowl): 5 then 1 of the key, the 1 on the next half bar (within about 2.6 s) whose chord holds it, else on that chord's root
  function cadence(n) {
    const c = clock(), G = grid(2), kG = keyAt(G.t0), K = kG && kG.scale ? kG : K0, home = pcOf(K.root); let T1 = G.t0 + G.step;
    const half = x => { const cx = clockAt(x), hf = 120 / cx.bpm / (cx.rate || 1); return cx.startTime + Math.ceil((x - cx.startTime) / hf - 1e-6) * hf; };       // the first half bar at or after x
    if (c) { let h = half(now() + 1.5 * G.step); T1 = h; for (let k = 0; k < 3 && h - now() < 2.6; k++, h = half(h + 1e-3)) if (harm(h).tone(home)) { T1 = h; break; } }
    const cT = clockAt(T1 - 1e-3), H1 = harm(T1), one = near(H1.tone(home) ? home : H1.P[0], 70), T0 = cT ? T1 - 30 / cT.bpm / (cT.rate || 1) : T1 - G.step, five = atOrBelow(one - 5, harm(T0).safe);       // the five an eighth before the one, on the band sounding then
    rn('NT_HARP', five, T0, RG.cad - 1.5); rn('NT_HARP', one, T1, RG.cad); if (n >= 6) rn('NT_BELL', near(pcOf(one), 74), T1, RG.bell + Math.min(3, (n - 6) * 0.6));
  }
  // a bail that broke a line of 2 or more, when no Flow step was lost (the gear-drop sting speaks then): a soft falling minor third from where the ladder stood, both notes chord
  // tones (every triad holds one: the fifth to the third of a major chord, the third to the root of a minor one); if the chord changes under the second note and has none, silence
  function sigh(L) {
    const T = slot(), H = harm(T), T2 = T + grid(2, T).step, H2 = harm(T2), from = L && L.m != null ? near(L.m, 70) : near(H.P[2], 70);
    let m1 = null; for (const ok of [H2.tone, H2.safe]) for (let x = Math.round(from); m1 == null && x > from - 12; x--) if (H.tone(pcOf(x)) && ok(pcOf(x - 3))) m1 = x;
    if (m1 == null) return; rn('NT_HARP', m1, T, RG.sigh); rn('NT_HARP', m1 - 3, T2, RG.sigh - 1.5);
  }
  // a trick of the rider's own in the air: its family's instrument, the chord's root and then the next safe note up for each new trick in that air (3 an air at most)
  function airNote(name) {
    const code = AIR[name]; if (!code || RS.air.n >= 3) return; const T = slot(), H = harm(T), m = RS.air.last == null ? near(H.P[0], code === 'NT_PLUCK' ? 60 : 64) : above(RS.air.last, H.safe);
    const fade = RS.last.includes(name) ? Math.min(6, 1.5 * (RS.rep + 1)) : 0;       // the same trick as the last link: as soft as that repeat will be
    RS.air.n++; RS.air.last = m; rn(code, m, T, (code === 'NT_PLUCK' ? RG.pluck : RG.harp) - fade);
  }
  // a glint: a short high glockenspiel note of the chord (the fifth for a perfect pop, the third for a close call)
  function glint(i, gain) { const T = slot(), H = harm(T); rn('NT_GLOCK', near(H.P[i], 86), T, gain); }
  // RD08, the combo-bank chime, is a recorded C major triad (C5 G5 C6 E6, E6 the loudest). audio.js lifts its G to the tonic, which leaves a partial out of the key in 17 of 24 stage
  // keys and a semitone rub on the chord in 74% of half bars. Here it moves instead onto a major triad of the key with no rub on the chord sounding then (the chord itself when it is
  // major), within a tritone of where it was recorded; if none fits (18% of chords), a bell on the chord's root plays the bank instead.
  function chime(T, gain, lift = 0) {
    const H = harm(T), kT = keyAt(T); RS.taken.push(T); if (!kT || !kT.scale) return play('RD08', { gain, at: T, rate: Math.pow(2, lift / 12) });
    let best = null, bs = -99;
    for (let t = lift - 6; t <= lift + 6; t++) { const r = ((t % 12) + 12) % 12, tri = [r, (r + 4) % 12, (r + 7) % 12]; if (!tri.every(q => H.S.includes(q)) || tri.some(q => !H.P.includes(q) && H.rub(q))) continue;
      const sc = 10 * tri.filter(q => H.P.includes(q)).length - Math.abs(t - lift); if (sc > bs) { bs = sc; best = t; } }
    if (best == null) return note('NT_BELL', near(H.P[0], 76), T, gain - 3);
    return play('RD08', { gain, at: T, rate: Math.pow(2, best / 12) / (pitchRate('RD08', H.K) || 1) });       // audio.js then keeps this pitch (its G is a key note) and adds the band's lift
  }
  // RD14, the summons answering a landed trick, is a recorded open fifth (G5 D6): set on the chord sounding then (its root and fifth; on a diminished chord its third and the
  // fifth above that when it is a safe key note, else not at all), on the step after the rider's own note, so the rider calls and the summons answer (at most once in half a second)
  function answer(T) {
    const H = harm(T), kT = keyAt(T); if (!kT || !kT.scale) return play('RD14', { gain: -4, at: T });
    let r = H.P[0]; if ((H.P[2] - H.P[0] + 12) % 12 !== 7) { if (H.safe((H.P[1] + 7) % 12)) r = H.P[1]; else return false; }
    RS.taken.push(T); return play('RD14', { gain: -4, at: T, rate: Math.pow(2, (near(r, 79) - 79) / 12) / (pitchRate('RD14', H.K) || 1) });       // its G on r, its D on r's fifth (a key note, which audio.js keeps)
  }
  // Flow up: RD09's own take for the step (they rise), set on the chord: x2 the root, x3 its third, x4 its fifth, x5 the root an octave up
  function flowUp(step) {
    const k = cl(step - 2, 0, 3), file = 'RD09_' + (k + 1), base = PITCHED[file], T = slot(), H = harm(T), r = near(H.P[0], 72), m = r + ((H.P[k % 3] - H.P[0] + 12) % 12) + 12 * Math.floor(k / 3);
    RS.taken.push(T); RS.n++; play('RD09', { take: k + 1, at: T, rate: base == null || !keyAt(T) ? 1 : Math.pow(2, (m - base) / 12) / (pitchRate(file, H.K) || 1) });
  }
  // the marks every ride event leaves for this frame (the events of one sim step come in one drain: a landing's tricks, park landing, line, flourish, slam, bank, land)
  function rideMark(type) {
    if (type === 'land' || type === 'parkland' || type === 'line' || type === 'bail' || type === 'bailed') { RS.landF = RS.f; RS.air = { n: 0, last: null }; }
    if (type === 'parkland') RS.parkF = RS.f; if (type === 'bail' || type === 'bailed') RS.bailF = RS.f;
    if (type === 'ollie' || type === 'lipair' || type === 'grind') RS.air = { n: 0, last: null };
  }
  function rideEvent(type, a, b, c, data) {
    switch (type) {
      case 'trick': { const nm = String(data || ''); if (!AUTO[nm]) RS.own.push(nm);
        if (FLIP.test(nm)) play('RD12', { gain: -3 });       // the flip's whoosh at once (the rider's own move); its note waits for the grid
        if (AIR[nm]) RS.q.push(nm); else if (nm === 'Close Call' && gap('closecall', 0.6)) glint(1, RG.close);
        return true; }
      case 'perfectpop': play('RD04', { gain: -3 }); glint(2, RG.glint); return true;       // the pop's chime with the pop (the rider's own move), its glint on the grid
      case 'dodge': if (gap('dodgeglint', 2)) glint(1, RG.close); return false;       // a hit slipped by on i-frames: a glint (at most one in 2 s), and the dash whoosh below
      case 'line': { const n = a || (data | 0); let up = b | 0;       // main.js: SD.event('line', links, r.chainUp, BOWL.chainMax + 1); sent as the sim's g.event, the links come in data and the director counts the steps
        if (!a) { const sig = RS.own.join('+'); if (sig && sig !== RS.sig) RS.est++; if (sig) RS.sig = sig; up = RS.est; }
        lineLink(n, up, c || 11); return true; }
      case 'lineend': RS.end = { n: a || (data | 0), f: RS.f, L: RS.line }; RS.line = null; RS.est = 0; RS.sig = ''; return true;
      case 'bailed': return true;       // (the bail's RD11 is played by 'bail')
      case 'answer': RS.ans = RS.f; return true;       // played in rideFrame, after the rider's own note
      case 'loop': chime(slot(), -4, 2); return true;
      case 'flowup': RS.flow = data | 0 || RS.flow + 1; flowUp(RS.flow); return true;
      case 'flowdown': RS.flow = data | 0 || Math.max(1, RS.flow - 1); RS.dropF = RS.f; return true;       // (main.js plays the gear-drop sting for it)
    }
    return false;
  }
  function rideFrame() {
    if (RS.q.length) { if (RS.landF !== RS.f) airNote(RS.q[0]); RS.q.length = 0; }       // a trick that came with a landing is the landing's: the ladder answers it
    if (RS.bailF === RS.f) { if (RS.dropF === RS.f) RS.told = true; RS.flowWas = RS.dropF === RS.f || (!RS.told && RS.flow > 1) ? 2 : 1; if (!RS.told && RS.dropF !== RS.f && RS.flow > 1) RS.flow--; RS.own = []; }       // told: this sim sends 'flowdown' with a bail that drops a step; until one has, a bail above x1 counts as a drop (an older sim never sends it)       // a bail lost a Flow step only when the sim says so ('flowdown' in the same step), so a reset run is never read as a drop
    if (RS.ans === RS.f && gap('answer', 0.5)) answer(slot());
    const E = RS.end; if (E && E.f === RS.f) { if (RS.bailF === RS.f) { if (E.n >= 2 && RS.flowWas <= 1) sigh(E.L); } else if (E.n >= 3) cadence(E.n); RS.end = null; }
    RS.f++;
  }
  // ---- one landing, one body (29 Nov). A landing sends up to seven events in one sim step (parkland, line or lineend, flowup, flourish per summon, slamland, volley, slam,
  // banked, answer, land); they are gathered here and played as the body (a park landing's material, the slam sized by the combo, else the landing itself) and ONE reward:
  // in a bowl line the ladder note is the bank, a clean line end its cadence, else the summons' chorus (volley), else the bank chime. The slam's echo comes on its own later.
  function landFrame(t) {
    const L = S.landing; if (!L.length) return; S.landing = [];
    const one = k => L.find(e => e.type === k), T = lock(t, HIT);
    let sl = null; for (const e of L) if (e.type === 'slam' && (!sl || (e.c || 0) > (sl.c || 0))) sl = e;
    const pk = one('parkland'), ld = one('land'), cr = L.find(e => e.type === 'slamland' && e.c === 2);
    if (pk) { const v = typeof pk.b === 'number' ? pk.b : 8; play('LD_' + mat(pk.a), { gain: -9 + Math.min(8, v / 2), at: T }); }       // back down a park wall: the hit of what the park is made of
    if (sl) { const P = place(sl.a, sl.b, -1), r = cl((sl.c || 6) / 10, 0.5, 2); at('RD10', P, { rate: 1.1 / Math.sqrt(r), gain: 2 * Math.log2(r) - (pk ? 3 : 0), at: T }); }       // the bank's slam, bigger with the combo
    else if (ld && !pk) { const hard = ld.c > 15; play(hard ? 'RD10' : 'RD07', { gain: hard ? 0 : -2, at: T }); if (hard) play('SF008', { gain: -8, at: T }); }       // a plain landing; only a big drop (15 m/s, the top quarter of falls) is heavy
    if (cr) at('SF037', place(cr.a, cr.b, -4), { rate: 0.7, gain: -6, at: slot(T + gstep() * 0.9) });       // a star crack in the stone: the ground splits a step after the slam
    const lined = RS.lineF === RS.f || (RS.end && RS.end.f === RS.f && RS.end.n >= 3 && RS.bailF !== RS.f), v = one('volley'), bk = one('banked');
    if (v) at('IT03', place(v.a, v.b, -4), { at: slot(T + gstep() * 0.9), bus: 'pickup' });       // every summon strikes with the landing: their chorus, a step after the slam
    else if (bk && !lined) chime(slot(T + 1e-3), 0);       // a bank outside a line: the chime, retuned to the chord, a step after the slam
    if (bk) RS.own = [];       // the combo's tricks are spent
    if (S.epic && (ld || pk || sl)) {       // an Epic board: one quiet shimmer on the band's next free step after the body, tuned to the chord's root (else its fifth, else its third), at most once a bar
      const T2 = slot(T + gstep() * 0.9), cE = clockAt(T2), bar = cE ? 240 / cE.bpm / (cE.rate || 1) : 2;
      if (T2 - S.epicT >= bar * 0.98) { const H = harm(T2), q = [H.P[0], H.P[2], H.P[1]].find(p => !H.rub(p)); if (q != null) { RS.taken.push(T2); S.epicT = T2; const m = near(q + 72, EPIC_BASE), X = { pri: 5, wet: ROOMS[S.map].send + 0.2 }, ec = EPIC_ECHO[S.epic]; note(S.epic, m, T2, -16, X); if (ec) note(S.epic, m, T2 + ec[0] * bar / 4, -16 + ec[1], { ...X, wet: X.wet + 0.15 }); } }
    }
  }
  // ---- the Court, the sky arena (the Fifth Seat and the Last Hand), the desert's secret bosses and its codex enemies (1 Dec; events agreed with the game thread).
  // Every pitched note is a chord tone of the band at its own time, on the band's grid. A Court god never sounds the key's fifth degree (the Court keeps it for
  // the King, bible inbox 20261130-0220-sound-senna-court); the King sounds it alone. Danger tells play at once and in place; rewards wait for the grid.
  const GOD = {       // each god's figure: fig in chord tones (0 root, 1 third, 2 the chord's fifth, 3 the octave), 'up' the key step over the root, 'five' the key's fifth; st its step in 16ths
    doorwright: { v: 'NT_BRASS', R: 48, fig: [0, 0, 'up', 0], st: 2, g: -5 },       // the knocker: 1, 1, the creak a step up, 1 (a tuba)
    lookingsky: { v: 'NT_GLOCK', R: 76, fig: [0, 1, 3, 4], st: 4, g: -9 },       // the eye opening in wide leaps up, then nothing
    tallyman: { v: 'NT_KALIMBA', R: 72, fig: [0, 0, 0, 0], st: 2, g: -8, tick: 1 },       // four even strokes, the fifth's place a rest
    choir: { v: 'NT_CHOIR', R: 50, fig: [0, 0, 0, 0], st: 4, g: -7 },       // four root tolls, the fifth slot silent
    kinginyellow: { v: 'NT_BRASS', R: 43, fig: ['five'], st: 0, g: -4 },       // nearly nothing: one tone, his fifth
  };
  const godOf = s => { const m = /(doorwright|lookingsky|tallyman|choir|kinginyellow)/.exec(lc(s)); return m ? m[1] : null; };
  const kfifth = T => { const K = keyAt(T); return K && K.scale ? (K.root + 7) % 12 : null; };
  const ctone = (i, R, T) => { const Y = chord(T).ext; return near(Y[0], R) + (Y[i % 3] - Y[0]) + 12 * Math.floor(i / 3); };       // chord tone i of the chord at T, from R up
  // a Court note: a chord tone that is never the key's fifth (it moves on to the next chord tone), the King's 'five' the key's fifth itself
  function courtNote(d, R, T, god) {
    const K = keyAt(T), kf = kfifth(T);
    if (d === 'five') return K && K.scale ? near(K.root + 7, R) : ctone(2, R, T);
    if (d === 'up') { const H = harm(T); return above(courtNote(0, R, T, god), q => H.safe(q) && (god === 'kinginyellow' || q !== kf)); }       // the creak: the next note up that sits safely on the chord, never the fifth
    let m = ctone(d, R, T); if (god !== 'kinginyellow' && pcOf(m) === kf) m = ctone(d + 1, R, T);
    return m;
  }
  function godFigure(god, t0, P = null, g = 0, n = 99) {       // the god's own figure from t0 (a grid point), each note on its own chord
    const F = GOD[god]; if (!F) return false; const st = (grid(4, t0 - 0.011).step) * (F.st || 4);
    F.fig.slice(0, n).forEach((d, i) => { let T = t0 + i * st, m;
      if (d === 'five') { const b = grid(1, T - 0.011).step; let k = 0; while (k < 8 && kfifth(T + k * b) != null && !harm(T + k * b).safe(kfifth(T + k * b))) k++; if (k < 8) { T += k * b; m = courtNote('five', F.R, T, god); } else m = courtNote(0, F.R, T, 'court'); }       // the King's fifth waits (up to 8 beats) for a beat whose chord holds it safely
      else m = courtNote(d, F.R, T, god); note(F.v, m, T, F.g + g + (P ? P.gain : 0), { pan: P ? P.pan : 0, bus: 'sfx', hush: 0 });
      if (F.tick) play('NT_TICK', { at: T, gain: -14 + g, bus: 'sfx', pan: P ? P.pan : 0 }); });
    return true;
  }
  const lowRoot = (T, R = 45) => near(chord(T).ext[0], R);
  function barAt(t) {       // the next bar line after t of the band that will be sounding then (a planned set counts from its own first downbeat), and that band's beat
    const c = clockAt(t); if (!c) return { tb: t + 0.1, beat: 0.6 }; let tb = nextBar(t, c.startTime, c.bpm, c.rate);
    const c2 = clockAt(tb); if (c2 && c2 !== c && c2.startTime >= t && c2.startTime < tb) tb = c2.startTime; const cb = clockAt(tb) || c;
    return { tb, beat: 60 / cb.bpm / (cb.rate || 1) };
  }
  // the desert's codex enemies: foe(x, z, kind id 7..22, what). tell and act by kind; the rest by what (data/enemies.js DESERT_KINDS)
  const FOE = { 7: ['NE01a', 'NE01b'], 8: ['SF057', 'SF044'], 9: ['NE02a', 'NE02b'], 10: ['NE03a', 'NE03b'], 11: [null, 'SF045'], 12: ['NE04a', 'NE04b'], 13: ['SF059', 'SF036'],
    14: ['NE05a', 'NE05b'], 15: ['NE06a', 'NE06b'], 16: ['NE07a', 'NE07b'], 17: ['NE08a', 'NE08b'], 18: ['NE09a', 'NE09b'], 19: ['SF058', 'SF058'], 20: ['NE10a', 'NE10b'], 21: ['NE11a', 'NE11b'], 22: ['SF054', 'SF054'] };
  const CRE = ['CRE01', 'CRE03', 'CRE02', 'CRE04', 'CRE05', 'CRE06', 'CRE07', 'CRE08'];       // by element bit index: fire, lightning, ice, poison, wind, earth, light, dark
  function foe(x, z, kind, what) {
    const k = kind | 0, w = lc(what), F = FOE[k]; if (!F) return true;
    const t = now(), P = place(x, z, 0); if (P.gain < -26) return true;       // far off: the swarm's tells are for what can reach you
    const wk = w.split(':')[0], must = wk === 'net' || wk === 'hold' || wk === 'hop3', calm = wk === 'act' || wk === 'pulse' || wk === 'under';       // what has caught the rider, and the hop to dodge, always sound
    if (!must) { const wn = calm ? 'foeCalm' : 'foeWin'; S[wn] = (S[wn] || []).filter(v => t - v < 0.3); if (S[wn].length >= 3) return true;       // a crowd reads as the nearest few, never a wall (tells and the fight counted apart)
      if (!gap('foe' + k + w, w === 'pulse' ? 2 : 0.25)) return true; S[wn].push(t); }
    const tell = { danger: 1, pri: 88, bus: 'danger' }, fight = { at: lock(t, fightW()) };
    switch (wk) {
      case 'tell': if (F[0]) at(F[0], { ...P, gain: P.gain - 2 }, tell); return true;
      case 'act': at(F[1], { ...P, gain: P.gain - 3 }, fight); return true;
      case 'hop1': case 'hop2': case 'hop3': { const h = +w[3]; at('CRJ01', { ...P, gain: P.gain - 6 + h }, { ...tell, rate: 0.55 + 0.08 * h }); if (h === 3) at('SF046', { ...P, gain: P.gain - 8 }, { ...tell, rate: 1.3 }); return true; }       // the Stone Beast counts its hops, a growl each, higher and louder; the third is the one to dodge
      case 'pulse': if (F[0]) at(F[0], { ...P, gain: P.gain - 14 }, { at: lock(t, fightW()) }); return true;       // the Censer's smoke heals: a quiet breath, at most every 2 s
      case 'glow': { const b = cl(+w.split(':')[1] | 0, 0, 7); at('NE07a', { ...P, gain: P.gain - 6 }, { at: grid(4).t0 }); at(CRE[b], { ...P, gain: P.gain - 10 }, { at: grid(4).t0 }); return true; }       // the Totem glows its element: its hum with that element's colour
      case 'flash': at('NE09a', { ...P, gain: P.gain - 4 }, tell); return true;
      case 'turn': at('NE09b', { ...P, gain: P.gain - 3 }, fight); at('NW04', { ...P, gain: P.gain - 8 }, fight); return true;       // a shot turned back: the mirror's ring and a beam reflect
      case 'lift': at('SF033', { ...P, gain: P.gain - 6 }, { rate: 1.2, ...fight }); at('NE08b', { ...P, gain: P.gain - 6 }, fight); return true;       // Gust lifts the Shield Husk off its feet
      case 'crack': at('NE11a', { ...P, gain: P.gain - 4 }, tell); return true;
      case 'under': at('NE10a', { ...P, gain: P.gain - 8 }, { at: lock(t, fightW()) }); return true;       // it sinks: the ripple's hiss, quiet (safe in the sand)
      case 'up': at('NE10b', { ...P, gain: P.gain - 2 }, tell); at('WP04', { ...P, gain: P.gain - 9 }, tell); return true;       // it surfaces: the moment to hit it
      case 'out': at('CH01', { ...P, gain: P.gain - 4 }, tell); at('SF054', { ...P, gain: P.gain - 1 }, { ...tell, rate: 0.8 }); return true;       // the chest rattles and comes out
      case 'bite': at('SF054', { ...P, gain: P.gain + 1 }, { ...tell, rate: 0.7 }); return true;
      case 'net': play('NW05', { gain: -2, pri: 92, bus: 'danger' }); return true;       // the net reaches the rider: on the rider, at once
      case 'hold': play('SF051', { gain: -4, rate: 0.7, pri: 92, bus: 'danger' }); play('SF059', { gain: -8, rate: 0.85, pri: 90, bus: 'danger' }); return true;       // the Abyss Hand closes on the rider
    }
    return true;
  }
  // ---- the desert's sky arena (RUN-34, BOSS-09, BOSS-10; 1 Dec): the arena portal, the four arena bosses met in order and the secret mega boss.
  // Their files (PT_DESERT_*, BS_<BOSS>_*) are built like the menu mouths: the hit 30 ms in, everything pitched on C (and G), tuned by mouth() onto a chord tone at the hit.
  // Danger (a tell, an attack landing, a chunk) plays at once or on a grid point at most 40 ms on; an arrival, a fall or a waking step waits for its beat or bar.
  // Timing follows the animation thread's clips (motion/HITS-desert-bosses.md, 1 Dec): every clip below starts on a bar line and its hooks fall on whole beats,
  // so one event at the clip's start places every sound of it on its beat.
  const BOSS = {
    bellwether: { k: 'BELLWETHER', v: 'NT_BELL', R: 72, d: 0, arrive: 'TOLL', act: { toll: 'TOLL', doubletoll: 'TOLL', quake: 'QUAKE', call: 'CALL', sandwall: 'SANDWALL', lash: 'LASH', seal: 'SILENCED', silenced: 'SILENCED' }, fall: [[2, 'DIE'], [4, 'CHUNK', 3], [6, 'ko']] },
    blacksun: { k: 'BLACKSUN', v: 'NT_BRASS', R: 55, d: 2, arrive: 'SWEEP', act: { shadow: 'SWEEP', sweep: 'SWEEP', beam: 'NOON', noon: 'NOON', hour: 'FIST', fist: 'FIST', obelisks: 'RISE', rise: 'RISE', scarabs: 'POUR', pour: 'POUR', eclipse: 'ECLIPSE' }, fall: [[1, 'DIE'], [3, 'FIST', 2], [6, 'ko']] },
    gravedigger: { k: 'GRAVEDIGGER', v: 'NT_HARP', R: 67, d: 1, arrive: 'LANTERN', act: { fill: 'DIG', dig: 'DIG', call: 'LANTERN', moon: 'MOONRISE', moonrise: 'MOONRISE', arc: 'ARC', grave: 'OPENGRAVE', opengrave: 'OPENGRAVE', massgrave: 'MASSGRAVE', shovel: 'BURIED', buried: 'BURIED', lantern: 'LANTERNFALL', seal: 'SEAL' }, fall: [[1, 'DIE'], [3, 'BURIED', 2], [5, 'ko']] },
    arbiter: { k: 'ARBITER', v: 'NT_TIMP', R: 45, d: 0, arrive: null, act: { gavel: 'SENTENCE', sentence: 'SENTENCE', weigh: 'WEIGH', cards: 'CARDS', verdict: 'VERDICT', pillars: 'PILLARS', maskcall: 'MASKCALL' }, fall: [[1, 'DIE'], [3, 'CHUNK', 3], [6, 'ko']] },
    eldest: { k: 'ELDEST', v: 'NT_GLOCK', R: 79, d: 0, arrive: 'WAKE', act: { turn: 'TURN', hands: 'HANDS', eye: 'WAKE', wake: 'WAKE' }, fall: [[2, 'TELL', 3], [6, 'TURN'], [10, 'DIE'], [16, 'ko']] } };
  const bossOf = s => { const x = lc(s); return /bellwether/.test(x) ? 'bellwether' : /black-?sun|colossus/.test(x) ? 'blacksun' : /gravedigger/.test(x) ? 'gravedigger' : /arbiter/.test(x) ? 'arbiter' : /eldest|x-desert|mega/.test(x) ? 'eldest' : null; };
  const partOf = (B, arg) => { if (!B) return null; const w = lc(arg).split(/[^a-z]+/).find(x => B.act[x]); return w ? B.act[w] : null; };       // a hook arg ('Hour Hand', 'toll2') or a clip id to its file part
  const clipStart = t => barAt(t - 0.06);       // a clip that starts on a bar line: the bar line the event came on (up to 60 ms late), else the next one
  function kit(name, t, P, g = 0, X = {}) { if (!has(name)) return false; return mouth(name, t, { bus: 'sfx', gain: P.gain + g, pan: P.pan, lp: P.lp, wet: P.wet + 0.12, ...X }); }
  function bossEvent(type, a, b, c, data) {
    const t = now();
    switch (type) {
      case 'skymouth': { if (S.map !== 'desert' || !has('PT_DESERT_RISE')) return false; const P = reach(a, b, 2), { tb, beat } = c>0 ? {tb:t, beat:c/8} : clipStart(t);       // the portal's open clip (16 beats from a bar line): it rises now,
        kit('PT_DESERT_RISE', t, P, 0, { wet: P.wet + 0.25 }); kit('PT_DESERT_DAIS', t, P, 0, { hitAt: tb + 4 * beat }); kit('PT_DESERT_STONES', t, P, -2, { hitAt: tb + 7 * beat });       // the dais lands on beat 4, the monoliths lock on 7,
        kit('PT_DESERT_OPEN', t, P, 2, { hitAt: tb + 8 * beat, duck: 4, pri: 95, wet: P.wet + 0.25 }); S.portal = { x: a, z: b, h: null, openAt: tb + 8 * beat }; return true; }       // and on beat 8, the downbeat of bar 3, it opens (its hum starts then)
      case 'arenaboss': { const id = bossOf(data), B = BOSS[id]; if (!B) return false; S.boss = id; const P = reach(a, b, 2), { tb, beat } = clipStart(t);       // (x, z, 0, id) at the start of its arrival clip: it lands on beat 6, roars on 10
        if (id === 'arbiter') toll(tb + 6 * beat, P, 2); else kit('BS_' + B.k + '_' + B.arrive, t, P, 2, { hitAt: tb + 6 * beat, duck: 4, pri: 92 });
        note('NT_TIMP', lowRoot(tb + 6 * beat), tb + 6 * beat, -8, { bus: 'sfx' }); at('SF075', P, { at: tb + 10 * beat, gain: -4, rate: 0.8, pri: 90 }); return true; }
      case 'bossphase': { if (!S.boss || S.god) return false; const P = reach(0, 0, 0), { tb, beat } = clipStart(t);       // its half-health change: the shift on beat 1, its roar on 6
        note('NT_TIMP', lowRoot(tb + beat), tb + beat, -4, { bus: 'sfx', duck: 3 }); note('NT_CHOIR', ctone(0, 50, tb + beat), tb + beat, -12, { bus: 'sfx' }); at('SF075', P, { at: tb + 6 * beat, gain: -2, pri: 92 }); return true; }
      case 'bosstell': { const id = bossOf(data) || S.boss, B = BOSS[id]; if (!B) return false; const P = place(a, b, 2), f = partOf(B, c);       // (x, z, tell arg or clip id, id) at an attack clip's start (its bar line): the wind-up, one or two beats before the blow (BOSS-03)
        if (!gap('bosstell', 0.3)) return true;       // each attack has its own tell (BOSS-15); an attack with none falls back to the boss's own, and the Arbiter's to the desert's gate sound
        if (!(f && kit('BS_' + B.k + '_' + f + '_TELL', t, P, 0, { danger: 1, pri: 92 })) && !kit('BS_' + B.k + '_TELL', t, P, 0, { danger: 1, pri: 92 })) at('SF064', P, { gain: -4, danger: 1, pri: 92 });
        const G = grid(1, t + 0.04); note(B.v, ctone(B.d, B.R, G.t0), G.t0, -6, { bus: 'sfx', pan: P.pan }); return true; }       // and the band names it on its next beat: the tell is in the music too (MUSIC-06)
      case 'bossact': { const id = bossOf(data) || S.boss, B = BOSS[id], f = partOf(B, c); if (!B || !f || !has('BS_' + B.k + '_' + f)) return false;       // (x, z, hook arg, id): the blow lands (beat 2 of the clip); the arg as the clip names it ('toll', 'toll2', 'Hour Hand', 'scarabs', 'fill', 'seal' ...)
        const P = place(a, b, 2); kit('BS_' + B.k + '_' + f, t, P, 0, { danger: 1, pri: 93, duck: f === 'TOLL' || f === 'WAKE' || f === 'ECLIPSE' || f === 'MASSGRAVE' ? 3 : 0 }); return true; }
      case 'chunk': { const id = bossOf(data) || S.boss, B = BOSS[id]; if (!B) return false; const P = place(a, b, 0), n = Math.max(1, c | 0); if (!gap('chunk', 0.15)) return true; kit('BS_' + B.k + '_CHUNK', t, P, Math.min(4, n * 0.5), { pri: 90 }); return true; }       // (x, z, n, id) at the hurt clip's hit: armour chunk n falls, a little bigger each time
      case 'bossdeath': { const id = bossOf(data) || S.boss, B = BOSS[id]; if (!B) return false; S.boss = null; const P = reach(a, b, 4), { tb, beat } = clipStart(t);       // (x, z, 0, id) at the start of its fall clip (a bar line): each part on its beat
        for (const [k, f, g = 0] of B.fall) { const T = tb + k * beat; if (f === 'ko') { note('NT_TIMP', lowRoot(T, 40), T, -4, { bus: 'sfx', duck: 4 }); continue; } kit('BS_' + B.k + '_' + f, t, P, (f === 'DIE' ? 2 : 0) + g, { hitAt: T, duck: f === 'DIE' ? 6 : 0, pri: 96 }); }
        return true; }
    }
    return false;
  }
  function megaWake(x, z, step, id) {       // megawake(x, z, step, id), the Eldest Glass: steps 1..4 are the waking feats done (a mask turns, the band climbs a chord tone); step 5 it wakes on the next bar
    const P = reach(x, z, 0), k = step | 0;
    if (k >= 1 && k <= 4) { const G = grid(1, now() + 0.05); kit('BS_ELDEST_STEP', now(), P, 0, { hitAt: G.t0 }); note('NT_GLOCK', ctone(k - 1, 79, G.t0), G.t0, -8, { bus: 'sfx', pan: P.pan }); return true; }
    const { tb } = barAt(now() + 0.05); S.boss = 'eldest'; kit('BS_ELDEST_WAKE', now(), P, 4, { hitAt: tb, duck: 8, pri: 97 }); note('NT_TIMP', lowRoot(tb, 40), tb, -4, { bus: 'sfx' }); return true;
  }
  function megaMore(type, x, z, n) {       // the Eldest Glass after it wakes (BOSS-12, BOSS-13): it deals bosses from past the rim, shrinks into its bubble, and its reward card falls
    const P = reach(x, z, 0), t = now();
    switch (type) {
      case 'megasummon': { const G = grid(1, t + 0.04), big = (n | 0) >= 3;       // (x, z, how many, id) at the summon gesture's throw: on the next beat; the third summon (three at once) louder, with the band under it
        kit('BS_ELDEST_SUMMON', t, P, big ? 3 : 0, { hitAt: G.t0, duck: big ? 5 : 2, pri: 94 }); if (big) note('NT_TIMP', lowRoot(G.t0, 40), G.t0, -4, { bus: 'sfx' }); return true; }
      case 'megashrink': { const { tb } = barAt(t + 0.05); S.boss = 'eldest';       // (x, z, 0, id) when it starts to shrink: the bubble lands on the next bar line, and the fight with it starts there
        kit('BS_ELDEST_SHRINK', t, P, 3, { hitAt: tb, duck: 6, pri: 97 }); note('NT_TIMP', lowRoot(tb, 40), tb, -4, { bus: 'sfx' }); return true; }
      case 'megareward': { const G = grid(1, t + 0.04);       // (x, z, 0, card) the bubble breaks into the card: on the next beat, and the band lifts a chord tone each half beat as it falls
        kit('BS_ELDEST_REVEAL', t, P, 2, { hitAt: G.t0, duck: 6, pri: 97, bus: 'sfx' }); for (let i = 0; i < 3; i++) { const T = G.t0 + (i + 1) * G.step / 2; note('NT_GLOCK', ctone(i, 79, T), T, -10, { bus: 'sfx' }); } return true; }
    }
    return false;
  }
  function areaLight(type, x, z) {       // RUN-36: an area's landmark lights on the horizon, or a full clear puts it out; soft, far, on the beat, from the note family
    const P = reach(x, z, -6), G = grid(1, now() + 0.04);
    if (!gap(type, 0.5)) return true;
    if (type === 'arealit') { at('WP08', P, { at: G.t0, gain: -9, rate: 0.9 }); note('NT_BELL', ctone(2, 72, G.t0), G.t0, -14, { bus: 'sfx', pan: P.pan }); return true; }
    note('NT_BELL', ctone(2, 72, G.t0), G.t0, -13, { bus: 'sfx', pan: P.pan }); note('NT_BELL', ctone(0, 72, G.t0 + G.step), G.t0 + G.step, -14, { bus: 'sfx', pan: P.pan });       // areaclear: the light goes out, two bell tones falling to the root
    note('NT_CHOIR', ctone(0, 60, G.t0), G.t0, -18, { bus: 'sfx' }); return true;
  }
  // map 1 props (1 Dec, the map maker): propknock (x, z, speed 0..1, kind) when the rider knocks a jar, bale or stool; prop (x, z, on, kind) when a placed sand fall or wind chime
  // is in the stage (on = false takes it away; no x/z with off clears that kind). The sand fall loop sits at the nearest one; the chime nearest the rider rings on the beat, on chord tones.
  function propEvent(type, a, b, c, data) {
    const kind = lc(data);
    if (type === 'propknock') { const K = /jar/.test(kind) ? 'JAR' : /bale|carpet/.test(kind) ? 'BALE' : /stool/.test(kind) ? 'STOOL' : null; if (!K || !has('PR_' + K + '_KNOCK')) return false;
      if (!gap('propknock' + K, 0.08)) return true; const P = place(a, b, -4), v = typeof c === 'number' ? cl(c, 0, 1) : 0.6; return kit('PR_' + K + '_KNOCK', now(), P, -6 + 6 * v, { pri: 40 }) || true; }
    const k = /sand/.test(kind) ? 'sandfall' : /chime/.test(kind) ? 'chime' : null; if (!k) return false;
    const off = b === false || c === false || c === 0, Q = S.props, id = (x, z) => k + ':' + Math.round(x) + ',' + Math.round(z);
    if (off) { if (typeof a === 'number' && typeof b === 'number') delete Q[id(a, b)]; else for (const q in Q) if (q.startsWith(k + ':')) delete Q[q]; }
    else if (typeof a === 'number' && typeof b === 'number') Q[id(a, b)] = { k, x: a, z: b };
    if (k === 'sandfall' && !Object.values(Q).some(q => q.k === 'sandfall') && S.sandfall) { S.sandfall.stop(0.5); S.sandfall = null; }
    return true;
  }
  // park objectives (2 Dec, DECIDED: park-design/park-objectives-pickups-1202.md). Everything is from the note family: in key by construction and on the band's grid.
  // beacon (x, z, on, sign): a sky beacon lit (on) or gone dark (on = false: its objective is done; a falling note in its voice). sign: boon, pick, press, wager, echo, draw.
  // zonefill (q 1..4, sign): the ground ring fills a quarter, a chord tone higher each quarter. parkcard: the objective card slides in (the parkenter figure).
  // parkpick (x, z, n, kind): token (n of the park's tokens; the last is sent as n = -1), hoop (n in the chain), shard (1..3), hourglass, keepsake. The gold coin stays pickup (1).
  const toneAbove = (prev, T) => { const Y = chord(T).ext.slice(0, 3); let best = 1e9; for (const y of Y) for (let o = -24; o <= 48; o += 12) { const m = y + o + 12 * Math.ceil((prev - y) / 12); if (m > prev && m < best) best = m; } return best; };       // the lowest chord tone strictly above prev: a climb that keeps climbing across chord changes
  const SIGN = { boon: ['NT_BELL', 72, 0], pick: ['NT_HARP', 67, 1], press: ['NT_BRASS', 55, 0], wager: ['NT_KALIMBA', 72, 2], echo: ['NT_CHOIR', 55, 0], draw: ['NT_GLOCK', 79, 1] };
  const signOf = d => { const x = lc(d); return /boon/.test(x) ? 'boon' : /pick|1 ?of ?3|three/.test(x) ? 'pick' : /press|stamp/.test(x) ? 'press' : /wager|stake/.test(x) ? 'wager' : /echo|boss/.test(x) ? 'echo' : /draw|spiral/.test(x) ? 'draw' : null; };
  function parkObjective(type, a, b, c, data) {
    const t = now();
    if (type === 'beacon') { const g = signOf(data); if (!g || typeof a !== 'number' || typeof b !== 'number') return false; const k = g + ':' + Math.round(a) + ',' + Math.round(b);
      if (b === false || c === false || c === 0) { if (!S.beacons[k]) return true; delete S.beacons[k]; const [v, R, d] = SIGN[g], P = reach(a, b, -4), G = grid(2, t + 0.04);       // it goes dark: its tone, then the root below
        note(v, ctone(d + 2, R, G.t0), G.t0, P.gain - 2, { bus: 'sfx', pan: P.pan }); const T2 = G.t0 + G.step; note(v, ctone(0, R, T2) - 12, T2, P.gain - 3, { bus: 'sfx', pan: P.pan }); return true; }
      S.beacons[k] = { g, x: a, z: b }; return true; }
    if (type === 'zonefill') { const q = cl(a | 0, 1, 4), g = signOf(b || data) || 'boon', [v, R, d] = SIGN[g], G = grid(2, t + 0.03);
      const m = q === 1 || S.fillLast == null ? ctone(d, R, G.t0) : toneAbove(S.fillLast, G.t0); S.fillLast = m; note(v, m, G.t0, -8 + q, { bus: 'pickup' }); if (q === 4) note('NT_GLOCK', ctone(0, 79, G.t0) + 12, G.t0, -10, { bus: 'pickup' }); return true; }
    if (type === 'parkcard') return parkEvent('parkenter', 0, 0, 0);
    if (type === 'parkpick') { const kind = lc(data), n = c | 0, P = place(a, b, 0);
      if (/token/.test(kind)) { const G = grid(4, t + 0.02), last = n < 0; note('NT_KALIMBA', ctone(last ? 3 : Math.max(0, n - 1), 72, G.t0), G.t0, -5, { bus: 'pickup', pan: P.pan });
        if (last) { for (let i = 0; i < 3; i++) note('NT_BELL', ctone(i, 72, G.t0 + (i + 1) * G.step), G.t0 + (i + 1) * G.step, -6, { bus: 'pickup' }); } return true; }
      if (/hoop/.test(kind)) { const h = S.hoop; h.n = n > 0 ? n : (t - h.t < 3 ? h.n + 1 : 1); h.t = t; const G = grid(4, t + 0.02);       // a hoop chain climbs the chord, one tone a hoop
        const m = h.n === 1 || h.last == null || h.n > 9 ? ctone(0, 79, G.t0) : toneAbove(h.last, G.t0); h.last = m; note('NT_GLOCK', m, G.t0, -6, { bus: 'pickup', pan: P.pan }); note('NT_HARP', m - 12, G.t0, -12, { bus: 'pickup' }); return true; }
      if (/shard/.test(kind)) { const k = cl(n || 1, 1, 3), G = grid(4, t + 0.02); for (let i = 0; i < k; i++) note('NT_GLOCK', ctone(i, 79, G.t0) + 12, G.t0 + i * G.step / 2, -8, { bus: 'pickup', pan: P.pan });
        if (k === 3) note('NT_CHOIR', ctone(0, 60, G.t0), G.t0, -10, { bus: 'pickup' }); return true; }       // the third fills the silhouette: a chord and a choir
      if (/hour|glass|time/.test(kind)) { const G = grid(2, t + 0.02); play('SF120', { at: G.t0, gain: -6, bus: 'pickup' }); note('NT_HARP', ctone(0, 67, G.t0), G.t0, -8, { bus: 'pickup' }); note('NT_HARP', ctone(2, 67, G.t0 + G.step), G.t0 + G.step, -8, { bus: 'pickup' }); return true; }
      if (/letter/.test(kind)) { const G = grid(4, t + 0.02); if (n < 0) { fig('NT_GLOCK', 79, [3, 4, 5], G.t0, G.step, -6); return true; } note('NT_GLOCK', ctone(cl(n - 1, 0, 6), 79, G.t0), G.t0, -6, { bus: 'pickup', pan: P.pan }); return true; }       // a SUMMON letter (n of the word); the last (n = -1) finishes the climb, and parkword adds the altar opening
      if (/keepsake/.test(kind)) { const G = grid(1, t + 0.03); note('NT_BELL', ctone(0, 72, G.t0), G.t0, -6, { bus: 'pickup', duck: 3 }); note('NT_CHOIR', ctone(0, 60, G.t0), G.t0, -10, { bus: 'pickup' }); note('NT_CHOIR', ctone(2, 60, G.t0), G.t0, -11, { bus: 'pickup' }); return true; }
      return false; }
    return false;
  }
  function beaconFrame(t) {       // the lit beacons pulse on the beat: once a bar, on its downbeat, the nearest in its own voice (far ones are quiet, none past about 140 m)
    let best = null; for (const k in S.beacons) { const q = S.beacons[k], P = reach(q.x, q.z, -10); if (!best || P.d < best.P.d) best = { q, P }; }
    if (!best || best.P.gain < -30 || !clock()) return; const { tb } = barAt(t + 0.05); if (tb <= S.beaconBar + 0.01 || tb - t > 0.25) return; S.beaconBar = tb;
    const [v, R, d] = SIGN[best.q.g]; note(v, ctone(d, R, tb), tb, best.P.gain, { bus: 'sfx', pan: best.P.pan, pri: 15 });
  }
  function propFrame(t) {
    if (S.quietOn) return;
    beaconFrame(t);
    let sand = null, chime = null;
    for (const q in S.props) { const p = S.props[q], P = reach(p.x, p.z, p.k === 'sandfall' ? -10 : -8); if (p.k === 'sandfall' ? (!sand || P.d < sand.d) : (!chime || P.d < chime.d)) { if (p.k === 'sandfall') sand = P; else chime = P; } }
    if (sand) { if (!S.sandfall && o.loop && has('PR_SANDFALL') && !S.quietOn) S.sandfall = o.loop('PR_SANDFALL', { gain: -44, pan: 0.001, bus: 'sfx' }); if (S.sandfall) { S.sandfall.set(null, Math.max(-44, sand.gain)); S.sandfall.pan && S.sandfall.pan(sand.pan); } }
    if (chime && chime.d < 30 && has('PR_CHIME') && clock()) { const { tb, beat } = barAt(t + 0.05);       // near a chime: once a bar, one or two strikes on its beats, the second a chord tone higher
      if (tb > S.chimeBar + 0.01 && tb - t < 0.25) { S.chimeBar = tb; const n = 1 + ((Math.round(tb * 7) % 3) === 0 ? 1 : 0), b0 = (Math.round(tb * 13) % 3) + 1;
        for (let i = 0; i < n; i++) { const T = tb + (b0 + i) * beat; kit('PR_CHIME', t, chime, -4 - 3 * i, { hitAt: T, pri: 20 }); } } }
  }
  // map 1 markers (3 Dec, the Level Builder's marks: src/sim/parkmarks.js, parkobj.js, parkfoes.js, wager.js). Figures from the note family, each note a tone of the chord sounding when it plays,
  // on the band's grid; danger floors and two goal payoffs have their own files (DF_*, PK_*), tuned like the menu mouths.
  const fig = (v, R, idx, T0, st, g, x = {}) => idx.forEach((i, k) => { if (i == null) return; const T = T0 + k * st; note(v, ctone(i, R, T) + (x.oct || 0), T, g + (x.dg || 0) * k, { bus: x.bus || 'pickup', pan: x.pan, duck: k === 0 ? x.duck : 0 }); });
  const DANGERF = { quicksand: 'DF_QUICKSAND', embers: 'DF_EMBERS', 'ember-coals': 'DF_EMBERS', lava: 'DF_EMBERS', tar: 'DF_TAR', 'scarab-nest': 'DF_SCARABS', scarabs: 'DF_SCARABS' };
  function markerEvent(type, a, b, c, data) {
    const t = now(), P = typeof a === 'number' && typeof b === 'number' ? place(a, b, 0) : { gain: 0, pan: 0, lp: 20000, wet: ROOMS[S.map].send };
    switch (type) {
      case 'checkpoint': { if (!gap('checkpoint', 1)) return true; const G = grid(2, t + 0.03); fig('NT_BELL', 72, [0, 2], G.t0, G.step, -6, { pan: P.pan }); note('NT_CHOIR', ctone(0, 60, G.t0), G.t0, -16); return true; }       // (x, z, 0, park) the rider's return point moves here
      case 'camprest': { const G = grid(2, t + 0.03); fig('NT_HARP', 67, [0, 1, 2, 3], G.t0, G.step, -7); note('NT_CHOIR', ctone(0, 60, G.t0), G.t0, -12, { bus: 'pickup' }); note('NT_CHOIR', ctone(2, 60, G.t0), G.t0, -13, { bus: 'pickup' }); return true; }       // (x, z, healed, park) the camp: a slow rise and a held chord
      case 'chestlocked': { if (!gap('chestlocked', 2)) return true; const G = grid(2, t + 0.03); at('SF103', P, { at: G.t0, gain: -4 }); note('NT_TIMP', ctone(0, 45, G.t0), G.t0, -12, { bus: 'sfx' }); return true; }       // (x, z, 0, park) sealed until the area's objectives are done
      case 'parkchest': { const big = (c | 0) === 1, G = grid(4, t + 0.03); play('CH01', { gain: -4, at: G.t0, bus: 'ui' }); fig('NT_BELL', 72, big ? [0, 1, 2, 3, 4] : [0, 2], G.t0, G.step, -6, { dg: 0.3 });       // (x, z, 1 super | 0 lesser, park)
        if (big) { fig('NT_GLOCK', 79, [0, 1, 2], G.t0 + 5 * G.step, G.step, -9, { oct: 12 }); note('NT_TIMP', ctone(0, 45, G.t0), G.t0, -6, { bus: 'pickup', duck: 3 }); } return true; }
      case 'parkgap': { const G = grid(4, t + 0.03); fig('NT_HARP', 67, [2, 3], G.t0, G.step, -7); play('RD08', { gain: -8, at: G.t0 }); return true; }       // (x, z, points, name) a named gap cleared
      case 'parkfoe': { const boss = (c | 0) === 1, G = grid(1, t + 0.04); if (!gap('parkfoe', 1.5)) return true;       // (x, z, 1 guardian | 0 an enemy zone, park) the zone wakes as the rider enters it: a danger, and the band names it
        if (boss) { at('SF064', P, { gain: -2, danger: 1, pri: 90 }); note('NT_TIMP', ctone(0, 45, G.t0), G.t0, -4, { bus: 'sfx' }); note('NT_BRASS', ctone(0, 55, G.t0), G.t0, -6, { bus: 'sfx' }); note('NT_BRASS', ctone(2, 55, G.t0 + G.step), G.t0 + G.step, -6, { bus: 'sfx' }); }
        else { at('SF060', P, { gain: -6, danger: 1, pri: 80 }); note('NT_TIMP', ctone(0, 45, G.t0), G.t0, -8, { bus: 'sfx' }); } return true; }
      case 'parkfoefall': { const boss = (c | 0) === 1, G = grid(2, t + 0.03); if (boss) at('SF041', P, { at: G.t0, rate: 0.7, gain: 0 }); fig('NT_BRASS', 60, boss ? [0, 2, 4] : [0, 2], G.t0, G.step, -6); return true; }       // the zone or its guardian falls
      case 'parkunlock': { const G = grid(4, t + 0.03); fig('NT_BELL', 72, [0, 1, 2], G.t0, G.step, -5); fig('NT_GLOCK', 79, [0, 1, 2], G.t0 + 3 * G.step, G.step, -9, { oct: 12 }); return true; }       // (x, z, 0, what) a feat unlocks a thing to buy
      case 'parkmeet': { const G = grid(2, t + 0.03); note('NT_CHOIR', ctone(0, 60, G.t0), G.t0, -8, { bus: 'pickup', duck: 3 }); note('NT_CHOIR', ctone(2, 60, G.t0), G.t0, -9, { bus: 'pickup' }); at('RV01', P, { at: G.t0 + G.step, gain: -4 }); return true; }       // (x, z, 0, park) a duelist waits at the altar
      case 'parkword': { const G = grid(4, t + 0.03), rose = (c | 0) === 1;       // (x, z, 1 a duelist rises | 0, word) the SUMMON word is spelled: the altar opens
        for (let i = 0; i < 3; i++) note('NT_CHOIR', ctone(i, 62, G.t0), G.t0, -8, { bus: 'pickup', duck: i ? 0 : 4 }); fig('NT_GLOCK', 79, [0, 1, 2, 3, 4, 5, 6], G.t0, G.step / 2, -10, { dg: 0.5 });
        if (rose) { note('NT_TIMP', ctone(0, 45, G.t0 + 4 * G.step), G.t0 + 4 * G.step, -4, { bus: 'pickup' }); at('RV01', P, { at: G.t0 + 4 * G.step, gain: -2 }); } return true; }
      case 'wagerstake': { const G = grid(2, t + 0.03); play('SF082', { at: G.t0, gain: -6, bus: 'pickup', rate: 0.84 }); fig('NT_KALIMBA', 72, [0, null, 0], G.t0, G.step / 2, -6, { oct: -12 }); return true; }       // the stake is down
      case 'wagerwon': { const safe = (c | 0) === 1, G = grid(4, t + 0.03); fig('NT_KALIMBA', 72, safe ? [0, 1, 2] : [0, 1, 2, 3, 4], G.t0, G.step, -6, { dg: 0.4 }); if (!safe) note('NT_BELL', ctone(0, 72, G.t0 + 5 * G.step) + 12, G.t0 + 5 * G.step, -5); return true; }       // (x, z, 1 the safe way | 0, wins)
      case 'wagerlost': { const G = grid(2, t + 0.03); fig('NT_HARP', 67, [2, 0], G.t0, G.step, -9); note('NT_TIMP', ctone(0, 45, G.t0 + G.step), G.t0 + G.step, -10, { bus: 'pickup' }); return true; }
      case 'bossecho': { const G = grid(1, t + 0.04); note('NT_CHOIR', ctone(0, 55, G.t0), G.t0, -6, { bus: 'sfx', duck: 3 }); note('NT_CHOIR', ctone(0, 55, G.t0) - 12, G.t0, -8, { bus: 'sfx' }); note('NT_TIMP', ctone(0, 45, G.t0), G.t0, -4, { bus: 'sfx' }); at('SF075', P, { at: G.t0 + 2 * G.step, gain: -10, rate: 0.85 }); return true; }       // the next boss comes with its echo
      case 'dangerfall': { const f = DANGERF[lc(data)]; if (!gap('dangerfall', 0.5)) return true; if (f && kit(f, t, place(a, b, 2), 0, { danger: 1, pri: 85 })) return true; at('SF046', P, { gain: -2, danger: 1 }); return true; }       // (x, z, hp lost, danger) the rider falls into a danger floor: at once
      case 'parkclear': { const G = grid(4, t + 0.03); fig('NT_BELL', 72, [0, 1, 2, 3, 4], G.t0, G.step, -4, { dg: 0.3, duck: 3 }); fig('NT_GLOCK', 79, [0, 1, 2], G.t0 + 5 * G.step, G.step, -9, { oct: 12 }); return true; }       // (x, z, by tokens, park) the park is cleared
      case 'parktime': { const G = grid(2, t + 0.03); fig('NT_HARP', 67, [2, 0], G.t0, G.step, -10); note('NT_TIMP', ctone(0, 45, G.t0 + G.step), G.t0 + G.step, -12, { bus: 'pickup' }); return true; }       // the park's clock ran out; it starts again
      // Rook the Wire Engineer (6 Dec): his tripwire. RV_ROOK_* are tuned like the arena kit; the pin lands with his wire_pin clip (0.4 s after the landing), the snap is the fight's.
      case 'wire': { if (!gap('wire', 0.2)) return true; return kit('RV_ROOK_WIRE', t, place(a, b, -2), 0, { hitAt: lock(t + 0.4, HIT), pri: 55 }) || true; }       // (x, z, heading) a landing lays a wire: the spike, the wire pulled taut, a spark
      case 'wiresnap': { if (!gap('wiresnap', 0.06)) return true; return kit('RV_ROOK_WIRESNAP', t, place(a, b, -2), 0, { hitAt: lock(t + MOUTH_PRE, fightW()), pri: 70 }) || true; }       // (x, z) an enemy runs into a wire and is held: twang, spark, crackle (the summon's strike is its own sound)
      case 'placename': { if (!gap('placename', 2)) return true; const G = grid(1, t + 2 * MOUTH_PRE); return kit('PL_PLACE', t, { gain: 0, pan: 0, lp: 0, wet: ROOMS[S.map].send }, -8, { hitAt: G.t0, pri: 50 }) || true; }       // (0, 0, 0, name) a Place is entered and its name slides in (UI-11): a soft chime on the next beat, under the music
      case 'objdone': { const sg = signOf(data && data.sign || data), G = grid(1, t + 0.03); if (!sg) return false;       // (i, 0, 0, { key, sign }) an objective is done: each sign pays in its own way
        if (sg === 'boon') { fig('NT_BELL', 72, [0, 1, 2], G.t0, G.step / 2, -5); fig('NT_GLOCK', 79, [2], G.t0 + 1.5 * G.step, G.step, -9, { oct: 12 }); }
        else if (sg === 'pick') { play('SF112', { at: G.t0, gain: -4, bus: 'pickup' }); fig('NT_HARP', 67, [0, 1, 2], G.t0, G.step / 2, -6); }
        else if (sg === 'press') { if (!kit('PK_PRESS', t, P, 0, { hitAt: G.t0, pri: 80 })) note('NT_TIMP', ctone(0, 45, G.t0), G.t0, -4, { bus: 'pickup' }); fig('NT_BRASS', 55, [null, 0], G.t0, G.step, -8); }
        // wager: wagerwon pays it (the gold and the Stakes), so its objective adds nothing
        else if (sg === 'echo') { note('NT_CHOIR', ctone(0, 55, G.t0), G.t0, -6, { bus: 'pickup' }); note('NT_TIMP', ctone(0, 45, G.t0), G.t0, -6, { bus: 'pickup' }); }
        else if (sg === 'draw') { kit('PK_DRAW', t, P, 0, { hitAt: G.t0, pri: 80 }); fig('NT_GLOCK', 79, [0, 1, 2, 3, 4, 5], G.t0 + G.step, G.step / 4, -10, { dg: 0.4 }); }
        return true; }
    }
    return false;
  }
  function worldEvent(type, a, b, c, data) {
    const t = now();
    if (markerEvent(type, a, b, c, data)) return true;
    if (type === 'propknock' || type === 'prop') return propEvent(type, a, b, c, data);
    if (type === 'beacon' || type === 'zonefill' || type === 'parkcard' || type === 'parkpick') return parkObjective(type, a, b, c, data);
    if (type === 'megawake') return megaWake(a, b, c, data);
    if (type === 'megasummon' || type === 'megashrink' || type === 'megareward') return megaMore(type, a, b, c);
    if (type === 'arealit' || type === 'areaclear') return areaLight(type, a, b);
    if (bossEvent(type, a, b, c, data)) return true;
    switch (type) {
      // the Court: courtgate (x, z, 0, god) the flat mouth forms; gatefight (9, 0, 0, god) and godmeet (0, x, z, god) the god rises; bossphase (act) its next act;
      // godcall (i, x, z, summon id) a God summon dealt; gatedown (9) with a god on the field: it falls
      case 'courtgate': { const god = godOf(data) || S.godPending; if (god) S.godPending = god; const code = god ? 'MO_' + god.toUpperCase() + '_SHUT' : null, P = reach(a, b, -2);
        if (code && has(code)) mouth(code, t, { bus: 'sfx', gain: P.gain - 2, pan: P.pan, lp: P.lp, wet: P.wet + 0.15 }); else if (god) godFigure(god, grid(1, t + 0.05).t0, P, -4, 1); else ui('mouth-shut', 'court'); return true; }       // the flat mouth forms where the boss fell: its lips meet, heard from far off (a pack without the god's file: the first note of its figure, never the shared sound, which may land on the fifth). The god is remembered for its meeting, never as a god on the field
      case 'gatefight': { const god = godOf(data); if (!god) { S.god = null; S.godAct = 0; return false; } S.god = god; S.godAct = 1; S.godPending = null; play('SF064', { gain: -2, danger: 1, pri: 90 }); return true; }       // the god's fight: the gate wakes (the Arbiter's bell story is the desert's own boss only)
      case 'godmeet': { const god = godOf(data) || S.godPending || S.god; if (!god) return false; S.god = god; S.godAct = S.godAct || 1; S.godPending = null; const code = 'MO_' + god.toUpperCase() + '_OPEN', P = place(b, c, 0);
        if (has(code)) mouth(code, t, { bus: 'sfx', gain: P.gain, pan: P.pan, wet: P.wet + 0.15, duck: 4 }); else play('SF065', { gain: P.gain - 4, pan: P.pan, wet: P.wet + 0.15 });       // (no file: the gate's stone opening, unpitched)
        const G = grid(1, t + 0.25); godFigure(god, G.t0, P, -2); return true; }       // the god's own mouth opens, then its figure on the next beat
      case 'bossphase': { if (!S.god) return false; const god = S.god, act = cl(a | 0, 2, 5); S.godAct = act; const { tb, beat } = barAt(t + 0.05), gk = god === 'kinginyellow' ? 'kinginyellow' : 'court';
        play('SF075', { gain: -6 + act, danger: 1, pri: 90 }); note('NT_TIMP', courtNote(0, 45, tb, gk), tb, -6 + act, { bus: 'sfx', duck: 3 });       // the god roars now; on the next bar the timpani on the chord's root (a Court god: never on the key's fifth), louder each act
        const ch = courtNote(0, 50, tb, gk); note('NT_CHOIR', ch, tb, -14 + act, { bus: 'sfx' }); note('NT_CHOIR', ch + 12, tb, -16 + act, { bus: 'sfx' });       // and a low choir on it and its octave
        if (god === 'kinginyellow') { const kf = kfifth(tb); note('NT_BRASS', kf == null || harm(tb).safe(kf) ? courtNote('five', 43, tb, 'kinginyellow') : courtNote(0, 43, tb, 'court'), tb, -9 + act, { bus: 'sfx' }); }       // the King: his fifth held under it, when the chord holds it safely
        S.godNext = tb + beat; return true; }
      case 'godcall': { const god = S.god; if (!god || !gap('godcall', 0.5)) return !!god; const P = place(b, c, -2), G = grid(1, t + 0.05), t0 = Math.max(G.t0, S.godNext && S.godNext > t ? S.godNext : 0);
        at('SF105', P, { at: lock(t, HIT), gain: -4 }); if ((a | 0) > 0) godFigure(god, t0, P, 0); S.godNext = 0; return true; }       // (the first, i 0, is the god's own arrival: its figure already played on the meeting)       // the card dealt now; the god's figure on its own instrument from the next free beat (after an act's bar)
      case 'gatedown': { if (!S.god || !(S.godAct > 0)) return t - (S.godFell ?? -99) < 1;       // (a second gatedown for the same fall, as the sky arena sends: already played)
        const god = S.god; S.god = null; S.godAct = 0; S.godFell = t; play('SF076', { duck: 6, pri: 95 }); let { tb } = barAt(t + 0.4);
        if (god === 'kinginyellow') { const m = courtNote(0, 50, tb, 'court'); note('NT_CHOIR', m, tb, -9, { bus: 'sfx' }); note('NT_CHOIR', m + 12, tb, -11, { bus: 'sfx' }); }       // the King falls: his fifth lets go, only a chord tone that is not it is left
        else { let x = tb, ok = false; for (let i = 0; i < 3 && !ok; i++) { const H = harm(x), r = pcOf(H.K.root); if (H.tone(r) && H.tone((r + 7) % 12)) { tb = x; ok = true; } else x = barAt(x + 0.01).tb; }       // a god falls: the fifth the Court kept comes back, on the first bar (of the next three) whose chord holds the key's root and fifth
          if (ok) { const K = harm(tb).K, r = near(K.root, 50); for (const [m, g] of [[r, -9], [r + 7, -10], [r + 12, -12]]) note('NT_CHOIR', m, tb, g, { bus: 'sfx' }); note('NT_BELL', near(K.root + 7, 72), tb, -10, { bus: 'sfx' }); }
          else { const c0 = ctone(0, 50, tb); note('NT_CHOIR', c0, tb, -9, { bus: 'sfx' }); note('NT_CHOIR', ctone(2, 50, tb), tb, -10, { bus: 'sfx' }); note('NT_CHOIR', c0 + 12, tb, -12, { bus: 'sfx' }); note('NT_BELL', ctone(0, 72, tb), tb, -10, { bus: 'sfx' }); } }       // (no such bar near: the chord the band plays, sung and rung)
        return true; }
      // the desert's secret bosses: secretwake (x, z, 0, id)
      case 'secretwake': { const id = lc(data), P = reach(a, b, 0), G = grid(1, t + 0.05), st = G.step; if (!gap('secret' + id, 5)) return true;
        play('SF064', { gain: -6, danger: 1, pri: 88 });
        if (id === 'unsealed') { for (let i = 0; i < 4; i++) note('NT_BELL', ctone(i, 72, G.t0 + i * st), G.t0 + i * st, P.gain - 6, { pan: P.pan, bus: 'sfx' }); at('SF075', P, { at: G.t0 + 4 * st, rate: 0.8, gain: 1, pri: 95 }); }       // four sealers' tones; it wakes in the fifth's slot
        else if (id === 'sleeping-ace') { play('SF015', { at: G.t0, gain: -6 }); play('SF015', { at: G.t0 + st, gain: -3 }); at('SF070', P, { at: G.t0 + 2 * st }); note('NT_BRASS', ctone(0, 55, G.t0 + 2 * st), G.t0 + 2 * st, -6, { bus: 'sfx' }); note('NT_BRASS', ctone(1, 55, G.t0 + 2 * st), G.t0 + 2 * st, -8, { bus: 'sfx' }); }       // two heartbeats, then the Ace turns over
        else if (id === 'starless-dealer') { const G4 = grid(4, t + 0.05); for (let i = 0; i < 4; i++) at('SF105', P, { at: G4.t0 + i * G4.step, gain: -6 + i, rate: 1 + 0.03 * i }); for (let i = 0; i < 4; i++) { const T = G4.t0 + (4 + 2 * i) * G4.step; note('NT_GLOCK', ctone(3 - i, 79, T), T, -9 - i, { pan: P.pan, bus: 'sfx' }); } }       // the deal, then the stars go out one by one, falling
        else if (id === 'first-summon') { play('SF020', { gain: -3 }); const G4 = grid(4, G.t0 - 0.011); for (let i = 0; i < 5; i++) { const T = G.t0 + i * G4.step; note('NT_HARP', ctone(i, 67, T), T, -8 + i * 0.4, { bus: 'sfx' }); } note('NT_CHOIR', ctone(0, 60, G.t0), G.t0, -12, { bus: 'sfx' }); note('NT_CHOIR', ctone(1, 60, G.t0), G.t0, -13, { bus: 'sfx' }); }       // the very first summon's throw, and its chord rising
        else at('SF075', P, { at: G.t0 });
        return true; }
      // the sky arena: skymouth (x, z) the last Mouth opens; skyenter (x, z) the Fifth Seat; skyseal (0, x, z) a seal breaks, (1) it seals again; skycatch (x, z);
      // lasthand (0) the gate wakes; skywave (n) on a bar line; skyfall (sections gone)
      case 'skymouth': { const P = reach(a, b, 0); at('SF065', P, { gain: -2, wet: P.wet + 0.2 }); const G = grid(1, t + 0.1); note('NT_CHOIR', ctone(0, 60, G.t0), G.t0, P.gain - 12, { pan: P.pan, bus: 'sfx' }); note('NT_HARP', ctone(0, 67, G.t0), G.t0, P.gain - 9, { pan: P.pan, bus: 'sfx' }); note('NT_HARP', ctone(1, 67, G.t0 + G.step / 2), G.t0 + G.step / 2, P.gain - 10, { pan: P.pan, bus: 'sfx' }); return true; }       // heard from anywhere: the last Mouth opening
      case 'skyenter': { if (S.portal) { S.portal.h && S.portal.h.stop(1.5); S.portal = null; }       // through the portal: its hum is left behind
        play('SF033', { gain: -6, rate: 0.7, wet: 0.4 }); const { tb, beat } = barAt(t + 0.05);
        for (let i = 0; i < 3; i++) note('NT_BELL', ctone(i, 72, tb + i * beat), tb + i * beat, -7 + i, { bus: 'sfx', wet: 0.45 }); note('NT_CHOIR', ctone(0, 55, tb), tb, -12, { bus: 'sfx', wet: 0.45 }); note('NT_TIMP', lowRoot(tb), tb, -8, { bus: 'sfx' }); return true; }       // up into the wind, and the bells of the Fifth Seat climb on the bar
      case 'skyseal': { if ((a | 0) === 1) { const G = grid(2); play('SF051', { gain: -4, at: G.t0 }); note('NT_HARP', ctone(2, 67, G.t0), G.t0, -9, { bus: 'sfx' }); note('NT_HARP', ctone(0, 67, G.t0 + G.step), G.t0 + G.step, -10, { bus: 'sfx' }); note('NT_TIMP', lowRoot(G.t0 + G.step), G.t0 + G.step, -9, { bus: 'sfx' }); return true; }       // it seals again: a latch and two falling notes
        const P = place(b, c, 0), G = grid(4); at('SF037', P, { at: lock(t, HIT) }); for (let i = 0; i < 4; i++) note('NT_GLOCK', ctone(i, 79, G.t0 + i * G.step), G.t0 + i * G.step, -8 + i * 0.5, { bus: 'sfx' }); note('NT_BRASS', ctone(0, 60, G.t0 + 4 * G.step), G.t0 + 4 * G.step, -5, { bus: 'sfx', duck: 3 }); return true; }       // a seal breaks: glass, a rising run, the brass on the open
      case 'skycatch': { play('SF106', { gain: -4, rate: 0.9 }); const G = grid(4); note('NT_HARP', ctone(1, 72, G.t0), G.t0, -11, { bus: 'sfx' }); return true; }       // a card catches the rider: no shame, a flip and one soft note
      case 'lasthand': { play('SF064', { gain: 0, danger: 1, pri: 92 }); const { tb } = barAt(t + 0.05); note('NT_TIMP', lowRoot(tb), tb, -4, { bus: 'sfx', duck: 4 }); note('NT_CHOIR', ctone(0, 48, tb), tb, -10, { bus: 'sfx' }); note('NT_CHOIR', ctone(0, 48, tb) + 12, tb, -12, { bus: 'sfx' }); return true; }
      case 'skywave': { const n = Math.max(1, a | 0), T = grid(4, t - 0.011).t0,       /* the sim sends it on its bar line: the band's 16th at or just after it */ big = n % 5 === 0, g = Math.min(4, n * 0.4);
        note('NT_TIMP', lowRoot(T), T, -6 + g, { bus: 'sfx' }); note('NT_BRASS', ctone(0, 55, T), T, -9 + g, { bus: 'sfx' }); note('NT_BRASS', ctone(1, 55, T), T, -11 + g, { bus: 'sfx' });       // each wave on its bar line: timpani and a brass stab, growing
        if (n === 1 || big) play('SF060', { gain: big ? 0 : -3, danger: 1, pri: 90 }); if (big) play('SF075', { gain: -4, rate: 0.85, at: T }); return true; }       // the first, and every fifth (three of the great boss's pieces): the horn
      case 'skyfall': { const k = cl(a | 0, 1, 8); play('SF073', { gain: -4 + k * 0.4, rate: 1 - 0.02 * k, danger: 1, pri: 89 }); const G = grid(1, t + 0.05); note('NT_TIMP', lowRoot(G.t0, 40), G.t0, -6 + k * 0.3, { bus: 'sfx' }); return true; }       // the rim falls away: a collapse, and the timpani lower and heavier
      case 'foe': return foe(a, b, c, data);
      case 'growl': return foe(a, b, 11, 'hop' + cl(c | 0, 1, 3));       // the Stone Beast's hops, as data/enemies.js sends them (x, z, n)
      case 'held': return foe(a, b, 13, 'hold');       // the Abyss Hand has the rider (x, z)
      case 'steal': { const P = place(a, b, 0); if (P.gain < -26 || !gap('steal', 0.3)) return true; at('SF058', P, { at: lock(t, fightW()) }); return true; }       // the Coin Thief grabs a coin
      case 'split': { const P = place(a, b, 0); if (P.gain < -26 || !gap('split', 0.2)) return true; const T = lock(t, fightW()); at('NE11b', P, { at: T }); at('SF088', P, { at: T, gain: -4, rate: 0.85 }); return true; }       // the urn splits in two
    }
    return false;
  }
  function event(type, a, b, c, data) {
    if (type === 'seatcue' && typeof data === 'string' && /^BS_[A-Z_]+$/.test(data)) {
      // Only the text slot survives the numeric event queue as text.
      // Restore the director's (clip, boss) arguments at the audio edge.
      const [,id,clip]=data.split('_');
      if (clip==='CHUNK') return bossEvent('chunk',a,b,4,id);
      if (clip==='DIE') return bossEvent('bossdeath',a,b,0,id);
      if (bossEvent(c?'bosstell':'bossact',a,b,clip,id)) return;
      return kit(data,now(),reach(a,b,0),0,{danger:1,pri:92});
    }
    rideMark(type);
    if (worldEvent(type, a, b, c, data)) return;
    if (storyEvent(type, a, b, c, data)) return;
    if (parkEvent(type, a, b, c, data)) return;
    if (rideEvent(type, a, b, c, data)) return;
    if (type === 'land' || type === 'slam' || type === 'slamland' || type === 'parkland' || type === 'volley' || type === 'flourish' || type === 'banked') { S.landing.push({ type, a, b, c, data }); return; }       // one landing, one body: gathered and played in frame()
    if (type === 'fire') return fire(a, b, c, data);
    if (type === 'payload') return payload(a, b, c, data);
    if (type === 'reaction' && reaction(a, b, data)) return;
    if (type === 'hit') { S.hits.push({ x: b, z: c, f: data | 0, d: a }); return; }
    if (type === 'kill') { S.kills.push({ k: a | 0, x: b, z: c }); return; }
    if (type === 'pickup') {
      if (a === 0) { S.xp.n = now() - S.xp.t < 0.6 ? S.xp.n + 1 : 1; S.xp.t = now(); const n = S.xp.n; if (n > 8 && !gap('xp', 1 / 6)) return; const T = lock(Math.max(now(), (S.xpAt || 0) + runStep())); if (T - now() > 0.35) return; S.xpAt = onLine(T); play('SF080', n <= 8 ? { take: n, bus: 'pickup', at: T } : { take: 7 + (n % 2), gain: -4, bus: 'pickup', at: T }); return; }       // a stream of gems plays as a run on the grid
      if (a === 1) return ladder(S.coin, 0, 'SF081');
      if (a === 8) { const T = grid(1).t0; note('NT_TIMP', near(chord(T).ext[0], 45), T, -4); return; }       // the drum ('your blows land harder'): a timpani root on the beat
      return play(PU[a] || 'SF082', { bus: 'pickup', rate: a === 3 ? 0.84 : 1, at: lock(now()) });
    }
    if (type === 'smash') { const P = place(b, c, -2), T = lock(now(), waitFor(b, c)); at(a === 3 ? 'SF089' : SMASH[lc(data)] || 'WP04', P, { at: T }); return; }       // (kind, x, z): a camp piece breaks like a crate, a natural prop by what it is
    if (type === 'chip') { if (c === 3 && S.map === 'desert' && (data === 0 || data === 5)) return; if (!gap('chip', 0.09)) return; at('WP04', place(a, b, -12 - (S.last.chipN = ((S.last.chipN || 0) + 1) % 3) * 2), { rate: 1.4, at: lock(now(), fightW()) }); return; }       // a shot that ends in the dunes' sand or the dead forest's dust is no rock: no crumble (the sim sends the ground's region with a ground hit)
    if (type === 'knock') { const T = lock(now(), waitFor(a, b)); at('SF013', place(a, b, -6), { rate: 0.9, at: T }); if (gap('knockwhoosh', 0.15)) at('SF009', place(a, b, -10), { at: T }); return; }
    if (type === 'hurt') { if (c) return; play('SF014', { gain: 0, pri: 95, danger: 1, bus: 'danger', dip: gap('hurtdip', 0.8) ? 6 : 0 }); return; }       // its own bus, and every other effect dips 6 dB under it for a quarter second (at most once in 0.8 s, so a hail of hits cannot pump the mix)
    if (type === 'summon') { if (gap('summon' + a, 0.4)) { const T = lock(now()); play('SF020', { gain: -9, at: T }); cry(a, -2, 1, grid(4, T + 0.1).t0 - now()); } return; }       // the throw on the grid, the cry on the band's next 16th
    if (type === 'evolve') { const G = grid(2); play('BK01', { gain: -2, at: G.t0 }); cry(a, 0, 0.9, G.t0 + 2 * G.step - now()); return; }
    if (type === 'fused') { play('GR02', { gain: -2, duck: 4, at: lock(now()) }); const G = grid(1, now() + 0.8), st = G.step > 0.5 ? G.step / 2 : G.step; for (let i = 0; i < 3; i++) play('GR01', { take: 1 + i, gain: -5, at: G.t0 + i * st }); play('BK02', { at: G.t0 + 3 * st }); cry(a, 1, 1, G.t0 + 3 * st + 0.02 - now()); return; }       // the three graft beats walk the band's beats
    if (type === 'fusionchest' || type === 'lootdrop') { const P = place(b, c, -1); at('CH01', P, { at: lock(now()) }); at('CH02', P, { take: cl((a | 0) + 1, 1, 4), at: grid(4, now() + 0.2).t0 }); return; }
    if (type === 'item' || type === 'boon') { const L = (a | 0) >= 3 && LEGEND[iid(data)]; play(L || ['NW06', 'NW07', 'NW08', 'NW09'][cl(a | 0, 0, 3)], { bus: 'pickup', at: grid(L ? 1 : 4).t0 }); return; }
    if (type === 'itemfx' || type === 'procfx') { const id = iid(data), c = ITEMCUE[id]; if (c) { if (gap('item:' + id, 1)) play(c, { gain: -4, bus: 'sfx', at: lock(now(), fightW()) }); } else if (gap('procfx', 0.25)) { const G = grid(4); note('NT_GLOCK', near(chord(G.t0).ext[0], 79), G.t0, -10); } return; }       // an item at work: its own sound (at most once a second each), any other a glint on the chord
    if (type === 'sound' && a === 3) { play('DL08', { gain: -4, at: lock(now(), fightW()) }); return; }      // a trap fires
    if (type === 'mapintro') { const c = clock(); if (!c || !/^(title|select|shop)$/.test(c.set || '')) return; play(MAP_TITLE[a] || 'MP01', { at: grid(1).t0 }); return; }       // the title sounds over the menu music's last beat (audio.js leaves it one); a restart from pause, over the stage band itself, has no title sound
    const E = SIMPLE[type]; if (!E) return;
    if (E.gap && !gap(type, E.gap)) return; if (!gap('ev' + type, 0.06)) return;
    const P = E.xz && typeof a === 'number' && typeof b === 'number' ? place(a, b, E.gain || 0) : { gain: E.gain || 0, pan: 0, wet: ROOMS[S.map].send };
    at(E.code, P, { rate: E.rate, danger: E.safe ? 0 : E.danger, duck: E.duck, bus: E.bus || (E.safe ? 'sfx' : undefined), wet: E.wet ?? P.wet, pri: E.danger ? 90 : E.safe ? 80 : undefined, at: E.danger || E.now || E.bus === 'ui' ? undefined : lock(now(), E.hit ? HIT : E.fight ? fightW() : Infinity) });       // danger tells and the rider's own inputs at once; the rest by kind (see lock)
  }
  // once a frame: crowds of hits and kills become a few sounds with weight, nearest first; one landing; low life brings the heartbeat; the ride music's notes of this frame
  function frame() {
    const t = now(); storyFrame(t);
    for (const k in grinds) { const ch = chord(), m = near(ch.ext[0], 60); if (m !== grinds[k].m && grinds[k].h) { const c = clock(); grinds[k].h.set(Math.pow(2, (m - 60) / 12) * (c ? c.rate || 1 : 1)); grinds[k].m = m; } }       // a grind follows the chord root
    if (S.hits.length) {
      const H = S.hits.map(h => ({ ...h, P: place(h.x, h.z) })).sort((p, q) => p.P.d - q.P.d), n = H.length, thin = -2.5 * Math.log2(n);
      const crit = H.find(h => h.f & 1);
      const T = lock(t, fightW());       // hits land on the band's grid when it is near (see lock)
      if (crit && gap('crit', 0.16)) at('SF013', crit.P, { gain: -2, at: T });
      else if (gap('hit', 0.14)) at('SF012', H[0].P, { gain: -3 + thin * 0.5, at: T });
      if (crit) { const m = crit.f >> 1; for (const [el, bit] of Object.entries({ fire: 1, lightning: 2, ice: 4, poison: 8, wind: 16, earth: 32, light: 64, dark: 128 })) if (m & bit && gap('critel' + el, 0.3)) at(R.elementHit[el], crit.P, { gain: -10, rate: 1.25, at: T }); }
      S.hits.length = 0;
    }
    if (S.kills.length) {
      const K = S.kills.map(k => ({ ...k, P: place(k.x, k.z) })).sort((p, q) => p.P.d - q.P.d), n = K.length, at0 = lock(t, fightW());
      S.streak.n = t - S.streak.t < 2 ? S.streak.n + n : n; S.streak.t = t;
      const kinds = new Set(); for (const k of K) { if (kinds.size >= 2 || kinds.has(k.k)) continue; kinds.add(k.k); const D = KILL[k.k] || KILL[0]; if (gap('kill' + k.k, 0.12) && gap('killany', 0.07)) at(D.code, k.P, { gain: D.gain - 1.5 * Math.log2(n), rate: D.rate, at: at0 }); }
      if (n >= 4 && gap('multikill', 0.25)) at('SF038', K[0].P, { gain: -9 + Math.min(4, n / 3), rate: 1.1, at: at0 });       // a crowd falling at once: one weighty pop under the crumbles
      if (S.streak.n >= 25 && gap('streak', 3)) { play('SF080', { take: 8, rate: 1.5, gain: -6, bus: 'pickup', at: lock(t) }); S.streak.n = 0; }       // a streak: the top gem a fifth up (audio.js keeps it in key), on the grid
      S.kills.length = 0;
    }
    landFrame(t);
    const hp = o.hp ? o.hp() : 1; if (hp > 0 && hp < 0.25 && t >= S.heartT) {       // the heartbeat beats with the band: every 2, 1 or half a beat, whichever is nearest the pace low life wants
      const want = 0.95 - 0.4 * (0.25 - hp) / 0.25, c = clock(), b = c ? 60 / c.bpm / (c.rate || 1) : want, n = [2, 1, 0.5].reduce((p, q) => Math.abs(q * b - want) < Math.abs(p * b - want) ? q : p), G = c ? grid(1 / n) : { t0: t + 0.02 };
      play('SF015', { gain: -6 + 6 * (0.25 - hp) / 0.25, pri: 95, at: G.t0 }); S.heartT = G.t0 + n * b - 0.05; }
    rideFrame();
  }
  // out of play (a pause, an offer, the end of a run, a new map): every loop the director holds stops (grinds, the shrine's ring, the braziers)
  // pause, an offer screen, the end of a run: quiet() stops what loops (grinds, the shrine ring, the braziers' fire) and drops what waits; quiet(false) as play resumes
  // brings the lit braziers back (a grind or the ring starts again with its next event). Calling either every frame is fine: SD.quiet(MODE !== 'play').
  function quiet(on = true) {
    if (!on) { if (S.quietOn) { S.quietOn = false; if (Object.keys(S.braz).length && !S.brazier && o.loop) S.brazier = { h: o.loop('WP_BRAZIER', { gain: -40, pan: 0.001, bus: 'sfx' }) }; } return; }
    if (S.quietOn) return; S.quietOn = true;
    for (const g of Object.keys(grinds)) { grinds[g].h && grinds[g].h.stop(); delete grinds[g]; }
    if (S.ring) { S.ring.h && S.ring.h.stop(0.25); S.ring = null; }
    if (S.brazier) { S.brazier.h && S.brazier.h.stop(0.5); S.brazier = null; } if (S.sandfall) { S.sandfall.stop(0.5); S.sandfall = null; }
    S.hits.length = 0; S.kills.length = 0; S.landing = []; RS.q.length = 0; RS.end = null;       // the bowl line goes on after an offer or a pause (its ladder keeps climbing); a new line or 'lineend' resets it
  }
  function room(map) { quiet(); RS.line = null; for (const k in S.braz) delete S.braz[k]; for (const k in S.props) delete S.props[k]; S.chimeBar = -1; for (const k in S.beacons) delete S.beacons[k]; S.beaconBar = -1; S.quietOn = false; S.idolSwap = false; S.idolHurt = -1; S.map = ROOMS[map] ? map : 'desert'; S.god = null; S.godAct = 0; S.godNext = 0; S.godPending = null; S.godFell = -99; S.boss = null; if (S.portal) { S.portal.h && S.portal.h.stop(0.5); S.portal = null; } delete S.last.eclipse; S.ecl = S.eclOn = null; return ROOMS[S.map]; }       // a new stage: a new arena (its loops start again, no brazier is lit yet) and its own eclipse
  // ---- the UI kit's sounds (screens thread, 29 Nov 8:30 PM ET; bible 17-screens SCR-10, SCR-15): the game routes ui.on('sfx', e => SD.ui(e.name, e.arg)).
  // Every pitched note is a tone of the chord the band is playing (the menus have their own band); the rhythmic ones snap to the band's step when one is
  // within 40 ms (the kit fires its beat moments a frame after the beat, so they sound at once); the reward climb only ever goes up, one chord tone a step,
  // each step bigger (more layers, louder), and the reveal is a chord sized by the rarity, the top one biggest with a second burst a beat later.
  const RANK = { common: 0, plain: 0, uncommon: 1, bright: 1, rare: 2, gilded: 2, epic: 3, radiant: 3, legendary: 4, mythic: 5 };       // the kit's ladder (v1.1): common, uncommon, rare, epic, legendary, mythic
  const rankOf = a => (typeof a === 'number' || /^\d+$/.test(String(a)) ? cl(+a | 0, 0, 5) : (RANK[String(a || '').toLowerCase()] ?? 0));
  function ui(name, arg, step) {       // step: the kit's step number where there is one (the climb's step, a Spell's level)
    const t = now(), T = lock(t, HIT), H = harm(T), X = chord(T).ext, up = (i, R, tt = T) => { const Y = tt === T ? X : chord(tt).ext; return near(Y[0], R) + (Y[i % 3] - Y[0]) + 12 * Math.floor(i / 3); },       // a chord tone of the chord sounding at tt (a later note takes its own chord)
      nt = (c, m, at_, g, x) => { while (m > 96) m -= 12; return note(c, m, at_, g, x); },       // nothing above C7: a high step folds down an octave
      G = grid(4, T), s = G.step, U = { bus: 'ui' };
    const tone = q => H.P.includes(((q % 12) + 12) % 12), above = (m, gap) => { let q = m + gap; while (q < m + 14 && !tone(q)) q++; return q; };
    switch (name) {
      case 'move': return play('NT_TICK', { gain: -18, bus: 'ui' });
      case 'tick': return play('NT_TICK', { gain: -13, rate: 1.25, bus: 'ui' });
      case 'ok': return play('SF101', { gain: -6, bus: 'ui' });
      case 'back': return play('SF102', { gain: -7, bus: 'ui' });
      case 'no': return play('SF103', { gain: -6, bus: 'ui' });
      case 'tab': play('SF100', { gain: -10, bus: 'ui' }); return nt('NT_KALIMBA', up(2, 79, t), t, -13, U);
      case 'flip': return play('SF106', { gain: -6, at: T, bus: 'ui' });
      case 'chest-open': S.climb = null; return play('CH01', { gain: -4, at: T, bus: 'ui' });
      case 'mouth-shut': case 'mouth-open': {       // arg, the mouth's id ('wend', 'mouth-wend-m'): that duelist's own shut or open (if the pack has it, o.has); any other id, the shared sound
        const shut = name === 'mouth-shut', code = mouthCode(arg, shut ? 'SHUT' : 'OPEN');
        if (code && has(code)) return mouth(code, t);
        if (shut) { nt('NT_TIMP', up(0, 45), T, -8, U); return nt('NT_CHOIR', up(0, 55), T, -16, U); }       // the lids meet: a low root
        nt('NT_HARP', up(0, 67), T, -10, U); nt('NT_HARP', up(2, 67, T + s), T + s, -11, U); return nt('NT_CHOIR', up(0, 60), T, -15, U); }
      case 'tally': { const n = Math.max(1, arg | 0); play('NT_TICK', { at: T, gain: -10, bus: 'ui' }); return nt('NT_BELL', up(Math.min(n - 1, 7), 67), T, -9, U); }       // one line a beat, one chord tone higher each line
      case 'rarity': {       // one step of the climb: arg the step (0 = it starts) or the rarity's name
        const i = rankOf(arg), first = step === 0 || step === '0' || arg === 0 || arg === '0' || S.climb == null, m = first ? up(0, 67) : above(S.climb, i >= 3 ? 3 : 1); S.climb = m;
        nt('NT_BELL', m, T, -11 + 1.5 * i, U); play('CH02', { take: cl(i + 1, 1, 4), gain: -10 + Math.min(i, 4), at: T, bus: 'ui' });
        if (i >= 1) nt('NT_GLOCK', m + 12, T, -17 + 2 * i, U);
        if (i >= 2) { nt('NT_HARP', m - 12, T, -11 + i, U); nt('NT_CHOIR', near(X[0], 60), T, -18 + 1.5 * i, U); }
        if (i >= 3) { nt('NT_BRASS', near(X[0], 55), T, -14 + 1.5 * i, U); nt('NT_TIMP', near(X[0], 45), T, -12 + 1.5 * i, U); }
        if (i >= 5) { nt('NT_CHOIR', up(1, 62), T, -12, U); nt('NT_GLOCK', m + 24, T, -10, U); }       // mythic, the top of the ladder
        return true; }
      case 'reveal': {       // the burst: a chord sized by the rarity (arg its name, or the climb's last step)
        const r = rankOf(arg); S.climb = null; play('SF' + (107 + Math.min(r, 4)), { gain: -5 + Math.min(r, 4) * 0.5, at: T, bus: 'ui', duck: r >= 3 ? 4 : 0 });
        nt('NT_HARP', up(0, 60), T, -8, U); nt('NT_HARP', up(2, 60), T, -9, U); if (r >= 1) nt('NT_HARP', up(1, 60), T, -9, U);
        if (r >= 2) for (let i = 0; i < 3; i++) nt('NT_BELL', up(i, 72), T, -10 + r, U);
        if (r >= 3) { for (let i = 0; i < 3; i++) nt('NT_CHOIR', up(i, 62), T, -11, U); nt('NT_BRASS', up(0, 55), T, -6, U); nt('NT_TIMP', up(0, 45), T, -4, U); }
        if (r >= 4) { for (let i = 0; i < 7; i++) nt('NT_GLOCK', up(i, 79, T + i * s / 2), T + i * s / 2, -10 + i * 0.4, U); const G1 = grid(1, T + 0.05); nt('NT_BELL', up(0, 72, G1.t0) + 12, G1.t0, -6, U); nt('NT_TIMP', up(0, 45, G1.t0), G1.t0, -6, U); nt('NT_BRASS', up(2, 60, G1.t0), G1.t0, -8, U); }       // the top steps burst again a beat later
        if (r >= 5) { const G2 = grid(1, T + 0.05); for (let i = 0; i < 3; i++) nt('NT_CHOIR', up(i, 67, G2.t0), G2.t0, -9, U); nt('NT_GLOCK', up(0, 79, G2.t0) + 12, G2.t0, -8, U); nt('NT_GLOCK', up(2, 79, G2.t0 + s) + 12, G2.t0 + s, -9, U); }       // mythic: a choir over the second burst
        return true; }
      case 'take': { const r = rankOf(arg); play('SF112', { gain: -6, at: T, bus: 'ui' }); for (let i = 0; i <= r; i++) nt('NT_HARP', up(i, 72, T + i * s / 2), T + i * s / 2, -9 + i * 0.5, U); return true; }
      case 'levelup': play('SF104', { gain: -2, at: T, duck: 6, bus: 'ui' }); return nt('NT_TIMP', up(0, 45), T, -6, U);
      case 'toast': { const r = rankOf(arg); nt('NT_GLOCK', up(r, 79), T, -13 + r, U); if (r >= 3) nt('NT_GLOCK', up(r + 2, 79, T + s), T + s, -12 + r, U); return true; }
      case 'banner': { const tn = String(arg || 'gold'); if (/gold|win|slam/.test(tn)) { nt('NT_BRASS', up(0, 60), T, -8, U); nt('NT_TIMP', up(0, 45), T, -8, U); } else if (/rose|ember|danger|red/.test(tn)) { nt('NT_TIMP', up(0, 45), T, -6, U); nt('NT_CHOIR', up(0, 55), T, -12, U); } else nt('NT_BELL', up(2, 72), T, -9, U); return true; }
      case 'grow': { play('BK01', { gain: -4, at: T, bus: 'ui' }); const n = 3 + cl(arg | 0, 0, 2); for (let i = 0; i < n; i++) nt('NT_HARP', up(i, 67, T + i * s), T + i * s, -8 + i * 0.4, U); return true; }
      case 'won': { for (let i = 0; i < 5; i++) nt('NT_BELL', up(i, 72, T + i * s), T + i * s, -5 + i * 0.3, { ...U, duck: i === 0 ? 4 : 0 }); for (let i = 0; i < 3; i++) nt('NT_CHOIR', up(i, 62, T + 5 * s), T + 5 * s, -9, U); nt('NT_BRASS', up(0, 55, T + 5 * s), T + 5 * s, -5, U); nt('NT_TIMP', up(0, 45, T + 5 * s), T + 5 * s, -4, U); return true; }
      // the HUD's own moments (kit v1.1). The sim's 'summon' and 'fused' events already play the throw and the Fusion: these are quiet chord tones on top, never a second throw
      case 'summon': { const r = rankOf(arg); nt('NT_HARP', up(0, 67), T, -12, U); nt('NT_HARP', up(2, 67, T + s / 2), T + s / 2, -13, U); if (r >= 2) nt('NT_GLOCK', up(r, 79, T + s), T + s, -15 + r, U); if (r >= 4) nt('NT_BELL', up(0, 72, T + s), T + s, -12, U); return true; }
      case 'summon-level': { const lv = cl(arg | 0, 2, 9); play('NT_TICK', { at: T, gain: -14, bus: 'ui' }); return nt('NT_KALIMBA', up(lv - 2, 72), T, -12, U); }       // one chord tone higher a level
      case 'max': { for (let i = 0; i < 3; i++) nt('NT_BELL', up(i, 72, T + i * s), T + i * s, -9 + i * 0.4, U); nt('NT_GLOCK', up(3, 79, T + 3 * s), T + 3 * s, -10, U); return nt('NT_TIMP', up(0, 45), T, -10, U); }       // the crown: a rising chord, then its top
      case 'fuse-ready': { if (T - (S.last.fuseReady ?? -9) < 1) return true; S.last.fuseReady = T; nt('NT_GLOCK', up(2, 79), T, -16, U); return nt('NT_GLOCK', up(4, 79, T + s), T + s, -16, U); }       // a soft call, at most once a second
      case 'fuse': { nt('NT_HARP', up(0, 60), T, -10, U); nt('NT_HARP', up(4, 60), T, -10, U); const G1 = grid(1, T + 0.05); for (let i = 0; i < 3; i++) nt('NT_CHOIR', up(i, 62, G1.t0), G1.t0, -13, U); return nt('NT_TIMP', up(0, 45, G1.t0), G1.t0, -11, U); }       // two parts sound, then meet in one chord on the next beat
      case 'spell': { const r = rankOf(arg), st = cl(step | 0, 0, 5); if (!st) { nt('NT_PLUCK', up(0, 72), T, -11, U); return nt('NT_GLOCK', up(2, 79, T + s), T + s, -14 + r * 0.5, U); }       // set: a pluck and its answer
        nt('NT_PLUCK', up(st, 72), T, -11, U); if (r >= 3) nt('NT_GLOCK', up(st + 2, 79), T, -14, U); return true; }       // levels: one chord tone higher a level
      // the Deck Box and the main menu (kit 1.1): a buy and a bought door are the big moments
      case 'buy': { const big = /unl|door/.test(String(arg || '')); for (let i = 0; i < 4; i++) nt('NT_HARP', up(i, 67, T + i * s / 2), T + i * s / 2, -9 + i * 0.5, U); nt('NT_GLOCK', up(3, 79, T + 2 * s), T + 2 * s, -10, U); nt('NT_TIMP', up(0, 45), T, -9, U);
        if (big) { nt('NT_BRASS', up(0, 55, T + 2 * s), T + 2 * s, -8, U); nt('NT_BELL', up(2, 72, T + 2 * s), T + 2 * s, -9, U); } return true; }       // a chord run up to a glint; an unlock or a door adds brass and a bell
      case 'door': { nt('NT_TIMP', up(0, 45), T, -4, { ...U, duck: 4 }); nt('NT_BRASS', up(0, 55), T, -6, U); const G1 = grid(1, T + 0.05);
        for (let i = 0; i < 3; i++) nt('NT_CHOIR', up(i, 62, G1.t0), G1.t0, -9, U); nt('NT_BELL', up(0, 72, G1.t0) + 12, G1.t0, -7, U); nt('NT_GLOCK', up(2, 79, G1.t0 + s), G1.t0 + s, -10, U); return true; }       // the door lands on the beat; its chord opens on the next one
      case 'goal': { const k = cl(arg | 0, 0, 3), V = ['NT_KALIMBA', 'NT_BRASS', 'NT_BRASS', 'NT_BELL'][k], R = [72, 60, 60, 72][k];
        nt(V, up(2, R) - 12, T, -8, U); nt(V, up(0, R, T + 2 * s), T + 2 * s, -6, U); if (k === 1 || k === 2) nt('NT_TIMP', up(0, 45, T + 2 * s), T + 2 * s, -7, U); if (k >= 2) nt('NT_BELL', up(0, 72, T + 2 * s) + 12, T + 2 * s, -10, U); return true; }       // a five-to-one: the chord's fifth falls home
      default: return false;
    }
  }
  // a menu mouth: its hit (MOUTH_PRE into the file, at the file's own rate) is what locks to the band's grid, and the chord and the band's rate are the ones at
  // the hit. C goes to the first chord tone whose fifth sits safely in the key (no semitone rub with the chord), else whose fifth is in the key, else the root,
  // folded to between a tritone under C3 and a fourth over it.
  function mouth(code, t, X = null) {       // X: an in-world mouth (a Court god's, placed in the arena) overrides the menu's bus, level and room; X.hitAt: the hit lands exactly there (a grid point the caller chose)
    const conly = /^MO_(DOORWRIGHT|LOOKINGSKY|TALLYMAN|CHOIR)_/.test(code);       // four Court gods' files ring on C alone: C goes to any chord tone that is not the key's fifth
    const tune = Th => { const H = harm(Th), P = [H.P[0], H.P[1], H.P[2]], kf = conly ? kfifth(Th) : null, q = conly ? P.find(p => p !== kf) ?? P[0] : P.find(p => H.safe((p + 7) % 12)) ?? P.find(p => H.S.includes((p + 7) % 12)) ?? P[0];
      let m = near(q + MOUTH_BASE, MOUTH_BASE); if (m - MOUTH_BASE > 5) m -= 12; return Math.pow(2, (m - MOUTH_BASE) / 12) * rateAt(Th); };
    if (X && X.hitAt != null) { const { hitAt, ...Y } = X, r = tune(hitAt); return play(code, { rate: r, at: Math.max(t, hitAt - MOUTH_PRE / r), gain: -4, bus: 'ui', wet: 0.15, ...Y }); }
    for (let x = t + 0.015; x < t + 0.09; ) {       // the grid points just ahead: the first one the hit can reach with its own lead and no more than HIT to wait
      const c = clockAt(x), st = gstep(c); if (!c || !st) break; const g = gridPt(x, st, c), r = tune(g), lead = g - (t + MOUTH_PRE / r);
      if (lead >= -1e-9 && lead <= HIT + 1e-9) return play(code, { rate: r, at: Math.max(t, g - MOUTH_PRE / r), gain: -4, bus: 'ui', wet: 0.15, ...X });
      x = g + 1e-4; }
    let r = tune(t + MOUTH_PRE); r = tune(t + MOUTH_PRE / r);       // off the grid (no band, or none near): at once, tuned to the chord at the hit
    return play(code, { rate: r, at: t, gain: -4, bus: 'ui', wet: 0.15, ...X });
  }
  // the board the player rides (its id from the boards data, 'wend-10'): an Epic board (k 10, or any board of a Court god) gets its landing shimmer, EP_WEND_10; any other board, none
  function board(id) { S.epic = epicCode(id); S.epicT = -99; if (S.epic && o.preload) o.preload([S.epic]); return S.epic; }
  return { event, fire, frame, room, quiet, cry, place, grind, board, ui, eclipse: eclipseNow, state: S, ride: RS };
}
