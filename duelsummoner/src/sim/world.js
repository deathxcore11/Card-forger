// The map's life: breakable vases, Witness Stones, the Relic Broker, Shrines of Tribute and Card Chests, placed each run from
// authored regions (data/encounters.js). Every spot is standable, flat, spaced out and has at least three ways off it.
import { mimicOut, mimicsNear } from './desert.js';
import { v2Event, v2Price, v2Tick } from './items3.js';
import { ENCOUNTERS as E } from '../data/encounters.js';
import { shrineCourse } from '../gen/world/world.js';
import { sealSpend } from './seals.js';
import { cos, sin } from './dmath.js';
import { K } from '../data/tuning.js';
import { ITEMS, BLESSINGS } from '../data/items.js';
import { rollTier as rarityTier, rarityCtx, RARITY } from '../data/rarity.js';       // every rarity roll's odds, clock and luck
import { heightAt } from './terrain.js';
import { dropPickup, addFx, killEnemy, PICK_COIN, PICK_XP, PICK_HEART } from './combat.js';
import { buildOffer, candidates, itemChestOffer, artOk, lineHeld } from './field.js';
import { nextRank, rankLabel, lineSays } from '../data/boonlines.js';
import { payGold } from './econ.js';
import { powerTick, rollPickup } from './powerups.js';
import { wager, stakesOf } from './stakes.js';
import { discoverTick } from './discover.js';
import { procTick, procEvent } from './procs.js';
import { ACES } from '../data/stages.js';
import { answerTrick } from './answers.js';
import { splash } from './weapons.js';

const DEG = Math.PI / 180;

function openSides(x, z, y) {                          // directions (of 8) with ground within 0.7 m of our height 4 m away
  let n = 0;
  for (let k = 0; k < 8; k++) { const h = heightAt(x + cos(k * Math.PI / 4) * 4, z + sin(k * Math.PI / 4) * 4); if (h < 50 && Math.abs(h - y) < 0.7) n++; }
  return n;
}
function flatHere(x, z, y) {
  for (const [dx, dz] of [[1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]]) { const h = heightAt(x + dx, z + dz); if (h >= 50 || Math.abs(h - y) > 0.15) return false; }
  return true;
}
export function pickSpot(g, regions, taken, apart, tries = 300, accept) {
  for (let t = 0; t < tries; t++) {
    const R = regions[Math.floor(g.rsp() * regions.length)], iv = R.deg[Math.floor(g.rsp() * R.deg.length)];
    const r = R.r[0] + g.rsp() * (R.r[1] - R.r[0]), a = (iv[0] + g.rsp() * (iv[1] - iv[0])) * DEG, x = r * cos(a), z = r * sin(a), h = heightAt(x, z);
    if (h >= 50 || Math.abs(h - R.h) > 0.2 || !flatHere(x, z, h) || openSides(x, z, h) < 3) continue;
    if (taken.some(q => (q.x - x) ** 2 + (q.z - z) ** 2 < apart * apart)) continue;
    if (accept && !accept(x, z)) continue;
    return { x, z, y: h };
  }
  return null;
}

export const emptyWorld = () => ({ wagers: [], vases: [], stones: [], broker: null, shrines: [], cchests: [], altar: null, relic: null, opened: 0, kills50: 0 });

// One screen-clear relic per stage on a seeded flat spot 45 to 130 m from the spawn (the same spot on a replay). Taking it clears every swarm enemy within 30 m and starts the Coin Rite frenzy.
function placeRelic(g) {
  const W = g.world, S = (g.map && g.map.spawn) || { x: 0, z: 0 }, taken = [...W.stones, ...W.shrines, ...W.cchests, W.broker, W.altar].filter(Boolean);
  for (let t = 0; t < 400; t++) {
    const r = 45 + g.rsp() * 85, a = g.rsp() * 6.283, x = S.x + cos(a) * r, z = S.z + sin(a) * r, h = heightAt(x, z);
    if (h >= 50 || h > 0.05 || !flatHere(x, z, h) || openSides(x, z, h) < 4) continue;
    if (taken.some(q => (q.x - x) ** 2 + (q.z - z) ** 2 < 100)) continue;
    W.relic = { x, y: h, z, taken: false }; return;
  }
}
export const RELIC = { radius: 30, pick: 2.2, frenzySeconds: 20 };

