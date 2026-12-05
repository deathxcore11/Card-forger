// The balance simulator: whole runs of the real run setup (the big desert, flow v2, always on the card, loot opened by passing it), headless,
// played by the good-player bot (tools/goodbot.mjs) at a skill level, one JSON row per run. It reads the game and never changes a number.
// Speed: no view, no per-tick logging, the sim's own fixed 1/60 s tick (the only step it is deterministic at: a tape is 1/60 s records).
//   node tools/balancesim.mjs --runs N --difficulty easy|medium|hard --skill weak|avg|strong --seed S --out file.json [--meta full|fresh] [--jobs J] [--maxmin M] [--duelist kael] [--resume] [--heapmb 2048]
//   --out is rewritten after every run; --resume keeps the runs already in it and plays only the missing seeds. With --jobs each run gets its own worker thread.
// The rows go to --out (and a one-line summary per run to stderr); tools/balancereport.mjs turns one or more of these files into markdown tables.
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { cpus } from 'node:os';
import { pathToFileURL } from 'node:url';
import { Game } from '../src/sim/game.js';
import { newGoodBot, goodRecord } from './goodbot.mjs';
import { simMeta, defaultMeta } from '../src/core/meta.js';
import { SYSTEMS } from '../src/data/systems.js';
import { ITEMS, BLESSINGS } from '../src/data/items.js';
import { ITEMS3 } from '../src/data/items3.js';
import { MONSTERS, FUSIONS, SPELLS, TRAPS } from '../src/data/cards.js';
import { runGold } from '../src/sim/econ.js';
import { rankOf, fusionKind } from '../src/sim/field.js';

// the save the run is played with: 'fresh' is a new save (one Monster Zone, no Fusion); 'full' an established one (every Deck Box feature,
// every item, boon and pickup open, the starting summons)
export function metaFor(kind) {
  const m = defaultMeta();
  if (kind === 'full') {
    m.systems = SYSTEMS.map(s => s.id); m.stagesOpen = 3;
    for (const id of Object.keys(ITEMS)) if (!m.unlockedItems.includes(id)) m.unlockedItems.push(id);
    for (const id of Object.keys(BLESSINGS)) if (!m.unlockedBoons.includes(id)) m.unlockedBoons.push(id);
    for (const id of [...Object.keys(SPELLS), ...Object.keys(TRAPS)]) if (!m.unlockedCards.includes(id)) m.unlockedCards.push(id);
    for (let k = 2; k <= 11; k++) if (!m.unlockedPickups.includes(k)) m.unlockedPickups.push(k);
  } else if (kind !== 'fresh') throw new Error('unknown meta ' + kind);
  return simMeta(m);
}
// what src/main.js passes for a run (beginNow): the open desert, regions, the roster, flow v2, always on the card, loot opened by passing it, auto-grind
export const gameOpts = (difficulty, meta, duelist) => ({ mode: 'run', duelist, difficulty, world: 'regions', terrain: 'open', roster: true, theme: 'desert', card: true, flow: 'v2', plan: true, autoLoot: true, autoGrind: true, itemArt: 'all', meta });

