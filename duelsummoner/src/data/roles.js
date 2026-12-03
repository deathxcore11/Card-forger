// Roles (FUS-18, SUM-09): every summon has one role. Strike hunts (most summons), Ward keeps shield pips that stop a hit whole, Mend heals you,
// Answer hits back what touches you, Hold draws the hits onto itself. A Fusion carries the set of its parents' roles.
// No imports: the roster, the card registers and the sim all read this one table.
export const ROLES = ['Strike', 'Ward', 'Mend', 'Answer', 'Hold'];

// SUM-09's table, by roster id: the basics it names and the named Fusions it names. Anything it does not name takes JOB_ROLE.
export const ROLE_TABLE = {
  'halo-dove': 'Ward', 'mosaic-beetle': 'Ward', 'volt-ray': 'Ward', 'dawn-gryphon': 'Ward', 'shelf-hog': 'Ward', 'snapglide-ray': 'Ward',
  'lantern-firefly': 'Mend', 'aubade-swan': 'Mend', 'camel-calf': 'Mend', 'incense-moth': 'Mend', 'beacon-whale': 'Mend', 'lighthouse-whale': 'Mend', dawnrunner: 'Mend', 'oasis-hawk': 'Mend', 'smoke-thief': 'Mend',
  'coil-eel': 'Answer', 'nimbus-sheep': 'Answer', 'thornback-hedgehog': 'Answer', 'grave-pangolin': 'Answer', 'dune-tortoise': 'Answer', 'wax-beetle': 'Answer', 'brass-snail': 'Answer', 'candle-skull-crab': 'Answer', 'burr-hare': 'Answer',
  'raincoat-ram': 'Answer', 'nightscale-pangolin': 'Answer', 'sunshell-singer': 'Answer', 'waxwork-scuttler': 'Answer',
  'kiln-snail': 'Hold', 'tusk-pup': 'Hold', 'dawn-cub': 'Hold', 'pebble-golemling': 'Hold', 'gourd-beetle': 'Hold', 'anvil-crab': 'Hold', 'pumice-ibex': 'Hold', 'avalanche-bear': 'Hold'
};
// The one rule for a creature the table does not name, from its job field: a Guard takes the hit (Hold), a Support mends, every other job (Melee, Ranged, Area, Trick) strikes.
export const JOB_ROLE = { Guard: 'Hold', Support: 'Mend', Melee: 'Strike', Ranged: 'Strike', Area: 'Strike', Trick: 'Strike' };
export const roleByJob = job => JOB_ROLE[job] || 'Strike';
// a basic's own role: the table, else its job
export const baseRole = (id, job) => ROLE_TABLE[id] || roleByJob(job);
export const isDerivedRole = id => !ROLE_TABLE[id];
// a set of roles in the table's order, without repeats
export const roleSet = list => ROLES.filter(r => list.includes(r));
// the role to show for a set: the first that is not Strike, else Strike
export const primaryRole = set => set.find(r => r !== 'Strike') || 'Strike';
// a Fusion's roles: the union of its parents' sets (plus the table's own word for a named Fusion)
export const fuseRoles = (parentSets, named) => roleSet([].concat(...parentSets, named ? [named] : []));
