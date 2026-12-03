// FUS-18 roles: every creature has one, a Fusion carries the set of its parents', a role's moment hits with every element carried, Ward cuts and blocks the elements it carries.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { spawnEnemy } from '../src/sim/enemies.js';
import { MONSTERS, FUSIONS } from '../src/data/cards.js';
import { ROSTER, BASICS } from '../src/data/roster.js';
import { ROLES, ROLE_TABLE, roleByJob, isDerivedRole } from '../src/data/roles.js';
import { COURT_SUMMONS, SECRET_SUMMONS } from '../src/data/court.js';
import '../src/data/basics.js';
import { anyFusion } from '../src/sim/field.js';
import { fusionState, buildFor } from '../src/sim/fusion.js';
import { mapElement, roleMoment, roleElements, wardResist, statusSticks, roleTick, rolesOf } from '../src/sim/roles.js';
import { ELEMENTS } from '../src/data/elements.js';

const mk = () => { const g = new Game(5, { mode: 'run', duelist: 'kael', offers: false, difficulty: 'easy' }); g.spawnAcc = -1e9; g.god = true; for (let i = 0; i < g.en.max; i++) g.en.alive[i] = 0; return g; };
const crowd = (g, n, x0, z0) => { const out = []; for (let k = 0; k < n; k++) { spawnEnemy(g, 'husk', { x: x0 + k * 0.5, z: z0 }); g.en.hp[g.lastSlot] = 1e6; out.push(g.lastSlot); } g.grid.rebuild(g.en.max, g.en.x, g.en.z, g.en.alive); return out; };
const field = (g, ids) => { g.field.monsters = ids.map(id => ({ id, level: 10, x: g.p.x, y: g.p.y, z: g.p.z })); };
const ok = r => ROLES.includes(r);

test('no creature lacks a role: every monster card, every roster entry, every named and made Fusion', () => {
  for (const [id, D] of Object.entries(MONSTERS)) { assert.ok(ok(D.role), 'monster ' + id); assert.ok(D.roles.length && D.roles.every(ok), 'roles ' + id); }
  for (const e of Object.values(ROSTER)) { assert.ok(ok(e.role), 'roster ' + e.id); assert.ok(e.roles.length && e.roles.every(ok), 'roster roles ' + e.id); }
  for (const [id, D] of Object.entries(FUSIONS)) assert.ok(ok(D.role) && D.roles.every(ok), 'fusion ' + id);
  for (const s of [...COURT_SUMMONS, ...SECRET_SUMMONS]) assert.ok(ok(MONSTERS[s.id].role), 'court/secret ' + s.id);
  const a = COURT_SUMMONS.find(s => s.god === 'choir').id, b = COURT_SUMMONS.find(s => s.god === 'tallyman').id, el = anyFusion(a, b);
  assert.ok(FUSIONS[el] && FUSIONS[el].elder && ok(FUSIONS[el].role), 'an Elder Secret has a role');
});

test('SUM-09: the table names the roles; a creature it does not name takes the one rule from its job', () => {
  for (const [id, r] of Object.entries(ROLE_TABLE)) { assert.ok(ROSTER[id], 'table id exists: ' + id); assert.ok(ROSTER[id].roles.includes(r), id + ' carries ' + r); }
  assert.equal(ROSTER['halo-dove'].role, 'Ward'); assert.equal(ROSTER['coil-eel'].role, 'Answer'); assert.equal(ROSTER['kiln-snail'].role, 'Hold'); assert.equal(ROSTER['aubade-swan'].role, 'Mend');
  const d = BASICS.filter(b => isDerivedRole(b.id)); assert.ok(d.length > 200);
  for (const b of d) assert.equal(b.role, roleByJob(b.job), b.id);
  assert.deepEqual(['Guard', 'Support', 'Melee', 'Ranged', 'Area', 'Trick'].map(roleByJob), ['Hold', 'Mend', 'Strike', 'Strike', 'Strike', 'Strike']);
});

