// The "good player" bot for the balance sim (tools/balancesim.mjs): a player who stays on the card and keeps its speed, takes offers by
// a simple greedy build value, fills its zones, pushes a pair to level 10 and takes the Fusion, opens what it passes, steps out of red tells,
// ollies through crowds (the pop's i-frames), tricks in the air and fires the Flow special when the meter is full.
// Three skill levels are the same bot with its knobs turned, so the numbers bracket real players:
//   weak    misreads half its picks, sees 40% of the tells and late, ollies now and then, no specials, leaves Overtime at once
//   avg     a fair pick most times, sees 75% of the tells, ollies and flips, the special half the time, 15 s of Overtime
//   strong  always the best pick, sees every tell at once, ollies, flips and grabs, the special every time, 40 s of Overtime
// The walking, aiming and dodging come from tools/bot.mjs; the bot keeps a generator of its own, so the sim's streams are never touched.
import { newBot, botRecord } from './bot.mjs';
import { takeCode, MENU_LEAVE, MENU_PASS } from '../src/sim/input.js';
import { ITEMS, BLESSINGS } from '../src/data/items.js';
import { pairPush } from '../src/sim/field.js';
import { exploredAt } from '../src/sim/fog.js';

export const SKILLS = {
  weak:   { noise: 0.5, dodge: 0.4, react: 0.35, ollieEvery: 150, flip: false, grab: false, special: 0, otFarm: 0, roam: 120 },
  avg:    { noise: 0.15, dodge: 0.75, react: 0.15, ollieEvery: 80, flip: true, grab: false, special: 0.5, otFarm: 15, roam: 220 },
  strong: { noise: 0, dodge: 1, react: 0, ollieEvery: 55, flip: true, grab: true, special: 1, otFarm: 40, roam: 320 }
};
const lcg = seed => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };

// ---- the offer policy: one build value per card, the highest taken (with the skill's share of misreads) ----
const SPELL_V = { 'tome-might': 50, 'tome-tempo': 49, 'tome-growth': 47, 'tome-ruin': 44, 'tome-edge': 44, 'tome-affinity': 46, 'tome-width': 45, 'tome-reach': 43, 'tome-linger': 42, 'tome-brand': 41, 'tome-chain': 44, 'tome-echo': 43, 'tome-gamble': 46, 'tome-toll': 40, 'tome-heart': 40, 'tome-pull': 36, 'tome-luck': 35, 'tome-dread': 30 };       // the tomes of the 5 Dec plan; a rarer step is worth more
const MOD_V = { dmgMult: 14, drillCard: 10, drillMon: 12, drillTrap: 6, drillSpell: 8, crit: 8, critDmg: 8, maxLp: 0.25, armour: 9, regen: 10, move: 8, cardRate: 10, monsterRate: 12, reach: 8, xp: 6, luck: 3, pickup: 2, killHeal: 6, thorns: 0.4, heartMul: 4, dash: 3, dashCd: 4, airJumps: 2, jumpH: 1, bossDmg: 6, sight: 2 };
const RAR_V = { common: 0, rare: 12, epic: 26, legendary: 45 };
export function cardValue(g, c) {
  const f = g.field;
  if (c.kind === 'fusion') return 1000;
  if (c.kind === 'final') return c.id === 'close' ? 100 : 1;
  if (c.kind === 'tribute') return 1; if (c.kind === 'banish') return 2; if (c.kind === 'coins') return 3 + (c.amount | 0) / 100;       // a Coin Purse only when nothing else is offered
  if (c.kind === 'item' || c.kind === 'blessing') {
    const M = (ITEMS[c.id] && ITEMS[c.id].mods) || (BLESSINGS[c.id] && BLESSINGS[c.id].mods) || {}; let b = 0;
    for (const k of Object.keys(M)) b += (MOD_V[k] || 2) * (M[k] > 1 ? 1 : M[k] * 10 + 0.5);
    if (ITEMS[c.id] && ITEMS[c.id].proc) b += 14;
    return 48 + (RAR_V[c.rarity] || 0) + Math.min(30, b);
  }
  if (c.kind === 'monster') {
    if (c.isNew) return f.monsters.some(m => !m) ? 95 : 20;       // fill the zones first: every summon is damage and a Fusion parent
    const push = pairPush(g), m = f.monsters.find(x => x && x.id === c.id);
    return 62 + (push.includes(c.id) ? 26 : 0) + (m && m.level >= 10 ? -10 : 0) + (RAR_V[c.rarity] || 0) * 0.3;
  }
  if (c.kind === 'spell') return (SPELL_V[c.id] || 34) + (c.isNew ? 0 : 4) + ((c.mul || 1) - 1) * 12;
  return 30;
}
function pick(g, bot) {
  const o = g.offer, rec = bot.rec, sk = bot.sk; rec.menu = 0;
  // a card the game will not take (a unique item already owned, say) leaves the same offer open: after 200 tries in a row it is set aside, and with
  // nothing left the bot leaves (or passes). Only a stuck offer ever gets there, so a run that never sticks plays exactly as before.
  if (o === bot.offerWas) { if (++bot.offerTries >= 200) { bot.offerTries = 0; bot.offerBad.add(bot.lastPick); } } else { bot.offerWas = o; bot.offerTries = 0; bot.offerBad = new Set(); }
  const ok = (c, i) => !c.sold && !bot.offerBad.has(i);
  let best = -1, bs = -1e9; o.cards.forEach((c, i) => { if (!ok(c, i)) return; const v = cardValue(g, c); if (v > bs) { bs = v; best = i; } });
  if (best < 0) { rec.menu = o.leave || o.type === 'shop' ? MENU_LEAVE : MENU_PASS; return rec; }
  if (sk.noise > 0 && o.cards.length > 1 && o.cards[best].kind !== 'fusion' && bot.rng() < sk.noise) { const live = o.cards.map((c, i) => i).filter(i => ok(o.cards[i], i)); best = live[Math.floor(bot.rng() * live.length) % live.length]; }       // a misread: any card of the offer
  bot.lastPick = best;
  if (o.type === 'shop') rec.menu = g.coins >= (o.cards[best].price || 1e9) && !o.cards[best].sold ? takeCode(best) : MENU_LEAVE;
  else rec.menu = takeCode(best);
  if (bot.offerTries === 0) bot.picks.push([+((g.scTotal || 0) + g.sc).toFixed(1), o.type, o.cards[best].kind, o.cards[best].id, o.cards[best].rarity || 'common']);
  return rec;
}

