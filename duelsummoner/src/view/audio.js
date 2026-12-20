// The sound engine (the 28 Nov pack: assets/sound/sound-1127/, kept out of git like the models). Web Audio, view only. Rewritten by the sound thread 28 Nov (same exports as before, plus musicClock and setRoom).
// Graph: every voice -> its own filter (distance), gain, pan -> its bus; a send to the map's room (one convolver, built in code per map) -> master -> a brick-wall limiter -> speakers.
// Buses: music (via the duck, then the muffle's low-pass), sfx (glue compressor), pickup, ui, ambience, riding, danger (its own glue: the hurt and the boss and gate tells). Settings > Sound sliders set them. What plays, where and when is decided by sound-director.js and music-context.js.
// Memory (29 Nov, weak devices): a music stem decodes to 13 to 26 MB (Float32 stereo, 44.1 or 48 kHz), a stage set of 11 to 117-287 MB. So only the stems that sound (and the few that will soon)
// are decoded and played, a stem that comes in later starts on a bar line at the exact loop offset of the others, and a buffer nothing plays is let go (see load and evict). audio.mem has the numbers.
const BASE = 'assets/sound/sound-1127/';
import { plan, contextFor, sting, pitchRate, PITCHED, TONAL, sfxRate, chordAt } from './music-context.js';
import { MUFFLE, muffleTarget } from './beatvis.js';
const BUSES = ['music', 'sfx', 'pickup', 'ui', 'ambience', 'riding', 'danger'];       // danger: mix.json's danger bus (the hurt, the boss and gate tells), with its own glue so a crowd of hits cannot press it down
const SLIDER = { music: 'volMusic', sfx: 'volBattle', pickup: 'volRewards', ui: 'volInterface', ambience: 'volWorld', riding: 'volBattle', danger: 'volBattle' };
const TRIM = { music: -5, sfx: -2.5, pickup: -3, ui: -3, ambience: -3, riding: -3, danger: -2.5 };       // the bus balance under the sliders (dB)
const db = d => Math.pow(10, d / 20);
const MAX_VOICES = 32;
export const audio = { sounding: [], grp: new Map(), acc: {}, ok: false, ctx: null, bus: {}, takes: new Map(), cues: {}, bufs: new Map(), loading: new Map(), voices: [], last: new Map(), music: null, amb: null, carve: null, beats: {}, vol: {}, playing: 0, costMs: 0, room: null,
  meta: new Map(), dur: new Map(), failAt: new Map(), mem: { bytes: 0, peak: 0, cap: capMB() * 1048576, idle: 120, evicted: 0, decodes: 0, decodeMs: 0 } };       // mem.cap: decoded audio kept (the game may set it); bytes, peak: decoded now and at most
function capMB() { const d = typeof navigator !== 'undefined' ? navigator.deviceMemory : 0; return !d ? 96 : d <= 2 ? 64 : d <= 4 ? 96 : 128; }       // by the device's memory (GB, Chrome rounds it to 0.5, 1, 2, 4, 8): 128 MB lets nearly every layer come in on its bar (measured), 64 MB costs a bar now and then
let unlocked = false;
// call once at start; it waits for the first press or tap (browsers keep sound off until then)
export async function initAudio(settings) {
  try {
    const [man, mix, beats, acc] = await Promise.all(['manifest.json', 'mix.json', 'beats.json', 'accents.json'].map(f => fetch(BASE + f, { cache: 'no-store' }).then(r => (r.ok ? r.json() : null))));
    if (!man) return false;
    for (const e of man) { const L = audio.takes.get(e.code) || []; L.push(e.file); audio.takes.set(e.code, L); audio.grp.set(e.code, e.group); audio.dur.set(e.file, e.dur || 0); }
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
  const fxd = audio.fxDuck = ctx.createGain(); fxd.connect(master);       // the effects' dip under the hurt (play's o.dip)
  for (const b of BUSES) { const g = ctx.createGain(); audio.bus[b] = g; const out = b === 'sfx' || b === 'pickup' || b === 'riding' ? fxd : master; if (b === 'sfx' || b === 'danger') { const c = ctx.createDynamicsCompressor(); c.threshold.value = -14; c.knee.value = 6; c.ratio.value = 3; c.attack.value = 0.005; c.release.value = 0.12; g.connect(c); c.connect(out); } else if (b === 'ambience' || b === 'riding') { const br = ctx.createGain(); g.connect(br); br.connect(out); (audio.breath || (audio.breath = [])).push(br); } else g.connect(out); }       // wind and the board pass a breath gain (see breathe)
  audio.duck = ctx.createGain(); audio.bus.music.disconnect(); audio.bus.music.connect(audio.duck);
  { const f = audio.muffleF = ctx.createBiquadFilter(), g = audio.muffleG = ctx.createGain(), on = !!audio.muffleOn; f.type = 'lowpass'; f.Q.value = MUFFLE.q; f.frequency.value = muffleTarget(on).freq; g.gain.value = muffleTarget(on).gain; const dF = audio.dangerF = ctx.createBiquadFilter(); dF.type = 'lowpass'; dF.Q.value = 0.7; dF.frequency.value = 20000; audio.duck.connect(dF); dF.connect(f); f.connect(g); g.connect(master); }       /* dangerF: the boss fight's low-pass while the rider is in danger (plan().lowpass) */       // the muffle: music only (view/beatvis.js)
  audio.verb = ctx.createConvolver(); audio.verbIn = ctx.createGain(); audio.verbOut = ctx.createGain(); audio.verbIn.connect(audio.verb); audio.verb.connect(audio.verbOut); audio.verbOut.connect(master);
  setRoom(audio.roomWant || { tail: 1.4, pre: 0.015, bright: 0.6, send: 0.16 });
  setVolumes(Object.keys(audio.vol).length ? audio.vol : settings || {});
}
// the map's room, built in code (no file): a stereo decaying tail, pre-delay, brightness. room = sound-director ROOMS[map]
export function setRoom(room) {
  audio.roomWant = room; if (!audio.ctx || !room) return; const ctx = audio.ctx, sr = ctx.sampleRate, nav = typeof navigator !== 'undefined' ? navigator : {}, weak = (nav.deviceMemory && nav.deviceMemory <= 4) || (nav.hardwareConcurrency && nav.hardwareConcurrency <= 4);
  const tail = weak ? Math.min(room.tail, 2.4) : room.tail, n = Math.floor(sr * (room.pre + 0.75 * tail)), buf = ctx.createBuffer(2, n, sr), p0 = Math.floor(room.pre * sr);       // the tail stops at -45 dB (a quarter less work for the convolver); a weak device gets a shorter room (the vault's 4.2 s doubled the audio thread's cost)
  for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); let lp = 0; const a = 0.15 + 0.8 * room.bright;
    for (let i = p0; i < n; i++) { const t = (i - p0) / sr, env = Math.exp(-6.9 * t / tail) * Math.min(1, t / 0.008), k = a * Math.exp(-t * (1.5 - room.bright)); lp += k * ((Math.random() * 2 - 1) - lp); d[i] = lp * env; } }
  audio.verb.buffer = buf; audio.verbOut.gain.value = 0.9; audio.room = room;
}
// the music muffled (a low-pass and a little quieter) while a pick-3 offer or the pause screen is up; both ends ramp over MUFFLE.ramp s. Safe before the sound starts: the graph is built in the state asked for
export function muffle(on) { on = !!on; if (audio.muffleOn === on) return; audio.muffleOn = on; audio.muffleAt = audio.ctx ? audio.ctx.currentTime : 0; if (!audio.ctx || !audio.muffleF) return;
  const t = audio.ctx.currentTime, T = muffleTarget(on), F = audio.muffleF.frequency, G = audio.muffleG.gain;
  for (const [p, v, exp] of [[F, T.freq, true], [G, T.gain, false]]) { p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); if (exp) p.exponentialRampToValueAtTime(v, t + MUFFLE.ramp); else p.linearRampToValueAtTime(v, t + MUFFLE.ramp); } }
