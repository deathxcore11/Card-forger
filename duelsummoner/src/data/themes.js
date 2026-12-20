// Map themes (design/themes-v1.md, owner, 27 Nov): one entry per map drives the place, and each time of day overrides part of it. The generator and the view hold no theme in code:
// they read these entries. A run's stages 1, 2 and 3 are the map's morning, evening and night. Colours are hex; the sky is [top, horizon, below]; fog is [near, far] in metres.
// Desert is filled in from the doc; ash is a stand-in second map to prove the system makes a clearly different place (the roster thread writes the other seven).
import { MAP_THEMES } from './themes.gen.js';
export const TIMES = ['morning', 'evening', 'night'];
export const THEMES = {
  desert: {
    id: 'desert', element: 'earth', name: 'The Open Desert',
    ground: { material: 'sand', lit: 0xf0d49a, lee: 0xd0832f, tintA: 0xe9bd6c, tintB: 0xedc67c, glint: 0xffe6a0 },
    wind: { strength: 0.6, ripple: 1, drift: 'sand' },
    landform: { style: 'dunes', ridgeScale: 1, slipFace: 1, riverbeds: 3, basinKillBowl: true },
    edge: { range: 'mesas', bank: 12 },
    kitPrefix: '', sitesPerSeed: 8,       // the desert's baked kit has no map prefix (p-quarter, k-great-spine, f-range, w-palm)
    setpieces: ['k-sunken-aqueduct', 'k-card-tomb-bowl', 'k-great-spine', 'k-ruined-plaza', 'k-spire-oasis', 'k-beam-riverbed', 'k-sunken-gate', 'k-stepped-mesa', 'k-card-slalom', 'k-seal-shrine', 'k-buried-arena', 'k-obelisk-field', 'k-caravan-wreck', 'k-card-lighthouse', 'k-duelists-tomb'], central: 'k-duelists-tomb',
    far: ['f-spire', 'f-ribcage', 'f-gate', 'f-head', 'f-mesa-city', 'f-aqueduct'], farRange: 'f-range', farColours: { sun: 0xc9925e, shade: 0x7d5a78, dark: 0x5e4560 },
    dressing: { density: 0.3, plants: 'warm', kit: ['w-boulder-a', 'w-boulder-b', 'w-boulder-c', 'w-palm', 'w-palm-pair', 'w-deadtree', 'w-column', 'w-column-broken', 'w-wall', 'w-arch', 'w-obelisk', 'w-skull', 'w-ribs', 'w-tent', 'w-cart', 'w-well', 'w-sarcophagus', 'w-banner', 'w-statue-feet'] },       // about 70% less clutter than before (world v3), plants tinted to the warm and violet palette
    enemies: { swarm: ['Dust Husk', 'Sand Skitter', 'Shard Bat'], elite: ['Dune Golem', 'Glass Scorpion', 'Mirage Caster'], ace: ['Elite Dust Husk'], bosses: ['The Stone Arbiter'],
      night: { swarm: ['Grave Husk', 'Sand Wraith'], elite: ['Lantern Scorpion'] }, roles: { 'Sand Skitter': 'interceptor', 'Sand Wraith': 'blocker', 'Glass Scorpion': 'shooter' } },
    music: 'MU03', ambience: 'AM_DESERT', sting: 'MP01',
    times: {
      // the Four Graves look (map design, 29 Nov, park-design/place-mockups-1129/v4/desert-look.json): a peach dawn that stops behind the blank fifth face, a long burning dusk, a bone moon over the graves
      morning: { sun: { color: 0xffdfb6, k: 0.695, elev: 0.35 }, hemi: [0xffe4d7, 0x8c7085, 0.70], sky: [0x8898c7, 0xe5ac94, 0xd4b497], fog: [77, 720], eyes: 0,
        dome: { top: 0x2e4681, mid: 0x957fa8, hor: 0xffbc8b, gnd: 0xe8d0b0, cldL: 0xffdabc, cldS: 0xbf92a1, cover: 0.32, sun: true, shade: 0.155 }, actor: { lift: [0.054, 0.043, 0.068], key: [0.09, 0.082, 0.076] }, groundTint: null },
      evening: { sun: { color: 0xff8a5a, k: 0.62, elev: 0.12 }, hemi: [0xff9a86, 0x4a2a4a, 0.72], sky: [0x3a2a70, 0xff8a5a, 0xd87a58], fog: [80, 630], eyes: 0.6,
        dome: { top: 0x161a58, mid: 0x8a3a44, hor: 0xff6a3a, gnd: 0xd8805a, cldL: 0xffb070, cldS: 0x5a2a5a, cover: 0.4, sun: true, shade: 0.3 }, actor: { lift: [0.30, 0.18, 0.16], key: [0.22, 0.12, 0.14] }, groundTint: [0xf08a5a, 0.24] },
      night: { sun: { color: 0xe4e8ff, k: 0.38, elev: 0.5 }, hemi: [0x6670d8, 0x2a1830, 0.64], sky: [0x0b0f3a, 0x3a2a6a, 0x141a30], fog: [60, 540], eyes: 1,
        dome: { top: 0x0b0f3a, mid: 0x1c1c52, hor: 0x3a2a6a, gnd: 0x0a0e1c, cldL: 0x2a3a5a, cldS: 0x101a30, cover: 0.12, sun: false, shade: 0, mode: 2 }, actor: { lift: [0.16, 0.20, 0.34], key: [0.10, 0.14, 0.28] }, groundTint: [0x3a4a8a, 0.55],
        swap: { swarm: 'night' } }
    }
  },
  ash: {
    id: 'ash', element: 'fire', name: 'The Ashen Reach',
    ground: { material: 'ash', lit: 0x9a8f8a, lee: 0x3e3436, tintA: 0x6e6460, tintB: 0x80756e, glint: 0xff7a3a },
    wind: { strength: 0.45, ripple: 0.5, drift: 'embers' },
    landform: { style: 'terraces', ridgeScale: 0.8, slipFace: 1.4, riverbeds: 2, basinKillBowl: true },
    edge: { range: 'cliffs', bank: 12 },
    setpieces: ['cinder-forge', 'slag-terraces', 'broken-furnace', 'obsidian-slalom', 'ember-shrine-ring'],
    far: ['cardSpire', 'colossusHead', 'sunkenGate', 'ribcage'], farColours: { sun: 0x4a3a3a, shade: 0x1e1418, dark: 0xff5a20 },
    dressing: { density: 0.25, plants: 'charred' },
    enemies: { swarm: ['Cinder Husk', 'Ember Mite'], elite: ['Slag Golem', 'Ash Caster'], ace: ['Elite Cinder Husk'], bosses: ['The Forge Warden'], night: { swarm: ['Coal Wraith'] }, roles: { 'Ember Mite': 'interceptor', 'Coal Wraith': 'blocker' } },
    music: 'MU04', ambience: 'AM_ASHEN', sting: 'MP02',
    times: {
      morning: { sun: { color: 0xffb890, k: 0.5, elev: 0.25 }, hemi: [0xb0a0a0, 0x3a2a2a, 0.7], sky: [0x6a6a78, 0xc8a090, 0x7a6a66], fog: [50, 220],
        dome: { top: 0x5a5a6a, mid: 0x8a7a80, hor: 0xc8a090, gnd: 0x6a5a56, cldL: 0xa89898, cldS: 0x4a4048, cover: 0.85, sun: true, shade: 0.35 }, actor: { lift: [0.24, 0.16, 0.14], key: [0.18, 0.12, 0.12] }, groundTint: null },
      evening: { sun: { color: 0xff6a3a, k: 0.55, elev: 0.08 }, hemi: [0xff7a4a, 0x2a1418, 0.66], sky: [0x3a1a20, 0xd0502a, 0x5a2a20], fog: [45, 200],
        dome: { top: 0x2a1418, mid: 0x7a2a24, hor: 0xe06030, gnd: 0x4a1e18, cldL: 0xa04030, cldS: 0x3a1418, cover: 0.7, sun: true, shade: 0.4 }, actor: { lift: [0.34, 0.14, 0.10], key: [0.26, 0.10, 0.08] }, groundTint: [0xd0502a, 0.3] },
      night: { sun: { color: 0xff5020, k: 0.3, elev: 0.4 }, hemi: [0x6a2a20, 0x0a0608, 0.55], sky: [0x0a0606, 0x3a120c, 0x140808], fog: [40, 180],
        dome: { top: 0x080404, mid: 0x200a08, hor: 0x5a1a0c, gnd: 0x0a0404, cldL: 0x3a140c, cldS: 0x100404, cover: 0.4, sun: false, shade: 0, mode: 2 }, actor: { lift: [0.30, 0.10, 0.06], key: [0.22, 0.08, 0.04] }, groundTint: [0xff4a10, 0.18], swap: { swarm: 'night' } }
    }
  }
};
Object.assign(THEMES, MAP_THEMES);
// the mountain ring at every map's edge (owner, 28 Nov): one unbroken range on every map, each map giving it its own shape (gen/world/world.js mount): step = strata in metres
// (sheer risers, level treads), round = soft table hills (0 to 1), spikes = glass spires in metres, h = height scale
const EDGE_FORMS = { desert: { step: 22 }, ash: { spikes: 60 }, 'ashen-orchard': { step: 9, spikes: 40 }, 'dawn-causeway': { step: 16, h: 0.9 }, 'frostbound-archive': { spikes: 70, h: 1.1 },
  'kite-steppe': { round: 0.85, step: 28, h: 0.8 }, sporefen: { round: 0.7, h: 0.85 }, 'starless-vault': { step: 34, h: 1.15 }, 'stormglass-flats': { spikes: 120 } };
