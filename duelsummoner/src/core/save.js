// One local save file with a version number, written after every run (and, later, every purchase).
// records are kept per duelist: longest time survived, most kills, highest level.
import { migrateSwitches } from './switches.js';
import { defaultMeta, migrateDiffUnlock, migrateSeals, migrateLadder, migrateSystems, migrateStarters, migrateTomes } from './meta.js';
import { STARTER } from '../data/starter.js';
export const SAVE_VERSION = 4;       // v4: the unlock ladder (stagesOpen, unlockedBoons, unlockedPickups, itemsFound), migrated so an older save keeps everything it owned; v3: difficulty unlock order       // v3: difficulty unlock order (meta.diffUnlock, migrated from the map records)

export function freshSave() { return { v: SAVE_VERSION, records: {}, starChips: 0, runs: 0, bossKills: 0, meta: defaultMeta(), settings: defaultSettings() }; }
// In memory `settings` is the resolved flat object the game reads (defaults plus the player's overrides). On disk (v2) it is overrides only, under the spec names (camShake, not shake),
// so a default that changes later reaches every player who never touched the row.
export function defaultSettings() { return { reduceMotion: false, shake: 80, difficulty: 'easy', fov: 100, fpsCap: 60, detail: 'auto' }; }
const V1_DEFAULTS = { reduceMotion: false, shake: 100, difficulty: 'medium', fov: 100, fpsCap: 60 };
const TO_DISK = { shake: 'camShake' }, FROM_DISK = { camShake: 'shake' };
export function overridesOf(settings) { const d = defaultSettings(), out = {}; for (const k in settings) if (settings[k] !== d[k] && settings[k] !== undefined) out[TO_DISK[k] || k] = settings[k]; return out; }
export function resolveSettings(ov) { const out = defaultSettings(); for (const k in (ov || {})) out[FROM_DISK[k] || k] = ov[k]; return out; }
// v1 to v2: keep everything, drop settings equal to the v1 defaults (they are not overrides), rename shake to camShake.
export function migrateV1(s) { const out = Object.assign({}, s, { v: 2 }), ov = {}, old = s.settings || {}; for (const k in old) if (old[k] !== V1_DEFAULTS[k] || k === 'shake') ov[TO_DISK[k] || k] = old[k]; out.settings = ov; return out; }       // a v1 player keeps the shake they had (the new-save default is 80)
function withDefaults(s) {                                           // older saves gain new fields without losing progress
  const d = freshSave(), out = Object.assign(d, s), m = defaultMeta();
  out.meta = Object.assign(m, s.meta || {}); out.meta.totals = Object.assign(m.totals, (s.meta && s.meta.totals) || {}); out.meta.deck = Object.assign({}, (s.meta && s.meta.deck) || {});
  out.settings = resolveSettings(s.settings);
  if (!(s.meta && s.meta.oathsOpen)) { out.meta.oathsOpen = undefined; migrateSeals(out.meta); }       // a save from before the seals: Oaths already kept stay open, the rest are sealed
  if (!(s.meta && s.meta.diffUnlock)) { out.meta.diffUnlock = undefined; migrateDiffUnlock(out.meta); }       // a save from before the unlock order
  const had = s.meta || {}, hadLadder = !!had.stagesOpen;
  if (!had.shelf) { out.meta.systems = had.systems; if ((had.totals || {}).runs > 0 || (had.questsDone || []).length > 0 || (had.systems || []).length > 0) migrateSystems(out.meta); else { out.meta.systems = []; out.meta.shelf = 1; } }       // a save from before the staged tools keeps the ones it has earned
  if (!hadLadder) { out.meta.stagesOpen = undefined; out.meta.unlockedItems = (had.unlockedItems || []).slice(); out.meta.unlockedCards = (had.unlockedCards || []).slice(); out.meta.duelists = (had.duelists || ['kael']).slice(); migrateLadder(out.meta); }       // a save from before the ladder keeps what it had
  if (hadLadder || !((had.totals || {}).runs > 0 || (had.questsDone || []).length > 0)) { for (const c of STARTER.cards) if (!out.meta.unlockedCards.includes(c)) out.meta.unlockedCards.push(c); for (const c of STARTER.items) if (!out.meta.unlockedItems.includes(c)) out.meta.unlockedItems.push(c); }       // a fresh or current save gains the starter lists; an old one keeps exactly what it had
  for (const c of STARTER.items) if (!out.meta.unlockedItems.includes(c)) out.meta.unlockedItems.push(c);       // 5 Dec: the older items left the game, so every save holds the 30 starting items (ITEM-03), whatever it owned before
  migrateTomes(out.meta);       // 5 Dec: the old Spells became tomes
  migrateSwitches(out.meta);       // 12 Dec (UNLOCK-18): a starter switched off before the lock is On again, and no rarity or Sleeve pool is left all Off
  out.meta.starters = had.starters; migrateStarters(out.meta);       // the free duelists are Wend and Senna (a save from before gives Kael back)
  return out;
}

// Storage goes through the host (src/core/host.js); this file is pure.
export function loadSave(host) {
  const s = host.save.load();
  if (!s) return freshSave();
  if (s.v > SAVE_VERSION) { const f = freshSave(); f._readOnly = true; return f; }       // a save from a newer build: shown as fresh, never written over
  if (s.v === 1) return withDefaults(Object.assign(migrateV1(s), { v: SAVE_VERSION }));
  if (s.v === 2 || s.v === 3) return withDefaults(Object.assign({}, s, { v: SAVE_VERSION }));
  if (s.v !== SAVE_VERSION) return freshSave();
  return withDefaults(s);
}
export function writeSave(host, save) { if (save._readOnly) return false; const o = Object.assign({}, save, { v: SAVE_VERSION, settings: overridesOf(save.settings) }); return host.save.write(o); }

// Applies one finished run. Returns { record, newBest } so the results screen can say "NEW BEST".
export function recordRun(host, save, duelist, run) {
  const r = save.records[duelist] || { bestTime: 0, mostKills: 0, highestLevel: 0, runs: 0, bossKills: 0 };
  const newBest = run.time > r.bestTime;
  r.bestTime = Math.max(r.bestTime, run.time); r.mostKills = Math.max(r.mostKills, run.kills); r.highestLevel = Math.max(r.highestLevel, run.level);
  r.runs++; if (run.bossKilled) { r.bossKills++; save.bossKills++; }
  save.records[duelist] = r; save.runs++; save.starChips += run.chips || 0; { const T = save.meta && save.meta.totals; if (T) T.gold = (T.gold || 0) + (run.chips || 0); }       // gold banked in all, for Records
  writeSave(host, save);
  return { record: r, newBest };
}

