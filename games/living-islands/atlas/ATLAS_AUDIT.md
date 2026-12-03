# ATLAS AUDIT: atlas numbers vs game code (3 Dec 2026)

Base: origin/g-merge-vd. Read-only on game code.
Reproduce: `node games/living-islands/atlas/audit_numbers.js` (prints every file:line cited below).
The six sheets live on origin/g-atlas-05, not on g-merge-vd. Read from there.

Reviewer rule: atlas ratings are illustrative. Only code counts.

## Labels
- MATCHES = same number in code (file:line).
- DIFFERS = both values given.
- PAPER ONLY = no code.
- CONFLICT = owner dropped it (screw, pontoon robot, water robot; eyes depend on robot; drones survey-only).

## Big truths first
1. The game robot is the tracked "collector" tortoise, not the atlas small frame. 1.08 x 0.68 x 0.60 m.
2. All load numbers in code are game tokens, not kg. (workshop/mounts.js header says so.)
3. workshop/, soil/, grow/ are NOT loaded by the page. Only ledgers with tests.
4. paths/ IS loaded (with &menu=1) but only marks and plans. "No robot can do this yet" (menu.js:342, 352).
5. Slope in code is PERCENT. Atlas says degrees. 15 percent = 8.5 degrees. 15 degrees = 27 percent.

## Sheet 01 Core platform
| Atlas | Code | Class |
|---|---|---|
| Length 0.90 m | 1.08 m (COLLECTOR_MODEL.md:24) | DIFFERS |
| Width 0.72 m | 0.68 m over tracks (COLLECTOR_MODEL.md:24) | DIFFERS |
| Height 0.95 m | 0.60 m at rest (COLLECTOR_MODEL.md:24) | DIFFERS |
| Base mass 42 kg | NOT FOUND (no robot mass in any code) | PAPER ONLY |
| Payload 25 safe / 40 peak kg | NOT FOUND in kg. Tokens: frame S wristPayload 3, grossBudget 4 (workshop/mounts.js:22). Not wired | DIFFERS (units) |
| Arm reach 0.75 m | NOT FOUND as a number. Arm is 3 joints + 2 fingers; limits custody_arm.js:24; reach is "limited" (custody_arm.js:21, AHEAD_MAX 0.3 m). Collector grab target fingertips x 0.575 m (COLLECTOR_MODEL.md grab pose) | PAPER ONLY (number) |
| Arm 3-5 DoF | 3 joints + gripper (COLLECTOR_MODEL.md:44-47) | MATCHES (3) |
| 7 interface standards, bolt patterns, 6-pin coupler | NOT FOUND. Code has mount classes W1 W2 F1 F2 D1 D2 H1 B1 B2 (workshop/mounts.js:7) | DIFFERS |
| Small frame / Heavy frame | Frame S "Little relic" and M "Workshop mule" (mounts.js:22-23). Not wired | MATCHES idea, unwired |
| Solar lid, lamp, battery 1.2-2.4 kWh | Solar cells and lamp are art. Charge is a 0..1 number (camp_start.js:172). No kWh | PAPER ONLY (kWh) |
| Display size | drawn x1.8 (robots.js:16), polish x1.25 (polish_robots.js:12) | n/a |
| Sensor pod "vision / range" | Eyes are art only. Owner: eyes depend on the robot | see owner rule |

