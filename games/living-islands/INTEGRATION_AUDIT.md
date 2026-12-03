# INTEGRATION AUDIT: what is built, what is in the game, what we missed

Written 3 Dec 2026. Base: origin/citylab/cloud-islands at 65017358.
Read-only on game code. Two new files only: this note and `audit_flags.js`.

How it was checked:
- Every "state" below comes from the loader lines in `islands_look.html` (lines 56 to 84) and from `gift_day.js:447` (the switches the Gift turns on by itself).
- Run `node games/living-islands/audit_flags.js` to print the loader, all 117 flag names with file:line, and the files the page never loads.
- The six atlas sheets, the six-systems picture and the four handover pictures were looked at, not just listed.
- Number checks against the atlas are in `atlas/ATLAS_AUDIT.md`. Reused here, not redone.
- No browser test was run (machine busy). So "visible" means "the code draws it". Nobody looked at a screen for this audit.

"The default game" = `islands_look.html?game=gift` with nothing else on the link.
That link turns on by itself: world 9001, camp start, repair jetty, sky clock, weather auto, boat kit, rowing boat.

---

## 1. ONE-PAGE SUMMARY

- **63 components** exist in the folder (table in section 2).
- **15 are in the default game.** That is under a quarter.
- **19 more are finished but behind a switch on the link.**
- **14 are code with tests that no page loads.**
- **9 are prototype pages on their own.**
- **6 are art or paper only.**

The default game today shows: one island, the camp, 3 robots, the jetty repair, 5 builds (3 of them are plain blocks), the rowing boat, the wave sea, a small storm with the swirl, sound, day and night.

### The 10 biggest things built but NOT in the default game

| # | Thing | Where it is | Why it matters for a fun level |
|---|---|---|---|
| 1 | The clearing crew: 3 robots clear the shore together and sort into 4 heaps | `&crew=1` | This IS "things moving around". Off by default. |
| 2 | The build menu with 4 new builds and "next goal" | `&menu=1` | The owner said "I haven't got any menus". It exists. Off. |
| 3 | Drones and the commander map | `&menu=1&drones=1` | Flying things, fog of war. Off. |
| 4 | Sky moods: rainbow, sun rays, frost, clear night, northern lights | `&moods=1` or `&mood=night` | The owner asked where the northern lights went. Off. |
| 5 | The MAX sea: 48 waves, 100,000 spray points, real floating salvage | `sea_proto/index.html` only | The owner asked where the maxed-out sea went. Not in the game at all. 'max' is blocked in the game (`islands_look.html:1466`). |
| 6 | Dock props and lanterns, bigger lit robots, a stronger storm look | `&polish=1` | Makes the dock look lived in. Off. |
| 7 | Graphics menu (Auto, Low, High, Ultra) | `&gfx=1` | The "turn it down" promise. Off. |
| 8 | Max-detail models: dinghy, wreck, collector robot, 8 kit pieces | `assets/*/*_max.glb` | Built. No page loads any of them. |
| 9 | The lookout robot, and 6 more robot shapes with models (walker, roller, snail, crab, scout, water robot) | `&spotter=1`; `assets/collector/world_robots/` | Lots of different robots exist as models. The default game shows 3. |
| 10 | Seven tested ledgers that no page loads: workshop tool swap, grow, soil, market (sell to the parcel boat), parcel order, wrack, plus the path ledger that only draws marks | `workshop/ grow/ soil/ market/ parcel/ wrack/ paths/` | All the "attachments" and "routes" logic. Zero of it is seen. |

Also hidden: the story letters (`&story=1`), the 53-piece storm (`&storm53=1`), the lighthouse beam (`&light=1`), the animals (`&life=1`), the one tracked plank with a real arm grab (`&custody=1&arm=low`), the title screen (`frontdoor/`), the six-island level map (`level1/`).

### The whirlpool, the sea and the northern lights: straight answers

| Owner asked | Truth in the code |
|---|---|
| Whirlpool | It IS in the default game. It is the "swirl" in `storm.js:709`. It only shows during the storm, then fades. It is a flat turning disc. Nothing is pulled in. |
| Maxed-out sea | The game sea is ON by default with 8 waves (iPad), 16 (desktop), 24 (Radeon). The 48-wave MAX sea with spray and flotsam lives only in `sea_proto/`. |
| Northern lights | Built in `moods.js`. Needs `&moods=1`. Then only about 1 clear dark night in 6 has it (`moods.js:37`). `&mood=night` forces the clear night. |

