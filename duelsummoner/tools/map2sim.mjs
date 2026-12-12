// Map 2 balance runs (LEDGER-11, Randall's yes 11 Dec; "Map 2" = Ashen Orchard, his yes 12 Dec 9:57 AM ET). SIM-ONLY: headless, played by the good-player bot,
// never seen in a match, and it never changes a game number. One case = the second act ("Evening", tools/map2start.mjs startMap2) with a fixed hand,
// played until that act is cleared (the third act starts), the rider dies or --maxmin sim minutes pass. Every offer is refused (a level is passed, a chest
// or shrine is left), so the hand, its levels, its items and its Sleeves stay exactly what the case gave it.
// The run clock is moved on to where a normal run's second act starts (--clock seconds, default the median of tools/map2clock.mjs for the difficulty), so the
// enemies' health, damage and Stakes are those of a real second act and not of minute 0.
//   import { runCase } from './map2sim.mjs'
//   node tools/map2sim.mjs --element fire --seed 1 [--difficulty hard] [--level 4] [--item id,id] [--sleeve tome-might:10] [--maxmin 20] [--clock 330]
import { startMap2, handOf } from './map2start.mjs';
import { newGoodBot, goodRecord, cardValue } from './goodbot.mjs';
import { sourceClass } from './balancesim.mjs';
import { MENU_PASS, MENU_LEAVE, takeCode } from '../src/sim/input.js';
import { addItem, recompute } from '../src/sim/field.js';
import { v2Took } from '../src/sim/items3.js';
import { fusionState } from '../src/sim/fusion.js';
import { ELEMENTS } from '../src/data/elements.js';
import { TOMES } from '../src/data/tomes.js';
import { SIG_ON } from '../src/data/moves.js';
import { addRiding, ridingStats } from './ridebot.mjs';

// the run clock at the start of act 2 in a normal run (tools/map2clock.mjs, avg bot, full save, seeds 1-3, read 12 Dec at crycds acd804b2); see the report
export const CLOCK = { hard: 720, medium: 720 };       // hard: 720 s in seeds 1-2 (both); medium: no avg-bot run reached act 2 in seeds 1-3 (all died in act 1 at 13 min), so it takes Hard's act-1 clock
const r1 = v => Math.round(v * 10) / 10;
const med = a => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };

