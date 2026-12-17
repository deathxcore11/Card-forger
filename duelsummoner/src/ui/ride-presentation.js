import { selectedLine } from './line-pin.js';

// HUD and pause presentation shared by the PC and the Android WebView.
// Only small numeric fields from the sky state cross the host bridge.
export const inSeat = g => !!(g && g.sky && g.sky.state && g.sky.state !== 'mouth');
const mmss = t => Math.floor(t/60) + ':' + String(Math.floor(t%60)).padStart(2,'0');

// A short answer during wind-up. The long ability names stay in the
// menus. At speed, show the move and the live beat countdown.
function counter(d) {
  if (!d) return 'The Fifth Seat';
  if (d.bonus>0) return 'Signature · '+Math.ceil(d.bonus)+'s';
  if (d.n===1) return d.covered>0?'Chain · '+Math.min(13,Math.floor(d.covered))+' / 13 m':'Grind the chain';
  if (d.n===2) {
    let n=0;
    for (let i=0;i<4;i++) if (d.hours & (1<<i)) n++;
    return n===4?'Ride the dial':'Hour rails · '+n+' / 4';
  }
  if (d.n===3) return d.lamp>0?'Catch the lantern':'Slam by the shovel';
  return ['Grind a rail','Air the pipe','Cross an 8 m gap','Hold a manual'][d.cut|0] || 'The Fifth Seat';
}

export function arenaHud(g) {
  if (!inSeat(g)) return null;
  const s = g.sky, p = g.p, won = s.state === 'won', waves = s.state === 'waves';
  const seals = s.seals || [], all = seals.length > 0 && s.broken >= seals.length;
  const open = s.open > 0 || all, active = !open && !won && !waves;
  let next = -1, range = Infinity, charge = 0;
  if (active) for (let i = 0; i < seals.length; i++) {
    const q = seals[i];
    if (!q || q.done) continue;
    const r = Math.hypot(q.x - p.x,q.z - p.z);
    if (r < range) { range = r; next = i; charge = q.hold || 0; }
  }
  const d=s.duel78, q=d && d.action;
  const warning=q && !q.done && !q.strike && !won && !waves;
  const to = next >= 0 ? seals[next] : won ? s.card : open && !waves ? s.boss : null;
  const cap=warning ? q.text+' · '+Math.max(1,Math.ceil(q.delay-q.age)) : counter(d);
  const yaw = to ? Math.atan2(to.x-p.x,p.z-to.z) + (g.camYaw || 0) : 0;
  const angle = Math.round(yaw * 180 / Math.PI);
  const instruction = next === 0 ? 'Air the west lip' : 'Grind the lit rail';
  const label = waves ? 'LAST HAND' : won ? 'VICTORY' : open ? 'OPEN' : 'SEALS';
  const clockN = waves ? mmss(g.lastHand && g.lastHand.t || 0) : won ? '✦' : all ? '3 / 3' : s.open > 0 ? Math.ceil(s.open) + 's' : (s.broken|0) + ' / 3';
  const course = waves ? 'Hold the rim' : won ? 'Card home  ·  Centre for Last Hand'
    : open && to ? 'Attack  ·  '+Math.round(Math.hypot(p.x-to.x,p.z-to.z))+' m' : all ? 'All seals broken' : open ? 'Stay close to attack'
    : next < 0 ? 'The Fifth Seat' : instruction + '  ·  ' + Math.round(range) + ' m';
  return {clockL:label, clockN, stagePct:won || waves || all ? 100 : open ? Math.min(100,Math.round(s.open * (d && d.bonus>0?5:10))) : Math.round(charge * 125),
    areaOn:false, area:'', bossCap:cap, danger78:!!warning, course, target:!!to, angle, shieldDown:open || won};
}

