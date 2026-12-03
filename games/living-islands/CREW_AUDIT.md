# CREW_AUDIT: what a robot can do today, before the crew job (read-only audit, 27 Nov 2026, branch g-crew from citylab/cloud-islands 63cddc89)

Question from the owner: several robots working TOGETHER, clearing the island of washed-up junk, carrying it to a sorting yard, stacking it in heaps by kind (planks, rope, glass, metal), and then the player decides what to build. This note says what was already there. Nothing here was built in this step; the build is in CREW.md (crew/ and crew.js).

Tags: PAGE = runs in the live page today. STANDALONE = a tested module that no page loads. MISSING = nothing exists. Every row has a file:line you can open (line numbers are of this branch's base commit).

## 1. What each camp robot does in the page today

| Ability | Status | What it really is | Proof |
|---|---|---|---|
| Walk | PAGE | Follows a list of way points at its own speed (robot kind speed x 1.5, about 0.75 to 0.9 m/s); yaw turns to the next point. Gives way to a lower-numbered moving robot closer than 1.9 m ahead. | camp_start.js:221 (`advance`), :273 to :279 (give way), :165 and :17 (speed) |
| Pick up | PAGE, but it is a timer | At a shore site the robot "works" 9 to 13 s (6 to 10 for a sorter); when the timer ends `r.load = true` and the site's litter flag `taken` is set. There is no piece object and no arm motion: the litter is a flag per work site. | camp_start.js:256 to :260 |
| Carry (how many) | PAGE | One boolean `load` and one `kindLoad` per robot: one unit per trip (the page then credits 2 units per trip from the storm heap, or 1 from the plain litter). | camp_start.js:259, gift_day.js:1389 (`tripStock`), storm.js:71 (`TRIP_TAKE = 2`) |
| Drop / stack | PAGE, counts only | At the drop point a 3 s timer ends and `sim.heap[kind] += 1`. The "pile" is a counter that the page draws as a growing pile of three kinds (metal, plastic, wood). No piece is placed on a slot. | camp_start.js:261 to :263 |
| Sort | PAGE, a timer | A robot whose role is `sorter` waits 6 to 9 s after a drop (state `sort`), then picks the next site. It sorts nothing: the kind was known at the shore. | camp_start.js:264, :269 |
| Roles | PAGE | Roles come from the robot kind: family cleaner, snail and crab sorter, walker and roller hauler, scout and spotter scout. The routine treats them all alike except the sorter's 6 s timer. | camp_start.js:165, :174 |
| Routes | PAGE | A strand site has `via` bend points; out and back retrace them, always through the apron. | camp_start.js:188 to :194 |
| Night shifts and charge | PAGE | At night half the robots charge while the others work at a night rate in a lit radius; leave at 0.85 charge, go home under 0.28; charging 0.020/s in sun. | camp_start.js:197 to :213, :245 to :250 |
| Lent out to the gift ("task") | PAGE | A robot in state `task` is driven from outside: the page writes x, z, yaw, `tmove`, `twork`; `treturn` hands it back to the routine. physical.js uses it for the dock errands; this is the door the crew uses. | camp_start.js:266, physical.js:354 (`borrow`), :360 (`release`), :361 (`applyRobot`) |
| Two robots on one job | PAGE (one case) | The jetty beam: a robot and the player carry a 2 to 3.6 m beam; the robot is dragged to the beam end (`beamEnds`). Only one robot, only with the player, only for the build beam. | physical.js:133, :457 (`beamTick`) |

## 2. What physical.js, the heaps, the crates and the carry really are

| Thing | Status | Notes | Proof |
|---|---|---|---|
| Stock heaps (planks, rope, glass, metal) | PAGE | Drawn pieces FOLLOW the stock count (monotonic): piece i sits on `heapSlot(kind, i)`; a new piece falls in from 1.6 m. A heap is a picture of a number. | physical.js:87 (`heapSlot`), :289 to :306 (`heapsTick`), :15 (cap 30) |
| `takeUnit` / `placeUnit` | PAGE, for BUILDS | They move one unit of the active build stage between `hand` and `placed` of one build record; they do not touch heaps or junk. | physical.js:57, :58 |
| Carry by a robot | PAGE | An errand is a list of legs with `hold` acts; a carried unit is one box drawn 0.78 m over the robot (`loads`, max 6). One piece, no arm pose. | physical.js:137 (`errandStep`), :364 (`loadsTick`) |
| Crates | PAGE | A crate has `st` and `carrier`; robots carry crates up the beach, heavy ones need two hands (`heavyHelp`). Crates, not junk. | physical.js:530, :540, :541 |
| Two-handed carry | PAGE, player plus robot | The player and one robot hold a beam, speed limited. | physical.js:125 (`carryStep`), :457 |
| Stock counts as truth | PAGE | The game's stock lives in `G.s.stock`; `addStockUnits` is the only writer used by the haul. | gift_day.js:1709 |

## 3. Where the junk comes from

| Thing | Status | Notes | Proof |
|---|---|---|---|
| Wrack timber | PAGE | When a taken litter site comes back after its timer, it is counted as a wash-up (planks on wood sites, rope on every second plastic site) and logged. A count and a log, not objects. | camp_start.js:230, :235 to :236, where_from.js (bays 15 to 24, worn paths 28 to 35) |
| Worn paths | PAGE | Each trip adds wear to a route segment; fades in 5 minutes. | where_from.js:28 to :35 |
| Storm heaps | PAGE | 24 heaps per storm (8 for the first small ones), each a kind and a COUNT of 3 to 9 units; "counted, not tracked". A robot trip takes 2 units off a heap; the tide takes the rest back. | storm.js:67 (`HEAP_N`), :71 (`NHEAP`), :240 (`planHeaps`), :387 (`remaining`), gift_day.js:1389 |
| Storm53 | PAGE (flag) | 53 pieces in ledgered heaps, as counts by wreck, place and stock. | storm.js:72 to :75, :206 to :230 |
| Gift orders for robots | PAGE | `G.s.jobs[i]` is the stock a started robot gathers; unstarted robots are held in their bays every frame. | gift_day.js:1375 (`holdRobots`), :1380 to :1382 |

## 4. Standalone ledgers (tested, mostly not in the page)

| Folder | What it is | In the page? | Proof |
|---|---|---|---|
| team/ | One long load carried by two or more supports (front, rear), ONE custody record, shared pose, slowest speed, swept corridor, witnesses for every phase, pause and set-down, abort. 548 lines, 210 mutants. | NO ("Not wired into islands_look.html or any game file") | team/TEAM.md:88, team/team.js:536 |
| custody/ and custody_arm.js | One plank, one id, one place, from water to its frame; the arm low grab and the tender hoist. The model of how a REAL object is tracked. The arm code is plank specific (finger clearance against `PLANK.wid`, the bench, the grip tab). | custody: yes, with `&custody=1`; arm with `&custody=1&arm=low` | custody_arm.js:114, :122, :139 |
| parcel/ | The order ledger: one catalogue order, one crate, one part, used once. | no | parcel/PARCEL.md:3 |
| wrack/ | The 53 pieces of the first haul as ledgered sources and places (beach, adrift, sunk), plus the jetty moment. | no | wrack/WRACK.md, wrack/story_haul.js:1 to :6 |
| rubble/ | A separate game (terrain, fort), not the junk ledger. | no, unrelated | rubble/index.html |

## 5. Owner documents read

| Document | What it says that matters here |
|---|---|
| orders/ORDER_3_no_magic_physical_actions.md | "NOTHING changes place except by a visible physical action done by someone who has the means"; "stock counters equal what is physically in the bays"; a carrier holds a limited load; an item in a carrier's hold is not on the beach. Still magical (its words): finds appear, a storm moves things as a count and a fade, counters change without a visible carrier. |
| GIFT_PHYSICAL.md | The first day is physical: crates, heaps follow stock, builds go up in stages; every counter change needs a visible cause. |
| CAMP_START.md | The yard: bays, three sorted piles that grow with every delivery, robots with day routine and charge. "The robots' work is a fixed loop with no stakes yet." |
| ROBOT_RECIPES.md | Robot recipes and kinds (this audit used it for the role names). |

## 6. Summary: what is missing for the owner's picture

1. MISSING: junk as objects. Everything on the shore is a count, a flag per work site, or a storm heap with a number. No piece has an id, a kind and one place.
2. MISSING: any carry that is more than a flag. A robot's load is a boolean; the drawn box is one shape over the robot.
3. MISSING: robots working TOGETHER. The camp routine has no hand-over, no shared job, no reservation of a piece; physical.js has one player-plus-robot beam. team/ has the right logic and is not in the page.
4. MISSING: a sorting yard where kinds are separated by a robot. The three camp piles are chosen at the shore by site kind; the four stock heaps are pictures of the stock number.
5. MISSING: an end to the job. Nothing says "the shore is clear" and offers the build choice.
6. READY TO REUSE: the lent-out state (camp_start.js:266, physical.js:354 to :361); the stock heap slots (physical.js:87) and `addStockUnits` (gift_day.js:1709); the team ledger (team/team.js); the custody style of one id, one place, a logged event (custody/); the menu (menu.js, `&menu=1`) and the build card (gift_day.js `buildCard`).

## 7. Decisions taken from the audit (build: CREW.md)

- Pick-up and carry: the custody ARM is plank specific (it measures finger clearance against a plank's width and uses the bench and the hoist), so it is NOT reused for rope, glass and metal. The crew reuses the existing "lent-out robot, carried unit drawn on the robot" path (physical.js:354, :364) and adds a small arm pose on the robot's own arm joints, see CREW.md for what is real and what is not.
- Long pieces: carried by two haulers through the real team/team.js ledger (it loads in the page: dual export).
- The sorting yard heaps ARE the existing four stock heaps (physical.js:289); the crew only changes WHICH pieces they draw (a one-line, flag-gated hook), so the heap you see and the stock you spend are one thing.
