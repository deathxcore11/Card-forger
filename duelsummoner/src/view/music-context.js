// music-context.js - Duel Summoner contextual music and sound brain (generated 28 Nov by the sound thread; pure data and maths, no audio calls).
// The game tells it what is happening; it answers which files play, at what gain and rate, which sting to fire and exactly when,
// and how to pitch the musical effects so they sit in the key of the music that is playing.
// One rule for the whole game (Randall, 28 Nov): modifiers own speed, XP and scaling; items and boons give abilities only.
//
// Usage (sketch):
//   import * as MC from './music-context.js';
//   const ctx = MC.contextFor('desert', 'evening');            // map key + time of day (stage 1 morning, 2 evening, 3 night)
//   const plan = MC.plan({ scene: 'stage', ctx, mods, speed, gear, overdrive, bossHp, menuLevel });
//   plan.files -> [{ file, gain }]  (start ALL files of plan.set together at a downbeat; afterwards only move gains, on bar lines)
//   plan.rate  -> playbackRate for every music file (same value on all, keeps them locked)
//   const s = MC.sting('fusion', ctx);  s.file, s.at(now, clock) -> the audio time to start it so its hit lands on the grid
//   MC.pitchRate('SF080_3', ctx) -> playbackRate that puts the XP ladder note into the current key
//   A map with a story in sound (the Open Desert first, 29 Nov) has ctx.story: where its bell rings in the loop, where the fifth falls (the silence), its bell
//   stem and its Medium and Hard layers. plan() then also takes difficulty ('easy' | 'medium' | 'hard') and herald (true while the Grave Herald is on the field:
//   the music's bell goes quiet and the director rings his instead). MC.storyTimes(now, clock, ctx) gives the next bell and fifth times.

