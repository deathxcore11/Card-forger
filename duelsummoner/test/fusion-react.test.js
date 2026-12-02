// Reactions fire in play when the enemies live long enough to carry two elements (src/sim/fusion.js status(), numbers in src/data/fusion.js).
// The lab (design/fusion-lab/sim.js, run headless here) reacts a Fire line and an Ice line on tough enemies; the game, by the same rule, must too.
// Why the reactions looked dead: a level 10 Super hits for about 112 on its first layer while an arena husk has 4 hit points (24 at hp x6), so every hit
// kills and nothing lives to take a second element. The rule itself is the lab's; on enemies that survive a hit it reacts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { arenaOn, arenaCentre } from '../src/sim/arena.js';
import { ensureCustom, customPlace, CUSTOM_ID } from '../src/sim/parkload.js';
import { anyFusion } from '../src/sim/field.js';
import { ATTACKS } from '../design/fusion-lab/attacks-320.js';
import { mk, run, I } from './ride-rig.mjs';

const FIRE = 'kiln-snail', ICE = 'hail-owl';

// the arena with these summons against a horde of husks at hp x hp, for secs seconds; returns the fusion state
function arena(ids, hp, level, secs) {
  ensureCustom(); const g = mk({ plan: true, test: { id: CUSTOM_ID, husks: 0 } }); run(g, 1, I); g.god = false;
  const P = customPlace(g); arenaOn(g, { hp, horde: 30, centre: () => ({ x: P.x, z: P.z }) }); run(g, 1, I); const c = arenaCentre(g);
  ids.forEach((id, k) => { g.field.monsters[k] = { id, level, cd: 0.1, ang: 0, x: c.x + k, y: g.p.y, z: c.z, px: c.x, py: g.p.y, pz: c.z }; });
  if (g.recompute) g.recompute();
  assert.equal(g.fusionRule, 3, 'the arena runs the layered rule');
  run(g, 60 * secs, I); return g.fx3;
}

// the lab's own sim, headless: its reaction table from src/lab/fusion.js, the 320 attack rows as its ATK, a fusion made by hand in FX
function lab() {
  const src = readFileSync(new URL('../src/lab/fusion.js', import.meta.url), 'utf8').split('\n'), pick = re => src.find(l => re.test(l));
  const sim = readFileSync(new URL('../design/fusion-lab/sim.js', import.meta.url), 'utf8');
  const any = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : any), apply: () => any, construct: () => any });
  const ctx = vm.createContext({ THREE: any, $: () => null, stage: { sc: { add() {}, remove() {} }, tgtC: { set() {} } }, document: any, window: {}, Math, Object, Array, Set, JSON });
  const head = [/^const FX=\{\}/, /^const FX_NAMED=/, /^const FX_REACT=/, /^const fxReact=/, /^const fxSpecies=/].map(pick).join('\n');
  vm.runInContext(head + '\nfunction burst(){}function flash(){}function bit(){}function bitsTick(){}function geos(){}function bitsInit(){}function spawn(){return {g:{}}}const reduce=true;\n' + sim + '\n;globalThis.__={ATK,FX,atkOf,simBot};', ctx);
  const L = ctx.__;
  for (const r of ATTACKS) if (r.atk && !L.ATK[r.id]) { const e = String(r.atk.el || r.element).toLowerCase(); L.ATK[r.id] = { ...r.atk, el: e[0].toUpperCase() + e.slice(1) }; }
  return L;
}

test('the lab: a Fire line grafted with an Ice line reacts on tough enemies (its crowd scene, 300 hit points each)', () => {
  const L = lab(), id = 'fx:' + FIRE + '+' + ICE; L.FX[id] = { rank: 1, from: [FIRE, ICE] };
  const A = L.atkOf(id); assert.equal(A.els.join('+'), 'Fire+Ice');
  let rx = 0; for (let n = 0; n < 3; n++) rx += L.simBot(id, 20, 'crowd').react;
  assert.ok(rx > 0, 'the lab reacts: ' + rx);
});

test('the game: a Fire line and an Ice line side by side react on tough enemies (Steam)', () => {
  const S = arena([FIRE, ICE], 100, 1, 20);
  assert.ok(S.reactions > 0, 'reactions fire: ' + S.reactions + ' ' + JSON.stringify(S.reactBy));
  assert.ok(S.reactBy.Steam > 0, 'Fire and Ice make Steam: ' + JSON.stringify(S.reactBy));
});

test('the game: the same Fire + Ice Fusion reacts on tough enemies, as in the lab', () => {
  const id = anyFusion(FIRE, ICE); assert.ok(id, 'the pair fuses');
  const S = arena([id], 100, 1, 20);
  assert.ok(S.reactions > 0, 'reactions fire: ' + S.reactions + ' ' + JSON.stringify(S.reactBy));
  assert.ok(S.reactBy.Steam > 0, JSON.stringify(S.reactBy));
});
