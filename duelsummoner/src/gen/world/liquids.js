// Liquids in a park (the level editor's liquid brush) and the danger tiles' surfaces: LOOKS ONLY (owner, 1 Dec 2026: no damage, no slowdown until falls are animated).
// The record: liquids: [{ k, level, cells: [[i, j, run], ...] }] on liquidGrid: { step, nu, nv }. Cell (i, j) is the grid point (-A + i * step, -B + j * step) (the ground brush's grid, from the park's
// south-west corner); [i, j, run] paints the points i .. i + run - 1 of row j (the editor's run-length rows, bible-parkeditor.js record()). level: metres over the park ground, the flat top of that liquid.
// Each painted point stands for the square of side step round it. The surface is laid in 0.5 m blocks over those squares, and only where the ground under a block lies below the level,
// so a sunken hollow fills by itself and a shore follows the ground. One merged mesh per park: greedy rectangles for the top, a short skirt down from every open edge (the block look).
// Pure: no page, no THREE. The view (src/view/liquidView.js) turns the quads into one mesh with one small shared material.
export const LIQUID_KINDS = ['water', 'water-deep', 'lava', 'lava-crust', 'poison', 'quicksand', 'mud', 'salt', 'tar', 'scarab', 'rim'];       // the shader's kind numbers (rim: a danger tile's red edge)
export const EDITOR_LIQUIDS = ['water', 'water-deep', 'lava', 'lava-crust', 'poison', 'quicksand', 'mud', 'salt'];       // what the editor's brush writes
const ALIAS = { embers: 'lava', 'ember-coals': 'lava', 'scarab-nest': 'scarab', scarabs: 'scarab', deep: 'water-deep', crust: 'lava-crust' };
export const DANGER_LIQUID = { quicksand: 'quicksand', embers: 'lava', tar: 'tar', 'scarab-nest': 'scarab' };       // a danger tile's surface look
export const liquidKind = k => (typeof k === 'string' ? LIQUID_KINDS.indexOf(ALIAS[k] || k) : -1);
export const SUB = 0.5, SKIRT = 0.6, MAX_CELLS = 400000;
const isNum = v => typeof v === 'number' && Number.isFinite(v), r2 = v => Math.round(v * 100) / 100;
const editorStep = (A, B) => (Math.max(A, B) > 160 ? 4 : 2);

// check the record's liquids. err/warn(code, text, extra). Returns { liquids: [{ k, kind, level, cells }], grid: { step, nu, nv } } with only what can be drawn, or null when there is nothing
export function checkLiquids(rec, err, warn) {
  const L = rec.liquids; if (!Array.isArray(L) || !L.length) return null;
  let G = rec.liquidGrid; const st = editorStep(rec.A, rec.B), nu0 = Math.round(2 * rec.A / st) + 1, nv0 = Math.round(2 * rec.B / st) + 1;
  if (G === undefined || G === null) { warn('liquid', 'liquids with no liquidGrid: read on the editor\'s grid for this park (' + nu0 + ' x ' + nv0 + ' at step ' + st + ' m)'); G = { step: st, nu: nu0, nv: nv0 }; }
  if (typeof G !== 'object' || !isNum(G.step) || G.step < 0.5 || G.step > 64 || !Number.isInteger(G.nu) || !Number.isInteger(G.nv) || G.nu < 1 || G.nv < 1 || G.nu * G.nv > MAX_CELLS) { err('liquid', 'liquidGrid is not { step (0.5 to 64 m), nu, nv (whole numbers, at most ' + MAX_CELLS + ' points) }'); return null; }
  const grid = { step: G.step, nu: G.nu, nv: G.nv }, out = []; let total = 0, cut = 0;
  L.forEach((q, n) => {
    if (!q || typeof q !== 'object' || Array.isArray(q)) { err('liquid', 'liquid ' + n + ' is not { k, level, cells }', { liquid: n }); return; }
    const kind = liquidKind(q.k); if (kind < 0 || q.k === 'rim') { warn('liquid', 'liquid ' + n + ': unknown kind "' + q.k + '", not drawn (' + EDITOR_LIQUIDS.join(', ') + ')', { liquid: n }); return; }
    if (!isNum(q.level) || q.level < -60 || q.level > 150) { err('liquid', 'liquid ' + n + ' ' + q.k + ': level ' + q.level + ' is not a height from -60 to 150 m over the park ground', { liquid: n }); return; }
    if (!Array.isArray(q.cells)) { err('liquid', 'liquid ' + n + ' ' + q.k + ': cells is not a list of [i, j, run]', { liquid: n }); return; }
    const cells = [];
    for (const c of q.cells) {
      if (!Array.isArray(c) || c.length < 2 || !c.every(Number.isInteger) || c[0] < 0 || c[1] < 0 || (c.length > 2 && c[2] < 1)) { err('liquid', 'liquid ' + n + ' ' + q.k + ': cell ' + JSON.stringify(c) + ' is not [i, j, run] in whole numbers (run 1 or more)', { liquid: n }); return; }
      let [i, j, run] = c; if (run === undefined) run = 1;
      if (j >= grid.nv || i >= grid.nu) { cut++; continue; } if (i + run > grid.nu) { run = grid.nu - i; cut++; }
      total += run; cells.push([i, j, run]);
    }
    if (cells.length) out.push({ k: LIQUID_KINDS[kind], kind, level: q.level, cells });
  });
  if (total > MAX_CELLS) { err('liquid', total + ' liquid cells, over ' + MAX_CELLS); return null; }
  if (cut) warn('liquid', cut + ' liquid runs reach past the liquidGrid (' + grid.nu + ' x ' + grid.nv + '): cut there');
  if ((grid.nu - 1) * grid.step > 2 * rec.A + 0.01 || (grid.nv - 1) * grid.step > 2 * rec.B + 0.01) warn('liquid', 'liquidGrid reaches past the park\'s north or east edge: cut there');
  return out.length ? { liquids: out, grid } : null;
}

