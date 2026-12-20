# JOB QUEUE for the town's machines (1 to 2 weeks, unattended)

Do the jobs in this order. One job at a time. All commands run from `games/living-islands`.

| # | job | what | check command |
|---|---|---|---|
| 0 | C1 | MILL ONLY, first: commission the RX 580 (orders/commission/MILL.md) | `node orders/commission/check.js` (run on the mill) |
| 1 | L1 | crab rear PTO rules (`pto/pto_model.js`) | `node orders/jobs/L1/check.js` |
| 2 | L2 | Stone Store from bare ground (`store/store_model.js`) | `node orders/jobs/L2/check.js` |
| 3 | L3 | hoe and rake (`garden/soil_tools.js`) | `node orders/jobs/L3/check.js` |
| 4 | L4 | two eye stalks (`crew/eyes_model.js`) | `node orders/jobs/L4/check.js` |
| 5 | L5 | build engine for any blueprint (`build/engine.js`) | `node orders/jobs/L5/check.js` |
| 6 | L7 | trees from the nursery (`grow/tree_model.js`) | `node orders/jobs/L7/check.js` |
| 7 | L8 | wildlife arrives from off-island (`life/arrival_model.js`) | `node orders/jobs/L8/check.js` |
| 8 | L9 | glass sorted, crushed, laid (`glass/sort_model.js`) | `node orders/jobs/L9/check.js` |
| 9 | L10 | film shot score (`film/shot_score.js`) | `node orders/jobs/L10/check.js` |
| 10 | B1 | five Blender props (orders/blender/README.md) | `node orders/blender/check.js` |
| 11 | B2 | rigging kit: clamp, snatch block, sling, chock, winch, trestle (orders/blender2/README.md) | `node orders/blender2/B2/check.js` |
| 12 | B3 | island pieces: rocks, driftwood, jetty pile, dune grass, sapling | `node orders/blender2/B3/check.js` |
| 13 | B4 | finished buildings for far views: stone store, bin, bench | `node orders/blender2/B4/check.js` |
| 14 | B5 | the crab in detail, with 2 spare claws and a rear PTO | `node orders/blender2/B5/check.js` |
| 15 | B6 | cliff railway kit: sleeper, rail, fishplate, spike, wagon, winch frame (orders/blender2/README.md) | `node orders/blender2/B6/check.js` |
| 16 | L11 | the robots lay the World 99 cliff railway, piece by piece (`rail/rail_model.js`) | `node orders/jobs/L11/check.js` |
| 17 | D1 | DESIGN buildings and their robot build order: boat shed, workshop, lookout, water tank stand, greenhouse (orders/design/README.md) | `node orders/design/check.js orders/design/answers/<model>/<building>` |

## The rules (every job)
1. Read the job's `README.md` first: `orders/jobs/<ID>/README.md` (B1: `orders/blender/README.md`; B2-B5: `orders/blender2/README.md`, read its SHAPE RULES).
2. Work on your own branch `town/<ID>` (for example `town/L1`), made from `citylab/cloud-islands`.
3. NEVER edit a job's `check.js` or `README.md`, nor `orders/jobs/lib.js`. If you think a check is wrong, say why in your answer file and go on.
4. Write your answer file: `orders/jobs/<ID>/answers/<model>.md` (what you made, test count, what you could NOT do, one "Flaws" line).
5. A job is DONE only when its check prints `RESULT PASS` as the last line AND the look-and-fix rounds in `orders/METHOD.md` have no BIG problem left (about 20 rounds for a piece). You may move on after 3 rounds if jobs are waiting, but mark it ROUNDS OPEN and return when the queue is empty. RESULT PASS is the floor, not the goal.
6. Then commit, push your branch, and move to the next job.
7. No magic (every change is a robot action), every piece counted, no brands, in-game money only.
