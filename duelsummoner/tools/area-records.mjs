// Dev only: writes the 8 desert areas (src/gen/world/areas.js) as park room records, one JSON file each, for the park editor.
// node tools/area-records.mjs <out folder> [step in metres, default 1]
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { areaList, areaRecord } from '../src/gen/world/areas.js';
const out = process.argv[2], step = Number(process.argv[3]) || 1;
if (!out) { console.error('usage: node tools/area-records.mjs <out folder> [step]'); process.exit(1); }
mkdirSync(out, { recursive: true });
for (const a of areaList()) { const s = JSON.stringify(areaRecord(a.id, { step })); writeFileSync(join(out, a.id + '.json'), s); console.log(a.id + '.json', s.length, 'bytes', a.places.length, 'places'); }
