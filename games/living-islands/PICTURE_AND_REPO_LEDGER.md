# Picture and Repo Ledger (the Gift)

Written 3 Dec 2026. Branch `g-picture-ledger`. Companion to `IDEAS_LEDGER.md` (not touched).
Plain short lines. Tables. Paths are relative to `games/living-islands/` unless they start with `games/`.

How to read the "Built" columns: I read the docs, code headers and greps. I did NOT run the game. "Built" means a file claims it. Check before you rely on it.

Marks used:
- WHIRL = shows a whirlpool (owner rule: whirlpool belongs ONLY to the great legendary storm).
- TEXT = readable words in the picture.
- BRAND = real brand. None found anywhere.
- FACE = a person is visible (owner rule: people small, distant or from behind; no close faces).

---

## A. THE PICTURES

Counts: 37 target pictures + 3 chart/map pictures + 3 Round Table art pictures + 1 City Lab contact sheet = 44 looked at, one at a time.

All 37 targets came from ChatGPT (25 and 26 Nov rounds). Notes files: `targets/README.md`, `targets/look/BUILDER_NOTES.txt`, `targets/prelude/BUILDER_NOTES.txt`, `targets/opening/README.md`.

### A1. `targets/look/` (14 pictures): the game's daily look and screens

| File | Shows | Ideas it carries | Built to match | NOT built yet | Copy exactly |
|---|---|---|---|---|---|
| `01_Dawn.jpg` FACE (rower, cap, side view) | Pearl dawn. Half-built jetty on piles, two robots with arms on the deck, tool box, rope coil, blue tent, tin-roof shed, three small islands, far boat, rower in a blue rowboat, two loose planks floating. | robots, jetty, camp, sea, sky, boat | camp robots `camp_start.js`; jetty `details.js`; sky `sky_clock.js`; opening shot 3 in `opening.js` | pearl light, see-through shallows, caustics, mossy rocks, rower | Planks: one near the boat, one near the pier. Mossy grey rocks in foreground corners. Jetty piles have metal brackets. |
| `01b_Bright.jpg` FACE | Same scene, noon blue. Boat rope tied round a rock. Strong green caustics in the shallows. | weather mood, caustics, rope | clear-weather state in `weather.js` | caustics (`li_sea.js` mentions some) | Painter rope (boat tied to a rock) shows the boat is not free yet. |
| `01c_Drizzle.jpg` FACE | Same scene in rain. Grey sky, wet dark deck with glints, rower in a yellow coat, robot lamps glow green. | rain weather, wet wood, rain coat | rain in `weather.js`, `storm.js` | wet-deck gloss, droplets | Robot eye lamps are GREEN. Rower coat turns yellow in rain. |
| `02_Ferrying.jpg` | Boat loaded with crates and timber rowed to a small plank dock. Robots carry crates up a dirt path. Dotted gold arrows show the route. Lighthouse far left. Log frame, tent, long shed, fence, picnic table. Brown arc across top. | ferrying, cargo draft, route arrows, camp layout, lighthouse | boat `boat_drive.js`; custody plank `custody/`; paths `paths/`; route wear in `where_from.js` | loaded boat sits lower, crate procession, arrows that retire after first use, wooden fence, log frame | Dotted GOLD arrow line from dock to shed. Crates have rope bands. |
| `03_Dock.jpg` | Three-panel strip: dock in 3 stages. 1 = posts and taut string. 2 = frame of beams. 3 = finished deck with a hanging lantern. Same camp behind. | build stages, jetty, lantern | jetty stages in `details.js`; two-stage dock in `gift_day.js` / `GIFT_PHYSICAL.md` | string-line stage, lantern on a post, the 3-stage look | Three stages: stakes + string, frame, deck + lantern. Lantern hangs from a bent arm at the end. |
| `04_Night.jpg` | Night. Stars, Milky Way, lit lighthouse on rocks, dark camp, two robots, work table, a message in a bottle on the sand, kelp. Sea has moon glints. | night, lighthouse, bottle, stars | night sky + lighthouse `sky_clock.js`, `light_range.js`; bottle messages in `gift_day.js` (six, by seed) | bottle glint, kelp on sand, lamp as brightest point | Warm lamp only in tower door. Bottle holds a rolled scroll tied with cord. |
| `05_Haul.jpg` | Storm aftermath. Hulk grounded at right, driftwood, barrels, crates, nets, glass floats, kelp. Two robots with SOLAR PANEL carts. Sun rays through cloud. | salvage, wreck, solar, nets, barrels | storm `storm.js`; salvage `wrack/`; solar kit crate `gift_day.js` (KITS) | full strand of mixed salvage, solar cart look | Solar panel on a wheeled wooden frame. Nets with orange buoys on a rack. |
| `06_Mainland.jpg` | Five tall panels: bedroom with robot and rug, rainy street with a waving cafe woman, desk with letters and brass key, rainy station platform, quay with boat and a hut-and-tent island seen through the window. | prelude, mainland, rug motif, key, letters | story text `story/`, `story_glue.js`; frame set in `frontdoor/` uses film still only | all five mainland sets | Carpet pattern (red and navy, diamonds) repeats once at the office. Wet sodium-lit cobbles. |
| `07_First_day.jpg` TEXT (UI words) | THE UI PICTURE. Portrait. "Day 1" top left, "Menu" top right. Gold ring round the floating plank. Stock strip bottom: Planks 2, Rope 1, Glass 0, Metal 0 with icons. Round joystick right. "Dock" button. Hint pill: "Row to the floating plank." | HUD, one-hint, ring, stock, joystick | gold ring + hint chip `menu.js` (NEXT GOAL), `gift_day.js` (stock, day strip, hints); `LI_PHYS` marker | joystick, big icon stock strip, contextual Dock button that dims out of range | Corner rule: one corner, one job. Pill hint with a lightbulb icon, dark navy fill, gold edge. Stock strip: dark brown wood, gold edge, icon + label + number in 4 cells. |
| `08_Catalogue.jpg` TEXT | Teal frame. Parchment panel "Ledger": Cash GBP 40,000, Delivery credit GBP 960,000, Reach 10 lanterns; "Recent" log. Parchment "Catalogue": 10 goods with drawn icon, price, truck + days. Green "Order" button. | catalogue, ledger, parcel boat | `CATALOGUE` in `gift_day.js` has the SAME ten goods (rope, tools, seed tin, lamp oil, tarp, hand pump, nails, paint, fishing line, blanket); `parcel/` ledger | the paper-and-teal screen skin, drawn goods icons, lantern Reach row | Ten goods in 2 columns x 5. Two balances shown separately. Order button names which balance is charged (clarity note). |
| `09_Letter.jpg` TEXT | Big crumpled parchment: "I am sorry we never met... Somehow it was always easier to send something than to turn up." Brown stamp square at the bottom. Island behind. | letter screen, big readable text | `LETTER1` / `LETTER2` in `gift_day.js`; `research/GIFT_LETTERS.md` | paper skin, brown stamp, large Close | Very large serif text. Brown scalloped stamp, blank. |
| `10_Build.jpg` TEXT | Wooden "BUILD MENU". Five rows: Jetty GBP 40, Cottage 90, Rain Cistern 35, Wildlife Hide 25, Kiosk 55. Each row: painted thumbnail, purpose, materials, 3-stage bar. Red Close. | build menu, stages | five builds in `gift_day.js` (BUILD_NEEDS) and `menu.js` NOW tab | thumbnails (menu uses drawn icons; `buildpack/pictures/index.json` empty), stage bars, one-column heading | Row = picture, name, cost chip, purpose, need chips, 3 stage cells. Only one build active. |
| `11_Town.jpg` TEXT | Full island town at sunset. Top bar: Gift Island, Cash, Delivery credit, Happiness 76%, Population 148. Goods panel: Timber, Fish, Food, Water, Power. Thatched cottages, cistern, veg beds, solar, small people, boat with yellow marker. Buttons: Build, Deliveries, People, Research, Advance Day. | town view, goods, people, research | town sim `town/town_sim.py` (26 buildings, 10 goods); goods ledger | no town screen; thatched roofs; people sprites; Research button | Goods panel (5 rows with icons). Bottom button row in 5 colours (green, blue, gold, purple, green). |
| `12_Desk.jpg` TEXT | Three monitors on a desk: sea chart with dashed routes (left), play view (centre), ledger + frame-time graph + GPU bars + event log (right). Tablet, sketchbook, mug. | dev lab view, chart, perf panel | Lab pages `soundcheck/`, `probe/`, `gpubench/`; chart `gift/maps/` | live ledger + frame graph panel in game | Right panel order: balances, frame time graph, GPU bars, events with tick/info/warn icons. |

