// In-engine stagecraft for the four Fifth Seat bosses. The pose library,
// EWV3 part pivots, damage volumes and rails are shared by PC and native.
// Only view data is cached. No rig state or geometry goes into the game.
import { KEEPERS } from '../data/fifthSeat.js';
import { BLOCKS, blockGroup } from './models.js';
const T=window.THREE, PI=Math.PI, TAU=PI*2;
const DARK=0x282139, BRONZE=0xa86c42, LIGHT=0xffedb4, HIT=0xff484c, EDGE=0xff955a, AQUA=0x72ffe8;
const CAP=736;

function mount(mesh,k) {
  const rec=mesh.children[0] && mesh.children[0].userData.blk;
  if (!rec) return null;
  const bg=rec.bg, parts=Object.keys(bg.p).filter(s=>s!=='root');
  // The arena bodies were modelled facing +Z. Actor._blk flips the land
  // boss to face -Z. Use the pose's own authored facing once on this rig.
  bg.root.rotation.y=0;
  const M=window.DSMotion;
  const state={rec, parts, bg, clip:'', beat:0, posed:0, cr:{id:k.id,parts,act:'idle',actT0:0}};
  mesh.userData.courtRig=state;
  if (!M || !M.rig || !M.creature || !M.game) return state;
  const defs=window.DSArenaBodies || (window.DSArenaBodies={});
  if (!defs[k.id]) defs[k.id]={name:k.name,kind:'boss'};
  const C=M.creature(k.id,parts);
  if (!C) return state;
  state.rig=M.rig({g:bg.p.root,p:bg.p,anim:()=>{}},{anim:false,unit:bg.model.voxel||.12});
  rec.mot=true;
  return state;
}
function pose(actors,S,d,k,t,dt,calm) {
  const mesh=actors.specials.get(S.boss);
  if (!mesh) return;
  const h=mesh.userData.courtRig || mount(mesh,k);
  if (!h) return;
  const q=d.action, moving=q && q.age<q.delay+2, cr=h.cr;
  const act=moving?q.clip:'idle', stamp=moving?q.id:0;
  if (cr.act!==act || h.stamp!==stamp) {
    cr.act=act; cr.actT0=moving?q.start:0;
    h.stamp=stamp; cr.motion=null;
  }
  if (h.rig) {
    const M=window.DSMotion;
    // A one-beat wind-up still reads for at least 1.4 beats in the
    // game. Map this lead to the actual hit in the hand-authored clip.
    const lead=moving ? k.attacks.find(a=>a[0]===q.clip)[1] : 0;
    const beat=moving?q.start+Math.min(1,q.age/q.delay)*lead+Math.max(0,q.age-q.delay):d.beat;
    const P=M.game.creaturePose(cr,t,{beat,bpm:100,reduce:calm});
    if (P) {
      M.game.applyPose(h.rig,P,dt,{time:t,reduce:calm});
      h.clip=P.clip; h.beat=beat; h.posed++;
    }
  }
  const parts=h.bg.p;
  for (let i=1;i<=12;i++) {
    const c=parts['chunk'+i];
    if (c) c.visible=i>d.chunks*4;
  }
  if (d.n===4) for (let i=1;i<=4;i++) {
    if (parts['mask'+i]) parts['mask'+i].visible=i>d.cut && d.bonus<=0;
  }
  if (d.n===3 && parts.lantern) parts.lantern.visible=d.lamp<=0 && d.bonus<=0;
}

