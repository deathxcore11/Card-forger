// The rarity tap: watches every offer a run deals and writes one JSON line per run (to RARITY_OUT), so tools/rarityreport.mjs can say how
// often each source shows an Epic or a Legendary and when the first one comes. Used by tools/bigbot.mjs (RARITY_OUT=file); reads the game, never changes it.
import { appendFileSync } from 'node:fs';

// what a card is, for the report: its source inside the offer and the rarity on its face
function source(o, c) {
  if (o.type === 'level') return c.kind === 'monster' && c.isNew ? 'summon' : c.kind === 'fusion' ? 'fusion' : c.kind === 'monster' ? 'upgrade' : c.kind === 'coins' ? 'coins' : 'spell';
  if (o.type === 'chest') return o.itemChest ? (o.chest && (o.chest.trophy || o.chest.kind === 'sealed' || o.chest.guaranteed) ? 'chest-elite' : 'chest') : 'cardchest';
  if (o.type === 'blessing') return 'shrine';
  return o.type;
}

export function tap(g) {
  const out = process.env.RARITY_OUT; if (!out) return null;
  const rec = { seed: g.seed, diff: g.difficulty || (g.opts && g.opts.difficulty), offers: [] }, ev = g.event.bind(g);
  g.event = (ty, d) => {
    if (ty === 'offer' && g.offer) {
      const o = g.offer, t = +((g.scTotal || 0) + g.sc).toFixed(1);
      rec.offers.push({ t, st: g.stage | 0, luck: +(g.mods.luck || 0).toFixed(3), c: o.cards.map(c => [source(o, c), c.rarity || 'common']) });
    }
    return ev(ty, d);
  };
  g._rarityTap = rec; return rec;
}
export function tapEnd(g) {
  const rec = g._rarityTap; if (!rec) return;
  rec.end = +((g.scTotal || 0) + g.sc).toFixed(1); rec.stages = g.stage + 1; rec.over = !!g.over;
  appendFileSync(process.env.RARITY_OUT, JSON.stringify(rec) + '\n');
}
