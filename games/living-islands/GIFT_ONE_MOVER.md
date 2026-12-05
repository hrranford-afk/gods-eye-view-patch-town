# One mover: job notes (branch g-one-mover)

Started 4 December 2026 from g-grip-slot (1182376c) with cloud-islands merged in.

## Walk the loop (answered before any code)

1. **How does the player know it has started, and what to do next?**
   Nothing new to tap. The crew starts by itself ("The robots are clearing the shore").
   This job changes where robots may stand, not what the player does.
2. **What does it need and where does each come from?**
   Dry ground to stand on (the one ground map: height against the tide, buildings, sites, heaps,
   other robots). Charge (every robot has solar: sun where it stands, or its bay). Daylight
   and dry weather (the crew already shelters at night and in rain). A free heap slot.
3. **What happens when one runs out half-way?**
   - No legal place to stand for a piece or a slot: a named refusal, the piece stays where it
     lies and is offered again. Never a robot pushed onto bad ground.
   - Charge low: the robot sets down what it holds (a ledger entry, a legal place), then goes
     home if it can, or stops and charges in the sun where it stands. Then it carries on.
   - Way blocked or tide in: the piece waits and is tried again when the way clears.
   All three cost only time.
4. **How long does the player wait, and what tells them?**
   A sun charge from low to working level is about half a minute of game time. The robot's
   own line says "charging in the sun" and the percent. A blocked piece is named in the notes.
5. **What does it look like from the player's seat?**
   Robots keep off buildings, heaps, each other and the sea. A low robot stops, stands in the
   sun, then goes on. To be looked at with tests/player-view.mjs before it is called good.
6. **Which finished things does it use that are still switched off?**
   The grip layer (&grip=1) stays opt-in until this passes. Traffic is on in level one.
   Solar as a bought kit (camp_start.js SOLAR) is not the rule here: every crew robot has it.

## The fault, proved with a logged run

Probe: the page of grip-page-test part 5 (stage=jobs, crew=1, grip=1), the grip tick wrapped
so each body move is measured against the crew model's own walkable().

```
t=177.2 GRIP moved r1 (pick, grip approach) 0.040 m from walkable ground onto ground the model calls NOT walkable at 34.23,22.47
t=186.0 r1 pick/carry/j15/OFF
t=186.1 r1 back/over/j15/OFF  why=setting j15 back down
t=191.9 r1 idle  why=21 pieces cannot be reached yet
t=215.9 r1 recharge  why=battery 50 percent: going to charge      (the tool-only reserve)
t=322.4 GRIP moved r1 ... onto ground the model calls NOT walkable (again, same piece)
crew log: r1 lifts j09 / r1 sets j09 back down on the shore: the way to the sorting yard is cut   (five times)
```

Cause: the crew model stands a robot 1.15 m from a piece. The grip layer then shuffles the
body to its arm's own distance (the roller needs 1.37 m), four centimetres at a step, with no
ground test. The body ends off the model's ground, no route leaves it, and the piece is set
back down every time.

## The design

1. One pure module (mover/mover.js) owns where a body may be: ground height against the sea,
   solid footprints, other bodies, each robot kind's own footprint. One `step` moves a body.
2. The crew model routes and walks through it. The grip layer's shuffle and walkTo call it too.
3. Working spots are picked from it (a ring at the arm's distance round the piece or slot),
   so they are legal by construction. None legal: a named refusal.
4. Who holds a piece: the grip ledger decides, the crew model follows at the same instant.
5. Power: one rule, low means set down, then home or sun, then carry on.

## What was built (5 December)

- `mover/mover.js` (pure): the map and the one step. Footprint per robot kind, the sea as a
  wall, solids, shed door lanes, other bodies, working places from a ring, the power rule.
  Test `mover/tests/test_mover.js`, mutants `mover/mutants.py` (44 of 44 caught).
- `crew/crew_model.js`: routes, steps, working places and separation all ask the mover. New:
  `moveBody` (the only way the tool layer moves a body), `gripped` / `released` (the ledger
  leads), `setReach`, `noStand`, `workable`, `reachSet`, `beamAim`, the power rule
  (`lowPower`, `toSun`, `canTrip`), retry when the way changes. The tool-only reserve is gone.
- `grip/grip_model.js`: `leave`, a grip ended before the tool was out, nobody barred.
- `grip_view.js`: shuffle and walkTo go through `moveBody`; seat and release tell the crew
  model at that instant; `consistent()` allows no window; a blocked approach is left by name.
- `crew.js`: builds the page's map, lays the heaps' sides, the pad and the junk out on it,
  tells the model each robot's arm distance, drives the sun charge. `holds(i)` keeps a
  charging crew robot from being lent to an errand (physical.js).
- `camp_start.js`: a lent robot marked `tsun` stands and charges by its panel.
  The hook for broken or better panels is `panelOf` in crew.js (1 = whole). Nothing sets it yet.

## THE WALL (hit twice, so stopped and reported)

With the true footprints the yard as it is laid out cannot be worked.

1. The stores stand 3 m apart and the crab is 2.9 m across with its claws. It has no legal
   place at several heap slots. Logged, no tools: the crab sets pieces back on the shore
   with "there is no place to stand at it", 12 of 24 at 3000 s.
2. The pad sits 1.3 m from the lamp post, the sheds are 2 m apart, and two robots need 2.1
   to 2.5 m between their middles, so they cannot work next-door pad slots at once. With
   tools, the tool layer's own stances (claws square to a plank, the hover creep, the
   over-the-slot shuffle) ask for body places the map refuses. Logged: 5 to 15 of 24 at
   3000 s. Moving the pad to open ground 12 m away made trips longer and it got worse.

