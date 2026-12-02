# ROBOT_MAX: an opt-in top detail level for the collector robot (2 Dec 2026)

The owner's rule: build every component to the highest graphics possible and let the player turn quality down. So the collector gets a level above `hero`, called `max`, and the three lower levels stay as they are. It is an extra: nothing in the repo asks for it, no page file was touched, and the committed hero, live and far GLBs are byte for byte what they were (a test pins their SHA-256).

## Files
- `blender/collector_max.py` (new): the extra parts, drawn into the nodes that already own the geometry. `add_max(nodes, L, seed, tracks=True)`.
- `blender/collector_model.py`: a `LOD['max']` entry (same settings as hero, a 2048 atlas, an ochre paint set), the `lod == 'max'` hook in `build`, `LODS_ALL`, a node order helper so the one extra node (`lens`) is written after the others, `--lod max` on the command line. `LODS` and `--lod all` still mean hero, live and far.
- `blender/collector_tex.py`: `SHADERS_MAX` (extra scratches and pitting, rope chafe, lens coating, brushed pins), used only when the level asks for it.
- `blender/robot_build.py`: `build_robot(rec, 'max')` and `--lod max` for recipe seeds.
- `blender/robot_preview.py` (new): a numpy z-buffer preview renderer for GLBs (see "How it was looked at").
- `assets/collector/collector_max.glb` and `collector_max_report.json` (the committed max file and its numbers).
- `tests/test_collector_max.py` (new). `tests/test_collector_model.py` got one changed line: the "committed GLBs under 4 MB" check now counts the three default levels only, because the max file has its own budget.
- Pictures: `shots/robot-max-sheet.png` (far, live, hero, max), `shots/robot-max-grip.png` (gripper close-up, grab pose), `shots/robot-max-head.png` (lens close-up).

