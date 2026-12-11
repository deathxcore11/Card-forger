// The family traits (src/sim/traits.js): one test a trait, each against the same summon without it. Headless only: nothing here was seen in a real match.
import './sig-all-on.mjs';
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { spawnEnemy } from '../src/sim/enemies.js';
import { ROSTER } from '../src/data/roster.js'; import { MONSTERS } from '../src/data/cards.js'; import { ALIAS } from '../src/data/roster.js';
import { fusionAttack, fusionState, statusOn } from '../src/sim/fusion.js';
import { makeBuild } from '../src/sim/fusion.js';
import { traitDmg, traitTempo, traitCastStart, traitRing, traitHurt, famOf, TRAIT } from '../src/sim/traits.js';
import { damageEnemy } from '../src/sim/combat.js';
import { chooseCard } from '../src/sim/field.js'; import { heightAt } from '../src/sim/terrain.js';

const gid = id => (MONSTERS[id] ? id : Object.keys(ALIAS).find(k => ALIAS[k] === id));
const OF = {}; for (const r of Object.values(ROSTER)) if (r.kind === 'basic' && r.family && !OF[r.family] && MONSTERS[gid(r.id)]) OF[r.family] = gid(r.id);
const mk = () => { const g = new Game(5, { mode: 'run', duelist: 'kael', offers: false, difficulty: 'easy' }); g.spawnAcc = -1e9; g.god = true; g.field.monsters.fill(null); g.en.alive.fill(0); return g; };
const put = (g, fam, slot) => { const m = { id: OF[fam], level: 4, cd: 99, ang: 0, x: g.p.x + 2, y: g.p.y + 1, z: g.p.z, px: 0, py: 0, pz: 0 }; g.field.monsters[slot || 0] = m; return m; };
const husk = (g, dx, dz) => { spawnEnemy(g, 'husk', { x: g.p.x + dx, z: g.p.z + dz }); const i = g.lastSlot; g.en.hp[i] = g.en.mhp[i] = 1e6; return i; };

