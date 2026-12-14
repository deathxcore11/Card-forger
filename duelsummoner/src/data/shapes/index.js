// the ride-and-collide height grids of every map's structures and riding pieces (generated beside this file from the block models)
import { SHAPES as s0 } from './desert.js';
import { SHAPES as s1 } from './ashen-orchard.js';
import { SHAPES as s2 } from './frostbound-archive.js';
import { SHAPES as s3 } from './kite-steppe.js';
import { SHAPES as s4 } from './stormglass-flats.js';
import { SHAPES as s5 } from './sporefen.js';
import { SHAPES as s6 } from './dawn-causeway.js';
import { SHAPES as s7 } from './starless-vault.js';
export const MAP_SHAPES = { desert: s0, 'ashen-orchard': s1, 'frostbound-archive': s2, 'kite-steppe': s3, 'stormglass-flats': s4, sporefen: s5, 'dawn-causeway': s6, 'starless-vault': s7 };
// the models a park record may place that ride their own grid: every desert kit, and the Ashen Orchard landmarks Randall approved 13 Dec (remade over 40 m, grids by tools/kit-grids.mjs)
export const ORCHARD_LANDMARKS = ['ao-k-great-kiln', 'ao-k-harvest-tower', 'ao-k-charcoal-stacks', 'ao-k-fallen-giant', 'ao-k-mill-wheel', 'ao-k-greenhouse', 'ao-k-smokehouse-row', 'ao-k-cinder-falls'];       // (the last two: his tap 13 Dec 4:47 PM ET)
// a recoloured copy with the exact blocks of its original rides the original's grid (w-king-statue-gilded: the stone king gilded, models thread 14 Dec; a gold col on the dark stone only darkens it)
export const SHAPE_COPIES = { 'w-king-statue-gilded': 'w-king-statue' };
export const KIT_SHAPES = Object.assign({}, s0, Object.fromEntries(ORCHARD_LANDMARKS.filter(id => s1[id]).map(id => [id, s1[id]])), Object.fromEntries(Object.entries(SHAPE_COPIES).map(([id, of]) => [id, s0[of]])));