## Sheet 02 Drive modules
Code speeds: KIND_V family .55 scout .55 snail .42 walker .5 spotter .4 crab .45 roller .6 (camp_start.js:164), times 1.5 (camp_start.js:166). So ~0.8 m/s tortoise on page. Team cap robotMax 0.9 (physical.js:16).
| Atlas drive | Atlas speed / payload | Code | Class |
|---|---|---|---|
| Workshop wheels | 1.8 / 150 | wheel print kind exists (scout, family use 'wheel' print, camp_start.js:378). Speed .55 (x1.5). No payload | DIFFERS |
| All-terrain tracks | 1.4 / 300 | Collector IS tracked. Speed .55 (x1.5). No payload | DIFFERS |
| Walking legs | 0.8 / 200 | walker kind .5 (camp_start.js:164); role hauler, no payload number | DIFFERS |
| Roller hauler | 1.5 / 250 | roller kind .6, role hauler | DIFFERS |
| Path-maker dozer tracks | 1.2 / 400 | NOT FOUND as a drive. Tool slots heavy_blade/tamper only (mounts.js:14) | PAPER ONLY |
| Archimedes screw | 1.0 / 350 | grep "archimedes" finds nothing in game code | CONFLICT (dropped). Stays out |
| Hovercraft skirt | 2.0 / 120 | NOT FOUND as a robot drive. (Drone cruise is 4 m/s: drones/drones.js, survey-only) | PAPER ONLY |
| Twin pontoon | 1.6 / 400 | Pontoon kind still in robots.js:27 (v .60, water). Camp skips it (camp_start.js:367). | CONFLICT. Remove from robots.js later |
| Drive bays B1/B2 | n/a | exist as classes only (mounts.js:7,55) | PAPER (ledger) |
| Mount 0.42 x 0.30 m, 600 kg | NOT FOUND | PAPER ONLY |
| Stability 1-5, "water use" | NOT FOUND | PAPER ONLY |

## Sheet 03 Tool heads (what a robot can actually hold or do)
Real arm in play: 2-finger gripper, low grab of one plank (custody_arm.js header, ARM). Crew robots carry with tool "saddle" (crew_model.js:50).
Team tools: jaw grapple saddle fork basket hook magnet clamp suction cradle (team/team.js:11). TOOLS_FOR: beam saddle/grapple/fork; plank jaw/grapple/saddle/fork; pipe saddle/cradle; crate fork/basket (team.js:12). No glass kind: suction has no load to carry.
Workshop ledger tools (mounts.js:11-17): jaw grapple suction magnet hook planter watering inspect / blade scoop tamper / heavy_blade heavy_scoop heavy_tamper / fork gantry winch / basket tank cradle saddle / trailer. NOT loaded by page.
| Atlas tool | Code | Class |
|---|---|---|
| Padded gripper | 2 fingers, working (custody_arm.js; COLLECTOR_MODEL.md:47). "jaw" in ledgers | MATCHES (works, one plank) |
| Suction cups | 'suction' id in team.js:11 and mounts.js:11. Nothing uses it | PAPER ONLY |
| Timber grapple (heavy) | 'grapple' in team.js:12 and mounts.js:11 (as W1 light, mass 1). Never carries a log. No log in code | DIFFERS (atlas: heavy frame) |
| Magnet | id only | PAPER ONLY |
| Net basket | 'basket' D1 id only (mounts.js:16) | PAPER ONLY |
| Soil scoop (heavy) | 'scoop' F1, 'heavy_scoop' F2 ids. soil/soil.js has bucket 180 (soil.js:498) not wired | PAPER ONLY (unwired ledger) |
| Planting head | 'planter' W1 id. grow/grow.js plants (not wired) | PAPER ONLY (unwired ledger) |
| Watering head | 'watering' W1 id. grow ledger draws from a tank (not wired) | PAPER ONLY (unwired ledger) |
| Auger | NOT FOUND (no "auger" in game code) | PAPER ONLY |
| Pruning snips | NOT FOUND | PAPER ONLY |
| Sample basket | NOT FOUND | PAPER ONLY |
| Sensor mast | NOT FOUND on a robot. Drones survey (drones/drones.js:15,22) | PAPER ONLY (drones do it) |
| Quick-change swap in under a minute | workshop/swap.js ledger (park, unlock, seat, lock, test). Not wired | PAPER ONLY (unwired) |
| Compatibility matrix tool vs material | only team.js:12 for 4 load kinds | DIFFERS |

