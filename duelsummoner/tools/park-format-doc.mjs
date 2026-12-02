// Writes the park format notes (the room record, every op kind with its arguments, props, marks, style, sandbox, the postMessage protocol, the exit message and the validator's faults).
// The op, model, style and mark tables are made from the same lists __dsBench.list() gives (src/sim/parkformat.js), so the notes match the code.
//   node tools/park-format-doc.mjs <out.md>
import { writeFileSync } from 'node:fs';
import { parkOps, parkModels, parkStyle, MARK_KINDS, FORMAT_V, RIDE_KINDS, NOT_YET, MESH_KINDS } from '../src/sim/parkformat.js';
import { propLooks } from '../src/gen/world/parkstyle.js';
const PROP_LOOKS = propLooks();
import { sizeRules, CRUISE, MAT } from '../src/gen/world/places.js';
import { execSync } from 'node:child_process';
import { EDITOR_LIQUIDS } from '../src/gen/world/liquids.js';
import { SIGNS, GOALS, PICKUPS, LINES, PARKOBJ } from '../src/data/parkobj.js';
import { lineNumbers } from '../src/sim/ridearcs.js';

const out = process.argv[2]; if (!out) { console.error('usage: node tools/park-format-doc.mjs <out.md>'); process.exit(1); }
let head = '', branch = ''; try { const cwd = new URL('..', import.meta.url).pathname; head = execSync('git rev-parse --short HEAD', { cwd }).toString().trim(); branch = execSync('git rev-parse --abbrev-ref HEAD', { cwd }).toString().trim(); } catch (e) { head = head || '?'; branch = branch || '?'; }
const S = parkStyle('desert'), R0 = sizeRules(CRUISE), R = Object.fromEntries(Object.entries(R0).map(([k, v]) => [k, typeof v === 'number' ? Math.round(v * 100) / 100 : v])), cell = v => String(v === undefined ? '' : v).replace(/\|/g, '/');
const argText = a => { let t = '`' + a.name + '`'; const bits = [a.type + (a.unit ? ' (' + a.unit + ')' : '')]; if (a.range) bits.push(a.range); if (a.min !== undefined || a.max !== undefined) bits.push((a.min !== undefined ? a.min : '') + ' to ' + (a.max !== undefined ? a.max : '')); if (a.of && !Array.isArray(a.of)) bits.push('MAT number'); else if (a.of) bits.push(a.of.join(' or ')); if (a.def !== undefined) bits.push('default ' + JSON.stringify(a.def)); if (a.optional) bits.push('optional'); if (a.note) bits.push(a.note); if (a.keys) bits.push('keys: ' + Object.entries(a.keys).map(([k, v]) => k + ' = ' + v).join('; ')); return t + ': ' + bits.join(', '); };
const L = [];
L.push('# Park format (builder, 1 Dec 2026). Dev only: the Level builder\'s "Ride it"');
L.push('');
L.push('Made by `node tools/park-format-doc.mjs` from the game\'s own lists (`__dsBench.list()`: parkOps, parkModels, parkStyle, parkMarks) at game commit ' + head + ' (branch ' + branch + '). Format version ' + FORMAT_V + '. Code: `src/sim/parkformat.js` (format, checks, props), `src/sim/parkload.js` (loading into the run), `src/core/bench.js` (loadPark, exitPark, the messages), `src/gen/world/parkstyle.js` (style words).');
L.push('');
L.push('Everything here is behind the dev gate (src/core/devgate.js): in a player build `test=custom` opens nothing and `window.__dsBench` does not exist (test/no-dev-in-player.test.js).');
L.push('');
L.push('## 1. Units and frame');
L.push('- Metres, in the park\'s own frame: **u east, v north**, the park\'s middle at u 0, v 0. Heights (`y`) are metres over the park\'s ground level (the sand floor is 0).');
L.push('- `A` and `B` are **half** extents: the park runs from -A to A along u and -B to B along v. A and B each from 8 to 400 m (a desert area is a 512 m square, A and B 256; its record reaches out, to a multiple of 8 m, so the places on its edge are whole).');
L.push('- `face` (the rider\'s start, the exit message): **degrees counter-clockwise from +u**, so 0 looks east, 90 north, 180 west, 270 south.');
L.push('- `rot` (props): **degrees counter-clockwise seen from above**; at 0 a model\'s front (+z) faces north (+v). A prop that rides (ride blocks, its own shape, a danger tile) stands at the nearest quarter turn (a warning says so when rot is not a multiple of 90); scenery with nothing to ride stands at its own angle.');
L.push('- Mark `face` is **degrees** too, any angle (the level editor writes `((r & 3) * 90 + 90 + fine turn) % 360`): a `start` or `spawn` mark\'s face is read in degrees always, 3 is 3 degrees. The game\'s own rooms (src/data/parks) keep radians in their marks for the game\'s own logic; an area record (src/gen/world/areas.js) turns its places\' marks into degrees.');
L.push('');
L.push('## 2. The room record');
L.push('```');
L.push('{ id, name, map, A, B, ops, mesh, gates, lines, sizes, style?, props?, marks?, area?, ground?, liquids?, liquidGrid?, places?, y0?, secs? }');
L.push('```');
L.push('| Field | What | Checked |');
L.push('|---|---|---|');
L.push('| `id` | a word; the game rides it as the place `custom` and reports `id` back | a word, else a warning |');
L.push('| `name` | shown as the place name | none |');
L.push('| `secs` | seconds: a timed park (section 6.1); its clock runs from the way in | a positive number, else a warning `park-secs` |');
L.push('| `map` | the map whose palette the style words use (`desert`; any other map reads the desert palette with a warning; `test` reads as desert) | none |');
L.push('| `A`, `B` | half extents, metres, 8 to 400 | error when missing, NaN or outside |');
L.push('| `ops` | the shape, in order: `[kind, ...arguments]` (section 3). Later ops lie over earlier ones; the first is usually the sand floor `[\'flat\', -A, -B, A, B, 0, 8]` | every argument (section 8) |');
L.push('| `mesh` | look-only entries in the park frame, drawn by src/view/placeView.js: `{k:\'edge\'|\'cope\', a:[u,y,v], b}`, `{k:\'hand\', a, b, foot:[y0,y1]}`, `{k:\'wall\', u0,v0,u1,v1,y0,y1,face,arches}`, `{k:\'col\', u,v,y,h,broken}`, `{k:\'kit\', id,u,v,kr,y,s,rot,look,col,trim}`, `{k:\'palm\', u,v,y,s}`, `{k:\'urn\'|\'statue\'|\'brazier\'|\'obelisk\'|\'pier\', ...}`. An op `[\'$m\', {...}]` is moved to mesh | each entry checked for the fields the view reads (kinds: ' + MESH_KINDS.map(k => '`' + k + '`').join(', ') + '): not an object, no `k`, a field missing or not a number, a point not [u, y, v], a position outside the park are `mesh` errors; an unknown kind is a warning (not drawn). A `kit` look may carry `rot` (degrees, any angle) and `s` (scale) |');
L.push('| `gates` | `[{ side: \'-u\'|\'+u\'|\'-v\'|\'+v\', u, v, w }]`; the first gate is the default drop (4 m inside it, facing in) | side and numbers; outside the park is an error |');
L.push('| `lines` | `[{ name, text }]`, the park\'s named lines | carried |');
L.push('| `sizes` | the author\'s size notes (any object) | carried |');
L.push('| `style` | `{ <op index>: { mat, col, trim } }` (section 5; the old `{ surf, tint, trim }` is read for ever); an op may instead end with its own style object | unknown words are warnings |');
L.push('| `palette`, `look`, `paletteData` | `palette`: the id of a built-in palette (default: the map\'s, `open-desert` for the desert); `look`: a look of that palette laid over the whole map (a name of `parkStyle().look`), or absent; `paletteData`: a whole palette object (src/data/palettes/desert.js documents its shape) for this load only: used when valid, never saved, and a `palette` warning with the built-in one used when not. A palette changes colours only, never how a piece rides | unknown palette or look, an invalid paletteData: `palette` warnings |');
L.push('| `props` | models placed by id (section 4) | id, numbers, inside the park |');
L.push('| `marks` | `[{ k, u, v, y, ... }]` carried untouched (section 6) | kind known, u/v/y/r/face numbers, inside the park |');
L.push('| `area` | anything (the area\'s own data); carried to the place untouched | none |');
L.push('| `ground` | `{ step, nu, nv, h }`: the terrain brush\'s height grid, metres **over the park ground** (not world heights), from the south-west corner (-A, -B), `h[j * nu + i]` at (-A + i * step, -B + j * step), bilinear between points (the editor\'s E.dh). The editor\'s grid: step 4 when A or B is over 160 m, else 2; nu = round(2A / step) + 1. The game lays it as the park\'s floor: it takes the place of the first op when that is the floor over the whole park (its height and surface), else lies under op 0; any later op lies over it, so the ground never shows under a placed piece | every height a number from -60 to 150 and nu x nv of them (error); a grid that is not the editor\'s own size or reaches past the park, u0/v0 off the corner, a cell steeper than 60 degrees (warnings) |');
L.push('| `liquids`, `liquidGrid` | the liquid brush, **looks only** (no damage, no slowdown): `[{ k, level, cells: [[i, j, run], ...] }]` on `{ step, nu, nv }`. k: ' + EDITOR_LIQUIDS.map(k => '`' + k + '`').join(', ') + '. Point (i, j) is (-A + i * step, -B + j * step), the ground brush\'s grid from the south-west corner; `[i, j, run]` paints points i to i + run - 1 of row j (the editor\'s run-length rows). `level`: metres over the park ground. Each point stands for the square of side step round it; the game draws a flat surface at the level in 0.5 m blocks over those squares, only where the ground under a block is below the level (a dug hollow fills by itself), one merged mesh per park (src/gen/world/liquids.js, src/view/liquidView.js) | `liquid` errors: a liquid not an object, level not a number from -60 to 150, cells not a list of whole-number [i, j, run], liquidGrid not { step, nu, nv }, over 400000 cells. Warnings: an unknown kind (not drawn), runs past the grid (cut), no liquidGrid (the editor\'s grid for the park is used) |');
L.push('| `places` | an area record\'s index of the places laid into its ops: `{ id, name, kind, u, v, y, A, B, ref, opRange: [first, end) }` | a place that still carries its own `ops` (an area file from before this) is a `not-yet` warning: those ops are not ridden |');
L.push('| `y0`, `square`, `cx`, `cz`, `edges` | an area record\'s world height of its ground level 0, its 512 m square, its centre in world metres, its neighbours | carried, not read |');
L.push('');
L.push('Also accepted and ignored by the loader: `role`, `by`, `forGame`, `forGameNote`, `forGameAt`, `editor` (the editor\'s own fields), `note`, `face`, `v`.');
L.push('');
L.push('## 3. Op kinds (from `list().parkOps`)');
L.push('Argument types: `u`/`v` a position inside the park (-A..A, -B..B), `y` a height (-30 to 60), `len` a length, `int` a whole number, `axis` 0 (along u) or 1 (along v), `dir` -1 or 1, `mat` a MAT number (' + Object.entries(MAT).map(([k, v]) => k + ' ' + v).join(', ') + '), `pt` [u, y, v], `uv` [u, v], `cs` [cos, sin] of an angle, `lobes` a list of [cu, cv, r] or [cu, cv, r, hu, hv], `list` numbers or lists of numbers, `opts` an object, `flag` 0/1/true/false, `rad` radians, `deg` degrees (counter-clockwise from +u), `path` a list of points [u, v], [u, v, h], [u, v, h, r] or { u, v, h, r }, `type` one word of a set, `id` a model id.');
L.push('');
for (const o of parkOps()) { L.push('### `' + o.kind + '`: ' + o.note); L.push('`[\'' + o.kind + '\', ' + o.args.map(a => a.name + (a.optional ? '?' : '')).join(', ') + ']`'); L.push(''); for (const a of o.args) L.push('- ' + cell(argText(a))); L.push(''); }
if (Object.keys(NOT_YET).length) L.push('Not in this loadPark yet (the editor greys them): ' + Object.entries(NOT_YET).map(([k, v]) => '`' + k + '` (' + v + ')').join('; ') + '. A record with one is refused with `op-kind`.');
L.push('### The sweep, in more words');
L.push('- `pts` is the **coping line**. The wall faces `side`: `inner` is the inside of a closed loop (or of an open path\'s overall bend), `outer` the other side, `left`/`right` as drawn (start to end). The deck lies behind the coping at the lip height, `deck` metres wide.');
L.push('- Every point of the wall is the quarter\'s own arc (the same profile as `quarter` in the sim and the view) at its distance from the coping curve: a loop has **no seam** (its pieces are one cycle, heights wrap round, the coping is one grind line), and the coping is one curve: each corner is rounded by a fillet.');
L.push('- Corners: a point\'s `r` (else `o.r`, else the run + 2 m where the floor is the inside of the bend, 2 m where it is the outside) is **raised to the run + 1 m where the floor is the inside of the bend**, so the foot of the wall is a curve and the floor never creases (a `sweep` warning says so when an `r` given was raised). A fillet\'s tangent never reaches past half of the shorter side beside it; when that keeps a fillet under the run, a `sweep` warning names the corner (the floor creases there).');
L.push('- Open ends within 2 m of each other are welded into one point (their middle) and the path becomes a closed loop (a `sweep` warning). A path that doubles straight back on itself is an `op-arg` error. Walls that meet across their own floor (a loop too small for its run) are a `sweep` warning.');
L.push('- Heights: `H` everywhere, or each point\'s own `h`, straight between points along the path. With `R` the arc radius is fixed and the lip angle follows from the height (a height over R is cut to R: a 90 degree lip); with `R` 0 the radius follows from the height and `lip`.');
L.push('- Riding: as a quarter built with `arc` (the default `o.arc` 1): ridden along its arc, a vert line on every piece of the coping (the vert lock and the lip rules: the crouch held goes up and back in; only the stick forward with it airs out), the coping a grind line all the way along.');
L.push('- `o.wall`: an invisible wall over the coping, from 0.35 to 1.2 m behind it, `true` 30 m high (or a height, 1 to 60 m). The sim only (the view draws nothing): a rider airing out or thrown at it is turned back in off it (60% of the speed kept, no crash, no wall ride); the coping still grinds. For a sky arena ringed by pipes.');
L.push('### The path pieces: one sweep, eight profiles (o.profile)');
L.push('Every piece the level builder draws along a path is a `sweep` op with `o.profile`, so all of them share the path (points, per-point `h` and `r`), the weld (open ends within 2 m join into one loop) and the corner rule (fillets never past half the shorter side). A point\'s `h` is the lip, crest or top height there, straight between points (so a quarter, bank, kicker, ledge, wall or rail runs high to low or low to high).');
L.push('');
L.push('| profile | the path is | cross-section | default proportions | grind lines | rides as |');
L.push('|---|---|---|---|---|---|');
for (const r of [
  ['quarter', 'the coping', 'the quarter\'s arc to its lip on the `side` it faces, `deck` behind', 'R from H and the 62 degree lip; deck 3 m', 'coping along the whole lip', 'a quarter pipe ridden along its arc (vert lines on every coping piece)'],
  ['kicker', 'the lip', 'one arc from the floor up to a 32 degree launch lip on the facing side; nothing behind (`deck` 0) unless `deck` is given', 'H 2.4 m: 8.4 m run (as the world\'s 9 m kickers); `R` and `lip` as the quarter\'s', '`o.cope`: a ledge line along the lip', 'ground; the climb is carried to the lip itself and thrown off it (the trick Kicker), never a crest short of it'],
  ['bank', 'the crest', 'a slope from the floor up to the crest on the facing side (`o.ease` as a bank: 1 rounds foot and crest, 2 the foot only, 0 straight), `deck` metres of deck behind at the crest height', 'run 2.2 H + 0.7 m (0.9 m over 2.7 m to 4.5 m over 10.6 m: the game\'s own banks); deck 3 m', '`o.cope`: a ledge line along the crest (a bank to ledge)', 'ground (a crest taken fast pops a little, as any bank)'],
  ['funbox', 'the outline of its top (closed)', 'one level deck inside at H, a bank down every side outward (the `bank` slope, `o.run`, `o.ease`); `side` is always outer', 'as the bank', '`o.cope`: a ledge line round the crest', 'ground; up any side, across the deck, off the far side'],
  ['ledge', 'its middle', 'a block `o.wide` across (centred), its top at H', 'wide 1 m (the game\'s ledges are 1 to 2 m)', 'a ledge line down the middle of its top, with the gold edge', 'a ledge: floated onto up to 1.4 m, ground along its line'],
  ['wall', 'its middle', 'a solid band `o.wide` across, H high (drawn by the block columns, the sim\'s solid ground)', 'wide 1 m', 'none', 'a wall: a wall ride along it in the air at speed, a wallie off it head-on, never through it'],
  ['stairs', 'its middle', 'steps `o.wide` across climbing along the path: from the first point (its h, else y0) to the last (its h, else H); a point with no h lies on the climb between its neighbours. Cut into whole steps of about `o.rise`', 'wide 6 m, rise 0.3 m', 'a handrail 0.9 m over the nosings at each `o.rails` offset across (default [0])', 'a ramp along the nosings (as the stairs op); the view draws the steps'],
  ['rail', 'the rail', 'no ground: a standing rail H over y0, posts about every 2.4 m', 'H 0.9 m (low 0.6, high 1.5)', 'a rail line along its whole length', 'a rail ground round its bends']]) L.push('| `' + r[0] + '` | ' + r.slice(1).join(' | ') + ' |');