---

## 2. COMPONENT TABLE

State words:
- **DEFAULT ON** = in `?game=gift` with no other switch.
- **FLAG** = finished, needs a switch on the link.
- **CODE ONLY** = code and tests, no page loads it.
- **PROTO PAGE** = its own page, not the game.
- **ART/DOC** = models, pictures or paper.

Size: S = a day or less. M = a few days. L = a week or more.

### 2a. In the default game (15)

| # | Name | What it is | State | File | Needs | Size |
|---|---|---|---|---|---|---|
| 1 | Home island | World 9001, one island | DEFAULT ON | `world_view.js`, `landform/worlds/seed9001/` | nothing | - |
| 2 | First day | Letter, crate, 8 finds, 5 builds, save | DEFAULT ON | `gift_day.js` | 3 of 5 builds are blocks: need models | M |
| 3 | Where-from helpers | Stock bays, worn tracks, kit chain | DEFAULT ON | `where_from.js` | nothing | - |
| 4 | Physical layer | Crates carried up the beach, heaps, build stages | DEFAULT ON (`&physical=0` turns off) | `physical.js` | nothing | - |
| 5 | Rowing boat | Boat you drive, thumb stick, load | DEFAULT ON | `boat_drive.js`, `boat_motion.js` | motor is `&motor=1` | S |
| 6 | Boat models | Dinghy, sailer, work boat, wreck | DEFAULT ON (`boatkit=1`) | `assets/boatkit/` | nothing | - |
| 7 | Camp and kit pieces | Lean-to, rain barrel, drying rack, crates, cairn, relic hull | DEFAULT ON | `camp_start.js`, `assets/camp/kit_b64.js` | nothing | - |
| 8 | Camp robots | 3 robots with a day routine, charge, bays | DEFAULT ON | `camp_start.js` | more kinds, real grab | M |
| 9 | Jetty repair | Broken jetty you mend plank by plank | DEFAULT ON (`repair=1`) | `repair_physics.js`, `assets/repair/` | nothing | - |
| 10 | Wave sea | Real waves, boat and crates ride them. 8 / 16 / 24 waves | DEFAULT ON (`&waves=0` off) | `sea_waves.js` | MAX tier blocked | see 5 |
| 11 | Storm and haul | Barometer, surge, swirl (whirlpool), about 8 heaps wash up | DEFAULT ON (`&storm=0` off) | `storm.js` | nothing | - |
| 12 | Sound | Sea, wind, rain, robots, storm, island song. All synthesised | DEFAULT ON (`&sound=0` off) | `audio.js`, `audio_song.js`, `gift_sound.js` | not tuned by ear (file says so) | S |
| 13 | Sky clock | Sun, moon, stars, tide, window glows | DEFAULT ON (Gift sets `clock=1`) | `sky_clock.js` | nothing | - |
| 14 | Weather | Clouds, rain, fog, seeded schedule | DEFAULT ON (Gift sets `weather=auto`) | `weather.js` | nothing | - |
| 15 | Shared sea, kit and tier code | Shaders, trees, quality logic | DEFAULT ON | `li_sea.js`, `li_kit.js`, `ultra.js` | nothing | - |

### 2b. Finished, behind a switch (19)