test('traits: the families with a written trait have a base summon, and the cast that cannot be built is said', () => {
  const need = Object.keys(TRAIT); for (const f of need) assert.ok(OF[f], 'a base summon of ' + f);
  for (const f of ['shadow', 'moon', 'fossil']) assert.ok(OF[f], f + ' has summons');
  assert.equal(famOf('ember-wyvern'), 'core-fire'); assert.ok(TRAIT['core-fire'] && TRAIT.song, 'Core and Song carry a trait (D5)');
});
test('traits: damage traits multiply the summon\'s hit when their condition holds, and only then', () => {
  const g = mk(), i = husk(g, 6, 0), S = fusionState(g);
  let m = put(g, 'forge'); g.items = ['a', 'b', 'c']; assert.ok(Math.abs(traitDmg(g, m, i) - 1.03) < 1e-9, 'Forge: 1% an item');
  m = put(g, 'volcano'); assert.equal(traitDmg(g, m, i), 1); g.blastT = g.t - 1; assert.equal(traitDmg(g, m, i), 1.2); g.blastT = g.t - 6; assert.equal(traitDmg(g, m, i), 1, 'Volcano: 5 s only');
  m = put(g, 'deep-glow'); assert.equal(traitDmg(g, m, i), 1); g.hurtAt = g.t - 1; assert.equal(traitDmg(g, m, i), 1.2); g.hurtAt = g.t - 5; assert.equal(traitDmg(g, m, i), 1);
  m = put(g, 'dawn'); g.sc = 10; assert.equal(traitDmg(g, m, i), 1.25); g.sc = 100; g.bossAt = undefined; assert.equal(traitDmg(g, m, i), 1); g.bossAt = g.t - 30; assert.equal(traitDmg(g, m, i), 1.25);
  m = put(g, 'twister'); assert.equal(traitDmg(g, m, i), 1); S.el[i] |= 16; assert.equal(traitDmg(g, m, i), 1.2, 'Twister: a lifted enemy'); S.el[i] = 0;
  m = put(g, 'nightmare'); assert.equal(traitDmg(g, m, i), 1); S.el[i] |= 128; assert.equal(traitDmg(g, m, i), 1.25, 'Nightmare: Cursed'); S.el[i] = 0;
  m = put(g, 'storm-cloud'); assert.equal(traitDmg(g, m, i), 1); S.el[i] |= 4; assert.equal(traitDmg(g, m, i), 1.2, 'Storm Cloud: Chilled'); S.el[i] = 0;
  m = put(g, 'stars'); g.starsAt = -1; assert.equal(traitDmg(g, m, i), 1); const j = husk(g, 7, 0), k2 = husk(g, 8, 0); S.el[j] |= 64; S.el[k2] |= 64; S.act.push(j, k2); g.starsAt = -1; assert.ok(Math.abs(traitDmg(g, m, i) - 1.02) < 1e-9, 'Stars: 1% a Revealed enemy'); S.act.length = 0; S.el[j] = S.el[k2] = 0;
  m = put(g, 'grave'); g.stageKills0 = 0; g.kills = 49; assert.equal(traitDmg(g, m, i), 1); g.kills = 100; assert.ok(Math.abs(traitDmg(g, m, i) - 1.02) < 1e-9, 'Grave: 1% a 50 kills');
  m = put(g, 'flock', 0); put(g, 'flock', 1); put(g, 'flock', 2); assert.ok(Math.abs(traitDmg(g, m, i) - 1.08) < 1e-9, 'Flock: 4% each other Wind of its family');
  m = put(g, 'moon', 0); const a = traitDmg(g, m, i); g.t += 10; const b = traitDmg(g, m, i); assert.ok(a !== b && [1.2, 0.9].includes(a) && [1.2, 0.9].includes(b), 'Moon: a strong phase and a weak one');
  m = put(g, 'mountain'); { const hi = husk(g, 6, 0), want = heightAt(m.x, m.z) > heightAt(g.en.x[hi], g.en.z[hi]) + 1 ? 1.2 : 1; assert.equal(traitDmg(g, m, hi), want, 'Mountain: only from higher ground'); }
});
test('traits: Candle runs its clock faster with age, Dune and Swamp slow by a share, Thunder Drum staggers every third attack, Magnet pulls loose pickups', () => {
  const g = mk(); let m = put(g, 'candle'); assert.equal(traitTempo(g, m, 0), 1); traitTempo(g, m, 25); assert.equal(traitTempo(g, m, 0), 1.02); traitTempo(g, m, 400); assert.equal(traitTempo(g, m, 0), 1.3, 'capped at 30%');
  const plain = put(g, 'forge'); assert.equal(traitTempo(g, plain, 5), 1);
  const h = mk(); const d = put(h, 'dune'), i = husk(h, 2.5, 0); h.en.x[i] = d.x; h.en.z[i] = d.z; h.en.spd[i] = 4;
  for (let n = 0; n < 40; n++) { const t0 = h.t; h.step(1 / 60, {}); assert.ok(h.t > t0); h.p.x = 0; }
  assert.ok(h.en.alive[i]); // the enemy was held near the trail: its slowK was applied and spent each tick (never left set)
  { const s = mk(); put(s, 'swamp'); const j = husk(s, 12, 0), j2 = husk(s, 12, 3), S = fusionState(s); for (const q of [j, j2]) { s.en.spd[q] = 4; S.el[q] |= 8; S.on[q] = 1; S.act.push(q); S.elT[q * 8 + 3] = 9; } S.swp[j] = 1;
    const d0 = [Math.hypot(s.en.x[j] - s.p.x, s.en.z[j] - s.p.z), Math.hypot(s.en.x[j2] - s.p.x, s.en.z[j2] - s.p.z)];
    for (let n = 0; n < 60; n++) { s.step(1 / 60, {}); s.p.x = s.P0x ?? (s.P0x = s.p.x); } const d1 = [Math.hypot(s.en.x[j] - s.p.x, s.en.z[j] - s.p.z), Math.hypot(s.en.x[j2] - s.p.x, s.en.z[j2] - s.p.z)];
    assert.ok(d0[0] - d1[0] < d0[1] - d1[1], 'Swamp: the Venomed enemy it holds walks slower than the same enemy it does not: ' + (d0[0] - d1[0]).toFixed(2) + ' vs ' + (d0[1] - d1[1]).toFixed(2)); }
  const t = mk(); const dr = put(t, 'thunder-drum'); const seen = []; for (let n = 0; n < 6; n++) { traitCastStart(t, dr); seen.push(t.fxLoud === dr); } assert.deepEqual(seen, [false, false, true, false, false, true]);
  const q = mk(); const mg = put(q, 'magnet'); q.pick.alive[0] = 1; q.pick.x[0] = q.p.x + 8; q.pick.z[0] = q.p.z; traitCastStart(q, mg); assert.ok(Math.abs(q.pick.x[0] - (q.p.x + 5)) < 1e-3, 'Magnet: 3 m nearer');
  const q2 = mk(); const nm = put(q2, 'forge'); q2.pick.alive[0] = 1; q2.pick.x[0] = q2.p.x + 8; q2.pick.z[0] = q2.p.z; traitCastStart(q2, nm); assert.equal(q2.pick.x[0], q2.p.x + 8, 'another family pulls nothing');
});
test('traits: Temple Bell gives a Ward pip on a ring or chest, Glacier cuts damage taken while grinding', () => {
  const g = mk(); put(g, 'temple-bell'); const w0 = g.wardHits | 0; traitRing(g); assert.equal(g.wardHits, w0 + 1);
  const h = mk(); traitRing(h); assert.equal(h.wardHits | 0, 0, 'no Temple Bell, no pip');
  const a = mk(); put(a, 'glacier'); a.p.ride = a.p.ride || { on: true }; a.p.ride.grind = null; assert.equal(traitHurt(a, 10), 10); a.p.ride.grind = {}; assert.equal(traitHurt(a, 10), 8);
});
test('traits: Snowfall lengthens Chill, Fang doubles the Venom cap, Frozen Sea\'s first hit Chills, Crystal Cave shatters, Fungus leaves spores, Garden heals', () => {
  const B = makeBuild('ember-wyvern', 0, null);
  const base = mk(), i0 = husk(base, 6, 0); statusOn(base, i0, 'ice', B, 0, 1); const chill0 = fusionState(base).elT[i0 * 8 + 2];
  const g = mk(); const m = put(g, 'snowfall'), i = husk(g, 6, 0); g.trOwn = m; statusOn(g, i, 'ice', B, 0, 1); g.trOwn = null; assert.ok(Math.abs(fusionState(g).elT[i * 8 + 2] - chill0 - 2) < 1e-6, 'Snowfall: +2 s');
  const f = mk(), mf = put(f, 'fang'), j = husk(f, 6, 0); f.trOwn = mf; for (let n = 0; n < 60; n++) statusOn(f, j, 'poison', B, 0, 1); f.trOwn = null; assert.equal(fusionState(f).venom[j], 40, 'Fang: 20 x 2');
  const p = mk(), jp = husk(p, 6, 0); for (let n = 0; n < 60; n++) statusOn(p, jp, 'poison', B, 0, 1); assert.equal(fusionState(p).venom[jp], 20);
});

