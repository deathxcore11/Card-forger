// Writes the park format notes (the room record, every op kind with its arguments, props, marks, style, sandbox, the postMessage protocol, the exit message and the validator's faults).
// The op, model, style and mark tables are made from the same lists __dsBench.list() gives (src/sim/parkformat.js), so the notes match the code.
//   node tools/park-format-doc.mjs <out.md>
import { writeFileSync } from 'node:fs';
import { parkOps, parkModels, parkStyle, MARK_KINDS, FORMAT_V, RIDE_KINDS, NOT_YET } from '../src/sim/parkformat.js';
import { sizeRules, CRUISE, MAT } from '../src/gen/world/places.js';
import { execSync } from 'node:child_process';

const out = process.argv[2]; if (!out) { console.error('usage: node tools/park-format-doc.mjs <out.md>'); process.exit(1); }
let head = ''; try { head = execSync('git rev-parse --short HEAD', { cwd: new URL('..', import.meta.url).pathname }).toString().trim(); } catch (e) { head = '?'; }
const S = parkStyle('desert'), R = sizeRules(CRUISE), cell = v => String(v === undefined ? '' : v).replace(/\|/g, '/');
const argText = a => { let t = '`' + a.name + '`'; const bits = [a.type + (a.unit ? ' (' + a.unit + ')' : '')]; if (a.range) bits.push(a.range); if (a.min !== undefined || a.max !== undefined) bits.push((a.min !== undefined ? a.min : '') + ' to ' + (a.max !== undefined ? a.max : '')); if (a.of && !Array.isArray(a.of)) bits.push('MAT number'); else if (a.of) bits.push(a.of.join(' or ')); if (a.def !== undefined) bits.push('default ' + JSON.stringify(a.def)); if (a.optional) bits.push('optional'); if (a.note) bits.push(a.note); if (a.keys) bits.push('keys: ' + Object.entries(a.keys).map(([k, v]) => k + ' = ' + v).join('; ')); return t + ': ' + bits.join(', '); };
const L = [];
L.push('# Park format (builder, 1 Dec 2026). Dev only: the Level builder\'s "Ride it"');
L.push('');
L.push('Made by `node tools/park-format-doc.mjs` from the game\'s own lists (`__dsBench.list()`: parkOps, parkModels, parkStyle, parkMarks) at game commit ' + head + ' (branch park-load). Format version ' + FORMAT_V + '. Code: `src/sim/parkformat.js` (format, checks, props), `src/sim/parkload.js` (loading into the run), `src/core/bench.js` (loadPark, exitPark, the messages), `src/gen/world/parkstyle.js` (style words).');
L.push('');
L.push('Everything here is behind the dev gate (src/core/devgate.js): in a player build `test=custom` opens nothing and `window.__dsBench` does not exist (test/no-dev-in-player.test.js).');
L.push('');
L.push('## 1. Units and frame');
L.push('- Metres, in the park\'s own frame: **u east, v north**, the park\'s middle at u 0, v 0. Heights (`y`) are metres over the park\'s ground level (the sand floor is 0).');
L.push('- `A` and `B` are **half** extents: the park runs from -A to A along u and -B to B along v. A and B each from 8 to 400 m (a desert area is about 512 m across, so A and B about 256).');
L.push('- `face` (the rider\'s start, the exit message): **degrees counter-clockwise from +u**, so 0 looks east, 90 north, 180 west, 270 south.');
L.push('- `rot` (props): **degrees counter-clockwise seen from above**; at 0 a model\'s front (+z) faces north (+v). Ride blocks and the look stand at the nearest quarter turn (a warning says so when rot is not a multiple of 90).');
L.push('- The game\'s own rooms (src/data/parks) give their marks\' `face` in radians; marks are carried untouched, so a mark keeps whatever its author used. Only `opts.start.face` and the exit message are read by the loader, in degrees. (The level editor editor\'s current marks write face in radians, (r + 1) quarter turns; a start mark of kind spawn or start whose face is 2 pi or less is read as radians.)');
L.push('');
L.push('## 2. The room record');
L.push('```');
L.push('{ id, name, map, A, B, ops, mesh, gates, lines, sizes, style?, props?, marks?, area? }');
L.push('```');
L.push('| Field | What | Checked |');
L.push('|---|---|---|');
L.push('| `id` | a word; the game rides it as the place `custom` and reports `id` back | a word, else a warning |');
L.push('| `name` | shown as the place name | none |');
L.push('| `map` | the map whose palette the style words use (`desert`; any other map reads the desert palette with a warning; `test` reads as desert) | none |');
L.push('| `A`, `B` | half extents, metres, 8 to 400 | error when missing, NaN or outside |');
L.push('| `ops` | the shape, in order: `[kind, ...arguments]` (section 3). Later ops lie over earlier ones; the first is usually the sand floor `[\'flat\', -A, -B, A, B, 0, 8]` | every argument (section 8) |');
L.push('| `mesh` | look-only entries in the park frame, drawn by src/view/placeView.js: `{k:\'edge\'|\'cope\', a:[u,y,v], b}`, `{k:\'hand\', a, b, foot:[y0,y1]}`, `{k:\'wall\', u0,v0,u1,v1,y0,y1,face,arches}`, `{k:\'col\', u,v,y,h,broken}`, `{k:\'kit\', id,u,v,kr,y,s}`, `{k:\'palm\', u,v,y,s}`, `{k:\'urn\'|\'statue\'|\'brazier\'|\'obelisk\'|\'pier\', ...}`. An op `[\'$m\', {...}]` is moved to mesh | carried |');
L.push('| `gates` | `[{ side: \'-u\'|\'+u\'|\'-v\'|\'+v\', u, v, w }]`; the first gate is the default drop (4 m inside it, facing in) | side and numbers; outside the park is an error |');
L.push('| `lines` | `[{ name, text }]`, the park\'s named lines | carried |');
L.push('| `sizes` | the author\'s size notes (any object) | carried |');
L.push('| `style` | `{ <op index>: { surf, tint, trim } }` (section 5); an op may instead end with its own `{ surf, tint, trim }` object | unknown words are warnings |');
L.push('| `props` | models placed by id (section 4) | id, numbers, inside the park |');
L.push('| `marks` | `[{ k, u, v, y, ... }]` carried untouched (section 6) | kind known, u/v/y/r/face numbers, inside the park |');
L.push('| `area` | anything (the area\'s own data); carried to the place untouched | none |');
L.push('');
L.push('Also accepted and ignored by the loader: `role`, `by`, `forGame`, `forGameNote`, `forGameAt`, `editor` (the editor\'s own fields).');
L.push('');
L.push('## 3. Op kinds (from `list().parkOps`)');
L.push('Argument types: `u`/`v` a position inside the park (-A..A, -B..B), `y` a height (-30 to 60), `len` a length, `int` a whole number, `axis` 0 (along u) or 1 (along v), `dir` -1 or 1, `mat` a MAT number (' + Object.entries(MAT).map(([k, v]) => k + ' ' + v).join(', ') + '), `pt` [u, y, v], `uv` [u, v], `cs` [cos, sin] of an angle, `lobes` a list of [cu, cv, r] or [cu, cv, r, hu, hv], `list` numbers or lists of numbers, `opts` an object, `flag` 0/1/true/false, `rad` radians, `id` a model id.');
L.push('');
for (const o of parkOps()) { L.push('### `' + o.kind + '`: ' + o.note); L.push('`[\'' + o.kind + '\', ' + o.args.map(a => a.name + (a.optional ? '?' : '')).join(', ') + ']`'); L.push(''); for (const a of o.args) L.push('- ' + cell(argText(a))); L.push(''); }
L.push('Not in this loadPark yet (the editor greys them): ' + Object.entries(NOT_YET).map(([k, v]) => '`' + k + '` (' + v + ')').join('; ') + '. A record with one is refused with `op-kind`.');
L.push('');
L.push('## 4. Props');
L.push('```');
L.push('props: [{ id, u, v, y?, rot?, scale?, breaks? }]');
L.push('```');
L.push('- `id`: a model of `list().parkModels` (table below). `u`, `v`: where its foot centre stands. `y`: metres over the park ground; left out, it stands on whatever the park\'s ops make there. `rot`: section 1. `scale`: 0.25 to 4 (ride blocks scale with it; a model that rides its own shape rides at scale 1).');
L.push('- `breaks: { drop, score, regrow }`: kept only on a model with `breakable: true` (else dropped with a warning). Carried on the place; no break logic yet.');
L.push('- How a prop rides (src/sim/parkformat.js propOps): its ride blocks (model frame, metres, origin its foot centre, +z front) become ops:');
L.push('  - `top`, `top2`, `top3`, `box` [x0,z0,x1,z1,h]: a raised block to land on (`ledge` op, at least 1 m thick)');
L.push('  - `ledge`, `ledge2` [x0,z0,x1,z1,h]: a ledge with its grind line (`ledgeLine`, at least 0.5 m thick)');
L.push('  - `wall`, `wall2` [x0,z0,x1,z1,h]: a wall to ride (`wall`, at least 1 m thick)');
L.push('  - `bank` [x0,z0,x1,z1,h0,h1] or a list of them: a slope rising from h0 at z0 to h1 at z1 (`bank`, foot rounded)');
L.push('  - `roller` [x0,z0,x1,z1,h]: a rounded hump (`drift`, stone)');
L.push('  - `pool` [cx,cz,r,depth]: a small bowl dug at the prop\'s foot (`pool`)');
L.push('  - `rail` [[x,y,z], ...]: grind lines point to point (`rail`); a rail given in words as "ring at r R m, height H" becomes a `ringRail`');
L.push('  - `pyramid` [halfBase, h]: four bank faces meeting at a small top (`mound`, straight faces with a rounded foot; the top half size from its `top` block when it has one)');
L.push('  - `steps` [[half, h], ...]: stacked square blocks, lowest first (`ledge` each); a tier with half 0 (a curved tier) is not ridden yet (warning)');
L.push('  - a model with a ride height grid (`kinds: [\'shape\']`): rides its own shape (`kit` op)');
L.push('  - no ride blocks: the look only; a tall model with art (2.2 m or more, not an arch, grass or banner) is a round solid at its middle');
L.push('  - a danger tile (`danger` set): its look (a thin tinted tile) only; the hazard comes later');
L.push('  - a model without art baked into the game yet (`art: false`): its ride blocks are drawn as stone; with no ride blocks it is neither shown nor solid (warning)');
L.push('- Ride kinds the loader knows: ' + RIDE_KINDS.map(k => '`' + k + '`').join(', ') + '. Blocks given in words only (pp-camp-fire\'s seats, pp-arena-tiers\' curved tiers) are warned and not ridden.');
L.push('');
const M = parkModels(), cats = [...new Set(M.map(m => m.cat))];
L.push('### Models (from `list().parkModels`): ' + M.length + ' map 1 models, ' + M.filter(m => m.art).length + ' with art in the game');
L.push('Footprint w (x), d (z), h in metres. art: the baked model is in the game\'s assets. Each list is sorted by id.');
L.push('');
for (const c of cats) { L.push('#### ' + c + ' (' + M.filter(m => m.cat === c).length + ')'); L.push('| id | name | w x d x h | ride | breakable | danger | art |'); L.push('|---|---|---|---|---|---|---|');
  for (const m of M.filter(x => x.cat === c)) L.push('| `' + m.id + '` | ' + cell(m.name) + ' | ' + m.w + ' x ' + m.d + ' x ' + m.h + ' | ' + (m.kinds.join(', ') || '') + ' | ' + (m.breakable ? 'yes' : '') + ' | ' + (m.danger || '') + ' | ' + (m.art ? 'yes' : 'no') + ' |'); L.push(''); }
