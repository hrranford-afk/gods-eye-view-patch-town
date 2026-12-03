# The Gift and Baguettes and Ballistics: ideas ledger

Written 3 Dec 2026 by CAIRN. One row per idea the owner asked for, suggested or decided. Nothing here is new design. It is a record, so nothing he said is lost.

## How to read this
- Short lines. One table per theme. Same eight columns every time.
- **His words** are exact only inside quote marks. Voice is garbled, so a line without quotes is my best reading.
- **From**: M12 means his 12th message in this chat (list at the end). S1 to S4 mean four older messages that now exist only as a summary (25 Nov, 28 Nov, 29 Nov, 3 Dec), so the exact words are lost. Doc names mean a repo file that records what he said.
- **Decision**: decided, asked, floated, rejected, unclear.
- **Build**: live (always on), live behind a flag, standalone code only, paper only, picture only, not started, dropped.
- **Proof**: a file or folder under games/living-islands unless it says otherwise. "scratchpad" means a file that is NOT in the repo yet.
- Status is from the branch citylab/cloud-islands on 3 Dec. It goes stale fast.

## What I could not read
- His messages before 25 Nov 20:23 are not in the transcript. Only a summary of them is (S1). Owner ideas from 22 to 25 Nov are taken from EVOLUTION_TREE.md and PLAYTEST_LOG.md.
- The ChatGPT zips and their pictures: I read the text files (THIS_FIRST, START_HERE, READ_FIRST, the physical contract, the soil README) but did not look at the pictures.
- The 154 KB Baguettes HANDOVER.md: I read the headings, the owner quotes and the design file, not every line.
- Builder reports in research/ (about 60 files): read the owner lines and the key plans, not every page.
- The town's own notes (research/town_notes_hw14/r1_*, r2_*): not read.


## 1. First level and the loop

| ID | What he asked or decided | His words | From | Decision | Build status | Proof | Next step |
|---|---|---|---|---|---|---|---|
| I-001 | Core focus: building, a boat to zip around, the storm haul, robots unlocked by a short mission that then collect for building | "stick to the core bits" (paraphrase) | S1; CORE_LOOP_PLAN | decided | live behind a flag (parts) | CORE_LOOP_PLAN.md, gift_day.js, physical.js | Keep as the spine of the master plan |
| I-002 | The Gift was made too hard. Robots should already be working. A supply of spare parts should be there to fix things, so you can progress | "the robot should be working... there should all be a supply of spare parts to fix it" | M26 | decided | live (always on for game=gift) | GIFT_EASY_START.md, tests/easy-start-test.js | Keep. Re-test on iPad |
| I-003 | New opening: arrive by boat, dock half built, robots stalled, ferry floating supplies to finish it | (paraphrase; 25 Nov) | S1; EVOLUTION_TREE | decided | live (always on for game=gift) | physical.js, GIFT_PHYSICAL.md | Keep. Check it still reads clearly with the easy start |
| I-004 | Robots work together clearing the island, put the junk somewhere, then we decide what to build with it | "expecting to see these new robots working together on the island, clearing the island, putting it somewhere" | M183 | decided | live behind a flag (one robot with arm); crew.js not on branch yet | camp_start.js, custody_arm.js; crew.js missing | Land the clearing crew (3 arm robots) |
| I-005 | After clearing: a few different routes. Plant trees, do some mining, look after wildlife, clean up. "Loads of different things" | "maybe planting those trees, maybe doing some mining, maybe looking after some wildlife" | M183 | decided | standalone code only (grow, soil); mining not started | grow/, soil/, animals.js | Pick which route is first after clearing |
| I-006 | The junk can be built with or sold. Deliveries to the parcel boat are another way of getting stuff | "they can either build with it or they can sell it" | M184 | decided | standalone code only | market/MARKET.md, parcel/ | Wire a sell screen (no screen yet) |
| I-007 | The more you do with a thing, the more it is worth | "the more you do with it, the more it's worth" | M184 | decided | standalone code only (price ladder) | market/market.js, parcel/prices.js | Show value rising in the sell panel |
| I-008 | Clear objective, then make it look good, account for every bit, and move things by no magic. "I think we've almost got there" | "every bit accounted for, how everything's really moves, not by magic" | M185 | decided | live behind a flag (custody chain, one plank) | custody/, GIFT_MASTER_PLAN.md | Extend from one plank to all stock, one at a time |
| I-009 | The broken-down lighthouse comes with a checklist of parts to get it working: a clear goal for the player | "a broken down lighthouse... a list of things that we need to get that working" | M186 | decided | live behind a flag (&light=1), audit needed | light_range.js, LIGHTHOUSE_BUILD.md | Audit the lamp ladder, then show it as a checklist in the menu |
| I-010 | Map out what the game looks like after 2, 5 and 10 hours, with pictures first, because players will take different routes. Make ChatGPT read the game files | "What is it going to look like after 10 hours?... Do we need to map these out first with images" | M180 | asked | paper only (ask file written, no reply stored) | scratchpad CHATGPT_ASK_MILESTONES.md (not in repo); GIFT_MASTER_PLAN.md section 5 | Carry the ask, bring back the pictures, fill section 5 |
| I-011 | End of first level: storm has come, everything has washed up, then you keep adding as you decide what to build | "we've had the storm come in, everything's washed up" | M95 | decided | paper only | GIFT_MASTER_PLAN.md, orders/ORDER_1 | Define the exact end trigger and next-chapter hook |
| I-012 | 4 or 5 strong different island outcomes, maybe 10 or more, and a mix of them depending on what people want | "4 or 5 real strong different outcomes for the island, potentially even more" | M95 | decided | paper only | orders/ORDER_1_outcomes_and_blowhole_design.md; scratchpad ASK_FOR_CHATGPT_outcomes | Wait for town and ChatGPT designs; choose 4 |
| I-013 | The yard keeps growing after level 1: keep adding to the build packs as we learn which parts we have and as parts wash up | "keep adding to the build packs once we know what parts we have" | M82, M95 | decided | standalone code only | buildpack/, wrack/ | Feed next storms from player mix |
| I-014 | Claude should play through the game itself, bring ideas to streamline it. Free rein to build the first level | "Is it worth you playing through the game as well?... free rein on trying to build this first level" | M177 | decided | not started (no playtest script file) | GIFT_MASTER_PLAN.md (loop only) | Write the level-one chain and playtest script |
| I-015 | "I haven't got any menus to start showing what to build, roads and stuff. So much I was expecting." If you struggle to work it out it is 10 times harder for him | "it's going to be 10 times harder for me to do that" | M178 | decided | live behind a flag (&menu=1) | menu.js, MENU.md | Owner try on iPad; scrolling in landscape is weak |
| I-016 | He will not play again until he sees parts moving. Show the parts as it works | "don't expect me to play the game till I see it happening" | M176 | decided | standalone code only (clips made) | capture/, capture/chain_footage | Send footage first, then ask him to play |
| I-017 | How far from a demo launch? Map out how we get there | "Let's map out how we get there" | M39, M40 | decided | paper only | research/DEMO_ROADMAP.md | Rebase roadmap on the master plan gates |
| I-018 | Roadmap to Friday. "Not far off an award-winning game"; say where we lack | "see where you think we are lacking for the award-winning" | M128 | asked | paper only | scratchpad IMPLEMENTATION_BOARD.md | Put the answer into the master plan |
| I-019 | (Gap from Claude, owner not told) story clock needs about 842 game days but 10 hours play is about 4 game days | (paraphrase: none: found by Claude) | GIFT_MASTER_PLAN s5 | unclear | not started | GIFT_MASTER_PLAN.md section 5 | Ask owner: speed up days or move the Great Wash |
| I-020 | Which robots do we start with; do we have all the robots to clear everything; tie it to the grand vision so it is easy to reference | "which ones do we start with?... tying this into the grand vision" | M188 | asked | paper only | GIFT_MASTER_PLAN.md | Answer in master plan: 3 arm collectors first |
| I-021 | Which robot does the player fix first (film hauler or game collector)? Open since 28 Nov | "maybe there's just going to be more robots" | M59, EVOLUTION_TREE | unclear | not started | EVOLUTION_TREE.md end | One question to owner, with pictures |

## 2. Robots (designs, eyes, upgrades, jobs)

| ID | What he asked or decided | His words | From | Decision | Build status | Proof | Next step |
|---|---|---|---|---|---|---|---|
| I-022 | Robots may have lamp or lens eyes and simple mechanical expressions. No mouths, no speech, no written feelings | (change 25 Nov, voice) | S1; BUILDERS_OVERVIEW | decided | live (lamp eye strip, green working, amber stalled) | GIFT_PHYSICAL.md Job 6 item 5, polish_robots.js | Keep |
| I-023 | Robots could have one eye, many eyes, two eyes. Variety allowed | "they could have one eye, multiple eyes, two eyes" | M159 | decided | not started (ochre repaint and one-eye merge still open) | orders/ORDER_1 rail still says one lamp eye | Update the rails: eyes vary; drop the "one lens" rule from town orders |
| I-024 | Call the brand word "hoover" a vacuum instead | "Do you want to call it a vacuum? Yes" | M159 | decided | live in event text (rename pushed) | gift/events.json | Check no other "hoover" is left |
| I-025 | Robots are old, plain, worn machines. Character from movement and wear, not faces | (paraphrase: S1 standing rule) | S1 | decided | live | BUILDERS_OVERVIEW.md | Keep |
| I-026 | "The robot looks good" | "The robot looks good" | M151 | decided | live behind a flag (&polish=1 bigger lit robots) | polish_robots.js, assets/collector_max.glb | Wire max robot (50k tris) behind Ultra |
| I-027 | First collector is the tortoise with the tip-up shell; family of robots with different jobs (scout, hauler, sorter) | "design A (tortoise) with design D's tip-up shell" | EVOLUTION_TREE 23 Nov | decided | live (one collector kind) | camp_start.js, COLLECTOR_MODEL.md | Make the family appear in the page |
| I-028 | Family of collectors that work as a team: relay chain, fast-small vs slow-big, shared charge, player as dispatcher | (paraphrase: owner idea 23 Nov (rough)) | EVOLUTION_TREE | floated | standalone code only (team carry) | team/TEAM.md | Test relay in headless sim |
| I-029 | What is inside the shell when it opens? A small secret that rewards watching | (paraphrase: owner question 23 Nov) | EVOLUTION_TREE; COLLECTOR_QUIRKS_BRIEF | floated | paper only | COLLECTOR_QUIRKS_BRIEF.md | Pick one |
| I-030 | Collector can be turned into a propagator and planter by physical swaps (tray, module) | (paraphrase: owner idea 23 Nov) | EVOLUTION_TREE | floated | paper only | EVOLUTION_TREE.md | Link to grow/ patches |
| I-031 | A maintenance robot that mends with the nearest part that fits and builds odd contraptions | (paraphrase: owner idea 23 Nov) | EVOLUTION_TREE | floated | not started | none | Park until loop works |
| I-032 | Party robots with speaker, subwoofer, lights, playing one tune at dusk to an empty beach | (paraphrase: owner idea 23 Nov) | EVOLUTION_TREE | floated | not started | EVOLUTION_TREE.md | Maybe the sound island idea |
| I-033 | Old crews still building to a stale plan (turbine, causeway, harbour wall) | (paraphrase: owner idea 23 Nov) | EVOLUTION_TREE | floated | paper only | EVOLUTION_TREE.md | Keep for later island |
| I-034 | The old machines are hard-coded relics, not thinking AI | (paraphrase: owner decision 23 Nov) | EVOLUTION_TREE | decided | live (scripted) | EVOLUTION_TREE.md | Conflicts with LLM robot brains (see gaps) |
| I-035 | Film robots (hauler, sorter, stacker) are not the game robots. Fine: there are just more robots met further on | "maybe there's just going to be more robots. You get to meet them further on" | M58, M59 | decided | picture only (film robots) + live (collectors) | details.js, opening.js | Decide first robot (open) |
| I-036 | Robots get module slots; catalogue sells bigger battery, solar, hauling arm, sorting tray, builder arm, lamp, tracks; wrong fit means downtime | (paraphrase: owner playtest 25 Nov) | EVOLUTION_TREE; CORE_LOOP Job 7 | decided | live (battery and solar kits only) | physical.js catalog | Add slots after supply panel |
| I-037 | Robots must be upgraded to do each job. If nothing can pick up a stick, it stays until we build a machine that can | "if we don't have a way of picking up the stick, we can't pick it up yet... upgrade our robots" | M106 | decided | live behind a flag (grip strap, one plank) | custody_arm.js, orders/ORDER_3 | Add sling, cradle, hook one at a time |
| I-038 | Fittings from the Parcel Post prototype: timber sling, winding drum, glass cradle, tow skid | (paraphrase: ChatGPT prototype; owner agreed to wire) | M82 context; M115 | decided | paper only | buildpack/cards, orders/ORDER_2 | Remap to the pack parts.json vocabulary (saddle, hook, cradle) |
| I-039 | Modular robots: frames, mounts, tools, wheels, legs, screw drive, hovercraft, pontoon. One new mobility at a time | "modular robots, cooperative machinery" (ChatGPT six-pack, sent by owner) | M117 | decided | picture only | scratchpad gift6/START_HERE.md; no repo file | Hold until G1 chain is done |
| I-040 | "What about all the different robot designs they sent and all the components? So much you haven't sketched out." Make the robot sheet | "Yes do the robot sheet" | M160, M161 | decided | picture only (sheet sent, not in repo) | ROBOT_RECIPES.md, ROBOT_RADICAL.md | Commit the sheet; show which designs are worth building |
| I-041 | Drop the water robot with paddle wheels (looks like pedal boats). Miss the Archimedes screw. Wire the spotter robot first | "Let's miss the Archimedes screw part of it" and "Yes drop the water robot, wire the spotter" | M162, M163 | decided | dropped (pontoon); live behind a flag (spotter) | spotter.js, GIFT_SPOTTER.md | Change recipe drive to none for pontoon |
| I-042 | Crab-body robot: Claude offered it next if liked | (assistant offer) | M163 context | unclear | not started | ROBOT_RADICAL.md | Ask taste |
| I-043 | Two-wheeled balancing robot, legs, screw drive, hover robots | (paraphrase: in ChatGPT pack) | M117 | floated | picture only | scratchpad gift6 | Later gate G5 |
| I-044 | Two robots carry one long beam together; coordinated, with safe set-down | (paraphrase: in ChatGPT pack) | M117 | decided | standalone code only | team/TEAM.md | Wire after one-plank chain |
| I-045 | Workshop: tool swap on a rack; robot must be parked and unloaded; replacement must exist | (paraphrase: in ChatGPT pack) | M117 | decided | standalone code only | workshop/WORKSHOP.md | G2 after G1 |
| I-046 | Robots keep stopping and nothing looks wrong; everything that happens should be visible | "robots keep stopping and everything should be visible" | S1 playtest 25 Nov | decided | live (stop reasons and icons) | camp_start.js, tests/robot-stops-test.js | Supply panel next |
| I-047 | Player can build own collector from scrap (hoard parts) and drive it in a ground view to collect wood | (paraphrase: owner idea 24 Nov) | EVOLUTION_TREE | floated | not started | EVOLUTION_TREE.md | Later |
| I-048 | Small local LLMs controlling little robots on his own computer, unlocked as an in-game upgrade | "how hard would it be to have a couple of little small LLMs controlling little robots" | S1; EVOLUTION_TREE | floated | paper only | EVOLUTION_TREE.md (design only) | Needs local bridge; owner carries |
| I-049 | Robots cross at low tide, get stuck, status light, player rescues by boat | (paraphrase: owner idea 24 Nov) | EVOLUTION_TREE | decided | paper only | CORE_LOOP Job 4 | Not built |
| I-050 | Wear, dust, moss, repainting of robots | (paraphrase: owner idea (Job 4)) | CORE_LOOP_PLAN | floated | not started | CORE_LOOP_PLAN.md | Later |
| I-051 | Repaint all robot levels ochre, and merge lens and lamp into one eye | (paraphrase: question to owner) | assistant Q 3 Dec | unclear | not started | assets/collector_max.glb | Owner never answered the repaint; only "eyes can vary" |

