// Private, opt-in rides. Game, menu, settings, school and the app share one
// save object. Keep its identity, swap *all* nested data, restore by reference.
// The existing writeSave guard protects the real storage for the whole ride.
import { KEEPERS } from '../data/fifthSeat.js';
import { SYSTEMS } from '../data/systems.js';
const sessions = new WeakMap();
export function borrowRun(save, stage, rider, full = false) {
  if (!Number.isInteger(stage) || stage < 1 || stage > 4) throw new RangeError('Unknown practice stage');
  returnRun(save);
  const original = { ...save }, copy = JSON.parse(JSON.stringify(save));
  // Keep the normal first ride. Late drops and the full Hard test need the
  // slots their hand uses and room for real Fusions. No free picks, damage,
  // item unlocks or coins. These flags live only on this ride's private copy.
  if (full || stage > 1) {
    const flags = new Set(copy.meta.systems || []);
    for (const s of SYSTEMS) if (s.shelf === 'hand') flags.add(s.id);
    copy.meta.systems = Array.from(flags);
  }
  sessions.set(save, {original, stage, rider});
  Object.assign(save, copy, { _readOnly: true });
}
export function inPractice(save) { return sessions.has(save); }
export function returnRun(save) {
  const run = sessions.get(save);
  if (!run) return null;
  for (const key of Object.keys(save)) if (!(key in run.original)) delete save[key];
  Object.assign(save, run.original);
  sessions.delete(save);
  return { stage: run.stage, rider: run.rider };
}

const sessions78 = [
  ['Morning', 'First light', 'Ride five lit gates to bank a line.', '#ffde92', '#956287', '#ffc177', '#ba5842'],
  ['Evening', 'Second bell', 'Link the galleries and grind the arches.', '#ffac7f', '#38285f', '#ff7f58', '#a43459'],
  ['Night', 'Last gate', 'Ride the last gate to the Bellwether.', '#c2baff', '#17193f', '#8868b6', '#493678'],
  ['The Fifth Seat', 'Sky arena', 'Grind or trick through the three seals.', '#80f4eb', '#18193d', '#42a9bb', '#42578c']
];

