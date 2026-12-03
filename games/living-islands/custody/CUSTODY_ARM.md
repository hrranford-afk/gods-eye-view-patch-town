# G1 arm: a low grab and a hoisted unload (`&custody=1&arm=low`)

Opt-in on top of `&custody=1`. Nothing changes without both flags; the default look page keeps hash 8d962c0c and 88,790 triangles.
`arm=low` is a second parameter (not the existing flag alone) because the existing page test asserts the strap and bench flow and must keep passing.

## Files
- `custody_arm.js` (new): pure part (solver, finger step, hoist kinematics, witnesses) and the page part. Loaded by one line in `islands_look.html`.
- `tests/custody-arm-test.js` (30 pure checks), `tests/custody-arm-page-test.js` (software GL page test).
- Edits to existing files, all behind `LOW()` / the flag: `custody_bridge.js` (hooks, exports `LI_CUSTODY.int`), `camp_start.js` (one line: `if (s.armPose) s.armPose(r, s, dt)` in `applyBot`).

## 1. The low grab
- The plank lies on two 5 cm sleepers on the ground (no raised bench); the strap is hidden. The fingers close on both sides at the old strap's place, 0.5 m from the plank centre.
- Four joints (yaw, three pitches) are solved each frame on the real rig by a damped least squares (pad on the anchor, finger axis down, tip axis across the plank). Joints are rate limited.
- Each finger stops where it measures contact (bisection on the measured clearance). The gap witness is the measured distance between the finger faces.
- Hover 16 cm, descend 10 cm/s, lift 12 cm minimum. The robot does not walk until the plank underside is measured clear of the ground ahead (10 cm). Carry height follows the highest ground under and 4 m ahead, at 0.4 m/s.
- Set-down is closed loop on the measured plank height (8 cm/s) until the underside rests on the bracket tops; then release.
- The plank is held rigid on the tip frame (`holdPlank`) because the collector body is scaled unevenly.

## 2. The unload from the tender
- At the beach landing a small mast and jib hoist stands on the boat; a landing raft floats one jib length out from it, at the berth.
- Sequence: lower, hooked (hook within 12 mm of the lift eye on the plank), lift (5 cm or more clear of the deck), swing, set (underside rests on the raft within 1 cm), then the ledger transfer tender to dock with `supportY` = raft top, then the line is freed and the jib returns.
- The ledger place stays `tender` until the plank is set; there is no job (a job needs a yard-bay item), so it is a plain transfer whose cause text carries the measurements.
- Jetty and skerry landings keep the old unload.

## Not proven / known limits
Software GL only, one seed, no device or frame rate. The abort path of the hoist (`back-*` phases) is untested. No rope or sling model is drawn. The raft stays moored at the berth. The dock-to-bay carry is still the old hand carry. The stabilising feet of the stock robot are still used at the bench. The errand is not saved mid-carry. Some log texts still say "strap".
