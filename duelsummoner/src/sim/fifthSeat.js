// Five beats of language in the 120 m court. Every dangerous shape is
// stored here in world space. Both renderers read the very same geometry.
// The blue seals, victory card, Last Hand and Court gods keep their rules.
import { KEEPERS, seatNumber } from '../data/fifthSeat.js';
import { beatOf } from './beat.js';
import { sin,cos,atan2,length2 } from './dmath.js';
import { spawnEnemy } from './enemies.js';
import { heightAt } from './terrain.js';

const TAU = 6.283185307179586;
const range = (p,x,z) => length2(p.x-x,p.z-z);
const clamp = v => Math.min(1,Math.max(0,v));
const note = (g,d,name,tell) => g.emit('seatcue', g.sky.boss.x, g.sky.boss.z, tell?1:0,
  'BS_' + KEEPERS[d.n-1].sound + '_' + (name==='doubletoll'?'TOLL':name.toUpperCase()) + (tell ? '_TELL' : ''));

export function seatFace(g) {
  const n=seatNumber(g.opts.seat78,g.seed);
  if (!n || g.opts.map!=='ruins' || g.difficulty!=='hard' || g.mode!=='run') return null;
  return KEEPERS[n-1];
}

function addLine(S,d,x,z,a,l,y0,y1,type) {
  const dx=l*cos(a)*.5,dz=l*sin(a)*.5;
  const s=[S.cx+x-dx,d.floor+y0,S.cz+z-dz,S.cx+x+dx,d.floor+y1,S.cz+z+dz,'rail'];
  S.rails.push(s);
  d.lines.push({s,type,born:S.t});
}

export function seatStart(g,S,k) {
  const sp=S.boss;
  sp.look=k.id; sp.seat78=k.n; sp.name=k.name;
  // The existing gameplay radius and boss role remain authoritative.
  sp.face=Math.PI; sp.pface=sp.face;
  g.emit('arenaboss',sp.x,sp.z,0,k.id);
  const d=S.duel78={n:k.n, trial:!!g.opts.practice78, beat:0, next:4, seq:0, hit:0, tells:0, landed:0,
    floor:heightAt(S.cx,S.cz-21), lines:[], chunks:0, drops:[], action:null,
    cut:0, hours:0, bonus:0, lamp:0, mute:0, covered:0, silence:false,
    slams:g.rflow ? g.rflow.slams : 0, lastSeal:0, pulses:0, burst:-99, flash:-99, phase:1,
    h0:0,h1:0,h2:0,h3:0, grinds:0, manual:0, air:0, startX:0, startZ:0, guard:0};
  // New routes belong only to the arena. Both collision and drawing take
  // their rails from this list. Never mutate the park or its shared template.
  if (k.n===1) addLine(S,d,0,-14,0,27,1.15,1.15,'chain');
  if (k.n===2) {
    for (let i=0; i<4; i++) {
      const a=i*TAU/4;
      addLine(S,d,43*cos(a),43*sin(a),a+TAU/4,14,1.05,1.05,'hour');
    }
    addLine(S,d,0,-14,TAU/4,17,.55,3.35,'dial');
  }
  if (k.n===3) {
    addLine(S,d,-14,0,TAU/4,24,.85,2.0,'bone');
    addLine(S,d,14,0,TAU/4,24,.85,2.0,'bone');
  }
  if (k.n===4) {
    addLine(S,d,0,-14,TAU/4,9,.82,1.64,'gap');
    addLine(S,d,0,14,TAU/4,9,1.64,.82,'gap');
  }
}

function adds(g,S,d,kind,count) {
  let living=0;
  for (let i=0;i<g.en.max;i++) if (g.en.alive[i]) living++;
  // On a grave fill, or when the Arbiter calls the Moon mask, two of
  // the wave wear the hand-built coffin on their backs.
  let left=kind==='husk' && (d.n===3 || d.n===4) ? 2 : 0;
  for (let i=0;i<count && living<28;i++) {
    const a=(i+.5)*TAU/count+d.seq*.71, x=S.cx+cos(a)*31, z=S.cz+sin(a)*31;
    if (range(g.p,x,z)>7 && spawnEnemy(g,kind,{x,z,bearer:left>0})) {
      living++;
      if (left) left--;
    }
  }
}

// Each lost third of the armour reveals core light. Four named pieces
// shed at a time and a long piece settles into a new grindable line.
function fracture(g,S,d,B) {
  const ratio=B.hp/B.maxHp;
  while (d.chunks<3 && ratio<=(3-d.chunks)*.25) {
    const i=d.chunks++, a=(i+.25)*TAU/3;
    const x=cos(a)*28,z=sin(a)*28;
    d.drops.push({x:S.cx+x,z:S.cz+z,a,t:S.t});
    addLine(S,d,x,z,a+TAU/4,12,.77,.77,'armour');
    note(g,d,'chunk',false);
    g.emit('seatplate',d.n,i+1);
  }
  if (ratio<=.5 && d.phase===1) {
    d.phase=2; g.boss.phase=2; g.emit('bossphase',2);
  }
}