import { BOSS_MUSIC, ARENA_MUSIC } from '../data/boss-music.js';
export const CONTEXTS = {
 "desert": {
  "code": "MU03",
  "name": "Open Desert",
  "element": "earth",
  "grounds": [
   "SAND"
  ],
  "times": {
   "morning": {
    "root": 52,
    "mode": "bhairav",
    "scale": [
     0,
     1,
     4,
     5,
     7,
     8,
     11
    ],
    "bpm": 84,
    "stage": "MU03_morning_",
    "boss": {
     "prefix": "MB03_morning_",
     "bpm": 102,
     "gate": "The Stone Arbiter",
     "motif": "arbiter"
    },
    "overtime": {
     "file": "MO03_morning",
     "bpm": 113
    },
    "shots": {
     "intro": "MI03_morning",
     "elite": "ML03_morning",
     "fusion": "MF03_morning",
     "victory": "MV03_morning",
     "defeat": "MX03_morning",
     "descent": "MD03_morning"
    },
    "ambience": "AM_DESERT_MORNING",
    "chords": [
     0,
     1,
     5,
     1,
     1,
     5,
     2,
     2,
     0,
     1,
     5,
     1,
     0,
     1,
     0,
     0,
     2,
     3,
     0,
     3,
     3,
     2,
     5,
     3,
     2,
     3,
     0,
     3,
     0,
     1,
     0,
     0
    ],
    "bars": 16,
    "story": {
     "bells": [
      [
       4,
       0
      ],
      [
       6,
       0
      ],
      [
       8,
       0
      ],
      [
       10,
       0
      ]
     ],
     "fifth": [
      12,
      0
     ],
     "stopBeats": 0,
     "hardStopBeats": 4,
     "bellStem": "BL",
     "bellMidi": 52,
     "tiers": {
      "medium": "T1",
      "hard": "T2"
     },
     "drums0": false
    }
   },
   "evening": {
    "root": 50,
    "mode": "phryg",
    "scale": [
     0,
     1,
     4,
     5,
     7,
     8,
     10
    ],
    "bpm": 96,
    "stage": "MU03_evening_",
    "boss": {
     "prefix": "MB03_evening_",
     "bpm": 117,
     "gate": "The Seal Weaver",
     "motif": "weaver"
    },
    "overtime": {
     "file": "MO03_evening",
     "bpm": 130
    },
    "shots": {
     "intro": "MI03_evening",
     "elite": "ML03_evening",
     "fusion": "MF03_evening",
     "victory": "MV03_evening",
     "defeat": "MX03_evening",
     "descent": "MD03_evening"
    },
    "ambience": "AM_DESERT_EVENING",
    "chords": [
     0,
     6,
     5,
     1,
     6,
     5,
     6,
     6,
     0,
     6,
     5,
     1,
     0,
     6,
     0,
     0,
     5,
     6,
     0,
     3,
     6,
     0,
     5,
     3,
     0,
     6,
     0,
     3,
     0,
     6,
     0,
     0
    ],
    "bars": 16,
    "story": {
     "bells": [
      [
       8,
       0
      ],
      [
       9,
       0
      ],
      [
       10,
       0
      ],
      [
       11,
       0
      ]
     ],
     "fifth": [
      12,
      0
     ],
     "stopBeats": 0,
     "hardStopBeats": 4,
     "bellStem": "BL",
     "bellMidi": 50,
     "tiers": {
      "medium": "T1",
      "hard": "T2"
     },
     "drums0": false
    }
   },
   "night": {
    "root": 47,
    "mode": "hmin",
    "scale": [
     0,
     2,
     3,
     5,
     7,
     8,
     11
    ],
    "bpm": 72,
    "stage": "MU03_night_",
    "boss": {
     "prefix": "MB03_night_",
     "bpm": 88,
     "gate": "The Hollow King",
     "motif": "king"
    },
    "overtime": {
     "file": "MO03_night",
     "bpm": 97
    },
    "shots": {
     "intro": "MI03_night",
     "elite": "ML03_night",
     "fusion": "MF03_night",
     "victory": "MV03_night",
     "defeat": "MX03_night",
     "descent": "MD03_night"
    },
    "ambience": "AM_DESERT_NIGHT",
    "chords": [
     0,
     4,
     2,
     3,
     4,
     0,
     3,
     4,
     0,
     4,
     0,
     0,
     0,
     4,
     0,
     0,
     2,
     4,
     4,
     0,
     3,
     4,
     4,
     4,
     2,
     4,
     4,
     0,
     0,
     4,
     0,
     0
    ],
    "bars": 16,
    "story": {
     "bells": [
      [
       11,
       0
      ],
      [
       11,
       1
      ],
      [
       11,
       2
      ],
      [
       11,
       3
      ]
     ],
     "fifth": [
      12,
      0
     ],
     "stopBeats": 1,
     "hardStopBeats": 4,
     "bellStem": "BL",
     "bellMidi": 47,
     "tiers": {
      "medium": "T1",
      "hard": "T2"
     },
     "drums0": true
    }
   }
  }
 },
 "ashen": {
  "code": "MU04",
  "name": "Ashen Orchard",
  "element": "fire",
  "grounds": [
   "ASH"
  ],
  "times": {
   "morning": {
    "root": 47,
    "mode": "dorian",
    "scale": [
     0,
     2,
     3,
     5,
     7,
     9,
     10
    ],
    "bpm": 72,
    "stage": "MU04_morning_",
    "boss": {
     "prefix": "MB04_morning_",
     "bpm": 88,
     "gate": "The Stone Arbiter",
     "motif": "arbiter"
    },
    "overtime": {
     "file": "MO04_morning",
     "bpm": 97
    },
    "shots": {
     "intro": "MI04_morning",
     "elite": "ML04_morning",
     "fusion": "MF04_morning",
     "victory": "MV04_morning",
     "defeat": "MX04_morning",
     "descent": "MD04_morning"
    },
    "ambience": "AM_ASHEN_MORNING",
    "chords": [
     0,
     2,
     0,
     0,
     3,
     3,
     4,
     0,
     4,
     2,
     0,
     1,
     4,
     0,
     0,
     0,
     6,
     4,
     2,
     4,
     0,
     3,
     4,
     0,
     6,
     4,
     2,
     1,
     4,
     0,
     0,
     0
    ],
    "bars": 16
   },
   "evening": {
    "root": 45,
    "mode": "minor",
    "scale": [
     0,
     2,
     3,
     5,
     7,
     8,
     10
    ],
    "bpm": 80,
    "stage": "MU04_evening_",
    "boss": {
     "prefix": "MB04_evening_",
     "bpm": 98,
     "gate": "The Seal Weaver",
     "motif": "weaver"
    },
    "overtime": {
     "file": "MO04_evening",
     "bpm": 108
    },
    "shots": {
     "intro": "MI04_evening",
     "elite": "ML04_evening",
     "fusion": "MF04_evening",
     "victory": "MV04_evening",
     "defeat": "MX04_evening",
     "descent": "MD04_evening"
    },
    "ambience": "AM_ASHEN_EVENING",
    "chords": [
     0,
     2,
     0,
     4,
     5,
     3,
     4,
     0,
     4,
     2,
     0,
     3,
     4,
     0,
     0,
     0,
     6,
     4,
     2,
     4,
     0,
     3,
     4,
     0,
     6,
     4,
     2,
     3,
     4,
     0,
     0,
     0
    ],
    "bars": 16
   },
   "night": {
    "root": 42,
    "mode": "phryg",
    "scale": [
     0,
     1,
     4,
     5,
     7,
     8,
     10
    ],
    "bpm": 62,
    "stage": "MU04_night_",
    "boss": {
     "prefix": "MB04_night_",
     "bpm": 76,
     "gate": "The Hollow King",
     "motif": "king"
    },
    "overtime": {
     "file": "MO04_night",
     "bpm": 84
    },
    "shots": {
     "intro": "MI04_night",
     "elite": "ML04_night",
     "fusion": "MF04_night",
     "victory": "MV04_night",
     "defeat": "MX04_night",
     "descent": "MD04_night"
    },
    "ambience": "AM_ASHEN_NIGHT",
    "chords": [
     0,
     0,
     1,
     6,
     5,
     6,
     0,
     6,
     0,
     0,
     1,
     6,
     0,
     0,
     0,
     0,
     6,
     0,
     3,
     6,
     0,
     0,
     3,
     3,
     6,
     0,
     3,
     6,
     0,
     0,
     0,
     0
    ],
    "bars": 16
   }
  }
 },
 "frost": {
  "code": "MU05",
  "name": "Frostbound Archive",
  "element": "ice",
  "grounds": [
   "ICE",
   "SNOW"
  ],
  "times": {
   "morning": {
    "root": 55,
    "mode": "lydian",
    "scale": [
     0,
     2,
     4,
     6,
     7,
     9,
     11
    ],
    "bpm": 76,
    "stage": "MU05_morning_",
    "boss": {
     "prefix": "MB05_morning_",
     "bpm": 93,
     "gate": "The Stone Arbiter",
     "motif": "arbiter"
    },
    "overtime": {
     "file": "MO05_morning",
     "bpm": 103
    },
    "shots": {
     "intro": "MI05_morning",
     "elite": "ML05_morning",
     "fusion": "MF05_morning",
     "victory": "MV05_morning",
     "defeat": "MX05_morning",
     "descent": "MD05_morning"
    },
    "ambience": "AM_FROST_MORNING",
    "chords": [
     0,
     0,
     5,
     0,
     6,
     6,
     4,
     4,
     5,
     5,
     5,
     0,
     5,
     5,
     0,
     0,
     0,
     4,
     0,
     2,
     1,
     6,
     5,
     6,
     0,
     4,
     0,
     2,
     5,
     5,
     0,
     0
    ],
    "bars": 16
   },
   "evening": {
    "root": 53,
    "mode": "dorian",
    "scale": [
     0,
     2,
     3,
     5,
     7,
     9,
     10
    ],
    "bpm": 88,
    "stage": "MU05_evening_",
    "boss": {
     "prefix": "MB05_evening_",
     "bpm": 107,
     "gate": "The Seal Weaver",
     "motif": "weaver"
    },
    "overtime": {
     "file": "MO05_evening",
     "bpm": 119
    },
    "shots": {
     "intro": "MI05_evening",
     "elite": "ML05_evening",
     "fusion": "MF05_evening",
     "victory": "MV05_evening",
     "defeat": "MX05_evening",
     "descent": "MD05_evening"
    },
    "ambience": "AM_FROST_EVENING",
    "chords": [
     0,
     0,
     3,
     3,
     6,
     6,
     4,
     4,
     0,
     0,
     1,
     0,
     3,
     3,
     0,
     0,
     0,
     4,
     0,
     2,
     3,
     6,
     1,
     6,
     0,
     4,
     0,
     2,
     3,
     3,
     0,
     0
    ],
    "bars": 16
   },
   "night": {
    "root": 50,
    "mode": "minor",
    "scale": [
     0,
     2,
     3,
     5,
     7,
     8,
     10
    ],
    "bpm": 66,
    "stage": "MU05_night_",
    "boss": {
     "prefix": "MB05_night_",
     "bpm": 81,
     "gate": "The Hollow King",
     "motif": "king"
    },
    "overtime": {
     "file": "MO05_night",
     "bpm": 89
    },
    "shots": {
     "intro": "MI05_night",
     "elite": "ML05_night",
     "fusion": "MF05_night",
     "victory": "MV05_night",
     "defeat": "MX05_night",
     "descent": "MD05_night"
    },
    "ambience": "AM_FROST_NIGHT",
    "chords": [
     0,
     3,
     2,
     3,
     4,
     2,
     3,
     4,
     0,
     3,
     2,
     3,
     4,
     0,
     0,
     0,
     5,
     3,
     4,
     0,
     3,
     3,
     4,
     4,
     5,
     3,
     4,
     4,
     0,
     0,
     0,
     0
    ],
    "bars": 16
   }
  }
 },
 "steppe": {
  "code": "MU20",
  "name": "Kite Steppe",
  "element": "wind",
  "grounds": [
   "GRASS"
  ],
  "times": {
   "morning": {
    "root": 52,
    "mode": "lydian",
    "scale": [
     0,
     2,
     4,
     6,
     7,
     9,
     11
    ],
    "bpm": 120,
    "stage": "MU20_morning_",
    "boss": {
     "prefix": "MB20_morning_",
     "bpm": 146,
     "gate": "The Stone Arbiter",
     "motif": "arbiter"
    },
    "overtime": {
     "file": "MO20_morning",
     "bpm": 162
    },
    "shots": {
     "intro": "MI20_morning",
     "elite": "ML20_morning",
     "fusion": "MF20_morning",
     "victory": "MV20_morning",
     "defeat": "MX20_morning",
     "descent": "MD20_morning"
    },
    "ambience": "AM_STEPPE_MORNING",
    "chords": [
     0,
     2,
     5,
     5,
     1,
     1,
     4,
     4,
     0,
     2,
     5,
     4,
     0,
     0,
     0,
     0,
     2,
     4,
     0,
     1,
     6,
     4,
     5,
     4,
     2,
     4,
     0,
     4,
     0,
     0,
     0,
     0
    ],
    "bars": 16
   },
   "evening": {
    "root": 50,
    "mode": "major",
    "scale": [
     0,
     2,
     4,
     5,
     7,
     9,
     11
    ],
    "bpm": 132,
    "stage": "MU20_evening_",
    "boss": {
     "prefix": "MB20_evening_",
     "bpm": 161,
     "gate": "The Seal Weaver",
     "motif": "weaver"
    },
    "overtime": {
     "file": "MO20_evening",
     "bpm": 178
    },
    "shots": {
     "intro": "MI20_evening",
     "elite": "ML20_evening",
     "fusion": "MF20_evening",
     "victory": "MV20_evening",
     "defeat": "MX20_evening",
     "descent": "MD20_evening"
    },
    "ambience": "AM_STEPPE_EVENING",
    "chords": [
     0,
     2,
     5,
     5,
     1,
     3,
     4,
     4,
     0,
     2,
     5,
     4,
     0,
     0,
     0,
     0,
     2,
     4,
     0,
     0,
     1,
     4,
     5,
     4,
     2,
     4,
     0,
     4,
     0,
     0,
     0,
     0
    ],
    "bars": 16
   },
   "night": {
    "root": 47,
    "mode": "dorian",
    "scale": [
     0,
     2,
     3,
     5,
     7,
     9,
     10
    ],
    "bpm": 104,
    "stage": "MU20_night_",
    "boss": {
     "prefix": "MB20_night_",
     "bpm": 127,
     "gate": "The Hollow King",
     "motif": "king"
    },
    "overtime": {
     "file": "MO20_night",
     "bpm": 140
    },
    "shots": {
     "intro": "MI20_night",
     "elite": "ML20_night",
     "fusion": "MF20_night",
     "victory": "MV20_night",
     "defeat": "MX20_night",
     "descent": "MD20_night"
    },
    "ambience": "AM_STEPPE_NIGHT",
    "chords": [
     0,
     1,
     6,
     0,
     6,
     2,
     4,
     4,
     0,
     1,
     6,
     6,
     0,
     0,
     0,
     0,
     0,
     3,
     6,
     0,
     3,
     3,
     4,
     4,
     0,
     3,
     1,
     4,
     0,
     0,
     0,
     0
    ],
    "bars": 16
   }
  }
 },
 "storm": {
  "code": "MU21",
  "name": "Stormglass Flats",
  "element": "lightning",
  "grounds": [
   "GLASS"
  ],
  "times": {
   "morning": {
    "root": 56,
    "mode": "dorian",
    "scale": [
     0,
     2,
     3,
     5,
     7,
     9,
     10
    ],
    "bpm": 118,
    "stage": "MU21_morning_",
    "boss": {
     "prefix": "MB21_morning_",
     "bpm": 144,
     "gate": "The Stone Arbiter",
     "motif": "arbiter"
    },
    "overtime": {
     "file": "MO21_morning",
     "bpm": 159
    },
    "shots": {
     "intro": "MI21_morning",
     "elite": "ML21_morning",
     "fusion": "MF21_morning",
     "victory": "MV21_morning",
     "defeat": "MX21_morning",
     "descent": "MD21_morning"
    },
    "ambience": "AM_STORM_MORNING",
    "chords": [
     0,
     2,
     3,
     3,
     4,
     0,
     4,
     0,
     3,
     6,
     3,
     4,
     0,
     0,
     0,
     0,
     2,
     1,
     3,
     3,
     6,
     0,
     3,
     4,
     0,
     1,
     3,
     4,
     0,
     0,
     0,
     0
    ],
    "bars": 16
   },
   "evening": {
    "root": 54,
    "mode": "phryg",
    "scale": [
     0,
     1,
     4,
     5,
     7,
     8,
     10
    ],
    "bpm": 126,
    "stage": "MU21_evening_",
    "boss": {
     "prefix": "MB21_evening_",
     "bpm": 154,
     "gate": "The Seal Weaver",
     "motif": "weaver"
    },
    "overtime": {
     "file": "MO21_evening",
     "bpm": 170
    },
    "shots": {
     "intro": "MI21_evening",
     "elite": "ML21_evening",
     "fusion": "MF21_evening",
     "victory": "MV21_evening",
     "defeat": "MX21_evening",
     "descent": "MD21_evening"
    },
    "ambience": "AM_STORM_EVENING",
    "chords": [
     0,
     6,
     3,
     3,
     6,
     0,
     6,
     0,
     3,
     6,
     3,
     6,
     0,
     0,
     0,
     0,
     5,
     1,
     5,
     1,
     6,
     0,
     3,
     6,
     5,
     1,
     5,
     6,
     0,
     0,
     0,
     0
    ],
    "bars": 16
   },
   "night": {
    "root": 51,
    "mode": "hmin",
    "scale": [
     0,
     2,
     3,
     5,
     7,
     8,
     11
    ],
    "bpm": 108,
    "stage": "MU21_night_",
    "boss": {
     "prefix": "MB21_night_",
     "bpm": 132,
     "gate": "The Hollow King",
     "motif": "king"
    },
    "overtime": {
     "file": "MO21_night",
     "bpm": 146
    },
    "shots": {
     "intro": "MI21_night",
     "elite": "ML21_night",
     "fusion": "MF21_night",
     "victory": "MV21_night",
     "defeat": "MX21_night",
     "descent": "MD21_night"
    },
    "ambience": "AM_STORM_NIGHT",
    "chords": [
     0,
     4,
     0,
     3,
     4,
     0,
     4,
     4,
     0,
     4,
     0,
     4,
     0,
     0,
     0,
     0,
     2,
     3,
     2,
     2,
     3,
     2,
     4,
     4,
     2,
     3,
     2,
     4,
     0,
     0,
     0,
     0
    ],
    "bars": 16
   }
  }
 },
 "fen": {
  "code": "MU22",
  "name": "Sporefen",
  "element": "poison",
  "grounds": [
   "MUD",
   "WATER"
  ],
  "times": {
   "morning": {
    "root": 49,
    "mode": "todi",
    "scale": [
     0,
     1,
     3,
     6,
     7,
     8,
     11
    ],
    "bpm": 78,
    "stage": "MU22_morning_",
    "boss": {
     "prefix": "MB22_morning_",
     "bpm": 95,
     "gate": "The Stone Arbiter",
     "motif": "arbiter"
    },
    "overtime": {
     "file": "MO22_morning",
     "bpm": 105
    },
    "shots": {
     "intro": "MI22_morning",
     "elite": "ML22_morning",
     "fusion": "MF22_morning",
     "victory": "MV22_morning",
     "defeat": "MX22_morning",
     "descent": "MD22_morning"
    },
    "ambience": "AM_FEN_MORNING",
    "chords": [
     0,
     0,
     6,
     0,
     1,
     1,
     2,
     6,
     0,
     0,
     6,
     0,
     0,
     0,
     0,
     0,
     2,
     2,
     5,
     5,
     6,
     0,
     0,
     6,
     2,
     2,
     5,
     5,
     0,
     0,
     0,
     0
    ],
    "bars": 16
   },
   "evening": {
    "root": 47,
    "mode": "phryg",
    "scale": [
     0,
     1,
     4,
     5,
     7,
     8,
     10
    ],
    "bpm": 86,
    "stage": "MU22_evening_",
    "boss": {
     "prefix": "MB22_evening_",
     "bpm": 105,
     "gate": "The Seal Weaver",
     "motif": "weaver"
    },
    "overtime": {
     "file": "MO22_evening",
     "bpm": 116
    },
    "shots": {
     "intro": "MI22_evening",
     "elite": "ML22_evening",
     "fusion": "MF22_evening",
     "victory": "MV22_evening",
     "defeat": "MX22_evening",
     "descent": "MD22_evening"
    },
    "ambience": "AM_FEN_EVENING",
    "chords": [
     0,
     0,
     6,
     0,
     1,
     1,
     0,
     6,
     0,
     0,
     6,
     0,
     0,
     0,
     0,
     0,
     5,
     6,
     5,
     5,
     3,
     6,
     0,
     6,
     0,
     6,
     5,
     5,
     0,
     0,
     0,
     0
    ],
    "bars": 16
   },
   "night": {
    "root": 44,
    "mode": "hmin",
    "scale": [
     0,
     2,
     3,
     5,
     7,
     8,
     11
    ],
    "bpm": 66,
    "stage": "MU22_night_",
    "boss": {
     "prefix": "MB22_night_",
     "bpm": 81,
     "gate": "The Hollow King",
     "motif": "king"
    },
    "overtime": {
     "file": "MO22_night",
     "bpm": 89
    },
    "shots": {
     "intro": "MI22_night",
     "elite": "ML22_night",
     "fusion": "MF22_night",
     "victory": "MV22_night",
     "defeat": "MX22_night",
     "descent": "MD22_night"
    },
    "ambience": "AM_FEN_NIGHT",
    "chords": [
     0,
     0,
     4,
     0,
     4,
     2,
     4,
     4,
     0,
     0,
     4,
     0,
     0,
     0,
     0,
     0,
     2,
     3,
     4,
     0,
     3,
     3,
     4,
     3,
     2,
     3,
     4,
     2,
     0,
     0,
     0,
     0
    ],
    "bars": 16
   }
  }
 },
 "dawn": {
  "code": "MU23",
  "name": "Dawn Causeway",
  "element": "light",
  "grounds": [
   "MARBLE",
   "WATER"
  ],
  "times": {
   "morning": {
    "root": 57,
    "mode": "major",
    "scale": [
     0,
     2,
     4,
     5,
     7,
     9,
     11
    ],
    "bpm": 92,
    "stage": "MU23_morning_",
    "boss": {
     "prefix": "MB23_morning_",
     "bpm": 112,
     "gate": "The Stone Arbiter",
     "motif": "arbiter"
    },
    "overtime": {
     "file": "MO23_morning",
     "bpm": 124
    },
    "shots": {
     "intro": "MI23_morning",
     "elite": "ML23_morning",
     "fusion": "MF23_morning",
     "victory": "MV23_morning",
     "defeat": "MX23_morning",
     "descent": "MD23_morning"
    },
    "ambience": "AM_DAWN_MORNING",
    "chords": [
     0,
     0,
     4,
     0,
     1,
     1,
     5,
     5,
     0,
     0,
     4,
     4,
     0,
     0,
     0,
     0,
     2,
     2,
     4,
     2,
     1,
     3,
     4,
     4,
     2,
     2,
     1,
     4,
     0,
     0,
     0,
     0
    ],
    "bars": 16
   },
   "evening": {
    "root": 55,
    "mode": "lydian",
    "scale": [
     0,
     2,
     4,
     6,
     7,
     9,
     11
    ],
    "bpm": 100,
    "stage": "MU23_evening_",
    "boss": {
     "prefix": "MB23_evening_",
     "bpm": 122,
     "gate": "The Seal Weaver",
     "motif": "weaver"
    },
    "overtime": {
     "file": "MO23_evening",
     "bpm": 135
    },
    "shots": {
     "intro": "MI23_evening",
     "elite": "ML23_evening",
     "fusion": "MF23_evening",
     "victory": "MV23_evening",
     "defeat": "MX23_evening",
     "descent": "MD23_evening"
    },
    "ambience": "AM_DAWN_EVENING",
    "chords": [
     0,
     0,
     6,
     0,
     1,
     1,
     5,
     5,
     0,
     0,
     4,
     4,
     0,
     0,
     0,
     0,
     2,
     2,
     1,
     6,
     6,
     6,
     4,
     4,
     2,
     2,
     1,
     6,
     0,
     0,
     0,
     0
    ],
    "bars": 16
   },
   "night": {
    "root": 52,
    "mode": "major",
    "scale": [
     0,
     2,
     4,
     5,
     7,
     9,
     11
    ],
    "bpm": 80,
    "stage": "MU23_night_",
    "boss": {
     "prefix": "MB23_night_",
     "bpm": 98,
     "gate": "The Hollow King",
     "motif": "king"
    },
    "overtime": {
     "file": "MO23_night",
     "bpm": 108
    },
    "shots": {
     "intro": "MI23_night",
     "elite": "ML23_night",
     "fusion": "MF23_night",
     "victory": "MV23_night",
     "defeat": "MX23_night",
     "descent": "MD23_night"
    },
    "ambience": "AM_DAWN_NIGHT",
    "chords": [
     0,
     0,
     1,
     1,
     4,
     4,
     0,
     4,
     5,
     0,
     1,
     4,
     5,
     5,
     0,
     0,
     0,
     2,
     3,
     3,
     3,
     3,
     4,
     4,
     0,
     2,
     3,
     4,
     5,
     5,
     0,
     0
    ],
    "bars": 16
   }
  }
 },
 "vault": {
  "code": "MU24",
  "name": "Starless Vault",
  "element": "dark",
  "grounds": [
   "STONE"
  ],
  "times": {
   "morning": {
    "root": 46,
    "mode": "hmin",
    "scale": [
     0,
     2,
     3,
     5,
     7,
     8,
     11
    ],
    "bpm": 62,
    "stage": "MU24_morning_",
    "boss": {
     "prefix": "MB24_morning_",
     "bpm": 76,
     "gate": "The Stone Arbiter",
     "motif": "arbiter"
    },
    "overtime": {
     "file": "MO24_morning",
     "bpm": 84
    },
    "shots": {
     "intro": "MI24_morning",
     "elite": "ML24_morning",
     "fusion": "MF24_morning",
     "victory": "MV24_morning",
     "defeat": "MX24_morning",
     "descent": "MD24_morning"
    },
    "ambience": "AM_VAULT_MORNING",
    "chords": [
     0,
     4,
     5,
     5,
     4,
     0,
     4,
     4,
     0,
     4,
     5,
     5,
     0,
     4,
     0,
     0,
     2,
     4,
     0,
     0,
     3,
     4,
     4,
     5,
     2,
     4,
     0,
     0,
     0,
     4,
     0,
     0
    ],
    "bars": 16
   },
   "evening": {
    "root": 44,
    "mode": "phryg",
    "scale": [
     0,
     1,
     4,
     5,
     7,
     8,
     10
    ],
    "bpm": 68,
    "stage": "MU24_evening_",
    "boss": {
     "prefix": "MB24_evening_",
     "bpm": 83,
     "gate": "The Seal Weaver",
     "motif": "weaver"
    },
    "overtime": {
     "file": "MO24_evening",
     "bpm": 92
    },
    "shots": {
     "intro": "MI24_evening",
     "elite": "ML24_evening",
     "fusion": "MF24_evening",
     "victory": "MV24_evening",
     "defeat": "MX24_evening",
     "descent": "MD24_evening"
    },
    "ambience": "AM_VAULT_EVENING",
    "chords": [
     0,
     6,
     5,
     5,
     1,
     0,
     1,
     6,
     0,
     6,
     5,
     5,
     0,
     6,
     0,
     0,
     5,
     1,
     6,
     0,
     3,
     0,
     6,
     5,
     0,
     1,
     6,
     0,
     0,
     6,
     0,
     0
    ],
    "bars": 16
   },
   "night": {
    "root": 41,
    "mode": "minor",
    "scale": [
     0,
     2,
     3,
     5,
     7,
     8,
     10
    ],
    "bpm": 54,
    "stage": "MU24_night_",
    "boss": {
     "prefix": "MB24_night_",
     "bpm": 66,
     "gate": "The Hollow King",
     "motif": "king"
    },
    "overtime": {
     "file": "MO24_night",
     "bpm": 73
    },
    "shots": {
     "intro": "MI24_night",
     "elite": "ML24_night",
     "fusion": "MF24_night",
     "victory": "MV24_night",
     "defeat": "MX24_night",
     "descent": "MD24_night"
    },
    "ambience": "AM_VAULT_NIGHT",
    "chords": [
     0,
     4,
     0,
     3,
     4,
     2,
     4,
     4,
     0,
     4,
     0,
     4,
     0,
     4,
     0,
     0,
     2,
     3,
     4,
     0,
     3,
     2,
     4,
     4,
     2,
     3,
     4,
     4,
     0,
     4,
     0,
     0
    ],
    "bars": 16
   }
  }
 }
};
export const MENUS = {
 "title": {
  "prefix": "MU01_menu_",
  "root": 50,
  "mode": "dorian",
  "scale": [
   0,
   2,
   3,
   5,
   7,
   9,
   10
  ],
  "bpm": 84,
  "chords": [
   0,
   4,
   2,
   0,
   1,
   6,
   3,
   4,
   0,
   4,
   2,
   0,
   0,
   3,
   0,
   0,
   2,
   0,
   4,
   2,
   6,
   6,
   4,
   6,
   2,
   0,
   4,
   2,
   0,
   3,
   0,
   0
  ],
  "bars": 16
 },
 "select": {
  "prefix": "MU02_menu_",
  "root": 50,
  "mode": "dorian",
  "scale": [
   0,
   2,
   3,
   5,
   7,
   9,
   10
  ],
  "bpm": 84,
  "chords": [
   0,
   4,
   2,
   0,
   1,
   6,
   3,
   4,
   0,
   4,
   2,
   0,
   0,
   3,
   0,
   0,
   2,
   0,
   4,
   2,
   6,
   6,
   4,
   6,
   2,
   0,
   4,
   2,
   0,
   3,
   0,
   0
  ],
  "bars": 16
 },
 "shop": {
  "prefix": "MU12_menu_",
  "root": 50,
  "mode": "dorian",
  "scale": [
   0,
   2,
   3,
   5,
   7,
   9,
   10
  ],
  "bpm": 84,
  "chords": [
   0,
   4,
   2,
   0,
   1,
   6,
   3,
   4,
   0,
   4,
   2,
   0,
   0,
   3,
   0,
   0,
   2,
   0,
   4,
   2,
   6,
   6,
   4,
   6,
   2,
   0,
   4,
   2,
   0,
   3,
   0,
   0
  ],
  "bars": 16
 },
 "duel": {
  "prefix": "MU25_duel_",
  "root": 50,
  "mode": "dorian",
  "scale": [
   0,
   2,
   3,
   5,
   7,
   9,
   10
  ],
  "bpm": 126,
  "chords": [
   0,
   4,
   2,
   0,
   1,
   6,
   3,
   4,
   0,
   4,
   2,
   0,
   0,
   3,
   0,
   0,
   2,
   0,
   4,
   2,
   6,
   6,
   4,
   6,
   2,
   0,
   4,
   2,
   0,
   3,
   0,
   0
  ],
  "bars": 16
 }
};
export const PITCHED = {"CH02_1": 72.0, "CH02_2": 76.0, "CH02_3": 80.0, "CH02_4": 84.0, "GR01_1": 72.0, "GR01_2": 74.0, "GR01_3": 76.0, "GR01_4": 78.0, "NW06": 81.0, "NW07": 88.0, "NW08": 88.0, "NW09": 76.0, "RD07_1": 76.0, "RD07_2": 78.0, "RD07_3": 80.0, "RD08": 79.0, "RD09_1": 71.99, "RD09_2": 75.0, "RD09_3": 78.0, "RD09_4": 81.0, "RD14": 86.0, "SF024_1": 88.0, "SF024_2": 89.0, "SF024_3": 90.0, "SF080_1": 71.99, "SF080_2": 73.99, "SF080_3": 76.0, "SF080_4": 79.0, "SF080_5": 81.0, "SF080_6": 84.01, "SF080_7": 86.0, "SF080_8": 88.01, "SF081_1": 84.01, "SF081_2": 86.01, "SF081_3": 88.01, "SF081_4": 90.01, "SF104": 76.0};          // base pitch (midi) of each musical effect file
export const GEAR_STINGS = {"GU01": {"gear": 2, "hitSeconds": 0.9}, "GU02": {"gear": 3, "hitSeconds": 0.99}, "GU03": {"gear": 4, "hitSeconds": 1.08}, "GU04": {"gear": 5, "hitSeconds": 1.17}, "GU05": {"gear": "overdrive", "hitSeconds": 1.17}, "GD01": {"gear": "drop", "hitSeconds": 0.0}};         // GU01-GU05, GD01 with hitSeconds
export const TONAL = {"BK04_1": 58.58, "BK04_2": 59.65, "BK08_1": 65.32, "BK08_2": 65.32, "BK12": 60.06, "CH05_3": 71.65, "DL08_1": 43.04, "IT01_1": 68.36, "IT01_2": 68.36, "IT02_1": 51.97, "IT02_2": 51.97, "IT03": 38.02, "JB04_1": 43.15, "JB04_2": 43.15, "JB05_1": 63.97, "JB05_2": 63.97, "LG02": 72.06, "LG03": 62.02, "LG09": 47.96, "NE05a_1": 60.06, "NE05a_2": 59.86, "NE06a_1": 59.65, "NE06a_2": 59.65, "NE06b_1": 63.97, "NE06b_2": 63.97, "NE07b_1": 53.6, "NE07b_2": 53.6, "NW03_2": 54.62, "NW03_3": 53.89, "RV03": 62.02, "RV06_1": 64.23, "RV06_2": 64.23, "RV10": 62.02, "RV12": 51.84, "RV13": 45.04, "SF031_4": 79.71, "SF035_1": 67.08, "SF035_2": 67.08, "SF035_3": 67.08, "SF052_1": 53.04, "SF052_2": 53.04, "SF068": 68.2, "SF077_1": 77.88, "SF077_2": 77.88, "SF077_3": 77.88, "SF082_1": 57.04, "SF082_2": 57.04, "SF086_1": 72.06, "SF086_2": 72.06, "SF091": 55.08, "SF092_1": 55.23, "SF092_2": 55.23, "SF092_3": 55.23, "SF097_2": 45.04, "SF101_2": 87.72, "SF107": 84.06, "SF108": 72.06, "SF109": 60.06, "SF110": 60.06, "SF111": 71.96, "SF112_1": 81.04, "SF112_2": 81.04, "SF117": 45.88, "SF120": 51.34, "BK02": 50.02, "CH03": 60.06, "SF022": 48.06, "WP08_1": 88.77, "WP08_2": 67.39, "WP12_3": 53.32, "CRE07_1": 79.08, "CRE07_2": 79.08, "CRE08_1": 45.57, "CRJ01_1": 49.56, "CRJ01_2": 50.67, "CR_FU02_1": 76.77, "CR_FU04": 50.02, "CR_GO03": 59.25, "CR_SM02_2": 90.48, "CR_SM04_1": 76.77, "CR_SM04_2": 77.32, "CR_SM06_2": 84.06, "CR_SM07_1": 79.71, "CR_SM07_2": 80.36, "CR_SM08_1": 60.9, "CR_SM08_2": 60.9, "CR_SM16_2": 76.77, "CR_SX02": 60.69, "SF013_2": 87.72, "MP04": 54.92, "MP07": 60.06, "MP08": 46.86, "LP_METAL_1": 60.69, "LP_METAL_3": 47.45, "LP_WOOD_1": 46.96, "LP_WOOD_2": 46.86, "LP_WOOD_3": 46.96, "LP_GLASS_1": 74.25, "LD_GLASS_1": 74.25, "LP_GLASS_2": 59.65, "LP_GLASS_3": 65.32, "LP_ICE_1": 49.68, "LP_ICE_2": 54.17, "LP_ICE_3": 68.7, "LP_CHAIN_3": 70.48, "LP_GOLD_1": 81.04, "LD_GOLD_1": 74.73, "LP_GOLD_2": 81.04, "LD_GOLD_2": 75.21, "LP_GOLD_3": 81.04, "LD_GOLD_3": 75.21};              // sound effects with a clear pitch (midi, measured): tuned to the chord the band is playing (sfxRate)
export const TIME_OF_STAGE = ['morning', 'evening', 'night'];
export const STEMS = ['A', 'B1', 'B2', 'B3', 'C', 'D', 'E'];
const GEAR_LIFT = [0, 0, 0.015, 0.03, 0.045, 0.06];   // index = gear 1..5 (boss sets only, half of it)
const GEAR_FLOOR = [0, 0, 0, 0.5, 0.5, 1.0];          // pulse floor by gear (0 = slow, .5 = mid, 1 = fast)
const MODS_FLOOR = [0, 0, 0.5, 0.5, 1.0];             // the more you have built, the harder the beat: mods 2 at least the mid pulse, mods 4 the fast one
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export function contextFor(map, time) {
  const m = CONTEXTS[map] || Object.values(CONTEXTS).find(c => c.code === map || c.name === map || c.element === map) || CONTEXTS.desert;
  const t = m.times[time] || m.times.evening;
  return { map: m, key: Object.keys(CONTEXTS).find(k => CONTEXTS[k] === m), time: m.times[time] ? time : 'evening', ...t };
}
export function contextForStage(map, stageIndex) { return contextFor(map, TIME_OF_STAGE[clamp(stageIndex | 0, 0, 2)]); }

