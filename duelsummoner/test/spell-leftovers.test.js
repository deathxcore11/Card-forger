// The six Spell leftovers (Randall's yes, 5 Dec 5:59 PM ET; plan doc "After Sleeves: six Spell leftovers"): Card Storm feeds Sleeves, Gust Spring, no Rewind row,
import { fileURLToPath } from 'node:url';
// Oren's Bound Pages and Bound Folio on Sleeves, the nine creatures say what their attacks do, and a Sleeve pick plays the rider's Sleeve on clip.
import test from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { Game } from '../src/sim/game.js'; import { recompute, chooseCard, boundFolio } from '../src/sim/field.js';
import { BOON_LINES, lineSays } from '../src/data/boonlines.js';
import { BOUND_PAGES, TOME_MUL } from '../src/data/tomes.js';
import { STAT_INFO, STAT_N, STAT_GROUPS } from '../src/data/stats.js';
import { ITEMS, BLESSINGS } from '../src/data/items.js';
import { MONSTERS, DUELISTS } from '../src/data/cards.js';
import { FUSION_LIST, FAMILIES } from '../src/data/roster.js';
import { tomeStep } from '../src/sim/tomes.js';
const src = f => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');
const mk = (duelist) => { const g = new Game(808, { mode: 'run', duelist: duelist || 'kael', offers: false, terrain: 'open', difficulty: 'easy' }); g.god = true; g.spawnAcc = -1e9; return g; };
const hold = (g, id, level, born) => { const i = g.field.spells.findIndex(s => !s); g.field.spells[i] = { id, level, sum: level, cd: 0, rootFx: 0, born }; recompute(g); return g.field.spells[i]; };
const takeLine = (g, id, n) => { for (let k = 0; k < n; k++) { g.blessings.push(id); (g.blessingMult || (g.blessingMult = [])).push(1); } recompute(g); };

test('Card Storm feeds Sleeves: each rank makes Sleeve level-ups 8% luckier, the capstone adds 10% to every Sleeve\'s stat', () => {
  const L = BOON_LINES['card-storm']; assert.deepEqual(L.rank.mods, { sleeveLuck: 0.08 }); assert.deepEqual(L.cap.mods, { sleeveBoost: 0.10 });
  assert.equal(lineSays('card-storm', 1), 'Sleeve level-ups roll 8% luckier.'); assert.equal(lineSays('card-storm', 4), 'Every Sleeve\'s stat +10%.');
  const a = mk(), b = mk(); hold(a, 'tome-might', 20); hold(b, 'tome-might', 20); g0(a); takeLine(b, 'card-storm', 4);
  assert.ok(Math.abs(b.mods.sleeveLuck - 0.24) < 1e-9 && Math.abs(b.mods.sleeveBoost - 0.10) < 1e-9);
  assert.ok(Math.abs((b.mods.dmgMult - a.mods.dmgMult) - 0.10 * a.mods.dmgMult) < 1e-6, 'Might Sleeve +10%: ' + a.mods.dmgMult + ' -> ' + b.mods.dmgMult);
  const rolls = (g, n) => { let s = 0; for (let k = 0; k < n; k++) s += tomeStep(g, 'tome-might').mul; return s / n; };
  const plain = mk(), lucky = mk(); takeLine(lucky, 'card-storm', 3); assert.ok(rolls(lucky, 4000) > rolls(plain, 4000), 'luckier steps on average');
  function g0(g) { recompute(g); }
});