function makeView(actors) {
  const mesh=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial(),CAP);
  mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(CAP*3),3);
  mesh.count=0;
  const o=new T.Object3D(), col=new T.Color(), stones=[];
  let n=0;
  actors.scene.add(mesh);
  function put(x,y,z,sx,sy,sz,hue,yaw,roll) {
    if (n>=CAP || sx<=0 || sy<=0 || sz<=0) return;
    o.position.set(x,y,z);
    o.rotation.set(0,yaw||0,roll||0); o.scale.set(sx,sy,sz);
    o.updateMatrix(); mesh.setMatrixAt(n,o.matrix);
    col.setHex(hue); mesh.setColorAt(n,col);
    n++;
  }
  function ring(x,y,z,r,parts,h,col0,width,start,arc,factor) {
    const step=arc/parts, length=r*step*factor;
    for (let i=0;i<parts;i++) {
      const a=start+(i+.5)*step;
      put(x+Math.cos(a)*r,y,z+Math.sin(a)*r,width,h,length,col0,-a,0);
    }
  }
  function stone(i,x,y,z,lit) {
    let obj=stones[i];
    if (!obj && BLOCKS['ds-hour-stone']) {
      const body=BLOCKS['ds-hour-stone'];
      obj=stones[i]=blockGroup(body).root;
      obj.scale.setScalar(2.4/body.size.y); actors.scene.add(obj);
    }
    if (!obj) return;
    obj.visible=lit;
    obj.rotation.y=i*PI/2; obj.position.set(x,y,z);
  }
  function paths(S,d,k,t) {
    let i=0;
    for (const e of d.lines) {
      const l=e.s,x=l[0],z=l[2],dx=l[3]-x,dz=l[5]-z,y=l[1],dy=l[4]-y;
      const yaw=-Math.atan2(dz,dx), length=Math.hypot(dx,dy,dz), incline=Math.atan2(dy,Math.hypot(dx,dz));
      const dark=e.type==='hour' && (d.hours & (1<<i));
      const ink=dark?BRONZE:e.type==='armour'?LIGHT:k.ink;
      const xx=x+dx*.5, zz=z+dz*.5, yy=y+dy*.5;
      put(xx,yy-.15,zz,length,.25,.32,DARK,yaw,incline);
      put(xx,yy,zz,length,.105,.34,ink,yaw,incline);
      const count=e.type==='chain'?25:4;
      for (let j=0;j<=count;j++) {
        const u=j/count, px=x+dx*u,pz=z+dz*u,py=y+dy*u;
        if (e.type==='chain') {
          put(px,py-.34,pz,.72,j%2?.35:.54,j%2?.55:.26,j%2?BRONZE:LIGHT,yaw,0);
        } else if (j===0 || j===count || j===2) {
          const h=py-d.floor-.18;
          put(px,d.floor+h*.5,pz,.20,h,.24,DARK,yaw,0);
          put(px,d.floor+.12,pz,.54,.22,.66,BRONZE,yaw,0);
        }
      }
      if (e.type==='hour') {
        const a=i*PI/2;
        stone(i,xx+Math.cos(a)*2.1,d.floor,zz+Math.sin(a)*2.1,!dark);
        i++;
      }
      if (e.type==='chain') for (const side of [-1,1]) {
        const px=xx+side*13;
        put(px,d.floor+1,zz,.46,2,.45,BRONZE);
        put(px,d.floor+2.15,zz,.48,.48,.48,LIGHT,.6,PI/4);
      }
      if (dark) continue;
      const u=(t*.51)%1;
      put(x+dx*u,y+dy*u+.085,z+dz*u,.98,.095,.38,0xfff2cb,yaw,incline);
    }
    if (d.lamp>0) {
      const h=d.floor+1.4+.13*Math.sin(t*4);
      ring(d.lx,d.floor+.12,d.lz,2.9,24,.1,k.ink,.25,t,TAU,.77);
      put(d.lx,h,d.lz,.68,1,.68,LIGHT,t*2,0);
      for (const s of [-1,1]) put(d.lx,h+s*.55,d.lz,.93,.19,.93,BRONZE,t*2,0);
    }
  }
  function shards(S,d,k,t,calm) {
    for (let i=0;i<d.drops.length;i++) {
      const tr=d.drops[i], age=S.t-tr.t;
      if (age>1.65 || calm) continue;
      for (let j=0;j<12;j++) {
        const f=Math.max(0,Math.min(1,(age-.017*j)/(.75+.057*j)));
        const a=tr.a+Math.sin(j*7.1)*.21, h=3+1.25*(j%4);
        const px=S.boss.x*(1-f)+(tr.x+4*Math.sin(j*72))*f;
        const pz=S.boss.z*(1-f)+(tr.z+3*Math.cos(4*j))*f;
        const py=d.floor+h*(1-f)+17*f*(1-f);
        const w=(1-f*f)*(.42+.11*(j%5));
        put(px,py,pz,w,w*1.5,w*.58,j%3===0?k.ink:j%2?BRONZE:DARK,a+f*j,f*9);
      }
    }
  }
  function threats(S,d,k,t,calm) {
    const q=d.action, deck=d.floor+.125;
    if (d.pockets && d.lift>d.beat) for (const p of d.pockets) {
      if (p.used) continue;
      ring(p.x,deck,p.z,p.r*.96,16,.14,AQUA,.18,t,TAU,.76);
      for (let i=0;i<3;i++) {
        const ht=((t*1.4+i*.33)%1)*1.65;
        put(p.x,deck+ht,p.z,.35,.32,.35,AQUA,.8,PI*.25);
      }
    }
    if (!q || q.done) return;
    const x=q.x, z=q.z, moving=q.strike, warn=moving?HIT:EDGE;
    // A contracting line is the countdown to every strike.
    if (!moving) {
      ring(x,deck,z,6.8-q.tell*3.4,36,.12,LIGHT,.2,t,TAU,.7);
      ring(x,deck+.04,z,3.38,36,.1,HIT,.24,0,TAU,1);
      put(x,d.floor+13+.15*Math.sin(4*t),z,.95,.95,.46,EDGE,t,PI*.25);
    }
    if (q.kind==='husk'||q.kind==='scarab'||q.kind==='fill'||q.kind==='masks') {
      ring(S.cx,deck,S.cz,31,84,.18,moving?AQUA:k.ink,.34,0,TAU,.53);
    } else if (q.kind==='line'||q.kind==='beam'||q.kind==='verdict'||q.kind==='eclipse') {
      const spin=q.kind!=='line';
      const a=moving?q.yaw:spin?q.a-.85:q.a;
      const dx=Math.cos(a),dz=Math.sin(a),half=spin?(q.kind==='eclipse'?5.5:2):2.6;
      const reach=reachToRim(S,x,z,dx,dz);
      for (const side of [1,-1]) {
        put(x+dx*reach*.5+side*dz*half,deck,z+dz*reach*.5-side*dx*half,reach,.16,.25,warn,-a);
      }
      const h=moving?.55:.13;
      put(x+dx*reach*.5,deck,z+dz*reach*.5,reach,h,2*half,moving?0x982e53:0x472448,-a);
      for (let j=3;j<reach-2;j+=3.6) {
        const b=moving?.25:.10;
        put(x+dx*j,deck+h*.6,z+dz*j,1,b,.33,moving?LIGHT:EDGE,-a);
      }
    } else if (q.kind==='ring'||q.kind==='double') {
      if (!moving) {
        ring(x,deck,z,8,48,.18,EDGE,.3,t*.6,TAU,.66);
      } else for (const r of [q.r,q.r2]) {
        if (r<.22 || r>79) continue;
        const count=Math.min(124,24+Math.ceil(r*1.75));
        ring(x,deck+.1,z,r,count,.37,HIT,.84,0,TAU,1.03);
        ring(x,deck+.33,z,r-.22,count,.18,LIGHT,.31,0,TAU,.98);
        ring(x,deck,z,r-1,count,.09,BRONZE,.42,0,TAU,.65);
        if (!calm) for (let j=0;j<40;j++) {
          const a=TAU*j/40, f=(t*2.4+j*.39)%1;
          put(x+(r-2*f)*Math.cos(a),deck+.43+1.18*Math.sin(f*PI),z+(r-2*f)*Math.sin(a),
            .12,.36*(1-f),.15,j%2?LIGHT:HIT,a,f*.89);
        }
      }
    } else if (q.kind==='arc') {
      const arc=3.605, start=q.a-arc*.5;
      ring(x,deck,z,23,48,.12,warn,.3,start,arc,.88);
      for (let i=3;i<=23;i+=3) ring(x,deck,z,i,18,.08,moving?EDGE:0x9e4b47,.2,start,arc,.41);
      if (moving) {
        const a=start+arc*Math.min(1,q.life/.55);
        put(x+11.5*Math.cos(a),deck+1.16,z+11.5*Math.sin(a),23,.32,.44,LIGHT,-a);
      }
    } else for (const p of q.wells) {
      ring(p.x,deck,p.z,p.r,24,.18,warn,.32,0,TAU,1.02);
      if (!moving) {
        ring(p.x,deck,p.z,p.r*q.tell,24,.08,LIGHT,.18,t,TAU,.67);
        put(p.x,deck,p.z,1.9,.11,.35,HIT,.78);
        put(p.x,deck,p.z,1.9,.11,.35,HIT,-.78);
      } else {
        const pulse=Math.max(0,Math.sin(PI*Math.min(1,q.life/1.10)));
        const h=pulse*(q.kind==='posts'?6:2);
        for (let i=0;i<8;i++) {
          const a=TAU*i/8,r=p.r*.72;
          put(p.x+Math.cos(a)*r,deck+h*.5,p.z+Math.sin(a)*r,.9,h,.96,i%3?k.ink:HIT,-a);
        }
      }
    }
  }
  function reachToRim(S,x,z,dx,dz) {
    const u=x-S.cx,v=z-S.cz, a=u*dx+v*dz;
    return Math.sqrt(Math.max(0,3600-u*u-v*v+a*a))-a;
  }
  return {mesh,draw(S,d,k,t,calm){
    n=0; mesh.visible=!!d;
    for (const obj of stones) obj.visible=false;
    if (d) { paths(S,d,k,t); shards(S,d,k,t,calm); threats(S,d,k,t,calm); }
    mesh.count=n;
    mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;
  }};
}


