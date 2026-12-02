# Custody ledger (The Gift, Living Islands)

One pure JavaScript module, `custody.js`, that holds the identity and custody of real items (first target: one plank) through
tender load, dock, yard bay, gripper, carry, and the cistern frame. It is not wired into the page.

## The contract

- Every item has one id, one kind, one mass and exactly one place. Nothing moves, appears or disappears without a named cause.
- Places: `water`, `tender`, `dock`, `yard_bay`, `gripper:<robotId>`, `site:<buildId>:<socket>`, `installed:<buildId>:<socket>`.
- Kinds: plank, rope, glass, metal, float, buoy, tin, shell, crate, net.
- A reservation (item + destination + the tool a robot holds) is not possession. It changes no place and no stock.
- A job goes through the contract phases in order: request, approach, align, engage, transfer, travel, align_dest, lower, release, return.
- Every call that needs a physical fact takes an explicit `witness`. A missing, unknown or non-`true` value refuses the step.
  The ledger never infers contact from an animation or a timer. Numbers: `battery` (lift needs 0.2, move needs 0.1) and
  `anchorDistance` (must be 0.05 or less) must be real finite numbers.
- Every operation validates everything first, then changes. A call that throws changes nothing and logs nothing.
- Every log line is `{n, type, cause, ...}`; `n` is gapless from 1; a cause is required on every operation.
- Completion ids (release, install, optional on transfer) are idempotent: a replay returns `{replayed: true}` and changes nothing.
  Reusing an id for something else throws.

## API (`require('./custody.js')`)

`createLedger()`, `restoreLedger(snapshot)`, `stockCounts(ledger)`, `audit(ledger)`, plus `PHASES`, `KINDS`, `TOOLS_FOR`.

Ledger methods (all take one object with a `cause`): `registerRobot`, `swapTool`, `defineBuild`, `addItem`,
`transfer` (water to tender to dock to yard_bay), `createJob`, `advance`, `abortJob`, `install`, `advanceStage`.
Reads return copies: `item`, `items`, `where`, `reservations`, `job`, `jobs`, `robots`, `builds`, `log`, `snapshot`.

- `stockCounts` gives `{planks, rope, glass, metal}` as a derived count of items in `yard_bay`. It is never stored.
- `snapshot()` is plain data. `restoreLedger` runs the same audit as live operation and rejects corrupt data
  (duplicate ids, two items in one place, a carried item with no job, a reservation that disagrees with its job, a log gap,
  a build past a stage with nothing installed, view fields on an item, and more). Reservations, phase and log numbering carry on.
- `abortJob` while carrying needs a witnessed `stableSupport` and a recorded place (`yard_bay`, `dock` or the job destination);
  without it the item stays supported in the gripper and the reservation is kept.
- Tool and material vocabulary follows the engineering `parts.json` tool ids (jaw, grapple, saddle, fork, basket, hook, magnet, clamp, suction, cradle).

## Tests and proof

Run from this folder: `node tests/test_custody.js`, `node tests/test_custody_trace.js`, `python3 mutants.py`.
Tests print `PASS:` lines and exit 1 with a plain `FAIL: <reason>` line on failure; no files, network, timers or random.

- `test_custody.js`: 15 groups covering P01 to P14, P16 to P18 as far as they are pure logic (see below), every witness key of every phase,
  atomic refusals, replay, restore at every phase boundary, 30-plus corrupt-snapshot cases, stock as a derived view.
- `test_custody_trace.js`: one plank from water to installed in the cistern frame, 18 log lines checked in order, then the same chain
  with a save and restore (through JSON) after every step, with identical results.
- `mutants.py`: 76 deliberately broken copies of `custody.js`; every one must produce a plain FAIL line.

## What is NOT proven

- No 3D contact, reach, stability, swept volume or collision. The tests supply the witness; the real page must derive it from scene transforms.
- No real device (iPad), no rendering, no video or close-up review, no frame-by-frame discontinuity check.
- Not wired into `islands_look.html` or any game file. No migration of existing stock-only saves.
- Not modelled: P07 beyond the capacity rule (a second support or robot is not a feature here), P08 and P09 team behaviour
  (shared stop, second robot alignment), P15 player-only carry, rain, tide, waste/recipes, water volume, workshop module swaps.
  A single-robot low battery stop and a witnessed set-down are covered.
