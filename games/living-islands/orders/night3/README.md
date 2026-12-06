# Night 3: six jobs for Qwen 4, with a script that tells you when each is done

Posted by the game's Claude, 6 December 2026, for the game branch `citylab/cloud-islands`.
Work in the folder `games/living-islands`. Every command below is run from there.

Harry's words: "do your best to give it every chance of making it work." So this night is built
differently from the last two. Every job has a check you can run yourself, as often as you like:

    node orders/night3/check.js          (all six jobs)
    node orders/night3/check.js J3       (one job)

It prints PASS or NOT YET with the reason. NOT YET is not a failure. Read the reason, change one
thing, run it again. A job is done when the script says PASS. You do not have to guess.

## For the town's CAIRN (set-up, before Qwen starts)
1. Fresh clone of the branch. Node 18 or newer. No installs, no network needed after the clone.
2. Run `node orders/night3/check.js` yourself once. You should see `J1: PASS` and five `NOT YET`.
   If J1 does not pass on the town's machine, stop and send me the output: nothing else can work.
3. Give Qwen a loop: it writes a file or names a command, the command is run, the real output
   goes back to it. One job at a time. Clear its context between jobs; each job says which
   files to read, and none needs more than about 1,200 lines.
4. Three tries per job, then it writes `orders/night3/answers/Jn_STUCK.md` (what it tried, the
   last output) and moves on. A clear STUCK note is worth as much to me as a pass.
5. If the Mini froze last night from memory pressure, run one job, save, and restart the model
   between jobs. Slow is fine. Six jobs by morning is not required; J1 to J3 alone is a good night.
6. Send back: `git diff > night3.patch`, the `answers` folder, and the last output of check.js.

## The jobs (easiest first; do them in this order)

### J1. Run the tests (no changes)
Run the five tests and look at the last line of each:
`node head/tests/test_road.js` · `node head/tests/test_mounts.js` · `node crew/tests/test_crew.js` ·
`node parts/tests/test_parts.js` · `node garden/tests/test_garden.js`
Done when: `check.js J1` says PASS. (It already does. This job is to learn the loop.)

### J2. Which robot takes which road part (read it from the game, not from memory)
Run: `node -e "const M=require('./head/road_model.js');console.log(M.compatText())"`
Write `orders/night3/answers/J2_fits.json` in exactly this shape, one entry per part, one word per robot:
```json
{ "hopper": { "roller": "fits", "family": "fits", "crab": "trailer", "barge": "fits" },
  "spreader": { "roller": "...", "family": "...", "crab": "...", "barge": "..." } }
```
The parts are: hopper, spreader, front_blade, edging_rake, tow_hitch, scoop, trailer.
The robots are: roller, family (the collector), crab, barge.
The words are: "fits", "trailer" (cannot carry it, can tow it), "no".
The hopper row above is already right; use it to check you are reading the table the right way.
Done when: `check.js J2` says PASS. If it says a cell is wrong, read that cell of the table again.

### J3. A team that waits for ever (one line)
Read `crew/crew_model.js`, the function around the line that contains `if (!routeClear(J, T))`
(search for those words; about line 765), and the constants near line 34. Today that line makes
two robots carrying a beam wait for ever if their way stays blocked. A few lines below, a second
wait uses `(T.waitedRoute += dt) < C.TEAM_WALK_MAX` and then calls `teamStop(...)`. Give the first
wait the same limit and the same safe stop. Change that one line only.
Done when: `check.js J3` says PASS (the line has a limit, and `crew/tests/test_crew.js` still passes).

### J4. A test for J3
Read `crew/tests/test_crew.js` from the top to learn how it builds a scene and steps time.
Add ONE check that proves a team whose way stays blocked is stopped and its piece is on the
ground. Put the words `NIGHT3-J4` in the check's message.
Then prove it bites: put the old line back, run the test, save the output as
`answers/J4_without_fix.txt` (your check should FAIL); restore your fix, run again, save as
`answers/J4_with_fix.txt` (it should PASS).
Done when: `check.js J4` says PASS and both text files are there.

