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
