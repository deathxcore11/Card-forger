// Guards the owner's decision of 16 Dec 2026 ("Show a card picture for cards imported by name only?": "Yes, marked
// Any printing") and the fault behind it. A list pasted by name only turned every card into an empty
// "◇ Art unavailable" tile, in the Collection, in binder pockets and on the Value page, so a whole collection looked
// broken (seen in a browser on the live site: 13 of 13 such tiles empty).
//
// The rule: a copy saved by name only, with no set, number or printing on record, wears the catalog's picture for
// its name under an "Any printing" mark until its printing is picked. It borrows the picture and nothing else: no
// price, no price colour ring, no set, no rarity, no foil. A copy that names a printing, a set or a number never
// borrows, or it would show the wrong card under its own label. Unmarked places (a binder's cover) never borrow.
//
// The exact input: the pasted list below, run through the site's own import functions. The cards are real records
// (Scryfall, 16 Dec 2026) in the shape the catalog keeps them.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {parseImport, previewImport, applyImport} from './confidence.js';
import {S, blank, slim, meta} from './store.js';
import {cardKey} from './core.js';
import {cardImage, magicArtworkSources, tierRing} from './ui.js';
import {tierOf} from './tier.js';
import {collection as collectionPage, collectionList} from './views.js';
import {valueTopLots} from './value-page.js';
// Read as namespaces so that, on the code before this rule, the rendered tile below is what fails, not the import.
import * as owned from './magic-owned-detail.js';
import * as binders from './binders.js';

const LIST = `1 Sol Ring
4 Lightning Bolt (2X2) 117
1 Delver of Secrets
1 Fire // Ice
2 Counterspell
1 Jace, the Mind Sculptor
1 Emrakul, the Aeons Torn
1 Ragavan, Nimble Pilferer
1 Brazen Borrower
1 Valki, God of Lies
1 The One Ring
3 Forest
1 Urza's Saga
1 Chishiro, the Shattered Blade`;

const pics = (side, id, stamp) => ({small: `https://cards.scryfall.io/small/${side}/${id[0]}/${id[1]}/${id}.jpg?${stamp}`, normal: `https://cards.scryfall.io/normal/${side}/${id[0]}/${id[1]}/${id}.jpg?${stamp}`});
const SOL = {id: '8ee443cc-e17a-493b-9c93-1f9e141a30e4', oracle_id: '6ad8011d-3471-4369-9d68-b264cc027487', name: 'Sol Ring', layout: 'normal', lang: 'en', cmc: 1, mana_cost: '{1}', type_line: 'Artifact', colors: [], color_identity: [],
  set: 'frc', set_name: 'Reality Fracture Commander', collector_number: '21', rarity: 'uncommon', finishes: ['nonfoil'], prices: {usd: '1.49', usd_foil: null}, image_uris: pics('front', '8ee443cc-e17a-493b-9c93-1f9e141a30e4', '1789644446')};
const COUNTER = {id: '4f616706-ec97-4923-bb1e-11a69fbaa1f8', oracle_id: 'cc187110-1148-4090-bbb8-e205694a39f5', name: 'Counterspell', layout: 'normal', lang: 'en', cmc: 2, mana_cost: '{U}{U}', type_line: 'Instant', colors: ['U'], color_identity: ['U'],
  set: 'dsc', set_name: 'Duskmourn: House of Horror Commander', collector_number: '114', rarity: 'uncommon', finishes: ['nonfoil'], prices: {usd: '3.60', usd_foil: null}, image_uris: pics('front', '4f616706-ec97-4923-bb1e-11a69fbaa1f8', '1783909630')};
// A split card: one picture for both halves.
const FIRE = {id: '18303862-4726-4136-814f-157aa7006579', oracle_id: 'ae92942b-919c-4ea9-b693-85fcef765d5a', name: 'Fire // Ice', layout: 'split', lang: 'en', cmc: 4, mana_cost: '{1}{R} // {1}{U}', type_line: 'Instant // Instant', colors: ['R', 'U'], color_identity: ['R', 'U'],
  set: 'dmr', set_name: 'Dominaria Remastered', collector_number: '215', rarity: 'uncommon', finishes: ['nonfoil', 'foil'], prices: {usd: '0.27', usd_foil: '0.32'}, image_uris: pics('front', '18303862-4726-4136-814f-157aa7006579', '1783918420'),
  card_faces: [{name: 'Fire', mana_cost: '{1}{R}', type_line: 'Instant'}, {name: 'Ice', mana_cost: '{1}{U}', type_line: 'Instant'}]};
