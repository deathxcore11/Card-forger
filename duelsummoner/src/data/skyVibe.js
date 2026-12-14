// Each map's sky set piece, per time of day (owner, 29 Nov 11:32 AM ET, with his dark-fantasy clips: "the sky vortex, the cool moon ... all 8 levels need to come to life").
// vortex: a slow banded spiral in the sky (dir: [azimuth deg, elevation deg] or 'sun'; a, b: its dark and light arm colours; arms; k: strength)
// bursts: big four-point starburst stars that twinkle slowly (k: strength, c: colour); moon: a great moon with a sleeping face (dir, r: radius in radians, l, s: lit and shade colours, k)
// Colours: deep blue, indigo, teal, gold and fire orange; the summon violet (b26bff) is never used in a sky. Nothing strobes; with reduce motion the spirals and twinkles hold still.
export const SKY_VIBE = {
  // the Four Graves (map design, 29 Nov): the sun rises behind the blank fifth face at az -24 and stops there with a gold halo, sinks back into the same notch at dusk under a turning flame vortex, and at night the bone moon sits where the fifth face should be
  desert: {
    // kindle (map design desert-look.json v4, 29 Nov): how the four sealers answer the bells. Toll n lights the sealer kindle order[n-1] (the far end first, walking toward the blank face);
    // mode 'flare' glows then falls back over decay s, 'hold' stays lit until the fifth; eyes and halo are [resting, lit]; on the fifth (the hush) all drop to low, then come back over back s; sun: the black sun's ring, base + step per toll, low in the hush
    morning: { sun: { dir: [90, 9.5], r: 0.042, halo: 0.6, c: 0xfff4dc, rays: 16 }, vortex: { dir: [110, 62], a: 0x6a5a8a, b: 0xffd0a8, arms: 3, k: 0.3 },
      kindle: { mode: 'flare', eyes: [0, 0], halo: [0.05, 0.4], decay: 1.4, low: 0, ramp: 0.4, back: 1 } },
    evening: { sun: { dir: [90, 9.5], r: 0.046, halo: 1, c: 0x07040a, style: 'blacksun', ring: 0xffdc90, ray: 0xff9a30, rays: 24, ringK: 0.45 }, vortex: { dir: [110, 42], a: 0x2a3a9a, b: 0xff7a2a, arms: 3, k: 0.62 }, bursts: { k: 0.45, c: 0xffe2c0 },
      kindle: { mode: 'hold', eyes: [0.12, 1], halo: [0.1, 1], low: 0.03, ramp: 0.4, back: 7.5, sun: { base: 0.45, step: 0.13, low: 0.3 } } },       // The black sun: a dark disc with a burning ring behind the blank face
    night: { vortex: { dir: [110, 34], a: 0x14206e, b: 0x5a7aff, arms: 4, k: 0.78 }, bursts: { k: 1, c: 0xfff0d8 }, moon: { dir: [127, 24], r: 0.085, l: 0xf4ecd8, s: 0xb0a088, k: 1 },
      kindle: { mode: 'flare', eyes: [1, 1], halo: [0.45, 1], decay: 2.2, low: 0.06, ramp: 0.25, back: 0.8 } },
  },
  // the kiln country: ember spirals round the low sun, a slow fire-orange galaxy at night over the chimney row, a harvest moon
  'ashen-orchard': {
    morning: { moon: { dir: [160, 30], r: 0.05, l: 0xf6e2cc, s: 0xd0a890, k: 0.5 } },
    evening: { vortex: { dir: 'sun', a: 0xc8461e, b: 0xffb85a, arms: 4, k: 0.75 }, bursts: { k: 0.4, c: 0xffe0b0 } },
    night: { vortex: { dir: [300, 44], a: 0x5a1a10, b: 0xff8a3a, arms: 3, k: 0.7 }, bursts: { k: 0.8, c: 0xffd8a8 }, moon: { dir: [120, 22], r: 0.13, l: 0xffc890, s: 0xb8704a, k: 1 } },
  },
  // the white city at sunrise: a gold sun spiral every morning, rose and gold at evening, a pale great moon over the falls
  'dawn-causeway': {
    morning: { vortex: { dir: 'sun', a: 0xffc070, b: 0xfff4d0, arms: 5, k: 0.6 }, moon: { dir: [250, 36], r: 0.06, l: 0xfff6ec, s: 0xd8c8c0, k: 0.55 } },
    evening: { vortex: { dir: 'sun', a: 0xe87a6a, b: 0xffe2a8, arms: 4, k: 0.6 }, bursts: { k: 0.35, c: 0xfff0d8 } },
    night: { vortex: { dir: [80, 52], a: 0x1a3a6a, b: 0xf0d28a, arms: 5, k: 0.6 }, bursts: { k: 1, c: 0xfff4dc }, moon: { dir: [220, 28], r: 0.12, l: 0xf6f2ea, s: 0xb8b0b8, k: 1 } },
  },
  // the glacier library: a cold teal spiral and an ice-white moon, hard starbursts at night
  'frostbound-archive': {
    morning: { moon: { dir: [140, 40], r: 0.06, l: 0xf0f8ff, s: 0xb8d0e0, k: 0.6 } },
    evening: { vortex: { dir: 'sun', a: 0x3a8aa8, b: 0xd8fbff, arms: 3, k: 0.5 }, bursts: { k: 0.5, c: 0xe8fbff } },
    night: { vortex: { dir: [20, 50], a: 0x0e3a52, b: 0x7fe6ff, arms: 4, k: 0.8 }, bursts: { k: 1, c: 0xeaffff }, moon: { dir: [200, 24], r: 0.11, l: 0xeef8ff, s: 0x8aa8c0, k: 1 } },
  },
  // the windy plain: a white wind spiral over the table hills by day, a turning sky of stars at night
  'kite-steppe': {
    morning: { vortex: { dir: [60, 55], a: 0x8ac4f0, b: 0xffffff, arms: 3, k: 0.4 } },
    evening: { vortex: { dir: 'sun', a: 0xf09a6a, b: 0xfff0c8, arms: 3, k: 0.55 }, moon: { dir: [240, 24], r: 0.07, l: 0xfff0e0, s: 0xd0b0a0, k: 0.8 } },
    night: { vortex: { dir: [150, 46], a: 0x14305a, b: 0x9ad8ff, arms: 3, k: 0.65 }, bursts: { k: 1, c: 0xf0f8ff }, moon: { dir: [330, 30], r: 0.12, l: 0xf2f2f8, s: 0x9090b0, k: 1 } },
  },
  // the bog: a slow green-teal spore spiral and a mossy moon low in the fog
  sporefen: {
    morning: { moon: { dir: [100, 26], r: 0.06, l: 0xe8f4d8, s: 0xa8c098, k: 0.5 } },
    evening: { vortex: { dir: 'sun', a: 0x4a7a3a, b: 0xe8f0a0, arms: 4, k: 0.55 }, bursts: { k: 0.4, c: 0xf0ffd0 } },
    night: { vortex: { dir: [250, 48], a: 0x0c3a30, b: 0x8af0b8, arms: 5, k: 0.7 }, bursts: { k: 0.8, c: 0xe0ffe8 }, moon: { dir: [60, 20], r: 0.13, l: 0xdcecc8, s: 0x7a9a78, k: 1 } },
  },
  // the dark vault: no moon; the sky itself turns, a deep blue maelstrom full of hard white stars round a black middle
  'starless-vault': {
    morning: { vortex: { dir: [0, 70], a: 0x101a3a, b: 0x6a8cd8, arms: 4, k: 0.55 }, bursts: { k: 0.5, c: 0xf0f4ff } },
    evening: { vortex: { dir: [0, 70], a: 0x0c1430, b: 0x5a7ad0, arms: 4, k: 0.7 }, bursts: { k: 0.8, c: 0xf0f4ff } },
    night: { vortex: { dir: [0, 75], a: 0x050a1e, b: 0x4a6ae0, arms: 6, k: 0.95 }, bursts: { k: 1, c: 0xffffff } },
  },
  // the storm flats: an electric spiral in the anvil cloud, cold blue-white, starbursts like sparks at night
  'stormglass-flats': {
    morning: { vortex: { dir: [200, 50], a: 0x5a7090, b: 0xe0f0ff, arms: 3, k: 0.4 } },
    evening: { vortex: { dir: 'sun', a: 0x3a4a8a, b: 0xffe6a0, arms: 4, k: 0.6 }, bursts: { k: 0.5, c: 0xe8f4ff } },
    night: { vortex: { dir: [200, 46], a: 0x0a1a4a, b: 0x9ae0ff, arms: 5, k: 0.85 }, bursts: { k: 1, c: 0xeaf6ff }, moon: { dir: [20, 26], r: 0.1, l: 0xe4ecff, s: 0x8a98c0, k: 1 } },
  },
};
// The same sky harder (map design, 29 Nov: Easy is the three times as shown): Medium turns the vortex faster and sits it lower; Hard lower and faster still, and a wall of storm walks along the horizon all run.
// speed: how fast the spiral turns (1 as shown); drop: degrees lower in the sky; storm: the horizon band thickened into a moving wall (c colour, a opacity, h metres tall, v drift speed)
export const SKY_TIERS = {
  desert: { medium: { speed: 1.4, drop: 8 }, hard: { speed: 1.9, drop: 14, storm: { c: 0xd89a68, a: 0.82, h: 170, v: 5 } } },
};
export function skyVibeFor(mapId, time, tier) { const m = SKY_VIBE[mapId], v = (m && m[time]) || null, T = SKY_TIERS[mapId] && SKY_TIERS[mapId][tier]; if (!T) return v;
  const o = Object.assign({}, v || {}); if (o.vortex) o.vortex = Object.assign({}, o.vortex, { speed: T.speed || 1, dir: Array.isArray(o.vortex.dir) ? [o.vortex.dir[0], Math.max(12, o.vortex.dir[1] - (T.drop || 0))] : o.vortex.dir }); if (T.storm) o.storm = T.storm; return o; }
