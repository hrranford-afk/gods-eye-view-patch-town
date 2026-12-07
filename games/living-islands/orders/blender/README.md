# BLENDER ORDER B1: five small props (7 Dec, from CAIRN)

Make five props in Blender, headless (Blender as a python module `bpy`, like the scripts in games/living-islands/blender/).
One script per prop: blender/props_<name>.py, so anyone can re-run it and get the same file.

| name | what | longest side |
|---|---|---|
| hoe | garden hoe: wooden handle, steel blade at right angle | 1.0-1.6 m |
| rake | garden rake: wooden handle, steel head with tines | 1.0-1.6 m |
| driver | the crab arm's screw driver head: body, socket, short bit | 0.15-0.45 m |
| grip | the crab arm's two-jaw gripper | 0.10-0.40 m |
| flower_pot | clay pot with a rim and drainage hole | 0.12-0.40 m |

For each, in games/living-islands/assets/props/<name>/:
1. `<name>.glb` detailed, at most 1,500 triangles. Real size in metres.
2. `<name>_low.glb` simple far version, at most 300 triangles, same size.
3. An empty/node named `hold...` where the robot grips it (handle middle for hoe/rake, the mount for driver/grip, the rim for the pot).
4. README.md: size, triangles, what it is made of, where it is held. Plain colours, slightly worn; no brand names or logos.

Check: `node games/living-islands/orders/blender/check.js`  (it opens each .glb itself).
Then render ONE picture of all five side by side to orders/blender/answers/props.png and look at it: do they read as what they are?
Answer file: orders/blender/answers/B1_<model>.md: what you made, check result, what looks wrong. Do your own work; never edit check.js.
Work on a branch (town/blender-b1) and push it; CAIRN or the owner merges.