// Placement API for a map generator: spawn one placeable object at a position. The sim owns the logic; the generator owns where.
//   placeObject(g, 'vase', { x, y, z, banded })   'stone' | 'broker' | 'shrine' | { x, y, z }   'cchest' { x, y, z, rarity }
export function placeObject(g, type, s) {
  const W = g.world;
  if (type === 'vase') { W.vases.push({ x: s.x, y: s.y, z: s.z, alive: true, banded: !!s.banded, hp: 1 }); return W.vases[W.vases.length - 1]; }
  if (type === 'wager') { W.wagers.push({ x: s.x, y: s.y, z: s.z, used: false }); return W.wagers[W.wagers.length - 1]; }
  if (type === 'stone') { W.stones.push({ x: s.x, y: s.y, z: s.z, used: false }); return W.stones[W.stones.length - 1]; }
  if (type === 'broker') { if (g.oaths && g.oaths.pauper) return null; W.broker = { x: s.x, y: s.y, z: s.z, stock: pickStock(g) }; return W.broker; }
  if (type === 'shrine') { W.shrines.push(newShrine(g, s)); return W.shrines[W.shrines.length - 1]; }
  if (type === 'altar') { W.altar = { x: s.x, y: s.y, z: s.z, used: false }; return W.altar; }
  if (type === 'cchest') { W.cchests.push({ x: s.x, y: s.y, z: s.z, open: false, free: !!s.free, rarity: s.rarity || E.cardChests.rarityByOrder[W.cchests.length] || 'common' }); if (s.mimic) { W.cchests[W.cchests.length - 1].mimic = true; W.mimics = true; } return W.cchests[W.cchests.length - 1]; }
  throw new Error('unknown placeable ' + type);
}

export function buildWorld(g) {
  const W = emptyWorld(), taken = [];
  if (g.opts && g.opts.world === 'none') return W;                          // a generator will place everything itself
  if (g.mode !== 'classic' && g.map && g.map.encounters) {                    // a generated stage: the generator chose where, the sim places and runs them
    g.world = W;                                                           // placeObject fills g.world
    for (const e of g.map.encounters) placeObject(g, e.type, e);
    placeRelic(g);
    return W;
  }
  const put = s => { if (s) taken.push(s); return s; };
  for (const sp of E.cardChests.placement) for (let i = 0; i < sp.n; i++) {
    const s = put(pickSpot(g, [sp], taken, E.minSpacing)); if (s) W.cchests.push({ ...s, open: false, rarity: null });
  }
  W.cchests.forEach((c, i) => { c.rarity = E.cardChests.rarityByOrder[i] || 'common'; });
  { const s = put(pickSpot(g, E.altar.regions, taken, E.minSpacing)); if (s) W.altar = { ...s, used: false }; }
  const farFrom = (list, d) => (x, z) => list.every(q => (q.x - x) ** 2 + (q.z - z) ** 2 >= d * d);
  for (let i = 0; i < E.witnessStones.count; i++) { const s = put(pickSpot(g, E.witnessStones.regions, taken, E.minSpacing, 400, farFrom(W.stones, E.witnessStones.minApart))); if (s) W.stones.push({ ...s, used: false }); }
  { const s = put(pickSpot(g, E.broker.regions, taken, E.minSpacing)); if (s) W.broker = { ...s, stock: pickStock(g) }; }
  for (let i = 0; i < E.shrines.count; i++) { const s = put(pickSpot(g, E.shrines.regions, taken, E.minSpacing, 400, farFrom(W.shrines, E.shrines.minApart))); if (s) W.shrines.push(newShrine(g, s)); }
  const V = E.vases;
  for (let c = 0; c < V.clusters; c++) {
    const s = pickSpot(g, V.regions, taken, E.minSpacing); if (!s) continue; taken.push(s);
    const n = V.perCluster[0] + Math.floor(g.rsp() * (V.perCluster[1] - V.perCluster[0] + 1));
    for (let k = 0; k < n; k++) {
      const a = g.rsp() * 6.283, r = k === 0 ? 0 : 0.9 + g.rsp() * 1.2, x = s.x + cos(a) * r, z = s.z + sin(a) * r, h = heightAt(x, z);
      if (h >= 50 || Math.abs(h - s.y) > 0.2) continue;
      W.vases.push({ x, y: h, z, alive: true, banded: g.rsp() < V.bandedChance, hp: V.hp });
    }
  }
  if (g.oaths && g.oaths.pauper) W.broker = null;                          // Pauper Oath: no shop and no Broker
  g.world = W; placeRelic(g);
  return W;
}

