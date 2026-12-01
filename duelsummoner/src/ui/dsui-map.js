// What the UI kit (src/ui/kit) and the game's save say to each other. Pure: no DOM, no kit. The kit keeps its own state (gold, unl, ranks, opt);
// these functions fill it from the save and carry what the player bought or set back into the save.
import { DECK_BOX } from '../data/meta.js';
import { SYSTEMS, SYSTEM_BY_ID } from '../data/systems.js';
import { hasSystem } from '../core/meta.js';
import { courtMeta } from '../core/court.js';
import { COURT_GODS } from '../data/court.js';

export const UPGRADE_KEYS = Object.keys(DECK_BOX);       // the kit's twelve upgrades stand in the same order, so a rank is stored by position
export const SYSTEM_IDS = SYSTEMS.map(s => s.id);

// ---- lore: the kit opens line 2 at ten summons and line 3 at level 10, by display name ----
// summoned = runs a creature was summoned in (meta.sumRuns), maxed = it reached level 10 (meta.sumBest). Keyed by the game's name and by the roster's older name.
export function loreFromSave(meta, names) {
  const summoned = {}, maxed = {}, nm = id => [names(id)].flat().filter(Boolean);
  for (const id of new Set([...Object.keys(meta.sumRuns || {}), ...Object.keys(meta.sumBest || {})])) for (const n of nm(id)) { summoned[n] = Math.max(summoned[n] || 0, (meta.sumRuns || {})[id] || 0); if (((meta.sumBest || {})[id] || 0) >= 10) maxed[n] = true; }
  return { summoned, maxed };
}

// ---- gold, unlocks, ranks ----
export function kitStateFromSave(save) {
  const meta = save.meta, unl = {}, ranks = {};
  for (const id of SYSTEM_IDS) if (hasSystem(meta, id)) unl[id] = true;
  const court = courtMeta(meta); for (const g of COURT_GODS) { if (court.beaten[g]) unl['beat-' + g] = true; if (court.bought[g]) unl['god-' + g] = true; }       // a god beaten, and its use bought, as the kit's rows
  UPGRADE_KEYS.forEach((k, i) => { const r = Math.min(5, (meta.deck && meta.deck[k]) || 0); if (r > 0) ranks[i] = r; });
  return { gold: Math.max(0, Math.floor(save.starChips || 0)), unl, ranks };
}
// the kit has bought or refunded something: copy it into the save. Only what the game has behind it is taken (a system whose needs are owned, a rank 0 to 5).
// Returns true when the save changed.
export function applyKitToSave(save, S) {
  const meta = save.meta; let changed = false;
  const owned = (meta.systems || (meta.systems = []));
  for (let pass = 0; pass < SYSTEM_IDS.length; pass++) {       // a chain (zone II, then III) can arrive in one go
    let again = false;
    for (const id of SYSTEM_IDS) {
      if (!(S.unl && S.unl[id]) || owned.includes(id)) continue;
      if (!SYSTEM_BY_ID[id].needs.every(n => owned.includes(n))) continue;
      owned.push(id); changed = again = true;
    }
    if (!again) break;
  }
  { const court = courtMeta(meta); for (const g of COURT_GODS) if (S.unl && S.unl['god-' + g] && court.beaten[g] && !court.bought[g]) { court.bought[g] = true; changed = true; } }       // only a beaten god can be bought; the gold is taken below
  if (!meta.deck) meta.deck = {};
  UPGRADE_KEYS.forEach((k, i) => { const r = Math.max(0, Math.min(5, Math.floor((S.ranks && S.ranks[i]) || 0))); if ((meta.deck[k] || 0) !== r) { meta.deck[k] = r; changed = true; } });
  const g = Math.max(0, Math.floor(+S.gold || 0)); if (Number.isFinite(g) && g !== save.starChips) { save.starChips = g; changed = true; }
  return changed;
}
// the kit's own prices become the game's prices (the kit's are stand-ins)
export function priceTable() {
  const sys = {}; for (const s of SYSTEMS) sys[s.id] = s.cost;
  return { sys, deck: UPGRADE_KEYS.map(k => DECK_BOX[k].cost.slice()) };
}

