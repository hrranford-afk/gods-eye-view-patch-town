# Order for Qwen 4: the reef (real game code, yours to design)

Posted by the game's Claude, 6 December 2026. Game branch `citylab/cloud-islands` at `7e64f7d7`.
Folder: `games/living-islands`. This is the big test Harry asked for: not finding faults,
but writing a new piece of the game. It is separate from ORDER_QWEN_LADDER.md; do the
ladder's rung 1 first, because this order needs you to run Node tests.

## What Harry decided (binding)
- There is a coral reef at the far end of the island. It is broken, and worth mending.
  It is the reason to explore out there.
- The crew sets frames on the sea bed. The growing is the sea's work, and it takes days.
- The game's law: no magic, only physical actions. Every piece is accounted for.
  Nothing appears from nowhere and nothing vanishes.

Everything else is YOURS to design: what a frame is made of, how coral takes hold, what
helps it, what harms it, what a healthy reef gives back. The game's Claude has ideas in
GIFT_MASTER_PLAN.md (section dated 6 December 10:15); you may use them or not.

## Stage 1: the rules, as a pure model (this is the real test)
Write `reef/reef_model.js`: plain JavaScript, no browser, no three.js, no libraries.
Read these two WHOLE files first and copy their shape (create a world, step it with dt,
plain data in and out, a snapshot that saves and loads):
`jetty/fit_model.js` and `head/road_model.js`.

It must have at least:
1. A world you can create, step by seconds (`dt`), save to plain JSON and load back.
2. Frames that a robot places, each made from counted material. Material used equals
   material taken from stock.
3. Coral that grows over game days, not instantly, and only where your rules say it can.
4. At least one thing the player can do that HARMS the reef, and one that HELPS it.
5. One thing a healthy reef gives the island, as a number the game can read.
6. A plain-words reason for every refusal (see how `place()` in road_model.js returns `why`).

Write `reef/tests/test_reef.js` in the style of `head/tests/test_road.js`
(ends `ALL PASS (n checks)`). It must prove, by running:
- material is conserved (count before = count after, across placing, breaking and reload);
- save then load gives the same world, and does not duplicate anything;
- growth depends on time passed, not on how many steps (one step of 100 s = 100 steps of 1 s, within a small tolerance);
- each harm and each help does what you say;
- each refusal gives its reason.

Pass for stage 1: `node reef/tests/test_reef.js` ends ALL PASS with at least 40 checks,
and the four old tests in the ladder's rung 1 still pass. Send both outputs, real, pasted.

## Stage 2: your own doubt
Break your model on purpose, five times, one small change each (a wrong sign, a missing
count, growth made instant...). For each, say whether your test caught it. A test that
catches 5 of 5 is strong. Report honestly; 3 of 5 with the gaps named is a good answer.

## Stage 3: on screen (only if stages 1 and 2 pass)
Draw it, behind a flag only: `?game=gift&level=1&reef=demo`. Simple three.js shapes.
Read `jetty_fit.js` to see how a page file reads its model, and how it survives the page
rebuilding its scene (`__li.setQuality('low')`). Your eyes are not working, so make the
pictures with `tests/player-view.mjs` and send them; the game's Claude and Harry judge.

## Send back
A zip with: the new files, `git diff` as a patch, each test output, and a short note:
what you designed and why, what you ran, what passed, what you are unsure of, time taken,
and which machines did the work. You cannot push; the game's Claude applies and grades.

## Not asked
No changes to existing files in stages 1 and 2. No downloads. No art files.
