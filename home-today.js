// Home "Today": the Card of the Day showcase's set line and its real booster pack. Opening today's pack
// always pulls the Card of the Day as its hit. Sources are the public APIs the app already uses; results
// are kept for the day in memory.
import {esc,safeHref} from './ui.js';
import {packArtUrl} from './pack-preview.js';
import {realPhotoCode} from './pack3d.js';
import {packArtSources,packTemplateArt} from './pack-wrappers.js';
import {brandStaticMark} from './brand.js';
import {packEligible,setArtworkSources,setImageUrl} from './set-experience.js';
const resolved=new Map();
// A Yu-Gi-Oh! set's code is read off the card's own printing ("MACR-EN042" is Maximum Crisis, MACR). YGOPRODeck lists a few
// printings under a code that is not their set's: nine Dark Beginning 2 cards as "DB-…" and Battle of Chaos's Dark Magician as
// "25TH-…" (all 10 such cards among the 13,122 with a booster set, counted 15 Dec 2026). The set page and the pack opener go
// by the set's own code, so today's set does too; otherwise Home's pack and the pack that opens are two different packs.
const YGO_OWN_SET_CODE={'Dark Beginning 2':'DB2','Battle of Chaos':'BACH'};
// TCGdex gives an image base without an extension; a stored copy may already carry one.
const json=async url=>{const r=await fetch(url,{headers:{Accept:'application/json'}});if(!r.ok)throw Error('Daily details unavailable');return r.json();};
// The daily card's own printing and release. Nothing is guessed: a card without a release is shown alone.
export function dailyDetails(g,h,fetchJson=json){
 const key=[g,h?.date,h?.id].join('|');if(!h?.id)return Promise.resolve(null);
 if(resolved.has(key))return resolved.get(key);
 const job=(async()=>{
  if(g==='ptcg'){const c=await fetchJson('https://api.tcgdex.net/v2/en/cards/'+encodeURIComponent(h.id));if(c?.id!==h.id)throw Error('Different card');
   return {image:c.image?(/\.(?:webp|png|jpe?g)$/i.test(c.image)?c.image:c.image+'/high.webp'):'',rarity:c.rarity||'',set:c.set?.id?{id:c.set.id,name:c.set.name,count:c.set.cardCount?.official||c.set.cardCount?.total||null,logo:c.set.logo?c.set.logo+'.webp':''}:null};}
  if(g==='mtg'){const c=h.printing?.image_uris?h.printing:await fetchJson('https://api.scryfall.com/cards/'+encodeURIComponent(h.id));if(c?.id!==h.id)throw Error('Different card');
   const set=c.set?{code:c.set,name:c.set_name,set_type:c.set_type,digital:!!c.digital,count:null,logo:`https://svgs.scryfall.io/sets/${encodeURIComponent(c.set)}.svg`}:null;
   // Bonus sheets (Mystical Archive, Retro Artifacts…) come in their main set's boosters: today's pack is that one.
   if(set?.set_type==='masterpiece'&&!set.digital){const s=await fetchJson('https://api.scryfall.com/sets/'+encodeURIComponent(set.code)).catch(()=>null),parent=s?.parent_set_code&&await fetchJson('https://api.scryfall.com/sets/'+encodeURIComponent(s.parent_set_code)).catch(()=>null);
    if(parent?.code&&packEligible('mtg',parent))set.pack={code:parent.code,name:parent.name,set_type:parent.set_type,digital:!!parent.digital,released_at:parent.released_at||''};}
   return {image:c.image_uris?.normal||c.card_faces?.[0]?.image_uris?.normal||'',rarity:c.rarity||'',card:c,set};}
  if(g==='ygo'){const d=await fetchJson('https://db.ygoprodeck.com/api/v7/cardinfo.php?id='+encodeURIComponent(h.id)),c=d?.data?.[0];if(String(c?.id)!==String(h.id))throw Error('Different card');
   // Prefer a booster release it was printed in (so today's pack is real), else its first printing.
   const s=c.card_sets?.find(x=>packEligible('ygo',{name:x.set_name}))||c.card_sets?.[0];return {image:`img/ygo/${encodeURIComponent(h.id)}.jpg`,rarity:s?.set_rarity||'',printing:s?.set_code&&s?.set_rarity?`${s.set_code}::${s.set_rarity}`:'',set:s?{name:s.set_name,code:YGO_OWN_SET_CODE[s.set_name]||String(s.set_code||'').split('-')[0],count:null,logo:''}:null};}
  return null;
 })();
 job.catch(()=>resolved.delete(key));resolved.set(key,job);return job;
}
const setAction=(g,set)=>g==='mtg'?`data-act="set" data-code="${esc(set.code)}"`:g==='ygo'?`data-act="tSetByName" data-name="${esc(set.name)}"`:`data-act="tSet" data-id="${esc(set.id)}"`;
// One quiet line under the card's name: its set (tap for the set page) and the card's rarity there.
export function todaySetMarkup(g,set,{rarity=''}={}){
 if(!set)return '';
 return `<button class="today-set-name" ${setAction(g,set)}>${esc(set.name)}</button>${rarity?`<span class="today-rarity">${esc(rarity)}</span>`:''}`;
}
// The set's booster pack as a tappable visual (opens today's pack); nothing when it has none.
// It wears the pack that opens, and that is the REAL booster wherever a real photo exists. Randall 15 Dec, on Home's web photo
// of the Maximum Crisis booster: "thats the good one"; the drawn wrapper that opened instead was "a place holder" ("two diff
// packs"). So, as the opener (pack-preview.js) picks, best first: the bundled photo of the real wrapper where the site carries
// one (Randall 16 Nov: the home page's pack was the old small photo), then the web photo of the real pack (the worker tries
// TCGplayer, then the set's own product shot). Only when no real photo loads: the drawn wrapper with the set's own art, logo or
// set code where there is one (packTemplateArt), as in the opener; then the stand-ins: the set's provider art, then the Card of
// the Day itself wrapped as a foil pack. When even that fails the wrapper stays as an empty foil pack in the game's colours,
// never a grey box with clipped text.
// The app reads this markup (collection-engine-entry.mjs hero): the button's aria-label, and the data-sources of the FIRST img
// in it. The photo img therefore stays first; the drawn wrapper's own pictures come after it.
export function todayPackMarkup(g,set,{cardImage=''}={}){
 const from=set?.pack||set;
 if(!from||!packEligible(g,from))return '';
 const photo=realPhotoCode(g,from),real=packArtUrl(g,from),clean=list=>list.map(x=>x&&safeHref(x)).filter(x=>x&&x!=='#');
 // Pictures of the pack itself come first; data-packs says how many of the list they are. The stand-ins follow.
 const packs=[...new Set([...(photo?[`./assets/packs/real/${photo}.webp`]:[]),...clean(packArtSources(g,from,real))])];
 const sources=[...new Set([...packs,...clean([...setArtworkSources(g,from),cardImage?setImageUrl(cardImage):''])])];
 // The drawn wrapper waits behind the photos (its pictures load only if it is shown). If its art cannot load either, the
 // stand-ins take over, exactly as in the opener.
 const tplArt=packTemplateArt(g,from),art=tplArt?(tplArt.art.startsWith('./assets/')?tplArt.art:safeHref(tplArt.art)):'',tpl=art&&art!=='#'?tplArt:null;
 const tplClass=tpl?`pack-tpl${tpl.logo?' pack-has-logo':''}${tpl.sub?' pack-has-sub':''}`:'',first=tpl&&!packs.length;
 const drawn=tpl?`<span class="today-pack-tpl pack-wrap-art" aria-hidden="true"><span class="pack-tpl-win"><img class="pack-tpl-art" src="${esc(art)}" alt="" loading="lazy" referrerpolicy="no-referrer" decoding="async" style="--fx:${tpl.x}%;--fy:${tpl.y}%" onerror="const w=this.closest('.today-pack');if(w){w.classList.remove('pack-tpl','pack-has-logo','pack-has-sub');const o=w.querySelector('img[data-pack-art]'),s=o?JSON.parse(o.dataset.sources):[],i=o?(+o.dataset.i||0)+1:0;if(o&&s[i]){o.dataset.i=i;o.src=s[i];o.hidden=false;w.classList.add('pack-generic')}else{if(o)o.hidden=true;w.classList.add('pack-art-unavailable')}}"></span><img class="pack-tpl-frame" src="./assets/packs/pack-template.webp" alt="" loading="lazy"><span class="pack-wrap-brand">${tpl.logo?`<img class="pack-tpl-logo" src="${esc(safeHref(tpl.logo))}" alt="" loading="lazy" referrerpolicy="no-referrer" decoding="async" onerror="this.closest('.today-pack')?.classList.remove('pack-has-logo');this.remove()">`:''}${brandStaticMark()}<b>${esc(from.name)}</b>${tpl.sub?`<small class="pack-tpl-sub">${esc(tpl.sub)}</small>`:''}</span></span>`:'';
 return `<span class="today-pack-actions"><button class="today-pack${first?' '+tplClass:sources.length||tpl?'':' pack-art-unavailable'}" data-act="homeTodayPack" data-game="${g}"${tpl?` data-tpl="${tplClass}"`:''} aria-label="Open today’s ${esc(from.name)} pack"><span class="today-pack-wrap" aria-hidden="true"></span>${sources.length?`<img data-pack-art${first?' hidden data-i="-1" data-drawn="1"':''} src="${esc(sources[0])}" data-sources="${esc(JSON.stringify(sources))}" data-packs="${packs.length}" data-real="${esc(photo||sources[0]===safeHref(real)?'1':'')}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="const s=JSON.parse(this.dataset.sources),i=(+this.dataset.i||0)+1,n=+this.dataset.packs,w=this.parentElement;if(!w)return;if(w.dataset.tpl&&!this.dataset.drawn&&i>=n){this.dataset.drawn='1';this.hidden=true;w.classList.remove('pack-generic');w.classList.add(...w.dataset.tpl.split(' '));return}if(s[i]){this.dataset.i=i;this.src=s[i];if(i>=n)w.classList.add('pack-generic')}else{this.hidden=true;w.classList.add('pack-art-unavailable')}">`:''}${drawn}<span class="pack-crimp-band top" aria-hidden="true"></span><span class="pack-crimp-band bottom" aria-hidden="true"></span></button></span>`;
}
