// UNLOCK-17 (Bible, Randall 11 Dec 3:35 PM ET): Challenges per map. They open for a map once its sky arena boss is beaten on Hard; the player picks one before a run
// (not a normal run); a Challenge done counts as an Achievement. The desert's first three are his examples; the full list comes from the Bible thread.
// kind: 'flow' (keep Flow above its first step for `sec` seconds in a row), 'kills' (`n` kills before stage 1 ends), 'nohit' (the run is won taking no hit).
export const CHALLENGES = {
  ruins: [       // the desert
    { id: 'flow5',    kind: 'flow',  sec: 300, name: 'Flow Held',    text: 'Keep Flow up for 5 minutes.' },
    { id: 'kills1k',  kind: 'kills', n: 1000,  name: 'Thousand Down', text: '1,000 kills before stage 1 ends.' },
    { id: 'nohit',    kind: 'nohit',           name: 'Untouched',    text: 'Win without taking a hit.' }
  ]
};
export const challengesOf = map => CHALLENGES[map] || [];
export const challengeOf = (map, id) => challengesOf(map).find(c => c.id === id) || null;
