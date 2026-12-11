// MAP-30 (Randall 11 Dec): three maps, not eight. The five cut maps (Kite Steppe, Stormglass Flats, Sporefen, Dawn Causeway, Starless Vault) stay only as theme material
// (themes, skies, music, shapes); no map list, duelist home, unlock or board line the player can see names one. Homes are BIBLE.homes (UNLOCK-14).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MAPS } from '../src/data/progress.js';
import { CAST, CAST_MAPS, lockLine } from '../src/data/duelists.js';
import { DUELISTS } from '../src/data/cards.js';
import { boardEarned } from '../src/core/wardrobe.js';
import { defaultMeta } from '../src/core/meta.js';
const CUT = /Kite Steppe|Stormglass Flats|Sporefen|Dawn Causeway|Starless Vault|kite-steppe|stormglass-flats|dawn-causeway|starless-vault|eight maps/i;
const kit = () => { const r = {}; new Function('globalThis', 'window', readFileSync(new URL('../src/ui/kit/dsui-data.js', import.meta.url), 'utf8'))(r, r); return r.DSUI.data; };
test('cut maps: the game has the three maps, in order', () => {
  assert.deepEqual(MAPS.map(m => m.id), ['ruins', 'ashen-orchard', 'frostbound-archive']);
  assert.deepEqual(CAST_MAPS, ['desert', 'ashen-orchard', 'frostbound-archive', 'secret']);
  assert.deepEqual(kit().maps.map(m => m.id), ['open-desert', 'ashen-orchard', 'frostbound-archive']);
});
test('cut maps: every duelist lives on one of the three maps or the secret map (UNLOCK-14) and keeps its own element', () => {
  const home = { juno: 'desert', straw: 'desert', vesh: 'desert', corvin: 'desert', thrum: 'desert', tessa: 'ashen-orchard', quill: 'ashen-orchard', saba: 'ashen-orchard', mossmere: 'ashen-orchard',
    mira: 'frostbound-archive', hale: 'frostbound-archive', oren: 'frostbound-archive', tether: 'frostbound-archive', matins: 'secret', gloam: 'secret' };
  for (const d of CAST) { if (d.group === 'start' || d.group === 'god') continue; assert.ok(CAST_MAPS.includes(d.map), d.id + ' ' + d.map); if (home[d.id]) assert.equal(d.map, home[d.id], d.id); }
  assert.equal(CAST.find(d => d.id === 'thrum').element, 'lightning', 'Thrum stays Lightning on the desert'); assert.equal(CAST.find(d => d.id === 'tether').element, 'wind');
});
test('cut maps: no line the player reads names a cut map', () => {
  for (const m of MAPS) assert.ok(!CUT.test(m.name + m.blurb), m.id);
  for (const d of CAST) { assert.ok(!CUT.test(d.mapName), d.id); assert.ok(!CUT.test(lockLine(d.id)), d.id + ' lock line'); const u = DUELISTS[d.id].unlock; if (u) assert.ok(!CUT.test(String(u.mapName || '')), d.id); }
  const K = kit(); for (const d of K.duelists) { assert.ok(!CUT.test(d.map), d.id + ' home'); for (const b of d.boards) assert.ok(!CUT.test(b.earn), b.id + ': ' + b.earn); }
  for (const m of K.maps) assert.ok(!CUT.test(JSON.stringify(m)), m.id);
});
test('cut maps: a god board "Clear all three maps on Hard" is tracked against the three', () => {
  const d = kit().duelists.find(x => x.id === 'doorwright'), k = d.boards.findIndex(b => /^Clear all three maps on Hard/.test(b.earn)); assert.ok(k > 0);
  const m = defaultMeta(); assert.equal(boardEarned(m, d, k), false);
  m.maps = m.maps || {}; for (const id of ['ruins', 'ashen-orchard', 'frostbound-archive']) m.maps[id + ':hard'] = { cleared: ['doorwright'] };
  assert.equal(boardEarned(m, d, k), true);
});
