// The animation runtime has one source: src/view/motion/. The built src/view/ds-motion.js must match it, and nothing in the
// motion sources, the fight data or the hit-times note may carry a person's name, another game's name or a model's name (public repo).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildMotion, motionSources } from '../tools/build-motion.mjs';

const here = p => new URL(p, import.meta.url);

test('src/view/ds-motion.js is built from src/view/motion (run node tools/build-motion.mjs)', () => {
  assert.equal(readFileSync(here('../src/view/ds-motion.js'), 'utf8'), buildMotion());
});

test('the built runtime loads and has its game API, the desert bosses and the desert props', () => {
  const G = {}; new Function('globalThis', 'window', buildMotion())(G, G);
  const M = G.DSMotion; assert.ok(M && M.game && M.CAST, 'DSMotion with game API');
  for (const id of ['bs-bellwether', 'bs-black-sun-colossus', 'bs-gravedigger', 'bs-stone-arbiter', 'pt-desert', 'pp-brazier', 'pp-water-jar']) assert.ok(M.BOSSOWN[id], id);
});

test('every clip and hit beat in the desert fight data exists in the runtime', () => {
  const G = {}; new Function('globalThis', 'window', buildMotion())(G, G); const M = G.DSMotion;
  const F = JSON.parse(readFileSync(here('../src/data/fights-desert.json'), 'utf8'));
  for (const b of F.bosses) { const C = M.BOSSOWN[b.id](Object.keys(b.attacks.reduce((o, a) => (a.parts_that_tell.forEach(p => o[p] = 1), o), {})));
    for (const a of b.attacks) { const c = C[a.clip]; assert.ok(c, b.id + ' ' + a.clip); assert.equal(c.len, a.clip_beats, b.id + ' ' + a.clip + ' length');
      const hits = c.ev.filter(e => e[1] !== 'tell').map(e => +(e[0] * c.len).toFixed(2)); for (const h of a.hit_beats || [a.hit_beat]) assert.ok(hits.includes(h), b.id + ' ' + a.clip + ' hit on beat ' + h); } }
});

test('no person, other game or model names in the motion sources and their data (public repo)', () => {
  const bad = /\b(randall|tony|hawk ?pro|megabonk|warcraft|zelda|breath of the wild|claude|anthropic|chatgpt|gpt-?\d|openai|gemini|opus|sonnet|haiku)\b/i;
  const files = [...motionSources(), here('../src/data/fights-desert.json'), here('../design/motion-hit-times.md')];
  for (const f of files) { const lines = readFileSync(f, 'utf8').split('\n'); lines.forEach((l, i) => assert.ok(!bad.test(l), String(f).split('/').slice(-2).join('/') + ':' + (i + 1) + ' ' + (l.match(bad) || [''])[0])); }
});
