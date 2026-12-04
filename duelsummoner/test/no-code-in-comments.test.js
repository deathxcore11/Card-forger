// Code must never sit behind a // comment on its own line. Three times a statement was joined onto the end of a comment and silently stopped running:
// the board's no-ride guard (3 Dec), the own-effect upload (own.end: the summoner's own ground effects did not draw, 2 to 3 Dec) and the lit path,
// rollers and arena seals (never drawn). This reads every source line and fails if a comment ends in what looks like a statement.
import { test } from 'node:test';
import assert from 'node:assert';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = fileURLToPath(new URL('../src', import.meta.url));
const walk = d => readdirSync(d).flatMap(f => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : /\.js$/.test(f) && !/\.gen\.js$/.test(f) ? [p] : []; });
// the comment is what follows the first ' // ' after some code; it hides a statement when it ends like one (; or }) and holds a statement start (plain string checks: the source has very long lines)
const STARTS = ['; this.', '; const ', '; let ', '; return ', ') if (', ') for (', ') while (', ' if (this.', ' this._'];
export const swallowed = line => { const i = line.indexOf(' // '); if (i < 0 || !line.slice(0, i).trim()) return false; const c = line.slice(i + 4).trimEnd(), e = c[c.length - 1]; return (e === ';' || e === '}') && STARTS.some(k => c.includes(k)); };

test('the check catches the three lines that broke', () => {
  assert.ok(swallowed("    x(); for (const h of hooks) h(o);       // ownHooks: the ground zones if (this.ownCtx) { const c = this.ownCtx; this.own.end(c.camera); }"));
  assert.ok(swallowed("      if (on) { a(); } }       // the block look on foot this._lit(g, dt); this._rollers(g); this._arenaSeals(g);"));
  assert.ok(!swallowed("    a = 1;       // a plain note about this.thing (no code)"));
});
test('no source line hides a statement behind a // comment', () => {
  const bad = []; for (const f of walk(SRC)) readFileSync(f, 'utf8').split('\n').forEach((l, i) => { if (swallowed(l)) bad.push(f.slice(SRC.length + 1) + ':' + (i + 1)); });
  assert.deepEqual(bad, []);
});
test('the own-effect upload and the lit path, rollers and arena seals are code', () => {
  const src = readFileSync(join(SRC, 'view/actors.js'), 'utf8').split('\n'), code = l => l.replace(/\s\/\/ .*$/, '');
  assert.ok(src.some(l => code(l).includes('this.own.end(')), 'own.end runs');
  assert.ok(src.some(l => code(l).includes('this._lit(g, dt); this._rollers(g); this._arenaSeals(g);')), 'the three draws run');
});
