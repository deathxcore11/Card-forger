import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {CompareSelection} from './card-actions.js';

// Exercise the actual tray, toast, pick and cancel handlers with a small DOM.
const app = readFileSync(new URL('./app.js', import.meta.url), 'utf8');
function section(start, end) {
  const a = app.indexOf(start), b = app.indexOf(end, a);
  assert(a >= 0 && b > a, start);
  return app.slice(a, b);
}
const classes = new Set();
const toastNode = {setAttribute() {}, classList: {
  add: name => classes.add(name),
  remove: (...names) => names.forEach(name => classes.delete(name)),
  toggle: (name, show) => show ? classes.add(name) : classes.delete(name),
  contains: name => classes.has(name)
}};
const tray = {remove() {}}, A = {}, timers = new Map();
let serial = 0, opened = 0;
const h = vm.createContext({
  CompareSelection, A, S:{ui:{view:'search'}}, T:{game:()=>'mtg'}, V:{compareSheet:()=>''},
  document:{querySelector:()=>tray,body:{classList:{add(){},remove(){}}}},
  $:()=>toastNode, mountFeedback:n=>n, messageAtTop:()=>false,
  actionIcon:()=>'', artworkHTML:()=>'', esc:s=>s, closeSheet(){}, openSheet(){opened++;},
  resolveActionCard:ref=>ref,
  setTimeout:fn=>{timers.set(++serial,fn);return serial;}, clearTimeout:id=>timers.delete(id)
});
vm.runInContext([
  section('let toastTimer', 'let binderDragCleanup'),
  section('const comparison = new CompareSelection()', 'async function resolveActionCard('),
  section('function startCardCompare(', '// Play deck builder: hold'),
  section('A.cancelCardCompare =', 'A.tCompareClear ='),
  'globalThis.flow = comparison;'
].join('\n'), h);
const mountain = {game:'mtg',card:{name:'Mountain'}}, forest = {game:'mtg',card:{name:'Forest'}};
A.compareOpen();
assert(classes.has('show'));
A.cancelCardCompare();
assert(!classes.has('show'), 'Cancel clears the comparison instruction');
assert.equal(timers.size, 0);

await A.compareFrom(mountain);
assert.match(toastNode.innerHTML, /second card/);
await h.pickCompareCard(mountain);
assert.match(toastNode.innerHTML, /different card/);
A.cancelCardCompare();
assert(!classes.has('show'), 'Cancel clears duplicate-card advice too');

A.compareOpen();
h.toast('Saved', {undo:true});
A.cancelCardCompare();
assert(classes.has('show') && classes.has('has-action'), 'A newer Undo remains available');
assert.equal(timers.size, 1);

A.compareOpen();
await h.pickCompareCard(mountain);
assert(!classes.has('show'), 'The first pick retires the initial instruction');
await h.pickCompareCard(mountain);
await h.pickCompareCard(forest);
assert.equal(opened, 1);
assert(!classes.has('show'), 'A completed comparison has no lingering instructions');

// A delayed lookup must not occupy either slot of a newly started comparison.
let release;
A.compareOpen();
const late = h.pickCompareCard(new Promise(resolve=>{release=resolve;}));
A.cancelCardCompare();
A.compareOpen();
await h.pickCompareCard(forest);
release(mountain);
await late;
assert.deepEqual(h.flow.cards, [forest.card]);
assert.equal(opened, 1);
console.log('PASS: compare instructions follow selection, cancellation and completion without hiding Undo or accepting a stale pick.');
