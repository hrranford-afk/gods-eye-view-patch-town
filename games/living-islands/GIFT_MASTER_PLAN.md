# The Gift: master plan (one page that ties it together)

Written 3 Dec 2026 by CAIRN. Plain words, short lines. When a doc here disagrees with this page, this page is newer; fix the other doc.

## 1. The idea in one line
A small island. Old worn robots help you turn washed-up junk into a place worth caring for.

## 2. The rules that never bend
1. Nothing happens by magic. Every move has a visible cause.
2. Every piece is accounted for. None appears. None vanishes.
3. Money is in-game only. No real brands.
4. The player always sees one clear next goal.
5. Quality can be turned down. Build everything to the top first.

## 3. The loop (this is the first level)
1. CLEAR: robots work together and clear the shore.
2. CARRY: they carry each piece to the sorting yard.
3. SORT: heaps by kind (planks, rope, glass, metal).
4. DECIDE: build with it, sell it to the parcel boat, or keep it.
5. The more you do with it, the more it is worth.
6. PROJECTS: broken things (the lighthouse first) with a checklist of parts.
7. ROUTES after that: plant trees, mine, look after wildlife.

## 4. Where every piece fits
| Step | Piece | Folder or file | Status (3 Dec) |
|---|---|---|---|
| Survey | Drones (old-world artifacts, survey only, never weapons), commander map, fog of war | drones/, drones_map.js, menu.js (&drones=1) | built on branch g-drones, merge pending |
| Survey | Paths ledger (routes) | paths/ | built, tested, in menu |
| Survey | Soil ledger | soil/ | built, not in page |
| Clear | Clearing crew, tracked junk pieces | crew.js (builder running) | building |
| Clear | Robots: family collector (arm), roller (no arm) | camp_start.js | live |
| Clear | Lookout robot | spotter.js | live behind a flag |
| Carry | One plank, measured grip, low pose, boat hoist | custody/, custody_bridge.js, custody_arm.js | live behind flags |
| Carry | Two robots carry together | team/ | built standalone |
| Sort | Heaps, wrack ledger | wrack/, parcel/, rubble/ | built standalone |
| Storm | First storm, 53 pieces | storm.js (&storm53=1) | live behind a flag |
| Decide | What to build, next goal | menu.js (&menu=1) | live behind a flag |
| Decide | Sell to the parcel boat | market/ | built standalone, no screen |
| Decide | Refining recipes | buildpack/, orders/ORDER_2 | cards built, not wired |
| Project | Lighthouse and its lamp ladder | light_range.js, LIGHTHOUSE_BUILD.md (&light=1) | audit needed |
| Route | Plant trees | grow/, soil/ | built standalone |
| Route | Wildlife | animals.js, ECOSYSTEM.md | on paper |
| Route | Mining | nothing | not started |
| Story | Letters and notes | story/, story_glue.js (&story=1) | 42 of 260 events shown |
| Look | Graphics menu, polish | graphics_*.js, polish*.js | live behind flags |
| Look | Max-detail models | assets/*_max.glb | built, not wired |
| Door | Title, how to play, settings, credits | frontdoor/ | prototype, words wanted |
| Proof | Sound check, speed probe, Radeon bench | soundcheck/, probe/, gpubench/ | live in the Lab |
| Supply | Spare-parts supply panel so robots can be fixed | (none yet) | added from ledger: asked M26, not started |
| Sea | The boat to zip around, parcel boat, selling | parcel/, market/ | added from ledger: standalone only |
| Weather | Storm types and damage | storm.js | added from ledger: see IDEAS_LEDGER themes 6 |
| Robots | Upgrades, parts, one or many eyes, first-robot question | polish_robots.js | added from ledger: eyes depend on the robot (owner, 3 Dec); order rails still to be updated |
| Sound | Sound and island clock | soundcheck/ | added from ledger: not wired |
| End of level 1 | Blowhole and 4 to 5 island outcomes | orders/ORDER_1 | added from ledger: paper only |
| Look | Graphics promise: highest quality, player can turn it down, up to a 5090 | tiers.js, ultra.js | added from ledger: conflicts with iPad budget (C9) |
| Film | Opening film from real gameplay, arrival by boat | capture/ | added from ledger: clips only |
| Pictures | ChatGPT picture loop: no picture, no build | asks/ | added from ledger |
| Town | Plug in new hardware, Claude API, voice recorder, music island | research/ | added from ledger: not started |
| World | Chart, land buying, trees and farming first then holiday homes | gift/parcels.py | added from ledger: paper only |
| Process | Plug in one at a time, hand-gather, playtest rules | IMPLEMENTATION_BOARD | added from ledger: see IDEAS_LEDGER |

## 5. How long it plays (to be confirmed with ChatGPT's timeline)
- After about 2 hours: shore cleared, first builds, first sale, first project started.
- After about 5 hours: several builds, a lit lighthouse, one route chosen.
- After about 10 hours: a place worth caring for, storms survived, a second route open.
Open problem: the story clock runs in game days up to day 842, but a game hour is about 6 minutes of play. 10 hours of play is only about 4 game days. This must be fixed before the Great Wash can ever happen.

## 6. How we know a piece is finished
1. A pure test and a broken-copy test (all caught).
2. A flag, so the default game is untouched (a hash proves it).
3. A browser test in software GL.
4. A clip you can watch.
5. Your eyes on the iPad. Nothing counts as "looks right" until then.

## 7. Where to look
- Work list: the numbered list in chat.
- Town orders: orders/ (T-01 to T-07 and three design orders).
- Every flag and its link: the Lab page (living-islands-lab).

## The water robot STAYS (owner's correction, 3 Dec)
Earlier note here said it was retired. That was a misreading. The owner wants the water (pontoon) robot kept, but its drive must be ARCHIMEDES SCREWS (atlas Sheet 02, no. 6: dual screws, land, mud, marsh and shallow water, about 1.0 m/s, 350 kg) and NOT paddle wheels on the sides ("pedal boat" look). Work: change the model and its clip from paddle_spin to a screw spin, re-allow the plan in the default camp choice, keep the water rules (shallow water, not on cliffs, beached on land), re-run the robot-world tests. The pontoon floats and the screws are the drive. Atlas Sheet 06 pattern 4 (amphibious handoff) stays valid.

## Owner decisions, 4 December 2026

1. **Handling first.** One goal until it passes the owner's eye on the iPad: in the plain link (`?game=gift&level=1`) every piece is visibly held by something from tide line to heap to build. Order: arms and claws on by default; camera shows single-robot handling; the long timber goes on a log cart (each robot lifts one end on with its arm, strap, one tows); stacking you can see, badly at first; hand-over to the player. Parked meanwhile: more dressing, drones, market, trees.
2. **Storms come in two sizes, in this order.**
   - **Small storms first.** About eight heaps, about 35 pieces, no wreck. This is where the player and the robots learn to handle, cart and stack.
   - **The big storm (the Great Wash) is midway through the game**, once the player is past the small storms and has learned the tools. Thousands of counted parts covering a good part of the island, the wreck, the whirlpool. It is the next chapter, not the opening.
   - Mismatch to resolve in code and notes, not yet changed: `storm.js` has 24 heaps (`NHEAP`), `&storm53=1` gives 53 pieces, `GIFT_STORM.md` describes the first storm as the Great Wash.
3. **One plank's journey.** After handling: one blue-painted plank the player can follow by eye from the tide line into the claws, onto its own heap slot, and into the jetty deck where it can still be picked out. Each piece keeps its id and a where-from note through the heap and into the build. No new tide friction; random-action scores are not play evidence.
4. **Looking before telling.** Nothing is called good until CAIRN has looked at a real-time capture from the player's seat (`tests/player-view.mjs`, plain link). Merged is not applied: finished work is turned on in the plain link. Every link is fetched from its real address before it is sent.
5. **Robot playtester** ordered for town hardware: `ORDER_ROBOT_PLAYTESTER.md`. Filed, not yet delivered.

## Owner's playtest findings, evening of 4 December 2026 (iPad and PC)

Queue, in order, after or beside the handling work. None is started unless marked.

1. **Clock stuck.** The time of day sat at about 2 o'clock for the whole day. Find the cause first: if the clock does not run, the boat never comes, which may be the same fault as item 2.
2. **No way to know when the boat comes.** It gates the next robot. Show the time it is due and the time now in the goal line, show the boat approaching, and offer "Rest until the boat".
3. **Robot drove under the sea** (iPad, going to the Skerry). The movers have no water rule. Water deeper than a robot's wheels is a wall, in the same shared footprint list as buildings.
4. **Crossing water is earned.** One screw barge cannot carry a robot: it would sink. Two barges lashed side by side make a raft that can. The robot drives up a ramp, is strapped down, and is carried over. Getting the second barge is a step the player progresses to.
5. **Battery ran out on the rock.** A robot drawn with solar panels stopped dead mid-job. Rule: a robot with panels that runs low stops where it is safe, charges in the sun, and carries on; the job just takes longer. Never a dead end. Today only a robot with the bought solar kit charges (`camp_start.js` `SOLAR`), while the models show panels regardless: make what is drawn and what is true agree.
6. **Going to the Skerry on a PC is too hard.** CAIRN to play it with mouse and keys from the player's seat before changing anything.
7. **The road is given away finished.** Keep a short built piece from the yard to the first lantern as the sample; the rest is stakes and string; laying it (dig, gravel, roll, edge stones, lantern post) is a robot job; lanterns light only on built stretches; the player extends the network. Same test for all dressing: there from the start, or earned.
8. **No wildlife in the game.** `animals.js` (seals, gannets, puffins, kelp, fish shoals) exists behind `&life=1` but was built for the plain world view. Try it in level one, look, and turn it on if it holds. Bigger wildlife work stays tied to play (the hide brings birds; a cleaned shore brings seals).
9. **Trees look samey.** Later; looks only.
10. **Robots that join together.** A land robot locked onto the barge deck is one bigger machine. Follows item 4.

### Before building any job: walk the whole loop on paper

The battery and the boat faults are the same kind: a job was built without asking what happens around it. Each job card now answers these before any code:

1. How does the player know it has started, and what to do next?
2. What does it need (energy, parts, tide, daylight, a boat) and where does each come from?
3. What happens when one of those runs out half-way? There must be a visible, honest way through that only costs time.
4. How long does the player wait, and what tells them how long?
5. What does it look like from the player's seat, on an iPad and on a PC?
6. Which finished things does it use that are still switched off?

## Owner decision, 4 December 2026, evening: how building works

Harry's words (voice, my reading): make building easier. The player has an
idea where it goes. Some things must be in certain places. Then the player
assigns robots on the team to the job. They do as much as they can with what
is provided.

The loop:

1. The player picks what to build and taps where. Some builds only fit
   certain ground (a jetty needs the shore, a cistern needs flat ground).
   Ground that will not do shows plainly as not allowed.
2. Stakes and a string outline mark the site. Nothing appears by magic.
3. The player assigns robots from the team to the site.
4. Those robots fetch from the heaps and fit pieces one at a time, each
   piece held all the way.
5. When stock runs out they stop, the build stays part made, and the site
   shows what is still missing (for example "2 planks short").
6. When more stock arrives they carry on without being told again.

Not yet built. Needs a walk-the-loop card before any builder starts.

Added 4 December, later: placing. Builds tied to the land (jetty, cistern)
snap to ground that suits them and face themselves. Free builds (hide,
stores, road) can be moved and turned by the player. Every build is fed by
a supply chain of stations (tide line, sorting, heap, workshop, site), and
at every station the piece is held by something.

Owner decisions, 4 December, 19:00:
- Physics: real physics is welcome where there is speed to spare and the
  game stays playable. It matters most zoomed right in. A slow iPad is
  acceptable. Counted rules stay as the base so no piece is lost.
- Learning: robots learn later in the game, not at the start.
- Solar: every robot has solar. Some panels start broken and need fixing.
  Solar can be upgraded. A robot low on charge stops and charges.
- Wider island: farming and tree planting by robots, trees grow and are
  cut for timber. Wanted. Comes after the handling chain.

## Owner decision, 5 December, 08:20: the camp gets bigger

Harry chose a bigger camp over smaller robots. Lanes of about 4 m between stores, sheds and pads, so the widest robot (the crab, 2.9 m across) passes with room. When the lanes are real, true footprints (`&mover=1`) become the default and robots no longer pass through sheds or each other.

Also: credits are being spent too fast. One builder at a time. Each job goes to the cheapest model that can do it: Haiku for look-ups, Sonnet for test-backed work and checking, the strongest model only where the result is judged by eye.

## Owner decisions, 5 December, 10:00

1. **One shared robot shed, bays side by side** (small and wide) under one roof, open front, charging box on the back wall, pad on the ground, a colour stripe per robot. Solar on the shed roof; one panel starts patched and broken. Reference: Harry's ChatGPT sheet "Front view / From the yard".
2. **The roller gets a telescopic head.** It rises, drops and turns on a long neck without the body moving, like the arm does. Exaggerated, funny and cute. It is also the robot's eyes: it looks at a piece before it grips it, looks along the way before it sets off, and looks at where the player tapped. Counted rule stays the base; the head is how the player sees the robot notice things.

## Owner direction, 5 December, 10:50: job roles and three routes (draft, to be confirmed)

Harry's idea: promote robots into real job roles so they start making decisions, start builds, and ask for jobs when they have none. This is how the player comes to enjoy the automation.

Roles (CAIRN's draft): Hauler (carries, the starting role), Builder (fetches and fits pieces on a marked site), Mechanic (mends other robots and fits upgrade parts; one robot holds the tools), Grower (plants, waters, harvests), Foreman (late game: picks the next job itself from what the island is short of). A robot earns a role by doing the work; the player promotes it. An idle robot asks for a job: head up, looks at the player.

Three routes after the first build, all on the same handling loop: (1) Farmland and food; (2) Intensive clean-up to bring the wildlife back; (3) Infrastructure: more electricity, more water.

Where upgrades stand today: two kits exist (bigger battery, solar panel) and the PLAYER fits them by hand at the post. No robot mends or upgrades another robot yet.

## Owner decision, 5 December, 11:15: the parts list (a side panel)

Harry: too much of the game is looking for things. There must be a list of every part on the island, so the player knows what is there and never has to guess.

1. A slim panel on the side that slides in and out. One row per part (or per kind, with a count): washed-up pieces, crates, kits, deliveries.
2. Each row shows its state in a word: not found yet, found, being carried (by whom), on a heap, fitted in a build, on the boat, delivered.
3. Tap a FOUND part: the camera goes to it and it is ringed.
4. Tap a part NOT YET FOUND: a small clue ("north beach, near the wreck"), and the camera turns that way without showing the exact spot.
5. Deliveries are rows too: ordered, on the boat, landed at the jetty, opened.
6. The list reads from the same piece count the robots use (the ledger). It can never show a piece that does not exist, or miss one that does.
7. Must work one-handed on an upright iPad: big rows, opens with one tap, never covers the bottom hint line.

Added 11:20: the parts list has TWO tabs. (1) **Key parts**: the few things needed to progress (battery, crate, kits, deliveries, the next build's missing pieces). Short, always first. (2) **Washed up**: the shipwreck pieces, grouped by kind with counts. The player never scrolls through wood to find the battery. Build order: plain working skeleton first (Harry tries it on the iPad), style after, with ChatGPT.

Later in the game: **scout drones** find parts for the player (an unfound row can be given to a drone to locate), and can then fetch a found part when it is needed. The drones can already carry a little; this extends them.

## Owner decision, 5 December, 12:20: heads and eyes follow nature

Harry on the first telescopic head (a straight pole with a camera lens): keep the idea, wrong robot and wrong face.
1. **Roller:** its ORIGINAL head and eyes come back untouched (no lens, no camera box). The neck is arm-like, a small cousin of the loading boom: swivel base, a lean joint, a telescopic section, a wrist. It can crane forward and look right down at the floor, and fold away small. Mounted where the original head sat.
2. **Crab:** gets TWO of the straight pop-up stalks, each with a small round eye on top, like crab or slug eye stalks. They pop up as needed and move about, each on its own.
3. Rule for all robots: heads and eyes mimic nature a little. The robot's animal decides how it looks around.

Added 12:20: **every robot has eyes as standard** (fixed, on the body or original head). The telescopic and moving parts (roller's arm-like neck, crab's two eye stalks) are **optional upgrade parts**: ordered from the catalogue, delivered by boat, fitted like the battery and solar kits (by the player now, by the Mechanic robot later). A robot without the upgrade still looks at things by turning its eyes or body a little; with it, it can peer, crane and pop up.

Added 12:25: **robots are modular.** Each robot has a few MOUNTS (sockets) of a named size. Any part of that size fits any mount: an eye stalk, an arm-like neck, a lamp, a tool arm, a small solar panel. The crab has two top mounts: the player may fit two eye stalks, or one stalk and one lamp, or anything else that fits. Nothing is bespoke to one robot. The grip tools (grapple, pinch, suction, magnet) already mount this way in the grip model; heads, eyes and solar join the same scheme. Fitting is a visible, physical action. This is a main source of fun: the player dresses and equips each robot their own way.

Added 12:30: **two mount sizes at the start** (small and large, matching the two shed bays). Bigger sizes arrive later with bigger robots.

## Owner direction, 5 December, 14:55: paths by fitted parts, the barge as a crew robot, a jobs board (draft)

1. **Camera head stays as an optional part**, never the default, and it gets a small eyeball that moves about. Original eyes are standard.
2. **Heads fold away.** Any neck, stalk or pole is folded by default, pops up only when needed, and never under a roof (seen on the owner's iPad: the pole stood through the shed's solar roof).
3. **Paths are laid by parts fitted to robots**, not by a special path robot. Proposed parts (CAIRN's proposal, not built): hopper (large mount, carries stone), spreader chute (small mount), rake or blade (small mount). The roller's own drum packs the stone. The tested path rules in `paths/` (route, clear, reserve, spread, compact, open) are the logic; the physical layer is the missing half.
4. **Stone in two stages** (proposal): early, small stones and shingle picked from the beach, with a cap so the shore is not stripped; later, a crusher at camp fed with big rocks, needing power. "The things to feed the bits" (owner's words): feeders that load the hopper.
5. **The screw barge is one of the crew.** It is a little robot in its own right, with eyes and mounts like the others, and it takes jobs. Its land screws suit soft ground, mud and shingle, so it can carry stone where wheels bog down.
6. **Jobs board.** Jobs are posted by name (owner's example: "highway maintenance"). Robots apply if they want to, or if they have the parts for it. This joins the job roles note of 10:50.

## Owner decision, 5 December, 15:05: paths next, attachments for road work and gardening

1. **Paths come next**, before the bigger camp. Goal: the mechanism by which robots start making their own paths.
2. **Stuck spots.** Some places on the map stop a robot (soft ground, a gully, wet ground). At the start only the screw barge can cross them. The crew must build a small special crossing (for example a plank causeway or a short boardwalk) to let the others over.
3. **Two attachment sets to build**, fitted on the mounts (small and large):
   - Road work (proposal): hopper (large), spreader chute (small), rake or blade (small), tamper (small) for where the roller cannot reach, stake and string reel (small) for marking the line.
   - Gardening (proposal): seed drill (small), watering tank (large) with a spray bar (small), tiller (small), harvest basket (large), pruning snips (small).
4. Order of work: heads and mounts land first (the mount system is being built there), then the attachments on those mounts, then one short path laid for real, then a stuck spot with its crossing.

## Owner decision, 5 December, 15:10: a reason to reach the far end

There must be a reason to explore to the other end of the island, and that reason is what the paths are built for. Proposal (CAIRN's, to be chosen by the owner): the far end holds things the camp cannot do without and that are too heavy or too many to carry over rough ground: the big wreck with large parts (the second barge hull, a crusher drum), the only good hard rock for path stone, and a fresh-water spring. A robot can scout there on foot, but hauling home needs a path. The parts list shows these as key parts with clues.

## Owner decision, 5 December, 15:10: not every robot fits every part; a trailer fills the gap

Some robots cannot take some parts (wrong mount size, too heavy, would tip). Those robots tow a trailer instead: the part or the load rides on the trailer. The atlas already draws this: tow hitch and small trailer on sheet 04, and its compatibility table shows which frame takes which module. So the tow hitch is a part every robot can take, and the trailer is how a small robot joins heavy work (a hopper trailer, a water tank trailer).

## Owner direction, 5 December, 20:00: the first roads are team work, and some stages are all at once

Roles for the first road (CAIRN's proposal, owner said "nice"): crab surveys (stakes and string); collector carries the hopper, clears with the blade and lays with the spreader; roller loads with a scoop and rolls the strip flat; screw barge fetches stone over soft ground. Owner's addition: in some stages they must all work together at the same time, not one after another. Proposal for that: the road train. Once the line is marked, the collector lays while the roller rolls a few metres behind it, the barge keeps the pile topped up, and the crab moves the string ahead; nobody waits for a whole stage to finish. Also a few moments that truly need everyone at once (for example: easing the loaded trailer over the new causeway, or lifting the crusher into place). Owner feedback the same evening: loading stone with a claw was too slow and not believable; loading is by scoop.

## Owner decision, 6 December, 09:50: the first real road
- The robots suggest the line, shown as stakes and string. The owner approves it or drags it.
- The first road is short: camp to the jetty.
- A team of three lays it: one loads with the scoop, one carries and spreads, the roller rolls.
- This is in the real game, not a demo. Stone is a real shore material, counted by the kilogram.
- Also noted: the owner's larger subscription ends on 10 December. From then, building is meant to come mostly from the town's own hardware (Qwen 4), taking small tested orders from this branch. See ORDER_QWEN_LADDER.md.

## Owner decisions, 6 December, 10:05: check both ends; laser tools come later
- Jetty fitting: the gap check with the feeler blade is done TWICE, once at each end of the plank, so the plank is proved straight and level before the bolts go tight. One check is not enough.
- Later tools, as fitted parts (not magic): a laser level, which replaces the feeler and string for checking level; and a laser projector, which throws a 3D light outline of what the building will look like, in place, before anything is built.
- How they fit the rest: stakes and string come first; the laser projector is the later upgrade of the same job, for roads and buildings alike. Owner, 6 Dec 10:10: keep the lasers simple, no power needed. They are still parts a robot carries and fits.

## Owner decisions, 6 December, 10:15: a reef at the far end; gardening comes right after the road
- Coral reef: YES, as the reason to explore the far end. A broken reef out there, worth mending. The crew sets frames on the sea bed; the growing is the sea's work. (Details are CAIRN's proposal: a healthy reef calms the waves and brings fish and shells; careless stone dumping or mud from road works harms it.)
- Gardening is the next job after the first real road, ahead of the jetty tidy-up. Robots plant flowers, grow food, and tend small plots.
- The drawings already exist in atlas/pack_5dec/Drawings: 13-Tiller, 13-Crate, 14-Five-steps (mark row, till, sow, connect hose, water), 14-Watering, 02-Water-trailer. GUIDE.txt sections 13 and 14 give the checks: an empty tank stops the flow; save and reload after sowing must not duplicate seed.
- Crops (CAIRN's proposal, owner to confirm): corn, beans and squash grown together in one plot; potatoes; herbs; and flowers, which bring the bees that the food crops need.

## Owner verdict, 6 December, 13:20: the first real road is a "level 1 road"
- Owner saw the builder's pictures of the first real road (dark compacted strip, stakes and string, three robots) and said it looks ace and could stand as a LEVEL 1 road.
- So: keep this look as the first, rough tier (beach stone, rolled). Better roads come later as upgrades (crushed stone, edging, then harder surfaces), each a step up, not a redo.
- Still to tidy on level 1 (CAIRN's notes, not the owner's): the strip's edge is jagged; the hint line still says "Pick up the plank on the beach" during the road.

## Owner idea, 6 December, 14:35: glass roads from bottles (draft)
- Level 1 is meant to look rough; the owner agrees with that.
- A second material thread: roads made from glass bottles washed up on the shore. Glass is already one of the four supplies (Planks, Rope, Glass, Metal).
- Three ways, each a different tier (CAIRN's reading, for the owner to change):
  1. Whole bottles stood neck-down in a bed of sand, like a bottle wall laid flat. Slow, pretty, weak under wheels. A garden path, not a road.
  2. Crushed glass as pebbles (cullet): bottles go through the crusher and are laid and rolled like beach stone. Sharp until tumbled; needs a tumbling step.
  3. Crushed glass set in epoxy or resin: a hard bright surface. Needs a resin supply. That sits with level 5's binder question.
- Needs: a bottle collection job, a sorting step by colour, the crusher (level 2), and a resin source for way 3.

## Owner direction, 6 December, 15:00: buildings from set sizes; bottle colours (draft)
- Bottles come in different colours: a coloured (rainbow) road or panel is possible, so colour sorting is a real step and a reason to specialise.
- The owner wants the whole thing to WORK TOGETHER as something visible and playable, not separate demos.
- Robots must design and build buildings. They need a small family of standard sizes (board, post, beam, sheet, block), the way real building uses set sizes, made at camp or scavenged from the sea.
- ChatGPT is asked to act as architect: pencil first, set sizes first, then five buildings made only from them (shed, workshop bay, store, house, tower), a six-step build order, and a bottle-glass panel. See asks/CHATGPT_BRIEF_BUILDINGS_6DEC.txt.

## Building workshop pack received, 6 December, 15:40
- Stored at atlas/pack_6dec_buildings: 20 pencil plates, 00_START_HERE.md (the handover), Settings. Its References folder is not stored again (same pictures as atlas/pack_5dec and shots/road/real1).
- Layout grid 0.20 m. Set sizes on plate 01: jetty plank, front post, back post, solar roof (in game); crossbeam 2.20 x 0.14 x 0.14, infill sheet 1.40 x 0.60 x 0.04, footing block 0.40 x 0.40 x 0.20, through-bolt (proposed).
- First playable building job (plate 20): the workbench top. Two scaffold boards cut to 1.80 m, carried one at a time by the crab, seated across two battens, four screws. Offcuts and saw kerf counted. Reward: the bottle-glass panel job opens at the bench.
- Then: stone store, marsh hide (with an 18-base bottle panel), lookout, solar shed. Tool plates 10 to 19: ground probe, docking cradle, claw, driver, digging, winch, pile.
- Owner's rule, same day: every link must be played through from the plain link, by touch, before it is sent. Keep it fluid: no lesson or missing part may stand between the player and the thing being shown.

## How robots build buildings: what exists, what is missing (CAIRN, 6 December, 17:40, for the owner to confirm)
What already works and can be reused:
- Every piece has one id and one place (custody ledger). Claw grip and carry. Cart loading. Two robots carrying one long piece (crew team carry). Three robots on one job (road). One plank fitted and bolted in ordered steps (jetty fit). Parts on two mount sizes. Routes over drivable ground. Stakes and string.
What is missing:
1. A BUILD ENGINE: one general thing that reads a blueprint (pieces + ordered steps, each with what it needs: piece, tool, robot, support) and hands the steps out. Today the jetty plank and the road are each hard-wired one-offs.
2. MAKING PARTS: a saw station at camp that cuts stock to set sizes, counting offcuts and kerf. Stock racks for the set sizes.
3. MOVING: the trailer in the real game (it exists only in the rules), and a staging spot by the site where pieces wait in build order.
4. TOOLS: screw driver, winch for raising posts, temporary props and braces, and swapping tools at a cradle.
5. STANDING THINGS UP: posts are the first pieces that can fall. The rule "never remove a temporary support before the frame carries the load" needs to be real.
6. WHO DOES WHAT: the jobs board, so steps go to the robot that can do them, and others wait or help.
Order proposed, one new ability per building:
- Workbench top: adds the saw station and the screw driver; reuses the plank fit.
- Stone store: adds the build engine reading a blueprint, the trailer and staging.
- One-robot shed: adds posts, winch, props, bracing and a team lift for the roof.
- Shelter and lookout then need nothing new, only blueprints.

## Owner decision, 6 December, 18:30: the workbench top has three boards
- Three boards so the top covers the frame (1.800 x 0.675). Blueprint: atlas/blueprints/A_Workbench_top_3boards.json.
- CAIRN's default, not yet confirmed by the owner: it is built on a bare frame beside the old camp bench; the old top is not removed.

## Owner direction, 6 December, 19:00: the collector's wings and its own toolbox
- Owner played the first garden plot and enjoyed it.
- The collector's wing cases must open from the front, by the head, lifting like scissor doors.
- Its tools live inside, hidden under the wings. To change tool it opens its wings, reaches into its own toolbox, takes the tool, and closes up. No outside rack.
- CAIRN's note: this ritual should become how every robot keeps its tools, not only for gardening. To be confirmed.

## 7 Dec, owner on the wings (watched on the iPad)
"Really impressed. Love the detail that goes into getting the right tools." Not liked: how it makes the soil.
"It doesn't use the hoe or the rake properly." Later job: tilling with a real hoe stroke and a rake pass, soil visibly turned.

## 7 Dec 12:05, owner on the workbench (watched on the iPad)
"The rest of it is very, very good... the arms don't match up" (claws not holding the piece; builder g-bench-3 on it).
1. FOUNDATIONS: "How do those original bits get there? How's it stuck to the ground?" The frame (legs, rails, feet)
   must be BUILT too, from the ground up: set out, anchor each leg (ground screw / footing), legs, rails, braces, level check.
   Blueprint A starts at "frame already present"; a frame-and-foundation blueprint is needed (ChatGPT brief: asks/CHATGPT_BRIEF_BENCH_FRAME_7DEC.txt).
2. TOOLS: the tools belong under the crab's own shell (like the collector's wing toolbox), not on a rack at the site.
   The crab goes to the camp workbench on the other part of the island, collects the tools into its shell, then comes to build.

## 7 Dec 12:50, owner: the new bench is the CRAB WORKSHOP
"I do love this workshop design... this might be his little home place where he has all his other tools, and give him a
place to load up his shell and stuff when he wants to go and do other jobs, load up his trailer. Could be the crab workshop."
So: the bench the crab builds becomes its home base. Its tools live there; it loads its shell (and later its trailer) there
before any job, and comes back to unload. First build: tools still come from the camp bench (the new one does not exist yet);
at the end they move to the crab workshop. Later: a trailer spot beside it, shelves/hooks, a small roof.

## 7 Dec 13:15, owner: the crab's eyes and claws (queued after the crab workshop build)
Owner: "The crab's got multiple eyes now. Does that mean it can do 2 jobs at once? Or it follows multiple things? That'd be fun to watch."
Job, one builder, behind the bench flag first:
1. EYES: each eye stalk tracks its own target at each step (the screw going in, the level/probe, the collector bringing the next piece,
   a robot nearby). Smooth turning, never through the shell. Shows what the crab is paying attention to. Check first how the eyes are
   built (`&eyes=slot|round`, head/ and blender/), whether each stalk can turn on its own; survive setQuality('low').
2. CLAWS: the two front claws (now idle) hold the board steady on the bench while the arm drives the screws: real two-handed work.
   Measured: claw pads on the board within 2 cm while the arm screws; claws never pass through the bench or the board.
3. Later: the crab as spotter for other robots (watch the collector's load, stop a robot if something goes wrong).
Close-up camera moments so the eyes show on the iPad.

## 7 Dec 15:45, owner: the crab's power take-off comes out the REAR
- Like a farm tractor: the crab reverses into the dock, the rear output shaft meets the dock's shaft between angled guides, a sleeve locks them.
- Front claws and the arm stay free to work at the bench while it powers the tool.
- Must check: the rear output sits low, under the arm's post, with no clash; the crab must reverse in straight (the eyes watch behind it); feet lock while the drive runs.
- Overrides ChatGPT's "front-left output" in atlas/workshop/ChatGPT_Workshop_Power_Guide_7dec.pdf.

## 7 Dec 15:50, owner: big power belongs to the big, slow robots
- Crab keeps only a LITTLE rear PTO: drill, rope drum, small grinder.
- The heavy PTO is a later adaptation for the larger, slower robots (idea: a tortoise-like puller) and for a barge, which can carry or be the power unit for saw, air pump, oil pump, winch, and move heavy loads by water.
- Same coupling everywhere (guides, stop, locking sleeve) so any robot can dock to any workshop tool. Owner's idea; nothing measured yet.

## 7 Dec 17:15, owner: the saw needs real power
- The camp saw must be driven by a power take-off, not just spin. First: the crab reverses in and its little rear PTO drives a small saw by a guarded belt, slow feed. Later the big slow robot / barge drives the bigger saw.
- Owner also says the camp layout is squashed together (photos coming): spread the camp bench, saw, tools and site out properly.

## 7 Dec 17:45, owner: the film crew robot (cinematic watch mode)
- A small film-crew robot (physical, it has to fly/walk to its spot; no magic cameras) follows the job and picks the shots: wide establishing, over-the-shoulder, low angle on the saw, slow orbit at the finish.
- Robot-eye close-ups: cut to what a robot's eye sees (the crab's eye stalks on the screw, the collector bringing the board).
- Watch mode for background viewing: lean back, the crew directs itself, cuts timed to the work steps (and the owner's music).
- Detail props (Blender, job L6) load only when the camera is close; simple versions far away.
- 7 Dec 17:45 owner, addition: the film crew GROWS with progress (earned upgrades): first the robots' own onboard cameras (FPV from the little eyeballs), then a small ground camera robot, then flying drones, then an underwater drone for jetty/reef/barge work. Each is a real robot with a body, battery and spot it must travel to.
- 7 Dec 17:50 owner: the camera is ALREADY BUILT: the first telescopic head (straight pole + camera lens, 5 Dec, taken off the roller). It becomes a fit-on CAMERA PART on the mount scheme (head/mounts_model.js), fitted to another robot to make the first film-crew robot. It must LEARN good shots: scenery wides, close-ups on hands/tools, flyovers/orbits. Shot rules (subject in frame, rule of thirds, lead room, horizon level, no clipping into objects, hold long enough) scored per shot; the town's local vision model (Qwen eyes) rates the frames, so the crew improves over time.

## 7 Dec 20:45: P1 fixed lifting station = a LATER workshop upgrade
- ChatGPT rev 2 P1 (4 screw anchors 1.5 x 1.2 m, two rails, crab locks in, mast + vertical rope). CAIRN: drum driven by the crab's REAR PTO, so the drum sits at the back; deep anchors (0.9 m) take the rear uplift because the load hangs in front. Use: loading the trailer and barge at the crab workshop. Building sites use the movable A-frame winch + the crane arm upgrade instead.

## 7 Dec 21:20, owner: island plots OK
- atlas/island_plan.png accepted as the working plan. Finer placement within it is the town's choice. Builders use LI_PLAN.plot(name) instead of searching.

## 8 Dec 10:20, owner: watching it all fit together IS the game
- One joined-up island: every build uses what earlier builds made (shared stock ledger; prep shown at the workbench: cut, drill, pick stones from the bin/beach, load the collector/trailer, drive to site). No pre-laid kits.
- Full speed is the default experience; a fast-forward control is offered, never forced. Film crew cuts help long builds.
- Queued straight after stone store part 2.

## 8 Dec 10:25, owner: how the ropes get up (no ropes appearing)
- Every rope is visibly threaded. Now: the crane arm carries the rope end up and threads it over the A-frame head / snatch block.
- Upgrade (earned): a LINE LAUNCHER: fires a light messenger line with a soft weighted bag over the beam or pulley (arborist style), powered by compressed air from a receiver filled by the crab's PTO air pump. The messenger line then pulls the real rope through. A small grappling hook version for catching a beam or a far post. Misses are possible: re-fire. Beautiful to watch; film crew moment.
- Owner 10:20: choose the simplest physical way: within reach of claws/arm -> thread by hand; out of reach -> crane arm; high or far -> line launcher.

## Owner decision 8 Dec: every part has a history
- Every piece shows where it came from (e.g. "salvaged solar panel, washed up at the tide line; cut at the bench on day 1"). Nothing appears from nowhere.
- In developer previews this plays automatically. In the full game the player's job becomes getting the operation working (choosing, rigging, fixing), while the robots do the physical work.

## 9 Dec: THE METHOD is set in stone
orders/METHOD.md: every town job passes its strict check, then does at least 3 look-and-fix rounds (screenshots, "worst things I saw", fix, commit "Round N"), the way the Qwen4 games were made. QUEUE.md rule 5 points to it.