| # | Name | What it is | Switch | File | Needs to be in the game | Size |
|---|---|---|---|---|---|---|
| 16 | Clearing crew | 2 haulers + 1 sorter clear junk into 4 heaps | `&crew=1` | `crew.js`, `crew/crew_model.js`, `team/team.js` | review fixes, then default on | M |
| 17 | One tracked plank | A plank with an identity and a witness log | `&custody=1` | `custody/`, `custody_bridge.js` | merge with crew pieces | M |
| 18 | Low grab arm and boat hoist | Arm really reaches the plank. Hoist lifts it off the boat | `&custody=1&arm=low` | `custody_arm.js` | grip work in progress | M |
| 19 | Lookout robot | Tall stilt robot that watches the sea | `&spotter=1` | `spotter.js` | default on | S |
| 20 | Build menu | What can be built, what is short, next goal, 4 new cards | `&menu=1` | `menu.js` | default on. Landscape scroll is weak (ledger I-015) | S |
| 21 | Path marks | Mark a path on a grid. "No robot can do this yet" | `&menu=1` | `paths/`, `menu.js:352` | a robot that builds it | L |
| 22 | Drones and commander map | Survey drones, fog of war, map | `&menu=1&drones=1` | `drones/`, `drones_world.js`, `drones_map.js` | default on after menu | S |
| 23 | Story engine | Letters and notes from a deck (42 of 260 events show) | `&story=1` | `story/`, `story_glue.js`, `gift/events.json` | default on, check the clock | M |
| 24 | 53-piece storm | First storm leaves 53 pieces from 3 wrecks | `&storm53=1` | `storm.js:72` | owner pick: 8 heaps or 53 pieces | S |
| 25 | Graphics menu | Auto, Low, High, Ultra in the menu | `&gfx=1` | `graphics_menu.js`, `graphics_auto.js` | default on | S |
| 26 | Polish | Cinematic look, dock props, lanterns, lit robots, storm look | `&polish=1` | `polish.js`, `polish_props.js`, `polish_robots.js`, `polish_storm.js` | iPad check, then on | S |
| 27 | Sky moods | Rainbow, sun shower, rays, frost, clear night, northern lights | `&moods=1` or `&mood=<name>` | `moods.js` | default on | S |
| 28 | Macro sea | Tide, swell and storms from a big outer ocean | `&macro=1` | `macro_sea.js` | check it does not fight the wave sea | M |
| 29 | Seabed | Sea floor depth drives colour, foam, drift | `&seabed=1` | `seabed.js` | check with world 9001 | M |
| 30 | Flow pass | Tidal currents, drifting flotsam | `&flow=1` | in `islands_look.html` | check with wave sea | M |
| 31 | Lighthouse light | Beam, range, flash pattern, arrivals see the light | `&light=1` | `light_range.js` | audit (master plan says so), parts checklist | M |
| 32 | Animals | Seals, gannets, puffins, kelp, fish shoals | `&world=N&life=1` | `animals.js` | NOT VERIFIED that it works with `game=gift`. The Gift draws its own blob seals | M |
| 33 | Life-layer robots | Robots along the shore, includes the water robot with paddle wheels | `&world=N&life=1` (off when camp is on) | `robots.js` | superseded by camp robots, except the water robot | S |
| 34 | Cost ladder | Measures what each graphics layer costs | `&cost=1` | `cost_ladder.js`, `tiers.js` | dev tool, keep as flag | - |

Also switches, not counted as components: `&device=ipad|desktop|radeon|ar`, `&q=low|high|ultra`, `&wtier=`, `&motor=1`, `&easy=`, `&dev=1`, `&stage=`. See `audit_flags.js`.

### 2c. Code and tests, no page loads it (14)

| # | Name | What it is | State | File | Needs | Size |
|---|---|---|---|---|---|---|
| 35 | Workshop tool swap | Mounts, tools, rack, swap steps, "does it fit" | CODE ONLY (has its own page `workshop/index.html`) | `workshop/` | wire to camp robots. This is the atlas | L |
| 36 | Grow | Plant, water from a named tank, growth | CODE ONLY | `grow/` | a bed, a tank, a watering robot | L |
| 37 | Soil | Soil patch, bucket, compaction | CODE ONLY | `soil/` | goes with grow and paths | M |
| 38 | Market | Sell to the parcel boat, prices rise with work done | CODE ONLY | `market/` | a sell screen | M |
| 39 | Parcel order | One catalogue order, one crate, opened once | CODE ONLY | `parcel/` | an order screen, tender run | M |
| 40 | Wrack ledger | What the storm left, three wrecks, jetty moment | CODE ONLY (numbers used by `&storm53=1`) | `wrack/` | join to crew pieces | M |
| 41 | Build cards | 4 cards with exact parts (platform, turbine shed, crane quay, hide) | CODE ONLY (copied into `menu.js`) | `buildpack/` | models for all 4, refining | L |
| 42 | Event deck and sea chart | 260 events, land parcels | CODE ONLY (deck read by story) | `gift/` | chart screen | L |
| 43 | Level 1 map | Six islands: home, woods, hoard, seals, rock, wreck | CODE ONLY (python, exported) | `level1/` | 10-step plan in `level1/BUILD_PLAN.md`, about 35 days | L |
| 44 | Town sim | 26 buildings, 10 goods, headless | CODE ONLY | `town/` | later | L |
| 45 | Food and wildlife models | Year-one balance | CODE ONLY | `ecosystem/` | later | M |
| 46 | Digging and forts | Dig, fill, mound | CODE ONLY | `dig/`, `fortify/` | mining route | L |
| 47 | Globe | Climate, drift, arrivals | CODE ONLY | `globe/` | later | L |
| 48 | Capture harness | Makes clips from real play | CODE ONLY (tool) | `capture/` | keep as tool | - |

