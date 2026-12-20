// Fight 78. The kit still owns focus, navigation, unlocks and save data.
// Use the same 960-unit scene grid on the PC and the transparent WebView.
import { landCut, phase, sealedCard } from './ornament.js';
import { rewardArt } from './reward-presentation.js';
import { rideArt, mountRideStyle } from './ride-presentation.js';
import { installPractice, practiceArt } from './practice.js';
import { KIT_TEXT } from '../data/starterkit.js';

const seal = '<svg class="fifth" viewBox="0 0 110 44" aria-hidden="true" fill="none" stroke="currentColor"><path d="M1 23h19m-13 4h13m36 0h22m-22-4h45m-38-5h16"/><circle cx="38" cy="23" r="15" stroke-width="2"/><circle cx="38" cy="23" r="18" stroke-dasharray="9 2 3 2"/><path stroke-width="2.5" d="M23 18l15 5 15-5m-24 17 9-12 9 12"/><path fill="currentColor" d="M38 1l2.3 8-2.3 5-2.3-5zM34 23l4-4 4 4-4 4zM95 23l5-2 1-3 1 3 5 2-5 1-1 4-1-4z"/></svg>';
const icons = {
  'm-practice':'<path d="M1 19l3-5 3 1 5-11 6 11 2-3 3 7ZM9 10l3 2 3-2M4 5v5m-2-3h4"/>',
  'm-play':'<path d="M2 17 13 4l9 3-11 13zM8 13l4 1 4-5-4 1zM8 5l1 1-1 1-1-1z"/>',
  'door-bestiary':'<path d="M12 7c-2-2-6-3-10-3v14c4 0 8 1 10 3 2-2 6-3 10-3V4c-4 0-8 1-10 3zm0 0v14M5 9l4 1m-4 3 4 1m6-4 4-1m-4 5 4-1"/>',
  'm-deck':'<path d="m3 6 9-3 9 3v12l-9 3-9-3zm0 0 9 3 9-3M3 10l9 3 9-3m-9 3v8M8 4l9 3"/>',
  'm-opt':'<path d="M3 6h8m4 0h6M3 12h2m4 0h12M3 18h11m4 0h3"/><circle cx="13" cy="6" r="2"/><circle cx="7" cy="12" r="2"/><circle cx="16" cy="18" r="2"/>'
};
export function installPresentation(kit) {
  if (kit.crest) return;
  kit.crest = seal;
  installPractice(kit);
  mountRideStyle();
  kit.css += (rideArt + rewardArt).replace(/(-?\d*\.?\d+)q\b/g,'calc(var(--q)*$1)');
  Object.assign(kit, {landCut, phase, sealedCard});
  kit.starterStyle = KIT_TEXT;
  kit.menuIcon = id => '<svg viewBox="0 0 24 24" class="ux-etch" aria-hidden="true" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" fill="none">'+(icons[id] || '')+'</svg>';
  kit.css += (art + practiceArt).replace(/(-?\d*\.?\d+)u\b/g,'calc(var(--u)*$1)');
}

