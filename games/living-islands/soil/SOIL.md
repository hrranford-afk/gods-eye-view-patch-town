# SOIL PATCH ledger (G3 groundwork)

Standalone, pure logic for The Gift (Living Islands). Not wired into any page. It follows the style of the tested custody ledger (`../custody/`): plain refusal reasons, validate-then-change, a gapless numbered log, snapshot/restore that rejects corrupt data, and a mutant runner.

Files: `soil.js` (browser and node), `tests/test_soil.js`, `tests/test_soil_trace.js`, `mutants.py`, `package.json` (`commonjs`, because the repo root is ES modules).

Run: `node tests/test_soil.js && node tests/test_soil_trace.js && python3 mutants.py`

## Contract (the owner's rules)

- Dry material mass is an integer number of kg. It is conserved among ground, bucket, trailer, named piles, ground deposits and the sea/sediment reservoir. It is fixed when the patch is created (`origin`); there is no call that adds or removes stock. Totals by material are checked after every operation and after every restore.
- Materials: topsoil, clay, sand, gravel, rubble, bedrock. Bedrock is never excavatable, never carried, never eroded. No operation converts one material into another (rubble stays rubble).
- Volume is not conserved. Height is derived from mass and density (loose or packed). Compaction moves mass from loose to packed in a cell; mass is unchanged and the surface drops.
- Water is a separate ledger: source `rain`; sinks `drainage`, `plantUse`, `overflow`. `rain in = water held in cells + drainage + plantUse + overflow` at all times. A cell holds at most what its dry material can retain; anything that no longer fits (full cell, or dry material removed) leaves through `overflow`, counted.
- No per-grain simulation, no timer, no random. Every physical fact arrives as an explicit `witness`; a missing, unknown or non-`true` fact is refused.
- A refused call changes nothing and logs nothing. Every call needs a plain `cause` string. The only exception to "refuse when nothing happens" is `slump`: at rest it returns `moved: 0`, changes nothing and logs nothing.

## API

`createPatch({w, h, cells, bucketCapacity=180, trailerCapacity=2000, piles:[{id,cell}], cause})` — up to 12 x 12. `cells[i] = {mass:{topsoil,clay,sand,gravel,rubble,bedrock}, packed?:{...}, coastal?, protected?}`. Returns a ledger. `restorePatch(snapshot)`, `audit(ledger)`, `massTotals(ledger)`, `totalMass(ledger)`, `waterTotals(ledger)`.

Operations (all take one object with `cause` and, except `slump`, a `witness`):

| call | witness keys (all must be `true`) | rule |
|---|---|---|
| `scoop({sweep:[{cell,kg}]})` | toolTouchesGround, groundExcavatable, withinReach | the sweep decides what leaves, top-down by layer (rubble, topsoil, sand, clay, gravel), loose before packed; protected or bed cells refuse the whole call; bedrock never leaves; full bucket refuses; a nearly full bucket takes only the room left |
| `tip({target:{cell}\|{pile}, amount?})` | bucketOverTarget, targetClear, targetVisible | bucket to a declared cell or named pile; not onto protected or planted cells |
| `loadTrailer({amount?})` | bucketOverTrailerOpening, trailerOpeningClear | takes only what fits; full trailer refuses; remainder stays in the bucket |
| `unloadTrailer({pile, amount?})` | trailerOverTarget, targetClear, targetVisible | trailer to a named pile |
| `spill({from:'bucket'\|'trailer', cell, amount?})` | spillObserved, landsOnGround | becomes a ground deposit on that cell (counted, adds to height) |
| `spread({cell})` | toolOverDeposit, targetClear, targetVisible | deposit into the ground of that cell |
| `compact({cells})` | rollerContact, rollerOnGround | up to 100 kg per cell per pass from loose to packed |
| `slump({passes=1..8})` | none (a settling step, no new physical event) | bounded (35 kg per neighbour pair per pass), conservative, loose material only, fixed row-by-row order, skips protected and bed cells, idempotent at rest |
| `erode({cells})` | wavesReachCells | coastal cells only; up to 40 kg per cell to the sediment reservoir |
| `rain({amount})` | rainFalling | even share per cell (remainder to the first cells); what does not soak in is overflow |
| `drain()` | drainagePathOpen | a quarter (rounded up) of each cell's water to the drainage sink |
| `addBed({cell})` | bedFramed, siteCleared | needs 100 kg topsoil; moves no mass; bed cells are not dug or rolled |
| `plant({cell,id})` | seedlingInBed | marks a plant in a bed; moves nothing |
| `plantUse({cell,amount})` | plantRooted | accounted water sink; only for a planted cell that holds the water |

Views return copies: `cell`, `heightMm`, `bucket`, `trailer`, `pile`, `deposit`, `sediment`, `water`, `waterInCells`, `inventory`, `log`, `snapshot`, `size`.

Densities, retention, slope limit and step sizes are illustrative game tuning, not geotechnical measurements.

## What is proven (by the tests)

- Total dry mass, by material, is equal after every operation, every restore and every step of a 4000-operation seeded random-looking sequence (with wrong witnesses and bad arguments mixed in); never negative or fractional; bucket and trailer never exceed capacity; bedrock never moves.
- Compaction changes volume (height), never mass. Slump is conservative, bounded, deterministic, never moves packed ground, never touches protected or bed cells, never changes a material, and is idempotent at rest.
- Water never appears from nowhere and never vanishes: every litre of rain is in a cell or in a named sink. Overflow is counted, including when digging or slumping reduces what a cell can hold. Cells never exceed their capacity.
- Every operation refuses a missing, false, text, number, null or non-object witness for each of its keys, and a blank cause, leaving the snapshot byte-identical and the log unchanged. There is no way to place mass without carrying it, no way to add stock, and no timer or tick entry point.
- A full dig, carry, spill, tip, spread, compact, rain, bed, plant, water use, drain, unload, slump, erode story has exact mass in every reservoir at every step; save and restore after every step gives identical results; a restore from any step followed by the rest of the story ends identically; an interrupted step changes nothing; a repeated completion is refused.
- Restore rejects 47 kinds of corrupt data (invented or lost mass, moved material, negative or fractional values, over-capacity carriers, packed above total, bad water totals, orphan plants, log gaps, extra or missing fields, oversize patches).
- `mutants.py` applies 109 deliberate breaks to `soil.js`; each is caught by a plain `FAIL:` line.

## What is NOT proven

- No 3D contact. The ledger trusts the witnesses; it cannot tell whether the tool really intersected the ground, whether the bucket really was over the opening, or whether the sweep amounts match real geometry. Producing those witnesses from real tool poses is the physical layer's job.
- No meshes, no heightfield overlay, no collider agreement, no wheel or traction response, no route-cost update.
- No iPad profiling: no frame time, no bounded active-cell budget, no dirty-region update, no sleeping regions.
- Not wired into any page, save file or game state. Persisting it with the rest of the save is future work.
- Not geotechnical: densities, water retention and slope limit are tuning guesses. Slumping is a simple neighbour exchange, not true granular mechanics. Compaction is a loose/packed split, not a continuous density.
- Drainage, rain share and the quarter-rate drain are simple rules, not hydrology. Plant growth is not modelled, only its water use as an accounted sink.
- Sediment is a one-way sink: nothing returns from the sea.
- The patch is at most 12 x 12; the 256 m window and the finer overlay are not modelled.
