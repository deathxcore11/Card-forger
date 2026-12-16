# Backlog: ranked small briefs

One row is one brief. "Seen" means in a device recording; "Read" means in the app code
only. New looks need a preview and the owner's yes. One native editor at a time.
Owning specs live in the project's shared `specs/` folder.

| Rank | Brief | Department | Evidence | Needs preview | Owning spec |
|---|---|---|---|---|---|
| 0 | Record one full match on the live build and mark each walk line | QA | No match recorded since 11 Nov | no | `qa/smoke-check.md` B |
| 1 | Clock sounds: no sound when a timer window opens; ticks only in the last 5 s; phase tick only on your own turn | Audio | Owner 14 Nov; Read `ui/TurnRing.kt:246`; measured: the cue is an old 1-second file, and the phase tick can play 100 to 200 times a match | no (fix) | `butter-pass-brief.md` B1 |
| 2 | Welcome back pop-up: tiles fit, packs merged, opaque close | UX, Art | Seen 14 Nov recording 0:00-0:04 | no (fix) | `butter-pass-brief.md` B2 |
| 3 | Settings: tabs fit the phone, Help shows the newest notes only | UX | Seen 14 Nov recording 0:11-0:25 | no (fix) | `butter-pass-brief.md` B3 |
| 4 | Every result names its cause (destroy, exile, bounce, sacrifice, discard): BUILT 14 Nov (cause plates, held card), with the builder; needs the device walk below | Game feel, UX | Seen on the rules engine (two real matches) and in test pictures; Not assessed on a device | approved 14 Nov | `match-table-master.md` |
| 5 | Nothing resolves in silence (draw, search, mill, "nothing happened") | UX | Read, same place | yes, same preview | `table-info-native.md` I3, M9 |
| 6 | The last three things stay readable on the table: BUILT 14 Nov (Last moves, left strip), with the builder; needs the device walk below | UX | Test pictures at phone, Fold, Thor; Not assessed on a device | approved 14 Nov | `table-info-native.md` I3 |
| 7 | CPU pace: stop shortening the CPU's moves while a response window is open or the queue is long; then measure a CPU turn against standard F2 | Game feel | Owner 14 Nov "CPU playing too fast"; Read `match/Director.kt` lengthOf(): every non-focal step drops to its minimum when a prompt waits on you or more than 6 s is queued, and think time is capped at 8 s a turn. Written full lengths match Arena's. Not measured | no (tuning) | `match-director-native.md` section 6 |
| 8 | Art ready before a card lands | Art | Owner 14 Nov "old art or pop-ins"; an art gate exists in code, not seen working | no (fix) once traced | `match-director-native.md` art gate, `loading-screens-brief.md` |
| 9 | Attachments as cards: equipment behind its host like auras | Art | Owner 14 Nov; Read `ui/ForgeTable.kt:3394` (count badge) | yes | `mobile-table-arena-parity-brief.md` M7 |
| 10 | The stack explains itself: large art card, text, who, aimed at | UX, Art | Owner 14 Nov; partly built, not seen | yes if the look changes | `table-info-native.md` I1 |
| 11 | Animation audit: list every table move against standards F1 to F4 | Game feel, Performance | Owner 14 Nov "clunky animations" | no | `match-punch-brief.md` |
| 12 | First performance reading: frame time on the table, Home and a dialog | Performance | Never measured on a device | no | `native-gap-audit.md` C |
| 13 | Tap, keyword and control changes announced | UX | Read: the engine bridge sends no event | yes | master N1 (host PR first) |
| 14 | Changed numbers coloured, inspect names what granted them | UX | Read: no base numbers in state | yes | master N1, `glance-marks-brief.md` G4 |
| 15 | Player states on the seat (monarch, initiative, day and night, dungeon) | UX | Read: zero mentions in the app | yes | master, special card types |
| 16 | One short match per card type | QA | Never done | no | `START-HERE-after-0457.md` phase 4 |

