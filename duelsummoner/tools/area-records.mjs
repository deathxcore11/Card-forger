// Dev only: writes the 8 desert areas (src/gen/world/areas.js) as park room records, one JSON file each, for the park editor.
// node tools/area-records.mjs <out folder> [step in metres; default the level editor's own grid step: 4 m over a park whose half extent is over 160 m, else 2]
// (another step opens in the editor, but its terrain brush starts a new flat grid over it)
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { areaList, areaRecord } from '../src/gen/world/areas.js';
const out = process.argv[2], step = Number(process.argv[3]) || undefined;
if (!out) { console.error('usage: node tools/area-records.mjs <out folder> [step]'); process.exit(1); }
mkdirSync(out, { recursive: true });
for (const a of areaList()) { const s = JSON.stringify(areaRecord(a.id, { step })); writeFileSync(join(out, a.id + '.json'), s); const r = JSON.parse(s); console.log(a.id + '.json', s.length, 'bytes', a.places.length, 'places', r.ops.length, 'ops', 'grid', r.ground.nu + 'x' + r.ground.nv, 'step', r.ground.step, 'y0', r.y0); }
