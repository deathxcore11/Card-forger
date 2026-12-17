// A preference for this ride only. Keep it out of sim, saves and replays.
// Android sends a fresh snapshot on each frame, so key by seed and stage.
export const lineColours = ['#7cfde0','#ffd389','#ffabca'];
let pin = null;
export function clearPin() { pin = null; }
export function selectedLine(g) {
  if (!pin) return -1;
  const L = g.lines78?.routes?.[pin.index];
  if (g.sky || !L || L.done || g.stage !== pin.stage || g.seed !== pin.seed || L.name !== pin.name) {
    clearPin();
    return -1;
  }
  return pin.index;
}
export function toggleLine(g,index) {
  const s = g.lines78, L = s?.routes?.[index];
  if (!L || L.done || s.active >= 0 || g.sky) return;
  if (selectedLine(g) === index) clearPin();
  else pin = {index,seed:g.seed,stage:g.stage,name:L.name};
}
export function targetLine(g) {
  const pinned = selectedLine(g);
  return g.lines78?.active >= 0 ? g.lines78.active : pinned;
}
export function gateOf(s,i) {
  return Math.max(0,Math.min(4,s.active === i ? s.n : 0));
}
