// The control tools a save does not start with (owner, 28 Nov): each opens in two steps. Quests done give the RIGHT to buy it; Star Chips buy it in the Deck Box.
// A fresh save has no Redraw, no Pass, no Exile, three Monster Zones and three Spell and Trap Zones, and cannot switch cards out of its offers.
//   quests: quests done before it can be bought;  buys: or, Deck Box purchases made before it can be bought;  cost: Star Chips
export const SYSTEMS = [
  { id: 'redraw', name: 'Redraw', text: 'Deal a level-up again. Two a run, more from the Redraws upgrade.', quests: 8, cost: 40 },
  { id: 'zoneM', name: '4th Monster Zone', text: 'Field a fourth summon.', quests: 14, cost: 80 },
  { id: 'pass', name: 'Pass', text: 'Skip a level-up and take coins for it.', quests: 20, cost: 40 },
  { id: 'zoneS', name: '4th Spell and Trap Zone', text: 'Set a fourth Spell or Trap.', quests: 26, cost: 80 },
  { id: 'exile', name: 'Exile', text: 'Ban a card from the rest of the run. The offer is dealt again, so the level-up is never lost.', quests: 34, cost: 100 },
  { id: 'pool', name: 'Offer Pool Switch', text: 'Turn cards and items off in the Bestiary before a run, so your offers stay lean.', buys: 12, cost: 120 }
];
export const SYSTEM_BY_ID = Object.fromEntries(SYSTEMS.map(s => [s.id, s]));
export const DECK_BOX_QUESTS = 1;       // the Deck Box itself opens after the first quest
