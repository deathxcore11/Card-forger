// The Dunes 04–10 selector, shared by the PC player and the Android WebView.
// It borrows only the gap between the two live panels. The existing kit owns
// all input, unlocks, equipment and the actual choice passed into the ride.
import { make, pose, frame } from './roster-motion.js';
import { riderModel } from '../data/court.js';
import { worn } from '../core/wardrobe.js';
import { modelFolder } from '../view/models.js';

export function rosterView(env, fallback) {
  const T = window.THREE, cache = new Map();
  let stage, job, active, last = 0, raf = 0, release, broken = false;
  const style = 'position:fixed;pointer-events:none;display:none;';
  function mount() {
    if (stage) return stage;
    const r = new T.WebGLRenderer({ alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'low-power' });
    const canvas = r.domElement, shadow = document.createElement('div');
    canvas.id = 'ds-roster';
    canvas.style.cssText = style + 'z-index:3;';
    shadow.style.cssText = style + 'z-index:2;background:radial-gradient(ellipse closest-side,rgba(46,22,30,.37),rgba(68,26,32,.16) 56%,transparent 100%);';
    for (const el of [canvas, shadow]) el.setAttribute('aria-hidden', 'true');
    document.body.append(shadow, canvas);
    r.setClearColor(0, 0);
    const scene = new T.Scene(), cam = new T.OrthographicCamera(-1, 1, 1, -1, .05, 72);
    const hemi = new T.HemisphereLight(0xffffff, 0xffffff, .61);
    const key = new T.DirectionalLight(0xffffff, .69), rim = new T.DirectionalLight(0xffffff, .68);
    key.position.set(-3, 7, 6); rim.position.set(6, 3, -4);
    scene.add(hemi, key, rim);
    const mats = {
      solid: new T.MeshLambertMaterial({ vertexColors: true }),
      glow: new T.MeshBasicMaterial({ vertexColors: true })
    };
    canvas.addEventListener('webglcontextlost', () => {
      if (stage?.canvas !== canvas) return;
      if (job) fail(job, new Error('selector context lost'));
      else dispose();
    });
    return stage = { r, scene, cam, canvas, shadow, hemi, key, rim, mats };
  }
  function fit(force = false) {
    if (!job || !active || !stage) return;
    const g = job.ui.el.querySelector('.stage .cs-g'), p = job.ui.el.querySelector('.stage .cs-plate');
    const { canvas, shadow, r, cam } = stage;
    const a = g?.getBoundingClientRect(), b = p?.getBoundingClientRect();
    if (!a?.width || !b?.width || b.left - a.right < 12) {
      canvas.style.display = shadow.style.display = 'none';
      return;
    }
    const l = a.right, t = Math.min(a.top, b.top), w = b.left - l, h = Math.max(a.bottom, b.bottom) - t;
    if (h < 20) return;
    const ratio = Math.min(Math.max(1.45, devicePixelRatio || 1), 2, 1200/h, 820/w);
    const rw = Math.max(1, Math.round(w*ratio)), rh = Math.max(1, Math.round(h*ratio));
    const layout = [l, t, w, h, rw, rh].join('/');
    if (!force && active.layout === layout && canvas.style.display === 'block') return;
    if (active.layout !== layout) {
      if (canvas.width !== rw || canvas.height !== rh) r.setSize(rw, rh, false);
      const place = (el, x, y, width, height) => Object.assign(el.style, {
        left: x+'px', top: y+'px', width: width+'px', height: height+'px'
      });
      place(canvas, l, t, w, h);
      active.group.rotation.y = 0; active.group.position.y = 0; active.group.scale.setScalar(1);
      frame(active, cam, w/h);
      const size = h / (cam.top - cam.bottom), width = Math.min(size * 1.94, w * .82);
      const x = l - cam.left * size, y = t + (cam.top + .24) * size;
      place(shadow, x - width/2, y - width*.09, width, width*.18);
      active.layout = layout;
    }
    canvas.style.display = shadow.style.display = 'block';
    cancelAnimationFrame(raf); last = 0; draw(performance.now());
  }
  // Drag within the free space between the two panels. The same input path
  // handles touch, pen and mouse and releases on cancellation or a new rider.
  // Only the parent turntable rotates. The rider's rig stays on the board.
  function turntable(req) {
    let drag = null;
    const events = {capture:true,signal:req.abort.signal};
    const stop = e => { if (e.cancelable) e.preventDefault(); e.stopImmediatePropagation(); };
    window.addEventListener('pointerdown', e => {
      if (!active || !stage || job!==req || req.ui.cur !== 'duelist' ||
          drag || e.button !== 0 || !e.isPrimary || e.composedPath().some(n => n.hasAttribute?.('data-f'))) return;
      const b = stage.canvas.getBoundingClientRect();
      if (b.width<30 || e.clientX < b.left || e.clientX >= b.right || e.clientY < b.top || e.clientY >= b.bottom) return;
      const a = active;
      a.hand = true; a.target = a.angle || 0; a.turnSpeed = 0;
      drag = {id:e.pointerId, x:e.clientX, time:e.timeStamp, width:b.width};
      req.ui.el.style.cursor = 'grabbing';
      try { req.ui.el.setPointerCapture(e.pointerId); } catch (_) {}
      stop(e);
    },events);
    window.addEventListener('pointermove', e => {
      if (!drag || drag.id!==e.pointerId || !active) return;
      const d = (e.clientX-drag.x)/drag.width * 5.3;
      active.target += d;
      active.turnSpeed = Math.max(-4, Math.min(4,d*1000/Math.max(10,e.timeStamp-drag.time)));
      drag.x = e.clientX; drag.time = e.timeStamp;
      if (active.opt.calm) draw(performance.now(), true);
      stop(e);
    },events);
    const releaseHand = e => {
      if (!drag || (e.pointerId!==undefined && drag.id!==e.pointerId)) return;
      if (active) {
        active.hand = false; active.until = performance.now()+1050;
        if (e.timeStamp-drag.time>70) active.turnSpeed=0;
      }
      req.ui.el.style.cursor = '';
      drag = null;
      if (e.pointerId!==undefined) stop(e);
    };
    for (const name of ['pointerup','pointercancel','lostpointercapture','blur']) window.addEventListener(name,releaseHand,events);
  }
  function spin(a, now, dt) {
    if (a.target===undefined) return;
    if (!a.hand && !a.opt.calm) {
      a.turnSpeed *= Math.exp(-dt*6.5); a.target += a.turnSpeed*dt;
      if (now>a.until) {
        const offset = Math.atan2(Math.sin(a.target),Math.cos(a.target));
        a.target -= offset*(1-Math.exp(-dt*4.6));
      }
    }
    a.angle = a.opt.calm ? a.target : (a.angle || 0) + (a.target-(a.angle || 0))*(1-Math.exp(-dt*19));
    a.group.rotation.y = a.angle;
    const scale = 1-.13*Math.abs(Math.sin(a.angle*.5));
    a.group.scale.setScalar(scale);
    a.group.position.y = (1-scale)*1.04;
  }
  function draw(now, force = false) {
    if (!active || !stage || document.hidden) return;
    const t = Math.max(0, (now - active.start) / 1000);
    if (!active.opt.calm) raf = requestAnimationFrame(draw);
    if (!force && last && now - last < 11) return;
    const dt = last ? Math.min((now-last)/1000,.06) : 1/60;
    last = now;
    pose(active, t); spin(active, now, dt);
    stage.r.render(stage.scene, stage.cam);
  }
  function dispose() {
    if (!stage) return;
    const s = stage; stage = null;
    s.canvas.remove(); s.shadow.remove();
    s.mats.solid.dispose(); s.mats.glow.dispose();
    s.r.dispose(); s.r.forceContextLoss();
    cache.clear();
  }
  function drop() {
    cancelAnimationFrame(raf); last = 0;
    if (job) job.ui.el.style.cursor='';
    job?.abort.abort(); job?.observer?.disconnect(); clearInterval(job?.measure);
    job?.ui.el.classList.remove('roster-live');
    job = null;
    if (stage) stage.canvas.style.display = stage.shadow.style.display = 'none';
    if (active) {
      stage.scene.remove(active.group);
      for (const mesh of active.meshes) mesh.geometry.dispose();
      active = null;
    }
  }
  function hide() {
    if (!job) return;
    drop();
    // A quick trip to the map and back can reuse the same context.
    release = setTimeout(() => { if (!job) dispose(); }, 2200);
  }
  function fail(req, err) {
    if (req !== job) return;
    console.warn('Rider preview unavailable', err.message);
    broken = true;
    hide();
    // Hand ownership back to the stock world for this page, including the
    // normal locked silhouette. Never leave a hidden rider in the next run.
    fallback();
  }
  async function load(req) {
    const { opt, abort } = req;
    const timer = setTimeout(() => abort.abort(), 3500);
    try {
      let data = cache.get(opt.model);
      if (!data) {
        const response = await fetch((env.rosterBase || 'assets/models/') + modelFolder(opt.model) + '/' + opt.model + '.ewv3', { signal: abort.signal });
        if (!response.ok) throw new Error('model ' + response.status);
        data = new Uint8Array(await response.arrayBuffer());
        if (req !== job) return;
        if (cache.size >= 8) cache.delete(cache.keys().next().value);
        cache.set(opt.model, data);
      }
      if (req !== job) return;
      if (!window.BOARDS || !window.BOARD_DATA) throw new Error('board library unavailable');
      const s = mount();
      s.hemi.color.set(opt.locked ? 0xffffff : 0xf4efff);
      s.hemi.groundColor.set(opt.locked ? 0xefefef : 0xc3a2b7);
      s.rim.color.set(opt.locked ? 0xffffff : 0xffd093);
      s.key.color.set(opt.locked ? 0xffffff : 0xffeee4);
      active = make(opt, data, s.mats);
      s.scene.add(active.group);
      Object.assign(s.canvas.dataset, { id:opt.id, model:opt.model, board:String(opt.board), locked:opt.locked?'1':'0', motion:opt.calm?'still':'live' });
      if (window.ResizeObserver) {
        req.observer = new ResizeObserver(() => fit());
        req.observer.observe(req.ui.el);
        req.observer.observe(req.ui.dom.stage);
      }
      active.start = performance.now(); turntable(req); fit();
      // Sliding panels change their screen offset without resizing.
      // This also catches the final position on the return from Map.
      req.measure = setInterval(() => { if (job === req && !document.hidden) fit(); }, 160);
    } catch (err) { fail(req, err); }
    finally { clearTimeout(timer); }
  }
  function show(ui, id, locked) {
    if (broken || !T || !riderModel(id)) { hide(); return false; }
    const w = worn(env.save.meta, id);
    const opt = { id, model: riderModel(id, w.suit), board: w.board || 0, locked, calm: !!env.save.settings?.reduceMotion };
    if (!/^d2-[a-z]+(?:-[0-9]+)?$/.test(opt.model)) { hide(); return false; }
    const key = [id, opt.model, opt.board, locked, opt.calm].join('/');
    if (job?.key === key) { fit(); return true; }
    clearTimeout(release); drop();
    ui.el.classList.add('roster-live');
    const req = job = { ui, key, opt, abort: new AbortController() };
    requestAnimationFrame(() => { if (job === req) load(req); });
    return true;
  }
  window.addEventListener('resize', () => requestAnimationFrame(() => fit()));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) fit(true); });
  return { show, hide };
}
