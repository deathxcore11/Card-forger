// Native modal dialogs make outside UI inert. Keep feedback inside the active
// modal, and move it back when that dialog closes or its contents are replaced.
const managed=new Set();let observing=false,serial=0;
const order=new WeakMap();
// A later DOM sibling is not necessarily above an earlier dialog in the native
// top layer. Pack inspection deliberately keeps its dialog open underneath #sheet.
export function foregroundDialog(root=globalThis.document){
 const dialogs=[...(root?.querySelectorAll?.('dialog[open]')||[])];
 const active=dialogs.filter(d=>!d.hidden&&!d.classList?.contains('pack-under'));
 const focused=(root?.activeElement||root?.ownerDocument?.activeElement)?.closest?.('dialog[open]');
 return (active.includes(focused)?focused:null)||active.at(-1)||dialogs.at(-1)||null;
}
export function feedbackHost(doc=document){
 const dialogs=[...doc.querySelectorAll('dialog[open]')].filter(d=>{try{return d.matches(':modal');}catch{return true;}});
 const focused=doc.activeElement?.closest?.('dialog[open]');
 if(focused&&dialogs.includes(focused))return focused;
 return dialogs.sort((a,b)=>(order.get(a)||0)-(order.get(b)||0)).at(-1)||doc.body;
}
export function mountFeedback(node){
 if(!globalThis.document?.body||!node)return node;
 managed.add(node);const move=()=>{const host=feedbackHost();for(const el of managed){if(el.dataset.feedbackDone==='true'){managed.delete(el);continue;}const target=el.id==='toast'&&host===document.body?(document.getElementById('app')||host):host;if(el.parentElement!==target)target.append?.(el);}};
 move();
 if(!observing&&globalThis.MutationObserver){observing=true;new MutationObserver(records=>{for(const r of records){if(r.type==='attributes'&&r.target.tagName==='DIALOG'&&r.target.open)order.set(r.target,++serial);for(const n of r.addedNodes||[])if(n.nodeType===1){if(n.matches?.('dialog[open]'))order.set(n,++serial);for(const d of n.querySelectorAll?.('dialog[open]')||[])order.set(d,++serial);}}move();}).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['open']});}
 return node;
}
export function removeFeedback(node){if(!node)return;managed.delete(node);node.dataset.feedbackDone='true';node.remove();}
// A message must not rise under the finger. It shows above the bottom menu, where a list's rows stand, and it takes
// taps: the second of two quick taps on a row's minus button landed on the message's Undo and took the first one back
// (seen 16 Dec 2026 at 360 wide: pressed at 222,689; the message rose to 72,655-288,721, its Undo at 211,668-271,708).
// coversTap says whether a message's box, with the path it rises through, comes within a finger's reach of a press
// made a moment ago. A press older than that is not a finger still at work there.
export const TAP_FRESH_MS=1500,TAP_REACH=24;
export function coversTap(box,tap,now,{fresh=TAP_FRESH_MS,reach=TAP_REACH}={}){
 if(!box||!tap)return false;
 const age=now-tap.at;if(!(age>=0&&age<=fresh))return false;
 return tap.x>=box.left-reach&&tap.x<=box.right+reach&&tap.y>=box.top-reach&&tap.y<=box.bottom+reach;
}
let pressed=null;
const clock=()=>globalThis.performance?.now?.()??Date.now();
// The last press: where, when, and whether it was made on the message itself (its Undo button).
export function notePress(e,at=clock()){pressed={x:e.clientX,y:e.clientY,at,own:!!e.target?.closest?.('#toast')};}
globalThis.document?.addEventListener?.('pointerdown',e=>notePress(e),{capture:true,passive:true});
// Should the message that is about to show stand at the top of the page instead of rising from its foot?
// Only a message on the main page that rises from the foot is asked: inside a sheet or dialog, in the scanner (its
// message is part of the page there) and where the message already shows at the top, the answer is no.
// wasTop: where the message stood until now. A press on the message itself is answered where the message was.
export function messageAtTop(node,{wasTop=false,view=globalThis,now=clock()}={}){
 if(!pressed||node?.parentElement?.id!=='app'||!node.getBoundingClientRect||!view.getComputedStyle)return false;
 const age=now-pressed.at;if(pressed.own)return wasTop&&age>=0&&age<=TAP_FRESH_MS;
 const cs=view.getComputedStyle(node);if(cs.position!=='fixed')return false;
 const r=node.getBoundingClientRect();if(!r.width||r.top+r.height/2<(view.innerHeight||0)/2)return false;
 // The box is read as the message starts to rise: its resting place is higher by what is left of the rise.
 let rise=0;try{rise=new view.DOMMatrixReadOnly(cs.transform==='none'?undefined:cs.transform).m42||0;}catch{}
 return coversTap({left:r.left,right:r.right,top:Math.min(r.top,r.top-rise),bottom:Math.max(r.bottom,r.bottom-rise)},pressed,now);
}
