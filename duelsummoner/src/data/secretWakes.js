// The four secret duelists' ways in and their openings (UNLOCK-16; his tap "Yes, all four", 11 Dec 4:39 PM ET; the Library's duelist-redesign-1129/court/secret-wake-drafts-1211.md).
// Each is done at night (stage 3) before the final boss, once its map is beaten on Hard and the map's hardest Challenges are done; win the fight to earn the duelist, then buy it.
// The opening is how a run AS that duelist starts ("a bit broken"). built: the way in runs in the sim (src/sim/wake.js); opening.built: the opening runs at a run's start.
// Only Thrum is built: the Ashen Orchard and the secret map are not made, and Hush's silent second mouth needs the Frostbound Archive.
export const SECRET_WAKES = {
  thrum: { map: 'desert', mapName: 'The Open Desert', built: true,
    way: 'Ride across the four sealers’ seats in order, one seat per bar, then land on the altar on the next downbeat. Lightning strikes the altar and Thrum steps out.',
    opening: { kind: 'fusion', parents: ['sx-thrum-pendulum-mantis', 'sx-thrum-rod-heron'], text: 'Starts the run with a Fusion already made: Pendulum Mantis and Rod Heron, a bolt on every beat one and three.', built: true, boltBeats: [1, 3], boltBuilt: false } },
  mossmere: { map: 'ashen-orchard', mapName: 'Ashen Orchard', built: false,
    way: 'The Orchard’s Gap offers a wager: give up one summon for the night. Reach the altar with your other summons all alive and the lost one walks out of the trees rotten, with Mossmere behind it.',
    opening: { kind: 'fullHand', summons: 4, deathVenom: true, text: 'Starts with a full hand of four summons, and every summon death spreads Venom from the first minute.', built: false } },
  hush: { map: 'frostbound-archive', mapName: 'Frostbound Archive', built: false,
    way: 'At night the run’s opening mouth opens once more, silent. Ride four bars with no trick (the music drops), then ride into the mouth before it shuts.',
    opening: { kind: 'levelUpFloor', levelUps: 3, floor: 'epic', text: 'The first three level-ups offer only Epic or better.', built: false } },
  gloam: { map: 'secret', mapName: 'The secret map', built: false,
    way: 'Put out the map’s lanterns by riding through them, then sit the empty fifth seat in full dark. The altar is the last light, and Gloam eats it.',
    opening: { kind: 'legendaryPick', choices: 3, text: 'Starts with one Legendary item, picked from three.', built: false } }
};
// Thrum's way, numbers: a seat counts within `seat` m of it while riding; the bar is 4 beats (the sim's beat clock, src/sim/beat.js); the altar landing counts within `altar` m of
// the altar, from `early` sixteenths before the next downbeat to `late` sixteenths after it.
export const THRUM = { seat: 4, altar: 5, early: 1, late: 2, barSteps: 16 };
