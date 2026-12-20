// The sky arena and the Last Hand (Bible RUN-23, RUN-27, RUN-32, BOSS-05). On Hard the night's boss is not the end: the last Mouth opens where it fell,
// and riding into it lets the duelist out onto the Fifth Seat (data/parks/desert-sky.js), a closed skate arena held high over the map. The land stays
// below as the backdrop and is never reached: while the arena is up it is the only ground (sim/terrain.js setSky), with sky past its deck.
// - The ring of half pipes has no gap and an invisible wall over its coping (o.wall): an air out is turned back in, the rider never leaves. Falling out
//   (only where the Last Hand has taken the rim away): a card catches the duelist and deals them back where they last stood, inside a second. It costs the
//   open combo and nothing else.
// - The great boss stands whole (the Stone Arbiter, b-ds-arbiter), sealed: it takes a tenth of all damage. Each of the three seal stations is one ask:
//   a trick held inside its lit ring (in the air, on a rail or in a manual). A broken seal opens the boss for 10 s at full damage, then it seals again
//   with one seal fewer; with none left it stays open. No seal broken by 5:00 and the Toll Shades come.
// - A run that carries a Court god (sim/court-fight.js) meets the god here in its place.
// - When it falls the run is won and banked. A gate stands in the middle: hold {use} on it for one bar to wake the Last Hand, or ride onto the card
//   at the rim to go home with the win.
// - The Last Hand: the first wave two bars after the wake, then one every 30 s on a bar line, each 15% larger and 22% tougher; an elite from wave 4.
//   From 6:00 a Toll Shade steps out of the gate every 20 s, no cap. From 10:00 a section of the rim falls away every 15 s; at 12:00 nothing is left.
// Simplest readings taken where the Bible is open: the arena is laid in the sky over the place the night's boss fell (the view lowers the land 400 m);
// the arena's floor is a flat disc ringed by one closed half pipe, in the skate places' own pieces; the "piece of the great boss" every fifth wave is three elites.
import SPEC, { SKY_FLOOR, SKY_R, SKY_FLOOR_R, SKY_SEALS, SKY_CARD } from '../data/parks/desert-sky.js';
import { makePlaceFrom, setPlace, placeExact, placePieces, placeSurface, MODE_SIM, MODE_VIEW } from '../gen/world/places.js';
import { cosA, sinA } from '../gen/open/terrain.js';
import { MAP_SHAPES } from '../data/shapes/index.js';
import { setSky, skyOn, heightAt } from './terrain.js';
import { pow, atan2, length2 } from './dmath.js';
import { beatOf, BEAT } from './beat.js';
import { spawnEnemy } from './enemies.js';
import { pickKind } from './spawner.js';
import { seatFace, seatStart, seatTick, seatEnd } from './fifthSeat.js';
import { startBoss } from './specials.js';
import { startGodFight } from './court-fight.js';
import { emptyWorld } from './world.js';
import { startShades, addShade } from './stages.js';
import { newCombo } from './ride.js';
import { bossGold } from './econ.js';

export const SKY = { deck: 24, void: -60, catchBelow: 7, mouthR: 4, sealR: 5, sealHold: 0.8, openSec: 10, sealK: 0.1, shadesAt: 300, bossHp: 1.6, gateR: 4, cardR: 3,
  wave: { every: 30, first: 12, grow: 1.15, hp: 1.22, eliteFrom: 4, pieceEvery: 5, ring: [5, 11] }, shadeAt: 360, shadeEvery: 20, fallAt: 600, fallEvery: 15, sectors: 8, endAt: 720 };

