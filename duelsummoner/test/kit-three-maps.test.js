// The kit with three maps (12 Dec): DSUI.saveState('all') named a map for each of up to 6 logged Fusions by maps[i % 4], and with three maps
// the fourth read undefined.name and threw inside demoState, so the app's kit never mounted (no menu, only the ride HUD; fight55-57).
// This loads the kit as the page does (classic scripts in a window) and renders every screen on every map, at each time of day and tab.
import test from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs'; import vm from 'node:vm';

const kit = () => {
  const ctx = { console }; ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
  ctx.document = { createElement: () => ({ style: {}, setAttribute() {}, appendChild() {} }), head: { appendChild() {} }, addEventListener() {} };
  ctx.navigator = { userAgent: '' }; ctx.addEventListener = () => {}; ctx.performance = { now: () => 0 };
  for (const f of ['dsui.js', 'dsui-data.js', 'dsui-screens.js']) vm.runInContext(readFileSync(new URL('../src/ui/kit/' + f, import.meta.url), 'utf8'), ctx, { filename: f });
  return ctx.DSUI;
};

test('the demo state the kit mounts with builds with three maps, and its Fusion log names only real maps', () => {
  const D = kit(), ids = new Set(D.data.maps.map(m => m.name)); assert.equal(D.data.maps.length, 3);
  const S = D.demoState(); assert.ok(S.fusLog.length > 3, 'more Fusions logged than maps'); for (const f of S.fusLog) assert.ok(ids.has(f.map), f.map);
});

test('every kit screen draws on every map, time of day and tab, with a full save and a new one', () => {
  const D = kit(), bad = [];
  for (const save of ['all', 'new']) for (const map of D.data.maps.map(m => m.id)) for (const act of [0, 1, 2]) for (const tab of [0, 1, 2]) for (const [n, sc] of Object.entries(D.screens)) {
    const S = Object.assign(D.demoState(), { save, map, act, tab }), ui = new Proxy({ state: S, q: 8, opts: {}, L: {}, role: 'main', beats: 0 }, { get: (t, k) => k in t ? t[k] : typeof k === 'string' ? () => '' : undefined });
    for (const part of ['stage', 'edge', 'comp']) if (typeof sc[part] === 'function') try { sc[part](S, ui); } catch (e) { bad.push([save, map, act, tab, n, part, e.message].join(' ')); }
  }
  assert.deepEqual(bad, []);
});