// SCR-32. The inner five arcs are the actual gears; the rose hairline
// follows the live Special charge and drains smoothly on a spend.
// An unstarted line calls only from the rider's field of view. Once they
// cross its first gate it owns the bearing through the landing or bail.
export function courseHud(g) {
  const s = g.lines78, muted = { lineOn:false }, tracked = selectedLine(g);
  if (g.sky && g.sky.state==='mouth' && g.p) {
    const dx=g.sky.x-g.p.x,dz=g.p.z-g.sky.z;
    return {lineOn:true,lineName:'The last Mouth',lineStyle:1,lineAim:true,lineDone:false,
      lineAction:'Ride into the sky · '+Math.round(Math.hypot(dx,dz))+' m',lineFill:100,
      lineAngle:Math.round((Math.atan2(dx,dz)+(g.camYaw||0))*180/Math.PI)};
  }
  if (!s || !s.routes || !g.p || g.sky || g.intro || g.duelOn || g.bossKilled) return muted;
  const result = s.show > g.t && s.last >= 0, active = s.active >= 0;
  const p = g.p;
  let leader = -1, best = Infinity, range = 0, heading = 0;
  for (let i = 0; i < s.routes.length; i++) {
    const L = s.routes[i];
    if (result ? i !== s.last : active ? i !== s.active : L.done) continue;
    const q = L.marks[active ? Math.min(4,s.n) : 0];
    if (!q) continue;
    const d = Math.hypot(q.x-p.x,q.z-p.z), a = Math.atan2(q.x-p.x,p.z-q.z)+(g.camYaw||0);
    const dot = Math.cos(a);
    if (!active && !result && (tracked >= 0 ? i !== tracked : d>525 || dot<.46 && d>38 || dot<-.16)) continue;
    const w = d*(1.65-dot);
    if (w<best) { best = w; range = d; leader = i; heading = a; }
  }
  if (leader < 0) return muted;
  const L = s.routes[leader], clear = result && s.result === 'banked';
  const count = clear ? 5 : s.n, bank = active && count===5;
  const action = clear ? 'Banked  ·  '+s.earned+'/'+s.routes.length+' lines'
    : result ? 'Line broken' : bank ? 'Land the combo' : active ? 'Gate '+(s.n+1)+'/5'
    : range < 78 ? 'Ride 5 gates' : tracked === leader ? 'Tracking' : 'Skate line';
  return { lineOn:true, lineAim:!result&&!bank, lineName:L.name, lineStyle:L.colour,
    lineAction:action+(!result&&!bank ? '  ·  '+Math.round(range)+' m' : ''),
    lineAngle:Math.round(heading*180/Math.PI), lineDone:clear,
    lineFill:count*20 };
}

export const coursePlate = `<div class="abs line78" data-on="lineOn:on">
  <i data-on="lineAim:aim"><svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
  <path d="M16 1 31 16 16 31 1 16Z" stroke="currentColor" opacity=".55"/>
  <path d="M16 6 23 22 16 19 9 22Z" fill="currentColor"/></svg></i>
  <div><small data-t="lineAction"></small><b data-t="lineName"></b>
  <div class="gate78"><u data-w="lineFill"></u></div></div></div>`;

// The two visible halves of the dial are the six seconds between
// choruses. Only show them once a summon has actually joined a landing.
export function chorusHud(g) {
  const r=g.p && g.p.ride;
  if (!r || !r.on || !(r.volleyT>0) || !(g.t>=r.volleyT)) return {wings:0,chorus78:''};
  const age=g.t-r.volleyT;
  return {wings:1+Math.min(6,Math.floor(age)),chorus78:age<1.12?'Chorus':age>=6 && age<6.86?'Ready':''};
}
export const dial = `<div class="hb hflow">
    <i class="fanfold" aria-hidden="true">${[0,1].map(side=>`<u class="quill${side}">${[0,1,2].map(i=>`<i class="plume${i}"></i>`).join('')}</u>`).join('')}</i>
    <small class="chorus78" data-t="chorus78"></small>
    <svg viewBox="0 0 56 56" fill="none" aria-hidden="true">
     <circle class="dial-base" cx="28" cy="28" r="22"/>
     ${[0,1,2,3,4].map(i => `<circle class="dial-step" cx="28" cy="28" r="21" pathLength="100" stroke-dasharray="17.8 82.2" transform="rotate(${-86+i*72} 28 28)" data-on="fp${i}:on"/>`).join('')}
     <circle class="dial-charge" cx="28" cy="28" r="26" pathLength="100" stroke-dasharray="100" transform="rotate(-90 28 28)"/>
    </svg>
    <span class="hnum" data-t="flowX">×1</span>
    <span class="hlab gold" data-t="rideLine"></span>
  </div>`;

