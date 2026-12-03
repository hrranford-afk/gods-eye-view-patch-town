# The crew (&crew=1): a clearing job on the camp robots

Flag: `&crew=1` on the gift page (`?game=gift`). Off: nothing loads (no crew script, no team script, no global, no save key), the default look page keeps hash 8d962c0c and 88,790 triangles, `&custody=1` is unchanged (tests/crew-page-test.js checks all of this).

Lab URL: `islands_look.html?game=gift&q=high&device=desktop&stage=jobs&crew=1`
Options: `&menu=1` (the build choice opens menu.js instead of the game's own build card), `&crewn=N` (fewer pieces; under 12 no long timber is laid out), `&crewcam=0` (leave the camera alone), `&weather=fair`.
Note: a `?stage=` page starts from a canned state and never reads a save. To see a reload carry the job on, reload WITHOUT `stage=`.

## What it does

A fixed number of junk pieces lie on the shore, each a tracked object with an id and a kind (planks, rope, glass, metal). The camp robots clear them: haulers pick a piece up, carry it, and set it down; a sorter stands at an intake pad, looks each piece over and stacks it on the heap of its kind. Long timbers are carried by two robots together on the real `team/team.js` ledger. A pill reads "Cleared 7 of 16", with plain words under it: what each robot is doing, and anything the player should know (sheltering, a heap that is full, a piece that cannot be reached). When the shore is clear the game says so and offers "Choose what to build".

## Files

| file | what |
|---|---|
| `crew/crew_model.js` | the pure model (no DOM, no clock): places, routes, reservations, separation, the sorter, the team ledger, battery, shelter, the heap stacks and the stock bridge, save and load, `audit()` |
| `crew/tests/test_crew.js` | locked model test (FAIL:/PASS: lines, ends "ALL PASS"), 46 PASS lines, about one minute |
| `crew/mutants.py` | 108 mutants of the model; each must make the test print FAIL: |
| `crew.js` | the page layer: plans the junk, lends robots to the model, draws pieces, calls the stock bridge, saves, HUD, end card |
| `tests/crew-page-test.js` | page test, 57 checks (slow: allow 40 minutes). Last run: 47 pass, 10 fail (see the open flaw below) |
| `capture/crew_footage/run_crew.js` | stepped capture driver (made before the review fixes; not re-run) |
| `CREW_AUDIT.md` | what each robot could do before this, with file:line proof |

Edits to old files (marked `CREW HOOK` or gated): `gift_day.js` (attach, a tick line, a guard in `holdRobots`, save() also saves the crew, wipe removes the crew key, `G.fromSave`), `physical.js` (the stock heap asks the crew which slots hold the game's own units; `heapCap()` on the page API), `islands_look.html` (one loader line).

## The rules it keeps (REAL: tested, with mutants)

- **Every piece is accounted for, by id.** The ids are fixed when the job is made (`J.ids`, `J.made`). `audit()` checks every step that exactly those ids exist, each once, each at one place: shore, hand, team, intake pad, heap, or used (taken for a build). It no longer compares a total with itself.
- **One stock bridge.** `reconcile()` in the model is the only place a crew piece is added to the game's stock: one unit, once, by id (`credited`). The page test checks every half second: stock rise == pieces counted in == pieces on heaps or used.
- **One owner of the heap picture.** Each heap has a stack: a list of what lies in which slot (a game unit, or a crew piece id). physical.js draws the game units in their slots, crew.js draws the crew pieces in theirs. When the game spends stock, the top counted thing leaves the stack; a crew piece leaves by id and becomes `used`. Slots below do not shuffle.
- **The stock cap (60) loses nothing.** A piece whose heap is full is not fetched: it waits on the shore and the HUD says "The glass heap is full (60). 1 piece waits until some is used." If a heap fills while a piece is on its way, the piece is set on the heap, drawn, not counted, and counted when there is room.
- **The job survives a reload.** The crew saves under its own key `li.gift.day1.crew`, written in the same call as the game's save. On load every field is checked, the ids must be the ones placed, and the full audit must pass. A damaged save is refused: the crew does not start and says why. It never lays the pieces out again over a game that already counted them.
- **Robots walk real routes.** `route()` is a grid search (cells of 0.5 m) over the page's `walkable`; every step of every walk is checked again; if the way shuts the robot replans. A piece with no way to it is not claimed: it stays on the shore with a plain reason and is counted "cannot reach"; it is tried again later.
- **Beam carries cannot freeze the job.** The same corridor measure is used to plan and to carry. A way that is too narrow is found before a team forms. If the ledger refuses during a carry, refusals are bounded (6), then the beam is lowered to the ground through team.js `abortJob` (the real safe-lowering path), the haulers are freed, and the beam is tried again later.
- **Shelter.** In rain, storm or at night the model takes no new piece; a robot holding a piece finishes it, a lifted beam is carried on or set down safely, then every robot walks to its own bay. The HUD says "sheltering from the night".
- **Team battery.** A team forms only if both robots have enough charge for the whole carry plus a margin; otherwise they charge first. During the carry, below 22 percent the beam is set down safely and the robots go to charge.
- **Fewer than two haulers.** The sorter helps lift a long timber. With one robot in all, no long timber is laid out and the player is told.
- **Start.** The job starts with the robots that are free now (in a bay, no load, no job from the player) and says so. Others join when free. A robot the player gives a job to finishes what it holds and leaves the crew.
- **Separation: one number, 1.3 m** between robot centres (`C.HARD`), in the model, the audit, the model test, the page test. Allowed exceptions: two partners holding a beam (not while walking to it), robots both parked at their bays.
- **Idle robots** step aside; they do not walk home in mid-job. They walk home and park when the shore is clear.

## Real motion versus handle calls

REAL: the walking, picking, carrying and setting down are the camp sim robots (`state 'task'`) moved by the game's own tick, one model step per tick. The camp keeps the robots' battery and charging. 

HANDLE (tests only): `__crew.start()`, `__crew.advance(s)` (the same step, faster), `__gift.setHour`, `__gift.stockSet` (stands in for a build spending stock, and for a nearly full stock), `__gift.save`, `__gift.clickBtn`.

## NOT REAL, simplified, or not proven

- **Reload in mid-job (fixed).** It used to stall: 2 or 19 of 24 cleared after a reload. Cause: the route finder (`route()` in crew_model.js) joined two open cells with no check of the line between them, so a wall of bad ground thinner than one cell (0.4 m, a ring round a pocket at the yard's edge) was walked into; the robot stood at it, and the replan tries were reset by every small step, so the way was never declared cut and two robots waited on each other for ever. Now every cell-to-cell line is checked (`edgeOk`), the replan tries are counted per walk, and the saved battery charge is handed back to the camp robots on restore. Page test 57 of 57 (24 of 24 across the reload). Tests: `crew/tests/test_crew_reload.js` (a stall recorded on the page, and save/restore at 24 moments). Not proven: other grounds with other thin walls; the page test covers one island.
- The first and the last leg of a route are tested as straight legal lines. A leg between two grid cells can still clip a round edge (3 in 323 routes in the test); the walk tests every step and looks again.

- `walkable` on the page is the game's own `free()`. What `free()` does not know (some trees) does not stop a robot.
- A strip of bad ground thinner than one robot step (about 7 cm) does not stop a robot: the route finder samples the ground every 5 cm, a step lands every 7 to 9 cm. Found on the page at the edge of the yard; before the fix it trapped the sorter.
- While robots shelter or charge, the camp has them back. The game's own routines may then add stock of their own (seen: planks and glass rose overnight). That stock is the game's, not the crew's; the crew's count stays right by id.
- The team witnesses (clear corridor, grip, traction) are measured by the model; traction is a constant true. No slope, no grip physics.
- A lone robot on a short trip is not stopped if its battery reaches zero on the way (it goes home below 20 percent before a trip, not during one).
- The crew uses robots the player has not yet woken in the story, as before.
- A damaged crew save means no clearing job for that saved game (safe, but the pieces not yet cleared are gone from play). There is no repair.
- The heap picture shows at most the cap of physical.js (30, 20 on a light device, 10 in AR). Above it, the heap is a bigger pile; pieces above the cap are counted, not drawn one by one.
- "A build takes stock" is tested with `stockSet`, not with a real build played through.
- Pieces taken for a build (`used`) are not drawn riding to the build site by the crew; physical.js shows the hauling of stock as it did before.
- The arm is a pose of the existing joints, not inverse kinematics (the visual pick-up is another branch's work).
- The lookout role is left out. storm.js heaps are not integrated.
- Software GL only (swiftshader). Not run on a phone or tablet. Not tested together with `&custody=1` in one page.
- The yard geometry is searched at start; on other seeds it may report "no room" (`__crew.why()`).
- The clip in `capture/crew_footage/` was made before these fixes.
