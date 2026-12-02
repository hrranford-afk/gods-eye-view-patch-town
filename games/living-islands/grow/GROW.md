# PLANT GROWTH ledger (G3 groundwork)

Standalone, pure logic for The Gift (Living Islands). Not wired into any page. It follows the style of the tested soil and custody ledgers (`../soil/`, `../custody/`): plain refusal reasons, validate-then-change, a gapless numbered log, snapshot/restore that rejects corrupt data, and a mutant runner. Water is a separate ledger here too (a named tank, never created); it is not the soil patch's water ledger and nothing in this folder reads that one.

Files: `grow.js` (browser and node, three layers in one), `tests/test_grow.js`, `tests/test_grow_trace.js`, `mutants.py`, `package.json` (`commonjs`, because the repo root is ES modules).

Run: `node tests/test_grow.js && node tests/test_grow_trace.js && python3 mutants.py`

`order/` holds the same logic cut into three parts for the town (`seed_lots.js`, `plant_ledger.js`, `harvest.js`, generated from `grow.js` by `order/split_parts.py`), their three locked tests in `order/tests/`, and `order/mutants_order.py`. `tests/test_grow.js` is those three tests run against `grow.js`, produced by `order/make_test_grow.py`, followed by `tests/test_grow_trace.js` for the whole story. The reference parts are never given to the town.

## Contract (the owner's rules)

- Planting is optional and nothing wins automatically: there is no goal, score or victory state.
- Seeds and saplings are a finite stock with named sources. `stock[lot]` is only raised by a tender order (named, delivered once) or by a parent plant's counted harvest (`seedsFromHarvest`), and only lowered by planting. The audit checks `orders + seedsFromHarvest - planted = stock` for every lot.
- A seed lot has a suitable-soil rule (a list of surfaces plus at least 100 kg of topsoil; gravel, rubble and bedrock are never growing soil) and a water need per stage.
- Planting needs a prepared hole, suitable soil, a plot that is not protected habitat, and a witnessed hold: a seed is placed; a sapling is held by its root ball and never by the stem (`rootBallHeld` and `stemNotGripped` must both be true).
- Water is drawn from a named tank into a plant, never created. The only inflow is `collectRain` into a named tank, counted as `collected`. `origin + collected = tanks + plants + used` at all times.
- Growth happens only in discrete ticks (`tick` must be exactly the next number) under conditions the caller writes down (light, exposure, season, weather). Stages: seed, sprout, young, mature, harvestable; one stage per tick at most. Dry or exposed conditions cause a wilt (0 to 3), which is a setback that recovers one level per good, watered tick without growing in that tick. Nothing kills a plant. A plot's `shelter` (0 to 2) lowers the exposure its plant feels.
- No instant harvest: only a plant that grew to harvestable can be harvested; after a harvest it goes back to mature and must grow again; after the lot's `maxHarvests` it is spent and just rests.
- A harvest is counted (`yielded`), goes into a named store (whose capacity is shared by all its items) and saves the lot's seeds into the stock with the plant named in the log.
- A transplant moves one plant, with its identity, from a nursery tray to a plot with a prepared hole and suitable soil. A seed cannot be transplanted.
- Every call needs an `op` id and a plain `cause`, validates first and only then changes, writes one gapless numbered log entry, refuses with a plain reason and changes nothing on failure, and is idempotent on replay (same `op` and arguments returns the first result marked `replayed`). No timer, no random, no file, no network. Every physical fact is an explicit `witness`; missing, unknown or non-`true` is refused.

## API

`createGarden({plots, tanks, stores, cause})`, `restoreGarden(snapshot)`, `audit(garden)`, `waterTotals(garden)`, `checkWitness(w, keys, label)`; part 1 tables and rules `getLot`, `soilSuitable`, `waterNeed`, `ticksToLeave`, `nextStage`, `judge`, `STAGES`, `SEASONS`, `WEATHERS`, `SURFACES`, `WILT_MAX`, `LOT_IDS`; part 3 `harvest(garden, {...})`, `transplant(garden, {...})`.

Garden calls (one object each, with `op`, `cause`, and a `witness` whose keys must all be `true`):

| call | witness keys | rule |
|---|---|---|
| `tender({order, lot, count})` | orderDelivered | 1 to 50 seeds or saplings; an order name delivers once |
| `prepareHole({plot})` | dibberTouchesGround, holeClear | not protected habitat, not bedrock, no plant, no hole yet |
| `plant({plot, lot, id})` | seed lot: holePrepared, seedPlaced. sapling lot: holePrepared, rootBallHeld, stemNotGripped | hole, suitable soil, not protected, stock of at least 1 |
| `water({plant, tank, litres})` | waterFlowing, nozzleOverPlant | from the named tank, up to the lot's water cap |
| `collectRain({tank, litres})` | rainFalling, inletOpen | 1 to 1000 L, tank must have room, counted as collected |
| `tick({tick, conditions})` | clockTicked, conditionsRead | the next tick number only; plants in id order |
| `harvest(g, {plant, store})` | fruitInHand, storeOpen | harvestable and not spent; the store has room |
| `transplant(g, {plant, to})` | holePrepared, rootBallHeld, stemNotGripped, carrierClear | nursery tray to a plot with a hole and suitable soil |
| `transact(spec, mutate)` | none | the one door every change goes through: changes a copy, audits it, then commits and logs |

