// The Back guard (owner 29 Nov 2026: "pressing B shouldn't back out the game like that").
// On Android a controller's B button falls back to the system Back when the page does not take the key, and the system Back leaves the page:
// out of the run, out of the app's game view. The game keeps one history entry of its own on top, so a Back lands here first, and decides by
// what is on screen. Pure: the mode and the times in, one word out, so it is unit-tested without a browser.
//   'swallow'  a controller button is held or was let go just now: the Back came from the pad, and the pad's own press already did its job
//   'pause'    riding: the system Back pauses the run (never ends it)
//   'resume'   the pause screen: Back resumes
//   'menu'     an offer, the results or a menu: Back steps back one screen, like B
//   'arm'      the main menu with nothing to step back to: the first Back only says how to leave
//   'leave'    a second Back on the main menu within LEAVE_WINDOW: the player meant it, let the page go
export const PAD_WINDOW = 0.45, LEAVE_WINDOW = 2.5;
// ctx: { mode ('play' | 'pause' | 'offer' | 'start' | 'dead'), now, padSeen (last time any pad button was down), canStepBack (a menu has a back control), armedAt }
export function decideBack(ctx) {
  const now = ctx.now || 0;
  if (ctx.padSeen != null && now - ctx.padSeen <= PAD_WINDOW) return 'swallow';
  if (ctx.mode === 'play') return 'pause';
  if (ctx.mode === 'pause') return 'resume';
  if (ctx.canStepBack) return 'menu';
  if (ctx.mode === 'offer') return 'swallow';                    /* an offer that cannot be left (a level-up pick) is never thrown away by Back */
  if (ctx.armedAt != null && now - ctx.armedAt <= LEAVE_WINDOW) return 'leave';
  return 'arm';
}
