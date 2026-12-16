// Randall 15 Dec 2026 (web 4.3.241): Yu-Gi-Oh! Home showed the Card of the Day "Set Rotation" beside a small web photo of the
// real Maximum Crisis booster, and tapping it opened a different pack: a drawn silver wrapper with Supreme King Z-ARC's art,
// "Maximum Crisis" and "MACR". "Two diff packs and one is the main and one is a place holder", and "its the whole thing … not
// just one set". Shown both, he pointed at the photo of the real booster: "thats the good one".
// The rule: ONE PACK, ONE PICTURE, and the picture is the REAL booster wherever a photo of it loads. In order: a bundled real
// photo (Magic), the web photo of the real booster, the wrapper drawn around the set's own art, a stand-in. Home, the pack
// that opens, the torn pack after the tap and the Play tiles all pick in that order.
// (The first repair, 343947b, made Home wear the drawn pack. That was the wrong way round; this test fails on it too.)
// The exact input: the set dailyDetails returns for Set Rotation (73468603), and that card's picture.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const {todayPackMarkup, dailyDetails} = await import('./home-today.js');
const {boosterMarkup} = await import('./play-econ-ui.js');
const {packArtUrl, openPackPreview} = await import('./pack-preview.js');
const {packTemplateArt, packArtSources} = await import('./pack-wrappers.js');
const {realPhotoCode} = await import('./pack3d.js');
const {packEligible, setArtworkSources, setImageUrl} = await import('./set-experience.js');
const {PACK_ART, PACK_ART_BASE, PTCG_PACK_ART, YGO_PACK_ART} = await import('./pack-art-data.js');
const {safeHref: safe} = await import('./ui.js');
// The app's own reader of the site's markup (read only): it takes Home's pack label and pictures from this same markup.
const {tree, one, all, cls, tagIs} = await import('./android-app/native/scripts/site-json.mjs');
const read = f => fs.readFileSync(new URL('./' + f, import.meta.url), 'utf8');
const classesOf = n => (n.attrs.class || '').split(/\s+/).filter(Boolean);
const isPhoto = n => n.tag === 'img' && 'data-pack-art' in n.attrs;
const photoOf = n => one(n, isPhoto), listOf = n => JSON.parse(photoOf(n).attrs['data-sources']);
// Home's pack, as the page draws it.
const homePack = (game, set, cardImage = '') => { const html = todayPackMarkup(game, set, {cardImage}); return html ? one(tree(html), cls('today-pack')) : null; };
// The sealed pack, as the real opener draws it: openPackPreview runs up to the moment it would show its dialog.
const sealedPack = (game, set, card, more = {}) => {
  let html = ''; const made = Symbol('markup made'), before = globalThis.document;
  const dialog = {dataset: {}, classList: {add() {}, remove() {}}, setAttribute() {}, set innerHTML(v) { html = v; }, get innerHTML() { return html; }, showModal() { throw made; }};
  globalThis.document = {createElement: () => dialog, querySelector: () => null, querySelectorAll: () => [], body: {append() {}}};
  try { openPackPreview({game, set, cards: [], variant: 'play', drawn: [card], ...more}); } catch (e) { if (e !== made) throw e; } finally { globalThis.document = before; }
  return one(tree(html), cls('pack-wrapper'));
};
// Which pack a wrapper shows before anything has failed: the drawn one, or the picture its photo img starts with.
const drawnFirst = n => classesOf(n).includes('pack-tpl');
const showsFirst = n => { const p = photoOf(n); return drawnFirst(n) || !p || 'hidden' in p.attrs ? null : p.attrs.src; };