export function runCase({ seed = 1, element = 'fire', hand = null, difficulty = 'hard', level = 4, items = [], sleeves = [], maxMin = 20, clock = null, skill = 'avg', fuse = false, grow = false, chests = false, portal = null, ride = null, shrines = false }) {
  const w0 = performance.now();
  const g = startMap2(seed, { element, hand: hand || handOf(element), difficulty, level });
  const ck = clock !== null ? clock : CLOCK[difficulty]; if (ck) g.scTotal = ck;
  if (grow && g.unlockedSummons) for (const m of g.field.monsters) if (m) g.unlockedSummons.add(m.id);       // --grow: the hand's summons count as unlocked (a save that holds them has them), so their level-up cards can be dealt; without this only Sleeves are offered
  const notTaken = [];
  for (const id of items) { if (addItem(g, id)) { if (g.v2) v2Took(g, id); } else notTaken.push(id); }
  sleeves.forEach(({ id, level: lv }, k) => { if (!TOMES[id]) throw new Error('no Sleeve ' + id); g.field.spells[k] = { id, level: lv, sum: lv, cd: 0, rootFx: 0, born: k }; });
  const hp0 = g.p.maxHp; recompute(g); if (g.p.maxHp > hp0) g.p.hp = g.p.maxHp;
  const bot = newGoodBot(skill, seed);
  if (portal !== null) {       // round 3 --portal <s>: farm Overtime this many seconds after the act boss falls, then head for the portal (0 = at once; the avg bot's own habit is 15 s)
    bot.circleAfter = portal; const sky = bot.urgentFn;       // the portal comes before the chests the boss drops: with chests refused they stay shut, and round 2's bot circled them (opposite the portal) until the Shades came
    bot.urgentFn = (g2, b) => (g2.circle && g2.circle.portal && g2.ot2 && g2.ot2.t >= portal ? { x: g2.circle.x, z: g2.circle.z } : sky(g2, b));
    const rider = bot.rider; bot.rider = (g2, b, c) => {       // within 14 m of the portal, steer straight at it (pull back brakes) instead of the bot's carve, which orbited a 3.5 m portal at 15 m/s for up to 7 s
      rider(g2, b, c); const C = g2.circle; if (!C || !C.portal || !g2.ot2 || g2.ot2.t < portal) return;
      const dx = C.x - g2.p.x, dz = C.z - g2.p.z, d = Math.hypot(dx, dz); if (d > 14) return;
      c.r = dx / d; c.f = -dz / d; c.jump = false; c.flip = false; c.grab = false; c.dash = false;
    };
  }       // round 3 --portal <s>: farm Overtime this many seconds after the act boss falls, then head for the portal (0 = at once; the avg bot's own habit is 15 s)
  if (ride) addRiding(bot, { seed, skill: ride });       // round 3 --ride avg|strong: the riding layer (tools/ridebot.mjs): long grinds, bails, Ring and Bowl Shrines
  const pt = { openAt: null, dist0: null, shadesAt: null, inAt: null, minDist: null, path: [] };
  const rs = { bails: 0, banked: 0, railWards: 0, keptN: 0, flowT: 0, flowSum: 0, flowTop: 0, boons: [] };       // round 3: what the riding did (bails, points banked, Rail Ward's Wards, Steady's kept points, Flow over time, shrine boons and their tier)
  const log = [], ev0 = g.event.bind(g); g.event = (k, v) => { if (k === 'banner' && typeof v === 'string' && /Shade|descend|gate|Gate|Descent|portal/i.test(v) && log.length < 12) log.push(r1(g.t / 60) + ' ' + v.slice(0, 50)); if (k === 'bailed') rs.bails++; else if (k === 'banked') rs.banked += +v || 0; else if (k === 'banner' && typeof v === 'string') { if (v.startsWith('Rail Ward')) rs.railWards++; else if (/points kept/.test(v)) rs.keptN++; } return ev0(k, v); };       // round 2: when the gate, the Toll Shades and the descent happened
  // damage that landed, by source (overkill left out), as balancesim counts it
  const eff = {}, sideMin = [], SIDE = new Set(['summons', 'fusions', 'burn', 'elements']); g.effTap = d => { const k = g.srcNames[g.curSrc]; eff[k] = (eff[k] || 0) + d; if (SIDE.has(sourceClass(k))) { const m = Math.floor(g.t / 60); sideMin[m] = (sideMin[m] || 0) + d; } };       // sideMin: the summons' side (summons, Fusions, burn, element zones) by sim minute, so cases of different length compare on the same minutes
  // statuses: every 6 ticks, of the live enemies within 25 m of the rider, how many carry each element's status (fire also counts a Burn on the enemy)
  const E = g.en, S = fusionState(g), EL = Object.keys(ELEMENTS), seen = Object.fromEntries(EL.map(k => [k, 0])); let near = 0;
  // time to kill: from the first sample an enemy is seen hurt to the sample it is gone (0.1 s steps); bosses and elites are read from g.sp
  const hurtAt = new Float64Array(E.max).fill(-1), ttk = []; const bosses = []; const bossSeen = new Map();
  const LIM = 60 * 60 * maxMin, act0 = g.stage;
  let offersRefused = 0, forced = 0, fusionsTaken = 0, levelsTaken = 0, summonUps = 0, chestsTaken = 0, gateFell = null; const forcedBy = {};
  while (!g.over && g.stage === act0 && g.tickN < LIM + 1e9 && g.t < maxMin * 60) {
    let rec;
    if (g.offer) {       // refuse it: pass a level, leave a chest or shrine; one that can be neither is closed by the harness (counted)
      rec = goodRecord(g, bot); const o = g.offer, fi = fuse ? o.cards.findIndex(c => c.kind === 'fusion') : -1;       // --fuse: a Fusion card is taken (the cases whose item needs a Fusion), nothing else
      if (chests && o.chest) { chestsTaken++; g.tick(rec); continue; }
      if (shrines && o.type === 'blessing') { const c = o.cards[(rec.menu >= 30 ? rec.menu - 30 : rec.menu - 1)] || null; rs.boons.push((o.source && o.source.ridden ? 'ridden:' : 'stood:') + (c ? c.rarity : '?')); g.tick(rec); continue; }       // --shrines (round 3): a shrine's boon is taken by the bot's own pick (Full Moon Seal lifts a ridden one's tier)       // --chests (round 2): a chest is opened and its item taken by the bot's own pick (the cases whose item pays on chests)
      if (grow && o.type === 'level' && fi < 0) {       // a level-up is the bot's own pick among the cards that keep the hand as set: a Sleeve or a level for a summon already in the hand (no new summon, no Fusion)
        let bi = -1, bv = -1e9; o.cards.forEach((c, i) => { if (c.sold || c.kind === 'fusion' || (c.kind === 'monster' && c.isNew) || (c.kind !== 'monster' && c.kind !== 'spell')) return; const v = cardValue(g, c); if (v > bv) { bv = v; bi = i; } });
        if (bi >= 0) { rec.menu = takeCode(bi); levelsTaken++; if (o.cards[bi].kind === 'monster') summonUps++; g.tick(rec); continue; }
      }       // --grow (round 2): a level-up is taken by the bot's own pick (tools/goodbot.mjs), so the run gains Sleeves like a real one and can live through the act; chests, shrines and shops are still refused
      rec.menu = fi >= 0 ? takeCode(fi) : o.type === 'level' && !g.field.noPass ? MENU_PASS : o.leave ? MENU_LEAVE : 0; if (fi >= 0) fusionsTaken++;
      if (!rec.menu) { forcedBy[o.type] = (forcedBy[o.type] || 0) + 1; if (o.chest) o.chest.open = true; g.offer = null; g.event('offer-closed', null); forced++; rec.menu = 0; } else offersRefused++;
    } else rec = goodRecord(g, bot);
    g.tick(rec);
    if (g.rflow) { rs.flowT++; rs.flowSum += g.rflow.step; if (g.rflow.step > rs.flowTop) rs.flowTop = g.rflow.step; }
    if (gateFell === null && g.gate && g.gate.state === 'done') gateFell = r1(g.t / 60);
    if (g.circle && g.circle.portal) {       // round 3: the walk to the portal, from the boss falling to stepping in (or dying)
      const d = Math.hypot(g.circle.x - g.p.x, g.circle.z - g.p.z);
      if (pt.openAt === null) { pt.openAt = g.t; pt.dist0 = r1(d); pt.cx = g.circle.x; pt.cz = g.circle.z; }
      pt.minDist = pt.minDist === null ? d : Math.min(pt.minDist, d);
      if (g.tickN % 60 === 0) pt.path.push(Math.round(d));
      if (pt.shadesAt === null && g.ot2 && g.ot2.shades) pt.shadesAt = r1(g.t - pt.openAt);
    }       // round 2: the act's boss is down (the portal opens); a death after this is the bot not reaching the portal
    if (g.tickN % 6 === 0) {
      const px = g.p.x, pz = g.p.z;
      for (let i = 0; i < E.max; i++) {
        if (!E.alive[i]) { if (hurtAt[i] >= 0) { ttk.push(g.t - hurtAt[i]); hurtAt[i] = -1; } continue; }
        if (hurtAt[i] < 0 && E.hp[i] < E.mhp[i]) hurtAt[i] = g.t;
        const dx = E.x[i] - px, dz = E.z[i] - pz; if (dx * dx + dz * dz > 625) continue;
        near++; const b = S.el[i];
        for (const k of EL) if ((b & ELEMENTS[k].bit) || (k === 'fire' && E.burn[i] > 0)) seen[k]++;
      }
    }
    if (g.tickN % 30 === 0) for (const sp of g.sp) {
      let s = bossSeen.get(sp);
      if (!s) { if (!sp.alive || sp.dead || sp.asleep) continue; s = { role: sp.role || 'gate', name: sp.name || sp.kind, at: g.t, hp: Math.round(sp.maxHp || 0), ttk: null }; bossSeen.set(sp, s); bosses.push(s); }
      if (s.ttk === null && (!sp.alive || sp.dead)) s.ttk = r1(g.t - s.at);
    }
  }
  g.effTap = null;
  if (pt.openAt !== null && g.stage !== act0) pt.inAt = r1(g.t - pt.openAt);
  if (pt.minDist !== null) pt.minDist = r1(pt.minDist);
  const portalRun = pt.openAt === null ? null : { dist0: pt.dist0, shadesAt: pt.shadesAt, inAt: pt.inAt, minDist: pt.minDist, diedAt: g.over ? r1(g.t - pt.openAt) : null, path: pt.path };
  const byClass = {}; let total = 0; for (const [k, v] of Object.entries(eff)) { const c = sourceClass(k); byClass[c] = (byClass[c] || 0) + v; total += v; }
  for (const k of Object.keys(byClass)) byClass[k] = Math.round(byClass[k]);
  const simMin = g.t / 60, el0 = (hand || handOf(element)).length ? element : null;
  const statusShare = Object.fromEntries(EL.map(k => [k, near ? Math.round(1000 * seen[k] / near) / 10 : 0]));
  for (const b of bosses) delete b.at;
  const gate = bosses.filter(b => b.role === 'gate'), elites = bosses.filter(b => b.role !== 'gate' && b.ttk !== null);
  return {
    seed, difficulty, element: el0, hand: g.field.monsters.filter(Boolean).map(m => m.id + ':' + m.level), items, notTaken, sleeves: sleeves.map(s => s.id + ':' + s.level), clock: ck || 0,
    result: g.stage !== act0 ? 'clear' : g.over ? 'death' : 'timeout', gateFellMin: gateFell, diedAfterGate: !!(g.over && gateFell !== null), simMin: r1(simMin), killedBy: g.over ? (g.killedBy || null) : null,
    hpEnd: Math.round(g.p.hp), maxHp: Math.round(g.p.maxHp), lpLost: Math.round(Object.values(g.damageBy || {}).reduce((a, b) => a + b, 0)), hurtBy: Object.entries(g.damageBy || {}).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]) => k + ':' + Math.round(v)),
    sideByMin: Array.from(sideMin, v => Math.round(v || 0)), kills: g.kills, killsPerMin: r1(g.kills / Math.max(1 / 60, simMin)), dmgPerMin: Math.round(total / Math.max(1 / 60, simMin)), byClass,
    ttkMed: r1(med(ttk) || 0), ttkP90: r1(ttk.length ? [...ttk].sort((a, b) => a - b)[Math.floor(ttk.length * 0.9)] : 0), statusShare, ownStatus: el0 ? statusShare[el0] : null,
    gateTtk: gate.length ? gate[gate.length - 1].ttk : null, eliteTtkMed: r1(med(elites.map(b => b.ttk)) || 0), elites: elites.length,
    reactions: (g.fx3 && g.fx3.reactions) | 0, sigOn: [...SIG_ON].length, offersRefused, forced, forcedBy, fusionsTaken, levelsTaken, summonUps, chestsTaken, coins: Math.round(g.coinsGained || 0), itemsEnd: g.items.length, reactionsN: (g.fx3 && g.fx3.reactions) | 0, level: g.level, sleevesEnd: (g.field.spells || []).filter(Boolean).map(t => t.id + ':' + t.level), fusions: g.fusions | 0, log, portalRun, riding: Object.assign({ bails: rs.bails, bailsPerMin: r1(rs.bails / Math.max(1 / 60, simMin)), bankedPerMin: Math.round(rs.banked / Math.max(1 / 60, simMin)), flowAvg: rs.flowT ? Math.round(100 * rs.flowSum / rs.flowT) / 100 : null, flowTop: rs.flowTop, railWards: rs.railWards, keptN: rs.keptN, boons: rs.boons, shrinesSeen: ((g.world && g.world.shrines) || []).map(q => q.form + (q.done ? (q.ridden ? ':ridden' : ':done') : '')), shrinesRidden: ((g.world && g.world.shrines) || []).filter(q => q.ridden).map(q => (q.course ? q.course.kind : '?') + ':' + q.best + (q.bailed ? ':bailed' : '')) }, ridingStats(bot) || {}), wallSec: r1((performance.now() - w0) / 1000)
  };
}