## Every result names its cause: what the polish pass left (14 Nov 2026)

Polish pass on the build of rows 4 and 6: art, game feel, UX and performance each returned
Concerns, from test pictures and code only. Fixed in the same branch before hand-over: a
card that leaves on a result's beat breaks or fades under its plate (it blinked out), Auras
leave with their creature in one beat (they lay loose for a beat), plates end with their beat,
a plate keeps off the numbers of a card that stays, plates stand in one column, Last moves'
header no longer comes and goes, rows slide to their place, two rows fit a phone, the held
card has a 44 dp touch box and no longer covers a name. Audio was skipped: no new sound
(a card leaving on a beat plays the death cue the table already had). Still open:

| Rank | Brief | Department | Evidence | Needs preview | Owning spec |
|---|---|---|---|---|---|
| C1 | Device walk of the cause line on a phone, a Fold and the Thor: Sheltered by Ghosts exiles, Feather of Flight draws, ward unpaid then paid, the creature destroyed, the held card returns. Record at 60 fps; check each card breaks or arrives under its plate, plate pictures are there on the first frame, Last moves does not jump, numbers stay readable under WARD and RETURNED on the phone, one run with reduce motion | QA | Not assessed on a device | no | `qa/smoke-check.md` B |
| C2 | A result's beat cannot be hurried: 1.6 s each, two in a row for a kill that frees a held card (about 3.7 s). A tap after the first second should move on | Game feel | Read `match/Director.kt` lengthOf(), `MatchController.next()` wired only to the beat caption | no (fix) | `match-director-native.md` |
| C3 | The CPU's rows in Last moves are ice blue (the approved preview) while the rest of the table marks the CPU in coral and you in blue or gold | Art | Seen in test pictures | yes (owner's call) | `match-table-master.md` |
| C4 | The held card cannot be reached with the controller (no ring, no "A: Read") | UX | Read `ui/CauseViews.kt` HeldCards: a plain tap target | no (fix), needs the Thor | `thor-two-screens-brief.md` |
| C5 | The held card is art only at 0.4 of a tile: no name until tapped | Art | Seen in test pictures | owner's call | `match-table-master.md` |
| C6 | A tap on a Last moves row should open that card | UX | Read: rows take no touch | yes | `table-info-native.md` I3 |
| C7 | Last moves text stays 9.5 and 10 sp on the Fold and the Thor while tile names grow | UX | Seen in test pictures | no (fix) | `ui/TextFloors.kt` |
| C8 | Phone: Last moves loses a row while mana floats (the pool takes its room) | UX | Read `ui/ForgeTable.kt` left strip | no (fix) once seen | `match-table-master.md` |
| C9 | A result with six plates composes all six in one frame; measure before changing | Performance | Read `ui/Battlefield.kt` trigger() | no | `native-gap-audit.md` C |
| C10 | `studio/standards.md` has no text size floor and no touch size rule; the only floors are in `ui/TextFloors.kt` | UX | Read | no | `studio/standards.md` |
| C11 | Dimmed gold tool buttons show a square dark box behind the round button (Fold, Thor) | Art | Seen in test pictures; not part of this change | no (fix) | `match-table-master.md` |

## Console Settings, daily pop-up and match menu: what is left (14 Nov 2026)

Built in the app from the owner's pick of mock-up 2 (14 Nov 13:42Z): Settings in six sections with a panel for the line you are on
(a picture, its default, and a few words only where the name is not enough: owner, 14 Nov 14:43Z), Music volume and Effects volume (new), the daily log-in pop-up as a full-screen celebration, and the match menu with
the six settings you reach for mid-game (new). Seen in test pictures at phone, Fold and Thor; not on a device.

