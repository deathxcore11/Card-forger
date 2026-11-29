import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { heightAt, streamTo } from '../src/sim/terrain.js';
import { toWorld, placeSpec } from '../src/gen/world/places.js';
// story sites (map thread, 29 Nov 5:50 PM ET): 20 in the desert plan, each with one story mark the action button reads
const mk = () => { const g = new Game(5, { duelist: 'kael', mode: 'run', world: 'regions', terrain: 'open', card: true, offers: false, difficulty: 'easy', plan: true }); g.god = true; g.spawnAcc = -1e9; return g; };
const C = { f: 0, r: 0, yaw: 0 };

test('story: all 20 sites stand in the plan with one story mark each', () => {
  const g = mk(), B = g.map.world.parks.byId; let n = 0;
  for (let i = 1; i <= 20; i++) { const id = 'desert-secret-' + String(i).padStart(2, '0'), P = B[id]; assert.ok(P, id + ' placed'); assert.equal(P.plan, 'story'); const ms = placeSpec(P.kind).marks.filter(m => m.k === 'story'); assert.equal(ms.length, 1, id); assert.ok(ms[0].read.length > 10); n++; }
  assert.equal(n, 20);
});

test('story: at the mark the prompt asks for the action button, a press shows the line once as found', () => {
  const g = mk(), P = g.map.world.parks.byId['desert-secret-10'], m = placeSpec(P.kind).marks.find(q => q.k === 'story'), w = toWorld(P, m.u, m.v);
  g.step(0.5, C); streamTo(w[0], w[1], 80, 8); g.p.x = w[0]; g.p.z = w[1] - 1; g.p.y = heightAt(g.p.x, g.p.z); g.p.vx = g.p.vz = 0; if (g.p.ride) g.p.ride.speed = 0;
  g.step(1 / 60, C); assert.equal(g.prompt, '{use}: read');
  const e0 = g.evHead; g.step(1 / 60, { ...C, use: true }); let line = null; for (let k = e0; k < g.evHead; k++) { const i = k & (g.evCap - 1); if (g.evType[i] === 'banner') line = g.evData[i]; }
  assert.equal(line, m.read); assert.ok(g.storyRead.has('desert-secret-10'));
});
