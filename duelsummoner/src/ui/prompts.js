// Prompt text from the sim never names a key: it carries {use} where the action's button goes, and the view says which button (menus-spec 3.3, step 6).
import { faceNow } from '../core/padmap.js';
export const USE_WORD = { touch: 'Tap', pad: 'Y', keys: 'E' };       /* pad: the top face (the action button), named in the marks of the pad in hand */
export function keyWords(s, mode) { const w = mode === 'pad' ? faceNow(3) : USE_WORD[mode] || USE_WORD.keys; return String(s).split('{use}').join(w); }