| Rank | Brief | Department | Evidence | Needs preview | Owning spec |
|---|---|---|---|---|---|
| S1 | Device walk of Settings, the daily pop-up and the match menu on a phone, the Fold and the Thor: every section with a finger and with the controller (LB/RB, A, left/right), both volumes heard moving mid-song and mid-match, Claim on day 1 and day 7, the match menu over a live match | QA | Not assessed on a device | no | `qa/smoke-check.md` |
| S2 | Help topics still describe the AI assistant ("Assistant, Coach & Judge", "AI requests use the app's server", "ask the Home assistant") in the app and in `app-info.js` on the site. Rewrite them from what the no-AI search, Ask a Judge and deck coach really do, app and site together | UX | Read in code | no (fix) | `specs/omni-search-brief.md` |
| S3 | The same Console Settings, daily pop-up and match menu on the website | UX | Not built | no (approved mock-up) | settings preview RE2XCDRwgwqatGcFLZdybV |
| S4 | The match menu keeps the turn clock running (it is titled Match menu, not Paused). Pausing the clock while it is open would be a rules change for the builder | Game feel | Read in code | owner's call | `specs/match-table-master.md` |
| S5 | Planeswalk plays its music at a fixed level: it does not follow Music volume or Effects volume yet | Audio | Read in code | no (fix) | `specs/stage-music-brief.md` |
| S6 | The match menu closes in one frame (it opens with a 180 ms fade); give the close the same short fade | Game feel | Read in code | no (fix) | this section |
| S7 | A CPU move can happen unseen under the open match menu, because the clock keeps running. Show a small "Opponent acted" mark on Resume, or replay the beat on close | Game feel | Read in code | yes | `specs/match-table-master.md` |
| S8 | The gold focus wash jumps from line to line and a value swaps without motion; slide the wash and roll the value (100 ms) | Game feel | Seen in test pictures | yes (new look) | settings preview RE2XCDRwgwqatGcFLZdybV |
| S9 | Daily pop-up medals drop 110 ms apart; 250 ms with a soft tick each would read as a count-up (new look) | Game feel | Read in code | yes | this section |
| S10 | With Reduce motion on, Claim still waits 520 ms for a lift that is not drawn; claim at once | Game feel | Read in code | no (fix) | this section |
| S11 | Concede is drawn red like Delete account; Arena keeps it plain until the confirm. Owner's call | UX | Seen in test pictures | owner's call | this section |
| S12 | The Thor bottom-screen daily week shows the Pokéball seal mark for a Magic week; pick the seal by game | Art | Seen in test pictures | no (fix) | `specs/thor-two-screens-brief.md` |
| S13 | Deck tracker card crops are 30 x 22 dp and cut most art to a blur; use the art crop at 40 x 28 | Art | Seen in test pictures | no (fix) | this section |
| S14 | TableMusic's loop-point runnable (40 ms, there before this change) now also reads Music volume each wake; cheap, but a change listener would let it sleep between loops | Performance | Read in code | no (fix) | this section |
| S15 | Opening the match menu recomposes the whole table under it; draw the table once into a layer while the menu is up | Performance | Read in code | no (fix) | this section |
| S16 | A volume step is a 10% jump heard at once; smooth it over 120 ms | Audio | Read in code | no (fix) | this section |
| S17 | Volume tests check the numbers, not the sound; record a live match at 0, 50 and 100 on a device | QA | Not assessed on a device | no | `qa/smoke-check.md` |
| S18 | The Help guide search box takes a controller's focus but A does not open a keyboard on the Thor | UX | Read in code | no (fix) | this section |
| S19 | The daily pop-up's ground is a little see-through, as in the mock-up; check on a bright device that the home screen does not show through | Art | Not assessed on a device | no | this section |
| S20 | Galaxy Fold cover screen (folded) not drawn in any test picture for Settings, the daily pop-up or the match menu | QA | Not assessed | no | `qa/smoke-check.md` |

## Website bug hunt, 15 Dec 2026: what is left

The owner asked for a bug hunt on the website (15 Dec: images load, menus with no mistakes). The repairs are
on the hunt's branch, each with a test that fails on the old code and a row in `qa/regression-log.md`
(2026-12-15 and 2026-12-16). They were seen in a desktop browser at 344 to 1280 wide, dark and Light. Not on a device.
Proof is in the project Library, folder `bug-hunt-1215`. Still open:

