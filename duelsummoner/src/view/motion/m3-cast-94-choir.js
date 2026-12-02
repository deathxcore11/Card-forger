// ---------- Motion cast: The Choir Below, the Sound Under All Music (Court god 4 of 5, the low choir under every map's music). DESIGN ONLY.
// Parts (every skin, same names; a skin lacks some, the engine skips them): card trail legs (the bell skirt with its faces) torso head cape (drowned train) tail (weed) heart (the cracked bell
//   in the chest niche) wings (the TWO RANKS OF ORGAN PIPES behind the head, one part: wings.rx rocks the fan, wings.s fans it wider, wings.sy swells it like an organ) halo (the stave ring behind
//   the head) armL (+x, the front upper arm, hand bell) armR (-x, the back upper arm, hand bell) arm (BOTH lower hands together) held (the tuning fork, in arm's front hand) pend (the five-bell chime,
//   in arm's trailing hand) ringA (the ring of sound round the waist, five arcs, one missing; ringA.s swells it outward) slab (the Fifth Seal under the card, epic skins).
//   Skin pieces, one skin each: jelly pourRing crown (rides the head) veil bowls rose wheelA wheelB stalks bolt aureole.
//   held and pend are their own parts, so every arm move is copied onto them here and the fork and chime stay in the lower hands (the front hand is (11.6, -4, 7.6) from the arm pivot, the
//   trailing hand (-12.6, -9, 3)). arm.rx < 0 lifts both lower hands forward and up (-1.4 is the fork at the chest, level with the chin), arm.rx > 0 swings them down and back.
//   armL.rz > 0 lifts the front hand bell out and up, armR.rz < 0 the back one; armL.rx < 0 / armR.rx < 0 swing a bell toward you.
// How it moves: a congregation in one body. It does not step or hop, it SWAYS (torso.rz, once a bar, like a choir with its eyes shut) and it BREATHES like an organ (torso, pipes and halo swell on
//   a slow tide). The song is four parts, one per beat: the heart bell (bass), the back hand bell (tenor), the front hand bell (alto), the pipes (treble), every beat a different voice
//   swelling while the ring of sound puffs outward. And then the fifth: on every fifth beat it holds ABSOLUTELY still, every extra stops dead, the light draws back, and it listens. Four sounded,
//   one silent, in every clip that has room for it. Colossal: big arcs, long holds, damped bell swings that ring out a bar. Court tempo 62 / 68 / 54.
(function (G) {
'use strict';
const M = G.DSMotion, { poses, merge, osc, TAU, PI } = M;
const B = (b, L) => b / L;
const seq = (list, end) => { const ch = new Set(); for (const p of list) for (const c in p[1]) ch.add(c);
  const last = list[list.length - 1][1]; if (end !== false) for (const c of ch) if (!(c in last)) last[c] = 0; return poses(list, { keep: true }); };
const fnk = (f, n) => { n = n || 200; const k = []; for (let i = 0; i <= n; i++) k.push([i / n, f(i / n), 'l']); return k; };
// add track sets together (a channel in two sets is summed)
const mg = (...sets) => { const o = {}; for (const t of sets) for (const c in t) o[c] = c in o ? ((a, b) => fnk(x => M.at(a, x, 1) + M.at(b, x, 1), 240))(o[c], t[c]) : t[c]; return o; };
const circle = (b0, b1, L, R, dir) => { const px = [[0, 0], [b0 / L, 0]], pz = [[0, 0], [b0 / L, 0]], ry = [[0, 0], [b0 / L, 0]], N = 16;
  for (let i = 1; i <= N; i++) { const u = i / N, s = u * u * (3 - 2 * u), th = TAU * s, t = (b0 + (b1 - b0) * u) / L;
    px.push([t, R * Math.sin(th), 'l']); pz.push([t, dir * R * (1 - Math.cos(th)), 'l']); ry.push([t, -dir * th, 'l']); }
  px.push([1, 0]); pz.push([1, 0]); ry.push([1, -dir * TAU]); return { 'demo.px': px, 'demo.pz': pz, 'demo.ry': ry }; };
// a swell on the given beats: it rises over att beats into the beat and eases away after it (a voice coming in). loop wraps the bar.
const voice = (L, beats, a, o) => { o = o || {}; const att = o.att == null ? .4 : o.att, dec = o.dec == null ? 1.3 : o.dec, loop = !!o.loop;
  return fnk(t => { const b = t * L; let v = 0; for (const k of beats) { let d = b - k; if (loop) d = (((d + att) % L) + L) % L - att; if (d < -att) continue;
    v += d < 0 ? Math.pow(Math.sin(PI / 2 * (1 + d / att)), 2) : Math.exp(-d * dec); } return a * v * (loop ? 1 : Math.min(1, (1 - t) / .14)); }, Math.max(160, Math.round(L * 24))); };
// a bell struck on the given beats: it swings out and rings down (a damped swing, 0 at the strike so nothing snaps)
const swing = (L, beats, a, o) => { o = o || {}; const dec = o.dec == null ? 1.0 : o.dec, ring = o.ring == null ? .7 : o.ring, loop = !!o.loop;
  return fnk(t => { const b = t * L; let v = 0; for (const k of beats) { let d = b - k; if (loop) d = ((d % L) + L) % L; if (d < 0) continue; v += Math.exp(-d * dec) * Math.sin(TAU * ring * d); } return a * v * (loop ? 1 : Math.min(1, (1 - t) / .14)); }, Math.max(200, Math.round(L * 30))); };
// every extra the ten skins can carry, alive on the beat. L beats, k how much, env fades it for a one-shot or silences it on the fifth (so a one-shot starts and ends at rest)
const ex = (L, k, env) => { k = k == null ? 1 : k; const c = Math.max(1, Math.round(L / 4)), T = o => env ? { o, env } : { o };
  return {
    'wings.sy': T([[.014 * k, c, 0]]), 'wings.rz': T([[.02 * k, c, .3]]), 'wings.rx': T([[.025 * k, c, .6]]), 'wings.ry': T([[.03 * k, c, .1]]),
    'halo.rz': T([[.04 * k, c, 0]]), 'halo.s': T([[.012 * k, c, .1]]),
    'ringA.ry': T([[.12 * k, c, 0]]), 'ringA.s': T([[-.035 * k, Math.max(1, Math.round(L)), 0, 2]]),
    'heart.rz': T([[.05 * k, c, .2]]), 'heart.rx': T([[.04 * k, c, .6]]),
    'cape.rz': T([[.07 * k, c, .5]]), 'cape.rx': T([[.06 * k, 2 * c, .1]]), 'tail.ry': T([[.15 * k, c, 0]]), 'tail.rx': T([[.08 * k, 2 * c, .2]]),
    'pend.rx': T([[.1 * k, c, .4]]), 'pend.rz': T([[.06 * k, 2 * c, 0]]), 'held.rz': T([[.03 * k, c, .2]]),
    'arm.rx': T([[.04 * k, c, .5]]), 'arm.ry': T([[.05 * k, c, 0]]),
    'slab.ry': T([[.08 * k, c, 0]]), 'slab.s': T([[.012 * k, c, .25]]),
    'jelly.ry': T([[.15 * k, c, 0]]), 'jelly.rz': T([[.04 * k, 2 * c, .3]]), 'jelly.py': T([[.8 * k, c, .2]]),
    'pourRing.s': T([[.025 * k, 2 * c, 0]]), 'pourRing.rz': T([[.05 * k, c, .4]]),
    'crown.ry': T([[.12 * k, c, 0]]), 'veil.ry': T([[.07 * k, c, .2]]), 'veil.rz': T([[.035 * k, 2 * c, 0]]),
    'bowls.rz': T([[.12 * k, c, 0]]), 'bowls.py': T([[.5 * k, c, .5]]), 'rose.rz': T([[.12 * k, c, .25]]), 'rose.s': T([[.012 * k, c, 0]]),
    'wheelA.rz': T([[.1 * k, c, 0]]), 'wheelB.rz': T([[-.14 * k, c, .3]]), 'stalks.rz': T([[.06 * k, c, 0]]), 'stalks.rx': T([[.05 * k, c, .4]]),
    'bolt.sy': T([[.04 * k, 2 * c, 0]]), 'aureole.rz': T([[.05 * k, c, .1]]), 'aureole.s': T([[.015 * k, c, .5]]) }; };

// held (the fork) and pend (the chime) are separate parts: copy every lower-arm turn onto them so they stay in the hands
function couple(c) {
  const tr = c.tr; if (!(tr['arm.rx'] || tr['arm.ry'] || tr['arm.rz'])) return c;
  const N = 200, g = (ch, t) => tr[ch] ? M.at(tr[ch], t, 1) : 0;
  for (const [part, HAND, K] of [['held', [11.6, -4, 7.6], .3], ['pend', [-12.6, -9, 3], .15]]) {   // K: how much of the arm's turn the fork / chime itself takes (the rest hangs true)
    const out = { px: [], py: [], pz: [], rx: [], ry: [], rz: [] };
    for (let i = 0; i <= N; i++) { const t = i / N, a = g('arm.rx', t), b = g('arm.ry', t), z = g('arm.rz', t);
      let [x, y, w] = HAND, x1 = x * Math.cos(z) - y * Math.sin(z), y1 = x * Math.sin(z) + y * Math.cos(z); x = x1; y = y1;
      x1 = x * Math.cos(b) + w * Math.sin(b); const w1 = -x * Math.sin(b) + w * Math.cos(b); x = x1; w = w1;
      y1 = y * Math.cos(a) - w * Math.sin(a); const w2 = y * Math.sin(a) + w * Math.cos(a); y = y1; w = w2;
      out.px.push(x - HAND[0]); out.py.push(y - HAND[1]); out.pz.push(w - HAND[2]); out.rx.push(a * K); out.ry.push(b * K); out.rz.push(z * K); }
    for (const ax of ['px', 'py', 'pz', 'rx', 'ry', 'rz']) { const ch = part + '.' + ax, old = tr[ch];
      tr[ch] = fnk(t => out[ax][Math.round(t * N)] + (old ? M.at(old, t, 1) : 0), N); } }
  return c;
}
const GL = (base, a) => ({ k: [[0, base]], o: [[-(a == null ? .15 : a), 4, 0, 2]] });
const MEET = 'Put your ear to the sand, rider. Under every song you ever rode to there are four bells and a silence, and the silence is mine to keep. Count with us. Do not ring the fifth.';
const L8 = 8, L20 = 20;

const clips = {
  // ================= presence
  idle: { len: 4, loop: true, q: 'bar', mood: true, name: 'Swaying, breathing in four parts',
    tr: mg(ex(4, 1), {
      'lift.py': osc(.7, 1, 0), 'lift.rx': osc(.015, 1, .25), 'lift.rz': osc(.015, 1, .6), 'rider.rz': osc(.02, 1, 0), 'rider.crouch': { k: [[0, .03]], o: [[-.02, 4, 0, 2]] },
      'torso.rz': osc(.07, 1, .05), 'upper.rz': osc(.03, 1, .2), 'upper.ry': osc(.05, 1, .3), 'torso.sx': osc(.012, 1, 0), 'torso.sz': osc(.012, 1, 0), 'torso.sy': osc(.014, 1, .5),
      'head.ry': osc(.12, 1, .5), 'head.rz': osc(.03, 1, .3), 'head.rx': { k: [[0, .02]], o: [[-.02, 4, .1, 2]] },
      'armL.rz': { k: [[0, .1]], o: [[.03, 1, .1]] }, 'armR.rz': { k: [[0, -.1]], o: [[.03, 1, .6]] }, 'fx.glow': GL(.35, .15) },
      { 'heart.rz': swing(4, [0], .2, { loop: true }), 'heart.s': voice(4, [0], .05, { loop: true }),
        'armR.rz': voice(4, [1], -.16, { loop: true }), 'pend.rx': swing(4, [1], .22, { loop: true }),
        'armL.rz': voice(4, [2], .16, { loop: true }), 'held.rz': swing(4, [2], .05, { ring: 2, dec: 1.6, loop: true }),
        'wings.sy': voice(4, [3], .035, { loop: true }), 'wings.s': voice(4, [3], .03, { loop: true }), 'halo.s': voice(4, [3], .05, { loop: true }), 'head.rx': voice(4, [3], -.07, { loop: true }),
        'ringA.s': voice(4, [0, 1, 2, 3], .07, { loop: true, dec: 2.2 }) }),
    note: 'It sways like a congregation with its eyes shut, the whole tower leaning once a bar, and breathes like an organ. Every beat a different voice swells: the heart bell, the back hand bell, the front hand bell, the pipes, and a ring of sound puffs out from its waist.' },

  fidget_a: { name: 'Four bells, and the fifth held', len: L8, q: 'bar',
    tr: mg(ex(L8, 1, [[0, 0], [B(.7, L8), 1], [B(4.4, L8), 1], [B(4.9, L8), 0], [B(6, L8), 0], [B(6.7, L8), 1], [B(7.3, L8), 1], [1, 0]]), seq([[0, {}],
      [B(.7, L8), { 'torso.sy': .03, 'wings.s': .05, 'ringA.s': -.08, 'armL.rz': .3, 'armR.rz': -.3, 'head.rx': -.1, 'fx.glow': .3 }, 's'],
      [B(1, L8), { 'torso.rx': .08, 'head.rx': .14, 'armL.rz': .35, 'armR.rz': -.35, 'ringA.s': .2, 'fx.glow': 1 }, 'o'],
      [B(2, L8), { 'torso.rx': .02, 'head.rx': .05, 'armR.rz': -1.05, 'armR.rx': -.3, 'head.ry': -.25, 'torso.rz': .08, 'ringA.s': .25, 'fx.glow': 1.1 }, 'o'],
      [B(3, L8), { 'armR.rz': -.3, 'armR.rx': 0, 'armL.rz': 1.05, 'armL.rx': -.3, 'head.ry': .25, 'torso.rz': -.08, 'ringA.s': .3, 'fx.glow': 1.2 }, 'o'],
      [B(4, L8), { 'armR.rz': -.95, 'armL.rz': .95, 'armL.rx': -.1, 'armR.rx': -.1, 'head.ry': 0, 'head.rx': -.3, 'torso.rz': 0, 'torso.rx': -.04, 'wings.s': .16, 'wings.rx': -.2, 'halo.s': .12, 'ringA.s': .4, 'fx.glow': 1.5 }, 'o'],
      [B(4.4, L8), { 'fx.glow': 1.3 }, 's'],
      [B(5, L8), { 'fx.glow': .2, 'fx.dim': .25 }, 's'], [B(6, L8), { 'fx.glow': .2, 'fx.dim': .25 }, 'l'],
      [B(7, L8), { 'armR.rz': -.4, 'armL.rz': .4, 'armL.rx': 0, 'armR.rx': 0, 'head.rx': .08, 'head.ry': .3, 'wings.s': .06, 'wings.rx': 0, 'halo.s': .04, 'ringA.s': .08, 'fx.glow': .3, 'fx.dim': .08 }, 's'], [1, {}, 's']]),
      { 'heart.rz': swing(L8, [1], .3), 'pend.rz': swing(L8, [2], .35), 'held.rz': swing(L8, [3], .07, { ring: 2, dec: 1.6 }), 'wings.sy': voice(L8, [4], .05) }),
    ev: [[B(1, L8), 'glyph'], [B(2, L8), 'glyph'], [B(3, L8), 'glyph'], [B(4, L8), 'glyph']],
    note: 'It counts a song on its own bells: the heart bell, the back hand bell, the front hand bell, then the pipes flare. On the fifth beat everything stops dead and the light draws in, and it holds the silence a whole beat before it breathes out and turns its face to you.' },

  fidget_b: { name: 'Listens to what is under it', len: L8, q: 'bar',
    tr: mg(ex(L8, 1, [[0, 0], [B(.6, L8), 1], [B(4.5, L8), 1], [B(4.9, L8), 0], [B(6, L8), 0], [B(6.6, L8), 1], [B(7.4, L8), 1], [1, 0]]), seq([[0, {}],
      [B(.9, L8), { 'torso.rx': .22, 'head.rx': .35, 'arm.rx': .2, 'armL.rz': .05, 'armR.rz': -.05 }, 's'],
      [B(2, L8), { 'torso.rx': .28, 'head.rx': .4, 'arm.rx': .5, 'fx.glow': .6 }, 's'],
      [B(2.6, L8), { 'arm.rx': .62, 'fx.glow': 1 }, 'i'],
      [B(3.5, L8), { 'arm.rx': -.4, 'torso.rx': .12, 'head.rx': .2 }, 's'],
      [B(4, L8), { 'arm.rx': -1.4, 'torso.rx': .03, 'head.rx': .05, 'head.ry': .5, 'head.rz': -.16, 'torso.rz': -.05, 'armL.rz': .5, 'armR.rz': -.5, 'ringA.s': .1, 'fx.glow': .7 }, 's'],
      [B(5, L8), { 'fx.glow': .15, 'fx.dim': .2 }, 'l'], [B(6, L8), { 'fx.glow': .15, 'fx.dim': .2 }, 'l'],
      [B(6.8, L8), { 'arm.rx': -.5, 'head.ry': -.1, 'head.rz': 0, 'head.rx': -.1, 'torso.rz': 0, 'armL.rz': .3, 'armR.rz': -.3, 'fx.glow': .3, 'fx.dim': .05 }, 's'],
      [B(7.4, L8), { 'wings.s': .08, 'wings.rx': -.1, 'ringA.s': .1, 'arm.rx': -.15, 'head.rx': -.04 }, 's'], [1, {}, 's']]),
      { 'held.rz': swing(L8, [2.6], .12, { ring: 2.2, dec: 1.3 }), 'heart.rz': swing(L8, [2.6], .12) }),
    ev: [[B(2.6, L8), 'glyph']],
    note: 'It bows down over the card and strikes its tuning fork on the edge, then lifts the humming fork to the side of its great head and cocks its face to listen to what sings below it. The fifth beat it does not breathe. Then the pipes shiver, as if something answered, and it turns to look at you.' },

  taunt: { name: 'Holds the fifth at you', len: 2, q: 'beat',
    tr: mg(ex(2, .8, [[0, 0], [.12, 1], [.45, 1], [.55, 0], [.85, 0], [.97, 1], [1, 0]]), seq([[0, {}],
      [.15, { 'head.rx': -.25, 'armL.rz': .9, 'armR.rz': -.9, 'wings.s': .1, 'ringA.s': -.1, 'torso.rx': -.05 }, 's'],
      [.3, { 'head.rx': -.18, 'head.ry': .35, 'armL.rz': 1.25, 'armR.rz': -1.25, 'wings.s': .14, 'wings.rx': -.15, 'ringA.s': .5, 'torso.rx': -.08, 'fx.glow': 1.6 }, 'o'],
      [.5, { 'head.ry': .3, 'fx.glow': .3, 'fx.dim': .25 }, 's'], [.85, { 'head.ry': .3, 'fx.glow': .3, 'fx.dim': .25 }, 'l'], [1, {}, 's']]),
      { 'heart.rz': swing(2, [.5], .25), 'pend.rz': swing(2, [.5], .25) }),
    ev: [[.3, 'taunt']], note: 'It lifts its chin and both hand bells and tolls once at you, and then goes completely still, face turned to you, holding the silent fifth until you flinch.' },

  signature: { name: 'The Fifth Note (signature: four tolls, a quarter turn each, and a silent landing)', len: 3, unit: 'sim', q: 'now', grp: 'Specials',
    tr: mg(ex(3, .9, [[0, 0], [.12, 1], [.68, 1], [.74, 0], [.86, 0], [.97, 1], [1, 0]]), merge(seq([[0, { 'rider.crouch': .1 }],
      [.1, { 'rider.crouch': .3, 'torso.rx': .12, 'head.rx': .22, 'armL.rz': .1, 'armR.rz': -.1, 'wings.s': -.08, 'ringA.s': -.15, 'halo.s': -.04, 'fx.dim': .15 }, 's'],
      [.167, { 'rider.py': 2, 'rider.crouch': -.1, 'torso.rx': -.04, 'head.rx': -.1, 'armL.rz': 1.5, 'armR.rz': -1.5, 'arm.rx': -.6, 'wings.s': .02, 'ringA.s': .25, 'halo.s': .04, 'demo.py': 8, 'fx.glow': 1, 'fx.dim': 0 }, 'o'],
      [.333, { 'rider.py': 4, 'armL.rz': 2.3, 'armR.rz': -2.3, 'arm.rx': -1, 'head.rx': -.25, 'wings.s': .1, 'wings.rx': -.12, 'ringA.s': .45, 'halo.s': .09, 'demo.py': 16, 'fx.glow': 1.4, 'fx.trail': 1 }, 'o'],
      [.5, { 'rider.py': 5, 'board.py': 1.5, 'armL.rz': 2.8, 'armR.rz': -2.8, 'arm.rx': -1.4, 'head.rx': -.4, 'wings.s': .16, 'wings.rx': -.2, 'ringA.s': .65, 'halo.s': .15, 'demo.py': 22, 'fx.glow': 1.8, 'fx.trail': 1.6 }, 'o'],
      [.667, { 'rider.py': 6, 'board.py': 2, 'armL.rz': 3, 'armR.rz': -3, 'arm.rx': -1.55, 'head.rx': -.45, 'wings.s': .22, 'wings.rx': -.26, 'ringA.s': .9, 'halo.s': .22, 'demo.py': 26, 'fx.glow': 2, 'fx.trail': 2 }, 'o'],
      [.72, { 'fx.glow': .3, 'fx.dim': .35, 'fx.trail': 0 }, 's'], [.83, { 'fx.glow': .3, 'fx.dim': .35 }, 'l'],
      [.93, { 'rider.py': 2, 'board.py': .5, 'armL.rz': 1.2, 'armR.rz': -1.2, 'arm.rx': -.5, 'head.rx': -.1, 'wings.s': .06, 'wings.rx': 0, 'ringA.s': .1, 'halo.s': .03, 'demo.py': 8, 'fx.glow': .3, 'fx.dim': .15 }, 'i'],
      [1, {}, 'e']]),
      { 'demo.ry': [[0, 0], [.167, 0], [.24, PI / 2, 'x'], [.333, PI / 2], [.4, PI, 'x'], [.5, PI], [.57, PI * 1.5, 'x'], [.667, PI * 1.5], [.74, TAU, 'x'], [1, TAU]] }),
      { 'heart.rz': swing(3, [.5, 1, 1.5, 2], .3, { dec: .8 }), 'pend.rz': swing(3, [1, 2], .3), 'held.rz': swing(3, [1.5], .08, { ring: 2.2 }), 'wings.sy': voice(3, [2], .05) }),
    ev: [[.1, 'pop'], [.12, 'trick', 'The Fifth Note'], [.167, 'glyph'], [.333, 'glyph'], [.5, 'glyph'], [.667, 'glyph'], [.667, 'element']],
    note: 'It swells up on the tide with every arm rising, and tolls four times on the half beats, the whole body turning a quarter each time until the choir has gone full circle, the ring of sound bigger at every toll. Then the fifth: it hangs at the top dead still, the light drawn in, and sinks back to the card with no sound at all.' },

  story_entrance: { name: 'Out of the Choir Mouth, four bells and the silence', len: L20, q: 'bar', mouthOpen: 4, line: MEET,
    tr: mg(ex(L20, .9, [[0, .3], [B(4, L20), .5], [B(7.5, L20), 1], [B(11.6, L20), 1], [B(12, L20), 0], [B(12.8, L20), 0], [B(13.5, L20), 1], [B(17.6, L20), 1], [B(18, L20), 0], [B(18.9, L20), 0], [B(19.6, L20), .6], [1, 0]]),
      merge(seq([[0, { 'rider.crouch': .5, 'torso.rx': .3, 'head.rx': .45, 'arm.rx': .35, 'wings.s': -.1, 'ringA.s': -.3, 'halo.s': -.06, 'fx.dim': .55 }],
        [B(3, L20), { 'fx.dim': .45 }, 's'], [B(4, L20), { 'rider.crouch': .45, 'head.rx': .4, 'fx.dim': .35 }, 's'],
        [B(6, L20), { 'rider.crouch': .25, 'torso.rx': .14, 'head.rx': .2, 'arm.rx': .15, 'wings.s': -.03, 'ringA.s': -.12, 'halo.s': -.02, 'fx.dim': .12 }, 's'],
        [B(7.3, L20), { 'rider.crouch': 0, 'torso.rx': 0, 'head.rx': -.12, 'arm.rx': 0, 'armL.rz': .5, 'armR.rz': -.5, 'wings.s': .1, 'ringA.s': .15, 'halo.s': .08, 'fx.dim': 0, 'fx.glow': 1 }, 'o'],
        [B(8, L20), { 'armL.rz': .3, 'armR.rz': -.3, 'head.ry': .4, 'upper.ry': .12, 'fx.glow': .5, 'wings.s': .05 }, 's'],
        [B(10, L20), { 'head.ry': .25, 'torso.rz': -.04 }, 's'],
        [B(12, L20), { 'head.ry': 0, 'upper.ry': 0, 'torso.rz': 0, 'armL.rz': .3, 'armR.rz': -.3, 'fx.glow': .25, 'ringA.s': .05 }, 's'],
        [B(12.9, L20), { 'arm.rx': -1.4, 'head.ry': .5, 'head.rz': -.15, 'head.rx': .05, 'torso.rx': .05, 'armL.rz': .8, 'armR.rz': -.8, 'fx.glow': 1 }, 's'],
        [B(13.6, L20), { 'arm.rx': -1.45, 'head.ry': .45, 'head.rz': -.16, 'fx.glow': 1.1 }, 's'],
        [B(14, L20), { 'arm.rx': .55, 'armL.rx': -.6, 'armR.rx': -.6, 'armL.rz': .5, 'armR.rz': -.5, 'torso.rx': .2, 'head.rx': .3, 'head.ry': 0, 'head.rz': 0, 'ringA.s': .35, 'fx.glow': 1.6 }, 'o'],
        [B(15, L20), { 'arm.rx': 0, 'armL.rx': 0, 'armR.rx': -.4, 'armR.rz': -1.7, 'armL.rz': .3, 'torso.rx': .04, 'torso.rz': .06, 'head.rx': -.05, 'head.ry': -.3, 'head.rz': .15, 'ringA.s': .4, 'fx.glow': 1.6 }, 'o'],
        [B(16, L20), { 'armR.rx': 0, 'armR.rz': -.7, 'armL.rx': -.4, 'armL.rz': 1.7, 'torso.rz': -.06, 'head.ry': .3, 'head.rz': -.15, 'ringA.s': .5, 'fx.glow': 1.7 }, 'o'],
        [B(17, L20), { 'armL.rx': 0, 'armL.rz': 2.4, 'armR.rz': -2.4, 'torso.rz': 0, 'torso.rx': -.04, 'arm.rx': -1.2, 'wings.s': .22, 'wings.rx': -.2, 'halo.s': .2, 'head.rx': -.35, 'head.ry': 0, 'head.rz': 0, 'ringA.s': .7, 'fx.glow': 2 }, 'o'],
        [B(17.5, L20), { 'fx.glow': 1.8 }, 's'],
        [B(18, L20), { 'fx.glow': .8, 'fx.dim': .15 }, 's'], [B(19, L20), { 'fx.glow': .8, 'fx.dim': .15 }, 'l'],
        [B(19.4, L20), { 'armL.rz': .6, 'armR.rz': -.6, 'arm.rx': -.4, 'wings.s': .06, 'wings.rx': 0, 'halo.s': .04, 'head.rx': 0, 'ringA.s': .1, 'fx.glow': .3, 'fx.dim': .04 }, 's'], [1, {}, 's']]),
        circle(8, 12, L20, 14, 1)),
      { 'heart.rz': swing(L20, [3, 4, 5, 6, 8, 9, 10, 11, 14, 15, 16, 17], .28, { dec: 1.1 }), 'ringA.s': voice(L20, [3, 4, 5, 6, 8, 9, 10, 11, 14, 15, 16, 17], .06, { dec: 2.2 }),
        'pend.rz': swing(L20, [4, 9, 15], .25), 'held.rz': swing(L20, [5, 10, 16], .06, { ring: 2 }), 'wings.sy': voice(L20, [6, 11, 17], .04) }),
    ev: [[0, 'mouth_rise'], [B(2, L20), 'mouth_part'], [B(4, L20), 'mouth_open'], [B(7, L20), 'mouth_out'], [B(12.9, L20), 'glyph'],
      [B(14, L20), 'summon', 'The Drowned Bell'], [B(15, L20), 'summon', 'The Blind Piper'], [B(16, L20), 'summon', 'The Deep Cantor'], [B(17, L20), 'summon', 'The Organ Leech'], [B(17, L20), 'element']],
    note: 'The Choir rises out of its own singing mouth bowed and dim, four bells tolling as it surfaces and a silent fifth as it rides out. It circles you slowly on four more tolls, stops dead on the silence, lifts its fork to listen to the ground, and then rings four bells that call The Drowned Bell, The Blind Piper, The Deep Cantor and The Organ Leech up out of the floor, one a beat, before the last silence.' },

  select_pose: { name: 'Picked: the choir standing', len: 8, loop: true, q: 'bar',
    tr: mg(ex(8, 1), {
      'lift.py': osc(.9, 2, 0), 'lift.rz': osc(.012, 2, .5), 'rider.crouch': { k: [[0, .03]], o: [[-.02, 8, 0, 2]] }, 'rider.rz': osc(.02, 1, 0),
      'upper.ry': { k: [[0, .3]], o: [[.03, 1, 0]] }, 'torso.rz': osc(.05, 1, 0), 'torso.sy': osc(.014, 2, .2), 'torso.rx': -.02,
      'head.ry': { k: [[0, .38]], o: [[.06, 1, .2]] }, 'head.rx': { k: [[0, -.12]], o: [[-.02, 8, .1, 2]] }, 'head.rz': osc(.03, 2, 0),
      'armL.rz': { k: [[0, .55]], o: [[.05, 2, 0]] }, 'armR.rz': { k: [[0, -.5]], o: [[.05, 2, .3]] }, 'armL.rx': -.25, 'armR.rx': -.2, 'arm.rx': { k: [[0, -.3]] },
      'wings.s': { k: [[0, .07]], o: [[.012, 2, 0]] }, 'halo.s': { k: [[0, .05]], o: [[.01, 2, .2]] }, 'fx.glow': { k: [[0, .8]], o: [[-.25, 8, 0, 2]] } },
      { 'heart.rz': swing(8, [0, 1, 2, 3, 5, 6, 7], .1, { loop: true, dec: 1.6 }), 'ringA.s': voice(8, [0, 1, 2, 3, 5, 6, 7], .1, { loop: true, dec: 2 }),
        'wings.sy': voice(8, [3, 7], .03, { loop: true }) }),
    note: 'Three-quarter to you with both hand bells lifted and the fork held up like a crozier, swaying slow as a congregation. Four beats of the ring of sound puffing out, then a beat where nothing moves, then three more.' },

  summon_in: { name: 'Four voices, one note', len: 2, q: 'beat',
    tr: mg(ex(2, .8, [[0, 0], [.15, 1], [.85, 1], [1, 0]]), seq([[0, {}],
      [.2, { 'armL.rz': .6, 'armR.rz': -.6, 'head.rx': -.2, 'torso.rx': -.04, 'wings.s': .06, 'ringA.s': -.1, 'arm.rx': -.4 }, 's'],
      [.5, { 'armL.rz': .5, 'armR.rz': -.5, 'armL.rx': -.9, 'armR.rx': -.9, 'arm.rx': -1.1, 'head.rx': .1, 'torso.rx': .1, 'wings.s': .16, 'wings.rx': -.15, 'ringA.s': .6, 'halo.s': .1, 'fx.glow': 1.9 }, 'o'],
      [.75, { 'armL.rx': -.4, 'armR.rx': -.4, 'arm.rx': -.6, 'wings.s': .06, 'ringA.s': .2, 'fx.glow': .8 }, 's'], [1, {}, 's']]),
      { 'heart.rz': swing(2, [1], .28) }),
    ev: [[.4, 'glyph'], [.5, 'summon']], note: 'It draws up all four voices, then the heart bell tolls and every hand sweeps forward: the summon rises out of the sound on the beat.' },

  victory: { name: 'Victory: four tolls, the held fifth, the swell', len: 8, q: 'bar',
    tr: mg(ex(8, 1, [[0, 0], [B(.7, 8), 1], [B(4.4, 8), 1], [B(4.9, 8), 0], [B(6, 8), 0], [B(6.5, 8), 1], [B(7.4, 8), 1], [1, 0]]), merge(seq([[0, {}],
      [B(.8, 8), { 'torso.sy': .03, 'wings.s': .04, 'armL.rz': .3, 'armR.rz': -.3, 'head.rx': -.1 }, 's'],
      [B(1, 8), { 'torso.rx': .1, 'head.rx': .1, 'ringA.s': .3, 'fx.glow': 1, 'lift.py': 1 }, 'o'],
      [B(2, 8), { 'torso.rx': 0, 'armR.rz': -1.4, 'head.ry': -.2, 'ringA.s': .35, 'fx.glow': 1.2, 'lift.py': 2 }, 'o'],
      [B(3, 8), { 'armR.rz': -.4, 'armL.rz': 1.4, 'head.ry': .2, 'ringA.s': .4, 'fx.glow': 1.4, 'lift.py': 3 }, 'o'],
      [B(4, 8), { 'armL.rz': 2.7, 'armR.rz': -2.7, 'arm.rx': -1.3, 'head.rx': -.4, 'head.ry': 0, 'wings.s': .2, 'wings.rx': -.2, 'halo.s': .2, 'ringA.s': .5, 'fx.glow': 1.8, 'lift.py': 3.5 }, 'o'],
      [B(4.4, 8), { 'fx.glow': 1.6 }, 's'], [B(5, 8), { 'fx.glow': 1.6 }, 'l'], [B(6, 8), { 'fx.glow': 1.6 }, 'l'],
      [B(6.6, 8), { 'armL.rz': 3, 'armR.rz': -3, 'arm.rx': -1.5, 'head.rx': -.5, 'wings.s': .3, 'wings.rx': -.3, 'halo.s': .3, 'ringA.s': 1, 'fx.glow': 2, 'lift.py': 4 }, 'o'],
      [B(7.4, 8), { 'armL.rz': .5, 'armR.rz': -.5, 'arm.rx': -.4, 'head.rx': -.1, 'wings.s': .08, 'wings.rx': 0, 'halo.s': .06, 'ringA.s': .15, 'fx.glow': .6, 'lift.py': 1.5 }, 's'], [1, {}, 's']]),
      { 'demo.ry': [[0, 0], [B(.9, 8), 0], [B(1.5, 8), PI / 2, 'x'], [B(2, 8), PI / 2], [B(2.5, 8), PI, 'x'], [B(3, 8), PI], [B(3.5, 8), PI * 1.5, 'x'], [B(4, 8), PI * 1.5], [B(4.6, 8), TAU, 'x'], [1, TAU]] }),
      { 'heart.rz': swing(8, [1, 2, 3, 4, 6.6], .3, { dec: .9 }), 'pend.rz': swing(8, [2, 3, 6.6], .3), 'wings.sy': voice(8, [4, 6.6], .05) }),
    ev: [[B(1, 8), 'victory'], [B(2, 8), 'glyph'], [B(3, 8), 'glyph'], [B(4, 8), 'glyph'], [B(6.6, 8), 'glyph'], [B(6.6, 8), 'element']],
    note: 'Four tolls while the whole choir turns a quarter at each, the arms climbing one by one until all four hands are overhead. Then the fifth beat: nothing moves at all, the light held steady. Then everything swells at once, pipes fanned and the ring of sound as wide as it goes, and it settles.' },

  defeat: { name: 'Defeat: the voices fall silent one by one', len: 8, q: 'bar',
    tr: mg(ex(8, .5, [[0, 1], [B(2, 8), .7], [B(4, 8), .35], [B(6.5, 8), 0], [1, 0]]), seq([[0, {}],
      [B(.8, 8), { 'upper.rx': -.25, 'head.rx': -.3, 'torso.rz': -.08, 'board.rx': .2, 'lift.px': -1.6, 'armL.rz': .9, 'armR.rz': -.9, 'wings.rx': -.2, 'fx.dim': .3 }, 'o'],
      [B(2, 8), { 'rider.crouch': .35, 'upper.rx': .2, 'head.rx': .4, 'torso.rz': 0, 'armR.rz': -.2, 'armL.rz': .7, 'board.rx': -.05, 'lift.px': 0, 'lift.py': -2.5, 'ringA.s': -.1, 'wings.s': -.03, 'halo.s': -.04, 'fx.dim': .45, 'fx.trail': -1 }, 's'],
      [B(3.5, 8), { 'rider.crouch': .5, 'upper.rx': .28, 'head.rx': .5, 'armL.rz': .15, 'arm.rx': .3, 'lift.py': -4, 'ringA.s': -.2, 'wings.s': -.06, 'fx.dim': .55 }, 's'],
      [B(5, 8), { 'rider.crouch': .55, 'torso.rx': .35, 'head.rx': .6, 'arm.rx': .55, 'wings.rx': .22, 'lift.py': -5.5, 'ringA.s': -.26, 'fx.dim': .65 }, 's'],
      [B(6.5, 8), { 'rider.crouch': .58, 'torso.rx': .42, 'head.rx': .65, 'lift.py': -7, 'ringA.s': -.3, 'fx.dim': .78 }, 's'],
      [1, { 'lift.py': -7.5, 'fx.dim': .8 }, 's']], false),
      { 'heart.rz': swing(8, [.8, 6.5], .25, { dec: .8 }), 'pend.rz': swing(8, [2], .3, { dec: 1.3 }) }),
    ev: [[B(.5, 8), 'ko'], [B(.8, 8), 'defeat']],
    note: 'Struck down, its bells flung wide, the voices drop out one at a time: the hand bells, the chime, the pipes darkening, the ring of sound closing. It kneels bowed on the sinking dim card, the heart bell tolls once more and then is silent. It stays on the card.' },

  meet_talk: { name: 'Speaking: one endless note', len: 4, loop: true, q: 'bar',
    tr: mg(ex(4, .8), {
      'lift.py': osc(.6, 1, 0), 'rider.crouch': { k: [[0, .03]], o: [[-.02, 4, 0, 2]] }, 'upper.ry': { k: [[0, .14]], o: [[.03, 1, .2]] }, 'torso.rz': osc(.04, 1, 0), 'torso.sy': osc(.012, 1, .5),
      'head.rx': { k: [[0, -.05]], o: [[.05, 1, 0], [-.03, 4, .1, 2]] }, 'head.ry': { k: [[0, .22]], o: [[.08, 1, 0]] }, 'head.rz': osc(.03, 1, .3),
      'armL.rx': { k: [[0, -.7]], o: [[.2, 2, .1]] }, 'armL.rz': { k: [[0, .45]], o: [[.1, 2, 0]] }, 'armL.ry': osc(.2, 2, .3), 'armR.rz': { k: [[0, -.3]], o: [[.04, 1, .5]] },
      'arm.rx': { k: [[0, -.25]] }, 'wings.s': { k: [[0, .03]], o: [[.015, 4, 0, 2]] }, 'fx.glow': GL(.5, .2) },
      { 'ringA.s': voice(4, [0, 1, 2, 3], .05, { loop: true, dec: 2 }), 'heart.rz': swing(4, [0, 2], .1, { loop: true, dec: 1.5 }) }),
    note: 'It speaks the way an organ does: one long note with the pipes swelling on the beat, the great face lifting and lowering with the breath, one hand bell opening toward you and the ring of sound pulsing at its waist.' },

  hit_heavy: { name: 'Hit, heavy (struck like a bell)', len: 1.5, q: 'now', add: true,
    tr: mg(seq([[0, {}],
      [.1, { 'upper.rx': -.3, 'head.rx': -.4, 'head.ry': .3, 'torso.rz': -.1, 'armL.rz': 1.3, 'armR.rz': -1.3, 'board.rx': .3, 'board.ry': .25, 'lift.px': -2.5, 'lift.rx': .15, 'wings.rx': -.3, 'wings.s': .08, 'ringA.s': .45, 'fx.dim': .4 }, 'o'],
      [.35, { 'upper.rx': .1, 'head.rx': -.1, 'head.ry': -.1, 'torso.rz': .04, 'armL.rz': .5, 'armR.rz': -.5, 'board.rx': -.15, 'board.ry': -.1, 'lift.px': 0, 'lift.rx': 0, 'wings.rx': .1, 'wings.s': .03, 'ringA.s': .15, 'fx.dim': .2 }, 's'],
      [.65, { 'board.rx': .04, 'board.ry': 0, 'head.ry': .05, 'ringA.s': 0, 'fx.dim': .05 }, 's'], [1, {}, 'e']]),
      { 'heart.rz': swing(1.5, [.1], .4, { dec: 1.4 }), 'pend.rz': swing(1.5, [.1], .4, { dec: 1.5 }), 'torso.sy': swing(1.5, [.1], -.03, { dec: 1.8, ring: 1.4 }), 'wings.rz': swing(1.5, [.1], .08, { dec: 1.6, ring: 1.4 }) }),
    ev: [[.05, 'hit', 'heavy']], note: 'The blow rings through it like a bell: it barely moves, but the heart bell, the chime and the pipes all shudder and ring on, a ring of sound shocked out of its waist.' },

  // ================= shared moves it does its own way
  cruise: { name: 'Cruise, on the tide', len: 2, loop: true, q: 'beat', mood: true,
    tr: mg(ex(2, .9), { 'lift.py': osc(.9, 1, 0), 'lift.rx': osc(.03, 1, .25), 'lift.rz': osc(.02, 1, .1), 'rider.crouch': { k: [[0, .08]], o: [[-.03, 2, 0, 2]] },
      'torso.rx': { k: [[0, .1]], o: [[-.02, 2, .05, 2]] }, 'torso.rz': osc(.05, 1, 0), 'upper.ry': osc(.04, 1, .3), 'head.ry': osc(.1, 1, .2),
      'armL.rz': { k: [[0, .35]], o: [[.05, 1, 0]] }, 'armR.rz': { k: [[0, -.35]], o: [[.05, 1, .4]] }, 'armL.rx': osc(-.08, 1, 0), 'arm.rx': { k: [[0, -.2]], o: [[.05, 1, .3]] },
      'ringA.s': voice(2, [0, 1], .06, { loop: true, dec: 2 }), 'wings.sy': osc(.02, 1, .3), 'fx.trail': .7 }),
    note: 'It does not ride so much as drift: a slow tidal swell under the card, leaning a little forward, both hand bells out and swaying, the ring of sound puffing on every beat.' },

  hurt_idle: { name: 'Idle, low on life (a voice has dropped out)', len: 4, loop: true, q: 'bar',
    tr: mg(ex(4, .5), { 'lift.py': osc(.4, 1, 0), 'rider.crouch': { k: [[0, .15]], o: [[-.03, 2, 0, 2]] }, 'torso.rx': { k: [[0, .28]], o: [[.03, 2, .1, 2]] }, 'torso.rz': osc(.04, 1, 0),
      'head.rx': { k: [[0, .3]] }, 'head.ry': osc(.06, 1, .3), 'armL.rz': .1, 'armR.rz': -.05, 'arm.rx': .3, 'wings.s': -.06, 'wings.rx': .12, 'ringA.s': -.2, 'halo.s': -.05, 'fx.dim': .3 },
      { 'heart.rz': swing(4, [0], .12, { loop: true, dec: 1.2 }) }),
    note: 'Bowed and heavy, one voice gone out of the chord: the pipes sag, the ring of sound is thin, the hands hang low, and only the heart bell still tolls once a bar.' },

  land: { name: 'Land, the whole bell rings', len: 1, unit: 'beat', q: 'now',
    tr: mg(seq([[0, { 'demo.py': 3 }], [.12, { 'demo.py': 0, 'rider.crouch': .2, 'lift.py': -1.2, 'torso.sy': -.03, 'torso.rx': .06, 'armL.rz': .5, 'armR.rz': -.5, 'ringA.s': .4, 'fx.glow': .8 }, 'i'],
      [.45, { 'rider.crouch': .05, 'lift.py': .3, 'torso.sy': .01, 'armL.rz': .25, 'armR.rz': -.25, 'ringA.s': .15, 'fx.glow': .3 }, 'o'], [1, {}, 'e']]), { 'heart.rz': swing(1, [.12], .25, { dec: 2 }) }),
    ev: [[.12, 'land', 'light']], note: 'It settles onto the card with a soft toll: the skirt gives a little, the heart bell swings and a ring of sound spreads from its waist.' },
  land_heavy: { name: 'Land, heavy (a great bell struck)', len: 1.5, unit: 'beat', q: 'now',
    tr: mg(seq([[0, { 'demo.py': 8 }], [.12, { 'demo.py': 0, 'rider.crouch': .4, 'lift.py': -2.6, 'torso.sy': -.06, 'torso.rx': .12, 'head.rx': .15, 'armL.rz': .9, 'armR.rz': -.9, 'arm.rx': .2, 'wings.rx': -.15, 'ringA.s': .9, 'fx.glow': 1.6 }, 'i'],
      [.45, { 'rider.crouch': .1, 'lift.py': .6, 'torso.sy': .02, 'armL.rz': .4, 'armR.rz': -.4, 'arm.rx': 0, 'wings.rx': .05, 'ringA.s': .3, 'fx.glow': .6 }, 'o'], [1, {}, 'e']]),
      { 'heart.rz': swing(1.5, [.18], .4, { dec: 1.5 }), 'pend.rz': swing(1.5, [.18], .35, { dec: 1.5 }), 'wings.rz': swing(1.5, [.18], .07, { dec: 1.6, ring: 1.4 }) }),
    ev: [[.12, 'land', 'heavy']], note: 'A great bell struck: the skirt sinks, the hand bells fly out wide, a thick ring of sound rolls out across the ground and the heart bell tolls on.' },

  kickflip: { name: 'Kickflip (the card rolls under a held pose)', len: 1.5, unit: 'sim', q: 'now', wrap: true,
    tr: mg(merge(seq([[0, { 'rider.crouch': .15 }], [.1, { 'rider.crouch': .3, 'torso.rx': .1, 'armL.rz': .6, 'armR.rz': -.6, 'wings.s': -.04, 'ringA.s': -.1 }, 's'],
      [.2, { 'rider.py': 2, 'rider.crouch': -.1, 'armL.rz': 1.8, 'armR.rz': -1.8, 'arm.rx': -.8, 'wings.s': .06, 'ringA.s': .3, 'demo.py': 5 }, 'o'],
      [.42, { 'rider.py': 4.5, 'rider.crouch': .1, 'board.py': 1.6, 'armL.rz': 2.4, 'armR.rz': -2.4, 'arm.rx': -1.2, 'head.rx': -.25, 'torso.rx': .04, 'wings.s': .14, 'wings.rx': -.15, 'halo.s': .1, 'ringA.s': .55, 'demo.py': 16, 'fx.glow': 1.2 }, 'o'],
      [.72, { 'rider.py': 2.8, 'board.py': 1.2, 'armL.rz': 1.5, 'armR.rz': -1.5, 'arm.rx': -.6, 'wings.s': .06, 'ringA.s': .2, 'demo.py': 12 }, 's'],
      [.86, { 'rider.crouch': .35, 'torso.rx': .1, 'armL.rz': .6, 'armR.rz': -.6, 'arm.rx': 0, 'wings.s': 0, 'ringA.s': .3, 'demo.py': 2, 'fx.glow': .8 }, 'i'], [1, {}, 'e']]),
      { 'board.rx': [[0, 0], [.1, 0], [.78, -TAU, 's'], [1, -TAU]] }), { 'heart.rz': swing(1.5, [1.3], .3, { dec: 1.4 }) }),
    ev: [[.1, 'pop'], [.12, 'trick', 'Kickflip'], [.86, 'land']], note: 'It rises on a swell with all four hands lifting while the card rolls once beneath it; it comes down with the heart bell tolling and the ring of sound puffing out.' },

  stun: { name: 'Stunned (every bell out of tune)', len: 4, loop: true, q: 'now',
    tr: { 'board.rx': osc(.3, 4, 0), 'board.rz': osc(.16, 3, .2), 'board.ry': osc(.13, 2, .5), 'lift.py': { k: [[0, -1.2]], o: [[.8, 4, 0, 1]] }, 'rider.crouch': { k: [[0, .15]], o: [[.05, 4, 0]] },
      'upper.rx': osc(-.1, 4, .1), 'upper.rz': osc(.1, 3, .3), 'torso.rz': osc(.08, 4, .2), 'head.rz': osc(.12, 2, 0), 'head.ry': osc(.2, 2, .3),
      'armL.rz': { k: [[0, .9]], o: [[.4, 4, 0]] }, 'armR.rz': { k: [[0, -.9]], o: [[.4, 4, .35]] }, 'arm.rx': { k: [[0, -.2]], o: [[.3, 4, .2]] },
      'heart.rz': osc(.25, 4, 0), 'pend.rz': osc(.3, 4, .2), 'wings.rz': osc(.08, 4, .1), 'wings.rx': osc(.06, 3, 0), 'ringA.s': { k: [[0, -.1]], o: [[.08, 4, 0]] },
      'cape.rz': osc(.1, 2, .3), 'tail.ry': osc(.25, 2, 0), 'fx.dim': .3, 'fx.trail': -.4 },
    note: 'The card wobbles under it and every bell swings out of time, the pipes shivering, the ring of sound shrinking and swelling raggedly. The silence has been broken. It never falls.' },

  summon_fusion: { name: 'Fuses two summons: all four voices as one', len: 4, q: 'bar',
    tr: mg(ex(4, .8, [[0, 0], [.1, 1], [.85, 1], [1, 0]]), seq([[0, {}],
      [.2, { 'armL.rz': 1.4, 'armR.rz': -1.4, 'arm.rx': -.8, 'head.rx': -.1, 'wings.s': .06, 'ringA.s': .1 }, 's'],
      [.5, { 'armL.rz': 2.7, 'armR.rz': -2.7, 'arm.rx': -1.2, 'head.rx': -.4, 'rider.py': 1.5, 'wings.s': .2, 'wings.rx': -.2, 'halo.s': .15, 'ringA.s': .6, 'fx.glow': 1.5 }, 's'],
      [.62, { 'armL.rz': 3, 'armR.rz': -3, 'arm.rx': -1.5, 'rider.py': 2, 'head.rx': -.5, 'wings.s': .3, 'halo.s': .25, 'ringA.s': 1, 'lift.py': 2, 'fx.glow': 2.5 }, 'i'],
      [.8, { 'armL.rz': 1.2, 'armR.rz': -1.2, 'arm.rx': -.9, 'rider.crouch': .1, 'wings.s': .08, 'ringA.s': .3, 'fx.glow': 1.4 }, 'o'], [1, {}, 's']]),
      { 'heart.rz': swing(4, [2.5], .35, { dec: .9 }) }),
    ev: [[.62, 'fuse'], [.62, 'glyph']], note: 'All four hands rise, the pipes fan wide and the ring of sound opens to its fullest: the two summons are drawn into the one chord and the heart bell tolls as the new one is born.' },

  command: { name: 'Command: the fork points', len: 1, q: 'beat',
    tr: mg(seq([[0, {}], [.3, { 'arm.rx': -1.45, 'upper.ry': .15, 'head.ry': .12, 'torso.rx': .06, 'ringA.s': .25, 'fx.glow': .8 }, 'b'], [.7, { 'arm.rx': -1.4, 'upper.ry': .14, 'ringA.s': .12 }], [1, {}, 's']]), { 'held.rz': swing(1, [.3], .06, { ring: 2.4, dec: 1.4 }) }),
    ev: [[.3, 'trick', 'command']], note: 'The lower hand lifts the tuning fork and points it: the note it sings goes where the summons turn.' },

  hit_light: { name: 'Hit, light (a bell tapped)', len: .75, q: 'now', add: true,
    tr: mg(seq([[0, {}], [.15, { 'upper.rx': -.12, 'head.rx': -.15, 'torso.rz': -.05, 'armL.rz': .4, 'armR.rz': -.4, 'board.rx': .08, 'lift.px': -.5, 'ringA.s': .2, 'fx.dim': .3 }, 'o'], [.5, { 'upper.rx': .03, 'board.rx': -.03, 'fx.dim': .1 }, 's'], [1, {}, 'e']]),
      { 'heart.rz': swing(.75, [.1], .2, { dec: 2 }) }),
    ev: [[.05, 'hit', 'light']], note: 'A tap on a bell: the heart bell chimes and sways, the hands rock and the great face flinches. The model dims a moment, never flashes.' }
};
for (const k in clips) couple(clips[k]);

M.cast('choir', {
  name: 'The Choir Below', about: 'A congregation in one body: it sways, breathes like an organ and sings in four parts, one voice a beat. On every fifth beat it holds absolutely still.',
  style: { w: .62, snap: .12, float: .6, flair: .7, bounce: .05, lean: .2, tuck: .2, arms: 'prop', spin: 1, stance: 1, el: 'Dark', glow: 0xffb547, accent: 0x2f9a80, noSpin: ['halo', 'held'] },
  clips
});
})(typeof window !== 'undefined' ? window : globalThis);