### 2d. Prototype pages (9)

| # | Name | What it is | State | File | Needs | Size |
|---|---|---|---|---|---|---|
| 49 | MAX sea | 48 waves, spray, rainbow, lightning, real salvage afloat | PROTO PAGE | `sea_proto/index.html`, `sea_proto/salvage.js` | lift 'max' tier, spray and flotsam into the game | L |
| 50 | Opening film | Film engine, sound cues, detail kit | PROTO PAGE | `opening_proto.html`, `opening.js`, `opening_sound.js`, `details.js` | owner wants real gameplay shots instead (ledger C1) | M |
| 51 | Front door | Title, how to play, settings, credits | PROTO PAGE | `frontdoor/frontdoor.html` | 12 hook points listed in `FRONTDOOR.md` | M |
| 52 | Sound check | Hear every sound, rate it | PROTO PAGE | `soundcheck/` | owner's ears | S |
| 53 | Speed probe and benches | iPad probe, Radeon bench, GPU sims | PROTO PAGE | `probe/`, `gpubench/`, `gpusim/` | keep as tools | - |
| 54 | Rubble fort game | Separate small game | PROTO PAGE | `rubble/index.html` | not part of level one | - |
| 55 | Cutaway and bake pages | Volcano cutaway, Blender-baked land | PROTO PAGE | `cutaway.html`, `blend.html`, `blender/*.html` | not part of level one | - |
| 56 | Option boards | People, render, details, kit, macro sea, audio | PROTO PAGE | `people_options.html`, `render_options.html`, `details_board.html`, `sea_proto/kit_board.html`, `macro_sea_view.html`, `audio_proto.html`, `audio_song_proto.html` | pick boards only | - |
| 57 | Workshop page | Try the tool swap by hand | PROTO PAGE | `workshop/index.html` | see 35 | - |

### 2e. Art and paper (6)

| # | Name | What it is | State | File | Needs | Size |
|---|---|---|---|---|---|---|
| 58 | Max-detail models | Dinghy, wreck, collector, 8 kit pieces at top detail | ART (no page loads `_max`) | `assets/*/*_max.glb` | lazy load at Ultra | M |
| 59 | Robot world set | 9 robots: 2 tortoises + walker, roller, snail, crab, scout, spotter, water robot | ART (camp uses up to 3 of them; never the water robot) | `assets/collector/world_robots/` | show more kinds | S |
| 60 | Seal models | 4 seals, 3 detail levels | ART (no page loads them) | `assets/seals/` | replace the blob seals | S |
| 61 | Star fort kit | Fort wall pieces | ART (no page loads them) | `assets/starfort/` | later game | - |
| 62 | Atlas and handover | 6 sheets, six-systems picture, 4 handover pictures | DOC | `atlas/` | sections 3 and 4 below | - |
| 63 | Plans and research | Master plan, ideas ledger, orders, 60 research notes, Blender scripts | DOC | `*.md`, `research/`, `orders/`, `blender/` | section 6 below | - |

---

## 3. ATLAS ROBOTS AND ATTACHMENTS

Big truth first (from `atlas/ATLAS_AUDIT.md`): the game robot is the tracked "collector" tortoise. It is not the atlas dome robot on wheels. No atlas part has its own 3D model. The names below exist only as words in ledgers, unless the row says otherwise.

Columns: **Model** = a 3D model exists. **Code** = code does something with it. **Seen** = the player sees it in the default game.

### 3a. The six-systems idea (ChatGPT picture + sheet 01)

The idea: stop having fixed robot types. Every robot is six swappable systems. "Not everything fits everything." A small robot can take a grapple but cannot lift a long beam. You fix that with a trailer, a gantry or a second robot.

