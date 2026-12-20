// Meta rules (pure, testable): Deck Box ranks to run modifiers, quest progress and rewards, mastery, map records, unlock sets, buying upgrades.
import { earnDuelist, duelMeta } from './duelists.js';
import { courtMeta, beatGod } from './court.js';
import { summonMeta, applySummonRun } from './summonUnlocks.js';
import { DECK_BOX, STARTER, OLD_STARTER } from '../data/meta.js';
import { TOME_LIST, FIRST_TOMES, OLD_SPELL_TOME } from '../data/tomes.js';
const TF_BEST = new Set(TOME_LIST.filter(t => t.earn && t.earn.stat.startsWith('best.')).map(t => t.earn.stat.slice(5)));
for (const k of ['tfPoisoned', 'tfFrozen']) TF_BEST.add(k);       // UNLOCK-14: the most enemies poisoned / frozen at once keep the best run, not a sum
import { START_BOARDS } from '../data/boards.js';
import { QUESTS } from '../data/quests.js';
import { SYSTEMS, SYSTEM_BY_ID, ROSTER_START, LEGACY_FREE, LEGACY_MAP } from '../data/systems.js';
import { MASTERY, masteryRank, MAPS, DUELIST_INFO } from '../data/progress.js';
import { switchKind, setSwitch, isStarter, runMust } from './switches.js';
import { UNLOCK_PRICE } from '../data/systems.js';
import { ITEMS } from '../data/items.js';
import { SPELLS } from '../data/cards.js';

export function defaultMeta() {
  return {
    deck: {}, unlockedCards: STARTER.cards.slice(), unlockedItems: STARTER.items.slice(), unlockedBoons: STARTER.boons.slice(), unlockedPickups: STARTER.pickups.slice(), itemsFound: [], stagesOpen: STARTER.stages, questsDone: [],
    totals: { kills: 0, chests: 0, vases: 0, runs: 0, bossKills: 0, stagesCleared: 0, fusions: 0, godFusions: 0, wardenKills: 0, minutes: 0, doorsFound: 0, deaths: 0, pickups: 0, boons: 0 },
    boards: START_BOARDS.slice(), board: 'plain-back', challenges: {},
    best: {}, keys: {}, oathCount: {}, mastery: {}, maps: {}, duelists: STARTER.duelists.slice(), outfits: [], regalia: [], libraryOff: [], must: { item: null, sleeve: null }, ready: [], diffUnlock: {}, oathsOpen: [], systems: [], shelf: 1, buys: 0, starters: 2
  };
}
export const rankOf = (meta, key) => Math.min(5, meta.deck[key] || 0);

