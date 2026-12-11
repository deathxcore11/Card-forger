// UI-11: one 'placeEnter' event with the place's name when the rider enters a Place. Headless only.
import './sig-all-on.mjs';
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js'; import { put, run, I } from './ride-rig.mjs';
import { placeSpec } from '../src/gen/world/places.js';
test('placeEnter: entering a Place sends its name once; staying and re-entering within 3 s send nothing more', () => {
  const g = new Game(3, { mode: 'run', duelist: 'kael', offers: false, difficulty: 'easy', card: true, terrain: 'open', tidy: false, big: true, plan: true, mapId: 'desert' }); g.god = true; g.spawnAcc = -1e9; g.ev = [];
  const P = Object.values(g.map.world.parks.byId).find(q => q.id !== 'pstart' && placeSpec(q.id) && placeSpec(q.id).name); assert.ok(P);
  put(g, P.x + 400, P.z + 400, 0, 0, 0, 0); run(g, 30); const n0 = g.ev.filter(e => e[0] === 'placeEnter').length;
  put(g, P.x, P.z, 0, 0, 0, 0); run(g, 40); const e = g.ev.filter(x => x[0] === 'placeEnter'); assert.equal(e.length, n0 + 1); assert.equal(e[e.length - 1][1], placeSpec(P.id).name);
  run(g, 60); assert.equal(g.ev.filter(x => x[0] === 'placeEnter').length, n0 + 1, 'staying sends nothing');
});