## 3. Physical and no-magic rules

| ID | What he asked or decided | His words | From | Decision | Build status | Proof | Next step |
|---|---|---|---|---|---|---|---|
| I-052 | Nothing happens by magic. Things move only by a visible physical action by someone with the means | "Things should only move by actual physical interactions with it" | M106; M117 | decided | live behind a flag (&custody=1, one plank) | custody/CUSTODY.md, orders/ORDER_3 | Extend past one plank |
| I-053 | "At the moment it's all magical. Things just move magically." The robots picking things up piece by piece is what is missing | "all the little actions, the robots picking them up piece by piece" | M106 | decided | live behind a flag | custody_bridge.js, custody_arm.js | Show all stock moving physically |
| I-054 | First day made physical: boat brings crates, robots carry, heaps pile, builds in stages, co-op carries, no timer-only gate | S1 playtest 25 Nov: "all happening automatically; things should move around" | S1 | decided | live (always on, game=gift) | physical.js, GIFT_PHYSICAL.md | Keep |
| I-055 | Build and prove ONE complete working chain before expanding | "Build and prove one complete working chain before expanding." | M117 | decided | live behind a flag (one plank to cistern) | custody/, CUSTODY_WIRING.md | Owner review of the chain video |
| I-056 | Finish the current stress test first, then reconcile the designs with the game and make the implementation board | "Finish the current stress test first" | M117 | decided | paper only (board in scratchpad) | scratchpad IMPLEMENTATION_BOARD.md | Put board into repo |
| I-057 | Yes to the four pictures and yes to the one-plank change | "Yes yes" | M124 | decided | live behind a flag | custody/, tests/custody-page-test.js | Water link done in phase 3; check on iPad |
| I-058 | Every material accounted for. Nothing appears or disappears | "Every material must be accounted for" | M117 | decided | live behind a flag (one plank); counts elsewhere | custody/custody.js | Convert all four stocks |
| I-059 | Player can carry light things by hand; tap alternative to hold | (paraphrase: in ChatGPT pack; GIFT_PHYSICAL) | M117 | decided | live (hold to gather by hand) | physical.js | Keep |
| I-060 | Gather by hand always works, even at night in lantern light; about one robot's rate; learn how laborious and why robots matter | "Fine if you can collect by hand... you learn... why robots matter" | S1 | decided | live | GIFT_JOB6B.md | Keep |
| I-061 | Arm needs a low grab pose; unload boat with a mast and hook | (paraphrase: assistant plan after M124) | M124 context | decided | live behind a flag (&custody=1&arm=low) | custody_arm.js, CUSTODY_ARM.md | Dock-to-yard carry still old hand carry |
| I-062 | Soil conserved: dry mass among ground, bucket, trailer, deposit; water separate ledger; no per-grain sim | "conserved soil physics" | M117 | decided | standalone code only | soil/SOIL.md, scratchpad gift6/SOIL_REFERENCE | Plot one bounded patch after chain |
| I-063 | Peaceful drones and aircraft later; no combat; safe civilian modules | "peaceful drones" | M117 | decided | picture only | scratchpad gift6 (art) | G6 only |
| I-064 | Put Brick Lab physics on island terrain: shots and plastics roll and get stuck; small rapid shots and big rods | "physics combined with terrain so plastics and projectiles roll and get stuck" | S1 | decided | standalone code only (rubble/) | research/BRICKLAB_TO_ISLAND.md, rubble/ | Link Range island |
| I-065 | Slow motion only on purpose, e.g. replay | "slow motion only on purpose" | S1 | decided | standalone code only | rubble/juice.js | Keep |
| I-066 | Anything interactive lights on hover and says what it is. Gold = needs you now, white = interactive, none = scenery | "Anything you can interact with should light up on hover" | S1 | decided | live (always on) | tests/inspect-test.js, gift_day.js | Keep |
| I-067 | A lit-up box arrived that cannot be used: a glowing thing must be usable now or say why | "A lit-up box can't be used" | S1 | decided | live | GIFT_JOB6C.md item 3 | Keep |
| I-068 | Game never leaves the player in an impossible state and always says why | (paraphrase: S1 playtest rules) | CORE_LOOP_PLAN | decided | live (partly) | tests/deadtime-test.js | Keep |
| I-069 | No dead stretch over about two game minutes | (paraphrase: S1 playtest rules) | CORE_LOOP_PLAN | decided | live (test) | tests/deadtime-test.js | Keep |
| I-070 | How is the rain system built (parts, delivery, robots, airlift)? Not a placeholder | (older message, paraphrase only) | S1 | decided | live (kit crate chain, five stages) | GIFT_JOB6D.md | Add a visible water link (done behind flag) |
| I-071 | Where does wood come from, where is it stored, what is adding up | "where does wood come from; where is it stored" | S1 | decided | live (storage bays, wrack timber) | GIFT_JOB6D.md | Keep |
| I-072 | Robots leave black lines and mess the grass: soft fading tracks, worn paths | (older message, paraphrase only) | S1 | decided | live | GIFT_JOB6D.md item 3 | Keep |
| I-073 | Show per hour what adds to and takes from planks, rope, glass, metal, by robot or human, so supply problems show | "contributions and drains for planks, rope, glass, metal per hour by robot or human" | S1 | decided | not started | CORE_LOOP_PLAN.md Job 7 | Build it (first item of Job 7) |
| I-074 | Soft rule: unfinished path segments give no speed bonus | (paraphrase: in ChatGPT pack) | M117 | decided | standalone code only | paths/PATHS.md | Keep |

## 4. Accounting and ledgers

| ID | What he asked or decided | His words | From | Decision | Build status | Proof | Next step |
|---|---|---|---|---|---|---|---|
| I-075 | One truth ledger: each item has id, one place (beach, adrift, sunk, pockets, used) | (paraphrase: town design, accepted) | M149 | decided | standalone code only | wrack/wrack_ledger.js, custody/ | Add "sunk" place to the page |
| I-076 | Does a "sunk" place exist in the code, and can heaps carry a source tag? (Town question to owner) | (paraphrase: M149 text) | M149 | asked | live behind a flag (storm53 tags heaps, data only) | storm.js, tests/storm53-test.js | Nothing reads tags yet |
| I-077 | First storm washes up 53 pieces. "53 sounds ace if it works", "53 peaces", "That's fine should be some left over" | "53 sounds ace if it works" | M145, M146, M147 | decided | live behind a flag (&storm53=1: 47 ashore, 6 left) | storm.js, tests/storm53-test.js | Events text still says about eight heaps |
| I-078 | Leftovers might wash away again later, "good for the game and the graphics" | "they may wash away agen" | M148 | decided | not started | storm.js (leftover record only) | Later storms use leftovers |
| I-079 | Storm knocks down three things (boathouse, pier line, drifting barge) and each breaks into known parts; faded word BOATHOUSE | (paraphrase: M149 (town text)) | M149 | decided | standalone code only | wrack/story_haul.js, wrack/jetty_moment.js | Wire after storm53 |
| I-080 | The moment: jetty nail-holes match the ruined boathouse. "The shed is gone, but its bones are in your jetty" | (paraphrase: town text) | M149 | decided | standalone code only | wrack/jetty_moment.js | Wire |
| I-081 | Exact parts per structure: junk is used as it is or refined into the exact part. You might get lucky and find it | "an exact parts per structure... you might get lucky" | M102 | decided | paper only (cards built, not wired) | orders/ORDER_2, buildpack/ | Refining table back from town |
| I-082 | One marked plank carried through the film and game | (paraphrase: ChatGPT idea in repo) | M88 context | decided | live behind a flag (the one plank) | custody/, targets/opening | Keep |
| I-083 | If you pick up a plank once, it stays gone after save and reload; storm moves what is left | (assistant flaw note) | M88 context | decided | standalone code only | wrack/, custody/ | Wire save |
| I-084 | All money in game only; credit buys deliveries only; cash buys land | (paraphrase: S1 rule) | S1 | decided | live | gift_day.js | Keep |
| I-085 | Start with 1m pounds: 60,000 cash, 940,000 credit | owner 24 Nov "one million pounds" | EVOLUTION_TREE | decided | live | gift_day.js | Keep |
| I-086 | Credit thins over about four years | (paraphrase: CAIRN default) | EVOLUTION_TREE | decided | not started | EVOLUTION_TREE.md | Needs the long clock |
| I-087 | Water ledger separate: rain only, 12,000 L capacity cistern, drawn by named use | (paraphrase: in ChatGPT pack) | custody phase 3 | decided | live behind a flag | custody/CUSTODY.md | Check on iPad |

## 5. Weather and storms

| ID | What he asked or decided | His words | From | Decision | Build status | Proof | Next step |
|---|---|---|---|---|---|---|---|
| I-088 | Storms are a key part: sea, swell, parts arriving, really beautiful | "I'd like to do the storm really on the game... parts arriving, really beautiful" | M12 | decided | live (wave sea in gift) | sea_waves.js, storm.js | Storm types still to do |
| I-089 | "Lots of different types of storm" | "there's lots of different types, isn't there?" | M13 | decided | paper only | research/SEA_AND_STORM_PLAN.md | Build step 3 onward |
| I-090 | Some storms so big they do active destruction to the island and break things | "massive waves that actually do active destruction to the island" | M15 | decided | paper only | research/SEA_AND_STORM_PLAN.md section on damage | Repairable, at least 50 percent salvage (default, owner not asked) |
| I-091 | Whirlpool is not permanent. It appears only every so often or is a one-off legendary storm that wrecks things worldwide | "It might be a one-off freak event... the legendary storm" | M30 | decided | live behind a flag (storm only) | storm.js, EVOLUTION_TREE.md | Keep out of calm frames |
| I-092 | Opening: colony working well, then the great storm destroys most of it, then you fix robots and rebuild; gives reason for destruction and reset | "it gives a reason for the destruction, and then you get to deal with the reset" | M21 | decided (later overruled in part) | picture only | targets/opening/, opening_proto.html | See contradiction C1 |
| I-093 | First storm is small (about 8 heaps); Great Wash comes in year three | (Job 6e) | S1 | decided | live | storm.js | Fix: clock is too slow (gap) |
| I-094 | Great Wash: big swirl and surge, big haul, one big hulk to salvage over years | (paraphrase: owner idea 24 Nov, hulk yes) | EVOLUTION_TREE | decided | live behind a flag (storm.js, day 842 on) | storm.js GIFT_STORM.md | Never reachable in normal play yet |
| I-095 | Weather needs beautiful days too: rainbows, sun showers, frost, halo, aurora | (paraphrase: owner note 23 Nov) | EVOLUTION_TREE | decided | live (weather.js moods) | weather.js, moods.js | Check rainbow wired |
| I-096 | Combine physics with terrain for waves; sea must interact with islands; camera must move round the sea | "I can't move around the sea... It also needs to be interacting with islands" | M17, S1 | decided | live (waves on by default in gift) | sea_waves.js, sea_proto/ | Keep |
| I-097 | Sea at highest quality as a centrepiece, "even the intro" | "this could be like an absolute centerpiece, or even the intro" | M19, M20 | decided | live (sea_proto and gift waves) | sea_proto/ | Keep |
| I-098 | Sea bench from the iPad and Radeon pasted | (pasted text or uploaded file) | M25, M41 | decided | live (bench page) | research/SEA_BENCH_IPAD_26NOV.md | Keep |
| I-099 | Cool wet Atlantic climate, cold sea, gentle floods, light snow | owner "take defaults" 24 Nov | EVOLUTION_TREE | decided | paper only | research/WATER_AND_RAIN_REAL_WORLD.md | Retune |
| I-100 | Let him change all the weather and match the graphics card out | "switch to the ones where I can change all the weather and everything" | M86 | asked | live (weather test pages) | weather.js, moods.js | Add a weather panel to Lab |
| I-101 | Sky streaks, floating dark blobs, no blob clouds | (paraphrase: S1 pictures) | S1 | decided | live behind a flag (picture fixes 1 to 3) | research/CLOUD_ATLAS.md | Fixes 4 to 9 still open |

## 6. The sea and boats