// ranks -> modifiers handed to the sim as opts.meta.mods
export function deckMods(meta) {
  const m = {};
  const add = o => { for (const k of Object.keys(o)) m[k] = (m[k] || 0) + o[k]; };
  for (const key of Object.keys(DECK_BOX)) {
    const D = DECK_BOX[key], r = rankOf(meta, key);
    for (let i = 0; i < r; i++) { if (D.per) { const o = {}; for (const k of Object.keys(D.per)) o[k] = D.per[k]; add(o); } else if (D.perRank) add(D.perRank[i]); }
  }
  return m;
}
// what the sim receives. Items and Sleeves switched Off (core/switches.js) stay out of the offer pool; the Musts that stand ride along as opts.meta.must,
// so a run code and a replay (Game.replayRaw keeps opts.meta) deal the same run again
// the Court gods this save has beaten, for the run's ways in (src/sim/court-ways.js: none is opened twice, the King only after the four)
const godsOf = meta => Object.keys(courtMeta(meta).beaten).sort();
export function simMeta(meta) {
  const off = new Set(meta.libraryOff || []), must = runMust(meta);
  return { court: courtMeta(meta).summons.slice(), summons: summonMeta(meta).summons.slice(), roster: rosterSize(meta), systems: systemFlags(meta), mods: deckMods(meta), cards: meta.unlockedCards.filter(c => !off.has(c)), items: meta.unlockedItems.filter(c => !off.has(c)), deck: Object.assign({}, meta.deck), boons: (meta.unlockedBoons || STARTER.boons).slice(), pickups: (meta.unlockedPickups || STARTER.pickups).slice(), stagesOpen: meta.stagesOpen || 3, secrets: Object.keys(meta.secrets || {}), duels: Object.keys((meta.duels && meta.duels.earned) || {}), ...(meta.shards && meta.shards.length ? { shards: meta.shards.slice() } : {}), ...(meta.keepsakes && meta.keepsakes.length ? { keepsakes: meta.keepsakes.slice() } : {}), ...(must ? { must } : {}), ...(godsOf(meta).length ? { gods: godsOf(meta) } : {}) };       // (shards and keepsakes found in earlier runs are not placed again)
}
// the old on/off switch, kept for the old Card Library page: an item or a Sleeve goes through the run switches (starters never Off, the per-rarity and Sleeve floor);
// any other card (a summon) only keeps the starter lock. Switching anything off is a tool bought first (the Offer Pool Switch)
export function setCardEnabled(meta, id, on) {
  if (switchKind(id)) { if (on && (meta.must || {}).item !== id && (meta.must || {}).sleeve !== id) return setSwitch(meta, id, 'on').ok; if (on) return true; return setSwitch(meta, id, 'off').ok; }
  const off = new Set(meta.libraryOff || []);
  if (!on && meta.systems && !meta.systems.includes('pool')) return false;
  if (on) off.delete(id); else { if (isStarter(id)) return false; off.add(id); }
  meta.libraryOff = Array.from(off); return true;
}

// ---- Claim (UNLOCK-01, Randall 1 Dec 11:22 AM ET; UNLOCK-18): a finished feat makes an item or a Sleeve ready; Claim pays its Tribute price and it is yours.
// The price is by rarity (data/systems.js UNLOCK_PRICE); a Sleeve is a common card in the game's data (data/cards.js SPELLS)
export const readyOf = meta => meta.ready || (meta.ready = []);
export const isReady = (meta, id) => readyOf(meta).includes(id);
export function claimPrice(id) { const r = ITEMS[id] ? ITEMS[id].rarity : SPELLS[id] ? SPELLS[id].rarity : null; return r && UNLOCK_PRICE[r] != null ? UNLOCK_PRICE[r] : null; }
export function claim(meta, gold, id) {                    // returns the new gold, or null when it cannot be claimed
  const c = claimPrice(id); if (!isReady(meta, id) || c === null || gold < c) return null;
  meta.ready = readyOf(meta).filter(x => x !== id);
  if (ITEMS[id]) { if (!meta.unlockedItems.includes(id)) meta.unlockedItems.push(id); } else if (!meta.unlockedCards.includes(id)) meta.unlockedCards.push(id);
  meta.buys = (meta.buys || 0) + 1; return gold - c;
}

export function upgradeCost(meta, key) { const r = rankOf(meta, key); return r >= 5 ? null : DECK_BOX[key].cost[r]; }
export function buyUpgrade(meta, chips, key) {                    // returns the new chip total, or null when it cannot be bought
  const c = upgradeCost(meta, key); if (c === null || chips < c) return null;
  meta.deck[key] = rankOf(meta, key) + 1; meta.buys = (meta.buys || 0) + 1; return chips - c;
}

