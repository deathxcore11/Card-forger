// Golden replays for the engine move: real rides and runs recorded from this sim (the oracle), so a port of the rules can be held to them bit for bit.
// Each file holds the exact Game options, the input tape (the game's own per-tick records, plain and packed as src/core/replay.js packs them),
// the 64-bit state hash after every tick (src/sim/hash.js) and a state snapshot every 10 ticks (rider position, velocity, speed, combo, Flow, enemies, score).
// Scenes are driven by scripted riders that only READ the game; the replay check then plays the tape alone in a fresh sim and must match every hash and snapshot.
//   node tools/golden-engine.mjs --list
//   node tools/golden-engine.mjs --record <scene> <out dir>        one scene per process (the terrain is one global per process)
//   node tools/golden-engine.mjs --check <file.json>                replay the tape alone; exit 0 only when every tick's hash and every snapshot match
import { writeFileSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Game } from '../src/sim/game.js';
import { stateHash, hashHex } from '../src/sim/hash.js';
import { quantise, takeCode } from '../src/sim/input.js';
import { enemyCount } from '../src/sim/enemies.js';
import { comboValue, flowOf } from '../src/sim/ride.js';
import { railsNear, quartersNear } from '../src/sim/rails.js';
import { packReplay, decodeRuns, fromBase64 } from '../src/core/replay.js';
import { gameOpts, metaFor } from './balancesim.mjs';
import { newGoodBot, goodRecord } from './goodbot.mjs';
import { BUILD_VERSION } from '../src/sim/results.js';
import { testDropPoint } from '../src/sim/testdrop.js';

export const SNAP_EVERY = 10;
const PI = 3.141592653589793, TAU = 6.283185307179586, YQ = PI / 1024;       // the record floors the camera yaw to 1,024 steps: half a step makes it the nearest
const wrap = a => { while (a > PI) a -= TAU; while (a < -PI) a += TAU; return a; };
const toward = (h, o) => Object.assign({ f: 1, r: 0, yaw: wrap(h + PI) + YQ, camHand: true }, o || {});       // the stick held forward with the camera turned by hand to face h (heading: travel = sin, cos)
const hd = (p, x, z) => Math.atan2(x - p.x, z - p.z);

// ---- the snapshot: plain sim numbers, nothing rounded (JSON keeps a double exactly; only the sign of a zero is lost) ----
export function snapOf(g) {
  const p = g.p, r = p.ride, F = g.rflow, c = r && r.combo;
  return { n: g.callN, tick: g.tickN, t: g.t, x: p.x, y: p.y, z: p.z, vx: p.vx, vy: p.vy, vz: p.vz, grounded: !!p.grounded,
    on: !!(r && r.on), speed: r ? r.speed : 0, heading: r ? r.heading : 0, grind: !!(r && r.grind), vert: !!(r && r.vert), bail: !!(r && r.bailT > 0),
    combo: c ? comboValue(c) : 0, comboPts: c ? c.pts : 0, comboN: c ? c.n : 0, chain: r ? (r.chain | 0) : 0,
    flow: F ? F.step : 1, flowXp: F ? F.xp : 0, banked: F ? F.banked : 0,
    enemies: enemyCount(g.en), score: g.score(), score2: g.score2 || 0, kills: g.kills, hp: p.hp, level: g.level, offer: !!g.offer, over: !!g.over, won: !!g.won, hash: hashHex(g) };
}

// ---- scripted riders: (g, s) => command, s is the rider's own memory (k counts its ticks). They read the game and never change it. ----
const ctl = {};
// hold the stick toward the drop's heading (or a fixed turn off it)
ctl.straight = (o = {}) => (g, s) => toward(s.h0 + (o.turn || 0));
// push, then let the stick go
ctl.coast = (o = {}) => (g, s) => s.k < (o.push || 180) ? toward(s.h0) : { f: 0, r: 0, yaw: wrap(s.h0 + PI) + YQ, camHand: true };
// push, brake to a true stop with the stick back, let go, pivot a quarter turn and push off, brake again, then on the drop's heading again
ctl.brake = () => (g, s) => { const k = s.k, back = { f: -1, r: 0, yaw: wrap(s.h0 + PI) + YQ, camHand: true }, idle = { f: 0, r: 0, yaw: wrap(s.h0 + PI) + YQ, camHand: true };
  if (k < 300) return toward(s.h0); if (k < 480) return back; if (k < 510) return idle; if (k < 780) return toward(s.h0 + PI / 2); if (k < 960) return Object.assign(toward(s.h0 + PI / 2), { f: -1 }); if (k < 990) return idle; return toward(s.h0 - PI / 2); };
