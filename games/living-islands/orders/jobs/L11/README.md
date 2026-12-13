# L11 RAILWAY: the robots lay the World 99 cliff railway, piece by piece

Plain node, no browser. The route is the surveyed World 99 line from the landing up to the shelf (20 m long, about 4 m rise; from the owner's handover pack "02 World 99 Repair Yard", World_99_Integration_Plan.json). This job is the RULES: every sleeper, rail, fishplate and spike is carried and fitted by a robot, in a real order, and every piece is counted. Nothing appears; nothing is laid by magic.

## Files you make
1. `rail/rail_model.js` (the model)
2. `rail/package.json` with `{ "type": "commonjs" }`
3. `rail/tests/test_rail.js` (your own tests, at least 50 checks, last line `ALL PASS (N checks)`)

## Numbers (export `RAIL`)
`RAIL = { route_m: 20, pitch_m: 0.6, rail_len_m: 5, gauge_m: 0.6, reach_m: 1.0, rail_reach_m: 2.5, spikes_per_seat: 2 }`
- Sleepers: one at every 0.6 m from 0 m: positions 0, 0.6, ... 19.8 -> **34 sleepers**, index i at i x 0.6 m.
- Rails: 5 m lengths, 4 per side (L and R) -> **8 rails**. Rail k on a side covers k x 5 m to (k+1) x 5 m.
- Joints: 3 per side -> **6 fishplates**.
- Spikes: each rail pair k needs 2 sides x 2 spikes x (sleepers under rail k). Sleepers under each rail: 9, 8, 9, 9 (the sleeper at 15.0 m sits on a joint and is spiked for both rails) -> 36 + 32 + 36 + 36 = **140 spikes**.
- The stock pile is at 0 m. Everything starts in the stock pile.

## Functions
- `create()` returns a new state (a plain object; a JSON copy must work the same). Crab at x = 0, carrying nothing.
- `act(s, action, arg)` returns `{ ok: true }` or `{ ok: false, why: '<plain words>' }`. A refused act changes NOTHING (not even history).
- `view(s)` returns `{ x, carrying: { sleeper, rail, fishplate, spike }, stock: { sleeper, rail, fishplate, spike }, levelled, sleepers, rails: { L, R }, gauged, spiked, plates, open }`
  - `levelled` and `sleepers`: how many sleeper beds are levelled / sleepers laid (always from 0 upwards, in order).
  - `rails.L`, `rails.R`: how many rails laid on each side (in order k = 0, 1, 2, 3).
  - `gauged`, `spiked`: how many rail pairs k (from 0, in order) have been gauged / spiked.
  - `plates`: fishplates fitted. `open`: the railway passed its test run.
- `history(s)` returns the accepted action names in order.

## Actions (only these; anything else refused)
| action | arg | allowed only when | does |
|---|---|---|---|
| `move` | `{ x }` number 0..20 | not carrying a rail (a 5 m rail is carried with `rail_carry`) | crab goes to x |
| `pick` | `{ item, n }` item sleeper/fishplate/spike, n integer >= 1 | crab at x <= 0.5; stock has n; load after pick: sleeper <= 2, fishplate <= 6, spike <= 40 | moves n from stock to carrying |
| `pick_rail` | none | crab at x <= 0.5; stock has a rail; carrying no rail | carrying.rail = 1 |
| `rail_carry` | `{ x }` 0..20 | carrying a rail | crab goes to x with the rail (two-point carry: the collector takes the far end; just a rule name here) |
| `level` | `{ i }` | i == levelled (next bed) and i < 34; crab within reach_m (1.0 m) of i x 0.6 | levelled + 1 |
| `lay_sleeper` | `{ i }` | i == sleepers (next) and i < levelled; carrying a sleeper; crab within 1.0 m of i x 0.6 | sleepers + 1, carrying.sleeper - 1 |
| `lay_rail` | `{ side, k }` side 'L'/'R' | carrying a rail; k == rails[side] (next on that side), k < 4; every sleeper under rail k laid (all i with k*5 <= i*0.6 <= (k+1)*5, i <= 33); crab within rail_reach_m (2.5 m) of the rail's middle (k*5 + 2.5) | rails[side] + 1, carrying.rail = 0 |
| `gauge` | `{ k }` | k == gauged; rails L and R both have k laid (rails.L > k and rails.R > k); crab within 2.5 m of k*5 + 2.5 | gauged + 1 |
| `spike` | `{ k }` | k == spiked; k < gauged; carrying at least the spikes for rail pair k (2 sides x 2 x number of sleepers under rail k); crab within 2.5 m of k*5 + 2.5 | spiked + 1, carrying.spike - that number |
| `fishplate` | `{ side, j }` j = 1, 2, 3 (joint at j*5 m) | rails[side] > j (both rails at the joint laid); this joint not plated yet; carrying a fishplate; crab within 1.0 m of j*5 | plates + 1, carrying.fishplate - 1 |
| `drop` | `{ item, n }` | crab at x <= 0.5; carrying has n | puts them back in the stock (any item, incl. rail with n = 1) |
| `test_run` | none | spiked == 4, plates == 6, not open, carrying nothing | open = true |

Notes: sleepers under rail k: count of i in 0..33 with k*5 <= i*0.6 <= (k+1)*5 (a sleeper on a joint counts for both rails). Distances: |x - target| <= reach (inclusive, compare with 1e-9 tolerance).
At all times: stock + carrying + fitted = the totals (34 sleepers, 8 rails, 6 fishplates, 140 spikes). Nothing is ever created or lost.

## Done when
`node orders/jobs/L11/check.js` ends `RESULT PASS`, then the rounds in orders/METHOD.md (for this job: print a full worked build log of the whole railway and read it for anything a real crew would not do; print the count table after every 20 actions).