// 1. The exact input.
const MACR = {name: 'Maximum Crisis', code: 'MACR', count: null, logo: ''}, ROTATION = {id: '73468603', name: 'Set Rotation', image: 'img/ygo/73468603.jpg'};
const PHOTO = '/img/pack/ygo.jpg?code=macr&name=Maximum%20Crisis';
const home = homePack('ygo', MACR, ROTATION.image), opened = sealedPack('ygo', MACR, ROTATION);
assert.equal(showsFirst(home), PHOTO, 'Home shows the web photo of the real Maximum Crisis booster');
assert.deepEqual(classesOf(home), ['today-pack'], 'and Home is not the drawn wrapper');
assert.equal(drawnFirst(opened), false, 'the pack that opens is not the drawn wrapper: the real booster photo is the good one, the drawn pack a place holder');
assert.equal(showsFirst(opened), PHOTO, 'the pack that opens shows the same photo of the real booster as Home');
assert.deepEqual(listOf(opened), listOf(home), 'and after it the same pictures in the same order');
assert.deepEqual(listOf(home), [PHOTO, '/img/ygo/73468603.jpg']);
assert.equal(PHOTO, safe(packArtUrl('ygo', MACR)), 'the photo is the server\'s picture of this set\'s own booster');
// The drawn wrapper waits behind the photo in both places, not displayed, its pictures not fetched until it shows.
const drawnMacr = packTemplateArt('ygo', MACR);
assert.deepEqual({art: drawnMacr.art, sub: drawnMacr.sub, card: drawnMacr.card}, {art: 'https://images.ygoprodeck.com/images/cards_cropped/13331639.jpg', sub: 'MACR', card: 'Supreme King Z-ARC'});
for (const [n, where] of [[home, 'Home'], [opened, 'the opener']]) {
  assert.equal(n.attrs['data-tpl'], 'pack-tpl pack-has-sub', `${where}: the drawn wrapper's look is kept ready`);
  assert.equal(photoOf(n).attrs['data-packs'], '1', `${where}: one picture of the pack itself, then the stand-in`);
  const art = one(n, cls('pack-tpl-art')), frame = one(n, cls('pack-tpl-frame'));
  assert.equal(art.attrs.src, drawnMacr.art, `${where}: the place holder is drawn around Supreme King Z-ARC's art`);
  assert.equal(art.attrs.style, `--fx:${drawnMacr.x}%;--fy:${drawnMacr.y}%`);
  assert.equal(frame.attrs.src, './assets/packs/pack-template.webp');
  assert.equal(art.attrs.loading, 'lazy', `${where}: the place holder's art is not fetched while the photo shows`); assert.equal(frame.attrs.loading, 'lazy');
  assert.equal(one(one(n, cls('pack-wrap-brand')), tagIs('b')).kids[0].text, 'Maximum Crisis'); assert.equal(one(n, cls('pack-tpl-sub')).kids[0].text, 'MACR');
}
assert(classesOf(one(home, cls('today-pack-tpl'))).includes('pack-wrap-art'), 'Home\'s drawn parts carry the opener\'s own classes, so they share its styles');

// 2. What the app reads from Home's markup is as on the live site: the label and the FIRST picture's list.
assert.equal(home.attrs['aria-label'], 'Open today’s Maximum Crisis pack');
assert.equal(all(home, tagIs('img'))[0], photoOf(home), 'the photo img stays first: the drawn wrapper\'s pictures come after it');
assert.deepEqual(JSON.parse(all(home, tagIs('img'))[0].attrs['data-sources']), [PHOTO, '/img/ygo/73468603.jpg']);

// 3. When pictures fail, Home and the opener step down alike. The handlers themselves are run, against stand-ins for the two
// elements they touch (the wrapper and the photo img).
const stage = n => {
  const p = photoOf(n), artNode = one(n, cls('pack-tpl-art')), classes = new Set(classesOf(n));
  const w = {dataset: 'data-tpl' in n.attrs ? {tpl: n.attrs['data-tpl']} : {}, classList: {add: (...c) => c.forEach(x => classes.add(x)), remove: (...c) => c.forEach(x => classes.delete(x))}};
  const img = {dataset: {sources: p.attrs['data-sources'], packs: p.attrs['data-packs'], ...('data-i' in p.attrs ? {i: p.attrs['data-i']} : {}), ...('data-drawn' in p.attrs ? {drawn: p.attrs['data-drawn']} : {})}, hidden: 'hidden' in p.attrs, src: p.attrs.src, parentElement: w, closest: () => w};
  w.querySelector = q => q === 'img[data-pack-art]' ? img : null;
  return {photoFails: () => new Function(p.attrs.onerror).call(img), artFails: () => new Function(artNode.attrs.onerror).call({closest: () => w}),
    look: () => classes.has('pack-tpl') ? 'drawn wrapper' : img.hidden ? 'nothing' : `${classes.has('pack-generic') ? 'stand-in' : 'photo'} ${img.src}`, asked: () => img.src};
};
for (const [n, where] of [[home, 'Home'], [opened, 'the opener']]) {
  const s = stage(n);
  assert.equal(s.look(), 'photo ' + PHOTO, `${where} starts as the real photo`);
  s.photoFails();
  assert.equal(s.look(), 'drawn wrapper', `${where}: with no photo of the booster the drawn wrapper shows`);
  assert.equal(s.asked(), PHOTO, `${where}: and no stand-in picture is fetched behind it`);
  s.artFails();
  assert.equal(s.look(), 'stand-in /img/ygo/73468603.jpg', `${where}: if the drawn wrapper's art cannot load either, the stand-in shows (the Card of the Day)`);
  s.photoFails();
  assert.equal(s.look(), 'nothing', `${where}: and when that fails too, no picture`);
}
// A set with no drawn art steps from the photo straight to the stand-in. The exact input: Battle of Chaos (Dark Magician).
const BACH = {name: 'Battle of Chaos', code: 'BACH', count: null, logo: ''}, MAGICIAN = {id: '46986414', name: 'Dark Magician', image: 'img/ygo/46986414.jpg'};
assert.equal(packTemplateArt('ygo', BACH), null);
for (const [n, where] of [[homePack('ygo', BACH, MAGICIAN.image), 'Home'], [sealedPack('ygo', BACH, MAGICIAN), 'the opener']]) {
  assert(!('data-tpl' in n.attrs), `${where}: no drawn wrapper for Battle of Chaos`);
  const s = stage(n); assert.equal(s.look(), 'photo /img/pack/ygo.jpg?code=bach&name=Battle%20of%20Chaos'); s.photoFails();
  assert.equal(s.look(), 'stand-in /img/ygo/46986414.jpg', `${where}: the stand-in`);
}
// A Magic set with a bundled photo keeps it on Home (the opener wears it as the 3D pack, or flat: section 8c). If that file
// cannot load, the web photo of the booster follows as a photo, not as a stand-in; then the drawn wrapper.
const RAV = {code: 'rav', name: 'Ravnica: City of Guilds', set_type: 'expansion', digital: false, released_at: '2005-10-07'};
const rav = homePack('mtg', RAV);
assert.equal(showsFirst(rav), './assets/packs/real/rav.webp'); assert.equal(photoOf(rav).attrs['data-packs'], '2', 'two pictures of the pack itself');
{ const s = stage(rav); s.photoFails(); assert.equal(s.look(), 'photo /img/pack/mtg.jpg?code=rav&name=Ravnica%3A%20City%20of%20Guilds'); s.photoFails(); assert.equal(s.look(), 'drawn wrapper'); }
// The opener's flat pictures for that set lie under its 3D pack and show only if the bundled photo cannot load. Two of them
// are pictures of the pack: the wrapper once drawn for CardStashy, then the web photo of the booster, which follows as a
// photo and not as a stand-in; then the drawn wrapper. (That first wrapper has not loaded since its address began to be
// written through safeHref, on the live site too, so the web photo is in effect the first, as on Home.)
{ const flat = sealedPack('mtg', RAV, {id: '942d6414-11e1-4822-9c5d-e4f96846a85f', name: 'Auratouched Mage', image_uris: {normal: 'https://cards.scryfall.io/normal/front/9/4/942d6414-11e1-4822-9c5d-e4f96846a85f.jpg'}});
  assert.equal(photoOf(flat).attrs['data-packs'], '2'); assert.deepEqual(listOf(flat).slice(0, 2), ['./assets/packs/pack-rav.webp', '/img/pack/mtg.jpg?code=rav&name=Ravnica%3A%20City%20of%20Guilds']);
  const s = stage(flat); s.photoFails();
  assert.equal(s.look(), 'photo /img/pack/mtg.jpg?code=rav&name=Ravnica%3A%20City%20of%20Guilds', 'the opener: a second picture of the pack is not marked as a stand-in'); s.photoFails(); assert.equal(s.look(), 'drawn wrapper'); }