// the game names every hit (src/sim/game.js nameSrc); these are the names that are not a card or an item
const RIDER = new Set(['card-throw', 'ember-rider', 'run-through', 'storm-of-cards', 'landing-slam', 'brace-break', 'grind-sparks']);       // landing-slam: the slam a banked combo lands (and the land's answer to it, and the echo)
const FUSION_PART = new Set(['show-stopper', 'fusion-layer', 'spines']);       // a Fusion's show-stopper moves, its later layers and repeats, the spines rider
const ELEMENT = new Set(['element-zone', 'reaction']);       // ground zones (a puddle, Magma) and a reaction set off by a hit with no source
const WORLD = new Set(['blast', 'mark-blast', 'rolling-log', 'the-fifth', 'arena-seals', 'thorns', 'knockback']);       // enemy death blasts, mark blasts, the world's hazards, thorns, a body thrown into rock
export function sourceClass(name) {
  if (FUSIONS[name] || FUSION_PART.has(name)) return 'fusions';
  if (MONSTERS[name]) return 'summons';
  if (RIDER.has(name)) return 'rider';
  if (ITEMS[name] || ITEMS3[name] || name === 'graveyard-bell' || name === 'thornbound-locket') return 'items';
  if (SPELLS[name] || TRAPS[name]) return 'spells';
  if (name === 'burn' || name === 'venom') return 'burn';
  if (ELEMENT.has(name)) return 'elements';
  if (WORLD.has(name)) return 'world';
  return 'other';       // 'other': a hit with no named source (none are left in the game; kept so a new unnamed one shows up)
}
const r1 = v => Math.round(v * 10) / 10;

