// The feel sliders (?debug): every number in src/data/feel.js on a slider, applied live (applyFeel), with a button that copies the table as text.
// In the ride gym (?gym=1) the keyboard's keys sit behind a small KEYS tag (H), shown only while the keyboard is the input in hand.
import { devQuery } from '../core/devgate.js';
import { FEEL, applyFeel } from '../data/feel.js';
export function feelPanel() {
  const q = devQuery();
  if (/[?&]gym=1/.test(q)) {       // the keyboard's keys, behind a small KEYS tag at the left edge (H opens and closes it). Closed at first; put away while a controller or the touch buttons are in hand
    const st = document.createElement('style');
    st.textContent = '#gymKeys{position:fixed;left:calc(16px + env(safe-area-inset-left, 0px));top:calc(112px + env(safe-area-inset-top, 0px));z-index:35;min-height:26px;padding:0 10px;border-radius:8px;background:rgba(20,13,32,.7);border:1px solid rgba(224,183,101,.55);color:#e0b765;font:700 10px/1 Inter,system-ui,sans-serif;letter-spacing:.12em;cursor:pointer}' +
      '#gymCard{position:fixed;left:calc(16px + env(safe-area-inset-left, 0px));top:calc(144px + env(safe-area-inset-top, 0px));z-index:35;display:none;grid-template-columns:auto auto;gap:3px 12px;padding:8px 12px;border-radius:10px;background:rgba(20,13,32,.82);border:1px solid rgba(224,183,101,.45);color:#f3e6c8;font:600 11px/1.3 Inter,system-ui,sans-serif;letter-spacing:.02em;pointer-events:none}#gymCard b{color:#e0b765;font-weight:700}#gymCard.on{display:grid}' +
      'body:not([data-mode=play]) #gymKeys,body:not([data-mode=play]) #gymCard,body.touch #gymKeys,body.touch #gymCard,body[data-input=pad] #gymKeys,body[data-input=pad] #gymCard{display:none}';
    document.head.appendChild(st);
    const b = document.createElement('button'); b.id = 'gymKeys'; b.type = 'button'; b.tabIndex = -1; b.textContent = 'KEYS · H';
    const c = document.createElement('div'); c.id = 'gymCard';
    c.innerHTML = [['WASD', 'Steer'], ['Space', 'Ollie'], ['Shift', 'Boost'], ['J', 'Flip'], ['K', 'Grab'], ['L', 'Grind'], ['Q / E', 'Spin'], ['Ctrl', 'Manual'], ['X', 'Special']].map(r => '<b>' + r[0] + '</b><span>' + r[1] + '</span>').join('');
    const tog = () => c.classList.toggle('on'); b.addEventListener('click', e => { e.preventDefault(); tog(); b.blur(); }); window.addEventListener('keydown', e => { if (e.code === 'KeyH' && !e.repeat) tog(); });
    document.body.appendChild(b); document.body.appendChild(c); }
  if (!/[?&]debug/.test(q)) return;
  const box = document.createElement('div'); box.id = 'feelPanel';
  Object.assign(box.style, { position: 'fixed', right: '8px', top: 'calc(50% + 26px)', zIndex: 60, width: '270px', maxHeight: '45vh', overflow: 'auto', padding: '8px', borderRadius: '8px', background: '#120d16ee', border: '1px solid #c9a24a99', color: '#f3e6c8', font: '11px "Courier New", monospace', display: 'none' });
  const tog = document.createElement('button'); tog.id = 'feelTog'; tog.textContent = 'FEEL'; Object.assign(tog.style, { position: 'fixed', right: '8px', top: '50%', zIndex: 61, font: '11px monospace' });       // at the middle of the right edge: clear of the small map above and the touch buttons below
  tog.onclick = () => { box.style.display = box.style.display === 'none' ? 'block' : 'none'; };
  let html = '';
  for (const grp of Object.keys(FEEL)) { html += '<div style="color:#e0b765;margin:6px 0 2px">' + grp + '</div>';
    for (const k of Object.keys(FEEL[grp])) { const v = FEEL[grp][k], max = v > 0 ? +(v * 3).toPrecision(3) : 1, step = +(max / 300).toPrecision(2);
      html += '<label style="display:flex;gap:4px;align-items:center"><span style="width:96px">' + k + '</span><input type="range" min="0" max="' + max + '" step="' + step + '" value="' + v + '" data-g="' + grp + '" data-k="' + k + '" style="width:110px"><b data-v="' + grp + '.' + k + '">' + v + '</b></label>'; } }
  html += '<button id="feelCopy" style="margin-top:6px">copy table</button>';
  box.innerHTML = html; document.body.appendChild(box); document.body.appendChild(tog);
  box.addEventListener('input', e => { const el = e.target; if (!el.dataset.g) return; const v = +el.value; FEEL[el.dataset.g][el.dataset.k] = v; box.querySelector('[data-v="' + el.dataset.g + '.' + el.dataset.k + '"]').textContent = v; applyFeel(); });
  box.querySelector('#feelCopy').onclick = () => { try { navigator.clipboard.writeText(JSON.stringify(FEEL, null, 1)); } catch (e) { /* the table is also in the console */ } console.log(JSON.stringify(FEEL, null, 1)); };
}
