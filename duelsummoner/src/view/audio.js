// The sound engine (the 28 Nov pack: assets/sound/sound-1127/, kept out of git like the models). Web Audio, view only. Rewritten by the sound thread 28 Nov (same exports as before, plus musicClock and setRoom).
// Graph: every voice -> its own filter (distance), gain, pan -> its bus; a send to the map's room (one convolver, built in code per map) -> master -> a brick-wall limiter -> speakers.
// Buses: music (via the duck), sfx (glue compressor), pickup, ui, ambience, riding. Settings > Sound sliders set them. What plays, where and when is decided by sound-director.js and music-context.js.
const BASE = 'assets/sound/sound-1127/';
import { plan, contextFor, sting, pitchRate, PITCHED, TONAL, sfxRate, chordAt } from './music-context.js';
const BUSES = ['music', 'sfx', 'pickup', 'ui', 'ambience', 'riding'];
const SLIDER = { music: 'volMusic', sfx: 'volBattle', pickup: 'volRewards', ui: 'volInterface', ambience: 'volWorld', riding: 'volBattle' };
const TRIM = { music: -5, sfx: -2.5, pickup: -3, ui: -3, ambience: -3, riding: -3 };       // the bus balance under the sliders (dB)
const db = d => Math.pow(10, d / 20);
const MAX_VOICES = 32;
export const audio = { sounding: [], grp: new Map(), acc: {}, ok: false, ctx: null, bus: {}, takes: new Map(), cues: {}, bufs: new Map(), loading: new Map(), voices: [], last: new Map(), music: null, amb: null, carve: null, beats: {}, vol: {}, playing: 0, costMs: 0, room: null };
let unlocked = false;
// call once at start; it waits for the first press or tap (browsers keep sound off until then)
export async function initAudio(settings) {
  try {
    const [man, mix, beats, acc] = await Promise.all(['manifest.json', 'mix.json', 'beats.json', 'accents.json'].map(f => fetch(BASE + f, { cache: 'no-store' }).then(r => (r.ok ? r.json() : null))));
    if (!man) return false;
    for (const e of man) { const L = audio.takes.get(e.code) || []; L.push(e.file); audio.takes.set(e.code, L); audio.grp.set(e.code, e.group); }
    audio.cues = (mix && mix.cues) || {}; audio.codes = (mix && mix.codes) || {}; audio.mix = mix || {}; audio.beats = beats || {}; audio.acc = acc || {}; audio.ok = true;
  } catch (e) { return false; }
  const go = () => { if (!unlocked) { unlocked = true; build(settings); } if (audio.ctx && audio.ctx.state !== 'running') audio.ctx.resume(); };
  window.addEventListener('keydown', go); window.addEventListener('pointerdown', go); window.addEventListener('touchend', go);
  document.addEventListener('visibilitychange', () => { if (!audio.ctx) return; if (document.hidden) audio.ctx.suspend(); else audio.ctx.resume(); });
  return true;
}
function build(settings) {
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; const ctx = audio.ctx = new AC({ latencyHint: 'interactive' });
  const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -3; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.002; lim.release.value = 0.15; lim.connect(ctx.destination);       // nothing ever clips
  const master = audio.bus.master = ctx.createGain(); master.connect(lim); audio.limiter = lim;
  for (const b of BUSES) { const g = ctx.createGain(); audio.bus[b] = g; if (b === 'sfx') { const c = ctx.createDynamicsCompressor(); c.threshold.value = -18; c.knee.value = 6; c.ratio.value = 4; c.attack.value = 0.003; c.release.value = 0.12; g.connect(c); c.connect(master); } else if (b === 'ambience' || b === 'riding') { const br = ctx.createGain(); g.connect(br); br.connect(master); (audio.breath || (audio.breath = [])).push(br); } else g.connect(master); }       // wind and the board pass a breath gain (see breathe)
  audio.duck = ctx.createGain(); audio.bus.music.disconnect(); audio.bus.music.connect(audio.duck); audio.duck.connect(master);
  audio.verb = ctx.createConvolver(); audio.verbIn = ctx.createGain(); audio.verbOut = ctx.createGain(); audio.verbIn.connect(audio.verb); audio.verb.connect(audio.verbOut); audio.verbOut.connect(master);
  setRoom(audio.roomWant || { tail: 1.4, pre: 0.015, bright: 0.6, send: 0.16 });
  setVolumes(Object.keys(audio.vol).length ? audio.vol : settings || {});
}
// the map's room, built in code (no file): a stereo decaying tail, pre-delay, brightness. room = sound-director ROOMS[map]
export function setRoom(room) {
  audio.roomWant = room; if (!audio.ctx || !room) return; const ctx = audio.ctx, sr = ctx.sampleRate, n = Math.floor(sr * (room.pre + room.tail)), buf = ctx.createBuffer(2, n, sr), p0 = Math.floor(room.pre * sr);
  for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); let lp = 0; const a = 0.15 + 0.8 * room.bright;
    for (let i = p0; i < n; i++) { const t = (i - p0) / sr, env = Math.exp(-6.9 * t / room.tail) * Math.min(1, t / 0.008), k = a * Math.exp(-t * (1.5 - room.bright)); lp += k * ((Math.random() * 2 - 1) - lp); d[i] = lp * env; } }
  audio.verb.buffer = buf; audio.verbOut.gain.value = 0.9; audio.room = room;
}
// Settings > Sound: 0..100 each
export function setVolumes(s) { audio.vol = s || {}; if (!audio.ctx) return; const v = (k, d) => (s[k] === undefined ? d : s[k]) / 100; audio.bus.master.gain.value = Math.pow(v('volMaster', 80), 1.6) * 1.1;
  for (const b of BUSES) audio.bus[b].gain.value = Math.pow(v(SLIDER[b], 70) / 0.7, 1.6) * db(TRIM[b]); }       // sliders are perceptual (power curve), 70 = unity
