// Dunes 10 selector choreography. Keep the Fight 77 browser assets and decoder.
// Deck geometry is built from the existing board engine in memory.
import {decodeEwv3, blockGroup} from '../view/models.js';

const T = window.THREE;
const PI = Math.PI, sin = Math.sin;
export const labels = ['Kick up', 'Plant', 'Carve', 'Rise', 'Pivot', 'Bow'];
// Entrance type, playback rate, direction.
export const profiles = {
  wend: [0, 0.912, 1],
  juno: [0, 0.956, -1],
  pell: [0, 1, 1],
  corvin: [0, 1.044, -1],
  rook: [0, 1.088, 1],
  brann: [1, 0.912, 1],
  ashmaw: [1, 0.956, -1],
  hale: [1, 1, 1],
  mossmere: [1, 1.044, -1],
  thrum: [1, 1.088, 1],
  senna: [2, 0.912, 1],
  tessa: [2, 0.956, -1],
  ilse: [2, 1, 1],
  mira: [2, 1.044, -1],
  quill: [2, 1.088, 1],
  saba: [2, 1.132, -1],
  nemesh: [3, 0.912, 1],
  kinginyellow: [3, 0.956, -1],
  lookingsky: [3, 1, 1],
  choir: [3, 1.044, -1],
  matins: [3, 1.088, 1],
  hush: [4, 0.912, 1],
  gloam: [4, 0.956, -1],
  sorrel: [4, 1, 1],
  tether: [4, 1.044, -1],
  straw: [4, 1.088, 1],
  doorwright: [5, 0.912, 1],
  kael: [5, 0.956, -1],
  oren: [5, 1, 1],
  tallyman: [5, 1.044, -1],
  vesh: [5, 1.088, 1],
};