| System | Model | Code | Seen | Job in level one | Missing |
|---|---|---|---|---|---|
| 01 Solar / charging | part of robot art (not separate) | solar kit is a true/false on a robot (`gift_day.js:33`); charge 0..1 | kit crate and charging post only | fit a solar kit from the spares crate | a lid you can see go on |
| 02 Control and battery | no | battery kit true/false; flat-battery fault | no | first repair: flat battery | a battery you can see swapped |
| 03 Body / frame (small, heavy) | no (one tortoise body) | frames S and M in `workshop/mounts.js:22` (not loaded) | no | heavy frame = the hauler | a second, bigger body |
| 04 Arm + tool (wrist coupler) | arm yes (3 joints, 2 fingers) | arm grab only with `&custody=1&arm=low` | no | pick up the grey plank | tools that come off; coupler |
| 05 Drive coupling | no | drive bays B1 B2 are names only | no | swap wheels for tracks at the yard | everything |
| 06 Undercarriage | tracks, wheels, legs, roller exist as whole robots, not as parts | speed per kind (`camp_start.js:164`) | 3 robots, kinds by seed | different robots for sand, rock, water | parts that swap |
| "Not everything fits" rule | no | `workshop/mounts.js fits()` with a budget (S 4, M 9). Tested. Not loaded | no | "Cannot lift this yet: needs a heavy frame" | wire the workshop ledger to the camp robots |
| Cargo mount, power socket, service hatch, lamp pod | lamp and hatch are art | lamp fault only | lamp eyes | "dark lamp" repair | - |

### 3b. Robot bodies

| Body | Model | Code | Seen | Job in level one | Missing |
|---|---|---|---|---|---|
| Small frame (atlas dome robot, 0.90 m) | no. Game has the tortoise (1.08 x 0.68 x 0.60 m) | yes | yes (3 robots) | carry junk, sort | owner choice: keep tortoise look or move to atlas look |
| Heavy frame | no | name only | no | beams, timber, crane | model + rule |
| Path Maker PM-1 (2.4 m, hopper, blade, roller, rake) | no | no machine. Path ledger exists | no | lay the first path yard to jetty | whole machine. L |
| Carrier with crate (dock picture 4) | tortoise only | crate carry in `physical.js` | yes | carry crates up the beach | - |
| Crab sorter | yes (world set) | sorter role in crew | only with `&crew=1` | sort heaps | default on |
| Legged walker | yes | hauler role, speed .5 | by seed | rough ground hauler | - |
| Round roller | yes | hauler, no arm | by seed | haul on flat | - |
| Snail hauler | yes | sorter role | by seed | slow heavy carry | - |
| Ear scout | yes | scout role | by seed | look ahead | a scout job |
| Tall spotter | yes | lookout with `&spotter=1` | no | watch for the storm and the boat | default on |
| Water robot | yes, with PADDLE wheels | `robots.js:27` paddle_spin; skipped by camp (`camp_start.js:367`); `DROPPED_PLANS=('pontoon',)` in `blender/robot_recipe.py:213` | no | fetch floating salvage, hand it to a land robot | owner says it STAYS with Archimedes screws. Model, clip and both skip lines must change |

"By seed" = the camp picks its robots from the island's own list. Which kinds show on world 9001 with 3 robots was NOT VERIFIED on screen.

### 3c. Drives (sheet 02)

| Drive | Model | Code | Seen | Job in level one | Missing |
|---|---|---|---|---|---|
| 1 Workshop wheels | wheel robots exist | 'wheel' print, speed .55 | by seed | yard and jetty runs | as a swappable part |
| 2 All-terrain tracks | yes, the tortoise | speed .55; "loose track" fault | yes | beach and sand | - |
| 3 Walking legs | yes (walker, crab, spotter) | walk clip | by seed | rocks, wrack line | - |
| 4 Roller hauler chassis | roller robot (not a roller bed) | speed .6 | by seed | move crates on the dock | roller bed deck |
| 5 Path-maker dozer tracks | no | 'heavy_blade' name only | no | clear a path | all |
| 6 Archimedes screw | no. No "archimed" and no screw drive anywhere in game code | no | no | THE WATER ROBOT (owner decision) | new model + clip + water rules. M |
| 7 Hovercraft skirt | no | no | no | none in level one | later |
| 8 Twin pontoon floats | yes (water robot) | yes, paddle | no | floats stay, screws replace paddles | see 6 |
| Common mount (0.42 x 0.30 m, 4 lugs) | no | no | no | - | paper |