### A2. `targets/opening/` (10 pictures): the 90-second film

All show the four islands: camp island (left, tin shed, jetty, fire), split rock (back left), lighthouse island (right, striped tower, pines), lone-tree sandy islet (right).

| File | Shows | Ideas | Built to match | NOT built | Copy exactly |
|---|---|---|---|---|---|
| `01-night-watch.jpg` WHIRL | Violet storm cloud, lighthouse beam across the sea, lit camp with fire, whirlpool in the middle, planks drifting, far boat. | night, beam, whirl, camp | still `t05` in `research/opening_proto_shots/`; beam in `light_range.js`; owner: needs re-render with NO whirl | bright beam strip on water, glow in water | Beam is gold on a purple sky. Camp lit by orange fire. |
| `02-first-light.jpg` WHIRL | Dawn rays through cloud, big sea, whirlpool centre, same islands. The map of geography. | geography master | still `t15`; geography is right | gold/purple grade | Use this frame for island placement. |
| `03-working-quay.jpg` WHIRL, FACE (3 villagers small) | Evening quay. Two yellow tracked robots with ONE lens eye carry crates. Four stock bays in front (planks, rope, glass bottles, metal and a gear). Washing line, fire, villagers, hanging lanterns, crane arm, pumpkins. | robots, four bays, village life | still `t30`; four stock bays built (`details.js`); IDEA_HERITAGE says bays built | washing line, villagers, fire, bottle crates, gear, painted mooring post | Robots: ochre-yellow, square head, round lens eye, tracks, gripper arm. Bay layout, 4 bays in a row with lamps between. |
| `04-long-swell.jpg` WHIRL | Storm building: huge purple cloud wall, long swell, bent pine, jetty with rope-wrapped piles, camp lit. | tension, swell | still `t45` | cloud wall, rope wraps | Piles have a rope wrap (pale). Sunset slit at the left. |
| `05-great-wash.jpg` WHIRL | Violent storm, lightning, huge wave, broken jetty section roped to crates and orange floats turning together. | great storm, raft | still `t55`; whirl track in `opening.js` (full at 54 s) | rope-bound raft forming, bolt shader | Orange/ochre floats on the raft. Orange crate. |
| `06-wrack-line.jpg` WHIRL (weak) | Grey dawn after storm, rainbow, grounded rusty hulk, two still robots (dark lenses), snapped piles, crate with glass bottles, rusty barrel, rope coil. | aftermath, hulk | still `t65`; hulk in `details.js`; `frontdoor.html` uses this still | rainbow fade, wet reflections | Hulk: rust hull, small bridge, mast. Piles snapped in a row. Used as title backdrop. |
| `07-arrival.jpg` WHIRL (weak) | Boat bow in foreground (rope coil, lantern, cloth), hulk grounded at camp, broken jetty, floating plank + driftwood + kelp line. | arrival, bow cam | still `t75` | worn bow, kelp line | Lantern sits in the bow. Orange sunset. |
| `08-first-repair.jpg` WHIRL (small) FACE-none (gloved hands only) | Close on a yellow robot. Gloved hands slide a battery into its side. Lens glows. Broken jetty behind. | the key moment, hands, battery | still `t88`; relay click in `opening_sound.js`; battery parts in `camp_start.js` | wear, rivets, cables, hands | Lens = round glass, warm glow. Battery = grey brick with yellow ends. Hands: brown work gloves. |
| `open-sea-at-boat-height.jpg` | Low swell at dusk. Glass float in a rope net and a rope-banded timber with barnacles floating. Gulls. Kelp. Islands far. No whirlpool. | sea level view, salvage | `sea_waves.js`, `macro_sea.js`; salvage plan `research/VARIETY_AND_SALVAGE_PLAN.md` | glass float in net, shells on timber, gulls | Glass float = green with rope net. |
| `salvage-on-the-wrack-line.jpg` | Beach at sunset. Rope, driftwood, planks, orange cloth, two green glass floats in nets, orange tool case, shells, tide pool with anemones and starfish, rusty pulley/block, hulk and camp behind. | wrack line, tide pool, finds | `wrack/` ledger; `kit_*` glbs in `assets/kit/` | tide pool, shells, orange toolcase, pulley, cloth | Orange crate and orange cloth are the colour accents. |

