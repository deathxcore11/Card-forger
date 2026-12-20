// Play home at phone and desktop widths, in Chromium with the site's own stylesheets and fonts (seen on the live site
// 20 Dec 2026, signed in):
//  - the quest card: at 344 and 360 wide the count ("0 / 7") and the bar of steps ran past the card's edge and off the
//    screen. The tabs ("Daily 0/3", "Weekly 0/3") keep 150px free for the reward, and a long quest's whole name
//    ("Win a match that lasts 10 of your turns") set the width of the card's column, wider than the card. That name, and
//    "First match of the day (3+ of your turns)", ended in "…" at 344 to 412 wide, so the goal was lost: a name must show
//    whole, and the card must keep one height while its slides turn. The card is the live page's own markup
//    (test-fixtures/play-quest-card-1220.html); each of its six slides is shown in turn.
//  - a mode's short line was cut with "…": "Matched CPU" at 344 and 1024 wide, "Card duelling roguelite" and "Summoner survival
//    run" at 344, 360 and 1024. And with Practice chosen its name broke inside the word ("Practic" over "e") at 344, 360 and
//    1024, and "Quick Play" at 900 (found by this test, the same on the live site). The hand is the markup play-menu.js draws,
//    with each mode chosen and the longest lines its states can show ("Finding a CPU…", "All 8 battles won").
// Each name and line must show whole, no word broken across lines (studio/standards.md U1), clear of the Play button and the
// "In the app" tag, the chosen card's words over the higher shade, and the page must not scroll sideways. A desktop browser:
// this checks the layout, not a phone; how readable the words are over the real art is measured apart (it needs the art).
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright';
import {playMenuMarkup} from './play-menu.js';

const root=process.cwd(),PROBE=!!process.env.PROBE;
// Phones tall (a folded Fold is 344 x 882) and short (360 x 640 with the browser's bar: the cards stop at their 150px floor), tablets, desktops.
const SIZES=(process.env.SIZES||'344x882,360x800,390x844,412x915,344x560,360x640,375x560,768x1024,900x900,1024x768,1280x800').split(',').map(s=>s.split('x').map(Number));
const index=await readFile(resolve(root,'index.html'),'utf8');
const sheets=[...index.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)].map(m=>m[1]);
assert(sheets.includes('play-menu.css')&&sheets.length>10,'the page\'s stylesheets are read from index.html');
const quest=await readFile(resolve(root,'test-fixtures/play-quest-card-1220.html'),'utf8');
const base={match:{format:'Standard',mode:'cpu',difficulty:'Medium'},browse:{query:''},profile:{signedIn:true,displayName:'A Player',username:'player'},decks:[],selected:null,selectedSource:null,importStatus:'idle',draft:{name:'',text:'',format:''},warnings:[],unresolved:[],busy:false};
const HANDS={quick:{stageMode:'quick'},'quick, finding a CPU':{stageMode:'quick',quickStatus:{busy:true}},practice:{stageMode:'practice'},friends:{stageMode:'friends'},
  story:{stageMode:'story'},'story, all won':{stageMode:'story',story:{won:8,done:true}}};
const page_html=hand=>{const home=playMenuMarkup(base,{view:'home',...hand}),end=home.lastIndexOf('</section>');assert(end>0);
  return `<!doctype html><html lang="en" data-theme="dark" style="color-scheme:dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${sheets.map(h=>`<link rel="stylesheet" href="/${h}">`).join('')}</head>
<body data-view="play" data-mode="play" data-game="mtg" class="glass"><div id="app" class="ready"><main id="content">${home.slice(0,end)}${quest}${home.slice(end)}</main></div></body></html>`;};

// Runs in the page: the quest card with each slide shown, then every mode card's name and line.
const measure=()=>{
  const R=e=>e.getBoundingClientRect(),out={overflow:document.documentElement.scrollWidth-innerWidth,quest:[],hand:[]};
  const card=document.querySelector('.pl-quest-card'),cs=getComputedStyle(card),slides=[...card.querySelectorAll('.pl-quest-slide')],tabs=[...card.querySelectorAll('.pl-quest-tab')];
  // A word whose letters sit on two lines is broken inside the word.
  const broken=el=>{const t=el.firstChild;if(!t||t.nodeType!==3)return [];const words=[],re=/\S+/g;let m;while((m=re.exec(t.data))){const r=document.createRange();r.setStart(t,m.index);r.setEnd(t,m.index+m[0].length);
    const tops=new Set([...r.getClientRects()].filter(x=>x.width>0).map(x=>Math.round(x.top)));if(tops.size>1)words.push(m[0]);}return words;};
  slides.forEach((s,i)=>{slides.forEach((t,j)=>{t.hidden=j!==i;t.classList.toggle('is-on',j===i);});tabs.forEach(t=>t.setAttribute('aria-pressed',String(t.dataset.questKind===s.dataset.questKind)));
    const c=R(card),inner=c.right-parseFloat(cs.borderRightWidth)-parseFloat(cs.paddingRight),q=k=>R(s.querySelector(k)),lab=s.querySelector('.pl-quest-label');
    out.quest.push({label:lab.textContent,inner,cardRight:c.right,height:c.height,row:q('.pl-quest-row').right,count:q('.pl-quest-count'),label_:q('.pl-quest-label'),steps:q('.pl-quest-steps').right,
      tabsEnd:R(tabs[tabs.length-1]).right,reward:q('.pl-quest-reward'),cut:lab.scrollWidth>lab.clientWidth+1||lab.scrollHeight>lab.clientHeight+1,brokenWords:broken(lab)});});
  for(const cardEl of document.querySelectorAll('.pl-hand-card')){const copy=cardEl.querySelector('.pl-hand-copy'),disc=cardEl.querySelector('.pl-hand-play'),tag=cardEl.querySelector('.pl-app-tag'),cr=R(cardEl),pr=R(copy);
    for(const el of copy.querySelectorAll('b,small')){if(getComputedStyle(el).display==='none')continue;
      out.hand.push({card:cardEl.dataset.stageMode,text:el.textContent,cutX:el.scrollWidth-el.clientWidth,cutY:el.scrollHeight-el.clientHeight,broken:broken(el),
        underDisc:!!disc&&(()=>{const d=R(disc),e=R(el);return e.right>d.left&&e.left<d.right&&e.bottom>d.top&&e.top<d.bottom;})(),
        underTag:!!tag&&R(el).top<R(tag).bottom,outside:pr.top<cr.top-0.5||pr.right>cr.right+0.5,
        // The chosen card's words stand over the art: above Play (the row of four) on the app's row shade, beside Play on a phone
        // on the shade held 110px up from the card's foot (its name and line reach four lines there).
        lowShade:!!disc&&(()=>{const bg=getComputedStyle(cardEl.querySelector('.pl-hand-shade')).backgroundImage;
          return pr.bottom<=R(disc).top?!/22%/.test(bg):innerWidth<900&&!/110px/.test(bg);})()});}}
  return out;};

