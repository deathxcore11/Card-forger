// The 5 Dec items plan (owner's yes, 2:07 PM ET, with the additions of that afternoon): the reworked older items, the items that keep your progress when you
// bail, the Fusion role items, the stat converters, the new legendaries and the approved items that were not coded yet. Rules in src/sim/items4.js.
// Every legendary is one copy (it leaves the pool once taken); a run may hold any number of different legendaries (owner, 5 Dec 2:21 PM).
// Numbers are first guesses for the balance sim. design/items-plan-1205.js lists every id the plan holds.
const P = { common: 30, rare: 60, epic: 100, legendary: 160 };
const it = (name, rarity, text, more) => Object.assign({ name, rarity, price: P[rarity], fam: 'v2', v2: true, unique: true, text, mods: {} }, more || {});

export const X4 = {
  crown: { all: 0.15, first: 0.25 },
  manual: 0.25, railWard: 6, wardMax: 6, top: 22, resolve: 0.10, mantle: 0.15, mantleR: 3.2, mantleSlow: 1.2, loneR: 10, lone: 0.3,
  flag: { r: 8, rate: 0.15, t: 4 }, tithe: 0.02, purse: 0.15, shell: { r: 5, push: 3, dmg: 4 }, pitSeal: { crowd: 8, r: 4, root: 2, dmg: 10, every: 14 },
  softWheels: 0.2, softWheelsMax: 0.6, catchBreath: 30, sealWax: 0.5, spite: { rate: 0.4, t: 3 }, scar: { add: 0.02, past: 0.6, after: 0.01 }, phoenixCap: 4,
  emberWard: { resist: 0.25, mul: 2, r: 4 }, grudge: 0.3, echoChamber: { echo: 0.25, meter: 0.8 }, overture: { trick: 1.4, kills: 0.6 },
  updraft: 0.3, kite: { t: 1, bonus: 0.5 }, bearing: 0.3, spiked: 10, rot: { chance: 0.05, boss: 0.5 }, shatter: { r: 4, dmg: 0.4 }, sealChalk: 0.1, sealChalkMax: 4,
  fifthHand: 0.15, eclipseDur: 2, ledger: { per: 10000, add: 0.01, bail: 0.03, soft: 1.0 }, reaper: { every: 100, denser: 0.3 }, wisp: { dmg: 0.3, r: 14, cap: 12 }, procCap: 40,
  twinSleeve: 0.6, grimoire: 0.35, tribute: 0.35, thumb: { prism: 0.2, twin: 0.3 }, colossus: 1, chimeraKey: 0.5, ouroboros: 0.5, ouroCd: 1, stonewake: { wall: 3, r: 2.6, rate: -0.15 },
  dawn: { full: 30, heal: 0.7 }, spade: { t: 8, max: 6, dps: 0.5, r: 2.5 }, bloodLedger: 5, splitSigil: 0.55, molting: 20, mentor: 0.2, lungeSpur: 2, splitDeck: 5, eggWarmer: { below: 5, xp: 0.3 }, spareSleeve: 1
};