// the run goes up to the sky: Hard runs only (RUN-23)
export const skyFor = g => g.mode === 'run' && g.difficulty === 'hard';
// the night's boss fell on Hard: the last Mouth opens beside it (it is ridden into, like every Mouth)
export function skyArm(g, x, z) {
  if (g.sky) return false;
  // The reveal normally lasts four bars. Keep the downbeat in reach
  // when the boss fell close to a fast rider. No delay on actual entry.
  const m=length2(g.p.x-x,g.p.z-z), t=8*60/Math.max(60,beatOf(g).bpm);
  const down=Math.min(t, Math.max(.28, (m-29)/Math.max(18,Math.abs(g.p.ride && g.p.ride.speed || 0))));
  g.sky = { down78:down, state:'mouth', x, z, at78:g.t, y78:heightAt(x,z), yaw78:atan2(g.p.x-x,g.p.z-z) };
  g.event('banner', 'The last Mouth opens. Ride in. The great boss waits in the sky.'); g.emit('skymouth', x, z);
  return true;
}
// the arena's place, not yet laid anywhere: a run that can reach the sky makes it at its start (initRun, behind the run's opening), so the entry only lays it (the pipe ring's
// sweep is the dear part); the same place wherever it is laid
export const skyTemplate = () => makePlaceFrom(SPEC, { shapeOf: id => MAP_SHAPES.desert[id] || null });
// the arena laid over (cx, cz) (T: a place made ahead by skyTemplate, used once; else one made now); the view lays its own copy ahead of time while the last Mouth is open
// (view/skyview.js), so it is the same place
export const skyPlace = (cx, cz, T) => setPlace(T || skyTemplate(), cx, cz, 0, SKY.deck);
// which eighth of the disc (0..7, counted from +u toward +v) a direction from the middle falls in, without an angle
function octant(u, v) { const au = u < 0 ? -u : u, av = v < 0 ? -v : v, half = au >= av ? 0 : 1; if (u >= 0 && v >= 0) return half; if (u < 0 && v >= 0) return 3 - half; if (u < 0) return 4 + half; return 7 - half; }
export function heightFn(S) {
  const P = S.P, R2 = SKY_R * SKY_R, V = SKY.void;
  return (x, z, lens) => {
    const u = x - S.cx, v = z - S.cz, r2 = u * u + v * v; if (r2 > R2) return V;
    if (S.fallen && r2 > 64 && S.fallen.has(octant(u, v))) return V;       // the rim taken back, a section at a time
    // The coping has a 30 m return fence for the board. The camera sees
    // the actual lip and deck there. Keep solid pillar collision in the core.
    const rim = lens && r2 >= SKY_FLOOR_R * SKY_FLOOR_R;
    const h = placeExact(P, x, z, rim ? MODE_VIEW : MODE_SIM); return h === h ? h : V;
  };
}
// the band's bar count: the beat clock's when it runs (opts.beat, sim/beat.js), else the same tempo counted from the run clock
const barsNow = g => { const B = beatOf(g); return B.n > 0 ? B.pos / (BEAT.sub * 4) : g.t * B.bpm / 240; };
const near = (p, x, z, r) => { const dx = p.x - x, dz = p.z - z; return dx * dx + dz * dz < r * r; };

