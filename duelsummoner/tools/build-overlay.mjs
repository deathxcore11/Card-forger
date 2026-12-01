// Builds the dev overlay folder (new asset files only, same layout as the frozen app assets) from the baked model zips.
// node tools/build-overlay.mjs [overlayDir] [zipDir]   -> <overlay>/models/maps/*.ewv3 and a merged <overlay>/models/maps/index.json
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
const OV = process.argv[2] || '/mnt/project-files/duel-summoner/app-web-next/assets-add';
const ZIPS = process.argv[3] || '/mnt/project-files/duel-summoner/voxel-look/pc';
const NAMES = ['missing-models-ewv3-1130.zip', 'basics-handmade-ewv3-1130.zip', 'elder-secrets-ewv3-1130.zip'];
const maps = join(OV, 'models/maps'); mkdirSync(maps, { recursive: true });
const base = JSON.parse(readFileSync(new URL('../assets/models/maps/index.json', import.meta.url), 'utf8'));
const have = new Set(base.map(e => e.id)), added = [];
for (const z of NAMES) {
  const tmp = join(OV, '.tmp-' + z); mkdirSync(tmp, { recursive: true });
  execFileSync('unzip', ['-o', '-q', join(ZIPS, z), '-d', tmp]);
  for (const f of readdirSync(tmp)) if (f.endsWith('.ewv3')) execFileSync('cp', [join(tmp, f), join(maps, f)]);
  for (const e of JSON.parse(readFileSync(join(tmp, 'index.json'), 'utf8'))) if (!have.has(e.id)) { have.add(e.id); added.push(e); }
  execFileSync('rm', ['-rf', tmp]);
}
writeFileSync(join(maps, 'index.json'), JSON.stringify(base.concat(added)));
console.log('added', added.length, 'models; index now', base.length + added.length);