// speed 0..1 -> weights for the slow, mid and fast pulse (equal power, never more than two audible)
export function pulseWeights(speed, gear = 1, overdrive = false, mods = 0) {
  const s = overdrive ? 1 : Math.max(clamp(speed, 0, 1), GEAR_FLOOR[clamp(gear | 0, 1, 5)], MODS_FLOOR[clamp(mods | 0, 0, 4)]);
  const a = clamp(s * 2, 0, 1), b = clamp(s * 2 - 1, 0, 1);
  return s < 0.5 ? [Math.cos(a * Math.PI / 2), Math.sin(a * Math.PI / 2), 0] : [0, Math.cos(b * Math.PI / 2), Math.sin(b * Math.PI / 2)];
}
// one tempo for all music files: modifiers and speed lift it a little, gear sets a floor, overdrive goes furthest
// The lift is a key change, not a drift: the band steps up exactly one semitone (a little faster too) when the run is hot (mods 3+, or Flow x4+), two in overdrive.
// Whole semitones keep every stem, sting and tuned effect in a real key; audio.js applies a new rate only on a 4-bar phrase line. Speed never moves the tempo (it moves the pulse).
export const SEMI = Math.pow(2, 1 / 12);
export function tempoRate({ mods = 0, gear = 1, overdrive = false } = {}) {
  if (overdrive) return SEMI * SEMI;
  return (mods | 0) >= 3 || (gear | 0) >= 4 ? SEMI : 1;
}
// what is built (mods) decides how many layers; how well you ride (gear) can only add
export function layerGains({ mods = 0, gear = 1, overdrive = false } = {}) {
  const pulse = mods >= 1 || gear >= 2 ? 1 : 0;
  return { A: 1, pulse, C: mods >= 1 || gear >= 3 ? 1 : 0, D: mods >= 2 || gear >= 4 ? 1 : 0, E: mods >= 3 || gear >= 5 || overdrive ? 1 : 0 };
}

