/* Duel Summoner UI kit (DSUI): the engine. Plain DOM, no dependencies, one global: DSUI.
   The same file runs in the game, in the Bible tool and in the preview page, so what you see there is what the game shows.

   DSUI.mount(el, opts) -> ui
     opts.art(id)      -> url of a picture for a model id ('wyv3', 'd2-wend', 'it-seventh-bell'). The game gives its own renders.
     opts.world(name)  -> url of a still for world screens in a preview. In the game leave it out: the world is the game.
     opts.clock()      -> {bpm, beats} from the band (musicClock). Left out: a steady clock at the screen's own tempo.
     opts.role         'primary' (default) or 'companion' (the Thor's lower screen). A companion needs opts.primary = ui.
     opts.pad          'auto' (default), 'xbox', 'ps', 'nin', 'keys' or 'touch'.
     opts.game         true in the game: screens that lie over the run (the HUD, pause, offers, chests) are clear glass and draw no sky.
     opts.fx           false turns the drawn sky off everywhere.
     opts.shadow       true seals the mount in a shadow root so the page's own CSS cannot reach in (needs dsui-css.js, which holds the CSS as text),
                       or the path of dsui.css to link it there. Fonts still load from the page. ui.el is the kit root, ui.host the element you gave.
     A screen change closes and opens like a mouth. ui.show(id, {mouth: 'mouth-pell-e'}) or a screen's own mouth(state) makes it that duelist's face.
     opts.hero(slot, spec) puts the one live model of a screen into slot. spec = {model} or {board}, or null to stop.
   ui.show(id, {then})  ui.back()  ui.set({key: value})  ui.press('A')  ui.on(event, fn)  ui.refresh()  ui.refresh('hand')  ui.demo(true)
   ui.toast({...})  ui.banner({...})  ui.pop(html)  ui.burst(xq, yq, {...})  ui.burstAt(node, {...})  ui.shake(0..4)  ui.flash(colour)  ui.after(ms, fn)  ui.atBeat(n, fn)
   Bindings in a screen's HTML: data-t (text), data-w (width %), data-sw (a sweep, 1 to 0), data-sx (a bar, 0 to 1), data-on (a class).
   Events: 'act' {screen, name, arg}, 'nav' {from, to}, 'sfx' {name}, 'beat' {beat, bar}.

   The fit rule (SCR-02): one stage of 1920 by 1080, drawn in q units, q = min(width / 177.78, height / 100).
   Wider screens show more sky at the sides and HUD corners slide to the real edges. A screen at least 128q tall (a Fold)
   puts the companion panel under the stage. The Thor puts it on the lower screen. Everything else opens it as a drawer. */
