// Rook, the Wire Engineer (the owner's yes, 5 Dec 6:51 PM ET; plan doc "Rook, the last Trap kit"): a landing leaves a tripwire, the first enemy across it is held and the
// nearest summon strikes it; his passive Tripwire makes Hold Sleeve steps 40% bigger; his board counts the snaps of the best run. No Trap word is left in his kit.
import test from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Game } from '../src/sim/game.js'; import { recompute } from '../src/sim/field.js';
import { DUELISTS } from '../src/data/cards.js'; import '../src/data/duelists.js';
import { TRIPWIRE, TOME_MUL } from '../src/data/tomes.js';
import { tomeStep, holdK } from '../src/sim/tomes.js';
import { layWire, wireTick } from '../src/sim/wires.js';
import { spawnEnemy } from '../src/sim/enemies.js';
import { defaultMeta, applyRun } from '../src/core/meta.js';
import { boardEarned } from '../src/core/wardrobe.js';
const src = f => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');
const mk = duelist => { const g = new Game(909, { mode: 'run', duelist, offers: false, terrain: 'open', difficulty: 'easy' }); g.god = true; g.spawnAcc = -1e9; return g; };
const kit = () => { globalThis.window = globalThis; return import('../src/ui/kit/dsui-data.js').then(() => globalThis.DSUI.data.duelists.find(d => d.id === 'rook')); };
const foe = (g, x, z) => { spawnEnemy(g, 'husk', { x, z }); const i = g.lastSlot; g.en.x[i] = x; g.en.z[i] = z; return i; };

test('Rook is the Wire Engineer, and no Trap word is left in his kit, lines or hints', async () => {
  const D = DUELISTS.rook; assert.equal(D.name, 'Rook, Wire Engineer');
  assert.equal(D.rideStyle.name, 'Tripwire'); assert.equal(D.rideStyle.text, 'Landing leaves a tripwire where you touch down. The first enemy across it is held for ' + TRIPWIRE.hold + ' s and your nearest summon strikes it at once.');
  assert.equal(D.passive, 'Tripwire: Hold Sleeve steps are 40% bigger, so roots and slows last longer.');
  const K = await kit(); assert.equal(K.title, 'Wire Engineer'); assert.equal(K.boards[8].earn, 'Snap 300 enemies on your tripwires in one run as Rook.');
  assert.ok(!/\btraps?\b/i.test(JSON.stringify(D)), 'game entry'); assert.ok(!/\btraps?\b/i.test(JSON.stringify(K)), 'kit entry');
});

test('Tripwire: Rook\'s Hold Sleeve steps are 40% bigger; his other Sleeves and everyone else\'s are not', () => {
  assert.equal(TRIPWIRE.step, 0.4);
  const r = mk('rook'), k = mk('kael');
  for (let n = 0; n < 50; n++) { const a = tomeStep(r, 'tome-hold'); assert.ok(Math.abs(a.mul - TOME_MUL[a.rarity] * 1.4) < 1e-9, JSON.stringify(a)); const b = tomeStep(k, 'tome-hold'); assert.equal(b.mul, TOME_MUL[b.rarity]); const c = tomeStep(r, 'tome-might'); assert.equal(c.mul, TOME_MUL[c.rarity]); }
});