// Each map's great carved face in its edge mountains (owner: "the face in the mountains"): a head cut into the front range facing the middle of the map, its eyes lit at dusk and night.
// carved from the range's own rock; eye: the glow in the sockets after dusk; crown: spires on its brow (0 none); beard: a carved beard in bands; h: its height in metres
export const MOUNTAIN_FACE = {
  desert: { eye: 0xffb347, crown: [0, 5, 1, 3, 7], beard: [0, 1, 2, 0, 3], h: 430, row: { n: 5, az0: 110, step: 10, blank: 0, kindle: [4, 3, 2, 1] }, wear: [0, 2, 0, 1, 0], halo: { gold: 0x4a3620, lit: 0xffcf6a } },       // the Four Graves (map design desert-look.json v4, 29 Nov): the blank fifth face at the end of the row (az -24, the sun stands behind it), four sealers beside it, each with a sun ring cut as a groove in the rock behind the head (halo: its old gold and its lit gold); the bells kindle them from the far end toward the blank face
  // row: n heads az0 + (k - middle) * step degrees round the ridge (the sky's own azimuth, so a sun or moon at az0 sits over the middle head); blank: the uncut one; kindle: the order their eyes light
  'ashen-orchard': { eye: 0xff7a2a, crown: 3, beard: 0, h: 680 },       // the Kiln Mother, ember eyes
  'dawn-causeway': { eye: 0xfff0b0, crown: 7, beard: 0, h: 760 },       // the Sunrise Saint, a halo of seven rays
  'frostbound-archive': { eye: 0x9af0ff, crown: 0, beard: 1, h: 700 },       // the Frozen Archivist, long ice beard
  'kite-steppe': { eye: 0xfff4d0, crown: 0, beard: 0, h: 640 },       // the Wind Giant, calm and open-faced
  sporefen: { eye: 0x9aff7a, crown: 3, beard: 1, h: 660 },       // the Weeping Giant, mossy, green-eyed
  'starless-vault': { eye: 0xeaf0ff, crown: 5, beard: 0, h: 780 },       // the Keeper of the Seam, white-eyed
  'stormglass-flats': { eye: 0xb8ecff, crown: 5, beard: 0, h: 700 },       // the Storm King, eyes like lightning
};
