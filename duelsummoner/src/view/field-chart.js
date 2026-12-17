// Quick Look and the small sky disc. Inputs only come from the current
// run, its discovered cells and the published lines. No hidden loot scan.
import { SKY_PILLARS, SKY_CUTS, SKY_R, SKY_FLOOR_R, SKY_COPE, SKY_DAIS } from '../data/parks/desert-sky.js';
import { lineColours, targetLine, gateOf } from '../ui/line-pin.js';

const TAU = Math.PI * 2, ink = '#150f23', gold = '#f4cc80';
const path = (c,points) => {
  c.beginPath();
  for (let i=0;i<points.length;i++) i ? c.lineTo(...points[i]) : c.moveTo(...points[i]);
};
function ring(c,x,y,r,stroke,width=1,fill=null) {
  c.beginPath(); c.arc(x,y,r,0,TAU);
  if (fill) { c.fillStyle=fill; c.fill(); }
  if (stroke) { c.strokeStyle=stroke; c.lineWidth=width; c.stroke(); }
}
function trace(c,colour,w) { c.lineWidth=w; c.strokeStyle=colour; c.stroke(); }
function shape(c,fill,stroke,w) {
  c.closePath(); c.fillStyle=fill; c.fill();
  if (stroke) trace(c,stroke,w);
}
function tickRing(c,x,y,r,span,n,colour) {
  c.beginPath();
  for(let i=0;i<n;i++) {
    const a=TAU*i/n, R=r-(i%(n/8)===0?span:span*.35);
    c.moveTo(x+Math.cos(a)*r,y+Math.sin(a)*r);
    c.lineTo(x+Math.cos(a)*R,y+Math.sin(a)*R);
  }
  trace(c,colour,1.5);
}
function north(c) {
  c.save(); c.translate(55,68);
  ring(c,0,0,25,'#cfb68299',1,ink+'aa');
  ring(c,0,0,21,'#ddb27566');
  for (let i=0;i<4;i++) {
    const r=i===0?32:27;
    path(c,[[0,-r],[6,0],[0,0]]);shape(c,i===0?'#fffbde':'#d8af71');
    path(c,[[0,-r],[-6,0],[0,0]]);shape(c,i===0?'#f3c369':'#947352');
    c.rotate(Math.PI/2);
  }
  ring(c,0,0,4,gold,1.5,ink);
  c.textAlign='center'; c.font='bold 20px Georgia,serif'; c.fillStyle='#ffdeb0'; c.fillText('N',0,-38);
  c.restore();
}
function scaleBar(c,scale) {
  const d=112/scale, p=10**Math.floor(Math.log10(d)), units=p*(d>=5*p?5:d>=2*p?2:1), len=units*scale;
  c.save(); c.translate(32,610);
  c.fillStyle='rgba(18,12,28,.78)'; c.fillRect(-12,-33,len+24,45);
  c.fillStyle='#fff0ce'; c.textAlign='center'; c.font='600 19px sans-serif';
  c.fillText(units>=1000?(units/1000)+' km':units+' m',len*.5,-11);
  path(c,[[0,-6],[0,1],[len,1],[len,-6]]);trace(c,gold,2);
  c.restore();
}
export function chartBounds(p,b) {
  const x0=Math.min(b[0],p.x-64), x1=Math.max(b[2],p.x+64);
  const z0=Math.min(b[1],p.z-64), z1=Math.max(b[3],p.z+64);
  return {cx:(x0+x1)/2,cz:(z0+z1)/2,win:Math.min(33000,Math.max(240,Math.max(x1-x0,z1-z0)*1.25))};
}
export function vellum(c,size) {
  c.save(); c.scale(size/640,size/640);
  const bg=c.createRadialGradient(320,305,0,320,305,450);
  bg.addColorStop(0,'#40324c'); bg.addColorStop(.55,'#231c37'); bg.addColorStop(1,'#130f20');
  c.fillStyle=bg; c.fillRect(0,0,640,640);
  c.beginPath();
  for(let a=0;a<=640;a+=40) {
    c.moveTo(a+.5,0); c.lineTo(a+.5,640);
    c.moveTo(0,a+.5); c.lineTo(640,a+.5);
  }
  trace(c,'#f1c9ff11',1);
  // Brass inlay. The etching here has no relationship to undiscovered terrain.
  for(let n=0;n<8;n++) {
    c.save(); c.translate(320,320); c.rotate(n*TAU/8);
    path(c,[[0,-308],[13,-259],[0,-175],[-13,-259],[0,-308],[0,-462]]);
    trace(c,'#e8c99325',1.2);
    ring(c,0,-259,3,null,0,'#ffdc934d');
    c.restore();
  }
  for(const r of [112,198,274,281,311,367]) ring(c,320,320,r,'#eacd9538');
  tickRing(c,320,320,310,23,128,'#edcc9550');
  c.restore();
}

