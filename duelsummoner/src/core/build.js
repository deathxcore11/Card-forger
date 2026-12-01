// The build kind. In the browser copy this stays false. The app packaging step MUST rewrite the line below to `export const PLAYER = true;`
// and then run `node --test test/no-dev-in-player.test.js` (with DS_PLAYER_BUILD=1 it also fails unless the flag is really flipped).
// With PLAYER true no address word opens a dev door and no test hook (window.__ds, window.__dsBench) is ever defined (src/core/devgate.js).
export const PLAYER = false;
