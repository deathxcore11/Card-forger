// The straight drop and the bench (dev only, behind src/core/devgate.js): from the address, be IN the real game at a place with a chosen build, no title and no menus.
//   go=1                      skip the title and every menu; the run starts through the same begin() the Start button uses
//   map=desert  at=<place>    the rider stands at that place's gate, facing in (test=<place> keeps its own meaning: the feel test, no enemies)
//   rider=<id>  board=<id>    who rides and on what (default: the first free rider and the board it wears)
//   hand=<name>@<level>,<a>+<b>@<level>   up to 4 summons, a Fusion as a+b      items=  boons=  spells=<id>@<level>
//   time=morning|evening|night   diff=easy|medium|hard   god=1   slow=<0.25..1>   spawn=enemy:<id>*n,boss:<id>*n
//   setup=DS1.<base64url json>   one word that carries all of it; the separate words win over its fields
//   profile=test (default)    a fresh save with everything open, kept in memory only: the real save is never read or written
//   profile=player            the real save, as the app plays it; the words above change this visit only and are never written to it
//   arena=1  horde=<n>        (with test=custom) the arena: a round flat floor seen from above, no rider, the summons against hordes that walk in from the edge; horde keeps n coming (src/sim/arena.js)
//   test=custom               a park from the level editor: the page waits for { type: 'ds-park', park, opts } by postMessage from its parent frame and answers
//                             { type: 'ds-park-ok' | 'ds-park-error', faults }; it says { type: 'ds-park-ready' } once it listens. Only window.parent (from its own origin when known) may send. Holding Select + RT (or the ` key) sends { type: 'ds-park-exit', cam, rider }.
// window.__dsBench drives the same things from a script (list() and state() say what can be asked for and what is there).
// loadPark(rec, { sandbox, start, mechanics }) and exitPark() are the same from a script (format: builder-notes/park-format-1201.md, src/sim/parkformat.js).
// The pure part (parseSetup, cleanSetup, encodeSetup, decodeSetup) has no page and no game in it; test/bench.test.js reads it in node.
// Nothing here changes a feel number: slow= scales the real time handed to the fixed step, god= is the sim's own flag.
import { DEV, PLAYER_BUILD, devParam, exposeDev } from './devgate.js';
import { freshSave, overridesOf } from './save.js';
import { MONSTERS, FUSIONS, SPELLS, DUELISTS, LEVELS } from '../data/cards.js';
import { OLD_SPELL_TOME } from '../data/tomes.js';
import { ITEMS, BLESSINGS } from '../data/items.js';
import { KINDS } from '../data/enemies.js';
import { BOARDS } from '../data/boards.js';
import { STAGES_BIG, DIFFICULTIES } from '../data/stages.js';
import { TIMES } from '../data/themes.js';
import { PLANS, TEST_PLANS } from '../data/plans/index.js';
import { STARTER } from '../data/starter.js';
import { SYSTEMS } from '../data/systems.js';
import { MAPS, OATHS } from '../data/progress.js';
import { POWERUPS } from '../data/powerups.js';
import { SUMMON_UNLOCKS } from '../data/unlocks.gen.js';
import { monsterMax, recompute, anyFusion, addItem, addBlessing } from '../sim/field.js';
import { rollSummon } from '../data/summonMods.js';
import { placeSpec } from '../gen/world/places.js';
import { dropPoint } from '../sim/testdrop.js';
import { streamTo, heightAt } from '../sim/terrain.js';
import { reachable } from '../sim/stream.js';
import { makeRide } from '../sim/ride.js';
import { spawnEnemy } from '../sim/enemies.js';
import { spawnSpecial } from '../sim/specials.js';
import { loadParkInto, ensureCustom, CUSTOM_ID, riderInPark, customPlace, inCustom } from '../sim/parkload.js';
import { parkOps, parkModels, parkStyle, validatePark, MARK_KINDS, FORMAT_V, modelOf, markModel } from '../sim/parkformat.js';
import { liquidSummary } from '../gen/world/liquids.js';
import { rideArcs, reachCheck } from '../sim/ridearcs.js';
import { SIGNS, GOALS, PICKUPS, LINES } from '../data/parkobj.js';
import { testDrop } from '../sim/testdrop.js';
import { toLocal } from '../gen/world/places.js';
import { jumpToStage } from '../sim/stages.js';
import { mutationFor, buildFor } from '../sim/fusion.js';
import { labIdOf } from '../data/basics.js';
import { ARENA, arenaOn, arenaOff, arenaLive, arenaSpawn, arenaCentre } from '../sim/arena.js';
const X = { monsterMax, recompute, anyFusion, addItem, addBlessing, rollSummon, placeSpec, dropPoint, streamTo, heightAt, reachable, makeRide, spawnEnemy, spawnSpecial, jumpToStage };

export const SETUP_V = 1, CODE_TAG = 'DS1.';
const HAND_MAX = 4, SPAWN_MAX = 200, SLOW_MIN = 0.25;
const NEW_WORDS = ['go', 'at', 'rider', 'hand', 'items', 'boons', 'spells', 'time', 'diff', 'god', 'slow', 'spawn', 'setup', 'profile', 'arena'];