## How to build
```
python3 games/living-islands/blender/collector_model.py --out DIR --lod max                 # DIR/collector_max.glb (add --pose grab for collector_max_grab.glb)
python3 games/living-islands/blender/robot_build.py --seed N --out DIR --lod max            # DIR/robot_seedN_max.glb for a recipe seed (seed 1 goes through collector_model.build)
python3 games/living-islands/blender/robot_preview.py --glb A.glb,B.glb --labels a,b --out sheet.png [--view grip|grip2|head|track]
python3 games/living-islands/tests/test_collector_max.py
```
Python 3 and numpy only (PIL is used by the preview and by the repo's sheet font, as before). Nothing was installed. Blender is not on this machine (`bpy` does not import), so nothing here was rendered with Cycles. The max build is about 2.5 minutes of CPU (the hero is about 30 seconds); on a loaded 4-core box it took 7 minutes of wall time.

## What was added at max (on top of every hero part)
| part | what is new |
|---|---|
| tracks (both sides) | every link has a pin barrel, an outer side lug and a rivet (52 links a side); each road wheel has a rim ring, a circle of six hex bolts and a domed cap; twelve sprocket teeth; bolts along the frame bar; a coil tensioner spring on each side |
| lens | a new node `lens`, child of `head`: painted housing barrel, o-ring, steel bezel ring with six bolts, retaining ring, a curved sun shade, a dark glass dome and a cable. Exactly one lens on the machine. The glass is not emissive; the baked coating has concentric rings and a warm amber centre |
| shells | bevelled frame strips round the cell field and a foot flange on both halves, each with a row of domed rivets (the bevel corners carry the paint-wear value, so paint chips off them); a twisted two-strand rope lashing with knots across the right half |
| chassis | bevelled seams and rivets on the front plate, hinge leaves with bolts, a bolt row along both collar rails, two hose runs from the arm turret to the neck with clamps |
| hopper and lid | bevelled corner strips with rivets on both walls, two straps across the back, lid ribs with rivets, five hinge knuckles with pin heads, a rope lashing on the tow bar |
| arm | a hydraulic cylinder with a bright piston, clevis blocks and a spring sleeve on the upper arm and on the forearm; two hoses on each segment with clamps; hex bolt circles at the shoulder and the elbow; a coil spring round the wrist boot; palm cover plates; clevis plates over and under each finger knuckle |
| gripper | chunky padded fingers: a knuckle with a return spring, a painted bracket with six rivets, a thick rounded rubber pad with seven tread ridges, a claw nub, retaining straps with bolts |
| head and lamp | rivet rows on the brow hood and lower lip, side plate bolts and a bead; a cage of four ribs and a bolt ring on the lamp |
| paint | weathered ochre (shell cream-ochre chalked on top, arm and lens housing deeper ochre, a blue-grey repair patch) with salt, rust runs under every fixing and rope chafe; the lower levels stay sage green (see the gaps) |

Same node names and clips as hero (`arm_base`, `arm_mid`, `arm_tip`, `finger_l`, `finger_r`, `hopper`, `hopper_lid`, clips `arm_unfold`, `arm_stow`, `lid_open` and the rest): every shared node has the same pivot and rest rotation, and the clip data is identical (the test compares key times and values). The machine keeps one round lens, tracks, a jointed two-finger padded gripper, no mouth, no face, no speech.

Textures by the existing procedural baker (charts, wear, normal map, occlusion): body and metal colour atlases 2048 px, glass colour 1024 px, normal and packed occlusion/roughness/metal maps at 1024 px (glass packed map 512). About 1000 texels per metre on the body (hero 500), 910 on the metal (hero 464), 1100 on the glass (hero 560).

## Budgets and what was measured
| level | triangles | vertices | file | textures | height |
|---|---|---|---|---|---|
| far | 1,024 | 1,466 | 93,940 bytes | none (vertex colours) | 0.56 m |
| live | 3,780 | 6,377 | 333,036 bytes | 512 atlas | 0.59 m |
| hero | 18,268 | 25,210 | 1,384,560 bytes | 1024 atlases | 0.60 m |
| **max** | **50,254** | **62,776** | **3,769,528 bytes (3.77 MB)** | 2048 colour, 1648 KB of images | 0.60 m |

Hard budget, stated in `tests/test_collector_max.py`: `MAX_TRI_MIN` 36,000 (twice the hero), `MAX_TRI_MAX` 60,000 triangles, `MAX_BYTES` 4,000,000 bytes, no texture over 2048 px. Max is 2.75 times the hero triangles and 2.7 times its bytes. The vertex data is about 2.1 MB of the file (position and normal as floats, texture coordinates as 16-bit), the images 1.65 MB. Triangles by node: tracks 17,092, shells 10,736, chassis 3,838, hopper and lid 4,428, arm 6,674, fingers 1,896, head and lamp 2,630, lens 2,500, quirks 460.

## How the page would choose it (no page change was made)
The page keeps loading what it loads today. The tier table decides which level a robot would ask for:
| tier | level to fetch |
|---|---|
| Low | `far`, or `live` for the nearest robot |
| High | `live`, or `hero` for the nearest robot |
| Ultra | `hero` |
| Max | `max` (`assets/collector/collector_max.glb`; recipe seeds: `robot_seedN_max.glb` built with `robot_build.py --lod max`) |
The selection is one lookup, level = TIER_LEVEL[tier], with a fall back to the level below when the file is missing or fails to load, so a page that never learns about `max` is unaffected. The page code that rotates nodes by name (`arm_base`, `arm_mid`, `arm_tip`, `finger_l`, `finger_r`, `hopper_lid`, the clips) works on a max file unchanged. `lens` is a child of `head`, so it follows the head; nothing needs to touch it. This note is the whole of the page-side work in this change.

Recommended: lazy loading. A max GLB is 3.77 MB, so fetch it only when a robot comes within a set distance of the camera (and keep live in the scene until it arrives), and never fetch it on Low or on a handheld. One robot at a time at max is the safe starting point (a world has one to three robot sites); the other robots stay on live or hero.

## How it was looked at
No Blender here, so `blender/robot_preview.py` was written: a numpy z-buffer rasteriser that reads the GLB (nodes, meshes, the three texture maps, the emissive materials) and draws it with one sun and a shadow map, sky and ground light and a sand floor, then reuses the bitmap font of `robot_sheet.py` for the labels. It is a preview of what is in the file, not a path-traced picture: no reflections or soft shadows, simple specular, glass is an opaque dark surface. `shots/robot-max-sheet.png` shows far, live, hero and max from the same camera.

What the pictures show, judged against the targets (`g1-grip-closeup.jpg`, `g1-day-one-hero.jpg`): the colour, the amber lens in an ochre barrel with a dark bezel, the track links with lugs and rust, rivet lines and bolt heads, a rope lashing and chalked, rust-streaked ochre paint are in the right family and clearly beyond hero. It is not at the targets' level: the targets are painted pictures with a hand-drawn grip (rounded wheel-like pads, tightly curved plates, a thick coiled spring), while the model's gripper is blocky (rounded boxes with tread ridges), the pads are almost black, the arm segments are tubes with add-on cylinders, and seen from 20 cm the 1 mm texels are visibly soft and the flat-shaded bolts and plates look faceted. The shell is still the hero's solar grid (dark cells with black backing) where the targets have a plain patched shell.

## Tests (`tests/test_collector_max.py`)
(a) default outputs unchanged: hero, live and far built now have the pinned SHA-256 of the committed files, so do the committed files, and seed 1 through `robot_build.write_robot` is still the committed live GLB; the default and `--lod all` build three levels and `--lod max` builds max by name. (b) the max file has every node the page rotates by name plus `lens`, exactly one node with `lens` in its name (a child of the head with a mesh), no node or material named like a mouth or a face, the same pivots and rest rotations as hero, the same clips with identical key times and values. (c) triangle and size budgets (above), 2048 px colour atlases, nine JPEGs. (d) the pure-python reader of `tests/test_collector_model.py` (struct and json only) opens it: container lengths, indices in range, unit normals, texture coordinates inside 0 to 1, three textured materials with colour, normal and packed maps, only the lamp and its glow are emissive, the lens is not, dog-sized bounding box. A recipe seed (3) is also built to the node dict at max and at hero: the lens exists only at max.

## What is NOT proven
- Not tested on any device or in WebGL. The only readers that opened the file are the repo's pure-python reader and the numpy preview. Not opened in Blender, three.js or a phone browser.
- Load-time cost is unknown: 3.77 MB to download, 2048 px JPEGs to decode (the two 2048 px colour textures alone are about 34 MB of GPU memory uncompressed, more with mipmaps), 63 thousand vertices and 50 thousand triangles per robot, 20 meshes. No frame time was measured, no draw-call count against a tier budget, no memory figure.
- Bolts and rivets (well over a thousand of them) share a swatch in the atlas, so they have no wear of their own; the rust under them is on the surface.
- The tracks are rigid (as at hero): the extra links, pins and lugs do not scroll.
- The hose runs and cables are rigid on one segment and end near a joint; when the arm unfolds they do not bend across it (the gap is small and was not checked frame by frame, like the hero's arm clips).
- Preview camera angles only: a front view of the gripper and a head view, no turntable, no pass over all poses at max (only rest and grab were built).
- A recipe seed was built with `robot_build.py --lod max` once (seed 3) to prove the path; the world robots, wheeled plans and the radical plans were not built at max, and the radical plans (`robot_radical.py`) have no max hook.
- The max paint is ochre, the lower levels are sage green, so a level switch changes colour. That follows the owner's rule for ochre but it needs a decision: either repaint the lower levels or keep ochre as a max-only look.
- No compressed textures or mesh compression (no KTX2, no Draco, no meshopt on this machine), which is why the file is 3.77 MB.