function pickStock(g) {
  const ids = Object.keys(ITEMS).filter(id => artOk(g, id) && (g.big || !ITEMS[id].big) && (!g.unlockedItems || g.unlockedItems.has(id)) && !(ITEMS[id].unique && g.items.includes(id))), W = E.broker.rarityWeights, out = [];
  const pool = ids.slice();
  while (out.length < E.broker.stock && pool.length) {
    const tot = pool.reduce((a, id) => a + (W[ITEMS[id].rarity] || 1), 0); let r = g.rl() * tot, pick = pool[0];
    for (const id of pool) { r -= W[ITEMS[id].rarity] || 1; if (r < 0) { pick = id; break; } }
    pool.splice(pool.indexOf(pick), 1); out.push({ id: pick, price: ITEMS[pick].price, sold: false });
  }
  return out;
}
export const shopPrice = (g, base) => Math.max(1, Math.round(base * (1 - g.mods.shopDiscount)));
export function chestPrice(g) {
  if (g.big) return 0;       // gold is never spent in a run: a chest is won by reaching it (GOAL-15)
  const C = E.cardChests, n = g.world.opened + 1;
  if (g.mods.freeChestEvery && n % g.mods.freeChestEvery === 0) return 0;
  let price = C.basePrice; for (let k = 0; k < g.world.opened; k++) { price += (C.step + C.stepGrowth * k) * (g.diff.priceMul || 1); if (price > C.cap) { price = C.cap; break; } }          // a plain loop: the same on every machine
  return Math.max(1, Math.round(price * (1 - g.mods.shopDiscount) * v2Price(g)));
}

// ---- vases ----
export function breakVase(g, v) {
  if (!v.alive) return; v.alive = false;
  const D = E.vases.drops, d = v.banded ? E.vases.banded : D;
  addFx(g, { type: 'ring', owner: 2, x: v.x, y: v.y, z: v.z, r: 1.2, dur: 0.3, color: v.banded ? 0xe8c56a : 0xc9965a });
  const coins = D.coins[0] + Math.floor(g.rl() * (D.coins[1] - D.coins[0] + 1));
  g.coinShare = 'places'; for (let i = 0; i < coins; i++) dropPickup(g, PICK_COIN, v.x + (g.rl() - 0.5), v.y, v.z + (g.rl() - 0.5));
  g.coinShare = null; dropPickup(g, PICK_XP, v.x, v.y, v.z, v.banded ? d.xp : 1);
  if (g.big) { const k = rollPickup(g, v.banded); if (k) dropPickup(g, k, v.x, v.y, v.z + 0.6); }       // the big desert: 85 in 100 nothing, 12 a common pickup, 3 a rare one; a banded vase always one
  else if (g.rl() < (v.banded ? d.heartChance : D.heartChance)) dropPickup(g, PICK_HEART, v.x, v.y, v.z + 0.6);
  g.vasesBroken++; if (g.big && g.procs && g.procs.length) procEvent(g, 'vase', { x: v.x, y: v.y, z: v.z }); if (g.v2) v2Event(g, 'vase', v);
}
export function breakVasesNear(g, x, z, r) {
  mimicsNear(g, x, z, r);       // a hit on a Wrapped Mimic's chest brings it out before it can bite
  let n = 0; for (const v of g.world.vases) if (v.alive) { const dx = v.x - x, dz = v.z - z; if (dx * dx + dz * dz < r * r) { breakVase(g, v); n++; } }
  return n;
}