test('Gust Spring keeps its id and effect; no item, boon or stat says Spell recharge, and nothing reads trapRecharge', () => {
  assert.equal(ITEMS['trap-spring'].name, 'Gust Spring'); assert.match(ITEMS['trap-spring'].text, /Shell Fragment's gust/);
  assert.ok(!STAT_INFO.some(s => /Rewind|recharge/i.test(s.label) || s.mod === 'trapRecharge')); assert.equal(STAT_INFO.length, STAT_N); STAT_INFO.forEach((s, i) => assert.equal(s.id, i, s.label + ' sits at its id'));
  for (const [, ids] of STAT_GROUPS) for (const id of ids) assert.ok(STAT_INFO[id], 'group id ' + id);
  const walk = d => readdirSync(d).flatMap(f => { const p = d + '/' + f; return statSync(p).isDirectory() ? walk(p) : p.endsWith('.js') ? [p] : []; });
  const hits = walk(fileURLToPath(new URL('../src', import.meta.url))).filter(p => /trapRecharge/.test(readFileSync(p, 'utf8'))); assert.deepEqual(hits, [], 'no trapRecharge left');
  for (const [id, b] of Object.entries(BLESSINGS)) if (!b.cut) assert.ok(!/\bSpells?\b/.test(b.name + ' ' + (b.text || '')), id);
});

test('Oren: Bound Pages gives +2% summon attack speed for each Sleeve level held, up to +60%; only Oren gets it', () => {
  assert.deepEqual(BOUND_PAGES, { perLevel: 0.02, cap: 0.60, every: 100 });
  const o = mk('oren'), k = mk('kael'); hold(o, 'tome-pull', 7); hold(k, 'tome-pull', 7);
  assert.ok(Math.abs((o.mods.monsterRateRaw - k.mods.monsterRateRaw) - 0.14) < 1e-9, '7 levels: +14%');
  hold(o, 'tome-reach', 40); hold(k, 'tome-reach', 40); assert.ok(Math.abs((o.mods.monsterRateRaw - k.mods.monsterRateRaw) - 0.60) < 1e-9, '47 levels: capped at +60%');
  assert.equal(DUELISTS.oren.passive, 'Bound Pages: each Sleeve level gives all summons +2% attack speed, up to +60%.');
  assert.equal(DUELISTS.oren.rideStyle.text, 'Every hundredth trick gives your oldest Sleeve a free level-up roll.');
});

test('Oren: Bound Folio, every hundredth trick his oldest Sleeve rolls a free level-up; nobody else\'s tricks do', () => {
  const o = mk('oren'), newer = hold(o, 'tome-reach', 3, 5), oldest = hold(o, 'tome-pull', 3, 1);
  for (let n = 1; n < BOUND_PAGES.every; n++) assert.equal(boundFolio(o), false); assert.equal(oldest.level, 3);
  assert.equal(boundFolio(o), true); assert.equal(oldest.level, 4); assert.equal(newer.level, 3); assert.ok(Object.values(TOME_MUL).some(m => Math.abs(m - (oldest.sum - 3)) < 1e-9), 'a rolled step: ' + (oldest.sum - 3));
  const k = mk('kael'), s = hold(k, 'tome-pull', 3, 0); for (let n = 0; n < 300; n++) boundFolio(k); assert.equal(s.level, 3);
  assert.match(src('sim/ride.js'), /g\.event\('trick', name\); if \(!AUTO\[name\]\) boundFolio\(g\);/, 'every trick the rider does (not the ground\'s) counts');
});

test('the nine creatures say what their attacks do, and the Song family trait has no Spell line', () => {
  const nine = ['echo-bat', 'lantern-carp', 'glass-frog', 'whistle-marmot', 'lyre-lizard'];
  for (const id of nine) { assert.ok(!/\bSpells?\b|\bTraps?\b/.test(MONSTERS[id].text), id); assert.match(MONSTERS[id].text, /ray at the nearest enemy/, id); }
  for (const n of ['Echo Wing', 'Sootfin Lantern', 'Tilework Frog', 'Swan Song']) { const f = FUSION_LIST.find(x => x.name === n); assert.ok(f && !/\bSpells?\b/.test(f.text), n); }
  assert.ok(!/\bSpells?\b/.test(FAMILIES.find(f => f.id === 'song').trait), 'the Song trait (D5) has no Spell line');
  for (const f of FUSION_LIST) assert.ok(!/\bSpells?\b/.test(f.text), f.id + ' still says Spell');
  for (const id of Object.keys(MONSTERS)) if (MONSTERS[id].roster) assert.ok(!/\bSpells?\b/.test(MONSTERS[id].text || ''), id + ' still says Spell');
});

test('a Sleeve pick tells the view, and the rider plays Sleeve on', () => {
  const g = mk(); g.offer = { type: 'chest', cards: [{ kind: 'spell', id: 'tome-might', rarity: 'common', mul: 1, to: 1 }], leave: true }; chooseCard(g, 0);
  const seen = []; g.drainEvents((t, a, b, c, d) => seen.push([t, d])); assert.ok(seen.some(([t, d]) => t === 'sleeve' && d === 'tome-might'), JSON.stringify(seen));
  assert.match(src('main.js'), /if \(type === 'sleeve'\) actors\.riderShot\('sleeve_on'\);/);
  assert.match(src('view/ds-motion.js'), /lib\('sleeve_on', /);
});