### 3d. Tool heads (sheet 03)

| Tool | Model | Code | Seen | Job in level one | Missing |
|---|---|---|---|---|---|
| Padded gripper | yes (2 fingers) | real grab, one plank, flag only | no | the grey plank job | g-grip work |
| Suction cups | no | name in `team.js:11` | no | glass pane with the crab | 'glass' load + model |
| Timber grapple (heavy) | no | name; in TOOLS_FOR beam | no | carry a felled log | log load, heavy frame, model |
| Magnet pickup | no | name | no | tins and metal heap | model + metal pieces |
| Net basket / scoop | no | name | no | small finds from the tide line | model |
| Soil scoop (heavy) | no | name; `soil.js` bucket | no | fill a growing bed | wire soil |
| Planting head | no | name; `grow.js` plants | no | plant a row of trees | wire grow |
| Watering head | no | name; grow draws from a tank | no | water beds from the hut tank | wire grow + tank |
| Auger | no | not found | no | post holes for the jetty | all |
| Pruning snips | no | not found | no | tidy scrub | all |
| Sample basket | no | not found | no | shells for the hide | all |
| Sensor mast | no on a robot | drones survey instead | drones with flag | survey | owner: drones survey only, so the mast may be spare |
| Quick-change swap (5 steps) | no | `workshop/swap.js` (park, unlock, seat, lock, test). Not loaded | no | swap gripper for grapple at the rack | wire it. L |
| Tool vs material chart | - | 4 load kinds only (`team.js:12`) | no | "wrong tool" message | widen |
| **Tree-felling tool** | NOT ON ANY SHEET | nothing cuts a tree | no | timber route needs it | the handover says: show the gap. 9 missing steps in `ATLAS_AUDIT.md` |

### 3e. Heavy modules (sheet 04)

| Module | Model | Code | Seen | Job in level one | Missing |
|---|---|---|---|---|---|
| Fork carriage | no | 'fork' name | no | lift crates at the yard | model + crate rule |
| Beam sling | no | no sling. Two robots with "saddle" share a beam | `&crew=1` | long jetty beam | sling bar model |
| Flatbed cargo deck | no | no | no | bulk plank runs | all |
| Crate rack | no | 'basket' name | no | several crates in one run | all |
| Water tank 250 L | no | 'tank' name; grow has named tanks | no | water to the beds | model + wire |
| Battery booster | no | bigger-battery kit is close | kit crate | work through the night | - |
| Roller / tamper | no | 'tamper'; paths need 3 passes | no | pack the path | robot that does it |
| Dozer blade | no | 'blade' | no | clear the path line | same |
| Crane mast / winch | not on a robot. The TENDER has a hoist | `custody_arm.js:84` | flag only | lift a plank off the boat | crane quay build |
| Outriggers | no | no | no | - | paper |
| Tow hitch + small trailer | no | 'trailer' name; soil trailer unwired | no | "add a trailer" fix for long loads | model + rule |
| Forbidden combos | - | `mounts.js fits()` | no | the fun limits | wire |

### 3f. Path work (sheet 05)

| Item | Model | Code | Seen | Missing |
|---|---|---|---|---|
| Front blade, grading edge, hopper, spreader, tamper, edging rake | none | steps exist in the path ledger (clear, spread, compact, open) | marks only, with `&menu=1` | a machine and a robot job |
| Rough track / gravel / stone / boardwalk | none | one finished surface only | no | 4 surface tiers |
| Salvage to path (rubble, shells, old planks) | none | rubble as kg, no crushing | no | crush and sort step |
| Slope limit | - | code says 15 PERCENT, atlas says 15 DEGREES | - | fix the units |
| Worn tracks where robots walk | - | `where_from.js` worn paths | DEFAULT ON | - |

### 3g. Teamwork (sheet 06)

| Pattern | Model | Code | Seen | Job in level one | Missing |
|---|---|---|---|---|---|
| 1 Two-robot beam carry | robots yes | yes (`team.js`, crew) | `&crew=1` | carry the long jetty beam | default on |
| 2 Carrier + crab for glass | crab yes | crab sorts heaps. No glass pane, no suction | `&crew=1` (sorting only) | fit a window in the hide | glass load, cradle |
| 3 Gardener + water carrier | no | grow ledger only | no | plant the shelter trees | 2 robot jobs |
| 4 Water-to-land handoff | water robot (paddles) | no handoff code | no | sea salvage to the beach | the screw robot first |
| 5 Emergency set-down | - | fault + set-down in ledger; low battery goes home | partly, with crew | a robot runs flat mid-carry | the helper robot |
| Zones (work, caution, no-go rings) | no | one marker ring | no | safety look | rings |
| Sling bar, cradle, tow line, float frame, support jack | no | 'cradle' name only | no | - | all |

