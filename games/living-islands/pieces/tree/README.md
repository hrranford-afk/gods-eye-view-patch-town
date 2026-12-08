# P5 TREE: a shore pine sapling that grows over game days, varied shapes by seed

Page: `pieces/tree/index.html`. Check: `node games/living-islands/pieces/tree/check.js` (never edit it). Kit and hook: `pieces/lib/README.md`.
Sources: `grow/GROW.md` and `grow/grow.js` (the plant ledger: lot `shorepine` is a SAPLING lot, start stage `young`, `ticks: [1, 1, 4, 5]`, so young -> mature after 4 ticks, mature -> harvestable after 5 more; yield `cones`; growth only in discrete ticks, one stage per tick at most; nothing kills a plant). The page may load `../../grow/grow.js` (browser: `window.LivingIslands.grow`) and should use its numbers, not copies.
GUESSED (game values, not in the repo): heights. A planted sapling 0.2 - 0.8 m; 1.0 - 6.0 m by the end of the piece (game time is compressed).

## Spec
1. Real metres, ground y = 0. Objects named exactly: `tree` (the whole plant group), `trunk` (a mesh in it). Below-ground parts must be named `root...`; cones must be named `cone...`.
2. One game day = 1 second of the piece = one grow tick. `duration` at least 9 days. `state()` returns `{day (whole ticks done), stage (grow.js stage name), seed}`. Growth may animate inside a day, but `day` and `stage` change only at whole seconds.
3. Stages follow grow.js exactly for a watered sapling in good conditions: at whole day d the stage is what `getLot('shorepine')` gives (young days 0-3, mature days 4-8, harvestable from day 9).
4. Height (top of the tree) never goes down; taller on at least 5 different days; day 0 height 0.2 - 0.8 m; end 1.0 - 6.0 m.
5. Cones only at the harvestable stage, and some cones visible then.
6. Nothing but `root...` below the ground.
7. `reset({seed})`: seeds 1, 2, 3 give different shapes (crown footprint differs by more than 50 mm between any two), every one ends 1.0 - 6.0 m tall, and the same seed always gives the same tree.
8. Limits refused: `act('tick', {days: 5})` (one tick at a time), `act('grow', ...)` (growth only by ticks).
9. At most 5,000 triangles for the tree (an island has many); page at most 100,000 triangles, 200 draw calls. 12 shots (day 0, several days, mature, harvestable, cones close, top, seeds 2 and 3, end).

## Not checked (look at the shots)
That it reads as a wind-shaped shore pine (whorls of branches, needles, lean away from the sea); bark and needle colours; dry or exposed days (wilt) are not in this piece yet.