// The whole music answer for this moment. st.park 0..3 and st.duel add the park and world-duel layers on a stage. scene: 'stage' | 'boss' (timed boss) | 'gate' (gate boss) | 'overtime' | 'duel' | 'title' | 'select' | 'shop'
export const TIER = { easy: 0, medium: 1, hard: 2 };       // the game's difficulty; Medium is its base tuning
export function plan(st) {
  const { scene = 'stage', ctx, mods = 0, speed = 0, gear = 1, overdrive = false, bossHp = 1, menuLevel = 0 } = st;
  const files = [];
  if (scene === 'title' || scene === 'select' || scene === 'shop') {      // menuLevel: 0 idle, 1 hover, 2 chosen, 3 confirm or reveal
    const M = MENUS[scene], L = clamp(menuLevel | 0, 0, 3);
    const ph = Math.floor((st.bar | 0) / 16) % 2;       // calm menus (29 Nov): the bed always, the tune on every other 16-bar phrase, a soft pulse only once you touch something
    const g = { A: 1, B1: L >= 1 && L < 3 ? 0.6 : 0, B2: L >= 3 ? 0.7 : 0, B3: 0, C: ph === 0 || L >= 2 ? 0.8 : 0, D: L === 2 ? 0.6 : 0, E: L >= 3 ? 0.7 : 0 };
    for (const s of STEMS) files.push({ file: M.prefix + s, gain: g[s] });
    return { set: scene, sync: 'menu', files, rate: 1, bpm: M.bpm, key: M };   // sync 'menu': title, select and shop share key, tempo, length and chords: switch at the SAME loop offset and they meld
  }
  // The Fifth Seat is a duel. Keep all four guardians on a single clock,
  // the same seven stems from arrival to the last seal. Pulse follows speed,
  // a new voice joins per seal, the high part answers the exposed boss.
  // The player schedules gains on bars and key lifts on phrase boundaries.
  if (scene === 'arena' && !ARENA_MUSIC[st.arenaBoss]) {       // (a keeper with a remade set of its own plays it: the boss block below)
    const M=MENUS.duel, seals=clamp(st.seals|0,0,3);
    const peak=seals===3 || bossHp<.3;
    const pulse=pulseWeights(speed,gear,overdrive,seals);
    const gains={ A:1, B1:pulse[0], B2:pulse[1], B3:pulse[2],
      C:seals>=1 ? 1 : .26, D:seals>=2 ? 1 : 0,
      E:peak ? 1 : st.exposed ? .68 : 0 };
    for (const s of STEMS) files.push({file:M.prefix+s,gain:gains[s]});
    return {set:'arena',files,rate:tempoRate({mods:peak ? 3 : mods,gear,overdrive}),bpm:M.bpm,key:M};
  }
  if (scene === 'duel') {
    const M = MENUS.duel, lg = layerGains({ mods, gear, overdrive }), pw = pulseWeights(speed, gear, overdrive, mods);
    const g = { A: 1, B1: lg.pulse * pw[0], B2: lg.pulse * pw[1], B3: lg.pulse * pw[2], C: lg.C, D: lg.D, E: lg.E };
    for (const s of STEMS) files.push({ file: M.prefix + s, gain: g[s] });
    return { set: 'duel', files, rate: tempoRate({ speed, mods, gear, overdrive }), bpm: M.bpm, key: M };
  }
  if (scene === 'boss' || scene === 'gate' || scene === 'arena') {
    const pre = scene === 'arena' && ARENA_MUSIC[st.arenaBoss] ? ARENA_MUSIC[st.arenaBoss] : ctx.boss.prefix, BM = BOSS_MUSIC[pre], low = bossHp < 0.3, rate = (gear | 0) >= 4 || overdrive || (BM && st.bossPhase2) ? SEMI : 1;       // gear, overdrive and phase two each lift one semitone, never stacked
    if (!BM) {       // a boss set made before the five-stem remake (the other maps): as it was
      const g = { A: 1, B: 1, C: scene === 'gate' ? 1 : 0, E: low || overdrive ? 1 : 0 };
      for (const s of ['A', 'B', 'C', 'E']) files.push({ file: pre + s, gain: g[s] });
      return { set: 'boss:' + pre, files, rate, bpm: ctx.boss.bpm, key: ctx };
    }
    // the remake (BOSS-MUSIC-GUIDE, 20 Dec): watch = the bed and the boss's tune; the fight brings the drive; half health the fury (and the key step); under 30% the climax.
    // A signature hit's tell hushes drive, tune and fury at once (back on the hit's bar line). The rider in danger keeps bed and drive, drops the tune, and the band goes under a low-pass.
    const fight = st.bossEngaged !== false, hush = !!st.bossHush, danger = !!st.riderDanger;
    const g = { A: 1, B: fight && !hush ? 1 : 0, C: hush || danger ? 0 : fight ? 1 : 0.8, D: st.bossPhase2 && !hush ? 1 : 0, E: low || overdrive ? 1 : 0 };
    for (const s of ['A', 'B', 'C', 'D', 'E']) files.push({ file: pre + s, gain: g[s], now: (hush || !!st.bossHushBack) && (s === 'B' || s === 'C' || s === 'D') });       // now: a hush drops them at once, and they come back whole on the hit's bar line (bossHushBack: the bar after)
    return { set: 'boss:' + pre, files, rate, bpm: BM.bpm, key: { ...ctx, root: BM.root, scale: BM.scale, chords: BM.chords, bars: BM.bars, bpm: BM.bpm }, lowpass: danger ? 900 : 0 };
  }
  if (scene === 'overtime') {
    files.push({ file: ctx.overtime.file, gain: 1 });
    return { set: 'overtime:' + ctx.overtime.file, files, rate: overdrive ? SEMI : 1, bpm: ctx.overtime.bpm, key: ctx };
  }
  // park (0..3: medals won in the park you are in) and duel (a rival duel out in the world) add layers made on the same chords and loop, so they lock in
  // LESS IS MORE (Randall 28 Nov night: "too much"): never more than the bed, ONE drum feel and ONE tune at a time, and the tune rests every other phrase.
  // st.bar = bars played in this set (audio.js passes it). A phrase is 16 bars. Melody and counter take turns; the climax only when the run is at its peak.
  // st.heat (0..3, how big the crowd is) brings layers like mods does, but only the build (mods), Flow and a duel change the key: a crowd that comes and goes never moves the key
  const park = clamp(st.park | 0, 0, 3), duel = !!st.duel, Mk = duel ? Math.max(mods, 3) : mods, M = Math.max(Mk, clamp(st.heat | 0, 0, 3)), ph = Math.floor((st.bar | 0) / 16) % 4;
  const pw = pulseWeights(duel ? Math.max(speed, 0.5) : speed, gear, overdrive, Math.max(mods, st.heat | 0)), pk = pw.indexOf(Math.max(...pw));
  const hot = M >= 4 || overdrive || gear >= 5;
  const tune = M < 1 && gear < 3 ? null : hot ? (ph % 2 === 0 ? 'E' : 'C') : [ 'C', null, M >= 2 ? 'D' : 'C', null ][ph];
  const S = ctx.story, tier = typeof st.difficulty === 'number' ? clamp(st.difficulty | 0, 0, 2) : TIER[st.difficulty] ?? 1;
  const drums = M >= 1 || gear >= 2 || !!(S && S.drums0);       // a map's night can bring its beat from the start (the desert's 'driving beat')
  const g = { A: 1, B1: 0, B2: 0, B3: 0, C: 0, D: 0, E: 0 };
  if (drums && !duel) g[['B1', 'B2', 'B3'][pk]] = 0.8;
  if (tune) g[tune] = 0.8;
  for (const s of STEMS) files.push({ file: ctx.stage + s, gain: g[s] });
  for (const [s, v] of [['P1', park >= 1 ? 0.6 : 0], ['P2', 0], ['P3', 0], ['DU', duel ? 0.8 : 0]]) files.push({ file: ctx.stage + s, gain: v, extra: true });
  let gate = null;
  if (S) {       // the map's story: its bell (handed to the Grave Herald while he walks the field), Medium's layer and Hard's layer, and Hard's whole bar of silence
    if (S.bellStem) files.push({ file: ctx.stage + S.bellStem, gain: st.herald ? 0 : 1, extra: true, now: true });       // now: it goes quiet at once when the Herald takes the bell (back on a bar line)
    if (S.tiers) for (const [lv, s] of [[1, S.tiers.medium], [2, S.tiers.hard]]) if (s) files.push({ file: ctx.stage + s, gain: tier >= lv ? 0.8 : 0, extra: true });
    if (tier >= 2 && S.hardStopBeats) gate = { bar: S.fifth[0], beat: S.fifth[1], beats: S.hardStopBeats, loopBars: ctx.bars || 16 };
  }
  files.push({ file: ctx.ambience, gain: 1, ambience: true });      // ambience has no tempo; play at -34 dB under the music
  return { set: 'stage:' + ctx.stage, files, rate: tempoRate({ speed, mods: Mk, gear, overdrive }), bpm: ctx.bpm, key: ctx, gate };       // a duel lifts the key too
}
// the map's story in sound, as audio times: the next bells and the next fifth (the silence after the fourth bell). clock = musicClock() (startTime = the current
// bar's downbeat, bar = bars played in this set). Give the Grave Herald's own bell the bell times, and the Stone Arbiter's first footstep the fifth.
export function storyTimes(now, c, ctx, loops = 1) {
  const S = ctx && ctx.story; if (!S || !c) return { bells: [], fifth: null, beat: 0 };
  const beat = 60 / c.bpm / (c.rate || 1), LB = (ctx.bars || 16) * 4, idx = ((c.bar | 0) % (ctx.bars || 16)) * 4, t0 = c.startTime - idx * beat;      // t0: this loop's start
  const bells = []; let fifth = null;
  for (let k = 0; k <= loops; k++) {
    for (const [b, q] of S.bells) { const t = t0 + (k * LB + b * 4 + q) * beat; if (t > now) bells.push(t); }
    const f = t0 + (k * LB + S.fifth[0] * 4 + S.fifth[1]) * beat; if (f > now && fifth === null) fifth = f;
  }
  return { bells, fifth, beat };
}
// fades: layers in over 1 bar, out over 2 bars, pulse cross-fades over 1 bar; change targets only on a bar line
export const FADE_BARS = { in: 1, out: 2, pulse: 1, setChange: 1 };