// A two-faced card: its pictures hang on its faces, and the list names it by its front face alone.
const DELVER = {id: '6904ea20-e504-47da-95a0-08739fdde260', oracle_id: 'edd531b9-f615-4399-8c8c-1c5e18c4acbf', name: 'Delver of Secrets // Insectile Aberration', layout: 'transform', lang: 'en', cmc: 1, type_line: 'Creature — Human Wizard // Creature — Human Insect', color_identity: ['U'],
  set: 'inr', set_name: 'Innistrad Remastered', collector_number: '60', rarity: 'common', finishes: ['nonfoil', 'foil'], prices: {usd: '0.30', usd_foil: '0.35'},
  card_faces: [{name: 'Delver of Secrets', mana_cost: '{U}', type_line: 'Creature — Human Wizard', image_uris: pics('front', '6904ea20-e504-47da-95a0-08739fdde260', '1783908173')}, {name: 'Insectile Aberration', mana_cost: '', type_line: 'Creature — Human Insect', image_uris: pics('back', '6904ea20-e504-47da-95a0-08739fdde260', '1783908173')}]};
// The one line of the list that names its printing: Double Masters 2022 #117.
const BOLT = {id: 'f29ba16f-c8fb-42fe-aabf-87089cb214a7', oracle_id: '4457ed35-7c10-48c8-9776-456485fdf070', name: 'Lightning Bolt', layout: 'normal', lang: 'en', cmc: 1, mana_cost: '{R}', type_line: 'Instant', colors: ['R'], color_identity: ['R'],
  set: '2x2', set_name: 'Double Masters 2022', collector_number: '117', rarity: 'uncommon', finishes: ['nonfoil', 'foil'], prices: {usd: '2.50', usd_foil: '2.19'}, image_uris: pics('front', 'f29ba16f-c8fb-42fe-aabf-87089cb214a7', '1783921885')};
// A card the catalog knows by name but has no scan of: the Counterspell record with its pictures taken away.
const NO_SCAN = {...COUNTER, id: 'no-scan-fixture', name: "Urza's Saga", image_uris: undefined};

// ---- The exact input, through the site's own import (confidence.js), as the import dialog saves it.
const parsed = parseImport(LIST), draft = previewImport(parsed, [], 'name-only-1216', []);
assert.equal(draft.lots.length, 14, 'the pasted list is 14 lines');
// What the dialog's "Check names & printings" does (app.js A.impVerify, verifyLot): a name it finds is marked verified
// and keeps no printing; a line that names set and number is checked against that exact printing.
const checked = draft.lots.map((e) => e.set && e.collectorNumber
  ? {...e, name: BOLT.name, printingId: BOLT.id, oracleId: BOLT.oracle_id, set: BOLT.set.toUpperCase(), setName: BOLT.set_name, collectorNumber: BOLT.collector_number, language: 'en', printingVerified: true, nameVerified: true}
  : {...e, nameVerified: true});
let ids = 0;
const saved = applyImport([], {...draft, lots: checked.map(({rawRows, ...lot}) => lot)}, 'append', 'pasted', () => 'lot-' + (++ids));
const lot = (name) => saved.find((e) => e.name === name);
const byName = saved.filter((e) => e.name !== BOLT.name);
assert.equal(byName.length, 13);
for (const e of byName) assert.deepEqual([e.set, e.collectorNumber, e.setName, e.printingId, e.printingVerified], ['', '', '', null, false], e.name + ' is saved by name only');
assert.equal(lot('Lightning Bolt').printingVerified, true);

// ---- The catalog, as store.js cacheCard keeps a card: under its name and each face name.
const fresh = () => {
  S.state = {...blank(), collection: structuredClone(saved), printings: {[BOLT.id]: slim({...BOLT, full: true})}};
  S.catalog = {};
  for (const c of [SOL, COUNTER, FIRE, DELVER, BOLT, NO_SCAN]) {
    const copy = slim(c);
    S.catalog[cardKey(c.name)] = copy;
    for (const f of c.card_faces || []) if (f.name && !S.catalog[cardKey(f.name)]) S.catalog[cardKey(f.name)] = copy;
  }
  S.ui.q.coll = ''; S.ui.collFilter = 'all'; S.ui.collLimit = 60; S.ui.collTab = 'cards';
};
fresh();
// A deck page or the Wishlist shows the same catalog pictures with their prices, which the site remembers per picture
// to draw a price colour ring (ui.js tierRing). Seed that memory: the borrowed picture must not wear it.
for (const c of [SOL, COUNTER, FIRE, DELVER]) cardImage(meta(c.name));
const SOL_PIC = SOL.image_uris.normal, DELVER_FRONT = DELVER.card_faces[0].image_uris.normal, DELVER_BACK = DELVER.card_faces[1].image_uris.normal;
assert.match(tierRing(SOL_PIC), /data-tier=/, 'precondition: the catalog picture has a remembered price ring');