// ---- where to go when nothing is urgent (flow v2: no door; the clock brings the bosses): what can be opened, else ground not yet seen ----
function goal(g, bot) {
  const p = g.p, W = g.world, sk = bot.sk; if (!W) return null;
  const R2 = sk.roam * sk.roam; let best = null, bd = R2;
  const consider = o => { const dd = (o.x - p.x) ** 2 + (o.z - p.z) ** 2; if (dd < bd && !bot.skip.has(o)) { bd = dd; best = o; } };
  for (const c of W.cchests || []) if (!c.open) consider(c);       /* no chest is ever bought */
  for (const s of W.stones || []) if (!s.used) consider(s); for (const s of W.shrines || []) if (!s.done) consider(s);
  if (best) { const near = Math.hypot(best.x - p.x, best.z - p.z) < 3.5; if (near) { if (++bot.stay > 70) { bot.skip.add(best); bot.stay = 0; } } else bot.stay = 0; return { t: { x: best.x, z: best.z }, hold: near }; }
  if (g.tickN - bot.hdT > 60 * 14 || (bot.lastX !== undefined && Math.hypot(p.x - bot.lastX, p.z - bot.lastZ) < 0.5 && g.tickN - bot.hdT > 120)) {
    bot.hdT = g.tickN; let bestA = bot.hd, bestS = -1;
    for (let k = 0; k < 6; k++) { const a = bot.rng() * 6.283; let s = 0; for (const r of [60, 120, 180]) if (!exploredAt(g.fog, p.x + Math.cos(a) * r, p.z + Math.sin(a) * r)) s++; s += bot.rng() * 0.5; if (s > bestS) { bestS = s; bestA = a; } }
    bot.hd = bestA;
  }
  bot.lastX = p.x; bot.lastZ = p.z;
  return { t: { x: p.x + Math.cos(bot.hd) * 150, z: p.z + Math.sin(bot.hd) * 150 }, hold: false };
}

