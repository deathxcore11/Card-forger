// One flat, versioned object describing a finished run. The save, quests, unlock keys and any host (browser or native) read this.
import { challengeResult } from './challenge.js';
import { hashHex } from './hash.js';
import { OATH_BY_ID } from '../data/progress.js';
import { teachResults } from './teach.js';
export const RESULTS_SCHEMA = 1, BUILD_VERSION = '0.3.6';

// damage dealt per source per run minute, rounded: { 'ember-wyvern': [0, 12, 40, ...], 'card-throw': [...] }
function dealtOf(g) { const out = {}; for (const k of Object.keys(g.dealtLog)) { const a = g.dealtLog[k], r = []; for (let i = 0; i < a.length; i++) r.push(Math.round(a[i] || 0)); out[k] = r; } return out; }
// An Oath is kept when the run cleared every stage (Swift also needs the time). Not kept = the quest is not credited.
function oathsKept(g) {
  if (g.mode === 'classic' || !g.stages || g.stagesCleared < g.stages.length) return [];
  const secs = g.scTotal + g.sc;
  return g.oathList.filter(id => id !== 'swift' || secs < OATH_BY_ID.swift.swiftSeconds);
}
export function runResults(g, ctx) {
  ctx = ctx || {};
  const keys = [];
  for (const id of g.fullForms) keys.push('dsfull:' + id);
  for (const id of g.fusionIds) keys.push('dsfu:' + id);
  for (let b = 0; b < 8; b++) if (g.elementsUsed & (1 << b)) keys.push('dsel:' + ['fire', 'lightning', 'ice', 'poison', 'wind', 'earth', 'light', 'dark'][b]);
  for (const id of new Set(g.items)) keys.push('dsit:' + id);
  keys.push('dsdu:' + g.duelist);
  for (const id of g.cardsPicked) keys.push('dslib:' + id);
  const deck = g.opts.meta && g.opts.meta.deck ? g.opts.meta.deck : {};
  for (const k of Object.keys(deck)) if (deck[k] > 0) keys.push('dsdb:' + k + ':' + deck[k]);
  return {
    game: 'ds', schema: RESULTS_SCHEMA, runId: ctx.runId || ('ds-' + g.seed), seed: g.seed, version: ctx.version || BUILD_VERSION,
    timeSurvived: g.t, overtimeSeconds: g.overtimeSeconds(),
    ...(g.sky && g.sky.duel78 && g.bossKilled && !g.opts.practice78 ? {seatWon78:g.sky.duel78.n} : {}),
    result: g.bossKilled ? 'win' : g.ended ? 'ended' : g.over ? 'loss' : 'running',
    heat: ctx.heat || 0, duelist: g.duelist, kills: g.kills, bossKills: g.bossKilled ? 1 : 0, levelUps: g.levelUps,
    fusions: g.fusions, godFusions: g.godFusions, secretFusions: g.secretFusions, reactionsByType: {},
    chestsOpened: g.chestsOpenedTotal, trapsFired: g.trapsFired, trapsSet: g.trapsSet, spellsSet: g.spellsSet | 0, tomeLevel: g.field.spells.reduce((n, x) => Math.max(n, x ? x.level : 0), 0), maxMonstersOnField: g.maxMonsters,
    teach: teachResults(g),       // the item unlock tasks' counters (UNLOCK-19, src/sim/teach.js): t adds to the save's totals, b keeps its bests
    tf: Object.assign({}, g.tf || {}, g.rflow && g.rflow.grindSec ? { tfGrindSec: Math.floor(g.rflow.grindSec) } : {}),       // the counters that earn the fifteen earned tomes (src/sim/tomes.js)
    gateOpenedAt: g.gateOpenedAt, oaths: g.oathList.slice(), oathsKept: oathsKept(g), sealsCracked: g.sealT ? g.sealT.cracked.slice() : [], map: (g.opts && g.opts.map) || 'ruins', stagesCleared: g.stagesCleared, stageFacts: g.stageFacts, mode: g.mode, difficulty: g.difficulty, score: g.score(), stateHash: hashHex(g), damagePerMinute: dealtOf(g), keys,
    // extras this build also reports
    ...(g.big ? { big: true, doorsFound: g.gate && g.gate.state !== 'closed' ? 1 : 0, pickups: g.pickupsTaken | 0, boons: g.blessings ? g.blessings.length : 0, items: g.items ? Array.from(new Set(g.items)) : [] } : {}),
    summonPeaks: (() => { const P = Object.assign({}, g.sumPeak || {}); for (const m of g.field.monsters) if (m && m.level > (P[m.id] || 0)) P[m.id] = m.level; return Object.keys(P).map(k => [k, P[k]]); })(), fusedPairs: (g.fusedPairs || []).slice(), clear3: (g.clear3 || []).slice(),
    godBeaten: g.godWon ? g.godWon.god : null, secretsBeaten: g.secrets ? g.secrets.won.slice() : [], duelsWon: (g.duelsWon || []).slice(), lastHand: g.lastHand ? { waves: g.lastHand.n, seconds: Math.round(g.lastHand.t) } : null,       // a secret boss beaten (sim/secret.js); the Last Hand (sim/sky.js)
     godMet: g.court ? g.court.god : null, courtWay: g.courtWay ? { god: g.courtWay.god, how: g.courtWay.how } : null,       // the Court (sim/court-fight.js): the god this run met, and beat
    level: g.level, wardenKilled: g.wardenKilled, elitesKilled: g.elitesKilled, vasesBroken: g.vasesBroken, ride: g.rflow ? { slams: g.rflow.slams || 0, bestCombo: g.rflow.best || 0, grindSec: g.rflow.grindSec || 0, sealSets: g.rflow.sets || 0, loops: g.rflow.loops || 0, airSec: g.rflow.airSec || 0 } : null, starChips: g.starChips(), killedBy: g.killedBy,
    challenge: challengeResult(g),
    ...(g.pobj ? { parks: { map: (g.opts && g.opts.map) || 'map', cleared: g.pobj.cleared.slice(), shards: g.pobj.shards.slice(), keepsakes: g.pobj.keepsakes.slice(), unlocks: (g.pobj.unlocks || []).slice() } } : {}),       // park objectives (src/sim/parkobj.js): only on a run that entered an objective park
  };
}