test('a landing lays a wire across his line where he touched down; at most TRIPWIRE.max are out; nobody else lays one', () => {
  const g = mk('rook'); g.p.x = 10; g.p.z = -4; const w = layWire(g, 0);
  assert.ok(w && Math.abs(Math.hypot(w.bx - w.ax, w.bz - w.az) - TRIPWIRE.len) < 1e-6 && Math.abs(w.az - w.bz) < 1e-6 && Math.abs((w.ax + w.bx) / 2 - 10) < 1e-6, 'across heading 0 (he rode +z), centred on him: ' + JSON.stringify(w));
  for (let n = 0; n < TRIPWIRE.max + 2; n++) layWire(g, n); assert.equal(g.wires.length, TRIPWIRE.max); assert.ok(!g.wires.includes(w), 'the oldest gave way');
  const seen = []; g.drainEvents(t => seen.push(t)); assert.ok(seen.includes('wire'), 'the view and the wire_pin clip hear it');
  const k = mk('kael'); assert.equal(layWire(k, 0), null); assert.ok(!k.wires);
  assert.match(src('sim/ride.js'), /layWire\(g, r\.heading \|\| 0\);/, 'the ride\'s landing (bank) lays it');
  assert.match(src('main.js'), /if \(type === 'wire'\) actors\.riderShot\('wire_pin'\);/); assert.match(src('view/motion/m3-cast-32-rook.js'), /wire_pin: \{/);
});

test('the first enemy across a wire is held and the nearest summon strikes it; the wire is spent; the Hold Sleeve holds longer', () => {
  const g = mk('rook'); g.p.x = 0; g.p.z = 0; layWire(g, 0); recompute(g);
  assert.ok(g.field.monsters.some(Boolean), 'he has a summon');
  const far = foe(g, 0, 20), on = foe(g, 2, 0.3), hp = g.en.hp[on]; wireTick(g, 1 / 60);
  assert.equal(g.wires.length, 0, 'spent'); assert.ok(Math.abs(g.en.root[on] - TRIPWIRE.hold * holdK(g)) < 1e-6, 'held'); assert.ok(!(g.en.root[far] > 0));
  assert.ok(g.en.hp[on] < hp || !g.en.alive[on], 'struck'); assert.equal(g.tf.tfSnaps, 1); assert.equal(g.tf.tfRoots, 1);
  const h = mk('rook'); const i = h.field.spells.findIndex(s => !s); h.field.spells[i] = { id: 'tome-hold', level: 10, sum: 10, cd: 0, rootFx: 0 }; recompute(h); h.p.x = 0; h.p.z = 0; layWire(h, 0); const j = foe(h, -3, 0.2); wireTick(h, 1 / 60);
  assert.ok(holdK(h) > 1 && h.en.root[j] > TRIPWIRE.hold + 1e-6, 'Hold Sleeve: ' + h.en.root[j]);
  const a = mk('rook'); a.p.x = 0; a.p.z = 0; layWire(a, 0); const x = foe(a, 1, 0); a.en.ace[x] = 1; wireTick(a, 1 / 60); assert.ok(!(a.en.root[x] > 0), 'an Ace shrugs off the hold'); assert.equal(a.tf.tfSnaps, 1);
});

test('his board: the best run\'s snaps are kept per character, and 300 earns it', async () => {
  const m = defaultMeta(), run = n => applyRun(m, { game: 'ds', big: true, mode: 'run', map: 'ruins', difficulty: 'easy', result: 'loss', timeSurvived: 300, kills: 100, items: [], duelist: 'rook', keys: [], oathsKept: [], level: 10, tf: { tfSnaps: n } });
  const K = await kit(); run(120); assert.equal(m.mastery.rook.snaps, 120); assert.equal(boardEarned(m, K, 8), false);
  run(310); run(40); assert.equal(m.mastery.rook.snaps, 310); assert.equal(boardEarned(m, K, 8), true);
});

test('the view draws each wire on the ground in pieces, with a lamp at each end, in amber', async () => {
  const { drawWires, WIRE_HEX } = await import('../src/view/wires.js'); const g = mk('rook'); g.p.x = 0; g.p.z = 0; layWire(g, 0.7); layWire(g, 2);
  const cards = [], areas = [], own = { card: (...a) => cards.push(a), area: (...a) => areas.push(a) };
  drawWires(own, g, (x, z) => 2 + x * 0.01, 0.25); assert.equal(areas.length, 4); assert.ok(cards.length >= 4 && cards.every(c => c[5] === WIRE_HEX && Math.abs(c[1] - (2 + c[0] * 0.01 + 0.07)) < 1e-9), 'on the ground under each piece');
  assert.ok(!((WIRE_HEX >> 16) > 0xf0 && ((WIRE_HEX >> 8) & 255) < 0x60), 'not red');
});