export function runOne({ seed, difficulty = 'medium', skill = 'avg', meta = 'full', maxMin = 60, duelist = 'kael' }) {
  const w0 = performance.now(), g = new Game(seed, gameOpts(difficulty, metaFor(meta), duelist)), bot = newGoodBot(skill, seed);
  const runT = () => (g.scTotal || 0) + g.sc;
  const fus = [], offers = { n: 0, epic: 0, legendary: 0, firstEpic: null, firstLegendary: null, bySource: {} }, bosses = [], seen = new Map();
  const lv = [], gold = [], killsAt = [], stages = [{ stage: 1, t0: 0, k0: 0, run0: 0 }]; let lastStage = 0, nextMin = 1;
  const ev = g.event.bind(g);
  g.event = (ty, d) => {
    if (ty === 'fused') { const k = fusionKind(d); fus.push({ min: r1(runT() / 60), id: d, rank: rankOf(d), god: k === 'god', secret: k === 'secret' }); }
    else if (ty === 'offer' && g.offer) { for (const c of g.offer.cards) { const r0 = c.rarity || 'common', rr = r0 === 'mythic' ? 'legendary' : r0, src = g.offer.type;       /* a summon copy's Mythic counts as its Legendary (as tools/rarityreport.mjs does) */ offers.n++; const B = offers.bySource[src] || (offers.bySource[src] = { n: 0, epic: 0, legendary: 0 }); B.n++; if (rr === 'epic' || rr === 'legendary') { offers[rr]++; B[rr]++; const k = rr === 'epic' ? 'firstEpic' : 'firstLegendary'; if (offers[k] === null) offers[k] = r1(runT() / 60); } } }
    return ev(ty, d);
  };
  let specials = 0, volleys = 0; const em = g.emit.bind(g);
  g.emit = (ty, a, b, c, d) => { if (ty === 'special') specials++; else if (ty === 'volley') volleys++; return em(ty, a, b, c, d); };
  const scan = () => {
    for (const sp of g.sp) {
      let s = seen.get(sp);
      if (!s) { if (!sp.alive || sp.dead || sp.asleep) continue; s = { role: sp.role || 'gate', name: sp.name || sp.kind, stage: g.stage + 1, at: g.t, min: r1(runT() / 60), hp: Math.round(sp.maxHp || 0), ttk: null }; seen.set(sp, s); bosses.push(s); }
      if (s.ttk === null && (!sp.alive || sp.dead)) s.ttk = r1(g.t - s.at);
    }
  };
  // the damage that landed (overkill left out: a run-over Husk is not 9,999 damage), by source, by run minute and the share reactions dealt;
  // burn ticks are counted from the game's own log (it logs landed damage since 2 Dec)
  const eff = {}, effMin = []; let effReact = 0;
  g.effTap = d => { const k = g.srcNames[g.curSrc]; eff[k] = (eff[k] || 0) + d; const m = Math.floor(runT() / 60); effMin[m] = (effMin[m] || 0) + d; if (g.inReact > 0) effReact += d; };
  const LIM = maxMin * 3600;
  while (!g.over && !g.won && g.tickN < LIM && g.callN < LIM * 2) {       // callN counts menu ticks too: a stuck offer cannot hang the run
    g.tick(goodRecord(g, bot));
    if (g.tickN % 30 === 0) {       // twice a second: bosses and elites (time to kill on the sim clock, which runs on through the gate fight)
      scan();
      if (runT() >= nextMin * 60) { lv.push(g.level); gold.push(runGold(g)); killsAt.push(g.kills); nextMin++; }
      if (g.stage !== lastStage) { stages[stages.length - 1].t1 = g.t; stages[stages.length - 1].k1 = g.kills; stages.push({ stage: g.stage + 1, t0: g.t, k0: g.kills, run0: runT() }); lastStage = g.stage; }
    }
  }
  scan(); g.effTap = null;
  { const B = (g.dealtLog || {}).burn; if (B) B.forEach((v, m) => { eff.burn = (eff.burn || 0) + (v || 0); effMin[m] = (effMin[m] || 0) + (v || 0); }); }
  const last = stages[stages.length - 1]; last.t1 = g.t; last.k1 = g.kills;
  const dealt = {}, byClass = { rider: 0, summons: 0, fusions: 0, items: 0, spells: 0, burn: 0, elements: 0, world: 0, other: 0 }; let total = 0, raw = 0;
  for (const [k, v] of Object.entries(eff)) { dealt[k] = Math.round(v); byClass[sourceClass(k)] += v; total += v; }
  for (const a of Object.values(g.dealtLog || {})) for (const v of a) raw += v || 0;
  for (const k of Object.keys(byClass)) byClass[k] = Math.round(byClass[k]);
  const S = g.fx3 || { reactions: 0, reactBy: {}, stoppers: 0 }, simMin = g.t / 60;
  const phase = !g.over ? null : g.sky ? (g.sky.state === 'mouth' ? 'riding to the last Mouth' : 'sky arena') : g.gate.state === 'fight' ? 'stage boss fight' : g.ot2 ? (g.shadeOn || (g.ot2 && g.ot2.shades) ? 'overtime (shades out)' : 'overtime') : g.sp.some(s => s.alive && !s.dead && (s.role === 'elite' || s.role === 'bossA' || s.role === 'bossB')) ? 'elite or mini boss up' : 'horde';
  for (const s of bosses) delete s.at;
  return {
    seed, difficulty, skill, meta, duelist,
    result: g.won ? 'win' : g.over ? 'death' : 'timeout', endRunMin: r1(runT() / 60), endSimMin: r1(simMin), stageReached: g.stage + 1, stagesCleared: g.stagesCleared | 0, sky: g.sky ? { state: g.sky.state, sealsBroken: g.sky.broken | 0, simMin: g.sky.t !== undefined ? r1(g.sky.t / 60) : null } : null,
    killedBy: g.over ? (g.killedBy || null) : null, deathPhase: phase, hpEnd: Math.round(g.p.hp), maxHp: Math.round(g.p.maxHp),
    kills: g.kills, stages: stages.map(s => ({ stage: s.stage, simMin: r1((s.t1 - s.t0) / 60), kills: s.k1 - s.k0, killsPerMin: r1((s.k1 - s.k0) / Math.max(1 / 60, (s.t1 - s.t0) / 60)) })),
    damage: { total: Math.round(total), rawTotal: Math.round(raw), overkill: Math.round(g.overkill || 0), byClass, byMin: Array.from(effMin, v => Math.round(v || 0)), reactions: Math.round(effReact), bySource: dealt },
    reactions: { total: S.reactions | 0, perMin: r1((S.reactions | 0) / Math.max(1 / 60, simMin)), byType: Object.assign({}, S.reactBy), stoppers: S.stoppers | 0 },
    fusions: fus, fusionCount: g.fusions | 0, gods: g.godFusions | 0, secrets: g.secretFusions | 0,
    level: g.level, levelByMin: lv, killsByMin: killsAt, goldByMin: gold, gold: runGold(g), coinsEnd: g.coins | 0,
    items: (g.items || []).length, boons: (g.blessings || []).length, summons: g.field.monsters.filter(Boolean).map(m => m.id + ':' + m.level),
    offers, bosses, lpLost: Object.fromEntries(Object.entries(g.damageBy || {}).map(([k, v]) => [k, Math.round(v)]).sort((a, b) => b[1] - a[1])),
    specials, chorusStrikes: volleys, picks: bot.picks.length, flowBest: g.rflow ? g.rflow.best : 0,
    wallSec: r1((performance.now() - w0) / 1000), ticks: g.tickN
  };
}