L.push('## 5. Style');
L.push('`{ surf, tint, trim }` per op: in `style` by op index, or as a trailing object on the op (inside a quarter\'s, bank\'s or mound\'s own options object too). Words are resolved per map (src/gen/world/parkstyle.js); the view paints the parts (src/view/placeView.js placePaint).');
L.push('- `surf`: ' + S.surf.map(k => '`' + k + '`').join(', ') + '. A MAT number works too. The four danger words lay the danger tile\'s look (material and colour), no hazard yet. Aliases: scarabs, ember-coals, lava.');
L.push('- `tint`: ' + S.tint.map(k => '`' + k + '`').join(', ') + '. Laid over the surface\'s own paint. Never violet (a warning, no tint).');
L.push('- `trim`: ' + S.trim.map(k => '`' + k + '`').join(', ') + '. Carried on the parts and their grind lines for the beat glow; not drawn yet.');
L.push('- Palettes: ' + 'desert. Any other map reads the desert palette with a warning. An unknown word keeps the piece\'s own look and gives a `style` warning.');
L.push('');
L.push('## 6. Marks');
L.push('Carried into the place untouched (no game logic yet) and shown in `__dsBench.state().park.marks`. Kinds (`list().parkMarks`):');
L.push('');
L.push(MARK_KINDS.map(k => '`' + k + '`').join(', ') + '.');
L.push('');
L.push('Checked: `k` is one of these, and `u`, `v`, `y`, `r`, `face` are numbers when given, `u`/`v` inside the park. Everything else (goal, prize, who, leash, set, ...) is passed through as it is. A mark of kind `start` or `spawn` is the default drop when the caller gives no start.');
L.push('');
L.push('## 7. Loading, sandbox, the messages');
L.push('### From a script');
L.push('```');
L.push('await __dsBench.loadPark(rec, { sandbox: true, start: { u, v, y, face }, mechanics: false })');
L.push('  -> { ok: true, faults, start: { u, v, face, from } } or { ok: false, faults }');
L.push('__dsBench.exitPark()            -> the exit message (also posted to the parent)');
L.push('__dsBench.validatePark(rec)     -> faults');
L.push('__dsBench.state().park          -> { id, name, map, A, B, sandbox, mechanics, start, faults, builds, place: \'custom\', marks, props, rider: { u, v, y, face } }');
L.push('```');
L.push('- The park becomes the place `custom` of a test world of its own (the test park\'s: level sand, the park in the middle). The run is rebuilt in place: no page load. Loading again while riding rebuilds in place and keeps the rider where it is (when it is still inside the new park) unless `start` is given.');
L.push('- `start`: where the rider drops, facing `face`. Left out (first load): a `start`/`spawn` mark, else the first gate (4 m inside, facing in), else the middle facing north. `y` is read from the ground there.');
L.push('- `sandbox` (default true): the test drop\'s run (no stage clock, no offers, no enemies), no summons, Special endless (the special=inf rule), every trick open (tricks have no locks; the bench\'s test profile opens everything). The HUD is the bare ride HUD.');
L.push('- `mechanics` (default false): carried in the run\'s options; marks have no logic yet either way.');
L.push('- Refused (`ok: false`) when the record has any fault of level `error`; the ride stays as it was.');
L.push('### From the level editor (the game in an iframe)');
L.push('- Open the game at `?test=custom` (implies go=1: no title, no menus; the loading card stands until the run is up; profile=test).');
L.push('- The game posts `{ type: \'ds-park-ready\', format: ' + FORMAT_V + ' }` to its parent once it listens. Messages sent earlier are kept and handled in order.');
L.push('- Parent to game: `{ type: \'ds-park\', park: <room record>, opts: { sandbox, start, mechanics } }`.');
L.push('- Game to parent: `{ type: \'ds-park-ok\', id, faults, start }` or `{ type: \'ds-park-error\', id, faults }` (posted to the sender\'s origin).');
L.push('### The way back');
L.push('- Hold **Select + RT** for 0.6 s (pad), or hold the **` key** (Backquote; Escape stays pause, Tab stays stats) for 0.6 s, or call `__dsBench.exitPark()`. One message per hold.');
L.push('- Game to parent: `{ type: \'ds-park-exit\', id, cam: { pos: { u, v, y }, target: { u, v, y }, fov }, rider: { u, v, y, face } }`, all in the park frame (target is 20 m along the camera\'s view; fov in degrees, vertical). The game releases the pointer lock and keeps running; the level editor shows its editor with that camera.');
L.push('- In a loaded park a Select tap alone (released within 0.5 s, RT not pressed) puts the rider back at the start; T does the same on keys. Select no longer opens the map there.');
L.push('');
L.push('## 8. Validator faults');
L.push('`validatePark(rec)` returns `[{ level, code, text, op?, prop?, mark?, gate?, at?: [u, v] }]`. `at` is where on the ground, when known. Errors refuse the park; warnings ride.');
L.push('');
L.push('| code | level | when |');
L.push('|---|---|---|');
for (const [c, l, w] of [['record', 'error', 'not an object; A or B missing, NaN or outside 8 to 400; ops not a list; mesh, gates, lines, props or marks not lists; over the limits (6000 ops, 2000 props, 2000 marks)'],
  ['op-kind', 'error', 'an op is not [kind, ...]; an unknown kind; sweep or roller (not in this loadPark yet). An op `$m` is a warning (moved to mesh)'],
  ['op-arg', 'error', 'a missing argument, NaN, not a number, out of its range, a bad axis/dir/MAT/flag/type, a bad point, lobe list or lip [cos, sin]; a quarter with no height and no radius. Extra arguments: a warning'],
  ['outside', 'error', 'a position argument, a point, a gate, a mark or a prop\'s footprint outside -A..A, -B..B. A built part that reaches past the edge (a pool round a point near it) is a warning: it is cut at the edge'],
  ['overlap', 'error', 'pieces crossed where the card cannot ride them, over 1 m2: a quarter through a quarter, stairs or a channel; a wall in a quarter, a bowl or a channel; a shape model in a quarter. (Stairs, a model or an island\'s quarters built into a bowl are designed that way and pass.)'],
  ['size', 'warn', 'a piece under the ride-size rules (sizeFaults with sizeRules at cruise ' + CRUISE + ' m/s: transition run ' + R.transRun + ' m, lip ' + R.lipWide + ' m wide, bowl span ' + R.bowlSpan + ' m and floor ' + R.bowlFloor + ' m, bank run ' + R.bankRun + ' m and width ' + R.bankWide + ' m, stairs run ' + R.stairRun + ' m, rail ' + R.rail + ' m), measured after the game\'s own ride rule has grown what it can'],
  ['model', 'error', 'a prop whose id is not in parkModels'], ['prop', 'error', 'a prop that is not an object, has no numeric u/v, a bad y/rot/scale, or scale outside 0.25 to 4. Warnings: ride blocks it cannot ride, a rot off the quarter turns, no art in the game, breaks on a model that does not break'],
  ['mark-kind', 'error', 'a mark with no k or an unknown kind'], ['mark-arg', 'error', 'a mark\'s u, v, y, r or face given and not a number'], ['gate', 'error', 'a gate that is not { side, u, v, w }'],
  ['style', 'warn', 'an unknown surf, tint or trim word, violet, a map with no palette'], ['start', 'error', '(loadPark) start not { u, v, face } in numbers, or outside the park'], ['crash', 'error', '(loadPark) anything that threw while loading; the text is the error']]) L.push('| `' + c + '` | ' + l + ' | ' + w + ' |');
L.push('');
L.push('## 9. Not done yet');
L.push('- The sweep op and the roller op (refused by name). Marks have no logic (boon zones, letters, bosses, gaps). Breaks, knock and the hazards are carried, not run. Trim is carried, not drawn.');
L.push('- Prop art: the models made on 1 Dec (pp-*) are not baked into the game\'s assets yet, so in the game their ride blocks show as plain stone and props without ride blocks are not shown.');
writeFileSync(out, L.join('\n') + '\n'); console.log('wrote ' + out + ' (' + L.length + ' lines)');
