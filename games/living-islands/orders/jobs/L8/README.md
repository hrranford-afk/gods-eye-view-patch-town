# L8 WILDLIFE: animals come back because the place is cared for

Birds come when the bird hide and trees exist. Seals come back when the shore is clean. They are never made from nothing:
each one was offshore, swims or flies in along a straight path from far out at sea, and never pops up where the camera is looking.
Plain node, no browser. The island centre is at x = 0, z = 0 (top-down, metres).

## Files you make
1. `life/arrival_model.js`
2. `life/package.json` with `{ "type": "commonjs" }`
3. `life/tests/test_arrival.js` (your own tests, at least 40 checks, last line `ALL PASS (N checks)`)

## Numbers (export them)
4. `SPEED_M_S = { bird: 10, seal: 1 }`, `SPAWN_OUT_M = 200`, `SPECIES = ['bird', 'seal']`.

## Functions (a refusal is `{ ok: false, why }` and changes NOTHING)
5. `create({ island_radius_m, offshore: { bird, seal } })` : radius 10 to 2000; offshore counts whole numbers 0 to 500.
   Returns `{ ok: true, world }` or `{ ok: false, why }`. World is a plain object (a JSON copy must work the same).
   Start conditions: `{ hide_built: false, trees: 0, shore_litter_kg: 1000 }`.
6. `setConditions(world, { hide_built, trees, shore_litter_kg })` : boolean, whole number 0 or more, number 0 or more. All three needed.
7. Birds are WELCOME when `hide_built` is true AND `trees >= 3`. Seals are WELCOME when `shore_litter_kg <= 5`.
8. `step(world, { dt_s, camera })` : dt_s above 0 and at most 60.
   `camera = { pos: [x, z], dir_deg, fov_deg, range_m }`: dir 0 looks along +z, 90 along +x; fov 1 to 180; range above 0.
   Returns `{ ok: true, arrived: [ids], landed: [ids], left: [ids] }`.
9. Each step, in this order:
   a. Every ARRIVING animal moves straight toward the centre by `speed x dt_s`. If that brings it to `island_radius_m` or closer,
      it stops ON the shore circle (distance exactly the radius, same bearing), becomes PRESENT, and is listed in `landed`.
   b. Every DEPARTING animal moves straight away from the centre by `speed x dt_s`. When its distance reaches
      `radius + 200` or more it is back OFFSHORE (not listed any more, offshore count up 1) and is listed in `left`.
   c. For each species that is WELCOME and has offshore count above 0: exactly ONE animal starts ARRIVING (offshore count down 1).
      Its start point is at distance exactly `radius + 200` from the centre, and must NOT be in the camera's view.
      In view = distance from camera pos at most `range_m` AND the angle between the camera direction and the line to the point at most `fov_deg / 2`.
      If every start point is in view (try at least every 1 degree around the circle), no animal starts this step.
      It does not move in the step it starts. Give it a new id that is never used again (a string).
   d. For each species that is NOT welcome: if any are PRESENT, exactly ONE of them starts DEPARTING (from where it is).
10. PRESENT animals do not move.
11. `animals(world)` lists the animals that are not offshore: `{ id, species, state: 'arriving' | 'present' | 'departing', pos: [x, z] }`.
12. `counts(world)` returns `{ bird: { offshore, arriving, present, departing, total }, seal: { ... } }`. `total` never changes.

## Check
`node orders/jobs/L8/check.js` from `games/living-islands`. Done only when it prints `RESULT PASS`.