// ---- 1. The Collection tile (views.js collectionList): what the owner saw.
const tiles = (html) => new Map(html.split('<div class="lot"').slice(1).map((chunk) => [(/data-name="([^"]*)"/.exec(chunk) || [])[1], chunk]));
const unescape = (s) => s.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const tile = (html, name) => { for (const [k, v] of tiles(html)) if (unescape(k || '') === name) return v; assert.fail('no Collection tile for ' + name); };
const picture = (chunk) => (/<img\b[^>]*>/.exec(chunk.slice(chunk.indexOf('class="lot-art"'))) || [''])[0];
const list = collectionList();
const UNKNOWN_PRICE_TIER = tierOf('mtg', undefined, null).key;
const borrowed = [['Sol Ring', SOL_PIC], ['Counterspell', COUNTER.image_uris.normal], ['Fire // Ice', FIRE.image_uris.normal], ['Delver of Secrets', DELVER_FRONT]];
for (const [name, url] of borrowed) {
  const t = tile(list, name), im = picture(t);
  assert(im.includes(`src="${url}"`), `${name}: a card saved by name only shows the catalog's picture for its name (was an empty "Art unavailable" tile)`);
  assert(!t.slice(0, t.indexOf('class="lot-info"')).includes('img-missing'), `${name}: no empty tile`);
  // The mark stands in a box the size of the picture, so its size can follow the picture's (part 6).
  assert(t.includes('<span class="any-mark" aria-hidden="true"><span class="any-tag">Any printing</span></span>'), `${name}: the picture carries the "Any printing" mark`);
  assert(t.includes(`aria-label="Open ${name.replace(/'/g, '&#39;')}, any printing"`), `${name}: a screen reader hears the mark's own words`);
  // Only the picture is borrowed.
  assert(/class="any-art"/.test(im), `${name}: the borrowed picture is classed any-art`);
  assert(!/data-tier|--tier/.test(im), `${name}: no price colour ring from the borrowed printing`);
  assert(!t.includes('tile-chrome'), `${name}: no set or rarity mark from the borrowed printing`);
  assert(t.includes('data-finish-effect="unknown"') && t.includes('&quot;printingId&quot;:&quot;&quot;'), `${name}: no foil look, the finish stays unknown`);
  assert(new RegExp(`^[^>]*data-tier="${UNKNOWN_PRICE_TIER}"`).test(t), `${name}: the tile keeps the tier of an unknown price`);
  assert(!/\$\d/.test(t), `${name}: no price is borrowed`);
  // The row's own lines stay in the markup: Compact and List show them, and the app draws its tile from this markup.
  assert(t.includes('ANY PRINTING') && t.includes('<span class="tag muted">Exact printing unavailable</span>'), `${name}: the row still says the printing is not known`);
}
assert(!picture(tile(list, 'Delver of Secrets')).includes(DELVER_BACK), 'a two-faced card shows its front face');
// The copy that names its printing: its own picture, no mark.
{ const t = tile(list, 'Lightning Bolt'), im = picture(t);
  assert(im.includes(`src="${BOLT.image_uris.normal}"`) && !/any-art/.test(im), 'the exact copy keeps its own picture');
  assert(!t.includes('any-tag') && !t.includes('any-mark') && t.includes('aria-label="Open Lightning Bolt"'), 'a copy with its printing on record is never marked');
  assert(/\$\d/.test(t), 'the exact copy keeps its price'); }
// A name the catalog does not know, and a card it has no scan of: the tile stays honest and unmarked.
for (const name of ['Jace, the Mind Sculptor', "Urza's Saga"]) {
  const t = tile(list, name);
  assert(t.includes('img-missing') && t.includes('Art unavailable') && !t.includes('any-tag') && !t.includes('any-mark') && !t.includes(', any printing"'), `${name}: with no picture to borrow the tile is unmarked`);
}
assert.equal(list.split('class="any-tag"').length - 1, borrowed.length, 'the mark shows on the four borrowed pictures and nowhere else');
assert.equal(list.split('class="any-mark"').length - 1, borrowed.length);

// ---- 2. The rule itself (magic-owned-detail.js).
const {magicNameOnly, magicOwnedPicture, magicOwnedCard, magicOwnedDetail, magicOwnedContext, magicOwnedNotice, ANY_PRINTING, ANY_ART} = owned;
assert.equal(ANY_PRINTING, 'Any printing'); assert.equal(ANY_ART, 'any-art');
const sol = lot('Sol Ring'), bolt = lot('Lightning Bolt'), solCard = meta('Sol Ring');
for (const e of byName) assert.equal(magicNameOnly(e), true, e.name);
assert.equal(magicNameOnly(bolt), false); assert.equal(magicNameOnly(null), false);
// Anything on record that points at a printing ends the borrowing: the tile would show the wrong card under its own label.
for (const more of [{printingVerified: true}, {printingId: SOL.id}, {set: 'FRC'}, {setName: 'Reality Fracture Commander'}, {collectorNumber: '21'}, {lookupFailed: true}]) {
  const e = {...sol, ...more};
  assert.equal(magicNameOnly(e), false, JSON.stringify(more));
  assert.deepEqual(magicOwnedPicture(e, null, solCard), {card: null, anyPrinting: false}, 'no borrowing with ' + JSON.stringify(more));
}
{ const pic = magicOwnedPicture(sol, magicOwnedCard(sol, undefined), solCard);
  assert.equal(pic.anyPrinting, true);
  assert.deepEqual(Object.keys(pic.card).sort(), ['game', 'image_uris', 'name'], 'only the name and the picture travel with a borrowed picture');
  assert.deepEqual(magicArtworkSources(pic.card), [SOL_PIC, SOL.image_uris.small]);
  for (const k of ['id', 'prices', 'set', 'set_name', 'collector_number', 'rarity', 'finishes', 'oracle_id']) assert.equal(pic.card[k], undefined, 'a borrowed picture carries no ' + k); }
{ const pic = magicOwnedPicture(lot('Delver of Secrets'), null, meta('Delver of Secrets'));
  assert.equal(pic.anyPrinting, true); assert.equal(magicArtworkSources(pic.card)[0], DELVER_FRONT, 'front face');
  assert.deepEqual(pic.card.card_faces.map((f) => Object.keys(f).sort()), [['image_uris', 'name'], ['image_uris', 'name']]); }
// The exact printing always wins, and nothing is borrowed without a picture, a card, or for another game's card.
assert.deepEqual(magicOwnedPicture(bolt, S.state.printings[BOLT.id], solCard), {card: S.state.printings[BOLT.id], anyPrinting: false});
assert.equal(magicOwnedCard(bolt, S.state.printings[BOLT.id])?.id, BOLT.id, 'the exact copy resolves to its own printing');
for (const standard of [null, undefined, 'Sol Ring', meta("Urza's Saga"), {...solCard, game: 'ygo'}, {name: 'Sol Ring', image_uris: {art_crop: 'https://cards.scryfall.io/art_crop/front/8/e/x.jpg'}}])
  assert.deepEqual(magicOwnedPicture(sol, null, standard), {card: null, anyPrinting: false});
// The ring memory is keyed by picture: the class is what keeps a borrowed picture ringless (ui.js tierRing).
assert.equal(tierRing(SOL_PIC, ANY_ART), ''); assert.equal(tierRing(SOL_PIC, 'binder-card-art ' + ANY_ART), ''); assert.match(tierRing(SOL_PIC, 'binder-card-art'), /data-tier=/);

// ---- 3. Binder pockets (binders.js), with rows built by the site's own binderRows (app.js).
const appSource = readFileSync(new URL('./app.js', import.meta.url), 'utf8');
const section = (from, to) => appSource.slice(appSource.indexOf(from), appSource.indexOf(to, appSource.indexOf(from)));
const ctx = vm.createContext({S, T: {gs: () => ({collection: []}), cardOf: () => null}, magicOwnedCard, meta, cardImage});
vm.runInContext(section('function binderRows(', 'const binderById'), ctx);
const rows = vm.runInContext('binderRows', ctx)('mtg');
assert.equal(rows.length, 14);
const {binderPage, binderArtCard, coverImages, pocketPicture} = binders;
const binder = {id: 'b1', title: 'Everything', game: 'mtg', favorites: []};
const pockets = (html) => new Map(html.slice(html.indexOf('class="stash-pocket-page"')).split('<div class="stash-pocket').slice(1).map((chunk) => [unescape((/aria-label="([^"]*?), \d+ cop/.exec(chunk) || [])[1] || ''), chunk]));
const page1 = binderPage(rows, binder.title, 0, 'next', binder), page2 = binderPage(rows, binder.title, 1, 'next', binder);
const pocket = (name) => pockets(page1).get(name) || pockets(page2).get(name) || assert.fail('no pocket for ' + name);
for (const [name, url] of borrowed) {
  const p = pocket(name), im = (/<img\b[^>]*>/.exec(p) || [''])[0];
  assert(im.includes(`src="${url}"`), `${name}: the binder pocket shows the catalog's picture (was "Art unavailable")`);
  assert(/class="binder-card-art any-art"/.test(im) && !/data-tier|--tier/.test(im), `${name}: the pocket's borrowed picture wears no price ring`);
  assert(p.includes('<small>Any printing</small>'), `${name}: the pocket's caption carries the mark, whole (a plain nonfoil is not repeated after it)`);
  assert(p.includes(', any printing"'), `${name}: the pocket says so aloud, in the mark's own words`);
  assert(!/data-finish/.test(p), `${name}: no foil look in the pocket`);
}
{ const p = pocket('Lightning Bolt');
  assert(p.includes(`src="${BOLT.image_uris.normal}"`) && !p.includes('any-art') && p.includes('<small>2X2 · nonfoil</small>') && !p.includes('any printing') && !p.includes('any-version'), 'the exact copy keeps its own pocket'); }
