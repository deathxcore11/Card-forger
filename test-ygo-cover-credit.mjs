// Guards a real fault seen live on 15 Dec: the art credit on the Yu-Gi-Oh! Home meta card read
// "Featured card: Yu-Gi-Oh! card 21281085". A card number must never be shown as a card name.
import assert from 'node:assert/strict';
import {communityDeckArtwork, communityArtwork} from './community-art.js';
import {homeMetaArticle} from './home-ui.js';

// Angelechy (Badalona WCQ Regional winner): cover 21281085 sits in the Extra Deck and the feed gives no name for it.
const angelechy = {key: 'ygo:749591', name: 'Angelechy', cover: '21281085', main: ['42141493', '14558127'], extra: ['21281085'], side: [], coverName: '', url: 'https://ygoprodeck.com/deck/angelechy-749591'};
// Witchcrafter Endymion Magistus Fairy Tail: cover 24299458 is in the feed's most-played list as Forbidden Droplet.
const droplet = {key: 'ygo:749587', name: 'Witchcrafter Endymion Magistus Fairy Tail', cover: '24299458', main: ['24299458'], extra: [], side: [], coverName: 'Forbidden Droplet', url: 'https://ygoprodeck.com/deck/witchcrafter-endymion-magistus-fairy-tail-749587'};
const slide = d => ({kind: 'deck', deckKey: d.key, url: d.url, title: d.name, source: 'YGOPRODeck Tournament Meta Decks', metaKey: 'ygo', artwork: communityDeckArtwork('ygo', d)});

const a = slide(angelechy), art = communityArtwork('ygo', a);
assert.equal(a.artwork.cardId, '21281085', 'the picture is still the exact cover card');
assert.equal(a.artwork.name, '', 'no name is made up from the number');
assert(art.includes('cards_cropped/21281085.jpg'));
assert(art.includes('>Deck artwork<'), 'credit without a name');
assert(!/Featured card: [^<]*\d{5,}/.test(art), 'no number in the credit');
const card = homeMetaArticle('ygo', a, 0, 1);
assert(!/card \d{5,}/i.test(card.replace(/<[^>]*>/g, ' ')), 'no card number in any text of the slide');
assert(card.includes('Card artwork from this list.'));

const b = slide(droplet), art2 = communityArtwork('ygo', b);
assert.equal(b.artwork.name, 'Forbidden Droplet');
assert(art2.includes('>Featured card: Forbidden Droplet<'));
assert(homeMetaArticle('ygo', b, 0, 1).includes('Card preview: Forbidden Droplet.'));

// A legacy cached deck (no coverName field) behaves like the nameless case.
const {coverName, ...legacy} = angelechy;
assert.equal(communityDeckArtwork('ygo', legacy).name, '');
// Magic is unchanged.
const m = {kind: 'deck', deckKey: 'mtgo:1', url: 'https://www.mtgo.com/decklist/x', title: 'Burn', source: 'Magic Online', metaKey: 'mtg:Modern', artwork: communityDeckArtwork('mtg', {key: 'mtgo:1', cover: 'Goblin Guide', main: [{name: 'Goblin Guide', qty: 4}], url: 'https://www.mtgo.com/decklist/x'})};
assert(communityArtwork('mtg', m).includes('>Featured card: Goblin Guide<'));
assert(homeMetaArticle('mtg', m, 0, 1).includes('Card preview: Goblin Guide.'));
console.log('PASS test-ygo-cover-credit');