L.push('');
L.push('- Corners of a ledge, wall or stairs are rounded to at least half the width and 0.25 m (by default half the width and 1 m), so the inside edge of the band never crosses itself; a point\'s `r` under that is raised (a `sweep` warning), a corner whose sides are too short for it is a `sweep` warning (its inside edge creases there).');
L.push('- Refused (`op-arg`): an unknown `o.profile`; a funbox whose outline is open (its ends more than 2 m apart); stairs drawn as a closed loop; `o.run`, `o.rise`, `o.wide`, `o.ease`, `o.cope` or `o.rails` of the wrong kind or range.');
L.push('- Said (`sweep` warnings): a span under 0.5 m between two points; a rail or ledge path under 3 m, a bank or kicker under 2 m, stairs under 1.5 m; stairs with treads under 0.25 m or steeper than 40 degrees, or no climb; a rail over 3 m or a ledge over 1.4 m high; a funbox point\'s own h (its top is level); a key meant for another profile (`R`, `lip`, `o.wall`, `o.arc`, `side`, `o.run` ...: not used).');
L.push('- Sizes (`size`): a path bank or funbox is measured as a bank (its run, its length as its width), path stairs as stairs (the path\'s length as the run); path rails and ledges as rails. A path kicker is listed, not measured (a launcher is short by design).');
L.push('- Example: `[\'sweep\', [[-20, 0, 3.6], [0, 6], [20, 0, 1.2]], 0, 0, 2.4, 0, null, 3, \'right\', { profile: \'bank\' }]` a bank 3.6 m high at its west end to 1.2 m at its east end; `[\'sweep\', [[0, -30], [0, -10], [15, 5]], 0, 0, 2.4, 0, null, 0, \'inner\', { profile: \'stairs\', wide: 6, rails: [-2.5, 2.5] }]` a curved flight up to 2.4 m with two handrails; `[\'sweep\', [[-8, -6], [8, -6], [10, 6], [-10, 6]], 1, 0, 1.5, 0, null, 0, \'outer\', { profile: \'funbox\' }]` a funbox.');
L.push('### The roller, in more words');
L.push('- `n` humps from (`u`, `v`) along `face`, each `run` long and `H` high, `gap` of flat floor between, `wide` across. Each hump is one wave (H (1 - cos(2 pi x / run)) / 2): zero slope at its feet, so humps meet with no seam and the bend is continuous where they meet. Its two sides are rounded down over `o.taper` m. It only ever raises the ground (like `drift`).');
L.push('');
L.push('## 4. Props');
L.push('```');
L.push('props: [{ id, u, v, y?, rot?, scale? (or s), breaks?, look?, col? (or tint), trim?, on? }]');
L.push('```');
L.push('- `id`: a model of `list().parkModels` (table below). `u`, `v`: where its foot centre stands. `y`: metres over the park ground; left out, it stands on whatever the park\'s ops make there. `rot`: section 1. `scale`: 0.25 to 4 (ride blocks scale with it; a model that rides its own shape rides at scale 1).');
L.push('- `s` is the level editor\'s name for `scale` and reads the same (0.25 to 4; `scale` wins when both are given). A model that rides its own shape is drawn once, at its scale (the `kit` op\'s own `s`).');
L.push('- `rot`: scenery with nothing to ride (no ride blocks, no shape, no danger) stands at its own angle; a prop that rides stands at the nearest quarter turn (warning). `look`, `col` and `trim` are drawn on the prop\'s baked model (src/view/looks.js), as the editor draws them: `look` is a look of the map\'s palette (' + PROP_LOOKS.map(k => '`' + k + '`').join(', ') + '; it sets the model\'s colour roles, src/data/modelRoles.gen.js; `base` is the model as made) or a model id (a `-lookN` shape look: that model is drawn and ridden instead); `col` (the old key `tint` is read too: ' + S.col.map(k => '`' + k + '`').join(', ') + ') multiplies the model by the col colour taken 35% toward white; `trim` sets its trim role. An unknown look, col or trim word is a `prop` warning and draws the model as made; a model that rides its own shape (`kinds: shape`) is drawn as made. An editor pin (`pin-*`, editorOnly) is dropped with a `prop` warning: never placed, drawn or listed in a player build. `on` is carried.');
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
L.push('  - a danger tile (`danger` set): its look only (a thin tinted tile; with no baked art its surface is drawn in its liquid\'s look with a red edge: quicksand, embers as lava, tar, scarab nest); its tag is carried (`__dsBench.state().park.dangers`); the hazard comes later');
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
L.push('`{ mat, col, trim }` per op (the old `{ surf, tint, trim }` is read for ever, and when both are given the new keys win): in `style` by op index, or as a trailing object on the op (inside a quarter\'s, bank\'s or mound\'s own options object too). Words are resolved per map (src/gen/world/parkstyle.js); the view paints the parts (src/view/placeView.js placePaint).');
L.push('- `mat`: ' + S.mat.map(k => '`' + k + '`').join(', ') + ', or null (as built). The four danger words lay the danger tile\'s look (material and colour), no hazard yet. Aliases: scarabs, ember-coals, lava. The old `surf` takes the MAT names of places.js (' + S.surf.join(', ') + ') or a MAT number.');
L.push('- `col` (old: `tint`): ' + S.col.map(k => '`' + k + '`').join(', ') + '. Laid over the surface\'s own paint, and over a mesh piece\'s colours. Never violet (a warning, no col).');
L.push('- `trim`: ' + S.trim.map(k => '`' + k + '`').join(', ') + '. Drawn on the piece\'s coping, grind edge and rails (off keeps the gold and iron); carried on the parts and their grind lines for the beat glow.');
L.push('- Palettes: ' + 'desert. Any other map reads the desert palette with a warning. An unknown word keeps the piece\'s own look and gives a `style` warning.');
L.push('');
L.push('## 6. Marks');
L.push('Carried into the place and shown in `__dsBench.state().park.marks`. The `objective`, `pickup`, `boon` and `gap` marks are run in the game (section 6.1); the rest are carried with no logic yet. Kinds (`list().parkMarks`):');
L.push('');
L.push(MARK_KINDS.map(k => '`' + k + '`').join(', ') + '.');
L.push('');
L.push('Checked: `k` is one of these (`trader` is the editor\'s mark for an npc model), and `u`, `v`, `y`, `r`, `face` are numbers when given, `u`/`v` inside the park. `face` is degrees. Everything else (goal, prize, who, leash, set, ...) is passed through as it is. A mark of kind `start` or `spawn` is the default drop when the caller gives no start.');
L.push('');
L.push('### 6.1 Objectives and pickups (DECIDED 2 Dec, park-design/park-objectives-pickups-1202.md)');
L.push('Read 1 to 1 from the marks by `src/sim/parkobjformat.js` and run by `src/sim/parkobj.js` in every run and test drop; a park loaded with `loadPark` counts them only with `mechanics: true` (sandbox alone draws them, nothing counts). Every fault here is a **warning**: the bad mark is left out and the park still rides.');
L.push('```');
L.push("{ k: 'objective', id, u, v, r, sign, goal: { kind, n, gap? }, reset? }");
L.push("{ k: 'pickup', id, u, v, y, item, rel, line?, face? }");
L.push("{ k: 'gap', id, name, a: [u, v, y], b: [u, v, y] }     (y: the top the gap's ends sit on, as the level builder writes it)");
L.push("{ k: 'boon', u, v, r, goal: { t, n } }      (the old Boon zone: read as an objective of sign boon)");
L.push('```');
L.push('- `r`: the zone\'s radius in metres (under 2 is read as 2); **0 is the whole park**. A zone counts only what happens inside it. `reset: false` keeps its progress when the rider leaves (default: progress starts again).');
L.push('- One of each sign per park, at most **' + PARKOBJ.maxBeacons + '** objectives (four beacons) per park. Each zone fires once: its reward, then it stays done for the run.');
L.push('- `goal.gap`: the `id` or `name` of a gap mark; left out, the gap mark nearest the zone. The gap counts when the rider flies from a past b (or back) within 4 m of the line and lands clean.');
L.push('- `y` (pickup): metres over the top of the piece `rel` names, or over the park\'s floor when `rel` is null. The piece\'s top is its own `y` plus its height `p.H`, read from the record\'s `editor.pieces` (a piece stacked on a deck has y = the deck\'s top); a piece with no H (a pipe, a bowl), or a record with no editor pieces: the highest ground or rail within 1.5 m (never under the piece\'s own y); 1.2 m (the rider\'s middle on the ground) when left out. A pickup is centred on its middle. `line`: the ride line it was snapped to (' + LINES.join(', ') + '). `face`: a hoop\'s facing in degrees (none: square to the ride line nearest it).');
L.push('- `secs` on the record (seconds) makes a **timed park**: the clock runs from the way in; an Hourglass adds ' + PARKOBJ.hourglass + ' s; at zero, or on leaving uncleared, the visit\'s tokens, hourglasses and unfinished zones start again.');
L.push('');
L.push('| sign | name | gives | best goals |');
L.push('|---|---|---|---|');
for (const [k, S1] of Object.entries(SIGNS)) L.push('| `' + k + '` | ' + S1.name + ' | ' + cell(S1.gives) + ' | ' + S1.best.join(', ') + ' |');
L.push('');
L.push('| goal kind | n (starting) | counts | needs inside the ring |');
L.push('|---|---|---|---|');
for (const [k, G] of Object.entries(GOALS)) L.push('| `' + k + '` | ' + G.n + ' ' + G.unit + ' | ' + cell(G.text.replace('{n}', 'n').replace('{gap}', 'the named gap')) + ' | ' + (G.needs.length ? G.needs.join(', ') : 'nothing') + ' |');
L.push('');
L.push('| item | name | what it does |');
L.push('|---|---|---|');
for (const [k, I] of Object.entries(PICKUPS)) L.push('| `' + k + '` | ' + I.name + ' | ' + cell(I.text) + ' |');
L.push('');
L.push('A pickup is taken when the rider\'s middle passes within ' + PARKOBJ.catch + ' m of its middle; a hoop when the rider crosses its plane within ' + PARKOBJ.hoopR + ' m of its centre. Hoops taken within ' + PARKOBJ.hoopChain + ' s of each other chain: Flow XP ' + PARKOBJ.hoopXp + ' times the chain (up to ' + PARKOBJ.hoopCap + '). The last token clears the park (a park with no tokens is cleared when every zone has fired). Coins pay through the same purse as dropped gold.');
L.push('');
L.push('### 6.2 Ride arcs and the reach check (`src/sim/ridearcs.js`)');
{ const N = lineNumbers(); L.push('The lines a rider takes through the air, from the ride sim\'s own numbers, so the editor can snap a pickup onto a line and badge whether it can be taken. Lines: ' + LINES.map(k => '**' + k + '** ' + N.speed[k] + ' m/s, off a lip ' + (Math.round(N.lipVy[k] * 100) / 100) + ' m/s up (its top ' + (Math.round(N.lipVy[k] * N.lipVy[k] / (2 * N.g) * 10) / 10) + ' m over the coping)').join('; ') + '.'); }
L.push('```');
L.push('__dsBench.rideArcs(x, o)        x: a park record, one op, a piece { ops }, a prop { id, u, v } or a gap mark (none: the park loaded here)');
L.push("  -> [{ line: 'cruise' | 'fast' | 'vert', kind: 'lip' | 'kicker' | 'rail' | 'gap', at: [u, v], pts: [[u, y, v], ...], top?, apex? }]");
L.push('__dsBench.reachCheck(pt, x, o)  pt [u, y, v] a pickup\'s middle; x the arcs, or what rideArcs takes; o { catch, line, ground }');
L.push("  -> { pass, d, miss, line, kind, at }");
L.push('```');
L.push('- Every point is the rider\'s **middle** (the card plus 1.2 m), in the park frame, y over the park\'s ground. lip: each pipe, bowl, channel wall and swept quarter gives a straight-up column per line (the launch lock); kicker: the throw off a swept kicker at cruise and fast; rail: the grind line (cruise; a path rail\'s pieces and joined rails are one line, per-point heights kept) and the hop off each end (fast; a closed loop has none); every arc starts from the built heights, so a piece stacked on a deck flies from its own y and lands on the deck; gap: the throw from a that lands on b at cruise and fast (left out when the card cannot make it). Banks and crests have no arcs.');
L.push('- `reachCheck` passes when the nearest arc comes within `o.catch` (' + PARKOBJ.catch + ' m) of the point; `miss` is how far past the catch it is. `o.line` keeps one line; `o.ground` (the floor\'s height under the point) adds the rolling line 1.2 m over the floor.');
L.push('');
L.push('## 7. Loading, sandbox, the messages');
L.push('### From a script');
L.push('```');
L.push('await __dsBench.loadPark(rec, { sandbox: true, start: { u, v, y, face }, mechanics: false, time: \'morning\' })');
L.push('  -> { ok: true, faults, start: { u, v, face, from } } or { ok: false, faults }');
L.push('__dsBench.exitPark()            -> the exit message (also posted to the parent)');
L.push('__dsBench.validatePark(rec)     -> faults');
L.push('__dsBench.state().park          -> { id, name, map, A, B, sandbox, mechanics, start, faults, builds, place: \'custom\', marks, props, dangers: [{ id, danger, u, v, prop }], liquids: [{ k, level, runs, cells }], rider: { u, v, y, face } }');
L.push('```');
L.push('- The park becomes the place `custom` of a test world of its own (the test park\'s: level sand, the park in the middle). The run is rebuilt in place: no page load. Loading again while riding rebuilds in place and keeps the rider where it is (when it is still inside the new park) unless `start` is given.');
L.push('- `start`: where the rider drops, facing `face`. Left out (first load): a `start`/`spawn` mark, else the first gate (4 m inside, facing in), else the middle facing north. `y` is read from the ground there.');
L.push('- `time`: `morning` (the default), `evening` or `night`, the light the park is ridden in; the address word time= is used when the call gives none.');
L.push('- `sandbox` (default true): the test drop\'s run (no stage clock, no offers, no enemies), no summons, Special endless (the special=inf rule), every trick open (tricks have no locks; the bench\'s test profile opens everything). The HUD is the bare ride HUD.');
L.push('- `mechanics` (default false): carried in the run\'s options. With it on, a park\'s objective zones and pickups count (section 6.1); with it off they are drawn and nothing counts. The other marks have no logic yet either way.');
L.push('- Refused (`ok: false`) when the record has any fault of level `error`; the ride stays as it was.');
L.push('### From the level editor (the game in an iframe)');
L.push('- Open the game at `?test=custom` (implies go=1: no title, no menus; the loading card stands until the run is up; profile=test).');
L.push('- The game posts `{ type: \'ds-park-ready\', format: ' + FORMAT_V + ' }` to its parent once it listens. Messages sent earlier are kept and handled in order.');
L.push('- Parent to game: `{ type: \'ds-park\', park: <room record>, opts: { sandbox, start, mechanics } }`.');
L.push('- Game to parent: `{ type: \'ds-park-ok\', id, faults, start }` or `{ type: \'ds-park-error\', id, faults }` (posted to the sender\'s origin).');
L.push('- Only the parent frame may load a park: a `ds-park` from any other window (a sibling frame, an opener, a popup) is refused with a console warning and gets no answer; when the page knows its parent\'s origin (location.ancestorOrigins, else the referrer) the message must come from that origin too, and ds-park-ready and ds-park-exit are posted to it (else to *).');
L.push('- A load while the game is paused (back from the editor: the exit hold lets the pointer go, which pauses) resumes the ride. Sandbox turns endless Special on; a load with `sandbox: false` puts it back to the build\'s own rule.');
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
for (const [c, l, w] of [['record', 'error', 'not an object; A or B missing, NaN or outside 8 to 400; ops not a list; mesh, gates, lines, props, marks, liquids or places not lists; over the limits (6000 ops, 2000 props, 2000 marks, 20000 mesh entries)'],
  ['op-kind', 'error', 'an op is not [kind, ...]; an unknown kind. An op `$m` is a warning (moved to mesh)'],
  ['op-arg', 'error', 'a missing argument, NaN, not a number, out of its range, a bad axis/dir/MAT/flag/type, a bad point, lobe list, path or lip [cos, sin]; a quarter with no height and no radius; a sweep loop of under 3 points, a path doubling back, a bad o.wall, o.arc, o.r or o.mat; an unknown o.profile, an open funbox, closed stairs, a bad o.run, o.rise, o.wide, o.ease, o.cope or o.rails. Extra arguments: a warning'],
  ['sweep', 'warn', 'what the sweep changes to ride: its ends welded into a loop, a corner radius raised over the run, a corner too tight for its run (the floor creases there), walls meeting across its floor, R given with lip (lip not used), a height over R (cut); for the path pieces a band corner raised or too tight, a span under 0.5 m, a path too short for its piece, steep or flat stairs, a rail or ledge too high, a key for another profile (the path pieces, section 3)'],
  ['outside', 'error', 'a position argument, a point, a gate, a mark or a prop\'s footprint outside -A..A, -B..B. A built part that reaches past the edge (a pool round a point near it) is a warning: it is cut at the edge'],
  ['overlap', 'error', 'pieces crossed where the card cannot ride them, over 1 m2: a quarter or a sweep\'s wall through a quarter, a sweep, stairs or a channel; a wall in a quarter, a sweep, a bowl or a channel; a shape model in a quarter or a sweep. (Stairs, a model or an island\'s quarters built into a bowl are designed that way and pass.)'],
  ['size', 'warn', 'a piece under the ride-size rules (sizeFaults with sizeRules at cruise ' + CRUISE + ' m/s: transition run ' + R.transRun + ' m, lip ' + R.lipWide + ' m wide, bowl span ' + R.bowlSpan + ' m and floor ' + R.bowlFloor + ' m, bank run ' + R.bankRun + ' m and width ' + R.bankWide + ' m, stairs run ' + R.stairRun + ' m, rail ' + R.rail + ' m), measured after the game\'s own ride rule has grown what it can'],
  ['model', 'error', 'a prop whose id is not in parkModels'], ['prop', 'error', 'a prop that is not an object, has no numeric u/v, a bad y/rot/scale/s, or scale or s outside 0.25 to 4. Warnings: ride blocks it cannot ride, a rot off the quarter turns on a prop that rides, an unknown look, col or trim word, an editor pin dropped, scale and s differ, no art in the game, breaks on a model that does not break'],
  ['mesh', 'error', 'a mesh entry the view cannot draw: not an object, no k, a field it reads missing or not a number, a point not [u, y, v], foot or F malformed, a position outside the park. An unknown kind is a warning (not drawn)'],
  ['ground', 'error', 'ground not { step, nu, nv, h }, h not nu x nv numbers from -60 to 150. Warnings: not the editor\'s grid size, reaching past the park, u0/v0 off the corner'], ['ground-steep', 'warn', 'two neighbouring ground points more than 60 degrees apart'],
  ['liquid', 'error / warn', 'see liquids in section 2'], ['not-yet', 'warn', 'places that still carry their own ops (not ridden)'],
  ['gate-side', 'warn', 'a gate more than 1.5 m off the edge its side names'], ['gate-blocked', 'error / warn', 'the drop point (4 m in) of the gate the rider is dropped at is in a wall, a post or a block over 1 m high: error; anything like that within 8 m of any gate\'s mouth: warning'],
  ['start-blocked', 'error', 'a start or spawn mark inside a wall, a post or a block over 1 m above the mark'],
  ['mark-kind', 'error', 'a mark with no k or an unknown kind'], ['mark-arg', 'error', 'a mark\'s u, v, y, r or face given and not a number'], ['gate', 'error', 'a gate that is not { side, u, v, w }'],
  ['objective-sign', 'warn', 'an objective mark with an unknown sign (left out)'], ['objective-goal', 'warn', 'an unknown goal kind (left out), or a goal n that is not a positive number (read as the goal\'s starting n)'],
  ['objective-twice', 'warn', 'a second zone of a sign already in the park (left out)'], ['objective-beacons', 'warn', 'over ' + PARKOBJ.maxBeacons + ' objectives in one park (the rest left out)'],
  ['objective-gap', 'warn', 'a gap goal whose gap mark is not there (left out)'], ['objective-r', 'warn', 'r under 0 (read as the whole park) or under 2 m (read as 2)'],
  ['objective-fit', 'warn', 'a goal with nothing to ride inside its ring: laps or grind with no rail, pump with no bowl, airs with no pipe'],
  ['pickup-item', 'warn', 'an unknown item (left out)'], ['pickup-line', 'warn', 'an unknown line word (not used)'], ['pickup-rel', 'warn', 'rel names no piece of the record\'s editor pieces (its height is read over whatever is under it)'],
  ['pickup-gold', 'warn', 'over ' + PARKOBJ.goldPark + ' coins in one park (the places share of the first act\'s pot)'], ['pickup-shards', 'warn', 'card shards in a park, not ' + PARKOBJ.shards],
  ['pickup-hourglass', 'warn', 'an Hourglass in a park with no secs'], ['park-secs', 'warn', 'secs given and not a positive number (the park is not timed)'],
  ['palette', 'warn', 'an unknown palette id, a look the palette has not, a paletteData that is not a valid palette (the built-in one is used)'], ['style', 'warn', 'an unknown mat, col or trim word (or the old surf, tint), violet, a map with no palette'], ['start', 'error', '(loadPark) start not { u, v, face } in numbers, or outside the park'], ['crash', 'error', '(loadPark) anything that threw while loading; the text is the error']]) L.push('| `' + c + '` | ' + l + ' | ' + w + ' |');