for (const name of ['Jace, the Mind Sculptor', "Urza's Saga"]) {
  const p = pocket(name);
  assert(p.includes('Art unavailable') && p.includes('<small>nonfoil</small>') && !p.includes('Any printing'), `${name}: a pocket with no picture to borrow is unmarked`);
}
// The page that shows through while a page is dragged is the same page: it must not flash empty pockets.
{ const turned = [...rows.slice(5), ...rows.slice(0, 5)], first = binderPage(turned, binder.title, 0, 'next', binder);
  const under = first.slice(first.indexOf('data-under="1"'), first.indexOf('class="stash-pocket-page"'));
  const next = turned.slice(9).map((r) => pocketPicture(r).anyPrinting ? magicArtworkSources(pocketPicture(r).card)[0] : null).filter(Boolean);
  assert.equal(next.length, 4, 'the next page holds the four borrowed pictures');
  for (const url of next) assert(under.includes(`src="${url}"`), 'the page underneath shows the same borrowed picture');
  const borrowedUnder = (under.match(/<img\b[^>]*>/g) || []).filter((im) => im.includes('any-art'));
  assert.equal(borrowedUnder.length, 4); for (const im of borrowedUnder) assert(!/data-tier|--tier/.test(im), 'and no price ring on them');
  assert(under.includes(`src="${BOLT.image_uris.normal}"`)); }