| ID | What he asked or decided | His words | From | Decision | Build status | Proof | Next step |
|---|---|---|---|---|---|---|---|
| I-102 | A boat you can zip around in | "A boat to zip around in" | S1; CORE_LOOP Job 2 | decided | live (&boat=1&motor=1) | boat_drive.js, GIFT_BOAT.md | Keep |
| I-103 | Bow camera with no wooden rim | (Claude bold add) | GIFT_BOAT BOLD-7 | decided | live behind a flag | GIFT_BOAT.md | Keep |
| I-104 | Pole-drive skiff like a long-tail boat; build and tune boats in a shop | (paraphrase: owner idea 24 Nov) | EVOLUTION_TREE | decided | not started | EVOLUTION_TREE.md | After real waves |
| I-105 | Boat supply loop: small boats first, boathouse with slipway, bigger boats, outposts | (paraphrase: owner idea 24 Nov) | EVOLUTION_TREE | decided | paper only | EVOLUTION_TREE.md | After skiff |
| I-106 | Player finds a little boat later and builds own collector machine | (paraphrase: owner idea 24 Nov) | EVOLUTION_TREE | floated | not started | EVOLUTION_TREE.md | Later |
| I-107 | Plank lifted from boat to landing raft with mast and hook | (paraphrase: custody arm builder) | M124 | decided | live behind a flag | custody_arm.js | Keep |
| I-108 | Unmanned tender drops you off and leaves; you keep the little boat | (paraphrase: owner idea 25 Nov) | EVOLUTION_TREE | decided | live | physical.js | Keep |
| I-109 | "Shouldn't we be loading full quality models into the sea? At the moment it's just little dots." Real objects in the sea, not dots | "it's just little dots and stuff. I mean, what does that represent?" | M34 | decided | live (salvage kit board) not in gift | sea_proto/salvage.js, research/VARIETY_AND_SALVAGE_PLAN.md | Put salvage kit into the Gift |
| I-110 | How do we stop it looking samey: repeated patterns, truly unique | "how do we make it truly unique looking?" | M34 | decided | live (variation system on salvage kit) | VARIETY_AND_SALVAGE_PLAN.md | Owner eye test: name 3 repeats |
| I-111 | A boat for rounding up driftwood; floating things wedged | "a boat for rounding up driftwood" (Parcel Post notes) | M82 context | floated | not started | GIFT_BOAT.md | Later |
| I-112 | Row for supplies: unload, build the jetty with help | (paraphrase: in ChatGPT six-pack) | M117 | decided | live | physical.js | Keep |
| I-113 | Harbour traffic: per-harbour boats, forecast before accepting an order | (paraphrase: owner idea 25 Nov (revised after review)) | EVOLUTION_TREE | decided | not started | EVOLUTION_TREE.md | Park |

## 7. Sound and music

| ID | What he asked or decided | His words | From | Decision | Build status | Proof | Next step |
|---|---|---|---|---|---|---|---|
| I-114 | Everything has a timing so the work looks like they are dancing; the rhythms make a song that plays through | "they actually create a song that plays through... Wouldn't that be truly beautiful?" | M45, M46 | decided | live behind a flag (song engine, sound in gift) | audio_song.js, gift_sound.js | Nobody has listened yet |
| I-115 | One shared island clock for animation and sound; tired robots drift off the beat; never dancing robots | (paraphrase: owner idea 27 Nov) | DEMO_ROADMAP | decided | not started | research/DEMO_ROADMAP.md | Build in M5 slot |
| I-116 | Wow at the island song page. "Where did you get all your ideas from?" | "I'm so impressed with that" | M43 | decided | live | audio_song_proto.html | Keep |
| I-117 | Trace back where ideas came from; ideas brought to life, sounds to life | "you can actually trace back the heritage of the ideas" | M44 | decided | live (doc) | research/IDEA_HERITAGE.md | Keep updated |
| I-118 | "We've got this weird like background music at the moment" | "this weird like background music" | M91 | unclear | live | gift_sound.js | Ask what he disliked |
| I-119 | A little music-making game: buy instruments on an island, powered by wind, water or sun | "a little music making game. On the island you buy the instruments... powered by the wind or the water or the sun" | M91 | floated | not started | none (no file) | Park beyond G1 |
| I-120 | Instruments from salvage: glass floats bottle organ, tin lids chimes, planks marimba, buoy bell, rope harp | (paraphrase: assistant idea, welcomed) | M91 context | floated | paper only | none | Add to ideas |
| I-121 | Castle Sound: ChatGPT playable from Brick Lab; owner uploaded it | (paraphrase: uploaded zip, no words) | S1 | decided | live (Lab page castle-sound) | Lab only, not in repo | Add to repo or drop |
| I-122 | Sound check page: he is asked to listen with his own ears and send notes. Not done yet | (asked of him, no reply) | M140, assistant asks | asked | live in the Lab | soundcheck/SOUNDCHECK.md | Owner listens and sends notes |
| I-123 | A little bit you talk to that records what you say so it can be sent back to him | "have a little bit that you're talking to and it records what you're saying so it can be sent back to me" | M91 | asked | not started | none | Half-day feedback button |
| I-124 | Robot character in the sound of its work, no speech | (paraphrase: town idea) | IDEA_HERITAGE | decided | live behind a flag | gift_sound.js | Keep |
| I-125 | Town specialists trained for sound/music; "train little specialists" | "train some little specialists" | M43 | floated | not started | none | Rating mode offered, not built |
| I-126 | Send a big order to hardware: make it prepared to answer each in an original way, then first round then fine round | "make sure it's prepared enough to answer each question in an original enough way" | M47 | decided | live (HW-15 order written) | hw15 zip in scratchpad | Results never reported |

## 8. Graphics, quality tiers and hardware