// Four small cut-paper landscapes. Same horizon and foils across the set.
// Everything lives inside the game UI and is deterministic even when offline.
function plate(i) {
  const [, , , ink, top, glow, rock] = sessions78[i];
  const trap = i === 3, night = i === 2;
  const pin = (x,y,k) => `<path transform="translate(${x} ${y}) scale(${k})" d="M0 -5 1 -1 4 0 1 1 0 5 -1 1 -4 0 -1 -1Z"/>`;
  const stars = Array.from({length:trap?25:night?16:6},(_,j)=>pin(12+(j*67+14)%186, 6+(j*j*11+17)%74, .22+(j*27%73)/85)).join('');
  const sky = `<defs><linearGradient id="sky${i}" x2="0" y2="1"><stop stop-color="${top}"/><stop offset=".77" stop-color="${glow}"/><stop offset="1" stop-color="${ink}"/></linearGradient></defs>
  <path fill="url(#sky${i})" d="M0 0h206v167H0z"/>
  <g opacity=".4" fill="${ink}"><path d="M-3 54h36l12 2h24l-14 2H-3zm210 35h-24l-10 2h-49l21 2h62zm-210 8h57l14 1h-73z"/></g>
  <g fill="#ffefd2" class="trial-stars">${stars}</g>`;
  const sun = trap ? `<g fill="none" stroke="${ink}"><circle cx="103" cy="74" r="47" opacity=".25"/><circle cx="103" cy="74" r="41" stroke-dasharray="2 3"/><path d="M35 70h136M103 16v90" opacity=".55"/><circle cx="103" cy="74" r="26" stroke-width="2"/></g>
   <g class="trial-float"><path fill="#1a1836" stroke="#ffcf71" d="m103 29 7 16 10 6-10 4-7 19-7-19-10-4 10-6Z"/><path fill="#fff6c5" d="m103 39 3 9 6 3-6 2-3 11-3-11-6-2 6-3Z"/></g>`
  : `<g transform="translate(${[117,78,125][i]} ${[72,99,63][i]})" fill="none" stroke="#ffe1ab">
   <circle r="49" opacity=".22"/><circle r="39" stroke-dasharray="3 3" opacity=".68"/>
   ${night?'<path fill="#fff7e2" d="M5 -25A26 26 0 1 0 25 11 22 22 0 0 1 5 -25Z"/>':'<circle r="30" fill="#fff6c8"/>'}</g>`;
  const ridge = `<path fill="${rock}" opacity=".67" d="M0 84 14 74 24 74 40 98 50 86 63 86 73 102 118 95 124 91 136 91 142 99 157 89 163 89 176 72 188 72 206 55V170H0Z"/>
  <path fill="${rock}" d="M0 44 18 44 22 51 24 85 28 85 29 67 38 68 42 107 79 118 112 118 151 111 159 105 162 79 173 78 178 66 211 64V167H0Z"/>
  <path fill="${ink}" opacity=".65" d="m18 44 4 7 3 34-4-10zM38 68l4 39-6-7zm135 10 5-12 8-1-6 5-8 23-4 2 2-15z"/>
  <path fill="${ink}" opacity=".8" d="M-9 114 66 121 114 120 208 109 208 175H-8Z"/>
  <path fill="${rock}" d="m214 116-87 7-48 7 33 3 94-9zm-218 5 77 4-50 5zM-3 147l125-8 72-11 21 24-128 26z"/>`;
  const gate = trap ? `<g class="trial-float"><path fill="#191832" d="M18 89 49 82 154 82 188 89 160 115 139 117 128 124 111 124 103 143 94 124 70 122 66 115 50 113Z"/>
  <ellipse fill="#36447a" stroke="${ink}" stroke-width="2" cx="103" cy="89" rx="85" ry="12"/>
  <ellipse fill="#1e1b45" stroke="#dfab6f" cx="103" cy="88" rx="65" ry="8"/>
  ${[28,54,76,130,152,178].map((x,j)=>`<g transform="translate(${x} ${[89,83,94,94,83,89][j]})"><path fill="#171934" stroke="${ink}" d="M-4 0v-27L0 -33l4 6V0"/><path fill="#ffdc8b" d="m0 -27 2 4-2 12-2-12Z"/></g>`).join('')}
  <path fill="${ink}" d="m39 100 44 7h60l-32 4h-27zm56 15 8 18 8-18-8 3Z"/></g>`
  : night ? `<path fill="#211b42" d="M63 128 71 111 72 68 80 59 83 105H94V87l9-9 9 9v18h12l2-33 8-9 4 48 10 17z"/>
  <path fill="${ink}" d="M94 129v-15l9-12 9 12v15zm-19-58 3-4v32zm54 4 4-5-3 29z"/>`
  : i ? `<path fill="#482045" d="M77 130h78l-13-17-4-40h-8l-5 30-27 8-8 6Z"/>
  <path d="M88 119 150 94l15-10M132 102v14M101 114v9" stroke="#ffda80" stroke-width="2" fill="none"/><path fill="#301b36" d="M129 75V58l19 7-16 3v9z"/>`
  : `<path fill="#713440" d="M43 132h46l-4-6-11-2-7-35h-7l-9 29zm15-50h13l-2-11h-9z"/>
  <path fill="#321a34" d="M61 70 65 61 69 70ZM130 74l7 3 4-5-3 8zm18-8 5 1 4-4-3 7z"/>
  <path fill="#fff2ad" d="M62 88h4l-1 21zm11 43 57 5-31 6 27 1-4 2-35-2 27-7z"/>`;
  const border = '<path fill="#1e1932" d="M0 120 34 131 63 147 91 151 137 146 155 137 211 121V168H0Z"/><path fill="#121529" d="M0 133 43 150 116 155 158 146 207 131V168H0Z"/>';
  return `<svg viewBox="0 0 206 166" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${sky}${sun}${trap?'':ridge}${gate}${border}</svg>`;
}
const buttons = ['wend','senna'];
const rideName = id => id === 'senna' ? 'Senna' : 'Wend';
export function installPractice(kit) {
  kit.define('practice78', {
    name:'Open Desert', group:'Before the run', kind:'menu', over:true, look:'b', front:'land',
    stage(S) {
      const active = S.testRider === 'senna' ? 'senna' : 'wend';
      return `<div class="ux trial"><div class="ux-in">
      <div class="trial-head"><div><small>PRACTICE</small><strong>Open Desert</strong></div>
      <div class="trial-pick">${buttons.map(id => `<div aria-pressed="${active===id}" class="ux-b ${active===id?'pri':''}" data-f data-id="try-${id}" data-act="rider:${id}"><img src="assets/portraits/${id}.png" alt="">${rideName(id)}</div>`).join('')}</div></div>
      <div class="trial-line">${sessions78.map(([name,cap,note,color],i)=>`<div class="trial-card" data-deal style="--d:${i};--paint:${color}" data-f ${i===(S.testStage||1)-1?'data-first':''} data-id="trial-${i+1}" data-act="ride:${i+1}">
       <div class="trial-art">${plate(i)}<i>0${i+1}</i></div>
       <div class="trial-foot"><small>${cap}</small><strong>${name}</strong><p>${note}</p></div></div>`).join('')}</div>
      <div class="trial-base"><div class="ux-b" data-f data-id="trial-back" data-act="back">Back</div>
      <span>Practice never saves</span>
      <div class="trial-actions"><div class="ux-b" data-f data-id="trial-duels" data-act="duels">Boss trials</div>
      <div class="ux-b pri" data-f ${S.testStage===5?'data-first':''} data-id="trial-full" data-act="ride:5">Full run · Hard</div></div></div></div></div>`;
    },
    acts:{
      rider(ui,id) { if (!buttons.includes(id)) return; ui.state.testRider=id;
        for (const button of ui.el.querySelectorAll('.trial-pick [data-id]')) {
          const active = button.dataset.id === 'try-' + id;
          button.classList.toggle('pri', active); button.setAttribute('aria-pressed', String(active));
        } },
      duels(ui) { ui.show('arena78',{push:false}); },
      ride(ui,k) { kit.ridePractice(+k, ui.state.testRider); },
      back(ui) { ui.show(ui.state.testBack || 'title', {push:false}); }
    },
    back(ui) { kit.screens.practice78.acts.back(ui); }
  });
  kit.define('arena78', {
    name:'The Fifth Seat', group:'Before the run', kind:'menu', over:true, look:'b', front:'land',
    stage(S) {
      const active=S.testRider==='senna'?'senna':'wend';
      return `<div class="ux trial chamber"><div class="ux-in">
        <div class="trial-head"><div><small>BOSS TRIALS</small><strong>The Fifth Seat</strong></div>
        <div class="trial-pick">${buttons.map(id => `<div aria-pressed="${active===id}" class="ux-b ${active===id?'pri':''}" data-f data-id="try-${id}" data-act="rider:${id}"><img src="assets/portraits/${id}.png" alt="">${rideName(id)}</div>`).join('')}</div></div>
        <div class="trial-line">${KEEPERS.map((k,i)=>`<div class="trial-card" data-deal style="--d:${i};--paint:${k.accent};--sky:${['#673949','#7c2539','#452b70','#164452'][i]}" data-f ${k.n===(S.testKeeper||1)?'data-first':''} data-id="keep-${k.n}" data-act="fight:${k.n}">
          <div class="trial-art"><i>0${k.n}</i><svg viewBox="0 0 220 200" aria-hidden="true">
          <g fill="none" stroke="currentColor" stroke-width=".85" opacity=".4">
          <circle cx="110" cy="100" r="88"/><circle cx="110" cy="100" r="84" stroke-dasharray="1 4"/>
          <path d="M110 0L159 100 110 200 61 100Z M10 100H210 M110 8V194"/></g>
          <path fill="currentColor" d="M39 81l1.1 4 4 1.1-4 1.1-1.1 4-1.1-4-4-1.1 4-1.1z M174 30l2 5 4 1-4 1-2 5-1-5-4-1 4-1z"/></svg>
          <img src="assets/guardians/${k.id}.png" alt=""></div>
          <div class="trial-foot"><small>Seat 0${k.n} · ${k.mark}</small><strong>${k.title}</strong><p>${k.tip}</p></div></div>`).join('')}</div>
        <div class="trial-base"><div class="ux-b" data-f data-id="back-trial" data-act="back">Back</div>
        <span>Break three seals or ride a signature line. Practice never saves.</span>
        <div class="ux-b" data-f data-id="trial-free" data-act="classic">Classic fight</div></div></div></div>`;
    },
    acts:{
      rider(ui,id) { kit.screens.practice78.acts.rider(ui,id); },
      fight(ui,n) { kit.ridePractice(4,ui.state.testRider,+n); },
      classic(ui) { kit.ridePractice(4,ui.state.testRider); },
      back(ui) { ui.show('practice78',{push:false}); }
    },
    back(ui) { kit.screens.arena78.acts.back(ui); }
  });
  kit.define('trialEnd', {
    name:'Practice results', group:'After the run', kind:'menu', over:true, look:'b',
    stage(S) {
      return `<div class="ux trial trial-end"><div class="ux-in"><div class="trial-recap">
      <small>PRACTICE &nbsp; / &nbsp; ${rideName(S.testRider)}</small>
      <strong>${S.testKeeper?KEEPERS[S.testKeeper-1].title:S.testStage===5?'Full run':sessions78[S.testStage-1][0]}</strong><p>${S.testFinish} &nbsp; · &nbsp; ${S.kills} defeated &nbsp; · &nbsp; ${S.testTime} ridden</p>
      <div class="trial-pick"><div class="ux-b pri" data-f data-first data-id="trial-again" data-act="again">Ride again</div>
      <div class="ux-b" data-f data-id="trial-stages" data-act="stages">Choose stage</div>
      <div class="ux-b" data-f data-id="trial-home" data-act="home">Main menu</div></div></div></div></div>`;
    },
    acts:{
      again(ui) { kit.ridePractice(ui.state.testStage,ui.state.testRider,ui.state.testKeeper); },
      stages(ui) { kit.leavePractice(ui.state.testKeeper?'arena78':'practice78'); },
      home() { kit.leavePractice('title'); }
    },
    back() { kit.leavePractice('practice78'); }
  });
}