// Refunds (menus-spec 8): every rank gives back its full price, so nothing is lost. Each returns the Star Chips to add; the caller adds them.
export function refundOne(meta, key) { const r = rankOf(meta, key); if (r <= 0) return 0; meta.deck[key] = r - 1; return DECK_BOX[key].cost[r - 1]; }
export function refundKey(meta, key) { let sum = 0; while (rankOf(meta, key) > 0) sum += refundOne(meta, key); return sum; }
export function refundAll(meta) { let sum = 0; for (const k of Object.keys(DECK_BOX)) sum += refundKey(meta, k); return sum; }
export const refundValue = (meta, key, mode) => { const r = rankOf(meta, key), c = DECK_BOX[key].cost; if (mode === 'one') return r > 0 ? c[r - 1] : 0; if (mode === 'key') return c.slice(0, r).reduce((s, v) => s + v, 0); return Object.keys(DECK_BOX).reduce((s, k) => s + DECK_BOX[k].cost.slice(0, rankOf(meta, k)).reduce((a, v) => a + v, 0), 0); };
// the total effect of an upgrade at rank r, as text ("+10 max LP", "+4% XP", "+1 Redraw")
export function effectText(key, r) {
  const D = DECK_BOX[key]; if (r <= 0) return 'none';
  const tot = {}; if (D.per) for (const f in D.per) tot[f] = D.per[f] * r; if (D.perRank) for (let i = 0; i < r; i++) for (const f in D.perRank[i]) tot[f] = (tot[f] || 0) + D.perRank[i][f];
  const NAME = { maxLp: 'max LP', move: 'move speed', pickup: 'pickup range', xp: 'XP', coinMult: 'coins', luck: 'luck', armour: 'armour', redraws: 'Redraw', banishes: 'Exile', startLevel: 'starting monster level', chestRedraws: 'chest Redraw', openingHand: 'opening Spell' };
  return Object.keys(tot).map(f => (tot[f] < 1 && tot[f] > 0 ? '+' + Math.round(tot[f] * 100) + '%' : '+' + tot[f]) + ' ' + (NAME[f] || f) + (tot[f] > 1 && /Redraw|Exile|Spell/.test(NAME[f] || '') ? 's' : '')).join(', ') || 'none';
}

// ---- the shelves (src/data/systems.js): 'owned', 'ready' (every feature it needs is owned, so it may be bought) or 'locked' ----
export const deckBoxOpen = () => true;       /* the Deck Box is on the menu of a new save */
export const hasSystem = (meta, id) => (meta.systems || []).includes(id);
export const systemMet = (meta, S) => S.needs.every(n => hasSystem(meta, n));
export const systemState = (meta, id) => hasSystem(meta, id) ? 'owned' : systemMet(meta, SYSTEM_BY_ID[id]) ? 'ready' : 'locked';
export const systemNeeds = (meta, id) => SYSTEM_BY_ID[id].needs.filter(n => !hasSystem(meta, n)).map(n => SYSTEM_BY_ID[n].name);
export function buySystem(meta, gold, id) { const S = SYSTEM_BY_ID[id]; if (!S || systemState(meta, id) !== 'ready' || gold < S.cost) return null; (meta.systems || (meta.systems = [])).push(id); meta.buys = (meta.buys || 0) + 1; return gold - S.cost; }
export const nextSystem = meta => SYSTEMS.find(S => !hasSystem(meta, S.id) && systemMet(meta, S)) || null;
export function systemFlags(meta) { const o = {}; for (const S of SYSTEMS) o[S.id] = hasSystem(meta, S.id); return o; }
// how many Monster Zones, Spell Zones and roster slots a save has bought
export const zonesOf = (meta, kind) => 1 + [2, 3, 4].filter(n => hasSystem(meta, (kind === 'monster' ? 'mz' : 'sz') + n)).length;
export const rosterSize = meta => ROSTER_START + SYSTEMS.filter(S => S.shelf === 'roster' && hasSystem(meta, S.id)).length;
// a save from before the shelves keeps every feature the old build gave every player, plus the old staged tools it had bought
export function migrateSystems(meta) {
  const had = Array.isArray(meta.systems) ? meta.systems.slice() : [], out = [];
  for (const id of LEGACY_FREE) out.push(id);
  for (const id of had) { const to = LEGACY_MAP[id] || id; if (SYSTEM_BY_ID[to] && !out.includes(to)) out.push(to); }
  meta.systems = out; meta.shelf = 1; return meta;
}
// maps open one at a time: the first is open, each next one once the map before it has been cleared in a full run on any difficulty
export const mapOpen = (meta, id) => { const i = MAPS.findIndex(m => m.id === id); if (i <= 0) return true; const prev = MAPS[i - 1].id; return ((meta.diffUnlock || {})[prev] || []).length > 0 || DIFF_ORDER.some(d => (mapRecord(meta, prev, d, 'run').cleared || []).length > 0); };