// The last Mouth rises at the actual entry point. The four-bar score
// belongs to the sound director (skymouth / skyenter). A fast approach
// can cut the animation short, it never locks the sim or takes control.
function gateView(actors,game,S,dt) {
  const id='pt-desert', body=BLOCKS[id], M=window.DSMotion;
  let gate=actors._seatGate;
  if (!S || S.state!=='mouth' || !body) {
    if (gate && gate.bg.root.visible) gate.bg.root.visible=false;
    return;
  }
  if (!gate) {
    const bg=blockGroup(body), parts=Object.keys(bg.p).filter(n=>n!=='root');
    gate=actors._seatGate={bg,cr:{id,parts,act:'open',actT0:0},clock:0};
    if (M && M.creature && M.rig && M.game) {
      const defs=window.DSArenaBodies || (window.DSArenaBodies={});
      defs[id]={name:'The last Mouth',kind:'prop'};
      if (M.creature(id,parts)) gate.rig=M.rig({g:bg.p.root,p:bg.p,anim:()=>{}},{anim:false,unit:body.voxel});
    }
    actors.scene.add(bg.root);
  }
  if (gate.arm!==S.at78 || gate.x!==S.x || gate.z!==S.z) {
    gate.arm=S.at78; gate.x=S.x; gate.z=S.z; gate.clock=0; gate.last=0; gate.cr.motion=null;
    gate.bg.root.rotation.y=S.yaw78 || 0;
    gate.bg.root.position.set(S.x,S.y78,S.z);
  }
  gate.bg.root.visible=true;
  if (!gate.rig) return;
  const bpm=game.beat ? game.beat.bpm : 84;
  const time=Math.max(0,game.t-S.at78), calm=!!window.__dsCalm;
  const distance=Math.hypot(game.p.x-S.x,game.p.z-S.z);
  const fast=Math.max(0,Math.min(1,(53-distance)/28));
  const first=Math.min(8,time*8/S.down78);
  const rest=Math.max(0,time-S.down78)*bpm/60;
  gate.clock=Math.max(gate.clock,first+rest,fast*9.9);
  gate.last=time;
  const b=gate.clock;
  gate.cr.act=b<16?'open':'idle';
  const P=M.game.creaturePose(gate.cr,time,{beat:b,bpm,reduce:calm});
  if (P) { M.game.applyPose(gate.rig,P,dt,{time,reduce:calm}); gate.clip=P.clip; }
}

export function drawSeat(actors,game,dt) {
  const S=game.sky, d=S && S.state==='fight' ? S.duel78 : null;
  if (S || actors._seatGate) gateView(actors,game,S,dt);
  if (!d && !actors._courtLights) return;
  const k=d?KEEPERS[d.n-1]:null, calm=!!window.__dsCalm;
  if (!actors._courtLights) actors._courtLights=makeView(actors);
  if (d) pose(actors,S,d,k,S.t,dt,calm);
  if (d || actors._courtLights.mesh.visible) actors._courtLights.draw(S,d,k,S?S.t:0,calm);
}
