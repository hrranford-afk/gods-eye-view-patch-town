# WORKSHOP TOOL SWAP ledger (G2.2 groundwork)

Standalone, pure logic for The Gift (Living Islands). Not wired into any page. It follows the style of the tested custody, team, grow and path ledgers (`../custody/`, `../team/`, `../grow/`, `../paths/`): plain refusal reasons, validate-then-change, a gapless numbered log, snapshot/restore that rejects corrupt data, and a mutant runner.

Gate G2 asks for "one real compatible wrist/gripper or saddle, one physical rack and one genuine order through the tender catalogue. Part resides in crate, rack or on robot; swap only unloaded, parked and confirmed. Keep the old tool." The physical contract adds "no swaps while moving or carrying; replacement module must exist in rack or delivery crate" and test P14 "swap attachment while loaded: reject; unload and park first". This folder is the ledger for exactly that, and nothing more.

Three parts, each a dual node/browser file (`window.Workshop.mounts`, `.rack`, `.swap`):

| file | part | what it is |
|---|---|---|
| `mounts.js` | 1 | the mount and tool vocabulary (a small embedded copy of the proposed `parts.json` ids) and `fits(frame, mount, tool, installed)`: pure |
| `rack.js` | 2 | the tool inventory and rack-slot ledger: parts, crates, robots, claims (reservations), counts, audit, snapshot and restore; uses part 1 |
| `swap.js` | 3 | the swap job state machine, built on the rack ledger; uses parts 1 and 2 |
| `tests/test_mounts.js`, `tests/test_rack.js`, `tests/test_swap.js` | locked tests, one per part |
| `tests/test_swap_trace.js` | one workshop day told step by step, with a save and restore after every call (repo only) |
| `mutants.py` | deliberate breaks, each must be caught by its own part's locked test |
| `package.json` | `commonjs`, because the repo root is ES modules |

Run: `node tests/test_mounts.js && node tests/test_rack.js && node tests/test_swap.js && node tests/test_swap_trace.js && python3 mutants.py`

## Contract (the owner's rules)

- A tool is a part: a unique id, a class (one of the 22 tool classes of the proposed vocabulary, or the `reducer` adapter), a mount class, a mass in abstract game load units, a condition (`good`, `worn`, `broken`). A part is in exactly ONE place: a crate, a rack slot, on a robot's mount, or in transit. Parts are added once (`addPart`) and are only ever moved: nothing is deleted or doubled.
- A robot has a serial and a wear count and the mounts of its frame (small `S`: W1, F1, D1, H1, budget 4; mule `M`: W2, F2, D2, H1, budget 9). Parts on a robot sit in a `tool` place or, for the reducer on the W2 wrist, an `adapter` place.
- Fit (part 1): wrong mount class is refused (`mount class mismatch: blade fits F1, not W1`); a frame without that mount is refused (`wrong frame class`); a drive bay is not a tool mount; a W1 tool goes on the W2 wrist ONLY with the reducer installed (`W1 tool jaw into W2 needs the reducer installed`), the reducer is a part of mass 1 counted in the load and never increases the wrist payload (`wristPayload`); the installed load plus the new tool may not pass the frame budget (`tool too heavy for the frame: 5 of 4 load units`).
- A swap is a job with phases: `reserved`, `parked`, `supported`, `unlocked`, `withdrawn`, `seated`, `locked`, `tested`, `released` (or `aborted`).
  - reserve: robot, rack slot, old tool, new tool. A reservation is NOT possession: nothing moves. The new tool must already be in the rack or in a DELIVERED crate. Two jobs may not claim the same tool, slot or robot (the slot the new tool waits in counts).
  - park: robot stationary, on the workshop ground, unloaded, power off. All witnessed.
  - support: the rack takes the old tool BEFORE the latch unlocks.
  - unlock, withdraw old (the old tool goes to the reserved rack slot: it is KEPT), seat new (a broken new tool is refused), lock (latch confirmed), test (unloaded power-on test), release.
  - abort, from any phase: the old tool back on its robot, the new tool back where it came from, the claim ended; the witness needed depends on the phase.
- Every physical fact is an explicit witness; a missing, unknown, false, text or non-object fact is refused and the reason names it. Nothing is inferred from a timer: there is no tick, update, timer or random call anywhere.
- A refused call changes nothing and writes nothing, in either ledger. A successful call writes exactly one entry in a gapless numbered log. A replayed call is refused (`already parked`).
- Taking a tool off a robot or putting one on is only possible for the job that holds the claim, by one of four exact moves (withdraw, seat, unseat, refit). The robot keeps its serial and wear whatever is moved.

## API

`mounts.js`: `fits(frame, mount, tool, installed)` returns `{ ok, reason }`; `wristPayload`, `massOf`, `mountOf`, `mountsOf`, `grossBudget`; constants `MOUNT_CLASSES`, `TOOL_MOUNTS`, `TOOL_CLASSES`, `FRAME_IDS`, `REDUCER`, `REDUCER_MASS`.

`rack.js`: `createRack({ slots, cause })`, `restoreRack(snapshot)`, `audit(ledger)`, `counts(ledger)`; the ledger has `addCrate`, `deliverCrate` (witness `crateAtWorkshop`), `addRobot`, `wearRobot`, `addPart`, `setCondition`, `remove` (to transit), `place({part, to, by})`, `placeAll({moves, by})` (all or nothing, one log entry), `reserve({job, robot, mount, slot, oldTool, newTool})`, `release({job})`, and the views `where`, `part(s)`, `slot(s)`, `crate(s)`, `robot(s)`, `claim(s)`, `counts`, `log`, `snapshot`.