// Bake the card art directly into the top voxels. No transparent planes.
function deck(id,index,mats){
 const d=window.BOARD_DATA[id];if(!d)return null;
 const b=window.BOARDS.resolve(d.boards[index]||d.boards[0]),v=new V();
 window.BOARDS.boardVox(v,b);
 const {art}=window.BOARDS.paintFace(b);
 for(let z=0;z<11;z++)for(let x=0;x<23;x++){
   if(!v.get(x-11,1,z-5))continue;
   const i=(z*92+x*2)*4;
   if(art[i+3])v.put(x-11,1,z-5,(art[i]<<16)|(art[i+1]<<8)|art[i+2]|(art[i+3]===255?0x1000000:0));
 }
 const geo=meshV(v,[0,-.5,0]),g=new THREE.Group();
 for(const k of ['lit','glow'])if(geo[k]){
   const piece=new THREE.Mesh(geo[k],k==='lit'?mats.solid:mats.glow);
   piece.userData.deck=true;g.add(piece);
 }
 return g;
}
function colorize(geo,gray,board) {
 const a=geo.attributes.color.array;
 for(let i=0;i<a.length;i+=3){
   if(board) for(let j=i;j<i+3;j++) a[j]=Math.pow(a[j],1/2.2);
   if(gray){
     const y=.2126*a[i]+.7152*a[i+1]+.0722*a[i+2];
     // A charcoal-to-pewter scale with detail even in dark cloth and the undersides of decks.
     const v=.165+.445*Math.pow(y,.83);
     a[i]=a[i+1]=a[i+2]=v;
   }
 }
}
export function make(opt,data,mats) {
 const m=blockGroup(decodeEwv3(data),0,mats),p=m.p;
 const body=new T.Group(),pivot=new T.Group(),group=new T.Group();
 group.add(pivot);pivot.add(body);body.add(m.root);
 const b=deck(opt.id,opt.board,mats);
 if(p.trail)p.trail.parent.remove(p.trail);
 if(b){
   if(p.card)p.card.parent.remove(p.card);
   b.rotation.y=-PI/2;b.scale.setScalar(2/23);
   pivot.add(b);
   m.root.position.y=2.02*2/23-(p.legs?.position.y||.12);
 }else if(p.card)p.card.rotation.y=PI/2;
 const cfg=profiles[opt.id]||[0,1,1],a={opt,group,pivot,body,p,cfg,b,meshes:[],start:performance.now()};
 group.traverse(o=>{
   if(!o.isMesh)return;
   colorize(o.geometry,opt.locked,!!o.userData.deck);
   o.geometry.computeBoundingBox();
   a.meshes.push(o);
 });
 if (opt.id==='senna' && !opt.locked && !opt.calm) a.blink=eyelids(p.head,m.model.voxel/2);
 return a;
}
// Only animate the painted facets on the face. No extra geometry over the skin.
function eyelids(head, half) {
 const mesh=head?.children.find(m=>m.isMesh && m.material.isMeshLambertMaterial);
 if (!mesh) return;
 const {position:P,color:C,normal:N}=mesh.geometry.attributes, patch=[];
 for (let i=0;i<P.count;i+=6) {
   if (N.getZ(i)<.99 || Math.abs(P.getZ(i)/half-7)>.01) continue;
   const y=Math.round(P.getY(i)/half), x=Math.round(P.getX(i)/half);
   if (y<8 || y>9 || x<-5 || x>=5 || x===0 || x===-1) continue;
   if (Math.abs(P.getX(i+1)-P.getX(i)-half)>.0001) continue;
   patch.push({i,y,open:[C.getX(i),C.getY(i),C.getZ(i)]});
 }
 if (patch.length!==16) return;
 let last=0;
 return state=>{
   if(last===state)return;
   last=state;
   for(const {i,y,open} of patch) {
     const value=state===2 ? (y===8?[.21,.098,.12]:[.64,.405,.282]) : state && y===9?[.27,.128,.122]:open;
     for(let k=i;k<i+6;k++)C.setXYZ(k,...value);
   }
   C.needsUpdate=true;
 };
}
export function pose(a,at) {
 const {p,pivot,body,opt,cfg}=a,[kind,rate,side]=cfg;
 const calm=opt.calm,t=calm?0:at*rate;
 const s=calm?1:Math.min(t/.78,1), arc=sin(PI*s),pop=arc*arc;
 const wind=calm?0:Math.pow(1-s,3), hit=calm?0:Math.pow(Math.max(0,1-Math.abs(s-.78)*6),2);
 const breath=sin(t*2.14),sway=sin(t*1.37),swish=calm?0:sin(t*2.14-.68);
 const glance=calm?0:Math.pow(.5+.5*sin(t*.98-1.2),4);
 const gust=calm?0:sin(t*1.93-.9)*.6+.4*sin(t*3.55-.7);
 // Six beats: kick up, plant, carve, rise, pivot, bow. The stance always travels with the deck.
 const lift=[.135,.045,.053,.18,.075,.035][kind], twist=[.5,.24,.55,.37,.9,.24][kind];
 const pitch=[.15,-.047,.08,-.04,.10,.035][kind]*pop;
 const bank=[.035,.04,.19,.075,-.085,.03][kind]*side*pop;
 pivot.rotation.set(.023*breath+pitch,side*(twist*wind-.095*pop+.096*sway),bank+.027*swish,'YXZ');
 pivot.position.set(0,lift*pop+.046*breath-.027*hit,0);
 body.rotation.set((kind===5?.19:kind===1?.11:.045)*pop+.014*breath,-.05*pop*side,-.62*bank-.023*swish+.012*sway);
 body.scale.y=1-((kind===1?.061:.026)*hit+.016*wind);
 const headYaw=.43-.084*sway+side*(.18*wind-.105*pop)-.135*glance;
 if(p.head)p.head.rotation.set(-.10+.034*breath+.054*glance+(kind===5?.11:-.095)*pop,headYaw,-.035*sway-.052*glance,'YXZ');
 if(a.blink){
   const blink=Math.abs((t+1.8)%4.48-4.26);
   a.blink(blink<.055?2:blink<.098?1:0);
 }
 const reach=[.6,.31,.45,.53,.32,.24][kind]*pop;
 if(p.armL)p.armL.rotation.set(-.085-.074*breath-reach,.06*pop,.06+.052*swish+.24*pop);
 if(p.armR)p.armR.rotation.set(.078*breath-.19*pop-.055*glance,0,-.058-.056*swish-(kind===3?.42:.16)*pop);
 if(opt.id==='wend'&&p.armL) p.armL.rotation.z+=.32*pop;
 if(opt.id==='senna'&&p.armR)p.armR.rotation.x-=.54*pop;
 if(opt.id==='corvin'&&p.armR)p.armR.rotation.z+=.105*pop;
 if(p.arm)p.arm.rotation.z=.12*swish+.16*pop;
 if(p.scarf)p.scarf.rotation.set(.08*swish,.18*gust+.13*pop,-.15*pop+.052*breath);
 if(p.cape)p.cape.rotation.set(.092+.075*gust+.11*pop,.052*swish,.02*gust);
 if(p.tail)p.tail.rotation.set(.035+.05*gust,.14*swish+.17*pop,.06*gust);
 if(opt.id==='senna'){
   // The topmost pink streamer is part of the staff in her left hand.
   // Angle the wrist out from the shoulder to clear the face throughout the carve.
   if(p.armL && (!opt.model || opt.model==='d2-senna'))
     p.armL.rotation.set(-.04-.027*breath-.15*pop,.39-.04*sway,-.075+.025*swish);
   if(p.bow)p.bow.rotation.set(.075*swish,.11*gust,.095*swish+.12*pop);
   if(p.tail)p.tail.rotation.y+=.52*headYaw;
 }
 for(const n of ['wingL','wingR','wingAL','wingAR','wingBL','wingBR','wingCL','wingCR','wings']){
    if(p[n])p[n].rotation.y=(n.endsWith('R')?-1:1)*(.125*breath+.33*pop);
 }
 for(const n of ['pet','twin','halo','pages','ringA']){
   const o=p[n];if(!o)continue;
   o.position.y=o.userData.rest.pos.y+.037*swish+.072*pop;
   o.rotation.y=.052*sway+.18*side*pop;
 }
}
// Measure projected corners over the entrance, rather than zooming on each animation frame.