// ---- the clock. startTime = audio time the current set started (its downbeat). rate = current playbackRate.
export function beatSec(bpm, rate = 1) { return 60 / bpm / rate; }
export function nextBeat(now, startTime, bpm, rate = 1) { const b = beatSec(bpm, rate); return startTime + Math.ceil((now - startTime) / b - 1e-6) * b; }
export function nextBar(now, startTime, bpm, rate = 1, beats = 4) { const b = beatSec(bpm, rate) * beats; return startTime + Math.ceil((now - startTime) / b - 1e-6) * b; }
export function beatPhase(now, startTime, bpm, rate = 1) { const x = (now - startTime) / beatSec(bpm, rate); return x - Math.floor(x); }   // 0..1, for the world to pulse

// ---- stings. Each returns { file, at(now, clock), hit } where clock = { startTime, bpm, rate }; at() gives the start time so its hit lands on the grid; hit: seconds from its start to its hit at rate 1
// (audio.js uses it to land the hit on a set planned ahead, or on a key change, at the rate the band has then).
export function sting(event, ctx, arg) {
  // stings play at the band's playbackRate (clock.rate) so they stay in its key and tempo; their hit then comes hit / rate after the start
  const land = (hit0, grid) => (now, c) => {
    const hit = hit0 / (c.rate || 1), t = grid === 'bar' ? nextBar(now + hit, c.startTime, c.bpm, c.rate) : grid === 'beat' ? nextBeat(now + hit, c.startTime, c.bpm, c.rate) : now + hit;
    return t - hit;
  };
  switch (event) {
    case 'gearUp': { const f = ['', '', 'GU01', 'GU02', 'GU03', 'GU04'][clamp(arg | 0, 2, 5)]; return { file: f, hit: GEAR_STINGS[f].hitSeconds, at: land(GEAR_STINGS[f].hitSeconds, 'bar') }; }
    case 'overdrive': return { file: 'GU05', hit: GEAR_STINGS.GU05.hitSeconds, at: land(GEAR_STINGS.GU05.hitSeconds, 'bar') };
    case 'gearDrop': return { file: 'GD01', hit: 0, at: land(0, 'beat') };
    case 'fusion': {   // the drop lands on the next downbeat whose chord is home (tonic family), within 2 bars, so the Fusion chord agrees with the band
      const hit0 = 8 * 60 / ctx.bpm;
      return { file: ctx.shots.fusion, hit: hit0, at: (now, c) => {
        const hit = hit0 / (c.rate || 1), bs = 4 * beatSec(c.bpm, c.rate); let t = nextBar(now + hit, c.startTime, c.bpm, c.rate);
        if (ctx.chords) for (let k = 0; k < 3; k++) { const bar = (Math.round((t + k * bs - c.startTime) / bs) + (c.bar | 0)) % ctx.bars; if ([0, 2, 5].includes(ctx.chords[bar * 2])) { t += k * bs; break; } }       // c.bar: the loop's own bar (bars since the set began)
        return t - hit; } };
    }
    case 'elite': return { file: ctx.shots.elite, hit: 0, at: land(0, 'beat') };
    case 'gateBoss': return { file: ctx.shots.intro, hit: 0, at: land(0, 'bar'), thenSet: 'gate', thenAfter: 16 * 60 / ctx.boss.bpm };   // 4 bars, then the gate boss set starts exactly at its end
    case 'bossFall': { const pre = arg && BOSS_MUSIC[arg] ? arg : ctx.boss && ctx.boss.prefix, BM = BOSS_MUSIC[pre]; return BM ? { file: BM.fall, hit: 0, at: land(0, 'beat'), musicOut: 1 } : null; }       // a remade boss falls: its fall sting (a home chord, gong and bell) on the next beat, the set out under it over one beat
    case 'victory': return { file: ctx.shots.victory, hit: 0, at: land(0, 'beat'), musicOut: 1 };   // fade the set out over 1 beat
    case 'defeat': return { file: ctx.shots.defeat, hit: 0, at: land(0, 'now'), musicOut: 0.5 };
    case 'descent': return { file: ctx.shots.descent, hit: 0, at: land(0, 'now') };
    default: return null;
  }
}