// every painted point, decoded: [{ kind, level, i, j }] (for the tests and the editor round trip)
export function decodeCells(liquids) { const o = []; for (const q of liquids || []) for (const [i, j, run] of q.cells) for (let x = 0; x < (run || 1); x++) o.push({ k: q.k, level: q.level, i: i + x, j }); return o; }

// the quads of every liquid and danger surface, in the park's frame: { pos: [u, y, v, ...] 4 corners a quad, kind: [one number a quad], tops, skirts, blocks, dry }
// A, B: the park's half extents; groundAt(u, v): the ground's height over the park ground at a point (the view passes the place's own reading); dangers: [{ danger, u0, v0, u1, v1, y }]
export function liquidQuads(A, B, data, groundAt, dangers) {
  const pos = [], kind = []; let tops = 0, skirts = 0, blocks = 0, dry = 0;
  const quad = (a, b, c, d, k) => { pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], d[0], d[1], d[2]); kind.push(k); };
  if (data && data.liquids) { const G = data.grid, n = Math.max(1, Math.round(G.step / SUB)), sub = G.step / n, half = G.step / 2;
    for (const q of data.liquids) {
      let i0 = 1e9, i1 = -1, j0 = 1e9, j1 = -1; for (const [i, j, run] of q.cells) { if (i < i0) i0 = i; if (i + run - 1 > i1) i1 = i + run - 1; if (j < j0) j0 = j; if (j > j1) j1 = j; }
      const S0 = i0 * n, T0 = j0 * n, NS = (i1 - i0 + 1) * n, NT = (j1 - j0 + 1) * n, M = new Uint8Array(NS * NT), Y = q.level;
      const u0 = s => -A - half + (S0 + s) * sub, v0 = t => -B - half + (T0 + t) * sub;       // the west and south edge of block (s, t)
      for (const [i, j, run] of q.cells) for (let x = 0; x < run; x++) for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) {
        const s = (i + x - i0) * n + a, t = (j - j0) * n + b, ua = Math.max(-A, u0(s)), ub = Math.min(A, u0(s) + sub), va = Math.max(-B, v0(t)), vb = Math.min(B, v0(t) + sub); if (ub - ua < 0.01 || vb - va < 0.01) continue;
        if (groundAt((ua + ub) / 2, (va + vb) / 2) < Y - 0.01) { M[t * NS + s] = 1; blocks++; } else dry++; }
      const at = (s, t) => s >= 0 && t >= 0 && s < NS && t < NT && M[t * NS + s] === 1;
      const cu = s => Math.max(-A, Math.min(A, u0(s))), cv = t => Math.max(-B, Math.min(B, v0(t)));       // a block edge, cut at the park's edge
      // the top: rows of runs, a run carried up while the next row has the same run (greedy rectangles)
      let open = new Map();
      const close = r => { quad([cu(r.s0), Y, cv(r.t0)], [cu(r.s1), Y, cv(r.t0)], [cu(r.s1), Y, cv(r.t1)], [cu(r.s0), Y, cv(r.t1)], q.kind); tops++; };
      for (let t = 0; t <= NT; t++) { const next = new Map();
        if (t < NT) for (let s = 0; s < NS;) { if (!at(s, t)) { s++; continue; } let e = s; while (e < NS && at(e, t)) e++; const key = s * 65536 + e, r = open.get(key); if (r) { r.t1 = t + 1; open.delete(key); next.set(key, r); } else next.set(key, { s0: s, s1: e, t0: t, t1: t + 1 }); s = e; }
        for (const r of open.values()) close(r); open = next; }
      // the skirts: every open edge of the top, in runs, a short face down into the ground (hidden where the ground stands higher)
      const D = Y - SKIRT;
      for (let t = 0; t <= NT; t++) for (const side of [0, 1]) for (let s = 0; s < NS;) {       // edges along u: side 0 the south face of row t, side 1 the north face of row t - 1
        const edge = x => side === 0 ? at(x, t) && !at(x, t - 1) : at(x, t - 1) && !at(x, t); if (!edge(s)) { s++; continue; } let e = s; while (e < NS && edge(e)) e++;
        const v = cv(t); quad([cu(s), Y, v], [cu(e), Y, v], [cu(e), D, v], [cu(s), D, v], q.kind); skirts++; s = e; }
      for (let s = 0; s <= NS; s++) for (const side of [0, 1]) for (let t = 0; t < NT;) {
        const edge = y => side === 0 ? at(s, y) && !at(s - 1, y) : at(s - 1, y) && !at(s, y); if (!edge(t)) { t++; continue; } let e = t; while (e < NT && edge(e)) e++;
        const u = cu(s); quad([u, Y, cv(t)], [u, Y, cv(e)], [u, D, cv(e)], [u, D, cv(t)], q.kind); skirts++; t = e; }
    } }
  // a danger tile (pp-danger-*, no baked art yet): its surface a hair over the tile, in its liquid's look, with a red edge 0.25 m wide
  for (const d of dangers || []) { const k = liquidKind(DANGER_LIQUID[d.danger] || 'quicksand'), rim = liquidKind('rim'), y = d.y + 0.05, e = Math.min(0.25, (d.u1 - d.u0) / 4, (d.v1 - d.v0) / 4);
    quad([d.u0 + e, y, d.v0 + e], [d.u1 - e, y, d.v0 + e], [d.u1 - e, y, d.v1 - e], [d.u0 + e, y, d.v1 - e], k); tops++;
    for (const r of [[d.u0, d.v0, d.u1, d.v0 + e], [d.u0, d.v1 - e, d.u1, d.v1], [d.u0, d.v0 + e, d.u0 + e, d.v1 - e], [d.u1 - e, d.v0 + e, d.u1, d.v1 - e]]) { quad([r[0], y + 0.01, r[1]], [r[2], y + 0.01, r[1]], [r[2], y + 0.01, r[3]], [r[0], y + 0.01, r[3]], rim); tops++; }
    for (const r of [[d.u0, d.v0, d.u1, d.v0], [d.u0, d.v1, d.u1, d.v1]]) { quad([r[0], y + 0.01, r[1]], [r[2], y + 0.01, r[3]], [r[2], d.y - 0.3, r[3]], [r[0], d.y - 0.3, r[1]], rim); skirts++; }
    for (const r of [[d.u0, d.v0, d.u0, d.v1], [d.u1, d.v0, d.u1, d.v1]]) { quad([r[0], y + 0.01, r[1]], [r[2], y + 0.01, r[3]], [r[2], d.y - 0.3, r[3]], [r[0], d.y - 0.3, r[1]], rim); skirts++; } }
  return { pos, kind, tops, skirts, blocks, dry, quads: kind.length };
}

// what a place carries: its own liquids and danger tiles (a park loaded by loadPark), else its spec's (a park laid in the game's own plans)
export function placeLiquids(P, spec) {
  const L = P.liquids !== undefined ? P.liquids : spec && spec.liquids, G = P.liquidGrid !== undefined ? P.liquidGrid : spec && spec.liquidGrid, D = P.dangers !== undefined ? P.dangers : spec && spec.dangers;
  const data = Array.isArray(L) && L.length && G ? { liquids: L.map(q => Object.assign({}, q, { kind: q.kind !== undefined ? q.kind : liquidKind(q.k) })).filter(q => q.kind >= 0), grid: G } : null;
  return data || (D && D.length) ? { data, dangers: D || [] } : null;
}
export const liquidSummary = L => (Array.isArray(L) ? L.map(q => ({ k: q.k, level: r2(q.level), runs: q.cells.length, cells: q.cells.reduce((s, c) => s + (c[2] || 1), 0) })) : []);