// ---- the gate arena's seal stones (card riding plan section 6): five stones round the gate fight, lit by passing over them on foot or on the card;
// each one lit fires every card that answers a seal (marks, seal pits, star bursts), and all five lit breaks a seal on the boss: a 10 m burst; they go dark again 6 s later, to light again
export const ARENA_SEALS = { n: 5, r: 11, touch: 2.6, relight: 6 };
export function arenaSealSpots(g) { const c = g.map.arena.center, out = []; for (let k = 0; k < ARENA_SEALS.n; k++) { const a = k * 6.283185307179586 / ARENA_SEALS.n + 0.3, x = c.x + cos(a) * ARENA_SEALS.r, z = c.z + sin(a) * ARENA_SEALS.r; out.push([x, heightAt(x, z), z]); } return out; }
function arenaSeals(g, dt) {
  if (!g.big || !g.gate || g.gate.state !== 'fight') { g.arenaSeal = null; return; }
  const A = g.arenaSeal || (g.arenaSeal = { lit: [0, 0, 0, 0, 0], cd: 0, sets: 0 }), p = g.p;
  if (A.cd > 0) { A.cd -= dt; if (A.cd <= 0) A.lit = [0, 0, 0, 0, 0]; return; }
  arenaSealSpots(g).forEach((s, k) => { if (A.lit[k]) return; const dx = p.x - s[0], dz = p.z - s[2]; if (dx * dx + dz * dz > ARENA_SEALS.touch * ARENA_SEALS.touch || p.y - s[1] > 5) return; A.lit[k] = 1; answerTrick(g, 'seal', s[0], s[1], s[2]); g.emit('seal', s[0], s[2], A.lit.reduce((a, b) => a + b, 0)); });
  if (A.lit.every(v => v)) { const c = g.map.arena.center, s0 = g.nameSrc('arena-seals'); splash(g, c.x, heightAt(c.x, c.z), c.z, 10, 30 * (1 + (g.stage | 0)), 0); g.curSrc = s0; A.sets++; A.cd = ARENA_SEALS.relight; g.emit('sealset', c.x, c.z, 1); g.event('banner', 'The arena seals break on the guardian.'); }
}
// ---- per-tick: shrines charge, regen ----
export function updateWorld(g, dt) {
  const p = g.p, S = E.shrines;
  for (const s of g.world.shrines) {
    if (s.done) continue;
    const dx = p.x - s.x, dz = p.z - s.z, inside = !(p.ride && p.ride.on) && dx * dx + dz * dz < S.radius * S.radius && Math.abs(p.y - s.y) < 2;       // standing in it (on foot) charges it at base tier; riding charges it by its course (sim/ride.js)
    if (inside) { s.idle = 0; s.charge = Math.min(S.hold, s.charge + dt); }
    else { s.idle += dt; if (s.idle > S.leaveGrace && s.charge > 0) s.charge = Math.max(0, s.charge - S.decayPerSecond * dt); }
    if (s.charge >= S.hold) { s.done = true; g.event('banner', 'The shrine accepts your tribute.'); openBlessing(g, s); }
  }
  const R = g.world.relic;
  if (R && !R.taken && (p.x - R.x) ** 2 + (p.z - R.z) ** 2 < RELIC.pick * RELIC.pick && Math.abs(p.y - R.y) < 2.5) {
    R.taken = true; let n = 0; const e = g.en;
    for (let i = 0; i < e.max; i++) if (e.alive[i] && (e.x[i] - R.x) ** 2 + (e.z[i] - R.z) ** 2 <= RELIC.radius * RELIC.radius) { killEnemy(g, i); n++; }     // every swarm enemy in 30 m (elites and bosses are not in this pool)
    g.frenzyT = RELIC.frenzySeconds; g.emit('relic', R.x, R.z, n); g.event('banner', 'Screen cleared: ' + n + ' defeated. The Coin Rite begins.');
  }
  if (g.frenzyT > 0) g.frenzyT = Math.max(0, g.frenzyT - dt);
  arenaSeals(g, dt);
  powerTick(g, dt); if (g.big) { procTick(g, dt); v2Tick(g, dt); g.stakes = stakesOf(g); discoverTick(g); }
  if (g.mods.toll > 0) {                                                  // Toll of Ash: pay a share of current LP every few seconds, never below 1
    g.tollT -= dt;
    if (g.tollT <= 0) { g.tollT = K.tollEverySec; g.hurtPlayer(Math.max(1, Math.round(p.hp * K.tollPct)), false, 'Toll of Ash', 1); }
  }
  if (g.mods.regen > 0 && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + g.mods.regen * dt);
  if (g.talismanCd > 0) g.talismanCd -= dt;
}