// Settings > Sound: 0..100 each
export function setVolumes(s) { audio.vol = s || {}; if (!audio.ctx) return; const v = (k, d) => (s[k] === undefined ? d : s[k]) / 100; audio.bus.master.gain.value = Math.pow(v('volMaster', 80), 1.6) * 1.1;
  for (const b of BUSES) audio.bus[b].gain.value = Math.pow(v(SLIDER[b], 70) / 0.7, 1.6) * db(TRIM[b]); }       // sliders are perceptual (power curve), 70 = unity
// ---- buffers. Short files (effects) decode at once, as before. Long files (stems, stings, ambience: 5 s or more) wait in a queue: what must sound now first, two at a time,
// a guess for later one at a time (a decode briefly needs about its own size again, and a phone has few fast cores). Each buffer counts its bytes and the sources playing it.
// A buffer nothing plays is let go: a long one after mem.idle seconds of audio time, and any when the total passes mem.cap, oldest first (stems before short effects, guesses for later last).
// Never one that plays, a warmed effect, or a stem the music needs now or for its next two phrases (so the cap can be passed, but nothing is decoded twice in a row).
const DQ = []; let busy = 0, seqN = 0;
const isLong = f => (audio.dur.get(f) || 0) >= 5 && /^(M[A-Z]|AM_)/.test(f);       // music stems, stings and ambience; a long effect (the Herald's bell, the brazier) decodes at once like any effect
const meta = f => { let m = audio.meta.get(f); if (!m) audio.meta.set(f, m = { bytes: 0, ref: 0, used: 0, keep: 0, guess: 0, pin: false }); return m; };
const tnow = () => (audio.ctx ? audio.ctx.currentTime : 0);       // audio time: it stops while the tab is hidden, so nothing ages out in the background
const due = f => !audio.bufs.has(f) || (audio.bufs.get(f) === null && !(audio.f404 && audio.f404.has(f)) && tnow() - (audio.failAt.get(f) || 0) > 30);       // not loaded yet, or a failed load whose 30 s are up (load() then fetches again; a missing file never)
function load(file, pri = 1) {
  if (audio.bufs.has(file)) { const b0 = audio.bufs.get(file); if (b0 === null && !(audio.f404 && audio.f404.has(file)) && tnow() - (audio.failAt.get(file) || 0) > 30) audio.bufs.delete(file); else { meta(file).used = tnow(); return Promise.resolve(b0); } }       // a decode that failed (memory pressure on a phone) is tried again after 30 s; a missing file never
  if (audio.loading.has(file)) { const j = DQ.find(q => q.file === file); if (j && pri < j.pri) { j.pri = pri; pump(); } return audio.loading.get(file); }
  const wav = /^(RC_|RS_)/.test(file), url = BASE + (wav ? 'loops-wav/' + file + '.wav' : 'ogg/' + file + '.ogg');
  const get = () => fetch(url).then(r => (r.ok ? r.arrayBuffer() : Promise.reject(r.status))).then(ab => { const t = performance.now(); return audio.ctx.decodeAudioData(ab).then(b => { audio.mem.decodeMs += performance.now() - t; audio.mem.decodes++; return b; }); });
  const pr = (isLong(file) ? new Promise((res, rej) => { DQ.push({ file, pri, n: seqN++, go: () => get().then(res, rej), drop: () => res(undefined) }); pump(); }) : get())
    .then(b => { audio.loading.delete(file); if (b === undefined) return undefined; audio.bufs.set(file, b); const m = meta(file); m.bytes = b.length * b.numberOfChannels * 4; m.used = tnow(); m.keep = Math.max(m.keep || 0, tnow() + 1); audio.mem.bytes += m.bytes; audio.mem.peak = Math.max(audio.mem.peak, audio.mem.bytes); evict(); return b; })
    .catch(e => { audio.loading.delete(file); audio.bufs.set(file, null); audio.failAt.set(file, tnow()); if (e === 404) (audio.f404 || (audio.f404 = new Set())).add(file); return null; });       // (the settled promise leaves audio.loading, so it never holds a buffer)
  audio.loading.set(file, pr); return pr;
}
function pump() { DQ.sort((a, b) => a.pri - b.pri || a.n - b.n); while (DQ.length && busy < (DQ[0].pri === 0 ? 2 : 1)) { const j = DQ.shift(); busy++; j.go().then(() => { busy--; pump(); }); } }
// a source that plays a buffer holds it until it ends
function hold(file, src) { const m = meta(file); m.ref++; src.addEventListener('ended', () => { m.ref--; m.used = tnow(); }, { once: true }); }
function evict() {
  const C = audio.mem, now = tnow(), idle = []; for (const [f, m] of audio.meta) if (m.bytes && !m.ref && !m.pin && !(m.keep > now) && audio.bufs.get(f)) idle.push([f, m]);
  for (const [f, m] of idle) if (m.bytes >= 1048576 && !(m.guess > now) && now - m.used > C.idle) drop(f, m);
  if (C.bytes <= C.cap) return; const rank = m => (m.bytes >= 1048576 ? 0 : 2) + (m.guess > now ? 1 : 0);       // stems first (they free the most), a guess after a buffer no one expects
  idle.sort((a, b) => rank(a[1]) - rank(b[1]) || a[1].used - b[1].used); for (const [f, m] of idle) { if (C.bytes <= C.cap) break; if (m.bytes && (m.bytes >= 1048576 || now - m.used > C.idle)) drop(f, m); }       // a short effect heard lately stays: dropping it would cost a decode on every play
}
function drop(f, m) { audio.bufs.delete(f); audio.mem.bytes -= m.bytes; m.bytes = 0; audio.mem.evicted++; }
// warm a list of codes (all their takes) so the first play is on time
export function preload(codes) { if (!audio.ctx) return; for (const c of codes) for (const f of audio.takes.get(c) || []) { if (!isLong(f)) meta(f).pin = true; load(f); } }       // warmed effects stay
// play a cue by code. o: { gain dB, rate, take (1-based), pan -1..1, lp Hz (0 = open), wet 0..1 (room send), at (audio time), bus, danger (0 = never, even for a danger cue), duck dB, pri,
//   dip dB (the other effects dip under it), hush s (the band stops for that long from its start), holdSet (a new set waits for the hush), muteBell (the music's bell steps aside) }.
// Returns false when it was capped or not loaded yet (it loads for next time). A hush, a held set and a muted bell happen even then: they are the moment, not the sample.
export function play(code, o) {
  if (!audio.ctx || !audio.ok) return false; const t0 = performance.now(); o = o || {};
  if (!o._late && (o.hush || o.muteBell)) {
    const w = Math.max(audio.ctx.currentTime, o.at || 0);
    if (o.hush) { hush(w, w + o.hush); if (o.holdSet) { audio.holdUntil = w + o.hush; const B = audio.musicCtx && audio.musicCtx.boss; if (B) for (const s of ['A', 'B', 'C', 'E']) { const f = B.prefix + s; meta(f).keep = tnow() + 30; load(f, 0); } } }       // hush: the band stops for this sound (s); holdSet: a new set (a boss) waits and starts right after it
    if (o.muteBell) muteBell(w);
  }
  const L = audio.takes.get(code); if (!L || !L.length) { (audio.miss || (audio.miss = new Set())).add(code); return false; }
  const file = o.take ? L[Math.min(L.length, o.take) - 1] : pickTake(code, L), cue = audio.cues[file] || {}, rule = audio.codes[code] || cue, now = audio.ctx.currentTime, start = Math.max(now, o.at || 0);
  const last = audio.last.get(code) ?? -1e9; if (!o.force && Math.abs(start - last) * 1000 < (rule.minGapMs || 0)) return false;       // the gap is between start times, so notes scheduled ahead (a figure of the same sample) all play
  audio.voices = audio.voices.filter(v => v.end > now); const same = audio.voices.filter(v => v.code === code && v.start <= start + 1e-4 && v.end > start).length; if (same >= (rule.voiceCap || 4) && !o.force) return false;       // force: a story moment's own layers (the Arbiter's footstep) pass the per-code limits       // the cap counts the voices sounding when this one starts (not notes still waiting to start)
  const pri = (o.pri ?? rule.priority ?? 40) + (o.gain || 0) * 0.5;       // a quiet, far sound gives way first
  if (audio.voices.length >= MAX_VOICES) { const low = audio.voices.reduce((a, v) => (!a || v.pri < a.pri ? v : a), null); if (low && low.pri < pri) { try { low.src.stop(); } catch (e) { /* already stopped */ } audio.voices.splice(audio.voices.indexOf(low), 1); } else return false; }
  const buf = audio.bufs.get(file) || (o._late && o._late.getChannelData ? o._late : null); if (!buf) { if (due(file) && !o._late) { const take = L.indexOf(file) + 1; load(file, 0).then(b => { if (b && audio.ctx.currentTime < start + 0.3) play(code, { ...o, take, _late: b }); }); } return false; }       /* first use: it plays as soon as it has loaded (up to 0.3 s after its start), so a summon's first cry is not lost */
  const ctx = audio.ctx, src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = buf;
  const S0 = audio.music ? sounding(start) : null, K = S0 && S0.K !== undefined ? S0.K : audio.musicKey, pitched = PITCHED[file] != null && K, tonal = !pitched && TONAL[file] != null && K && K.scale, when0 = start, danger = o.danger != null ? !!o.danger : !!cue.danger;
  let keyed = 1, pre = o.rate || 1;
  if (pitched) { keyed = pitchRate(file, K); if (pre !== 1) { keyed = snapScale(PITCHED[file] + 12 * Math.log2(keyed * pre), K, PITCHED[file]); pre = 1; } }       // a ladder note pushed up or down for feel still lands on a note of the key
  else if (tonal) { const c = musicClock(when0); keyed = sfxRate(file, K, c ? chordAt(when0, c, K) : 0, pre); pre = 1; }       // size and feel first, then onto the chord playing at that moment
  if ((pitched || tonal) && audio.music) keyed *= rateAt(sounding(when0), when0);       // the band's tempo lift also lifts its pitch (playbackRate): tuned effects move with it (the rate at the moment they sound), so they stay exactly in tune
  src.playbackRate.value = keyed * pre * (pitched || tonal || o.rate ? 1 : 1 + (Math.random() - 0.5) * 0.08);       // the untuned rest drift a little
  const busName = o.bus || cue.bus || 'sfx';
  const hushed = !o.hush && (o.pri ?? 0) < 95 && !danger && busName !== 'ui' && (audio.quiet || []).some(([q0, q1]) => when0 >= q0 && when0 < q1);
  g.gain.value = db((o.gain || 0) - (hushed ? 4 : 0));       // a sound that starts inside a story silence plays 4 dB lower, so the silence is heard in a fight too (danger, UI and the moment's own sound stay)
  let head = src; if (o.lp && o.lp < 15000) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; f.Q.value = 0.5; head.connect(f); head = f; }
  head.connect(g); let tail = g; if (o.pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, o.pan)); g.connect(p); tail = p; }
  tail.connect(audio.bus[busName] || audio.bus.sfx);
  const wet = o.wet ?? (audio.room ? audio.room.send : 0.15); if (wet > 0.02 && busName !== 'ui' && (busName !== 'music' || o.wet != null)) { const s = ctx.createGain(); s.gain.value = wet; tail.connect(s); s.connect(audio.verbIn); }       // (a note played with the music, like the eclipse's choir, asks for its room)
  const when = start; src.start(when); hold(file, src); audio.last.set(code, when);
  audio.playing++; if (audio.log) audio.log.push(code);       /* a test can read what played */
  audio.sounding.push({ code, file, at: when, rate: src.playbackRate.value, gain: o.gain || 0, pan: o.pan || 0, bus: busName, danger }); if (audio.sounding.length > 96) audio.sounding = audio.sounding.filter(s => s.at > now - 0.25).slice(-192);       // (a sound scheduled seconds ahead stays until it has started)
  audio.voices.push({ code, src, start: when, end: when + buf.duration / src.playbackRate.value, pri });
  if (danger && !o.hush) duck(4, 0.04, 0.6, when); if (o.duck) duck(o.duck, 0.05, 1.2, when); if (o.dip) fxDip(o.dip, 0.25, when);       // the duck lands with the sound (a scheduled tell), never for a sound that stops the band itself (the Arbiter's footstep)
  audio.costMs += performance.now() - t0; return true;
}
// the music's own bell (the story's bell stem) steps aside from audio time t: the Stone Arbiter's four bells take its bar (the set changes after it)
function muteBell(t) { const M = sounding(t), C = (M && M.C) || audio.musicCtx, S = C && C.story; if (!M || !S || !S.bellStem) return; const L = M.layers[C.stage + S.bellStem]; if (!L) return; const c = Math.max(audio.ctx.currentTime, t - 0.03); L.g.gain.cancelScheduledValues(c); L.g.gain.setTargetAtTime(0, c, 0.01); L.want = 0; L.off = M.bars; M.bellMute = t + 240 / M.bpm / M.rate; }
// a looping effect you steer while it plays (grinds): h.set(rate, gainDb, at) moves it, h.stop() fades it out. o: { gain dB, rate, pan, wet, bus }
export function loopStart(code, o = {}) {
  if (!audio.ctx || !audio.ok) return null; const L = audio.takes.get(code); if (!L || !L.length) return null; const ctx = audio.ctx;
  const h = { rate: o.rate || 1, gain: o.gain || 0, dead: false, src: null, g: null,
    set(rate, gainDb, at) { if (rate != null) this.rate = rate; if (gainDb != null) this.gain = gainDb; if (!this.src) return; const t = Math.max(ctx.currentTime, at || 0); this.src.playbackRate.setTargetAtTime(this.rate, t, 0.015); this.g.gain.setTargetAtTime(db(this.gain), t, 0.03); },
    pan(v) { if (this.p) this.p.pan.setTargetAtTime(Math.max(-1, Math.min(1, v || 0)), ctx.currentTime, 0.06); },       // a loop placed in the world (the director moves it)
    stop(fade = 0.08) { this.dead = true; if (!this.src) return; const t = ctx.currentTime; this.g.gain.setTargetAtTime(0, t, fade / 3); try { this.src.stop(t + fade * 2); } catch (e) { /* stopped */ } } };
  load(L[0]).then(buf => { if (!buf || h.dead) return; const src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = buf; src.loop = true; src.playbackRate.value = h.rate; g.gain.value = 0; g.gain.setTargetAtTime(db(h.gain), ctx.currentTime, 0.02);
    src.connect(g); let tail = g; if (o.pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = o.pan; g.connect(p); tail = p; h.p = p; } tail.connect(audio.bus[o.bus || 'riding'] || audio.bus.sfx);
    const s = ctx.createGain(); s.gain.value = o.wet ?? (audio.room ? audio.room.send : 0.15); tail.connect(s); s.connect(audio.verbIn); src.start(); hold(L[0], src); h.src = src; h.g = g; });
  return h;
}
// takes: never the same take twice in a row
function pickTake(code, L) { if (L.length === 1) return L[0]; const prev = audio.lastTake && audio.lastTake[code]; let f; do { f = L[Math.floor(Math.random() * L.length)]; } while (f === prev); (audio.lastTake || (audio.lastTake = {}))[code] = f; return f; }
function fxDip(dB, hold, at) { const g = audio.fxDuck.gain, n = audio.ctx.currentTime, t = Math.max(n, at || n); g.cancelScheduledValues(n); g.setValueAtTime(g.value, n); g.setTargetAtTime(db(-dB), t, 0.004); g.setTargetAtTime(1, t + hold, 0.06); }       // the hurt owns its moment: hits, kills, pickups and the card dip under it for a quarter second
function duck(dB, a, r, at) { const g = audio.duck.gain, n = audio.ctx.currentTime, t = Math.max(n, at || n); g.cancelScheduledValues(t); g.setTargetAtTime(db(-dB), t, a / 3); g.setTargetAtTime(1, t + 0.3, r / 3); }       // (a duck already under way holds until this one starts)
// the band's clock for the director's grid: { startTime, bpm, rate } or null before music starts
export function musicClock(t) {       // the band sounding at audio time t (default now). bar: bars played in this set before the current one; next: the next bar line, nextRate: the rate it brings (a key change); set: which set (a map's story keeps to its stage music); key: its key
  const M = audio.music; if (!M || !audio.ctx) return null; const n = audio.ctx.currentTime, tq = t ?? n, O = sounding(tq);
  if (O === M && !(M.barAt < n - 0.01)) return { startTime: M.lastBar, bpm: M.bpm, rate: M.rate, bar: (M.bars || 1) - 1, next: M.barAt, nextRate: M.rateNext || M.rate, set: M.set, key: M.K };
  if (O === M) { const k = Math.max(0, Math.floor(posAt(M, tq) / M.barLen + 1e-9));       // a bar line nobody handled (an offer, a pause, a new set loading): the band never stepped there, so the clock counts on at its own rate from where its loop is
    return { startTime: timeAtB(M, k * M.barLen), bpm: M.bpm, rate: M.rate, bar: k, next: timeAtB(M, (k + 1) * M.barLen), nextRate: M.rate, set: M.set, key: M.K }; }
  const k = Math.max(0, Math.floor(posAt(O, tq) / O.barLen + 1e-9)), s0 = timeAtB(O, k * O.barLen), nx = Math.min(timeAtB(O, (k + 1) * O.barLen), M.t0);       // a new set is planned ahead: until its first downbeat the clock is the old band's, which is still the one sounding
  return { startTime: s0, bpm: O.bpm, rate: O.rate, bar: k, next: nx, nextRate: nx >= M.t0 - 1e-4 ? M.rate : O.rate, set: O.set, key: O.K, then: { at: M.t0, bpm: M.bpm, rate: M.rate, set: M.set, key: M.K } };       // then: the set that starts at its first downbeat
}
// ---- the music (the sound pack's music-context.js decides, this plays it). plan() gives a set of files with a gain each, one tempo and a bpm. A new set: its sounding files start together, on the
// playing set's next bar line, and the old set fades out over two bars. The same set: gains and tempo move only on bar lines, so a layer never comes in off the beat.
// Only the layers that sound are decoded and running (29 Nov, weak devices). A layer that comes in later starts on a bar line at the exact loop offset of the others (musicPos, from the
// set's start and every key change since, so the stems stay sample-locked), and one that has been silent for 4 bars stops (its buffer stays while the cache has room).
// st: { scene: 'stage' | 'boss' | 'gate' | 'arena' | 'overtime', seals, exposed, map (key or code, e.g. 'MU03'), time, mods 0..4, speed 0..1, gear 1..5, overdrive, bossHp 0..1 }
const BAD_SETS = new Set(), MENU_SETS = new Set(['title', 'select', 'shop']);
const AHEAD = 0.1;       // a bar line is handled up to 0.1 s ahead (a 20 fps frame still makes it); a key change or a new layer never goes in once it is under 10 ms away
const posAt = (M, t) => { const a = t < M.ax.t ? M.ax0 : M.ax; return a.p + (t - a.t) * a.r; };       // seconds of music (buffer time) since the set started, at audio time t
const timeAt = (M, p) => M.ax.t + (p - M.ax.p) / M.ax.r;
const timeAtB = (M, p) => (M.ax0 && M.ax0 !== M.ax && p < M.ax.p ? M.ax0.t + (p - M.ax0.p) / M.ax0.r : timeAt(M, p));       // a position before the latest key change counts at the old rate
// the band the listener hears at audio time t: startSet makes a new set the current one as soon as it plans it, up to a bar before its first downbeat; until then the old set is the one sounding
function sounding(t) { const M = audio.music, O = audio.musicPrev; return O && M && O !== M && t < M.t0 - 1e-4 ? O : M; }
// where the band is in its loop at audio time t (default now), in seconds of the loop, or null without music
export function musicPos(t) { if (!audio.ctx) return null; const t1 = t ?? audio.ctx.currentTime, M = sounding(t1); if (!M) return null; const p = posAt(M, t1); return ((p % M.len) + M.len) % M.len; }
export function musicPlan(st) {
  if (!audio.ctx) return; const C = contextFor(st.map, st.time), bar = audio.music ? audio.music.bars || 0 : 0, mk = b => { const Q = plan({ ...st, ctx: C, bar: b }); return BAD_SETS.has(Q.set) ? plan({ ...st, scene: 'stage', ctx: C, bar: b }) : Q; };       // a set whose files are not in this build: the stage music carries on
  const P = mk(bar); audio.musicKey = P.key || null; audio.musicCtx = C; audio.musicGate = P.gate || null;
  { const lp = P.lowpass || 20000; if (audio.dangerF && audio.lowpassAt !== lp) { audio.lowpassAt = lp; audio.dangerF.frequency.setTargetAtTime(lp, audio.ctx.currentTime, lp < 20000 ? 0.15 : 0.4); } }       // the rider in danger in a boss fight: the music goes under, and opens again over about a second
  if (C && C.story && audio.storyWarm !== C.stage) { audio.storyWarm = C.stage; preload(['NT_TOLL', 'SF066', 'RD10', 'WP04', 'NT_CHOIR', 'SF067', 'SF002', 'SF062', 'GL_GOLD', 'NT_BELL', 'WP_BRAZIER', 'SF074', 'SF092', 'SF105']); }       // the story's one-shots are warm before their moment (the Arbiter's first footstep, the eclipse)
  const now = audio.ctx.currentTime, M = audio.music, held = audio.holdUntil && now < audio.holdUntil - 0.1;       // a story moment holds the set change (the Arbiter's footstep first)
  if (audio.musicPrev && M && now > M.t0 + 1) audio.musicPrev = null;       // the old band is out of musicClock's reach once the new set has played a second: let it go
  if ((!M || M.set !== P.set) && !held) { if (audio.musicWant !== P.set) { audio.musicWant = P.set; startSet(mk(1), st, C); } return; }       // a new set is planned for its own first bar (not the old set's phrase)
  if (held && M && M.set !== P.set) { audio.heldWant = P.set; if (!audio.heldT) { const Q = mk(1); audio.heldT = setTimeout(() => { audio.heldT = 0; if (!audio.holdUntil || audio.heldWant !== Q.set || audio.musicWant === Q.set || (audio.music && audio.music.set === Q.set)) return; audio.musicWant = Q.set; startSet(Q, st, C); }, Math.max(0, (audio.holdUntil - 0.12 - now) * 1000)); } }       // the held change starts on time even when the game stops calling (an offer or a pause during the moment)
  if (!M) return; const same = M.set === P.set;       // (while a change is held, the playing set keeps its own plan, its key above all, and only counts its bars)
  if (same && audio.holdUntil && now >= audio.holdUntil) audio.holdUntil = 0;       // a hold that nothing waited for (the eclipse with no boss) ends with its moment, so a later change still waits for a bar line
  if (same) { M.st = st; M.C = C; }
  const S = same && C && C.story, LB = (C && C.bars) || 16, fifth = S && M.set.startsWith('stage:') ? S.fifth[0] : -1, bellBar = b => !S || !M.set.startsWith('stage:') || !S.bells.some(q => q[1] === 0) || S.bells.some(q => q[0] === b % LB && q[1] === 0);       /* (only the stage set carries the story's bell: a boss set's hushed layers come back on any bar line) */
  if (same) for (const f of P.files) if (f.now) { const L = M.layers[f.file]; if (L && f.gain < L.want) { L.g.gain.cancelScheduledValues(now); L.g.gain.setTargetAtTime(f.gain, now, 0.03); L.want = f.gain; L.off = f.gain > 0 ? null : M.bars; } }       // a layer that must go quiet at once (the music's bell, when the Grave Herald takes it)
  let moved = false;
  while (now >= M.barAt - AHEAD) { const T = M.barAt, late = now > T - 0.01, bar = 240 / M.bpm / M.rate; moved = true;       // the bar line T: this bar's targets, and the tempo for the bar that starts there
    if (same && !late) {       // a line handled late (a stall, or no musicPlan through a pause or an offer) only moves the count: the next line on time brings the new gains and key, so nothing comes in mid-bar
      if (P.rate !== M.rate && !held && M.bars % 4 === 0 && M.bars % LB !== fifth) {       // a key change up (or back) only on a 4-bar phrase line, ahead of it (a missed line waits for the next), never on the fifth's own bar
        const sr = audio.ctx.sampleRate, K = Math.ceil(T * sr / 128 - 1e-6), ta = K * 128 / sr, te = (K * 128 - 0.25) / sr, p = posAt(M, ta);       // playbackRate is k-rate: it moves on the first 128-frame block at or after the line, so the clock moves there too
        for (const k in M.layers) M.layers[k].s.playbackRate.setValueAtTime(P.rate, te); M.ax0 = M.ax; M.ax = { t: ta, p, r: P.rate }; M.rateAt = te; M.lineAt = T; M.rate = P.rate; }
      for (const f of P.files) { if (f.ambience) continue; const L = M.layers[f.file];
        const back = f.now && f.gain > (L ? L.want : 0); if (back && (!bellBar(M.bars) || T < (M.bellMute || 0) - 0.01)) continue;       // the music's bell comes back whole, on a bar that rings (a fade would swell the bell in), never in the Arbiter's bar
        if (!L) { if (f.gain > 0) { const b = audio.bufs.get(f.file); if (b) startLayer(M, f.file, b, back ? T - 0.012 : T, f.gain, back ? 0.004 : bar * 0.3); else if (due(f.file)) load(f.file, 0); } continue; }       // not decoded yet: it comes in on the first bar line after it is
        if (L.want === f.gain) continue;
        if (back) { L.g.gain.setTargetAtTime(f.gain, T - 0.012, 0.004); L.want = f.gain; L.off = null; continue; }
        L.g.gain.setTargetAtTime(f.gain, T, bar * (f.gain > L.want ? 0.3 : 0.6)); L.want = f.gain; L.off = f.gain > 0 ? null : M.bars; }
    }
    if (same && fifth >= 0 && (M.bars + 1) % LB === fifth) {       // a map's story: the fifth, from the bar line itself a bar ahead (no key change can move it: see above); a fifth that went by in a stall is skipped, never moved
      const b = 60 / M.bpm / M.rate, a = timeAt(M, (M.bars + 1) * M.barLen) + S.fifth[1] * b;
      if (a > now + 0.02) { if (P.gate && M.gate) hush(a, a + P.gate.beats * b, false, false);       // Hard: the whole band stops for a bar (that set's own stop: it does not carry into a new set)
        else if (S.stopBeats) breathe(a, a + S.stopBeats * b); } }      // the stop written into the music (the desert's night): the world dips with it
    for (const k in M.layers) { const L = M.layers[k]; if (L.want === 0 && L.off != null && M.bars - L.off >= 4) { try { L.s.stop(Math.max(now, T)); } catch (e) { /* stopped */ } delete M.layers[k]; } }       // silent for 4 bars (-58 dB by now): stop it
    const b0 = M.bars; M.bars = b0 + 1; M.lastBar = timeAt(M, b0 * M.barLen); M.barAt = timeAt(M, M.bars * M.barLen); }
  M.rateNext = same && !held && P.rate !== M.rate && M.bars % 4 === 0 && M.bars % LB !== fifth ? P.rate : M.rate;       // the rate the next bar line will bring (for notes scheduled past it: musicClock().nextRate)
  if (moved && same) prefetch(M);
}
// the band's rate at audio time t: before a key change that has been set, the old rate; past the next bar line, the rate that line brings (an old band on its way out, or a line nobody handled, brings none)
const rateAt = (M, t) => (M.ax0 && t < (M.lineAt ?? M.rateAt ?? 0) - 0.002 ? M.ax0.r : t >= M.barAt - 0.002 && M.rateNext && M === audio.music && !(M.barAt < tnow() - 0.01) ? M.rateNext : M.rate);       // the band's rate for a sound that starts at t: one on a key step's line takes the new rate (the stems move on the next 128-frame block)
// the next likely layers of this set, decoded ahead: the tunes of the next two phrases always (they take turns by phrase), and into free room only (a guess never pushes a buffer out)
// a step of mods (up, then down), speed (a step, then either end), boss life or menu, then the park groove, the duel drive and the small stings
function prefetch(M) {
  const st = M.st, C = M.C; if (!st || !C || !audio.ctx) return; const now = tnow(), b = M.bars, L = new Map(), Q = { ...st, ctx: C, bar: b }, nx = (Math.floor(b / 16) + 1) * 16, m0 = st.mods | 0, up = Math.min(4, m0 + 1), dn = Math.max(0, m0 - 1), sp = st.speed || 0;
  const add = (P, r) => { if (P.set !== M.set) return; for (const f of P.files) if (!f.ambience && f.gain > 0 && !(L.get(f.file) <= r)) L.set(f.file, r); };
  add(plan(Q), 0); add(plan({ ...Q, bar: nx }), 1); add(plan({ ...Q, bar: nx + 16 }), 1);
  for (const R of [{ mods: up }, { mods: up, bar: nx }, { speed: Math.min(1, sp + 0.3) }, { speed: Math.max(0, sp - 0.3) }, { mods: dn }, { speed: 1 }, { speed: 0 }, { bossHp: 0.1 }, { bossEngaged: true }, { bossPhase2: true }, { menuLevel: Math.min(3, (st.menuLevel | 0) + 1) }]) add(plan({ ...Q, ...R }), 2);
  if (!(st.park > 0)) add(plan({ ...Q, park: 1 }), 3); if (!st.duel) add(plan({ ...Q, duel: true }), 3);
  if (C.shots) for (const f of [C.shots.fusion, C.shots.elite, 'GU01', 'GU02', 'GU03', 'GU04', 'GD01']) if (f && !L.has(f)) L.set(f, 3);
  const keepTo = now + 2 * 240 / M.bpm / M.rate + 1; for (const [f, r] of L) { const m = meta(f); if (r <= 1) m.keep = keepTo; else m.guess = keepTo; }
  for (let i = DQ.length - 1; i >= 0; i--) if (DQ[i].pri === 2 && !L.has(DQ[i].file)) DQ.splice(i, 1)[0].drop();       // a guess that is no longer likely is not decoded
  const est = f => (audio.dur.get(f) || 0) * audio.ctx.sampleRate * 8; let room = audio.mem.cap - audio.mem.bytes; for (const f of audio.loading.keys()) room -= est(f); for (const [f, r] of [...L].sort((x, y) => x[1] - y[1])) { if (!due(f) || audio.loading.has(f)) continue; const e = est(f); if (r >= 2 && e > room) continue; room -= e; load(f, r === 0 ? 0 : 2); }
  evict();
}
function startLayer(M, file, b, at, gain, tau) {       // a looping stem from audio time at, at the band's exact place in the loop and on its tempo (and its pending key change)
  const ctx = audio.ctx, s = ctx.createBufferSource(), g = ctx.createGain(), d = b.duration, pre = at < M.ax.t, off = posAt(M, at);
  s.buffer = b; s.loop = true; s.playbackRate.value = pre ? M.ax0.r : M.ax.r; if (pre) s.playbackRate.setValueAtTime(M.ax.r, M.rateAt);
  g.gain.value = 0; g.gain.setTargetAtTime(gain, at, tau); s.connect(g); g.connect(M.gate || audio.bus.music); s.start(at, ((off % d) + d) % d); hold(file, s); M.layers[file] = { s, g, want: gain, off: null };
}
// a one-shot of the music (gear up, gear drop, Fusion, an elite, victory, defeat, the descent): the module says which file and when, so the hit lands on the band's beat or bar
const STUNG = {};
export async function musicSting(event, arg) {
  const C = audio.musicCtx; if (!audio.ctx || !C) return; const last = STUNG[event] || -99; if (audio.ctx.currentTime - last < 6) return; STUNG[event] = audio.ctx.currentTime;   // one sting of a kind at a time
  let S = null; try { S = sting(event, C, arg); } catch (e) { return; } if (!S || !S.file) return;
  const b = await load(S.file); if (!b) return; const now = audio.ctx.currentTime, h0 = S.hit || 0, raw = (n0, c) => { try { const v = S.at(n0, c); return Number.isFinite(v) ? v : now; } catch (e) { return now; } };
  const c0 = musicClock() || { startTime: now, bpm: C.bpm || 100, rate: 1, bar: 0 }, r0 = c0.rate || 1;       // the band you hear now
  const T = S.musicOut ? 0 : c0.then ? c0.then.at : c0.next > now && c0.nextRate && Math.abs(c0.nextRate - r0) > 1e-6 ? c0.next : 0;       // the one change ahead: a planned set's first downbeat, or a key step on the next line (an end sting takes the band out, so it has none to follow)
  const c1 = !T ? null : c0.then ? { startTime: T, bpm: c0.then.bpm, rate: c0.then.rate || 1, bar: 0 } : { startTime: T, bpm: c0.bpm, rate: c0.nextRate, bar: (c0.bar | 0) + 1 }, r1 = c1 ? c1.rate : r0;
  const onBar = (n0, c) => { const rc = c.rate || 1, bl = 240 / c.bpm / rc; return c.startTime + Math.ceil((n0 + h0 / rc - c.startTime) / bl - 1e-6) * bl - h0 / rc; };       // the start that puts the hit on the band's first bar line it can reach
  const place = R => { let at = Math.max(now, R(now, { startTime: c0.startTime, bpm: c0.bpm, rate: r0, bar: c0.bar })), r = r0, sw = 0;       // on this band's grid at its rate; sw: the change it then plays through
    if (c1 && at + h0 / r0 > T + 0.002) {       // the hit falls past the change: on the grid the change starts, at the rate it brings
      const e = now >= T ? now + h0 / r1 : (T - now) * r0 >= h0 ? T : T + (h0 - (T - now) * r0) / r1, H = Math.max(e, R(Math.max(e, T) - h0 / r1 - 1e-6, c1) + h0 / r1);       // e: the earliest hit from a start now
      if (H - h0 / r1 >= T - 1e-4) { at = Math.max(now, H - h0 / r1); r = r1; } else { at = Math.max(now, T - (h0 - (H - T) * r1) / r0); sw = T; }       // all after the change, or begun on this band and carried over it
    } else if (c1 && at >= T - 1e-4) r = r1;       // it starts on the change itself
    else if (c1 && at + b.duration / r0 > T) sw = T;       // the hit on or before the change: its tail moves with the band
    return [at, r, sw]; };
  let [at, r, sw] = place(raw); if (at - now > 6) [at, r, sw] = place(onBar);       // a wait over 6 s (a long pre-roll looking ahead for its chord on a slow map): the first bar line the hit can reach instead
  if (at - now > 6) { at = now; r = r0; sw = T > now ? T : 0; }
  const s = audio.ctx.createBufferSource(), sr = audio.ctx.sampleRate; s.buffer = b; s.playbackRate.value = r; if (sw) s.playbackRate.setValueAtTime(r1, (Math.ceil(sw * sr / 128 - 1e-6) * 128 - 0.25) / sr);       // playbackRate is k-rate: it moves on the same 128-frame block as the band's stems
  s.connect(audio.bus.music); s.start(at); hold(S.file, s);
  if (event === 'bossFall') audio.holdUntil = Math.max(audio.holdUntil || 0, at + b.duration / r - 1.5);       // the boss's fall sting rings out before the stage music comes back
  if (S.musicOut) for (const X of new Set([audio.music ? sounding(at) : null, audio.music])) if (X) { const out = S.musicOut * 60 / X.bpm; for (const k in X.layers) { const G = X.layers[k].g.gain; if (X.t0 > at) G.cancelScheduledValues(at); G.setTargetAtTime(0, at, out); } for (const k in X.layers) { X.layers[k].want = 0; X.layers[k].off = X.bars; } }       // the band out under it, and a set planned ahead too (its own fade-in, still to come, is cancelled)
}
async function startSet(P, st, C) {
  const files = P.files.filter(f => !f.ambience), need = files.filter(f => f.gain > 0), first = need.length ? need : files.slice(0, 1);
  for (const m of audio.meta.values()) m.keep = m.guess = 0; for (const f of first) meta(f.file).keep = tnow() + 30;       // the old set's stems and guesses are no longer needed
  const hu0 = audio.holdUntil || 0, o0 = audio.music, tn = audio.ctx.currentTime, shut = hu0 && hu0 - tn < 0.2 && hu0 > tn - 0.6 && o0 && o0.gate ? o0 : null;
  if (shut) { const G = shut.gate.gain, c = Math.max(tn, hu0 - 0.045); G.cancelScheduledValues(c); G.setTargetAtTime(0.003, c, 0.006); }       // a held change called as its moment ends: the old band stays out until the new set is in (never a blip of it after the silence while the new stems load)
  const reopen = () => { if (shut && audio.music === shut) { const G = shut.gate.gain, n = audio.ctx.currentTime; G.cancelScheduledValues(n); G.setTargetAtTime(1, n, 0.02); } };
  const bufs = await Promise.all(first.map(f => load(f.file, 0))); if (audio.musicWant !== P.set) { reopen(); return; }
  if (!bufs.some(Boolean)) { reopen(); const gone = first.every(f => audio.f404 && audio.f404.has(f.file)); BAD_SETS.add(P.set); if (!gone) setTimeout(() => BAD_SETS.delete(P.set), 30000); audio.musicWant = null; return; }       // a set not in this build stays out; one that failed to decode is tried again in 30 s
  const old = audio.music, now = audio.ctx.currentTime, hu = audio.holdUntil || 0;
  if (hu > now + 0.15) { audio.musicWant = null; return; }       // a story moment was called while this set loaded: musicPlan starts it again as the moment ends (its stems stay warm)
  const held = hu > now - 0.6 ? hu : 0; audio.holdUntil = 0;       // a held change starts right after the story moment (even if its files were still loading)
  let at = now + 0.1, after = !!held || !!shut;
  if (held) at = Math.max(now + 0.02, held);
  else if (old && old.t0 > now + 0.03) { at = old.t0; for (const k in old.layers) { try { old.layers[k].s.stop(); } catch (e) { /* stopped */ } } old.layers = {}; }       // a set planned but not begun (a second menu click): this one starts in its place, on the sounding band's line, and that one is never heard
  else if (old) { const ob = 240 / old.bpm / old.rate, lead = MENU_SETS.has(old.set) && /^stage:/.test(P.set) ? 60 / old.bpm / old.rate + 0.03 : 0.05; let nb = old.barAt; while (nb < now + lead) nb += ob; if (nb - now < 4) at = nb; }       // a run's first stage leaves the menu piece one beat or more, so the map's title (sent on install, played on the next beat) is always over the menu music       // the old set's next bar line (counted on if its bars were not handled while this set loaded)
  for (let k = 0, mv = 1; mv && k < 4; k++) { mv = 0; for (const [a, b] of audio.hushQ || []) if (a <= at + 0.02 && b > at + 1e-4) { at = b; after = true; mv = 1; } }       // a change due inside a story stop (Hard's silent bar) starts where the band comes back: the silence stays whole and the new set's downbeat is the first thing heard
  const M = { key: P.set, set: P.set, K: P.key || null, layers: {}, bpm: P.bpm, rate: P.rate, t0: at, lastBar: at, barAt: at + 240 / P.bpm / P.rate, bars: 1, barLen: 240 / P.bpm, len: bufs.find(Boolean).duration, st, C, gate: audio.ctx.createGain(), hushes: [] };
  const sync = P.sync === 'menu' && old && MENU_SETS.has(old.set) && Math.abs(old.bpm - P.bpm) < 1e-6 && Math.abs(old.len - M.len) < 0.05;       // title, select and shop share key, tempo, length and chords: the new piece goes on at the loop place the old one is at, so the two meld
  const p0 = sync ? ((posAt(old, at) % old.len) + old.len) % old.len : 0;
  M.ax = M.ax0 = { t: at, p: p0, r: P.rate }; M.rateAt = at; if (p0) M.bars = Math.round(p0 / M.barLen) + 1;
  M.gate.connect(audio.bus.music);       // every layer of a set passes one gate, so a story stop silences the whole band at once (stings pass it by)
  audio.musicPrev = old && old.t0 > now + 1e-3 && audio.musicPrev ? audio.musicPrev : old;       // the band still sounding until this set's first downbeat (musicClock, beat, musicAccents follow it)
  audio.music = M; for (const [a, b, carry] of audio.hushQ || []) if (carry !== false && b > at) hush(a, b, true);       // a moment's stop already called holds for the new set too (a set's own story stop stays with that set)
  first.forEach((f, i) => { const b = bufs[i]; if (b && f.gain > 0) startLayer(M, f.file, b, at, f.gain, after ? 0.02 : 0.4); });
  if (old && after && old.gate) { const G = old.gate.gain, c = Math.max(now, at - 0.045); G.cancelScheduledValues(c); G.setTargetAtTime(0.003, c, 0.006); }       // after a held stop (the Arbiter's footstep) the old band stays out and the new set comes in alone, right after it
  if (old) { const out = 2 * 240 / old.bpm / old.rate; for (const k in old.layers) { const L = old.layers[k]; L.g.gain.setTargetAtTime(0, at, out / 3); try { L.s.stop(at + out * 1.5); } catch (e) { /* stopped */ } } }
  audio.music = M; prefetch(M);
}
// the whole band falls silent from t0 to t1 (audio times): in 12 ms, back over 40 ms ending on t1, so the next downbeat lands whole. Stings and effects carry on.
// carry: a moment's stop (a sound's hush) holds for a set that starts inside it; a set's own story stop (Hard's bar) does not.
export function hush(t0, t1, again = false, carry = true) {
  if (!audio.ctx || !(t1 > t0)) return;
  if (!again) { (audio.hushQ || (audio.hushQ = [])).push([t0, t1, carry]); if (audio.hushQ.length > 8) audio.hushQ.shift(); breathe(t0, t1); }
  const M = audio.music; if (!M || !M.gate) return;
  M.hushes = reshape([M.gate.gain], M.hushes || [], [t0, t1], GATE);
}
// the world holds its breath with the band: in a story silence the wind and the board's own sound dip 6 dB and effects that start inside it play 4 dB lower,
// so the silence is heard even in a fight. Danger, UI and the moment's own sound (the Arbiter's footstep) stay at full.
function breathe(t0, t1) {
  if (!audio.ctx || !(t1 > t0)) return; audio.quiet = reshape((audio.breath || []).map(b => b.gain), audio.quiet || [], [t0, t1], BREATH);
}
// a gain's stops from now on, rebuilt from its list with one stop added: stops that meet or overlap are merged into one (two silences back to back never reopen between
// them for a click), a ramp already under way is left to finish, and a stop called once its start has passed closes from now. S: the ramp shape (seconds around each edge).
const GATE = { d0: -0.012, d1: 0, u0: -0.04, u1: 0, floor: 0.003 }, BREATH = { d0: -0.02, d1: 0.02, u0: -0.05, u1: 0.15, floor: 0.5 };
function reshape(params, list, add, S) {
  const n = audio.ctx.currentTime, shut = list.some(([a, b]) => n >= a + S.d0 && n < b + S.u0), H = [];
  for (const h of [...list, add].filter(h => h[1] + S.u1 > n - 1).sort((x, y) => x[0] - y[0])) { const l = H[H.length - 1]; if (l && h[0] + S.d0 <= l[1] + S.u1 + 0.04) l[1] = Math.max(l[1], h[1]); else H.push([h[0], h[1]]); }
  let c = n; for (const [a, b] of H) { if (n > a + S.d0 && n < a + S.d1) c = a + S.d1 + 0.0005; else if (n > b + S.u0 && n < b + S.u1) c = b + S.u1 + 0.0005; }
  for (const g of params) { g.cancelScheduledValues(c);
    for (const [a, b] of H) { if (b + S.u1 <= c) continue; let h = c + 0.001;
      if (a + S.d0 >= c) { g.setValueAtTime(1, a + S.d0); g.linearRampToValueAtTime(S.floor, a + S.d1); h = a + S.d1 + 0.001; }
      else if (!shut) { g.setValueAtTime(1, c); g.linearRampToValueAtTime(S.floor, c + 0.012); h = c + 0.013; }
      g.setValueAtTime(S.floor, Math.max(h, b + S.u0)); g.linearRampToValueAtTime(1, Math.max(h + 0.001, b + S.u1)); } }
  return H.slice(-8);
}
// the audio time being heard right now (what the speakers play, behind what is rendered by the output latency): the look reads its clocks at this time
function heard() { const c = audio.ctx; if (!c) return 0; const o = c.getOutputTimestamp && c.getOutputTimestamp(), n = c.currentTime; let h = o && o.contextTime > 0 && o.performanceTime > 0 ? o.contextTime + (performance.now() - o.performanceTime) / 1000 : n - (c.baseLatency || 0) - (c.outputLatency || 0); if (!(h <= n)) h = n; return Math.max(0, h, n - 0.5); }
// the beat clock of the playing music, for everything that moves with it; with no music yet it runs at 100 bpm so the look never freezes.
// ph: 0..1 through the beat, pulse: 1 on the beat falling to 0, bar: which beat of four. (A bar line is handled up to 0.1 s early: until it passes, the beat counts back from it.)
export function beat() { const M = audio.ctx ? sounding(heard()) : audio.music; let b = performance.now() / 1000 * 100 / 60, bpm = 100; if (M && audio.ctx) { bpm = M.bpm * M.rate; const d = heard() - M.lastBar; b = (M.bars > 1 ? d : Math.max(0, d)) * bpm / 60; } const ph = ((b % 1) + 1) % 1; return { ph, pulse: Math.exp(-ph * 4.5), bar: ((Math.floor(b) % 4) + 4) % 4, bpm }; }
export function stopMusic() { const M = audio.music; audio.musicWant = null; if (!M) return; for (const k in M.layers) { try { M.layers[k].s.stop(); } catch (e) { /* stopped */ } } audio.music = null; audio.musicPrev = null; }
// the map's air under everything: fades in over 2 s, the old one out over 2 s
export async function setAmbience(code) { if (!audio.ctx) return; if (audio.amb && audio.amb.code === code) return; const old = audio.amb; audio.amb = { code, s: null }; const n = audio.ctx.currentTime;
  if (old && old.s) { old.g.gain.setTargetAtTime(0, n, 0.6); try { old.s.stop(n + 3); } catch (e) { /* stopped */ } }
  const b = await load(code); if (!b || !audio.amb || audio.amb.code !== code) return; const s = audio.ctx.createBufferSource(), g = audio.ctx.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; g.gain.setTargetAtTime(1, audio.ctx.currentTime, 0.7); s.connect(g); g.connect(audio.bus.ambience); s.start(); hold(code, s); audio.amb = { code, s, g }; }