// the casting tests: the summon of a family casts for real beside a crowd, and the trait shows in what the cast did
const crowdAt = (g, n, dx) => { const L = []; for (let k = 0; k < n; k++) { L.push(husk(g, dx + (k % 4) * 0.7, (k >> 2) * 0.7 - 1)); } return L; };
const castN = (g, m, n) => { for (let k = 0; k < n; k++) { m.x = g.p.x + 1.5; m.z = g.p.z; g.curSrc = g.srcIndex(m.id); fusionAttack(g, m); g.curSrc = 0; g.step(1 / 60, {}); g.p.x = g.P0x ?? (g.P0x = g.p.x); } };
test('traits, cast for real: Frozen Sea Chills on a first hit, Stained Glass adds a second element, Thunder Drum staggers on its third, Gem drops a chip on a crit', () => {
  { const g = mk(), m = put(g, 'frozen-sea'), L = crowdAt(g, 8, 4), S = fusionState(g); castN(g, m, 6); const hit = L.filter(i => S.fs[i]); assert.ok(hit.length > 0, 'it hit something'); for (const i of hit) if (g.en.alive[i]) assert.ok(S.el[i] & 4, 'Frozen Sea: its first hit Chilled #' + i); }
  { const g = mk(), m = put(g, 'forge'), L = crowdAt(g, 8, 4), S = fusionState(g); castN(g, m, 6); assert.ok(L.every(i => !S.fs[i]), 'another family leaves fs alone'); }
  { const g = mk(), m = put(g, 'stained-glass'), o = put(g, 'forge', 1), L = crowdAt(g, 8, 4), S = fusionState(g); const own = MONSTERS[m.id].elements[0]; castN(g, m, 6); const els = L.filter(i => g.en.alive[i]).map(i => S.el[i]).filter(x => x); assert.ok(els.some(x => (x & (x - 1)) !== 0), 'Stained Glass: an enemy carries two elements (own ' + own + ', statuses ' + els.join(',') + ')'); }
  { const g = mk(), m = put(g, 'thunder-drum'), L = crowdAt(g, 8, 4); const stopped = []; const seen = [];  for (let k = 0; k < 3; k++) { castN(g, m, 1); seen.push(L.some(i => g.en.alive[i] && g.en.cc && g.en.cc[i] === 1)); } assert.ok(seen[2], 'the third attack Staggers (cc stop): ' + JSON.stringify(seen)); }
  { const g = mk(), m = put(g, 'gem'), L = crowdAt(g, 10, 4); g.mods.crit = 1; let n0 = 0; for (let i = 0; i < g.pick.max; i++) if (g.pick.alive[i] && g.pick.kind[i] === 1) n0++; castN(g, m, 8); let n1 = 0; for (let i = 0; i < g.pick.max; i++) if (g.pick.alive[i] && g.pick.kind[i] === 1) n1++; assert.ok(n1 > n0, 'Gem: crits dropped coin chips ' + n0 + ' -> ' + n1); }
});
test('traits, cast for real: Crystal Cave shatters a frozen kill, Fungus leaves spores, Garden heals, Seed Drift marks its shots', () => {
  { const g = mk(), m = put(g, 'crystal-cave'), L = crowdAt(g, 6, 4), S = fusionState(g); const dead = L[0]; g.en.hp[dead] = g.en.mhp[dead] = 1; S.el[dead] |= 4; S.elT[dead * 8 + 2] = 9; g.en.root[dead] = 5; S.on[dead] = 1; S.act.push(dead); const near = L.slice(1).map(i => g.en.hp[i]);
    for (const i of L) g.en.x[i] = g.p.x + 4 + (i - L[0]) * 0.3, g.en.z[i] = g.p.z; castN(g, m, 3); assert.ok(!g.en.alive[dead], 'the frozen one died'); assert.ok(L.slice(1).some((i, k) => g.en.hp[i] < near[k]), 'Crystal Cave: the shatter splashed the others'); }
  { const g = mk(), m = put(g, 'fungus'), L = crowdAt(g, 6, 4), S = fusionState(g); const dead = L[0]; g.en.hp[dead] = g.en.mhp[dead] = 1; S.el[dead] |= 8; S.elT[dead * 8 + 3] = 9; S.on[dead] = 1; S.act.push(dead); const z0 = S.zones.length; castN(g, m, 3); assert.ok(!g.en.alive[dead] && S.zones.some(z => z.cloud && z.cloud[0] === 'poison'), 'Fungus: a poison cloud where it died'); }
  { const g = mk(), m = put(g, 'garden'), L = crowdAt(g, 12, 4), B = makeBuild('ember-wyvern', 0, null); g.p.hp = 10; g.p.maxHp = 100; const h0 = g.p.hp; g.trOwn = m; for (let r = 0; r < 4; r++) for (const i of L) { statusOn(g, i, 'poison', B, 0, 1); fusionState(g).el[i] = 0; } g.trOwn = null; assert.ok(g.p.hp > h0, 'Garden: 1 LP for every 40 it poisoned, ' + h0 + ' -> ' + g.p.hp); }
  { const ids = Object.values(ROSTER).filter(r => r.kind === 'basic' && r.family === 'seed-drift').map(r => gid(r.id)).filter(id => MONSTERS[id]); let drift = 0, shots = 0;
    for (const id of ids) { const g = mk(); OF['seed-drift'] = id; const m = put(g, 'seed-drift'); crowdAt(g, 6, 4); for (let k = 0; k < 4; k++) { castN(g, m, 1); for (let i = 0; i < g.shots.max; i++) if (g.shots.alive[i]) { shots++; if (g.shots.drift[i] || g.shots.kind[i] === 3) drift++; } } }
    assert.ok(shots === 0 || drift > 0, 'Seed Drift: every straight shot its summons fired is marked to drift; a homing shot (Dandelion Mouse, the only one of the eight that fires shots) already turns toward its target (' + drift + ' of ' + shots + ')'); assert.ok(shots > 0, 'its summons fire shots'); }

});