// how each map's range looks from afar (view/horizon.js): snow = snow line in metres over the land; glow = the rock's own light (glowAt gully, crest or peak), stronger at night and never
// flashing (a slow breath, held still with reduce motion); falls = white water down the front faces; mist = a band of cloud between the ranges
const EDGE_LOOKS = { desert: { mist: 0xf0d4a8, mistA: 0.45, mistY: 55 }, ash: { glow: 0xff5a20, glowAt: 'gully', mist: 0x5a4a48, mistA: 0.5 },
  'ashen-orchard': { glow: 0xff6a2a, glowAt: 'gully', glowK: 1.2, mist: 0x6e6460, mistA: 0.55, mistY: 60 }, 'dawn-causeway': { falls: 9, fallsC: 0xfff6ea, glow: 0xffd070, glowAt: 'crest', glowK: 0.5, mist: 0xffe8ee, mistA: 0.5 },
  'frostbound-archive': { snow: 120, glow: 0x8fe8ff, glowAt: 'gully', glowK: 0.45, mist: 0xf4f8ff, mistA: 0.6, falls: 3, fallsC: 0xdff6ff, fallsA: 0.55 }, 'kite-steppe': { falls: 5, mist: 0xf0f6e0, mistA: 0.45, mistY: 60 },
  sporefen: { glow: 0x5affc8, glowAt: 'gully', glowK: 0.9, falls: 4, fallsC: 0xd8ffe8, mist: 0x9ab88a, mistA: 0.6, mistY: 50 }, 'starless-vault': { glow: 0xbfd8ff, glowAt: 'crest', glowK: 0.8, mist: 0x2e2c48, mistA: 0.55 },
  'stormglass-flats': { snow: 230, snowC: 0xe8f2ff, glow: 0x9fd8ff, glowAt: 'peak', glowK: 1.1, mist: 0xc8d4ea, mistA: 0.5 } };