## Sheet 04 Heavy tools, cargo, support
| Atlas | Atlas number | Code | Class |
|---|---|---|---|
| Fork carriage | 250 kg | 'fork' D2 id (mounts.js:15). In TOOLS_FOR for beam/plank/crate | PAPER ONLY (in play) |
| Beam sling | 300 kg, 1.5-6 m | NO sling tool. Beam carried by two "saddle" robots. Beam 3.0 m, mass 4 (tokens), capacity 5 each (crew_model.js:21,50,53). Game beams 2.2-3.6 m (physical.js:40). Solo limit 2.0 m (team.js:19) | DIFFERS |
| Flatbed / crate rack | 400 / 300 kg | NOT FOUND ('basket' id only) | PAPER ONLY |
| Water tank 250 L | 250 L | 'tank' D1 id (mounts.js:16). grow ledger has named tanks, rain only (grow.js:329). No capacity 250. | PAPER ONLY (ledger) |
| Hut cistern | handover rule | Cistern is a BUILD: metal 3 + planks 1 (gift_day.js:57). No watering robot. | PAPER ONLY (watering) |
| Battery booster | +2.4-4.8 kWh | NOT FOUND | PAPER ONLY |
| Roller / tamper | 180-350 kg | 'tamper' id. paths/ needs 3 passes (paths.js:16). soil roller packs 100 kg/pass (soil/soil.js COMPACT_STEP). No robot does it | PAPER ONLY (ledger) |
| Dozer blade | 0.9-1.2 m | 'blade' / 'heavy_blade' ids only | PAPER ONLY |
| Crane mast / winch | 600 kg, 2.2 m | NOT on a robot. A TENDER hoist exists: jib 1.9 m, mast 1.35 m (custody_arm.js:84-85). 'winch' id only | DIFFERS |
| Outriggers | +-0.25 m | NOT FOUND | PAPER ONLY |
| Tow hitch / trailer | 500 kg | 'trailer' H1 mass 0 id (mounts.js:17). soil trailer 2000 kg unwired (soil.js:499) | PAPER ONLY |
| Forbidden combos (small frame + crane, tank on hover) | list | mounts.js fits() has a budget (S 4, M 9). Not wired | PAPER ONLY (ledger) |

## Sheet 05 Path Maker
| Atlas | Code | Class |
|---|---|---|
| PM-1 2.40 x 1.25 x 1.10 m, 620 kg | NOT FOUND. No Path Maker machine. | PAPER ONLY |
| Hopper 0.9 m3 | NOT FOUND. Rubble is kg: 40 kg per cell (paths.js:13) | PAPER ONLY |
| 5-8 m/min output | NOT FOUND. No timer in paths/ | PAPER ONLY |
| Steps: collect, level, spread, compact, finish | survey, legalRoute, clear, reserve, spread, compact, open (PATHS.md) | MATCHES (near) |
| Slope limit 15 degrees | 15 PERCENT (terrain.js:8) = 8.5 deg. Menu slope is percent (menu.js:126) | DIFFERS |
| No deep mud / water | wetness 2 or more refused (terrain.js:9) | MATCHES |
| Steep refused | "too steep" refusal (terrain.js:37) | MATCHES |
| Protected habitat | refused too (terrain.js reasons) | MATCHES (atlas does not list it) |
| Rough 1.0x / gravel 1.3x / stone 1.5x / boardwalk 1.6x | Only ONE finished surface. Finished cell costs 2 (terrain.js:14). Base grass 4, sand 5, bare 3, shingle 3 (terrain.js:13) + 1 per 5 percent slope (terrain.js:44). Ratio on grass 2.0x, sand 2.5x, bare/shingle 1.5x. No gravel/stone/boardwalk tiers | DIFFERS |
| Boardwalk over boggy ground | refused, "no boardwalk" (PATHS.md) | PAPER ONLY |
| Compact passes | 3 to 12 (paths.js:16-17) | n/a |
| Max length | 12 cells, grid 16 x 16 (paths.js:15) | n/a |
| Route network on map | menu.js marks a path on a 16 x 16 grid of 3 m cells (menu.js:120). Drones must survey it first (drones/drones.js) | MATCHES (planning only) |
| Robot builds it | "No robot can do this yet" (menu.js:352) | PAPER ONLY |
| Salvage to path (rubble, gravel, shells, stone, planks) | Rubble source flag suitable or not (PATHS.md). No crush/screen step | PAPER ONLY |