### A3. `targets/prelude/` (13 pictures): the mainland before the island

Style: warm low-poly clay look (faceted hands), wet amber light, rain. Nothing here is built as a scene. The story text exists (`story/`, `research/GIFT_LETTERS.md`, `story_glue.js`).

| File | Shows | Ideas | Built | NOT built | Copy exactly |
|---|---|---|---|---|---|
| `01_Workbench_night.jpg` FACE-none (hands) | Night bench. Robot vacuum open, belt being replaced, laptop with parts drawing, soldering iron, tea, screws in a wooden tray, coat on peg, rain on window. | repair prelude, tap belt | nothing | whole scene | Parts tray with 4 compartments. Lamp is polygon-shaped. |
| `01b_Workbench_morning.jpg` | Same, cool grey morning light. Steam off tea. | resume repair | nothing | scene | Same camera and meshes, cooler light. |
| `02_Doormat.jpg` | Brown parcel on coir mat with circle stamp (a ring). A vacuum belt peeks out. Wet slate floor, rainy door. | parcel, stamp | nothing | scene | The ring stamp: open oval with a gap. |
| `03_Neighbours_hoover.jpg` FACE-none (hands, sleeves) | Neighbour hands a worn robot vacuum through a door. Tea on ledge. Patterned runner. | handover, kindness | nothing | scene | Tea on ledge; diamond carpet runner. |
| `04_Inheritance.jpg` TEXT ("New Life Inheritance") | Envelope with brass key taped inside, typed letter with island map, handwritten letter. Mainland town (viaduct, chimney) through window. | letter, key, map | text in `gift_day.js`; the exact words are in picture 12 | paper layers | Key taped with two bits of tape. Map shows island outline with a compass star. |
| `05_Stamp_closeup.jpg` | Same ring stamp on circuit board, on tape, on paper. Wool and window with town. | the stamp motif | stamp text in `story/story.js` | decal | One stamp repeated on 3 materials. |
| `06_One_bag.jpg` FACE-none | Player packs a duffel: tool box, tin with seed heads, lantern, old book, folded diamond blanket. | keepsake choice | nothing | scene; pick-one-keepsake | Five items. Last pocket may stay empty. |
| `07_Street.jpg` FACE (a woman waves, small) | Wet cobbled street, woven awning with infinity-knot diamonds, loom with rug, basket of wool, cafe lit. Player seen from behind with red scarf. | farewell, rug motif | nothing | scene | Runner motif on awning (two diamond knots). Red scarf. |
| `08_Station.jpg` | Rainy platform, bench with the duffel, kiosk with striped awning, sea beyond. | wait, depart | nothing | scene | Striped awning red/cream. |
| `09_Quay.jpg` | Dusk quay. Stone wall, cafe, bridge with lamps, small rowboat with lantern. Teal water starts here. | crossing start | boat in `boat_drive.js` | scene | Boat has a lantern on a hook at the bow. Teal enters at waterline. |
| `10_Crossing.jpg` | Bow view into the camp island. Lantern, rope, grey blanket. Tent, shed, crane robot cart, pier of posts, lighthouse. Calm teal sea. | arrival (calm) | partly in `opening.js` shot 7 (but stormy) | calm version | No whirlpool. This is the calm arrival. |
| `11_Six_stamps.jpg` | Mainland lane and six brown stamp marks: ring, dash, two dots, corner, smile curve, two dashes. | stamp set | nothing | decals | PICK the broken ring (gap survives shrinking). |
| `12_Office_and_personal_letter.jpg` TEXT | Typed office card "Dear beneficiary, We write on behalf of an estate that has named you. There is nothing for you to pay." Envelope. Handwritten letter "Dear you, I am sorry we never met..." signed "With love, from a distance." with a brown ring. | the two voices | `LETTER1`, `LETTER2` | the two paper skins | Typed = mono font, grey stock. Handwritten = script, cream stock. |

### A4. Other pictures in the repo from ChatGPT or about the Gift