// A cover's window has no caption to carry the mark, so it never borrows: only the exact copy can show there.
assert.deepEqual(coverImages(rows).map((c) => c.name), ['Lightning Bolt']);
{ const solRow = rows.find((r) => r.entry.name === 'Sol Ring');
  assert.equal(magicArtworkSources(binderArtCard(solRow)).length, 0, 'the cover and finish path borrow nothing');
  assert.equal(magicArtworkSources(binderArtCard(solRow, {pocket: true}))[0], SOL_PIC);
  // A foil or etched copy saved by name only says so after the mark, as one piece that the one-line caption drops
  // whole where it does not fit (part 6): "Any printing · f…" and "Any printing · etc…" were cut words (seen in a
  // browser at 320 and 344 wide for foil, at every phone width for etched). The line's text is what the app reads.
  for (const finish of ['foil', 'etched']) {
    const html = binderPage([{...solRow, entry: {...solRow.entry, finish}, version: finish}], 'Shiny', 0, 'next', binder);
    const line = (/<small\b[^>]*>.*?<\/small>/.exec(html.slice(html.indexOf('class="pocket-caption"'))) || [''])[0];
    assert.equal(line, `<small class="any-version"><span>Any printing</span> <span class="any-finish">· ${finish}</span></small>`, finish + ': the finish is its own piece of the caption line');
    assert.equal(line.replace(/<[^>]*>/g, ''), 'Any printing · ' + finish, finish + ': the line still reads whole');
  }
  // The message after a star tells the truth: a cover never borrows, so a starred copy with no confirmed printing
  // waits for one. It was told "On the cover · 1/9" while the cover showed other cards.
  const {starMessage, MAX_FAVORITES} = binders, boltRow = rows.find((r) => r.entry.name === 'Lightning Bolt');
  assert.equal(MAX_FAVORITES, 9);
  for (const r of rows) {
    const shows = coverImages([r], [r.entry.id]).some((c) => c.starred), said = starMessage(r, 1);
    assert.equal(said, r === boltRow ? 'On the cover · 1/9' : 'Starred · 1/9. It shows on the cover once its exact printing is picked.', r.entry.name);
    assert.equal(/^On the cover/.test(said), shows, r.entry.name + ': the message matches what the cover shows');
  }
  assert.equal(starMessage(boltRow, 3), 'On the cover · 3/9');
  for (const other of [{...solRow, owned: false}, {...solRow, game: 'ptcg'}, {...solRow, game: 'ygo'}, null]) assert.equal(starMessage(other, 2), 'On the cover · 2/9', 'only the owner\'s own Magic copies wait for a printing');
  assert(appSource.includes('toast(remove?"Removed from the cover.":starMessage(rows.find(r=>r.entry.id===id),plan.count));'), 'the star button says it');
  // Only the owner's own Magic copies borrow: not a card shown from someone else's binder, not another game's pocket.
  for (const other of [{...solRow, owned: false}, {...solRow, game: 'ptcg'}, {...solRow, game: 'ygo'}]) {
    assert.deepEqual(pocketPicture(other), {card: null, anyPrinting: false}, `owned ${other.owned}, game ${other.game}`);
    assert(!binderPage([other], 'Other', 0, 'next', binder).includes('Any printing')); }
  // Rows that do not carry the catalog's card (another builder of rows) stay as they were: no picture, no mark, no crash.
  const {standard, ...plain} = solRow, html = binderPage([plain], 'Plain', 0, 'next', binder);
  assert(html.includes('Art unavailable') && html.includes('<small>nonfoil</small>') && !html.includes('Any printing')); }