export const seatPointer = `<div class="abs seat-tip" data-on="target:point">
  <svg viewBox="0 0 32 32" aria-hidden="true" fill="none"><circle cx="16" cy="16" r="15" stroke="currentColor" opacity=".5"/>
  <path fill="currentColor" d="M16 4 24 24 16 20 8 24Z"/></svg><span data-t="course"></span></div>`;

export function mountRideStyle() {
  const style = document.createElement('style');
  style.textContent = `
    body.last-mouth.kit-hud :is(#rideHint,#rite,#nextEvent,#hint,#frenzy){display:none!important}
    body.at-seat.kit-hud #minimap { border-radius:50%!important; border:1px solid #f6d591aa!important; image-rendering:auto!important; background:#130f2155!important }
    body.at-seat.kit-hud :is(#rideHint,#rite,#strip,#nextEvent,#hint,#frenzy,#chainHint){display:none!important}
    /* The pointer is released by menus. The desktop prompt belongs in
       the right gutter above the Sleeve row, clear of riding tips. */
    body.kit-hud #hint:not(:empty){
      top:auto!important;left:auto;right:2.5vh;bottom:17vh;transform:none;
      max-width:26vw;border-radius:.75vh;border:1px solid #ffdea655;
      padding:.76vh 1.55vh .84vh 4.05vh;color:#ffefd3;text-shadow:none;
      background:linear-gradient(110deg,#221c38e6,#19142ac9);
      box-shadow:0 .3vh 1.1vh #180e2944;
      font:650 clamp(11px,1.8vh,19px)/1.35 var(--sans,sans-serif);letter-spacing:.01em
    }
    body.kit-hud #hint:not(:empty)::before{
      content:"";position:absolute;left:1.33vh;top:50%;transform:translateY(-50%);
      width:1.18vh;height:1.78vh;border:1.5px solid #ffcf81;border-radius:1vh;
      background:linear-gradient(#ffcf81,#ffcf81) no-repeat center 22% / 1.5px .56vh
    }
    /* Leave the rider's eyes visible throughout a Chorus. Position the
       open chevron from the same interpolated board as the camera. */
    body.kit-hud #duelMarker{
      width:clamp(11px,2.52vh,24px);height:clamp(6px,1.39vh,13px);
      transform:translate(-50%,calc(-100% - .7vh));border:0;
      filter:drop-shadow(0 .18vh .06vh #24162f) drop-shadow(0 0 3px #512841)
    }
    body.kit-hud #duelMarker::after{
      content:"";position:absolute;inset:0;
      background:linear-gradient(#fff9c9,#ffbc40);
      clip-path:polygon(0 0,50% 46%,100% 0,100% 40%,50% 100%,0 40%)
    }
    body.kit-hud #tags .wtag{
      border:1px solid #f6cd904a!important;border-inline-start:2px solid currentColor!important;
      background:linear-gradient(115deg,#201934ed,#19152ad1)!important;
      box-shadow:0 .36vh 1.4vh #110a283e!important;border-radius:0 .8vh .8vh 0!important;
      padding:.76vh 1.66vh!important;font-size:clamp(11px,1.8vh,18px);line-height:1.24;
      font-weight:640;letter-spacing:.006em;text-shadow:none;
    }
    body.kit-hud #minimap{
      clip-path:none!important;border-radius:1.08vh!important;outline:1px solid #ffe1a688;outline-offset:1px;
      border:1px solid #302038bd!important;box-shadow:0 .32vh 1.2vh #110c2942!important
    }
    body.kit-hud #topright{padding:0;min-width:0}
    @media (min-height:520px) and (min-width:780px){body.kit-hud #topright{right:16px;top:11.5vh!important}}
    body.kit-hud #topright #rite:not(:empty){
      font-weight:600;letter-spacing:.012em;color:#fff2de;text-shadow:0 1px 2px #1b103a91;
      background:linear-gradient(90deg,#1d163300,#1d1732a1 30%,#1e172ec9);
      border-right:2px solid #edc17b;padding:.73vh 1.3vh .84vh .36vh;
      border-radius:.8vh 0 0 .8vh;line-height:1.39;font-size:clamp(11px,1.84vh,19px)
    }
    body.kit-hud #rite .tick{color:#ffcd79}
    body.kit-hud #rite .done .tick{color:#86ead0}
    @media (max-height:520px){
      body.kit-hud #topright #rite:not(:empty){width:max-content;max-width:100%;box-sizing:border-box;margin-left:auto;padding:.45vh 1.1vh;line-height:1.22;font-size:clamp(10px,2.66vh,13px)}
    }
    body.kit-hud :is(#prompt,#rideHint,#fusion){border:1px solid #ebc27a90!important;border-radius:.6vh;background:#121328db!important;color:#fff1cf!important;font-weight:600;text-shadow:none;box-shadow:0 2px 8px #160e263d}
    body.kit-hud #rideHint{font-size:clamp(11px,1.9vh,20px)!important}
    body.kit-hud #speedlines{background:repeating-conic-gradient(from 8deg at 50% 52%,#fff4c200 0 6deg,#ffebcb1f 6.08deg 6.53deg,#ffe0c900 6.57deg 12deg,#ffdac314 12.14deg 12.45deg,#fffcdc00 12.51deg 15deg);mask-image:radial-gradient(ellipse at center,transparent 48%,#000 83%),linear-gradient(transparent 9%,#000 29% 74%,transparent 92%);mask-composite:intersect}
    body.kit-hud #speedlines,body.kit-hud #rideHint{pointer-events:none}
    body.kit-hud #rideHint{border-bottom:0!important;background:linear-gradient(90deg,transparent,#1d1730cc 12% 88%,transparent)!important;border:0!important;border-radius:0!important;padding:.65em 1.7em;letter-spacing:.018em;box-shadow:none!important}
    body.kit-hud #rideHint:empty{display:none!important}
  `;
  document.head.appendChild(style);
}

