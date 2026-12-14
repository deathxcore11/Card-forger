// What stands in the way of the unlocks' old places and the Grave Road inside each desert square (src/sim/squares.js PINNED): for every pinned place the square's own ops, props and marks that fall in its rectangle.
// node tools/squares-keepout.mjs
import { readFileSync } from 'node:fs';
import { squarePlan, PINNED_ROAD } from '../src/sim/squares.js';
import { PARK_FILES } from '../src/data/parks/index.js';
import { PLANS } from '../src/data/plans/index.js';
import { SQUARE_FILES, SQUARE_SLOTS, SQUARE_REV } from '../src/data/squares/index.js';
const recs = {}; for (const f of SQUARE_FILES) { const r = JSON.parse(readFileSync(new URL('../src/data/squares/' + f + '-' + SQUARE_REV + '.json', import.meta.url), 'utf8')); recs[r.id] = r; }
const S = squarePlan(recs, SQUARE_SLOTS); const SP = id => (PARK_FILES.desert || []).find(s => s.id === id);
for (const p of S.placed) {
  const r = recs[p.id]; console.log(p.id, 'slot', p.slot, 'pinned places:', p.pinned.map(q => q.id + ' (' + q.u + ', ' + q.v + ')').join(', ') || 'none');
  const rects = p.pinned.map(q => { const sp = SP(q.id); return { id: q.id, u0: q.u - sp.A, u1: q.u + sp.A, v0: q.v - sp.B, v1: q.v + sp.B }; });
  for (const R of PLANS.desert.roads.filter(x => x.lane === PINNED_ROAD)) { const a = R.a - (p.z), b = R.b - p.z; if (Math.abs(R.at - p.x) <= 384 && b > -384 && a < 384) rects.push({ id: 'road ' + R.a + '..' + R.b, u0: R.at - p.x - R.w / 2, u1: R.at - p.x + R.w / 2, v0: Math.max(-384, a), v1: Math.min(384, b) }); }
  for (const R of rects) { const inR = (u, v) => u >= R.u0 && u <= R.u1 && v >= R.v0 && v <= R.v1; let ops = 0, props = 0, marks = 0;
    for (const o of r.ops) { if (o[0] === 'flat' && o[1] <= -380) continue; const n = o.filter(x => typeof x === 'number'); let hit = false; for (let i = 0; i + 1 < n.length; i += 1) if (inR(n[i], n[i + 1]) ) hit = true; if (hit) ops++; }
    for (const q of r.props || []) if (inR(q.u, q.v)) props++; for (const m of r.marks || []) if (inR(m.u, m.v)) marks++;
    console.log('   ', R.id, 'rect u', Math.round(R.u0), Math.round(R.u1), 'v', Math.round(R.v0), Math.round(R.v1), '=> ops', ops, 'props', props, 'marks', marks); }
}
