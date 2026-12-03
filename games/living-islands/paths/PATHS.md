# PATH-MAKING ledger (G3.2 groundwork)

Standalone, pure logic for The Gift (Living Islands). Not wired into any page. It follows the style of the tested soil and custody ledgers (`../soil/`, `../custody/`): plain refusal reasons, validate-then-change, a gapless numbered log, snapshot/restore that rejects corrupt data, and a mutant runner.

Gate G3 asks for "one short path: collect suitable rubble, spread and compact, then change route cost only for finished segments; avoid stripping natural habitats; wetland or steep ground need another route or later boardwalk". The engineering atlas lists the path jobs as survey, legal route, clear, reserve delivered rubble, spread, compact, open. This folder is the ledger for exactly that, and nothing more.

Three parts, each a dual node/browser file (`window.Paths.terrain`, `.route`, `.paths`):

| file | part | what it is |
|---|---|---|
| `terrain.js` | 1 | terrain cells and legality: pure functions |
| `route.js` | 2 | route planner and cost query, uses part 1 |
| `paths.js` | 3 | the job ledger (reserve, spread, compact, open, rollback), uses parts 1 and 2 |
| `tests/test_terrain.js`, `tests/test_route.js`, `tests/test_paths.js` | locked tests, one per part |
| `tests/test_paths_trace.js` | one full job traced step by step, with a save and restore after every step |
| `mutants.py` | deliberate breaks, each must be caught by its own part's locked test |
| `package.json` | `commonjs`, because the repo root is ES modules |

Run: `node tests/test_terrain.js && node tests/test_route.js && node tests/test_paths.js && node tests/test_paths_trace.js && python3 mutants.py`

`legalRoute` may be given an optional `avoid` list of cells. The route keeps off those cells as well as off every cell that is already on a path. The drone map uses it to keep a route off ground no drone has surveyed. A bad list is refused and changes nothing.

## Contract (the owner's rules)

- A path is a chain of segments on a bounded grid (up to 16 x 16). Each cell has slope (percent, 0 to 100), wetness (0 dry to 3 standing water), a protected-habitat flag and an existing surface (grass, sand, bare, shingle).
- A route may not cross a protected-habitat cell, a wetland cell (wetness 2 or more) or a too-steep cell (slope over 15). It reroutes round them or is refused with a plain reason ("no legal route from 0 to 5", "start cell 7 is protected habitat"). A boardwalk is a different build and is not here.
- The job order per segment is survey, legal route, clear, reserve, spread, compact, open. Each step needs the one before. A replayed step is refused ("already ..."), a skipped step is refused ("... must be ... first").
- Rubble is a finite counted stock (integer kg) held by named sources, each a delivery or a salvage heap, flagged suitable or not. It is fixed when the ledger is created. Nothing adds or removes stock. Reserving moves rubble from a source to a segment (exactly 40 kg per cell, from suitable sources only, all or nothing). Spreading moves 40 kg from the segment's reservation onto one cell. Compacting changes the surface state, never the rubble count. `source stock + reserved + on the ground = origin` at all times, and per source `given = stock + reserved by segments`.
- Failures roll back cleanly: `rollback` returns everything the segment reserved or spread, to the sources that gave it, and the segment is blocked for good.
- ONLY a finished segment (compacted and then opened) changes travel cost. Entering a cell of an open segment costs 2; every other cell costs its base cost (surface cost plus one per five percent of slope). A segment that is routed, cleared, reserved, spreading, spread or compacted gives no speed bonus. A blocked or failed segment stays blocked and gives none. A half-finished path is cheaper only by its finished segments. A cell that is not legal ground can never be entered, whatever else is listed as finished.
- Route cost queries are deterministic. Equal-cost routes: fewer cells wins, then the cell list that is smaller number by number from the start.
- No timer, no random, no tick entry point. Every physical fact arrives as an explicit `witness`; a missing, unknown or non-true fact is refused. Compaction needs the pass count that was seen (3 to 12), not a guess.
- A refused call changes nothing and logs nothing. Every call needs a plain `cause`. Every successful call writes exactly one log entry, numbered 1, 2, 3 with no gaps.

## API

`terrain.js`: `makeCell`, `makeGrid`, `validateGrid`, `legality(cell)` (reasons in the fixed order protected habitat, wetland, too steep), `isLegal`, `baseCost`, `indexOf`, `coordsOf`, `neighbours`, `adjacency`, `areNeighbours`, `legalMap`, `chainLegality(grid, cells)`; constants `MAX_SIDE 16`, `SLOPE_MAX 15`, `WET_MIN 2`, `FINISHED_COST 2`, `SURFACE_COST`.

`route.js`: `planRoute(grid, from, to, {finished, avoid})` gives `{ok, cells, cost}` or `{ok:false, reason}`; `routeCost(grid, cells, opts)`; `stepCost(grid, cell, opts)` (null when the cell can never be entered).

`paths.js`: `createPaths({grid, sources:[{id, kind, kg, suitable}], cause})`, `restorePaths(snapshot)`, `audit(ledger)`, `rubbleTotals(ledger)`.

