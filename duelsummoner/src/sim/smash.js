// A world that answers back. Natural props (rocks, trees, bones) and camp pieces are solid until something hits them hard enough:
// the card ridden through at speed, a summon's blast, swipe or bolt. A smashed prop stops being solid, throws the enemies beside it, and drops a little XP (sometimes a coin).
// The view hears 'smash' (kind, x, z) and takes the prop off the map in a burst of its own blocks.
import { smashNear } from './colliders.js';
import { dropPickup, PICK_COIN, PICK_XP } from './combat.js';
import { knock } from './fusion.js';
// A park prop the maker made breakable (brk 4: 'Ride through it to smash it in a run') is the rider's alone, drops nothing (the maker's drop 'none') and scores its own points
// (c.pts, handed to each). rider: the card ridden through it. each(c): called for every prop smashed.
export function smashProps(g, x, z, r, rider, each) {
  if (!g.colliders || !g.colliders.big) return 0;
  return smashNear(g.colliders, x, z, r, c => {
    const park = c.brk === 4; g.propsBroken = (g.propsBroken || 0) + 1; g.emit('smash', park ? 3 : c.brk, c.x, c.z);       /* a park prop breaks like a camp piece (sound and burst) */
    if (!park) { dropPickup(g, PICK_XP, c.x, c.y, c.z, 1); if (g.rl() < (c.brk === 3 ? 0.6 : 0.25)) { g.coinShare = 'places'; dropPickup(g, PICK_COIN, c.x + 0.6, c.y, c.z); g.coinShare = null; } }
    if (each) each(c);
    const e = g.en; for (let i = 0; i < e.max; i++) { if (!e.alive[i]) continue; const dx = e.x[i] - c.x, dz = e.z[i] - c.z; if (dx * dx + dz * dz < 9) knock(g, i, dx, dz, 7); }       // the pieces fly: enemies beside it are thrown back
  }, rider);
}
