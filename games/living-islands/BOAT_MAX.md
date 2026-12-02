# BOAT_MAX: an opt-in top detail level for the dinghy and the wreck (2 Dec 2026)

The owner's rule: build every component to the highest graphics possible and let the player turn quality down. So the two boats of The Gift that the page floats, the rowing dinghy and the wreck of it, get a level above `hero`, called `max`. It is an extra, written the way the robot (ROBOT_MAX.md) and the kit pieces (KIT_MAX.md) got theirs: nothing in the repo asks for it, no page file was touched, and the twelve committed hero, live and far boat GLBs are byte for byte what they were (a test pins their SHA-256). The sailer and the work boat have no max level (not asked for).

## Files
- `blender/boat_max.py` (new): the extra parts. Everything is drawn into nodes that already own geometry (`hull`, `oar_l`, `oar_r`); the one new node is `motor`.
- `blender/boat_tex_max.py` (new): the max atlas. `boat_tex.py` is not edited.
- `blender/boat_model.py`: `QL['max']`, `MAX_LOD`, and small hooks that all test `Q.get('mx')` (a flag only the max level sets): finer tessellation, planks about 1 mm wavy, bevelled thwarts, floorboard screws, the max painter and bailer, the oar extras, the call to `add_max_dinghy`, the max bake in `write_glb`, a hidden-node scale, and `--lod max`. `LODS` and `--lod all` still mean hero, live and far; `--lod max` builds the dinghy and the wreck.
- `blender/boat_preview.py` (new): a numpy z-buffer preview renderer for boat GLBs (derived from `robot_preview.py`; bpy is not installed where this was built).
- `assets/boats/boat_dinghy_max.glb`, `boat_wreck_max.glb`, `boat_max_report.json` (the max numbers; `boat_report.json` is untouched).
- `tests/test_boat_max.py` (new). `tests/test_boat_model.py` got one changed line: the "everything under assets/boats is under 4 MB" check counts the default levels only, because the max files have their own budget.
- Pictures: `shots/boat-max-sheet.png` (live, hero, max of the dinghy and of the wreck), `shots/boat-max-closeup.png` (bow, inside, oar and rowlock, hero against max), `shots/boat-max-extras.png` (motor, waterline barnacles and weed, wreck inside and port side).

## How to build
```
python3 games/living-islands/blender/boat_model.py --out games/living-islands/assets/boats --lod max            # boat_dinghy_max.glb, boat_wreck_max.glb, boat_max_report.json (about 12 s each)
python3 games/living-islands/blender/boat_model.py --out DIR --boat dinghy --lod max
python3 games/living-islands/blender/boat_preview.py --glb A.glb,B.glb --labels hero,max --view inside --out sheet.png   # views: side bow stern inside oar bowclose wl motor port top
python3 games/living-islands/tests/test_boat_max.py                                                           # about 3 minutes
```

## What max adds
Dinghy (and the wreck, which is the same hull broken):
1. Planking: finer tessellation (110 stations by 3 rows per strake against 70 by 2), each plank piece slightly wavy (about 1 mm), a clench nail head every 9 cm along every lap on the positions of the baked roves, a thin dark butt strip where the baked butt joints are (same generator and seed as the atlas), rib clench heads where each rib crosses a lap, cap nails along the gunwale.
2. Ribs and thwarts: thwarts are chamfered (octagonal section) with through-bolt heads at both ends; floorboards have screws.
3. Gunwale: a painted and chipped gunwale (cream paint over grey wood, chips along the edges and in knocks) is in the texture; cap nails are geometry.
4. Oars: 14-sided looms on 26 stations, a stitched leather sleeve (13 stitches, rolled lips), a three-ring rope button, a ridged grip, a copper tip band, a painted blade end with chips. Rowlocks: bolts through the blocks, a socket flange under each crutch, a short tether line to the inwale.
5. Rope: the painter is a real three-strand laid rope (each strand its own tube) coiled in the bow, run through a new iron fairlead pipe in the stem (with flanges), hanging outside against the stem and ending in an eye splice with whipping. A net float with three rope rings and a toggle (dinghy).
6. Bailer: a cut-down bleach bottle with two skins, a rim bead, a bottom and a handle.
7. Waterline: barnacles in clusters (fluted cones in three sizes) and weed fringes hanging from the waterline; speckle in the atlas to match.
8. Motor (dinghy only): new node `motor`, an outboard with a lofted two-part cowl and seam, vent slots, pull cord and handle, choke knob, fuel connector and hose, tiller with grip, tapered leg, anti-cavitation plate, gearcase, skeg, three-blade prop and two clamp screws. It is hidden in the file by a node scale of 0.001 (like the sail at rest), because the page hangs its own procedural motor; set the scale to 1 to show it.
Wreck only: torn plank ends with real thickness (end-grain caps, a jagged cut) and a fan of splinters at each, the starboard oar snapped off with splinters, moss cushions on the inside of the lower planking, many more barnacles and weed, an anchor with a chain run through the fairlead.

Textures: colour, normal and packed occlusion/roughness/metal maps, all 2048 x 2048 (hero: 1024 x 1152 colour, half size for the other two). The max bake runs the existing procedural bands and swatches on a taller canonical atlas (1024 x 1408, with 15 extra swatches: end grain, barnacle, moss, plastic, enamel, copper, chain, rust, float, painted gunwale, weed, cowl, rubber, strand rope, painted oar), enlarges it and adds fine detail at the final size (grain streaks, hairline checks along the grain, paint chips at the strake edges, salt above the waterline, barnacle speckle below it). Inside `max_layout()` the UV helpers know the taller atlas; the default layout is restored after (a test builds max first and then checks all twelve default hashes).

