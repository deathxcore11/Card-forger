// The counters the item unlock tasks read (UNLOCK-19, Randall's tap 12 Dec 2:01 PM ET; Library item-unlock-tasks-1212.md). Each item's task makes the
// player do the thing the item rewards before owning it, so these count with or without any item held (never behind g.v2).
// g.teach.t adds up across runs (save totals), g.teach.b keeps the best run (save bests); results.js hands teachResults(g) to core/meta.js applyRun.
import { TEACH, MELEE_MOVES, BEAM_MOVES } from '../data/teach.js';
import { MONSTERS, FUSIONS } from '../data/cards.js';
import { SLOTS, SUMMON_TIERS } from '../data/summonMods.js';
import { X4 } from '../data/items4.js';
import { rolesOf } from './roles.js';
import { buildOf } from './fusion.js';
import { takeBuf, freeBuf } from './scratch.js';

const st = g => g.teach || (g.teach = { t: {}, b: {}, smp: 0, flow5: 0, hits0: 0, dealt0: null, bossK: -1 });
export function tt(g, k, n) { const T = st(g).t; T[k] = (T[k] || 0) + (n === undefined ? 1 : n); }
export function tb(g, k, v) { const B = st(g).b; if (v > (B[k] || 0)) B[k] = v; }

// what a summon's own first move is (cached per id): melee, beam or neither
const MOVE = {};
function moveOf(id) {
  if (id in MOVE) return MOVE[id]; let d = null;
  if (MONSTERS[id] || FUSIONS[id]) { try { const B = buildOf(id); d = B && B.chain && B.chain[0] ? B.chain[0].d : null; } catch (e) { d = null; } }
  return (MOVE[id] = MELEE_MOVES.includes(d) ? 'melee' : BEAM_MOVES.includes(d) ? 'beam' : null);
}
const isMon = id => !!(MONSTERS[id] || FUSIONS[id]);
const mons = g => (g.field ? g.field.monsters : []);
const tier = L => (L >= 10 ? 3 : L >= 5 ? 2 : 1);

