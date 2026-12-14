// The six park signs in the desert's real squares (his tap "Yes, build all six", 11 Dec 4:53 PM ET): with the squares on (opts.squares, still OFF by default), Tomb Field's own
// objective marks (Boon, Wager, Pick 1 of 3, the Press) are live in a run. Headless only: the rider is put in the zone and the score is fed as banked events; nothing was ridden.
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { squaresInto } from '../src/sim/squares.js';
import { SQUARE_FILES, SQUARE_SLOTS, SQUARE_REV } from '../src/data/squares/index.js';
import { setHuntSquares } from '../src/sim/hunt.js';
import { setSecretSquares } from '../src/sim/secret.js';
import { objectivesOf } from '../src/sim/parkobj.js';
import { toWorld } from '../src/gen/world/places.js';
import { Game } from '../src/sim/game.js'; import { put, run, I } from './ride-rig.mjs';

const recs = {}; for (const f of SQUARE_FILES) { const r = JSON.parse(readFileSync(new URL('../src/data/squares/' + f + '-' + SQUARE_REV + '.json', import.meta.url), 'utf8')); recs[r.id] = r; }
const boot = () => { const o = { mode: 'run', duelist: 'kael', offers: false, difficulty: 'hard', card: true, terrain: 'open', tidy: false, big: true }; squaresInto(o, recs, SQUARE_SLOTS); const g = new Game(3, o); g.god = true; g.spawnAcc = -1e9; g.ev = []; return g; };
test.after(() => { setHuntSquares(null); setSecretSquares(null); });

test('squares: every placed square carries its signs, and Tomb Field holds Boon, Wager, Pick 1 of 3 and the Press', () => {
  const g = boot(), PK = g.map.world.parks;
  for (const id of Object.values(SQUARE_SLOTS)) { const P = PK.byId[recs[id] ? recs[id].id : id] || PK.byId[id]; assert.ok(P, id + ' placed'); const PO = objectivesOf(P); assert.ok(PO && PO.zones.length >= 3, id + ' has its signs: ' + (PO && PO.zones.map(z => z.sign))); }
  const T = objectivesOf(PK.byId[SQUARE_SLOTS[1]]); assert.deepEqual(T.zones.map(z => z.sign).sort(), ['boon', 'pick3', 'press', 'wager']);
});
test('squares: Tomb Field\'s Pick 1 of 3 pays a choice of three for score banked inside its ring', () => {
  const g = boot(), P = g.map.world.parks.byId[SQUARE_SLOTS[1]], Z = objectivesOf(P).zones.find(z => z.sign === 'pick3'), w = toWorld(P, Z.u, Z.v);
  put(g, w[0], w[1], 0, 0, 0, 0); run(g, 3, I); assert.ok(g.pobj && g.pobj.cur === SQUARE_SLOTS[1], 'the rider is in Tomb Field: ' + (g.pobj && g.pobj.cur));
  g.event('banked', Z.goal.n); put(g, w[0], w[1], 0, 0, 0, 0); run(g, 3, I);
  assert.ok(g.offer && g.offer.type === 'item' && g.offer.cards.length === 3, 'a choice of three items: ' + JSON.stringify(g.offer && g.offer.cards.map(c => c.id)));
});