| File | Shows | Mark | Use |
|---|---|---|---|
| `gift/maps/sea_chart_price.png` (made by our code, not ChatGPT) | Sea chart: 304 parcels, dot colour = price, ring = the gifted parcel, tan = land. | chart | Looks like a ready-made "sea chart" screen skin. |
| `gift/maps/score_parts.png` | Bar chart: beach, flat, harbour, view, wildlife, water, gaps, hazard, suitability for 3 parcels. | chart | Good "why this island" card. |
| `approaches/water.png` | Green/black distance map of an island (tool output). | tool | Not art. |
| `games/city-lab/inputs/chatgpt-2026-11-21/contact_sheet_rendered.png` | Ten City Lab buildings on a green table: bakery, windmill, market stall, cottage, workshop, lighthouse tower, boathouse, barn, school, power shed. Toy-wood. Time buttons x1 x5 x20. | UI words | Ten tiny-building looks; lighthouse tower is a tall pale shell. |
| `games/sofa-siege/art/pack3/textures/04_rusty_tin.png` | Rust tile, grey flakes, six rivets. | none | Tile for hulk, shed roof, barrel. |
| `games/sofa-siege/art/pack3/textures/06_rope_rows.png` | Rope rows, brown gaps. Plain and a bit flat. | none | Weak. Better to draw rope in code. |
| `games/sofa-siege/art/pack3/characters/03_green_builder.png` TEXT (labels) | Green Builder mouse, 4 views: miner helmet with lamp, scarf, mallet, planks and rope on back. | clay toy | Shows a four-view sheet layout (front, side, back, 3/4). Mouse is for Round Table, not the Gift. |
| `games/sofa-siege/art/pack3/textures/01..08` (not each opened: I looked at 04 and 06 only) | wood planks, blue and red paint, canvas, grass, fur swatches. | | Plank, canvas, grass tiles could feed the Gift. |

Not opened: Round Table pack3 `characters/01`, `02`, `textures/01 02 03 05 07 08`, `references/` (folder named in the handover is not in the repo). The original ChatGPT pictures for the Round Table, the Living Islands zip (12 pictures) and Captain Crumb prompts "stay with Harry" (see C07 and sofa-siege DESIGN). Not in the repo.

### A5. Whirlpool check (owner rule: great storm only)

