// The host adapter: everything the game needs from the platform, behind one object. In the browser it is localStorage, the
// keyboard/mouse/Gamepad API, vibration and the page. A native host (QuickJS inside the Android app) supplies the same shape.
//   host.input.command()   -> { f, r, yaw, jump, dash, slide, use } for this frame (the sim quantises it)
//   host.save.load()/write(obj), host.reportRun(results), host.haptic(kind), host.exit(), host.quality
import { Input } from './input.js';
import { padLook, firstPad } from './padnav.js';
import { appExit } from './appbridge.js';
import { padToCommand, DEAD } from './padmap.js';

export function createBrowserHost(canvas) {
  const KEY = 'duelsummoner.save';
  // the save is one text under one key of the page's own storage. Where the page may not use storage (a frame of another site with storage blocked, a private window),
  // the save lives in memory for this visit: said once on the console, and save.backed() is false.
  const mem = { on: false, text: null }, lost = e => { if (!mem.on) { mem.on = true; try { console.warn('save: this page cannot use its storage (' + ((e && e.name) || 'blocked') + '); progress is kept in memory for this visit only'); } catch (e2) { /* no console */ } } };
  const storage = {
    get() { if (mem.on) return mem.text; try { return localStorage.getItem(KEY); } catch (e) { lost(e); return mem.text; } },
    set(text) { if (mem.on) { mem.text = text; return false; } try { localStorage.setItem(KEY, text); return true; } catch (e) { if (e && /quota/i.test(e.name || '')) return false; lost(e); mem.text = text; return false; } }
  };
  const input = new Input(canvas);
  const dead = v => (Math.abs(v) < DEAD ? 0 : v);

  // Gamepad: the skate layout on the card and a context action button (src/core/padmap.js); right stick looks at the same turn per second at any frame rate.
  const padCtx = { riding: false, layout: 'skate', actionNear: false, was: {} };
  function padCommand(cmd, dt) {
    const p = firstPad();       /* the pad in hand, when two are connected */
    if (p) {
      const rx = dead(p.axes[2] || 0), ry = dead(p.axes[3] || 0);
      if (rx || ry) { const l = padLook(rx, ry, dt === undefined ? 1 / 60 : dt); input.look(l[0], l[1], 'pad'); }      // turn per second, not per frame
      const w = typeof window !== 'undefined' ? window : {}; padCtx.riding = !!w.__dsRiding; padCtx.layout = w.__dsRideLayout || 'skate'; padCtx.actionNear = !!w.__dsActionNear;
      if (w.__dsPadId !== p.id) w.__dsPadId = p.id;
      padToCommand(p, cmd, padCtx);
      cmd.yaw = input.yaw;
      return cmd;
    }
    padCtx.was = {};
    return cmd;
  }

  return {
    input: {
      raw: input, look(dx, dy, kind) { input.look(dx, dy, kind); }, get mult() { return input.mult; }, set mult(v) { input.mult = v; }, get inv() { return input.inv; }, set inv(v) { input.inv = v; },
      command(dt) { return padCommand(input.command(), dt); },
      get yaw() { return input.yaw; }, set yaw(v) { input.yaw = v; },
      get pitch() { return input.pitch; }, set pitch(v) { input.pitch = v; },
      set enabled(v) { input.enabled = v; }, get keys() { return input.keys; }, set keys(v) { input.keys = v; }
    },
    save: {
      load() { const t = storage.get(); if (!t) return null; try { return JSON.parse(t); } catch (e) { return null; } },
      write(obj) { return storage.set(JSON.stringify(obj)); },
      backed() { if (!mem.on) { try { localStorage.getItem(KEY); } catch (e) { lost(e); } } return !mem.on; }, key: KEY
    },
    reportRun(results) { try { if (typeof window !== 'undefined' && window.dsReportRun) window.dsReportRun(results); } catch (e) { /* the host may not care */ } },
    haptic(kind) { try { const k = typeof window !== 'undefined' && window.__dsVib !== undefined ? window.__dsVib : 0.7; if (k > 0 && navigator.vibrate) { const s = v => Math.max(5, Math.round(v * k / 0.7)); navigator.vibrate(kind === 'hurt' ? s(40) : kind === 'levelup' ? [s(20), 30, s(20)] : s(15)); } } catch (e) { /* optional */ } },
    exit() { if (appExit()) return; try { history.back(); } catch (e) { /* optional */ } },
    quality: { renderScale: 2, maxEnemies: 300, particles: true }
  };
}