// slalom: the heading swings left and right of the drop's line every half period
ctl.slalom = (o = {}) => (g, s) => toward(s.h0 + (Math.floor(s.k / (o.half || 50)) % 2 ? 1 : -1) * (o.amp || 0.6));
// circles: the stick a fixed angle off the card's own heading (left, then right)
ctl.circles = (o = {}) => (g, s) => { const r = g.p.ride, side = s.k < (o.switchAt || 600) ? 1 : -1; return toward((r && r.on ? r.heading : s.h0) + side * (o.lead || 1.1)); };
// ollies on a straight line: every `every` ticks the crouch is held `hold` ticks and let go (the pop); air tricks by kind
ctl.tricks = (o = {}) => (g, s) => {
  const p = g.p, r = p.ride, c = toward(s.h0 + (o.turn || 0)); if (!r || !r.on) return c;
  if (r.grind) return grindBalance(g, s, c, o);
  if (p.grounded) { s.air = 0; const ph = s.k % (o.every || 90), hold = Array.isArray(o.hold) ? o.hold[Math.floor(s.k / (o.every || 90)) % o.hold.length] : (o.hold || 30); c.jump = ph < hold; if (o.manualAt && ph === hold + 20 && r.combo && r.combo.n > 0) c.revert = true; return c; }
  s.air++; const kind = Array.isArray(o.air) ? o.air[s.n % o.air.length] : o.air; if (s.air === 1) s.n = (s.n || 0) + 1;
  if (kind === 'flip' && s.air === (o.flipAt || 4)) { c.flip = true; const d = s.n % 4; if (d === 0) c.f = 1; else if (d === 1) { c.f = 0; c.r = 1; } else if (d === 2) { c.f = -1; } else { c.f = 0; c.r = -1; } c.yaw = wrap(s.h0 + PI) + YQ; }
  if (kind === 'double' && (s.air === 4 || s.air === 12)) c.flip = true;
  if (kind === 'grab' && s.air >= 4 && s.air < (o.grabTo || 26)) c.grab = true;
  if (kind === 'grabHeld' && s.air >= 4) c.grab = true;                                  // held into the landing: a bail
  if (kind === 'spin' && s.air >= 3 && s.air < (o.spinTo || 30)) c.spin = s.n % 2 ? 1 : -1;
  if (kind === 'spinHalf' && s.air >= 3 && s.air < (o.spinTo || 12)) c.spin = 1;          // stopped part way round: lands side on
  if (kind === 'lateFlip' && s.air === (o.flipAt || 22)) c.flip = true;                   // the flip pressed just before the ground
  if (kind === 'special' && s.air === 3) c.special = true;
  return c; };
// on a rail: keep the balance (the stick against the lean), hop off after `hopAfter` s; o.tip pushes the lean the wrong way until it falls
function grindBalance(g, s, c, o) { const r = g.p.ride; c.yaw = wrap(r.heading + PI) + YQ; c.f = 0; c.r = o.tip ? (r.bal >= 0 ? 1 : -1) : Math.max(-1, Math.min(1, -r.bal * 3)); c.jump = !o.tip && r.grind.time > (o.hopAfter || 1.6); return c; }
// rail seeker: choose a rail ahead within 40 m, line up beside it at a shallow angle, pop before it; ride it out and look for the next
ctl.rails = (o = {}) => (g, s) => {
  const p = g.p, r = p.ride; if (!r || !r.on) return toward(s.h0);
  if (r.grind) { s.last = r.grind; s.lastT = s.k; return grindBalance(g, s, toward(r.heading), o); }
  if (!p.grounded) { s.air = (s.air || 0) + 1; const c = toward(r.heading); if (o.flips && s.air === 4) c.flip = true; return c; }
  s.air = 0;
  if (!s.tgt || s.k - s.pickT > 90) { s.pickT = s.k; s.tgt = null; let best = 1e9; const hx = Math.sin(r.heading), hz = Math.cos(r.heading);
    for (const q of railsNear(g, p.x, p.z, 40)) { const L = Math.hypot(q[3] - q[0], q[5] - q[2]); if (L < 5) continue; const mx = (q[0] + q[3]) / 2, mz = (q[2] + q[5]) / 2, dx = mx - p.x, dz = mz - p.z, d = Math.hypot(dx, dz); if (d < 6 || d > 40) continue;
      const ahead = (dx * hx + dz * hz) / d; if (ahead < 0.2) continue; const top = (q[1] + q[4]) / 2 - p.y; if (top > 2.2 || top < -1) continue; const sc = d * (1.6 - ahead); if (sc < best) { best = sc; s.tgt = { x: mx, z: mz, ux: (q[3] - q[0]) / L, uz: (q[5] - q[2]) / L }; } } }
  if (!s.tgt) return Object.assign(toward(s.h0 + (o.wander ? Math.sin(s.k / 90) * 0.8 : 0)), { jump: s.k % 120 < 20 });
  const T = s.tgt, d = Math.hypot(T.x - p.x, T.z - p.z), c = toward(hd(p, T.x, T.z)); c.jump = d < Math.max(4, r.speed * 0.45) && d > 1.2 && s.k % 60 < 40; if (d < 1.2) s.tgt = null; return c; };