| Picture | Whirlpool | Owner decision (26 Nov) |
|---|---|---|
| opening 01, 02, 03, 08 | yes, full | RE-RENDER without it (asked in `asks/intro/for_chatgpt/PROMPT_FOR_CHATGPT.md`) |
| opening 04, 05 | yes | keep |
| opening 06, 07 | weak | keep a weak dying swirl |
| opening open-sea, salvage | none | fine |
| look/*, prelude/* | none | fine |

Warning: `frontdoor/frontdoor.html` uses `06-wrack-line.jpg` as its title backdrop. That still shows a weak swirl. Fine by the rule, but swap when a calm one arrives.

### A6. Text, brands and faces in pictures

- TEXT: look 07, 08, 09, 10, 11, 12; prelude 04, 12. Words are our own (no real brand). Prices and counts are marked "illustrative" in the notes.
- BRAND: none found.
- FACE: look 01, 01b, 01c (rower, side view, cap); opening 03 (three small villagers); prelude 07 (waving woman with a hat, small). Owner rule says keep people small, distant or from behind. The rower and the cap break it (see `targets/README.md` rule 2).
- Rule note: owner now ALLOWS robot eyes (25 Nov). Still no mouths, no speech.

### A7. Whole-set summary: what the pictures ask for that is NOT built

1. Caustics, see-through shallows, pearl dawn grade.
2. Joystick, big icon stock strip, contextual Dock button (look/07).
3. Paper-and-teal Ledger + Catalogue screen skin with drawn goods (look/08).
4. Town screen with goods, happiness, population and five tabs (look/11).
5. Thatched cottages, people, cistern, veg beds as 3D.
6. Whole prelude (13 scenes) and the mainland palette (grey-brown and wet sodium).
7. Washing line, villagers, fire, and four filled bays in the quay shot.
8. Rope-bound raft in the Great Wash. Rainbow. Wet reflections.
9. Tide pool, shells, glass float in net, orange tool case on the wrack line.
10. Loaded-boat draught and crate procession; arrows that retire.

---

## B. THE CHATGPT TEXT FILES

Counts: 15 text files read in full, plus the 10 City Lab recipe JSONs (header fields and systems read, not every part). Also scanned by grep: every file naming ChatGPT (about 40 files); the useful ones are listed at the end of B.

### B1. `targets/opening/CAMERA_PLAN_FROM_CHATGPT.md`

Summary: 90-second film. Eight shots with times: 0-9 night watch, 9-20 first light, 20-36 working quay, 36-47 long swell, 47-59 great wash, 59-70 wrack line, 70-81 arrival, 81-90 first repair. Plus continuity and production risks.

Gift could use:
- One painted mooring post or ochre float carried through shots 3, 5 and 6 (continuity token).
- Two-note winch sound that returns on the robot's first move (built idea: `opening_sound.js`).
- Rope snag then a raft forms as one moving group, with a few loose bits left.
- Ending: stop camera when the gloved hand withdraws, relay click, hold on the lens light.
- Let the player take the final battery action on first view, or start beside the repaired machine.
- Turning debris shows a pull under the water; origin stays an open story question.
- Test a low-res lighthouse beam and moving highlight band on iPad.

### B2. `COLOUR_PALETTE_FROM_CHATGPT.md`

Summary: 12 exact hex samples from frames 02, 05, 06.
Gift could use (grading targets, already used in `research/OPENING_BUILD_PLAN.md`):

| Sample | Hex |
|---|---|
| Sunlit cloud | #A2848C |
| Cloud shadow | #6F6F8B |
| Current | #234C60 |
| Water reflection | #365061 |
| Storm ceiling | #232436 |
| Breaking crest | #14303C |
| Wash | #A7B2C8 |
| Floating wreckage | #2B2B2D |
| Grey dawn sky | #D2C3C0 |
| Horizon band | #627788 |
| Shoreline | #647182 |
| Wreck area | #6F615E |

### B3. `SEA_AND_SALVAGE_FROM_CHATGPT.md`

Summary: how to build water in layers and what comes ashore.
Gift could use:
- FIRST THING TO BUILD: one long plank between boat and lighthouse; near end rises first; crest hides the lighthouse foot. Test: can you tell wave direction with sky reflections off?
- Water layers table: open crossing (two long waves + chop), sheltered dock (float taps a post), great wash (separate drift from height), falling tide (wave runs up, drains round stones).
- Seven finds with behaviour and first-use -> later-use: driftwood, sawn planks, rope/net/cork, glass floats, tin/brackets/pulleys, sealed vs breached crates, kelp/shells/birds.
- Marked plank with a pale painted end: in bay (frame 03), wedged (05), on wrack line (06), picked up for first dock repair. Stable ID. Pick once, gone after save and reload. Storm redistributes, never duplicates. (Built idea: `plank-pale-01` in `research/OPENING_BUILD_PLAN.md`.)
- Budgets: 33.3 ms iPad, 16.7 ms Radeon as candidates.
- Three test tables (sea trial, storm test, shoreline test).

### B4. `asks/intro/for_chatgpt/PROMPT_FOR_CHATGPT.md` (our message TO ChatGPT)

Summary: thanks, whirlpool correction, then six asks: turnaround sheets (hauler, sorter, stacker, hulk, jetty, four bays), texture sheets (rust, salt wood, mossy rock, wet sand, rope, cloth, ochre paint), five small details per shot, the title moment, sound notes per shot, what to cut.
Gift could use: it is an OPEN ORDER. Reply not in repo. Rules in it (hopeful, cosy, no gore, no brands, no hidden helper shown, robots one eye, no mouths) are the style guard.

### B5. `games/sofa-siege/inputs/BUILD_BRIEF_01_by_ChatGPT.md`

Summary: Round Table "Marble Lobber" build brief. Named kit parts and sockets, part-level damage, supports and braces, salvage reclaimed once, follow-up queue of 5 pictures.
Gift could use:
- Named, stable sockets for mounting and operation (same as Gift robot fittings).
- Hit lands on a PART with id, not a health bar: use for storm damage to jetty and sheds.
- "Reclaim once, never duplicate" = Gift rule 2.
- Working rule: Inspect, reuse, refine, test.
- Always label "visual mock-up" vs "tested gameplay".

### B6. `games/sofa-siege/art/pack3/HANDOVER_by_ChatGPT.md`

Summary: Art Pack 3. 8 texture tiles (1024, seamless, edge diff 0), 3 mouse four-view sheets, 6 AR cards, print PDFs. Honest: nothing in the game yet; no camera test.
Gift could use:
- Tiles: `01_wood_planks`, `04_rusty_tin`, `05_cream_canvas`, `07_grass_moss_daisies` fit jetty, hulk, tarp, island grass. 512 px copies already in `games/sofa-siege/tex/`.
- Method: swap ONE material first, check frame rate on the iPad, then migrate the rest.
- Reproducible Python recipes (`code/build_textures.py`) are named, but the `code/` folder is not in this repo (only the PNGs and manifests).
- Four-view character sheet layout as a template for robot turnarounds.

### B7. `games/city-lab/shared/cloud/inputs/chatgpt_c06_review.md`

Summary: review of the C06 infrastructure note. Radial power and water trees with capacity; three paper tests with numbers; ranked risks; four owner questions.
Gift could use:
- P1 power: 9 kW source, homes cable 2.0 vs demand 2.8 gives 71.43%; upgrade cable to 4.0 gives 100%. A "dim building shows why" loop.
- P2 water: well 4.0, bakery pipe 1.0 vs want 1.5 gives shortage 0.5.
- P3 roads: effective distance = cells x max(1, trips/capacity).
- Five-minute loop: overload -> choose bigger cable or lower demand -> watch a street brighten.
- Build only one network at a time. Fix C03 oddities first.
- Gap to remember: 6 kW supply vs 8.8 kW demand has no unique answer until shared shortage is defined.

### B8. `games/city-lab/inputs/chatgpt-2026-11-21/` (the City Lab pack)

Files: `HANDOVER.md`, `missing_parts.md`, `thinking.md`, `C01_RESULTS.json`, `contact_sheet_rendered.png`, `recipes/recipe_01..10.json`.
Summary: ten data-only buildings. Real `CityValidate.parse` accepted 10 of 10 first try (C01_RESULTS). Recipes are immutable test inputs (`games/city-lab/shared/PROTOCOL.md`).

| # | Id | Name | Parts | Gift use |
|---|---|---|---|---|
| 01 | bakery_side | Side Street Bakery | 19 | kiosk or galley (flour -> bread) |
| 02 | windmill_model | Windmill Store | 17 | wind mill / turbine look (sail static; net income -12/min in the 5-min run) |
| 03 | market_canvas | Canvas Market Stall | 8 | the KIOSK build card (look/10); fruit by cart |
| 04 | cottage_blue | Blue Cottage | 15 | the COTTAGE build card; no repair worker (empty roles) |
| 05 | workshop_tools | Tool Workshop | 18 | workshop: wood -> tools; sorting yard |
| 06 | lighthouse_tall | Coastal Light Tower | 16 | the LIGHTHOUSE project; static shell, no beam |
| 07 | boathouse_blue | Blue Boathouse | 16 | boat shed; fish by cart |
| 08 | barn_supply | Supply Barn | 16 | store for grain and hay (stock bay look) |
| 09 | school_room | Little School | 16 | later town building |
| 10 | power_shed | Power Control Shed | 17 | power: consumer only, NOT a generator |

Gift could use:
- Lighthouse recipe 06 as the lighthouse project's parts checklist.
- Market stall 03 as kiosk, cottage 04 as cottage. Both sit in the Gift's five-build list.
- Missing parts table (lantern, lens, rotating beacon, boat hull, jetty, cleat, generator...) = a ready to-do list for kit parts.
- `thinking.md` next step: four buildings, one district; three actions: place, connect, repair; five-minute problem-fix-result loop. Same idea as Gift's CLEAR/CARRY/SORT/DECIDE.
- Three possible games (growing town, engineering islands, build-and-rebuild village). "Engineering islands: connect specialised settlements by bridge or boat" is the Gift's shape.
- Caution from `thinking.md`: "pretend systems" (stock from nowhere, a power shed that "generates") break the Gift rule 1.

### B9. `games/city-lab/shared/cloud/C07_LIVING_ISLANDS_INTAKE.md` (our review of ChatGPT's "Living Islands" zip, not ChatGPT's own words)

Gift could use: late-arriving news with decisions under uncertainty (strongest idea), knowledge vs world truth, tide clock, labour ledger, two openings on the same seed, stop rules ("owner must find a reason to try the other opening"). The zip's 12 pictures are private and not in the repo.

### B10. ChatGPT work recorded elsewhere in the repo (read as context)

| File | What ChatGPT gave | Gift use |
|---|---|---|
| `research/STORY_REVISION_V2.md` | 13-step critic review of story and deck | Letter P2 line change ("easier to send than to turn up"); nobody official states a relation; helper never shown |
| `research/IDEA_HERITAGE.md` | credit table | Whirlpool only with Great Storm; two-note winch; four bays drawn in frame 03 |
| `orders/ORDER_2_exact_parts_and_refining.md` | four recipes from a ChatGPT concept picture (not in repo): turbine shed at a blowhole, viewing platform with float lamp, crane quay, reed hide | `buildpack/cards/*.json` already built from these |
| `buildpack/BUILD_CARD.md` | card checker; `cardToAsk()` writes one picture ask per card | auto-write the next picture ask |
| `research/CHARACTERS.md` line 207 | split: ChatGPT does turnarounds, palettes, garment patterns; we check triangles, bones, UV | process to copy |
| `research/DEMO_ROADMAP.md` (T6) | opening touch-up, fort decoration, shot list | open ask |
| `games/base-camp/HANDOVER.md` build 17 | animated Backpack Scout mouse GLB (`games/base-camp/assets/basecamp_mouse_scout_ANIMATED.glb`) | animated GLB loading pattern; a scout character if ever wanted |
| `games/city-lab/DISTRICT.md` | `districts/patch_row.json` uses ChatGPT's small recipes | district rules |
| `games/captain-crumb/STORY.md` | picture prompts for ChatGPT | prompt style |

Not opened: the `.json` bodies of recipe_01..10 beyond names and systems; `games/sofa-siege/LAB.md` weapon list credits to ChatGPT (read lines only).

---

## C. THE OTHER GAMES

Counts surveyed: 6 (baguettes-and-ballistics, base-camp, captain-crumb, city-lab, room-kit, sofa-siege). Also read `games/START_HERE.md`, `games/COUNCIL_QUESTIONS.md` (title only), top-level README/CHANGELOG/`docs/` (nothing on the Gift or town; they cover the God's Eye View planner, cameras, flights).

### C1. baguettes-and-ballistics (`games/baguettes-and-ballistics/`)

What: "Mealtime Mayhem", Micro Machines-style toy war across a kitchen, one 6,800-line `index.html` (three.js r128). Six levels, finale, gumball, Kitchen Run obstacle race, AR mode, My Track. Finished and playable per `games/START_HERE.md`.
Tests: `test_buttons.js`, `test_commander.js`, `test_drones.js`, `test_kr_solid.js`.

Reusable for the Gift:
| Part | Path | Why |
|---|---|---|
| Drone and commander map ideas | `test_drones.js`, `test_commander.js` | Gift plan lists "drones, commander map, fog of war" (`GIFT_MASTER_PLAN.md` section 4) |
| Water, ferries, bridge, boats (Level 4 Sink, Level 6) | `index.html` | boat ferry across water |
| 16-bit talk boxes | `HANDOVER.md` | NOT wanted (owner: no speech) |
| House rules: `shared()` geometry, `disposeTree()`, never auto-format | `games/START_HERE.md` | iPad memory |
| Dark-drawer light-only-where-touched (Level 3) | `DESIGN.md` | night/fog fog-of-war look |
| `webxr-polyfill.js` | root of game | AR host support |

### C2. base-camp (`games/base-camp/`)

What: tiny colony that settles the real surfaces of your room in AR. Scan, zones, utility-AI settlers, away simulation and diary, recognition (COCO-SSD), save with backup slot, field recorder. About 9,000 lines (`index.html` plus `models/`). Systems only; art not final.

Reusable:
| Part | Path | Why |
|---|---|---|
| Away simulation and diary ("welcome back") | `index.html` AWAY section (`awaySim`, `awaySummary`) | Gift clock runs days while player is away; letters, boats arrive |
| Safe save (`safeWrite` keeps `-bak`, read-back check) | `index.html` | Gift `li.gift.day1` save |
| Utility AI settlers, requests | `index.html` COLONY (`simSettlement`) | people with jobs, cable car asks |
| Economy, market, places, decor models | `models/economy.js`, `market.js`, `places.js`, `decor.js` | Gift market and town |
| Almanac / creatures / rooms JSON | `almanac.json`, `creatures.json`, `rooms.json` | wildlife route data |
| Animated mouse GLB (from ChatGPT) | `assets/basecamp_mouse_scout_ANIMATED.glb` | a small animated character pattern |
| Report card and "Did the cup move here?" ask | `index.html` | change-detection style asks |
| Stress results | `STRESS_RESULTS.md` | how to count load |

### C3. captain-crumb (`games/captain-crumb/`)

What: story outline only (`STORY.md`), no code. AR story: Captain Crumb walks home through your real house; place ramp, bridge, zip line; the Baron hunts. Status: outline for Harry to approve.

Reusable: the "you help, he does it" rule (player places a few helpers, character acts) matches "robots do, you decide"; picture-prompt format for ChatGPT.

### C4. city-lab (`games/city-lab/`)

What: designs, builds, inspects and simulates ONE city building from JSON data, then a district layer. Validator rejects 75 hostile recipes. 332 checks pass (CITYLAB.md); district tests 70+11+29. C03 district demo, C06 infrastructure design note (design only), C07 Living Islands intake.

Reusable (Living Islands may import by relative path, pinned, never copy; `README.md` separation rule):
| Part | Path | Use for Gift |
|---|---|---|
| Recipe format `rtk.building` v1 | `RECIPE.md`, `validate.js`, `whitelist.js`, `supports.js` | build CARDS as data for the Gift's five builds and `buildpack/cards` |
| Support rule (what falls when a part goes) | `supports.js`, `tests/support-test.js` | storm damage to jetty/shed |
| Builder from JSON to meshes | `build.js`, `parts.js` | cottage, kiosk, lighthouse, boathouse |
| Deterministic sim (jobs, stock, power, deliveries, repair) | `sim.js` | ledger, workers, parcel deliveries |
| District rules (demand decay, shared power factor, deliveries need open road) | `district.js`, `districts/patch_row.json`, `DISTRICT.md` | town on the island |
| Evolution sidecar (upgrade with cost + required drawback) | `shared/cloud/C02_EVOLUTION_PROPOSAL.md`, `shared/cloud/examples/` | upgrades with honest drawbacks |
| "What changed and why" log | `district.js` | Gift event log |
| Ten ChatGPT recipes | `inputs/chatgpt-2026-11-21/recipes/` | see B8 |
| Hand-made detailed recipes | `recipes/*.json` (bakery, cart_stall, home_cottage, house, market_hall, power_shed, shed, workshop) | kiosk, cottage, shed |
| Tools: compare, experiments | `tools/compare-looks.mjs`, `tools/c03-experiments.js` | measurement |
| Paper-test pattern | `shared/cloud/C06_INFRASTRUCTURE_DESIGN_NOTE.md` | power/water tree later |
| Lesson: demand caps sales, not production | C02 finding 1 | Gift market: sell price needs demand |
| Lesson: warm-up and whole cycles when measuring | C03b | benchmark rule |

### C5. room-kit (`games/room-kit/`)

What: shared AR "room brain" lifted from Base Camp (surfaces, spots, clutter, room memory, sticker lock). Step 1 only: `vision.js` (sticker maths, FAST/BRIEF matcher), 164 lines. Plan in `KIT_PLAN.md`.

Reusable: rules for iPad (no top-level names HelloXR defines, e.g. `lerp`; classic scripts, no modules; comments `/* */` not `//` in long lines; never prettier); table/AR anchoring for the "table as a window onto a larger sea" idea in C07. Privacy rules (pictures read in memory only, descriptors stored, nothing uploaded).

