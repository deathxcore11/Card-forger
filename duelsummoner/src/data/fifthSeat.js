// The Fifth Seat, Open Desert. Body, clip and cue ids are from the local
// fights-desert sheet. Each tuple is [clip, tell beats, pattern, answer].
// New variants in the last column are available below half health.
export const KEEPERS = [
  { n:1, id:'bs-bellwether', name:'The Bellwether', title:'Bellwether', sound:'BELLWETHER',
    hp:1.5, accent:'#ffc36b', ink:0xffbc54, mark:'Bell', move:'Grind the chain', tip:'Jump the wave. Grind the chain to quiet the bell.',
    attacks:[['toll',2,'ring','Jump the toll'],['sandwall',1,'surf','Ride the sand'],['lash',2,'line','Dodge the chain'],
      ['call',2,'husk','Husks rising'],['doubletoll',2,'double','Jump two tolls']] },
  { n:2, id:'bs-black-sun-colossus', name:'The Black Sun Colossus', title:'Black Sun', sound:'BLACKSUN',
    hp:1.75, accent:'#ff9879', ink:0xff8757, mark:'Sun', move:'Grind the hours', tip:'Follow the light. Grind the four hour marks.',
    attacks:[['sweep',2,'beam','Jump the shadow'],['rise',1,'posts','Weave the pillars'],['fist',2,'fist','Clear the fist'],
      ['pour',2,'scarab','Scarabs rising'],['eclipse',2,'eclipse','Stay in the light']] },
  { n:3, id:'bs-gravedigger', name:'The Gravedigger of the Bone Moon', title:'Gravedigger', sound:'GRAVEDIGGER',
    hp:2, accent:'#c9b8ff', ink:0xa98aff, mark:'Moon', move:'Slam the shovel', tip:'Duck the swing. Slam the shovel and ride through the lantern.',
    attacks:[['arc',2,'arc','Crouch or move out'],['opengrave',1,'grave','Air the grave'],['dig',2,'fill','Graves filling'],
      ['moonrise',2,'line','Dodge the moonbeam'],['massgrave',2,'graves','Jump the graves']] },
  { n:4, id:'bs-stone-arbiter', name:'The Stone Arbiter', title:'Stone Arbiter', sound:'ARBITER',
    hp:2.3, accent:'#80f0d9', ink:0x6df4d9, mark:'Mask', move:'Ride the masks', tip:'Break the masks with a grind, a pipe air, a gap and a manual.',
    attacks:[['weigh',2,'judge','Change your line'],['pillars',1,'posts','Weave the faces'],['maskcall',2,'masks','Mask call'],
      ['sentence',2,'ring','Jump the gavel'],['verdict',2,'verdict','Grind or jump']] }
];

// A record only advances on a real Hard win at the correct seat. After the
// fourth win the run seed deals a face without consuming simulation RNG.
// Zero preserves older recordings, private free rides and Court encounters.
export function seatNumber(order,seed) {
  if (order === 5) return 1 + (((seed | 0) ^ ((seed | 0) >>> 5)) & 3);
  return order >= 1 && order <= 4 && order === (order | 0) ? order : 0;
}
export function seatAssets(order) {
  const id=seatNumber(order,0);
  const ids=order===5 ? KEEPERS.map(d=>d.id) : id ? [KEEPERS[id-1].id] : [];
  if (order===2 || order===5) ids.push('ds-hour-stone');
  if (order===3 || order===4 || order===5) ids.push('e-ds-coffin-bearer');
  ids.push('pt-desert');
  return ids;
}
