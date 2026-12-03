# The plain build menu (&menu=1)

Owner: the game had no menu that showed what to build, and no clear next goal. The engines (paths, build cards, grow, soil) were standalone code that nothing player-facing showed. This is the first player-facing screen for them.

Rule for every screen here: very plain. Big text (18 px and up), short lines, one idea a line, a picture on every row, colour AND a mark for held or short (a tick or a cross), buttons 56 px high. The owner is dyslexic and has ADHD.

## Switch

- `islands_look.html?game=gift&menu=1`  turns it on. Nothing else changes: no flag, no new file is fetched, and the default look page stays hash 8d962c0c with 88,790 triangles (the page test checks it).
- Files: `menu.js` (all the logic, the CSS and the drawn icons), `tests/menu-test.js`, `tests/menu_mutants.py`, `tests/menu-page-test.js`.
- Hooks in other files (the only edits): `gift_day.js` has one clearly marked block at its end (`MENU HOOK`, 3 lines) that hands over the page's own card helpers, plus one line at the top of `buildCard` that gives the Build button to the menu. `islands_look.html` has one loader line, gated on `game=gift` and `menu=1`.
- `&physical=0`, `&easy`, `&dev=1` all still work. With the physical layer on, the jetty row is the dock (the opening), as in the game's own build card.

## What you see

1. **The Build button** (top right, once letter two is read) opens the menu. It is the game's own button.
2. **NOW tab.** The game's five builds (jetty, cottage, rain cistern, wildlife hide, kiosk). Each row: a drawn picture, a big name, a badge (READY green, NEED MORE red, CHOSEN, LATER), one line of what it does, what it needs as chips (green with a tick when held, red with a cross when short, `Planks 3 of 12`), and one line of why not. Ready rows come first, then the nearest to ready. A READY row has a Build button that opens the game's own confirm card. A red row's button is dim and says why when tapped.
3. **NEXT tab.** The four build cards in `buildpack/cards/` that the game cannot build yet. Greyed, marked NEXT, with the real needs and one line of what is missing (`Needs level 3. Not open yet.`, `Missing: glass pane. A tender order.`, `Short: 6 planks, 2 rope.`, `Parts held. No build job yet.`). No button. Nothing here can be built and nothing says it can.
4. **PATHS tab.** Three short lines on what a path is, a map of the yard (16 x 16 cells of 3 m, read from the island's own heights: green and sand are fine, blue with a cross is too wet, grey with a cross is too steep), the robot routes the game already wears (dotted brown when unworn, thick brown as the wear grows: from `camp_start.js` through `where_from.js`), and the **Mark a path** action.
5. **The NEXT GOAL chip**, always on screen (top left, under the day strip): one line saying the single next thing to do. Rules below.

Pictures: `buildpack/pictures/index.json` has no art yet (an empty list), so every picture is a simple drawn icon. When art arrives, the check in `menu-test.js` fails on purpose so the menu is changed to use it.

## Mark a path

Tap **Mark a path**, tap the start, tap the end. The menu checks the route with the paths planner (`paths/route.js`) first, and only then writes `survey` and `legalRoute` into the paths ledger (`paths/paths.js`). A dotted red line shows the route on the map, with A and B.

- The job stops at **routed**. The card says `Waiting for a robot.` and `No robot can do this yet.` Nothing is cleared, spread, packed or opened. No cell is finished, so there is no speed bonus. No rubble is moved (the ledger is made with no rubble sources: the game does not count rubble yet).
- Refusals are plain: `Too wet there. Pick another spot.`, `Animals live there. Pick another spot.`, `Too steep there. Pick another spot.`, `No safe way between them.`, `Too far. A path is up to 12 steps.`, `That spot is on a path already.` A refused mark leaves the ledger byte-identical.
- The survey witness the ledger asks for (`surveyorAtSite`) is the player's own two taps on the map. That is the one stretch of the ledger's rule here; it is written into the log cause.
- The marks are kept in the browser's storage (key `li.menu.paths.v1`, tied to the island seed and checked against the grid) and are not part of the game save. **Clear my marks** forgets them.

## NEXT GOAL rules

First matching rule wins. `marker` is the gold ring the physical layer shows (`LI_PHYS.page.state().marker.tag`), `stage` is the game's own `stageOf`, builds are the NOW rows. The text is exactly what the chip says. The code is `GOAL_RULES` in `menu.js`; `tests/menu-test.js` checks that this table and the code have the same rows in the same order.

| id | when | the chip says |
|---|---|---|
| G01 | the ring is on the spares crate, a plank being carried, a crate, a heavy crate, or a beam end | Open the spares crate on the dock. / Carry the plank to the yard. / Carry the crate up the beach. / Tap the crate. It takes two. / Hold the glowing end. Carry the beam. |
| G02 | the ring is on a floating plank or rope | Row out and bring in the plank. |
| G03 | the ring is on the beach to unload | Row in and unload at the beach. |
| G04 | the ring is on the build site | Hold the glowing spot at the build site. |
| G05 | the ring is on a crate to open | Open the crate. |
| G06 | easy start, spares crate open, a carrier still has a fault | the game's own line, for example Fit a battery to the stalled robot. |
| G10 | stage dock (the opening) | Row out to the glow. |
| G11 | stage arrive | Tap the crate on the beach. |
| G12 | stage jobs, not dry yet | Find a dry place to sleep. |
| G13 | stage jobs, no water yet | Put the barrel out for rain. |
| G14 | stage jobs, fewer than 2 shore finds | Look along the shore. Find N more. |
| G15 | stage jobs, no plank fitted | Fit a plank on the old jetty. |
| G16 | stage delivery, first crate not here | Wait on the beach for the boat. |
| G17 | stage delivery, first crate here | Open the catalogue. Order something small. |
| G18 | stage yard, a track link in hand | Start a carrier. Use a track link. |
| G19 | stage yard, no track link | Find a track link: crate or old hull. |
| G20 | stage evening, letter two not read | Open the evening crate. |
| G21 | stage evening, a build is ready (cheapest first: cistern, hide, jetty, kiosk, cottage) | Build the rain cistern. (or the one that is ready) |
| G22 | stage evening, none ready, one is only short of stock (nearest first) | Get N more metal for the rain cistern. |
| G23 | stage evening, nothing ready and nothing only short of stock (no cash, say) | Open Build. See what is missing. |
| G24 | stage night, the lantern ring shows | Light the lantern. |
| G25 | stage night, bottle not found | Find the bottle on the beach. |
| G26 | stage night, bottle found | Rest. The day is nearly done. |
| G27 | stage done, no path marked | Open the build menu, then Paths. Mark a path. |
| G28 | stage done, a path is marked | Your path waits for a robot. You can mark another. |
| G99 | nothing above matched | Look around. Tap what glows. |

The chip is read twice a second from the game's real state and stock (`__gift.state()`, the physical layer's marker). It changes when the stock changes: with 1 metal and 1 plank it says `Get 2 more metal for the rain cistern.`, and the moment the metal arrives it says `Build the rain cistern.` It never says a build is finished.