// a bowl or a run of walls: aim at the next piece of wall within 40 degrees of the card's heading (the park bot's line), a flip or a grab in each lip air
ctl.bowl = (o = {}) => (g, s) => {
  const p = g.p, r = p.ride; if (!r || !r.on) return toward(s.h0);
  if (r.grind) return grindBalance(g, s, toward(r.heading), o);
  if (!p.grounded) { s.air = (s.air || 0) + 1; if (s.air === 1) s.n = (s.n || 0) + 1; const c = toward(r.heading, { camHand: true }); if (r.vert && s.air === 5) { if (o.tricks !== false) { if (s.n % 3 === 0) c.grab = true; else c.flip = true; } } if (r.vert && s.air > 5 && s.air < 14 && s.n % 3 === 0) c.grab = true; return c; }
  s.air = 0; const hx = Math.sin(r.heading), hz = Math.cos(r.heading); let best = null, bs = 0.766;
  if (s.k % 10 === 0 || !s.aim) { for (const q of quartersNear(g, p.x, p.z, 40)) { const dx = q[0] - p.x, dz = q[2] - p.z, d = Math.hypot(dx, dz); if (d < 5) continue; const dot = (dx * hx + dz * hz) / d, face = (dx * q[3] + dz * q[4]) / d; if (dot > 0.766 && face > 0.7) { const sc = dot + face * 0.1 - d / 400; if (sc > bs) { bs = sc; best = q; } } } s.aim = best ? Math.atan2(best[0] - p.x, best[2] - p.z) : r.heading + (o.drift || 0); }
  const c = toward(s.aim); if (o.pump && s.k % 40 < 12) c.jump = true; return c; };
// the good-player bot (tools/goodbot.mjs) at a skill, answering every offer as a player would
const goodBot = (skill, seed) => { let bot = null; return (g, s) => { if (!bot) bot = newGoodBot(skill, seed); return goodRecord(g, bot); }; };
// a player who only holds forward along the drop's heading with an ollie now and then; every offer: take the first card
ctl.holdRun = () => (g, s) => { if (g.offer) return { mx: 0, mz: 0, yaw: 0, buttons: 0, menu: takeCode(0) }; const c = toward(s.h0 + Math.sin(s.k / 240) * 0.9); c.jump = s.k % 150 < 25; return c; };