`swap.js`: `createSwaps({ rack, cause })` (it uses that rack object, `ledger.rack`), `restoreSwaps(snapshot)`, `audit(ledger)`; the ledger has `reserve`, `park`, `support`, `unlock`, `withdraw`, `seat`, `lock`, `test`, `release`, `abort`, and the views `job`, `jobs`, `active`, `toolOn(robot, mount)`, `log`, `snapshot`, `rack`. `PHASES`, `STATES`, `WITNESS`, `ABORT_WITNESS` list the phases and the witness keys of every step.

| call | witness keys (all must be `true`) |
|---|---|
| `reserve` | replacementAtWorkshop |
| `park` | robotStationary, onWorkshopGround, unloaded, powerOff |
| `support` | robotParked, powerOff, rackSupportsOldTool |
| `unlock` | robotParked, powerOff, latchUnlocked |
| `withdraw` | robotParked, powerOff, oldToolOnRack |
| `seat` | robotParked, powerOff, newToolSeated |
| `lock` | robotParked, powerOff, latchConfirmed |
| `test` | unloaded, powerOnTestPassed |
| `release` | workshopClear |
| `abort` | jobStopped; plus latchConfirmed from `unlocked`; plus oldToolRefitted from `withdrawn`; plus newToolRemoved from `seated` on |

## What is proven (by the tests)

- Part 1: `fits` equals an independent oracle for every frame, mount, class and eight installed lists (3312 cases) and for 4000 seeded random installed lists; the reasons come in a fixed order (frame, mount, tool, drive bay, wrong frame class, second reducer, mismatch or reducer, weight); the vocabulary table (22 tools, their mount and mass, the reducer, frames S and M) is checked entry by entry.
- Part 2: after every call, in a 4000-call seeded random run (bad places, wrong claims, broken tools, undelivered crates mixed in), every part is in exactly one place, no part is lost or made, no two parts share a slot or robot place, a refused call changes nothing and logs nothing, counts add up, the log is gapless, serial and wear history are kept, and a restore is identical. A reservation never moves a part. A claimed part, slot, robot and the slot a new tool waits in cannot be used by anything else. Restore rejects 81 kinds of corrupt data, and four crafted ones that break exactly one claim rule.
- Part 3: the full nine-phase story with the exact place of both tools after every phase; a save and restore at every phase boundary gives the same ledger and the same single tool in one place, and carrying on from any boundary ends exactly like the straight run; every step and every abort refuses each missing, false, text, number, null and non-object witness for each of its keys, naming the key; every step in every phase is either right, a repeat (`already ...`), a skip (`must be ... first`) or after an abort (`aborted`); abort from each of the eight phases puts the old tool back on the robot and the new tool where it came from, frees the robot, and the next job runs; an interrupted swap (restore, then abort) recovers from every phase; two jobs on different robots, slots and tools run interleaved; a W1 tool through the reducer on the mule; a broken new tool is never seated but a broken old tool is kept and put back; a tool moved behind the swap ledger's back through the rack is noticed by the next call and by `audit`; 57 kinds of corrupt snapshot are rejected; a 3000-call seeded random run with restores in the middle keeps every invariant.
- `mutants.py` applies 201 deliberate breaks (42 to `mounts.js`, 85 to `rack.js`, 74 to `swap.js`); each is caught by a plain `FAIL:` line from the locked test of the part that was broken.

## What is NOT proven

- No 3D contact. The ledger trusts the witnesses: it cannot tell that the robot really is stationary, unloaded or powered off, that the rack really holds the tool, that the latch really opened or closed, or that the test really passed. Producing those witnesses from real poses and anchors (`rack_anchor`, `tool_socket`) is the physical layer's job. No clipping, floating, animation or collision check.
- "No swap while moving, carrying a load or powered" is enforced only as witnesses that must be exactly true at park and at every later physical step. A caller who lies in the witness gets the swap.
- "Interrupted swap recovers to a stable state" is an explicit `abort` with its own witnesses, called by the owner of the job. Nothing recovers by itself (there is no timer or tick); a job left open stays open and keeps its claim until someone aborts or finishes it.
- "Too heavy for the frame" is proven only inside `fits` with made-up installed lists. With the real vocabulary no legal fit reaches the budget (the fullest S carries 4 of 4, the fullest M 8 of 9), so the ledger can never show that refusal. Power draw, drive budgets (the minimum of frame and drive), terrain, marine rules, suspended loads and payload during carrying are not modelled; only the wrist payload number is exposed.
- The reducer is a part and counts in the load, but installing or removing it is not a swap job. It is fitted when the robot is set up (`addPart`) and cannot be moved afterwards. A drive change is a different job and is not here.
- A crate is "delivered" by one witness (`crateAtWorkshop`). The tender catalogue, orders, prices and delivery times are not modelled.
- A caller holding both the rack ledger and the swap ledger can call the rack with `by` set to a job name and move the job's tools out of step. The swap ledger notices (the next call and `audit` refuse) but cannot stop it. A claim made directly in the rack, with no job, also fails the swap `audit`.
- Wear is a plain counter that only `wearRobot` changes; there is no wear history list and swaps do not wear anything. Identity is the serial plus the id.
- Not wired into any page, save file or game state. The vocabulary is an embedded copy of the proposed `parts.json` ids and may drift from it. All numbers are illustrative game tokens, not engineering numbers.
- Single caller at a time: there is no locking beyond the claims, and nothing is shared between browser tabs.
- "No timer, no random" holds because no part calls one (checked by search when this folder was written); a locked test cannot read source files, so the tests do not prove it.
- One tool per mount and one robot per job. No two-robot beam job, no multi-tool strings, no tool on the hitch beyond the trailer class, no stacking.
