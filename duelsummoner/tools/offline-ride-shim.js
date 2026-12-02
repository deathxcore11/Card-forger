// The offline ride's file shim (tools/offline-ride.mjs copies it into ride/). A page opened from disk (file://) cannot fetch or XHR its own files, so the game's assets
// come packed in classic scripts (ride/pack/p-NN.js, each calls __dsPack(n, { path: base64 })) listed by ride/pack/index.js (__dsPackIndex). This answers fetch(),
// XMLHttpRequest and an <img>/<audio> src for a packed path from those packs, loading a pack's script the first time one of its files is asked for.
// A path that is not packed (a sound left out of the offline copy, a file the game only tries) answers 404, as the server would, so the game's own fallbacks run.
// Anything that is not a file under this folder (data:, blob:, another site) goes to the browser as before. Served from the same site (http/https), a packed path
// answers from the packs and any other path goes to the server. Classic script, no modules.
(function () {
  'use strict';
  const IX = window.__dsPackIndex || { files: {}, packs: [], inline: {} };
  const BASE = decodeURIComponent(new URL('.', document.baseURI).href);       // decoded both sides: a folder name with a space (file:///C:/My%20Games/...) still matches
  const packs = [], wait = [];       // packs[n]: the pack's { path: base64 } once its script ran; wait[n]: the promise for it
  const stats = window.__dsPackStats = { hits: 0, misses: [], packsLoaded: 0 };
  window.__dsPack = (n, data) => { packs[n] = data; stats.packsLoaded++; };
  const loadPack = n => wait[n] || (wait[n] = new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = 'pack/' + IX.packs[n]; s.async = true;
    s.onload = () => (packs[n] ? res(packs[n]) : rej(new Error('pack ' + n + ' did not register')));
    s.onerror = () => { wait[n] = null; rej(new Error('pack ' + IX.packs[n] + ' is missing')); };
    (document.head || document.documentElement).appendChild(s); }));
  // the packed path for a URL, or null when the shim leaves it to the browser. From disk (file:) every path under this folder is ours (packed, or a 404).
  // Served (the Bible's online ride, same origin, http or https) only a packed path is ours; anything else under the folder is fetched as usual.
  const keyOf = u => { let h; try { h = new URL(u, document.baseURI); } catch (e) { return null; }
    const web = (h.protocol === 'http:' || h.protocol === 'https:') && h.origin === location.origin; if (h.protocol !== 'file:' && !web) return null;
    let s; try { s = decodeURIComponent(h.href.replace(/[?#].*$/, '')); } catch (e) { return null; } if (!s.startsWith(BASE)) return null;
    const k = s.slice(BASE.length); return web && !has(k) ? null : k; };
  const TYPES = { json: 'application/json', js: 'text/javascript', txt: 'text/plain', b64: 'text/plain', png: 'image/png', ogg: 'audio/ogg', wav: 'audio/wav', glb: 'model/gltf-binary' };
  const typeOf = k => TYPES[(/\.([a-z0-9]+)$/i.exec(k) || [])[1]] || 'application/octet-stream';
  const unb64 = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
  const gunzip = u => new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  // the bytes of a packed path (an ArrayBuffer), or null when it is not packed
  async function bytes(k) {
    if (IX.inline && Object.prototype.hasOwnProperty.call(IX.inline, k)) return new TextEncoder().encode(IX.inline[k]).buffer;
    const f = IX.files[k]; if (!f) return null;
    const p = await loadPack(f[0]), u = unb64(p[k]);
    return f[1] === 'g' ? gunzip(u) : u.buffer;
  }
  const has = k => k != null && ((IX.inline && Object.prototype.hasOwnProperty.call(IX.inline, k)) || !!IX.files[k]);
  const miss = k => { if (stats.misses.length < 400) stats.misses.push(k); };

  // fetch: a file URL under this folder answers from the packs (200) or 404; nothing else changes
  const realFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    const url = input && typeof input === 'object' && 'url' in input ? input.url : String(input), k = keyOf(url);
    if (k == null) return realFetch(input, init);
    if (!has(k)) { miss(k); return Promise.resolve(new Response('not found', { status: 404, statusText: 'Not Found' })); }
    return bytes(k).then(b => { stats.hits++; return new Response(b, { status: 200, headers: { 'Content-Type': typeOf(k) } }); });
  };

  // XMLHttpRequest: the same, for a GET of a file URL under this folder
  const RX = window.XMLHttpRequest;
  function PackXHR() { const x = new RX(); let k = null, type = '', mime = null;
    const open = x.open; x.open = function (m, u) { k = String(m).toUpperCase() === 'GET' ? keyOf(u) : null; if (k == null) return open.apply(x, arguments); };
    const send = x.send; x.send = function () { if (k == null) return send.apply(x, arguments);
      type = x.responseType || ''; const fin = (status, ab) => { let resp = null, text = '';
        if (ab) { if (type === 'arraybuffer') resp = ab; else if (type === 'blob') resp = new Blob([ab], { type: mime || typeOf(k) }); else { text = new TextDecoder().decode(ab); resp = type === 'json' ? (() => { try { return JSON.parse(text); } catch (e) { return null; } })() : text; } }
        const def = (n, v) => Object.defineProperty(x, n, { configurable: true, value: v });
        def('readyState', 4); def('status', status); def('statusText', status === 200 ? 'OK' : 'Not Found'); def('response', resp); def('responseURL', BASE + k);
        if (type === '' || type === 'text') def('responseText', text);
        def('getResponseHeader', h => (/content-type/i.test(h) && status === 200 ? mime || typeOf(k) : null)); def('getAllResponseHeaders', () => (status === 200 ? 'content-type: ' + (mime || typeOf(k)) + '\r\n' : ''));
        x.dispatchEvent(new Event('readystatechange')); if (x.onreadystatechange) x.onreadystatechange(new Event('readystatechange'));
        const ev = new ProgressEvent('load', { loaded: ab ? ab.byteLength : 0, total: ab ? ab.byteLength : 0 }); x.dispatchEvent(ev); if (x.onload) x.onload(ev);
        const end = new ProgressEvent('loadend'); x.dispatchEvent(end); if (x.onloadend) x.onloadend(end); };
      if (!has(k)) { miss(k); setTimeout(() => fin(404, null), 0); return; }
      bytes(k).then(ab => { stats.hits++; fin(200, ab); }, () => fin(404, null)); };
    const omt = x.overrideMimeType; x.overrideMimeType = function (m) { mime = m; return omt.apply(x, arguments); };
    return x; }
  PackXHR.prototype = RX.prototype; for (const c of ['UNSENT', 'OPENED', 'HEADERS_RECEIVED', 'LOADING', 'DONE']) PackXHR[c] = RX[c];
  window.XMLHttpRequest = PackXHR;

  // <img>, <audio>, <video> src: a packed path becomes a blob URL (a file image would also taint a WebGL texture)
  const blobs = new Map();
  const blobUrl = k => blobs.get(k) || (blobs.set(k, bytes(k).then(b => URL.createObjectURL(new Blob([b], { type: typeOf(k) })))), blobs.get(k));
  for (const C of [window.HTMLImageElement, window.HTMLMediaElement]) { if (!C) continue; const d = Object.getOwnPropertyDescriptor(C.prototype, 'src'); if (!d || !d.set) continue;
    Object.defineProperty(C.prototype, 'src', { configurable: true, enumerable: d.enumerable, get: d.get, set(v) { const k = keyOf(v);
      if (k == null || !has(k)) return d.set.call(this, v); blobUrl(k).then(u => d.set.call(this, u), () => d.set.call(this, v)); } }); }

  // a decoder that is handed a URL string (none in the game today) would come here too; the game decodes bytes it fetched (decodeAudioData, createImageBitmap), which the fetch above answers
  window.__dsOffline = { base: BASE, keyOf, has, bytes };
})();
