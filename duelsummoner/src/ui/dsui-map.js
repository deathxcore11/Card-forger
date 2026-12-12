// What the UI kit (src/ui/kit) and the game's save say to each other. Pure: no DOM, no kit. The kit keeps its own state (gold, unl, ranks, opt);
// these functions fill it from the save and carry what the player bought or set back into the save.
import { copyEff } from '../sim/copies.js';       // ITEM-01: a held item's card shows the copies and the next copy's strength
import { TOMES, kitTotal } from '../data/tomes.js';
import { sleeveMaxed } from '../sim/sleeveCaps.js';
import { DECK_BOX } from '../data/meta.js';
import { SYSTEMS, SYSTEM_BY_ID } from '../data/systems.js';
import { hasSystem, diffUnlocked, mapRecord, mapOpen, statValue } from '../core/meta.js';
import { courtMeta, duelistOpen } from '../core/court.js';
import { duelMeta } from '../core/duelists.js';
import { DUELISTS } from '../data/cards.js';
import { CAST } from '../data/duelists.js';
import { FEAT_OF } from '../data/unlockFeats.js';
import { MAPS } from '../data/progress.js';
import { COURT_GODS, COURT_STARTERS } from '../data/court.js';
import { ITEMS as ITEMS_M, liveItem as liveItemM } from '../data/items.js';
import { SLEEVE_FAMILIES, sleeveFamily } from '../data/sleeves.js';
import { QUESTS as QUESTS_M } from '../data/quests.js';
import { questProgress as qProg, claimPrice, isReady } from '../core/meta.js';
import { switchOf, refuse, isStarter, setCount, switchSummary } from '../core/switches.js';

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
  for (const id of meta.duelists || []) if (!COURT_STARTERS.includes(id)) unl['duel-' + id] = true;       // a duelist whose use is bought (or an older save's own)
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
  { const M = duelMeta(meta), L = meta.duelists || (meta.duelists = []); for (const id of Object.keys(M.earned)) if (S.unl && S.unl['duel-' + id] && !L.includes(id)) { L.push(id); changed = true; } }       // only an earned duelist's use can be bought (duelist select's Wake); the gold is taken below
  if (!meta.deck) meta.deck = {};
  UPGRADE_KEYS.forEach((k, i) => { const r = Math.max(0, Math.min(5, Math.floor((S.ranks && S.ranks[i]) || 0))); if ((meta.deck[k] || 0) !== r) { meta.deck[k] = r; changed = true; } });
  const g = Math.max(0, Math.floor(+S.gold || 0)); if (Number.isFinite(g) && g !== save.starChips) { save.starChips = g; changed = true; }
  return changed;
}
// the game's prices (the Bible's chapter 18) are the ones the kit shows
export function priceTable() {
  const sys = {}; for (const s of SYSTEMS) sys[s.id] = s.cost;
  return { sys, deck: UPGRADE_KEYS.map(k => DECK_BOX[k].cost.slice()) };
}