### C6. sofa-siege (Round Table Kingdom) (`games/sofa-siege/`)

What: tabletop siege toy game with mice, forts and a Marble Lobber. Rules v2 "Break the camp"; Lab sandbox with range report; AR; bot proof (`BOT_REPORT.md`). 3,000-line `game.js`, `models.js` (1,076 lines).

Reusable:
| Part | Path | Use |
|---|---|---|
| Procedural toy-wood model builder: `Bld`, atlas, jitter, lashings, dents | `models.js` (`lash`, `dentGeo`, `jit`, `makeAtlas`) | rope lashings and worn wood for jetty, bays, robots (City Lab already imports it) |
| Hand-painted tiles and 512px copies | `art/pack3/textures/`, `tex/` | planks, tin, canvas, grass |
| Part-level damage with ids, supports, debris budget | `game.js`, `tests/v2-test.js`, `DESIGN.md` | storm damage |
| Mice mend fallen pieces (reclaim once) | `DESIGN.md` | robots carrying wreck pieces |
| Lab / range report pattern (every ammo against every target, headless) | `LAB.md`, `RANGE_REPORT.md`, `tests/range.js` | test every robot fitting against every salvage item |
| Pull-back aim UI | `tests/pull-test.js` | maybe for rope throw |
| Four-view character sheet template | `art/pack3/characters/` | robot turnaround sheets |
| Bot proof (win rates) | `tests/proof.js`, `BOT_REPORT.md` | automatic playtests |
| Mock-ups vs tested-gameplay labelling | `inputs/BUILD_BRIEF_01_by_ChatGPT.md` | honesty rule |

