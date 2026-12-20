// Keep the kit's original reward timing, moving skies, artwork and rarity progression.
// On squarer displays let all three offers share the full width below the title.
export const rewardArt = `
.dsui.look-b.k-world .toasts{width:min(50q,35%);left:2.5q;top:24q;gap:1q}
.dsui.look-b.k-world .toast,.dsui.look-b.k-world .toast.big{padding:1.4q 2q;gap:1.3q;border-left:.42q solid var(--rc);border-radius:0 .75q .75q 0;clip-path:none;background:linear-gradient(121deg,#251f3aee,#17152aed);box-shadow:0 .4q 1.5q #150e2540;max-width:100%;box-sizing:border-box}
.dsui.look-b.k-world .toast::before{background:linear-gradient(102deg,color-mix(in srgb,var(--rc) 18%,transparent),transparent 58%);inset:0;clip-path:none}
.dsui.look-b.k-world .toast .tx{min-width:0;display:flex;flex-direction:column;gap:.17q}
.dsui.look-b.k-world .toast .tx .tcap{font:700 max(9px,1.55q)/1.2 var(--f-num);color:var(--rc);letter-spacing:.065em}
.dsui.look-b.k-world .toast .tx .tn{font:750 max(12px,2.65q)/1.1 var(--f-body);color:#fff1db;overflow-wrap:anywhere;white-space:normal;text-shadow:none}
.dsui.look-b.k-world .toast .tx .tt{font:500 max(10px,1.97q)/1.22 var(--f-body);color:#e6dbea;overflow-wrap:anywhere;white-space:normal}
.dsui.look-b.k-world .toast .ta{width:6q;height:6q}
.dsui.look-b.k-world .toast.big .ta{width:8q;height:8q}
.dsui.look-b .pk .pk-eb{font-size:max(11px,2.16q);letter-spacing:.13em;color:#ffcc84}
.dsui.look-b .pk .pk-tt,.dsui.look-b .cmw .cm-a .bm-nm{color:#fff0d4;letter-spacing:-.02em;text-shadow:0 .35q 0 #774054,0 .52q 1.5q #170f30ad}
.dsui.look-b .pk .pk-tt{font-size:max(24px,8.4q);line-height:1.05}
.dsui.look-b .pk .prompts .prompt{border:1px solid #c68f67b8;background:#211d37e8;box-shadow:0 .55q 1.8q #180f2b50;clip-path:polygon(0 1q,1q 0,calc(100% - 1q) 0,100% 1q,100% calc(100% - 1q),calc(100% - 1q) 100%,1q 100%,0 calc(100% - 1q));text-shadow:none}
.dsui.look-b .pk .prompts .prompt[data-k=A]{background:linear-gradient(119deg,#ffebb4,#ffbd74);color:#26192d;border-color:#ffe3aa}
.dsui.look-b .cmw .cm{background:linear-gradient(110deg,#131129dc 1%,#22193495 39%,#4c305e3d)}
.dsui.look-b .cmw .cm-a .bm-nm{font-size:max(32px,13.8q);line-height:.96;margin-top:2.4q}
.dsui.look-b .cmw .cm-a .bm-ln{font-size:max(15px,3.25q);line-height:1.24;text-shadow:0 .25q .35q #160f30;color:#e8ddeb;font-weight:550}
.dsui.look-b .cmw .cm .bm-rg{clip-path:polygon(15% 0,100% 0,100% 100%,0 100%);background:radial-gradient(ellipse at 48% 53%,#ffcd8f 0,#c26b62 37%,#663552 62%,#221731 96%)}
.dsui.look-b .cmw .cm .bm-rg canvas{opacity:.36;mix-blend-mode:luminosity}
.dsui.look-b .cmw .cm .bm-rg:after{content:"";position:absolute;inset:0;background:linear-gradient(98deg,transparent 12%,#ffdb90aa 12.1% 12.23%,transparent 12.35%),linear-gradient(13deg,#1a113c5e,transparent 40%);pointer-events:none}
.dsui.look-b .cmw .cm .cm-ch:before,.dsui.look-b .cmw .cm .cm-ch:after{content:"";position:absolute;inset:-3%;border:max(1px,.17q) solid #fff2ba96;border-radius:50%;box-shadow:0 0 0 .63q #98403433,0 0 0 .8q #ffdf8a7a,inset 0 0 5q #ffdea361}
.dsui.look-b .cmw .cm .cm-ch:after{inset:-7%;border:0;box-shadow:none;background:repeating-conic-gradient(#fff0aa 0 .56deg,transparent .56deg 6deg);mask:radial-gradient(closest-side,transparent 96%,black 96.6%);opacity:.72}
.dsui.look-b .cmw .cm-ch img{position:relative;filter:drop-shadow(.75q 1.8q .25q #4d1b386b) saturate(1.12) brightness(1.06)}
.dsui.look-b .cmw .cm-gd{background:#3e193d66}
.dsui.look-b .pk .card.ob{--ed:#ac815f;--fa:#221e3a;--si:#16132b}
.dsui.look-b .pk .card.ob:is(.t-r,.t-e,.t-l,.t-m,.t-f){--ed:#f3be70}
.dsui.look-b .pk .card.ob .ob-p{padding:.65cqw}
.dsui.look-b .pk .card.ob .ob-p>i{background:radial-gradient(ellipse at 82% 26%,#51426980,transparent 62%),linear-gradient(159deg,var(--fa),var(--si))}
.dsui.look-b .pk .card.ob .ob-w{outline:1px solid #f4c89b9c}
.dsui.look-b .pk .card.ob .ob-w canvas{filter:saturate(.69) brightness(.98)}
.dsui.look-b .pk .card.ob .ob-a img.ob-sd{opacity:.35}
.dsui.look-b .pk .card.ob .ob-a img:not(.ob-sd){filter:drop-shadow(0 1.3cqw 2.5cqw #25133c55)}
.dsui.look-b .pk .card.ob .ob-k b{background:none;border-left:.8cqw solid var(--ed);color:#ffce83;letter-spacing:.11em;padding:.4cqw 2cqw;font-size:max(10px,4.3cqw)}
.dsui.look-b .pk .card.ob .ob-k em i{height:1.86cqw;width:5.3cqw;border-radius:.3cqw;transform:skew(-15deg)}
.dsui.look-b .pk .card.ob:not(.sq) .ob-n{color:#fff0d8;letter-spacing:-.02em;font-size:max(18px,10.65cqw);line-height:1}
.dsui.look-b .pk .card.ob .ob-t{font-size:max(12px,5.86cqw);line-height:1.23;color:#e8e1ef}
.dsui.look-b .pk .card.ob.foc .ob-p{background:linear-gradient(145deg,#fff2bd,#ffcc6d 53%,#d98b64)}
.dsui.look-b .pk .card.ob.foc .ob-p>i{box-shadow:inset 0 0 0 .84cqw #fbd793}
.dsui.look-b .pk .card.ob.foc .ob-mk{border-bottom-color:#ffda86}
@media (max-aspect-ratio:5/4) {
 .dsui.look-b.k-world .toasts{width:34%}
 .dsui.look-b.k-world .toast .ta{width:4.8q;height:4.8q}
 .dsui.look-b.k-world .toast{padding:1q;gap:.9q}
 .dsui.look-b.k-world .edge .line78{scale:.86;transform-origin:top left}
 .dsui.look-b .cmw .cm .cm-ch{width:52q;right:5q;top:calc(25q + var(--ey)*.5)}
 .dsui.look-b .cmw .cm .cm-gd{width:40q;right:11q;top:calc(70q + var(--ey)*.5)}
}
.dsui.look-b .pk .card.ob .fd{background:#201a34;box-shadow:none}
.dsui.look-b .pk .card.ob .fd::after,.dsui.look-b .pk .card.ob .fd::before{display:none}
.dsui.look-b .pk .card.ob .fd .reverse78{inset:0}
.dsui.look-b .pk .card.ob .fd .reverse78 svg{width:100%;height:100%;transform:none;animation:none;filter:none}
.dsui.look-b .pk .card.ob .fd .reverse78 div{display:none}
.dsui.look-b .pk .card.ob .ob-st{transform:rotate(45deg);width:7cqw;height:7cqw;top:6.7cqw;right:7cqw;border:.7cqw solid #e5c28d;box-shadow:0 .6cqw .2cqw #150f2696}
.dsui.look-b .pk .card.ob .mods span{color:#ffe29a;background:#59445066;border:1px solid #f0bb7355;border-radius:1cqw}
.dsui.look-b .pk .card.ob .mods .dn{color:#ffab94;border-color:#cf806d66}
.dsui.look-b .pk .pk-l .pk-h:after{content:"";display:block;margin-top:2.8q;width:min(24q,85%);height:1.35q;background:linear-gradient(90deg,#fbd398,#fbd39800) left 3q top 50%/calc(100% - 3q) 1px no-repeat,linear-gradient(90deg,#fac67d,#f39363) left center/2.3q 100% no-repeat;clip-path:polygon(0 50%,1.13q 0,2.26q 50%,3q 0,100% 0,100% 100%,3q 100%,2.26q 50%,1.13q 100%)}
@media (max-aspect-ratio:13/10){
 .dsui.look-b .stage .pk:not(.fr){top:calc(var(--ey) * -.35);bottom:calc(var(--ey) * -.35)}
 .dsui.look-b .stage .cmw .pk .card.ob[data-id]{--cw:min(70q,88cqw,58cqh)}
 .dsui.look-b .cmw .cm .cm-ch{width:64q;right:13q;top:calc(19q + var(--ey)*.5)}
 .dsui.look-b .cmw .cm .cm-gd{width:55q;right:17.5q;top:calc(75q + var(--ey)*.5)}
 .dsui.look-b .stage .pk:not(.fr):not(.cmw .pk):has(.pk-c .ob){display:grid;grid-template-rows:auto minmax(0,1fr) auto;grid-template-columns:minmax(0,1fr);gap:1.2q;padding-block:2.3q}
 .dsui.look-b .stage .pk:not(.fr):not(.cmw .pk):has(.pk-c .ob) .pk-l{display:contents}
 .dsui.look-b .stage .pk:not(.fr):not(.cmw .pk) .pk-l .pk-h{grid-row:1;display:flex;flex-direction:row;gap:3q;align-items:baseline}
 .dsui.look-b .stage .pk:not(.fr):not(.cmw .pk) .pk-l .pk-h:after{display:none}
 .dsui.look-b .stage .pk:not(.fr):not(.cmw .pk) .pk-c{grid-row:2}
 .dsui.look-b .stage .pk:not(.fr):not(.cmw .pk) .pk-l .prompts{grid-row:3;flex-flow:row wrap}
 .dsui.look-b .stage .pk:not(.fr):not(.cmw .pk) .pk-tt{font-size:6q}
}
@media (min-aspect-ratio:13/10) and (max-width:1160px),(min-aspect-ratio:13/10) and (max-height:480px) {
 .dsui.look-b .stage .pk:has(.card.ob:nth-child(4)){padding:2.8q 3q;display:flex;flex-direction:column;gap:1q}
 .dsui.look-b .stage .pk:has(.card.ob:nth-child(4)) .pk-l{display:flex;flex-direction:row;width:auto;align-items:center}
 .dsui.look-b .stage .pk:has(.card.ob:nth-child(4)) .pk-h{display:flex;flex-direction:column;gap:.15q}
 .dsui.look-b .stage .pk:has(.card.ob:nth-child(4)) .pk-h:after{display:none}
 .dsui.look-b .stage .pk:has(.card.ob:nth-child(4)) .pk-tt{font-size:5.6q;line-height:1.1;margin:0}
 .dsui.look-b .stage .pk:has(.card.ob:nth-child(4)) .pk-eb{font-size:max(9px,2q)}
 .dsui.look-b .stage .pk:has(.card.ob:nth-child(4)) .prompts{flex-flow:row wrap;gap:1.3q;justify-content:flex-end}
 .dsui.look-b .stage .pk:has(.card.ob:nth-child(4)) .prompts .prompt{padding:1.2q 2q;font-size:max(12px,3.2q)}
 .dsui.look-b .stage .pk:has(.card.ob:nth-child(4)) .pk-c{width:100%;min-height:0;gap:2q}
 .dsui.look-b .stage .pk:has(.card.ob:nth-child(4)) .card.ob[data-id]{--cw:min(55q,calc((100cqw - 6q) / 4),60cqh);height:85cqh!important}
 .dsui.look-b .stage .pk:has(.card.ob:nth-child(4)) .card.ob .ob-t{font-size:max(11px,5.9cqw)}
 .dsui.look-b .stage .pk:has(.card.ob:nth-child(4)) .card.ob .ob-n{font-size:max(16px,10.1cqw)}
}
`;
