# Team carry ledger (The Gift, Living Islands, G2.1 groundwork)

One pure JavaScript module, `team.js`, that holds the custody of one long load (first target: a long beam) carried by two or more
supports (robots, or the player). It is a sibling of the custody ledger in `../custody/` and follows its style. It is not wired into
the page, and it does not edit or require the custody ledger.

## The contract

- One object, one custody record. A load has one id and exactly one place. A team job is the single custody record for that load,
  with many named support anchors (for example `front` and `rear`, each with an offset along the load and a share of its mass).
- Places: a defined support site (`yard_bay`, `dock`, `trestle`, ...), or `team:<jobId>` while the team carries it. Nothing is teleported,
  deleted or copied; the log shows every move of the load as `from` and `to`.
- Assign and reserve first. `createTeamJob` assigns a carrier to every anchor and reserves the load, the destination and every carrier
  in one step. A reservation is not possession: the load stays where it is.
- All required supports must engage. Lift needs every support engaged, with its own witness.
- One shared pose. The job holds one pose (`pose.s`, `pose.heading`). Each support target is derived from that pose and its anchor offset
  (`targetOf`). Each support witnesses its own `targetError` (at most 0.05); the robots are never animated independently.
- Swept route. A route is `{length, turns}`. The corridor must be at least the swept width (the widest of load and carrier, plus a margin on
  each side). If the route has turns, `turnClearance` must cover the whole swing of the load length. The numbers come in as witness.
- Slowest capable speed. `commandedSpeed` may not exceed the slowest support (`teamSpeed`). The player is a slow support.
- One robot alone cannot lift a long beam. A load longer than 2.0 must be defined with at least two anchors, and a job must name a carrier
  for every anchor. `createTeamJob` (and the read-only `explainLift`) say why in plain words, for example
  "load beam1 needs 2 supports (front, rear) but only 1 assigned: a second support is needed". Other failed combinations also give a reason:
  wrong tool, capacity share too big, one carrier on two anchors, carrier already reserved, the rules forbid the player.
- Too far or misaligned means wait. `approach` needs every support within 1.0 of its anchor, `align` needs every anchor within 0.05.
  A refusal changes nothing; no part of the team moves early. Phases are strictly in order.
- Low battery or lost traction (P09). `reportFault` (needs a witnessed battery below 0.1, or `tractionLost: true`) pauses the whole job.
  A paused job refuses every step, advance and release. Then either:
  - `lowerToSupport` (witnessed: site reachable, destination support, stable target, supported while lowering, distance at most 2.0) sets
    the same load down on a recorded support. The job becomes `setdown`, the exact site, phase and progress are recorded, and the reservation
    (load, destination, every carrier) is kept. `secureLoad` (witnessed) then frees the carriers but keeps the load and destination reserved.
    `recoverJob` later assigns carriers again (the same checks as creation, possibly different robots) with a new route, and the job restarts from
    `request` at the set-down site. The job keeps its id, so there is one custody record and one credit.
  - If safe lowering is not witnessed, the call is refused and the team stays paused and supporting the load "until rescue". `resume`
    (fault cleared, every support witnessed healthy) continues the same carry.
- Abort (blocked route). A blocked swept route refuses the step with a readable reason. `abortJob` of a carried load needs the same witnessed safe set-down;
  without it the load stays supported. After an abort every reservation is dropped, the load stays where it was set down, and a new job may carry it later.
- Release. Supports are released one at a time with `releaseSupport` (needs a completion id and a witness), only after the load rests on its
  destination support. Releasing in transit is refused. When the last support is released the job is at `release`; `advance` to `return` finishes it.
- Tool swap. `swapTool` is refused while the carrier is reserved, loaded, paused or set down (until the set-down is secured).
- The player is a support kind (`kind: 'player'`, tool `hands`) with its own limits: capacity at most 1.5, speed at most 0.5, the load must
  allow the player (`allowPlayer`), a visible hold action (`holdActionVisible`) is witnessed at every phase, `stamina` replaces `battery`, no traction.
- Every physical fact arrives as an explicit `witness` argument. A missing, unknown or non-`true` value is refused; numbers must be real finite
  numbers within limits. The ledger never infers anything from a timer. Per-support facts live in `witness.supports.<anchor>`; a missing support
  entry means the team waits, an entry for a support that is not in the job is refused (no phantom support).
- Every operation validates everything first, then changes. A call that throws changes nothing and logs nothing.
- Every log line is `{n, type, cause, ...}`; `n` is gapless from 1; a cause is required on every operation.
- Completion ids (every `releaseSupport`, optional on `advance`) are idempotent: a replay returns `{replayed: true}` and changes nothing.
  Reusing an id for something else throws. A finished job gives one delivery (`delivered()`); a replay never gives a second credit.

