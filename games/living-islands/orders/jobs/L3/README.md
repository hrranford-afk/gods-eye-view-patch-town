# L3 SOIL: hoe and rake, done properly

Owner: "It doesn't use the hoe or the rake properly." The arm holds a real tool. The hoe breaks clods row by row.
The rake levels the row. Soil is only moved, never made or lost. Plain node, no browser.

## Files you make
1. `garden/soil_tools.js` (new file; do not change garden_model.js)
2. `garden/tests/test_soil_tools.js` (your own tests, at least 40 checks, last line `ALL PASS (N checks)`)
   (`garden/package.json` already says commonjs.)

## Numbers (export them)
3. `CELL_AREA_m2 = 0.25`, `DENSITY_kg_m3 = 1300`. So 1 kg of soil in a cell = 1000 / (1300 x 0.25) = 3.0769 mm of height.
4. `READY_SPREAD_mm = 5`.

## Functions (every refusal is `{ ok: false, why }` and changes NOTHING)
5. `createBed({ rows })` : `rows` is a list of rows; a row is a list of cells `{ kg, clods }`.
   1 to 10 rows, 2 to 20 cells per row, `kg` a number above 0 and at most 1000, `clods` a whole number 0 to 20.
   Returns `{ ok: true, bed }` or `{ ok: false, why }`. The bed is a plain object (a JSON copy must work the same).
   Keep your own copy of the cells: changing the input later must not change the bed.
6. `hold(bed, tool)` : the arm takes `'hoe'` or `'rake'` from the shell. Refused if the arm already holds a tool, or the tool is unknown.
7. `putDown(bed)` : puts the held tool back. Refused if the arm holds nothing.
8. `hoe(bed, row)` : one hoe pass along the row. Needs the hoe held and a row number that exists (whole number).
   Every cell in the row: `clods = Math.floor(clods / 2)`. Soil kg does not change. Hoe pass count for that row goes up 1.
9. `rake(bed, row)` : one rake pass. Needs the rake held, the row hoed at least once, and EVERY cell in the row with clods 2 or fewer
   (otherwise refused: "hoe it again first"). Then, with `mean` = the row's average kg BEFORE the pass:
   every cell `kg = kg + (mean - kg) / 2`, and `clods = max(0, clods - 1)`. Rake pass count goes up 1.
10. `held(bed)` returns `'hoe'`, `'rake'` or `null`.
11. `cells(bed, row)` returns a copy: list of `{ kg, clods }`.
12. `passes(bed)` returns `{ hoe: [count per row], rake: [count per row] }`.
13. `level(bed, row)` returns `{ spread_kg, spread_mm }` : highest kg minus lowest kg in the row, and that in mm (see 3).
14. `ready(bed, row)` : true only when the row has at least 1 hoe pass, at least 1 rake pass, every cell clods 1 or fewer, and spread_mm 5 or less.
15. `total(bed)` returns all the soil in kg. `audit(bed)` returns `{ ok: true }` when total equals the starting total
    (within 1e-9 of it, relative) and no cell is below 0; otherwise `{ ok: false, why }`.
16. Bad row numbers (`-1`, `1.5`, `'0'`, past the end) are refused.

## Check
`node orders/jobs/L3/check.js` from `games/living-islands`. Done only when it prints `RESULT PASS`.
