// Test helper: every element on the remade summon attacks (src/data/moves.js SIG_ON) for this test process. Import it first, before any summon is built.
import { SIG_ON } from '../src/data/moves.js';
for (const el of ['fire', 'lightning', 'ice', 'poison', 'wind', 'earth', 'light', 'dark']) SIG_ON.add(el);
