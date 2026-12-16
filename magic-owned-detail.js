import {cardKey} from './core.js';
import {esc,magicArtworkSources} from './ui.js';

// A physical lot is not a name-wide gameplay card. This read-only resolver never
// substitutes another printing, changes a saved finish, or repairs stored data.
const numberKey=v=>String(v??'').trim().replace(/^0+(?=\d)/,'').toLowerCase();
// No confirmed printing on record: the copy is shown for review, and nothing can be loaded for it.
export const magicNeedsReview=e=>!!e&&(e.printingVerified!==true||!e.printingId);
const signature=e=>JSON.stringify([e.id,cardKey(e.name),e.printingVerified===true,e.printingId||'',e.set||'',e.collectorNumber||'',e.finish||'nonfoil',e.condition||'',e.language||'']);
export function magicOwnedDetail(state,entryId,name='',candidate){
 const matches=(state?.collection||[]).filter(e=>e.id===entryId);
 if(matches.length!==1)return {status:'blocked',reason:'This saved copy is no longer available. Reopen it from your collection.'};
 const entry=matches[0],identity={entryId:entry.id,printingId:entry.printingId||'',signature:signature(entry)};
 const base={entry,identity,finish:entry.finish||'nonfoil'};
 if(name&&cardKey(name)!==cardKey(entry.name))return {...base,status:'blocked',reason:'This saved copy does not match the card you opened. Reopen it from your collection.'};
 if(magicNeedsReview(entry))return {...base,status:'blocked',review:true,reason:'The exact printing for this saved copy needs review. Your recorded copy is unchanged; edit it to confirm the printing.'};
 const card=candidate===undefined?state.printings?.[entry.printingId]:candidate;
 if(!card)return {...base,status:'loading',reason:'Loading your exact saved printing…'};
 if(card.id!==entry.printingId||(card.game&&card.game!=='mtg')||cardKey(card.name)!==cardKey(entry.name)||
  (entry.set&&String(card.set||'').toLowerCase()!==String(entry.set).toLowerCase())||
  (entry.collectorNumber&&numberKey(card.collector_number)!==numberKey(entry.collectorNumber)))
  return {...base,status:'blocked',reason:'The available card data does not match your saved printing. Your copy is unchanged; review its printing before continuing.'};
 if(!Array.isArray(card.finishes)||!card.finishes.length)return {...base,status:'loading',reason:'Checking the finish of your exact saved printing…'};
 if(!card.finishes.includes(base.finish))return {...base,status:'blocked',reason:'The recorded finish is not supported for this saved printing. Your copy is unchanged; review its printing and finish.'};
 return {...base,status:'ready',card};
}
// Shared display/value boundary for a single saved lot. Unknown/conflicting
// provenance may keep its saved metadata, but cannot borrow a sibling card.
export function magicOwnedCard(entry,candidate){
 if(!entry)return null;
 const resolved=magicOwnedDetail({collection:[entry]},entry.id,'',candidate||null);
 return resolved.status==='ready'?resolved.card:null;
}
// The one thing a saved copy may borrow (owner's decision, 16 Dec 2026): a copy saved by name only, with no
// set, number or printing on record, shows the catalog's standard picture for that name under an "Any printing"
// mark until its exact printing is picked. Only the picture: its set, rarity, finish and price stay unknown.
// A copy that names a printing, a set or a number never borrows, or it would show the wrong card under its own label.
export const ANY_PRINTING='Any printing';
// The class of a borrowed picture. ui.js tierRing skips it: a price colour ring would be the borrowed printing's.
export const ANY_ART='any-art';
// What a screen reader hears where the mark shows: the mark's own words, after the card's name.
export const ANY_SPOKEN=', '+ANY_PRINTING.toLowerCase();
export const magicNameOnly=e=>!!e&&e.printingVerified!==true&&!e.printingId&&!e.set&&!e.setName&&!e.collectorNumber&&!e.lookupFailed;
// All that travels with a borrowed picture: the name and the front-face picture. No price, set, number or rarity.
const pictureOnly=c=>({name:c.name,game:'mtg',image_uris:c.image_uris,...(Array.isArray(c.card_faces)?{card_faces:c.card_faces.map(f=>({name:f?.name,image_uris:f?.image_uris}))}:{})});
// exact: what magicOwnedCard returned for this copy. standard: the catalog's card for its name (store.js meta).
export function magicOwnedPicture(entry,exact,standard){
 if(exact)return {card:exact,anyPrinting:false};
 const borrow=magicNameOnly(entry)&&!!standard&&typeof standard==='object'&&(!standard.game||standard.game==='mtg')&&magicArtworkSources(standard).length>0;
 return borrow?{card:pictureOnly(standard),anyPrinting:true}:{card:null,anyPrinting:false};
}
// The mark on a picture large enough to carry words; small thumbnails say it in the row's own line. The outer box is the
// size of the picture, so the mark is sized from the picture's own width (polish.css .any-mark): a fixed-size mark
// covered the whole card, power box included, on the 103px tiles of the Small card size.
export const anyPrintingTag=()=>`<span class="any-mark" aria-hidden="true"><span class="any-tag">${ANY_PRINTING}</span></span>`;
export function magicOwnedCurrent(state,identity){
 if(!identity)return false;
 const entries=(state?.collection||[]).filter(e=>e.id===identity.entryId);
 return entries.length===1&&signature(entries[0])===identity.signature;
}
export function magicOwnedContext(result){
 const e=result.entry;
 return {type:'card',name:e?.name||'',entryId:e?.id||'',ownedDetail:result.identity,print:result.card||null,
  setId:result.card?.set||e?.set||'',priceFinish:result.finish,setVariant:result.finish,condition:e?.condition,language:e?.language,
  ownedNotice:result.reason||'',ownedStatus:result.status,ownedReview:result.review===true};
}
// The two buttons share a wrapping row: side by side they are wider than a 360px phone, and "Review saved copy",
// the one that helps, ran off the screen. "Retry exact printing" reloads a printing that is on record; a copy with no
// confirmed printing on record (ownedReview) has nothing to reload, and the button only reopened this same notice, so
// it is left out there.
export function magicOwnedNotice(ctx){
 return `<div class="sheet-head"><h2>${esc(ctx.name||'Saved card')}</h2><button class="icon" data-act="closeSheet" aria-label="Close">✕</button></div><p class="note warn" role="status">${esc(ctx.ownedNotice||'This saved copy changed. Reopen it from your collection.')}</p><p class="muted small">${ctx.anyPrinting?'Its tile shows the card’s standard picture, marked “'+ANY_PRINTING+'”, until you pick the exact printing. No other printing’s price is substituted.':'No other printing’s artwork or price is substituted.'}</p>${ctx.entryId?`<div class="actions wrap">${ctx.ownedReview?'':`<button class="btn ghost" data-act="card" data-name="${esc(ctx.name)}" data-entry="${esc(ctx.entryId)}">Retry exact printing</button>`}<button class="btn ghost" data-act="editLot" data-id="${esc(ctx.entryId)}">Review saved copy</button></div>`:''}`;
}
