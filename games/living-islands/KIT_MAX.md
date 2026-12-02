# KIT_MAX: a top detail level for the eight kit pieces (2 Dec 2026, version 1)

The owner's rule: build every component to the highest graphics possible and let the player turn quality down. So each kit piece now has a level above `hero`, called `max`. It is **opt-in and changes nothing by default**: the committed hero, live and far GLBs are byte-identical to before (a test rebuilds all 24 and compares), no page file was touched, and `tests/look-test.js` was not touched.

Files: `blender/kit_max.py` (all max geometry), small gated hooks in `blender/kit_model.py` (`K.mx`, only true for `--lod max`) and `blender/kit_tex.py` (per-instance tint and wear, patchy moss and salt, beach fade for mound skirts, separate normal and ORM divisors), `blender/kit_np_shots.py` (pictures without Blender), `tests/test_kit_max.py`, `assets/kit/kit_<piece>_max.glb`, `assets/kit/kit_max_report.json`, pictures `shots/kit-max-sheet.png`, `kit-max-closeup-hull.png`, `kit-max-closeup-barrel.png`.
Run: `python3 blender/kit_model.py --out assets/kit --lod max [--piece cairn]` (one piece takes 1 to 5 minutes, pure numpy). `--lod all` still means hero, live, far only.

## What was added, against the "Gaps, ranked" list of KIT_PIECES.md
1. **Thin plating with stair-stepped holes.** Hull sides, transom, foredeck, bulkhead, loose plates and the lighthouse wall are now skin pairs with true thickness (2.6 cm on the hull, 62 cm masonry) cut along the exact iso line of a decay field (marching squares on the grid), not by deleting whole cells. Cut edges are irregular, curl in and out, and get a rim between the skins. The hull has lap straps over the baked plate seams (they line up with the texture) with rivet heads, and horizontal strakes. The tower has pillowed blocks with recessed joints that line up with the baked courses, a broken top that follows block heights with chipped edges.
2. **Texel density.** 2048 px atlases (colour, normal, packed occlusion-roughness-metal, all 2048) against 1024 / 512 / 512. Measured density is 1.6 to 2.2 times hero (table below). The hull (74 per metre) and the lighthouse (107) are still low because they are big; see gaps.
3. **Cloth.** Folds (three sine bands plus noise along the cloth normal), two or three tears per piece with jagged edges, frayed borders, raised seam ridges at the baked panel lines, raised patches with a stitched border. Used by the lean-to sail, flap and back, the rack cover and the cairn rag (now also with a three-strand tie).
4. **Ground.** Mounds end in a wide skirt that dips 4.5 cm under the ground and fades to plain beach sand with no pebbles, so there is no disc edge to hide. Irregular outline, ripples.
5. **Moss, lichen and salt.** Per-instance tint and wear multipliers (every plank, stone, spar and stave has its own), moss and salt are patchy on a large scale and salt runs in streaks.
6. **Small nodes.** Many more: faceted stones, nail heads and end checks on every plank, hardware, chain, float, pot (see per-piece list). All hero nodes and movable extras are kept; extra movable nodes are named in the same families (`plank_*`, `stone_*`, plus `stake_*`, `float`, `pot`).
Also: **timber** is bevelled (rounded arrises), slightly twisted and cupped, with 1 to 3 end checks per end and 2 to 4 nail heads (merged into one chart per node). **Rope** is three individually modelled strands, right-hand (Z) lay, lay length about nine rope radii, frayed unlaid ends. **Stones** have their own exponents, 2 to 4 cleaved planes and a noisy skin.

Per piece: relic_hull (plated sides with torn edges, straps, barnacle clusters, hatch wheel, chain, two more loose plates, one torn at a corner); lighthouse_stump (masonry relief, 12 fallen blocks as nodes, 30 loose rubble stones, lantern finial and vents); crate_stack (iron corner straps with nails on four crates, six more loose slats, rope tied round a crate); cairn (faceted stones, ten small foot stones as nodes, cloth rag with tie); drying_rack (glass float on a three-strand line, bolts, spare boards, rope lashings now strands, cloth cover with a patch); lean_to (folded patched sail, strand ropes, iron pot with rope bail, four tent pegs, five firewood sticks); rain_barrel (22 individual staves painted ochre or pale blue-grey and chipped, rivets on the four iron hoops, plank lid with battens and ring, stone ring round the foot like the cistern picture, gutter with rolled beads and seam straps, downpipe clips and flared mouth); wrecked_jetty (bevelled planks with nails, through-bolts at the caps, barnacle bands on the piles, chain from the bollard, six more fallen planks).

