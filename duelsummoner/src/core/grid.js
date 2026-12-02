// Uniform spatial hash over the x/z plane, rebuilt every tick with a counting sort (no allocation).
// Only the cells that hold a body are touched: the big desert's grid has hundreds of thousands of cells and a few hundred bodies,
// so clearing and prefix-summing every cell each tick cost more than the rest of the sim together. A query returns the same
// indices in the same order as the dense counting sort did (cells in row order, bodies in a cell by ascending index).
export class SpatialGrid {
  constructor(cell, half, maxItems) {
    this.cs = cell; this.half = half; this.cx = 0; this.cz = 0; this.n = Math.ceil((half * 2) / cell);
    this.cstart = new Int32Array(this.n * this.n);
    this.ccount = new Int32Array(this.n * this.n);
    this.items = new Int32Array(maxItems);
    this.cellOf = new Int32Array(maxItems);
    this.used = new Int32Array(maxItems); this.nUsed = 0;       // the cells that hold a body this tick, sorted
  }
  // the grid follows the duelist: cells are counted from (cx, cz), so a body anywhere in a 32 km world lands in a cell (far ones pile in the edge cells, which only matters to things nobody is near)
  center(x, z) { this.cx = Math.round(x); this.cz = Math.round(z); }
  _c(v, o) { let c = Math.floor((v - o + this.half) / this.cs); return c < 0 ? 0 : c >= this.n ? this.n - 1 : c; }
  rebuild(count, xs, zs, alive) {
    const n = this.n, cnt = this.ccount, st = this.cstart, used = this.used;
    for (let k = 0; k < this.nUsed; k++) cnt[used[k]] = 0;
    let u = 0;
    for (let i = 0; i < count; i++) {
      if (!alive[i]) { this.cellOf[i] = -1; continue; }
      const c = this._c(zs[i], this.cz) * n + this._c(xs[i], this.cx);
      this.cellOf[i] = c; if (cnt[c]++ === 0) used[u++] = c;
    }
    this.nUsed = u;
    const U = used.subarray(0, u); U.sort();
    let s = 0; for (let k = 0; k < u; k++) { const c = U[k]; st[c] = s; s += cnt[c]; cnt[c] = 0; }
    for (let i = 0; i < count; i++) {
      const c = this.cellOf[i]; if (c < 0) continue;
      this.items[st[c] + cnt[c]++] = i;
    }
  }
  // Fill out[] with indices whose cell lies within r of (x,z); returns how many. Callers do the exact distance test.
  query(x, z, r, out) {
    const n = this.n, c0 = this._c(x - r, this.cx), c1 = this._c(x + r, this.cx), r0 = this._c(z - r, this.cz), r1 = this._c(z + r, this.cz);
    const cnt = this.ccount, st = this.cstart;
    let k = 0;
    for (let cz = r0; cz <= r1; cz++) for (let cx = c0; cx <= c1; cx++) {
      const c = cz * n + cx, m = cnt[c]; if (!m) continue;
      for (let s = st[c], e = s + m; s < e && k < out.length; s++) out[k++] = this.items[s];
    }
    return k;
  }
}
