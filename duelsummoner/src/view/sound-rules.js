// Duel Summoner sound rules (v2, matches the fusion engine data: atkOf(id), FX[id], GN_ROWS).
// One pure function set turns any monster, attack or fusion into cue names. Cue name = file name in ogg/ (add _N for a take, pick at random).
// Tags are compared lower-case, so pass job/element/delivery through .toLowerCase().
export const SOUND_RULES = {
  delivery: { slash:'DL01', charge:'DL03', bolt:'DL04', beam:'DL05', lob:'DL06', burrow:'DL07', plant:'DL08', pulse:'DL10', seeker:'DL11', breath:'DL13', mark:'DL14',
              // engine has no thrust/aura/swarm; aliases kept so older data still sounds
              thrust:'DL02', aura:'DL09', swarm:'DL12' },
  // the remade attacks (11 Dec, signature-attacks-1211): one hit per move, MV_* tuned files (the director tunes them onto the chord at the hit); the element hit still plays on top
  move: { bite:'MV_FANG', slash:'MV_CLAW', sting:'MV_STINGER', charge:'MV_CHARGE', pounce:'MV_POUNCE', roll:'MV_WHEEL', tail:'MV_LASH', grip:'MV_GRIP', grab:'MV_GRIP',
          bolt:'MV_LANCE', beam:'MV_RAY', breath:'MV_BREATH', spit:'MV_SPIT', swarm:'MV_SWARM', seeker:'MV_SEEKER', quills:'MV_QUILLS',
          lob:'MV_MORTAR', dive:'MV_DIVE', drop:'MV_FALL', burrow:'MV_ERUPTION', pulse:'MV_NOVA', plant:'MV_TOTEM' },
  elementHit: { fire:'SF026', lightning:'SF030', ice:'SF031', poison:'SF032', wind:'SF033', earth:'SF034', light:'SF035', dark:'SF036' },
  elementCry: { fire:'CRE01', ice:'CRE02', lightning:'CRE03', poison:'CRE04', wind:'CRE05', earth:'CRE06', light:'CRE07', dark:'CRE08' },
  jobCry: { melee:'CRJ01', ranged:'CRJ02', area:'CRJ03', guard:'CRJ04', support:'CRJ05', trick:'CRJ06' },
  // playbackRate: lower = bigger. Basics by model-id tier digit 1/2/3 (levels 1, 5, 10); fusions by rank 1-4 (Fusion, Greater, Super, Epic); god, secret.
  rateBasic: { 1:1.25, 2:1.0, 3:0.8 },
  rateRank: { 1:0.7, 2:0.62, 3:0.55, 4:0.48 },
  rateGod: 0.45, rateSecret: 0.4,
  // rider overlays at -8 dB after the element sound; null = delivery + element already read
  rider: { heal:'SF082', shield:'NW03', steal_coin:'SF058', mark:'CH05', burst_later:'SF038', reflect:'NW04', net:'NW05', copy:'CH05' },
  // links: what the NEXT layer fires from. A short soft tick marks a chained layer so you hear the chain.
  link: { hit:null, end:null, trail:null, kill:'CH06', nova:'DL10', echo:'CH05' },
  fusion: { assemble:'GR02', graftBeat:'GR01', finish:'BK02', mutation:'CH08', evolve:'BK01', chimera:'NW01', infusion:'NW02' },
  forms: { volley:null, mirror:'NW04', storm:'SF030', giant:'CH07', spiral:null, orbit:null },
};
const lc = s => String(s).toLowerCase();
// cry for a monster: m = { job, els:[...], tier (basics: 1|2|3), rank (fusions 0-4), god?, secret? }
// For a fusion pass the LINE's job (FX[id].line gives the Line's id).
export function crySounds(m, R = SOUND_RULES) {
  const rate = m.secret ? R.rateSecret : m.god ? R.rateGod : m.rank ? R.rateRank[m.rank] : R.rateBasic[m.tier || 2];
  const out = [{ cue: R.jobCry[lc(m.job)], rate, gainDb: 0 }];
  m.els.slice(0, 3).forEach((e, i) => out.push({ cue: R.elementCry[lc(e)], rate: rate * [1, 1.19, 1.5][i], gainDb: -6 - 3 * i }));
  return out;
}
// attack: a = atkOf(id) = { chain:[{d, el, link}], riders:[...], twin? }. One delivery + element per layer, in order, spaced by delay.
export function attackSounds(a, R = SOUND_RULES) {
  const out = []; const gain = [0, -3, -5, -6];
  a.chain.forEach((L, i) => {
    const t = i * 0.12, g = gain[Math.min(i, 3)];
    if (i && R.link[lc(a.chain[i - 1].link)]) out.push({ t, cue: R.link[lc(a.chain[i - 1].link)], gainDb: g - 6, layer: i });
    const mv = L.mv && R.move[lc(L.mv)]; out.push(mv ? { t, cue: mv, gainDb: g, tuned: 1, layer: i, d: R.delivery[lc(L.d)] } : { t, cue: R.delivery[lc(L.d)], gainDb: g, layer: i });       // a move's own hit (d: today's delivery, if the pack lacks the file)
    out.push({ t, cue: R.elementHit[lc(L.el)], gainDb: g - 4, layer: i });
  });
  (a.riders || []).forEach(r => { const c = R.rider[lc(r.k || r)]; if (c) out.push({ t: 0.05, cue: c, gainDb: -8, layer: 0 }); });
  if (a.twin) out.push(...out.slice().map(o => ({ ...o, t: o.t + 0.07, gainDb: o.gainDb - 3 })));
  return out;
}
// fusion moment from FX[id]: newSlots (limbs), hide, grow, mut. Total length = engine length (1.5 s today, 2.5 s if stretched).
export function fusionTimeline(fx, total = 2.5, R = SOUND_RULES) {
  const beats = [...(fx.newSlots || [])]; if (fx.hide) beats.push('hide'); if (fx.grow && fx.grow !== 'none') beats.push('grow');
  const k = total / 2.5, tl = [{ t: 0, cue: R.fusion.assemble }];
  beats.forEach((b, i) => tl.push({ t: (0.9 + i * (1.2 / Math.max(1, beats.length))) * k, cue: R.fusion.graftBeat, take: i % 4 }));
  if (fx.mut) tl.push({ t: 2.0 * k, cue: R.fusion.mutation });
  tl.push({ t: 2.2 * k, cue: R.fusion.finish });
  return tl;
}
