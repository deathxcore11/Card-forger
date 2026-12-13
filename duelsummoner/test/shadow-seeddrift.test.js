// Two leftovers from the 11 Dec build list (SUM-14, family traits): Shadow stops ranged shots, and Seed Drift's strikes drift. Fixed 13 Dec.
// Headless only: an enemy is set beside the rider by hand, and a summon is put on the field by hand. Nothing here was seen in a real match.
import './sig-all-on.mjs';
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js'; import { spawnEnemy } from '../src/sim/enemies.js';
import { famOf } from '../src/sim/traits.js';

const mk = () => { const g = new Game(5, { mode: 'run', duelist: 'kael', offers: false, difficulty: 'easy' }); g.spawnAcc = -1e9; g.god = true; g.field.monsters.fill(null); g.en.alive.fill(0); return g; };
const seer = g => { spawnEnemy(g, 'seer', { x: g.p.x + 10, z: g.p.z }); const i = g.lastSlot; g.en.hp[i] = g.en.mhp[i] = 1e6; g.en.stT[i] = 0; return i; };
const boltsOut = g => g.eb.filter(b => b.on).length;
const steps = (g, n, each) => { let most = 0; for (let t = 0; t < n; t++) { if (each) each(); g.step(1 / 60, {}); most = Math.max(most, boltsOut(g)); } return most; };

test('Shadow: a Glass Seer it hit does not fire at the rider for its 1 s, and a shot it was aiming is dropped', () => {
  { const g = mk(); seer(g); assert.ok(steps(g, 180) > 0, 'with no Shadow it fires (the control)'); }
  { const g = mk(), i = seer(g); assert.equal(steps(g, 180, () => { g.en.shy[i] = 1; }), 0, 'kept shy: it never fires'); }
  { const g = mk(), i = seer(g); let t = 0; while (g.en.st[i] !== 1 && t++ < 240) g.step(1 / 60, {}); assert.equal(g.en.st[i], 1, 'it began to aim');
    g.en.shy[i] = 1; assert.equal(steps(g, 50), 0, 'the aimed shot is dropped while it cannot see the rider'); }
});
test('Seed Drift: a strike from a Seed Drift summon drifts in flight onto the nearest enemy and draws a wind streak; Slash and Roll have nothing in flight', () => {
  const ids = ['maple-bat', 'thistledown-chick', 'burr-hare', 'kite-spider', 'samara-mantis', 'tumbleweed-ox'];
  for (const id of ids) assert.equal(famOf(id), 'seed-drift', id);
  const out = {};
  for (const id of ids) { const g = mk(), ev = []; const e0 = g.emit.bind(g); g.emit = (t, a, b, c, d) => { if (t === 'seeddrift') ev.push(d); return e0(t, a, b, c, d); };
    g.field.monsters[0] = { id, level: 5, x: g.p.x, y: g.p.y + 2, z: g.p.z, cd: 0 };
    for (let k = 0; k < 6; k++) { spawnEnemy(g, 'husk', { x: g.p.x + 6 + 2 * k, z: g.p.z + 2 * k }); g.en.hp[g.lastSlot] = g.en.mhp[g.lastSlot] = 1e6; }
    for (let t = 0; t < 900; t++) g.step(1 / 60, {});
    out[id] = g.seedDrifts | 0; if (out[id]) { assert.ok(ev.length === out[id] && ev.every(d => Number.isFinite(d.x)), id + ': each drift is told to the view'); } }
  for (const id of ['maple-bat', 'thistledown-chick', 'burr-hare', 'kite-spider']) assert.ok(out[id] > 0, id + ' (a Dive, Pounce, Spit or Fall) drifted: ' + JSON.stringify(out));
  for (const id of ['samara-mantis', 'tumbleweed-ox']) assert.equal(out[id], 0, id + ' hits at once');
});