// Scrolling a focused card must move its row only. The root contains
// off-screen transitions and a drawer. A scrolled HUD would expose both.
export const rideArt = `
.dsui.role-primary,.dsui.role-companion{overflow:clip}
.dsui.look-b.k-world .edge{--prism:#76ecd9;--honey:#ffce7d;--text78:#fff0da}
.dsui.look-b.k-world .edge .hb{border-radius:.85q;clip-path:none;box-shadow:0 .3q 1.65q #0c082834;isolation:isolate;color:var(--text78);padding:1.2q 1.75q}
.dsui.look-b.k-world .edge .hb:before{background:linear-gradient(115deg,rgba(17,17,37,calc(.3 + var(--ga) * .64)),rgba(26,21,49,calc(.19 + var(--ga) * .72)));border-radius:inherit;clip-path:none;inset:0}
.dsui.look-b.k-world .edge .hb:after{border-radius:inherit;border:max(1px,.16q) solid #f1c48a69;clip-path:none;background:none}
.dsui.look-b.k-world .edge .hb .hnum,.dsui.look-b.k-world .edge .hb .hlab{text-shadow:0 .16q .39q #0e0b21ab;line-height:1.05;white-space:nowrap}
.dsui.look-b.k-world .edge .hb .hlab{font-weight:750;letter-spacing:.075em;font-size:1.85q;color:var(--honey)}
.dsui.look-b.k-world .edge .hb .hnum{color:#fff2d7;font-size:3.9q;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
.dsui.look-b.k-world .edge .hlife{gap:1.75q;left:2.5q!important;top:2.5q!important}
.dsui.look-b.k-world .edge .hlife .hl-a{min-width:6q;align-items:flex-start}
.dsui.look-b.k-world .edge .hlife .hl-b{width:25q;gap:.72q;align-self:center}
.dsui.look-b.k-world .edge .hlife .hl-b .hlab{color:#f7e6ea}
.dsui.look-b.k-world .edge :is(.hseg,.hxp,.hstg){height:1.42q;background:#100f28aa;clip-path:none;border:none;box-shadow:none;border-radius:.27q;overflow:hidden}
.dsui.look-b.k-world .edge .hlife .hl-b .hseg{width:100%;min-width:0}
.dsui.look-b.k-world .edge .hseg b{background:linear-gradient(to right,#ff7659,#ffb070);box-shadow:none}
.dsui.look-b.k-world .edge .hseg:after{opacity:.45}
.dsui.look-b.k-world .edge .hlife.low .hseg b{background:#ff516c}
.dsui.look-b.k-world .edge :is(.hxp,.hstg){height:.58q}
.dsui.look-b.k-world .edge .hxp b{background:#7df3d9}
.dsui.look-b.k-world.last-mouth .banner.game{visibility:hidden}
.dsui.look-b.k-world .banner.game{top:13.25q;max-width:min(60%,86q);background:linear-gradient(98deg,#151323e0,#201935f2,#151323e0);clip-path:none;border:.16q solid #f8d18a60;box-sizing:border-box;border-radius:1.1q;padding:1.1q 2.25q;pointer-events:none}
.dsui.look-b.k-world .banner.game:before,.dsui.look-b.k-world .banner.game:after{display:none}
.dsui.look-b.k-world .banner.game .bt{font-size:max(11px,2.45q);line-height:1.25;letter-spacing:0;white-space:normal;text-wrap:balance}
.dsui.look-b.k-world.at-seat .banner.game{top:16q;max-width:43%}
.dsui.look-b.k-world .edge .hclock{min-width:27q;max-width:49q;min-height:7.8q;padding:1.1q 1.9q 1.2q;box-sizing:border-box;gap:.65q;cursor:pointer}
.dsui.look-b.k-world .edge .hc-r{display:flex;justify-content:center;align-items:center;gap:1.35q}
.dsui.look-b.k-world .edge .hc-r .hsun{height:1.8q;width:1.8q;clip-path:none;transform:rotate(45deg);background:#ffcd79;box-shadow:0 0 1.25q #fba15797}
.dsui.look-b.k-world .edge .hc-r .pz{font-size:2q;color:#fcdea6}
.dsui.look-b.k-world .edge .hclock .hstg b{background:#ffc976}
.dsui.look-b.k-world .edge .hclock .hstg i{display:none}
.dsui.look-b.k-world .edge .hcoin{top:2.5q!important;right:2.5q!important;padding:1q 1.5q;gap:1.2q}
.dsui.look-b.k-world .edge .hcoin .hnum{font-size:3q}
.dsui.look-b.k-world .edge .hcoin .hcn{width:2q;height:2q;transform:rotate(45deg)}
.dsui.look-b.k-world .edge .kboss{top:11.65q!important;width:49q!important;text-align:center;padding:1q 2q 1.2q;box-sizing:border-box}
.dsui.look-b.k-world .edge .kboss .hlab{font-size:1.65q;letter-spacing:.15em;text-transform:uppercase}
.dsui.look-b.k-world .edge .kboss .kbn{font:700 3.04q/1.22 Georgia,serif;letter-spacing:-.02em;color:#fff1d5;text-shadow:0 .2q .3q #120c25;margin:.24q 0 .66q}
.dsui.look-b.k-world .edge .kboss .hboss{height:.93q}
.dsui.look-b.k-world .edge .kboss .hboss b{background:linear-gradient(to right,#fb6676,#ffb362)}
.dsui.look-b.k-world .edge .kride{background:none;bottom:2.8q!important}
.dsui.look-b.k-world .edge .kride .hflow{position:relative;display:grid;place-items:center;padding:0;min-width:0;box-shadow:none;width:10.6q;height:10.6q;min-height:0;border-radius:50%;margin:auto;opacity:.84;transition:opacity .27s}
.dsui.look-b.k-world .edge .kride .hflow.wk,.dsui.look-b.k-world.is-charged .edge .kride .hflow{opacity:1}
.dsui.look-b.k-world .edge .kride .hflow:before,.dsui.look-b.k-world .edge .kride .hflow:after{display:none}
.dsui.look-b.k-world .edge .kride .hflow .hnum{position:relative;font-size:3.05q;color:#fcf5d8;letter-spacing:-.04em}
.dsui.look-b.k-world .edge .kride .hflow svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.dsui.look-b.k-world .edge .fanfold{position:absolute;inset:0;visibility:hidden;pointer-events:none}
.dsui.look-b.k-world.has-wing .edge .fanfold{visibility:visible}
.dsui.look-b.k-world .edge .fanfold u{position:absolute;left:97%;top:19%;width:5.2q;height:6.8q;filter:drop-shadow(0 .2q .1q #221523aa)}
.dsui.look-b.k-world .edge .fanfold .quill0{left:auto;right:97%;transform:scaleX(-1)}
.dsui.look-b.k-world .edge .fanfold i{position:absolute;display:block;width:100%;height:2.2q;top:0;background:#31203cd6;clip-path:polygon(0 85%,100% 0,74% 86%,38% 100%,0 100%)}
.dsui.look-b.k-world .edge .fanfold .plume1{top:2.1q;width:84%;transform:rotate(9deg)}
.dsui.look-b.k-world .edge .fanfold .plume2{top:4.2q;width:64%;transform:rotate(21deg)}
.dsui.look-b.k-world .edge .fanfold i::after{content:'';position:absolute;inset:.14q;background:linear-gradient(161deg,#fffacc 30%,#ffa745 75%);clip-path:inherit;transform:scaleX(0);transform-origin:left}
.dsui.look-b.k-world:not(.reduce) .edge .fanfold i::after{transition:transform .22s ease-out}
.dsui.look-b.k-world.wing1 .edge .quill0 .plume2::after,
.dsui.look-b.k-world.wing2 .edge .quill1 .plume2::after,
.dsui.look-b.k-world.wing3 .edge .quill0 .plume1::after,
.dsui.look-b.k-world.wing4 .edge .quill1 .plume1::after,
.dsui.look-b.k-world.wing5 .edge .quill0 .plume0::after,
.dsui.look-b.k-world.wing6 .edge .quill1 .plume0::after{transform:scaleX(1)}
.dsui.look-b.k-world .edge .hflow .chorus78{position:absolute;right:163%;top:50%;transform:translateY(-50%);font-weight:800;font-size:max(10px,1.85q);text-transform:uppercase;letter-spacing:.08em;color:#fff3b9;text-shadow:0 .22q .18q #22142f,0 0 .48q #241738}
.dsui.look-b.k-world.has-wing .edge .kride .hflow .gold{left:159%}
.dsui.look-b.k-world .edge .dial-base{fill:#0e1028da;stroke:#0e102899;stroke-width:4}
.dsui.look-b.k-world .edge .dial-step{stroke:#69607e;stroke-width:4.3;transition:stroke .21s}
.dsui.look-b.k-world .edge .dial-step.on{stroke:#61f9ed}
.dsui.look-b.k-world .edge .dial-charge{stroke:#ff7193;stroke-width:1.5;opacity:.67;stroke-dashoffset:var(--meter78,100);transition:stroke-dashoffset .3s ease-out,opacity .2s}
.dsui.look-b.k-world.is-draining .edge .dial-charge{transition:stroke-dashoffset .9s ease-out}
.dsui.look-b.k-world.is-charged .edge .dial-charge{opacity:1;stroke-width:2;filter:drop-shadow(0 0 .6q #ff608e)}
.dsui.look-b.k-world.is-charged:not(.reduce) .edge .dial-charge{animation:rose78 1.2s ease-in-out infinite alternate}
@keyframes rose78{to{stroke:#ffc6d5;filter:drop-shadow(0 0 .28q #ff7793)}}
.dsui.look-b.k-world .edge .kride .hflow .gold{position:absolute;left:108%;top:50%;transform:translateY(-50%);font-size:2q;text-shadow:0 .2q .15q #271b36}
.dsui.look-b.k-world .edge .kride .hflow .gold:empty{display:none}
.dsui.look-b.k-world .edge [data-part=hand]{scale:.77;transform-origin:0 100%}
.dsui.look-b.k-world .edge [data-part=spells]{scale:.85;transform-origin:100% 100%}
.dsui.look-b.k-world .edge .zone .zc{background:linear-gradient(148deg,#372844e8,#161528df 74%);border:max(1px,.15q) solid #eaba78ad;border-radius:.66q;box-shadow:0 .25q .75q #110a2488}
.dsui.look-b.k-world .edge .zone .zc:before{background:none}
.dsui.look-b.k-world .edge .zone .zc img{filter:drop-shadow(0 .28q .35q #0d071eb5)}
.dsui.look-b.k-world .edge .zone .zc .zlv,.dsui.look-b.k-world .edge .zone .zc b{color:#fff6e0;text-shadow:0 2px 3px #22152b}
.dsui.look-b.k-world .edge .line78{display:flex;align-items:center;gap:1.2q;left:2.5q;top:13.5q;padding:1.1q 2.1q 1.25q 1.25q;box-sizing:border-box;border-left:.38q solid var(--route78);background:linear-gradient(90deg,#17152bdf 68%,#17152b6e);border-radius:0 .7q .7q 0;opacity:0;visibility:hidden;transform:translateX(-1.4q);transition:opacity .18s,transform .18s;pointer-events:none}
.dsui.look-b.k-world .edge .line78.on{opacity:1;visibility:visible;transform:none}
.dsui.look-b.k-world .edge .line78.on ~ .harea{visibility:hidden}
.dsui.look-b.k-world .edge .line78 :is(small,b){display:block;line-height:1.27;text-align:left;white-space:nowrap}
.dsui.look-b.k-world .edge .line78 small{color:var(--route78);font-size:1.66q;font-weight:750;text-transform:uppercase;letter-spacing:.064em}
.dsui.look-b.k-world .edge .line78 b{font-weight:700;font-size:2.17q;color:#fff0d4}
.dsui.look-b.k-world .edge .line78 i{width:4.9q;height:4.9q;display:grid;place-items:center;color:var(--route78)}
.dsui.look-b.k-world .edge .line78 i svg{width:100%;height:100%;transform:rotate(var(--bearing,0deg))}
.dsui.look-b.k-world .edge .line78 i:not(.aim) svg{display:none}
.dsui.look-b.k-world .edge .line78 i:not(.aim)::after{content:"◇";font-size:3.8q;font-style:normal}
.dsui.look-b.k-world.clear78 .edge .line78 i:not(.aim)::after{content:"◆"}
.dsui.look-b.k-world .edge .gate78{margin-top:.58q;height:.39q;background:#ffffff36;mask:repeating-linear-gradient(90deg,#000 0 18%,transparent 18% 20%)}
.dsui.look-b.k-world .edge .gate78 u{height:100%;display:block;background:var(--route78);transition:width .12s}
@media(prefers-reduced-motion:reduce){.dsui.look-b.k-world .edge .line78{transition:none}}
.dsui.look-b.k-world .edge .seat-tip{display:none}
.dsui.look-b.k-world.at-seat .edge .seat-tip{display:flex;align-items:center;gap:1q;top:2.5q;right:2.5q;min-height:7q;box-sizing:border-box;border-radius:.9q;padding:.8q 1.4q;background:#12132bd9;color:#96f5e6;font-size:2.1q;line-height:1.2;font-weight:750;border:1px solid #89eddd80;white-space:nowrap}
.dsui.look-b.k-world.at-seat .edge .seat-tip svg{width:4.8q;height:4.8q;transform:rotate(var(--bearing,0deg));color:#ffd282}
.dsui.look-b.k-world.at-seat .edge .seat-tip:not(.point) svg{display:none}
.dsui.look-b.k-world.at-seat .edge .kcoins{display:none}
.dsui.look-b.k-world.at-seat .edge .hclock .hstg b,.dsui.look-b.k-world.at-seat .edge .hc-r .hsun{background:var(--prism)}
.dsui.look-b.k-world.at-seat .edge .hclock .hc-r .hlab{color:var(--prism)}
.dsui.look-b.k-world.at-seat .edge .hclock{left:2.5q!important;top:13.25q!important;transform:none!important;min-width:28q}
.dsui.look-b.k-world.at-seat .edge .kboss{top:2.4q!important;width:54q!important;transition:background-color .12s}
.dsui.look-b.k-world.at-seat .edge .kboss .kbn{font-size:3.1q;text-wrap:balance}
.dsui.look-b.k-world.at-seat .edge .kboss .hlab{font-size:2.17q;letter-spacing:.072em;color:#f5cc82;white-space:nowrap}
.dsui.look-b.k-world.at-seat.danger78 .edge .kboss{background:#391226f2;box-shadow:inset 0 0 0 .22q #ff8d67,0 .39q .9q #12092880}
.dsui.look-b.k-world.at-seat.danger78 .edge .kboss .hlab{color:#ffedbd;font-weight:900;font-size:2.58q}
@media(max-aspect-ratio:14/10){.dsui.look-b.k-world.at-seat .edge .kboss{width:44q!important}.dsui.look-b.k-world.at-seat .edge .kboss .kbn{font-size:2.57q}.dsui.look-b.k-world.at-seat .edge .seat-tip{max-width:29q}}
.dsui.look-b.k-world.at-seat.open-seal .edge .hclock{box-shadow:inset 0 0 0 .2q #ffce77,0 0 2.4q #ffa1586b}
.dsui.look-b.k-world.at-seat.open-seal .edge .hclock .hlab,.dsui.look-b.k-world.at-seat.open-seal .edge .seat-tip{color:var(--honey)}
.dsui.look-b.k-world.at-seat.open-seal .edge .kboss .hboss b{background:#ffcc73}
.dsui.look-b.k-pause .veil{background:linear-gradient(98deg,#14112be8,#241935a0 60%,#100f26c7)}
.dsui.look-b.k-pause .fr-cap{color:#ffd793;font-size:2.05q;line-height:1.3;letter-spacing:.065em}
.dsui.look-b.k-pause .fr-logo.sm{font:800 8.8q/1.2 Georgia,serif;color:#fff2d6;letter-spacing:-.045em;text-shadow:0 .32q .32q #150d24}
.dsui.look-b.k-pause .fr-rows{gap:1.1q}
.dsui.look-b.k-pause .fr-row{padding:0 2.4q;height:8.7q;min-width:39q;border:1px solid transparent;box-sizing:border-box;background:none;box-shadow:none;clip-path:none;border-radius:.6q;text-shadow:none}
.dsui.look-b.k-pause .fr-row span{font-size:3.6q;font-family:Georgia,serif;letter-spacing:-.01em;color:#fff4dd;text-shadow:none}
.dsui.look-b.k-pause .fr-row.foc{background:linear-gradient(105deg,#ffe8a6,#ffb66b);border-color:#fff1cc;box-shadow:0 .6q 2q #1e102f6b}
.dsui.look-b.k-pause .fr-row.foc span{color:#27172a}
.dsui.look-b.k-pause .pzs{background:linear-gradient(150deg,#26213bed,#15142bf5);border:1px solid #edbd7e85;border-radius:1.2q;box-shadow:0 .6q 2q #0c092c77;clip-path:none}
.dsui.look-b.k-pause .pzc{background:linear-gradient(135deg,#514059,#262037);border:1px solid #ffdb9ca2;border-radius:.7q;box-shadow:none}
.dsui.look-b.k-pause .pzc b{color:#fff9cd;text-shadow:0 2px 2px #150f26}
.dsui.look-b.k-pause .pzk,.dsui.look-b.k-pause .pzn span{color:#ffcd83;letter-spacing:.07em;font-size:2.08q}
@media(max-aspect-ratio:14/10){
 .dsui.look-b.k-world .edge .hlife{scale:.82;transform-origin:top left}
 .dsui.look-b.k-world .edge .hclock{scale:.83;transform-origin:top left}
 .dsui.look-b.k-world .edge .seat-tip{scale:.8;transform-origin:top right}
 .dsui.look-b.k-world .edge .kboss{scale:.9;transform-origin:top left}
 .dsui.look-b.k-world .edge [data-part=hand]{scale:.62}
 .dsui.look-b.k-world .edge [data-part=spells]{scale:.68}
}
`;
