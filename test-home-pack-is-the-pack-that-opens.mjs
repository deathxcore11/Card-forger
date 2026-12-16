// Randall 15 Dec 2026 (web 4.3.241): Yu-Gi-Oh! Home showed the Card of the Day "Set Rotation" beside a small web photo of the
// Maximum Crisis booster, and tapping it opened a different pack: the drawn wrapper with Supreme King Z-ARC's art, "Maximum
// Crisis" and "MACR". "Two diff packs", and "its the whole thing … not just one set": the same split held for every Yu-Gi-Oh!
// and Pokémon set with drawn-pack art and for the Magic sets that have no real wrapper photo. Home wears the pack that opens.
// The exact input: the set dailyDetails returns for Set Rotation (73468603), and that card's picture.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const {todayPackMarkup, dailyDetails} = await import('./home-today.js');
const {boosterMarkup} = await import('./play-econ-ui.js');
const {packArtUrl} = await import('./pack-preview.js');
const {packTemplateArt} = await import('./pack-wrappers.js');
const {realPhotoCode} = await import('./pack3d.js');
const {packEligible} = await import('./set-experience.js');
const {PACK_ART, PACK_ART_BASE, PTCG_PACK_ART, YGO_PACK_ART} = await import('./pack-art-data.js');
// The app's own reader of the site's markup (read only): it takes Home's pack label and pictures from this same markup.
const {tree, one, all, cls, tagIs} = await import('./android-app/native/scripts/site-json.mjs');
const read = f => fs.readFileSync(new URL('./' + f, import.meta.url), 'utf8');
const pack = html => one(tree(html), cls('today-pack'));
const classesOf = n => (n.attrs.class || '').split(/\s+/);
const sourcesOf = n => JSON.parse(one(n, tagIs('img')).attrs['data-sources']);
const {safeHref: safe} = await import('./ui.js');

// 1. The exact input.
const macr = todayPackMarkup('ygo', {name: 'Maximum Crisis', code: 'MACR', count: null, logo: ''}, {cardImage: 'img/ygo/73468603.jpg'});
const opens = packTemplateArt('ygo', {name: 'Maximum Crisis', code: 'MACR'});
assert.deepEqual({art: opens.art, sub: opens.sub, card: opens.card}, {art: 'https://images.ygoprodeck.com/images/cards_cropped/13331639.jpg', sub: 'MACR', card: 'Supreme King Z-ARC'}, 'the pack that opens for Maximum Crisis');
const m = pack(macr);
assert.deepEqual(classesOf(m), ['today-pack', 'pack-tpl', 'pack-has-sub'], 'Home\'s Maximum Crisis pack is the drawn wrapper, with its set code');
const art = one(m, cls('pack-tpl-art')), frame = one(m, cls('pack-tpl-frame')), brand = one(m, cls('pack-wrap-brand'));
assert.equal(art.attrs.src, opens.art, 'Home shows the same art the opener shows (Supreme King Z-ARC), not the web photo');
assert.equal(art.attrs.style, `--fx:${opens.x}%;--fy:${opens.y}%`, 'cropped at the same point');
assert.equal(frame.attrs.src, './assets/packs/pack-template.webp', 'inside the same wrapper');
assert.equal(one(brand, tagIs('b')).kids[0].text, 'Maximum Crisis');
assert.equal(one(brand, cls('pack-tpl-sub')).kids[0].text, 'MACR');
assert(classesOf(one(m, cls('today-pack-tpl'))).includes('pack-wrap-art'), 'the drawn parts carry the opener\'s own classes, so they share its styles');
// The web photo stays as the fallback, hidden, exactly as in the opener; if the art cannot load it takes over.
const photo = one(m, tagIs('img'));
assert('data-pack-art' in photo.attrs && 'hidden' in photo.attrs, 'the web photo is in the markup but hidden');
assert.equal(photo.attrs.src, '/img/pack/ygo.jpg?code=macr&name=Maximum%20Crisis');
assert.match(art.attrs.onerror, /classList\.remove\('pack-tpl','pack-has-logo','pack-has-sub'\)[\s\S]*img\[data-pack-art\][\s\S]*hidden=false/, 'a failed art picture hands over to the web photo');
// 2. What the app reads from this markup is unchanged: the label and the FIRST picture's list.
assert.equal(m.attrs['aria-label'], 'Open today’s Maximum Crisis pack');
assert.deepEqual(sourcesOf(m), ['/img/pack/ygo.jpg?code=macr&name=Maximum%20Crisis', '/img/ygo/73468603.jpg'], 'the first img still carries the web pictures (the app\'s Home reads them)');
assert.equal(all(m, tagIs('img'))[0], photo, 'the photo img stays first: the drawn wrapper\'s pictures come after it');

