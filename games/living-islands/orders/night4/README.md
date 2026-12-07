# Night 4 order for the town (7 Dec). Three jobs: finish what night 3 started.

Start from the tip of `citylab/cloud-islands`. Your night-3 work is already in it:
- merged because it HELD under attack: `bench/` (J8, well done), `answers/J2_fits.json`, the J3 line in `crew/crew_model.js`.
- brought in as your starting point, NOT yet right: your `harvest` in `garden/garden_model.js` and your
  NIGHT3-J4 checks in `crew/tests/test_crew.js`. Grades and reasons: `orders/night3/GRADES.md`.

Run from `games/living-islands`:   `node orders/night4/check.js`   or one job:   `node orders/night4/check.js K1`
The checker is STRICT this time. It tests everything this order asks for, so PASS means done.
It tells you the FIRST thing that is wrong. Fix that one thing. Run it again. Repeat.
(The crew test is slow: K2 can take four minutes. That is normal.)

## K1. Harvest: make the count add up (small; one line is the heart of it)
File: `garden/garden_model.js`, function `harvest`. What is wrong: when a plant is picked, its seed goes
into the crate, but the count of seeds "in the ground" for that crop is not lowered. So the game's own
`audit` fails after one pick, and a saved plot will not load.
Do, in this order, running `check.js K1` after each:
1. In `harvest`, lower the ground count of that crop by one when the seed goes to the crate.
   (Look at how `sow` RAISES that same count; do the opposite.)
2. Make `seedLine` true after picking (the checker tells you if it is not).
3. Add at least 8 checks about harvest to `garden/tests/test_garden.js`, in the file's own style
   (`ok(condition, 'words')`). They must call `M.harvest(`. Ideas: not grown is refused; no robot is refused;
   a pick moves one seed from ground to crate; audit is empty after every pick; twice is refused and changes
   nothing; water is unchanged; the crate survives save and load; all picked gives 6 and 6.
Do not touch `garden_plot.js` or any page file.

## K2. Make the NIGHT3-J4 checks bite (medium; test file only; do K1 first)
File: `crew/tests/test_crew.js` ONLY. Do not touch `crew/crew_model.js`.
What is wrong: your checks pass with the J3 fix AND without it. The team in your scene is stopped by a
different limit (the ledger-refusal limit), so the checks do not prove the fix.
The game's Claude TRIED the 4-bit's repair (`orders/night3/answers/J4_bite_proposal_by_4bit.md`). Result, WITH the fix in place:
`FAIL: NIGHT3-J4: stopped by the blocked way (stopWhy the way is blocked or too narrow)`.
So the idea is right (check WHY it stopped) but the SCENE is wrong: shutting the ground with `walkable`
never reaches the fixed line at all. Read these two lines of `crew/crew_model.js`:
- `function routeClear(J, T)`: it is false only when ANOTHER ROBOT (not the team's front or rear) is inside the team's path.
- the fixed line: it waits while `!routeClear(J, T)` and now stops with `teamStop(J, T, 'the way is not clear')`.
So build this scene instead: leave the ground open. When a team is carrying j01, take a robot that is NOT in
the team and hold it still in the team's path, a little ahead of the team, on every step (set its x and z each
step so it cannot leave). Step for longer than `M.C.TEAM_WALK_MAX` seconds. Then check:
`T0.stopWhy` is 'the way is not clear', `T0.waitedRoute >= M.C.TEAM_WALK_MAX`, the piece is on the ground.
With the old line the team waits for ever, so `T0.done` stays false and your check FAILS. That is the bite.
Honest note: the game's Claude has not built this scene, so it is not proven passable. If the robot cannot be
held in the path, write a stuck note saying what you saw (print `M.why` / `T0` once); that is a good answer too.
The checker does the proof for you: it runs your test with the fix (must pass), then in a COPY with the old
line (`orders/night4/crew_line_before_the_fix.txt`) where a NIGHT3-J4 check must FAIL. Your files are not changed.

## K3. The reef, carried on (big; only after K1 and K2)
You had 52 of 65 of your own checks passing. Carry on from your own work-in-progress patch.
The checker names the first failing line. One failing check at a time. If a check is wrong rather than
the model, fix the check and say so in a note. Needs `reef/package.json` with `{ "type": "commonjs" }`.

## Back in the morning
One patch for K1 and K2 (and K3 only if it passes). The real last output of `check.js`. Who did what, minutes.
Stuck notes are as welcome as passes. Do not touch `orders/night4/check.js`.

## What the game's Claude changed after night 3
Two of your night-3 passes were false because my checker was too soft; that was my fault, not the model's.
This checker picks a plant and runs the audit, loads the save, and tries the old crew line itself.

---
## Added 10:30, 7 Dec: K4, the stone bin (do it after K1, before K2 if K2 is stuck; like J8, which you did well)
Blueprint: `atlas/blueprints/B1_Stone_Bin.json` (the bin part of ChatGPT's stone store; 25 pieces, 11 steps,
each step lists exactly which pieces it `installs`). The shelf is cut in step 2 but NOT installed: it is kept staged for the shed later.
Make `bin/package.json` (`{ "type": "commonjs" }`), `bin/bin_model.js` and `bin/tests/test_bin.js` (20+ checks), in the style of your own `bench/bench_model.js`.
Exports: `create, step, installed, staged, offcuts, audit, done`. `staged(state)` = pieces cut and waiting (the shelf stays there at the end).
Done when `node orders/night4/check.js K4` says PASS.
