// sound-director.js - Duel Summoner: every game event to the right sound, in context (sound thread, 28 Nov). Pure logic, no Web Audio.
// It decides WHAT plays, WHERE it sits (pan, distance, filter, room), WHEN (on the band's grid when close to it) and HOW MANY (crowds thin to a punchy layer).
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
//   'idolcall' (which 0 or 1, x, z), 'idolhurt' (which), and with a world duel 'rivalcall' / 'rivalfuse' / 'rivalraise' with the rival's id as data.
//   every frame -> SD.frame();
// play(code, { gain dB, rate, take, pan -1..1, lp Hz, wet 0..1, at audio time, bus, danger, duck dB, pri })
import { SOUND_RULES as R, attackSounds, crySounds } from './sound-rules.js';
import { snapToBeat, pitchRate, chordAt, nextBeat, nextBar, storyTimes } from './music-context.js';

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
// simple events: code, gain, where (p = at the player, xz = args a,b are x,z), danger ducks the music, duck = extra dB under it
const SIMPLE = {
  ollie: { code: 'RD03', gain: -2, now: 1 }, bail: { code: 'RD11', now: 1 }, grind: { code: 'RD05', gain: -2 }, ride: { code: 'RD01', gain: -4 }, perfectpop: { code: 'RD04' },
  flowup: { code: 'RD09' }, banked: { code: 'RD08' }, bailed: { code: 'RD11', now: 1 }, loop: { code: 'RD08', gain: -4, rate: 1.12 }, mantle: { code: 'SF006', gain: -4, now: 1 },
  hop: { code: 'SF095', gain: -3, now: 1 }, crest: { code: 'RD04', gain: -3, rate: 0.92 }, special: { code: 'SF110', gain: -2 }, slamdrop: { code: 'RD10' },
  levelup: { code: 'SF104', duck: 6, snap: true }, trophy: { code: 'SF087', duck: 4 }, descent: { code: 'SF094', duck: 6 },
  elitefall: { code: 'SF041', rate: 0.7, gain: 2, xz: 1 }, bossphase: { code: 'SF075', danger: 1 }, gatefight: { code: 'SF060', danger: 1 }, gatedown: { code: 'SF076', danger: 1, duck: 6 },
  gatewake: { code: 'SF064', danger: 1 }, horde: { code: 'SF060', danger: 1, gain: 1 }, announce: { code: 'SF077', danger: 1, gain: -2 }, tollbell: { code: 'SF063', wet: 0.5 },
  reaction: { code: 'SF037', xz: 1 }, stopper: { code: 'SF071' }, stagger: { code: 'SF046', gain: -3, xz: 1 }, brace: { code: 'NW03', rate: 0.85, gain: -3, xz: 1 }, bracebreak: { code: 'SF037', xz: 1 },
  surge: { code: 'SF071', rate: 1.2, gain: -3 }, ward: { code: 'NW03' }, block: { code: 'NW03', gain: -5 }, dodge: { code: 'SF009', gain: -6, gap: 0.3, now: 1 },
  doorrise: { code: 'WP07', xz: 1, wet: 0.4 }, landmark: { code: 'WP08', xz: 1, gain: -3 }, shrineride: { code: 'SF091' }, cardlit: { code: 'SF106', gain: -4 },
  seal: { code: 'RD13', xz: 1 }, sealcrack: { code: 'SF037', gain: -4 }, answer: { code: 'RD14', gain: -4 }, sparks: { code: 'WP11', gain: -10, xz: 1, gap: 0.25 },
  sleeperwake: { code: 'SF069', xz: 1 }, shade: { code: 'SF056', gain: -4, xz: 1 }, shades: { code: 'SF056', gain: -2 }, arch: { code: 'WP08', gain: -6, rate: 0.8 },
  relic: { code: 'NW08' }, obelisk: { code: 'WP06', gain: -4 }, crate: { code: 'SF089', xz: 1 }, offer: { code: 'SF105', bus: 'ui' }, plaza: { code: 'SF062', gain: -6, wet: 0.5 },
  colosseum: { code: 'SF061', danger: 1 }, flourish: { code: 'RD07', rate: 1.2, gain: -4 }, swipe: { code: 'JB01', gain: -6 }, rolllog: { code: 'WP03', xz: 1 }, stage: { code: 'MP01' },
};
const MAP_TITLE = { desert: 'MP01', ashen: 'MP02', frost: 'MP03', steppe: 'MP04', storm: 'MP05', fen: 'MP06', dawn: 'MP07', vault: 'MP08' };
// one acoustic room per map (audio.js builds the reverb from it): seconds of tail, pre-delay, brightness 0..1, send level
export const ROOMS = {
  desert: { tail: 1.1, pre: 0.012, bright: 0.75, send: 0.14 }, ashen: { tail: 1.6, pre: 0.018, bright: 0.45, send: 0.18 },
  frost: { tail: 2.6, pre: 0.03, bright: 0.9, send: 0.22 }, steppe: { tail: 0.9, pre: 0.01, bright: 0.7, send: 0.12 },
  storm: { tail: 1.8, pre: 0.02, bright: 0.85, send: 0.18 }, fen: { tail: 1.4, pre: 0.015, bright: 0.35, send: 0.2 },
  dawn: { tail: 2.0, pre: 0.025, bright: 0.8, send: 0.18 }, vault: { tail: 4.2, pre: 0.045, bright: 0.4, send: 0.3 },
};
const lc = s => String(s || '').toLowerCase();
const cl = (x, a, b) => Math.max(a, Math.min(b, x));