// 4. The whole thing: every set with drawn-pack art, in all three games. Home and the pack that opens start with the same
// picture of the real booster, never the drawn wrapper, and keep the drawn wrapper behind it.
const card = {id: '1', name: 'A card', image: 'img/x/1.jpg', imageLarge: 'img/x/1.jpg', image_uris: {normal: 'https://cards.scryfall.io/normal/front/0/0/1.jpg', art_crop: 'https://cards.scryfall.io/art_crop/front/0/0/1.jpg'}};
let ygo = 0, ptcg = 0, mtgWeb = [], mtgReal = 0;
for (const [code, e] of Object.entries(YGO_PACK_ART)) {
  // (a Yu-Gi-Oh! set has a pack only under an official booster set's name, so every code borrows one here)
  const set = {name: 'Maximum Crisis', code}, h = homePack('ygo', set, card.image), o = sealedPack('ygo', set, card), want = safe(packArtUrl('ygo', set));
  assert.equal(want, `/img/pack/ygo.jpg?code=${code.toLowerCase()}&name=Maximum%20Crisis`);
  assert.equal(showsFirst(h), want, `Yu-Gi-Oh! ${code}: Home shows the booster photo`); assert.equal(showsFirst(o), want, `Yu-Gi-Oh! ${code}: so does the pack that opens`);
  assert.equal(one(h, cls('pack-tpl-art')).attrs.src, `https://images.ygoprodeck.com/images/cards_cropped/${e.id}.jpg`); assert.equal(one(o, cls('pack-tpl-art')).attrs.src, one(h, cls('pack-tpl-art')).attrs.src);
  assert.equal(h.attrs['data-tpl'], 'pack-tpl pack-has-sub'); assert.equal(o.attrs['data-tpl'], h.attrs['data-tpl']); assert.equal(one(h, cls('pack-tpl-sub')).kids[0].text, code);
  ygo++;
}
for (const [id, e] of Object.entries(PTCG_PACK_ART)) {
  const set = {id, name: 'Set ' + id}, h = homePack('ptcg', set, card.image);
  if (!packEligible('ptcg', set)) { assert.equal(h, null, `Pokémon ${id} has no pack to open, so Home shows none`); continue; }
  const o = sealedPack('ptcg', set, card), want = safe(packArtUrl('ptcg', set));
  assert.equal(showsFirst(h), want, `Pokémon ${id}: Home shows the booster photo`); assert.equal(showsFirst(o), want, `Pokémon ${id}: so does the pack that opens`);
  assert.equal(one(h, cls('pack-tpl-art')).attrs.src, `./assets/packs/art/ptcg-${encodeURIComponent(id)}.webp`); assert.equal(one(o, cls('pack-tpl-art')).attrs.src, one(h, cls('pack-tpl-art')).attrs.src);
  assert(fs.existsSync(`assets/packs/art/ptcg-${id}.webp`), `Pokémon ${id}: the place holder's art ships`);
  assert.equal(h.attrs['data-tpl'], e.logo ? 'pack-tpl pack-has-logo' : 'pack-tpl'); assert.equal(o.attrs['data-tpl'], h.attrs['data-tpl']);
  if (e.logo) { assert.equal(one(h, cls('pack-tpl-logo')).attrs.src, e.logo); assert.equal(one(h, cls('pack-tpl-logo')).attrs.loading, 'lazy'); }
  ptcg++;
}
for (const [code, e] of Object.entries(PACK_ART)) {
  const set = {code, name: 'Set ' + code, set_type: 'expansion', digital: false, released_at: '2015-10-02'}, h = homePack('mtg', set), o = sealedPack('mtg', set, card);
  assert.equal(drawnFirst(h), false); assert.equal(drawnFirst(o), false, `Magic ${code}: the pack that opens does not start as the drawn wrapper`);
  if (realPhotoCode('mtg', set)) { // the opener wears the bundled photo as the 3D pack (Randall 15 and 16 Nov), Home shows that photo
    assert.equal(showsFirst(h), `./assets/packs/real/${code}.webp`, `Magic ${code} keeps its bundled photo on Home`); assert(!classesOf(o).includes('pack-wait'), `Magic ${code}: the 3D pack does not wait for a web photo`); mtgReal++;
  } else {
    const want = safe(packArtUrl('mtg', set));
    assert.equal(showsFirst(h), want, `Magic ${code}: Home shows the booster photo`); assert.equal(showsFirst(o), want, `Magic ${code}: so does the pack that opens`);
    assert.equal(one(o, cls('pack-tpl-art')).attrs.src, PACK_ART_BASE + e.art); assert.equal(o.attrs['data-tpl'], 'pack-tpl'); assert.equal(h.attrs['data-tpl'], 'pack-tpl'); mtgWeb.push(code);
  }
}
assert(ygo >= 196 && ptcg >= 100 && mtgReal >= 170, `sets checked: ${ygo} Yu-Gi-Oh!, ${ptcg} Pokémon, ${mtgReal} Magic with a bundled photo`);
assert.deepEqual(mtgWeb.sort(), ['bfz', 'dtk', 'mb1', 'ori', 'trk'], 'the Magic sets with drawn art and no bundled photo');
// A set with no drawn art and no bundled photo: the web photo, then the stand-ins.
const plain = homePack('mtg', {code: 'zzz', name: 'No Photo', set_type: 'expansion', digital: false, released_at: '2024-01-01'});
assert.deepEqual(classesOf(plain), ['today-pack']); assert(!one(plain, cls('today-pack-tpl')) && !('data-tpl' in plain.attrs)); assert.equal(showsFirst(plain), '/img/pack/mtg.jpg?code=zzz&name=No%20Photo');
// A bonus sheet's pack is its main set's pack (dailyDetails sets set.pack).
const bonus = homePack('mtg', {code: 'sta', name: 'Strixhaven Mystical Archive', set_type: 'masterpiece', digital: false, pack: {code: 'bfz', name: 'Battle for Zendikar', set_type: 'expansion', digital: false}});
assert.equal(showsFirst(bonus), '/img/pack/mtg.jpg?code=bfz&name=Battle%20for%20Zendikar'); assert.equal(one(bonus, cls('pack-tpl-art')).attrs.src, PACK_ART_BASE + PACK_ART.bfz.art); assert.equal(bonus.attrs['aria-label'], 'Open today’s Battle for Zendikar pack');
for (const f of ['assets/packs/pack-template.webp', 'assets/packs/pack-window.png']) assert(fs.existsSync(f), f + ' ships');

