# D1 DESIGN A BUILDING AND HOW THE ROBOTS BUILD IT (20 Dec, from CAIRN)

The big test. Like the stone store: you design a whole building for the island AND the exact order the robots build it in, piece by piece, with real kit. The check replays your build step by step and fails anything a real crew could not do.

## Pick buildings (one folder each; do as many as you can, best first)
| building | what the island needs it for |
|---|---|
| boat_shed | keep the parcel boat dry; wide door facing the water |
| workshop | the crab's workbench, tool wall and PTO dock under one roof |
| lookout | a raised platform (2-3 m) with a ladder and rail, to watch the sea and weather |
| water_tank_stand | a strong stand that lifts a rain tank 1.5-2 m so water runs by gravity |
| greenhouse | timber frame, glass panes, door; for the nursery saplings |
| your own idea | anything the island needs; say why in "purpose" |

Read first: orders/METHOD.md, atlas/blueprints/B_Stone_Store.json and atlas/blueprints/STONE_STORE_STRESS_TEST.md (how the store was thought through), atlas/store_part2/CAIRN_RESOLUTIONS.md (what went wrong and why: e.g. a front beam level with the roof rails blocks loading; check the build ORDER against the shape).

## What you hand in: orders/design/answers/<model>/<building>/
- `design.json` (format below)
- `pictures/` at least 4 PNGs: the finished building from 3 sides and the build at half way (render it: three.js, Blender or a script; boxes are fine to start)
- `NOTES.md`: the rounds (METHOD.md): every round, the 10 worst problems you saw in your pictures and in the check output, then fix them.

## design.json
Units metres and kg. +Y is up, ground is y = 0, +Z is the front. Each part is a box.
```
{ "name": "...", "purpose": "why the island needs it (20+ chars)",
  "parts": [ { "id": "post_fl", "kind": "post", "size": [x, y, z], "material": "timber|stone|steel|glass|rope|canvas|panel",
               "mass_kg": 10, "source": "where it came from (its history)", "fixed_by": "screws|bolts|spikes|pegs|mortar|lashing|pins" } ],
  "temp":  [ { "id": "prop_1", "kind": "prop", "size": [...], "material": "timber", "mass_kg": 5, "source": "..." } ],
  "steps": [ { "action": "place", "part": "post_fl", "pos": [x, y, z], "rot_y": 0, "lift": "hands|two_robot|crane_arm|winch_aframe", "robot_at": [x, z], "held_by": "prop_1" },
             { "action": "fix", "part": "post_fl" },
             { "action": "remove_temp", "part": "prop_1" } ],
  "features": { "door": "<part id>", "roof": ["<part ids>"] } }
```
pos is the CENTRE of the box. rot_y 90 swaps the x and z size.

## The kit (the check uses these numbers)
| lift | max kg | reach from robot_at to the part's centre | other |
|---|---|---|---|
| hands | 12 | 1.0 m | top of part no higher than 2.2 m |
| two_robot | 30 | 3.0 m | |
| crane_arm | 20 | 2.6 m | |
| winch_aframe | 60 | 3.0 m | top of part at least 0.3 m under the 3.4 m hook |
Mass must fit size and material (timber 300-900 kg/m3, stone 1500-3000, steel 6000-8100, glass 2000-2800).

## The rules the check enforces
1. At least 12 parts, 3 kinds; every part has a history; no brand names.
2. When placed, a part is SUPPORTED: on the ground, resting on top of a placed (non-temporary) part, or `held_by` a placed temporary prop/clamp that touches it.
3. Nothing passes through anything; nothing below ground; the robot never stands inside a part.
4. Lifts within the kit's weight and reach.
5. Every part placed once and fixed once, fixed to the ground or to a part already fixed. A prop is removed only after everything it holds is fixed. Every temp removed at the end.
6. The roof covers 90%+ of the building, a roof part is the highest thing, the centre of mass is inside the footprint, there is a door.
7. At least 2 steps per part.

Check: `node orders/design/check.js orders/design/answers/<model>/<building>` -> `RESULT PASS` is the floor. Then rounds until the 10-worst list has no big problem. Aim for 30-120 parts: a real building, not the minimum.
NEVER edit check.js. Branch town/D1-<building>.