(function (root) {
'use strict';
const SCREENS = {};
const ORDER = [];
/* q sizes in a string of HTML become calc(). Picture addresses are left alone: a data: address can hold "7q" by chance. */
/* a word's size never drops under --fmin (0 on a big screen; a phone on its side sets it, dsui-css.js fit-short), so q-sized words stay readable where q is small */
const FMIN = s => s.replace(/font-size:\s*(-?\d*\.?\d+)q(?![\w%])/g, 'font-size:max(calc(var(--q)*$1),var(--fmin,0px))').replace(/font-size:calc\(var\(--q\)\*([\d.]+)\)/g, 'font-size:max(calc(var(--q)*$1),var(--fmin,0px))').replace(/font:(\d+) calc\(var\(--q\)\*([\d.]+)\)/g, 'font:$1 max(calc(var(--q)*$2),var(--fmin,0px))').replace(/font:(\d+) (-?\d*\.?\d+)q(?![\w%])/g, 'font:$1 max(calc(var(--q)*$2),var(--fmin,0px))');
function Q(html) { return FMIN(String(html)).replace(/(src="[^"]*"|url\([^)]*\))|(^|[^\w#.\-])(-?\d*\.?\d+)q(?![\w%])/g, (m, keep, a, n) => keep ? keep : a + 'calc(var(--q)*' + n + ')'); }
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const MARKS = {
  xbox: { A: 'A', B: 'B', X: 'X', Y: 'Y', LB: 'LB', RB: 'RB', LT: 'LT', RT: 'RT', MENU: '≡', VIEW: '⧉' },
  ps:   { A: '✕', B: '○', X: '□', Y: '△', LB: 'L1', RB: 'R1', LT: 'L2', RT: 'R2', MENU: '≡', VIEW: '▭' },
  nin:  { A: 'B', B: 'A', X: 'Y', Y: 'X', LB: 'L', RB: 'R', LT: 'ZL', RT: 'ZR', MENU: '+', VIEW: '−' },
  keys: { A: 'Enter', B: 'Esc', X: 'X', Y: 'Y', LB: 'Q', RB: 'E', LT: 'Shift', RT: 'Space', MENU: 'P', VIEW: 'Tab' },
  touch:{ A: '', B: '', X: '', Y: '', LB: '‹', RB: '›', LT: '', RT: '', MENU: '', VIEW: '' }       /* on touch the face marks are colour dots; the tab-bar chips are the tap targets for the tabs, so they show which way they turn; the rest carry no mark (dsui-css.js) */
};
function padFamily(id) { id = String(id || '').toLowerCase();
  if (/054c|dualsense|dualshock|playstation/.test(id)) return 'ps';
  if (/057e|nintendo|joy-con|pro controller/.test(id)) return 'nin';
  return 'xbox'; }

/* ---------- the drawn sky: low resolution, dithered, it keeps the beat and it looks back */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => v / 16 - 0.5);
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const SKIES = {
  morning: { sky: ['#2b1b4d', '#5a3a86', '#a8559a', '#e8799a', '#ffb07a', '#ffd9a0', '#fff1cf'], ground: ['#3a2140', '#6b3a4a', '#a8603f', '#d99a55', '#f2c57a'], body: 'sun', disc: '#fff3c4', rim: '#ffd27a', ridge: '#3b2148', eye: '#ff5fae', grid: '#ffd9a0', stars: 0 },
  evening: { sky: ['#12081f', '#2a1045', '#5b1b6b', '#a32a78', '#e8556a', '#ff8a4c', '#ffc46a'], ground: ['#170a22', '#33123a', '#5d1d4a', '#8f3552', '#c25a4c'], body: 'eclipse', disc: '#07040c', rim: '#ffd27a', ridge: '#12081c', eye: '#ffd27a', grid: '#ff5fae', stars: .0018 },
  night:   { sky: ['#05030c', '#0b0a24', '#141a4a', '#1f2f78', '#2f4fa8', '#3d78c8', '#6fb4e8'], ground: ['#05040d', '#0b0d24', '#141a3d', '#1e2a58', '#2a3f78'], body: 'moon', disc: '#dfe8ff', rim: '#9fc0ff', ridge: '#070616', eye: '#5ef2ff', grid: '#5ef2ff', stars: .004 },
  void:    { sky: ['#05030a', '#0f0720', '#1f0d3d', '#3a1466', '#5e1f96', '#8a3fd0', '#b26bff'], ground: ['#05030a', '#0d0619', '#170a2c', '#241045', '#33185f'], body: 'eye', disc: '#0a0514', rim: '#b26bff', ridge: '#07040f', eye: '#b26bff', grid: '#b26bff', stars: .003 }
};
/* every map has its own morning sky; evening and night are made from it, so all 24 skies come from eight palettes */
const MAPSKY = {
  'open-desert':        { sky: SKIES.morning.sky, ground: SKIES.morning.ground, grid: '#ffd9a0', eye: '#ff5fae', stars: 0 },
  'ashen-orchard':      { sky: ['#1a1216', '#3a2228', '#6b3430', '#a8502f', '#d97a35', '#f2b060', '#ffe2a8'], ground: ['#151214', '#2a2426', '#40383a', '#5a4e4c', '#7a6a60'], grid: '#ff8a4c', eye: '#ff8a4c', stars: 0 },
  'frostbound-archive': { sky: ['#0f1a3a', '#243a6e', '#3f66a8', '#6f9fd6', '#a8d0f0', '#d6ecff', '#ffffff'], ground: ['#1a2748', '#35508a', '#6f93c4', '#b4d2ee', '#eef7ff'], grid: '#5ef2ff', eye: '#5ef2ff', stars: 0 },
  'kite-steppe':        { sky: ['#0f2a3a', '#1f5560', '#3a8a80', '#7fc49a', '#c8e6a0', '#f2f0b0', '#fffbe0'], ground: ['#1f3320', '#3a5a2a', '#648a3a', '#9ab85a', '#d6e08a'], grid: '#fff3c4', eye: '#9ff2c8', stars: 0 },
  'stormglass-flats':   { sky: ['#0a0c1c', '#1a2040', '#2f3a6e', '#4a5a9a', '#6f86c0', '#a8b8e0', '#f0f4ff'], ground: ['#0c0e1a', '#1c2236', '#2f3a58', '#48587e', '#6a7ea8'], grid: '#ffe94a', eye: '#ffe94a', stars: 0 },
  'sporefen':           { sky: ['#0d1410', '#16302a', '#1f5a48', '#3a8a5a', '#7fc45a', '#c8e85a', '#f6ffb0'], ground: ['#0a140c', '#143020', '#1f4a2a', '#2f6a3a', '#5a8f3f'], grid: '#ff5fae', eye: '#a6ff4d', stars: 0 },
  'dawn-causeway':      { sky: ['#2a1a4a', '#5a2f7a', '#a84a8a', '#f07a9a', '#ffb0a0', '#ffd9b8', '#fff6e0'], ground: ['#3a2040', '#6a3a5a', '#a85f7a', '#e09aa0', '#ffd6c8'], grid: '#ffd27a', eye: '#ffd27a', stars: 0 },
  'starless-vault':     { sky: ['#020206', '#06061a', '#0c0c2c', '#141440', '#1c1c58', '#2a2a78', '#4a4aa8'], ground: ['#020208', '#060614', '#0a0a22', '#101032', '#181848'], grid: '#b26bff', eye: '#b26bff', stars: 0 }
};
const mixH = (a, b, t) => { const A = hex(a), B = hex(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
function prep(s) { s.skyC = s.sky.map(hex); s.groundC = s.ground.map(hex); s.discC = hex(s.disc); s.rimC = hex(s.rim); s.ridgeC = hex(s.ridge); s.eyeC = hex(s.eye); s.gridC = hex(s.grid); return s; }
for (const k in SKIES) prep(SKIES[k]);
/* a sky key: 'morning', 'evening', 'night', 'void', or 'map:<map id>:<0 morning | 1 evening | 2 night>' */
function getSky(key) { if (SKIES[key]) return SKIES[key]; const m = /^map:([\w-]+):(\d)$/.exec(key || ''); const base = m && MAPSKY[m[1]]; if (!base) return SKIES.evening;
  const t = +m[2], n = base.sky.length; let s;
  if (t === 0) s = { sky: base.sky, ground: base.ground, body: 'sun', disc: '#fff3c4', rim: base.sky[n - 2], ridge: mixH(base.sky[0], '#09060f', .45), stars: base.stars };
  else if (t === 1) s = { sky: base.sky.map((c, i) => mixH(mixH(c, '#4a1050', .42 - i * .04), '#ff7a4c', i > 3 ? .18 : 0)), ground: base.ground.map(c => mixH(c, '#2a0f3a', .5)), body: 'eclipse', disc: '#07040c', rim: '#ffd27a', ridge: mixH(base.sky[0], '#050308', .7), stars: .0018 };
  else s = { sky: base.sky.map((c, i) => mixH(c, i < 4 ? '#04030f' : '#101a48', .72 - i * .05)), ground: base.ground.map(c => mixH(c, '#04030f', .68)), body: 'moon', disc: '#dfe8ff', rim: '#9fc0ff', ridge: '#04030c', stars: m[1] === 'starless-vault' ? 0 : .004 };
  s.eye = base.eye; s.grid = base.grid; return (SKIES[key] = prep(s)); }
function hash(x, y) { let n = (x * 374761393 + y * 668265263) | 0; n = (n ^ (n >>> 13)) * 1274126177 | 0; return ((n ^ (n >>> 16)) >>> 0) / 4294967295; }
function ridgeH(x) { return 6 + 5 * Math.sin(x * .071) + 3 * Math.sin(x * .19 + 1.3) + 2 * Math.sin(x * .43 + .7); }
function drawSky(fx, sky, time, beats, pulse) {
  const S = getSky(sky), w = fx.w, h = fx.h, d = fx.img.data;
  const hz = Math.round(h * .64), sx = w * .68, sy = h * .34, R = h * .17, N = S.skyC.length, G = S.groundC.length;
  const bar = Math.floor(beats / 4), inBar = beats - bar * 4, look = inBar < .6;         // the sky opens its eyes on each bar line
  const faceX0 = Math.round(w * .5 - 40), fw = 13, gap = 4;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, b = BAYER[(y & 3) * 4 + (x & 3)];
      let c;
      if (y < hz) {
        const dx = x - sx, dy = (y - sy) * 1.25, r = Math.sqrt(dx * dx + dy * dy), a = Math.atan2(dy, dx);
        let v = y / hz + .13 * Math.sin(a * 3 + r * .085 - time * .35) * Math.min(1, r / (R * 1.2)) + .04 * Math.sin(x * .045 + time * .22) + pulse * .05 * Math.max(0, 1 - r / (h * .9));
        let k = Math.floor(v * (N - 1) + b * .9 + .5); k = k < 0 ? 0 : k >= N ? N - 1 : k; c = S.skyC[k];
        if (S.stars && y < hz - 8 && hash(x, y) < S.stars) { const tw = .5 + .5 * Math.sin(time * 2 + x * 7 + y * 3); if (tw > .35) c = [255, 255, 255]; }
        if (r < R + 2.2) {                                                               // the body in the sky
          if (r > R) c = S.rimC;
          else { c = S.discC;
            if (S.body !== 'eclipse') {
              const ex = Math.abs(dx) - R * .36, ey = (y - sy) + R * .12;
              if (S.body === 'eye') { const pr = Math.sqrt(dx * dx + (y - sy) * (y - sy) * (look ? 1 : 9)); if (pr < R * .62) c = S.rimC; if (pr < R * .26) c = [255, 255, 255]; }
              else if (look ? (Math.abs(ex) < 2.2 && Math.abs(ey) < 2.2) : (Math.abs(ex) < 3.2 && Math.abs(ey) < .9)) c = S.ridgeC;
              else if (S.body !== 'eye' && Math.abs(dx) < R * .2 && Math.abs((y - sy) - R * .42) < .8) c = S.ridgeC;
            } else if (r > R - 1.2 && pulse > .2) c = [255, 255, 255];
          }
        }
        const rh = hz - ridgeH(x);                                                       // the mountain ring and its five faces
        if (y >= rh) c = S.ridgeC;
        const fi = Math.floor((x - faceX0) / (fw + gap)), fx0 = faceX0 + fi * (fw + gap);
        if (fi >= 0 && fi < 5 && x - fx0 < fw && y >= hz - 21 && y < hz) {
          c = S.ridgeC;
          if (y < hz - 19 && ((x - fx0) % 4) === 1) c = S.ridgeC;
          if (fi !== 4 && y >= hz - 14 && y <= hz - 13 && (x - fx0 === 3 || x - fx0 === 4 || x - fx0 === 8 || x - fx0 === 9)) c = pulse > .15 ? S.eyeC : [S.eyeC[0] * .35, S.eyeC[1] * .35, S.eyeC[2] * .35];
        }
      } else {
        const dd = (y - hz) / (h - hz), z = 1 / (dd + .03);
        let k = Math.floor(dd * (G - 1) + b * .9 + .5); k = k < 0 ? 0 : k >= G ? G - 1 : k; c = S.groundC[k];
        const gz = z * .9 + beats * .5, gx = (x - w / 2) * z * .035;
        if ((gz - Math.floor(gz)) < .07 + dd * .05 || Math.abs(gx - Math.round(gx)) < .035 * z * .5) { const m = .22 + dd * .5; c = [c[0] + (S.gridC[0] - c[0]) * m, c[1] + (S.gridC[1] - c[1]) * m, c[2] + (S.gridC[2] - c[2]) * m]; }
      }
      d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
    }
  }
  fx.ctx.putImageData(fx.img, 0, 0);
}

/* ---------- mount */
function mount(el, opts) {
  opts = opts || {};
  const host = el;
  if (opts.shadow && el.attachShadow) {   /* a sealed mount: the page's own CSS cannot reach in, and the kit's cannot leak out */
    const sr = el.shadowRoot || el.attachShadow({ mode: 'open' }); sr.innerHTML = '';
    const own = ':host{display:block;position:relative}.dsui{position:absolute;inset:0}';
    if (typeof opts.shadow === 'string') { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = opts.shadow; sr.appendChild(l); const st = document.createElement('style'); st.textContent = own; sr.appendChild(st); }
    else { let ok = false; try { if (!DSUI.sheet_) { DSUI.sheet_ = new CSSStyleSheet(); DSUI.sheet_.replaceSync(FMIN(DSUI.css || '') + own); } sr.adoptedStyleSheets = [DSUI.sheet_]; ok = true; } catch (e) {}
      if (!ok) { const st = document.createElement('style'); st.textContent = FMIN(DSUI.css || '') + own; sr.appendChild(st); } }
    el = document.createElement('div'); sr.appendChild(el);
  }
  const ui = { el, host, opts, state: Object.assign({}, DSUI.demoState ? DSUI.demoState() : {}, opts.state || {}), cur: null, stack: [], L: {}, companions: [], role: opts.role || 'primary', pad: 'xbox', bpm: 84 };
  el.classList.add('dsui', 'role-' + ui.role); el.tabIndex = 0;
  DSUI.mounts.add(el);
  el.innerHTML = '<canvas class="fx"></canvas><img class="world" alt="" hidden><div class="veil"></div><div class="fpan"></div><div class="edge"><div class="in"></div></div><div class="stage"></div><canvas class="pfx"></canvas><div class="pops"><div class="toasts"></div><div class="banner"></div><div class="mid"></div></div><div class="flashv"></div><div class="fe"></div><div class="comp"><div class="chead"></div><div class="cols"></div><div class="cfoot"></div></div><div class="scan"></div><div class="lids"><i></i><img class="maw" alt=""><i></i></div>';
  const $ = s => el.querySelector(s);
  const D = { fx: $('canvas.fx'), world: $('img.world'), edge: $('.edge'), edgeIn: $('.edge>.in'), stage: $('.stage'), comp: $('.comp'), cols: $('.comp>.cols'), chead: $('.chead'), cfoot: $('.cfoot'), lids: $('.lids'), maw: $('.lids .maw'), pfx: $('canvas.pfx'), fe: $('.fe'), pops: $('.pops'), toasts: $('.toasts'), banner: $('.banner'), mid: $('.mid'), flashv: $('.flashv') };
  ui.dom = D;
  const fx = { ctx: D.fx.getContext('2d'), w: 0, h: 0, img: null, last: 0 };
  let binds = {}, tally = [], tallyAt = 0, focusEl = null, t0 = performance.now(), lastBeat = -1, bOff = 0, raf = 0, dead = false, demoOn = false, lastT = 0, timers = [], beatQ = [], acc = 0, bannerT = 0, pdirty = false;

  ui.on = (ev, fn) => { (ui.L[ev] = ui.L[ev] || []).push(fn); return ui; };
  ui.emit = (ev, data) => { (ui.L[ev] || []).forEach(fn => { try { fn(data, ui); } catch (e) { console.error(e); } }); };
  ui.art = id => (opts.art ? opts.art(id) : 'art/' + id + '.png');
  ui.img = (id, style, cls) => `<img data-art="${id}" src="${ui.art(id)}" alt="" ${cls ? `class="${cls}"` : ''} ${style ? `style="${style}"` : ''} draggable="false">`;
  /* a picture shown large (a big moment's creature, boss or chest): where the game draws the pictures itself (opts.bigArt) it draws this one at twice the size, so it is not a small picture stretched */
  ui.imgBig = (id, style, cls) => ui.img(id && opts.bigArt ? id + '@2x' : id, style, cls);
  ui.g = b => `<span class="g ${b}${b.length > 1 ? ' sq' : ''}" data-g="${b}">${MARKS[ui.pad][b] || ''}</span>`;
  /* a prompt: P('A','Take') shows the pad's mark and the word, and can be tapped. tap is the wording on touch ('' hides it there) */
  ui.P = (b, txt, tap) => `<span class="prompt${tap === '' ? ' padonly' : ''}" data-k="${b}">${ui.g(b)}<span data-pt="${esc(txt)}" data-tt="${esc(tap == null ? txt : tap)}">${ui.pad === 'touch' ? esc(tap == null ? txt : tap) : esc(txt)}</span></span>`;

  function setPad(p) { if (opts.pad && opts.pad !== 'auto') p = opts.pad; if (p === ui.pad && el.classList.contains('pad-' + p)) return;
    el.classList.remove('pad-' + ui.pad); ui.pad = p; el.classList.add('pad-' + p);
    el.querySelectorAll('[data-g]').forEach(s => { s.textContent = MARKS[p][s.dataset.g] || ''; });
    el.querySelectorAll('[data-pt]').forEach(s => { s.textContent = p === 'touch' ? s.dataset.tt : s.dataset.pt; });
    ui.companions.forEach(c => c.setPad(p)); }
  ui.setPad = setPad;

  function fit() {
    const W = el.clientWidth, H = el.clientHeight; ui.vis = !!(W && H); if (!W || !H) return;       /* ui.vis: drawn at all (a hidden mount draws no living cards), kept by the resize watch so no frame reads the layout */
    const q = ui.role === 'companion' ? H / 77 : Math.min(W / 177.78, H / 100);
    el.style.setProperty('--q', q.toFixed(3) + 'px'); ui.q = q;
    el.style.setProperty('--ex', Math.max(0, (W - q * 177.78) / 2).toFixed(1) + 'px'); el.style.setProperty('--ey', Math.max(0, H - q * 100).toFixed(1) + 'px');       /* what the window has beyond the 16:9 stage, each side: a scrim or blur reaches it so no seam shows at the stage edge */
    const stack = ui.role !== 'companion' && H / q >= 128;
    /* the panel under the stage on a Fold has a lot of room and was drawn at the stage's own small size: it reads at 1.5 times on a stacked screen */
    el.style.setProperty('--qc', (q * (stack ? 1.5 : 1)).toFixed(3) + 'px');
    el.classList.toggle('fit-stack', stack); el.classList.toggle('fit-single', !stack); ui.stack_ = stack;
    el.classList.toggle('fit-short', ui.role !== 'companion' && !stack && H < 520);
    { const uh = H / Math.min(W / 960, H / 411), hk = ui.role === 'companion' || stack ? 1 : Math.max(1, Math.min(1.4, uh / 411)); el.style.setProperty('--hk', hk.toFixed(3)); el.style.setProperty('--hg', (ui.role === 'companion' ? 1 : Math.max(1, Math.min(1.4, uh / 411))).toFixed(3)); }       /* --hk: how much larger a front screen's title and list draw (a tablet or an open fold: they grow into the height the 960 x 411 frame leaves; a phone keeps the approved size) */       /* a phone on its side: words that read at 4 px a q are too small there, so some screens draw them larger (dsui-css.js fit-short) */
    el.classList.toggle('fit-small', ui.role !== 'companion' && q < 8);
    fitSoon();       /* a tablet, an open Fold or a small window: q under 8 px draws 1q words under 8 px, so the 9 px word floor is on there too (PC at 1600 x 900 and up is unchanged) */
    D.comp.classList.toggle('drawer', ui.role !== 'companion' && !ui.companions.length && !(stack && kindOf() !== 'world'));
    el.classList.toggle('has-drawer', D.comp.classList.contains('drawer'));
    const pw = Math.max(64, Math.round(W / 3)), ph = Math.max(36, Math.round(H / 3)); if (D.pfx.width !== pw || D.pfx.height !== ph) { D.pfx.width = pw; D.pfx.height = ph; }
    const fh = 135, fw = Math.max(120, Math.min(420, Math.round(fh * W / H)));
    if (fx.w !== fw) { D.fx.width = fx.w = fw; D.fx.height = fx.h = fh; fx.img = fx.ctx.createImageData(fw, fh); }
  }
  ui.fit = fit;
  const kindOf = () => (ui.cur && SCREENS[ui.cur] ? SCREENS[ui.cur].kind || 'menu' : 'menu');

  /* ----- drawing a screen */
  function render() {
    const def = SCREENS[ui.cur]; if (!def) return; const S = ui.state;
    ['k-menu', 'k-world', 'k-pause'].forEach(c => el.classList.remove(c)); el.classList.add('k-' + (def.kind || 'menu'));
    el.classList.toggle('look-b', def.look === 'b');       /* the block-cut look (Gothic night) on the screens that wear it: dsui-css.js look-b */
    el.dataset.front = def.front || ''; D.stage.classList.remove('fout');       /* the front of the game (title, menu, duelist, land): the slanted panel's place (dsui-screens.js FRONT) */
    /* in the game, a screen that lies over the run is clear glass: the world behind it is the game's own */
    el.classList.toggle('over', !!(opts.game && (def.world || def.over)));
    ui.bpm = def.bpm || 84; el.style.setProperty('--beat', (60 / ui.bpm).toFixed(3) + 's');
    const wurl = def.world && opts.world ? opts.world(typeof def.world === 'function' ? def.world(S) : def.world) : null;
    if (wurl) { D.world.src = wurl; D.world.hidden = false; } else D.world.hidden = true;
    D.stage.innerHTML = def.stage ? Q(def.stage(S, ui)) : '';
    D.edgeIn.innerHTML = def.edge ? Q(def.edge(S, ui)) : '';
    parts(); comp(); fit(); heroes();
    let i = 0; el.querySelectorAll('.stage [data-in],.edge [data-in]').forEach(n => n.style.setProperty('--i', Math.min(i++, 14)));
    D.stage.classList.remove('enter'); D.edge.classList.remove('enter'); void D.stage.offsetWidth; D.stage.classList.add('enter'); D.edge.classList.add('enter');
    collect(); focusFirst();
    tally = [...el.querySelectorAll('[data-tally]')]; tally.forEach(n => { n.style.opacity = .18; }); tallyAt = 0;
    D.comp.classList.remove('open');
    if (def.enter && ui.role === 'primary') def.enter(ui);
  }
  function parts(only, again) { const def = SCREENS[ui.cur]; if (!def || !def.parts) return;
    el.querySelectorAll('[data-part]').forEach(n => { if (only && n.dataset.part !== only) return; const f = def.parts[n.dataset.part]; if (f) { n.innerHTML = Q(f(ui.state, ui)); if (again) n.classList.add('redrawn'); } }); fitSoon(); }       /* (redrawn: a part drawn again is there at once, not dealt in a second time) */
  /* the text-fit rule (owner 14 Dec: words never hug or cross the edge of their card, and every card keeps the same inner padding, --pad): words marked data-fit
     step down in size (6% a step, to 70% at most) until they sit inside their own box. Run after a draw, a part's redraw and a resize, and again once the fonts are in */
  let fitT = 0; function fitSoon() { if (fitT) return; fitT = (root.requestAnimationFrame || (f => setTimeout(f, 16)))(() => { fitT = 0; textFit(); }); }
  function textFit() { el.querySelectorAll('.stage [data-fit]').forEach(n => { n.style.fontSize = ''; let f = parseFloat(getComputedStyle(n).fontSize); const f0 = f; if (!f) return;
    for (let k = 0; k < 7 && (n.scrollHeight > n.clientHeight + 1 || n.scrollWidth > n.clientWidth + 1) && f > f0 * .72; k++) { f *= .94; n.style.fontSize = f.toFixed(2) + 'px'; } }); }
  ui.textFit = textFit;
  if (root.document && root.document.fonts && root.document.fonts.ready) root.document.fonts.ready.then(() => fitSoon());
  /* one live model per screen: the screen marks a slot with data-hero and names the model in def.hero(S) */
  function heroes() { if (ui.role !== 'primary') return; { const w = SCREENS[ui.cur]; if (w && w.warm && opts.art) (w.warm(ui.state, ui) || []).forEach(id => ui.art(id)); }   /* pictures the next screen change will want */
    const def = SCREENS[ui.cur], slot = el.querySelector('[data-hero]'), spec = def && def.hero && slot ? def.hero(ui.state, ui) : null;
    if (slot) slot.classList.toggle('lock', !!(spec && spec.lock));
    if (opts.hero) opts.hero(slot && spec ? slot : null, spec, ui);
    else if (slot) slot.innerHTML = spec ? ui.img(spec.board ? 'board:' + spec.board : spec.model, 'position:absolute;inset:0;width:100%;height:100%;object-fit:contain') : ''; }
  /* a screen in the block-cut look says everything on its stage: its old-look panel is not drawn under it (an open Fold's stacked panel, the drawer). The Thor's lower screen still takes it */
  function comp() { const def = SCREENS[ui.cur], lb = !!def && def.look === 'b'; if (lb && !ui.companions.length) { D.cols.innerHTML = ''; el.classList.add('no-comp'); return; }
    const html = def && def.comp ? Q(def.comp(ui.state, ui)) : '';
    D.cols.innerHTML = lb ? '' : html; el.classList.toggle('no-comp', lb || !html); if (!ui.companions.length) return;
    /* the Thor's lower screen also names the screen and carries its prompts, and they can be tapped there */
    const pr = [...el.querySelectorAll('.stage .prompts')].filter(p => getComputedStyle(p).display !== 'none').map(p => p.innerHTML).join('');
    ui.companions.forEach(c => { c.dom.cols.innerHTML = html; c.dom.chead.innerHTML = def ? `<span class="cap">${esc(def.group || '')}</span><span class="disp">${esc(def.name || '')}</span>` : ''; c.dom.cfoot.innerHTML = pr; c.collect(); }); }
  ui.refresh = only => { const id = focusEl && focusEl.dataset.id; parts(only, true); comp(); if (!only) heroes(); collect(); if (id) { const n = el.querySelector(`[data-f][data-id="${id}"]`); if (n) focus(n, true); } };
  function collect() { binds = {};
    el.querySelectorAll('[data-t],[data-w],[data-sw],[data-sx],[data-on]').forEach(n => { for (const k of ['t', 'w', 'sw', 'sx', 'on']) { const key = n.dataset[k]; if (key != null) { const kk = k === 'on' ? key.split(':')[0] : key; (binds[kk] = binds[kk] || []).push([k, n, key]); } } });
    for (const k in binds) apply(k); }
  ui.collect = collect;
  function apply(k) { const v = ui.state[k], b = binds[k]; if (!b) return;
    for (const [type, n, key] of b) {
      if (type === 't') { if (n.textContent !== String(v)) n.textContent = v; }
      else if (type === 'w') n.style.width = v + '%';
      else if (type === 'sw') n.style.background = v > 0 ? `conic-gradient(rgba(9,6,15,.78) ${Math.round(v * 360)}deg,transparent 0)` : 'none';
      else if (type === 'sx') n.style.transform = 'scaleX(' + Math.max(0, Math.min(1, +v || 0)) + ')';
      else if (type === 'on') n.classList.toggle(key.split(':')[1] || 'on', !!v);
    } }
  /* ui.set: the game calls this with only what changed. Only the bound nodes are touched, nothing is redrawn */
  ui.set = patch => { for (const k in patch) { if (ui.state[k] !== patch[k]) { ui.state[k] = patch[k]; apply(k); ui.companions.forEach(c => c.applyKey(k, patch[k])); } } return ui; };
  ui.applyKey = (k, v) => { ui.state[k] = v; apply(k); };


  /* ----- timing: things that wait are dropped when the screen changes. atBeat lands on the band's own beats */
  ui.after = (ms, fn) => { const cur = ui.cur, t = setTimeout(() => { if (!dead && ui.cur === cur) fn(); }, ms); timers.push(t); return t; };
  ui.atBeat = (k, fn) => { beatQ.push({ at: lastBeat + Math.max(1, k), fn, cur: ui.cur }); };
  ui.beatMs = () => 60000 / ui.bpm;
  const calm = () => el.classList.contains('reduce');

  /* ----- juice: block sparks, a shake that obeys Options, one soft flash, toasts, banners and pops.
     The game calls these for every moment in a run that needs a pop. They never take the controls and nothing stops the card */
  const partsL = [], pctx = D.pfx.getContext('2d');
  function burstPx(x, y, o) { o = o || {}; if (calm()) return; const e = el.getBoundingClientRect(), k = D.pfx.width / (e.width || 1), u = ui.q * k;
    const n = Math.min(o.n || 24, 320 - partsL.length), cols = o.colors || [o.color || '#e9c46a', '#ffffff'], pw = (o.power || 1) * u; x = (x - e.left) * k; y = (y - e.top) * k;
    for (let i = 0; i < n; i++) { const a = o.up ? -Math.PI / 2 + (Math.random() - .5) * (o.spread || 1.5) : Math.random() * Math.PI * 2, s = (14 + Math.random() * 50) * pw;
      partsL.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: (o.g == null ? 70 : o.g) * u, life: 0, max: .45 + Math.random() * (o.life || .7), z: Math.max(1, Math.round((.45 + Math.random() * .9) * (o.size || 1) * u)), c: cols[i % cols.length] }); } }
  ui.burst = (xq, yq, o) => { const r = D.stage.getBoundingClientRect(); burstPx(r.left + xq * ui.q, r.top + yq * ui.q, o); };
  ui.burstAt = (node, o) => { if (!node) return; const r = node.getBoundingClientRect(); burstPx(r.left + r.width / 2, r.top + r.height / 2, o); };
  function drawParts(dt) { const w = D.pfx.width, h = D.pfx.height; pctx.clearRect(0, 0, w, h); pdirty = partsL.length > 0;
    for (let i = partsL.length - 1; i >= 0; i--) { const p = partsL[i]; p.life += dt; if (p.life > p.max) { partsL.splice(i, 1); continue; } p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 1 - dt * 1.4;
      const k = 1 - p.life / p.max; pctx.globalAlpha = Math.min(1, k * 1.8); pctx.fillStyle = p.c; pctx.fillRect(p.x | 0, p.y | 0, p.z, p.z);
      if (p.z > 1) { pctx.fillStyle = '#fff'; pctx.globalAlpha = k * .55; pctx.fillRect(p.x | 0, p.y | 0, p.z >> 1, p.z >> 1); } }
    pctx.globalAlpha = 1; }
  /* shake: 0 to 4. Options > Screen shake (Off, Low, Full) scales it, and Off means off */
  ui.shake = n => { const lim = ui.state.opt && ui.state.opt.shake != null ? ui.state.opt.shake : 2; n = n * lim / 2; if (!(n > 0) || calm()) return;
    D.stage.style.setProperty('--shk', (n * .32).toFixed(2)); D.stage.classList.remove('shk'); void D.stage.offsetWidth; D.stage.classList.add('shk'); };
  /* one soft bloom of colour, never a strobe: it cannot fire twice within 400 ms */
  let lastFlash = 0;
  ui.flash = (color, a) => { const now = performance.now(); if (calm() || now - lastFlash < 400) return; lastFlash = now; D.flashv.style.setProperty('--fc', color); D.flashv.style.setProperty('--fa', a || .3); D.flashv.classList.remove('on'); void D.flashv.offsetWidth; D.flashv.classList.add('on'); };
  /* toast: a small tag on the left. o = {r, art, cap, title, text, hold, big, ladder:['c','r','e','l'], names:{c:'Common',...}}.
     With a ladder it climbs: it starts at the lowest rarity and steps up to its own, each step louder */
  ui.toast = o => { const n = document.createElement('div'), lad = o.ladder, ti = lad ? Math.max(0, lad.indexOf(o.r)) : 0;
    n.className = 'toast t-' + (lad ? lad[0] : (o.r || 'c')) + (o.big ? ' big' : ''); if (o.color && !lad) n.style.setProperty('--rc', o.color);
    n.innerHTML = Q(`<div class="ta">${o.art ? ui.img(o.art) : '<i></i>'}</div><div class="tx"><div class="cap tcap">${esc(lad && o.names ? o.names[lad[0]] + (o.capTail || '') : (o.cap || ''))}</div><div class="disp tn">${esc(o.title || '')}</div>${o.text ? `<div class="tt">${esc(o.text)}</div>` : ''}</div>`);
    const key = (o.title || '') + '|' + (o.art || ''); n.dataset.k = key; for (const t of [...D.toasts.children]) if (t.dataset.k === key) t.remove();       /* the same subject again (a Sleeve that levels each level-up) replaces its own toast */
    D.toasts.appendChild(n); const most = el.classList.contains('look-b') && el.classList.contains('k-world') ? 1 : el.classList.contains('fit-short') ? 2 : 3;       /* on the ride, one at a time (Hero lane) */ while (D.toasts.children.length > most) D.toasts.firstChild.remove();
    if (!o.quiet) ui.emit('sfx', { name: 'toast', arg: DSUI.rarityName(o.r) });       /* quiet: the moment has its own sound (an evolve's grow) */
    if (lad) { for (let i = 1; i <= ti; i++) setTimeout(() => { if (!n.isConnected) return; n.className = 'toast up t-' + lad[i] + (o.big ? ' big' : ''); void n.offsetWidth; n.classList.add('tick'); if (o.names) n.querySelector('.tcap').textContent = o.names[lad[i]] + (o.capTail || '');
        ui.emit('sfx', { name: 'rarity', arg: DSUI.rarityName(lad[i]), step: i }); ui.burstAt(n.querySelector('.ta'), { n: 6 + i * 10, color: getComputedStyle(n).getPropertyValue('--rc').trim() || '#e9c46a', power: .5 + i * .22, size: .7 }); if (i >= 2) ui.shake(i - 1); }, 260 + i * 170); }
    else if (o.burst) setTimeout(() => ui.burstAt(n.querySelector('.ta'), { n: o.burst, color: o.color || '#e9c46a', power: .7, size: .7 }), 120);
    setTimeout(() => { n.classList.add('out'); setTimeout(() => n.remove(), 420); }, o.hold || Math.max(3200, ui.beatMs() * 6) + ti * 170);
    return n; };
  /* banner: one line across the top of the stage, under the clock. o = {cap, title, sub, tone:'gold'|'ember'|'rose'|'violet'|'cyan', slam, hold} */
  ui.banner = o => { const b = D.banner; b.className = 'banner ' + (o.tone || 'gold') + (o.slam ? ' slam' : '');
    b.innerHTML = Q(`${o.cap ? `<div class="cap">${esc(o.cap)}</div>` : ''}${o.slam ? '' : '<span class="orn"></span>'}<div class="disp chroma bt">${esc(o.title || '')}</div>${o.sub ? `<div class="bs">${esc(o.sub)}</div>` : ''}${o.slam ? '' : '<span class="orn"></span>'}`);
    void b.offsetWidth; b.classList.add('on'); ui.emit('sfx', { name: 'banner', arg: o.tone || 'gold' }); clearTimeout(bannerT); bannerT = setTimeout(() => b.classList.remove('on'), o.hold || ui.beatMs() * (o.slam ? 3 : 8)); return b; };
  /* pop: any small piece of UI in the middle of the stage for a moment (a summon growing, a duelist won) */
  ui.pop = (html, hold) => { const n = document.createElement('div'); n.className = 'pop'; n.innerHTML = Q(html); D.mid.innerHTML = ''; D.mid.appendChild(n); setTimeout(() => { n.classList.add('out'); setTimeout(() => n.remove(), 420); }, hold || ui.beatMs() * 6); return n; };

  /* ----- moving between screens: the mouth closes and opens */
  let showN = 0;       /* the count of screen changes asked for: a change still closing its lids is dropped when a newer one was asked for meanwhile */
  ui.show = (id, o) => { o = o || {}; if (!SCREENS[id]) return ui; const from = ui.cur, my = ++showN;
    const go = () => { if (o.push !== false && from && !o.replace) ui.stack.push(from); timers.forEach(clearTimeout); timers = []; beatQ = []; el.classList.remove('hype'); D.mid.innerHTML = ''; clearTimeout(bannerT); D.banner.classList.remove('on'); if ((SCREENS[id].kind || 'menu') !== 'world') D.toasts.innerHTML = ''; else partsL.length = 0; ui.cur = id;       /* (back on the ride: a pick's sparks stop, they never carry over the rider: Hero lane) */ render(); ui.emit('nav', { from, to: id }); if (o.then) o.then(ui); };
    /* a pause-kind screen lies over the world: it comes and goes with the veil, not through the mouth */
    const kf = from && SCREENS[from] ? SCREENS[from].kind || 'menu' : '', kt = SCREENS[id].kind || 'menu', soft = (kt === 'pause' && kf !== 'menu') || (kf === 'pause' && kt === 'world');
    if (!from || o.instant || soft || el.classList.contains('reduce')) { go(); return ui; }
    /* the front of the game is one world: between its screens nothing closes. The words leave (140 ms, all at once) while the camera starts to move, then the next screen is dealt in */
    if (SCREENS[from] && SCREENS[from].front && SCREENS[id].front) { ui.emit('navstart', { from, to: id }); D.stage.classList.add('fout'); setTimeout(() => { if (!dead && my === showN) go(); }, 150); return ui; }
    /* when a duelist is involved the mouth is their own face (DUEL-24): the screen says which with def.mouth(state) -> model id, or the caller with o.mouth.
       The face shows only if its picture is ready; if not, the plain lids close and the picture is warm for next time. */
    const mid = o.mouth || (SCREENS[id].mouth ? SCREENS[id].mouth(ui.state, ui) : null), src = mid && opts.art ? ui.art(mid) : '', face = !!src && src.length > 200;
    D.maw.dataset.art = face ? mid : ''; if (face) D.maw.src = src; D.lids.classList.toggle('face', face);
    D.lids.classList.remove('opening'); D.lids.classList.add('shut'); ui.emit('sfx', { name: 'mouth-shut', arg: face ? mid : undefined });
    setTimeout(() => { if (dead) return; if (my !== showN) { if (!D.lids.classList.contains('opening')) { D.lids.classList.add('opening'); D.lids.classList.remove('shut'); } return; } go(); D.lids.classList.add('opening'); D.lids.classList.remove('shut'); ui.emit('sfx', { name: 'mouth-open', arg: face ? mid : undefined }); }, face ? 640 : 210);
    return ui; };
  /* drop a screen change that is still closing its lids: the screen that is up stays */
  ui.stay = () => { showN++; if (D.lids.classList.contains('shut')) { D.lids.classList.add('opening'); D.lids.classList.remove('shut'); } return ui; };
  ui.back = () => { const def = SCREENS[ui.cur]; if (D.comp.classList.contains('open')) { D.comp.classList.remove('open'); return; }
    if (def && typeof def.back === 'function') return def.back(ui);
    const to = (def && def.back) || ui.stack.pop(); if (to) { ui.emit('sfx', { name: 'back' }); ui.show(to, { push: false }); } else ui.emit('act', { screen: ui.cur, name: 'leave' }); };

  /* ----- focus: one ring, moved by direction */
  function visible(n) { const r = n.getBoundingClientRect(); return r.width > 0 && r.height > 0; }
  function focusables() { return [...el.querySelectorAll('.stage [data-f],.edge [data-f]')].filter(visible); }
  function focus(n, quiet) { if (focusEl) focusEl.classList.remove('foc'); focusEl = n; if (!n) return; n.classList.add('foc'); ui.emit('focus', n); if (n.closest('.orow') && n.scrollIntoView) n.scrollIntoView({ block: 'nearest', inline: 'nearest' });       /* a card in a sliding row slides into view */
    if (n.dataset.set && !quiet) { try { Object.assign(ui.state, JSON.parse(n.dataset.set)); } catch (e) {} ui.refresh(); }
    if (!quiet && SCREENS[ui.cur] && SCREENS[ui.cur].moved) SCREENS[ui.cur].moved(ui, n);       /* a screen that follows the focus with something of its own (duelist select: the name after the new rider lands) */
    if (!quiet) ui.emit('sfx', { name: 'move' }); }
  function focusFirst() { focusEl = null; const f = focusables(); focus(f.find(n => n.hasAttribute('data-first')) || f[0] || null, true); }
  function move(dx, dy) { const f = focusables(); if (!f.length) return; if (!focusEl || !focusEl.isConnected) return focus(f[0]);
    const a = focusEl.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2; let best = null, bs = 1e9, wide = null, ws = 1e9;
    for (const n of f) { if (n === focusEl) continue; const r = n.getBoundingClientRect(), x = r.left + r.width / 2 - ax, y = r.top + r.height / 2 - ay;
      const p = x * dx + y * dy, c = Math.abs(x * dy) + Math.abs(y * dx); if (p <= 2) continue; const s = p + c * 2.4;
      if (c <= p * 3) { if (s < bs) { bs = s; best = n; } } else if (s < ws) { ws = s; wide = n; } }       /* a step goes to the nearest thing that way (within a cone), and only off to the side when nothing is that way */
    if (best || wide) focus(best || wide); }
  function activate(n) { if (!n) return; const def = SCREENS[ui.cur];
    ui.emit('sfx', { name: 'ok' });
    if (n.dataset.act) { const [name, arg] = n.dataset.act.split(':'); ui.emit('act', { screen: ui.cur, name, arg }); if (def.acts && def.acts[name]) def.acts[name](ui, arg, n); }
    if (n.dataset.go) ui.show(n.dataset.go); }
  ui.press = k => { const def = SCREENS[ui.cur] || {}; const keys = def.keys || {};
    if (k === 'UP') return move(0, -1); if (k === 'DOWN') return move(0, 1);
    if (k === 'LEFT' || k === 'RIGHT') { if (focusEl && focusEl.dataset.adj && def.adjust) { def.adjust(ui, focusEl.dataset.adj, k === 'LEFT' ? -1 : 1); ui.refresh(); ui.emit('sfx', { name: 'tick' }); return; } return move(k === 'LEFT' ? -1 : 1, 0); }
    if (keys[k]) { const v = keys[k]; ui.emit('sfx', { name: k === 'LB' || k === 'RB' ? 'tab' : 'ok' }); if (typeof v === 'string') ui.show(v); else v(ui); return; }
    if (k === 'A') return activate(focusEl);
    if (k === 'B') return ui.back();
    if (k === 'VIEW' && D.comp.classList.contains('drawer')) { D.comp.classList.toggle('open'); ui.emit('sfx', { name: 'tab' }); } };

  /* ----- input: keys, pointer and every pad. The last thing touched chooses the marks */
  const KEYMAP = { ArrowUp: 'UP', ArrowDown: 'DOWN', ArrowLeft: 'LEFT', ArrowRight: 'RIGHT', w: 'UP', s: 'DOWN', a: 'LEFT', d: 'RIGHT', Enter: 'A', ' ': 'A', Escape: 'B', Backspace: 'B', x: 'X', y: 'Y', q: 'LB', e: 'RB', Tab: 'VIEW', p: 'MENU' };
  function onKey(e) { const k = KEYMAP[e.key] || KEYMAP[String(e.key).toLowerCase()]; if (!k) return; e.preventDefault(); setPad('keys'); ui.press(k); }
  function onPointer(e) { setPad(e.pointerType === 'touch' ? 'touch' : (ui.pad === 'touch' ? 'keys' : ui.pad)); el.focus({ preventScroll: true });
    const pk = e.target.closest('[data-k]'); if (pk && el.contains(pk)) { ui.press(pk.dataset.k); return; }
    const tb = e.target.closest('[data-tabk]'); if (tb && el.contains(tb)) { ui.press(tb.dataset.tabk); return; }
    const n = e.target.closest('[data-f]'); if (n && el.contains(n)) { if (n !== focusEl) focus(n); activate(n); } }
  if (ui.role === 'primary') { el.addEventListener('keydown', onKey); el.addEventListener('pointerup', onPointer); }
  else if (opts.primary) el.addEventListener('pointerup', e => { const pk = e.target.closest('[data-k]'); if (pk) opts.primary.press(pk.dataset.k); });
  const PB = { 0: 'A', 1: 'B', 2: 'X', 3: 'Y', 4: 'LB', 5: 'RB', 6: 'LT', 7: 'RT', 8: 'VIEW', 9: 'MENU', 12: 'UP', 13: 'DOWN', 14: 'LEFT', 15: 'RIGHT' };
  const held = {}; let rep = { k: null, t: 0 };
  function pollPads(now) { if (ui.role !== 'primary' || !navigator.getGamepads) return; let pads; try { pads = navigator.getGamepads(); } catch (e) { return; }
    for (const p of pads) { if (!p || !p.connected || (p.buttons || []).length < 10 || (p.axes || []).length < 4 || (p.mapping !== 'standard' && p.buttons.length < 12)) continue;       /* a real controller only: a microphone or headset that shows up as a pad is not one */
      const dirs = { UP: p.axes[1] < -.55, DOWN: p.axes[1] > .55, LEFT: p.axes[0] < -.55, RIGHT: p.axes[0] > .55 };
      for (const i in PB) { const b = p.buttons[i], k = PB[i], on = !!(b && b.pressed) || !!dirs[k], id = p.index + ':' + k;
        if (on && !held[id]) { held[id] = now; setPad(padFamily(p.id)); ui.press(k); rep = { k: id, t: now + 380 }; }
        else if (on && rep.k === id && now > rep.t && dirs[k] !== undefined) { ui.press(k); rep.t = now + 130; }
        else if (!on) delete held[id]; } } }

  /* ----- the frame: beat, sky, tally, demo */
  function frame(now) { if (dead) return; raf = requestAnimationFrame(frame);
    const dt = Math.min(.1, (now - (lastT || now)) / 1000); lastT = now;
    let c = opts.clock ? opts.clock() : null; if (ui.role === 'companion' && opts.primary) return;
    const bpm = c && c.bpm ? c.bpm : ui.bpm, beats = c && c.beats != null ? c.beats : (acc += dt * bpm / 60);
    const bi = Math.floor(beats), ph = beats - bi; ui.ph = ph; ui.beats = beats;
    if (bi !== lastBeat) { lastBeat = bi; setB(true); bOff = now + 95; onBeat(bi); }
    else if (bOff && now > bOff) { setB(false); bOff = 0; }
    pollPads(now);
    if (opts.fx !== false && D.world.hidden && !el.classList.contains('over') && now - fx.last > 48 && fx.img && el.offsetParent !== null) { fx.last = now; const def = SCREENS[ui.cur] || {}; drawSky(fx, (typeof def.sky === 'function' ? def.sky(ui.state) : def.sky) || 'evening', now / 1000, beats, Math.max(0, 1 - ph * 2.2)); }
    if (partsL.length || pdirty) drawParts(dt);
    if (demoOn && DSUI.demoTick) DSUI.demoTick(ui, dt, beats);
    const cd = SCREENS[ui.cur]; if (cd && cd.tick && ui.vis !== false) cd.tick(ui, now, beats);       /* a screen's own drawing each frame (the look's living cards and rings), on the band's beats */
  }
  function setB(on) { el.classList.toggle('b', on); ui.companions.forEach(c => c.el.classList.toggle('b', on)); }
  function onBeat(bi) { ui.emit('beat', { beat: bi, bar: bi % 4 === 0 });
    if (beatQ.length) { const due = beatQ.filter(b => b.at <= bi); beatQ = beatQ.filter(b => b.at > bi); due.forEach(b => { if (b.cur === ui.cur) b.fn(); }); }
    if (tallyAt < tally.length) { const n = tally[tallyAt++]; n.style.opacity = 1; ui.emit('sfx', { name: 'tally', arg: tallyAt }); const v = n.querySelector('[data-count]'); if (v) countUp(v); }
    const def = SCREENS[ui.cur]; if (def && def.beat) def.beat(ui, bi); }
  function countUp(n) { const to = +n.dataset.count, pre = n.dataset.pre || '', st = performance.now();
    (function step(t) { const k = Math.min(1, (t - st) / 300); n.textContent = pre + Math.round(to * k).toLocaleString('en-US'); if (k < 1 && !dead) requestAnimationFrame(step); })(st); }
  ui.demo = on => { demoOn = !!on; return ui; };
  ui.reduce = on => { el.classList.toggle('reduce', !!on); return ui; };
  ui.destroy = () => { dead = true; DSUI.mounts.delete(el); cancelAnimationFrame(raf); if (ro) ro.disconnect(); el.innerHTML = ''; };
  ui.focused = () => focusEl;

  const ro = root.ResizeObserver ? new ResizeObserver(fit) : null; if (ro) ro.observe(el);
  if (ui.role === 'companion' && opts.primary) { opts.primary.companions.push(ui); opts.primary.fit(); if (opts.primary.cur) { ui.dom.cols.innerHTML = opts.primary.dom.cols.innerHTML; collect(); } }
  setPad(opts.pad && opts.pad !== 'auto' ? opts.pad : (matchMedia && matchMedia('(pointer:coarse)').matches ? 'touch' : 'xbox'));
  fit(); raf = requestAnimationFrame(frame);
  return ui;
}

/* the word the sound hears for a rarity: 'rarity', 'reveal', 'take' and 'toast' send it as arg */
const RNAME = { c: 'common', u: 'uncommon', r: 'rare', e: 'epic', l: 'legendary', m: 'mythic' }, rarityName = r => RNAME[String(r || '').toLowerCase()] || '';
const DSUI = { version: '1.1', mounts: new Set(), screens: SCREENS, order: ORDER, mount, Q, esc, rarityName, MARKS, SKIES, MAPSKY, getSky, padFamily,
  define(id, def) { def.id = id; if (!SCREENS[id]) ORDER.push(id); SCREENS[id] = def; return def; } };
root.DSUI = DSUI;
})(typeof globalThis !== 'undefined' ? globalThis : window);
