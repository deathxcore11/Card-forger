// Rows of a long list that are scrolled off screen are skipped until they come near again (content-visibility: auto
// in the stylesheets), and a skipped row stands at the height it was last drawn at. A redraw makes every row anew:
// none of them has been drawn yet, so each stood at the stylesheet's guess (120px inside its frame, 138px with it,
// where a Compact row is 123px and one with a known printing 106px; in Gallery the guess is 420px). The page above
// the row just pressed came out longer by 15px for every row, and the list jumped under the finger: at 360 wide,
// 18 cards in Compact, one tap on a row's minus button left that row 227px lower on the screen, the next tap 109px
// (seen 16 Dec 2026 on the live site, 4.3.241). Search results do the same (their cards guess 420px, a Gallery
// card at 360 wide is 250px): after "Add to collection" on the 149th of 175 results for "goblin", the redraw left
// that card 678px lower on the screen.
// So before the same page is drawn again each row's height is read, and the row that replaces it is told that height.
export const SKIPPED_ROWS = '.lot,.card-tile,.card-item,.grid-card';
// More rows than this are not read: the lists are capped well under it, and a page that is not pays nothing.
export const MOST_ROWS = 1200;
const KEYED = '[data-entry],[data-id],[data-name]';
const px = v => parseFloat(v) || 0;
// What a row is: the saved copy, the card or the name its first keyed part carries.
export const rowKey = row => { const d = (row?.matches?.(KEYED) ? row : row?.querySelector?.(KEYED))?.dataset; return d ? (d.entry || d.id || d.name || '') : ''; };
// key -> the inner heights (the box less its padding and border) of the rows that carry it, in page order.
export function readRowHeights(root, view = globalThis) {
  const out = new Map();
  if (!root?.querySelectorAll || !view?.getComputedStyle) return out;
  const rows = root.querySelectorAll(SKIPPED_ROWS);
  if (rows.length > MOST_ROWS) return out;
  for (const row of rows) {
    const key = rowKey(row), height = row.getBoundingClientRect?.().height;
    if (!key || !(height > 0)) continue;
    const cs = view.getComputedStyle(row), inner = Math.max(0, height - px(cs.paddingTop) - px(cs.paddingBottom) - px(cs.borderTopWidth) - px(cs.borderBottomWidth));
    const list = out.get(key);
    if (list) list.push(inner); else out.set(key, [inner]);
  }
  return out;
}
// Tells each new row the height of the row it replaces: what it stands at until it is drawn. Returns how many were told.
export function keepRowHeights(root, heights) {
  if (!heights?.size || !root?.querySelectorAll) return 0;
  let told = 0;
  for (const row of root.querySelectorAll(SKIPPED_ROWS)) {
    const inner = heights.get(rowKey(row))?.shift();
    if (inner === undefined || !row.style?.setProperty) continue;
    row.style.setProperty('contain-intrinsic-block-size', `auto ${+inner.toFixed(3)}px`);
    told++;
  }
  return told;
}
