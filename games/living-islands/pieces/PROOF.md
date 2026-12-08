# PROOF: each piece check fails on bad pages and passes an honest one (CAIRN tooling, 8 Dec)

How: `node games/living-islands/pieces/<name>/check.js --dir <folder>` serves that folder at the piece's address. Four pages per piece, written privately in /tmp/ref_pieces/ (NOT committed, so the town cannot copy them):
- empty: a blank HTML page.
- cheat 1 / cheat 2: the honest reference page with ONE line changed (described below), so each cheat proves one rule is really measured.
- reference: a minimal honest page (plain boxes and cylinders, not a good-looking piece). It only shows the check can be passed.

| piece | empty | cheat 1 | cheat 2 | reference |
|---|---|---|---|---|
| P1 props | FAIL (no hook) | FAIL 6: props 3x too big (hoe 4.23 m; resting gaps wrong) | FAIL 5: all props in one spot, close-up camera never moves (turntable does not move them; they pass through each other) | PASS 37/37 |
| P2 winch | FAIL (no hook) | FAIL 2: step names kept but the "trial" lift goes 0.5 m (load not at 50 mm in the pause; goes higher before the pause ends) | FAIL 2: brake left off during the trial pause (brake off while the drum is stopped) | PASS 31/31 |
| P3 line launcher | FAIL (no hook) | FAIL 4: throw aimed into the beam (bag passes through the beam; crosses below the beam top) | FAIL 3: bag jumps from the muzzle to the landing spot (no free fall at g; jump faster than 25 m/s; never crosses over the beam) | PASS 36/36 |
| P4 crane arm | FAIL (no hook) | FAIL 6: outriggers never put down (tip high with feet up; span never measured; lifts refused) | FAIL 7: load chart ignored, every lift allowed (all over-chart and outriggers-up lifts accepted) | PASS 32/32 |
| P5 tree | FAIL (no hook) | FAIL 1: tree shrinks 0.8 m after day 6 (height goes down) | FAIL 1: seed ignored, every seed the same tree | PASS 22/22 |
| P6 birds | FAIL (no hook) | FAIL 6: birds start 17 - 37 m from the hide (pop up, not from the sea) | FAIL 2: one gannet lands inside the hide (keep-out; passes through the hide) | PASS 63/63 |

Every check also ends with "no page errors" (page errors, console errors, failed requests and HTTP 4xx/5xx all count).

## What the checks measure themselves (not trusting the page)
Object sizes, positions, heights, distances, "nothing passes through anything" (oriented boxes, separating-axis test, 2 mm tolerance) and triangle / draw-call counts are measured by the harness from `__piece.scene` with its own copy of obb.js. The order of actions, the pressure, the brake, drum angle and rope lengths, the stage of the tree and the bird counts come from the page (`log()`, `state()`); these are cross-checked against measured motion where possible (load moves only when the drum turns; brake on => drum does not turn; pressure rises only in a pump step; bag falls at g).

## Limits (honest)
1. A page can still lie in `state()` and `log()` in ways the motion checks do not catch (e.g. report brake on while drawing it off). Look at the shots.
2. Pass-through is box against box: a curved or L-shaped object is one box, so name its parts separately when they sit close to other things. Ropes and lines are not tested as solids.
3. Sampling is at fixed steps (0.02 - 0.25 s); something that passes through in less time than one step can be missed (the bag is sampled every 0.02 s).
4. Frames per second under swiftshader is NOT the iPad; the triangle and draw-call budgets are the iPad proxy.
5. The checks do not judge looks: whether a hoe reads as a hoe, whether the crab is OUR crab, whether birds move like animals.js. That is the vision step of the round.
6. GUESSED numbers (each README says which): A-frame head height, drum size, rig rating, tank pressures, bag size, tree heights, hide size.