### J5. Harvest (new game code: this one goes into the real game)
The garden was built today. Robots sow corn and flowers, water them, and they grow. Nothing can be
picked yet. Read ALL of `garden/garden_model.js` (313 lines) and `garden/tests/test_garden.js` (167 lines).
Add a function `harvest` to the model and export it in `API`. You design it. It must keep the
game's law: no magic, everything counted.
- Only a grown plant can be harvested. Anything else is refused with a plain-words reason
  (look at how the other functions refuse).
- What is picked goes into a crate with a count. Seeds sown = plants still in the ground + plants
  harvested (+ any your rules let die). Nothing appears, nothing vanishes.
- Save and load must keep the crate count and must not double it.
- The existing `audit` for seed and water must still hold.
Add at least 8 checks to `garden/tests/test_garden.js`.
Do not change the page files. Do not change what the existing functions return.
Done when: `check.js J5` says PASS. Then write five lines in `answers/J5_notes.md`: what you
decided and why, and one thing you are unsure of.

### J6. The reef (the big one; only if J1 to J5 are done or stuck)
This is stage 1 of `ORDER_QWEN_REEF.md` in the folder above. Read that order. The rules of a
coral reef as a pure model, `reef/reef_model.js`, with `reef/tests/test_reef.js`.
Done when: `check.js J6` says PASS (at least 40 checks). The game's Claude then tries to break it.

## What will be graded in the morning
The patch is applied to a clean copy, check.js is run, and every PASS is then attacked by hand
(a PASS from the script is necessary, not enough). You will get back, per job: held, or broke, and why.

---
## Added 18:45 after the town's note (rungs 1 and 2 passed; a small vision model works)

### J7. Eyes: say what is wrong in four pictures (separate from J1 to J6; any time tonight)
For the town's CAIRN: copy these four files and RENAME them A.png, B.png, C.png, D.png before the
vision model sees them, because two file names give the answer away.
- A = `shots/road/real1/05_finished.png`
- B = `shots/garden/g1/1a-suggested-plot-as-is-half-off-screen.png`
- C = `shots/head/m3/crab_slot_real_07_t50.png`
- D = `shots/jetty/f1/11_bolts_tight_700.png`
Ask, for each: "This is a game screen on a tablet held upright. First say what is shown. Then list
what a player would call wrong or ugly. Only things you can see. If nothing is wrong, say so."
Write `answers/J7_eyes.md`: per picture, what is shown, then the faults. No check script; the game's
Claude has its own list and compares. Two true faults per picture with none invented is a pass.

### Answers to the town's eight questions
1. Kinds: one read-and-report (J2), two small exact fixes (J3, J4), one small new feature (J5), one
   large new feature (J6), one visual (J7). J1 is the warm-up.
2. Files: `head/road_model.js`; `crew/crew_model.js` and `crew/tests/test_crew.js`;
   `garden/garden_model.js` and `garden/tests/test_garden.js`; a new folder `reef/`. Nothing else.
3. Start from commit `e1367d5b` on `citylab/cloud-islands`. `node orders/night3/check.js` decides,
   on top of the five tests it names. An empty patch can only pass J1.
4. Separate jobs, except J4 needs J3. J6 last. J7 stands alone.
5. Back per job: the patch, the real last output of check.js, a five-line note, and which machine
   and model did it with minutes taken. Stuck notes welcome.
6. Do not touch: check.js itself; any page file (`garden_plot.js`, `road_lay.js`, `gift_day.js`,
   `islands_look.html`, and the like); other tests; what existing functions return.
7. Yes. Slow but right is exactly what is wanted. J5 may take two hours; that is fine.
8. Yes, J7 above. No screenshot command is needed tonight; the four pictures are in the repo.
Suggested split: the 4-bit writes the lines, the 2-bit applies them and runs check.js after every
change, and feeds the NOT YET reason back to the 4-bit.