## Sheet 06 Teamwork
| Pattern | Code | Class |
|---|---|---|
| 1 Two-robot beam carry, 50/50 | team.js ledger; crew_model.js:53 shares .5/.5; page: crew.js (&crew=1). Phases approach, align, engage, lift, carry, align_dest, lower, release, return (team.js:6). Even load, shared pace: teamV = min speed x 0.9 (crew_model.js:271) | MATCHES |
| Shared slow pace | TEAM_V .9 (crew_model.js:21) | MATCHES |
| Route scout first | ROUTE_AHEAD 2.2, walkable corridor (crew_model.js:21) | MATCHES (weak) |
| Set down if unstable | team.js status 'setdown', faults battery/traction (team.js:13) | MATCHES (ledger) |
| 2 Carrier + crab sorter for glass | crew has roles hauler and sorter (crew_model.js:44). Crab kind is a sorter (camp_start.js:165). Sorter LOOKS pieces over and sorts into 4 heaps. No suction, no shared cradle, glass is only a heap kind | DIFFERS |
| 3 Gardener + water carrier | grow/ ledger (plant, water from tank). Not wired. No gardener or carrier robot | PAPER ONLY |
| 4 Amphibious water-to-land handoff | needs the pontoon / water robot | CONFLICT (dropped) |
| 5 Emergency set-down (A issues, B assists) | ledger fault + setdown only. crew.js gives a low-battery robot back to camp | DIFFERS (no helper) |
| Zones (work / caution / no-go rings) | NOT FOUND (crew.js draws a marker ring only) | PAPER ONLY |
| Parts: sling bar, shared cradle, tow line, float frame, support jack | team.js TOOL_IDS has 'cradle'. Others NOT FOUND | PAPER ONLY |

## Tree felling gap (atlas has no tool)
Atlas sheet 03 grapple "carries" logs. Nothing cuts a tree.
Code today: trees are obstacles only. crew.js says robots "are not stopped by trees" (crew.js header HONEST). Snips cut 25 mm branches on paper only.
A timber route would need:
1. A tree list with trunk size, owner flag, protected-cover flag (no such flag but paths/ has habitat flag).
2. A cut tool (saw head or heavy snips), a heavy frame, and a mount in mounts.js (none).
3. A "felled log" load kind in team.js KINDS (now: beam, plank, pipe, crate) with mass, length.
4. Grapple that really holds it (TOOLS_FOR has grapple for beam, ok).
5. A safe-zone rule (clear fall area, no-go ring; atlas sheet 06 zones are paper).
6. A route over legal ground: paths/ rules (slope, wet) plus a rough track.
7. A drop point: sawyard or jetty stock heap.
8. Habitat rule: do not strip sheltered cover (handover rule).
9. Drones survey the trees first (survey-only).

## Top 10 gaps to build next (smallest first)
1. Fix the units: say percent in docs, or add degrees. Atlas 15 deg vs code 15 percent. Sheet 05. Touch: paths/terrain.js:8, paths/PATHS.md, menu.js:126.
2. Delete pontoon kind (owner dropped it). Sheet 02 drive 8, sheet 06 pattern 4. Touch: robots.js:27, camp_start.js:367,378.
3. Put real robot size in a data row (1.08 x 0.68 x 0.60). Sheets 01. Touch: new field in camp_start.js ROLE/KIND tables; update README facts.
4. Add surface tiers to paths: rough 1.0, gravel 1.3, stone 1.5, boardwalk 1.6 as costs. Sheet 05. Touch: paths/terrain.js:13-14, paths/route.js, tests.
5. Add 'log' load kind and a heavy 'felled timber' mass. Sheet 03/04. Touch: team/team.js:10-12.
6. Add a 'glass' load kind and wire 'suction' for it. Sheet 03, sheet 06 pattern 2. Touch: team/team.js:10-12, crew/crew_model.js.
7. Add a 'cut' tool class (saw head, heavy) to the mount table. Tree gap. Touch: workshop/mounts.js:11-17.
8. Give each frame real kg beside tokens (42 kg, 25/40 payload, 0.75 reach) as TUNING. Sheet 01. Touch: workshop/mounts.js:22-23.
9. Let one robot do ONE path job (clear or spread) from the ledger with a witness. Sheet 05. Touch: crew.js (new role) and paths/paths.js witnesses, menu.js:352.
10. Wire the cistern to watering: one tank, one 'watering' head, one planted sapling. Sheet 04 water tank, sheet 06 pattern 3. Touch: grow/grow.js (wire), gift_day.js:57, mounts.js:16.

Not ranked but open: wire workshop/ into the page (it is unwired), fork/crate carrying, crane on a robot (only the tender hoist exists, custody_arm.js:84).