Count for this section: about 70 atlas items. With a model of some kind: about 12. With code that does something: about 14. Seen in the default game: 4 (the tracked robot, lamp eyes, the charging post, worn tracks).

---

## 4. HANDOVER PICTURES

Columns: **Model** exists? **Card** = a build card or build row exists? **Menu** = in a build menu the player can open?
"Game menu" = the game's own Build card (default). "&menu" = the plain build menu, needs `&menu=1`.

### 4a. Five futures for the same island

| Future | Things drawn | Model | Card | Menu | Note |
|---|---|---|---|---|---|
| Start | landing post, hut, sheltered cove | hut yes (`mkHut`), jetty yes | - | - | this is today's island |
| 1 Harbour | L-shaped jetty extension | broken jetty yes. Deck extension only in `&polish=1` | "Jetty (finish the repair)" | Game menu | no extend-further build |
| 1 Harbour | landing yard building | no | no | no | missing |
| 1 Harbour | two haul roads | no | path ledger | &menu marks | no robot builds paths |
| 2 Farm | 8 growing beds | no | no (grow ledger only) | no | missing |
| 2 Farm | rain tank and pipe from the hut | rain barrel kit (small). Cistern is a placeholder tank | Rain cistern | Game menu | pipe to beds missing |
| 2 Farm | farm track | no | path ledger | &menu marks | - |
| 3 Timber workshop | timber plot, cut stumps | trees yes, stumps no | no | no | nothing fells a tree |
| 3 Timber workshop | workshop building | no | no (crane quay card is nearest) | &menu NEXT tab | missing |
| 3 Timber workshop | stacked logs | no (plank heaps only) | no | no | no 'log' kind |
| 3 Timber workshop | worn haul road | worn tracks draw by themselves | - | - | DEFAULT ON, small |
| 4 Wildlife haven | shelter belt of trees | trees yes | no (grow) | no | planting missing |
| 4 Wildlife haven | hide at the quiet cove | placeholder block | Wildlife hide; also `reed_hide` card | Game menu; &menu | model missing |
| 4 Wildlife haven | quiet path | no | path ledger | &menu marks | - |
| 5 Mixed village | 4 homes | cottage = placeholder block | Cottage (one) | Game menu | model missing; only one |
| 5 Mixed village | beds, trees, central yard, paths | yard yes (camp) | as above | as above | as above |

### 4b. One island, three routes (the map)

| Place | In game today? | Model | Card | Menu | Note |
|---|---|---|---|---|---|
| Wash-up | yes: wrack line, storm heaps | heaps yes | - | - | DEFAULT ON |
| Timber plot | no | trees only | no | no | `level1/` puts the woods on ANOTHER island, reached by boat first. The picture puts it on the home island. Open question |
| Shelter trees | trees stand there | yes | no | no | no "keep cover" rule in the Gift. Paths ledger has a habitat flag |
| Quiet scrub | shrubs stand there | yes | no | no | same |
| Hut + rain tank | hut yes. Rain barrel yes. Cistern build yes | hut yes, tank placeholder | Rain cistern | Game menu | - |
| Growing beds | no | no | no | no | grow ledger not loaded |
| Feeding cove | blob seals on skerries | real seal models exist, not loaded | - | - | no birds feeding |
| Robot yard | yes: bays, charging post, heaps | yes | - | - | DEFAULT ON |
| Jetty | yes | yes | Jetty | Game menu | DEFAULT ON |
| Red line: carriers move salvage and timber | salvage yes (crates; crew with flag). Timber no | - | - | - | - |
| Blue line: water carried to beds | no | - | - | - | no water carrier |
| Green line: quiet wildlife corridor | no | - | - | - | no rule, nothing drawn |

The handover also asks: "draw carrier journeys and habitat observations on the real map as the save records them". Worn tracks exist. A map of journeys does not. The commander map (`&drones=1`) is the nearest thing.

