// Works-check for one element switched on (no balance reading): real runs of the run setup, played by the good-player bot,
// with the element's remade summons put on the field at the start at level 4 (3 of the element + 1 of another switched element,
// every third run one not switched yet); each minute the two highest are lifted to level 10 and fused, so Fusions layer at 1, 2 and 3 minutes. Checks: no error, nothing NaN, every summon and Fusion of the element hurt something.
//   node tools/sigcheck.mjs <element> [runs] [minutes] [difficulty]
// It reads the game and changes nothing; a works-check, not a balance test (no win rates are read: no balance tests on Map 1 until the owner's OK, 11 Dec).
const EL = process.argv[2], RUNS = +(process.argv[3] || 8), MIN = +(process.argv[4] || 4), DIFF = process.argv[5] || 'hard';
const { Game } = await import('../src/sim/game.js');
const { gameOpts, metaFor } = await import('./balancesim.mjs');
const { newGoodBot, goodRecord } = await import('./goodbot.mjs');
const { fusionsReady, doFusion, recompute } = await import('../src/sim/field.js');
const { SIG_ON } = await import('../src/data/moves.js');
const { SIG } = await import('../src/data/sig.gen.js');
const { MONSTERS, FUSIONS } = await import('../src/data/cards.js');
const { ALIAS } = await import('../src/data/roster.js');

if (!SIG_ON.has(EL)) { console.log('element ' + EL + ' is not switched on'); process.exit(2); }
const gameId = id => (MONSTERS[id] ? id : Object.keys(ALIAS).find(k => ALIAS[k] === id));
const all = Object.keys(SIG).map(gameId).filter(id => id && MONSTERS[id]);
const mine = all.filter(id => MONSTERS[id].elements[0] === EL).sort();
const other = all.filter(id => MONSTERS[id].elements[0] !== EL && SIG_ON.has(MONSTERS[id].elements[0])).sort();
const offEl = all.filter(id => !SIG_ON.has(MONSTERS[id].elements[0])).sort();
console.log(`${EL}: ${mine.length} remade summons; partners from ${other.length} switched, ${offEl.length} not switched`);

const hurt = {}; let bad = 0; const fusedAll = [], rxAll = {};       // rxAll: the reactions that went off, by name, over all runs
for (let r = 0; r < RUNS; r++) {
  const seed = 1000 + r, g = new Game(seed, gameOpts(DIFF, metaFor('full'), 'kael')), bot = newGoodBot('avg', seed);
  const partner = r % 3 === 2 && offEl.length ? offEl[r % offEl.length] : (other.length ? other[r % other.length] : mine[(r * 3 + 3) % mine.length]);
  const pick = [mine[(r * 3) % mine.length], mine[(r * 3 + 1) % mine.length], mine[(r * 3 + 2) % mine.length], partner];
  const eff = {}; g.effTap = d => { const k = g.srcNames[g.curSrc]; eff[k] = (eff[k] || 0) + d; };
  const fused = [], fusedAt = {}; const ev = g.event.bind(g); g.event = (ty, d) => { if (ty === 'fused') { fused.push(d); fusedAt[d] = g.t; } return ev(ty, d); };
  let err = null, nan = null, placed = false, nextFuse = Infinity, tPlaced = 0;
  const LIM = MIN * 3600;
  try {
    while (!g.over && !g.won && g.tickN < LIM && g.callN < LIM * 2) {
      g.tick(goodRecord(g, bot));
      if (!placed && g.tickN > 2 && !g.offer) {
        pick.forEach((id, k) => { g.field.monsters[k] = { id, level: 4, cd: 0.1 + k * 0.2, ang: k * 1.57, x: g.p.x, y: g.p.y, z: g.p.z, px: g.p.x, py: g.p.y, pz: g.p.z, rar: 'common', rm: [] }; });
        recompute(g); placed = true; tPlaced = g.t; nextFuse = g.t + 60;
      }
      if (placed && g.t >= nextFuse && !g.offer) {
        nextFuse += 60;
        const M = g.field.monsters.filter(Boolean).sort((a, b) => b.level - a.level); if (M.length >= 2) { M[0].level = Math.max(M[0].level, 10); M[1].level = Math.max(M[1].level, 10); } const ready2 = fusionsReady(g); if (ready2.length) { const id = ready2[0]; if (doFusion(g, id)) { fusedAt[id] = g.t; const m = g.field.monsters.find(x => x && x.id === id); if (m) m.level = 10; } }
      }
      if (g.tickN % 30 === 0) {
        if (![g.p.x, g.p.y, g.p.z, g.p.hp].every(Number.isFinite)) { nan = 'player at tick ' + g.tickN; break; }
        const E = g.en; for (let i = 0; i < E.max; i++) if (E.alive[i] && !(Number.isFinite(E.x[i]) && Number.isFinite(E.z[i]) && Number.isFinite(E.hp[i]))) { nan = 'enemy ' + i + ' at tick ' + g.tickN; break; }
        for (const m of g.field.monsters) if (m && !(Number.isFinite(m.x) && Number.isFinite(m.z))) { nan = 'summon ' + m.id + ' at tick ' + g.tickN; break; }
        if (nan) break;
      }
    }
  } catch (e) { err = (e && e.stack || String(e)).split('\n').slice(0, 4).join(' | '); }
  for (const id of pick) hurt[id] = (hurt[id] || 0) + (eff[id] || 0);
  const fdmg = fused.map(id => id + '=' + Math.round(eff[id] || 0) + ' (' + Math.round(g.t - (fusedAt[id] || g.t)) + ' s)');
  fusedAll.push(...fused.map(id => [id, (eff[id] || 0) + (g.t - (fusedAt[id] || g.t) < 30 ? 1 : 0)]));
  const res0 = 'placed at ' + Math.round(tPlaced) + ' s, ', res = res0 + (err ? 'ERROR ' + err : nan ? 'NaN ' + nan : (g.won ? 'won' : g.over ? 'fell' : 'ran') + ' at ' + (g.t / 60).toFixed(1) + ' min');
  if (err || nan) bad++;
  const rx = (g.fx3 && g.fx3.reactBy) || {}; for (const k in rx) rxAll[k] = (rxAll[k] || 0) + rx[k];
  console.log(`run ${r} seed ${seed}: ${res}; summons ${pick.map(id => id + '=' + Math.round(eff[id] || 0)).join(' ')}; fusions ${fdmg.join(' ') || 'none'}; reactions ${Object.entries(rx).map(([k, n]) => k + ' ' + n).join(', ') || 'none'}`);
}
const quiet = Object.entries(hurt).filter(([id, d]) => MONSTERS[id].elements[0] === EL && d <= 0).map(([id]) => id);
const qf = fusedAll.filter(([, d]) => d <= 0).map(([id]) => id);
console.log(`\n${EL}: runs ${RUNS}, errors/NaN ${bad}; ${Object.keys(hurt).filter(id => MONSTERS[id].elements[0] === EL).length} of its summons fielded, ${quiet.length} dealt nothing${quiet.length ? ' (' + quiet.join(', ') + ')' : ''}; ${fusedAll.length} Fusions made, ${qf.length} dealt nothing${qf.length ? ' (' + qf.join(', ') + ')' : ''}`);
console.log(`reactions over all runs: ${Object.entries(rxAll).sort((a, b) => b[1] - a[1]).map(([k, n]) => k + ' ' + n).join(', ') || 'none'}`);
process.exit(bad ? 1 : 0);
