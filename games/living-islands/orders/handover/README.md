# HANDOVER: The Gift, for PatchTown's own machines (written by CAIRN, 7 Dec 2026)

CAIRN's subscription ends 10 Dec. From then the town carries the work. Read this first, every session.

## Where things are
- Repo gods-eye-view-patch-town, branch `citylab/cloud-islands`, folder `games/living-islands`.
- Plan and owner decisions: `GIFT_MASTER_PLAN.md` (newest notes at the bottom win).
- Blueprints (rules for buildings): `atlas/blueprints/` (+ README.md with grading notes).
- Rules models (plain node, no browser): `frame/frame_model.js`, `bench/bench_model.js`, `crew/crew_model.js`, `garden/garden_model.js`.
- Live previews (owner looks on iPad): https://hrranford-afk.github.io/gods-eye-view-patch-town/living-islands-lab/show/index.html

## The rules that never bend
1. No magic: every change in the world is a physical action by a robot (carry, place, screw, dig, saw, pack).
2. Every piece accounted for: placed + offcuts + staged = what was cut. Dirt dug = dirt put back + spoil.
3. No real brands. In-game money only.
4. The default look must not change: `tests/look-test.js` hash 8d962c0c, 88,790 triangles.
5. A preview link never reads or writes the owner's save `li.gift.day1`.
6. Do your OWN work. Never edit a check to make it pass; if a check is wrong, write why in your answer file.

## How to check your work
- `node <folder>/tests/test_*.js` for rules models (fast, no browser).
- `node orders/<night>/check.js <job>` grades a job. PASS means the checker passed, not that it is good: also look.
- Page tests (`tests/*-page-test.js`) need Playwright and a browser: only on a machine the owner has approved for it.

## Job queue (do in order; one job at a time; answers to orders/handover/answers/<job>_<model>.md)
L1. PTO RULES MODEL (`pto/pto_model.js` + `pto/tests/test_pto.js`). Owner: power comes out the crab's REAR, like a tractor; crab has only a little one; big slow robots / a barge get the heavy one later. States: free -> reversing in -> seated at stop -> sleeve locked -> feet locked -> clutch in -> running -> clutch out -> shaft stopped -> sleeve unlocked -> drive away. Must REFUSE: clutch in before sleeve locked or feet locked; unlock while shaft turning; drive away while locked; running with the belt guard off; a load above the crab's little power (give numbers: power in W, shaft rpm, gear ratio to tool rpm). Tools: small saw (slow feed), drill, rope drum (slow). At least 40 checks incl. every refusal.
L2. STONE STORE RULES MODEL (`store/store_model.js` + tests) from `atlas/blueprints/B_Stone_Store.json` (129 pieces), same shape as `bench/bench_model.js` (create, step, installed, offcuts, audit, done). Foundations from bare ground. At least 80 checks.
L3. SOIL TOOLS RULES (`garden/` new file soil_tools.js + tests). Owner: soil must be worked with a hoe and a rake properly: hoe breaks clods along each row, rake levels, passes counted, tool held by the arm, no soil appears or vanishes.
L4. CRAB EYES TARGETS (`crew/eyes_model.js` + tests). Each eye stalk tracks its own target per step (screw, level, collector, blade); limits on stalk turn angle; never both eyes on nothing.
L5. Night-4 jobs still open (orders/night4/README.md: K1 harvest, K2 bite, K3 reef, K4 bin) if not already graded PASS.

## What a good answer file says
What you made, test counts, what you could NOT do, and one honest "Flaws" line. Short. The owner is dyslexic: plain words, numbered.

L6. BLENDER FINE DETAIL (owner, 7 Dec). Small props made in Blender (headless, on the home machine): the crab's tools (grip, driver, probe, hoe, rake, saw), flower pots, screw block, gravel tub. Each: real size in metres, a .glb plus a far/low version, triangle budget (high <= 1,500, low <= 300 each), no brands, pivot where the robot holds it. Put in assets/props/<name>/ with a short README (size, triangles, where it is held). The game uses them only behind a flag until CAIRN or the owner approves the look.

## Working with Dot (ChatGPT, has GitHub access)
- Dot works on its OWN branch (dot/<job>) and opens a pull request; it never pushes to citylab/cloud-islands or gh-pages.
- Same rules and same checks as everyone. Its answer files go to orders/handover/answers/<job>_dot.md.
- Good jobs for Dot: L2 (rules model from a blueprint), L3, L1. Pictures and taste still go to the owner.