// ---- 4. The Value page's "Most valuable" rows (value-page.js). A copy saved by name only is priced only by the
// owner's own custom value; that value is the row's price and must not be remembered for the borrowed picture.
{ const priced = {...sol, manualValue: 500, manualValueCondition: 'Near Mint'}, ringBefore = tierRing(SOL_PIC);
  const html = valueTopLots({game: 'mtg', rows: [{entry: priced, card: null, standard: solCard, unit: 500}]}), im = (/<img\b[^>]*>/.exec(html) || [''])[0];
  assert(im.includes(`src="${SOL_PIC}"`) && /class="value-card-art any-art"/.test(im) && !/data-tier|--tier/.test(im), 'the Value row shows the borrowed picture, ringless');
  assert(html.includes('<span class="value-lot-details">Any printing · nonfoil · Near Mint</span>'), 'the Value row says "Any printing" where the set would stand');
  assert(html.includes('aria-label="Open Sol Ring, Any printing · nonfoil · Near Mint, 1 copy"'));
  assert(html.includes('$500.00'), 'the row keeps the owner\'s own value');
  assert.equal(tierRing(SOL_PIC), ringBefore, 'the custom value is not remembered as the catalog picture\'s price');
  const bare = valueTopLots({game: 'mtg', rows: [{entry: priced, card: null, unit: 500}]});
  assert(bare.includes('Art unavailable') && bare.includes('nonfoil · Near Mint · Exact printing unavailable') && !bare.includes('Any printing'), 'a row without the catalog card stays as it was');
  const exact = valueTopLots({game: 'mtg', rows: [{entry: bolt, card: S.state.printings[BOLT.id], standard: solCard, unit: 2.5}]});
  assert(exact.includes(BOLT.image_uris.normal) && !exact.includes('any-art') && !exact.includes('Any printing'), 'an exact copy keeps its own row');
  // The page's own row builder (views.js) hands the catalog card over.
  fresh(); S.state.collection.find((e) => e.name === 'Sol Ring').manualValue = 500; S.state.collection.find((e) => e.name === 'Sol Ring').manualValueCondition = 'Near Mint'; S.ui.collTab = 'value';
  const valuePage = collectionPage(), top = valuePage.slice(valuePage.indexOf('value-top'));
  assert(top.includes(`src="${SOL_PIC}"`) && top.includes('Any printing · nonfoil · Near Mint'), 'the Value page shows the borrowed picture for a name-only copy with a custom value');
  S.ui.collTab = 'cards'; fresh(); }