export function enterSky(g) {
  const S = g.sky; if (!S || S.state !== 'mouth') return false;
  S.cx = Math.round(S.x); S.cz = Math.round(S.z); S.qx = Math.floor(S.cx / 256); S.qz = Math.floor(S.cz / 256);
  S.P = skyPlace(S.cx, S.cz, g.skyT); g.skyT = null;
  S.fn = heightFn(S); setSky(S.fn);
  // the arena's grind lines (the ring's coping all the way round, the rails between the pillars) and its vert lines, for the ride (sim/rails.js)
  const PC = placePieces(S.P), L = PC.coping.map(q => [q[0], q[1], q[2], q[3], q[4], q[5], 'coping']).concat(PC.rails);
  L.kickers = []; L.quarters = PC.quarters.slice(); L.seals = []; L.pipes = []; S.rails = L;
  // its ground as the ride reads a park's (sim/ride.js parksOf): the pipe's arc, its lip, and the invisible wall over the coping that turns an air out back in
  S.parks = { sky: true, surface: (x, z) => { const o = placeSurface(S.P, x, z); return o && o.kind === 'skirt' ? null : o; } };
  // the land is left below: its things, its props and its crowd stay there
  const p = g.p, k = g.pick; for (let i = 0; i < k.max; i++) if (k.alive[i]) { k.x[i] = p.x; k.y[i] = p.y; k.z[i] = p.z; }
  S.landCol = g.colliders; g.colliders = null; g.world = emptyWorld(); g.chests = []; g.en.alive.fill(0); g.shades = []; g.shadeOn = false;
  for (const o of g.sp) o.alive = false; g.sp = g.sp.filter(o => o.alive); g.circle = null; g.altar = null; g.ot2 = null; if (g.horde) g.horde.on = false; g.door = null;
  const W = (u, v) => [S.cx + u, S.cz + v];
  [p.x, p.z] = W(SKY_CARD.u, SKY_CARD.v); p.y = heightAt(p.x, p.z); p.vx = p.vz = p.vy = 0; p.grounded = true; S.safe = { x: p.x, z: p.z }; S.card = { x: p.x, z: p.z };
  S.seals = SKY_SEALS.map(q => { const [x, z] = W(q.u, q.v); return { x, z, y: heightAt(x, z), ask: q.ask, hold: 0, done: false, live: false, lastX: x, lastZ: z }; });
  S.gate = { x: S.cx, z: S.cz, hold: 0 }; S.state = 'fight'; S.t = 0; S.open = 0; S.broken = 0; S.falls = 0; S.cardArmed = false;
  // the boss: a Court god when the run carries one (a test's opts.court, or a way in done in this run, src/sim/court-ways.js UNLOCK-15), else the map's great boss whole (BOSS-06)
  const god = (g.opts && g.opts.court) || (g.courtWay && g.courtWay.god);
  if (god) {
    g.court = { god, state: 'gate', x: S.cx, z: S.cz + 14, y: heightAt(S.cx, S.cz + 14), act: 0 }; startGodFight(g); S.boss = g.court.sp;
  } else {
    const G = g.stageSpec.gate; g.boss = { state: 'idle', early: false, phase: 1 };
    const k=seatFace(g);
    // Full runs keep their established health curve. The fight sheet's
    // tiered health is available on the opt-in fight cards.
    startBoss(g, false, Object.assign({}, G, { id: 'arbiter', name: k ? k.name : 'The Stone Arbiter', hp: G.hp * (k && g.opts.practice78===4 ? k.hp : SKY.bossHp) }));
    const sp = g.sp[g.sp.length - 1]; sp.x = S.cx; sp.z = S.cz + 16; sp.y = heightAt(sp.x, sp.z); if (sp.px !== undefined) { sp.px = sp.x; sp.pz = sp.z; sp.py = sp.y; } S.boss = sp;
    if (k) seatStart(g,S,k);
    g.event('bosscard', sp.name);
  }
  S.boss.sealK = SKY.sealK;
  g.event('banner', 'The Fifth Seat. ' + S.boss.name + ' stands sealed: break a seal by riding its ring.'); g.emit('skyenter', S.cx, S.cz);
  return true;
}

