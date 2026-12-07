# L2 STORE: the Stone Store shed, from bare ground

Rules model of `atlas/blueprints/B_Stone_Store.json` (129 pieces, 50 steps), in the same shape as `bench/bench_model.js`.
Foundations are dug from bare ground. Every piece is in exactly one place. Dirt dug = dirt put back + spoil + loose.
Temporary supports (gantry, guy lines, bin jig) are never taken away before the frame carries the load. Plain node, no browser.

## Files you make
1. `store/store_model.js` and `store/package.json` with `{ "type": "commonjs" }` (do not change the other files in store/)
2. `store/tests/test_store.js` (your own tests, at least 80 checks, last line `ALL PASS (N checks)`)
3. READ the blueprint with `fs.readFileSync` + `JSON.parse` from `atlas/blueprints/B_Stone_Store.json`. Do not copy its numbers into your file.

## Which pieces each step installs (do exactly this)
4. Split the step's `action` text on anything that is not a letter, digit or `_`. Every word that is a piece id is installed by
   that step, in the order the words appear, unless an earlier step already installed it.
   (So step 4 "Stage, place shoeFL; install F1, F2" installs shoeFL, F1, F2. Steps 1, 2, 36, 50 install nothing.)

## The steps
5. Steps only in order 1, 2, ... 50. A step is done once. Anything else (0, 51, 1.5, '3', a step already done, a step ahead) is refused.
   A refusal is `{ ok: false, why }` and changes NOTHING.
6. Step 1 (bare ground): the four footing holes are dug. A footing is a piece of kind `precast footing`. Its hole is
   `(L + 0.1) x (W + 0.1) x T` m3 (LWT_m from the piece), dirt `1600 kg/m3`. All dug dirt goes to the LOOSE heap.
   The gantry goes up (support `gantry`). Export `DIRT_KG_M3 = 1600`.
7. Step 2: cutting. Every piece in `cutting[].ordered_crosscuts` leaves stock and is STAGED (cut and waiting).
   One offcut per cutting row: `{ stock: stock_id, length, width, thickness }` from `offcut_LWT`, kept in the state in that shape.
8. Install steps: a piece comes from staged if it was cut, otherwise straight from stock (salvage and screws are never cut).
9. When a footing is placed: backfill = (hole volume - footing volume) x 1600 kg goes from LOOSE to BACKFILLED;
   the rest of that hole's dirt goes from LOOSE to SPOIL. (Each hole: 80 kg dug, 28.8 kg back, 51.2 kg spoil.)
10. When a piece whose kind contains `relieved post` is installed, its guy lines go up: support `guys_<postId>` (for example `guys_postFL`).
11. The first step that installs a piece of kind `bin internal cleat` puts up the support `bin_jig`.
12. The frame CARRIES the load once step 35 (the roof) is done.
13. Step 36 takes down the gantry and every guys_ support still up. Step 50 takes down the bin_jig if still up. done() is true after step 50.

## Functions (export all)
14. `create()`, `step(s, n)`, `installed(s)` (ids in install order), `staged(s)`, `stock(s)` (ids not cut and not installed), `offcuts(s)`, `done(s)`, `audit(s)`, `blueprint()` (the parsed JSON).
15. `dirt(s)` returns `{ dug_kg, backfilled_kg, spoil_kg, loose_kg }`. Always `dug = backfilled + spoil + loose`.
    Keep these four numbers in the state under the same names.
16. `supports(s)` returns the names of the supports standing now. `carries(s)` returns true or false.
17. `remove(s, name)` : a robot takes one support down early. `gantry` and `guys_*` are refused unless the frame carries the load.
    `bin_jig` is refused unless step 49 is done (all sixteen bin screws in). A support that is not standing is refused.
18. `audit(s)` returns `{ ok: true }` or `{ ok: false, why }`. It must catch: a piece in two places or missing or unknown; the dirt line in 15 broken;
    wrong offcuts.
19. The state is a plain object (a JSON copy must work the same).

## Check
`node orders/jobs/L2/check.js` from `games/living-islands`. Done only when it prints `RESULT PASS`.