for (const id in EDGE_FORMS) if (THEMES[id]) THEMES[id].edge = Object.assign({}, THEMES[id].edge, { form: EDGE_FORMS[id], look: EDGE_LOOKS[id] || {} });
if (THEMES.sporefen) THEMES.sporefen.water = [0x2f7f86, 0.82]; if (THEMES['dawn-causeway']) THEMES['dawn-causeway'].water = [0xa8e0e8, 0.9];       // the open water of the two water maps: colour and opacity
       // the other seven maps, imported from the roster thread (tools/themes-import.mjs)
export const MAP_IDS = Object.keys(THEMES);
// the theme for a map at a stage: the map entry with that stage's time of day merged on top
export function themeFor(mapId, stage) {
  const M = THEMES[mapId] || THEMES.desert, time = TIMES[Math.max(0, Math.min(2, stage | 0))], T = M.times[time];
  return Object.assign({}, M, { time, now: T, cast: T.swap && T.swap.swarm === 'night' ? Object.assign({}, M.enemies, M.enemies.night) : M.enemies });
}

// the order a map's structures are dealt to sites: the central one first (the generator's site 0), then the rest as listed
export const GYM_KIT = ['p-bowl', 'p-halfpipe', 'p-funbox', 'p-spine', 'p-quarter-tall', 'p-stairs-rail', 'p-gap', 'p-wallride-card', 'p-beam', 'p-aqueduct'];       // the ride gym's plaza pieces (placed by GYM_LAY in gen/world/world.js)
export const kitOrder = T => (T && T.setpieces ? [T.central, ...T.setpieces.filter(k => k !== T.central)].filter(Boolean) : []);
