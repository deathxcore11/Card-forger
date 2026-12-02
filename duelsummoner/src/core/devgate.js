// The dev gate: the ONE place that reads the page address. Every dev door of the game (debug=1, gym=1, test=<place>, go=1, the feel sliders,
// the window.__ds test hooks and the rest of DEV_WORDS) asks here, and gets nothing in a player build.
// A player build is: PLAYER true in src/core/build.js (the app packaging step flips it), or the app's own marks on the page
// (its user agent word, or the object it gives the page). In a player build DEV is false, devParam() is null for every word and exposeDev() does nothing.
// Words are read from the query string and from the hash (#a=1&b=2, and the old #test-<id>); the query wins when both carry a word.
import { PLAYER } from './build.js';

// every word that opens a dev door. A word not listed here is never returned by devParam.
export const DEV_WORDS = ['debug', 'gym', 'test', 'husks', 'trick', 'special', 'fps', 'motion', 'dev', 'blocks', 'composite', 'scenery', 'props', 'terrain', 'arch', 'menuseed', 'menuarch',
  'proof', 'seed', 'sample', 'roster', 'foot', 'flow', 'plan', 'feel3', 'beat', 'board', 'court', 'fxlab', 'detail', 'device', 'name', 'rigyaw', 'moments',
  'go', 'at', 'rider', 'hand', 'items', 'boons', 'spells', 'time', 'diff', 'god', 'slow', 'spawn', 'setup', 'profile', 'map', 'theme', 'arena', 'horde', 'mouth'];
// words the game itself uses (the map pick restarts the page on ?map=<theme>): present alone they do not make a dev session
const PLAIN = new Set(['map', 'theme']);

const dec = s => { try { return decodeURIComponent(s); } catch (e) { return s; } };
// the words of a query string and a hash, as a Map. In the query '+' is a space (the form rule); in the hash it stays a plus.
export function readWords(search, hash) {
  const out = new Map(), put = (k, v) => { if (k && !out.has(k)) out.set(k, v); };
  const s = String(search || '').replace(/^\?/, ''), h = String(hash || '').replace(/^#/, '');
  for (const part of s.split('&')) { if (!part) continue; const i = part.indexOf('='); put(dec(i < 0 ? part : part.slice(0, i)), i < 0 ? '' : dec(part.slice(i + 1).replace(/\+/g, ' '))); }
  for (const part of h.split('&')) { if (!part) continue; const i = part.indexOf('='), m = i < 0 ? /^test-(.+)$/.exec(part) : null;
    if (m) put('test', dec(m[1])); else put(dec(i < 0 ? part : part.slice(0, i)), i < 0 ? '' : dec(part.slice(i + 1))); }
  return out;
}

// true when the page runs inside the app: its user agent word, or the object the app gives the page
export function appMarked(w) {
  try { const n = (w && w.navigator) || (typeof navigator !== 'undefined' ? navigator : null); if (n && / CardStashyDS/.test(n.userAgent || '')) return true; if (w && w.CardStashyDS) return true; } catch (e) { /* no page */ }
  return false;
}

// A gate over one address. player true shuts every door.
export function makeGate({ search = '', hash = '', player = false } = {}) {
  const words = player ? new Map() : readWords(search, hash), known = new Set(DEV_WORDS);
  let dev = false; if (!player) for (const k of words.keys()) if (known.has(k) && !PLAIN.has(k)) { dev = true; break; }
  const devParam = name => (!player && known.has(name) && words.has(name) ? words.get(name) : null);
  // the dev words as one query string ('?a=1&b=2'), for the many small tests of the form /[?&]word=1/; '' in a player build
  const q = player ? '' : [...words].filter(([k]) => known.has(k)).map(([k, v], i) => (i ? '&' : '?') + encodeURIComponent(k) + (v === '' ? '' : '=' + encodeURIComponent(v).replace(/%2C/gi, ',').replace(/%3A/gi, ':').replace(/%40/g, '@'))).join('');
  return { player: !!player, DEV: dev, devParam, devQuery: () => q, devOn: (name, v = '1') => devParam(name) === v };
}

const W = typeof window !== 'undefined' ? window : null, L = (W && W.location) || (typeof location !== 'undefined' ? location : null);
export const PLAYER_BUILD = !!PLAYER || appMarked(W);
const G = makeGate({ search: L ? L.search : '', hash: L ? L.hash : '', player: PLAYER_BUILD });
export const DEV = G.DEV;
export const devParam = G.devParam;
export const devOn = G.devOn;
export const devQuery = G.devQuery;

// Put a test hook on the page (window.__ds, window.__dsBench). Never in a player build. Returns the object, or null when it was not put.
export function exposeDev(name, obj) { if (PLAYER_BUILD || !W || !/^__ds/.test(name)) return null; W[name] = obj; return obj; }
// a hook a tool put on the page before the game started (window.__dsTestRoom); null in a player build
export function devGlobal(name) { return PLAYER_BUILD || !W ? null : (W[name] === undefined ? null : W[name]); }

// The words the game itself needs from the address, player build or not: the map the page was started on (?map=<theme>, or #<theme>), the two-screen page (?thor=1).
// Not dev doors: they pick nothing a player cannot pick from the menus.
export function pageWord(name) {
  if (!L || (name !== 'map' && name !== 'theme' && name !== 'thor')) return null;
  const m = readWords(L.search, ''); return m.has(name) ? m.get(name) : null;
}
export const pageSearch = () => (L ? L.search || '' : '');
export const pageHash = () => (L ? (L.hash || '').slice(1) : '');