// the card's carve hiss: three speed loops of the surface played together, gains by speed s (0..1) as in wiring.md; spray on a hard carve; a launch fades it all
export async function carve(surface, s, spray, air) {
  if (!audio.ctx) return; const C = audio.carve || (audio.carve = { surface: null, nodes: null, pending: false });
  if (C.surface !== surface && !C.pending) { C.pending = true; const S = surface.toUpperCase(), files = ['RC_' + S + '_S', 'RC_' + S + '_M', 'RC_' + S + '_F', 'RS_' + S], bufs = await Promise.all(files.map(f => load(f))); if (C.nodes) for (const n of C.nodes) { try { n.s.stop(); } catch (e) { /* stopped */ } }
    C.nodes = bufs.map((b, i) => { if (!b) return null; const src = audio.ctx.createBufferSource(), g = audio.ctx.createGain(); src.buffer = b; src.loop = true; g.gain.value = 0; src.connect(g); g.connect(audio.bus.riding); src.start(); hold(files[i], src); return { s: src, g }; }); C.surface = surface; C.pending = false; }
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
  if (!audio.ctx) return []; const now = heard(), out = [], from = Math.max(SEEN, now - 0.05);       // (a sound that started while nobody asked, during an offer or a pause, is not news on resume)
  for (const s of audio.sounding) if (s.at > from && s.at <= now + 0.008) out.push({ code: s.code, group: GROUP(s.code), strength: Math.max(0, Math.min(1, db(s.gain) * (s.danger ? 1.2 : 1))), pan: s.pan, danger: s.danger });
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
  const out = { kick: 0, back: 0, tune: 0, chord: 0, phrase: 0, next: 9, bell: 0, bells: 0, hush: 0 }; if (!audio.music || !audio.ctx) return out;
  const now = heard(), M = sounding(now), bps = M.bpm * M.rate / 60, beats = Math.max(0, (M.bars - 1) * 4 + (now - M.lastBar) * bps);
  const ph = beats % 16; out.phrase = Math.exp(-(ph / bps) / 0.4) * (beats > 0.01 ? 1 : 0);       // every 4 bars
  const C0 = M.C || audio.musicCtx, S = C0 && C0.story;       // the story of the band you hear: through a change of time of day the old stage keeps its own bells until the new one's downbeat
  if (S && M.set.startsWith('stage:')) {       // the map's story: bell (the four sealers' eyes can kindle on it, even while the Herald holds it) and hush (the fifth: the world holds its breath)
    const LB = (C0.bars || 16) * 4, pos = beats % LB; let ago = 99;
    for (const [b, q] of S.bells) { let d = pos - (b * 4 + q); if (d < 0) d += LB; if (d < ago) ago = d; }
    out.bell = Math.exp(-(ago / bps) / 0.5); const f = S.fifth[0] * 4 + S.fifth[1], hb = S.stopBeats;
    out.bells = pos >= f ? 0 : S.bells.filter(([b, q]) => pos >= b * 4 + q).length;       // how many of this loop's bells have rung (one eye each), back to 0 at the fifth       // the stop written into the stems; the band's real stops (Hard's bar, the eclipse, the Arbiter) are in M.hushes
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
const LT = { v: 0, top: 0, from: 0, up: false, peakAt: -9, t: 0, peaks: [] };
const BIG = new Set(['SF038', 'SF104', 'RD10', 'BK02', 'GR02', 'CH02', 'SF087', 'RV03', 'RV14']);       // a crowd falling, level up, slam, Fusion, loot, trophy, rival call and win
export function light(mods = 0, fx = null) {
  const a = musicAccents(), now = audio.ctx ? heard() : performance.now() / 1000;
  let want = Math.max(a.phrase * 0.9, mods >= 1 ? a.kick * 0.75 : 0, mods >= 2 ? a.back * 0.45 : 0, mods >= 3 ? a.tune * 0.35 : 0, a.bell * 0.6) * (a.hush ? 0.2 : 1);       // in the fifth's silence the light falls away too
  if (fx) for (const s of fx) if (BIG.has(s.code) || s.group === 'boss' || s.danger) want = Math.max(want, Math.max(0.5, s.strength) * (s.danger ? 0.9 : 0.7));       // only the big moments light the world; plain hits and kills do not, or it never goes dark
  if (now - LT.t > 0.25) { LT.v = 0; LT.up = false; }       // not called for a while (an offer, a pause: the screen showed 0), so it starts from dark and any rise is a ramped, counted flash
  const dt = Math.min(0.25, Math.max(0, now - LT.t)); LT.t = now;
  if (want > LT.v + 0.08) { const P = LT.peaks; while (P.length && now - P[0] > 10.1) P.shift(); if (now - LT.peakAt >= 0.345 && P.length < 19) { LT.top = want; LT.from = LT.v; LT.up = true; LT.peakAt = now; P.push(now); } }       // a new flash at most every 0.345 s (under 3 a second even with the audio clock's jitter) and at most 19 in any 10 s (the comfort limit)
  if (LT.up) { const step = LT.top - LT.from; LT.v = Math.min(LT.top, LT.v + Math.max(1e-6, Math.min(step / 4, step * dt / 0.067))); if (LT.v >= LT.top) LT.up = false; }       // each flash ramps in over at least 4 frames and 67 ms, at any frame rate
  else LT.v = Math.max(LT.v * Math.exp(-dt / 0.15), Math.min(want, LT.v));       // between flashes the light only falls (held while the music it follows stays up), so no rise goes uncounted
  return Math.min(1, LT.v);
}
function snapScale(midi, K, base) {       // the nearest note of the key to a pitch, as a playbackRate from base
  if (!K || !K.scale) return Math.pow(2, (midi - base) / 12); const pcs = K.scale.map(s => (K.root + s) % 12), m = Math.round(midi); let best = m;
  for (let d = 0; d <= 2; d++) { if (pcs.includes(((m + d) % 12 + 12) % 12)) { best = m + d; break; } if (pcs.includes(((m - d) % 12 + 12) % 12)) { best = m - d; break; } }
  return Math.pow(2, (best - base) / 12);
}
