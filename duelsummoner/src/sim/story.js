// Story sites (map thread, 29 Nov 5:50 PM ET): each holds one 'story' mark { u, v, y, face, r, read }. Stop at it and the action button reads its line.
// The line is a banner, never a pause; each site's line counts once a run as found (g.storyRead), for the codex and the quests to use later. Pure sim.
import { placeSpec, toWorld } from '../gen/world/places.js';
export const STORY = { reach: 1.5 };       /* metres beyond the mark's own r that still count as at it */
// the story mark the duelist stands at, or null
export function storyNear(g) {
  const PK = g.map && g.map.world && g.map.world.parks, p = g.p; if (!PK || !PK.fixed) return null;
  for (const P of PK.near(p.x, p.z, 0)) { if (P.type !== 'place') continue; const sp = placeSpec(P.kind); if (!sp || !sp.marks) continue;
    for (const m of sp.marks) { if (m.k !== 'story') continue; const w = toWorld(P, m.u, m.v), dx = w[0] - p.x, dz = w[1] - p.z, R = (m.r || 1.6) + STORY.reach;
      if (dx * dx + dz * dz < R * R) return { P, m, id: P.id, x: w[0], z: w[1] }; } }
  return null;
}
export function readStory(g, s) { const S = g.storyRead || (g.storyRead = new Set()), first = !S.has(s.id); S.add(s.id); g.event('banner', s.m.read); g.emit('story', s.x, s.z, first ? 1 : 0, s.id); return first; }
