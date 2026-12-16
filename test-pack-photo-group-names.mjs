// 15 Dec 2026 (web 4.3.241), found while repairing Randall's "two diff packs" report (the real booster photo is the good one):
// nine Pokémon sets had no real booster photo at all, on Home, in the opener and on the tiles. The server looks a set up on
// TCGplayer by the site's own set name and found no group for them, because TCGplayer writes "and" for "&" ("Diamond and
// Pearl"), drops accents ("Pokemon GO"), and names an era's first set after the era ("XY Base Set", "SM Base Set", "SWSH01:
// Sword & Shield Base Set", "SV01: Scarlet & Violet Base Set"; the other way round for "Expedition"). With no group there is
// no photo, so those sets showed the drawn stand-in pack although a photo of the real booster exists.
// The exact inputs: the nine sets as the site names them, the address the site really asks for (packArtUrl), and TCGplayer's
// own rows as tcgcsv served them on 15 Dec 2026: the groups below, and every product of the nine groups with "Booster" in
// its name. No row here is made up; the rows are data.
import assert from 'node:assert/strict';
const {selectPackGroup, packArtwork} = await import('./set-art.js');
const {packArtUrl} = await import('./pack-preview.js');

// TCGplayer groups (category 3, Pokémon): [groupId, name, abbreviation]. The nine, and the rows a careless match could take.
const GROUPS = [
  [24451, 'ME: Mega Evolution Promo', 'MEP'], [24380, 'ME01: Mega Evolution', 'MEG'], [24461, 'MEE: Mega Evolution Energies', 'MEE'],
  [23237, 'SV: Scarlet & Violet 151', 'MEW'], [22872, 'SV: Scarlet & Violet Promo Cards', 'SVP'], [22873, 'SV01: Scarlet & Violet Base Set', 'SVI'],
  [24382, 'SVE: Scarlet & Violet Energies', 'SVE'], [3064, 'Pokemon GO', 'PGO'], [2848, 'SWSH07: Evolving Skies', 'EVS'],
  [2585, 'SWSH01: Sword & Shield Base Set', 'SSH'], [2545, 'SWSH: Sword & Shield Promo Cards', 'SWSD'], [1919, 'SM - Guardians Rising', 'SM02'],
  [1863, 'SM Base Set', 'SM01'], [1861, 'SM Promos', 'SMP'], [1464, 'XY - Flashfire', 'FLF'], [1387, 'XY Base Set', 'XY'], [1451, 'XY Promos', 'PR'],
  [1728, 'Generations', 'GEN'], [1729, 'Generations: Radiant Collection', 'GEN'], [1400, 'Black and White', 'BLW'], [1407, 'Black and White Promos', 'PR'],
  [1430, 'Diamond and Pearl', 'DP'], [1421, 'Diamond and Pearl Promos', 'PR'], [1392, 'EX Sandstorm', 'SS'], [1393, 'EX Ruby and Sapphire', 'RS'],
  [1375, 'Expedition', 'EX'], [1441, 'Gym Heroes', 'G1'], [605, 'Base Set 2', 'BS2'], [604, 'Base Set', 'BS'], [1663, 'Base Set (Shadowless)', 'BSS'],
].map(([groupId, name, abbreviation]) => ({groupId, name, abbreviation}));
// TCGplayer products of the nine groups whose name holds "Booster": [groupId, productId, name].
const PRODUCTS = [
  [1375, 138151, 'Expedition Booster Pack'],
  [1393, 98558, 'Ruby and Sapphire Booster Pack'], [1393, 98559, 'Ruby and Sapphire Booster Box'],
  [1430, 98524, 'Diamond and Pearl Booster Box'], [1430, 98525, 'Diamond and Pearl Booster Pack'],
  [1400, 98552, 'Black and White Booster Box'], [1400, 98553, 'Black and White Booster Pack'], [1400, 280521, 'Code Card - Black and White Booster Pack'],
  [1400, 454432, 'Black & White 3 Pack Booster Blister Special Edition [Wigglytuff]'],
  [1387, 91601, 'XY Booster Box'], [1387, 91602, 'XY Booster Pack'], [1387, 276589, 'XY Sleeved Booster Pack Art Bundle [Set of 4]'],
  [1387, 280504, 'Code Card - XY Booster Pack'], [1387, 562107, 'XY Base Set Sleeved Booster Pack'],
  [1863, 126048, 'Sun & Moon Booster Box'], [1863, 129385, 'Sun & Moon Booster Pack'], [1863, 256470, 'Code Card - Sun and Moon Booster Pack'],
  [1863, 267036, 'Sun & Moon Booster Pack Art Bundle [Set of 5]'], [1863, 276574, 'Sun & Moon Sleeved Booster Pack Art Bundle [Set of 5]'],
  [2585, 206027, 'Sword & Shield Booster Box'], [2585, 206028, 'Sword & Shield Booster Pack'], [2585, 256471, 'Code Card - Sword & Shield Booster Pack'],
  [2585, 263544, 'Sword and Shield Base Set Sleeved Booster Pack'], [2585, 265314, 'Sword and Shield Base Set Booster Pack Art Bundle [Set of 4]'],
  [2585, 487795, 'Sword And Shield Base Set Sleeved Booster Pack Art Bundle [Set of 4]'], [2585, 530142, 'Sword & Shield Booster Box Case'],
  [3064, 274421, 'Pokemon GO Booster Pack'], [3064, 277884, 'Code Card - Pokemon Go Booster Pack'],
  [22873, 476451, 'Scarlet & Violet Booster Pack'], [22873, 476452, 'Scarlet & Violet Booster Box'], [22873, 476453, 'Scarlet & Violet Booster Box Case'],
  [22873, 478258, 'Scarlet & Violet Booster Bundle'], [22873, 478273, 'Scarlet & Violet Sleeved Booster Pack'],
  [22873, 478274, 'Scarlet & Violet Sleeved Booster Pack Art Bundle [Set of 4]'], [22873, 478275, 'Scarlet & Violet Sleeved Booster Pack Bundle [Set of 8]'],
  [22873, 478759, 'Scarlet & Violet Booster Pack Art Bundle [Set of 4]'], [22873, 489924, 'Code Card - Scarlet & Violet Booster Pack'],
  [22873, 600076, 'Scarlet & Violet Sleeved Booster Case'], [22873, 649407, 'Scarlet & Violet Half Booster Box'],
].map(([groupId, productId, name]) => ({groupId, productId, name, imageUrl: `https://tcgplayer-cdn.tcgplayer.com/product/${productId}_200w.jpg`}));