// ---- quests ----
export function statValue(meta, stat) {
  const [kind, name] = [stat.slice(0, stat.indexOf('.')), stat.slice(stat.indexOf('.') + 1)];
  if (kind === 'total') return meta.totals[name] || 0;
  if (kind === 'found') return (meta.itemsFound || []).length;
  if (kind === 'best') return meta.best[name] || 0;
  if (kind === 'key') return meta.keys[name] || 0;
  if (kind === 'secret') return meta.secrets && meta.secrets[name] ? 1 : 0;       // a secret boss beaten (the Sleeping Ace opens Corvin)
  if (kind === 'oath') return meta.oathCount[name] || 0;
  if (kind === 'mastery') { if (name === 'any') return Math.max(0, ...Object.keys(meta.mastery).map(d => masteryRank(meta.mastery[d]).rank)); return masteryRank(meta.mastery[name]).rank; }
  return 0;                                                       // 'manual' and unknown stats cannot be earned yet
}
// a task that waits on another item (UNLOCK-19: Gust Spring after Shell Fragment, Fifth Hand after Twin Leash) opens once that item is owned
export const questOpen = (meta, q) => !q.after || (meta.unlockedItems || []).includes(q.after);
export const questProgress = (meta, q) => Math.min(q.goal, statValue(meta, q.stat));
export const questDone = (meta, q) => meta.questsDone.includes(q.id);
// the quests closest to done (for the pinned tracker): not done, earnable, ordered by share complete
export function closestQuests(meta, n) {
  return QUESTS.filter(q => !questDone(meta, q) && questOpen(meta, q) && q.stat !== 'manual').map(q => ({ q, frac: questProgress(meta, q) / q.goal })).sort((a, b) => b.frac - a.frac || a.q.goal - b.q.goal).slice(0, n);
}
function grant(meta, q) {
  const r = q.reward || {};
  const wait = id => { const L = readyOf(meta); if (!L.includes(id)) L.push(id); };       // an item or a Sleeve waits for Claim (its price); nothing else changed
  if (r.card && !meta.unlockedCards.includes(r.card)) { if (switchKind(r.card) === 'sleeve') wait(r.card); else meta.unlockedCards.push(r.card); }
  if (r.item && !meta.unlockedItems.includes(r.item)) wait(r.item);
  if (r.boon) { const b = meta.unlockedBoons || (meta.unlockedBoons = []); if (!b.includes(r.boon)) b.push(r.boon); }
  if (r.pickup) { const b = meta.unlockedPickups || (meta.unlockedPickups = []); if (!b.includes(r.pickup)) b.push(r.pickup); }
  if (r.duelist && !meta.duelists.includes(r.duelist)) { const M = duelMeta(meta); if (!M.earned[r.duelist]) M.earned[r.duelist] = 'feat'; }       // UNLOCK-14: a feat earns a rival, its use is then bought with Tribute on duelist select (UNLOCK-01)
  if (r.outfit && !meta.outfits.includes(r.outfit)) meta.outfits.push(r.outfit);
  if (r.regalia && !meta.regalia.includes(r.regalia)) meta.regalia.push(r.regalia);
  if (r.board) { const b = meta.boards || (meta.boards = START_BOARDS.slice()); if (!b.includes(r.board)) b.push(r.board); }
}
export function evaluateQuests(meta) {
  const done = [];
  for (const q of QUESTS) { if (questDone(meta, q) || !questOpen(meta, q) || statValue(meta, q.stat) < q.goal) continue; meta.questsDone.push(q.id); grant(meta, q); done.push(q); }
  return done;
}
export function questFor(kind, id) { return QUESTS.find(q => q.reward && q.reward[kind] === id); }

// ---- mastery ----
export const masteryOf = (meta, duelist) => masteryRank(meta.mastery[duelist]);
export const outfitUnlocked = (meta, duelist, outfit) => meta.outfits.includes(outfit.id) || (outfit.killsNeeded && ((meta.mastery[duelist] || { kills: 0 }).kills >= outfit.killsNeeded)) || false;

