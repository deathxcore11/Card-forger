// A player build can reach no dev tool. (a) Only src/core/devgate.js reads the page address or puts a test hook on the page.
// (b) With the player flag on, every dev word is null and DEV is false, whatever the address says.
// The app packaging step flips PLAYER in src/core/build.js and runs this file with DS_PLAYER_BUILD=1, which also checks that the flag was really flipped.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeGate, readWords, appMarked, DEV_WORDS } from '../src/core/devgate.js';
import { PLAYER } from '../src/core/build.js';

const SRC = fileURLToPath(new URL('../src/', import.meta.url));
const files = d => readdirSync(d).flatMap(n => { const p = join(d, n); return statSync(p).isDirectory() ? (n === 'vendor' ? [] : files(p)) : /\.m?js$/.test(n) ? [p] : []; });
// one line of one file still reads its own word (a model turn for looking at a rig); it is a file under other work and moves to the gate next
const ALLOW = [{ file: 'view/actors.js', re: /rigyaw=\(\[-\\d\.\]\+\)\/\.exec\(location\.search\)/ }];

test('only the dev gate reads the address or puts a test hook on the page', () => {
  const bad = [];
  for (const p of files(SRC)) {
    const rel = p.slice(SRC.length).replace(/\\/g, '/'); if (rel === 'core/devgate.js') continue;
    readFileSync(p, 'utf8').split('\n').forEach((line, i) => {
      let l = line; for (const a of ALLOW) if (a.file === rel) l = l.replace(a.re, '');
      if (/location\s*(\.\s*|\[\s*['"])(search|hash|href)(?!\w)(?!['"]?\]?\s*=[^=])/.test(l)) bad.push(rel + ':' + (i + 1) + ' reads the address');
      if (/URLSearchParams/.test(l)) bad.push(rel + ':' + (i + 1) + ' parses a query');
      if (/(window|globalThis|self)\s*(\.\s*__ds(Bench|Test\w*)?|\[\s*['"]__ds(Bench|Test\w*)?['"]\s*\])\s*=[^=]/.test(l)) bad.push(rel + ':' + (i + 1) + ' puts a test hook on the page');
    });
  }
  assert.deepEqual(bad, []);
});

test('with the player flag on every dev word is null', () => {
  const all = DEV_WORDS.map(w => w + '=1').join('&');
  for (const [search, hash] of [['?' + all, ''], ['', '#' + all], ['?debug=1&go=1&test=test-park', '#test-test-park'], ['?gym=1', '#debug=1']]) {
    const G = makeGate({ search, hash, player: true });
    assert.equal(G.DEV, false); assert.equal(G.devQuery(), ''); assert.equal(G.devOn('debug'), false);
    for (const w of DEV_WORDS) assert.equal(G.devParam(w), null, w);
  }
});

test('in the browser the old doors open as before, from the query and from the hash', () => {
  assert.equal(makeGate({ search: '?gym=1' }).DEV, true); assert.equal(makeGate({ search: '?gym=1' }).devParam('gym'), '1');
  assert.equal(makeGate({ search: '' }).DEV, false); assert.equal(makeGate({ search: '?map=desert' }).DEV, false);
  assert.equal(makeGate({ hash: '#test-desert-vendor-18' }).devParam('test'), 'desert-vendor-18');
  assert.equal(makeGate({ hash: '#test=test-park&husks=4' }).devParam('husks'), '4');
  assert.equal(makeGate({ search: '?test=a', hash: '#test=b' }).devParam('test'), 'a');
  assert.equal(makeGate({ search: '?nonsense=1' }).devParam('nonsense'), null);
  assert.equal(makeGate({ search: '?hand=a+b@3' }).devParam('hand'), 'a b@3'); assert.equal(makeGate({ search: '?hand=a%2Bb@3' }).devParam('hand'), 'a+b@3'); assert.equal(makeGate({ hash: '#hand=a+b@3' }).devParam('hand'), 'a+b@3');
  assert.match(makeGate({ search: '?debug=1&fps=1' }).devQuery(), /[?&]fps=1/); assert.equal(readWords('?props', '').get('props'), '');
});

test('the app marks make a player build', () => {
  assert.equal(appMarked({ navigator: { userAgent: 'Mozilla/5.0 (Linux) Mobile CardStashyDS' } }), true);
  assert.equal(appMarked({ navigator: { userAgent: 'Mozilla/5.0' }, CardStashyDS: { exit() {} } }), true);
  assert.equal(appMarked({ navigator: { userAgent: 'Mozilla/5.0' } }), false);
});

test('the packaged app has the player flag on', { skip: !process.env.DS_PLAYER_BUILD }, () => { assert.equal(PLAYER, true); });

// Editor pins (pin-*, models marked editorOnly) are the level editor's own marks: a player build never lists them (list().parkModels) and the park loader never places or draws one.
test('editor-only models are never listed or placed in a player build', async () => {
  const { parkModels, buildPark, isEditorOnly } = await import('../src/sim/parkformat.js');
  assert.ok(!parkModels({ player: true }).some(m => isEditorOnly(m.id, m)), 'list().parkModels in a player build');
  if (PLAYER) assert.ok(!parkModels().some(m => isEditorOnly(m.id, m)), 'with the player flag on, the default list too');
  const B = buildPark({ id: 'pins', A: 20, B: 20, ops: [['flat', -20, -20, 20, 20, 0, 8]], gates: [{ side: '-v', u: 0, v: -20, w: 16 }], props: [{ id: 'pin-start', u: 0, v: 0 }, { id: 'pin-portal', u: 5, v: 5 }] });
  assert.ok(B.ok); assert.deepEqual(B.spec.props, []); assert.ok(!B.spec.mesh.some(m => isEditorOnly(m.id)) && !B.spec.ops.some(o => o[0] === 'kit' && isEditorOnly(o[1])));
});