const types={'.css':'text/css','.js':'text/javascript','.woff2':'font/woff2','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp'};
let html='';
const server=createServer(async(q,s)=>{try{const p=decodeURIComponent(new URL(q.url,'http://x').pathname);if(p==='/'){s.setHeader('Content-Type','text/html; charset=utf-8');return s.end(html);}
  const b=await readFile(resolve(root,'.'+p));s.setHeader('Content-Type',types[extname(p)]||'application/octet-stream');s.end(b);}catch{s.statusCode=404;s.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin=`http://127.0.0.1:${server.address().port}`;
const browser=await chromium.launch();
const faults=[];
try{const pg=await browser.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
  // Only this server: the mode pictures (Scryfall) are not needed to measure the words.
  await pg.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
  for(const [name,hand] of Object.entries(HANDS)){html=page_html(hand);
    for(const [w,ht] of SIZES){await pg.setViewportSize({width:w,height:ht});await pg.goto(origin+'/');await pg.evaluate(()=>document.fonts.ready);
      assert(await pg.evaluate(()=>{const f=[...document.fonts];return f.every(x=>x.status!=='loading')&&['Cinzel','DM Sans'].every(n=>f.some(x=>x.family.replace(/["']/g,'')===n&&x.status==='loaded'));}),'the site\'s own fonts (Cinzel, DM Sans) are loaded');
      const o=await pg.evaluate(measure),at=`${w} x ${ht}, ${name} chosen`;
      if(PROBE)console.log(at,JSON.stringify({overflow:o.overflow,quest:o.quest.map(x=>[x.label.slice(0,14),+(x.count.right-x.inner).toFixed(1),+(x.steps-x.inner).toFixed(1),+(x.reward.left-x.tabsEnd).toFixed(1)]),hand:o.hand.filter(h=>h.cutX>0||h.cutY>1||h.broken.length).map(h=>h.text)}));
      if(o.overflow>0)faults.push(`${at}: the page scrolls sideways by ${o.overflow}px`);
      for(const x of o.quest){const f=m=>faults.push(`${at}: quest "${x.label}": ${m}`);
        if(x.count.right>x.inner+0.5)f(`its count ends ${(x.count.right-x.inner).toFixed(1)}px past the card's inner edge`);
        if(x.steps>x.inner+0.5)f(`its bar ends ${(x.steps-x.inner).toFixed(1)}px past the card's inner edge`);
        if(x.row>x.inner+0.5)f('its row runs past the card');
        if(x.count.left<x.label_.right-0.5)f('its name runs under its count');
        if(x.tabsEnd>x.reward.left+0.5)f(`the tabs run ${(x.tabsEnd-x.reward.left).toFixed(1)}px under the reward`);
        if(x.reward.right>x.cardRight+0.5)f('the reward runs past the card');
        if(x.cut)f('its name is cut (it ends in "…")');if(x.brokenWords.length)f(`its name breaks inside "${x.brokenWords.join('", "')}"`);}
      const hs=o.quest.map(x=>x.height);if(Math.max(...hs)-Math.min(...hs)>0.5)faults.push(`${at}: the quest card changes height as its slides turn (${[...new Set(hs.map(h=>h.toFixed(1)))].join(', ')}px)`);
      for(const h of o.hand){const f=m=>faults.push(`${at}: ${h.card} card, "${h.text}": ${m}`);
        if(h.cutX>0||h.cutY>1)f('cut');if(h.broken.length)f(`word broken across lines: ${h.broken.join(', ')}`);
        if(h.underDisc)f('under the Play button');if(h.lowShade)f('without the higher shade behind it');if(h.underTag)f('under the "In the app" tag');if(h.outside)f('outside its card');}}}
  assert.deepEqual(errs,[]);
}finally{await browser.close();server.close();}
assert.deepEqual(faults,[],`\n${faults.join('\n')}`);
console.log(`PASS: Play home fits at ${SIZES.map(s=>s.join(' x ')).join(', ')}: the live quest card's six slides stay inside the card, each name whole, one card height, the tabs clear of the reward, and every mode's name and line (${Object.keys(HANDS).length} states) shows whole, no word broken, clear of the Play button and the "In the app" tag`);
