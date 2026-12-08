# P1 PROPS: the five Blender props in one viewer page

Page: `pieces/props/index.html`. Check: `node games/living-islands/pieces/props/check.js` (never edit it). Kit and hook: `pieces/lib/README.md`.
Source of sizes: `orders/blender/README.md` (order B1). If `assets/props/<name>/<name>.glb` exist, load them (vendor/GLTFLoader.r128.js); otherwise build the shapes in the page.

## Spec
1. One page, one scene, real metres. A table (object named `table`, its top is the surface the props lie on) and the five props lying on it.
2. Objects, each one group named exactly, longest side in metres:
   | name | what | longest side |
   |---|---|---|
   | `hoe` | wooden handle, steel blade at right angle | 1.0 - 1.6 |
   | `rake` | wooden handle, steel head with tines | 1.0 - 1.6 |
   | `driver` | the crab arm's screw driver head: body, socket, short bit | 0.15 - 0.45 |
   | `grip` | the crab arm's two-jaw gripper | 0.10 - 0.40 |
   | `flower_pot` | clay pot, rim, drainage hole | 0.12 - 0.40 |
3. Each prop has a child named `hold...` (an empty) where the robot grips it: handle middle for hoe/rake, the mount for driver/grip, the rim for the pot.
4. Each prop at most 1,500 triangles (detailed). Whole page at most 60,000 triangles and 150 draw calls at any time.
5. Each prop RESTS on the table: lowest point 0 to 10 mm above the table top. Nothing below the ground.
6. Actions, in this order (step names in the log): `turntable` (the props go round once; the hoe must really move), then `closeup:hoe`, `closeup:rake`, `closeup:driver`, `closeup:grip`, `closeup:flower_pot`. In the middle of each close-up the camera must see that prop (in view) from at most 4 x its longest side (or 1 m).
7. No prop passes through another prop or the table at any time (checked every 1/120 of the piece).
8. `act('closeup', {prop})` works for the five names and refuses anything else with a reason.
9. 12 shots: menu, turntable views, the five close-ups, a low view, top view, end.
10. Plain colours, slightly worn; no brand names or logos.

## Not checked (look at the shots)
Whether they READ as a hoe, a rake, a driver, a grip and a pot; materials; the drainage hole; the hold point placed well.
