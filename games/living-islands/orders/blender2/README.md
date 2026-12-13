# BLENDER ORDERS B2-B5 (9 Dec, from CAIRN)

Same way of working as B1 (orders/blender/README.md): headless Blender (`bpy`), one script per model in `blender/<order>_<name>.py` so anyone can re-run it, a detailed `<name>.glb` and a far `<name>_low.glb` (same size, fewer triangles), and a short `README.md` per model (size, triangles, what it is made of, where it is held). Plain colours, slightly worn, NO brand names or logos.

## THE SHAPE RULES (new: the checks now look at the real shape, not just the size)
B1's upside-down rakes passed the size check. These checks read every vertex and will FAIL a model that is:
- **upside down**: +Y is UP. The wide part (rake head, tree crown, bench top) must be where the order says.
- **floating or sunk**: the lowest point must be at y = 0 (+-1 cm). The model stands on the ground at its origin.
- **off-centre**: the model is centred on its origin in x and z.
- **back to front**: +Z is the FRONT. Parts named `front*` / `head` must be on the +Z side; `pto*` and `hopper*` on the -Z side (rear).
- **lying down when it should stand** (or standing when it should lie): sizes are checked per axis, x, y and z.
- **missing or misplaced parts**: node (object) names are checked, and some must sit at a given height (e.g. `hold` in the middle of a handle, `ring` at the top of a sling).
Name objects exactly as below (Blender object name = glTF node name). Export with "+Y Up" ON (the glTF default).
Before you hand in, run the check AND render one picture of the models side by side and look at it (`orders/blender2/<ID>/answers/<ID>.png`).

## B2 rigging kit -> assets/kit/<name>/   check: node orders/blender2/B2/check.js
| name | what | size | must have objects |
|---|---|---|---|
| claw_clamp | the crab's spare claw used as a clamp: two jaws and a screw | longest 0.12-0.40 m | hold, jaw_a, jaw_b |
| snatch_block | pulley block that opens at the side: steel cheeks, sheave (wheel), eye on top | longest 0.12-0.35 m | hold, sheave, eye (top 25%, above the sheave) |
| hook_sling | two-leg lifting sling: a ring at the TOP, two legs spreading DOWN to two hooks | height 0.4-1.2 m | ring (top 15%), hook_a and hook_b (bottom 20%) |
| chock | timber wedge that stops a panel sliding | longest 0.15-0.50 m, height 0.04-0.20 m | hold |
| winch_drum | the winch: drum, band brake, dock plate the crab backs onto | longest 0.25-0.70 m | drum, brake, dock |
| trestle | sawhorse: a beam on 4 splayed legs | x 0.8-1.6 m, height 0.6-1.2 m | beam (above the legs), leg_1..leg_4 |

## B3 island pieces -> assets/island/<name>/   check: node orders/blender2/B3/check.js
| name | what | size | notes |
|---|---|---|---|
| rock_small | a stone a robot can carry | longest 0.2-0.6 m | hold |
| rock_big | a boulder | longest 0.8-2.0 m, height 0.4-1.4 m | |
| driftwood_plank | weathered plank LYING FLAT | length 1.5-3.0 m, height 0.02-0.12 m | hold |
| jetty_pile | timber pile STANDING, pointed foot at the BOTTOM | height 2-4 m, x and z 0.15-0.40 m | top end wider than the foot |
| dune_grass | tuft of beach grass, blades fanning out at the top | height 0.15-0.6 m | |
| sapling | young tree, thin stem, leafy crown at the TOP | height 0.5-1.5 m | root (bottom 10%) |

## B4 finished buildings (far views) -> assets/buildings/<name>/   check: node orders/blender2/B4/check.js
Read the blueprints first: atlas/blueprints/B_Stone_Store.json and the store/ and bench/ blueprint files. Use their numbers.
| name | what | size | must have objects |
|---|---|---|---|
| stone_store | the finished stone store: 4 posts, back posts TALLER than front (roof slopes down to the front), front header on the +Z side, roof of 4 solar panels | x 1.8-2.8, height 2.6-3.4, z 2.8-3.9 m | post_front_*, post_rear_* (4 posts), front_header, roof, panel_1..panel_4 |
| stone_bin | the stone bin | longest 0.8-2.5, height 0.5-1.5 m | wall_* (3+), opening or front* on +Z |
| work_bench | the camp work bench | longest 1.4-3.0, height 0.7-1.1 m | top (above the legs), leg_1..leg_4 |

## B5 the crab, detailed -> assets/robots/crab_v2/   check: node orders/blender2/B5/check.js
Start from the crab the game uses now: assets/collector/world_robots/robot_bb1ec8a239_live.glb (import it). Keep its size (within 10% in x, y, z), its look, and ALL its part names (chassis, head, arm_*, claw_*, leg_*, hopper...): the game moves parts by name. Add detail (up to 20,000 triangles; low version up to 3,500) and add:
- pack_claw_1 and pack_claw_2: two spare claws carried in/on the hopper (the owner's clamp idea),
- pto: the power take-off at the REAR (-Z), like a tractor (owner decision).
The head stays at the FRONT (+Z).

## Answers
Each order: `orders/blender2/<ID>/answers/<ID>_<model>.md` (what you made, check result, what looks wrong) and the picture. Branch `town/<ID>`. NEVER edit check.js, shape_lib.js or prove.js. `node orders/blender2/prove.js` shows the shape rules catching wrong models.

## B6 the cliff railway kit -> assets/rail/<name>/   check: node orders/blender2/B6/check.js
For the World 99 cliff railway (see orders/jobs/L11/README.md). The track runs along Z; uphill is the FRONT (+Z). Gauge 0.6 m.
| name | what | size | must have objects |
|---|---|---|---|
| sleeper | timber sleeper LYING across the track | x 1.0-1.4, height 0.08-0.20, z 0.15-0.30 m | hold |
| rail_length | one 5 m steel rail lying along Z | z 4.9-5.1, height 0.06-0.16, x 0.04-0.12 m | hold_a, hold_b (two lifting points) |
| fishplate | joint plate with 4 bolts | longest 0.3-0.7 m | hold, bolt_1..bolt_4 |
| spike | rail spike, POINT DOWN, head at the top | height 0.08-0.20 m | |
| wagon | flat wagon with 4 wheels and 4 strap points, hitch on the uphill (+Z) end | x 0.8-1.4, height 0.4-1.0, z 1.2-2.2 m | bed (above the wheels), wheel_1..4, strap_point_1..4, hitch |
| winch_frame | the top-of-slope winch: frame, drum, brake, a sheave above the drum, 2 ground anchors | height 0.8-2.0 m | drum, brake, sheave, anchor_1, anchor_2 |