## API (`require('./team.js')`)

`createTeamLedger()`, `restoreTeamLedger(snapshot)`, `audit(ledger)`, `sweptWidth(load, hasTurns, carrierWidths)`, plus the constants
`PHASES`, `KINDS`, `TOOLS_FOR`, `NEAR`, `ANCHOR_TOL`, `POSE_TOL`, `BATTERY_LIFT`, `BATTERY_MOVE`, `SOLO_LENGTH`, `SWEPT_MARGIN`, `MAX_LOWER_DISTANCE`,
`PLAYER_MAX_CAPACITY`, `PLAYER_MAX_SPEED`. Dual export: `module.exports` in node, `window.LivingIslands.team` in a browser.

Ledger methods (all take one object with a `cause`): `registerCarrier`, `swapTool`, `defineSite`, `addLoad`, `createTeamJob`, `advance`
(approach, align, engage, lift, carry, align_dest, lower, return), `step` (distance along the route while in `carry`), `releaseSupport`,
`reportFault`, `resume`, `lowerToSupport`, `secureLoad`, `recoverJob`, `abortJob`.
Reads return copies: `load`, `loads`, `where`, `carriers`, `sites`, `reservations`, `job`, `jobs`, `log`, `snapshot`, `targetOf`, `teamSpeed`,
`delivered`, and the read-only `explainLift(loadId, assign)` that returns `{ok, reason}`.

Job status: `active`, `paused`, `setdown`, `done`, `aborted`. Phases: request, approach, align, engage, lift, carry, align_dest, lower, release, return.

`snapshot()` is plain data. `restoreTeamLedger` runs the same audit as live operation (one place per load, no phantom beam, reservation equals job,
one carrier in one job, load at the place its phase requires, pose inside the route, engaged flag and releases match the phase, fault and set-down
records match the status, gapless log). Reservations, completions, pose, recovery count and log numbering carry on.

## Tests and proof

Run from this folder: `node tests/test_team.js`, `node tests/test_team_trace.js`, `python3 mutants.py`.
Tests print `PASS:` lines and exit 1 with a plain `FAIL: <reason>` line on failure; no files, network, timers or random.

- `tests/test_team.js` (16 groups): registration and limits, P07 (one support cannot lift a long beam, readable reasons), P10 (two jobs, one beam),
  every witness key of every phase (shared and per support, missing, false, unknown, phantom), P08 (wait, no premature movement), carry
  (shared pose, slowest speed, swept width, turns, steps), release rules, P09 (fault, shared stop, supported lowering, until rescue, secure, recover),
  blocked-route abort, the player as a support, tool swap, 60-plus corrupt-snapshot cases, copies, log, exact boundaries.
- `tests/test_team_trace.js` (8 passes): a full two-robot beam carry, a low-battery shared stop with supported lowering and later recovery
  by a third robot, a blocked-route abort with a later job, and duplicate completion replays; the first three each run twice, straight and with a
  save and restore (through JSON) after every single step, and must end identical.
- `mutants.py`: 210 deliberately broken copies of `team.js`; every one must produce a plain FAIL line.

## What is NOT proven

- No 3D contact, reach, stability, swept volume or collision. The tests supply the witness; the real page must derive it from scene transforms
  (support engaged, anchors aligned, route swept clear, destination support, battery, distance, corridor width, turn clearance).
- No real device (iPad), no rendering, no video or close-up review, no animation, no frame-by-frame discontinuity check.
- Not wired into `islands_look.html` or any game file, and not joined to the custody ledger. The load here is a separate record; migrating a
  plank or beam from `custody.js` into a team job (and keeping one credit across both ledgers) is future wiring.
- The pose is one dimensional (distance along a route plus a heading). Real routes, curves, waypoints and the per-turn swing are reduced to a single
  `turns` count and two witnessed clearance numbers. Heading never changes in the model.
- Numeric limits (0.05, 0.1, 0.2, 1.0, 2.0, 0.25 margin, player 1.5 and 0.5) are proposals, not engineering ratings.
- Not modelled: rain, tide, a rescue that swaps a failed robot in the middle of a carry (only resume after a witnessed fix, or lower and recover),
  more than one load per team, a trolley or gantry for a player-only heavy job (that is a later tool), tool compatibility beyond the beam, plank,
  pipe and crate vocabulary, and handoff between two teams.
- Rules that cannot be turned into pure tests: that the support animation really matches the hold action, that robots do not clip through the beam,
  that the combined swept footprint seen in the scene equals the witnessed corridor numbers, that nothing is "floating", and that a human sees a
  readable reason in the interface (the ledger only supplies the sentence).
