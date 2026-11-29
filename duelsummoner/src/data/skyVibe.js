// Each map's sky set piece, per time of day (owner, 29 Nov 11:32 AM ET, with his dark-fantasy clips: "the sky vortex, the cool moon ... all 8 levels need to come to life").
// vortex: a slow banded spiral in the sky (dir: [azimuth deg, elevation deg] or 'sun'; a, b: its dark and light arm colours; arms; k: strength)
// bursts: big four-point starburst stars that twinkle slowly (k: strength, c: colour); moon: a great moon with a sleeping face (dir, r: radius in radians, l, s: lit and shade colours, k)
// Colours: deep blue, indigo, teal, gold and fire orange; the summon violet (b26bff) is never used in a sky. Nothing strobes; with reduce motion the spirals and twinkles hold still.
export const SKY_VIBE = {
  desert: {
    morning: { moon: { dir: [200, 34], r: 0.05, l: 0xf2eef0, s: 0xc8c0cc, k: 0.55 } },
    evening: { vortex: { dir: 'sun', a: 0xd86a4a, b: 0xffd08a, arms: 3, k: 0.42 }, moon: { dir: [215, 30], r: 0.06, l: 0xffe8d0, s: 0xd09a90, k: 0.8 } },
    night: { vortex: { dir: [40, 48], a: 0x16246e, b: 0x5a86ff, arms: 4, k: 0.75 }, bursts: { k: 1, c: 0xe2ecff }, moon: { dir: [210, 26], r: 0.12, l: 0xdfe2f4, s: 0x8c92bc, k: 1 } },
  },
};
export function skyVibeFor(mapId, time) { const m = SKY_VIBE[mapId]; return (m && m[time]) || null; }
// Each map's great carved face in its edge mountains (owner: "the face in the mountains"): a head cut into the front range facing the middle of the map, its eyes lit at dusk and night.
// stone: [lit, mid, dark] rock; eye: the glow in the sockets; crown: spikes on its brow (0 none); beard: a long carved beard; h: its height in metres
export const MOUNTAIN_FACE = {
  desert: { stone: [0xd9a872, 0xb7834f, 0x5e3d2c], eye: 0xffa23a, crown: 5, beard: 1, h: 300 },
};