// ---------- the code: DS1.<base64url of the json> ----------
const b64 = bytes => { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return (typeof btoa === 'function' ? btoa(s) : Buffer.from(s, 'binary').toString('base64')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64 = text => { const t = String(text).replace(/-/g, '+').replace(/_/g, '/').replace(/\s/g, '+'), s = typeof atob === 'function' ? atob(t + '==='.slice((t.length + 3) % 4)) : Buffer.from(t, 'base64').toString('binary'); const out = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i); return out; };
export function encodeSetup(setup) { return CODE_TAG + b64(new TextEncoder().encode(JSON.stringify(Object.assign({ v: SETUP_V }, setup)))); }
// a code (with or without its DS1. tag) or a setup object; null when it cannot be read
export function decodeSetup(code) {
  if (code && typeof code === 'object') return code;
  let t = String(code || '').trim(); if (!t) return null; if (t.slice(0, CODE_TAG.length).toUpperCase() === CODE_TAG) t = t.slice(CODE_TAG.length);
  try { const o = JSON.parse(t[0] === '{' ? t : new TextDecoder().decode(unb64(t))); return o && typeof o === 'object' && !Array.isArray(o) ? o : null; } catch (e) { return null; }
}

// ---------- the words ----------
const parts = s => String(s === null || s === undefined ? '' : s).split(',').map(x => x.trim()).filter(Boolean);
const lvl = s => { const n = parseInt(s, 10); return Number.isFinite(n) ? n : 1; };
export const parseList = s => parts(s);
// 'ember-wyvern@5,cinder-hatchling+rune-apprentice@3': a plus may arrive as a plus, as a space (a query string's plus) or as %2B
export function parseHand(s) {
  return parts(String(s === null || s === undefined ? '' : s).replace(/%2B/gi, '+')).map(e => { const [name, lv] = e.split('@'), pair = name.trim().split(/\s*\+\s*|\s+/).filter(Boolean);
    return pair.length >= 2 ? { fuse: [pair[0], pair[1]], level: lvl(lv) } : { name: pair[0] || '', level: lvl(lv) }; });
}
export const parseLevelled = s => parts(s).map(e => { const [id, lv] = e.split('@'); return { id: id.trim(), level: lvl(lv) }; });
// 'enemy:husk*6,boss:warden*1,arena:desert-2,mega:desert'
export function parseSpawn(s) { return parts(s).map(e => { const m = /^([a-z]+)\s*:\s*([^*]+?)\s*(?:\*\s*(\d+))?$/i.exec(e); return m ? { kind: m[1].toLowerCase(), id: m[2], n: m[3] ? +m[3] : 1 } : { kind: '', id: e, n: 1 }; }); }
const on = v => v === '1' || v === 'true' || v === true || v === 1;

// The setup the address asks for: the setup word first, then each separate word over its field. get(name) is devParam (null when the word is absent).
export function parseSetup(get) {
  const has = n => get(n) !== null && get(n) !== undefined, base = has('setup') ? decodeSetup(get('setup')) : null, S = Object.assign({ v: SETUP_V }, base || {});
  if (has('setup') && !base) S.badCode = true;
  S.rules = Object.assign({}, S.rules || {});
  if (has('go')) S.go = on(get('go')); if (has('profile')) S.profile = get('profile');
  if (has('rider')) S.rider = get('rider'); if (has('board')) S.board = get('board'); if (has('map')) S.map = get('map');
  if (has('test')) { S.test = get('test'); delete S.at; } else if (has('at')) { S.at = get('at'); delete S.test; }
  if (has('time')) S.time = get('time'); if (has('diff')) S.diff = get('diff'); if (has('seed')) S.seed = +get('seed');
  if (has('hand')) S.hand = parseHand(get('hand')); if (has('items')) S.items = parseList(get('items')); if (has('boons')) S.boons = parseList(get('boons'));
  if (has('spells')) S.spells = parseLevelled(get('spells')); if (has('spawn')) S.spawn = parseSpawn(get('spawn'));
  if (has('god')) S.rules.god = on(get('god')); if (has('slow')) S.rules.slow = +get('slow');
  if (has('special')) S.rules.specialInf = get('special') === 'inf';
  if (has('arena')) S.arena = on(get('arena')); if (has('horde')) S.horde = +get('horde');
  return S;
}
// true when the address asks for the bench at all (any of its own words); the old doors alone (debug, gym, test) do not
export const benchAsked = get => NEW_WORDS.some(n => get(n) !== null && get(n) !== undefined);

// ---------- what the game can really use: the tables the checks read ----------
const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9:+]+/g, '-').replace(/^-|-$/g, '');
const byName = table => { const m = {}; for (const id of Object.keys(table)) { m[norm(id)] = id; const n = table[id] && table[id].name; if (n && !m[norm(n)]) m[norm(n)] = id; } return m; };
export function dataTables() {
  const bosses = []; for (const s of STAGES_BIG) for (const e of s.timeline) if (!bosses.includes(e.id)) bosses.push(e.id);
  return { places: (PLANS.desert ? PLANS.desert.places.map(p => p[0]) : []), testPlaces: Object.keys(TEST_PLANS), maps: Object.keys(PLANS), riders: Object.keys(DUELISTS), boards: Object.keys(BOARDS),
    summons: Object.keys(MONSTERS), fusions: Object.keys(FUSIONS), items: Object.keys(ITEMS), boons: Object.keys(BLESSINGS), spells: Object.keys(SPELLS), enemies: Object.keys(KINDS), bosses, arena: [], mega: [],
    times: TIMES.slice(), diffs: DIFFICULTIES.slice(), levelMax: LEVELS.monsterMax, fusedMax: LEVELS.fusedMax, spellMax: LEVELS.spellMax,
    summonOf: byName(MONSTERS), fusionOf: byName(FUSIONS), itemOf: byName(ITEMS), boonOf: byName(BLESSINGS), spellOf: Object.assign(Object.fromEntries(Object.keys(SPELLS).map(id => [norm(SPELLS[id].stat || id), id])), byName(SPELLS), Object.fromEntries(Object.keys(OLD_SPELL_TOME).map(k => [norm(k), OLD_SPELL_TOME[k]]))) };       // an old Spell's id still names the tome that took its place
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// A setup made safe: every id is one the tables know (a name is turned into its id), a level is inside the game's caps, at most 4 summons. What is dropped is told to warn(text).
export function cleanSetup(raw, T, warn) {
  T = T || dataTables(); warn = warn || (() => {}); const S = raw || {}, out = { v: SETUP_V, rules: {} };
  const pick = (map, list, id, what) => { const k = map ? map[norm(id)] : (list.includes(id) ? id : null); if (!k) warn('bench: unknown ' + what + ' "' + id + '", skipped'); return k || null; };
  if (S.badCode) warn('bench: the setup code could not be read, skipped');
  out.go = !!S.go; out.profile = S.profile === 'player' ? 'player' : 'test'; if (S.profile && S.profile !== 'player' && S.profile !== 'test') warn('bench: unknown profile "' + S.profile + '", test is used');
  if (S.map) { if (T.maps.includes(S.map)) out.map = S.map; else warn('bench: unknown map "' + S.map + '", the desert is used'); }
  if (S.rider) { const r = pick(null, T.riders, S.rider, 'rider'); if (r) out.rider = r; }
  if (S.board !== undefined && S.board !== null && S.board !== '') out.board = String(S.board);
  if (S.test) out.test = String(S.test); else if (S.at) { const a = pick(null, T.places, S.at, 'place'); if (a) out.at = a; }
  if (S.time) { if (T.times.includes(S.time)) out.time = S.time; else warn('bench: unknown time "' + S.time + '", skipped'); }
  if (S.diff) { if (T.diffs.includes(S.diff)) out.diff = S.diff; else warn('bench: unknown difficulty "' + S.diff + '", skipped'); }
  if (Number.isFinite(S.seed)) out.seed = S.seed | 0;
  if (Array.isArray(S.hand)) { out.hand = [];
    for (const h of S.hand) { if (!h) continue; if (out.hand.length >= HAND_MAX) { warn('bench: a hand holds ' + HAND_MAX + ' summons, the rest are skipped'); break; }
      if (h.fuse) { const a = T.summonOf[norm(h.fuse[0])] || T.fusionOf[norm(h.fuse[0])], b = T.summonOf[norm(h.fuse[1])] || T.fusionOf[norm(h.fuse[1])]; if (!a || !b || a === b) { warn('bench: unknown Fusion "' + (h.fuse || []).join('+') + '", skipped'); continue; } out.hand.push({ fuse: [a, b], level: clamp(lvl(h.level), 1, T.fusedMax) }); }
      else { const id = T.summonOf[norm(h.name)] || T.fusionOf[norm(h.name)]; if (!id) { warn('bench: unknown summon "' + h.name + '", skipped'); continue; } out.hand.push({ name: id, level: clamp(lvl(h.level), 1, FUSIONS[id] ? T.fusedMax : T.levelMax) }); } } }
  for (const [key, map, what] of [['items', T.itemOf, 'item'], ['boons', T.boonOf, 'boon']]) if (Array.isArray(S[key])) out[key] = S[key].map(id => pick(map, null, id, what)).filter(Boolean);
  if (Array.isArray(S.spells)) out.spells = S.spells.map(s => (typeof s === 'string' ? { id: s, level: 1 } : s)).map(s => { const id = pick(T.spellOf, null, s.id, 'spell'); return id ? { id, level: clamp(lvl(s.level), 1, T.spellMax) } : null; }).filter(Boolean);
  if (Array.isArray(S.spawn)) { out.spawn = [];
    for (const s of S.spawn) { const n = clamp(lvl(s.n), 1, SPAWN_MAX);
      if (s.kind === 'enemy') { if (T.enemies.includes(s.id)) out.spawn.push({ kind: 'enemy', id: s.id, n }); else warn('bench: unknown enemy "' + s.id + '", skipped'); }
      else if (s.kind === 'boss') { if (T.bosses.includes(s.id)) out.spawn.push({ kind: 'boss', id: s.id, n: Math.min(n, 4) }); else warn('bench: unknown boss "' + s.id + '", skipped'); }
      else if (s.kind === 'arena' || s.kind === 'mega') warn('bench: ' + s.kind + ':' + s.id + ' is refused, no ' + s.kind + ' fight can be spawned yet');
      else warn('bench: unknown spawn "' + (s.kind ? s.kind + ':' : '') + s.id + '", skipped'); } }
  const R = S.rules || {}; if (R.god) out.rules.god = true; if (R.specialInf) out.rules.specialInf = true; if (R.clockFreeze) out.rules.clockFreeze = true;
  if (R.slow !== undefined && R.slow !== null && Number.isFinite(+R.slow) && +R.slow !== 1) out.rules.slow = clamp(+R.slow, SLOW_MIN, 1);
  if (S.arena) { if (out.test === CUSTOM_ID || S.test === CUSTOM_ID) { out.arena = true; if (Number.isFinite(+S.horde) && +S.horde > 0) out.horde = clamp(+S.horde | 0, 1, ARENA.streamCap); } else warn('bench: arena=1 needs test=custom, skipped'); }
  return out;
}

// ---------- the save: everything open (the Deck Box's paid ranks stay as they are: they change numbers, not what is open) ----------
export function unlockAllMeta(meta) {
  const all = (key, ids) => { const L = meta[key] || (meta[key] = []); for (const id of ids) if (!L.includes(id)) L.push(id); };
  all('systems', SYSTEMS.map(s => s.id)); meta.shelf = 99; meta.stagesOpen = 3;
  all('unlockedCards', [...Object.keys(MONSTERS).filter(id => !MONSTERS[id].roster), ...Object.keys(SPELLS)]); all('unlockedItems', Object.keys(ITEMS)); all('unlockedBoons', Object.keys(BLESSINGS));
  all('unlockedPickups', Object.keys(POWERUPS).map(Number)); all('duelists', Object.keys(DUELISTS)); all('boards', Object.keys(BOARDS)); all('oathsOpen', OATHS.map(o => o.id));
  all('summons', Object.keys(SUMMON_UNLOCKS).filter(id => MONSTERS[id]));
  const du = meta.diffUnlock || (meta.diffUnlock = {}); for (const m of MAPS) { const L = du[m.id] || (du[m.id] = []); for (const d of ['medium', 'hard']) if (!L.includes(d)) L.push(d); }
  const W = meta.wardrobe || (meta.wardrobe = {}); W.wear = W.wear || {}; W.suits = W.suits || []; W.boards = W.boards || [];
  for (const id of Object.keys(DUELISTS)) for (let k = 1; k <= 12; k++) { if (!W.suits.includes(id + ':' + k)) W.suits.push(id + ':' + k); if (!W.boards.includes(id + ':' + k)) W.boards.push(id + ':' + k); }
  const C = meta.court || (meta.court = {}); C.beaten = C.beaten || {}; C.bought = C.bought || {}; C.summons = C.summons || [];
  for (const id of Object.keys(DUELISTS)) if (DUELISTS[id].group === 'god') { C.beaten[id] = C.beaten[id] || 'hard'; C.bought[id] = true; }
  return meta;
}

// ---------- the page side ----------
// What the address asked for, read once. Null in a player build and when no bench word is there.
const CUSTOM = !PLAYER_BUILD && devParam('test') === CUSTOM_ID;       // test=custom: a park sent by the Level builder (implies go=1)
const ASK = !PLAYER_BUILD && (benchAsked(devParam) || CUSTOM) ? parseSetup(devParam) : null;
if (ASK && CUSTOM) { ASK.go = true; ensureCustom(); }
// the park messages that come before the game is up wait here (the level editor may send as soon as the frame loads)
const PARK_Q = []; let parkMsg = null;
// only the frame that holds the game (the level editor) may load a park: the message must come from window.parent, and from the parent's own origin when the page can tell it
const parentWin = () => (typeof window !== 'undefined' && window.parent && window.parent !== window ? window.parent : null);
// an origin that names no one: 'null' (a file page, a sandboxed frame) or a file: origin (Chrome says 'file://' for a page opened from disk, the offline ride: tools/offline-ride.mjs)
export const opaqueOrigin = o => !o || o === 'null' || /^file:/i.test(o);
function parentOrigin() {
  try { const ao = typeof location !== 'undefined' && location.ancestorOrigins; if (ao && ao.length && ao[0] && !opaqueOrigin(ao[0])) return ao[0]; } catch (e) { /* none */ }
  try { if (typeof document !== 'undefined' && document.referrer) { const o = new URL(document.referrer).origin; if (o && !opaqueOrigin(o)) return o; } } catch (e) { /* none */ }
  return null;       // (a file page or no referrer: only the window check applies)
}
const PARENT_ORIGIN = typeof window !== 'undefined' ? parentOrigin() : null;
export const parkMsgOk = (e, par, origin) => !!(e && par && e.source === par && (!origin || e.origin === origin));
// the level editor's other calls by message (a file page cannot reach window.__dsBench across frames): { type: 'ds-bench', id, fn, args } from the parent only, answered
// { type: 'ds-bench-r', id, ok, value | error }; the calls that come before the game is up wait here
export const BENCH_FNS = ['setHand', 'fuse', 'giveSummon', 'spawn', 'setRule', 'state', 'list', 'reset', 'giveItem', 'giveBoon', 'giveSpell', 'loadBuild', 'goPlace', 'setArena', 'active', 'chimera', 'rideArcs', 'reachCheck'];
const BENCH_Q = []; let benchMsg = null;
if (ASK && typeof window !== 'undefined') window.addEventListener('message', e => { const d = e && e.data; if (!d || d.type !== 'ds-bench') return; if (!parkMsgOk(e, parentWin(), PARENT_ORIGIN)) { console.warn('bench: a ds-bench message from a window that is not this page\'s parent was refused'); return; } if (benchMsg) benchMsg(e); else BENCH_Q.push(e); });
export const jsonSafe = v => { try { return v === undefined ? null : JSON.parse(JSON.stringify(v)); } catch (e) { return String(v); } };
if (CUSTOM && typeof window !== 'undefined') window.addEventListener('message', e => { const d = e && e.data; if (!d || d.type !== 'ds-park') return; if (!parkMsgOk(e, parentWin(), PARENT_ORIGIN)) { console.warn('bench: a ds-park message from a window that is not this page\'s parent was refused'); return; } if (parkMsg) parkMsg(e); else PARK_Q.push(e); });
export const benchProfile = () => (ASK ? (ASK.profile === 'player' ? 'player' : 'test') : null);
if (ASK && typeof document !== 'undefined') {       // a bench visit: in play the old menu screens are never drawn, whatever class they were left with (the kit's own screens are held by the bridge, src/ui/dsui-bridge.js)
  const st = document.createElement('style'); st.textContent = 'html.ds-bench body[data-mode="play"] #startScreen, html.ds-bench body[data-mode="play"] #menuScreen, html.ds-bench body[data-mode="play"] #metaScreen { display: none !important; }';
  document.head.appendChild(st); document.documentElement.classList.add('ds-bench');
}
if (ASK && ASK.go && typeof document !== 'undefined') {       // go=1: the title and the menus are never drawn; the loading card stands until the run is up
  const st = document.createElement('style'); st.textContent = 'html.ds-drop #startScreen, html.ds-drop #menuScreen, html.ds-drop #metaScreen, html.ds-drop #dsui, html.ds-drop #reveal { display: none !important; } html.ds-drop #loadingScreen { display: flex !important; opacity: 1 !important; visibility: visible !important; }';
  document.head.appendChild(st); document.documentElement.classList.add('ds-drop');
}

// The save a bench visit plays on. profile=test: a store in memory that starts as a fresh save with everything open; the host's own store (the real save) is never touched.
// profile=player, or no bench word: the host as it is.
export function benchHost(host) {
  if (benchProfile() !== 'test') return host;
  let text = null; const fresh = () => { const s = freshSave(); unlockAllMeta(s.meta); s.settings = overridesOf(s.settings); return s; };
  host.save = { load() { return text ? JSON.parse(text) : fresh(); }, write(obj) { text = JSON.stringify(obj); return true; }, backed: () => false, memory: true };
  return host;
}

// env (from src/main.js): { game, host, save, begin, menus, maps, input, chase, mode, trick, writeSave, simMeta, fresh, boardsOf, riderOk }
export function bootBench(env) {
  if (PLAYER_BUILD || !DEV) return null;
  const g = env.game, T = dataTables(), warn = t => console.warn(t);
  let S = cleanSetup(ASK || {}, T, ASK ? warn : null), armed = false, slow = 1, freezeAt = null, dropped = null;
  const profile = benchProfile() || 'player';
  const D = id => MONSTERS[id] || FUSIONS[id];

  // ---- the build, on the running game ----
  const zone = (id, level) => { const m = { id, level: clamp(level | 0 || 1, 1, X.monsterMax(id)), cd: 0.1, ang: g.rcos() * 6.28, x: g.p.x, y: g.p.y, z: g.p.z, px: g.p.x, py: g.p.y, pz: g.p.z }, r = X.rollSummon(g.rcos, 0, (D(id) || {}).job); m.rar = r.rarity; m.rm = r.mods; return m; };
  const put = m => { const f = g.field; let i = f.monsters.findIndex(x => !x); if (i < 0 && f.monsters.length < HAND_MAX) { i = f.monsters.length; f.monsters.length = i + 1; f.bonusM.length = i + 1; f.bonusM[i] = 0; warn('bench: the save has ' + i + ' Monster Zone' + (i === 1 ? '' : 's') + '; one more is open for this visit only'); } if (i < 0) { warn('bench: no free Monster Zone for ' + m.id); return false; } f.monsters[i] = m; g.event('summon', m.id); return true; };
  const giveSummon = (name, level) => { const id = T.summonOf[norm(name)] || T.fusionOf[norm(name)] || (FUSIONS[name] ? name : null); if (!id) { warn('bench: unknown summon "' + name + '", skipped'); return false; } const ok = put(zone(id, level)); X.recompute(g); return ok; };
  const fuse = (a, b, level) => { const ia = T.summonOf[norm(a)] || T.fusionOf[norm(a)] || (FUSIONS[a] ? a : null), ib = T.summonOf[norm(b)] || T.fusionOf[norm(b)] || (FUSIONS[b] ? b : null), id = ia && ib ? X.anyFusion(ia, ib) : null; if (!id) { warn('bench: no Fusion of "' + a + '" and "' + b + '", skipped'); return false; } const ok = put(zone(id, level)); if (ok) { g.fusionIds.push(id); mutationFor(g, id); } X.recompute(g); return ok ? id : false; };       // the run's mutation roll, as a Fusion made in play
  // the hand: up to four summons; active([i, j]) puts two of them out (they attack) and keeps the rest in the hand (g.benchHeld: not on the field, not attacking). For the Bible's fusion tool.
  const active = pick => { const all = handOrder(), want = (Array.isArray(pick) ? pick : [pick]).map(n => n | 0).filter((n, k, a) => n >= 0 && n < all.length && a.indexOf(n) === k).slice(0, 2); if (!want.length) { warn('bench: active() wants one or two hand places from 0 to ' + (all.length - 1)); return false; }
    const f = g.field; for (let i = 0; i < f.monsters.length; i++) f.monsters[i] = null; want.forEach((n, k) => { if (k < f.monsters.length) { f.monsters[k] = all[n]; all[n].init = false; } }); g.benchHeld = all.filter((m, n) => !want.includes(n)); g.benchOrder = all; X.recompute(g); return state().active; };
  const setHand = list => { const L = typeof list === 'string' ? parseHand(list) : (list || []); const f = g.field; for (let i = 0; i < f.monsters.length; i++) f.monsters[i] = null; g.benchHeld = []; g.benchOrder = null; let n = 0; for (const h of L.slice(0, HAND_MAX)) { if (!h) continue; if (h.fuse ? fuse(h.fuse[0], h.fuse[1], h.level) : giveSummon(h.name || h.id, h.level)) n++; } X.recompute(g); return n; };
  const giveItem = id => { const k = T.itemOf[norm(id)]; if (!k) { warn('bench: unknown item "' + id + '", skipped'); return false; } return X.addItem(g, k); };
  const giveBoon = id => { const k = T.boonOf[norm(id)]; if (!k) { warn('bench: unknown boon "' + id + '", skipped'); return false; } X.addBlessing(g, k); return true; };
  const giveSpell = (id, level) => { const k = T.spellOf[norm(id)]; if (!k) { warn('bench: unknown spell "' + id + '", skipped'); return false; } const f = g.field, lv = clamp(level | 0 || 1, 1, LEVELS.spellMax), have = f.spells.find(s => s && s.id === k); if (have) { have.level = lv; have.sum = lv; } else { let i = f.spells.findIndex(s => !s); if (i < 0 && f.spells.length < 4) { i = f.spells.length; f.spells.length = i + 1; f.bonusS.length = i + 1; f.bonusS[i] = 0; } if (i < 0) { warn('bench: no free Sleeve slot for ' + k); return false; } f.spells[i] = { id: k, level: lv, sum: lv, cd: 0, rootFx: 0 }; } X.recompute(g); return true; };

  // ---- the place ----
  const placeOf = id => { const PK = g.map && g.map.world && g.map.world.parks, P = PK && PK.byId && PK.byId[id]; return P || null; };
  const goPlace = id => { const P = placeOf(id), sp = P && X.placeSpec(id); if (!P || !sp) { warn('bench: this map has no place "' + id + '"'); return null; }
    const d = X.dropPoint(sp, P), p = g.p; let x = d.x, z = d.z;
    X.streamTo(x, z, 49, 3); if (g.colliders && g.colliders.ensure) g.colliders.ensure(x - 130, z - 130, x + 130, z + 130);
    if (X.heightAt(x, z) >= 50) { [x, z] = X.reachable(g.map, P.x, P.z); if (X.heightAt(x, z) >= 50) { x = P.x; z = P.z; } }       // never inside a wall: the gate first, else open ground at the place
    p.x = p.px = x; p.z = p.pz = z; p.y = p.py = X.heightAt(x, z); p.vx = p.vz = p.vy = 0; p.grounded = true; p.sliding = false; p.face = p.pface = d.heading; p.heldT = 0;
    p.ride = X.makeRide(); p.ride.heading = d.heading; g._sqForce = true; g.map.startYaw = d.yaw; if (g.map.big) g.grid.center(p.x, p.z);
    dropped = { id, x, z, yaw: d.yaw, heading: d.heading }; if (env.input) { env.input.yaw = d.yaw; env.input.pitch = 0; } if (env.chase) env.chase.reset(); return dropped; };

  // ---- enemies in front of the rider ----
  const ahead = (k, n, d0) => { const p = g.p, h = p.ride && p.ride.on ? p.ride.heading : p.face, fx = Math.sin(h), fz = Math.cos(h), row = Math.floor(k / 5), col = k % 5 - (Math.min(5, n - row * 5) - 1) / 2, d = d0 + row * 3.5; let x = p.x + fx * d + fz * col * 2.6, z = p.z + fz * d - fx * col * 2.6; [x, z] = X.reachable(g.map, x, z); return { x, z, y: X.heightAt(x, z) }; };
  const ringAt = (k, n) => { const c = arenaCentre(g), a = k / Math.max(1, n) * 6.2832 + 0.4, d = g.arena.ring + 2; return { x: c.x + Math.sin(a) * d, z: c.z + Math.cos(a) * d, y: X.heightAt(c.x + Math.sin(a) * d, c.z + Math.cos(a) * d) }; };
  const spawn = (kind, id, n) => { n = clamp(n | 0 || 1, 1, SPAWN_MAX); let made = 0;
    if (kind === 'enemy') { if (!KINDS[id]) { warn('bench: unknown enemy "' + id + '", skipped'); return 0; } if (arenaLive(g)) return arenaSpawn(g, id, n);       // the arena: on the edge ring, all round
      for (let k = 0; k < n; k++) { const at = ahead(k, n, 14); if (X.spawnEnemy(g, id, at)) made++; } return made; }
    if (kind === 'boss') { let ev = null; for (const s of STAGES_BIG) for (const e of s.timeline) if (!ev && e.id === id) ev = e; if (!ev) { warn('bench: unknown boss "' + id + '", skipped'); return 0; } for (let k = 0; k < Math.min(n, 4); k++) { X.spawnSpecial(g, ev, arenaLive(g) ? ringAt(k, n) : ahead(k * 2, n * 2, 22), k > 0); made++; } return made; }
    if (kind === 'arena' || kind === 'mega') { warn('bench: ' + kind + ':' + id + ' is refused, no ' + kind + ' fight can be spawned yet'); return 0; }
    warn('bench: unknown spawn kind "' + kind + '"'); return 0; };

  // ---- the arena (src/sim/arena.js): the rider out of play, the view from above (env.arenaView, src/view/arenaview.js), hordes from the edge ----
  // o: { on, horde: n kept coming, kind: their enemy kind or kinds ('husk,golem', taken in turn), r: the floor radius in m (default 20), orbit: the camera turns slowly, zoom: 0.5..2 }
  const arenaMid = gg => { const P = customPlace(gg); return P ? { x: P.x, z: P.z } : null; };
  const setArena = o => { o = o === true || o === false ? { on: o } : (o || {}); const on = o.on !== false;
    if (on && !inCustomTest()) { warn('bench: the arena needs test=custom'); return { on: false, error: 'the arena needs test=custom' }; }
    if (on) { if (o.kind !== undefined) for (const k of (Array.isArray(o.kind) ? o.kind : String(o.kind).split(','))) if (!KINDS[String(k).trim()]) warn('bench: unknown enemy "' + k + '", skipped'); arenaOn(g, { horde: o.horde, kind: o.kind, r: o.r, hp: o.hp, centre: arenaMid }); if (!arenaLive(g)) return { on: false }; arenaCentre(g); }
    else arenaOff(g);
    if (env.arenaView) env.arenaView(on, { orbit: o.orbit, zoom: o.zoom });
    return arenaInfo(); };
  const inCustomTest = () => !!(g.opts && g.opts.test && g.opts.test.id === CUSTOM_ID);
  const arenaInfo = () => { const A = g.arena; return A ? { on: !!A.on, r: A.r, centre: Number.isFinite(A.cx) ? { x: +A.cx.toFixed(2), z: +A.cz.toFixed(2) } : null, horde: A.horde || 0, kind: A.kind, hp: A.hp || 1, made: A.made } : { on: false }; };

  // ---- the rules of this visit ----
  const rules = { god: false, specialInf: false, clockFreeze: false, slow: 1 };
  const setRule = r => { r = r || {};
    if (r.god !== undefined) { rules.god = !!r.god; g.god = rules.god; }
    if (r.specialInf !== undefined) { rules.specialInf = !!r.specialInf; if (env.trick) env.trick.special = rules.specialInf || !!env.trick.special0; }
    if (r.clockFreeze !== undefined) { rules.clockFreeze = !!r.clockFreeze; freezeAt = rules.clockFreeze ? (g.sc || 0) : null; }
    if (r.slow !== undefined && Number.isFinite(+r.slow)) { rules.slow = slow = clamp(+r.slow, SLOW_MIN, 1); }
    return Object.assign({}, rules); };
  if (env.trick) env.trick.special0 = !!env.trick.special;
  if (g._own) { g._own.add('fixed'); g._own.add('reset'); }       // a reset clears every field a new Game did not have: the two wraps below are kept
  { const fixed = g.fixed.bind(g); g.fixed = (dt, rec) => { const a = fixed(slow === 1 ? dt : dt * slow, rec); if (freezeAt !== null && g.sc !== undefined) g.sc = freezeAt; if (rules.god && !g.god) g.god = true; return a; }; }       // slow: less real time reaches the fixed step, so every rule and every feel number runs as written, only later

  // ---- one run from one setup ----
  function applyBuild() {
    if (S.time && g.stages && TIMES.indexOf(S.time) > 0 && TIMES.indexOf(S.time) !== g.stage) X.jumpToStage(g, TIMES.indexOf(S.time));
    dropped = null; if (S.at && !g.opts.test) goPlace(S.at);
    if (S.hand) setHand(S.hand);
    for (const id of S.items || []) giveItem(id); for (const id of S.boons || []) giveBoon(id); for (const s of S.spells || []) giveSpell(s.id, s.level);
    setRule({ god: !!S.rules.god, specialInf: !!S.rules.specialInf, clockFreeze: !!S.rules.clockFreeze, slow: S.rules.slow || 1 });
    if (S.arena) setArena({ on: true, horde: S.horde }); else if (arenaLive(g)) setArena({ on: false });
    for (const s of S.spawn || []) spawn(s.kind, s.id, s.n);
  }
  { const r0 = g.reset.bind(g); g.reset = (...a) => { if (!armed) return r0(...a); if (S.diff) g.opts.difficulty = S.diff; if (S.seed !== undefined) a[0] = S.seed; r0(...a); try { applyBuild(); } catch (e) { console.warn('bench: the build could not be applied', e); } }; }
  const firstFree = () => (env.menus && env.menus.sel && profile === 'player' ? env.menus.sel.duelist : STARTER.duelists[0]);
  let startAt = 0;
  function start() {
    armed = true; startAt = Date.now(); const sel = Object.assign({}, (env.menus && env.menus.sel) || {}, { oaths: [], resumed: true });
    sel.duelist = S.rider || firstFree(); if (env.riderOk && !env.riderOk(sel.duelist)) { warn('bench: the rider "' + sel.duelist + '" has no body in this build, ' + STARTER.duelists[0] + ' rides'); sel.duelist = STARTER.duelists[0]; }
    { const M = (env.maps || MAPS).find(m => m.theme === (S.map || 'desert')); sel.map = M ? M.id : MAPS[0].id; }
    sel.difficulty = S.diff || (profile === 'player' && env.save.settings.difficulty) || 'easy';
    if (typeof document !== 'undefined') for (const id of ['startScreen', 'menuScreen', 'metaScreen']) { const el = document.getElementById(id); if (el) el.classList.remove('on'); }       // a menu page of the old screens that was open is put away, as its own Start button does
    env.begin('run', sel);
    const done = () => { if (env.mode() !== 'play') return setTimeout(done, 50);
      if (S.board !== undefined && typeof window !== 'undefined') window.__dsBoardId = /^\d+$/.test(S.board) ? +S.board : S.board; if (dropped && env.input) { env.input.yaw = dropped.yaw; env.input.pitch = 0; if (env.chase) env.chase.reset(); } if (typeof document !== 'undefined') document.documentElement.classList.remove('ds-drop'); };
    setTimeout(done, 0); return true;
  }
  const loadBuild = code => { const raw = decodeSetup(code); if (!raw) { warn('bench: the setup could not be read'); return false; } S = cleanSetup(Object.assign({}, raw, { profile }), T, warn); return start(); };

  // ---- what is there ----
  const nearPlace = () => { const PK = g.map && g.map.world && g.map.world.parks; if (!PK || !PK.byId) return null; let best = null, bd = 1e9; for (const id of Object.keys(PK.byId)) { const P = PK.byId[id], d = Math.hypot(P.x - g.p.x, P.z - g.p.z); if (d < bd) { bd = d; best = id; } } return best && bd <= Math.max(128, 1.5 * Math.max(PK.byId[best].A || 0, PK.byId[best].B || 0)) ? best : null; };
  const state = () => { const f = g.field, e = g.en, en = {}; let total = 0; const name = {}; for (const k of Object.keys(KINDS)) name[KINDS[k].id] = k; for (let i = 0; i < e.max; i++) if (e.alive[i]) { const k = name[e.kind[i]] || String(e.kind[i]); en[k] = (en[k] || 0) + 1; total++; }
    return { mode: env.mode(), profile, saveBacked: env.host.save.backed ? !!env.host.save.backed() : true, place: nearPlace(), dropped: dropped ? dropped.id : (g.opts.test ? g.opts.test.id : null), pos: { x: +g.p.x.toFixed(2), y: +g.p.y.toFixed(2), z: +g.p.z.toFixed(2), heading: +(g.p.ride && g.p.ride.on ? g.p.ride.heading : g.p.face).toFixed(3) },
      rider: g.duelist, board: typeof window !== 'undefined' ? window.__dsBoardId : null, difficulty: g.difficulty, time: TIMES[Math.min(2, g.stage || 0)],
      hand: handOrder().map(m => ({ id: m.id, name: (D(m.id) || {}).name || m.id, level: m.level, fused: !!FUSIONS[m.id], from: FUSIONS[m.id] ? FUSIONS[m.id].from : undefined, out: f.monsters.includes(m), lab: labIdOf(m.id), mutation: g.fxMut && g.fxMut[m.id] ? g.fxMut[m.id] : null, attack: atkName(m.id), baked: FUSIONS[m.id] ? FUSIONS[m.id].baked || null : null })), zones: f.monsters.length,
      active: handOrder().map((m, n) => (f.monsters.includes(m) ? n : -1)).filter(n => n >= 0), chimera: env.chimera ? env.chimera() : null,
      items: g.items.slice(), boons: g.blessings.slice(), spells: f.spells.filter(Boolean).map(s => ({ id: s.id, level: s.level })), gold: g.coins, hp: g.p.hp, maxHp: g.p.maxHp,
      clock: { t: +g.t.toFixed(2), stage: g.stage || 0, stageClock: +(g.sc || 0).toFixed(2), frozen: rules.clockFreeze }, enemies: en, enemyCount: total, bosses: g.sp.filter(s => s.alive).map(s => s.id || s.kind), rules: Object.assign({}, rules), seed: g.seed, setup: S, park: parkState(), arena: arenaInfo() }; };
  const handOrder = () => { const out = g.field.monsters.filter(Boolean), held = g.benchHeld || []; if (!held.length) return out; const all = out.concat(held), o = g.benchOrder; return o && o.length === all.length && o.every(m => all.includes(m)) ? o.slice() : all; };       // the hand in the order setHand gave it, so active() indexes stay put
  const atkName = id => { try { return buildFor(g, id).name; } catch (e) { return null; } };
  // every summon and Fusion the bench can name: id, name, element(s), rank, the lab's id (its body recipe; a Fusion's fx_<Line>__<graft>)
  const summonRows = () => Object.keys(MONSTERS).concat(Object.keys(FUSIONS)).map(id => { const d = D(id); return { id, name: d.name, element: (d.elements || [])[0] || null, elements: (d.elements || []).slice(), rank: FUSIONS[id] ? FUSIONS[id].rank || 1 : 0, lab: labIdOf(id), fused: !!FUSIONS[id] }; });
  const list = () => { const boards = []; if (env.boardsOf) for (const id of T.riders) if (!env.riderOk || env.riderOk(id)) for (const b of env.boardsOf(id) || []) boards.push(b.id);
    return { places: T.places.slice(), testPlaces: T.testPlaces.slice(), maps: T.maps.slice(), riders: T.riders.filter(id => !env.riderOk || env.riderOk(id)), boards, cardBacks: T.boards.slice(), summons: summonRows(), fusions: T.fusions.concat(Object.keys(FUSIONS).filter(id => !T.fusions.includes(id))), items: T.items.slice(), boons: T.boons.slice(), spells: T.spells.slice(), enemies: T.enemies.slice(), bosses: T.bosses.slice(), arena: [], mega: [], times: T.times.slice(), diffs: T.diffs.slice(),
      parkFormat: FORMAT_V, parkOps: parkOps(), parkModels: parkModels(), parkStyle: parkStyle('desert'), parkMarks: MARK_KINDS.slice(),
      parkSigns: Object.keys(SIGNS), parkGoals: Object.keys(GOALS), parkItems: Object.keys(PICKUPS), parkLines: LINES.slice() }; };

  // ---- a park from the Level builder (src/sim/parkload.js): loaded into this run, ridden, and back to the editor ----
  let lateLooks = null, park = null, parkChain = Promise.resolve(), exitArm = true, keyHeld = 0, selT = -1, selRT = false;
  const wait = (ok, ms) => new Promise(res => { const t0 = Date.now(), f = () => (ok() ? res(true) : Date.now() - t0 > ms ? res(false) : setTimeout(f, 50)); f(); });
  const parent = () => (typeof window !== 'undefined' && window.parent && window.parent !== window ? window.parent : null);
  // a file parent ('null' or 'file://') is answered with '*': it goes to that one window all the same
  const tell = (msg, to, origin) => { const t = to || parent(); if (!t) return; const o = !opaqueOrigin(origin) ? origin : PARENT_ORIGIN || '*'; try { t.postMessage(msg, o); } catch (e) { warn('bench: the park message could not be sent: ' + (e && e.message)); } };
  async function loadParkNow(rec, o) {
    o = Object.assign({ sandbox: true, mechanics: false }, S && S.time ? { time: S.time } : {}, o || {});       // time: the setup's time word (time=night in the address) unless the call gives its own
    if (typeof rec === 'string') { try { rec = JSON.parse(rec); } catch (e) { return { ok: false, faults: [{ level: 'error', code: 'record', text: 'the park is not JSON: ' + e.message }] }; } }
    const pre = validatePark(rec); if (pre.some(f => f.level === 'error')) return { ok: false, faults: pre };
    let gone = [];       // placed models whose file did not load: drawn as red markers and listed as model-missing faults
    const kitIds = (rec.ops || []).filter(op => Array.isArray(op) && op[0] === 'kit').map(op => op[1]).concat((rec.mesh || []).filter(m => m && m.k === 'kit').map(m => m.id));       /* the park's kits: a landmark of another map (an orchard kit in a desert test drop) is not in the boot's own model list */
    if (env.propLooks && ((rec.props && rec.props.length) || (rec.marks && rec.marks.length) || kitIds.length)) { const ids = [...new Set((rec.props || []).flatMap(p => (p ? [p.id, modelOf(p.look) ? p.look : null] : [])).concat((rec.marks || []).map(m => (m && typeof m === 'object' ? markModel(m) : null)), kitIds).filter(x => typeof x === 'string' && x))];       /* (and the models of the marks that stand as one: the altar, a chest, the camp) */       /* a look given as a model id is loaded too */ try { const pl = Promise.resolve(env.propLooks(ids)); lateLooks = null; if (!(await Promise.race([pl.then(() => true), new Promise(r => setTimeout(() => r(false), 45000))]))) lateLooks = pl; else { const got = await pl; if (Array.isArray(got)) gone = ids.filter(id => !got.includes(id) && modelOf(id) && modelOf(id).art); } } catch (e) { warn('bench: the props\' models could not be loaded: ' + (e && e.message)); } }       /* the park is built with its props' own models: from a PC's packed files the first load can take many seconds, and a park built before they arrive shows only its ride blocks (plain stone boxes); if they come later still, the park is built again once they are in */
    if (env.mode() !== 'play' && env.mode() !== 'pause') { g.opts.test = Object.assign({}, g.opts.test || {}, { id: CUSTOM_ID, husks: 0, sandbox: o.sandbox !== false }); ensureCustom(); if (!armed || (env.mode() === 'start' && Date.now() - startAt > 4000)) start(); if (!(await wait(() => env.mode() === 'play', 30000))) return { ok: false, faults: pre.concat([{ level: 'error', code: 'record', text: 'the run did not start' }]) }; }
    if (env.missingKits) env.missingKits(Object.fromEntries(gone.map(id => { const M = modelOf(id); return [id, { w: M.w, d: M.d, h: M.h }]; })));
    const r = loadParkInto(g, rec, o); if (!r.ok) return { ok: false, faults: r.faults };
    for (const id of gone) r.faults.push({ level: 'warn', code: 'model-missing', id, text: 'model ' + id + ' did not load in this ride: drawn as a red marker' });
    setRule({ specialInf: o.sandbox !== false ? true : !!(S && S.rules && S.rules.specialInf) });       // sandbox: endless Special; otherwise the build's own rule (a sandbox load before does not stick)
    if (env.mode() === 'pause' && env.resume) env.resume();       // back from the editor (the exit hold let the pointer go, which pauses): the new park rides at once
    if (r.drop && env.input) { env.input.yaw = r.drop.yaw; env.input.pitch = 0; if (env.chase) env.chase.reset(); }
    if (typeof document !== 'undefined') { document.body.classList.add('ride-only'); document.documentElement.classList.remove('ds-drop'); }
    park = { id: rec.id || null, name: rec.name || null, map: rec.map || null, A: rec.A, B: rec.B, sandbox: o.sandbox !== false, mechanics: !!o.mechanics, start: r.start, faults: r.faults, at: Date.now(), builds: (park ? park.builds : 0) + 1 };
    if (lateLooks) { const L = lateLooks, b = park.builds; lateLooks = null; L.then(() => { if (park && park.builds === b) loadPark(rec, o); }); }
    return { ok: true, faults: r.faults, start: r.start };
  }
  const loadPark = (rec, o) => (parkChain = parkChain.then(() => loadParkNow(rec, o)).catch(e => ({ ok: false, faults: [{ level: 'error', code: 'crash', text: String(e && e.stack || e).slice(0, 400) }] })));
  // where the camera and the rider are, in the park's frame (metres, u east, v north, y over the park's ground; face in degrees counter-clockwise from +u, fov in degrees)
  function exitInfo() {
    const P = customPlace(g), c = env.camera; let cam = null;
    if (P && c && c.position && c.matrixWorld) { c.updateMatrixWorld && c.updateMatrixWorld(); const e = c.matrixWorld.elements, fx = -e[8], fy = -e[9], fz = -e[10], at = (x, y, z) => { const [u, v] = toLocal(P, x, z); return { u: +u.toFixed(2), v: +v.toFixed(2), y: +(y - P.hc).toFixed(2) }; };
      cam = { pos: at(c.position.x, c.position.y, c.position.z), target: at(c.position.x + fx * 20, c.position.y + fy * 20, c.position.z + fz * 20), fov: +(c.fov || 0).toFixed(1) }; }
    return { type: 'ds-park-exit', id: park ? park.id : null, cam, rider: riderInPark(g) };
  }
  const exitPark = () => { const m = exitInfo(); tell(m); try { if (typeof document !== 'undefined' && document.exitPointerLock) document.exitPointerLock(); } catch (e) { /* no lock */ } return m; };
  // the way back: Select + RT held (or the ` key) for 0.6 s; a Select tap alone puts the rider back at the start
  const HOLD = 0.6;
  function parkPadTick(now) {
    if (typeof navigator !== 'undefined' && navigator.getGamepads && inCustom(g) && env.mode() === 'play') {
      let pad = null; for (const q of navigator.getGamepads() || []) if (q && q.connected !== false && q.buttons && q.buttons.length > 8) { pad = q; break; }
      const sel = !!(pad && pad.buttons[8] && pad.buttons[8].pressed), rt = !!(pad && pad.buttons[7] && (pad.buttons[7].pressed || pad.buttons[7].value > 0.5));
      if (sel && selT < 0) { selT = now; selRT = false; } if (sel && rt) selRT = true;
      if (!sel && selT >= 0) { if (!selRT && now - selT < 0.5) { const d = testDrop(g); if (d && env.input) { env.input.yaw = d.yaw; env.input.pitch = 0; if (env.chase) env.chase.reset(); } } selT = -1; }
      if (sel && rt) { if (!(parkPadTick.t0 >= 0)) parkPadTick.t0 = now; } else parkPadTick.t0 = -1; const held = parkPadTick.t0 >= 0 ? now - parkPadTick.t0 : 0;       // real time held (a slow frame still counts)
      const keyed = keyHeld > 0 && now - keyHeld >= HOLD;
      if ((held >= HOLD || keyed) && exitArm) { exitArm = false; exitPark(); } else if (!(sel && rt) && !keyHeld) exitArm = true;
    } else parkPadTick.t0 = -1;
  }
  if (typeof window !== 'undefined' && typeof requestAnimationFrame === 'function') {
    const loop = t => { try { parkPadTick(t / 1000); } catch (e) { /* the pad went away */ } requestAnimationFrame(loop); }; requestAnimationFrame(loop);
    window.addEventListener('keydown', e => { if (e.code === 'Backquote' && inCustom(g)) { e.preventDefault(); if (!e.repeat && !keyHeld) keyHeld = performance.now() / 1000; } });
    window.addEventListener('keyup', e => { if (e.code === 'Backquote') { keyHeld = 0; exitArm = true; } });
    parkMsg = e => { const d = e.data || {}; loadPark(d.park, d.opts).then(r => tell({ type: r.ok ? 'ds-park-ok' : 'ds-park-error', id: d.park && d.park.id, faults: r.faults || [], start: r.start || null }, parent(), e.origin)); };       // (the listener let only the parent through)
    for (const e of PARK_Q.splice(0)) parkMsg(e);
    if (CUSTOM) tell({ type: 'ds-park-ready', format: FORMAT_V });
  }
  const parkState = () => { const P = customPlace(g); if (!P || !inCustom(g)) return null; return Object.assign({}, park || {}, { place: CUSTOM_ID, marks: P.marks || [], props: (P.props || []).length, dangers: (P.dangers || []).map(d => ({ id: d.id, danger: d.danger, u: d.u, v: d.v, prop: d.prop })), liquids: liquidSummary(P.liquids), rider: riderInPark(g) }); };

  // ---- the save ----
  const persist = () => env.writeSave(env.host, env.save);
  const api = { loadBuild, spawn, giveSummon, fuse, setHand, active, chimera: () => (env.chimera ? env.chimera() : null), giveItem, giveBoon, giveSpell, setRule, goPlace, setArena, reset: () => start(), list, state, loadPark, exitPark, validatePark,
    // the ride lines (src/sim/ridearcs.js) of a park record, one op, a piece, a prop or a gap mark (none: the park loaded here), and whether a point [u, y, v] is on one
    rideArcs: (x, o) => { const P = x == null ? customPlace(g) : x; return P ? rideArcs(P, o) : []; },
    reachCheck: (pt, x, o) => { const arcs = Array.isArray(x) && (!x.length || (x[0] && x[0].pts)) ? x : api.rideArcs(x, o); return reachCheck(pt, arcs, o); },
    encode: s => encodeSetup(s || S), decode: decodeSetup, setup: () => S,
    save: () => env.save,
    unlockAll() { unlockAllMeta(env.save.meta); g.opts.meta = env.simMeta ? env.simMeta(env.save.meta) : g.opts.meta; persist(); if (env.afterSave) env.afterSave(); return { profile, written: profile === 'player' && state().saveBacked }; },       // under profile=test the store is memory, so nothing real is written
    resetSave() { const f = env.fresh(); for (const k of Object.keys(env.save)) delete env.save[k]; Object.assign(env.save, f); persist(); if (env.afterSave) env.afterSave(); return { profile, written: profile === 'player' && state().saveBacked }; } };
  exposeDev('__dsBench', api);
  if (typeof window !== 'undefined') {
    benchMsg = async e => { const d = e.data || {}, to = e.source, reply = m => tell(Object.assign({ type: 'ds-bench-r', id: d.id }, m), to, e.origin);
      if (!BENCH_FNS.includes(d.fn) || typeof api[d.fn] !== 'function') { reply({ ok: false, error: 'unknown call ' + d.fn }); return; }
      try { reply({ ok: true, value: jsonSafe(await api[d.fn](...(Array.isArray(d.args) ? d.args : []))) }); } catch (err) { reply({ ok: false, error: String(err && err.message || err) }); } };
    for (const e of BENCH_Q.splice(0)) benchMsg(e);
  }
  if (ASK && S.go) start(); else if (typeof document !== 'undefined') document.documentElement.classList.remove('ds-drop');
  return api;
}
