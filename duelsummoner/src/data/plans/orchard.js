// Ashen Orchard's own 3 by 3 (Randall 13 Dec, "Yes, same way as the desert"): the land only, until his hub and Great Kiln squares and Claude's seven drafts are built in his Level Builder
// and placed by src/sim/squares.js (squarePlan(recs, slots, ORCHARD_PLAN)). The rows step downhill north to south: the top terraces, the hub level, the Kiln yard (the theme's
// "speed builds going downhill"); each band between rows is three 5 m terraces with a ramp lane every 448 m (src/gen/world/bands.js). Not in any run yet: nothing reads this plan
// unless a run is handed it (opts.planObj, mapId 'ashen-orchard'). Outside the 3x3 the land fades to the map's seeded terraces over 256 m, as the desert's plan does.
export default {
  map: 'ashen-orchard', cell: 256, core: 1408, fade: 256,
  places: [], reserved: [], roads: [], trails: [], rollers: [], great: [], starts: [],
  land: { bands: { rows: [15, 0, -15], step: 5, riser: 1.5, ramps: 448, rampW: 16 } }
};
