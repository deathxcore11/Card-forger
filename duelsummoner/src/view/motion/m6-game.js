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
  const out = split(ch); out.ev = ev; out.clip = ch0.c.id; ramp(out, p, ctx, rd); calm(out, m, t, ch0.c.id === 'idle');
  // the game keeps its own card and drops body.board, so the rider is lifted only by how far it clears the card in the clip (rider.py minus board.py), never more (the owner, 1 Dec: "on ollie the dude jumps off the board")
  if (ctx.gameCard !== false && out.body.rider && out.body.rider.py != null) out.body.rider.py = M.cl(out.body.rider.py - ((out.body.board && out.body.board.py) || 0), 0, ctx.flipClear == null ? 2 : ctx.flipClear);       // at most 2 blocks: just room for the card to turn under the feet
  return out;
}
// standing still on the card (the owner, 4 Dec, the title screen: "weird"): the cloth and the twist of the body must read calm at the game's
// low-res block look, where a few degrees on a big flat cape or a scarf tail swinging out read as a twitch. While the idle plays, every
// extra part (scarf, cape, tail, kite, halo...) moves at half its size and follows a slow lag (0.45 s), and the shoulders' twist is cut to 40%.
// It eases in and out over 0.4 s so nothing jumps when he starts or stops riding.
const CORE = { card: 1, trail: 1, legs: 1, torso: 1, armL: 1, armR: 1, head: 1 };
function calm(out, m, t, on) {
  const dt = M.cl(t - (m.calmT == null ? t : m.calmT), 0, .1); m.calmT = t;
  const k = m.calmK = M.cl((m.calmK || 0) + (on ? dt : -dt) / .4, 0, 1); if (k <= 0) { m.calm = null; return; }
  const S = m.calm || (m.calm = {}), a = 1 - Math.exp(-dt / .45);
  for (const n in out.parts) { if (CORE[n]) continue; const P = out.parts[n];
    for (const c of ['rx', 'ry', 'rz']) { if (P[c] == null) continue; const key = n + '.' + c, tgt = P[c] * (1 - .5 * k); S[key] = S[key] == null ? tgt : S[key] + (tgt - S[key]) * a; P[c] += (S[key] - P[c]) * k; } }
  const U = out.body.upper; if (U && U.ry != null) U.ry *= 1 - .6 * k;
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