// ---- the command line ----
const line = r => `seed ${r.seed} ${r.difficulty}/${r.skill}: ${r.result} at ${r.endRunMin} min (stage ${r.stageReached}${r.killedBy ? ', ' + r.killedBy + ', ' + r.deathPhase : ''}) lv ${r.level} fusions ${r.fusionCount} wall ${r.wallSec}s`;
async function main() {
  const argv = process.argv.slice(2), val = (f, d) => (argv.includes(f) ? argv[argv.indexOf(f) + 1] : d);
  const cfg = { runs: +val('--runs', 1), difficulty: val('--difficulty', 'medium'), skill: val('--skill', 'avg'), seed: +val('--seed', 1), meta: val('--meta', 'full'), maxMin: +val('--maxmin', 60), duelist: val('--duelist', 'kael') };
  const out = val('--out', null), jobs = Math.max(1, Math.min(+val('--jobs', 1), cpus().length)), heapMb = +val('--heapmb', 2048), w0 = performance.now(), rows = [];
  let seeds = Array.from({ length: cfg.runs }, (_, i) => cfg.seed + i);
  if (out && argv.includes('--resume') && existsSync(out)) { const old = JSON.parse(readFileSync(out, 'utf8')); for (const r of old.runs) if (r.result !== 'error' && seeds.includes(r.seed)) rows.push(r); const have = new Set(rows.map(r => r.seed)); seeds = seeds.filter(s => !have.has(s)); process.stderr.write('resume: ' + rows.length + ' runs kept, ' + seeds.length + ' to play\n'); }
  const save = () => { rows.sort((a, b) => a.seed - b.seed); const res = { config: cfg, wallSec: r1((performance.now() - w0) / 1000), runs: rows }; if (out) writeFileSync(out, JSON.stringify(res)); return res; };       // written after every run: a killed batch keeps what it finished
  const got = r => { rows.push(r); process.stderr.write((r.result === 'error' ? 'seed ' + r.seed + ' ERROR ' + r.error : line(r)) + '\n'); save(); };
  if (jobs === 1) for (const seed of seeds) got(runOne({ ...cfg, seed }));
  else {       // one worker thread per run (its memory is all given back when it ends), at most --jobs at once, each with a heap ceiling
    const { Worker } = await import('node:worker_threads'); let next = 0;
    const one = seed => new Promise(done => { let fin = false; const w = new Worker(new URL('./balancesim-worker.mjs', import.meta.url), { resourceLimits: { maxOldGenerationSizeMb: heapMb } });
      const end = r => { if (fin) return; fin = true; got(r); w.terminate(); done(); };
      w.on('message', end); w.on('error', e => end({ ...cfg, seed, result: 'error', error: String(e && e.message || e) })); w.on('exit', c => end({ ...cfg, seed, result: 'error', error: 'worker exited ' + c }));
      w.postMessage({ ...cfg, seed }); });
    await Promise.all(Array.from({ length: jobs }, async () => { while (next < seeds.length) await one(seeds[next++]); }));
  }
  const res = save(); if (!out) console.log(JSON.stringify(res));
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