// 5. The styles: one pack at a time. The drawn wrapper is displayed only when its class is on the pack, in the opener and on
// Home, and a photo is out of sight until the picture in place is final (trimmed), so nothing else shows first.
const opener = read('pack-preview.js'), style = read('style.css'), sets = read('sets-ui.css'), play = read('play-menu.css'), app = read('app.js');
assert(sets.includes('.pack-wrapper:not(.pack-tpl) .pack-tpl-win,.pack-wrapper:not(.pack-tpl) .pack-wrap-art>.pack-tpl-frame,.pack-wrapper:not(.pack-tpl) .pack-tpl-sub{display:none}'), 'the opener: frame, window and set code only with the drawn wrapper');
assert(sets.includes('.pack-tpl .pack-wrap-art>img[data-pack-art]{display:none}') && sets.includes('.pack-wrapper.pack-tpl{aspect-ratio:2/3}'));
assert(style.includes('.today-pack.pack-tpl>.today-pack-wrap,.today-pack:not(.pack-tpl)>.today-pack-tpl{display:none}'), 'Home: the drawn one, or the photo');
assert(/\.today-pack\{[^}]*;width:64px;/.test(style) && style.includes('.today-pack{--today-pack-w:64px}') && style.includes('.today-pack.pack-tpl{aspect-ratio:2/3;border-radius:0;background:none}'));
assert(style.includes('.today-pack.pack-tpl .pack-wrap-brand{font-size:calc(var(--today-pack-w)*.053);'), 'the place holder\'s words are a share of the pack\'s width');
assert(sets.includes('.pack-wrap-art>img[data-pack-art]:not([data-shown]){visibility:hidden}') && style.includes('.today-pack>img[data-pack-art]:not([data-shown]){visibility:hidden}'), 'a photo is out of sight until it is final');
assert(app.includes("document.addEventListener('load',e=>{const t=e.target;if(!t?.matches?.('img[data-pack-art]'))return;if(!t.closest?.('.pack-generic,.pack-custom'))trimPackArt(t);if(!t.dataset.trimming)t.dataset.shown='1';},true);"), 'the page marks a pack photo final once no trimmed copy is on its way');
assert(opener.includes("img.dataset.trimming='1';") && opener.includes("o.toBlob(blob=>{delete img.dataset.trimming;if(!blob||!img.isConnected){img.dataset.shown='1';return;}"), 'trimPackArt says while a trimmed copy is on its way, and shows the photo as it is when none can be made');
assert(opener.includes("}catch{delete img.dataset.trimming;}"), 'a photo that cannot be trimmed is never left waiting for a copy that will not come');
// The opener keeps the pack's place empty until then (as the 3D pack's is), and cannot be torn open while it is empty.
assert(classesOf(opened).includes('pack-wait'), 'the Maximum Crisis pack waits for its photo');
assert(opener.includes('const waitPhoto=!!packPics.length&&!realPhotoCode(game,set);'), 'only a pack whose first picture is a web photo waits');
assert(sets.includes('.pack-wrapper.pack-wait .pack-wrap-art,.pack-wrapper.pack-wait .pack-crimp,.pack-wrapper.pack-wait .pack-sheen{visibility:hidden}'));
assert(opener.includes("img?.addEventListener('load',()=>{if(!img.dataset.trimming)show();});img?.addEventListener('error',show);setTimeout(show,2500);"), 'the wait ends with the final photo, with a failed one, or after 2.5 s');
assert(opener.includes("||dialog.querySelector('.pack-wrapper.pack-wait'))return;opening=true;"), 'no tearing open a pack that is not there yet');