function load(file) {
  if (audio.bufs.has(file)) return Promise.resolve(audio.bufs.get(file)); if (audio.loading.has(file)) return audio.loading.get(file);
  const wav = /^(RC_|RS_)/.test(file), url = BASE + (wav ? 'loops-wav/' + file + '.wav' : 'ogg/' + file + '.ogg');
  const pr = fetch(url).then(r => (r.ok ? r.arrayBuffer() : Promise.reject(r.status))).then(ab => audio.ctx.decodeAudioData(ab)).then(b => { audio.bufs.set(file, b); return b; }).catch(() => { audio.bufs.set(file, null); return null; });
  audio.loading.set(file, pr); return pr;
}
// warm a list of codes (all their takes) so the first play is on time
export function preload(codes) { if (!audio.ctx) return; for (const c of codes) for (const f of audio.takes.get(c) || []) load(f); }
// play a cue by code. o: { gain dB, rate, take (1-based), pan -1..1, lp Hz (0 = open), wet 0..1 (room send), at (audio time), bus, danger, duck dB, pri }.
// Returns false when it was capped or not loaded yet (it loads for next time).
export function play(code, o) {
  if (!audio.ctx || !audio.ok) return false; const t0 = performance.now(); o = o || {};
  const L = audio.takes.get(code); if (!L || !L.length) { (audio.miss || (audio.miss = new Set())).add(code); return false; }
  const file = o.take ? L[Math.min(L.length, o.take) - 1] : pickTake(code, L), cue = audio.cues[file] || {}, rule = audio.codes[code] || cue, now = audio.ctx.currentTime;
  const last = audio.last.get(code) ?? -1e9; if (Math.abs(Math.max(now, o.at || 0) - last) * 1000 < (rule.minGapMs || 0)) return false;       // the gap is between start times, so notes scheduled ahead (a figure of the same sample) all play
  audio.voices = audio.voices.filter(v => v.end > now); const same = audio.voices.filter(v => v.code === code).length; if (same >= (rule.voiceCap || 4)) return false;
  const pri = (o.pri ?? rule.priority ?? 40) + (o.gain || 0) * 0.5;       // a quiet, far sound gives way first
  if (audio.voices.length >= MAX_VOICES) { const low = audio.voices.reduce((a, v) => (!a || v.pri < a.pri ? v : a), null); if (low && low.pri < pri) { try { low.src.stop(); } catch (e) { /* already stopped */ } audio.voices.splice(audio.voices.indexOf(low), 1); } else return false; }
  const buf = audio.bufs.get(file); if (!buf) { if (!audio.bufs.has(file) && !o._late) { const t = now, take = L.indexOf(file) + 1; load(file).then(b => { if (b && audio.ctx.currentTime - t < 0.3) play(code, { ...o, take, _late: 1 }); }); } return false; }       /* first use: it plays as soon as it has loaded (within 0.3 s), so a summon's first cry is not lost */
  const ctx = audio.ctx, src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = buf;
  const K = audio.musicKey, pitched = PITCHED[file] != null && K, tonal = !pitched && TONAL[file] != null && K && K.scale, when0 = Math.max(now, o.at || 0);
  let keyed = 1, pre = o.rate || 1;
  if (pitched) { keyed = pitchRate(file, K); if (pre !== 1) { keyed = snapScale(PITCHED[file] + 12 * Math.log2(keyed * pre), K, PITCHED[file]); pre = 1; } }       // a ladder note pushed up or down for feel still lands on a note of the key
  else if (tonal) { const c = musicClock(); keyed = sfxRate(file, K, c ? chordAt(when0, c, K) : 0, pre); pre = 1; }       // size and feel first, then onto the chord playing at that moment
  if ((pitched || tonal) && audio.music) keyed *= audio.music.rate;       // the band's tempo lift also lifts its pitch (playbackRate): tuned effects move with it, so they stay exactly in tune
  src.playbackRate.value = keyed * pre * (pitched || tonal || o.rate ? 1 : 1 + (Math.random() - 0.5) * 0.08);       // the untuned rest drift a little
  const hushed = !o.hush && (o.pri ?? 0) < 95 && !(cue.danger || o.danger) && (o.bus || cue.bus || 'sfx') !== 'ui' && (audio.quiet || []).some(([q0, q1]) => when0 >= q0 && when0 < q1);
  g.gain.value = db((o.gain || 0) - (hushed ? 4 : 0));       // a sound that starts inside a story silence plays 4 dB lower, so the silence is heard in a fight too (danger, UI and the moment's own sound stay)
  let head = src; if (o.lp && o.lp < 15000) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; f.Q.value = 0.5; head.connect(f); head = f; }
  head.connect(g); let tail = g; if (o.pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, o.pan)); g.connect(p); tail = p; }
  tail.connect(audio.bus[o.bus || cue.bus || 'sfx'] || audio.bus.sfx);
  const busName = o.bus || cue.bus || 'sfx', wet = o.wet ?? (audio.room ? audio.room.send : 0.15); if (wet > 0.02 && busName !== 'ui' && busName !== 'music') { const s = ctx.createGain(); s.gain.value = wet; tail.connect(s); s.connect(audio.verbIn); }
  const when = Math.max(now, o.at || 0); src.start(when); audio.last.set(code, when);
  audio.playing++; if (audio.log) audio.log.push(code);       /* a test can read what played */
  audio.sounding.push({ code, file, at: when, rate: src.playbackRate.value, gain: o.gain || 0, pan: o.pan || 0, bus: busName, danger: !!(cue.danger || o.danger) }); if (audio.sounding.length > 96) audio.sounding.splice(0, 32);
  audio.voices.push({ code, src, end: when + buf.duration / src.playbackRate.value, pri });
  if (cue.danger || o.danger) duck(4, 0.04, 0.6); if (o.duck) duck(o.duck, 0.05, 1.2);
  if (o.hush) { hush(when, when + o.hush); if (o.holdSet) { audio.holdUntil = when + o.hush; const B = audio.musicCtx && audio.musicCtx.boss; if (B) for (const s of ['A', 'B', 'C', 'E']) load(B.prefix + s); } }       // hush: the band stops for this sound (s); holdSet: a new set (a boss) waits and starts right after it
  audio.costMs += performance.now() - t0; return true;
}
// a looping effect you steer while it plays (grinds): h.set(rate, gainDb, at) moves it, h.stop() fades it out. o: { gain dB, rate, pan, wet, bus }
export function loopStart(code, o = {}) {
  if (!audio.ctx || !audio.ok) return null; const L = audio.takes.get(code); if (!L || !L.length) return null; const ctx = audio.ctx;
  const h = { rate: o.rate || 1, gain: o.gain || 0, dead: false, src: null, g: null,
    set(rate, gainDb, at) { if (rate != null) this.rate = rate; if (gainDb != null) this.gain = gainDb; if (!this.src) return; const t = Math.max(ctx.currentTime, at || 0); this.src.playbackRate.setTargetAtTime(this.rate, t, 0.015); this.g.gain.setTargetAtTime(db(this.gain), t, 0.03); },
    pan(v) { if (this.p) this.p.pan.setTargetAtTime(Math.max(-1, Math.min(1, v || 0)), ctx.currentTime, 0.06); },       // a loop placed in the world (the director moves it)
    stop(fade = 0.08) { this.dead = true; if (!this.src) return; const t = ctx.currentTime; this.g.gain.setTargetAtTime(0, t, fade / 3); try { this.src.stop(t + fade * 2); } catch (e) { /* stopped */ } } };
  load(L[0]).then(buf => { if (!buf || h.dead) return; const src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = buf; src.loop = true; src.playbackRate.value = h.rate; g.gain.value = 0; g.gain.setTargetAtTime(db(h.gain), ctx.currentTime, 0.02);
    src.connect(g); let tail = g; if (o.pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = o.pan; g.connect(p); tail = p; h.p = p; } tail.connect(audio.bus[o.bus || 'riding'] || audio.bus.sfx);
    const s = ctx.createGain(); s.gain.value = o.wet ?? (audio.room ? audio.room.send : 0.15); tail.connect(s); s.connect(audio.verbIn); src.start(); h.src = src; h.g = g; });
  return h;
}
// takes: never the same take twice in a row
function pickTake(code, L) { if (L.length === 1) return L[0]; const prev = audio.lastTake && audio.lastTake[code]; let f; do { f = L[Math.floor(Math.random() * L.length)]; } while (f === prev); (audio.lastTake || (audio.lastTake = {}))[code] = f; return f; }
function duck(dB, a, r) { const g = audio.duck.gain, n = audio.ctx.currentTime; g.cancelScheduledValues(n); g.setTargetAtTime(db(-dB), n, a / 3); g.setTargetAtTime(1, n + 0.3, r / 3); }
// the band's clock for the director's grid: { startTime, bpm, rate } or null before music starts
export function musicClock() { const M = audio.music; return M && audio.ctx ? { startTime: M.lastBar, bpm: M.bpm, rate: M.rate, bar: (M.bars || 1) - 1 } : null; }       // bar: bars played in this set before the current one
// ---- the music (the sound pack's music-context.js decides, this plays it). plan() gives a set of files with a gain each, one tempo and a bpm. A new set: every file starts together, on the
// playing set's next bar line, and the old set fades out over two bars. The same set: gains and tempo move only on bar lines, so a layer never comes in off the beat.
// st: { scene: 'stage' | 'boss' | 'gate' | 'overtime', map (key or code, e.g. 'MU03'), time, mods 0..4, speed 0..1, gear 1..5, overdrive, bossHp 0..1 }
const BAD_SETS = new Set();
export function musicPlan(st) {
  if (!audio.ctx) return; const C = contextFor(st.map, st.time), bar = audio.music ? audio.music.bars || 0 : 0; let P = plan({ ...st, ctx: C, bar }); if (BAD_SETS.has(P.set)) P = plan({ ...st, scene: 'stage', ctx: C, bar });       // a set whose files are not in this build: the stage music carries on
  audio.musicKey = P.key || null; audio.musicCtx = C; audio.musicGate = P.gate || null;
  const now = audio.ctx.currentTime, M = audio.music, hold = audio.holdUntil && now < audio.holdUntil - 0.1;       // a story moment holds the set change (the Arbiter's footstep first)
  if ((!M || M.set !== P.set) && !hold) { if (audio.musicWant !== P.set) { audio.musicWant = P.set; startSet(P); } return; }
  if (!M) return;
  for (const f of P.files) if (f.now) { const L = M.layers[f.file]; if (L && f.gain < L.want) { L.g.gain.setTargetAtTime(f.gain, now, 0.03); L.want = f.gain; } }       // a layer that must go quiet at once (the music's bell, when the Grave Herald takes it)
  while (now >= M.barAt - 0.06) { const at = Math.max(now, M.barAt), bar = 240 / M.bpm / M.rate;       // the bar line: this bar's targets, and the tempo for the bar that starts here
    for (const f of P.files) { const L = M.layers[f.file]; if (!L || L.want === f.gain) continue; L.g.gain.setTargetAtTime(f.gain, at, bar * (f.gain > L.want ? 0.3 : 0.6)); L.want = f.gain; }
    if (P.rate !== M.rate && M.bars % 4 === 0) { for (const k in M.layers) M.layers[k].s.playbackRate.setValueAtTime(P.rate, at); M.rate = P.rate; }       // a key change up (or back) only on a 4-bar phrase line
    const S = C && C.story;
    if (S && M.set.startsWith('stage:') && (M.bars + 1) % (C.bars || 16) === S.fifth[0]) {       // a map's story: the fifth, scheduled a bar ahead so it lands exactly
      const b = 60 / M.bpm / M.rate, a = at + 240 / M.bpm / M.rate + S.fifth[1] * b;
      if (P.gate && M.gate) hush(a, a + P.gate.beats * b);       // Hard: the whole band stops for a bar
      else if (S.stopBeats) breathe(a, a + S.stopBeats * b); }      // the stop written into the music (the desert's night): the world dips with it
    M.lastBar = M.barAt; M.barAt += 240 / M.bpm / M.rate; M.bars = (M.bars || 0) + 1; }
}
// a one-shot of the music (gear up, gear drop, Fusion, an elite, victory, defeat, the descent): the module says which file and when, so the hit lands on the band's beat or bar
const STUNG = {};
export async function musicSting(event, arg) {
  const C = audio.musicCtx, M = audio.music; if (!audio.ctx || !C) return; const last = STUNG[event] || -99; if (audio.ctx.currentTime - last < 6) return; STUNG[event] = audio.ctx.currentTime;   // one sting of a kind at a time
  let S = null; try { S = sting(event, C, arg); } catch (e) { return; } if (!S || !S.file) return;
  const b = await load(S.file); if (!b) return; const now = audio.ctx.currentTime, clock = M ? { startTime: M.lastBar, bpm: M.bpm, rate: M.rate } : { startTime: now, bpm: C.bpm || 100, rate: 1 }; let at = now; try { at = Math.max(now, S.at(now, clock)); } catch (e) { at = now; } if (at - now > 6) at = now;
  const s = audio.ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = clock.rate || 1; s.connect(audio.bus.music); s.start(at);       // at the band's rate: same key, same tempo
  if (S.musicOut && M) { const out = S.musicOut * 60 / M.bpm; for (const k in M.layers) M.layers[k].g.gain.setTargetAtTime(0, at, out); for (const k in M.layers) M.layers[k].want = 0; }
}
async function startSet(P) {
  const hold0 = audio.holdUntil || 0, files = P.files.filter(f => !f.ambience), bufs = await Promise.all(files.map(f => load(f.file))); if (audio.musicWant !== P.set) return;
  if (!bufs.some(Boolean)) { BAD_SETS.add(P.set); audio.musicWant = null; return; }
  const old = audio.music, now = audio.ctx.currentTime, held = hold0 && hold0 > now - 0.6 ? hold0 : 0; audio.holdUntil = 0;       // a held change starts right after the story moment (even if its files were still loading)
  const at = held ? Math.max(now + 0.02, held) : old && old.barAt - now < 4 ? Math.max(now + 0.05, old.barAt) : now + 0.1, M = { key: P.set, set: P.set, layers: {}, bpm: P.bpm, rate: P.rate, t0: at, lastBar: at, barAt: at + 240 / P.bpm / P.rate, bars: 1, gate: audio.ctx.createGain(), hushes: [] };
  M.gate.connect(audio.bus.music);       // every layer of a set passes one gate, so a story stop silences the whole band at once (stings pass it by)
  audio.music = M; for (const [a, b] of audio.hushQ || []) if (b > at) hush(a, b, true);       // a stop already called holds for the new set too
  files.forEach((f, i) => { const b = bufs[i]; if (!b) return; const s = audio.ctx.createBufferSource(), g = audio.ctx.createGain(); s.buffer = b; s.loop = true; s.playbackRate.value = P.rate; g.gain.value = 0; g.gain.setTargetAtTime(f.gain, at, 0.4); s.connect(g); g.connect(M.gate); s.start(at); M.layers[f.file] = { s, g, want: f.gain }; });
  if (old) { const out = 2 * 240 / old.bpm / old.rate; for (const k in old.layers) { const L = old.layers[k]; L.g.gain.setTargetAtTime(0, at, out / 3); try { L.s.stop(at + out * 1.5); } catch (e) { /* stopped */ } } }
  audio.music = M;
}
// the whole band falls silent from t0 to t1 (audio times): in 12 ms, back over 40 ms ending on t1, so the next downbeat lands whole. Stings and effects carry on.
export function hush(t0, t1, again = false) {
  if (!again) { (audio.hushQ || (audio.hushQ = [])).push([t0, t1]); if (audio.hushQ.length > 8) audio.hushQ.shift(); breathe(t0, t1); }
  const M = audio.music; if (!M || !M.gate || !audio.ctx || t1 <= t0) return; const G = M.gate.gain, a = Math.max(audio.ctx.currentTime, t0 - 0.012);
  G.setValueAtTime(1, a); G.linearRampToValueAtTime(0.003, a + 0.012); G.setValueAtTime(0.003, Math.max(a + 0.013, t1 - 0.04)); G.linearRampToValueAtTime(1, t1);
  M.hushes.push([t0, t1]); if (M.hushes.length > 8) M.hushes.shift();
}
// the world holds its breath with the band: in a story silence the wind and the board's own sound dip 6 dB and effects that start inside it play 4 dB lower,
// so the silence is heard even in a fight. Danger, UI and the moment's own sound (the Arbiter's footstep) stay at full.
function breathe(t0, t1) {
  if (!audio.ctx || t1 <= t0) return; (audio.quiet || (audio.quiet = [])).push([t0, t1]); if (audio.quiet.length > 8) audio.quiet.shift();
  if (!audio.breath) return; const a = Math.max(audio.ctx.currentTime, t0 - 0.02);
  for (const B of audio.breath) { const g = B.gain; g.setValueAtTime(1, a); g.linearRampToValueAtTime(0.5, a + 0.04); g.setValueAtTime(0.5, Math.max(a + 0.041, t1 - 0.05)); g.linearRampToValueAtTime(1, t1 + 0.15); }
}
// the beat clock of the playing music, for everything that moves with it; with no music yet it runs at 100 bpm so the look never freezes.
// ph: 0..1 through the beat, pulse: 1 on the beat falling to 0, bar: which beat of four
export function beat() { const M = audio.music; let b = performance.now() / 1000 * 100 / 60, bpm = 100; if (M && audio.ctx) { bpm = M.bpm * M.rate; b = Math.max(0, audio.ctx.currentTime - M.lastBar) * bpm / 60; } const ph = ((b % 1) + 1) % 1; return { ph, pulse: Math.exp(-ph * 4.5), bar: ((Math.floor(b) % 4) + 4) % 4, bpm }; }
export function stopMusic() { const M = audio.music; audio.musicWant = null; if (!M) return; for (const k in M.layers) { try { M.layers[k].s.stop(); } catch (e) { /* stopped */ } } audio.music = null; }
// the map's air under everything: fades in over 2 s, the old one out over 2 s
export async function setAmbience(code) { if (!audio.ctx) return; if (audio.amb && audio.amb.code === code) return; const old = audio.amb; audio.amb = { code, s: null }; const n = audio.ctx.currentTime;
  if (old && old.s) { old.g.gain.setTargetAtTime(0, n, 0.6); try { old.s.stop(n + 3); } catch (e) { /* stopped */ } }
  const b = await load(code); if (!b || !audio.amb || audio.amb.code !== code) return; const s = audio.ctx.createBufferSource(), g = audio.ctx.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; g.gain.setTargetAtTime(1, audio.ctx.currentTime, 0.7); s.connect(g); g.connect(audio.bus.ambience); s.start(); audio.amb = { code, s, g }; }