// ---- 5. The notice a name-only copy opens no longer says no artwork is borrowed.
{ const state = {collection: structuredClone(saved)}, found = magicOwnedDetail(state, sol.id, sol.name), base = magicOwnedContext(found);
  assert.equal(found.status, 'blocked');
  const plain = magicOwnedNotice(base), marked = magicOwnedNotice({...base, anyPrinting: true});
  assert(plain.includes('No other printing’s artwork or price is substituted.'));
  assert(marked.includes('Its tile shows the card’s standard picture, marked “Any printing”, until you pick the exact printing. No other printing’s price is substituted.') && !marked.includes('artwork or price'));
  // A copy with no confirmed printing on record has nothing to reload: "Retry exact printing" only reopened this same
  // notice (the resolver decides on the saved fields alone), so the notice offers the one button that helps.
  assert.equal(found.review, true); assert.equal(base.ownedReview, true);
  for (const html of [plain, marked]) {
    assert(!html.includes('Retry exact printing') && !html.includes('data-act="card"'), 'no button that can do nothing');
    assert(html.includes(`<div class="actions wrap"><button class="btn ghost" data-act="editLot" data-id="${sol.id}">Review saved copy</button></div>`), 'the notice offers "Review saved copy"');
  }
  // A copy whose printing IS on record keeps "Retry exact printing": while it loads, and when the card data that
  // came back does not match (a reload can bring the right data). Both buttons share a wrapping row there: side by
  // side they are wider than a 360px phone and "Review saved copy" ran off the screen.
  { const loading = magicOwnedDetail({collection: structuredClone(saved)}, bolt.id, bolt.name), wrong = magicOwnedDetail({collection: structuredClone(saved)}, bolt.id, bolt.name, {...BOLT, collector_number: '999'});
    assert.deepEqual([loading.status, loading.review, wrong.status, wrong.review], ['loading', undefined, 'blocked', undefined]);
    for (const r of [loading, wrong]) { const c = magicOwnedContext(r), html = magicOwnedNotice(c);
      assert.equal(c.ownedReview, false);
      assert(html.includes(`<div class="actions wrap"><button class="btn ghost" data-act="card" data-name="Lightning Bolt" data-entry="${bolt.id}">Retry exact printing</button><button class="btn ghost" data-act="editLot" data-id="${bolt.id}">Review saved copy</button></div>`), r.status + ': both buttons, in a wrapping row'); } }
  // Every case the resolver sends to review is one a reload cannot change, and only those.
  for (const more of [{printingVerified: false}, {printingId: ''}, {printingId: null}, {printingVerified: false, printingId: null}]) {
    const e = {...bolt, ...more}, r = magicOwnedDetail({collection: [e]}, e.id, e.name, S.state.printings[BOLT.id]);
    assert.deepEqual([r.status, r.review, owned.magicNeedsReview(e)], ['blocked', true, true], JSON.stringify(more)); }
  assert.equal(owned.magicNeedsReview(bolt), false); assert.equal(owned.magicNeedsReview(null), false);
  assert(/Object\.assign\(ctx,magicOwnedContext\(owned\),\{anyPrinting:magicOwnedPicture\(owned\.entry,null,meta\(owned\.entry\?\.name\)\)\.anyPrinting\}\)/.test(appSource), 'the card handler tells the notice whether the tile borrowed a picture'); }