## What is proven

- `tests/menu-test.js`: the card copy equals the card files; needs equal the game's `BUILD_NEEDS` and the real stock (a sweep of over 1,000 stocks: a row is READY exactly when the game's `canBuild` says yes); one-short is red and exactly-enough is green; NEXT rows are never buildable; every goal rule has a case, the table here matches the code, the goal changes with stock and never says something is built; the path mark creates a routed job, refuses plainly, leaves the ledger untouched on refusal, gives no travel bonus, moves no rubble; the hooks are few and flag-gated; every CSS font is 18 px or more and every button 48 px or more.
- `tests/menu_mutants.py`: deliberate one-line breaks to `menu.js`, the hooks and this table; each must be caught by `menu-test.js`.
- `tests/menu-page-test.js` (headless Chromium on software GL): flag off is unchanged (default hash and triangles, no menu script, zero console errors); flag on has zero console errors, the Build button opens the menu, row counts equal the real stock on the page, the goal chip changes when stock changes, the paths mark works through taps on the map, text is at least 18 px and buttons at least 48 px at 834 x 1194 and 1194 x 834.

## Command-layer review (g-fix-cmd)

- The grey cross on the Paths map means steep ground or animal ground; the legend says both.
- A glass float is a shore find: the Next tab says "Find it on the shore."
- The goal chip counts saved path marks with the same check the map uses (`loadMarks`): old, corrupt or other-island marks count as none.
- A tap on the small map only picks the nearest square. Two big buttons (at least 48 px) confirm it or pick another.
- Top remaining gap: when a path waits for a robot there is no robot job to do. The chip says "You can mark another", which is true but is not the next step of the game.

## What is NOT proven

- No real device: software GL in a headless browser only. No speed, no real touch on an iPad, no claim about Safari.
- No person has read these screens. They follow the owner's rules (big, short, picture, one idea a line) but whether they are plain enough for the owner is untested.
- A path job is not done by any robot. Nothing in the game takes a routed path job, clears, spreads or packs it. The ledger has no rubble counted in the game, so no job can reserve rubble. The path map is a plan view of heights, not a picture of the world; the dotted route is drawn on the map, not on the island.
- The paths grid is a 48 m window round the yard, read from heights: wet below 1 m, steep above 15 percent. Protected habitat is only where a seal sits; the seals are far from this window, so no cell is protected here. Real habitat flags need real data.
- Levels do not exist in the game. The NEXT reasons use the level written on the card.
- The build cards cannot be built: the game has no build job for them. The menu says so and does not hide it.
- One build a year is the game's rule; the menu follows it and does not change it.
- The goal rules cover the first day and the quiet time after it. Day two and later are not written. The marker names come from `physical.js` as it is now; if it renames a tag, a goal falls through to its stage line.