function bearing(c,x,y,size,colour,label,lit) {
  const cx=x-size/2,cy=y-size/2, d=Math.max(Math.abs(cx),Math.abs(cy)), R=size/2-39;
  const k=d>R?R/d:1, r=lit?20:17;
  c.save(); c.translate(size/2+k*cx,size/2+k*cy);
  if(k<1) {
    c.save(); c.rotate(Math.atan2(cy,cx));
    path(c,[[r+1,-8],[r+12,0],[r+1,8]]);shape(c,colour,ink,2);
    c.restore();
  }
  if(lit) ring(c,0,0,r+6,colour+'aa',1.6,ink+'aa');
  ring(c,0,0,r+1,ink,4,ink);
  ring(c,0,0,r,colour,2.4,lit?colour:ink);
  c.fillStyle=lit?ink:colour; c.font='bold 23px Georgia,serif'; c.textAlign='center';
  c.fillText(label,0,8);
  c.restore();
}
// Draw after fog and before the rider. A marker outside the chart points
// out from its edge. Only the next gate gets a dotted bearing.
export function chartLines(c,size,g,cx,cz,s) {
  c.save(); c.scale(size/640,size/640);
  const u=s*640/size, X=x=>320+(x-cx)*u, Z=z=>320+(z-cz)*u;
  const px=X(g.p.x), pz=Z(g.p.z);
  const routes=g.lines78?.routes || [], pin=targetLine(g);
  const draw=i=>{
    const L=routes[i], colour=L.done?'#baad94':lineColours[L.colour], lit=i===pin;
    const q=L.marks[gateOf(g.lines78,i)], x=X(q.x),y=Z(q.z);
    if(lit) {
      path(c,[[px,pz],[x,y]]);
      c.setLineDash([7,7]); trace(c,ink,5); trace(c,colour,2.7);c.setLineDash([]);
      path(c,L.marks.map(m=>[X(m.x),Z(m.z)]));trace(c,ink,5);trace(c,colour,2.2);
      for (const m of L.marks) ring(c,X(m.x),Z(m.z),4,ink,2,colour);
    }
    bearing(c,x,y,640,colour,L.done?'✓':String(i+1),lit);
  };
  north(c); scaleBar(c,u);
  for(let i=0;i<routes.length;i++) if(i!==pin) draw(i);
  if(routes[pin]) draw(pin);
  if(g.sky?.state==='mouth') bearing(c,X(g.sky.x),Z(g.sky.z),640,'#ffca78','✦',true);
  c.restore();
}

