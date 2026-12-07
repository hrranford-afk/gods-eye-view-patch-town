# L7 TREES: saplings from the nursery bed, growing over game days

Robots plant saplings from a nursery bed. Trees grow day by day if watered and in good soil. Every tree has its own shape
(owner: "trees look samey"). Every tree is counted: seed in, tree out, a dead tree is still counted until it is cleared.
Plain node, no browser, no random, no clock.

## Build on what is there
1. `grow/grow.js` already exists (seed lots, soils). Your file must `require('./grow.js')` and use its `SURFACES` list.
   Growing soils are `SURFACES` without `gravel`, `rubble`, `bedrock` (so: topsoil, clay, sand). Do not change grow.js.

## Files you make
2. `grow/tree_model.js` (`grow/package.json` already says commonjs)
3. `grow/tests/test_trees.js` (your own tests, at least 40 checks, last line `ALL PASS (N checks)`)

## Numbers (export them)
4. `SOIL_FACTOR = { topsoil: 1, clay: 0.6, sand: 0.5 }`, `SAPLING_DAYS = 30`, `SAPLING_HEIGHT_M = 0.3`, `DRY_DAYS_DIE = 7`.

## Shapes
5. `shape(n)` (n a whole number) returns `{ max_height_m, crown_radius_m, trunk_lean_deg, branches }`. You choose the maths, but:
   the same n always gives the same shape; max_height_m 3 to 12; crown_radius_m 1 to 5; trunk_lean_deg -8 to 8; branches a whole number 3 to 9;
   over n = 1..200 the shapes must really vary (at least 150 different pairs of (max height to 0.1 m, branches), the spread
   (standard deviation) of max_height_m at least 1.5 m, and no two neighbours n and n+1 the same).
6. Tree number k (1, 2, 3 ... in sowing order) of a forest made with `seed` gets `shape(seed x 1000 + k)`.

## Functions (a refusal is `{ ok: false, why }` and changes NOTHING)
7. `create({ seeds, seed })` : seeds 1 to 500 (whole), seed a whole number 0 or more. Returns `{ ok: true, forest }`.
   The forest is a plain object (a JSON copy must work the same).
8. `sow(forest, count)` : count whole, 1 to the seeds left in stock. Each new seedling: id `'t' + k`, state `nursery`, age 0.
9. `plant(forest, { id, soil })` : moves ONE nursery tree to the ground. Needs age_days 30 or more and a growing soil.
   In the ground: height_m 0.3, dry_days 0.
10. `day(forest, { water })` : one game day. `water` is an object `{ id: litres }` (may be empty). Refused if an id is not a tree
    in the ground, or litres is not a number 0 or more.
    - nursery trees: age_days + 1. Their height_m is `min(0.3, 0.01 x age_days)`.
    - ground trees: age_days + 1. With w = its litres (0 if not given):
      w below 2: dry_days + 1, no growth. w from 2 to 10: dry_days = 0, growth 0.01 x SOIL_FACTOR. w above 10: dry_days = 0, growth 0.005 x SOIL_FACTOR.
      height_m = min(height_m + growth, shape max_height_m). When dry_days reaches 7 the tree is `dead` (it stays, it is still counted).
    - dead and cleared trees do not change.
11. `clear(forest, id)` : a robot takes a dead tree away: state `cleared`. Refused for a tree that is not dead.
12. `trees(forest)` : list of `{ id, state, age_days, height_m, soil, dry_days, shape }` in id number order (soil null in the nursery).
13. `counts(forest)` : `{ seeds_in, stock, nursery, ground, dead, cleared }`. Always `seeds_in = stock + nursery + ground + dead + cleared`.
14. `audit(forest)` : `{ ok: true }` when the line in 13 holds and every tree is in exactly one state; else `{ ok: false, why }`.

## Check
`node orders/jobs/L7/check.js` from `games/living-islands`. Done only when it prints `RESULT PASS`.
