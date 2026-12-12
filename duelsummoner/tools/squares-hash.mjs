// Fresh-process check: the hash of 900 ticks on the squares, built live or from the baked plan (node tools/squares-hash.mjs baked|live). The test runs both and compares.
import { Game } from '../src/sim/game.js';
import { squaresInto } from '../src/sim/squares.js';
import { SQUARE_SLOTS } from '../src/data/squares/index.js';
import { hashHex } from '../src/sim/hash.js';
const mode = process.argv[2]; const o = { duelist: 'wend', mode: 'run', world: 'regions', terrain: 'open', plan: true };
if (mode === 'baked') { const { SQUARES_BAKED } = await import('../src/data/squares/baked.gen.js'); squaresInto(o, null, SQUARE_SLOTS, SQUARES_BAKED); }
else { const { readFileSync } = await import('node:fs'); const recs = {}; for (const f of ['spine-ridge','tomb-field','cistern-baths','aqueduct-run','duel-floor']) { const r = JSON.parse(readFileSync(new URL('../src/data/squares/' + f + '-d2.json', import.meta.url), 'utf8')); recs[r.id] = r; } squaresInto(o, recs, SQUARE_SLOTS); }
const g = new Game(47514, o); for (let i = 0; i < 900; i++) g.step(1 / 60, { f: i % 200 < 100 ? 1 : 0, b: 0, l: 0, r: 0 }); console.log(mode, hashHex(g));