// the stage machine hands the tick here while the sky arena is up (true: the sky owns this tick)
export function skyTick(g, dt) {
  const S = g.sky; if (!S) return false;
  const p = g.p;
  if (S.state === 'mouth') { g.stagePrompt = 'Ride into the last Mouth.'; if (near(p, S.x, S.z, SKY.mouthR)) enterSky(g); return false; }
  if (!skyOn()) setSky(S.fn);       // the terrain is one global: put the arena back if another game changed it
  g.stagePrompt = '';
  catchFall(g, S);
  for (let i = 0; i < g.en.max; i++) if (g.en.alive[i] && g.en.y[i] < SKY.deck + SKY_FLOOR - SKY.catchBelow) g.en.alive[i] = 0;       // an enemy knocked off the edge falls into the sky
  if (S.state === 'fight') fightTick(g, S, dt);
  else if (S.state === 'won') wonTick(g, S, dt);
  else if (S.state === 'waves') wavesTick(g, S, dt);
  return true;
}
function catchFall(g, S) {
  const p = g.p;
  if (p.grounded && p.y > SKY.deck + SKY_FLOOR - 1) { const u = p.x - S.cx, v = p.z - S.cz; if (u * u + v * v < (SKY_FLOOR_R - 2) * (SKY_FLOOR_R - 2)) { S.safe.x = p.x; S.safe.z = p.z; } }
  if (p.y >= SKY.deck + SKY_FLOOR - SKY.catchBelow) return;
  if (S.fn(S.safe.x, S.safe.z) <= SKY.void) { S.safe.x = S.cx; S.safe.z = S.cz - 6; }       // where they stood has fallen away: the card deals them back by the gate
  p.x = S.safe.x; p.z = S.safe.z; p.y = heightAt(p.x, p.z) + 0.5; p.vx = p.vz = p.vy = 0; S.falls++;
  if (p.ride) { p.ride.combo = newCombo(); p.ride.speed = 0; p.ride.grind = null; }       // it costs the open combo, nothing else
  g.event('banner', 'A card catches you.'); g.emit('skycatch', p.x, p.z);
}
const tricking = p => !(p.ride && p.ride.bailT > 0) && (!p.grounded || !!(p.ride && (p.ride.grind || p.ride.manual)));
// A fast card crosses the whole 10 m disc in less than the original 0.8 s
// hold. Count an uninterrupted 8 m trick equally. Each step needs two
// valid samples and a plausible speed, so a teleport cannot pop a seal.
// The west inlay continues up the pipe to the 60 m coping and back.
export function sealStep(s, p, dt, pipe) {
  const x = pipe ? Math.max(s.x - 10, Math.min(p.x, s.x)) : s.x;
  const inside = near(p, x, s.z, SKY.sealR) && tricking(p);
  if (inside) {
    const step = s.live ? length2(p.x - s.lastX, p.z - s.lastZ) : 0;
    s.hold += step > dt * 64 ? dt : Math.max(dt, step * (SKY.sealHold / 8));
    s.lastX = p.x; s.lastZ = p.z;
  } else s.hold = Math.max(0, s.hold - dt);
  s.live = inside;
}
function fightTick(g, S, dt) {
  const p = g.p, B = S.boss; S.t += dt;
  if (S.open > 0) { S.open -= dt; if (S.open <= 0) { S.open = 0; if (S.broken < S.seals.length && B.alive) { B.sealK = SKY.sealK; g.event('banner', B.name + ' seals again. ' + (S.seals.length - S.broken) + ' seals left.'); g.emit('skyseal', 1); } } }
  else for (const s of S.seals) {
    if (s.done) continue;
    sealStep(s, p, dt, s === S.seals[0]);
    if (s.hold >= SKY.sealHold) { s.done = true; S.broken++; B.sealK = 1; for (const t of S.seals) { t.live = false; if (!t.done) t.hold = 0; } S.open = S.broken >= S.seals.length ? 0 : SKY.openSec; g.event('banner', 'A seal breaks. ' + B.name + ' is open.'); g.emit('skyseal', 0, s.x, s.z); break; }
  }
  if (S.duel78) seatTick(g,S,dt);
  if (!S.broken && !g.shadeOn && S.t >= SKY.shadesAt) startShades(g);       // it cannot be waited out
  const godWon = g.court && g.court.state === 'won';
  if ((g.gateDown && g.gateDown === B) || godWon || !B.alive) { g.gateDown = null; skyWon(g, S); }
}
function skyWon(g, S) {
  if (S.duel78) seatEnd(g,S);
  S.state = 'won'; S.wonAt = g.t; g.won = true; g.bossKilled = true; g.bossAt = g.t; bossGold(g, true); g.roleKills.gate++;
  g.en.alive.fill(0); g.shades = []; g.shadeOn = false; for (const o of g.sp) o.alive = false;
  g.event('banner', 'The great boss falls. You win. Hold {use} on the middle gate to wake the Last Hand, or ride onto your card to go home.'); g.emit('gatedown', 9);
}
function wonTick(g, S, dt) {
  const p = g.p, cmd = g._cmd, bars = barsNow(g);
  if (!near(p, S.card.x, S.card.z, SKY.cardR + 5)) S.cardArmed = true;
  if (S.cardArmed && near(p, S.card.x, S.card.z, SKY.cardR)) { g.event('banner', 'Home with the win.'); g.endRun(); return; }
  if (near(p, S.gate.x, S.gate.z, SKY.gateR)) {
    g.stagePrompt = 'Hold {use} for one bar: wake the Last Hand';
    if (cmd && (cmd.use || cmd.hold)) { if (!S.gate.hold) S.gate.hold = bars; if (bars - S.gate.hold >= 1) startWaves(g, S); } else S.gate.hold = 0;
  } else S.gate.hold = 0;
}
function startWaves(g, S) {
  S.state = 'waves'; g.lastHand = { t: 0, n: 0, nextBar: Math.floor(barsNow(g)) + 2, shadeT: SKY.shadeAt, fallT: SKY.fallAt };
  S.fallen = new Set(); S.fallOrder = [0, 4, 2, 6, 1, 5, 3, 7].map(k => (k + (g.seed | 0)) & 7);
  g.event('banner', 'The Last Hand wakes. Hold on as long as you can.'); g.emit('lasthand', 0);
}
function wavesTick(g, S, dt) {
  const L = g.lastHand, B = beatOf(g), nowBar = Math.floor(barsNow(g)); L.t += dt;
  if (nowBar >= L.nextBar) { wave(g, S, ++L.n); L.nextBar = nowBar + Math.max(1, Math.round(SKY.wave.every * B.bpm / 60 / 4)); }       // on a bar line, about every 30 s
  if (L.t >= L.shadeT) { L.shadeT += SKY.shadeEvery; addShade(g, 1e9); const s = g.shades[g.shades.length - 1]; if (s) { s.x = s.px = S.gate.x; s.z = s.pz = S.gate.z; } }       // the unkillables step out of the gate
  while (L.t >= L.fallT && S.fallen.size < SKY.sectors) { L.fallT += SKY.fallEvery; S.fallen.add(S.fallOrder[S.fallen.size]); g.event('banner', 'The rim falls away.'); g.emit('skyfall', S.fallen.size); }
  if (L.t >= SKY.endAt && !g.over) { g.event('banner', 'Nothing is left to ride.'); g.hurtPlayer(g.p.maxHp * 100, true, 'The sky', 4); }
}
function wave(g, S, n) {
  const W = SKY.wave, count = Math.round(W.first * pow(W.grow, n - 1)), keep = g.hpMul; g.hpMul *= pow(W.hp, n - 1);       // the one place the swarm toughens (RUN-32)
  const te = Math.min(479, 300 + n * 20); let a = (g.seed | 0) * 0.37 + n;
  const put = kind => { a += 2.39996; const r = W.ring[0] + ((a * 7) % 1 + 1) % 1 * (W.ring[1] - W.ring[0]); return spawnEnemy(g, kind, { x: S.gate.x + cosA(a) * r, z: S.gate.z + sinA(a) * r }); };
  for (let k = 0; k < count; k++) put(pickKind(g, te));
  if (n >= W.eliteFrom) put('golem');
  if (n % W.pieceEvery === 0) for (let k = 0; k < 3; k++) put('golem');
  g.hpMul = keep; g.event('banner', 'Wave ' + n + '.'); g.emit('skywave', n);
}
// the rails of the arena for sim/rails.js: one list in the arena's own 256 m cell, nothing anywhere else
const NONE = Object.assign([], { kickers: [], quarters: [], seals: [], pipes: [] });
export const skyRails = (g, qx, qz) => (qx === g.sky.qx && qz === g.sky.qz ? g.sky.rails : NONE);
export const skyUp = g => !!(g.sky && g.sky.state !== 'mouth' && g.sky.rails);