| call | witness keys (all must be `true`) | rule |
|---|---|---|
| `survey({path, from, to})` | surveyorAtSite | records a path; the end cells must be inside the grid and not owned by a segment |
| `legalRoute({path})` | none (planning) | cheapest legal route that avoids cells other segments own; at most 12 cells; split into segments of up to 4 cells named `<path>-1`, `<path>-2`; otherwise refused with the planner's reason |
| `clear({segment})` | toolAtSegment, routeClear | routed to cleared |
| `reserve({segment, from:[{source, kg}]})` | rubbleAtSite | cleared to reserved; exactly 40 kg per cell, suitable sources, enough stock, no source twice |
| `spread({segment, cell})` | toolAtSegment, routeClear | one cell, 40 kg from the reservation; spreading until every cell is done, then spread |
| `compact({segment})` | toolAtSegment, `compactionPasses` (a whole number 3 to 12) | spread to compacted; rubble count unchanged |
| `open({segment})` | routeClear | compacted to open: finished |
| `rollback({segment})` | rubbleGatheredBack | any state from routed to compacted becomes blocked; all reserved and spread rubble goes back to its sources; the cause is kept as the reason; an open segment is never rolled back |

Views return copies: `path`, `paths`, `segment`, `segments`, `sources`, `rubble`, `cell`, `finishedCells`, `travelRoute(from, to)`, `travelCost(cells)`, `log`, `snapshot`, `size`.

Tuning (40 kg per cell, cost numbers, slope and wetness limits, 3 passes) are illustrative game numbers, not engineering numbers.

## What is proven (by the tests)

- Rubble: total by source and overall is equal after every operation, every restore and every step of a 3200-call seeded random-looking run (wrong witnesses, bad arguments, replays and rollbacks mixed in); counts never negative or fractional; no call adds stock; reserve is all or nothing.
- Cost rule: with every segment in each unfinished state (routed, cleared, reserved, spreading, spread, compacted) every route answer for every pair of cells equals the answer for untouched ground. With one segment open, the cost is exactly the finished cells' share. A half-finished path is cheaper only by its finished part. A blocked segment never counts and cannot be advanced, reused or rolled back again. Illegal ground stays closed even when listed as finished. Finished segments never make a route dearer or open a closed way.
- The route planner equals an exhaustive search of every simple path on 48 random small grids, including ties (cost, then cell count, then smaller list).
- Every step, in every state, either does exactly its job or refuses with the plain reason (48 combinations). Every step refuses a missing, false, text, number, null or non-object witness for each of its keys, and a blank cause, leaving the snapshot byte-identical and the log unchanged. Every successful call refused when repeated exactly.
- Save and restore after every step of a full story gives identical results; a restore from any step followed by the rest ends identically. Restore rejects 80 kinds of corrupt data (lost or invented rubble, wrong reservations, shared cells, broken or illegal chains, bad segment sizes, log gaps and more).
- `mutants.py` applies 212 deliberate breaks (53 to `terrain.js`, 37 to `route.js`, 122 to `paths.js`); each is caught by a plain `FAIL:` line from the locked test of the part that was broken.

## What is NOT proven

- No 3D contact. The ledger trusts the witnesses: it cannot tell whether the blade or tamper really touched the ground, whether the route really was clear, or whether three passes really happened. Producing those witnesses from real tool poses is the physical layer's job.
- No mesh, collider, wheel or traction response, and no connection to the live route planner of the game. `travelRoute` and `travelCost` are this ledger's own query, not the game's.
- Not wired into any page, save file or game state. Persisting it with the rest of the save is future work.
- No weather, wear, worker speed, tool swaps, energy or time. Nothing happens by itself; there is no timer, so "weather slows work" is not modelled.
- Terrain is fixed. Slope, wetness and habitat flags do not change. Rubble does not change a cell's slope or surface; only the ledger's `work` state and the finished-cell cost reflect the work.
- Habitat protection is only as good as the flag. The ledger cannot tell that a nest or dune is there unless the cell says so. Spreading onto a cell next to protected habitat is allowed.
- Wetland or steep ground is refused, not bridged. There is no boardwalk.
- One short path (up to 12 cells, segments of up to 4). No junctions, no shared or reused cells between paths, no widening, no repair of a blocked segment. A blocked segment keeps its cells for good.
- Rubble suitability is a flag on a source, not a test of the stones. Dry mass is not tied to the soil ledger (`../soil/`); the two are separate counts.
- Grid size is at most 16 x 16; the 256 m window and finer overlay are not modelled.

## Slope unit (3 Dec 2026)
- This game measures slope in PERCENT (rise over run times 100). The refusal limit is 15 percent, about 8.5 degrees. terrain.js SLOPE_MAX, menu.js and these docs all use percent.
- The engineering atlas (Sheet 05) says "over about 15 degrees", which is about 27 percent. The game is stricter than the atlas. Not a bug, but the two must not be mixed: always write the unit.
- If the owner wants the atlas value, change SLOPE_MAX to 27 and re-run the paths tests and mutants. Open taste question.