test('a Fusion carries the set of its parents\' roles, and the order its elements were fused', () => {
  const id = anyFusion('halo-dove', 'coil-eel'), D = FUSIONS[id];
  assert.deepEqual(D.roles, ['Ward', 'Answer']); assert.equal(D.role, 'Ward');
  assert.deepEqual(D.order, MONSTERS['halo-dove'].elements.concat(MONSTERS['coil-eel'].elements).filter((e, i, a) => a.indexOf(e) === i));
  assert.deepEqual(ROSTER['dawn-gryphon'].roles, ['Ward', 'Hold'], 'a named Fusion: both parents');
  const id2 = anyFusion(id, 'kiln-snail'); assert.deepEqual(FUSIONS[id2].roles, ['Ward', 'Answer', 'Hold'], 'a Fusion of a Fusion keeps every role');
});

test('a role moment hits with every element the Fusion carries, and sets each status', () => {
  const g = mk(), id = anyFusion('coil-eel', 'bog-toad'); assert.ok(id); field(g, [id]);
  const els = buildFor(g, id).els; assert.ok(els.length >= 2, 'two elements: ' + els);
  const [j] = crowd(g, 1, g.p.x + 1, g.p.z); fusionState(g).bank = 0; const h0 = g.en.hp[j];
  assert.equal(roleMoment(g, 'Answer', g.p.x, g.p.z), 1); assert.ok(g.en.hp[j] < h0);
  for (const el of els) assert.ok(fusionState(g).el[j] & ELEMENTS[el].bit, 'carries ' + el);
  assert.equal(roleMoment(g, 'Ward', g.p.x, g.p.z), 0, 'no Ward creature: no Ward moment');
  assert.equal(roleMoment(g, 'Answer', g.p.x, g.p.z), 0, 'one answer per enemy per second'); g.t += 1.01; assert.equal(roleMoment(g, 'Answer', g.p.x, g.p.z), 1);
});

test('Ward: 30% less from a hit of a carried element, and its status does not stick', () => {
  const g = mk(), id = anyFusion('halo-dove', 'bog-toad'); field(g, [id]); g.god = false; g.grace = 0;
  const els = buildFor(g, id).els; assert.ok(rolesOf(id).includes('Ward'));
  for (const el of els) { assert.equal(wardResist(g, el), 0.3); assert.equal(statusSticks(g, el), false); }
  const other = ['fire', 'ice', 'lightning', 'poison', 'wind', 'earth', 'light', 'dark'].find(e => !els.includes(e)); assert.equal(wardResist(g, other), 0); assert.equal(statusSticks(g, other), true);
  g.p.hp = g.p.maxHp; g.hurtPlayer(10, true, 'test', 4, els[0]); const lost1 = g.p.maxHp - g.p.hp;
  g.p.hp = g.p.maxHp; g.grace = 0; g.hurtPlayer(10, true, 'test', 4, other); const lost2 = g.p.maxHp - g.p.hp;
  assert.ok(Math.abs(lost1 / lost2 - 0.7) < 1e-9, lost1 + ' vs ' + lost2);
  const g2 = mk(); assert.equal(wardResist(g2, els[0]), 0, 'no Ward on the field: no cut');
});

test('a hit that lands on the duelist sets off the Answer moment of the creature beside them', () => {
  const g = mk(), id = anyFusion('coil-eel', 'bog-toad'); field(g, [id]); g.god = false; g.grace = 0; const [j] = crowd(g, 1, g.p.x + 1, g.p.z); const h0 = g.en.hp[j];
  g.hurtPlayer(1, true, 'test'); assert.ok(g.en.hp[j] < h0, 'the enemy took the answer');
});

test('Mend: a heal pulse that hits with its elements, never more than 3% of max Life Points a second', () => {
  const g = mk(), id = anyFusion('aubade-swan', 'bog-toad'); field(g, [id]); g.p.hp = 1; const [j] = crowd(g, 1, g.p.x + 2, g.p.z); const h0 = g.en.hp[j];
  for (let k = 0; k < 6 * 60 + 2; k++) { g.t += 1 / 60; roleTick(g, 1 / 60); }
  assert.ok(g.p.hp > 1, 'healed'); assert.ok(g.p.hp - 1 <= 0.03 * g.p.maxHp + 1e-9, 'inside the cap'); assert.ok(g.en.hp[j] < h0, 'the wave hit');
  assert.ok(roleElements(g, 'Mend').length >= 2);
});
test('an enemy hit with no element of its own carries its map element, so a Ward carrying it cuts the hit', () => {
  assert.equal(mapElement({ opts: { theme: 'desert' } }), 'earth'); assert.equal(mapElement({ opts: { theme: 'ash' } }), 'fire'); assert.equal(mapElement({ opts: {} }), 'earth');
});
