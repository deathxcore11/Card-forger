// The speed rules proof (29 Nov 2026, doc "How riding works at speed in the parks"): a small landscape card over the real game on the bell court.
// Three builds set the movement mods (Cruise, Fast, Maxed), one switch turns the speed rules (the sim's feel3 option) on and off for an A/B ride,
// and a 60 s frame-time log gives p50, p95, p99 and the frames over 8.3 ms as text to copy. View only: it writes the build through the Deck Box mods
// slot and recompute, and the rules switch through game.opts.feel3, which the sim reads each tick. Keys 1, 2, 3 pick a build, 4 flips the rules, 5 logs.
import { recompute } from '../sim/field.js';
import { flowOf } from '../sim/ride.js';
import { placeSpec } from '../gen/world/places.js';

export const PROOF_BUILDS = [
  { id: 'cruise', name: 'Cruise', note: 'no speed items', move: 0, air: 0 },
  { id: 'fast', name: 'Fast', note: 'half the speed cap, 1 air jump', move: 0.5, air: 1 },
  { id: 'maxed', name: 'Maxed', note: 'speed cap, 2 air jumps', move: 1, air: 2 },
];

const CSS = `
#pfCard{position:fixed;left:max(10px,env(safe-area-inset-left,0px));top:50%;transform:translateY(-50%);z-index:40;width:212px;padding:10px 11px 9px;border-radius:12px;
  background:linear-gradient(180deg,rgba(22,16,30,.86),rgba(12,9,18,.9));border:1px solid rgba(224,183,101,.45);box-shadow:0 6px 24px rgba(0,0,0,.45),inset 0 0 0 1px rgba(255,240,210,.05);
  color:#f3e6c8;font:500 11px/1.35 Inter,system-ui,sans-serif;letter-spacing:.02em;pointer-events:auto;user-select:none;-webkit-user-select:none}
#pfCard.min{width:auto;padding:6px 10px}#pfCard.min .pfBody{display:none}
#pfCard h4{margin:0;font:700 10px/1 Inter,system-ui,sans-serif;letter-spacing:.16em;text-transform:uppercase;color:#e0b765;display:flex;justify-content:space-between;align-items:center;gap:10px;cursor:pointer}
#pfCard .pfRow{display:flex;gap:4px;margin-top:8px}
#pfCard button{flex:1;min-height:30px;border-radius:8px;border:1px solid rgba(224,183,101,.4);background:rgba(36,28,44,.75);color:#f3e6c8;font:600 11px Inter,system-ui,sans-serif;cursor:pointer;padding:0 4px}
#pfCard button.on{background:#e0b765;color:#1a1410;border-color:#e0b765}
#pfCard button.off{background:rgba(60,40,40,.7);border-color:rgba(255,180,160,.35)}
#pfCard .pfNote{margin-top:4px;color:rgba(243,230,200,.62);font-size:10px;min-height:13px}
#pfCard dl{display:grid;grid-template-columns:auto 1fr;gap:2px 8px;margin:8px 0 0}#pfCard dt{color:rgba(243,230,200,.6)}#pfCard dd{margin:0;text-align:right;font-variant-numeric:tabular-nums}
#pfCard .pfBar{height:5px;border-radius:3px;background:rgba(255,255,255,.1);overflow:hidden;margin-top:3px}#pfCard .pfBar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#e0b765,#ffe6a8)}
#pfCard .pfPerf{margin-top:8px;white-space:pre-wrap;font:500 10px/1.35 ui-monospace,Menlo,monospace;color:#f3e6c8;max-height:96px;overflow:auto}
#pfCard .pfKeys{margin-top:6px;color:rgba(243,230,200,.45);font-size:9.5px}
#pfGo{position:fixed;left:50%;bottom:86px;transform:translateX(-50%);z-index:61;min-height:44px;padding:0 22px;border-radius:999px;border:1px solid #e0b765;background:#e0b765;color:#1a1410;font:700 13px Inter,system-ui,sans-serif;letter-spacing:.06em;cursor:pointer;display:none}
body[data-mode=start] #pfGo{display:block}body[data-mode=start] #pfCard{display:none}body:has(#menuScreen.on) #pfGo{display:none}
@media (max-height:520px){#pfCard{top:auto;bottom:48px;transform:none;width:188px;padding:7px 9px;font-size:10px}#pfCard .pfRow{margin-top:6px}#pfCard dl{margin-top:6px}#pfCard button{min-height:26px}#pfCard .pfKeys,#pfCard .pfBN{display:none}}
`;