// ---- offers from encounters ----
function itemCards(g, ids) { return ids.map(id => ({ id, kind: 'item', isNew: true, to: 1, rarity: ITEMS[id].rarity })); }
// a shrine rolls its three blessings and their rarities when it is placed (seeded), so the circle can show the best one and a declined shrine offers the same three again
function newShrine(g, s) {
  const R = E.shrines.rarity, ids = Object.keys(BLESSINGS).filter(k => (g.big || !BLESSINGS[k].big) && (BLESSINGS[k].line || !g.unlockedBoons || g.unlockedBoons.has(k))), pick = [];       // the boon lines are open from the first run (their feats are not built)
  // each boon's tier comes from the one rarity table (src/data/rarity.js): it grows richer with the run's clock and the stage, like a chest's
  const ctx = rarityCtx(g);
  while (pick.length < E.shrines.choices && ids.length) pick.push(ids.splice(Math.floor(g.rl() * ids.length), 1)[0]);
  const cards = pick.map(id => { const rar = rarityTier('boon', ctx, g.rl); return { id, kind: 'blessing', isNew: true, to: 1, rarity: rar, mult: R.mult[rar] }; });
  const best = cards.reduce((b, c) => (R.order.indexOf(c.rarity) > R.order.indexOf(b) ? c.rarity : b), R.order[0]);
  return { x: s.x, y: s.y, z: s.z, charge: 0, idle: 0, done: false, cards, best, form: s.form || (g.big ? shrineCourse(s.x, s.z).kind : 'stand') };       // form: stand (charged only by standing in it), ring, gate, bowl, spire or pipe (each also charged by riding its course)
}
// a shrine charged by riding its course: Flow x3 or more makes every boon at least rare, Flow x5 at least epic, and a clean extra lap lifts each one tier up to RARITY.liftTop (Rare)
export function rideShrineDone(g, s, minRar, bump, how) {
  if (s.done) return; const R = E.shrines.rarity, O = R.order, lo = minRar ? O.indexOf(minRar) : 0;
  const top = O.indexOf(RARITY.liftTop);       // the lap's lift stops at RARITY.liftTop: it never makes an Epic or a Legendary
  for (const c of s.cards) { let i = Math.max(O.indexOf(c.rarity), lo); if (bump && i < top) i++; c.rarity = O[i]; c.mult = R.mult[O[i]]; }
  s.best = s.cards.reduce((b, c) => (O.indexOf(c.rarity) > O.indexOf(b) ? c.rarity : b), O[0]); s.done = true; s.charge = E.shrines.hold; s.ridden = true;
  g.event('banner', how + ': the shrine answers your riding.'); g.emit('shrineride', s.x, s.z, O.indexOf(s.best)); openBlessing(g, s);
}
// a park's Boon zone (src/sim/parkobj.js): three boons rolled as a shrine's, each lifted a tier per extra lap (up to RARITY.liftTop, as a ridden shrine's lap), offered at once
export function parkBoon(g, x, y, z, lift) {
  const s = newShrine(g, { x, y, z, form: 'ring' }), R = E.shrines.rarity, O = R.order, top = O.indexOf(RARITY.liftTop);
  for (const c of s.cards) { let i = O.indexOf(c.rarity); for (let k = 0; k < (lift | 0) && i < top; k++) i++; c.rarity = O[i]; c.mult = R.mult[O[i]]; }
  s.done = true; s.park = true; g.emit('shrineride', x, z, O.indexOf(s.cards.reduce((b, c) => (O.indexOf(c.rarity) > O.indexOf(b) ? c.rarity : b), O[0]))); openBlessing(g, s);
}
function openBlessing(g, shrine) {
  const cards = []; for (const c of shrine.cards) { if (!BLESSINGS[c.id].line) { cards.push({ ...c }); continue; } const rank = nextRank(lineHeld(g, c.id)); if (rank) cards.push({ ...c, rank, lineLabel: rankLabel(c.id, rank), text: lineSays(c.id, rank, c.mult) }); }       // a line card shows the rank it gives; a finished line is not dealt
  if (!cards.length) { g.event('banner', 'Every line this ring holds is finished.'); return; }
  g.offer = { type: 'blessing', cards, leave: true, source: shrine };
  g.event('offer', null);
}
function openStone(g, stone) {
  const owned = new Set(g.items), ids = Object.keys(ITEMS).filter(id => artOk(g, id) && (g.big || !ITEMS[id].big) && !(ITEMS[id].unique && owned.has(id)) && ITEMS[id].rarity === 'common' && (!g.unlockedItems || g.unlockedItems.has(id))), pick = [];
  while (pick.length < E.witnessStones.choices && ids.length) pick.push(ids.splice(Math.floor(g.rl() * ids.length), 1)[0]);
  if (!pick.length) { g.event('banner', 'The stones have nothing left to offer you.'); return; }
  g.offer = { type: 'item', cards: itemCards(g, pick), leave: true, source: stone }; g.event('offer', null);
}
// a camp's Broker (src/sim/parkfoes.js): the same shop as the map's vendor, its three items rolled once when the rider first rides into the camp; none under the Pauper Oath
export function campBroker(g, x, y, z) { if (g.oaths && g.oaths.pauper) return null; return { x, y, z, stock: pickStock(g), camp: true }; }
function openShop(g, B) {
  B = B || g.world.broker;
  g.offer = { type: 'shop', cards: B.stock.map(s => ({ id: s.id, kind: 'item', isNew: true, to: 1, rarity: ITEMS[s.id].rarity, price: shopPrice(g, s.price), sold: s.sold || !!(ITEMS[s.id].unique && g.items.includes(s.id)), stockRef: s })), leave: true };
  g.event('offer', null);
}
// One landmark, two clearly labelled actions. Shown before committing: what is lost and what carries forward.
function openAltar(g, altar) {
  const f = g.field, cards = [];
  f.monsters.forEach((m, i) => { if (m) cards.push({ kind: 'tribute', zone: 'monster', index: i, id: m.id, level: m.level, rarity: 'rare' }); });
  f.spells.forEach((s, i) => { if (s) cards.push({ kind: 'tribute', zone: 'spell', index: i, id: s.id, level: s.level, rarity: 'rare' }); });
  const unowned = candidates(g).filter(c => c.isNew && c.kind !== 'oneshot'), pick = [];
  while (pick.length < E.altar.banishChoices && unowned.length) pick.push(unowned.splice(Math.floor(g.rl() * unowned.length), 1)[0]);
  for (const c of pick) cards.push({ kind: 'banish', id: c.id, rarity: c.rarity });
  if (!cards.length) { g.event('banner', 'The altar has nothing to take.'); return; }
  g.offer = { type: 'altar', cards, leave: true, source: altar }; g.event('offer', null);
}
const TIERS = ['common', 'rare', 'epic', 'legendary'];
function rollTier(g, c) {
  if (g.forceChest) return g.forceChest;                                                       // test hook only (debug builds set it); never set in a real run
  if (c.trophy) { let r = g.rl(); for (const [name, p] of ACES.rarity) { if (r < p) return name; r -= p; } return ACES.rarity[0][0]; }
  const b = Math.max(0, TIERS.indexOf(c.rarity || 'common')), r = g.rl();                       // a stage's chests grow richer in order; any chest can jump one or two tiers
  return TIERS[Math.min(3, b + (r < 0.08 ? 2 : r < 0.30 ? 1 : 0))];
}
export function openCardChest(g, c) {
  if (c.mimic) { mimicOut(g, c, true); return; }       // a Wrapped Mimic bites the opener
  const price = c.free ? 0 : chestPrice(g), lp = price > 0 && g.v2 && g.v2['blood-purse'] ? Math.ceil(g.p.maxHp * 0.15) : 0;       // Blood Purse: a paid chest takes health, never by riding past
  if (lp && (g.autoOpening || g.p.hp <= lp)) { g.event('banner', g.p.hp <= lp ? 'This chest takes ' + lp + ' health. You have too little.' : 'Press use to pay ' + lp + ' health for this chest.'); return; }
  if (!lp && g.coins < price) { g.event('banner', 'This chest costs ' + price + ' coins.'); return; }
  const pay = () => { if (lp) { g.p.hp -= lp; g.bloodPaid = (g.bloodPaid || 0) + lp; } else { g.coins -= price; sealSpend(g, price); } };
  if (g.big) {       // the big desert: a chest holds one item
    const o = itemChestOffer(g, c); if (!o) { g.event('banner', 'Nothing in this chest you could use.'); return; }
    pay(); if (price > 0 && g.v2) v2Event(g, 'bought'); if (!c.free) g.world.opened++; g.chestsOpenedTotal++; g.offer = o; g.event('offer', null); return;
  }
  if (!c.rolled) { c.base = c.rarity; c.rolled = rollTier(g, c); }                         // the tier is rolled now, from the seeded loot stream, and never shown before this
  let cards = buildOffer(g, c.rolled), ti = TIERS.indexOf(c.rolled);
  while (!cards.length && ti > 0) { ti--; cards = buildOffer(g, TIERS[ti]); }                 // a legendary roll with nothing legendary left to give steps down to what the chest can really hold
  c.rarity = c.rolled = TIERS[ti];
  if (!cards.length) { g.event('banner', 'Nothing in this chest you could use.'); return; }
  pay(); if (price > 0 && g.v2) v2Event(g, 'bought'); if (!c.free) g.world.opened++; g.chestsOpenedTotal++;
  g.offer = { type: 'chest', cards, leave: false, chest: c, floor: c.rarity, reveal: c.rarity, freeRedraws: g.metaMods.chestRedraws || 0 }; g.event('offer', null);
}