// 3. The whole thing: every set with drawn-pack art, in all three games.
let ygo = 0, ptcg = 0, mtgDrawn = [], mtgReal = 0;
for (const [code, e] of Object.entries(YGO_PACK_ART)) {
  const n = pack(todayPackMarkup('ygo', {name: 'Maximum Crisis', code}));
  assert(classesOf(n).includes('pack-tpl') && classesOf(n).includes('pack-has-sub'), `Yu-Gi-Oh! ${code}`);
  assert.equal(one(n, cls('pack-tpl-art')).attrs.src, `https://images.ygoprodeck.com/images/cards_cropped/${e.id}.jpg`, `Yu-Gi-Oh! ${code} art`);
  assert.equal(one(n, cls('pack-tpl-sub')).kids[0].text, code);
  ygo++;
}
for (const [id, e] of Object.entries(PTCG_PACK_ART)) {
  const set = {id, name: 'Set ' + id}, html = todayPackMarkup('ptcg', set);
  if (!packEligible('ptcg', set)) { assert.equal(html, '', `Pokémon ${id} has no pack to open, so Home shows none`); continue; }
  const n = pack(html);
  assert(classesOf(n).includes('pack-tpl'), `Pokémon ${id}`);
  assert.equal(one(n, cls('pack-tpl-art')).attrs.src, `./assets/packs/art/ptcg-${encodeURIComponent(id)}.webp`, `Pokémon ${id} art`);
  assert(fs.existsSync(`assets/packs/art/ptcg-${id}.webp`), `Pokémon ${id} art ships`);
  assert.equal(classesOf(n).includes('pack-has-logo'), !!e.logo, `Pokémon ${id} logo`);
  if (e.logo) assert.equal(one(n, cls('pack-tpl-logo')).attrs.src, e.logo);
  ptcg++;
}
for (const [code, e] of Object.entries(PACK_ART)) {
  const set = {code, name: 'Set ' + code, set_type: 'expansion', digital: false, released_at: '2015-10-02'}, n = pack(todayPackMarkup('mtg', set));
  if (realPhotoCode('mtg', set)) { // the opener wears the real photo, so does Home (Randall 16 Nov)
    assert(!classesOf(n).includes('pack-tpl') && !one(n, cls('today-pack-tpl')), `Magic ${code} keeps its real photo`);
    assert.equal(one(n, tagIs('img')).attrs.src, `./assets/packs/real/${code}.webp`); assert(!('hidden' in one(n, tagIs('img')).attrs)); mtgReal++;
  } else {
    assert(classesOf(n).includes('pack-tpl') && !classesOf(n).includes('pack-has-sub') && !classesOf(n).includes('pack-has-logo'), `Magic ${code} is the drawn wrapper`);
    assert.equal(one(n, cls('pack-tpl-art')).attrs.src, PACK_ART_BASE + e.art, `Magic ${code} art`);
    assert(one(one(n, cls('pack-wrap-brand')), tagIs('svg')), 'with the mark over its name, as in the opener'); mtgDrawn.push(code);
  }
}
assert(ygo >= 196 && ptcg >= 100 && mtgReal >= 170, `sets checked: ${ygo} Yu-Gi-Oh!, ${ptcg} Pokémon, ${mtgReal} Magic with a photo`);
assert.deepEqual(mtgDrawn.sort(), ['bfz', 'dtk', 'mb1', 'ori', 'trk'], 'the Magic sets with drawn art and no real photo');
// A set with neither keeps the web pictures, showing.
const plain = pack(todayPackMarkup('mtg', {code: 'zzz', name: 'No Photo', set_type: 'expansion', digital: false, released_at: '2024-01-01'}));
assert.deepEqual(classesOf(plain), ['today-pack']); assert(!one(plain, cls('today-pack-tpl')) && !('hidden' in one(plain, tagIs('img')).attrs));
// A bonus sheet's pack is its main set's pack (dailyDetails sets set.pack).
const bonus = pack(todayPackMarkup('mtg', {code: 'sta', name: 'Strixhaven Mystical Archive', set_type: 'masterpiece', digital: false, pack: {code: 'bfz', name: 'Battle for Zendikar', set_type: 'expansion', digital: false}}));
assert.equal(one(bonus, cls('pack-tpl-art')).attrs.src, PACK_ART_BASE + PACK_ART.bfz.art); assert.equal(one(one(bonus, cls('pack-wrap-brand')), tagIs('b')).kids[0].text, 'Battle for Zendikar');