// 6. Today's set goes by the set's own code. The exact inputs: Fiber Jar's and Dark Magician's printing lists as YGOPRODeck
// gives them (Dark Magician's cut after its first booster set). "DB" and "25TH" are not those sets' codes, so Home asked for a
// different pack than the one the set page opens.
const cardSets = {
  78706415: [{set_name: 'Dark Beginning 2', set_code: 'DB-EN95', set_rarity: 'Common'}, {set_name: 'Dark Beginning 2', set_code: 'DB2-EN166', set_rarity: 'Rare'}, {set_name: 'Legacy of Darkness', set_code: 'LOD-056', set_rarity: 'Ultra Rare'}, {set_name: 'Legacy of Darkness', set_code: 'LOD-EN056', set_rarity: 'Ultra Rare'}],
  46986414: [{set_name: '2016 Mega-Tins', set_code: 'CT13-EN003', set_rarity: 'Ultra Rare'}, {set_name: '2017 Mega-Tins', set_code: 'CT14-EN001', set_rarity: 'Secret Rare'}, {set_name: 'Battle of Chaos', set_code: '25TH-EN001', set_rarity: 'Ultra Rare'}],
};
const ygoCard = async url => { const id = new URL(url).searchParams.get('id'); return {data: [{id: +id, card_sets: cardSets[id]}]}; };
const jar = await dailyDetails('ygo', {id: '78706415', date: '2026-12-15'}, ygoCard);
assert.deepEqual(jar.set, {name: 'Dark Beginning 2', code: 'DB2', count: null, logo: ''}, 'Fiber Jar (DB-EN95) is in Dark Beginning 2, whose code is DB2');
assert.equal(packTemplateArt('ygo', {code: 'DB'}), null, 'the printing prefix "DB" names no pack');
const db2 = homePack('ygo', jar.set, jar.image);
assert.equal(showsFirst(db2), '/img/pack/ygo.jpg?code=db2&name=Dark%20Beginning%202', 'so Home asks for Dark Beginning 2\'s booster photo');
assert.equal(one(db2, cls('pack-tpl-art')).attrs.src, `https://images.ygoprodeck.com/images/cards_cropped/${YGO_PACK_ART.DB2.id}.jpg`, 'and keeps Dark Beginning 2\'s drawn wrapper behind it'); assert.equal(one(db2, cls('pack-tpl-sub')).kids[0].text, 'DB2');
const dm = await dailyDetails('ygo', {id: '46986414', date: '2026-12-15'}, ygoCard);
assert.deepEqual(dm.set, {name: 'Battle of Chaos', code: 'BACH', count: null, logo: ''}, 'Dark Magician (25TH-EN001) is in Battle of Chaos, whose code is BACH');
assert.equal(dm.printing, '25TH-EN001::Ultra Rare', 'the printing itself keeps its own number');
assert.equal(showsFirst(homePack('ygo', dm.set, dm.image)), '/img/pack/ygo.jpg?code=bach&name=Battle%20of%20Chaos');

