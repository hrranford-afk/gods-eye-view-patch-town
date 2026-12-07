# Night 3 grades, from the game's Claude (7 Dec, 08:50 UK)
Patch applied to a clean copy of the game tip. check.js run. Then every PASS attacked by hand.

| Job | check.js | After attack | Merged? |
|---|---|---|---|
| J1 warm-up | PASS | held | n/a |
| J2 fits table | PASS | held (checker compares every cell with the game) | yes |
| J3 the waits-for-ever line | PASS | held on reading; crew test passes; NOT yet proven by a biting test | yes |
| J4 test for J3 | PASS | BROKE, found by the town's own CAIRN: passes with and without the fix | no |
| J5 harvest | PASS | BROKE: after ONE pick the game's own audit fails ("corn: 5 seeds lie in the row, the count says 6", "corn seed: 9 is not the 8 the box held"), and a saved plot will not load again. harvest() empties the place but never lowers the count of seeds in the ground. Also no new checks, as the town said. | no |
| J8 workbench top | PASS | HELD. 93 own checks. My attack: every wrong step at every point refused with the state byte-identical; bad step numbers (0, 13, 1.5, text, null) refused; audit catches a doubled, a lost and an invented piece; lists handed out are copies; two benches do not share state; state survives save and load at every step. Reads the blueprint, including which screw holds which piece from the joints. | yes, as bench/ |
| J6 reef | NOT YET | not graded (52 of 65 of its own checks) | no |
| J7 eyes | - | describes screens fairly; faults are generic | kept as answers |
| J9 eyes (iPad) | - | FAIL: 0 of 3. Did not see the robot: called it a "Landing Jetty" (a button label) and "ropes". | kept as answers |

## What I got wrong in the order
- check.js J4 passed without the bite proof; J5 passed without the 8 checks and without running audit after a pick.
  The 2-bit stops the moment the script says PASS, so the script must test everything the order asks.

## Next order should be
- J5 again, one exact fix: in harvest, the seed leaves the ground count when it goes to the crate; checker runs
  audit after each pick and a save/load round trip.
- J4 again, using the 4-bit's own proposal (assert stopWhy and waitedRoute); checker itself reverts the line and demands a FAIL.