// p50/p95/p99 of the frame gaps, and how many missed a 120 Hz (8.3 ms) and a 60 Hz (16.7 ms) slot
export function frameStats(ms) {
  const s = ms.slice().sort((a, b) => a - b), n = s.length, at = q => (n ? s[Math.min(n - 1, Math.floor(q * n))] : 0);
  let o8 = 0, o16 = 0, sum = 0; for (const v of s) { sum += v; if (v > 8.34) o8++; if (v > 16.7) o16++; }
  return { n, mean: n ? sum / n : 0, p50: at(0.5), p95: at(0.95), p99: at(0.99), max: n ? s[n - 1] : 0, over8: o8, over16: o16 };
}

export function makeProofCard(game, o) {
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const el = document.createElement('div'); el.id = 'pfCard';
  el.innerHTML = '<h4><span>Speed rules test</span><span class="pfMin">hide</span></h4><div class="pfBody">'
    + '<div class="pfRow pfBuilds">' + PROOF_BUILDS.map((b, i) => '<button data-b="' + i + '">' + b.name + '</button>').join('') + '</div><div class="pfNote pfBN"></div>'
    + '<div class="pfRow"><button class="pfRules"></button></div>'
    + '<dl><dt>Speed</dt><dd class="pfSp">-</dd><dt>Rail</dt><dd class="pfRl">-</dd><dt>Air jumps</dt><dd class="pfAj">-</dd><dt>Set of five</dt><dd class="pfFv">-</dd></dl>'
    + '<div style="margin-top:6px;display:flex;justify-content:space-between"><span style="color:rgba(243,230,200,.6)">Charge</span><span class="pfCh">-</span></div><div class="pfBar"><i class="pfChB"></i></div>'
    + '<div class="pfRow"><button class="pfLog">Log 60 s of frames</button></div><div class="pfPerf"></div>'
    + '<div class="pfKeys">Keys: 1 2 3 build, 4 rules, 5 frame log</div></div>';
  document.body.appendChild(el);
  const go = document.createElement('button'); go.id = 'pfGo'; go.textContent = 'Ride the bell court'; document.body.appendChild(go);
  const q = c => el.querySelector(c), perfEl = q('.pfPerf');
  let build = 1;
  const S = { build: () => build, rules: () => !!game.opts.feel3 };
  function applyBuild(i) { build = i; const b = PROOF_BUILDS[i]; game.metaMods = Object.assign({}, game.metaMods || {}, { move: b.move, airJumps: b.air }); if (game.field) recompute(game);
    el.querySelectorAll('.pfBuilds button').forEach((x, k) => x.classList.toggle('on', k === i)); q('.pfBN').textContent = b.note; }
  function setRules(on) { game.opts.feel3 = !!on; const B = q('.pfRules'); B.textContent = on ? 'Speed rules: on' : 'Speed rules: off (old ride)'; B.classList.toggle('on', !!on); B.classList.toggle('off', !on); }
  el.querySelectorAll('.pfBuilds button').forEach((x, k) => x.addEventListener('click', e => { e.stopPropagation(); applyBuild(k); }));
  q('.pfRules').addEventListener('click', e => { e.stopPropagation(); setRules(!game.opts.feel3); });
  q('h4').addEventListener('click', e => { e.stopPropagation(); el.classList.toggle('min'); q('.pfMin').textContent = el.classList.contains('min') ? 'show' : 'hide'; });
  // the frame log: its own rAF loop, so it measures what the screen shows whatever the game loop does
  let logT0 = 0, logLast = 0; const gaps = [];
  function logFrame(now) { if (!logT0) return; if (logLast) gaps.push(now - logLast); logLast = now; const left = 60 - (now - logT0) / 1000;
    if (left > 0) { if ((gaps.length & 31) === 0) perfEl.textContent = 'Logging: ' + Math.ceil(left) + ' s left, keep riding'; requestAnimationFrame(logFrame); return; }
    const F = frameStats(gaps), sz = o && o.renderSize ? o.renderSize() : '', txt = 'Frames ' + F.n + ' in 60 s (' + (F.n / 60).toFixed(0) + ' fps)\np50 ' + F.p50.toFixed(2) + ' ms  p95 ' + F.p95.toFixed(2) + '  p99 ' + F.p99.toFixed(2) + '  max ' + F.max.toFixed(1)
      + '\nOver 8.3 ms: ' + F.over8 + ' (' + (100 * F.over8 / Math.max(1, F.n)).toFixed(1) + '%)  over 16.7: ' + F.over16 + '\nScreen ' + innerWidth + 'x' + innerHeight + ' @' + devicePixelRatio + (sz ? '  render ' + sz : '') + '\nRules ' + (game.opts.feel3 ? 'on' : 'off') + ', build ' + PROOF_BUILDS[build].name + ', enemies ' + (game.enemyCount ? game.enemyCount() : '?');
    logT0 = 0; perfEl.textContent = txt; const cp = document.createElement('button'); cp.textContent = 'Copy'; cp.style.cssText = 'margin-top:6px;min-height:26px;width:100%';
    cp.addEventListener('click', e => { e.stopPropagation(); const done = () => { cp.textContent = 'Copied'; }; try { navigator.clipboard.writeText(txt).then(done, () => sel()); } catch (er) { sel(); } }); perfEl.appendChild(cp);
    function sel() { const r = document.createRange(); r.selectNodeContents(perfEl.firstChild || perfEl); const s = getSelection(); s.removeAllRanges(); s.addRange(r); cp.textContent = 'Selected: copy it'; } }
  function startLog() { if (logT0) return; gaps.length = 0; logLast = 0; logT0 = performance.now(); perfEl.textContent = 'Logging: 60 s left, keep riding'; requestAnimationFrame(logFrame); }
  q('.pfLog').addEventListener('click', e => { e.stopPropagation(); startLog(); });
  window.addEventListener('keydown', e => { if (e.repeat) return; const k = e.code; if (k === 'Digit1' || k === 'Digit2' || k === 'Digit3') applyBuild(+k.slice(5) - 1); else if (k === 'Digit4') setRules(!game.opts.feel3); else if (k === 'Digit5') startLog(); });
  setRules(true); applyBuild(build);
  let t = 0;
  function update(dt) { t += dt; if (t < 0.1) return; t = 0; const g = game, r = g.p && g.p.ride; if (!r) return;
    q('.pfSp').textContent = (r.on ? r.speed : Math.hypot(g.p.vx || 0, g.p.vz || 0)).toFixed(1) + ' m/s';
    q('.pfRl').textContent = r.grind ? 'on, ' + r.speed.toFixed(0) + ' m/s' + (r.grind.store ? ' +' + r.grind.store.toFixed(0) + ' banked' : '') : r.dive ? 'diving to a line' : '-';
    const aj = (g.mods && g.mods.airJumps) | 0; q('.pfAj').textContent = aj ? (aj - ((r.airJ | 0))) + ' of ' + aj + ' left' : 'none in this build';
    const B = flowOf(g), ch = B.boost === undefined ? 1 : B.boost; q('.pfCh').textContent = Math.round(ch * 100) + '%'; q('.pfChB').style.width = Math.round(Math.max(0, Math.min(1, ch)) * 100) + '%';
    let fv = '-'; const PK = g.map && g.map.world && g.map.world.parks;
    if (PK && g.fifths) for (const P of PK.near(g.p.x, g.p.z, 0)) { if (P.type !== 'place') continue; const sp = placeSpec(P.kind); if (!sp || !sp.fives) continue; const s = g.fifths.get(P.id + '#0'); if (!s) continue;
      let n = 0; for (let i = 0; i < 5; i++) if (s.mask & (1 << i)) n++; fv = s.done ? 'sounded' : n + ' of 4, then the empty spot'; break; }
    q('.pfFv').textContent = fv; }
  return { el, go, update, applyBuild, setRules, state: S };
}
