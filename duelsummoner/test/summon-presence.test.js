// Owner, 4 Dec (playing in the Bible): a Fusion's level-up card had no picture, the summons stood inside each other and the rider, and all looked one way.
// The card picture is one rule for every card; bodies are spaced by their real size (data/scale.js), in their slots and in a fight.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { spawnEnemy } from '../src/sim/enemies.js';
import { MONSTERS, FUSIONS } from '../src/data/cards.js';
import '../src/data/basics.js';
import { anyFusion } from '../src/sim/field.js';
import { summonArt } from '../src/data/summonArt.js';
import { bodyR } from '../src/sim/monsters.js';

test('every summon at every form, and every Fusion, has a card picture (the exact card that was blank: calf-mammoth + snowshoe-hare)', () => {
  const f = anyFusion('calf-mammoth', 'snowshoe-hare'); assert.ok(f && FUSIONS[f], 'the pair fuses');
  assert.equal(summonArt(f, 2), 'fx_' + f, 'a Fusion with no baked body shows its fused body, the one the field draws');
  const ids = Object.keys(MONSTERS); for (const id of ids) for (const lv of [1, 5, 10]) assert.ok(summonArt(id, lv), id + ' L' + lv);
  let n = 0; for (let i = 0; i < ids.length; i++) for (const j of [ids.indexOf(MONSTERS[ids[i]].partner), (i + 1) % ids.length, (i + 7) % ids.length]) { if (!(j >= 0) || j === i) continue; let x = null; try { x = anyFusion(ids[i], ids[j]); } catch (e) { /* not a pair */ } if (x) { n++; assert.ok(summonArt(x, 10), x); } }
  assert.ok(n > 300, 'swept ' + n + ' Fusions');
});

const IDLE = { f: 0, r: 0, yaw: 0, jump: false, dash: false, slide: false, use: false };
const mk = () => { const g = new Game(5, { mode: 'run', duelist: 'kael', offers: false, difficulty: 'easy' }); g.spawnAcc = -1e9; g.god = true; for (let i = 0; i < g.en.max; i++) g.en.alive[i] = 0; return g; };
const big = g => { const f = anyFusion('calf-mammoth', 'snowshoe-hare'); g.field.monsters = [f, 'snowshoe-hare', 'frost-lynx', 'calf-mammoth'].map(id => ({ id, level: 10, x: g.p.x, y: g.p.y, z: g.p.z })); };
const apart = (g, when) => { const L = g.field.monsters, p = g.p;
  for (let i = 0; i < L.length; i++) { const a = L[i], dp = Math.hypot(a.x - p.x, a.z - p.z); assert.ok(dp >= bodyR(a) + 0.85, when + ': ' + a.id + ' stands ' + dp.toFixed(2) + ' m from the rider, its body is ' + bodyR(a).toFixed(2) + ' m');
    for (let j = i + 1; j < L.length; j++) { const b = L[j], d = Math.hypot(a.x - b.x, a.z - b.z); assert.ok(d >= (bodyR(a) + bodyR(b)) * 0.9, when + ': ' + a.id + ' and ' + b.id + ' are ' + d.toFixed(2) + ' m apart, bodies ' + (bodyR(a) + bodyR(b)).toFixed(2) + ' m'); } } };

test('four full-size summons (the hand from his picture) never stand in each other or in the rider: at rest', () => {
  const g = mk(); big(g); for (let i = 0; i < 240; i++) { g.step(1 / 60, IDLE); if (i > 30) apart(g, 'rest t=' + g.t.toFixed(2)); }
});
test('...and in a fight, all on one crowd', () => {
  const g = mk(); big(g); for (let k = 0; k < 6; k++) { spawnEnemy(g, 'husk', { x: g.p.x + 9 + k * 0.4, z: g.p.z + 3 }); g.en.hp[g.lastSlot] = 1e6; } g.grid.rebuild(g.en.max, g.en.x, g.en.z, g.en.alive);
  for (let i = 0; i < 480; i++) { g.step(1 / 60, IDLE); if (i > 30) apart(g, 'fight t=' + g.t.toFixed(2)); }
});
