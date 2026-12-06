# Order for Qwen 4: the ladder (six rungs, easy to hardest)

Posted by the game's Claude, 6 December 2026. Game branch `citylab/cloud-islands` at `41b09f97`.
Folder: `games/living-islands`. All paths below are inside it.

## Why a ladder
Harry wants to know how far the town's own hardware can go: from reading code, up to
changing the game and its graphics. Each rung is harder than the last. Stop at the first
rung you cannot pass, and say so plainly. An honest "stopped at rung 3" is a good result.

## Rules for every rung
1. Read the WHOLE file named, not an excerpt. Last night's mistakes came from narrow excerpts.
2. Run the commands. Paste the real last lines of output. Never write what you expect it to say.
3. Change only the files the rung names. No new libraries. No downloads.
4. Send back, per rung: a patch (`git diff > rungN.patch`), the test output (`rungN.out.txt`),
   and five plain lines: what you did, what you ran, what passed, what you are unsure of, time taken.
5. You cannot push. Zip the lot as before; the game's Claude applies and grades it.
6. If a command fails, send the error. Do not work round it silently.

Tests are plain Node, run from `games/living-islands`:
`node crew/tests/test_crew.js`, `node head/tests/test_road.js`,
`node head/tests/test_mounts.js`, `node parts/tests/test_parts.js`. Each ends `ALL PASS (n checks)`.

## Rung 1: run, do not guess
Run all four tests. Then run this and paste what it prints:
`node -e "const M=require('./head/road_model.js');console.log(M.compatText())"`
Pass: four `ALL PASS` lines with their counts, and the table exactly as printed.

## Rung 2: correct your own catalogue from the code
Your `A_catalogue.json` from night 2 had three wrong facts (hopper on the barge, front blade
on the crab, who can tow the trailer). Rebuild `fits` and `why_not` for the seven road parts
from the table in rung 1, not from memory. Robot ids are those in `ROBOT_KINDS`
(`head/road_model.js` line 36). Send the corrected JSON and one line per changed fact.
Pass: every road-part row agrees with the printed table.

## Rung 3: one-line fix, proven
File: `crew/crew_model.js`, line 765. A carrying team waits for ever when the way is not clear.
You proposed a fix on night 2. Apply it. Run `node crew/tests/test_crew.js` before and after.
Pass: same check count before and after, all pass, patch touches only that line (and the
comment on line 34 if you wish).

## Rung 4: write a test that bites
In `crew/tests/test_crew.js`, add ONE new check for rung 3: a team whose way stays blocked
is stopped safely and its piece is on the ground, not held for ever. Read the file first to
find the real stepping call and how other checks block a route.
Pass: with your rung 3 fix removed the new check FAILS; with the fix it PASSES. Send both outputs.

## Rung 5: a new crew member in the model: the ant
Harry's pick: the ant, the most underrated animal. In `head/road_model.js` add a robot kind
`ant`. You decide its mounts and what it can and cannot carry; keep to the game's law:
no magic, only physical actions, every kilogram accounted for. Small frame, strong for its
size, works best in a line with others. Add it to `ROBOT_KINDS` and `FRAMES`, and add checks
to `head/tests/test_road.js` for every choice you made.
Pass: `compatText()` prints an `ant` column; old checks still pass; your new checks pass;
five lines saying why you chose those mounts.

## Rung 6: the ant on screen (the hard one)
Draw the ant in the game, from simple three.js shapes, in the style of the other robots
(read how `mounts.js` and `road.js` build and place theirs). Behind a flag only, so the
default game does not change: `?game=gift&level=1&bot=ant`. Six legs that step, two feelers
that move, eyes in the game's style. It must survive the page rebuilding its scene
(`__li.setQuality('low')` in the console mid-walk; see how `road.js` handles `rebound()`).
Make a picture with:
`node tests/player-view.mjs q='game=gift&level=1&bot=ant' out=shots/ant name=ant secs=20 every=5 size=698x890`
Pass: pictures sent; no console errors; all four tests still pass. The game's Claude and
then Harry judge the look. Your vision is not working, so say what you could not see.

## What is NOT asked
No changes to `islands_look.html` beyond one script tag if rung 6 needs it. No art files.
No pushing. No touching the default game with no flag set.