export const ITEMS4 = {
  // ---- reworked to fit the ride ----
  'crown-of-cards': it('Crown of Cards', 'epic', 'Summons deal 15% more. A Fusion\'s first layer deals 25% more.'),
  'manual-pose': it('Manual Pose', 'rare', 'While you hold a manual, summons deal 25% more.'),
  'rail-ward': it('Rail Ward', 'rare', 'Every 6 seconds of grinding gives you a Ward.'),
  'runners-resolve': it('Runner\'s Resolve', 'rare', 'At top speed, summons deal 10% more.'),
  'sandstorm-mantle': it('Sandstorm Mantle', 'epic', 'At top speed, summons deal 15% more and your card leaves a dust trail that slows enemies.'),
  'lone-wolf': it('Lone Wolf', 'rare', 'With no enemy within 10 metres, Flow fills 30% faster.'),
  'rally-flag': it('Rally Flag', 'common', 'Land a trick and a flag drops. Summons within 8 metres of it attack 15% faster for 4 seconds.'),
  'tithe-bowl': it('Tithe Bowl', 'rare', 'Every chest you open adds 2% damage for the rest of the run.'),
  'blood-purse': it('Blood Purse', 'epic', 'A park chest can be opened early: ride into it and pay 15% of your max health.'),
  'shell-fragment': it('Shell Fragment', 'common', 'When you are hurt, a gust pushes every enemy within 5 metres back 3 metres and hits it for 4.'),
  // ---- keep it when you bail ----
  'soft-wheels': it('Soft Wheels', 'common', 'A bail keeps 20% of the open combo as banked points. Stacks to 60%.', { unique: false, stack: 3 }),
  'catch-breath': it('Catch Breath', 'common', 'Once every 30 seconds, a bail does not drop a Flow step.'),
  'seal-wax': it('Seal Wax', 'rare', 'A bail inside a boon zone keeps half its fill.'),
  'spite-bell': it('Spite Bell', 'rare', 'When you bail, every summon attacks at once and attacks 40% faster for 3 seconds.'),
  'scar-ledger': it('Scar Ledger', 'epic', 'Each bail adds 2% damage for the rest of the run (1% past +60%). Every bail costs two Flow steps.'),
  'phoenix-board': it('Phoenix Board', 'epic', 'Once a stage, a bail is caught: you land clean and the combo banks. Your Flow never goes above x4.'),
  // ---- the Fusion roles ----
  'ember-ward': it('Ember Ward', 'rare', 'A Ward that breaks hurts the enemies round you with your Ward creatures\' elements, twice over. Those elements hurt you 25% less, on top of the Ward\'s own cut.'),
  'field-dressing': it('Field Dressing', 'rare', 'Each Mend pulse also clears a slow from you and gives you a Ward.'),
  'grudge-knot': it('Grudge Knot', 'rare', 'When you are hurt, your Answer creature\'s next attack carries the element that hit you and deals 30% more.'),
  'anchor-chain': it('Anchor Chain', 'rare', 'Rooted or frozen enemies take every reaction twice.'),
  'echo-chamber': it('Echo Chamber', 'epic', 'Layers past a Fusion\'s cap hit at 25% instead of 12%. Your show-stoppers charge 20% slower.'),
  'overture-reed': it('Overture Reed', 'epic', 'Every trick you land charges the show-stopper like 1.4 kills. Kills alone charge it 40% slower.'),
  'pit-seal': it('Pit Seal', 'rare', 'When 8 enemies stand within 4 metres of a Hold creature, a seal opens under them: 10 damage and rooted for 2 seconds. Every 14 seconds at most.'),
  // ---- stat converters: the ride turned into summon power ----
  'updraft-charm': it('Updraft Charm', 'rare', 'While you are in the air, summons deal 30% more.'),
  'kite-string': it('Kite String', 'rare', 'Wind hits lift small enemies for 1 second. Summons deal 50% more to a lifted enemy.'),
  'wheel-bearing': it('Wheel Bearing', 'rare', 'Summons attack up to 30% faster, the faster you ride.'),
  'spiked-ward': it('Spiked Ward', 'rare', 'When a Ward blocks a hit, thorns hit back round you: 10 for every Ward you held, with your Ward creatures\' elements.'),
  'rot-bloom': it('Rot Bloom', 'epic', 'A poison hit has a 5% chance to set off every poison stack on its target at once. Bosses take the burst at 50%.'),
  'shatter-crits': it('Shatter Crits', 'epic', 'A crit bursts 4 metres round its target with the hit\'s elements, at 40% of the hit.'),
  'seal-chalk': it('Seal Chalk', 'common', 'Boon zones fill 10% faster. Stacks to 40%.', { unique: false, stack: 4 }),
  'full-moon-seal': it('Full Moon Seal', 'rare', 'A boon zone you fill without a bail gives its boon one rarity higher.'),
  // ---- the new legendaries ----
  'fifth-hand': it('Fifth Hand', 'legendary', 'A fifth Monster Zone opens. Every summon hits 15% softer.'),
  'eclipse-crown': it('Eclipse Crown', 'legendary', 'A three-element Fusion\'s show-stopper is already a God Attack. God Attacks last 2 seconds instead of 3.'),
  'chimera-heart': it('Chimera Heart', 'legendary', 'A Fusion keeps every modifier from both parents, not only the best. Each Fusion costs your next level-up.'),
  'ledger-of-lines': it('Ledger of Lines', 'legendary', 'Every banked combo adds 1% summon damage for the run per 10,000 points. A bail takes back 3% (never below +0%). Past +100%, gains count half.'),
  'wildcard-crown': it('Wildcard Crown', 'legendary', 'At each stage start, every summon re-rolls its modifiers one rarity higher. You never choose: it always happens.'),
  'reapers-bargain': it('Reaper\'s Bargain', 'legendary', 'After a stage boss falls, every 100 horde kills levels up every summon. The horde comes 30% denser.'),
  'twin-forge': it('Twin Forge', 'legendary', 'Every summon level-up grows two modifiers instead of one, and every level-up shows one more card.'),
  'second-spark': it('Second Spark', 'legendary', 'A status or item chance that misses rolls once more.'),
  'wisp-lantern': it('Wisp Lantern', 'legendary', 'Each kill frees a wisp that carries the killer\'s first layer to the nearest enemy at 30%. Wisps never make wisps.'),
  // ---- approved on 27 Nov, coded now ----
  'twin-sleeve': it('Twin Clasp', 'legendary', 'A tier three summon that is not fused also fires its neighbour\'s attack as a second layer, at 60%. It stops the moment it fuses.'),
  'living-grimoire': it('Living Grimoire', 'legendary', 'Each Sleeve level-up adds a layer to the next attack of every tier three summon, at 35%.'),
  'tribute-altar': it('Tribute Altar', 'legendary', 'Once a run, give up a level 10 summon at an Altar of Tribute: every other summon gains its first attack as a new layer, at 35%.'),
  'gods-thumbprint': it('God\'s Thumbprint', 'legendary', 'Mutation odds when you fuse go from 80, 15, 5 to 50, 30, 20.'),
  'colossus-collar': it('Colossus Collar', 'legendary', 'Your strongest summon takes the Giant form for the rest of the run. It attacks slower, as Giants do.'),
  'chimera-key': it('Chimera Key', 'epic', 'A chimera can climb into a God recipe, standing in for the named Fusion of its elements. Named partners are offered half as often.'),
  'ouroboros-band': it('Ouroboros Band', 'epic', 'Spending LP also sets off your "when hurt" effects. Healing is halved.'),
  'stonewake-idol': it('Stonewake Idol', 'epic', 'An Earth hit that roots an enemy raises a stone wall there for 3 seconds that stops enemy shots. Earth summons attack 15% slower.'),
  'dawn-lens': it('Dawn Lens', 'epic', 'Healing you could not use, because your LP was full, charges the lens. At 30, every Light summon fires a beam at once. Light heals 30% less.'),
  'gravediggers-spade': it('Gravedigger\'s Spade', 'epic', 'An enemy that dies cursed rises as a husk that fights for you for 8 seconds, up to 6 at once. The curse no longer jumps on death.'),
  'twin-leash': it('Twin Leash', 'rare', 'A fifth Monster Zone that only holds a common summon.'),
  'blood-ledger': it('Blood Ledger', 'rare', 'LP you spend comes back as a shield 5 seconds later.'),
  'split-sigil': it('Split Sigil', 'rare', 'A shot splits in two on its first hit. Each half hits at 55%.'),
  'molting-stone': it('Molting Stone', 'rare', 'A summon that reaches tier three sheds a copy of itself that fights beside you for 20 seconds.'),
  'mentors-collar': it('Mentor\'s Collar', 'rare', 'Each level-up of a tier three summon gives your lowest summon a fifth of a level.'),
  'lunge-spur': it('Lunge Spur', 'rare', 'Melee summons lunge twice as far, and the lunge passes through enemies and hits each one.'),
  'split-deck': it('Split Deck', 'common', 'Every fifth Sleeve level-up is taken twice.'),
  'egg-warmer': it('Egg Warmer', 'common', 'Summons below level 5 grow 30% faster: each level-up card they take gives a third more.'),
  'spare-sleeve': it('Spare Link', 'common', 'Chains jump to 1 more enemy.'),
  // the 11 Dec ledger drafts (Randall's yes 1:04 PM ET; Bible ITEM-08): the Reveal payoff, ground effects and push, the one thing that opens slot 4
  'appraisers-loupe': it('Appraiser\'s Loupe', 'rare', 'Revealed enemies take 15% more from every summon that is not Light, and Reveal lasts 1 s longer.'),
  'masons-trowel': it('Mason\'s Trowel', 'common', 'Ground effects (pools, totems, trails, walls) last 40% longer.'),
  'trap-layers-spool': it('Ground-Layer\'s Spool', 'rare', 'The first time an enemy enters a ground effect, the nearest summon\'s first hit lands on it at 30% (once per enemy per effect).'),
  'long-lever': it('Long Lever', 'common', 'Push goes 40% further and pushed enemies take 10% more for 2 s.'),
  'rebound-coil': it('Rebound Coil', 'rare', 'A pushed enemy that hits another enemy deals 8% of its max health to the one it hits (at most 300), and both are Staggered for 0.5 s.'),
  'fourth-socket': it('Fourth Socket', 'legendary', 'Opens a fourth modifier slot on every summon in hand. Nothing else does.')
};
