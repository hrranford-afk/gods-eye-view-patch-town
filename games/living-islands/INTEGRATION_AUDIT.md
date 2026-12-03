# INTEGRATION AUDIT: what is built, what is in the game, what we missed

Written 3 Dec 2026. Base: origin/citylab/cloud-islands at 65017358.
Read-only on game code. Two new files only: this note and `audit_flags.js`.

How it was checked:
- Every "state" below comes from the loader lines in `islands_look.html` (lines 56 to 84) and from `gift_day.js:447` (the switches the Gift turns on by itself).
- Run `node games/living-islands/audit_flags.js` to print the loader, all 126 flag names with file:line, and the files the page never loads.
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
