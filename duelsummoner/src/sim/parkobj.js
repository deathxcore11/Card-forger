// Park objectives and pickups in the run (DECIDED 2 Dec: park-design/park-objectives-pickups-1202.md). Each park's objective zones and pickups come from its marks
// (src/sim/parkobjformat.js reads them). A zone counts only what happens inside its radius, its progress runs 0 to 1 (a boon goal keeps counting past 1: each extra lap lifts
// the three boons a tier, up to two), and it fires once: the sign's reward, then it stays done for the run. Pickups are placed objects taken by riding through them.
// Nothing here runs until the rider first enters a park that has an objective or a pickup: a map without them makes no state, no event and no random roll (the goldens hold).
// Live in every run and test drop; a park ridden from the level editor counts only with its Mechanics switch on (opts.test.mechanics), as the decided spec says.
// The state, g.pobj: { ev, parks: { key: park }, cur, hoop, queue, cleared, shards, keepsakes }. Events for the view and the sound (src/view/parkObjView.js, the sound director):
//   parkin (x, z, 1 | 0, key)  in or out of an objective park     zonefill (q 1..4, 0, 0, sign)  a zone's ring fills a quarter     objlit (x, z, i, key)  a boon goal met (it keeps counting)
//   objdone (i, 0, 0, { key, sign })  a zone fired                 parkpick (x, z, n, kind)  a token, hoop, shard, hourglass or keepsake taken (the coin stays pickup (1))
//   parkclear (x, z, 0, key)  a park cleared                       parktime (secs, 0, 0, key)  a timed park's clock ran out
import { placeSpec, toLocal, toWorld } from '../gen/world/places.js';
import { parkObjectives, insideZone, pickupLocalY } from './parkobjformat.js';
import { rideArcs } from './ridearcs.js';
import { SIGNS, PARKOBJ, RIDER_MID } from '../data/parkobj.js';
import { RIDE, FLOW, flowOf, comboValue, lineMul } from './ride.js';
import { ITEMS } from '../data/items.js';
import { rollItemTier, itemPool } from './field.js';
import { parkBoon } from './world.js';
import { payGold, purse } from './econ.js';
import { STAKES, stakesOf } from './stakes.js';
import { drawPickups } from './weapons.js';
import { zoneFill, zoneBailKeep, fullMoon, flowTop } from './items4.js';
import { PICK_COIN } from './combat.js';
import { spawnEnemy } from './enemies.js';
import { atan2, cos, sin } from './dmath.js';
import { wakeAltar } from './duel.js';
import { hazardsOf, marksState, dangerTick, checkTick, chestTick, gapTick, sweptNear } from './parkmarks.js';
import { openChest } from './field.js';
import { altarWord } from '../data/unlockFeats.js';
import { foesState, foesEnter, foesLeave, foesTick } from './parkfoes.js';

