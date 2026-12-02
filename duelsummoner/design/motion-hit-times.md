# Open Desert arena bosses: hit times for sound (animation thread, 1 Dec 2026; BOSS-15 moves added about 4:05 PM ET)

Source: src/view/motion/m3-cast-96-desert-bosses.js (built into src/view/ds-motion.js). Beats are counted from the clip's start, 0-based. "bar" clips start on a bar line, and "now" clips start at once.

## Attacks (start on a bar line)
- `tell` on beat 0.
- Two-beat tells: 4 beats long, the impact lands exactly on beat 2 (beat 3 of that bar).
- One-beat tells (sandwall, rise, opengrave, pillars): 3 beats long, the impact lands on beat 1.
- The full fight data (red zones, damage, answers) is in src/data/fights-desert.json.
- The body is back at rest by the next bar.

| Boss | Clip | Hook at beat 2 (arg) |
|---|---|---|
| Bellwether | toll | toll (toll): the big bell strike, and the sand ring rolls out |
| Bellwether | quake | impact (Quake March): a stamp, then a short ring |
| Bellwether | call | impact (call): the bell rung crosswise, and a husk wave rises |
| Bellwether | sandwall (1-beat tell) | impact (sandwall) on beat 1: it drops its weight and a ring wall of sand rises |
| Bellwether | lash | impact (lash): the chain whips out low, then sweeps a half circle over beat 3 |
| Bellwether | doubletoll (8 beats, below half) | tell (toll) 0, toll (toll) 2, tell (toll2) 4, toll (toll2) 6: two tolls a bar apart |
| Black Sun Colossus | sweep | impact (shadow): the shadow starts to sweep |
| Black Sun Colossus | noon | attack (beam): the black beam fires |
| Black Sun Colossus | fist | impact (Hour Hand): the arm lands (the sheet's Dial slam) |
| Black Sun Colossus | rise (1-beat tell) | impact (obelisks) on beat 1: the shadow walls stand up |
| Black Sun Colossus | pour | attack (scarabs): the dial empties and the swarm streams out |
| Black Sun Colossus | eclipse (below half) | phase (eclipse): it closes its hands over the sun and the arena goes dark |
| Gravedigger | dig | impact (fill): CHANGED, was (grave). The shovel goes in and the earth fills a grave; husks climb out |
| Gravedigger | lantern | attack (call): the lantern swings down and husks rise |
| Gravedigger | moonrise | impact (moon): CHANGED, was (Bone Moon). The moon tips forward and its beam lands |
| Gravedigger | arc | impact (arc): the shovel swings flat round, a half circle over beat 3 |
| Gravedigger | opengrave (1-beat tell) | impact (grave) on beat 1: the grave under the rider drops open |
| Gravedigger | massgrave (below half) | impact (massgrave): the shovel goes in with its whole weight, a ring of graves opens |
| Stone Arbiter | sentence | impact (gavel): the gavel hits the armrest |
| Stone Arbiter | weigh | attack (weigh): the losing pan drops (the sheet's Judgement) |
| Stone Arbiter | cards (spare) | impact (cards): the card ring flies out. CHANGED: this clip was named verdict |
| Stone Arbiter | pillars (1-beat tell) | impact (pillars) on beat 1: the four faces rise |
| Stone Arbiter | maskcall | attack (maskcall): the standing masks shut like mouths, minions come back |
| Stone Arbiter | verdict (below half) | attack (verdict): NEW clip under the old name. The fifth face burns open and its beam sweeps over beat 3 |
| Eldest Glass | turn | attack (turn): it turns over and the sand pours the other way |
| Eldest Glass | hands | impact (hands): twelve arms stab down at once |
| Eldest Glass | wake | attack (eye): the eye opens |

## Reactions (start at once)
- **hurt** (all three, 1 beat): `hit` (chunk) at 0.1 beat.
- Spare clips not in BOSS-15 (no sound needed now): Bellwether quake, Colossus noon, Gravedigger lantern, Arbiter cards.
- **silenced** (Bellwether, 4 beats): `phase` (seal) at 0.32 beat.
- **buried** (Gravedigger, 4 beats): CHANGED. `hit` (shovel) at 0.24 beat, then `phase` (lantern) on beat 2 when the lantern falls. The seal sound now goes on the game's event when the rider breaks the fallen lantern.
- **crack1..crack4** (Stone Arbiter, 2 beats each, masks in break order): `hit` (mask) at 0.1 beat, then `phase` (mask1..4) at 1.1 beats, when the mask falls.

## The fall ("defeat", 8 beats, starts on a bar line)
| Boss | Hooks and beats |
|---|---|
| Bellwether | toll (last) 2, impact 4, ko 6 |
| Black Sun Colossus | roar 1, impact 3, ko 6 |
| Gravedigger | roar 1, impact 3, ko 5 |
| Stone Arbiter | roar 1, impact 3, ko 6 |
| Eldest Glass (16 beats) | roar 2, phase (stream) 6, impact 10, ko 16 |

## Loops
- **idle**:
  - Bellwether: 4 beats. The toll ring pulses on every beat.
  - Colossus: 16 beats. The gnomon ticks on every beat.
  - Gravedigger: 4 beats. The jaw chatters on beats 2 and 4.
- **move**: 2 beats. Footfalls land on every beat.
- **arrival** (16 beats), **half** (8) and **enraged** (2): the shared boss versions in m5-creatures.js. Arrival lands on beat 6 and roars on 10; half changes phase on beat 1 and roars on 6.

## The arena portal (pt-desert, RUN-34)
- **open** (16 beats, starts on a bar line):
  - `tell` (portal) on beat 0.
  - `impact` (dais) on beat 4.
  - `impact` (monoliths) on beat 7.
  - **The big moment:** `phase` (portal_open) on beat 8, the downbeat of bar 3. The vortex ignites and the beam goes up.
- **idle** (4 beats): the vortex and the beam pulse on every beat.
- **enter** (2 beats, starts at once): `phase` (portal_enter) on beat 0.
- **close** (8 beats, starts on a bar line): `phase` (portal_close) on beat 0, `impact` (monoliths) on beat 5.