// ---- Hard's sky arena (src/sim/sky.js): ride into the last Mouth; on the Fifth Seat, while the boss is sealed, go trick inside the nearest unbroken
// seal ring; while it is open (10 s), stay on the boss. Nothing else on the land matters once the Mouth is open.
function skyGoal(g, bot) {
  const S = g.sky; if (!S) { bot.seal = null; return null; }
  if (S.state === 'mouth') return { x: S.x, z: S.z };
  if (S.state !== 'fight') return null;
  const p = g.p; bot.seal = null;
  if (S.open <= 0 && S.broken < S.seals.length) { let bd = 1e18; for (const q of S.seals) { if (q.done) continue; const d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2; if (d < bd) { bd = d; bot.seal = q; } } if (bot.seal) return { x: bot.seal.x, z: bot.seal.z }; }
  const B = S.boss; if (!B || !B.alive) return { x: S.cx, z: S.cz };       // open (or every seal broken): circle the boss about 8 m out, so the summons reach it
  const a = Math.atan2(p.z - B.z, p.x - B.x) + 0.7; return { x: B.x + Math.cos(a) * 8, z: B.z + Math.sin(a) * 8 };
}

// ---- the riding layer: the walking bot's stick steers the card; ollies, tricks and the special on top ----
function ride(g, bot, c) {
  const p = g.p, r = p.ride, sk = bot.sk; bot.k++;
  if (!r || !r.on) { c.slide = (bot.k % 50) === 40 && !c.dash; return; }       // knocked off (a net, a bail): run and kick the card out again
  c.dash = false; c.slide = false; c.flip = false; c.grab = false; c.special = false;
  if (r.grind) { c.yaw = 0; c.f = 0; c.r = Math.max(-1, Math.min(1, -r.bal * 3)); c.jump = r.grind.time > 0.8; return; }       // ride the rail, keep the balance, hop off
  if (p.grounded) {
    bot.air = 0;
    if (c.f * Math.cos(r.heading) - c.r * Math.sin(r.heading) > 0.5 && !bot.danger) { const L = Math.hypot(c.f, c.r) || 1, side = (c.r * Math.cos(r.heading) + c.f * Math.sin(r.heading)) >= 0 ? 1 : -1; c.f = Math.cos(r.heading + side * 1.4) * -1 * L; c.r = Math.sin(r.heading + side * 1.4) * L; }       // keep the speed: a stick that wants to go back carves round instead of braking to a stop
    if (bot.popT > 0) { bot.popT--; c.jump = bot.popT > 0; return; }       // the crouch, then the release pops
    if (bot.seal && Math.hypot(bot.seal.x - p.x, bot.seal.z - p.z) < 7) { bot.popT = 3; bot.popAt = bot.k; c.jump = true; return; }       // in a seal ring: pop again the moment the card lands (air time is what breaks it)
    if (bot.danger || (bot.crowd >= 3 && bot.k - bot.popAt > 20) || bot.k - bot.popAt > sk.ollieEvery) { bot.popT = bot.danger ? 6 : 14; bot.popAt = bot.k; c.jump = true; }
    return;
  }
  bot.air++; c.jump = false;
  if (sk.special > 0 && g.rflow && g.rflow.meter >= 1 && bot.air === 3) { if (bot.rng() < sk.special) { c.special = true; bot.specials++; } return; }
  if (sk.flip && bot.air === 5 && p.vy > 3) c.flip = true;
  if (sk.grab && bot.air > 10 && bot.air < 22 && p.vy > -5) c.grab = true;
}

export function newGoodBot(skill, seed) {
  const sk = SKILLS[skill]; if (!sk) throw new Error('unknown skill ' + skill);
  const bot = newBot({ focus: false, world: true });
  Object.assign(bot, { sk, skill, rng: lcg(0x9E3779B1 ^ Math.imul(seed | 0, 2654435761) ^ skill.length), picks: [], offerWas: null, offerTries: 0, offerBad: new Set(), lastPick: -1, specials: 0, k: 0, air: 0, popT: 0, popAt: 0, skip: new Set(), stay: 0, hd: 0, hdT: -1e9, circleAfter: sk.otFarm });
  bot.hd = bot.rng() * 6.283;
  bot.goalFn = goal; bot.rider = ride; bot.urgentFn = skyGoal;
  const memo = new WeakMap();
  bot.seeTell = (g, t) => { let s = memo.get(t); if (!s || t.t < s.t0) { s = { t0: t.t, ok: bot.rng() < sk.dodge }; memo.set(t, s); } s.t0 = t.t; return s.ok && t.t >= sk.react; };
  return bot;
}
export function goodRecord(g, bot) { if (g.offer) return pick(g, bot); return botRecord(g, bot); }