// nearest thing the duelist can press E on, with its prompt text
export function nearestProp(g) {
  const p = g.p, W = g.world, R = E.interactRange; let best = null, bd = R * R;
  const consider = (obj, type, text) => { const dx = obj.x - p.x, dz = obj.z - p.z, d = dx * dx + dz * dz; if (d < bd && Math.abs(obj.y - p.y) < 2.5) { bd = d; best = { obj, type, text }; } };
  for (const c of W.cchests) if (!c.open) { const pr = c.free ? 0 : chestPrice(g); consider(c, 'cchest', '{use}: open the chest (' + (pr === 0 ? 'free' : pr + ' coins' + (g.coins < pr ? ', you have ' + g.coins : '')) + ')'); }
  for (const s of W.stones) if (!s.used) consider(s, 'stone', '{use}: Witness Stone, take 1 free item of 3');
  for (const s of W.wagers || []) if (!s.used) consider(s, 'wager', '{use}: Wager Shrine: a gift now, Stakes up 5 to 10%');
  if (W.broker) consider(W.broker, 'broker', '{use}: Relic Broker, buy from 3 items');
  if (g.campBroker) consider(g.campBroker, 'broker', '{use}: the camp\'s Broker, buy from 3 items');
  if (W.altar && !W.altar.used) consider(W.altar, 'altar', '{use}: Altar of Tribute (Banish a card, or Tribute one from your field)');
  return best;
}
export function useProp(g, hit) {
  if (hit.type === 'cchest') openCardChest(g, hit.obj);
  else if (hit.type === 'stone') openStone(g, hit.obj);
  else if (hit.type === 'wager') { if (wager(g, hit.obj)) { const o = itemChestOffer(g, { free: true, kind: 'sealed' }); if (o) { g.offer = o; g.event('offer', null); } else if (g.big) payGold(g, 'places', 60); else g.coins += 60; } }
  else if (hit.type === 'broker') openShop(g, hit.obj);
  else if (hit.type === 'altar') openAltar(g, hit.obj);
}