// ---- 6. The mark's dress (polish.css): on the picture only where it is large enough to carry words, in the lower
// left, clear of a creature's power and toughness box (a centred mark covered it on a 157px tile), and sized from
// the picture it sits on: at a fixed 10px it was 96px wide on the 103px pictures of the Small card size and covered
// the whole foot of the card (seen in a browser at 360 wide: it ended 99% of the way across).
{ const css = readFileSync(new URL('./polish.css', import.meta.url), 'utf8'), ruleOf = (sel) => (new RegExp('(?:^|\\n)' + sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' \\{([^}]*)\\}').exec(css) || [])[1] || '';
  const box = ruleOf('.any-mark'), rule = ruleOf('.any-tag');
  assert(/position: absolute;/.test(box) && /inset: 0;/.test(box) && /container-type: inline-size;/.test(box) && /pointer-events: none;/.test(box), 'the mark\'s box is the picture\'s box, and taps pass through it');
  assert(/position: absolute;/.test(rule) && !/left: 50%|translateX/.test(rule), 'the mark sits in the lower left of the picture');
  assert(/white-space: nowrap;/.test(rule) && /max-width: calc\(100% - 12px\);/.test(rule) && /overflow: hidden;/.test(rule), 'the mark is one line and cannot pass the picture\'s edge');
  // The sizes: a share of the picture's width (cqi = 1% of it), up to the full size. The plain size comes first,
  // for a browser without container units.
  const sized = (prop) => { const m = new RegExp('(?:^|; )' + prop + ': ([\\d.]+)px; ' + prop + ': clamp\\(([\\d.]+)px, ([\\d.]+)cqi, ([\\d.]+)px\\);').exec(rule); assert(m, prop + ' follows the picture\'s width'); assert.equal(m[1], m[4], prop + ': the plain size is the full size'); return {min: +m[2], share: +m[3], max: +m[4]}; };
  const left = sized('left'), type = sized('font-size'), foot = sized('bottom');
  const side = /; padding: 1px 8px; padding-inline: clamp\(([\d.]+)px, ([\d.]+)cqi, 8px\);/.exec(rule); assert(side, 'the side room follows the picture\'s width');
  // How far across a picture the mark ends. The words are 7.97 times the type size wide (read in a browser: 79.7px at 10px).
  const at = (w) => { const cl = (o) => Math.min(o.max, Math.max(o.min, o.share * w / 100)), pad = Math.min(8, Math.max(+side[1], +side[2] * w / 100)); return (cl(left) + 2 * pad + 7.97 * cl(type)) / w; };
  for (const w of [97.3, 102.7, 112.7, 125, 137, 149, 157, 172, 250, 330]) assert(at(w) <= 0.74, `on a ${w}px picture the mark ends ${(at(w) * 100).toFixed(1)}% of the way across: short of the power and toughness box, which starts near 76%`);
  assert(at(102.7) > 0.6, 'and the words are as large as that leaves room for');
  assert.equal(Math.min(type.max, type.share * 157 / 100), 10, 'on the default tile (157px) the mark is its full size');
  assert(foot.max === 4 && left.max === 6);
  assert(css.includes('\n.display-list:not(.view-gallery *) .any-mark { display: none; }'), 'beside a small thumbnail the row\'s own line says it');
  // In Gallery the mark and the row's "Exact printing unavailable" line said one thing twice (the line took two rows of
  // every tile at the Small card size); the line rests where the mark shows, and only there.
  assert(css.includes('\n#content.view-gallery .display-list .lot:has(.any-mark) .lot-info > .tag.muted { display: none; }'), 'in Gallery the mark stands for the row\'s printing line');
  // The pocket caption: one line tall, the finish an unbreakable piece that wraps out of it.
  const line = ruleOf('.pocket-caption small.any-version'), piece = ruleOf('.pocket-caption small.any-version > span');
  const lh = /line-height: ([\d.]+);/.exec(line), mh = /max-height: ([\d.]+)em;/.exec(line);
  assert(/white-space: normal;/.test(line) && lh && mh && lh[1] === mh[1], 'the caption line lets the finish wrap, and is one line tall');
  assert(/display: inline-block;/.test(piece) && /white-space: nowrap;/.test(piece), 'each piece of the line is unbreakable');
  const base = (/\n\.pocket-caption small \{([^}]*)\}/.exec(readFileSync(new URL('./style.css', import.meta.url), 'utf8')) || [])[1] || '';
  assert(/overflow: ?hidden/.test(base), 'premise: the caption line clips what is outside it'); }

console.log('PASS: a card saved by name only shows the catalog picture under "Any printing" in the Collection, binder pockets and Value rows; only the picture is borrowed; copies that name a printing, covers and unmarked places never borrow; the mark follows the picture\'s size, a finish is never a cut word, the notice offers no button that can do nothing, and a star says where the card shows.');
