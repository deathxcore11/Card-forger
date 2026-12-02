// Builds src/data/modelRoles.gen.js: which colour role every colour of the park models plays, so a palette can recolour a model by role (stone, trim, cloth, wood, metal, plant, glow)
// instead of by recipe. Dev tool, run after models are added (node tools/model-roles.mjs).
// How: each baked model (assets/models/maps/<id>.ewv3, the ids of src/data/parkModels.gen.js) is decoded for its palette. Every distinct colour gets one role, global to all models:
//   - a palette entry flagged glow plays glow in its own model (read from the model at draw time, so it is not in the table);
//   - a colour is read by its hue, saturation and lightness (the material families the models thread's look recipes used, assets/models/looks-desert.js, written out here so this tool needs no asset script):
//     near black -> metal; dark grey -> metal, pale grey -> stone; gold (yellow, bright) -> trim; red or blue-violet and teal -> cloth; green -> plant; dark brown -> wood; every other warm tone -> stone;
//   - then the nearest anchor colour of the roles settles the few colours the bands above leave open (a mid brown that is neither wood nor stone).
// ROLE_REF is the colour each role has on average over the models (weighted by how many models use each colour): a role colour in a palette is what that average turns into,
// and every other colour of the role keeps its light or dark relative to it (src/view/looks.js recolorGeo).
// MODEL_ROLE is the per-model override block: { modelId: { 0xrrggbb: 'role' } }. It starts empty, is kept when this tool runs again, and is read before the global table.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';

const ROOT = new URL('..', import.meta.url).pathname;
export const ROLES = ['stone', 'trim', 'cloth', 'wood', 'metal', 'plant', 'glow'];
const ANCHOR = { stone: 0xc8b08a, trim: 0xe0b24e, cloth: 0xa4472a, wood: 0x6e4a2e, metal: 0x4a4440, plant: 0x5a7a34 };

function hsl(c) { const r = ((c >> 16) & 255) / 255, g = ((c >> 8) & 255) / 255, b = (c & 255) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let h = 0, s = 0;
  if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; } return [h, s, l]; }
const dist = (a, b) => { const A = hsl(a), B = hsl(b), dh = Math.min(Math.abs(A[0] - B[0]), 360 - Math.abs(A[0] - B[0])) / 180; return dh * dh * Math.min(A[1], B[1]) * 4 + (A[1] - B[1]) ** 2 + (A[2] - B[2]) ** 2 * 1.5; };
export function roleOf(c) {
  const [h, s, l] = hsl(c);
  if (l < 0.13) return 'metal';
  if (s < 0.1) return l < 0.42 ? 'metal' : 'stone';
  if ((h >= 340 || h < 12) && s > 0.45) return 'cloth';
  if (h >= 38 && h < 56 && s > 0.55 && l > 0.55) return 'trim';
  if (h >= 60 && h < 160 && s > 0.12) return 'plant';
  if (h >= 160 && h < 340 && s > 0.2) return 'cloth';       // teal, blue, violet, pink
  if (h >= 12 && h < 40 && l < 0.42) return 'wood';
  // what is left is a warm tone: stone, unless an anchor is plainly nearer
  let best = 'stone', bd = dist(c, ANCHOR.stone); for (const r of ['trim', 'wood', 'metal']) { const d = dist(c, ANCHOR[r]); if (d < bd * 0.6) { bd = d; best = r; } } return best;
}

if (process.argv[1] && import.meta.url === new URL('file://' + process.argv[1]).href) {
  const ctx = { console }; ctx.window = ctx; ctx.self = ctx; vm.createContext(ctx); vm.runInContext(readFileSync(ROOT + 'vendor/three.min.js', 'utf8'), ctx); globalThis.window = { THREE: ctx.THREE };
  const { decodeEwv3 } = await import(ROOT + 'src/view/models.js');
  const { PARK_MODELS } = await import(ROOT + 'src/data/parkModels.gen.js');
  const OUT = ROOT + 'src/data/modelRoles.gen.js';
  let keep = {}; if (existsSync(OUT)) { try { keep = (await import(OUT + '?t=' + Date.now())).MODEL_ROLE || {}; } catch (e) { /* a first run */ } }
  const uses = new Map(), glowUses = []; let models = 0, missing = 0;
  for (const id of Object.keys(PARK_MODELS)) { const f = ROOT + 'assets/models/maps/' + id + '.ewv3'; if (!existsSync(f)) { missing++; continue; }
    const m = decodeEwv3(new Uint8Array(readFileSync(f))); models++; const seen = new Set();
    for (const p of m.palette) { const k = (Math.round(p.r * 255) << 16) | (Math.round(p.g * 255) << 8) | Math.round(p.b * 255); if (seen.has(k + ':' + p.glow)) continue; seen.add(k + ':' + p.glow); if (p.glow) glowUses.push(k); else uses.set(k, (uses.get(k) || 0) + 1); } }
  const table = new Map(), sum = Object.fromEntries(ROLES.map(r => [r, [0, 0, 0, 0]])), count = Object.fromEntries(ROLES.map(r => [r, 0]));
  const add = (r, k, w) => { const s = sum[r]; s[0] += ((k >> 16) & 255) * w; s[1] += ((k >> 8) & 255) * w; s[2] += (k & 255) * w; s[3] += w; };
  for (const [k, w] of [...uses].sort((a, b) => a[0] - b[0])) { const r = roleOf(k); table.set(k, r); add(r, k, w); count[r]++; }
  for (const k of glowUses) add('glow', k, 1);
  const ref = Object.fromEntries(ROLES.map(r => { const s = sum[r]; return [r, s[3] ? (Math.round(s[0] / s[3]) << 16) | (Math.round(s[1] / s[3]) << 8) | Math.round(s[2] / s[3]) : ANCHOR[r]]; }));
  const hex = k => '0x' + k.toString(16).padStart(6, '0');
  let t = '// GENERATED by tools/model-roles.mjs from the ' + models + ' park models (assets/models/maps, ' + uses.size + ' distinct colours): the role each colour plays, so a palette recolours a model by role. Do not edit by hand, except MODEL_ROLE.\n';
  t += '// ROLE_OF: 0xrrggbb -> role, global to every model (a palette entry flagged glow plays glow in its own model, whatever its colour). ROLE_REF: the average colour of each role over the models.\n';
  t += '// MODEL_ROLE: per-model overrides { modelId: { 0xrrggbb: role } }, read before ROLE_OF; hand-written, kept when the tool runs again.\n';
  t += 'export const ROLES = ' + JSON.stringify(ROLES) + ';\nexport const ROLE_REF = { ' + ROLES.map(r => r + ': ' + hex(ref[r])).join(', ') + ' };\n';
  t += 'export const ROLE_OF = {\n' + [...table].map(([k, r]) => '  ' + hex(k) + ': ' + JSON.stringify(r)).join(',\n') + ' };\n';
  t += 'export const MODEL_ROLE = ' + JSON.stringify(keep, null, 1) + ';\n';
  writeFileSync(OUT, t);
  console.log(models + ' models (' + missing + ' without a file), ' + table.size + ' colours: ' + ROLES.map(r => r + ' ' + count[r]).join(', ') + '; glow entries ' + glowUses.length);
  console.log('ref ' + ROLES.map(r => r + ' ' + hex(ref[r])).join(' '));
}