// the card's carve hiss: three speed loops of the surface played together, gains by speed s (0..1) as in wiring.md; spray on a hard carve; a launch fades it all
export async function carve(surface, s, spray, air) {
  if (!audio.ctx) return; const C = audio.carve || (audio.carve = { surface: null, nodes: null, pending: false });
  if (C.surface !== surface && !C.pending) { C.pending = true; const S = surface.toUpperCase(), files = ['RC_' + S + '_S', 'RC_' + S + '_M', 'RC_' + S + '_F', 'RS_' + S], bufs = await Promise.all(files.map(load)); if (C.nodes) for (const n of C.nodes) { try { n.s.stop(); } catch (e) { /* stopped */ } }
    C.nodes = bufs.map(b => { if (!b) return null; const src = audio.ctx.createBufferSource(), g = audio.ctx.createGain(); src.buffer = b; src.loop = true; g.gain.value = 0; src.connect(g); g.connect(audio.bus.riding); src.start(); return { s: src, g }; }); C.surface = surface; C.pending = false; }
  if (!C.nodes) return; const n = audio.ctx.currentTime, k = air ? 0.03 : 0.15 + 0.85 * Math.pow(s, 1.5), gS = Math.max(0, Math.min(1, 1 - 2 * s)), gM = 1 - Math.abs(2 * s - 1), gF = Math.max(0, Math.min(1, 2 * s - 1)), rate = 0.9 + 0.25 * s, tc = air ? 0.03 : 0.05;
  [gS, gM, gF].forEach((v, i) => { const N = C.nodes[i]; if (!N) return; N.g.gain.setTargetAtTime(v * k * 0.6, n, tc); N.s.playbackRate.setTargetAtTime(rate, n, 0.1); });
  if (C.nodes[3]) C.nodes[3].g.gain.setTargetAtTime(air ? 0 : spray * 0.8 * 0.6, n, 0.05);
}
export function stopCarve() { const C = audio.carve; if (!C || !C.nodes || !audio.ctx) return; for (const N of C.nodes) if (N) N.g.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.1); }

