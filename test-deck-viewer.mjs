import assert from 'node:assert/strict';
import {S,blank} from './store.js';
import {deckPage,deckList,totalsFor} from './views.js';
import {deckViewFor,deckViewControl,deckCardCategory,deckCardAttrs} from './deck-viewer.js';
import {registerWorkbench,modeFor,viewControl} from './workbench-ui.js';
import {deckWorkspaceSignature} from './deck-experience.js';
import {proven,provenSheetHtml} from './tcg.js';
import {sharedDeckSheet} from './shared-deck-view.js';
S.state=blank();
const card={id:'shared',name:'Shared zone card',type_line:'Creature — Human',oracle_text:'',cmc:1,prices:{usd:'2'},image_uris:{normal:'https://example.com/exact-printing.jpg'},legalities:{standard:'legal'},finishes:['nonfoil']};
S.catalog['shared zone card']=card;
const deck={id:'zones',name:'Separate quantities',format:'Standard',cards:[{name:card.name,qty:2}],side:[{name:card.name,qty:1}],versions:[]};
S.state.decks=[deck];S.state.activeDeck=deck.id;S.ui.deckId=deck.id;S.ui.deckTab='cards';S.ui.q.deck='';S.ui.deckFilter='all';
const html=deckPage();
assert.match(html,/2\/60<\/b><span><span class="ds-stat-part">cards<\/span><span class="ds-stat-sep"> · <\/span><span class="ds-stat-part">1 sideboard<\/span><\/span>/);
assert.match(html,/58 slots remain/);
assert.match(html,/data-deck-name="Shared zone card" data-deck-qty="2" data-deck-zone="main"/);
assert.match(html,/data-deck-name="Shared zone card" data-deck-qty="1" data-deck-zone="side"/);
assert.doesNotMatch(deckList(deck),/data-deck-qty="3"/);
assert.equal(totalsFor(deck).copies,3,'shopping retains the whole physical list');
assert.equal(totalsFor(deck).pricedGap,6,'shopping still includes both zones');
proven.spec={g:'ygo',key:'source-zones',title:'Source zones',sub:'',evidence:'Synthetic zone fixture',lists:[],rows:[{key:'source-extra',name:'Extra source card',qty:2,zone:'extra',kind:'Extra',price:1,owned:0}]};
proven.mode='original';proven.busy=false;proven.msg='';
assert.match(provenSheetHtml(),/data-deck-name="Extra source card" data-deck-qty="2" data-deck-zone="extra"/,'source Extra Deck rows retain their explicit zone');
// Stack classification follows loaded game metadata and the front face.
for(const [card,category] of [
 [{type_line:'Artifact Creature — Golem'},'Creatures'],
 [{type_line:'Basic Land — Forest'},'Lands'],
 [{type_line:'Instant // Land'},'Instants'],
 [{type_line:'Enchantment Creature — Spirit'},'Creatures'],
 [{category:'Pokemon',typeLine:'Grass · Basic'},'Pokémon'],
 [{category:'Trainer',typeLine:'Item'},'Trainers'],
 [{category:'Energy',typeLine:'Basic Energy'},'Energy'],
 [{category:'Monster',typeLine:'Effect Monster'},'Monsters'],
 [{category:'Spell',typeLine:'Spell Card'},'Spells'],
 [{category:'Trap',typeLine:'Trap Card'},'Traps'],
 [{name:'Mystery Creature Name'},'Unresolved']
])assert.equal(deckCardCategory(card),category);
assert.match(deckCardAttrs('Synthetic ramp',1,'main',{type_line:'Creature — Elf Druid',oracle_text:'{T}: Add {G}.'}),/data-deck-roles="Ramp"/);
assert.match(sharedDeckSheet({sharedItem:{game:'ygo',key:'unloaded-shared',title:'Unknown shared card',cards:[{name:card.name,qty:1,zone:'main',image:'',referenceUSD:null}]}}),/data-deck-category="Unresolved"/,'unknown non-Magic shared cards cannot borrow same-name Magic metadata');
const actions={},changes={},calls=[];let closes=0;
globalThis.document={querySelector(){return null;},querySelectorAll(){return [];}};
registerWorkbench({A:actions,C:changes,commit:async(fn,opts)=>{calls.push(opts);fn(S.state);},closeSheet:()=>closes++,getGame:()=> 'mtg'});
const before=JSON.stringify({decks:S.state.decks,collection:S.state.collection});
const signature=deckWorkspaceSignature(S.state);
const ctx={type:'deck-flow',result:'exact-result'};S.ui.sheetCtx=ctx;
for(const game of ['mtg','ptcg','ygo'])for(const mode of ['compact','stacks','gallery','symbols']){
 await actions.deckView({dataset:{game,mode}});
 assert.equal(modeFor(game,'deck'),mode);assert.equal(deckViewFor(game),mode);
 assert.equal(S.ui.sheetCtx,ctx,'view switches keep the exact sheet context');
 assert.match(deckViewControl(game),new RegExp('aria-checked="true"[^>]+data-mode="'+mode+'"'));
 assert.equal((viewControl(game,'deck').match(/role="radio"/g)||[]).length,4);
 assert.equal((viewControl(game,'collection').match(/role="radio"/g)||[]).length,3);
}
assert.equal(JSON.stringify({decks:S.state.decks,collection:S.state.collection}),before);
assert.equal(deckWorkspaceSignature({...S.state,lastSavedAt:'later'}),signature,'display preferences and save time do not invalidate the result');
for(const mutate of [s=>s.collection.push({name:'Changed',qty:1}),s=>s.decks[0].cards[0].qty++,s=>s.myPrices={changed:2},s=>s.priceChoices={changed:'foil'},s=>s.settings.budget++,s=>s.settings.game='ptcg',s=>s.tcg={ygo:{collection:[{qty:1}]}}]){
 const next=structuredClone(S.state);mutate(next);assert.notEqual(deckWorkspaceSignature(next),signature,'meaningful build inputs still invalidate the result');
}
assert.equal(closes,0);assert(calls.every(c=>c.rerender===false&&c.enrich===false&&c.recordDeckWork===false&&c.observeValue===false));
const n=calls.length;await actions.deckView({dataset:{game:'mtg',mode:'unknown'}});await actions.deckView({dataset:{game:'other',mode:'stacks'}});assert.equal(calls.length,n);
S.state.settings.displayModes.mtg.deck='obsolete';assert.equal(deckViewFor('mtg'),'gallery');
// Cards tab: the mana curve (spells only) sits on top; each bar filters the list; By mana value puts Lands after the spells.
{
  const mk=(name,type,cmc)=>({id:'syn-'+cmc+type.length,name,type_line:type,oracle_text:'',cmc,prices:{usd:'1'},image_uris:{normal:'https://example.com/'+cmc+'.jpg'},legalities:{standard:'legal'},finishes:['nonfoil']});
  for(const c of [mk('Synthetic one drop','Creature — Elf',1),mk('Synthetic three drop','Sorcery',3),mk('Synthetic big spell','Sorcery',8),mk('Synthetic land','Land',0)])S.catalog[c.name.toLowerCase()]=c;
  const curveDeck={id:'curve',name:'Curve',format:'Standard',cards:[{name:'Synthetic one drop',qty:4},{name:'Synthetic three drop',qty:2},{name:'Synthetic big spell',qty:1},{name:'Synthetic land',qty:20}],side:[],versions:[]};
  S.state.decks=[curveDeck];S.state.activeDeck='curve';S.ui.deckId='curve';S.ui.deckTab='cards';S.ui.q.deck='';S.ui.deckFilter='all';S.ui.deckMana=[];S.ui.deckSort='type';
  const page=deckPage();
  assert.equal((page.match(/data-act="deckMana"/g)||[]).length,8,'eight curve bars on the Cards tab');
  assert.ok(page.indexOf('class="deck-curve"')<page.indexOf('class="deck-toolbar"'),'the curve sits above the toolbar');
  assert.match(page,/aria-label="Mana value 1, 4 cards"/);assert.match(page,/aria-label="Mana value 7\+, 1 card"/);assert.match(page,/aria-label="Mana value 0, 0 cards"/,'lands are not on the curve');
  S.ui.deckSort='mv';
  const mv=deckList(curveDeck),groups=[...mv.matchAll(/<summary><span>([^<]+) <em>/g)].map(m=>m[1]);
  assert.deepEqual(groups,['Mana value 1','Mana value 3','Mana value 7+','Lands'],'By mana value: spells, then Lands');
  S.ui.deckMana=[3];
  const picked=deckList(curveDeck);
  assert.ok(picked.includes('Synthetic three drop')&&!picked.includes('Synthetic one drop')&&!picked.includes('Synthetic land'),'a bar filters the list to its mana value');
  assert.match(deckPage(),/data-act="deckMana" data-mv="3" aria-pressed="true"/);
  S.ui.deckMana=[7];assert.ok(deckList(curveDeck).includes('Synthetic big spell'),'7+ holds 7 and up');
  assert.ok(deckList(curveDeck,{readOnly:true}).includes('Synthetic one drop'),'read-only previews ignore the curve filter');
  // The commander is not on the curve (engineProfile), so a bar does not list it either.
  const lead={...mk('Synthetic leader','Legendary Creature — Elf',3),legalities:{commander:'legal'},color_identity:['G'],colors:['G']};S.catalog[lead.name.toLowerCase()]=lead;
  const cmdDeck={id:'cmd',name:'Cmd',format:'Commander',commander:lead.name,cards:[{name:lead.name,qty:1},{name:'Synthetic three drop',qty:2},{name:'Synthetic land',qty:30}],side:[],versions:[]};
  S.state.decks=[cmdDeck];S.state.activeDeck='cmd';S.ui.deckId='cmd';S.ui.deckMana=[];S.ui.deckSort='type';
  assert.match(deckPage(),/aria-label="Mana value 3, 2 cards"/);
  S.ui.deckMana=[3];
  const cmdList=deckList(cmdDeck);
  assert.ok(cmdList.includes('Synthetic three drop')&&!cmdList.includes('Synthetic leader'),'the mana value 3 bar lists what it counts, not the commander');
  S.ui.deckMana=[];S.ui.deckSort='type';
}
console.log('PASS: main/side quantities and size remain separate, whole-list purchases remain intact, four shared preferences preserve source context and ownership without rerendering, and collection views remain independent.');