// ---- difficulty unlocks: per map, Easy is open; Medium opens when that map is cleared on Easy, Hard when it is cleared on Medium. A clear is a won FULL run (mode 'run'); a Quick Duel win is a separate record and does not count. ----
export const DIFF_ORDER = ['easy', 'medium', 'hard'];
export const diffUnlocked = (meta, map, d) => d === 'easy' || ((meta.diffUnlock || {})[map] || []).includes(d);
export function unlockAfterClear(meta, map, d) {
  const next = DIFF_ORDER[DIFF_ORDER.indexOf(d) + 1]; if (!next) return null; const u = meta.diffUnlock || (meta.diffUnlock = {}), list = u[map] || (u[map] = []);
  if (list.includes(next)) return null; list.push(next); return next;
}
// older saves (before the unlock order) keep every difficulty they had played or cleared: anything with a score or a clear stays open, along with everything under it, and a clear opens the next one up
export function migrateDiffUnlock(meta) {
  if (meta.diffUnlock) return meta; meta.diffUnlock = {};
  for (const key of Object.keys(meta.maps || {})) { const parts = key.split(':'); if (parts[2] === 'quick') continue; const [map, d] = parts, rec = meta.maps[key], i = DIFF_ORDER.indexOf(d); if (i < 0) continue;
    const cleared = (rec.bestTime || 0) > 0 || (rec.cleared || []).length > 0, played = cleared || (rec.bestScore || 0) > 0; if (!played) continue;
    const top = cleared ? Math.min(2, i + 1) : i; for (let k = 1; k <= top; k++) { const u = meta.diffUnlock[map] || (meta.diffUnlock[map] = []); if (!u.includes(DIFF_ORDER[k])) u.push(DIFF_ORDER[k]); } }
  return meta;
}

// Only Wend and Senna are free. Until 1 Dec every save held Kael as its default duelist; he is won like the rest now, so a save from before gives him
// back unless a feat it has done awards him. Nothing else is touched: every duelist a feat awarded, and everything bought (suits, boards, the Deck Box), stays.
export function migrateStarters(meta) {
  if (meta.starters >= 2) return meta;
  const won = new Set(QUESTS.filter(q => q.reward && q.reward.duelist && (meta.questsDone || []).includes(q.id)).map(q => q.reward.duelist));
  meta.duelists = (meta.duelists || []).filter(d => d !== 'kael' || won.has('kael'));
  for (const d of STARTER.duelists) if (!meta.duelists.includes(d)) meta.duelists.push(d);
  meta.starters = 2; return meta;
}
// a save from before the unlock ladder (it has runs, items or quests done): keep every card, item, boon, duelist and stage it already had, and open the three stages. A fresh save starts small.
export function migrateLadder(meta) {
  if (meta.stagesOpen) return meta; const T = meta.totals || {}, old = (T.runs || 0) > 0 || (meta.unlockedItems || []).length > OLD_STARTER.items.length || (meta.questsDone || []).length > 0;
  meta.unlockedBoons = (old ? OLD_STARTER.boons.concat(STARTER.boons) : STARTER.boons).filter((b, i, a) => a.indexOf(b) === i); meta.unlockedPickups = STARTER.pickups.slice(); meta.itemsFound = (meta.itemsFound || []).slice(); meta.stagesOpen = old ? 3 : STARTER.stages;
  if (old) { for (const d of OLD_STARTER.duelists) if (!meta.duelists.includes(d)) meta.duelists.push(d); } else meta.duelists = STARTER.duelists.slice();
  for (const k of ['minutes', 'doorsFound', 'deaths', 'pickups', 'boons']) if (T[k] === undefined) T[k] = 0; meta.totals = T; return meta;
}