// ---- the look follows what you hear (29 Nov). Three calls for the renderer, once a frame each:
// soundsNow(): the effects whose sound actually starts this frame [{ code, group, strength 0..1, pan, danger }]. Effects snapped to the music grid start later than
//   their game event (up to a 16th), so flashes fired from here land on the same frame as the sound.
// musicAccents(): how hard the music is hitting right now, per kind, 0..1 falling fast after each hit: { kick, back, tune, chord, phrase, next: seconds to the next kick }.
//   Read from accents.json (where every calm stem's kick, backbeat, tune notes and chord rolls fall), weighted by how loud each stem plays now, so a muted layer lights nothing.
// light(mods): one 0..1 value for rim, sky and backlight: phrase lines always, kick from mods 1, backbeat from 2, tune from 3, plus big effect hits.
//   It rises on a hit and falls in about 0.15 s, and at most 3 new peaks a second (the comfort rule): a hit closer than 1/3 s to the last only holds the light up.
const LOOK = { combat: 'hit', block: 'hit', delivery: 'hit', enemy: 'kill', newenemy: 'kill', boss: 'boss', summon: 'summon', creature: 'summon', cryrule: 'summon', family: 'summon', pickup: 'reward', chest: 'reward', legend: 'reward', ride: 'ride', move: 'ride', park: 'ride', rival: 'rival', world: 'world', ui: 'ui' };
const GROUP = c => LOOK[audio.grp.get(c)] || 'other';       // one look per family of sound
let SEEN = 0;
export function soundsNow() {
  if (!audio.ctx) return []; const now = audio.ctx.currentTime, out = [];
  for (const s of audio.sounding) if (s.at > SEEN && s.at <= now + 0.008) out.push({ code: s.code, group: GROUP(s.code), strength: Math.max(0, Math.min(1, db(s.gain) * (s.danger ? 1.2 : 1))), pan: s.pan, danger: s.danger });
  SEEN = now + 0.008; return out;
}
const TAU = { k: 0.13, s: 0.1, n: 0.2, c: 0.3 };
function lastHit(list, pos, L) {       // the latest accent at or before pos (in beats, looping), as [beatsAgo, strength]
  if (!list || !list.length) return null; let lo = 0, hi = list.length - 1, j = -1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (list[m][0] <= pos + 1e-6) { j = m; lo = m + 1; } else hi = m - 1; }
  if (j < 0) { const e = list[list.length - 1]; return [pos + L - e[0], e[1], list[0][0] - pos]; }
  const nx = j + 1 < list.length ? list[j + 1][0] - pos : list[0][0] + L - pos; return [pos - list[j][0], list[j][1], nx];
}
export function musicAccents() {
  const M = audio.music, out = { kick: 0, back: 0, tune: 0, chord: 0, phrase: 0, next: 9, bell: 0, hush: 0 }; if (!M || !audio.ctx) return out;
  const now = audio.ctx.currentTime, bps = M.bpm * M.rate / 60, beats = Math.max(0, (M.bars - 1) * 4 + (now - M.lastBar) * bps);
  const ph = beats % 16; out.phrase = Math.exp(-(ph / bps) / 0.4) * (beats > 0.01 ? 1 : 0);       // every 4 bars
  const S = audio.musicCtx && audio.musicCtx.story;
  if (S && M.set.startsWith('stage:')) {       // the map's story: bell (the four sealers' eyes can kindle on it, even while the Herald holds it) and hush (the fifth: the world holds its breath)
    const LB = (audio.musicCtx.bars || 16) * 4, pos = beats % LB; let ago = 99;
    for (const [b, q] of S.bells) { let d = pos - (b * 4 + q); if (d < 0) d += LB; if (d < ago) ago = d; }
    out.bell = Math.exp(-(ago / bps) / 0.5); const f = S.fifth[0] * 4 + S.fifth[1], hb = audio.musicGate ? audio.musicGate.beats : S.stopBeats;
    if (pos >= f && pos < f + hb) out.hush = 1;
  }
  for (const [a, b] of M.hushes || []) if (now >= a && now < b) out.hush = 1;
  for (const f in M.layers) {
    const A = audio.acc[f]; if (!A) continue; const g = Math.min(1, M.layers[f].g.gain.value / 0.8); if (g < 0.05) continue; const pos = beats % A.loopBeats;
    for (const [k, name] of [['k', 'kick'], ['s', 'back'], ['n', 'tune'], ['c', 'chord']]) {
      const h = lastHit(A[k], pos, A.loopBeats); if (!h) continue; const v = g * h[1] * Math.exp(-(h[0] / bps) / TAU[k]); if (v > out[name]) out[name] = v;
      if (k === 'k' && h[2] / bps < out.next) out.next = h[2] / bps;
    }
  }
  return out;
}
const LT = { v: 0, peakAt: -9, t: 0 };
const BIG = new Set(['SF038', 'SF104', 'RD10', 'BK02', 'GR02', 'CH02', 'SF087', 'RV03', 'RV14']);       // a crowd falling, level up, slam, Fusion, loot, trophy, rival call and win
export function light(mods = 0, fx = null) {
  const a = musicAccents(), now = audio.ctx ? audio.ctx.currentTime : performance.now() / 1000;
  let want = Math.max(a.phrase * 0.9, mods >= 1 ? a.kick * 0.75 : 0, mods >= 2 ? a.back * 0.45 : 0, mods >= 3 ? a.tune * 0.35 : 0, a.bell * 0.6) * (a.hush ? 0.2 : 1);       // in the fifth's silence the light falls away too
  if (fx) for (const s of fx) if (BIG.has(s.code) || s.group === 'boss' || s.danger) want = Math.max(want, Math.max(0.5, s.strength) * (s.danger ? 0.9 : 0.7));       // only the big moments light the world; plain hits and kills do not, or it never goes dark
  const dt = Math.max(0, now - LT.t); LT.t = now; LT.v *= Math.exp(-dt / 0.15);
  if (want > LT.v + 0.08) { if (now - LT.peakAt >= 1 / 3) { LT.v = want; LT.peakAt = now; } else LT.v = Math.max(LT.v, Math.min(want, LT.v + 0.05)); }       // a new flash at most 3 times a second
  return Math.min(1, LT.v);
}
function snapScale(midi, K, base) {       // the nearest note of the key to a pitch, as a playbackRate from base
  if (!K || !K.scale) return Math.pow(2, (midi - base) / 12); const pcs = K.scale.map(s => (K.root + s) % 12), m = Math.round(midi); let best = m;
  for (let d = 0; d <= 2; d++) { if (pcs.includes(((m + d) % 12 + 12) % 12)) { best = m + d; break; } if (pcs.includes(((m - d) % 12 + 12) % 12)) { best = m - d; break; } }
  return Math.pow(2, (best - base) / 12);
}
