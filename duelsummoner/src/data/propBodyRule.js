// Which placeable models never stand solid. Everything else with baked art and no ride blocks of its own is solid where it stands (src/data/propBodies.gen.js, made by tools/prop-bodies.mjs).
//   - pickups, pins and markers the rider goes to and through (items, the maker's pins, park pickups, the boon ring, letters, arrival pads, chests, the floating tomb, the objective beam)
//   - the far skyline (never reached) and the sky arena's own rim and underside (the arena has its own wall)
//   - soft or hanging dressing: grass, scrub, ferns, flowers, reeds, lotus, shards, banners, lanterns, hanging vines and rugs on a line (soft flora is ridden through, never a post)
//   - the forms ridden as their own ground (FORM below: src/data/propForms.gen.js), never posts
const SOFT = /grass|scrub|shards|banner|lantern-string|tumbleweed|fern|flowers|reeds|lotus|vines-hang|rug-line|dune|ripples|pool/, THROUGH = /^pin-|^pp-pk-|^pp-boon-ring|^pp-letter-|arrival|chest|floating-tomb|^pp-objective$|^pp-checkpoint$|^pp-duelist-meet$/;
// Which models are ridden as their own ground: the card rides the top of what is drawn, at any turn and scale (a dune, sand ripples, a pool and its rim, a low slab, stepping stones, a channel's corner).
// Wide and low, so the rider goes over them, never round them (owner, 5 Dec: 'some lore and other assets have clipping and skate through it'). Their height grids: tools/prop-bodies.mjs.
export const FORM = /^pp2-(dune-|sand-ripples|pool-|slab-(?!bridge)|stepstones|channel-corner)/;
export const bodyless = (id, M) => FORM.test(id) || M.cat === 'items' || M.cat === 'skyline' || (M.cat === 'arena' && Math.max(M.w, M.d) > 60) || SOFT.test(id) || THROUGH.test(id) || (M.cat === 'marks' && M.h < 2.2) || M.h < 0.6;
