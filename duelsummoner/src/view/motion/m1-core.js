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
function Beat(bpm) { this.bpm = bpm || 84; this.pos = 0; this.audio = null; this.t0 = 0; this.offset = 0; this.tick = tickBeat; }
function tickBeat(dt) {
  if (this.audio && !this.audio.paused && isFinite(this.audio.currentTime)) this.pos = (this.audio.currentTime - this.offset) * this.bpm / 60;
  else this.pos += dt * this.bpm / 60;
  return this.pos;
}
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
  if (opt.fwd) { R.fwd = true; R.trailing = {};       // facing forward (the game, owner 10 Dec): the rig is not turned; apply() reads the groups' channels in the ride's frame (fwdFrame)
    // cloth made to stream toward a sideways rider's tail (the model's -x: a scarf, a tail, a kite) is turned a quarter at its pivot, so it streams behind
    for (const n in FOLLOW) { const q = parts[n]; if (!q || !(FOLLOW[n].k || FOLLOW[n].drift)) continue; const c = partCenter(q.o); if (c && c.x < -Math.max(Math.abs(c.z) * 1.5, 2 * U)) R.trailing[n] = -PI / 2; } }       // added after the model's own idle, which may set a part's turn outright
  return R;
}
// the middle of a part's blocks in its own frame (the part and everything under it), or null when it has none
function partCenter(o) { try { return partCenter_(o); } catch (e) { return null; } }       // a THREE without boxes (a test's stand-in): no part is turned
function partCenter_(o) { const T = G.THREE, b = new T.Box3(), inv = new T.Matrix4(), m4 = new T.Matrix4(); o.updateWorldMatrix(true, true); inv.copy(o.matrixWorld).invert();
  o.traverse(m => { const g = m.geometry; if (!g) return; if (!g.boundingBox) g.computeBoundingBox(); b.union(g.boundingBox.clone().applyMatrix4(m4.multiplyMatrices(inv, m.matrixWorld))); });
  return b.isEmpty() ? null : b.getCenter(new T.Vector3()); }
const AXES = { rx: ['r', 'x'], ry: ['r', 'y'], rz: ['r', 'z'], px: ['p', 'x'], py: ['p', 'y'], pz: ['p', 'z'] };
// put a channel object on the rig: every target goes back to rest, then the channels are added
function apply(R, ch, dt, ctx) {
  ctx = ctx || {}; if (R.fwd) ch = fwdFrame(ch);
  for (const n in R.parts) { const q = R.parts[n]; q.o.position.copy(q.p); q.o.rotation.copy(q.r); q.o.scale.copy(q.s); }
  // a creature keeps its maker's own idle (wing beats, tail sway, sacs) as the bottom layer; the channels add on top
  if (R.anim) { try { R.anim(R.sp.p, (ctx.time || 0) * (ctx.reduce ? .5 : 1)); } catch (e) { R.anim = null; } }
  if (R.trailing) for (const n in R.trailing) R.parts[n].o.rotation.y += R.trailing[n];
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
      const st = V.py * .004 * F.k[1] + spd * .12 * F.k[1], fw = R.fwd;       // st: the stream with speed and with rising, about the axis across the ride (z in the sideways frame, -x facing forward)
      const tx = fw ? cl(-V.rx * .08 * F.k[0] - st, -.8, .8) : cl(-V.rx * .08 * F.k[0], -.6, .6), tz = fw ? cl(-V.rz * .08 * F.k[0], -.6, .6) : cl(-V.rz * .08 * F.k[0] + st, -.8, .8);
      if (dt > 0) { const kk = 60, dd = 9; S.vx += ((tx - S.x) * kk - S.vx * dd) * dt; S.vz += ((tz - S.z) * kk - S.vz * dd) * dt; S.x += S.vx * dt; S.z += S.vz * dt; }
      o.rotation.x += S.x * calm; o.rotation.z += S.z * calm;
      if (F.sway) { o.rotation.y += F.sway[0] * Math.sin(ph * .5) * calm; const sw = F.sway[1] * Math.sin(ph + 1) * calm; if (R.fwd) o.rotation.x -= sw; else o.rotation.z += sw; }
    }
    if (F.flap) { const f = F.flap, live = (ch[n + '.rz'] == null && ch[n + '.ry'] == null) ? 1 : .3, up = cl(V.py * .01, -.5, .5);
      o.rotation.y += -f * (.18 + .22 * Math.max(0, Math.sin(ph))) * live * calm; o.rotation.z += f * (.08 * Math.sin(ph) - up * .4) * live * calm; }
    const still = R.noSpin && R.noSpin[n];                     // a cast can say a part must not turn on its own (style.noSpin): a fan of doors or a key in a hand would turn edge-on
    if (F.spin && !still) o.rotation.y += F.spin * (ctx.time || 0);
    if (F.hop) o.position.y += (Math.max(0, Math.sin(ph * .5)) * F.hop * 1.6 * calm + Math.max(0, -V.py * .02)) * (R.u || 1);
    if (F.bob) { o.position.y += Math.sin(ph * .5) * F.bob * calm * (R.u || 1); if (!still) o.rotation.y += .3 * (ctx.time || 0); }
    if (F.pend) { if (R.fwd) o.rotation.x -= F.pend * Math.sin(ph * .5) * calm + V.rx * .02; else o.rotation.z += F.pend * Math.sin(ph * .5) * calm - V.rz * .02; }
    if (F.drift) { const dz = Math.sin(ph * .125 + 1) * F.drift * calm * (R.u || 1); o.position.y += Math.sin(ph * .25) * F.drift * calm * (R.u || 1); if (R.fwd) { o.position.x -= dz; o.rotation.x += spd * .2; } else { o.position.z += dz; o.rotation.z += -spd * .2; } }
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
// ---------- facing forward (the owner's pick, 10 Dec 2026: chest and eyes the way of travel, feet side by side on the board).
// The clips stay written in the frame above (travel +x, the rider faces +z). A forward rig is not turned a quarter, so the body faces the way of travel,
// and the groups' channels (lift, board, rider, upper, demo: the leans and slides along and across the ride) are turned into the model's own frame
// (travel +z, the rider's right -x): a lean toward the nose stays a lean toward the nose. The parts (head, torso, arms, legs) are the body's own and keep
// their channels. FACE.fwd also drops the shoulder look a sideways rider needs to see where it goes (ahead() in the shared moves).
const FACE = { fwd: false }, GROUPS = { lift: 1, board: 1, rider: 1, upper: 1, demo: 1 };
const ahead = S => FACE.fwd ? 0 : (S.stance || 1);
function setFacing(fwd) { fwd = !!fwd; if (FACE.fwd === fwd) return; FACE.fwd = fwd; for (const id in CAST) CAST[id]._c = {}; }       // the clips are made again for the new frame
function fwdFrame(ch) { const o = {};
  for (const c in ch) { const d = c.indexOf('.'), n = c.slice(0, d), a = c.slice(d + 1), v = ch[c]; if (!GROUPS[n]) { o[c] = (o[c] || 0) + v; continue; }
    const k = a === 'rx' ? 'rz' : a === 'rz' ? 'rx' : a === 'px' ? 'pz' : a === 'pz' ? 'px' : a, sg = a === 'rz' || a === 'pz' ? -1 : 1;
    o[n + '.' + k] = (o[n + '.' + k] || 0) + v * sg; }
  return o; }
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
  K, P, poses, merge, osc, driver, events, TAU, PI, cl, lerp, FACE, ahead, setFacing, version: '2026-11-29' };
})(typeof window !== 'undefined' ? window : globalThis);