// What the server is asked: the worker reads code and name from the address the site builds for the set.
const asked = (id, name) => {
  const u = new URL(packArtUrl('ptcg', {id, name}), 'https://cardstashy.com');
  assert.equal(u.pathname, '/img/pack/ptcg.jpg');
  return {code: u.searchParams.get('code') || '', name: u.searchParams.get('name') || ''};
};
const group = (id, name) => selectPackGroup(GROUPS, asked(id, name), 'ptcg');

// 1. The nine: [the site's set id, the site's set name, TCGplayer's group, its name there, the single booster pack product].
const NINE = [
  ['ecard1', 'Expedition Base Set', 1375, 'Expedition', 138151],
  ['ex1', 'Ruby & Sapphire', 1393, 'EX Ruby and Sapphire', 98558],
  ['dp1', 'Diamond & Pearl', 1430, 'Diamond and Pearl', 98525],
  ['bw1', 'Black & White', 1400, 'Black and White', 98553],
  ['xy1', 'XY', 1387, 'XY Base Set', 91602],
  ['sm1', 'Sun & Moon', 1863, 'SM Base Set', 129385],
  ['swsh1', 'Sword & Shield', 2585, 'SWSH01: Sword & Shield Base Set', 206028],
  ['swsh10.5', 'Pokémon GO', 3064, 'Pokemon GO', 274421],
  ['sv01', 'Scarlet & Violet', 22873, 'SV01: Scarlet & Violet Base Set', 476451],
];
for (const [id, name, groupId, groupName] of NINE) {
  const g = group(id, name);
  assert.equal(g?.groupId, groupId, `${name} (${id}) is TCGplayer's "${groupName}"`);
  assert.equal(g.name, groupName);
}
// Pokémon GO's id has a dot, so the site sends no code for it: the name alone has to find it.
assert.deepEqual(asked('swsh10.5', 'Pokémon GO'), {code: '', name: 'Pokémon GO'});
// The era's first set is not its promos, its energies or a later set of the same era.
for (const [id, name, never] of [['swsh1', 'Sword & Shield', [2545, 2848]], ['sv01', 'Scarlet & Violet', [22872, 23237, 24382]], ['xy1', 'XY', [1451, 1464]],
  ['sm1', 'Sun & Moon', [1861, 1919]], ['dp1', 'Diamond & Pearl', [1421]], ['bw1', 'Black & White', [1407]], ['ex1', 'Ruby & Sapphire', [1392, 1375]]])
  assert(!never.includes(group(id, name).groupId), `${name} is not taken for a promo, energy or later set`);

