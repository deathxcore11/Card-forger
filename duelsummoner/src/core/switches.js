// Run switches (UNLOCK-18, Randall's tap "Yes, build all of it" 12 Dec 11:47 AM ET; builder brief Library duel-summoner/ui/unlocks-1212/builder-brief.md).
// Every owned item and Sleeve has one switch: Off, On or Must. It stays until the player changes it; it never resets per run.
//   Off   never offered in a run (level-ups, Chests, picks). Needs the Offer Pool Switch ('pool'). A starter can never be Off.
//   Must  one item (Common or Rare only) and one Sleeve (any) at a time. Needs Must Pick ('mustpick'). The item comes in the first Chest of the run that rolls
//         its rarity (the odds never change); the Sleeve is dealt as one card of the offer at the first level-up with a free Sleeve slot, once.
// Floor (a code check, never words the player reads): no item rarity and no Sleeve pool may be left with nothing On. It replaces LIBRARY_MIN.
// Pure data rules: no browser, no sim state.
import { ITEMS, liveItem } from '../data/items.js';
import { TOMES } from '../data/tomes.js';
import { STARTER } from '../data/starter.js';

export const MUST_ITEM_RARITIES = ['common', 'rare'];
const STARTERS = new Set(STARTER.cards.concat(STARTER.items));
export const isStarter = id => STARTERS.has(id);
const has = (meta, id) => (meta.systems || []).includes(id);
const offSet = meta => new Set(meta.libraryOff || []);
const mustOf = meta => meta.must || (meta.must = { item: null, sleeve: null });

// 'item' (a live item), 'sleeve' (a tome) or null (anything else: summons switch in the Loadout)
export const switchKind = id => (ITEMS[id] && liveItem(id) ? 'item' : TOMES[id] ? 'sleeve' : null);
export const owned = (meta, id) => { const k = switchKind(id); return k === 'item' ? (meta.unlockedItems || []).includes(id) : k === 'sleeve' ? (meta.unlockedCards || []).includes(id) : false; };
export function switchOf(meta, id) { const M = meta.must || {}; if (M.item === id || M.sleeve === id) return 'must'; return offSet(meta).has(id) ? 'off' : 'on'; }
// the owned ids of one kind; for items, of one rarity when given
export function ownedOf(meta, kind, rarity) {
  if (kind === 'item') return (meta.unlockedItems || []).filter(id => switchKind(id) === 'item' && (!rarity || ITEMS[id].rarity === rarity));
  return (meta.unlockedCards || []).filter(id => switchKind(id) === 'sleeve');
}
// the pool the floor guards: an item's rarity, or the whole Sleeve pool
const poolOf = (meta, id) => switchKind(id) === 'item' ? ownedOf(meta, 'item', ITEMS[id].rarity) : ownedOf(meta, 'sleeve');
export const canOff = (meta, id) => { if (isStarter(id) || !owned(meta, id)) return false; const off = offSet(meta); return poolOf(meta, id).filter(x => x !== id && !off.has(x)).length >= 1; };
export const canMust = (meta, id) => owned(meta, id) && (switchKind(id) === 'sleeve' || MUST_ITEM_RARITIES.includes(ITEMS[id].rarity));
// why a switch is refused, for the screen's one rule line: 'tool' (not bought yet), 'starter', 'floor', 'rarity', 'owned'
export function refuse(meta, id, to) {
  if (!owned(meta, id)) return 'owned';
  if (to === 'off') { if (!has(meta, 'pool')) return 'tool'; if (isStarter(id)) return 'starter'; if (!canOff(meta, id)) return 'floor'; }
  if (to === 'must') { if (!has(meta, 'mustpick')) return 'tool'; if (!canMust(meta, id)) return 'rarity'; }
  return null;
}
// set one switch. Returns { ok, why, replaced }: replaced is the id that was the Must of the same kind before (it goes back to On)
export function setSwitch(meta, id, to) {
  const kind = switchKind(id); if (!kind) return { ok: false, why: 'owned' };
  const why = refuse(meta, id, to); if (why) return { ok: false, why };
  const off = offSet(meta), M = mustOf(meta), slot = kind === 'item' ? 'item' : 'sleeve'; let replaced = null;
  if (M[slot] === id && to !== 'must') M[slot] = null;
  if (to === 'off') off.add(id); else off.delete(id);
  if (to === 'must') { if (M[slot] && M[slot] !== id) replaced = M[slot]; M[slot] = id; }
  meta.libraryOff = Array.from(off); return { ok: true, why: null, replaced };
}
// how many switches of a kind are not On (the footer's "Clear (n)")
export function setCount(meta, kind) { const M = meta.must || {}, off = offSet(meta); return ownedOf(meta, kind).filter(id => off.has(id)).length + (M[kind === 'item' ? 'item' : 'sleeve'] ? 1 : 0); }
// every switch of a kind back to On. Returns what was there before, for Undo (restoreSwitches)
export function clearSwitches(meta, kind) {
  const snap = snapshot(meta), ids = new Set(ownedOf(meta, kind)), M = mustOf(meta);
  meta.libraryOff = (meta.libraryOff || []).filter(id => !ids.has(id)); M[kind === 'item' ? 'item' : 'sleeve'] = null; return snap;
}
export const snapshot = meta => ({ off: (meta.libraryOff || []).slice(), must: Object.assign({ item: null, sleeve: null }, meta.must || {}) });
export function restoreSwitches(meta, snap) { if (!snap) return; meta.libraryOff = snap.off.slice(); meta.must = Object.assign({}, snap.must); }
// the footer's summary: "Must: A, B · n off"
export function switchSummary(meta, nameOf) {
  const M = meta.must || {}, musts = [M.item, M.sleeve].filter(Boolean).map(nameOf), offN = ownedOf(meta, 'item').concat(ownedOf(meta, 'sleeve')).filter(id => offSet(meta).has(id)).length;
  return [musts.length ? 'Must: ' + musts.join(', ') : '', offN ? offN + ' off' : ''].filter(Boolean).join(' · ');
}
// what a run receives (core/meta.js simMeta): the Musts that still stand. It goes into opts.meta, so run codes and replays (Game.replayRaw) carry it.
export function runMust(meta) {
  if (!has(meta, 'mustpick')) return null; const M = meta.must || {}, off = offSet(meta), ok = id => id && owned(meta, id) && !off.has(id) && canMust(meta, id);
  const o = {}; if (ok(M.item) && switchKind(M.item) === 'item') o.item = M.item; if (ok(M.sleeve) && switchKind(M.sleeve) === 'sleeve') o.sleeve = M.sleeve;
  return o.item || o.sleeve ? o : null;
}
// an old save: a starter switched off before the lock goes back On, and a pool left empty is opened again
export function migrateSwitches(meta) {
  const off = offSet(meta); for (const id of [...off]) if (isStarter(id)) off.delete(id);
  for (const kind of ['item', 'sleeve']) for (const r of kind === 'item' ? ['common', 'rare', 'epic', 'legendary'] : [null]) {
    const L = ownedOf(meta, kind, r); if (L.length && L.every(id => off.has(id))) off.delete(L[0]); }
  meta.libraryOff = Array.from(off); return meta;
}