// 7. The Play shop, shelf and Story tiles (Magic): a tile is the pack that opens. A set with a bundled photo shows it; any
// other set shows the web photo of its booster in the opener's own pack shape, then the drawn wrapper, then the tile's own.
const tile = html => one(tree(html), cls('pe-booster'));
const tileStage = t => { const classes = new Set(classesOf(t)); let web = !!one(t, cls('pe-booster-web')), tpl = !!one(t, cls('pe-booster-tpl'));
  const b = {classList: {add: (...c) => c.forEach(x => classes.add(x)), remove: (...c) => c.forEach(x => classes.delete(x))}, querySelector: q => q === '.pe-booster-tpl' && tpl ? {} : null};
  const el = part => ({closest: q => q === '.pe-booster' ? b : q === part ? {remove: () => { if (part === '.pe-booster-web') web = false; else tpl = false; }} : null});
  return {webFails: () => new Function(photoOf(t).attrs.onerror).call(el('.pe-booster-web')), artFails: () => new Function(one(t, cls('pack-tpl-art')).attrs.onerror).call(el('.pe-booster-tpl')),
    look: () => classes.has('pe-booster--real') ? 'bundled photo' : classes.has('pe-booster--web') && web ? 'web photo' : classes.has('pe-booster--tpl') && tpl ? 'drawn wrapper' : !classes.has('pe-booster--web') && !classes.has('pe-booster--tpl') ? 'own wrapper' : 'broken'}; };
for (const code of mtgWeb) {
  const set = {code, name: 'Set ' + code}, t = tile(boosterMarkup({code, name: set.name})), o = sealedPack('mtg', {...set, set_type: 'expansion', digital: false, released_at: '2015-10-02'}, card), drawn = packTemplateArt('mtg', {code});
  assert(classesOf(t).includes('pe-booster--web') && !classesOf(t).includes('pe-booster--tpl') && !classesOf(t).includes('pe-booster--real'), `${code} tile starts as the booster photo`);
  assert.equal(photoOf(t).attrs.src, showsFirst(o), `${code} tile shows the photo the opener shows`); assert.deepEqual(listOf(t), [showsFirst(o)]);
  assert(classesOf(one(t, cls('pe-booster-web')).kids[0]).includes('pack-wrap-art'), 'in the opener\'s own pack shape');
  const d = one(t, cls('pe-booster-tpl'));
  assert(classesOf(d).includes('pack-tpl'), 'the drawn wrapper waits behind it, with the opener\'s own styles');
  assert.equal(one(d, cls('pack-tpl-art')).attrs.src, drawn.art); assert.equal(one(d, cls('pack-tpl-art')).attrs.style, `--fx:${drawn.x}%;--fy:${drawn.y}%`); assert.equal(one(d, cls('pack-tpl-art')).attrs.loading, 'lazy');
  assert.equal(one(d, cls('pack-tpl-frame')).attrs.src, './assets/packs/pack-template.webp'); assert.equal(one(d, cls('pack-tpl-frame')).attrs.loading, 'lazy');
  assert.equal(one(one(d, cls('pack-wrap-brand')), tagIs('b')).kids[0].text, 'Set ' + code); assert(one(one(d, cls('pack-wrap-brand')), tagIs('svg')), 'mark over the name, as in the opener');
  const s = tileStage(t); assert.equal(s.look(), 'web photo'); s.webFails(); assert.equal(s.look(), 'drawn wrapper', `${code} tile: no photo, the drawn wrapper`); s.artFails(); assert.equal(s.look(), 'own wrapper', `${code} tile: no art either, the tile's own wrapper`);
}
assert.deepEqual(classesOf(tile(boosterMarkup({code: 'bfz', mini: true, collector: true}))), ['pe-booster', 'pe-booster--web', 'pe-booster--mini', 'pe-booster--collector'], 'the Story and collector tiles too');
const ravTile = tile(boosterMarkup({code: 'rav'}));
assert(classesOf(ravTile).includes('pe-booster--real') && !one(ravTile, cls('pe-booster-web')) && !one(ravTile, cls('pe-booster-tpl')), 'a set with a bundled photo keeps its photo');
const noTile = tile(boosterMarkup({code: 'zzz', name: 'No Photo'}));
assert.deepEqual(classesOf(noTile), ['pe-booster', 'pe-booster--web']); assert.equal(photoOf(noTile).attrs.src, '/img/pack/mtg.jpg?code=zzz&name=No%20Photo'); assert(!one(noTile, cls('pe-booster-tpl')));
{ const s = tileStage(noTile); s.webFails(); assert.equal(s.look(), 'own wrapper', 'a set with no photo and no drawn art keeps the tile\'s own wrapper'); }
assert(play.includes('.pe-booster:not(.pe-booster--web)>.pe-booster-web,.pe-booster:not(.pe-booster--tpl)>.pe-booster-tpl{display:none}'), 'one pack per tile');
assert(play.includes('.pe-booster--web>.pe-booster-band,') && play.includes('.pe-booster--tpl>.pe-booster-band,'), 'the tile\'s own wrapper steps aside for either');
assert(play.includes('.pe-booster-web{position:absolute;bottom:0;left:50%;height:100%;aspect-ratio:400/734;') && /\.pack-wrapper\{[^}]*aspect-ratio:400\/734/.test(sets), 'the tile\'s photo has the opener\'s own shape');
assert(play.includes('.pe-booster-tpl{position:absolute;left:0;right:0;bottom:0;aspect-ratio:2/3;container-type:inline-size;'), 'the drawn tile is 2:3 and its words scale with it');