### 4c. Dock screenshot edits (four choices)

| Picture | Things drawn | Model | Card | Menu | Note |
|---|---|---|---|---|---|
| 1 Extend the jetty | longer jetty with new pale planks | jetty yes; planks yes | Jetty | Game menu | only the repair, no extension |
| 1 | robot carrying a plank along the deck | yes | - | - | real carry is `&custody=1&arm=low` |
| 1 | boat tied to a post with rope | boat yes; mooring posts with rope in `&polish=1` | - | - | flag |
| 1 to 4 | glowing ring on the water with a plank in it | yes (`mkRing`, hint ring) | - | - | DEFAULT ON |
| 2 Rain barrels shed | tin roof on posts, gutter, 3 drums on a pallet | rain barrel kit is one oak barrel by a wall. No drum shed | Rain cistern | Game menu | model is a placeholder tank |
| 3 Bird hide | plank hide with a viewing slot, tin roof | no (block) | Wildlife hide | Game menu | model missing |
| 3 | sandy path to the hide | no | path ledger | &menu marks | - |
| 3 | two wading birds on the shore | no waders. Gannets and puffins in `animals.js` (flag) | - | - | missing |
| 4 Crate yard | plank deck on the grass | stock bays in `&polish=1` | no | no | no "yard deck" build |
| 4 | rope coils | rope heap yes | - | - | DEFAULT ON as a heap |
| 4 | crates of glass floats and tins | crate yes, float yes | - | - | sorted crates not drawn |
| 4 | robot carrying a full crate | yes | - | - | DEFAULT ON (crate carry) |

### 4d. Earlier village concepts (painted, "includes later builds")

| Picture | Things drawn | Model | Card | Menu | Note |
|---|---|---|---|---|---|
| All 4 | stone cottage, tin roof, chimney smoke | hut yes (simple). Cottage = block | Cottage | Game menu | proper cottage model missing |
| All 4 | round tin rain tank with downpipe, oak barrel | barrel yes. Tank placeholder | Rain cistern | Game menu | - |
| All 4 | long pier in the bay, ruin on the hill | jetty yes. Lighthouse stump kit model yes | - | - | whether the stump shows by default: NOT VERIFIED |
| All 4 | rope coil, old planks, tin drum on the shingle | yes (finds, heaps, crate stack) | - | - | DEFAULT ON |
| 1 Stall | market stall with awning and bunting, shelves of jars | no (block) | Kiosk | Game menu | model missing |
| 1 | big timber quay with rope rails | no | no | no | missing |
| 1 | green glass float on a post, bench | float find yes. Bench no | - | - | - |
| 1 | tracked cart robot with a cargo box | tortoise yes. Cargo deck no | - | - | flatbed missing |
| 2 Hide | thatched reed hide | no | Wildlife hide; `reed_hide` | Game menu; &menu | model missing |
| 2 | heron, two oystercatchers, tidal pool | no | - | - | missing |
| 2 | path with rope-and-post rail | no | path ledger | &menu marks | - |
| 2 | robot carrying binoculars | no | binoculars is a part on the `reed_hide` card | &menu | tender order, not built |
| 3 Crane | timber A-frame crane with pulley block lifting a beam | no. Tender hoist is the only crane | `crane_quay` | &menu NEXT tab (cannot be built) | model + build job missing |
| 3 | stacks of sawn timber, strapped | no | sawn_timber is a recipe name | - | refining not built |
| 3 | sawhorse bench, ladder, bricks | no | - | - | - |
| 3 | robot hauling strapped timber | no | - | - | - |
| 4 Water wheel shed | tin shed with a water wheel on a stream, pipe to the house | no | nearest is `turbine_shed` (wave air turbine) | &menu NEXT tab (cannot be built) | is there a stream on island 9001? NOT VERIFIED |
| 4 Charging canopy | canvas awning, battery boxes, cables, robot plugged in | charging post yes, bays yes. No canopy | no | no | small and visible: a good early build |

Count for this section: about 45 buildings and objects drawn. Real model in the default game: about 12. Placeholder block: 4 (cottage, hide, kiosk, cistern tank). Nothing at all: about 25.

The 4 `buildpack` cards (viewing platform, turbine shed, crane quay, reed hide) show in the `&menu=1` NEXT tab. The menu says they cannot be built yet (`MENU.md:81`).
