// Map 2 sim start (LEDGER-11, Randall's yes 11 Dec): a run of Medium or Hard that begins in its second act, the stage the game names "Ashen Orchard", with a FIXED hand and nothing else
// (no items, no Sleeves, no boons): four summons of one element at one level, so a test reads what one thing changes. This file only builds the start.
// RUNS ARE HELD until Randall confirms that act is the "Map 2" he means (the coordinator is asking him): without MAP2_CONFIRMED=1 the CLI builds the start, checks it and stops.
//   node tools/map2start.mjs [element] [seed] [difficulty] [level]        (builds and checks the start only)
//   import { startMap2, HANDS } from './map2start.mjs'      (what a test tool reads: the Game, ready to step)
import { Game } from '../src/sim/game.js';
import { jumpToStage } from '../src/sim/stages.js';
import { recompute } from '../src/sim/field.js';
import { SIG_ON } from '../src/data/moves.js';
import { SIG } from '../src/data/sig.gen.js';
import { MONSTERS } from '../src/data/cards.js';
import { ALIAS } from '../src/data/roster.js';
import { gameOpts, metaFor } from './balancesim.mjs';

export const ACT = 1, ACT_NAME = 'Ashen Orchard';
const gameId = id => (MONSTERS[id] ? id : Object.keys(ALIAS).find(k => ALIAS[k] === id));
const ELEMENTS = ['fire', 'lightning', 'ice', 'poison', 'wind', 'earth', 'light', 'dark'];
// the fixed hand of an element: its first four summons in id order that fire the remade attacks (a summon of an element not switched on keeps its old attack and is not offered)
export function handOf(element) {
  const all = Object.keys(SIG).map(gameId).filter(id => id && MONSTERS[id] && MONSTERS[id].elements[0] === element).sort();
  if (SIG_ON.size && !SIG_ON.has(element)) throw new Error(element + ' is not switched on (src/data/moves.js SIG_ON): its summons have no remade attack to read');
  return all.slice(0, 4);
}
export const HANDS = () => Object.fromEntries(ELEMENTS.filter(e => SIG_ON.has(e)).map(e => [e, handOf(e)]));
// a Game on act 2 with the hand on the field at `level`, no items, no Sleeves; the caller steps it (tools/goodbot.mjs plays it)
export function startMap2(seed, o = {}) {
  const diff = o.difficulty || 'hard', g = new Game(seed, gameOpts(diff, metaFor('full'), o.duelist || 'kael'));
  g.tick({ f: 0, r: 0, yaw: 0, jump: false, dash: false, slide: false, use: false });
  jumpToStage(g, ACT); g.items = []; g.offer = null;
  const hand = o.hand || handOf(o.element || 'fire'), lv = o.level || 4;
  g.field.monsters.fill(null); hand.forEach((id, k) => { g.field.monsters[k] = { id, level: lv, cd: 0.1 + k * 0.2, ang: k * 1.57, x: g.p.x, y: g.p.y, z: g.p.z, px: g.p.x, py: g.p.y, pz: g.p.z, rar: 'common', rm: [] }; });
  recompute(g); return g;
}
if (process.argv[1] && process.argv[1].endsWith('map2start.mjs')) {
  const [element = 'fire', seed = '1', diff = 'hard', level = '4'] = process.argv.slice(2);
  const g = startMap2(+seed, { element, difficulty: diff, level: +level }), name = g.stageSpec && g.stageSpec.name;
  const ok = name === ACT_NAME && g.stage === ACT && g.field.monsters.filter(Boolean).length === 4 && g.items.length === 0;
  console.log(`start: ${diff} act ${g.stage + 1} "${name}", hand ${g.field.monsters.filter(Boolean).map(m => m.id + ' lv' + m.level).join(', ')}, ${g.items.length} items, ${g.field.spells ? g.field.spells.filter(Boolean).length : 0} Sleeves: ${ok ? 'ok' : 'WRONG'}`);
  if (!ok) process.exit(1);
  if (process.env.MAP2_CONFIRMED !== '1') { console.log('HELD: the runs wait for Randall to confirm which act is Map 2. Nothing was run.'); process.exit(0); }
  console.log('MAP2_CONFIRMED=1: the test tools may run from startMap2 (this file does not run them).');
}
