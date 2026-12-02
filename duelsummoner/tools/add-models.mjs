// Puts a finished batch of baked models into the game's shared assets (assets/models/maps, a link to the Library's app-web assets): the .ewv3 files and their rows in maps/index.json.
// Dev tool. A source is a folder or a .zip holding index.json (one row per model, the shape the game's index uses) and <id>.ewv3 files.
//   node tools/add-models.mjs [--maps <dir>] [--backup <tag>] [--skip <index.json or folder>]... [--dry] <source>...
// A file already in the game is kept unless its bytes differ and it is a park prop (pp-, pp2-), which is replaced (reported). A row is added only for an id the index lacks; rows already there are left as they are.
// --skip: ids listed in that index are left out (a batch already added from another source). --backup: index.json is copied to index.json.bak-<tag> first, once.
import { readFileSync, writeFileSync, existsSync, copyFileSync, readdirSync, statSync, mkdtempSync, rmSync } from 'node:fs';
import { join, basename } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';

const args = process.argv.slice(2), srcs = [], skipFrom = [];
let MAPS = new URL('../assets/models/maps', import.meta.url).pathname, tag = null, dry = false;
for (let i = 0; i < args.length; i++) { const a = args[i]; if (a === '--maps') MAPS = args[++i]; else if (a === '--backup') tag = args[++i]; else if (a === '--skip') skipFrom.push(args[++i]); else if (a === '--dry') dry = true; else srcs.push(a); }
if (!srcs.length) { console.error('usage: node tools/add-models.mjs [--maps dir] [--backup tag] [--skip index] [--dry] <folder or zip>...'); process.exit(1); }
const readIndex = p => JSON.parse(readFileSync(statSync(p).isDirectory() ? join(p, 'index.json') : p, 'utf8'));
const skip = new Set(skipFrom.flatMap(p => readIndex(p).map(e => e.id)));
const IDX = join(MAPS, 'index.json'), index = JSON.parse(readFileSync(IDX, 'utf8')), have = new Set(index.map(e => e.id));
if (tag && !dry && !existsSync(IDX + '.bak-' + tag)) copyFileSync(IDX, IDX + '.bak-' + tag);
const report = [];
for (const src of srcs) {
  let dir = src, tmp = null;
  if (/\.zip$/i.test(src)) { tmp = mkdtempSync(join(tmpdir(), 'add-models-')); execFileSync('unzip', ['-o', '-q', src, '-d', tmp]); dir = tmp; }
  const r = { source: basename(src), rows: 0, copied: 0, same: 0, replaced: [], keptDifferent: [], skipped: 0, noFile: [], indexAdded: 0 };
  const files = new Set(readdirSync(dir).filter(f => f.endsWith('.ewv3')));
  for (const e of readIndex(dir)) {
    r.rows++; if (skip.has(e.id)) { r.skipped++; continue; }
    const f = e.id + '.ewv3', from = join(dir, f), to = join(MAPS, f);
    if (!files.has(f)) { r.noFile.push(e.id); continue; }
    if (existsSync(to)) { if (readFileSync(from).equals(readFileSync(to))) r.same++; else if (/^pp2?-/.test(e.id)) { if (!dry) copyFileSync(from, to); r.replaced.push(e.id); } else r.keptDifferent.push(e.id); }
    else { if (!dry) copyFileSync(from, to); r.copied++; }
    if (!have.has(e.id)) { index.push(e); have.add(e.id); r.indexAdded++; }
  }
  if (tmp) rmSync(tmp, { recursive: true, force: true });
  report.push(r); console.log(JSON.stringify(r));
}
if (!dry) writeFileSync(IDX, JSON.stringify(index));
console.log((dry ? '(dry run) ' : '') + 'index now ' + index.length + ' rows');
