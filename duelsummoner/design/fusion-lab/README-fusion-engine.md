# Fusion engine and attack engine (lab Version 7, 27 Nov 2026)

Reference code, seen running only in the Fusion Lab in a cloud browser. Not tuned. Port the rules, not the drawing code.

## Files
- In the game: `chimera.js` and `fusion.js` now live in `src/lab/` (the app ships src/, not design/); `fusion.js` is the 30 Nov copy with FX_AB2 (all 320 basics) and hm-<id>-N ids. The game's port of the rules is `src/sim/fusion.js` (numbers in `src/data/fusion.js`); the fused bodies run in the block runtime (`src/view/chimera.js`, runtime files in `assets/models/blocks/runtime/`).
- `chimera.js`: helpers (chiBuild, chiBox, chiCols, chiScale, chiName).
- `fusion.js`: `fuse(a, b, rng)` returns the id `fx_<a>__<b>` and registers a model recipe plus `FX[id]`.
- `sim.js`: `atkOf(id)` builds the attack from the fusion tree. `cast`, `hit`, `fire`, `ult` run it. Also the lab enemies.
- `attacks-320.js`: one attack row for each of the 320 basics, with the 3 form ids.

## Body rule (fusion.js)
1. The first parent is the Line and keeps its body. The second is the graft and fills the next free slot: head, wings, tail, arms. No free slot means colour and glow only. Rank cap 4.
2. New in V6. A small graft never replaces a grand limb. If the graft's limb is under 70% of the Line's limb for its body size, the Line keeps its own limb and takes the graft's colours (`FX[id].inf[slot]`).
3. New in V6. When a graft does replace a limb, it is placed joint on joint and scaled to the old limb's size.
4. New in V6. When the Line has no such limb, the engine tries every height and length along the body, presses the joint onto the body surface, and keeps the spot that cuts through the least. Arms sit at the shoulders of a long body and mid-way on an upright one.
5. New in V6. Graft blocks that would sit inside existing blocks are removed, so two surfaces never flicker through each other.
6. New in V6. A grafted head is sized by volume, not by its longest side.
9. New in V7, hybrid bodies. Up to two free limb slots are filled per fusion (`fxSlots`). The graft's body is laid over the Line's at the same size, then: HIDE, part of the Line's body wears the graft's real surface block for block (`FX[id].hide`: saddle, haunch, stripes or patches, fixed by a hash of the id); GROWTH, what the graft's body has that the Line's lacks grows out of the Line (`FX[id].grow`: mantle along the back, rump at the hind end, or none); CREST, a tower, frill, ring or wisp the graft carries rides on the Line's back. The same pair always makes the same creature.
7. Names: newest two graft words, the Line's last word, then Prime at rank 3 and Apex at rank 4.
8. Mutation roll: 80% standard, 15% Twin-Core, 5% Prismatic, from the run's seeded dice.

## Attack rule (sim.js atkOf)
- Attack = chain of layers. Layer 1 is the Line's attack. Each graft's attack is the next layer and fires from the layer before.
- Layers by rank: 1, 2, 3, 4, 4. Layer damage scale: 1, .6, .45, .35. Rank multiplier: 1, 1.25, 1.6, 2, 2.5.
- Link (how a layer fires from the one before), by `pickLink(delivery, key)`: moving carriers hit, end, trail or kill; still carriers hit, nova, echo or kill.
- Form, only for a fusion of two fusions, by hash of the id, at most two: Volley, Mirror, Storm, Giant, Spiral, Orbit.
- Super = Reaction loop. Epic = Keystone by main element. Show-stopper fills on 24 kills.
- Limits kept from the bots: one reaction per enemy per second, four per build per second, strongest ground zone only, Venom 0.15 per stack.
- Bots, one run of 258 creatures, middle power against a basic by rank: 1.9, 3.5, 4.9, 7.4.
