// The test drop's on-screen button (?test=<place id>): one tap puts the rider back at the drop point. Shown only in play, for touch and mouse alike, under the life box at the top left.
export function testResetButton(onReset) {
  const st = document.createElement('style');
  st.textContent = '#testReset{position:fixed;left:calc(16px + env(safe-area-inset-left, 0px));top:calc(66px + env(safe-area-inset-top, 0px));z-index:40;display:none;min-width:44px;min-height:40px;padding:0 12px;font:bold 12px/1 monospace;letter-spacing:.06em;color:#ffe9b0;background:rgba(20,14,6,.72);border:1px solid rgba(232,196,110,.75);border-radius:8px;touch-action:manipulation;user-select:none;-webkit-user-select:none;cursor:pointer}body[data-mode="play"] #testReset{display:block}#testReset:active{background:rgba(232,196,110,.45)}';
  document.head.appendChild(st);
  const b = document.createElement('button'); b.id = 'testReset'; b.type = 'button'; b.textContent = 'RESET'; b.title = 'Back to the drop point (T, or Select on a pad)'; b.tabIndex = -1;
  const go = e => { e.preventDefault(); e.stopPropagation(); onReset(); b.blur(); };
  b.addEventListener('pointerdown', go); b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); });
  document.body.appendChild(b); return b;
}
