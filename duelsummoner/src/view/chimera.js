// Chimera models on the device (block look). The block runtime and the recipe text are runtime assets kept out of the repo (assets/models/blocks/runtime/),
// like the models. createBlockRuntime(sourceText) evaluates the recipes with new Function; a page whose content policy forbids that gets the fallback:
// the parents' larger block model, and one console line saying so. Results are cached by pair.
import { decodeEwv3, BLOCKS } from './models.js';
const BASE = 'assets/models/blocks/runtime/', FILES = ['engine.js', 'models.js', 'models2.js', 'models3.js', 'models4.js', 'models5.js', 'models6.js', 'chimera.js'];       // models6.js before chimera.js
let rt = null, state = 'idle', why = '';
const cache = new Map();
// state: the fused-body engine the game draws Fusions with (loadFusionBodies); pair: the older pair-Chimera runtime (loadChimeraRuntime, not used by the game now)
export function chimeraState() { return { state: fstate, why: fwhy, cached: fcache.size, bodies: [...fcache.entries()].map(([k, m]) => ({ pair: k, id: m ? m.rtId : null })), pair: { state, why, cached: cache.size } }; }
export function evalAllowed() { try { return new Function('return 1')() === 1; } catch (e) { return false; } }
export async function loadChimeraRuntime() {
  if (rt || state === 'loading') return rt; state = 'loading';
  try {
    if (!evalAllowed()) throw new Error('this page forbids new Function (content policy)');
    const mod = await import('../../' + BASE + 'block-runtime.mjs');
    const text = (await Promise.all(FILES.map(f => fetch(BASE + f, { cache: 'no-store' }).then(r => { if (!r.ok) throw new Error('missing ' + f); return r.text(); })))).join('\n');
    rt = mod.createBlockRuntime(text); state = 'ready';
  } catch (e) { rt = null; state = 'fallback'; why = e.message; console.warn('Chimera runtime unavailable, using the parents\' models:', e.message); }
  return rt;
}
// a model for the pair (block recipe ids): { id, name, model (decoded EWV3), fallback }
export function chimeraModel(idA, idB) {
  const key = [idA, idB].sort().join('+'); if (cache.has(key)) return cache.get(key);
  let res = null;
  if (rt) { try { const c = rt.buildChimera(idA, idB); res = { id: c.id, name: c.name, model: decodeEwv3(c.bytes), fallback: false }; } catch (e) { why = e.message; console.warn('Chimera build failed for', key, e.message); } }
  if (!res) { const a = BLOCKS[idA], b = BLOCKS[idB], big = !a ? b : !b ? a : (a.size.y >= b.size.y ? a : b); res = { id: 'chi_' + key, name: '', model: big || null, fallback: true }; }
  cache.set(key, res); return res;
}

// ---- fused bodies (fusion lab v7 body rule: up to two limb slots, then hide, growth and crest, all fixed by a hash of the id) ----
// The lab's engine (src/lab/chimera.js + fusion.js, lab Version 7) runs inside the block runtime in place of the runtime's own chimera.js, and fuse(a, b) gives a recipe id
// that the runtime bakes like any model. A Fusion on the field is drawn from its two parents' full forms. Without the runtime the summon keeps its old model.
// The lab files live in src/ (shipped with the app; design/ is not). The 320 basics' hand-made bodies (hm-<id>-N) are recipes in gendata.js + gen19.js + gen21.js, runtime assets beside the others.
// The body rule never reads the dice: the seed only feeds the lab's own mutation roll inside the runtime, which the game ignores (the sim rolls its own, src/sim/fusion.js rollMutation).
// The court and secret summons (sx-<house>-<name>1..3, cg-<god>-<name>) are bodies too: the secret ones are the roster's creature generator (gen1 to gen4, gen9, after gendata.js)
// dressed in their house (secret-summons.js), the Court God summons are court-summons.js. That group is optional: a copy without those files still fuses the basics.
const LAB = 'src/lab/', HM = ['gendata.js', 'gen19.js', 'gen21.js'], COURT = ['gen1.js', 'gen2.js', 'gen3.js', 'gen4.js', 'gen9.js', 'secret-summons.js', 'court-summons.js'];       // (no file in COURT redefines an id or a name the others load)
let frt = null, fstate = 'idle', fwhy = '';
export function fusionBodyState() { return { state: fstate, why: fwhy, cached: fcache.size }; }
const fcache = new Map();
export async function loadFusionBodies() {
  if (frt || fstate === 'loading') return frt; fstate = 'loading';
  try {
    if (!evalAllowed()) throw new Error('this page forbids new Function (content policy)');
    const mod = await import('../../' + BASE + 'block-runtime.mjs'), get = u => fetch(u, { cache: 'no-store' }).then(r => { if (!r.ok) throw new Error('missing ' + u); return r.text(); });
    const base = await Promise.all(FILES.filter(f => f !== 'chimera.js').map(f => get(BASE + f))), lab = await Promise.all(['chimera.js', 'fusion.js'].map(f => get(LAB + f))), hm = await Promise.all(HM.map(f => get(BASE + f))), court = await Promise.all(COURT.map(f => get(BASE + f))).catch(e => { console.warn('Fused bodies: no court or secret summon recipes (' + e.message + ')'); return []; });
    frt = mod.createBlockRuntime(base.concat(lab, hm, court).join('\n') + '\n;globalThis.__dsFuse = (a, b, s) => { let x = s >>> 0 || 1; return fuse(a, b, () => ((x = (x * 1664525 + 1013904223) >>> 0) / 4294967296)); };');
    fstate = 'ready';
  } catch (e) { frt = null; fstate = 'fallback'; fwhy = e.message; console.warn('Fused bodies unavailable:', e.message); }
  return frt;
}
// the fused body of two block models (ids of their full forms), decoded; null when it cannot be made
export function fusedBody(idA, idB, seed) {
  const key = idA + '__' + idB; if (fcache.has(key)) return fcache.get(key);
  let m = null;
  if (frt && globalThis.__dsFuse) { try { const id = globalThis.__dsFuse(idA, idB, seed || 7); if (id) { m = decodeEwv3(frt.bake(id)); m.rtId = id; } } catch (e) { console.warn('Fused body failed for', key, e.message); } }       // rtId: the runtime's own id, so a Fusion of Fusions can be fused from it
  fcache.set(key, m); return m;
}
