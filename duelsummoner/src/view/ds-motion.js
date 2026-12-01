// Duel Summoner motion for the game, built 2026-12-01 from motion/src. Approved. Do not edit: rebuild with motion/tools/export-game.sh.
// ---------- Duel Summoner motion engine (29 Nov 2026). Approved. Owned by the animation thread.
// Every character's animation is plain data: a clip is a set of channel tracks over t = 0..1 of the move, plus beat-marked events.
// The same clips drive the Bible tool's Motion tab and, now, the game (pure pose(), no Three.js state in the clips).
//
// Channels are 'target.axis'. Targets: 'lift' (the whole rider and card: hover and bank), 'board' (the card alone, turning under the
// feet: rx roll about its long axis = flips, rz pitch about its short axis = nose up, ry yaw = shuvits), 'rider' (everything on the card,
// pivot at the feet), any model part by its own name (legs, torso, head, armL, armR, cape, tail, wingL ... ), 'demo' (preview-only
// travel the game's sim owns instead: demo.py air height, demo.px travel, demo.ry spin yaw, demo.pz) and 'fx' (read by the view:
// fx.trail, fx.glow, fx.dim). Axes: rx ry rz radians, px py pz blocks (0.06 m), s sx sy sz scale offsets (0 = rest).
// Frame: the card is long along x, travel is +x, the rider faces +z (regular stance, left foot forward at +x, so armL is the front arm).
//   armL.rz > 0 raises the front arm sideways, armR.rz < 0 raises the back arm, arm.rx < 0 swings an arm forward (toward +z),
//   torso.rx > 0 bends toward the toes (+z), torso.rz < 0 leans toward the nose (+x), board.rz > 0 lifts the nose, board.rx < 0 lifts the toe edge.
// Tracks: an array of keys [t, value, ease] (the ease shapes the move INTO that key), or {k: keys, o: [[amp, cycles, phase, shape], ...]}
//   where the oscillators add on top. A loop's oscillators use whole cycles so the loop closes exactly. Shapes: 0 sine, 1 bounce |sin|,
//   2 dip (-1 on every whole cycle: lands on the beat), 3 triangle.
// Clips: {id, name, grp, len (beats), loop, unit ('beat' | 'sim': the game's own timer drives t), q (start grid: '16', 'beat', 'bar', 'now'),
//   hold [a, b] (a held trick loops t between a and b while held), bal {channel: gain} (multiplied by the grind or manual balance -1..1),
//   tr {channel: track}, ev [[t, hook, arg]] (hooks are the sound thread's names), add (true: added on top of whatever plays), note}.
(function (G) {
'use strict';
const TAU = Math.PI * 2, PI = Math.PI, cl = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
const EASE = {
  l: t => t,
  s: t => t * t * (3 - 2 * t),                                  // smooth
  i: t => t * t * t,                                            // in: slow start, a snap at the end
  o: t => 1 - (1 - t) * (1 - t) * (1 - t),                      // out: a snap, then settle
  q: t => 1 - (1 - t) * (1 - t),                                // a softer out
  x: t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, // in-out, strong
  b: t => { const c = 1.70158, u = t - 1; return 1 + (c + 1) * u * u * u + c * u * u; },   // overshoot and back
  e: t => t <= 0 ? 0 : t >= 1 ? 1 : Math.pow(2, -8 * t) * Math.sin((t * 6 - .75) * TAU / 3) + 1, // elastic settle
  h: t => t < 1 ? 0 : 1                                         // hold, then step
};
const SH = [
  x => Math.sin(TAU * x),
  x => Math.abs(Math.sin(PI * x)) * 2 - 1,
  x => -(0.5 + 0.5 * Math.cos(TAU * x)),
  x => { const f = x - Math.floor(x); return f < .5 ? 4 * f - 1 : 3 - 4 * f; }
];
function keysAt(K, t) {
  const n = K.length; if (!n) return 0; if (t <= K[0][0]) return K[0][1]; if (t >= K[n - 1][0]) return K[n - 1][1];
  let i = 1; while (i < n && K[i][0] < t) i++;
  const a = K[i - 1], b = K[i], u = (t - a[0]) / ((b[0] - a[0]) || 1e-6);
  return a[1] + (b[1] - a[1]) * (EASE[b[2] || 's'] || EASE.s)(u);
}
// value of a track at t; amp scales the oscillators only (the mood of the map and time of day), never the keyed tricks
function at(tr, t, amp) {
  if (typeof tr === 'number') return tr;
  if (Array.isArray(tr)) return keysAt(tr, t);
  let v = tr.k ? keysAt(tr.k, t) : 0;
  if (tr.o) { const a = amp == null ? 1 : amp; for (const o of tr.o) v += o[0] * a * SH[o[3] || 0](o[1] * t + (o[2] || 0)); }
  if (tr.env) v *= keysAt(tr.env, t);
  return v;
}
// sample a clip into a channel object. w: weight; mode 'set' blends over what is there, 'add' adds
function sample(clip, t, out, w, ctx) {
  if (w <= 0) return out; ctx = ctx || {};
  const amp = clip.mood === false ? 1 : (ctx.amp == null ? 1 : ctx.amp), calm = ctx.reduce ? .45 : 1;
  for (const ch in clip.tr) {
    let v = at(clip.tr[ch], t, amp * calm);
    if (ctx.reduce && ch.indexOf('fx.') === 0) v *= .5;
    if (clip.add) out[ch] = (out[ch] || 0) + v * w;
    else out[ch] = w >= 1 ? v : lerp(out[ch] || 0, v, w);
  }
  if (clip.bal && ctx.bal) for (const ch in clip.bal) out[ch] = (out[ch] || 0) + clip.bal[ch] * cl(ctx.bal, -1, 1) * w;
  return out;
}
// channels the clip leaves alone keep their value; a 'set' clip fading in must also pull the channels it does not name back toward 0,
// or a pose can stick. fade() does that for the outgoing state.
function fade(out, w) { for (const ch in out) out[ch] *= (1 - w); return out; }
// t for a held move: the in part plays once, the hold part loops, the out part plays on release
function heldT(clip, sec, holding, releasedAt, beatLen) {
  const L = (clip.len || 1) * beatLen, h = clip.hold; if (!h) return cl(sec / L, 0, 1);
  const a = h[0] * L, b = h[1] * L, span = Math.max(1e-3, b - a);
  if (sec < a) return sec / L;
  if (holding) return (a + ((sec - a) % span)) / L;
  const since = Math.max(0, sec - (releasedAt == null ? sec : releasedAt));
  return cl((b + since) / L, 0, 1);
}

// ---------- the beat. In the game, read the sound engine's clock every frame (never cache the tempo). Here: a free clock or an audio element.
function Beat(bpm) { this.bpm = bpm || 84; this.pos = 0; this.audio = null; this.t0 = 0; this.offset = 0; }
Beat.prototype.tick = function (dt) {
  if (this.audio && !this.audio.paused && isFinite(this.audio.currentTime)) this.pos = (this.audio.currentTime - this.offset) * this.bpm / 60;
  else this.pos += dt * this.bpm / 60;
  return this.pos;
};
// the next grid line at or after the beat position b: '16' a sixteenth, 'beat', 'bar' (4 beats), 'now'
function nextGrid(b, q) { const s = q === '16' ? .25 : q === 'beat' ? 1 : q === 'bar' ? 4 : q === '8' ? .5 : 0; return s ? Math.ceil(b / s - 1e-6) * s : b; }

// ---------- the rig: wraps a spawned block model (engine.js spawn) into lift / board / rider groups without moving anything
function rig(sp, opt) {
  opt = opt || {}; const T = G.THREE; const root = sp.g, kids = root.children.slice();
  const lift = new T.Group(); lift.name = 'lift';
  const hasCard = !!sp.p.card, cardY = hasCard ? sp.p.card.position.y : 0, U = opt.unit || 1, feetY = opt.feetY == null ? 2 * U : opt.feetY;       // opt.unit: the model's size of one block (a game model in metres passes its voxel, 0.06); every move is written in blocks
  const board = new T.Group(); board.name = 'board'; board.position.set(0, hasCard ? cardY : 0, 0);
  const rider = new T.Group(); rider.name = 'rider'; rider.position.set(0, hasCard ? feetY : 0, 0);
  const demo = new T.Group(); demo.name = 'demo';
  const upper = new T.Group(); upper.name = 'upper';            // everything above the legs: a crouch lowers it while the legs squash
  for (const k of kids) root.remove(k);
  root.add(demo); demo.add(lift); lift.add(board); lift.add(rider); rider.add(upper);
  const parts = {}, low = new Set(['legs', 'twin']);
  for (const k of kids) {
    let name = null; for (const n in sp.p) if (sp.p[n] === k) name = n;
    if (name === 'card') { k.position.y -= board.position.y; board.add(k); }
    else if (name === 'trail') { lift.add(k); }                    // the trail streams behind the ride, it does not flip with the card
    else if (k.isSprite || k.isMesh) { lift.add(k); }
    else if (name === 'pet' && k.position.y < feetY + 3 * U && hasCard) { lift.add(k); }      // a pet that sits on the card rides with the card's bob, not the flips
    else if (low.has(name) || !hasCard) { k.position.y -= rider.position.y; rider.add(k); }
    else { k.position.y -= rider.position.y; upper.add(k); }
  }
  const tor = sp.p.torso, legLen = tor ? Math.max(4 * U, tor.position.y + rider.position.y - feetY) : 12 * U;
  for (const n in sp.p) if (n !== 'root') { const o = sp.p[n]; parts[n] = { o, p: o.position.clone(), r: o.rotation.clone(), s: o.scale.clone() }; }
  const base = { lift: { o: lift }, board: { o: board }, rider: { o: rider }, upper: { o: upper }, demo: { o: demo }, root: { o: root } };   // root too: some makers' idles add to it every frame
  for (const n in base) { const b = base[n]; b.p = b.o.position.clone(); b.r = b.o.rotation.clone(); b.s = b.o.scale.clone(); parts[n] = b; }
  const R = { sp, root, lift, board, rider, upper, demo, parts, hasCard, legLen, feetY, u: U, anim: opt.anim ? sp.anim : null, names: Object.keys(sp.p).filter(n => n !== 'root'),
    halos: [], fol: {}, vel: { rx: 0, rz: 0, py: 0, px: 0 }, last: null };
  root.traverse(o => { if (o.isSprite) R.halos.push({ o, s: o.scale.x, op: o.material.opacity }); });
  if (opt.noSpin) { R.noSpin = {}; for (const n of opt.noSpin) R.noSpin[n] = 1; }
  return R;
}
const AXES = { rx: ['r', 'x'], ry: ['r', 'y'], rz: ['r', 'z'], px: ['p', 'x'], py: ['p', 'y'], pz: ['p', 'z'] };
// put a channel object on the rig: every target goes back to rest, then the channels are added
function apply(R, ch, dt, ctx) {
  ctx = ctx || {};
  for (const n in R.parts) { const q = R.parts[n]; q.o.position.copy(q.p); q.o.rotation.copy(q.r); q.o.scale.copy(q.s); }
  // a creature keeps its maker's own idle (wing beats, tail sway, sacs) as the bottom layer; the channels add on top
  if (R.anim) { try { R.anim(R.sp.p, (ctx.time || 0) * (ctx.reduce ? .5 : 1)); } catch (e) { R.anim = null; } }
  for (const c in ch) {
    const d = c.indexOf('.'), n = c.slice(0, d), ax = c.slice(d + 1), q = R.parts[n]; if (!q) continue; const v = ch[c]; if (!v) continue;
    const A = AXES[ax];
    if (A) { if (A[0] === 'r') q.o.rotation[A[1]] += v; else q.o.position[A[1]] += v * (R.u || 1); }
    else if (ax === 's') q.o.scale.multiplyScalar(1 + v);
    else if (ax === 'sx') q.o.scale.x *= 1 + v; else if (ax === 'sy') q.o.scale.y *= 1 + v; else if (ax === 'sz') q.o.scale.z *= 1 + v;
  }
  // rider.crouch (0..1, 1 = deep): the upper body drops and the legs squash from the feet, so the feet stay on the card
  const cr = ch['rider.crouch']; if (cr) { const d = cl(cr, -.4, 1.2) * R.legLen * .38; R.upper.position.y -= d; const lg = R.parts.legs; if (lg && R.upper.children.length) lg.o.scale.y *= 1 - d / R.legLen; }
  follow(R, ch, dt || 0, ctx);
  glow(R, ch, ctx);
}
// ---------- secondary motion: cloth, tails, wings, pets and halos follow the body with a spring, plus their own beat-locked sway.
// A clip that names a follower's channels drives it directly; the spring still adds its lag on top.
const FOLLOW = {
  cape: { k: [.9, .5], sway: [.05, .04] }, scarf: { k: [1.4, .7], sway: [.16, .06] }, tail: { k: [1.2, .8], sway: [.12, .05] },
  kite: { k: [.6, .4], drift: 1.2 }, pet: { hop: .8 }, twin: { lagPose: .5 }, halo: { spin: .12 }, ringA: { spin: .7 }, ringB: { spin: -1.1 },
  held: { bob: .6 }, heart: { pend: .25 }, pend: { pend: .35 }, slab: { k: [.4, .2], sway: [0, .015] }, wisp: { spin: .9 },
  wingL: { flap: 1 }, wingR: { flap: -1 }, wingAL: { flap: 1 }, wingAR: { flap: -1 }, wingBL: { flap: .8 }, wingBR: { flap: -.8 },
  wingCL: { flap: .6 }, wingCR: { flap: -.6 }, hindL: { flap: .7 }, hindR: { flap: -.7 }, bow: {}, arm: {}
};
function follow(R, ch, dt, ctx) {
  const b = ctx.beat || 0, ph = b * TAU, calm = ctx.reduce ? .4 : 1, rp = R.parts;
  const rx = (ch['rider.rx'] || 0) + (ch['lift.rx'] || 0) + (ch['torso.rx'] || 0), rz = (ch['rider.rz'] || 0) + (ch['lift.rz'] || 0) + (ch['torso.rz'] || 0),
    py = (ch['rider.py'] || 0) + (ch['lift.py'] || 0) + (ch['demo.py'] || 0), px = ch['demo.px'] || 0;
  if (R.last && dt > 0) { const L = R.last, k = Math.min(1, dt * 10);
    R.vel.rx += ((rx - L.rx) / dt - R.vel.rx) * k; R.vel.rz += ((rz - L.rz) / dt - R.vel.rz) * k; R.vel.py += ((py - L.py) / dt - R.vel.py) * k; R.vel.px += ((px - L.px) / dt - R.vel.px) * k; }
  R.last = { rx, rz, py, px };
  const V = R.vel, spd = (ctx.speed == null ? .5 : ctx.speed);
  for (const n in FOLLOW) {
    const q = rp[n]; if (!q) continue; const F = FOLLOW[n], o = q.o, S = R.fol[n] || (R.fol[n] = { x: 0, z: 0, vx: 0, vz: 0 });
    if (F.k) {                                                 // a damped spring that lags the body, and streams back with speed and with rising
      const tx = cl(-V.rx * .08 * F.k[0], -.6, .6), tz = cl(-V.rz * .08 * F.k[0] + V.py * .004 * F.k[1] + spd * .12 * F.k[1], -.8, .8);
      if (dt > 0) { const kk = 60, dd = 9; S.vx += ((tx - S.x) * kk - S.vx * dd) * dt; S.vz += ((tz - S.z) * kk - S.vz * dd) * dt; S.x += S.vx * dt; S.z += S.vz * dt; }
      o.rotation.x += S.x * calm; o.rotation.z += S.z * calm;
      if (F.sway) { o.rotation.y += F.sway[0] * Math.sin(ph * .5) * calm; o.rotation.z += F.sway[1] * Math.sin(ph + 1) * calm; }
    }
    if (F.flap) { const f = F.flap, live = (ch[n + '.rz'] == null && ch[n + '.ry'] == null) ? 1 : .3, up = cl(V.py * .01, -.5, .5);
      o.rotation.y += -f * (.18 + .22 * Math.max(0, Math.sin(ph))) * live * calm; o.rotation.z += f * (.08 * Math.sin(ph) - up * .4) * live * calm; }
    const still = R.noSpin && R.noSpin[n];                     // a cast can say a part must not turn on its own (style.noSpin): a fan of doors or a key in a hand would turn edge-on
    if (F.spin && !still) o.rotation.y += F.spin * (ctx.time || 0);
    if (F.hop) o.position.y += (Math.max(0, Math.sin(ph * .5)) * F.hop * 1.6 * calm + Math.max(0, -V.py * .02)) * (R.u || 1);
    if (F.bob) { o.position.y += Math.sin(ph * .5) * F.bob * calm * (R.u || 1); if (!still) o.rotation.y += .3 * (ctx.time || 0); }
    if (F.pend) o.rotation.z += F.pend * Math.sin(ph * .5) * calm - V.rz * .02;
    if (F.drift) { o.position.y += Math.sin(ph * .25) * F.drift * calm * (R.u || 1); o.position.z += Math.sin(ph * .125 + 1) * F.drift * calm * (R.u || 1); o.rotation.z += -spd * .2; }
    if (F.lagPose) { const L = R.lagBuf || (R.lagBuf = []); L.push([ch['rider.py'] || 0, ch['rider.rx'] || 0, ch['rider.rz'] || 0]); if (L.length > 9) L.shift();
      const a = L[0]; o.position.y += a[0] * (R.u || 1); o.rotation.x += a[1]; o.rotation.z += a[2] + .03 * Math.sin(ph + 2); }
  }
}
// glow on the beat: halos swell on the downbeat, at most three swings a second, never a flash (comfort rules), dimmed by fx.dim
function glow(R, ch, ctx) {
  const bpm = ctx.bpm || 90, every = bpm > 180 ? 2 : 1, b = (ctx.beat || 0) / every, f = b - Math.floor(b);
  const pulse = (ctx.reduce ? .05 : .16) * Math.exp(-f * 4.5) * (1 + (ch['fx.glow'] || 0)), dim = cl(1 - (ch['fx.dim'] || 0), .15, 1.6);
  for (const h of R.halos) { h.o.scale.setScalar(h.s * (1 + pulse) * (.6 + .4 * dim)); h.o.material.opacity = (h.op == null ? 1 : h.op) * dim; }
}

// ---------- the cast: style profiles and every character's clips
const CAST = {}, LIB = {}, CAT = [];
// base generators: LIB[id] = {grp, name, gen(S) -> clip}. A cast entry may replace any clip (a clip object or a function (S, base) -> clip).
function lib(id, grp, name, gen, meta) { LIB[id] = Object.assign({ id, grp, name, gen }, meta || {}); CAT.push(id); }
const STYLE0 = { w: .5, snap: .5, float: .5, flair: .5, bounce: .5, lean: .5, tuck: .5, arms: 'wide', spin: 1, stance: 1, el: 'Fire', glow: 0xffd27a, accent: 0xd6a443 };
function cast(id, def) { CAST[id] = def; def.id = id; def.S = Object.assign({}, STYLE0, def.style || {}); def._c = {}; return def; }
// one finished clip for a character, made from its style and its own overrides, cached
function clip(id, cid) {
  const C = CAST[id] || CAST._creature; if (!C) return null; if (C._c[cid]) return C._c[cid]; if (C.creature) return null;
  const L = LIB[cid], S = C.S, base = L ? L.gen(S, C) : null, ov = C.clips && C.clips[cid];
  let c = ov ? (typeof ov === 'function' ? ov(S, base, C) : ov) : base; if (!c) return null;
  c = Object.assign({ id: cid, grp: L ? L.grp : 'Signature', name: L ? L.name : cid, len: 2, q: 'beat' }, c);
  c.own = !!ov; return C._c[cid] = c;
}
function clipsOf(id) { const C = CAST[id]; if (!C) return []; const ids = CAT.filter(k => !LIB[k].only || LIB[k].only(C)); for (const k in (C.clips || {})) if (!ids.includes(k)) ids.push(k); return ids.map(k => clip(id, k)).filter(Boolean); }

// ---------- authoring helpers for clip writers
const K = (t, v, e) => [t, v, e];
// a pose held between keys: P([[0,0],[.2,1,'o'],[.8,1],[1,0,'s']]) is just the keys, kept for readability
const P = keys => keys;
// a one-shot move made of poses at times: poses({t: {channel: value}}) -> tr. Each channel keeps 0 where the pose does not name it,
// so every move starts and ends at rest unless asked. e: the ease into that pose (default 's').
function poses(list, opt) {
  opt = opt || {}; const tr = {}, chans = new Set(); for (const p of list) for (const c in p[1]) chans.add(c);
  for (const c of chans) { const k = []; for (const p of list) { const has = c in p[1]; if (has || opt.zero !== false) k.push([p[0], has ? p[1][c] : (opt.keep ? null : 0), p[2] || 's']); }
    for (let i = 0; i < k.length; i++) if (k[i][1] == null) k[i][1] = i ? k[i - 1][1] : 0; tr[c] = k; }
  return tr;
}
// merge track objects (later wins per channel, or adds oscillators onto keys)
function merge() { const o = {}; for (const t of arguments) { if (!t) continue; for (const c in t) { const a = o[c], b = t[c];
  if (a && b && !Array.isArray(b) && b.o && !b.k) o[c] = { k: Array.isArray(a) ? a : a.k, o: ((a.o) || []).concat(b.o), env: a.env };
  else o[c] = b; } } return o; }
const osc = (amp, cyc, ph, sh) => ({ o: [[amp, cyc, ph || 0, sh || 0]] });

// ---------- the driver: chooses and blends clips from a state. The game gives it the ride state; the tool gives it a scripted demo.
// pose() is pure apart from the small memory object (crossfades and one-shots), and returns a channel object.
function driver(id, opt) {
  opt = opt || {}; const D = { id, mem: { cur: null, curT0: 0, prev: null, prevT0: 0, xf: 0, xfLen: .12, shots: [], lastKey: '' } };
  // play a one-shot clip on top (summon-in, taunt, hit). It waits for its grid line unless q is 'now'.
  D.shot = (cid, beat, o) => { const c = clip(id, cid); if (!c) return; o = o || {}; const start = o.now ? beat : nextGrid(beat, c.q || 'beat'); D.mem.shots.push({ c, start, w: o.w == null ? 1 : o.w }); };
  // base: the looping or sim-driven clip and its t (0..1); sec: seconds, for crossfades
  D.pose = (base, t, sec, ctx) => {
    const M = D.mem, ch = {}; ctx = ctx || {}; const bl = 60 / (ctx.bpm || 90);
    // a change of move blends from the pose actually shown last frame (not from the old move resampled), so a change in the middle of another blend never jumps
    if (!M.cur || M.cur.c !== base.c) { M.from = M.out ? Object.assign({}, M.out) : null; M.cur = { c: base.c, t0: sec }; M.xfLen = base.xf == null ? (base.c && base.c.xf) || .12 : base.xf; }
    const w = M.from && M.xfLen > 0 ? cl((sec - M.cur.t0) / M.xfLen, 0, 1) : 1, k = EASE.s(w);
    if (base.c) sample(base.c, t, ch, 1, ctx);
    if (k < 1) { for (const c in ch) if (c.indexOf('demo.')) ch[c] = lerp(c in M.from ? M.from[c] : 0, ch[c], k); for (const c in M.from) if (!(c in ch) && c.indexOf('demo.')) ch[c] = M.from[c] * (1 - k); }
    else M.from = null;
    M.out = Object.assign({}, ch);
    const b = ctx.beat || 0;
    M.shots = M.shots.filter(s => { const L = s.c.len || 1, u = (b - s.start) / L; if (u > 1) { return false; } if (u < 0) return true;
      const inW = Math.min(1, u / Math.max(.02, (s.c.fi == null ? .12 : s.c.fi))), outW = Math.min(1, (1 - u) / Math.max(.02, (s.c.fo == null ? .15 : s.c.fo))), ww = s.w * EASE.s(Math.min(inW, outW));
      if (s.c.add) sample(s.c, u, ch, ww, ctx); else { const tmp = sample(s.c, u, {}, 1, ctx); for (const c in tmp) ch[c] = lerp(ch[c] || 0, tmp[c], ww); for (const c in ch) if (!(c in tmp) && c.indexOf('demo.') && c.indexOf('fx.')) ch[c] *= 1 - ww * .9; }
      return true; });
    return ch;
  };
  return D;
}
// events crossed between two t values of a clip (for sound hooks and the view's effects)
function events(c, t0, t1) { const out = []; if (!c || !c.ev) return out; for (const e of c.ev) { if (t1 >= t0 ? (e[0] > t0 && e[0] <= t1) : (e[0] > t0 || e[0] <= t1)) out.push(e); } return out; }

G.DSMotion = { EASE, SH, at, keysAt, sample, fade, heldT, Beat, nextGrid, rig, apply, follow, FOLLOW, CAST, LIB, CAT, STYLE0, lib, cast, clip, clipsOf,
  K, P, poses, merge, osc, driver, events, TAU, PI, cl, lerp, version: '2026-11-29' };
})(typeof window !== 'undefined' ? window : globalThis);
// ---------- Duel Summoner motion: the base moves every duelist gets, shaped by their style (29 Nov 2026). DESIGN ONLY.
// Each generator takes the style S and returns a clip. Style: w weight (heavy lands deep and late), snap (sharp catches with overshoot),
// float (hang time and height), flair (arm reach and tweak), bounce (how much the beat moves the knees), lean (how hard they carve),
// tuck (how tight the air tuck is), arms ('wide' | 'tight' | 'prop' | 'none'), spin (1 or -1, which way they like to turn).
// The cast files (m3-cast-*.js) replace any of these with the duelist's own version. Every number is a starting value, tuned by eye.
(function (G) {
'use strict';
const M = G.DSMotion, { lib, poses, merge, osc, TAU, PI } = M;
const d = S => ({ A: .55 + .8 * S.w, H: .75 + .6 * S.float, F: .55 + .8 * S.flair, B: .4 + .9 * S.bounce, L: .6 + .8 * S.lean, T: .5 + .8 * S.tuck,
  catchE: S.snap > .65 ? 'b' : S.snap < .35 ? 's' : 'o', popE: S.snap > .5 ? 'o' : 'q', heavy: S.w > .65, light: S.w < .35, sp: S.spin || 1 });
const armsOut = (S, k) => { const D = d(S), a = (S.arms === 'tight' ? .12 : S.arms === 'none' ? 0 : .26) * D.F * (k == null ? 1 : k); return { 'armL.rz': a, 'armR.rz': -a }; };
// where the eyes go (the owner's reference ride, 1 Dec): a skater looks along the line of travel over the front shoulder, never sideways at the camera; the chest opens a little the same way
const look = (S, k, down) => { const s = S.stance || 1, o = { 'head.ry': { k: [[0, .8 * k * s]] }, 'torso.ry': { k: [[0, .15 * k * s]] } }; if (down) o['head.rx'] = { k: [[0, down]] }; return o; };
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
  tr: poses([[0, {}], [.25, { 'head.ry': -1.1 * S.stance, 'torso.ry': -.35, 'upper.ry': -.1 }, 'o'], [.7, { 'head.ry': -1.05, 'torso.ry': -.3 }], [1, {}, 's']]),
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
    'armL.rz': { k: [[0, (.35 + (s > 0 ? -.15 : .2)) * D.F]] }, 'armR.rz': { k: [[0, -(.35 + (s > 0 ? .25 : -.1)) * D.F]] }, 'head.ry': { k: [[0, .8 * (S.stance || 1) + .3 * s]] }, 'torso.ry': { k: [[0, .15 * (S.stance || 1) + .1 * s]] }, 'fx.trail': .7 }),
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
  tr: { 'rider.crouch': { k: [[0, .75 * D.T]], o: [[.03, 8, 0]] }, 'torso.rx': .5, 'head.rx': -.25, 'head.ry': .6 * (S.stance || 1), 'armL.rx': .7, 'armR.rx': .8, 'armL.rz': .05, 'armR.rz': -.05, 'lift.rz': osc(.012, 8, 0), 'lift.py': osc(.3, 1, 0), 'fx.trail': 1.6 },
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
    [.45, { 'rider.crouch': .25 * k, 'torso.rx': .12, 'lift.py': .5, ...armsOut(S, 1.2) }, 'o'], [1, {}, 'e']]), { 'head.ry': { k: [[0, .75 * (S.stance || 1)]] }, 'torso.ry': { k: [[0, .12 * (S.stance || 1)]] } }),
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
      [.86, { 'rider.crouch': .7 * D.A, 'torso.rx': .3, ...armsOut(S, 1.1), 'demo.py': 2 }, 'i'], [1, {}, D.catchE]]), spinT, { 'head.ry': { k: [[0, .5 * (S.stance || 1)]] } }),
    ev: [[.1, 'pop'], [.12, 'trick', o.name], [.86, 'land']], note: o.note }; };
lib('kickflip', 'Flips', 'Kickflip', flip('rx', 1, { dir: -1, name: 'Kickflip', note: 'Flicked off the toe edge: the card turns once along its length and is caught by both feet.' }));
lib('heelflip', 'Flips', 'Heelflip', flip('rx', 1, { dir: 1, ax: -.6, arms: 1.6, name: 'Heelflip', note: 'Kicked off the heel: the card turns the other way, arms forward.' }));
lib('impossible', 'Flips', 'Impossible', flip('rz', 1, { dir: -1, lift: 1.2, arms: 2.6, name: 'Impossible', note: 'The card wraps end over end round the back foot.' }));
lib('pop_shuvit', 'Flips', 'Pop Shuvit', S => { const D = d(S); return { len: 1.5, unit: 'sim', q: 'now', wrap: true,
  tr: merge(poses([[0, { 'rider.crouch': .5 * D.A }], [.12, { 'rider.py': 1.5, ...armsOut(S, 1.8), 'demo.py': 4 }, D.popE], [.45, { 'rider.py': 3.8 * D.H, 'rider.crouch': .35, 'board.py': .6, ...armsOut(S, 2.1), 'upper.ry': .15 * D.sp, 'demo.py': 12 }, 'o'],
    [.85, { 'rider.crouch': .55 * D.A, ...armsOut(S, 1.1), 'demo.py': 1 }, 'i'], [1, {}, D.catchE]]), { 'board.ry': [[0, 0], [.1, 0], [.75, PI * D.sp, 'x'], [1, PI * D.sp]] }),
  ev: [[.12, 'pop'], [.13, 'trick', 'Pop Shuvit'], [.85, 'land']], note: 'The card spins half round flat under a small hop.' }; });
lib('double_flip', 'Flips', 'Double Flip', flip('rx', 2, { dir: -1, lift: 1.35, arms: 3, name: 'Double Flip', note: 'Two turns along its length, the rider tucked high above it.' }));

// ================= grabs (held: the in part, a hold that loops while the button is down, and the out)
const grab = (name, pose, note) => S => { const D = d(S), p = pose(S, D); return { len: 2, unit: 'sim', q: 'now', hold: [.28, .72],
  tr: merge(poses([[0, { 'rider.crouch': .5 }], [.12, { 'rider.py': 2, ...armsOut(S, 2), 'demo.py': 6 }, D.popE], [.28, Object.assign({ 'rider.py': 3.5 * D.H, 'rider.crouch': .9 * D.T, 'torso.rx': .55, 'board.py': 2.5, 'demo.py': 16 }, p), 'o'],
    [.72, Object.assign({ 'rider.py': 3.3 * D.H, 'rider.crouch': .95 * D.T, 'torso.rx': .58, 'board.py': 2.5, 'demo.py': 17 }, p), 's'], [.88, { 'rider.crouch': .6, ...armsOut(S, 1.2), 'demo.py': 2 }, 'i'], [1, {}, D.catchE]]),
    { 'upper.rz': { k: [[0, 0]], o: [[.03 * D.F, 2, 0]], env: [[0, 0], [.3, 1], [.72, 1], [.85, 0]] } }),
  ev: [[.12, 'pop'], [.28, 'trick', name], [.88, 'land']], note }; };
lib('nosegrab', 'Grabs', 'Nosegrab', grab('Nosegrab', (S, D) => ({ 'armL.rx': -.7, 'armL.rz': -.15, 'armR.rz': -1.5 * D.F, 'board.rz': .45, 'torso.rz': -.25, 'head.rx': .3 }), 'The front hand takes the nose and pulls it up, the back arm thrown out.'));
lib('indy', 'Grabs', 'Indy', grab('Indy', (S, D) => ({ 'armR.rx': -1.1, 'armR.rz': .2, 'armL.rz': 1.7 * D.F, 'board.rx': -.45, 'upper.rx': .2, 'head.ry': .3 }), 'The back hand grabs the toe edge between the feet, the card tipped up to it.'));
lib('method', 'Grabs', 'Method', grab('Method', (S, D) => ({ 'armL.rx': .9, 'armL.rz': .2, 'armR.rz': -1.9 * D.F, 'board.rx': .7, 'board.rz': .2, 'torso.rx': -.15, 'upper.rx': -.35, 'head.ry': -.4 }), 'The front hand takes the heel edge behind, the card arched up behind the back. Styled.'));
lib('melon', 'Grabs', 'Melon', grab('Melon', (S, D) => ({ 'armL.rx': .6, 'armL.rz': -.2, 'armR.rz': -1.4 * D.F, 'board.rx': .45, 'head.rx': .3 }), 'The front hand reaches down behind the front leg to the heel edge.'));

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
lib('cast_spell', 'Summon', 'Cast a Spell card', S => ({ len: 1.5, q: 'beat',
  tr: poses([[0, {}], [.3, { 'armR.rx': -2.6, 'armR.rz': -.3, 'head.rx': -.3, 'rider.crouch': .3, 'fx.glow': 1 }, 's'], [.55, { 'armR.rx': -1.4, 'armR.rz': -.6, 'upper.ry': -.3, 'torso.rx': .2, 'fx.glow': 2 }, 'o'], [1, {}, 's']]),
  ev: [[.55, 'summon', 'spell']], note: 'The card held high, then thrown down the line it hits.' }));
lib('set_trap', 'Summon', 'Set a Trap card', S => ({ len: 1, q: 'beat',
  tr: poses([[0, {}], [.4, { 'armR.rx': .9, 'armR.rz': -.5, 'rider.crouch': .8, 'upper.ry': .4, 'head.ry': .6 }, 'o'], [1, {}, 's']]),
  ev: [[.4, 'summon', 'trap']], note: 'A low flick behind: the card skims down onto the ground face down.' }));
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
// ---------- Motion cast: Wend, the Latecomer (the starter). DESIGN ONLY. Parts: card trail legs torso armL armR head scarf cape.
// How he moves: an unhurried wanderer who arrived late and is in no rush. Weight in the hips, long easy carves, the scarf and cape doing the
// talking. He lands soft and rolls out of it. When he does something big it is quiet first, then sudden.
(function (G) {
'use strict';
const M = G.DSMotion, { poses, merge, osc, TAU, PI } = M;
M.cast('wend', {
  name: 'Wend', about: 'Unhurried and low in the hips. Long, easy carves; the scarf and cape do the talking. Quiet, then sudden.',
  style: { w: .45, snap: .45, float: .6, flair: .55, bounce: .45, lean: .7, tuck: .5, arms: 'wide', spin: 1, el: 'Starter' },
  clips: {
    idle: S => ({ len: 4, loop: true, q: 'bar', mood: true, name: 'Idle on the card',
      tr: { 'lift.py': osc(.8, 1, 0), 'lift.rx': osc(.03, 1, .25), 'rider.crouch': { k: [[0, .08]], o: [[-.05, 4, 0, 2]] }, 'upper.ry': osc(.06, 1, .1),
        'head.ry': { k: [[0, .5]], o: [[.18, 1, 0]] }, 'head.rx': osc(-.05, 4, .15, 2), 'torso.rx': { k: [[0, .06]], o: [[-.02, 4, .08, 2]] },
        'armL.rz': { k: [[0, .2]], o: [[.04, 2, 0]] }, 'armR.rz': { k: [[0, -.12]], o: [[.03, 2, .3]] }, 'armR.rx': .25,
        'scarf.rz': osc(.16, 2, .2), 'scarf.ry': osc(.14, 1, 0), 'cape.rz': osc(.07, 1, .5), 'cape.rx': osc(.05, 2, .1) },
      note: 'Weight on the back foot, one hand resting by the sash, the veil turning slowly to the horizon. The knees give on every beat.' }),
    fidget_a: { name: 'Looks at the mark on his hand', len: 8, q: 'bar',
      tr: poses([[0, {}], [.15, { 'armL.rx': -1.25, 'armL.rz': -.35, 'head.rx': .45, 'head.ry': .35, 'upper.ry': .2, 'rider.crouch': .25 }, 's'],
        [.45, { 'armL.rx': -1.3, 'armL.rz': -.4, 'armL.ry': .5, 'head.rx': .5, 'head.ry': .4, 'upper.ry': .22, 'rider.crouch': .3, 'fx.glow': .8 }, 's'],
        [.6, { 'armL.rx': -1.2, 'armL.rz': -.3, 'armL.ry': -.2, 'head.rx': .4, 'head.ry': .35, 'rider.crouch': .25 }, 's'], [.78, { 'armL.rx': -.3, 'head.rx': 0, 'head.ry': -.5, 'upper.ry': -.1, 'scarf.rz': .35, 'cape.rz': .12 }, 's'], [1, {}, 's']]),
      ev: [[.45, 'glyph']], note: 'He lifts his hand and turns it over: the mark of the missing spoke glows once. Then he looks up the road as if someone called.' },
    fidget_b: { name: 'Shades his eyes, reads the wind', len: 8, q: 'bar',
      tr: poses([[0, {}], [.2, { 'armR.rx': -2.4, 'armR.rz': -.5, 'head.rx': -.15, 'head.ry': -.2, 'torso.rx': -.05 }, 's'], [.4, { 'armR.rx': -2.4, 'armR.rz': -.5, 'head.ry': .45, 'upper.ry': .2 }, 's'],
        [.55, { 'armR.rx': -2.35, 'armR.rz': -.45, 'head.ry': -.5, 'upper.ry': -.15 }, 's'], [.7, { 'armR.rx': -.3, 'armL.rz': .9, 'armL.rx': -.5, 'head.ry': 0, 'scarf.rz': .3 }, 's'], [.85, { 'armL.rz': .4, 'scarf.rz': .1 }, 's'], [1, {}, 's']]),
      note: 'A hand to the brow, the veiled head sweeping slowly across the horizon, then an open palm held out to feel which way the sand is blowing.' },
    taunt: { name: 'The blank card', len: 2, q: 'beat',
      tr: poses([[0, {}], [.25, { 'armR.rx': -2.2, 'armR.rz': -.25, 'head.rx': -.1, 'upper.ry': -.2, 'rider.crouch': .1 }, 'b'], [.65, { 'armR.rx': -2.25, 'armR.rz': -.3, 'armR.ry': .6, 'head.ry': .2, 'fx.glow': 1.2, 'scarf.rz': .35, 'cape.rx': -.25 }, 's'], [1, {}, 's']]),
      ev: [[.25, 'taunt']], note: 'He holds up his blank card between two fingers, turns it, and the empty face catches the light. Nothing written on it yet.' },
    signature: { name: 'The Long Road (signature)', len: 3, unit: 'sim', q: 'now', grp: 'Specials',
      tr: merge(poses([[0, { 'rider.crouch': .9 }], [.1, { 'rider.py': 3, 'rider.crouch': -.2, 'armL.rz': 1.4, 'armR.rz': -1.4, 'demo.py': 8 }, 'o'],
        [.35, { 'rider.py': 8, 'board.py': 3, 'rider.crouch': .2, 'armL.rz': 2.9, 'armR.rz': -2.9, 'head.rx': -.4, 'cape.rx': -.6, 'demo.py': 28, 'fx.glow': 1.5, 'fx.trail': 2 }, 'o'],
        [.6, { 'rider.py': 7, 'board.py': 2.5, 'rider.crouch': .5, 'armL.rz': .6, 'armR.rz': -.6, 'armL.rx': -1, 'armR.rx': -1, 'head.rx': .3, 'demo.py': 26, 'fx.glow': 2 }, 's'],
        [.88, { 'rider.crouch': 1, 'torso.rx': .4, 'demo.py': 0, 'lift.py': -1.5 }, 'i'], [1, {}, 'e']]),
        { 'demo.ry': [[0, 0], [.12, 0], [.85, TAU * 1.5, 'x'], [1, TAU * 1.5]], 'board.rx': [[0, 0], [.35, 0], [.8, -TAU, 's'], [1, -TAU]] }),
      ev: [[.1, 'pop'], [.12, 'trick', 'The Long Road'], [.35, 'glyph'], [.88, 'land', 'special']], note: 'A slow rise with the arms spread like a road opening, a 540 with the cape full out, and one late kickflip caught just before the sand.' },
    story_entrance: { name: 'Arrives late, out of the Veiled Face', len: 16, q: 'bar', mouthOpen: 4,
      tr: merge(poses([[0, { 'rider.crouch': .9, 'torso.rx': .5, 'head.rx': .4, 'armR.rx': -1.6, 'armR.rz': -.2, 'fx.dim': .5 }],
        [.3, { 'rider.crouch': .7, 'torso.rx': .4, 'head.rx': .3, 'armR.rx': -1.5, 'fx.dim': .25 }, 's'],
        [.42, { 'rider.crouch': .4, 'torso.rx': .1, 'head.rx': -.1, 'armR.rx': -.3, 'fx.dim': 0 }, 'o'], [.5, { 'rider.crouch': .5, 'head.ry': .6, 'upper.ry': .3 }, 's'],
        [.62, { 'armL.rx': -1.25, 'armL.rz': -.35, 'head.rx': .45, 'head.ry': .3, 'fx.glow': 1 }, 's'], [.72, { 'armL.rx': -.2, 'head.rx': -.1, 'head.ry': -.7, 'upper.ry': -.3 }, 's'],
        [.84, { 'armR.rx': -1.4, 'armR.rz': -1.1, 'armL.rz': .5, 'head.rx': -.1, 'head.ry': .25, 'upper.ry': .3, 'fx.glow': 1.6 }, 'b'], [.94, { 'armR.rx': -1.45, 'armR.rz': -1.0, 'armL.rz': .4, 'upper.ry': .25, 'fx.glow': .8 }, 's'], [1, {}, 's']], { zero: true }),
        { 'scarf.rz': [[0, .6], [.45, .2], [1, 0]] }),
      ev: [[.42, 'land', 'start'], [.62, 'glyph'], [.84, 'summon', 'Dust Lark']], line: 'Wend has no rival line: he is you. He rides out of his own veiled mouth late, looks at his hand, writes the Dust Lark onto the blank card and turns to the road.',
      note: 'Head bowed, an arm across the veil, he rides out of the Veiled Face late as always. He looks at the mark on his hand, writes a Dust Lark onto the blank card and flicks it out on the beat. At the start of every run.' },
    summon_in: { name: 'Writes the blank card', len: 2, q: 'beat',
      tr: poses([[0, {}], [.18, { 'armR.rx': -1.1, 'armR.rz': -.2, 'head.rx': .35, 'head.ry': -.2, 'upper.ry': -.2, 'rider.crouch': .35 }, 's'],
        [.36, { 'armR.rx': -1.2, 'armR.rz': -.25, 'armL.rx': -1.1, 'armL.rz': -.2, 'armL.ry': .4, 'head.rx': .45, 'upper.ry': -.15, 'rider.crouch': .4, 'fx.glow': .8 }, 's'],
        [.5, { 'armR.rx': -1.6, 'armR.rz': -1.1, 'armL.rz': .5, 'armL.rx': -.2, 'head.rx': -.15, 'head.ry': .25, 'upper.ry': .3, 'rider.crouch': .1, 'scarf.rz': .4, 'fx.glow': 1.8 }, 'b'],
        [.7, { 'armR.rx': -1.4, 'armR.rz': -.9, 'upper.ry': .25, 'head.ry': .3, 'scarf.rz': .2, 'fx.glow': .8 }, 's'], [1, {}, 's']]),
      ev: [[.36, 'glyph'], [.5, 'summon']], note: 'He holds up his blank card and runs a thumb across it: the mark on his hand writes a creature onto it, and he flicks it out on the beat.' },
    hit_heavy: { name: 'Hit, heavy (rolls with it)', len: 1.5, q: 'now', add: true,
      tr: poses([[0, {}], [.1, { 'upper.rx': -.4, 'upper.ry': .3, 'head.rx': -.4, 'head.ry': .3, 'rider.crouch': .45, 'armL.rz': 1.2, 'armR.rz': -1.4, 'board.rx': .35, 'board.ry': .3, 'lift.px': -2.5, 'cape.rx': -.5, 'scarf.rz': .5, 'fx.dim': .45 }, 'o'],
        [.35, { 'upper.rx': .25, 'upper.ry': -.15, 'rider.crouch': .85, 'torso.rx': .2, 'armL.rz': .3, 'armR.rz': -.3, 'board.rx': -.15, 'board.ry': -.1, 'fx.dim': .2 }, 's'],
        [.65, { 'rider.crouch': .4, 'board.rx': .05, 'head.ry': -.25 }, 's'], [1, {}, 'e']]),
      ev: [[.05, 'hit', 'heavy']], note: 'Spun half round by the blow, he sinks low into the card, lets it carry him, and comes up already looking down the road.' },
    defeat: { name: 'Defeat: the mark goes dark', len: 8, q: 'bar',
      tr: poses([[0, {}], [.1, { 'upper.rx': -.3, 'head.rx': -.4, 'board.rx': .25, 'lift.px': -2, 'cape.rx': -.4, 'fx.dim': .3 }, 'o'],
        [.3, { 'rider.crouch': 1.15, 'upper.rx': .5, 'head.rx': .42, 'scarf.rz': .35, 'cape.rx': -.15, 'armL.rx': -1.2, 'armL.rz': -.3, 'armR.rx': -.4, 'armR.rz': -.1, 'board.rx': -.08, 'lift.py': -4, 'fx.dim': .55, 'fx.trail': -1 }, 's'],
        [.55, { 'rider.crouch': 1.2, 'upper.rx': .55, 'head.rx': .5, 'head.ry': .2, 'armL.rx': -1.25, 'armL.rz': -.35, 'armL.ry': .4, 'armR.rx': -.45, 'lift.py': -6, 'fx.dim': .7, 'fx.trail': -1 }, 's'],
        [.8, { 'rider.crouch': 1.2, 'upper.rx': .58, 'head.rx': .55, 'scarf.rz': .15, 'armL.rx': -.5, 'armL.rz': -.1, 'armR.rx': -.45, 'lift.py': -7, 'lift.rz': -.08, 'fx.dim': .78, 'fx.trail': -1 }, 's'],
        [1, { 'rider.crouch': 1.2, 'upper.rx': .58, 'head.rx': .55, 'scarf.rz': .15, 'armL.rx': -.5, 'armR.rx': -.45, 'lift.py': -7.5, 'fx.dim': .8, 'fx.trail': -1 }, 's']], { zero: false }),
      ev: [[.05, 'ko'], [.1, 'defeat']], note: 'Struck down onto one knee on the sinking card. He looks at his hand once more as the mark fades, then lets it fall. He stays on the card.' },
    victory: { name: 'Victory: the road opens', len: 8, q: 'bar',
      tr: merge(poses([[0, {}], [.12, { 'rider.crouch': .7, 'torso.rx': .25, 'head.rx': .3 }, 'i'],
        [.25, { 'rider.py': 3, 'rider.crouch': -.15, 'armL.rz': 1.5, 'armR.rz': -1.5, 'armL.rx': -.3, 'armR.rx': -.3, 'head.rx': -.35, 'lift.py': 3, 'cape.rx': -.5, 'scarf.rz': .5, 'fx.glow': 1.8 }, 'o'],
        [.5, { 'rider.py': 1, 'armL.rz': 1.3, 'armR.rz': -1.3, 'head.rx': -.2, 'lift.py': 3.5, 'fx.glow': 1 }, 's'],
        [.7, { 'armL.rz': .2, 'armL.rx': -1.25, 'armR.rz': -.2, 'head.rx': .35, 'head.ry': .3, 'upper.ry': .2, 'lift.py': 2, 'fx.glow': 1.2 }, 's'],
        [.88, { 'armL.rx': -.3, 'head.rx': -.05, 'head.ry': -.6, 'upper.ry': -.25, 'lift.py': 1 }, 's'], [1, {}, 's']]),
        { 'demo.ry': [[0, 0], [.25, 0], [.55, TAU, 'x'], [1, TAU]] }),
      ev: [[.25, 'victory'], [.7, 'glyph']], note: 'Arms spread wide like the road opening, one slow turn on the beat, a glance at the mark on his hand (it glows a little brighter), then eyes back to the horizon.' },
    meet_talk: { name: 'Talking at the ring', len: 4, loop: true, q: 'bar',
      tr: { 'lift.py': osc(.6, 1, 0), 'rider.crouch': { k: [[0, .2]], o: [[-.06, 4, 0, 2]] }, 'upper.ry': { k: [[0, .15]], o: [[.05, 1, .2]] },
        'armL.rz': { k: [[0, .1]] }, 'armL.rx': { k: [[0, -.9]], o: [[.2, 2, .1]] }, 'armL.ry': osc(.2, 2, .3), 'armR.rz': -.15, 'armR.rx': .25,
        'head.rx': osc(.07, 4, .1), 'head.ry': { k: [[0, .25]], o: [[.1, 1, 0]] }, 'scarf.rz': osc(.12, 2, .2) },
      note: 'Says little: one open hand turning as he speaks, the other resting at the sash, the veil nodding on the beat.' },
    select_pose: { name: 'Picked', len: 8, loop: true, q: 'bar',
      tr: { 'lift.py': osc(1, 2, 0), 'rider.crouch': { k: [[0, .2]], o: [[-.08, 8, 0, 2]] }, 'upper.ry': { k: [[0, .3]], o: [[.08, 1, 0]] }, 'head.ry': { k: [[0, .5]], o: [[.15, 1, .2]] },
        'armR.rx': { k: [[0, -.5]] }, 'armR.rz': -.2, 'armL.rz': .3, 'cape.rz': osc(.08, 2, 0), 'scarf.rz': osc(.15, 2, .2) },
      note: 'Three-quarter to the camera, the veil turned to you, one hand at the sash, scarf streaming.' }
  }
});
})(typeof window !== 'undefined' ? window : globalThis);
// ---------- Motion cast: Senna, the Forerunner (the second starter, Wend's mirror). DESIGN ONLY.
// Parts: card trail head tail(braids) bow legs torso armL armR cape, plus per skin: ringA (Dunebloom, Frostveil, Moonweaver, Every Dawn), orbA (Cinderlace, First Hand),
// kite (Kitesong), scarf (Moonweaver veil, Every Dawn ribbons), halo (Sunward, Every Dawn), rays (Sunward), moon (Moonweaver), sigil (Every Dawn), held (Stormglass parasol).
// How she moves: she went ahead and is always a little in front. Quick, light, graceful, precise: a ballerina's edge on a flying card. Up on the
// toes between beats, down into a plie ON them, arms always rounded and placed (never flung), every turn a pirouette (she turns the other way
// from Wend: spin -1). Where Wend is quiet-then-sudden she is already there: she snaps to a pose, holds it for one breath, and is off.
// Her mirror answer to Wend (his idle looks at the mark on his hand): hers touches the glowing spoke hairpin with her back hand (armR reaches up and
// round to the bun: armR.rx about -2.4 with rz about -.4). Front hand (armL) points the way, writes on the card, beckons.
// Her extras are always alive: braids and bow whip a beat behind the head, cape and veil trail, the rings and orbs turn faster when she is pleased.
(function (G) {
'use strict';
const M = G.DSMotion, { poses, merge, osc, TAU, PI } = M;
const B = (b, L) => b / L;
// laps of a circle on the map (demo travel the game's sim owns), n times round, from beat b0 to b1
const laps = (b0, b1, L, R, dir, n) => { const px = [[0, 0], [b0 / L, 0]], pz = [[0, 0], [b0 / L, 0]], ry = [[0, 0], [b0 / L, 0]], N = 16 * n;
  for (let i = 1; i <= N; i++) { const u = i / N, s = u * u * (3 - 2 * u), th = TAU * n * s, t = (b0 + (b1 - b0) * u) / L;
    px.push([t, R * Math.sin(th), 'l']); pz.push([t, dir * R * (1 - Math.cos(th)), 'l']); ry.push([t, -dir * th, 'l']); }
  px.push([1, 0]); pz.push([1, 0]); ry.push([1, -dir * TAU * n]); return { 'demo.px': px, 'demo.pz': pz, 'demo.ry': ry }; };
// the extras of a LOOP (every part a skin may carry; parts a skin lacks are skipped): whole cycles so it closes. L = beats in the loop, a = how much
const ex = (L, a) => { a = a == null ? 1 : a; const c = Math.max(1, Math.round(L / 4)), c2 = Math.max(1, Math.round(L / 2)), tn = 1;
  return { 'tail.rz': osc(.12 * a, c2, .2), 'tail.ry': osc(.16 * a, c, 0), 'tail.rx': osc(.07 * a, c2, .1),
    'bow.rz': osc(.1 * a, c2, .4), 'bow.ry': osc(.14 * a, c, .3), 'cape.rz': osc(.07 * a, c, .5), 'cape.rx': osc(.06 * a, c2, .1),
    'scarf.rz': osc(.15 * a, c2, .2), 'scarf.ry': osc(.15 * a, c, 0), 'ringA.rx': osc(.06 * a, c, .2), 'ringA.py': osc(.7 * a, c2, 0), 'ringA.ry': { k: [[0, 0], [1, TAU * tn, 'l']] },
    'orbA.py': osc(.6 * a, c2, .3), 'orbA.rx': osc(.05 * a, c, 0), 'orbA.ry': { k: [[0, 0], [1, -TAU * tn, 'l']] },
    'kite.rz': osc(.14 * a, c, .2), 'kite.ry': osc(.25 * a, c, .5), 'kite.py': osc(.8 * a, c2, .1),
    'halo.rz': osc(.04 * a, c, .1), 'halo.s': osc(-.03 * a, L, 0, 2), 'rays.rz': osc(.15 * a, c, .3), 'moon.ry': { k: [[0, 0], [1, TAU * tn, 'l']] },
    'sigil.ry': osc(.06 * a, c, 0), 'sigil.s': osc(-.02 * a, L, 0, 2), 'held.rz': osc(.1 * a, c2, .2), 'held.rx': osc(.05 * a, c, .1) }; };
// the extras of a ONE-SHOT: whole sine cycles from phase 0 so they start and end at rest; cyc = cycles over the clip, a = how much
const exo = (cyc, a) => { a = a == null ? 1 : a; const env = [[0, 0], [.12, 1], [.85, 1], [1, 0]], o = (amp, c, ph) => ({ o: [[amp * a, c, ph || 0]], env });
  return { 'tail.rz': o(.2, cyc), 'tail.ry': o(.24, cyc), 'tail.rx': o(.12, cyc), 'bow.rz': o(.18, cyc), 'bow.ry': o(.2, cyc), 'cape.rz': o(.1, cyc), 'cape.rx': o(.1, cyc),
    'scarf.rz': o(.22, cyc), 'scarf.ry': o(.2, cyc), 'ringA.rx': o(.1, cyc), 'ringA.py': o(1, cyc), 'orbA.py': o(.8, cyc), 'orbA.rx': o(.08, cyc), 'kite.rz': o(.2, cyc),
    'kite.ry': o(.3, cyc), 'kite.py': o(1.2, cyc), 'halo.rz': o(.06, cyc), 'rays.rz': o(.08, cyc), 'sigil.ry': o(.1, cyc), 'held.rz': o(.16, cyc), 'moon.rz': o(.06, cyc) }; };
// a whole-turn spin of the turning extras over a span of a one-shot (they end on a whole turn, so they end at rest): turns of each, ease e
const spinX = (t0, t1, k, e) => { const m = (t0 + t1) / 2; return { 'ringA.ry': [[0, 0], [t0, 0], [t1, TAU * k, e || 'x'], [1, TAU * k]], 'orbA.ry': [[0, 0], [t0, 0], [t1, -TAU * k, e || 'x'], [1, -TAU * k]],
  'rays.rz': [[0, 0], [t0, 0], [m, -1.2, 's'], [t1, 0, 's'], [1, 0]], 'moon.ry': [[0, 0], [t0, 0], [t1, TAU * k, e || 'x'], [1, TAU * k]],
  'sigil.ry': [[0, 0], [t0, 0], [t1, TAU * k, e || 'x'], [1, TAU * k]] }; };
const PIN = { 'armR.rx': -2.5, 'armR.rz': .2, 'armR.ry': -.2 };                  // the back hand at the spoke hairpin
const ROUND = { 'armL.rz': .45, 'armL.rx': -.7, 'armR.rz': -.45, 'armR.rx': -.7 };  // arms rounded in front, like fifth position
const MEET = 'Rides quick, light circles ahead of the start, always a little in front; now and then she touches the hairpin and it glows.';
const L20 = 20;
M.cast('senna', {
  name: 'Senna', about: 'Quick, light and exact, a ballerina on a flying card: up on her toes between beats, a plie on them, arms placed and rounded, always a little in front; the hairpin is touched, never fussed.',
  style: { w: .18, snap: .85, float: .85, flair: .9, bounce: .7, lean: .75, tuck: .7, arms: 'wide', spin: -1, el: 'Starter', glow: 0xfff0c8, accent: 0xe0567a },
  clips: {
    idle: S => ({ len: 4, loop: true, q: 'bar', mood: true, name: 'Idle on her toes, touching the hairpin',
      tr: merge({ 'lift.py': osc(.9, 1, 0), 'lift.rx': osc(.03, 1, .25), 'lift.rz': osc(.02, 2, .1),
        'rider.py': { k: [[0, .4]], o: [[.3, 4, 0, 1]] }, 'rider.crouch': { k: [[0, .1]], o: [[-.07, 4, 0, 2]] },
        'upper.ry': { k: [[0, .12]], o: [[.06, 1, .1]] }, 'torso.rx': { k: [[0, .04]], o: [[-.02, 4, .06, 2]] }, 'torso.rz': osc(-.025, 1, 0),
        'head.ry': { k: [[0, .1]], o: [[.26, 1, 0]] }, 'head.rz': osc(.05, 2, .3), 'head.rx': osc(-.05, 4, .15, 2),
        'armL.rz': { k: [[0, .32]], o: [[.05, 2, 0]] }, 'armL.rx': { k: [[0, -.25]], o: [[.05, 2, .3]] },
        'armR.rx': { k: [[0, .2], [.3, .2], [.5, -2.4, 'o'], [.72, -2.4], [.92, .2, 's'], [1, .2]] }, 'armR.rz': { k: [[0, -.25], [.5, .2], [.72, .2], [1, -.25]] }, 'armR.ry': { k: [[0, 0], [.5, -.2], [.72, -.2], [1, 0]] },
        'fx.glow': { k: [[0, .1], [.4, .1], [.56, 1.1, 'o'], [.78, .3], [1, .1]] } }, ex(4)),
      note: 'Up on her toes, knees giving on every beat, arms rounded; once a bar her back hand rises to the glowing hairpin and brushes it, the light swells, and the braids and bow swing after the turn of her head.' }),
    fidget_a: { name: 'Draws the spoke and looks at it', len: 8, q: 'bar',
      tr: merge(poses([[0, {}], [B(1, 8), { ...PIN, 'head.rx': -.1, 'head.ry': .25, 'head.rz': .15, 'rider.crouch': .15, 'fx.glow': .6 }, 'b'],
        [B(2, 8), { 'armR.rx': -2.9, 'armR.rz': -.05, 'armR.ry': -.1, 'head.rx': -.3, 'head.ry': .15, 'upper.ry': .15, 'rider.py': .8, 'rider.crouch': 0, 'armL.rz': .8, 'armL.rx': -.3, 'fx.glow': 1.5 }, 'o'],
        [B(3, 8), { 'armR.rx': -1.65, 'armR.rz': -.3, 'armR.ry': .6, 'armL.rz': .5, 'armL.rx': -.6, 'head.rx': .4, 'head.ry': .3, 'upper.ry': .3, 'rider.crouch': .25, 'fx.glow': 1.7 }, 'o'],
        [B(4.25, 8), { 'armR.rx': -1.6, 'armR.rz': -.3, 'armR.ry': -.4, 'armL.rz': .5, 'armL.rx': -.6, 'head.rx': .45, 'head.ry': .25, 'upper.ry': .3, 'rider.crouch': .3, 'fx.glow': 1 }, 's'],
        [B(5.25, 8), { 'armR.rx': -2.6, 'armR.rz': .05, 'armR.ry': -.2, 'head.rx': -.1, 'head.ry': .3, 'rider.py': 1, 'rider.crouch': -.05, 'armL.rz': 1, 'armL.rx': -.4, 'upper.ry': .2, 'fx.glow': 2 }, 'o'],
        [B(6.25, 8), { 'armR.rx': -.3, 'armR.rz': -.3, 'head.rx': .05, 'head.ry': -.25, 'head.rz': -.14, 'rider.crouch': .2, 'armL.rz': .6, 'fx.glow': .5 }, 's'],
        [B(7, 8), { 'head.ry': .35, 'head.rx': -.08, 'head.rz': .1, 'upper.ry': .1, 'fx.glow': .2 }, 'o'], [1, {}, 's']]), exo(4, 1)),
      ev: [[B(2, 8), 'glyph'], [B(5.25, 8), 'glyph']],
      note: 'Her back hand finds the hairpin and draws the spoke half out: it flares, she brings it down in front of her and turns it over to look at it, then slides it home with a little relevé and a tilt of the head that says it is hers.' },
    fidget_b: S => ({ name: 'Always a step ahead, waits and beckons', len: 8, q: 'bar',
      tr: merge(poses([[0, {}], [B(.75, 8), { 'rider.py': 1.2, 'rider.crouch': -.1, 'armL.rz': 1.1, 'armL.rx': -.4, 'armR.rz': -1.1, 'armR.rx': -.4, 'head.rx': -.15, 'head.ry': .2, 'torso.rz': -.05 }, 'o'],
        [B(2, 8), { 'rider.py': .3, 'rider.crouch': .1, 'upper.ry': -.45, 'head.ry': -.85, 'head.rx': -.05, 'head.rz': .12, 'armL.rz': .7, 'armL.rx': -.8, 'armR.rz': -.5, 'armR.rx': -.3, 'fx.glow': .3 }, 'o'],
        [B(3, 8), { 'rider.crouch': .15, 'upper.ry': -.4, 'head.ry': -.8, 'head.rz': .15, 'armL.rx': -1.4, 'armL.rz': .55, 'armL.ry': .5, 'armR.rz': -.5, 'armR.rx': -.3 }, 's'],
        [B(3.5, 8), { 'rider.crouch': .15, 'upper.ry': -.4, 'head.ry': -.8, 'head.rz': .15, 'armL.rx': -1.4, 'armL.rz': .55, 'armL.ry': -.3, 'armR.rz': -.5, 'armR.rx': -.3 }, 'o'],
        [B(4, 8), { 'rider.crouch': .15, 'upper.ry': -.4, 'head.ry': -.8, 'head.rz': .15, 'armL.rx': -1.4, 'armL.rz': .55, 'armL.ry': .5, 'armR.rz': -.5, 'armR.rx': -.3 }, 'o'],
        [B(4.5, 8), { 'rider.crouch': .15, 'upper.ry': -.4, 'head.ry': -.8, 'head.rz': .15, 'armL.rx': -1.4, 'armL.rz': .55, 'armL.ry': -.3, 'armR.rz': -.5, 'armR.rx': -.3 }, 'o'],
        [B(5, 8), { 'rider.crouch': .35, 'upper.ry': .1, 'head.ry': .3, 'head.rz': -.1, 'armL.rz': .3, 'armL.rx': -.2, 'armR.rz': -.3, 'armR.rx': .3 }, 's'],
        [B(5.5, 8), { 'rider.crouch': .1, 'upper.ry': .1, 'head.ry': .3, 'head.rz': .1, 'armL.rz': .3, 'armL.rx': -.2, 'armR.rz': -.3, 'armR.rx': .3 }, 'o'],
        [B(6, 8), { 'rider.crouch': .4, 'torso.rx': .12, 'armL.rz': .7, 'armL.rx': -.6, 'armR.rz': -.7, 'armR.rx': -.6 }, 'i'],
        [B(7.25, 8), { 'rider.py': 1.4, 'rider.crouch': -.1, ...ROUND, 'armL.rz': 1.2, 'armR.rz': -1.2, 'head.rx': -.15, 'head.ry': .3 }, 'o'],
        [B(7.75, 8), { 'rider.crouch': .35, 'armL.rz': .7, 'armR.rz': -.7 }, 'i'], [1, {}, 'e']]),
        { 'rider.ry': [[0, 0], [B(6, 8), 0], [B(7.25, 8), TAU * S.spin, 'x'], [1, TAU * S.spin]] }, exo(5, 1.1)),
      ev: [[B(7.25, 8), 'land', 'light']],
      note: 'She rises onto her toes, then looks back over her shoulder for you and beckons with two fingers, twice, tapping her foot; then, a little impatient, she sweeps round in a quick pirouette and lands facing the road: already ahead.' }),
    taunt: { name: 'Catch me, then', len: 2, q: 'beat',
      tr: merge(poses([[0, {}], [.2, { ...PIN, 'head.rx': -.15, 'head.rz': .2, 'head.ry': .3, 'rider.py': .6, 'rider.crouch': .1, 'fx.glow': 1.1 }, 'o'],
        [.5, { 'armR.rx': -1.2, 'armR.rz': -1.0, 'armR.ry': -.2, 'armL.rx': .3, 'armL.rz': .5, 'head.rx': .12, 'head.ry': .45, 'head.rz': -.18, 'upper.ry': .3, 'rider.py': 1, 'rider.crouch': -.05, 'torso.rz': -.1, 'fx.glow': .8 }, 'o'],
        [.75, { 'armR.rx': -.7, 'armR.rz': -.8, 'armL.rx': -.5, 'armL.rz': 1.3, 'rider.crouch': .45, 'torso.rx': .2, 'head.rx': .15, 'head.ry': .3, 'upper.ry': .25 }, 's'], [1, {}, 'e']]), exo(2, 1)),
      ev: [[.5, 'taunt']], note: 'She brushes the glowing hairpin, then flicks two fingers at you from up on her toes with her chin tipped, and drops into a little curtsy: catch me, then.' },
    signature: S => ({ name: "The Forerunner's Fouette (signature)", len: 3, unit: 'sim', q: 'now', grp: 'Specials',
      tr: merge(poses([[0, { 'rider.crouch': .9, 'torso.rx': .35, 'armL.rz': .3, 'armR.rz': -.3, 'armL.rx': .5, 'armR.rx': .5, 'head.rx': .2 }],
        [.09, { 'rider.py': 3.5, 'rider.crouch': -.25, 'armL.rz': 2.2, 'armR.rz': -2.2, 'armL.rx': -.2, 'armR.rx': -.2, 'head.rx': -.3, 'demo.py': 10, 'fx.glow': 1, 'fx.trail': 1.2, 'tail.rx': -.4, 'cape.rx': -.4 }, 'o'],
        [.3, { 'rider.py': 7, 'board.py': 3, 'rider.crouch': .45, 'armL.rz': 2.95, 'armR.rz': -2.95, 'armL.rx': -.1, 'armR.rx': -.1, 'head.rx': -.45, 'demo.py': 30, 'fx.glow': 1.8, 'fx.trail': 2, 'cape.rx': -.55, 'tail.rx': -.5, 'bow.rz': .4, 'scarf.rz': .6 }, 'o'],
        [.48, { 'rider.py': 7.5, 'board.py': 3, 'rider.crouch': .75, 'armL.rz': .3, 'armR.rz': -.3, 'armL.rx': -1, 'armR.rx': -1, 'head.rx': .1, 'torso.rx': .15, 'demo.py': 32, 'fx.glow': 2, 'fx.trail': 2, 'cape.rx': -.2, 'tail.rx': -.1 }, 's'],
        [.72, { 'rider.py': 5, 'board.py': 2.5, 'rider.crouch': .35, 'armL.rz': 2.6, 'armR.rz': -2.9, 'armL.rx': -.3, 'armR.rx': -.3, 'head.rx': -.35, 'demo.py': 20, 'fx.glow': 2, 'fx.trail': 1.5, 'cape.rx': -.4, 'scarf.rz': .5 }, 's'],
        [.86, { 'rider.crouch': .9, 'torso.rx': .4, 'armL.rz': .9, 'armR.rz': -.9, 'armL.rx': -.6, 'armR.rx': -.6, 'head.rx': .2, 'demo.py': 2, 'lift.py': -.8, 'fx.glow': 1 }, 'i'], [1, {}, 'e']]),
        { 'demo.ry': [[0, 0], [.1, 0], [.84, TAU * 2 * S.spin, 'x'], [1, TAU * 2 * S.spin]], 'board.rx': [[0, 0], [.3, 0], [.8, -TAU, 's'], [1, -TAU]], 'rider.ry': [[0, 0], [.4, 0], [.62, TAU * S.spin, 'x'], [1, TAU * S.spin]],
          'tail.ry': [[0, 0], [.2, .5], [.5, -.7], [.8, .5], [1, 0]], 'bow.ry': [[0, 0], [.25, -.5], [.55, .6], [.85, -.3], [1, 0]], 'kite.py': [[0, 0], [.3, 4], [.6, 5], [.9, 1], [1, 0]], 'kite.rz': [[0, 0], [.3, .3], [.6, -.3], [1, 0]],
          'held.rz': [[0, 0], [.3, .4], [.6, -.3], [1, 0]], 'halo.rz': [[0, 0], [.5, .12], [1, 0]], 'halo.s': [[0, 0], [.3, .12], [.5, .2], [.9, .05], [1, 0]], 'sigil.s': [[0, 0], [.5, .15], [1, 0]] }, spinX(.1, .84, 1)),
      ev: [[.09, 'pop'], [.11, 'trick', "The Forerunner's Fouette"], [.3, 'glyph'], [.48, 'element'], [.86, 'land', 'special']],
      note: 'A plie, then a leap straight up with both arms overhead, the card kickflipping once beneath her while she snaps into two whole fouette turns with her arms drawn in tight; the hairpin blazes, the rings and braids whip round her, and she opens her arms again to land on the card soft as a thrown letter.' }),
    story_entrance: { name: 'Rides out of her own mouth, already ahead', len: L20, q: 'bar', mouthOpen: 4,
      tr: merge(poses([[0, { 'rider.crouch': 1, 'upper.rx': .35, 'head.rx': .45, 'armL.rx': .35, 'armR.rx': .4, 'armR.rz': -.2, 'fx.dim': .45, 'lift.py': -1 }],
        [B(3.5, L20), { 'rider.crouch': 1, 'upper.rx': .35, 'head.rx': .4, 'armL.rx': .35, 'armR.rx': .4, 'armR.rz': -.2, 'fx.dim': .3, 'fx.glow': .3, 'lift.py': -.6 }, 's'],
        [B(4, L20), { 'rider.crouch': .75, 'upper.rx': .15, 'head.rx': 0, ...PIN, 'armL.rx': .3, 'fx.dim': .1, 'fx.glow': 1 }, 'o'],
        [B(5.5, L20), { 'rider.crouch': .1, 'upper.rx': -.15, 'head.rx': -.3, 'armR.rx': -.3, 'armR.rz': -1.2, 'armL.rz': 1.1, 'armL.rx': -.2, 'fx.glow': 1.2, 'fx.trail': 1.5, 'scarf.rz': .5 }, 'o'],
        [B(6.5, L20), { 'rider.crouch': .3, 'head.ry': .45, ...ROUND, 'armL.rz': .7, 'armR.rz': -.7, 'fx.trail': 1.5 }, 's'],
        [B(7.5, L20), { 'rider.crouch': .35, 'upper.rz': -.1, 'head.ry': .5, 'armL.rz': .9, 'armL.rx': -.4, 'armR.rz': -1.1, 'armR.rx': -.3, 'fx.trail': 2 }, 's'],
        [B(9.5, L20), { 'rider.crouch': .3, 'upper.rz': -.1, 'head.ry': .3, ...PIN, 'armL.rz': .9, 'armL.rx': -.4, 'fx.glow': 1.3, 'fx.trail': 2 }, 's'],
        [B(10.5, L20), { 'rider.crouch': .35, 'upper.rz': -.1, 'head.ry': .45, 'armR.rx': -.3, 'armR.rz': -1.1, 'armL.rz': .9, 'armL.rx': -.4, 'fx.glow': .3, 'fx.trail': 2 }, 'o'],
        [B(12, L20), { 'rider.crouch': .3, 'upper.rz': -.08, 'head.ry': .5, 'armL.rz': .8, 'armR.rz': -.9, 'fx.trail': 1.5 }, 's'],
        [B(12.6, L20), { 'rider.crouch': .6, 'upper.ry': .35, 'head.ry': .55, 'head.rx': -.05, 'armL.rz': .6, 'armL.rx': -.5, 'armR.rz': -.4, 'armR.rx': -.5, 'fx.trail': .3 }, 'o'],
        [B(13.5, L20), { 'rider.crouch': .1, 'upper.ry': .35, 'head.ry': .5, 'head.rx': -.1, 'armL.rz': .5, 'armL.rx': -.6, 'armR.rz': -.5, 'armR.rx': -.6 }, 'o'],
        [B(14.5, L20), { 'rider.crouch': .15, 'upper.ry': .35, 'head.ry': .4, ...PIN, 'armL.rz': .5, 'armL.rx': -.6, 'head.rx': -.1, 'fx.glow': 1.2 }, 'o'],
        [B(15.25, L20), { 'rider.crouch': .1, 'upper.ry': .3, 'head.ry': .3, 'armR.rx': -2.9, 'armR.rz': -.05, 'armR.ry': -.1, 'armL.rz': .6, 'armL.rx': -.4, 'head.rx': -.3, 'fx.glow': 1.8 }, 'o'],
        [B(16.25, L20), { 'rider.crouch': .2, 'upper.ry': .3, 'head.ry': .35, 'head.rx': .3, 'armR.rx': -1.65, 'armR.rz': -.3, 'armR.ry': .6, 'armL.rx': -1.3, 'armL.rz': .4, 'fx.glow': 1.6 }, 'o'],
        [B(16.9, L20), { 'rider.crouch': .55, 'torso.rx': .3, 'upper.ry': .2, 'head.rx': .5, 'head.ry': .1, 'armL.rx': .9, 'armL.rz': .1, 'armL.ry': .3, 'armR.rx': -.3, 'armR.rz': -.9, 'fx.glow': 1.2 }, 's'],
        [B(17.25, L20), { 'rider.crouch': .55, 'torso.rx': .3, 'upper.ry': .2, 'head.rx': .5, 'head.ry': .1, 'armL.rx': .9, 'armL.rz': .1, 'armL.ry': -.4, 'armR.rx': -.3, 'armR.rz': -.9, 'fx.glow': 1.3 }, 'o'],
        [B(17.6, L20), { 'rider.crouch': .55, 'torso.rx': .3, 'upper.ry': .2, 'head.rx': .5, 'head.ry': .1, 'armL.rx': .9, 'armL.rz': .1, 'armL.ry': .4, 'armR.rx': -.3, 'armR.rz': -.9, 'fx.glow': 1.5 }, 'o'],
        [B(18, L20), { 'rider.crouch': .1, 'upper.ry': .35, 'head.rx': -.15, 'head.ry': .3, 'armL.rx': -1.5, 'armL.rz': .5, 'armR.rz': -1.0, 'armR.rx': -.4, 'torso.rz': -.1, 'fx.glow': 2.1, 'scarf.rz': .5 }, 'b'],
        [B(19, L20), { 'rider.crouch': .3, 'head.ry': .25, 'armL.rx': -1.2, 'armL.rz': .4, 'armR.rz': -.5, 'fx.glow': .6 }, 's'], [1, {}, 's']], { zero: true }),
        { 'rider.py': [[0, 0], [B(5, L20), 0], [B(5.5, L20), 2, 'o'], [B(6.3, L20), 0, 'i'], [B(7, L20), 0], [B(7.5, L20), .9, 'o'], [B(8, L20), 0, 'i'], [B(8.5, L20), .9, 'o'], [B(9, L20), 0, 'i'], [B(9.5, L20), .9, 'o'], [B(10, L20), 0, 'i'],
            [B(10.5, L20), .9, 'o'], [B(11, L20), 0, 'i'], [B(11.5, L20), .9, 'o'], [B(12, L20), 0, 'i'], [B(13, L20), 0], [B(13.5, L20), .7, 'o'], [B(14.4, L20), 0, 's'], [B(17.7, L20), 0], [B(18, L20), 1.4, 'o'], [B(18.8, L20), 0, 'i'], [1, 0]],
          'lift.rx': [[0, 0], [B(7, L20), 0], [B(7.9, L20), .26, 's'], [B(11.3, L20), .26], [B(12.3, L20), 0, 's'], [1, 0]], 'lift.rz': [[0, 0], [B(7, L20), 0], [B(8, L20), -.08, 's'], [B(11.3, L20), -.08], [B(12.3, L20), 0, 's'], [1, 0]],
          'cape.rx': [[0, 0], [B(5.5, L20), -.5, 'o'], [B(7, L20), -.3], [B(12, L20), -.3], [B(13, L20), 0, 's'], [1, 0]] },
        laps(7, 12, L20, 11, -1, 2), exo(10, 1.1), spinX(B(5.5, L20), B(12, L20), 1, 's')),
      ev: [[0, 'mouth_rise'], [B(4, L20), 'mouth_open'], [B(5.5, L20), 'mouth_out'], [B(9.5, L20), 'glyph'], [B(15.25, L20), 'glyph'], [B(18, L20), 'summon', 'Field Crow']], line: 'Senna has no rival line: she is you. ' + MEET,
      note: 'She is already standing in her own mouth when it opens, a hand to the glowing hairpin, and springs out onto the card. Two quick light circles ahead of the start, touching the hairpin once mid-turn; she stops facing you, draws the spoke and holds it up (it went ahead to the table and she took it), then crouches, writes a Field Crow on her card with one finger and flicks it out on the beat. At the start of every run.' },
    select_pose: { name: 'Picked: the Forerunner', len: 8, loop: true, q: 'bar',
      tr: merge({ 'lift.py': osc(1.1, 2, 0), 'rider.py': { k: [[0, .7]], o: [[.2, 8, 0, 1]] }, 'rider.crouch': { k: [[0, .05]], o: [[-.07, 8, 0, 2]] },
        'upper.ry': { k: [[0, .35]], o: [[.06, 1, 0]] }, 'torso.rz': -.05, 'head.ry': { k: [[0, .5]], o: [[.14, 1, .2]] }, 'head.rx': { k: [[0, -.15]], o: [[-.03, 8, .1, 2]] }, 'head.rz': { k: [[0, -.14]], o: [[.04, 2, 0]] },
        'armR.rx': { k: [[0, -2.5]], o: [[.03, 2, .2]] }, 'armR.rz': { k: [[0, .2]] }, 'armR.ry': -.2, 'armL.rz': { k: [[0, .65]], o: [[.05, 2, 0]] }, 'armL.rx': { k: [[0, -.35]], o: [[.04, 2, .3]] },
        'fx.glow': { k: [[0, .7]], o: [[-.35, 8, 0, 2]] } }, ex(8, 1.2)),
      note: 'Three-quarter to you, up on her toes, chin lifted, one hand resting at the glowing hairpin and the other arm drawn out low and long toward the road; the braids, bow and ribbons sway and the hairpin swells on each beat.' },
    summon_in: { name: 'Writes it on the card and flicks it out', len: 2, q: 'beat',
      tr: merge(poses([[0, {}], [.15, { ...PIN, 'head.rx': -.1, 'head.ry': .25, 'rider.crouch': .2, 'fx.glow': 1 }, 'o'],
        [.32, { 'armR.rx': -.9, 'armR.rz': -.4, 'armL.rx': .7, 'armL.rz': .15, 'armL.ry': .3, 'head.rx': .45, 'upper.ry': .15, 'torso.rx': .2, 'rider.crouch': .5, 'fx.glow': 1.3 }, 'o'],
        [.42, { 'armR.rx': -.9, 'armR.rz': -.4, 'armL.rx': .7, 'armL.rz': .15, 'armL.ry': -.35, 'head.rx': .45, 'upper.ry': .15, 'torso.rx': .2, 'rider.crouch': .5, 'fx.glow': 1.5 }, 'o'],
        [.52, { 'armL.rx': -1.45, 'armL.rz': .5, 'armR.rz': -1.0, 'armR.rx': -.4, 'head.rx': -.15, 'head.ry': .3, 'upper.ry': .3, 'rider.py': 1.2, 'rider.crouch': 0, 'fx.glow': 2.1, 'scarf.rz': .5 }, 'b'],
        [.75, { 'armL.rx': -1.2, 'armL.rz': .4, 'armR.rz': -.5, 'rider.crouch': .2, 'head.ry': .25, 'fx.glow': .8 }, 's'], [1, {}, 's']]), exo(3, 1.1)),
      ev: [[.15, 'glyph'], [.52, 'summon']], note: 'She touches the hairpin, bends and writes the creature on the card at her feet with one quick finger, then flicks it out in front of her on the beat, up on her toes.' },
    victory: S => ({ name: 'Victory: grand jete and curtsy', len: 8, q: 'bar',
      tr: merge(poses([[0, {}], [B(.75, 8), { 'rider.crouch': .8, 'torso.rx': .3, 'head.rx': .25, 'armL.rz': .4, 'armR.rz': -.4, 'armL.rx': .5, 'armR.rx': .5 }, 'i'],
        [B(1, 8), { 'rider.py': 4, 'board.py': 1.5, 'rider.crouch': -.25, 'armL.rz': 2.9, 'armR.rz': -2.9, 'head.rx': -.4, 'lift.py': 4, 'fx.glow': 2, 'cape.rx': -.5, 'scarf.rz': .5 }, 'o'],
        [B(2.5, 8), { 'rider.py': 3, 'board.py': 1.2, 'rider.crouch': .1, 'armL.rz': 2.4, 'armR.rz': -2.4, 'head.rx': -.3, 'lift.py': 5, 'fx.glow': 1.6 }, 's'],
        [B(3.75, 8), { 'rider.crouch': .7, 'torso.rx': .25, 'armL.rz': .6, 'armR.rz': -.6, 'armL.rx': -.8, 'armR.rx': -.8, 'lift.py': 0 }, 'i'],
        [B(4.25, 8), { 'rider.py': 1.4, 'rider.crouch': -.1, ...PIN, 'armL.rz': 1, 'armL.rx': -.4, 'head.rx': -.15, 'head.ry': .3, 'upper.ry': .2, 'fx.glow': 1.8 }, 'o'],
        [B(5.25, 8), { 'rider.py': 1.4, 'rider.crouch': -.05, ...PIN, 'armL.rz': 1, 'armL.rx': -.4, 'head.rx': -.15, 'head.ry': .3, 'upper.ry': .2, 'fx.glow': 1.2 }, 's'],
        [B(6.25, 8), { 'rider.crouch': .65, 'torso.rx': .4, 'head.rx': .5, 'armL.rz': .9, 'armL.rx': -.2, 'armR.rz': -.8, 'armR.rx': .1, 'upper.ry': .15, 'fx.glow': .8 }, 'o'],
        [B(7, 8), { 'rider.crouch': .6, 'torso.rx': .4, 'head.rx': .5, 'armL.rz': .9, 'armL.rx': -.2, 'armR.rz': -.8, 'armR.rx': .1, 'upper.ry': .15, 'fx.glow': .7 }, 's'],
        [B(7.6, 8), { 'rider.crouch': 0, 'head.rx': -.1, 'head.ry': .3, 'armL.rz': .6, 'armR.rz': -.5 }, 'o'], [1, {}, 's']]),
        { 'demo.ry': [[0, 0], [B(1, 8), 0], [B(3.5, 8), TAU * S.spin, 'x'], [1, TAU * S.spin]] }, exo(6, 1.3), spinX(B(1, 8), B(3.75, 8), 1)),
      ev: [[B(1, 8), 'victory'], [B(3.75, 8), 'land', 'light'], [B(4.25, 8), 'glyph']],
      note: 'A plie, then a grand jete off the card with her arms overhead and one full turn in the air; she lands light, touches the glowing hairpin as if to say it is still hers, and sinks into a deep curtsy with her head down before rising on her toes.' }),
    defeat: { name: 'Defeat: kneeling over the hairpin', len: 8, q: 'bar',
      tr: merge(poses([[0, {}], [.1, { 'upper.rx': -.3, 'head.rx': -.4, 'armL.rz': 1.5, 'armR.rz': -1.5, 'rider.py': 1, 'board.rx': .25, 'lift.px': -2, 'cape.rx': -.5, 'tail.rx': -.5, 'fx.dim': .3 }, 'o'],
        [.3, { 'rider.crouch': 1.15, 'upper.rx': .45, 'head.rx': .45, 'armL.rx': -.5, 'armL.rz': .3, 'armR.rx': -2.4, 'armR.rz': .15, 'armR.ry': -.2, 'board.rx': -.08, 'lift.py': -4, 'fx.dim': .55, 'fx.trail': -1, 'tail.rx': .2, 'cape.rx': -.15 }, 's'],
        [.55, { 'rider.crouch': 1.2, 'upper.rx': .55, 'head.rx': .55, 'head.rz': .12, 'armL.rx': -.5, 'armL.rz': .15, 'armR.rx': -2.4, 'armR.rz': .15, 'lift.py': -6, 'fx.dim': .7, 'fx.trail': -1 }, 's'],
        [.8, { 'rider.crouch': 1.2, 'upper.rx': .6, 'head.rx': .6, 'head.rz': .1, 'armL.rx': -.45, 'armL.rz': .12, 'armR.rx': -2.4, 'armR.rz': .15, 'lift.py': -7, 'lift.rz': -.08, 'fx.dim': .78, 'fx.trail': -1 }, 's'],
        [1, { 'rider.crouch': 1.2, 'upper.rx': .6, 'head.rx': .6, 'head.rz': .1, 'armL.rx': -.45, 'armL.rz': .12, 'armR.rx': -2.4, 'armR.rz': .15, 'lift.py': -7.5, 'fx.dim': .8, 'fx.trail': -1 }, 's']], { zero: false }),
        { 'tail.rz': [[0, 0], [.3, .15], [.8, .22], [1, .22]], 'bow.rz': [[0, 0], [.3, .2], [1, .3]], 'ringA.py': [[0, 0], [.4, -1], [1, -2]], 'orbA.py': [[0, 0], [.4, -1], [1, -2]], 'kite.py': [[0, 0], [.4, -2], [1, -4]], 'kite.rz': [[0, 0], [1, .5]],
          'halo.rz': [[0, 0], [1, .12]], 'rays.rz': [[0, 0], [1, .1]], 'scarf.rz': [[0, 0], [.3, .2], [1, .1]], 'held.rz': [[0, 0], [.4, .3], [1, .5]] }),
      ev: [[.05, 'ko'], [.1, 'defeat']], note: 'Struck down onto both knees on the sinking, dimmed card, her back hand cupped over the hairpin to keep its light from going out, her head bowed and the braids and bow hanging still. She stays on the card.' },
    meet_talk: { name: 'Talking at the ring', len: 4, loop: true, q: 'bar',
      tr: merge({ 'lift.py': osc(.7, 1, 0), 'rider.py': { k: [[0, .4]], o: [[.25, 4, 0, 1]] }, 'rider.crouch': { k: [[0, .1]], o: [[-.07, 4, 0, 2]] }, 'upper.ry': { k: [[0, .2]], o: [[.06, 1, .2]] },
        'armL.rz': { k: [[0, .45]], o: [[.14, 2, 0]] }, 'armL.rx': { k: [[0, -.9]], o: [[.22, 2, .15]] }, 'armL.ry': osc(.22, 2, .3),
        'armR.rx': { k: [[0, -2.4], [.5, -2.55], [1, -2.4]] }, 'armR.rz': .2, 'armR.ry': -.2,
        'head.rx': osc(.07, 4, .1), 'head.ry': { k: [[0, .3]], o: [[.14, 1, 0]] }, 'head.rz': osc(.06, 2, .5), 'fx.glow': { k: [[0, .4]], o: [[-.2, 4, 0, 2]] } }, ex(4, .9)),
      note: 'Speaks quickly and lightly: her front hand makes short precise gestures, the other rests near the hairpin so it glows a little on each stressed word, her head tilting and nodding on the beat.' },
    hit_heavy: { name: 'Hit, heavy (spun off her toes)', len: 1.5, q: 'now', add: true,
      tr: merge(poses([[0, {}], [.1, { 'upper.rx': -.45, 'upper.ry': .35, 'head.rx': -.45, 'head.ry': .3, 'rider.py': 1.5, 'rider.crouch': .35, 'armL.rz': 1.7, 'armR.rz': -1.9, 'armL.rx': -.3, 'board.rx': .4, 'board.ry': .35, 'lift.px': -3.5, 'lift.rx': .2, 'cape.rx': -.6, 'tail.rx': -.8, 'bow.rz': .5, 'scarf.rz': .6, 'fx.dim': .5 }, 'o'],
        [.35, { 'upper.rx': .2, 'upper.ry': -.2, 'rider.py': 0, 'rider.crouch': .85, 'torso.rx': .2, 'armL.rz': .5, 'armR.rz': -.6, 'board.rx': -.15, 'board.ry': -.1, 'fx.dim': .25, 'tail.rx': .3 }, 's'],
        [.65, { 'rider.py': .8, 'rider.crouch': .1, 'board.rx': .05, 'head.ry': -.2, 'armL.rz': .9, 'armR.rz': -.9 }, 'b'], [1, {}, 'e']]), exo(3, 1)),
      ev: [[.05, 'hit', 'heavy']], note: 'The blow knocks her off her toes and spins her half round, arms flung and braids whipping; she sinks into the card to ride it out and springs back up onto her toes with her arms already placed.' },
    // ---------- shared moves she does her own way
    cruise: S => ({ len: 2, loop: true, q: 'beat', mood: true, name: 'Cruise (on her toes, arms placed)',
      tr: merge({ 'lift.py': osc(.9, 1, 0), 'lift.rx': osc(.025, 1, .25), 'lift.rz': osc(.02, 1, .1), 'rider.py': { k: [[0, .5]], o: [[.3, 2, 0, 1]] }, 'rider.crouch': { k: [[0, .12]], o: [[-.08, 2, 0, 2]] },
        'torso.rx': { k: [[0, .06]], o: [[-.03, 2, .05, 2]] }, 'torso.rz': -.05, 'upper.ry': .1, 'head.ry': { k: [[0, .2]], o: [[.06, 1, 0]] }, 'head.rx': osc(-.05, 2, .12, 2),
        'armL.rz': { k: [[0, .5]], o: [[.06, 1, 0]] }, 'armL.rx': { k: [[0, -.4]], o: [[.08, 1, .2]] }, 'armR.rz': { k: [[0, -.5]], o: [[.06, 1, .5]] }, 'armR.rx': { k: [[0, -.3]], o: [[.08, 1, .7]] }, 'fx.trail': .6 }, ex(2, 1.1)),
      note: 'The everyday ride, light: up on her toes between beats and a small plie on each, arms rounded and a little forward, the braids and bow streaming.' }),
    ollie: (S, base) => Object.assign({}, base, { name: 'Ollie (releve pop)',
      tr: merge(base.tr, poses([[0, { 'rider.crouch': .8, 'torso.rx': .35, 'armL.rz': .3, 'armR.rz': -.3 }], [.12, { 'rider.crouch': -.25, 'rider.py': 2, 'board.rz': .5, 'armL.rz': 1.8, 'armR.rz': -1.8, 'torso.rx': .05, 'head.rx': -.2, 'demo.py': 5 }, 'o'],
        [.32, { 'rider.py': 4.5, 'rider.crouch': .35, 'board.rz': -.06, 'board.py': 2.6, 'armL.rz': 2.3, 'armR.rz': -2.3, 'head.rx': -.3, 'demo.py': 20, 'tail.rx': -.4, 'cape.rx': -.4 }, 'o'],
        [.6, { 'rider.py': 3.5, 'rider.crouch': .25, 'board.py': 1.8, 'armL.rz': 1.6, 'armR.rz': -1.6, 'demo.py': 21 }, 's'],
        [.88, { 'rider.crouch': .6, 'torso.rx': .22, 'armL.rz': .8, 'armR.rz': -.8, 'demo.py': 2 }, 'i'], [1, {}, 'b']]), exo(3, 1)),
      note: 'A pop that is all toes and arms: up through the toes into a relevé, arms lifting to fifth overhead, braids streaming, then down softly through the plie.' }),
    air: (S, base) => Object.assign({}, base, { name: 'In the air (arabesque)',
      tr: merge(base.tr, { 'rider.crouch': { k: [[0, .3]], o: [[.05, 1, 0]] }, 'armL.rz': { k: [[0, .5]], o: [[.08, 1, 0]] }, 'armL.rx': { k: [[0, -.9]], o: [[.06, 1, .2]] }, 'armR.rz': { k: [[0, -1.9]], o: [[.08, 1, .5]] }, 'armR.rx': -.15,
        'torso.rx': { k: [[0, -.1]] }, 'upper.rx': -.15, 'head.rx': -.25, 'head.ry': .2 }, ex(2, 1.2)),
      note: 'Held in the air like an arabesque: front arm reaching ahead, back arm lifted behind, chest open and chin up, the braids and bow trailing.' }),
    land: (S, base) => Object.assign({}, base, { name: 'Land (soft through the toes)',
      tr: merge(base.tr, { 'tail.rx': [[0, -.4], [.15, .3, 'o'], [.5, -.1], [1, 0]], 'bow.rz': [[0, .4], [.2, -.2, 'o'], [1, 0]], 'cape.rx': [[0, -.3], [.2, .2, 'o'], [1, 0]], 'scarf.rz': [[0, .3], [.3, -.1], [1, 0]] }),
      note: 'She touches down on her toes, the knees give silently, and she rises again with her braids, bow and cape settling a beat after her.' }),
    kickflip: (S, base) => Object.assign({}, base, { name: 'Kickflip (with a pirouette)',
      tr: merge(base.tr, { 'rider.ry': [[0, 0], [.14, 0], [.8, TAU * S.spin, 'x'], [1, TAU * S.spin]], 'armL.rz': [[0, 0], [.1, 1.6, 'o'], [.3, .4], [.72, .4], [.86, 1.2, 's'], [1, 0, 'b']], 'armR.rz': [[0, 0], [.1, -1.6, 'o'], [.3, -.4], [.72, -.4], [.86, -1.2, 's'], [1, 0, 'b']],
        'armL.rx': [[0, 0], [.3, -1.1], [.72, -1.1], [1, 0]], 'armR.rx': [[0, 0], [.3, -1.1], [.72, -1.1], [1, 0]], 'tail.ry': [[0, 0], [.3, .6], [.6, -.6], [1, 0]], 'bow.ry': [[0, 0], [.3, -.5], [.6, .5], [1, 0]] }, exo(3, 1), spinX(.14, .8, 1)),
      note: 'The card flips once under her while she pulls her arms in and spins a whole pirouette above it, braids and bow wrapping round her, then opens her arms to catch the landing.' }),
    spin_360: (S, base) => Object.assign({}, base, { name: '360 Spin (pirouette)',
      tr: merge(base.tr, { 'armL.rz': [[0, .4], [.12, 1.3, 'o'], [.35, .45], [.8, .45], [.86, 1.2, 's'], [1, 0, 'b']], 'armR.rz': [[0, -.4], [.12, -1.3, 'o'], [.35, -.45], [.8, -.45], [.86, -1.2, 's'], [1, 0, 'b']],
        'armL.rx': [[0, 0], [.35, -1.1], [.8, -1.1], [1, 0]], 'armR.rx': [[0, 0], [.35, -1.1], [.8, -1.1], [1, 0]], 'rider.py': [[0, 0], [.12, 2.4, 'o'], [.5, 4.6, 'o'], [.86, 0, 'i'], [1, 0]] }, exo(3, 1)),
      note: 'A pirouette: her arms are drawn in round her chest to spin fast, braids and bow wrapping, and opened only at the end to spot the landing.' }),
    method: (S, base) => Object.assign({}, base, { name: 'Method (attitude)',
      tr: merge(base.tr, { 'armR.rz': [[0, 0], [.12, -1.6, 'o'], [.28, -2.9, 'o'], [.72, -2.9], [.88, -1.2, 'i'], [1, 0, 'b']], 'armR.rx': [[0, 0], [.28, -.25], [.72, -.25], [1, 0]], 'head.rx': [[0, 0], [.28, -.35], [.72, -.35], [1, 0]], 'head.ry': [[0, 0], [.28, .4], [.72, .4], [1, 0]],
        'torso.rx': [[0, 0], [.28, -.2], [.72, -.2], [1, 0]], 'upper.rx': [[0, 0], [.28, -.5], [.72, -.5], [1, 0]] }, exo(2, 1.1)),
      note: 'The front hand takes the heel edge while her back arm sweeps up overhead like a dancer holding attitude, her chest arched open and her chin lifted to the sky.' }),
    boardslide: (S, base) => Object.assign({}, base, { name: 'Boardslide (held en pointe)',
      tr: merge(base.tr, { 'armL.rz': { k: [[0, .9]], o: [[.07, 2, 0]] }, 'armR.rz': { k: [[0, -2.5]], o: [[.07, 2, .5]] }, 'rider.py': { k: [[0, .5]], o: [[.15, 2, 0]] }, 'head.ry': -.5 }, ex(2, 1.1)),
      note: 'Across the rail up on her toes, front arm out to balance and the back arm lifted overhead, the braids and bow whipping along behind.' }),
    stun: (S, base) => Object.assign({}, base, { name: 'Stunned (wobbling en pointe)',
      tr: merge(base.tr, { 'armL.rz': { k: [[0, 1.3]], o: [[.55, 4, 0]] }, 'armR.rz': { k: [[0, -1.5]], o: [[.55, 4, .3]] }, 'rider.py': { k: [[0, .6]], o: [[.3, 4, 0, 1]] }, 'rider.ry': osc(.35, 2, 0), 'tail.rz': osc(.4, 4, 0), 'bow.rz': osc(.3, 4, .2), 'scarf.rz': osc(.3, 4, 0), 'ringA.rx': osc(.2, 2, 0), 'orbA.rx': osc(.2, 2, .3), 'kite.rz': osc(.5, 2, 0), 'held.rz': osc(.3, 4, 0) }),
      note: 'The card wobbles under her and she teeters on her toes, arms circling to find the balance, her braids and bow swinging wildly. She never falls.' }),
    hit_light: (S, base) => Object.assign({}, base, { name: 'Hit, light (a flutter)',
      tr: merge(base.tr, { 'tail.rx': [[0, 0], [.15, -.5, 'o'], [.5, .15], [1, 0]], 'bow.rz': [[0, 0], [.15, .35, 'o'], [1, 0]], 'cape.rx': [[0, 0], [.15, -.3, 'o'], [1, 0]], 'rider.py': [[0, 0], [.15, 1, 'o'], [.5, 0], [1, 0]] }),
      note: 'A quick flutter off her toes away from the blow, her braids and cape flicking, and straight back onto her toes.' }),
    mouth_exit: (S, base) => Object.assign({}, base, { name: 'Ride out of the mouth (springs out)',
      tr: merge(poses([[0, { 'rider.crouch': 1, 'upper.rx': .45, 'head.rx': .45, 'armL.rx': -.5, 'armR.rx': -.7, 'fx.glow': 1.5, 'lift.py': -1 }], [.3, { 'rider.crouch': 1, 'upper.rx': .45, 'head.rx': .4, 'armL.rx': -.5, 'armR.rx': -.7, 'fx.glow': 1.5 }],
        [.45, { 'rider.crouch': .7, 'upper.rx': .2, 'head.rx': 0, ...PIN, 'fx.glow': 1.3 }, 'o'], [.62, { 'rider.py': 1.8, 'rider.crouch': -.1, 'upper.rx': -.15, 'head.rx': -.3, 'armL.rz': 1.3, 'armR.rz': -1.3, 'fx.trail': 2, 'fx.glow': 1.2 }, 'o'],
        [.8, { 'rider.crouch': .3, ...ROUND, 'armL.rz': .6, 'armR.rz': -.6, 'fx.trail': 1 }, 's'], [1, {}, 's']]), exo(4, 1)),
      note: 'Crouched in the vortex with her hand at the hairpin, she springs up as the card leaves the lips, arms lifting, and settles onto her toes in the light.' })
  }
});
})(typeof window !== 'undefined' ? window : globalThis);
// ---------- Motion cast: Brann, Golem Smith (Open Desert, Earth). DESIGN ONLY. Parts: card trail legs torso armL armR head pet.
// The rune hammer is built into armR (the back arm) and rests over his shoulder: armR.rx > 0 swings the head up over and down in front.
// How he moves: an anvil on legs. Low, square, slow to start and impossible to stop. Every move is a forge stroke: a lift, a hang, a hit on
// the beat. He lands deep and late and comes up grumbling. The doorstep golem behind him copies him a beat late and he pretends not to notice.
(function (G) {
'use strict';
const M = G.DSMotion, { poses, merge, osc, TAU, PI } = M;
// poses that hold each channel until it is named again; the last pose sends every channel it does not name back to rest
const seq = list => { const tr = poses(list, { keep: true }), last = list[list.length - 1][1]; for (const c in tr) if (!(c in last)) tr[c][tr[c].length - 1][1] = 0; return tr; };
// a track drawn from a function of t (sampled finely, so swings and shakes stay smooth)
const fnk = (f, n) => { n = n || 96; const k = []; for (let i = 0; i <= n; i++) k.push([i / n, f(i / n), 'l']); return k; };
const bump = (t, a, b) => t <= a || t >= b ? 0 : Math.sin(PI * (t - a) / (b - a));
// the forge stroke: turn the shoulders to the nose, cock the hammer high behind, bring it over and down onto the card
const COCK = { 'upper.ry': .75, 'armR.rx': -.45, 'armR.rz': -.25, 'rider.crouch': .15, 'head.ry': .45, 'head.rx': .1, 'armL.rz': .45 };
const HIT = { 'upper.ry': .85, 'upper.rx': .26, 'armR.rx': 2.15, 'armR.rz': -.05, 'rider.crouch': .62, 'head.ry': .4, 'head.rx': .3, 'armL.rz': .25, 'lift.py': -.7, 'board.rz': -.05 };
const UP = { 'upper.ry': .8, 'upper.rx': .1, 'armR.rx': .7, 'armR.rz': -.15, 'rider.crouch': .35, 'head.rx': .15, 'lift.py': 0, 'board.rz': 0 };

M.cast('brann', {
  name: 'Brann', about: 'An anvil on legs: low, square, slow to start and impossible to stop. Every move is a forge stroke on the beat; he lands deep and late, and the golem copies him a beat behind.',
  style: { w: .9, snap: .4, float: .2, flair: .35, bounce: .65, lean: .45, tuck: .7, arms: 'prop', spin: 1, el: 'Earth' },
  clips: {
    idle: S => ({ len: 4, loop: true, q: 'bar', mood: true, name: 'Idle on the card',
      tr: { 'lift.py': osc(.45, 1, 0), 'lift.rx': osc(.02, 1, .25), 'rider.crouch': { k: [[0, .24]], o: [[-.1, 4, 0, 2]] },
        'torso.rx': { k: [[0, .08]], o: [[-.03, 4, .06, 2]] }, 'upper.ry': osc(.06, 1, .2), 'upper.rz': osc(.025, 2, .1),
        'head.ry': { k: [[0, .08]], o: [[.2, 1, .3]] }, 'head.rx': osc(-.07, 2, .1, 2),
        'armR.rx': { k: [[0, .06]], o: [[.08, 2, .12, 2]] }, 'armL.rz': { k: [[0, .14]], o: [[.03, 2, 0]] }, 'armL.rx': { k: [[0, -.12]], o: [[.04, 2, .3]] },
        'pet.py': { k: [[0, .55]], o: [[.55, 4, 0, 1]] }, 'pet.rz': osc(.07, 2, .25), 'pet.ry': osc(.12, 1, .6) },
      note: 'Square on the card, the hammer weighed on his shoulder on beats one and three, the beard nodding. Behind him the doorstep golem bobs on every beat, a hair late.' }),
    fidget_a: S => { const L = 8, b = n => n / L, strikes = [2, 3, 4, 5], list = [[0, {}], [b(1), COCK, 's']];
      for (const s of strikes) { list.push([b(s - .5), Object.assign({}, COCK, { 'armR.rx': -.6, 'rider.crouch': .1 }), 'q']); list.push([b(s), HIT, 'i']); list.push([b(s + .25), UP, 'o']); }
      list.push([b(6), { 'upper.ry': .15, 'armR.rx': 0, 'head.ry': -.7, 'head.rx': .15, 'rider.crouch': .25, 'armL.rz': .3 }, 's']);
      list.push([b(7), { 'upper.ry': .05, 'head.ry': -.35, 'head.rx': .25, 'rider.crouch': .2 }, 's']); list.push([1, {}, 's']);
      return { name: 'Strikes the nose in time', len: L, q: 'bar',
        tr: merge(seq(list), { 'pet.rz': fnk(t => .28 * Math.sin(t * TAU * 12) * bump(t, b(5.6), b(7.6))), 'pet.ry': fnk(t => .35 * Math.sin(t * TAU * 2) * bump(t, b(5.5), b(8))),
          'pet.py': fnk(t => 1.4 * Math.max(0, Math.sin(t * TAU * 4)) * bump(t, b(1.5), b(5.5))) }),
        ev: [[b(2), 'element'], [b(3), 'element'], [b(4), 'element'], [b(5), 'element']],
        note: 'He turns to the nose and strikes it four times on the beat, sparks off every hit. Then he glances back: the golem is shaking the dust off itself, and he looks away before it sees him look.' }; },
    fidget_b: S => { const L = 8, b = n => n / L;
      return { name: 'Pretends not to notice the golem', len: L, q: 'bar',
        tr: seq([[0, {}], [b(1), { 'pet.px': 2.2, 'pet.py': 1.8, 'pet.rz': .15 }, 'q'], [b(1.5), { 'pet.px': 2.8, 'pet.py': 0, 'pet.rz': -.1 }, 'i'],
          [b(2), { 'head.ry': -.55, 'head.rx': .35, 'upper.ry': -.12, 'rider.crouch': .2, 'pet.rz': .2, 'pet.rx': .15 }, 's'],
          [b(2.75), { 'head.ry': .7, 'head.rx': -.22, 'upper.ry': .18, 'armL.rx': -.55, 'armL.rz': -.25, 'torso.rx': -.06, 'pet.rz': -.12, 'pet.rx': 0 }, 'b'],
          [b(4), { 'head.ry': .65, 'head.rx': -.25, 'pet.py': 0, 'pet.rz': -.2, 'pet.ry': -.4 }, 's'],
          [b(5), { 'head.ry': -.35, 'head.rx': .2, 'upper.ry': .05 }, 'q'], [b(5.25), { 'head.ry': -.4 }, 's'],
          [b(5.75), { 'pet.py': 2.6, 'pet.ry': .2, 'pet.rz': .2 }, 'o'], [b(6), { 'head.ry': .6, 'head.rx': -.2, 'upper.ry': .15, 'pet.py': 0 }, 'b'],
          [b(7), { 'head.ry': .1, 'head.rx': .3, 'armL.rx': -.2, 'armL.rz': .1, 'pet.rz': 0, 'pet.ry': 0 }, 's'], [b(7.4), { 'head.rx': .05 }, 's'], [1, {}, 's']]),
        note: 'The golem shuffles up and bumps his boot. He looks down, then sharply away, chin up. A sneaked glance back, caught; away again. Then the smallest gruff nod, to nobody.' }; },
    taunt: { name: 'Thumps his chest', len: 2, q: 'beat',
      tr: seq([[0, {}], [.18, { 'armL.rx': -1.25, 'armL.rz': -.45, 'upper.rx': -.08, 'rider.crouch': .35, 'head.rx': -.1, 'pet.py': .5 }, 'o'], [.3, { 'armL.rx': -.7, 'armL.rz': -.1, 'rider.crouch': .15 }, 's'],
        [.43, { 'armL.rx': -1.3, 'armL.rz': -.5, 'rider.crouch': .4, 'lift.py': -.5, 'pet.py': 2 }, 'o'], [.62, { 'armL.rx': -.4, 'armL.rz': .15, 'head.rx': -.3, 'upper.rx': -.12, 'torso.rx': -.08, 'rider.crouch': .1, 'lift.py': .4, 'pet.py': 0 }, 'b'],
        [.85, { 'head.rx': -.25 }, 's'], [1, {}, 's']]),
      ev: [[.18, 'taunt'], [.43, 'element']], note: 'Two thumps of the fist on the chest, on the beat, then the chin goes up: try me. The golem hops on the second thump.' },
    signature: S => ({ name: 'The Fourth Stone (signature)', len: 3, unit: 'sim', q: 'now', grp: 'Specials', wrap: true,
      tr: merge(seq([[0, { 'rider.crouch': 1, 'torso.rx': .4, 'armR.rx': -.35, 'armL.rz': .3, 'pet.py': 0 }],
        [.1, { 'rider.crouch': -.1, 'rider.py': 2.5, 'torso.rx': .1, 'board.rz': .4, 'armR.rx': -.7, 'armL.rz': 1.1, 'demo.py': 6, 'fx.trail': 1.2, 'pet.py': 2 }, 'o'],
        [.3, { 'rider.crouch': .75, 'rider.py': 5, 'board.py': 2.5, 'board.rz': 0, 'torso.rx': .3, 'armR.rx': -.85, 'armR.rz': -.4, 'armL.rz': 1.5, 'demo.py': 18, 'pet.py': 0 }, 'o'],
        [.5, { 'rider.crouch': .35, 'rider.py': 6, 'board.py': 2.2, 'torso.rx': 0, 'upper.rx': -.18, 'upper.ry': .5, 'armR.rx': -2.5, 'armR.rz': -.3, 'armL.rz': 1.9, 'head.rx': -.35, 'demo.py': 22, 'fx.glow': 1.5, 'fx.trail': 2 }, 's'],
        [.62, { 'rider.crouch': .55, 'rider.py': 4.5, 'board.py': 1.4, 'upper.ry': .7, 'upper.rx': -.1, 'armR.rx': -2.3, 'armR.rz': -.3, 'head.rx': -.1, 'demo.py': 18 }, 's'],
        [.78, Object.assign({}, HIT, { 'upper.rx': .38, 'armR.rx': 2.3, 'rider.crouch': 1.05, 'rider.py': 0, 'board.py': 0, 'armL.rz': .3, 'head.rx': .35, 'demo.py': 0, 'lift.py': -2.8, 'fx.glow': 2, 'fx.trail': .5 }), 'i'],
        [.88, Object.assign({}, UP, { 'armR.rx': 1.4, 'rider.crouch': .5, 'lift.py': .5, 'fx.glow': 1, 'pet.py': 3 }), 'o'], [1, {}, 'e']]),
        { 'board.rx': [[0, 0], [.12, 0], [.62, -TAU, 's'], [1, -TAU]] }),
      ev: [[.1, 'pop'], [.12, 'trick', 'The Fourth Stone'], [.5, 'glyph'], [.78, 'land', 'slam'], [.79, 'element']],
      note: 'He hauls the anvil slab up off the sand in one slow kickflip, cocks the hammer overhead at the top, then drives the card back down hammer first like a headstone set in the road. The ground rings and the golem is bounced into the air.' }),
    story_entrance: S => { const L = 20, b = n => n / L, cock = n => [b(n - .5), Object.assign({}, COCK, { 'armR.rx': -.6 }), 'q'], hit = n => [b(n), HIT, 'i'], up = n => [b(n + .25), UP, 'o'];
      return { name: 'Out of the Anvil Beard', len: L, q: 'bar', mouthOpen: 4,
        tr: merge(seq([[0, { 'rider.crouch': 1, 'upper.rx': .4, 'head.rx': .4, 'armR.rx': -.3, 'armL.rx': -.6, 'fx.glow': 1 }], [b(4), { 'rider.crouch': 1, 'upper.rx': .4, 'head.rx': .35 }, 's'],
          [b(5), { 'rider.crouch': .55, 'upper.rx': .1, 'head.rx': -.1, 'armL.rx': -.2, 'fx.glow': .5 }, 'q'], [b(6), { 'rider.crouch': .7, 'upper.rx': .05, 'head.rx': .1, 'lift.py': -1.2, 'armR.rx': -.4, 'fx.glow': 0 }, 'i'],
          [b(6.5), { 'rider.crouch': .25, 'lift.py': 0, 'head.rx': -.15, 'armR.rx': 0, 'armL.rx': 0 }, 'o'],
          [b(7), { 'head.ry': -.6, 'upper.ry': -.15, 'head.rx': .15 }, 's'], [b(8), { 'head.ry': .1, 'upper.ry': 0, 'head.rx': -.05, 'rider.crouch': .35, 'torso.rx': .1 }, 's'],
          [b(9), { 'head.ry': .25, 'rider.crouch': .45, 'torso.rx': -.05, 'lift.rx': -.15 }, 'o'], [b(9.5), { 'lift.rx': 0, 'rider.crouch': .2 }, 's'],
          cock(10), hit(10), up(10), cock(11), hit(11), up(11), cock(12), hit(12), up(12), cock(13), hit(13), up(13),
          [b(14), Object.assign({}, COCK, { 'armR.rx': -.9, 'armR.rz': -.45, 'head.rx': -.25, 'rider.crouch': .05, 'upper.rx': -.1 }), 's'],
          [b(15), Object.assign({}, COCK, { 'armR.rx': -.95, 'armR.rz': -.45, 'head.rx': -.3, 'rider.crouch': .05, 'upper.rx': -.12 }), 's'],
          [b(16), { 'upper.ry': .1, 'upper.rx': 0, 'armR.rx': 0, 'armR.rz': 0, 'head.ry': 0, 'head.rx': .3, 'rider.crouch': .3, 'armL.rz': .1 }, 'x'],
          [b(16.5), { 'armL.rx': .45, 'armL.rz': .05, 'head.rx': .2, 'head.ry': .2 }, 's'],
          [b(17), { 'armL.rx': -1.45, 'armL.rz': .5, 'upper.ry': -.1, 'head.rx': -.05, 'head.ry': .35, 'rider.crouch': .3, 'fx.glow': 1.6 }, 'b'],
          [b(18), { 'armL.rx': -1.2, 'armL.rz': .4, 'fx.glow': .6 }, 's'], [b(19), { 'armL.rx': -.2, 'armL.rz': .1, 'head.rx': .15, 'head.ry': .1, 'rider.crouch': .2, 'fx.glow': 0 }, 's'], [1, {}, 's']]),
          { 'head.rz': fnk(t => .22 * Math.sin((t - b(16)) * L * PI * 2) * bump(t, b(16), b(17))), 'demo.px': [[0, 0], [b(7), 0], [b(9), 4, 's'], [b(18), 4], [1, 0, 's']],
            'pet.py': [[0, 0], [b(6.5), 0], [b(7.25), 5, 'o'], [b(7.75), 0, 'i'], [b(17), 0], [b(17.4), 2.5, 'o'], [b(17.8), 0, 'i'], [1, 0]],
            'pet.rz': fnk(t => .3 * Math.sin(t * L * PI * 4) * bump(t, b(7.75), b(9.25)) + .2 * Math.sin(t * L * PI) * bump(t, b(10), b(14))) }),
        ev: [[0, 'mouth_rise'], [b(3), 'mouth_part'], [b(4), 'mouth_open'], [b(5), 'mouth_out'], [b(6), 'land', 'heavy'], [b(7.75), 'land', 'light'], [b(8), 'mouth_close'],
          [b(10), 'element'], [b(11), 'element'], [b(12), 'element'], [b(13), 'element'], [b(14), 'glyph'], [b(17), 'summon', 'Pebble Golemling']],
        line: 'Four stones. I cut four. Don\'t ask me about the fifth.',
        note: 'The Anvil Beard opens and he stumps out crouched, stands, and stamps the card down; the doorstep golem tumbles out after him and shakes off the dust. He rides up, faces you, and strikes the nose four times: one for each headstone he cut. He cocks the hammer for a fifth, holds it, and lowers it with a shake of the head. Then he flicks a card out and the Pebble Golemling drops in on the beat.' }; },
    select_pose: { name: 'Picked', len: 8, loop: true, q: 'bar',
      tr: { 'lift.py': osc(.6, 2, 0), 'rider.crouch': { k: [[0, .22]], o: [[-.07, 8, 0, 2]] }, 'upper.ry': { k: [[0, .32]], o: [[.05, 1, 0]] }, 'upper.rx': -.05,
        'head.ry': { k: [[0, .4]], o: [[.1, 1, .2]] }, 'head.rx': { k: [[0, -.14]], o: [[.04, 2, .1]] }, 'head.rz': osc(.03, 1, .4),
        'armR.rx': { k: [[0, .18]], o: [[.05, 2, .2, 2]] }, 'armL.rz': { k: [[0, .42]], o: [[.03, 2, 0]] }, 'armL.rx': .25, 'torso.rx': -.06,
        'pet.py': { k: [[0, .5]], o: [[.5, 2, 0, 1]] }, 'pet.ry': { k: [[0, .45]], o: [[.15, 1, 0]] }, 'pet.rz': osc(.06, 4, .2) },
      note: 'Three-quarter to you, chest out, the hammer cocked a little proud on his shoulder and the free fist on his hip. The golem peeks round his boots and hops twice a bar.' },
    summon_in: { name: 'Slaps a card on the nose', len: 2, q: 'beat',
      tr: seq([[0, {}], [.2, { 'armL.rx': .45, 'armL.rz': .05, 'upper.ry': .3, 'head.ry': .35, 'head.rx': .2, 'rider.crouch': .3, 'armR.rx': -.4 }, 'o'],
        [.45, { 'armL.rx': -1.35, 'armL.rz': .35, 'upper.ry': .7, 'upper.rx': .22, 'armR.rx': 1.7, 'head.rx': .3, 'rider.crouch': .6, 'lift.py': -.6, 'fx.glow': 1.6 }, 'i'],
        [.6, { 'armL.rx': -1.2, 'armL.rz': .3, 'upper.ry': .55, 'upper.rx': .08, 'armR.rx': .6, 'rider.crouch': .35, 'lift.py': 0, 'fx.glow': .8 }, 'o'], [1, {}, 's']]),
      ev: [[.45, 'summon'], [.46, 'element']], note: 'A card pulled from the apron and slapped down on the nose with the hammer coming down behind it: the summon is struck out on the beat.' },
    victory: S => ({ name: 'Hammer to the sky, then leans on it', len: 8, q: 'bar',
      tr: merge(seq([[0, {}], [.1, { 'rider.crouch': .8, 'torso.rx': .3, 'armR.rx': -.3 }, 'i'],
        [.2, { 'rider.crouch': -.15, 'rider.py': 3, 'lift.py': 2, 'armR.rx': -1.0, 'armR.rz': -1.25, 'armL.rz': 2.4, 'head.rx': -.45, 'torso.rx': -.05, 'fx.glow': 2 }, 'o'],
        [.32, { 'rider.crouch': .9, 'rider.py': 0, 'lift.py': -1.3, 'armR.rx': -.9, 'armR.rz': -1.1, 'armL.rz': 2, 'head.rx': -.2, 'torso.rx': .25, 'fx.glow': 1.2 }, 'i'],
        [.45, Object.assign({}, HIT, { 'lift.py': 0, 'rider.crouch': .45, 'armL.rz': .5, 'armL.rx': .2, 'head.rx': -.15, 'head.ry': .2, 'fx.glow': .8 }), 'i'],
        [.75, Object.assign({}, HIT, { 'lift.py': 0, 'rider.crouch': .4, 'upper.rx': .2, 'armL.rz': .5, 'armL.rx': .2, 'head.rx': -.2, 'head.ry': .1, 'fx.glow': .4 }), 's'],
        [.88, { 'armR.rx': .1, 'upper.ry': .1, 'head.rx': .2, 'rider.crouch': .2 }, 's'], [1, {}, 's']]),
        { 'pet.py': fnk(t => 2.2 * Math.max(0, Math.sin(t * 8 * PI)) * bump(t, .4, .85)), 'pet.rz': fnk(t => .15 * Math.sin(t * 8 * PI) * bump(t, .4, .85)) }),
      ev: [[.2, 'victory'], [.32, 'land', 'heavy'], [.45, 'element']], note: 'A short heavy hop with the hammer thrown up to the sky, a landing that shakes the card, then the hammer head planted on the nose and both weight and grin leaned on it. The golem bounces beside him.' }),
    defeat: { name: 'Down on one knee', len: 8, q: 'bar',
      tr: seq([[0, {}], [.1, { 'upper.rx': -.3, 'head.rx': -.4, 'board.rx': .25, 'lift.px': -2, 'armR.rx': -.4, 'fx.dim': .3 }, 'o'],
        [.32, { 'rider.crouch': 1.15, 'upper.rx': .5, 'head.rx': .6, 'armR.rx': 1.9, 'upper.ry': .3, 'armL.rx': -.5, 'armL.rz': .05, 'board.rx': -.08, 'lift.px': 0, 'lift.py': -4, 'fx.dim': .6, 'fx.trail': -1 }, 's'],
        [.6, { 'pet.px': 2.4, 'pet.rz': .15, 'armL.rx': -.75 }, 's'],
        [.8, { 'rider.crouch': 1.2, 'upper.rx': .55, 'head.rx': .7, 'armR.rx': 1.95, 'upper.ry': .3, 'armL.rx': -.8, 'armL.rz': .05, 'board.rx': 0, 'lift.py': -7, 'lift.rz': -.06, 'pet.px': 2.4, 'pet.rz': .1, 'fx.dim': .75, 'fx.trail': -1 }, 's'],
        [1, { 'rider.crouch': 1.2, 'upper.rx': .55, 'head.rx': .7, 'armR.rx': 1.95, 'upper.ry': .3, 'armL.rx': -.8, 'armL.rz': .05, 'lift.py': -7.5, 'lift.rz': -.06, 'pet.px': 2.4, 'pet.rz': .1, 'fx.dim': .8, 'fx.trail': -1 }, 's']]),
      ev: [[.05, 'ko'], [.1, 'defeat']], note: 'Knocked back, he drops to one knee on the sinking card, the hammer head slumped onto the nose. The golem shuffles up against him and he lets it. Dim, but still on the card.' },
    meet_talk: { name: 'Gruff at the ring', len: 4, loop: true, q: 'bar',
      tr: { 'lift.py': osc(.4, 1, 0), 'rider.crouch': { k: [[0, .22]], o: [[-.08, 4, 0, 2]] }, 'armL.rx': { k: [[0, -.75]], o: [[-.22, 4, .1, 2]] }, 'armL.rz': { k: [[0, .2]], o: [[.06, 2, 0]] },
        'head.rx': osc(-.09, 4, .1, 2), 'head.ry': osc(.15, 1, 0), 'armR.rx': { k: [[0, .08]], o: [[.08, 2, .15, 2]] }, 'upper.ry': osc(.06, 1, .25),
        'pet.py': { k: [[0, .4]], o: [[.4, 2, .25, 1]] }, 'pet.rz': osc(.05, 2, 0) },
      note: 'He talks like he forges: the front fist chops down on every beat, the beard nods with it, the hammer weighed on the shoulder each half bar.' },
    hit_heavy: { name: 'Takes it like a rock', len: 1.5, q: 'now', add: true,
      tr: seq([[0, {}], [.12, { 'upper.rx': -.25, 'head.rx': -.32, 'head.ry': .2, 'rider.crouch': .55, 'armR.rx': -.35, 'armL.rz': .6, 'board.rx': .32, 'board.ry': .2, 'lift.px': -1.2, 'lift.py': -1.2, 'pet.py': 2.6, 'pet.rz': .35, 'fx.dim': .45 }, 'o'],
        [.4, { 'upper.rx': .18, 'head.rx': .1, 'head.ry': 0, 'rider.crouch': .5, 'armR.rx': .2, 'armL.rz': .2, 'board.rx': -.12, 'board.ry': -.05, 'lift.px': -.4, 'lift.py': 0, 'pet.py': 0, 'pet.rz': -.2, 'fx.dim': .2 }, 'i'],
        [.7, { 'rider.crouch': .2, 'upper.rx': .05, 'board.rx': .04, 'pet.rz': .08 }, 's'], [1, {}, 'e']]),
      ev: [[.05, 'hit', 'heavy']], note: 'The card skids, but he barely moves: he sinks into his knees, the hammer jolts on his shoulder, and he leans back into the blow. The golem is knocked into the air.' },
    land_heavy: { name: 'Land, heavy (anvil drop)', len: 1.5, unit: 'beat', q: 'now',
      tr: seq([[0, { 'demo.py': 9 }], [.1, { 'rider.crouch': 1.15, 'torso.rx': .55, 'head.rx': .25, 'armR.rx': .6, 'armL.rz': .2, 'armL.rx': -.3, 'board.rz': -.08, 'board.rx': .06, 'lift.py': -3, 'pet.py': 3, 'demo.py': 0, 'fx.glow': 1.2 }, 'i'],
        [.35, { 'rider.crouch': 1.05, 'torso.rx': .45, 'armR.rx': .35, 'lift.py': -2.4, 'board.rz': 0, 'board.rx': 0, 'pet.py': 0, 'fx.glow': .4 }, 's'],
        [.7, { 'rider.crouch': .3, 'torso.rx': .12, 'armR.rx': 0, 'head.rx': -.05, 'lift.py': .3, 'armL.rz': .3, 'armL.rx': 0 }, 'q'], [1, {}, 'e']]),
      ev: [[.1, 'land', 'heavy'], [.11, 'element']], note: 'He lands like a dropped anvil: knees all the way down, the hammer swinging forward with the weight, a long hold at the bottom, then up slow. The golem is bounced off the card.' },
    slam_drop: { name: 'Slam Drop (hammer first)', len: 1.5, unit: 'beat', q: 'now',
      tr: seq([[0, { 'demo.py': 20 }], [.25, Object.assign({}, COCK, { 'armR.rx': -1.05, 'armR.rz': -.55, 'armL.rz': 1.9, 'rider.py': 3, 'rider.crouch': -.1, 'head.rx': -.35, 'board.rz': .3, 'demo.py': 22 }), 'o'],
        [.62, Object.assign({}, HIT, { 'armR.rx': 2.3, 'rider.crouch': 1.05, 'upper.rx': .4, 'demo.py': 1, 'rider.py': 0, 'board.rz': -.15 }), 'i'],
        [.7, Object.assign({}, HIT, { 'armR.rx': 2.25, 'rider.crouch': 1.1, 'upper.rx': .42, 'lift.py': -2.8, 'demo.py': 0, 'fx.glow': 2, 'pet.py': 3 }), 'i'], [1, {}, 'e']]),
      ev: [[.68, 'land', 'slam'], [.7, 'element']], note: 'The hammer goes up overhead and he rides it down: hammer head and card hit the ground together and the ring goes out round him.' },
    ollie: S => ({ name: 'Ollie (heavy)', len: 1.5, unit: 'sim', q: 'now',
      tr: seq([[0, { 'rider.crouch': .95, 'torso.rx': .4, 'armR.rx': -.2 }], [.15, { 'rider.crouch': -.1, 'rider.py': 1.4, 'board.rz': .45, 'torso.rx': .1, 'armL.rz': .9, 'armR.rx': -.5, 'demo.py': 4 }, 'o'],
        [.38, { 'rider.py': 2.6, 'rider.crouch': .7, 'board.py': 1.6, 'board.rz': -.04, 'armL.rz': .7, 'armR.rx': -.3, 'demo.py': 11 }, 'o'], [.6, { 'rider.py': 2, 'rider.crouch': .6, 'board.py': 1.2, 'demo.py': 11 }, 's'],
        [.84, { 'rider.crouch': 1.05, 'torso.rx': .4, 'armL.rz': .3, 'armR.rx': .4, 'lift.py': -1.2, 'demo.py': 0 }, 'i'], [1, {}, 's']]),
      ev: [[.15, 'pop'], [.84, 'land', 'heavy']], note: 'A low, stubborn pop: the knees come up tight, the card barely clears the sand, and the landing goes all the way down.' }),
    stun: { name: 'Stunned (plants the hammer)', len: 4, loop: true, q: 'now',
      tr: { 'board.rx': osc(.3, 4, 0), 'board.rz': osc(.16, 3, .2), 'board.ry': osc(.14, 2, .5), 'lift.py': { k: [[0, -1.2]], o: [[.7, 4, 0, 1]] }, 'rider.crouch': { k: [[0, .8]], o: [[.08, 4, 0]] },
        'upper.ry': .7, 'upper.rx': { k: [[0, .2]], o: [[-.12, 4, .1]] }, 'upper.rz': osc(.1, 3, .3), 'armR.rx': { k: [[0, 2.05]], o: [[.08, 4, .2]] }, 'armL.rz': { k: [[0, 1.3]], o: [[.5, 4, 0]] },
        'head.ry': osc(.3, 2, 0), 'head.rx': .2, 'pet.rz': osc(.3, 4, .5), 'pet.py': { k: [[0, .6]], o: [[.6, 4, .25, 1]] }, 'fx.dim': .3, 'fx.trail': -.4 },
      note: 'The card bucks under him, so he jams the hammer head down on the nose and holds on to it, the free arm flailing. The golem rattles about behind him. He never falls.' },
    cruise: S => ({ name: 'Cruise (stumping)', len: 2, loop: true, q: 'beat', mood: true,
      tr: { 'lift.py': osc(.5, 1, 0), 'lift.rz': osc(.02, 1, .1), 'rider.crouch': { k: [[0, .35]], o: [[-.12, 2, 0, 2]] }, 'torso.rx': { k: [[0, .2]], o: [[-.04, 2, .05, 2]] },
        'armR.rx': { k: [[0, .05]], o: [[.07, 2, .1, 2]] }, 'armL.rz': { k: [[0, .3]], o: [[.05, 1, 0]] }, 'armL.rx': osc(-.18, 1, 0), 'head.rx': osc(-.06, 2, .12, 2), 'head.ry': .1,
        'pet.py': { k: [[0, .5]], o: [[.5, 2, 0, 1]] }, 'pet.rz': osc(.06, 1, .3), 'fx.trail': .5 },
      note: 'Leaning into it like he is walking uphill into the wind: knees pump hard on each beat, the free fist swinging, the hammer bouncing on the shoulder.' })
  }
});
})(typeof window !== 'undefined' ? window : globalThis);
// ---------- Motion cast: Pell, the Pallid Mask (the King in Yellow's herald) (Open Desert, Earth). DESIGN ONLY. Parts: card trail legs torso scarf head halo armL armR.
// The robe is her torso and hides her legs (a crouch barely shows, so she bows with upper and torso instead). armL (front) holds the fan of
// five cards before her; armR (back) hangs with the Fifth Seal coin on its chain. scarf is the three yellow streamers off her back; halo the eclipse.
// How she moves: a held breath. She glides, never pumps; between moves she is almost too still, then a card-sharp snap. The pale masked head
// tilts as if she already knows the next card. She is most at ease when losing.
(function (G) {
'use strict';
const M = G.DSMotion, { poses, merge, osc, TAU, PI } = M;
const seq = list => { const tr = poses(list, { keep: true }), last = list[list.length - 1][1]; for (const c in tr) if (!(c in last)) tr[c][tr[c].length - 1][1] = 0; return tr; };
const fnk = (f, n) => { n = n || 96; const k = []; for (let i = 0; i <= n; i++) k.push([i / n, f(i / n), 'l']); return k; };
const bump = (t, a, b) => t <= a || t >= b ? 0 : Math.sin(PI * (t - a) / (b - a));
const ramp = (t, a, b) => t <= a ? 0 : t >= b ? 1 : (t - a) / (b - a);
const FAN = { 'armL.rx': -1.05, 'armL.rz': -.22, 'armL.ry': -.25 };          // the fan raised before the mask

M.cast('pell', {
  name: 'Pell', about: 'A held breath: she glides and never pumps, nearly still on the beat, then a card-sharp snap. The masked head tilts as if she already knows the next card.',
  style: { w: .25, snap: .75, float: .9, flair: .8, bounce: .15, lean: .6, tuck: .3, arms: 'prop', spin: -1, el: 'Earth' },
  clips: {
    idle: S => ({ len: 4, loop: true, q: 'bar', mood: true, name: 'Idle on the card',
      tr: { 'lift.py': osc(1.2, 1, 0), 'lift.rx': osc(.02, 1, .25), 'lift.rz': osc(.015, 1, .6), 'rider.crouch': { k: [[0, .05]], o: [[-.04, 4, 0, 2]] },
        'upper.rz': osc(.025, 1, .5), 'torso.ry': osc(.05, 1, .2), 'head.rz': { k: [[0, .12]], o: [[.07, 1, .1]] }, 'head.ry': osc(.1, 1, .35), 'head.rx': osc(-.03, 2, .1, 2),
        'armL.rx': { k: [[0, -.12]], o: [[.05, 2, 0]] }, 'armL.ry': osc(.06, 1, .3), 'armR.rz': osc(.06, 2, 0), 'armR.rx': osc(.05, 2, .25),
        'halo.s': osc(.05, 1, 0), 'halo.rz': osc(.08, 1, .2), 'scarf.rz': osc(.12, 2, .2), 'scarf.ry': osc(.15, 1, 0) },
      note: 'Almost too still. She floats on a long swell, the masked head tilted and slowly turning, the coin swinging a small circle on its chain, the streamers lifting behind and the black sun breathing.' }),
    fidget_a: S => { const L = 8, b = n => n / L;
      return { name: 'Fans five, turns one up', len: L, q: 'bar',
        tr: merge(seq([[0, {}], [b(1), Object.assign({}, FAN, { 'head.rx': .15, 'upper.ry': .12, 'armR.rx': -.5, 'armR.rz': .1 }), 's'],
          [b(1.5), { 'armL.ry': .3, 'armR.rx': -.85, 'armR.rz': .3 }, 'o'], [b(2), { 'armL.ry': -.35 }, 'o'], [b(2.5), { 'armL.ry': .3 }, 'o'], [b(3), { 'armL.ry': -.35 }, 'o'],
          [b(3.5), { 'armL.ry': .25 }, 'o'], [b(4), { 'armL.ry': -.25, 'armR.rx': -.4, 'armR.rz': .05 }, 'o'],
          [b(4.75), { 'armL.ry': -.1, 'head.rx': .1, 'head.rz': -.05 }, 's'],
          [b(5), { 'armL.rx': -1.45, 'armL.rz': -.1, 'armL.ry': -.95, 'head.rx': -.05, 'head.rz': .38, 'upper.ry': .2, 'halo.s': .25, 'fx.glow': 1.2 }, 'b'],
          [b(6.5), { 'armL.rx': -1.42, 'armL.ry': -.9, 'head.rz': .45, 'halo.s': .2, 'fx.glow': .8 }, 's'],
          [b(7.25), { 'armL.rx': -.35, 'armL.ry': 0, 'armL.rz': -.05, 'head.rz': .15, 'head.rx': 0, 'upper.ry': 0, 'armR.rx': 0, 'armR.rz': 0, 'halo.s': 0, 'fx.glow': 0 }, 's'], [1, {}, 's']]),
          { 'armR.ry': fnk(t => .25 * Math.sin(t * 16 * PI) * bump(t, b(1.25), b(4.25))), 'scarf.rz': fnk(t => .18 * Math.sin(t * 4 * PI)) }),
        ev: [[b(5), 'glyph']], note: 'She raises the fan of five before the mask and shuffles it on the half beats, the coin hand helping. A held breath; then one card snaps face up toward you and the masked head tilts, smiling.' }; },
    fidget_b: S => { const L = 8, b = n => n / L, grow = t => ramp(t, 0, b(4)) * (t < b(4.5) ? 1 : 0), fall = t => t < b(6.5) ? 0 : (1 - ramp(t, b(6.5), 1));
      return { name: 'Swings the Seal coin', len: L, q: 'bar',
        tr: merge(seq([[0, {}], [b(1), { 'head.rx': .2, 'head.ry': -.35, 'upper.ry': -.1 }, 's'], [b(4), { 'head.rx': .25, 'head.ry': -.4, 'head.rz': -.12 }, 's'],
          [b(4.5), { 'armR.rx': -2.05, 'armR.rz': .45, 'head.rx': .12, 'head.ry': -.15, 'head.rz': -.2, 'upper.ry': -.22, 'halo.s': .15 }, 'b'],
          [b(6), { 'armR.rx': -2.0, 'armR.rz': .42, 'head.rx': .2, 'head.ry': -.2, 'head.rz': .25, 'halo.s': .2, 'fx.glow': .9 }, 's'],
          [b(6.5), { 'armR.rx': -.1, 'armR.rz': 0, 'head.rx': .15, 'head.ry': 0, 'head.rz': .15, 'upper.ry': 0, 'halo.s': 0, 'fx.glow': 0 }, 'i'],
          [b(7.5), { 'head.rx': 0, 'head.rz': .05 }, 's'], [1, {}, 's']]),
          { 'armR.rz': fnk(t => .5 * Math.sin(t * 8 * TAU / 2) * grow(t) + .3 * Math.sin(t * 8 * TAU / 2) * fall(t)),
            'armR.ry': fnk(t => .35 * Math.cos(t * 8 * TAU / 2) * grow(t) * ramp(t, 0, b(1))) }),
        ev: [[b(4.5), 'taunt'], [b(5), 'glyph']], note: 'The Seal coin swings a wider and wider circle on its chain, her mask following it; on the half beat she snatches it up before her face and studies it, head tilting. Then she lets it fall and swing itself still.' }; },
    taunt: { name: 'Turns one face up', len: 2, q: 'beat',
      tr: seq([[0, {}], [.22, { 'armL.rx': -1.55, 'armL.rz': .05, 'armL.ry': -.7, 'upper.ry': .25, 'upper.rx': -.06, 'head.rz': .35, 'head.ry': .2, 'lift.py': 1.2, 'halo.s': .2, 'fx.glow': 1 }, 'b'],
        [.6, { 'armL.rx': -1.5, 'armL.ry': -.75, 'head.rz': .48, 'head.rx': .08, 'armR.rx': -.5, 'armR.rz': .2 }, 's'], [1, {}, 's']]),
      ev: [[.22, 'taunt']], note: 'One card snapped face up and held out toward you, the mask tilting further and further. She is behind, and she is smiling.' },
    signature: S => ({ name: 'The Missing Toll (signature)', len: 3, unit: 'sim', q: 'now', grp: 'Specials', wrap: true,
      tr: merge(seq([[0, { 'rider.crouch': .3, 'upper.rx': .12 }], [.1, { 'rider.crouch': -.1, 'upper.rx': 0, 'rider.py': 3, 'board.rz': .4, 'armL.rz': 1.1, 'armR.rz': -1.1, 'demo.py': 10, 'scarf.rz': -.3 }, 'o'],
        [.3, { 'rider.py': 7, 'board.py': 3, 'board.rz': 0, 'rider.crouch': -.2, 'armL.rz': 2.25, 'armR.rz': -2.25, 'armL.rx': .15, 'armR.rx': .15, 'head.rx': -.3, 'halo.s': .5, 'scarf.rz': -.7, 'demo.py': 26, 'fx.glow': 1.8, 'fx.trail': 2 }, 'o'],
        [.67, { 'rider.py': 7.4, 'board.py': 3.2, 'head.rx': -.25, 'head.rz': .35, 'halo.s': .55, 'demo.py': 29, 'fx.glow': 2 }, 's'],
        [.76, { 'rider.py': 4, 'board.py': 1.2, 'rider.crouch': .3, 'armL.rz': 1.2, 'armR.rz': -1.2, 'armL.rx': 0, 'armR.rx': 0, 'head.rx': .1, 'head.rz': .2, 'halo.s': .2, 'scarf.rz': -.2, 'demo.py': 16, 'fx.glow': 1 }, 'q'],
        [.9, { 'rider.py': 0, 'board.py': 0, 'rider.crouch': .45, 'upper.rx': .15, 'armL.rz': .5, 'armR.rz': -.5, 'lift.py': -.8, 'demo.py': 0, 'fx.glow': .4 }, 'i'], [1, {}, 'e']]),
        { 'board.rx': [[0, 0], [.33, 0], [.66, TAU, 'x'], [1, TAU]], 'board.ry': [[0, 0], [.33, 0], [.7, -PI, 's'], [1, -PI]] }),
      ev: [[.1, 'pop'], [.12, 'trick', 'The Missing Toll'], [.33, 'glyph'], [.9, 'land', 'special']],
      note: 'She rises with her arms opening like the rays of the black sun and simply stops in the air for the whole silent beat where the fifth toll should be. Under her the card turns a slow varial heelflip on its own; she drops back onto it feather soft.' }),
    story_entrance: S => { const L = 20, b = n => n / L, R = 6;
      const ang = t => { const u = ramp(t, b(7), b(11)); return TAU * (u - Math.sin(TAU * u) / TAU); };   // eases in and out of the circle
      const flick = (n, s) => [b(n), Object.assign({}, FAN, { 'armL.rx': -1.25, 'armL.ry': s, 'head.rz': .1 + n * .02 }), 'o'];
      return { name: 'Out of the Pallid Mask', len: L, q: 'bar', mouthOpen: 4,
        tr: merge(seq([[0, { 'rider.crouch': .6, 'upper.rx': .45, 'head.rx': .4, 'armL.rx': -.4, 'armR.rx': -.2, 'fx.glow': 1 }], [b(4), { 'rider.crouch': .6, 'upper.rx': .42, 'head.rx': .38 }, 's'],
          [b(6.5), { 'rider.crouch': -.2, 'upper.rx': -.05, 'head.rx': -.12, 'head.rz': .15, 'armL.rx': -.1, 'armR.rx': 0, 'halo.s': .4, 'fx.glow': 1.5 }, 'q'],
          [b(7), { 'upper.rx': 0, 'head.rx': 0, 'halo.s': .2, 'fx.glow': .6, 'armL.rz': .5, 'armR.rz': -.5 }, 's'], [b(10.5), { 'head.rz': .2, 'armL.rz': .6, 'armR.rz': -.6, 'upper.rz': -.06 }, 's'],
          [b(11.5), Object.assign({}, FAN, { 'head.rz': .1, 'armR.rz': 0, 'upper.rz': 0, 'halo.s': 0, 'fx.glow': 0 }), 's'],
          flick(12, .35), flick(13, -.3), flick(14, .35), flick(15, -.3),
          [b(15.75), Object.assign({}, FAN, { 'armL.rx': -1.2, 'armL.ry': 0, 'head.rz': .05, 'head.rx': .1 }), 's'],
          [b(16), { 'armL.rx': -1.55, 'armL.ry': -.95, 'armL.rz': -.05, 'head.rz': .45, 'head.rx': -.05, 'upper.ry': .15, 'halo.s': .5, 'fx.glow': 1.6 }, 'b'],
          [b(17), { 'armL.rx': -1.5, 'armL.ry': -.9, 'head.rz': .5, 'halo.s': .45, 'fx.glow': 1.2, 'armR.rx': .35, 'armR.rz': 0 }, 's'],
          [b(17.6), { 'armR.rx': .5, 'armL.rx': -.8, 'armL.ry': -.3 }, 's'],
          [b(18), { 'armR.rx': -1.9, 'armR.rz': -.35, 'head.rx': -.25, 'head.rz': .2, 'upper.ry': -.15, 'armL.rx': -.5, 'armL.ry': 0, 'halo.s': .3, 'fx.glow': 1.8 }, 'b'],
          [b(19), { 'armR.rx': -.5, 'armR.rz': -.1, 'head.rx': 0, 'head.rz': .15, 'upper.ry': 0, 'armL.rx': -.2, 'halo.s': 0, 'fx.glow': .2 }, 's'], [1, {}, 's']]),
          { 'demo.px': fnk(t => -R * Math.sin(ang(t))), 'demo.pz': fnk(t => R * (1 - Math.cos(ang(t)))), 'demo.ry': fnk(t => ang(t)),
            'scarf.rz': fnk(t => .2 * Math.sin(t * L * PI / 2)), 'lift.py': fnk(t => 1.2 * Math.sin(t * L * PI / 2) * ramp(t, b(5), b(7))) }),
        ev: [[0, 'mouth_rise'], [b(3), 'mouth_part'], [b(4), 'mouth_open'], [b(5), 'mouth_out'], [b(8), 'mouth_close'], [b(12), 'trick', 'one'], [b(13), 'trick', 'two'], [b(14), 'trick', 'three'], [b(15), 'trick', 'four'],
          [b(16), 'glyph'], [b(18), 'summon', 'Coin Crab']],
        line: 'You\'re ahead. Good. I play better from behind.',
        note: 'The Pallid Mask opens and she rises out of it like smoke, unfolding tall while the black sun swells behind her. She glides one slow circle riding backwards, arms open, then stops, raises the fan of five and turns the cards on the beat: one, two, three, four. The fifth she turns face up with a tilt of the mask. Then she flicks the Seal coin into the air and the Coin Crab lands where it falls.' }; },
    select_pose: { name: 'Picked', len: 8, loop: true, q: 'bar',
      tr: { 'lift.py': osc(1.2, 2, 0), 'rider.crouch': { k: [[0, .05]], o: [[-.03, 8, 0, 2]] }, 'upper.ry': { k: [[0, .3]], o: [[.05, 1, 0]] },
        'armL.rx': { k: [[0, -1.1]], o: [[.05, 2, 0]] }, 'armL.rz': -.18, 'armL.ry': { k: [[0, -.35]], o: [[.08, 2, .2]] },
        'head.ry': { k: [[0, .4]], o: [[.08, 1, .2]] }, 'head.rz': { k: [[0, .22]], o: [[.06, 1, .5]] }, 'head.rx': .05,
        'armR.rz': osc(.09, 4, 0), 'armR.rx': osc(.06, 4, .25), 'halo.s': osc(.06, 2, 0), 'halo.rz': osc(.1, 1, 0), 'scarf.rz': osc(.15, 2, .2), 'scarf.ry': osc(.15, 1, 0) },
      note: 'Three-quarter to you, the fan raised to hide the lower half of the mask, the head tilted. The coin swings on the beat, the black sun breathes behind her.' },
    summon_in: { name: 'Flicks a card from the fan', len: 2, q: 'beat',
      tr: seq([[0, {}], [.22, Object.assign({}, FAN, { 'armR.rx': -1.1, 'armR.rz': .35, 'head.rx': .15, 'upper.ry': .12 }), 's'],
        [.45, { 'armR.rx': -1.6, 'armR.rz': -.95, 'armL.rx': -.7, 'armL.ry': 0, 'upper.ry': -.28, 'head.rx': 0, 'head.rz': .22, 'head.ry': -.2, 'halo.s': .25, 'fx.glow': 1.5 }, 'b'],
        [.65, { 'armR.rx': -1.45, 'armR.rz': -.85, 'upper.ry': -.22, 'fx.glow': .6 }, 's'], [1, {}, 's']]),
      ev: [[.45, 'summon']], note: 'The back hand plucks one card from the fan and flicks it out flat with a snap of the wrist: the summon lands where it spins down.' },
    victory: S => ({ name: 'The eclipse, then a curtain bow', len: 8, q: 'bar',
      tr: merge(seq([[0, {}], [.12, { 'rider.crouch': .3, 'upper.rx': .15 }, 's'],
        [.28, { 'rider.crouch': -.2, 'upper.rx': -.1, 'armL.rz': 2.1, 'armR.rz': -2.1, 'head.rx': -.3, 'head.rz': .2, 'lift.py': 4, 'halo.s': .5, 'scarf.rz': -.5, 'fx.glow': 1.8 }, 'q'],
        [.68, { 'armL.rz': 2.2, 'armR.rz': -2.2, 'head.rz': .35, 'lift.py': 4.5, 'halo.s': .55, 'fx.glow': 1.5 }, 's'],
        [.84, { 'rider.crouch': .2, 'upper.rx': .4, 'torso.rx': .15, 'armL.rz': .2, 'armL.rx': -.9, 'armR.rz': -1.3, 'armR.rx': .3, 'head.rx': .35, 'head.rz': .1, 'lift.py': 1, 'halo.s': .2, 'scarf.rz': .2, 'fx.glow': .6 }, 's'],
        [.92, { 'upper.rx': .36, 'head.rz': .3 }, 's'], [1, {}, 's']]),
        { 'demo.ry': [[0, 0], [.28, 0], [.68, -TAU, 'x'], [1, -TAU]] }),
      ev: [[.28, 'victory'], [.5, 'glyph']], note: 'She rises with her arms spread into the shape of the black sun and turns one slow circle in the air, then folds into a deep theatrical bow, fan to her chest, and tilts the mask up at you from the bottom of it.' }),
    defeat: { name: 'Kneels, still smiling', len: 8, q: 'bar',
      tr: seq([[0, {}], [.1, { 'upper.rx': -.35, 'head.rx': -.4, 'head.rz': -.2, 'board.rx': .22, 'lift.px': -2, 'armL.rz': .6, 'armR.rz': -.6, 'scarf.rz': -.4, 'fx.dim': .3 }, 'o'],
        [.35, { 'rider.crouch': 1.1, 'upper.rx': .38, 'torso.rx': .12, 'head.rx': .45, 'head.rz': 0, 'armL.rx': -.35, 'armL.rz': -.05, 'armR.rx': -.15, 'armR.rz': 0, 'board.rx': -.06, 'lift.px': 0, 'lift.py': -4, 'scarf.rz': .3, 'halo.s': -.2, 'fx.dim': .6, 'fx.trail': -1 }, 's'],
        [.7, { 'head.rx': .2, 'head.rz': .42, 'lift.py': -6.5, 'board.rx': 0, 'fx.dim': .72 }, 's'],
        [1, { 'rider.crouch': 1.1, 'upper.rx': .38, 'torso.rx': .12, 'head.rx': .2, 'head.rz': .45, 'armL.rx': -.35, 'armL.rz': -.05, 'armR.rx': -.15, 'scarf.rz': .3, 'halo.s': -.2, 'lift.py': -7.5, 'fx.dim': .8, 'fx.trail': -1 }, 's']]),
      ev: [[.05, 'ko'], [.1, 'defeat']], note: 'Struck, she folds down onto the sinking card like a dropped robe, fan lowered, the black sun shrinking. Then the mask lifts a little and tilts: behind is where she likes to be.' },
    meet_talk: { name: 'Talking at the ring', len: 4, loop: true, q: 'bar',
      tr: { 'lift.py': osc(1, 1, 0), 'rider.crouch': .05, 'armL.rx': { k: [[0, -.75]], o: [[.1, 2, 0]] }, 'armL.ry': osc(.15, 4, 0), 'armL.rz': -.1,
        'head.rz': { k: [[0, .15]], o: [[.1, 1, 0]] }, 'head.rx': osc(.05, 2, .1), 'head.ry': osc(.1, 1, .3), 'armR.rz': osc(.07, 2, .25), 'armR.rx': osc(.04, 2, .5),
        'halo.s': osc(.04, 1, .5), 'scarf.rz': osc(.12, 2, 0) },
      note: 'She speaks behind the fan, which flutters on every beat; the mask tilts one way and then the other, never quite level.' },
    hit_heavy: { name: 'Folds like cloth', len: 1.5, q: 'now', add: true,
      tr: seq([[0, {}], [.12, { 'upper.rx': -.55, 'upper.rz': .25, 'head.rx': -.5, 'head.rz': -.3, 'armL.rz': 1.1, 'armR.rz': -1.4, 'scarf.rz': -.6, 'board.rx': .25, 'lift.px': -2, 'halo.s': -.15, 'fx.dim': .5 }, 'o'],
        [.4, { 'upper.rx': .22, 'upper.rz': -.1, 'head.rx': .1, 'head.rz': .25, 'armL.rz': .2, 'armR.rz': -.3, 'scarf.rz': .3, 'board.rx': -.1, 'lift.px': -.6, 'halo.s': 0, 'fx.dim': .2 }, 'o'],
        [.7, { 'upper.rx': 0, 'upper.rz': 0, 'head.rz': .18, 'scarf.rz': 0, 'board.rx': 0, 'lift.px': 0 }, 's'], [1, {}, 'e']]),
      ev: [[.05, 'hit', 'heavy']], note: 'The blow bends her back like a robe on a line, everything streaming, then she whips upright and the mask settles tilted, amused.' },
    cruise: S => ({ name: 'Cruise (glides)', len: 2, loop: true, q: 'beat', mood: true,
      tr: { 'lift.py': osc(1.1, 1, 0), 'lift.rz': osc(.02, 1, .1), 'rider.crouch': .05, 'upper.rx': .08, 'torso.rx': .06, 'head.rz': { k: [[0, .1]], o: [[.05, 1, .3]] }, 'head.rx': -.05,
        'armL.rx': -.35, 'armL.rz': { k: [[0, .3]], o: [[.05, 1, 0]] }, 'armR.rz': { k: [[0, -.35]], o: [[.08, 2, .25]] }, 'scarf.rz': { k: [[0, -.35]], o: [[.12, 2, .2]] }, 'halo.s': osc(.04, 1, 0), 'fx.trail': .6 },
      note: 'She never pumps: the card glides and she rides it like a figure on a float, robe and streamers pouring back, the coin swinging on the beat.' }),
    air: S => ({ name: 'In the air (floats)', len: 2, loop: true, q: 'now',
      tr: { 'rider.crouch': -.1, 'rider.py': { k: [[0, 1.8]], o: [[.6, 1, .25]] }, 'board.py': { k: [[0, 1]] }, 'armL.rz': { k: [[0, 1.4]], o: [[.1, 1, 0]] }, 'armR.rz': { k: [[0, -1.4]], o: [[.1, 1, .5]] },
        'head.rz': { k: [[0, .2]], o: [[.08, 1, .2]] }, 'head.rx': -.15, 'board.rz': osc(.05, 1, .1), 'lift.py': osc(.6, 1, 0), 'scarf.rz': { k: [[0, -.5]], o: [[.1, 2, 0]] }, 'halo.s': .2, 'fx.glow': .5, 'demo.py': { k: [[0, 20]], o: [[2.5, 1, 0]] } },
      note: 'Hanging as if the air were hers: arms open, the mask tilted, the streamers rising, the black sun swollen behind.' }),
    land: { name: 'Land (feather soft)', len: 1, unit: 'beat', q: 'now',
      tr: seq([[0, { 'demo.py': 3 }], [.2, { 'rider.crouch': .35, 'upper.rx': .12, 'head.rx': .1, 'armL.rz': .5, 'armR.rz': -.5, 'scarf.rz': .35, 'lift.py': -.5, 'demo.py': 0 }, 'q'], [.55, { 'rider.crouch': 0, 'upper.rx': 0, 'head.rz': .15, 'scarf.rz': -.15, 'lift.py': .2 }, 's'], [1, {}, 's']]),
      ev: [[.2, 'land', 'light']], note: 'She settles onto the card like cloth landing, and the streamers fall a moment after her.' },
    stun: { name: 'Stunned (the mask keeps tilting)', len: 4, loop: true, q: 'now',
      tr: { 'board.rx': osc(.3, 4, 0), 'board.rz': osc(.16, 3, .2), 'board.ry': osc(.14, 2, .5), 'lift.py': { k: [[0, -.8]], o: [[.8, 4, 0, 1]] }, 'rider.crouch': .3,
        'upper.rx': osc(-.2, 4, .1), 'upper.rz': osc(.2, 2, .3), 'armL.rz': { k: [[0, 1]], o: [[.4, 4, 0]] }, 'armR.rz': { k: [[0, -1]], o: [[.4, 4, .3]] },
        'head.rz': osc(.45, 1, 0), 'head.rx': osc(.1, 2, .2), 'scarf.rz': osc(.4, 4, .1), 'halo.s': -.1, 'fx.dim': .3, 'fx.trail': -.4 },
      note: 'The card wobbles under her and she sways on it like a hanging robe, while the mask slowly tilts all the way one way, then all the way the other. She does not seem to mind.' }
  }
});
})(typeof window !== 'undefined' ? window : globalThis);
// ---------- Motion cast: Nemesh, the Ridge Sphinx (Open Desert, Earth; SECRET duelist). DESIGN ONLY. Parts: card trail legs torso armL armR head halo tail.
// One of the faces carved in the ridge got up and rode. armL (front paw) carries the tablet of five faces, the fifth chiselled off; armR (back paw)
// pours gold sand; halo is the stone sun disc behind his head; tail the lion's tail.
// How he moves: a statue that has decided to move. Between moves he is utterly still; each move is one slow grinding arc of stone with a ridge's
// weight behind it, and it stops dead. Only the sand, the sun disc and the tail are ever restless. Night tempo is 72: he owns the slow beat.
(function (G) {
'use strict';
const M = G.DSMotion, { poses, merge, osc, TAU, PI } = M;
const seq = list => { const tr = poses(list, { keep: true }), last = list[list.length - 1][1]; for (const c in tr) if (!(c in last)) tr[c][tr[c].length - 1][1] = 0; return tr; };
const fnk = (f, n) => { n = n || 96; const k = []; for (let i = 0; i <= n; i++) k.push([i / n, f(i / n), 'l']); return k; };
const bump = (t, a, b) => t <= a || t >= b ? 0 : Math.sin(PI * (t - a) / (b - a));
const ramp = (t, a, b) => t <= a ? 0 : t >= b ? 1 : (t - a) / (b - a);
// lying like a sphinx: low on the card, the paws laid out in front, the head held level
const COUCH = { 'rider.crouch': 1, 'upper.rx': .3, 'armL.rx': -1.25, 'armR.rx': -1.3, 'armL.rz': -.05, 'armR.rz': .05, 'head.rx': -.3, 'tail.rx': -.25 };

M.cast('nemesh', {
  name: 'Nemesh', about: 'A statue that has decided to move: utterly still between moves, each move one slow grinding arc of stone that stops dead. Only the sand, the sun disc and the tail are restless.',
  style: { w: .92, snap: .3, float: .35, flair: .4, bounce: .1, lean: .3, tuck: .35, arms: 'prop', spin: 1, el: 'Earth' },
  clips: {
    idle: S => ({ len: 4, loop: true, q: 'bar', mood: true, name: 'Couched on the card',
      tr: { 'lift.py': osc(.3, 1, 0), 'rider.crouch': .62, 'upper.rx': .14, 'armL.rx': -.8, 'armR.rx': -.75, 'armL.rz': -.05, 'armR.rz': .05, 'head.rx': -.12,
        'torso.sy': osc(.015, 1, .1), 'head.ry': osc(.03, 1, .5), 'halo.rz': osc(.12, 1, 0), 'halo.s': osc(.04, 1, .25),
        'tail.ry': { k: [[0, .1]], o: [[.3, 1, 0]] }, 'tail.rx': { k: [[0, -.15]], o: [[.1, 1, .2, 2]] }, 'armR.ry': osc(.05, 2, .3) },
      note: 'Low on the card like the sphinx on the ridge, paws laid out in front, utterly still. Only the sand runs from the back paw, the sun disc turns a little and breathes, and the tail sweeps once a bar.' }),
    fidget_a: S => { const L = 8, b = n => n / L;
      return { name: 'Reads the tablet of five faces', len: L, q: 'bar',
        tr: merge(seq([[0, {}], [b(2), { 'armL.rx': -1.55, 'armL.rz': -.25, 'head.rx': .22, 'head.ry': .25, 'upper.ry': .12, 'rider.crouch': .2 }, 'x'],
          [b(3), { 'armL.ry': -.55, 'armL.rx': -1.6, 'head.ry': .1, 'head.rx': .1 }, 'x'],
          [b(4), { 'fx.glow': 1.3, 'halo.s': .25, 'head.rx': .05 }, 's'], [b(5), { 'head.rz': .14, 'head.rx': .15, 'fx.glow': .8, 'halo.s': .15 }, 'x'],
          [b(6.5), { 'armL.rx': -.5, 'armL.ry': 0, 'armL.rz': -.05, 'head.rz': 0, 'head.ry': 0, 'head.rx': 0, 'upper.ry': 0, 'fx.glow': 0, 'halo.s': 0, 'rider.crouch': .1 }, 'x'], [1, {}, 's']]),
          { 'tail.ry': fnk(t => .45 * Math.sin(t * TAU * 2)), 'tail.rx': fnk(t => .35 * bump(t, b(3), b(7))), 'halo.rz': fnk(t => .25 * Math.sin(t * TAU)) }),
        ev: [[b(4), 'glyph']], note: 'He raises the stone tablet in one slow grinding arc and turns it to you: four carved faces round the Seal, and the place where the fifth was chiselled off glows. He tilts his head at it as if asking it the riddle, then lowers it.' }; },
    fidget_b: S => { const L = 8, b = n => n / L;
      return { name: 'Lets the sand run', len: L, q: 'bar',
        tr: merge(seq([[0, {}], [b(1.5), { 'armR.rx': -1.25, 'armR.rz': -.45, 'armR.ry': .3, 'head.ry': -.5, 'head.rx': .25, 'upper.ry': -.12 }, 'x'],
          [b(4.5), { 'head.ry': -.55, 'head.rx': .28 }, 's'], [b(5), { 'head.rx': .45 }, 's'], [b(5.5), { 'head.rx': .25 }, 's'],
          [b(6.25), { 'armR.rx': -.2, 'armR.rz': 0, 'armR.ry': 0, 'head.ry': 0, 'head.rx': -.05, 'upper.ry': 0 }, 'x'], [1, {}, 's']]),
          { 'upper.rz': fnk(t => .08 * Math.sin((t - b(6.25)) * L * TAU) * bump(t, b(6.25), b(7.75))), 'tail.ry': fnk(t => .55 * Math.sin((t - b(6.25)) * L * PI) * bump(t, b(6), b(8)) + .15 * Math.sin(t * TAU)),
            'armR.rz': { o: [[.04, 8, 0]] } }),
        ev: [[b(5), 'element']], note: 'He holds out the back paw and watches the gold sand run out of the cracks, counting it. One slow blink of the stone head; then he closes the paw and gives a lion\'s shake that rolls down to the tail.' }; },
    taunt: { name: 'Answer me', len: 2, q: 'beat',
      tr: seq([[0, {}], [.3, { 'armL.rx': -2.2, 'armL.rz': .2, 'head.rx': -.15, 'head.rz': -.1, 'upper.rx': -.05, 'tail.rx': .5, 'halo.s': .3, 'fx.glow': 1 }, 'x'],
        [.78, { 'armL.rx': -2.15, 'armL.rz': .22, 'head.rz': -.14, 'tail.rx': .55, 'halo.s': .3, 'fx.glow': .8 }, 's'], [1, {}, 's']]),
      ev: [[.3, 'taunt']], note: 'The front paw rises with the tablet like a raised claw, the stone head tilts, the tail lifts: answer me. It holds there, still as the ridge.' },
    signature: S => ({ name: 'The Fifth Face (signature)', len: 3, unit: 'sim', q: 'now', grp: 'Specials', wrap: true,
      tr: merge(seq([[0, { 'rider.crouch': 1.05, 'upper.rx': .3, 'armL.rx': -.6, 'armR.rx': -.6, 'tail.rx': -.4 }],
        [.12, { 'rider.crouch': -.1, 'upper.rx': 0, 'rider.py': 3, 'demo.py': 8, 'board.rz': .35, 'armL.rx': -.3, 'armR.rx': -.3, 'tail.rx': .6 }, 'o'],
        [.4, { 'rider.crouch': .5, 'rider.py': 6, 'board.py': 2, 'board.rz': 0, 'armL.rz': 2.6, 'armR.rz': -2.6, 'armL.rx': 0, 'armR.rx': 0, 'upper.rx': -.15, 'head.rx': -.4, 'tail.rx': .3, 'halo.s': .6, 'demo.py': 26, 'fx.glow': 2, 'fx.trail': 2 }, 'o'],
        [.6, { 'rider.crouch': .45, 'rider.py': 6.2, 'board.py': 2.2, 'demo.py': 27, 'head.rx': -.35, 'halo.s': .65, 'fx.glow': 2 }, 's'],
        [.8, { 'rider.crouch': .9, 'rider.py': 1, 'board.py': .4, 'armL.rz': .2, 'armR.rz': -.2, 'armL.rx': -1.2, 'armR.rx': -1.2, 'upper.rx': .35, 'head.rx': -.2, 'tail.rx': .5, 'halo.s': .3, 'demo.py': 2, 'fx.glow': 1.2 }, 'i'],
        [.88, { 'rider.crouch': 1.1, 'rider.py': 0, 'board.py': 0, 'lift.py': -3, 'demo.py': 0, 'tail.rx': -.3, 'fx.glow': 1.5 }, 'i'], [1, {}, 'e']]),
        { 'board.rz': [[0, 0], [.14, 0], [.78, -TAU, 's'], [1, -TAU]], 'halo.rz': [[0, 0], [.12, 0], [.8, 1.25, 's'], [1, 0, 's']] }),
      ev: [[.12, 'pop'], [.14, 'trick', 'The Fifth Face'], [.4, 'glyph'], [.88, 'land', 'special'], [.89, 'element']],
      note: 'A slow, enormous pop: at the top he spreads both arms into the rays of the sun disc and hangs there, a ridge face against the sky, while the card wraps end over end round his back foot. He comes down paws first like the sphinx lying down, and the ground rings.' }),
    story_entrance: S => { const L = 24, b = n => n / L, call = (n, p) => [b(n), p, 'b'];
      return { name: 'Out of the Sealer\'s Face', len: L, q: 'bar', mouthOpen: 4,
        tr: merge(seq([[0, Object.assign({}, COUCH, { 'head.rx': .3, 'fx.glow': 1 })], [b(6.5), Object.assign({}, COUCH, { 'head.rx': .3, 'fx.glow': .3 }), 's'],
          [b(8), Object.assign({}, COUCH, { 'head.rx': -.3, 'halo.s': .4, 'fx.glow': 1.2 }), 'x'], [b(10), Object.assign({}, COUCH, { 'halo.s': .1, 'fx.glow': .3 }), 's'],
          [b(14), Object.assign({}, COUCH, { 'head.rz': -.08, 'halo.s': .15, 'fx.glow': .4 }), 's'],
          [b(15.5), { 'rider.crouch': -.12, 'upper.rx': -.05, 'armL.rx': -1.4, 'armR.rx': -.3, 'armL.rz': -.15, 'armR.rz': 0, 'head.rx': -.1, 'head.rz': 0, 'tail.rx': .3, 'halo.s': .2, 'fx.glow': .6 }, 'x'],
          [b(16), { 'armL.rx': -2.65, 'armL.rz': -.05, 'head.rx': -.3, 'halo.s': .5, 'fx.glow': 1.6, 'tail.rx': .5 }, 'b'], [b(16.6), { 'armL.rx': -2.6, 'halo.s': .45, 'fx.glow': 1.2 }, 's'],
          [b(16.85), { 'armL.rx': -1.2, 'head.rx': -.05 }, 's'],
          call(17, { 'armL.rx': -1.7, 'armL.rz': .1, 'upper.rx': .12, 'head.rx': .12, 'rider.crouch': .1, 'fx.glow': 1.4 }), [b(17.6), { 'armL.rx': -1.0, 'armR.rx': .4, 'armR.rz': .1, 'upper.rx': 0, 'head.rx': -.15, 'fx.glow': .6 }, 's'],
          call(18, { 'armR.rx': -2.4, 'armR.rz': -.55, 'armL.rx': -.8, 'head.rx': -.3, 'head.ry': -.2, 'upper.ry': -.12, 'fx.glow': 1.4 }), [b(18.6), { 'armR.rx': -1.4, 'armR.rz': -.3, 'armL.rx': -1.1, 'head.ry': 0, 'upper.ry': 0, 'rider.crouch': -.05, 'fx.glow': .6 }, 's'],
          call(19, { 'armL.rx': -.95, 'armR.rx': -.95, 'armR.rz': .05, 'rider.crouch': .95, 'upper.rx': .35, 'head.rx': -.2, 'lift.py': -2, 'tail.rx': -.5, 'fx.glow': 1.4 }),
          [b(19.6), { 'rider.crouch': .2, 'upper.rx': .05, 'lift.py': 0, 'armL.rx': -1.4, 'armR.rx': -.4, 'tail.rx': .2, 'fx.glow': .6 }, 'q'],
          call(20, { 'armL.rx': -2.7, 'armL.rz': .05, 'armR.rx': -.3, 'armR.rz': -.9, 'rider.crouch': -.12, 'upper.rx': -.08, 'head.rx': -.35, 'tail.rx': .6, 'halo.s': .6, 'fx.glow': 2 }),
          [b(21), { 'armL.rx': -2.6, 'armR.rz': -.85, 'halo.s': .5, 'fx.glow': 1.5 }, 's'],
          [b(23), { 'armL.rx': -.3, 'armL.rz': 0, 'armR.rx': 0, 'armR.rz': 0, 'rider.crouch': .1, 'upper.rx': 0, 'head.rx': 0, 'tail.rx': 0, 'halo.s': 0, 'fx.glow': 0 }, 'x'], [1, {}, 's']]),
          { 'demo.px': [[0, 0], [b(7.5), 0], [b(10), 4, 's'], [b(21), 4], [1, 0, 's']], 'tail.ry': fnk(t => .4 * Math.sin(t * L * PI / 2) * (.4 + .6 * bump(t, b(9.5), b(14.5)))),
            'halo.rz': fnk(t => .9 * Math.sin(PI * ramp(t, b(7), b(23)))), 'armR.ry': fnk(t => .12 * Math.sin(t * L * TAU) * bump(t, b(10), b(14))) }),
        ev: [[0, 'mouth_rise'], [b(3), 'mouth_part'], [b(4), 'mouth_open'], [b(6), 'mouth_out'], [b(8), 'glyph'], [b(9), 'mouth_close'], [b(16), 'glyph'],
          [b(17), 'summon', 'Riddle Cub'], [b(18), 'summon', 'Sandglass Scarab'], [b(19), 'summon', 'Ridge Jackal'], [b(19.02), 'land', 'heavy'], [b(20), 'summon', 'Tablet Ibis']],
        line: 'Five faces were carved. Four remember who they were. Answer me, rider: who was the fifth?',
        note: 'The Sealer\'s Face opens and he is drawn out of it still couched like a carving. On the bar the stone head lifts and the sun disc lights behind it. He rides forward and lies on his card facing you, utterly still while he asks the riddle; only the tail and the sand move. Then he rises to his full height, lifts the tablet with the fifth face chiselled off into the sky, and calls four on four beats: a pointed paw for the Riddle Cub, sand flung up for the Sandglass Scarab, both paws slammed down for the Ridge Jackal, the tablet raised again for the Tablet Ibis.' }; },
    select_pose: { name: 'Picked', len: 8, loop: true, q: 'bar',
      tr: { 'lift.py': osc(.5, 2, 0), 'rider.crouch': { k: [[0, .08]], o: [[-.03, 8, 0, 2]] }, 'upper.ry': { k: [[0, .3]], o: [[.03, 1, 0]] },
        'armL.rx': -1.1, 'armL.rz': -.15, 'armL.ry': -.3, 'armR.rz': -.15, 'armR.rx': -.1, 'head.ry': { k: [[0, .35]], o: [[.05, 1, .3]] }, 'head.rx': -.08,
        'halo.s': osc(.06, 2, 0), 'halo.rz': osc(.15, 1, 0), 'tail.ry': osc(.32, 2, 0), 'tail.rx': { k: [[0, .2]], o: [[-.1, 2, .25]] } },
      note: 'Standing to his full height, three-quarter to you, the tablet held at his chest with the blank fifth face turned out. The sun disc breathes and turns, the tail sweeps twice a bar.' },
    summon_in: { name: 'Raises the tablet, sweeps it down', len: 2, q: 'beat',
      tr: seq([[0, {}], [.25, { 'armL.rx': -1.75, 'armL.rz': -.1, 'head.rx': -.15, 'upper.rx': -.05, 'tail.rx': .3, 'halo.s': .2 }, 'x'],
        [.5, { 'armL.rx': -1.1, 'armL.rz': .1, 'upper.rx': .2, 'rider.crouch': .35, 'head.rx': .12, 'tail.rx': -.2, 'halo.s': .35, 'fx.glow': 1.6 }, 'b'],
        [.7, { 'armL.rx': -1.05, 'upper.rx': .15, 'rider.crouch': .3, 'fx.glow': .7 }, 's'], [1, {}, 's']]),
      ev: [[.5, 'summon']], note: 'The tablet lifted in one slow arc, then swept down and forward like a stone being set: the summon steps out of the sand where it points.' },
    victory: S => ({ name: 'The sun at noon', len: 8, q: 'bar',
      tr: merge(seq([[0, {}], [.15, { 'rider.crouch': .5, 'upper.rx': .2 }, 's'],
        [.35, { 'rider.crouch': -.15, 'upper.rx': -.1, 'armL.rx': -2.7, 'armR.rz': -2.3, 'head.rx': -.4, 'tail.rx': .6, 'halo.s': .7, 'lift.py': 2, 'fx.glow': 2 }, 'x'],
        [.85, { 'armL.rx': -2.65, 'armR.rz': -2.25, 'head.rx': -.3, 'tail.rx': .5, 'halo.s': .6, 'lift.py': 2.5, 'fx.glow': 1.6 }, 's'], [1, {}, 'x']]),
        { 'demo.ry': [[0, 0], [.38, 0], [.85, TAU, 'x'], [1, TAU]], 'tail.ry': fnk(t => .5 * Math.sin(t * TAU * 2)) }),
      ev: [[.35, 'victory'], [.4, 'glyph']], note: 'He rises to his full height and lifts the tablet and the back paw to the sky, the head thrown back and the sun disc blazing: the ridge at noon. He turns one slow full circle like the sun going round, and settles.' }),
    defeat: { name: 'Crumbles to his knees', len: 8, q: 'bar',
      tr: seq([[0, {}], [.1, { 'upper.rx': -.25, 'head.rx': -.3, 'board.rx': .2, 'lift.px': -2, 'tail.ry': .6, 'fx.dim': .3 }, 'o'],
        [.4, { 'rider.crouch': 1.15, 'upper.rx': .36, 'head.rx': .55, 'armL.rx': -.65, 'armR.rx': -.4, 'armR.rz': .1, 'tail.ry': 0, 'tail.rx': -.5, 'board.rx': -.05, 'lift.px': 0, 'lift.py': -4, 'halo.s': -.25, 'fx.dim': .6, 'fx.trail': -1 }, 'x'],
        [.8, { 'head.rx': .62, 'lift.py': -7, 'board.rx': 0, 'fx.dim': .75 }, 's'],
        [1, { 'rider.crouch': 1.15, 'upper.rx': .36, 'head.rx': .62, 'armL.rx': -.65, 'armR.rx': -.4, 'armR.rz': .1, 'tail.rx': -.5, 'lift.py': -7.5, 'halo.s': -.25, 'fx.dim': .8, 'fx.trail': -1 }, 's']]),
      ev: [[.05, 'ko'], [.1, 'defeat']], note: 'Struck, the stone grinds down: he sinks to his knees on the sinking card, the tablet laid down before him, the head bowed and the sun disc shrinking. The tail falls still. He stays on the card.' },
    meet_talk: { name: 'Speaks the riddle', len: 4, loop: true, q: 'bar',
      tr: { 'lift.py': osc(.3, 1, 0), 'rider.crouch': .2, 'armL.rx': { k: [[0, -1.05]], o: [[.06, 1, 0]] }, 'armL.rz': -.1, 'armR.rx': -.15,
        'head.rx': { k: [[0, -.05]], o: [[.06, 1, .1]] }, 'head.rz': osc(.04, 1, .4), 'halo.rz': osc(.12, 1, .25), 'halo.s': osc(.04, 1, 0), 'tail.ry': osc(.28, 1, 0) },
      note: 'He barely moves to speak: one slow nod a bar, the tablet held before him, the sun disc turning behind the words and the tail keeping time.' },
    hit_heavy: { name: 'Stone takes the blow', len: 1.5, q: 'now', add: true,
      tr: seq([[0, {}], [.12, { 'upper.rx': -.14, 'head.rx': -.15, 'rider.crouch': .3, 'board.rx': .35, 'board.ry': .25, 'lift.px': -1, 'lift.py': -1.2, 'tail.ry': .9, 'tail.rx': .5, 'halo.s': -.1, 'fx.dim': .4 }, 'o'],
        [.4, { 'upper.rx': .08, 'head.rx': .05, 'rider.crouch': .2, 'board.rx': -.15, 'board.ry': -.05, 'lift.px': -.3, 'lift.py': 0, 'tail.ry': -.55, 'tail.rx': .2, 'halo.s': 0, 'fx.dim': .15 }, 's'],
        [.7, { 'board.rx': .04, 'tail.ry': .2, 'tail.rx': 0 }, 's'], [1, {}, 'e']]),
      ev: [[.05, 'hit', 'heavy']], note: 'The card is knocked aside under him but the stone body hardly moves; only the tail lashes once each way and grains of sand shake loose.' },
    land_heavy: { name: 'Land, heavy (the ridge drops)', len: 1.5, unit: 'beat', q: 'now',
      tr: seq([[0, { 'demo.py': 10 }], [.12, { 'rider.crouch': 1.15, 'upper.rx': .35, 'armL.rx': -1.1, 'armR.rx': -1.1, 'head.rx': -.2, 'tail.rx': .7, 'board.rz': -.08, 'lift.py': -3.5, 'demo.py': 0, 'halo.s': .2, 'fx.glow': 1.2 }, 'i'],
        [.45, { 'rider.crouch': 1.05, 'upper.rx': .3, 'tail.rx': -.2, 'board.rz': 0, 'lift.py': -2.6, 'halo.s': .1, 'fx.glow': .3 }, 's'],
        [.8, { 'rider.crouch': .25, 'upper.rx': .05, 'armL.rx': -.3, 'armR.rx': -.3, 'head.rx': 0, 'tail.rx': 0, 'lift.py': .2, 'halo.s': 0 }, 'x'], [1, {}, 's']]),
      ev: [[.12, 'land', 'heavy'], [.13, 'element']], note: 'He comes down like a block off the ridge: paws first, the tail whipping up, a long still hold in the crater of dust, then a slow grinding rise.' },
    cruise: S => ({ name: 'Cruise (stately)', len: 2, loop: true, q: 'beat', mood: true,
      tr: { 'lift.py': osc(.35, 1, 0), 'lift.rz': osc(.01, 1, .1), 'rider.crouch': .35, 'upper.rx': .1, 'armL.rx': -.75, 'armR.rx': -.7, 'head.rx': -.08,
        'tail.rx': { k: [[0, .3]], o: [[-.05, 2, 0]] }, 'tail.ry': osc(.15, 1, 0), 'halo.rz': osc(.06, 1, .3), 'fx.trail': .5 },
      note: 'He rides like a monument being carried: no pumping, the paws out in front, the tail streaming behind as a rudder.' }),
    air: S => ({ name: 'In the air (the sun disc)', len: 2, loop: true, q: 'now',
      tr: { 'rider.crouch': .35, 'rider.py': { k: [[0, 1.4]], o: [[.3, 1, .25]] }, 'board.py': .8, 'armL.rz': { k: [[0, 1.3]], o: [[.06, 1, 0]] }, 'armR.rz': { k: [[0, -1.3]], o: [[.06, 1, .5]] },
        'head.rx': -.15, 'tail.ry': osc(.35, 1, 0), 'tail.rx': .3, 'halo.s': .25, 'board.rz': osc(.04, 1, .1), 'lift.py': osc(.3, 1, 0), 'demo.py': { k: [[0, 16]], o: [[1.5, 1, 0]] } },
      note: 'In the air he spreads his arms like the rays of the disc behind him and steers with the tail.' }),
    stun: { name: 'Stunned (the statue holds)', len: 4, loop: true, q: 'now',
      tr: { 'board.rx': osc(.34, 4, 0), 'board.rz': osc(.18, 3, .2), 'board.ry': osc(.16, 2, .5), 'lift.py': { k: [[0, -1.2]], o: [[.8, 4, 0, 1]] }, 'rider.crouch': .6,
        'upper.rx': osc(-.06, 4, .1), 'upper.rz': osc(.05, 2, .3), 'armL.rx': -.9, 'armR.rx': -.9, 'head.rx': osc(.05, 2, 0), 'tail.ry': osc(.7, 4, 0), 'tail.rx': osc(.3, 2, .2), 'halo.s': -.15, 'fx.dim': .3, 'fx.trail': -.4 },
      note: 'The card bucks and wobbles under him, but the stone body barely sways: he couches lower and waits it out, the tail lashing.' }
  }
});
})(typeof window !== 'undefined' ? window : globalThis);
// ---------- Motion cast: Kael, Ember Knight (Ashen Orchard, Fire). DESIGN ONLY. Parts: card trail legs torso armL armR head cape slab.
// How he moves: black plate and patience. A furnace door: slow to swing, impossible to stop. He loads deep and late, lands like a dropped
// anvil, and never windmills. The burning fist (armL, the front arm) is always half raised; the cloak burns behind every move, and the sealed
// card chained to his back rattles once a bar as if something inside it turned over in its sleep. Map tempo 72/80/62: weight and hang.
(function (G) {
'use strict';
const M = G.DSMotion, { poses, merge, osc, TAU, PI } = M;
const L20 = 20, B = (b, L) => b / L;
// the sealed card rattles on its chains: a short damped shake starting at t0 (in clip t), size a
const rattle = (t0, a, w) => { w = w || .05; return [[t0, 0], [t0 + w * .25, a, 'o'], [t0 + w * .5, -a * .8], [t0 + w * .75, a * .55], [t0 + w, -a * .3], [t0 + w * 1.4, a * .12], [t0 + w * 2, 0]]; };
const keys0 = list => [[0, 0]].concat(list).concat([[1, 0]]);
// a circle ridden on the spot (px, pz) with the heading turning with it; dir 1 turns toward the toes (+z)
const circle = (b0, b1, L, R, dir) => { const px = [[0, 0], [b0 / L, 0]], pz = [[0, 0], [b0 / L, 0]], ry = [[0, 0], [b0 / L, 0]], N = 12;
  for (let i = 1; i <= N; i++) { const u = i / N, s = u * u * (3 - 2 * u), th = TAU * s, t = (b0 + (b1 - b0) * u) / L;
    px.push([t, R * Math.sin(th), 'l']); pz.push([t, dir * R * (1 - Math.cos(th)), 'l']); ry.push([t, -dir * th, 'l']); }
  px.push([1, 0]); pz.push([1, 0]); ry.push([1, -dir * TAU]); return { 'demo.px': px, 'demo.pz': pz, 'demo.ry': ry }; };
M.cast('kael', {
  name: 'Kael', about: 'Plate and patience: slow to swing, impossible to stop. Loads deep and late, lands like an anvil, the burning fist half raised and the sealed card rattling on his back.',
  style: { w: .85, snap: .55, float: .3, flair: .35, bounce: .3, lean: .55, tuck: .4, arms: 'tight', spin: -1, el: 'Fire', glow: 0xff7a2a, accent: 0x3a1a10 },
  clips: {
    idle: S => ({ len: 4, loop: true, q: 'bar', mood: true, name: 'Still, one burning fist raised',
      tr: { 'lift.py': osc(.45, 1, 0), 'lift.rx': osc(.02, 1, .25), 'rider.crouch': { k: [[0, .3]], o: [[-.06, 4, 0, 2]] },
        'upper.rx': { k: [[0, .08]], o: [[.025, 1, 0]] }, 'head.rx': { k: [[0, .1]], o: [[-.03, 4, .15, 2]] }, 'head.ry': { k: [[0, .12]], o: [[.05, 1, .3]] },
        'armL.rx': { k: [[0, -2.05]], o: [[.03, 1, .1]] }, 'armL.rz': { k: [[0, .32]], o: [[.02, 2, .4]] }, 'armR.rz': -.08, 'armR.rx': .12,
        'slab.rz': rattle(0, .07), 'slab.rx': keys0([[.02, -.05, 'o'], [.08, .02], [.14, 0]]),
        'cape.rx': { k: [[0, .06]], o: [[.09, 2, 0], [.04, 1, .3]] }, 'cape.rz': osc(.07, 1, .5), 'fx.glow': { k: [[0, .5]], o: [[.35, 1, .1]] } },
      note: 'He stands still with his burning fist held up in front of the visor, breathing once a bar. On every downbeat the chains on the sealed card on his back rattle.' }),
    fidget_a: { name: 'Holds the seal shut', len: 8, q: 'bar',
      tr: merge(poses([[0, {}], [B(1.5, 8), { 'head.ry': -.75, 'head.rx': .05, 'upper.ry': -.2, 'rider.crouch': .35 }, 's'],
        [B(2.5, 8), { 'head.ry': -.8, 'upper.ry': -.35, 'armR.rx': .95, 'armR.rz': -.4, 'armL.rx': -.4, 'rider.crouch': .45, 'fx.dim': .15 }, 'o'],
        [B(4, 8), { 'head.ry': -.7, 'head.rx': .15, 'upper.ry': -.33, 'upper.rx': .1, 'armR.rx': 1.05, 'armR.rz': -.35, 'armL.rx': -.45, 'rider.crouch': .55, 'fx.dim': .25 }, 's'],
        [B(5, 8), { 'head.ry': -.65, 'head.rx': .2, 'upper.ry': -.3, 'upper.rx': .12, 'armR.rx': 1.0, 'armR.rz': -.36, 'armL.rx': -.4, 'rider.crouch': .5, 'fx.dim': .1 }, 's'],
        [B(6.5, 8), { 'head.ry': .1, 'head.rx': .05, 'upper.ry': 0, 'armR.rx': .1, 'armL.rx': -.8, 'rider.crouch': .3 }, 's'], [1, {}, 's']]),
        { 'cape.rz': keys0([[B(1, 8), 0], [B(1.6, 8), .22, 'o'], [B(2.5, 8), .12], [B(4, 8), .16], [B(5.2, 8), .2, 'o'], [B(6.5, 8), 0]]),
          'slab.rz': keys0([[B(1, 8), 0], [B(1.2, 8), .12, 'o'], [B(1.4, 8), -.11], [B(1.6, 8), .1], [B(1.8, 8), -.09], [B(2, 8), .08], [B(2.3, 8), -.06], [B(2.6, 8), .03], [B(3, 8), 0], [B(5, 8), 0], [B(5.15, 8), .06, 'o'], [B(5.4, 8), -.03], [B(5.8, 8), 0]]),
          'slab.rx': keys0([[B(1, 8), 0], [B(1.5, 8), -.08], [B(2.5, 8), 0], [B(5, 8), 0], [B(5.2, 8), -.05, 'o'], [B(5.8, 8), 0]]) }),
      ev: [[B(1, 8), 'glyph']], note: 'The sealed card starts to shudder on its chains. He looks back over his shoulder, reaches behind him and holds it flat against his back until it goes quiet. One last knock from inside, then he lets go.' },
    fidget_b: { name: 'Knocks on the kiln door', len: 8, q: 'bar',
      tr: merge(poses([[0, {}], [B(1.5, 8), { 'armL.rx': -2.2, 'armL.rz': -.3, 'head.rx': -.08, 'upper.rx': -.05, 'rider.crouch': .25 }, 's'],
        [B(2, 8), { 'armL.rx': -1.95, 'armL.rz': -.3, 'head.rx': -.05, 'rider.crouch': .28 }, 's'], [B(2.5, 8), { 'armL.rx': -2.35, 'armL.rz': -.34, 'head.rx': -.2, 'rider.crouch': .35 }, 'i'],
        [B(3, 8), { 'armL.rx': -1.95, 'armL.rz': -.3, 'head.rx': -.04, 'rider.crouch': .28 }, 'o'], [B(3.5, 8), { 'armL.rx': -2.35, 'armL.rz': -.34, 'head.rx': -.2, 'rider.crouch': .36 }, 'i'],
        [B(4.5, 8), { 'armL.rx': -1.6, 'armL.rz': .35, 'head.rx': -.15, 'upper.rx': -.12, 'rider.crouch': .1, 'cape.rx': .45, 'fx.glow': 1.8 }, 'b'],
        [B(6, 8), { 'armL.rx': -1.7, 'armL.rz': .2, 'head.rx': .05, 'upper.rx': .02, 'rider.crouch': .3, 'cape.rx': .15, 'fx.glow': .8 }, 's'], [1, {}, 's']])),
      ev: [[B(2.5, 8), 'hit', 'light'], [B(3.5, 8), 'hit', 'light'], [B(4.5, 8), 'element']], note: 'He raises the fist and knocks twice on his own kiln-door visor, on the off-beats. The fire behind the bars answers: the one eye swells bright and the cloak flares up behind him.' },
    taunt: { name: 'Kneel', len: 2, q: 'beat',
      tr: poses([[0, {}], [.25, { 'armL.rz': 2.6, 'armL.rx': -.6, 'head.rx': -.2, 'upper.rx': -.12, 'rider.crouch': -.1, 'cape.rx': .2, 'fx.glow': .8 }, 's'],
        [.5, { 'armL.rz': .45, 'armL.rx': -.95, 'head.rx': .3, 'upper.rx': .28, 'rider.crouch': .55, 'lift.py': -1.2, 'cape.rx': .45, 'fx.glow': 1.6 }, 'i'],
        [.75, { 'armL.rz': .4, 'armL.rx': -.9, 'head.rx': .28, 'upper.rx': .25, 'rider.crouch': .5, 'lift.py': -.9, 'fx.glow': 1.2 }, 's'], [1, {}, 's']]),
      ev: [[.5, 'taunt'], [.5, 'element']], note: 'The burning fist goes up over the helm, then comes down like a hammer and points at the ground in front of you. Kneel.' },
    signature: { name: 'Kiln Door (signature: a 360 Impossible)', len: 3, unit: 'sim', q: 'now', grp: 'Specials',
      tr: merge(poses([[0, { 'rider.crouch': .95, 'upper.rx': .2 }], [B(.5, 3), { 'rider.py': 2.5, 'rider.crouch': -.15, 'armL.rz': .9, 'armR.rz': -.9, 'armL.rx': -.6, 'cape.rx': .2, 'demo.py': 7, 'fx.glow': .8 }, 'o'],
        [B(1.5, 3), { 'rider.py': 6, 'board.py': 2.5, 'rider.crouch': .55, 'upper.rx': .2, 'armL.rx': -1.4, 'armL.rz': .3, 'armR.rz': -1.6, 'head.rx': .3, 'cape.rx': .85, 'slab.rx': .4, 'demo.py': 22, 'fx.glow': 1.8, 'fx.trail': 2 }, 'o'],
        [B(2, 3), { 'rider.py': 5, 'board.py': 2, 'rider.crouch': .45, 'armL.rz': 2.5, 'armL.rx': -.4, 'armR.rz': -1.0, 'head.rx': -.3, 'cape.rx': .6, 'slab.rx': .15, 'demo.py': 20, 'fx.glow': 2 }, 's'],
        [B(2.5, 3), { 'rider.crouch': 1.05, 'upper.rx': .38, 'armL.rx': -1.2, 'armL.rz': .4, 'armR.rz': -.6, 'head.rx': .25, 'cape.rx': .55, 'slab.rx': -.35, 'demo.py': 0, 'lift.py': -2.6, 'fx.glow': 2 }, 'i'],
        [B(2.75, 3), { 'rider.crouch': .8, 'upper.rx': .25, 'lift.py': -1.6, 'cape.rx': .2, 'slab.rx': .15 }, 'o'], [1, {}, 'e']]),
        { 'board.rz': [[0, 0], [B(.5, 3), 0], [B(2.3, 3), -TAU, 'x'], [1, -TAU]], 'demo.ry': [[0, 0], [B(.4, 3), 0], [B(2.4, 3), -TAU, 's'], [1, -TAU]],
          'slab.rz': keys0([[B(2.5, 3), 0], [B(2.55, 3), .12, 'o'], [B(2.65, 3), -.1], [B(2.75, 3), .06], [B(2.9, 3), 0]]) }),
      ev: [[B(.5, 3), 'pop'], [B(.55, 3), 'trick', 'Kiln Door'], [B(1.5, 3), 'element'], [B(2.5, 3), 'land', 'special'], [B(2.5, 3), 'element']],
      note: 'A deep, late load, then the card swings end over end round his back foot like a kiln door on its hinge while he turns a slow full circle above it, the cloak burning straight up. The fist goes to the sky at the top and he drives it down into an anvil landing that rings the chains.' },
    story_entrance: { name: 'Out of the Kiln Helm, the card that would not burn', len: L20, q: 'bar', mouthOpen: 4,
      tr: merge(poses([[0, { 'rider.crouch': 1, 'upper.rx': .5, 'head.rx': .5, 'armL.rx': -.35, 'armR.rx': -.3, 'cape.rx': .1, 'fx.dim': .45 }],
        [B(4, L20), { 'rider.crouch': 1, 'upper.rx': .5, 'head.rx': .45, 'armL.rx': -.35, 'armR.rx': -.3, 'cape.rx': .1, 'fx.dim': .2, 'fx.glow': .6 }, 's'],
        [B(5.5, L20), { 'rider.crouch': .75, 'upper.rx': .32, 'head.rx': .05, 'armL.rx': -.3, 'armR.rx': -.2, 'cape.rx': .25, 'fx.dim': 0, 'fx.glow': .9 }, 's'],
        [B(7, L20), { 'rider.crouch': .2, 'upper.rx': -.05, 'head.rx': -.12, 'armL.rx': -1.2, 'armL.rz': .3, 'cape.rx': .6, 'fx.glow': 1.3 }, 'o'],
        [B(9, L20), { 'rider.crouch': .3, 'upper.rx': .05, 'head.rx': 0, 'head.ry': .35, 'armL.rx': -1.4, 'armL.rz': .25, 'cape.rx': .5, 'lift.rx': .2, 'fx.glow': 1 }, 's'],
        [B(11, L20), { 'rider.crouch': .5, 'upper.rx': .1, 'head.rx': .08, 'head.ry': .1, 'armL.rx': -1.5, 'armL.rz': .2, 'cape.rx': .25, 'lift.py': -1, 'lift.rx': 0, 'fx.glow': .8 }, 'o'],
        [B(12, L20), { 'rider.crouch': .3, 'upper.rx': 0, 'head.rx': .02, 'armL.rx': -1.75, 'armL.rz': .15, 'cape.rx': .2, 'fx.glow': 1.5 }, 's'],
        [B(14, L20), { 'rider.crouch': .32, 'head.ry': -.85, 'head.rx': .1, 'upper.ry': -.2, 'armL.rx': -1.65, 'armL.rz': .15, 'fx.glow': 1.1 }, 's'],
        [B(15.5, L20), { 'rider.crouch': .5, 'head.ry': .05, 'upper.ry': -.45, 'armL.rx': .35, 'armL.rz': .5, 'cape.rx': .1, 'fx.glow': 1.2 }, 's'],
        [B(16, L20), { 'rider.crouch': .35, 'upper.ry': .38, 'upper.rx': .1, 'armL.rx': -1.55, 'armL.rz': .1, 'cape.rx': .5, 'fx.glow': 2 }, 'o'],
        [B(17, L20), { 'rider.crouch': .32, 'upper.ry': .32, 'armL.rx': -1.5, 'armL.rz': .12, 'cape.rx': .35, 'fx.glow': 1.3 }, 's'],
        [B(18.5, L20), { 'rider.crouch': .2, 'upper.ry': .05, 'armL.rx': -.4, 'cape.rx': .1, 'fx.glow': .4 }, 's'], [1, {}, 's']]),
        circle(7, 11, L20, 12, 1),
        { 'slab.rz': keys0([[B(4, L20), 0]].concat(rattle(B(4, L20), .1, .025).slice(1), [[B(13.5, L20), 0]], rattle(B(13.5, L20), .13, .02).slice(1), [[B(14.5, L20), 0]], rattle(B(14.5, L20), .08, .02).slice(1))) }),
      ev: [[0, 'mouth_rise'], [B(4, L20), 'mouth_open'], [B(5.5, L20), 'mouth_out'], [B(7, L20), 'element'], [B(11, L20), 'land', 'heavy'], [B(14, L20), 'glyph'], [B(16, L20), 'summon', 'Ember Wyvern'], [B(16, L20), 'element']],
      line: 'I pulled one card out of that fire. Something else in there is still asleep.',
      note: 'The kiln-door helm opens on the fourth beat: he is kneeling inside it, head bowed, and the chains on his back rattle as the light hits them. He rises head first, the cloak catching fire, and rides one slow heavy circle round to face you. He holds the burning fist up (the hand that pulled the card out of the fire), looks back at the sealed card as it shudders, then winds up and punches the Ember Wyvern out of the air on beat sixteen.' },
    select_pose: { name: 'Picked: the fist and the seal', len: 8, loop: true, q: 'bar',
      tr: { 'lift.py': osc(.6, 2, 0), 'rider.crouch': { k: [[0, .25]], o: [[-.05, 8, 0, 2]] }, 'upper.ry': { k: [[0, .3]], o: [[.04, 1, 0]] }, 'upper.rx': .06,
        'head.ry': { k: [[0, .3]], o: [[.08, 1, .2]] }, 'head.rx': .1, 'armL.rx': { k: [[0, -2.05]], o: [[.03, 2, .2]] }, 'armL.rz': .32, 'armR.rz': -.1, 'armR.rx': .15,
        'cape.rx': { k: [[0, .1]], o: [[.1, 2, 0]] }, 'cape.rz': osc(.07, 2, .25), 'slab.rz': [[0, 0]].concat(rattle(0, .07).slice(1), rattle(.5, .07), [[1, 0]]),
        'fx.glow': { k: [[0, .7]], o: [[.4, 2, 0]] } },
      note: 'Three-quarter to you, the burning fist held up before the visor and swelling on each bar, the cloak burning behind, the chained card rattling twice a loop.' },
    summon_in: { name: 'Punches the summon out', len: 2, q: 'beat',
      tr: poses([[0, {}], [.25, { 'armL.rx': .5, 'armL.rz': .35, 'upper.ry': -.45, 'head.ry': .2, 'rider.crouch': .45, 'fx.glow': .6 }, 's'],
        [.5, { 'armL.rx': -1.55, 'armL.rz': .1, 'upper.ry': .4, 'head.ry': .05, 'rider.crouch': .3, 'cape.rx': .3, 'fx.glow': 2 }, 'o'],
        [.65, { 'armL.rx': -1.5, 'armL.rz': .12, 'upper.ry': .35, 'rider.crouch': .32, 'cape.rx': .2, 'fx.glow': 1.4 }, 's'], [1, {}, 's']]),
      ev: [[.5, 'summon'], [.5, 'element']], note: 'The fist cocks back past the hip, the shoulders wind, and a straight heavy punch on the beat throws the summon out of the fire in his hand.' },
    victory: { name: 'The kiln door shuts', len: 8, q: 'bar',
      tr: merge(poses([[0, {}], [B(1, 8), { 'rider.crouch': .65, 'upper.rx': .25, 'head.rx': .2 }, 'i'],
        [B(2, 8), { 'rider.crouch': -.1, 'rider.py': 1, 'armL.rz': 2.85, 'armL.rx': -.3, 'head.rx': -.35, 'upper.rx': -.08, 'lift.py': 1.5, 'cape.rx': .6, 'fx.glow': 2 }, 'o'],
        [B(4, 8), { 'rider.crouch': 0, 'rider.py': .8, 'armL.rz': 2.8, 'armL.rx': -.35, 'head.rx': -.3, 'lift.py': 2, 'cape.rx': .5, 'fx.glow': 1.6 }, 's'],
        [B(6, 8), { 'rider.crouch': .3, 'armL.rz': -.45, 'armL.rx': -1.35, 'head.rx': .2, 'upper.rx': .1, 'lift.py': .5, 'cape.rx': .15, 'fx.glow': 1 }, 'i'],
        [B(7, 8), { 'rider.crouch': .28, 'armL.rz': -.45, 'armL.rx': -1.35, 'head.rx': .22, 'upper.rx': .1, 'fx.glow': .6 }, 's'], [1, {}, 's']]),
        { 'demo.ry': [[0, 0], [B(2, 8), 0], [B(5.5, 8), -TAU, 'x'], [1, -TAU]], 'slab.rz': keys0([[B(6, 8), 0]].concat(rattle(B(6, 8), .1, .03).slice(1))) }),
      ev: [[B(2, 8), 'victory'], [B(2, 8), 'element'], [B(6, 8), 'land', 'heavy']], note: 'He rises (he does not jump) with the burning fist straight up, and turns one slow full circle with it raised. Then the fist comes down onto his chest plate like a kiln door shutting, the head bows, and the chains rattle once.' },
    defeat: { name: 'Down on one knee, the fire going out', len: 8, q: 'bar',
      tr: merge(poses([[0, {}], [.1, { 'upper.rx': -.3, 'head.rx': -.45, 'armL.rz': .7, 'board.rx': .22, 'lift.px': -2, 'cape.rx': .3, 'fx.dim': .3 }, 'o'],
        [.3, { 'rider.crouch': 1.15, 'upper.rx': .38, 'head.rx': .6, 'armL.rx': -.7, 'armL.rz': -.1, 'armR.rx': -.2, 'board.rx': -.08, 'lift.px': -2, 'lift.py': -4, 'cape.rx': -.05, 'slab.rx': .2, 'fx.dim': .55, 'fx.trail': -1 }, 'i'],
        [.4, { 'rider.crouch': 1.05, 'upper.rx': .36, 'head.rx': .6, 'armL.rx': -.7, 'armL.rz': -.1, 'armR.rx': -.2, 'board.rx': -.04, 'lift.px': -2, 'lift.py': -3.5, 'cape.rx': 0, 'slab.rx': .12, 'fx.dim': .55, 'fx.trail': -1 }, 'o'],
        [.8, { 'rider.crouch': 1.2, 'upper.rx': .44, 'head.rx': .7, 'armL.rx': -.75, 'armL.rz': -.12, 'armR.rx': -.25, 'board.rx': 0, 'lift.px': -2, 'lift.py': -7, 'lift.rz': -.08, 'cape.rx': -.05, 'slab.rx': .2, 'fx.dim': .75, 'fx.trail': -1 }, 's'],
        [1, { 'rider.crouch': 1.2, 'upper.rx': .45, 'head.rx': .72, 'armL.rx': -.75, 'armL.rz': -.12, 'armR.rx': -.25, 'board.rx': 0, 'lift.px': -2, 'lift.py': -7.5, 'lift.rz': -.08, 'cape.rx': -.05, 'slab.rx': .2, 'fx.dim': .82, 'fx.trail': -1 }, 's']]),
        { 'slab.rz': keys0([[.86, 0]].concat(rattle(.86, .06, .03).slice(1))).slice(0, -1) }),
      ev: [[.05, 'ko'], [.1, 'defeat'], [.3, 'land', 'heavy']], note: 'Struck, he rocks back once, then drops hard to one knee on the sinking card, the burning fist planted in front of him and the cloak gone dull. The chains on the sealed card give one last rattle and go quiet. He stays on the card.' },
    meet_talk: S => ({ len: 4, loop: true, q: 'bar', name: 'Speaks from behind the visor',
      tr: { 'lift.py': osc(.3, 1, 0), 'rider.crouch': { k: [[0, .3]], o: [[-.04, 4, 0, 2]] }, 'upper.rx': .06, 'head.rx': { k: [[0, .06]], o: [[-.1, 1, 0, 2]] }, 'head.ry': osc(.05, 1, .25),
        'armL.rx': { k: [[0, -1.95]], o: [[.06, 2, .1]] }, 'armL.rz': .3, 'armR.rz': -.08, 'armR.rx': .12, 'slab.rz': rattle(0, .06), 'cape.rx': { k: [[0, .06]], o: [[.08, 2, 0]] }, 'cape.rz': osc(.05, 1, .5),
        'fx.glow': { k: [[0, .6]], o: [[.3, 2, 0]] } },
      note: 'He barely moves to speak: one slow nod of the helm on each bar, the raised fist tightening on the words, the chains answering.' }),
    hit_heavy: { name: 'Takes it on the plate', len: 1.5, q: 'now', add: true,
      tr: poses([[0, {}], [.12, { 'upper.rx': -.25, 'head.rx': -.3, 'rider.crouch': .35, 'armL.rz': .5, 'armR.rz': -.6, 'board.rx': .25, 'board.ry': .15, 'lift.px': -1.4, 'lift.rx': .15, 'slab.rx': .5, 'slab.rz': .12, 'cape.rx': .5, 'fx.dim': .45 }, 'o'],
        [.4, { 'upper.rx': .2, 'rider.crouch': .6, 'board.rx': -.12, 'board.ry': -.05, 'slab.rx': -.25, 'slab.rz': -.08, 'cape.rx': .15, 'fx.dim': .2 }, 's'],
        [.66, { 'rider.crouch': .7, 'upper.rx': .12, 'lift.py': -1, 'board.rx': .03, 'slab.rx': .08, 'slab.rz': .03 }, 'i'], [1, {}, 'e']]),
      ev: [[.05, 'hit', 'heavy'], [.66, 'land', 'heavy']], note: 'The blow barely moves him: the plate rocks, the sealed card swings out on its chains and the cloak whips, then he leans back into it and stamps the card flat.' },
    // ---- the shared moves he does his own way
    cruise: S => ({ len: 2, loop: true, q: 'beat', mood: true, name: 'Cruise, heavy',
      tr: { 'lift.py': osc(.4, 1, 0), 'lift.rx': osc(.02, 1, .25), 'rider.crouch': { k: [[0, .32]], o: [[-.07, 2, 0, 2]] }, 'upper.rx': { k: [[0, .12]], o: [[.02, 2, .06, 2]] },
        'head.rx': osc(-.03, 2, .12, 2), 'armL.rx': -.5, 'armL.rz': .12, 'armR.rz': -.1, 'armR.rx': .15, 'cape.rx': { k: [[0, .35]], o: [[.12, 2, 0], [.05, 1, .3]] }, 'cape.rz': osc(.05, 2, .4), 'slab.rz': osc(.03, 2, .3), 'fx.trail': .6 },
      note: 'Square and heavy, the fist carried low in front, the knees sinking on each beat and the burning cloak streaming behind.' }),
    ollie: S => ({ len: 1.5, unit: 'sim', q: 'now', name: 'Ollie, heavy',
      tr: poses([[0, { 'rider.crouch': .95, 'upper.rx': .2 }], [.18, { 'rider.crouch': -.1, 'rider.py': 1.2, 'board.rz': .45, 'armL.rz': .4, 'armR.rz': -.4, 'demo.py': 3 }, 'q'],
        [.38, { 'rider.py': 2.6, 'rider.crouch': .5, 'board.py': 1.6, 'board.rz': -.04, 'cape.rx': .5, 'slab.rx': .25, 'demo.py': 12 }, 'o'],
        [.62, { 'rider.py': 2, 'rider.crouch': .4, 'board.py': 1.2, 'cape.rx': .3, 'slab.rx': .1, 'demo.py': 13 }, 's'],
        [.86, { 'rider.crouch': .85, 'upper.rx': .22, 'cape.rx': .4, 'slab.rx': -.2, 'lift.py': -1, 'demo.py': 1 }, 'i'], [1, {}, 's']]),
      ev: [[.18, 'pop'], [.86, 'land']], note: 'A long, late load and a low pop: plate does not fly far. The cloak and the chained card lift behind him and slap down on the landing.' }),
    air: S => ({ len: 2, loop: true, q: 'now', name: 'In the air, a falling anvil',
      tr: { 'rider.crouch': { k: [[0, .35]], o: [[.04, 1, 0]] }, 'rider.py': { k: [[0, 1]], o: [[.3, 1, .25]] }, 'board.py': .6, 'armL.rz': .35, 'armR.rz': -.35, 'armL.rx': { k: [[0, -.5]], o: [[.05, 1, 0]] },
        'cape.rx': { k: [[0, .5]], o: [[.08, 2, 0]] }, 'slab.rx': osc(.08, 1, .2), 'slab.rz': osc(.03, 2, 0), 'head.rx': .05, 'lift.py': osc(.3, 1, 0), 'demo.py': { k: [[0, 14]], o: [[1.5, 1, 0]] }, 'fx.trail': 1 },
      note: 'He does not float: compact and square, fist forward, the burning cloak streaming straight up and the sealed card swinging on its chains.' }),
    land_heavy: S => ({ len: 1.5, unit: 'beat', q: 'now', name: 'Land, crater',
      tr: poses([[0, { 'demo.py': 10, 'cape.rx': .3 }], [.1, { 'rider.crouch': 1.15, 'upper.rx': .45, 'head.rx': .25, 'armL.rz': .5, 'armR.rz': -.6, 'armL.rx': -.6, 'lift.py': -3, 'board.rx': .06, 'board.rz': -.08, 'slab.rx': -.5, 'cape.rx': .6, 'fx.glow': 1.4 }, 'i'],
        [.3, { 'rider.crouch': 1.05, 'upper.rx': .4, 'head.rx': .2, 'armL.rz': .45, 'armR.rz': -.5, 'armL.rx': -.55, 'lift.py': -2.4, 'slab.rx': .25, 'cape.rx': .2, 'fx.glow': 1 }, 's'],
        [.6, { 'rider.crouch': .4, 'upper.rx': .12, 'lift.py': .3, 'slab.rx': -.08, 'cape.rx': .1 }, 'o'], [1, {}, 'e']]),
      ev: [[.1, 'land', 'heavy'], [.1, 'element']], note: 'He hits like an anvil: down to the deepest crouch, fist to the card, the chained card slamming his back, and he stays down a whole half beat before he rises.' }),
    stun: S => ({ len: 4, loop: true, q: 'now', name: 'Stunned, braced',
      tr: { 'board.rx': osc(.26, 4, 0), 'board.rz': osc(.14, 3, .2), 'board.ry': osc(.12, 2, .5), 'lift.py': { k: [[0, -1]], o: [[.6, 4, 0, 1]] }, 'rider.crouch': { k: [[0, .85]], o: [[.05, 4, 0]] },
        'upper.rx': { k: [[0, .2]], o: [[-.08, 4, .1]] }, 'armL.rz': { k: [[0, .7]], o: [[.12, 4, 0]] }, 'armR.rz': { k: [[0, -.7]], o: [[.12, 4, .3]] }, 'armL.rx': -.4, 'head.ry': osc(.22, 2, 0), 'head.rx': .15,
        'slab.rz': osc(.05, 8, 0), 'cape.rx': { k: [[0, .2]], o: [[.08, 4, .2]] }, 'fx.dim': .3, 'fx.trail': -.4 },
      note: 'He refuses to windmill: he plants low with his fists braced while the card bucks under him and the chains rattle without stop, shaking his head clear.' })
  }
});
})(typeof window !== 'undefined' ? window : globalThis);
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
// ---------- Motion cast: Ashmaw, the Kiln Wyrm (Ashen Orchard secret duelist, Fire). DESIGN ONLY. Parts: card trail legs torso armL armR head wingL wingR tail.
// How it moves: ancient, huge and unhurried. Every move starts in the tail and finishes in the wings. It breathes a bar in and a bar out: the
// chest swells, then the grate jaw glows and smoke rolls off the burning apples in its crown. In the air it hangs on its burnt sails and beats
// them on the beat; it lands like a kiln settling. Wings (seen on the sheets): at rest they stand half raised; lift < 0 lowers them out wide (-.5 a full spread,
// -1 the bottom of a downstroke), lift > 0 raises them behind the head (the upstroke), fold > 0 folds them back behind the body (1 = folded). Tail: it lies along the card behind it; tail.ry swings the tip round, tail.rz < 0 lifts it. Tempo 72/80/62: weight and hang.
(function (G) {
'use strict';
const M = G.DSMotion, { poses, merge, osc, TAU, PI } = M;
const B = (b, L) => b / L;
const keys0 = list => [[0, 0]].concat(list).concat([[1, 0]]);
// both wings at once: lift (tips up, +), fold (back along the body, +)
const W = (lift, fold) => ({ 'wingL.rz': lift, 'wingR.rz': -lift, 'wingL.ry': fold, 'wingR.ry': -fold });
const circle = (b0, b1, L, R, dir) => { const px = [[0, 0], [b0 / L, 0]], pz = [[0, 0], [b0 / L, 0]], ry = [[0, 0], [b0 / L, 0]], N = 12;
  for (let i = 1; i <= N; i++) { const u = i / N, s = u * u * (3 - 2 * u), th = TAU * s, t = (b0 + (b1 - b0) * u) / L;
    px.push([t, R * Math.sin(th), 'l']); pz.push([t, dir * R * (1 - Math.cos(th)), 'l']); ry.push([t, -dir * th, 'l']); }
  px.push([1, 0]); pz.push([1, 0]); ry.push([1, -dir * TAU]); return { 'demo.px': px, 'demo.pz': pz, 'demo.ry': ry }; };
const L24 = 24;
M.cast('ashmaw', {
  name: 'Ashmaw', about: 'Ancient, huge and unhurried: every move starts in the tail and ends in the wings. A bar in, a bar out; hangs on burnt sails, lands like a kiln settling.',
  style: { w: .9, snap: .3, float: .75, flair: .45, bounce: .2, lean: .8, tuck: .3, arms: 'tight', spin: 1, el: 'Fire', glow: 0xff6a1a, accent: 0x1a1410 },
  clips: {
    idle: S => ({ len: 4, loop: true, q: 'bar', mood: true, name: 'Coiled, breathing slow',
      tr: { 'lift.py': osc(.4, 1, 0), 'lift.rx': osc(.015, 1, .25), 'rider.crouch': { k: [[0, .45]], o: [[-.06, 1, 0]] }, 'upper.rx': { k: [[0, .2]], o: [[-.04, 1, 0]] },
        'torso.sx': osc(.035, 1, 0), 'torso.sz': osc(.035, 1, 0), 'torso.sy': osc(.012, 1, 0),
        'head.rx': { k: [[0, -.1]], o: [[.04, 1, 0], [.015, 4, .1, 2]] }, 'head.ry': osc(.08, 1, .3),
        'wingL.ry': { k: [[0, 1]], o: [[-.08, 1, 0]] }, 'wingR.ry': { k: [[0, -1]], o: [[.08, 1, 0]] }, 'wingL.rz': { k: [[0, -.3]], o: [[.11, 1, 0]] }, 'wingR.rz': { k: [[0, .3]], o: [[-.11, 1, 0]] },
        'tail.ry': { k: [[0, .3]], o: [[.15, 1, .4]] }, 'tail.rz': { k: [[0, .04]], o: [[-.03, 2, .2]] },
        'armL.rx': -.45, 'armR.rx': -.45, 'armL.rz': -.05, 'armR.rz': .05, 'fx.glow': { k: [[0, .45]], o: [[-.45, 1, 0]] } },
      note: 'Coiled low on its card, tail curled round, wings folded. It breathes once a bar: the chest swells and lifts on the in-breath, and on the out-breath the head sinks and the grate jaw glows.' }),
    fidget_a: { name: 'Shakes the ash from its crown', len: 8, q: 'bar',
      tr: merge(poses([[0, {}], [B(1, 8), { 'head.rx': .35, 'head.rz': .2, 'upper.rx': .2, 'rider.crouch': .3 }, 's'],
        [B(2, 8), { 'head.rx': .3, 'head.rz': .3, 'head.ry': -.15, 'upper.rx': .18, 'rider.crouch': .3, 'wingL.rz': .1, 'wingR.rz': -.1 }, 'o'],
        [B(2.5, 8), { 'head.rx': .3, 'head.rz': -.3, 'head.ry': .2, 'upper.rx': .18, 'upper.ry': .08, 'rider.crouch': .3, 'wingL.rz': -.1, 'wingR.rz': .1 }, 's'],
        [B(3, 8), { 'head.rx': .28, 'head.rz': .28, 'head.ry': -.18, 'upper.rx': .18, 'upper.ry': -.08, 'rider.crouch': .3, 'wingL.rz': .12, 'wingR.rz': -.12 }, 's'],
        [B(3.5, 8), { 'head.rx': .25, 'head.rz': -.22, 'head.ry': .15, 'upper.rx': .16, 'upper.ry': .05, 'rider.crouch': .3, 'wingL.rz': -.08, 'wingR.rz': .08 }, 's'],
        [B(4, 8), { 'head.rx': -.25, 'head.rz': .05, 'upper.rx': -.05, 'rider.crouch': .1 }, 'o'],
        [B(5, 8), { 'head.rx': .12, 'upper.rx': .08, 'rider.crouch': .2, 'torso.sx': -.03, 'fx.glow': 1.4 }, 'o'],
        [B(6, 8), { 'head.rx': -.05, 'upper.rx': .02, 'rider.crouch': .15, 'fx.glow': .5 }, 's'], [1, {}, 's']]),
        { 'tail.ry': keys0([[B(3.5, 8), 0], [B(4.5, 8), .55], [B(5.5, 8), -.25], [B(6.5, 8), .1], [B(7.5, 8), 0]]) }),
      ev: [[B(4, 8), 'element'], [B(5, 8), 'taunt']], note: 'It lowers its head and shakes it like a horse, side to side on the half beats, until the ash and embers fall out of the charred branches of its crown; then it lifts its head, snorts, and the grate jaw flares. The tail flicks after.' },
    fidget_b: { name: 'Unfurls the burnt sails', len: 8, q: 'bar',
      tr: merge(poses([[0, {}], [B(1, 8), Object.assign({ 'rider.crouch': .4, 'upper.rx': .2, 'head.rx': .2 }, W(-.3, 1.1)), 's'],
        [B(3, 8), Object.assign({ 'rider.crouch': -.05, 'upper.rx': -.2, 'head.rx': -.35, 'torso.sx': .04, 'fx.glow': .8 }, W(-.55, -.1)), 's'],
        [B(4.5, 8), Object.assign({ 'rider.crouch': 0, 'upper.rx': -.18, 'head.rx': -.3, 'torso.sx': .05, 'fx.glow': .9 }, W(.35, -.15)), 's'],
        [B(5, 8), Object.assign({ 'rider.crouch': .35, 'upper.rx': .05, 'head.rx': -.1, 'lift.py': 2.5, 'fx.glow': 1 }, W(-1, -.1)), 'i'],
        [B(5.75, 8), Object.assign({ 'rider.crouch': .2, 'upper.rx': 0, 'head.rx': -.05, 'lift.py': 1.2 }, W(-.45, 0)), 's'],
        [B(6.75, 8), Object.assign({ 'rider.crouch': .3, 'upper.rx': .12, 'head.rx': .1 }, W(-.3, .9)), 's'], [1, {}, 's']]),
        { 'tail.ry': keys0([[B(5, 8), 0], [B(6, 8), .4], [B(7, 8), -.15], [B(7.6, 8), 0]]), 'tail.rz': keys0([[B(1, 8), .1], [B(3, 8), -.15], [B(5, 8), .1], [B(6, 8), 0]]) }),
      note: 'It gathers its wings in tight, then slowly unfurls the burnt sails wide and high over two beats, chest out and head up, holes and burning edges and all. One great slow beat lifts the card a little; then it shudders and folds them away, the tail sweeping after.' },
    taunt: { name: 'Kiln breath', len: 2, q: 'beat',
      tr: merge(poses([[0, {}], [.25, Object.assign({ 'upper.rx': -.3, 'head.rx': -.45, 'rider.crouch': -.1, 'torso.sx': .06, 'torso.sz': .06, 'fx.glow': .3 }, W(.3, 0)), 'i'],
        [.5, Object.assign({ 'head.rx': .25, 'upper.rx': .3, 'rider.crouch': .45, 'torso.sx': -.03, 'fx.glow': 2 }, W(0, -.6)), 'o'],
        [.75, Object.assign({ 'head.rx': .2, 'upper.rx': .25, 'rider.crouch': .4, 'fx.glow': 1.4 }, W(0, -.5)), 's'], [1, {}, 's']]),
        { 'tail.ry': keys0([[.4, 0], [.6, .5], [.8, -.2], [.95, 0]]) }),
      ev: [[.5, 'taunt'], [.5, 'element']], note: 'It rears back and draws in a long breath, the chest swelling; then thrusts its head down at you and breathes out through the grate, the jaw blazing, the wings mantling forward and the tail lashing.' },
    signature: { name: 'Kiln Wheel (signature: a winged Misty 540)', len: 3, unit: 'sim', q: 'now', grp: 'Specials',
      tr: merge(poses([[0, Object.assign({ 'rider.crouch': .8, 'upper.rx': .3 }, W(.2, .5))],
        [B(.5, 3), Object.assign({ 'rider.py': 3, 'rider.crouch': -.1, 'demo.py': 8, 'tail.rz': .2, 'fx.glow': .8 }, W(-1, -.1)), 'o'],
        [B(1, 3), Object.assign({ 'rider.py': 6, 'rider.crouch': .3, 'demo.py': 18, 'lift.rz': .4, 'tail.rz': -.1 }, W(.45, -.15)), 's'],
        [B(1.5, 3), Object.assign({ 'rider.py': 8, 'board.py': 3, 'rider.crouch': .6, 'armL.rx': -1.1, 'armR.rx': -.5, 'head.rx': .3, 'tail.ry': .8, 'lift.rz': .9, 'demo.py': 26, 'fx.glow': 1.8, 'fx.trail': 2 }, W(-.9, 0)), 'o'],
        [B(2, 3), Object.assign({ 'rider.py': 6, 'board.py': 2, 'rider.crouch': .45, 'armL.rx': -.6, 'head.rx': .1, 'tail.ry': -.4, 'lift.rz': .3, 'demo.py': 22, 'fx.glow': 1.4 }, W(-.5, -.1)), 's'],
        [B(2.5, 3), Object.assign({ 'rider.crouch': 1.05, 'upper.rx': .35, 'head.rx': .2, 'tail.rz': .2, 'lift.py': -2.5, 'demo.py': 0, 'fx.glow': 2 }, W(0, -.7)), 'i'],
        [B(2.75, 3), Object.assign({ 'rider.crouch': .7, 'upper.rx': .2, 'tail.rz': .1, 'lift.py': -1.5 }, W(-.2, -.3)), 'o'], [1, {}, 'e']]),
        { 'demo.ry': [[0, 0], [B(.5, 3), 0], [B(2.45, 3), PI * 3, 'x'], [1, PI * 3]] }),
      ev: [[B(.5, 3), 'pop'], [B(.55, 3), 'trick', 'Kiln Wheel'], [B(1.5, 3), 'element'], [B(2.5, 3), 'land', 'special'], [B(2.5, 3), 'element']],
      note: 'One downbeat of the wings throws it up, a second at the top tips it off its axis into a slow burning 540 with a claw on the card like a mute grab and the tail whipping round like a wheel of fire; it brakes with the wings forward and lands with the whole kiln weight.' },
    story_entrance: { name: 'Out of the Kiln Face, woken by your fire', len: L24, q: 'bar', mouthOpen: 4,
      tr: merge(poses([[0, Object.assign({ 'rider.crouch': 1, 'upper.rx': .55, 'head.rx': .6, 'armL.rx': -.5, 'armR.rx': -.5, 'tail.ry': .6, 'fx.dim': .5 }, W(-.3, 1.1))],
        [B(4, L24), Object.assign({ 'rider.crouch': 1, 'upper.rx': .55, 'head.rx': .6, 'armL.rx': -.5, 'armR.rx': -.5, 'tail.ry': .6, 'fx.dim': .3, 'fx.glow': .6 }, W(-.3, 1.1)), 's'],
        [B(5.5, L24), Object.assign({ 'rider.crouch': .95, 'upper.rx': .5, 'head.rx': .45, 'armL.rx': -.5, 'armR.rx': -.5, 'tail.ry': .55, 'torso.sx': .06, 'torso.sz': .06, 'fx.dim': .1, 'fx.glow': 1.3 }, W(-.3, 1)), 's'],
        [B(7, L24), Object.assign({ 'rider.crouch': .8, 'upper.rx': .35, 'head.rx': -.2, 'armL.rx': -.45, 'armR.rx': -.45, 'tail.ry': .4, 'fx.glow': .7 }, W(-.3, .8)), 's'],
        [B(8.5, L24), Object.assign({ 'rider.crouch': .1, 'upper.rx': -.15, 'head.rx': -.3, 'armL.rx': -.3, 'armR.rx': -.3, 'tail.ry': -.3, 'torso.sx': .05, 'fx.glow': .8 }, W(-.55, -.1)), 'o'],
        [B(9.5, L24), Object.assign({ 'rider.crouch': .3, 'upper.rx': 0, 'head.rx': -.1, 'tail.ry': -.1, 'lift.py': 4 }, W(-1, -.1)), 'i'],
        [B(11, L24), Object.assign({ 'rider.crouch': .25, 'upper.rx': .05, 'head.rx': 0, 'head.ry': .3, 'tail.ry': .3, 'lift.py': 4, 'lift.rx': .3 }, W(.35, 0)), 's'],
        [B(12, L24), Object.assign({ 'rider.crouch': .3, 'upper.rx': .05, 'head.ry': .2, 'tail.ry': .2, 'lift.py': 5, 'lift.rx': .3 }, W(-.95, 0)), 'i'],
        [B(13, L24), Object.assign({ 'rider.crouch': .25, 'head.ry': .1, 'tail.ry': -.2, 'lift.py': 4, 'lift.rx': .25 }, W(-.5, -.05)), 's'],
        [B(14, L24), Object.assign({ 'rider.crouch': .75, 'upper.rx': .3, 'head.rx': .15, 'tail.rz': .2, 'lift.py': -1.5, 'lift.rx': 0 }, W(0, -.7)), 'i'],
        [B(15, L24), Object.assign({ 'rider.crouch': .5, 'upper.rx': .45, 'head.rx': .3, 'tail.ry': .3 }, W(-.3, .5)), 's'],
        [B(15.5, L24), Object.assign({ 'rider.crouch': .5, 'upper.rx': .47, 'head.rx': .38, 'head.ry': .1, 'tail.ry': .3 }, W(-.3, .5)), 'o'],
        [B(16, L24), Object.assign({ 'rider.crouch': .5, 'upper.rx': .45, 'head.rx': .28, 'head.ry': -.08, 'tail.ry': .25 }, W(-.3, .5)), 's'],
        [B(16.5, L24), Object.assign({ 'rider.crouch': .5, 'upper.rx': .47, 'head.rx': .38, 'head.ry': .05, 'tail.ry': .2, 'fx.glow': .8 }, W(-.3, .5)), 'o'],
        [B(17, L24), Object.assign({ 'rider.crouch': 0, 'upper.rx': -.25, 'head.rx': -.4, 'torso.sx': .06, 'torso.sz': .06, 'tail.ry': -.2, 'fx.glow': 1 }, W(-.55, -.2)), 's'],
        [B(18, L24), Object.assign({ 'rider.crouch': .3, 'upper.rx': .2, 'head.rx': .25, 'torso.sx': -.02, 'tail.ry': .1, 'fx.glow': 2 }, W(-.5, -.35)), 'o'],
        [B(18.5, L24), Object.assign({ 'rider.crouch': .15, 'upper.rx': 0, 'head.rx': -.2, 'fx.glow': 1 }, W(-.55, -.2)), 's'],
        [B(19, L24), Object.assign({ 'rider.crouch': .1, 'upper.rx': -.05, 'head.rx': -.3, 'head.rz': .35, 'head.ry': .3, 'fx.glow': 1.6 }, W(-.55, -.2)), 'o'],
        [B(19.5, L24), Object.assign({ 'rider.crouch': .15, 'head.rx': -.25, 'head.rz': 0, 'head.ry': 0, 'torso.sx': .08, 'torso.sz': .08, 'fx.glow': .8 }, W(-.55, -.2)), 's'],
        [B(20, L24), Object.assign({ 'rider.crouch': .2, 'upper.rx': .1, 'head.rx': .1, 'armL.rx': -1.4, 'armL.rz': .3, 'torso.sx': -.02, 'fx.glow': 1.8 }, W(-.5, -.2)), 'o'],
        [B(20.5, L24), Object.assign({ 'rider.crouch': .1, 'upper.rx': -.15, 'head.rx': -.15, 'armL.rx': -.4, 'armR.rx': -2.0, 'armR.rz': -.3, 'tail.rz': -.2, 'fx.glow': 1 }, W(-.6, -.2)), 's'],
        [B(21, L24), Object.assign({ 'rider.crouch': .5, 'upper.rx': .35, 'head.rx': .2, 'armR.rx': -.4, 'armR.rz': -.1, 'tail.rz': .25, 'lift.py': -1, 'fx.glow': 2 }, W(-.3, -.3)), 'i'],
        [B(22.5, L24), Object.assign({ 'rider.crouch': .35, 'upper.rx': .15, 'head.rx': .05, 'fx.glow': .7 }, W(-.3, .5)), 's'], [1, {}, 's']]),
        circle(10, 14, L24, 14, 1)),
      ev: [[0, 'mouth_rise'], [B(4, L24), 'mouth_open'], [B(5.5, L24), 'mouth_out'], [B(14, L24), 'land', 'heavy'],
        [B(18, L24), 'summon', 'Grate Whelp'], [B(19, L24), 'summon', 'Cinder Apple Sprite'], [B(20, L24), 'summon', 'Kiln-Breath Skink'], [B(21, L24), 'summon', 'Charbranch Beetle'], [B(21, L24), 'element']],
      line: 'The kiln was warm and I was sleeping. You smell of the fire that woke me.',
      note: 'The soot-brick Kiln Face opens on beat four and Ashmaw is asleep inside, coiled tight under its wings. One breath glows through the grate, the head lifts, and it uncoils and opens its burnt sails; a great downbeat carries it round in a slow banked circle above the card and it lands heavy in front of you. Head low, it sniffs at you on the half beats while it speaks. Then it rears, and calls its four, one a beat: the Grate Whelp breathed out through the grate, the Cinder Apple Sprite tossed from its burning crown, the Kiln-Breath Skink drawn in with a beckoning claw, and the Charbranch Beetle struck down out of the air with the other claw.' },
    select_pose: { name: 'Picked: rearing, sails half spread', len: 8, loop: true, q: 'bar',
      tr: { 'lift.py': osc(.7, 2, 0), 'rider.crouch': { k: [[0, .15]], o: [[-.04, 8, 0, 2]] }, 'upper.ry': { k: [[0, .3]], o: [[.04, 1, 0]] }, 'upper.rx': -.08,
        'head.ry': { k: [[0, .3]], o: [[.08, 1, .2]] }, 'head.rx': { k: [[0, -.05]], o: [[.04, 2, 0]] }, 'torso.sx': osc(.03, 2, 0), 'torso.sz': osc(.03, 2, 0),
        'wingL.rz': { k: [[0, -.4]], o: [[.11, 2, 0]] }, 'wingR.rz': { k: [[0, .4]], o: [[-.11, 2, 0]] }, 'wingL.ry': -.1, 'wingR.ry': .1,
        'tail.ry': osc(.25, 2, .3), 'tail.rz': { k: [[0, -.05]], o: [[.04, 2, .5]] }, 'armL.rx': -.6, 'armL.rz': .2, 'armR.rx': -.3,
        'fx.glow': { k: [[0, .5]], o: [[-.4, 2, 0]] } },
      note: 'Rearing three-quarter to you with the burnt sails half spread and lifting with each slow breath, one claw raised, the tail sweeping and the jaw glowing on every out-breath.' },
    summon_in: { name: 'Breathes the summon out', len: 2, q: 'beat',
      tr: merge(poses([[0, {}], [.25, Object.assign({ 'upper.rx': -.25, 'head.rx': -.4, 'torso.sx': .06, 'torso.sz': .06, 'rider.crouch': .1, 'fx.glow': .6 }, W(.4, 0)), 's'],
        [.5, Object.assign({ 'head.rx': .3, 'upper.rx': .25, 'rider.crouch': .4, 'torso.sx': -.02, 'fx.glow': 2 }, W(0, -.6)), 'o'],
        [.7, Object.assign({ 'head.rx': .2, 'upper.rx': .2, 'rider.crouch': .35, 'fx.glow': 1 }, W(-.1, -.45)), 's'], [1, {}, 's']]),
        { 'tail.ry': keys0([[.4, 0], [.6, .4], [.85, -.1], [.98, 0]]) }),
      ev: [[.5, 'summon'], [.5, 'element']], note: 'It rears and draws a breath, then breathes the summon out through its grate jaw on the beat, wings mantling and tail sweeping.' },
    victory: { name: 'Roars to the kiln sky', len: 8, q: 'bar',
      tr: merge(poses([[0, {}], [B(1, 8), Object.assign({ 'rider.crouch': .7, 'upper.rx': .3, 'head.rx': .2 }, W(-.3, .9)), 'i'],
        [B(2, 8), Object.assign({ 'rider.crouch': -.15, 'upper.rx': -.35, 'head.rx': -.6, 'rider.py': 1.5, 'lift.py': 3, 'torso.sx': .06, 'torso.sz': .06, 'fx.glow': 2 }, W(.3, -.2)), 'o'],
        [B(3, 8), Object.assign({ 'rider.crouch': .2, 'upper.rx': -.2, 'head.rx': -.45, 'rider.py': 1, 'lift.py': 6, 'fx.glow': 1.5 }, W(-1, -.1)), 'i'],
        [B(4, 8), Object.assign({ 'rider.crouch': .1, 'upper.rx': -.15, 'head.rx': -.3, 'rider.py': .8, 'lift.py': 5.5, 'fx.glow': 1.2 }, W(-.5, -.1)), 's'],
        [B(6, 8), Object.assign({ 'rider.crouch': .35, 'upper.rx': .15, 'head.rx': .3, 'lift.py': 1.5, 'fx.glow': .8 }, W(-.3, .7)), 's'],
        [B(7, 8), Object.assign({ 'rider.crouch': .3, 'upper.rx': .12, 'head.rx': .25, 'lift.py': .5, 'fx.glow': .5 }, W(-.3, .7)), 's'], [1, {}, 's']]),
        { 'demo.ry': [[0, 0], [B(3, 8), 0], [B(7, 8), TAU, 'x'], [1, TAU]], 'tail.ry': keys0([[B(2, 8), -.4], [B(4, 8), .4], [B(6, 8), -.2], [B(7.5, 8), 0]]) }),
      ev: [[B(2, 8), 'victory'], [B(2, 8), 'element']], note: 'It gathers, then rears and roars at the sky with the burnt sails fully open; one massive downbeat lifts the card, it glides a slow full turn, and settles with the wings folding and its head lowered in a slow nod.' },
    defeat: { name: 'The fire goes out of it', len: 8, q: 'bar',
      tr: merge(poses([[0, {}], [.1, Object.assign({ 'upper.rx': -.3, 'head.rx': -.5, 'board.rx': .2, 'lift.px': -2, 'fx.dim': .3 }, W(.4, 0)), 'o'],
        [.3, Object.assign({ 'rider.crouch': 1.15, 'upper.rx': .5, 'head.rx': .65, 'armL.rx': -.7, 'armR.rx': -.7, 'tail.ry': .6, 'board.rx': -.06, 'lift.px': -2, 'lift.py': -4, 'fx.dim': .55, 'fx.trail': -1 }, W(-1.05, .3)), 'i'],
        [.8, Object.assign({ 'rider.crouch': 1.2, 'upper.rx': .55, 'head.rx': .75, 'armL.rx': -.75, 'armR.rx': -.75, 'tail.ry': .65, 'board.rx': 0, 'lift.px': -2, 'lift.py': -7, 'lift.rz': -.06, 'fx.dim': .75, 'fx.trail': -1 }, W(-1.15, .35)), 's'],
        [1, Object.assign({ 'rider.crouch': 1.2, 'upper.rx': .56, 'head.rx': .78, 'armL.rx': -.75, 'armR.rx': -.75, 'tail.ry': .65, 'board.rx': 0, 'lift.px': -2, 'lift.py': -7.5, 'lift.rz': -.06, 'fx.dim': .82, 'fx.trail': -1 }, W(-1.15, .35)), 's']]),
        { 'torso.sx': [[0, 0], [.85, 0], [.9, .05], [.97, -.01], [1, -.02]], 'torso.sz': [[0, 0], [.85, 0], [.9, .05], [.97, -.01], [1, -.02]] }),
      ev: [[.05, 'ko'], [.1, 'defeat']], note: 'Struck, its head goes back and the wings flare; then it coils down onto the sinking card with the burnt sails draped over it like a dropped tarpaulin, lays its head down and lets out one last slow breath as the jaw goes dark. It stays on the card.' },
    meet_talk: S => ({ len: 4, loop: true, q: 'bar', name: 'Speaks through the grate',
      tr: { 'lift.py': osc(.35, 1, 0), 'rider.crouch': { k: [[0, .35]], o: [[-.03, 4, 0, 2]] }, 'upper.rx': .15, 'head.rx': { k: [[0, .05]], o: [[.06, 2, 0]] }, 'head.ry': osc(.1, 1, 0),
        'torso.sx': osc(.025, 1, 0), 'wingL.rz': { k: [[0, -.3]], o: [[.09, 1, 0]] }, 'wingR.rz': { k: [[0, .3]], o: [[-.09, 1, 0]] }, 'wingL.ry': .8, 'wingR.ry': -.8,
        'tail.ry': osc(.2, 1, .3), 'armL.rx': -.45, 'armR.rx': -.45, 'fx.glow': { k: [[0, .5]], o: [[.4, 4, 0, 1]] } },
      note: 'It speaks slowly, head swaying low, and the grate jaw glows on every word; the wings shift on its back and the tail sweeps the card.' }),
    hit_heavy: { name: 'Shields with a wing', len: 1.5, q: 'now', add: true,
      tr: poses([[0, {}], [.12, Object.assign({ 'upper.rx': -.35, 'head.rx': -.35, 'head.ry': .3, 'rider.crouch': .45, 'tail.ry': .6, 'board.rx': .3, 'board.ry': .25, 'lift.px': -1.8, 'lift.rx': .2, 'fx.dim': .45 }, W(.1, -.85)), 'o'],
        [.4, Object.assign({ 'upper.rx': .15, 'rider.crouch': .6, 'tail.ry': -.4, 'board.rx': -.15, 'board.ry': -.05, 'fx.dim': .2 }, W(0, -.4)), 's'],
        [.66, { 'rider.crouch': .3, 'tail.ry': .15, 'board.rx': .05, 'head.rx': .15, 'fx.glow': .8 }, 's'], [1, {}, 'e']]),
      ev: [[.05, 'hit', 'heavy']], note: 'It flinches and throws the burnt sails forward round itself like a shield, the tail lashing; then it lowers them and glares, jaw smouldering.' },
    // ---- the shared moves it does its own way
    cruise: S => ({ len: 2, loop: true, q: 'beat', mood: true, name: 'Cruise, gliding low',
      tr: { 'lift.py': osc(.5, 1, 0), 'lift.rx': osc(.03, 1, .25), 'rider.crouch': { k: [[0, .4]], o: [[-.05, 2, 0, 2]] }, 'upper.rx': .2, 'head.rx': -.1,
        'wingL.ry': .7, 'wingR.ry': -.7, 'wingL.rz': { k: [[0, -.4]], o: [[.1, 1, 0]] }, 'wingR.rz': { k: [[0, .4]], o: [[-.1, 1, 0]] },
        'tail.ry': osc(.15, 1, 0), 'tail.rz': osc(-.04, 2, .25), 'armL.rx': -.4, 'armR.rx': -.4, 'torso.sx': osc(.02, 1, 0), 'fx.trail': .6 },
      note: 'Low and long, wings half tucked like a gliding hawk, the tail swaying behind it like a snake on every bar.' }),
    ollie: S => ({ len: 1.5, unit: 'sim', q: 'now', name: 'Ollie on a wing beat',
      tr: poses([[0, Object.assign({ 'rider.crouch': .85, 'upper.rx': .25 }, W(.3, 0))], [.15, Object.assign({ 'rider.crouch': -.1, 'rider.py': 1.5, 'board.rz': .45, 'tail.rz': .2, 'demo.py': 5 }, W(-1, 0)), 'q'],
        [.38, Object.assign({ 'rider.py': 3.6, 'rider.crouch': .4, 'board.py': 2, 'board.rz': -.05, 'demo.py': 18 }, W(.35, 0)), 'o'],
        [.62, Object.assign({ 'rider.py': 3, 'rider.crouch': .35, 'board.py': 1.6, 'demo.py': 20 }, W(-.5, 0)), 's'],
        [.86, Object.assign({ 'rider.crouch': .85, 'upper.rx': .3, 'demo.py': 2 }, W(-.7, 0)), 'i'], [1, {}, 's']]),
      ev: [[.15, 'pop'], [.86, 'land']], note: 'The pop comes with a downbeat of the wings, so it rises higher than anything that heavy should and hangs; the tail kicks the card up.' }),
    air: S => ({ len: 2, loop: true, q: 'now', name: 'In the air, wing beats',
      tr: { 'rider.crouch': .3, 'rider.py': 1, 'board.py': .8, 'wingL.rz': { k: [[0, -.35]], o: [[.55, 2, 0]] }, 'wingR.rz': { k: [[0, .35]], o: [[-.55, 2, 0]] },
        'wingL.ry': osc(-.15, 2, .25), 'wingR.ry': osc(.15, 2, .25), 'lift.py': osc(.9, 2, .75), 'tail.ry': osc(.2, 1, 0), 'tail.rz': -.1, 'head.rx': -.15,
        'armL.rx': -.6, 'armR.rx': -.6, 'demo.py': { k: [[0, 20]], o: [[2, 2, .75]] } },
      note: 'It beats its burnt sails once on every beat and rises a little after each downstroke, the tail streaming and steering.' }),
    land: S => ({ len: 1, unit: 'beat', q: 'now', name: 'Land, wings braking',
      tr: poses([[0, Object.assign({ 'demo.py': 3 }, W(.3, 0))], [.12, Object.assign({ 'rider.crouch': .8, 'upper.rx': .25, 'tail.rz': .12, 'lift.py': -1.4 }, W(-.9, 0)), 'i'],
        [.45, Object.assign({ 'rider.crouch': .25, 'upper.rx': .08 }, W(-.4, 0)), 'o'], [1, {}, 'e']]),
      ev: [[.12, 'land', 'light']], note: 'The wings brake down and the tail touches first; then the weight comes on and it settles.' }),
    land_heavy: S => ({ len: 1.5, unit: 'beat', q: 'now', name: 'Land, a kiln settling',
      tr: poses([[0, Object.assign({ 'demo.py': 10 }, W(.4, 0))], [.12, Object.assign({ 'rider.crouch': 1.1, 'upper.rx': .45, 'head.rx': .25, 'tail.rz': .25, 'lift.py': -2.8, 'board.rz': -.08, 'fx.glow': 1.2 }, W(-.6, -.6)), 'i'],
        [.35, Object.assign({ 'rider.crouch': 1, 'upper.rx': .4, 'head.rx': .2, 'tail.rz': .15, 'lift.py': -2.2 }, W(-.5, -.5)), 's'],
        [.65, Object.assign({ 'rider.crouch': .35, 'upper.rx': .1, 'lift.py': .4 }, W(-.2, 0)), 'o'], [1, {}, 'e']]),
      ev: [[.12, 'land', 'heavy'], [.12, 'element']], note: 'It comes down with the wings thrown forward to brake and the tail slamming the card; the whole weight sinks and stays down, smoking, before it rises.' })
  }
});
})(typeof window !== 'undefined' ? window : globalThis);
// ---------- Motion cast: Ilse, Frost Twin (Frostbound Archive, Ice; the map's first rival). DESIGN ONLY. Parts: card trail legs twin.
// Her whole body is the one `legs` part (no separate arms or head): it leans from the ankles (legs.rx toward the toes, legs.rz along the card),
// turns (legs.ry) and squashes or stretches (legs.sy, her knees). Its pivot sits at the card's centre while she stands 3.4 blocks toward the
// nose, so every clip here runs through pin(), which adds the shift that keeps her turning and leaning about her own feet.
// `twin` is the thing that came out of the Archive ice: her shape in ice, 0.9 her size, riding behind her (-x) with a blade of ice. It pivots at
// its own feet. It moves like her, a half beat late; once in a while it moves first. When they turn to look, they turn at the same moment.
// How she moves: still and exact, like ice holding a breath. No wasted motion, a small cold lean instead of a gesture. The double is the one
// who swings the blade. Tempo 76/88/66: slow, so the echo has room to be heard.
// The shared moves are written for a rider with arms and a head; Ilse's versions of all of them are made from the base moves by fromBase(),
// which turns the knees into her squash, the torso and head into her lean and turn, and gives the twin the same move a half beat behind.
(function (G) {
'use strict';
const M = G.DSMotion, { poses, merge, osc, TAU, PI } = M;
const seq = list => { const tr = poses(list, { keep: true }), last = list[list.length - 1][1]; for (const c in tr) if (!(c in last)) tr[c][tr[c].length - 1][1] = 0; return tr; };
const fnk = (f, n) => { n = n || 96; const k = []; for (let i = 0; i <= n; i++) k.push([i / n, f(i / n), 'l']); return k; };
const bump = (t, a, b) => t <= a || t >= b ? 0 : Math.sin(PI * (t - a) / (b - a));
const ramp = (t, a, b) => t <= a ? 0 : t >= b ? 1 : (t - a) / (b - a);
const ss = u => u * u * u * (u * (u * 6 - 15) + 10);
const val = (tr, ch, t) => tr[ch] == null ? 0 : M.at(tr[ch], t, 1);
// a spin that ends a whole turn round, stepped back to 0 at the end (the same pose, so nothing unwinds in the blend)
const turn = (t0, t1, r, e) => [[0, 0], [t0, 0], [t1, r, e || 'x'], [Math.min(1, t1 + .004), 0, 'h']];
const CX = 3.4, D = .9 * 37;   // her centre off the legs pivot; the double's height in blocks
// keep her turning about her own feet: the legs part pivots at the card's centre (Euler XYZ, so v = Rx(Ry(Rz c)) and the shift is c - v)
function pin(c) {
  const tr = c.tr; if (!['legs.rx', 'legs.ry', 'legs.rz'].some(k => k in tr)) return c;
  const n = Math.max(64, Math.round((c.len || 2) * 32)), px = [], py = [], pz = [];
  for (let i = 0; i <= n; i++) { const t = i / n, ax = val(tr, 'legs.rx', t), ay = val(tr, 'legs.ry', t), az = val(tr, 'legs.rz', t);
    const x1 = CX * Math.cos(az), y1 = CX * Math.sin(az), x2 = x1 * Math.cos(ay), z2 = -x1 * Math.sin(ay), y3 = y1 * Math.cos(ax) - z2 * Math.sin(ax), z3 = y1 * Math.sin(ax) + z2 * Math.cos(ax);
    px.push([t, CX - x2 + val(tr, 'legs.px', t), 'l']); py.push([t, -y3 + val(tr, 'legs.py', t), 'l']); pz.push([t, -z3 + val(tr, 'legs.pz', t), 'l']); }
  tr['legs.px'] = px; tr['legs.py'] = py; tr['legs.pz'] = pz; return c;
}
// Ilse's version of a shared move: the knees become her squash, the torso and head her lean and turn, the arms reaching up a little stretch.
// The twin gets the same body move half a beat behind (a loop wraps round; a one-shot catches up by the end so it still ends at rest).
function fromBase(base) {
  if (!base) return null; const tr = base.tr || {}, L = base.len || 2, n = Math.max(64, Math.round(L * 32)), out = {};
  for (const ch in tr) { const tg = ch.slice(0, ch.indexOf('.')); if (/^(lift|board|demo|fx)$/.test(tg) || (tg === 'rider' && ch !== 'rider.crouch')) out[ch] = tr[ch]; }
  const body = t => { const cr = val(tr, 'rider.crouch', t), sp = Math.max(0, Math.min(6, val(tr, 'armL.rz', t) - val(tr, 'armR.rz', t)));
    return { rx: .5 * (val(tr, 'torso.rx', t) + val(tr, 'upper.rx', t)) + .15 * val(tr, 'head.rx', t) + .12 * cr,
      rz: Math.max(-.35, Math.min(.35, .55 * (val(tr, 'torso.rz', t) + val(tr, 'upper.rz', t)))),
      ry: .5 * (val(tr, 'torso.ry', t) + val(tr, 'upper.ry', t)) + .25 * val(tr, 'head.ry', t), sy: -.14 * cr + .012 * sp }; };
  const dl = base.loop ? Math.min(.25, .5 / L) : Math.min(.28, .5 / L), lag = base.loop ? (t => (((t - dl) % 1) + 1) % 1) : (t => t - dl * Math.sin(PI * t));
  const A = [], B = []; for (let i = 0; i <= n; i++) { const t = i / n; A.push(body(t)); B.push(body(lag(t))); }
  for (const ax of ['rx', 'rz', 'ry', 'sy']) { if (A.every(p => Math.abs(p[ax]) < 1e-4)) continue;
    out['legs.' + ax] = A.map((p, i) => [i / n, p[ax], 'l']); out['twin.' + ax] = B.map((p, i) => [i / n, p[ax] * (ax === 'ry' ? 1 : .9), 'l']); }
  let bal = null; if (base.bal) { const g = base.bal['upper.rx'] || 0; bal = { 'legs.rx': .5 * g, 'twin.rx': .4 * g }; if (base.bal['lift.rx']) bal['lift.rx'] = base.bal['lift.rx']; }
  return pin(Object.assign({}, base, { tr: out, bal, note: (base.note || '') + ' Her ice double does the same a half beat behind her.' }));
}
// the double vaulting over her (or her over it): u 0..1 across the swap; the one going over rises fast and comes down late so it clears the head
const over = u => u <= 0 || u >= 1 ? 0 : Math.pow(Math.sin(PI * u), .45);
const across = u => ss(ramp(u, .14, .86));

const own = {
  idle: S => pin({ len: 4, loop: true, q: 'bar', mood: true, name: 'Back to back on the card',
    tr: { 'lift.py': osc(.6, 1, 0), 'lift.rx': osc(.02, 1, .25),
      'legs.sy': osc(.022, 4, 0, 2), 'twin.sy': osc(.022, 4, .5, 2), 'legs.rx': { k: [[0, .04]], o: [[.012, 4, .1, 2]] }, 'twin.rx': { k: [[0, .03]], o: [[.012, 4, .6, 2]] },
      'twin.py': osc(.45, 2, .25), 'legs.rz': osc(.015, 1, .8), 'twin.rz': osc(.03, 1, .3),
      'legs.ry': [[0, .3], [.44, .3], [.5, 0, 'o'], [.8, 0], [1, .3, 's']], 'twin.ry': [[0, -.5], [.44, -.5], [.5, -.05, 'o'], [.8, -.05], [1, -.5, 's']] },
    note: 'Back to back: Ilse watches the road ahead and the ice double watches the road behind, breathing on alternate half beats. On beat three they both turn to you at the same moment, hold a beat, and turn away again.' }),
  fidget_a: S => { const L = 8, b = n => n / L;
    return pin({ name: 'She cannot finish the sentence', len: L, q: 'bar',
      tr: merge(seq([[0, {}], [b(1.5), { 'legs.ry': -.6, 'twin.ry': .7, 'legs.rx': .03 }, 'x'],
        [b(2.5), { 'legs.rz': .12, 'legs.rx': .08, 'legs.sy': .03 }, 's'], [b(3), { 'legs.rx': .02 }, 's'], [b(3.5), { 'legs.rx': .1 }, 's'],
        [b(4), { 'legs.rz': .03, 'legs.rx': .02, 'legs.sy': -.02, 'twin.rz': -.15, 'twin.sy': .04, 'fx.glow': 1 }, 'o'],
        [b(4.5), { 'twin.rx': .14 }, 's'], [b(5), { 'twin.rx': -.04 }, 's'], [b(5.5), { 'twin.rx': .14 }, 's'],
        [b(6), { 'twin.rx': 0, 'twin.rz': -.06, 'legs.rx': .13, 'legs.sy': -.04, 'fx.glow': .2 }, 's'], [b(6.75), {}, 's'],
        [b(7), { 'legs.ry': 0, 'twin.ry': 0, 'legs.rx': 0, 'legs.rz': 0, 'twin.rz': 0, 'legs.sy': 0, 'twin.sy': 0, 'fx.glow': 0 }, 'o'], [1, {}, 's']]),
        { 'twin.py': fnk(t => 1.2 * bump(t, b(3.5), b(6.5))) }),
      ev: [[b(4), 'glyph']], note: 'They turn to face each other. Ilse leans in and starts to say something, two small nods, and stops. The double leans in and finishes it for her, glowing, nodding the words out. She lowers her head. On beat seven they both snap back to face front at the same instant.' }); },
  fidget_b: S => { const L = 8, b = n => n / L;
    return pin({ name: 'Reads it from the end', len: L, q: 'bar',
      tr: merge(seq([[0, {}], [b(1), { 'legs.sy': -.07, 'legs.rx': .06, 'twin.sy': .05 }, 's'], [b(2), { 'legs.sy': .04, 'legs.rx': 0, 'twin.sy': -.08, 'twin.rx': .06 }, 's'],
        [b(2.5), { 'legs.sy': 0, 'twin.sy': 0, 'twin.rx': 0 }, 's'], [b(3.5), { 'legs.ry': PI, 'twin.ry': -PI, 'fx.glow': .6 }, 'x'], [b(4.5), { 'fx.glow': .9 }, 's'],
        [b(6), { 'legs.ry': 0, 'twin.ry': 0, 'fx.glow': 1.6, 'legs.sy': .03, 'twin.sy': .03 }, 'x'], [b(6.5), { 'fx.glow': .6, 'legs.sy': 0, 'twin.sy': 0 }, 's'], [1, {}, 's']]),
        { 'twin.py': fnk(t => 2.2 * bump(t, b(.2), b(1.8)) + .8 * bump(t, b(3), b(6))), 'lift.py': fnk(t => .5 * Math.sin(t * TAU * 2)) }),
      ev: [[b(6), 'element']], note: 'A seesaw: she sinks as the double rises, then the other way. Then they turn mirrored half turns, Ilse one way and the double the other, and stand with their backs to you for a beat, as if the room reads from the end. They turn back the way they came and face you together as the frost flares.' }); },
  taunt: S => pin({ name: 'Not this one', len: 2, q: 'beat',
    tr: seq([[0, {}], [.25, { 'twin.pz': 3, 'twin.rx': .3, 'twin.ry': -.5, 'twin.rz': -.08, 'legs.ry': .4, 'legs.rz': -.05, 'legs.sy': .03, 'fx.glow': 1 }, 'b'],
      [.7, { 'twin.pz': 2.7, 'twin.rx': .26, 'twin.ry': -.45 }, 's'], [1, {}, 's']]),
    ev: [[.25, 'taunt']], note: 'Ilse turns a cold shoulder and stands a little taller; the double does the talking: it lunges out toward you with the ice blade and holds it there.' }),
  signature: S => { const L = 3, b = n => n / L, u1 = t => ramp(t, b(.5), b(1.5)), u2 = t => ramp(t, b(1.5), b(2.5));
    return pin({ name: 'Finish the Sentence (signature)', len: L, unit: 'sim', q: 'now', grp: 'Specials', wrap: true,
      tr: merge(seq([[0, { 'rider.py': 0 }], [b(.25), { 'board.rz': -.06, 'lift.py': -.6 }, 'i'], [b(.5), { 'rider.py': 3, 'board.rz': .4, 'demo.py': 10, 'lift.py': 0, 'fx.glow': 1 }, 'o'],
        [b(1), { 'rider.py': 3, 'board.py': 2.2, 'board.rz': 0, 'demo.py': 16, 'fx.glow': 1.6, 'fx.trail': 2 }, 'o'], [b(2), { 'rider.py': 3, 'board.py': 2, 'demo.py': 18, 'fx.glow': 2, 'fx.trail': 2 }, 's'],
        [b(2.5), { 'rider.py': 0, 'board.py': 0, 'demo.py': 0, 'lift.py': -1.6, 'fx.glow': 1.2, 'fx.trail': .6 }, 'i'], [b(2.75), { 'lift.py': .3, 'fx.glow': .3 }, 'o'], [1, {}, 's']]),
        { 'twin.px': fnk(t => 9.6 * (across(u1(t)) - across(u2(t))), 144), 'twin.py': fnk(t => 23 * over(u1(t)), 144), 'twin.rz': fnk(t => -.3 * Math.sin(PI * u1(t)), 144),
          'legs.px': fnk(t => -9.6 * (across(u1(t)) - across(u2(t))), 144), 'legs.py': fnk(t => 23 * over(u2(t)), 144), 'legs.rz': fnk(t => -.25 * Math.sin(PI * u2(t)), 144),
          'legs.sy': fnk(t => -.12 * bump(t, 0, b(.5)) - .3 * bump(t, b(.55), b(1.45)) - .14 * bump(t, b(2.4), b(2.9)), 144), 'legs.rx': fnk(t => .4 * bump(t, b(.6), b(1.4)), 144),
          'twin.sy': fnk(t => -.12 * bump(t, 0, b(.55)) - .3 * bump(t, b(1.55), b(2.45)) - .14 * bump(t, b(2.5), b(3)), 144), 'twin.rx': fnk(t => .4 * bump(t, b(1.6), b(2.4)), 144),
          'twin.ry': turn(b(.6), b(1.45), TAU), 'legs.ry': turn(b(1.6), b(2.45), -TAU), 'board.rx': turn(b(.55), b(1.4), -TAU, 's') }),
      ev: [[b(.5), 'pop'], [b(.55), 'trick', 'Finish the Sentence'], [b(1), 'glyph'], [b(2), 'element'], [b(2.5), 'land', 'special']],
      note: 'A pop with the card kickflipping under them, then they swap places in the air: the double vaults over Ilse in a corkscrew while she ducks under it, and on the next beat she vaults back over it the other way round while it ducks. They land where they started, a half beat apart.' }); },
  story_entrance: S => { const L = 20, b = n => n / L;
    const HUD = { 'legs.sy': -.16, 'legs.rx': .3, 'twin.sy': -.16, 'twin.rx': .3, 'legs.ry': .3, 'twin.ry': -.9 };
    return pin({ name: 'Out of the Mirror Twin', len: L, q: 'bar', mouthOpen: 4,
      tr: merge(seq([[0, Object.assign({ 'fx.glow': 1 }, HUD)], [b(6.5), Object.assign({ 'fx.glow': .4 }, HUD), 's'], [b(7.25), {}, 's'],
        [b(8), { 'legs.sy': .03, 'legs.rx': 0, 'twin.sy': .03, 'twin.rx': 0, 'fx.glow': 1.2 }, 'o'], [b(9), { 'legs.sy': 0, 'twin.sy': 0, 'fx.glow': .3 }, 's'],
        [b(10.5), {}, 's'], [b(11), { 'legs.ry': .1, 'twin.ry': -.3 }, 'o'],
        [b(12), { 'legs.rx': .1 }, 'o'], [b(12.5), { 'legs.rx': .02, 'twin.rx': .1 }, 'o'], [b(13), { 'legs.rx': .1, 'twin.rx': .02 }, 'o'], [b(13.5), { 'legs.rx': .02, 'twin.rx': .1 }, 'o'],
        [b(14), { 'legs.ry': -.55, 'legs.rz': .06, 'legs.rx': 0, 'twin.rx': .1 }, 'o'], [b(14.75), {}, 's'], [b(15), { 'twin.rx': .28, 'twin.sy': -.05, 'legs.rx': .06 }, 's'], [b(15.75), {}, 's'],
        [b(16), { 'legs.ry': 0, 'legs.rz': 0, 'legs.rx': 0, 'twin.ry': 0, 'twin.rx': 0, 'twin.sy': 0, 'fx.glow': 1 }, 'o'],
        [b(17), { 'legs.rz': .07, 'legs.sy': -.06, 'twin.ry': -.7, 'twin.rz': .14, 'twin.sy': -.05, 'fx.glow': 1.2 }, 's'],
        [b(18), { 'legs.rz': -.15, 'legs.rx': .06, 'legs.sy': .04, 'twin.ry': .7, 'twin.rz': -.16, 'twin.pz': 2, 'twin.rx': .15, 'twin.sy': 0, 'fx.glow': 2 }, 'b'],
        [b(19), { 'legs.rz': -.05, 'legs.rx': 0, 'legs.sy': 0, 'twin.ry': .3, 'twin.rz': -.05, 'twin.pz': .8, 'twin.rx': .05, 'fx.glow': .6 }, 's'], [1, {}, 's']]),
        { 'demo.px': [[0, 0], [b(7.5), 0], [b(10.5), 5, 's'], [b(18.5), 5], [1, 0, 's']], 'twin.py': fnk(t => .6 * Math.sin(t * L * PI) * bump(t, b(7), b(14)) + 1.5 * bump(t, b(15.5), b(19)), 240) }),
      ev: [[0, 'mouth_rise'], [b(3), 'mouth_part'], [b(4), 'mouth_open'], [b(6), 'mouth_out'], [b(8), 'glyph'], [b(9), 'mouth_close'], [b(16), 'glyph'], [b(18), 'summon', 'Rime Sprite'], [b(18.02), 'element']],
      line: "She'd finish this sentence for me if she could. She can't. Not this one.",
      note: 'The Mirror Twin, half flesh and half ice, opens and the two of them are drawn out huddled back to back. On the bar they straighten at the same instant and ride to a stop facing you. Ilse speaks with small nods and the double echoes every one a half beat late, until she turns on it sharply: not this one. It stops dead and bows its head. They turn back to you together; Ilse leans in, the double draws the ice blade back and sweeps it across, and the Rime Sprite comes off the arc of the blade.' }); },
  select_pose: S => pin({ name: 'Picked', len: 8, loop: true, q: 'bar',
    tr: { 'lift.py': osc(1, 2, 0), 'legs.sy': osc(.016, 8, 0, 2), 'twin.sy': osc(.016, 8, .5, 2), 'twin.py': { k: [[0, 1.2]], o: [[.6, 2, .5]] },
      'legs.ry': [[0, .5], [.44, .5], [.5, .15, 'o'], [.72, .15], [.8, .5, 's'], [1, .5]], 'twin.ry': [[0, -.65], [.44, -.65], [.5, -.25, 'o'], [.72, -.25], [.8, -.65, 's'], [1, -.65]],
      'twin.rz': { k: [[0, .06]], o: [[.03, 2, 0]] }, 'legs.rz': osc(.012, 2, .5), 'legs.rx': -.02 },
    note: 'Three-quarter to you, back to back: Ilse turned to the camera, the double turned away with its blade out and riding a little higher. They breathe on alternate half beats, and on beat five they glance at each other at the same instant.' }),
  summon_in: S => pin({ name: 'The double cuts it free', len: 2, q: 'beat',
    tr: seq([[0, {}], [.25, { 'legs.rz': .06, 'legs.sy': -.05, 'twin.ry': -.6, 'twin.rz': .12, 'twin.sy': -.04 }, 's'],
      [.5, { 'legs.rz': -.14, 'legs.rx': .06, 'legs.sy': .04, 'twin.ry': .7, 'twin.rz': -.16, 'twin.pz': 2, 'twin.rx': .15, 'twin.sy': .02, 'fx.glow': 1.8 }, 'b'],
      [.7, { 'legs.rz': -.08, 'legs.rx': .02, 'legs.sy': 0, 'twin.ry': .55, 'twin.pz': 1.5, 'twin.rz': -.1, 'fx.glow': .8 }, 's'], [1, {}, 's']]),
    ev: [[.5, 'summon']], note: 'Ilse leans in toward the ring; behind her the double winds the ice blade back and sweeps it forward across her, and the summon comes off the edge of the blade on the beat.' }),
  victory: S => { const L = 8, b = n => n / L;
    return pin({ name: 'Two winters', len: L, q: 'bar',
      tr: merge(seq([[0, {}], [b(1), { 'legs.sy': -.1, 'twin.sy': -.1, 'legs.rx': .1, 'twin.rx': .1 }, 'i'],
        [b(2), { 'rider.py': 3, 'legs.sy': .06, 'twin.sy': .06, 'legs.rx': 0, 'twin.rx': 0, 'lift.py': 3, 'fx.glow': 2 }, 'o'],
        [b(5), { 'rider.py': 1, 'lift.py': 3.5, 'twin.rz': .22, 'twin.py': 2, 'legs.rz': -.05, 'fx.glow': 1.2 }, 's'], [b(6.5), { 'twin.rz': .18, 'lift.py': 2, 'fx.glow': .8 }, 's'],
        [1, {}, 's']]),
        { 'legs.ry': turn(b(2), b(4), TAU), 'twin.ry': turn(b(2), b(4), -TAU) }),
      ev: [[b(2), 'victory'], [b(4), 'glyph']], note: 'They sink together and rise together, then turn mirrored full circles, Ilse one way and her double the other, and stop facing you at the same instant. The double lifts its blade high.' }); },
  defeat: S => { const L = 8, b = n => n / L;
    const END = { 'legs.sy': -.3, 'legs.rx': .35, 'legs.rz': .1, 'twin.sy': -.3, 'twin.rx': .32, 'twin.rz': -.2, 'lift.py': -7.5, 'fx.dim': .8, 'fx.trail': -1 };
    return pin({ name: 'The ice lets go', len: L, q: 'bar',
      tr: seq([[0, {}], [b(.8), { 'legs.rx': -.2, 'board.rx': .25, 'lift.px': -2, 'fx.dim': .3 }, 'o'],
        [b(2.4), { 'legs.sy': -.3, 'legs.rx': .35, 'legs.rz': .1, 'twin.sy': -.1, 'twin.rz': -.15, 'twin.rx': .1, 'board.rx': -.06, 'lift.px': 0, 'lift.py': -4, 'fx.dim': .55, 'fx.trail': -1 }, 's'],
        [b(4), { 'twin.sy': -.22, 'twin.rx': .3, 'twin.rz': -.2, 'board.rx': 0, 'fx.dim': .65 }, 's'], [b(6.4), { 'twin.sy': -.3, 'twin.rx': .32, 'lift.py': -7, 'fx.dim': .75 }, 's'], [1, END, 's']]),
      ev: [[b(.4), 'ko'], [b(.8), 'defeat']], note: 'Struck down: Ilse sinks to her knees on the sinking card. The double leans over her, and slowly bows down over her too, until both of them kneel dim and low. They stay on the card.' }); },
  meet_talk: S => pin({ name: 'She speaks, it echoes', len: 4, loop: true, q: 'bar',
    tr: { 'lift.py': osc(.5, 1, 0), 'legs.rx': { k: [[0, .05]], o: [[.035, 4, 0]] }, 'twin.rx': { k: [[0, .05]], o: [[.035, 4, .5]] }, 'legs.ry': { k: [[0, .35]], o: [[.06, 1, 0]] },
      'twin.ry': { k: [[0, -.4]], o: [[.1, 1, .5]] }, 'legs.sy': osc(.015, 4, 0, 2), 'twin.sy': osc(.015, 4, .5, 2), 'twin.py': osc(.4, 2, .25) },
    note: 'Ilse speaks with small cold nods on the beat; behind her the double nods every word a half beat later, as if saying it back.' }),
  hit_heavy: S => pin({ name: 'The double catches her', len: 1.5, q: 'now', add: true,
    tr: seq([[0, {}], [.12, { 'legs.rx': -.25, 'legs.rz': .18, 'legs.ry': -.3, 'legs.sy': -.08, 'board.rx': .4, 'board.ry': .35, 'lift.px': -2.5, 'lift.rx': .25, 'fx.dim': .5 }, 'o'],
      [.3, { 'twin.px': 2, 'twin.rz': -.2, 'twin.sy': .04, 'legs.rz': .1 }, 'o'],
      [.55, { 'legs.rx': .08, 'legs.rz': 0, 'legs.ry': 0, 'legs.sy': -.04, 'board.rx': -.2, 'board.ry': -.1, 'lift.px': 0, 'lift.rx': 0, 'twin.px': 1, 'twin.rz': -.08, 'twin.sy': 0, 'fx.dim': .2 }, 's'],
      [.8, { 'board.rx': .05, 'board.ry': 0, 'twin.px': 0, 'twin.rz': 0, 'legs.rx': 0, 'legs.sy': 0, 'fx.dim': 0 }, 's'], [1, {}, 'e']]),
    ev: [[.05, 'hit', 'heavy']], note: 'Knocked back into her double: it slides in behind her and leans to catch her shoulder, then lets go as the card stops wobbling.' }),
  // ---- shared moves she does her own way
  cruise: S => pin({ len: 2, loop: true, q: 'beat', mood: true, name: 'Cruise, back to back',
    tr: { 'lift.py': osc(.6, 1, 0), 'lift.rz': osc(.015, 1, .1), 'legs.ry': .2, 'twin.ry': -.5, 'legs.rx': .08, 'twin.rx': .06,
      'legs.sy': { k: [[0, -.03]], o: [[.03, 2, 0, 2]] }, 'twin.sy': { k: [[0, -.03]], o: [[.03, 2, .5, 2]] }, 'twin.rz': osc(.04, 1, .25), 'twin.py': osc(.5, 1, .5), 'fx.trail': .5 },
    note: 'Riding back to back, Ilse facing the road and the double facing back along it; their knees give on alternate half beats.' }),
  stun: S => pin({ len: 4, loop: true, q: 'now', name: 'Stunned (the double steadies her)',
    tr: { 'board.rx': osc(.32, 4, 0), 'board.rz': osc(.18, 3, .2), 'board.ry': osc(.15, 2, .5), 'lift.py': { k: [[0, -1.2]], o: [[.8, 4, 0, 1]] },
      'legs.rz': osc(.12, 4, 0), 'legs.rx': osc(.1, 3, .2), 'legs.sy': { k: [[0, -.1]], o: [[.03, 4, 0]] }, 'twin.px': 1.6, 'twin.rz': { k: [[0, -.12]], o: [[.06, 4, .5]] }, 'twin.sy': -.06,
      'fx.dim': .3, 'fx.trail': -.4 },
    note: 'The card stalls and wobbles; Ilse sways with it while the double moves in close behind her and leans against each sway the other way, holding her up.' }),
  land_heavy: S => pin({ len: 1.5, unit: 'beat', q: 'now', name: 'Land, heavy (and its echo)',
    tr: seq([[0, { 'demo.py': 8 }], [.12, { 'legs.sy': -.24, 'legs.rx': .18, 'lift.py': -2.4, 'board.rz': -.06, 'demo.py': 0, 'fx.glow': 1 }, 'i'],
      [.3, { 'legs.sy': -.06, 'legs.rx': .04, 'lift.py': -.8, 'board.rz': 0, 'fx.glow': .3 }, 'o'], [.45, { 'twin.sy': -.24, 'twin.rx': .16, 'lift.py': -1.4, 'fx.glow': .8 }, 'i'],
      [.7, { 'twin.sy': -.04, 'twin.rx': .02, 'legs.sy': 0, 'legs.rx': 0, 'lift.py': .3, 'fx.glow': 0 }, 'o'], [1, {}, 'e']]),
    ev: [[.12, 'land', 'heavy'], [.45, 'land', 'light']], note: 'Ilse takes the landing deep, and the double lands its own a half beat later, like an echo off the ice.' }),
  look_back: S => pin({ len: 2, q: 'beat', add: true, name: 'Look back (together)',
    tr: seq([[0, {}], [.25, { 'legs.ry': -.9, 'twin.ry': .9 }, 'o'], [.7, { 'legs.ry': -.85, 'twin.ry': .85 }, 's'], [1, {}, 's']]),
    note: 'She looks back at her double and it looks at her, at the same instant, every time.' }),
  spin_360: (S, base) => { const c = fromBase(base); c.tr['twin.ry'] = [[0, 0], [.1, 0], [.86, -TAU * (S.spin || 1), 's'], [.99, -TAU * (S.spin || 1)], [.995, 0, 'h']];
    c.name = '360 Spin (the double keeps watching)'; c.note = 'The card and Ilse spin round together, but the double turns against the spin so its face never leaves you.'; return c; }
};
const clips = Object.assign({}, own);
for (const id of M.CAT) if (!clips[id]) clips[id] = (S, base) => fromBase(base);

M.cast('ilse', {
  name: 'Ilse', about: 'Still and exact, like ice holding a breath: small cold leans instead of gestures. Her ice double does everything a half beat behind her, and turns its head at the same instant she does.',
  style: { w: .4, snap: .6, float: .55, flair: .35, bounce: .3, lean: .55, tuck: .5, arms: 'none', spin: 1, el: 'Ice', glow: 0x9fe6ff, accent: 0xd8e8f8 },
  clips
});
})(typeof window !== 'undefined' ? window : globalThis);
// ---------- Motion cast: Rook, Trap Engineer (Frostbound Archive, Earth; the map's second rival). DESIGN ONLY. Parts: card trail legs torso armL armR head.
// A goblin sapper: an upside-down cooking pot for a helmet with candles burning on it, round glowing goggles, ears out wide. armL (the front hand)
// holds the frost bomb; armR (the back hand) the copper wire spool; a rack of three more bombs rides on his back (torso). The model has no
// separate bomb or spool part, so they go where the hands go.
// How he moves: a twitchy little engineer on a silent map. His knees run double time (every half beat) under the slow 76/88/66 tempo, his head
// darts on the half beats, every move is a flinch first and a grin after. He hunches over the bomb hand to keep it safe. He lands like a dropped
// toolbox and pops straight back up. Spin: he turns the other way from most.
(function (G) {
'use strict';
const M = G.DSMotion, { poses, merge, osc, TAU, PI } = M;
const seq = list => { const tr = poses(list, { keep: true }), last = list[list.length - 1][1]; for (const c in tr) if (!(c in last)) tr[c][tr[c].length - 1][1] = 0; return tr; };
const fnk = (f, n) => { n = n || 96; const k = []; for (let i = 0; i <= n; i++) k.push([i / n, f(i / n), 'l']); return k; };
const bump = (t, a, b) => t <= a || t >= b ? 0 : Math.sin(PI * (t - a) / (b - a));
const ramp = (t, a, b) => t <= a ? 0 : t >= b ? 1 : (t - a) / (b - a);
// add a function of t on top of a channel already in the tracks
const plus = (tr, ch, f, n) => { const old = tr[ch]; tr[ch] = fnk(t => (old == null ? 0 : M.at(old, t, 1)) + f(t), n); return tr; };
const turn = (t0, t1, r, e) => [[0, 0], [t0, 0], [t1, r, e || 'x'], [Math.min(1, t1 + .004), 0, 'h']];
// lighting the fuse on a helmet candle: the bomb hand comes up to the pot
const LIGHT = { 'armL.rx': -2.55, 'armL.rz': -.35, 'head.rx': -.15, 'head.ry': .2 };
const PANIC = { 'rider.py': 2, 'rider.crouch': -.15, 'armL.rz': 1.5, 'armL.rx': -.6, 'armR.rz': -1.2, 'armR.rx': -.3, 'head.rx': -.3, 'head.ry': .6, 'upper.rx': -.15, 'fx.glow': 1 };
const PINCH = { 'rider.py': 0, 'rider.crouch': .35, 'armL.rz': .3, 'armL.rx': -1.25, 'armR.rx': -1.35, 'armR.rz': .65, 'head.rx': .35, 'head.ry': .25, 'upper.rx': 0, 'torso.rx': .2 };

M.cast('rook', {
  name: 'Rook', about: 'A twitchy little sapper: knees in double time, head darting on the half beats, hunched over the bomb hand. Every move is a flinch, then a grin. Lands like a dropped toolbox and pops back up.',
  style: { w: .25, snap: .85, float: .45, flair: .7, bounce: .85, lean: .6, tuck: .7, arms: 'prop', spin: -1, el: 'Earth', glow: 0x9fe6ff, accent: 0xc9893a },
  clips: {
    idle: S => ({ len: 4, loop: true, q: 'bar', mood: true, name: 'Hunched over the bomb',
      tr: { 'lift.py': osc(.5, 1, 0), 'lift.rx': osc(.02, 1, .25), 'rider.crouch': { k: [[0, .3]], o: [[-.1, 8, 0, 2]] }, 'torso.rx': { k: [[0, .15]], o: [[-.02, 8, .05, 2]] },
        'head.ry': [[0, 0], [.125, .45, 'o'], [.375, .45], [.5, -.35, 'o'], [.625, -.35], [.75, .1, 'o'], [.875, .1], [1, 0, 's']], 'head.rx': { k: [[0, -.05]], o: [[.03, 8, .1, 2]] },
        'head.rz': osc(.04, 8, 0), 'upper.ry': osc(.06, 2, .2), 'armL.rx': { k: [[0, -.55]], o: [[.05, 4, 0]] }, 'armL.rz': -.1, 'armR.rx': -.4, 'armR.ry': osc(.4, 4, 0), 'armR.rz': -.15 },
      note: 'Hunched over the frost bomb held close to his chest, knees bobbing twice a beat, the head darting left and right on the half beats as if someone might take it. The back hand keeps turning the wire spool.' }),
    fidget_a: S => { const L = 8, b = n => n / L;
      const tr = seq([[0, {}], [b(.75), { 'armL.rx': -1.2, 'armL.rz': -.25, 'head.rx': .3, 'head.ry': .3, 'torso.rx': .2, 'rider.crouch': .35 }, 'o'],
        [b(1.5), Object.assign({}, LIGHT, { 'torso.rx': .05 }), 'x'], [b(2), { 'fx.glow': 1.4, 'head.rx': -.25 }, 'o'], [b(2.5), PANIC, 'o'], [b(3), { 'rider.py': 0, 'rider.crouch': .4 }, 'i'],
        [b(3.5), PINCH, 'o'], [b(4), { 'fx.glow': 0, 'armR.rx': -1.2 }, 's'],
        [b(4.5), { 'head.rz': .25, 'head.rx': -.1, 'head.ry': .5, 'armR.rx': -.4, 'armR.rz': 0, 'armL.rx': -.6, 'armL.rz': -.1, 'torso.rx': 0, 'rider.crouch': .2 }, 'b'],
        [b(5), Object.assign({}, LIGHT, { 'head.rz': 0 }), 'o'], [b(5.5), { 'fx.glow': 1.4, 'head.rx': -.25 }, 'o'], [b(6), PANIC, 'o'], [b(6.5), Object.assign({}, PINCH, { 'fx.glow': 0 }), 'o'],
        [b(7), { 'head.rz': .32, 'head.ry': .5, 'head.rx': -.12, 'armR.rx': -.4, 'armR.rz': 0, 'armL.rx': -.6, 'armL.rz': -.1, 'torso.rx': 0, 'rider.crouch': .2 }, 'b'], [1, {}, 's']]);
      plus(tr, 'upper.rz', t => .07 * Math.sin(t * L * 4 * TAU) * (bump(t, b(2.25), b(3.25)) + bump(t, b(5.75), b(6.5))), 256);
      return { name: 'Short fuse, again', len: L, q: 'bar', tr, ev: [[b(2), 'element'], [b(4), 'glyph'], [b(5.5), 'element'], [b(6.5), 'glyph']],
        note: 'He lifts the bomb to a candle on his pot and lights the fuse, panics, hops and holds it out at arm\'s length shaking, then pinches it out with both hands and grins at you. Then he does it again, faster, and grins wider.' }; },
    fidget_b: S => { const L = 8, b = n => n / L;
      return { name: 'Strings a tripwire', len: L, q: 'bar',
        tr: seq([[0, {}], [b(1), { 'armR.rz': -1.35, 'armR.rx': -.6, 'head.ry': -.5, 'head.rx': .1, 'upper.ry': -.15 }, 'x'],
          [b(2), { 'armR.rz': -1.5, 'armL.rx': -1.1, 'armL.rz': -.35, 'head.ry': -.2, 'torso.rx': .15 }, 's'], [b(2.5), { 'armL.rx': -.85, 'armL.rz': -.15, 'head.rz': .3, 'head.ry': -.4 }, 'b'],
          [b(3), { 'armL.rx': -1.1, 'armL.rz': -.35 }, 's'], [b(3.5), { 'armL.rx': -.85, 'armL.rz': -.15, 'head.rz': .36 }, 'b'],
          [b(4.25), { 'head.rz': 0, 'armL.rx': -.5, 'armL.rz': 0, 'armR.rz': -.6, 'armR.rx': -.4, 'head.ry': -1.3, 'upper.ry': -.45, 'torso.rx': .05 }, 'x'],
          [b(4.5), { 'head.rx': .22 }, 'o'], [b(4.75), { 'head.rx': 0 }, 's'], [b(5), { 'head.rx': .22 }, 'o'], [b(5.25), { 'head.rx': 0 }, 's'], [b(5.5), { 'head.rx': .22 }, 'o'], [b(5.75), { 'head.rx': 0 }, 's'],
          [b(6.5), { 'head.ry': .4, 'upper.ry': .1, 'head.rz': -.15, 'armR.rx': -1.0, 'armR.rz': -.2 }, 'x'], [b(7), { 'head.rx': .18 }, 'o'], [b(7.4), { 'head.rx': 0 }, 's'], [1, {}, 's']]),
        ev: [[b(2.5), 'glyph'], [b(3.5), 'glyph']], note: 'He swings the spool out wide and lets the wire play out, plucks it twice with a fingertip and cocks his head at the twang, then looks back over his shoulder and counts the three bombs on his back rack with three nods. Satisfied nod to you.' }; },
    taunt: S => { const tr = seq([[0, {}], [.125, { 'rider.crouch': .45, 'armL.rx': -.5 }, 'i'], [.25, { 'armL.rx': -2.6, 'armL.rz': .25, 'head.rx': -.4, 'rider.crouch': 0, 'rider.py': 1 }, 'o'],
        [.5, { 'armL.rx': -1.6, 'armL.rz': .1, 'head.rx': .1, 'rider.py': 0, 'rider.crouch': .35, 'head.rz': .2 }, 'b'],
        [.75, { 'armR.rx': -1.7, 'armR.rz': .15, 'armR.ry': .6, 'head.ry': .45, 'head.rz': .25, 'rider.crouch': .2 }, 'b'], [.92, {}, 's'], [1, {}, 's']]);
      plus(tr, 'armR.rz', t => .1 * Math.sin(t * 2 * 4 * TAU) * bump(t, .6, .95));
      return { name: 'Still got all ten', len: 2, q: 'beat', tr, ev: [[.25, 'taunt']], note: 'He tosses the frost bomb up, catches it with a wince and a grin, then holds the other hand up to you and waggles all ten fingers. Well, five of them.' }; },
    signature: S => { const L = 3, b = n => n / L;
      const tr = merge(seq([[0, { 'rider.crouch': .9, 'torso.rx': .35, 'armL.rx': .5, 'armL.rz': .2, 'armR.rx': -2.3, 'armR.rz': .3, 'head.rx': .2 }],
        [b(.5), { 'rider.crouch': -.2, 'rider.py': 3, 'torso.rx': 0, 'armL.rx': -2.6, 'armL.rz': .3, 'armR.rx': -.2, 'armR.rz': -1.2, 'head.rx': -.3, 'board.rz': .4, 'demo.py': 10, 'fx.glow': 1 }, 'o'],
        [b(1), { 'rider.py': 6, 'rider.crouch': .5, 'board.py': 2, 'board.rz': 0, 'armL.rx': .4, 'armL.rz': -.1, 'head.rx': .55, 'torso.rx': .45, 'demo.py': 18 }, 'i'],
        [b(1.5), { 'rider.py': 8, 'rider.crouch': .85, 'board.py': 2.5, 'armL.rz': 2.2, 'armL.rx': -.3, 'armR.rz': -2.4, 'armR.rx': 0, 'head.rx': -.35, 'torso.rx': .2, 'demo.py': 32, 'lift.py': 2, 'fx.glow': 2, 'fx.trail': 2 }, 'o'],
        [b(2.1), { 'rider.py': 6, 'rider.crouch': .7, 'demo.py': 28 }, 's'],
        [b(2.5), { 'rider.py': 0, 'board.py': 0, 'rider.crouch': 1, 'torso.rx': .4, 'armL.rz': .6, 'armR.rz': -.6, 'armL.rx': -.3, 'armR.rx': -.3, 'head.rx': .25, 'demo.py': 0, 'lift.py': -2, 'fx.glow': 1, 'fx.trail': .5 }, 'i'],
        [b(2.75), { 'rider.crouch': .25, 'torso.rx': .05, 'head.rz': .25, 'head.rx': -.1, 'armL.rz': .2, 'armR.rz': -.2, 'armL.rx': -.6, 'armR.rx': -.2, 'lift.py': .3, 'fx.glow': .3 }, 'o'], [1, {}, 's']]),
        { 'board.rx': turn(b(1.5), b(2.4), -2 * TAU) });
      plus(tr, 'armL.rx', t => .55 * Math.sin((t - b(1.5)) * L * 2 * TAU) * bump(t, b(1.5), b(2.4)), 144);
      plus(tr, 'armR.rx', t => .55 * Math.sin((t - b(1.5)) * L * 2 * TAU + PI) * bump(t, b(1.5), b(2.4)), 144);
      return { name: 'Short Fuse (signature)', len: L, unit: 'sim', q: 'now', grp: 'Specials', wrap: true, tr,
        ev: [[0, 'glyph'], [b(.5), 'pop'], [b(.55), 'trick', 'Short Fuse'], [b(1.5), 'element'], [b(2.5), 'land', 'special']],
        note: 'Fuse lit off his helmet candle, he pops with the bomb held overhead, slams it down under his own card at the top, and the frost blast throws him twice as high: arms windmilling, the card double kickflipping under him. He lands it in a heap and pops up grinning.' }; },
    story_entrance: S => { const L = 20, b = n => n / L, R = 12;
      const HIDE = { 'rider.crouch': 1, 'torso.rx': .5, 'armL.rx': -1, 'armR.rx': -1, 'head.rx': .4 };
      const th = t => TAU * (t <= b(9) ? 0 : t >= b(13) ? 1 : (u => u * u * (3 - 2 * u))(ramp(t, b(9), b(13))));
      const tr = merge(seq([[0, Object.assign({ 'fx.glow': .8 }, HIDE)], [b(5), Object.assign({ 'head.ry': .5 }, HIDE), 'o'], [b(5.5), { 'head.ry': -.5 }, 'o'], [b(6.5), { 'head.ry': 0 }, 's'],
        [b(8), { 'rider.crouch': .2, 'torso.rx': .1, 'armL.rx': -.7, 'armR.rx': -.4, 'head.rx': -.1, 'head.ry': .7, 'fx.glow': .3 }, 'o'], [b(8.5), { 'head.ry': -.7 }, 'o'],
        [b(9), { 'head.ry': -.6, 'armR.rz': -1.4, 'armR.rx': -.5, 'rider.crouch': .5, 'torso.rx': .2, 'upper.rx': .12 }, 's'], [b(12.5), { 'head.ry': -.5 }, 's'],
        [b(13), { 'head.ry': .3, 'armR.rz': -.2, 'armR.rx': -.3, 'rider.crouch': .25, 'upper.rx': 0, 'torso.rx': .12 }, 'o'],
        [b(13.5), { 'armR.rx': -1.5, 'armR.rz': -.3, 'head.ry': .1 }, 'b'], [b(14.25), {}, 's'],
        [b(14.5), { 'armR.rx': -.4, 'armL.rx': -2.0, 'armL.rz': -.1, 'head.rx': -.2, 'head.ry': .35 }, 'b'], [b(15.25), {}, 's'],
        [b(15.5), { 'armL.rx': -.8, 'armL.rz': .6, 'armR.rz': -.6, 'armR.rx': -.1, 'head.rz': .3, 'head.rx': 0, 'head.ry': .2, 'torso.rx': -.05 }, 'b'],
        [b(16), Object.assign({}, LIGHT, { 'head.rz': 0, 'armR.rz': -.2, 'torso.rx': .1 }), 'x'], [b(16.5), { 'fx.glow': 1.4, 'head.rx': -.25 }, 'o'], [b(17), PANIC, 'o'],
        [b(17.5), { 'rider.py': 0, 'rider.crouch': .5, 'armL.rx': .4, 'armL.rz': .1, 'torso.rx': .3, 'head.rx': .1, 'armR.rz': -.4, 'armR.rx': -.2, 'upper.rx': 0, 'head.ry': .3 }, 'i'],
        [b(18), { 'armL.rx': -1.6, 'armL.rz': .2, 'rider.crouch': .4, 'torso.rx': .3, 'fx.glow': 2 }, 'b'],
        [b(18.5), { 'armR.rx': -2.5, 'armR.rz': .4, 'head.rx': .35, 'rider.crouch': .8, 'armL.rx': -1.1, 'fx.glow': .8 }, 'o'], [b(19), { 'armR.rx': -1.6, 'head.rx': 0, 'head.ry': .45, 'rider.crouch': .4 }, 's'],
        [b(19.5), { 'head.rz': .28, 'armR.rx': -.3, 'armR.rz': 0, 'armL.rx': -.6, 'rider.crouch': .2, 'torso.rx': .05, 'fx.glow': .2 }, 'b'], [1, {}, 's']]),
        { 'demo.px': fnk(t => ramp(t, b(7), b(9)) * 4 * (1 - ramp(t, b(19), 1)) + R * Math.sin(th(t)), 320), 'demo.pz': fnk(t => R * (Math.cos(th(t)) - 1), 320),
          'demo.ry': turn(b(9), b(13), TAU, 's') });
      plus(tr, 'upper.rz', t => .07 * Math.sin(t * L * 4 * TAU) * bump(t, b(16.75), b(17.5)), 320);
      return { name: 'Out of the Goblin Engineer', len: L, q: 'bar', mouthOpen: 4, tr,
        ev: [[0, 'mouth_rise'], [b(3), 'mouth_part'], [b(4), 'mouth_open'], [b(6), 'mouth_out'], [b(8), 'glyph'], [b(9), 'mouth_close'], [b(10), 'grind_on', 'wire'], [b(13), 'grind_off'],
          [b(16.5), 'element'], [b(18), 'summon', 'Burrow Mole'], [b(18.02), 'land', 'heavy']],
        line: "Every seal in here's rigged. You'll hear a bell before you lose a finger. Probably.",
        note: 'The Goblin Engineer\'s mouth opens and Rook is dragged out crouched round his bomb, peeking left and right. He pops up, looks about twice, and rides one quick circle of the ring paying out wire from the spool, then stops in front of you: points at the ring (every seal is rigged), holds up his bomb hand and counts his fingers, shrugs (probably). Then he lights the bomb on a helmet candle, panics, lobs it at the ground, and ducks with his arm over his pot as the Burrow Mole bursts up where it hit. He peeks out and grins.' }; },
    select_pose: { name: 'Picked', len: 8, loop: true, q: 'bar',
      tr: { 'lift.py': osc(.8, 2, 0), 'rider.crouch': { k: [[0, .3]], o: [[-.08, 16, 0, 2]] }, 'torso.rx': .12, 'upper.ry': { k: [[0, .25]], o: [[.05, 1, 0]] },
        'head.ry': { k: [[0, .45]], o: [[.08, 2, .2]] }, 'head.rz': { k: [[0, .15]], o: [[.06, 2, 0]] }, 'head.rx': -.08,
        'armL.rx': [[0, -1.4], [.47, -1.4], [.5, -1.95, 'o'], [.56, -1.4, 'b'], [1, -1.4]], 'armL.rz': .1, 'armR.rz': -.5, 'armR.rx': .3, 'armR.ry': osc(.25, 4, 0) },
      note: 'Three-quarter to you, hunched and grinning with his head cocked, the frost bomb held up by his goggles like a prize, the spool hand on his hip. Knees bounce on the half beats; on beat five he flips the bomb a little and catches it.' },
    summon_in: { name: 'Lights it, lobs it, ducks', len: 2, q: 'beat',
      tr: seq([[0, {}], [.2, { 'armL.rx': -2.6, 'armL.rz': -.35, 'head.rx': -.2, 'rider.crouch': .2 }, 'o'], [.35, { 'armL.rx': .5, 'armL.rz': .1, 'rider.crouch': .5, 'torso.rx': .25, 'head.rx': .1, 'fx.glow': 1 }, 's'],
        [.5, { 'armL.rx': -1.7, 'armL.rz': .2, 'torso.rx': .3, 'rider.crouch': .4, 'fx.glow': 1.8 }, 'b'], [.62, { 'armR.rx': -2.5, 'armR.rz': .4, 'head.rx': .35, 'rider.crouch': .75, 'armL.rx': -1.2, 'fx.glow': .8 }, 'o'],
        [.85, { 'armR.rx': -1.6, 'head.rx': 0, 'head.ry': .4, 'rider.crouch': .4 }, 's'], [1, {}, 's']]),
      ev: [[.2, 'glyph'], [.5, 'summon']], note: 'Bomb up to a helmet candle, a wind-up, and an underhand lob on the beat; then he ducks with his arm over the pot and peeks out at what came up.' },
    victory: S => { const L = 8, b = n => n / L;
      const tr = merge(seq([[0, {}], [b(.75), { 'rider.crouch': .7 }, 'i'],
        [b(1), { 'rider.py': 3, 'rider.crouch': -.1, 'armL.rx': -2.7, 'armR.rx': -2.7, 'armL.rz': .4, 'armR.rz': -.4, 'head.rx': -.35, 'lift.py': 2, 'fx.glow': 1.5 }, 'o'],
        [b(4.5), { 'rider.py': 1, 'armL.rx': -2.5, 'armR.rx': -2.5, 'lift.py': 2, 'fx.glow': .8 }, 's'],
        [b(5), { 'rider.py': 0, 'armL.rx': -1.7, 'armR.rx': -1.7, 'armL.rz': .1, 'armR.rz': -.1, 'armL.ry': .5, 'armR.ry': -.5, 'head.rx': .1, 'head.ry': .3, 'lift.py': 1, 'fx.glow': .4 }, 's'],
        [b(6.5), { 'head.rz': .3 }, 's'], [1, {}, 's']]), { 'demo.ry': turn(b(2), b(4), -TAU) });
      plus(tr, 'rider.py', t => 2.2 * Math.abs(Math.sin(t * L * PI)) * bump(t, b(1.5), b(4.5)), 256);
      plus(tr, 'armL.ry', t => .25 * Math.sin(t * L * 4 * TAU) * bump(t, b(5), b(7.5)), 256); plus(tr, 'armR.ry', t => -.25 * Math.sin(t * L * 4 * TAU) * bump(t, b(5), b(7.5)), 256);
      return { name: 'Victory: all ten fingers', len: L, q: 'bar', tr, ev: [[b(1), 'victory'], [b(5), 'glyph']],
        note: 'A leap with bomb and spool flung up over his head, a hopping jig on every beat while the card spins him round, then he holds out both hands to you and wiggles every finger: still all there.' }; },
    defeat: { name: 'Defeat: the fuse goes out', len: 8, q: 'bar',
      tr: seq([[0, {}], [.1, { 'upper.rx': -.3, 'head.rx': -.4, 'board.rx': .25, 'lift.px': -2, 'armL.rz': .8, 'fx.dim': .3 }, 'o'],
        [.3, { 'rider.crouch': 1.1, 'upper.rx': .32, 'head.rx': .5, 'armL.rz': .05, 'armL.rx': -.9, 'armR.rx': -.5, 'armR.rz': .1, 'board.rx': -.06, 'lift.px': 0, 'lift.py': -4, 'fx.dim': .55, 'fx.trail': -1 }, 's'],
        [.5, { 'head.ry': .4, 'head.rx': .4 }, 's'], [.5625, { 'head.ry': 0, 'armL.rx': -.6 }, 'o'], [.8, { 'head.rx': .45, 'lift.py': -7, 'lift.rz': -.06, 'fx.dim': .75 }, 's'],
        [1, { 'rider.crouch': 1.1, 'upper.rx': .32, 'head.rx': .45, 'armL.rx': -.6, 'armL.rz': .05, 'armR.rx': -.5, 'armR.rz': .1, 'lift.py': -7.5, 'lift.rz': -.06, 'fx.dim': .8, 'fx.trail': -1 }, 's']]),
      ev: [[.05, 'ko'], [.1, 'defeat']], note: 'Knocked back with the bomb flung out wide, he sinks to his knees on the sinking card, cradling it. One last twitchy look at the bomb, then the head drops. The candles dim. He stays on the card.' },
    meet_talk: { name: 'Talks fast', len: 4, loop: true, q: 'bar',
      tr: { 'lift.py': osc(.4, 1, 0), 'rider.crouch': { k: [[0, .25]], o: [[-.06, 8, 0, 2]] }, 'torso.rx': .1, 'armL.rx': { k: [[0, -1.0]], o: [[.25, 4, 0]] }, 'armL.rz': osc(.1, 2, .25),
        'head.rx': osc(.08, 8, .1), 'head.ry': { k: [[0, .3]], o: [[.15, 2, 0]] }, 'head.rz': osc(.05, 4, .3), 'armR.ry': osc(.3, 4, .5), 'armR.rx': -.3 },
      note: 'Talks too fast: jabbing the bomb at you on every beat, the head bobbing twice a beat, the spool hand fiddling.' },
    hit_heavy: { name: 'Hit, heavy (juggles the bomb)', len: 1.5, q: 'now', add: true,
      tr: seq([[0, {}], [.12, { 'upper.rx': -.45, 'head.rx': -.45, 'rider.crouch': .5, 'armL.rz': 1.4, 'armL.rx': -.3, 'armR.rz': -1.3, 'board.rx': .45, 'board.ry': .35, 'lift.px': -2.8, 'lift.rx': .25, 'fx.dim': .5 }, 'o'],
        [.333, { 'armL.rz': .3, 'armL.rx': -1.8, 'head.rx': -.2, 'upper.rx': .1 }, 'o'], [.45, { 'armL.rx': -.7, 'armL.rz': .6, 'head.rx': .3 }, 'o'],
        [.667, { 'armL.rx': -1.4, 'armL.rz': 0, 'armR.rx': -1.3, 'armR.rz': .5, 'head.rx': .4, 'rider.crouch': .7, 'board.rx': -.2, 'board.ry': -.1, 'lift.px': -.5, 'lift.rx': 0, 'fx.dim': .2 }, 'b'],
        [.85, { 'rider.crouch': .3, 'upper.rx': .15, 'head.rx': .1, 'board.rx': .05, 'board.ry': 0, 'lift.px': 0, 'armR.rz': .2 }, 's'], [1, {}, 'e']]),
      ev: [[.05, 'hit', 'heavy']], note: 'Blown back, the bomb flies out of his hand; he fumbles it once, twice, and clutches it to his chest with both hands on the beat. A long relieved slump.' },
    // ---- shared moves he does his own way
    cruise: { name: 'Cruise (double-time knees)', len: 2, loop: true, q: 'beat', mood: true,
      tr: { 'lift.py': osc(.5, 1, 0), 'lift.rz': osc(.015, 1, .1), 'rider.crouch': { k: [[0, .45]], o: [[-.12, 4, 0, 2]] }, 'torso.rx': .25, 'head.rx': -.12, 'head.ry': osc(.2, 1, 0), 'head.rz': osc(.04, 4, .2),
        'armL.rx': { k: [[0, -.7]], o: [[.08, 2, 0]] }, 'armL.rz': .25, 'armR.rz': { k: [[0, -.5]], o: [[.08, 2, .5]] }, 'armR.rx': -.2, 'fx.trail': .6 },
      note: 'Hunched low and quick, knees pumping twice a beat, the bomb held forward like a lantern and the spool arm out for balance.' },
    land_heavy: { name: 'Land, heavy (dropped toolbox)', len: 1.5, unit: 'beat', q: 'now',
      tr: seq([[0, { 'demo.py': 8 }], [.1, { 'rider.crouch': 1.15, 'torso.rx': .6, 'head.rx': .35, 'armL.rz': 1.0, 'armR.rz': -1.0, 'armL.rx': -.4, 'board.rz': -.08, 'lift.py': -2.6, 'demo.py': 0, 'fx.glow': .8 }, 'i'],
        [.333, { 'rider.crouch': 1.05, 'head.rx': .45, 'head.rz': .15, 'board.rz': 0, 'fx.glow': 0 }, 's'],
        [.667, { 'rider.crouch': -.15, 'rider.py': 1.8, 'torso.rx': -.05, 'head.rx': -.2, 'head.rz': 0, 'armL.rz': 1.2, 'armR.rz': -1.2, 'armL.rx': -.2, 'lift.py': .5 }, 'o'], [1, {}, 's']]),
      ev: [[.1, 'land', 'heavy']], note: 'He lands like a dropped toolbox: folded flat, arms out, dazed for a half beat. Then he springs straight up with a little hop, arms out: fine, fine.' },
    kickflip: (S, base) => Object.assign({}, base, { name: 'Kickflip (holds his pot on)',
      tr: merge(base.tr, { 'armR.rx': [[0, 0], [.1, -.8], [.3, -2.6, 'o'], [.75, -2.5], [.88, -.6, 's'], [1, 0, 's']], 'armR.rz': [[0, 0], [.3, .4, 'o'], [.75, .35], [.9, -.2], [1, 0]],
        'head.rx': [[0, 0], [.35, .45], [.75, .4], [.9, 0], [1, 0]], 'head.rz': [[0, 0], [.86, 0], [.94, .25, 'o'], [1, 0, 's']] }),
      note: 'The card flicks round under him while he clamps his pot helmet on with the spool hand and stares down at it; a cackle and a head tilt on the catch.' }),
    stun: { name: 'Stunned (keeps the bomb high)', len: 4, loop: true, q: 'now',
      tr: { 'board.rx': osc(.32, 4, 0), 'board.rz': osc(.18, 3, .2), 'board.ry': osc(.15, 2, .5), 'lift.py': { k: [[0, -1.2]], o: [[.8, 4, 0, 1]] }, 'rider.crouch': { k: [[0, .7]], o: [[.1, 8, 0]] },
        'upper.rz': osc(.15, 4, .3), 'upper.rx': osc(-.12, 4, .1), 'armL.rx': { k: [[0, -2.4]], o: [[.2, 4, 0]] }, 'armL.rz': .3, 'armR.rz': { k: [[0, -1.4]], o: [[.7, 8, 0]] },
        'head.ry': osc(.5, 4, 0), 'head.rx': -.2, 'fx.dim': .3, 'fx.trail': -.4 },
      note: 'The card bucks and wobbles; he windmills the spool arm twice as fast as anyone else, but keeps the frost bomb held high over his head, well away from the card.' },
    set_trap: { name: 'Set a Trap card (rigs it)', len: 1, q: 'beat',
      tr: seq([[0, {}], [.25, { 'rider.crouch': .8, 'torso.rx': .35, 'armR.rx': -1.2, 'armR.rz': .3, 'head.rx': .4 }, 'o'], [.5, { 'armR.rx': -.6, 'rider.crouch': .9, 'head.rx': .45 }, 'i'],
        [.75, { 'armR.rx': -1.4, 'armR.rz': -.3, 'armR.ry': .6, 'head.ry': .4, 'head.rz': .2, 'rider.crouch': .4, 'torso.rx': .1, 'head.rx': 0 }, 'b'], [1, {}, 's']]),
      ev: [[.5, 'summon', 'trap']], note: 'Down low, he slaps the card face down on the ground, wires it in a blink and gives you a thumbs up.' }
  }
});
})(typeof window !== 'undefined' ? window : globalThis);
// ---------- Motion cast: Hush, the Last Word (Frostbound Archive, Ice; SECRET duelist). DESIGN ONLY. Parts: card trail legs torso armL armR head ringA tail.
// The Archive's keeper: a great owl in a scholar's stole with spectacles of ice. armL, the front wing, holds the open book of ice in front of the
// breast (armL.rx < 0 lifts it toward you). armR, the back wing, is RAISED at rest with the ice quill in it, so its signs run the other way from an
// arm that hangs: armR.rx > 0 brings it forward over the head (1.3 with armR.rz -.9 puts the tip at the beak: shh), armR.rz > 0 opens it outward.
// ringA is the halo of frozen letters over its head (the engine spins it; ringA.s swells it). tail: the owl's tail behind (tail.sx fans it).
// How it moves: silent and enormous. It glides more than it rides, the body level, and its head works on its own like a lamp being turned:
// when the body turns, the head stays fixed on you (the owl's head-lock), and it can look straight behind itself. Nothing it does makes a sound;
// every landing is a feather settling, wings out to brake. Tempo 76/88/66, and Hush owns the slow night.
(function (G) {
'use strict';
const M = G.DSMotion, { poses, merge, osc, TAU, PI } = M;
const seq = list => { const tr = poses(list, { keep: true }), last = list[list.length - 1][1]; for (const c in tr) if (!(c in last)) tr[c][tr[c].length - 1][1] = 0; return tr; };
const fnk = (f, n) => { n = n || 96; const k = []; for (let i = 0; i <= n; i++) k.push([i / n, f(i / n), 'l']); return k; };
const bump = (t, a, b) => t <= a || t >= b ? 0 : Math.sin(PI * (t - a) / (b - a));
const plus = (tr, ch, f, n) => { const old = tr[ch]; tr[ch] = fnk(t => (old == null ? 0 : M.at(old, t, 1)) + f(t), n); return tr; };
const turn = (t0, t1, r, e) => [[0, 0], [t0, 0], [t1, r, e || 'x'], [Math.min(1, t1 + .004), 0, 'h']];
const SHH = { 'armR.rx': 1.3, 'armR.rz': -.9 };
// reading: the head bowed to the book in the front wing
const READ = { 'head.rx': .32, 'head.ry': .2 };

M.cast('hush', {
  name: 'Hush', about: 'Silent and enormous: glides more than rides, body level, while the head turns on its own and stays locked on you through every spin. No move makes a sound; every landing is a feather settling.',
  style: { w: .6, snap: .2, float: .9, flair: .35, bounce: .1, lean: .35, tuck: .3, arms: 'prop', spin: 1, el: 'Ice', glow: 0x9fe6ff, accent: 0x2a3a6a },
  clips: {
    idle: { name: 'Reads', len: 4, loop: true, q: 'bar', mood: true,
      tr: { 'lift.py': osc(.5, 1, 0), 'lift.rz': osc(.01, 1, .2), 'rider.crouch': { k: [[0, .12]], o: [[-.03, 4, 0, 2]] }, 'torso.sy': osc(.012, 1, .1), 'torso.rx': .05,
        'head.rx': { k: [[0, .32]], o: [[.02, 4, .1, 2]] }, 'head.ry': { k: [[0, .2]], o: [[.1, 2, 0, 3]] },
        'armR.rx': { k: [[0, -.08]], o: [[.06, 4, 0]] }, 'armR.ry': osc(.12, 4, .25), 'armR.rz': osc(.04, 2, .3), 'armL.rx': -.05, 'armL.rz': osc(.02, 1, .5),
        'tail.ry': osc(.1, 1, 0), 'tail.rx': osc(.04, 2, .3), 'ringA.s': osc(.04, 1, .25) },
      note: 'Reads the open book in its front wing, head bowed, eyes running along the lines and back twice a bar. The raised quill writes small loops in the air on every beat by itself. The letters overhead turn and breathe.' },
    fidget_a: S => { const L = 8, b = n => n / L;
      const tr = seq([[0, {}], [b(1), { 'head.rx': .4, 'head.ry': .25, 'armR.rx': .9, 'armR.rz': -.5, 'upper.rx': .06 }, 'x'],
        [b(2), { 'armR.rx': 1.15, 'armR.rz': -.25, 'armL.rz': .12, 'armL.ry': -.2, 'head.rx': .45 }, 's'],
        [b(3), { 'armR.rx': .6, 'armR.rz': -.6, 'armR.ry': .4, 'armL.rz': 0, 'armL.ry': 0, 'fx.glow': .8, 'ringA.s': .15 }, 'x'],
        [b(3.5), { 'head.pz': 1, 'head.py': -.5, 'head.rx': .35 }, 'o'], [b(4), { 'head.pz': 0, 'head.py': .4 }, 'o'], [b(4.5), { 'head.pz': 1, 'head.py': -.5 }, 'o'],
        [b(5), { 'head.pz': 0, 'head.py': 0, 'armR.rx': 0, 'armR.rz': 0, 'armR.ry': 0, 'upper.rx': 0, 'fx.glow': .2 }, 's'],
        [b(6), { 'head.ry': -2.5, 'head.rx': -.05, 'ringA.s': .1 }, 'x'], [b(7), { 'head.ry': -2.45 }, 's'], [b(7.75), { 'head.ry': .2, 'head.rx': .32, 'ringA.s': 0, 'fx.glow': 0 }, 'x'], [1, {}, 's']]);
      plus(tr, 'armR.ry', t => .18 * Math.sin(t * L * TAU) * bump(t, b(5), b(7.6)), 192);
      return { name: 'Turns a page', len: L, q: 'bar', tr, ev: [[b(3), 'glyph'], [b(6), 'glyph']],
        note: 'The quill wing comes down to the book and turns a page of ice. Two owl bobs of the head at the new page. Then the quill goes back up and keeps writing on its own, and the head swivels right round to read what it wrote in the air behind, and swivels back to the book.' }; },
    fidget_b: { name: 'Shh', len: 8, q: 'bar',
      tr: seq([[0, {}], [.125, { 'head.rx': 0, 'head.ry': .4, 'ringA.s': .05 }, 'x'], [.25, Object.assign({ 'head.rx': .05 }, SHH), 'x'], [.3125, { 'fx.dim': .25, 'ringA.s': -.1 }, 's'],
        [.4375, { 'head.rz': .8, 'head.ry': .3 }, 'x'], [.5625, { 'head.rz': -.6 }, 'x'], [.65, { 'head.rz': 0, 'armR.rx': 0, 'armR.rz': 0, 'fx.dim': 0, 'ringA.s': 0 }, 's'],
        [.75, { 'tail.rx': -.35, 'tail.sx': .25, 'torso.s': .04 }, 'o'], [.875, { 'tail.rx': 0, 'tail.sx': 0, 'torso.s': 0, 'head.ry': .2, 'head.rx': .32 }, 's'], [1, {}, 's']]),
      ev: [[.25, 'glyph']], note: 'It looks up from the book at you and lifts the quill wing to its beak: shh. The light drops a little. A slow owl tilt of the head one way, then the other, as if listening for you to make a sound. It ruffles, fans its tail, and goes back to reading.' },
    taunt: { name: 'Shh.', len: 2, q: 'beat',
      tr: seq([[0, {}], [.25, Object.assign({ 'head.rz': .2, 'head.rx': -.05, 'fx.glow': .8 }, SHH), 'x'], [.5, { 'head.rz': 1.2, 'fx.glow': 1.2, 'ringA.s': .15 }, 'b'], [.8, { 'head.rz': 1.15 }, 's'], [1, {}, 's']]),
      ev: [[.25, 'taunt']], note: 'Quill to the beak, and the great round head tips over sideways on the beat and stares at you, upside down and unblinking.' },
    signature: S => { const L = 3, b = n => n / L;
      const tr = merge(seq([[0, { 'rider.crouch': .45, 'upper.rx': .15, 'armL.rz': -.1, 'head.rx': .2, 'tail.rx': -.2 }],
        [b(.5), { 'rider.crouch': -.1, 'rider.py': 3, 'upper.rx': -.05, 'head.rx': 0, 'armL.rz': 1.6, 'armL.rx': -.5, 'armR.rz': .3, 'armR.rx': -.3, 'tail.rx': .3, 'tail.sx': .3, 'board.rz': .25, 'demo.py': 10, 'fx.glow': 1 }, 'o'],
        [b(1.25), { 'rider.py': 4.5, 'rider.crouch': .1, 'board.py': 2.5, 'board.rz': 0, 'armL.rz': 2.3, 'armL.rx': -.2, 'armR.rz': .55, 'armR.rx': -.4, 'head.rx': -.1, 'ringA.s': .7, 'ringA.py': 3, 'demo.py': 22, 'fx.glow': 2, 'fx.trail': 2 }, 'q'],
        [b(1.9), { 'rider.py': 4.2, 'demo.py': 23, 'ringA.s': .8 }, 's'],
        [b(2.5), { 'rider.py': 0, 'board.py': 0, 'rider.crouch': .35, 'armL.rz': 1.0, 'armL.rx': -.1, 'armR.rz': .2, 'armR.rx': 0, 'upper.rx': .1, 'head.rx': .05, 'tail.sx': .2, 'tail.rx': 0, 'ringA.s': .2, 'ringA.py': 0, 'demo.py': 0, 'lift.py': -.8, 'fx.glow': 1, 'fx.trail': .5 }, 's'],
        [b(2.75), { 'armL.rz': .2, 'armR.rz': 0, 'rider.crouch': .1, 'lift.py': 0, 'tail.sx': 0, 'fx.glow': .3 }, 's'], [1, {}, 's']]),
        { 'demo.ry': turn(b(.5), b(2.4), TAU), 'head.ry': turn(b(.5), b(2.4), -TAU), 'board.rx': turn(b(.6), b(2.2), -TAU, 's'), 'ringA.ry': turn(b(.5), b(2.5), -TAU, 's') });
      return { name: 'Turn the Page (signature)', len: L, unit: 'sim', q: 'now', grp: 'Specials', wrap: true, tr,
        ev: [[b(.5), 'pop'], [b(.55), 'trick', 'Turn the Page'], [b(1.25), 'glyph'], [b(2.5), 'land', 'special']],
        note: 'A silent rise on spread wings; the card turns over beneath it slowly like a page, the halo of letters opens into a great ring, and the whole owl turns one full circle in the air while its face never leaves you. It comes down like a feather, wings out to brake.' }; },
    story_entrance: S => { const L = 24, b = n => n / L;
      const IN = { 'rider.crouch': .4, 'armL.rz': -.1, 'armR.rx': -.35, 'head.ry': PI * .95, 'head.rx': .2, 'tail.rx': .1, 'fx.glow': .6 };
      const tr = merge(seq([[0, IN], [b(6.5), IN, 's'], [b(8), { 'head.ry': .05, 'head.rx': 0, 'rider.crouch': .1, 'fx.glow': 1.2 }, 'x'],
        [b(9), { 'armL.rz': .6, 'armR.rz': .3, 'armR.rx': 0, 'tail.sx': .2, 'fx.glow': .4 }, 's'], [b(10.5), {}, 's'],
        [b(11.5), { 'armL.rz': 0, 'armR.rz': 0, 'tail.sx': 0, 'rider.crouch': .2, 'head.ry': 0 }, 's'],
        [b(12), Object.assign({ 'rider.crouch': .1, 'fx.dim': .2, 'fx.glow': 0 }, SHH), 'x'], [b(13), { 'head.rz': .7 }, 'x'],
        [b(14), { 'head.rz': 0, 'armR.rx': .3, 'armR.rz': .2, 'head.rx': -.3, 'head.ry': -.3, 'fx.dim': 0 }, 'x'], [b(14.75), {}, 's'],
        [b(15), { 'head.rz': -.5, 'head.ry': .1, 'head.rx': 0, 'armR.rx': 0, 'armR.rz': 0 }, 'x'],
        [b(16), { 'head.rz': 0, 'armL.rx': -1.4, 'armL.rz': .3, 'ringA.s': .5, 'fx.glow': 1.5 }, 'x'], [b(16.5), {}, 's'],
        [b(17), { 'armR.rx': .9, 'armR.rz': -.4, 'head.ry': .3, 'fx.glow': 1.8 }, 'b'], [b(17.5), { 'armR.rx': .5, 'armR.rz': -.1, 'fx.glow': 1 }, 's'],
        [b(18), { 'armR.rx': 1.6, 'armR.rz': -.2, 'armR.ry': -.5, 'head.ry': .1, 'head.rx': .2, 'fx.glow': 1.8 }, 'b'], [b(18.5), { 'armR.rx': .4, 'armR.ry': 0, 'fx.glow': 1 }, 's'],
        [b(19), { 'armL.rx': -.3, 'armL.rz': .1, 'rider.crouch': .35, 'head.rx': .3, 'fx.glow': 1.8 }, 'b'], [b(19.5), { 'rider.crouch': .1, 'head.rx': .05, 'fx.glow': 1 }, 's'],
        [b(20), Object.assign({ 'head.ry': .2, 'head.rx': .05, 'fx.dim': .25, 'ringA.s': .3, 'fx.glow': .8 }, SHH), 'x'], [b(21), {}, 's'],
        [b(22.5), Object.assign({}, READ, { 'armR.rx': 0, 'armR.rz': 0, 'armL.rx': 0, 'armL.rz': 0, 'ringA.s': 0, 'fx.dim': 0, 'fx.glow': 0, 'rider.crouch': .12 }), 'x'], [1, {}, 's']]),
        { 'demo.px': [[0, 0], [b(7.5), 0], [b(11), 6, 's'], [b(21), 6], [1, 0, 's']], 'lift.py': fnk(t => 1.4 * bump(t, b(8), b(11.5)), 384) });
      plus(tr, 'armR.ry', t => .2 * Math.sin(t * L * 2 * TAU) * bump(t, b(14), b(15)), 384);
      return { name: 'Out of the Reader', len: L, q: 'bar', mouthOpen: 4, tr,
        ev: [[0, 'mouth_rise'], [b(3), 'mouth_part'], [b(4), 'mouth_open'], [b(6), 'mouth_out'], [b(8), 'glyph'], [b(9), 'mouth_close'], [b(12), 'glyph'], [b(14.5), 'glyph'], [b(16), 'glyph'],
          [b(17), 'summon', 'Margin Owl'], [b(18), 'summon', 'Inkfrost Moth'], [b(19), 'summon', 'Footnote Hare'], [b(20), 'summon', 'Hushwren']],
        line: 'Shh. You came for the last word. Everyone does. Nobody leaves with it.',
        note: 'The Reader opens and Hush is drawn out of it wings folded, its head turned all the way round, still looking back into the mouth. On the bar the head swivels slowly round to you and the spectacles light. It glides forward without a sound and settles, lifts the quill to its beak (shh), tilts its head, writes a word in the air, tilts the other way. Then it raises the book, the letters overhead swell, and it calls four on four beats: the quill flicked out for the Margin Owl, a line drawn low across the air for the Inkfrost Moth, a bow over the book for the Footnote Hare, and shh again for the Hushwren. Then it goes back to reading.' }; },
    select_pose: { name: 'Picked', len: 8, loop: true, q: 'bar',
      tr: { 'lift.py': osc(.7, 2, 0), 'rider.crouch': { k: [[0, .08]], o: [[-.03, 8, 0, 2]] }, 'upper.ry': .3, 'head.ry': { k: [[0, .5]], o: [[.06, 1, .3]] }, 'head.rz': osc(.15, 1, 0), 'head.rx': -.05,
        'armL.rx': -.6, 'armL.rz': .3, 'armR.rx': .15, 'armR.ry': osc(.15, 4, 0), 'tail.ry': osc(.12, 2, 0), 'ringA.s': osc(.06, 2, 0) },
      note: 'Standing to its full height, three-quarter to you, the open book held out in the front wing and the quill up high still writing. The head turns to you with one slow owl tilt across the eight beats; the letters overhead breathe.' },
    summon_in: S => { const tr = seq([[0, {}], [.15, { 'armR.rx': .4, 'armR.rz': .2, 'head.rx': -.2, 'head.ry': -.2 }, 's'], [.4, { 'armR.rx': .6, 'armR.rz': -.1, 'head.rx': -.1 }, 's'],
        [.5, { 'armR.rx': 1.3, 'armR.rz': -.5, 'head.ry': .3, 'head.rx': .05, 'upper.ry': .1, 'ringA.s': .3, 'fx.glow': 1.8 }, 'b'], [.7, { 'armR.rx': 1.0, 'fx.glow': .8, 'ringA.s': .15 }, 's'], [1, {}, 's']]);
      plus(tr, 'armR.ry', t => .22 * Math.sin(t * 2 * 2 * TAU) * bump(t, .1, .45));
      return { name: 'Writes its name in the air', len: 2, q: 'beat', tr, ev: [[.25, 'glyph'], [.5, 'summon']], note: 'The quill writes a name in the air in two quick loops, the head following it, then flicks it out over the book on the beat and the summon drops from the words.' }; },
    victory: S => { const L = 8, b = n => n / L;
      const tr = merge(seq([[0, {}], [b(1), { 'rider.crouch': .3, 'upper.rx': .1 }, 's'],
        [b(2), { 'rider.crouch': -.1, 'rider.py': 2.5, 'upper.rx': 0, 'armL.rz': 2.0, 'armL.rx': -.3, 'armR.rz': .5, 'armR.rx': -.2, 'tail.sx': .35, 'tail.rx': -.3, 'ringA.s': .6, 'lift.py': 3, 'head.rx': -.15, 'fx.glow': 2 }, 'x'],
        [b(6), { 'rider.py': 1, 'armL.rz': 1.6, 'armR.rz': .3, 'ringA.s': .4, 'lift.py': 2, 'fx.glow': 1 }, 's'],
        [b(7), Object.assign({}, READ, { 'rider.py': 0, 'armL.rz': 0, 'armL.rx': 0, 'armR.rz': 0, 'armR.rx': 0, 'tail.sx': 0, 'tail.rx': 0, 'ringA.s': 0, 'lift.py': 0, 'rider.crouch': .15, 'fx.glow': 0 }), 'x'], [1, {}, 's']]),
        { 'demo.ry': turn(b(2), b(6), TAU, 's') });
      plus(tr, 'head.ry', t => -M.at(turn(b(2), b(6), TAU, 's'), t, 1), 256);
      return { name: 'Victory: the book closes on you', len: L, q: 'bar', tr, ev: [[b(2), 'victory'], [b(4), 'glyph']],
        note: 'It spreads its wings to their full span and rises a little off the card while the letters open into a crown, then turns one slow full circle with its eyes never leaving you. It folds its wings and goes back to reading, as if you were never there.' }; },
    defeat: { name: 'Defeat: the last word falls', len: 8, q: 'bar',
      tr: seq([[0, {}], [.1, { 'upper.rx': -.25, 'head.rx': -.35, 'board.rx': .2, 'lift.px': -2, 'armL.rz': .6, 'armR.rz': .4, 'tail.sx': .3, 'fx.dim': .3 }, 'o'],
        [.3, { 'rider.crouch': 1.1, 'upper.rx': .3, 'head.rx': .55, 'armL.rz': -.05, 'armL.rx': -.4, 'armR.rz': 2.3, 'armR.rx': 0, 'tail.sx': 0, 'ringA.py': -3, 'ringA.s': -.3, 'board.rx': -.05, 'lift.px': 0, 'lift.py': -4, 'fx.dim': .55, 'fx.trail': -1 }, 's'],
        [.56, { 'head.ry': -1.4, 'head.rx': .4 }, 'x'], [.8, { 'lift.py': -7, 'fx.dim': .75, 'ringA.py': -4, 'board.rx': 0 }, 's'],
        [1, { 'rider.crouch': 1.1, 'upper.rx': .3, 'head.rx': .4, 'head.ry': -1.4, 'armL.rz': -.05, 'armL.rx': -.4, 'armR.rz': 2.5, 'armR.rx': 0, 'ringA.py': -4, 'ringA.s': -.3, 'lift.py': -7.5, 'fx.dim': .8, 'fx.trail': -1 }, 's']]),
      ev: [[.05, 'ko'], [.1, 'defeat']], note: 'Struck, its feathers flare once; then it sinks to its knees on the sinking card, wings drooping round the book, the halo of letters falling and shrinking round its head. Slowly the head turns away from you, the last word unread. It stays on the card.' },
    meet_talk: { name: 'Speaks, barely', len: 4, loop: true, q: 'bar',
      tr: { 'lift.py': osc(.4, 1, 0), 'rider.crouch': .12, 'head.rx': { k: [[0, .05]], o: [[.04, 4, 0]] }, 'head.rz': osc(.12, 1, .25), 'head.ry': .25,
        'armR.rx': { k: [[0, .15]], o: [[.1, 2, 0]] }, 'armR.ry': osc(.15, 2, .25), 'armL.rx': -.25, 'tail.ry': osc(.1, 1, 0), 'ringA.s': osc(.04, 1, 0) },
      note: 'Hardly moves to speak: a small nod on each beat, one slow tilt of the head across the bar, the quill gesturing as if underlining the words.' },
    hit_heavy: { name: 'Hit, heavy (puffs up)', len: 1.5, q: 'now', add: true,
      tr: seq([[0, {}], [.12, { 'upper.rx': -.3, 'head.rx': -.3, 'head.ry': .6, 'torso.s': .07, 'armL.rz': .9, 'armR.rz': .5, 'tail.sx': .4, 'tail.rx': -.3, 'board.rx': .35, 'board.ry': .3, 'lift.px': -2, 'lift.rx': .2, 'ringA.s': .25, 'fx.dim': .45 }, 'o'],
        [.4, { 'upper.rx': .1, 'head.rx': .05, 'head.ry': -.4, 'torso.s': .04, 'armL.rz': .2, 'armR.rz': .1, 'tail.sx': .15, 'tail.rx': 0, 'board.rx': -.15, 'board.ry': -.08, 'lift.px': -.5, 'lift.rx': 0, 'ringA.s': .1, 'fx.dim': .2 }, 's'],
        [.7, { 'torso.s': .01, 'head.ry': 0, 'upper.rx': 0, 'head.rx': 0, 'tail.sx': 0, 'board.rx': .04, 'board.ry': 0, 'lift.px': 0, 'ringA.s': 0, 'fx.dim': 0 }, 's'], [1, {}, 'e']]),
      ev: [[.05, 'hit', 'heavy']], note: 'Struck, it puffs up to twice its size the way owls do, wings and tail flared, and the head snaps round to glare at where the blow came from before it smooths its feathers down.' },
    // ---- shared moves it does its own way
    cruise: { name: 'Glide', len: 2, loop: true, q: 'beat', mood: true,
      tr: { 'lift.py': osc(.6, 1, 0), 'rider.crouch': { k: [[0, .2]], o: [[-.04, 2, 0, 2]] }, 'upper.rx': .08, 'armL.rz': { k: [[0, .35]], o: [[.05, 1, 0]] }, 'armL.rx': -.2, 'armR.rz': .15,
        'tail.rx': -.1, 'tail.ry': osc(.08, 1, 0), 'head.rx': .05, 'head.ry': osc(.35, 1, .25), 'fx.trail': .5 },
      note: 'It glides rather than rides: body level, the book wing a little out like a sail, and the head slowly sweeping the road from side to side.' },
    air: { name: 'In the air (wing beats)', len: 2, loop: true, q: 'now',
      tr: { 'rider.crouch': .15, 'rider.py': { k: [[0, 1.6]], o: [[.5, 1, .25]] }, 'board.py': .8, 'armL.rz': { k: [[0, 1.3]], o: [[.5, 1, 0]] }, 'armR.rz': { k: [[0, .25]], o: [[.3, 1, 0]] }, 'armR.rx': -.2,
        'tail.sx': .25, 'tail.rx': -.15, 'head.rx': -.05, 'lift.py': osc(.5, 1, 0), 'demo.py': { k: [[0, 19]], o: [[2.5, 1, .05]] }, 'ringA.s': .1 },
      note: 'In the air it opens both wings and beats them once every two beats, slow and silent, tail fanned to steer.' },
    land: { name: 'Land (a feather)', len: 1, unit: 'beat', q: 'now',
      tr: seq([[0, { 'demo.py': 3 }], [.12, { 'rider.crouch': .35, 'armL.rz': 1.1, 'armR.rz': .35, 'tail.sx': .3, 'torso.rx': .1, 'lift.py': -.6, 'demo.py': 0 }, 'q'],
        [.5, { 'rider.crouch': .15, 'armL.rz': .4, 'armR.rz': .1, 'tail.sx': .1, 'torso.rx': 0, 'lift.py': .2 }, 's'], [1, {}, 's']]),
      ev: [[.12, 'land', 'light']], note: 'Wings out to brake, it settles onto the card like a feather. Barely a bend in the knees.' },
    land_heavy: { name: 'Land, heavy (wings brake)', len: 1.5, unit: 'beat', q: 'now',
      tr: seq([[0, { 'demo.py': 8 }], [.12, { 'rider.crouch': .7, 'upper.rx': .25, 'armL.rz': 1.8, 'armL.rx': -.4, 'armR.rz': .6, 'armR.rx': -.3, 'tail.sx': .45, 'tail.rx': -.35, 'lift.py': -1.6, 'demo.py': 0, 'ringA.py': -2, 'fx.glow': .6 }, 'q'],
        [.45, { 'rider.crouch': .4, 'upper.rx': .1, 'armL.rz': .9, 'armR.rz': .3, 'armL.rx': -.1, 'armR.rx': 0, 'tail.sx': .2, 'tail.rx': 0, 'ringA.py': .5, 'lift.py': .3, 'fx.glow': .2 }, 's'],
        [.75, { 'rider.crouch': .1, 'upper.rx': 0, 'armL.rz': .2, 'armR.rz': 0, 'tail.sx': 0, 'ringA.py': 0, 'lift.py': 0, 'fx.glow': 0 }, 's'], [1, {}, 's']]),
      ev: [[.12, 'land', 'heavy']], note: 'A big drop: it throws both wings wide and fans the tail to brake, sinks deep but slow, and the halo of letters dips and floats back up after it.' },
    look_back: { name: 'Look back (head right round)', len: 2, q: 'beat', add: true,
      tr: seq([[0, {}], [.25, { 'head.ry': -2.6 }, 'o'], [.7, { 'head.ry': -2.55 }, 's'], [1, {}, 's']]),
      note: 'The body never moves: only the head swivels right round to look behind, and back.' },
    spin_360: (S, base) => { const tr = Object.assign({}, base.tr), dr = tr['demo.ry'];
      tr['head.ry'] = fnk(t => t >= .995 ? 0 : -(M.at(dr, t, 1) + (tr['upper.ry'] ? M.at(base.tr['upper.ry'], t, 1) : 0)), 120);
      return Object.assign({}, base, { tr, name: '360 Spin (the head stays on you)', note: 'The card and body turn a full circle; the owl\'s head turns against it the whole way, so its eyes never leave you.' }); },
    stun: { name: 'Stunned (the head stays level)', len: 4, loop: true, q: 'now',
      tr: { 'board.rx': osc(.3, 4, 0), 'board.rz': osc(.16, 3, .2), 'board.ry': osc(.14, 2, .5), 'lift.py': { k: [[0, -1.2]], o: [[.8, 4, 0, 1]] }, 'rider.crouch': { k: [[0, .4]], o: [[.06, 4, 0]] },
        'upper.rz': osc(.08, 3, .3), 'head.rz': osc(-.08, 3, .3), 'upper.rx': osc(-.06, 4, .1), 'head.rx': osc(.06, 4, .1), 'armL.rz': { k: [[0, 1.0]], o: [[.3, 4, 0]] }, 'armR.rz': { k: [[0, .3]], o: [[.2, 4, .5]] },
        'tail.ry': osc(.4, 4, 0), 'ringA.s': -.1, 'fx.dim': .3, 'fx.trail': -.4 },
      note: 'The card wobbles and the body sways with it, wings out for balance, but the owl\'s head stays perfectly level and still, staring.' }
  }
});
})(typeof window !== 'undefined' ? window : globalThis);
// ---------- Motion cast: Juno, Storm Courier (Kite Steppe, Wind). DESIGN ONLY. Parts: card trail legs torso armL armR head scarf kite.
// How she moves: small, quick and light as a blown letter. She bounces on the off-beats, pops far higher than her size, and lets the kite
// carry her: every big move starts with the kite taking the wind and ends with the tall bent hat and the scarf whipping after her.
// Seen on the sheets: her back arm (armR) is tucked into the jacket and mailbag (almost nothing of it is left after the parts are deduped), so she
// talks, waves and points with her front hand, the one holding the kite string. The string is part of that arm (shoulder 3.6, 14.6, 0 to the kite
// at about -9.6, 39.4, -5), so K() moves the kite with the hand whenever the arm turns. For her raised arm: armL.rx > 0 brings the kite
// down in front of her, armL.rx < 0 lifts it straight up and back, armL.rz < 0 swings it out ahead (+x), armL.rz > 0 back over her head.
// The kite keeps its own sway, and its painted eye turns (kite.ry) to look back. Tempo 120/132/104: snap and air.
(function (G) {
'use strict';
const M = G.DSMotion, { poses, merge, osc, TAU, PI } = M;
const B = (b, L) => b / L;
const V0 = [-13.2, 24.8, -5];
const rot = (v, rx, ry, rz) => { let [x, y, z] = v, c = Math.cos(rz), s = Math.sin(rz); [x, y] = [x * c - y * s, x * s + y * c];
  c = Math.cos(ry); s = Math.sin(ry); [x, z] = [x * c + z * s, -x * s + z * c]; c = Math.cos(rx); s = Math.sin(rx); [y, z] = [y * c - z * s, y * s + z * c]; return [x, y, z]; };
// how far the kite moves when the string arm turns (three.js XYZ order, like the rig)
const kOff = (rx, ry, rz) => { const w = rot(V0, rx || 0, ry || 0, rz || 0); return [w[0] - V0[0], w[1] - V0[1], w[2] - V0[2]]; };
// keep the kite on the end of the string in a list of poses (any kite.p* the pose names is added on top)
const K = list => list.map(([t, p, e]) => { const q = Object.assign({}, p), rx = p['armL.rx'] || 0, ry = p['armL.ry'] || 0, rz = p['armL.rz'] || 0;
  if (rx || ry || rz) { const w = kOff(rx, ry, rz); q['kite.px'] = (p['kite.px'] || 0) + w[0]; q['kite.py'] = (p['kite.py'] || 0) + w[1]; q['kite.pz'] = (p['kite.pz'] || 0) + w[2]; }
  return [t, q, e]; });
const KP = (list, opt) => poses(K(list), opt);
// a held string arm (rx0, rz0) with a small tug oscillating on top (a, b: rx and rz amplitude): arm and kite tracks for loops
const KO = (rx0, rz0, a, b, cyc, ph, kite) => { kite = kite || {}; const w = kOff(rx0, 0, rz0), y = 24.8, z = -5, x = -13.2;
  return { 'armL.rx': { k: [[0, rx0]], o: [[a, cyc, ph]] }, 'armL.rz': { k: [[0, rz0]], o: [[b, cyc, ph]] },
    'kite.px': { k: [[0, w[0]]], o: [[-y * b, cyc, ph]].concat(kite.px || []) }, 'kite.py': { k: [[0, w[1]]], o: [[x * b - z * a, cyc, ph]].concat(kite.py || []) },
    'kite.pz': { k: [[0, w[2]]], o: [[y * a, cyc, ph]].concat(kite.pz || []) } }; };
const circle = (b0, b1, L, R, dir) => { const px = [[0, 0], [b0 / L, 0]], pz = [[0, 0], [b0 / L, 0]], ry = [[0, 0], [b0 / L, 0]], N = 12;
  for (let i = 1; i <= N; i++) { const u = i / N, s = u * u * (3 - 2 * u), th = TAU * s, t = (b0 + (b1 - b0) * u) / L;
    px.push([t, R * Math.sin(th), 'l']); pz.push([t, dir * R * (1 - Math.cos(th)), 'l']); ry.push([t, -dir * th, 'l']); }
  px.push([1, 0]); pz.push([1, 0]); ry.push([1, -dir * TAU]); return { 'demo.px': px, 'demo.pz': pz, 'demo.ry': ry }; };
const L20 = 20;
M.cast('juno', {
  name: 'Juno', about: 'Small, quick and light as a blown letter: off-beat bounces, pops higher than her size, talks with her kite hand; the kite takes the wind first and the bent hat and scarf whip after.',
  style: { w: .22, snap: .8, float: .9, flair: .7, bounce: .8, lean: .7, tuck: .75, arms: 'none', spin: 1, el: 'Wind', glow: 0xb8f4ff, accent: 0xa8302a },
  clips: {
    idle: S => ({ len: 4, loop: true, q: 'bar', mood: true, name: 'Bouncing on her toes, string in hand',
      tr: Object.assign({ 'lift.py': osc(.9, 1, 0), 'lift.rz': osc(.03, 2, .1), 'lift.rx': osc(.02, 1, .25),
        'rider.py': { k: [[0, .3]], o: [[.3, 4, 0, 1]] }, 'rider.crouch': { k: [[0, .15]], o: [[-.12, 4, 0, 2]] },
        'torso.rx': { k: [[0, .05]], o: [[-.03, 4, .06, 2]] }, 'torso.ry': osc(.06, 2, .2), 'head.rx': osc(-.07, 4, .12, 2), 'head.rz': osc(.06, 2, .3), 'head.ry': { k: [[0, .12]], o: [[.28, 1, 0]] },
        'kite.rz': osc(.14, 1, .2), 'kite.ry': osc(.3, 1, .5), 'kite.rx': osc(.06, 2, .1), 'scarf.rz': osc(.12, 4, .2), 'scarf.ry': osc(.16, 2, 0) },
        KO(0, 0, .06, .05, 2, 0, { py: [[1.2, 1, .25]] })),
      note: 'Up on her toes between the beats and down into her knees on them, giving the string a little tug every other beat, the mailbag swinging and the hat wobbling; overhead the kite swings and its painted eye turns to look back at you.' }),
    fidget_a: { name: 'Asks the kite which way', len: 8, q: 'bar',
      tr: KP([[0, {}], [B(.75, 8), { 'rider.crouch': .3, 'armL.rx': -.25, 'head.rx': -.3, 'head.ry': -.2 }, 'o'],
        [B(1.5, 8), { 'rider.py': .5, 'rider.crouch': .12, 'armL.rx': .95, 'armL.rz': .1, 'kite.rx': -.3, 'head.rx': -.45, 'head.ry': -.1 }, 'b'],
        [B(3, 8), { 'rider.crouch': .15, 'armL.rx': 1, 'armL.rz': .1, 'kite.rx': -.25, 'kite.ry': .5, 'head.rx': -.4, 'head.ry': -.15, 'head.rz': .16, 'fx.glow': .6 }, 's'],
        [B(3.5, 8), { 'rider.crouch': .15, 'armL.rx': 1, 'armL.rz': .1, 'kite.rx': .2, 'kite.ry': .5, 'head.rx': -.4, 'head.ry': -.15, 'head.rz': .16 }, 'o'],
        [B(4, 8), { 'rider.crouch': .15, 'armL.rx': 1, 'armL.rz': .1, 'kite.rx': -.35, 'kite.ry': .5, 'head.rx': -.4, 'head.ry': -.15, 'head.rz': .1 }, 'o'],
        [B(5, 8), { 'rider.crouch': .2, 'armL.rx': .9, 'armL.rz': .1, 'kite.ry': .3, 'head.rx': -.2, 'head.ry': .1, 'head.rz': -.14, 'upper.ry': .1 }, 's'],
        [B(5.5, 8), { 'rider.crouch': .25, 'armL.rx': .9, 'armL.rz': .1, 'kite.ry': .3, 'head.rx': .15, 'head.ry': .1, 'head.rz': -.14, 'upper.ry': .1 }, 'o'],
        [B(6, 8), { 'rider.py': 1.6, 'rider.crouch': -.12, 'armL.rx': -.35, 'kite.py': 2, 'head.rx': -.4, 'scarf.rz': .35 }, 'o'],
        [B(7.25, 8), { 'rider.crouch': .32, 'head.rx': -.05, 'scarf.rz': .1 }, 'i'], [1, {}, 'e']]),
      ev: [[B(3, 8), 'glyph'], [B(7.25, 8), 'land', 'light']],
      note: 'She reels the kite down in front of her and looks it in the eye; the painted eye turns to her and nods twice, she nods back with a squint, then flings it up into the wind again and lands a little hop.' },
    fidget_b: { name: 'The wind changes its mind', len: 8, q: 'bar',
      tr: KP([[0, {}], [B(1, 8), { 'armL.rz': -.3, 'kite.px': 4, 'kite.rz': -.5, 'upper.rz': -.12, 'head.ry': .35, 'head.rx': -.3, 'rider.crouch': .1 }, 'o'],
        [B(1.5, 8), { 'armL.rz': -.4, 'armL.rx': -.1, 'kite.px': 5, 'kite.rz': -.55, 'rider.py': 1.4, 'rider.crouch': -.18, 'upper.rz': -.18, 'head.rx': -.45, 'head.ry': .3, 'scarf.rz': .3 }, 'o'],
        [B(2.5, 8), { 'armL.rz': -.2, 'kite.px': 2, 'kite.rz': -.25, 'rider.crouch': .5, 'upper.rx': -.18, 'head.rx': -.35, 'scarf.rz': .45 }, 's'],
        [B(3.5, 8), { 'armL.rz': .4, 'kite.px': -5, 'kite.rz': .6, 'rider.crouch': .35, 'upper.rz': .14, 'upper.ry': -.3, 'head.ry': -.55, 'head.rx': -.4, 'scarf.rz': -.2, 'scarf.ry': .5 }, 'x'],
        [B(4.5, 8), { 'armL.rz': .25, 'kite.px': -3, 'kite.rz': .35, 'rider.ry': -.6, 'rider.crouch': .45, 'upper.ry': -.2, 'head.ry': -.4, 'head.rx': -.35, 'scarf.ry': .3 }, 'b'],
        [B(5.5, 8), { 'armL.rx': -.3, 'kite.py': 1.5, 'rider.crouch': .2, 'head.rx': -.55, 'head.ry': -.1 }, 's'],
        [B(6.25, 8), { 'armL.rx': -.2, 'kite.py': 1, 'rider.crouch': .15, 'upper.ry': .2, 'head.ry': .35, 'head.rz': -.12, 'scarf.rz': .55, 'scarf.ry': .45 }, 'o'],
        [B(7, 8), { 'rider.crouch': .2, 'scarf.rz': .12, 'head.ry': .15 }, 's'], [1, {}, 's']]),
      note: 'The kite lurches out ahead and pulls her up on tiptoe; she leans back and hauls. Then the wind swings round behind and drags her half about on the card, until the kite settles high and still. She tosses her head so the scarf flicks out, as if she meant it all along.' },
    taunt: { name: 'Return to sender', len: 2, q: 'beat',
      tr: KP([[0, {}], [.2, { 'rider.crouch': .3, 'armL.rx': -.45, 'armL.rz': .2, 'upper.ry': -.2, 'head.ry': -.2, 'head.rx': -.2 }, 'o'],
        [.5, { 'rider.crouch': .45, 'armL.rx': 1, 'armL.rz': -.35, 'kite.rx': .5, 'upper.ry': .3, 'head.ry': .3, 'head.rx': .15, 'scarf.rz': .35, 'fx.glow': .9 }, 'o'],
        [.72, { 'rider.crouch': .2, 'armL.rx': .85, 'armL.rz': -.3, 'kite.rx': .35, 'upper.ry': .28, 'head.ry': .3, 'head.rz': -.18 }, 's'], [1, {}, 's']]),
      ev: [[.5, 'taunt']], note: 'She winds the kite back and then, stamping on the beat, sends it diving straight at you with its eye glaring, and yanks it home with a tilt of the hat: returned to sender.' },
    signature: { name: 'Air Mail (signature: kite tow, double heelflip, 540)', len: 3, unit: 'sim', q: 'now', grp: 'Specials',
      tr: merge(KP([[0, { 'rider.crouch': .8, 'torso.rx': .3 }], [.08, { 'rider.crouch': .95, 'torso.rx': .35, 'kite.py': -3, 'armL.rx': .2, 'head.rx': -.3 }, 'i'],
        [.16, { 'rider.py': 3, 'rider.crouch': -.25, 'armL.rx': -.45, 'kite.py': 4, 'kite.rz': .2, 'head.rx': -.4, 'demo.py': 12, 'fx.trail': 1.5, 'scarf.rz': .4 }, 'o'],
        [.4, { 'rider.py': 7, 'board.py': 3, 'rider.crouch': .6, 'armL.rx': -.4, 'kite.py': 5, 'head.rx': .35, 'demo.py': 34, 'fx.glow': 1.5, 'fx.trail': 2, 'scarf.rz': .6 }, 'o'],
        [.6, { 'rider.py': 7.5, 'board.py': 3, 'rider.crouch': .35, 'armL.rx': -.35, 'kite.py': 4, 'head.rx': -.25, 'demo.py': 36, 'fx.glow': 2, 'fx.trail': 2, 'scarf.rz': .5 }, 's'],
        [.78, { 'rider.py': 3, 'rider.crouch': .3, 'armL.rx': -.1, 'kite.py': 2, 'demo.py': 14, 'fx.glow': 1 }, 's'],
        [.9, { 'rider.crouch': .85, 'torso.rx': .35, 'armL.rx': .15, 'lift.py': -1.2, 'demo.py': 0 }, 'i'], [1, {}, 'b']]),
        { 'demo.ry': [[0, 0], [.16, 0], [.82, 3 * PI, 'x'], [1, 3 * PI]], 'board.rx': [[0, 0], [.2, 0], [.78, 2 * TAU, 's'], [1, 2 * TAU]] }),
      ev: [[.16, 'pop'], [.18, 'trick', 'Air Mail'], [.4, 'element'], [.9, 'land', 'special']],
      note: 'The kite dips, catches a gust and tows her straight up by her outstretched arm, far higher than a gnome should go; tucked under it she spins a full 540 while the card double heelflips below, then lets the string run and drops onto the card as it comes round.' },
    story_entrance: { name: 'Out of the Courier, with one letter nobody claims', len: L20, q: 'bar', mouthOpen: 4,
      tr: merge(KP([[0, { 'rider.crouch': 1, 'upper.rx': .3, 'head.rx': .4, 'armL.rx': .4, 'kite.py': -4, 'fx.dim': .4 }],
        [B(4, L20), { 'rider.crouch': 1, 'upper.rx': .3, 'head.rx': .4, 'armL.rx': .4, 'kite.py': -4, 'fx.dim': .3 }, 's'],
        [B(4.75, L20), { 'rider.crouch': .8, 'upper.rx': .15, 'head.rx': -.3, 'armL.rx': -.45, 'kite.py': 4, 'kite.rz': .3, 'fx.dim': .1 }, 'o'],
        [B(5.5, L20), { 'rider.py': 1.5, 'rider.crouch': -.1, 'head.rx': -.4, 'armL.rx': -.4, 'kite.py': 3, 'scarf.rz': .5 }, 'o'],
        [B(6.5, L20), { 'rider.crouch': .3, 'head.ry': .5, 'head.rx': -.1, 'kite.ry': .5 }, 's'],
        [B(7.5, L20), { 'rider.crouch': .35, 'head.ry': -.3, 'kite.ry': -.4 }, 's'],
        [B(8.5, L20), { 'rider.crouch': .45, 'lift.rx': .3, 'upper.rz': -.08, 'armL.rz': -.2, 'head.ry': .35, 'scarf.rz': .5, 'scarf.ry': .3 }, 's'],
        [B(11, L20), { 'rider.crouch': .45, 'lift.rx': .32, 'upper.rz': -.08, 'armL.rz': -.2, 'head.ry': .3, 'scarf.rz': .5, 'scarf.ry': .3 }, 's'],
        [B(12, L20), { 'rider.crouch': .35, 'head.ry': .15 }, 'o'],
        [B(13, L20), { 'rider.crouch': .3, 'torso.ry': -.3, 'upper.ry': -.15, 'head.ry': -.5, 'head.rx': .45, 'armL.rx': .35, 'kite.rx': .3 }, 's'],
        [B(14, L20), { 'rider.crouch': .3, 'torso.ry': -.25, 'upper.ry': -.15, 'head.ry': -.45, 'head.rx': .5, 'head.rz': .1, 'armL.rx': .55, 'kite.rx': .45, 'kite.ry': -.4, 'fx.glow': 1.1 }, 's'],
        [B(15, L20), { 'rider.crouch': .4, 'upper.ry': .1, 'head.ry': .2, 'head.rx': .1, 'head.rz': .18, 'armL.rx': .3, 'kite.rx': .1, 'scarf.rz': -.1 }, 's'],
        [B(16, L20), { 'rider.crouch': .3, 'head.ry': .25, 'head.rx': -.1, 'head.rz': -.1 }, 's'],
        [B(17, L20), { 'rider.py': 1.4, 'rider.crouch': -.1, 'torso.ry': .35, 'upper.ry': -.25, 'head.rx': -.25, 'head.ry': -.3, 'armL.rx': -.3, 'kite.ry': .6 }, 'o'],
        [B(18, L20), { 'rider.crouch': .4, 'torso.ry': -.4, 'upper.ry': .35, 'head.ry': .35, 'head.rx': 0, 'armL.rz': -.3, 'scarf.rz': .45, 'fx.glow': 1.6 }, 'b'],
        [B(19, L20), { 'rider.crouch': .2, 'head.ry': .2, 'scarf.rz': .1 }, 's'], [1, {}, 's']], { zero: true }),
        circle(8, 12, L20, 14, 1)),
      ev: [[0, 'mouth_rise'], [B(4, L20), 'mouth_open'], [B(5.5, L20), 'mouth_out'], [B(14, L20), 'glyph'], [B(17, L20), 'trick', 'bag flap'], [B(18, L20), 'summon', 'Gale Ferret']],
      line: 'One letter in this bag has no one to take it. I keep carrying it anyway.',
      note: 'The Courier face opens on beat four and the kite comes out first, towing her up after it by her outstretched arm. She rides one quick circle round the mouth to read the wind, stops in front of you, and looks down at the mailbag where the one unclaimed letter is; the wax seal glows and even the kite bends its eye down to look. A small shrug, a hop, a swing of the hip that throws the bag flap open, and the Gale Ferret springs out of the post.' },
    select_pose: S => { const k = KO(-.4, 0, .05, .04, 2, 0, { py: [[1, 1, .25]] }); return { name: 'Picked: kite held high', len: 8, loop: true, q: 'bar',
      tr: Object.assign({ 'lift.py': osc(1.2, 2, 0), 'rider.py': { k: [[0, .2]], o: [[.2, 8, 0, 1]] }, 'rider.crouch': { k: [[0, .15]], o: [[-.1, 8, 0, 2]] },
        'upper.ry': { k: [[0, .35]], o: [[.06, 1, 0]] }, 'head.ry': { k: [[0, .4]], o: [[.1, 1, .2]] }, 'head.rz': { k: [[0, -.14]], o: [[.05, 2, 0]] }, 'head.rx': { k: [[0, -.12]], o: [[-.05, 8, .12, 2]] },
        'scarf.rz': osc(.15, 4, .2), 'scarf.ry': osc(.2, 2, 0), 'kite.ry': { k: [[0, -.9]], o: [[.2, 1, .5]] }, 'kite.rz': osc(.15, 2, 0) }, k),
      note: 'Three-quarter to you, chin up and hat cocked, the kite held high at arm\'s length, bouncing on her toes; the scarf streams and the kite eye swings round to look at you.' }; },
    summon_in: { name: 'Special delivery', len: 2, q: 'beat',
      tr: KP([[0, {}], [.2, { 'armL.rx': -.35, 'rider.crouch': .35, 'head.rx': -.35, 'upper.ry': -.1 }, 'o'],
        [.5, { 'armL.rx': 1.05, 'armL.rz': -.25, 'kite.rx': .6, 'kite.ry': .3, 'rider.py': .8, 'rider.crouch': .1, 'upper.ry': .25, 'head.ry': .3, 'head.rx': .1, 'scarf.rz': .4, 'fx.glow': 1.8 }, 'o'],
        [.72, { 'armL.rx': .35, 'kite.rx': .15, 'rider.crouch': .25, 'upper.ry': .15, 'head.ry': .2 }, 's'], [1, {}, 's']]),
      ev: [[.5, 'summon']], note: 'She sends the kite up and then swooping down in front of her on the beat, like a post bird dropping a parcel: the summon lands where it dives.' },
    victory: { name: 'Victory: delivered', len: 8, q: 'bar',
      tr: merge(KP([[0, {}], [B(.75, 8), { 'rider.crouch': .7, 'torso.rx': .25, 'head.rx': .2, 'armL.rx': .2 }, 'i'],
        [B(1, 8), { 'rider.py': 4, 'board.py': 2, 'rider.crouch': -.2, 'armL.rx': -.45, 'kite.py': 4, 'lift.py': 6, 'head.rx': -.4, 'scarf.rz': .5, 'fx.glow': 1.6 }, 'o'],
        [B(2, 8), { 'rider.py': 5, 'board.py': 3, 'rider.crouch': .6, 'armL.rx': -.4, 'kite.py': 5, 'lift.py': 9, 'head.rx': .2, 'scarf.rz': .5 }, 's'],
        [B(3, 8), { 'rider.py': 4, 'board.py': 2.5, 'rider.crouch': .15, 'armL.rx': -.4, 'armL.rz': -.25, 'kite.py': 4, 'lift.py': 8, 'head.rx': -.3, 'fx.glow': 1 }, 's'],
        [B(3.5, 8), { 'rider.py': 4, 'board.py': 2.5, 'rider.crouch': .15, 'armL.rx': -.4, 'armL.rz': .25, 'kite.py': 4, 'lift.py': 8, 'head.rx': -.3, 'head.rz': .1 }, 'o'],
        [B(4, 8), { 'rider.py': 3.5, 'board.py': 2, 'rider.crouch': .15, 'armL.rx': -.4, 'armL.rz': -.25, 'kite.py': 3, 'lift.py': 7, 'head.rx': -.25, 'head.rz': -.1 }, 'o'],
        [B(4.75, 8), { 'rider.crouch': .65, 'torso.rx': .2, 'armL.rx': .1, 'lift.py': 0 }, 'i'],
        [B(5.25, 8), { 'rider.py': 1.2, 'rider.crouch': -.05 }, 'o'], [B(5.75, 8), { 'rider.crouch': .3 }, 'i'],
        [B(6.5, 8), { 'rider.crouch': .05, 'armL.rx': -.4, 'kite.py': 1, 'head.rx': -.15, 'head.rz': -.18, 'upper.ry': .3, 'head.ry': .35, 'fx.glow': .8 }, 'b'],
        [B(7.25, 8), { 'rider.crouch': .1, 'armL.rx': -.38, 'kite.py': 1, 'head.rz': -.15, 'upper.ry': .28, 'head.ry': .3 }, 's'], [1, {}, 's']]),
        { 'demo.ry': [[0, 0], [B(1, 8), 0], [B(3.5, 8), TAU, 'x'], [1, TAU]] }),
      ev: [[B(1, 8), 'victory'], [B(4.75, 8), 'land', 'light'], [B(6.5, 8), 'glyph']],
      note: 'The kite yanks her high into the air by her raised arm; she tucks, turns one full circle under it and waves the kite side to side from the top, drops back onto the card with two little bounces, and holds the kite up high with her hat cocked at you: delivered.' },
    defeat: { name: 'Defeat: the string goes slack', len: 8, q: 'bar',
      tr: KP([[0, {}], [.1, { 'upper.rx': -.25, 'head.rx': -.4, 'head.rz': .25, 'board.rx': .25, 'lift.px': -2, 'kite.rz': .4, 'fx.dim': .3 }, 'o'],
        [.3, { 'rider.crouch': 1, 'upper.rx': .08, 'head.rx': .25, 'armL.rx': .45, 'armL.rz': .15, 'kite.rz': .6, 'kite.rx': .3, 'board.rx': -.08, 'lift.py': -4, 'fx.dim': .55, 'fx.trail': -1 }, 's'],
        [.55, { 'rider.crouch': 1, 'upper.rx': .1, 'head.rx': .3, 'head.rz': .1, 'armL.rx': .75, 'armL.rz': .2, 'kite.rz': .9, 'kite.rx': .5, 'lift.py': -6, 'fx.dim': .68, 'fx.trail': -1 }, 's'],
        [.8, { 'rider.crouch': 1, 'upper.rx': .12, 'head.rx': .32, 'head.rz': .12, 'armL.rx': .9, 'armL.rz': .2, 'kite.rz': 1, 'kite.rx': .6, 'lift.py': -7, 'lift.rz': -.08, 'fx.dim': .78, 'fx.trail': -1 }, 's'],
        [1, { 'rider.crouch': 1, 'upper.rx': .12, 'head.rx': .32, 'head.rz': .12, 'armL.rx': .9, 'armL.rz': .2, 'kite.rz': 1, 'kite.rx': .6, 'lift.py': -7.5, 'fx.dim': .8, 'fx.trail': -1 }, 's']], { zero: false }),
      ev: [[.05, 'ko'], [.1, 'defeat']], note: 'Knocked down to her knees on the sinking card, hat drooping over her face. Her string arm sinks and the kite comes down with it, tipping over until its eye looks at the ground. She stays on the card.' },
    meet_talk: S => ({ name: 'Talking at the ring', len: 4, loop: true, q: 'bar',
      tr: Object.assign({ 'lift.py': osc(.7, 1, 0), 'rider.py': { k: [[0, .15]], o: [[.15, 4, 0, 1]] }, 'rider.crouch': { k: [[0, .15]], o: [[-.08, 4, 0, 2]] },
        'upper.ry': { k: [[0, .15]], o: [[.06, 1, .2]] }, 'head.rx': osc(.08, 4, .1), 'head.ry': { k: [[0, .2]], o: [[.12, 1, 0]] }, 'head.rz': osc(.06, 2, .5),
        'torso.ry': osc(.05, 2, .3), 'scarf.rz': osc(.12, 4, .2), 'kite.ry': { k: [[0, -.7]], o: [[.25, 1, 0]] }, 'kite.rz': osc(.1, 1, .3) }, KO(.15, -.1, .18, .12, 2, .1)),
      note: 'Talks fast and with her kite hand: every point made with a little jab of the string, so the kite bobs along with her words; the hat nods on each beat and the kite eye keeps watching you.' }),
    hit_heavy: { name: 'Hit, heavy (blown like a leaf)', len: 1.5, q: 'now', add: true,
      tr: KP([[0, {}], [.1, { 'upper.rx': -.22, 'head.rx': -.3, 'head.rz': .22, 'rider.py': 2, 'rider.crouch': .3, 'armL.rz': -.25, 'board.rx': .4, 'board.ry': .5, 'lift.px': -4, 'lift.rz': .2, 'scarf.rz': .6, 'fx.dim': .5 }, 'o'],
        [.35, { 'rider.ry': -.6, 'rider.py': .5, 'rider.crouch': .7, 'upper.rx': .15, 'head.rz': -.15, 'board.ry': -.3, 'board.rx': -.15, 'armL.rz': .1, 'fx.dim': .25 }, 's'],
        [.6, { 'rider.ry': .15, 'rider.crouch': .35, 'board.rx': .08, 'head.rz': .05 }, 's'], [1, {}, 'e']]),
      ev: [[.05, 'hit', 'heavy']], note: 'The blow lifts her right off her feet for a moment, hat whipping; the card spins her half round, she lands crouched and bounces back up, the kite tugging her upright.' },
    // ---------- shared moves she does her own way
    ollie: S => ({ len: 1.5, unit: 'sim', q: 'now', name: 'Ollie (knees to her chin)',
      tr: KP([[0, { 'rider.crouch': .7, 'torso.rx': .3 }], [.12, { 'rider.crouch': -.25, 'rider.py': 2, 'board.rz': .55, 'armL.rx': -.2, 'head.sy': .08, 'demo.py': 5 }, 'o'],
        [.32, { 'rider.py': 5, 'rider.crouch': .75, 'board.rz': -.06, 'board.py': 3, 'armL.rx': -.25, 'head.rx': .2, 'scarf.rz': .45, 'demo.py': 20 }, 'o'],
        [.6, { 'rider.py': 3.5, 'rider.crouch': .4, 'board.py': 2, 'armL.rx': -.15, 'scarf.rz': .35, 'demo.py': 21 }, 's'],
        [.88, { 'rider.crouch': .55, 'torso.rx': .25, 'head.sy': -.06, 'armL.rx': .1, 'demo.py': 2 }, 'i'], [1, {}, 'b']]),
      ev: [[.12, 'pop'], [.88, 'land']], note: 'A pop far bigger than she is: knees right up to her chin, the kite hand thrown up, the hat stretching as she leaves and squashing as she lands.' }),
    kickflip: (S, base) => Object.assign({}, base, { name: 'Kickflip (with a body varial)',
      tr: merge(base.tr, { 'rider.ry': [[0, 0], [.14, 0], [.8, TAU * S.spin, 'x'], [1, TAU * S.spin]], 'scarf.ry': [[0, 0], [.3, .5], [.7, -.3], [1, 0]] }),
      note: 'The card flips once under her while she spins a whole turn of her own above it, the scarf wrapping round, and both land together.' }),
    pop_shuvit: S => ({ len: 1.5, unit: 'sim', q: 'now', wrap: true, name: 'Pop Shuvit (on the spot)',
      tr: merge(KP([[0, { 'rider.crouch': .5 }], [.12, { 'rider.py': 1.8, 'rider.crouch': -.1, 'armL.rx': -.2, 'demo.py': 5 }, 'o'],
        [.45, { 'rider.py': 4.5, 'rider.crouch': .4, 'board.py': .8, 'head.rx': .45, 'head.ry': -.25, 'scarf.ry': .6, 'demo.py': 14 }, 'o'],
        [.85, { 'rider.crouch': .5, 'head.rx': .1, 'demo.py': 1 }, 'i'], [1, {}, 'b']]), { 'board.ry': [[0, 0], [.1, 0], [.75, PI, 'x'], [1, PI]] }),
      ev: [[.12, 'pop'], [.13, 'trick', 'Pop Shuvit'], [.85, 'land']], note: 'A hop and a half-turn shuvit on the spot; in the air she ducks her head to check the address on the bag, scarf whirling.' }),
    air: S => ({ len: 2, loop: true, q: 'now', name: 'In the air (towed by the kite)',
      tr: Object.assign({ 'rider.py': { k: [[0, 2]], o: [[.6, 1, .25]] }, 'rider.crouch': { k: [[0, .45]], o: [[.12, 2, 0]] }, 'board.py': { k: [[0, 1.2]] }, 'board.rz': osc(.06, 1, .1),
        'head.rx': { k: [[0, -.3]], o: [[.06, 1, 0]] }, 'head.ry': osc(.15, 1, .3), 'kite.rz': osc(.2, 1, .2), 'scarf.rz': { k: [[0, .4]], o: [[.15, 2, 0]] },
        'lift.py': osc(.6, 1, 0), 'demo.py': { k: [[0, 22]], o: [[2.5, 1, 0]] } }, KO(-.4, 0, .05, .06, 1, 0, { py: [[1, 1, 0]] })),
      note: 'Hanging off the kite string at arm\'s length: knees up, looking up at the kite as it tows her, swinging a little under it.' }),
    land: S => ({ len: 1, unit: 'beat', q: 'now', name: 'Land (tiptoe double bounce)',
      tr: KP([[0, { 'demo.py': 3 }], [.12, { 'rider.crouch': .5, 'torso.rx': .2, 'head.sy': -.07, 'armL.rx': .15, 'lift.py': -.8, 'demo.py': 0 }, 'i'],
        [.35, { 'rider.py': .9, 'rider.crouch': -.05, 'head.sy': .04, 'armL.rx': -.1, 'scarf.rz': .3 }, 'o'],
        [.55, { 'rider.crouch': .25, 'head.sy': -.03 }, 'i'], [1, {}, 'e']]),
      ev: [[.12, 'land', 'light'], [.55, 'land', 'light']], note: 'Tiptoe: she touches down, bounces once more, and settles, the hat squashing and springing back.' }),
    boost: S => ({ len: 1, q: 'now', unit: 'beat', name: 'Boost (kite tow)',
      tr: KP([[0, {}], [.18, { 'rider.crouch': .55, 'upper.rx': -.2, 'armL.rz': -.35, 'kite.px': 3, 'head.rx': -.2, 'board.rz': -.1, 'fx.trail': 1 }, 'o'],
        [.45, { 'rider.crouch': .4, 'upper.rx': -.25, 'armL.rz': -.4, 'kite.px': 5, 'board.rz': .08, 'scarf.rz': .55, 'demo.px': 6, 'fx.trail': 2, 'fx.glow': 1 }, 'o'],
        [1, { 'demo.px': 10, 'fx.trail': .8 }, 's']]),
      ev: [[.18, 'pop', 'boost']], note: 'The kite surges out ahead on a gust and tows her; she leans back on the string, the scarf snapping straight out.' }),
    stun: S => ({ len: 4, loop: true, q: 'now', name: 'Stunned (tangled in her own kite)',
      tr: Object.assign({ 'board.rx': osc(.3, 4, 0), 'board.ry': { k: [[0, 0], [1, TAU]] }, 'lift.py': { k: [[0, -.8]], o: [[.7, 4, 0, 1]] }, 'rider.crouch': { k: [[0, .6]], o: [[.1, 4, 0]] },
        'upper.rx': osc(-.15, 4, .1), 'head.ry': osc(.35, 2, 0), 'head.rz': osc(.2, 4, .3), 'kite.rz': osc(.6, 2, 0), 'scarf.ry': osc(.5, 2, .25), 'fx.dim': .3, 'fx.trail': -.4 }, KO(0, 0, .1, .3, 2, 0)),
      note: 'Tangled in her own kite: the card turns slowly round under her while the kite swings her arm side to side and the hat flops. She never falls.' })
  }
});
})(typeof window !== 'undefined' ? window : globalThis);
// ---------- Motion cast: Straw, Practice Duelist (Kite Steppe, rival). DESIGN ONLY. Parts: card (the barn door) trail legs (the post) torso head arm.
// How it moves: it does not. Nobody has seen it move. The barn door floats, creaks and flips under it, the crow on the back end of the
// crossbar hops, pecks and caws (the crow is part of 'arm', so the crossbar dips and rocks with the bird's weight), and Straw itself stays
// as rigid as a post. When it does change pose it happens between one frame and the next (ease 'h': held, then stepped), as if you had
// looked away: the head is suddenly cocked, the crossbar suddenly tipped like a raised arm, the whole of it suddenly a little further along.
// Tricks: the door does all the work and the dummy rides it stiff as a plank (rider.rx / rider.rz tilt it whole; never upper.*, which would
// break it off its post). Landings are a thud and a wobble, like a practice dummy on a spring. Only twice does it move slowly where you can
// see it: pointing down your route in its entrance, and slumping in defeat. Seen on the sheets: arm.rz > 0 lifts the front (+x) end of the
// crossbar and dips the crow's end; arm.rx tips the crossbar about its length (the crow bows forward). Tempo 120/132/104.
(function (G) {
'use strict';
const M = G.DSMotion, { poses, merge, osc, TAU, PI } = M;
const B = (b, L) => b / L;
// a channel that snaps between held values: snap(L, [[beat, value], ...]) starts at 0 and ends at `end` (0 unless told)
const snap = (L, list, end) => { const k = [[0, 0]]; for (const [b, v] of list) k.push([b / L, v, 'h']); k.push([1, end == null ? 0 : end, 'h']); return k; };
// the crossbar's dip when the crow lands at beat b, and a little wobble after
const hop = (L, b, d) => [[b / L, 0], [(b + .1) / L, d, 'o'], [(b + .35) / L, -d * .4, 's'], [(b + .6) / L, 0, 'e']];
// Straw has one crossbar ('arm') instead of armL/armR. Every shared move it does not write itself is passed through crossbar():
// the two arms' raise (armL.rz + armR.rz) becomes a tilt of the crossbar, so a one-arm-up grab tips the bar and a both-arms-wide pose
// leaves it level; the arms' other turns are dropped. Nothing else in the move changes.
const crossbar = (S, base) => { if (!base || !base.tr) return base; const tr = {}, L = base.tr['armL.rz'], R = base.tr['armR.rz'];
  for (const c in base.tr) if (!/^arm[LR]\./.test(c)) tr[c] = base.tr[c];
  if (L != null || R != null) { const k = []; for (let i = 0; i <= 40; i++) { const t = i / 40; k.push([t, .15 * ((L == null ? 0 : M.at(L, t, 1)) + (R == null ? 0 : M.at(R, t, 1))), 'l']); } tr['arm.rz'] = k; }
  const bal = base.bal ? Object.fromEntries(Object.entries(base.bal).filter(([c]) => !/^arm[LR]\./.test(c))) : base.bal;
  return Object.assign({}, base, { tr, bal }); };
const L20 = 20;
const def = M.cast('straw', {
  name: 'Straw', about: 'Never seen to move: rigid as its post while the barn door floats and flips under it and the crow does the living. Poses change between frames.',
  style: { w: .6, snap: .95, float: .55, flair: .2, bounce: .05, lean: .3, tuck: .1, arms: 'none', spin: -1, el: 'None', glow: 0xffe08a, accent: 0xa8322a },
  clips: {
    idle: { len: 4, loop: true, q: 'bar', mood: true, name: 'Standing still (the crow is not)',
      tr: { 'lift.py': osc(.5, 1, 0), 'lift.rx': osc(.02, 4, 0, 2), 'lift.rz': osc(.012, 1, .3), 'board.rz': osc(.012, 2, .3),
        'arm.rx': osc(.14, 4, .1, 2), 'arm.rz': { o: [[-.05, 4, 0, 2], [.015, 1, .5]] }, 'fx.glow': osc(.25, 1, 0) },
      note: 'The barn door rocks on the swell and creaks on every beat. Straw does not move at all. The crow on the crossbar bobs on the beat, and the crossbar dips a little under its weight.' },
    fidget_a: { name: 'The crow walks the crossbar', len: 8, q: 'bar',
      tr: { 'arm.rz': [[0, 0]].concat(hop(8, 1, .07), hop(8, 2, .07), hop(8, 3, .09)).concat([[B(7, 8), 0], [B(7.2, 8), .05, 'o'], [1, 0, 'e']]),
        'arm.rx': [[0, 0], [B(3.75, 8), 0], [B(3.9, 8), .3, 'o'], [B(4.1, 8), 0, 's'], [B(4.25, 8), .3, 'o'], [B(4.5, 8), 0, 's'],
          [B(5, 8), 0], [B(5.1, 8), -.25, 'o'], [B(5.3, 8), .18, 's'], [B(5.5, 8), -.1, 's'], [B(6, 8), 0, 'e'], [1, 0]],
        'head.ry': snap(8, [[5, -.9], [6.5, 0]]), 'head.rz': snap(8, [[5, .22], [6.5, 0]]), 'head.rx': snap(8, [[5, .12], [6.5, 0]]),
        'lift.py': osc(.5, 2, 0), 'fx.glow': [[0, 0], [B(4.5, 8), 0], [B(5.5, 8), .8], [B(7, 8), 0]] },
      ev: [[B(1, 8), 'land', 'crow'], [B(2, 8), 'land', 'crow'], [B(3, 8), 'land', 'crow'], [B(5, 8), 'taunt']],
      note: 'The crow hops along the crossbar, one hop a beat, the bar dipping under it, and pecks twice at the straw in the cuff. Then Straw\'s sack head is suddenly turned to look at it, though nobody saw it turn; the crow startles. A beat and a half later the head is facing front again.' },
    fidget_b: { name: 'A little further along', len: 8, q: 'bar',
      tr: { 'lift.px': snap(8, [[2, 3], [4, 6], [7, 0]]), 'rider.ry': snap(8, [[2, .4], [4, .55], [7, 0]]), 'head.rz': snap(8, [[4, .3], [7, 0]]), 'head.rx': snap(8, [[4, .1], [7, 0]]),
        'board.rx': [[0, 0], [B(2, 8), 0], [B(2.1, 8), .06, 'o'], [B(2.6, 8), 0, 'e'], [B(4, 8), 0], [B(4.1, 8), .06, 'o'], [B(4.6, 8), 0, 'e'], [B(7, 8), 0], [B(7.1, 8), .06, 'o'], [1, 0, 'e']],
        'arm.rx': [[0, 0], [B(2, 8), 0], [B(2.1, 8), -.2, 'o'], [B(2.4, 8), .12, 's'], [B(2.8, 8), 0, 'e'], [B(4, 8), 0], [B(4.1, 8), -.25, 'o'], [B(4.4, 8), .15, 's'], [B(4.9, 8), 0, 'e'], [1, 0]],
        'lift.py': osc(.5, 2, 0) },
      ev: [[B(2, 8), 'land', 'creak'], [B(4, 8), 'land', 'creak'], [B(7, 8), 'land', 'creak']],
      note: 'Nothing moves. Then, between one frame and the next, it is a little further along and turned a little more toward you, the door rocking as if it had just been set down and the crow flapping to keep its footing. Then further still, head cocked. Then it is back where it was, as if it had never left.' },
    taunt: { name: 'Head cocked', len: 2, q: 'beat',
      tr: { 'head.rz': snap(2, [[1, -.35], [1.85, 0]]), 'head.ry': snap(2, [[1, .3], [1.85, 0]]), 'head.rx': snap(2, [[1, -.08], [1.85, 0]]),
        'arm.rx': [[0, 0], [.4, 0], [.5, .3, 'o'], [.6, -.05, 's'], [.7, .25, 'o'], [.85, 0, 'e'], [1, 0]], 'fx.glow': [[0, 0], [.4, 0], [.55, 1.2, 's'], [.9, .2], [1, 0]] },
      ev: [[.5, 'taunt']], note: 'The crow caws twice on the beat; when you look back at Straw its sack head is cocked at you, stitched grin and all, the eyes glowing a little warmer. Then it is straight again.' },
    signature: { name: 'Nobody Saw It (signature: barn-door tre flip)', len: 3, unit: 'sim', q: 'now', grp: 'Specials',
      tr: { 'rider.py': [[0, 0], [.12, 0], [.2, 3, 'o'], [.45, 7, 'o'], [.65, 6.5, 's'], [.85, 0, 'i'], [1, 0]],
        'board.py': [[0, 0], [.15, 0], [.25, 2.5, 'o'], [.45, 3, 'o'], [.7, 2.5, 's'], [.85, 0, 'i'], [1, 0]],
        'demo.py': [[0, 0], [.15, 0], [.45, 32, 'o'], [.65, 30, 's'], [.85, 0, 'i'], [1, 0]],
        'board.rz': [[0, 0], [.1, -.12, 's'], [.17, .4, 'o'], [.3, 0, 's'], [1, 0]],
        'board.rx': [[0, 0], [.18, 0], [.78, -TAU, 's'], [1, -TAU]], 'board.ry': [[0, 0], [.18, 0], [.78, -TAU, 's'], [1, -TAU]],
        'rider.rz': [[0, 0], [.2, 0], [.45, -.12, 's'], [.75, .08, 's'], [.85, 0, 's'], [1, 0]],
        'rider.rx': [[0, 0], [.85, 0], [.9, .16, 'o'], [.95, -.08, 's'], [1, 0, 'e']],
        'head.ry': [[0, 0], [.45, PI, 'h'], [.8, 0, 'h'], [1, 0]],
        'arm.rx': [[0, 0], [.15, 0], [.2, -.3, 'o'], [.25, .2, 's'], [.3, -.2, 's'], [.35, .1, 's'], [.45, 0, 'e'], [.86, 0], [.9, .25, 'o'], [1, 0, 'e']],
        'arm.rz': [[0, 0], [.3, 0], [.5, .12, 's'], [.8, 0, 's'], [1, 0]],
        'lift.py': [[0, 0], [.85, 0], [.88, -2, 'i'], [1, 0, 'e']],
        'fx.glow': [[0, 0], [.3, 1], [.45, 2], [.7, 1.5], [.9, .5], [1, 0]], 'fx.trail': [[0, 0], [.2, 2], [.8, 2], [1, 0]] },
      ev: [[.17, 'pop'], [.2, 'trick', 'Nobody Saw It'], [.45, 'glyph'], [.86, 'land', 'special']],
      note: 'The barn door snaps its tail and does a full 360 flip under a scarecrow that hangs in the air as stiff as a post, arms out like a cross, the crow flapping. At the top its head is suddenly turned right round, looking back at you. On the way down it is facing front again. It lands with a thud and a wobble.' },
    story_entrance: { name: 'Out of the Sack Face, already standing there', len: L20, q: 'bar', mouthOpen: 4,
      tr: { 'fx.dim': [[0, .4], [B(4, L20), .3], [B(6, L20), 0, 's'], [1, 0]],
        'head.rx': [[0, .3], [B(8, L20), .3], [B(8.01, L20), 0, 'h'], [1, 0]],
        'head.ry': [[0, 0], [B(8, L20), .45, 'h'], [B(13.5, L20), .45], [B(15.5, L20), .85, 's'], [B(16, L20), 0, 'h'], [1, 0]],
        'head.rz': snap(L20, [[12, .3], [16, 0]]),
        'rider.ry': snap(L20, [[10, .35], [16, .2], [19, 0]]),
        'demo.px': snap(L20, [[10, 6], [12, 12], [19, 0]]),
        'arm.rz': [[0, 0], [B(13.5, L20), 0], [B(15.5, L20), .35, 's'], [B(16, L20), 0, 'h'], [B(18, L20), 0], [B(18.1, L20), -.08, 'o'], [B(18.6, L20), 0, 'e'], [1, 0]],
        'arm.rx': [[0, 0], [B(4, L20), 0], [B(4.5, L20), .1], [B(5, L20), 0], [B(6, L20), .1], [B(6.5, L20), 0],
          [B(9, L20), 0], [B(9.25, L20), .2, 'o'], [B(9.5, L20), 0], [B(9.75, L20), .2, 'o'], [B(10, L20), 0], [B(10.5, L20), .18, 'o'], [B(10.75, L20), 0],
          [B(11, L20), .2, 'o'], [B(11.25, L20), 0], [B(11.75, L20), .22, 'o'], [B(12, L20), 0], [B(12.25, L20), .2, 'o'], [B(12.5, L20), 0],
          [B(17, L20), 0], [B(17.15, L20), -.15, 'o'], [B(17.35, L20), .12, 's'], [B(17.55, L20), -.1, 's'], [B(18, L20), 0], [B(18.12, L20), -.4, 'o'], [B(18.8, L20), 0, 'e'], [1, 0]],
        'board.rx': [[0, 0], [B(10, L20), 0], [B(10.1, L20), .06, 'o'], [B(10.6, L20), 0, 'e'], [B(12, L20), 0], [B(12.1, L20), .06, 'o'], [B(12.6, L20), 0, 'e'], [1, 0]],
        'lift.py': osc(.5, 5, 0), 'fx.glow': [[0, 0], [B(13.5, L20), 0], [B(15, L20), 1.2, 's'], [B(16.5, L20), .3], [B(18, L20), 1.5, 's'], [1, 0]] },
      ev: [[0, 'mouth_rise'], [B(4, L20), 'mouth_open'], [B(5.5, L20), 'mouth_out'], [B(9, L20), 'taunt'], [B(14, L20), 'glyph'], [B(18, L20), 'summon', 'Field Crow']],
      line: '(Its crow speaks for it.) It\'s won more than you have. It can wait longer than you can.',
      note: 'The burlap Sack Face opens on beat four and Straw is simply in it, standing, head bowed, as if it had been there all along. Its head is suddenly up. The crow does the talking, bobbing on every half beat, and each time you look back Straw is a little nearer, a little more turned toward you, its head cocked. Then the one slow thing anyone has seen it do: the crossbar tips like a lifted arm and the head turns to look down your route, the way the kite with the cut string went. In a blink it is straight again, the crow shakes out its feathers and leaps off the bar on the beat: the Field Crow.' },
    select_pose: { name: 'Picked: it is looking at you', len: 8, loop: true, q: 'bar',
      tr: { 'lift.py': osc(.6, 2, 0), 'lift.rx': osc(.02, 8, 0, 2), 'rider.ry': .45, 'head.ry': snap(8, [[4, .55]], 0), 'head.rz': snap(8, [[4, -.15]], 0),
        'arm.rx': osc(.13, 8, .1, 2), 'arm.rz': { o: [[-.05, 8, 0, 2], [.02, 1, .5]] }, 'fx.glow': [[0, 0], [.5, .8, 's'], [1, 0, 's']] },
      note: 'Three-quarter to you, perfectly still on its floating barn door while the crow bobs on the beat. Halfway through the bar its head is turned to look straight at you, and the eyes glow; at the top of the loop it is looking away again.' },
    summon_in: { name: 'The crow carries the card', len: 2, q: 'beat',
      tr: { 'arm.rz': snap(2, [[1, .25], [1.7, 0]]), 'head.rz': snap(2, [[1, -.2], [1.7, 0]]), 'rider.rz': snap(2, [[1, -.05], [1.7, 0]]),
        'arm.rx': [[0, 0], [.35, 0], [.42, .12, 'i'], [.5, -.35, 'o'], [.7, 0, 'e'], [1, 0]], 'fx.glow': [[0, 0], [.3, .4], [.5, 1.6, 's'], [.85, .3], [1, 0]] },
      ev: [[.5, 'summon']], note: 'The crow crouches and leaps off the bar with the card in its beak on the beat. In the same instant Straw\'s crossbar is tipped up like a flung arm and its head cocked, though nobody saw it do it. Then it is level again.' },
    victory: { name: 'Victory: undefeated', len: 8, q: 'bar',
      tr: { 'demo.ry': [[0, 0], [B(.5, 8), 0], [B(4.5, 8), -TAU, 's'], [1, -TAU]], 'lift.py': [[0, 0], [B(.5, 8), 0], [B(2.5, 8), 4, 's'], [B(4.5, 8), 2, 's'], [B(6, 8), 2], [B(7.5, 8), 0, 's'], [1, 0]],
        'arm.rz': snap(8, [[5, .45], [7.5, 0]]), 'head.rx': snap(8, [[5, -.3], [7.5, 0]]), 'head.rz': snap(8, [[5, .15], [7.5, 0]]),
        'arm.rx': [[0, 0], [B(5, 8), 0], [B(5.1, 8), -.2, 'o'], [B(5.35, 8), .15, 's'], [B(5.6, 8), -.18, 's'], [B(5.85, 8), .12, 's'], [B(6.1, 8), -.12, 's'], [B(6.6, 8), 0, 'e'], [1, 0]],
        'fx.glow': [[0, 0], [B(1, 8), .5], [B(4.5, 8), .5], [B(5.5, 8), 1.8, 's'], [B(7, 8), .6], [1, 0]] },
      ev: [[B(.5, 8), 'victory'], [B(5, 8), 'glyph'], [B(5, 8), 'taunt']],
      note: 'The barn door rises and turns one slow full circle like a music box, the dummy rigid on it. Then, between frames, its crossbar is tipped up like a fist to the sky and its head thrown back, while the crow flaps and caws. Another tally on the win record.' },
    defeat: { name: 'Defeat: the stuffing goes out of it', len: 8, q: 'bar',
      tr: poses([[0, {}], [.1, { 'rider.rx': -.15, 'head.rx': -.3, 'board.rx': .2, 'lift.px': -2, 'arm.rx': -.25, 'fx.dim': .3 }, 'o'],
        [.35, { 'rider.rx': .18, 'rider.crouch': .8, 'head.rx': .35, 'head.rz': .3, 'arm.rz': -.2, 'arm.rx': .1, 'board.rx': -.06, 'lift.py': -4, 'fx.dim': .55, 'fx.trail': -1 }, 's'],
        [.55, { 'rider.rx': .24, 'rider.crouch': .95, 'head.rx': .35, 'head.rz': .3, 'arm.rz': -.3, 'arm.rx': .25, 'lift.py': -6, 'fx.dim': .68, 'fx.trail': -1 }, 's'],
        [.65, { 'rider.rx': .24, 'rider.crouch': .95, 'head.rx': .35, 'head.rz': .3, 'arm.rz': -.32, 'arm.rx': -.1, 'lift.py': -6.5, 'fx.dim': .72, 'fx.trail': -1 }, 'o'],
        [.8, { 'rider.rx': .25, 'rider.crouch': 1, 'head.rx': .38, 'head.rz': .32, 'arm.rz': -.33, 'arm.rx': .2, 'lift.py': -7, 'lift.rz': -.06, 'fx.dim': .78, 'fx.trail': -1 }, 's'],
        [1, { 'rider.rx': .25, 'rider.crouch': 1, 'head.rx': .38, 'head.rz': .32, 'arm.rz': -.33, 'arm.rx': .2, 'lift.py': -7.5, 'fx.dim': .8, 'fx.trail': -1 }, 's']], { zero: false }),
      ev: [[.05, 'ko'], [.1, 'defeat']], note: 'For once you see it move: the post sags and slumps on the sinking door, the crossbar droops, the sack head lolls to one side and the glow in its eyes dims. The crow hops anxiously on the bar. It stays on the door.' },
    meet_talk: { name: 'The crow talks', len: 4, loop: true, q: 'bar',
      tr: { 'lift.py': osc(.5, 1, 0), 'lift.rx': osc(.02, 4, 0, 2), 'arm.rx': { k: [[0, .08]], o: [[.14, 8, 0, 1]] }, 'arm.rz': { o: [[-.05, 8, 0, 2], [.02, 2, .2]] },
        'head.ry': snap(4, [[2, .2]], 0), 'fx.glow': osc(.3, 1, 0) },
      note: 'The crow does the talking, bobbing its beak on every half beat; the crossbar rocks under it. Straw is still, but halfway through the bar its head is a little more turned toward you.' },
    hit_heavy: { name: 'Hit, heavy (a struck practice dummy)', len: 1.5, q: 'now', add: true,
      tr: poses([[0, {}], [.1, { 'rider.rx': -.55, 'rider.ry': 1.1, 'head.rz': .4, 'arm.rz': .25, 'arm.rx': -.4, 'board.rx': .35, 'lift.px': -3.5, 'fx.dim': .5 }, 'o'],
        [.3, { 'rider.rx': .32, 'rider.ry': -.5, 'head.rz': -.2, 'arm.rz': -.18, 'arm.rx': .26, 'board.rx': -.14, 'fx.dim': .25 }, 's'],
        [.5, { 'rider.rx': -.18, 'rider.ry': .25, 'arm.rz': .09, 'head.rz': .1 }, 's'], [.7, { 'rider.rx': .08, 'rider.ry': -.08 }, 's'], [1, {}, 'e']]),
      ev: [[.05, 'hit', 'heavy']], note: 'Hit square on the target: the whole dummy rocks back stiff on its post and spins a quarter turn, then wobbles back and forth like a practice dummy on a spring, straw flying, until it is still again.' },
    // ---------- shared moves it does its own way (rigid: the door does the work)
    cruise: { len: 2, loop: true, q: 'beat', mood: true, name: 'Cruise (stiff as a post)',
      tr: { 'lift.py': osc(.5, 1, 0), 'lift.rx': osc(.03, 1, .25), 'rider.rx': .05, 'arm.rx': osc(.04, 2, 0, 2), 'board.rz': osc(.02, 2, 0), 'fx.trail': .5 },
      note: 'It does not pump or lean. The barn door carries it along on the swell, the crow riding the bar.' },
    ollie: { len: 1.5, unit: 'sim', q: 'now', name: 'Ollie (the door jumps, not the dummy)',
      tr: poses([[0, {}], [.12, { 'rider.py': 2.5, 'board.rz': .5, 'arm.rx': -.2, 'demo.py': 5 }, 'o'],
        [.35, { 'rider.py': 5, 'board.py': 3, 'rider.rz': -.05, 'arm.rx': .1, 'demo.py': 18 }, 'o'], [.62, { 'rider.py': 4, 'board.py': 2.5, 'demo.py': 19 }, 's'],
        [.88, { 'lift.py': -1, 'rider.rx': .1, 'demo.py': 2 }, 'i'], [1, {}, 'e']]),
      ev: [[.12, 'pop'], [.88, 'land']], note: 'No crouch, no spring in the knees: the door pops and the rigid dummy rises with it like a plank, and comes down with a thud and a wobble.' },
    air: { len: 2, loop: true, q: 'now', name: 'In the air (a cross on the sky)',
      tr: { 'rider.py': { k: [[0, 2]], o: [[.4, 1, .25]] }, 'board.py': { k: [[0, 1.4]] }, 'rider.rz': osc(.06, 1, 0), 'rider.rx': osc(.04, 1, .25), 'arm.rz': osc(.04, 1, .5), 'arm.rx': osc(.08, 2, 0),
        'lift.py': osc(.4, 1, 0), 'demo.py': { k: [[0, 18]], o: [[2, 1, 0]] } },
      note: 'Hanging in the air as stiff as a cross, tilting slowly like a scarecrow blown off its field, the crow flapping to stay on.' },
    land: { len: 1, unit: 'beat', q: 'now', name: 'Land (thud and wobble)',
      tr: poses([[0, { 'demo.py': 3 }], [.12, { 'lift.py': -1.4, 'board.rz': -.05, 'rider.rx': .12, 'arm.rx': .15, 'demo.py': 0 }, 'i'], [.3, { 'rider.rx': -.08, 'arm.rx': -.1, 'lift.py': .3 }, 's'],
        [.5, { 'rider.rx': .04, 'arm.rx': .05 }, 's'], [1, {}, 'e']]),
      ev: [[.12, 'land', 'heavy']], note: 'Lands with a dead thud, no knees at all, and wobbles back and forth on its post until it is still.' },
    stun: { len: 4, loop: true, q: 'now', name: 'Stunned (a dummy on a spring)',
      tr: { 'board.rx': osc(.3, 4, 0), 'board.ry': osc(.2, 2, .5), 'lift.py': { k: [[0, -1]], o: [[.6, 4, 0, 1]] }, 'rider.rx': osc(.18, 2, 0), 'rider.rz': osc(.14, 3, .3),
        'head.rz': osc(.25, 2, .2), 'arm.rz': osc(.2, 4, 0), 'arm.rx': osc(.15, 4, .25), 'fx.dim': .3, 'fx.trail': -.4 },
      note: 'The door bucks under it and the whole rigid dummy sways back and forth on its post like a practice dummy on a spring, head lolling, the crow flapping. It never falls.' }
  }
});
for (const id of M.CAT) if (!def.clips[id]) def.clips[id] = crossbar;
})(typeof window !== 'undefined' ? window : globalThis);
// ---------- Motion cast: Tether, the Kite Dragon (Kite Steppe secret duelist, Wind). DESIGN ONLY. Parts: card trail legs torso armL armR head wingL wingR tail.
// How it moves: a festival kite the wind took, silk and paper on cane, and it never settles. It weighs nothing: every hold is a hover that
// drifts in a slow figure eight (lift.rz on one cycle, lift.rx on two), every landing barely touches and floats up again. Moves start in
// the sails and end in the tail of paper discs, which writes the wind behind it. The painted mask has eyes on springs: whenever the head stops
// it wobbles and settles (ease 'e'). It loves loops: the whole card goes round (demo.rz) the way a kite loops on a gust. The snapped string hangs
// from its chest; it keeps touching it. Wings: W(lift, open) sets both sails at once (lift > 0 raises the tips, < 0 is the downstroke; open > 0
// turns the sails flat to the front, < 0 folds them back). Tail: tail.ry swings it round toward the front, tail.rz < 0 lifts the tip.
// Tempo 120/132/104: light, snappy loops, long hang.
(function (G) {
'use strict';
const M = G.DSMotion, { poses, merge, osc, TAU, PI } = M;
const B = (b, L) => b / L;
const W = (lift, open) => ({ 'wingL.rz': lift, 'wingR.rz': -lift, 'wingL.ry': -open, 'wingR.ry': open });
const keys0 = list => [[0, 0]].concat(list).concat([[1, 0]]);
// a loop the loop: from beat b0 to b1 the whole card goes once round a circle of radius R standing on the ground (demo.rz turns with it)
const loopPath = (b0, b1, L, R) => { const px = [[0, 0], [b0 / L, 0]], py = [[0, 0], [b0 / L, 0]], rz = [[0, 0], [b0 / L, 0]], N = 16;
  for (let i = 1; i <= N; i++) { const u = i / N, s = u * u * (3 - 2 * u), th = TAU * s, t = (b0 + (b1 - b0) * u) / L;
    px.push([t, R * Math.sin(th), 'l']); py.push([t, R * (1 - Math.cos(th)), 'l']); rz.push([t, th, 'l']); }
  px.push([1, 0]); py.push([1, 0]); rz.push([1, TAU]); return { 'demo.px': px, 'demo.py': py, 'demo.rz': rz }; };
// a banked circle on the flat (demo.ry turns with it)
const circlePath = (b0, b1, L, R, dir) => { const px = [[0, 0], [b0 / L, 0]], pz = [[0, 0], [b0 / L, 0]], ry = [[0, 0], [b0 / L, 0]], N = 12;
  for (let i = 1; i <= N; i++) { const u = i / N, s = u * u * (3 - 2 * u), th = TAU * s, t = (b0 + (b1 - b0) * u) / L;
    px.push([t, R * Math.sin(th), 'l']); pz.push([t, dir * R * (1 - Math.cos(th)), 'l']); ry.push([t, -dir * th, 'l']); }
  px.push([1, 0]); pz.push([1, 0]); ry.push([1, -dir * TAU]); return { 'demo.px': px, 'demo.pz': pz, 'demo.ry': ry }; };
// both paths in one entrance: the loop first, then the circle (each starts and ends at the mouth)
const joinPaths = (a, b) => { const o = {}; for (const c of new Set(Object.keys(a).concat(Object.keys(b)))) {
  const A = a[c] || [[0, 0], [1, 0]], Bk = b[c]; if (!Bk) { o[c] = A; continue; } if (!a[c]) { o[c] = Bk; continue; }
  const end = A[A.length - 2][0], last = A[A.length - 1][1]; o[c] = A.filter(k => k[0] <= end).concat(Bk.filter(k => k[0] > end).map(k => [k[0], k[1] + last, k[2]])); }
  return o; };
const wingsLive = (lift, open, beatAmp, slowAmp, cyc) => ({ 'wingL.rz': { k: [[0, lift]], o: [[beatAmp, cyc, 0, 2], [slowAmp, 1, .2]] }, 'wingR.rz': { k: [[0, -lift]], o: [[-beatAmp, cyc, 0, 2], [-slowAmp, 1, .2]] },
  'wingL.ry': -open, 'wingR.ry': open });
const L24 = 24, S_SPIN = 1;   // the way it likes to turn
M.cast('tether', {
  name: 'Tether', about: 'Weighs nothing and never settles: hovers in a slow figure eight, loops on every gust, lands without landing. Sails lead, the disc tail follows, the mask eyes boing on springs.',
  style: { w: .15, snap: .35, float: 1, flair: .9, bounce: .45, lean: .9, tuck: .4, arms: 'wide', spin: 1, el: 'Wind', glow: 0xffc46a, accent: 0xb8402a },
  clips: {
    idle: { len: 4, loop: true, q: 'bar', mood: true, name: 'Hovering, never settling',
      tr: Object.assign({ 'lift.py': { k: [[0, 2]], o: [[1.2, 1, 0]] }, 'lift.rz': osc(.06, 1, 0), 'lift.rx': osc(.04, 2, .25),
        'rider.crouch': { k: [[0, .1]], o: [[-.08, 4, 0, 2]] }, 'upper.rz': osc(.04, 1, .15),
        'head.rz': osc(.08, 1, .3), 'head.rx': osc(-.05, 4, .12, 2), 'head.ry': osc(.15, 1, .5),
        'tail.ry': osc(.3, 1, .4), 'tail.rz': osc(.1, 2, .2), 'tail.rx': osc(.08, 1, .6),
        'armL.rz': { k: [[0, .25]], o: [[.06, 1, .3]] }, 'armR.rz': { k: [[0, -.25]], o: [[-.06, 1, .3]] }, 'armL.rx': osc(-.1, 1, .5), 'armR.rx': osc(-.1, 1, 0),
        'fx.glow': osc(.3, 1, 0) }, wingsLive(.05, .1, .06, .06, 4)),
      note: 'It hangs above its card in a slow figure eight like a kite on a steady wind, the sails giving a little on every beat, the tail of paper discs swinging round behind and the painted mask tilting after the body.' },
    fidget_a: { name: 'Looks for the hand that held the string', len: 8, q: 'bar',
      tr: merge(poses([[0, {}], [B(1, 8), Object.assign({ 'head.rx': .5, 'armL.rx': -1, 'armL.rz': -.2, 'upper.rx': .12, 'rider.crouch': .2 }, W(-.15, -.3)), 'o'],
        [B(2.5, 8), Object.assign({ 'head.rx': .45, 'head.rz': .2, 'armL.rx': -1.4, 'armL.rz': -.1, 'upper.rx': .1, 'rider.crouch': .2, 'fx.glow': .6 }, W(-.15, -.3)), 's'],
        [B(3.5, 8), Object.assign({ 'head.rx': -.5, 'head.ry': .4, 'armL.rx': -2.4, 'armL.rz': .3, 'rider.crouch': -.1, 'lift.py': 4 }, W(.3, .2)), 's'],
        [B(4.5, 8), Object.assign({ 'head.rx': -.45, 'head.ry': -.4, 'armL.rx': -2.3, 'armL.rz': .35, 'rider.crouch': -.1, 'lift.py': 4.5 }, W(.25, .2)), 's'],
        [B(5.5, 8), Object.assign({ 'head.rx': .3, 'head.ry': 0, 'armL.rx': -.4, 'rider.crouch': .3, 'lift.py': 1 }, W(-.3, -.5)), 's'],
        [B(6, 8), Object.assign({ 'head.rx': .25, 'head.rz': .2, 'rider.crouch': .25, 'lift.py': 1 }, W(-.25, -.4)), 'o'],
        [B(6.25, 8), Object.assign({ 'head.rx': .22, 'head.rz': -.15, 'rider.crouch': .22 }, W(-.2, -.3)), 's'],
        [B(6.5, 8), Object.assign({ 'head.rx': .2, 'head.rz': .08, 'rider.crouch': .2 }, W(-.15, -.2)), 'e'],
        [B(7, 8), Object.assign({ 'head.rx': 0, 'head.rz': 0 }, W(.1, .1)), 's'], [1, {}, 's']]),
        { 'tail.ry': keys0([[B(3, 8), .2], [B(4, 8), -.4], [B(5, 8), .3], [B(7, 8), .5], [B(7.5, 8), -.2]]), 'tail.rz': keys0([[B(3.5, 8), -.3], [B(5.5, 8), .2], [B(7, 8), 0]]) }),
      ev: [[B(2.5, 8), 'glyph'], [B(6, 8), 'trick', 'boing']],
      note: 'It looks down at its chest and lifts the frayed end of the snapped string in a paper claw, turning it over. Then it rises after something, reaching up and searching the sky one way and the other for the hand that held it. Nothing. It sinks back, the mask droops, and the eyes on their springs boing and settle.' },
    fidget_b: { name: 'A loop round the sky', len: 8, q: 'bar',
      tr: merge(poses([[0, {}], [B(1, 8), Object.assign({ 'rider.crouch': .4, 'head.rx': .2, 'armL.rz': .1, 'armR.rz': -.1 }, W(.35, -.1)), 'i'],
        [B(2, 8), Object.assign({ 'rider.crouch': -.05, 'head.rx': -.3, 'armL.rz': 1, 'armR.rz': -1, 'fx.trail': 2 }, W(-.6, .3)), 'o'],
        [B(3, 8), Object.assign({ 'rider.crouch': .1, 'head.rx': -.2, 'armL.rz': 1.2, 'armR.rz': -1.2, 'fx.trail': 2, 'fx.glow': 1 }, W(.3, .3)), 's'],
        [B(4, 8), Object.assign({ 'rider.crouch': .1, 'head.rx': -.1, 'armL.rz': 1.1, 'armR.rz': -1.1, 'fx.trail': 2, 'fx.glow': 1.2 }, W(-.5, .3)), 's'],
        [B(5, 8), Object.assign({ 'rider.crouch': .15, 'head.rx': .1, 'armL.rz': .9, 'armR.rz': -.9, 'fx.trail': 2 }, W(.3, .2)), 's'],
        [B(6, 8), Object.assign({ 'rider.crouch': .3, 'head.rx': .15, 'armL.rz': .4, 'armR.rz': -.4, 'fx.trail': 1 }, W(-.4, 0)), 'i'],
        [B(6.5, 8), Object.assign({ 'rider.crouch': .05, 'head.rz': .2 }, W(.15, .1)), 'o'], [B(6.75, 8), { 'head.rz': -.14 }, 's'], [B(7, 8), { 'head.rz': .06 }, 's'], [1, {}, 'e']]),
        loopPath(2, 6, 8, 28),   // review: R 16 put the head 12 blocks into the ground at the top of the loop (it is 45 tall); 28 clears it
        { 'tail.ry': keys0([[B(2, 8), -.2], [B(4, 8), .3], [B(6, 8), -.3], [B(7, 8), .25], [B(7.6, 8), -.08]]), 'tail.rz': keys0([[B(2, 8), .2], [B(4, 8), -.25], [B(6.2, 8), .2], [B(7.2, 8), 0]]) }),
      ev: [[B(2, 8), 'pop'], [B(4, 8), 'trick', 'loop'], [B(6, 8), 'land', 'light']],
      note: 'It dips, then a gust takes it and the whole card goes up and over in one great loop, sails spread, the disc tail streaming round the circle after it. It comes back to where it started as if nothing happened, and the mask eyes wobble on their springs.' },
    taunt: { name: 'Eyes on springs', len: 2, q: 'beat',
      tr: merge(poses([[0, {}], [.22, Object.assign({ 'head.rx': -.3, 'upper.rx': -.15, 'rider.crouch': -.1 }, W(.3, .2)), 'o'],
        [.5, Object.assign({ 'head.rx': .25, 'head.rz': .25, 'upper.rx': .18, 'rider.crouch': .25, 'fx.glow': 1.2 }, W(-.4, .45)), 'o'],
        [.6, Object.assign({ 'head.rx': .22, 'head.rz': -.22, 'upper.rx': .16, 'rider.crouch': .25 }, W(-.4, .45)), 'o'],
        [.7, Object.assign({ 'head.rx': .2, 'head.rz': .14, 'upper.rx': .15, 'rider.crouch': .22 }, W(-.35, .4)), 'o'],
        [.8, Object.assign({ 'head.rx': .15, 'head.rz': -.06, 'upper.rx': .1, 'rider.crouch': .15 }, W(-.2, .2)), 's'], [1, {}, 'e']]),
        { 'tail.rz': keys0([[.4, 0], [.55, -.35], [.8, .1], [.92, 0]]), 'tail.ry': keys0([[.45, 0], [.6, .45], [.85, -.15], [.95, 0]]) }),
      ev: [[.5, 'taunt']], note: 'It rears back, then thrusts its painted mask right at you with the sails mantled forward and the tail cracking up behind; the gold eyes boing on their springs, side to side, and settle.' },
    signature: { name: 'The Cut String (signature: a full loop with a 360 shuvit)', len: 3, unit: 'sim', q: 'now', grp: 'Specials',
      tr: merge(poses([[0, Object.assign({ 'rider.crouch': .5 }, W(-.2, 0))], [.1, Object.assign({ 'rider.crouch': .7, 'head.rx': .2 }, W(.45, -.2)), 'i'],
        [.2, Object.assign({ 'rider.crouch': -.1, 'rider.py': 2, 'head.rx': -.3, 'armL.rz': .9, 'armR.rz': -.9, 'fx.glow': 1, 'fx.trail': 1.5 }, W(-.6, .4)), 'o'],
        [.5, Object.assign({ 'rider.py': 3, 'board.py': 1.5, 'rider.crouch': .3, 'armL.rz': 1.3, 'armR.rz': -1.3, 'head.rx': -.2, 'fx.glow': 2, 'fx.trail': 2 }, W(-.2, .5)), 's'],
        [.75, Object.assign({ 'rider.py': 2, 'rider.crouch': .2, 'armL.rz': .8, 'armR.rz': -.8, 'fx.glow': 1.5, 'fx.trail': 2 }, W(.3, .3)), 's'],
        [.88, Object.assign({ 'rider.crouch': .45, 'lift.py': -.8, 'fx.glow': .6 }, W(-.5, .1)), 'i'], [1, {}, 'e']]),
        loopPath(.2 * 3, .85 * 3, 3, 28),   // review: R 18 put the head under the ground when upside down; 28 clears its 45-block height
        { 'board.ry': [[0, 0], [.25, 0], [.8, TAU * S_SPIN, 's'], [1, TAU * S_SPIN]],
          'tail.ry': keys0([[.2, -.3], [.5, .4], [.8, -.3], [.92, .2]]), 'tail.rz': keys0([[.2, .3], [.5, -.3], [.88, .25], [.95, 0]]) }),
      ev: [[.2, 'pop'], [.22, 'trick', 'The Cut String'], [.5, 'glyph'], [.5, 'element'], [.88, 'land', 'special']],
      note: 'Sails up, one hard downstroke, and the whole card goes up and over in a full loop like a kite on a cut string, while the card spins a 360 shuvit flat under its feet at the top. The tail of discs draws the circle in the air behind it, and it comes down lightly where it started.' },
    story_entrance: { name: 'Out of the Kite Mask: loops round its mouth', len: L24, q: 'bar', mouthOpen: 4,
      tr: merge(poses([[0, Object.assign({ 'rider.crouch': .8, 'upper.rx': .2, 'head.rx': .45, 'armL.rx': -.4, 'armR.rx': -.4, 'fx.dim': .4 }, W(-.3, -.8))],
        [B(4, L24), Object.assign({ 'rider.crouch': .8, 'upper.rx': .2, 'head.rx': .45, 'armL.rx': -.4, 'armR.rx': -.4, 'fx.dim': .3 }, W(-.3, -.8)), 's'],
        [B(5, L24), Object.assign({ 'rider.crouch': .5, 'upper.rx': .1, 'head.rx': -.2, 'fx.dim': .1, 'fx.glow': .8 }, W(.1, -.3)), 's'],
        [B(6.5, L24), Object.assign({ 'rider.crouch': 0, 'head.rx': -.35, 'armL.rz': .8, 'armR.rz': -.8, 'fx.glow': 1, 'lift.py': 3 }, W(-.5, .4)), 'o'],
        [B(7.5, L24), Object.assign({ 'rider.crouch': .3, 'head.rx': .1, 'armL.rz': .3, 'armR.rz': -.3, 'lift.py': 2 }, W(.35, .1)), 's'],
        [B(8, L24), Object.assign({ 'rider.crouch': .05, 'head.rx': -.3, 'armL.rz': 1, 'armR.rz': -1, 'fx.trail': 2 }, W(-.6, .3)), 'o'],
        [B(9.75, L24), Object.assign({ 'rider.crouch': .1, 'head.rx': -.15, 'armL.rz': 1.2, 'armR.rz': -1.2, 'fx.trail': 2, 'fx.glow': 1.2 }, W(.2, .35)), 's'],
        [B(11.5, L24), Object.assign({ 'rider.crouch': .2, 'head.rx': 0, 'armL.rz': .6, 'armR.rz': -.6, 'fx.trail': 1.5 }, W(-.3, .2)), 's'],
        [B(12.5, L24), Object.assign({ 'rider.crouch': .15, 'lift.rx': .45, 'upper.rz': -.1, 'head.ry': .3, 'armL.rz': .9, 'armR.rz': -.4, 'fx.trail': 1.5 }, W(.1, .3)), 's'],
        [B(14, L24), Object.assign({ 'rider.crouch': .15, 'lift.rx': .45, 'upper.rz': -.1, 'head.ry': .35, 'armL.rz': .9, 'armR.rz': -.4, 'fx.trail': 1.5 }, W(-.2, .3)), 's'],
        [B(15, L24), Object.assign({ 'rider.crouch': .2, 'head.ry': .1, 'head.rz': .2, 'armR.rx': -1.4, 'armR.rz': .1, 'lift.py': 1.5, 'fx.glow': 1 }, W(0, .1)), 'b'],
        [B(16, L24), Object.assign({ 'rider.crouch': .3, 'upper.rx': .15, 'head.rx': .45, 'head.ry': .15, 'head.rz': .1, 'armR.rx': -1.2, 'armR.rz': .1, 'lift.py': 1 }, W(-.1, 0)), 's'],
        [B(16.5, L24), Object.assign({ 'rider.crouch': .3, 'upper.rx': .12, 'head.rx': .3, 'head.ry': .35, 'armR.rx': -.5, 'lift.py': 1 }, W(-.1, 0)), 'o'],
        [B(17, L24), Object.assign({ 'rider.crouch': .3, 'upper.rx': .12, 'head.rx': .3, 'head.ry': -.25, 'armR.rx': -.4, 'lift.py': 1 }, W(-.1, 0)), 'o'],
        [B(17.5, L24), Object.assign({ 'rider.crouch': .3, 'upper.rx': .1, 'head.rx': .25, 'head.ry': .1, 'armR.rx': -.4, 'lift.py': 1 }, W(-.1, 0)), 'e'],
        [B(18.25, L24), Object.assign({ 'rider.crouch': -.05, 'upper.rx': -.1, 'head.rx': -.3, 'head.ry': 0, 'armL.rz': 1.5, 'armR.rz': -1.5, 'armR.rx': -.3, 'lift.py': 4, 'fx.glow': 1.4 }, W(.35, .5)), 's'],
        [B(19, L24), Object.assign({ 'rider.crouch': .1, 'armL.rz': 1, 'armR.rz': -1, 'lift.py': 3.5, 'fx.glow': 1.6 }, W(.1, .4)), 'o'],
        [B(20, L24), Object.assign({ 'rider.crouch': .15, 'armL.rx': -1.5, 'armL.rz': .9, 'armR.rz': -.6, 'head.ry': .3, 'lift.py': 3, 'fx.glow': 1.6 }, W(.1, .3)), 'o'],
        [B(21, L24), Object.assign({ 'rider.crouch': .35, 'armL.rx': -.4, 'armL.rz': .5, 'armR.rz': -.5, 'head.ry': 0, 'lift.py': 5, 'fx.glow': 1.8 }, W(-.8, .4)), 'o'],
        [B(22, L24), Object.assign({ 'rider.crouch': .4, 'upper.ry': -.25, 'armR.rx': -1.6, 'armR.rz': -.3, 'head.ry': -.3, 'lift.py': 3, 'fx.glow': 2 }, W(-.2, .2)), 'o'],
        [B(22.5, L24), Object.assign({ 'rider.crouch': .3, 'upper.ry': -.1, 'armR.rx': .3, 'armR.rz': -.2, 'head.ry': -.1, 'lift.py': 2, 'fx.glow': 1.2 }, W(-.1, .1)), 's'],
        [B(23.25, L24), Object.assign({ 'rider.crouch': .15, 'lift.py': 1 }, W(0, .1)), 's'], [1, {}, 's']]),
        joinPaths(loopPath(8, 11.5, L24, 28), circlePath(11.5, 14.5, L24, 16, 1)),
        { 'tail.ry': keys0([[B(5, L24), .3], [B(8, L24), -.3], [B(11.5, L24), .3], [B(14.5, L24), -.2], [B(18.5, L24), .1], [B(19, L24), .8], [B(19.5, L24), -.3], [B(20.5, L24), .1], [B(23, L24), 0]]),
          'tail.rz': keys0([[B(6.5, L24), -.2], [B(9.75, L24), -.35], [B(14.5, L24), .1], [B(19, L24), -.4], [B(19.6, L24), .15], [B(21, L24), -.2], [B(22, L24), .1], [B(23, L24), 0]]) }),
      ev: [[0, 'mouth_rise'], [B(4, L24), 'mouth_open'], [B(5.5, L24), 'mouth_out'], [B(8, L24), 'trick', 'loop'], [B(15, L24), 'glyph'],
        [B(19, L24), 'summon', 'Tail Kitling'], [B(20, L24), 'summon', 'String Swift'], [B(21, L24), 'summon', 'Windsock Carp'], [B(21, L24), 'element'], [B(22, L24), 'summon', 'Spool Spider']],
      line: 'Were you holding the string? No. Your hands are too small. Fly with me anyway.',
      note: 'At the end of the cut string the painted Kite Mask opens on beat four, and Tether unfolds out of it like a kite shaken out of its bag, sails opening, mask lifting. A gust takes it: one great loop up and over the mouth, then a banked circle round it, the disc tail streaming, never settling. It stops in front of you and holds out a paper claw, head tilted: were you holding the string? It leans down to look at your hands, shakes its mask (no, too small), then flings its arms and sails wide: fly with me anyway. Then its four, one a beat: the Tail Kitling cracked off the end of its tail, the String Swift flicked out on a line from its claw, the Windsock Carp blown out on one great downstroke, and the Spool Spider reeled in on the other claw.' },
    select_pose: { name: 'Picked: sails spread, mask to you', len: 8, loop: true, q: 'bar',
      tr: Object.assign({ 'lift.py': { k: [[0, 3]], o: [[1.2, 2, 0]] }, 'lift.rz': osc(.05, 1, 0), 'lift.rx': osc(.035, 2, .25), 'rider.crouch': { k: [[0, .05]], o: [[-.06, 8, 0, 2]] },
        'upper.ry': { k: [[0, .35]], o: [[.05, 1, .2]] }, 'head.ry': { k: [[0, .35]], o: [[.1, 1, .4]] }, 'head.rz': { k: [[0, -.15]], o: [[.06, 2, .3]] }, 'head.rx': osc(-.04, 8, .12, 2),
        'armL.rz': { k: [[0, .5]], o: [[.06, 2, .3]] }, 'armR.rz': -.35, 'armR.rx': { k: [[0, -.6]], o: [[.08, 2, 0]] },
        'tail.ry': osc(.35, 1, .3), 'tail.rz': osc(.12, 2, .1), 'fx.glow': osc(.3, 2, 0) }, wingsLive(.15, .35, .05, .05, 8)),
      note: 'Hanging high in the air three-quarter to you, sails spread, one paper claw raised, the painted mask turned your way with its head cocked; the whole kite drifts in a slow figure eight and the tail of discs swings round behind.' },
    summon_in: { name: 'Lets it go on the wind', len: 2, q: 'beat',
      tr: merge(poses([[0, {}], [.22, Object.assign({ 'armR.rx': -2.4, 'armR.rz': -.3, 'head.rx': -.3, 'rider.crouch': .3 }, W(.35, .1)), 'o'],
        [.5, Object.assign({ 'armR.rx': -1.6, 'armR.rz': -1.2, 'head.ry': -.2, 'head.rx': -.1, 'lift.py': 2, 'fx.glow': 1.8 }, W(-.6, .3)), 'o'],
        [.72, Object.assign({ 'armR.rx': -.8, 'armR.rz': -.5, 'lift.py': 1 }, W(-.2, .1)), 's'], [1, {}, 's']]),
        { 'tail.ry': keys0([[.45, 0], [.6, .45], [.85, -.12]]) }),
      ev: [[.5, 'summon'], [.5, 'element']], note: 'A card held high in one paper claw, then let go on the beat with a downstroke of both sails, as you let go of a kite: the summon rides the gust out.' },
    victory: { name: 'Victory: cut free', len: 8, q: 'bar',
      tr: merge(poses([[0, {}], [B(.75, 8), Object.assign({ 'rider.crouch': .45, 'head.rx': .2 }, W(.35, -.1)), 'i'],
        [B(1.25, 8), Object.assign({ 'rider.crouch': -.1, 'lift.py': 6, 'head.rx': -.35, 'armL.rz': 1, 'armR.rz': -1, 'fx.glow': 1.4 }, W(-.7, .4)), 'o'],
        [B(2, 8), Object.assign({ 'lift.py': 8, 'armL.rz': 1.1, 'armR.rz': -1.1, 'head.rx': -.2 }, W(.35, .4)), 's'],
        [B(2.5, 8), Object.assign({ 'lift.py': 9, 'armL.rz': 1.1, 'armR.rz': -1.1 }, W(-.6, .4)), 'o'],
        [B(3.25, 8), Object.assign({ 'lift.py': 9.5, 'armL.rz': 1.2, 'armR.rz': -1.2 }, W(.35, .4)), 's'],
        [B(4, 8), Object.assign({ 'lift.py': 10, 'armL.rz': 1.2, 'armR.rz': -1.2 }, W(-.6, .4)), 'o'],
        [B(5, 8), Object.assign({ 'lift.py': 10, 'rider.crouch': -.1, 'armL.rz': 2.2, 'armR.rz': -2.2, 'head.rx': -.45, 'fx.glow': 2 }, W(.4, .55)), 'b'],
        [B(6, 8), Object.assign({ 'lift.py': 8, 'armL.rz': 1.8, 'armR.rz': -1.8, 'head.rx': -.3, 'fx.glow': 1.2 }, W(.2, .5)), 's'],
        [B(7.25, 8), Object.assign({ 'lift.py': 1.5, 'rider.crouch': .15, 'armL.rz': .4, 'armR.rz': -.4, 'head.rz': .15 }, W(.1, .2)), 's'], [1, {}, 'e']]),
        { 'demo.ry': [[0, 0], [B(1.25, 8), 0], [B(4.5, 8), TAU, 's'], [1, TAU]],
          'tail.ry': keys0([[B(1.25, 8), -.3], [B(3, 8), .4], [B(5, 8), -.4], [B(6, 8), .5], [B(7, 8), -.2]]), 'tail.rz': keys0([[B(1.25, 8), .2], [B(5, 8), -.45], [B(7, 8), 0]]) }),
      ev: [[B(1.25, 8), 'victory'], [B(5, 8), 'glyph'], [B(5, 8), 'element']],
      note: 'Freed: it climbs on beat after beat of its sails, turning one full circle high over its card, then flings arms and sails wide at the top with its mask thrown back, the tail of discs whipping round, and drifts slowly back down like a kite let out on a long line.' },
    defeat: { name: 'Defeat: the kite comes down', len: 8, q: 'bar',
      tr: poses([[0, {}], [.1, Object.assign({ 'upper.rx': -.2, 'head.rx': -.35, 'head.rz': .25, 'lift.px': -3, 'lift.rz': .25, 'board.rx': .2, 'tail.ry': -.5, 'fx.dim': .3 }, W(.4, -.5)), 'o'],
        [.35, Object.assign({ 'rider.crouch': .95, 'upper.rx': .22, 'head.rx': .28, 'head.rz': .15, 'armL.rx': -.25, 'armR.rx': -.25, 'armL.rz': -.05, 'armR.rz': .05, 'lift.rz': -.08, 'tail.rz': .25, 'tail.ry': .2, 'torso.sy': -.04, 'lift.py': -4, 'fx.dim': .55, 'fx.trail': -1 }, W(-.35, -.6)), 's'],
        [.6, Object.assign({ 'rider.crouch': 1.05, 'upper.rx': .2, 'head.rx': .32, 'head.rz': .2, 'armL.rx': -.3, 'armR.rx': -.3, 'lift.rz': -.04, 'tail.rz': .3, 'tail.ry': .3, 'torso.sy': -.05, 'lift.py': -6, 'fx.dim': .7, 'fx.trail': -1 }, W(-.45, -.75)), 's'],
        [.8, Object.assign({ 'rider.crouch': 1.1, 'upper.rx': .2, 'head.rx': .35, 'head.rz': .22, 'armL.rx': -.3, 'armR.rx': -.3, 'tail.rz': .32, 'tail.ry': .32, 'torso.sy': -.05, 'lift.py': -7, 'fx.dim': .78, 'fx.trail': -1 }, W(-.5, -.8)), 's'],
        [1, Object.assign({ 'rider.crouch': 1.1, 'upper.rx': .2, 'head.rx': .35, 'head.rz': .22, 'armL.rx': -.3, 'armR.rx': -.3, 'tail.rz': .32, 'tail.ry': .32, 'torso.sy': -.05, 'lift.py': -7.5, 'fx.dim': .8, 'fx.trail': -1 }, W(-.5, -.8)), 's']], { zero: false }),
      ev: [[.05, 'ko'], [.1, 'defeat']], note: 'Struck, it tumbles like a kite when the wind drops: the sails crumple back, the tail of discs falls slack across the card, and it sinks down onto its knees, mask bowed, eyes dimming. It stays on the card.' },
    meet_talk: { name: 'Talking at the ring', len: 4, loop: true, q: 'bar',
      tr: Object.assign({ 'lift.py': { k: [[0, 1.5]], o: [[1, 1, 0]] }, 'lift.rz': osc(.05, 1, 0), 'lift.rx': osc(.03, 2, .25), 'rider.crouch': { k: [[0, .1]], o: [[-.06, 4, 0, 2]] },
        'head.rz': osc(.12, 2, .3), 'head.rx': osc(.06, 4, .1), 'head.ry': { k: [[0, .15]], o: [[.12, 1, 0]] },
        'armR.rx': { k: [[0, -.9]], o: [[.25, 2, .1]] }, 'armR.rz': { k: [[0, -.2]], o: [[.12, 2, .35]] }, 'armL.rz': { k: [[0, .25]], o: [[.05, 1, .2]] },
        'tail.ry': osc(.3, 1, .4), 'tail.rz': osc(.08, 2, .2) }, wingsLive(.05, .15, .05, .05, 4)),
      note: 'It talks with its head on one side, tilting the mask on every phrase so the eyes on their springs wobble, one paper claw turning as it speaks; the whole kite drifts and the tail never stops.' },
    hit_heavy: { name: 'Hit, heavy (paper in a gust)', len: 1.5, q: 'now', add: true,
      tr: merge(poses([[0, {}], [.1, Object.assign({ 'lift.px': -4, 'lift.rz': .5, 'lift.py': 2, 'upper.rx': -.3, 'head.rz': .3, 'head.rx': -.3, 'rider.crouch': .4, 'torso.sx': -.06, 'armL.rz': .8, 'armR.rz': -.8, 'board.rx': .3, 'fx.dim': .5 }, W(.5, -.5)), 'o'],
        [.35, Object.assign({ 'lift.rz': -.25, 'lift.py': 1, 'upper.rx': .15, 'head.rz': -.2, 'rider.crouch': .3, 'torso.sx': .03, 'board.rx': -.12, 'fx.dim': .25 }, W(-.4, .2)), 's'],
        [.6, Object.assign({ 'lift.rz': .1, 'head.rz': .1, 'rider.crouch': .1 }, W(.15, 0)), 's'], [1, {}, 'e']]),
        { 'tail.ry': keys0([[.1, -.7], [.35, .5], [.6, -.25], [.85, .08]]), 'tail.rz': keys0([[.1, -.4], [.4, .25], [.7, -.1]]) }),
      ev: [[.05, 'hit', 'heavy']], note: 'The blow crumples it like paper in a gust: the sails fold back, it tumbles sideways and up, the tail of discs whips round, and then it catches the wind again and rights itself.' },
    // ---------- shared moves it does its own way
    cruise: { len: 2, loop: true, q: 'beat', mood: true, name: 'Cruise (riding the wind)',
      tr: Object.assign({ 'lift.py': { k: [[0, 1]], o: [[.8, 1, 0]] }, 'lift.rz': osc(.05, 1, 0), 'lift.rx': osc(.04, 2, .25), 'rider.crouch': { k: [[0, .15]], o: [[-.06, 2, 0, 2]] },
        'armL.rz': .35, 'armR.rz': -.35, 'head.rz': osc(.05, 1, .4), 'tail.ry': osc(.25, 1, .3), 'tail.rz': osc(.08, 2, .1), 'fx.trail': .7 }, wingsLive(0, .2, .05, .03, 2)),
      note: 'Sails set like a kite\'s, swaying in a figure eight on the wind; the tail streams and writes the gusts.' },
    air: { len: 2, loop: true, q: 'now', name: 'In the air (sails beating)',
      tr: Object.assign({ 'rider.py': { k: [[0, 2]], o: [[.6, 1, .25]] }, 'board.py': { k: [[0, 1]] }, 'rider.crouch': { k: [[0, .2]], o: [[.06, 2, .1]] },
        'lift.rz': osc(.08, 1, 0), 'lift.rx': osc(.05, 2, .25), 'lift.py': osc(.6, 2, .1), 'head.rx': -.15, 'armL.rz': .6, 'armR.rz': -.6,
        'tail.rz': osc(.15, 2, .3), 'tail.ry': osc(.25, 1, 0), 'demo.py': { k: [[0, 24]], o: [[3, 1, 0]] } }, wingsLive(.05, .35, .35, 0, 2)),
      note: 'It does not fall, it flies: a downstroke of both sails on every beat, the body lifting after each, swaying in a figure eight while the tail streams.' },
    land: { len: 1, unit: 'beat', q: 'now', name: 'Land (barely touches)',
      tr: merge(poses([[0, Object.assign({ 'demo.py': 4 }, W(.3, .2))], [.2, Object.assign({ 'rider.crouch': .3, 'lift.py': -.5, 'demo.py': 0 }, W(-.5, .3)), 'i'],
        [.45, Object.assign({ 'lift.py': 1.5, 'rider.crouch': -.05 }, W(.2, .2)), 'o'], [.7, Object.assign({ 'lift.py': .3, 'rider.crouch': .1 }, W(-.1, 0)), 's'], [1, {}, 'e']]),
        { 'tail.rz': keys0([[.2, .2], [.45, -.2], [.75, .05]]) }),
      ev: [[.2, 'land', 'light']], note: 'It barely touches: a soft downstroke as the card meets the air cushion, a float back up, and a slow settle with the tail drifting down after.' },
    spin_360: (S, base) => Object.assign({}, base, { name: '360 Spin (the tail unwinds after)',
      tr: merge(base.tr, { 'tail.ry': keys0([[.12, .5], [.5, -.6], [.86, .45], [.95, -.1]]), 'wingL.ry': keys0([[.12, -.4], [.6, -.4], [.9, 0]]), 'wingR.ry': keys0([[.12, .4], [.6, .4], [.9, 0]]) }),
      note: 'The mask leads, the body follows round with the sails folded tight, and the tail of discs unwinds a beat behind and swings past.' }),
    stun: { len: 4, loop: true, q: 'now', name: 'Stunned (a kite in a downdraft)',
      tr: Object.assign({ 'lift.ry': { k: [[0, 0], [1, TAU]] }, 'lift.py': { k: [[0, -1.5]], o: [[.8, 4, 0, 1]] }, 'lift.rz': osc(.15, 2, 0), 'board.rx': osc(.25, 4, 0),
        'rider.crouch': { k: [[0, .5]], o: [[.08, 4, 0]] }, 'head.rz': osc(.2, 4, .3), 'head.rx': osc(.15, 2, 0), 'tail.ry': osc(.5, 2, 0), 'tail.rz': osc(.2, 4, .2),
        'armL.rz': { k: [[0, 1]], o: [[.4, 4, 0]] }, 'armR.rz': { k: [[0, -1]], o: [[.4, 4, .3]] }, 'fx.dim': .3, 'fx.trail': -.4 }, wingsLive(.1, -.3, .25, .1, 8)),
      note: 'Caught in a downdraft: it turns slowly round over its card, sails fluttering, arms flailing and the tail of discs tangling, but it never falls off.' }
  }
});
})(typeof window !== 'undefined' ? window : globalThis);
// ---------- Motion cast: Mira, Rune Scribe (Stormglass Flats rival, Lightning). DESIGN ONLY. Parts: card trail legs torso armL armR head ringA.
// How she moves: quick and exact, like a pen stroke. Small sharp moves that land on the beat and stop dead; the lightning quill (in the front
// hand, armL) is always writing something, the bare tattooed back arm (armR) rests on the hip or offers itself as the page. Her orbiting pages
// (ringA) are her mood: they tighten when she hides, rise and spread when she is pleased, scatter when she is hit. Tempo 118/126/108: snap.
// Seen on the sheets: armL.rx < 0 brings the quill forward to write in front of her, armL.rz > 1.5 lifts it overhead like a lightning rod.
(function (G) {
'use strict';
const M = G.DSMotion, { poses, merge, osc, TAU, PI } = M;
const B = (b, L) => b / L;
const circle = (b0, b1, L, R, dir) => { const px = [[0, 0], [b0 / L, 0]], pz = [[0, 0], [b0 / L, 0]], ry = [[0, 0], [b0 / L, 0]], N = 12;
  for (let i = 1; i <= N; i++) { const u = i / N, s = u * u * (3 - 2 * u), th = TAU * s, t = (b0 + (b1 - b0) * u) / L;
    px.push([t, R * Math.sin(th), 'l']); pz.push([t, dir * R * (1 - Math.cos(th)), 'l']); ry.push([t, -dir * th, 'l']); }
  px.push([1, 0]); pz.push([1, 0]); ry.push([1, -dir * TAU]); return { 'demo.px': px, 'demo.pz': pz, 'demo.ry': ry }; };
const HIP = { 'armR.rz': -.3, 'armR.rx': .45 };                 // the bare arm resting on the hip
const MEET = "It's all in my ledger, everything that tried to kill me. You're not in it yet.";
const L8 = 8, L3 = 3, L20 = 20;
M.cast('mira', {
  name: 'Mira', about: 'Quick and exact like a pen stroke: small sharp moves that stop dead on the beat, the quill always writing, the pages tightening or spreading with her mood.',
  style: { w: .3, snap: .8, float: .6, flair: .65, bounce: .6, lean: .6, tuck: .5, arms: 'prop', spin: 1, el: 'Lightning', glow: 0x7fe8ff, accent: 0xc8d4e8 },
  clips: {
    idle: S => ({ len: 4, loop: true, q: 'bar', mood: true, name: 'Idle, the quill ticking',
      tr: { 'lift.py': osc(.7, 1, 0), 'lift.rx': osc(.025, 1, .25), 'rider.crouch': { k: [[0, .14]], o: [[-.09, 4, 0, 2]] }, 'torso.rx': { k: [[0, .04]], o: [[-.02, 4, .06, 2]] },
        'head.rx': osc(-.05, 4, .12, 2), 'head.ry': { k: [[0, .12]], o: [[.2, 1, 0]] }, 'head.rz': osc(.04, 1, .3),
        'armL.rx': { k: [[0, -.15]], o: [[.08, 4, .04, 2]] }, 'armL.ry': osc(.16, 2, 0), 'armL.rz': { k: [[0, .1]], o: [[.04, 2, .25]] },
        'armR.rz': { k: [[0, -.22]], o: [[.03, 2, .3]] }, 'armR.rx': { k: [[0, .3]] },
        'ringA.py': osc(.8, 2, 0), 'ringA.rx': osc(.05, 1, .2), 'fx.glow': { k: [[0, .1]], o: [[-.25, 4, 0, 2]] } },
      note: 'Weight light on the toes, bare arm on her hip. The quill ticks up on every beat like a pen keeping time and twirls between her fingers; the tattoos brighten on the beat and the pages bob round her.' }),
    fidget_a: { name: 'Writes in the air', len: L8, q: 'bar',
      tr: merge(poses([[0, {}], [B(.75, L8), { 'armL.rx': -.9, 'armL.rz': .25, 'upper.ry': .25, 'head.ry': .3, 'head.rx': -.1, 'rider.crouch': .25, ...HIP }, 'o'],
        [B(1, L8), { 'armL.rx': -1.35, 'armL.rz': .7, 'armL.ry': .3, 'upper.ry': .3, 'head.ry': .4, 'rider.crouch': .15, ...HIP, 'fx.glow': .8 }, 'o'],
        [B(1.5, L8), { 'armL.rx': -1.15, 'armL.rz': .05, 'armL.ry': -.2, 'upper.ry': .15, 'head.ry': .25, 'rider.crouch': .2, ...HIP, 'fx.glow': .5 }, 'o'],
        [B(2, L8), { 'armL.rx': -1.55, 'armL.rz': .5, 'armL.ry': .4, 'upper.ry': .22, 'head.ry': .3, 'rider.crouch': .12, ...HIP, 'fx.glow': 1 }, 'o'],
        [B(2.5, L8), { 'armL.rx': -1.0, 'armL.rz': -.15, 'armL.ry': -.1, 'upper.ry': .05, 'head.ry': .15, 'rider.crouch': .2, ...HIP, 'fx.glow': .6 }, 'o'],
        [B(3, L8), { 'armL.rx': -1.6, 'armL.rz': .35, 'upper.ry': .1, 'head.ry': .2, 'rider.crouch': .1, ...HIP, 'fx.glow': 1.1 }, 'o'],
        [B(3.5, L8), { 'armL.rx': -1.5, 'armL.rz': .15, 'torso.rx': .12, 'head.rx': .12, 'upper.ry': .1, 'rider.crouch': .32, ...HIP, 'fx.glow': 1.6 }, 'b'],
        [B(4.5, L8), { 'armL.rx': -.4, 'armL.rz': .45, 'torso.rx': -.08, 'head.rx': -.08, 'head.ry': .25, 'head.rz': .14, 'rider.crouch': .12, ...HIP, 'fx.glow': 1.1 }, 's'],
        [B(6, L8), { 'armL.rx': -.35, 'armL.rz': .4, 'torso.rx': -.06, 'head.rx': -.05, 'head.ry': .35, 'head.rz': .16, 'rider.crouch': .2, ...HIP, 'fx.glow': .5 }, 's'],
        [B(7, L8), { 'head.ry': -.25, 'upper.ry': -.1, 'rider.crouch': .15, 'armR.rz': -.2, 'armR.rx': .3 }, 's'], [1, {}, 's']]),
        { 'ringA.py': [[0, 0], [B(1, L8), 2, 's'], [B(3.5, L8), 3.5, 's'], [B(6, L8), 1.5, 's'], [1, 0, 's']], 'ringA.s': [[0, 0], [B(3.5, L8), .12, 'o'], [B(7, L8), 0, 's'], [1, 0]] }),
      ev: [[B(1, L8), 'glyph'], [B(2, L8), 'glyph'], [B(3, L8), 'glyph'], [B(3.5, L8), 'glyph']],
      note: 'She lifts the lightning quill and writes a line in the air in front of her, one sharp stroke on every half beat, and stabs the full stop on 3-and. Then she leans back with a hand on her hip and her head tilted, reading what she wrote while it hangs there for a bar, and looks away as it fades.' },
    fidget_b: { name: 'Reads back the ledger on her arm', len: L8, q: 'bar',
      tr: merge(poses([[0, {}],
        [B(1, L8), { 'armR.rx': -1.6, 'armR.rz': .45, 'armL.rx': -.5, 'armL.rz': .25, 'head.ry': -.3, 'head.rx': -.05, 'upper.ry': -.05, 'rider.crouch': .2 }, 's'],
        [B(2, L8), { 'armR.rx': -1.65, 'armR.rz': .45, 'armL.rx': -.55, 'armL.rz': .3, 'armL.ry': .3, 'head.ry': -.3, 'head.rx': -.1, 'head.rz': .1, 'upper.ry': -.05, 'rider.crouch': .22, 'fx.glow': .5 }, 's'],
        [B(3, L8), { 'armR.rx': -1.65, 'armR.rz': .45, 'armL.rx': -.45, 'armL.rz': .3, 'armL.ry': -.2, 'head.ry': -.32, 'head.rx': -.02, 'head.rz': .08, 'upper.ry': -.05, 'rider.crouch': .25, 'fx.glow': .8 }, 'o'],
        [B(4, L8), { 'armR.rx': -1.65, 'armR.rz': .45, 'armL.rx': -.55, 'armL.rz': .3, 'armL.ry': .3, 'head.ry': -.3, 'head.rx': .06, 'head.rz': .06, 'upper.ry': -.05, 'rider.crouch': .25, 'fx.glow': 1.1 }, 'o'],
        [B(4.5, L8), { 'armR.rx': -1.7, 'armR.rz': .45, 'armL.rx': -1.0, 'armL.rz': .45, 'armL.ry': .2, 'head.ry': -.3, 'head.rx': .05, 'head.rz': -.12, 'upper.ry': -.05, 'rider.crouch': .2, 'fx.glow': .9 }, 'o'],
        [B(5, L8), { 'armR.rx': -1.7, 'armR.rz': .45, 'armL.rx': -1.05, 'armL.rz': .35, 'armL.ry': -.35, 'head.ry': -.3, 'head.rx': .08, 'head.rz': -.12, 'upper.ry': -.05, 'rider.crouch': .3, 'fx.glow': 1.6 }, 'o'],
        [B(5.75, L8), { 'armR.rx': -1.6, 'armR.rz': .4, 'armL.rx': -.6, 'armL.rz': .3, 'head.ry': -.2, 'head.rx': 0, 'rider.crouch': .2, 'fx.glow': 1 }, 's'],
        [B(6.5, L8), { 'armR.rx': .2, 'armR.rz': -.55, 'armL.rz': .1, 'head.rx': .05, 'head.ry': .15, 'rider.crouch': .15, 'fx.glow': .6 }, 'o'],
        [B(7, L8), { 'armR.rx': .3, 'armR.rz': -.25, 'head.ry': .1, 'rider.crouch': .12 }, 'b'], [1, {}, 's']]),
        { 'ringA.py': [[0, 0], [B(2, L8), 3, 's'], [B(5.75, L8), 3, 's'], [B(7, L8), 0, 's'], [1, 0]], 'ringA.s': [[0, 0], [B(2, L8), -.1, 's'], [B(5, L8), .1, 'o'], [B(7, L8), 0, 's'], [1, 0]] }),
      ev: [[B(5, L8), 'glyph']],
      note: 'She lifts her bare arm in front of her eyes and reads back the ledger tattooed on it, the runes lighting a line per beat while the quill taps her chin and the pages rise round her to listen. On 4-and she finds the line she wanted and strikes the quill across it on five; then she shakes the arm out and puts it back on her hip.' },
    taunt: { name: 'Not in the ledger yet', len: 2, q: 'beat',
      tr: poses([[0, {}], [.25, { 'armL.rx': -1.5, 'armL.rz': .15, 'upper.ry': .2, 'head.ry': .25, 'head.rz': -.1, 'rider.crouch': .25, ...HIP }, 'o'],
        [.5, { 'armL.rx': -1.55, 'armL.rz': -.05, 'armL.ry': .5, 'upper.ry': .2, 'head.ry': .2, 'head.rz': .12, 'rider.crouch': .15, ...HIP, 'fx.glow': 1 }, 'o'],
        [.75, { 'armL.rx': -1.3, 'armL.rz': .6, 'armL.ry': -.2, 'upper.ry': .15, 'head.ry': .2, 'head.rz': .12, 'rider.crouch': .12, ...HIP, 'fx.glow': 1.3 }, 'o'], [1, {}, 's']]),
      ev: [[.25, 'taunt'], [.75, 'glyph']], note: 'She points the quill straight at you, head cocked, then draws a quick tick in the air: down on the beat, up on the and. Checked off.' },
    signature: { name: 'Strikethrough (signature: a 360 hardflip under a lightning slash)', len: L3, unit: 'sim', q: 'now', grp: 'Specials',
      tr: merge(poses([[0, { 'rider.crouch': .85, 'torso.rx': .3, 'armL.rx': -.3, 'armL.rz': .4, 'armR.rz': -.4 }],
        [B(.5, L3), { 'rider.py': 3, 'rider.crouch': -.2, 'armL.rz': -.6, 'armL.rx': -.2, 'armL.py': 2, 'armR.rz': -1.2, 'head.rx': -.3, 'ringA.s': .15, 'demo.py': 8, 'fx.glow': .8 }, 'o'],
        [B(1.25, L3), { 'rider.py': 7, 'board.py': 3, 'rider.crouch': .35, 'armL.rz': -.25, 'armL.rx': -.3, 'armL.py': 3.5, 'armR.rz': -1, 'armR.rx': -.4, 'head.rx': -.45, 'ringA.s': .3, 'ringA.py': 4, 'demo.py': 26, 'fx.glow': 1.6, 'fx.trail': 2 }, 'o'],
        [B(1.5, L3), { 'rider.py': 7, 'board.py': 3, 'rider.crouch': .6, 'armL.rz': -.3, 'armL.rx': -1.6, 'armR.rz': -1.6, 'upper.ry': .35, 'torso.rx': .3, 'head.rx': .3, 'ringA.s': .35, 'ringA.py': 3, 'demo.py': 27, 'fx.glow': 2, 'fx.trail': 2 }, 'i'],
        [B(2, L3), { 'rider.py': 5, 'board.py': 2, 'rider.crouch': .45, 'armL.rz': .4, 'armL.rx': -1.2, 'armR.rz': -1, 'upper.ry': .2, 'head.rx': .15, 'ringA.s': .2, 'ringA.py': 2, 'demo.py': 18, 'fx.glow': 1.5, 'fx.trail': 1.5 }, 's'],
        [B(2.5, L3), { 'rider.crouch': .8, 'torso.rx': .3, 'armL.rz': .5, 'armR.rz': -.6, 'lift.py': -1.2, 'demo.py': 0, 'fx.glow': 1 }, 'i'], [1, {}, 'b']]),
        { 'board.rx': [[0, 0], [B(.5, L3), 0], [B(2.2, L3), -TAU, 's'], [1, -TAU]], 'board.ry': [[0, 0], [B(.5, L3), 0], [B(2.2, L3), PI, 's'], [1, PI]],
          'demo.ry': [[0, 0], [B(.5, L3), 0], [B(2.4, L3), TAU, 'x'], [1, TAU]] }),
      ev: [[B(.5, L3), 'pop'], [B(.55, L3), 'trick', 'Strikethrough'], [B(1.5, L3), 'glyph'], [B(1.5, L3), 'element'], [B(2.5, L3), 'land', 'special']],
      note: 'She pops with the quill thrown straight up like a lightning rod and the pages flaring open round her; at the top of a full 360 she slashes the quill down across the sky on the beat, a line of lightning struck through the air, while the card hardflips under her. Caught clean, a little bounce.' },
    story_entrance: { name: 'Out of the Written Face, signing the storm', len: L20, q: 'bar', mouthOpen: 4,
      tr: merge(poses([[0, { 'rider.crouch': 1, 'upper.rx': .5, 'head.rx': .55, 'armL.rx': -.9, 'armL.rz': -.4, 'armR.rx': -.9, 'armR.rz': .4, 'ringA.s': -.35, 'ringA.py': -4, 'fx.dim': .5 }],
        [B(4, L20), { 'rider.crouch': 1, 'upper.rx': .5, 'head.rx': .5, 'armL.rx': -.9, 'armL.rz': -.4, 'armR.rx': -.9, 'armR.rz': .4, 'ringA.s': -.35, 'ringA.py': -4, 'fx.dim': .3, 'fx.glow': .5 }, 's'],
        [B(5, L20), { 'rider.crouch': .8, 'upper.rx': .3, 'head.rx': .2, 'armL.rx': -.7, 'armL.rz': -.2, 'armR.rx': -.6, 'armR.rz': .2, 'ringA.s': -.2, 'ringA.py': -2, 'fx.glow': 1 }, 's'],
        [B(6.5, L20), { 'rider.crouch': -.1, 'upper.rx': -.2, 'head.rx': -.35, 'armL.rz': -.25, 'armL.rx': -.2, 'armL.py': 3.5, 'armR.rz': -.9, 'ringA.s': .25, 'ringA.py': 3, 'fx.glow': 1.8 }, 'o'],
        [B(7.5, L20), { 'rider.crouch': .3, 'armL.rz': -.4, 'armL.rx': -.3, 'armL.py': 1.5, 'armR.rz': -.4, 'ringA.s': .1, 'ringA.py': 1, 'fx.glow': 1 }, 's'],
        [B(8, L20), { 'rider.crouch': .4, 'lift.rx': .25, 'upper.rx': .12, 'armL.rz': -.6, 'armL.rx': -.6, 'armL.py': 1.5, 'armR.rz': -.6, 'head.ry': .4, 'ringA.s': .1, 'fx.trail': 1.6, 'fx.glow': 1 }, 's'],
        [B(10, L20), { 'rider.crouch': .45, 'lift.rx': .3, 'upper.rx': .14, 'armL.rz': -.7, 'armL.rx': -.5, 'armL.ry': .4, 'armL.py': 1.5, 'armR.rz': -.7, 'head.ry': .5, 'ringA.s': .15, 'fx.trail': 2, 'fx.glow': 1.3 }, 's'],
        [B(11.5, L20), { 'rider.crouch': .45, 'lift.rx': .1, 'upper.rx': .08, 'armL.rz': -.4, 'armL.rx': -.5, 'armL.py': 1, 'armR.rz': -.5, 'head.ry': .2, 'ringA.s': .1, 'fx.trail': 1, 'fx.glow': 1 }, 's'],
        [B(12, L20), { 'rider.crouch': .6, 'torso.rx': .2, 'armL.rz': .4, 'armL.rx': -.4, 'armR.rz': -.3, 'lift.py': -1, 'fx.glow': .6 }, 'i'],
        [B(12.75, L20), { 'rider.crouch': .2, 'armL.rz': .25, 'armL.rx': -.2, ...HIP, 'head.ry': .1 }, 'o'],
        [B(13, L20), { 'armR.rx': -1, 'armR.rz': .3, 'armL.rx': -.9, 'armL.rz': -.5, 'head.rx': .3, 'head.ry': -.1, 'rider.crouch': .2, 'fx.glow': .6 }, 's'],
        [B(14, L20), { 'armR.rx': -1.1, 'armR.rz': .35, 'armL.rx': -1.0, 'armL.rz': -.35, 'armL.ry': .3, 'head.rx': .35, 'head.ry': -.1, 'rider.crouch': .22, 'fx.glow': 1.3 }, 's'],
        [B(15, L20), { ...HIP, 'armL.rx': -1.5, 'armL.rz': .15, 'head.ry': .2, 'upper.ry': .15, 'rider.crouch': .15, 'fx.glow': .8 }, 'o'],
        [B(15.5, L20), { ...HIP, 'armL.rx': -1.4, 'armL.rz': .45, 'armL.ry': .3, 'head.ry': .2, 'head.rz': .1, 'upper.ry': .15, 'rider.crouch': .12, 'fx.glow': 1.1 }, 'o'],
        [B(16, L20), { ...HIP, 'armL.rx': -1.55, 'armL.rz': .1, 'armL.ry': -.2, 'head.ry': .2, 'head.rz': .1, 'upper.ry': .15, 'rider.crouch': .18, 'fx.glow': 1.2 }, 'o'],
        [B(16.5, L20), { ...HIP, 'armL.rx': -.6, 'armL.rz': .5, 'head.ry': -.15, 'head.rz': .12, 'rider.crouch': .12, 'fx.glow': .6 }, 's'],
        [B(17, L20), { 'armL.rz': -.25, 'armL.rx': .2, 'armL.py': 3, 'armR.rz': -.4, 'upper.ry': -.2, 'rider.crouch': .35, 'head.rx': -.2, 'ringA.s': .15, 'fx.glow': 1 }, 's'],
        [B(18, L20), { 'armL.rz': -.2, 'armL.rx': -1.5, 'armR.rz': -.6, 'upper.ry': .3, 'torso.rx': .25, 'rider.crouch': .5, 'head.rx': .2, 'ringA.s': .3, 'ringA.py': 2, 'fx.glow': 2 }, 'o'],
        [B(19, L20), { 'armL.rz': .3, 'armL.rx': -.6, 'upper.ry': .1, 'rider.crouch': .25, 'ringA.s': .1, 'fx.glow': .8 }, 's'], [1, {}, 's']]),
        circle(8, 12, L20, 12, 1)),
      ev: [[0, 'mouth_rise'], [B(4, L20), 'mouth_open'], [B(5.5, L20), 'mouth_out'], [B(6.5, L20), 'element'], [B(12, L20), 'land', 'start'],
        [B(14, L20), 'glyph'], [B(15.5, L20), 'glyph'], [B(16, L20), 'glyph'], [B(18, L20), 'summon', 'Rune Newt'], [B(18, L20), 'element']],
      line: MEET,
      note: 'The Written Face opens on beat four and she is curled inside it, the quill hugged to her chest and her pages wrapped tight round her. She stands up into the storm with the quill raised and lightning finds it; then she rides a fast circle round you signing a line of light across the sky, and stops facing you. While she speaks she draws the quill down her tattooed arm, the ledger of everything that tried to kill her, points it at you and starts to write your name, then stops: not yet. She swings the quill back and slashes it down, and the Rune Newt drops out of the stroke.' },
    select_pose: { name: 'Picked: quill raised like a lightning rod', len: L8, loop: true, q: 'bar',
      tr: { 'lift.py': osc(.9, 2, 0), 'rider.crouch': { k: [[0, .15]], o: [[-.06, 8, 0, 2]] }, 'upper.ry': { k: [[0, .35]], o: [[.05, 1, 0]] }, 'head.ry': { k: [[0, .45]], o: [[.1, 1, .2]] },
        'head.rz': -.06, 'armL.rz': { k: [[0, -.5]], o: [[.05, 2, 0]] }, 'armL.rx': -.2, 'armL.py': { k: [[0, 2.5]], o: [[.3, 2, .25]] }, 'armL.ry': osc(.1, 2, .25), 'armR.rz': -.35, 'armR.rx': .45, 'torso.rz': .05,
        'ringA.py': { k: [[0, 2]], o: [[1, 2, 0]] }, 'ringA.s': .1, 'fx.glow': { k: [[0, .5]], o: [[-.4, 2, 0, 2]] } },
      note: 'Three-quarter to you, chin up, one hand on her hip and the lightning quill held high over her head like a rod catching the storm; the pages circle high and the tattoos swell on every bar.' },
    summon_in: { name: 'Writes the summon into being', len: 2, q: 'beat',
      tr: poses([[0, {}], [.15, { 'armL.rx': -1.2, 'armL.rz': .5, 'armL.ry': .3, 'head.ry': .25, 'upper.ry': .2, 'rider.crouch': .25, 'fx.glow': .6 }, 'o'],
        [.25, { 'armL.rx': -1.4, 'armL.rz': .1, 'armL.ry': -.2, 'head.ry': .2, 'upper.ry': .15, 'rider.crouch': .3, 'fx.glow': .9 }, 'o'],
        [.4, { 'armL.rz': -.25, 'armL.rx': .2, 'armL.py': 3, 'upper.ry': -.15, 'rider.crouch': .2, 'head.rx': -.15 }, 's'],
        [.5, { 'armL.rz': -.15, 'armL.rx': -1.5, 'upper.ry': .3, 'torso.rx': .2, 'rider.crouch': .45, 'ringA.s': .25, 'fx.glow': 2 }, 'o'],
        [.75, { 'armL.rz': .3, 'armL.rx': -.7, 'upper.ry': .1, 'rider.crouch': .2, 'ringA.s': .08, 'fx.glow': .8 }, 's'], [1, {}, 's']]),
      ev: [[.25, 'glyph'], [.5, 'summon']], note: 'Two quick strokes write the creature\'s name in the air, the quill swings up, and on the beat she slashes the name down onto the ground and it climbs out.' },
    victory: { name: 'Victory: closes your page', len: L8, q: 'bar',
      tr: merge(poses([[0, {}], [B(1, L8), { 'rider.crouch': .6, 'torso.rx': .2, 'armL.rz': .6, 'head.rx': .2 }, 'i'],
        [B(2, L8), { 'rider.py': 3, 'rider.crouch': -.15, 'armL.rz': -.25, 'armL.rx': -.1, 'armL.py': 3.5, 'armR.rz': -1.4, 'head.rx': -.45, 'lift.py': 3, 'ringA.py': 8, 'ringA.s': .35, 'fx.glow': 2 }, 'o'],
        [B(3, L8), { 'rider.py': 1, 'armL.rz': -.3, 'armL.py': 3.2, 'armR.rz': -1.2, 'head.rx': -.35, 'lift.py': 3.5, 'ringA.py': 7, 'ringA.s': .3, 'fx.glow': 1.6 }, 's'],
        [B(4.5, L8), { 'armL.rz': .2, 'armL.rx': -1.5, 'armL.ry': .4, 'upper.ry': .2, 'lift.py': 2, 'ringA.py': 3, 'ringA.s': .15, 'fx.glow': 1.2 }, 'o'],
        [B(5, L8), { 'armL.rz': .9, 'armL.rx': -1.3, 'armL.ry': -.2, 'upper.ry': .2, 'lift.py': 1.6, 'ringA.py': 2.5, 'ringA.s': .15, 'fx.glow': 1.6 }, 'o'],
        [B(6, L8), { 'armL.rz': .35, 'armL.rx': -.9, 'head.ry': .35, 'head.rx': -.05, 'upper.ry': .25, ...HIP, 'lift.py': 1, 'ringA.py': 1, 'fx.glow': .8 }, 's'],
        [B(7.2, L8), { 'armL.rz': .4, 'head.ry': .2, ...HIP }, 's'], [1, {}, 's']]),
        { 'demo.ry': [[0, 0], [B(2, L8), 0], [B(4, L8), TAU, 'x'], [1, TAU]] }),
      ev: [[B(2, L8), 'victory'], [B(2, L8), 'element'], [B(4.5, L8), 'glyph'], [B(5, L8), 'glyph']],
      note: 'She springs up with the quill to the sky and the storm strikes it, the pages flying high round her as she turns a full circle; then she ticks you off in the air with one big stroke, down and up, and blows on the quill tip, hand on hip.' },
    defeat: { name: 'Defeat: the pages fall', len: L8, q: 'bar',
      tr: poses([[0, {}], [.1, { 'upper.rx': -.35, 'head.rx': -.45, 'armL.rz': 1.2, 'armR.rz': -1.2, 'board.rx': .25, 'lift.px': -2, 'ringA.s': .3, 'fx.dim': .3 }, 'o'],
        [.3, { 'rider.crouch': 1.15, 'upper.rx': .6, 'head.rx': .6, 'armL.rx': -.4, 'armL.rz': -.15, 'armR.rx': -.6, 'armR.rz': .2, 'board.rx': -.06, 'lift.py': -4, 'ringA.py': -6, 'ringA.s': -.1, 'fx.dim': .55, 'fx.trail': -1 }, 's'],
        [.6, { 'rider.crouch': 1.2, 'upper.rx': .65, 'head.rx': .65, 'head.ry': .2, 'armL.rx': .2, 'armL.rz': -.1, 'armR.rx': -.65, 'board.rx': 0, 'lift.py': -6, 'ringA.py': -9, 'ringA.s': -.2, 'fx.dim': .7 }, 's'],
        [1, { 'rider.crouch': 1.2, 'upper.rx': .7, 'head.rx': .7, 'head.ry': .2, 'armL.rx': .25, 'armR.rx': -.65, 'lift.py': -7.5, 'lift.rz': -.06, 'ringA.py': -10, 'ringA.s': -.2, 'fx.dim': .8, 'fx.trail': -1 }, 's']], { zero: false }),
      ev: [[.05, 'ko'], [.1, 'defeat']], note: 'The blow scatters her pages; she drops to one knee on the sinking card, the quill hanging point down from a loose hand, and her pages sink round her and settle on the card as the tattoos go dark. She stays on the card.' },
    meet_talk: { name: 'Annotating as she talks', len: 4, loop: true, q: 'bar',
      tr: { 'lift.py': osc(.6, 1, 0), 'rider.crouch': { k: [[0, .16]], o: [[-.06, 4, 0, 2]] }, 'upper.ry': { k: [[0, .15]], o: [[.05, 1, .2]] },
        'armL.rx': { k: [[0, -.9]], o: [[.12, 4, .1, 2]] }, 'armL.rz': { k: [[0, .3]], o: [[.12, 2, 0]] }, 'armL.ry': osc(.2, 2, .3), 'armR.rz': -.28, 'armR.rx': .42,
        'head.rx': osc(-.06, 4, .1, 2), 'head.ry': { k: [[0, .2]], o: [[.12, 1, 0]] }, 'head.rz': osc(.05, 1, .3), 'ringA.py': osc(.8, 2, 0), 'fx.glow': { k: [[0, .2]], o: [[-.2, 4, 0, 2]] } },
      note: 'Talks with the quill: it jots a mark on every beat as if she is taking notes on you, the other hand on her hip, head nodding.' },
    hit_heavy: { name: 'Hit, heavy (pages scatter)', len: 1.5, q: 'now', add: true,
      tr: poses([[0, {}], [.1, { 'upper.rx': -.4, 'upper.ry': -.25, 'head.rx': -.4, 'head.ry': -.3, 'rider.crouch': .4, 'armL.rz': -.6, 'armL.rx': -.2, 'armL.py': 2, 'armR.rz': -1.2, 'board.rx': .35, 'board.ry': -.3, 'lift.px': -2.5, 'ringA.s': .4, 'ringA.py': 3, 'ringA.rx': .3, 'fx.dim': .45 }, 'o'],
        [.4, { 'upper.rx': .15, 'rider.crouch': .6, 'armL.rz': -.2, 'armR.rz': -.4, 'board.rx': -.15, 'board.ry': .08, 'ringA.s': -.1, 'ringA.py': -1, 'ringA.rx': -.15, 'fx.dim': .2 }, 's'],
        [.7, { 'rider.crouch': .25, 'board.rx': .05, 'head.ry': .2, 'ringA.s': .05 }, 's'], [1, {}, 'e']]),
      ev: [[.05, 'hit', 'heavy']], note: 'Knocked half round, she throws the quill hand up to keep it safe while her pages burst outward; she crouches into the wobble and the pages snap back into orbit.' },
    // ---- the shared moves she does her own way
    cruise: S => ({ len: 2, loop: true, q: 'beat', mood: true, name: 'Cruise, quill up like a rod',
      tr: { 'lift.py': osc(.6, 1, 0), 'lift.rx': osc(.03, 1, .25), 'rider.crouch': { k: [[0, .3]], o: [[-.1, 2, 0, 2]] }, 'torso.rx': { k: [[0, .14]], o: [[-.03, 2, .05, 2]] },
        'head.rx': osc(-.05, 2, .12, 2), 'armL.rz': { k: [[0, -.45]], o: [[.05, 1, 0]] }, 'armL.rx': -.15, 'armL.py': 2, 'armR.rz': -.45, 'armR.rx': .25,
        'ringA.py': { k: [[0, -1]], o: [[.6, 1, 0]] }, 'ringA.rx': -.12, 'fx.trail': .6, 'fx.glow': { k: [[0, .15]], o: [[-.15, 2, 0, 2]] } },
      note: 'Low and fast, knees pumping on the beat, the quill held up like a lightning rod and the pages streaming round her in a tilted ring.' }),
    air: S => ({ len: 2, loop: true, q: 'now', name: 'In the air, scribbling',
      tr: { 'rider.crouch': { k: [[0, .35]], o: [[.06, 1, 0]] }, 'rider.py': { k: [[0, 1.2]], o: [[.5, 1, .25]] }, 'board.py': .8,
        'armL.rz': { k: [[0, -.4]], o: [[.2, 2, 0]] }, 'armL.py': 1.5, 'armL.rx': { k: [[0, -.5]], o: [[.2, 2, .25]] }, 'armR.rz': { k: [[0, -.8]], o: [[.08, 1, .5]] }, 'head.rx': -.15,
        'board.rz': osc(.05, 1, .1), 'lift.py': osc(.4, 1, 0), 'ringA.py': { k: [[0, 4]], o: [[1.2, 1, 0]] }, 'ringA.s': .15, 'ringA.rx': osc(.12, 1, .25), 'demo.py': { k: [[0, 18]], o: [[2, 1, 0]] } },
      note: 'Hanging in the air she keeps writing: the quill scribbles loops on every beat while the pages rise and swirl round her.' }),
    kickflip: (S, base) => Object.assign({}, base, { name: 'Kickflip, ticked off',
      tr: merge(base.tr, { 'armL.rz': [[0, 0], [.1, -.5, 'o'], [.42, -.3, 'o'], [.55, -.1, 'o'], [.86, .1, 's'], [1, 0, 'b']], 'armL.py': [[0, 0], [.1, 2, 'o'], [.42, 3, 'o'], [.55, 0, 'o'], [1, 0]],
        'armL.rx': [[0, 0], [.42, -.3], [.55, -1.3, 'o'], [.75, -.6, 's'], [1, 0, 's']], 'ringA.s': [[0, 0], [.42, .2, 'o'], [.86, 0, 's'], [1, 0]] }),
      ev: base.ev.concat([[.55, 'glyph']]), note: 'Flicked off the toe edge: while the card turns under her she raises the quill and ticks the trick off in the air before she catches it.' }),
    stun: (S, base) => Object.assign({}, base, { name: 'Stunned (pages loose)',
      tr: merge(base.tr, { 'armL.rz': { k: [[0, .2]], o: [[.15, 4, 0]] }, 'armL.rx': { k: [[0, -.9]], o: [[.1, 4, .2]] },
        'ringA.rx': osc(.35, 4, 0), 'ringA.py': osc(1.5, 2, .2), 'ringA.s': osc(.15, 4, .3) }),
      note: 'The card stalls and wobbles; she clutches the quill to her chest, the bare arm windmilling, while her pages wobble loose in their orbit. She never falls.' })
  }
});
})(typeof window !== 'undefined' ? window : globalThis);
// ---------- Motion cast: Hale, Mark Hunter (Stormglass Flats rival, Lightning). DESIGN ONLY. Parts: card trail legs torso armL armR bow head cape.
// How he moves: a dwarf built low and square. Feet planted, knees always bent, short hard moves with no wasted travel; a hunter's stillness
// broken by sudden snaps of the head. Everything he does he does with the harpoon crossbow ready. He lands like a dropped anvil and pops
// short and hard. The bow is its own part (it does not follow the hands), so every pose that moves the hands moves the bow with them:
// SIGHT puts it at his cheek (arms forward, bow raised 9 and forward 1.4), bow.rz > 0 aims the bolt end up. Tempo 118/126/108: snap.
(function (G) {
'use strict';
const M = G.DSMotion, { poses, merge, osc, TAU, PI } = M;
const B = (b, L) => b / L;
const circle = (b0, b1, L, R, dir) => { const px = [[0, 0], [b0 / L, 0]], pz = [[0, 0], [b0 / L, 0]], ry = [[0, 0], [b0 / L, 0]], N = 12;
  for (let i = 1; i <= N; i++) { const u = i / N, s = u * u * (3 - 2 * u), th = TAU * s, t = (b0 + (b1 - b0) * u) / L;
    px.push([t, R * Math.sin(th), 'l']); pz.push([t, dir * R * (1 - Math.cos(th)), 'l']); ry.push([t, -dir * th, 'l']); }
  px.push([1, 0]); pz.push([1, 0]); ry.push([1, -dir * TAU]); return { 'demo.px': px, 'demo.pz': pz, 'demo.ry': ry }; };
const SIGHT = { 'armL.rx': -1.35, 'armR.rx': -1.35, 'armL.rz': -.1, 'armR.rz': .1, 'bow.py': 9, 'bow.pz': 1.4 };   // crossbow at the cheek
const ARROW = { 'armR.rx': -1.5, 'armR.rz': 1.0, 'upper.ry': .35 };                                               // back hand at the arrow in his front shoulder
const MEET = 'I tracked something across the dune sea once. It was tracking me too. Keep that in mind.';
const L8 = 8, L3 = 3, L20 = 20;
M.cast('hale', {
  name: 'Hale', about: 'Low, square and planted: short hard moves, a hunter\'s stillness broken by sudden snaps of the head, the crossbow always ready. Lands like an anvil.',
  style: { w: .85, snap: .65, float: .25, flair: .35, bounce: .3, lean: .5, tuck: .7, arms: 'prop', spin: -1, el: 'Lightning', glow: 0xffd060, accent: 0x2a2f44 },
  clips: {
    idle: S => ({ len: 4, loop: true, q: 'bar', mood: true, name: 'Idle, scanning the flats',
      tr: { 'lift.py': osc(.4, 1, 0), 'lift.rx': osc(.015, 1, .25), 'rider.crouch': { k: [[0, .3]], o: [[-.06, 4, 0, 2]] }, 'torso.rx': { k: [[0, .1]], o: [[-.02, 4, .06, 2]] },
        'upper.ry': osc(.1, 1, 0), 'head.ry': osc(.38, 1, .04), 'head.rx': { k: [[0, .05]], o: [[-.03, 4, .12, 2]] },
        'armL.rz': osc(.06, 1, .5), 'armL.rx': -.05, 'bow.ry': osc(.05, 1, .1), 'bow.py': osc(.25, 4, .06, 2),
        'cape.rz': osc(.05, 2, .3), 'fx.glow': { k: [[0, .2]], o: [[.15, 1, 0]] } },
      note: 'Knees bent, weight low and square, the crossbow across his hips. His head sweeps the horizon slowly and the shoulders follow late; the shoulder with the arrow in it rolls once a bar, and the wolf\'s eyes smoulder.' }),
    fidget_a: { name: 'Kneels and sights something across the sky', len: L8, q: 'bar',
      tr: poses([[0, {}], [B(1, L8), { 'rider.crouch': 1, 'torso.rx': .25, 'head.rx': .15, 'armL.rx': -.4, 'armR.rx': -.4, 'bow.py': -1, 'cape.rx': .2 }, 'i'],
        [B(2, L8), { 'rider.crouch': .95, 'torso.rx': .1, ...SIGHT, 'bow.rz': .35, 'upper.ry': -.5, 'head.ry': -.45, 'head.rx': -.15, 'fx.glow': .5 }, 'o'],
        [B(3.5, L8), { 'rider.crouch': .95, 'torso.rx': .1, ...SIGHT, 'bow.rz': .55, 'upper.ry': -.1, 'head.ry': -.08, 'head.rx': -.35, 'fx.glow': .7 }, 's'],
        [B(5, L8), { 'rider.crouch': .95, 'torso.rx': .1, ...SIGHT, 'bow.rz': .4, 'upper.ry': .45, 'head.ry': .4, 'head.rx': -.25, 'fx.glow': .9 }, 's'],
        [B(5.5, L8), { 'rider.crouch': .97, 'torso.rx': .12, ...SIGHT, 'bow.rz': .41, 'upper.ry': .47, 'head.ry': .42, 'head.rx': -.26, 'fx.glow': 1.2 }, 's'],
        [B(6, L8), { 'rider.crouch': .9, 'torso.rx': .05, ...SIGHT, 'bow.rz': .3, 'armL.rx': -1.1, 'armR.rx': -1.1, 'bow.py': 6, 'upper.ry': .55, 'head.ry': .95, 'head.rx': -.1, 'fx.glow': .6 }, 'o'],
        [B(7, L8), { 'rider.crouch': .35, 'armL.rx': -.2, 'armR.rx': -.2, 'head.ry': .25, 'upper.ry': .1 }, 's'], [1, {}, 's']]),
      ev: [[B(1, L8), 'land', 'light']],
      note: 'He drops to one knee on the card, brings the harpoon crossbow up to his cheek and follows something across the sky only he can see, beat by beat, from one side to the other. On beat five he holds his breath; on six it is gone, and his head snaps round after it. He lowers the bow and stands.' },
    fidget_b: { name: 'Tests the arrow in his shoulder', len: L8, q: 'bar',
      tr: poses([[0, {}], [B(1, L8), { ...ARROW, 'head.ry': .55, 'head.rx': .2, 'rider.crouch': .3 }, 's'],
        [B(2, L8), { ...ARROW, 'armR.rx': -1.4, 'upper.rz': .08, 'head.ry': .45, 'head.rx': -.1, 'rider.crouch': .4 }, 'o'],
        [B(2.5, L8), { ...ARROW, 'head.ry': .5, 'head.rx': .15, 'rider.crouch': .32 }, 's'],
        [B(3, L8), { ...ARROW, 'armR.rx': -1.35, 'upper.rz': .12, 'head.ry': .4, 'head.rx': -.15, 'rider.crouch': .45 }, 'o'],
        [B(4, L8), { 'armL.rz': .5, 'armL.rx': -.2, 'upper.ry': .1, 'head.ry': .1, 'rider.crouch': .3 }, 's'],
        [B(5, L8), { 'armL.rz': -.05, 'upper.rx': .1, 'head.ry': -.15, 'rider.crouch': .35 }, 's'],
        [B(6, L8), { 'upper.rx': .18, 'head.rx': .2, 'rider.crouch': .45, 'cape.rx': -.2, 'fx.glow': 1.6 }, 'o'],
        [B(7, L8), { 'upper.rx': .05, 'head.rx': .05, 'rider.crouch': .3, 'fx.glow': .4 }, 's'], [1, {}, 's']]),
      ev: [[B(6, L8), 'taunt']],
      note: 'He reaches across and takes hold of the arrow still in his shoulder, gives it a tug on the beat and flinches, tries again harder and flinches worse, then lets it be. He rolls the shoulder out, hunches and growls under the wolf hood, whose eyes flare.' },
    taunt: { name: 'Marked', len: 2, q: 'beat',
      tr: poses([[0, {}], [.25, { 'armR.rx': -2.2, 'armR.rz': .45, 'upper.ry': .15, 'head.rx': .05, 'rider.crouch': .3 }, 'o'],
        [.5, { 'armR.rx': -1.55, 'armR.rz': .15, 'upper.ry': .3, 'head.ry': .2, 'head.rx': -.05, 'rider.crouch': .2, 'fx.glow': 1.6 }, 'b'],
        [.8, { 'armR.rx': -1.5, 'armR.rz': .15, 'upper.ry': .28, 'head.ry': .2, 'rider.crouch': .22, 'fx.glow': 1.2 }, 's'], [1, {}, 's']]),
      ev: [[.5, 'taunt']], note: 'Two fingers to the crosshair inked round his eye, then the same two fingers pointed straight at you, and the wolf\'s eyes flare: you are the Quarry now.' },
    signature: { name: 'Harpoon Tow (signature: hauled up his own line into a 360 shove-it)', len: L3, unit: 'sim', q: 'now', grp: 'Specials',
      tr: merge(poses([[0, { 'rider.crouch': .9, 'torso.rx': .3, ...SIGHT, 'bow.rz': .5 }],
        [B(.5, L3), { 'rider.crouch': .65, ...SIGHT, 'bow.rz': .75, 'bow.px': -2, 'upper.rx': -.15, 'head.rx': -.2, 'fx.glow': 1.5 }, 'o'],
        [B(1, L3), { ...SIGHT, 'bow.rz': .9, 'armL.rx': -1.6, 'armR.rx': -1.6, 'bow.py': 10.5, 'bow.pz': 2, 'rider.py': 6, 'rider.crouch': -.15, 'upper.rz': -.25, 'board.py': 3, 'head.rx': -.35, 'cape.rx': -.5, 'demo.py': 24, 'fx.trail': 2, 'fx.glow': 1.5 }, 'o'],
        [B(1.5, L3), { ...SIGHT, 'bow.rz': .6, 'bow.pz': -.5, 'armL.rx': -1.1, 'armR.rx': -1.1, 'bow.py': 7, 'rider.py': 7, 'rider.crouch': .65, 'board.py': 3, 'upper.rx': .1, 'head.rx': -.1, 'cape.rx': -.7, 'demo.py': 28, 'fx.glow': 2, 'fx.trail': 2 }, 'i'],
        [B(2, L3), { 'rider.py': 4, 'rider.crouch': .5, 'board.py': 1.5, 'bow.py': 3, 'bow.rz': .2, 'armL.rx': -.6, 'armR.rx': -.6, 'cape.rx': -.3, 'demo.py': 16, 'fx.glow': 1 }, 's'],
        [B(2.5, L3), { 'rider.crouch': 1.1, 'torso.rx': .4, 'head.rx': .2, 'bow.py': -1, 'lift.py': -2.5, 'board.rz': -.06, 'cape.rx': .25, 'demo.py': 0, 'fx.glow': 1.2 }, 'i'],
        [B(2.75, L3), { 'rider.crouch': .6, 'torso.rx': .15, 'lift.py': -.8 }, 'o'], [1, {}, 'e']]),
        { 'board.ry': [[0, 0], [B(.75, L3), 0], [B(2.3, L3), -TAU, 's'], [1, -TAU]],
          // review: the tow did not read (he hung still in the air); now the line yanks his whole body forward toward the harpoon and he
          // surges ahead along it, then swings back under it as he reels in
          'rider.rz': [[0, 0], [B(.7, L3), 0], [B(1.05, L3), -.42, 'o'], [B(1.6, L3), -.2, 's'], [B(2.1, L3), .1, 's'], [B(2.5, L3), 0, 's'], [1, 0]],
          'demo.px': [[0, 0], [B(.7, L3), 0], [B(1.5, L3), 9, 'o'], [B(2.5, L3), 0, 's'], [1, 0]] }),
      ev: [[B(.5, L3), 'trick', 'Harpoon Tow'], [B(.5, L3), 'element'], [B(.75, L3), 'pop'], [B(1.5, L3), 'glyph'], [B(2.5, L3), 'land', 'special']],
      note: 'Crouched, he fires the harpoon up ahead into the storm on the and of one; the line goes tight and hauls him off the card into the air, arms out on the crossbow like a man towed by a kite, cape streaming, while the card spins a full 360 shove-it under him. On the beat he reels in hard, drops, and lands with the whole dwarf on it.' },
    story_entrance: { name: 'Out of the Wolf Hood, on the trail', len: L20, q: 'bar', mouthOpen: 4,
      tr: merge(poses([[0, { 'rider.crouch': 1, 'torso.rx': .3, 'head.rx': .4, 'armL.rx': -.6, 'armR.rx': -.6, 'bow.py': 3, 'bow.pz': .5, 'fx.dim': .5, 'fx.glow': .3 }],
        [B(4, L20), { 'rider.crouch': 1, 'torso.rx': .3, 'head.rx': .35, 'armL.rx': -.6, 'armR.rx': -.6, 'bow.py': 3, 'bow.pz': .5, 'fx.dim': .2, 'fx.glow': 1.2 }, 's'],
        [B(5.5, L20), { 'rider.crouch': .6, 'torso.rx': .1, 'head.rx': -.2, 'head.ry': .2, 'armL.rx': -.5, 'armR.rx': -.5, 'bow.py': 2.5, 'bow.pz': .5, 'fx.glow': .8 }, 's'],
        [B(6, L20), { 'rider.crouch': .55, 'torso.rx': .1, 'head.rx': -.25, 'head.ry': -.25, 'armL.rx': -.5, 'armR.rx': -.5, 'bow.py': 2.5, 'bow.pz': .5, 'fx.glow': .8 }, 'o'],
        [B(7, L20), { 'rider.crouch': .35, 'armL.rx': -.4, 'armR.rx': -.4, 'bow.py': 2, 'head.ry': .3, 'fx.glow': .6 }, 's'],
        [B(8, L20), { 'rider.crouch': .55, 'upper.rx': .2, 'head.rx': .35, 'head.ry': .35, 'lift.rx': .15, 'armL.rx': -.4, 'armR.rx': -.4, 'bow.py': 1.5, 'cape.rx': -.3, 'fx.trail': 1 }, 's'],
        [B(9.5, L20), { 'rider.crouch': .5, ...SIGHT, 'bow.rz': .15, 'upper.ry': .35, 'head.ry': .3, 'lift.rx': .2, 'cape.rx': -.4, 'fx.trail': 1.4, 'fx.glow': .8 }, 's'],
        [B(11, L20), { 'rider.crouch': .5, ...SIGHT, 'bow.rz': .1, 'upper.ry': .5, 'head.ry': .4, 'lift.rx': .15, 'cape.rx': -.3, 'fx.trail': 1, 'fx.glow': .8 }, 's'],
        [B(12, L20), { 'rider.crouch': .95, 'torso.rx': .35, 'head.rx': .2, 'armL.rx': -.5, 'armR.rx': -.5, 'bow.py': 0, 'lift.py': -1.8, 'cape.rx': .25, 'fx.glow': .8 }, 'i'],
        [B(13, L20), { 'rider.crouch': .35, 'head.rx': .05, 'armL.rx': -.15, 'fx.glow': .4 }, 'o'],
        [B(14, L20), { ...ARROW, 'head.ry': .5, 'head.rx': .15, 'rider.crouch': .35 }, 's'],
        [B(14.5, L20), { ...ARROW, 'upper.ry': .1, 'head.ry': -1.05, 'head.rx': -.05, 'rider.crouch': .4, 'fx.glow': .9 }, 'o'],
        [B(15, L20), { ...ARROW, 'upper.ry': .05, 'head.ry': -1.1, 'head.rx': -.05, 'rider.crouch': .4, 'fx.glow': .9 }, 's'],
        [B(15.5, L20), { 'armR.rx': -1.55, 'armR.rz': .15, 'upper.ry': .3, 'head.ry': .2, 'rider.crouch': .25, 'fx.glow': 1.4 }, 'b'],
        [B(16.5, L20), { ...SIGHT, 'bow.rz': 1, 'upper.rx': -.25, 'head.rx': -.4, 'rider.crouch': .45, 'fx.glow': 1 }, 's'],
        [B(17, L20), { ...SIGHT, 'bow.rz': 1.1, 'bow.px': -2.5, 'upper.rx': -.35, 'head.rx': -.5, 'rider.crouch': .2, 'cape.rx': -.3, 'fx.glow': 2 }, 'o'],
        [B(18, L20), { 'bow.py': 2, 'armL.rx': -.5, 'armR.rx': -.5, 'rider.crouch': .35, 'head.rx': .05, 'fx.glow': .8 }, 's'],
        [B(19, L20), { 'rider.crouch': .25, 'head.ry': .15 }, 's'], [1, {}, 's']]),
        circle(8, 12, L20, 13, 1)),
      ev: [[0, 'mouth_rise'], [B(4, L20), 'mouth_open'], [B(5.5, L20), 'mouth_out'], [B(12, L20), 'land', 'heavy'],
        [B(15.5, L20), 'taunt'], [B(17, L20), 'summon', 'Sigil Familiar'], [B(17, L20), 'element']],
      line: MEET,
      note: 'The Wolf Hood opens its jaws on beat four and there he is, hunched in its mouth like something it caught, eyes burning. He rises, sniffs the wind left and right, and rides a low circle round you with his head down on the trail and the crossbow up, then drops to a stop in front of you like an anvil. While he talks he takes hold of the arrow in his shoulder, throws one look back over it at whatever is still out there, and points at you: keep that in mind. Then he raises the harpoon to the sky and fires the Sigil Familiar out of the storm.' },
    select_pose: { name: 'Picked: port arms, wolf eyes burning', len: L8, loop: true, q: 'bar',
      tr: { 'lift.py': osc(.5, 2, 0), 'rider.crouch': { k: [[0, .4]], o: [[-.05, 8, 0, 2]] }, 'upper.ry': { k: [[0, .35]], o: [[.04, 1, 0]] }, 'head.ry': { k: [[0, .3]], o: [[.06, 1, .2]] },
        'head.rx': .08, 'torso.rx': .05, 'bow.rz': .55, 'bow.py': 4, 'bow.pz': .8, 'armL.rx': -.75, 'armR.rx': -.2, 'cape.rz': osc(.06, 2, 0), 'cape.rx': osc(-.06, 2, .25),
        'fx.glow': { k: [[0, .6]], o: [[-.5, 2, 0, 2]] } },
      note: 'Square to you three-quarter on, knees bent, the harpoon crossbow held slanted across his chest with the bolt up, the wolf\'s eyes burning brighter on every bar and the pelt cape stirring.' },
    summon_in: { name: 'Harpoons the summon out', len: 2, q: 'beat',
      tr: poses([[0, {}], [.25, { ...SIGHT, 'bow.rz': .25, 'rider.crouch': .35, 'upper.ry': .15, 'head.rx': .05 }, 'o'],
        [.5, { ...SIGHT, 'bow.rz': .45, 'bow.px': -2.5, 'upper.rx': -.15, 'upper.ry': .15, 'head.rx': -.15, 'rider.crouch': .2, 'fx.glow': 2 }, 'o'],
        [.7, { ...SIGHT, 'bow.rz': .3, 'bow.py': 7, 'upper.ry': .1, 'rider.crouch': .3, 'fx.glow': .8 }, 's'], [1, {}, 's']]),
      ev: [[.5, 'summon'], [.5, 'element']], note: 'Crossbow to the cheek, a breath, and on the beat he fires: the harpoon carries the summon out on its line and the kick rocks him back a hair.' },
    victory: { name: 'Victory: howls with the wolf', len: L8, q: 'bar',
      tr: merge(poses([[0, {}], [B(1, L8), { 'rider.crouch': .75, 'torso.rx': .3, 'head.rx': .3 }, 'i'],
        [B(2, L8), { 'rider.crouch': -.1, 'rider.py': 1, 'upper.rx': -.3, 'head.rx': -.7, 'armL.rx': -.9, 'armR.rx': -.9, 'bow.py': 4, 'bow.rz': .6, 'cape.rx': -.6, 'lift.py': 2, 'fx.glow': 2 }, 'o'],
        [B(3.5, L8), { 'rider.crouch': 0, 'rider.py': .8, 'upper.rx': -.28, 'head.rx': -.62, 'armL.rx': -.9, 'armR.rx': -.9, 'bow.py': 4, 'bow.rz': .62, 'cape.rx': -.4, 'lift.py': 2.5, 'fx.glow': 1.6 }, 's'],
        [B(4.5, L8), { 'rider.crouch': .9, 'torso.rx': .3, 'head.rx': .1, 'armL.rx': -.4, 'armR.rx': -.4, 'bow.py': 0, 'lift.py': -1.5, 'cape.rx': .2, 'fx.glow': 1 }, 'i'],
        [B(5, L8), { 'rider.crouch': .3, 'torso.rx': .05 }, 'o'],
        [B(6.5, L8), { 'rider.crouch': .35, 'head.rx': .3, 'head.ry': .2 }, 's'],
        [B(7.2, L8), { 'rider.crouch': .3, 'head.rx': 0, 'head.ry': .25 }, 's'], [1, {}, 's']]),
        { 'demo.ry': [[0, 0], [B(5, L8), 0], [B(7.5, L8), -TAU, 'x'], [1, -TAU]] }),
      ev: [[B(2, L8), 'victory'], [B(2, L8), 'element'], [B(4.5, L8), 'land', 'heavy']],
      note: 'He gathers, then throws his head back and howls with the wolf on his head, crossbow raised like a trophy and the pelt flying; he stamps the card down with a ring, turns one slow full circle and gives the camera a single short nod.' },
    defeat: { name: 'Defeat: the bow drops', len: L8, q: 'bar',
      tr: poses([[0, {}], [.1, { 'upper.rx': -.3, 'head.rx': -.4, 'board.rx': .25, 'lift.px': -2, 'bow.py': 1, 'fx.dim': .3 }, 'o'],
        [.3, { 'rider.crouch': 1.15, 'upper.rx': .5, 'upper.ry': .2, 'head.rx': .55, 'bow.py': -4.5, 'bow.pz': -3, 'bow.rx': .3, 'bow.rz': -.1, 'armR.rx': -1.4, 'armR.rz': .8, 'armL.rx': -.3, 'board.rx': -.06, 'lift.py': -4, 'cape.rx': .2, 'fx.dim': .55, 'fx.trail': -1 }, 's'],
        [.8, { 'rider.crouch': 1.2, 'upper.rx': .55, 'head.rx': .7, 'board.rx': 0, 'lift.py': -7, 'lift.rz': -.06, 'fx.dim': .75 }, 's'],
        [1, { 'rider.crouch': 1.2, 'upper.rx': .56, 'head.rx': .72, 'lift.py': -7.5, 'fx.dim': .8, 'fx.trail': -1 }, 's']], { zero: false }),
      ev: [[.05, 'ko'], [.1, 'defeat']], note: 'Struck down to one knee on the sinking card, the crossbow clatters onto the card in front of him and his hand goes to the old arrow in his shoulder. Head bowed under the wolf, its eyes going dark. He stays on the card.' },
    meet_talk: { name: 'Gruff, at the ring', len: 4, loop: true, q: 'bar',
      tr: { 'lift.py': osc(.35, 1, 0), 'rider.crouch': { k: [[0, .3]], o: [[-.05, 4, 0, 2]] }, 'upper.ry': .12, 'head.rx': { k: [[0, .1]], o: [[-.05, 4, .1, 2]] },
        'head.ry': { k: [[0, .15]], o: [[.08, 1, 0]] }, 'armR.rx': { k: [[0, -.8]], o: [[.15, 2, .1]] }, 'armR.rz': { k: [[0, .2]], o: [[.1, 2, .3]] }, 'armL.rx': -.15,
        'bow.ry': osc(.04, 1, 0), 'cape.rz': osc(.05, 2, .2), 'fx.glow': { k: [[0, .3]], o: [[-.25, 4, 0, 2]] } },
      note: 'Says it low from under the hood: chin down, a short nod on each beat, the free hand chopping out his words while the other keeps the crossbow.' },
    hit_heavy: { name: 'Hit, heavy (takes it like a wall)', len: 1.5, q: 'now', add: true,
      tr: poses([[0, {}], [.1, { 'upper.rx': -.3, 'head.rx': -.35, 'head.ry': .3, 'rider.crouch': .55, 'armR.rx': -1.3, 'armR.rz': .8, 'board.rx': .2, 'board.ry': .2, 'lift.px': -1.5, 'cape.rx': -.4, 'fx.dim': .45 }, 'o'],
        [.35, { 'upper.rx': .2, 'rider.crouch': .8, 'head.rx': .25, 'armR.rx': -.9, 'armR.rz': .5, 'board.rx': -.08, 'lift.py': -1, 'fx.dim': .2 }, 's'],
        [.65, { 'rider.crouch': .35, 'head.rx': .1, 'fx.glow': 1.2 }, 's'], [1, {}, 'e']]),
      ev: [[.05, 'hit', 'heavy']], note: 'The blow barely moves the dwarf: the card skids, he sinks into it, a hand flies to the old wound in his shoulder, and he comes up glaring with the wolf\'s eyes flaring.' },
    // ---- the shared moves he does his own way
    cruise: S => ({ len: 2, loop: true, q: 'beat', mood: true, name: 'Cruise, hunting low',
      tr: { 'lift.py': osc(.35, 1, 0), 'lift.rx': osc(.02, 1, .25), 'rider.crouch': { k: [[0, .5]], o: [[-.06, 2, 0, 2]] }, 'upper.rx': .15, 'torso.rx': .05,
        'head.rx': { k: [[0, -.05]], o: [[-.03, 2, .1, 2]] }, 'head.ry': osc(.25, 1, 0), 'armL.rx': -.35, 'armR.rx': -.25, 'bow.py': 2, 'bow.pz': .4,
        'cape.rx': { k: [[0, -.25]], o: [[.06, 2, .2]] }, 'fx.trail': .5 },
      note: 'Low and square like a dog on a scent, crossbow up and ready, his head checking left and right once a bar and the pelt streaming.' }),
    ollie: S => ({ len: 1.5, unit: 'sim', q: 'now', name: 'Ollie, short and hard',
      tr: poses([[0, { 'rider.crouch': .9, 'torso.rx': .35 }], [.12, { 'rider.crouch': -.1, 'rider.py': 1.2, 'board.rz': .45, 'bow.py': 1, 'cape.rx': -.3, 'demo.py': 3 }, 'o'],
        [.3, { 'rider.py': 2.2, 'rider.crouch': .7, 'board.py': 1.5, 'bow.py': 2, 'cape.rx': -.4, 'demo.py': 11 }, 'o'],
        [.55, { 'rider.py': 1.8, 'rider.crouch': .6, 'board.py': 1.2, 'bow.py': 1.5, 'cape.rx': -.2, 'demo.py': 12 }, 's'],
        [.82, { 'rider.crouch': 1, 'torso.rx': .35, 'lift.py': -1.2, 'bow.py': -1, 'cape.rx': .2, 'demo.py': 1 }, 'i'], [1, {}, 'e']]),
      ev: [[.12, 'pop'], [.82, 'land']], note: 'A short hard pop: the knees come right up to the chest, not much height, and the landing drops the whole card a notch.' }),
    land_heavy: S => ({ len: 1.5, unit: 'beat', q: 'now', name: 'Land, heavy (an anvil)',
      tr: poses([[0, { 'demo.py': 8 }], [.12, { 'rider.crouch': 1.15, 'torso.rx': .5, 'head.rx': .25, 'bow.py': -1.5, 'armL.rx': -.6, 'armR.rx': -.6, 'cape.rx': .3, 'board.rz': -.08, 'lift.py': -3, 'fx.glow': 1.2 }, 'i'],
        [.3, { 'rider.crouch': 1.05, 'torso.rx': .45, 'head.rx': .15, 'bow.py': -1, 'armL.rx': -.5, 'armR.rx': -.5, 'lift.py': -2.4 }, 's'],
        [.6, { 'rider.crouch': .4, 'torso.rx': .1, 'head.rx': -.1, 'lift.py': .3 }, 'o'], [1, {}, 'e']]),
      ev: [[.12, 'land', 'heavy'], [.12, 'element']], note: 'He comes down like a dropped anvil: the card drives low, he stays crouched in it a whole half beat with the crossbow hugged in, then straightens with a grunt.' }),
    stun: (S, base) => Object.assign({}, base, { name: 'Stunned (shakes it off like a dog)',
      tr: merge(base.tr, { 'head.ry': osc(.5, 8, 0), 'head.rz': osc(.18, 8, .25), 'cape.rz': osc(.15, 4, 0), 'bow.rz': osc(.12, 4, .3),
        'armL.rz': { k: [[0, .1]], o: [[.12, 4, 0]] }, 'armR.rz': { k: [[0, -.1]], o: [[-.12, 4, .3]] }, 'armL.rx': { k: [[0, -.35]], o: [[.1, 4, .2]] }, 'armR.rx': { k: [[0, -.35]], o: [[.1, 4, .2]] }, 'bow.py': { k: [[0, 1.5]], o: [[.5, 4, .2]] } }),
      note: 'The card stalls and wobbles under him; he grips the crossbow and shakes his head hard like a dog coming out of water. He never falls.' })
  }
});
})(typeof window !== 'undefined' ? window : globalThis);
// ---------- Motion cast: Thrum, the Storm That Keeps Time (Stormglass Flats secret duelist, Lightning). DESIGN ONLY. Parts: card trail legs torso pend armL armR head.
// How it moves: metronomic. Every move lands dead on the beat and nothing moves between beats that does not have to: a sharp tick down on the
// beat, a slow rise after, holds in between. Huge and heavy, but exact. It counts in threes (its line: "One, two, three"). Its forearms are
// drums: DR() brings them together in front of the belly to be struck. The copper pendulum on its chest (pend) is the heart of it: the engine
// swings every pend by .35 sin(PI * beat); in bar-quantised clips this file cancels that and drives the pendulum itself, so its swing peaks
// exactly on every beat, stops dead when Thrum listens for the missing beat, and stops for good when it is beaten. Tempo 118/126/108: snap.
(function (G) {
'use strict';
const M = G.DSMotion, { poses, merge, osc, TAU, PI } = M;
const B = (b, L) => b / L;
const circle = (b0, b1, L, R, dir) => { const px = [[0, 0], [b0 / L, 0]], pz = [[0, 0], [b0 / L, 0]], ry = [[0, 0], [b0 / L, 0]], N = 12;
  for (let i = 1; i <= N; i++) { const u = i / N, s = u * u * (3 - 2 * u), th = TAU * s, t = (b0 + (b1 - b0) * u) / L;
    px.push([t, R * Math.sin(th), 'l']); pz.push([t, dir * R * (1 - Math.cos(th)), 'l']); ry.push([t, -dir * th, 'l']); }
  px.push([1, 0]); pz.push([1, 0]); ry.push([1, -dir * TAU]); return { 'demo.px': px, 'demo.pz': pz, 'demo.ry': ry }; };
const ENG = b => .35 * Math.sin(PI * b);                         // what the engine's own pendulum adds at beat b (clip started on a bar line)
const TICK = b => .45 * Math.cos(PI * b);                        // our swing: a full swing each beat, its peak on the beat
const pk = (L, fn, n) => { n = n || 8; const k = []; for (let i = 0; i <= L * n; i++) { const b = i / n; k.push([b / L, Math.round(fn(b) * 1e4) / 1e4, 'l']); } return k; };
const ramp = (b, a0, a1, b0, b1) => b <= a0 || b >= b1 ? 0 : b < a1 ? (b - a0) / (a1 - a0) : b <= b0 ? 1 : (b1 - b) / (b1 - b0);
// one-shots: our tick fades in over the first beat and out over the last, so the clip starts and ends at rest
const pendShot = (L, extra) => pk(L, b => ramp(b, 0, 1, L - 1, L) * (TICK(b) - ENG(b)) + (extra ? extra(b) : 0));
// the knees: a sharp tick down on every beat, a slow rise, a hold
const ticks = (L, base, dip) => { const k = [[0, base + dip]]; for (let i = 0; i < L; i++) k.push([(i + .18) / L, base, 'o'], [(i + .8) / L, base, 's'], [(i + 1) / L, base + dip, 'i']); return k; };
const DR = (l, r) => ({ 'armL.rx': l, 'armL.rz': -.3, 'armR.rx': r, 'armR.rz': .3 });      // the drum forearms brought together in front
const MEET = 'One, two, three. One, two, three. You came in on the off-beat. Let\'s fix that.';
const L8 = 8, L3 = 3, L24 = 24;
M.cast('thrum', {
  name: 'Thrum', about: 'Metronomic: every move ticks down dead on the beat and holds; huge and heavy but exact, counting in threes, the pendulum peaking on every beat.',
  style: { w: .95, snap: .9, float: .45, flair: .4, bounce: .9, lean: .4, tuck: .3, arms: 'wide', spin: 1, el: 'Lightning', glow: 0x8fe0ff, accent: 0xb87333 },
  clips: {
    idle: S => ({ len: 4, loop: true, q: 'bar', mood: true, name: 'Idle, keeping time',
      tr: { 'lift.py': osc(.5, 1, 0), 'rider.crouch': ticks(4, .18, .12), 'upper.rx': { k: [[0, .04]], o: [[-.02, 4, 0, 2]] },
        'head.rz': osc(.06, 2, 0, 3), 'head.rx': osc(-.04, 4, .05, 2),
        'armL.rx': { k: [[0, -.25]], o: [[-.06, 4, .04, 2]] }, 'armR.rx': { k: [[0, -.2]], o: [[-.06, 4, .04, 2]] }, 'armL.rz': .1, 'armR.rz': -.1,
        'torso.sx': osc(.02, 1, 0), 'torso.sz': osc(.02, 1, 0), 'pend.rz': pk(4, b => TICK(b) - ENG(b)),
        'fx.glow': { k: [[0, .15]], o: [[-.5, 1, 0, 2]] } },
      note: 'It stands and keeps time: the knees tick down sharply on every beat and rise slowly, the glass mask tilts left, right, left like a metronome, the pendulum on its chest swings to the end of its arc exactly on each beat, and the cloud body swells and the crown sparks on every downbeat.' }),
    fidget_a: { name: 'Drums the count in threes', len: L8, q: 'bar',
      tr: merge(poses([[0, {}], [B(.75, L8), { ...DR(-1.1, -1.1), 'rider.crouch': .2, 'head.rx': .15 }, 's'],
        ...[1, 2, 3, 4, 5, 6].flatMap(h => { const one = h === 1 || h === 4, two = h === 2 || h === 5, tz = h % 2 ? .08 : -.08;
          const lift = one ? DR(-1.5, -1.5) : two ? DR(-1.55, -1.05) : DR(-1.05, -1.55), hit = one ? DR(-.95, -.95) : two ? DR(-.95, -1.05) : DR(-1.05, -.95);
          return [[B(h - .45, L8), { ...lift, 'rider.crouch': one ? .1 : .18, 'head.rx': .1, 'head.rz': -tz * .5 }, 'o'],
            [B(h, L8), { ...hit, 'rider.crouch': one ? .38 : .26, 'head.rx': one ? .25 : .15, 'head.rz': tz, 'upper.rx': one ? .08 : .03, 'fx.glow': one ? .8 : .35 }, 'i']]; }),
        [B(6.5, L8), { 'armL.rz': 2.5, 'armR.rz': -2.5, 'armL.rx': -.3, 'armR.rx': -.3, 'head.rx': -.4, 'upper.rx': -.15, 'rider.crouch': 0, 'fx.glow': 1 }, 'o'],
        [B(7, L8), { 'armL.rz': 2.6, 'armR.rz': -2.6, 'armL.rx': -.25, 'armR.rx': -.25, 'head.rx': -.5, 'upper.rx': -.2, 'rider.crouch': .3, 'torso.sx': .06, 'torso.sz': .06, 'fx.glow': 2 }, 'i'],
        [B(7.5, L8), { 'armL.rz': .6, 'armR.rz': -.6, 'head.rx': 0, 'rider.crouch': .15, 'fx.glow': .6 }, 's'], [1, {}, 's']]),
        { 'pend.rz': pendShot(L8) }),
      ev: [[B(1, L8), 'glyph'], [B(4, L8), 'glyph'], [B(7, L8), 'element']],
      note: 'It brings its drum forearms together and drums the count: ONE (both), two (left), three (right), ONE, two, three, the knees and the mask nodding with every stroke while the pendulum swings. On seven it throws both arms up and lightning answers out of the storm, the cloud body swelling.' },
    fidget_b: { name: 'Stops the pendulum, listens for the missing beat', len: L8, q: 'bar',
      tr: merge(poses([[0, {}], [B(1, L8), { 'armL.rx': -1.0, 'armL.rz': -.55, 'head.rx': .3, 'rider.crouch': .25 }, 's'],
        [B(2, L8), { 'armL.rx': -1.0, 'armL.rz': -.55, 'head.rx': .05, 'head.rz': .25, 'head.ry': .35, 'upper.ry': .1, 'rider.crouch': .22, 'fx.dim': .2 }, 's'],
        [B(3, L8), { 'armL.rx': -1.0, 'armL.rz': -.55, 'head.rx': .05, 'head.rz': -.15, 'head.ry': -.3, 'upper.ry': -.08, 'rider.crouch': .22, 'fx.dim': .25 }, 's'],
        [B(4, L8), { 'armL.rx': -1.0, 'armL.rz': -.55, 'head.rx': -.05, 'rider.crouch': .2, 'fx.dim': .25 }, 'o'],
        [B(4.5, L8), { 'armL.rx': -.6, 'armL.rz': .3, 'head.rx': -.05, 'rider.crouch': .3 }, 'o'],
        [B(5, L8), { 'armL.rx': -.4, 'armL.rz': .3, 'upper.rx': -.08, 'head.rx': -.25, 'rider.crouch': .1, 'torso.sx': .05, 'torso.sz': .05, 'fx.glow': 1.6 }, 'o'],
        [B(6, L8), { 'upper.rx': .05, 'head.rx': .1, 'rider.crouch': .32, 'fx.glow': .5 }, 'i'],
        [B(7, L8), { 'rider.crouch': .28, 'head.rx': .08 }, 'i'], [1, {}, 'i']]),
        { 'pend.rz': pk(L8, b => ramp(b, 1, 1.5, 4.5, 4.62) * (-.3 - ENG(b)) + (b > 4.5 ? .35 * Math.exp(-.7 * (b - 4.5)) * Math.sin(PI * b) : 0)) }),
      ev: [[B(4.5, L8), 'glyph'], [B(5, L8), 'element']],
      note: 'It puts one drum hand over its chest and stops the pendulum dead, then cocks its mask one way and the other, listening hard for the one beat the storm misses. Nothing. On the and of four it lets go with a flick, the pendulum swings wide, the crown sparks and the ticking starts again.' },
    taunt: { name: 'Tsk, off the beat', len: 2, q: 'beat',
      tr: poses([[0, {}], [.12, { 'armL.rx': -2.3, 'armL.rz': .1, 'head.rz': -.1, 'rider.crouch': .15 }, 'o'],
        [.25, { 'armL.rx': -2.35, 'armL.rz': .4, 'head.rz': .1, 'head.ry': .15, 'rider.crouch': .2 }, 'o'],
        [.5, { 'armL.rx': -2.35, 'armL.rz': -.25, 'head.rz': -.12, 'head.ry': .15, 'rider.crouch': .2, 'fx.glow': .6 }, 'o'],
        [.75, { 'armL.rx': -2.3, 'armL.rz': .4, 'head.rz': .12, 'head.ry': .15, 'rider.crouch': .28, 'fx.glow': 1 }, 'o'],
        [.9, { 'armL.rx': -.6, 'armL.rz': .1, 'rider.crouch': .1 }, 's'], [1, {}, 's']]),
      ev: [[.25, 'taunt']], note: 'It raises one forearm and wags it side to side like a metronome arm, tick, tock, tick, on the half beats, the glass mask tilting against it: tsk, you are off the beat.' },
    signature: { name: 'The Downbeat (signature: a tre flip struck down like a gavel)', len: L3, unit: 'sim', q: 'now', grp: 'Specials',
      tr: merge(poses([[0, { 'rider.crouch': .9, 'torso.rx': .3, 'armL.rx': -.4, 'armR.rx': -.4 }],
        [B(.5, L3), { 'rider.py': 2.5, 'rider.crouch': -.15, 'armL.rz': 1.6, 'armR.rz': -1.6, 'demo.py': 7, 'fx.glow': .8 }, 'o'],
        [B(1.25, L3), { 'rider.py': 7, 'board.py': 3, 'rider.crouch': .1, 'armL.rz': 2.8, 'armR.rz': -2.8, 'armL.rx': -.3, 'armR.rx': -.3, 'head.rx': -.35, 'upper.rx': -.1, 'torso.sx': .06, 'torso.sz': .06, 'demo.py': 26, 'fx.glow': 1.4, 'fx.trail': 2 }, 'o'],
        [B(1.5, L3), { 'rider.py': 7, 'board.py': 3, 'rider.crouch': .7, ...DR(-1.2, -1.2), 'armL.rz': -.2, 'armR.rz': .2, 'upper.rx': .15, 'head.rx': .35, 'demo.py': 27, 'fx.glow': 2, 'fx.trail': 2 }, 'i'],
        [B(2, L3), { 'rider.py': 4.5, 'board.py': 1.5, 'rider.crouch': .5, ...DR(-.9, -.9), 'upper.rx': .08, 'demo.py': 16, 'fx.glow': 1.3 }, 's'],
        [B(2.5, L3), { 'rider.crouch': 1.0, 'torso.rx': .2, 'upper.rx': .1, 'lift.py': -2.5, 'torso.sx': .06, 'torso.sz': .06, 'demo.py': 0, 'fx.glow': 1.6 }, 'i'],
        [B(2.75, L3), { 'rider.crouch': .6, 'lift.py': -1 }, 'o'], [1, {}, 'e']]),
        { 'board.rx': [[0, 0], [B(.5, L3), 0], [B(2.25, L3), -TAU, 'x'], [1, -TAU]], 'board.ry': [[0, 0], [B(.5, L3), 0], [B(2.25, L3), TAU, 'x'], [1, TAU]],
          'pend.rz': [[0, 0], [B(1.5, L3), 0], [B(1.6, L3), .7, 'o'], [B(2, L3), -.5, 's'], [B(2.5, L3), .3, 's'], [1, 0, 's']] }),
      ev: [[B(.5, L3), 'pop'], [B(.55, L3), 'trick', 'The Downbeat'], [B(1.5, L3), 'element'], [B(1.5, L3), 'glyph'], [B(2.5, L3), 'land', 'special'], [B(2.5, L3), 'element']],
      note: 'It rises with both drum arms climbing high over the crown; at the top, dead on the beat, it brings them crashing down onto each other like a gavel and the sky answers with lightning, while the card under it pops a 360 flip, spinning and flipping at once. It lands on the next downbeat with the whole storm behind it.' },
    story_entrance: { name: 'Out of the Storm Mask, counting you in', len: L24, q: 'bar', mouthOpen: 4,
      tr: merge(poses([[0, { 'rider.crouch': 1, 'upper.rx': .2, 'head.rx': .55, 'armL.rx': -.6, 'armR.rx': -.6, 'armL.rz': -.2, 'armR.rz': .2, 'fx.dim': .5 }],
        [B(4, L24), { 'rider.crouch': 1, 'upper.rx': .2, 'head.rx': .55, 'armL.rx': -.6, 'armR.rx': -.6, 'armL.rz': -.2, 'armR.rz': .2, 'fx.dim': .25, 'fx.glow': .4 }, 's'],
        [B(5, L24), { 'rider.crouch': .9, 'upper.rx': .15, 'head.rx': -.1, 'armL.rx': -.6, 'armR.rx': -.6, 'armL.rz': -.2, 'armR.rz': .2, 'fx.glow': 1 }, 'o'],
        [B(6.5, L24), { 'rider.crouch': .2, 'upper.rx': -.1, 'head.rx': -.25, 'armL.rz': 1.2, 'armR.rz': -1.2, 'armL.rx': -.3, 'armR.rx': -.3, 'torso.sx': .06, 'torso.sz': .06, 'fx.glow': 1.2 }, 's'],
        [B(7, L24), { 'rider.crouch': -.1, 'armL.rz': 2.6, 'armR.rz': -2.6, 'armL.rx': -.2, 'armR.rx': -.2, 'head.rx': -.4, 'upper.rx': -.2, 'torso.sx': .08, 'torso.sz': .08, 'fx.glow': 2 }, 'o'],
        [B(8, L24), { 'rider.crouch': .35, 'armL.rz': .5, 'armR.rz': -.5, 'armL.rx': -.4, 'armR.rx': -.4, 'fx.glow': .8 }, 's'],
        ...[9, 10, 11].flatMap(b => [[B(b - .8, L24), { 'rider.crouch': .25, 'armL.rx': b % 2 ? -.2 : -.6, 'armR.rx': b % 2 ? -.6 : -.2, 'armL.rz': .3, 'armR.rz': -.3, 'head.ry': .35, 'lift.rx': .15, 'fx.trail': 1.2 }, 'o'],
          [B(b, L24), { 'rider.crouch': .45, 'upper.rx': .1, 'armL.rx': b % 2 ? -.6 : -.2, 'armR.rx': b % 2 ? -.2 : -.6, 'armL.rz': .3, 'armR.rz': -.3, 'head.ry': .35, 'lift.rx': .15, 'fx.trail': 1.2, 'fx.glow': .5 }, 'i']]),
        [B(12, L24), { 'rider.crouch': .8, 'upper.rx': .1, 'armL.rz': .5, 'armR.rz': -.5, 'lift.py': -2, 'fx.glow': 1.2 }, 'i'],
        [B(12.5, L24), { 'rider.crouch': .3, 'armL.rz': .2, 'armR.rz': -.2 }, 'o'],
        [B(13, L24), { 'armL.rx': -1.0, 'armL.rz': 0, 'rider.crouch': .35, 'head.rx': .2, 'fx.glow': .7 }, 'o'],
        [B(14, L24), { 'armL.rx': -1.1, 'armL.rz': .9, 'rider.crouch': .25, 'head.rx': .05, 'head.rz': .08 }, 'o'],
        [B(15, L24), { 'armL.rx': -1.9, 'armL.rz': .3, 'rider.crouch': .25, 'head.rx': 0, 'head.rz': -.08 }, 'o'],
        [B(16, L24), { 'armL.rx': -1.0, 'armL.rz': 0, 'rider.crouch': .35, 'head.rx': .2, 'fx.glow': .7 }, 'o'],
        [B(17, L24), { 'armL.rx': -1.1, 'armL.rz': .9, 'rider.crouch': .25, 'head.rx': .05, 'head.rz': .08 }, 'o'],
        [B(17.5, L24), { 'armL.rx': -1.55, 'armL.rz': .1, 'upper.ry': .1, 'head.ry': .15, 'head.rz': .15, 'rider.crouch': .3, 'fx.glow': 1 }, 'b'],
        [B(18.5, L24), { 'armL.rx': -1.5, 'armL.rz': .1, 'upper.ry': .1, 'head.ry': .1, 'head.rz': .12, 'rider.crouch': .25, 'fx.glow': .6 }, 's'],
        [B(19, L24), { 'armL.rx': -1.3, 'armL.rz': -.5, 'upper.ry': -.2, 'rider.crouch': .35, 'fx.glow': 1.5 }, 'o'],
        [B(20, L24), { ...DR(-.95, -.95), 'rider.crouch': .45, 'head.rx': .2, 'fx.glow': 1.6 }, 'i'],
        [B(21, L24), { 'armR.rz': -2.9, 'armR.rx': -.2, 'armL.rz': .3, 'head.rx': -.4, 'rider.crouch': .05, 'fx.glow': 2 }, 'o'],
        [B(22, L24), { 'rider.crouch': .7, 'lift.py': -1.5, 'upper.rz': .12, 'head.rz': -.1, 'armL.rz': .6, 'armR.rz': -.6, 'fx.glow': 1.4 }, 'i'],
        [B(22.5, L24), { 'rider.crouch': .4, 'upper.rz': -.1, 'armL.rz': .4, 'armR.rz': -.4, 'fx.glow': .8 }, 'o'],
        [B(23.25, L24), { 'rider.crouch': .2 }, 's'], [1, {}, 's']]),
        circle(8, 12, L24, 16, 1),
        { 'pend.rz': pk(L24, b => (b > 19 ? .55 * Math.exp(-.9 * (b - 19)) * Math.sin(PI * (b - 19)) : 0) * ramp(b, 19, 19.2, 23, 24)) }),
      ev: [[0, 'mouth_rise'], [B(4, L24), 'mouth_open'], [B(5.5, L24), 'mouth_out'], [B(7, L24), 'element'], [B(12, L24), 'land', 'heavy'],
        [B(13, L24), 'glyph'], [B(16, L24), 'glyph'], [B(17.5, L24), 'taunt'],
        [B(19, L24), 'summon', 'Pendulum Mantis'], [B(20, L24), 'summon', 'Drumskin Toad'], [B(21, L24), 'summon', 'Rod Heron'], [B(21, L24), 'element'], [B(22, L24), 'summon', 'Metronome Crab']],
      line: MEET,
      note: 'Inside the Storm Mask only the pendulum moves, ticking the bar in. The mask opens on four; Thrum lifts its head, the cloud body builds and on seven both arms go up and lightning strikes its crown. It marches a slow circle round you, one heavy tick per beat, and stops with a thud. Then it conducts at you in three: down, out, up, down, out, and points at you on the and, the off-beat, head cocked. And it fixes it: four summons, one per beat. The Pendulum Mantis swung out of its arm like a pendulum; the Drumskin Toad struck off the drums; the Rod Heron called down by a lightning-rod arm with a bolt; the Metronome Crab stamped out of the card.' },
    select_pose: { name: 'Picked: the baton raised', len: L8, loop: true, q: 'bar',
      tr: { 'lift.py': osc(.6, 2, 0), 'rider.crouch': ticks(8, .15, .08), 'upper.ry': { k: [[0, .3]], o: [[.04, 1, 0]] }, 'head.ry': { k: [[0, .35]], o: [[.05, 1, .2]] },
        'head.rz': osc(.05, 4, 0, 3), 'head.rx': -.05, 'armL.rx': { k: [[0, -2.0]], o: [[.12, 8, 0, 2]] }, 'armL.rz': .3, 'armR.rx': -.9, 'armR.rz': -.3,
        'torso.sx': osc(.025, 2, 0), 'torso.sz': osc(.025, 2, 0), 'pend.rz': pk(8, b => TICK(b) - ENG(b)), 'fx.glow': { k: [[0, .4]], o: [[-.5, 2, 0, 2]] } },
      note: 'Three-quarter to you like a conductor before the downbeat: one drum arm raised and twitching on the beat, the other ready, the mask ticking side to side, the pendulum swinging and the crown sparking every bar.' },
    summon_in: { name: 'Strikes the summon off the drum', len: 2, q: 'beat',
      tr: poses([[0, {}], [.25, { ...DR(-1.6, -1.0), 'rider.crouch': .1, 'upper.ry': .15, 'head.rx': -.1 }, 'o'],
        [.5, { ...DR(-.95, -1.0), 'rider.crouch': .45, 'upper.ry': .1, 'head.rx': .2, 'torso.sx': .05, 'torso.sz': .05, 'fx.glow': 2 }, 'i'],
        [.7, { ...DR(-.9, -.9), 'rider.crouch': .25, 'fx.glow': .8 }, 's'], [1, {}, 's']]),
      ev: [[.5, 'summon'], [.5, 'element']], note: 'It lifts one drum arm and brings it down on the other exactly on the beat: the boom of the drum is the summon arriving.' },
    victory: { name: 'Victory: conducts the storm', len: L8, q: 'bar',
      tr: merge(poses([[0, {}], [B(.75, L8), { 'armL.rz': 1.0, 'armR.rz': -1.0, 'armL.rx': -.8, 'armR.rx': -.8, 'rider.crouch': .3 }, 's'],
        [B(1, L8), { 'armL.rx': -2.5, 'armR.rx': -2.5, 'armL.rz': .3, 'armR.rz': -.3, 'head.rx': -.3, 'rider.crouch': 0, 'fx.glow': .8 }, 'o'],
        ...[2, 3, 4].flatMap(b => [[B(b, L8), { 'armL.rx': -.9, 'armR.rx': -.9, 'armL.rz': .3, 'armR.rz': -.3, 'head.rx': .15, 'upper.rx': .1, 'rider.crouch': .45, 'torso.sx': .05, 'torso.sz': .05, 'fx.glow': 2 }, 'i'],
          [B(b + .5, L8), b < 4 ? { 'armL.rx': -2.4, 'armR.rx': -2.4, 'armL.rz': .3, 'armR.rz': -.3, 'head.rx': -.3, 'rider.crouch': .05, 'fx.glow': .8 }
            : { 'armL.rz': 1.6, 'armR.rz': -1.6, 'armL.rx': -.4, 'armR.rx': -.4, 'head.rx': -.2, 'rider.crouch': .1, 'fx.glow': 1 }, 'o']]),
        ...[5, 6, 7].flatMap(b => [[B(b, L8), { 'armL.rz': 1.6, 'armR.rz': -1.6, 'armL.rx': -.4, 'armR.rx': -.4, 'head.rx': -.15, 'rider.crouch': .3, 'fx.glow': .6 }, 'i'],
          [B(b + .25, L8), { 'armL.rz': 1.6, 'armR.rz': -1.6, 'armL.rx': -.4, 'armR.rx': -.4, 'head.rx': -.15, 'rider.crouch': .12, 'fx.glow': .5 }, 'o']]),
        [B(7.75, L8), { 'armL.rz': .3, 'armR.rz': -.3, 'rider.crouch': .15 }, 's'], [1, {}, 'i']]),
        { 'demo.ry': [[0, 0], [B(4.75, L8), 0], [B(5, L8), PI / 2, 'o'], [B(5.75, L8), PI / 2], [B(6, L8), PI, 'o'], [B(6.75, L8), PI], [B(7, L8), 1.5 * PI, 'o'], [B(7.75, L8), 1.5 * PI], [1, TAU, 'o']],
          'pend.rz': pendShot(L8) }),
      ev: [[B(2, L8), 'victory'], [B(2, L8), 'element'], [B(3, L8), 'element'], [B(4, L8), 'element']],
      note: 'It raises both arms like a conductor and gives the storm three downbeats, and lightning falls on each one; then it cuts the storm off with both arms flung wide and turns a full circle in four exact quarter turns, one per beat, like the hand of a clock.' },
    defeat: { name: 'Defeat: the pendulum stops', len: L8, q: 'bar',
      tr: merge(poses([[0, {}], [.1, { 'upper.rx': -.15, 'head.rx': -.4, 'board.rx': .2, 'lift.px': -2, 'armL.rz': .8, 'armR.rz': -.8, 'fx.dim': .3 }, 'o'],
        [.3, { 'rider.crouch': 1.15, 'upper.rx': .22, 'head.rx': .6, 'armL.rx': -.3, 'armR.rx': -.3, 'armL.rz': .1, 'armR.rz': -.1, 'board.rx': -.05, 'lift.py': -4, 'fx.dim': .55, 'fx.trail': -1 }, 's'],
        [.6, { 'rider.crouch': 1.18, 'upper.rx': .25, 'head.rx': .7, 'board.rx': 0, 'lift.py': -6, 'fx.dim': .7 }, 's'],
        [1, { 'rider.crouch': 1.2, 'upper.rx': .26, 'head.rx': .75, 'lift.py': -7.5, 'lift.rz': -.05, 'torso.sy': -.04, 'fx.dim': .82, 'fx.trail': -1 }, 's']], { zero: false }),
        { 'pend.rz': pk(L8, b => .6 * Math.exp(-.55 * b) * Math.sin(PI * b) * (b < 6 ? 1 : Math.max(0, 7 - b)) - ENG(b) * Math.min(1, b)) }),
      ev: [[.05, 'ko'], [.1, 'defeat']], note: 'Struck, it rocks back and the pendulum flies; it sinks to one knee on the sinking card, arms hanging, mask bowed, while the pendulum swings slower and slower and then stops. The storm has missed its beat. It stays on the card.' },
    meet_talk: { name: 'Speaks in time', len: 4, loop: true, q: 'bar',
      tr: { 'lift.py': osc(.4, 1, 0), 'rider.crouch': ticks(4, .2, .07), 'head.rx': osc(-.06, 4, .05, 2), 'head.rz': osc(.06, 2, 0, 3),
        'armL.rx': { k: [[0, -1.0]], o: [[.15, 4, 0, 2]] }, 'armL.rz': { k: [[0, .35]], o: [[.15, 2, .25]] }, 'armR.rx': -.3, 'armR.rz': -.1,
        'torso.sx': osc(.02, 1, 0), 'pend.rz': pk(4, b => TICK(b) - ENG(b)), 'fx.glow': { k: [[0, .2]], o: [[-.3, 1, 0, 2]] } },
      note: 'Every word on the beat: the raised drum hand beats time as it speaks, the mask nods on each beat and tilts like a metronome, the pendulum never stops.' },
    hit_heavy: { name: 'Hit, heavy (the pendulum flies)', len: 1.5, q: 'now', add: true,
      tr: poses([[0, {}], [.1, { 'upper.rx': -.18, 'head.rx': -.4, 'head.ry': .25, 'rider.crouch': .45, 'armL.rz': 1.0, 'armR.rz': -1.0, 'board.rx': .3, 'board.ry': .25, 'lift.px': -2, 'torso.sx': .06, 'pend.rz': .7, 'fx.dim': .45 }, 'o'],
        [.35, { 'upper.rx': .08, 'rider.crouch': .6, 'board.rx': -.12, 'pend.rz': -.5, 'torso.sx': -.03, 'fx.dim': .2 }, 's'],
        [.6, { 'rider.crouch': .3, 'pend.rz': .25, 'board.rx': .04, 'head.rz': .1 }, 's'], [.8, { 'pend.rz': -.1 }, 's'], [1, {}, 'e']]),
      ev: [[.05, 'hit', 'heavy']], note: 'The blow jolts the whole cloud body and throws the pendulum to the end of its chain; the card skids and wobbles, the pendulum swings back and forth wildly, and Thrum ticks back into time.' },
    // ---- the shared moves it does its own way
    cruise: S => ({ len: 2, loop: true, q: 'beat', mood: true, name: 'Cruise, marching on the beat',
      tr: { 'lift.py': osc(.4, 1, 0), 'rider.crouch': ticks(2, .25, .12), 'torso.rx': .12, 'head.rz': osc(.05, 1, 0, 3),
        'armL.rx': { k: [[0, -.3]], o: [[.25, 1, .25]] }, 'armR.rx': { k: [[0, -.3]], o: [[-.25, 1, .25]] }, 'armL.rz': .15, 'armR.rz': -.15, 'fx.trail': .5 },
      note: 'It rides like a march: a heavy tick of the knees on every beat, the drum arms swinging left and right in time, the mask tilting like a metronome.' }),
    land_heavy: S => ({ len: 1.5, unit: 'beat', q: 'now', name: 'Land, heavy (a thunderclap)',
      tr: poses([[0, { 'demo.py': 8 }], [.12, { 'rider.crouch': 1.0, 'upper.rx': .12, 'head.rx': .25, 'armL.rz': .9, 'armR.rz': -.9, 'armL.rx': -.3, 'armR.rx': -.3, 'lift.py': -3, 'board.rz': -.08, 'torso.sx': .08, 'torso.sz': .08, 'pend.rz': .5, 'fx.glow': 2 }, 'i'],
        [.3, { 'rider.crouch': .9, 'upper.rx': .1, 'armL.rz': .5, 'armR.rz': -.5, 'lift.py': -2.6, 'torso.sx': .03, 'pend.rz': -.3, 'fx.glow': 1.2 }, 's'],
        [.66, { 'rider.crouch': .35, 'lift.py': .3, 'pend.rz': .1 }, 'o'], [1, {}, 'e']]),
      ev: [[.12, 'land', 'heavy'], [.12, 'element']], note: 'It comes down like a thunderclap: the cloud body squashes out, the arms fling wide, the pendulum jumps and the crown flares, and it rises out of the crouch on the next tick.' }),
    stun: (S, base) => Object.assign({}, base, { name: 'Stunned (loses the count)',
      tr: merge(base.tr, { 'pend.rz': osc(.6, 6, 0), 'head.rz': osc(.2, 3, .1, 3), 'head.ry': osc(.25, 3, .3) }),
      note: 'The card stalls and wobbles; the pendulum swings wild and fast and the mask ticks side to side off the beat, three to the bar: it has lost the count. It never falls.' }),
    spin_360: (S, base) => Object.assign({}, base, { name: '360 Spin, like a clock hand',
      tr: merge(base.tr, { 'demo.ry': [[0, 0], [.12, 0], [.22, PI / 2, 'o'], [.36, PI / 2], [.46, PI, 'o'], [.6, PI], [.7, 1.5 * PI, 'o'], [.78, 1.5 * PI], [.86, TAU, 'o'], [1, TAU]],
        'head.rz': [[0, 0], [.22, .1, 'o'], [.46, -.1, 'o'], [.7, .1, 'o'], [.86, 0, 'o'], [1, 0]] }),
      note: 'It does not spin, it ticks: four exact quarter turns in the air, each one snapped and held, like the hand of a clock going round.' })
  }
});
})(typeof window !== 'undefined' ? window : globalThis);
// ---------- Motion cast: Tessa, Beast Warden (Sporefen, Poison). DESIGN ONLY. Parts: card trail legs torso armL armR head pet.
// The staff and its mushroom lamp are in armR (the back hand, at -x); the Bog Toad (pet) sits on the nose of the card at +x.
// How she moves: a small gnome who bobs on every beat like the bog breathing. Busy, careful front hand (counting, patting, pointing);
// the lamp swings a half beat behind her, and the toad copies whatever she does a beat late. The staff stays upright: it swings round
// her shoulder (armR.ry) or is hoisted (armR.py), never tipped into the cap. Sporefen is slow (78/86/66): she is quick inside a slow bar.
(function (G) {
'use strict';
const M = G.DSMotion, { poses, merge, osc, TAU, PI, at } = M;
const bt = L => b => b / L;                      // beat -> t for a clip L beats long
const B2 = bt(2), B3 = bt(3), B8 = bt(8), B20 = bt(20);
// the toad: a hop (py), a squash (sy < 0) or a throat puff (sx, sy > 0)
const puff = a => ({ 'pet.sx': a, 'pet.sz': a * .8, 'pet.sy': a * .6 }), squash = a => ({ 'pet.sy': -a, 'pet.sx': a * .5, 'pet.sz': a * .5 });
// a slow circle on the spot: radius r blocks, from beat b0 to b1, out toward the camera (+z) and back, the heading turning with it
const circle = (b0, b1, r) => { const px = [[0, 0], [B20(b0), 0]], pz = [[0, 0], [B20(b0), 0]], ry = [[0, 0], [B20(b0), 0]];
  for (let i = 1; i <= 8; i++) { const th = -PI / 2 + i * PI / 4, t = B20(b0 + (b1 - b0) * i / 8), e = i === 1 ? 'i' : i === 8 ? 'o' : 'l';
    px.push([t, +(r * Math.cos(th)).toFixed(3), e]); pz.push([t, +(r + r * Math.sin(th)).toFixed(3), e]); ry.push([t, -i * PI / 4, e]); }
  return { 'demo.px': px, 'demo.pz': pz, 'demo.ry': ry }; };
// The staff stays upright. The shared moves throw armR out sideways or forward like a free arm, which would tip the lamp-staff flat across her
// face. This resamples any finished clip's armR tracks: the swing is cut to a small tilt and the rest of it becomes a hoist of the staff (armR.py).
const stave = c => { if (!c || !c.tr || !(c.tr['armR.rz'] || c.tr['armR.rx'])) return c; const N = 48, z = c.tr['armR.rz'], x = c.tr['armR.rx'], rz = [], rx = [], py = [], hp = c.tr['armR.py'];
  const cl = (v, a) => v < -a ? -a : v > a ? a : v;
  for (let i = 0; i <= N; i++) { const t = i / N, vz = z ? at(z, t, 1) : 0, vx = x ? at(x, t, 1) : 0, h = hp ? at(hp, t, 1) : 0;
    rz.push([t, +cl(vz * .2, .3).toFixed(4), 'l']); rx.push([t, +cl(vx * .2, .3).toFixed(4), 'l']);
    py.push([t, +(h + Math.min(2, Math.max(0, -vz) * .8 + Math.max(0, -vx) * .6)).toFixed(4), 'l']); }
  const tr = Object.assign({}, c.tr, { 'armR.rz': rz, 'armR.rx': rx, 'armR.py': py }); return Object.assign({}, c, { tr }); };
M.cast('tessa', {
  name: 'Tessa', about: 'Small and springy: bobs on every beat like the bog breathing. Busy counting hands, a lamp that swings a half beat behind, and a Bog Toad that copies her a beat late.',
  style: { w: .3, snap: .45, float: .6, flair: .45, bounce: .75, lean: .5, tuck: .7, arms: 'prop', spin: 1, el: 'Poison' },
  clips: {
    ...Object.fromEntries(M.CAT.map(k => [k, (S, base) => stave(base)])),
    idle: S => ({ len: 4, loop: true, q: 'bar', mood: true, name: 'Idle on the card',
      tr: { 'lift.py': osc(.7, 1, 0), 'lift.rz': osc(.02, 1, .25), 'rider.crouch': { k: [[0, .2]], o: [[-.12, 4, 0, 2]] },
        'upper.rz': osc(.05, 1, 0), 'upper.ry': osc(.05, 1, .3), 'torso.rx': { k: [[0, .04]], o: [[-.03, 4, .05, 2]] },
        'head.ry': { k: [[0, .18]], o: [[.2, 1, .3]] }, 'head.rz': osc(.07, 1, .12), 'head.rx': { k: [[0, .06]], o: [[-.06, 4, .12, 2]] },
        'armR.rz': { k: [[0, .06]], o: [[.05, 1, .125]] }, 'armR.ry': { k: [[0, .1]], o: [[.04, 2, .2]] },
        'armL.rx': { k: [[0, .1]], o: [[.06, 2, 0]] }, 'armL.rz': osc(.04, 2, .25),
        'pet.sx': osc(-.06, 2, .5, 2), 'pet.sy': osc(-.04, 2, .5, 2), 'pet.ry': osc(.18, 1, .4), 'fx.glow': { k: [[0, .2]], o: [[.2, 1, 0]] } },
      note: 'Knees bobbing on every beat, swaying slowly with the bar; the lamp swings a half beat behind her, her eyes keep drifting to the toad, and the toad puffs its throat on the off-beat.' }),
    fidget_a: { name: 'Counts her summons, loses count', len: 8, q: 'bar',
      tr: poses([[0, {}], [B8(.75), { 'armL.rx': -1.05, 'armL.ry': .3, 'armL.rz': .05, 'head.ry': .35, 'head.rx': .2, 'rider.crouch': .15 }, 's'],
        [B8(1), { 'armL.rx': -1.1, 'armL.ry': .3, 'armL.rz': .14, 'head.ry': .35, 'head.rx': .32, 'rider.crouch': .25 }, 'o'],
        [B8(1.5), { 'armL.rx': -1.05, 'armL.ry': .3, 'armL.rz': .06, 'head.ry': .35, 'head.rx': .18, 'rider.crouch': .15 }, 's'],
        [B8(2), { 'armL.rx': -1.1, 'armL.ry': .34, 'armL.rz': .16, 'head.ry': .38, 'head.rx': .32, 'rider.crouch': .25 }, 'o'],
        [B8(2.5), { 'armL.rx': -1.05, 'armL.ry': .34, 'armL.rz': .08, 'head.ry': .38, 'head.rx': .18, 'rider.crouch': .15 }, 's'],
        [B8(3), { 'armL.rx': -1.1, 'armL.ry': .38, 'armL.rz': .18, 'head.ry': .4, 'head.rx': .32, 'rider.crouch': .25 }, 'o'],
        [B8(3.5), { 'armL.rx': -1.05, 'armL.ry': .38, 'armL.rz': .1, 'head.ry': .4, 'head.rx': .18, 'rider.crouch': .15 }, 's'],
        [B8(4), { 'armL.rx': -1.1, 'armL.ry': .42, 'armL.rz': .2, 'head.ry': .42, 'head.rx': .32, 'rider.crouch': .25 }, 'o'],
        // ... five? she looks at the toad, the toad blinks
        [B8(4.75), { 'armL.rx': -.9, 'armL.ry': .3, 'head.ry': .75, 'head.rx': .4, 'head.rz': .12, 'upper.rz': -.06, 'rider.crouch': .2 }, 's'],
        [B8(5), Object.assign({ 'armL.rx': -.9, 'armL.ry': .3, 'head.ry': .75, 'head.rx': .38, 'head.rz': .25, 'upper.rz': -.06, 'rider.crouch': .2 }, squash(.22)), 'o'],
        [B8(5.5), { 'armL.rx': -.85, 'armL.ry': .25, 'head.ry': .1, 'head.rx': .1, 'head.rz': .1, 'rider.crouch': .2 }, 's'],
        [B8(5.75), { 'armL.rx': -.85, 'head.ry': -.3, 'head.rx': .1, 'rider.crouch': .2 }, 's'],
        [B8(6), { 'armL.rx': -.85, 'head.ry': .3, 'head.rx': .1, 'rider.crouch': .2 }, 's'],
        [B8(6.25), { 'armL.rx': -.9, 'head.ry': -.1, 'head.rx': .15, 'rider.crouch': .2 }, 's'],
        // start again, faster
        [B8(6.5), { 'armL.rx': -1.1, 'armL.ry': .3, 'armL.rz': .14, 'head.ry': .35, 'head.rx': .32, 'rider.crouch': .28 }, 'o'],
        [B8(7), { 'armL.rx': -1.1, 'armL.ry': .34, 'armL.rz': .18, 'head.ry': .38, 'head.rx': .32, 'rider.crouch': .28 }, 'o'],
        [B8(7.5), { 'armL.rx': -.4, 'head.ry': .15, 'head.rx': .1, 'rider.crouch': .1 }, 's'], [1, {}, 's']]),
      ev: [[B8(1), 'glyph'], [B8(5), 'glyph']], note: 'She counts her summons off on her fingers, nodding on each beat: one, two, three, four... then stops, looks down at the toad, which blinks. A shake of the head, and she starts again, faster.' },
    fidget_b: { name: 'Lamp in the dark, a pat for the toad', len: 8, q: 'bar',
      tr: poses([[0, {}], [B8(1), { 'armR.ry': .7, 'armR.py': 1.5, 'head.ry': -.45, 'head.rx': -.05, 'upper.ry': -.12, 'rider.crouch': .1, 'fx.glow': .8 }, 's'],
        [B8(2), { 'armR.ry': .55, 'armR.py': 1.8, 'head.ry': -.6, 'head.rx': -.1, 'upper.ry': -.28, 'rider.crouch': .15, 'fx.glow': 1.2 }, 's'],
        [B8(3), { 'armR.ry': .75, 'armR.py': 1.8, 'head.ry': .15, 'head.rx': -.08, 'upper.ry': .22, 'rider.crouch': .15, 'fx.glow': 1 }, 's'],
        [B8(3.5), { 'armR.ry': .7, 'armR.py': 1.6, 'head.ry': .5, 'head.rx': .3, 'upper.ry': .2, 'rider.crouch': .2, 'fx.glow': .8 }, 's'],
        // down to the toad: a lean to the nose and a pat
        [B8(4.5), { 'armR.ry': .2, 'armR.py': .4, 'armL.rx': .45, 'armL.rz': .3, 'upper.rz': -.16, 'head.ry': .55, 'head.rx': .45, 'rider.crouch': .45, 'fx.glow': .5 }, 's'],
        [B8(5), Object.assign({ 'armR.ry': .2, 'armL.rx': .6, 'armL.rz': .22, 'upper.rz': -.2, 'head.ry': .55, 'head.rx': .5, 'rider.crouch': .5 }, squash(.18)), 'o'],
        [B8(5.5), { 'armR.ry': .15, 'armL.rx': .2, 'armL.rz': .4, 'upper.rz': -.1, 'head.ry': .5, 'head.rx': .3, 'rider.crouch': .3, 'pet.py': 3.2, 'pet.sy': .12 }, 'o'],
        [B8(6), Object.assign({ 'armL.rx': .1, 'armL.rz': .3, 'head.ry': .45, 'head.rx': .25, 'rider.crouch': .25 }, squash(.15)), 'i'],
        [B8(6.5), Object.assign({ 'armL.rx': -.2, 'head.ry': .4, 'head.rx': .1, 'head.rz': -.1, 'rider.crouch': .15 }, puff(.12)), 's'],
        [B8(7.25), { 'head.ry': .1, 'rider.crouch': .1 }, 's'], [1, {}, 's']]),
      ev: [[B8(2), 'element'], [B8(5), 'land', 'pet']], note: 'She swings the lamp round in front of her and peers left and right into the dark of the fen; then she leans down to the nose and pats the toad, which hops up to her hand and puffs its throat.' },
    taunt: { name: 'One more than I called', len: 2, q: 'beat',
      tr: poses([[0, {}], [B2(.5), { 'armL.rx': -1.2, 'armL.ry': .35, 'armL.rz': .25, 'head.rz': -.18, 'head.ry': .2, 'armR.rz': .2, 'rider.crouch': .1 }, 'b'],
        [B2(1), Object.assign({ 'armL.rx': -1.25, 'armL.ry': .35, 'armL.rz': .3, 'head.rz': -.22, 'head.ry': .3, 'armR.rz': .22, 'rider.crouch': .25, 'fx.glow': 1 }, puff(.32)), 'b'],
        [B2(1.5), Object.assign({ 'armL.rx': -1.1, 'armL.ry': .3, 'head.rz': -.1, 'armR.rz': .1, 'rider.crouch': .15 }, puff(.12)), 's'], [1, {}, 's']]),
      ev: [[B2(.5), 'taunt'], [B2(1), 'element']], note: 'One finger up, head cocked at you: one more than she called. On the beat the Bog Toad swells its throat like a bellows.' },
    signature: { name: 'Toadstool Vault (signature)', len: 3, unit: 'sim', q: 'now', grp: 'Specials',
      tr: merge(poses([[0, { 'rider.crouch': .7, 'torso.rx': .2, 'armR.py': -1.4, 'upper.rz': .12, 'armL.rz': .3 }],
        [B3(.3), Object.assign({ 'rider.py': 3, 'rider.crouch': -.2, 'armR.py': 1.5, 'armR.rz': .2, 'upper.rz': .05, 'armL.rz': 1.4, 'demo.py': 8, 'fx.glow': 1, 'pet.py': 2 }, squash(.1)), 'o'],
        [B3(1.2), { 'rider.py': 7.5, 'board.py': 2.4, 'rider.crouch': .75, 'torso.rx': .3, 'armR.py': 2.5, 'armR.ry': .45, 'armL.rx': -.9, 'armL.rz': .5, 'head.rx': .3, 'demo.py': 27, 'pet.py': 13, 'pet.rz': .6, 'pet.sy': .2, 'fx.glow': 2, 'fx.trail': 2 }, 'o'],
        [B3(1.9), { 'rider.py': 6.5, 'board.py': 1.4, 'rider.crouch': .35, 'armR.py': 2, 'armR.ry': .2, 'armL.rz': 1.7, 'head.rx': -.2, 'demo.py': 22, 'pet.py': 12, 'pet.rz': -.3, 'pet.sy': .1, 'fx.glow': 1.4 }, 's'],
        [B3(2.55), { 'rider.crouch': .8, 'torso.rx': .3, 'armL.rz': .6, 'armR.py': -.5, 'demo.py': 0, 'lift.py': -1.3, 'pet.py': 5 }, 'i'],
        [B3(2.8), Object.assign({ 'rider.crouch': .35, 'armL.rz': .4, 'lift.py': .3 }, squash(.3)), 'i'], [1, {}, 'e']]),
        { 'board.rx': [[0, 0], [B3(.35), 0], [B3(2.3), -TAU, 's'], [1, -TAU]], 'board.ry': [[0, 0], [B3(.35), 0], [B3(2.3), PI, 's'], [1, PI]], 'demo.ry': [[0, 0], [B3(.3), 0], [B3(2.4), TAU, 'x'], [1, TAU]] }),
      ev: [[B3(.25), 'pop'], [B3(.3), 'trick', 'Toadstool Vault'], [B3(1.2), 'element'], [B3(2.55), 'land', 'special'], [B3(2.8), 'land', 'pet']],
      note: 'She plants the lamp-staff on the card and vaults off it like a boneless; up high, tucked, the lamp blazing, she turns a full circle while the card varial-kickflips under her, and the Bog Toad leaps with her and lands on the nose a half beat after she does.' },
    story_entrance: { name: 'Out of the Mushroom Warden, counting', len: 20, q: 'bar', mouthOpen: 4,
      line: 'I count them every night. There\'s always one more than I called.',
      tr: merge(poses([[0, { 'rider.crouch': .9, 'upper.rx': .35, 'head.rx': .45, 'armR.ry': .6, 'armR.py': 1, 'armL.rx': -.6, 'fx.dim': .4, 'pet.py': -2 }],
        [B20(4), { 'rider.crouch': .9, 'upper.rx': .3, 'head.rx': .35, 'armR.ry': .65, 'armR.py': 1.5, 'armL.rx': -.6, 'fx.dim': .1, 'fx.glow': 1, 'pet.py': -2 }, 's'],
        // pulled out of the hole: the lamp first, then her, then the toad hopping out after
        [B20(5.5), { 'rider.crouch': .55, 'upper.rx': .15, 'head.rx': 0, 'armR.ry': .7, 'armR.py': 2.4, 'head.ry': -.3, 'fx.glow': 1.6 }, 's'],
        [B20(6.5), Object.assign({ 'rider.crouch': .3, 'head.ry': .4, 'head.rx': .3, 'armR.ry': .4, 'armR.py': 1.5, 'pet.py': 4, 'fx.glow': 1 }, {}), 'o'],
        [B20(7), Object.assign({ 'rider.crouch': .25, 'head.ry': .35, 'head.rx': .25, 'armR.ry': .2, 'armR.py': .8 }, squash(.2)), 'i'],
        // a slow loop round the clearing
        [B20(9), { 'rider.crouch': .35, 'upper.rx': .1, 'lift.rx': -.15, 'armR.ry': .1, 'head.ry': -.25, 'armL.rz': .4 }, 's'],
        [B20(11), { 'rider.crouch': .35, 'upper.rx': .1, 'lift.rx': -.18, 'armR.ry': .1, 'head.ry': -.3, 'armL.rz': .4 }, 's'],
        [B20(12.5), { 'rider.crouch': .2, 'head.ry': .1 }, 's'],
        // the count: four beats, four nods
        [B20(13), { 'armL.rx': -1.1, 'armL.ry': .3, 'armL.rz': .14, 'head.ry': .35, 'head.rx': .32, 'rider.crouch': .25 }, 'o'],
        [B20(13.5), { 'armL.rx': -1.05, 'armL.ry': .3, 'armL.rz': .06, 'head.ry': .35, 'head.rx': .18, 'rider.crouch': .15 }, 's'],
        [B20(14), { 'armL.rx': -1.1, 'armL.ry': .34, 'armL.rz': .16, 'head.ry': .38, 'head.rx': .32, 'rider.crouch': .25 }, 'o'],
        [B20(14.5), { 'armL.rx': -1.05, 'armL.ry': .34, 'armL.rz': .08, 'head.ry': .38, 'head.rx': .18, 'rider.crouch': .15 }, 's'],
        [B20(15), { 'armL.rx': -1.1, 'armL.ry': .38, 'armL.rz': .18, 'head.ry': .4, 'head.rx': .32, 'rider.crouch': .25 }, 'o'],
        [B20(15.5), { 'armL.rx': -1.05, 'armL.ry': .38, 'armL.rz': .1, 'head.ry': .4, 'head.rx': .18, 'rider.crouch': .15 }, 's'],
        [B20(16), { 'armL.rx': -1.15, 'armL.ry': .42, 'armL.rz': .22, 'head.ry': .42, 'head.rx': .32, 'rider.crouch': .25 }, 'o'],
        // ... and one more she never called: a look over the shoulder, a shiver
        [B20(16.75), { 'armL.rx': -.7, 'armL.ry': .2, 'head.ry': -1.05, 'head.rx': -.05, 'upper.ry': -.3, 'rider.crouch': .3, 'fx.dim': .2 }, 's'],
        [B20(17), { 'armL.rx': -.7, 'head.ry': -1.1, 'upper.ry': -.32, 'upper.rz': .05, 'rider.crouch': .35, 'fx.dim': .25 }, 's'],
        [B20(17.25), { 'armL.rx': -.7, 'head.ry': -1.05, 'upper.ry': -.3, 'upper.rz': -.05, 'rider.crouch': .35 }, 's'],
        [B20(17.5), { 'armL.rx': -.5, 'head.ry': -.2, 'upper.ry': 0, 'armR.py': 2.6, 'armR.ry': .25, 'rider.crouch': .1, 'fx.glow': 1 }, 'o'],
        // the lamp-staff comes down on the card: the Bog Toad answers
        [B20(18), Object.assign({ 'armR.py': -1.4, 'armR.ry': .2, 'armL.rz': 1.2, 'armL.rx': -.8, 'head.ry': .45, 'head.rx': .1, 'rider.crouch': .45, 'fx.glow': 2 }, squash(.2)), 'i'],
        [B20(18.5), Object.assign({ 'armR.py': 0, 'armL.rz': 1, 'armL.rx': -.7, 'head.ry': .45, 'rider.crouch': .2, 'pet.py': 4, 'fx.glow': 1.2 }, puff(.3)), 'o'],
        [B20(19.25), { 'armL.rz': .3, 'head.ry': .2, 'rider.crouch': .15 }, 's'], [1, {}, 's']]),
        circle(7, 13, 10)),
      ev: [[0, 'mouth_rise'], [B20(4), 'mouth_open'], [B20(5.5), 'mouth_out'], [B20(7), 'land', 'pet'], [B20(13), 'glyph'], [B20(16.75), 'glyph'], [B20(18), 'summon', 'Bog Toad'], [B20(19), 'mouth_close']],
      note: 'Out of the Mushroom Warden\'s mouth the lamp comes first, then Tessa, then the Bog Toad hopping out after her. She rides one slow loop round the clearing and stops facing you, counts her summons on her fingers, one a beat, and on the fifth looks over her shoulder at something that is not there. She brings the lamp-staff down on the card and the Bog Toad answers.' },
    select_pose: { name: 'Picked: lamp up, toad ready', len: 8, loop: true, q: 'bar',
      tr: { 'lift.py': osc(1, 2, 0), 'rider.crouch': { k: [[0, .15]], o: [[-.1, 8, 0, 2]] }, 'upper.ry': { k: [[0, .35]], o: [[.06, 1, 0]] }, 'head.ry': { k: [[0, .1]], o: [[.12, 1, .2]] },
        'head.rz': osc(.06, 2, .1), 'head.rx': { k: [[0, -.05]], o: [[-.04, 8, .1, 2]] }, 'armR.py': { k: [[0, 1.6]], o: [[.3, 2, .3]] }, 'armR.rz': { k: [[0, .12]], o: [[.03, 2, .4]] },
        'armL.rx': { k: [[0, -.55]], o: [[.06, 2, 0]] }, 'armL.rz': { k: [[0, .45]] }, 'pet.sx': osc(-.1, 4, 0, 2), 'pet.sy': osc(-.07, 4, 0, 2), 'pet.ry': { k: [[0, -.5]], o: [[.1, 1, 0]] }, 'fx.glow': { k: [[0, .5]], o: [[.3, 2, 0]] } },
      note: 'Three-quarter to you, the lamp-staff hoisted proudly, the front hand open toward the toad; the toad turns to look at you and puffs on every other beat.' },
    summon_in: { name: 'Lamp-staff on the card', len: 2, q: 'beat',
      tr: poses([[0, {}], [B2(.4), { 'armR.py': 2.6, 'armR.ry': .3, 'armL.rx': -.5, 'armL.rz': .3, 'head.ry': .2, 'head.rx': -.1, 'rider.crouch': .05, 'fx.glow': .8 }, 'o'],
        [B2(1), Object.assign({ 'armR.py': -1.4, 'armR.ry': .25, 'armL.rx': -1.2, 'armL.rz': .6, 'head.ry': .4, 'head.rx': .1, 'rider.crouch': .45, 'fx.glow': 2 }, squash(.2)), 'i'],
        [B2(1.35), Object.assign({ 'armR.py': 0, 'armL.rx': -1.1, 'armL.rz': .5, 'rider.crouch': .2, 'pet.py': 2.5, 'fx.glow': 1 }, puff(.25)), 'o'], [1, {}, 's']]),
      ev: [[B2(1), 'summon'], [B2(1), 'land', 'staff']], note: 'She hoists the lamp-staff and brings it down on the card on the beat, the front hand flung open: the summon comes out of the light, and the toad croaks at it.' },
    victory: { name: 'Victory: counted, all of them', len: 8, q: 'bar',
      tr: merge(poses([[0, {}], [B8(.75), { 'rider.crouch': .7, 'torso.rx': .2, 'head.rx': .2 }, 'i'],
        [B8(1.25), { 'rider.py': 4, 'rider.crouch': -.15, 'armR.py': 2.8, 'armR.rz': .2, 'armL.rz': 2.3, 'head.rx': -.35, 'lift.py': 3, 'pet.py': 6, 'fx.glow': 1.8 }, 'o'],
        [B8(3), { 'rider.py': 1, 'armR.py': 2.4, 'armL.rz': 2, 'head.rx': -.2, 'lift.py': 3.5, 'pet.py': 3, 'fx.glow': 1.2 }, 's'],
        [B8(4.5), { 'armL.rx': .45, 'armL.rz': .3, 'upper.rz': -.16, 'head.ry': .55, 'head.rx': .45, 'rider.crouch': .45, 'lift.py': 1.5 }, 's'],
        [B8(5), Object.assign({ 'armL.rx': .6, 'armL.rz': .22, 'upper.rz': -.2, 'head.ry': .55, 'head.rx': .5, 'rider.crouch': .5, 'lift.py': 1 }, squash(.15)), 'o'],
        [B8(6), Object.assign({ 'armL.rx': -1.1, 'armL.ry': .3, 'armL.rz': .14, 'head.ry': .3, 'head.rx': .3, 'rider.crouch': .25, 'lift.py': .5 }, puff(.25)), 'o'],
        [B8(7), { 'armL.rx': -.4, 'head.ry': -.1, 'head.rx': -.1, 'rider.crouch': .1 }, 's'], [1, {}, 's']]),
        { 'demo.ry': [[0, 0], [B8(1.25), 0], [B8(3.5), TAU, 'x'], [1, TAU]] }),
      ev: [[B8(1.25), 'victory'], [B8(5), 'land', 'pet'], [B8(6), 'glyph']], note: 'A hop with the lamp hoisted and a fist up, the toad jumping with her, one full turn; then she pats the toad and counts it off on one finger: one, and that is all of them.' },
    defeat: { name: 'Defeat: holds on to the toad', len: 8, q: 'bar',
      tr: poses([[0, {}], [B8(.8), { 'upper.rx': -.3, 'head.rx': -.4, 'board.rx': .25, 'lift.px': -2, 'armR.rz': .3, 'fx.dim': .3 }, 'o'],
        [B8(2.4), { 'rider.crouch': 1.1, 'upper.rx': .25, 'upper.rz': -.2, 'head.rx': .55, 'head.ry': .45, 'armL.rx': .55, 'armL.rz': .25, 'armR.rz': .22, 'armR.ry': .3, 'board.rx': -.08, 'lift.py': -4, 'fx.dim': .55, 'fx.trail': -1, 'pet.sy': -.15 }, 's'],
        [B8(5), { 'rider.crouch': 1.15, 'upper.rx': .3, 'upper.rz': -.22, 'head.rx': .6, 'head.ry': .5, 'head.rz': .1, 'armL.rx': .6, 'armL.rz': .22, 'armR.rz': .25, 'armR.ry': .3, 'lift.py': -6, 'fx.dim': .7, 'fx.trail': -1, 'pet.sy': -.18, 'pet.ry': PI * .6 }, 's'],
        [B8(6.4), { 'rider.crouch': 1.15, 'upper.rx': .32, 'upper.rz': -.22, 'head.rx': .65, 'head.ry': .5, 'head.rz': .12, 'armL.rx': .6, 'armL.rz': .22, 'armR.rz': .25, 'armR.ry': .3, 'lift.py': -7, 'lift.rz': -.08, 'fx.dim': .78, 'fx.trail': -1, 'pet.sy': -.18, 'pet.ry': PI * .7 }, 's'],
        [1, { 'rider.crouch': 1.15, 'upper.rx': .32, 'upper.rz': -.22, 'head.rx': .65, 'head.ry': .5, 'head.rz': .12, 'armL.rx': .6, 'armL.rz': .22, 'armR.rz': .25, 'armR.ry': .3, 'lift.py': -7.5, 'fx.dim': .8, 'fx.trail': -1, 'pet.sy': -.18, 'pet.ry': PI * .7 }, 's']], { zero: false }),
      ev: [[.05, 'ko'], [.1, 'defeat']], note: 'Struck down to her knees on the sinking card, curled up under her cap like a mushroom, the lamp tipping low and dimming; she leans over the Bog Toad and keeps one hand on it; the toad turns round to her. She stays on the card.' },
    meet_talk: { name: 'Talking at the ring', len: 4, loop: true, q: 'bar',
      tr: { 'lift.py': osc(.6, 1, 0), 'rider.crouch': { k: [[0, .2]], o: [[-.1, 4, 0, 2]] }, 'upper.ry': { k: [[0, .12]], o: [[.05, 1, .2]] },
        'armL.rx': { k: [[0, -.95]], o: [[.18, 2, .1]] }, 'armL.ry': { k: [[0, .25]], o: [[.15, 2, .3]] }, 'armL.rz': osc(.08, 4, 0, 2),
        'armR.rz': { k: [[0, .08]], o: [[.05, 1, .125]] }, 'head.rx': { k: [[0, .05]], o: [[.08, 4, .1, 2]] }, 'head.ry': { k: [[0, .2]], o: [[.12, 1, 0]] }, 'head.rz': osc(.06, 2, .2),
        'pet.ry': { k: [[0, -.45]], o: [[.12, 1, .3]] }, 'pet.sx': osc(-.06, 2, .5, 2) },
      note: 'Talks with the front hand, ticking points off on her fingers on the beat; the lamp sways behind and the toad stares at you.' },
    hit_heavy: { name: 'Hit, heavy (cap knocked askew)', len: 1.5, q: 'now', add: true,
      tr: poses([[0, {}], [.1, { 'upper.rx': -.4, 'head.rx': -.45, 'head.rz': .35, 'rider.crouch': .5, 'armL.rz': 1.3, 'armR.rz': .35, 'armR.py': 1, 'board.rx': .4, 'board.ry': .3, 'lift.px': -2.5, 'lift.rx': .2, 'pet.py': 4, 'fx.dim': .5 }, 'o'],
        [.4, { 'upper.rx': .15, 'head.rz': -.15, 'rider.crouch': .7, 'board.rx': -.2, 'board.ry': -.1, 'pet.py': 0, 'pet.sy': -.25, 'fx.dim': .25 }, 'i'],
        [.7, { 'board.rx': .06, 'head.rz': .08, 'rider.crouch': .3, 'pet.sy': .05 }, 's'], [1, {}, 'e']]),
      ev: [[.05, 'hit', 'heavy'], [.4, 'land', 'pet']], note: 'Knocked back, the cap jolts askew and the lamp swings wide; the toad is bounced into the air and lands flat with a splat. She bobs back up.' },
    // ---- shared moves she does her own way
    kickflip: S => ({ name: 'Kickflip (toad hops the flip)', len: 1.5, unit: 'sim', q: 'now', wrap: true,
      tr: merge(poses([[0, { 'rider.crouch': .6, 'torso.rx': .25 }], [.1, { 'rider.py': 2, 'rider.crouch': -.1, 'armL.rz': .9, 'armR.py': 1.2, 'demo.py': 5, 'pet.py': 1.5 }, 'o'],
        [.42, { 'rider.py': 6.5, 'rider.crouch': .85, 'board.py': 1.4, 'torso.rx': .3, 'head.rx': .4, 'armL.rz': 1.3, 'armL.rx': -.5, 'armR.py': 2.2, 'demo.py': 19, 'pet.py': 7, 'pet.rz': .4 }, 'o'],
        [.56, { 'rider.py': 5.8, 'rider.crouch': .7, 'board.py': .8, 'armL.rz': 1.2, 'armR.py': 2, 'demo.py': 17, 'pet.py': 6.5 }, 's'],
        [.72, { 'rider.py': 3.5, 'rider.crouch': .4, 'board.py': 1.2, 'armL.rz': 1, 'armR.py': 1.2, 'demo.py': 14, 'pet.py': 5, 'pet.rz': -.2 }, 's'],
        [.86, { 'rider.crouch': .7, 'torso.rx': .3, 'armL.rz': .5, 'demo.py': 2, 'pet.py': 2 }, 'i'], [.94, Object.assign({ 'rider.crouch': .3 }, squash(.25)), 'i'], [1, {}, 'o']]),
        { 'board.rx': [[0, 0], [.1, 0], [.78, -TAU, 's'], [1, -TAU]] }),
      ev: [[.1, 'pop'], [.12, 'trick', 'Kickflip'], [.86, 'land'], [.94, 'land', 'pet']], note: 'A springy pop with the knees pulled right up; the toad hops the flip with her and lands on the nose a moment after.' }),
    land: S => ({ name: 'Land (double bounce)', len: 1, unit: 'beat', q: 'now',
      tr: poses([[0, { 'demo.py': 3 }], [.12, Object.assign({ 'rider.crouch': .75, 'torso.rx': .3, 'head.rx': .2, 'armL.rz': .5, 'armR.py': -.8, 'lift.py': -1.4, 'fx.glow': .3 }, squash(.2)), 'i'],
        [.4, { 'rider.crouch': -.1, 'rider.py': .8, 'armL.rz': .7, 'lift.py': .6, 'pet.py': 1.5 }, 'o'], [.62, Object.assign({ 'rider.crouch': .35, 'lift.py': -.3 }, squash(.1)), 'i'], [.8, { 'rider.crouch': .05 }, 'o'], [1, {}, 's']]),
      ev: [[.12, 'land', 'light'], [.62, 'land', 'pet']], note: 'Lands soft, springs up once like a gnome on a mushroom, and settles; the toad bounces with her.' }),
    air: S => ({ name: 'In the air (lamp up, toad paddling)', len: 2, loop: true, q: 'now',
      tr: { 'rider.crouch': { k: [[0, .4]], o: [[.08, 1, 0]] }, 'rider.py': { k: [[0, 1.4]], o: [[.5, 1, .25]] }, 'board.py': { k: [[0, .9]] }, 'armR.py': { k: [[0, 2]], o: [[.3, 1, .125]] },
        'armL.rz': { k: [[0, .9]], o: [[.12, 1, 0]] }, 'board.rz': osc(.05, 1, .1), 'head.rx': -.1, 'lift.py': osc(.4, 1, 0), 'pet.py': { k: [[0, 2]], o: [[.6, 2, 0]] }, 'pet.rz': osc(.15, 2, .25),
        'demo.py': { k: [[0, 18]], o: [[2, 1, 0]] }, 'fx.glow': { k: [[0, .6]] } },
      note: 'Hanging with knees up and the lamp hoisted; the toad floats off the nose and paddles the air on the beat.' }),
    stun: S => ({ name: 'Stunned (lamp wobbling, toad clinging)', len: 4, loop: true, q: 'now',
      tr: { 'board.rx': osc(.3, 4, 0), 'board.rz': osc(.16, 3, .2), 'board.ry': osc(.14, 2, .5), 'lift.py': { k: [[0, -1]], o: [[.7, 4, 0, 1]] }, 'rider.crouch': { k: [[0, .7]], o: [[.1, 4, 0]] },
        'upper.rx': osc(-.15, 4, .1), 'upper.rz': osc(.14, 3, .3), 'armL.rz': { k: [[0, 1.2]], o: [[.5, 4, 0]] }, 'armR.rz': osc(.12, 4, .3), 'armR.ry': osc(.2, 2, .1),
        'head.ry': osc(.3, 2, 0), 'head.rz': osc(.12, 4, .2), 'pet.sy': { k: [[0, -.2]] }, 'pet.sx': { k: [[0, .1]] }, 'pet.rz': osc(.2, 4, .1), 'fx.dim': .3, 'fx.trail': -.4 },
      note: 'The card wobbles under her; one arm windmills, the lamp-staff wags, the cap rocks, and the toad flattens itself on the nose and holds on.' }),
    cruise: S => ({ name: 'Cruise (lamp out like a headlight)', len: 2, loop: true, q: 'beat', mood: true,
      tr: { 'lift.py': osc(.6, 1, 0), 'lift.rz': osc(.02, 1, .1), 'rider.crouch': { k: [[0, .25]], o: [[-.12, 2, 0, 2]] }, 'torso.rx': { k: [[0, .08]] }, 'upper.rz': { k: [[0, -.06]] },
        'armR.ry': { k: [[0, .45]], o: [[.06, 1, .25]] }, 'armR.py': { k: [[0, .8]] }, 'armL.rz': { k: [[0, .5]], o: [[.06, 2, 0]] }, 'head.ry': osc(.12, 1, 0),
        'pet.sx': osc(-.06, 2, .5, 2), 'pet.rz': osc(.04, 1, .2), 'fx.trail': .5 },
      note: 'The everyday ride: leaning a little to the nose, knees bobbing on the beat, the lamp swung forward to light the way, the toad riding up front.' })
  }
});
})(typeof window !== 'undefined' ? window : globalThis);
// ---------- Motion cast: Quill, Venom Apothecary (Sporefen, Poison). DESIGN ONLY. Parts: card trail legs torso armL armR head.
// The tasting vial is in armL (the front hand, held up at her lips at rest); a glowing flask hangs from armR (the back hand); the copper
// still is on her back, part of the torso (its halo swells with fx.glow, and torso.sy makes it heave when it bubbles over).
// How she moves: hunched and twitchy. Her bob sits on the off-beat like something bubbling, every move is a quick snap followed by a
// full-body shudder (the taste), and the front hand almost never leaves her lips. Sporefen is slow; she is the jitter inside it.
(function (G) {
'use strict';
const M = G.DSMotion, { poses, merge, osc, TAU, PI } = M;
const bt = L => b => b / L;
const B2 = bt(2), B3 = bt(3), B8 = bt(8), B20 = bt(20);
// a shudder: quick side-to-side shakes on sixteenths from beat b (in a clip L beats long), n shakes, amplitude a, on top of a base pose
const shudder = (L, b, n, a, base) => { const out = []; for (let i = 0; i < n; i++) { const k = (n - i) / n, s = i % 2 ? -1 : 1;
  out.push([(b + i * .25) / L, Object.assign({}, base, { 'upper.rz': s * a * k, 'head.ry': -s * a * 1.4 * k, 'head.rz': s * a * .8 * k, 'armR.rz': s * a * .8 * k, 'rider.crouch': (base['rider.crouch'] || 0) + .12 * k }), 's']); } return out; };
const SIP = { 'head.rx': -.32, 'armL.rx': -.42, 'upper.rx': -.04 };            // head back, the vial tipped to the lips
const HUNCH = { 'torso.rx': .12, 'upper.rx': .06 };
M.cast('quill', {
  name: 'Quill', about: 'Hunched and twitchy: her bob sits on the off-beat like something bubbling. Quick snapped moves, each followed by a full-body shudder; the vial hand never leaves her lips for long.',
  style: { w: .4, snap: .75, float: .4, flair: .6, bounce: .55, lean: .65, tuck: .5, arms: 'prop', spin: -1, el: 'Poison' },
  clips: {
    idle: S => ({ len: 4, loop: true, q: 'bar', mood: true, name: 'Idle on the card',
      tr: { 'lift.py': osc(.6, 1, 0), 'lift.rx': osc(.02, 1, .3), 'rider.crouch': { k: [[0, .22]], o: [[-.1, 4, .5, 2]] }, 'torso.rx': { k: [[0, .12]], o: [[.03, 4, .5, 2]] }, 'upper.rx': { k: [[0, .06]] },
        'head.rx': osc(.14, 2, 0, 2), 'armL.rx': osc(.12, 2, .02, 2), 'head.ry': { k: [[0, .08]], o: [[.14, 1, .1]] }, 'head.rz': osc(.05, 2, .3),
        'armR.rz': osc(.07, 1, .25), 'armR.rx': osc(.05, 2, .4), 'torso.sy': osc(-.03, 4, 0, 2), 'fx.glow': { k: [[0, .3]], o: [[-.3, 4, 0, 2]] } },
      note: 'Hunched over her vial with her knees bobbing on the off-beat; a sip on beats one and three (head back, vial up), the hanging flask swinging, and the still on her back heaving and glowing on every downbeat.' }),
    fidget_a: { name: 'Tastes, shudders, tastes again', len: 8, q: 'bar',
      tr: poses([[0, {}], [B8(1), Object.assign({ 'rider.crouch': .1 }, SIP), 's'], [B8(1.75), Object.assign({ 'rider.crouch': .12, 'head.rx': -.38, 'armL.rx': -.5 }), 's'],
        ...shudder(8, 2, 6, .16, { 'head.rx': .15, 'armL.rx': .2, 'torso.rx': .2, 'rider.crouch': .3 }),
        [B8(3.75), { 'head.rx': .3, 'head.ry': .25, 'armL.rx': .35, 'armL.ry': .2, 'torso.rx': .15, 'rider.crouch': .25 }, 's'],
        [B8(4.5), { 'head.rx': .25, 'head.ry': .3, 'head.rz': .2, 'armL.rx': .3, 'armL.ry': .25, 'armR.rz': -.25, 'rider.crouch': .2 }, 's'],
        [B8(5), Object.assign({ 'rider.crouch': .1 }, SIP), 'o'],
        ...shudder(8, 5.5, 4, .09, { 'head.rx': .05, 'rider.crouch': .2 }),
        [B8(6.5), { 'head.rx': .18, 'head.ry': -.1, 'rider.crouch': .15 }, 's'], [B8(6.75), { 'head.rx': -.1, 'rider.crouch': .1 }, 's'],
        [B8(7), { 'head.rx': .18, 'armR.rx': -.6, 'armR.rz': -.2, 'rider.crouch': .2, 'fx.glow': .6 }, 'o'], [B8(7.5), { 'head.rx': 0, 'armR.rx': -.2, 'rider.crouch': .1 }, 's'], [1, {}, 's']]),
      ev: [[B8(2), 'element'], [B8(7), 'glyph']], note: 'A long sip, then a full-body shudder from the boots up; she peers at the vial, frowns, and tastes again. A smaller shudder, a smack of the lips, two nods and a little toast with the flask: good batch.' },
    fidget_b: { name: 'The still bubbles over', len: 8, q: 'bar',
      tr: poses([[0, {}], [B8(1), { 'armR.rx': -1.35, 'armR.ry': -.3, 'head.ry': -.45, 'head.rx': -.05, 'armL.rx': .25, 'rider.crouch': .15 }, 's'],
        [B8(2), { 'armR.rx': -1.4, 'armR.ry': -.3, 'armR.rz': -.15, 'head.ry': -.5, 'head.rx': -.08, 'armL.rx': .25, 'rider.crouch': .2 }, 'o'],
        [B8(2.5), { 'armR.rx': -1.4, 'armR.ry': -.3, 'armR.rz': .15, 'head.ry': -.48, 'armL.rx': .25, 'rider.crouch': .15 }, 'o'],
        [B8(3), { 'armR.rx': -1.4, 'armR.ry': -.3, 'armR.rz': -.12, 'head.ry': -.5, 'armL.rx': .25, 'rider.crouch': .2 }, 'o'],
        [B8(3.5), { 'armR.rx': -1.35, 'armR.ry': -.3, 'head.ry': -.4, 'head.rx': .1, 'armL.rx': .2, 'rider.crouch': .15 }, 's'],
        // the downbeat of bar two: the still boils over behind her
        [B8(4), { 'rider.py': 1.6, 'rider.crouch': -.1, 'torso.sy': .09, 'torso.sx': .05, 'armR.rx': -.9, 'armR.rz': -.6, 'armL.rx': -.3, 'head.ry': -1.05, 'head.rx': -.1, 'upper.ry': -.3, 'fx.glow': 1.6 }, 'o'],
        [B8(4.5), { 'rider.crouch': .3, 'torso.sy': .03, 'armR.rx': .3, 'armR.rz': -.2, 'head.ry': -1.1, 'upper.ry': -.32, 'fx.glow': 1.4 }, 'i'],
        [B8(5), { 'rider.crouch': .25, 'armR.rx': .85, 'armR.rz': -.25, 'head.ry': -1.05, 'upper.ry': -.3, 'fx.glow': 1.2 }, 'o'],
        [B8(5.5), { 'rider.crouch': .2, 'armR.rx': .55, 'armR.rz': -.2, 'head.ry': -1, 'upper.ry': -.28, 'fx.glow': .9 }, 's'],
        [B8(6), { 'rider.crouch': .25, 'armR.rx': .85, 'armR.rz': -.25, 'head.ry': -1, 'upper.ry': -.28, 'fx.glow': .6 }, 'o'],
        [B8(7), { 'rider.crouch': .1, 'armR.rx': .1, 'head.ry': .2, 'head.rx': -.18, 'upper.ry': 0, 'fx.glow': .3 }, 's'], [1, {}, 's']]),
      ev: [[B8(4), 'element'], [B8(5), 'land', 'pat'], [B8(6), 'land', 'pat']], note: 'She holds the flask up to her pink spectacles and shakes it, reading the colour; on the next downbeat the still on her back boils over, she jumps, glares over her shoulder, and pats it down twice. A proud sniff.' },
    taunt: { name: 'Thin enough to see through', len: 2, q: 'beat',
      tr: poses([[0, {}], [B2(.4), { 'armL.ry': .45, 'armL.rx': -1.45, 'armL.rz': .35, 'head.ry': .5, 'head.rx': -.28, 'upper.rx': -.1, 'upper.ry': .15, 'rider.crouch': .08 }, 'b'],
        [B2(.75), { 'armL.ry': .45, 'armL.rx': -1.5, 'armL.rz': .4, 'head.ry': .55, 'head.rx': -.3, 'upper.rx': -.12, 'upper.ry': .18, 'rider.crouch': .1, 'fx.glow': 1 }, 's'],
        [B2(1), { 'armL.ry': .4, 'armL.rx': -1.4, 'armL.rz': .3, 'head.ry': 0, 'head.rx': .3, 'head.rz': -.2, 'upper.rx': .1, 'upper.ry': 0, 'rider.crouch': .3, 'fx.glow': 1.4 }, 'o'],
        [B2(1.25), { 'armL.ry': .4, 'armL.rx': -1.3, 'armL.rz': .3, 'head.rx': .22, 'head.rz': .18, 'upper.rz': .08, 'upper.rx': .04, 'rider.crouch': .12, 'fx.glow': .8 }, 's'],
        [B2(1.5), { 'armL.ry': .35, 'armL.rx': -1.2, 'armL.rz': .25, 'head.rx': .3, 'head.rz': -.18, 'upper.rz': -.08, 'upper.rx': .08, 'rider.crouch': .3 }, 's'],
        [B2(1.75), { 'armL.ry': .2, 'armL.rx': -.5, 'armL.rz': .1, 'head.rx': .1, 'head.rz': .08, 'upper.rz': .04, 'rider.crouch': .12 }, 's'], [1, {}, 's']]),
      ev: [[B2(.4), 'taunt']], note: 'She holds the vial up to the light and looks through it, then lowers her chin and looks at you over her pink spectacles, and cackles: shoulders bouncing on the eighths.' },
    signature: { name: 'Last Drop (signature)', len: 3, unit: 'sim', q: 'now', grp: 'Specials',
      tr: merge(poses([[0, { 'rider.crouch': .8, 'torso.rx': .3, 'upper.rx': .1 }],
        [B3(.3), { 'rider.py': 3, 'rider.crouch': -.2, 'armR.rz': -1.2, 'armL.rx': .1, 'head.rx': -.1, 'demo.py': 8, 'fx.glow': 1 }, 'o'],
        [B3(1.1), Object.assign({ 'rider.py': 8.5, 'board.py': 2.4, 'rider.crouch': .45, 'armR.rz': -1.3, 'demo.py': 24, 'fx.glow': 1.6, 'fx.trail': 2 }, SIP, { 'head.rx': -.5, 'armL.rx': -.55 }), 'o'],
        [B3(1.4), { 'rider.py': 8.5, 'board.py': 1.4, 'rider.crouch': .5, 'upper.rz': .16, 'head.ry': -.2, 'head.rz': .12, 'armR.rz': -1.5, 'demo.py': 24, 'fx.glow': 2 }, 's'],
        [B3(1.6), { 'rider.py': 8, 'board.py': 1.2, 'rider.crouch': .55, 'upper.rz': -.16, 'head.ry': .2, 'head.rz': -.12, 'armR.rz': -1.1, 'demo.py': 23, 'fx.glow': 2 }, 's'],
        [B3(1.8), { 'rider.py': 7.2, 'board.py': 1.2, 'rider.crouch': .6, 'upper.rz': .1, 'head.ry': -.12, 'armR.rz': -1.4, 'demo.py': 21, 'fx.glow': 1.8 }, 's'],
        [B3(2.2), { 'rider.py': 5, 'board.py': 1.6, 'rider.crouch': .5, 'upper.rz': 0, 'armR.rz': -.9, 'armL.rx': .2, 'demo.py': 14, 'fx.glow': 1.2 }, 's'],
        [B3(2.55), { 'rider.crouch': .85, 'torso.rx': .35, 'armR.rz': -.5, 'demo.py': 0, 'lift.py': -1.4 }, 'i'], [1, {}, 'b']]),
        { 'board.ry': [[0, 0], [B3(.3), 0], [B3(2.3), -TAU, 's'], [1, -TAU]], 'board.rx': [[0, 0], [B3(1.3), 0], [B3(2.35), -TAU, 'x'], [1, -TAU]], 'demo.ry': [[0, 0], [B3(1.85), 0], [B3(2.45), -PI, 'o'], [1, -PI]] }),
        // review: she no longer turns a smooth full circle (that read the same as Oren's floating 360 tre); she hangs square while she
        // drinks and shudders, then snaps a late half turn with the late flip and lands fakie, woozy
      ev: [[B3(.25), 'pop'], [B3(.3), 'trick', 'Last Drop'], [B3(1.1), 'element'], [B3(2.55), 'land', 'special']],
      note: 'A hunched pop with the flask flung out; at the top she tips back the last drop of the vial and shudders the length of her body while the card spins a slow 360 shove under her, then kicks a late flip into it and snaps a half turn with it, landing backwards and swaying: a late tre flip, drunk to the dregs.' },
    story_entrance: { name: 'Out of the Venom Still, tasting', len: 20, q: 'bar', mouthOpen: 4,
      line: 'The Weaver wants it thinner every time. Thin enough, you can see through it.',
      tr: merge(poses([[0, Object.assign({ 'rider.crouch': .9, 'upper.rx': .3, 'fx.dim': .4 }, SIP)],
        [B20(4), Object.assign({ 'rider.crouch': .9, 'upper.rx': .3, 'fx.dim': .1, 'fx.glow': .8 }, SIP), 's'],
        [B20(5.25), Object.assign({ 'rider.crouch': .4, 'upper.rx': .05, 'fx.glow': 1.2 }, SIP, { 'head.rx': -.4 }), 's'],
        ...shudder(20, 5.75, 6, .15, { 'rider.crouch': .3, 'head.rx': .15, 'torso.rx': .15 }),
        [B20(7.5), { 'rider.crouch': .3, 'torso.rx': .15, 'head.ry': .2 }, 's'],
        // a weaving ride up to you
        [B20(9), { 'rider.crouch': .35, 'torso.rx': .2, 'lift.rx': .15, 'upper.rz': -.08, 'armR.rz': -.4 }, 's'], [B20(10), { 'rider.crouch': .35, 'torso.rx': .2, 'lift.rx': -.15, 'upper.rz': .08, 'armR.rz': .2 }, 's'],
        [B20(11), { 'rider.crouch': .2, 'torso.rx': .12, 'lift.rx': 0, 'armR.rz': -.1 }, 's'],
        // the lore: holds the vial to the light, shows it to you, tastes it
        [B20(12), { 'armL.ry': .5, 'armL.rx': -.6, 'head.ry': .45, 'head.rx': -.1, 'rider.crouch': .1 }, 's'],
        [B20(13), { 'armL.ry': .55, 'armL.rx': -.7, 'head.ry': .5, 'head.rx': -.12, 'head.rz': .1, 'rider.crouch': .12, 'fx.glow': .8 }, 's'],
        [B20(14), { 'armL.ry': .2, 'armL.rx': -1.1, 'head.ry': .1, 'head.rx': .2, 'head.rz': -.12, 'upper.rx': .1, 'rider.crouch': .2 }, 's'],
        [B20(15), Object.assign({ 'rider.crouch': .1 }, SIP), 'o'],
        ...shudder(20, 15.5, 4, .12, { 'rider.crouch': .25, 'head.rx': .1 }),
        [B20(16.5), { 'head.rx': .2, 'rider.crouch': .15 }, 's'],
        // reaches back to the still for a flask, and flings it on the beat
        [B20(17.25), { 'armR.rx': 1, 'armR.rz': -.3, 'upper.ry': -.3, 'head.ry': -.6, 'rider.crouch': .35, 'fx.glow': 1 }, 's'],
        [B20(18), { 'armR.rx': -1.6, 'armR.rz': -1, 'upper.ry': .3, 'head.ry': .35, 'head.rx': -.1, 'rider.crouch': .05, 'torso.sy': .08, 'fx.glow': 2 }, 'b'],
        [B20(18.75), { 'armR.rx': -1.2, 'armR.rz': -.6, 'upper.ry': .2, 'head.ry': .25, 'rider.crouch': .15, 'fx.glow': 1 }, 's'], [1, {}, 's']]),
        { 'demo.px': [[0, 0], [B20(7), 0], [B20(11.5), 26, 's'], [1, 26]], 'demo.pz': [[0, 0], [B20(7), 0], [B20(8.5), 5, 's'], [B20(10), -4, 's'], [B20(11.5), 0, 's']],
          'demo.ry': [[0, 0], [B20(7), 0], [B20(8), -.35, 's'], [B20(9.5), .35, 's'], [B20(11), -.1, 's'], [B20(11.8), 0, 's']] }),
      ev: [[0, 'mouth_rise'], [B20(4), 'mouth_open'], [B20(5.25), 'mouth_out'], [B20(5.75), 'element'], [B20(13), 'glyph'], [B20(15.5), 'element'], [B20(18), 'summon', 'Thornback Hedgehog'], [B20(19), 'mouth_close']],
      note: 'The Venom Still opens and Quill rises out of it already sipping; the taste hits and she shudders from the boots up. She weaves up to you, holds the vial to the light so you can see how thin it is, tastes it, shudders again, then reaches back into the still on her back and flings a flask on the beat: out comes the Thornback Hedgehog.' },
    select_pose: { name: 'Picked: a toast', len: 8, loop: true, q: 'bar',
      tr: { 'lift.py': osc(.9, 2, 0), 'rider.crouch': { k: [[0, .2]], o: [[-.1, 8, .5, 2]] }, 'torso.rx': { k: [[0, .12]] }, 'upper.ry': { k: [[0, -.35]], o: [[.06, 1, 0]] },
        'head.ry': { k: [[0, .25]], o: [[.1, 1, .2]] }, 'head.rz': { k: [[0, -.12]], o: [[.05, 2, .1]] }, 'head.rx': osc(.08, 4, 0, 2),
        'armL.ry': { k: [[0, .45]] }, 'armL.rx': { k: [[0, -.75]], o: [[.08, 4, 0, 2]] }, 'armR.rx': { k: [[0, -1.3]], o: [[.14, 4, 0, 2]] }, 'armR.ry': { k: [[0, -.2]] }, 'armR.rz': { k: [[0, -.25]], o: [[.06, 2, .25]] }, 'torso.sy': osc(-.03, 4, 0, 2), 'fx.glow': { k: [[0, .4]], o: [[-.3, 4, 0, 2]] } },
      note: 'Three-quarter to you, the flask held out in a toast and lifted on every other beat, the vial at her lips, head cocked over her spectacles, the flask swinging and the still bubbling.' },
    summon_in: { name: 'Uncorks and flings a flask', len: 2, q: 'beat',
      tr: poses([[0, {}], [B2(.4), { 'armR.rx': -1.3, 'armR.ry': -.2, 'head.ry': -.45, 'head.rx': .1, 'upper.ry': -.15, 'rider.crouch': .2 }, 'o'],
        [B2(.6), { 'armR.rx': -1.35, 'armR.ry': -.2, 'head.ry': -.5, 'head.rx': .15, 'head.rz': .1, 'upper.ry': -.18, 'rider.crouch': .25 }, 's'],
        [B2(1), { 'armR.rx': -1.6, 'armR.rz': -1, 'head.ry': .3, 'head.rx': -.1, 'upper.ry': .3, 'rider.crouch': .05, 'fx.glow': 2 }, 'b'],
        [B2(1.4), { 'armR.rx': -1.2, 'armR.rz': -.6, 'upper.ry': .2, 'head.ry': .2, 'rider.crouch': .15, 'fx.glow': 1 }, 's'], [1, {}, 's']]),
      ev: [[B2(.6), 'pop', 'cork'], [B2(1), 'summon']], note: 'She brings the flask up and bites the cork out, then flings the flask out in front on the beat; the summon steps out of the green splash.' },
    victory: { name: 'Victory: proof', len: 8, q: 'bar',
      tr: merge(poses([[0, {}], [B8(1), Object.assign({ 'rider.crouch': .15 }, SIP, { 'head.rx': -.55, 'armL.rx': -.6 }), 's'],
        [B8(2), Object.assign({ 'rider.crouch': .15 }, SIP, { 'head.rx': -.6, 'armL.rx': -.65 }), 's'],
        ...shudder(8, 2.25, 7, .17, { 'rider.crouch': .35, 'head.rx': .15, 'torso.rx': .2 }),
        [B8(4.25), { 'rider.crouch': .7, 'torso.rx': .25, 'head.rx': .2 }, 'i'],
        [B8(4.75), { 'rider.py': 3.5, 'rider.crouch': -.15, 'armL.ry': .5, 'armL.rx': -.6, 'armR.rz': -1.6, 'head.rx': -.3, 'lift.py': 3, 'torso.sy': .08, 'fx.glow': 2 }, 'o'],
        [B8(6.5), { 'rider.py': 1, 'armL.ry': .5, 'armL.rx': -.6, 'armR.rz': -1, 'head.rx': -.15, 'lift.py': 2, 'fx.glow': 1 }, 's'], [1, {}, 's']]),
        { 'demo.ry': [[0, 0], [B8(4.75), 0], [B8(6.5), -TAU, 'x'], [1, -TAU]] }),
      ev: [[B8(1), 'glyph'], [B8(2.25), 'element'], [B8(4.75), 'victory']], note: 'She drinks the whole vial to the dregs, shudders from head to toe for two long beats, then whoops into a spinning hop with the empty vial raised and the still boiling over behind her.' },
    defeat: { name: 'Defeat: the still goes cold', len: 8, q: 'bar',
      tr: poses([[0, {}], [B8(.8), { 'upper.rx': -.3, 'head.rx': -.45, 'board.rx': .25, 'lift.px': -2, 'armL.rx': .3, 'armR.rz': -.6, 'fx.dim': .3 }, 'o'],
        [B8(2.4), { 'rider.crouch': 1.1, 'upper.rx': .38, 'torso.rx': .2, 'head.rx': .5, 'armL.rx': .75, 'armL.rz': .1, 'armR.rx': -.35, 'armR.rz': .15, 'board.rx': -.08, 'lift.py': -4, 'fx.dim': .55, 'fx.trail': -1 }, 's'],
        [B8(4), { 'rider.crouch': 1.15, 'upper.rx': .42, 'torso.rx': .22, 'head.rx': .3, 'head.ry': -.6, 'armL.rx': .75, 'armR.rx': -.35, 'lift.py': -5.5, 'torso.sy': .04, 'fx.dim': .6, 'fx.trail': -1 }, 's'],
        [B8(5.5), { 'rider.crouch': 1.15, 'upper.rx': .45, 'torso.rx': .22, 'head.rx': .5, 'head.ry': -.1, 'armL.rx': .8, 'armR.rx': -.4, 'lift.py': -7, 'lift.rz': -.08, 'fx.dim': .78, 'fx.trail': -1 }, 's'],
        [1, { 'rider.crouch': 1.15, 'upper.rx': .45, 'torso.rx': .22, 'head.rx': .52, 'head.ry': -.1, 'armL.rx': .8, 'armR.rx': -.4, 'lift.py': -7.5, 'fx.dim': .8, 'fx.trail': -1 }, 's']], { zero: false }),
      ev: [[.05, 'ko'], [.1, 'defeat']], note: 'Struck down to her knees on the sinking card, the vial hand dropping to her lap; the still on her back gives one last weak bubble, she glances back at it, and bows her head as it goes cold. She stays on the card.' },
    meet_talk: { name: 'Talking at the ring', len: 4, loop: true, q: 'bar',
      tr: { 'lift.py': osc(.5, 1, 0), 'rider.crouch': { k: [[0, .22]], o: [[-.08, 4, .5, 2]] }, 'torso.rx': { k: [[0, .12]] }, 'upper.ry': { k: [[0, .1]], o: [[.05, 1, .2]] },
        'armL.rx': { k: [[0, .15]], o: [[.15, 2, .1]] }, 'armL.ry': osc(.2, 4, .25), 'armR.rz': osc(.08, 1, .25),
        'head.rx': osc(.1, 4, .5, 2), 'head.ry': { k: [[0, .15]], o: [[.12, 1, 0]] }, 'head.rz': osc(.07, 2, .2), 'fx.glow': { k: [[0, .3]], o: [[-.25, 4, 0, 2]] } },
      note: 'Wags the vial at you as she talks, the head bobbing on the off-beat, the flask swinging; the still keeps time on the downbeat.' },
    hit_heavy: { name: 'Hit, heavy (saves the vial)', len: 1.5, q: 'now', add: true,
      tr: poses([[0, {}], [.1, { 'upper.rx': -.4, 'upper.ry': -.45, 'head.rx': -.35, 'head.ry': -.3, 'rider.crouch': .5, 'armL.rx': -.2, 'armL.ry': -.3, 'armR.rz': -1.3, 'board.rx': .4, 'board.ry': .35, 'lift.px': -2.5, 'lift.rx': .25, 'fx.dim': .5 }, 'o'],
        [.4, { 'upper.rx': .15, 'upper.ry': -.2, 'rider.crouch': .7, 'armL.rx': -.1, 'armR.rz': -.4, 'board.rx': -.2, 'board.ry': -.1, 'fx.dim': .25 }, 's'],
        [.6, { 'board.rx': .06, 'rider.crouch': .35, 'armL.rx': -.25, 'head.rx': -.2 }, 's'], [.75, { 'rider.crouch': .25, 'head.rx': 0 }, 's'], [1, {}, 'e']]),
      ev: [[.05, 'hit', 'heavy']], note: 'Knocked back, she twists away to shield the vial with her body while the flask flails out; she checks the vial is whole, takes a quick sip for her nerves, and rides it out.' },
    // ---- shared moves she does her own way
    ollie: S => ({ name: 'Ollie (a sip at the top)', len: 1.5, unit: 'sim', q: 'now',
      tr: poses([[0, { 'rider.crouch': .7, 'torso.rx': .35 }], [.12, { 'rider.crouch': -.2, 'rider.py': 1.5, 'board.rz': .5, 'torso.rx': .1, 'armR.rz': -.9, 'demo.py': 4 }, 'o'],
        [.32, Object.assign({ 'rider.py': 3.2, 'rider.crouch': .4, 'board.rz': -.06, 'board.py': 2, 'armR.rz': -.8, 'demo.py': 15 }, SIP), 'o'],
        [.6, Object.assign({ 'rider.py': 2.3, 'rider.crouch': .35, 'board.py': 1.4, 'armR.rz': -.7, 'demo.py': 16 }, SIP), 's'],
        [.88, { 'rider.crouch': .6, 'torso.rx': .25, 'armR.rz': -.4, 'demo.py': 2 }, 'i'], [1, {}, 'b']]),
      ev: [[.12, 'pop'], [.88, 'land']], note: 'A snapped pop, and at the top of it she takes a sip as if nothing were happening; the flask swings out for balance.' }),
    land: S => ({ name: 'Land (and a hiccup)', len: 1, unit: 'beat', q: 'now',
      tr: poses([[0, { 'demo.py': 3 }], [.12, { 'rider.crouch': .7, 'torso.rx': .35, 'head.rx': .2, 'armR.rz': -.5, 'lift.py': -1.4, 'fx.glow': .3 }, 'i'], [.4, { 'rider.crouch': .25, 'torso.rx': .15 }, 'o'],
        [.62, { 'rider.crouch': .1, 'rider.py': .7, 'upper.rx': -.08, 'head.rx': -.25, 'torso.sy': .05 }, 'o'], [.8, { 'rider.crouch': .15 }, 's'], [1, {}, 's']]),
      ev: [[.12, 'land', 'light']], note: 'Lands hunched and quick, then a little hiccup on the off-beat jolts her up an inch.' }),
    stun: S => ({ name: 'Stunned (woozy)', len: 4, loop: true, q: 'now',
      tr: { 'board.rx': osc(.3, 4, 0), 'board.rz': osc(.16, 3, .2), 'board.ry': osc(.15, 2, .5), 'lift.py': { k: [[0, -1.1]], o: [[.7, 4, 0, 1]] }, 'rider.crouch': { k: [[0, .65]], o: [[.08, 4, 0]] },
        'upper.rz': osc(.2, 2, 0), 'upper.rx': osc(.12, 4, .25), 'head.rz': osc(-.25, 2, .1), 'head.ry': osc(.3, 1, 0), 'head.rx': { k: [[0, .1]] },
        'armL.rx': { k: [[0, -.2]], o: [[.1, 2, .2]] }, 'armR.rz': { k: [[0, -1.1]], o: [[.4, 2, .4]] }, 'fx.dim': .3, 'fx.trail': -.4 },
      note: 'The card wobbles under her and she sways in slow drunken circles, head lolling the other way, the flask arm out for balance and the vial still held carefully upright.' }),
    hit_light: S => ({ name: 'Hit, light (vial first)', len: .75, q: 'now', add: true,
      tr: poses([[0, {}], [.15, { 'upper.rx': -.2, 'upper.ry': -.3, 'head.rx': -.25, 'head.ry': .2, 'armL.ry': -.25, 'armR.rz': -.6, 'board.rx': .12, 'lift.px': -.6, 'fx.dim': .35 }, 'o'], [.5, { 'upper.rx': .06, 'upper.ry': -.1, 'board.rx': -.05, 'fx.dim': .1 }, 's'], [1, {}, 'e']]),
      ev: [[.05, 'hit', 'light']], note: 'A flinch that turns the vial away from the blow before anything else.' }),
    cruise: S => ({ name: 'Cruise (hunched lurch)', len: 2, loop: true, q: 'beat', mood: true,
      tr: { 'lift.py': osc(.5, 1, 0), 'lift.rz': osc(.02, 1, .1), 'rider.crouch': { k: [[0, .3]], o: [[-.1, 2, .5, 2]] }, 'torso.rx': { k: [[0, .2]], o: [[.04, 2, .5, 2]] }, 'upper.rz': { k: [[0, -.05]], o: [[.04, 1, 0]] },
        'armR.rz': { k: [[0, -.35]], o: [[.08, 1, .25]] }, 'armL.rx': osc(.06, 2, 0, 2), 'head.ry': osc(.1, 1, 0), 'fx.trail': .5 },
      note: 'The everyday ride: hunched low and lurching on the off-beat, the flask arm out, the vial at her lips.' })
  }
});
})(typeof window !== 'undefined' ? window : globalThis);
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
// ---------- Motion cast: Oren, Page Binder (Dawn Causeway, Light). DESIGN ONLY. Parts: card trail legs torso armL armR head.
// How he moves: an old scholar who reads as he rides. Stooped a little over the page, head down, everything a touch late and deliberate,
// as if he finishes the sentence before he does the thing. The staff is his third leg: it taps the card on the downbeat, takes his weight
// on a landing, raps for silence, and the caged sun at its top flares when he is suddenly, briefly spry. Tempo 92/100/80: ceremonial, unhurried.
// Rig notes (seen on the sheets): the staff is part of armR and runs through his hand near the shoulder, so armR.rx > 0 tips the caged sun
// forward, armR.rz < 0 tips it toward the nose, armR.py lifts the whole staff (raise it) or drives it down (a tap). The grimoire hangs at his
// front hip on the torso; armL rz -.3 / rx .2 puts his front hand on it. upper.rx pivots at the feet of a tall man: .3 is already a deep bow.
// He has no page part: the loose pages are the trail and the glyph bursts.
(function (G) {
'use strict';
const M = G.DSMotion, { poses, merge, osc, TAU, PI } = M;
const B = (b, L) => b / L;
// poses that hold each channel until it is named again; the last pose returns every named channel to 0 (or holds them when end === false)
const seq = (list, end) => { const ch = new Set(); for (const p of list) for (const c in p[1]) ch.add(c);
  const last = list[list.length - 1][1]; if (end !== false) for (const c of ch) if (!(c in last)) last[c] = 0; return poses(list, { keep: true }); };
// a ride round a circle between beats b0 and b1 that comes back to where it started, facing the way it began
const circle = (b0, b1, L, R, dir) => { const px = [[0, 0], [b0 / L, 0]], pz = [[0, 0], [b0 / L, 0]], ry = [[0, 0], [b0 / L, 0]], N = 12;
  for (let i = 1; i <= N; i++) { const u = i / N, s = u * u * (3 - 2 * u), th = TAU * s, t = (b0 + (b1 - b0) * u) / L;
    px.push([t, R * Math.sin(th), 'l']); pz.push([t, dir * R * (1 - Math.cos(th)), 'l']); ry.push([t, -dir * th, 'l']); }
  px.push([1, 0]); pz.push([1, 0]); ry.push([1, -dir * TAU]); return { 'demo.px': px, 'demo.pz': pz, 'demo.ry': ry }; };
const READ = () => ({ 'upper.rx': .1, 'head.rx': .26, 'armL.rx': -.25 });          // his resting stoop over the page
const L8 = 8, L20 = 20;
M.cast('oren', {
  name: 'Oren', about: 'Reads as he rides: stooped over the page, a beat late and deliberate, the staff tapping the downbeat. Then the caged sun flares and he is suddenly spry.',
  style: { w: .55, snap: .3, float: .6, flair: .45, bounce: .3, lean: .4, tuck: .3, arms: 'prop', spin: -1, el: 'Light', glow: 0xffd27a, accent: 0x141a3a },
  clips: {
    idle: S => ({ len: 4, loop: true, q: 'bar', mood: true, name: 'Reading on the card',
      tr: { 'lift.py': osc(.6, 1, 0), 'lift.rx': osc(.02, 1, .25), 'rider.crouch': { k: [[0, .15]], o: [[-.08, 4, 0, 2]] },
        'upper.rx': { k: [[0, .1]], o: [[-.015, 4, .05, 2]] }, 'upper.ry': osc(.04, 1, .3),
        'head.rx': { k: [[0, .26]], o: [[.03, 2, .1]] }, 'head.ry': { k: [[0, .04]], o: [[.1, 2, 0, 3]] },
        'armL.rx': { k: [[0, -.25]], o: [[.05, 1, .3]] }, 'armL.rz': -.05, 'armL.ry': osc(.14, 1, 0),
        'armR.rz': { k: [[0, .05]], o: [[.025, 1, .5]] }, 'armR.py': { k: [[0, 0]], o: [[.9, 1, 0, 2]] },
        'fx.glow': { k: [[0, .1]], o: [[-.45, 1, .02, 2]] } },
      note: 'Stooped over the page in his front hand, eyes running along the lines left to right twice a bar, turning a page once a bar. The staff taps the card on every downbeat and the caged sun swells with it.' }),
    fidget_a: { name: 'Catches a loose page', len: L8, q: 'bar',
      tr: seq([[0, READ()],
        [B(1, L8), { 'head.rx': -.25, 'head.ry': -.5, 'upper.rx': 0, 'upper.ry': -.15, 'armL.rx': -.5 }, 'o'],
        [B(2, L8), { 'head.rx': -.28, 'head.ry': .15, 'upper.ry': .02 }, 's'],
        [B(3, L8), { 'head.rx': -.25, 'head.ry': .5, 'upper.ry': .22, 'armL.rz': .6, 'armL.rx': -.9 }, 's'],
        [B(3.5, L8), { 'head.rx': -.3, 'head.ry': .4, 'armL.rz': 1.7, 'armL.rx': -1.4, 'upper.rz': -.06, 'rider.crouch': -.1, 'fx.glow': .7 }, 'b'],
        [B(4.5, L8), { 'head.rx': .3, 'head.ry': .12, 'armL.rz': .25, 'armL.rx': -1.1, 'upper.rz': 0, 'upper.rx': .12, 'upper.ry': .1, 'rider.crouch': .1, 'fx.glow': .3 }, 's'],
        [B(5.5, L8), { 'head.rx': .3, 'head.ry': .25, 'armL.rz': -.3, 'armL.rx': .2, 'armL.ry': .3, 'upper.rx': .16, 'upper.ry': .12 }, 's'],
        [B(6, L8), { 'armR.py': -1.8, 'rider.crouch': .25, 'fx.glow': 1.6 }, 'i'],
        [B(6.5, L8), { 'armR.py': .4, 'rider.crouch': .12, 'fx.glow': .8 }, 'o'],
        [B(7.5, L8), Object.assign({ 'head.ry': 0, 'armL.rz': 0, 'armL.ry': 0, 'upper.ry': 0, 'armR.py': 0, 'rider.crouch': 0, 'fx.glow': 0 }, READ()), 's'], [1, {}, 's']]),
      ev: [[B(1, L8), 'trick', 'page'], [B(3.5, L8), 'glyph'], [B(6, L8), 'glyph']],
      note: 'A page tears free: his head jerks up and follows it round over his hat for two beats, then he snatches it out of the air on the half beat, frowns at it, presses it back into the grimoire at his hip and raps the staff once to bind it.' },
    fidget_b: { name: 'The missing page', len: L8, q: 'bar',
      tr: seq([[0, READ()],
        [B(.5, L8), { 'head.rx': .3, 'upper.rx': .14, 'armL.rx': -.4 }, 's'],
        [B(1, L8), { 'armL.ry': .35, 'head.ry': .1 }, 'o'], [B(1.5, L8), { 'armL.ry': -.1, 'head.ry': -.04 }, 'o'],
        [B(2, L8), { 'armL.ry': .35, 'head.ry': .1 }, 'o'], [B(2.5, L8), { 'armL.ry': -.1, 'head.ry': -.04 }, 'o'],
        [B(3, L8), { 'armL.ry': 0, 'armL.rx': -.6, 'head.rx': .34, 'head.ry': 0, 'upper.rx': .18 }, 'b'],
        [B(4, L8), { 'armL.rx': -.5, 'armL.rz': -.2, 'head.rz': .12 }, 's'],
        [B(5, L8), { 'head.ry': .8, 'head.rx': -.05, 'head.rz': 0, 'upper.ry': .2, 'upper.rx': .08, 'armL.rx': -.35, 'armL.rz': .05 }, 's'],
        [B(6, L8), { 'upper.rx': .2, 'rider.crouch': .3, 'armL.rz': -.1, 'armR.rz': .1, 'head.rx': .22, 'head.ry': .55, 'torso.sy': -.03 }, 's'],
        [B(6.5, L8), { 'head.ry': .25 }, 's'], [B(7, L8), { 'head.ry': .45, 'torso.sy': 0 }, 's'],
        [B(7.6, L8), Object.assign({ 'head.ry': 0, 'upper.ry': 0, 'rider.crouch': 0, 'armL.rz': 0, 'armR.rz': 0 }, READ()), 's'], [1, {}, 's']]),
      note: 'He leafs through on the half beats and stops dead at the torn stub where one page of the first rules should be. A finger down the tear, a long look east down the road toward the one who has it, a sigh that drops his shoulders, a small shake of the head. Not yet. Back to reading.' },
    taunt: { name: 'Raps for silence', len: 2, q: 'beat',
      tr: seq([[0, {}],
        [.15, { 'armR.py': 2.5, 'head.rx': -.15, 'head.ry': .2, 'armL.rx': -.9, 'upper.rx': .02 }, 'o'],
        [.25, { 'armR.py': -1.5, 'fx.glow': 1 }, 'i'], [.4, { 'armR.py': 2, 'fx.glow': .4 }, 'o'], [.5, { 'armR.py': -1.5, 'fx.glow': 1.2 }, 'i'],
        [.75, { 'armR.py': 0, 'armL.rx': -1.6, 'armL.rz': .2, 'head.rx': .08, 'head.ry': .3, 'fx.glow': .5 }, 'o'], [1, {}, 's']]),
      ev: [[.25, 'taunt'], [.5, 'land', 'tap']], note: 'He peers up over the book, raps the staff on the card twice on the beat, and lifts one finger: hush, he is reading.' },
    signature: { name: 'Rebinding (signature: a tre flip under a floating 360)', len: 3, unit: 'sim', q: 'now', grp: 'Specials',
      tr: merge(seq([[0, { 'rider.crouch': .6, 'upper.rx': .15, 'armR.py': -1 }],
        [.08, { 'rider.py': 3, 'rider.crouch': -.2, 'upper.rx': -.05, 'armR.py': -2.5, 'armL.rz': .8, 'demo.py': 8 }, 'o'],
        [.3, { 'rider.py': 4, 'board.py': 2, 'rider.crouch': .3, 'armR.py': 5, 'armR.rz': -.3, 'armL.rz': 1.6, 'armL.rx': -.6, 'head.rx': -.25, 'demo.py': 14, 'fx.glow': 1.4, 'fx.trail': 2 }, 'o'],
        [.5, { 'rider.py': 4.5, 'board.py': 2.2, 'armR.py': 6, 'armR.rz': -.35, 'armL.rz': 2.2, 'head.rx': -.3, 'demo.py': 16, 'fx.glow': 2 }, 's'],
        [.68, { 'rider.py': 4, 'board.py': 1.6, 'armR.py': 3, 'armR.rz': -.1, 'armL.rz': 1, 'armL.rx': -.8, 'head.rx': .2, 'demo.py': 11, 'fx.glow': 1.5 }, 's'],
        [.86, { 'rider.py': 0, 'board.py': 0, 'rider.crouch': .8, 'upper.rx': .22, 'armR.py': -2, 'armR.rz': 0, 'armL.rz': .2, 'armL.rx': -.3, 'head.rx': .25, 'lift.py': -1.5, 'demo.py': 0, 'fx.glow': 2, 'fx.trail': 1 }, 'i'],
        [.93, { 'rider.crouch': .4, 'armR.py': .3, 'lift.py': -.4, 'fx.glow': .8 }, 'o'], [1, {}, 'e']]),
        { 'board.rx': [[0, 0], [.12, 0], [.8, -TAU, 's'], [1, -TAU]], 'board.ry': [[0, 0], [.12, 0], [.8, -TAU, 's'], [1, -TAU]],
          'demo.ry': [[0, 0], [.15, 0], [.85, -TAU, 'x'], [1, -TAU]] }),
      ev: [[.08, 'pop'], [.1, 'trick', 'Rebinding'], [.5, 'glyph'], [.86, 'land', 'special'], [.86, 'element']],
      note: 'He vaults off the staff, floats up turning a slow 360 with the caged sun held high and his pages spiralling round him, while the folio under him does a tre flip like a page turning; he brings the staff down on the landing and the book is bound.' },
    story_entrance: { name: 'Out of the Star Hat, still reading', len: L20, q: 'bar', mouthOpen: 4,
      tr: merge(seq([[0, { 'rider.crouch': .8, 'upper.rx': .25, 'head.rx': .35, 'armL.rx': -.5, 'armR.py': -1, 'fx.dim': .4, 'fx.glow': .3 }],
        [B(4, L20), { 'fx.dim': .2 }, 's'],
        [B(5, L20), { 'rider.crouch': .55, 'upper.rx': .2, 'armL.ry': .3, 'fx.dim': 0 }, 's'], [B(5.5, L20), { 'armL.ry': -.1 }, 'o'],
        [B(6, L20), { 'rider.crouch': .4, 'armL.ry': .3 }, 'o'], [B(6.5, L20), { 'armL.ry': -.1 }, 'o'],
        [B(7, L20), { 'rider.crouch': .3, 'upper.rx': .12, 'armL.ry': .3, 'head.rx': .3 }, 'o'],
        [B(8, L20), { 'head.rx': -.2, 'head.ry': .4, 'upper.rx': -.05, 'armL.ry': 0, 'armL.rx': -.4, 'armL.rz': .35, 'rider.crouch': .1, 'armR.py': 0, 'fx.glow': .8 }, 'b'],
        [B(9, L20), { 'head.rx': 0, 'head.ry': .5, 'armR.rz': .25, 'armL.rz': .2, 'armL.rx': -.3, 'upper.rx': 0, 'fx.trail': 1.5 }, 's'],
        [B(11, L20), { 'armR.rz': .3, 'head.ry': .45, 'fx.trail': 1.8, 'fx.glow': .5 }, 's'],
        [B(12, L20), { 'armR.rz': 0, 'armR.py': -1.5, 'rider.crouch': .3, 'head.ry': 0, 'head.rx': .1, 'fx.trail': 0 }, 'i'],
        [B(13, L20), { 'armR.py': 0, 'armL.rz': -.3, 'armL.rx': .15, 'armL.ry': .3, 'head.rx': .3, 'head.ry': .25, 'upper.rx': .14, 'rider.crouch': .2 }, 's'],
        [B(14, L20), { 'armL.rx': .25, 'armL.ry': .1, 'head.rz': .1 }, 's'],
        [B(15, L20), { 'armL.rx': -1.3, 'armL.rz': .35, 'armL.ry': -.4, 'head.rx': .1, 'head.ry': .15, 'head.rz': 0, 'upper.rx': .05 }, 's'],
        [B(16, L20), { 'head.ry': .85, 'head.rx': -.05, 'upper.ry': .2, 'armL.rx': -.7, 'armL.rz': .1, 'armL.ry': 0, 'upper.rx': .12, 'rider.crouch': .35 }, 's'],
        [B(17, L20), { 'head.ry': 0, 'head.rx': -.25, 'upper.ry': 0, 'upper.rx': -.04, 'armR.py': 4, 'armR.rz': -.25, 'armL.rx': -.4, 'armL.rz': .4, 'rider.crouch': .1, 'fx.glow': 1.2 }, 's'],
        [B(18, L20), { 'armR.py': -2, 'armR.rz': 0, 'rider.crouch': .5, 'upper.rx': .18, 'head.rx': .15, 'fx.glow': 2 }, 'i'],
        [B(19, L20), { 'armR.py': .3, 'rider.crouch': .2, 'upper.rx': .08, 'head.rx': .05, 'armL.rz': .15, 'fx.glow': 1 }, 'o'], [1, {}, 's']]),
        circle(8.5, 12, L20, 14, 1)),
      ev: [[0, 'mouth_rise'], [B(4, L20), 'mouth_open'], [B(7, L20), 'mouth_out'], [B(8, L20), 'trick', 'looks up'], [B(12, L20), 'land', 'start'], [B(13, L20), 'glyph'], [B(18, L20), 'summon', 'Lucky Kit'], [B(18, L20), 'glyph']],
      line: "One page of the rules is missing. I know who has it. I'm not ready to ask.",
      note: 'The Star Hat opens and he comes out of it still reading, turning pages on the beat, and only looks up a bar later, startled to be anywhere. He rides one slow circle with his pages streaming, plants the staff facing you, opens the grimoire at the torn stub, shows you his empty hand, and looks away east: not ready to ask. Then he lifts the caged sun and raps it down, and Lucky Kit tumbles out of the light.' },
    select_pose: { name: 'Picked: the page held up', len: 8, loop: true, q: 'bar',
      tr: { 'lift.py': osc(.9, 2, 0), 'rider.crouch': { k: [[0, .15]], o: [[-.06, 8, 0, 2]] }, 'upper.ry': { k: [[0, .35]], o: [[.05, 1, 0]] }, 'upper.rx': .04,
        'head.ry': { k: [[0, .3]], o: [[.1, 1, .2]] }, 'head.rx': { k: [[0, -.02]], o: [[.04, 2, .3]] },
        'armR.rz': .22, 'armR.rx': { k: [[0, .15]], o: [[.05, 1, .5]] }, 'armR.py': { k: [[0, 0]], o: [[.7, 2, 0, 2]] },
        'armL.rx': { k: [[0, -1.5]], o: [[.1, 2, 0]] }, 'armL.rz': .35, 'armL.ry': osc(.15, 1, .25), 'fx.glow': { k: [[0, .6]], o: [[.4, 2, 0]] } },
      note: 'Three-quarter to you, the staff planted out at an angle with the caged sun leaning your way, a page held up in the front hand to show you, eyebrows up over it. The staff taps twice a bar.' },
    summon_in: { name: 'Reads it off the page', len: 2, q: 'beat',
      tr: seq([[0, {}], [.2, { 'head.rx': .32, 'upper.rx': .15, 'armL.rx': -.6, 'armL.ry': .3 }, 's'],
        [.35, { 'head.ry': .15, 'armR.py': 2.5, 'armR.rx': -.2, 'fx.glow': .6 }, 's'],
        [.5, { 'armR.rx': .7, 'armR.py': 1, 'head.rx': -.1, 'head.ry': 0, 'upper.rx': -.05, 'armL.rz': .6, 'armL.rx': -.3, 'armL.ry': 0, 'fx.glow': 2 }, 'b'],
        [.7, { 'armR.rx': .4, 'armR.py': .3, 'armL.rz': .3, 'fx.glow': 1 }, 's'], [1, {}, 's']]),
      ev: [[.5, 'summon']], note: 'He reads the creature\'s name off the page with his nose in the book, then swings the caged sun forward on the beat and the summon spills out of its light.' },
    hit_heavy: { name: 'Hit, heavy (pages everywhere)', len: 1.5, q: 'now', add: true,
      tr: seq([[0, {}], [.1, { 'upper.rx': -.3, 'upper.ry': .25, 'head.rx': -.3, 'rider.crouch': .4, 'armR.rz': .6, 'armL.rz': -.2, 'armL.rx': .3, 'board.rx': .35, 'board.ry': .25, 'lift.px': -2.5, 'fx.dim': .45, 'fx.trail': 1 }, 'o'],
        [.35, { 'upper.rx': .15, 'upper.ry': 0, 'head.rx': .1, 'rider.crouch': .7, 'armR.rz': .1, 'armR.py': -2, 'board.rx': -.15, 'board.ry': -.08, 'lift.px': 0, 'fx.dim': .2, 'fx.trail': 0 }, 's'],
        [.65, { 'rider.crouch': .3, 'armR.py': -.5, 'board.rx': .05, 'board.ry': 0, 'head.ry': -.25, 'fx.dim': 0 }, 's'], [1, {}, 'e']]),
      ev: [[.05, 'hit', 'heavy']], note: 'The blow knocks the pages out of the book in a burst; he clutches the grimoire to his hip, flings the staff wide for balance, catches his weight on it, and looks round for the pages he lost.' },
    defeat: { name: 'Defeat: the book falls open', len: 8, q: 'bar',
      tr: seq([[0, {}], [B(.8, 8), { 'upper.rx': -.25, 'head.rx': -.35, 'board.rx': .25, 'lift.px': -2, 'armR.rz': .5, 'armL.rz': .8, 'fx.dim': .3 }, 'o'],
        [B(2.4, 8), { 'rider.crouch': 1.1, 'upper.rx': .2, 'head.rx': .4, 'armL.rz': -.3, 'armL.rx': .2, 'armR.rz': .2, 'armR.py': -2, 'board.rx': -.08, 'lift.px': 0, 'lift.py': -4, 'fx.dim': .55, 'fx.trail': -1 }, 's'],
        [B(4.4, 8), { 'armR.rz': -.12, 'head.rx': .45, 'upper.rx': .22, 'lift.py': -6, 'fx.dim': .7 }, 's'],
        [B(6.4, 8), { 'armL.rx': .25, 'head.ry': .15, 'lift.py': -7, 'fx.dim': .78 }, 's'],
        [1, { 'lift.py': -7.5, 'fx.dim': .8 }, 's']], false),
      ev: [[B(.5, 8), 'ko'], [B(.8, 8), 'defeat']], note: 'The blow throws his arms wide; he sinks to his knees on the dimming card, one hand on the grimoire at his hip, leaning his weight on the staff as it tilts in toward him. The pages stop circling. He stays on the card.' },
    victory: { name: 'Victory: the page is bound', len: 8, q: 'bar',
      tr: merge(seq([[0, {}], [B(1, 8), { 'rider.crouch': .5, 'upper.rx': .18, 'armR.py': -1, 'head.rx': .3 }, 'i'],
        [B(2, 8), { 'rider.crouch': -.1, 'upper.rx': -.06, 'armR.py': 5, 'armR.rz': -.3, 'armL.rz': 1.6, 'armL.rx': -.4, 'head.rx': -.25, 'lift.py': 3, 'fx.glow': 2, 'fx.trail': 1.5 }, 'o'],
        [B(4, 8), { 'armL.rz': 1.9, 'armR.py': 5.5, 'lift.py': 3.5, 'fx.glow': 1.6 }, 's'],
        [B(5, 8), { 'armL.rz': .1, 'armL.rx': -.6, 'armR.py': 2, 'armR.rz': -.1, 'head.rx': .2, 'upper.rx': .05, 'lift.py': 2, 'fx.trail': .5 }, 's'],
        [B(6, 8), { 'armL.rz': -.3, 'armL.rx': .2, 'armR.py': -1.5, 'armR.rz': 0, 'upper.rx': .12, 'fx.glow': 1.6, 'fx.trail': 0 }, 'o'],
        [B(7, 8), { 'head.rx': .3, 'armR.py': 0, 'lift.py': .5, 'fx.glow': .4, 'armL.rz': 0, 'armL.rx': -.25, 'upper.rx': .1, 'rider.crouch': .1 }, 's'], [1, {}, 's']]),
        { 'demo.ry': [[0, 0], [B(2, 8), 0], [B(5, 8), -TAU, 'x'], [1, -TAU]] }),
      ev: [[B(2, 8), 'victory'], [B(6, 8), 'glyph']], note: 'He throws the caged sun high and turns once on the beat with every page he ever lost spiralling round him, then claps the grimoire shut at his hip with a rap of the staff, nods once, and goes back to reading.' },
    meet_talk: { name: 'Lecturing at the ring', len: 4, loop: true, q: 'bar',
      tr: { 'lift.py': osc(.5, 1, 0), 'rider.crouch': { k: [[0, .15]], o: [[-.05, 4, 0, 2]] }, 'upper.rx': .06, 'upper.ry': { k: [[0, .12]], o: [[.04, 1, .2]] },
        'armL.rx': { k: [[0, -1.5]], o: [[.12, 4, 0, 2]] }, 'armL.rz': { k: [[0, .2]], o: [[.05, 2, .25]] }, 'armL.ry': osc(.15, 2, 0),
        'head.rx': { k: [[0, .05]], o: [[.06, 4, .1, 2]] }, 'head.ry': { k: [[0, .2]], o: [[.12, 1, 0]] },
        'armR.py': { k: [[0, 0]], o: [[.7, 2, 0, 2]] }, 'fx.glow': osc(.2, 2, 0) },
      note: 'Lectures: one finger up and wagging on every beat, the head nodding along with his own point, the staff tapping on one and three.' },
    // ---- shared moves he does his own way
    ollie: { name: 'Ollie (vaults off the staff)', len: 1.5, unit: 'sim', q: 'now',
      tr: seq([[0, { 'rider.crouch': .5, 'upper.rx': .15, 'armR.py': -.5 }],
        [.12, { 'rider.crouch': -.2, 'rider.py': 2, 'board.rz': .5, 'armR.py': -3, 'armR.rz': -.1, 'armL.rz': .7, 'upper.rx': 0, 'demo.py': 5 }, 'q'],
        [.32, { 'rider.py': 4.5, 'rider.crouch': .3, 'board.py': 2.2, 'board.rz': -.05, 'armR.py': 3, 'armL.rz': .9, 'head.rx': .2, 'demo.py': 17 }, 'o'],
        [.6, { 'rider.py': 3.3, 'board.py': 1.6, 'armR.py': 2.5, 'armL.rz': .7, 'demo.py': 19 }, 's'],
        [.88, { 'rider.py': 0, 'board.py': 0, 'board.rz': 0, 'rider.crouch': .55, 'upper.rx': .18, 'armR.py': -1.5, 'armR.rz': 0, 'armL.rz': .3, 'head.rx': .1, 'demo.py': 2 }, 'i'], [1, {}, 's']]),
      ev: [[.12, 'pop'], [.88, 'land']], note: 'He plants the staff and vaults on it as the tail snaps, pulls the staff up with him, and taps it down again as the card comes back under his feet.' },
    air: { name: 'In the air, still reading', len: 2, loop: true, q: 'now',
      tr: { 'rider.crouch': { k: [[0, .25]], o: [[.05, 1, 0]] }, 'rider.py': { k: [[0, 1.5]], o: [[.5, 1, .25]] }, 'board.py': .8, 'upper.rx': .1,
        'head.rx': { k: [[0, .28]], o: [[.04, 2, 0]] }, 'head.ry': osc(.1, 2, 0, 3), 'armL.rx': -.35, 'armL.ry': osc(.2, 1, 0),
        'armR.py': { k: [[0, 2.5]], o: [[.5, 1, .25]] }, 'armR.rz': { k: [[0, .15]], o: [[.05, 1, 0]] }, 'board.rz': osc(.05, 1, .1),
        'lift.py': osc(.4, 1, 0), 'demo.py': { k: [[0, 18]], o: [[2, 1, 0]] }, 'fx.glow': { k: [[0, .5]], o: [[.2, 1, 0]] } },
      note: 'Hanging in the air as if it were his reading chair: nose in the book, a page turning, the staff held up like a lamp.' },
    land_heavy: { name: 'Land, heavy (old knees)', len: 1.5, unit: 'beat', q: 'now',
      tr: seq([[0, { 'demo.py': 8 }],
        [.12, { 'demo.py': 0, 'rider.crouch': .9, 'upper.rx': .25, 'head.rx': .25, 'armR.py': -2.5, 'armR.rz': -.1, 'armL.rz': .5, 'board.rz': -.08, 'lift.py': -1.8, 'fx.glow': 1 }, 'i'],
        [.3, { 'rider.crouch': .6, 'upper.rx': .22, 'armR.py': -1.5, 'board.rz': 0, 'lift.py': -.5, 'fx.glow': .4 }, 'o'],
        [.55, { 'rider.crouch': .2, 'upper.rx': -.1, 'armL.rx': .9, 'armL.rz': -.2, 'head.rx': -.15, 'armR.py': -.5, 'armR.rz': 0, 'lift.py': .3, 'fx.glow': 0 }, 's'],
        [.8, { 'upper.rx': .05, 'armL.rx': .3, 'head.rx': .15, 'lift.py': 0 }, 's'], [1, {}, 'e']]),
      ev: [[.12, 'land', 'heavy']], note: 'The staff hits the card first and takes the weight; he folds over it, then straightens with a hand to the small of his back.' },
    stun: { name: 'Stunned (props himself on the staff)', len: 4, loop: true, q: 'now',
      tr: { 'board.rx': osc(.3, 4, 0), 'board.rz': osc(.15, 3, .2), 'board.ry': osc(.12, 2, .5), 'lift.py': { k: [[0, -1.2]], o: [[.8, 4, 0, 1]] },
        'rider.crouch': { k: [[0, .5]], o: [[.08, 4, 0]] }, 'upper.rx': { k: [[0, .2]], o: [[.06, 4, .1]] }, 'upper.rz': osc(.08, 2, .3),
        'armR.py': { k: [[0, -1.5]], o: [[.6, 4, 0, 2]] }, 'armR.rz': osc(.15, 2, 0), 'armL.rz': { k: [[0, .9]], o: [[.4, 4, 0]] }, 'armL.rx': osc(-.3, 4, .2),
        'head.ry': osc(.35, 2, 0), 'head.rz': osc(.1, 2, .25), 'fx.dim': .3, 'fx.trail': -.4 },
      note: 'The card wobbles under him and he leans his whole weight on the staff, the front hand batting at the pages swirling past his hat.' }
  }
});
})(typeof window !== 'undefined' ? window : globalThis);
// ---------- Motion cast: Saba, Sunwarden (Dawn Causeway, Light). DESIGN ONLY. Parts: card trail legs torso armL armR head halo.
// How she moves: blindfolded and statue-still. She does not look, she listens: the head tilts toward sounds, never turns to see. Her body
// makes small exact moves that land on the beat and nothing else; the dawn bell on its pole does the dancing for her, swinging behind
// her shoulder like a pendulum that keeps the Causeway's time. When she rings it, the body stays still and the bell goes the whole arc.
// Rig notes (seen on the sheets): the pole and bell are part of armR, the bell hanging behind her back shoulder. armR.rx > 0 swings the bell
// back and up (the wind-up), armR.rx < 0 swings it forward (-1.4 out in front at chest height, -2.2 high in front: the toll at you),
// armR.rz < 0 flings it out sideways. The broken sun (halo) spins slowly on its own; halo.s swells it. Her robe reaches the card, so
// her knees barely read: weight shows in lift and upper instead. Tempo 92/100/80: ceremonial.
(function (G) {
'use strict';
const M = G.DSMotion, { poses, merge, osc, TAU, PI } = M;
const B = (b, L) => b / L;
const seq = (list, end) => { const ch = new Set(); for (const p of list) for (const c in p[1]) ch.add(c);
  const last = list[list.length - 1][1]; if (end !== false) for (const c of ch) if (!(c in last)) last[c] = 0; return poses(list, { keep: true }); };
const circle = (b0, b1, L, R, dir) => { const px = [[0, 0], [b0 / L, 0]], pz = [[0, 0], [b0 / L, 0]], ry = [[0, 0], [b0 / L, 0]], N = 12;
  for (let i = 1; i <= N; i++) { const u = i / N, s = u * u * (3 - 2 * u), th = TAU * s, t = (b0 + (b1 - b0) * u) / L;
    px.push([t, R * Math.sin(th), 'l']); pz.push([t, dir * R * (1 - Math.cos(th)), 'l']); ry.push([t, -dir * th, 'l']); }
  px.push([1, 0]); pz.push([1, 0]); ry.push([1, -dir * TAU]); return { 'demo.px': px, 'demo.pz': pz, 'demo.ry': ry }; };
const L8 = 8, L20 = 20;
M.cast('saba', {
  name: 'Saba', about: 'Blindfolded and statue-still: she listens instead of looking. Small exact moves on the beat; the dawn bell on its pole does the dancing.',
  style: { w: .4, snap: .55, float: .55, flair: .4, bounce: .15, lean: .35, tuck: .45, arms: 'prop', spin: 1, el: 'Light', glow: 0xffe6a0, accent: 0xeee6d6 },
  clips: {
    idle: S => ({ len: 4, loop: true, q: 'bar', mood: true, name: 'Still, listening',
      tr: { 'lift.py': osc(.35, 1, 0), 'rider.crouch': { k: [[0, .08]], o: [[-.03, 4, 0, 2]] }, 'upper.rx': -.03,
        'torso.sx': osc(.02, 1, 0), 'torso.sz': osc(.02, 1, 0), 'head.rx': -.08, 'head.rz': osc(.08, 1, .6), 'head.ry': osc(.06, 1, .1),
        'armR.rx': { k: [[0, .08]], o: [[.2, 1, 0]] }, 'armR.rz': osc(.07, 1, .25), 'armL.rx': -.3, 'armL.rz': -.12,
        'halo.s': osc(.06, 1, .1), 'fx.glow': { k: [[0, .2]], o: [[.2, 1, 0]] } },
      note: 'Blindfolded and perfectly still, a hand resting at her heart. Only the bell moves, a slow pendulum behind her shoulder once a bar, and her head tilts a little toward some sound you cannot hear.' }),
    fidget_a: { name: 'The silent swing', len: L8, q: 'bar',
      tr: seq([[0, {}],
        [B(1.5, L8), { 'armR.rx': .55, 'armR.rz': -.15, 'upper.ry': -.08, 'head.rz': .06 }, 's'],
        [B(3, L8), { 'armR.rx': -1.35, 'armR.rz': -.3, 'upper.ry': .1, 'upper.rx': .03, 'head.rz': -.05 }, 'x'],
        [B(3.6, L8), { 'armR.rx': -1.45, 'armR.rz': -.32, 'head.rz': -.07 }, 's'],
        [B(5, L8), { 'armR.rx': .45, 'armR.rz': -.1, 'upper.ry': -.05, 'upper.rx': 0, 'head.rz': .04 }, 's'],
        [B(6.3, L8), { 'armR.rx': -.35, 'upper.ry': .03, 'head.rz': -.02 }, 's'],
        [B(7.3, L8), { 'armR.rx': .1, 'armR.rz': -.03, 'upper.ry': 0, 'head.rz': 0 }, 's'], [1, {}, 's']]),
      note: 'She swings the dawn bell once, slow and full: back over two beats, through and high in front, back again, dying away. Her head tilts to follow a sound that never comes. The bell is silent: it only rings on the fourth bar.' },
    fidget_b: { name: 'Waits for the dawn', len: L8, q: 'bar',
      tr: seq([[0, {}],
        [B(1, L8), { 'head.ry': .75, 'head.rx': -.2, 'upper.ry': .2 }, 's'],
        [B(2.5, L8), { 'armL.rx': -1.5, 'armL.rz': .45, 'armL.ry': -.3, 'head.rx': -.3, 'upper.rx': -.06, 'fx.glow': .8 }, 's'],
        [B(4, L8), { 'armL.rx': -1.6, 'armL.ry': -.1, 'halo.s': .12, 'fx.glow': 1.4 }, 's'],
        [B(5, L8), { 'armL.rx': -.8, 'armL.rz': .2, 'head.rx': .1, 'halo.s': 0, 'fx.glow': .3 }, 's'],
        [B(6, L8), { 'armL.rz': 2.3, 'armL.rx': -.6, 'armL.ry': 0, 'head.ry': .15, 'head.rx': .12, 'upper.ry': 0, 'upper.rx': 0 }, 's'],
        [B(7, L8), { 'armL.rz': -.1, 'armL.rx': -.35, 'head.ry': 0, 'head.rx': -.05, 'fx.glow': .1 }, 's'], [1, {}, 's']]),
      ev: [[B(4, L8), 'glyph']],
      note: 'She turns her blindfolded face east and lifts an open palm to feel for the light. The broken sun behind her swells, as if, and then it does not come. She touches the painted eye on her blindfold, lowers the hand to her heart, and is still again.' },
    taunt: { name: 'Rings it anyway', len: 2, q: 'beat',
      tr: seq([[0, {}], [.25, { 'armR.rx': .6, 'armR.rz': -.2, 'upper.ry': -.12 }, 'i'],
        [.5, { 'armR.rx': -1.3, 'armR.rz': -.35, 'upper.ry': .1, 'halo.s': .1, 'fx.glow': 1.4 }, 'o'],
        [.75, { 'armR.rx': -.5, 'armR.rz': -.1, 'upper.ry': .02, 'halo.s': 0, 'fx.glow': .5 }, 's'], [1, {}, 's']]),
      ev: [[.5, 'taunt'], [.5, 'element']], note: 'One toll, on the beat: the bell goes back and swings through in front of her while her head does not move at all.' },
    signature: { name: 'Sunwheel (signature: a 540 bigspin, the bell flung out like a hammer)', len: 3, unit: 'sim', q: 'now', grp: 'Specials',
      tr: merge(seq([[0, { 'rider.crouch': .5, 'armR.rx': .4 }],
        [.08, { 'rider.py': 3, 'rider.crouch': -.15, 'armR.rx': -.2, 'armR.rz': -.6, 'demo.py': 8, 'fx.glow': .8 }, 'o'],
        [.3, { 'rider.py': 4.5, 'board.py': 1.8, 'armR.rz': -1.5, 'armR.rx': -.3, 'armL.rz': 1.4, 'head.rx': -.3, 'upper.rx': -.08, 'halo.s': .2, 'demo.py': 13, 'fx.glow': 1.6, 'fx.trail': 2 }, 'o'],
        [.55, { 'rider.py': 4, 'board.py': 2, 'armR.rz': -1.6, 'armL.rz': 1.6, 'halo.s': .3, 'demo.py': 15, 'fx.glow': 2 }, 's'],
        [.75, { 'rider.py': 3.5, 'board.py': 1.2, 'armR.rz': -.9, 'armR.rx': -.6, 'armL.rz': .8, 'head.rx': -.1, 'halo.s': .15, 'demo.py': 10, 'fx.glow': 1.5 }, 's'],
        [.88, { 'rider.py': 0, 'board.py': 0, 'rider.crouch': .55, 'upper.rx': .05, 'armR.rz': -.2, 'armR.rx': -1.1, 'armL.rz': .3, 'head.rx': 0, 'lift.py': -1.2, 'halo.s': .1, 'demo.py': 0, 'fx.glow': 2, 'fx.trail': .5 }, 'i'],
        [.94, { 'armR.rx': -.4, 'rider.crouch': .3, 'lift.py': -.3, 'fx.glow': .8 }, 'o'], [1, {}, 'e']]),
        { 'demo.ry': [[0, 0], [.1, 0], [.86, PI * 3, 'x'], [1, PI * 3]], 'board.ry': [[0, 0], [.12, 0], [.8, TAU, 's'], [1, TAU]] }),
      ev: [[.08, 'pop'], [.1, 'trick', 'Sunwheel'], [.55, 'glyph'], [.88, 'land', 'special'], [.88, 'element']],
      note: 'She pops and whirls a slow 540 with the dawn bell flung out at arm\'s length on its pole like a hammer thrower\'s weight, the card spinning a full shove-it under her and the broken sun swelling at the top; on the landing the bell swings through and tolls.' },
    story_entrance: { name: 'Out of the Painted Blindfold, ringing anyway', len: L20, q: 'bar', mouthOpen: 4,
      tr: merge(seq([[0, { 'head.rx': .3, 'upper.rx': .08, 'armR.rx': .1, 'fx.dim': .4 }],
        [B(4, L20), { 'fx.dim': .2 }, 's'],
        [B(7, L20), { 'head.rx': -.05, 'upper.rx': 0, 'fx.dim': 0 }, 's'],
        [B(8, L20), { 'armR.rx': .5, 'armR.rz': -.12 }, 's'],
        [B(9, L20), { 'armR.rx': -1.1, 'armR.rz': -.3, 'fx.glow': 1 }, 'o'],
        [B(10, L20), { 'armR.rx': .3, 'armR.rz': -.1, 'fx.glow': .3, 'fx.trail': 1 }, 's'], [B(11, L20), { 'armR.rx': -.5 }, 's'],
        [B(12, L20), { 'armR.rx': .3 }, 's'],
        [B(13, L20), { 'armR.rx': 0, 'armR.rz': 0, 'fx.trail': 0 }, 's'],
        [B(14, L20), { 'head.ry': .7, 'head.rx': -.25, 'upper.ry': .15, 'armL.rx': -1.3, 'armL.rz': .4, 'halo.s': .12, 'fx.glow': 1 }, 's'],
        [B(15.5, L20), { 'head.rx': .05, 'armL.rx': -.5, 'armL.rz': .1, 'halo.s': 0, 'fx.glow': .2 }, 's'],
        [B(16, L20), { 'head.ry': 0, 'upper.ry': 0, 'head.rx': -.05, 'armL.rx': -.3, 'armL.rz': -.12 }, 's'],
        [B(17, L20), { 'armR.rx': .65, 'armR.rz': -.2, 'upper.ry': -.12 }, 's'],
        [B(18, L20), { 'armR.rx': -1.4, 'armR.rz': -.35, 'upper.ry': .12, 'halo.s': .15, 'fx.glow': 2 }, 'o'],
        [B(19, L20), { 'armR.rx': -.3, 'armR.rz': -.05, 'upper.ry': 0, 'halo.s': 0, 'fx.glow': .6 }, 's'], [1, {}, 's']]),
        circle(9, 13, L20, 15, 1)),
      ev: [[0, 'mouth_rise'], [B(4, L20), 'mouth_open'], [B(7, L20), 'mouth_out'], [B(9, L20), 'element'], [B(14, L20), 'glyph'], [B(18, L20), 'element'], [B(18, L20), 'summon', 'Lantern Firefly']],
      line: "Dawn doesn't come. I ring it anyway. Somebody has to.",
      note: 'The Painted Blindfold opens and she is simply standing in it, perfectly still, and rides out without moving a muscle. One toll starts a slow procession round you, the bell swinging on the beat. She stops, turns her blind face east and lifts a palm to the light that does not come; then turns back, swings the bell through, and the toll calls a Lantern Firefly out of its mouth.' },
    select_pose: { name: 'Picked: the bell at her shoulder', len: 8, loop: true, q: 'bar',
      tr: { 'lift.py': osc(.6, 2, 0), 'rider.crouch': .08, 'upper.ry': { k: [[0, .3]], o: [[.03, 1, 0]] }, 'upper.rx': -.04,
        'head.ry': .35, 'head.rx': { k: [[0, -.15]], o: [[.03, 2, 0]] }, 'armR.rx': { k: [[0, -.2]], o: [[.25, 1, 0]] }, 'armR.rz': { k: [[0, -.15]], o: [[.06, 1, .25]] },
        'armL.rx': -.5, 'armL.rz': -.15, 'halo.s': osc(.05, 2, .1), 'fx.glow': { k: [[0, .7]], o: [[.4, 2, 0]] } },
      note: 'Three-quarter to you, chin raised, the painted eye on her blindfold looking straight at you, a hand at her heart, the bell swinging once through the bar behind her shoulder and the broken sun breathing.' },
    summon_in: { name: 'Tolls it in', len: 2, q: 'beat',
      tr: seq([[0, {}], [.25, { 'armR.rx': .65, 'armR.rz': -.25, 'upper.ry': -.15, 'head.rz': .05 }, 'i'],
        [.5, { 'armR.rx': -1.5, 'armR.rz': -.4, 'upper.ry': .15, 'armL.rz': .5, 'armL.rx': -.6, 'head.rz': 0, 'halo.s': .15, 'fx.glow': 2 }, 'o'],
        [.72, { 'armR.rx': -.6, 'armL.rz': .3, 'head.rz': -.06, 'halo.s': 0, 'fx.glow': .8 }, 's'], [1, {}, 's']]),
      ev: [[.5, 'summon'], [.5, 'element']], note: 'She swings the bell back and through on the beat; the toll calls the summon out of the bell\'s mouth, and she tilts her head to hear it arrive.' },
    hit_heavy: { name: 'Hit, heavy (the bell takes it)', len: 1.5, q: 'now', add: true,
      tr: seq([[0, {}], [.1, { 'upper.rx': -.28, 'head.rx': -.22, 'armR.rx': -1.2, 'armR.rz': -.5, 'board.rx': .36, 'board.ry': .3, 'lift.px': -2.6, 'rider.crouch': .4, 'armL.rz': .7, 'fx.dim': .45 }, 'o'],
        [.3, { 'armR.rx': .7, 'armR.rz': -.1, 'upper.rx': .08, 'head.rx': 0, 'board.rx': -.12, 'board.ry': -.05, 'lift.px': 0, 'armL.rz': .2, 'fx.dim': .2 }, 's'],
        [.5, { 'armR.rx': -.5, 'board.rx': .05, 'board.ry': 0, 'rider.crouch': .1, 'upper.rx': 0, 'fx.dim': 0 }, 's'],
        [.7, { 'armR.rx': .25, 'armR.rz': 0 }, 's'], [.85, { 'armR.rx': -.08 }, 's'], [1, {}, 'e']]),
      ev: [[.05, 'hit', 'heavy'], [.1, 'element']], note: 'She barely gives; the bell does it for her, clanging out wide and swinging wild for a bar before it settles behind her again.' },
    defeat: { name: 'Defeat: the last toll is silent', len: 8, q: 'bar',
      tr: seq([[0, {}], [B(.8, 8), { 'upper.rx': -.2, 'head.rx': -.3, 'board.rx': .2, 'lift.px': -1.6, 'armR.rx': -.9, 'fx.dim': .3 }, 'o'],
        [B(2.4, 8), { 'rider.crouch': 1.1, 'upper.rx': .25, 'head.rx': .5, 'armR.rx': .5, 'armR.rz': .15, 'armL.rx': -.6, 'armL.rz': -.2, 'board.rx': -.06, 'lift.px': 0, 'lift.py': -4, 'fx.dim': .55, 'fx.trail': -1 }, 's'],
        [B(4.4, 8), { 'armR.rx': -.2, 'lift.py': -5.5, 'fx.dim': .65 }, 's'],
        [B(6, 8), { 'armR.rx': .35, 'head.rx': .55, 'upper.rx': .28, 'lift.py': -7, 'fx.dim': .75 }, 's'],
        [1, { 'armR.rx': .3, 'lift.py': -7.5, 'fx.dim': .8 }, 's']], false),
      ev: [[B(.5, 8), 'ko'], [B(.8, 8), 'defeat']], note: 'The bell lurches; she sinks to her knees on the dimming card, head bowed, the pole slipping so the bell hangs low behind her. It swings once more, silent. She stays on the card.' },
    victory: { name: 'Victory: the bell rings', len: 8, q: 'bar',
      tr: merge(seq([[0, {}], [B(1, 8), { 'armR.rx': .7, 'armR.rz': -.2, 'upper.ry': -.15, 'rider.crouch': .2 }, 'i'],
        [B(2, 8), { 'armR.rx': -1.5, 'armR.rz': -.4, 'upper.ry': .15, 'rider.crouch': 0, 'lift.py': 2, 'halo.s': .1, 'fx.glow': 1.6 }, 'o'],
        [B(3, 8), { 'armR.rx': .6, 'armR.rz': -.15, 'upper.ry': -.1, 'fx.glow': .8 }, 's'],
        [B(4, 8), { 'armR.rx': -2.2, 'armR.rz': .2, 'upper.ry': 0, 'head.rx': -.3, 'armL.rz': 1.2, 'armL.rx': -.3, 'lift.py': 3, 'halo.s': .2, 'fx.glow': 1.8 }, 'o'],
        [B(5, 8), { 'armR.rx': .4, 'armR.rz': -.1, 'armL.rz': .8, 'fx.glow': 1, 'halo.s': .1 }, 's'],
        [B(6, 8), { 'armR.rx': -1.6, 'armR.rz': -.3, 'armL.rz': 1.6, 'head.rx': -.4, 'halo.s': .3, 'fx.glow': 2 }, 'o'],
        [B(7, 8), { 'armR.rx': -.3, 'armR.rz': -.05, 'armL.rz': .2, 'armL.rx': -.35, 'head.rx': -.1, 'lift.py': 1, 'halo.s': .05, 'fx.glow': .8 }, 's'], [1, {}, 's']]),
        { 'demo.ry': [[0, 0], [B(2, 8), 0], [B(6, 8), TAU, 's'], [1, TAU]] }),
      ev: [[B(2, 8), 'victory'], [B(2, 8), 'element'], [B(4, 8), 'element'], [B(6, 8), 'element']],
      note: 'Three tolls on beats two, four and six while she turns once slowly: the second rung high in front of her face, the third with her free arm raised and her blind face lifted to a sky that, for a moment, almost brightens.' },
    meet_talk: { name: 'Speaking at the ring', len: 4, loop: true, q: 'bar',
      tr: { 'lift.py': osc(.35, 1, 0), 'rider.crouch': .08, 'head.rx': { k: [[0, -.06]], o: [[.04, 2, .1]] }, 'head.rz': osc(.04, 1, .3),
        'armL.rx': { k: [[0, -.8]], o: [[.15, 1, 0]] }, 'armL.rz': { k: [[0, .1]], o: [[.1, 1, .25]] }, 'armL.ry': osc(.12, 2, 0),
        'armR.rx': { k: [[0, .05]], o: [[.06, 1, .5]] }, 'fx.glow': osc(.15, 1, 0) },
      note: 'Still as ever: only the front hand moves, slow and exact as a rite, and the head gives a small nod on one and three.' },
    // ---- shared moves she does her own way
    land: { name: 'Land, without a sound', len: 1, unit: 'beat', q: 'now',
      tr: seq([[0, { 'demo.py': 3 }], [.12, { 'demo.py': 0, 'rider.crouch': .5, 'armR.rx': -.6, 'lift.py': -1, 'upper.rx': .08 }, 'i'],
        [.35, { 'armR.rx': .4, 'rider.crouch': .15, 'lift.py': .3, 'upper.rx': 0 }, 'o'], [.6, { 'armR.rx': -.2, 'lift.py': 0 }, 's'], [.85, { 'armR.rx': .06 }, 's'], [1, {}, 'e']]),
      ev: [[.12, 'land', 'light']], note: 'She comes down without a sound and without a wobble; only the bell swings on, forward and back, and settles.' },
    grind_5050: { name: '50-50, the bell for balance', len: 2, loop: true, q: 'now',
      tr: { 'rider.crouch': { k: [[0, .3]], o: [[-.04, 2, 0, 2]] }, 'armR.rz': { k: [[0, -.5]], o: [[.08, 2, 0]] }, 'armR.rx': { k: [[0, -.2]], o: [[.1, 1, 0]] },
        'armL.rz': { k: [[0, 1.2]], o: [[-.06, 2, 0]] }, 'head.rx': -.1, 'lift.rz': osc(.02, 4, 0), 'fx.trail': .4, 'fx.glow': { k: [[0, .3]], o: [[.3, 2, 0, 2]] } },
      bal: { 'upper.rx': .2, 'armR.rz': .5, 'armL.rz': .5, 'lift.rx': .1 }, note: 'Square on the rail and upright as a tightrope walker, the bell out on its pole as her balance weight and the free arm out the other way.' },
    manual: { name: 'Manual, on a held breath', len: 2, loop: true, q: 'now',
      tr: { 'board.rz': { k: [[0, .3]], o: [[.03, 2, 0]] }, 'upper.rz': { k: [[0, .18]] }, 'rider.crouch': .2, 'armR.rx': { k: [[0, -.8]], o: [[.12, 2, 0]] }, 'armR.rz': -.3,
        'armL.rz': { k: [[0, .9]], o: [[.08, 2, .5]] }, 'head.rx': -.08 },
      bal: { 'upper.rx': .25, 'board.rx': .1, 'armR.rx': .5, 'armL.rz': .5 }, note: 'Back on the tail, nose up, the bell swung out in front as a counterweight, the head perfectly level.' },
    stun: { name: 'Stunned (the bell keeps swinging)', len: 4, loop: true, q: 'now',
      tr: { 'board.rx': osc(.3, 4, 0), 'board.rz': osc(.16, 3, .2), 'board.ry': osc(.13, 2, .5), 'lift.py': { k: [[0, -1.2]], o: [[.8, 4, 0, 1]] },
        'rider.crouch': { k: [[0, .35]], o: [[.06, 4, 0]] }, 'upper.rx': osc(-.08, 4, .1), 'upper.rz': osc(.06, 3, .3),
        'armR.rx': { k: [[0, -.2]], o: [[.7, 4, 0]] }, 'armR.rz': osc(.3, 2, .2), 'armL.rz': { k: [[0, .8]], o: [[.3, 4, .3]] },
        'head.rz': osc(.1, 2, 0), 'fx.dim': .3, 'fx.trail': -.4 },
      note: 'The card wobbles under her; she keeps her body still and her head level, but the bell lurches wildly on its pole, swinging on every beat.' }
  }
});
})(typeof window !== 'undefined' ? window : globalThis);
// ---------- Motion cast: Matins, the Dawn That Kneels (Dawn Causeway secret duelist, Light). DESIGN ONLY.
// Parts: card trail legs torso armL armR head halo wingAL wingAR wingBL wingBR wingCL wingCR.
// How it moves: a seraph that has knelt on the Causeway for a thousand years, waiting for a morning that is always almost here. Everything
// it does is liturgy: slow, symmetrical, in order. Its six wings move like bells rung in a peal, top pair, middle pair, bottom pair, never all
// at once unless something great is happening. Its helm (a half-risen sun) lifts toward the east and the light swells, and then it does not
// rise, and the seraph kneels again. When it strikes it is sudden and total, like the sun finally breaking the horizon. Tempo 92/100/80.
// Rig notes (seen on the sheets): wings at rest are A raised over the head, B spread wide, C hanging low. For each pair, lift (L.rz +,
// R.rz -) raises the tips and fold (L.ry +, R.ry -) sweeps them back behind the body: fold 1.45 to 1.5 with a little negative lift reads as
// folded. The spear of light is in armL and runs through the hand below the shoulder: armL.rx > 0 levels the tip toward you, armL.py lifts
// it. The great bell hangs from armR: armR.rx < 0 rings it forward (-1.6 out in front), armR.rz < 0 holds it out to the side. Its robe
// reaches near the card and the torso pivots high, so rider.crouch above about .5 sinks the robe hem into the card: its kneel is crouch .45.
(function (G) {
'use strict';
const M = G.DSMotion, { poses, merge, osc, TAU, PI } = M;
const B = (b, L) => b / L;
const seq = (list, end) => { const ch = new Set(); for (const p of list) for (const c in p[1]) ch.add(c);
  const last = list[list.length - 1][1]; if (end !== false) for (const c of ch) if (!(c in last)) last[c] = 0; return poses(list, { keep: true }); };
const circle = (b0, b1, L, R, dir) => { const px = [[0, 0], [b0 / L, 0]], pz = [[0, 0], [b0 / L, 0]], ry = [[0, 0], [b0 / L, 0]], N = 12;
  for (let i = 1; i <= N; i++) { const u = i / N, s = u * u * (3 - 2 * u), th = TAU * s, t = (b0 + (b1 - b0) * u) / L;
    px.push([t, R * Math.sin(th), 'l']); pz.push([t, dir * R * (1 - Math.cos(th)), 'l']); ry.push([t, -dir * th, 'l']); }
  px.push([1, 0]); pz.push([1, 0]); ry.push([1, -dir * TAU]); return { 'demo.px': px, 'demo.pz': pz, 'demo.ry': ry }; };
// one pair of wings: lift (tips up +), fold (swept back behind the body +)
const Wp = (p, lift, fold) => ({ ['wing' + p + 'L.rz']: lift, ['wing' + p + 'R.rz']: -lift, ['wing' + p + 'L.ry']: fold, ['wing' + p + 'R.ry']: -fold });
const W6 = (a, b, c) => Object.assign({}, Wp('A', a[0], a[1]), Wp('B', b[0], b[1]), Wp('C', c[0], c[1]));
const FA = [-.25, 1.45], FB = [-.3, 1.5], FC = [-.15, 1.3], OP = [.35, -.2];             // folded pairs, and a pair thrown wide open
const FOLD = () => W6(FA, FB, FC), OPEN = () => W6(OP, OP, [.3, -.15]), ALL = (l, f) => W6([l, f], [l, f], [l, f]);
const KNEEL = () => Object.assign({ 'rider.crouch': .45, 'upper.rx': .15, 'head.rx': .35, 'armR.py': -2.5 }, FOLD());   // = the idle at its downbeat
const wing = (p, keysL, keysF) => { const o = {}; o['wing' + p + 'L.rz'] = keysL; o['wing' + p + 'R.rz'] = keysL.map(k => [k[0], -k[1], k[2]]);
  o['wing' + p + 'L.ry'] = keysF; o['wing' + p + 'R.ry'] = keysF.map(k => [k[0], -k[1], k[2]]); return o; };
const wingO = (p, lift, fold, amp, cyc, ph) => { const o = {}; o['wing' + p + 'L.rz'] = { k: [[0, lift]], o: [[amp, cyc, ph]] }; o['wing' + p + 'R.rz'] = { k: [[0, -lift]], o: [[-amp, cyc, ph]] };
  o['wing' + p + 'L.ry'] = fold; o['wing' + p + 'R.ry'] = -fold; return o; };
const L8 = 8, L24 = 24;
M.cast('matins', {
  name: 'Matins', about: 'A kneeling seraph waiting a thousand years for morning: slow, symmetrical liturgy, six wings rung in a peal, top to bottom. When it strikes, it is the sun breaking.',
  style: { w: .55, snap: .35, float: .85, flair: .5, bounce: .1, lean: .45, tuck: .2, arms: 'prop', spin: 1, el: 'Light', glow: 0xfff0b0, accent: 0xc8a040 },
  clips: {
    idle: S => ({ len: 4, loop: true, q: 'bar', mood: true, name: 'Kneeling, one pair opens',
      tr: Object.assign({ 'lift.py': osc(.5, 1, 0), 'lift.rx': osc(.012, 1, .25), 'rider.crouch': { k: [[0, .42]], o: [[-.03, 4, 0, 2]] },
        'upper.rx': { k: [[0, .15]], o: [[.02, 1, .5]] }, 'head.rx': { k: [[0, .35]], o: [[.03, 1, .5]] }, 'armR.py': -2.5, 'torso.sx': osc(.015, 1, 0), 'torso.sz': osc(.015, 1, 0),
        'armR.rx': osc(.05, 1, .5), 'armL.rz': osc(.015, 1, .25),
        'fx.glow': [[0, 0], [.25, 0], [.55, .9, 's'], [.9, 0, 's'], [1, 0]] },
        wingO('A', FA[0], FA[1], .03, 1, .5), wingO('C', FC[0], FC[1], .02, 1, .6),
        wing('B', [[0, FB[0]], [.25, FB[0]], [.5, .25, 's'], [.62, .22], [.9, FB[0], 's'], [1, FB[0]]], [[0, FB[1]], [.25, FB[1]], [.5, -.05, 's'], [.62, -.05], [.9, FB[1], 's'], [1, FB[1]]])),
      note: 'It kneels on its card with all six wings folded down its back, the sun-helm bowed. On every bar the great middle pair opens wide on beat two, holds, and folds again by beat four, and the bells on them catch the light. The great bell sways after.' }),
    fidget_a: { name: 'The peal', len: L8, q: 'bar', keepEnd: true,
      tr: seq([[0, KNEEL()],
        [B(1, L8), Object.assign({ 'head.rx': .2, 'fx.glow': .6 }, Wp('A', .3, -.1)), 's'],
        [B(2, L8), Object.assign({ 'head.rx': .15, 'fx.glow': .8 }, Wp('A', FA[0], FA[1]), Wp('B', .3, -.1)), 's'],
        [B(3, L8), Object.assign({ 'fx.glow': .6 }, Wp('B', FB[0], FB[1]), Wp('C', .25, -.1)), 's'],
        [B(4, L8), Object.assign({ 'head.rx': .3, 'fx.glow': .15 }, Wp('C', FC[0], FC[1])), 's'],
        [B(5.5, L8), { 'rider.crouch': .3, 'upper.rx': 0, 'head.rx': 0, 'fx.glow': .5 }, 's'],
        [B(6, L8), Object.assign({ 'rider.crouch': .2, 'upper.rx': -.08, 'head.rx': -.25, 'lift.py': 2, 'armR.rx': -.6, 'armL.py': 2, 'fx.glow': 1.6 }, OPEN()), 'o'],
        [B(6.75, L8), { 'lift.py': 2.3, 'fx.glow': 1.2 }, 's'],
        [1, KNEEL(), 's']]),
      ev: [[B(1, L8), 'element'], [B(2, L8), 'element'], [B(3, L8), 'element'], [B(6, L8), 'element'], [B(6, L8), 'glyph']],
      note: 'It rings its wings like a peal of bells: the top pair opens on one, the middle on two, the bottom on three, each folding as the next opens. Then it straightens and all six open at once on the sixth beat, lifting the card, before folding and kneeling again.' },
    fidget_b: { name: 'Almost morning', len: L8, q: 'bar', keepEnd: true,
      tr: seq([[0, KNEEL()],
        [B(1, L8), { 'head.ry': .55, 'head.rx': -.1, 'upper.ry': .12 }, 's'],
        [B(2, L8), Object.assign({ 'rider.crouch': .15, 'upper.rx': -.04, 'head.rx': -.25, 'lift.py': 1.5, 'fx.glow': .7 }, W6([.1, .6], [0, .8], [0, .7])), 's'],
        [B(3.5, L8), Object.assign({ 'rider.crouch': .05, 'head.rx': -.35, 'armL.py': 2, 'lift.py': 2.5, 'fx.glow': 1.6 }, W6([.3, -.05], [.25, -.05], [.2, 0])), 's'],
        [B(4.5, L8), { 'fx.glow': 1.7, 'lift.py': 2.6 }, 's'],
        [B(5.5, L8), Object.assign({ 'fx.glow': .4, 'head.rx': 0, 'rider.crouch': .3, 'lift.py': 1, 'armL.py': 0 }, W6([0, .8], [0, .9], [0, .8])), 's'],
        [B(6.5, L8), Object.assign({ 'head.rx': .45, 'upper.rx': .16, 'head.ry': .1, 'upper.ry': 0, 'rider.crouch': .45, 'lift.py': 0, 'fx.glow': .1 }, FOLD()), 's'],
        [1, KNEEL(), 's']]),
      ev: [[B(3.5, L8), 'glyph']],
      note: 'It lifts its sun-helm to the east and rises a little off its knees, the wings loosening, the half sun on its face swelling brighter over two beats as if this time it will clear the horizon. It does not. The light ebbs, and the seraph sinks back to its knees with its head bowed lower than before.' },
    taunt: { name: 'The spear levelled', len: 2, q: 'beat',
      tr: seq([[0, {}], [.25, Object.assign({ 'upper.rx': -.1, 'armL.py': 3, 'head.rx': -.15 }, Wp('B', .2, -.1)), 'i'],
        [.5, Object.assign({ 'armL.rx': 1.1, 'armL.rz': .35, 'armL.py': 0, 'upper.rx': .1, 'head.rx': .1, 'armR.rx': -.6, 'fx.glow': 1.5 }, Wp('A', .2, -.1), Wp('B', .35, -.2)), 'o'],
        [.8, { 'armL.rx': 1.05, 'fx.glow': .8 }, 's'], [1, {}, 's']]),
      ev: [[.5, 'taunt']], note: 'It draws itself up and lowers the spear of light at you on the beat, the bell raised in the other hand and the great wings mantling behind.' },
    signature: { name: 'Seraph Cross (signature: a cross air at full six-wing spread)', len: 3, unit: 'sim', q: 'now', grp: 'Specials',
      tr: merge(seq([[0, Object.assign({ 'rider.crouch': .35, 'upper.rx': .1 }, ALL(-.1, 1))],
        [B(.25, 3), Object.assign({ 'rider.crouch': .45, 'upper.rx': .15 }, ALL(.3, .2)), 'i'],
        [B(.4, 3), Object.assign({ 'rider.py': 3, 'rider.crouch': -.1, 'upper.rx': -.05, 'demo.py': 10, 'fx.glow': 1 }, ALL(-.5, 0)), 'o'],
        [B(.9, 3), Object.assign({ 'rider.py': 3.5, 'board.py': 1.8, 'armL.py': 3, 'armR.rz': -.8, 'demo.py': 11 }, ALL(.3, -.1)), 's'],
        [B(1.3, 3), Object.assign({ 'rider.py': 4, 'board.py': 2, 'armR.rz': -1.45, 'armR.rx': -.2, 'armL.py': 5, 'head.rx': -.35, 'upper.rx': -.08, 'demo.py': 15, 'fx.glow': 2, 'fx.trail': 2 }, OPEN()), 'o'],
        [B(1.9, 3), Object.assign({ 'rider.py': 3.8, 'demo.py': 16 }, ALL(.3, -.2)), 's'],
        [B(2.3, 3), Object.assign({ 'rider.py': 3, 'board.py': 1.2, 'armR.rz': -.4, 'armL.py': 1, 'head.rx': .2, 'upper.rx': .05, 'demo.py': 7, 'fx.glow': 1.4 }, ALL(-.1, 1.1)), 's'],
        [B(2.6, 3), Object.assign({ 'rider.py': 0, 'board.py': 0, 'rider.crouch': .5, 'upper.rx': .15, 'head.rx': .3, 'armL.py': -1.5, 'armR.rz': 0, 'armR.rx': 0, 'lift.py': -1.5, 'demo.py': 0, 'fx.glow': 2, 'fx.trail': .5 }, ALL(-.4, .2)), 'i'],
        [B(2.8, 3), Object.assign({ 'rider.crouch': .3, 'lift.py': -.4, 'armL.py': 0, 'fx.glow': .8 }, ALL(0, .3)), 'o'], [1, {}, 'e']]),
        { 'demo.ry': [[0, 0], [B(.4, 3), 0], [B(2.5, 3), TAU, 'x'], [1, TAU]] }),
      ev: [[B(.4, 3), 'pop'], [B(.45, 3), 'trick', 'Seraph Cross'], [B(1.3, 3), 'glyph'], [B(1.3, 3), 'element'], [B(2.6, 3), 'land', 'special'], [B(2.6, 3), 'element']],
      note: 'One downstroke of all six wings throws it up; at the top it hangs in a cross, the spear of light raised high, the great bell held out at arm\'s length and every wing thrown wide, the half sun blazing, turning one slow full circle; then it folds and drops and lands kneeling, the spear butt striking the card.' },
    story_entrance: { name: 'Out of the Dawn Face, almost morning', len: L24, q: 'bar', mouthOpen: 4,
      tr: merge(seq([[0, Object.assign(KNEEL(), { 'head.rx': .45, 'fx.dim': .5 })],
        [B(4, L24), { 'fx.dim': .35 }, 's'],
        [B(6, L24), { 'fx.dim': .1, 'head.rx': .35 }, 's'],
        [B(8, L24), Object.assign({ 'head.rx': .15, 'armR.py': 0, 'fx.glow': .6, 'fx.dim': 0 }, Wp('A', .3, -.1)), 'o'],
        [B(9, L24), Object.assign({ 'rider.crouch': .25, 'upper.rx': .02, 'fx.glow': 1 }, Wp('B', .3, -.1)), 'o'],
        [B(10, L24), Object.assign({ 'rider.crouch': .05, 'upper.rx': 0, 'head.rx': -.1, 'lift.py': 3, 'fx.glow': 1.4 }, Wp('C', .25, -.1)), 'o'],
        [B(11.5, L24), Object.assign({ 'lift.py': 4, 'head.ry': .3, 'head.rx': 0, 'fx.glow': .8, 'fx.trail': 1 }, W6([.15, 0], [.1, 0], [.1, 0])), 's'],
        [B(12.5, L24), Object.assign({ 'lift.py': 4.5 }, W6([.35, -.15], [.35, -.15], [.3, -.1])), 's'],
        [B(13.5, L24), Object.assign({ 'lift.py': 4 }, W6([.15, 0], [.1, 0], [.1, 0])), 's'],
        [B(14.5, L24), Object.assign({ 'lift.py': 3, 'head.ry': 0, 'fx.trail': 0 }, W6([.3, -.15], [.3, -.15], [.25, -.1])), 's'],
        [B(15.5, L24), { 'armR.rx': -1.5, 'head.ry': .5, 'head.rx': -.2, 'upper.ry': .12, 'fx.glow': 1.2 }, 's'],
        [B(16.5, L24), { 'armR.rx': -.7 }, 'o'], [B(17.5, L24), { 'armR.rx': -1.6, 'fx.glow': 1.5 }, 'o'],
        [B(18.5, L24), Object.assign({ 'rider.crouch': .45, 'upper.rx': .15, 'head.rx': .35, 'armR.py': -1.5, 'head.ry': 0, 'upper.ry': 0, 'armR.rx': 0, 'lift.py': 0, 'fx.glow': .3 }, FOLD()), 's'],
        [B(19, L24), Object.assign({ 'armR.rx': -1.3, 'armR.py': 0, 'head.rx': .2, 'fx.glow': 1.2 }, Wp('B', .25, 0)), 'o'],
        [B(20, L24), Object.assign({ 'armR.rx': -.2, 'armL.rx': .5, 'armL.rz': .2, 'fx.glow': 1.2 }, Wp('B', FB[0], FB[1])), 'o'],
        [B(21, L24), Object.assign({ 'armL.rx': 0, 'armL.rz': 0, 'rider.crouch': .3, 'head.rx': 0, 'fx.glow': 1.6 }, OPEN()), 'o'],
        [B(22, L24), { 'armL.py': 4, 'head.rx': -.25, 'rider.crouch': .15, 'upper.rx': 0, 'fx.glow': 2 }, 'o'],
        [B(23, L24), Object.assign({ 'armL.py': 0, 'armR.rx': 0, 'rider.crouch': .1, 'head.rx': 0, 'fx.glow': .6 }, ALL(0, .3)), 's'], [1, {}, 's']]),
        circle(11, 14.5, L24, 18, 1)),
      ev: [[0, 'mouth_rise'], [B(4, L24), 'mouth_open'], [B(7, L24), 'mouth_out'], [B(8, L24), 'element'], [B(9, L24), 'element'], [B(10, L24), 'element'],
        [B(15.5, L24), 'glyph'], [B(16.5, L24), 'element'], [B(17.5, L24), 'element'],
        [B(19, L24), 'summon', 'Bell Finch'], [B(20, L24), 'summon', 'Kneeling Lamb'], [B(21, L24), 'summon', 'Six-Wing Mite'], [B(22, L24), 'summon', 'Censer Bee']],
      line: 'It is almost morning. It has been almost morning for a thousand years.',
      note: 'The Dawn Face opens its stone lips and the seraph is kneeling inside, wings folded, dim. It is drawn out still kneeling. Then its wings open one pair a beat, top to bottom, each with a chime, and it rises off its knees and lifts the card into the air. It processes once round you on slow wing beats, stops facing you, raises the great bell to the east and rings it twice, slow, and kneels again. Then it calls its four, one on each beat: the bell rung for the Bell Finch, the spear lowered for the Kneeling Lamb, all six wings thrown open for the Six-Wing Mite, the spear raised for the Censer Bee.' },
    select_pose: { name: 'Picked: full spread', len: 8, loop: true, q: 'bar',
      tr: Object.assign({ 'lift.py': { k: [[0, 2]], o: [[1, 2, 0]] }, 'rider.crouch': .05, 'upper.ry': { k: [[0, .3]], o: [[.03, 1, 0]] }, 'head.ry': .25,
        'head.rx': { k: [[0, -.1]], o: [[.03, 2, 0]] }, 'armR.rx': { k: [[0, -.5]], o: [[.1, 1, 0]] }, 'armL.rz': .1, 'fx.glow': { k: [[0, .8]], o: [[.4, 2, 0]] } },
        wingO('A', .25, -.15, .08, 2, 0), wingO('B', .25, -.15, .08, 2, .06), wingO('C', .2, -.1, .08, 2, .12)),
      note: 'Standing for once, three-quarter to you, all six wings spread and breathing in a slow ripple top to bottom, the spear of light upright, the great bell held out and swaying, the half sun on its helm shining.' },
    summon_in: { name: 'Rings the summons down', len: 2, q: 'beat',
      tr: seq([[0, {}], [.25, Object.assign({ 'armR.rx': .3, 'upper.rx': -.05 }, Wp('A', .2, -.1)), 'i'],
        [.5, Object.assign({ 'armR.rx': -1.5, 'upper.rx': .05, 'fx.glow': 1.8 }, Wp('A', .3, -.1), Wp('B', .3, -.15)), 'o'],
        [.75, Object.assign({ 'armR.rx': -.6, 'fx.glow': .7 }, Wp('A', .1, 0), Wp('B', .1, 0)), 's'], [1, {}, 's']]),
      ev: [[.5, 'summon'], [.5, 'element']], note: 'It lifts the great bell and tolls it once on the beat, the upper wings flaring; the summon comes down out of the sound.' },
    hit_heavy: { name: 'Hit, heavy (wings as a shield)', len: 1.5, q: 'now', add: true,
      tr: seq([[0, {}], [.1, Object.assign({ 'upper.rx': -.15, 'head.rx': -.2, 'board.rx': .25, 'board.ry': .2, 'lift.px': -2, 'lift.py': -1.5, 'armR.rx': -.8, 'rider.crouch': .15, 'fx.dim': .45 }, ALL(.3, -.8)), 'o'],
        [.35, Object.assign({ 'upper.rx': .06, 'head.rx': 0, 'board.rx': -.1, 'board.ry': -.05, 'lift.px': 0, 'lift.py': -.4, 'armR.rx': .4, 'rider.crouch': .05, 'fx.dim': .2 }, ALL(.1, -.3)), 's'],
        [.6, Object.assign({ 'armR.rx': -.15, 'board.rx': .04, 'board.ry': 0, 'lift.py': 0, 'upper.rx': 0, 'rider.crouch': 0, 'fx.dim': 0 }, ALL(0, 0)), 's'], [1, {}, 'e']]),
      ev: [[.05, 'hit', 'heavy'], [.1, 'element']], note: 'It hardly moves: the six wings snap open round it like a shield, the card dips, the great bell clangs once, and the wings settle back.' },
    defeat: { name: 'Defeat: the sun sets', len: 8, q: 'bar',
      tr: seq([[0, {}], [B(.8, 8), Object.assign({ 'upper.rx': -.2, 'head.rx': -.3, 'board.rx': .2, 'lift.px': -2, 'fx.dim': .3 }, ALL(-.4, .2)), 'o'],
        [B(2.4, 8), Object.assign({ 'rider.crouch': .5, 'upper.rx': .2, 'head.rx': .5, 'armR.py': -3, 'armR.rx': .2, 'armL.rx': .15, 'armL.rz': -.25, 'board.rx': -.06, 'lift.px': 0, 'lift.py': -4, 'fx.dim': .55, 'fx.trail': -1 }, W6([-.45, 1.2], [-.5, 1.3], [-.35, 1.1])), 's'],
        [B(4.4, 8), { 'head.rx': .6, 'upper.rx': .24, 'lift.py': -5.5, 'fx.dim': .65 }, 's'],
        [B(6.4, 8), Object.assign({ 'lift.py': -7, 'fx.dim': .75 }, W6([-.55, 1.35], [-.6, 1.4], [-.45, 1.25])), 's'],
        [1, { 'lift.py': -7.5, 'fx.dim': .8 }, 's']], false),
      ev: [[B(.5, 8), 'ko'], [B(.8, 8), 'defeat']], note: 'Struck, its wings fling out and then droop; it kneels lower than it ever has, the helm bowed to the card, the great bell set down, the spear leaning, and the half sun on its face going down. It stays on the card.' },
    victory: { name: 'Victory: morning, almost', len: 8, q: 'bar',
      tr: merge(seq([[0, {}], [B(1, 8), Object.assign({ 'rider.crouch': .4, 'upper.rx': .1, 'head.rx': .3 }, ALL(-.1, 1.2)), 'i'],
        [B(2, 8), Object.assign({ 'rider.crouch': -.05, 'upper.rx': -.06, 'armL.py': 5, 'armR.rz': -.9, 'armR.rx': -.6, 'head.rx': -.35, 'lift.py': 4, 'fx.glow': 2 }, OPEN()), 'o'],
        [B(3, 8), Object.assign({ 'lift.py': 5 }, ALL(-.2, 0)), 's'],
        [B(4, 8), Object.assign({ 'lift.py': 4.5, 'fx.glow': 1.8 }, OPEN()), 's'],
        [B(5, 8), Object.assign({ 'lift.py': 4.5 }, ALL(-.15, 0)), 's'],
        [B(6, 8), Object.assign({ 'rider.crouch': .45, 'upper.rx': .14, 'head.rx': .4, 'armL.py': 0, 'armR.rz': 0, 'armR.rx': 0, 'lift.py': 1, 'fx.glow': 1 }, FOLD()), 's'],
        [B(7, 8), { 'fx.glow': .4, 'lift.py': .3, 'rider.crouch': .3, 'head.rx': .2 }, 's'], [1, {}, 's']]),
        { 'demo.ry': [[0, 0], [B(2, 8), 0], [B(5.5, 8), TAU, 's'], [1, TAU]] }),
      ev: [[B(2, 8), 'victory'], [B(2, 8), 'element'], [B(4, 8), 'element'], [B(6, 8), 'glyph']],
      note: 'It rises off its knees with all six wings thrown open and the spear lifted high, beating slowly on the beat as it turns once in the air with the half sun blazing; then it folds its wings and kneels again, giving thanks for a morning that has almost come.' },
    meet_talk: { name: 'Speaking at the ring', len: 4, loop: true, q: 'bar',
      tr: Object.assign({ 'lift.py': osc(.4, 1, 0), 'rider.crouch': .35, 'upper.rx': .08, 'head.rx': { k: [[0, .15]], o: [[.05, 2, .1]] }, 'head.ry': osc(.08, 1, 0),
        'armR.rx': { k: [[0, -.5]], o: [[.2, 2, 0]] }, 'fx.glow': { k: [[0, .4]], o: [[.25, 2, 0]] } },
        Wp('A', FA[0], FA[1]), Wp('C', FC[0], FC[1]),
        { 'wingBL.ry': { k: [[0, .8]], o: [[.4, 2, 0]] }, 'wingBR.ry': { k: [[0, -.8]], o: [[-.4, 2, 0]] }, 'wingBL.rz': osc(.12, 2, 0), 'wingBR.rz': osc(-.12, 2, 0) }),
      note: 'Half kneeling, it speaks slowly: the great bell lifts a little with each phrase and the middle wings open and close twice a bar like a breath.' },
    // ---- shared moves it does its own way
    air: { name: 'In the air, wing beats', len: 2, loop: true, q: 'now',
      tr: Object.assign({ 'rider.crouch': .1, 'rider.py': { k: [[0, 1.5]], o: [[.6, 2, .25]] }, 'board.py': .8, 'head.rx': -.1, 'lift.py': osc(.4, 1, 0),
        'armR.rz': { k: [[0, -.4]], o: [[.06, 2, .5]] }, 'demo.py': { k: [[0, 18]], o: [[2, 1, 0]] }, 'fx.glow': { k: [[0, .6]], o: [[.3, 2, 0]] } },
        wingO('A', .05, -.1, .35, 2, 0), wingO('B', .05, -.1, .35, 2, .08), wingO('C', .05, -.1, .3, 2, .16)),
      note: 'Hanging on six wings that beat on every beat in a ripple, top pair first, the body lifting a little on each downstroke and the bell held out.' },
    ollie: { name: 'Ollie (wing downstroke)', len: 1.5, unit: 'sim', q: 'now',
      tr: seq([[0, Object.assign({ 'rider.crouch': .4, 'upper.rx': .1 }, ALL(.3, .1))],
        [.12, Object.assign({ 'rider.crouch': -.1, 'rider.py': 2, 'upper.rx': 0, 'board.rz': .45, 'demo.py': 5 }, ALL(-.45, 0)), 'q'],
        [.32, Object.assign({ 'rider.py': 4.5, 'rider.crouch': .2, 'board.py': 2.2, 'board.rz': -.05, 'demo.py': 17 }, ALL(.25, -.1)), 'o'],
        [.6, Object.assign({ 'rider.py': 3.5, 'board.py': 1.6, 'demo.py': 19 }, ALL(-.2, 0)), 's'],
        [.88, Object.assign({ 'rider.py': 0, 'board.py': 0, 'board.rz': 0, 'rider.crouch': .45, 'upper.rx': .1, 'demo.py': 2 }, ALL(-.35, .2)), 'i'], [1, {}, 's']]),
      ev: [[.12, 'pop'], [.88, 'land']], note: 'The wings come down hard together as the tail snaps, lifting it with the card; a second slow beat at the top, then they cup forward to brake the landing.' },
    land: { name: 'Land (wings brake)', len: 1, unit: 'beat', q: 'now',
      tr: seq([[0, { 'demo.py': 3 }], [.12, Object.assign({ 'demo.py': 0, 'rider.crouch': .45, 'upper.rx': .1, 'head.rx': .15, 'armR.rx': -.4, 'lift.py': -1, 'fx.glow': .3 }, ALL(-.35, .2)), 'i'],
        [.45, Object.assign({ 'rider.crouch': .15, 'upper.rx': 0, 'head.rx': 0, 'armR.rx': .25, 'lift.py': .3, 'fx.glow': 0 }, ALL(.1, 0)), 'o'], [.75, { 'armR.rx': -.08, 'lift.py': 0 }, 's'], [1, {}, 'e']]),
      ev: [[.12, 'land', 'light']], note: 'The wings cup down and forward to brake it, it dips into a half kneel, and the bell swings on after.' },
    land_heavy: { name: 'Land, heavy (comes down kneeling)', len: 1.5, unit: 'beat', q: 'now',
      tr: seq([[0, { 'demo.py': 8 }], [.12, Object.assign({ 'demo.py': 0, 'rider.crouch': .5, 'upper.rx': .2, 'head.rx': .35, 'armL.py': -2, 'armR.rx': -.7, 'lift.py': -2, 'board.rz': -.05, 'fx.glow': 1.2 }, ALL(-.5, .1)), 'i'],
        [.35, Object.assign({ 'rider.crouch': .45, 'upper.rx': .15, 'armL.py': -1, 'armR.rx': .4, 'lift.py': -.6, 'board.rz': 0, 'fx.glow': .5 }, ALL(-.2, .6)), 'o'],
        [.65, Object.assign({ 'rider.crouch': .2, 'upper.rx': .05, 'head.rx': .1, 'armL.py': 0, 'armR.rx': -.15, 'lift.py': .2, 'fx.glow': 0 }, ALL(0, .2)), 's'], [1, {}, 'e']]),
      ev: [[.12, 'land', 'heavy'], [.12, 'element']], note: 'It comes down into its kneel, the spear butt striking the card and every bell on its wings ringing, the wings folding half down and then lifting again.' },
    stun: { name: 'Stunned (the peal breaks)', len: 4, loop: true, q: 'now',
      tr: Object.assign({ 'board.rx': osc(.28, 4, 0), 'board.rz': osc(.14, 3, .2), 'board.ry': osc(.12, 2, .5), 'lift.py': { k: [[0, -1.2]], o: [[.8, 4, 0, 1]] },
        'rider.crouch': { k: [[0, .4]], o: [[.05, 4, 0]] }, 'upper.rx': osc(-.06, 4, .1), 'upper.rz': osc(.06, 3, .3),
        'armR.rx': { k: [[0, -.3]], o: [[.5, 4, 0]] }, 'head.rz': osc(.1, 2, 0), 'head.rx': osc(.08, 2, .3), 'fx.dim': .3, 'fx.trail': -.4 },
        wingO('A', .1, .2, .25, 3, 0), wingO('B', 0, .3, .3, 2, .3), wingO('C', 0, .3, .25, 4, .6)),
      note: 'The card wobbles under it and its peal breaks: the three pairs of wings beat out of order and out of time, the bells jangling, while the great bell swings wild.' }
  }
});
})(typeof window !== 'undefined' ? window : globalThis);
// ---------- Motion cast: Vesh, the Skeleton King (Starless Vault, Dark). DESIGN ONLY. Parts: card trail legs torso armL armR held head.
// How he moves: a dead king with all the time in the world, because he is still on his one more turn. Upright, chin high, leaning back as if
// a throne were under him, everything slow and stately; his bones rattle when he laughs or is struck, and the crown slips. His front (left)
// hand does all the gesturing. Where his right hand was, the card he would have played floats in cold fire: it follows the stump, turns over
// and over, and is never played. Map tempo 62/68/54: the slowest map, so long holds, heavy hangs, accents on the downbeat.
// Rig notes (seen on the sheets): the held card is a sibling of armR, so every clip here carries it along the arc the wrist would take
// (carry), and torso rotations carry the head, arms and card with them (spine), so a bow bends at the hips instead of the neck coming off.
(function (G) {
'use strict';
const M = G.DSMotion, { merge, osc, TAU, PI } = M;
const P = { torso: [0, 14, 0], armL: [4.2, 26.4, 0], armR: [-4.2, 26.4, 0], held: [-8.4, 13, 4], head: [0, 30, 0] };
const KIDS = ['head', 'armL', 'armR', 'held'];

// ---- helpers (this file only)
// poses that hold each channel until it is named again; the last pose sends every unnamed channel home (keep: true holds it)
const seq = (list, keep) => { const ch = new Set(); for (const p of list) for (const c in p[1]) ch.add(c); const tr = {};
  for (const c of ch) { let v = 0; tr[c] = list.map((p, i) => { const last = i === list.length - 1;
    if (c in p[1]) v = p[1][c]; else if (last && !keep) v = 0; return [p[0], v, p[2] || 's']; }); } return tr; };
// a function of t baked into dense keys (beat-locked shivers and rattles that live in a window of the move)
const bake = (L, f) => { const n = Math.max(24, Math.ceil(L * 24)), k = []; for (let i = 0; i <= n; i++) { const t = i / n; k.push([t, f(t), 'l']); } return k; };
const addTo = (tr, ch, L, f) => { const old = tr[ch]; tr[ch] = bake(L, t => (old == null ? 0 : M.at(old, t, 1)) + f(t)); };
// a shake that lives between beats b0 and b1 (perBeat whole cycles a beat), faded in and out so it never pops
const shake = (L, amp, perBeat, b0, b1, ph) => t => { const b = t * L; if (b <= b0 || b >= b1) return 0; return amp * Math.sin(PI * (b - b0) / (b1 - b0)) * Math.sin(TAU * (perBeat * (b - b0) + (ph || 0))); };
const rot = (rx, ry, rz, v) => { let [x, y, z] = v, c = Math.cos(rz), s = Math.sin(rz); [x, y] = [x * c - y * s, x * s + y * c];
  c = Math.cos(ry); s = Math.sin(ry); [x, z] = [x * c + z * s, -x * s + z * c]; c = Math.cos(rx); s = Math.sin(rx); [y, z] = [y * c - z * s, y * s + z * c]; return [x, y, z]; };
const keysOnly = (q, t) => typeof q === 'number' ? q : Array.isArray(q) ? M.keysAt(q, t) : q.env ? M.at(q, t, 1) : q.k ? M.keysAt(q.k, t) : 0;
const oscOf = q => (q && !Array.isArray(q) && typeof q === 'object' && !q.env && q.o) ? q.o : null;
const AXS = ['px', 'py', 'pz', 'rx', 'ry', 'rz'];
const hasRot = (tr, n, lim) => ['rx', 'ry', 'rz'].some(a => { const q = tr[n + '.' + a]; if (q == null) return false; for (let i = 0; i <= 40; i++) if (Math.abs(M.at(q, i / 40, 1)) > lim) return true; return false; });
// write baked offsets onto a part, keeping its own oscillators live (so the mood of the map still scales them)
const write = (tr, part, L, add) => { for (let k = 0; k < 6; k++) { const ch = part + '.' + AXS[k], own = tr[ch], o = oscOf(own); let any = false;
  const n = add.length - 1, keys = add.map((d, i) => { const t = i / n, v = (own == null ? 0 : (o ? keysOnly(own, t) : M.at(own, t, 1))) + d[k]; if (Math.abs(d[k]) > 1e-4) any = true; return [t, v, 'l']; });
  if (any) tr[ch] = o ? { k: keys, o } : keys; } };
// the card rides on the stump: it travels the arc the wrist would, a hair late, and tips with it
const carry = (c, lag, rk) => { const tr = c.tr; if (!hasRot(tr, 'armR', .02)) return; const L = c.len || 2, n = Math.max(32, Math.ceil(L * 20)), lg = (lag == null ? .12 : lag) / L, add = [];
  const v = P.held.map((x, i) => x - P.armR[i]);
  for (let i = 0; i <= n; i++) { const t0 = i / n; let ts = t0 - (c.loop ? lg : lg * Math.min(1, (1 - t0) / (3 * lg || 1))); ts = c.loop ? ((ts % 1) + 1) % 1 : Math.max(0, ts);
    const g = a => { const q = tr['armR.' + a]; return q == null ? 0 : M.at(q, ts, 1); }, rx = g('rx'), ry = g('ry'), rz = g('rz'), w = rot(rx, ry, rz, v);
    add.push([w[0] - v[0], w[1] - v[1], w[2] - v[2], rx * rk, ry * rk, rz * rk]); }
  write(tr, 'held', L, add); };
// the torso carries the head, arms and card: a bow bends at the hips
const spine = c => { const tr = c.tr; if (!hasRot(tr, 'torso', .015)) return; const L = c.len || 2, n = Math.max(32, Math.ceil(L * 20)), adds = {}; KIDS.forEach(k => adds[k] = []);
  for (let i = 0; i <= n; i++) { const t = i / n, g = a => { const q = tr['torso.' + a]; return q == null ? 0 : M.at(q, t, 1); }, rx = g('rx'), ry = g('ry'), rz = g('rz');
    for (const k of KIDS) { const pp = a => { const q = tr[k + '.' + a]; return q == null ? 0 : M.at(q, t, 1); };
      const v = [P[k][0] + pp('px') - P.torso[0], P[k][1] + pp('py') - P.torso[1], P[k][2] + pp('pz') - P.torso[2]], w = rot(rx, ry, rz, v);
      adds[k].push([w[0] - v[0], w[1] - v[1], w[2] - v[2], rx, ry, rz]); } }
  for (const k of KIDS) write(tr, k, L, adds[k]); };
const fin = (c, lag) => { c = Object.assign({}, c); c.tr = Object.assign({}, c.tr); carry(c, lag, .6); spine(c); return c; };
const B = (b, L) => b / L;
// a ridden circle that comes home (beats b0..b1, radius R, turning toward the camera), for the story entrance
const circle = (b0, b1, R, L) => { const px = [[0, 0], [B(b0, L), 0]], pz = [[0, 0], [B(b0, L), 0]], ry = [[0, 0], [B(b0, L), 0]];
  for (let i = 1; i <= 32; i++) { const u = i / 32, th = TAU * M.EASE.s(u), t = B(b0 + (b1 - b0) * u, L); px.push([t, R * Math.sin(th), 'l']); pz.push([t, R * (1 - Math.cos(th)), 'l']); ry.push([t, -th, 'l']); }
  return { 'demo.px': px, 'demo.pz': pz, 'demo.ry': ry }; };

const LINE = "One more turn. That's all I asked for. I'm still taking it.";
const def = {
  name: 'Vesh', about: 'A dead king with all the time in the world: upright, chin high, leaning back on a throne that is not there. Slow and stately, bones that rattle when he laughs, and the card where his hand was always turning.',
  style: { w: .72, snap: .3, float: .5, flair: .65, bounce: .2, lean: .4, tuck: .3, arms: 'wide', spin: -1, el: 'Dark', glow: 0x8fd0ff, accent: 0x9aa6c8 },
  clips: {
    idle: S => fin({ len: 4, loop: true, q: 'bar', mood: true, name: 'Holds court on the card',
      tr: { 'lift.py': osc(.9, 1, 0), 'lift.rx': osc(.022, 1, .25), 'rider.crouch': { k: [[0, .14]], o: [[-.05, 4, 0, 2]] }, 'torso.rx': { k: [[0, -.07]], o: [[.025, 4, .05, 2]] },
        'head.rx': { k: [[0, -.06]], o: [[-.07, 1, 0, 2], [.02, 4, .1, 2]] }, 'head.ry': { k: [[0, -.12]], o: [[.14, 1, .3]] }, 'head.rz': osc(.045, 1, .6),
        'armL.rz': { k: [[0, .24]], o: [[.03, 2, 0]] }, 'armL.rx': { k: [[0, -.38]], o: [[.05, 2, .2]] }, 'armR.rx': { k: [[0, -.6]], o: [[.06, 1, .4]] }, 'armR.rz': -.12,
        'held.rz': osc(.14, 1, .1), 'held.py': osc(.5, 2, .3), 'fx.glow': { k: [[0, .3]], o: [[-.3, 4, 0, 2]] } },
      note: 'Leaning back on a throne that is not there, chin high. The skull dips once a bar, the soul in his ribs swells on every beat, and the card where his hand was rocks and turns at his side.' }),
    fidget_a: S => { const L = 8, tr = merge(seq([[0, {}],
        [B(1.5, L), { 'rider.crouch': .75, 'torso.rx': -.2, 'armL.rz': .6, 'armL.rx': -.2, 'head.rx': -.1, 'armR.rx': -.3 }, 's'],
        [B(2.5, L), { 'armR.rx': -1.25, 'armR.rz': -.05, 'head.ry': -.4, 'head.rx': .12, 'upper.ry': -.1, 'fx.glow': .6 }, 's'],
        [B(4, L), { 'armR.rx': -1.3, 'head.ry': -.45, 'head.rz': .1 }, 's'],
        [B(5.5, L), { 'armR.rx': -1.55, 'armR.rz': -.95, 'upper.ry': -.3, 'torso.rx': -.12, 'head.ry': -.1, 'head.rz': 0, 'fx.glow': 1.4 }, 'o'],
        [B(6, L), { 'armR.rx': -1.5, 'armR.rz': -.9 }, 's'],
        [B(6.5, L), { 'armR.rx': -.7, 'armR.rz': -.2, 'upper.ry': -.05, 'head.ry': .12, 'fx.glow': .3 }, 's'],
        [B(7, L), { 'head.ry': -.12 }, 's'], [B(7.4, L), { 'head.ry': .06 }, 's'], [1, {}, 's']]),
        { 'held.ry': [[0, 0], [B(2.5, L), 0], [B(5.2, L), TAU, 's'], [1, TAU]] });
      return fin({ name: 'The throne of air: never plays it', len: L, q: 'bar', tr, ev: [[B(5.5, L), 'glyph']],
        note: 'He sits back on a throne of air and lifts the card where his hand was up to his eyes, turning it over and over. He draws it back to play it, freezes, and lowers it again with a slow shake of the skull. Not yet.' }); },
    fidget_b: S => { const L = 8, tr = seq([[0, {}],
        [B(1, L), { 'head.rz': .24, 'head.rx': .1 }, 'b'],
        [B(2, L), { 'armL.rx': -2.4, 'armL.rz': -.22, 'head.rz': .2 }, 's'],
        [B(3, L), { 'head.rz': 0, 'head.rx': -.14, 'armL.rx': -2.45 }, 'o'],
        [B(3.6, L), { 'armL.rx': -1.05, 'armL.rz': -.6, 'head.rx': .22, 'torso.rx': .06 }, 's'],
        [B(4, L), { 'torso.rx': .12, 'fx.glow': 1.3 }, 'o'], [B(4.5, L), { 'torso.rx': .04, 'fx.glow': .4 }, 's'],
        [B(5, L), { 'torso.rx': .12, 'fx.glow': 1.3 }, 'o'], [B(5.5, L), { 'torso.rx': .03, 'fx.glow': .4 }, 's'],
        [B(6.2, L), { 'armL.rz': 1.45, 'armL.rx': -.7, 'head.rx': -.45, 'torso.rx': -.1, 'fx.glow': .9 }, 's'],
        [B(7.2, L), { 'armL.rz': 1.3, 'head.rx': -.4 }, 's'], [1, {}, 's']]);
      addTo(tr, 'head.rx', L, shake(L, .05, 4, .9, 1.9));
      return fin({ name: 'Straightens the crown, counts no heartbeat', len: L, q: 'bar', tr, ev: [[B(4, L), 'glyph'], [B(5, L), 'glyph']],
        note: 'The iron crown slips with a rattle; his one hand sets it right. He taps his ribcage twice where a heart should beat and the soul flares instead, then opens his palm to the one star left in the sky.' }); },
    taunt: S => { const L = 2, tr = seq([[0, {}], [B(.4, L), { 'armL.rx': -1.65, 'armL.rz': .3, 'head.rz': .15, 'torso.rx': -.08 }, 'o'],
        [B(1, L), { 'armL.rx': -1.6, 'head.rx': -.15, 'head.rz': -.05, 'torso.rx': -.15 }, 's'], [B(1.6, L), { 'armL.rx': -.5, 'armL.rz': .3 }, 's'], [1, {}, 's']]);
      addTo(tr, 'armL.ry', L, shake(L, .32, 3, .4, 1.1)); addTo(tr, 'head.rx', L, shake(L, .1, 3, 1, 1.95)); addTo(tr, 'upper.ry', L, shake(L, .05, 3, 1, 1.95, .25));
      return fin({ name: 'One more turn (finger wag)', len: L, q: 'beat', tr, ev: [[B(.4, L), 'taunt']],
        note: 'A bony finger wags at you, slow and royal, and then the skull tips back and rattles with laughter.' }); },
    signature: S => { const L = 3, tr = merge(seq([[0, { 'rider.crouch': .9, 'torso.rx': .12, 'armR.rx': .3 }],
        [.1, { 'rider.py': 3, 'rider.crouch': -.2, 'torso.rx': -.05, 'armL.rz': 1.6, 'armR.rz': -1.6, 'armR.rx': 0, 'demo.py': 8, 'fx.glow': 1 }, 'o'],
        [.3, { 'rider.py': 6.5, 'board.py': 4.5, 'rider.crouch': .3, 'armL.rz': 2.6, 'armR.rz': -2.5, 'head.rx': -.35, 'torso.rx': -.15, 'demo.py': 26, 'fx.glow': 1.8, 'fx.trail': 2 }, 'o'],
        [.6, { 'rider.py': 7, 'board.py': 4.8, 'rider.crouch': .25, 'armL.rz': 2.7, 'armR.rz': -2.6, 'head.rx': -.4, 'demo.py': 28, 'fx.glow': 2 }, 's'],
        [.72, { 'rider.py': 5, 'board.py': 3.5, 'rider.crouch': .6, 'armL.rz': .5, 'armR.rz': -.5, 'armL.rx': -1, 'armR.rx': -1, 'head.rx': .2, 'torso.rx': .1, 'demo.py': 16, 'fx.glow': 1.2 }, 's'],
        [.86, { 'rider.py': 0, 'board.py': 0, 'rider.crouch': 1, 'torso.rx': .25, 'armL.rz': .3, 'armR.rz': -.3, 'armL.rx': -.3, 'armR.rx': -.3, 'head.rx': .25, 'lift.py': -1.8, 'demo.py': 0, 'fx.glow': 1.5, 'fx.trail': .5 }, 'i'],
        [1, {}, 'e']]),
        { 'demo.ry': [[0, 0], [.28, 0], [.72, -TAU, 's'], [1, -TAU]], 'board.rx': [[0, 0], [.12, 0], [.32, -PI * .55, 'o'], [.6, -PI * 1.05, 's'], [.8, -TAU, 'x'], [1, -TAU]],
          'board.ry': [[0, 0], [.12, 0], [.32, -PI * .5, 'o'], [.6, -PI * .95, 's'], [.8, -TAU, 'x'], [1, -TAU]] });
      return fin({ name: 'One More Turn (signature)', len: L, unit: 'sim', q: 'now', grp: 'Specials', tr,
        ev: [[.1, 'pop'], [.12, 'trick', 'One More Turn'], [.32, 'glyph'], [.86, 'land', 'special']],
        note: 'A slow 360 flip: he rises with both arms raised and the card held over the crown, and at the top time stops for him, the card hanging half-flipped under his feet while he turns once in the air. Then the turn ends: the card snaps round and he lands heavy.' }); },
    story_entrance: S => { const L = 20, tr = merge(seq([[0, { 'rider.crouch': 1, 'torso.rx': .4, 'head.rx': .5, 'armL.rx': -1.1, 'armL.rz': -.55, 'armR.rx': -1.05, 'armR.rz': .3, 'fx.dim': .45, 'fx.glow': .8 }],
        [B(4, L), {}, 's'],
        [B(6, L), { 'rider.crouch': .5, 'torso.rx': .12, 'head.rx': .22, 'armL.rx': -.6, 'armL.rz': -.1, 'armR.rx': -.5, 'armR.rz': 0, 'fx.dim': 0, 'fx.glow': 1 }, 's'],
        [B(7, L), { 'rider.crouch': .15, 'torso.rx': -.08, 'head.rx': -.18, 'armL.rx': -.3, 'armL.rz': .5, 'armR.rx': -.4, 'armR.rz': -.35, 'fx.glow': 1.6 }, 'o'],
        [B(8, L), { 'armL.rz': .95, 'armL.rx': -.45, 'head.ry': .35, 'fx.glow': .6 }, 's'],
        [B(10, L), { 'armL.rz': .85, 'head.ry': .4 }, 's'],
        [B(11, L), { 'rider.crouch': .7, 'torso.rx': -.2, 'armL.rz': .6, 'armL.rx': -.2, 'armR.rx': -.4, 'armR.rz': -.1, 'head.ry': 0, 'head.rx': -.12, 'lift.py': -1 }, 'o'],
        [B(12, L), { 'armR.rx': -1.3, 'armR.rz': 0, 'head.ry': -.4, 'head.rx': .1, 'lift.py': 0 }, 's'],
        [B(13, L), { 'armL.rx': -.9, 'armL.rz': .45, 'armL.ry': .4, 'head.rz': .1 }, 's'],
        [B(14, L), { 'armR.rx': -1.55, 'armR.rz': -.95, 'armL.rx': -.3, 'armL.rz': .6, 'armL.ry': 0, 'torso.rx': -.12, 'head.ry': -.1, 'head.rz': 0, 'fx.glow': 1.4 }, 'o'],
        [B(14.6, L), { 'armR.rx': -1.5, 'armR.rz': -.9 }, 's'],
        [B(15.3, L), { 'armR.rx': -.5, 'armR.rz': -.2, 'head.ry': .1, 'head.rx': -.05, 'fx.glow': .4 }, 's'],
        [B(15.7, L), { 'rider.crouch': .2, 'torso.rx': .05, 'armL.rx': -1.05, 'armL.rz': -.6, 'head.rx': .2, 'head.ry': 0 }, 's'],
        [B(16, L), { 'rider.crouch': 0, 'torso.rx': -.1, 'armL.rx': -1.6, 'armL.rz': 1.2, 'head.rx': -.25, 'fx.glow': 2 }, 'b'],
        [B(17.5, L), { 'armL.rx': -1.2, 'armL.rz': .8, 'head.rx': -.1, 'fx.glow': .6 }, 's'],
        [1, {}, 's']]),
        { 'held.ry': [[0, 0], [B(12, L), 0], [B(14, L), TAU, 's'], [1, TAU]] }, circle(7, 11, 18, L));
      addTo(tr, 'head.rx', L, shake(L, .07, 3, 15, 15.7));
      return fin({ name: 'Rises from the Starless Face', len: L, q: 'bar', mouthOpen: 4, tr, line: LINE,
        ev: [[B(3, L), 'mouth_rise'], [B(4, L), 'mouth_open'], [B(6.5, L), 'mouth_out'], [B(7, L), 'glyph'], [B(14, L), 'glyph'], [B(16, L), 'summon', 'Bone Pup']],
        note: 'Folded like a buried king, arms crossed on the ribs, he rises out of the skull mouth and the crown comes up last. He rides one slow royal circle with a raised hand, then sits back on a throne of air facing you. While he speaks he lifts the card where his hand was, turns it over, draws it back to play it, and does not. He reaches into his ribcage instead and flings out the Bone Pup on the beat.' }); },
    select_pose: S => fin({ len: 8, loop: true, q: 'bar', name: 'Picked: the hollow throne',
      tr: { 'lift.py': osc(1, 2, 0), 'rider.crouch': { k: [[0, .62]], o: [[-.05, 8, 0, 2]] }, 'torso.rx': { k: [[0, -.16]], o: [[.02, 8, 0, 2]] }, 'upper.ry': { k: [[0, .35]], o: [[.05, 1, 0]] },
        'head.ry': { k: [[0, .2]], o: [[.12, 1, .2]] }, 'head.rx': { k: [[0, -.08]], o: [[-.05, 2, .1, 2]] }, 'head.rz': osc(.05, 2, .4),
        'armL.rz': { k: [[0, .6]], o: [[.03, 2, 0]] }, 'armL.rx': -.28, 'armR.rx': { k: [[0, -1.05]], o: [[.06, 2, .3]] }, 'armR.rz': { k: [[0, -.35]] }, 'held.rz': osc(.12, 2, .1),
        'fx.glow': { k: [[0, .5]], o: [[-.4, 4, 0, 2]] } },
      note: 'Three-quarter to you on his throne of air: one arm on the armrest, the card where his hand was raised and turning by his shoulder, the crown fire swelling every other beat.' }),
    summon_in: S => fin({ len: 2, q: 'beat', name: 'Draws from the soul',
      tr: seq([[0, {}], [.2, { 'armL.rx': -1.05, 'armL.rz': -.6, 'head.rx': .22, 'torso.rx': .1, 'rider.crouch': .3, 'armR.rx': .15 }, 's'],
        [.36, { 'armL.rx': -1.35, 'armL.rz': -.25, 'head.rx': .1, 'fx.glow': 1.5 }, 's'],
        [.5, { 'armL.rx': -1.55, 'armL.rz': .95, 'upper.ry': .25, 'head.ry': .3, 'head.rx': -.12, 'torso.rx': -.08, 'rider.crouch': .1, 'fx.glow': 2 }, 'b'],
        [.75, { 'armL.rx': -1.4, 'armL.rz': .8, 'upper.ry': .2, 'fx.glow': .8 }, 's'], [1, {}, 's']]),
      ev: [[.36, 'glyph'], [.5, 'summon']], note: 'He reaches into his own ribcage, pulls a card of cold fire out of his soul and flings it out on the beat. The card where his hand was stays where it is: he never plays that one.' }),
    victory: S => { const L = 8, tr = merge(seq([[0, {}], [.1, { 'rider.crouch': .6, 'head.rx': .3, 'torso.rx': .1 }, 'i'],
        [.25, { 'rider.py': 3, 'lift.py': 3, 'rider.crouch': -.15, 'torso.rx': -.12, 'armL.rz': 2.7, 'armR.rz': -1.9, 'armR.rx': -.6, 'head.rx': -.4, 'fx.glow': 2 }, 'o'],
        [.45, { 'rider.py': 2, 'lift.py': 3.5, 'armL.rz': 2.5, 'head.rx': -.5, 'fx.glow': 1.4 }, 's'],
        [.62, { 'rider.py': 0, 'lift.py': 2.5, 'rider.crouch': .7, 'torso.rx': -.2, 'armL.rz': .6, 'armL.rx': -.25, 'armR.rx': -1.1, 'armR.rz': -.25, 'head.rx': -.1, 'head.ry': -.35, 'fx.glow': 1 }, 's'],
        [.88, { 'lift.py': 1.5, 'head.ry': .2 }, 's'], [1, {}, 's']]),
        { 'demo.ry': [[0, 0], [.25, 0], [.6, -TAU, 'x'], [1, -TAU]], 'held.ry': [[0, 0], [.62, 0], [.9, TAU, 's'], [1, TAU]] });
      addTo(tr, 'head.rx', L, shake(L, .09, 2, 2.4, 4.4)); addTo(tr, 'upper.ry', L, shake(L, .04, 2, 2.4, 4.4, .25));
      return fin({ name: 'Victory: still my turn', len: L, q: 'bar', tr, ev: [[.25, 'victory'], [.62, 'glyph']],
        note: 'He rises with his fist and the card raised high, the crown fire roaring, turns once on the beat while his skull rattles with laughter, then sits back down on his throne of air to admire the card he still has not played.' }); },
    defeat: S => { const L = 8, tr = seq([[0, {}],
        [.08, { 'torso.rx': -.3, 'head.rx': -.4, 'head.rz': .28, 'board.rx': .25, 'lift.px': -2, 'armL.rz': .9, 'armR.rz': -.8, 'fx.dim': .3 }, 'o'],
        [.3, { 'rider.crouch': 1.15, 'torso.rx': .5, 'head.rx': .45, 'head.rz': .2, 'armL.rx': -.7, 'armL.rz': .1, 'armR.rx': -.35, 'armR.rz': -.1, 'board.rx': -.08, 'lift.px': 0, 'lift.py': -4, 'fx.dim': .55, 'fx.trail': -1 }, 's'],
        [.55, { 'held.py': -1, 'held.rx': -.4, 'lift.py': -5.5, 'fx.dim': .65 }, 's'],
        [.78, { 'held.py': -5, 'held.pz': 2, 'held.rx': -1.45, 'head.rx': .65, 'head.rz': .24, 'lift.py': -7, 'lift.rz': -.06, 'fx.dim': .78 }, 's'],
        [1, { 'lift.py': -7.5, 'fx.dim': .82 }, 's']], true);
      return fin({ name: 'Defeat: the turn ends', len: L, q: 'bar', tr, ev: [[.05, 'ko'], [.1, 'defeat']],
        note: 'Struck, the crown knocked askew, he sinks to one knee on the dimming card with his hand on his knee. The card where his hand was finally drifts down and lies face down on the card: his turn is over. He stays on the card.' }); },
    meet_talk: S => fin({ len: 4, loop: true, q: 'bar', name: 'Holds forth',
      tr: { 'lift.py': osc(.6, 1, 0), 'rider.crouch': { k: [[0, .2]], o: [[-.05, 4, 0, 2]] }, 'torso.rx': -.1, 'upper.ry': { k: [[0, .12]], o: [[.05, 1, .2]] },
        'armL.rz': { k: [[0, .4]], o: [[.12, 2, 0]] }, 'armL.rx': { k: [[0, -.8]], o: [[.18, 2, .15]] }, 'armL.ry': osc(.25, 2, .3), 'armR.rx': -.55, 'armR.rz': -.1,
        'head.rx': { k: [[0, -.08]], o: [[-.07, 4, .1, 2]] }, 'head.ry': { k: [[0, .15]], o: [[.1, 1, 0]] }, 'head.rz': osc(.06, 2, .5) },
      note: 'He speaks like a king who has never been interrupted: one open hand turning grandly, chin high, the skull nodding on the beat.' }),
    hit_heavy: S => { const L = 1.5, tr = seq([[0, {}],
        [.1, { 'torso.rx': -.35, 'head.rx': -.45, 'head.rz': .3, 'rider.crouch': .4, 'armL.rz': 1.3, 'armR.rz': -1, 'board.rx': .35, 'board.ry': .3, 'lift.px': -2.5, 'held.px': -3, 'held.py': 2, 'held.rz': .6, 'fx.dim': .45 }, 'o'],
        [.4, { 'torso.rx': .15, 'head.rx': .1, 'head.rz': -.12, 'rider.crouch': .6, 'armL.rz': .3, 'armR.rz': -.3, 'board.rx': -.15, 'board.ry': -.1, 'lift.px': 0, 'held.px': -1, 'held.py': .5, 'held.rz': -.2, 'fx.dim': .2 }, 's'],
        [.7, { 'rider.crouch': .25, 'board.rx': .05, 'head.rz': .04, 'held.px': 0, 'held.py': 0, 'held.rz': 0 }, 's'], [1, {}, 'e']]);
      addTo(tr, 'head.ry', L, shake(L, .12, 4, .05, .9));
      return fin({ name: 'Hit, heavy (bones rattle)', len: L, q: 'now', add: true, tr, ev: [[.05, 'hit', 'heavy']],
        note: 'The blow rattles every bone: the skull snaps back and shivers, the crown tips, and the card is knocked out of the cold fire and drawn back to the stump as he settles.' }); },
    bail: S => { const L = 1.5, tr = seq([[0, {}],
        [.15, { 'board.rx': .5, 'board.ry': .35, 'lift.rx': .1, 'lift.px': -1.5, 'rider.crouch': .9, 'torso.rx': .25, 'armL.rz': 1.5, 'armR.rz': -1.1, 'head.rx': .3, 'head.rz': .2, 'held.px': -2, 'held.py': 2, 'lift.py': -1.5, 'fx.dim': .4 }, 'o'],
        [.45, { 'board.rx': -.3, 'board.ry': -.2, 'lift.rx': -.08, 'lift.px': 0, 'rider.crouch': .85, 'torso.rx': .15, 'armL.rx': -.8, 'armL.rz': .5, 'armR.rz': -.5, 'head.rz': -.1, 'held.px': -1, 'held.py': .5, 'lift.py': -1, 'fx.dim': .3 }, 's'],
        [.75, { 'board.rx': .1, 'rider.crouch': .5, 'torso.rx': 0, 'armL.rz': .4, 'head.rz': 0, 'held.px': 0, 'held.py': 0, 'fx.dim': .1 }, 's'], [1, {}, 'e']]);
      addTo(tr, 'head.ry', L, shake(L, .1, 4, .1, .8));
      return fin({ name: 'Bail (the throne bucks)', len: L, unit: 'sim', q: 'now', tr, ev: [[.1, 'hit', 'bail']],
        note: 'The card bucks and spins under him; he drops into a stately crouch with the crown rattling and the floating card knocked loose, and stands again as Flow resets. His feet never leave the card.' }); },
    cruise: S => fin({ len: 2, loop: true, q: 'beat', mood: true, name: 'Cruise (carried like a throne)',
      tr: { 'lift.py': osc(.6, 1, 0), 'lift.rx': osc(.02, 1, .25), 'rider.crouch': { k: [[0, .3]], o: [[-.05, 2, 0, 2]] }, 'torso.rx': -.08,
        'head.rx': { k: [[0, -.08]], o: [[-.04, 2, .1, 2]] }, 'head.ry': osc(.08, 1, 0), 'armL.rz': { k: [[0, .35]], o: [[.03, 1, 0]] }, 'armL.rx': -.3,
        'armR.rx': { k: [[0, -.6]], o: [[.05, 1, .3]] }, 'armR.rz': -.28, 'fx.trail': .6 },
      note: 'Rides as if carried on a throne: upright, leaning back, chin high, the knees barely giving; the card floats ahead of his hip.' }),
    air: S => fin({ len: 2, loop: true, q: 'now', name: 'In the air (royal hang)',
      tr: { 'rider.crouch': { k: [[0, .25]], o: [[.04, 1, 0]] }, 'rider.py': { k: [[0, 1.4]], o: [[.4, 1, .25]] }, 'board.py': .8, 'torso.rx': -.1,
        'armL.rz': { k: [[0, .9]], o: [[.1, 1, 0]] }, 'armR.rz': { k: [[0, -.8]], o: [[.08, 1, .5]] }, 'armR.rx': -.4, 'head.rx': -.15,
        'board.rz': osc(.04, 1, .1), 'lift.py': osc(.3, 1, 0), 'demo.py': { k: [[0, 18]], o: [[2, 1, 0]] } },
      note: 'He hangs as if the air owes him: leaning back, arms opened like a king receiving, the card held out at his side.' }),
    land_heavy: S => { const L = 1.5, tr = seq([[0, { 'demo.py': 8 }],
        [.12, { 'rider.crouch': .7, 'torso.rx': .18, 'head.rx': .32, 'head.rz': .12, 'armL.rz': .35, 'armR.rz': -.35, 'lift.py': -2.2, 'board.rz': -.08, 'demo.py': 0, 'fx.glow': 1 }, 'i'],
        [.26, { 'head.rx': -.12, 'head.rz': -.1 }, 'o'], [.5, { 'rider.crouch': .25, 'torso.rx': 0, 'head.rx': .04, 'head.rz': .02, 'lift.py': .4, 'fx.glow': .3 }, 's'], [1, {}, 'e']]);
      addTo(tr, 'head.ry', L, shake(L, .08, 4, .2, .9));
      return fin({ name: 'Land, heavy (the crown jolts)', len: L, unit: 'beat', q: 'now', tr, ev: [[.12, 'land', 'heavy']],
        note: 'Stiff old bones: he barely bends, the skull drops and bounces back with a rattle, the crown jolting on his head.' }); },
    stun: S => fin({ len: 4, loop: true, q: 'now', name: 'Stunned (skull loose)',
      tr: { 'board.rx': osc(.3, 4, 0), 'board.rz': osc(.16, 3, .2), 'board.ry': osc(.14, 2, .5), 'lift.py': { k: [[0, -1.1]], o: [[.7, 4, 0, 1]] }, 'rider.crouch': { k: [[0, .6]], o: [[.08, 4, 0]] },
        'upper.rz': osc(.12, 3, .3), 'torso.rx': { k: [[0, .1]], o: [[.08, 4, .2]] }, 'head.rz': osc(.28, 4, 0), 'head.ry': osc(.3, 2, .2), 'head.rx': { k: [[0, .15]], o: [[.1, 8, 0]] },
        'armL.rz': { k: [[0, 1.2]], o: [[.5, 4, 0]] }, 'armR.rz': { k: [[0, -1]], o: [[.4, 4, .3]] }, 'held.px': osc(2, 2, 0), 'held.pz': osc(2, 2, .25), 'fx.dim': .3, 'fx.trail': -.4 },
      note: 'The skull lolls loose on the neck and rattles, the arms flail for balance, and the card where his hand was circles the stump while the card wobbles under him. He never falls.' })
  }
};
// every other shared move: when the back arm moves or the spine bends, the card and the head go with it
{ const S = Object.assign({}, M.STYLE0, def.style);
  for (const id of M.CAT) { if (def.clips[id]) continue; const L = M.LIB[id]; let b = null; try { b = L.gen(S, def); } catch (e) { b = null; } if (!b || !b.tr) continue;
    if (hasRot(b.tr, 'armR', .25) || hasRot(b.tr, 'torso', .15)) def.clips[id] = (S, base) => fin(base); } }
M.cast('vesh', def);
})(typeof window !== 'undefined' ? window : globalThis);
// ---------- Motion cast: Corvin, Gravekeeper (Starless Vault, Dark). DESIGN ONLY. Parts: card trail legs torso armL armR head.
// How he moves: still as a headstone, then a crow. He stands bolt upright in his long coat, leans on the lantern pole, and almost nothing
// moves, until the beak snaps round to one side as if somebody said his name. Bows and leans come from the ankles, stiff as a plank: he has
// no give in the knees and wants none. The lantern is his only flourish: it sways, it is raised to see you by, and it is lowered over the
// open plot. Polite, patient, faintly menacing. Map tempo 62/68/54: long stillness broken by sharp head ticks that land on the beat.
// Rig notes (seen on the sheets): the lantern pole is part of armR and runs from the card to above his hat; armR.rx > 0 tips the lantern
// forward toward you, armR.rz > 0 plants the foot of the pole toward the nose and swings the lantern back, armR.py lifts the whole pole.
// The shovel and the crow are fixed to his back and hat. His torso pivot is at his boots, so the coat is the whole body: here torso
// rotations carry head and arms with them (spine), and the shared moves' waist bends are halved into a stiff lean from the ankles.
(function (G) {
'use strict';
const M = G.DSMotion, { merge, osc, TAU, PI } = M;
const P = { torso: [0, 4, 0], armL: [4, 24, 0], armR: [-4, 24, 0], head: [0, 27, 0] };
const KIDS = ['head', 'armL', 'armR'];

// ---- helpers (this file only)
const seq = (list, keep) => { const ch = new Set(); for (const p of list) for (const c in p[1]) ch.add(c); const tr = {};
  for (const c of ch) { let v = 0; tr[c] = list.map((p, i) => { const last = i === list.length - 1;
    if (c in p[1]) v = p[1][c]; else if (last && !keep) v = 0; return [p[0], v, p[2] || 's']; }); } return tr; };
const bake = (L, f) => { const n = Math.max(24, Math.ceil(L * 24)), k = []; for (let i = 0; i <= n; i++) { const t = i / n; k.push([t, f(t), 'l']); } return k; };
const addTo = (tr, ch, L, f) => { const old = tr[ch]; tr[ch] = bake(L, t => (old == null ? 0 : M.at(old, t, 1)) + f(t)); };
const shake = (L, amp, perBeat, b0, b1, ph) => t => { const b = t * L; if (b <= b0 || b >= b1) return 0; return amp * Math.sin(PI * (b - b0) / (b1 - b0)) * Math.sin(TAU * (perBeat * (b - b0) + (ph || 0))); };
const rot = (rx, ry, rz, v) => { let [x, y, z] = v, c = Math.cos(rz), s = Math.sin(rz); [x, y] = [x * c - y * s, x * s + y * c];
  c = Math.cos(ry); s = Math.sin(ry); [x, z] = [x * c + z * s, -x * s + z * c]; c = Math.cos(rx); s = Math.sin(rx); [y, z] = [y * c - z * s, y * s + z * c]; return [x, y, z]; };
const keysOnly = (q, t) => typeof q === 'number' ? q : Array.isArray(q) ? M.keysAt(q, t) : q.env ? M.at(q, t, 1) : q.k ? M.keysAt(q.k, t) : 0;
const oscOf = q => (q && !Array.isArray(q) && typeof q === 'object' && !q.env && q.o) ? q.o : null;
const AXS = ['px', 'py', 'pz', 'rx', 'ry', 'rz'];
const maxAbs = (q) => { if (q == null) return 0; let m = 0; for (let i = 0; i <= 40; i++) m = Math.max(m, Math.abs(M.at(q, i / 40, 1))); return m; };
const hasRot = (tr, n, lim) => ['rx', 'ry', 'rz'].some(a => maxAbs(tr[n + '.' + a]) > lim);
const write = (tr, part, L, add) => { for (let k = 0; k < 6; k++) { const ch = part + '.' + AXS[k], own = tr[ch], o = oscOf(own); let any = false;
  const n = add.length - 1, keys = add.map((d, i) => { const t = i / n, v = (own == null ? 0 : (o ? keysOnly(own, t) : M.at(own, t, 1))) + d[k]; if (Math.abs(d[k]) > 1e-4) any = true; return [t, v, 'l']; });
  if (any) tr[ch] = o ? { k: keys, o } : keys; } };
// the coat carries the head and arms: a lean is the whole man tipping from the boots
const spine = c => { const tr = c.tr; if (!hasRot(tr, 'torso', .015)) return; const L = c.len || 2, n = Math.max(32, Math.ceil(L * 20)), adds = {}; KIDS.forEach(k => adds[k] = []);
  for (let i = 0; i <= n; i++) { const t = i / n, g = a => { const q = tr['torso.' + a]; return q == null ? 0 : M.at(q, t, 1); }, rx = g('rx'), ry = g('ry'), rz = g('rz');
    for (const k of KIDS) { const pp = a => { const q = tr[k + '.' + a]; return q == null ? 0 : M.at(q, t, 1); };
      const v = [P[k][0] + pp('px') - P.torso[0], P[k][1] + pp('py') - P.torso[1], P[k][2] + pp('pz') - P.torso[2]], w = rot(rx, ry, rz, v);
      adds[k].push([w[0] - v[0], w[1] - v[1], w[2] - v[2], rx, ry, rz]); } }
  for (const k of KIDS) write(tr, k, L, adds[k]); };
const fin = c => { c = Object.assign({}, c); c.tr = Object.assign({}, c.tr); spine(c); return c; };
// a shared move's waist bend becomes half as much lean from the ankles
const stiff = c => { c = Object.assign({}, c); c.tr = Object.assign({}, c.tr); for (const n of ['torso', 'upper']) for (const a of ['rx', 'rz']) { const q = c.tr[n + '.' + a]; if (q != null && (n === 'torso' || maxAbs(q) > .25)) c.tr[n + '.' + a] = bake(c.len || 2, t => .5 * M.at(q, t, 1)); } return fin(c); };
const B = (b, L) => b / L;
const circle = (b0, b1, R, L) => { const px = [[0, 0], [B(b0, L), 0]], pz = [[0, 0], [B(b0, L), 0]], ry = [[0, 0], [B(b0, L), 0]];
  for (let i = 1; i <= 32; i++) { const u = i / 32, th = TAU * M.EASE.s(u), t = B(b0 + (b1 - b0) * u, L); px.push([t, R * Math.sin(th), 'l']); pz.push([t, R * (1 - Math.cos(th)), 'l']); ry.push([t, -th, 'l']); }
  return { 'demo.px': px, 'demo.pz': pz, 'demo.ry': ry }; };
// a crow's head tick: hold, then snap to the new angle so it lands on beat b
const tick = (L, list) => { const k = [[0, list[0][1]]]; for (let i = 1; i < list.length; i++) { const [b, v] = list[i]; k.push([B(Math.max(0, b - .18), L), list[i - 1][1], 's'], [B(b, L), v, 'o']); } k.push([1, list[list.length - 1][1], 's']); return k; };

const LINE = "I keep a plot open. Not for you. Not yet.";
const def = {
  name: 'Corvin', about: 'Still as a headstone, then a crow: bolt upright in the long coat, leaning on the lantern pole, the beak snapping round on the beat as if someone said his name. Bows from the ankles, never from the knees.',
  style: { w: .62, snap: .72, float: .3, flair: .3, bounce: .15, lean: .35, tuck: .3, arms: 'tight', spin: 1, el: 'Dark', glow: 0xffc46a, accent: 0x4a4a58 },
  clips: {
    idle: S => fin({ len: 4, loop: true, q: 'bar', mood: true, name: 'Keeps the vigil',
      tr: { 'lift.py': osc(.5, 1, 0), 'lift.rx': osc(.015, 1, .25), 'rider.crouch': { k: [[0, .08]], o: [[-.03, 4, 0, 2]] }, 'torso.rz': { k: [[0, .035]], o: [[.006, 4, 0, 2]] },
        'head.ry': [[0, 0], [.2, 0], [.25, .3, 'o'], [.58, .3], [.625, -.16, 'o'], [.83, -.16], [.875, 0, 'o'], [1, 0]],
        'head.rz': [[0, 0], [.2, 0], [.25, .12, 'o'], [.58, .12], [.625, -.08, 'o'], [.83, -.08], [.875, 0, 'o'], [1, 0]],
        'armR.rz': osc(.02, 1, .3), 'armR.rx': { k: [[0, .06]], o: [[.025, 2, .1]] }, 'armL.rx': -.15, 'armL.rz': .05,
        'fx.glow': { k: [[0, .25]], o: [[-.2, 2, 0, 2]] } },
      note: 'Stands like a headstone, leaning a little on the lantern pole; the lantern sways and breathes every other beat. The beak ticks to one side on beat two, to the other on the and of three, like a crow listening.' }),
    fidget_a: S => { const L = 8, tr = seq([[0, {}],
        [B(1, L), { 'head.ry': -1.1, 'head.rz': -.15 }, 'o'],
        [B(2.5, L), { 'upper.ry': -.45, 'head.ry': -.8 }, 's'],
        [B(3, L), { 'armR.rx': .35, 'armR.rz': -.2, 'armR.py': 1.5, 'fx.glow': 1.2 }, 's'],
        [B(3.5, L), { 'head.rz': .3 }, 'o'], [B(4, L), { 'head.rz': -.22 }, 'o'], [B(5, L), { 'head.rz': 0, 'head.rx': .1 }, 's'],
        [B(6.5, L), { 'upper.ry': 0, 'head.ry': .15, 'head.rx': 0, 'armR.rx': 0, 'armR.rz': 0, 'armR.py': 0, 'fx.glow': .3 }, 's'],
        [B(7, L), { 'head.ry': -.55, 'head.rz': -.1 }, 'o'], [B(7.5, L), { 'head.ry': 0, 'head.rz': 0 }, 'o'], [1, {}, 's']]);
      return fin({ name: 'Somebody said his name', len: L, q: 'bar', tr, ev: [[B(1, L), 'glyph']],
        note: 'The beak snaps over his shoulder on the beat as if somebody said his name; his body follows slowly and he lifts the lantern toward the sound, cocking his head one way, then the other. Nobody. He turns back, and snaps round once more just to be sure.' }); },
    fidget_b: S => { const L = 8, tr = seq([[0, {}],
        [B(1, L), { 'head.rx': .45, 'armR.rx': .45 }, 's'],
        [B(2.5, L), { 'torso.rx': .16, 'head.rx': .5, 'armL.rx': -2.55, 'armL.rz': .3 }, 's'],
        [B(3.5, L), { 'torso.rx': .2, 'head.rx': .62, 'armL.rx': -2.4, 'fx.dim': .2 }, 's'],
        [B(5.5, L), { 'torso.rx': .2, 'head.rx': .6 }, 's'],
        [B(6, L), { 'torso.rx': 0, 'head.rx': -.05, 'armL.rx': -.55, 'armL.rz': .1, 'armR.rx': 0, 'fx.dim': 0 }, 'o'],
        [B(6.5, L), { 'armL.rx': -.3 }, 's'], [B(6.75, L), { 'armL.rx': -.55 }, 's'], [B(7, L), { 'armL.rx': -.2, 'head.ry': .3 }, 'o'], [1, {}, 's']]);
      return fin({ name: 'Tips his hat to the open plot', len: L, q: 'bar', tr,
        note: 'He looks down at the grave-marker card and holds the lantern out over it, bows stiffly from the ankles and tips his hat. A moment of silence while the lantern dims; then he straightens with a snap, tugs his coat twice, and ticks his beak back to you.' }); },
    taunt: S => { const L = 2, tr = seq([[0, {}], [B(.4, L), { 'armL.rx': -1.5, 'armL.rz': .2, 'head.rz': .25, 'head.ry': .2 }, 'o'],
        [B(.9, L), { 'armL.rx': -1.78, 'head.rz': -.2 }, 'o'], [B(1.3, L), { 'armL.rx': -1.3 }, 's'], [B(1.6, L), { 'armL.rx': -.4, 'head.rx': .25, 'head.rz': 0, 'head.ry': .1 }, 's'], [1, {}, 's']]);
      return fin({ name: 'Measured for a plot', len: L, q: 'beat', tr, ev: [[B(.4, L), 'taunt']],
        note: 'He holds a gloved hand up at arm\'s length and sizes you up from hat to boots, the beak cocked one way and then the other, then gives one slow nod. You will fit.' }); },
    signature: S => { const L = 3, tr = merge(seq([[0, { 'torso.rx': .06 }],
        [.1, { 'armR.rz': .4, 'torso.rz': -.12, 'torso.rx': .1, 'head.rx': .2, 'rider.crouch': .6, 'fx.glow': .8 }, 'o'],
        [.25, { 'rider.py': 5, 'board.py': 3.5, 'demo.py': 16, 'torso.rz': -.2, 'armR.rz': .1, 'armL.rz': 1.3, 'armL.rx': -.3, 'rider.crouch': .4, 'head.rx': 0, 'fx.trail': 1.5 }, 'o'],
        [.45, { 'rider.py': 7.5, 'board.py': 5, 'demo.py': 30, 'torso.rz': 0, 'torso.rx': -.08, 'armL.rz': 2, 'armL.rx': 0, 'armR.rz': -1.05, 'head.rx': -.3, 'fx.glow': 2, 'fx.trail': 2 }, 'o'],
        [.6, { 'rider.py': 7.8, 'board.py': 5.2, 'demo.py': 31, 'armL.rz': 2.05, 'armR.rz': -1.1, 'head.rx': -.25 }, 's'],
        [.7, { 'rider.py': 5, 'board.py': 3.5, 'demo.py': 22, 'armL.rz': .3, 'armL.rx': -.6, 'armR.rz': -.1, 'rider.crouch': .7, 'torso.rx': .12, 'head.rx': .3, 'fx.glow': 1 }, 's'],
        [.86, { 'rider.py': 0, 'board.py': 0, 'demo.py': 0, 'lift.py': -1.6, 'rider.crouch': .9, 'torso.rx': .1, 'head.rx': .15, 'armL.rz': .1, 'armL.rx': -.2, 'fx.trail': .5 }, 'i'],
        [1, {}, 'b']]),
        { 'board.rz': [[0, 0], [.15, 0], [.72, TAU, 's'], [1, TAU]], 'head.ry': tick(L, [[0, 0], [1.4, .35], [1.9, -.3], [2.4, 0]]) });
      return fin({ name: 'The Lantern Boneless (signature)', len: L, unit: 'sim', q: 'now', grp: 'Specials', tr,
        ev: [[.1, 'pop'], [.12, 'trick', 'The Lantern Boneless'], [.45, 'glyph'], [.86, 'land', 'special']],
        note: 'He plants the foot of the lantern pole and vaults off it, the card wrapping end over end round his boots underneath him. At the top he hangs like a crow with the coat and the lantern flung wide, the beak ticking left and right, then folds and drops straight down onto the card like a dropped stone.' }); },
    story_entrance: S => { const L = 20, tr = merge(seq([[0, { 'torso.rx': .12, 'head.rx': .5, 'armR.rx': -.2, 'fx.dim': .5, 'fx.glow': 1 }],
        [B(4, L), {}, 's'],
        [B(5.5, L), { 'armR.rx': .3, 'armR.py': 1.5, 'fx.glow': 1.6 }, 's'],
        [B(6.5, L), { 'torso.rx': 0, 'head.rx': -.05, 'fx.dim': 0 }, 'o'],
        [B(7.5, L), { 'armR.rx': .38, 'armR.py': 1, 'fx.glow': .8 }, 's'],
        [B(11, L), { 'armR.rx': .3, 'armR.py': .5 }, 's'],
        [B(12.5, L), { 'armR.rx': .5, 'armR.rz': -.2, 'armR.py': 2, 'fx.glow': 1.4 }, 's'],
        [B(13.5, L), { 'armL.rx': -.75, 'armL.rz': -.3, 'head.rx': .35 }, 's'],
        [B(14.5, L), { 'armL.rx': -1.6, 'armL.rz': .1, 'head.rx': 0 }, 'o'],
        [B(15.5, L), { 'armL.rx': -.3, 'armL.rz': 0, 'armR.rx': .55, 'armR.rz': 0, 'armR.py': 0, 'torso.rx': .1, 'head.rx': .3, 'fx.glow': .6 }, 's'],
        [B(16, L), { 'armR.rx': -.1, 'armR.rz': -.35, 'armR.py': 2.5, 'torso.rx': -.03, 'head.rx': -.35, 'fx.glow': 2 }, 'b'],
        [B(17, L), { 'armR.rx': .1, 'armR.rz': -.2, 'armR.py': 1.5, 'head.rx': -.2, 'fx.glow': .8 }, 's'],
        [B(18, L), { 'armL.rx': -2.55, 'armL.rz': .3, 'head.rx': .3, 'torso.rx': .1 }, 's'],
        [B(19, L), { 'armL.rx': -.4, 'armL.rz': .05, 'head.rx': 0, 'torso.rx': 0 }, 's'],
        [1, {}, 's']]),
        circle(7, 11, 16, L),
        { 'head.ry': tick(L, [[0, 0], [8, .45], [9, -.35], [10, .5], [11, 0], [11.5, .15], [16, 0]]), 'head.rz': tick(L, [[0, 0], [11.5, .22], [14.5, -.18], [16, 0]]) });
      addTo(tr, 'armL.ry', L, shake(L, .3, 2, 14.5, 15.5));
      return fin({ name: 'The lantern comes first', len: L, q: 'bar', mouthOpen: 4, tr, line: LINE,
        ev: [[B(3, L), 'mouth_rise'], [B(4, L), 'mouth_open'], [B(6.5, L), 'mouth_out'], [B(13.5, L), 'glyph'], [B(16, L), 'summon', 'Hollow Shade']],
        note: 'Out of the beak mask the lantern comes first, then the bowed hat, and his head comes up with a snap. He rides one slow circle with the lantern held out, the beak ticking to each side on the beat as if counting graves. Facing you, he cocks his head, raises the lantern to see you by, points down at the open plot and lifts one finger: not yet. He lowers the lantern over the card and the Hollow Shade rises out of its light on the beat. He tips his hat.' }); },
    select_pose: S => fin({ len: 8, loop: true, q: 'bar', name: 'Picked: lantern raised',
      tr: { 'lift.py': osc(.8, 2, 0), 'rider.crouch': { k: [[0, .08]], o: [[-.03, 8, 0, 2]] }, 'upper.ry': { k: [[0, .3]], o: [[.03, 1, 0]] },
        'armR.rx': { k: [[0, .3]], o: [[.03, 2, .2]] }, 'armR.rz': { k: [[0, -.15]], o: [[.02, 2, 0]] }, 'armR.py': 1.2, 'armL.rx': -.9, 'armL.rz': -.45,
        'head.ry': [[0, .35], [.45, .35], [.5, .05, 'o'], [.95, .05], [1, .35, 'o']], 'head.rz': { k: [[0, .12]], o: [[.05, 2, .3]] },
        'fx.glow': { k: [[0, .6]], o: [[-.4, 4, 0, 2]] } },
      note: 'Three-quarter to you, the lantern raised forward to see you by, a gloved hand at his lapel, the beak cocked and ticking away and back every bar.' }),
    summon_in: S => fin({ len: 2, q: 'beat', name: 'Lantern call',
      tr: seq([[0, {}], [.2, { 'armR.rx': .5, 'torso.rx': .1, 'head.rx': .35 }, 's'],
        [.45, { 'armR.rx': -.15, 'armR.rz': -.3, 'armR.py': 2, 'torso.rx': -.03, 'head.rx': -.3, 'fx.glow': 2 }, 'b'],
        [.7, { 'armR.rx': -.1, 'armR.rz': -.25, 'armR.py': 1.8, 'head.rx': -.2, 'fx.glow': 1 }, 's'], [1, {}, 's']]),
      ev: [[.45, 'summon']], note: 'He swings the lantern low over the card as if over a grave, then raises it on the beat: the summon climbs out of the light.' }),
    victory: S => { const L = 8, tr = merge(seq([[0, {}], [.1, { 'head.ry': -.4 }, 'o'],
        [.22, { 'torso.rx': .2, 'head.rx': .5, 'head.ry': 0, 'armL.rx': -2.5, 'armL.rz': .3 }, 's'],
        [.4, { 'torso.rx': -.04, 'head.rx': -.25, 'armL.rx': -.3, 'armL.rz': .1, 'armR.py': 2.5, 'armR.rz': -.35, 'armR.rx': .1, 'lift.py': 3, 'fx.glow': 2 }, 'o'],
        [.7, { 'lift.py': 3.5, 'head.rx': -.1, 'head.rz': .2, 'fx.glow': 1.2 }, 's'],
        [.9, { 'armR.py': .5, 'armR.rz': -.05, 'lift.py': 1, 'head.rz': 0 }, 's'], [1, {}, 's']]),
        { 'demo.ry': [[0, 0], [.4, 0], [.8, TAU, 's'], [1, TAU]] });
      return fin({ name: 'Victory: another for the plot', len: L, q: 'bar', tr, ev: [[.4, 'victory']],
        note: 'A tick of the beak toward the fallen, a stiff bow and a tip of the hat, then the lantern raised high in salute while he turns once, slowly, on the beat.' }); },
    defeat: S => { const L = 8, tr = seq([[0, {}],
        [.08, { 'torso.rx': -.22, 'head.rx': -.3, 'head.ry': .3, 'board.rx': .2, 'lift.px': -2, 'armR.rz': -.3, 'fx.dim': .3 }, 'o'],
        [.3, { 'rider.crouch': 1.2, 'torso.rx': .22, 'head.rx': .5, 'head.ry': 0, 'armR.rx': -.12, 'armR.rz': .05, 'armL.rx': -.4, 'board.rx': -.06, 'lift.px': 0, 'lift.py': -4, 'fx.dim': .5, 'fx.trail': -1 }, 's'],
        [.5, { 'armL.rx': -2.5, 'armL.rz': .3, 'head.rx': .6, 'fx.dim': .6 }, 's'],
        [.65, { 'armL.rx': -2.45, 'lift.py': -5.5 }, 's'],
        [.8, { 'armL.rx': -.5, 'armL.rz': .05, 'head.rx': .7, 'torso.rx': .2, 'lift.py': -7, 'lift.rz': .05, 'fx.dim': .8 }, 's'],
        [1, { 'lift.py': -7.5, 'fx.dim': .82 }, 's']], true);
      return fin({ name: 'Defeat: not yet', len: L, q: 'bar', tr, ev: [[.05, 'ko'], [.1, 'defeat']],
        note: 'Knocked stiffly back, he sinks with the card and leans his weight on the lantern pole like a man at a graveside. He tips his hat to himself as the lantern dims, and bows his head. He stays on the card.' }); },
    meet_talk: S => fin({ len: 4, loop: true, q: 'bar', name: 'Speaks low',
      tr: { 'lift.py': osc(.5, 1, 0), 'rider.crouch': { k: [[0, .08]], o: [[-.03, 4, 0, 2]] }, 'armL.rx': { k: [[0, -1.15]], o: [[-.12, 4, 0, 2]] }, 'armL.rz': .12,
        'head.ry': [[0, .1], [.45, .1], [.5, -.15, 'o'], [.95, -.15], [1, .1, 'o']], 'head.rz': osc(.12, 2, .2), 'head.rx': osc(-.04, 4, .1, 2),
        'armR.rz': osc(.02, 1, .3), 'armR.rx': .08 },
      note: 'He talks the way he stands: still, one gloved finger raised and tapping the air on each beat, the beak cocking from side to side.' }),
    hit_heavy: S => { const L = 1.5, tr = seq([[0, {}],
        [.1, { 'torso.rx': -.28, 'head.rx': -.4, 'head.ry': .3, 'armR.rz': -.4, 'armL.rz': .9, 'board.rx': .35, 'board.ry': .3, 'lift.px': -2.5, 'fx.dim': .45 }, 'o'],
        [.35, { 'torso.rx': .1, 'head.rx': .1, 'head.ry': -.1, 'armR.rz': .25, 'armL.rz': .2, 'board.rx': -.15, 'board.ry': -.1, 'lift.px': 0, 'fx.dim': .2 }, 's'],
        [.55, { 'torso.rx': -.03, 'armR.rz': -.1, 'board.rx': .04 }, 's'], [.78, { 'armL.rx': -.55, 'armR.rz': .03 }, 's'], [1, {}, 'e']]);
      return fin({ name: 'Hit, heavy (rocks like a plank)', len: L, q: 'now', add: true, tr, ev: [[.05, 'hit', 'heavy']],
        note: 'He rocks back stiff as a plank from the boots, the lantern swinging wildly on its pole, then rights himself and tugs his coat straight as if nothing happened.' }); },
    cruise: S => fin({ len: 2, loop: true, q: 'beat', mood: true, name: 'Cruise (the hearse)',
      tr: { 'lift.py': osc(.5, 1, 0), 'lift.rx': osc(.015, 1, .25), 'rider.crouch': { k: [[0, .1]], o: [[-.03, 2, 0, 2]] }, 'torso.rz': .03,
        'armR.rx': { k: [[0, .25]], o: [[.04, 1, 0]] }, 'armR.rz': osc(.03, 1, .25), 'armL.rx': -.2,
        'head.ry': [[0, .12], [.4, .12], [.5, -.1, 'o'], [.9, -.1], [1, .12, 'o']], 'fx.trail': .4 },
      note: 'Rides like a hearse: bolt upright, the lantern held out ahead and swinging, the beak ticking from side to side on the beat.' }),
    land_heavy: S => { const L = 1.5, tr = seq([[0, { 'demo.py': 8 }],
        [.12, { 'torso.rx': .1, 'rider.crouch': .5, 'head.rx': .28, 'armR.rz': -.25, 'lift.py': -2.4, 'board.rz': -.1, 'demo.py': 0, 'fx.glow': 1 }, 'i'],
        [.3, { 'head.rx': -.15, 'armR.rz': .2, 'torso.rx': 0, 'rider.crouch': .1 }, 'o'], [.55, { 'armR.rz': -.08, 'head.rx': 0, 'lift.py': .3, 'fx.glow': .2 }, 's'], [1, {}, 'e']]);
      return fin({ name: 'Land, heavy (dropped like a coffin)', len: L, unit: 'beat', q: 'now', tr, ev: [[.12, 'land', 'heavy']],
        note: 'Straight-legged and stiff: he comes down like a dropped coffin, no give in the knees, the beak snaps up and the lantern swings on after him.' }); },
    bail: S => fin({ len: 1.5, unit: 'sim', q: 'now', name: 'Bail (rides it out stiff)',
      tr: seq([[0, {}], [.15, { 'board.rx': .9, 'board.ry': .6, 'lift.rx': .15, 'torso.rx': .12, 'armR.rz': -.5, 'armL.rz': 1.2, 'head.rx': .3, 'head.ry': .4, 'lift.py': -2, 'fx.dim': .4 }, 'o'],
        [.45, { 'board.rx': -.5, 'board.ry': -.3, 'lift.rx': -.1, 'torso.rx': -.06, 'armR.rz': .3, 'armL.rz': .5, 'head.rx': .1, 'head.ry': -.3, 'lift.py': -1.5, 'fx.dim': .3 }, 's'],
        [.75, { 'board.rx': .15, 'board.ry': 0, 'lift.rx': 0, 'torso.rx': 0, 'armR.rz': -.1, 'armL.rz': .1, 'armL.rx': -.5, 'head.ry': 0, 'head.rx': 0, 'lift.py': 0, 'fx.dim': .1 }, 's'], [1, {}, 'e']]),
      ev: [[.1, 'hit', 'bail']], note: 'The card bucks and spins out under him; he stays upright as a post, the lantern flung out and swinging back, and tugs his coat straight as Flow resets.' }),
    look_back: S => ({ len: 2, q: 'beat', add: true, name: 'Look back (crow snap)',
      tr: seq([[0, {}], [.1, { 'head.ry': -1.15, 'head.rz': -.1 }, 'o'], [.3, { 'head.rz': .2 }, 'o'], [.45, { 'upper.ry': -.18 }, 's'], [.7, { 'head.ry': -1.1 }, 's'], [.78, { 'head.ry': 0, 'head.rz': 0, 'upper.ry': 0 }, 'o'], [1, {}, 's']]),
      note: 'The beak snaps over the shoulder like a crow and holds there, cocked; the body barely follows. Then it snaps back.' }),
    stun: S => fin({ len: 4, loop: true, q: 'now', name: 'Stunned (the lantern swings)',
      tr: { 'board.rx': osc(.3, 4, 0), 'board.rz': osc(.16, 3, .2), 'board.ry': osc(.14, 2, .5), 'lift.py': { k: [[0, -1.1]], o: [[.7, 4, 0, 1]] }, 'rider.crouch': { k: [[0, .5]] },
        'torso.rx': osc(.06, 4, .1), 'torso.rz': osc(.06, 3, .3), 'armR.rz': osc(.3, 2, 0), 'armR.rx': osc(.2, 2, .25), 'armL.rz': { k: [[0, .9]], o: [[.4, 4, 0]] },
        'head.rz': osc(.3, 4, 0), 'head.ry': osc(.35, 2, .2), 'fx.dim': .3, 'fx.trail': -.4 },
      note: 'The card wobbles under him and the lantern swings in great arcs on its pole; he keeps his feet, the beak lolling like a dazed crow. He never falls.' })
  }
};
// every other shared move: a waist bend becomes a stiff lean from the ankles, and the head and arms go with it
{ const S = Object.assign({}, M.STYLE0, def.style);
  for (const id of M.CAT) { if (def.clips[id]) continue; const L = M.LIB[id]; let b = null; try { b = L.gen(S, def); } catch (e) { b = null; } if (!b || !b.tr) continue;
    if (hasRot(b.tr, 'torso', .12) || hasRot(b.tr, 'upper', .25)) def.clips[id] = (S, base) => stiff(base); } }
M.cast('corvin', def);
})(typeof window !== 'undefined' ? window : globalThis);
// ---------- Motion cast: Gloam, the Star Eater (SECRET duelist, Starless Vault, Dark). DESIGN ONLY.
// Parts: card trail legs torso armL armR pet head ringA wingL wingR hindL hindR. armL/armR each hold an upper and a lower arm; pet is the black star.
// How it moves: weightless and patient. It does not ride the card so much as hang over it on slow wingbeats, one beat to a stroke, the hind
// wings a hair behind the fore wings. Every so often it shivers into a fast moth flutter. It never lets go of the black star (the last one,
// saved), cradled in front of its chest, and the crown of dead stars turns over its head. It lands like a moth: wings flared, no weight at all.
// Map tempo 62/68/54: the wings keep the beat; everything else drifts.
// Rig notes (seen on the sheets): wingL.ry > 0 folds a fore wing back behind the body, < 0 wraps it forward round the front; wingL.rz > 0
// raises it, < 0 lowers it (R mirrors with the signs flipped; hind wings the same). The star is a sibling of the arms, so every clip here
// carries it between the two arms (carry) unless the clip floats it free, and torso rotations carry head, arms, wings, star and crown (spine).
(function (G) {
'use strict';
const M = G.DSMotion, { merge, osc, TAU, PI } = M;
const P = { torso: [0, 17, 0], armL: [4.6, 27, 0], armR: [-4.6, 27, 0], pet: [0, 24.6, 7.4], head: [0, 31, 0], ringA: [0, 42, 0],
  wingL: [2.4, 29, -3.2], wingR: [-2.4, 29, -3.2], hindL: [2.2, 23, -3.4], hindR: [-2.2, 23, -3.4] };
const KIDS = ['head', 'armL', 'armR', 'pet', 'ringA', 'wingL', 'wingR', 'hindL', 'hindR'];

// ---- helpers (this file only)
const seq = (list, keep) => { const ch = new Set(); for (const p of list) for (const c in p[1]) ch.add(c); const tr = {};
  for (const c of ch) { let v = 0; tr[c] = list.map((p, i) => { const last = i === list.length - 1;
    if (c in p[1]) v = p[1][c]; else if (last && !keep) v = 0; return [p[0], v, p[2] || 's']; }); } return tr; };
const bake = (L, f) => { const n = Math.max(24, Math.ceil(L * 24)), k = []; for (let i = 0; i <= n; i++) { const t = i / n; k.push([t, f(t), 'l']); } return k; };
const addTo = (tr, ch, L, f) => { const old = tr[ch]; tr[ch] = bake(L, t => (old == null ? 0 : M.at(old, t, 1)) + f(t)); };
const shake = (L, amp, perBeat, b0, b1, ph) => t => { const b = t * L; if (b <= b0 || b >= b1) return 0; return amp * Math.sin(PI * (b - b0) / (b1 - b0)) * Math.sin(TAU * (perBeat * (b - b0) + (ph || 0))); };
const rot = (rx, ry, rz, v) => { let [x, y, z] = v, c = Math.cos(rz), s = Math.sin(rz); [x, y] = [x * c - y * s, x * s + y * c];
  c = Math.cos(ry); s = Math.sin(ry); [x, z] = [x * c + z * s, -x * s + z * c]; c = Math.cos(rx); s = Math.sin(rx); [y, z] = [y * c - z * s, y * s + z * c]; return [x, y, z]; };
const keysOnly = (q, t) => typeof q === 'number' ? q : Array.isArray(q) ? M.keysAt(q, t) : q.env ? M.at(q, t, 1) : q.k ? M.keysAt(q.k, t) : 0;
const oscOf = q => (q && !Array.isArray(q) && typeof q === 'object' && !q.env && q.o) ? q.o : null;
const AXS = ['px', 'py', 'pz', 'rx', 'ry', 'rz'];
const hasRot = (tr, n, lim) => ['rx', 'ry', 'rz'].some(a => { const q = tr[n + '.' + a]; if (q == null) return false; for (let i = 0; i <= 40; i++) if (Math.abs(M.at(q, i / 40, 1)) > lim) return true; return false; });
const write = (tr, part, L, add) => { for (let k = 0; k < 6; k++) { const ch = part + '.' + AXS[k], own = tr[ch], o = oscOf(own); let any = false;
  const n = add.length - 1, keys = add.map((d, i) => { const t = i / n, v = (own == null ? 0 : (o ? keysOnly(own, t) : M.at(own, t, 1))) + d[k]; if (Math.abs(d[k]) > 1e-4) any = true; return [t, v, 'l']; });
  if (any) tr[ch] = o ? { k: keys, o } : keys; } };
// the star rides between the two pairs of hands: the average of where each arm would carry it, a hair late
const carry = (c, lag, rk) => { const tr = c.tr; if (!hasRot(tr, 'armL', .02) && !hasRot(tr, 'armR', .02)) return; const L = c.len || 2, n = Math.max(32, Math.ceil(L * 20)), lg = (lag == null ? .08 : lag) / L, add = [];
  for (let i = 0; i <= n; i++) { const t0 = i / n; let ts = t0 - (c.loop ? lg : lg * Math.min(1, (1 - t0) / (3 * lg || 1))); ts = c.loop ? ((ts % 1) + 1) % 1 : Math.max(0, ts); const d = [0, 0, 0, 0, 0, 0];
    for (const a of ['armL', 'armR']) { const g = x => { const q = tr[a + '.' + x]; return q == null ? 0 : M.at(q, ts, 1); }, rx = g('rx'), ry = g('ry'), rz = g('rz');
      const v = P.pet.map((x, j) => x - P[a][j]), w = rot(rx, ry, rz, v); for (let j = 0; j < 3; j++) d[j] += .5 * (w[j] - v[j]); d[3] += .5 * rx * rk; d[4] += .5 * ry * rk; d[5] += .5 * rz * rk; }
    add.push(d); }
  write(tr, 'pet', L, add); };
const spine = c => { const tr = c.tr; if (!hasRot(tr, 'torso', .015)) return; const L = c.len || 2, n = Math.max(32, Math.ceil(L * 20)), adds = {}; KIDS.forEach(k => adds[k] = []);
  for (let i = 0; i <= n; i++) { const t = i / n, g = a => { const q = tr['torso.' + a]; return q == null ? 0 : M.at(q, t, 1); }, rx = g('rx'), ry = g('ry'), rz = g('rz');
    for (const k of KIDS) { const pp = a => { const q = tr[k + '.' + a]; return q == null ? 0 : M.at(q, t, 1); };
      const v = [P[k][0] + pp('px') - P.torso[0], P[k][1] + pp('py') - P.torso[1], P[k][2] + pp('pz') - P.torso[2]], w = rot(rx, ry, rz, v);
      adds[k].push([w[0] - v[0], w[1] - v[1], w[2] - v[2], rx, ry, rz]); } }
  for (const k of KIDS) write(tr, k, L, adds[k]); };
const fin = (c, free) => { c = Object.assign({}, c); c.tr = Object.assign({}, c.tr); if (!free) carry(c, .08, .3); spine(c); return c; };
const B = (b, L) => b / L;
const circle = (b0, b1, R, L) => { const px = [[0, 0], [B(b0, L), 0]], pz = [[0, 0], [B(b0, L), 0]], ry = [[0, 0], [B(b0, L), 0]];
  for (let i = 1; i <= 32; i++) { const u = i / 32, th = TAU * M.EASE.s(u), t = B(b0 + (b1 - b0) * u, L); px.push([t, R * Math.sin(th), 'l']); pz.push([t, R * (1 - Math.cos(th)), 'l']); ry.push([t, -th, 'l']); }
  return { 'demo.px': px, 'demo.pz': pz, 'demo.ry': ry }; };
// the four wings as one pose: fore rz/ry, hind rz/ry (hind default a little less), the right side mirrored
const wp = (rz, ry, hz, hy) => { hz = hz == null ? rz * .8 : hz; hy = hy == null ? ry * .9 : hy;
  return { 'wingL.rz': rz, 'wingR.rz': -rz, 'wingL.ry': ry, 'wingR.ry': -ry, 'hindL.rz': hz, 'hindR.rz': -hz, 'hindL.ry': hy, 'hindR.ry': -hy }; };
// wingbeats for a loop: whole cycles, hind wings lagging the fore wings
const beats = (amp, cyc, ry) => ({ 'wingL.rz': { o: [[amp, cyc, 0]] }, 'wingR.rz': { o: [[-amp, cyc, 0]] }, 'hindL.rz': { o: [[amp * .75, cyc, .08]] }, 'hindR.rz': { o: [[-amp * .75, cyc, .08]] },
  'wingL.ry': { o: [[ry || 0, cyc, .25]] }, 'wingR.ry': { o: [[-(ry || 0), cyc, .25]] } });
const still = (rz, ry, hz, hy) => { const p = wp(rz, ry, hz, hy), o = {}; for (const c in p) o[c] = { k: [[0, p[c]]] }; return o; };
// wingbeats inside a window of a one-shot (b0..b1 in beats, perBeat strokes a beat)
const flap = (tr, L, amp, perBeat, b0, b1) => { addTo(tr, 'wingL.rz', L, shake(L, amp, perBeat, b0, b1)); addTo(tr, 'wingR.rz', L, shake(L, -amp, perBeat, b0, b1));
  addTo(tr, 'hindL.rz', L, shake(L, amp * .75, perBeat, b0, b1, -.08)); addTo(tr, 'hindR.rz', L, shake(L, -amp * .75, perBeat, b0, b1, -.08)); };

const LINE = 'One star left. I was saving it. You will do instead.';
const def = {
  name: 'Gloam', about: 'Weightless and patient: hangs over the card on slow wingbeats, one stroke a beat, and now and then shivers into a moth flutter. The black star never leaves its arms; the crown of dead stars always turns.',
  style: { w: .25, snap: .25, float: .95, flair: .7, bounce: .3, lean: .6, tuck: .4, arms: 'tight', spin: -1, el: 'Dark', glow: 0xb8c8ff, accent: 0x2a2440 },
  clips: {
    idle: S => fin({ len: 4, loop: true, q: 'bar', mood: true, name: 'Hangs in the dark',
      tr: merge(still(.06, -.05), beats(.2, 4, .07), { 'lift.py': { k: [[0, 1]], o: [[1.2, 1, 0], [-.35, 4, 0, 2]] }, 'lift.rx': osc(.03, 1, .25), 'lift.rz': osc(.02, 2, .1),
        'rider.crouch': { k: [[0, .1]], o: [[-.05, 4, 0, 2]] }, 'torso.rx': osc(.025, 4, .15, 2), 'head.rx': osc(.04, 4, .1), 'head.ry': osc(.15, 1, 0), 'head.rz': osc(.07, 1, .4),
        'armL.rx': osc(-.05, 2, 0), 'armR.rx': osc(-.05, 2, 0), 'pet.s': osc(.06, 4, 0), 'ringA.py': osc(.6, 2, 0), 'ringA.rz': osc(.05, 1, .2), 'fx.glow': { k: [[0, .25]], o: [[-.22, 4, 0, 2]] } }),
      note: 'It hangs over the card on one slow wingbeat a beat, the hind wings a hair behind, rising a little on every stroke. The black star breathes in its arms, the crown of dead stars bobs and turns, the head tilts as if listening.' }),
    fidget_a: S => { const L = 8, tr = seq([[0, {}],
        [B(1.5, L), Object.assign(wp(.35, -.15), { 'head.rx': -.5 }), 's'],
        [B(3, L), { 'armL.rx': -2.5, 'armL.rz': .25, 'armR.rx': -2.5, 'armR.rz': -.25, 'torso.rx': -.12, 'rider.py': 1.8, 'rider.crouch': -.2, 'pet.py': 1, 'pet.pz': .5, 'head.rx': -.6, 'fx.glow': .8 }, 's'],
        [B(5, L), { 'armL.rx': -2.6, 'armR.rx': -2.6, 'rider.py': 2.2, 'head.rx': -.62 }, 's'],
        [B(6.3, L), Object.assign(wp(.05, .3), { 'armL.rx': -.1, 'armL.rz': 0, 'armR.rx': -.1, 'armR.rz': 0, 'torso.rx': .06, 'rider.py': 0, 'rider.crouch': .15, 'pet.py': 0, 'pet.pz': 0, 'head.rx': .38, 'fx.glow': .3 }), 's'],
        [B(7.2, L), Object.assign(wp(0, .1), { 'head.rx': .3 }), 's'], [1, {}, 's']]);
      flap(tr, L, .07, 4, 3, 5);
      addTo(tr, 'armL.rx', L, shake(L, .07, 2, 3, 5)); addTo(tr, 'armR.rx', L, shake(L, .07, 2, 3, 5, .5));
      return fin({ name: 'Reaches up at the sky', len: L, q: 'bar', tr, ev: [[B(3, L), 'glyph']],
        note: 'Wings raised and still, it lets the black star hang in the air on its own and reaches all four arms up at the empty sky, grasping and trembling. Nothing comes down. It gathers the star back to its chest and looks down at it.' }, true); },
    fidget_b: S => { const L = 8, step = TAU / 7, ring = [[0, 0], [B(.8, L), 0]];
      for (let i = 1; i <= 7; i++) { const b = .5 + i * .5; ring.push([B(b - .2, L), (i - 1) * step, 's'], [B(b, L), i * step, 'o']); } ring.push([1, TAU]);
      const tr = merge(seq([[0, {}], [B(.8, L), { 'head.rx': -.42, 'torso.rx': -.06 }, 's'], [B(4, L), { 'head.rx': -.42 }, 's'],
        [B(4.8, L), Object.assign(wp(.05, -.45), { 'head.rx': .4, 'torso.rx': .1, 'armL.rx': -.45, 'armR.rx': -.45, 'fx.glow': 1 }), 's'],
        [B(6, L), { 'head.rx': .35, 'fx.glow': .6 }, 's'], [1, {}, 's']]), { 'ringA.ry': ring });
      addTo(tr, 'head.rx', L, shake(L, .06, 2, 1, 4)); addTo(tr, 'head.rz', L, shake(L, .08, 1, 1, 4, .25));
      return fin({ name: 'Counts the crown', len: L, q: 'bar', tr,
        note: 'Head tipped back, it counts the seven dead stars of its crown, the crown clicking round one star on every half beat while the head nods along. Then it looks down at the last star, the one in its arms, and folds its wings round it.' }); },
    taunt: S => { const L = 2, tr = seq([[0, {}], [B(.5, L), wp(-.1, .7), 'i'],
        [B(.75, L), Object.assign(wp(.3, -.45, .25, -.6), { 'torso.rx': .12, 'head.rx': .12, 'armL.rx': -.4, 'armR.rx': -.4, 'fx.glow': 1.5 }), 'b'],
        [B(1.5, L), Object.assign(wp(.25, -.4, .2, -.55), { 'fx.glow': .8 }), 's'], [1, {}, 's']]);
      flap(tr, L, .06, 4, .8, 1.6);
      return fin({ name: 'Eyespot display', len: L, q: 'beat', tr, ev: [[B(.75, L), 'taunt']],
        note: 'Wings snap back, then flare forward and wide so the eyespots on the hind wings stare at you, the whole moth shivering as it leans in with the star held out.' }); },
    signature: S => { const L = 3, tr = merge(seq([[0, Object.assign(wp(0, .6), { 'rider.crouch': .5 })],
        [B(.3, L), Object.assign(wp(-.45, -.1), { 'rider.py': 4, 'rider.crouch': -.2, 'demo.py': 10, 'fx.glow': 1 }), 'o'],
        [B(.6, L), Object.assign(wp(.45, .05), { 'rider.py': 6, 'demo.py': 18 }), 's'],
        [B(.9, L), Object.assign(wp(-.4, -.1), { 'rider.py': 6, 'board.py': 4.5, 'demo.py': 30, 'armL.rx': -1.2, 'armR.rx': -1.2 }), 'o'],
        [B(1.35, L), Object.assign(wp(.3, -.2), { 'rider.py': 6.5, 'board.py': 5, 'demo.py': 34, 'armL.rx': -2.35, 'armL.rz': .2, 'armR.rx': -2.35, 'armR.rz': -.2, 'head.rx': -.4, 'pet.py': 15.4, 'pet.pz': -7.4, 'pet.s': .2, 'fx.glow': 2, 'fx.trail': 2 }), 's'],
        [B(1.9, L), Object.assign(wp(.28, -.2), { 'rider.py': 6.5, 'demo.py': 33, 'pet.py': 15.4, 'pet.pz': -7.4 }), 's'],
        [B(2.2, L), Object.assign(wp(-.1, .55), { 'rider.py': 5, 'board.py': 3.5, 'demo.py': 16, 'armL.rx': -.2, 'armL.rz': 0, 'armR.rx': -.2, 'armR.rz': 0, 'head.rx': .2, 'pet.py': 0, 'pet.pz': 0, 'pet.s': 0, 'fx.glow': 1, 'fx.trail': 1 }), 's'],
        [B(2.55, L), Object.assign(wp(.4, -.35), { 'rider.py': 0, 'board.py': 0, 'demo.py': 1, 'rider.crouch': .3, 'lift.py': -.6, 'head.rx': 0, 'fx.trail': .4 }), 'o'],
        [1, {}, 'e']]),
        { 'demo.ry': [[0, 0], [B(.3, L), 0], [B(2.4, L), -TAU * 2, 's'], [1, -TAU * 2]], 'board.rx': [[0, 0], [B(.35, L), 0], [B(2.4, L), TAU * 2, 's'], [1, TAU * 2]],
          'ringA.ry': [[0, 0], [B(.9, L), 0], [B(2.2, L), TAU, 's'], [1, TAU]] });
      flap(tr, L, .1, 4, 1.35, 1.9);
      return fin({ name: 'Eclipse (signature)', len: L, unit: 'sim', q: 'now', grp: 'Specials', tr,
        ev: [[.1, 'pop'], [.12, 'trick', 'Eclipse'], [B(1.35, L), 'glyph'], [.85, 'land', 'special']],
        note: 'Three great wingbeats lift it off the card and it spirals up like a moth round a lamp, two slow turns while the card falls through a double flip beneath it. At the top all four arms raise the black star into the ring of dead stars: an eclipse, the wings shivering. Then it folds and drops, and flares its wings to land without a sound.' }, true); },
    story_entrance: S => { const L = 24, tr = merge(seq([[0, Object.assign(wp(-.15, -1, -.2, -.95), { 'rider.crouch': .8, 'torso.rx': .25, 'head.rx': .5, 'armL.rx': -.3, 'armR.rx': -.3, 'fx.dim': .5, 'fx.glow': .8 })],
        [B(4, L), {}, 's'],
        [B(6.5, L), { 'rider.crouch': .5, 'torso.rx': .15, 'head.rx': .35 }, 's'],
        [B(7.5, L), Object.assign(wp(-.1, -.5, -.15, -.5), { 'fx.dim': .2 }), 's'],
        [B(8.5, L), Object.assign(wp(.35, 0, .28, 0), { 'rider.crouch': -.1, 'rider.py': 2, 'torso.rx': -.05, 'head.rx': -.2, 'armL.rx': 0, 'armR.rx': 0, 'fx.dim': 0, 'fx.glow': 1.6 }), 'o'],
        [B(10, L), Object.assign(wp(.1, 0), { 'rider.py': 2, 'head.rx': 0, 'head.ry': .35, 'lift.rx': -.2, 'fx.glow': .6 }), 's'],
        [B(14, L), Object.assign(wp(.22, -.1), { 'head.ry': 0, 'lift.rx': 0 }), 's'],
        [B(15, L), { 'armL.rx': -.9, 'armR.rx': -.9, 'pet.pz': 3, 'pet.s': .15, 'torso.rx': .08, 'fx.glow': 1.2 }, 's'],
        [B(16, L), { 'head.rz': .25 }, 's'],
        [B(17, L), Object.assign(wp(.1, -.4), { 'armL.rx': -.1, 'armR.rx': -.1, 'pet.pz': 0, 'pet.s': 0, 'torso.rx': 0, 'head.rz': 0, 'head.rx': -.3, 'fx.glow': .5 }), 's'],
        [B(17.6, L), Object.assign(wp(.4, 0), { 'head.rx': -.1 }), 's'],
        [B(18, L), Object.assign(wp(-.3, -.05), { 'armL.rz': .5, 'pet.s': .3, 'fx.glow': 1.6 }), 'o'], [B(18.5, L), Object.assign(wp(.38, 0), { 'armL.rz': 0, 'pet.s': 0 }), 's'],
        [B(19, L), Object.assign(wp(-.3, -.05), { 'armR.rz': -.5, 'pet.s': .3, 'fx.glow': 1.6 }), 'o'], [B(19.5, L), Object.assign(wp(.38, 0), { 'armR.rz': 0, 'pet.s': 0 }), 's'],
        [B(20, L), Object.assign(wp(-.3, -.05), { 'armL.rz': .5, 'pet.s': .3, 'fx.glow': 1.6 }), 'o'], [B(20.5, L), Object.assign(wp(.38, 0), { 'armL.rz': 0, 'pet.s': 0 }), 's'],
        [B(21, L), Object.assign(wp(-.3, -.05), { 'armR.rz': -.5, 'pet.s': .3, 'fx.glow': 2 }), 'o'], [B(21.6, L), Object.assign(wp(.25, 0), { 'armR.rz': 0, 'pet.s': 0, 'fx.glow': .6 }), 's'],
        [B(22.5, L), Object.assign(wp(.1, 0), { 'rider.py': .8 }), 's'],
        [1, {}, 's']]), circle(10, 14, 18, L));
      flap(tr, L, .08, 4, 7, 8.2); flap(tr, L, .32, 1, 9, 10); flap(tr, L, .22, 1, 10, 14);
      addTo(tr, 'lift.py', L, shake(L, .8, 1, 9, 14, .25));
      return fin({ name: 'Ecloses from the Moth Face', len: L, q: 'bar', mouthOpen: 4, tr, line: LINE,
        ev: [[B(3, L), 'mouth_rise'], [B(4, L), 'mouth_open'], [B(6.5, L), 'mouth_out'], [B(8.5, L), 'glyph'], [B(15, L), 'glyph'],
          [B(18, L), 'summon', 'Star Moth Larva'], [B(19, L), 'summon', 'Umbra Bat'], [B(20, L), 'summon', 'Lantern-Eater Beetle'], [B(21, L), 'summon', 'Night-Glass Spider']],
        note: 'It comes out of the moth mouth folded in its own wings like a cocoon, head bowed over the black star. The wings shiver, unfold, and open wide; two great strokes lift it, and it flies one circle round the mouth. Facing you it holds the last star out to you in all four arms, tilts its head, draws it back, and looks up at the empty sky. Then four wingbeats on four beats, and with each a summon: the Star Moth Larva, the Umbra Bat, the Lantern-Eater Beetle and the Night-Glass Spider.' }); },
    select_pose: S => fin({ len: 8, loop: true, q: 'bar', name: 'Picked: wings open',
      tr: merge(still(.22, -.12), beats(.15, 4, .05), { 'lift.py': { k: [[0, 1.5]], o: [[1.4, 2, 0]] }, 'rider.crouch': { k: [[0, .05]], o: [[-.04, 8, 0, 2]] }, 'upper.ry': { k: [[0, .35]], o: [[.04, 1, 0]] },
        'head.ry': { k: [[0, .3]], o: [[.1, 1, .2]] }, 'head.rz': osc(.08, 2, .3), 'armL.rx': { k: [[0, -.3]], o: [[-.04, 2, 0]] }, 'armR.rx': { k: [[0, -.3]], o: [[-.04, 2, 0]] },
        'pet.s': osc(.06, 4, 0), 'ringA.py': osc(.6, 2, .1), 'fx.glow': { k: [[0, .5]], o: [[-.4, 4, 0, 2]] } }),
      note: 'Three-quarter to you, all four wings open and stroking every other beat, the black star held up a little, the crown of dead stars turning overhead.' }),
    summon_in: S => fin({ len: 2, q: 'beat', name: 'Wing-gust summon',
      tr: seq([[0, {}], [.2, Object.assign(wp(.2, .7), { 'armL.rx': -.6, 'armR.rx': -.6, 'head.rx': .2 }), 's'],
        [.45, Object.assign(wp(-.25, -.7), { 'armL.rx': -1, 'armR.rx': -1, 'pet.pz': 3, 'torso.rx': .1, 'head.rx': 0, 'fx.glow': 2 }), 'o'],
        [.7, Object.assign(wp(.05, -.1), { 'armL.rx': -.3, 'armR.rx': -.3, 'pet.pz': 0, 'torso.rx': 0, 'fx.glow': .8 }), 's'], [1, {}, 's']]),
      ev: [[.45, 'summon']], note: 'Wings swept back, it lifts the star to its face, then claps all four wings forward on the beat: the summon is blown out of the star in the gust.' }),
    victory: S => { const L = 8, tr = merge(seq([[0, {}], [.1, Object.assign(wp(0, .8), { 'rider.crouch': .5 }), 'i'],
        [.22, Object.assign(wp(-.4, -.1), { 'rider.py': 4, 'lift.py': 4, 'rider.crouch': -.15, 'fx.glow': 1.5 }), 'o'],
        [.4, Object.assign(wp(.3, -.15), { 'armL.rx': -2.35, 'armL.rz': .2, 'armR.rx': -2.35, 'armR.rz': -.2, 'head.rx': -.4, 'pet.py': 15.4, 'pet.pz': -7.4, 'pet.s': .2, 'lift.py': 5, 'fx.glow': 2 }), 's'],
        [.72, Object.assign(wp(.3, -.15), { 'lift.py': 5 }), 's'],
        [.88, Object.assign(wp(.2, -.2), { 'armL.rx': -.2, 'armL.rz': 0, 'armR.rx': -.2, 'armR.rz': 0, 'head.rx': 0, 'pet.py': 0, 'pet.pz': 0, 'pet.s': 0, 'rider.py': 1, 'lift.py': 1.5, 'fx.glow': .8 }), 's'], [1, {}, 's']]),
        { 'demo.ry': [[0, 0], [.3, 0], [.75, -TAU, 's'], [1, -TAU]] });
      flap(tr, L, .25, 1, 2.4, 6);
      return fin({ name: 'Victory: night unending', len: L, q: 'bar', tr, ev: [[.22, 'victory'], [.4, 'glyph']],
        note: 'One stroke lifts it high; it raises the black star into its crown of dead stars and turns once in the air on slow, triumphant wingbeats, the eclipse held over its head, before it brings the star home to its chest.' }, true); },
    defeat: S => { const L = 8, tr = seq([[0, {}],
        [.08, Object.assign(wp(-.1, -.6), { 'torso.rx': -.25, 'head.rx': -.3, 'board.rx': .2, 'lift.px': -2, 'fx.dim': .3 }), 'o'],
        [.3, Object.assign(wp(-.45, .35, -.5, .3), { 'rider.crouch': .85, 'torso.rx': .22, 'head.rx': .35, 'armL.rx': .2, 'armR.rx': .2, 'pet.py': -6, 'pet.pz': 1, 'board.rx': -.06, 'lift.px': 0, 'lift.py': -4, 'fx.dim': .6, 'fx.trail': -1 }), 's'],
        [.6, { 'ringA.rz': .3, 'ringA.py': -3, 'pet.s': -.3, 'lift.py': -5.5, 'fx.dim': .7 }, 's'],
        [.8, Object.assign(wp(-.6, .4, -.6, .35), { 'head.rx': .45, 'lift.py': -7, 'fx.dim': .8 }), 's'],
        [1, { 'lift.py': -7.5, 'fx.dim': .82 }, 's']], true);
      return fin({ name: 'Defeat: the last star slips', len: L, q: 'bar', tr, ev: [[.05, 'ko'], [.1, 'defeat']],
        note: 'The wings snap shut, then droop; it sinks low on the dimming card with its head bowed and its arms gone slack, and the black star slips down to the card while the crown of dead stars tips askew. It stays on the card.' }, true); },
    meet_talk: S => fin({ len: 4, loop: true, q: 'bar', name: 'Speaks from the dark',
      tr: merge(still(.12, -.1), beats(.1, 2, .04), { 'lift.py': { k: [[0, .8]], o: [[.8, 1, 0]] }, 'rider.crouch': { k: [[0, .08]], o: [[-.04, 4, 0, 2]] },
        'armL.rx': { k: [[0, -.35]], o: [[.06, 2, 0]] }, 'armR.rx': { k: [[0, -.35]], o: [[.06, 2, 0]] }, 'pet.s': osc(.05, 4, 0),
        'head.rz': osc(.12, 2, .2), 'head.rx': osc(-.05, 4, .1, 2), 'head.ry': osc(.08, 1, 0) }),
      note: 'It speaks without moving its mouth: the wings fan slowly, the head tilts one way and the other, and the star in its arms pulses on every beat as if it were the one talking.' }),
    hit_heavy: S => { const L = 1.5, tr = seq([[0, {}],
        [.1, Object.assign(wp(-.2, -.7), { 'torso.rx': -.3, 'head.rx': -.4, 'rider.py': 1, 'board.rx': .35, 'board.ry': .3, 'lift.px': -2.5, 'fx.dim': .45 }), 'o'],
        [.4, Object.assign(wp(0, -.2), { 'torso.rx': .1, 'head.rx': .1, 'rider.py': 0, 'board.rx': -.15, 'board.ry': -.1, 'lift.px': 0, 'fx.dim': .2 }), 's'],
        [.65, wp(.25, -.05), 's'], [1, {}, 'e']]);
      flap(tr, L, .1, 4, .3, 1.1);
      return fin({ name: 'Hit, heavy (wings wrap)', len: L, q: 'now', add: true, tr, ev: [[.05, 'hit', 'heavy']],
        note: 'All four wings wrap round the star as it is knocked back; a shivering flutter, then the wings flare open again.' }); },
    bail: S => { const L = 1.5, tr = seq([[0, {}],
        [.15, Object.assign(wp(.5, -.5), { 'board.rx': .5, 'board.ry': .35, 'lift.rx': .1, 'rider.crouch': .5, 'torso.rx': .2, 'head.rx': .3, 'rider.py': 1.5, 'lift.py': -.5, 'fx.dim': .4 }), 'o'],
        [.45, Object.assign(wp(-.2, -.2), { 'board.rx': -.3, 'board.ry': -.2, 'lift.rx': -.08, 'rider.crouch': .4, 'torso.rx': .1, 'head.rx': .15, 'rider.py': 1, 'fx.dim': .3 }), 's'],
        [.75, Object.assign(wp(.2, 0), { 'board.rx': .1, 'rider.crouch': .15, 'torso.rx': 0, 'rider.py': .3, 'fx.dim': .1 }), 's'], [1, {}, 'e']]);
      flap(tr, L, .12, 4, .1, 1.2);
      return fin({ name: 'Bail (the card bucks, wings catch)', len: L, unit: 'sim', q: 'now', tr, ev: [[.1, 'hit', 'bail']],
        note: 'The card bucks and spins out beneath it; the wings flare and beat to hold it level, the star cradled close, and it hangs steady again as Flow resets. It never tips over.' }); },
    cruise: S => fin({ len: 2, loop: true, q: 'beat', mood: true, name: 'Cruise (gliding)',
      tr: merge(still(.1, -.05), beats(.25, 2, .06), { 'lift.py': { k: [[0, 1]], o: [[.8, 1, 0], [-.3, 2, 0, 2]] }, 'lift.rx': osc(.02, 1, .25), 'rider.crouch': { k: [[0, .1]] },
        'torso.rx': .08, 'head.rx': -.08, 'armL.rx': -.1, 'armR.rx': -.1, 'fx.trail': .6 }),
      note: 'Glides more than rides: pitched forward over the card, one wingbeat a beat, rising a little on each stroke.' }),
    air: S => fin({ len: 2, loop: true, q: 'now', name: 'In the air (wingbeats)',
      tr: merge(still(.1, -.05), beats(.4, 2, .1), { 'rider.crouch': { k: [[0, .2]] }, 'rider.py': { k: [[0, 1.6]], o: [[-.6, 2, 0, 2]] }, 'board.py': .8,
        'board.rz': osc(.04, 1, .1), 'head.rx': -.1, 'lift.py': osc(.3, 1, 0), 'demo.py': { k: [[0, 20]], o: [[2, 1, 0]] } }),
      note: 'Strong wingbeats on the beat hold it up; the body lifts on every downstroke with the card hanging under its feet.' }),
    land: S => fin({ len: 1, unit: 'beat', q: 'now', name: 'Land (feather)',
      tr: seq([[0, Object.assign(wp(0, .3), { 'demo.py': 3 })], [.12, Object.assign(wp(.35, -.3), { 'rider.crouch': .35, 'lift.py': -.6, 'demo.py': 0 }), 'i'],
        [.4, Object.assign(wp(.1, -.05), { 'rider.crouch': .1 }), 'o'], [1, {}, 'e']]),
      ev: [[.12, 'land', 'light']], note: 'Wings flared to brake, it settles onto the card without a sound.' }),
    land_heavy: S => fin({ len: 1.5, unit: 'beat', q: 'now', name: 'Land, heavy (wings brake)',
      tr: seq([[0, Object.assign(wp(-.1, .5), { 'demo.py': 8 })], [.12, Object.assign(wp(.45, -.45), { 'rider.crouch': .6, 'torso.rx': .15, 'lift.py': -1.2, 'demo.py': 0, 'fx.glow': .6 }), 'i'],
        [.35, Object.assign(wp(-.2, -.1), { 'rider.crouch': .3, 'torso.rx': .05 }), 'o'], [.6, Object.assign(wp(.1, 0), { 'rider.crouch': .12, 'lift.py': .4 }), 's'], [1, {}, 'e']]),
      ev: [[.12, 'land', 'heavy']], note: 'Even from high up it barely weighs anything: the wings flare hard, push once more, and it settles.' }),
    stun: S => fin({ len: 4, loop: true, q: 'now', name: 'Stunned (moth at a lamp)',
      tr: { 'board.rx': osc(.3, 4, 0), 'board.rz': osc(.16, 3, .2), 'board.ry': osc(.14, 2, .5), 'lift.py': { k: [[0, -.6]], o: [[.9, 4, 0, 1]] }, 'rider.crouch': { k: [[0, .5]] },
        'wingL.rz': { o: [[.3, 8, 0], [.12, 12, .3]] }, 'wingR.rz': { o: [[-.3, 8, .15], [-.12, 12, .1]] }, 'hindL.rz': { o: [[.25, 8, .1]] }, 'hindR.rz': { o: [[-.25, 8, .3]] },
        'wingL.ry': osc(.2, 4, .2), 'wingR.ry': osc(-.2, 4, .4), 'torso.rz': osc(.08, 3, .3), 'head.rz': osc(.3, 4, 0), 'head.ry': osc(.3, 2, .2), 'fx.dim': .3, 'fx.trail': -.4 },
      note: 'Wings beating out of time like a moth battering a lamp, head reeling, while the card wobbles under it. It never falls.' })
  }
};
// every other shared move: when the arms move the star goes with them, and the spine carries head, wings and crown
{ const S = Object.assign({}, M.STYLE0, def.style);
  for (const id of M.CAT) { if (def.clips[id]) continue; const L = M.LIB[id]; let b = null; try { b = L.gen(S, def); } catch (e) { b = null; } if (!b || !b.tr) continue;
    if (hasRot(b.tr, 'armL', .35) || hasRot(b.tr, 'armR', .35) || hasRot(b.tr, 'torso', .15)) def.clips[id] = (S, base) => fin(base); } }
M.cast('gloam', def);
})(typeof window !== 'undefined' ? window : globalThis);
// ---------- Motion cast: The Doorwright, the Mouth That Opens Worlds (Court god 1 of 5, the god of every mouth and door). DESIGN ONLY.
// Parts (every skin, same names): card trail legs torso head armL armR held arm tail halo pend. Pend (the knocker ring) hangs on the head and turns with it.
//   legs = the jambs of a gate; torso = the portal of four nested arches with teeth (the mouth) and the two gatehouses; head = one tall door with a keyhole eye;
//   tail = the spine of keys down the back; halo = the FAN of eight doors behind it (halo.rz swings the fan, halo.ry sways it, halo.s opens it wider);
//   armL (+x, the front arm) holds up the small door it is about to open; armR (-x) leans on the master key (held, the Fifth Seal bow on top: it is its own part, so
//   every armR move is copied onto it here and it stays in the hand); arm = the lower pair that hang with iron knocker rings (arm.rx lifts both, arm.ry sets them counter-swinging).
// Skin parts, one skin each (parts a skin lacks are skipped): lid (base: the escutcheon over the keyhole, rz < 0 swings it off the eye), lamp (Lychgate corpse-lantern),
//   flake (Winter Door, six snowflakes round the knees), lock (Bricked Up padlock), faceleaf (Left Ajar and Every Door: the face leaf on its hinge), gear and skey (Lockwork),
//   mphase (Moon Gate: the black moon over the pale), rose (Rose Window), jaw (Ossuary: jaw rx > 0 drops it open), gyro and gyro2 (Wrong Angle: two tumbling frames),
//   ringA (Every Door: the eight orbiting doors), slab (Every Door: the Seal on the ground), rays (Every Door: the sunburst behind the fan).
// How it moves: architecture that has decided to open. It never rushes: every move is one huge slow arc with a long hold, doors swing and creak on the beat, the keyring neck
// jangles a beat late, and the fan of doors opens and closes like breath. It barely crouches (it is colossal and the card is the one thing under it): it bows from the
// waist, lifts the small door, hangs the key, and lets the hinges, the fan and the hounds do the talking. Court tempo 62 / 68 / 54: it owns the slowest beat in the game.
(function (G) {
'use strict';
const M = G.DSMotion, { poses, merge, osc, TAU, PI } = M;
const seq = list => { const tr = poses(list, { keep: true }), last = list[list.length - 1][1]; for (const c in tr) if (!(c in last)) tr[c][tr[c].length - 1][1] = 0; return tr; };
const fnk = (f, n) => { n = n || 120; const k = []; for (let i = 0; i <= n; i++) k.push([i / n, f(i / n), 'l']); return k; };
const bump = (t, a, b) => t <= a || t >= b ? 0 : Math.sin(PI * (t - a) / (b - a));
const ramp = (t, a, b) => t <= a ? 0 : t >= b ? 1 : (t - a) / (b - a);
const fr = x => x - Math.floor(x);
// add track sets together (a channel in two sets is summed, so an envelope on one never drops), for the one-shots
const mg = (...sets) => { const o = {}; for (const t of sets) for (const c in t) o[c] = c in o ? ((a, b) => fnk(x => M.at(a, x, 1) + M.at(b, x, 1), 160))(o[c], t[c]) : t[c]; return o; };

// ---- the master key is its own part: copy every armR turn onto it so it stays in the hand (the hand is (-4.6, -17, 7) from the shoulder)
const HAND = [-4.6, -17, 7];
function coupleKey(c) {
  const tr = c.tr; if (!(tr['armR.rx'] || tr['armR.ry'] || tr['armR.rz'])) return c;
  const N = 160, g = (ch, t) => tr[ch] ? M.at(tr[ch], t, 1) : 0, out = { px: [], py: [], pz: [], rx: [], ry: [], rz: [] };
  for (let i = 0; i <= N; i++) { const t = i / N, a = g('armR.rx', t), b = g('armR.ry', t), z = g('armR.rz', t);
    let [x, y, w] = HAND, x1 = x * Math.cos(z) - y * Math.sin(z), y1 = x * Math.sin(z) + y * Math.cos(z); x = x1; y = y1;
    x1 = x * Math.cos(b) + w * Math.sin(b); const w1 = -x * Math.sin(b) + w * Math.cos(b); x = x1; w = w1;
    y1 = y * Math.cos(a) - w * Math.sin(a); const w2 = y * Math.sin(a) + w * Math.cos(a); y = y1; w = w2;
    out.px.push(x - HAND[0]); out.py.push(y - HAND[1]); out.pz.push(w - HAND[2]); out.rx.push(a); out.ry.push(b); out.rz.push(z); }
  for (const ax of ['px', 'py', 'pz', 'rx', 'ry', 'rz']) { const ch = 'held.' + ax;
    tr[ch] = fnk(t => out[ax][Math.round(t * N)] + (tr[ch] ? M.at(tr[ch], t, 1) : 0), N); }
  return c;
}

// ---- every extra the ten skins can carry, alive on the beat. L beats; k how much; env fades it in and out for a one-shot (so it starts and ends at rest)
const ex = (L, k, env) => { k = k == null ? 1 : k; const c = Math.max(1, Math.round(L / 4)), T = o => env ? { o, env } : { o };
  const t = {
    'halo.rz': T([[.03 * k, c, 0]]), 'halo.ry': T([[.05 * k, c, .25]]), 'halo.s': T([[.012 * k, c, .1]]),
    'pend.rz': T([[.12 * k, c, .4]]), 'tail.ry': T([[.14 * k, c, 0]]), 'tail.rx': T([[.08 * k, 2 * c, .2]]),
    'arm.rx': T([[.05 * k, c, .5]]), 'arm.ry': T([[.07 * k, c, 0]]),
    'lid.rz': T([[.5 * k, c, .5, 2]]), 'jaw.rx': T([[-.38 * k, c, .6, 2]]),
    'lamp.rz': T([[.16 * k, c, 0]]), 'lamp.rx': T([[.1 * k, 2 * c, .3]]),
    'flake.ry': T([[.35 * k, c, 0]]), 'flake.rz': T([[.04 * k, c, .5]]),
    'lock.rz': T([[.12 * k, c, .2]]), 'lock.rx': T([[.05 * k, 2 * c, 0]]),
    'faceleaf.ry': T([[.24 * k, c, 0]]), 'gear.rx': T([[.4 * k, 2 * c, 0]]),
    'mphase.rz': T([[.5 * k, c, 0]]), 'rose.rz': T([[.35 * k, c, .25]]),
    'gyro.ry': T([[.6 * k, c, 0]]), 'gyro2.rx': T([[.8 * k, 2 * c, .25]]),
    'ringA.rz': T([[.07 * k, c, 0]]), 'ringA.s': T([[.02 * k, c, .5]]),
    'slab.ry': T([[.08 * k, c, 0]]), 'slab.s': T([[.015 * k, c, .25]]),
    'rays.rz': T([[.12 * k, c, 0]]), 'rays.s': T([[.025 * k, c, .25]]) };
  if (env) t['skey.rz'] = { o: [[.3 * k, c, 0]], env };
  else { const n = Math.max(4, Math.round(L)), d = PI / 4, kk = [[0, 0]]; for (let j = 0; j < 3; j++) { kk.push([(j * n / 4 + .12) / n, -j * d, 's'], [(j * n / 4 + .4) / n, -(j + 1) * d, 'b']); } kk.push([.76, -3 * d, 's'], [.98, 0, 'x'], [1, 0, 's']); t['skey.rz'] = kk; }
  return t; };
// a knocker's knock: the ring is lifted slowly and dropped on the beat, then rings out. n knocks over the clip
const knock = (n, a) => fnk(t => { const f = fr(t * n); return a * (f < .55 ? .12 * Math.exp(-f * 6) * Math.sin(f * 40) : ((f - .55) / .45) * ((f - .55) / .45)); }, 160);
// the creak of a hinge: a slow swing with a hitch at each beat
const creak = (n, a, ph) => fnk(t => a * (Math.sin(t * n * TAU + (ph || 0)) + .18 * Math.sin(t * n * TAU * 3 + 1)), 160);
const GLOW = (L, a) => ({ k: [[0, .3]], o: [[-(a == null ? .18 : a), Math.max(1, Math.round(L / 4)), 0, 2]] });
// the eye stares: the lid swings off the keyhole, the glow swells
const EYE = { 'lid.rz': -1.3 };

const FAN = (s, rz, ry) => ({ 'halo.s': s, 'halo.rz': rz || 0, 'halo.ry': ry || 0 });

M.cast('doorwright', {
  name: 'The Doorwright', about: 'Architecture that has decided to open. Colossal and never rushed: one huge slow arc, a long hold, a creak on the beat. The doors, the fan and the keyring do the talking.',
  style: { w: .8, snap: .15, float: .3, flair: .7, bounce: .05, lean: .2, tuck: .15, arms: 'prop', spin: 1, stance: 1, el: 'Dark', glow: 0xffd88a, accent: 0xb58a3c, noSpin: ['halo', 'held'] },
  clips: {
    idle: S => ({ len: 4, loop: true, q: 'bar', mood: true, name: 'Standing in its own doorway',
      tr: merge(ex(4, 1), {
        'lift.py': osc(.6, 1, 0), 'lift.rx': osc(.01, 1, .25), 'rider.crouch': { k: [[0, .05]], o: [[-.02, 4, 0, 2]] }, 'torso.sy': osc(.014, 1, 0), 'torso.sx': osc(.01, 1, .3),
        'upper.ry': osc(.04, 1, 0), 'upper.rx': { k: [[0, .02]], o: [[-.012, 4, .1, 2]] }, 'head.ry': osc(.14, 1, 0), 'head.rz': osc(.03, 1, .5), 'head.rx': { k: [[0, .02]], o: [[-.03, 4, .12, 2]] },
        'armL.rz': { k: [[0, .1]], o: [[.03, 1, 0]] }, 'armL.rx': { k: [[0, -.12]], o: [[.05, 1, .25]] }, 'armR.rz': { k: [[0, -.06]], o: [[.025, 1, .3]] }, 'armR.rx': { k: [[0, .06]], o: [[.03, 1, .6]] },
        'pend.rx': knock(1, .35), 'tail.rz': osc(.06, 2, .2), 'fx.glow': GLOW(4) }),
      note: 'It stands in its own doorway, huge and still. The chest-portal swells and settles once a bar, the fan of doors drifts open and closed behind it, the knocker ring is lifted and dropped once, and the keys down its back chime a beat late.' }),
    fidget_a: S => { const L = 8, b = n => n / L;
      return { name: 'Opens the small door and looks in', len: L, q: 'bar',
        tr: mg(seq([[0, {}], [b(2), { 'armL.rx': -1.45, 'armL.rz': .22, 'upper.ry': .14, 'head.ry': .5, 'head.rx': .22, 'halo.ry': .1, 'fx.glow': .5 }, 'x'],
          [b(3), { 'armL.rx': -1.55, 'armL.rz': .26, 'armL.ry': -.25, 'head.ry': .55, 'head.rx': .3, 'lid.rz': -1.3, 'halo.s': .06, 'fx.glow': 1.2 }, 's'],
          [b(5), { 'armL.rx': -1.55, 'armL.rz': .26, 'armL.ry': -.25, 'head.ry': .55, 'head.rx': .32, 'lid.rz': -1.3, 'halo.s': .08, 'fx.glow': 1.5 }, 's'],
          [b(5.8), { 'armL.rx': -1.4, 'armL.ry': 0, 'head.ry': -.3, 'head.rx': -.05, 'lid.rz': -.3, 'halo.s': .02, 'fx.glow': .8 }, 'x'],
          [b(7.2), { 'armL.rx': -.2, 'armL.rz': .1, 'head.ry': 0, 'head.rx': 0, 'upper.ry': 0, 'lid.rz': 0, 'halo.s': 0, 'fx.glow': 0 }, 'x'], [1, {}, 's']]),
          { 'halo.rz': fnk(t => .05 * Math.sin(t * TAU) + .06 * bump(t, b(3), b(5.8)) * Math.sin((t - b(3)) * L * PI)), 'tail.ry': creak(2, .12), 'tail.rx': fnk(t => .22 * bump(t, b(2.5), b(6.5))),
            'pend.rz': fnk(t => .22 * bump(t, b(3), b(5)) * Math.sin((t - b(3)) * L * TAU / 2)), 'armL.ry': { o: [[.03, 8, 0]], env: [[0, 0], [.35, 1], [.65, 1], [.75, 0], [1, 0]] },
            'faceleaf.ry': creak(2, .22), 'gear.rx': creak(2, .35), 'mphase.rz': fnk(t => 3.1 * bump(t, b(2), b(6))), 'lamp.rz': creak(2, .2), 'lock.rz': creak(2, .15) },
          ex(L, .6, [[0, 0], [.2, 1], [.8, 1], [1, 0]])),
        ev: [[b(3), 'glyph'], [b(4.5), 'element']], note: 'It lifts the small door in its hand to its face and opens it: a world pours out of the gap and lights the keyhole eye, which swings its lid wide to look. It watches for a long breath, closes the door and lowers it.' }; },
    fidget_b: S => { const L = 8, b = n => n / L, kn = (n, d) => [b(n - .2), { 'arm.rx': -.7, 'pend.rx': -.3 }, 's'], dn = n => [b(n), { 'arm.rx': -.2, 'pend.rx': .05 }, 'i'];
      return { name: 'Knocks on itself and listens', len: L, q: 'bar',
        tr: mg(seq([[0, {}], [b(1.3), { 'arm.rx': -.75, 'arm.ry': .15, 'head.rz': -.14, 'head.ry': -.2, 'upper.ry': -.05 }, 'x'], [b(2), { 'arm.rx': -.2, 'arm.ry': .12, 'head.rz': -.14, 'head.ry': -.2, 'torso.sy': .006 }, 'i'],
          [b(2.3), { 'arm.rx': -.75, 'arm.ry': .1 }, 's'], [b(3), { 'arm.rx': -.2, 'torso.sy': .008 }, 'i'], [b(3.3), { 'arm.rx': -.75, 'arm.ry': .1 }, 's'], [b(4), { 'arm.rx': -.2, 'torso.sy': .01, 'head.rz': -.16 }, 'i'],
          [b(4.4), { 'arm.rx': -.1, 'arm.ry': 0, 'head.rz': -.2, 'head.ry': -.28, 'head.rx': .05, 'lid.rz': -.9, 'fx.glow': .5 }, 's'], [b(5.7), { 'head.rz': -.2, 'head.ry': -.28, 'lid.rz': -.9, 'torso.sy': .0 }, 's'],
          [b(6), { 'torso.sy': .03, 'torso.sx': .02, 'head.rz': -.05, 'head.ry': -.1, 'lid.rz': -1.1, 'jaw.rx': .3, 'fx.glow': 1.2 }, 'o'], [b(6.4), { 'torso.sy': -.005, 'jaw.rx': .1 }, 's'],
          [b(6.9), { 'torso.sy': .035, 'torso.sx': .02, 'jaw.rx': .4, 'head.rz': 0, 'head.rx': -.08, 'fx.glow': 1.4 }, 'o'], [b(7.5), { 'torso.sy': 0, 'torso.sx': 0, 'jaw.rx': 0, 'head.rx': 0, 'head.ry': 0, 'lid.rz': 0, 'fx.glow': 0 }, 'x'], [1, {}, 's']]),
          { 'pend.rx': fnk(t => -.5 * (bump(t, b(1.8), b(2.0)) + bump(t, b(2.8), b(3.0)) + bump(t, b(3.8), b(4.0))) + .1 * Math.exp(-(t - b(4)) * 40) * (t > b(4) && t < b(5) ? 1 : 0)),
            'tail.ry': fnk(t => .1 * Math.sin(t * TAU * 4) * bump(t, b(2), b(5)) + .25 * Math.sin((t - b(6)) * L * PI) * bump(t, b(6), b(8))), 'tail.rx': fnk(t => .1 * (bump(t, b(2), b(2.4)) + bump(t, b(3), b(3.4)) + bump(t, b(4), b(4.4)))),
            'halo.rz': fnk(t => .07 * bump(t, b(5.8), b(7.5)) * Math.sin((t - b(5.8)) * L * TAU)), 'halo.s': fnk(t => .08 * bump(t, b(5.9), b(7.4))) },
          ex(L, .5, [[0, 0], [.2, 1], [.8, 1], [1, 0]])),
        ev: [[b(2), 'trick', 'knock'], [b(3), 'trick', 'knock'], [b(4), 'trick', 'knock'], [b(6), 'element'], [b(6.9), 'element']], note: 'It lifts its lower pair of knocker rings and knocks three times on its own chest, tilting its tall head to listen. Silence. Then something inside knocks back, twice, and the portal of its chest swells to the knock and the jaw of teeth drops a little.' }; },
    taunt: { name: 'Hold the key up: open', len: 2, q: 'beat',
      tr: mg(seq([[0, {}], [.3, { 'armR.rx': -1.1, 'armR.rz': -1.5, 'upper.rx': -.08, 'upper.ry': -.1, 'head.rx': -.25, 'head.rz': .06, 'lid.rz': -1.3, 'halo.s': .12, 'fx.glow': 1.3 }, 'x'],
        [.78, { 'armR.rx': -1.15, 'armR.rz': -1.55, 'upper.rx': -.08, 'head.rx': -.28, 'lid.rz': -1.3, 'halo.s': .14, 'fx.glow': 1.2 }, 's'], [1, {}, 'x']]),
        { 'held.ry': fnk(t => .6 * bump(t, .3, .9)), 'halo.rz': fnk(t => .06 * bump(t, .3, 1) * Math.sin(t * TAU * 2)), 'tail.ry': creak(2, .18), 'jaw.rx': fnk(t => .3 * bump(t, .35, .85)), 'faceleaf.ry': creak(2, .3) }),
      ev: [[.3, 'taunt']], note: 'It lifts the master key high on its back arm, the fifth-spoke bow blazing, tilts its door of a face back and swings the lid off the keyhole: the eye stares down at you and the fan opens behind it, as if asking you to try the lock.' },
    signature: S => ({ name: 'Every Door Open (signature)', len: 3, unit: 'sim', q: 'now', grp: 'Specials', wrap: true,
      tr: mg(seq([[0, { 'upper.rx': .12, 'head.rx': .2, 'armL.rx': -.3, 'armR.rx': .2, 'halo.s': -.05 }],
        [.14, { 'upper.rx': .3, 'head.rx': .3, 'rider.crouch': .55, 'armL.rz': .3, 'armR.rz': -.3, 'armL.rx': -.5, 'halo.s': -.2, 'lift.py': -2.2, 'fx.glow': .8 }, 'i'],
        [.3, { 'upper.rx': -.12, 'head.rx': -.4, 'rider.crouch': -.1, 'rider.py': 2.6, 'board.py': 1.2, 'armL.rz': 2.3, 'armR.rz': -2.3, 'armL.rx': -.3, 'armR.rx': -.3, 'arm.rx': -1.2, 'halo.s': .32, 'lid.rz': -1.4, 'jaw.rx': .65, 'lift.py': 0, 'demo.py': 10, 'fx.glow': 2, 'fx.trail': 2 }, 'o'],
        [.58, { 'upper.rx': -.1, 'head.rx': -.35, 'rider.py': 3.2, 'board.py': 1.6, 'armL.rz': 2.5, 'armR.rz': -2.5, 'arm.rx': -1.4, 'halo.s': .38, 'lid.rz': -1.4, 'jaw.rx': .7, 'demo.py': 12, 'fx.glow': 2, 'fx.trail': 2 }, 's'],
        [.84, { 'upper.rx': .25, 'head.rx': .1, 'rider.py': 1.2, 'board.py': .4, 'armL.rz': .5, 'armR.rz': -.5, 'armL.rx': -1.2, 'armR.rx': -.9, 'arm.rx': -.4, 'halo.s': .05, 'lid.rz': -.5, 'jaw.rx': .2, 'demo.py': 3, 'fx.glow': 1.2 }, 'i'],
        [.9, { 'upper.rx': .3, 'rider.crouch': .8, 'rider.py': 0, 'board.py': 0, 'lift.py': -3.2, 'halo.s': -.15, 'armL.rx': -1.1, 'armR.rx': -.7, 'demo.py': 0, 'fx.glow': 1.6, 'lid.rz': 0, 'jaw.rx': 0 }, 'i'], [1, {}, 'e']]),
        { 'board.rx': [[0, 0], [.3, 0], [.84, -TAU, 's'], [1, -TAU]], 'demo.ry': [[0, 0], [.3, 0], [.86, TAU, 'x'], [1, TAU]],
          'halo.ry': fnk(t => 1.1 * Math.sin(PI * ramp(t, .3, .86) * 2) * bump(t, .28, .9)), 'halo.rz': fnk(t => .5 * bump(t, .3, .84) * Math.sin(t * TAU * 3)), 'tail.rx': fnk(t => .5 * bump(t, .25, .9)), 'tail.ry': fnk(t => .4 * Math.sin(t * TAU * 2) * bump(t, .25, .92)),
          'faceleaf.ry': fnk(t => .8 * bump(t, .3, .85)), 'gear.rx': fnk(t => 3.2 * bump(t, .3, .9)), 'mphase.rz': fnk(t => 3.1 * bump(t, .3, .9)), 'rose.rz': fnk(t => 3.1 * bump(t, .3, .9)),
          'flake.ry': [[0, 0], [.3, 0], [.86, TAU, 's'], [1, TAU]], 'gyro.ry': [[0, 0], [.3, 0], [.86, TAU, 's'], [1, TAU]], 'gyro2.rx': fnk(t => 3.2 * bump(t, .3, .9)), 'ringA.ry': [[0, 0], [.3, 0], [.86, TAU, 's'], [1, TAU]],
          'lock.rz': fnk(t => .5 * bump(t, .3, .9) * Math.sin(t * TAU * 5)), 'lamp.rz': fnk(t => .5 * bump(t, .3, .9) * Math.sin(t * TAU * 2)), 'ringA.s': fnk(t => .22 * bump(t, .3, .88)), 'rays.s': fnk(t => .3 * bump(t, .3, .88)), 'slab.s': fnk(t => .2 * bump(t, .3, .9)),
          'skey.rz': fnk(t => -3.1 * bump(t, .3, .9)), 'pend.rx': fnk(t => .3 * Math.sin(t * TAU * 3) * bump(t, .3, .9)) }),
      ev: [[.14, 'pop'], [.3, 'trick', 'Every Door Open'], [.33, 'glyph'], [.58, 'element'], [.9, 'land', 'special'], [.91, 'element']],
      note: 'A slow, enormous rise: it spreads all four arms like a gate flung open, the eight doors of the fan swinging wide, the eye staring and the jaw dropping, while the card makes one whole slow roll under it like a trapdoor and it turns once like a door round its hinge. It lands closing every door at once, and the ground rings.' }),
    story_entrance: S => { const L = 24, b = n => n / L, call = (n, p, e) => [b(n), p, e || 'b'];
      const BOW = { 'upper.rx': .3, 'head.rx': .5, 'armL.rx': -.5, 'armL.rz': .05, 'armR.rx': .35, 'arm.rx': .25, 'halo.s': -.35, 'halo.rz': .1, 'lift.py': -1.2 };
      return { name: 'Out of the Great Door, to be met', len: L, q: 'bar', mouthOpen: 4,
        tr: mg(seq([[0, Object.assign({ 'fx.dim': .55, 'fx.glow': 1 }, BOW)], [b(3), Object.assign({ 'fx.dim': .3, 'fx.glow': 1.2 }, BOW), 's'],
          [b(4.6), Object.assign({}, BOW, { 'head.rx': .5, 'fx.dim': .1, 'fx.glow': 1.5, 'halo.s': -.3 }), 's'],
          [b(7), { 'upper.rx': .12, 'head.rx': .1, 'armL.rx': -.4, 'armR.rx': .12, 'arm.rx': .1, 'halo.s': -.05, 'halo.rz': 0, 'lift.py': 0, 'fx.dim': 0, 'fx.glow': 1, 'lid.rz': -.6 }, 'x'],
          [b(8.5), { 'upper.rx': -.04, 'head.rx': -.14, 'armL.rx': -.2, 'armR.rx': 0, 'arm.rx': 0, 'halo.s': .12, 'lid.rz': -1.2, 'jaw.rx': .3, 'fx.glow': 1.8 }, 'b'],
          [b(10), { 'upper.rx': 0, 'upper.ry': .22, 'head.rx': 0, 'head.ry': .35, 'halo.s': .04, 'lid.rz': -.4, 'jaw.rx': 0, 'fx.glow': .5 }, 'x'],
          [b(11.5), { 'upper.ry': .26, 'head.ry': .4, 'armL.rx': -.9, 'armL.rz': .2, 'lid.rz': -.4, 'fx.glow': .5 }, 's'],
          [b(12.2), { 'armL.rx': -1.5, 'armL.rz': .28, 'armL.ry': -.25, 'upper.ry': .16, 'head.ry': .55, 'head.rx': .28, 'lid.rz': -1.3, 'halo.s': .08, 'fx.glow': 1.4 }, 'x'],
          [b(14), { 'armL.rx': -1.5, 'armL.rz': .28, 'armL.ry': -.25, 'upper.ry': .12, 'head.ry': .5, 'head.rx': .3, 'lid.rz': -1.3, 'halo.s': .1, 'fx.glow': 1.7 }, 's'],
          [b(15), { 'armL.rx': -.9, 'armL.ry': 0, 'upper.ry': .08, 'head.ry': 0, 'head.rx': -.08, 'armR.rx': -.8, 'armR.rz': -.9, 'lid.rz': -.8, 'halo.s': .06, 'fx.glow': 1.2 }, 'x'],
          [b(16.4), { 'armL.rx': -.9, 'armR.rx': -.95, 'armR.rz': -.95, 'upper.ry': 0, 'head.ry': 0, 'head.rx': -.1, 'lid.rz': -.8, 'fx.glow': 1 }, 's'],
          [b(18), { 'armL.rx': -.3, 'armL.rz': .12, 'armR.rx': -.3, 'armR.rz': -.2, 'upper.rx': .04, 'head.rx': .08, 'lid.rz': -.3, 'halo.s': -.04, 'fx.glow': .4 }, 'x'],
          call(19, { 'armL.rx': -1.65, 'armL.rz': .18, 'armR.rx': -.3, 'upper.rx': .1, 'head.rx': .16, 'head.ry': .3, 'lid.rz': -1.2, 'halo.s': .06, 'fx.glow': 1.5 }),
          [b(19.55), { 'armL.rx': -1.0, 'armL.rz': .15, 'armR.rx': -.3, 'upper.rx': .02, 'head.ry': .1, 'head.rx': -.04, 'fx.glow': .8 }, 's'],
          call(20, { 'arm.rx': -1.4, 'arm.ry': .2, 'armL.rx': -.8, 'head.rx': -.1, 'head.ry': -.25, 'upper.ry': -.1, 'jaw.rx': .25, 'lid.rz': -1.3, 'fx.glow': 1.6 }),
          [b(20.55), { 'arm.rx': -.3, 'arm.ry': 0, 'head.ry': -.1, 'upper.ry': 0, 'jaw.rx': 0, 'fx.glow': .8 }, 's'],
          call(21, { 'armL.rz': 2.2, 'armR.rz': -2.2, 'armL.rx': -.3, 'armR.rx': -.3, 'arm.rx': -1.1, 'head.rx': -.35, 'head.ry': 0, 'upper.rx': -.1, 'halo.s': .38, 'lid.rz': -1.4, 'jaw.rx': .7, 'lift.py': 1.2, 'fx.glow': 2.2 }),
          [b(21.6), { 'armL.rz': 2.2, 'armR.rz': -2.2, 'halo.s': .35, 'lift.py': 1.4, 'fx.glow': 1.8 }, 's'],
          call(22, { 'armR.rx': .08, 'armR.rz': -.04, 'armL.rz': .6, 'armL.rx': -1.0, 'arm.rx': -.4, 'upper.rx': .3, 'head.rx': .35, 'rider.crouch': .5, 'halo.s': -.1, 'jaw.rx': .1, 'lift.py': -3, 'fx.glow': 2 }, 'i'),
          [b(23), { 'armL.rx': -.4, 'armL.rz': .1, 'armR.rx': -.3, 'armR.rz': 0, 'arm.rx': 0, 'upper.rx': .06, 'head.rx': .06, 'rider.crouch': .08, 'halo.s': 0, 'lid.rz': -.2, 'lift.py': -.4, 'fx.glow': .5 }, 'x'], [1, {}, 's']]),
          { 'demo.px': [[0, 0], [b(7.5), 0], [b(10), 4, 's'], [b(22.5), 4], [1, 0, 's']],
            'tail.ry': fnk(t => .15 * Math.sin(t * L * PI / 2) * (.3 + .7 * bump(t, b(8), b(21)))), 'tail.rx': fnk(t => .3 * bump(t, b(8), b(10)) - .15 * bump(t, b(13), b(16))),
            'halo.rz': fnk(t => .08 * bump(t, b(8), b(22)) * Math.sin((t - b(8)) * L * TAU / 8)), 'faceleaf.ry': fnk(t => .5 * bump(t, b(4), b(9)) * Math.sin((t - b(4)) * L * TAU / 5)),
            'pend.rx': knock(L / 4, .3), 'held.ry': fnk(t => .9 * bump(t, b(15), b(18.5))), 'gear.rx': fnk(t => 3.2 * bump(t, b(4), b(21))), 'mphase.rz': fnk(t => 3.1 * bump(t, b(4), b(21))),
            'rose.rz': fnk(t => 3.1 * bump(t, b(4), b(21))), 'flake.ry': [[0, 0], [b(4), 0], [b(21), TAU, 's'], [1, TAU]], 'ringA.s': fnk(t => .2 * bump(t, b(20.8), b(23))), 'rays.s': fnk(t => .3 * bump(t, b(20.8), b(23))), 'slab.s': fnk(t => .35 * bump(t, b(21.9), b(23.6))),
            'ringA.ry': [[0, 0], [b(19.5), 0], [b(21), TAU, 's'], [1, TAU]], 'skey.rz': fnk(t => -3.1 * bump(t, b(4), b(21))) },
          ex(L, .5, [[0, 0], [b(8), 1], [b(22), 1], [1, 0]])),
        ev: [[0, 'mouth_rise'], [b(3), 'mouth_part'], [b(4), 'mouth_open'], [b(6), 'mouth_out'], [b(8), 'land', 'start'], [b(8.5), 'glyph'], [b(9), 'mouth_close'], [b(12.5), 'glyph'],
          [b(19), 'summon', 'The Hound Through Corners'], [b(20), 'summon', 'The Keyhole Eye'], [b(21), 'summon', 'The Hinge Leviathan'], [b(21.02), 'element'], [b(22), 'summon', 'The Threshold Eater'], [b(22.02), 'land', 'heavy']],
        line: 'Every mouth you rode out of was one of my doors, and I held each one for you. Now knock, rider, and see what answers.',
        note: 'Bowed and folded small inside its own mouth, the Great Door groans open and it is drawn out, the fan of eight doors unfolding behind it one creak at a time. It stands to full height, turns to you, opens the small door in its palm and lets a world spill out of it, and lifts the master key. Then it calls four on four beats: a pointing hand for the Hound Through Corners, the knocker rings thrown out for the Keyhole Eye, every door flung wide for the Hinge Leviathan, and the key brought down into the card for the Threshold Eater.' }; },
    select_pose: S => ({ name: 'Picked: the door stands open', len: 8, loop: true, q: 'bar',
      tr: merge(ex(8, 1.1), { 'lift.py': osc(.9, 2, 0), 'rider.crouch': { k: [[0, .03]], o: [[-.02, 8, 0, 2]] }, 'torso.sy': osc(.014, 2, 0), 'upper.ry': { k: [[0, .3]], o: [[.03, 1, 0]] }, 'upper.rx': -.02, 'head.ry': { k: [[0, .5]], o: [[.1, 1, .2]] }, 'head.rx': { k: [[0, -.1]], o: [[.02, 2, 0]] },
        'armL.rx': { k: [[0, -.95]], o: [[.05, 2, .25]] }, 'armL.rz': { k: [[0, .22]], o: [[.03, 2, 0]] }, 'armR.rx': { k: [[0, -.15]], o: [[.03, 1, .3]] }, 'armR.rz': { k: [[0, -.35]], o: [[.03, 1, 0]] },
        'arm.rx': { k: [[0, -.12]], o: [[.06, 2, .5]] }, 'halo.s': { k: [[0, .1]], o: [[.015, 2, .1]] }, 'lid.rz': { k: [[0, -.9]], o: [[.2, 2, .25, 2]] }, 'pend.rx': knock(2, .3), 'tail.rz': osc(.08, 2, .2), 'fx.glow': { k: [[0, .5]], o: [[-.2, 2, 0, 2]] } }),
      note: 'Three-quarter to you, standing to its full height: the small door held up and open in its front hand, the master key planted on its back side, the eye uncovered and the fan of eight doors stood open behind it like a crown.' }),
    summon_in: { name: 'Opens the small door, a hound steps out', len: 2, q: 'beat',
      tr: mg(seq([[0, {}], [.25, { 'armL.rx': -1.15, 'armL.rz': .2, 'upper.rx': .04, 'head.rx': .1, 'head.ry': .2, 'halo.s': -.05, 'fx.glow': .6 }, 'x'],
        [.5, { 'armL.rx': -1.55, 'armL.rz': .3, 'armL.ry': -.3, 'upper.rx': .1, 'head.rx': .18, 'head.ry': .3, 'lid.rz': -1.2, 'halo.s': .12, 'jaw.rx': .2, 'fx.glow': 1.9 }, 'b'],
        [.75, { 'armL.rx': -1.4, 'armL.ry': -.1, 'upper.rx': .05, 'head.ry': .2, 'lid.rz': -.6, 'halo.s': .05, 'jaw.rx': 0, 'fx.glow': .8 }, 's'], [1, {}, 's']]),
        { 'halo.rz': fnk(t => .08 * bump(t, .3, 1) * Math.sin(t * TAU * 2)), 'faceleaf.ry': creak(2, .3), 'pend.rx': fnk(t => -.3 * bump(t, .4, .6)), 'tail.ry': creak(2, .15) }),
      ev: [[.4, 'glyph'], [.5, 'summon']], note: 'The front hand swings the small door forward and opens it: the fan breathes wide, the keyhole eye stares and the summon steps out of the gap on the beat.' },
    victory: S => ({ name: 'Every door, open', len: 8, q: 'bar',
      tr: mg(seq([[0, {}], [.14, { 'upper.rx': .2, 'head.rx': .2, 'armL.rz': .3, 'armR.rz': -.3, 'halo.s': -.15, 'rider.crouch': .35, 'lift.py': -1.4 }, 'i'],
        [.3, { 'upper.rx': -.12, 'head.rx': -.38, 'rider.crouch': -.1, 'armL.rz': 2.3, 'armR.rz': -2.3, 'armL.rx': -.2, 'armR.rx': -.2, 'arm.rx': -1.3, 'halo.s': .36, 'lid.rz': -1.4, 'jaw.rx': .7, 'lift.py': 3.5, 'fx.glow': 2.1 }, 'o'],
        [.6, { 'upper.rx': -.1, 'head.rx': -.3, 'armL.rz': 2.2, 'armR.rz': -2.2, 'arm.rx': -1.2, 'halo.s': .32, 'lid.rz': -1.3, 'jaw.rx': .55, 'lift.py': 4, 'fx.glow': 1.6 }, 's'],
        [.82, { 'upper.rx': 0, 'head.rx': 0, 'armL.rz': .5, 'armR.rz': -.4, 'armL.rx': -1.1, 'arm.rx': -.3, 'halo.s': .08, 'lid.rz': -.5, 'jaw.rx': .1, 'lift.py': 2, 'fx.glow': 1 }, 'x'], [1, {}, 'x']]),
        { 'demo.ry': [[0, 0], [.3, 0], [.78, TAU, 'x'], [1, TAU]], 'halo.ry': fnk(t => .6 * bump(t, .3, .8) * Math.sin((t - .3) / .5 * TAU)), 'halo.rz': fnk(t => .1 * bump(t, .3, .85) * Math.sin(t * TAU * 4)),
          'tail.ry': fnk(t => .35 * Math.sin(t * TAU * 2) * bump(t, .2, .9)), 'tail.rx': fnk(t => .4 * bump(t, .25, .85)), 'faceleaf.ry': creak(3, .5), 'gear.rx': fnk(t => 3.2 * bump(t, .3, .85)),
          'mphase.rz': fnk(t => 3.1 * bump(t, .3, .85)), 'rose.rz': fnk(t => 3.1 * bump(t, .3, .85)), 'flake.ry': [[0, 0], [.3, 0], [.8, TAU, 's'], [1, TAU]], 'ringA.s': fnk(t => .25 * bump(t, .28, .85)), 'rays.s': fnk(t => .3 * bump(t, .28, .85)),
          'skey.rz': fnk(t => -3.1 * bump(t, .3, .85)), 'gyro.ry': [[0, 0], [.3, 0], [.8, TAU, 's'], [1, TAU]], 'lock.rz': fnk(t => .4 * bump(t, .3, .8) * Math.sin(t * TAU * 6)), 'lamp.rz': fnk(t => .4 * bump(t, .3, .85) * Math.sin(t * TAU * 3)) }),
      ev: [[.3, 'victory'], [.34, 'glyph'], [.6, 'element']], note: 'It rises to full height and throws every arm wide, the whole fan of eight doors swinging open behind it, the eye staring and the jaw of teeth falling open. It turns one slow full turn like a door round its hinge, then lets each door close in turn.' }),
    defeat: { name: 'Every door closes', len: 8, q: 'bar',
      tr: seq([[0, {}], [.1, { 'upper.rx': -.18, 'head.rx': -.3, 'board.rx': .12, 'lift.px': -1.5, 'halo.s': .08, 'halo.rz': .12, 'fx.dim': .25 }, 'o'],
        [.34, { 'rider.crouch': .85, 'upper.rx': .46, 'head.rx': .5, 'armL.rx': -.2, 'armL.rz': .05, 'armR.rx': .1, 'armR.rz': -.05, 'arm.rx': .15, 'halo.s': -.3, 'halo.rz': .22, 'lid.rz': 0, 'jaw.rx': 0, 'board.rx': -.04, 'lift.px': 0, 'lift.py': -4.5, 'fx.dim': .6, 'fx.trail': -1, 'fx.glow': 0, 'tail.rx': -.2 }, 'x'],
        [.62, { 'rider.crouch': .95, 'upper.rx': .52, 'head.rx': .6, 'head.ry': .12, 'armL.rx': -.1, 'armR.rx': .08, 'halo.s': -.4, 'halo.rz': .3, 'lift.py': -6.5, 'lift.rz': -.04, 'fx.dim': .75, 'fx.trail': -1, 'tail.rx': -.3 }, 's'],
        [1, { 'rider.crouch': .95, 'upper.rx': .52, 'head.rx': .62, 'head.ry': .12, 'armL.rx': -.1, 'armR.rx': .08, 'halo.s': -.4, 'halo.rz': .3, 'lift.py': -7.5, 'lift.rz': -.04, 'fx.dim': .82, 'fx.trail': -1, 'tail.rx': -.3 }, 's']]),
      ev: [[.05, 'ko'], [.1, 'defeat']], note: 'Struck down, it bows from the waist and sinks onto one knee on the card, the head lowered like a door swung to, the eye covered and the whole fan folding shut behind it, one door after another. It stays on the sinking, dimmed card.' },
    meet_talk: S => ({ name: 'Speaking through the door', len: 4, loop: true, q: 'bar',
      tr: merge(ex(4, .8), { 'lift.py': osc(.5, 1, 0), 'rider.crouch': .04, 'torso.sy': osc(.016, 2, 0), 'upper.ry': { k: [[0, .16]], o: [[.03, 1, .2]] }, 'head.rx': osc(.07, 4, .1), 'head.ry': { k: [[0, .3]], o: [[.08, 1, 0]] },
        'armL.rx': { k: [[0, -.9]], o: [[.1, 2, .1]] }, 'armL.rz': .2, 'armL.ry': osc(.12, 2, .3), 'armR.rx': .1, 'armR.rz': -.12, 'arm.rx': { k: [[0, -.08]], o: [[.04, 2, .4]] }, 'jaw.rx': { k: [[0, 0]], o: [[-.2, 4, .2, 2]] },
        'lid.rz': { k: [[0, -.5]], o: [[.15, 2, .5, 2]] }, 'pend.rx': knock(2, .22), 'fx.glow': { k: [[0, .4]], o: [[-.2, 4, 0, 2]] } }),
      note: 'It speaks slowly: the small door held open in the front hand and tipped to each phrase, the chest-portal swelling and the jaw of teeth parting on the beat, the tall head nodding and the keys down its back chiming after.' }),
    hit_heavy: { name: 'A door slammed on it', len: 1.5, q: 'now', add: true,
      tr: mg(seq([[0, {}], [.12, { 'upper.rx': -.3, 'upper.rz': .06, 'head.rx': -.35, 'head.rz': .1, 'rider.crouch': .22, 'board.rx': .4, 'board.ry': .28, 'lift.px': -1.8, 'lift.py': -1.1, 'arm.rx': .35, 'halo.s': -.07, 'halo.rz': .14, 'tail.rx': .5, 'fx.dim': .4 }, 'o'],
        [.4, { 'upper.rx': .1, 'head.rx': .04, 'rider.crouch': .3, 'board.rx': -.12, 'board.ry': -.05, 'lift.px': -.3, 'lift.py': 0, 'arm.rx': -.15, 'halo.s': .02, 'halo.rz': -.06, 'fx.dim': .2 }, 's'], [.7, { 'board.rx': .03, 'rider.crouch': .1 }, 's'], [1, {}, 'e']]),
        { 'pend.rx': fnk(t => -.6 * Math.exp(-(t - .12) * 7) * Math.sin(Math.max(0, t - .12) * 60) * (t > .12 ? 1 : 0)), 'lock.rz': fnk(t => .5 * Math.exp(-(t - .1) * 6) * Math.sin(t * 70) * (t > .1 ? 1 : 0)), 'tail.ry': fnk(t => .5 * Math.exp(-(t - .1) * 5) * Math.sin(t * 40) * (t > .1 ? 1 : 0)),
          'faceleaf.ry': fnk(t => .6 * Math.exp(-(t - .1) * 5) * Math.sin(t * 36) * (t > .1 ? 1 : 0)), 'lamp.rz': fnk(t => .5 * Math.exp(-(t - .1) * 4) * Math.sin(t * 30) * (t > .1 ? 1 : 0)), 'lid.rz': fnk(t => -.9 * bump(t, .08, .5)), 'jaw.rx': fnk(t => .4 * bump(t, .08, .45)) }),
      ev: [[.05, 'hit', 'heavy']], note: 'The blow slams into it like a door into its frame: the card is knocked aside under it, the whole fan rattles on its hinges, the knocker ring and the padlock and the keys all clatter, and the great body barely gives.' },
    hit_light: { name: 'A knock', len: .75, q: 'now', add: true,
      tr: mg(seq([[0, {}], [.2, { 'upper.rx': -.07, 'head.rx': -.12, 'head.ry': .1, 'board.rx': .1, 'lift.px': -.4, 'halo.rz': .06, 'fx.dim': .25 }, 'o'], [.55, { 'upper.rx': .02, 'board.rx': -.03, 'fx.dim': .08 }, 's'], [1, {}, 'e']]),
        { 'pend.rx': fnk(t => -.4 * Math.exp(-(t - .2) * 8) * Math.sin(Math.max(0, t - .2) * 50) * (t > .2 ? 1 : 0)), 'tail.ry': fnk(t => .25 * Math.exp(-(t - .2) * 6) * Math.sin(t * 40) * (t > .2 ? 1 : 0)) }),
      ev: [[.05, 'hit', 'light']], note: 'A knock on the door: the head tips, the knocker ring swings and the keys chime. It does not give a step.' },
    cruise: S => ({ name: 'Cruise (a gate carried)', len: 2, loop: true, q: 'beat', mood: true,
      tr: merge(ex(2, .8), { 'lift.py': osc(.45, 1, 0), 'lift.rz': osc(.008, 1, .1), 'rider.crouch': .06, 'upper.rx': .05, 'torso.sy': osc(.01, 1, 0), 'head.rx': -.04, 'head.ry': osc(.06, 1, 0), 'armL.rx': { k: [[0, -.3]], o: [[.04, 1, 0]] }, 'armL.rz': .1, 'armR.rx': .1, 'armR.rz': -.1,
        'arm.rx': { k: [[0, .06]], o: [[.05, 1, .5]] }, 'halo.s': .02, 'tail.rx': { k: [[0, .3]], o: [[-.06, 1, 0]] }, 'tail.ry': osc(.1, 1, 0), 'fx.trail': .6 }),
      note: 'It rides like a gate being carried through the air: no pumping, the small door held level, the fan trailing out behind and the keys streaming along its back.' }),
    ollie: S => ({ name: 'Ollie (the door heaves up)', len: 1.5, unit: 'sim', q: 'now',
      tr: seq([[0, { 'upper.rx': .12, 'rider.crouch': .5, 'armL.rx': -.3, 'halo.s': -.05 }], [.12, { 'upper.rx': -.05, 'rider.crouch': -.1, 'rider.py': 1.5, 'board.rz': .35, 'armL.rz': .9, 'armR.rz': -.9, 'arm.rx': -.5, 'halo.s': .14, 'tail.rx': .4, 'demo.py': 4 }, 'o'],
        [.34, { 'rider.py': 3, 'rider.crouch': .3, 'board.py': 1.8, 'board.rz': -.04, 'armL.rz': 1.1, 'armR.rz': -1.1, 'arm.rx': -.7, 'halo.s': .2, 'demo.py': 14 }, 'o'],
        [.62, { 'rider.py': 2.4, 'rider.crouch': .3, 'board.py': 1.4, 'armL.rz': .9, 'armR.rz': -.9, 'halo.s': .14, 'demo.py': 15 }, 's'],
        [.88, { 'rider.crouch': .55, 'upper.rx': .15, 'armL.rz': .4, 'armR.rz': -.4, 'halo.s': 0, 'demo.py': 2 }, 'i'], [1, {}, 'e']]),
      ev: [[.12, 'pop'], [.88, 'land']], note: 'The great gate heaves up off the card in one slow lift, the fan opening wide behind it and the keys swinging out, then comes down heavy.' }),
    air: S => ({ name: 'In the air (the fan spread)', len: 2, loop: true, q: 'now',
      tr: merge(ex(2, .8), { 'rider.crouch': .12, 'rider.py': { k: [[0, 1.2]], o: [[.3, 1, .25]] }, 'board.py': .8, 'armL.rz': { k: [[0, 1.1]], o: [[.06, 1, 0]] }, 'armR.rz': { k: [[0, -1.1]], o: [[.06, 1, .5]] }, 'arm.rx': { k: [[0, -.5]], o: [[.06, 1, .2]] },
        'head.rx': -.12, 'halo.s': { k: [[0, .2]], o: [[.02, 1, 0]] }, 'tail.rx': .4, 'tail.ry': osc(.2, 1, 0), 'board.rz': osc(.03, 1, .1), 'lift.py': osc(.4, 1, 0), 'demo.py': { k: [[0, 14]], o: [[1.2, 1, 0]] } }),
      note: 'Hanging in the air with its arms open like a gate swung wide, the fan of doors spread to its full width and the keys streaming up its back.' }),
    land: S => ({ name: 'Land (a door set in its frame)', len: 1, unit: 'beat', q: 'now',
      tr: seq([[0, { 'demo.py': 3 }], [.14, { 'rider.crouch': .45, 'upper.rx': .14, 'armL.rx': -.6, 'armR.rx': .2, 'arm.rx': .2, 'halo.s': -.08, 'board.rz': -.04, 'lift.py': -1.4, 'demo.py': 0, 'tail.rx': .4, 'fx.glow': .5 }, 'i'],
        [.5, { 'rider.crouch': .12, 'upper.rx': .04, 'halo.s': .02, 'lift.py': .3 }, 'o'], [1, {}, 'e']]),
      ev: [[.14, 'land', 'light']], note: 'It settles onto the card like a door swung into its frame: one deep give, the fan shivering shut and open again.' }),
    land_heavy: S => ({ name: 'Land, heavy (the gate slams)', len: 1.5, unit: 'beat', q: 'now',
      tr: seq([[0, { 'demo.py': 10 }], [.12, { 'rider.crouch': .75, 'upper.rx': .24, 'head.rx': .12, 'armL.rx': -.9, 'armR.rx': .3, 'arm.rx': .3, 'halo.s': -.14, 'halo.rz': .08, 'board.rz': -.07, 'lift.py': -3.2, 'demo.py': 0, 'tail.rx': .7, 'fx.glow': 1.3 }, 'i'],
        [.45, { 'rider.crouch': .6, 'upper.rx': .2, 'halo.s': .02, 'halo.rz': -.04, 'tail.rx': -.1, 'lift.py': -2.4, 'fx.glow': .4 }, 's'], [.82, { 'rider.crouch': .12, 'upper.rx': .03, 'halo.s': 0, 'lift.py': .2, 'tail.rx': 0 }, 'x'], [1, {}, 's']]),
      ev: [[.12, 'land', 'heavy'], [.13, 'element']], note: 'It comes down like a great gate slammed in its frame: a long deep give, the fan rattling shut, the keys swinging, then a slow rise with the doors easing open again.' }),
    kickflip: S => ({ name: 'Kickflip (the trapdoor)', len: 1.5, unit: 'sim', q: 'now', wrap: true,
      tr: mg(seq([[0, { 'upper.rx': .12, 'rider.crouch': .4, 'halo.s': -.05 }], [.1, { 'rider.py': 1.8, 'rider.crouch': -.1, 'armL.rz': 1.2, 'armR.rz': -1.2, 'arm.rx': -.4, 'halo.s': .1, 'demo.py': 5 }, 'o'],
        [.42, { 'rider.py': 4, 'rider.crouch': .25, 'board.py': 1.8, 'upper.rx': .05, 'head.rx': .3, 'armL.rz': 1.6, 'armR.rz': -1.6, 'arm.rx': -.8, 'halo.s': .22, 'demo.py': 15 }, 'o'],
        [.72, { 'rider.py': 2.4, 'rider.crouch': .3, 'board.py': 1.2, 'armL.rz': 1, 'armR.rz': -1, 'halo.s': .1, 'demo.py': 11 }, 's'], [.88, { 'rider.crouch': .45, 'upper.rx': .15, 'halo.s': 0, 'demo.py': 2 }, 'i'], [1, {}, 'e']]),
        { 'board.rx': [[0, 0], [.1, 0], [.78, -TAU, 's'], [1, -TAU]], 'halo.rz': fnk(t => .3 * bump(t, .1, .86) * Math.sin((t - .1) / .76 * TAU)), 'tail.ry': fnk(t => .5 * Math.sin(t * TAU * 2) * bump(t, .1, .9)) }),
      ev: [[.1, 'pop'], [.12, 'trick', 'Kickflip'], [.86, 'land']], note: 'The card turns once along its length under it like a trapdoor swinging open and shut, while the giant hangs above it with the fan swung wide.' }),
    method: S => ({ name: 'Method (the gate flung open)', len: 2, unit: 'sim', q: 'now', hold: [.28, .72],
      tr: mg(seq([[0, { 'rider.crouch': .3 }], [.12, { 'rider.py': 1.8, 'armL.rz': 1.2, 'armR.rz': -1.2, 'halo.s': .1, 'demo.py': 5 }, 'o'],
        [.28, { 'rider.py': 3.2, 'rider.crouch': .35, 'upper.rx': -.3, 'head.rx': -.3, 'armL.rz': 2.4, 'armR.rz': -2.4, 'armL.rx': .3, 'arm.rx': -1.1, 'board.rx': .55, 'board.rz': .18, 'board.py': 2.2, 'halo.s': .34, 'lid.rz': -1.3, 'demo.py': 14, 'fx.glow': 1.4 }, 'o'],
        [.72, { 'rider.py': 3, 'rider.crouch': .4, 'upper.rx': -.32, 'head.rx': -.32, 'armL.rz': 2.5, 'armR.rz': -2.5, 'armL.rx': .35, 'arm.rx': -1.2, 'board.rx': .58, 'board.rz': .2, 'board.py': 2.2, 'halo.s': .36, 'lid.rz': -1.3, 'demo.py': 15, 'fx.glow': 1.5 }, 's'],
        [.88, { 'rider.crouch': .45, 'halo.s': .02, 'demo.py': 2 }, 'i'], [1, {}, 'e']]),
        { 'halo.rz': { k: [[0, 0]], o: [[.09, 2, 0]], env: [[0, 0], [.3, 1], [.72, 1], [.88, 0]] }, 'tail.rx': fnk(t => .5 * bump(t, .2, .9)) }),
      ev: [[.12, 'pop'], [.28, 'trick', 'Method'], [.88, 'land']], note: 'Arched back with all its arms flung wide, the card tilted up behind it like a door flung back on its hinge, the fan spread to its full width and the eye wide open.' }),
    boardslide: S => ({ name: 'Boardslide (a door across the rail)', len: 2, loop: true, q: 'now',
      tr: merge(ex(2, .7), { 'board.ry': PI / 2, 'upper.ry': -.4, 'head.ry': -.35, 'rider.crouch': .12, 'armL.rz': { k: [[0, 1.1]], o: [[.05, 1, 0]] }, 'armR.rz': { k: [[0, -1.1]], o: [[.05, 1, .5]] }, 'arm.rx': -.3,
        'halo.s': .06, 'lift.rz': osc(.015, 2, 0), 'tail.rx': .3, 'fx.trail': .6, 'fx.glow': { k: [[0, .4]], o: [[.3, 2, 0, 2]] } }),
      bal: { 'upper.rx': .2, 'lift.rx': .1, 'armL.rz': .5, 'armR.rz': .5 }, note: 'The card turned across the rail and the giant standing square on it like a door laid across a threshold, arms out for balance and the fan spread behind.' }),
    stun: { name: 'Stunned (the frame shakes)', len: 4, loop: true, q: 'now',
      tr: merge(ex(4, 1), { 'board.rx': osc(.3, 4, 0), 'board.rz': osc(.16, 3, .2), 'board.ry': osc(.14, 2, .5), 'lift.py': { k: [[0, -1.2]], o: [[.8, 4, 0, 1]] }, 'rider.crouch': .2, 'upper.rx': osc(-.08, 4, .1), 'upper.rz': osc(.06, 2, .3),
        'armL.rz': { k: [[0, .9]], o: [[.3, 4, 0]] }, 'armR.rz': { k: [[0, -.9]], o: [[.3, 4, .3]] }, 'arm.rx': osc(.2, 4, 0), 'head.ry': osc(.2, 2, 0), 'halo.rz': osc(.12, 4, 0), 'halo.s': -.05, 'pend.rx': osc(.4, 4, 0), 'tail.ry': osc(.5, 4, 0), 'fx.dim': .3, 'fx.trail': -.4 }),
      note: 'The card stalls and wobbles and the whole frame of the god shakes in it like a door in an earthquake: the fan rattles on its hinges, the knocker rings and the keys clatter. It never falls.' },
    mouth_exit: S => ({ name: 'Ride out of the Great Door', len: 10, q: 'bar', unit: 'mouth', mouthOpen: 3,
      tr: seq([[0, { 'upper.rx': .3, 'head.rx': .5, 'armL.rx': -.5, 'armR.rx': .3, 'arm.rx': .25, 'halo.s': -.35, 'fx.glow': 1.3, 'lift.py': -1 }], [.3, { 'upper.rx': .3, 'head.rx': .46, 'armL.rx': -.5, 'armR.rx': .3, 'arm.rx': .25, 'halo.s': -.3, 'fx.glow': 1.4, 'lift.py': -.8 }, 's'],
        [.45, { 'upper.rx': .18, 'head.rx': .2, 'armL.rx': -.4, 'halo.s': -.1, 'lid.rz': -.7, 'fx.glow': 1.2, 'lift.py': -.3 }, 's'], [.62, { 'upper.rx': -.04, 'head.rx': -.14, 'armL.rx': -.2, 'armR.rx': 0, 'arm.rx': 0, 'halo.s': .12, 'lid.rz': -1.2, 'fx.trail': 2, 'fx.glow': 1.6, 'lift.py': 0 }, 'o'],
        [.8, { 'upper.rx': 0, 'head.rx': 0, 'lid.rz': -.4, 'halo.s': .05, 'fx.trail': 1, 'fx.glow': .5 }, 's'], [1, {}, 's']]),
      ev: [[0, 'mouth_rise'], [.3, 'mouth_open'], [.62, 'mouth_out']], note: 'Bowed and folded small inside the vortex, it is drawn out of the lips as the card clears them, and unfolds: the head lifts, the fan of doors opens behind it and the eye uncovers.' })
  }
});
// every armR move is copied onto the key it holds
for (const id in M.CAST.doorwright.clips) { const o = M.CAST.doorwright.clips[id];
  if (typeof o === 'function') M.CAST.doorwright.clips[id] = (S, base, C) => coupleKey(o(S, base, C)); else coupleKey(o); }
})(typeof window !== 'undefined' ? window : globalThis);
// ---------- Motion cast: The Looking Sky, the Sky That Looks Back (Court god 2 of 5, the vortex skies that look back). DESIGN ONLY.
// Parts (every skin, same names; a skin lacks some, the engine skips them): card trail legs torso cape head armL held armR, plus the head's own lid (the great eyelid, lid.pz > 0 slides it
//   out over the whirlpool: 9 is shut, 5 is heavy-lidded) and ringA (the four spiral arms round the head); halo (the silhouette piece behind the head: dish of moons, sun fan, big moon, anvil,
//   crescent, hole, sun; halo.s opens it, halo.rz turns it); skin pieces drowse (the drooping lid), bough, auraA (curtains), bolts, peek (the back eye's lid: peek.px > 0 slides it open),
//   orbA (ring of eyes), tide, sunburst (spikes), kites (hung on the open hand), scarf (streamers), stalks, auraB (six lids), ringB (ring of eyes at the waist) and sigil (the Seal under the card).
//   armL (+x, the front arm) holds up the eclipse (its own part, held): every armL move is copied onto it here so it stays in the hand (the hand is (6, 2.3, 9.2) from the shoulder;
//   armL.rx -.9 with armL.ry -.9 and armL.rz -.3 puts it in front of the face: it hides behind it). armR (-x) hangs open with an eye in the palm facing you; armR.rz < 0 lifts it out sideways with the
//   palm still to you. kites hang on armR's hand in the kite skin and are copied the same way.
// How it moves: colossal and utterly calm. It barely rides: it hangs over the card and watches. The head turns like a lamp, the lid slides over the great iris on the beat, the vortex arms and the
//   wheel of moons turn on their own, the cape of weather streams. It rarely uses its arms; when it does they are huge and slow. And then, once in a while, everything turns to look at you at once.
//   Court tempo 62 / 68 / 54: it owns the slowest beat in the game.
(function (G) {
'use strict';
const M = G.DSMotion, { poses, merge, osc, TAU, PI } = M;
const seq = list => { const tr = poses(list, { keep: true }), last = list[list.length - 1][1]; for (const c in tr) if (!(c in last)) tr[c][tr[c].length - 1][1] = 0; return tr; };
const fnk = (f, n) => { n = n || 120; const k = []; for (let i = 0; i <= n; i++) k.push([i / n, f(i / n), 'l']); return k; };
const bump = (t, a, b) => t <= a || t >= b ? 0 : Math.sin(PI * (t - a) / (b - a));
const turn = (t0, t1, r, e) => [[0, 0], [t0, 0], [t1, r, e || 'x'], [Math.min(1, t1 + .004), 0, 'h']];
// add track sets together (a channel named in two sets is summed by sampling), for the one-shots
const mg = (...sets) => { const o = {}; for (const t of sets) for (const c in t) o[c] = c in o ? ((a, b) => fnk(x => M.at(a, x, 1) + M.at(b, x, 1), 192))(o[c], t[c]) : t[c]; return o; };

// ---- the eclipse (held) stays in the front hand, the palm-hung kites stay on the back hand: copy every arm turn onto the part, moved round the shoulder
const HAND = { held: ['armL', [6, 2.3, 9.2]], kites: ['armR', [-5.4, -18.9, 4.6]] };
function couple(c) {
  if (!c || !c.tr || c._ls) return c; c._ls = true; const tr = c.tr, N = 160;
  for (const part in HAND) { const arm = HAND[part][0], H = HAND[part][1];
    if (!(tr[arm + '.rx'] || tr[arm + '.ry'] || tr[arm + '.rz'])) continue;
    const g = (ch, t) => tr[ch] ? M.at(tr[ch], t, 1) : 0, out = { px: [], py: [], pz: [], rx: [], ry: [], rz: [] };
    for (let i = 0; i <= N; i++) { const t = i / N, a = g(arm + '.rx', t), b = g(arm + '.ry', t), z = g(arm + '.rz', t);
      let x = H[0], y = H[1], w = H[2], x1 = x * Math.cos(z) - y * Math.sin(z), y1 = x * Math.sin(z) + y * Math.cos(z); x = x1; y = y1;
      x1 = x * Math.cos(b) + w * Math.sin(b); const w1 = -x * Math.sin(b) + w * Math.cos(b); x = x1; w = w1;
      y1 = y * Math.cos(a) - w * Math.sin(a); const w2 = y * Math.sin(a) + w * Math.cos(a); y = y1; w = w2;
      out.px.push(x - H[0]); out.py.push(y - H[1]); out.pz.push(w - H[2]); out.rx.push(a); out.ry.push(b); out.rz.push(z); }
    for (const ax of ['px', 'py', 'pz', 'rx', 'ry', 'rz']) { const ch = part + '.' + ax, old = tr[ch];
      tr[ch] = fnk(t => out[ax][Math.round(t * N)] + (old ? M.at(old, t, 1) : 0), N); } }
  return c; }
// the shared moves are made by m2-lib for everyone: for this god alone (its style says coupleHeld) the eclipse is kept in the hand in every one of them
if (M.LIB && !G._lsHooked) { G._lsHooked = true;
  for (const id in M.LIB) { const L = M.LIB[id], g = L.gen; if (typeof g !== 'function') continue; L.gen = function (S, C) { const c = g.apply(this, arguments); return S && S.coupleHeld ? couple(c) : c; }; } }

// ---- every extra the ten skins can carry, alive on the beat. L beats; k how much; env fades it in and out for a one-shot (so it starts and ends at rest)
const ex = (L, k, env) => { k = k == null ? 1 : k; const c = Math.max(1, Math.round(L / 4)), T = o => env ? { o, env } : { o };
  return {
    'ringA.rz': T([[.2 * k, c, 0]]), 'ringA.s': T([[.03 * k, c, .25]]), 'halo.rz': T([[.03 * k, c, 0]]), 'halo.ry': T([[.05 * k, c, .25]]), 'halo.s': T([[.014 * k, c, .1]]),
    'drowse.rx': T([[.07 * k, c, .2]]), 'bough.rz': T([[.05 * k, c, .1]]), 'bough.rx': T([[.04 * k, 2 * c, .3]]), 'auraA.ry': T([[.14 * k, c, 0]]), 'auraA.sy': T([[.03 * k, c, .2]]),
    'bolts.rz': T([[.04 * k, c, .5]]), 'orbA.rz': T([[.1 * k, c, 0]]), 'orbA.s': T([[.02 * k, c, .3]]), 'tide.ry': T([[.08 * k, c, 0]]), 'tide.sx': T([[.03 * k, c, .25]]), 'tide.sz': T([[.025 * k, c, .6]]),
    'sunburst.rz': T([[.14 * k, c, 0]]), 'kites.rz': T([[.07 * k, c, .1]]), 'kites.rx': T([[.05 * k, 2 * c, .4]]), 'scarf.ry': T([[.15 * k, c, 0]]), 'scarf.rz': T([[.1 * k, 2 * c, .3]]),
    'stalks.rz': T([[.05 * k, c, .2]]), 'stalks.rx': T([[.04 * k, 2 * c, .5]]), 'auraB.s': T([[.025 * k, c, 0]]), 'auraB.rx': T([[.03 * k, c, .3]]),
    'ringB.ry': T([[.12 * k, c, 0]]), 'sigil.ry': T([[.1 * k, c, .3]]), 'sigil.s': T([[.012 * k, c, 0]]), 'cape.rx': T([[.05 * k, c, .2]]), 'cape.rz': T([[.04 * k, 2 * c, .6]]),
    'peek.px': env ? { o: [[.6 * k, c, -.25]], env } : { k: [[0, .6 * k]], o: [[.6 * k, c, -.25]] } }; };
// the great lid sliding over the iris: blink(L, [beats]) shuts and opens on each beat given (amp 9 is shut, 5 is half)
const blink = (L, list, amp, dur) => { amp = amp == null ? 9 : amp; dur = dur || 1; const k = [[0, 0]];
  for (const b of list) k.push([(b - .05) / L, 0, 's'], [(b + .3 * dur) / L, amp, 's'], [(b + .5 * dur) / L, amp, 's'], [(b + 1.0 * dur) / L, 0, 's']); k.push([1, 0, 's']); return { 'lid.pz': k }; };
const GLOW = (L, a) => ({ k: [[0, .3]], o: [[-(a == null ? .22 : a), Math.max(1, Math.round(L / 4)), 0, 2]] });
// a lean of the whole standing body from the feet (the robe leans part of the way, so the join at the waist does not shear)
const LEAN = a => ({ 'upper.rx': a, 'legs.rx': a * .55 }), LEANZ = a => ({ 'upper.rz': a, 'legs.rz': a * .55 });
const HIDE = k => { k = k == null ? 1 : k; return { 'armL.rx': -1.0 * k, 'armL.ry': -.9 * k, 'armL.rz': -.3 * k }; };     // the eclipse in front of the face
const OPEN = a => ({ 'armL.rz': a, 'armR.rz': -a });
const PALM = { 'armR.rz': -1.15, 'armR.rx': -.3 };                                                                 // the back hand lifted out, the eye in the palm to you
const BIG = (a, b, c) => ({ 'halo.s': a, 'ringA.s': b, 'auraB.s': c });                                              // the pieces behind and round the head swell open
const MEET = 'You have looked up at me every day of your life. Today I look back.';
const L8 = 8, L24 = 24, b = (n, L) => n / L;

M.cast('lookingsky', {
  name: 'The Looking Sky', about: 'Colossal and utterly calm: it hangs over the card and watches. The head turns like a lamp, the lid slides over the great iris on the beat, the vortex arms and the wheel of moons turn on their own; then everything turns to look at you at once.',
  style: { w: .85, snap: .1, float: .55, flair: .65, bounce: .04, lean: .15, tuck: .1, arms: 'prop', spin: 1, el: 'Dark', glow: 0x3ee0cc, accent: 0xf4cf73, coupleHeld: true, noSpin: ['halo', 'held'] },
  clips: {
    idle: S => ({ len: 4, loop: true, q: 'bar', mood: true, name: 'Idle, watching',
      tr: mg(ex(4, 1), blink(4, [2.5]), {
        'lift.py': osc(.9, 1, 0), 'lift.rx': osc(.012, 1, .25), 'lift.rz': osc(.008, 1, 0), 'rider.crouch': { k: [[0, .04]], o: [[-.02, 4, 0, 2]] }, 'upper.rx': { k: [[0, .03]], o: [[-.008, 4, .05, 2]] },
        'torso.sy': osc(.012, 1, .1), 'legs.sx': osc(.01, 1, 0), 'legs.sz': osc(.01, 1, .25), 'legs.rz': osc(.012, 1, .3),
        'head.ry': { k: [[0, .12]], o: [[.34, 1, 0], [.08, 2, .3]] }, 'head.rx': { k: [[0, .03]], o: [[-.03, 4, .1, 2]] }, 'head.rz': osc(.05, 1, .25),
        'armL.rx': { k: [[0, -.06]], o: [[.03, 2, 0]] }, 'armL.ry': osc(.03, 1, .2), 'armR.rz': { k: [[0, -.06]], o: [[.03, 2, .3]] }, 'armR.rx': osc(.05, 1, .1), 'fx.glow': GLOW(4) }),
      note: 'It hangs over the card holding the eclipse up and does not move. The head slowly sweeps across the road and back, the great lid slides shut and open once a bar, the spiral arms and moons turn, the cape of weather breathes.' }),
    fidget_a: S => { const L = L8, B = n => n / L;
      const tr = mg(seq([[0, {}], [B(1), { 'head.rx': -.42, 'head.ry': -.3, ...LEAN(-.03), 'halo.s': .1, 'ringA.s': .1 }, 'x'], [B(3), { 'head.rx': -.4, 'head.ry': .25, ...LEAN(-.03), 'halo.s': .16, 'ringA.s': .15, 'auraB.s': .15, 'fx.glow': 1.1 }, 's'],
        [B(4), { 'head.rx': -.1, 'head.ry': -1.15, ...LEAN(-.02), 'halo.s': .1, 'ringA.s': 0, 'auraB.s': .1, 'fx.glow': .5 }, 'x'], [B(5.5), { 'head.rx': -.05, 'head.ry': -1.2, 'halo.s': .08, 'fx.glow': .6 }, 's'],
        [B(6.5), { 'head.rx': .25, 'head.ry': .2, 'head.rz': .18, 'halo.s': 0, 'auraB.s': 0, 'fx.glow': .3 }, 'x'], [B(7.5), { 'head.rx': .05, 'head.ry': .1, 'head.rz': 0 }, 's'], [1, {}, 's']]),
        { 'ringA.rz': turn(B(1), B(5), PI), 'halo.rz': fnk(t => .35 * bump(t, B(1), B(5.5)) * Math.sin((t - B(1)) / (B(5.5) - B(1)) * TAU)),
          'sunburst.rz': turn(B(1), B(5), PI), 'orbA.rz': turn(B(1), B(5), -PI), 'lid.pz': blink(L, [3.2, 6.4, 7.0], 9, .5)['lid.pz'] },
        ex(L, .8, [[0, 0], [.1, 1], [.9, 1], [1, 0]]));
      return { name: 'The slow survey', len: L, q: 'bar', tr, ev: [[B(3), 'glyph'], [B(4), 'glyph']],
        note: 'It tips its head back to look at its own sky, the vortex arms and the wheel of moons turning one full round; then the head swings slowly right round to the eye on its other side, and settles back on you with a double blink.' }; },
    fidget_b: S => { const L = L8, B = n => n / L;
      const tr = mg(seq([[0, {}], [B(1.5), { ...HIDE(1.1), 'head.rx': .22, 'head.ry': .1, ...LEAN(.04), 'fx.dim': .2 }, 'x'], [B(3), { ...HIDE(1.1), ...PALM, 'head.rx': .15, 'head.rz': .2, 'head.ry': .12, 'fx.dim': .25 }, 's'],
        [B(4.2), { ...HIDE(.7), ...PALM, 'armR.rz': -1.3, 'head.rz': -.16, 'head.ry': -.25, 'head.rx': .1, 'fx.dim': .15 }, 's'],
        [B(5), { 'armL.rz': 1.7, 'armL.rx': -.3, 'armL.ry': .1, 'armR.rz': -1.5, 'armR.rx': -.2, 'head.rx': -.25, 'head.rz': 0, 'head.ry': .1, 'halo.s': .22, 'ringA.s': .2, 'auraB.s': .2, 'fx.dim': 0, 'fx.glow': 1.5 }, 'b'],
        [B(6.4), { 'armL.rz': .5, 'armL.rx': -.3, 'armR.rz': -.3, 'armR.rx': 0, 'head.rx': 0, 'halo.s': .06, 'ringA.s': .05, 'auraB.s': .05, 'fx.glow': .5 }, 's'], [B(7.5), { 'armL.rz': .05, 'armL.rx': -.06, 'head.ry': .1 }, 's'], [1, {}, 's']]),
        { 'ringA.rz': turn(B(4.8), B(7), PI), 'lid.pz': blink(L, [2.2, 5.3, 6.4], 9, 1)['lid.pz'] },
        ex(L, .7, [[0, 0], [.1, 1], [.9, 1], [1, 0]]));
      return { name: 'Hides behind the eclipse', len: L, q: 'bar', tr, ev: [[B(5), 'glyph']],
        note: 'It lifts the eclipse in front of its face and the light dims; the palm eye lifts out and watches you over the top of it, the head tilting one way and the other. Then the eclipse sweeps aside and the whole sky opens at once, wide and staring.' }; },
    taunt: S => ({ name: 'The slow blink', len: 2, q: 'beat',
      tr: mg(seq([[0, {}], [.25, { ...PALM, 'armR.rz': -.8, 'head.rz': .22, 'head.rx': -.08, 'head.ry': .2, 'halo.s': .08, 'fx.glow': .8 }, 'x'], [.6, { ...PALM, 'armR.rz': -.85, 'head.rz': .24, 'head.rx': .1, 'head.ry': .2, 'halo.s': .12, 'ringA.s': .15, 'fx.glow': 1.4 }, 's'], [1, {}, 's']]),
        { 'lid.pz': [[0, 0], [.2, 0, 's'], [.42, 9, 's'], [.6, 9, 's'], [.85, 0, 's'], [1, 0]], 'ringA.rz': turn(.2, .95, PI) }),
      ev: [[.25, 'taunt']], note: 'It lifts the open hand with the eye in the palm, tips its great head to one side, and slowly slides the lid shut over the iris and open again, looking at you the whole time it does it.' }),
    signature: S => { const L = 3, B = n => n / L;
      const tr = mg(seq([[0, { 'rider.crouch': .55, ...LEAN(.06), 'head.rx': .25, ...HIDE(.6), 'halo.s': -.06 }],
        [B(.5), { 'rider.crouch': -.1, 'rider.py': 3, ...LEAN(-.03), 'head.rx': -.15, 'armL.rz': 1.5, 'armL.rx': -.2, 'armR.rz': -1.5, ...BIG(.14, .15, .12), 'board.rz': .15, 'demo.py': 10, 'fx.glow': 1 }, 'o'],
        [B(1.25), { 'rider.py': 6, 'board.py': 3, 'rider.crouch': .05, ...LEAN(-.06), 'head.rx': -.45, 'armL.rz': 2.6, 'armL.rx': -.15, 'armR.rz': -2.7, 'armR.rx': -.15, ...BIG(.32, .4, .32), 'board.rz': 0, 'demo.py': 24, 'fx.glow': 2, 'fx.trail': 2, 'cape.rx': -.5 }, 'q'],
        [B(1.9), { 'rider.py': 5.6, 'demo.py': 25, 'head.rx': -.4, 'armL.rz': 2.5, 'armR.rz': -2.6, ...BIG(.36, .4, .34), 'fx.glow': 2 }, 's'],
        [B(2.5), { 'rider.py': 0, 'board.py': 0, 'rider.crouch': .5, ...LEAN(.08), 'head.rx': .22, 'armL.rz': .9, 'armL.rx': -.4, 'armR.rz': -.7, ...BIG(.1, .1, .08), 'demo.py': 0, 'lift.py': -1.3, 'fx.glow': 1.2, 'fx.trail': .5 }, 's'],
        [B(2.75), { 'rider.crouch': .15, 'armL.rz': .1, 'armR.rz': -.1, 'lift.py': -.3, 'fx.glow': .3 }, 's'], [1, {}, 'e']]),
        { 'demo.ry': turn(B(.5), B(2.4), TAU), 'head.ry': turn(B(.5), B(2.4), -TAU), 'board.rx': turn(B(.6), B(2.2), -TAU, 's'),
          'ringA.rz': turn(B(.3), B(2.6), PI), 'halo.rz': fnk(t => .6 * bump(t, B(.4), B(2.5)) * Math.sin((t - B(.4)) / (B(2.5) - B(.4)) * TAU)), 'sunburst.rz': turn(B(.3), B(2.6), PI), 'orbA.rz': turn(B(.3), B(2.6), -PI), 'ringB.ry': turn(B(.3), B(2.6), TAU),
          'auraA.ry': fnk(t => .7 * bump(t, B(.4), B(2.5)) * Math.sin((t - B(.4)) / (B(2.5) - B(.4)) * TAU)), 'bough.rz': fnk(t => .35 * bump(t, B(.4), B(2.6)) * Math.sin((t - B(.4)) / (B(2.6) - B(.4)) * TAU * 1.5)),
          'scarf.rz': fnk(t => .6 * bump(t, B(.4), B(2.6)) * Math.sin(t * TAU * 2)), 'kites.rz': fnk(t => .5 * bump(t, B(.4), B(2.6)) * Math.sin(t * TAU * 2 + 1)), 'stalks.rz': fnk(t => .3 * bump(t, B(.4), B(2.6)) * Math.sin(t * TAU * 2)),
          'tide.sx': fnk(t => .18 * bump(t, B(.5), B(2.6))), 'sigil.ry': turn(B(.3), B(2.6), TAU), 'sigil.s': fnk(t => .1 * bump(t, B(.5), B(2.6))), 'peek.px': fnk(t => 2.5 * bump(t, B(.8), B(2.2))), 'drowse.rx': fnk(t => -.3 * bump(t, B(.6), B(2.2))),
          'lid.pz': [[0, 0], [B(1.3), 0], [B(1.5), 9, 's'], [B(1.85), 9, 's'], [B(2.15), 0, 's'], [1, 0]] });
      return { name: 'The Hour It Looks (signature)', len: L, unit: 'sim', q: 'now', grp: 'Specials', tr,
        ev: [[B(.5), 'pop'], [B(.55), 'trick', 'The Hour It Looks'], [B(1.25), 'glyph'], [B(1.5), 'element'], [B(2.5), 'land', 'special']],
        note: 'It rises with the eclipse flung wide and the eye-palm lifted, the card turning slowly over beneath it, and at the top the whole sky opens round it: the wheel of moons and the vortex arms spin out to their full spread and the great lid slides shut once and open. It turns a full circle in the air with its head turning against it so its eyes never leave you, and settles back onto the card.' }; },
    story_entrance: S => { const L = L24, B = n => n / L;
      const FOLD = { 'rider.crouch': 1, ...LEAN(.4), 'head.rx': .65, ...HIDE(.5), 'armR.rx': -.6, 'armR.rz': -.2, ...BIG(-.4, -.35, -.4), 'fx.dim': .55, 'lift.py': -1 };
      const tr = mg(seq([[0, FOLD], [B(3.5), { ...FOLD, 'fx.dim': .4 }, 's'], [B(4), { ...FOLD, 'rider.crouch': .95, 'fx.dim': .3, 'fx.glow': .6 }, 's'], [B(5.5), { ...FOLD, 'rider.crouch': .6, ...LEAN(.25), 'head.rx': .32, 'fx.dim': .1, 'fx.glow': 1.1, 'lift.py': -.4, ...HIDE(.3) }, 's'],
        [B(7), { 'rider.crouch': .15, ...LEAN(-.02), 'head.rx': -.08, 'armL.rx': -.1, 'armR.rz': -.2, ...BIG(.14, .12, .12), 'fx.glow': 1.3, 'lift.py': 1 }, 'o'], [B(8), { 'rider.crouch': .05, 'head.ry': .1, 'halo.s': .06, 'ringA.s': .05, 'auraB.s': .05, 'fx.glow': .4, 'lift.py': .6 }, 's'],
        [B(10.5), { 'rider.crouch': .05, 'head.ry': .1, 'lift.py': .5, 'fx.glow': .2 }, 's'], [B(11), { 'head.ry': .65, 'head.rx': .1, 'upper.ry': .12 }, 'x'], [B(12), { 'head.ry': -.45, 'head.rx': -.1, 'upper.ry': -.08 }, 'x'],
        [B(13), { ...HIDE(1.1), 'head.ry': .1, 'head.rx': .2, ...LEAN(.05), 'fx.dim': .45, 'halo.s': -.1 }, 'x'], [B(14.6), { ...HIDE(1.1), 'armR.rz': -1.15, 'armR.rx': -.3, 'head.rz': .18, 'head.ry': .1, 'head.rx': .2, 'fx.dim': .6, 'halo.s': -.12 }, 's'],
        [B(15), { 'armL.rz': 1.9, 'armL.rx': -.2, 'armL.ry': .1, 'armR.rz': -1.6, 'armR.rx': -.2, 'head.rz': 0, 'head.ry': .1, 'head.rx': -.3, ...LEAN(-.05), ...BIG(.3, .32, .3), 'fx.dim': 0, 'fx.glow': 2 }, 'b'],
        [B(16.5), { 'armL.rz': 1.5, 'armL.rx': -.3, 'armR.rz': -1.4, 'armR.rx': -.2, 'head.ry': .35, 'head.rx': -.15, ...BIG(.22, .22, .2), 'fx.glow': 1.2 }, 's'],
        [B(17), { 'armL.rz': 1.2, 'armR.rz': -.4, 'armR.rx': -1.9, 'head.ry': .3, 'head.rx': -.2, 'fx.glow': 1.9 }, 'b'], [B(17.7), { 'armR.rx': -1.2, 'armR.rz': -.5, 'fx.glow': 1.1 }, 's'],
        [B(18), { 'armL.rz': .3, 'armL.rx': .6, 'armL.ry': .5, 'armR.rx': -.5, 'armR.rz': -.9, 'rider.crouch': .25, 'head.rx': .2, 'fx.dim': .35, 'fx.glow': 1.2 }, 'o'], [B(18.8), { 'armL.rx': .2, 'armL.rz': .6, 'rider.crouch': .1, 'fx.dim': 0 }, 's'],
        [B(19), { 'armL.rz': 1.0, 'armL.rx': 0, 'armR.rz': -1.0, 'armR.rx': 0, 'rider.crouch': .4, ...LEAN(.08), 'head.rx': .15, 'head.ry': 0, 'fx.glow': 1.9, ...BIG(.2, .2, .35) }, 'b'], [B(19.8), { 'rider.crouch': .15, ...LEAN(0), 'fx.glow': 1 }, 's'],
        [B(20), { 'armL.rz': .9, 'armL.rx': -.4, 'armR.rz': -.9, 'armR.rx': -.4, 'head.rx': -.35, 'head.ry': .2, ...BIG(.34, .3, .3), 'fx.glow': 2 }, 'b'], [B(21.5), { 'armL.rz': .4, 'armR.rz': -.4, 'head.rx': -.05, 'head.ry': .3, ...BIG(.12, .1, .1), 'fx.glow': .8 }, 's'],
        [B(22.6), { 'head.rx': .04, 'head.ry': .15, 'armL.rz': .06, 'armL.rx': -.06, 'armR.rz': -.05, 'armR.rx': 0, 'halo.s': .02, 'ringA.s': 0, 'auraB.s': 0, 'fx.glow': .1, 'lift.py': .2 }, 'x'], [1, {}, 's']]),
        { 'demo.px': [[0, 0], [B(7.5), 0], [B(10.5), 8, 's'], [B(21), 8], [1, 0, 's']],
          'ringA.rz': [[0, 0], [B(5), 0], [B(8), PI * .5, 's'], [B(14.5), PI * .5], [B(16.5), PI, 'x'], [B(16.6), PI], [B(16.604), 0, 'h'], [1, 0]],
          'halo.rz': fnk(t => .4 * bump(t, B(15), B(19)) * Math.sin((t - B(15)) / (B(19) - B(15)) * TAU)), 'sunburst.rz': turn(B(14.8), B(18), PI), 'orbA.rz': turn(B(14.8), B(18), -PI),
          'lid.pz': [[0, 9.5], [B(4), 8, 's'], [B(5.5), 0, 's'], [B(12.4), 0], [B(12.8), 9, 's'], [B(13.4), 9], [B(13.9), 0, 's'], [B(20), 0], [B(20.3), 9, 's'], [B(20.9), 9], [B(21.6), 0, 's'], [1, 0]],
          'kites.rz': fnk(t => .5 * bump(t, B(16.8), B(19.5)) * Math.sin((t - B(16.8)) * L * 2)), 'scarf.rz': fnk(t => .5 * bump(t, B(16.8), B(20)) * Math.sin((t - B(16.8)) * L * 1.6)),
          'tide.sx': fnk(t => .16 * bump(t, B(18.8), B(21.5))), 'ringB.ry': [[0, 0], [B(18.5), 0], [B(21.5), TAU, 'x'], [1, TAU]], 'peek.px': fnk(t => 2.4 * bump(t, B(12.5), B(15.2))) },
        ex(L, .6, [[0, 0], [B(7), 0], [B(8), 1], [B(22), 1], [1, 0]]));
      return { name: 'Out of the Waking Sky, and it looks back', len: L, q: 'bar', mouthOpen: 4, tr, line: MEET,
        ev: [[0, 'mouth_rise'], [B(3), 'mouth_part'], [B(4), 'mouth_open'], [B(5.5), 'mouth_out'], [B(10), 'glyph'], [B(13), 'taunt'], [B(15), 'glyph'], [B(15), 'element'],
          [B(17), 'summon', 'The Faceless Flyer'], [B(18), 'summon', 'The Colour That Fell'], [B(19), 'summon', 'The Many-Eyed Tide'], [B(20), 'summon', 'The Moon That Blinks'], [B(20), 'element']],
        note: 'It rises out of the Waking Sky folded small with every eye shut, the lid slides open on four and it unfolds into the light. It drifts forward and slowly surveys the road, then lifts the eclipse in front of its face and the world dims; it sweeps the eclipse aside and everything turns to look at you at once, the moons and spiral arms spinning wide. It summons four on four beats: the palm eye flicked up for the Faceless Flyer, the eclipse dropped across for the Colour That Fell, both arms thrown down and wide for the Many-Eyed Tide, and one slow blink for the Moon That Blinks.' }; },
    select_pose: S => ({ name: 'Picked: the sky turns to look', len: 8, loop: true, q: 'bar',
      tr: mg(ex(8, 1), blink(8, [5.5]), { 'ringA.rz': osc(.35, 1, 0), 'lift.py': osc(1, 2, 0), 'rider.crouch': { k: [[0, .05]], o: [[-.02, 8, 0, 2]] }, 'upper.ry': { k: [[0, .35]], o: [[.05, 1, 0]] }, 'head.ry': { k: [[0, -.22]], o: [[.1, 1, .2]] },
        'head.rx': { k: [[0, -.04]], o: [[-.02, 8, .1, 2]] }, 'head.rz': osc(.06, 1, 0), 'armL.rx': -.45, 'armL.ry': -.35, 'armL.rz': .1, 'armR.rz': -.5, 'armR.rx': osc(-.05, 2, 0), 'legs.rz': osc(.012, 1, .3),
        'halo.s': { k: [[0, .1]], o: [[.015, 2, 0]] }, 'fx.glow': GLOW(8, .3) }),
      note: 'Three-quarter to you, the eclipse lifted like a shield beside its head and the open hand with the eye in the palm turned out to you. The head turns slowly toward you, the vortex arms sway slowly across the eight beats, the lid slides shut and open once.' }),
    summon_in: S => ({ name: 'Opens the palm and looks', len: 2, q: 'beat',
      tr: mg(seq([[0, {}], [.2, { ...PALM, 'armR.rz': -.7, 'head.rx': -.12, 'head.ry': .25, ...LEAN(-.03), 'halo.s': .08, 'fx.glow': .7 }, 'x'], [.5, { 'armR.rz': -1.35, 'armR.rx': -1.4, 'head.rx': .1, 'head.ry': .3, 'halo.s': .2, 'ringA.s': .2, 'fx.glow': 1.8 }, 'b'], [.75, { 'armR.rz': -.9, 'armR.rx': -.7, 'halo.s': .08, 'fx.glow': .8 }, 's'], [1, {}, 's']]),
        { 'lid.pz': [[0, 0], [.1, 0], [.26, 9, 's'], [.4, 9], [.55, 0, 's'], [1, 0]], 'ringA.rz': [[0, 0], [.15, 0], [.6, TAU * .5, 'x'], [.61, 0, 'h'], [1, 0]] }),
      ev: [[.2, 'glyph'], [.5, 'summon']], note: 'It turns the open hand toward the ground and the eye in the palm looks; the great lid slides shut and open once, and on the beat the summon is looked into being.' }),
    victory: S => { const L = L8, B = n => n / L;
      const tr = mg(seq([[0, {}], [B(1), { 'rider.crouch': .2, ...LEAN(.06), 'head.rx': .2, ...HIDE(.5) }, 's'],
        [B(2), { 'rider.crouch': -.1, 'rider.py': 2, ...LEAN(-.05), 'head.rx': -.4, 'armL.rz': 2.5, 'armL.rx': -.2, 'armR.rz': -2.6, 'armR.rx': -.2, ...BIG(.36, .35, .35), 'lift.py': 3, 'fx.glow': 2, 'cape.rx': -.4 }, 'x'],
        [B(5), { 'rider.py': 1.4, 'head.rx': -.3, 'armL.rz': 2.2, 'armR.rz': -2.3, ...BIG(.28, .3, .28), 'lift.py': 3.4, 'fx.glow': 1.5 }, 's'], [B(6.5), { 'rider.py': 0, 'rider.crouch': .05, ...LEAN(.02), 'head.rx': .1, 'armL.rz': .4, 'armR.rz': -.4, ...BIG(.1, .1, .1), 'lift.py': 1, 'fx.glow': .6 }, 's'],
        [B(7.5), { 'armL.rz': .05, 'armL.rx': -.06, 'armR.rz': -.05, 'head.rx': .03, 'lift.py': .3, 'fx.glow': .1 }, 's'], [1, {}, 's']]),
        { 'demo.ry': turn(B(2), B(6), TAU, 's'), 'head.ry': fnk(t => -M.at(turn(B(2), B(6), TAU, 's'), t, 1) + .1 * bump(t, B(2), B(6)), 200),
          'ringA.rz': turn(B(1.5), B(6), PI), 'halo.rz': fnk(t => .3 * bump(t, B(2), B(6.5)) * Math.sin((t - B(2)) / (B(6.5) - B(2)) * TAU)), 'lid.pz': blink(L, [6.2])['lid.pz'] },
        ex(L, 1, [[0, 0], [.2, 1], [.85, 1], [1, 0]]));
      return { name: 'Victory: the whole sky opens', len: L, q: 'bar', tr, ev: [[B(2), 'victory'], [B(4), 'glyph']],
        note: 'It rises a little off the card and throws both arms up with the eclipse overhead; the wheel of moons, the vortex arms and every lid behind it open to their fullest, and it turns one slow full circle with its eyes never leaving you before the lid slides shut once and it settles.' }; },
    defeat: { name: 'Defeat: the great eye closes', len: 8, q: 'bar', keepEnd: true,
      tr: seq([[0, {}], [.08, { ...LEAN(-.15), 'head.rx': -.4, 'lift.px': -2, 'board.rx': .2, 'armL.rz': 1.3, 'armR.rz': -1.0, ...BIG(.16, .12, .12), 'halo.rz': .12, 'fx.dim': .3 }, 'o'],
        [.3, { 'rider.crouch': 1.1, ...LEAN(.42), 'head.rx': .55, 'armL.rx': .7, 'armL.rz': .5, 'armR.rx': .3, 'armR.rz': -.1, ...BIG(-.25, -.3, -.4), 'halo.rz': -.2, 'ringA.rz': -.3, 'lid.pz': 4, 'board.rx': -.05, 'lift.px': 0, 'lift.py': -4, 'fx.dim': .55, 'fx.trail': -1 }, 's'],
        [.6, { 'rider.crouch': 1.2, ...LEAN(.45), 'head.rx': .62, 'head.ry': .15, 'armL.rx': .8, 'armL.rz': .45, 'armR.rx': .3, 'armR.rz': -.08, ...BIG(-.3, -.35, -.45), 'halo.rz': -.25, 'ringA.rz': -.5, 'lid.pz': 8.5, 'lift.py': -6.5, 'fx.dim': .72, 'fx.trail': -1 }, 's'],
        [1, { 'rider.crouch': 1.2, ...LEAN(.46), 'head.rx': .64, 'head.ry': .15, 'armL.rx': .85, 'armL.rz': .45, 'armR.rx': .3, 'armR.rz': -.08, ...BIG(-.32, -.38, -.48), 'halo.rz': -.27, 'ringA.rz': -.55, 'lid.pz': 8.5, 'lift.py': -7.5, 'fx.dim': .8, 'fx.trail': -1 }, 's']]),
      ev: [[.05, 'ko'], [.1, 'defeat']], note: 'Struck, it flings the eclipse wide; then it sinks to its knees on the sinking, dimming card, the head bowed, the eclipse lowered, the wheel of moons sagging and the vortex arms slowing and stopping, and the great lid slides slowly shut over the iris. It stays on the card.' },
    meet_talk: S => ({ name: 'Speaks, watching', len: 4, loop: true, q: 'bar',
      tr: mg(ex(4, .8), blink(4, [2.4]), { 'lift.py': osc(.6, 1, 0), 'rider.crouch': .05, 'head.rx': osc(.05, 4, .1, 2), 'head.ry': { k: [[0, .12]], o: [[.08, 1, 0]] }, 'head.rz': osc(.04, 2, .3), 'armR.rx': { k: [[0, -.7]], o: [[.14, 2, .1]] }, 'armR.rz': { k: [[0, -.35]], o: [[.08, 2, .4]] },
        'armL.rx': -.12, 'armL.ry': osc(.04, 1, 0), 'halo.s': .06, 'fx.glow': GLOW(4, .3) }),
      note: 'It speaks without moving its body: one open hand with the eye in the palm turns slowly as the words come, the head nods once on each beat and holds on you, the lid slides over the iris once.' }),
    hit_heavy: { name: 'Hit, heavy (the lid slams)', len: 1.5, q: 'now', add: true,
      tr: seq([[0, {}], [.1, { ...LEAN(-.2), 'head.rx': -.4, 'head.ry': .45, 'armL.rx': -.8, 'armL.ry': -.7, 'armL.rz': -.1, 'armR.rz': -.8, 'lid.pz': 9, 'halo.s': -.14, 'halo.rz': .18, 'ringA.rz': -.5, 'ringA.s': -.15, 'auraB.s': -.2, 'lift.px': -2.2, 'board.rx': .3, 'board.ry': .25, 'cape.rx': -.5, 'fx.dim': .45 }, 'o'],
        [.35, { ...LEAN(.1), 'rider.crouch': .55, 'head.rx': .1, 'head.ry': -.2, 'armL.rx': -.4, 'armL.ry': -.3, 'armR.rz': -.3, 'lid.pz': 7, 'halo.s': .05, 'halo.rz': -.06, 'ringA.rz': -.2, 'lift.px': -.5, 'board.rx': -.12, 'board.ry': -.08, 'fx.dim': .2 }, 's'],
        [.65, { 'rider.crouch': .2, 'lid.pz': 2, 'halo.rz': .02, 'ringA.rz': -.05 }, 's'], [1, {}, 'e']]),
      ev: [[.05, 'hit', 'heavy']], note: 'Struck, it jerks the eclipse up in front of its face, the great lid slams shut and the wheel of moons shudders and flinches back, then it sinks a little onto the card and the lid slides open again, already looking at where the blow came from.' },
    // ---- shared moves it does its own way
    cruise: S => ({ name: 'Glide, looking', len: 2, loop: true, q: 'beat', mood: true,
      tr: mg(ex(2, .9), blink(2, [.7]), { 'lift.py': osc(.8, 1, 0), 'lift.rx': osc(.015, 1, .25), 'rider.crouch': { k: [[0, .08]], o: [[-.02, 2, 0, 2]] }, ...LEAN(.05), 'head.ry': { k: [[0, .1]], o: [[.5, 1, .25]] }, 'head.rx': osc(-.03, 2, .1, 2),
        'armL.rx': -.1, 'armL.rz': osc(.03, 1, 0), 'armR.rz': { k: [[0, -.18]], o: [[.04, 1, .5]] }, 'cape.rx': osc(.1, 1, .2), 'fx.trail': .6 }),
      note: 'It glides over the card upright and unhurried, the head sweeping slowly from the road ahead to the sky behind and back, the cape of weather streaming out behind it.' }),
    air: S => ({ name: 'In the air (the wheel opens)', len: 2, loop: true, q: 'now',
      tr: mg(ex(2, .9), { 'rider.crouch': .1, 'rider.py': { k: [[0, 1.6]], o: [[.5, 1, .25]] }, 'board.py': .8, 'armL.rz': { k: [[0, 1.4]], o: [[.1, 1, 0]] }, 'armR.rz': { k: [[0, -1.4]], o: [[.1, 1, .3]] }, 'head.rx': -.18, 'head.ry': osc(.25, 1, .25),
        'halo.s': { k: [[0, .16]], o: [[.03, 1, 0]] }, 'ringA.s': .12, 'auraB.s': .12, 'cape.rx': -.4, 'lift.py': osc(.5, 1, 0), 'demo.py': { k: [[0, 19]], o: [[2.5, 1, .05]] } }),
      note: 'In the air both arms open wide with the eclipse held out, the head tipped up, and the wheel of moons and the lids behind it spread to their fullest, breathing slowly.' }),
    land_heavy: S => ({ name: 'Land, heavy (the sky settles)', len: 1.5, unit: 'beat', q: 'now',
      tr: seq([[0, { 'demo.py': 8 }], [.12, { 'rider.crouch': .8, ...LEAN(.2), 'head.rx': .2, 'armL.rz': .8, 'armL.rx': -.4, 'armR.rz': -.7, 'lid.pz': 9, ...BIG(-.12, -.1, -.14), 'lift.py': -2.2, 'demo.py': 0, 'fx.glow': 1 }, 'i'],
        [.45, { 'rider.crouch': .5, ...LEAN(.1), 'head.rx': .08, 'armL.rz': .3, 'armR.rz': -.25, 'lid.pz': 5, ...BIG(.04, .04, .03), 'lift.py': -1, 'fx.glow': .4 }, 's'], [.8, { 'rider.crouch': .1, 'lid.pz': 0, 'halo.s': 0, 'ringA.s': 0, 'auraB.s': 0, 'lift.py': .2 }, 'x'], [1, {}, 's']]),
      ev: [[.12, 'land', 'heavy']], note: 'A long deep drop: it settles onto the card like weather coming down, the great lid sliding shut as it lands, the wheel of moons dipping and floating back up after it.' }),
    kickflip: S => ({ name: 'Kickflip (the card turns under its gaze)', len: 1.5, unit: 'sim', q: 'now', wrap: true,
      tr: mg(seq([[0, { 'rider.crouch': .4, ...LEAN(.08) }], [.1, { 'rider.py': 1.8, 'rider.crouch': -.05, 'armL.rz': 1.0, 'armR.rz': -1.0, 'demo.py': 5 }, 'o'],
        [.42, { 'rider.py': 4.5, 'rider.crouch': .12, 'board.py': 2.2, 'head.rx': .38, 'armL.rz': 1.5, 'armR.rz': -1.5, ...BIG(.2, .15, .15), 'demo.py': 15, 'fx.glow': .9 }, 'o'],
        [.72, { 'rider.py': 2.6, 'rider.crouch': .3, 'board.py': 1.2, 'head.rx': .25, 'armL.rz': .9, 'armR.rz': -.9, 'halo.s': .08, 'demo.py': 11 }, 's'], [.88, { 'rider.crouch': .45, ...LEAN(.1), 'demo.py': 2 }, 'i'], [1, {}, 'e']]),
        { 'board.rx': [[0, 0], [.1, 0], [.78, -TAU, 's'], [1, -TAU]], 'lid.pz': [[0, 0], [.3, 0], [.42, 9, 's'], [.62, 9], [.74, 0, 's'], [1, 0]], 'halo.rz': fnk(t => .3 * bump(t, .1, .86) * Math.sin((t - .1) / .76 * TAU)),
          'ringA.rz': turn(.1, .8, PI) }),
      ev: [[.1, 'pop'], [.12, 'trick', 'Kickflip'], [.86, 'land']], note: 'The card turns once along its length like a page of night sky while the giant hangs over it looking down at it, the lid sliding shut as the card is upside down and open as it comes round.' }),
    method: S => ({ name: 'Method (the eclipse held to the sun)', len: 2, unit: 'sim', q: 'now', hold: [.28, .72],
      tr: mg(seq([[0, { 'rider.crouch': .3 }], [.12, { 'rider.py': 1.8, 'armL.rz': 1.2, 'armR.rz': -1.2, 'demo.py': 5 }, 'o'],
        [.28, { 'rider.py': 3.2, 'rider.crouch': .3, ...LEAN(-.1), 'head.rx': -.42, 'armL.rz': 2.6, 'armL.rx': -.2, 'armR.rz': -2.4, 'board.rx': .55, 'board.rz': .15, 'board.py': 2.2, ...BIG(.36, .3, .3), 'demo.py': 14, 'fx.glow': 1.4 }, 'o'],
        [.72, { 'rider.py': 3, 'rider.crouch': .35, ...LEAN(-.11), 'head.rx': -.45, 'armL.rz': 2.7, 'armL.rx': -.2, 'armR.rz': -2.5, 'board.rx': .58, 'board.rz': .18, 'board.py': 2.2, ...BIG(.38, .3, .3), 'demo.py': 15, 'fx.glow': 1.5 }, 's'],
        [.88, { 'rider.crouch': .45, 'halo.s': .02, 'demo.py': 2 }, 'i'], [1, {}, 'e']]),
        { 'halo.rz': { k: [[0, 0]], o: [[.1, 2, 0]], env: [[0, 0], [.3, 1], [.72, 1], [.88, 0]] }, 'ringA.rz': { k: [[0, 0]], o: [[.5, 2, 0]], env: [[0, 0], [.3, 1], [.72, 1], [.88, 0]] } }),
      ev: [[.12, 'pop'], [.28, 'trick', 'Method'], [.88, 'land']], note: 'Arched back with the eclipse held high over its head like a black sun, the other hand thrown wide, the card tilted up behind it, the wheel of moons and the vortex arms spread to their full width and turning.' }),
    boardslide: S => ({ name: 'Boardslide (square across the rail)', len: 2, loop: true, q: 'now',
      tr: mg(ex(2, .7), { 'board.ry': PI / 2, 'upper.ry': -.3, 'head.ry': { k: [[0, .55]], o: [[.2, 1, 0]] }, 'head.rx': .08, 'rider.crouch': .1, 'armL.rz': { k: [[0, 1.0]], o: [[.05, 1, 0]] }, 'armR.rz': { k: [[0, -1.0]], o: [[.05, 1, .5]] }, 'halo.s': .06, 'lift.rz': osc(.012, 2, 0), 'fx.trail': .6, 'fx.glow': { k: [[0, .4]], o: [[.3, 2, 0, 2]] } }),
      bal: { 'upper.rx': .15, 'lift.rx': .08, 'armL.rz': .5, 'armR.rz': -.5 }, note: 'The card turned across the rail and the giant standing square on it, both arms out for balance with the eclipse held wide, the head turned to look steadily down the rail.' }),
    stun: S => ({ name: 'Stunned (every eye looking at once)', len: 4, loop: true, q: 'now',
      tr: mg(ex(4, 1.2), { 'board.rx': osc(.3, 4, 0), 'board.rz': osc(.16, 3, .2), 'board.ry': osc(.14, 2, .5), 'lift.py': { k: [[0, -1.2]], o: [[.8, 4, 0, 1]] }, 'rider.crouch': { k: [[0, .3]], o: [[.05, 4, 0]] }, 'upper.rz': osc(.06, 3, .3), 'upper.rx': osc(-.05, 4, .1),
        'head.ry': osc(.5, 4, 0), 'head.rx': osc(.1, 3, .2), 'armL.rz': { k: [[0, .8]], o: [[.3, 4, 0]] }, 'armR.rz': { k: [[0, -.8]], o: [[.3, 4, .5]] }, 'halo.s': { k: [[0, .12]], o: [[.05, 4, 0]] }, 'halo.rz': osc(.12, 4, 0), 'ringA.rz': osc(.9, 4, .2), 'lid.pz': osc(1.5, 4, 0, 1), 'fx.dim': .25, 'fx.trail': -.4 }),
      note: 'The card stalls and wobbles under it and the god sways with it, but the head snaps from side to side, the vortex arms whirl and the lid flutters: the whole sky looks everywhere at once. It never falls.' }),
    spin_360: (S, base) => { const tr = Object.assign({}, base.tr), dr = tr['demo.ry'];
      tr['head.ry'] = fnk(t => t >= .995 ? 0 : -(M.at(dr, t, 1) + (base.tr['upper.ry'] ? M.at(base.tr['upper.ry'], t, 1) : 0)), 120); tr['ringA.rz'] = turn(.1, .86, PI);
      return Object.assign({}, base, { tr, name: '360 Spin (the head stays on you)', note: 'The card and the body turn a full circle while the head turns against it all the way round, so the great eye never leaves you, and the vortex arms whirl twice.' }); },
    hurt_idle: S => ({ name: 'Idle, low on life (heavy-lidded)', len: 4, loop: true, q: 'bar',
      tr: mg(ex(4, .6), { 'lift.py': osc(.5, 1, 0), 'rider.crouch': { k: [[0, .35]], o: [[-.04, 2, 0, 2]] }, ...LEAN(.1), 'head.rx': { k: [[0, .3]], o: [[.03, 2, .1]] }, 'head.ry': osc(.1, 1, 0), 'lid.pz': { k: [[0, 5]], o: [[1.2, 1, 0]] }, 'armL.rx': .15, 'armL.rz': .12, 'armR.rz': -.05,
        'halo.s': -.1, 'ringA.s': -.1, 'auraB.s': -.12, 'fx.dim': .3 }),
      note: 'Bowed and heavy: the head hangs forward, the great lid sinks half shut over the iris and lifts again with every breath, the wheel of moons dimmed and smaller.' }),
    look_back: { name: 'Look back (head right round)', len: 2, q: 'beat', add: true,
      tr: seq([[0, {}], [.25, { 'head.ry': -2.9, 'upper.ry': -.12, 'halo.s': .1, 'ringA.s': .1 }, 'o'], [.7, { 'head.ry': -2.85, 'upper.ry': -.1, 'halo.s': .08 }, 's'], [1, {}, 's']]),
      note: 'The body never moves: the great head swings slowly round all the way to show the Seal on the back of its skull, and back to you.' },
    hit_light: { name: 'Hit, light (a blink)', len: .75, q: 'now', add: true,
      tr: seq([[0, {}], [.2, { ...LEAN(-.06), 'head.rx': -.12, 'head.ry': .2, 'lid.pz': 8, 'halo.s': -.05, 'lift.px': -.8, 'fx.dim': .15 }, 'o'], [.55, { 'lid.pz': 4, 'halo.s': .02, 'lift.px': -.2 }, 's'], [1, {}, 's']]),
      ev: [[.1, 'hit', 'light']], note: 'A sharp blink: the lid slides shut over the iris and open again, the head tipping back a little, the wheel of moons flinching.' },
    mouth_exit: S => ({ name: 'Rises out of the Waking Sky', len: 10, q: 'bar', unit: 'mouth', mouthOpen: 3,
      tr: seq([[0, { 'rider.crouch': 1, ...LEAN(.4), 'head.rx': .6, ...HIDE(.5), 'lid.pz': 9.5, ...BIG(-.4, -.35, -.4), 'fx.glow': .6, 'lift.py': -1 }], [.3, { 'rider.crouch': 1, ...LEAN(.4), 'head.rx': .55, ...HIDE(.5), 'lid.pz': 8, ...BIG(-.4, -.35, -.4), 'fx.glow': 1, 'lift.py': -.8 }, 's'],
        [.45, { 'rider.crouch': .6, ...LEAN(.22), 'head.rx': .22, ...HIDE(.25), 'lid.pz': 3, ...BIG(-.2, -.15, -.2), 'fx.glow': 1.3, 'lift.py': -.3 }, 's'],
        [.62, { 'rider.crouch': .15, ...LEAN(-.03), 'head.rx': -.1, 'lid.pz': 0, ...BIG(.15, .12, .12), 'fx.trail': 2, 'fx.glow': 1.6, 'lift.py': .4 }, 'o'], [.8, { 'rider.crouch': .05, 'halo.s': .04, 'ringA.s': .03, 'auraB.s': .03, 'fx.trail': 1, 'fx.glow': .5, 'lift.py': .2 }, 's'], [1, {}, 's']]),
      ev: [[0, 'mouth_rise'], [.3, 'mouth_open'], [.62, 'mouth_out']], note: 'Folded small inside the vortex with every lid shut and the eclipse held to its face, it is drawn out as the card clears the lips; the great lid slides open, it unfolds and the wheel of moons opens behind its head.' })
  }
});
// every move of its own keeps the eclipse in the hand
for (const id in M.CAST.lookingsky.clips) { const o = M.CAST.lookingsky.clips[id];
  if (typeof o === 'function') M.CAST.lookingsky.clips[id] = (S, base, C) => couple(o(S, base, C)); else couple(o); }
})(typeof window !== 'undefined' ? window : globalThis);
// ---------- Motion cast: The Tallyman, Who Counts Every Run (Court god 3 of 5). DESIGN ONLY.
// Parts (every skin, same names; a skin lacks some, the engine skips them): card trail legs torso cape wings held armR armL arm head halo tail pend ringA slab, plus the skin pieces
//   eclipse (Night Ledger, turns), pyre + flap (Burned Book), lamp (Grave Count), boardL + boardR (Gilt Edge, swing like doors), tendr (Ink Flood), glacier + lid (Frost Count),
//   shelves + flock (Long Archive), handsL + handsR (A Show of Hands, open and close), scales (Reckoning), vortex (Grand Total).
//   armL (+x, the front arm) holds the quill high; armR (-x) works the abacus beads; held is the great abacus and arm the lower pair of hands that hold it: every lift of the abacus here
//   moves held and arm together by the same amount (py / pz) so the hands stay on the frame. wings are the two page fans on its back; cape is the coat skirt of pages; tail the paper tape; pend the ledger on a chain.
// How it moves: it counts. Four precise strokes, then a held, silent fifth that it never makes: the quill rises to where the slash would begin and the whole colossus freezes dead for a beat and a half,
//   a breath held, before it falls back into the next count. Measured, exact, a bookkeeper the size of a tower: nothing between the strokes that does not have to be there, no bounce, no sway for its own sake.
//   Its pendulum (the ledger on its chain) swings five times to the bar against the music's four and never agrees with it. Page fans, skirt, tape and every skin's extra breathe slowly round the count.
//   Court tempo 62 / 68 / 54: it owns the slow beat, and its strokes are written on the eighths and sixteenths of it.
(function (G) {
'use strict';
const M = G.DSMotion, { poses, merge, osc, TAU, PI } = M;
const seq = list => { const tr = poses(list, { keep: true }), last = list[list.length - 1][1]; for (const c in tr) if (!(c in last)) tr[c][tr[c].length - 1][1] = 0; return tr; };
const fnk = (f, n) => { n = n || 120; const k = []; for (let i = 0; i <= n; i++) k.push([i / n, Math.round(f(i / n) * 1e4) / 1e4, 'l']); return k; };
const mg = (...sets) => { const o = {}; for (const t of sets) for (const c in t) o[c] = c in o ? ((a, b) => fnk(x => M.at(a, x, 1) + M.at(b, x, 1), 240))(o[c], t[c]) : t[c]; return o; };
// a plateau over beats: 0 before a, ramps up to 1 at b, holds to c, ramps down to 0 at d
const trapf = (L, a, b, c, d) => t => { const x = t * L; return x <= a || x >= d ? 0 : x < b ? M.EASE.s((x - a) / (b - a)) : x <= c ? 1 : M.EASE.s((d - x) / (d - c)); };
const trap = (L, a, b, c, d, amp) => fnk(t => amp * trapf(L, a, b, c, d)(t), Math.max(120, L * 30));
// sharp accents on given beats (width w beats each side): a stroke landing
const hitsf = (L, beats, w) => t => { const x = t * L; let v = 0; for (const b of beats) v = Math.max(v, Math.max(0, 1 - Math.abs(x - b) / w)); return v; };
const hits = (L, beats, w, amp) => fnk(t => amp * hitsf(L, beats, w)(t), Math.max(160, L * 40));
const LEAN = a => ({ 'upper.rx': a, 'legs.rx': a * .55 });
const PEND = L => L % 4 === 0 ? 5 * L / 4 : Math.max(1, Math.round(L * 1.5));      // five swings to the bar against four beats: it never agrees with the music
// the circle a colossus walks round you on its card (demo.px / demo.pz / demo.ry)
const circle = (b0, b1, L, R, dir) => { const px = [[0, 0], [b0 / L, 0]], pz = [[0, 0], [b0 / L, 0]], ry = [[0, 0], [b0 / L, 0]], N = 16;
  for (let i = 1; i <= N; i++) { const u = i / N, s = u * u * (3 - 2 * u), th = TAU * s, t = (b0 + (b1 - b0) * u) / L; px.push([t, R * Math.sin(th), 'l']); pz.push([t, dir * R * (1 - Math.cos(th)), 'l']); ry.push([t, -dir * th, 'l']); }
  px.push([1, 0]); pz.push([1, 0]); ry.push([1, -dir * TAU]); return { 'demo.px': px, 'demo.pz': pz, 'demo.ry': ry }; };

// ---- every extra the ten skins can carry, alive and breathing round the count. L beats; k how much; env fades it in and out for a one-shot (so it starts and ends at rest)
const ex = (L, k, env) => { k = k == null ? 1 : k; const c = Math.max(1, Math.round(L / 4)), T = o => env ? { o, env } : { o };
  return {
    'cape.rx': T([[.05 * k, c, .2]]), 'cape.rz': T([[.04 * k, 2 * c, .6]]), 'wings.rx': T([[.05 * k, c, 0]]), 'wings.sx': T([[.02 * k, c, .25]]), 'wings.sy': T([[.02 * k, 2 * c, .1]]),
    'halo.rz': T([[.25 * k, c, 0]]), 'halo.s': T([[.015 * k, c, .1]]), 'ringA.ry': T([[.35 * k, c, 0]]), 'ringA.s': T([[.025 * k, c, .25]]), 'slab.ry': T([[.14 * k, c, .2]]), 'slab.s': T([[.012 * k, c, 0]]),
    'tail.ry': T([[.14 * k, c, 0]]), 'tail.rz': T([[.1 * k, 2 * c, .3]]), 'pend.rz': T([[.4 * k, PEND(L), 0]]),
    'held.py': T([[.35 * k, c, .1]]), 'arm.py': T([[.35 * k, c, .1]]), 'torso.sy': T([[.012 * k, c, .1]]), 'legs.sx': T([[.008 * k, c, 0]]),
    'eclipse.rz': T([[.5 * k, c, 0]]), 'vortex.ry': T([[.5 * k, c, .25]]), 'flock.ry': T([[.5 * k, c, .5]]), 'vortex.s': T([[.015 * k, c, 0]]), 'flock.py': T([[.6 * k, 2 * c, 0]]),
    'pyre.py': T([[.7 * k, c, 0]]), 'pyre.s': T([[.03 * k, 2 * c, .2]]), 'flap.rz': T([[.2 * k, c, .3]]), 'flap.rx': T([[.1 * k, 2 * c, 0]]),
    'lamp.rz': T([[.1 * k, c, 0]]), 'lamp.rx': T([[.07 * k, c, .25]]), 'boardL.ry': T([[.14 * k, c, 0]]), 'boardR.ry': T([[-.14 * k, c, 0]]),
    'tendr.ry': T([[.22 * k, c, 0]]), 'tendr.sy': T([[.05 * k, 2 * c, .2]]), 'tendr.rz': T([[.06 * k, c, .4]]),
    'glacier.s': T([[.012 * k, c, 0]]), 'lid.sy': T([[.06 * k, c, .2]]), 'shelves.s': T([[.01 * k, c, 0]]), 'shelves.rz': T([[.025 * k, c, .3]]),
    'handsL.rz': T([[.14 * k, c, 0]]), 'handsR.rz': T([[-.14 * k, c, 0]]), 'handsL.rx': T([[.05 * k, 2 * c, .2]]), 'scales.rz': T([[.1 * k, c, 0], [.06 * k, 3 * c, .3]]) }; };
// every extra swung wide together over beats a..d (full open b..c): the pages open, the doors swing, the hands spread, the pyre climbs. k scales it.
const OPEN = (L, a, b, c, d, k) => { k = k == null ? 1 : k; const f = amp => trap(L, a, b, c, d, amp * k);
  return { 'wings.rx': f(-.4), 'wings.s': f(.1), 'cape.rx': f(-.3), 'halo.s': f(.14), 'ringA.s': f(.12), 'slab.s': f(.1), 'tail.rz': f(.4), 'eclipse.s': f(.1), 'vortex.s': f(.1), 'vortex.py': f(2), 'pyre.s': f(.14), 'pyre.py': f(2),
    'flap.rz': f(.5), 'lamp.rz': f(.25), 'boardL.ry': f(.6), 'boardR.ry': f(-.6), 'tendr.sy': f(.18), 'tendr.ry': f(.5), 'glacier.s': f(.05), 'shelves.s': f(.05), 'shelves.rz': f(.1),
    'flock.py': f(2), 'handsL.rz': f(.45), 'handsR.rz': f(-.45), 'scales.rz': f(.22), 'lid.sy': f(.15) }; };
// the sagging of every extra when it is beaten (held)
const SAG = k => ({ 'wings.rx': .35 * k, 'wings.s': -.1 * k, 'cape.rx': .15 * k, 'halo.s': -.3 * k, 'ringA.s': -.3 * k, 'slab.s': -.1 * k, 'eclipse.s': -.15 * k, 'vortex.s': -.2 * k, 'pyre.s': -.25 * k, 'flap.rz': -.3 * k,
  'lamp.rz': .25 * k, 'boardL.ry': -.3 * k, 'boardR.ry': .3 * k, 'tendr.sy': -.2 * k, 'glacier.s': -.04 * k, 'shelves.s': -.04 * k, 'handsL.rz': -.4 * k, 'handsR.rz': .4 * k, 'scales.rz': .3 * k, 'lid.sy': -.1 * k });

// ---- the count. The quill hand (armL): ready, then a stroke i along the line, then the fifth's start: high and right, never struck. The bead hand (armR) clicks along with it.
const QR = (i, k) => ({ 'armL.rz': .45 * k, 'armL.rx': -.15 * k, 'armL.ry': (.12 - .08 * i) * k });                  // quill raised to the head, ready
const QS = (i, k) => ({ 'armL.rz': -.2 * k, 'armL.rx': -.3 * k, 'armL.ry': (.12 - .08 * i) * k });                  // quill struck down to the chest: a stroke
const Q5 = k => ({ 'armL.rz': 1.75 * k, 'armL.rx': -.2 * k, 'armL.ry': .2 * k });                                    // overhead: where the fifth slash would start
const BR = k => ({ 'armR.rx': -1.15 * k, 'armR.rz': .35 * k, 'armR.ry': .1 * k });
const BC = (i, k) => ({ 'armR.rx': -1.3 * k, 'armR.rz': .5 * k, 'armR.ry': (.1 - .1 * i) * k });                      // the bead hand clicking along the rod
const B5 = k => ({ 'armR.rx': -1.5 * k, 'armR.rz': .1 * k, 'armR.ry': -.4 * k });                                    // the hand reaching for the ghost bead
const AB = (a, p) => ({ 'held.py': a, 'arm.py': a, 'held.pz': p || 0, 'arm.pz': p || 0 });            // the abacus lifted (and pushed out) with its hands
// a 4-beat bar as keys: four strokes on beats 0, .5, 1, 1.5 (low S), the quill rising between (R), the held silent fifth on beats 2 to 3.6 (H), then it falls into the next bar's first stroke
const cyc = (S, R, H, L) => { L = L || 4; const t = b => b / L; return [[0, S], [t(.25), R, 'o'], [t(.5), S, 'i'], [t(.75), R, 'o'], [t(1), S, 'i'], [t(1.25), R, 'o'], [t(1.5), S, 'i'], [t(2), H, 'o'], [t(3.6), H, 's'], [1, S, 'i']]; };
// the extras still while the fifth is held (fraction of clip), for the eight-beat performances
const stillEnv = (L, a, b) => [[0, 0], [.08, 1], [(a - .15) / L, 1], [a / L, .2], [b / L, .2], [(b + .3) / L, 1], [.96, 1], [1, 0]];
const MEET = 'One. Two. Three. Four. I have counted every run you ever rode, and I have never once been allowed to finish.';
const L8 = 8, L24 = 24;

M.cast('tallyman', {
  name: 'The Tallyman', about: 'It counts: four precise strokes and a held, silent fifth it never makes, the whole colossus frozen for a beat and a half. Measured and exact, page fans and skirt breathing round the count, a pendulum that swings five to the bar against the music\'s four.',
  style: { w: .9, snap: .6, float: .3, flair: .55, bounce: .08, lean: .2, tuck: .3, arms: 'prop', spin: 1, el: 'Dark', glow: 0x3fe0c0, accent: 0xc8803a, noSpin: ['halo', 'held'] },
  clips: {
    idle: S => { const L = 4, t = b => b / L;
      return { len: L, loop: true, q: 'bar', mood: true, name: 'Idle, counting',
        tr: mg(ex(L, .8), {
          'armL.rz': cyc(-.15, .4, 1.6), 'armL.rx': cyc(-.3, -.15, -.25), 'armL.ry': [[0, .1], [t(.5), .02], [t(1), -.06], [t(1.5), -.14], [t(2), .25, 'o'], [t(3.6), .25], [1, .1, 'i']],
          'armR.rx': cyc(-1.3, -1.15, -1.5), 'armR.rz': cyc(.5, .38, .1), 'head.rx': cyc(.08, 0, -.1), 'rider.crouch': cyc(.1, .06, 0), 'upper.rx': cyc(.03, 0, -.03),
          'head.ry': [[0, .1], [t(1.5), .22, 's'], [t(2), .22], [t(3.6), .22], [1, .1, 's']], 'fx.glow': cyc(.45, .22, .12), 'lift.py': osc(.8, 1, 0), 'lift.rx': osc(.012, 1, .25) }),
        note: 'It counts in the air: four quick quill strokes on the first two beats with the head nodding on each, then the quill rises to where the fifth slash would start and the whole body freezes, a breath held, for a beat and a half. The ledger swings five to the bar, never with the beat; the page fans breathe.' }; },
    fidget_a: S => { const L = L8, t = b => b / L;
      const tr = mg(seq([[0, {}], [t(.6), { ...QR(0, 1), ...BR(.8), 'head.rx': .1, 'head.ry': .2, 'rider.crouch': .12, 'fx.glow': .3 }, 'o'],
        ...[0, 1, 2, 3].flatMap(i => [[t(1 + i - .45), { ...QR(i, 1), 'head.rx': 0, 'rider.crouch': .1, 'fx.glow': .3 }, 'o'], [t(1 + i), { ...QS(i, 1), ...BC(i, 1), 'head.rx': .14, 'rider.crouch': .2, 'upper.rx': .04, 'fx.glow': .9 }, 'i']]),
        [t(4.55), { ...Q5(1), ...B5(.5), 'head.rx': -.2, 'head.ry': .3, 'rider.crouch': 0, 'upper.rx': -.04, 'fx.glow': .5 }, 'o'], [t(5), { ...Q5(1), ...B5(.5), 'head.rx': -.24, 'head.ry': .3, 'rider.crouch': 0, 'upper.rx': -.05, 'fx.dim': .15, 'fx.glow': .5 }, 's'],
        [t(6.4), { ...Q5(1), ...B5(.5), 'head.rx': -.24, 'head.ry': .3, 'rider.crouch': 0, 'upper.rx': -.05, 'fx.dim': .15, 'fx.glow': .5 }, 's'],
        [t(7), { 'armL.rz': .1, 'armL.rx': -.3, 'armL.ry': 0, 'armR.rx': -.2, 'head.rx': .22, 'head.ry': .45, 'rider.crouch': .14, 'fx.dim': 0, 'fx.glow': .2 }, 's'], [t(7.6), { 'head.rx': .05, 'head.ry': .2 }, 's'], [1, {}, 's']]),
        { 'wings.rx': hits(L, [1, 2, 3, 4], .3, -.13), 'wings.s': hits(L, [1, 2, 3, 4], .3, .03), 'ringA.s': hits(L, [1, 2, 3, 4], .3, .06) }, ex(L, .8, stillEnv(L, 5, 6.4)));
      return { name: 'Counts the run on the air', len: L, q: 'bar', tr, ev: [[t(1), 'glyph'], [t(2), 'glyph'], [t(3), 'glyph'], [t(4), 'glyph']],
        note: 'The quill rises and writes four strokes in the air, one on each beat, a bead clicking over under the other hand each time and the page fans lifting; then it lifts to start the fifth and stops dead for a beat and a half, everything still, and lowers its head to look at you: one short.' }; },
    fidget_b: S => { const L = L8, t = b => b / L;
      const tr = mg(seq([[0, {}], [t(.8), { ...AB(2.5, 1.5), ...BR(1), 'head.rx': .3, 'head.ry': -.1, 'upper.rx': .06, 'rider.crouch': .15 }, 'o'],
        ...[0, 1, 2, 3].flatMap(i => [[t(1 + i - .4), { ...BC(i, .9), 'armR.rx': -1.1, 'head.rx': .3, 'fx.glow': .3 }, 'o'], [t(1 + i), { ...BC(i, 1), 'head.rx': .38, 'held.rz': .02 * (i % 2 ? -1 : 1), 'arm.rz': .02 * (i % 2 ? -1 : 1), 'fx.glow': .9 }, 'i']]),
        [t(4.6), { ...B5(1), 'head.rx': .42, 'head.ry': .1, 'fx.glow': .4 }, 'o'], [t(5), { ...B5(1), 'head.rx': .5, 'head.ry': .12, 'fx.glow': 1.2, 'fx.dim': .1 }, 's'], [t(6.4), { ...B5(1), 'head.rx': .5, 'head.ry': .12, 'fx.glow': 1.2, 'fx.dim': .1 }, 's'],
        [t(6.9), { 'armR.rx': -1.3, 'armR.rz': .1, 'armR.ry': .5, 'head.rx': .3, 'head.ry': -.2, 'fx.glow': .5, 'fx.dim': 0, 'held.rz': .06, 'arm.rz': .06 }, 'o'], [t(7.25), { 'armR.rx': -1.3, 'armR.ry': -.5, 'held.rz': -.05, 'arm.rz': -.05, 'head.ry': .1 }, 'o'],
        [t(7.7), { 'armR.rx': -.2, 'held.py': .5, 'arm.py': .5, 'head.rx': .1 }, 's'], [1, {}, 's']]),
        { 'wings.rx': hits(L, [1, 2, 3, 4, 7], .3, -.08) }, ex(L, .8, stillEnv(L, 5, 6.4)));
      return { name: 'Slides four beads and finds the ghost', len: L, q: 'bar', tr, ev: [[t(1), 'glyph'], [t(2), 'glyph'], [t(3), 'glyph'], [t(4), 'glyph'], [t(7), 'glyph']],
        note: 'It lifts the great abacus to its chest and slides four beads along their rod, one on each beat, then the long hand reaches for the fifth bead that is only a ghost of light and closes on nothing: stillness for a beat and a half. It wipes the row clear with a flat hand and the frame rattles.' }; },
    taunt: S => { const L = 2, t = b => b / L;
      return { name: 'Four, and not a fifth', len: L, q: 'beat',
        tr: mg(seq([[0, {}], [t(.3), { ...QR(0, 1.1), 'head.rx': .1, 'head.rz': .1, 'head.ry': .2, 'rider.crouch': .1 }, 'o'],
          ...[0, 1, 2, 3].flatMap(i => [[t(.5 + i * .25 - .1), { ...QR(i, 1.1), 'head.rx': .05 }, 'o'], [t(.5 + i * .25), { ...QS(i, 1.1), 'head.rx': .16, 'rider.crouch': .16, 'fx.glow': .8 }, 'i']]),
          [t(1.45), { ...Q5(1.1), 'head.rx': -.15, 'head.rz': -.08, 'rider.crouch': 0, 'fx.glow': .6 }, 'o'], [t(1.75), { ...Q5(1.1), 'head.rx': -.15, 'head.rz': -.08, 'fx.dim': .12 }, 's'], [t(1.9), { 'head.rx': .1, 'fx.dim': 0 }, 's'], [1, {}, 's']]),
          { 'wings.rx': hits(L, [.5, .75, 1, 1.25], .15, -.1) }, ex(L, .6, [[0, 0], [.15, 1], [.85, 1], [1, 0]])),
        ev: [[t(.5), 'taunt'], [t(.75), 'glyph'], [t(1), 'glyph'], [t(1.25), 'glyph']], note: 'It writes four strokes in the air as fast as a clerk, tick tick tick tick, the head tipped down at you, then raises the quill to start the fifth and stops: no. Not that one.' }; },
    signature: S => { const L = 3, t = b => b / L, HIT = [1, 1.25, 1.5, 1.75];
      const UP = { 'rider.py': 7, 'board.py': 3, 'rider.crouch': .1, ...LEAN(-.06), 'armR.rz': -2.1, 'armR.rx': -.4, ...AB(4, 1), 'demo.py': 26, 'fx.trail': 2 };
      const tr = mg(seq([[0, { 'rider.crouch': .9, ...LEAN(.3), ...AB(-1.5), ...QR(0, .8), 'head.rx': .3 }],
        [t(.5), { 'rider.py': 3, 'rider.crouch': -.15, ...LEAN(-.05), 'armL.rz': 1.4, 'armL.rx': -.5, 'armR.rz': -1.4, 'armR.rx': -.3, ...AB(1), 'head.rx': -.15, 'demo.py': 8, 'fx.glow': .8, 'board.rz': .15 }, 'o'],
        [t(1), { ...UP, 'armL.rz': 2.6, 'armL.rx': -.5, 'armL.ry': .1, 'head.rx': -.3, 'fx.glow': 1.6, 'board.rz': 0 }, 'o'],
        [t(1.75), { ...UP, 'armL.rz': 2.9, 'armL.rx': -.6, 'armL.ry': .3, 'head.rx': -.4, 'fx.glow': 2 }, 's'],
        [t(2.55), { ...UP, 'armL.rz': 2.9, 'armL.rx': -.6, 'armL.ry': .3, 'head.rx': -.4, 'fx.glow': 2 }, 's'],
        [t(2.8), { 'rider.crouch': 1, ...LEAN(.3), 'armL.rz': .5, 'armL.rx': -.5, 'armR.rz': -.4, ...AB(-1.5), 'head.rx': .25, 'lift.py': -2, 'fx.glow': 1.4, 'fx.trail': .5 }, 'i'], [1, {}, 'e']]),
        { 'demo.ry': [[0, 0], [t(.85), 0], [t(1), PI / 2, 'o'], [t(1.1), PI / 2], [t(1.25), PI, 'o'], [t(1.35), PI], [t(1.5), 1.5 * PI, 'o'], [t(1.6), 1.5 * PI], [t(1.75), TAU, 'o'], [1, TAU]],
          'head.ry': [[0, 0], [t(.85), 0], [t(1), -PI / 2, 'o'], [t(1.1), -PI / 2], [t(1.25), -PI, 'o'], [t(1.35), -PI], [t(1.5), -1.5 * PI, 'o'], [t(1.6), -1.5 * PI], [t(1.75), -TAU, 'o'], [1, -TAU]],
          'armL.ry': hits(L, HIT, .12, -.2), 'wings.rx': hits(L, HIT, .15, -.2), 'tail.ry': trap(L, .5, 1, 2.55, 3, .6),
          'ringA.ry': [[0, 0], [t(.4), 0], [t(1.75), TAU, 'x'], [1, TAU]], 'halo.rz': [[0, 0], [t(.4), 0], [t(1.75), 3, 'x'], [t(2.55), 3], [t(2.9), 0, 's'], [1, 0]], 'slab.ry': [[0, 0], [t(.4), 0], [t(1.75), TAU, 'x'], [1, TAU]],
          'pend.rz': [[0, 0], [t(.9), 0], [t(1), .9, 'o'], [t(1.75), -.7, 's'], [t(2.55), -.7], [t(2.8), .6, 'o'], [1, 0, 'e']] },
        OPEN(L, .4, 1, 2.6, 2.95, 1), ex(L, .7, [[0, 0], [.1, .8], [.55, .8], [t(1.8), .1], [t(2.5), .1], [t(2.7), .8], [.96, .8], [1, 0]]));
      return { name: 'The Unfinished Count (signature)', len: L, unit: 'sim', q: 'now', grp: 'Specials', tr,
        ev: [[t(.5), 'pop'], [t(.55), 'trick', 'The Unfinished Count'], [t(1), 'glyph'], [t(1.25), 'glyph'], [t(1.5), 'glyph'], [t(1.75), 'glyph'], [t(2.8), 'land', 'special'], [t(2.8), 'element']],
        note: 'It rises on the card with the abacus lifted high and the quill flung up, and turns once in the air in four exact quarter turns, a burning stroke struck at each one, the page fans, rings and every extra spreading wide. At the fourth it stops dead in mid-air, quill raised for the fifth, and hangs there frozen for a beat and a half. Then it drops and lands like a ledger slammed shut.' }; },
    story_entrance: S => { const L = L24, t = b => b / L;
      const FOLD = { 'rider.crouch': 1, ...LEAN(.4), 'head.rx': .65, 'armL.rz': -.35, 'armL.rx': -.9, 'armR.rx': -.9, 'armR.rz': .3, ...AB(-1), 'fx.dim': .55, 'lift.py': -1, ...SAG(.7) };
      const STAND = { 'rider.crouch': .08, 'head.rx': -.08, 'head.ry': .1, 'lift.py': .4 };
      const HOLD5 = { ...Q5(1), ...B5(.5), ...AB(1, 1), 'head.rx': -.22, 'head.ry': 0, 'rider.crouch': .05, 'fx.dim': .15, 'fx.glow': .6 };
      const LORE = { ...AB(3, 2.5), 'armL.rz': .3, 'armL.rx': -.3, 'armL.ry': 0, 'head.ry': .15, 'rider.crouch': .12 };
      const tr = mg(seq([[0, FOLD], [t(3.7), { ...FOLD, 'fx.dim': .35 }, 's'], [t(4), { ...FOLD, 'rider.crouch': .96, 'fx.dim': .3, 'fx.glow': .5 }, 's'],
        [t(5.5), { ...FOLD, 'rider.crouch': .55, ...LEAN(.2), 'head.rx': .3, 'fx.dim': .08, 'fx.glow': 1.1, 'lift.py': -.3, 'armL.rx': -.5, 'armR.rx': -.5, ...SAG(.2) }, 's'],
        [t(7), { ...STAND, ...AB(1, 1), 'armL.rz': .6, 'armL.rx': -.45, 'armR.rx': -.6, 'armR.rz': -.2, 'fx.dim': 0, 'fx.glow': 1.3, ...LEAN(-.03) }, 'o'],
        [t(8), { ...STAND, ...AB(1, 1), ...QR(0, 1), ...BR(1), 'head.rx': .08, 'fx.glow': .6, 'lift.rx': .1 }, 's'],
        ...[0, 1, 2, 3].flatMap(i => [[t(8 + i + .6), { ...QR(i + 1, 1), ...BR(1), 'head.rx': -.02, 'head.ry': .25, 'lift.rx': .12, 'fx.glow': .5 }, 'o'], [t(9 + i), { ...QS(i + 1, 1), ...BC(i, 1), 'head.rx': .14, 'rider.crouch': .16, 'lift.rx': .12, 'fx.glow': 1, 'fx.trail': 1.2 }, 'i']]),
        [t(11.6), { ...Q5(1), ...B5(.5), 'head.rx': -.18, 'head.ry': .1, 'rider.crouch': .05, 'lift.rx': 0, 'fx.glow': .6, 'fx.trail': 0 }, 'o'], [t(12), HOLD5, 's'], [t(13.3), HOLD5, 's'],
        [t(13.8), { ...LORE, ...BR(1), 'head.rx': .3, 'rider.crouch': .12, 'fx.dim': 0, 'fx.glow': .8 }, 'o'],
        ...[0, 1, 2, 3].flatMap(i => [[t(14 + i - .4), { ...LORE, ...BC(i, .9), 'armR.rx': -1.1, 'head.rx': .32, 'fx.glow': .4 }, 'o'], [t(14 + i), { ...LORE, ...BC(i, 1), 'head.rx': .4, 'held.rz': .02 * (i % 2 ? -1 : 1), 'arm.rz': .02 * (i % 2 ? -1 : 1), 'fx.glow': .9 }, 'i']]),
        [t(17.6), { ...LORE, ...B5(1), 'head.rx': .48, 'fx.glow': .5 }, 'o'], [t(18), { ...LORE, ...B5(1), 'head.rx': .5, 'head.ry': .1, 'fx.glow': 1.3 }, 's'], [t(18.8), { ...LORE, ...B5(1), 'head.rx': .5, 'head.ry': .1, 'fx.glow': 1.3 }, 's'],
        // the four summons, one a beat: the Weeping Egg let fall from the palm, the Abacus Spider thrust out of the frame, the Ledger Moth shaken from the page fans, the Mark-Eater cut out with the missing slash
        [t(19), { ...AB(-1, 0), 'armR.rx': -1.05, 'armR.rz': -.35, 'armR.ry': .5, 'armL.rz': .3, 'armL.rx': -.3, 'head.rx': .45, 'head.ry': 0, 'rider.crouch': .3, ...LEAN(.1), 'fx.glow': 1.6 }, 'o'],
        [t(20), { ...AB(2, 5), 'armR.rx': -.5, 'armR.rz': -.8, 'armL.rz': 1.6, 'armL.rx': -.3, 'armL.ry': 0, 'head.rx': -.1, 'rider.crouch': .15, ...LEAN(-.02), 'fx.glow': 1.8 }, 'o'],
        [t(21), { ...AB(0, 0), 'armL.rz': 2.5, 'armL.rx': -.2, 'armR.rz': -2.5, 'armR.rx': -.2, 'armR.ry': 0, 'head.rx': -.35, 'rider.crouch': -.05, ...LEAN(-.06), 'fx.glow': 1.9 }, 'o'],
        [t(22), { ...AB(0, 0), 'armL.rz': -.3, 'armL.rx': -.7, 'armL.ry': .3, 'armR.rz': -.5, 'armR.rx': -.3, 'head.rx': .3, 'rider.crouch': .5, ...LEAN(.25), 'fx.glow': 2 }, 'i'],
        [t(22.4), { ...AB(0, 0), 'armL.rz': -.3, 'armL.rx': -.7, 'armL.ry': .3, 'armR.rz': -.5, 'armR.rx': -.3, 'head.rx': .3, 'rider.crouch': .5, ...LEAN(.25), 'fx.glow': 1.2 }, 's'],
        [t(23.5), { ...AB(0, 0), 'armL.rz': -.3, 'armL.rx': -.7, 'armL.ry': .3, 'armR.rz': -.5, 'armR.rx': -.3, 'head.rx': .3, 'rider.crouch': .5, ...LEAN(.25), 'fx.glow': .6 }, 's'], [1, {}, 's']]),
        circle(8, 12, L, 16, 1),
        { 'wings.rx': hits(L, [9, 10, 11, 14, 15, 16, 17], .3, -.1), 'ringA.s': hits(L, [9, 10, 11], .3, .06), 'head.rx': hits(L, [0, 1, 2, 3], .22, -.07), 'armL.rz': hits(L, [0, 1, 2, 3], .22, -.12) },
        OPEN(L, 4, 6, 7, 8.5, 1.2), OPEN(L, 19.6, 20, 20.1, 20.9, .9), OPEN(L, 20.6, 21, 21.1, 21.9, 1.4), OPEN(L, 18.6, 19, 19.1, 19.9, .4), OPEN(L, 21.6, 22, 22.1, 22.9, .5),
        ex(L, .7, [[0, 0], [t(6), 0], [t(7.5), 1], [t(23.4), 1], [1, 0]]));
      return { name: 'Out of the Ledger Face, and it counts you', len: L, q: 'bar', mouthOpen: 4, tr, line: MEET,
        ev: [[0, 'mouth_rise'], [t(3), 'mouth_part'], [t(4), 'mouth_open'], [t(5.5), 'mouth_out'], [t(7), 'land', 'heavy'], [t(8), 'glyph'], [t(9), 'glyph'], [t(10), 'glyph'], [t(11), 'glyph'], [t(14), 'glyph'], [t(15), 'glyph'], [t(16), 'glyph'], [t(17), 'glyph'],
          [t(18), 'taunt'], [t(19), 'summon', 'The Weeping Egg'], [t(20), 'summon', 'The Abacus Spider'], [t(21), 'summon', 'The Ledger Moth'], [t(21), 'element'], [t(22), 'summon', 'The Mark-Eater'], [t(22), 'glyph']],
        note: 'Inside the Ledger Face it is folded small and only the head ticks, four times, and on the fifth knock there is silence and the face opens in it. It unfolds into the light, the page fans opening, and walks a slow circle round you on its card writing one stroke per beat, and on the fifth beat stops dead, quill raised, frozen. Then it turns to you and slides four beads on the abacus, reaches for the fifth and finds a ghost. Four summons, one a beat: the Weeping Egg let fall from the palm, the Abacus Spider thrust out of the frame, the Ledger Moth shaken out of the page fans, the Mark-Eater cut out with the fifth slash it is never allowed to finish; then the silent fifth beat, held.' }; },
    select_pose: S => { const L = L8, t = b => b / L;
      const qk = (S0, R, H) => [[0, R], [t(1), S0, 'i'], [t(1.5), R, 'o'], [t(2), S0, 'i'], [t(2.5), R, 'o'], [t(3), S0, 'i'], [t(3.5), R, 'o'], [t(4), S0, 'i'], [t(4.6), H, 'o'], [t(6.2), H, 's'], [t(7), R, 's'], [1, R, 's']];
      return { name: 'Picked: the count', len: L, loop: true, q: 'bar',
        tr: mg(ex(L, 1), { 'lift.py': osc(1, 2, 0), 'upper.ry': { k: [[0, .3]], o: [[.04, 1, 0]] }, 'head.ry': { k: [[0, .5]], o: [[.1, 1, .2]] }, 'armL.rz': qk(0, .5, 1.5), 'armL.rx': qk(-.3, -.15, -.25), 'armL.ry': { k: [[0, .1]] },
          'armR.rx': qk(-1.3, -1.15, -1.5), 'armR.rz': qk(.5, .4, .1), 'head.rx': qk(.1, 0, -.15), 'rider.crouch': { k: [[0, .08]], o: [[-.03, 8, 0, 2]] }, 'held.py': 1.5, 'arm.py': 1.5, 'held.pz': 1, 'arm.pz': 1,
          'wings.rx': { k: [[0, -.2]], o: [[.04, 1, 0]] }, 'fx.glow': qk(.7, .4, .3) }),
        note: 'Three-quarter to you, the abacus held up before it and the quill raised: it writes four small strokes in the air, one every beat, then lifts the quill for the fifth and freezes, a breath held, before it lets the hand fall back and begins again. The page fans open behind it.' }; },
    summon_in: S => { const L = 2, t = b => b / L;
      return { name: 'Writes four, and the fifth arrives', len: L, q: 'beat',
        tr: mg(seq([[0, {}], [t(.3), { ...QR(0, 1), ...AB(1.5, 1), 'head.rx': .12, 'head.ry': .2, 'rider.crouch': .1 }, 'o'],
          ...[0, 1, 2, 3].flatMap(i => [[t(.5 + i * .25 - .1), { ...QR(i, 1), 'head.rx': .05 }, 'o'], [t(.5 + i * .25), { ...QS(i, 1), 'head.rx': .16, 'rider.crouch': .16, 'fx.glow': .8 }, 'i']]),
          [t(1.4), { ...Q5(1), ...AB(1.5, 1), 'head.rx': -.15, 'rider.crouch': 0, 'fx.glow': 1.2 }, 'o'], [t(1.5), { ...Q5(1), ...AB(1.5, 1), 'head.rx': -.2, 'fx.glow': 2 }, 's'], [t(1.75), { ...Q5(1), 'head.rx': -.2, 'fx.glow': 1 }, 's'], [1, {}, 's']]),
          { 'wings.rx': hits(L, [.5, .75, 1, 1.25, 1.5], .15, -.1) }, ex(L, .6, [[0, 0], [.15, 1], [.85, 1], [1, 0]])),
        ev: [[t(.5), 'glyph'], [t(.75), 'glyph'], [t(1), 'glyph'], [t(1.25), 'glyph'], [t(1.5), 'summon']], note: 'It writes four quick strokes in the air; the summon steps into the place of the fifth one, the stroke it never makes, and the quill is held up over it.' }; },
    victory: S => { const L = L8, t = b => b / L;
      const tr = mg(seq([[0, {}], [t(.6), { 'rider.crouch': .3, ...LEAN(.1), 'head.rx': .15, ...AB(0) }, 's'],
        ...[1, 2, 3, 4].flatMap((b, i) => [[t(b - .4), { 'rider.crouch': -.1, 'rider.py': 1.2 + i * .3, 'armL.rz': 2.4, 'armL.rx': -.4, 'armR.rz': -1 - i * .35, 'armR.rx': -.4, ...AB(3 + i * .5, 1), 'head.rx': -.3, 'lift.py': 2 + i * .5, 'fx.glow': .6 + i * .3 }, 'o'],
          [t(b), { 'rider.crouch': .3, 'rider.py': 0, 'armL.rz': .3, 'armL.rx': -.8, 'armL.ry': .1 - i * .06, 'armR.rz': -1 - i * .35, 'armR.rx': -.4, ...AB(3 + i * .5, 1), 'head.rx': .2, 'lift.py': 2 + i * .5, 'fx.glow': 1 + i * .35 }, 'i']]),
        [t(4.7), { 'rider.crouch': -.1, 'armL.rz': 2.9, 'armL.rx': -.5, 'armL.ry': .3, 'armR.rz': -2.5, 'armR.rx': -.3, ...AB(4.5, 1), 'head.rx': -.4, 'lift.py': 3.6, 'fx.glow': 2 }, 'o'],
        [t(6.5), { 'rider.crouch': -.1, 'armL.rz': 2.9, 'armL.rx': -.5, 'armL.ry': .3, 'armR.rz': -2.5, 'armR.rx': -.3, ...AB(4.5, 1), 'head.rx': -.4, 'lift.py': 3.6, 'fx.glow': 2 }, 's'],
        [t(7.4), { 'rider.crouch': .1, 'armL.rz': .5, 'armL.rx': -.5, 'armR.rz': -.3, ...AB(1), 'head.rx': .3, 'lift.py': 1, 'fx.glow': .7 }, 's'], [1, {}, 's']]),
        { 'wings.rx': hits(L, [1, 2, 3, 4], .3, -.25), 'ringA.s': hits(L, [1, 2, 3, 4], .3, .1) }, OPEN(L, 3.4, 4.7, 6.5, 7.6, .9), ex(L, 1, stillEnv(L, 4.7, 6.5)));
      return { name: 'Victory: four, and the fifth kept', len: L, q: 'bar', tr, ev: [[t(1), 'victory'], [t(1), 'glyph'], [t(2), 'glyph'], [t(3), 'glyph'], [t(4), 'glyph']],
        note: 'It rises and writes four great strokes in the air, one a beat, each one brighter and the abacus lifting higher, the page fans and every extra opening wider. Then both arms go up for the fifth and it stops dead, held high, for a beat and a half, before it lowers the quill and bows a little: it keeps the fifth.' }; },
    defeat: S => { const L = L8, t = b => b / L;
      const KN = { 'rider.crouch': 1.15, ...LEAN(.42), 'head.rx': .5, 'armR.rx': -.5, 'armR.rz': -.1, ...AB(-1.5), 'held.rx': -.4, 'arm.rx': -.4, 'board.rx': -.05, 'lift.py': -4, 'fx.dim': .55, 'fx.trail': -1, ...SAG(.7) };
      const tr = mg(seq([[0, {}], [t(.7), { ...LEAN(-.15), 'head.rx': -.4, 'lift.px': -2, 'board.rx': .2, 'armL.rz': 1.5, 'armL.rx': -.4, 'armR.rz': -1, 'wings.rx': -.45, 'wings.s': .1, 'cape.rx': -.4, ...AB(2), 'fx.dim': .3 }, 'o'],
        [t(2.4), { ...KN, 'armL.rz': .1, 'armL.rx': .3 }, 's'],
        [t(4.3), { ...KN, 'armL.rz': .1, 'armL.rx': .3, 'rider.crouch': 1.18, 'lift.py': -5.5, 'fx.dim': .65 }, 's'],
        [t(5), { ...KN, 'armL.rz': 1.1, 'armL.rx': -.6, 'armL.ry': .3, 'head.rx': .5, 'rider.crouch': 1.18, 'lift.py': -5.5, 'fx.dim': .65 }, 'o'], [t(5.7), { ...KN, 'armL.rz': 1.1, 'armL.rx': -.6, 'armL.ry': .3, 'head.rx': .5, 'rider.crouch': 1.18, 'lift.py': -5.6, 'fx.dim': .65 }, 's'],
        [t(6.3), { ...KN, 'armL.rz': -.1, 'armL.rx': .5, 'armL.ry': 0, 'head.rx': .66, 'rider.crouch': 1.2, 'lift.py': -7, 'fx.dim': .75, ...SAG(.9) }, 'i'],
        [1, { ...KN, 'armL.rz': -.1, 'armL.rx': .5, 'head.rx': .68, 'rider.crouch': 1.2, 'lift.py': -7.5, 'lift.rz': -.04, 'fx.dim': .8, ...SAG(1) }, 's']]),
        { 'pend.rz': fnk(x => .7 * Math.exp(-.7 * x * L) * Math.sin(TAU * 1.25 * x * L) * (x < .75 ? 1 : Math.max(0, (1 - x) / .25)), 240) });
      return { name: 'Defeat: the count stops at four', len: L, q: 'bar', keepEnd: true, tr, ev: [[t(.4), 'ko'], [t(.8), 'defeat']],
        note: 'Struck, it flings the quill up and the page fans out, then sinks to its knees on the sinking, dimming card, the abacus hanging, the head bowed. The quill lifts once more toward the fifth stroke, shaking, and falls short. The pages sag, the ledger swings slower and stops. It stays on the card.' }; },
    meet_talk: S => { const L = 4, t = b => b / L;
      return { name: 'Counts as it speaks', len: L, loop: true, q: 'bar',
        tr: mg(ex(L, .7), { 'lift.py': osc(.6, 1, 0), 'held.py': { k: [[0, 1.2]], o: [[.3, 1, .1]] }, 'arm.py': { k: [[0, 1.2]], o: [[.3, 1, .1]] }, 'held.pz': 1, 'arm.pz': 1,
          'armL.rz': cyc(-.1, .4, 1.3), 'armL.rx': cyc(-.3, -.15, -.3), 'armL.ry': [[0, .1], [t(.5), .02], [t(1), -.06], [t(1.5), -.14], [t(2), .25, 'o'], [t(3.6), .25], [1, .1, 'i']],
          'armR.rx': cyc(-1.3, -1.15, -1.45), 'armR.rz': cyc(.5, .4, .15), 'head.rx': cyc(.1, .02, -.08), 'head.ry': { k: [[0, .3]], o: [[.06, 1, 0]] }, 'rider.crouch': cyc(.12, .08, .02), 'fx.glow': cyc(.4, .2, .12) }),
        note: 'It speaks in counts: four quick strokes of the quill on the first two beats, the head nodding on each, then the quill rises and holds, frozen, through the rest of the bar as if waiting for the fifth word. The abacus is held up before it.' }; },
    hit_heavy: S => ({ name: 'Hit, heavy (the pages fly)', len: 1.5, q: 'now', add: true,
      tr: poses([[0, {}], [.1, { ...LEAN(-.2), 'head.rx': -.4, 'head.ry': .3, 'rider.crouch': .45, 'armL.rz': 1.4, 'armR.rz': -1.3, ...AB(2.5), 'wings.rx': -.6, 'wings.s': .12, 'cape.rx': -.5, 'cape.rz': .2, 'halo.s': -.1, 'ringA.s': -.1, 'tail.rz': .6,
        'pend.rz': .8, 'lamp.rz': .3, 'boardL.ry': .5, 'boardR.ry': -.5, 'tendr.sy': .2, 'handsL.rz': .5, 'handsR.rz': -.5, 'scales.rz': .3, 'lift.px': -2.2, 'board.rx': .3, 'board.ry': .25, 'fx.dim': .45 }, 'o'],
        [.35, { ...LEAN(.1), 'rider.crouch': .6, 'head.rx': .1, 'head.ry': -.1, 'armL.rz': .2, 'armR.rz': -.2, ...AB(-1), 'wings.rx': .2, 'cape.rx': .2, 'pend.rz': -.6, 'boardL.ry': -.2, 'boardR.ry': .2, 'board.rx': -.12, 'board.ry': -.08, 'fx.dim': .2 }, 's'],
        [.6, { 'rider.crouch': .3, 'head.rx': .1, 'wings.rx': -.08, 'pend.rz': .3, ...AB(.5), 'board.rx': .04 }, 's'], [.72, { 'rider.crouch': .35, 'head.rx': .12, 'armL.rz': .2, 'armL.rx': -.5, 'pend.rz': -.1 }, 'o'], [1, {}, 'e']]),
      ev: [[.05, 'hit', 'heavy']], note: 'Struck, it throws the quill up and the page fans burst open, the ledger swings wild on its chain and the abacus rattles in its hands; it sinks onto the card, the pages fall back, and it recounts with one small tick of the quill and carries on.' }),
    // ---- shared moves it does its own way
    cruise: S => ({ name: 'Cruise, in measures', len: 2, loop: true, q: 'beat', mood: true,
      tr: mg(ex(2, .9), { 'lift.py': osc(.6, 1, 0), 'lift.rx': osc(.012, 1, .25), 'rider.crouch': { k: [[0, .1]], o: [[-.03, 2, 0, 2]] }, ...LEAN(.05), 'head.ry': { k: [[0, .12]], o: [[.14, 1, .25]] }, 'head.rx': osc(.03, 2, .1, 2),
        'armL.rz': { k: [[0, .5]], o: [[.06, 2, .2, 2]] }, 'armL.rx': -.35, 'armR.rx': -.6, 'armR.rz': -.1, 'held.py': 1, 'arm.py': 1, 'cape.rx': osc(.1, 1, .2), 'fx.trail': .6 }),
      note: 'It glides upright with the abacus held up, a precise tick of the knees on each beat, the head turning in measured sweeps, the skirt of pages and the paper tape streaming back, the ledger swinging three to the two beats.' }),
    land_heavy: (S, base) => Object.assign({}, base, { name: 'Land, heavy (the ledger slams shut)',
      tr: merge(base.tr, { 'wings.rx': [[0, -.3], [.12, .6, 'i'], [.42, -.55, 'o'], [1, 0, 'e']], 'wings.s': [[0, .1], [.12, -.15, 'i'], [.42, .12, 'o'], [1, 0, 'e']], 'cape.rx': [[0, -.3], [.12, .4, 'i'], [.45, -.4, 'o'], [1, 0, 'e']],
        'held.py': [[0, 0], [.12, -2.5, 'i'], [.32, 2, 'o'], [.55, -.5, 's'], [1, 0, 'e']], 'arm.py': [[0, 0], [.12, -2.5, 'i'], [.32, 2, 'o'], [.55, -.5, 's'], [1, 0, 'e']], 'pend.rz': [[0, 0], [.12, .6, 'o'], [.4, -.5, 's'], [1, 0, 'e']],
        'boardL.ry': [[0, 0], [.12, -.4, 'i'], [.45, .4, 'o'], [1, 0, 'e']], 'boardR.ry': [[0, 0], [.12, .4, 'i'], [.45, -.4, 'o'], [1, 0, 'e']], 'handsL.rz': [[0, 0], [.12, -.4, 'i'], [.45, .5, 'o'], [1, 0, 'e']], 'handsR.rz': [[0, 0], [.12, .4, 'i'], [.45, -.5, 'o'], [1, 0, 'e']] }),
      note: 'It comes down like a ledger slammed shut: the page fans snap closed against its back, the abacus bounces in its hands, then the pages spring open again as it rises out of the crouch.' }),
    stun: (S, base) => Object.assign({}, base, { name: 'Stunned (loses the count)',
      tr: merge(base.tr, { 'pend.rz': osc(.7, 5, 0), 'head.ry': osc(.3, 5, .1), 'head.rx': osc(.1, 5, .3), 'armL.rz': { k: [[0, 1.0]], o: [[.5, 5, 0]] }, 'armL.rx': -.4, 'armR.rz': { k: [[0, -1.0]], o: [[.4, 5, .3]] }, 'wings.rx': osc(.2, 5, .2), 'cape.rz': osc(.15, 5, 0), 'tail.rz': osc(.3, 5, .4) }),
      note: 'The card stalls and wobbles; the quill hand jabs and the head ticks five times to the bar instead of four, the ledger swings wild and the pages shiver: it has lost the count. It never falls.' }),
    kickflip: (S, base) => Object.assign({}, base, { name: 'Kickflip, four strokes',
      tr: merge(base.tr, { 'board.rx': [[0, 0], [.1, 0], [.25, -PI / 2, 'o'], [.33, -PI / 2], [.43, -PI, 'o'], [.51, -PI], [.6, -1.5 * PI, 'o'], [.68, -1.5 * PI], [.78, -TAU, 'o'], [1, -TAU]],
        'wings.rx': hits(1.5, [.375, .645, .9, 1.17], .2, -.3), 'armL.rz': hits(1.5, [.375, .645, .9, 1.17], .2, -.5) }),
      ev: [[.1, 'pop'], [.12, 'trick', 'Kickflip'], [.25, 'glyph'], [.43, 'glyph'], [.6, 'glyph'], [.78, 'glyph'], [.86, 'land']],
      note: 'The card does not spin, it is written: four exact quarter rolls, each one snapped and held, a stroke of light at every one, the page fans lifting with each, and the fifth is the catch.' }),
    boardslide: (S, base) => Object.assign({}, base, { name: 'Boardslide, along the rod',
      tr: merge(base.tr, { 'held.py': 1.5, 'arm.py': 1.5, 'held.pz': 1, 'arm.pz': 1, 'armR.rx': { k: [[0, -.95]], o: [[.08, 2, 0, 2]] }, 'armR.ry': { k: [[0, 0]], o: [[.3, 2, 0]] }, 'pend.rz': osc(.4, 5, 0), 'wings.rx': -.2 }),
      note: 'The card turned across the rail like a bead on its rod: the abacus is held up and the other hand slides a bead along it in time, the pages fanned.' }),
    summon_fusion: S => { const L = 4, t = b => b / L;
      return { name: 'Two and two, and the fifth', len: L, q: 'bar',
        tr: mg(seq([[0, {}], [t(.6), { ...QR(0, 1), ...BR(1), ...AB(1.5, 1), 'head.rx': .1, 'rider.crouch': .15 }, 'o'], [t(.9), { ...QR(0, 1), ...BR(1), ...AB(1.5, 1) }, 's'], [t(1), { ...QS(0, 1), ...BR(1), 'head.rx': .16, 'fx.glow': .8 }, 'i'],
          [t(1.3), { ...QR(1, 1) }, 'o'], [t(1.5), { ...QS(1, 1), 'head.rx': .16, 'fx.glow': 1 }, 'i'], [t(1.8), { ...QR(1, 1), ...BR(1) }, 'o'], [t(2), { ...BC(0, 1), ...QR(1, 1), 'head.rx': .16, 'fx.glow': 1.2 }, 'i'], [t(2.3), { ...BR(1) }, 'o'], [t(2.5), { ...BC(1, 1), 'head.rx': .16, 'fx.glow': 1.4 }, 'i'],
          [t(2.85), { 'armL.rx': -1.4, 'armL.rz': .1, 'armR.rx': -1.4, 'armR.rz': -.1, ...AB(2, 2), 'head.rx': -.1, 'rider.crouch': .3, 'fx.glow': 1.8 }, 'o'], [t(3), { 'armL.rx': -1.45, 'armL.rz': .05, 'armR.rx': -1.45, 'armR.rz': -.05, ...AB(2, 2), 'head.rx': -.15, 'fx.glow': 2.4 }, 's'],
          [t(3.6), { 'armL.rx': -1.45, 'armL.rz': .05, 'armR.rx': -1.45, 'armR.rz': -.05, ...AB(2, 2), 'head.rx': -.15, 'fx.glow': 1.4 }, 's'], [1, {}, 's']]),
          { 'wings.rx': hits(L, [1, 1.5, 2, 2.5, 3], .3, -.12) }, OPEN(L, 2.5, 3, 3.6, 4, .8), ex(L, .7, [[0, 0], [.1, 1], [.7, 1], [.76, .2], [.9, .2], [.97, 1], [1, 0]])),
        ev: [[t(1), 'glyph'], [t(1.5), 'glyph'], [t(2), 'glyph'], [t(2.5), 'glyph'], [t(3), 'fuse']], note: 'It writes two strokes with the quill and slides two beads with the other hand, then brings both hands together in front of it on the beat where the fifth would go: the two summons fuse into that place, and it holds still over them.' }; },
    command: S => ({ name: 'Ticks off a name', len: 1, q: 'beat',
      tr: mg(poses([[0, {}], [.2, { ...QR(0, 1), 'head.rx': .05 }, 'o'], [.35, { 'armL.rx': -1.45, 'armL.rz': .35, 'armL.ry': .2, 'head.rx': .15, 'upper.ry': .15, 'torso.rx': .1, 'fx.glow': .7 }, 'i'], [.75, { 'armL.rx': -1.4, 'armL.rz': .3, 'armL.ry': .2, 'upper.ry': .12 }], [1, {}, 's']]), { 'wings.rx': hits(1, [.35], .2, -.12) }),
      ev: [[.35, 'trick', 'command']], note: 'The quill comes down on one stroke and holds, pointing: the summons are ticked off the page and turn where it points.' }),
    hurt_idle: S => ({ len: 4, loop: true, q: 'bar', name: 'Idle, the count slipping',
      tr: mg(ex(4, .5), { 'lift.py': osc(.4, 1, 0), 'rider.crouch': { k: [[0, .4]], o: [[-.05, 2, 0, 2]] }, ...LEAN(.12), 'head.rx': { k: [[0, .25]], o: [[.04, 2, .1]] }, 'head.ry': osc(.08, 1, 0), 'armL.rz': { k: [[0, .2]], o: [[.08, 2, 0]] }, 'armL.rx': -.4, 'armR.rx': -.4, 'armR.rz': -.1,
        'held.py': -.8, 'arm.py': -.8, 'wings.rx': .15, 'cape.rx': .1, 'fx.dim': .25 }),
      note: 'Hunched over the abacus, the quill hand sagging and twitching once every two beats as if it had lost its place, the pages drooping, the ledger swinging on its own count.' }),
  }
});
})(typeof window !== 'undefined' ? window : globalThis);
// ---------- Motion cast: The Choir Below, the Sound Under All Music (Court god 4 of 5, the low choir under every map's music). DESIGN ONLY.
// Parts (every skin, same names; a skin lacks some, the engine skips them): card trail legs (the bell skirt with its faces) torso head cape (drowned train) tail (weed) heart (the cracked bell
//   in the chest niche) wings (the TWO RANKS OF ORGAN PIPES behind the head, one part: wings.rx rocks the fan, wings.s fans it wider, wings.sy swells it like an organ) halo (the stave ring behind
//   the head) armL (+x, the front upper arm, hand bell) armR (-x, the back upper arm, hand bell) arm (BOTH lower hands together) held (the tuning fork, in arm's front hand) pend (the five-bell chime,
//   in arm's trailing hand) ringA (the ring of sound round the waist, five arcs, one missing; ringA.s swells it outward) slab (the Fifth Seal under the card, epic skins).
//   Skin pieces, one skin each: jelly pourRing crown (rides the head) veil bowls rose wheelA wheelB stalks bolt aureole.
//   held and pend are their own parts, so every arm move is copied onto them here and the fork and chime stay in the lower hands (the front hand is (11.6, -4, 7.6) from the arm pivot, the
//   trailing hand (-12.6, -9, 3)). arm.rx < 0 lifts both lower hands forward and up (-1.4 is the fork at the chest, level with the chin), arm.rx > 0 swings them down and back.
//   armL.rz > 0 lifts the front hand bell out and up, armR.rz < 0 the back one; armL.rx < 0 / armR.rx < 0 swing a bell toward you.
// How it moves: a congregation in one body. It does not step or hop, it SWAYS (torso.rz, once a bar, like a choir with its eyes shut) and it BREATHES like an organ (torso, pipes and halo swell on
//   a slow tide). The song is four parts, one per beat: the heart bell (bass), the back hand bell (tenor), the front hand bell (alto), the pipes (treble), every beat a different voice
//   swelling while the ring of sound puffs outward. And then the fifth: on every fifth beat it holds ABSOLUTELY still, every extra stops dead, the light draws back, and it listens. Four sounded,
//   one silent, in every clip that has room for it. Colossal: big arcs, long holds, damped bell swings that ring out a bar. Court tempo 62 / 68 / 54.
(function (G) {
'use strict';
const M = G.DSMotion, { poses, merge, osc, TAU, PI } = M;
const B = (b, L) => b / L;
const seq = (list, end) => { const ch = new Set(); for (const p of list) for (const c in p[1]) ch.add(c);
  const last = list[list.length - 1][1]; if (end !== false) for (const c of ch) if (!(c in last)) last[c] = 0; return poses(list, { keep: true }); };
const fnk = (f, n) => { n = n || 200; const k = []; for (let i = 0; i <= n; i++) k.push([i / n, f(i / n), 'l']); return k; };
// add track sets together (a channel in two sets is summed)
const mg = (...sets) => { const o = {}; for (const t of sets) for (const c in t) o[c] = c in o ? ((a, b) => fnk(x => M.at(a, x, 1) + M.at(b, x, 1), 240))(o[c], t[c]) : t[c]; return o; };
const circle = (b0, b1, L, R, dir) => { const px = [[0, 0], [b0 / L, 0]], pz = [[0, 0], [b0 / L, 0]], ry = [[0, 0], [b0 / L, 0]], N = 16;
  for (let i = 1; i <= N; i++) { const u = i / N, s = u * u * (3 - 2 * u), th = TAU * s, t = (b0 + (b1 - b0) * u) / L;
    px.push([t, R * Math.sin(th), 'l']); pz.push([t, dir * R * (1 - Math.cos(th)), 'l']); ry.push([t, -dir * th, 'l']); }
  px.push([1, 0]); pz.push([1, 0]); ry.push([1, -dir * TAU]); return { 'demo.px': px, 'demo.pz': pz, 'demo.ry': ry }; };
// a swell on the given beats: it rises over att beats into the beat and eases away after it (a voice coming in). loop wraps the bar.
const voice = (L, beats, a, o) => { o = o || {}; const att = o.att == null ? .4 : o.att, dec = o.dec == null ? 1.3 : o.dec, loop = !!o.loop;
  return fnk(t => { const b = t * L; let v = 0; for (const k of beats) { let d = b - k; if (loop) d = (((d + att) % L) + L) % L - att; if (d < -att) continue;
    v += d < 0 ? Math.pow(Math.sin(PI / 2 * (1 + d / att)), 2) : Math.exp(-d * dec); } return a * v * (loop ? 1 : Math.min(1, (1 - t) / .14)); }, Math.max(160, Math.round(L * 24))); };
// a bell struck on the given beats: it swings out and rings down (a damped swing, 0 at the strike so nothing snaps)
const swing = (L, beats, a, o) => { o = o || {}; const dec = o.dec == null ? 1.0 : o.dec, ring = o.ring == null ? .7 : o.ring, loop = !!o.loop;
  return fnk(t => { const b = t * L; let v = 0; for (const k of beats) { let d = b - k; if (loop) d = ((d % L) + L) % L; if (d < 0) continue; v += Math.exp(-d * dec) * Math.sin(TAU * ring * d); } return a * v * (loop ? 1 : Math.min(1, (1 - t) / .14)); }, Math.max(200, Math.round(L * 30))); };
// every extra the ten skins can carry, alive on the beat. L beats, k how much, env fades it for a one-shot or silences it on the fifth (so a one-shot starts and ends at rest)
const ex = (L, k, env) => { k = k == null ? 1 : k; const c = Math.max(1, Math.round(L / 4)), T = o => env ? { o, env } : { o };
  return {
    'wings.sy': T([[.014 * k, c, 0]]), 'wings.rz': T([[.02 * k, c, .3]]), 'wings.rx': T([[.025 * k, c, .6]]), 'wings.ry': T([[.03 * k, c, .1]]),
    'halo.rz': T([[.04 * k, c, 0]]), 'halo.s': T([[.012 * k, c, .1]]),
    'ringA.ry': T([[.12 * k, c, 0]]), 'ringA.s': T([[-.035 * k, Math.max(1, Math.round(L)), 0, 2]]),
    'heart.rz': T([[.05 * k, c, .2]]), 'heart.rx': T([[.04 * k, c, .6]]),
    'cape.rz': T([[.07 * k, c, .5]]), 'cape.rx': T([[.06 * k, 2 * c, .1]]), 'tail.ry': T([[.15 * k, c, 0]]), 'tail.rx': T([[.08 * k, 2 * c, .2]]),
    'pend.rx': T([[.1 * k, c, .4]]), 'pend.rz': T([[.06 * k, 2 * c, 0]]), 'held.rz': T([[.03 * k, c, .2]]),
    'arm.rx': T([[.04 * k, c, .5]]), 'arm.ry': T([[.05 * k, c, 0]]),
    'slab.ry': T([[.08 * k, c, 0]]), 'slab.s': T([[.012 * k, c, .25]]),
    'jelly.ry': T([[.15 * k, c, 0]]), 'jelly.rz': T([[.04 * k, 2 * c, .3]]), 'jelly.py': T([[.8 * k, c, .2]]),
    'pourRing.s': T([[.025 * k, 2 * c, 0]]), 'pourRing.rz': T([[.05 * k, c, .4]]),
    'crown.ry': T([[.12 * k, c, 0]]), 'veil.ry': T([[.07 * k, c, .2]]), 'veil.rz': T([[.035 * k, 2 * c, 0]]),
    'bowls.rz': T([[.12 * k, c, 0]]), 'bowls.py': T([[.5 * k, c, .5]]), 'rose.rz': T([[.12 * k, c, .25]]), 'rose.s': T([[.012 * k, c, 0]]),
    'wheelA.rz': T([[.1 * k, c, 0]]), 'wheelB.rz': T([[-.14 * k, c, .3]]), 'stalks.rz': T([[.06 * k, c, 0]]), 'stalks.rx': T([[.05 * k, c, .4]]),
    'bolt.sy': T([[.04 * k, 2 * c, 0]]), 'aureole.rz': T([[.05 * k, c, .1]]), 'aureole.s': T([[.015 * k, c, .5]]) }; };

// held (the fork) and pend (the chime) are separate parts: copy every lower-arm turn onto them so they stay in the hands
function couple(c) {
  const tr = c.tr; if (!(tr['arm.rx'] || tr['arm.ry'] || tr['arm.rz'])) return c;
  const N = 200, g = (ch, t) => tr[ch] ? M.at(tr[ch], t, 1) : 0;
  for (const [part, HAND, K] of [['held', [11.6, -4, 7.6], .3], ['pend', [-12.6, -9, 3], .15]]) {   // K: how much of the arm's turn the fork / chime itself takes (the rest hangs true)
    const out = { px: [], py: [], pz: [], rx: [], ry: [], rz: [] };
    for (let i = 0; i <= N; i++) { const t = i / N, a = g('arm.rx', t), b = g('arm.ry', t), z = g('arm.rz', t);
      let [x, y, w] = HAND, x1 = x * Math.cos(z) - y * Math.sin(z), y1 = x * Math.sin(z) + y * Math.cos(z); x = x1; y = y1;
      x1 = x * Math.cos(b) + w * Math.sin(b); const w1 = -x * Math.sin(b) + w * Math.cos(b); x = x1; w = w1;
      y1 = y * Math.cos(a) - w * Math.sin(a); const w2 = y * Math.sin(a) + w * Math.cos(a); y = y1; w = w2;
      out.px.push(x - HAND[0]); out.py.push(y - HAND[1]); out.pz.push(w - HAND[2]); out.rx.push(a * K); out.ry.push(b * K); out.rz.push(z * K); }
    for (const ax of ['px', 'py', 'pz', 'rx', 'ry', 'rz']) { const ch = part + '.' + ax, old = tr[ch];
      tr[ch] = fnk(t => out[ax][Math.round(t * N)] + (old ? M.at(old, t, 1) : 0), N); } }
  return c;
}
const GL = (base, a) => ({ k: [[0, base]], o: [[-(a == null ? .15 : a), 4, 0, 2]] });
const MEET = 'Put your ear to the sand, rider. Under every song you ever rode to there are four bells and a silence, and the silence is mine to keep. Count with us. Do not ring the fifth.';
const L8 = 8, L20 = 20;

const clips = {
  // ================= presence
  idle: { len: 4, loop: true, q: 'bar', mood: true, name: 'Swaying, breathing in four parts',
    tr: mg(ex(4, 1), {
      'lift.py': osc(.7, 1, 0), 'lift.rx': osc(.015, 1, .25), 'lift.rz': osc(.015, 1, .6), 'rider.rz': osc(.02, 1, 0), 'rider.crouch': { k: [[0, .03]], o: [[-.02, 4, 0, 2]] },
      'torso.rz': osc(.07, 1, .05), 'upper.rz': osc(.03, 1, .2), 'upper.ry': osc(.05, 1, .3), 'torso.sx': osc(.012, 1, 0), 'torso.sz': osc(.012, 1, 0), 'torso.sy': osc(.014, 1, .5),
      'head.ry': osc(.12, 1, .5), 'head.rz': osc(.03, 1, .3), 'head.rx': { k: [[0, .02]], o: [[-.02, 4, .1, 2]] },
      'armL.rz': { k: [[0, .1]], o: [[.03, 1, .1]] }, 'armR.rz': { k: [[0, -.1]], o: [[.03, 1, .6]] }, 'fx.glow': GL(.35, .15) },
      { 'heart.rz': swing(4, [0], .2, { loop: true }), 'heart.s': voice(4, [0], .05, { loop: true }),
        'armR.rz': voice(4, [1], -.16, { loop: true }), 'pend.rx': swing(4, [1], .22, { loop: true }),
        'armL.rz': voice(4, [2], .16, { loop: true }), 'held.rz': swing(4, [2], .05, { ring: 2, dec: 1.6, loop: true }),
        'wings.sy': voice(4, [3], .035, { loop: true }), 'wings.s': voice(4, [3], .03, { loop: true }), 'halo.s': voice(4, [3], .05, { loop: true }), 'head.rx': voice(4, [3], -.07, { loop: true }),
        'ringA.s': voice(4, [0, 1, 2, 3], .07, { loop: true, dec: 2.2 }) }),
    note: 'It sways like a congregation with its eyes shut, the whole tower leaning once a bar, and breathes like an organ. Every beat a different voice swells: the heart bell, the back hand bell, the front hand bell, the pipes, and a ring of sound puffs out from its waist.' },

  fidget_a: { name: 'Four bells, and the fifth held', len: L8, q: 'bar',
    tr: mg(ex(L8, 1, [[0, 0], [B(.7, L8), 1], [B(4.4, L8), 1], [B(4.9, L8), 0], [B(6, L8), 0], [B(6.7, L8), 1], [B(7.3, L8), 1], [1, 0]]), seq([[0, {}],
      [B(.7, L8), { 'torso.sy': .03, 'wings.s': .05, 'ringA.s': -.08, 'armL.rz': .3, 'armR.rz': -.3, 'head.rx': -.1, 'fx.glow': .3 }, 's'],
      [B(1, L8), { 'torso.rx': .08, 'head.rx': .14, 'armL.rz': .35, 'armR.rz': -.35, 'ringA.s': .2, 'fx.glow': 1 }, 'o'],
      [B(2, L8), { 'torso.rx': .02, 'head.rx': .05, 'armR.rz': -1.05, 'armR.rx': -.3, 'head.ry': -.25, 'torso.rz': .08, 'ringA.s': .25, 'fx.glow': 1.1 }, 'o'],
      [B(3, L8), { 'armR.rz': -.3, 'armR.rx': 0, 'armL.rz': 1.05, 'armL.rx': -.3, 'head.ry': .25, 'torso.rz': -.08, 'ringA.s': .3, 'fx.glow': 1.2 }, 'o'],
      [B(4, L8), { 'armR.rz': -.95, 'armL.rz': .95, 'armL.rx': -.1, 'armR.rx': -.1, 'head.ry': 0, 'head.rx': -.3, 'torso.rz': 0, 'torso.rx': -.04, 'wings.s': .16, 'wings.rx': -.2, 'halo.s': .12, 'ringA.s': .4, 'fx.glow': 1.5 }, 'o'],
      [B(4.4, L8), { 'fx.glow': 1.3 }, 's'],
      [B(5, L8), { 'fx.glow': .2, 'fx.dim': .25 }, 's'], [B(6, L8), { 'fx.glow': .2, 'fx.dim': .25 }, 'l'],
      [B(7, L8), { 'armR.rz': -.4, 'armL.rz': .4, 'armL.rx': 0, 'armR.rx': 0, 'head.rx': .08, 'head.ry': .3, 'wings.s': .06, 'wings.rx': 0, 'halo.s': .04, 'ringA.s': .08, 'fx.glow': .3, 'fx.dim': .08 }, 's'], [1, {}, 's']]),
      { 'heart.rz': swing(L8, [1], .3), 'pend.rz': swing(L8, [2], .35), 'held.rz': swing(L8, [3], .07, { ring: 2, dec: 1.6 }), 'wings.sy': voice(L8, [4], .05) }),
    ev: [[B(1, L8), 'glyph'], [B(2, L8), 'glyph'], [B(3, L8), 'glyph'], [B(4, L8), 'glyph']],
    note: 'It counts a song on its own bells: the heart bell, the back hand bell, the front hand bell, then the pipes flare. On the fifth beat everything stops dead and the light draws in, and it holds the silence a whole beat before it breathes out and turns its face to you.' },

  fidget_b: { name: 'Listens to what is under it', len: L8, q: 'bar',
    tr: mg(ex(L8, 1, [[0, 0], [B(.6, L8), 1], [B(4.5, L8), 1], [B(4.9, L8), 0], [B(6, L8), 0], [B(6.6, L8), 1], [B(7.4, L8), 1], [1, 0]]), seq([[0, {}],
      [B(.9, L8), { 'torso.rx': .22, 'head.rx': .35, 'arm.rx': .2, 'armL.rz': .05, 'armR.rz': -.05 }, 's'],
      [B(2, L8), { 'torso.rx': .28, 'head.rx': .4, 'arm.rx': .5, 'fx.glow': .6 }, 's'],
      [B(2.6, L8), { 'arm.rx': .62, 'fx.glow': 1 }, 'i'],
      [B(3.5, L8), { 'arm.rx': -.4, 'torso.rx': .12, 'head.rx': .2 }, 's'],
      [B(4, L8), { 'arm.rx': -1.4, 'torso.rx': .03, 'head.rx': .05, 'head.ry': .5, 'head.rz': -.16, 'torso.rz': -.05, 'armL.rz': .5, 'armR.rz': -.5, 'ringA.s': .1, 'fx.glow': .7 }, 's'],
      [B(5, L8), { 'fx.glow': .15, 'fx.dim': .2 }, 'l'], [B(6, L8), { 'fx.glow': .15, 'fx.dim': .2 }, 'l'],
      [B(6.8, L8), { 'arm.rx': -.5, 'head.ry': -.1, 'head.rz': 0, 'head.rx': -.1, 'torso.rz': 0, 'armL.rz': .3, 'armR.rz': -.3, 'fx.glow': .3, 'fx.dim': .05 }, 's'],
      [B(7.4, L8), { 'wings.s': .08, 'wings.rx': -.1, 'ringA.s': .1, 'arm.rx': -.15, 'head.rx': -.04 }, 's'], [1, {}, 's']]),
      { 'held.rz': swing(L8, [2.6], .12, { ring: 2.2, dec: 1.3 }), 'heart.rz': swing(L8, [2.6], .12) }),
    ev: [[B(2.6, L8), 'glyph']],
    note: 'It bows down over the card and strikes its tuning fork on the edge, then lifts the humming fork to the side of its great head and cocks its face to listen to what sings below it. The fifth beat it does not breathe. Then the pipes shiver, as if something answered, and it turns to look at you.' },

  taunt: { name: 'Holds the fifth at you', len: 2, q: 'beat',
    tr: mg(ex(2, .8, [[0, 0], [.12, 1], [.45, 1], [.55, 0], [.85, 0], [.97, 1], [1, 0]]), seq([[0, {}],
      [.15, { 'head.rx': -.25, 'armL.rz': .9, 'armR.rz': -.9, 'wings.s': .1, 'ringA.s': -.1, 'torso.rx': -.05 }, 's'],
      [.3, { 'head.rx': -.18, 'head.ry': .35, 'armL.rz': 1.25, 'armR.rz': -1.25, 'wings.s': .14, 'wings.rx': -.15, 'ringA.s': .5, 'torso.rx': -.08, 'fx.glow': 1.6 }, 'o'],
      [.5, { 'head.ry': .3, 'fx.glow': .3, 'fx.dim': .25 }, 's'], [.85, { 'head.ry': .3, 'fx.glow': .3, 'fx.dim': .25 }, 'l'], [1, {}, 's']]),
      { 'heart.rz': swing(2, [.5], .25), 'pend.rz': swing(2, [.5], .25) }),
    ev: [[.3, 'taunt']], note: 'It lifts its chin and both hand bells and tolls once at you, and then goes completely still, face turned to you, holding the silent fifth until you flinch.' },

  signature: { name: 'The Fifth Note (signature: four tolls, a quarter turn each, and a silent landing)', len: 3, unit: 'sim', q: 'now', grp: 'Specials',
    tr: mg(ex(3, .9, [[0, 0], [.12, 1], [.68, 1], [.74, 0], [.86, 0], [.97, 1], [1, 0]]), merge(seq([[0, { 'rider.crouch': .1 }],
      [.1, { 'rider.crouch': .3, 'torso.rx': .12, 'head.rx': .22, 'armL.rz': .1, 'armR.rz': -.1, 'wings.s': -.08, 'ringA.s': -.15, 'halo.s': -.04, 'fx.dim': .15 }, 's'],
      [.167, { 'rider.py': 2, 'rider.crouch': -.1, 'torso.rx': -.04, 'head.rx': -.1, 'armL.rz': 1.5, 'armR.rz': -1.5, 'arm.rx': -.6, 'wings.s': .02, 'ringA.s': .25, 'halo.s': .04, 'demo.py': 8, 'fx.glow': 1, 'fx.dim': 0 }, 'o'],
      [.333, { 'rider.py': 4, 'armL.rz': 2.3, 'armR.rz': -2.3, 'arm.rx': -1, 'head.rx': -.25, 'wings.s': .1, 'wings.rx': -.12, 'ringA.s': .45, 'halo.s': .09, 'demo.py': 16, 'fx.glow': 1.4, 'fx.trail': 1 }, 'o'],
      [.5, { 'rider.py': 5, 'board.py': 1.5, 'armL.rz': 2.8, 'armR.rz': -2.8, 'arm.rx': -1.4, 'head.rx': -.4, 'wings.s': .16, 'wings.rx': -.2, 'ringA.s': .65, 'halo.s': .15, 'demo.py': 22, 'fx.glow': 1.8, 'fx.trail': 1.6 }, 'o'],
      [.667, { 'rider.py': 6, 'board.py': 2, 'armL.rz': 3, 'armR.rz': -3, 'arm.rx': -1.55, 'head.rx': -.45, 'wings.s': .22, 'wings.rx': -.26, 'ringA.s': .9, 'halo.s': .22, 'demo.py': 26, 'fx.glow': 2, 'fx.trail': 2 }, 'o'],
      [.72, { 'fx.glow': .3, 'fx.dim': .35, 'fx.trail': 0 }, 's'], [.83, { 'fx.glow': .3, 'fx.dim': .35 }, 'l'],
      [.93, { 'rider.py': 2, 'board.py': .5, 'armL.rz': 1.2, 'armR.rz': -1.2, 'arm.rx': -.5, 'head.rx': -.1, 'wings.s': .06, 'wings.rx': 0, 'ringA.s': .1, 'halo.s': .03, 'demo.py': 8, 'fx.glow': .3, 'fx.dim': .15 }, 'i'],
      [1, {}, 'e']]),
      { 'demo.ry': [[0, 0], [.167, 0], [.24, PI / 2, 'x'], [.333, PI / 2], [.4, PI, 'x'], [.5, PI], [.57, PI * 1.5, 'x'], [.667, PI * 1.5], [.74, TAU, 'x'], [1, TAU]] }),
      { 'heart.rz': swing(3, [.5, 1, 1.5, 2], .3, { dec: .8 }), 'pend.rz': swing(3, [1, 2], .3), 'held.rz': swing(3, [1.5], .08, { ring: 2.2 }), 'wings.sy': voice(3, [2], .05) }),
    ev: [[.1, 'pop'], [.12, 'trick', 'The Fifth Note'], [.167, 'glyph'], [.333, 'glyph'], [.5, 'glyph'], [.667, 'glyph'], [.667, 'element']],
    note: 'It swells up on the tide with every arm rising, and tolls four times on the half beats, the whole body turning a quarter each time until the choir has gone full circle, the ring of sound bigger at every toll. Then the fifth: it hangs at the top dead still, the light drawn in, and sinks back to the card with no sound at all.' },

  story_entrance: { name: 'Out of the Choir Mouth, four bells and the silence', len: L20, q: 'bar', mouthOpen: 4, line: MEET,
    tr: mg(ex(L20, .9, [[0, .3], [B(4, L20), .5], [B(7.5, L20), 1], [B(11.6, L20), 1], [B(12, L20), 0], [B(12.8, L20), 0], [B(13.5, L20), 1], [B(17.6, L20), 1], [B(18, L20), 0], [B(18.9, L20), 0], [B(19.6, L20), .6], [1, 0]]),
      merge(seq([[0, { 'rider.crouch': .5, 'torso.rx': .3, 'head.rx': .45, 'arm.rx': .35, 'wings.s': -.1, 'ringA.s': -.3, 'halo.s': -.06, 'fx.dim': .55 }],
        [B(3, L20), { 'fx.dim': .45 }, 's'], [B(4, L20), { 'rider.crouch': .45, 'head.rx': .4, 'fx.dim': .35 }, 's'],
        [B(6, L20), { 'rider.crouch': .25, 'torso.rx': .14, 'head.rx': .2, 'arm.rx': .15, 'wings.s': -.03, 'ringA.s': -.12, 'halo.s': -.02, 'fx.dim': .12 }, 's'],
        [B(7.3, L20), { 'rider.crouch': 0, 'torso.rx': 0, 'head.rx': -.12, 'arm.rx': 0, 'armL.rz': .5, 'armR.rz': -.5, 'wings.s': .1, 'ringA.s': .15, 'halo.s': .08, 'fx.dim': 0, 'fx.glow': 1 }, 'o'],
        [B(8, L20), { 'armL.rz': .3, 'armR.rz': -.3, 'head.ry': .4, 'upper.ry': .12, 'fx.glow': .5, 'wings.s': .05 }, 's'],
        [B(10, L20), { 'head.ry': .25, 'torso.rz': -.04 }, 's'],
        [B(12, L20), { 'head.ry': 0, 'upper.ry': 0, 'torso.rz': 0, 'armL.rz': .3, 'armR.rz': -.3, 'fx.glow': .25, 'ringA.s': .05 }, 's'],
        [B(12.9, L20), { 'arm.rx': -1.4, 'head.ry': .5, 'head.rz': -.15, 'head.rx': .05, 'torso.rx': .05, 'armL.rz': .8, 'armR.rz': -.8, 'fx.glow': 1 }, 's'],
        [B(13.6, L20), { 'arm.rx': -1.45, 'head.ry': .45, 'head.rz': -.16, 'fx.glow': 1.1 }, 's'],
        [B(14, L20), { 'arm.rx': .55, 'armL.rx': -.6, 'armR.rx': -.6, 'armL.rz': .5, 'armR.rz': -.5, 'torso.rx': .2, 'head.rx': .3, 'head.ry': 0, 'head.rz': 0, 'ringA.s': .35, 'fx.glow': 1.6 }, 'o'],
        [B(15, L20), { 'arm.rx': 0, 'armL.rx': 0, 'armR.rx': -.4, 'armR.rz': -1.7, 'armL.rz': .3, 'torso.rx': .04, 'torso.rz': .06, 'head.rx': -.05, 'head.ry': -.3, 'head.rz': .15, 'ringA.s': .4, 'fx.glow': 1.6 }, 'o'],
        [B(16, L20), { 'armR.rx': 0, 'armR.rz': -.7, 'armL.rx': -.4, 'armL.rz': 1.7, 'torso.rz': -.06, 'head.ry': .3, 'head.rz': -.15, 'ringA.s': .5, 'fx.glow': 1.7 }, 'o'],
        [B(17, L20), { 'armL.rx': 0, 'armL.rz': 2.4, 'armR.rz': -2.4, 'torso.rz': 0, 'torso.rx': -.04, 'arm.rx': -1.2, 'wings.s': .22, 'wings.rx': -.2, 'halo.s': .2, 'head.rx': -.35, 'head.ry': 0, 'head.rz': 0, 'ringA.s': .7, 'fx.glow': 2 }, 'o'],
        [B(17.5, L20), { 'fx.glow': 1.8 }, 's'],
        [B(18, L20), { 'fx.glow': .8, 'fx.dim': .15 }, 's'], [B(19, L20), { 'fx.glow': .8, 'fx.dim': .15 }, 'l'],
        [B(19.4, L20), { 'armL.rz': .6, 'armR.rz': -.6, 'arm.rx': -.4, 'wings.s': .06, 'wings.rx': 0, 'halo.s': .04, 'head.rx': 0, 'ringA.s': .1, 'fx.glow': .3, 'fx.dim': .04 }, 's'], [1, {}, 's']]),
        circle(8, 12, L20, 14, 1)),
      { 'heart.rz': swing(L20, [3, 4, 5, 6, 8, 9, 10, 11, 14, 15, 16, 17], .28, { dec: 1.1 }), 'ringA.s': voice(L20, [3, 4, 5, 6, 8, 9, 10, 11, 14, 15, 16, 17], .06, { dec: 2.2 }),
        'pend.rz': swing(L20, [4, 9, 15], .25), 'held.rz': swing(L20, [5, 10, 16], .06, { ring: 2 }), 'wings.sy': voice(L20, [6, 11, 17], .04) }),
    ev: [[0, 'mouth_rise'], [B(2, L20), 'mouth_part'], [B(4, L20), 'mouth_open'], [B(7, L20), 'mouth_out'], [B(12.9, L20), 'glyph'],
      [B(14, L20), 'summon', 'The Drowned Bell'], [B(15, L20), 'summon', 'The Blind Piper'], [B(16, L20), 'summon', 'The Deep Cantor'], [B(17, L20), 'summon', 'The Organ Leech'], [B(17, L20), 'element']],
    note: 'The Choir rises out of its own singing mouth bowed and dim, four bells tolling as it surfaces and a silent fifth as it rides out. It circles you slowly on four more tolls, stops dead on the silence, lifts its fork to listen to the ground, and then rings four bells that call The Drowned Bell, The Blind Piper, The Deep Cantor and The Organ Leech up out of the floor, one a beat, before the last silence.' },

  select_pose: { name: 'Picked: the choir standing', len: 8, loop: true, q: 'bar',
    tr: mg(ex(8, 1), {
      'lift.py': osc(.9, 2, 0), 'lift.rz': osc(.012, 2, .5), 'rider.crouch': { k: [[0, .03]], o: [[-.02, 8, 0, 2]] }, 'rider.rz': osc(.02, 1, 0),
      'upper.ry': { k: [[0, .3]], o: [[.03, 1, 0]] }, 'torso.rz': osc(.05, 1, 0), 'torso.sy': osc(.014, 2, .2), 'torso.rx': -.02,
      'head.ry': { k: [[0, .38]], o: [[.06, 1, .2]] }, 'head.rx': { k: [[0, -.12]], o: [[-.02, 8, .1, 2]] }, 'head.rz': osc(.03, 2, 0),
      'armL.rz': { k: [[0, .55]], o: [[.05, 2, 0]] }, 'armR.rz': { k: [[0, -.5]], o: [[.05, 2, .3]] }, 'armL.rx': -.25, 'armR.rx': -.2, 'arm.rx': { k: [[0, -.3]] },
      'wings.s': { k: [[0, .07]], o: [[.012, 2, 0]] }, 'halo.s': { k: [[0, .05]], o: [[.01, 2, .2]] }, 'fx.glow': { k: [[0, .8]], o: [[-.25, 8, 0, 2]] } },
      { 'heart.rz': swing(8, [0, 1, 2, 3, 5, 6, 7], .1, { loop: true, dec: 1.6 }), 'ringA.s': voice(8, [0, 1, 2, 3, 5, 6, 7], .1, { loop: true, dec: 2 }),
        'wings.sy': voice(8, [3, 7], .03, { loop: true }) }),
    note: 'Three-quarter to you with both hand bells lifted and the fork held up like a crozier, swaying slow as a congregation. Four beats of the ring of sound puffing out, then a beat where nothing moves, then three more.' },

  summon_in: { name: 'Four voices, one note', len: 2, q: 'beat',
    tr: mg(ex(2, .8, [[0, 0], [.15, 1], [.85, 1], [1, 0]]), seq([[0, {}],
      [.2, { 'armL.rz': .6, 'armR.rz': -.6, 'head.rx': -.2, 'torso.rx': -.04, 'wings.s': .06, 'ringA.s': -.1, 'arm.rx': -.4 }, 's'],
      [.5, { 'armL.rz': .5, 'armR.rz': -.5, 'armL.rx': -.9, 'armR.rx': -.9, 'arm.rx': -1.1, 'head.rx': .1, 'torso.rx': .1, 'wings.s': .16, 'wings.rx': -.15, 'ringA.s': .6, 'halo.s': .1, 'fx.glow': 1.9 }, 'o'],
      [.75, { 'armL.rx': -.4, 'armR.rx': -.4, 'arm.rx': -.6, 'wings.s': .06, 'ringA.s': .2, 'fx.glow': .8 }, 's'], [1, {}, 's']]),
      { 'heart.rz': swing(2, [1], .28) }),
    ev: [[.4, 'glyph'], [.5, 'summon']], note: 'It draws up all four voices, then the heart bell tolls and every hand sweeps forward: the summon rises out of the sound on the beat.' },

  victory: { name: 'Victory: four tolls, the held fifth, the swell', len: 8, q: 'bar',
    tr: mg(ex(8, 1, [[0, 0], [B(.7, 8), 1], [B(4.4, 8), 1], [B(4.9, 8), 0], [B(6, 8), 0], [B(6.5, 8), 1], [B(7.4, 8), 1], [1, 0]]), merge(seq([[0, {}],
      [B(.8, 8), { 'torso.sy': .03, 'wings.s': .04, 'armL.rz': .3, 'armR.rz': -.3, 'head.rx': -.1 }, 's'],
      [B(1, 8), { 'torso.rx': .1, 'head.rx': .1, 'ringA.s': .3, 'fx.glow': 1, 'lift.py': 1 }, 'o'],
      [B(2, 8), { 'torso.rx': 0, 'armR.rz': -1.4, 'head.ry': -.2, 'ringA.s': .35, 'fx.glow': 1.2, 'lift.py': 2 }, 'o'],
      [B(3, 8), { 'armR.rz': -.4, 'armL.rz': 1.4, 'head.ry': .2, 'ringA.s': .4, 'fx.glow': 1.4, 'lift.py': 3 }, 'o'],
      [B(4, 8), { 'armL.rz': 2.7, 'armR.rz': -2.7, 'arm.rx': -1.3, 'head.rx': -.4, 'head.ry': 0, 'wings.s': .2, 'wings.rx': -.2, 'halo.s': .2, 'ringA.s': .5, 'fx.glow': 1.8, 'lift.py': 3.5 }, 'o'],
      [B(4.4, 8), { 'fx.glow': 1.6 }, 's'], [B(5, 8), { 'fx.glow': 1.6 }, 'l'], [B(6, 8), { 'fx.glow': 1.6 }, 'l'],
      [B(6.6, 8), { 'armL.rz': 3, 'armR.rz': -3, 'arm.rx': -1.5, 'head.rx': -.5, 'wings.s': .3, 'wings.rx': -.3, 'halo.s': .3, 'ringA.s': 1, 'fx.glow': 2, 'lift.py': 4 }, 'o'],
      [B(7.4, 8), { 'armL.rz': .5, 'armR.rz': -.5, 'arm.rx': -.4, 'head.rx': -.1, 'wings.s': .08, 'wings.rx': 0, 'halo.s': .06, 'ringA.s': .15, 'fx.glow': .6, 'lift.py': 1.5 }, 's'], [1, {}, 's']]),
      { 'demo.ry': [[0, 0], [B(.9, 8), 0], [B(1.5, 8), PI / 2, 'x'], [B(2, 8), PI / 2], [B(2.5, 8), PI, 'x'], [B(3, 8), PI], [B(3.5, 8), PI * 1.5, 'x'], [B(4, 8), PI * 1.5], [B(4.6, 8), TAU, 'x'], [1, TAU]] }),
      { 'heart.rz': swing(8, [1, 2, 3, 4, 6.6], .3, { dec: .9 }), 'pend.rz': swing(8, [2, 3, 6.6], .3), 'wings.sy': voice(8, [4, 6.6], .05) }),
    ev: [[B(1, 8), 'victory'], [B(2, 8), 'glyph'], [B(3, 8), 'glyph'], [B(4, 8), 'glyph'], [B(6.6, 8), 'glyph'], [B(6.6, 8), 'element']],
    note: 'Four tolls while the whole choir turns a quarter at each, the arms climbing one by one until all four hands are overhead. Then the fifth beat: nothing moves at all, the light held steady. Then everything swells at once, pipes fanned and the ring of sound as wide as it goes, and it settles.' },

  defeat: { name: 'Defeat: the voices fall silent one by one', len: 8, q: 'bar',
    tr: mg(ex(8, .5, [[0, 1], [B(2, 8), .7], [B(4, 8), .35], [B(6.5, 8), 0], [1, 0]]), seq([[0, {}],
      [B(.8, 8), { 'upper.rx': -.25, 'head.rx': -.3, 'torso.rz': -.08, 'board.rx': .2, 'lift.px': -1.6, 'armL.rz': .9, 'armR.rz': -.9, 'wings.rx': -.2, 'fx.dim': .3 }, 'o'],
      [B(2, 8), { 'rider.crouch': .35, 'upper.rx': .2, 'head.rx': .4, 'torso.rz': 0, 'armR.rz': -.2, 'armL.rz': .7, 'board.rx': -.05, 'lift.px': 0, 'lift.py': -2.5, 'ringA.s': -.1, 'wings.s': -.03, 'halo.s': -.04, 'fx.dim': .45, 'fx.trail': -1 }, 's'],
      [B(3.5, 8), { 'rider.crouch': .5, 'upper.rx': .28, 'head.rx': .5, 'armL.rz': .15, 'arm.rx': .3, 'lift.py': -4, 'ringA.s': -.2, 'wings.s': -.06, 'fx.dim': .55 }, 's'],
      [B(5, 8), { 'rider.crouch': .55, 'torso.rx': .35, 'head.rx': .6, 'arm.rx': .55, 'wings.rx': .22, 'lift.py': -5.5, 'ringA.s': -.26, 'fx.dim': .65 }, 's'],
      [B(6.5, 8), { 'rider.crouch': .58, 'torso.rx': .42, 'head.rx': .65, 'lift.py': -7, 'ringA.s': -.3, 'fx.dim': .78 }, 's'],
      [1, { 'lift.py': -7.5, 'fx.dim': .8 }, 's']], false),
      { 'heart.rz': swing(8, [.8, 6.5], .25, { dec: .8 }), 'pend.rz': swing(8, [2], .3, { dec: 1.3 }) }),
    ev: [[B(.5, 8), 'ko'], [B(.8, 8), 'defeat']],
    note: 'Struck down, its bells flung wide, the voices drop out one at a time: the hand bells, the chime, the pipes darkening, the ring of sound closing. It kneels bowed on the sinking dim card, the heart bell tolls once more and then is silent. It stays on the card.' },

  meet_talk: { name: 'Speaking: one endless note', len: 4, loop: true, q: 'bar',
    tr: mg(ex(4, .8), {
      'lift.py': osc(.6, 1, 0), 'rider.crouch': { k: [[0, .03]], o: [[-.02, 4, 0, 2]] }, 'upper.ry': { k: [[0, .14]], o: [[.03, 1, .2]] }, 'torso.rz': osc(.04, 1, 0), 'torso.sy': osc(.012, 1, .5),
      'head.rx': { k: [[0, -.05]], o: [[.05, 1, 0], [-.03, 4, .1, 2]] }, 'head.ry': { k: [[0, .22]], o: [[.08, 1, 0]] }, 'head.rz': osc(.03, 1, .3),
      'armL.rx': { k: [[0, -.7]], o: [[.2, 2, .1]] }, 'armL.rz': { k: [[0, .45]], o: [[.1, 2, 0]] }, 'armL.ry': osc(.2, 2, .3), 'armR.rz': { k: [[0, -.3]], o: [[.04, 1, .5]] },
      'arm.rx': { k: [[0, -.25]] }, 'wings.s': { k: [[0, .03]], o: [[.015, 4, 0, 2]] }, 'fx.glow': GL(.5, .2) },
      { 'ringA.s': voice(4, [0, 1, 2, 3], .05, { loop: true, dec: 2 }), 'heart.rz': swing(4, [0, 2], .1, { loop: true, dec: 1.5 }) }),
    note: 'It speaks the way an organ does: one long note with the pipes swelling on the beat, the great face lifting and lowering with the breath, one hand bell opening toward you and the ring of sound pulsing at its waist.' },

  hit_heavy: { name: 'Hit, heavy (struck like a bell)', len: 1.5, q: 'now', add: true,
    tr: mg(seq([[0, {}],
      [.1, { 'upper.rx': -.3, 'head.rx': -.4, 'head.ry': .3, 'torso.rz': -.1, 'armL.rz': 1.3, 'armR.rz': -1.3, 'board.rx': .3, 'board.ry': .25, 'lift.px': -2.5, 'lift.rx': .15, 'wings.rx': -.3, 'wings.s': .08, 'ringA.s': .45, 'fx.dim': .4 }, 'o'],
      [.35, { 'upper.rx': .1, 'head.rx': -.1, 'head.ry': -.1, 'torso.rz': .04, 'armL.rz': .5, 'armR.rz': -.5, 'board.rx': -.15, 'board.ry': -.1, 'lift.px': 0, 'lift.rx': 0, 'wings.rx': .1, 'wings.s': .03, 'ringA.s': .15, 'fx.dim': .2 }, 's'],
      [.65, { 'board.rx': .04, 'board.ry': 0, 'head.ry': .05, 'ringA.s': 0, 'fx.dim': .05 }, 's'], [1, {}, 'e']]),
      { 'heart.rz': swing(1.5, [.1], .4, { dec: 1.4 }), 'pend.rz': swing(1.5, [.1], .4, { dec: 1.5 }), 'torso.sy': swing(1.5, [.1], -.03, { dec: 1.8, ring: 1.4 }), 'wings.rz': swing(1.5, [.1], .08, { dec: 1.6, ring: 1.4 }) }),
    ev: [[.05, 'hit', 'heavy']], note: 'The blow rings through it like a bell: it barely moves, but the heart bell, the chime and the pipes all shudder and ring on, a ring of sound shocked out of its waist.' },

  // ================= shared moves it does its own way
  cruise: { name: 'Cruise, on the tide', len: 2, loop: true, q: 'beat', mood: true,
    tr: mg(ex(2, .9), { 'lift.py': osc(.9, 1, 0), 'lift.rx': osc(.03, 1, .25), 'lift.rz': osc(.02, 1, .1), 'rider.crouch': { k: [[0, .08]], o: [[-.03, 2, 0, 2]] },
      'torso.rx': { k: [[0, .1]], o: [[-.02, 2, .05, 2]] }, 'torso.rz': osc(.05, 1, 0), 'upper.ry': osc(.04, 1, .3), 'head.ry': osc(.1, 1, .2),
      'armL.rz': { k: [[0, .35]], o: [[.05, 1, 0]] }, 'armR.rz': { k: [[0, -.35]], o: [[.05, 1, .4]] }, 'armL.rx': osc(-.08, 1, 0), 'arm.rx': { k: [[0, -.2]], o: [[.05, 1, .3]] },
      'ringA.s': voice(2, [0, 1], .06, { loop: true, dec: 2 }), 'wings.sy': osc(.02, 1, .3), 'fx.trail': .7 }),
    note: 'It does not ride so much as drift: a slow tidal swell under the card, leaning a little forward, both hand bells out and swaying, the ring of sound puffing on every beat.' },

  hurt_idle: { name: 'Idle, low on life (a voice has dropped out)', len: 4, loop: true, q: 'bar',
    tr: mg(ex(4, .5), { 'lift.py': osc(.4, 1, 0), 'rider.crouch': { k: [[0, .15]], o: [[-.03, 2, 0, 2]] }, 'torso.rx': { k: [[0, .28]], o: [[.03, 2, .1, 2]] }, 'torso.rz': osc(.04, 1, 0),
      'head.rx': { k: [[0, .3]] }, 'head.ry': osc(.06, 1, .3), 'armL.rz': .1, 'armR.rz': -.05, 'arm.rx': .3, 'wings.s': -.06, 'wings.rx': .12, 'ringA.s': -.2, 'halo.s': -.05, 'fx.dim': .3 },
      { 'heart.rz': swing(4, [0], .12, { loop: true, dec: 1.2 }) }),
    note: 'Bowed and heavy, one voice gone out of the chord: the pipes sag, the ring of sound is thin, the hands hang low, and only the heart bell still tolls once a bar.' },

  land: { name: 'Land, the whole bell rings', len: 1, unit: 'beat', q: 'now',
    tr: mg(seq([[0, { 'demo.py': 3 }], [.12, { 'demo.py': 0, 'rider.crouch': .2, 'lift.py': -1.2, 'torso.sy': -.03, 'torso.rx': .06, 'armL.rz': .5, 'armR.rz': -.5, 'ringA.s': .4, 'fx.glow': .8 }, 'i'],
      [.45, { 'rider.crouch': .05, 'lift.py': .3, 'torso.sy': .01, 'armL.rz': .25, 'armR.rz': -.25, 'ringA.s': .15, 'fx.glow': .3 }, 'o'], [1, {}, 'e']]), { 'heart.rz': swing(1, [.12], .25, { dec: 2 }) }),
    ev: [[.12, 'land', 'light']], note: 'It settles onto the card with a soft toll: the skirt gives a little, the heart bell swings and a ring of sound spreads from its waist.' },
  land_heavy: { name: 'Land, heavy (a great bell struck)', len: 1.5, unit: 'beat', q: 'now',
    tr: mg(seq([[0, { 'demo.py': 8 }], [.12, { 'demo.py': 0, 'rider.crouch': .4, 'lift.py': -2.6, 'torso.sy': -.06, 'torso.rx': .12, 'head.rx': .15, 'armL.rz': .9, 'armR.rz': -.9, 'arm.rx': .2, 'wings.rx': -.15, 'ringA.s': .9, 'fx.glow': 1.6 }, 'i'],
      [.45, { 'rider.crouch': .1, 'lift.py': .6, 'torso.sy': .02, 'armL.rz': .4, 'armR.rz': -.4, 'arm.rx': 0, 'wings.rx': .05, 'ringA.s': .3, 'fx.glow': .6 }, 'o'], [1, {}, 'e']]),
      { 'heart.rz': swing(1.5, [.18], .4, { dec: 1.5 }), 'pend.rz': swing(1.5, [.18], .35, { dec: 1.5 }), 'wings.rz': swing(1.5, [.18], .07, { dec: 1.6, ring: 1.4 }) }),
    ev: [[.12, 'land', 'heavy']], note: 'A great bell struck: the skirt sinks, the hand bells fly out wide, a thick ring of sound rolls out across the ground and the heart bell tolls on.' },

  kickflip: { name: 'Kickflip (the card rolls under a held pose)', len: 1.5, unit: 'sim', q: 'now', wrap: true,
    tr: mg(merge(seq([[0, { 'rider.crouch': .15 }], [.1, { 'rider.crouch': .3, 'torso.rx': .1, 'armL.rz': .6, 'armR.rz': -.6, 'wings.s': -.04, 'ringA.s': -.1 }, 's'],
      [.2, { 'rider.py': 2, 'rider.crouch': -.1, 'armL.rz': 1.8, 'armR.rz': -1.8, 'arm.rx': -.8, 'wings.s': .06, 'ringA.s': .3, 'demo.py': 5 }, 'o'],
      [.42, { 'rider.py': 4.5, 'rider.crouch': .1, 'board.py': 1.6, 'armL.rz': 2.4, 'armR.rz': -2.4, 'arm.rx': -1.2, 'head.rx': -.25, 'torso.rx': .04, 'wings.s': .14, 'wings.rx': -.15, 'halo.s': .1, 'ringA.s': .55, 'demo.py': 16, 'fx.glow': 1.2 }, 'o'],
      [.72, { 'rider.py': 2.8, 'board.py': 1.2, 'armL.rz': 1.5, 'armR.rz': -1.5, 'arm.rx': -.6, 'wings.s': .06, 'ringA.s': .2, 'demo.py': 12 }, 's'],
      [.86, { 'rider.crouch': .35, 'torso.rx': .1, 'armL.rz': .6, 'armR.rz': -.6, 'arm.rx': 0, 'wings.s': 0, 'ringA.s': .3, 'demo.py': 2, 'fx.glow': .8 }, 'i'], [1, {}, 'e']]),
      { 'board.rx': [[0, 0], [.1, 0], [.78, -TAU, 's'], [1, -TAU]] }), { 'heart.rz': swing(1.5, [1.3], .3, { dec: 1.4 }) }),
    ev: [[.1, 'pop'], [.12, 'trick', 'Kickflip'], [.86, 'land']], note: 'It rises on a swell with all four hands lifting while the card rolls once beneath it; it comes down with the heart bell tolling and the ring of sound puffing out.' },

  stun: { name: 'Stunned (every bell out of tune)', len: 4, loop: true, q: 'now',
    tr: { 'board.rx': osc(.3, 4, 0), 'board.rz': osc(.16, 3, .2), 'board.ry': osc(.13, 2, .5), 'lift.py': { k: [[0, -1.2]], o: [[.8, 4, 0, 1]] }, 'rider.crouch': { k: [[0, .15]], o: [[.05, 4, 0]] },
      'upper.rx': osc(-.1, 4, .1), 'upper.rz': osc(.1, 3, .3), 'torso.rz': osc(.08, 4, .2), 'head.rz': osc(.12, 2, 0), 'head.ry': osc(.2, 2, .3),
      'armL.rz': { k: [[0, .9]], o: [[.4, 4, 0]] }, 'armR.rz': { k: [[0, -.9]], o: [[.4, 4, .35]] }, 'arm.rx': { k: [[0, -.2]], o: [[.3, 4, .2]] },
      'heart.rz': osc(.25, 4, 0), 'pend.rz': osc(.3, 4, .2), 'wings.rz': osc(.08, 4, .1), 'wings.rx': osc(.06, 3, 0), 'ringA.s': { k: [[0, -.1]], o: [[.08, 4, 0]] },
      'cape.rz': osc(.1, 2, .3), 'tail.ry': osc(.25, 2, 0), 'fx.dim': .3, 'fx.trail': -.4 },
    note: 'The card wobbles under it and every bell swings out of time, the pipes shivering, the ring of sound shrinking and swelling raggedly. The silence has been broken. It never falls.' },

  summon_fusion: { name: 'Fuses two summons: all four voices as one', len: 4, q: 'bar',
    tr: mg(ex(4, .8, [[0, 0], [.1, 1], [.85, 1], [1, 0]]), seq([[0, {}],
      [.2, { 'armL.rz': 1.4, 'armR.rz': -1.4, 'arm.rx': -.8, 'head.rx': -.1, 'wings.s': .06, 'ringA.s': .1 }, 's'],
      [.5, { 'armL.rz': 2.7, 'armR.rz': -2.7, 'arm.rx': -1.2, 'head.rx': -.4, 'rider.py': 1.5, 'wings.s': .2, 'wings.rx': -.2, 'halo.s': .15, 'ringA.s': .6, 'fx.glow': 1.5 }, 's'],
      [.62, { 'armL.rz': 3, 'armR.rz': -3, 'arm.rx': -1.5, 'rider.py': 2, 'head.rx': -.5, 'wings.s': .3, 'halo.s': .25, 'ringA.s': 1, 'lift.py': 2, 'fx.glow': 2.5 }, 'i'],
      [.8, { 'armL.rz': 1.2, 'armR.rz': -1.2, 'arm.rx': -.9, 'rider.crouch': .1, 'wings.s': .08, 'ringA.s': .3, 'fx.glow': 1.4 }, 'o'], [1, {}, 's']]),
      { 'heart.rz': swing(4, [2.5], .35, { dec: .9 }) }),
    ev: [[.62, 'fuse'], [.62, 'glyph']], note: 'All four hands rise, the pipes fan wide and the ring of sound opens to its fullest: the two summons are drawn into the one chord and the heart bell tolls as the new one is born.' },

  command: { name: 'Command: the fork points', len: 1, q: 'beat',
    tr: mg(seq([[0, {}], [.3, { 'arm.rx': -1.45, 'upper.ry': .15, 'head.ry': .12, 'torso.rx': .06, 'ringA.s': .25, 'fx.glow': .8 }, 'b'], [.7, { 'arm.rx': -1.4, 'upper.ry': .14, 'ringA.s': .12 }], [1, {}, 's']]), { 'held.rz': swing(1, [.3], .06, { ring: 2.4, dec: 1.4 }) }),
    ev: [[.3, 'trick', 'command']], note: 'The lower hand lifts the tuning fork and points it: the note it sings goes where the summons turn.' },

  hit_light: { name: 'Hit, light (a bell tapped)', len: .75, q: 'now', add: true,
    tr: mg(seq([[0, {}], [.15, { 'upper.rx': -.12, 'head.rx': -.15, 'torso.rz': -.05, 'armL.rz': .4, 'armR.rz': -.4, 'board.rx': .08, 'lift.px': -.5, 'ringA.s': .2, 'fx.dim': .3 }, 'o'], [.5, { 'upper.rx': .03, 'board.rx': -.03, 'fx.dim': .1 }, 's'], [1, {}, 'e']]),
      { 'heart.rz': swing(.75, [.1], .2, { dec: 2 }) }),
    ev: [[.05, 'hit', 'light']], note: 'A tap on a bell: the heart bell chimes and sways, the hands rock and the great face flinches. The model dims a moment, never flashes.' }
};
for (const k in clips) couple(clips[k]);

M.cast('choir', {
  name: 'The Choir Below', about: 'A congregation in one body: it sways, breathes like an organ and sings in four parts, one voice a beat. On every fifth beat it holds absolutely still.',
  style: { w: .62, snap: .12, float: .6, flair: .7, bounce: .05, lean: .2, tuck: .2, arms: 'prop', spin: 1, stance: 1, el: 'Dark', glow: 0xffb547, accent: 0x2f9a80, noSpin: ['halo', 'held'] },
  clips
});
})(typeof window !== 'undefined' ? window : globalThis);
// ---------- Motion cast: The King in Yellow, head of the Court Beyond the Seal (Court god 5 of 5, the missing fifth seat). DESIGN ONLY.
// Parts (every skin, same names; a skin lacks some, the engine skips them): card trail legs (the robe) torso tail heart (the Fifth Seal burning in the open chest) head, the head's own
//   mask (the Pallid Mask; mask.py < 0 with mask.pz > 0 slides it down off the face, mask.rx tips its top away) and ringA (the floating crown), cape (the fan of rising tatters), halo (the
//   two suns and their arms), twin, armL (+x, the front arm) with held (its child: the staff, the mask on a stick, the play, the orb), armR (-x, the back arm: the hand that goes to the mask).
//   Skin pieces: cocoon, wheel, pages, ringB, lure, censer, orbA, shadow, tendril, vortex, court. The model's own idle already turns and sways most of them; these channels add on top.
//   Cloth of Gold has no ringA. The Last Act has no mask part: the mask is already lowered in armR's hand, so every "hand to the mask" move there reads as him lifting it back toward the empty hood.
// How it moves: stately and theatrical, and above all still. He does not ride the card, he is carried on it like a king on a litter. Every gesture is a stage gesture made once, slowly, and held.
//   The stillness is the menace: when the head does turn, it is the only thing moving. His biggest beat is the hand going to the mask and the mask coming down, with nothing behind it.
//   Court tempo 62 / 68 / 54.
(function (G) {
'use strict';
const M = G.DSMotion, { poses, merge, osc, TAU, PI } = M;
const seq = list => { const tr = poses(list, { keep: true }), last = list[list.length - 1][1]; for (const c in tr) if (!(c in last)) tr[c][tr[c].length - 1][1] = 0; return tr; };
const fnk = (f, n) => { n = n || 120; const k = []; for (let i = 0; i <= n; i++) k.push([i / n, f(i / n), 'l']); return k; };
const bump = (t, a, b) => t <= a || t >= b ? 0 : Math.sin(PI * (t - a) / (b - a));
const turn = (t0, t1, r, e) => [[0, 0], [t0, 0], [t1, r, e || 'x'], [Math.min(1, t1 + .004), 0, 'h']];
const mg = (...sets) => { const o = {}; for (const t of sets) for (const c in t) o[c] = c in o ? ((a, b) => fnk(x => M.at(a, x, 1) + M.at(b, x, 1), 192))(o[c], t[c]) : t[c]; return o; };

// ---- every extra the ten looks can carry, alive on the beat. L beats; k how much; env fades it in and out for a one-shot
const ex = (L, k, env) => { k = k == null ? 1 : k; const c = Math.max(1, Math.round(L / 4)), T = o => env ? { o, env } : { o };
  return {
    'heart.s': T([[-.06 * k, L, 0, 2]]), 'ringA.py': T([[.5 * k, c, 0]]), 'ringA.ry': T([[.12 * k, c, .25]]), 'halo.s': T([[.014 * k, c, .1]]), 'halo.rz': T([[.03 * k, c, 0]]),
    'cape.rx': T([[.04 * k, c, .2]]), 'cape.rz': T([[.025 * k, 2 * c, .6]]), 'cape.sy': T([[.02 * k, c, 0]]), 'tail.ry': T([[.05 * k, c, .3]]), 'twin.py': T([[.4 * k, c, .5]]),
    'held.rz': T([[.03 * k, c, .15]]), 'cocoon.s': T([[.03 * k, c, 0]]), 'cocoon.rz': T([[.04 * k, c, .4]]), 'wheel.rz': T([[.1 * k, c, 0]]), 'pages.rz': T([[.12 * k, 2 * c, 0]]),
    'ringB.ry': T([[.14 * k, c, 0]]), 'lure.rz': T([[.12 * k, c, .1]]), 'lure.rx': T([[.08 * k, 2 * c, .35]]), 'censer.rz': T([[.16 * k, c, 0]]), 'censer.rx': T([[.08 * k, c, .25]]),
    'orbA.ry': T([[.12 * k, c, 0]]), 'orbA.s': T([[.02 * k, c, .3]]), 'shadow.sx': T([[.04 * k, c, 0]]), 'shadow.sz': T([[.04 * k, c, .5]]),
    'tendril.rz': T([[.06 * k, c, .2]]), 'tendril.rx': T([[.05 * k, 2 * c, .5]]), 'vortex.rz': T([[.12 * k, c, 0]]), 'vortex.s': T([[.02 * k, c, .25]]), 'court.ry': T([[.1 * k, c, .3]]), 'court.s': T([[.012 * k, c, 0]]) }; };
const GLOW = (L, a) => ({ k: [[0, .3]], o: [[-(a == null ? .22 : a), Math.max(1, Math.round(L / 4)), 0, 2]] });
// a lean of the whole standing body from the feet (the robe leans part of the way, so the join at the waist does not shear)
const LEAN = a => ({ 'upper.rx': a, 'legs.rx': a * .55 }), LEANZ = a => ({ 'upper.rz': a, 'legs.rz': a * .55 });
const TOUCH = k => { k = k == null ? 1 : k; return { 'armR.rx': -2.05 * k, 'armR.rz': .35 * k }; };          // the long back hand raised before the mask (the arm is too long to touch it: he commands it from a hand's breadth away)
const MASK = k => ({ 'mask.py': -9 * k, 'mask.pz': 3.5 * k, 'mask.rx': .45 * k });                                           // the mask slid down off the face (1 is fully lowered)
const LOWER = k => ({ 'armR.rx': -2.05 + .75 * k, 'armR.rz': .35, ...MASK(k) });                       // hand and mask coming down together
const PRESENT = a => ({ 'armL.rz': a, 'armL.rx': -.35 * a });                                                              // the front arm sweeps out with what it holds: "behold"
const BIG = (a, b, c) => ({ 'halo.s': a, 'heart.s': b, 'ringA.py': 6 * c, 'cape.sy': .5 * a, 'vortex.s': a, 'court.s': .6 * a });   // the suns swell, the Seal in the chest burns up, the crown lifts
const MEET = 'The fifth seat was never empty. You have been sitting in it.';
const L8 = 8, L24 = 24;

M.cast('kinginyellow', {
  name: 'The King in Yellow', about: 'Stately, theatrical and still: carried on the card like a king on a litter. Each gesture is a stage gesture, made once, slowly, and held. When the long hand goes to the Pallid Mask everything dims, and there is nothing behind it.',
  style: { w: .8, snap: .08, float: .6, flair: .7, bounce: .03, lean: .12, tuck: .08, arms: 'prop', spin: -1, el: 'Dark', glow: 0xf2b81e, accent: 0xfff1c9, noSpin: ['halo', 'held'] },
  clips: {
    idle: S => ({ len: 4, loop: true, q: 'bar', mood: true, name: 'Idle, enthroned',
      tr: mg(ex(4, 1), {
        'lift.py': osc(.7, 1, 0), 'lift.rz': osc(.006, 1, 0), 'rider.crouch': { k: [[0, .03]], o: [[-.015, 4, 0, 2]] }, 'upper.rx': { k: [[0, -.02]], o: [[-.006, 4, .05, 2]] },
        'torso.sy': osc(.01, 1, .1), 'legs.sx': osc(.008, 1, 0), 'legs.sz': osc(.008, 1, .25),
        'head.rz': [[0, 0], [.6, 0], [.68, .14, 's'], [.9, .14], [1, 0, 's']], 'head.rx': { k: [[0, -.03]], o: [[-.012, 4, .1, 2]] },
        'armL.rz': { k: [[0, .1]], o: [[.02, 1, 0]] }, 'armL.rx': -.08, 'armR.rz': { k: [[0, -.05]], o: [[.015, 1, .5]] }, 'armR.rx': osc(.02, 1, .2), 'fx.glow': GLOW(4) }),
      note: 'He does not move. He is carried on the card, upright, the mask turned to you; the Seal in his chest swells on every beat, the tatters breathe, the crown floats. Once a bar the head tips a little to one side, as if you had said something.' }),
    fidget_a: S => { const L = L8, B = n => n / L;
      const tr = mg(seq([[0, {}], [B(1.5), { ...TOUCH(1), 'head.rx': .06, 'head.rz': -.06, 'fx.dim': .15 }, 'x'], [B(2), { ...TOUCH(1), 'head.rx': .06, 'head.rz': -.06, 'fx.dim': .2 }, 's'],
        [B(3), { ...LOWER(.3), 'head.rx': .1, 'head.rz': -.08, ...BIG(-.1, .2, -.05), 'fx.dim': .5 }, 's'], [B(5), { ...LOWER(.34), 'head.rx': .1, 'head.rz': -.08, ...BIG(-.12, .3, -.05), 'fx.dim': .58 }, 's'],
        [B(5.5), { ...TOUCH(1), 'head.rx': 0, 'head.rz': 0, ...BIG(.06, .1, .04), 'fx.dim': .1, 'fx.glow': .8 }, 'x'], [B(6), { ...TOUCH(1), 'fx.glow': .4 }, 's'],
        [B(7.4), { 'armR.rx': -.1, 'armR.rz': -.05, 'head.rz': .1 }, 's'], [1, {}, 's']]), ex(L, .7, [[0, 0], [.1, 1], [.9, 1], [1, 0]]));
      return { name: 'The mask, almost', len: L, q: 'bar', tr, ev: [[B(3), 'glyph']],
        note: 'The long pale hand rises slowly before the Pallid Mask and, without touching it, draws it down a finger\'s width. The light sinks, the suns shrink back and the Seal in the chest burns up, for two whole beats. Then he sets it straight and lowers the hand, and tips his head as if nothing had happened.' }; },
    fidget_b: S => { const L = L8, B = n => n / L, P = (ry, rz) => ({ 'armL.rz': rz, 'armL.rx': -.9, 'armL.ry': ry, 'head.ry': ry * .7 });
      const tr = mg(seq([[0, {}], [B(1), { ...P(.7, .9), 'upper.ry': .08 }, 'x'], [B(1.8), { ...P(.7, .9), 'upper.ry': .08 }, 's'], [B(2), { ...P(.25, .7), 'upper.ry': .03 }, 'x'], [B(2.8), { ...P(.25, .7), 'upper.ry': .03 }, 's'],
        [B(3), { ...P(-.25, .5), 'upper.ry': -.03 }, 'x'], [B(3.8), { ...P(-.25, .5), 'upper.ry': -.03 }, 's'], [B(4), { ...P(-.7, .35), 'upper.ry': -.08 }, 'x'], [B(4.9), { ...P(-.7, .35), 'upper.ry': -.08 }, 's'],
        [B(5.5), { 'armL.rz': .15, 'armL.rx': -.1, 'head.ry': 0, 'head.rx': .05, 'armR.rx': -1.3, 'armR.rz': -.35, ...LEAN(.05), ...BIG(.08, .25, .03), 'fx.glow': 1 }, 'x'],
        [B(7), { 'armL.rz': .12, 'armL.rx': -.08, 'head.rx': .07, 'head.rz': .1, 'armR.rx': -1.35, 'armR.rz': -.4, ...LEAN(.06), ...BIG(.06, .2, .02), 'fx.glow': .7 }, 's'], [1, {}, 's']]),
        ex(L, .8, [[0, 0], [.1, 1], [.9, 1], [1, 0]]), { 'court.ry': turn(B(1), B(5), PI * .5), 'wheel.rz': turn(B(1), B(5), -PI * .5) });
      return { name: 'Counting the seats', len: L, q: 'bar', tr, ev: [[B(1), 'glyph'], [B(2), 'glyph'], [B(3), 'glyph'], [B(4), 'glyph'], [B(5.5), 'taunt']],
        note: 'With what he holds he points out four places round a table you cannot see, one on each beat, his head following each. Then he lowers it, turns the mask to you, and holds his open hand out toward the fifth: yours.' }; },
    taunt: S => ({ name: 'Your line', len: 2, q: 'beat',
      tr: seq([[0, {}], [.3, { 'armR.rx': -1.2, 'armR.rz': -.6, ...LEAN(.14), 'head.rx': .12, 'head.rz': .12, 'ringA.py': -1, 'fx.glow': .7 }, 'x'], [.65, { 'armR.rx': -1.25, 'armR.rz': -.7, ...LEAN(.16), 'head.rx': .1, 'head.rz': .16, 'heart.s': .2, 'fx.glow': 1.2 }, 's'], [1, {}, 's']]),
      ev: [[.3, 'taunt']], note: 'A small court bow from the waist with one long hand turned out to you, palm up, head tipped: the prompt an actor gives another who has forgotten the words.' }),
    signature: S => { const L = 3, B = n => n / L;
      const tr = mg(seq([[0, { 'rider.crouch': .5, ...LEAN(.1), 'head.rx': .2, ...PRESENT(.3), 'halo.s': -.06 }],
        [B(.5), { 'rider.crouch': -.1, 'rider.py': 3, ...LEAN(-.03), 'head.rx': -.1, ...PRESENT(1.3), 'armR.rz': -1.3, ...BIG(.14, .2, .1), 'board.rz': .15, 'demo.py': 10, 'fx.glow': 1 }, 'o'],
        [B(1.2), { 'rider.py': 6, 'board.py': 3, ...LEAN(-.05), 'head.rx': -.05, ...PRESENT(1.6), ...TOUCH(1), ...BIG(.3, .4, .25), 'demo.py': 24, 'fx.glow': 1.8, 'fx.trail': 2, 'cape.rx': -.4 }, 'q'],
        [B(1.5), { 'rider.py': 6, 'board.py': 3, ...LEAN(-.02), 'head.rx': .05, ...PRESENT(1.5), ...LOWER(1), ...BIG(-.1, .6, .3), 'demo.py': 25, 'fx.glow': .4, 'fx.dim': .6, 'fx.trail': 1, 'cape.rx': -.3 }, 's'],
        [B(1.95), { 'rider.py': 5.6, 'board.py': 2.5, 'head.rx': .05, ...PRESENT(1.5), ...LOWER(1), ...BIG(-.1, .6, .3), 'demo.py': 24, 'fx.dim': .6, 'fx.trail': 1 }, 's'],
        [B(2.3), { 'rider.py': 2, 'board.py': 0, 'rider.crouch': .2, ...PRESENT(1), ...TOUCH(1), ...BIG(.2, .2, .1), 'demo.py': 8, 'fx.dim': 0, 'fx.glow': 1.6, 'fx.trail': .6 }, 's'],
        [B(2.5), { 'rider.py': 0, 'rider.crouch': .5, ...LEAN(.08), 'head.rx': .15, ...PRESENT(.6), 'armR.rz': -.5, ...BIG(.08, .1, -.08), 'demo.py': 0, 'lift.py': -1.3, 'fx.glow': 1.1 }, 's'],
        [B(2.78), { 'rider.crouch': .15, 'armL.rz': .1, 'armR.rz': -.1, 'lift.py': -.3, 'fx.glow': .3 }, 's'], [1, {}, 'e']]),
        { 'demo.ry': turn(B(.5), B(2.4), -TAU), 'head.ry': turn(B(.5), B(2.4), TAU), 'board.rx': turn(B(.6), B(2.2), TAU, 's'), 'board.ry': turn(B(.6), B(2.2), PI, 's'),
          'cape.rz': fnk(t => .3 * bump(t, B(.4), B(2.6)) * Math.sin((t - B(.4)) / (B(2.6) - B(.4)) * TAU)), 'tail.ry': fnk(t => .5 * bump(t, B(.4), B(2.6)) * Math.sin(t * TAU * 1.5)),
          'ringA.ry': turn(B(.3), B(2.6), TAU), 'halo.rz': fnk(t => .5 * bump(t, B(.4), B(2.5)) * Math.sin((t - B(.4)) / (B(2.5) - B(.4)) * TAU)), 'vortex.rz': turn(B(.3), B(2.6), PI), 'court.ry': turn(B(.3), B(2.6), TAU),
          'wheel.rz': turn(B(.3), B(2.6), -PI), 'ringB.ry': turn(B(.3), B(2.6), TAU), 'orbA.ry': turn(B(.3), B(2.6), -TAU), 'censer.rz': fnk(t => .7 * bump(t, B(.4), B(2.6)) * Math.sin(t * TAU * 2)),
          'lure.rz': fnk(t => .5 * bump(t, B(.4), B(2.6)) * Math.sin(t * TAU * 2 + 1)), 'pages.rz': fnk(t => .6 * bump(t, B(.4), B(2.6)) * Math.sin(t * TAU * 4)), 'tendril.rz': fnk(t => .35 * bump(t, B(.4), B(2.6)) * Math.sin(t * TAU * 2)),
          'cocoon.s': fnk(t => .15 * bump(t, B(.5), B(2.6))), 'shadow.sx': fnk(t => .3 * bump(t, B(1.2), B(2.3))), 'shadow.sz': fnk(t => .3 * bump(t, B(1.2), B(2.3))) });
      return { name: 'Curtain Call (signature)', len: L, unit: 'sim', q: 'now', grp: 'Specials', tr,
        ev: [[B(.5), 'pop'], [B(.55), 'trick', 'Curtain Call'], [B(1.5), 'glyph'], [B(1.5), 'element'], [B(2.5), 'land', 'special']],
        note: 'He rises off the card with one arm swept out to the house, the card turning over and round beneath him, the robe and tatters swinging wide as he turns a full slow circle with the mask never leaving you. At the top the hand goes to the mask and lowers it: the light sinks, the suns draw in and only the Seal in his chest burns. He sets it back, and settles onto the card.' }; },
    story_entrance: S => { const L = L24, B = n => n / L;
      const FOLD = { 'rider.crouch': 1, ...LEAN(.38), 'head.rx': .55, 'armL.rx': -.5, 'armL.rz': -.1, 'armR.rx': -.6, 'armR.rz': .1, ...BIG(-.4, -.3, -.3), 'fx.dim': .55, 'lift.py': -1 };
      const tr = mg(seq([[0, FOLD], [B(3.5), { ...FOLD, 'fx.dim': .4 }, 's'], [B(4), { ...FOLD, 'rider.crouch': .95, 'fx.dim': .3, 'fx.glow': .6 }, 's'],
        [B(5.5), { ...FOLD, 'rider.crouch': .6, ...LEAN(.22), 'head.rx': .3, 'fx.dim': .1, 'fx.glow': 1.1, 'lift.py': -.4 }, 's'],
        [B(7), { 'rider.crouch': .1, ...LEAN(-.03), 'head.rx': -.06, 'armL.rz': .2, 'armR.rz': -.2, ...BIG(.16, .15, .12), 'fx.glow': 1.3, 'lift.py': 1 }, 'o'], [B(8), { 'rider.crouch': .04, ...BIG(.05, .05, .03), 'fx.glow': .4, 'lift.py': .6 }, 's'],
        [B(9), { ...PRESENT(1.25), 'head.ry': .5, 'upper.ry': .12, 'lift.py': .5, 'fx.glow': .5 }, 'x'], [B(10.5), { ...PRESENT(1.2), 'armR.rz': -1.1, 'armR.rx': -.3, 'head.ry': -.45, 'upper.ry': -.1, 'lift.py': .5, 'fx.glow': .6 }, 'x'],
        [B(11), { ...PRESENT(.9), 'armR.rz': -.9, 'armR.rx': -.3, ...LEAN(.3), 'head.rx': .25, 'rider.crouch': .2, 'ringA.py': -1.5, 'fx.glow': .4 }, 'x'], [B(12), { ...PRESENT(.8), 'armR.rz': -.8, 'armR.rx': -.3, ...LEAN(.32), 'head.rx': .27, 'rider.crouch': .22, 'ringA.py': -1.5 }, 's'],
        [B(13), { ...PRESENT(.15), ...TOUCH(1), ...LEAN(0), 'head.rx': .04, 'fx.dim': .25 }, 'x'], [B(13.6), { ...PRESENT(.15), ...TOUCH(1), 'head.rx': .04, 'fx.dim': .35 }, 's'],
        [B(14), { ...PRESENT(.2), ...LOWER(1), 'head.rx': .08, ...LEAN(.05), ...BIG(-.2, .6, .3), 'fx.dim': .68 }, 'x'], [B(15.5), { ...PRESENT(.2), ...LOWER(1), 'head.rx': .1, 'head.rz': .1, ...LEAN(.06), ...BIG(-.24, .7, .35), 'fx.dim': .72 }, 's'],
        [B(16), { ...PRESENT(.4), ...TOUCH(1), 'head.rx': -.05, ...LEAN(-.03), ...BIG(.3, .3, .2), 'fx.dim': 0, 'fx.glow': 2 }, 'x'], [B(16.6), { ...PRESENT(.5), 'armR.rx': -.6, 'armR.rz': -.3, ...BIG(.22, .2, .15), 'fx.glow': 1.2 }, 's'],
        [B(17), { 'armL.rz': 1.5, 'armL.rx': -.5, 'armR.rz': -1.5, 'armR.rx': -.5, 'head.rx': -.1, ...BIG(.24, .25, .15), 'fx.glow': 1.9 }, 'b'], [B(17.7), { 'armL.rz': 1.2, 'armL.rx': -.4, 'armR.rz': -1.2, 'armR.rx': -.4, 'fx.glow': 1.1 }, 's'],
        [B(18), { 'armL.rz': .5, 'armL.rx': -.2, 'armR.rz': -2.7, 'armR.rx': -.2, 'head.rx': -.4, ...LEAN(-.05), ...BIG(.3, .25, .3), 'fx.glow': 1.9 }, 'b'], [B(18.7), { 'armL.rz': .4, 'armR.rz': -2.3, 'head.rx': -.3, 'fx.glow': 1.1 }, 's'],
        [B(19), { 'armL.rz': .3, 'armR.rz': -.5, 'armR.rx': .7, 'upper.ry': -.3, 'head.ry': -.5, 'head.rx': .1, 'cape.rx': -.5, 'cape.sy': .2, 'fx.glow': 1.9 }, 'b'], [B(19.7), { 'armL.rz': .25, 'armR.rz': -.4, 'armR.rx': .4, 'upper.ry': -.15, 'head.ry': -.3, 'cape.rx': -.2, 'fx.glow': 1 }, 's'],
        [B(20), { 'armL.rz': .2, ...LOWER(.55), 'head.rx': .15, ...LEAN(.08), ...BIG(-.1, .5, .2), 'fx.dim': .45, 'fx.glow': 1.6 }, 'b'], [B(21.3), { 'armL.rz': .2, ...LOWER(.5), 'head.rx': .15, ...LEAN(.08), ...BIG(-.1, .4, .2), 'fx.dim': .4, 'fx.glow': 1 }, 's'],
        [B(22), { 'armL.rz': .15, ...TOUCH(1), 'head.rx': 0, ...BIG(.1, .1, .05), 'fx.dim': 0, 'fx.glow': .6 }, 'x'], [B(23.2), { 'armL.rz': .1, 'armL.rx': -.08, 'armR.rz': -.05, 'head.rz': .1, 'fx.glow': .15, 'lift.py': .2 }, 's'], [1, {}, 's']]),
        { 'demo.px': [[0, 0], [B(7.5), 0], [B(10.5), 8, 's'], [B(21), 8], [1, 0, 's']],
          'court.ry': turn(B(13.5), B(17), PI), 'vortex.rz': turn(B(15.5), B(18.5), PI), 'wheel.rz': turn(B(13.5), B(17), -PI), 'ringA.ry': turn(B(15.8), B(18), TAU),
          'shadow.sx': fnk(t => .35 * bump(t, B(13.6), B(16.2))), 'shadow.sz': fnk(t => .35 * bump(t, B(13.6), B(16.2))), 'tendril.rz': fnk(t => .3 * bump(t, B(16.8), B(20.5)) * Math.sin((t - B(16.8)) * L * 1.6)),
          'censer.rz': fnk(t => .6 * bump(t, B(8.5), B(12.5)) * Math.sin((t - B(8.5)) * L * 1.5)), 'pages.rz': fnk(t => .6 * bump(t, B(16.8), B(20.5)) * Math.sin((t - B(16.8)) * L * 3)),
          'lure.rz': fnk(t => .4 * bump(t, B(10.5), B(13)) * Math.sin((t - B(10.5)) * L * 1.5)), 'cocoon.s': fnk(t => .14 * bump(t, B(16.8), B(21))) },
        ex(L, .6, [[0, 0], [B(7), 0], [B(8), 1], [B(22.5), 1], [1, 0]]));
      return { name: 'The fifth seat rises', len: L, q: 'bar', mouthOpen: 4, tr, line: MEET,
        ev: [[0, 'mouth_rise'], [B(3), 'mouth_part'], [B(4), 'mouth_open'], [B(5.5), 'mouth_out'], [B(9), 'glyph'], [B(11), 'taunt'], [B(14), 'glyph'], [B(14), 'element'], [B(16), 'element'],
          [B(17), 'summon', 'The Pallid Players'], [B(18), 'summon', 'The Star-Headed Ancient'], [B(19), 'summon', 'The Tattered Courtier'], [B(20), 'summon', 'The Lake Behind the Mask']],
        note: 'He rises out of his own mouth bowed and folded small, and unfolds as the card clears the lips, the suns opening behind him. He drifts forward, sweeps one arm slowly across the road and the other after it, presenting the stage, and bows to you from the waist. Then the long hand goes to the mask, and on the bar he lowers it. The light sinks, the suns draw in, the Seal burns in his chest, and he holds it there for a beat and a half with nothing behind it. He sets it back and everything flares. Four summons on four beats: both hands parting a curtain for the Pallid Players, one hand thrown to the stars for the Star-Headed Ancient, a tatter flicked out behind him for the Tattered Courtier, and the mask tipped half down once more for the Lake Behind the Mask.' }; },
    select_pose: S => ({ name: 'Picked: the hand at the mask', len: 8, loop: true, q: 'bar',
      tr: mg(ex(8, 1), { 'lift.py': osc(.8, 2, 0), 'rider.crouch': { k: [[0, .04]], o: [[-.015, 8, 0, 2]] }, 'upper.ry': { k: [[0, .35]], o: [[.03, 1, 0]] }, 'head.ry': { k: [[0, -.25]], o: [[.04, 1, .2]] },
        'head.rz': { k: [[0, .08]], o: [[.04, 1, 0]] }, 'head.rx': -.03, ...PRESENT(.75), 'armL.ry': osc(.04, 1, .3), 'armR.rx': { k: [[0, -2.0]], o: [[.03, 2, 0]] }, 'armR.rz': .35,
        'mask.py': { k: [[0, -.8]], o: [[.8, 1, .25]] }, 'mask.pz': { k: [[0, .3]], o: [[.3, 1, .25]] }, 'halo.s': { k: [[0, .1]], o: [[.015, 2, 0]] }, 'ringA.py': 1, 'fx.glow': GLOW(8, .3) }),
      note: 'Three-quarter to you, one arm held out with what he carries, the other hand raised before the mask. Once in the eight beats the fingers ease it down a little and let it settle back; the suns stand open behind him.' }),
    summon_in: S => ({ name: 'Parts the curtain', len: 2, q: 'beat',
      tr: seq([[0, {}], [.2, { 'armR.rx': -1.3, 'armR.ry': .5, 'armR.rz': 0, 'head.rx': .06, ...LEAN(.03), 'heart.s': .15, 'fx.glow': .7 }, 'x'], [.5, { 'armR.rx': -1.1, 'armR.ry': -.3, 'armR.rz': -1.2, 'head.ry': -.2, 'head.rx': -.05, ...BIG(.16, .4, .1), 'fx.glow': 1.8 }, 'b'],
        [.75, { 'armR.rx': -.6, 'armR.rz': -.8, 'head.ry': -.1, 'halo.s': .06, 'heart.s': .15, 'fx.glow': .8 }, 's'], [1, {}, 's']]),
      ev: [[.2, 'glyph'], [.5, 'summon']], note: 'He reaches the long hand out in front of him, takes hold of nothing, and draws it aside like a curtain: on the beat the summon is standing where the curtain was, and the Seal in his chest burns up.' }),
    victory: S => { const L = L8, B = n => n / L;
      const tr = mg(seq([[0, {}], [B(1), { 'rider.crouch': .25, ...LEAN(.35), 'head.rx': .3, ...PRESENT(.9), 'armR.rz': -.9, 'armR.rx': -.3, 'ringA.py': -1.5 }, 'x'], [B(2), { 'rider.crouch': .25, ...LEAN(.36), 'head.rx': .3, ...PRESENT(.85), 'armR.rz': -.85, 'armR.rx': -.3, 'ringA.py': -1.5 }, 's'],
        [B(3), { 'rider.crouch': -.08, 'rider.py': 2, ...LEAN(-.05), 'head.rx': -.2, 'armL.rz': 2.3, 'armL.rx': -.2, 'armR.rz': -2.4, 'armR.rx': -.2, ...BIG(.34, .4, .3), 'lift.py': 3, 'fx.glow': 2, 'cape.rx': -.3 }, 'x'],
        [B(4.5), { 'rider.py': 1.6, 'head.rx': -.15, 'armL.rz': 2.1, 'armR.rz': -2.2, ...BIG(.28, .3, .28), 'lift.py': 3.3, 'fx.glow': 1.5 }, 's'],
        [B(5), { 'rider.py': 1.2, 'armL.rz': 1.2, 'armL.rx': -.3, ...LOWER(1), 'head.rx': .06, ...BIG(-.15, .6, .3), 'lift.py': 3, 'fx.dim': .6, 'fx.glow': .4 }, 'x'], [B(6), { 'rider.py': 1, 'armL.rz': 1.1, 'armL.rx': -.3, ...LOWER(1), 'head.rx': .08, 'head.rz': .1, ...BIG(-.18, .65, .3), 'lift.py': 2.6, 'fx.dim': .65 }, 's'],
        [B(6.6), { 'rider.py': 0, 'armL.rz': .5, ...TOUCH(1), ...BIG(.1, .15, .08), 'lift.py': 1, 'fx.dim': 0, 'fx.glow': 1 }, 'x'], [B(7.5), { 'armL.rz': .1, 'armL.rx': -.06, 'armR.rz': -.05, 'lift.py': .3, 'fx.glow': .1 }, 's'], [1, {}, 's']]),
        { 'ringA.ry': turn(B(2.5), B(6), TAU), 'vortex.rz': turn(B(2.5), B(6.5), PI), 'court.ry': turn(B(2.5), B(6.5), PI), 'halo.rz': fnk(t => .3 * bump(t, B(2.5), B(6.5)) * Math.sin((t - B(2.5)) / (B(6.5) - B(2.5)) * TAU)) },
        ex(L, 1, [[0, 0], [.2, 1], [.85, 1], [1, 0]]));
      return { name: 'Victory: the play is over', len: L, q: 'bar', tr, ev: [[B(1), 'taunt'], [B(3), 'victory'], [B(5), 'glyph']],
        note: 'A deep slow bow to the house, both arms swept out. Then he rises off the card with both arms lifted and the suns thrown open to their widest, and at the height of it the hand comes down to the mask and lowers it: the light sinks and the last thing the beaten see is that there is nothing behind it. He sets it back and settles.' }; },
    defeat: { name: 'Defeat: the mask slips', len: 8, q: 'bar', keepEnd: true,
      tr: seq([[0, {}], [.08, { ...LEAN(-.14), 'head.rx': -.3, 'lift.px': -2, 'board.rx': .2, 'armL.rz': 1.2, 'armR.rz': -1.0, 'mask.rz': .3, 'mask.py': -1.5, ...BIG(.14, .3, .15), 'halo.rz': .12, 'fx.dim': .3 }, 'o'],
        [.3, { 'rider.crouch': 1.1, ...LEAN(.4), 'head.rx': .45, 'armL.rx': .1, 'armL.rz': .9, ...TOUCH(.9), 'mask.rz': .25, ...MASK(.3), ...BIG(-.25, -.15, -.2), 'halo.rz': -.2, 'ringA.rz': .2, 'board.rx': -.05, 'lift.px': 0, 'lift.py': -4, 'fx.dim': .55, 'fx.trail': -1 }, 's'],
        [.6, { 'rider.crouch': 1.2, ...LEAN(.44), 'head.rx': .55, 'head.rz': -.1, 'armL.rx': .1, 'armL.rz': 1.0, 'armR.rx': -.5, 'armR.ry': .6, 'armR.rz': .25, 'mask.rz': .12, ...MASK(.6), ...BIG(-.32, -.35, -.3), 'halo.rz': -.25, 'ringA.rz': .35, 'lift.py': -6.5, 'fx.dim': .72, 'fx.trail': -1 }, 's'],
        [1, { 'rider.crouch': 1.2, ...LEAN(.45), 'head.rx': .58, 'head.rz': -.1, 'armL.rx': .1, 'armL.rz': 1.05, 'armR.rx': -.45, 'armR.ry': .6, 'armR.rz': .25, 'mask.rz': .1, ...MASK(.7), ...BIG(-.35, -.45, -.3), 'halo.rz': -.27, 'ringA.rz': .4, 'lift.py': -7.5, 'fx.dim': .8, 'fx.trail': -1 }, 's']]),
      ev: [[.05, 'ko'], [.1, 'defeat']], note: 'Struck, the mask is knocked askew. He sinks to his knees on the sinking, dimming card with one hand raised to it, the crown tipping, the suns drawing in; and slowly the mask slides down out of his fingers and hangs, and the Seal in his chest gutters low. He stays on the card.' },
    meet_talk: S => ({ name: 'Speaks, unmoving', len: 4, loop: true, q: 'bar',
      tr: mg(ex(4, .8), { 'lift.py': osc(.5, 1, 0), 'rider.crouch': .04, 'head.rx': osc(.03, 4, .1, 2), 'head.rz': { k: [[0, .06]], o: [[.03, 1, .3]] }, 'armR.rx': { k: [[0, -.9]], o: [[.1, 2, .1]] }, 'armR.rz': { k: [[0, -.45]], o: [[.08, 2, .4]] },
        'armR.ry': osc(.12, 1, 0), 'armL.rz': .12, 'armL.rx': -.08, 'heart.s': { k: [[0, .08]], o: [[-.08, 4, 0, 2]] }, 'halo.s': .05, 'fx.glow': GLOW(4, .3) }),
      note: 'The mask does not move when he speaks. One long hand turns slowly in the air in front of him, weighing each word, and the Seal in his chest beats with them.' }),
    hit_heavy: { name: 'Hit, heavy (the mask knocked askew)', len: 1.5, q: 'now', add: true,
      tr: seq([[0, {}], [.1, { ...LEAN(-.18), 'head.rx': -.3, 'head.ry': .4, 'mask.rz': .4, 'mask.py': -1.8, 'mask.pz': .8, 'armL.rz': .9, 'armR.rz': -.7, 'halo.s': -.12, 'halo.rz': .16, 'ringA.py': 3, 'ringA.rz': .3, 'heart.s': .3, 'lift.px': -2.2, 'board.rx': .3, 'board.ry': .25, 'cape.rx': -.4, 'fx.dim': .45 }, 'o'],
        [.35, { ...LEAN(.08), 'rider.crouch': .5, 'head.rx': .08, 'head.ry': .1, 'mask.rz': .35, 'mask.py': -1.6, 'mask.pz': .7, ...TOUCH(1), 'armL.rz': .3, 'halo.s': .04, 'halo.rz': -.05, 'ringA.py': .5, 'lift.px': -.5, 'board.rx': -.12, 'board.ry': -.08, 'fx.dim': .25 }, 's'],
        [.65, { 'rider.crouch': .2, ...TOUCH(1), 'halo.rz': .02, 'fx.dim': .05 }, 's'], [.85, { ...TOUCH(.5) }, 's'], [1, {}, 'e']]),
      ev: [[.05, 'hit', 'heavy']], note: 'Struck, the head snaps round and the Pallid Mask is knocked askew, the crown jumping, the light flinching. The long hand comes up without hurry, sets the mask straight, and goes back down.' },
    hit_light: { name: 'Hit, light (the crown jumps)', len: .75, q: 'now', add: true,
      tr: seq([[0, {}], [.2, { ...LEAN(-.05), 'head.rx': -.08, 'head.rz': .1, 'ringA.py': 2, 'mask.rz': .08, 'halo.s': -.05, 'lift.px': -.8, 'fx.dim': .15 }, 'o'], [.55, { 'ringA.py': -.4, 'halo.s': .02, 'lift.px': -.2 }, 's'], [1, {}, 's']]),
      ev: [[.1, 'hit', 'light']], note: 'He barely notices: the head tips, the floating crown jumps and settles, the suns flinch.' },
    cruise: S => ({ name: 'Carried', len: 2, loop: true, q: 'beat', mood: true,
      tr: mg(ex(2, .9), { 'lift.py': osc(.6, 1, 0), 'lift.rx': osc(.01, 1, .25), 'rider.crouch': { k: [[0, .05]], o: [[-.015, 2, 0, 2]] }, ...LEAN(.02), 'head.rx': -.03, 'head.ry': .1,
        'armL.rz': { k: [[0, .14]], o: [[.02, 1, 0]] }, 'armL.rx': -.1, 'armR.rz': { k: [[0, -.08]], o: [[.02, 1, .5]] }, 'cape.rx': { k: [[0, -.12]], o: [[.08, 1, .2]] }, 'tail.ry': osc(.1, 1, 0), 'fx.trail': .6 }),
      note: 'He does not ride, he is carried: bolt upright on the card, not one knee bent, the mask turned a little to the road, the tatters and the train streaming out behind.' }),
    air: S => ({ name: 'In the air (the suns open)', len: 2, loop: true, q: 'now',
      tr: mg(ex(2, .9), { 'rider.crouch': .06, 'rider.py': { k: [[0, 1.6]], o: [[.4, 1, .25]] }, 'board.py': .8, 'armL.rz': { k: [[0, 1.2]], o: [[.08, 1, 0]] }, 'armL.rx': -.3, 'armR.rz': { k: [[0, -1.2]], o: [[.08, 1, .3]] }, 'armR.rx': -.3,
        'head.rx': -.1, 'halo.s': { k: [[0, .16]], o: [[.03, 1, 0]] }, 'heart.s': .2, 'ringA.py': 2, 'cape.rx': -.35, 'cape.sy': .1, 'lift.py': osc(.5, 1, 0), 'demo.py': { k: [[0, 19]], o: [[2.5, 1, .05]] } }),
      note: 'In the air he simply opens both arms a little, palms up, as if the height were his due; the suns stand wide behind him and the tatters rise.' }),
    land_heavy: S => ({ name: 'Land, heavy (the court sits)', len: 1.5, unit: 'beat', q: 'now',
      tr: seq([[0, { 'demo.py': 8 }], [.12, { 'rider.crouch': .7, ...LEAN(.16), 'head.rx': .15, 'armL.rz': .8, 'armL.rx': -.3, 'armR.rz': -.7, ...BIG(-.12, .3, -.3), 'cape.rx': .3, 'lift.py': -2.2, 'demo.py': 0, 'fx.glow': 1 }, 'i'],
        [.45, { 'rider.crouch': .4, ...LEAN(.08), 'head.rx': .06, 'armL.rz': .3, 'armR.rz': -.25, ...BIG(.04, .1, .2), 'lift.py': -1, 'fx.glow': .4 }, 's'], [.8, { 'rider.crouch': .08, 'ringA.py': -.3, 'lift.py': .2 }, 'x'], [1, {}, 's']]),
      ev: [[.12, 'land', 'heavy']], note: 'He comes down like a king sitting: the robe pools, the tatters fall forward over him and lift again, and the crown, a beat late, drops onto its place above his head and bobs.' }),
    stun: S => ({ name: 'Stunned (forgot the line)', len: 4, loop: true, q: 'now',
      tr: mg(ex(4, 1.2), { 'board.rx': osc(.3, 4, 0), 'board.rz': osc(.16, 3, .2), 'board.ry': osc(.14, 2, .5), 'lift.py': { k: [[0, -1.2]], o: [[.8, 4, 0, 1]] }, 'rider.crouch': { k: [[0, .3]], o: [[.05, 4, 0]] }, 'upper.rz': osc(.06, 3, .3), 'upper.rx': osc(-.05, 4, .1),
        ...TOUCH(.95), 'mask.rz': osc(.2, 4, 0), 'mask.py': { k: [[0, -1]], o: [[.6, 4, .25]] }, 'head.rz': osc(.12, 2, .1), 'armL.rz': { k: [[0, .9]], o: [[.3, 4, 0]] }, 'ringA.py': { k: [[0, 2]], o: [[1.5, 4, 0]] }, 'ringA.rz': osc(.25, 4, .2),
        'halo.rz': osc(.12, 4, 0), 'fx.dim': .25, 'fx.trail': -.4 }),
      note: 'The card stalls and wobbles under him and for once he is not still: one hand is thrown up to hold the slipping mask in place, the other is flung out for balance, the crown rattles above him. He never falls.' }),
    hurt_idle: S => ({ name: 'Idle, low on life (the mask held on)', len: 4, loop: true, q: 'bar',
      tr: mg(ex(4, .6), { 'lift.py': osc(.4, 1, 0), 'rider.crouch': { k: [[0, .3]], o: [[-.04, 2, 0, 2]] }, ...LEAN(.1), 'head.rx': { k: [[0, .22]], o: [[.03, 2, .1]] }, ...TOUCH(.95), 'mask.rz': { k: [[0, .1]], o: [[.03, 1, 0]] },
        'mask.py': { k: [[0, -1.2]], o: [[.5, 1, .25]] }, 'armL.rx': .15, 'armL.rz': .12, 'halo.s': -.1, 'heart.s': { k: [[0, -.15]], o: [[.1, 2, 0]] }, 'ringA.py': -1.5, 'ringA.rz': .15, 'fx.dim': .3 }),
      note: 'Bowed, with one hand holding the mask on: it keeps slipping a little and he keeps setting it back. The suns are small, the crown hangs crooked, the Seal in his chest flutters.' }),
    look_back: { name: 'Look back (only the mask turns)', len: 2, q: 'beat', add: true,
      tr: seq([[0, {}], [.3, { 'head.ry': -1.5, 'head.rz': -.08, 'ringA.ry': .5 }, 'x'], [.7, { 'head.ry': -1.5, 'head.rz': -.1, 'ringA.ry': .3 }, 's'], [1, {}, 's']]),
      note: 'Nothing moves but the mask: it turns slowly over his shoulder to look behind, holds, and turns back.' },
    mouth_exit: S => ({ name: 'Rises out of his own mouth', len: 10, q: 'bar', unit: 'mouth', mouthOpen: 3,
      tr: seq([[0, { 'rider.crouch': 1, ...LEAN(.38), 'head.rx': .55, 'armL.rx': -.5, 'armR.rx': -.6, ...BIG(-.4, -.3, -.3), 'fx.glow': .6, 'lift.py': -1 }], [.3, { 'rider.crouch': 1, ...LEAN(.38), 'head.rx': .5, 'armL.rx': -.5, 'armR.rx': -.6, ...BIG(-.4, -.2, -.3), 'fx.glow': 1, 'lift.py': -.8 }, 's'],
        [.45, { 'rider.crouch': .6, ...LEAN(.2), 'head.rx': .2, 'armL.rx': -.25, 'armR.rx': -.3, ...BIG(-.2, 0, -.15), 'fx.glow': 1.3, 'lift.py': -.3 }, 's'],
        [.62, { 'rider.crouch': .1, ...LEAN(-.03), 'head.rx': -.06, 'armL.rz': .25, 'armR.rz': -.2, ...BIG(.15, .2, .12), 'fx.trail': 2, 'fx.glow': 1.6, 'lift.py': .4 }, 'o'], [.8, { 'rider.crouch': .04, 'halo.s': .04, 'ringA.py': .3, 'fx.trail': 1, 'fx.glow': .5, 'lift.py': .2 }, 's'], [1, {}, 's']]),
      ev: [[0, 'mouth_rise'], [.3, 'mouth_open'], [.62, 'mouth_out']], note: 'Bowed and folded small inside the dark, he is carried out as the card clears the lips, straightens to his full height without hurry, and the suns open behind him.' })
  }
});
})(typeof window !== 'undefined' ? window : globalThis);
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
    'Draws the bell back over two beats (the belfry creaks back, the clapper hangs), then swings it through on the bar: the clapper strikes, the tower drops its weight and the ring of sand rolls out. Ride the ring like a quarter pipe.', 'toll', 'toll');
  C.quake = attack(parts, 'Quake March', 2,
    [{ 'rider.rx': -.1, 'leg3.rx': -.4, 'leg4.rx': -.4 }, { 'rider.rx': -.3, 'rider.py': 4, 'leg3.rx': -1, 'leg4.rx': -1, 'leg1.rx': .25, 'leg2.rx': .25, 'bell.rx': .5, 'clapper.rx': .4 }],
    { 'rider.rx': .14, 'rider.py': -3, 'leg3.rx': .2, 'leg4.rx': .2, 'leg1.rx': -.1, 'leg2.rx': -.1, 'bell.rx': -.55, 'clapper.rx': -.9, 'toll.s': 1.6, 'fx.glow': 2 },
    { 'rider.rx': .04, 'bell.rx': .25, 'clapper.rx': .4, 'toll.s': 2.4 },
    'Rears up on its back legs for two beats, front feet lifted, then stamps on the bar: a short ring and the husks come up out of it. Jump the ring or ride it.');
  C.call = attack(parts, 'The Calling', 2,
    [{ 'rider.py': 2, 'bell.rz': .25, 'clapper.rz': .35 }, { 'rider.py': 3, 'bell.rz': -.35, 'clapper.rz': -.6, 'bell.rx': .2, 'fx.glow': 1.6 }],
    { 'rider.py': 1, 'bell.rz': .4, 'clapper.rz': .9, 'bell.rx': -.3, 'clapper.rx': -.5, 'toll.s': 1.2, 'fx.glow': 2.4 },
    { 'bell.rz': -.2, 'clapper.rz': -.3, 'toll.s': 2 },
    'Rocks the bell side to side for two beats, then rings it crosswise on the bar: the call that raises a husk wave. No ring to ride: the answer is to be on the chain.', 'impact', 'call');
  C.silenced = { name: 'Silenced (the chain is ground)', grp: 'Hit', len: 4, q: 'now',
    tr: only(parts, merge(poses([[0, {}], [.1, { 'rider.rx': -.18, 'rider.rz': .1, 'bell.rx': .5, 'clapper.rx': .9, 'chain.rx': -.3, 'fx.dim': .5 }, 'o'], [.5, { 'rider.rx': .06, 'rider.rz': -.04, 'bell.rx': -.12, 'clapper.rx': 0, 'fx.dim': .4 }, 's'], [1, { 'fx.dim': .2 }, 's']]),
      { 'bell.rz': { k: [[0, 0]], o: [[.06, 12, 0]], env: [[0, 0], [.1, 1], [.6, 0]] } })),
    ev: [[.08, 'phase', 'seal']], note: 'The clapper jams against the bell: a shudder from the crown down, then a dead swing with no sound. The waves stop.' };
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
  C.noon = attack(parts, 'Black Noon', 2,
    [{ 'armL.rz': 1.6, 'armR.rz': -1.6, 'head.rx': -.3, 'core.s': .2, 'fx.glow': 1 }, { 'rider.py': 4, 'rider.rx': -.15, 'armL.rz': 2.8, 'armR.rz': -2.8, 'head.rx': -.55, 'core.s': .5, 'corona.s': .35, 'gnomon.rz': 0, 'fx.glow': 2.4 }],
    { 'rider.py': -3, 'rider.rx': .2, 'armL.rz': .3, 'armR.rz': -.3, 'armL.rx': -1.6, 'armR.rx': -1.6, 'head.rx': .3, 'core.s': -.15, 'corona.s': .6, 'fx.glow': 3.2 },
    { 'rider.rx': .1, 'armL.rx': -1.2, 'armR.rx': -1.2, 'core.s': .1, 'corona.s': .3, 'fx.glow': 1.6 },
    'Raises both arms over the dial for two beats while the core swells and the gnomon stands straight up (noon), then brings them down on the bar: a beam of black light along the gnomon\'s line on the ground. Grind along its edge.', 'attack', 'beam');
  C.fist = attack(parts, 'Hour Hand', 2,
    [{ 'armR.rx': -1.4, 'armR.rz': -.4, 'body.ry': -.2, 'head.ry': -.3 }, { 'rider.py': 2, 'armR.rx': -2.7, 'armR.rz': -.2, 'body.ry': -.3, 'head.ry': -.35, 'rider.rx': -.1 }],
    { 'rider.py': -2, 'rider.rx': .25, 'armR.rx': -.5, 'armR.rz': -.1, 'body.ry': .15, 'gnomon.rz': -.5, 'fx.glow': 1.5 },
    { 'rider.rx': .12, 'armR.rx': -.6 },
    'Lifts one arm high for two beats, then brings it down like a hand of the clock on the bar: a ring of sand to ride where it lands.');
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
  C.dig = attack(parts, 'Dig a Grave', 2,
    [{ 'body.rx': -.1, 'shovel.rx': -1.2, 'shovel.rz': .2, 'head.rx': -.1, 'lantern.rz': -.3 }, { 'rider.py': 3, 'body.rx': -.28, 'shovel.rx': -2.4, 'shovel.rz': .3, 'head.rx': -.3, 'jaw.rx': .35, 'lantern.rz': -.5, 'fx.glow': 1 }],
    { 'rider.py': -2, 'body.rx': .45, 'shovel.rx': .9, 'shovel.rz': -.1, 'head.rx': .35, 'jaw.rx': 0, 'lantern.rz': .6, 'chimes.rz': .4, 'fx.glow': 1.8 },
    { 'body.rx': .25, 'shovel.rx': -.6, 'head.rx': .1, 'lantern.rz': -.2 },
    'Hauls the shovel up over its shoulder for two beats, then drives it into the sand on the bar and flicks the earth away: a grave opens as a bowl. Pump the graves for speed.', 'impact', 'grave');
  C.lantern = attack(parts, 'The Lantern Call', 2,
    [{ 'lantern.rz': -.8, 'lantern.rx': -.6, 'head.ry': -.4, 'wisp.py': 3 }, { 'rider.py': 2, 'lantern.rz': -2.2, 'lantern.rx': -.9, 'head.ry': -.5, 'head.rx': -.4, 'jaw.rx': .6, 'wisp.py': 8, 'wisp.s': .5, 'fx.glow': 2 }],
    { 'lantern.rz': -.4, 'lantern.rx': .5, 'head.rx': .2, 'jaw.rx': .1, 'wisp.py': -4, 'wisp.s': .8, 'chimes.rz': -.5, 'fx.glow': 2.6 },
    { 'lantern.rz': .3, 'wisp.s': .2, 'fx.glow': 1 },
    'Raises the lantern high for two beats, jaw open, the wisp rising out of it, then swings it down on the bar: every filled grave coughs up husks. Hit the open graves before they fill.', 'attack', 'call');
  C.moonrise = attack(parts, 'Bone Moon', 2,
    [{ 'moon.rx': -.2, 'moon.py': 4, 'chimes.rz': .6, 'body.rx': -.1 }, { 'moon.rx': -.35, 'moon.py': 10, 'moon.s': .15, 'chimes.rz': -.8, 'body.rx': -.25, 'head.rx': -.5, 'fx.glow': 1.6 }],
    { 'moon.rx': .3, 'moon.py': -2, 'moon.s': .05, 'chimes.rz': .9, 'body.rx': .3, 'head.rx': .3, 'fx.glow': 2.4 },
    { 'moon.rx': .1, 'chimes.rz': -.4 },
    'Lifts the moon off its back for two beats, the chimes ringing out of time, then tips it forward on the bar: its light lands as a moving ring of slabs. Ride the gaps between them.');
  C.buried = { name: 'Buried (slam drop on the shovel)', grp: 'Hit', len: 4, q: 'now',
    tr: only(parts, poses([[0, {}], [.08, { 'shovel.rx': 1.2, 'body.rx': .5, 'rider.py': -3, 'head.rx': .5, 'jaw.rx': .7, 'fx.dim': .4 }, 'o'], [.3, { 'shovel.rx': 1.1, 'body.rx': .55, 'body.rz': .15, 'head.rz': .3, 'jaw.rx': .3 }, 's'],
      [.7, { 'shovel.rx': 1.15, 'body.rx': .4, 'body.rz': -.1, 'head.rz': -.2, 'lantern.rz': .5 }, 's'], [1, {}, 'e']])),
    ev: [[.06, 'phase', 'seal']], note: 'The shovel is driven into the ground and pinned: it lurches over it and wrenches at it, jaw hanging, for a bar.' };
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
  C.weigh = attack(parts, 'The Weighing', 2,
    [{ 'armL.rx': -.5, 'scale.rz': -.2, 'panL.rz': .2, 'panR.rz': .2, 'head.ry': .35 }, { 'armL.rx': -1, 'armL.rz': .2, 'scale.rz': -.35, 'panL.rz': .35, 'panR.rz': .35, 'head.ry': .45, 'head.rx': -.1, 'fx.glow': 1.8 }],
    { 'armL.rx': -.7, 'scale.rz': .45, 'panL.rz': -.45, 'panR.rz': -.45, 'head.ry': 0, 'head.rx': .15, 'fx.glow': 2.8 },
    { 'scale.rz': .3, 'panL.rz': -.3, 'panR.rz': -.3 },
    'Lifts the balance high and lets it settle for two beats, then the losing pan drops on the beat: the element it now resists lands as a beam from the fallen pan. Change your line, not your build.', 'attack', 'weigh');
  C.verdict = attack(parts, 'The Five Cards', 2,
    [{ 'cards.py': 4, 'cards.s': .05, 'body.rx': -.05, 'armL.rz': .2 }, { 'cards.py': 10, 'cards.s': .12, 'cards.ry': .8, 'body.rx': -.15, 'head.rx': -.2, 'armL.rz': .35, 'armR.rz': -.35, 'fx.glow': 2 }],
    { 'cards.py': 0, 'cards.s': .9, 'cards.ry': 1.6, 'body.rx': .1, 'head.rx': .1, 'fx.glow': 2.6 },
    { 'cards.s': .4, 'cards.ry': 2 },
    'The ring of cards rises and spins up for two beats, then flies outward on the beat as a widening ring at sand level: jump it.', 'impact', 'cards');
  for (let n = 1; n <= 4; n++) C['crack' + n] = { name: 'Mask ' + n + ' breaks', grp: 'Hit', len: 2, q: 'now', keepEnd: true,
    tr: only(parts, merge(poses([[0, {}], [.3, { ['mask' + n + '.s']: .12, 'rider.rx': -.08, 'head.rx': n === 4 ? -.3 : 0, 'fx.glow': 2 }, 'o'], [.55, { ['mask' + n + '.pz']: 3, ['mask' + n + '.s']: .2 }, 'i'], [1, { ['mask' + n + '.pz']: 14, ['mask' + n + '.py']: -30, ['mask' + n + '.rx']: 1.4, ['mask' + n + '.s']: -.3 }, 'i']]),
      { ['mask' + n + '.rz']: { k: [[0, 0]], o: [[.08, 12, 0]], env: [[0, 0], [.05, 1], [.5, 1], [.55, 0]] } })),
    ev: [[.05, 'hit', 'mask'], [.55, 'phase', 'mask' + n]], note: n < 4 ? 'The mask shakes on its stone for half a beat, then cracks free and falls: a new line opens in the arena.' : 'The last mask, the face itself, shudders off: the blank face is all that is left.' };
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
// ---------- Duel Summoner motion: the game's side (29 Nov 2026). DESIGN ONLY until the owner says yes; the builder thread puts it in the game.
// One pure entry point the game calls every frame for each rider, as the builder asked:
//   const P = DSMotion.game.pose(rd, p, t, ctx)   ->   { body, parts, fx, ev, clip }
//     rd  : the ride state (r.* in the sim): flipName, flipK, grabbing, grabName, grabT, grind {name}, manual, wall, bal, speed, airT, bailT,
//           revertT, spin, specialName, specialT, lastLandVy, combo, specialReady. Plus rd.motion: a small memory object the game keeps per
//           rider ({} at spawn; this module fills it). rd.cast: the duelist id ('wend', 'kael' ...).
//     p   : the player body: vy, grounded, charge.
//     t   : seconds (the game's clock).
//     ctx : { beat, bpm } read from the sound engine's musicClock() every frame (never cached), reduce (save.settings.reduceMotion),
//           turn (-1..1 steer), slide (powerslide held), tuck (tuck held), boost, hurt (0..1 low life), mood ('m' | 'e' | 'n'),
//           RIDE (flipTime 0.42, bailT 0.6), CTRL (slamDropVy).
//   body  : { lift, board, rider, upper } each {px, py, pz, rx, ry, rz} (blocks and radians, added to rest) and rider.crouch (0..1: drop the
//           upper body by crouch * legLen * .38 and squash the legs from the feet, so the feet stay on the card).
//   parts : { partName: {rx, ry, rz, px, py, pz, s, sx, sy, sz} } for the model's own parts; skip the ones the model does not have.
//   fx    : { glow, dim, trail } (glow 0..2 swells halos, dim 0..1, trail -1..2). Never a flash.
//   ev    : [[hook, arg]] crossed since the last call: the sound thread's hook names, for the sound engine and the effects.
//   demo.* channels are left out: the sim owns travel, air height and spin yaw.
// One-shots the sim does not know as a state (summon_in, taunt, hit_light, hit_heavy, command, cast_spell, set_trap, pickup, level_up,
// victory, defeat, look_back) are started with DSMotion.game.play(rd, clipId, ctx); they wait for their grid line (next sixteenth, beat or
// bar) so the move lands with the music. Delay the look, never the sound.
// Creatures: DSMotion.game.creaturePose(cr, t, ctx) with cr = { id: model id, parts: [names], act: 'idle' | 'move' | 'attack' | ..., actT0: beat
// the act started, motion: {} } returns the same shape; the maker's own idle (M.anim) stays underneath, the game calls it first as it does now.
(function (G) {
'use strict';
const M = G.DSMotion; if (!M) return;
const FLIP = { 'Kickflip': 'kickflip', 'Heelflip': 'heelflip', 'Impossible': 'impossible', 'Pop Shuvit': 'pop_shuvit', 'Double Flip': 'double_flip' };
const GRAB = { 'Nosegrab': 'nosegrab', 'Indy': 'indy', 'Method': 'method', 'Melon': 'melon' };
const GRIND = { '50-50': 'grind_5050', 'Nosegrind': 'nosegrind', '5-0': 'grind_50', 'Boardslide': 'boardslide' };
const SPECIAL = { 'Deck Shuffle': 'special_deck_shuffle', 'Tableflip': 'special_tableflip', 'Seal Grind': 'special_seal_grind', 'Straight Flush': 'special_straight_flush', 'Four of a Kind': 'special_four_kind' };
const TARGET = { lift: 1, board: 1, rider: 1, upper: 1 };
// split a channel object into the shape the game draws
function split(ch) {
  const body = { lift: {}, board: {}, rider: {}, upper: {} }, parts = {}, fx = { glow: 0, dim: 0, trail: 0 };
  for (const c in ch) { const v = ch[c]; if (!v) continue; const d = c.indexOf('.'), n = c.slice(0, d), a = c.slice(d + 1);
    if (n === 'demo') continue; if (n === 'fx') { fx[a] = v; continue; }
    if (TARGET[n]) body[n][a] = v; else (parts[n] = parts[n] || {})[a] = v; }
  return { body, parts, fx };
}
// which clip the ride state asks for, and its t (0..1). Sim-timed tricks follow the sim's own timers; everything else runs on the beat.
function choose(id, rd, p, t, ctx) {
  const RIDE = ctx.RIDE || {}, flipTime = RIDE.flipTime || .42, bailT = RIDE.bailT || .6, b = ctx.beat || 0, bl = 60 / (ctx.bpm || 90), m = rd.motion;
  const c = k => M.clip(id, k), loopT = (k, beats) => { const cl = c(k); return { c: cl, t: cl ? (((b / (beats || cl.len)) % 1) + 1) % 1 : 0 }; };
  if (rd.bailT > 0) return { c: c('bail'), t: M.cl(1 - rd.bailT / bailT, 0, 1), xf: .05 };
  if (rd.specialName) { const C = M.CAST[id], sig = C && C.clips && C.clips.signature, own = sig && M.clip(id, 'signature');
    const k = own && (own.name || '').indexOf(rd.specialName) === 0 ? 'signature' : SPECIAL[rd.specialName] || 'signature', cl = c(k);
    if (cl) return { c: cl, t: M.cl(1 - (rd.specialT || 0) / (RIDE.specialT || .9), 0, 1), xf: .06 }; }       // the sim counts specialT down from 0.9 s
  if (rd.grind && rd.grind.name) { const k = GRIND[rd.grind.name] || 'grind_5050'; return Object.assign(loopT(k), { xf: .08, bal: rd.bal }); }
  if (rd.wall) return Object.assign(loopT('wall_ride'), { xf: .1 });
  if (!p.grounded) {
    if (rd.flipName && FLIP[rd.flipName]) return { c: c(FLIP[rd.flipName]), t: M.cl(rd.flipK == null ? 0 : rd.flipK, 0, 1), xf: .04 };
    if (rd.grabbing && GRAB[rd.grabName]) { const cl = c(GRAB[rd.grabName]); return { c: cl, t: M.heldT(cl, rd.grabT || 0, true, null, bl), xf: .06 }; }
    if (rd.revertT > 0) return { c: c('revert'), t: M.cl(1 - rd.revertT / (RIDE.revertWin || .28), 0, 1), xf: .05 };
    if ((rd.airT || 0) < .22 && p.vy > 0) return { c: c('ollie'), t: M.cl((rd.airT || 0) / .22, 0, 1) * .6 + .2, xf: .04 };
    if (ctx.slam) return { c: c('slam_drop'), t: M.cl((rd.airT || 0) % 1, 0, 1), xf: .04 };
    return Object.assign(loopT('air'), { xf: .1 });
  }
  // on the ground: a landing plays out over its own length after the sim says it landed (m.landB is the beat it touched down)
  if (m.landB != null) { const heavy = m.landHeavy, cl = c(heavy ? 'land_heavy' : 'land'), u = (b - m.landB) / cl.len; if (u >= 0 && u < 1) return { c: cl, t: u, xf: .03 }; }
  if (rd.manual) return Object.assign(loopT('manual'), { xf: .1, bal: rd.bal });
  if (ctx.slide) return Object.assign(loopT('powerslide'), { xf: .08 });
  if (ctx.tuck) return Object.assign(loopT('tuck'), { xf: .12 });
  if (ctx.boost) return Object.assign(loopT('boost'), { xf: .1 });
  if (ctx.turn > .35) return Object.assign(loopT('carve_toe'), { xf: .18 });
  if (ctx.turn < -.35) return Object.assign(loopT('carve_heel'), { xf: .18 });
  if (ctx.hurt > .7) return Object.assign(loopT('hurt_idle'), { xf: .25 });
  if (!ctx.stopped && (rd.speed || 0) > .15) return Object.assign(loopT('cruise'), { xf: .2 });       // ctx.stopped: stood still on the card, the idle eases in over 0.3 s
  return Object.assign(loopT('idle'), { xf: .3 });
}
function mem(rd, id) { const m = rd.motion || (rd.motion = {}); if (!m.drv || m.id !== id) { m.drv = M.driver(id); m.id = id; m.last = null; m.lastT = 0; } return m; }
function pose(rd, p, t, ctx) {
  ctx = ctx || {}; const id = rd.cast || 'wend', m = mem(rd, id), b = ctx.beat || 0;
  if (m.wasAir && p.grounded) { m.landB = b; m.landHeavy = (rd.lastLandVy || 0) < -(ctx.heavyVy || 16); }       // m/s: an ollie lands at about -10, a big drop at -20 or more
  m.wasAir = !p.grounded;
  const ch0 = choose(id, rd, p, t, ctx); if (!ch0.c) ch0.c = M.clip(id, 'idle');
  ch0.xf = Math.max(ch0.xf || 0, ctx.xfMin == null ? .09 : ctx.xfMin);       // every change of move blends over at least 90 ms from the pose last shown (the owner, 1 Dec: "make it smooth between actions")
  const sctx = { beat: b, bpm: ctx.bpm || 90, reduce: !!ctx.reduce, amp: ctx.mood === 'm' ? 1.12 : ctx.mood === 'n' ? .85 : 1, bal: ch0.bal == null ? 0 : ch0.bal };
  const ch = m.drv.pose(ch0, ch0.t, t, sctx);
  // events crossed this frame on the main clip, and on the one-shots the driver is playing
  const ev = []; if (m.last === ch0.c && ch0.t >= m.lastT) for (const e of M.events(ch0.c, m.lastT, ch0.t)) ev.push([e[1], e[2]]);
  else if (m.last !== ch0.c && ch0.c.ev) for (const e of ch0.c.ev) if (e[0] <= ch0.t && e[0] < .05) ev.push([e[1], e[2]]);
  m.last = ch0.c; m.lastT = ch0.t;
  for (const s of m.drv.mem.shots) { const u = (b - s.start) / (s.c.len || 1), u0 = s.u == null ? -1 : s.u; if (u >= 0) for (const e of M.events(s.c, u0, Math.min(1, u))) ev.push([e[1], e[2]]); s.u = u; }
  const out = split(ch); out.ev = ev; out.clip = ch0.c.id; ramp(out, p, ctx, rd);
  // the game keeps its own card and drops body.board, so the rider is lifted only by how far it clears the card in the clip (rider.py minus board.py), never more (the owner, 1 Dec: "on ollie the dude jumps off the board")
  if (ctx.gameCard !== false && out.body.rider && out.body.rider.py != null) out.body.rider.py = M.cl(out.body.rider.py - ((out.body.board && out.body.board.py) || 0), 0, ctx.flipClear == null ? 2 : ctx.flipClear);       // at most 2 blocks: just room for the card to turn under the feet
  return out;
}
// the ramp layer (the owner's reference ride, 1 Dec): added on top of whatever move plays, from what the surface is doing. Every input is optional.
//   ctx.press    (normal force / weight) - 1, -1..1: + compress at the bottom of a transition, - extend cresting a lip
//   ctx.slope    surface pitch along travel, rad: + climbing a wall, - dropping in
//   ctx.spinRate rad/s of the card's turn: the shoulders and the eyes lead it, the hips follow
//   ctx.tLand    seconds to touchdown in the air: the eyes find the landing and the knees get ready
//   ctx.charge   0..1 the pop being held (else rd.crouch / 0.6): sink low and stay there, chest over the knees
//   ctx.push     0..1 envelope of one push stroke (about 0.5 s): dip, lean onto the front foot, the back arm swings back. The feet never leave the card.
//   ctx.brake    0..1 stick held back: lean back toward the tail, knees bent, front arm forward
function ramp(out, p, ctx, rd) {
  const B = out.body, P = out.parts, add = (o, n, a, v) => { if (!v) return; const q = o[n] || (o[n] = {}); q[a] = (q[a] || 0) + v; };
  const k = ctx.reduce ? .6 : 1, sl = ctx.slope || 0, hi = M.cl((Math.abs(sl) - .35) / .6, 0, 1);       // hi: how far up the wall (0 at the bottom of the curve, 1 from about 55 degrees)
  // the squeeze is felt at the bottom of the curve and eases off up the wall, where he stands tall into the lip; in the air nothing presses (the air move holds the body)
  const pr = p.grounded ? M.cl(ctx.press || 0, -1, 1) * k : 0, up = Math.max(0, pr) * (1 - .85 * hi), dn = Math.max(0, -pr) + (p.grounded && sl > 0 ? .6 * hi * k : 0);
  if (pr) { add(B, 'rider', 'crouch', .5 * up - .22 * dn); add(P, 'torso', 'rx', .18 * up - .05 * dn); add(P, 'armL', 'rz', .25 * up + .1 * dn); add(P, 'armR', 'rz', -.25 * up - .1 * dn); add(P, 'head', 'rx', .08 * up); }
  if (sl > 0) { const top = M.cl((sl - .9) / .5, 0, 1); add(P, 'head', 'rx', .3 * top); add(P, 'head', 'ry', -.25 * top); add(B, 'upper', 'rx', .08 * top); }       // high on the wall the eyes come back down into the pipe
  else if (sl < 0) add(P, 'head', 'rx', .25 * M.cl(-sl / .8, 0, 1));       // dropping in: eyes down the ramp
  if (ctx.spinRate) { const r = ctx.spinRate * k; add(B, 'upper', 'ry', M.cl(r * .07, -.45, .45)); add(P, 'head', 'ry', M.cl(r * .1, -.5, .5)); }
  const ch = M.cl(ctx.charge != null ? ctx.charge : rd && rd.crouch ? rd.crouch / .6 : 0, 0, 1) * (p.grounded ? 1 : 0);
  if (ch) { add(B, 'rider', 'crouch', .65 * ch); add(P, 'torso', 'rx', .28 * ch); add(P, 'head', 'rx', -.06 * ch); add(P, 'armL', 'rz', -.08 * ch); add(P, 'armR', 'rz', .08 * ch); add(P, 'armL', 'rx', .2 * ch); add(P, 'armR', 'rx', .25 * ch); }
  const pu = M.cl(ctx.push || 0, 0, 1) * k;
  if (pu) { add(B, 'rider', 'crouch', .2 * pu); add(P, 'torso', 'rx', .16 * pu); add(B, 'upper', 'rz', -.1 * pu); add(P, 'armR', 'rz', -.22 * pu); add(P, 'armR', 'rx', -.2 * pu); add(P, 'armL', 'rz', .1 * pu); }
  const bk = M.cl(ctx.brake || 0, 0, 1) * k;
  if (bk) { add(B, 'upper', 'rz', .22 * bk); add(B, 'rider', 'crouch', .25 * bk); add(P, 'armL', 'rz', .35 * bk); add(P, 'armR', 'rz', -.1 * bk); add(P, 'head', 'rx', .05 * bk); }
  if (!p.grounded && ctx.tLand != null && ctx.tLand < .4) { const w = 1 - M.cl(ctx.tLand / .4, 0, 1); add(P, 'head', 'rx', .25 * w); add(B, 'rider', 'crouch', .15 * w); add(P, 'armL', 'rz', .12 * w); add(P, 'armR', 'rz', -.12 * w); }
  if (B.rider && B.rider.crouch != null) B.rider.crouch = M.cl(B.rider.crouch, -.3, 1);       // a held pop on top of a deep squeeze never folds him past a full crouch
}
// start a one-shot that is not a ride state (summon_in, taunt, a hit, victory ...). It waits for its own grid line.
function play(rd, clipId, ctx) { const m = mem(rd, rd.cast || 'wend'); m.drv.shot(clipId, (ctx && ctx.beat) || 0, { now: ctx && ctx.now }); }
// creatures: the act is chosen by the game's AI; loops run on the beat, one-shots run from the beat they started
function creaturePose(cr, t, ctx) {
  ctx = ctx || {}; if (!M.creature) return null; const C = M.creature(cr.id, cr.parts || []); if (!C) return null;
  const id = 'c:' + cr.id, m = cr.motion || (cr.motion = {}); if (!m.drv) { m.drv = M.driver(id); m.lastT = 0; }
  const b = ctx.beat || 0, cl = M.clip(id, cr.act || 'idle') || M.clip(id, 'idle'); let u;
  if (cl.loop) u = (((b / cl.len) % 1) + 1) % 1; else { u = M.cl((b - (cr.actT0 == null ? b : cr.actT0)) / cl.len, 0, 1); }
  const ch = m.drv.pose({ c: cl, xf: .12 }, u, t, { beat: b, bpm: ctx.bpm || 90, reduce: !!ctx.reduce });
  const ev = []; if (m.last === cl && u >= m.lastT) for (const e of M.events(cl, m.lastT, u)) ev.push([e[1], e[2]]); m.last = cl; m.lastT = u;
  const out = split(ch); out.ev = ev; out.clip = cl.id; out.done = !cl.loop && u >= 1; return out;
}
// Rigs: build a duelist's rig with DSMotion.rig(model, { anim: true, noSpin: DSMotion.CAST[id].style.noSpin }) so a god's halo and held piece do not turn edge-on.
// for a Three.js game that wraps its models with DSMotion.rig: put a pose on the rig (the same apply the Bible tool uses)
function applyPose(R, P, dt, ctx) { const ch = {}; for (const n in P.body) for (const a in P.body[n]) ch[n + '.' + a] = P.body[n][a];
  for (const n in P.parts) for (const a in P.parts[n]) ch[n + '.' + a] = P.parts[n][a]; for (const a in P.fx) ch['fx.' + a] = P.fx[a]; M.apply(R, ch, dt, ctx); }
M.game = { pose, ramp, play, creaturePose, applyPose, choose, split, FLIP, GRAB, GRIND, SPECIAL };
})(typeof window !== 'undefined' ? window : globalThis);
