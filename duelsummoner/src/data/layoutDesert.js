// MAP-31 (Randall, 11 Dec 12:35 PM ET): the desert is his 3 by 3 of 768 m squares with 128 m blend bands, nine slots in reading order (NW N NE W Hub E SW S SE), the middle the hub.
// This reads his layout record (the Bible tool keeps it as Maps\randall\_layout-desert.json; the copy the game reads is parks/layout-desert.json beside the park files, a plain
// record: { v: 1, map: 'desert', cell: 768, band: 128, slots: [9 x map id or null], hubs: [map id, ...] (optional: every hub layout, the seed deals one a run), join: [[a, b], ...] }).
// A slot with nothing in it keeps today's rooms (MAP-31), so the desert never breaks mid-way: until a slot is filled, and its map is among the game's parks, nothing changes.
// Nothing is saved yet (11 Dec): the shipped record is empty, and this file is read by the sim only through placedSquares(). Pure data and one hash: no browser, no clock.
import { PARK_FILES } from './parks/index.js';
import LAYOUT from './parks/layout-desert.js';

export const CELL = 768, BAND = 128, STEP = CELL + BAND, SLOT_NAMES = ['North-west', 'North', 'North-east', 'West', 'Hub', 'East', 'South-west', 'South', 'South-east'];
const HUB = 4;
// a record checked: the slots as 9 ids (or null), the hub layouts, the joins between neighbours; anything wrong is left out and said in `warn`
export function readLayout(rec, warn) {
  const W = warn || (() => {}), out = { cell: CELL, band: BAND, slots: new Array(9).fill(null), hubs: [], join: [] };
  if (!rec || typeof rec !== 'object') return out;
  if (rec.cell !== undefined && rec.cell !== CELL) W('cell', 'cell ' + rec.cell + ' is not ' + CELL + ': the layout is read at ' + CELL);
  if (rec.band !== undefined && rec.band !== BAND) W('band', 'band ' + rec.band + ' is not ' + BAND + ': the layout is read at ' + BAND);
  if (Array.isArray(rec.slots)) for (let i = 0; i < 9; i++) { const v = rec.slots[i]; if (typeof v === 'string' && v) out.slots[i] = v; else if (v != null && v !== '') W('slot', 'slot ' + i + ' is not a map id: left empty'); }
  if (Array.isArray(rec.hubs)) for (const h of rec.hubs) if (typeof h === 'string' && h && !out.hubs.includes(h)) out.hubs.push(h);
  if (out.slots[HUB] && !out.hubs.includes(out.slots[HUB])) out.hubs.unshift(out.slots[HUB]);
  const nb = (a, b) => (b === a + 1 && a % 3 !== 2) || b === a + 3;
  if (Array.isArray(rec.join)) for (const j of rec.join) { if (Array.isArray(j) && Number.isInteger(j[0]) && Number.isInteger(j[1]) && j[0] >= 0 && j[1] < 9 && nb(j[0], j[1])) out.join.push([j[0], j[1]]); else W('join', 'a join ' + JSON.stringify(j) + ' is not two neighbouring squares: left out'); }
  return out;
}
// where a slot's middle is, in metres from the desert's middle (the hub's middle): x east, z south, as the map plan reads them
export function slotCentre(i) { const r = Math.floor(i / 3) - 1, c = (i % 3) - 1; return { x: c * STEP, z: r * STEP }; }
export const slotAt = (x, z) => { const c = Math.round(x / STEP), r = Math.round(z / STEP); return c >= -1 && c <= 1 && r >= -1 && r <= 1 && Math.abs(x - c * STEP) <= CELL / 2 + BAND / 2 && Math.abs(z - r * STEP) <= CELL / 2 + BAND / 2 ? (r + 1) * 3 + c + 1 : -1; };
const hashSeed = (seed, k) => { let h = (seed | 0) ^ Math.imul(k + 1, 374761393); h = Math.imul(h ^ (h >>> 15), 2246822519); h = Math.imul(h ^ (h >>> 13), 3266489917); return (h ^ (h >>> 16)) >>> 0; };
const IDS = new Set((PARK_FILES.desert || []).map(p => p.id));
// the squares the game builds from his maps this run: [{ slot, id, x, z, hub }]. A slot whose map id is not among the game's parks keeps today's rooms and is listed in `missing`.
// The hub deals one of the hub layouts by the seed; the drop at the middle stays whatever the hub holds (SPAWN rule, 2 Dec).
export function placedSquares(seed, rec) {
  const L = rec ? readLayout(rec) : LAYOUT_READ, out = [], missing = [];
  for (let i = 0; i < 9; i++) { let id = L.slots[i]; if (i === HUB && L.hubs.length) id = L.hubs[hashSeed(seed, 4242) % L.hubs.length]; if (!id) continue; if (!IDS.has(id)) { missing.push({ slot: i, id }); continue; } out.push(Object.assign({ slot: i, id, hub: i === HUB }, slotCentre(i))); }
  return { squares: out, missing, join: L.join };
}
const LAYOUT_READ = readLayout(LAYOUT);