L.push('');
L.push('## 9. Not done yet');
L.push('- Objectives, the smallest versions for now: survive wakes two of the swarm\'s hunters every ' + PARKOBJ.surviveEvery + ' s (not the stage\'s elites); hold counts every kill inside the ring; the Boss echo is a second warden body at ' + Math.round(PARKOBJ.echoHp * 100) + '% carrying the boss\'s id; the Press pays gold when nothing held can be copied; the Draw pulls the coins of parks already visited. A cleared park, its shards and keepsakes go to the save (meta.parksCleared, meta.shards, meta.keepsakes); what three shards buy and the keepsake shelf (GOAL-09) are not built.');
L.push('- Liquids and danger tiles are looks only: no damage, no slowdown, no fall (until falls are animated). An area\'s turned places are not laid in (none are turned in the desert plan).');
L.push('- The path pieces are ground and grind lines only: a path wall is drawn by the block columns (no coursed stone or cornice as the `wall` op\'s mesh), a path kicker\'s lip has no gold strip, a path ledge or funbox has no cope bar look (its gold edge only), and a path funbox is one level top (no stepped top). The editor\'s path tool (drawing, the checker in red) is the editor\'s side.');
L.push('- The sweep has no end panels on an open path (the cut end of the wall shows as it is), and its `o.wall` is not yet laid round the sky arena (data/parks/desert-sky.js builds its own bowl). Marks other than objective, pickup, boon and gap have no logic (letters, bosses, traders). Breaks, knock and the hazards are carried, not run. Trim is carried, not drawn.');
{ const M = parkModels(), no = M.filter(m => !m.art); L.push('- Prop art: ' + (no.length ? no.length + ' listed models have no baked file in the game\'s assets yet (' + no.slice(0, 8).map(m => '`' + m.id + '`').join(', ') + (no.length > 8 ? ', ...' : '') + '): their ride blocks show as plain stone and, with none, they are not shown.' : 'every listed model has its baked file in the game\'s assets.')); }
writeFileSync(out, L.join('\n') + '\n'); console.log('wrote ' + out + ' (' + L.length + ' lines)');
