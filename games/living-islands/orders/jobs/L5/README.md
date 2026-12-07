# L5 BUILD ENGINE: one module that runs ANY blueprint

One engine reads a blueprint JSON (pieces + ordered steps with installs, tool, robot, support) and runs it step by step.
It must give EXACTLY the same results as the existing models: the bench top (`bench/bench_model.js`) and the bench frame
(`frame/frame_model.js`), and the stone bin as its blueprint says. It refuses a step when its needs are not met. Plain node, no browser.

## Files you make
1. `build/engine.js` and `build/package.json` with `{ "type": "commonjs" }`
2. `build/tests/test_engine.js` (your own tests, at least 60 checks, last line `ALL PASS (N checks)`)
3. Do not change bench/, frame/ or the blueprints. The engine takes the blueprint OBJECT (already parsed); it does not read files.

## Reading a blueprint: `plan(bp)` returns `{ ok: true, steps: [...] }` or `{ ok: false, why }`
4. Refuse when: no pieces; a piece id missing, empty or repeated; no steps; steps not numbered 1, 2, 3 ... in order;
   a step installs an unknown piece; a piece is installed by two steps; cutting names an unknown piece.
5. Which pieces a step installs:
   a. if ANY step has an `installs` list: use `installs` (a step without it installs nothing);
   b. else if ANY step has `piece_ids`: use `piece_ids` the same way;
   c. else read the `action` text: split on anything that is not a letter, digit or `_`; every word that is a piece id is installed,
      in the order the words appear, unless an earlier step already installed it.
6. The CUT step is the step with `stage_cut_stock: true`; if none, the first step whose `tool` text has the word `saw`. (Maybe none.)
   At the cut step: every piece in `cutting[].ordered_crosscuts` moves from stock to STAGED; offcuts become one
   `{ stock: stock_id, length, width, thickness }` per cutting row that has `offcut_LWT`.
   If the cut step has `stage_fixings_for: [ids]`, every joint whose FIRST piece is in that list has its `fixing` staged too.
7. Robots a step needs: each word of `ROBOTS = ['crab', 'collector', 'roller']` found as a whole word (any case) in the step's `robot` text.
8. Each plan step: `{ n, installs, cuts, robots, tool, support, check_level }` (tool and support are the step's text, '' if missing;
   check_level is true only when the step has `check_leg_heads: true`).

## Running it
9. `create(bp, { robots })` returns `{ ok: true, state }` or `{ ok: false, why }` (bad blueprint, or robots not a list of ROBOTS words).
   No `robots` given = all three on site. State is a plain object (a JSON copy must work the same). All pieces start in stock.
10. `step(state, n)` returns `{ ok: true }` or `{ ok: false, why }`; a refusal changes NOTHING. Refused when: n is not the next step
    (whole number, in order, once); a robot it needs is not on site; a piece it installs is not in stock or staged;
    it is a check_level step and the leg heads fail (rule 12).
11. Installing: from staged if the piece is staged, else from stock.
12. Leg heads (only when the blueprint has `handoff.existing_anchor_ids`): when such a piece is installed its head reading is
    `centre_m[2] + LWT_m[0] / 2`. `setHead(state, id, z_m)` replaces the reading of an installed anchor (refused otherwise).
    A check_level step needs every anchor read, highest minus lowest at most `handoff.tolerance_spread_m`, and each within
    `handoff.absolute_tolerance_m` of `handoff.head_z_m` (allow `Number.EPSILON` extra on both).
13. `installed(state)` (in install order), `staged(state)`, `stock(state)`, `offcuts(state)`, `done(state)` (true after the last step),
    `audit(state)` (`{ ok: true }` when every piece is in exactly one place), `needs(state, n)` returns `{ robots, tool, support, installs }` of step n.

## Check
`node orders/jobs/L5/check.js` from `games/living-islands`. Done only when it prints `RESULT PASS`.
