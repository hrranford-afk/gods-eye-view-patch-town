# THE FULL BUILD: everything we are aiming for (CAIRN, 7 Dec 2026)
For PatchTown's machines and helpers (Dot, ChatGPT). Do stages in order. Each job: rules model + tests first (node, no browser), then the page behind a flag, then pictures, then the owner's iPad. Same 6 rules as README.md. Source of truth for owner decisions: GIFT_MASTER_PLAN.md.

## The end picture
A small island that was a junk-strewn shore becomes a working, living place: a camp with a crab workshop, a stone store, sheds, a lookout and a bird hide; roads (later glass roads from sorted bottle colours); gardens worked with hoe and rake; planted trees that grow; birds and seals that come back because the place is cared for; a barge and big slow robots for heavy power; a film crew that films it all. Every change is a robot doing a physical job.

## Stage 1: the camp works (now, Dec)
1. Crab workshop bench (DONE, bench-d..f). Layout spread out (running).
2. Stone bin (DONE, store-a). Fix: jointed arm instead of the straight pole; plain-English step text; tools go back to the bench.
3. Saw powered by the crab's little REAR PTO (job L1 rules first).
4. Blender props (order B1): hoe, rake, driver, grip, pot. Then: saw, screw box, jig, gravel tub.
## Stage 2: the build engine and the first buildings
5. BUILD ENGINE: one module that reads any blueprint (pieces + ordered steps with tool/robot/support) and runs it. Replace the one-off bench and bin code with it. Test: bench and bin both run through it with identical results.
6. Stone Store shed (B_Stone_Store.json, 129 pieces): foundations from bare ground, posts raised with a winch and temporary props ("never remove a support before the frame carries the load"), roof by a team lift.
7. Trailer for real (exists only in rules): load at the workshop, staging spot by each site.
8. Next blueprints, ChatGPT as architect, set sizes only (atlas/pack_6dec_buildings): one-robot solar shed, lookout, marsh bird hide with an 18-bottle glass panel.
## Stage 3: the land comes alive
9. Soil worked properly (job L3): hoe breaks clods, rake levels, passes counted.
10. Trees: robots plant saplings from a nursery bed (grow/, soil/ exist standalone); trees grow over game days; varied shapes (owner: trees look samey). Each tree is counted: seed or cutting in, tree out.
11. Wildlife that RESPONDS to work (animals.js behind &life=1: seals, gannets, puffins, kelp, fish): birds come when the hide and trees exist; seals return when the shore is clean. Counted, never spawned from nothing: they arrive from off-island along a visible path.
12. Glass roads: bottles sorted by colour, crushed, laid (owner idea, 6 Dec).
## Stage 4: power and the sea
13. Big slow robot (tortoise-like) and the barge with the heavy PTO: saw, air pump, oil pump, winch, heavy loads by water. One coupling for all robots.
14. Underwater work: jetty piles, reef at the road's far end.
## Stage 5: watching it
15. Eyes and claws (eyes track their own targets; idle claws hold the board).
16. Film crew: the old lens head as a camera part on a mount; learns good shots (wide, close-up, orbit), scored by rules and by the town's vision model. Grows: onboard FPV -> ground camera robot -> flying drones -> underwater drone. Watch mode to the owner's music.
## Stage 6: the whole game
17. Storms that damage, repairs with spare parts; the parcel boat and market; jobs board (steps go to the robot that can do them); the lighthouse project; the story letters; the title screen.

## Who should do what
- Rules models, checkers, blueprints-to-JSON, Blender props, shot scoring: the town's machines and Dot (own branch, pull request).
- Pencil drawings and building designs: ChatGPT (pencil first, set sizes).
- 3D page work, grading, iPad play-through: CAIRN while available, then the strongest model the owner has.
- Taste, money, downloads, security: the owner only.