// 4. The opener still chooses the way this test assumes. If one of these moves, Home's choice must move with it.
const opener = read('pack-preview.js');
assert(opener.includes('const tplArt=packTemplateArt(game,set);'), 'the opener takes its drawn wrapper from packTemplateArt');
assert(opener.includes("${tplArt?' pack-tpl':''}${tplArt?.logo?' pack-has-logo':''}${tplArt?.sub?' pack-has-sub':''}"), 'and marks it with the same three classes');
assert(opener.includes("let p3d=null;{const flat=realPhotoCode(game,set),code=pack3dCode(game,set),w=dialog.querySelector('.pack-wrapper');"), 'a set with a real photo opens as that photo');
assert(opener.includes('<img class="pack-tpl-frame" src="./assets/packs/pack-template.webp"') && opener.includes('<b>${esc(set.name)}</b>${tplArt?.sub?`<small class="pack-tpl-sub">${esc(tplArt.sub)}</small>`:\'\'}'), 'the opener\'s wrapper and words');
for (const f of ['assets/packs/pack-template.webp', 'assets/packs/pack-window.png']) assert(fs.existsSync(f), f + ' ships');
// 5. The styles that size it on Home.
const style = read('style.css'), sets = read('sets-ui.css');
assert(/\.today-pack\{[^}]*;width:64px;/.test(style) && style.includes('.today-pack{--today-pack-w:64px}'), 'the pack is 64px wide and its words scale from that');
assert(/@media\(min-width:900px\)\{[^\n]*\.today-pack\{width:76px\}/.test(style) && style.includes('@media(min-width:900px){.today-pack{--today-pack-w:76px}}'), '76px from 900px, and the words follow');
assert(style.includes('.today-pack.pack-tpl{aspect-ratio:2/3;border-radius:0;background:none}'), 'the drawn wrapper is 2:3, like the opener\'s');
assert(sets.includes('.pack-wrapper.pack-tpl{aspect-ratio:2/3}'));
assert(style.includes('.today-pack.pack-tpl>.today-pack-wrap,.today-pack:not(.pack-tpl)>.today-pack-tpl{display:none}'), 'one pack at a time: the drawn one, or the photo');
assert(style.includes('.today-pack.pack-tpl .pack-wrap-brand{font-size:calc(var(--today-pack-w)*.053);'), 'words on the band are a share of the pack\'s width');

// 6. Today's set goes by the set's own code. The exact inputs: Fiber Jar's and Dark Magician's printing lists as YGOPRODeck
// gives them (Dark Magician's cut after its first booster set). "DB" and "25TH" are not those sets' codes, so Home asked for a
// different pack than the one the set page opens (Dark Beginning 2 would even lose its drawn pack).
const cardSets = {
  78706415: [{set_name: 'Dark Beginning 2', set_code: 'DB-EN95', set_rarity: 'Common'}, {set_name: 'Dark Beginning 2', set_code: 'DB2-EN166', set_rarity: 'Rare'}, {set_name: 'Legacy of Darkness', set_code: 'LOD-056', set_rarity: 'Ultra Rare'}, {set_name: 'Legacy of Darkness', set_code: 'LOD-EN056', set_rarity: 'Ultra Rare'}, {set_name: "Legendary Collection 4: Joey's World Mega Pack", set_code: 'LCJW-EN033', set_rarity: 'Common'}],
  46986414: [{set_name: '2016 Mega-Tins', set_code: 'CT13-EN003', set_rarity: 'Ultra Rare'}, {set_name: '2017 Mega-Tins', set_code: 'CT14-EN001', set_rarity: 'Secret Rare'}, {set_name: 'Battle of Chaos', set_code: '25TH-EN001', set_rarity: 'Ultra Rare'}],
};
const ygoCard = async url => { const id = new URL(url).searchParams.get('id'); return {data: [{id: +id, card_sets: cardSets[id]}]}; };
const jar = await dailyDetails('ygo', {id: '78706415', date: '2026-12-15'}, ygoCard);
assert.deepEqual(jar.set, {name: 'Dark Beginning 2', code: 'DB2', count: null, logo: ''}, 'Fiber Jar (DB-EN95) is in Dark Beginning 2, whose code is DB2');
assert.equal(packTemplateArt('ygo', {code: 'DB'}), null, 'the printing prefix "DB" names no pack');
const db2 = pack(todayPackMarkup('ygo', jar.set, {cardImage: jar.image}));
assert.equal(one(db2, cls('pack-tpl-art')).attrs.src, `https://images.ygoprodeck.com/images/cards_cropped/${YGO_PACK_ART.DB2.id}.jpg`, 'so Home wears Dark Beginning 2\'s drawn pack');
assert.equal(one(db2, cls('pack-tpl-sub')).kids[0].text, 'DB2');
const dm = await dailyDetails('ygo', {id: '46986414', date: '2026-12-15'}, ygoCard);
assert.deepEqual(dm.set, {name: 'Battle of Chaos', code: 'BACH', count: null, logo: ''}, 'Dark Magician (25TH-EN001) is in Battle of Chaos, whose code is BACH');
assert.equal(dm.printing, '25TH-EN001::Ultra Rare', 'the printing itself keeps its own number');
const bach = pack(todayPackMarkup('ygo', dm.set, {cardImage: dm.image}));
assert.equal(sourcesOf(bach)[0], '/img/pack/ygo.jpg?code=bach&name=Battle%20of%20Chaos'); assert.equal(sourcesOf(bach)[0], safe(packArtUrl('ygo', {name: 'Battle of Chaos', code: 'BACH'})), 'the same photo the opener asks for');

// 7. The Play shop, shelf and Story tiles (Magic): a set with no real photo opens as the drawn wrapper, so its tile is that wrapper.
const tile = html => one(tree(html), cls('pe-booster'));
for (const code of mtgDrawn) {
  const opensAs = packTemplateArt('mtg', {code}), t = tile(boosterMarkup({code, name: 'Set ' + code}));
  assert(classesOf(t).includes('pe-booster--tpl') && !classesOf(t).includes('pe-booster--real'), `${code} tile is the drawn wrapper`);
  const d = one(t, cls('pe-booster-tpl'));
  assert(classesOf(d).includes('pack-tpl'), 'drawn with the opener\'s own styles');
  assert.equal(one(d, cls('pack-tpl-art')).attrs.src, opensAs.art, `${code} tile art is the art that opens`);
  assert.equal(one(d, cls('pack-tpl-art')).attrs.style, `--fx:${opensAs.x}%;--fy:${opensAs.y}%`);
  assert.equal(one(d, cls('pack-tpl-frame')).attrs.src, './assets/packs/pack-template.webp');
  assert.equal(one(one(d, cls('pack-wrap-brand')), tagIs('b')).kids[0].text, 'Set ' + code); assert(one(one(d, cls('pack-wrap-brand')), tagIs('svg')), 'mark over the name, as in the opener');
  assert.match(one(d, cls('pack-tpl-art')).attrs.onerror, /classList\.remove\('pe-booster--tpl'\)[\s\S]*\.pe-booster-tpl'\)\?\.remove\(\)/, 'a failed art picture gives the tile its own wrapper back');
}
assert.deepEqual(classesOf(tile(boosterMarkup({code: 'bfz', mini: true, collector: true}))), ['pe-booster', 'pe-booster--tpl', 'pe-booster--mini', 'pe-booster--collector'], 'the Story and collector tiles too');
const ravTile = tile(boosterMarkup({code: 'rav'}));
assert(classesOf(ravTile).includes('pe-booster--real') && !classesOf(ravTile).includes('pe-booster--tpl') && !one(ravTile, cls('pe-booster-tpl')), 'a set with a real photo keeps its photo');
const noTile = tile(boosterMarkup({code: 'zzz'}));
assert.deepEqual(classesOf(noTile), ['pe-booster']); assert(!one(noTile, cls('pe-booster-tpl')), 'a set with neither keeps the tile\'s own wrapper');
const play = read('play-menu.css');
assert(play.includes('.pe-booster--tpl::before,.pe-booster--tpl::after,.pe-booster--tpl>.pe-booster-art,.pe-booster--tpl>.pe-booster-band,.pe-booster--tpl>.pe-booster-sheen{display:none}'), 'one pack per tile: the tile\'s own wrapper steps aside');
assert(play.includes('.pe-booster-tpl{position:absolute;left:0;right:0;bottom:0;aspect-ratio:2/3;container-type:inline-size;'), 'the drawn tile is 2:3 and its words scale with it');

// 8. One pack stays one pack inside the opener too.
// 8a. A drawn pack whose art cannot load: Home and the opener both end as the plain web photo (the opener used to keep the
// silver frame over the photo with an empty name band). The handlers themselves are run here.
const fake = (classes, photoImg) => { const set = new Set(classes); return {set, classList: {remove: (...c) => c.forEach(x => set.delete(x)), add: (...c) => c.forEach(x => set.add(x))}, querySelector: q => q === 'img[data-pack-art]' ? photoImg : null}; };
const fail = (handler, sel, w) => new Function(handler).call({closest: q => q === sel ? w : null});
const openerArtError = opener.match(/<img class="pack-tpl-art"[^>]*onerror="([^"]*)"/)[1];
for (const [handler, sel, base] of [[art.attrs.onerror, '.today-pack', 'today-pack'], [openerArtError, '.pack-wrapper', 'pack-wrapper']]) {
  const img = {hidden: true}, w = fake([base, 'pack-tpl', 'pack-has-logo', 'pack-has-sub'], img);
  fail(handler, sel, w);
  assert.deepEqual([...w.set], [base], `${base}: the drawn pack's classes all leave with its art`); assert.equal(img.hidden, false, `${base}: and the web photo shows`);
}
const bare = fake(['pack-wrapper', 'pack-tpl'], null); fail(openerArtError, '.pack-wrapper', bare);
assert.deepEqual([...bare.set], ['pack-wrapper', 'pack-generic'], 'with no web photo at all the opener shows the mark and the name');
assert(sets.includes('.pack-wrapper:not(.pack-tpl) .pack-tpl-win,.pack-wrapper:not(.pack-tpl) .pack-wrap-art>.pack-tpl-frame,.pack-wrapper:not(.pack-tpl) .pack-tpl-sub{display:none}'), 'the frame, the window and the set code leave with the art');
// 8b. The torn pack (it stays while the cards fly out) keeps the sealed pack's look: every class that changes how the pack is
// drawn is copied. It used to keep only the flat photo's, so a drawn pack grew a brand mark and lost its logo on the tap.
const look = JSON.parse(opener.match(/const PACK_LOOK=(\[[^\]]*\]);/)[1].replace(/'/g, '"'));
const wrapperClasses = [...opener.match(/<button class="pack-wrapper([^"]*)" data-pack="open"/)[1].matchAll(/' (pack-[a-z-]+)'/g)].map(x => x[1]);
assert.deepEqual(wrapperClasses, ['pack-custom', 'pack-tpl', 'pack-has-logo', 'pack-has-sub'], 'the classes the sealed pack is built with');
for (const c of [...wrapperClasses, 'pack-photo', 'pack-generic']) assert(look.includes(c), `the torn pack keeps ${c}`);
assert(opener.includes("ghost.className=['pack-wrapper','pack-ghost',...(p3d?['pack-3d']:[]),...PACK_LOOK.filter(c=>w.classList.contains(c))].join(' ');"), 'the torn pack copies the look');
assert(!look.includes('tearing') && !look.includes('pack-3d-wait'), 'but not the passing states');
// Its emblem is drawn anew: a copied emblem points at the sealed pack's colours (ids), and those stop painting once the sealed
// pack is hidden, so the mark on the torn pack went black.
const {brandStaticMark} = await import('./brand.js');
const idsOf = svg => [...svg.matchAll(/\bid="([^"]+)"/g)].map(x => x[1]), first = brandStaticMark(), second = brandStaticMark();
assert(idsOf(first).length > 0 && idsOf(first).every(id => !idsOf(second).includes(id)), 'every emblem carries its own ids');
assert(opener.includes("for(const mark of ghost.querySelectorAll('.pack-wrap-brand>svg'))mark.outerHTML=brandStaticMark();"), 'the torn pack\'s emblem is its own');
// 8c. A real-photo set whose 3D pack cannot run (no WebGL, or the model fails) shows that same photo flat, as Home and the
// tiles do; it used to fall to the drawn wrapper, a second pack for the same set.
assert(opener.includes("if(flat&&w&&!(code&&globalThis.WebGLRenderingContext))photo2d(w,flat);"), 'no 3D: the flat photo');
assert(opener.includes("const back2d=()=>{p3d=null;w.classList.remove('pack-3d','pack-3d-wait');w.style.removeProperty('aspect-ratio');photo2d(w,code);};"), 'a 3D pack that fails or is lost: the flat photo');
assert(opener.includes("img.src=`./assets/packs/real/${code}.webp`;") && read('pack3d.js').includes("loadImage(`./assets/packs/real/${code}.webp`)"), 'the same file the 3D pack wears');
// 8d. A set with no pack picture at all (The Big Score, The List…: the live pack photo route has none for 23 Magic sets) shows
// a stand-in built from a card. Home builds it from the Card of the Day, so today's pack does too (it took the pack's first
// card, a different picture). The exact input: Ancient Cornucopia in The Big Score.
assert(opener.includes('const fallback=setArtworkSources(game,set,featured||picks[0]),'), 'today\'s pack falls back to the Card of the Day');
const {setArtworkSources, setImageUrl} = await import('./set-experience.js');
const big = {code: 'big', name: 'The Big Score', set_type: 'expansion', digital: false, released_at: '2024-04-19'};
const cornucopia = {id: 'f977975d-0439-4731-b129-270cc4cdbb23', name: 'Ancient Cornucopia', image_uris: {normal: 'https://cards.scryfall.io/normal/front/f/9/f977975d-0439-4731-b129-270cc4cdbb23.jpg'}};
const homeBig = sourcesOf(pack(todayPackMarkup('mtg', big, {cardImage: cornucopia.image_uris.normal})));
const openerBig = [packArtUrl('mtg', big), ...setArtworkSources('mtg', big, cornucopia)].map(u => safe(setImageUrl(u)));
assert.deepEqual(homeBig.map(u => u.replace(/^\//, '')), openerBig.map(u => u.replace(/^\//, '')), 'Home and today\'s pack try the same pictures in the same order, ending with the Card of the Day');
assert.equal(homeBig.at(-1), cornucopia.image_uris.normal);
console.log(`PASS: Home's daily pack is the pack that opens (${ygo} Yu-Gi-Oh!, ${ptcg} Pokémon and ${mtgDrawn.length} Magic drawn packs; ${mtgReal} Magic real photos).`);
