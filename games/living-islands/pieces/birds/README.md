# P6 BIRDS: gannets and puffins arrive from off-island along a path and land near the hide

Page: `pieces/birds/index.html`. Check: `node games/living-islands/pieces/birds/check.js` (never edit it). Kit and hook: `pieces/lib/README.md`.
Sources: `animals.js` (the game's gannet and puffin meshes: flyerGeo / perchedGeo, unit size, nose +x, wings along z; sizes there are real size x exaggeration E = 2.0 gannet, 2.4 puffin, so draw at REAL size here and let the game scale), `research/ANIMALS_LOOK_AND_MOTION.md` 3.2 and 3.3 (gannet about 0.9 m long, wingspan 1.7 - 1.9 m, flap-flap-glide; puffin 0.28 - 0.30 m, wingspan 0.47 - 0.63 m, whirring flutter 5 - 6.7 Hz, lands with a flare, feet down), `orders/jobs/L8/README.md` (birds come only when the bird hide is built and trees >= 3; each was offshore, flies in along a straight path from far out at sea, starts at island radius + 200 m, never pops up where the camera is looking; bird speed 10 m/s).
GUESSED (game values): the hide size and where it stands; island radius in the page.

## Spec
1. Real metres, ground y = 0. Objects named exactly: `hide` (the bird hide), birds `gannet_1`, `gannet_2`, ... and `puffin_1`, `puffin_2`, ... (each one group). At least 2 of each.
2. Wingspan (largest size of the bird group seen while it flies): gannet 1.6 - 2.0 m, puffin 0.45 - 0.65 m.
3. `state()` returns `{offshore, flying, landed, total, islandRadius}`. offshore + flying + landed = total = number of birds in the scene, at every moment. At the start all are offshore (and hidden); at the end all have landed.
4. Arrival, measured every 0.1 s:
   1. A bird first appears at least island radius + 150 m from the hide, and NOT inside the view of `__piece.camera`.
   2. Never faster than 25 m/s; never vanishes after it appeared; keeps coming in (its distance to the hide never grows by more than 0.5 m).
   3. Lands 3 - 30 m from the hide (outside a 3 m keep-out) and stands on the ground (lowest point 0 - 50 mm).
   4. No bird passes through the hide or another bird; nothing below the ground.
5. Conditions (L8): `reset({trees: 0})` -> no bird ever leaves the sea for the whole piece; `reset({trees: 3})` -> the normal run.
6. Limits refused: `act('land', {x, z})` inside the 3 m keep-out round the hide.
7. iPad: at most 100,000 triangles, 150 draw calls. 12 shots (start, far sea, first gannet close, first puffin close, approach, flock, landing, landed gannet, landed puffin, view from the hide, top, end).

## Not checked (look at the shots)
That they look and move like the game's gannets and puffins from animals.js (flap-flap-glide, whirring flutter, landing flare, folded wings on the ground); that the path reads as coming in from the sea.