// the chord (scale degree) the band is playing at audio time now, from the harmonised plan (2 chords per bar)
export function chordAt(now, clock, ctx) {
  if (!ctx.chords) return 0; const half = 2 * beatSec(clock.bpm, clock.rate);
  const u = 2 * (clock.bar | 0) + Math.floor((now - clock.startTime) / half + 1e-6); return ctx.chords[((u % ctx.chords.length) + ctx.chords.length) % ctx.chords.length];       // clock.bar: bars since the set began at startTime (musicClock); without it every bar read as bar 1
}
// ---- musical effects follow the key. Shift the cue by the smallest move that lands it on a note of the current scale,
// keeping the ladder's shape (all takes of one cue move by the same base shift, then each note snaps to the scale).
export function pitchRate(file, key) {
  const base = PITCHED[file]; if (base == null || !key) return 1;
  const fam = file.replace(/_\d+$/, ''), first = PITCHED[fam + '_1'] ?? base;
  let shift = ((key.root - Math.round(first)) % 12 + 12) % 12; if (shift > 6) shift -= 12;   // move the family so its first note is the tonic
  const target = Math.round(base) + shift, pcs = key.scale.map(s => (key.root + s) % 12);
  let best = target, bd = 99;
  for (let d = -2; d <= 2; d++) { const pc = ((target + d) % 12 + 12) % 12; if (pcs.includes(pc) && Math.abs(d) < bd) { bd = Math.abs(d); best = target + d; } }
  return Math.pow(2, (best - base) / 12);
}
// For effects that do not pitch: quantise their start to the beat when they arrive within 60 ms of it (kills, level up, slams).
export function snapToBeat(now, clock, windowSec = 0.06) {
  const t = nextBeat(now, clock.startTime, clock.bpm, clock.rate); return t - now <= windowSec ? t : now;
}

// ---- tonal sound effects follow the harmony: move the cue (at most 3 semitones) onto the nearest note of the chord playing now, else of the scale.
// deg = chordAt(now, clock, ctx). Hits, chimes, bells, tells and stings then ring with the band instead of against it.
// pre: the rate the caller wants for size or feel (a big creature lower, a crit higher); the result already holds it and lands the heard pitch on the chord.
export function sfxRate(file, key, deg = 0, pre = 1) {
  const raw = TONAL[file]; if (raw == null || !key || !key.scale) return pre; const base = raw + 12 * Math.log2(pre || 1);
  const sc = key.scale, n = sc.length, chord = [0, 2, 4].map(k => (key.root + sc[((deg + k) % n + n) % n]) % 12), scale = sc.map(s => (key.root + s) % 12);
  const from = Math.round(base); let best = null;
  for (const set of [chord, scale]) { for (let d = 0; d <= 3 && best == null; d++) for (const s of [d, -d]) { const pc = ((from + s) % 12 + 12) % 12; if (set.includes(pc)) { best = from + s; break; } } if (best != null) break; }
  return (pre || 1) * Math.pow(2, ((best ?? from) - base) / 12);
}