// a mark put on enemy i (call before the mark is set): counts a fresh mark only
export function teachMark(g, i) { if (!(g.en.mark[i] > 0)) tt(g, 'marked'); }
// enemy i is about to die (combat.js killEnemy, before it is cleared)
export function teachKill(g, i) {
  const e = g.en, S = g.fx3, sm = S ? S.el[i] : 0;
  if (g.sc !== undefined && g.sc < TEACH.openSec) tt(g, 'openKills');
  if (e.mark[i] > 0) tt(g, 'markKills');
  if (g.teachGround > 0) tt(g, 'groundKills');
  if (sm & 64) tt(g, 'revealKills');                                       // Revealed (Light's status)
  if (e.ace[i] && (e.burn[i] > 0 || (sm & 1))) tt(g, 'burnElites');
  const id = g.srcNames && g.srcNames[g.curSrc]; if (id && isMon(id)) { const k = moveOf(id); if (k === 'melee') tt(g, 'meleeKills'); else if (k === 'beam') tt(g, 'beamKills'); }
}
export function teachCrit(g) { tt(g, 'crits'); }
export function teachPush(g, fresh) { if (fresh) tt(g, 'pushes'); }
export function teachReaction(g) { tt(g, 'reactions'); }
export function teachTribute(g, n) { if (n > 0) tt(g, 'tribute', n); }
export function teachGust(g, n) { if (n > 0) tt(g, 'gustCaught', n); }
export function teachPoison(g, n) { tb(g, 'poisonStack', n); }
export function teachAltar(g, m) { if (m && m.level >= 10) tt(g, 'altarGifts'); }
export function teachCleanZone(g) { tt(g, 'cleanZones'); }
// a combo banked: n tricks landed in it
export function teachBank(g, n, v) { if (n > 0) { tt(g, 'tricks', n); tb(g, 'comboTricks', n); } if (v >= TEACH.bigCombo) tt(g, 'bigCombos'); }
// a summon's level changed from -> to
export function teachTier(g, m, from, to) {
  if (tier(to) > tier(from)) { tt(g, 'tierUps', tier(to) - tier(from)); if (tier(to) === 3) tt(g, 'tier3'); }
  if ((m.rar || 'common') === 'common' && !FUSIONS[m.id]) { tb(g, 'commonLevel', m.level); if (from < 10 && to >= 10) tt(g, 'common10'); }
  fieldBest(g);
}
// a Fusion made (field.js fuse): chimera, mutation, early in the stage
export function teachFusion(g, id, mutated) {
  const D = FUSIONS[id]; if (D && D.any && !D.elder) tt(g, 'chimeras'); if (mutated) tt(g, 'mutations');
  if (g.sc !== undefined && g.sc < TEACH.earlySec) { tb(g, 'earlyFusion', 1); tt(g, 'earlyFusions'); }
  fieldBest(g);
}
// what the field holds right now: tier three summons, full modifier slots, the best modifier rarity
export function fieldBest(g) {
  let t3 = 0, full = 0, rar = 0;
  for (const m of mons(g)) { if (!m) continue; if (m.level >= 10) t3++; const n = Object.keys(m.rm || {}).filter(k => k !== 'power').length; if (n >= SLOTS) full++; const r = SUMMON_TIERS.indexOf(m.rar || 'common'); if (r > rar) rar = r; }
  tb(g, 'tier3Field', t3); tb(g, 'fullMods', full); tb(g, 'modRarity', rar);
  const s = st(g), was = s.t3 | 0; s.t3 = t3; if (t3 >= TEACH.tier3Pair && was < TEACH.tier3Pair) tt(g, 'tier3Pairs'); if (t3 >= TEACH.tier3Quad && was < TEACH.tier3Quad) tt(g, 'tier3Quads');
}
// a summon placed on the field (field.js): a Legendary roll counts (Wildcard Crown)
export function teachSummonIn(g, m) { if (m && m.rar === 'mythic') tt(g, 'legendMods'); fieldBest(g); }
// a stage begins (stages.js): its hits and its damage start from here
export function teachStageStart(g) { const s = st(g); s.hits0 = g.hitsTaken | 0; s.dealt0 = dealtSums(g); }
function dealtSums(g) { const o = {}; for (const k of Object.keys(g.dealtLog || {})) { let v = 0; for (const x of g.dealtLog[k]) v += x || 0; o[k] = v; } return o; }
// a stage cleared (stages.js gateCleared)
export function teachStageClear(g) {
  const s = st(g);
  if ((g.hitsTaken | 0) - s.hits0 <= TEACH.fewHits) { tb(g, 'fewHitStage', 1); tt(g, 'fewHitStages'); }
  if (mons(g).filter(Boolean).length >= TEACH.fiveField) { tb(g, 'fiveField', 1); tt(g, 'fiveFieldStages'); }
  if (g.p && g.p.hp < TEACH.lowHp * g.p.maxHp) tt(g, 'lowClears');
  const now = dealtSums(g), was = s.dealt0 || {}; let tot = 0, top = 0;
  for (const k of Object.keys(now)) { const d = now[k] - (was[k] || 0); if (d <= 0) continue; tot += d; if (isMon(k) && d > top) top = d; }
  if (tot > 0) { const pc = Math.floor(100 * top / tot); tb(g, 'oneSummonShare', pc); if (pc >= TEACH.share) tt(g, 'oneSummonStages'); }
  if (s.bossK < 0) s.bossK = g.kills | 0;       // Reaper's Bargain: the kills after the first stage boss falls
  s.hits0 = g.hitsTaken | 0; s.dealt0 = now;
}
// the ride and the crowds, sampled four times a second (world.js tick, the big desert)
export function teachTick(g, dt) {
  const s = st(g); s.smp += dt; if (s.smp < TEACH.sampleSec) return; const w = s.smp; s.smp = 0;
  const p = g.p, r = p && p.ride && p.ride.on ? p.ride : null;
  if (r) {
    if ((r.speed || 0) >= X4.top) { tt(g, 'topSpeedSec', w); s.top = (s.top || 0) + w; tb(g, 'topSpeedSec', s.top); }
    if (r.manual) tt(g, 'manualSec', w);
    if (g.nearest && g.nearest(p.x, p.z, TEACH.loneR) < 0) tt(g, 'loneSec', w);
  }
  if (g.rflow && g.rflow.step >= 5) { const was = s.flow5; s.flow5 += w; tb(g, 'flow5Sec', s.flow5); if (was < TEACH.flow5Hold && s.flow5 >= TEACH.flow5Hold) tt(g, 'flow5Holds'); } else s.flow5 = 0;
  { const wh = g.wardHits | 0; tb(g, 'wardsHeld', wh); if (wh >= TEACH.wardsAtOnce && !(s.wardsUp)) tt(g, 'wardsFull'); s.wardsUp = wh >= TEACH.wardsAtOnce; }
  if (g.grid && g.en) for (const m of mons(g)) { if (!m || !rolesOf(m.id).includes('Hold')) continue; const buf = takeBuf(), n = g.grid.query(m.x, m.z, TEACH.holdR, buf), e = g.en; let c = 0;
    for (let k = 0; k < n; k++) { const i = buf[k]; if (!e.alive[i]) continue; const dx = e.x[i] - m.x, dz = e.z[i] - m.z; if (dx * dx + dz * dz < TEACH.holdR * TEACH.holdR) c++; } freeBuf(); tb(g, 'holdCrowd', c); if (c >= TEACH.holdCrowd && !m.tCrowd) tt(g, 'holdCrowds'); m.tCrowd = c >= TEACH.holdCrowd; }
}
// the run's counters for the save: { t: totals to add, b: bests to keep }. Time counters are whole seconds.
export function teachResults(g) {
  const s = st(g), t = {}, b = {};
  for (const k of Object.keys(s.t)) t[k] = /Sec$/.test(k) ? Math.floor(s.t[k]) : s.t[k];
  for (const k of Object.keys(s.b)) b[k] = /Sec$/.test(k) ? Math.floor(s.b[k]) : s.b[k];
  t.hitsTaken = g.hitsTaken | 0; b.kills = g.kills | 0;
  let n = 0; for (let k = 0; k < 8; k++) if ((g.elementsUsed | 0) & (1 << k)) n++; b.elementsRun = n; if (n >= 8) t.rainbowRuns = 1;
  if (s.bossK >= 0) b.postBossKills = (g.kills | 0) - s.bossK;
  return { t, b };
}
