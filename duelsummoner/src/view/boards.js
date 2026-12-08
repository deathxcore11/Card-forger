// The boards (owner approved 250 on 29 Nov 6:43 PM ET and 60 more at 8:28 PM ET; Bible DUEL-10, DUEL-21, DUEL-22, DUEL-28 to DUEL-33).
// The boards thread's engine draws them: assets/boards/engine.js, bd-emblems.js, bd-core.js and bd-data.js, loaded as plain scripts after three.js
// (runtime assets, kept out of the repo like the models). BOARDS.make(spec) gives { g, update(t, beat, flow, charge, calm), land(t), dispose }.
// One 23 x 11 block footprint like the ride card, nose at +x, so riding and collision never change. Without the files the ride card stays.
const BASE = 'assets/boards/', FILES = ['engine.js', 'bd-emblems.js', 'bd-core.js', 'bd-data.js'];
let state = 'idle', why = '';
export const boardsState = () => ({ state, why });
const addScript = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.async = false; s.onload = res; s.onerror = () => rej(new Error('missing ' + src)); document.head.appendChild(s); });
export async function loadBoards() {
  if (state !== 'idle') return state === 'ready';
  state = 'loading';
  try { for (const f of FILES) await addScript(BASE + f); if (!window.BOARDS || !window.BOARDS.make || !window.BOARD_DATA) throw new Error('board engine did not load'); state = 'ready'; }
  catch (e) { state = 'fallback'; why = e.message; console.warn('Boards unavailable, the ride card stays:', e.message); }
  return state === 'ready';
}
// a host that loads the four board scripts itself (one that cannot wait on loadBoards) takes them up here once they are in; the web game never calls it
export function adoptBoards() { if (state !== 'ready' && window.BOARDS && window.BOARDS.make && window.BOARD_DATA) state = 'ready'; return state === 'ready'; }
// a character's boards, as the data lists them (ten each); null when the character has none
export const boardsOf = id => (state === 'ready' && window.BOARD_DATA[id] ? window.BOARD_DATA[id].boards : null);
// the board a character rides: the chosen one when it exists, else the character's first (its Common starter, DUEL-22)
export function boardSpec(charId, k) { const L = boardsOf(charId); if (!L || !L.length) return null; return L.find(b => b.k === k || b.id === k) || L[0]; }
// a live board for the ride: the engine's group turned so its nose (+x) points along the card's forward (+z), scaled to the card's length in metres
export const BOARD_BLOCKS = 23;
export function makeBoard(spec, lengthM) {
  if (!spec || state !== 'ready') return null;
  let api; try { api = window.BOARDS.make(spec, { shadow: true }); } catch (e) { console.warn('Board failed:', spec.id, e.message); return null; }
  const wrap = new window.THREE.Group(); api.g.rotation.y = -Math.PI / 2; wrap.add(api.g); wrap.scale.setScalar(lengthM / BOARD_BLOCKS);
  return Object.assign({}, api, { root: wrap, id: spec.id, epic: spec.r === 'E' });
}
// the board's face lights from the scene's own sky light (bd-core setShade)
export function shadeBoards(scene) { if (state === 'ready' && window.BOARDS.setShade) try { window.BOARDS.setShade(scene); } catch (e) { /* the default shade stays */ } }
