// Every map's built-in palettes, by id (src/gen/world/palette.js reads them). Each map's file is written by tools/palette-gen.mjs.
import { PALETTES as desert } from './desert.js';
import { PALETTES as orchard } from './ashen-orchard.js';
export const PALETTES = Object.assign({}, desert, orchard);