const TAU = 6.283185307179586, PI = 3.141592653589793, TIERS = ['common', 'rare', 'epic', 'legendary'];
const wrapA = a => { while (a > PI) a -= TAU; while (a < -PI) a += TAU; return a; };
// a park's objectives, read once per marks list (the spec is data: never changed here)
const CACHE = new WeakMap();
export function objectivesOf(P) {
  const sp = P && P.type === 'place' ? placeSpec(P.kind) : null, M = sp && Array.isArray(sp.marks) ? sp.marks : null;
  const hz = P && P.type === 'place' ? hazardsOf(P).length : 0; if ((!M || !M.length) && !hz) return null;
  const key = M || P.parts, C = CACHE.get(key); if (C && C.hz === hz) return C.out;
  const PO = M && M.length ? parkObjectives(sp) : { zones: [], pickups: [], secs: null, altar: null, chests: [], checks: [], gaps: [], foes: [], ezones: [], camps: [], meets: [] };
  const out = PO.zones.length || PO.pickups.length || PO.chests.length || PO.checks.length || PO.gaps.length || PO.foes.length || PO.ezones.length || PO.camps.length || PO.meets.length || hz ? PO : null; CACHE.set(key, { hz, out }); return out;
}
export const parkKey = P => String(P.parkId || P.id || P.kind);
export const pobjLive = g => { const T = g.opts && g.opts.test; return !(T && T.sandbox && !T.mechanics); };
const parksOf = g => g.map && g.map.world && g.map.world.parks;
// the objective park the rider stands in (pad: metres past its edge still counted as in)
function parkAt(g, x, z, pad) {
  const PK = parksOf(g); if (!PK || !PK.near) return null;
  for (const P of PK.near(x, z, 0)) { if (P.type !== 'place' || !objectivesOf(P)) continue; const L = toLocal(P, x, z); if (Math.abs(L[0]) <= P.A + pad && Math.abs(L[1]) <= P.B + pad) return P; }
  return null;
}
// ---- the park's own state, made on its first visit ----
function setupPark(g, S, P) {
  const PO = objectivesOf(P), key = parkKey(P), mapId = (g.opts && g.opts.map) || 'map', meta = (g.opts && g.opts.meta) || {}, oldShards = new Set(meta.shards || []), oldKeep = new Set(meta.keepsakes || []);
  const zones = PO.zones.map(Z => { const c = zoneCentre(P, Z), w = toWorld(P, Z.u, Z.v); return { id: Z.id, i: Z.i, sign: Z.sign, kind: Z.goal.kind, n: Z.goal.n, gap: Z.goal.gap || null, r: Z.r, u: Z.u, v: Z.v, x: w[0], z: w[1], reset: Z.reset, cu: c[0], cv: c[1],
    prog: 0, q: 0, lit: false, done: false, in: false, a: 0, prev: null, t: 0, k: 0, best: 0, live: 0, pend: false, g0: 1, g1: 0, lat: 0, gin: false, wake: 0 }; });
  const N = PO.pickups.length, pickups = pickupsOf(P).map(k => Object.assign(k, { sid: mapId + ':' + key + ':' + k.id, visit: false, fly: -1 }));
  for (const k of pickups) k.taken = (k.item === 'shard' && oldShards.has(k.sid)) || (k.item === 'keepsake' && oldKeep.has(k.sid));
  const tokens = pickups.filter(k => k.item === 'token').length, sh = pickups.filter(k => k.item === 'shard');
  const MS = marksState(P, PO), FS = foesState(P, PO), PS = { chests: MS.chests, checks: MS.checks, gaps: MS.gaps, foes: FS.foes, ezones: FS.ezones, camps: FS.camps, meets: FS.meets, key, name: P.name || key, x: P.x, z: P.z, A: P.A, B: P.B, zones, pickups, tokens, left: tokens, cleared: false, visits: 0, secs: PO.secs || null, clock: PO.secs || 0, shardsHad: sh.filter(k => k.taken).length, n: N };
  if (PO.altar) { const w = toWorld(P, PO.altar.u, PO.altar.v); PS.altar = { x: w[0], z: w[1], who: PO.altar.who, woke: false }; }
  S.parks[key] = PS; return PS;
}
// a park's pickups where they stand in the world: { id, item, x, y (its middle), z, n (a hoop's facing, a unit vector) }; the view draws a park not yet visited from the same list
export function pickupsOf(P) {
  const PO = objectivesOf(P); if (!PO) return []; let arcs = null;
  return PO.pickups.map(q => { const w = toWorld(P, q.u, q.v), y = P.hc + pickupLocalY(q, P), k = { id: q.id, item: q.item, u: q.u, v: q.v, x: w[0], y, z: w[1], n: [0, 0, 1], taken: false, fly: -1 }; if (q.item === 'letter') { k.ch = q.ch; k.order = q.order; }
    if (q.item === 'hoop') { if (q.face !== null) { const f = q.face * PI / 180, du = cos(f), dv = sin(f); k.n = [du * P.c - dv * P.s, 0, du * P.s + dv * P.c]; } else { arcs = arcs || rideArcs(P); k.n = hoopNormal(P, q, y - P.hc, arcs); } }
    return k; });
}
// the middle a lap is counted round: the rails inside the zone (laps), the bowl inside it (pump), else the zone's own centre
function zoneCentre(P, Z) {
  let su = 0, sv = 0, n = 0;
  if (Z.goal.kind === 'laps') { for (const R of P.rails || []) { const mu = (R.a[0] + R.b[0]) / 2, mv = (R.a[2] + R.b[2]) / 2; if (insideZone(Z, P, mu, mv)) { su += mu; sv += mv; n++; } } }
  if (Z.goal.kind === 'pump') { for (const p of P.parts || []) if (p.C) for (const C of p.C) if (insideZone(Z, P, C[0], C[1])) { const w = C[2] * C[2]; su += C[0] * w; sv += C[1] * w; n += w; } }
  return n ? [su / n, sv / n] : [Z.u, Z.v];
}
// a hoop with no face given stands square to the ride line nearest it (a hoop over a lip lies flat, square to the climb)
function hoopNormal(P, q, ly, arcs) {
  let best = null, bd = 1e9; for (const A of arcs) for (let i = 1; i < A.pts.length; i++) { const a = A.pts[i - 1], b = A.pts[i], mx = (a[0] + b[0]) / 2 - q.u, my = (a[1] + b[1]) / 2 - ly, mz = (a[2] + b[2]) / 2 - q.v, d = mx * mx + my * my + mz * mz; if (d < bd) { bd = d; best = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; } }
  if (!best || bd > 36) return [-P.s, 0, P.c];       // nothing near: square to the park's own north
  const L = Math.sqrt(best[0] * best[0] + best[1] * best[1] + best[2] * best[2]) || 1, du = best[0] / L, dy = best[1] / L, dv = best[2] / L; return [du * P.c - dv * P.s, dy, du * P.s + dv * P.c];
}
function newState(g) { return { safe: [], safeT: 0, onDanger: false, check: null, gapDone: null, ev: g.evHead, parks: {}, cur: null, hoop: { t: -9, n: 0 }, queue: [], cleared: [], shards: [], keepsakes: [], unlocks: [], ezones: null, px: g.p.x, py: g.p.y, pz: g.p.z, air: 0, wasAir: false }; }

