// Which placeable models never stand solid. Everything else with baked art and no ride blocks of its own is solid where it stands (src/data/propBodies.gen.js, made by tools/prop-bodies.mjs).
//   - pickups, pins and markers the rider goes to and through (items, the maker's pins, park pickups, the boon ring, letters, arrival pads, chests, the floating tomb, the objective beam)
//   - the far skyline (never reached) and the sky arena's own rim and underside (the arena has its own wall)
//   - soft or hanging dressing: grass, scrub, ferns, shards, banners, lanterns; and the sand forms and pools with no ride shape yet (a dune is ridden over, never a wall)
const SOFT = /grass|scrub|shards|banner|lantern-string|tumbleweed|fern|dune|ripples|pool/, THROUGH = /^pin-|^pp-pk-|^pp-boon-ring|^pp-letter-|arrival|chest|floating-tomb|^pp-objective$|^pp-checkpoint$|^pp-duelist-meet$/;
export const bodyless = (id, M) => M.cat === 'items' || M.cat === 'skyline' || (M.cat === 'arena' && Math.max(M.w, M.d) > 60) || SOFT.test(id) || THROUGH.test(id) || (M.cat === 'marks' && M.h < 2.2) || M.h < 0.6;