### C7. Top-level README, CHANGELOG, docs/

Nothing about the Gift, Living Islands or the town. They describe the God's Eye View map and camera planner (`docs/CURRENT-STATE.md`, `docs/INFRASTRUCTURE-LAYERS.md`, `docs/PERFORMANCE.md`). Only possible reuse: `docs/PERFORMANCE.md` for budget wording. The Gift docs live under `games/living-islands/` (`GIFT_MASTER_PLAN.md`, `research/THE_GIFT_DESIGN.md`, `research/THE_GIFT_VISION.md`).

---

## D. TOP 20 THINGS THE GIFT SHOULD STEAL OR MATCH (ranked)

| # | Thing | Path | Why |
|---|---|---|---|
| 1 | The first-day HUD: Day pill, Menu, gold ring on target, 4-cell stock strip with icons, joystick, contextual Dock, one hint pill | `targets/look/07_First_day.jpg`, notes in `targets/look/BUILDER_NOTES.txt` | This is the owner's chosen screen. Ring, hint and stock exist in logic (`menu.js`, `gift_day.js`); joystick and icon strip do not. Biggest visible gap. |
| 2 | Opening geography and camera plan | `targets/opening/02-first-light.jpg`, `targets/opening/CAMERA_PLAN_FROM_CHATGPT.md` | Already the backbone of `opening.js`. Keep as master. |
| 3 | The marked pale-ended plank and one ochre float carried through shots 3, 5, 6 | `targets/opening/SEA_AND_SALVAGE_FROM_CHATGPT.md` | Gives a first dock repair with a story and keeps "no piece appears or vanishes" visible. |
| 4 | The two letters: typed office card + handwritten note, two stocks and fonts | `targets/prelude/12_Office_and_personal_letter.jpg`, `targets/look/09_Letter.jpg` | Exact words and look are ready. Big text suits the owner. |
| 5 | Catalogue and Ledger paper screen (ten goods, two balances, lantern Reach, Order) | `targets/look/08_Catalogue.jpg` | `CATALOGUE` in `gift_day.js` already matches the ten goods. Only the skin and icons are missing. |
| 6 | Robot look: ochre yellow, square head, ONE round lens eye, tracks, gripper arm; green lamp eyes on the small ones | `targets/opening/03-working-quay.jpg`, `08-first-repair.jpg`, `targets/look/01_Dawn.jpg` | Matches owner's 25 Nov eyes change. 08 is the model close-up for the key moment. |
| 7 | Lighthouse and its beam as the night anchor | `targets/look/04_Night.jpg`, `targets/opening/01-night-watch.jpg`, `games/city-lab/inputs/chatgpt-2026-11-21/recipes/recipe_06.json` | Lighthouse is the first project. Picture gives the look; recipe 06 gives the parts; `missing_parts.md` lists lantern, lens, beacon as to-do. |
| 8 | The palette hex table | `targets/opening/COLOUR_PALETTE_FROM_CHATGPT.md` | The film is pale next to the targets (`research/OPENING_PROTO_REPORT.md` open problem 2). A grade pass fixes the most with the least. |
| 9 | Build menu layout: picture, cost chip, purpose, need chips, 3 stage cells, single active build | `targets/look/10_Build.jpg` | `menu.js` NOW tab already has rows; add thumbnails and stage bars. `buildpack/pictures/index.json` is empty, waiting for art. |
| 10 | The dock in three stages: string line, frame, deck + lantern | `targets/look/03_Dock.jpg` | Gives the repair three readable steps and a lamp reward. |
| 11 | City Lab recipe/validator/sim as build cards | `games/city-lab/RECIPE.md`, `validate.js`, `sim.js`, `games/city-lab/inputs/chatgpt-2026-11-21/recipes/` | Already allowed by the separation rule (import by relative path). Cottage 04 and market stall 03 are two of the five builds. |
| 12 | Salvage list with behaviours (driftwood, planks, net and cork, glass floats, tin and pulleys, sealed/breached crates, kelp and shells) | `targets/opening/SEA_AND_SALVAGE_FROM_CHATGPT.md`, `targets/opening/salvage-on-the-wrack-line.jpg` | Fixes "dots in the sea". Picture shows what each looks like. |
| 13 | Town screen: goods panel, happiness, population, five tabs | `targets/look/11_Town.jpg`, `town/town_sim.py` | The headless town sim exists (26 buildings, 10 goods, 39 tests). It has no screen. This is its screen. |
| 14 | Prelude look and scene list (13 scenes, runner/diamond motif, ring stamp) | `targets/prelude/*.jpg`, `targets/prelude/BUILDER_NOTES.txt` | Gives the emotional start. Cheap path: still layers and static meshes with tap points. Pick the broken-ring stamp (`11_Six_stamps.jpg`). |
| 15 | Great Wash raft: rope snag, group moves as one, loose bits remain | `targets/opening/05-great-wash.jpg`, `CAMERA_PLAN_FROM_CHATGPT.md` | The film's high point. `opening.js` has crest and whirl tracks; the raft does not exist. |
| 16 | Wet-ground and weather trio: bright, dawn, drizzle (same scene, three weathers) | `targets/look/01_Dawn.jpg`, `01b_Bright.jpg`, `01c_Drizzle.jpg` | One test scene for `weather.js`; rule: hint and input stay the same in every weather. |
| 17 | Part-level damage with supports and "reclaim once" | `games/sofa-siege/models.js`, `games/city-lab/supports.js`, `games/sofa-siege/inputs/BUILD_BRIEF_01_by_ChatGPT.md` | Storm damage that has a visible cause and returns pieces once. |
| 18 | C06 power and water paper tests (9 kW, cable 2.0 vs 4.0, etc.) | `games/city-lab/shared/cloud/inputs/chatgpt_c06_review.md` | Ready numbers for the cistern, solar and pump chain; "dim building shows why". |
| 19 | Base Camp away-simulation and diary, safe save with backup | `games/base-camp/index.html` (AWAY, `safeWrite`) | The Gift runs days while the player is away; "welcome back" log of what the robots did. |
| 20 | Seamless tiles: rusty tin, planks, canvas, grass | `games/sofa-siege/art/pack3/textures/` (512 px in `games/sofa-siege/tex/`) | Free ready-made hulk/jetty/tarp skins. Swap ONE material first and measure iPad speed. |

Also worth a note (not ranked):
- `gift/maps/sea_chart_price.png` is a ready look for the sea chart screen (look/12 left monitor).
- Re-render ask for opening 01, 02, 03, 08 without the whirlpool is still open (`asks/intro/for_chatgpt/PROMPT_FOR_CHATGPT.md`). No reply is in the repo.
- Opening still-vs-target gaps are logged in `research/OPENING_PROTO_REPORT.md` and `research/OPENING_DETAILS_REPORT.md`.

## E. Things I could not open or check

- ChatGPT's reply zip to the PROMPT (turnarounds, textures, details): not in the repo.
- Round Table Concept Pack 01 pictures, the Living Islands zip's 12 pictures, the Captain Crumb pictures: "stay with Harry", not in the repo.
- Art Pack 3 `code/`, `references/`, `cards_set2b/`: named in the handover, not in the repo.
- Six Round Table texture tiles and two mouse sheets not viewed.
- I did not run any game, test, or page. All "Built" statements come from docs and code headers.