// ---- the tick (src/sim/game.js, after the world) ----
export function parkObjTick(g, dt) {
  if (!pobjLive(g) || !g.p) return;
  const S0 = g.pobj, p = g.p, P = parkAt(g, p.x, p.z, S0 && S0.cur ? 2 : 0);
  if (!S0 && !P) return;
  const S = S0 || (g.pobj = newState(g)), r = p.ride && p.ride.on ? p.ride : null;
  const E = readEvents(g, S);
  // in and out of a park
  const key = P ? parkKey(P) : null;
  if (key !== S.cur) { if (S.cur) leavePark(g, S, S.parks[S.cur]); S.cur = key; if (P) enterPark(g, S, S.parks[key] || setupPark(g, S, P), P); }
  const PS = key ? S.parks[key] : null;
  if (PS && P) { dangerTick(g, S, PS, P, dt); const a0 = [S.px, S.py + RIDER_MID, S.pz], b0 = [p.x, p.y + RIDER_MID, p.z]; checkTick(g, S, PS, P, a0, b0); chestTick(g, S, PS, P, a0, b0); gapTick(g, S, PS, P, r); foesTick(g, S, PS, P, dt); zonesTick(g, S, PS, P, r, dt, E); pickupsTick(g, S, PS, P, dt); clockTick(g, S, PS, dt); }
  flyTick(g, S, dt);
  if (!g.offer && S.queue.length) openOffer(g, S.queue.shift());
  S.px = p.x; S.py = p.y; S.pz = p.z; S.wasAir = !p.grounded; S.air = r && !p.grounded ? Math.max(S.air || 0, r.airT || 0) : 0;       // (the air's length is read on the tick it lands, before this clears it)
}
// this tick's ride events, read from the event ring after the last tick's (reading moves nothing: the view's drain is its own)
function readEvents(g, S) {
  const E = { land: null, bail: false, lip: false, banked: [], kills: [] }, cap = g.evCap, from = Math.max(S.ev, g.evTail, g.evHead - cap);
  for (let k = from; k < g.evHead; k++) { const i = k & (cap - 1), t = g.evType[i];
    if (t === 'landing') E.land = g.evData[i]; else if (t === 'bail') E.bail = true; else if (t === 'lipair') E.lip = true; else if (t === 'banked') E.banked.push(+g.evData[i] || 0); else if (t === 'kill') E.kills.push([g.evB[i], g.evC[i]]); }
  S.ev = g.evHead; return E;
}
function enterPark(g, S, PS, P) {
  PS.visits++; PS.clock = PS.secs || 0; S.safe.length = 0; for (const c of PS.chests) { c.open = false; c.hint = false; } for (const Z of PS.zones) { Z.in = false; }
  g.emit('parkin', PS.x, PS.z, 1, PS.key); foesEnter(g, S, PS);
}
function leavePark(g, S, PS) {
  if (!PS) return;
  for (let i = 0; i < PS.zones.length; i++) { const Z = PS.zones[i]; if (Z.in) leaveZone(g, S, PS, Z, i); }
  if (PS.secs && !PS.cleared) restartVisit(g, PS);       // a timed park: what this visit took comes back with the clock
  g.emit('parkin', PS.x, PS.z, 0, PS.key); foesLeave(g, S);
}
// ---- zones ----
function zonesTick(g, S, PS, P, r, dt, E) {
  const p = g.p, L = toLocal(P, p.x, p.z), u = L[0], v = L[1], grounded = p.grounded, landed = !!E.land, clean = E.land === 'clean' || E.land === 'sloppy';
  for (let i = 0; i < PS.zones.length; i++) {
    const Z = PS.zones[i]; if (Z.done) continue;
    const ins = insideZone(Z, P, u, v);
    if (E.bail && ins && !Z.lit && Z.sign === 'boon') Z.bailed = true;       // (Full Moon Seal: a boon filled with no bail inside it comes a rarity higher)
    if (ins && !Z.in) { Z.in = true; Z.prev = null; }
    else if (!ins && Z.in) { leaveZone(g, S, PS, Z, i); if (Z.done) continue; }
    const open = !!(r && (r.grind || r.grindOwed || r.combo.n > 0 || !grounded));
    switch (Z.kind) {
      case 'laps': {       // round the rails' middle while grinding (or in the air between rails) in one open combo
        const turning = r && ins && (r.grind || (!grounded && open)); if (!open || E.bail) { Z.a = 0; Z.prev = null; }
        if (turning) { const a = atan2(v - Z.cv, u - Z.cu); if (Z.prev !== null) Z.a += wrapA(a - Z.prev); Z.prev = a; } else if (!open) Z.prev = null;
        setProg(g, Z, Math.abs(Z.a) / (TAU * Z.n)); break; }
      case 'grind': if (ins && r && r.grind) Z.t += dt; setProg(g, Z, Z.t / Z.n); break;
      case 'pump': {       // round the bowl's middle, never touching its deck
        const PK = parksOf(g), ps = PK && PK.surface ? PK.surface(p.x, p.z) : null, inBowl = ps && ps.P === P && (ps.kind === 'lip' || ps.kind === 'wall' || ps.kind === 'floor');
        if (E.bail || (grounded && ins && !inBowl) || !r) { Z.a = 0; Z.prev = null; }
        else if (ins && (inBowl || !grounded)) { const a = atan2(v - Z.cv, u - Z.cu); if (Z.prev !== null) Z.a += wrapA(a - Z.prev); Z.prev = a; }
        setProg(g, Z, Math.abs(Z.a) / (TAU * Z.n)); break; }
      case 'airs': if (ins && E.lip) Z.pend = true; if (landed) { if (ins && clean && (Z.pend || (S.air || 0) >= (RIDE.bigAirT || 0.75))) Z.k++; Z.pend = false; } setProg(g, Z, Z.k / Z.n); break;
      case 'gap': { const G = Z.gap; if (!G) break; const du = G.b[0] - G.a[0], dv = G.b[1] - G.a[1], D2 = du * du + dv * dv || 1, t = ((u - G.a[0]) * du + (v - G.a[1]) * dv) / D2, lat = Math.abs((u - G.a[0]) * dv - (v - G.a[1]) * du) / Math.sqrt(D2);
        if (!grounded && r) { if (!S.wasAir) { Z.g0 = t; Z.g1 = t; Z.lat = 0; Z.gin = false; } Z.g0 = Math.min(Z.g0, t); Z.g1 = Math.max(Z.g1, t); Z.lat = Math.max(Z.lat, lat); if (ins) Z.gin = true; }
        if (landed) { if (clean && (Z.gin || ins) && Z.lat <= 4 && ((Z.g0 <= 0.15 && Z.g1 >= 0.85))) setProg(g, Z, 1); Z.g0 = 1; Z.g1 = 0; Z.gin = false; } break; }
      case 'score': { if (ins) for (const b of E.banked) Z.best += b; if (E.bail) Z.best = Z.sign === 'boon' && g.v2 ? Math.round(Z.best * zoneBailKeep(g)) : 0; /* score adds up over many combos inside the ring; a bail empties it (Seal Wax keeps half a boon's) */ Z.live = ins && r ? Math.round(comboValue(r.combo) * lineMul(r)) : 0; setProg(g, Z, Z.best / Z.n); break; }
      case 'hold': if (ins) for (const [x, z] of E.kills) { const k = toLocal(P, x, z); if (insideZone(Z, P, k[0], k[1])) Z.k++; } setProg(g, Z, Z.k / Z.n); break;
      case 'survive': if (ins) { Z.t += dt; if (!g.opts.test && (Z.wake += dt) >= PARKOBJ.surviveEvery) { Z.wake = 0; wakeRing(g, P, Z); } } setProg(g, Z, Z.t / Z.n); break;
    }
    fireCheck(g, S, PS, Z, i, E);
  }
}
// progress, with a sound and a ring quarter each time it passes a quarter (a boon's extra laps fill the ring again, a tier at a time)
function setProg(g, Z, f) {
  if (!(f >= 0)) f = 0; if (Z.sign === 'boon' && g.v2) f *= zoneFill(g); Z.prog = f;       // Seal Chalk: boon zones fill faster
  const top = Z.sign === 'boon' ? 4 * (1 + PARKOBJ.boonLift) : 4, qq = Math.min(top, Math.floor(f * 4 + 1e-9));
  for (let k = Z.q + 1; k <= qq; k++) g.emit('zonefill', ((k - 1) % 4) + 1, 0, 0, SIGNS[Z.sign].sound);
  Z.q = qq;
}
function fireCheck(g, S, PS, Z, i, E) {
  if (Z.done) return;
  if (Z.sign === 'boon') { if (!Z.lit && Z.prog >= 1) { Z.lit = true; g.emit('objlit', Z.x, Z.z, i, PS.key); g.event('banner', 'The boon is yours. Keep going: each extra lap lifts it.'); }
    if (Z.lit && (Z.prog >= 1 + PARKOBJ.boonLift || E.bail)) fire(g, S, PS, Z, i); return; }
  if (Z.sign === 'pick3') { if (Z.prog >= 1) fire(g, S, PS, Z, i); return; }
  if (Z.prog >= 1) fire(g, S, PS, Z, i);
}
function leaveZone(g, S, PS, Z, i) {
  Z.in = false; Z.prev = null;
  if (Z.sign === 'boon' && Z.lit) { fire(g, S, PS, Z, i); return; }
  if (Z.sign === 'pick3' && Z.prog >= 1 / 3 - 1e-9) { fire(g, S, PS, Z, i); return; }
  if (Z.reset) { Z.prog = 0; Z.q = 0; Z.a = 0; Z.t = 0; Z.k = 0; Z.best = 0; Z.live = 0; Z.pend = false; Z.bailed = false; }
}
function wakeRing(g, P, Z) {       // survive: the ring wakes two hunters at its edge (the smallest version: the swarm's own tough kind, not the stage's elites)
  const R = Z.r > 0 ? Z.r : Math.min(P.A, P.B); for (let k = 0; k < 2; k++) { const a = g.rsp() * TAU, w = toWorld(P, Z.u + cos(a) * R, Z.v + sin(a) * R); spawnEnemy(g, 'hunter', { x: w[0], z: w[1] }); }
}
// ---- rewards ----
function fire(g, S, PS, Z, i) {
  if (Z.done) return; Z.done = true; Z.in = false; const p = g.p;
  g.emit('objdone', i, 0, 0, { key: PS.key, sign: Z.sign });
  switch (Z.sign) {
    case 'boon': S.queue.push({ type: 'boon', x: p.x, y: p.y, z: p.z, lift: Math.max(0, Math.min(PARKOBJ.boonLift, Math.floor(Z.prog + 1e-9) - 1)), moon: !!(g.v2 && fullMoon(g) && !Z.bailed) }); break;
    case 'pick3': S.queue.push({ type: 'pick', n: Math.max(1, Math.min(3, Math.floor(Z.prog * 3 + 1e-9))) }); break;
    case 'press': S.queue.push({ type: 'press' }); break;
    case 'wager': { const lo = STAKES.wager[0], hi = STAKES.wager[1], add = lo + Math.floor(g.rl() * (hi - lo + 1)); g.stakesAdd = (g.stakesAdd || 0) + add; g.wagersTaken = (g.wagersTaken | 0) + 1; g.stakes = stakesOf(g);
      const gold = g.big ? payGold(g, 'places', PARKOBJ.wagerGold) : purse(g, PARKOBJ.wagerGold); g.event('banner', 'Wager: ' + gold + ' Tribute now, Stakes +' + add + '% for the run.'); break; }
    case 'echo': g.bossEcho = (g.bossEcho | 0) + 1; g.event('banner', 'Boss echo: the next boss comes with its echo, and a second boss chest.'); break;
    case 'draw': { const n = drawPickups(g); let m = 0; for (const k of Object.keys(S.parks)) for (const q of S.parks[k].pickups) if (q.item === 'coin' && !q.taken && q.fly < 0) { q.fly = 0; m++; }
      g.event('banner', 'The Draw: ' + (n + m) + ' Tribute and crystals fly to you.'); break; }
  }
  parkCheck(g, S, PS);
}
function openOffer(g, q) {
  if (q.type === 'chest') { openChest(g, q.size === 'super' ? { kind: 'sealed', park: true } : { kind: 'park', free: true, park: true }); return; }       // a super chest pays like the game's sealed chest (the Elite table), a lesser like its free chest (the Chest table)
  if (q.type === 'boon') { parkBoon(g, q.x, q.y, q.z, q.lift, q.moon); return; }
  if (q.type === 'pick') {       // an item: step 1 one, step 2 a choice of two, step 3 a choice of three; each card's tier rolled like a chest's
    const ids = [], cards = []; for (let k = 0; k < q.n; k++) { let ti = TIERS.indexOf(rollItemTier(g, { kind: 'chest' })), pool = []; while (ti >= 0 && !(pool = itemPool(g, TIERS[ti]).filter(id => !ids.includes(id))).length) ti--;
      if (!pool.length) for (ti = 0; ti < 4 && !pool.length; ti++) pool = itemPool(g, TIERS[ti]).filter(id => !ids.includes(id)); if (!pool.length) break; const id = pool[Math.floor(g.rl() * pool.length)]; ids.push(id); cards.push({ id, kind: 'item', isNew: true, to: 1, rarity: ITEMS[id].rarity }); }
    if (!cards.length) { g.event('banner', 'Nothing left the park could give you.'); return; }
    g.offer = { type: 'item', cards, leave: true, source: { park: true } }; g.event('offer', null); return; }
  if (q.type === 'press') {       // a second copy of one item held (a unique item has no copy); the plate's tier is rolled, and the held items at or under it are pressed first
    const tier = TIERS.indexOf(rollItemTier(g, { kind: 'sealed' })), held = [...new Set(g.items || [])].filter(id => ITEMS[id] && !ITEMS[id].unique), under = held.filter(id => TIERS.indexOf(ITEMS[id].rarity) <= tier), from = (under.length ? under : held).slice(), pick = [];
    while (pick.length < 3 && from.length) pick.push(from.splice(Math.floor(g.rl() * from.length), 1)[0]);
    if (!pick.length) { const gold = g.big ? payGold(g, 'places', PARKOBJ.wagerGold) : purse(g, PARKOBJ.wagerGold); g.event('banner', 'The Press has nothing of yours to copy: ' + gold + ' Tribute instead.'); return; }
    g.offer = { type: 'item', cards: pick.map(id => ({ id, kind: 'item', isNew: false, to: (g.items.filter(x => x === id).length) + 1, rarity: ITEMS[id].rarity, press: true })), leave: true, source: { park: true } }; g.event('offer', null); }
}
// ---- pickups ----
function pickupsTick(g, S, PS, P, dt) {
  const p = g.p, a = [S.px, S.py + RIDER_MID, S.pz], b = [p.x, p.y + RIDER_MID, p.z], C = PARKOBJ.catch;
  for (const k of PS.pickups) { if (k.taken || k.fly >= 0) continue;
    if (k.item === 'hoop') { if (throughHoop(k, a, b)) take(g, S, PS, k); continue; }
    if (sweptNear(k, a, b) <= C) take(g, S, PS, k); }
}
function throughHoop(k, a, b) {
  const n = k.n, da = (a[0] - k.x) * n[0] + (a[1] - k.y) * n[1] + (a[2] - k.z) * n[2], db = (b[0] - k.x) * n[0] + (b[1] - k.y) * n[1] + (b[2] - k.z) * n[2];
  if ((da <= 0 && db > 0) || (da >= 0 && db < 0)) { const t = da / (da - db), x = a[0] + (b[0] - a[0]) * t - k.x, y = a[1] + (b[1] - a[1]) * t - k.y, z = a[2] + (b[2] - a[2]) * t - k.z; return x * x + y * y + z * z <= PARKOBJ.hoopR * PARKOBJ.hoopR; }
  return sweptNear(k, a, b) <= PARKOBJ.catch;
}
function take(g, S, PS, k) {
  k.taken = true; k.visit = true; k.fly = -1;
  switch (k.item) {
    case 'coin': coinIn(g); break;
    case 'token': { PS.left--; const n = PS.tokens - PS.left; g.emit('parkpick', k.x, k.z, PS.left <= 0 ? -1 : n, 'token'); if (PS.left <= 0) parkCheck(g, S, PS, true); break; }
    case 'hoop': { const H = S.hoop; H.n = g.t - H.t <= PARKOBJ.hoopChain ? H.n + 1 : 1; H.t = g.t; const F = flowOf(g), v = PARKOBJ.hoopXp * Math.min(PARKOBJ.hoopCap, H.n); F.xp += v; F.idle = 0;
      const top = g.v2 ? flowTop(g) : 5; while (F.step < top && F.xp >= FLOW.need[F.step]) { F.xp -= FLOW.need[F.step]; F.step++; g.event('flowup', F.step); } if (F.step >= top) F.xp = Math.min(F.xp, FLOW.need[top - 1]);
      g.emit('parkpick', k.x, k.z, H.n, 'hoop'); break; }
    case 'shard': { if (!S.shards.includes(k.sid)) S.shards.push(k.sid); const n = PS.shardsHad + PS.pickups.filter(q => q.item === 'shard' && q.taken && q.visit).length; g.emit('parkpick', k.x, k.z, Math.min(3, n), 'shard');
      if (n >= PARKOBJ.shards) g.event('banner', 'Three card shards: the summon is yours to buy.'); break; }
    case 'hourglass': if (PS.secs) PS.clock += PARKOBJ.hourglass; g.emit('parkpick', k.x, k.z, 0, 'hourglass'); break;
    case 'letter': { const L = PS.pickups.filter(q => q.item === 'letter').sort((a, b) => a.order - b.order), n = L.filter(q => q.taken).length, all = n >= L.length;
      g.emit('parkpick', k.x, k.z, all ? -1 : n, 'letter'); g.event('banner', L.map(q => (q.taken ? q.ch.toUpperCase() : '_')).join(' '));
      if (all && PS.altar && !PS.altar.woke) { PS.altar.woke = true; const D = wakeAltar(g, PS.altar.who, PS.altar.x, PS.altar.z); const WORD = altarWord(PS.altar.who); g.emit('parkword', PS.altar.x, PS.altar.z, D ? 1 : 0, WORD);
        g.event('banner', D ? WORD.toUpperCase() + '. The altar opens: ' + D.name + ' rises and waits for you.' : WORD.toUpperCase() + ' spelled.'); }
      break; }
    case 'keepsake': if (!S.keepsakes.includes(k.sid)) S.keepsakes.push(k.sid); g.emit('parkpick', k.x, k.z, 0, 'keepsake'); g.event('banner', 'A keepsake, kept for good.'); break;
  }
}
// a park coin is gold through the same purse a dropped coin pays into (on the big map from the act pot's places share: the pot checks the park's total)
function coinIn(g) {
  if (g.big) payGold(g, 'places', 1); else purse(g, 1);
  g.emit('pickup', PICK_COIN, 1);
}
// coins the Draw pulled: they fly to the rider and are taken on arrival
function flyTick(g, S, dt) {
  const p = g.p; for (const key of Object.keys(S.parks)) { const PS = S.parks[key]; for (const k of PS.pickups) { if (k.taken || k.fly < 0) continue;
    k.fly += dt; const dx = p.x - k.x, dy = p.y + RIDER_MID - k.y, dz = p.z - k.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz), v = Math.min(40, 8 + 40 * k.fly) * dt;
    if (d <= Math.max(PARKOBJ.catch, v)) { k.taken = true; k.fly = -1; coinIn(g); continue; }
    k.x += dx / d * v; k.y += dy / d * v; k.z += dz / d * v; } }
}
// ---- the clock of a timed park, and the park's cleared state ----
function clockTick(g, S, PS, dt) {
  if (!PS.secs || PS.cleared) return; PS.clock -= dt;
  if (PS.clock <= 0) { g.emit('parktime', 0, 0, 0, PS.key); g.event('banner', 'Time. The park starts again.'); restartVisit(g, PS); PS.clock = PS.secs; }
}
function restartVisit(g, PS) {
  for (const Z of PS.zones) if (!Z.done) { Z.prog = 0; Z.q = 0; Z.a = 0; Z.t = 0; Z.k = 0; Z.best = 0; Z.live = 0; Z.lit = false; Z.pend = false; Z.prev = null; Z.bailed = false; }
  for (const k of PS.pickups) if (k.visit && (k.item === 'token' || k.item === 'hourglass')) { k.taken = false; k.visit = false; }
  PS.left = PS.tokens - PS.pickups.filter(k => k.item === 'token' && k.taken).length;
}
// cleared: every token taken (a park with tokens), else every zone fired
function parkCheck(g, S, PS, byToken) {
  if (PS.cleared) return; const ok = PS.tokens > 0 ? PS.left <= 0 : PS.zones.length > 0 && PS.zones.every(Z => Z.done); if (!ok) return;
  PS.cleared = true; if (!S.cleared.includes(PS.key)) S.cleared.push(PS.key);
  g.emit('parkclear', PS.x, PS.z, byToken ? 1 : 0, PS.key); g.event('banner', PS.name + ' cleared.');
}
// what the run reports (src/sim/results.js): null on a run that never entered an objective park
export function parkResults(g) {
  const S = g.pobj; if (!S) return null; const map = (g.opts && g.opts.map) || 'map';
  return { map, cleared: S.cleared.slice(), shards: S.shards.slice(), keepsakes: S.keepsakes.slice(), unlocks: (S.unlocks || []).slice() };
}