if (process.argv[1] && process.argv[1].endsWith('map2sim.mjs')) {
  const a = process.argv.slice(2), val = (f, d) => (a.includes(f) ? a[a.indexOf(f) + 1] : d);
  const items = val('--item', '') ? val('--item', '').split(',') : [], sleeves = val('--sleeve', '') ? val('--sleeve', '').split(',').map(s => { const [id, lv] = s.split(':'); return { id, level: +lv || 1 }; }) : [];
  // --element mixed: one summon each of fire, ice, lightning, poison (the reaction items); --sigoff: this element's summons keep their old attacks (the hand is read first)
  let element = val('--element', 'fire'), hand = val('--hand', '') ? val('--hand', '').split(',') : null;
  if (element === 'mixed') { hand = hand || ['fire', 'ice', 'lightning', 'poison'].map(e => handOf(e)[0]); element = 'fire'; }
  if (a.includes('--sigoff')) { hand = hand || handOf(element); SIG_ON.delete(element); }
  console.log(JSON.stringify(runCase({ element, hand, seed: +val('--seed', 1), difficulty: val('--difficulty', 'hard'), level: +val('--level', 4), items, sleeves, maxMin: +val('--maxmin', 20), fuse: a.includes('--fuse'), grow: a.includes('--grow'), chests: a.includes('--chests'), portal: a.includes('--portal') ? +val('--portal', 0) : null, ride: val('--ride', null), shrines: a.includes('--shrines'), clock: a.includes('--clock') ? +val('--clock', 0) : null })));
}
