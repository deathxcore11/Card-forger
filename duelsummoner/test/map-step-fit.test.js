// The Map step (owner 14 Dec, scored 2 out of 10): "Clear Open Desert to open it" spilled past its card, each difficulty's last line sat on the plate's edge,
// the desert's line ran under Back and Wardrobe, and the footer was off-centre. The words of a card or plate now flow inside its padding (--pad) and step down in
// size to fit (data-fit), the lands and who waits share one left column, and the footer is balanced. Pictures: tools/menu-sweep.cjs (the Map step must come out clean).
import test from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs'; import vm from 'node:vm';

const kit = () => {
  const ctx = { console }; ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
  ctx.document = { createElement: () => ({ style: {}, setAttribute() {}, appendChild() {} }), head: { appendChild() {} }, addEventListener() {} };
  ctx.navigator = { userAgent: '' }; ctx.addEventListener = () => {}; ctx.performance = { now: () => 0 };
  for (const f of ['dsui.js', 'dsui-data.js', 'dsui-screens.js']) vm.runInContext(readFileSync(new URL('../src/ui/kit/' + f, import.meta.url), 'utf8'), ctx, { filename: f });
  return ctx.DSUI;
};
const draw = (D, save) => { const S = Object.assign(D.demoState(), { save }), ui = new Proxy({ state: S, q: 8, opts: {}, L: {}, role: 'main', beats: 0 }, { get: (t, k) => k in t ? t[k] : typeof k === 'string' ? () => '' : undefined });
  const M = D.screens.map; return { stage: M.stage.call(M, S, ui), cards: M.parts.cards(S, ui), lower: M.parts.lower(S, ui), wait: M.parts.wait(S, ui) }; };

test('every word on a land card and a difficulty plate is fitted to its box', () => {
  const D = kit();
  for (const save of ['new', 'all']) { const h = draw(D, save);
    for (const m of h.cards.matchAll(/<(b|small)( data-fit)?>/g)) assert.ok(m[2], save + ': a land card word without data-fit: ' + m[0]);
    for (const m of h.lower.matchAll(/<(small|p)( data-fit)?>/g)) assert.ok(m[2], save + ': a difficulty word without data-fit: ' + m[0]);
    assert.match(h.wait, /class="ux-wl" data-fit/, save + ': the land line fits its panel'); }
});

test('the lands and who waits share one left column, and the footer is balanced', () => {
  const D = kit(), h = draw(D, 'new');
  assert.match(h.stage, /<div class="ux-mapl"><div class="ux-lands"[^>]*><\/div><div class="ux-wait"/);
  assert.match(h.stage, /<div class="ux-ft mf"/);
});

test('no word on a land card or plate is pinned at a fixed spot (it would spill when it wraps)', () => {
  const D = kit(), css = D.css;
  for (const sel of ['.ux-lc b', '.ux-lc small', '.ux-df b', '.ux-df small', '.ux-df p']) { const m = css.match(new RegExp('\\.dsui ' + sel.replace(/\./g, '\\.').replace(' ', ' ') + '\\{([^}]*)\\}'));
    assert.ok(m, sel + ' has a rule'); assert.doesNotMatch(m[1], /position:absolute/, sel + ' is not absolutely placed'); }
  assert.match(css, /\.dsui \.ux-lc\{[^}]*padding:var\(--pad\)/, 'a land card uses the shared padding');
  assert.match(css, /\.dsui \.ux-df\{[^}]*padding:var\(--pad\)/, 'a difficulty plate uses the shared padding');
});
