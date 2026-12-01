// Touch input from the UI kit's own touch layer (src/ui/kit: the stick, the look drag and the buttons drawn on the run HUD, RIDE-20). The kit draws and
// reads the thumbs; this file only turns what it reports into the game's one action map (Input.command): f, r, jump, dash, slide, use, revert, special,
// spin, boost. Nothing here touches the sim, and nothing here draws: there is one touch layer, the kit's (the game's old overlay, src/core/touch.js, is retired).
//   event(e)   one of the kit's 'touch' events: { k: 'move', x, y } (-1..1, 0 on release), { k: 'look', dx, dy } (pixels), { k: 'btn', id, down }
//   poll(st)   the kit's live state (DSUI.touchState), read each frame so a release the page never heard (a screen change under a held thumb) still lets go
import { inApp } from './appbridge.js';
export const BTN = { ollie: 'jump', flip: 'dash', grab: 'slide', action: 'use', revert: 'revert', special: 'special', boost: 'boost' };
const DEAD = 0.12;
export class KitTouch {
  // input: the live Input object whose .touch this fills. hooks: { look(dx, dy), onManualMove() }
  constructor(input, hooks) {
    this.input = input; this.hooks = hooks || {}; this.enabled = false; this.touchDevice = false; this.padMode = false; this.lastTouch = 0;
    this.state = { f: 0, r: 0, jump: false, slide: false, dash: false, use: false, revert: false, special: false, boost: false, spin: 0 };
    input.touch = this.state; this._sl = false; this._sr = false;
    if (typeof window !== 'undefined' && window.addEventListener) {
      window.addEventListener('touchstart', () => this._seen(), { passive: true, capture: true });
      window.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') this._seen(); }, true);
      if (typeof matchMedia === 'function' && matchMedia('(pointer:coarse)').matches) this._seen();
      if (inApp()) this._seen();       // inside the app the screen is a touch screen whatever the pointer query or the app's pad kind says: the thumbs are the input until a real controller button or stick event arrives
    }
  }
  get isTouch() { return !!this.touchDevice; }
  _body(on) { if (typeof document !== 'undefined' && document.body) document.body.classList.toggle('touch', on); }
  // a touch: this is a touch screen and the thumbs are the input in hand (the prompts say OLLIE, FLIP ...)
  _seen() { this.lastTouch = typeof performance !== 'undefined' ? performance.now() : 0; this.touchDevice = true; this.padMode = false; this._body(true); }
  // a real controller button press: the pad is in hand, so the prompts turn to its marks (the kit puts its own layer away on the same press). A press within
  // half a second of a touch, or while a thumb is down, is not a hand change and changes nothing.
  padUsed() { const now = typeof performance !== 'undefined' ? performance.now() : 0; if (this.held() || now - this.lastTouch < 500) return false; if (this.padMode) return false; this.padMode = true; this._body(false); this.release(); return true; }
  held() { const s = this.state; return !!(s.f || s.r || s.jump || s.slide || s.dash || s.use || s.revert || s.special || s.boost || s.spin); }
  setEnabled(on) { this.enabled = !!on; if (!on) this.release(); }
  release() { const s = this.state; s.f = s.r = 0; s.jump = s.slide = s.dash = s.use = s.revert = s.special = s.boost = false; s.spin = 0; this._sl = this._sr = false; }
  _move(x, y) { const m = Math.hypot(x, y), s = this.state; if (m < DEAD) { s.f = s.r = 0; return; } const k = m > 1 ? 1 / m : 1; s.r = x * k; s.f = -y * k; if (this.hooks.onManualMove) this.hooks.onManualMove(); }       // the screen's down is the stick's back
  _btn(id, down) {
    const s = this.state;
    if (id === 'spinl' || id === 'spinr') { if (id === 'spinl') this._sl = down; else this._sr = down; s.spin = (this._sr ? 1 : 0) - (this._sl ? 1 : 0); return; }
    const k = BTN[id]; if (!k) return; const was = s[k]; s[k] = down;
    if (k === 'use' && down && !was) { this.input.use = true; if (this.hooks.onManualMove) this.hooks.onManualMove(); }       // Use is a press (edge) and a hold, like E
  }
  event(e) {
    if (!e || !this.enabled) return; this._seen();
    if (e.k === 'move') this._move(+e.x || 0, +e.y || 0);
    else if (e.k === 'look') { if (this.hooks.look) this.hooks.look(+e.dx || 0, +e.dy || 0); }
    else if (e.k === 'btn') this._btn(e.id, !!e.down);
  }
  poll(st) {
    if (!st || !this.enabled || this.padMode) return;
    const mv = st.move || {}, d = st.down || {}; this._move(+mv.x || 0, +mv.y || 0);
    for (const id in BTN) this._btn(id, !!d[id]); this._btn('spinl', !!d.spinl); this._btn('spinr', !!d.spinr);
  }
}