// ---- options ----
// each kit row: [get(settings, dflt) -> kit value, set(settings, kit value)]. dflt(id) is the device default of a settings row.
const pick = (v, list, d = 0) => { const i = list.indexOf(v); return i < 0 ? d : i; };
const FPS = [30, 60, 120], GFX = ['low', 'medium', 'high'], GLYPH = ['auto', 'letters', 'shapes', 'plain'], FOLLOW = ['off', 'gentle', 'strong'], SHAKE = [0, 40, 80];
const slider = (key, lo, hi) => [(s, d) => { const v = s[key] !== undefined ? s[key] : d(key); return Math.round((Math.max(lo, Math.min(hi, +v || lo)) - lo) / (hi - lo) * 100); }, (s, k) => { s[key] = Math.round((lo + (hi - lo) * k / 100) / 5) * 5; }];
export const OPT_ROWS = {
  camSpeed: [(s, d) => Math.round(((s.lookSpeed !== undefined ? s.lookSpeed : d('lookSpeed')) || 5) * 10), (s, k) => { s.lookSpeed = Math.max(1, Math.min(10, Math.round(k / 10))); }],
  invert: [(s, d) => ((s.invertLook !== undefined ? s.invertLook : d('invertLook')) === 'none' ? 0 : 1), (s, k) => { s.invertLook = k ? 'vertical' : 'none'; }],
  follow: [(s, d) => pick(s.camAssist !== undefined ? s.camAssist : d('camAssist'), FOLLOW, 0), (s, k) => { s.camAssist = FOLLOW[k] || 'off'; }],
  vibe: [(s, d) => ((s.vibration !== undefined ? s.vibration : d('vibration')) > 0 ? 1 : 0), (s, k) => { s.vibration = k ? 70 : 0; }],
  icons: [(s, d) => pick(s.glyphs !== undefined ? s.glyphs : d('glyphs'), GLYPH, 0), (s, k) => { s.glyphs = GLYPH[k] || 'auto'; }],
  assist: [(s, d) => ((s.rideHelpers !== undefined ? s.rideHelpers : d('rideHelpers')) === 'off' ? 0 : 1), (s, k) => { s.rideHelpers = k ? 'on' : 'off'; }],
  vMaster: [(s, d) => (s.volMaster !== undefined ? s.volMaster : d('volMaster')), (s, k) => { s.volMaster = k; }],
  vMusic: [(s, d) => (s.volMusic !== undefined ? s.volMusic : d('volMusic')), (s, k) => { s.volMusic = k; }],
  vFx: [(s, d) => (s.volBattle !== undefined ? s.volBattle : d('volBattle')), (s, k) => { s.volBattle = s.volRewards = s.volWorld = k; }],
  vMenu: [(s, d) => (s.volInterface !== undefined ? s.volInterface : d('volInterface')), (s, k) => { s.volInterface = k; }],
  gfx: [(s, d) => pick(s.detail !== undefined ? s.detail : d('detail'), GFX, 2), (s, k) => { s.detail = GFX[k] || 'high'; }],
  fps: [(s, d) => { const v = s.frameRate !== undefined ? s.frameRate : d('frameRate'); return v === 'match' ? 2 : pick(+v, FPS, 1); }, (s, k) => { s.frameRate = FPS[k] || 60; }],
  fov: [(s, d) => Math.round((Math.max(80, Math.min(115, +(s.fov !== undefined ? s.fov : 100) || 100)) - 80) / 35 * 100), (s, k) => { s.fov = Math.round((80 + 35 * k / 100) / 5) * 5; }],
  shake: [(s) => { const v = s.shake !== undefined ? s.shake : 80; return v <= 0 ? 0 : v < 60 ? 1 : 2; }, (s, k) => { s.shake = SHAKE[k] === undefined ? 80 : SHAKE[k]; }],
  dmg: [(s, d) => ((s.damageNumbers !== undefined ? s.damageNumbers : d('damageNumbers')) === 'off' ? 0 : 1), (s, k) => { s.damageNumbers = k ? 'all' : 'off'; }],
  marker: [(s, d) => ((s.duelistMarker !== undefined ? s.duelistMarker : d('duelistMarker')) === false ? 0 : 1), (s, k) => { s.duelistMarker = !!k; }],
  reduce: [(s) => (s.reduceMotion ? 1 : 0), (s, k) => { s.reduceMotion = !!k; }]
};
export const optFromSettings = (settings, dflt) => { const d = dflt || (() => undefined), out = {}; for (const k in OPT_ROWS) out[k] = OPT_ROWS[k][0](settings || {}, d); return out; };
// one kit "k=v" change into the settings; returns false for a row the game does not have
export function applyOpt(settings, arg) {
  const m = /^([A-Za-z]+)=(-?\d+)$/.exec(String(arg || '')); if (!m || !OPT_ROWS[m[1]]) return false;
  OPT_ROWS[m[1]][1](settings, +m[2]); return true;
}

// ---- a run's build, for the pause screen and the HUD ----
const RAR = { common: 'c', uncommon: 'u', rare: 'r', epic: 'e', legendary: 'l', mythic: 'm' };
export const rarCode = r => RAR[String(r || 'common').toLowerCase()] || 'c';
// field.monsters[i] = {id, level, rar} or null; names and pictures come from the callbacks so this stays pure
export function handFromField(monsters, dress) {
  const out = [null, null, null, null];
  (monsters || []).slice(0, 4).forEach((m, i) => { if (!m) return; const d = dress(m); out[i] = { n: d.name, lv: Math.max(1, Math.min(10, m.level | 0 || 1)), r: rarCode(m.rar), main: i === 0 && !d.fus, fus: !!d.fus, id: d.art || '', el: d.el || 'dark' }; });
  return out;
}
export function spellsFromField(spells, dress) {
  const out = [null, null, null, null];
  (spells || []).slice(0, 4).forEach((s, i) => { if (!s) return; const d = dress(s); out[i] = { id: d.id, lv: Math.max(1, s.level | 0 || 1), tot: d.tot }; });
  return out;
}
