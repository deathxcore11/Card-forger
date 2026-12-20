// Presentation only. Both the native snapshots and the browser call this
// on an already paused game. Never dispatch a play action from the chart.
import { MAPS } from '../data/progress.js';
import { clock } from '../core/util.js';
import { thumbInto } from './thumbs.js';
import { pauseMat, statRows } from './pause.js';
import { lineColours, gateOf, toggleLine, targetLine } from '../ui/line-pin.js';

const $=id=>document.getElementById(id);
const escape=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
const figure=n=>Math.round(n||0).toLocaleString('en-US');
const label=(name,count='')=>'<div class="qlLabel"><span>'+name+'</span><b>'+count+'</b></div>';
const legend=rows=>'<div class="qlLegend">'+rows.map(([key,col,sh])=>'<div><i style="--t:'+col+'" class="'+(sh||'')+'"></i>'+key+'</div>').join('')+'</div>';
const land=legend([
  ['Chest or Stone','#fff'],['Tribute Shrine','#fff','ring'],
  ['Broker','#ffd23f'],['Altar','#c9a0ff'],
  ['Gate or danger','#ff7568'],['Used','#9a9aa2'],
  ['Dropped chest','#ffbc59','diamond'],['Park','#e3b04b','ring']
]);
const sky=legend([
  ['Keeper','#ff745d','diamond'],['Return card','#cfa4ff'],
  ['Live seal','#82f1ef','ring'],['Grind rail','#f0bd79']
]);
export function bearingText(p,q) {
  const dx=q.x-p.x,dz=p.z-q.z,metres=Math.round(Math.hypot(dx,dz));
  const face=['N','NE','E','SE','S','SW','W','NW'][(Math.round(4*Math.atan2(dx,dz)/Math.PI)+8)%8];
  return metres<2?'Here':face+' · '+figure(metres)+' m';
}
function entry(index,col,name,detail,action,enabled,on,done) {
  const tag=enabled?'button':'div';
  const attr=enabled?' data-track="'+index+'" aria-pressed="'+on+'"':'';
  return '<'+tag+attr+' class="qlLine'+(on?' on':'')+(done?' done':'')+'" style="--t:'+col+'">'+
    '<i>'+(done?'✓':index+1)+'</i><div><b>'+escape(name)+'</b><small>'+escape(detail)+'</small></div><em>'+action+'</em></'+tag+'>';
}
function courseNotes(g) {
  const s=g.lines78, pin=targetLine(g);
  if(g.sky?.state==='mouth') return label('The last Mouth')+
    '<p>Ride into the star to reach the Fifth Seat.</p><p>'+bearingText(g.p,g.sky)+'</p>';
  if(!s?.routes?.length) return '';
  const list=s.routes.map((L,i)=>{
    const here=pin===i,live=s.active===i;
    const action=L.done?'Banked':live?(s.n>=5?'Land':'Gate '+(s.n+1)+'/5'):here?'Unpin':s.active>=0?'':'Track';
    const detail=L.done?'5 gates':bearingText(g.p,L.marks[gateOf(s,i)]);
    return entry(i,lineColours[L.colour],L.name,detail,action,!L.done && s.active<0,here,!!L.done);
  }).join('');
  return label('Skate lines',s.earned+' / '+s.routes.length)+
    '<div class="qlRoutes">'+list+'</div>';
}
function seatNotes(g) {
  const s=g.sky;
  if(s.state==='won') return label('The Fifth Seat','Cleared')+
    '<p>Ride onto the violet card to return with the win.</p><p>For the Last Hand, hold Use at the altar for one bar.</p>'+sky;
  if(s.state==='waves') return label('The Last Hand')+
    '<p>Survive the waves. Cross the centre on the inner rails or take the long line around the lip.</p>';
  const names=['West wall','South-east rail','North-west rail'];
  const routes=(s.seals||[]).map((q,i)=>entry(i,'#82f1ef',names[i],q.done?'Broken':bearingText(g.p,q),
    q.done?'':q.hold>0?Math.min(99,Math.floor(100*q.hold/.8))+'%':i?'Grind':'Air',false,false,q.done)).join('');
  return label('Seal stations',(s.broken|0)+' / 3')+'<div class="qlRoutes">'+routes+'</div>'+
    '<p>Hold a trick in a ring for 0.8 s or ride 8 m through it mid-trick. Each break opens 10 s of full damage.</p>'+sky;
}
function refresh(g,redraw) {
  const notes=$('qlNotes'), scroll=notes.scrollTop;
  notes.innerHTML=g.sky?.seals ? seatNotes(g) :
    courseNotes(g)+label('Map key')+land+
    '<p class="qlExtra">North is up. Climb to reveal more ground.</p>';
  notes.scrollTop=scroll;
  for (const b of notes.querySelectorAll('[data-track]')) b.onclick=()=>{
    const i=Number(b.dataset.track), focus=b.classList.contains('pad78');
    toggleLine(g,i); refresh(g,redraw);
    if(focus) notes.querySelector('[data-track="'+i+'"]')?.classList.add('pad78');
    if(redraw) redraw();
  };
}
export function showQuick(g,tab,redraw) {
  for(const b of document.querySelectorAll('#qlTabs [data-qt]')) {
    const selected=b.dataset.qt===tab;
    b.classList.toggle('sel',selected);
    b.setAttribute('aria-pressed',String(selected));
  }
  const arena=g.sky?.seals, act=g.stage|0;
  const region=MAPS.find(m=>m.id===g.opts?.map);
  $('qlRegion').textContent=arena?'Sky arena':region?.name||'The Open Desert';
  $('qlStage').textContent=arena?'The Fifth Seat':
    g.mode==='classic'?'Quick duel':['Morning','Evening','Night'][act]||('Stage '+(act+1));
  $('qlTime').textContent=clock(Math.floor(g.t||0));
  const map=$('qlMap'), mat=$('qlBuild'), stats=$('qlStats');
  map.style.display=tab==='map'?'flex':'none';
  mat.style.display=tab==='build'?'block':'none';
  stats.style.display=tab==='stats'?'block':'none';
  if(tab==='map') {
    refresh(g,redraw);
    $('qlNotes').scrollTop=map.scrollTop=0;
    if(redraw) redraw();
  } else if(tab==='build') {
    const m=pauseMat(g);
    mat.innerHTML='<div class="qlBreak">Summons</div><div class="pmRow m">'+m.monsters+
      '</div><div class="qlBreak">Sleeves</div><div class="pmRow s">'+m.spells+
      '</div><div class="qlBreak">Items</div>'+m.items;
    for (const im of mat.querySelectorAll('[data-art]')) thumbInto(im,im.dataset.art);
    mat.scrollTop=0;
  } else {
    const totals=[['Level',g.level],['Kills',g.kills],['Coins',g.coins],['Health',g.p?.hp]];
    stats.innerHTML='<div class="qlTotals">'+totals.map(([k,v])=>'<div>'+k+'<b>'+figure(v)+'</b></div>').join('')+
      '</div>'+statRows(g,false);
    stats.scrollTop=0;
  }
}
export function quickPad(n,tab) {
  const scroll=tab==='map'?$('qlNotes'):tab==='build'?$('qlBuild'):$('qlStats');
  const nodes=tab==='map'?[...scroll.querySelectorAll('[data-track]')]:[];
  const old=nodes.findIndex(b=>b.classList.contains('pad78'));
  if(n==='a') { if(nodes.length) nodes[Math.max(0,old)].click(); return; }
  if(n!=='up' && n!=='down') return;
  const step=n==='up'?-1:1;
  if(!nodes.length) { scroll.scrollBy(0,step*.54*scroll.clientHeight); return; }
  const index=old<0?(step>0?0:nodes.length-1):(old+step+nodes.length)%nodes.length;
  nodes.forEach((b,k)=>b.classList.toggle('pad78',index===k));
  nodes[index].scrollIntoView({block:'nearest'});
}
export function quickKeys(current,changeTab) {
  window.addEventListener('keydown',e=>{
    const tab=current();
    if(!tab || e.ctrlKey || e.altKey || e.metaKey) return;
    const T=['map','build','stats'], k=e.code;
    if(k==='ArrowLeft' || k==='ArrowRight') changeTab(T[(T.indexOf(tab)+(k==='ArrowLeft'?2:1))%3]);
    else if(k==='ArrowUp'||k==='ArrowDown') quickPad(k==='ArrowUp'?'up':'down',tab);
    else if(k==='Enter'||k==='Space') {
      if(document.activeElement?.closest('#mapOverlay button')) return;
      if(!e.repeat) quickPad('a',tab);
    }
    else return;
    e.preventDefault(); e.stopImmediatePropagation();
  },true);
}