function skyCompass(c,yaw,x,z,big) {
  c.save();c.translate(x,z); c.rotate(-yaw);
  c.scale(big?1.25:2,big?1.25:2);
  path(c,[[0,-14],[9,10],[0,5],[-9,10]]); shape(c,'#fffbed',ink,3);
  c.restore();
}
// Sky starts over the last Mouth. Its centre is rounded to the nearest
// metre in enterSky. Derive it from the public snapshot on both hosts.
export function skyMap(c,size,g,yaw,big,A) {
  const S=g.sky;
  if (!S?.seals || S.state==='mouth' || !Number.isFinite(S.x+S.z)) return false;
  c.clearRect(0,0,size,size);
  if(big) vellum(c,size);
  c.save(); c.scale(size/640,size/640);
  const u=big?4.32:4.84, X=x=>320+x*u, W=x=>X(x-Math.round(S.x)), Z=z=>X(z-Math.round(S.z));
  c.globalAlpha=big?1:A*.7+.3;
  ring(c,320,320,SKY_R*u,'#b58a5e',3,'#725260');
  ring(c,320,320,SKY_COPE*u,'#ffd496',big?4:6,'#59354b');
  ring(c,320,320,SKY_FLOOR_R*u,'#e97f6b',2,'#342840');
  if(big) {
    tickRing(c,320,320,SKY_COPE*u-2,19,96,'#ffb18f92');
    for(const r of [22,38,49]) ring(c,320,320,r*u,'#efabd533',1.4);
    for(let i=0;i<8;i++) {
      c.save();c.translate(320,320);c.rotate(i*TAU/8);
      path(c,[[0,-44],[14,-125],[0,-212],[-14,-125],[0,-44]]);
      trace(c,'#efabd533',1.4);c.restore();
    }
  }
  const rail=pts=>{
    path(c,pts.map(q=>[X(q[0]),X(q[1])]));
    trace(c,ink,big?9:14); trace(c,'#f0bd79',big?4:7);
  };
  for(const arc of SKY_CUTS) rail(arc);
  for(let i=0;i<SKY_PILLARS.length;i+=2) rail(SKY_PILLARS.slice(i,i+2));
  for(const [x,z] of SKY_PILLARS) {
    c.save(); c.translate(X(x),X(z)); c.rotate(TAU/8);
    c.fillStyle=ink; c.strokeStyle='#f5c681'; c.lineWidth=big?2:4;
    c.fillRect(-9,-9,18,18);c.strokeRect(-9,-9,18,18);c.restore();
  }
  const r=SKY_DAIS.r;
  path(c,[[X(-r),320],[320,X(-r)],[X(r),320],[320,X(r)]]);
  shape(c,S.state==='won'?'#f9d46f':'#674555','#e5ba8b',3);
  c.globalAlpha=1;
  if(S.card && S.state!=='waves') {
    const x=W(S.card.x),z=Z(S.card.z);
    c.fillStyle='#cfa4ff';c.strokeStyle=ink;c.lineWidth=4;
    c.fillRect(x-10,z-16,20,32);c.strokeRect(x-10,z-16,20,32);
  }
  if(S.state==='fight') {
    for(let i=0;i<S.seals.length;i++) {
      const q=S.seals[i],x=W(q.x),y=Z(q.z),col=q.done?'#928394':'#82f1ef';
      if(big) {
        ring(c,x,y,5*u+4,col,2,ink);
        bearing(c,x,y,640,col,q.done?'✓':String(i+1),false);
      } else ring(c,x,y,21,ink,5,col);
    }
    const q=S.boss;
    if(q&&Number.isFinite(q.x+q.z)) {
      const x=W(q.x),y=Z(q.z),k=big?15:19;
      path(c,[[x,y-k],[x+k,y],[x,y+k],[x-k,y]]);
      shape(c,'#ff745d',ink,4);
    }
  }
  // native kitsnap represents the sim Set as a JSON list. Never infer
  // missing ground from a timer, especially when the game is paused.
  if (S.state==='waves' && S.fallen) for (const k of S.fallen) {
    const a=k*TAU/8, b=a+TAU/8;
    c.beginPath(); c.arc(320,320,(SKY_R+1)*u,a,b);
    c.arc(320,320,8*u,b,a,true); shape(c,'#120c21','#d86d61',big?2:4);
  }
  if(big) { north(c); scaleBar(c,u); }
  skyCompass(c,yaw,W(g.p.x),Z(g.p.z),big);
  c.restore(); return true;
}

// Keep the tap target below the bearing and above the touch buttons.
// Give back any desktop positioning on the first frame back on land.
export function fitSkyDisc(el,game,kit) {
  if (!game.sky?.seals) {
    if (el.dataset.sky78) {
      for (const k of ['width','height','top','right','bottom']) el.style.removeProperty(k);
      delete el.dataset.sky78;
    }
    return false;
  }
  const w=innerWidth,h=innerHeight, compact=w/h<1.4;
  const top=Math.ceil(Math.max(42,Math.min(h*.14,w*.099)))+6;
  const inset=Math.round(Math.max(9,Math.min(w,h)*.026));
  const size=Math.round(Math.min(133,Math.max(56,Math.min(h*(compact ? .15 : .18),w*.172))));
  let edge=w-inset;
  for (const b of kit?.touchRects?.() || []) {
    if (b.top<top+size+5 && b.bottom>top-5 && b.left>w*.6 && b.left<edge+5) edge=b.left-7;
  }
  const right=Math.round(w-edge);
  el.dataset.sky78='on';
  for (const [key,v] of [['top',top+'px'],['bottom','auto'],['right',right+'px'],['width',size+'px'],['height',size+'px']]) {
    if(el.style.getPropertyValue(key)!==v) el.style.setProperty(key,v,'important');
  }
  return true;
}
