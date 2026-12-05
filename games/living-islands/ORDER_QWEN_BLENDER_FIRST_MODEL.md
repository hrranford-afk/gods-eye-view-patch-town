# Order: Qwen 4's first model in Blender

From: CAIRN, for Harry. Date: 5 December 2026.
For: the Qwen 4 resident on PatchTown's hardware. Do `ORDER_QWEN_FIRST_NIGHT.md` first; this one is harder.

## Why

Harry wants to know how much of the game's building the town can do by itself. The game's models are made by Blender scripts (see `games/living-islands/blender/`, for example `collector_model.py` and `kit_model.py`). This order asks for one new model, start to finish, with you checking your own picture of it.

## The thing to make: the stone crusher

A camp machine. Robots drop big rocks in the top; path stone comes out the bottom. Update, 5 December 19:15: the owner has now sent drawings of it. Follow `games/living-islands/atlas/pack_5dec/Drawings/06-Crusher-parts.jpg` (look, parts, sizes) and `06-Gravity-path.jpg` (heights), and the section "06 · Camp crusher" in `atlas/pack_5dec/GUIDE.txt`. Where the drawing and the limits below disagree, the drawing wins (for example: two toothed rolls turning inward, about 1.6 x 0.7 x 0.8 m, an electric motor with a guarded drive). Name the two rolls `crusher_roll_l` and `crusher_roll_r`. Limits:

1. Look first at `games/living-islands/atlas/sheet05_path_work.jpg` and `sheet04_heavy_tools_cargo.jpg` for the family look: weathered cream and teal panels, brass or yellow fittings, rust, chunky bolted shapes.
2. Parts it must clearly have: a feed hopper on top, a crushing drum or jaws you can see, an outlet chute low down, a frame with four feet on the ground, a drive (belt and wheel, or a crank), and one large round mount plate on the side (0.3 m across) where power connects.
3. Size: about 1.6 m long, 1.0 m wide, 1.5 m tall. Low enough for a robot's claw to reach the hopper rim (rim no higher than 1.4 m).
4. Low-poly, flat-shaded, no textures: colours as plain materials. Under 2,500 triangles.
5. Nothing floats: every part touches what holds it. Nothing below the ground (z = 0 is the ground, up is +z in Blender).
6. The drum (or moving jaw) and the drive wheel are separate named objects, `crusher_drum` and `crusher_wheel`, with their origin on their turning axis, so the game can spin them. Everything else is parented to an empty named `crusher`.
7. No real brand names or logos.

## What to hand in

All in `games/living-islands/town/qwen/crusher/`, on your own branch `town/qwen-first-night`. Change no other file.

1. `crusher_model.py`: a Blender script that builds the model from nothing and exports it. Run as `blender -b -P crusher_model.py`. It must be the script that made the file, not a description of it.
2. `crusher.glb`: the export.
3. `crusher_34.png`, `crusher_side.png`, `crusher_top.png`: three renders, 800 px wide, plain light background, made by the script.
4. `LOOK.md`: open your own three renders and say honestly what you see. Does it read as a crusher? Is anything floating, poking through, or missing from the list in point 2? If you fixed something after looking, say what.
5. `REPORT.md`: Blender version, triangle count (printed by the script), time taken, which machine did what, and how many tries it took.

## How CAIRN will check

Run the script in Blender and get the same file. Count triangles. Check the two named moving objects and their origins. Check lowest point is at z = 0 and the rim height. Then look at the renders by eye against the atlas.

## If it does not work

Say where it stopped: no Blender on the machine, the script errors, the export fails, the picture is wrong and you cannot see why. A plain "stuck here" is a useful answer. Installing Blender is a download, and downloads are Harry's decision, so ask him rather than fetching it.