// ---- the scenes. ride: a test drop (src/sim/testdrop.js): the hand-built desert, the rider at one place's first gate, no enemies, no clock, no offers.
// run: the real run start (the same options src/main.js passes, as tools/balancesim.mjs) with everything on. ----
const R = (name, place, ticks, rider, why, extra) => Object.assign({ name, kind: 'ride', place, seed: 1206, duelist: 'wend', difficulty: 'easy', ticks, rider, why }, extra || {});
export const SCENES = [
  R('roll-straight', 'desert-the-stepped-arena', 1500, ctl.straight(), 'free roll: steps up from the drop on foot, the card, the arena steps and its far side'),
  R('roll-flat', 'desert-the-great-spine', 1500, ctl.straight(), 'free roll on flat ground at top push speed'),
  R('roll-let-go', 'desert-the-great-spine', 1200, ctl.coast({ push: 180 }), 'push 3 s, then let go of the stick (always on the card: it keeps itself rolling at push speed)'),
  R('roll-brake-pivot', 'desert-the-great-spine', 1500, ctl.brake(), 'brake to a true stop, pivot on the spot, push off a quarter turn round, brake, turn the other way'),
  R('carve-slalom', 'desert-the-great-spine', 1500, ctl.slalom({ half: 50, amp: 0.6 }), 'carve left and right of the line every 0.8 s'),
  R('carve-slalom-wide', 'desert-the-stepped-arena', 1500, ctl.slalom({ half: 90, amp: 1.0 }), 'wide carves through the stepped arena'),
  R('carve-circles', 'desert-the-great-spine', 1200, ctl.circles({ switchAt: 600, lead: 1.1 }), 'tight circles left for 10 s, then right'),
  R('ollie-tap-full', 'desert-the-great-spine', 1500, ctl.tricks({ every: 90, hold: [1, 30, 12] }), 'ollies: a tap, a full crouch, a half crouch, in turn'),
  R('trick-flips', 'desert-the-great-spine', 1500, ctl.tricks({ every: 100, hold: 30, air: 'flip' }), 'a flip in every ollie, the stick in each of the four directions (four flip names)'),
  R('trick-grabs', 'desert-the-great-spine', 1500, ctl.tricks({ every: 100, hold: 30, air: 'grab', grabTo: 24 }), 'a grab held in every ollie and let go before the ground'),
  R('trick-spins', 'desert-the-great-spine', 1500, ctl.tricks({ every: 100, hold: 30, air: 'spin', spinTo: 30 }), 'spins in the air, left then right'),
  R('trick-mix-manual', 'desert-the-great-spine', 1800, ctl.tricks({ every: 110, hold: 30, air: ['flip', 'grab', 'double', 'spin'], manualAt: true }), 'flips, grabs, a double flip and spins, with the manual button after each landing'),
  R('bail-grab', 'desert-the-great-spine', 1500, ctl.tricks({ every: 140, hold: 30, air: 'grabHeld' }), 'bail: a grab held into the landing, again after each get-up'),
  R('bail-spin', 'desert-the-great-spine', 1500, ctl.tricks({ every: 140, hold: 30, air: 'spinHalf', spinTo: 14 }), 'bail: a spin stopped part way, landing side on'),
  R('bail-late-flip', 'desert-the-great-spine', 1500, ctl.tricks({ every: 140, hold: 30, air: 'lateFlip', flipAt: 30 }), 'bail: a flip pressed just before the ground'),
  R('grind-twin-cisterns', 'desert-the-twin-cisterns', 1500, ctl.tricks({ every: 120, hold: 20 }), 'rail grind: the line from the drop takes a rail; balance kept, hop off'),
  R('grind-twin-jackals', 'desert-the-twin-jackals', 1500, ctl.tricks({ every: 120, hold: 20 }), 'rail grind on a ledge, balance kept'),
  R('grind-seek-lighthouse', 'desert-the-lighthouse-rise', 2400, ctl.rails({ hopAfter: 1.2 }), 'rail seeker: rides to the rails and ledges round the Lighthouse Rise and grinds each it reaches'),
  R('grind-seek-caravan', 'desert-the-caravan-pit', 2400, ctl.rails({ hopAfter: 1.4, flips: true, wander: true }), 'rail seeker at the Caravan Pit, a flip off each pop'),
  R('bail-grind-tip', 'desert-the-twin-cisterns', 1500, ctl.tricks({ every: 120, hold: 20, tip: true }), 'bail: on the rail the lean is pushed the wrong way until the rider falls'),
  R('bowl-card-tomb', 'desert-the-card-tomb-bowl', 2400, ctl.bowl({}), 'bowl: the Card-Tomb Bowl, aimed at the next wall each time, a flip or a grab in each lip air'),
  R('bowl-sunken-camp', 'desert-vendor-04', 2400, ctl.bowl({}), 'bowl: the Sunken Camp, its walls and the rails on its lips'),
  R('bowl-deep-cistern', 'desert-the-deep-cistern', 2400, ctl.bowl({}), 'bowl: the deep cistern'),
  R('vert-dry-aqueduct', 'desert-the-dry-aqueduct', 2400, ctl.bowl({}), 'vert: the aqueduct channel walls, wall to wall'),
  R('snake-run', 'desert-the-snake', 2400, ctl.bowl({ pump: true }), 'the snake run: banked walls, pumping'),
  R('broken-span-line', 'desert-the-broken-span', 2400, ctl.tricks({ every: 75, hold: 25, air: ['flip', 'grab'] }), 'a trick line over the broken span (gaps, lip airs, Flow building)'),
  { name: 'easy-start-hold', kind: 'run', seed: 1206, duelist: 'wend', difficulty: 'easy', meta: 'fresh', ticks: 5400, rider: ctl.holdRun(), why: 'the real Easy start (horde on): a player who holds forward, weaves and ollies, taking the first card of every offer, 90 s' },
  { name: 'easy-start-goodbot', kind: 'run', seed: 77, duelist: 'kael', difficulty: 'easy', meta: 'fresh', ticks: 10800, rider: goodBot('avg', 77), why: 'the real Easy start played by the good-player bot (avg), 3 minutes' },
  { name: 'easy-full-wend', kind: 'run', seed: 1206, duelist: 'wend', difficulty: 'easy', meta: 'fresh', ticks: 60 * 60 * 25, full: true, rider: goodBot('avg', 1206), why: 'a full Easy run to its end, a new save, the good-player bot (avg)' },
  { name: 'easy-full-senna', kind: 'run', seed: 4242, duelist: 'senna', difficulty: 'easy', meta: 'full', ticks: 60 * 60 * 25, full: true, rider: goodBot('strong', 4242), why: 'a full Easy run to its end, an established save (every Deck Box feature open), the good-player bot (strong)' }
];

