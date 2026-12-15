// Guards a real fault: signed out, the Decks, Shop and Trophies tabs of Play all showed the Trunk's
// title "Your Play collection". The gate must carry the title of the screen that was asked for.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {econScreenMarkup} from './play-econ-ui.js';

for (const [view, title] of [['shop', 'Merchant'], ['packs', 'Packs'], ['collection', 'Trunk'], ['decks', 'Decks'], ['deeds', 'Achievements']]) {
  const html = econScreenMarkup(view, {state: null});
  assert(html.includes(`<h1 id="playTitle" tabindex="-1">${title}</h1>`), view + ' signed-out title');
  assert(html.includes('Sign in to start collecting'), view + ' still asks to sign in');
}
const econ = readFileSync(new URL('./play-econ-ui.js', import.meta.url), 'utf8');
const deeds = readFileSync(new URL('./play-deeds-ui.js', import.meta.url), 'utf8');
for (const t of ['Merchant', 'Packs', 'Trunk', 'Decks']) assert(econ.includes(`head('${t}'`), 'signed-in header ' + t);
assert(deeds.includes("head('Achievements'"));
console.log('PASS test-play-signed-out-titles');