| Rank | Brief | Department | Evidence | Needs preview | Owning spec |
|---|---|---|---|---|---|
| H1 | The app's pack opener wears the real booster photo, like Home does: bundled photo, then the web photo of the real booster, then the drawn wrapper, then the stand-in. The torn pack keeps that same picture. The stand-in is the set's product shot where there is one, else the Card of the Day on every opening of today's pack; the set's own art is not a stand-in | Art, UX | Owner 15 Dec: the real booster photo is "the good one", the drawn wrapper is the place holder. Read `ui/PackTemplate.kt`, `ui/PackOpen.kt` (the opener draws the wrapper) and `scripts/collection-engine-entry.mjs` packTcgLook (its own picture list). Website side built and seen in a browser | no (fix) | `qa/regression-log.md` 2026-12-15, packs |
| H2 | Device walk of the hunt's repairs on a phone, the Fold (open and folded) and the Thor: deck header labels and number box, Light card pages, bars above the bottom menu, Home's pack against the pack that opens, the deck search box, Home's search hints, the Settings backup line, the Decks tabs, the account switch in Settings, "Save this search", the "Try a turn" step buttons. From 16 Dec: the buttons under the header of a meta deck, a shared deck link, a builder-made 60-card Magic deck (Plan and Power chips) and a Yu-Gi-Oh! deck of one's own, from the header to the first row of cards; the Practice plate at 344 wide (about 3px narrower than before); Settings with unread release notes (five tabs, which tab the red dot belongs to, the backup line for a save from today, an earlier day and last year, the storage lines); Sets in all three games (four tabs, tap "All sets"); once with the phone's text size one step up and once on a cold first load | QA | Not assessed on a device. The 16 Dec polish pass (Art and UX: Concerns, closed in a browser) names these as the checks that would settle it | no | `qa/smoke-check.md` |
| H3 | App finds A1 to A15 from the cloud picture tests (message over the bottom menu, a cut lobby tab, deck header chips, cut counts). A4, A9 and A11 are with the builder; the rest are open | UX, Art | Seen in test pictures, not on a device. List: Library `bug-hunt-1215/app-finds-1215.md` | no (fix) | that list |
| H4 | The app fades through the site's search hints (`hintPool`). On a phone a long one may be cut there as it was on the site ("What are the top Standard Meta d…"): pass over a hint that does not fit, as the site now does. The app's deck search hint follows the site's word and reads "Search" from its next build | UX | Read `scripts/collection-engine-entry.mjs` hints(); not seen in the app | no (fix) | `qa/regression-log.md` 2026-12-15, words in boxes |
| H5 | A card imported by name only shows an empty tile, "Art unavailable / SET ?". Show the card's standard picture marked "Any printing", or keep the empty tile | UX | Seen in a browser; Read `magic-owned-detail.js`: a deliberate rule | owner's call | this section |
| H6 | A set with no pack picture at all (23 Magic sets such as The List and The Big Score, and Speed Duel Tournament Pack 1) gets a plain stand-in pack. It is one picture now, but it is drawn in three frames: on Home, in the opener and on Play tiles. Give it one look | Art | Seen in a browser | yes (new look) | this section |
| H7 | About 87 Yu-Gi-Oh! web photos are 100 px wide and look soft once the pack is opened large; two (MVP1, HAC1) are photos of a box | Art | Measured on the live picture route, 15 Dec | owner's call | this section |
| H8 | The 171 older custom Magic wrappers (`assets/packs/pack-<code>.webp`, 18 MB) never load: their address is turned into "#" before it reaches the page. All 171 sets have a bundled real photo. Remove the files and the code that lists them | Performance | Seen in a browser; Read `ui.js` safeHref, `pack-wrappers.js` | no (clean-up) | this section |
| H9 | `npm test` stops at test 29 on the live code: 16 older tests fail on stale expectations, so the full chain never runs. Bring them up to date or retire them | QA | Seen 15 Dec | no | `qa/smoke-check.md` |
| H10 | Nine Pokémon sets get their real booster photo only once the server is released (Expedition, Ruby & Sapphire, Diamond & Pearl, Black & White, XY, Sun & Moon, Sword & Shield, Pokémon GO, Scarlet & Violet). Look at each on the live site then | QA | Checked against the real catalogue rows; Not assessed on the released server | no | `qa/regression-log.md` 2026-12-15, packs |
| H11 | The website at 344 wide (a folded Fold) and under: the end walk's 21 checks and the sweep for labels on two lines ran at 344 and pass; the text box hint sweep ran at 360 only. Under 344 only the Decks tabs, the account switch and the "Try a turn" steps were read: they hold from 320, where one step label ("2. Upkeep & draw") is 2px short and still breaks. A walk of every screen at 344 is owed; `studio/standards.md` U1 starts at 360. Under 344, as measured on 16 Dec: the Settings tabs still scroll under 331 wide with the unread dot showing, the card page's tabs run 5px past their row at 320, and the four Power chips of a builder-made deck need 332 | QA, UX | Seen in a browser for those checks only | no | `studio/standards.md` U1 |
| H12 | Text boxes the hint sweep did not reach: the decks list search (shown from five decks), saved ideas, the commander pickers, and every box behind a sign-in | QA | Not assessed | no | `qa/regression-log.md` 2026-12-15, words in boxes |
| H13 | The welcome tour clip still shows an old "Versions" tab | UX | Seen in a browser; Read `scripts/record-tour.mjs` | no (fix) | this section |
| H14 | The live server answers 503 to a price watch and "not_installed" to price history | QA | Seen 15 Dec on the live site | no (fix) once traced | this section |
| H15 | Sign-in, account pages and the screens inside Play on the website were not walked: the cloud browser cannot reach the account service | QA | Not assessed | no | `qa/smoke-check.md` |
| H16 | On a Yu-Gi-Oh! deck page the header's badge "Legal in Advanced (TCG)" takes two lines at 344 and 360 wide, and the label "Yu-Gi-Oh! · Advanced (TCG)" above it at 344. The header's label column is 188px at 360 wide (172px at 344) and the badge needs 209px on one line. The header's markup is shared with the app, so this is a layout choice, not a one-line fix: let the labels run under the menu button, or shorten the badge | UX, Art | Seen in a browser, measured 15 Dec. Pictures: Library `bug-hunt-1215/proof/labels-one-line/` | owner's call | `qa/regression-log.md` 2026-12-15, labels on two lines |
| H17 | Play's own tab rows ("Your cards", "All cards", "Lands"; "Cards", "Sets") are built like the Decks tabs, whose longest label broke onto two lines on phones. They sit behind a sign-in and were not read. Read them on a device at 344 and 360 wide. The same goes for Play's Achievements row (13 tabs) and its set Format row (5 tabs), which are built from the Sets page's strip and scroll by design, and for the deck headers inside Play, which were read only as stand-ins drawn by the page's own header builder | QA | Not assessed. Read `play-econ-ui.js`, `play-deeds-ui.js` | no (fix) | `qa/regression-log.md` 2026-12-15, labels on two lines |
| H18 | Deck page, Cards: the Show chips (All, Creatures, Spells, Lands, Missing N) need 398px and sit in one line with the deck view switch, so on a phone they scroll sideways: at 360 wide the row is 134px, only "All" is whole and three chips need a swipe (`studio/standards.md` U2). The row also stops 44px short of the view switch (it has the search box's column). Whether a cut chip shows that there is more depends on the width: at 369 to 375 wide the cut falls between two chips and nothing shows. Running the chips up to the switch was built and measured on 16 Dec (9 of 9 widths) and taken out again: it only moved the blind widths (to 398 to 404, with a bare sliver at 344 and 412). Pick one: "Missing N" next to "All" so the chip with a number is always on screen (recommended: it is the one players act on), the type chips into the "By type" menu, or two lines of chips. The app reads the chip order (`CollectionDeck.kt`) | UX, Art | Seen in a browser on the live site, measured 16 Dec; script and logs in the Library, `bug-hunt-1215/proof/deck-toolbar-chips/` | yes (new look) | `studio/standards.md` U2 |
| H19 | Rows that scroll sideways by design and hold more than fits: the rarity chips on a Yu-Gi-Oh! card page (310px wide holding up to 2279px on Dark Magician) and "Swipe to browse printings" in all three games. By the letter of U2 they fail; say in `studio/standards.md` whether a rail of many items that names its own gesture is exempt | UX | Seen in a browser, 16 Dec sweep of 80 screens at 360 wide | owner's call | `studio/standards.md` U2 |
| H20 | Search results in Yu-Gi-Oh! and Pokémon: with "Save this search" on one line, the count beside it ("16 shown · 16 loaded · 16 provider matches before local filters") takes three lines at 344 and 360 wide and the first row of cards starts 18px lower. A shorter sentence would fit on two | UX | Seen in a browser 16 Dec; raised by both reviews in the polish pass | no (fix, wording) | `qa/regression-log.md` 2026-12-15, labels on two lines |
| H21 | The website's own audit marks three tab rows as "scrolls by design" (`data-audit-scroll`): the Sets families, Play's Achievements and Play's set Format. The Sets row no longer needs to scroll on a phone; take the mark off it so the audit would catch a fourth tab falling off again | QA | Read `set-browser.js` | no (fix) | this section |
| H22 | "Try a turn" on a Pokémon deck's Rules page: step buttons take two lines beside one-line neighbours: three at 344 wide ("2. Develop your board", "3. Attach & play Trainers", "4. Retreat or switch", 136px a button, two in a row), two at 360 and one at 390. They break between words and nothing is cut. Magic's six steps were given two in a row so each fits one line; the longest of these is too long for that at any phone width. One button to a row would fit them and make the panel twice as tall; shorter labels are a wording choice | UX | Seen in the label sweep 16 Dec at 344, 360 and 390 wide | no (fix, wording) | `qa/regression-log.md` 2026-12-15, labels on two lines |

## The parity programme (owner, 14 Nov 2026: "a task force to transform this into an Arena clone, 1 to 1")

Arena's behaviour, flow, timing and feedback, screen by screen, in our own art, layout
styling, sounds and names. No Arena assets. The phases reuse the build order in the
project spec `START-HERE-after-0457.md`; the rows above are the first briefs of phases 0 to 2.

| Phase | Goal | Done when |
|---|---|---|
| 0. Butter | The faults the owner feels every session are gone: clock sounds, pop-up, settings, freezes | Rows 1 to 3 pass on a device; first performance reading taken |
| 1. See it | Everything built since 0.4.57 is seen in a recorded match, or logged as a fault | Row 0 done on the Thor and a one-screen phone |
| 2. The table explains itself | Every question names its asker, every result names its cause, nothing is silent, the stack reads like Arena's | Rows 4 to 10 pass a recorded match side by side with the same deck on Arena |
| 3. Any card explains itself | Keyword panels, granted-by, changed numbers, tap and control changes | Rows 13 and 14 pass; needs the engine bridge change |
| 4. Every card type | Vehicles, food and treasure, sagas, planeswalkers, equipment, dungeons, day and night, classes | Row 16: each type marked Seen, none Stuck |
| 5. Big moments and the deck builder | Opening hand, turn banner, lethal, match end; Arena-shaped deck builder on both Thor screens | A side by side recording of each moment |
| 6. Every other screen | Home, collection, packs, shop, settings, each compared with Arena's and brought to studio/standards.md | A polish pass with a device picture per screen |
| 7. Web port | The same on the site | The site walk |

Each phase ends with a recorded match on the Thor and on a one-screen phone, and a
polish pass. A phase is not done on code alone.
