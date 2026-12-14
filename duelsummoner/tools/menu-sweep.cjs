// Menu layout sweep (owner 14 Dec, "even padding, nothing cut"): shows each menu screen and each of its tabs at W x H and lists every piece of text that
// sits tighter than its card's padding, is cut by a clip or an ellipsis, crosses the screen edge, or is crossed by another box. Needs the game served (node serve.mjs, PORT).
// Padding is measured on the pictures (ink, not code boxes): python3 tools/menu-ink.py <shot.png> <shot.boxes.json> lists each card's ink gap top, bottom, left, right.
// W=840 H=360 NAME=phone DIR=<out> [SHOTS=1] [SCREENS=map,title] node tools/menu-sweep.cjs   (writes <out>/<NAME>.txt; exits 1 when the Map step has a fault)
const { chromium } = require('playwright'); const fs = require('fs');
const wait = ms => new Promise(r => setTimeout(r, ms));
const W = +(process.env.W || 840), H = +(process.env.H || 360), N = process.env.NAME || (W + 'x' + H), dir = process.env.DIR || 'sw', SHOTS = !!process.env.SHOTS;
const SCREENS = (process.env.SCREENS || 'title,duelist,map,bestiary,deckbox,options,quests,looks,loadout,pause,results').split(',');
(async () => {
  fs.mkdirSync(dir, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await (await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: true })).newPage();
  const logs = []; page.on('pageerror', e => logs.push('pageerror: ' + e.message));
  await page.addInitScript(() => { try { localStorage.setItem('duelsummoner.save', JSON.stringify({ last: { duelist: 'wend', map: 'desert', diff: 'easy', time: 0 } })); } catch (e) {} });
  await page.goto('http://localhost:' + (process.env.PORT || 8793) + '/?play=1&debug=1', { waitUntil: 'load', timeout: 180000 });
  for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!(window.__dsKit && window.__dsKit.cur)).catch(() => false)) break; await wait(1000); }
  await wait(6000);
  const out = [];
  for (const sc of SCREENS) {
    await page.evaluate(sc => window.__dsKit.show(sc), sc); await wait(2200);
    const ntab = await page.evaluate(() => { const r = window.__dsKit.el.getRootNode(); return r.querySelectorAll('.dsui .stage .gx-tab, .dsui .stage .f-tab').length; });
    for (let t = 0; t < Math.max(1, ntab); t++) {
      if (t > 0) { await page.evaluate(t => { const r = window.__dsKit.el.getRootNode(); const el = r.querySelectorAll('.dsui .stage .gx-tab, .dsui .stage .f-tab')[t]; if (el) el.click(); }, t); await wait(1500); }
      const bad = await page.evaluate(() => {
        const ui = window.__dsKit, root = ui.el.getRootNode(), st = ui.el.querySelector('.stage') || ui.el, W = innerWidth, H = innerHeight, res = [];
        const boxy = e => { const c = getComputedStyle(e), r = e.getBoundingClientRect(); if (r.width > W * .92 && r.height > H * .8) return false; const bg = c.backgroundImage !== 'none' || (c.backgroundColor && !/rgba\(0, 0, 0, 0\)|transparent/.test(c.backgroundColor) && !/, 0\)$/.test(c.backgroundColor)); return bg || parseFloat(c.borderTopWidth) > 0.5; };
        const vis = e => { for (let x = e; x && x.nodeType === 1; x = x.parentElement) { const c = getComputedStyle(x); if (c.display === 'none' || c.visibility === 'hidden' || +c.opacity < .05) return false; } return true; };
        const name = e => (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : e.tagName.toLowerCase());
        const ART = '.sky,.gx-win,.w,.fl-w,.ph,.gx-art,.ux-shade,.fpan,canvas,img';
        const clipR = e => { let r = e.getBoundingClientRect(), o = { l: r.left, t: r.top, r: r.right, b: r.bottom }; for (let x = e.parentElement; x && x !== st; x = x.parentElement) { const c = getComputedStyle(x); if (/(auto|scroll|hidden|clip)/.test(c.overflow + c.overflowX + c.overflowY)) { const q = x.getBoundingClientRect(); o = { l: Math.max(o.l, q.left), t: Math.max(o.t, q.top), r: Math.min(o.r, q.right), b: Math.min(o.b, q.bottom) }; } } return { left: o.l, top: o.t, right: o.r, bottom: o.b, width: o.r - o.l, height: o.b - o.t }; };
        const boxes = [...st.querySelectorAll('*')].filter(e => vis(e) && boxy(e) && !e.matches(ART)).map(e => ({ e, r: clipR(e) })).filter(b => b.r.width > 2 && b.r.height > 2);
        const tw = document.createTreeWalker(st, NodeFilter.SHOW_TEXT); let n;
        while ((n = tw.nextNode())) { const s = n.textContent.trim(); if (!s) continue; const el = n.parentElement; if (!el || !vis(el)) continue;
          const rg = document.createRange(); rg.selectNodeContents(n); const rs = [...rg.getClientRects()].filter(r => r.width > 1 && r.height > 1); if (!rs.length) continue;
          const tr = rs.reduce((a, r) => ({ l: Math.min(a.l, r.left), t: Math.min(a.t, r.top), r: Math.max(a.r, r.right), b: Math.max(a.b, r.bottom) }), { l: 1e9, t: 1e9, r: -1e9, b: -1e9 });
          let scrolled = false; for (let x = el.parentElement; x && x !== st; x = x.parentElement) { const c = getComputedStyle(x); if (/(auto|scroll)/.test(c.overflowY + c.overflowX)) { const r = x.getBoundingClientRect(); if (tr.b > r.bottom + 1 || tr.t < r.top - 1 || tr.r > r.right + 1 || tr.l < r.left - 1) scrolled = true; break; } }
          if (scrolled) continue;
          const why = [], lh = parseFloat(getComputedStyle(el).fontSize) || 10;
          if (tr.l < 2 || tr.t < 2 || tr.r > W - 2 || tr.b > H - 2) why.push('screen edge');
          if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).textOverflow === 'ellipsis') why.push('cut with …');
          let home = null;
          for (let x = el; x && x !== st; x = x.parentElement) { const c = getComputedStyle(x); const r = x.getBoundingClientRect();
            if (/(hidden|clip)/.test(c.overflow + c.overflowX + c.overflowY) && x !== el && (tr.r > r.right + 1 || tr.b > r.bottom + 1 || tr.l < r.left - 1 || tr.t < r.top - 1)) { why.push('clipped by ' + name(x)); break; }
            if (boxy(x)) { home = x; const pill = r.height < lh * 2.6; const mh = Math.min(tr.l - r.left, r.right - tr.r), mv = Math.min(tr.t - r.top, r.bottom - tr.b);
              if (mh < (pill ? 3 : 6) || mv < (pill ? -1 : 0)) why.push('tight in ' + name(x) + ' (' + Math.round(mh) + 'px across, ' + Math.round(mv) + 'px down)'); break; } }
          for (const b of boxes) { if (b.e === home || b.e.contains(el) || el.contains(b.e) || (home && home.contains(b.e))) continue; const r = b.r;
            if (r.left < tr.r - 1 && r.right > tr.l + 1 && r.top < tr.b - 1 && r.bottom > tr.t + 1) { why.push('crossed by ' + name(b.e)); break; } }
          if (why.length) res.push(s.slice(0, 40) + ' [' + name(el) + ']: ' + why.join(', '));
        }
        return [...new Set(res)]; });
      const tag = sc + (ntab ? '#' + t : '');
      if (SHOTS) await page.screenshot({ path: `${dir}/${N}-${tag}.png` });
      if (SHOTS) fs.writeFileSync(`${dir}/${N}-${tag}.boxes.json`, JSON.stringify(await page.evaluate(() => { const st = window.__dsKit.el.querySelector('.stage'); return [...st.querySelectorAll('.ux-lc,.ux-df,.ux-wait,.gx-p,.ux-plate')].map(e => { const r = e.getBoundingClientRect(); return { c: e.className, t: e.textContent.trim().slice(0, 20), l: r.left, top: r.top, r: r.right, b: r.bottom }; }); })));
      out.push('== ' + tag + ' (' + bad.length + ')'); bad.forEach(b => out.push('   ' + b));
    }
  }
  fs.writeFileSync(`${dir}/${N}.txt`, out.join('\n') + '\n' + logs.join('\n'));
  const mapFault = out.some(l => /^== map \((\d+)\)/.test(l) && +l.match(/\((\d+)\)/)[1] > 0);
  console.log(N, 'done', logs.length, mapFault ? 'MAP STEP FAULT' : 'map step clean'); await browser.close(); process.exit(mapFault ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