export function optsOf(sc) {
  const o = gameOpts(sc.difficulty, metaFor(sc.meta || 'fresh'), sc.duelist);
  if (sc.kind === 'ride') o.test = { id: sc.place, husks: 0 };
  return o;
}

// plays a scene: records(g, i) gives the record for call i (the rider when recording, the tape when checking)
function play(sc, opts, ticks, records, until) {
  const g = new Game(sc.seed, opts), hashes = new Uint32Array(ticks * 2), snaps = [snapOf(g)]; let i = 0;
  for (; i < ticks; i++) {
    if (until && until(g)) break;
    g.tick(records(g, i));
    const h = stateHash(g); hashes[i * 2] = h.a >>> 0; hashes[i * 2 + 1] = h.b >>> 0;
    if ((i + 1) % SNAP_EVERY === 0) snaps.push(snapOf(g));
  }
  return { g, n: i, hashes: hashes.subarray(0, i * 2), snaps };
}

export function record(sc) {
  const opts = optsOf(sc), opts0 = JSON.parse(JSON.stringify(opts)), s = { k: 0, h0: 0 }, rec = {}; let started = false;       // opts0: as the Game was built (a test drop turns offers off on its first tick)
  const r = play(sc, opts, sc.ticks, (g, i) => { if (!started) { started = true; const d = sc.kind === 'ride' ? testDropPoint(g) : null; s.h0 = d ? d.heading : g.p.face || 0; s.st0 = streamsOf(g); }
    const c = sc.rider(g, s); s.k++; if (c && c.mx !== undefined) return c; return quantise(c, rec); }, sc.full ? g => g.over || g.won : null);
  const g = r.g, raw = g.replayRaw(), packed = packReplay(raw);
  const runs = []; for (let i = 0; i < raw.runs.length; i += 6) runs.push(Array.from(raw.runs.slice(i, i + 6)));
  return { format: 'ds-golden-1', name: sc.name, why: sc.why, kind: sc.kind, build: BUILD_VERSION, seed: sc.seed, opts: opts0, ticks: r.n, snapEvery: SNAP_EVERY,
    tape: { fields: ['count', 'mx', 'mz', 'yaw', 'buttons', 'menu'], runs }, replay: packed,
    hashes: Buffer.from(r.hashes.buffer, r.hashes.byteOffset, r.hashes.byteLength).toString('base64'), snaps: r.snaps, final: snapOf(g), facts: Object.assign(factsOf(r.snaps, g), { streamsMoved: Object.keys(s.st0).filter(k => s.st0[k] !== streamsOf(g)[k]), summons: g.field.monsters.filter(Boolean).map(m => m.id) }) };
}
const streamsOf = g => ({ spawn: g.streams.spawn.s, loot: g.streams.loot.s, combat: g.streams.combat.s, cosmetic: g.streams.cosmetic.s });       // the four random streams the state hash reads
function factsOf(snaps, g) {
  let grinds = 0, verts = 0, bails = 0, airs = 0; for (let i = 1; i < snaps.length; i++) { const a = snaps[i - 1], b = snaps[i]; if (b.grind && !a.grind) grinds++; if (b.vert && !a.vert) verts++; if (b.bail && !a.bail) bails++; if (!b.grounded && a.grounded) airs++; }
  let maxFlow = 1, maxSp = 0, maxEn = 0, dist = 0; for (let i = 0; i < snaps.length; i++) { const q = snaps[i]; maxFlow = Math.max(maxFlow, q.flow); maxSp = Math.max(maxSp, q.speed); maxEn = Math.max(maxEn, q.enemies); if (i) dist += Math.sqrt((q.x - snaps[i - 1].x) ** 2 + (q.z - snaps[i - 1].z) ** 2); }
  return { airs10: airs, grinds10: grinds, verts10: verts, bails10: bails, maxFlow, maxSpeed: +maxSp.toFixed(2), maxEnemies: maxEn, distance: Math.round(dist), score: g.score(), score2: g.score2 || 0, kills: g.kills, level: g.level, over: !!g.over, won: !!g.won, minutes: +(g.tickN / 3600).toFixed(2), note: 'counted from the 10-tick snapshots, for reading only' };
}