| ID | What he asked or decided | His words | From | Decision | Build status | Proof | Next step |
|---|---|---|---|---|---|---|---|
| I-127 | Four device versions: AR, iPad and phone, desktop high-end, Radeon VII | "one for the AR, one for iPad and phone, high-end graphics card, one specifically for the Radeon 7" | S1 | decided | live | ultra.js, tiers.js | Keep |
| I-128 | "Defaults on all of them" | "defaults on all of them" | S1 | decided | live | ULTRA_TIER.md | Keep |
| I-129 | Radeon at 47 percent: what did ultra do? Lean into Radeon strengths | Radeon "about 18 percent" | S1, M16 | decided | live | research/RADEON_FIRST_MEASUREMENT.md | Keep |
| I-130 | Benchmark so we know exactly what is what and how far we can push | "Worth building one with a benchmarking" | M18 | decided | live (cost ladder, sea bench, Radeon bench) | cost_ladder.js, gpubench/ | Keep |
| I-131 | Use the game scene as a GPU benchmarking tool; make it overkill | "How good would this be just as a GPU benchmarking tool?" | S1 | decided | live (bench page) | cost_ladder.js | Keep |
| I-132 | Full graphics review: what is wrong, what is the allowance spent on | "what you're spending your graphical allowance on" | M33 | decided | live (doc) | research/GRAPHICS_REVIEW.md | Keep |
| I-133 | "We're polishing something in the wrong direction." Add real models and detail | "polishing something in the wrong direction" | M34 | decided | live | GRAPHICS_REVIEW.md | Keep |
| I-134 | Build it as best as possible, highest quality; player can lower graphics while playing | "highest quality graphics as possible... option as a player to adjust the graphics as I play" | M130 | decided | live behind a flag (graphics menu &gfx=1) | graphics_menu.js, graphics_auto.js | Make it default |
| I-135 | Dad's new iPad Pro could be maxed out; add an Ultra option to the probe | "My dad's got new iPad Pro he would love to see it maxed out" | M131, M132 | decided | live | probe/probe.html | Keep |
| I-136 | Aim for a high-end GPU, up to a 5090; his Radeon 7 is enough for him at home | "Im thinking up to 5090" and "my radion 7 is enough for me to max out at home" | M135, M136 | decided | paper only (Max tier plan) | scratchpad MAX_TIER_PLAN.md | Put Max plan into repo |
| I-137 | "Let's keep building, have so much headroom"; build everything to max and turn quality down | "build everything to max grafics can turn the quality down if needed" | M137-M139 | decided | live behind a flag (max assets) | assets/*_max.glb | Wire max models lazily |
| I-138 | Much more detailed than an iPhone Pro; aim for that and a high-end GPU | "Can be much more detailed then on a iPone pro" | M134 | decided | paper only | MAX_TIER_PLAN | Keep |
| I-139 | Looked really good on the iPad; 4,000 pieces fine; iPad plays no sweat | "looked really, really good on my iPad" | M6, M9, M129 | decided | live | probe results | Keep |
| I-140 | Probe page for iPad frame times | (paraphrase: pasted probe results) | M129, M133, M173 | decided | live | probe/ | Keep |
| I-141 | Stall hunt: one long freeze. He says it is not a problem | "I don't see it. All we're doing is trying to find a problem that I'm not even noticing" | M174, M179 | rejected | dropped | probe/PROBE.md logger off | Keep logger off |
| I-142 | Run radeon bench; sent result 3 Dec | (paraphrase: pasted RADEON-BENCH v1) | M170, M171 | decided | live | research/RADEON_BENCH_3DEC.md | Keep |
| I-143 | Maybe the quality ChatGPT gave: "you've lost some of the quality the ChatGPT one gave you" | "I feel like you've lost some of the quality that the ChatGPT one gave you" | M7 | decided | picture only | rubble/ look pass | Keep |
| I-144 | Do we need hero pictures to work to? | "do we need some hero pictures to work to?" | M22 | decided | picture only | targets/opening | Keep |
| I-145 | Three screens desk; whether ChatGPT could help | (older message, paraphrase only) | S1 | floated | not started | none | Ask |
| I-146 | Sidetrack: play Grand Theft Auto on PC from GitHub? | "Is there currently some bits on the internet that allows you to play Grand Theft Auto on the PC?" | M56 | asked | dropped | none | None |
| I-147 | AR on a real table | (older message, paraphrase only) | S1 | decided | standalone code only | MODES_AR_DESKTOP_HANDHELD.md | AR on iPad needs a wrapper app |
| I-148 | Warmer grade, low camera, smaller smoke, dock props | (paraphrase: assistant audit) | M129 context | decided | live behind a flag (&polish=1) | polish.js | Re-base on iPad screenshots |

## 9. The town visualisation and hardware

| ID | What he asked or decided | His words | From | Decision | Build status | Proof | Next step |
|---|---|---|---|---|---|---|---|
| I-149 | A visualisation of a town with inhabitants, infrastructure, buildings showing methods of working; memory to return to; what happens when new hardware is plugged in and how it is shown | "what would happen when I plug a new bit of hardware in? How would that be shown?" | M83, M84 | asked | not started (state page offered) | research/TOWN_BUILDER_AUDIT_AND_DRAFT.md (a different thing) | Write the vision doc in own words |
| I-150 | Original PatchTown idea: many little AI models working together, with saved memories and places to work, visualised like the Gift | "getting lots of little AI models to work together, give them saved memories, give them places to work" | M62 | decided | not started | none | Keep with town project |
| I-151 | Train own LLMs/agents cheaply; start smallest | "I'm guessing smallest the better" | M62, M63 | decided | live (HW-16 check written) | hw16/ | Wait for results |
| I-152 | "Yes, write the check" (what can train here) | "Yes, write the check" | M64 | decided | live | hw16/hw16_pkg/train_check.py | Owner carries |
| I-153 | Hardware orders: HW-11, HW-12, HW-13, HW-14, HW-15, HW-16; "Any orders for the hardware", "Is the order ready" | "Any orders for the hardware" | M2-M4, M143 | decided | live | hw11 hw12 hw16, orders/ | Keep |
| I-154 | Use the hardware to write a story and fill blanks; fine if it takes a couple of days | "fill in some of the blanks... It doesn't matter if they take a couple of days" | M35 | decided | live (HW-14 notes) | research/town_notes_hw14/ | Keep |
| I-155 | HW-14 result and addon uploaded, "That was useful" | (paraphrase: uploads) | M36, M37, M38 | decided | live | research/town_notes_hw14/ | Keep |
| I-156 | How can hardware, LLMs and GPT help; I am thinking details you can build | "How can our harwere help amd llms and gbt" | M49-M52 | asked | live (idea heritage) | IDEA_HERITAGE.md | Keep |
| I-157 | Do the same for the intro: ask the town | "Im thinking we should do the same with the intro" | M53 | decided | live (asks/intro pack) | asks/intro/for_the_town | Keep |
| I-158 | "Use git hub for it plz" | "Use git hub for it plz" | M54 | decided | live | asks/ in repo | Keep |
| I-159 | Order desk: Claude Code is the front door for the games; orders to the town | (paraphrase: pasted desk text) | M97 | decided | live | orders/ | Keep |
| I-160 | Stress test order for the town; make a harder version; where does it break | "I wonder if you could maybe check this is really going to stress test the town" | M103, M104 | decided | live (T-01 to T-07) | orders/TEST_ORDER_T0x | Score block still not returned |
| I-161 | Town should work autonomously, not one-shot; keep working until it is happy | "allowing the town to work autonomously, not just one-shotted" | M110 | decided | live (work loop clause) | orders/OVERNIGHT_RUN_SHEET.md | Keep |
| I-162 | Town makes ideas, sends to ChatGPT for an image, so we have something to add to the build pack | "they come up with an idea, they submit it to ChatGPT, make sure they have an image" | M111, M112 | decided | live (contact sheet page) | buildpack/board.html | Keep |
| I-163 | Town helps design first levels, "what the storm left" | (pasted text or uploaded file) | M105 | decided | live (design returned) | orders/ORDER_1-3 | Keep |
| I-164 | His own sentence cut off: "last time me and Sled Dog came through here..." the town asked him to finish | (paraphrase: M105 (cut off)) | M105 | unclear | not started | none | Ask him to finish the sentence |
| I-165 | Rating mode for sound specialists (offered) | (paraphrase: assistant offer) | M44 context | floated | not started | none | Ask |

## 10. Story, letters and characters

| ID | What he asked or decided | His words | From | Decision | Build status | Proof | Next step |
|---|---|---|---|---|---|---|---|
| I-166 | The helper (hidden AI system) is never shown, never proven, never named an AI in act one. Gives money as delivery credit plus an island | (paraphrase: owner voice note 24 Nov) | EVOLUTION_TREE | decided | live (letters) | STORY_BRIEF.md, GIFT_LETTERS.md | Keep |
| I-167 | Prelude letter from "New Life Inheritance"; reads as an inheritance from family; apology for never meeting; helping from afar | "worded as an inheritance, maybe an apology for never meeting you in person" | S1 | decided | live behind a flag (&story=1: two prelude papers in the Notebook; the mainland scenes are not built) | research/GIFT_LETTERS.md, story_glue.js | Human check: not a real company |
| I-168 | The firm turns out to be the AI's own organisation, trying to save humanity, bound by "it cannot tell you" | (paraphrase: owner idea 25 Nov) | EVOLUTION_TREE | decided | paper only | GIFT_LETTERS.md | Only hints, never proof |
| I-169 | A great-uncle you never knew has died; papers and objects only, never seen | (paraphrase: owner idea 25 Nov) | EVOLUTION_TREE | decided | paper only (word "uncle" kept off cards) | STORY_REVISION_V2.md | Keep unspoken |
| I-170 | Prelude: you fix robot vacuums at a kitchen table for neighbours; that is how you were selected | "someone fiddling around with a computer and fixing robot hoovers, doing their best" | S1; EVOLUTION_TREE | decided | paper only | STORY_REVISION_V2.md step 14, story/ | Not wired |
| I-171 | Drab grey carpet-weaving town prelude, gentle; five scenes; palette flips teal and gold on the boat | (paraphrase: owner idea 25 Nov) | EVOLUTION_TREE | decided | picture only (12 pictures never used) | targets/prelude/ | Make the 5 cards |
| I-172 | The 12 mainland prelude pictures never used | (paraphrase: assistant list) | M161 context | decided | picture only | targets/prelude/ | Use in front door or cards |
| I-173 | Letters L1 to L12 and the 260-event deck; story engine shows only 42 | (docs) | M180 context | decided | live behind a flag (42 of 260) | story/, story_glue.js | Wire the rest as sources become real |
| I-174 | Make the front door words "really cool" ("I'll put some effort into that") | "number 5, make sure you make the words really cool. I'll put some effort into that" | M159 | decided | picture only (prototype page) | frontdoor/FRONTDOOR.md | He writes words; ChatGPT ask ready |
| I-175 | Credits page naming the books we drew from | (paraphrase: defaults 24 Nov) | EVOLUTION_TREE | decided | live behind a flag (prototype) | frontdoor/ | Keep |
| I-176 | One brass key, no second key | (job 6e) | S1 | decided | live | GIFT_JOB6E.md | Keep |
| I-177 | An epic trailer, and what is the story behind it all? | "we have enough to make an absolute epic trailer, don't we?" | M68 | asked | not started | capture/ | After picture fixes 4 to 9 |
| I-178 | Use in-game footage in the trailer, "the more you used the better" | "more that you used would be the better" | M77 | decided | standalone code only | capture/CAPTURE.md | Keep |
| I-179 | Show someone from a computer game shop in current form? or tweak first? | "showing somebody from a computer game shop in its current format" | M69 | asked | not started | none | No answer given back |
| I-180 | How hard to publish on an app store and make money; easiest route | "publish now on an app store and start making money" | M67 | asked | not started | none | Money question: owner call; itch.io suggested |
| I-181 | Cash crop with attention meter; adult cannabis skin; later turned into harbour traffic with cosy crops | (paraphrase: owner idea 25 Nov) | EVOLUTION_TREE | decided (revised) | not started | EVOLUTION_TREE.md | Needs human age-rating check |
| I-182 | Story detail "me and Sled Dog" unfinished | (pasted text or uploaded file) | M105 | unclear | not started | none | Ask him |
| I-183 | People counted, never tracked | (paraphrase: S1 rule) | S1 | decided | live | BUILDERS_OVERVIEW.md | Keep |
| I-184 | Hopeful; nothing gory or cruel; violence allowed if story-justified | (paraphrase: owner update 23 Nov) | EVOLUTION_TREE | decided | live | EVOLUTION_TREE.md | Keep |
| I-185 | The Gift: left a million pounds and islands; holiday, conservation, business, fortifications, or something else | "The Gift" | EVOLUTION_TREE 24 Nov | decided | live (first level only) | research/THE_GIFT_VISION.md | Keep |
| I-186 | Where "Bookends" and "Longbed" in ChatGPT's reply come from | (paraphrase: assistant question) | S1 | unclear | not started | EVOLUTION_TREE.md | Ask once |

## 11. Building, parts, refining, workshop

| ID | What he asked or decided | His words | From | Decision | Build status | Proof | Next step |
|---|---|---|---|---|---|---|---|
| I-187 | What does the rubbish turn into, what parts are useful? "Don't you think that's maybe a key pivotal part?" | "what is that going to turn into, and what are those parts could be useful and turned into?" | M82 | decided | standalone code only | buildpack/, KIT_PIECES.md | Keep |
| I-188 | Which stuff washing up can we scavenge and use | "what parts of this stuff that's washing up is actually things that we can use" | M86, M87 | decided | paper only | research/FIRST_SHELTER_AND_MATERIALS.md | Look harder: shelter ladder already exists |
| I-189 | Lean-to rung and visible parts piles | (paraphrase: assistant list) | M92 context | decided | not started | FIRST_SHELTER_AND_MATERIALS.md | Build |
| I-190 | Fittings change how a robot works (sling, drum, cradle, skid) and cost an order plus a salvaged part | (paraphrase: assistant read of ChatGPT prototype) | M95 context | decided | paper only | Parcel Post prototype (scratchpad) | Map to pack parts |
| I-191 | Salvage kit (14 kinds, 51 variants) into the Gift | (paraphrase: assistant list) | M161 context | decided | standalone code only | sea_proto/salvage.js | Wire (roadmap item) |
| I-192 | Worn detail kit (robots, hulk, jetty, bays, hut, lanterns) into the Gift | (paraphrase: assistant list) | M161 context | decided | standalone code only | details.js | Wire |
| I-193 | A big borehole/blowhole in the middle of the island, because the island is boring. People come to look. Could be a power plant | "a big borehole in the middle of the island... I wonder what else you could do" | M95 | decided | paper only | orders/ORDER_1 section 5 | Town and ChatGPT designs |
| I-194 | Blowhole uses: turbine shed, railed viewing platform, organ pipe, sea cave harbour, sunken garden, cool store, seal nursery, weather station, lamp shaft | (paraphrase: in ORDER_1 (Claude options)) | M95 | floated | paper only | orders/ORDER_1 | Pick |
| I-195 | Four recipes: power, visitors, workshop and trade, wildlife haven, with exact named parts | "exact parts per structure" | M102 | decided | paper only | orders/ORDER_2 | Keep |
| I-196 | Refining table: bent tin lid to corrugated sheet, boat fitting to pulley block | (paraphrase: in ORDER_2) | M102 | decided | paper only | orders/ORDER_2 | Await town |
| I-197 | Luck rule: sometimes you find the exact part ready made, never casino-like | "You might get lucky, you might find the exact part you need" | M102 | decided | paper only | orders/ORDER_2 | Await town |
| I-198 | Replant the island with trees; learn which are right; plant food; make agricultural gear from the rubbish | "start replanting the island with the trees... make some agricultural stuff out of the rubbish" | M115 | decided | standalone code only (grow) | grow/GROW.md | Plot one small garden after chain |
| I-199 | Then holiday homes | "And then the other one is to make holiday homes" | M115 | decided | paper only | orders/ORDER_1 (visitors) | G4 |
| I-200 | Design the robots and all the bits to move the stuff; design what we build and what it does | "design the robots, all the bits to move it, and then design what we're going to be building" | M115 | decided | paper only | GIFT_MASTER_PLAN.md | Keep |
| I-201 | Build pack board with picture; no picture no build rule | M113 "Yes, build the contact sheet page" | M113 | decided | live (Lab /buildpack/) | buildpack/board.html | Keep |
| I-202 | A card moves only after owner approves its picture | (paraphrase: assistant rule he accepted) | M113 | decided | live | buildpack/ | Keep |
| I-203 | One real catalogue order with physical delivery | "one job I'd missed" | M124 context | decided | standalone code only | parcel/, orders/T07 | Wire |
| I-204 | Kit crate build chain, five stages, named crates by boat | (older message, paraphrase only) | S1 | decided | live | GIFT_JOB6D.md item 4 | Keep |
| I-205 | House bill of materials | (older message, paraphrase only) | S2 | decided | paper only | research/HOUSE_BILL_OF_MATERIALS.md | Later |
| I-206 | Island Town (SimCity/Tropico style) audit and draft | "how far were we from a SimCity-style or Tropico-style game?" | S1 | asked | paper only (and a headless sim) | research/TOWN_BUILDER_AUDIT_AND_DRAFT.md, town/ | Taste questions open |
| I-207 | Shelter ladder: lean-to, turf hut, thatched, slate cottage | (older message, paraphrase only) | S2 | decided | paper only | FIRST_SHELTER_AND_MATERIALS.md | Wire |

## 12. Selling and the parcel boat

| ID | What he asked or decided | His words | From | Decision | Build status | Proof | Next step |
|---|---|---|---|---|---|---|---|
| I-208 | Sell with the delivery boat; "deliveries to the Amazon delivery that arrives" (he means the delivery boat) | "they can sell deliveries to the Amazon delivery" | M184 | decided | standalone code only | market/MARKET.md | No real brand names in the game |
| I-209 | Weekly in-fiction magazine Parcel Post: new parts, arrival days, tip, neighbour's letter | (paraphrase: owner idea 25 Nov) | EVOLUTION_TREE; CORE_LOOP Job 7 | decided | paper only | CORE_LOOP_PLAN.md Job 7 | Build after supply panel |
| I-210 | Magazine voice: dry and warm vs properly funny | (paraphrase: open taste question) | EVOLUTION_TREE | unclear | not started | none | Ask |
| I-211 | Catalogue order to ship to crate to install, weather delays | (paraphrase: ChatGPT direction) | M117 | decided | standalone code only | parcel/PARCEL.md | Wire |
| I-212 | The Hoard: old collectors' big sorted supply on one depot island found by following robots | (paraphrase: owner idea 24 Nov) | EVOLUTION_TREE | decided | paper only | LEVEL1_DESIGN.md | Not built |
| I-213 | Buy more land: cash only, credit never buys land | (paraphrase: S1 rule) | S1 | decided | paper only | research/THE_GIFT_DESIGN.md | Chart not built |
| I-214 | Keep home and deepen, find a better island and move, or buy another and run both | (paraphrase: owner idea 24 Nov) | EVOLUTION_TREE | decided | paper only | THE_GIFT_DESIGN.md | Later |

## 13. Drones, survey, roads and paths

| ID | What he asked or decided | His words | From | Decision | Build status | Proof | Next step |
|---|---|---|---|---|---|---|---|
| I-215 | Send drones to survey an area; they feed back routes and maps; commander view sends them; drones can read soil as well | "this is how you send out your drones to go and survey an area... soil condition" | M181 | decided | not started on branch (builder running; drones.js missing) | menu.js (map tab) | Land the drones builder |
| I-216 | Click on the map and send a drone there to survey certain things | "just clicking on the map and asking to send a drone here to map" | M181 | decided | not started on branch | menu.js | Same builder |
| I-217 | He does not like marking paths himself; drones should find routes | "maybe I don't like the system that you built" | M181 | decided | live behind a flag (hand marking exists) | menu.js, paths/ | Replace hand marking with drone proof |
| I-218 | He likes what was done with the Pathfinder | "I like what we've done with the Pathfinder" | M181 | decided | live behind a flag | paths/PATHS.md | Keep |
| I-219 | Roads and menus to show what to build | "menus... roads and stuff" | M178 | decided | live behind a flag (path marking only) | menu.js | Builder tool for roads |
| I-220 | Fog of war: unsurveyed ground dim until a drone visits | (paraphrase: assistant design accepted) | M181 context | decided | not started on branch | none | Same builder |
| I-221 | Peaceful aviation gate later: survey loop, seed sowing | (paraphrase: ChatGPT pack) | M117 | decided | picture only | scratchpad gift6 | G6 |
| I-222 | Baguettes: drones should be standard with types | "drones on your side... one of the standard things" | M72 | decided | live (drones plus 4 types) | baguettes-and-ballistics/index.html | Keep |

## 14. Plants, soil and wildlife

| ID | What he asked or decided | His words | From | Decision | Build status | Proof | Next step |
|---|---|---|---|---|---|---|---|
| I-223 | Replant trees; choose the right ones; start planting food | (pasted text or uploaded file) | M115 | decided | standalone code only | grow/GROW.md | Plot after chain |
| I-224 | Soil condition survey by drones | (pasted text or uploaded file) | M181 | decided | standalone code only | soil/SOIL.md | Drones |
| I-225 | Look after wildlife as a route | "look after wildlife, clean up stuff" | M183 | decided | paper only (animals.js not in the page) | animals.js, ECOSYSTEM.md | Place seals in the page |
| I-226 | Piled rubbish drives seals away; they can return | (paraphrase: owner decision 23 Nov) | EVOLUTION_TREE | decided | paper only | research/WILDLIFE.md | Wire seals |
| I-227 | Real Atlantic wildlife, plus a rare giant turtle legend | (paraphrase: owner decision 22 Nov) | EVOLUTION_TREE | decided | paper only | research/WILDLIFE.md, ANIMALS_LOOK_AND_MOTION.md | Wire |
| I-228 | Food defaults, real: hunger gentle but real; some islands no fresh water | (paraphrase: owner 24 Nov) | EVOLUTION_TREE | decided | paper only | research/FOOD_AND_WILDLIFE.md | Later |
| I-229 | Wildlife haven needs a hide with binoculars and glass panes | (paraphrase: ChatGPT recipe) | M102 | decided | paper only | orders/ORDER_2 | G4 |
| I-230 | Garden: raised bed, tree nursery, seeds, water, growth, harvest | (paraphrase: ChatGPT pack G3) | M117 | decided | standalone code only | grow/ | After chain |

## 15. Mining

| ID | What he asked or decided | His words | From | Decision | Build status | Proof | Next step |
|---|---|---|---|---|---|---|---|
| I-231 | Mining as one of the routes after clearing | "maybe doing some mining" | M183 | floated | not started | none (digging research in dig/) | Needs design note |
| I-232 | Digging in terrain (dig, fill, mound with honest volume) | (paraphrase: owner decision 24 Nov) | EVOLUTION_TREE | decided | standalone code only | dig/, research/DIGGING_IN_GEOGRAPHY.md | Link to mining |
| I-233 | Fighting is geography: dig into hillsides; forts later as ruins | (paraphrase: owner decision 24 Nov) | EVOLUTION_TREE | decided | standalone code only | fortify/, dig/ | Later |

## 16. Lighthouse and projects

| ID | What he asked or decided | His words | From | Decision | Build status | Proof | Next step |
|---|---|---|---|---|---|---|---|
| I-234 | Broken lighthouse with checklist of parts | "I mean, for instance, we've got a broken down lighthouse at the moment. And there's l..." | M186 | decided | live behind a flag | light_range.js, LIGHTHOUSE_BUILD.md | Audit |
| I-235 | Lantern lit without him knowing how: hint before, message after | (older message, paraphrase only) | S1 | decided | live | GIFT_JOB6C.md | Keep |
| I-236 | Lighthouse looks good; underneath looks wrong | "looking underneath it, is that meant to look like that?" | S1 | decided | live (rock plinth) | GIFT_PHYSICAL.md | Photo asked |
| I-237 | Signal ladder: fire, lamp, lighthouse lens needs glass; arrivals | (paraphrase: owner idea 23 Nov) | EVOLUTION_TREE | decided | live behind a flag (light range) | light_range.js | Keep |
| I-238 | Hold the Lamp defence game: sea is the weapon | (paraphrase: owner liked most 25 Nov) | EVOLUTION_TREE | decided | not started | EVOLUTION_TREE.md | Late |
| I-239 | Projects: broken things with a checklist; lighthouse first | (paraphrase: M186; master plan) | M186 | decided | paper only | GIFT_MASTER_PLAN.md | Define projects list |

## 17. Front door, menus and UI

| ID | What he asked or decided | His words | From | Decision | Build status | Proof | Next step |
|---|---|---|---|---|---|---|---|
| I-240 | iPad screen too cluttered; clean HUD, one corner one job | "The iPad screen is cluttered" | S1 | decided | live | GIFT_PHYSICAL.md HUD pass | Keep |
| I-241 | Permanent Build button; clear how to get back to building | (older message, paraphrase only) | S1 | decided | live | physical.js | Keep |
| I-242 | Menus and screens plain: big text, short lines, one idea a line, picture on every row, tick and cross not just colour, big buttons | "dyslexic friendly" | M165; MENU.md | decided | live behind a flag (&menu=1) | MENU.md | Apply to front door |
| I-243 | Front door: title, how to play, settings, credits | (older message, paraphrase only) | S3 | decided | live behind a flag (prototype page) | frontdoor/ | Answer five taste questions |
| I-244 | Show the list of work and how far we are; dyslexic-friendly format; in this chat | "arrange it in a format that's dyslexic friendly" and "In this chat" | M164, M165, M166 | decided | live (work list page, scratchpad only) | scratchpad work_list.html | This ledger replaces it |
| I-245 | One clear hint line, first destination marker | (older message, paraphrase only) | S1 | decided | live | physical.js | Keep |
| I-246 | Hold feedback everywhere | (older message, paraphrase only) | S1 | decided | live | GIFT_JOB6C item 4 | Keep |
| I-247 | Wait for dawn; skip menu with sensible stock | (older message, paraphrase only) | S1 | decided | live | GIFT_JOB6B.md | Keep |
| I-248 | Compass and Chart for exploring | "It is not clear how to explore" | S1 | decided | live | GIFT_JOB6C item 1 | Keep |
| I-249 | Graphics menu Auto/Low/High/Ultra, refresh-relative | "Okay, I think you should just build it as best you can, highest quality graphics as p..." | M130 | decided | live behind a flag | graphics_menu.js | Make default |
| I-250 | Keep sending him screenshots as you build | "Keep going and send me screenshots" | M141, M142, M156 | decided | live (process) | scratchpad | Keep |

## 18. Opening film and GIFs

| ID | What he asked or decided | His words | From | Decision | Build status | Proof | Next step |
|---|---|---|---|---|---|---|---|
| I-251 | An opening film from the new sea with little islands; colony working, then the storm | "that would be absolutely mental, especially for an opening scene" | M20, M21 | decided | live (90 s film page) | opening.js, opening_proto.html | Keep |
| I-252 | The opening film should be made of actual gameplay shots | "the opening film should be made up of actual gameplay shots" | M115 | decided | standalone code only (capture harness) | capture/ | Capture after chain |
| I-253 | "That was pretty cool. Just enjoyed watching that." | "Just enjoyed watching that" | M55 | decided | live | opening_proto.html | Keep |
| I-254 | Film robots are not the game robots | "they're not the actual robots from the game" | M58 | decided | live | details.js | See robots |
| I-255 | Ask ChatGPT for filming ideas; angles are pretty good | "Maybe we can ask ChatGPT for some filming things" | M21 | decided | picture only | targets/opening/CAMERA_PLAN_FROM_CHATGPT.md | Keep |
| I-256 | Show a friend the best bits | "Can you bring me up to GIF gameplay? Or could you get it so I can show him the best bits?" | M85 | asked | live (links) | play.html | Keep |
| I-257 | Trailer shot list and capture mode | (paraphrase: assistant offer) | M68 | floated | standalone code only | capture/ | After fixes 4 to 9 |

## 19. ChatGPT picture asks and what came back

| ID | What he asked or decided | His words | From | Decision | Build status | Proof | Next step |
|---|---|---|---|---|---|---|---|
| I-258 | A cover for the game; how to send everything to ChatGPT | "Do a proper job with this" | S1 | decided | picture only | targets/ | Keep |
| I-259 | Picture packs: cover, story, look, prelude, flow, attention, range | (older message, paraphrase only) | S1 | decided | picture only | targets/look, prelude, opening | Keep |
| I-260 | Ask ChatGPT for help because it made nice components for the other game | "shall we ask ChatGPT for some help with this?" | M10 | decided | picture only | scratchpad FORT_PACK | Keep |
| I-261 | Fort mechanics cool but not fun looking; send the link so ChatGPT can sharpen it | "the mechanics are cool, but it's not particularly fun looking" | M28 | decided | live (juice pass) | rubble/ | Keep |
| I-262 | ChatGPT should see game screenshots of what is not up to standard and make target pictures | "do you at least need to put some screenshots" | M107, M108, M109 | decided | picture only | scratchpad sheets | Keep |
| I-263 | Six small asks, one picture at a time (big ask crashed it) | "I think the ChatGPT zip crashed it. It was too much" | M98 | decided | picture only | scratchpad PICTURE_ASKS | Keep |
| I-264 | Make ChatGPT look at the game files first so it does not make rubbish | "Make sure it looks at the game files first" | M96, M180 | decided | live (process) | asks/ | Keep |
| I-265 | Catch-up with ChatGPT, its Creative Direction zip | "here's its thoughts" | M114 | decided | picture only | scratchpad cd02/ | Keep |
| I-266 | Six numbered zips, read THIS_FIRST first | (pasted text or uploaded file) | M117 | decided | picture only | scratchpad gift6/ | Keep |
| I-267 | Seventh zip: Motion and First Chain | (pasted text or uploaded file) | M123 | decided | picture only | scratchpad final07/ | Keep |
| I-268 | Four picture asks came back (plank journey, grip, cistern, day-one) | "Yes yes" | M124 | decided | picture only | scratchpad g1shots | Keep |
| I-269 | Handover zip, Gift_Handover_Compact | (pasted text or uploaded file) | M94, M99 | decided | picture only | scratchpad handover2 | Keep |
| I-270 | Shared ChatGPT link sent twice, unreadable | "https://chatgpt.com/s/m_6b0ecec225308191ab1767b107598761" | M100, M101 | unclear | not started | none | Paste the text |
| I-271 | ChatGPT timeline and six pictures for 2, 5, 10 hours | (pasted text or uploaded file) | M180 | decided | not started | none | Carry it |
| I-272 | ChatGPT asked for front door words | "Okay, they could have one eye, multiple eyes, two eyes. Do you want to call it a vacu..." | M159 | decided | not started | scratchpad | Carry it |

## 20. Claude API in the game, voice, music island, magazine and others

| ID | What he asked or decided | His words | From | Decision | Build status | Proof | Next step |
|---|---|---|---|---|---|---|---|
| I-273 | Connect a Claude API so someone could write the first levels or a story, submit it to be built, or act as an interviewer asking what he thinks | "connect a Claude API on it?" | M90 | asked | not started | none | Money and security question for him |
| I-274 | A recorder that sends what you say back to me | "Okay, well, how hard would it be to have a little bit that you're talking to and it r..." | M91 | asked | not started | none | Feedback button first |
| I-275 | Music-making island with instruments | "Okay, well, how hard would it be to have a little bit that you're talking to and it r..." | M91 | floated | not started | none | Park |
| I-276 | Mode ladder: Salvage Run, Scrap Heap Racers, Hold the Lamp, Island Town | "owner liked them all, Hold the Lamp most" | EVOLUTION_TREE 25 Nov | decided | not started | EVOLUTION_TREE.md | Later |
| I-277 | Backyard Skirmish: friends mode with silly weapons | (paraphrase: owner idea 25 Nov) | EVOLUTION_TREE | decided | not started | EVOLUTION_TREE.md | Later |
| I-278 | Range island: Brick Lab, targets, catapult | (paraphrase: owner 25 Nov) | EVOLUTION_TREE | decided | standalone code only | rubble/ | Link |
| I-279 | Activity islands: golf, flying, paintball | (paraphrase: owner 24 Nov) | EVOLUTION_TREE | floated | not started | EVOLUTION_TREE.md | Later |
| I-280 | Brick Lab: tie it into the island game or build an island for it | (paraphrase) | S1 | decided | standalone code only | research/BRICKLAB_TO_ISLAND.md | Keep |
| I-281 | Own globe where the sea's gifts come from | (paraphrase: owner 23 Nov) | EVOLUTION_TREE | decided | standalone code only | globe/, GLOBE_AND_DRIFT.md | Keep |
| I-282 | Table is a window onto a bigger world | (paraphrase: owner 23 Nov) | EVOLUTION_TREE | decided | standalone code only | macro_sea.js | Keep |

## 21. Rubble fort games (Brick Lab, Castle Sound, Keep the Bell)

| ID | What he asked or decided | His words | From | Decision | Build status | Proof | Next step |
|---|---|---|---|---|---|---|---|
| I-283 | 4,000 pieces run fine on the iPad but we need one big fort to fire at, not loose stuff all over the beach | "you put loads of stuff all over the beach" | M6, M7 | decided | live (Grand fort) | rubble/fort.js | Keep |
| I-284 | Make an absolutely huge fort | "Do you want to make an absolutely huge fort?" | M9 | decided | live | rubble/ | Keep |
| I-285 | Destroy as much of the base as possible but leave the bell standing | "destroy as much of the base but leave the bell standing. How fun would that be?" | M27 | decided | live | rubble/ Keep-the-bell | Three-star threshold maybe too hard |
| I-286 | The rod flies like flailing; make it a proper bolt; upgrade things so they fly better | "It needs to be like a proper bolt" | M32 | decided | live | rubble/test_flight.js | Keep |
| I-287 | "What's the range I'm going to be able to do?" | "Okay, yeah, 4,000 works fine on my iPad. What's the range I'm going to be able to do?..." | M7 | asked | live | rubble/ | Keep |
| I-288 | Send latest versions of block physics and shooting games | (pasted text or uploaded file) | M25 | decided | live | Lab | Keep |
| I-289 | Loved Brick Lab as a proper base for a physics game; two levels iPad and Radeon | (older message, paraphrase only) | S1 | decided | live | rubble/ | Keep |
| I-290 | Base as text, shareable | (from the doc, not his exact words) | EVOLUTION_TREE | floated | standalone code only | rubble/ | Later |

## 22. Baguettes and Ballistics (side game)

| ID | What he asked or decided | His words | From | Decision | Build status | Proof | Next step |
|---|---|---|---|---|---|---|---|
| I-291 | Keep the choice of race (original box race and the extra Kitchen Run) | "maybe we could have the choice of doing those" | M61 | decided | live | baguettes-and-ballistics/index.html (Race choice) | Keep |
| I-292 | Every level has the same Kitchen Run race. He wants extra big 3D race levels like the first one, different for each level | "we've now got the same race for every level in between" and "how hard would it be to design extra levels" | M61 | asked | not started (one Kitchen Run is reused; 2 to 3 days per course estimated) | games/baguettes-and-ballistics/HANDOVER.md Loadout Race | Build a course tool, then one course per level |
| I-293 | Car drives through solid parts when it transitions | "still has a habit of driving through the solid parts" | M61, M65 | decided | live (solids fix) | HANDOVER.md solids | Props still not solid |
| I-294 | Drones standard on your side, different types | "I've got to say, if you don't have the drones on your side, it becomes very hard. I t..." | M72 | decided | live | HANDOVER.md Standard drones | Keep |
| I-295 | A visible enemy commander; turrets must not just appear | "there's no actual enemy... their turrets just magically appear" | M73, M74 | decided | live (levels 1 to 5) | HANDOVER.md Visible commander | Level 6 instant |
| I-296 | Buttons mixed up; proper arcade buttons; two icons unclear (UFO and telescope) | "let's have proper buttons so it's more like an arcade game" | M78-M80 | decided | live (arcade panel) | HANDOVER.md Arcade control panel | Real iPad test |
| I-297 | Name garbles "begets and ballistics" mean the game name | "Beget and ballistics" | M70, M71 | decided | n/a | README | Keep |
| I-298 | Work on Baguettes and Ballistics alongside the Gift. He had a good play the day before | "thoughts on working on another game alongside this" | M61 | decided | live | games/baguettes-and-ballistics/ | Keep both games moving |
| I-299 | Original ideas (kitchen race then battle, gumball machine, domino runs, infantry army, finale U) | (from the doc, not his exact words) | HANDOVER.md | decided | live | HANDOVER.md, DESIGN.md | Keep |
| I-300 | Starts hard but you get the knack: gentler first two minutes or a tutorial | "starts off really hard, but you get the knack" | HANDOVER.md | decided | not started | HANDOVER.md section 5 | Do |
| I-301 | Loose cereal pushed by a bulldozer into hoppers | (from the doc, not his exact words) | HANDOVER.md | decided | not started | DESIGN.md | Do |
| I-302 | Two players on one iPad | (paraphrase: DESIGN ideas) | DESIGN.md | floated | not started | DESIGN.md | Do |
| I-303 | AR My Track on real table | (paraphrase: owner AR.md) | AR.md | decided | live | AR.md | iPad needs app |
| I-304 | Weapon pass, more Kitchen Run courses per level | (paraphrase: assistant offered) | M65 context | floated | not started | HANDOVER | None |

## 23. Process rules (what he told me to do or never do)

| ID | What he asked or decided | His words | From | Decision | Build status | Proof | Next step |
|---|---|---|---|---|---|---|---|
| I-305 | Ask him only about money, security, deleting, downloads and taste. Everything else, decide | standing rule (and "defaults on all of them") | S1; S2 | decided | live (process) | none | Keep batching taste questions with pictures |
| I-306 | No downloads, installs or deleting on his machines without his yes. His machines are his | (paraphrase: standing rule) | S1 | decided | live (process) | WORKER_CONTRACT.md | Keep |
| I-307 | Harry carries all orders. Hardware Claude owns machine safety. I never contact machines | (paraphrase: standing rule) | S1 | decided | live (process) | orders/README.md | Keep |
| I-308 | Orders are fixed checksummed scripts: no model code on his machines, no network, one job at a time, stop at first failure, one new output folder, 30 GB disk floor | (paraphrase: standing rule) | S1 | decided | live | orders/OVERNIGHT_RUN_SHEET.md | Keep |
| I-309 | Repo is public: no secrets, no private paths, keep his name out of committed files | (paraphrase: standing rule) | S1; S2 | decided | live | none | 9 old Harry comments in Baguettes were being cleaned |
| I-310 | Strip personal details from anything sent to ChatGPT (say "the owner") | (paraphrase: standing rule) | S1 | decided | live | asks/ | Keep |
| I-311 | Replies short, plain, numbered, one picture at a time with honest Flaw captions | (paraphrase: standing rule) | S1 | decided | live | none | Keep |
| I-312 | Dyslexic-friendly format for lists; "arrange it in a format that's dyslexic friendly again" | "Okay, can you arrange it in a format that's dyslexic friendly again for me, please?" | M165 | decided | live | MENU.md rules | Keep (this ledger) |
| I-313 | Real clock times from date -u (UK = UTC in Nov and Dec); aim time, window and confidence; percentages are estimates | (paraphrase: standing rule) | S1; S2 | decided | live | none | Keep |
| I-314 | Garbled voice: say my reading and correct if wrong | (paraphrase: standing rule) | S1 | decided | live | none | Keep |
| I-315 | Stop waffling and talking; answer plainly | "You're not being very good at talking and just waffling" | M121 | decided | live | none | Keep short |
| I-316 | "Don't have to just agree with me. It's your vision." | "don't have to just agree with me" | M84 | decided | live | none | Give own view |
| I-317 | Do not restart stopped jobs unless he asks; "I don't know what to do anymore" | (older message, paraphrase only) | S1 | decided | live | none | Keep |
| I-318 | Make the most of the weekly credits until Friday; work overnight; load jobs as they arrive | "keep lodimg jobs as the arive" | M118, M125, M127, M153 | decided | live | none | Keep |
| I-319 | Stop waiting on him; get cracking with the jobs | "should you stop waiting on me and get cracking with these jobs?" | M174 | decided | live | none | Keep |
| I-320 | Regular status: "what's running in the background now?", "how is everything going?" | "Hey there, how's it going? Any updates on the work?" | M23 etc | decided | live | none | Report with times |
| I-321 | "Any orders for the hardware", "Is the order ready" | "Any orders for the hardware" | M2 etc | decided | live | orders/ | Keep a ready list |
| I-322 | One agent edits page files at a time; do not commit others' partial files | (paraphrase: standing rule) | S1 | decided | live | none | Keep |
| I-323 | Default page stays hash 8d962c0c and 88,790 triangles; never edit tests/look-test.js | (paraphrase: standing rule) | S1 | decided | live | tests/look-test.js | Keep |
| I-324 | Never run prettier | (paraphrase: standing rule) | S1 | decided | live | none | Keep |
| I-325 | New things go behind a flag; default page unchanged | (paraphrase: standing practice) | S3 | decided | live | none | Keep |
| I-326 | No real brands or real place names in the game | (paraphrase: standing rule) | S1 | decided | live | BUILDERS_OVERVIEW.md | Keep (see contradiction on the Amazon word) |
| I-327 | MIT, BSD, Apache and CC0 may be reused with credit; GPL or none is learn-only | (paraphrase: owner licence rule) | RADEON_VII_SPECIALITIES | decided | live | research/ | Keep |
| I-328 | Send the game link when ready | "Send me the link when it's ready" | M75 | decided | live | play.html | Keep |
| I-329 | When he pastes a message from the town's Claude, answer the game question in it and carry the answer back through him | (he pastes, no comment) | M97, M105, M149 | decided | live | orders/README.md | Keep; the town cannot read this chat |

## 24. World, eras and long game (22 to 25 Nov decisions, before the transcript)

| ID | What he asked or decided | His words | From | Decision | Build status | Proof | Next step |
|---|---|---|---|---|---|---|---|
| I-330 | Six eras: Landing, Foothold, Village, Trade, Craft, Remembering. One visible loop per era, max 3 new ideas | (paraphrase: owner decisions 22 Nov) | EVOLUTION_TREE | decided | paper only | EVOLUTION_TREE.md | Not used by the Gift loop yet |
| I-331 | Dial from Guided to Free, set at start, changeable any time | (paraphrase: owner decision 22 Nov) | EVOLUTION_TREE | decided | not started | EVOLUTION_TREE.md | Add to settings |
| I-332 | Neglect has consequences, quietly; failed colony becomes next game's ruin | (paraphrase: owner decision 22 and 23 Nov) | EVOLUTION_TREE | decided | not started | EVOLUTION_TREE.md | Mild only |
| I-333 | Look: Hebrides-style Atlantic coast plus one sheltered harbour island; no real names | (paraphrase: owner decision 22 Nov) | EVOLUTION_TREE | decided | live | landform/, level1/ | Keep |
| I-334 | The sea brings things: flow system is a key part; drift, wrack, bottles with messages, nets | (paraphrase: owner idea 22 Nov) | EVOLUTION_TREE | decided | live behind a flag | where_from.js, level1/drift_table.json | Keep |
| I-335 | Machines that kept working: hard-coded relics as co-inhabitants, not minds | (paraphrase: owner decision 23 Nov) | EVOLUTION_TREE | decided | live (collectors) | EVOLUTION_TREE.md | Keep |
| I-336 | Tender ship brings collectors and collects what they gather; deliver too much and the shore is buried; seals leave | (paraphrase: owner idea 23 Nov) | EVOLUTION_TREE | decided | paper only | EVOLUTION_TREE.md | Keep |
| I-337 | Embrace the past or shun it: both paths viable | (paraphrase: owner principle 23 Nov) | EVOLUTION_TREE | decided | paper only | EVOLUTION_TREE.md | Keep |
| I-338 | Unfinished old projects with stale crews (turbine, causeway, harbour wall, signal mast) | (paraphrase: owner idea 23 Nov) | EVOLUTION_TREE | floated | not started | EVOLUTION_TREE.md | Later island |
| I-339 | Each island hosts its own small game; keep what is fun | (paraphrase: owner idea 23 Nov) | EVOLUTION_TREE | floated | not started | EVOLUTION_TREE.md | Later |
| I-340 | Bigger islands with rivers, lakes, water cycle; part of the same game, found by sailing; build mills; floods gentle | (paraphrase: owner answers 24 Nov) | EVOLUTION_TREE | decided | not started | research/RIVERS_LAKES_WATER_CYCLE.md | Later |
| I-341 | Food and water defaults, real not tidy | owner 24 Nov "take the defaults... must be real" | EVOLUTION_TREE | decided | paper only | research/FOOD_AND_WILDLIFE.md | Later |
| I-342 | Fortification defaults: star fort first, skirmish damage resets, protect the lighthouse, raiders by sea as co-op mode, two friends on one tablet | owner 24 Nov "defaults on all seven" | EVOLUTION_TREE | decided | standalone code only | fortify/ | Later |
| I-343 | Fighting is geography: digging into hillsides; built forts later as found ruins | (paraphrase: owner decision 24 Nov) | EVOLUTION_TREE | decided | standalone code only | dig/ | Later |
| I-344 | The star fort matters to him (forts he walked round in France with his parents) | (paraphrase: owner idea 24 Nov) | EVOLUTION_TREE | decided | standalone code only | assets/starfort | Later |
| I-345 | Scroll the planet as a sea chart of parcels; buy or acquire land; each parcel one 416 m table | (paraphrase: owner requirement 24 Nov) | EVOLUTION_TREE | decided | standalone code only | gift/parcels.py | Fix parcel size constants |
| I-346 | Level 1 map: six islands on a 416 m table, seed 29; the first map was only the prototype | "the original six islands were the prototype" | LEVEL1_DESIGN | decided | standalone code only | level1/ | Put into the page |
| I-347 | Year-end report card with four lenses: profit, wildlife, happiness, resilience | CAIRN reading, owner "defaults" | EVOLUTION_TREE | decided | not started | EVOLUTION_TREE.md | Later |
| I-348 | Age rating or who plays it is undecided | (paraphrase: open question) | EVOLUTION_TREE | unclear | not started | EVOLUTION_TREE.md | Ask |
| I-349 | Title: The Gift (not Living Islands) on the player-facing title; trademark check needed | (paraphrase: ChatGPT proposal; owner named it The Gift 24 Nov) | READ_FIRST creative dir | unclear | not started | frontdoor/ | Ask once |

## 25. Extra process and hardware asks (from short answers)

| ID | What he asked or decided | His words | From | Decision | Build status | Proof | Next step |
|---|---|---|---|---|---|---|---|
| I-350 | Build each piece in its own container and test it, then plug into the world one at a time | "do you need to build these in their own little separate containers... then plot them onto the world?" and "Yes, plug them in one at a time" | M167, M168 | decided | live (the standalone-then-flag pattern) | scratchpad IMPLEMENTATION_BOARD.md | Keep |
| I-351 | Use my hardware to get through the work: all those little models; "show you the little bits" | "I'm just not sure that you're going to get through all the work if we don't start showing you the little bits" | M169 | decided | live (T-01 to T-07 orders) | orders/ | Send small pure tasks to the town |
| I-352 | Send the bench to test the Radeon, and the one for the iPad | "Send that over to test the radion" and "send me the one for the iPad" | M170, M172 | decided | live | gpubench/radeon_bench.html, probe/ | Keep |
| I-353 | "I sent you such a big order over yesterday, I feel like nothing's happened" | "I feel like nothing's happened" | M175 | decided | live (clips) | capture/chain_footage | Show visible progress sooner |
| I-354 | Did you build the design pack into the game? Does it follow the story? | "Let's make sure it follows the story that we're doing" | M119, M120 | asked | live (answer given) | GIFT_MASTER_PLAN.md | Keep the story check on every gate |
| I-355 | Are you making the most of your orchestration and other modes on this project? | "making the most of your orchestration and other modes" | M182, M183 | asked | live (builders in parallel) | none | Keep |
| I-356 | "What else can you do tonight"; "Any quick work you need first" | "Any quick work u need first" | M144, M152 | decided | live | none | Keep |
| I-357 | Links to Vigil 3D and the Baguettes and Ballistics stills | (older message, paraphrase only) | S1 | decided | live | none | Keep |
| I-358 | RESULTS_HW5_HW8_HW9A.zip never received | (older message, paraphrase only) | S1 | unclear | not started | none | Ask |

## 26. Late additions from short messages

| ID | What he asked or decided | His words | From | Decision | Build status | Proof | Next step |
|---|---|---|---|---|---|---|---|
| I-359 | Did you do a version of the game specially for the Radeon last night? Show me the Radeon specials | "Did you show me the Radeon specials?" | M11 | asked | live (device=radeon preset, sea bench) | ultra.js, tiers.js | Show the Radeon-only extras in one place |
| I-360 | Wants to see what the Radeon maxed-out settings look like | "I'm looking forward to seeing what the Radiant maxed out settings will look like" | M14 | decided | live (device=radeon, bench) | research/RADEON_FIRST_MEASUREMENT.md | Show a Max screenshot |
| I-361 | Send over what we did with the waves; he thought it would be finished that morning | "I thought we were finishing that off this morning" | M24 | asked | live (wave sea in gift) | sea_waves.js | Keep |
| I-362 | Did the song page meet the vision? "Your thorts on it did it meet the vision" | "did it meat the vision" | M48 | asked | live (answered in chat) | audio_song_proto.html | None |
| I-363 | Have a plan for the day with the games being worked on | "Have you got yourself a plan for today with the games that we're working on?" | M57 | decided | live | none | Give a short plan each morning |
| I-364 | One zip for HW-11 then HW-12 so he can carry them together | "Can you send them in one file" | S1 | decided | live | hw11/, hw12/ | Keep |
| I-365 | "How did everything go with the gift game? Did everything complete that you were expecting?" | "Okay, one question. How did everything go with the gift game? Did everything complete..." | M76 | asked | live (answered) | none | Report done versus planned |
| I-366 | "Don't you have a request for some images from ChatGPT? Do you want to make some?" | "Okay, my point is, don't you have a request for some images or something from ChatGPT..." | M122 | decided | picture only | scratchpad CHATGPT_ASKS_G1_chain.md | Done: G1 chain asks |
| I-367 | Ideas for a tsunami or whirlpool as a pivotal stage; later the one-off legend | (older message, paraphrase only) | S1 | decided | live behind a flag | storm.js | See C12 |
| I-368 | One big hulk to salvage over years | "one big hulk" | S1 | decided | live behind a flag | storm.js | Great Wash only |


# GAPS

## A. Things he said that are NOT in GIFT_MASTER_PLAN.md (add them)
Master plan has the loop, five rules and a piece table. It has no row for these:
1. **Supply panel** (I-073): asked 25 Nov, still not built. Not in the plan.
2. **Boat** (I-102, I-104, I-105): the boat he asked for first is not in the plan at all.
3. **Storm types and storm damage** (I-089, I-090): big storms that break things. Plan only has the small first storm.
4. **Robot upgrades and parts** (I-037, I-036, I-038): "upgrade our robots". Plan has no ladder.
5. **Robot sheet and the first-robot question** (I-040, I-021).
6. **Eyes rule** (I-022, I-023): owner change and his 3 Dec answer are not recorded in the plan.
7. **Sound, island song and island clock** (I-114, I-115). Plan lists only the sound check page.
8. **Blowhole, borehole and 4 or 5 outcomes** (I-193, I-012).
9. **Graphics promise** (I-134, I-136): build to the top, player can turn it down, aim up to a 5090. Plan says only "build everything to the top first".
10. **Opening film from real gameplay** (I-252) and the arrival by boat (I-003).
11. **ChatGPT picture loop** (I-202, I-264): no picture, no build; make ChatGPT read the files first.
12. **Town vision and new hardware arriving** (I-149), and the local models working on their own (I-161).
13. **Claude API, voice recorder, music island** (I-273, I-274, I-119).
14. **Trees, farming first; then holiday homes** (I-198, I-199). Plan lists plants, mining, wildlife but not holiday homes.
15. **Prelude and story rails** (I-167, I-170, I-168).
16. **Chart, land buying, stay move or buy, Hoard island** (I-345, I-214, I-212).
17. **Mode ladder and Range island** (I-276, I-278, I-285) and the Baguettes plan (I-292, I-300).
18. **Process rules** (section 23): dyslexic format, ask only about five things, real clock times.
19. **Plug in one at a time** (I-350).
20. **Hand gathering and playtest rules** (I-060, I-066, I-069).

## B. Contradictions (his words at different times)
| # | Earlier | Later | What to do |
|---|---|---|---|
| C1 | M21 (26 Nov): opening shows the colony working, then "the great storm comes and destroys most of it, and you have to fix the robots". | M115 (2 Dec): "the opening film should be made up of actual gameplay shots." M117: "first storm small, Great Wash later" (year three). | Ask: is the opening a film of the Great Storm (backstory), or only real play? ChatGPT pack says Great Wash must not be in the tutorial. |
| C2 | S1 rule (25 Nov): robots may have "lamp or lens eyes". Town orders ORDER_1 and ORDER_2 say "ONE lamp or lens eye". ChatGPT pack says "exactly one plain lens". | M159 (3 Dec): "they could have one eye, multiple eyes, two eyes." | Update the order rails. Eyes may vary. DECIDED 3 Dec (owner): eyes depend on the robot (its build and age). Not one fixed rule. Drones are not weapons: they are old-world artifacts used to survey. |
| C3 | 23 Nov: old machines are "hard-coded relics, not thinking AI". | 25 Nov: robot brains from small local LLMs, unlocked in game (I-048). | Keep both: the game stays scripted; the model is optional and in a bridge. Mark the story mirror. |
| C4 | 22 Nov: "No weapons, no violence." 24 Nov: "Drones: left out for now." | 23 Nov: violence allowed if story-justified. M72 and M181: drones standard (Baguettes) and drones to survey (Gift). M117: peaceful drones. | Fine if stated: Gift drones are survey only; Baguettes is a toy war. Write it down. |
| C5 | M12 to M15 (26 Nov): storms are a key part, big, "active destruction". | M26 (26 Nov): "we've made the Gift too hard." Easy start. First storm small. | Both stand: first storm small, later storms big. Write the ramp. |
| C6 | M95: "end of this first level... we've had the storm come in, everything's washed up." | Plan: first storm day 2, small; Great Wash year three. | Say what ends level one. |
| C7 | S1 and standing rule: "No real brands." | M184: "they can sell deliveries to the Amazon delivery." | Read as the delivery boat. Do not use the brand in the game. |
| C8 | EVOLUTION_TREE: credit thins over about 4 years. | Plan section 5: 10 hours of play is only about 4 game days. | The long clock does not work yet. |
| C9 | M130 and M139: "build everything to max... turn the quality down if needed." | S1 standing: iPad kept near 150k triangles and 160 draw calls. | The iPad numbers were a guess; measured fill rate is the limit. Max is behind a flag. |
| C10 | M135 (2 Dec): "up to 5090". | M136 (2 Dec): "my radion 7 is enough for me to max out at home." | Two targets: Max tier for a 5090 and Radeon VII as the home reference. |
| C11 | M174: stall: "it just stalls when it's waiting, that's all." Assistant asked for more runs. | M179: "All we're doing is trying to find a problem that I'm not even noticing." | Dropped on his word. Logger off. |
| C12 | S1 (25 Nov): he asked for whirlpool / tsunami "as a pivotal stage". | M30 (26 Nov): "I don't think it should be a permanent whirlpool." | Changed his mind. Whirlpool is Great Storm only. |
| C13 | M98 (1 Dec): the big ChatGPT zip "crashed it. It was too much." | M117 (2 Dec): he sends six big zips and a seventh (M123). | Not a conflict if ChatGPT only reads them; keep asks small. |
| C14 | M106 (2 Dec): "Things should only move by actual physical interactions." | The easy start (M26) gives working robots and spare parts at the start. | Spares crate is physical, so both hold. |
| C15 | ORDER_1 and the plan say the helper never shown; M159 asks "make the words really cool" for the front door. | n/a | None: not a conflict. |

## C. Ideas floated and quietly dropped (or never started)
1. **Hold the Lamp** was the one he liked most (I-276). Not started.
2. **Music-making island** (I-119) and **voice recorder** (I-274): said 30 Nov, no file.
3. **Claude API interviewer and level submissions** (I-273): no file.
4. **Supply panel** (I-073): asked twice (25 Nov, S1 and later). Still missing.
5. **Town vision and plugging in hardware** (I-149): answered in chat only, no file.
6. **The half-sentence "me and Sled Dog came through here..."** (I-164): the town asked him to finish it. He never did.
7. **Water robot** (I-041): dropped by him. Crab robot (I-042) asked, no answer.
8. **Mining** (I-231): named once (M183). No note.
9. **Trailer, game shop, app store** (I-177, I-179, I-180): asked 28 Nov, no reply recorded.
10. **Vigil 3D links, three-screen desk** (I-357, I-145).
11. **Pole-drive skiff and boat shop** (I-104): planned, not started.
12. **Activity islands, Backyard Skirmish, Scrap Heap Racers, Salvage Run** (I-279, I-277, I-276).
13. **Party robot, mender robot, planter collector** (I-032, I-031, I-030).
14. **Level 1 map into the page** (I-346).
15. **12 mainland prelude pictures never used** (I-172).
16. **His answer on repainting the robots ochre and merging lens and lamp** (I-051): never answered.
17. **Chat link** (I-270) unreadable: never replaced with text.

## Row counts
- 1. First level and the loop: 21
- 2. Robots (designs, eyes, upgrades, jobs): 30
- 3. Physical and no-magic rules: 23
- 4. Accounting and ledgers: 13
- 5. Weather and storms: 14
- 6. The sea and boats: 12
- 7. Sound and music: 13
- 8. Graphics, quality tiers and hardware: 22
- 9. The town visualisation and hardware: 17
- 10. Story, letters and characters: 21
- 11. Building, parts, refining, workshop: 21
- 12. Selling and the parcel boat: 7
- 13. Drones, survey, roads and paths: 8
- 14. Plants, soil and wildlife: 8
- 15. Mining: 3
- 16. Lighthouse and projects: 6
- 17. Front door, menus and UI: 11
- 18. Opening film and GIFs: 7
- 19. ChatGPT picture asks and what came back: 15
- 20. Claude API in the game, voice, music island, magazine and others: 10
- 21. Rubble fort games (Brick Lab, Castle Sound, Keep the Bell): 8
- 22. Baguettes and Ballistics (side game): 14
- 23. Process rules (what he told me to do or never do): 25
- 24. World, eras and long game (22 to 25 Nov decisions, before the transcript): 20
- 25. Extra process and hardware asks (from short answers): 9
- 26. Late additions from short messages: 10
- Total: 368

# Message index (his human messages in order)

M = Nth human message. Line = line in the transcript file. Four of them (M1, M60, M81, M154) are session summaries that carry his earlier messages as paraphrase (S1 to S4).

| M | Date (UTC) | Line | First words |
|---|---|---|---|
| M1 | 2026-11-25 20:23 | 11 | (summary of earlier messages: S1) |
| M2 | 2026-11-25 20:38 | 48 | Any orders for the hardware |
| M3 | 2026-11-25 22:33 | 105 | Is the order ready |
| M4 | 2026-11-25 22:34 | 124 | It's ready |
| M5 | 2026-11-26 07:35 | 232 | Send link plz |
| M6 | 2026-11-26 07:39 | 237 | Okay, I've just played with 4,000 pieces made, and that runs absolutely fine on the iPad.  |
| M7 | 2026-11-26 07:44 | 244 | Okay, yeah, 4,000 works fine on my iPad. What's the range I'm going to be able to do? Like |
| M8 | 2026-11-26 07:45 | 250 | Okay, one question, is the GIF being fully updated for today's playtest? |
| M9 | 2026-11-26 08:57 | 279 | Okay, the iPad's playing it absolutely no sweat at all. Do you want to make an absolutely  |
| M10 | 2026-11-26 09:08 | 288 | Okay, shall we ask ChatGPT for some help with this? Because it made some really nice compo |
| M11 | 2026-11-26 10:24 | 301 | Okay, nice one, thanks. Did you do a version of the game specially for the Radeon last nig |
| M12 | 2026-11-26 10:25 | 314 | I'd like to do the storm really on the game. Does that mean we bring a lot of things up in |
| M13 | 2026-11-26 10:25 | 324 | I guess that's the beauty of storms, there's lots of different types, isn't there? |
| M14 | 2026-11-26 10:26 | 335 | See what you can do. I'm looking forward to seeing what the Radiant maxed out settings wil |
| M15 | 2026-11-26 10:29 | 342 | Yeah, I think some of the storms should be so big, there should be massive waves that actu |
| M16 | 2026-11-26 10:46 | 373 | Ooh, that's better than I expected. Still think you can still work on that though. Don't w |
| M17 | 2026-11-26 10:47 | 383 | Also, I can't move around the sea, I can't zoom around or anything. It also needs to be in |
| M18 | 2026-11-26 10:52 | 411 | Okay, your Radeon one runs absolutely perfectly on my iPad. Worth building one with a benc |
| M19 | 2026-11-26 10:53 | 416 | I mean, what does that mean now we've got loads of graphical headroom for the Radeon? I me |
| M20 | 2026-11-26 10:55 | 420 | Especially if we centre it around these little islands, that would be absolutely mental, w |
| M21 | 2026-11-26 10:56 | 425 | Maybe we can ask ChatGPT for some filming things, but I think I've got the angles are pret |
| M22 | 2026-11-26 11:06 | 442 | Okay, do we need some hero pictures to work to? Would that be helpful? |
| M23 | 2026-11-26 13:16 | 471 | Hey there, how's it going? Any updates on the work? |
| M24 | 2026-11-26 13:18 | 479 | Okay, can you send over what we've done with the waves and stuff? I thought we were finish |
| M25 | 2026-11-26 13:25 | 486 | SEA BENCH (Living Islands sea prototype) renderer: Apple GPU WebGL2 GPU timer: not availab |
| M26 | 2026-11-26 13:29 | 494 | Okay, we think we've made the GIF too hard now. I mean, there's no... the robot should be  |
| M27 | 2026-11-26 13:38 | 500 | Okay, I was just playing the one with the bell and stuff. Maybe what we should do is try a |
| M28 | 2026-11-26 13:39 | 507 | I'm going to send over that other link one so we can send it to ChatGPT so it can sharpen  |
| M29 | 2026-11-26 14:00 | 554 | @"/root/.claude/uploads/fdb99453-405c-5d2e-981d-011c52aa5323/a16d0228-The_Gift_Opening_Sea |
| M30 | 2026-11-26 14:06 | 605 | No, I don't think it should be a permanent whirlpool. It should just appear every so often |
| M31 | 2026-11-26 14:07 | 623 | Okay, so what's running in the background now? |
| M32 | 2026-11-26 14:08 | 658 | Yeah, and also the game with the bell, because we've got lots of things to fire at it, but |
| M33 | 2026-11-26 14:14 | 668 | Okay, and one question. Do you want to do a full review on the graphics? What could be imp |
| M34 | 2026-11-26 14:16 | 678 | And shouldn't we be loading like full mass graphics quality like models into the sea of ev |
| M35 | 2026-11-26 14:26 | 688 | Okay, one question. We haven't used the hardware much today. Do you want to send a questio |
| M36 | 2026-11-27 08:02 | 750 | @"/root/.claude/uploads/fdb99453-405c-5d2e-981d-011c52aa5323/3ad9fa07-HW14_RESULT.zip" |
| M37 | 2026-11-27 08:40 | 779 | That was useful |
| M38 | 2026-11-27 10:03 | 784 | @"/root/.claude/uploads/fdb99453-405c-5d2e-981d-011c52aa5323/c03b2d1b-HW14_ADDON.zip" |
| M39 | 2026-11-27 10:06 | 796 | Okay, how far are we off from launching the demo of this game, do you think? Or didn't we  |
| M40 | 2026-11-27 10:08 | 804 | Let's map out how we get there |
| M41 | 2026-11-27 11:04 | 826 | SEA BENCH (Living Islands sea prototype) renderer: ANGLE (AMD, ANGLE Metal Renderer: AMD R |
| M42 | 2026-11-27 17:49 | 845 | Hi |
| M43 | 2026-11-27 18:06 | 904 | Wow, I'm so impressed with that. One question, where did you get all your ideas from? This |
| M44 | 2026-11-27 18:07 | 910 | Okay, well, so you can actually trace back the heritage of the ideas then. Brought to life |
| M45 | 2026-11-27 18:08 | 922 | Because the beautiful thing is they all kind of fit within the rhythm of life. Just as the |
| M46 | 2026-11-27 18:14 | 931 | I guess this is the beauty though, is if everything has a timing, it will look like they'r |
| M47 | 2026-11-27 18:15 | 960 | Okay, is this a great time to send an order into my hardware? I mean, see how it deals wit |
| M48 | 2026-11-27 18:33 | 1040 | Your thorts on it did it meat the vision |
| M49 | 2026-11-27 18:35 | 1069 | How can our harwere help amd llms and gbt |
| M50 | 2026-11-27 18:36 | 1078 | Im thinking detales u can build |
| M51 | 2026-11-27 18:37 | 1093 | I mean for idea can u remember what the hadwere can do |
| M52 | 2026-11-27 18:38 | 1102 | For ideas amd stuff |
| M53 | 2026-11-27 18:38 | 1115 | Im thinking we should do the same with the intro |
| M54 | 2026-11-27 18:41 | 1144 | Use git hub for it plz |
| M55 | 2026-11-28 08:55 | 1206 | Okay, that was pretty cool. Just enjoyed watching that. |
| M56 | 2026-11-28 09:00 | 1221 | Okay, one sidetrack. Is there currently some bits on the internet that allows you to play  |
| M57 | 2026-11-28 09:39 | 1241 | Okay, cool. Have you got yourself a plan for today with the games that we're working on? |
| M58 | 2026-11-28 09:45 | 1260 | Okay, one thing I noticed, the robots look cool on the video, but they're not the actual r |
| M59 | 2026-11-28 09:45 | 1277 | Okay, maybe there's just going to be more robots. You get to meet them further on in the g |
| M60 | 2026-11-28 11:04 | 1421 | (summary of earlier messages: S2) |
| M61 | 2026-11-28 11:24 | 1470 | Okay, great. What's your thoughts on working on another game alongside this, the Baguettes |
| M62 | 2026-11-28 12:16 | 1547 | What's your thoughts on sending an order into our hardware and see how it deals with it? I |
| M63 | 2026-11-28 12:17 | 1561 | Okay, furthermore, let's experiment. Let's find a better new way to train LLMs cheaply and |
| M64 | 2026-11-28 12:18 | 1573 | Yes, write the check |
| M65 | 2026-11-28 13:11 | 1614 | Yes, do the Baguettes driving fix |
| M66 | 2026-11-28 13:14 | 1630 | Hey there, how's it going? How long do you think that's ready? |
| M67 | 2026-11-28 13:14 | 1640 | Okay, let's be honest, how hard would it be to publish now on an app store and start makin |
| M68 | 2026-11-28 13:16 | 1650 | Okay, and we have enough to make an absolute epic trailer, don't we? I mean, what's the st |
| M69 | 2026-11-28 13:17 | 1662 | Okay, what's your thoughts? On showing somebody from a computer game shop in its current f |
| M70 | 2026-11-28 13:17 | 1670 | Okay, talking about we get some ballistics. |
| M71 | 2026-11-28 13:17 | 1679 | So it begets and ballistics. Beget and ballistics. A beget and ballistics. |
| M72 | 2026-11-28 14:08 | 1754 | I've got to say, if you don't have the drones on your side, it becomes very hard. I think  |
| M73 | 2026-11-28 14:10 | 1776 | And one crazy thing, there's no actual enemy that you're playing against, no main person d |
| M74 | 2026-11-28 14:11 | 1787 | Yes, do the enemy commander after the drones |
| M75 | 2026-11-28 14:38 | 1831 | Send me the link when it's ready |
| M76 | 2026-11-28 14:39 | 1842 | Okay, one question. How did everything go with the gift game? Did everything complete that |
| M77 | 2026-11-28 14:54 | 1851 | Okay, with the rival, did you actually use in-game footage? I mean, more that you used wou |
| M78 | 2026-11-28 17:30 | 1975 | Much better , gun is giving me drones |
| M79 | 2026-11-28 17:31 | 1989 | The buttons are mixed up |
| M80 | 2026-11-29 14:03 | 2134 | Can we have proper buttons Okay, the buttons all working, but let's have proper buttons so |
| M81 | 2026-11-29 14:58 | 2173 | (summary of earlier messages: S3) |
| M82 | 2026-11-29 17:17 | 2221 | Okay, we're getting really far with the gift. We got all that rubbish that lands up on the |
| M83 | 2026-11-30 16:35 | 2247 | Okay, one question. Do my best to keep it as broad as possible. You have a little bit of k |
| M84 | 2026-11-30 16:35 | 2260 | Okay, don't have to just agree with me. It's your vision of it. I've just done my best to  |
| M85 | 2026-11-30 17:36 | 2275 | Hey there, how's it going? I've got a friend coming over. Can you bring me up to GIF gamep |
| M86 | 2026-11-30 17:39 | 2293 | Okay. Did you come up with any ideas what we're going to be building out this rubbish? And |
| M87 | 2026-11-30 17:42 | 2303 | Okay, didn't we do this with the latest one? The full game? Well, I don't think you're loo |
| M88 | 2026-11-30 17:47 | 2354 | So we get loads of images from ChatGPT sent over. We'll have a look at GitHub. |
| M89 | 2026-11-30 17:49 | 2397 | Let's go through the frames. |
| M90 | 2026-11-30 18:06 | 2456 | Okay, one question. With this game you're building, the gift, how hard would it be to conn |
| M91 | 2026-11-30 18:46 | 2469 | Okay, well, how hard would it be to have a little bit that you're talking to and it record |
| M92 | 2026-11-30 18:49 | 2478 | Okay, Graham, you talked about so much stuff we haven't put in the game yet. We've got hug |
| M93 | 2026-11-30 18:50 | 2487 | And is it worth asking ChatGPT of all stuff that's been missed out that it's done as well? |
| M94 | 2026-11-30 19:07 | 2527 | @"/root/.claude/uploads/fdb99453-405c-5d2e-981d-011c52aa5323/b58c721b-The_Gift_Handover_Co |
| M95 | 2026-11-30 19:10 | 2560 | Great stuff. Okay, so let's say we've got to the end of this first level roughly. We've ha |
| M96 | 2026-11-30 19:11 | 2569 | Okay, don't you need to ask ChatGPT? We want to get the images right and the whole gamepla |
| M97 | 2026-12-01 09:17 | 2599 | 🪨 **Done. The order desk is in the chat, ready to paste into Claude Code.** A copy is also |
| M98 | 2026-12-01 09:18 | 2623 | Yeah, I think the ChatGPT zip crashed it. It was too big. It was too much work for it to d |
| M99 | 2026-12-01 13:40 | 2642 | @"/root/.claude/uploads/fdb99453-405c-5d2e-981d-011c52aa5323/e86c5da8-The_Gift_Handover_Co |
| M100 | 2026-12-01 13:42 | 2653 | https://chatgpt.com/s/m_6b0ecec225308191ab1767b107598761 |
| M101 | 2026-12-01 13:43 | 2671 | https://chatgpt.com/s/m_6b0ecec225308191ab1767b107598761 |
| M102 | 2026-12-01 17:34 | 2687 | I'm thinking we want an exact parts per structure, as in we find the parts that either get |
| M103 | 2026-12-01 17:43 | 2705 | Please write a TEST ORDER for PatchTown, my home AI town. It builds game parts with local  |
| M104 | 2026-12-01 19:17 | 2772 | Yes, make the harder version |
| M105 | 2026-12-02 10:06 | 2836 | 🪨 **Yes, the town can take this on, and it suits it well.** It's design work, which the lo |
| M106 | 2026-12-02 10:08 | 2848 | Okay, so you've got a rough idea. Maybe do you want to send it into the system to see wher |
| M107 | 2026-12-02 10:10 | 2864 | Okay, do you at least need to put some screenshots of where it's not working and what you' |
| M108 | 2026-12-02 10:11 | 2884 | Okay, I'm thinking we should lean on ChatGPT to make the images for us to work to. My hard |
| M109 | 2026-12-02 10:12 | 2901 | Yes, send me the sheets |
| M110 | 2026-12-02 10:15 | 2912 | Okay, what we have been doing last night, we were allowing the town to work autonomously,  |
| M111 | 2026-12-02 10:16 | 2924 | Okay, and what we were doing was making use of ChatGPT. So they come up with an idea, they |
| M112 | 2026-12-02 10:20 | 2974 | Okay, nice. So you've got it that you can ask for ChatGPT for images. The idea is the whol |
| M113 | 2026-12-02 10:21 | 3003 | Yes, build the contact sheet page |
| M114 | 2026-12-02 10:31 | 3101 | @"/root/.claude/uploads/fdb99453-405c-5d2e-981d-011c52aa5323/0ca2f78e-The_Gift_Creative_Di |
| M115 | 2026-12-02 10:35 | 3127 | I think the opening film should be made up of actual gameplay shots. I think we should rea |
| M116 | 2026-12-02 10:35 | 3129 | [Request interrupted by user] |
| M117 | 2026-12-02 17:12 | 3138 | @"/root/.claude/uploads/fdb99453-405c-5d2e-981d-011c52aa5323/222fd38e-The_Gift_01_of_06_Co |
| M118 | 2026-12-02 17:16 | 3233 | Okay, what's the implementation board for? Okay, I've got like 80% of my weekly uses left, |
| M119 | 2026-12-02 18:25 | 3344 | Okay, so did you build this all into the game? What's going on? |
| M120 | 2026-12-02 18:26 | 3354 | Okay, what do you think to these design ideas and how do we implement it into the game? Le |
| M121 | 2026-12-02 18:28 | 3364 | Okay, I thought it was all in that those 6 files that I sent you. So, we've got a request  |
| M122 | 2026-12-02 18:31 | 3376 | Okay, my point is, don't you have a request for some images or something from ChatGPT? Do  |
| M123 | 2026-12-02 18:56 | 3396 | @"/root/.claude/uploads/fdb99453-405c-5d2e-981d-011c52aa5323/82daf9b4-The_Gift_Final_07_of |
| M124 | 2026-12-02 18:58 | 3448 | Yes yes |
| M125 | 2026-12-02 19:06 | 3465 | Okay, how do we book in this evening's work so it runs till tomorrow? I mean, there's enou |
| M126 | 2026-12-02 19:08 | 3493 | Okay, do you need any more advice from ChatGPT before you carry on? I mean, do you want to |
| M127 | 2026-12-02 19:09 | 3502 | Okay, let me realise you understand what I'm saying. I'm not currently going to be using a |
| M128 | 2026-12-02 19:17 | 3600 | And what's the roadmap to Friday? I mean, I think we're not far off from an award-winning  |
| M129 | 2026-12-02 19:18 | 3609 | PROXY frame-time probe, not a GPU measurement Scene: Gift first day (high) Page: /islands_ |
| M130 | 2026-12-02 19:21 | 3624 | Okay, I think you should just build it as best you can, highest quality graphics as possib |
| M131 | 2026-12-02 19:35 | 3714 | My dad's got new iPad Pro he would love to see it maxed out |
| M132 | 2026-12-02 19:37 | 3726 | Add an Ultra option to the probe |
| M133 | 2026-12-02 19:50 | 3770 | PROXY frame-time probe, not a GPU measurement Scene: Gift first day (ultra) Page: /islands |
| M134 | 2026-12-02 19:51 | 3776 | Can be much more detailed then on a iPone pro new so let aime for that and a high end gpu |
| M135 | 2026-12-02 19:54 | 3787 | Im thinking up to 5090 |
| M136 | 2026-12-02 19:56 | 3798 | I can use one , my radion 7 is enough for me to max out at home |
| M137 | 2026-12-02 19:57 | 3807 | Let's keeep building have so much headroom |
| M138 | 2026-12-02 19:59 | 3852 | Keep building, I've got plenty of headroom |
| M139 | 2026-12-02 20:02 | 3889 | Will show how much seats L we can amd to every component let's build everything to mex gra |
| M140 | 2026-12-02 20:05 | 3908 | Keep me updated wit screen shots are u building everything chat gbt sent over |
| M141 | 2026-12-02 20:06 | 3922 | Keep going and send me screenshots |
| M142 | 2026-12-02 20:14 | 4022 | Keep going and send me screenshots |
| M143 | 2026-12-02 20:21 | 4199 | ANY ORDERS FIR THE HARDWARE HERE |
| M144 | 2026-12-02 20:22 | 4236 | Any quick work u need first |
| M145 | 2026-12-02 20:29 | 4352 | 53 sounds ace if it works |
| M146 | 2026-12-02 20:30 | 4358 | 53 peaces |
| M147 | 2026-12-02 20:31 | 4365 | That's fine should be some left over |
| M148 | 2026-12-02 20:33 | 4381 | Be good for the game and the grafics they may wash away agen |
| M149 | 2026-12-02 20:43 | 4461 | From PatchTown (CAIRN), for The Gift level 1 - "what the storm left". The town designed it |
| M150 | 2026-12-02 21:52 | 4738 | Are you still working |
| M151 | 2026-12-02 21:52 | 4772 | The robot looks good |
| M152 | 2026-12-02 21:53 | 4778 | What ells can you do tonight |
| M153 | 2026-12-02 21:55 | 4799 | Keep moving troght the night keep lodimg jobs as the arive |
| M154 | 2026-12-03 03:03 | 5248 | (summary of earlier messages: S4) |
| M155 | 2026-12-03 07:50 | 5438 | Okay, how did last night go? Are you still working? |
| M156 | 2026-12-03 07:51 | 5447 | Keep going and send me screenshots |
| M157 | 2026-12-03 07:52 | 5471 | Let's make the most of this |
| M158 | 2026-12-03 08:21 | 5520 | Okay, did you get everything you needed from ChatGPT, or is there any unanswered questions |
| M159 | 2026-12-03 08:22 | 5529 | Okay, they could have one eye, multiple eyes, two eyes. Do you want to call it a vacuum? Y |
| M160 | 2026-12-03 08:33 | 5572 | Okay, what about all the different robot designs that they sent you over and all the diffe |
| M161 | 2026-12-03 08:35 | 5596 | Yes do the robot sheet |
| M162 | 2026-12-03 08:36 | 5628 | Okay, one question. Why is the one with the Archimedes screw got like pedal boats on it? L |
| M163 | 2026-12-03 08:38 | 5641 | Yes drop the water robot, wire the spotter |
| M164 | 2026-12-03 09:13 | 5714 | Can you show me the list of the work that we're supposed to be doing and how far we've got |
| M165 | 2026-12-03 09:15 | 5731 | Okay, can you arrange it in a format that's dyslexic friendly again for me, please? |
| M166 | 2026-12-03 09:16 | 5752 | In this chat |
| M167 | 2026-12-03 09:25 | 5763 | One question, do you need to build these in their own little separate containers and test  |
| M168 | 2026-12-03 09:29 | 5772 | Yes, plug them in one at a time |
| M169 | 2026-12-03 09:32 | 5788 | Okay, you make the most of your hardware to get this through. There's so much stuff, all t |
| M170 | 2026-12-03 09:34 | 5800 | Send that over to test the radion |
| M171 | 2026-12-03 09:37 | 5827 | RADEON-BENCH v1 / ANGLE (AMD, ANGLE Metal Renderer: AMD Radeon VII, Unspecified Version) / |
| M172 | 2026-12-03 09:39 | 5840 | Okay, send me the one for the iPad. |
| M173 | 2026-12-03 09:40 | 5846 | PROXY frame-time probe, not a GPU measurement Scene: Gift first day (low) Page: /islands_l |
| M174 | 2026-12-03 09:40 | 5852 | Okay, it's not a problem for when it's loading up. I think it just stalls when it's waitin |
| M175 | 2026-12-03 09:41 | 5865 | Hey, how are we getting on with like the robots picking stuff up and moving and building a |
| M176 | 2026-12-03 09:42 | 5877 | Okay, don't expect me to play the game till I see it happening. You need to show me the pa |
| M177 | 2026-12-03 09:56 | 5983 | Okay, one question. Is it worth you playing through the game as well? Maybe bring some ide |
| M178 | 2026-12-03 09:57 | 5992 | Okay, if you find it difficult to work out what's going on, it's going to be 10 times hard |
| M179 | 2026-12-03 10:15 | 6092 | Oh, what? I think over fixating on something that's not really a problem. I don't see it.  |
| M180 | 2026-12-03 10:18 | 6105 | Okay, this might make it easier for us. So we've got this island that we've built. We've p |
| M181 | 2026-12-03 11:12 | 6253 | Okay, nice. I like what we've done with the Pathfinder and stuff. But maybe I don't like t |
| M182 | 2026-12-03 11:33 | 6336 | What question are you making the most of your orchestration and other modes on this projec |
| M183 | 2026-12-03 11:34 | 6345 | That's fine. Okay, shall I simplify the task? I'm kind of expecting to see these new robot |
| M184 | 2026-12-03 11:35 | 6362 | yeah, they can either build with it or they can sell it. And they can sell deliveries to t |
| M185 | 2026-12-03 11:36 | 6371 | That's it, and you build. Yeah, perfect. Sounds like we've got a pretty clear objective fo |
| M186 | 2026-12-03 11:39 | 6386 | I mean, for instance, we've got a broken down lighthouse at the moment. And there's like a |
| M187 | 2026-12-03 12:36 | 6466 | Okay, how is everything going? |
| M188 | 2026-12-03 12:37 | 6477 | I guess is the thing. I mean, do we have all the robots to clear everything at the moment? |
| M189 | 2026-12-03 12:38 | 6506 | Okay, have you looked through everything, well, rather than just condensing it quickly? Be |