export const practiceArt = `
.dsui .ux.trial{background:linear-gradient(165deg,#13142bef,#2e1f37c9 52%,#121427f5);color:var(--paper)}
.dsui .trial .ux-in{display:grid;grid-template-rows:minmax(58u,1fr) min(332u,61%) minmax(41u,1fr);padding:0 40u;box-sizing:border-box;pointer-events:auto}
.dsui .trial-head,.dsui .trial-base,.dsui .trial-pick{display:flex;align-items:center;justify-content:space-between;gap:10u}
.dsui .trial-head small,.dsui .trial-foot small,.dsui .trial-recap small{display:block;color:var(--paint,var(--foil));text-transform:uppercase;font-size:11u;font-weight:800;letter-spacing:.16em;line-height:1.1}
.dsui .trial strong{display:block;font-family:var(--f-title,Georgia,serif);font-weight:800;font-size:36u;line-height:1.16;letter-spacing:-.035em}
.dsui .trial .ux-b{min-height:36u;cursor:pointer}
.dsui .trial-pick .ux-b{padding:0 14u;gap:8u;overflow:hidden}
.dsui .trial-pick img{display:block;width:35u;height:35u;object-fit:cover}
.dsui .trial-line{display:grid;grid-template-columns:repeat(4,1fr);gap:13u}
.dsui .trial .trial-card{position:relative;display:grid;grid-template-rows:1fr 118u;min-width:0;overflow:hidden;cursor:pointer;background:#121529;border:1u solid #ce986271;border-radius:5u;box-shadow:0 7u 20u #100c2073;transition:translate .19s,border-color .22s}
.dsui .trial .trial-card.foc,.dsui .trial .trial-card:hover{translate:0 -5u;border-color:var(--paint);box-shadow:0 0 0 1.5u var(--paint),0 10u 24u #08071999}
.dsui .trial-art{position:relative;overflow:hidden}
.dsui .trial-art svg{width:100%;height:100%;display:block;position:absolute;inset:0;transition:transform .5s}
.dsui .trial-card.foc svg{transform:scale(1.045)}
.dsui .trial-art i{position:absolute;left:10u;top:9u;background:#15132ad9;border:1px solid var(--paint);color:var(--paint);font:700 12u/1.5 monospace;border-radius:2u;padding:0 5u}
.dsui .trial-foot{padding:2u 15u 0}
.dsui .trial-foot small{font-size:10u}
.dsui .trial-footer,.dsui .trial-foot strong{font-size:24u;margin:5u 0}
.dsui .trial p{color:#e0d6e1;line-height:1.35;margin:0;font-size:13u;font-weight:500;white-space:normal}
.dsui .trial-base span{color:#ead4cb;font-size:13u;font-weight:600}
.dsui .trial-end .ux-in{display:flex;align-items:center;justify-content:center}
.dsui .trial-recap{text-align:center;background:linear-gradient(160deg,#2b203a,#121529 80%);border:1u solid var(--foil);border-radius:5u;padding:32u 43u;box-shadow:0 15u 50u #0c092a75}
.dsui .trial-recap strong{margin:12u 0}
.dsui .trial-recap .trial-pick{margin:28u 0 0}
.dsui:not(.reduce) .trial-float{animation:skySway 4s infinite ease-in-out alternate}
.dsui:not(.reduce) .trial-stars{animation:skyGlint 3s infinite ease-in-out alternate}
@keyframes skySway{from{transform:translateY(-3px)}to{transform:translateY(2px)}}
@keyframes skyGlint{from{opacity:.43}to{opacity:1}}
.dsui .chamber .trial-art{color:var(--paint);background:radial-gradient(ellipse at 50% 54%,var(--sky),transparent 82%),linear-gradient(178deg,#100f25 2%,var(--sky) 86%);border-bottom:1u solid var(--paint)}
.dsui .chamber .trial-art i{z-index:1}
.dsui .chamber .trial-art img{position:absolute;inset:0;margin:auto;width:100%;height:102%;object-fit:contain;filter:drop-shadow(0 5u 1u #0d0d27a0);transform-origin:50% 87%;transition:transform .4s cubic-bezier(.2,.85,.24,1)}
.dsui .chamber .trial-foot{padding-top:10u}
.dsui .chamber .trial-foot strong{font-size:23u}
.dsui:not(.reduce) .chamber .trial-card:is(.foc,:hover) img{transform:translateY(-1.3%) scale(1.055)}
.dsui:not(.reduce) .chamber .trial-card.foc svg{animation:guardCrown 21s linear infinite}
@keyframes guardCrown{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}
.dsui .trial-base .trial-actions{display:flex;gap:10u;margin-left:auto}
.dsui .trial-base .trial-actions .ux-b{padding-inline:16u}
@media(max-aspect-ratio:14/10){
 .dsui .trial .ux-in{grid-template-rows:1fr 356u 1fr}
 .dsui .trial .trial-card{grid-template-rows:1fr 145u}
 .dsui .trial p,.dsui .trial-base span{font-size:16u}
 .dsui .trial .ux-b{min-height:46u;font-size:17u}
}
`;