Views return copies: `getTick`, `getPlot(s)`, `getPlant(s)`, `getTank`, `getStore`, `getStock`, `getOrders`, `getYielded`, `getWater`, `getLog`, `snapshot`.

The four seed lots (sunbean, moonkale, hearthmint, shorepine) and every number in them are illustrative game tuning, not agronomy.

## What is proven (by the tests)

- The seed-lot table is checked field by field, and `judge` is checked against a written oracle over the full grid (4 lots x 5 stages x watered x light x exposure x season x weather = 12800 cases, every verdict).
- The tick rules are checked against an independent model over 160 seeded ticks of six plants in different lots, plots and shelters (stage, progress, wilt, water and water used compared after every tick), plus exact hand-written cases: dry seed holds, dry sprout wilts, wilt capped at 3 and recovered one level per tick without growth, one stage per tick, harvestable and spent plants wait, shelter changes the verdict, the order plants were added never matters.
- Every changing call refuses a missing, false, text, number, null, `{}` or `[]` witness, each witness key missing or not `true`, a blank cause and a bad op id, leaving the snapshot byte-identical and the log unchanged; the same call then succeeds with a good witness.
- Seeds and saplings only come from tender orders and parent harvests: in the long seeded runs `stock + planted = ordered + saved from harvests` is checked after every step; planting with an empty stock is refused. Water is conserved after every step, rain being the only source. Harvest counts always equal what the stores hold.
- Replay: every call type repeated with the same op id returns the first result marked `replayed`, changes nothing, also after a restore; the same op with other arguments is refused; an op id that was only refused can be used again.
- Atomicity: `transact` refuses a change that throws, one that would invent water, a seed or break a plant, and leaves everything byte-identical; the caller cannot reach the live state through the copy it was given or the result it gets back.
- Restore rejects 70+ kinds of corrupt data in the ledger tests (plus 20 harvest and transplant specific ones), several of them written so that only one rule can catch them: invented or lost water, invented or lost seeds, harvests that no plant gave, plants and plots that disagree, plants on rubble or protected ground, stores over capacity, log gaps, repeated ops, missing fields, extra fields.
- `test_grow_trace.js` runs a 39-step story (tender orders, sowing into trays, rain, watering, two ticks, an exposed tick, recovery, two transplants, ten ripening ticks, three harvests, planting a saved seed) with exact expected values at checkpoints, the books audited after every step, seven refused pokes after every step that must change nothing, the whole step journal replayed after every step, a save and restore after every step, a restart from every saved step, and corrupt saves refused.
- `mutants.py` applies 209 deliberate breaks to `grow.js`; all 209 are caught by a plain `FAIL:` line. `order/mutants_order.py` runs the same tagged list against the three separate part files with only that part's own test: 42 of 42 breaks of part 1, 118 of 118 of part 2, 44 of 44 of part 3, and 5 of 5 breaks of part 2 that only the part 3 test can see (harvest books). Breaks that the audit alone would also catch (for example removing a check that the books rule repeats) were left out as equivalent, not counted.

## What is NOT proven

- No physical truth. The ledger trusts the witnesses; it cannot tell whether a hand really held the root ball, whether the hole really was dug, or whether water really flowed. Producing those witnesses from real tool poses is the physical layer's job.
- No page, no 3D, no meshes, no colliders, no rendering of growth stages or wilt, no sound. Not wired into any page, save file, game clock or weather system: the caller must supply the tick number and conditions, and must decide when light, exposure, season and weather are what they are.
- The browser export (`window.LivingIslands.grow`) and the three-file browser exports (`window.Grow.*`) are not exercised by the tests, which run in node only.
- Not agronomy: lots, water needs, stage lengths, exposure limits and yields are tuning guesses. Rain only reaches a plant through a tank and a person watering; there is no soil moisture, no drainage, no evaporation, no link to the soil patch's water ledger.
- Plants never leave a plot: there is no uprooting, composting, death, spreading or cross-pollination, so a spent plant keeps its plot (and a tray can only be reused by transplanting its plant out). A store can only be filled, never emptied or spent from, and tender orders never run out.
- The 4000-step style soak of the soil ledger is replaced here by 900 and 800-step seeded runs; there is no performance budget for large gardens (at most 24 plots, 6 tanks, 6 stores).
- The seed lot table is fictional and small. `judge` is a rule list, not a curve: there is no partial growth and no weather forecast.
