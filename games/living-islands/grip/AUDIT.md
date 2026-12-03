# The grip: audit of what was there before

Read from the code and measured on the live page (headless chromium, software GL). Branch base `e354876c`.

## How a crew robot "picked up" a piece before (`&crew=1`, no grip)

| What | Where | What it did |
|---|---|---|
| Carried piece | `crew.js` `hold()` and `drawPieces()` (`pl === 'hand'`) | Pinned at a fixed point 0.42 m ahead of the robot and 0.95 m up. No link to the arm. |
| Pick | `crew/crew_model.js` state `pick`, `PICK_T` 1.4 s | A timer. When it ends the piece's place becomes `hand:<robot>`. On screen the piece pops from the ground to the fixed point. |
| Drop | state `drop`, `PLACE_T` 1.4 s | A timer. When it ends the piece pops to the intake slot or the heap slot. |
| Arm | `crew.js` `poseArms()` | Three fixed joint poses (`reach`, `carry`, `lower`). Not solved to any point. |
| Turning | `crew_model.js` `walk()` and `face()` | `yaw = atan2(...)` in one step. |
| Beam (two robots) | `crew.js` `pl === 'team'` | Drawn on the ground until the model says `team`, then 0.9 m up in one frame. The lift number (`p.lift`) was not drawn while the place was still `shore`. On the heap it snapped to a heap slot. |
| Tool | none | No tool head of any kind. |

`crew.js` says this itself in its header ("HONEST: the arm pose is a posed pair of joints, not a solved reach; the carried piece is attached to the robot's front, not gripped").

## Which robots have an arm

Measured on the three camp robots the crew uses (node `robot_<i>`):

| Robot | Arm mesh | Evidence |
|---|---|---|
| family (r0) | yes | `arm_base`, `arm_mid`, `arm_tip` are meshes at different places: base to mid 0.37, mid to tip 0.31 (local units). |
| roller (r1) | no | `arm_base`, `arm_mid`, `arm_tip`, `finger_l` all sit at one point (0, 0.429, -0.28). Empty nodes, nothing to pose. |
| crab (r2) | no | Same: all at (0, 0.354, 0). It has two claws (`claw_l`, `claw_r`) that the camp uses for its sort animation. |

So before the grip, a roller or a crab carried a piece that floated in front of it with nothing holding it.

## Sizes (this matters for every offset)

| | no polish | `&polish=1` |
|---|---|---|
| World scale of a robot node | 2.08 (1.6 x 1.3 from `physical.js`) | 2.60 (x 1.25 from `polish_robots.js`) |
| family, bounding box in metres | 2.46 x 1.41 x 2.57 | 3.07 x 1.76 x 3.21 |
| roller | 2.91 x 2.09 x 3.21 | 3.64 x 2.61 x 4.02 |
| crab | 3.31 x 1.44 x 3.07 | 4.14 x 1.80 x 3.84 |

A plank is 1.4 m. The robots are big next to the pieces. The crew model stands a robot 1.15 m from a piece (`STAND`), which is inside the footprint of a roller. The grip layer therefore moves the robot to the distance its arm needs (see GRIP.md, "shuffle").

## The family arm's reach

Measured with the solver in `grip_view.js` (`__grip.rigProbe`), tool axis straight down, on flat ground at scale 2.08:

- From 0.5 m to 1.4 m out from the robot's centre, at wrist heights 0.2 m to 1.0 m: reached.
- Up to 1.5 m high the reach shrinks to 1.1 m out.
- Beyond 1.5 m out: not reached.

## The owner's atlas sheet 03 (tool heads)

The four tool kinds (timber grapple, padded gripper, suction cups, magnet) follow the sheet's idea. The sheet gives no measurements that this code could read, so every number in `grip_model.js` is this file's own and is marked PROPOSAL where it is a guess (mass limits, magnet force, vacuum threshold).

## Things found and left alone

- The crew model's `STAND` distance and its instant `yaw` are model logic. Another branch (`g-fix-crew`) is changing the crew model. The grip layer does not edit `crew_model.js`.
- `crew.js` draws glass as a small bottle. With the grip on, glass is a flat pane (36 x 28 cm) so that four cups have a face to seal on.
- The stock heaps are drawn by `physical.js`. With the grip on, the crew's own pieces stay where the tool set them, at the foot of the heap.