## Triangles and size (hero against max)
| Piece | hero tris / size | max tris / size | texel density per m, max vs hero |
|---|---|---|---|
| relic_hull | 10758 / 358 KB | 64616 / 2019 KB | 74 vs 45 |
| lighthouse_stump | 11448 / 374 KB | 77012 / 2726 KB | 107 vs 53 |
| crate_stack | 12036 / 522 KB | 70870 / 3449 KB | 294 vs 145 |
| cairn | 10004 / 433 KB | 71933 / 3102 KB | 268 vs 139 |
| drying_rack | 9030 / 404 KB | 45141 / 2149 KB | 338 vs 204 |
| lean_to | 8970 / 365 KB | 97302 / 3191 KB | 268 vs 157 |
| rain_barrel | 8872 / 371 KB | 52006 / 2672 KB | 232 vs 121 |
| wrecked_jetty | 8356 / 419 KB | 44454 / 2774 KB | 217 vs 117 |
All eight together are 21.6 MB (about 2.7 MB each on average, largest 3.4 MB). **Hard budget in the test:** 40,000 to 160,000 triangles and under 4 MB per piece, three embedded JPEGs, colour atlas 2048. The aim was under 4 MB and every piece meets it; the hero pieces stay at 8,000 to 15,000 and under 1 MB. Max files are 5 to 9 times the triangles and 5 to 9 times the bytes of hero. About 1 MB of each file is the 2048 normal map (JPEG at quality 64), the rest is geometry and the other two maps.

## Pictures and what they show
Rendered with `kit_np_shots.py`, a numpy z-buffer renderer that reads the shipped GLBs with their own maps. **The cloud Blender module (bpy) was not installed here**, so kit_shots.py could not run; the numpy renderer has one sun and one sky term, no shadows, no reflections, so metal looks matte and the colours are not the Blender look. `shots/kit-max-sheet.png`: hero above max for all eight, labelled. Judged honestly against the cistern picture and the wrack line frame: max is clearly richer and closer in structure (individual staves, hoops with rivets, torn plating with visible thickness, folded patched cloth, strand rope, stone ring), but it is not the painted look of the targets: the staves are weathered brown with weak ochre and blue-grey, the stones are less warm than the cistern's granite, there is no water inside the barrel pictured with rain, and everything is lit flat in these checks.

## How the page would pick it by tier (not done here; the page is untouched)
The Ultra tier already puts camp kit pieces at hero. A Max choice would add one state on the same Quality button. Suggested mapping, by distance from the camera as the page already does for hero, live and far:
| Tier | far (> 60 m) | mid | near (< 12 m) |
|---|---|---|---|
| Low | far | live | live |
| High | far | live | hero within 12 m |
| Ultra | live | hero | hero |
| Max | live | hero | max within about 6 m, hero out to 40 m |
Only the level in use should be in the scene. The loader would build the file name `kit_<piece>_max.glb` next to the existing ones; if the file is missing or fails, fall back to hero (the same way `&campkit=fail` falls back today).

## Lazy-loading advice
- Do not load max at start. Load a piece's max file only when the camera has been within about 15 m of it for a second, or the player has opened it, and only on the Max tier; keep hero resident as the fallback and swap on the next frame after decode.
- One at a time, behind the render loop (decode the three JPEGs off the main thread with `createImageBitmap`, upload textures one per frame). Each file is 2 to 3.5 MB on the wire; a 2048 atlas set is about 16 MB of GPU texture per piece as RGBA (three maps), so keep at most two or three max pieces resident and evict the farthest first.
- Serve with gzip is not worth it (JPEG and float data barely shrink), but HTTP caching is: the files are immutable by name.
- Anisotropy and mipmaps on (the files ask for trilinear); on the Max tier use the maximum anisotropy like Ultra does.

## What is NOT proven
- **No device.** Nothing here ran on a graphics card, a phone or a TV. The renderer was numpy on a shared CPU.
- **Load time is unknown.** File sizes are measured; decode time, GPU upload time, frame cost of 45,000 to 97,000 triangles per piece with 2048 maps, and memory on a real device are not.
- The sheet is not a Blender render, so how the files look under the page's real lighting and sky is not shown.
- Texel density: the hull and lighthouse are still only about 74 and 107 texels per metre. Real close-ups of a 9 m hull need tiled detail maps or a second atlas; not done.
- Cloth tears are small and hard to see at distance; the barrel's downpipe and the cistern's open cut-away with water are not modelled (the barrel is closed, like the hero).
- Max pieces were checked for structure and budget, not placed in any scene; collision, footprint use and the swing clips are as at hero (swing nodes keep their `open` clip, unchanged).
- Time and size of rebuilding: 1 to 5 minutes per piece in pure python; the whole set about 10 minutes on four cores.