// note samples the park moments are played with (recorded, one note each): base midi of each
export const NOTE_BASE = { NT_BELL: 72, NT_GLOCK: 79, NT_HARP: 67, NT_CHOIR: 60, NT_BRASS: 60, NT_TIMP: 45, NT_PLUCK: 60, NT_KALIMBA: 72 };
const MAT = { stone: 'STONE', concrete: 'STONE', marble: 'STONE', rock: 'STONE', metal: 'METAL', steel: 'METAL', iron: 'METAL', rail: 'METAL', wood: 'WOOD', timber: 'WOOD', glass: 'GLASS', crystal: 'GLASS',
  ice: 'ICE', snow: 'ICE', chain: 'CHAIN', plank: 'PLANK', board: 'PLANK', gold: 'GOLD', 'gold kerb': 'GOLD', kerb: 'STONE', sand: 'STONE', mud: 'PLANK', grass: 'PLANK', ash: 'STONE', water: 'ICE' };
const mat = m => MAT[String(m || '').toLowerCase()] || (String(m || '').toUpperCase() in { STONE: 1, METAL: 1, WOOD: 1, GLASS: 1, ICE: 1, CHAIN: 1, PLANK: 1, GOLD: 1 } ? String(m).toUpperCase() : 'STONE');

export function createDirector(o) {
  const play = o.play, now = o.now, clock = o.clock || (() => null), key = o.key || (() => null);
  const lis = o.listener || (() => ({ x: 0, z: 0, rightX: 1, rightZ: 0 }));
  const S = { hits: [], kills: [], last: {}, slotT: {}, fireWin: [], heartT: 0, xp: { n: 0, t: -9 }, coin: { n: 0, t: -9 }, map: 'desert', streak: { n: 0, t: -9 } };
  // where a sound sits: distance falloff, pan from the camera's right, a darker filter and more room the further away
  function place(x, z, base = 0) {
    if (x == null || z == null || !isFinite(x)) return { gain: base, pan: 0, wet: ROOMS[S.map].send, d: 0 };
    const L = lis(), dx = x - L.x, dz = z - L.z, d = Math.hypot(dx, dz);
    const pan = d < 1 ? 0 : cl(((dx * (L.rightX ?? 1)) + (dz * (L.rightZ ?? 0))) / d, -1, 1) * cl(d / 6, 0, 1) * 0.75;
    const fall = d <= 7 ? 0 : -18 * Math.log10(d / 7);
    return { gain: base + Math.max(-30, fall), pan, lp: d > 12 ? cl(16000 * Math.pow(12 / d, 1.3), 900, 16000) : 0, wet: ROOMS[S.map].send + cl(d / 90, 0, 0.3), d };
  }
  const gap = (k, s) => { const t = now(); if (t - (S.last[k] ?? -99) < s) return false; S.last[k] = t; return true; };
  const onGrid = (t, w) => { const c = clock(); if (!c) return t; try { return snapToBeat(t, c, w); } catch (e) { return t; } };
  const drive = o.drive || (() => 0);       // 0..1, the run's modifier level: the higher it is, the tighter attacks lock to the band's grid
  const sixteenth = (t, w = 0.045 + 0.035 * drive()) => { const c = clock(); if (!c) return t; const s = 60 / c.bpm / (c.rate || 1) / 4, n = c.startTime + Math.ceil((t - c.startTime) / s - 1e-6) * s; return n - t <= w ? n : t; };
  // lock: every sound the game makes lands on the band's grid. The grid is the 16th, halved until a step is at most 0.14 s, so at slow tempos a sound waits
  // at most about a 32nd (the wait is the price of being in time; the look fires from soundsNow, so sight and sound still land together).
  const gstep = () => { const c = clock(); if (!c) return 0; let s = 60 / c.bpm / (c.rate || 1) / 4; while (s > 0.14) s /= 2; return s; };
  const lock = (t, after = 0) => { const c = clock(), s = gstep(); if (!c || !s) return t; let n = c.startTime + Math.ceil((t - c.startTime) / s - 0.02) * s; if (n < t - 0.003) n += s; return Math.max(n, after); };
  function at(code, P, x = {}) { if (P.gain < -32) return false; return play(code, { pan: P.pan, lp: P.lp, wet: P.wet, ...x, gain: (x.gain || 0) + P.gain }); }

  // a summon attacks: its delivery and element for each layer of its chain, on the band's 16th grid when close to it
  function fire(x, z, slot, id) {
    const t = now(); S.fireWin = S.fireWin.filter(v => t - v < 0.25); if (S.fireWin.length >= 2) return;       // at most 3 attack sounds in any quarter second: a build reads as a rhythm, not a wall
    if (t - (S.slotT[slot] ?? -9) < 0.2) return; S.slotT[slot] = t; S.fireWin.push(t);
    let b = null; try { b = o.buildOf && o.buildOf(id); } catch (e) { b = null; } if (!b || !b.chain || !b.chain.length) { const P = place(x, z, -6); at('JB02', P); return; }
    const big = b.rank ? R.rateRank[b.rank] || 0.6 : 1, P = place(x, z, -5 - Math.min(4, S.fireWin.length - 1)), start = lock(t);
    const EL = new Set(Object.values(R.elementHit)), elOk = gap('el' + slot, 0.5);       // the element colour of a summon's attack at most twice a second, so its rhythm stays clear
    for (const s of attackSounds(b)) if (s.cue && (!EL.has(s.cue) || elOk)) at(s.cue, P, { gain: s.gainDb - (EL.has(s.cue) ? 3 : 0), rate: big * (s.cue.startsWith('SF') ? 1.15 : 1), at: start + s.t });
  }
  // a summon arrives, evolves or fuses: its own cry if it has one, else the job voice with its element textures, sized by form or rank
  function cry(id, extra = 0, rateMul = 1, t0 = 0) {
    let m = null; try { m = o.cryOf && o.cryOf(id); } catch (e) { m = null; } if (!m) return;
    const named = CRY_BY_NAME[m.name], base = now() + t0;
    if (named) { const rate = m.secret ? R.rateSecret : m.god ? R.rateGod : m.rank ? 1 : R.rateBasic[m.tier || 2] / 1.0; play(named, { gain: extra, rate: rate * rateMul, at: base, wet: ROOMS[S.map].send + 0.1 }); return; }
    for (const c of crySounds({ job: m.job, els: m.els || [], tier: m.tier, rank: m.rank, god: m.god, secret: m.secret })) if (c.cue) play(c.cue, { gain: c.gainDb + extra, rate: c.rate * rateMul, at: base, wet: ROOMS[S.map].send + 0.1 });
  }
  // the XP ladder walks the scale of the music that is playing; coins climb a scale step a coin
  function ladder(st, n, code, takes) {
    const t = now(); st.n = t - st.t < 0.6 ? st.n + 1 : 1; st.t = t;
    if (code === 'SF080') return n <= 8 ? play(code, { take: Math.min(8, st.n), bus: 'pickup' }) : 0;
    const k = key(), steps = k && k.scale ? k.scale : [0, 2, 4, 5, 7, 9, 11], i = Math.min(st.n - 1, 13), semi = steps[i % steps.length] + 12 * Math.floor(i / steps.length);
    const T = lock(t, (S.coinAt || 0) + gstep() * 0.98); if (T - t > 0.35) return 0; S.coinAt = T; return play(code, { bus: 'pickup', rate: Math.pow(2, semi / 12), keep: true, take: takes, at: T });
  }
  // ---- park and world-duel moments: built from single recorded notes, chosen from the chord the band is playing, placed on its grid
  const K0 = { root: 50, scale: [0, 2, 3, 5, 7, 9, 10] };
  function chord() { const K = key() && key().scale ? key() : K0, c = clock(), deg = c ? chordAt(now(), c, K) : 0, sc = K.scale, n = sc.length;
    const tone = j => K.root + sc[((deg + j) % n + n) % n] + 12 * Math.floor((deg + j) / n); return { K, c, ext: [0, 2, 4, 7, 9, 11, 14].map(tone) }; }
  const near = (m, reg) => { while (m < reg - 6) m += 12; while (m > reg + 6) m -= 12; return m; };
  function grid(div = 4, t = now()) { const c = clock(); if (!c) return { t0: t + 0.02, step: 0.125 }; const s = 60 / c.bpm / (c.rate || 1) / div, n = c.startTime + Math.ceil((t + 0.01 - c.startTime) / s) * s; return { t0: n, step: s }; }
  function note(code, midi, at_, gain = 0, x = {}) { const c = clock(); return play(code, { rate: Math.pow(2, (midi - NOTE_BASE[code]) / 12) * (c ? c.rate || 1 : 1), at: at_, gain, bus: x.bus || 'pickup', wet: ROOMS[S.map].send + 0.12, pan: x.pan, duck: x.duck }); }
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
  // every set of five plays four tones and a rest, the one lit brazier is heard from far off, and the elites and rivals each have a sound of their own.
  const TOLL_BASE = 50;       // NT_TOLL is the music's own church bell, recorded on D3
  const storyCtx = () => { const k = key(); return k && k.story ? k : null; };
  function toll(t, P, g = 0) { const K = storyCtx(), c = clock(); if (!K) return false; return play('NT_TOLL', { at: t, rate: Math.pow(2, (K.story.bellMidi - TOLL_BASE) / 12) * (c ? c.rate || 1 : 1), gain: (P ? P.gain : -2) + g, pan: P ? P.pan : 0, lp: P ? P.lp : 0, wet: (P ? P.wet : ROOMS[S.map].send) + 0.15, pri: 85, bus: 'sfx' }); }       // the Herald is a threat: his bell rides the battle slider
  const reach = (x, z, base) => { const P = place(x, z, base); if (P.d > 7) P.gain = base - 11 * Math.log10(P.d / 7); return P; };       // a sound that carries a long way
  function storyEvent(type, a, b, c, data) {
    const K = storyCtx(), cl0 = clock(), beatS = cl0 ? 60 / cl0.bpm / (cl0.rate || 1) : 0.6;
    switch (type) {
      case 'announce': if (K && S.map === 'desert' && data === 'elite' && typeof b === 'number') toll(grid(1).t0, reach(b, c, -6)); return false;       // (i, x, z, role): the Grave Herald's bell from where he will walk in; the generic warning still plays
      case 'gatefight': {
        if (!K || S.map !== 'desert') return false;
        const tb = cl0 ? nextBar(now() + 0.05, cl0.startTime, cl0.bpm, cl0.rate) : now() + 0.1, tf = tb + 4 * beatS;      // the bell four times on the beats of the next bar ...
        for (let i = 0; i < 4; i++) toll(tb + i * beatS, null, i === 3 ? 1 : 0);
        play('SF066', { at: tf, rate: 0.55, gain: 4, pri: 99, hush: beatS, holdSet: true }); play('RD10', { at: tf, rate: 0.5, gain: 1, pri: 98 }); play('WP04', { at: tf + 0.03, rate: 0.7, gain: -2, pri: 97 });       // ... and on the fifth beat, where the silence should be, its first footstep; the boss music starts after it
        return true;
      }
      case 'shrinering': {       // the Seal Shrine's gold ring: one note in key, a scale step higher for each part of the ring you hold
        const k = cl(a | 0, 0, 7), on = b !== false && b !== 0, Kk = key(), sc = Kk && Kk.scale ? Kk.scale : [0, 2, 3, 5, 7, 8, 10];
        if (!on) { if (S.ring) { S.ring.h && S.ring.h.stop(0.25); S.ring = null; } return true; }
        const m = near(Kk ? Kk.root : 50, 62) + sc[k % sc.length] + 12 * Math.floor(k / sc.length), rate = Math.pow(2, (m - 60) / 12) * (cl0 ? cl0.rate || 1 : 1), gain = -9 + 5 * cl(typeof c === 'number' ? c : 0.5, 0, 1);
        if (!S.ring) S.ring = { h: o.loop ? o.loop('GL_GOLD', { rate, gain }) : null, k: -1 }; else if (S.ring.h) S.ring.h.set(rate, gain);
        if (S.ring.k !== k) { S.ring.k = k; note('NT_CHOIR', m, grid(2).t0, -8); }       // each new part sings its step, on the band's 8th
        return true;
      }
      case 'fivepass': {         // a set of five with one missing (obelisks, columns, card groups): four tones and a rest as you ride past it, so the missing one is heard as well as seen
        if (!gap('five', 2.5)) return true; const P = place(a, b, -3), G = grid(2), miss = cl(c | 0, 0, 4), ch = chord(), X = ch.ext;
        for (let i = 0; i < 5; i++) if (i !== miss) note('NT_BELL', near(X[0], 72) + (X[i % 3] - X[0]) + 12 * Math.floor(i / 3), G.t0 + i * G.step, P.gain - 3, { pan: P.pan });
        return true;
      }
      case 'brazier': {          // the one lit brazier: its fire carries a long way, so you can find it by ear
        if (b === false || c === false || c === 0) { if (S.brazier) { S.brazier.h && S.brazier.h.stop(0.5); S.brazier = null; } return true; }
        if (!S.brazier && o.loop) S.brazier = { x: a, z: b, h: o.loop('WP_BRAZIER', { gain: -40, pan: 0.001, bus: 'sfx' }) }; else if (S.brazier) { S.brazier.x = a; S.brazier.z = b; }
        return true;
      }
      case 'wardenstep': {       // the Sealed Warden: slow, heavy steps that walk on the band's beats
        if (!gap('wstep', 0.45)) return true; const P = place(a, b, 0), G = grid(1), T = G.t0 - now() < 0.2 ? G.t0 : lock(now());
        at('SF002', P, { rate: 0.5, gain: 3, at: T }); at('RD10', P, { rate: 0.42, gain: -9, at: T }); return true;
      }
      case 'wardenslam': { const P = place(a, b, 2), G = grid(1), T = G.t0 - now() < 0.18 ? G.t0 : lock(now()); at('SF066', P, { at: T, danger: 1, pri: 95 }); at('SF062', P, { at: T, gain: -10, rate: 0.7 }); return true; }       // the shield slam on the beat when the beat is close
      case 'idolcall': {         // the Twin Jackal Idols: two voices, teal high and crimson low; one calls, the other answers two beats later. When one is hurt they swap
        if (!gap('idol', 1.4)) return true; const w = (cl(a | 0, 0, 1) ^ (S.idolSwap ? 1 : 0)), P = place(b, c, 0), G = grid(1);
        at('SF067', P, { rate: w ? 0.84 : 1.26, at: G.t0 }); at('SF067', P, { rate: w ? 1.26 : 0.84, gain: -3, at: G.t0 + 2 * G.step }); return true;
      }
      case 'idolhurt': S.idolSwap = !S.idolSwap; return true;
      case 'rivalcall': {        // a rival's own sound under the call: Brann the Golem Smith strikes an anvil, heavy and slow; Pell the Card Sharp shuffles and flips a coin
        const id = lc(data); if (id === 'brann') { const t0 = grid(1 / 4).t0; for (let i = 0; i < 2; i++) play('SF092', { at: t0 + i * 2 * beatS, rate: 0.7, gain: -2 }); }
        else if (id === 'pell') { const G = grid(4); for (let i = 0; i < 6; i++) play('SF105', { at: G.t0 + i * G.step, gain: -8 + i, rate: 1 + i * 0.03 }); play('SF081', { at: G.t0 + 8 * G.step, rate: 1.2, gain: -2, bus: 'pickup' }); }
        return false;            // the generic rival call plays too
      }
      case 'rivalfuse': case 'rivalraise': {     // Brann fuses (a forge swell), Pell raises the stakes (a riser): each ends exactly on a bar line
        const r = type === 'rivalfuse' ? 1.0 : 1.4, dur = 4 / r, end = cl0 ? nextBar(now() + dur, cl0.startTime, cl0.bpm, cl0.rate) : now() + dur, st = Math.max(now(), end - dur);
        play('SF074', { at: st, rate: r, gain: -4 }); if (type === 'rivalfuse') { for (let i = 0; i < 3; i++) play('SF092', { at: end + i * beatS / 2, rate: 0.62, gain: -1 - i }); note('NT_BRASS', near(chord().ext[0], 48), end, -4); } else play('SF081', { at: end, rate: 1.3, gain: -1, bus: 'pickup' });
        return true;
      }
    }
    return false;
  }
  function storyFrame(t) {
    const K = storyCtx();
    const H = K && o.herald ? o.herald() : null;       // the Grave Herald on the field: the map's bell rings from him, on the music's bell beats (audio.js mutes the music's own bell)
    if (H && clock()) { const ST = storyTimes(t, clock(), K, 0); for (const tb of ST.bells) if (tb - t < 0.25 && tb > (S.heraldLast || 0) + 0.05) { S.heraldLast = tb; toll(tb, reach(H.x, H.z, 2)); } }
    if (S.brazier && S.brazier.h) { const P = reach(S.brazier.x, S.brazier.z, -8); S.brazier.h.set(null, Math.max(-42, P.gain)); S.brazier.h.pan && S.brazier.h.pan(P.pan); }
  }
  function parkEvent(type, a, b, c, data) {
    const ch = chord(), X = ch.ext, up = (i, R) => near(X[0], R) + (X[i % 3] - X[0]) + 12 * Math.floor(i / 3);       // chord tones rising from the root, in a register
    switch (type) {
      case 'parkenter': { const G = grid(4); for (let i = 0; i < 4; i++) note('NT_HARP', up(i, 67), G.t0 + i * G.step, -6); note('NT_CHOIR', up(0, 60), G.t0, -14); return true; }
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
      case 'rivalcall': { const G = grid(1); play('RV03', { at: G.t0, danger: 1 }); note('NT_BRASS', up(0, 60), G.t0, -6); note('NT_BRASS', up(2, 60), G.t0 + G.step / 2, -7); note('NT_TIMP', up(0, 45), G.t0, -6); return true; }
      case 'duelwin': { const G = grid(4); play('RV14', { at: G.t0, gain: -2 }); for (let i = 0; i < 5; i++) note('NT_BRASS', up(i, 60), G.t0 + i * G.step, -6); for (let i = 0; i < 3; i++) note('NT_BELL', up(i, 72) + 12, G.t0 + 5 * G.step, -6); note('NT_TIMP', up(0, 45), G.t0 + 5 * G.step, -3); return true; }
      case 'duellose': { const G = grid(2); play('RV13', { at: G.t0, gain: -2 }); note('NT_TIMP', up(0, 45), G.t0, -4); note('NT_HARP', up(2, 67), G.t0 + G.step, -10); note('NT_HARP', up(0, 67), G.t0 + 2 * G.step, -11); return true; }
      case 'liptrick': { at('LP_' + mat(a), place(b, c, -3), { at: lock(now()) }); return true; }
      case 'parkland': { const v = typeof b === 'number' ? b : 8; play('LD_' + mat(a), { gain: -9 + Math.min(8, v / 2), at: lock(now()) }); return true; }
      case 'grindloop': grind(a, b !== false && b !== 0, typeof c === 'number' ? c : 0.5, data || 0); return true;
    }
    return false;
  }
  function event(type, a, b, c, data) {
    if (storyEvent(type, a, b, c, data)) return;
    if (parkEvent(type, a, b, c, data)) return;
    if (type === 'fire') return fire(a, b, c, data);
    if (type === 'hit') { S.hits.push({ x: b, z: c, f: data | 0, d: a }); return; }
    if (type === 'kill') { S.kills.push({ k: a | 0, x: b, z: c }); return; }
    if (type === 'pickup') {
      if (a === 0) { S.xp.n = now() - S.xp.t < 0.6 ? S.xp.n + 1 : 1; S.xp.t = now(); const n = S.xp.n; const T = lock(now(), (S.xpAt || 0) + gstep() * 0.98); if (T - now() > 0.35) return; S.xpAt = T; if (n <= 8) play('SF080', { take: n, bus: 'pickup', at: T }); else if (gap('xp', 1 / 6)) play('SF080', { take: 7 + (n % 2), gain: -4, bus: 'pickup', at: T }); return; }       // a stream of gems plays as a run on the grid
      if (a === 1) return ladder(S.coin, 0, 'SF081');
      return play('SF082', { bus: 'pickup', at: lock(now()) });
    }
    if (type === 'land') { const hard = c > 9; play(hard ? 'RD10' : 'RD07', { gain: hard ? 0 : -2, at: lock(now()) }); if (hard) play('SF008', { gain: -8, at: lock(now()) }); return; }
    if (type === 'slam' || type === 'slamland') { const P = place(a, b, -1), r = cl((c || 6) / 10, 0.5, 2); at('RD10', P, { rate: 1.1 / Math.sqrt(r), gain: 2 * Math.log2(r), at: lock(now()) }); return; }
    if (type === 'smash') { const P = place(b, c, -2), T = lock(now()); at(a ? 'WP05' : 'WP04', P, { at: T }); if (gap('smashdust', 0.3)) at('SF089', P, { gain: -8, at: T }); return; }
    if (type === 'chip') { if (!gap('chip', 0.09)) return; at('WP04', place(a, b, -12 - (S.last.chipN = ((S.last.chipN || 0) + 1) % 3) * 2), { rate: 1.4, at: lock(now()) }); return; }
    if (type === 'knock') { const T = lock(now()); at('SF013', place(a, b, -6), { rate: 0.9, at: T }); if (gap('knockwhoosh', 0.15)) at('SF009', place(a, b, -10), { at: T }); return; }
    if (type === 'volley') { at('IT03', place(a, b, -4), { at: lock(now()) }); return; }
    if (type === 'hurt') { if (c) return; play('SF014', { gain: 0, pri: 95, danger: 1 }); return; }
    if (type === 'summon') { if (gap('summon' + a, 0.4)) { const T = lock(now()); play('SF020', { gain: -9, at: T }); cry(a, -2, 1, grid(4, T + 0.1).t0 - now()); } return; }       // the throw on the grid, the cry on the band's next 16th
    if (type === 'evolve') { const G = grid(2); play('BK01', { gain: -2, at: G.t0 }); cry(a, 0, 0.9, G.t0 + 2 * G.step - now()); return; }
    if (type === 'fused') { play('GR02', { gain: -2, duck: 4 }); const G = grid(1, now() + 0.8), st = G.step > 0.5 ? G.step / 2 : G.step; for (let i = 0; i < 3; i++) play('GR01', { take: 1 + i, gain: -5, at: G.t0 + i * st }); play('BK02', { at: G.t0 + 3 * st }); cry(a, 1, 1, G.t0 + 3 * st + 0.02 - now()); return; }       // the three graft beats walk the band's beats
    if (type === 'fusionchest' || type === 'lootdrop') { const P = place(b, c, -1); at('CH01', P, { at: lock(now()) }); at('CH02', P, { take: cl((a | 0) + 1, 1, 4), at: grid(4, now() + 0.2).t0 }); return; }
    if (type === 'item' || type === 'boon') { play(['NW06', 'NW07', 'NW08', 'NW09'][cl(a | 0, 0, 3)], { bus: 'pickup', at: grid(4).t0 }); return; }
    if (type === 'trick') { if (/flip|shuvit|impossible|kickflip|heelflip/i.test(data || '')) play('RD12', { gain: -3, at: lock(now()) }); return; }
    if (type === 'sound' && a === 3) { play('DL08', { gain: -4 }); return; }      // a trap fires
    if (type === 'mapintro') { play(MAP_TITLE[a] || 'MP01'); return; }
    const E = SIMPLE[type]; if (!E) return;
    if (E.gap && !gap(type, E.gap)) return; if (!gap('ev' + type, 0.06)) return;
    const P = E.xz && typeof a === 'number' && typeof b === 'number' ? place(a, b, E.gain || 0) : { gain: E.gain || 0, pan: 0, wet: ROOMS[S.map].send };
    at(E.code, P, { rate: E.rate, danger: E.danger, duck: E.duck, bus: E.bus, wet: E.wet ?? P.wet, pri: E.danger ? 90 : undefined, at: E.danger || E.now || E.bus === 'ui' ? undefined : lock(now()) });       // all but danger tells and the rider's own moves land on the grid
  }
  // once a frame: crowds of hits and kills become a few sounds with weight, nearest first; low life brings the heartbeat
  function frame() {
    const t = now(); storyFrame(t);
    for (const k in grinds) { const ch = chord(), m = near(ch.ext[0], 60); if (m !== grinds[k].m && grinds[k].h) { const c = clock(); grinds[k].h.set(Math.pow(2, (m - 60) / 12) * (c ? c.rate || 1 : 1)); grinds[k].m = m; } }       // a grind follows the chord root
    if (S.hits.length) {
      const H = S.hits.map(h => ({ ...h, P: place(h.x, h.z) })).sort((p, q) => p.P.d - q.P.d), n = H.length, thin = -2.5 * Math.log2(n);
      const crit = H.find(h => h.f & 1);
      const T = lock(t);       // hits land on the band's grid
      if (crit && gap('crit', 0.16)) at('SF013', crit.P, { gain: -2, at: T });
      else if (gap('hit', 0.14)) { at('SF012', H[0].P, { gain: -3 + thin * 0.5, at: T }); if (n > 3) at('SF012', H[Math.floor(n / 2)].P, { gain: -7 + thin, rate: 0.9, at: T }); }
      if (crit) { const m = crit.f >> 1; for (const [el, bit] of Object.entries({ fire: 1, lightning: 2, ice: 4, poison: 8, wind: 16, earth: 32, light: 64, dark: 128 })) if (m & bit && gap('critel' + el, 0.3)) at(R.elementHit[el], crit.P, { gain: -10, rate: 1.25, at: T }); }
      S.hits.length = 0;
    }
    if (S.kills.length) {
      const K = S.kills.map(k => ({ ...k, P: place(k.x, k.z) })).sort((p, q) => p.P.d - q.P.d), n = K.length, at0 = lock(t);
      S.streak.n = t - S.streak.t < 2 ? S.streak.n + n : n; S.streak.t = t;
      const kinds = new Set(); for (const k of K) { if (kinds.size >= 2 || kinds.has(k.k)) continue; kinds.add(k.k); const D = KILL[k.k] || KILL[0]; if (gap('kill' + k.k, 0.12) && gap('killany', 0.07)) at(D.code, k.P, { gain: D.gain - 1.5 * Math.log2(n), rate: D.rate, at: at0 }); }
      if (n >= 4 && gap('multikill', 0.25)) at('SF038', K[0].P, { gain: -9 + Math.min(4, n / 3), rate: 1.1, at: at0 });       // a crowd falling at once: one weighty pop under the crumbles
      if (S.streak.n >= 25 && gap('streak', 3)) { const k = key(), r = k ? pitchRate('SF080_8', k) : 1; play('SF080', { take: 8, rate: 1.5, gain: -6, bus: 'pickup', at: onGrid(t, 0.12) }); S.streak.n = 0; }
      S.kills.length = 0;
    }
    const hp = o.hp ? o.hp() : 1; if (hp > 0 && hp < 0.25 && t >= S.heartT) {       // the heartbeat beats with the band: every 2, 1 or half a beat, whichever is nearest the pace low life wants
      const want = 0.95 - 0.4 * (0.25 - hp) / 0.25, c = clock(), b = c ? 60 / c.bpm / (c.rate || 1) : want, n = [2, 1, 0.5].reduce((p, q) => Math.abs(q * b - want) < Math.abs(p * b - want) ? q : p), G = c ? grid(1 / n) : { t0: t + 0.02 };
      play('SF015', { gain: -6 + 6 * (0.25 - hp) / 0.25, pri: 95, at: G.t0 }); S.heartT = G.t0 + n * b - 0.05; }
  }
  function room(map) { S.map = ROOMS[map] ? map : 'desert'; return ROOMS[S.map]; }
  return { event, fire, frame, room, cry, place, grind, state: S };
}