// 2. From the address to the photo: the whole server lookup, on the real rows. One group list, then that group's products.
const calls = [];
const catalogue = async u => {
  calls.push(String(u));
  const m = String(u).match(/^https:\/\/tcgcsv\.com\/tcgplayer\/3\/(groups|(\d+)\/products)$/);
  assert(m, 'only the Pokémon catalogue is asked: ' + u);
  return {ok: true, json: async () => ({results: m[2] ? PRODUCTS.filter(p => p.groupId === +m[2]) : GROUPS})};
};
for (const [id, name, groupId, , productId] of NINE) {
  const art = await packArtwork('ptcg', asked(id, name), catalogue);
  assert.equal(art?.url, `https://tcgplayer-cdn.tcgplayer.com/product/${productId}_400w.jpg`, `${name}: the photo of the single booster pack, not a box, bundle, code card or sleeved pack`);
  assert.equal(calls.at(-1), `https://tcgcsv.com/tcgplayer/3/${groupId}/products`);
}

// 3. Sets the plain name match already finds keep their group: the new rules are tried only when it finds nothing.
for (const [id, name, groupId] of [
  ['base1', 'Base Set', 604],          // not Base Set 2, not the Shadowless print, not an era's "… Base Set"
  ['base4', 'Base Set 2', 605],
  ['gym1', 'Gym Heroes', 1441],
  ['g1', 'Generations', 1728],         // the site's id g1 is TCGplayer's abbreviation for Gym Heroes: the name decides
  ['ex2', 'Sandstorm', 1392],
  ['xy2', 'Flashfire', 1464],
  ['sm2', 'Guardians Rising', 1919],
  ['swsh7', 'Evolving Skies', 2848],
  ['sv03.5', '151', 23237],
  ['me01', 'Mega Evolution', 24380],   // not its promos, not its energies
]) assert.equal(group(id, name)?.groupId, groupId, `${name} (${id}) keeps its group`);
// A set TCGplayer sells no booster for stays without a photo: nothing is guessed for it.
assert.equal(group('mee', 'Mega Evolution Energy'), null);
assert.equal(group('A3', 'Celestial Guardians'), null);

// 4. The set code is a last resort, and for Pokémon only (TCGplayer's "SM01" is the site's sm1). A short code or one with no
// number never matches, a name match always beats it, and the other two games are looked up exactly as before.
assert.equal(selectPackGroup(GROUPS, {code: 'sm1', name: 'Sun & Moon'}, 'ptcg')?.groupId, 1863);
assert.equal(selectPackGroup(GROUPS, {code: 'sm1', name: 'Sun & Moon'}, 'ygo'), null, 'another game never matches by a Pokémon set code');
assert.equal(selectPackGroup(GROUPS, {code: 'g1', name: 'A set TCGplayer does not list'}, 'ptcg'), null, 'a two-character code is too short to trust');
assert.equal(selectPackGroup(GROUPS, {code: 'gen', name: 'A set TCGplayer does not list'}, 'ptcg'), null, 'a code with no number is not a set number');
assert.equal(selectPackGroup(GROUPS, {code: 'sm1', name: 'Guardians Rising'}, 'ptcg')?.groupId, 1919, 'the name beats the code');
// (A pairing the site never sends, only to pin the order inside the second pass: the name with "and" for "&" outranks the code.)
assert.equal(selectPackGroup(GROUPS, {code: 'sm1', name: 'Ruby & Sapphire'}, 'ptcg')?.groupId, 1393, 'a name found the second way still beats the code');
assert.equal(selectPackGroup([{groupId: 1, name: 'Bloomburrow', abbreviation: 'BLB'}, {groupId: 2, name: 'Commander: Bloomburrow', abbreviation: 'BLC'}], {code: 'blb', name: 'Bloomburrow'}, 'mtg')?.groupId, 1);
assert.equal(selectPackGroup([{groupId: 1, name: '25th Anniversary Rarity Collection II'}, {groupId: 2, name: '25th Anniversary Rarity Collection'}], {name: '25th Anniversary Rarity Collection'}, 'ygo')?.groupId, 2);
assert.equal(selectPackGroup(GROUPS, {}, 'ptcg'), null);
assert.equal(selectPackGroup([], {code: 'sm1', name: 'Sun & Moon'}, 'ptcg'), null);

console.log(`PASS: the nine Pokémon sets find their real booster (${NINE.length} sets, ${GROUPS.length} real groups, ${PRODUCTS.length} real products)`);
