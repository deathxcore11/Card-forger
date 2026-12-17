// A check, not a scale: measures a baked model's door, its tallest walk-through gap, so a model made at rider scale can be checked next to the rider before it is handed over
import { fileURLToPath } from 'node:url';
// (the owner, 2 Dec 2026: every model is made at rider scale in its own file and checked in the ride; nothing is scaled at load). The rider is drawn 2.70 m (Kael), the board lifts
// the soles 0.2 m, and a door is at least 1.3 riders, 3.51 m. test/park-fit.test.js runs it on his map's houses.
// How: the model's merged solid is probed with upward rays on a 0.25 m grid. Where a ray from the ground first meets a downward face (a lintel, a ceiling), the gap under it is a
// door, an arch or an overhang. The tallest such gap within EDGE of the footprint edge is the door. (A door painted on a wall is not an opening: it reads as the eaves.)
//   import { doorOf } from './park-fit.mjs'; doorOf('pp-house-arcade') -> { door, h } in metres
import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
export const RIDER = 2.7, BOARD = 0.2, DOOR = Math.round(RIDER * 1.3 * 100) / 100;       // Kael as drawn (assets/models/maps/index.json d2-kael), the board under him, a door of 1.3 riders
const EDGE = 1.25, STEP = 0.25, MIN_GAP = 1.2;       // a gap under 1.2 m (under a bench, a cart) is not a way through

const ctx = { console }; ctx.window = ctx; ctx.self = ctx; vm.createContext(ctx); vm.runInContext(readFileSync(ROOT + 'vendor/three.min.js', 'utf8'), ctx); globalThis.window = { THREE: ctx.THREE };
const T = ctx.THREE;
const { decodeEwv3 } = await import('../src/view/models.js');

function solidOf(m) {       // the model's level-0 solids placed at their part pivots (parts nest), one list of meshes
  const L = m.levels[0], meshes = [], world = [];
  m.parts.forEach((p, i) => { const loc = new T.Matrix4().makeTranslation(p.pivot[0], p.pivot[1], p.pivot[2]); world[i] = p.parent >= 0 && world[p.parent] ? new T.Matrix4().multiplyMatrices(world[p.parent], loc) : loc; });
  L.parts.forEach((q, i) => { if (!q || !q.solid) return; const me = new T.Mesh(q.solid, new T.MeshBasicMaterial({ side: T.DoubleSide })); me.matrixAutoUpdate = false; me.matrix.copy(world[i] || new T.Matrix4()); me.updateMatrixWorld(true); meshes.push(me); });
  return meshes;
}
// { door: the tallest way through near its outside (0 when none), h } in metres at made size, or null when the model has no baked file
export function doorOf(id) {
  const f = ROOT + 'assets/models/maps/' + id + '.ewv3'; if (!existsSync(f)) return null;
  const m = decodeEwv3(new Uint8Array(readFileSync(f))), meshes = solidOf(m); if (!meshes.length) return null;
  const box = new T.Box3(); for (const me of meshes) box.expandByObject(me);
  const y0 = box.min.y, rc = new T.Raycaster(), up = new T.Vector3(0, 1, 0), o = new T.Vector3(); let best = 0;
  for (let x = box.min.x + STEP / 2; x < box.max.x; x += STEP) for (let z = box.min.z + STEP / 2; z < box.max.z; z += STEP) {
    const edge = Math.min(x - box.min.x, box.max.x - x, z - box.min.z, box.max.z - z); if (edge > EDGE) continue;
    o.set(x, y0 + 0.02, z); rc.set(o, up); rc.far = box.max.y - y0; const hit = rc.intersectObjects(meshes, false)[0]; if (!hit) continue;
    if (!hit.face || hit.face.normal.y > -0.5) continue;       // the first face met going up must be an underside (a lintel, a ceiling): an upward face means the ray started inside a wall
    const gap = hit.distance; if (gap >= MIN_GAP && gap > best) best = gap; }
  return { door: best, h: box.max.y - y0 };
}