function call(g,S,d,B) {
  const spec=KEEPERS[d.n-1];
  const ix=d.seq%(d.phase===1?4:5), action=spec.attacks[ix];
  const k=action[2], p=g.p, a=atan2(p.z-B.z,p.x-B.x);
  const x=B.x,z=B.z;
  const delay=Math.max(action[1],1.4);
  const q=d.action={id:++d.seq, clip:action[0], kind:k, text:action[3], delay, start:d.beat, age:0,
    tell:0, strike:false, struck:0, done:false, x,z, a, dx:cos(a), dz:sin(a),
    tx:p.x, tz:p.z, r:0,r2:-80, span:0, life:0, wells:[], yaw:a};
  if (k==='grave'||k==='fist'||k==='judge') q.wells.push({x:p.x,z:p.z,r:k==='judge'?10:7});
  if (k==='graves'||k==='posts'||k==='surf') {
    const n=k==='posts'?4:8, radius=k==='surf'?19:26;
    for (let i=0;i<n;i++) {
      const ang=i*TAU/n+a;
      q.wells.push({x:S.cx+radius*cos(ang),z:S.cz+radius*sin(ang),r:k==='surf'?4:6});
    }
  }
  d.next+=8;
  d.tells++;
  note(g,d,q.clip,true);
  g.emit('seattell',d.n,ix,delay);
}

function strike(g,S,d,q) {
  q.strike=true;
  note(g,d,q.clip,false);
  const k=q.kind;
  if (k==='husk' || (k==='ring' && d.n===1)) {
    if (!d.silence) adds(g,S,d,'husk',Math.min(14,4+d.seq));
  } else if (k==='fill') adds(g,S,d,'husk',10);
  else if (k==='scarab') adds(g,S,d,'scarab',12);
  else if (k==='masks') adds(g,S,d,d.chunks%2 ? 'scarab':'husk',8);
  if (k==='judge') {
    let best=-1;
    for (const src in g.dealtLog) {
      const log=g.dealtLog[src]; let total=0;
      for (let i=0;i<log.length;i++) total+=log[i]||0;
      if (total>best) {best=total; d.resist=src;}
    }
    d.guard=20;
  }
  if (k==='surf' || k==='grave' || k==='graves') {
    // These marks are launch pockets on the flat. The board pumps them
    // into a transfer when crouched. The outside vert stays uninterrupted.
    d.pockets=q.wells;
    d.lift=d.beat+6;
  }
}

function weapon(g,S,d,q) {
  const p=g.p, k=q.kind, r=p.ride;
  const x=p.x-q.x,z=p.z-q.z, dist=length2(x,z);
  const high=p.y-heightAt(p.x,p.z)>.42, crouch=!!(r && r.crouch>.08);
  const age=q.age-q.delay, sweep=clamp(age/4), right=x*q.dz-z*q.dx, fore=x*q.dx+z*q.dz;
  q.life=age;
  let hurt=false, dmg=.08, second=false;
  if (k==='ring' || k==='double') {
    q.r=age*16; q.r2=k==='double' ? (age-1.25)*16 : -80;
    if (q.r2>=0 && !q.echo) { q.echo=true; note(g,d,'toll',false); }
    second=q.r2>=0 && Math.abs(dist-q.r2)<1.08;
    hurt=!high && (Math.abs(dist-q.r)<1.08||second);
    dmg=k==='double'?.125:.10;
  } else if (k==='line') {
    hurt=age<.48 && fore>0 && fore<78 && Math.abs(right)<2.6 && !high; dmg=.15;
  } else if (k==='arc') {
    hurt=age<.55 && dist<23 && fore>-dist*.23 && !crouch && !high; dmg=.15;
  } else if (k==='beam'||k==='eclipse'||k==='verdict') {
    q.yaw=q.a-.85+sweep*(k==='eclipse'?TAU:3.7);
    const t=x*cos(q.yaw)+z*sin(q.yaw), w=Math.abs(x*sin(q.yaw)-z*cos(q.yaw));
    q.span=k==='eclipse'?5.5:2;
    hurt=age<4 && t>0 && w<q.span && !high && !(r && r.grind);
    dmg=k==='beam'?.12:.19;
  } else if (age<.46) {
    for (const well of q.wells) {
      if (range(p,well.x,well.z)>=well.r) continue;
      hurt=!high && !(crouch && (k==='grave'||k==='graves'||k==='surf'));
      dmg=k==='fist'?.15:.08;
    }
  }
  const mask=second?2:1;
  if (hurt && !(q.struck&mask)) {
    q.struck|=mask;
    const before=p.hp;
    g.hurtPlayer(p.maxHp*dmg,true,S.boss.name);
    if (p.hp<before) d.landed++;
  }
  q.done=age>(k==='ring'||k==='double'?5.75:k==='beam'||k==='eclipse'||k==='verdict'?4.05:1.1);
}

