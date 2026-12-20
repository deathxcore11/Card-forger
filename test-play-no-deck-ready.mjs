// Play home's header and strip when no deck is chosen (seen on the live site 20 Dec 2026, signed in, 344 and 360 wide).
// The input that broke: Commander, five of the player's own decks each short of Trunk cards (so Quick Play deals none of them)
// and the ten free Commander precons. The header said "No deck yet" and the strip "No deck yet. Pick one, or play a free
// precon." with five decks saved. Randall called the same words untrue on the app on 12 Dec; the app says "No deck ready"
// when decks are saved and none is ready (PlayHome.kt StageModes.noDeckTitle, HeroRowTest). The same untrue words showed in
// Standard with five ready decks of the player's own and none chosen ("Pick a deck"), and in Practice and Friends, where the
// header now says what the mode is in the app's words (PlayHome.kt HandHeader). The free precons are not the player's decks, a
// free precon is offered only where the format has one, and where none is, the line points to Practice, which plays any deck.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {playMenuMarkup} from './play-menu.js';

const base=format=>({match:{format,mode:'cpu',difficulty:'Medium'},browse:{query:''},profile:{signedIn:true,displayName:'A Player',username:'player'},decks:[],selected:null,selectedSource:null,importStatus:'idle',draft:{name:'',text:'',format:''},warnings:[],unresolved:[],busy:false});
// The free precons as the site lists them (app.js loadFreePrecons: Commander ones, ids "free:<key>").
const free=JSON.parse(readFileSync(new URL('./data/play-starters/precons.json',import.meta.url))).decks.filter(d=>d.format==='Commander').map(d=>({id:'free:'+d.key,name:d.name,format:'Commander',mainCount:100,sideCount:0,valid:true,issues:[]}));
// Five decks of your own, named after their commanders (public card names), as the Play setup summarises them.
const own=['Kinnan, Bonder Prodigy','Spider-Ham, Peter Porker','Etali, Primal Storm','Kaheera, the Orphanguard','Anafenza, the Foremost']
  .map((name,i)=>({id:'deck-'+(i+1),name,format:'Commander',commander:name,mainCount:100,sideCount:0,valid:true,issues:[]}));
const home=(decks,locked,stageMode='quick',format='Commander')=>{const html=playMenuMarkup({...base(format),decks},{view:'home',stageMode,lockedDecks:new Set(locked)});
  return {html,title:html.match(/<div class="pl-hand-title"><p class="eyebrow">[^<]*<\/p><h2>([^<]*)<\/h2>/)?.[1],strip:html.match(/<p class="pl-strip-line">([^<]*)<\/p>/)?.[1]};};

const standard=['Outlaw Posse','Otter Limits','Hare Raising'].map((name,i)=>({id:'std-'+(i+1),name,format:'Standard',mainCount:60,sideCount:15,valid:true,issues:[]}));

test('Quick Play: your own decks saved and none ready says "No deck ready", not "No deck yet" (the live input of 20 Dec)',()=>{
  assert.equal(free.length,10,'the ten free Commander precons are listed');
  const h=home([...own,...free],own.map(d=>d.id));
  assert.equal(h.title,'No deck ready');
  assert.equal(h.strip,'No deck ready: your decks have cards that aren\'t in your Trunk yet. Play a free precon.');
  assert.doesNotMatch(h.html,/No deck yet|Pick one/);
});

test('Quick Play: ready decks of your own and none chosen says "Pick a deck" (Standard, seen live with five ready decks)',()=>{
  const h=home(standard,[],'quick','Standard');
  assert.equal(h.title,'Pick a deck');
  assert.equal(h.strip,'Pick one of your decks.');
  const c=home([...own,...free],own.slice(1).map(d=>d.id));
  assert.equal(c.title,'Pick a deck');assert.equal(c.strip,'Pick one, or play a free precon.');
});

test('a free precon is offered only where the format has one',()=>{
  assert.equal(home(standard,standard.map(d=>d.id),'quick','Standard').strip,'No deck ready: your decks have cards that aren\'t in your Trunk yet. Practice can use them.');
  assert.equal(home([],[],'quick','Standard').strip,'No deck yet.');
});

test('with only the free precons (no deck of your own) it still says "No deck yet"',()=>{
  const h=home([...free],[]);
  assert.equal(h.title,'No deck yet');
  assert.equal(h.strip,'No deck yet. Pick one, or play a free precon.');
  // A ready deck in another format does not count: Standard is chosen, the five decks are Commander.
  assert.equal(home([...own,...free],own.map(d=>d.id),'quick','Standard').title,'No deck yet');
});

test('Practice and Friends need no Trunk cards: with no deck chosen the header says the mode in the app\'s words, never "No deck ready" or "No deck yet"',()=>{
  for(const [mode,eyebrow,title] of [['practice','Practice','You pick both decks'],['friends','Friends','Against a friend']])
    for(const decks of [[...own,...free],[]]){const h=home(decks,own.map(d=>d.id),mode);
      assert.equal(h.title,title,mode);assert.match(h.html,new RegExp(`<p class="eyebrow">${eyebrow}</p>`),mode);assert.doesNotMatch(h.html,/No deck (?:ready|yet)/,mode);}
});

test('a chosen deck still shows its own name',()=>{
  const html=playMenuMarkup({...base('Commander'),decks:[...own,...free],selected:{id:'deck-1',name:own[0].name,format:'Commander',cards:[{name:'Island',qty:99}]},selectedSource:'saved'},{view:'home',stageMode:'quick',lockedDecks:new Set(own.map(d=>d.id))});
  assert.match(html,/<h2>Kinnan, Bonder Prodigy<\/h2>/);assert.doesNotMatch(html,/No deck (?:yet|ready)|Pick a deck<\/h2>/);
});