// ---- options ----
// each kit row: [get(settings, dflt) -> kit value, set(settings, kit value)]. dflt(id) is the device default of a settings row.
const pick = (v, list, d = 0) => { const i = list.indexOf(v); return i < 0 ? d : i; };
const FXOP = ['auto', 100, 75, 50, 25], FPS = [30, 60, 120], GFX = ['low', 'medium', 'high'], GLYPH = ['auto', 'letters', 'shapes', 'plain'], FOLLOW = ['off', 'gentle', 'strong'], SHAKE = [0, 40, 80];
const slider = (key, lo, hi) => [(s, d) => { const v = s[key] !== undefined ? s[key] : d(key); return Math.round((Math.max(lo, Math.min(hi, +v || lo)) - lo) / (hi - lo) * 100); }, (s, k) => { s[key] = Math.round((lo + (hi - lo) * k / 100) / 5) * 5; }];
export const OPT_ROWS = {
  camSpeed: [(s, d) => Math.round(((s.lookSpeed !== undefined ? s.lookSpeed : d('lookSpeed')) || 5) * 10), (s, k) => { s.lookSpeed = Math.max(1, Math.min(10, Math.round(k / 10))); }],
  invert: [(s, d) => ((s.invertLook !== undefined ? s.invertLook : d('invertLook')) === 'none' ? 0 : 1), (s, k) => { s.invertLook = k ? 'vertical' : 'none'; }],
  follow: [(s, d) => pick(s.camAssist !== undefined ? s.camAssist : d('camAssist'), FOLLOW, 0), (s, k) => { s.camAssist = FOLLOW[k] || 'off'; }],
  vibe: [(s, d) => ((s.vibration !== undefined ? s.vibration : d('vibration')) > 0 ? 1 : 0), (s, k) => { s.vibration = k ? 70 : 0; }],
  icons: [(s, d) => pick(s.glyphs !== undefined ? s.glyphs : d('glyphs'), GLYPH, 0), (s, k) => { s.glyphs = GLYPH[k] || 'auto'; }],
  tHand: [(s) => (s.touchHand === 'left' ? 1 : 0), (s, k) => { s.touchHand = k ? 'left' : 'right'; }],       // the kit's touch layer (RIDE-20): which thumb has the buttons, their size, and a stick that floats or stays put
  tSize: [(s, d) => { const v = s.touchSize !== undefined ? s.touchSize : d('touchSize'); return v === 'small' ? 0 : v === 'large' ? 2 : 1; }, (s, k) => { s.touchSize = ['small', 'medium', 'large'][k] || 'medium'; }],
  tStick: [(s) => (s.touchStick === 'fixed' ? 1 : 0), (s, k) => { s.touchStick = k ? 'fixed' : 'floating'; }],
  assist: [(s, d) => ((s.rideHelpers !== undefined ? s.rideHelpers : d('rideHelpers')) === 'off' ? 0 : 1), (s, k) => { s.rideHelpers = k ? 'on' : 'off'; }],
  vMaster: [(s, d) => (s.volMaster !== undefined ? s.volMaster : d('volMaster')), (s, k) => { s.volMaster = k; }],
  vMusic: [(s, d) => (s.volMusic !== undefined ? s.volMusic : d('volMusic')), (s, k) => { s.volMusic = k; }],
  vFx: [(s, d) => (s.volBattle !== undefined ? s.volBattle : d('volBattle')), (s, k) => { s.volBattle = s.volRewards = s.volWorld = k; }],
  vMenu: [(s, d) => (s.volInterface !== undefined ? s.volInterface : d('volInterface')), (s, k) => { s.volInterface = k; }],
  gfx: [(s, d) => pick(s.detail !== undefined ? s.detail : d('detail'), GFX, 2), (s, k) => { s.detail = GFX[k] || 'high'; }],
  fps: [(s, d) => { const v = s.frameRate !== undefined ? s.frameRate : d('frameRate'); return v === 'match' ? 2 : pick(+v, FPS, 1); }, (s, k) => { s.frameRate = FPS[k] || 60; }],
  fov: [(s, d) => Math.round((Math.max(80, Math.min(115, +(s.fov !== undefined ? s.fov : 100) || 100)) - 80) / 35 * 100), (s, k) => { s.fov = Math.round((80 + 35 * k / 100) / 5) * 5; }],
  shake: [(s) => { const v = s.shake !== undefined ? s.shake : 80; return v <= 0 ? 0 : v < 60 ? 1 : 2; }, (s, k) => { s.shake = SHAKE[k] === undefined ? 80 : SHAKE[k]; }],
  fxop: [(s, d) => pick(s.fxOpacity !== undefined ? s.fxOpacity : d('fxOpacity'), FXOP, 0), (s, k) => { s.fxOpacity = FXOP[k] === undefined ? 'auto' : FXOP[k]; }],       // Effects opacity (5 Dec plan)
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
// the kit draws the Spells (its ids are 'cd-' plus the game's id): the tomes of the 5 Dec plan, each counted in its own unit (src/data/tomes.js kitUnit)
export const spellKitId = id => (TOMES[id] ? 'cd-' + id : null);
export const spellKitTotal = (id, sum) => kitTotal(id, sum);
// spells the kit has no picture or unit for stay out of its zones (the old text line names them); the rest keep their order
export function spellsFromField(spells, dress) {
  const out = [null, null, null, null]; let n = 0;
  for (const s of spells || []) { if (!s || n > 3) continue; const d = dress(s); if (!d || !d.id) continue; out[n++] = { id: d.id, lv: Math.max(1, s.level | 0 || 1), tot: d.tot, ...(d.mx ? { mx: 1 } : {}) }; }
  return out;
}
export const dressSpellForKit = (s, g) => { const id = spellKitId(s.id); return id ? { id, tot: spellKitTotal(s.id, s.sum === undefined ? s.level : s.sum), mx: !!(g && sleeveMaxed(g, s.id)) } : null; };       // mx: its stat is full, the zone reads MAX (src/sim/sleeveCaps.js)       // the sum of the steps held

// ---- the run HUD: values for ui.set, and what changed in the zones since the last frame ----
export function hudValues(g, text) {
  const p = g.p, mx = Math.max(1, p.maxHp || 1), hp = Math.max(0, Math.ceil(p.hp));
  return { lp: hp, lpMax: Math.round(p.maxHp), lpPct: Math.round(Math.min(100, hp / mx * 100)), low: hp / mx < 0.3, level: g.level | 0, xpPct: g.xpNeed > 0 ? Math.round(Math.min(100, g.xpCur / g.xpNeed * 100)) : 0,
    clock: text.clock, area: text.area, runGold: g.coins | 0, kills: g.kills | 0, stakes: Math.round(g.stakes || 0) / 100 };
}
// prev and next are four-place hands from handFromField. Ops: summon (a zone fills), level (n levels in a zone), fuse (a zone becomes a Fusion while another empties), set (anything else: redraw the zones)
export function handOps(prev, next) {
  const ops = [], used = new Set();
  for (let i = 0; i < 4; i++) { const a = prev[i], b = next[i]; if (!(a && b && a.n !== b.n && b.fus)) continue;
    const j = [0, 1, 2, 3].find(k => k !== i && !used.has(k) && prev[k] && !next[k]); if (j === undefined) continue;
    used.add(i); used.add(j); ops.push({ op: 'fuse', a: Math.min(i, j), b: Math.max(i, j), entry: b }); }
  for (let i = 0; i < 4; i++) { if (used.has(i)) continue; const a = prev[i], b = next[i];
    if (!a && b) ops.push({ op: 'summon', i, entry: b });
    else if (a && b && a.n === b.n && b.lv > a.lv) ops.push({ op: 'level', i, n: b.lv - a.lv, entry: b });
    else if (a && b && (a.n !== b.n || b.lv < a.lv || a.id !== b.id)) ops.push({ op: 'set', i });
    else if (a && !b) ops.push({ op: 'set', i }); }
  return ops;
}
export function spellOps(prev, next) {
  const ops = [];
  for (let i = 0; i < 4; i++) { const a = prev[i], b = next[i];
    if (b && (!a || a.id !== b.id)) ops.push({ op: 'spell', id: b.id, fresh: true, tot: b.tot, lv: b.lv });
    else if (b && b.lv > a.lv) ops.push({ op: 'spell', id: b.id, step: (b.tot || 0) - (a.tot || 0), lv: b.lv });
    else if (!b && a) ops.push({ op: 'set', i }); }
  return ops;
}
export const handKey = h => h.map(m => (m ? m.n + ':' + m.lv + ':' + m.id : '-')).join('|');
export const spellKey = h => h.map(m => (m ? m.id + ':' + m.lv + (m.mx ? 'M' : '') : '-')).join('|');

// ---- level-up, shrine and chest offers: which ones the kit shows, and the cards it is given ----
const LADDER = ['c', 'u', 'r', 'e', 'm'], ROLL = { common: 'c', uncommon: 'u', rare: 'r', epic: 'e', legendary: 'm', mythic: 'm' };
export const rollCode = r => ROLL[String(r || 'common').toLowerCase()] || 'c';
/* ITEM-07: a summon's roll climbs Common, Uncommon, Rare, Epic, Mythic; everything else (items, coins, the Reactor's Overcharge, the Final Altar) climbs the game's own four, Common, Rare, Epic, Legendary */
const LADDER_ITEM = ['c', 'r', 'e', 'l'], ROLL_ITEM = { common: 'c', uncommon: 'c', rare: 'r', epic: 'e', legendary: 'l', mythic: 'l' };
export const itemCode = r => ROLL_ITEM[String(r || 'common').toLowerCase()] || 'c';
const summonCard = c => c.kind === 'monster' || c.kind === 'fusion' || c.kind === 'spell';       // a Sleeve rolls like a summon (the kit's own Sleeve cards use LAD_ROLL)
const ZN = ['I', 'II', 'III', 'IV'];
const oneSentence = s => { s = String(s || '').replace(/<[^>]*>/g, ''); const m = /^(.*?[.!?])(\s|$)/.exec(s); return m ? m[1] : s; };
// 'levelup', 'shrine', 'witness', 'chest', or null when the old screen keeps the offer (shops, the Broker, altars, card chests)
export function offerScreenFor(o, hasItem, hasArt) {
  if (!o) return null;
  if (o.type === 'level') return 'levelup';
  if (o.type === 'blessing') return 'shrine';
  if (o.type === 'item' && o.cards && o.cards.length && o.cards.every(c => c.kind === 'item' && hasItem && hasItem(c.id))) return 'witness';       // the free item picks (Witness Stones, a park's prize, the Press): the kit's card screen, as a level-up
  if (o.type === 'shop' && o.cards && o.cards.length && o.cards.length <= 4 && o.cards.every(c => c.kind === 'item' && hasItem && hasItem(c.id))) return 'broker';       // the Relic Broker's stall, on the same picture cards
  if ((o.type === 'fusion' || o.type === 'reactor') && o.cards && o.cards.length && o.cards.length <= 4 && hasArt && o.cards.every(c => hasArt(c))) return 'fusepick';       // a chest's Fusion choice (two parents at level 10) or the Fusion Reactor
  if (o.type === 'altar' && o.cards && o.cards.length && hasArt && o.cards.every(c => (c.kind === 'tribute' || c.kind === 'banish') && hasArt(c))) return 'altar';       // the Altar of Tribute (a long one slides sideways)
  if (o.type === 'final' && o.cards && o.cards.length && o.cards.length <= 4 && hasArt && o.cards.every(c => c.kind === 'final' && hasArt(c))) return 'finalpick';       // the Final Altar at the end of a won run: only once its pictures exist (no stand-ins)
  if (o.type === 'chest' && o.itemChest && o.cards && o.cards.length === 1 && o.cards[0].kind === 'item' && hasItem && hasItem(o.cards[0].id)) return 'chest';
  return null;
}
// look(c) gives {name, text, art, el, zone} for a card of the game's offer; zone is the index of the zone it touches or -1
export function offerCardsFromGame(o, look, elColour) {
  return (o.cards || []).map(c => {
    const d = look(c) || {}, L = summonCard(c) ? LADDER : LADDER_ITEM, r = summonCard(c) ? rollCode(c.rarity) : itemCode(c.rarity), lad = L.slice(0, L.indexOf(r) + 1), z = d.zone >= 0 ? ZN[d.zone] : '';
    const spell = c.kind === 'spell' || c.kind === 'trap' || c.kind === 'oneshot';
    const line = c.kind === 'blessing' ? (c.lineLabel || 'Blessing') : c.kind === 'fusion' ? 'Fusion' : c.kind === 'monster' ? (c.isNew ? 'New summon' + (z ? ' · takes zone ' + z : '') : 'Summon' + (z ? ' · zone ' + z : '') + ' · L' + Math.max(1, (c.to | 0) - 1) + ' → L' + (c.to | 0))
      : spell ? (c.isNew ? 'Sleeve · new' : 'Sleeve') + (z ? ' · slot ' + z : '') + (c.to > 1 ? ' · L' + (c.to - 1) + ' → L' + c.to : '') : c.kind === 'item' ? 'Item' + (c.to > 1 ? ' · you hold ' + (c.to - 1) + ' · next ×' + +copyEff(c.to).toFixed(1) : '') : c.kind === 'coins' ? 'Tribute · +' + (c.amount | 0) : c.kind === 'overcharge' ? 'Overcharge' : String(c.kind || '');
    const swap = c.swapFor ? (c.kind === 'monster' ? 'New summon' : 'New Sleeve') + ' · replaces ' + (d.swapName || (c.kind === 'monster' ? 'zone ' : 'slot ') + z) : '';       // a swap card (a full field): what it puts out is on the card
    return { id: d.art || '', n: d.name || String(c.id), line: swap || line, t: oneSentence(c.text || d.text), r, lad: c.kind === 'blessing' ? [] : lad, elc: (elColour && elColour(d.el)) || (c.kind === 'blessing' ? '#ffd27a' : '#e9c46a'), what: 'pick' };
  });
}
// the chest's kind for the kit: 0 Card Chest, 1 Sealed Chest, 2 Trophy Chest
export const chestKindOf = ch => (ch && ch.trophy ? 2 : ch && (ch.kind === 'sealed' || ch.guaranteed) ? 1 : 0);
// the chest screen's line under its name: how this chest came to you (owner, 10 Dec: a chest is a drop or found at its spot, never bought)
// (the chest's big moment, 10 Dec: one short line in the player's words over the chest's name; never "free", never a price)
export const chestLineOf = ch => !ch ? '' : ch.park ? "You met the place's goal" : ch.seal ? 'A seal set lit' : ch.trophy ? 'An elite fell' : (ch.kind === 'sealed' || ch.guaranteed) ? 'The Word was spoken' : ch.drop ? 'A foe dropped it' : 'Found on the sand';

// ---- duelist select, "outlines that speak" (owner's yes 10 Dec 2:31 PM ET): each of the cast as the save knows it. st: 'own' | 'ready' (beaten: its use is for sale,
// price in gold) | 'near' (its duel can be met now; step 1 or 2 of 3, p = step / 3) | 'far' (not yet: where tells where to go). A god not beaten is left out.
// The three steps are the game's own: the difficulty it waits on is open on its map, the run has reached the time it waits (the first when the evening begins,
// the second when the night begins: src/sim/duel.js), and it is beaten (core/duelists.js earnDuelist).
const DIFF_N = { easy: 'Easy', medium: 'Medium', hard: 'Hard' }, BEFORE = { medium: 'easy', hard: 'medium' }, WHEN = ['', 'the evening', 'the night'], AT = ['', 'in the evening', 'at night'];
export function castFromSave(meta) {
  const out = {}, M = duelMeta(meta), court = courtMeta(meta);
  for (const c of CAST) {
    const u = (DUELISTS[c.id] && DUELISTS[c.id].unlock) || {};
    if (duelistOpen(meta, c.id)) { out[c.id] = { st: 'own', p: 1 }; continue; }
    if (u.how === 'court') { if (court.beaten[c.id]) out[c.id] = { st: 'ready', p: 1, price: u.price, god: true }; continue; }
    const feat = FEAT_OF[c.id], who = String(c.name || c.id).split(',')[0];
    if (feat) {       // a feat duelist (UNLOCK-14): locked it reads "<Name>. <feat>" with the count; done, "<Name> unlocked. <feat text>" and the Tribute price
      const have = Math.min(feat.goal, Math.floor(statValue(meta, feat.stat))), done = have >= feat.goal || !!M.earned[c.id];
      out[c.id] = done ? { st: 'ready', p: 1, price: u.price, where: who + ' unlocked. ' + feat.text }
        : { st: 'far', p: have / feat.goal, step: 0, where: who + '. ' + feat.short, count: feat.goal > 1 ? have.toLocaleString('en-US') + ' of ' + feat.goal.toLocaleString('en-US') : '' };
      continue;
    }
    if (M.earned[c.id]) { out[c.id] = { st: 'ready', p: 1, price: u.price }; continue; }
    const where = String(u.mapName || c.mapName || '').replace(/^The /, 'the '), map = MAPS.find(m => m.theme === u.map), mid = map && map.id;
    if (u.how !== 'duel' || !u.built || !mid || !mapOpen(meta, mid)) { out[c.id] = { st: 'far', p: 0, step: 0, where: u.how === 'hunt' && u.built ? 'Hidden somewhere in ' + where + '. Found on Hard, by the hints its two duelists give.' : 'Waits in ' + where + '.' }; continue; }
    const diffs = u.difficulty === 'medium' ? ['medium', 'hard'] : ['hard'], when = c.order === 2 ? 2 : 1, on = diffs.map(d => DIFF_N[d]).join(' or ');
    const open = diffs.some(d => diffUnlocked(meta, mid, d)), reached = open && diffs.some(d => { const r = mapRecord(meta, mid, d, 'run'); return (r.stages | 0) >= when || (r.cleared || []).length > 0; });
    if (!open) { out[c.id] = { st: 'far', p: 0, step: 0, where: 'Waits in ' + where + (diffs.length > 1 ? ' from ' + DIFF_N[diffs[0]] + ' up' : ' on ' + DIFF_N[diffs[0]]) + '. Win on ' + DIFF_N[BEFORE[diffs[0]]] + ' there to open it.' }; continue; }
    const step = reached ? 2 : 1;
    out[c.id] = { st: 'near', p: step / 3, step, steps: 3, at: 'Waits in ' + where + ' ' + AT[when],
      task: step === 1 ? 'Reach ' + WHEN[when] + ' on ' + on + ' in ' + where + '. They wait at a rival ring.' : 'Beat them at their ring in ' + where + ', on ' + on + '.' };
  }
  return out;
}

// ---- Records (the kit's Records page) from the save: only what the game tracks. maps: the kit's map list ({id, name}); gameId turns a kit map id into the game's ----
const MODE_N = ['Easy', 'Medium', 'Hard'], MODE_K = ['easy', 'medium', 'hard'];
const num = v => Math.round(v || 0).toLocaleString('en-US'), clockOf = s => Math.floor((s || 0) / 60) + ':' + String(Math.floor((s || 0) % 60)).padStart(2, '0');
export function recordsFromSave(save, maps, gameId, isOpen, godNames) {
  const meta = save.meta || {}, M = meta.maps || {}, rows = [];
  maps.forEach((m, i) => {
    const id = gameId(m.id), recs = MODE_K.map(d => M[id + ':' + d] || null), won = recs.map(r => !!r && ((r.cleared || []).length > 0 || (r.bestTime || 0) > 0)), top = won.lastIndexOf(true);
    if (!isOpen(i)) { rows.push({ off: true, n: '? ? ?', v: 'sealed', sub: i > 0 ? 'Clear ' + maps[i - 1].name + ' to break its seal.' : 'Sealed.', more: [['Best run', 'none yet']] }); return; }
    const run = k => { const r = recs[k]; return r && (r.bestScore || r.bestTime) ? num(r.bestScore) + (won[k] && r.bestTime ? ' · ' + clockOf(r.bestTime) : '') : 'not ridden'; };
    const ridden = MODE_K.map((_, k) => k).filter(k => recs[k] && recs[k].bestScore);
    rows.push({ n: m.name, v: top >= 0 ? MODE_N[top] : 'not cleared', sub: ridden.length ? 'Best run, by mode: ' + ridden.map(k => MODE_N[k][0] + ' ' + num(recs[k].bestScore)).join(' · ') : 'Not ridden yet.',
      more: MODE_K.map((_, k) => ['Best run · ' + MODE_N[k], run(k)]).concat([['Cleared by', Array.from(new Set(recs.flatMap(r => (r && r.cleared) || []))).length + ' duelists']]) });
  });
  const C = (meta.court || {}).beaten || {}, gods = Object.keys(godNames), nb = gods.filter(g => C[g]).length;
  rows.push({ n: 'The Court', v: nb + ' of ' + gods.length, sub: nb ? 'Gods beaten: ' + gods.filter(g => C[g]).map(g => godNames[g]).join(', ') : 'No god met yet.', more: gods.map(g => [godNames[g], C[g] ? 'beaten on ' + MODE_N[MODE_K.indexOf(C[g])] : 'not beaten']) });
  const B = meta.best || {}; rows.push({ n: 'Your bests', v: num(B.combo), sub: 'Best combo ' + num(B.combo) + ' · longest run ' + clockOf(B.timeSurvived) + ' · level ' + (B.level || 0), more: [['Best combo', num(B.combo)], ['Longest run', clockOf(B.timeSurvived)], ['Highest level', String(B.level || 0)], ['Most stages in a run', String(B.stagesCleared || 0)], ['Longest Overtime', clockOf(B.overtimeSeconds)]] });
  const L = meta.recent || [], w = L.filter(r => r.won).length;
  rows.push({ n: L.length > 1 ? 'The last ' + L.length + ' runs' : 'The last run', v: L.length ? w + ' won' : 'none yet', sub: L.length ? w + ' won · ' + (L.length - w) + ' fell · longest ' + clockOf(Math.max(...L.map(r => r.seconds))) : 'Ride a run to start the list.', more: [['Runs shown', String(L.length)], ['Won', String(w)], ['Fell', String(L.length - w)], ['Longest', clockOf(Math.max(0, ...L.map(r => r.seconds)))], ['Best score', num(Math.max(0, ...L.map(r => r.score)))]] });
  const T = meta.totals || {};
  const side = [['Runs', num(T.runs)], ['Tribute banked in all', num(T.gold)], ['Fusions made', num(T.fusions)], ['God Fusions', num(T.godFusions)], ['Defeated', num(T.kills)], ['Bosses felled', num(T.bossKills)], ['Stages cleared', num(T.stagesCleared)], ['Chests opened', num(T.chests)]];
  return { rows, side };
}

// ---- the Collection's Items and Sleeves tabs (UNLOCK-18, Randall's tap 12 Dec 11:47 AM ET): one model per tab, in groups (items by rarity, Sleeves by family).
// Each entry: id, art (the kit's picture id), n, rar ('c','r','e','l'), text, owned, ready (feat done, waits for Claim), p (share of the feat done), task, count,
// sw ('off','on','must'; owned only), starter, why ({ off, must }: null when allowed, else the reason from core/switches.js refuse), price (Claim)
const RAR1 = { common: 'c', rare: 'r', epic: 'e', legendary: 'l' };
const featOf = (kind, id) => QUESTS_M.find(q => q.reward && q.reward[kind] === id) || null;
function switchEntry(meta, kind, id, n, rar, text, art) {
  const own = kind === 'item' ? (meta.unlockedItems || []).includes(id) : (meta.unlockedCards || []).includes(id), ready = !own && isReady(meta, id), q = featOf(kind === 'item' ? 'item' : 'card', id);
  const have = q ? (ready ? q.goal : qProg(meta, q)) : 0, goal = q ? q.goal : 0;
  return { id, art, n, rar, text, owned: own, ready, p: own || ready ? 1 : goal ? have / goal : 0, task: q ? q.text : 'Not earned yet.', count: goal ? have.toLocaleString('en-US') + ' / ' + goal.toLocaleString('en-US') : '',
    sw: own ? switchOf(meta, id) : null, starter: isStarter(id), why: own ? { off: refuse(meta, id, 'off'), must: refuse(meta, id, 'must') } : null, price: ready ? claimPrice(id) : null, earned: q ? q.text : '' };
}
export function collectionModel(meta, kind) {
  if (kind === 'items') return ['common', 'rare', 'epic', 'legendary'].map(r => ({ key: r, label: r[0].toUpperCase() + r.slice(1), mat: RAR1[r],
    tiles: Object.keys(ITEMS_M).filter(id => liveItemM(id) && ITEMS_M[id].rarity === r).map(id => switchEntry(meta, 'item', id, ITEMS_M[id].name, RAR1[r], ITEMS_M[id].text, 'it-' + id)) }));
  if (kind === 'sleeves') return Object.keys(SLEEVE_FAMILIES).map(f => ({ key: f, label: SLEEVE_FAMILIES[f].name, color: f === 'bargain' ? SLEEVE_FAMILIES[f].glow : SLEEVE_FAMILIES[f].base,
    tiles: Object.keys(TOMES).filter(id => sleeveFamily(id) === f).map(id => switchEntry(meta, 'sleeve', id, TOMES[id].card, 'c', TOMES[id].what, 'cd-' + id)) }));
  return [];
}
// the footer: "Clear (n)" and "Must: A, B · n off"
export const collectionFooter = (meta, kind) => ({ clear: setCount(meta, kind === 'items' ? 'item' : 'sleeve'), summary: switchSummary(meta, id => (ITEMS_M[id] ? ITEMS_M[id].name : TOMES[id] ? TOMES[id].card : id)) });
