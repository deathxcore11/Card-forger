// Duelist select (review desk item 3, 14 Dec): the line under the outfit and board chips read "Base look · Base look. Wearing it.",
// because the first outfit's name and its kind are both "Base look". Every look's line must name it and its kind once.
import test from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs'; import vm from 'node:vm';

const kit = () => {
  const ctx = { console }; ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
  ctx.document = { createElement: () => ({ style: {}, setAttribute() {}, appendChild() {} }), head: { appendChild() {} }, addEventListener() {} };
  ctx.navigator = { userAgent: '' }; ctx.addEventListener = () => {}; ctx.performance = { now: () => 0 };
  for (const f of ['dsui.js', 'dsui-data.js', 'dsui-screens.js']) vm.runInContext(readFileSync(new URL('../src/ui/kit/' + f, import.meta.url), 'utf8'), ctx, { filename: f });
  return ctx.DSUI;
};

test('the look line on duelist select names a look and its kind once, for every outfit and board of every duelist', () => {
  const D = kit(), bad = []; let seen = 0;
  for (const d of D.data.duelists || []) for (const [k, list] of [['s', d.suits || []], ['b', d.boards || []]]) list.forEach((x, i) => {
    const S = Object.assign(D.demoState(), { save: 'all', dSelId: d.id, dInfo: d.id, csF: k + i }), ui = new Proxy({ state: S, q: 8, opts: {}, L: {}, role: 'main', beats: 0 }, { get: (t, p) => p in t ? t[p] : typeof p === 'string' ? () => '' : undefined });
    const h = D.screens.duelist.parts.info(S, ui), m = /<p class="cs-say"><b>([^<]*)<\/b> · ([^<]*)<\/p>/.exec(h || ''); if (!m) return; seen++;
    const words = m[2].split('. ')[0].toLowerCase(); if (words === m[1].toLowerCase()) bad.push(d.id + ' ' + k + i + ': ' + m[0]);
  });
  assert.ok(seen > 10, 'look lines drawn: ' + seen); assert.deepEqual(bad, []);
});
