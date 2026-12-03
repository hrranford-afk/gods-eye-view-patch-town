# The crew (&crew=1): a clearing job on the camp robots

Flag: `&crew=1` on the gift page (`?game=gift`). Off: nothing loads (no crew script, no team script, no global), the default look page keeps hash 8d962c0c and 88,790 triangles, `&custody=1` is unchanged (tests/crew-page-test.js checks all of this).

Lab URL: `islands_look.html?game=gift&q=high&device=desktop&stage=jobs&crew=1`
Options: `&menu=1` (the build choice opens menu.js instead of the game's own build card), `&crewn=N` (fewer pieces), `&crewcam=0` (leave the camera alone), `&weather=fair` (the crew shelters in rain, storm and at night, like the camp).

## What it does

A fixed number of junk pieces lie on the shore, each a tracked object with an id and a kind (planks, rope, glass, metal). Three camp robots with different roles clear them: two haulers pick a piece up, carry it, and set it down; a sorter stands at an intake pad, looks each piece over and stacks it on the heap of its kind. One long beam is carried by two haulers together on the real `team/team.js` ledger (approach, align, engage, lift, carry, align at the destination, lower, release, return). A pill reads "Cleared 7 of 16" and the four heaps grow by kind. When the shore is clear the game says so and offers "Choose what to build" (the game's build card; menu.js with `&menu=1`). What to build is the player's choice.

## Files

| file | what |
|---|---|
| `crew/crew_model.js` | the pure model (no DOM, no clock): places, reservations, separation, the sorter, the ledger, battery, `audit()` |
| `crew/tests/test_crew.js` | locked model test (FAIL:/PASS: lines, ends "ALL PASS") |
| `crew/mutants.py` | 42 mutants of the model; each must make the test print FAIL: (42 of 42 caught on the last run) |
| `crew.js` | the page layer: plans the junk, lends robots to the model, draws pieces, credits stock, HUD, end card |
| `tests/crew-page-test.js` | page test, 30 checks |
| `capture/crew_footage/run_crew.js` | stepped capture driver (method of `chain_footage/run_chain.js`) |
| `CREW_AUDIT.md` | what each robot could do before this, with file:line proof |

Edits to old files (all marked `CREW HOOK` or gated): `gift_day.js` (attach, a tick line, one guard in `holdRobots`), `physical.js` (one line: the stock heap draws its count minus what the crew draws itself), `islands_look.html` (one loader line for `&crew=1`).

## The rules it keeps

- Stock equals the pieces on heaps. The model owns the count; the page adds the same number to the game stock in the same tick. The page test checks `stock - start value == heap pieces` every half second of a full run, and the model's `audit()` throws on any breach. A mutant that breaks it is caught.
- None vanish, none appear: every piece is on the shore, in a hand, in a team, on the intake pad, or on a heap, exactly once.
- No double-take: a piece, an intake slot and a heap slot are reserved by one robot.
- No walking through each other: separation 1.5 m (hard floor 1.3 m), the lower id goes first, a waiting robot steps aside, and at a pinch point the later robot backs out to the nearest open spot. Team partners carrying a beam are the one allowed exception (they hold it 1.2 to 1.3 m apart on purpose).
- Robots charge: below 20 percent a robot walks home on the model's own path (separation kept), is put on the charging post, and is taken back at 80 percent.

## Real motion versus handle calls

REAL: the walking, picking, carrying and setting down are the camp sim robots (`state 'task'`) moved by the game's own tick, one model step per tick. The camp robots keep their own battery drain and charging. Pieces ride in the robot's hands (or two-robot carry) and are drawn at heap slots.

HANDLE: `__crew.start()` (also run by the page itself once the game is ready), `__crew.advance(s)` (tests only: the same step, faster), `__gift.clickBtn` (the player's tap on a card button), the camera (`__gift.focus`). In the capture driver also `__gift.setHour(10)`, `&weather=fair`, and one write of the robots' charge to .9 before the start (the game holds unstarted robots at .3 and recharging takes minutes). These are written on the frames and in `log.json`.

## What is simplified or not proven

- The arm is a pose of the existing `arm_base/arm_mid/arm_tip` joints, not inverse kinematics. `custody_arm.js` is plank specific and was not reused.
- The team witnesses (sensors the ledger asks for: clear corridor, grip, traction) are measured by the model; traction is a constant true. The model does not measure slope or grip. Tree collisions are not modelled; the walkable test is the page's own `free()`.
- Stock addition goes through `addStock`, which the game caps at 60 per kind.
- The junk count is whatever the island holds: 16 on the default island at q=high (4 per kind, 1 long beam). More than 16 does not fit without crowding.
- The lookout role is left out. storm.js heaps are not integrated: the crew uses its own junk field.
- Throughput is slow (about 11 minutes of game time for 16 pieces) because robots stop to charge.
- Software GL only: the page test and the capture ran on swiftshader, not on a device. Not run on a phone or tablet. The crew was not tested together with `&custody=1` in the same page.
- The yard/pad geometry is searched at start; on other seeds it may report "no room" (the job then does not start and says why in `__crew.why()`).

## The clip

`capture/crew_footage/crew.mp4` (800x520, 12 fps, 312 frames, 4.4 MB, STEPPED CAPTURE, not real time: 2 s of game time per frame, about 24x). Driver `capture/crew_footage/run_crew.js`; how every non-loop action was reached is in `capture/crew_footage/log.json`. Re-run: `NODE_PATH=$(npm root -g) node capture/crew_footage/run_crew.js --out DIR --stride 8 --frames 460`.

What the frames show (read frame by frame): the camp robots do move and carry. Seen: two robots walking a long plank together, a robot with a piece at the intake pad, the heap counter going 0 to 16 with the game stock matching (P4 R4 G4 M4 at the end), the robots going to charge around 13 of 16, then "Cleared 16 of 16: the shore is clear" and the game build card "What do you build first?" after the scripted tap.

What is weak: the camera is a steep top-down that follows the middle of the three robots; the robots are small (about 40 px); the camera often shows the cistern frame or the cottage more than the junk; the heaps are small piles that are hard to tell apart at this size. The clip shows the motion is real; it does not make a good film. A lower, closer camera on one robot would be a second pass.