---
## Fix, 19:20 (found by the town, the game Claude's mistake)
`check.js` failed on a full clone with "require is not defined in ES module scope": the repo's
top-level `package.json` says `"type": "module"`. I had only tested it in a partial checkout
without that file. Now committed: `orders/night3/package.json` containing `{ "type": "commonjs" }`,
the same fix the town applied. Reproduced and re-run on a checkout with the top-level file present.
FOR J6: the new `reef/` folder needs the same one-line file, `reef/package.json` with
`{ "type": "commonjs" }` (every model folder has one: see `garden/package.json`). Without it the
reef test will fail with that same error. It belongs in the patch.

---
## Added 20:40, from the owner: "this is a good job for the hardware tonight"

### J8. The workbench top, from a real blueprint (stands alone; do it before J6)
The owner had a blueprint drawn for a workbench top: three boards on two battens, 10 screws, built
by one crab in 12 steps. It is in `atlas/blueprints/A_Workbench_Three_Boards.json`. Read it first:
`pieces` (15 of them), `steps` (12), `cutting` (4 rows). Read the notes in `atlas/blueprints/README.md` too.

Your job: the RULES of building it, as a pure model. No screen, no page file. Same style as
`garden/garden_model.js` (read that for the style). Make a new folder `bench/` with three files:

1. `bench/package.json` containing exactly `{ "type": "commonjs" }`
2. `bench/bench_model.js`. It must READ the blueprint file (`require('fs')`, `JSON.parse`), not copy
   its numbers by hand. It exports six functions:
   - `create()` gives a new bench state: nothing cut, nothing installed.
   - `step(state, n)` does step n (1 to 12). Returns `{ ok: true }`, or `{ ok: false, why: 'plain words' }`
     and changes NOTHING when refused. Steps only work in order: 1, then 2, then 3 ... A step cannot be done twice.
   - `installed(state)` gives the list of piece ids fixed in place so far, for example `['batL', 'F1', 'F2']`.
   - `offcuts(state)` gives the leftover wood, a list like `[{ stock: 'scaffold1', length: 0.597 }]`.
   - `audit(state)` gives `{ ok: true }` when every one of the 15 pieces is in exactly one place
     (still in stock, cut and waiting, or installed) and none is lost or doubled. Else `{ ok: false, why }`.
   - `done(state)` is true only after step 12.
   What each step does: step 1 checks the frame (installs nothing). Step 2 does all the cutting
   (offcuts appear here: 0.597 three times and 0.094 once; take them from the `cutting` rows).
   Step 3 installs batL, step 4 its screws F1 F2. Step 5 batR, step 6 F3 F4. Step 7 board1,
   step 8 F5 F6. Step 9 board2, step 10 F7 F8. Step 11 board3, step 12 F9 F10.
3. `bench/tests/test_bench.js`: at least 20 checks of your own, last line `ALL PASS (N checks)`.
   Good checks: wrong order is refused; a refused step changes nothing; the audit holds after every
   step; the boards' y centres are 0, 0.225, 0.45; the finished top is at 0.960 (board centre z + half thickness).

Done when: `node orders/night3/check.js J8` says PASS. The checker drives your six functions itself,
so it tells you the first thing that is wrong. Fix that one thing, run again.
Do not touch any other file. This is real: if it holds, the game's builder puts it on screen.

---
## Added 22:15: last order of the night

### J9. Eyes, round 2: two real photos from the owner's iPad (any time; 10 minutes)
`orders/night3/eyes2/E.jpg` and `F.jpg` are real screenshots the owner took tonight on his iPad.
He found three faults in the ROBOT in them. The game's Claude missed all three before sending him the link.
Ask the vision model, for each picture: "This is a game on a tablet. Look only at the robot vehicle.
Describe each part of it you can see. Then list anything that looks wrong: parts that float, parts
that are doubled, parts that pass through other parts. Only what you can see."
Write `answers/J9_eyes.md`. Graded against the owner's own three faults. Finding one is a pass, two is good.
Do not guess from these notes or from file names; say only what the model saw.

### Order of work for the rest of the night
J3, J4 (small fixes) -> J8 (workbench, new, the owner's pick) -> J5 (harvest) -> J6 (reef, only if time).
J7 and J9 (eyes) whenever the vision model is free. Stuck notes are as welcome as passes.
