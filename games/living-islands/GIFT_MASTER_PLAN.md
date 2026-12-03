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
| Survey | Drones, commander map, fog of war | drones.js, menu.js (builder running) | building |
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
