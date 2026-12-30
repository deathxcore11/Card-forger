// The app's Opening.hand, with Magic, Pokémon and Yu-Gi-Oh! in one row of thumbnails.
// This lives only in the initial placeholder. The first render or the startup watchdog replaces it.
(() => {
  const fan = document.querySelector('#opening .opening-fan');
  if (!fan) return;
  const sizes = [8, 5, 4], starts = [0, 8, 13];
  const key = 'cardstashy.opening.turn';
  let turn = 0;
  try {
    const saved = Number(localStorage.getItem(key));
    if (Number.isInteger(saved) && saved >= 0 && saved < 120) turn = saved;
    localStorage.setItem(key, String((turn + 1) % 120));
  } catch { /* Private browsing can disable storage. */ }

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  function deal() {
    const layer = fan.dataset.hand === 'a' ? 'b' : 'a';
    Array.from(fan.children).forEach((card, i) => {
      const game = (turn + i) % 3;
      const cell = starts[game] + (turn + (i >= 3 ? 2 : 0)) % sizes[game];
      card.style.setProperty('--' + layer, (cell / 16 * 100) + '%');
    });
    fan.dataset.hand = layer;
    turn = (turn + 1) % 120;
  }
  deal();
  if (reduced.matches) return;
  const timer = setInterval(() => {
    if (!fan.isConnected || reduced.matches) return clearInterval(timer);
    deal();
  }, 1050);
})();
