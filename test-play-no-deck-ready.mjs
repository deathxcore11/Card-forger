// Play home's Quick Play header when no deck is chosen (seen on the live site 20 Dec 2026, signed in, 344 and 360 wide).
// The input that broke: Commander, five of your own decks each short of Trunk cards (so Quick Play deals none of them) and
// the ten free Commander precons. The header said "No deck yet" and the strip "No deck yet. Pick one, or play a free
// precon." with five decks saved. Randall called the same words untrue on the app on 12 Dec; the app says "No deck ready"
// when decks are saved and none is ready (PlayHome.kt StageModes.noDeckTitle, HeroRowTest). The free precons are not
// your decks, so they never turn "No deck yet" into "No deck ready".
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

test('Quick Play: your own decks saved and none ready says "No deck ready", not "No deck yet" (the live input of 20 Dec)',()=>{
  assert.equal(free.length,10,'the ten free Commander precons are listed');
  const h=home([...own,...free],own.map(d=>d.id));
  assert.equal(h.title,'No deck ready');
  assert.equal(h.strip,'No deck ready. Pick one, or play a free precon.');
  assert.doesNotMatch(h.html,/No deck yet/);
});

test('Quick Play: with only the free precons (no deck of your own) it still says "No deck yet"',()=>{
  const h=home([...free],[]);
  assert.equal(h.title,'No deck yet');
  assert.equal(h.strip,'No deck yet. Pick one, or play a free precon.');
});

test('Quick Play: one of your decks ready is not "No deck ready", and a ready deck in another format does not count',()=>{
  assert.doesNotMatch(home([...own,...free],own.slice(1).map(d=>d.id)).html,/No deck ready/);
  // Standard is chosen, the five locked decks are Commander: none of your Standard decks exist, so "No deck yet".
  assert.equal(home([...own,...free],own.map(d=>d.id),'quick','Standard').title,'No deck yet');
});

test('Practice and Friends do not need Trunk cards, so they never say "No deck ready"',()=>{
  for(const mode of ['practice','friends'])assert.doesNotMatch(home([...own,...free],own.map(d=>d.id),mode).html,/No deck ready/,mode);
});

test('a chosen deck still shows its own name',()=>{
  const html=playMenuMarkup({...base('Commander'),decks:[...own,...free],selected:{id:'deck-1',name:own[0].name,format:'Commander',cards:[{name:'Island',qty:99}]},selectedSource:'saved'},{view:'home',stageMode:'quick',lockedDecks:new Set(own.map(d=>d.id))});
  assert.match(html,/<h2>Kinnan, Bonder Prodigy<\/h2>/);assert.doesNotMatch(html,/No deck (?:yet|ready)/);
});