// 8. One pack stays one pack inside the opener too.
// 8b. The torn pack (it stays while the cards fly out) is the sealed pack: it keeps every class that changes how the pack is
// drawn, and it takes the sealed pack's own pictures instead of copies. A copy loads again, and a trimmed web photo cannot (its
// address is released once shown): on the live site the torn pack of a web-photo set turned into its stand-in, and with the
// photo first it would turn into the drawn wrapper. A copied emblem went black for the same reason (its colours live in the
// sealed pack, which is hidden by then).
const look = JSON.parse(opener.match(/const PACK_LOOK=(\[[^\]]*\]);/)[1].replace(/'/g, '"'));
for (const c of ['pack-custom', 'pack-tpl', 'pack-has-logo', 'pack-has-sub', 'pack-photo', 'pack-generic']) assert(look.includes(c), `the torn pack keeps ${c}`);
assert(!look.includes('tearing') && !look.includes('pack-3d-wait') && !look.includes('pack-wait'), 'but not the passing states');
assert(opener.includes("ghost.className=['pack-wrapper','pack-ghost',...(p3d?['pack-3d']:[]),...PACK_LOOK.filter(c=>w.classList.contains(c))].join(' ');"), 'the torn pack copies the look');
assert(!opener.includes('w.cloneNode(true)'), 'the sealed pack is not copied whole any more');
assert(opener.includes("ghost=w.cloneNode(false);ghost.append(gbody);") && opener.includes("pics='.pack-wrap-art,.pack-photo-img'") && opener.includes("if(el.matches(pics)){let next=el.nextElementSibling;while(next?.matches(pics))next=next.nextElementSibling;moved.push([el,next]);gbody.append(el);}"), 'its pictures are the sealed pack\'s own, moved in');
assert(opener.includes("tornHome=()=>{tornHome=null;for(const [el,next] of moved)body.insertBefore(el,next?.parentNode===body?next:null);};"), 'and they go home, each to its own place');
assert((opener.match(/tornHome\?\.\(\)/g) || []).length === 3, 'when the torn pack leaves, when the screen turns, and before the next pack is sealed');
const {brandStaticMark} = await import('./brand.js');
const idsOf = svg => [...svg.matchAll(/\bid="([^"]+)"/g)].map(x => x[1]), first = brandStaticMark(), second = brandStaticMark();
assert(idsOf(first).length > 0 && idsOf(first).every(id => !idsOf(second).includes(id)), 'every emblem carries its own ids');
// 8c. A real-photo set whose 3D pack cannot run (no WebGL, or the model fails) shows that same photo flat, as Home and the
// tiles do; it used to fall to the drawn wrapper, a second pack for the same set.
assert(opener.includes("let p3d=null;{const flat=realPhotoCode(game,set),code=pack3dCode(game,set),w=dialog.querySelector('.pack-wrapper');"), 'a set with a bundled photo opens as that photo');
assert(opener.includes("if(flat&&w&&!(code&&globalThis.WebGLRenderingContext))photo2d(w,flat);"), 'no 3D: the flat photo');
assert(opener.includes("const back2d=()=>{p3d=null;w.classList.remove('pack-3d','pack-3d-wait');w.style.removeProperty('aspect-ratio');photo2d(w,code);};"), 'a 3D pack that fails or is lost: the flat photo');
assert(opener.includes("img.src=`./assets/packs/real/${code}.webp`;") && read('pack3d.js').includes("loadImage(`./assets/packs/real/${code}.webp`)"), 'the same file the 3D pack wears');
// 8d. A set with no pack picture at all (The Big Score, The List…: the live pack photo route has none for 23 Magic sets) shows
// a stand-in built from a card. Home builds it from the Card of the Day, so today's pack does too (it took the pack's first
// card, a different picture). The exact input: Ancient Cornucopia in The Big Score.
assert(opener.includes("const fallback=setArtworkSources(game,{...set,image:''},standIn||featured||picks[0]),"), 'today\'s pack falls back to the Card of the Day');
assert(app.includes("const dayCard=want?.game===game?cards.find(c=>String(c.id)===String(want.id))||(game==='mtg'?cards.find(c=>c.name===want.name)||want.card||null:null):null;") && app.includes('const found=firstToday?dayCard:null,') && app.includes('openPackPreview({game,set,cards,featured,standIn:dayCard,booster,'), 'the Card of the Day is handed to the opener on every opening of today\'s pack');
const big = {code: 'big', name: 'The Big Score', set_type: 'expansion', digital: false, released_at: '2024-04-19'};
const cornucopia = {id: 'f977975d-0439-4731-b129-270cc4cdbb23', name: 'Ancient Cornucopia', image_uris: {normal: 'https://cards.scryfall.io/normal/front/f/9/f977975d-0439-4731-b129-270cc4cdbb23.jpg'}};
const homeBig = listOf(homePack('mtg', big, cornucopia.image_uris.normal)), openerBig = listOf(sealedPack('mtg', big, cornucopia));
assert.deepEqual(homeBig.map(u => u.replace(/^\//, '')), openerBig.map(u => safe(setImageUrl(u)).replace(/^\//, '')), 'Home and today\'s pack try the same pictures in the same order, ending with the Card of the Day');
assert.deepEqual(openerBig, [packArtUrl('mtg', big), ...setArtworkSources('mtg', big, cornucopia)], 'the opener\'s list is the pack pictures, then the stand-ins');
assert.deepEqual(packArtSources('mtg', big, packArtUrl('mtg', big)), [packArtUrl('mtg', big)]); assert.equal(homeBig.at(-1), cornucopia.image_uris.normal);
// On a later opening the same day the pack holds other cards; its stand-in is still the Card of the Day, as on Home.
{ const other = {id: 'a33703bb-51c0-4d57-9d06-1148507ddc4f', name: "Collector's Cage", image_uris: {normal: 'https://cards.scryfall.io/normal/front/a/3/a33703bb-51c0-4d57-9d06-1148507ddc4f.jpg'}};
  assert.equal(listOf(sealedPack('mtg', big, other, {standIn: cornucopia})).at(-1), cornucopia.image_uris.normal, 'a later opening keeps the Card of the Day');
  assert.equal(listOf(sealedPack('mtg', big, other)).at(-1), other.image_uris.normal, 'any other pack ends with its own first card'); }
// The exact inputs of the browser check with every pack picture blocked (15 Dec): Dawn of Majesty and Base Set. Home showed
// the Card of the Day and the opener the set's own picture (a set image, a cropped logo). The set page's set carries that
// picture (image); Home's set does not. Both now end with the card and neither lists the set's own art.
for (const [game, homeSet, pageImage, card] of [
  ['ygo', {name: 'Dawn of Majesty', code: 'DAMA', count: null, logo: ''}, 'https://images.ygoprodeck.com/images/sets/DAMA.jpg', {id: '44508094', name: 'Stardust Dragon', image: 'img/ygo/44508094.jpg'}],
  ['ptcg', {id: 'base1', name: 'Base Set', count: 102, logo: 'https://assets.tcgdex.net/en/base/base1/logo.webp'}, 'https://assets.tcgdex.net/en/base/base1/logo.webp', {id: 'base1-4', name: 'Charizard', image: 'https://assets.tcgdex.net/en/base/base1/4/high.webp'}]]) {
  const norm = l => l.map(u => safe(setImageUrl(u)).replace(/^\//, ''));
  const h = listOf(homePack(game, homeSet, card.image)), o = listOf(sealedPack(game, {...homeSet, image: pageImage}, card));
  assert.deepEqual(norm(o), norm(h), `${homeSet.name}: Home and the opener try the same pictures in the same order`);
  assert(!o.includes(pageImage), `${homeSet.name}: the set's own art is not a stand-in for its pack`);
  assert.equal(norm(o).at(-1), norm([card.image])[0], `${homeSet.name}: the stand-in is the card`);
}
console.log(`PASS: one pack, one picture, the real booster first (${ygo} Yu-Gi-Oh!, ${ptcg} Pokémon and ${mtgWeb.length} Magic sets with a web photo before their drawn wrapper; ${mtgReal} Magic bundled photos).`);