In every one of those runs no body stood on forbidden ground and ledger and crew agreed at
every step. The map is right. The yard is too small for the bodies.

So the true-footprint map is asked for with `&mover=1`. Without it the SAME mover runs on
the page's old ground test with bodies of no size (robots 1.3 m apart as before). Every
other rule above is on either way.

What the wall needs (a design job, not a patch): lay the yard out for real bodies. Stores
about 6 m apart, a pad with 3 m clear round each slot, the lamp post off the pad, sheds
2.6 m apart. Or draw the robots smaller.

## Logged results without &mover=1 (stage=jobs, tools on)

- Whole job: 24 of 24 at 1700 s. Stall scenario (test part 5): 24 of 24 at 1418 s.
- No robot step on ground the model forbids. Ledger and crew agree at every step.
- Lowest charge 6 percent, never 0.
- The proven fault now reads: "r1 leaves j03 for now: the robot cannot stand where its arm
  reaches: ground it may not stand on is in the way", and the piece is taken again later.

## Not done, not proven

- Without `&mover=1` robots still pass through sheds, piles and each other's drawn bodies.
  That is the owner's main complaint and it is NOT fixed in the default game.
- traffic.js still plans with its own radius. It was not moved onto the mover.
- Pieces laid at the foot of a heap, and pieces on the shore, are not solid.
- The crew mutant list (`crew/mutants.py`) was brought up to date but not run to the end.

## Later the same day: two more proved faults, and the test counts

- Level one cleared 2 of 24 in the full page test. Logged cause: the plan's new choice of
  heap side (made for the true-footprint map) was used on the old ground too and put the rope
  heap's working side on a slope 0.44 m below the heap. The arm could not reach the height
  (2.7 cm out, limit 1 cm), and the set-back waited for ever while the charge ran to 0.
  Now: old layout without `&mover=1`; a set-back goes down where it hangs after 8 s.
- A tier change made ledger and crew disagree (ledger rest:intake:0, crew hand:r2). Logged
  cause: the tool was away while the robots were rebuilt and the model took the piece on its
  own 2.4 s clock. Now the model waits in pick and drop for the ledger, however long.
- grip-page-test: all 88 checks pass (parts 1,3,5: 35; parts 2,4: 37; part 6: 16, level one
  24 of 24 four times, one with traffic). After the last fix the parts were run once each, in
  three runs, not as one whole run twice.
- crew-page 72 of 72, first-goal 54, stock-line 44, dress 16, traffic-test 39, one-link 9.
- Mutants: mover 44 of 44, grip ledger 173 of 173, crew 151 of 160. The nine not caught:
  cap_forgets_uncounted_pieces, power_carry_not_set_down, spot_taken_by_other_ok,
  no_spot_not_named, way_change_not_retried, gripped_without_tools, released_twice,
  pad_piece_not_held_while_tool_opens, standing_robot_not_gone_round.
- Player view, level one with grip, 120 s: software GL drew only 21 game seconds. Two robots
  walk side by side to the long timber. At 31 to 40 s one of them is drawn over the edge of
  the long shed's roof. No grip was seen in that time.

## 5 December, later: the grip layer is on by default (branch g-grip-default)

`?game=gift&level=1` now sets `grip=1` with the other level-one switches (gift_day.js, the `need` line); `&grip=0` switches it off.
Fixed first, each with a test that failed before:
1. A robot waiting for its tool (ledger seat or release) no longer drains as if working. After `C.TOOL_WAIT` (120 s) it gives up by name (pick: "its tool did not close on the piece", the piece stays on the shore; drop and back: the piece is set down with a logged 'back' entry); the robot is free. Low charge in pick (piece in hand), drop and back takes the same set-down-and-charge path as to_pick and to_drop.
2. Team carry moves its robots only through the mover (`teamMove`): the trim onto the grip spot and every carry step. No legal ground: "there is no legal ground for the robots at the timber", the timber is set down where it is and tried again later.
3. A piece refused for a named reason `C.REFUSE_MAX` (4) times (at most one count per 45 s) is out of reach. When every piece left is out of reach the job is over: "Cleared 22 of 24. 2 out of reach." The pieces stay where they lie; each is looked at again every 300 s (`OUT_RETRY`) or when a robot joins.
4. The nine crew mutants that survived are killed (and a twin for to_drop); new mutants for each fix above are in crew/mutants.py.

Found on the way: at q=low the model's route lattice and the page plan's lattice differed, and a neck of ground just wide enough was open to the plan and shut to the model, so all 24 pieces were "out of reach". The model's box is now anchored at the apron like the plan's.

Not proven: the two-robot q=low world can need the player's repair of the stalled carrier (the opening's battery fault) before the whole job can finish; the tests there prove consistency, not 24 of 24. The trim in the team walk (a few centimetres) goes through the mover too, but no test can make it refuse (the walk's own ground test refuses first): the mutant team_trim_not_via_mover is not killed.

Later the same day: a lift no longer wipes the refusal count (a rope piece the arm could never get over its heap went round 84 times at q=low); a piece every robot is barred from (letLie) is out of reach at once. q=low plain link now ends "Cleared 20 of 24. 4 out of reach." at about 3100 model seconds (one robot: the opening roller keeps its battery fault until the player mends it, so the two long timbers wait). Crew mutants: 174 of 176 caught; survivors team_trim_not_via_mover and barred_robot_waits_for_the_piece.