export function frame(a, cam, aspect) {
 cam.position.set(4.75,3.02,11.85);cam.lookAt(0,0,0);cam.updateMatrixWorld();
 const box=new T.Box3(),m=new T.Matrix4(),q=new T.Box3();
 for(const t of [0,.14,.28,.39,.5,.61,.74,1,1.5,2.1,2.9,3.6,4.1,4.8,5.2,6,7.5,8.2,9.9,11.2]){
   pose(a,t/a.cfg[1]);a.group.updateMatrixWorld(true);
   for(const o of a.meshes){
     m.multiplyMatrices(cam.matrixWorldInverse,o.matrixWorld);
     box.union(q.copy(o.geometry.boundingBox).applyMatrix4(m));
   }
 }
 const cw=box.max.x-box.min.x,ch=box.max.y-box.min.y;
 // A common set of boot and eye lines keeps the starters at one scale even
 // when a high pin, a cloak or a staff changes the bounds of the mesh.
 const half=Math.max(1.89,.5*cw/(aspect*.926),.5*ch/.91);
 const cx=Math.max(box.max.x-half*aspect*.93,Math.min(box.min.x+half*aspect*.93,0));
 const cy=Math.max(box.max.y-half*.92,Math.min(box.min.y+half*.92,1.37));
 cam.left=cx-half*aspect;cam.right=cx+half*aspect;cam.top=cy+half;cam.bottom=cy-half;cam.updateProjectionMatrix();
}