// A signature line offers a second answer to the seal. It opens a damage
// window without spending a seal, so a failed attempt never strands a run.
// The original three stations remain the reliable way to open it for good.
function answer(g,S,d,dt) {
  const r=g.p.ride,p=g.p,B=S.boss;
  // Keep the reward clock in step with the open shield, even during a bail.
  const cooling=d.bonus>0;
  if (cooling) {
    d.bonus=Math.max(0,d.bonus-dt);
    if (!d.bonus) d.silence=false;
  }
  if (!r || !r.on || r.bailT>0) { d.covered=0; d.air=0; d.manual=0; return; }
  const ride=!!r.grind, v=Math.abs(r.speed);
  if (d.pockets && d.lift>d.beat && p.grounded && !ride && r.crouch>.06 && v>6) {
    for (const h of d.pockets) {
      if (h.used || range(p,h.x,h.z)>h.r*.93) continue;
      h.used=true;
      p.vy=10+Math.min(v*.13,4); p.grounded=false; r.crouch=0; r.charge=0;
      r.speed=Math.min(36,r.speed+3);
      d.pulses++;
      g.emit('perfectpop',p.x,p.z,p.y);
      break;
    }
  }
  const slams=g.rflow ? g.rflow.slams : 0;
  const landed=slams>d.slams;
  d.slams=slams;
  if (cooling) return;
  let success=false;
  if (d.n===1) {
    if (ride && r.grind.s===d.lines[0].s) d.covered+=dt*Math.min(49,r.grind.speed);
    else d.covered=0;
    if (d.covered>=13) { success=true; d.silence=true; d.covered=0; note(g,d,'silenced',false); }
  } else if (d.n===2 && ride) {
    for (let i=0;i<4;i++) if (r.grind.s===d.lines[i].s && r.grind.time>.11) d.hours|=1<<i;
    if (d.hours===15 && r.grind.s===d.lines[4].s && r.grind.time>.15) {
      success=true; d.hours=0; note(g,d,'noon',false);
    }
  } else if (d.n===3) {
    if (d.lamp>0) {
      d.lamp-=dt;
      if (range(p,d.lx,d.lz)<3) { d.lamp=0; success=true; note(g,d,'seal',false); }
    } else if (landed && range(p,B.x,B.z)<13) {
      d.lamp=15; d.lx=S.cx; d.lz=S.cz+7;
      note(g,d,'lanternfall',false);
    }
  } else if (d.n===4) {
    if (d.cut===0 && ride && r.grind.time>.24) d.cut=1;
    if (d.cut===1 && !p.grounded && !ride && range(p,S.cx,S.cz)>51 && p.y>d.floor+2.2) d.cut=2;
    if (d.cut===2) {
      if (!p.grounded && !ride) {
        if (!d.air) {d.startX=p.x; d.startZ=p.z;}
        d.air+=dt;
      } else {
        if (d.air>.36 && range(p,d.startX,d.startZ)>8) d.cut=3;
        d.air=0;
      }
    }
    if (d.cut===3 && r.manual && v>3) { d.manual+=dt; if (d.manual>.42) d.cut=4; }
    else d.manual=0;
    if (d.cut===4) { success=true; d.cut=0; note(g,d,'cards',false); }
  }
  if (success) {
    d.bonus=20; d.burst=S.t; d.hit++; d.guard=0;
    B.sealK=1;
    if (S.broken<S.seals.length) S.open=Math.max(S.open,20);
    g.emit('seatbreak',B.x,B.z,d.n);
    g.event('banner','Signature line · 20 seconds open');
  }
}

export function seatTick(g,S,dt) {
  const d=S.duel78,B=S.boss;
  if (!d || !B.alive) return;
  const bpm=beatOf(g).bpm;
  d.beat+=dt*Math.min(160,Math.max(60,bpm))/60;
  fracture(g,S,d,B);
  answer(g,S,d,dt);
  d.guard=Math.max(0,d.guard-dt);
  if (!d.action || d.action.done) {
    const a=atan2(g.p.x-B.x,g.p.z-B.z)-B.face;
    B.face+=Math.max(-2.8*dt,Math.min(2.8*dt,atan2(sin(a),cos(a))));
    if (d.beat>=d.next) call(g,S,d,B);
  }
  const q=d.action;
  if (q && !q.done) {
    q.age=d.beat-q.start;
    q.tell=clamp(q.age/q.delay);
    if (!q.strike && q.age>=q.delay) strike(g,S,d,q);
    if (q.strike) weapon(g,S,d,q);
  }
}
export function seatEnd(g,S) {
  const d=S.duel78;
  if (!d) return;
  note(g,d,'die',false);
  // No invisible grinds while taking the victory card or in the Last Hand.
  if (g.p.ride && g.p.ride.grind && d.lines.some(o=>o.s===g.p.ride.grind.s)) g.p.ride.grind=null;
  S.rails.length-=d.lines.length;
  d.lines.length=0;
  d.action=null; d.pockets=null;
}