// the Spells became tomes (5 Dec): every save opens the 12 first-run tomes; an old Spell it held opens the tome that took its place (OLD_SPELL_TOME), a Spell it had
// switched off stays off as that tome, and the Spells with no tome (Swift Draw, Runner's Sash, Gust Ward, Second Wind, Storm of Cards) leave the save
const OLD_SPELLS = ['swift-draw', 'runners-sash', 'gust-ward', 'second-wind', 'storm-of-cards'];
export function migrateTomes(meta) {
  const map = id => OLD_SPELL_TOME[id] || (OLD_SPELLS.includes(id) ? null : id), fix = L => [...new Set((L || []).map(map).filter(Boolean))];
  meta.unlockedCards = fix(meta.unlockedCards); for (const id of FIRST_TOMES) if (!meta.unlockedCards.includes(id)) meta.unlockedCards.push(id);
  if (meta.libraryOff) meta.libraryOff = fix(meta.libraryOff); return meta;
}

// ---- Oath seals: every Oath starts sealed; a feat in a normal run (sim/seals.js) breaks its seal for good. oathsOpen lists the unsealed ones. ----
export const oathOpen = (meta, id) => (meta.oathsOpen || []).includes(id);
// older saves had every Oath open: anyone who already KEPT an Oath (cleared a run with it sworn) keeps it; the rest start sealed
export function migrateSeals(meta) { if (meta.oathsOpen) return meta; meta.oathsOpen = Object.keys(meta.oathCount || {}).filter(id => meta.oathCount[id] > 0); return meta; }
export function unseal(meta, ids) { const open = meta.oathsOpen || (meta.oathsOpen = []), fresh = []; for (const id of ids || []) if (!open.includes(id)) { open.push(id); fresh.push(id); } return fresh; }

// ---- map records ----
export const mapKey = (map, difficulty, mode) => map + ':' + difficulty + (mode === 'quick' ? ':quick' : '');
export const mapRecord = (meta, map, difficulty, mode) => meta.maps[mapKey(map, difficulty, mode)] || { bestScore: 0, bestTime: 0, cleared: [] };

// BOSS-09 belongs to this map's existing Hard record. An old record with
// no seat clears still owns every unlock and starts with the Bellwether.
export function nextSeat(meta, opts, trial) {
  if (opts.mode !== 'run' || opts.difficulty !== 'hard' || opts.map !== 'ruins') return 0;
  if (opts.practice78) return trial > 0 && trial <= 4 && trial === (trial | 0) ? trial : 0;
  const done = mapRecord(meta,'ruins','hard','run').seats78 | 0;
  return 1 + Math.max(0, Math.min(4,done));
}

