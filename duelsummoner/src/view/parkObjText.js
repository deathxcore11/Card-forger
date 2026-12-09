// The words and the little sign glyphs of the park objectives (DECIDED 2 Dec: park-design/park-objectives-pickups-1202.md section 1): the entry card that slides in at the top
// left (Entering, the park's name, each objective with its sign and its prize), the small tracker it folds into, and the full list on the Pause screen. Strings only (no page, no three):
// src/view/parkObjView.js puts them on the page, src/view/pause.js in its Parks tab. The state is the sim's (g.pobj, src/sim/parkobj.js).
import { SIGNS, GOALS } from '../data/parkobj.js';

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const hex = c => '#' + c.toString(16).padStart(6, '0');
// each sign as a 16 x 16 glyph in its own colour (the shapes of its sky sign: a halo with rays, three standing cards, a stamp over a plate, ember chevrons, a crown with its ghost, a spiral)
const GLYPH = {
  boon: c => `<circle cx="8" cy="8" r="3.2" fill="none" stroke="${c}" stroke-width="1.6"/>` + [0, 1, 2, 3, 4, 5, 6, 7].map(k => { const a = k * Math.PI / 4, x0 = 8 + Math.cos(a) * 5, y0 = 8 + Math.sin(a) * 5, x1 = 8 + Math.cos(a) * 7.2, y1 = 8 + Math.sin(a) * 7.2; return `<line x1="${x0.toFixed(1)}" y1="${y0.toFixed(1)}" x2="${x1.toFixed(1)}" y2="${y1.toFixed(1)}" stroke="${c}" stroke-width="1.3" stroke-linecap="round"/>`; }).join(''),
  pick3: c => `<rect x="1.5" y="4" width="4.4" height="7" rx="0.8" fill="none" stroke="${c}" stroke-width="1.2" transform="rotate(-14 3.7 7.5)"/><rect x="5.8" y="2.6" width="4.4" height="7.4" rx="0.8" fill="${c}"/><rect x="10.1" y="4" width="4.4" height="7" rx="0.8" fill="none" stroke="${c}" stroke-width="1.2" transform="rotate(14 12.3 7.5)"/><line x1="3" y1="13.6" x2="13" y2="13.6" stroke="${c}" stroke-width="1.2" opacity=".6"/>`,
  press: c => `<rect x="6.6" y="1.4" width="2.8" height="4.2" rx="0.6" fill="${c}"/><rect x="3.6" y="5.4" width="8.8" height="2.6" rx="0.6" fill="${c}"/><rect x="2" y="11" width="12" height="3" rx="0.6" fill="none" stroke="${c}" stroke-width="1.3"/><circle cx="8" cy="12.5" r="0.9" fill="${c}"/>`,
  wager: c => `<path d="M2.5 9.5 L8 4 L13.5 9.5" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M2.5 14 L8 8.5 L13.5 14" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" opacity=".65"/>`,
  echo: c => `<path d="M4.4 12 L3.4 5.6 L6 8 L8 4.4 L10 8 L12.6 5.6 L11.6 12 Z" fill="none" stroke="${c}" stroke-width="1" opacity=".45" transform="translate(1.6 -1.6)"/><path d="M3 13.4 L2 6.6 L4.8 9 L7 5.2 L9.2 9 L12 6.6 L11 13.4 Z" fill="${c}"/>`,
  draw: c => `<path d="M8 8 m0 0 c1.2 0 1.8 1.4 0.8 2.2 c-1.4 1.2 -3.6 0 -3.4 -1.9 c0.3 -2.6 3.4 -3.6 5.4 -2.2 c2.3 1.6 2.1 5.2 -0.2 6.6 c-2.8 1.7 -6.6 0.4 -7.4 -2.8" fill="none" stroke="${c}" stroke-width="1.5" stroke-linecap="round"/>`
};
export function signGlyph(sign, px, dim) { const S = SIGNS[sign]; if (!S) return ''; const c = dim ? '#7d7466' : hex(S.col); return `<svg class="pob-g" width="${px || 16}" height="${px || 16}" viewBox="0 0 16 16" aria-hidden="true">${GLYPH[sign](c)}</svg>`; }
// a zone's objective in words: the card's line (long) or the tracker's (short)
export function goalWords(Z, short) {
  const G = GOALS[Z.kind]; if (!G) return ''; const n = Math.round(Z.n * 10) / 10;
  return (short ? G.short : G.text).replace('{n}', n).replace('{gap}', Z.gap && Z.gap.name ? Z.gap.name : 'the named gap');
}
// how far along: words for the tracker and the pause list
export function progressWords(Z) {
  if (Z.done) return 'Done';
  const f = v => (Math.round(v * 10) / 10).toString(), n = Z.n;
  switch (Z.kind) {
    case 'laps': case 'pump': return f(Math.min(Z.prog, 9) * n) + ' / ' + f(n) + (n === 1 ? ' lap' : ' laps') + (Z.lit ? ' · lifting' : '');
    case 'grind': case 'survive': return f(Math.min(Z.t, n * 3)) + ' / ' + f(n) + ' s' + (Z.lit ? ' · lifting' : '');
    case 'airs': case 'hold': return Z.k + ' / ' + n;
    case 'gap': return 'Not cleared';
    case 'score': return Math.round(Z.best + (Z.live || 0)).toLocaleString('en-US') + ' / ' + Math.round(n).toLocaleString('en-US') + (Z.sign === 'pick3' ? ' · step ' + Math.min(3, Math.floor(Z.prog * 3 + 1e-9)) + ' of 3' : '');
  }
  return '';
}
const bar = Z => { const f = Z.done ? 1 : Z.sign === 'boon' && Z.prog > 1 ? Z.prog - Math.floor(Z.prog) : Math.min(1, Z.prog); return `<i class="pob-bar"><b style="width:${(f * 100).toFixed(1)}%;background:${hex(SIGNS[Z.sign].col)}"></b></i>`; };
// the entry card: Entering, the park's name, how many objectives, then each with its sign, its goal and its prize
export function cardHtml(PS) {
  const live = PS.zones.filter(Z => !Z.done), n = PS.zones.length, tok = PS.tokens ? `<div class="pob-sub2">${PS.tokens - PS.left} of ${PS.tokens} tokens: the last clears the park</div>` : '';
  const head = `<div class="pob-k">Entering</div><div class="pob-name">${esc(PS.name)}</div><div class="pob-sub">${n ? n + (n === 1 ? ' objective' : ' objectives') + ', each once this visit' : PS.altar ? '' : 'No objectives here'}${PS.altar && !PS.altar.woke ? (n ? ' · ' : '') + 'Spell SUMMON to wake the altar' : ''}${PS.secs ? ' · ' + Math.ceil(PS.clock) + ' s on the clock' : ''}</div>`;
  return head + tok + PS.zones.map(Z => `<div class="pob-row${Z.done ? ' done' : ''}">${signGlyph(Z.sign, 18, Z.done)}<span class="pob-goal">${esc(goalWords(Z, true))}</span><span class="pob-prize" style="color:${hex(SIGNS[Z.sign].col)}">${esc(SIGNS[Z.sign].name)}</span></div>`).join('') + (live.length || !n ? '' : '<div class="pob-sub2">Every objective here is done</div>');
}
// the tracker: one line a zone (its glyph, the short goal, a fill bar), the clock of a timed park and the tokens
export function trackerHtml(PS) {
  const clock = PS.secs && !PS.cleared ? `<div class="pob-clock${PS.clock < 10 ? ' low' : ''}">${Math.max(0, Math.ceil(PS.clock))} s</div>` : '';
  const tok = PS.tokens ? `<div class="pob-trow">${signGlyph('draw', 14, PS.cleared)}<span>Tokens ${PS.tokens - PS.left} / ${PS.tokens}</span></div>` : '';
  return `<div class="pob-tname">${esc(PS.name)}${PS.cleared ? ' · cleared' : ''}</div>` + clock + PS.zones.map(Z => `<div class="pob-trow${Z.done ? ' done' : ''}${Z.in ? ' in' : ''}">${signGlyph(Z.sign, 14, Z.done)}<span>${esc(goalWords(Z, true))}</span>${Z.done ? '<em>done</em>' : bar(Z)}</div>`).join('') + tok;
}
// the Pause screen's Parks tab: every objective park of the run so far, the one ridden now first, each objective with its goal, its prize and how far along it is
export function pauseHtml(g) {
  const S = g && g.pobj; if (!S || !Object.keys(S.parks).length) return '';
  const keys = Object.keys(S.parks).sort((a, b) => (a === S.cur ? -1 : b === S.cur ? 1 : 0));
  return keys.map(k => { const PS = S.parks[k];
    const rows = PS.zones.map(Z => `<div class="pob-prow${Z.done ? ' done' : ''}">${signGlyph(Z.sign, 22, Z.done)}<div><b>${esc(SIGNS[Z.sign].name)}</b> <small>${esc(progressWords(Z))}</small><div class="pob-pg">${esc(goalWords(Z, false))}</div><div class="pob-pp">${esc(SIGNS[Z.sign].gives)}</div></div></div>`).join('');
    const extra = [PS.tokens ? 'Tokens ' + (PS.tokens - PS.left) + ' of ' + PS.tokens : '', PS.secs ? (PS.cleared ? 'Timed park' : Math.max(0, Math.ceil(PS.clock)) + ' s left') : '', PS.cleared ? 'Cleared' : ''].filter(Boolean).join(' · ');
    return `<h4>${esc(PS.name)}${k === S.cur ? ' <small>(here)</small>' : ''}</h4>${extra ? '<div class="pob-pe">' + esc(extra) + '</div>' : ''}${rows || '<div class="pob-pe">No objectives: pickups only</div>'}`; }).join('');
}
// the same list as plain rows, for the UI kit's pause screen (src/ui/dsui-bridge.js -> the kit's pause): the park the rider is in first
export function pauseRows(g) {
  const S = g && g.pobj; if (!S || !Object.keys(S.parks).length) return [];
  return Object.keys(S.parks).sort((a, b) => (a === S.cur ? -1 : b === S.cur ? 1 : 0)).map(k => { const PS = S.parks[k];
    const extra = [PS.tokens ? 'Tokens ' + (PS.tokens - PS.left) + ' of ' + PS.tokens : '', PS.secs && !PS.cleared ? Math.max(0, Math.ceil(PS.clock)) + ' s left' : '', PS.cleared ? 'Cleared' : ''].filter(Boolean).join(' · ');
    return { name: PS.name, here: k === S.cur, extra, rows: PS.zones.map(Z => ({ sign: Z.sign, col: hex(SIGNS[Z.sign].col), prize: SIGNS[Z.sign].name, goal: goalWords(Z, false), state: progressWords(Z), gives: SIGNS[Z.sign].gives, done: !!Z.done })) }; });
}
export const PARK_CSS = `
#pobCard { position:fixed; left:calc(18px + env(safe-area-inset-left)); top:calc(20vh + 46px + env(safe-area-inset-top)); z-index:31; pointer-events:none; width:min(370px, 82vw); font-family:var(--sans, system-ui); color:#f3ead6;
  transform:translateX(-120%); opacity:0; transition:transform .42s cubic-bezier(.2,.9,.3,1), opacity .3s; }
#pobCard.on { transform:none; opacity:1; } @media (max-width:1040px) { body.pobOn #rideHint { display:none !important; } }
#pobCard .pob-in { background:linear-gradient(100deg, rgba(20,14,8,.93), rgba(32,22,12,.9) 80%, rgba(32,22,12,0)); border-left:3px solid #e3b04b; padding:10px 52px 11px 13px; border-radius:2px 6px 6px 2px; }
#pobCard .pob-k { font-size:10px; letter-spacing:3px; text-transform:uppercase; color:#cdbb92; }
#pobCard .pob-name { font-family:var(--serif, Georgia, serif); font-size:23px; line-height:1.1; color:#f8dc8a; margin:2px 0 3px; text-shadow:0 2px 0 rgba(0,0,0,.4); }
#pobCard .pob-sub, #pobCard .pob-sub2 { font-size:11.5px; color:#d6c8a8; margin-bottom:6px; } #pobCard .pob-sub2 { margin:5px 0 0; }
#pobCard .pob-row { display:flex; align-items:center; gap:8px; padding:3px 0; font-size:13.5px; border-top:1px solid rgba(255,235,190,.08); opacity:0; transform:translateX(-14px); transition:opacity .3s, transform .35s; }
#pobCard.on .pob-row { opacity:1; transform:none; } #pobCard .pob-row:nth-child(5) { transition-delay:.08s; } #pobCard .pob-row:nth-child(6) { transition-delay:.16s; } #pobCard .pob-row:nth-child(7) { transition-delay:.24s; }
#pobCard .pob-row .pob-goal { flex:1; } #pobCard .pob-row .pob-prize { white-space:nowrap; text-shadow:0 1px 0 rgba(0,0,0,.6); font-size:11px; letter-spacing:1px; text-transform:uppercase; font-weight:600; }
#pobCard .pob-row.done { opacity:.45; } #pobCard .pob-row.done .pob-goal { text-decoration:line-through; }
#pobTrack { position:fixed; left:calc(18px + env(safe-area-inset-left)); top:calc(20vh + 46px + env(safe-area-inset-top)); z-index:30; pointer-events:none; min-width:190px; max-width:min(270px, 70vw); font-family:var(--sans, system-ui); color:#f3ead6;
  background:linear-gradient(100deg, rgba(20,14,8,.78), rgba(20,14,8,.5) 75%, rgba(20,14,8,0)); border-left:2px solid rgba(227,176,75,.8); padding:6px 12px 7px 9px; border-radius:2px 5px 5px 2px; opacity:0; transform:translateY(-6px); transition:opacity .35s, transform .35s; }
#pobTrack.on { opacity:1; transform:none; }
#pobTrack .pob-tname { font-family:var(--serif, Georgia, serif); font-size:13px; color:#f8dc8a; margin-bottom:3px; letter-spacing:.5px; }
#pobTrack .pob-trow { display:flex; align-items:center; gap:6px; font-size:12px; padding:1.5px 0; } #pobTrack .pob-trow span { flex:1; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
#pobTrack .pob-trow.done { opacity:.45; } #pobTrack .pob-trow.in span { color:#fff6dc; font-weight:600; } #pobTrack .pob-trow em { font-style:normal; font-size:10px; letter-spacing:1px; text-transform:uppercase; color:#9fd8a0; }
#pobTrack .pob-bar { display:block; width:54px; height:4px; background:rgba(255,255,255,.14); border-radius:2px; overflow:hidden; } #pobTrack .pob-bar b { display:block; height:100%; border-radius:2px; transition:width .25s; }
#pobTrack .pob-clock { position:absolute; right:-52px; top:4px; font:600 16px var(--serif, Georgia, serif); color:#f8dc8a; text-shadow:0 1px 0 rgba(0,0,0,.6); } #pobTrack .pob-clock.low { color:#ff9a7a; }
#pobTrack.flash { animation:pobFlash .7s ease-out; } @keyframes pobFlash { 0% { box-shadow:0 0 0 0 rgba(248,220,138,.0); } 30% { box-shadow:0 0 24px 2px rgba(248,220,138,.45); } 100% { box-shadow:0 0 0 0 rgba(248,220,138,0); } }
.pob-g { flex:none; display:block; }
#pmParks h4 { margin:12px 0 4px; font-family:var(--serif); letter-spacing:2px; color:var(--gold); font-size:14px; } #pmParks h4 small { color:#b9ab8a; letter-spacing:0; font-size:11px; }
#pmParks .pob-pe { font-size:12px; color:#cdbb92; margin-bottom:4px; }
#pmParks .pob-prow { display:flex; gap:10px; align-items:flex-start; padding:7px 0; border-bottom:1px solid rgba(255,255,255,.07); } #pmParks .pob-prow.done { opacity:.5; }
#pmParks .pob-prow b { font-size:14px; } #pmParks .pob-prow small { color:#cdbb92; margin-left:6px; } #pmParks .pob-pg { font-size:13px; margin-top:2px; } #pmParks .pob-pp { font-size:12px; color:#bfae8a; margin-top:2px; }
@media (prefers-reduced-motion: reduce) { #pobCard, #pobCard .pob-row, #pobTrack { transition:none; } }
`;