## Numbers (from `boat_max_report.json`; triangles do not count the depth lid and the waterline band, as for hero)
| File | Triangles | Size | Images |
|---|---|---|---|
| boat_dinghy_hero.glb | 16,334 | 615,812 B | 1024 x 1152 colour, 512 x 576 normal and orm |
| boat_dinghy_live.glb | 2,754 | 153,260 B | |
| boat_dinghy_max.glb | 59,470 (hull 52,048; oars 2 x 2,416; motor 2,590) | 3,043,064 B | three 2048 x 2048 JPEGs (368 KB, 1,034 KB, 381 KB) |
| boat_wreck_hero.glb | 15,570 | 591,732 B | |
| boat_wreck_live.glb | 2,934 | 151,136 B | |
| boat_wreck_max.glb | 67,155 (hull 62,547; oars 2,416 and 2,192) | 3,142,880 B | three 2048 x 2048 JPEGs (352 KB, 1,056 KB, 342 KB) |

The stated hard budget (tests/test_boat_max.py): MAX_TRI_MIN 40,000 (at least twice hero) to 110,000 triangles, MAX_BYTES 4,000,000 per boat, textures at most 2048 px, three images. Measured: 3.8 and 3.9 times hero triangles, 3.04 and 3.14 MB, 4.9 and 5.3 times the hero file size. Hull box, draft, freeboard, beam, length, poses and clips are the hero values (checked), so floating, berth depth and load capacity do not change.

## What the page keeps
Node names the page looks up on these boats (islands_look.html, boat kit section): `hullmask`, `waterline`, `oar_l`, `oar_r`, and the clips `pose_rest`, `pose_sailing`, `pose_rowing`, `pose_beached`, `pose_working`; also `boat`, `hull` and the `seat_n` markers. All are present, every hero node has the same translation, rotation, scale and parent, and all clips have the same channels, times and values as hero (test). The one added node is `motor` (dinghy). No lettering anywhere: no names or numbers are painted on hulls, no node, material or image is named like lettering, no faces.

## How the page would choose (Low live, High hero, Ultra hero, Max the max level near the camera)
The page code is not edited here, so this is advice for whoever wires it:
- Low: live. High: hero (as today: only within about 30 m of the camera, fetched over http). Ultra: hero, out to the larger Ultra distance. Max: the max level, only for a boat that is close to the camera (say within 8 to 12 m in page units, where one metre of boat is about one page metre), and hero for the rest.
- This is lazy loading: load max lazily and one at a time. The earlier stall hunt suspects the two hero boat files loading together at start-up, and a max file is about five times the size of a hero file (3.0 MB against 0.6 MB, with a 2048 atlas that a GPU holds as about 16 MB per map decoded, about 50 MB for three maps). So: never at start-up; fetch a max file only when that boat is within the near distance and the player is not moving fast; one fetch in flight at a time (the dinghy first when rowing, the wreck when the camera is on the beach); decode the JPEGs off the frame when the browser allows it; keep hero as the visible level until the max one has parsed, then swap with the same node names (the page's pose tables and oar rotation work unchanged); drop the max level and its textures when the boat is far or the quality is turned down.
- The `motor` node is hidden by scale 0.001. A page that uses the procedural motor leaves it alone; a page that wants the modelled one sets its scale to 1 and rotates it about Z to steer.

## What is NOT proven
- No device was tried. No frame time, GPU memory, decode time or load time was measured, on a phone or anywhere. The triangle counts and file sizes are real; whether a 60,000 triangle boat with three 2048 maps is affordable next to the sea, the sky and the robots on an iPad is unknown.
- The pictures come from a numpy preview renderer (`boat_preview.py`): one sun, a shadow map, a flat plane under the keel, no water, no reflections, no hull mask. They show what is in the file, not how the page will look, and they look darker and flatter than the target pictures.
- Not done, honestly: the wreck is the wooden dinghy wreck that the page already uses (4 m, the same hull as the dinghy). The iron plating, torn steel edges, deckhouse with window frames, rails, hawse pipes and rust runs of the large grounded hulk in the opening target 06-wrack-line are not in it: that hulk is a different, larger vessel, and the kit already has an iron hulk piece (`kit_relic_hull`, with its own max level in KIT_MAX.md). Putting a deckhouse on a 4 m wooden wreck would change what the model is. What it has instead: torn thick plank ends, splinters, moss, barnacles, a fairlead pipe, an anchor and a chain. Rust is only on the fixings and iron parts.
- The colours are the hero palette (teal topsides, cream gunwale, dark antifoul). The target pictures show bolder white and red paint and stronger rust and wear; this level adds finer structure, not a repaint.
- The mooring line hangs from the fairlead against the stem; it does not attach to a jetty ring (the page ties up with its own procedural code). No mooring nodes exist in the hero boats and none were added.
- Texel density is still modest on a 4 m hull: the planking is about 700 to 1,000 texels per metre; a macro shot closer than about 0.3 m will show the baked noise.
- Triangle counts of the nails and barnacles were chosen by eye against the budget, not by a measured GPU cost.