// results: the flat run report from the sim (src/sim/results.js). Returns the quests completed by this run.
export function applyRun(meta, r) {
  const d = defaultMeta(); for (const k of Object.keys(d)) if (meta[k] === undefined) meta[k] = d[k];           // saves from older builds gain the new fields
  r.newSummons = applySummonRun(meta, r);
  for (const id of r.secretsBeaten || []) { const S = meta.secrets || (meta.secrets = {}); if (!S[id] || DIFF_ORDER.indexOf(r.difficulty) > DIFF_ORDER.indexOf(S[id])) S[id] = r.difficulty || 'easy'; }       // a secret boss beaten: on the save, at its best difficulty (sim/secret.js)
  { const nd = [], ns = []; for (const id of r.duelsWon || []) { const w = earnDuelist(meta, id, r.difficulty || 'easy'); if (w.duelist) nd.push(w.duelist); ns.push(...w.summons); } r.newDuelists = nd; r.newSecretSummons = ns; }       // duelists beaten in the run are earned (their use is then bought), a secret duelist's four summons with it (core/duelists.js)
  if (r.godBeaten) r.newCourt = beatGod(meta, r.godBeaten, r.difficulty);       // a god beaten in the run: meta.court records it, and its Court God summons are won (DUEL-37)       // the summons this run unlocked, for the results screen
  const T = meta.totals, B = meta.best, mx = (k, v) => { if ((v || 0) > (B[k] || 0)) B[k] = v || 0; };
  const win = r.result === 'win' || (r.stagesCleared || 0) > 0 && r.result === 'win';
  if (r.big) {       // the big desert's own counters and the unlock ladder
    T.minutes = (T.minutes || 0) + Math.floor((r.timeSurvived || 0) / 60); T.doorsFound = (T.doorsFound || 0) + (r.doorsFound || 0); T.deaths = (T.deaths || 0) + (r.result === 'win' ? 0 : 1); T.pickups = (T.pickups || 0) + (r.pickups || 0); T.boons = (T.boons || 0) + (r.boons || 0);
    const found = meta.itemsFound || (meta.itemsFound = []); for (const id of r.items || []) if (!found.includes(id)) found.push(id);
    if (win && r.mode === 'run' && (r.stagesCleared || 0) >= (meta.stagesOpen || 1)) meta.stagesOpen = Math.min(3, (meta.stagesOpen || 1) + 1);
  }
  if (r.ride) { const R2 = r.ride; T.slams = (T.slams || 0) + (R2.slams || 0); T.grindSec = (T.grindSec || 0) + Math.floor(R2.grindSec || 0); T.airSec = (T.airSec || 0) + Math.floor(R2.airSec || 0); T.sealSets = (T.sealSets || 0) + (R2.sealSets || 0); T.loops = (T.loops || 0) + (R2.loops || 0); mx('combo', R2.bestCombo); }       // the ride quests' counters
  if (r.challenge && r.challenge.done) { const C = meta.challenges || (meta.challenges = {}), m = C[r.map || 'ruins'] || (C[r.map || 'ruins'] = {}); if (!m[r.challenge.id]) { m[r.challenge.id] = true; T.challenges = (T.challenges || 0) + 1; } }       // UNLOCK-17: a Challenge done is an Achievement
  T.elitesKilled = (T.elitesKilled || 0) + (r.elitesKilled || 0);       // UNLOCK-14: elite kills in total (Hale)
  T.kills += r.kills || 0; T.chests += r.chestsOpened || 0; T.vases += r.vasesBroken || 0; T.runs += 1; T.bossKills += r.bossKills || 0;
  T.stagesCleared = (T.stagesCleared || 0) + (r.stagesCleared || 0); T.fusions = (T.fusions || 0) + (r.fusions || 0); T.godFusions = (T.godFusions || 0) + (r.godFusions || 0); T.wardenKills = (T.wardenKills || 0) + (r.wardenKilled ? 1 : 0);
  mx('level', r.level); mx('timeSurvived', r.timeSurvived); mx('overtimeSeconds', r.overtimeSeconds); mx('trapsSet', r.trapsSet); mx('stagesCleared', r.stagesCleared); mx('tomeLevel', r.tomeLevel);
  if ((r.bossKills || 0) > 0 && !(r.spellsSet > 0)) B.bareBossKill = 1;       // Bare Hands: a gate boss with no Spell set
  if (r.teach) { for (const k of Object.keys(r.teach.t || {})) T[k] = (T[k] || 0) + (r.teach.t[k] || 0); for (const k of Object.keys(r.teach.b || {})) mx(k, r.teach.b[k]); }       // the item unlock tasks' counters (UNLOCK-19, src/sim/teach.js)
  for (const k of Object.keys(r.tf || {})) if (TF_BEST.has(k)) mx(k, r.tf[k]); else T[k] = (T[k] || 0) + (r.tf[k] || 0);       // the earned tomes' counters: a best keeps the best run, a total adds up
  if (r.difficulty === 'hard') mx('hardStages', r.stagesCleared); if (r.difficulty === 'medium' && r.mode === 'run' && (r.stagesCleared || 0) >= 2) B.mediumFull = 1;       /* Medium is two acts (RUN-23) */
  for (const k of r.keys || []) meta.keys[k] = (meta.keys[k] || 0) + 1;
  for (const o of r.oathsKept || []) meta.oathCount[o] = (meta.oathCount[o] || 0) + 1;
  unseal(meta, r.oathsKept); r.newSeals = unseal(meta, r.sealsCracked);       // keeping an Oath also proves it; r.newSeals lists the seals this run broke, for the results screen
  if (r.duelist) { const m = meta.mastery[r.duelist] || (meta.mastery[r.duelist] = { runs: 0, kills: 0 }); m.runs += 1; m.kills += r.kills || 0; if (win) m.wins = (m.wins || 0) + 1; if (r.ride && (r.ride.bestCombo || 0) > (m.combo || 0)) m.combo = r.ride.bestCombo; if (r.tf && (r.tf.tfSnaps | 0) > (m.snaps || 0)) m.snaps = r.tf.tfSnaps | 0; }       // wins and best combo per character: the Wardrobe's skins and boards read them
  { const L = meta.recent || (meta.recent = []); L.unshift({ map: r.map || 'ruins', difficulty: r.difficulty || 'easy', duelist: r.duelist || '', won: !!win, score: Math.round(r.score || 0), seconds: Math.round(r.timeSurvived || 0), god: r.godBeaten || null }); if (L.length > 20) L.length = 20; }       // the last 20 runs, for Records
  if (r.parks) applyParks(meta, r.parks);
  if (r.map) {
    const rec = meta.maps[mapKey(r.map, r.difficulty, r.mode)] || (meta.maps[mapKey(r.map, r.difficulty, r.mode)] = { bestScore: 0, bestTime: 0, cleared: [] });
    if (win && r.mode === 'run' && r.map === 'ruins' && r.difficulty === 'hard' &&
        r.seatWon78 >= 1 && r.seatWon78 <= 4 && r.seatWon78 === (rec.seats78 | 0) + 1)
      rec.seats78 = r.seatWon78;
    if ((r.score || 0) > rec.bestScore) rec.bestScore = r.score;
    if ((r.stagesCleared | 0) > (rec.stages | 0)) rec.stages = r.stagesCleared | 0;       // the most stages cleared there: 1 means the evening began, 2 the night (duelist select reads it)
    if (win) { if (!rec.bestTime || r.timeSurvived < rec.bestTime) rec.bestTime = r.timeSurvived; if (r.duelist && !rec.cleared.includes(r.duelist)) rec.cleared.push(r.duelist); if (r.mode === 'run') unlockAfterClear(meta, r.map, r.difficulty); }
  }
  return evaluateQuests(meta);
}
// park objectives (DECIDED 2 Dec, park-objectives-pickups-1202.md): card shards and keepsakes are kept across runs; a cleared park is stamped on its map for good and counts
// toward the map's feats (parkFeat). The feats' unlocks (UNLOCK-01: a finished feat makes its thing buyable for gold) and what three shards buy are not built yet.
export function applyParks(meta, P) {
  const add = (k, ids) => { const L = meta[k] || (meta[k] = []); for (const id of ids || []) if (!L.includes(id)) L.push(id); };
  add('shards', P.shards); add('keepsakes', P.keepsakes); add('parkUnlocks', P.unlocks);       // parkUnlocks: what a park's guardian spot gave (src/sim/parkfoes.js), kept as the shards are
  if (P.cleared && P.cleared.length) { const M = meta.parksCleared || (meta.parksCleared = {}), L = M[P.map] || (M[P.map] = []); for (const id of P.cleared) if (!L.includes(id)) L.push(id); }
}
export const parkFeat = (meta, map) => ((meta.parksCleared && meta.parksCleared[map]) || []).length;
export { MAPS, DUELIST_INFO, MASTERY };

// UNLOCK-17: a map's Challenges open once the run was won on Hard there (its sky arena boss beaten); the hunt for its secret duelist opens after that AND every listed Challenge is done
export const hardWon = (meta, map) => { const r = mapRecord(meta, map, 'hard', 'run'); return (r.bestTime || 0) > 0 || (r.cleared || []).length > 0; };
export const challengesOpen = (meta, map) => hardWon(meta, map);
export const challengeDone = (meta, map, id) => !!(meta.challenges && meta.challenges[map] && meta.challenges[map][id]);
export const huntOpen = (meta, map, ids) => hardWon(meta, map) && (ids || []).every(id => challengeDone(meta, map, id));
