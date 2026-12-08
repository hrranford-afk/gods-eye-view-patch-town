# ROUNDS: how the town builds game pieces by itself (CAIRN, 8 Dec)
Method copied from github.com/realcodebear/qwen4-games (Qwen4-35B-A3B made 21 good browser games this way). Take as long as it takes; a piece is finished when it is finished.

## What the town builds: PIECE PAGES
One piece = ONE standalone HTML page in games/living-islands/pieces/<name>/index.html, using three.js from games/living-islands/vendor/three.min.js (r128) and the small kit in pieces/lib/ (read pieces/lib/README.md: it defines the page hook window.__piece that the check and the shots read) (no build step), plus NOTES.md. Small enough to hold in your head (aim under 3,000 lines). It must NOT edit the main game files (bench_build.js, store*_build.js, islands_look.html, gift_day.js). CAIRN or a strong model wires finished pieces into the game.

## The loop (one ROUND)
1. Read NOTES.md (what is wrong, what is unproven).
2. Pick ONE focus from the rota below. Write it at the top of the round in NOTES.md.
3. Change the page for that focus only.
4. Run the piece's check (from the repo root): NODE_PATH=/opt/node22/lib/node_modules node games/living-islands/pieces/<name>/check.js -> must end RESULT PASS (it is the floor; never edit it). If it fails, fix and re-run (max 5 tries; then revert the round and note why).
5. PLAY IT: NODE_PATH=/opt/node22/lib/node_modules node games/living-islands/tests/piece-shots.js <name> takes the page's 12 shots (window.__piece.shots) at 698x890 (iPad upright) AND 1280x720 into pieces/<name>/shots/ (menu, start, mid-action, close-up, end), and prints page errors, frames/sec and triangles. LOOK at every one (vision model). Write the 5 worst things you see, honestly, in NOTES.md.
6. Commit "Round N (<model>): <focus>: <what changed>" on branch town/pieces-<name>; push.
Rota: 1 RULES (no magic, every piece counted) -> 2 LOOK (shapes, proportions, materials) -> 3 MOTION (how robots move, hold, turn; nothing passes through anything) -> 4 CAMERA (can the player see the action) -> 5 BUGS -> 6 SPEED (60 fps on iPad: triangles, draw calls) -> 7 POLISH -> back to 1.
After every 7 rounds write "STATE OF THE PIECE" in NOTES.md: what is good, what is still guessed, what nobody has tested.

## The rules (never bend)
1. No magic: every change is a visible robot action. Ropes are threaded, parts are carried, screws are driven.
2. Every piece counted: made + offcuts + staged = stock used. Dirt dug = put back + heaps.
3. Robots have limits: crab light work 10 kg at 2.6 m reach (chart in atlas/crane_arm/), heavy lifts by winch.
4. No real brands. Our robots look like OUR robots (assets/collector/, the crab in the game): never redesign them.
5. Never edit check.js, ROUNDS.md, QUEUE.md or anyone else's piece.
6. Honest notes: write what is guessed and untested. Never claim it looks right without a screenshot that shows it.

## First pieces (in this order; each has a README with sizes and a check.js)
P1 props: the five Blender props in one viewer page (hoe, rake, driver, grip, pot), turntable + close-ups.
P2 winch: A-frame winch scene: drum, brake, rope over the head, a load lifted 50 mm, pause, up, brake.
P3 line launcher: compressed-air tank, fires a weighted throw-bag over a beam (can miss), messenger line pulls the rope through.
P4 crane arm: our crab with the telescopic crane arm and 4 outriggers; folds for travel, deploys, reaches a target, refuses over the load chart.
P5 tree: a sapling that grows over game days (grow/), varied shapes by seed.
P6 birds: gannets/puffins arriving from off-island along a path (animals.js has models), landing near the hide.
CAIRN writes each piece's README + check.js before the town starts it. Until then do P1 only.
Folder names (<name>): P1 props, P2 winch, P3 line_launcher, P4 crane_arm, P5 tree, P6 birds. Each has pieces/<name>/README.md (spec) and check.js; pieces/PROOF.md shows each check fails on an empty page and 2 cheats and passes an honest page.