const art = `
.dsui .ux{
  --paper:#fff0d4;--foil:#ffcf77;--pale:#eadfff;--faint:#c9bdcf;
  --edge:rgba(251,205,140,.44);--lineSoft:rgba(230,180,135,.26);
  --ink78:rgba(17,18,38,.95);--border78:max(1px,1u);
  --notch:polygon(0 7u,7u 0,calc(100% - 7u) 0,100% 7u,100% calc(100% - 7u),calc(100% - 7u) 100%,7u 100%,0 calc(100% - 7u));
}
.dsui .ux .ux-shade{background:linear-gradient(90deg,rgba(17,12,38,.72),rgba(32,19,44,.27) 30%,transparent 56%),linear-gradient(0deg,rgba(76,29,53,.28),transparent 24%)}
.dsui .ux .ux-name{left:43u;top:25u;color:var(--paper);letter-spacing:-.018em;font-size:49u;line-height:.89;text-shadow:0 3u 0 #371c32,0 5u 12u #190f29a8}
.dsui .ux .ux-name .fifth{color:var(--foil);width:81u;height:34u;vertical-align:baseline;margin-left:8u;filter:drop-shadow(0 1u 1u #2e1437)}
.dsui .ux .ux-sub{left:45u;top:calc(25u + 101u * var(--hk,1));font-size:max(9px,10u);color:#ffdc98;letter-spacing:.235em}
.dsui .ux .ux-tap>span,.dsui .ux .ux-b,.dsui .ux .ux-pl,.dsui .ux .ux-steps span{
  color:var(--paper);border:var(--border78) solid var(--edge);background:linear-gradient(123deg,#2d2441fa,#15172ff5);
  box-shadow:inset 0 1u 0 #f7d2af18,0 3u 0 #24132885;clip-path:var(--notch);
  padding-bottom:1u;letter-spacing:.018em;transition:background .16s ease-out,color .16s ease-out,box-shadow .16s ease-out;
}
.dsui .ux .ux-pointer-start,.dsui .ux .ux-key-start{font-style:normal}
.dsui .ux .ux-key-start{display:none}
@media(pointer:fine){.dsui .ux .ux-key-start{display:inline}.dsui .ux .ux-pointer-start{display:none}}
.dsui .ux .ux-tap>span{font-size:max(12px,14u);height:38u;padding-inline:28u;letter-spacing:.025em;bottom:32u;box-shadow:inset 0 0 0 2u #fdbc6450}
.dsui .ux .ux-tap>span:after,.dsui .ux .ux-b.pri:after,.dsui .ux .ux-pl.pri:after{content:"";pointer-events:none;flex:none;display:block;width:5u;height:5u;transform:rotate(45deg);border-color:currentColor;border-style:solid;border-width:max(1px,1.5u) max(1px,1.5u) 0 0;margin:2u 2u 0 5u}
.dsui .ux .ux-list{left:43u;gap:6u;width:238u}
.dsui .ux .ux-pl{height:35u;padding:0 12u;gap:9u}
.dsui .ux .ux-pl.pri,.dsui .ux .ux-b.pri,.dsui .ux .ux-steps span.on{
  background:linear-gradient(112deg,#ffe9a8,#f8bf5b 68%,#f3ad4f);color:#28152b;border-color:#ffeaab;
  box-shadow:inset 0 -2u 0 #bb6c39,inset 0 2u 0 #fff0bf;
}
.dsui .ux .ux-pl.pri em{letter-spacing:.04em;color:#603414;font-size:max(9px,9.5u)}
.dsui .ux .ux-pl .ux-etch{width:17u;height:17u;flex:none;color:#fed587}
.dsui .ux .ux-pl.pri .ux-etch{color:#582740}
.dsui .ux .ux-b{height:max(32px,35u);padding-inline:16u;justify-content:center;gap:8u}
.dsui .ux .ux-ft{left:29u;right:29u;bottom:13u}
.dsui .ux .ux-b.pri{padding-inline:21u}
.dsui .ux .ux-steps{top:12u;gap:9u}
.dsui .ux .ux-steps span{height:33u;padding-inline:19u}
.dsui .ux .ux-steps span:not(.on){color:#d4c7d7}
.dsui .ux .ux-steps i{width:5u;height:5u;background:var(--foil);box-shadow:0 0 0 1u #50294299}
.dsui .ux [data-f].foc.ux-pl,.dsui .ux [data-f].foc.ux-b{border-color:#fff1b8;box-shadow:inset 0 0 0 1.6u #ffdf92}
.dsui .ux [data-f].foc.ux-pl.pri,.dsui .ux [data-f].foc.ux-b.pri{box-shadow:inset 0 0 0 1u #fff3bd,inset 0 0 0 2u #b46a3e}
@media(hover:hover){
 .dsui .ux .ux-b:hover,.dsui .ux .ux-pl:hover{filter:brightness(1.16)}
 .dsui .ux .ux-b:active,.dsui .ux .ux-pl:active{filter:brightness(.9)}
}

/* At the table. The scene and the 3D figure remain visible between the plates. */
.dsui .cast.ux .ux-shade{background:linear-gradient(90deg,#17112963,transparent 38% 62%,#20173363),linear-gradient(0deg,#3f163379,transparent 16%)}
.dsui .cast .cs-g,.dsui .cast .cs-plate {
  --pad:12u;position:absolute;top:57u;bottom:59u;width:273u;left:29u;box-sizing:border-box;
  background:linear-gradient(156deg,rgba(43,34,62,.97),rgba(16,19,40,.97) 63%,rgba(31,24,44,.97));
  border:var(--border78) solid var(--edge);box-shadow:inset 0 0 0 3u #120f21,inset 0 0 0 4u #fdc57640;
  clip-path:var(--notch);padding:var(--pad);min-height:0;
}
.dsui .cast .cs-g{
  display:grid;grid-template-columns:repeat(8,minmax(0,1fr));grid-template-rows:minmax(0,1.47fr) repeat(4,minmax(0,1fr)) minmax(0,.53fr);
  grid-auto-rows:minmax(0,1fr);gap:4u;place-items:stretch;align-content:stretch;overflow:hidden;
}
.dsui .cast .cs-g.has-secret{grid-template-rows:minmax(0,1.35fr) repeat(6,minmax(0,1fr))}
.dsui .cast .cs-g.has-gods{grid-template-columns:repeat(40,minmax(0,1fr));column-gap:0}
.dsui .cast .cs-g .cs-t{
  grid-column:span 2;position:relative;width:auto;height:auto;min-width:0;min-height:0;overflow:hidden;box-sizing:border-box;
  border:var(--border78) solid #b398ac45;box-shadow:none;background:linear-gradient(162deg,#3e3553,#24243d);
  cursor:pointer;transition:border-color .14s,background-color .14s;transform:none;
}
.dsui .cast .cs-g .cs-start{grid-column:span 4}
.dsui .cast .cs-g .cs-small{grid-column:span 1}
.dsui .cast .cs-g.has-gods .cs-t{grid-column:span 10;margin:0 1u}
.dsui .cast .cs-g.has-gods .cs-start{grid-column:span 20}
.dsui .cast .cs-g.has-gods .cs-god{grid-column:span 8}
.dsui .cast .cs-g.has-gods .cs-small{grid-column:span 5}
.dsui .cast .cs-g .cs-t .w{display:none}
.dsui .cast .cs-g .cs-t img.bust{position:absolute;height:calc(100% - 11u);top:0;width:100%;left:0;right:auto;bottom:auto;object-fit:contain;object-position:50% 100%;transform:none;translate:none;image-rendering:auto;transition:filter .18s,opacity .18s}
.dsui .cast .cs-g .cs-t img.bust.gx-dim{filter:grayscale(1) sepia(.28) hue-rotate(193deg) brightness(.86);opacity:.68}
.dsui .cast .cs-g .cs-t .ux-cap{
  position:absolute;display:block;inset:auto 0 0;height:max(12px,12.8u);box-sizing:border-box;
  text-align:center;font:700 max(8px,9.2u)/max(12px,12.8u) var(--f-num);
  color:#d8cfe1;background:linear-gradient(90deg,#151326e8,#16152afa);white-space:nowrap;text-overflow:ellipsis;
}
.dsui .cast .cs-g .cs-t.fd{background:linear-gradient(170deg,#3c345c,#8f5071 53%,#f1a259 87%);border-color:#e5b67198}
.dsui .cast .cs-g .cs-t[data-id="d-wend"]{background:linear-gradient(145deg,#37486d,#967072 59%,#ffb15c 97%)}
.dsui .cast .cs-g .cs-t[data-id="d-senna"]{background:linear-gradient(145deg,#402958,#bc5b67 59%,#f5a754 94%)}
.dsui .cast .cs-g .cs-start .ux-cap{font-size:max(10px,12u);line-height:max(15px,17u);height:max(15px,17u);letter-spacing:.015em;color:var(--paper)}
.dsui .cast .cs-g .cs-start img.bust{height:calc(100% - 12u);object-position:50% 58%}
.dsui .cast .cs-g .cs-t.sel,.dsui .cast .cs-g .cs-t.foc{border-color:#ffdf90;outline:0;box-shadow:0 0 0 max(1px,1u) #ffca65;z-index:3}
.dsui .cast .cs-g .cs-t.sel .ux-cap{background:#ffcd72;color:#21142b}
.dsui .cast .cs-g .cs-t.sel img.gx-dim,.dsui .cast .cs-g .cs-t:hover img.gx-dim{opacity:1;filter:grayscale(1)}
.dsui .cast .cs-g .cs-t.sel:before{content:"";position:absolute;top:4u;left:5u;width:6u;height:6u;transform:rotate(45deg);background:var(--foil);box-shadow:0 0 0 1u #44243599;z-index:2}
.dsui .cast .cs-g .cs-t.cs-unseen{background:#18152c;display:flex;align-items:center;justify-content:center}
.dsui .cast .cs-g .cs-small .ux-cap,.dsui .cast .cs-g .cs-small.sel:before{display:none}
.dsui .cast .cs-g .cs-seal{position:relative;display:block;inset:auto;width:max(6px,7u);height:max(6px,7u);border:var(--border78) solid #a692b48c;transform:rotate(45deg)}
.dsui .cast .cs-g .cs-seal:before{content:"";position:absolute;inset:26%;background:#a692b4af}
.dsui .cast .cs-g .cs-t.sel .cs-seal{border-color:var(--foil)}

/* Rider, companion and equipment. The rows use the live kit data and current selection. */
.dsui .cast .cs-plate{--pad:17u;left:auto;right:29u;width:288u;display:flex;gap:10u;overflow:auto;scrollbar-width:thin;scrollbar-color:#a98865 transparent}
.dsui .cast .cs-plate>*{flex:none}
.dsui .cast .cs-hd{align-items:center;padding-bottom:11u;border-bottom:1px solid var(--lineSoft)}
.dsui .cast .cs-plate .ux-pname{color:var(--paper);font-size:max(22px,36u);line-height:1.05}
.dsui .cast .cs-plate .ux-ptitle{color:var(--foil);font-size:max(9px,10.2u);line-height:1.15;letter-spacing:.14em;margin-top:4u}
.dsui .cast .cs-el{font-size:max(9px,10.8u);color:#e8decf;border:0;background:transparent;padding:0;gap:6u}
.dsui .cast .cs-el i{width:5u;height:5u;box-shadow:0 0 0 2u #ba92723b;background:var(--foil)}
.dsui .cast .cs-box,.dsui .cast .cs-step{background:#100f2145;border:1px solid var(--lineSoft);padding:10u;color:var(--paper)}
.dsui .cast .cs-main{padding:0;gap:10u;background:transparent;border:0}
.dsui .cast .cs-flight{flex:none;position:relative;display:grid;place-items:center;width:61u;height:59u;background:radial-gradient(ellipse closest-side,#f0b75c31,transparent)}
.dsui .cast .cs-mi{width:59u;height:59u;object-fit:contain;filter:drop-shadow(0 3u 2u #130c1eb0)}
.dsui .cast .cs-ml{font-size:max(9px,9.2u);text-transform:uppercase;letter-spacing:.12em;color:#dfad87}
.dsui .cast .cs-ml b{display:block;font-size:max(14px,17u);margin-top:4u;color:#fff1d8;text-transform:none;letter-spacing:0}
.dsui .cast .cs-mt{color:var(--faint);font-size:max(10px,11.7u);margin-top:4u;line-height:1.2}
.dsui .cast .cs-skills{display:flex;flex-direction:column;gap:8u;padding:10u 0;border-block:1px solid var(--lineSoft)}
.dsui .cast .cs-skill{display:grid;grid-template-columns:11u auto;column-gap:3u;color:#e0d9e4;line-height:1.24}
.dsui .cast .cs-skill:before{content:"";grid-row:1 / 3;display:block;align-self:start;transform:rotate(45deg);background:#fda954;width:5u;height:5u;margin:5u 0 0 1u}
.dsui .cast .cs-skill+div:before{background:#91dcd4}
.dsui .cast .cs-skill strong{font:700 max(11px,12.1u)/1.18 var(--f-num);color:#ffe6bb}
.dsui .cast .cs-skill span{font:400 max(10px,11.6u)/1.22 var(--f-body);margin-top:2u}
.dsui .cast .cs-row{min-width:0}
.dsui .cast .cs-lab{font-size:max(10px,10.5u);letter-spacing:.125em;color:#f4c681}
.dsui .cast .cs-lab em{font:600 max(10px,11.5u)/1.1 var(--f-num);color:#e7dce5!important}
.dsui .cast .cs-chips{display:flex;width:100%;gap:3u;margin-top:6u}
.dsui .cast .cs-chip{height:21u;flex:0 1 21u;border:1px solid #f5d6b441}
.dsui .cast .cs-chip.no{background:#100f2499;border-color:#9e90b229}
.dsui .cast .cs-chip.on{border-color:#ffd47f;box-shadow:0 0 0 max(1px,1.1u) #ffc35d}
.dsui .cast .cs-lock{transform:scale(.75);opacity:.88;background:#857d9b}
.dsui .cast .cs-lock:before{border-color:#857d9b}
.dsui .cast .cs-say{font-size:max(10px,11.5u);line-height:1.27;color:#c6bbc8}
.dsui .cast .cs-step{font-size:max(12px,13u);line-height:1.35;align-items:baseline}
.dsui .cast .cs-box1{border-color:#9d836e;flex-shrink:0}
.dsui .cast .cs-hint{font-size:max(14px,15u);line-height:1.45}
@media(min-aspect-ratio:19/10),(max-height:520px){
 .dsui .cast .cs-g,.dsui .cast .cs-plate{top:53u;bottom:55u}
 .dsui .cast .cs-g{--pad:9u;gap:3u}
 .dsui .cast .cs-plate{--pad:12u;width:306u;gap:6u}
 .dsui .cast .cs-plate .ux-pname{font-size:max(19px,27u)}
 .dsui .cast .cs-plate .ux-ptitle{font-size:max(8px,9u);margin-top:2u}
 .dsui .cast .cs-hd{padding-bottom:6u}
 .dsui .cast .cs-flight,.dsui .cast .cs-mi{height:46u;width:46u}
 .dsui .cast .cs-ml b{font-size:max(12px,15u);margin-top:2u}
 .dsui .cast .cs-mt{margin-top:2u}
 .dsui .cast .cs-skills{gap:5u;padding:6u 0}
 .dsui .cast .cs-skill{display:block}
 .dsui .cast .cs-skill:before{display:none}
 .dsui .cast .cs-skill strong{margin-right:5u;font-size:max(10px,11u)}
 .dsui .cast .cs-skill span{font-size:max(10px,11.1u)}
 .dsui .cast .cs-chips{margin-top:4u;gap:4u}
 .dsui .cast .cs-chip{height:22u;flex:0 1 22u}
 .dsui .cast .cs-say{font-size:max(9px,10u)}
}
@media(max-aspect-ratio:3/2){
 .dsui .cast .cs-g,.dsui .cast .cs-plate{top:68u;bottom:68u}
 .dsui .cast .cs-g{grid-template-rows:minmax(0,1.35fr) repeat(4,minmax(0,1fr)) minmax(0,.45fr)}
 .dsui .cast .cs-plate{gap:16u}
 .dsui .cast .cs-skill span,.dsui .cast .cs-say{font-size:max(11px,13u)}
 .dsui .cast .cs-g .cs-t img.bust{object-position:50% 80%}
}
@media(prefers-reduced-motion:no-preference){
 .dsui:not(.reduce) .cast .cs-mi{animation:flight78 3.2s ease-in-out infinite}
 .dsui:not(.reduce) .cast .cs-hd,.dsui:not(.reduce) .cast .cs-main,.dsui:not(.reduce) .cast .cs-skills{animation:entrance78 .25s ease-out both}
}
@keyframes flight78{0%,100%{transform:translateY(1u)}50%{transform:translateY(-2u)}}
@keyframes entrance78{from{opacity:.1;transform:translateX(4u)}to{opacity:1;transform:none}}

/* The fifth seal. The back of an unknown card never uses a rider portrait. */
.dsui .reverse78{position:absolute;z-index:1;inset:17% 33%;pointer-events:none;display:grid;place-items:center;color:#ffd68b;perspective:700u}
.dsui .reverse78 div{position:absolute;left:24%;right:24%;height:9%;bottom:-7%;background:radial-gradient(ellipse,#2f14288c,transparent 69%)}
.dsui .reverse78 svg{display:block;width:74%;height:85%;filter:drop-shadow(0 5u 10u #6d30446b);transform:rotate(-4deg) rotateY(-12deg)}
.dsui .cast .cs-voice{font:500 italic max(12px,15u)/1.35 var(--f-body);color:var(--paper);margin:8u 0 0;padding:2u 2u 2u 11u;border-left:max(1px,2u) solid var(--foil)}
@media(prefers-reduced-motion:no-preference){
 .dsui:not(.reduce) .reverse78 svg{animation:card78 5.6s ease-in-out infinite}
}
@keyframes card78{0%,100%{transform:translateY(-4u) rotate(-4deg) rotateY(-14deg)}50%{transform:translateY(5u) rotate(2deg) rotateY(12deg)}}

.dsui .ux .gx-gold{background:linear-gradient(134deg,#312741,#18152b);clip-path:var(--notch);border:var(--border78) solid var(--edge);padding:5u 12u;height:29u;gap:7u;color:var(--paper)}
.dsui .ux .gx-gold i{background:var(--foil);outline:1px solid #e591404e;outline-offset:1u}
.dsui .journey.ux .ux-shade{background:linear-gradient(90deg,#1a143476,transparent 40% 60%,#2813327a),linear-gradient(0deg,#5e1f36aa,transparent 20%)}
.dsui .journey .ux-mapl,.dsui .journey .ux-det{left:29u;top:57u;bottom:59u;width:317u;gap:10u}
.dsui .journey .ux-det{left:auto;right:29u;width:317u}
.dsui .journey .ux-lands{flex:1 1 0;min-height:0;gap:8u}
.dsui .journey .ux-lc,.dsui .journey .ux-wait,.dsui .journey .ux-df{
  padding:14u;min-width:0;clip-path:var(--notch);box-shadow:inset 0 0 0 3u #15132b,inset 0 0 0 4u #fed49638;
  background:linear-gradient(160deg,rgba(44,35,63,.975),rgba(17,17,38,.975) 70%,rgba(32,25,47,.97));border:var(--border78) solid #fdc79767;color:var(--paper);
}
.dsui .journey .ux-lc{padding:11u;gap:7u}
.dsui .journey .ux-lc .fl-w{flex:1 1 auto;min-height:24u;margin-bottom:2u}
.dsui .journey .land-cut{position:absolute;inset:0;display:block;width:100%;height:100%}
.dsui .journey .ux-lc .fl-sun{width:32%;height:auto;aspect-ratio:1;left:34%;margin:0;top:26%;box-shadow:0 0 0 2u #ffe8b7aa,0 0 9u 3u #ffc98d72!important}
.dsui .journey .ux-lc .fl-lock{background:#ffcc73;border-color:#22172e;box-shadow:inset 0 0 0 3u #7e4d38}
.dsui .journey .ux-lc .fl-lock:after{content:'';position:absolute;left:-4u;right:-4u;top:-4u;bottom:-4u;border:1px solid #eeb276ae}
.dsui .journey .ux-lc b{color:var(--paper);letter-spacing:-.012em;font-size:max(15px,17u);line-height:1.14}
.dsui .journey .ux-lc.shut b{color:#cec2dc}
.dsui .journey .ux-lc small{font:500 max(10px,10.7u)/1.19 var(--f-num);color:#d3c7db;letter-spacing:.025em}
.dsui .journey .ux-lc.won small{color:var(--foil)}
.dsui .journey .ux-lc.narrow{padding:8u;gap:4u}
.dsui .journey .ux-lc.narrow small{font-size:max(9px,9.5u);max-height:none;white-space:normal;line-height:1.2;letter-spacing:0;text-transform:none}
.dsui .journey .ux-lc.narrow b{font-size:max(13px,14u);white-space:normal;line-height:1.18}
.dsui .journey .ux-wait{flex:0 0 auto;min-height:0}
.dsui .journey .ux-wait .cap{font-size:max(10px,11u);letter-spacing:.07em;color:var(--foil);line-height:1.22;white-space:normal}
.dsui .journey .ux-wr{margin-top:10u;gap:7u}
.dsui .journey .ux-wr .ph{height:60u;background:linear-gradient(151deg,#3c3656,#70465b 60%,#be7750);border:1px solid var(--lineSoft);box-sizing:border-box;overflow:hidden}
.dsui .journey .ux-wr .ph img{width:100%;height:100%;top:0;left:0;object-fit:contain;object-position:50% 100%}
.dsui .journey .sealed-land{display:grid;position:absolute;inset:0;background:linear-gradient(154deg,#312a4b,#18142d);place-items:center}
.dsui .journey .sealed-land:before{content:"";display:block;width:11u;height:11u;transform:rotate(45deg);border:1px solid #efd69f9e;box-shadow:inset 0 0 0 3u #2a2240;background:#ad91a7}
.dsui .journey .ux-wr em{font-size:max(10px,11.5u);color:var(--paper)}
.dsui .journey .ux-wl{font-size:max(11px,13u);line-height:1.24;text-shadow:none;max-height:none;margin-top:10u;color:#d4cbdb}
.dsui .journey .ux-df{padding:11u 15u 11u 49u;flex:1 1 0;min-height:0;gap:6u;opacity:1}
.dsui .journey .phase78{position:absolute;width:25u;height:25u;left:14u;top:50%;transform:translateY(-50%);color:#bab1cc}
.dsui .journey .ux-df .hd{gap:8u;align-items:center}
.dsui .journey .ux-df b{font-size:max(17px,22u);color:var(--paper);line-height:1.12;margin-top:0}
.dsui .journey .ux-df small{font-size:max(9px,10.3u);line-height:1.17;letter-spacing:.036em;white-space:normal}
.dsui .journey .ux-df p{font-size:max(11px,12u);max-height:none;line-height:1.22;color:#dfd6e5;text-shadow:none}
.dsui .journey .ux-df .pips{gap:4u}
.dsui .journey .ux-df .pips i{width:6u;height:6u;transform:rotate(45deg)}
.dsui .journey .ux-df.off small{color:#d4b59c}
.dsui .journey .ux-df.off b{color:#c7bcd9}
.dsui .journey .ux-df.off p{color:#c7bfd2}
.dsui .journey .ux-lc.sel,.dsui .journey .ux-df.sel{
  border-color:var(--foil);transform:none;background:linear-gradient(144deg,#423040,#2b213d 51%,#17172f);
  box-shadow:inset 0 0 0 2u #36243a,inset 0 0 0 3u #ffcf7785;
}
.dsui .journey .ux-df.sel .phase78,.dsui .journey .ux-df.sel small{color:var(--foil)}
.dsui .journey .ux-lc.foc,.dsui .journey .ux-df.foc,.dsui .journey .ux-lc:hover,.dsui .journey .ux-df:not(.off):hover{
  box-shadow:inset 0 0 0 1.7u var(--foil),inset 0 0 0 3.5u #422b36,inset 0 0 0 4.2u #ffbf71;outline:none;filter:brightness(1.09)
}
@media(max-height:520px){
 .dsui .journey .ux-df{padding-block:7u;gap:3u}
 .dsui .journey .ux-wr .ph{height:47u}
 .dsui .journey .ux-wait{padding:11u 12u}
 .dsui .journey .ux-mapl,.dsui .journey .ux-det{top:54u;bottom:67u}
 .dsui .journey .ux-lc{padding:9u;gap:4u}
 .dsui .journey .ux-wl,.dsui .journey .ux-wr{margin-top:6u}
}
@media(max-height:390px){
 .dsui .journey .ux-df{padding-left:13u;padding-right:13u}
 .dsui .journey .phase78{display:none}
 .dsui .journey .ux-df small{letter-spacing:0;font-size:9px}
}

@media(max-aspect-ratio:14/10){
 .dsui .journey .ux-mapl,.dsui .journey .ux-det{top:max(69u,calc(50% - 293u));bottom:max(74u,calc(50% - 278u));width:332u}
 .dsui .journey .ux-lc b,.dsui .journey .ux-df b{font-size:22u}
 .dsui .journey .ux-wait{padding:17u}
 .dsui .journey .ux-wr .ph{height:66u}
 .dsui .journey .ux-wr em,.dsui .journey .ux-lc small,.dsui .journey .ux-df small{font-size:13u}
 .dsui .journey .ux-wl,.dsui .journey .ux-df p{font-size:15u}
 .dsui .journey .ux-df .pips{display:none}
 .dsui .journey .ux-df{gap:9u;justify-content:center}
 .dsui .cast .cs-g,.dsui .cast .cs-plate{top:max(72u,calc(50% - 323u));bottom:max(76u,calc(50% - 305u))}
 .dsui .cast .cs-g{width:284u}
 .dsui .cast .cs-plate{width:302u;gap:14u}
 .dsui .cast .cs-skill span,.dsui .cast .cs-say{font-size:15u}
 .dsui .cast .cs-main,.dsui .cast .cs-skills{gap:12u}
 .dsui .cast .cs-voice{font-size:16u}
 .dsui .ux :is(.ux-b,.ux-steps span){min-height:42u;font-size:16u}
 .dsui :is(.cast,.journey) .ux-ft{bottom:25u}
 .dsui :is(.cast,.journey) .ux-steps{top:24u}
}
`;