// replays a golden file from its tape alone and compares; null when it all matches
export function checkFile(gold) {
  const runs = decodeRuns(fromBase64(gold.replay.tape.data)), flat = []; for (const q of gold.tape.runs) flat.push(...q);
  if (runs.length !== flat.length || runs.some((v, i) => v !== flat[i])) return 'the packed tape and the plain runs differ';
  const tape = []; for (const q of gold.tape.runs) for (let k = 0; k < q[0]; k++) tape.push({ mx: q[1], mz: q[2], yaw: q[3], buttons: q[4], menu: q[5] });
  if (tape.length !== gold.ticks) return 'tape has ' + tape.length + ' records for ' + gold.ticks + ' ticks';
  const sc = { seed: gold.seed }, r = play(sc, JSON.parse(JSON.stringify(gold.opts)), gold.ticks, (g, i) => Object.assign({}, tape[i]));
  const want = Buffer.from(gold.hashes, 'base64');
  for (let i = 0; i < gold.ticks; i++) if (r.hashes[i * 2] !== want.readUInt32LE(i * 8) || r.hashes[i * 2 + 1] !== want.readUInt32LE(i * 8 + 4)) return 'tick ' + i + ': state hash differs (snapshot ' + Math.floor(i / SNAP_EVERY) + ')';
  for (let k = 0; k < gold.snaps.length; k++) { const a = JSON.stringify(gold.snaps[k]), b = JSON.stringify(r.snaps[k]); if (a !== b) return 'snapshot ' + k + ' differs: want ' + a + ' got ' + b; }
  if (JSON.stringify(snapOf(r.g)) !== JSON.stringify(gold.final)) return 'final state differs';
  if (hashHex(r.g) !== gold.replay.hash) return 'final hash differs from the replay record';
  return null;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [mode, a, b] = process.argv.slice(2);
  if (mode === '--list') for (const s of SCENES) console.log(s.name.padEnd(24), s.kind.padEnd(5), String(s.ticks).padStart(6), s.why);
  else if (mode === '--record') { const sc = SCENES.find(s => s.name === a); if (!sc) { console.log('no scene', a); process.exit(2); } const t0 = Date.now(), gold = record(sc); writeFileSync((b || '.') + '/' + sc.name + '.json', JSON.stringify(gold)); console.log(JSON.stringify({ name: sc.name, ticks: gold.ticks, ms: Date.now() - t0, facts: gold.facts })); }
  else if (mode === '--check') { const gold = JSON.parse(readFileSync(a, 'utf8')), t0 = Date.now(), d = checkFile(gold); console.log((d ? 'DIFF  ' : 'MATCH ') + gold.name + ' ' + gold.ticks + ' ticks ' + (Date.now() - t0) + ' ms' + (d ? ' ' + d : '')); process.exit(d ? 1 : 0); }
  else { console.log('usage: --list | --record <scene> <dir> | --check <file>'); process.exit(2); }
}
