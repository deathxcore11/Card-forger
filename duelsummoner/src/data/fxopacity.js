// Effects opacity (the 5 Dec plan, preview approved by the owner 5 Dec 3:52 PM ET): a Visual row that fades your own summons' effects so a late-game
// screen stays readable. Boss tells, enemy warnings, rails, ledges and pickups never fade: only the own-effect draw (src/view/ownfx.js, owner 0) reads it.
// Stored in the settings as 'auto' or a percent; Auto is the default.
export const FX_OPACITY = { choices: ['auto', 100, 75, 50, 25], labels: ['Auto', '100%', '75%', '50%', '25%'], full: 40, low: 200, floor: 0.45 };
// Auto: full strength up to about 40 of your effects on screen, then down to 45% at about 200
export const fxAutoK = n => (n <= FX_OPACITY.full ? 1 : n >= FX_OPACITY.low ? FX_OPACITY.floor : 1 - (1 - FX_OPACITY.floor) * (n - FX_OPACITY.full) / (FX_OPACITY.low - FX_OPACITY.full));
// the share the own effects draw at, for a setting and a count of own effects this frame
export const fxOpacityK = (setting, n) => (setting === 'auto' || setting === undefined || setting === null ? fxAutoK(n) : Math.max(0.25, Math.min(1, (+setting || 100) / 100)));
