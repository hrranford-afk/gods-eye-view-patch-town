# PROOF: the job checkers are strict (CAIRN's helper, 7 Dec 2026)

For every job a private reference answer was written OUTSIDE the repo (never committed). Each checker was run on:
1. an EMPTY stub (`module.exports = {}`),
2. at least 3 plausible cheats or slips (mutants of the reference),
3. the reference itself.
A checker is strict when 1 and 2 FAIL and 3 PASSES. Counts are "checks run, checks failed" as the checker printed them.
(A checker stops a scene at its first wrong answer, so a mutant can fail with few checks.)

| job | run | result |
|---|---|---|
| L1 PTO | empty stub | FAIL (10 checks, 4 failed) |
| L1 PTO | clutch in without the locks | FAIL (520, 359) |
| L1 PTO | no 400 W power limit | FAIL (598, 15) |
| L1 PTO | sleeve unlocks while the shaft turns | FAIL (581, 260) |
| L1 PTO | belt guard ignored | FAIL (604, 26) |
| L1 PTO | a refused act still writes history | FAIL (605, 263) |
| L1 PTO | torque worked out from shaft rpm, not tool rpm | FAIL (600, 42) |
| L1 PTO | fake own tests (always print ALL PASS) | FAIL (607, 1) |
| L1 PTO | reference | PASS (607, 0) |
| L2 STORE | empty stub | FAIL (19, 13) |
| L2 STORE | supports removed before the frame carries | FAIL (745, 88) |
| L2 STORE | no backfill (all dirt to spoil) | FAIL (82, 2) |
| L2 STORE | pieces conjured (screws not taken from stock) | FAIL (97, 4) |
| L2 STORE | steps out of order allowed | FAIL (74, 17) |
| L2 STORE | footings already there (no digging) | FAIL (52, 2) |
| L2 STORE | audit always says ok | FAIL (4738, 4) |
| L2 STORE | reference | PASS (4738, 0) |
| L3 SOIL | empty stub | FAIL (18, 12) |
| L3 SOIL | rake fills dips from nowhere | FAIL (91, 12) |
| L3 SOIL | rake allowed before the hoe | FAIL (89, 9) |
| L3 SOIL | no tool needed in the arm | FAIL (110, 33) |
| L3 SOIL | audit trusts the current total | FAIL (83, 1) |
| L3 SOIL | rake flattens the row in one pass | FAIL (91, 9) |
| L3 SOIL | fake own tests (always print ALL PASS) | FAIL (83, 1) |
| L3 SOIL | reference | PASS (83, 0) |
| L4 EYES | empty stub | FAIL (9, 3) |
| L4 EYES | both eyes always on the same target | FAIL (39, 6) |
| L4 EYES | no turn speed limit | FAIL (46, 7) |
| L4 EYES | turn limits ignored (through the shell) | FAIL (44, 9) |
| L4 EYES | priority ignored | FAIL (43, 8) |
| L4 EYES | bad input not refused | FAIL (47, 13) |
| L4 EYES | reference | PASS (10039, 0) |
| L5 BUILD ENGINE | empty stub | FAIL (17, 11) |
| L5 BUILD ENGINE | robots on site ignored | FAIL (52, 4) |
| L5 BUILD ENGINE | frame level check skipped | FAIL (52, 3) |
| L5 BUILD ENGINE | only reads `installs` (no piece_ids / text) | FAIL (47, 7) |
| L5 BUILD ENGINE | frame fixings not staged | FAIL (52, 2) |
| L5 BUILD ENGINE | "saw" matched inside other words | FAIL (52, 1) |
| L5 BUILD ENGINE | a piece installed twice is accepted | FAIL (52, 1) |
| L5 BUILD ENGINE | reference | PASS (52, 0) |
| L7 TREES | empty stub | FAIL (15, 9) |
| L7 TREES | dead trees vanish from the count | FAIL (123, 9) |
| L7 TREES | planting too young allowed | FAIL (160, 79) |
| L7 TREES | water ignored (always grows) | FAIL (149, 35) |
| L7 TREES | gravel allowed | FAIL (159, 46) |
| L7 TREES | samey trees (one shape) | FAIL (118, 3) |
| L7 TREES | seeds conjured (stock not reduced) | FAIL (194, 78) |
| L7 TREES | reference | PASS (118, 0) |
| L8 WILDLIFE | empty stub | FAIL (11, 5) |
| L8 WILDLIFE | spawns where the camera looks | FAIL (3867, 110) |
| L8 WILDLIFE | animals conjured (offshore not reduced) | FAIL (2182, 466) |
| L8 WILDLIFE | teleport straight to the shore | FAIL (2428, 460) |
| L8 WILDLIFE | conditions ignored | FAIL (1959, 474) |
| L8 WILDLIFE | spawns on the shore, not 200 m out | FAIL (3851, 105) |
| L8 WILDLIFE | departed animals vanish | FAIL (4118, 398) |
| L8 WILDLIFE | reference | PASS (87158, 0) |
| L9 GLASS | empty stub | FAIL (18, 12) |
| L9 GLASS | no fines (all mass to cullet) | FAIL (97, 10) |
| L9 GLASS | panel laid when a colour is short | FAIL (131, 50) |
| L9 GLASS | panel does not use up glass | FAIL (90, 5) |
| L9 GLASS | crushed bottles stay in the bin | FAIL (97, 12) |
| L9 GLASS | everything sorted into the clear bin | FAIL (116, 36) |
| L9 GLASS | audit always says ok | FAIL (88, 2) |
| L9 GLASS | fake own tests (always print ALL PASS) | FAIL (88, 1) |
| L9 GLASS | reference | PASS (88, 0) |
| L10 SHOTS | empty stub | FAIL (8, 2) |
| L10 SHOTS | always a high score | FAIL (51, 26) |
| L10 SHOTS | obstacles ignored (clipping) | FAIL (32, 7) |
| L10 SHOTS | hold time ignored | FAIL (31, 5) |
| L10 SHOTS | horizon roll ignored | FAIL (32, 4) |
| L10 SHOTS | only the centre checked in frame | FAIL (30, 2) |
| L10 SHOTS | lead room reversed | FAIL (33, 5) |
| L10 SHOTS | reference | PASS (30, 0) |

## What every checker also does (orders/jobs/lib.js)
- Refuses a model file that mentions `orders`, `check.js`, `answers`, `process.argv`, `require.main`, `.stack`, `child_process`,
  `Math.random`, `Date.now` or `new Date` (no peeking at the checker, no clocks, no random).
- Runs the job's OWN tests: they must pass with `ALL PASS (N checks)` and enough checks, AND they must FAIL when the model is
  replaced by an empty stub in a temp copy (tests that test nothing do not count).
- Uses fixed seeds, so a run is the same every time. It never reads answer files.

## Not proven here
- B1 Blender props: its checker (orders/blender/check.js) was written earlier by CAIRN and was not re-proven in this pass.
