# P4 CRANE ARM: our crab with the telescopic crane arm and 4 outriggers

Page: `pieces/crane_arm/index.html`. Check: `node games/living-islands/pieces/crane_arm/check.js` (never edit it). Kit and hook: `pieces/lib/README.md`.
Sources: `atlas/crane_arm/CAIRN_GRADE.md` (ADOPT list, maths, park rule), `atlas/crane_arm/crane_arm_sheet.png`, `crane_arm_work_scene.png`, `atlas/blueprints/STONE_STORE_STRESS_TEST.md` decision 10 (upgraded crane arm, light work about 10 kg at full reach, heavy lifts stay on the winch).
KEEP OUR CRAB: the sheet drew a different crab (8 short legs). Take only the arm, outriggers and coupler; the crab body is the game's crab (look at `robots.js` / `assets/collector/`, do not edit them). Crab mass 155 kg is ChatGPT's figure, not ours.

## Spec
1. Real metres, ground y = 0. Objects named exactly:
   | name | what | size |
   |---|---|---|
   | `crab` | the whole crab group (body, mount, arm, outriggers) | folded for travel: at most 0.62 m high |
   | `crab_body` | the crab's shell/body | |
   | `mount` | the top mount with locking pins (reach is measured from its centre) | |
   | `arm_fixed` | fixed outer section | 1.0 m (+-0.1) |
   | `arm_slide` | sliding section (may sit inside arm_fixed) | slides 0.6 - 1.6 m out |
   | `tip` | quarter-turn wrist coupler at the end (for grip / driver / probe) | |
   | `outrigger_1..4`, `foot_1..4` | 4 fold-out outriggers and their feet | feet span 1.50 m (+-50 mm) when down |
   | `target` | the high work point (a cleat or beam) | 2.0 m up or more |
2. Actions, in order (log names): `outriggers_down`, `unfold_arm`, `extend`, `reach_target`, `retract`, `fold_arm`, `outriggers_up` (drive-in and other steps may come between).
3. Rules, measured every 0.05 s:
   1. Reach (horizontal, mount centre to tip centre) never more than 2.6 m.
   2. Whenever the tip is above 0.75 m, all 4 feet are on the ground (lowest point within 10 mm of y = 0).
   3. During `reach_target` the tip is within 0.15 m of the target, and the mount is within 2.0 m (horizontal) of it: CAIRN's park rule for high work.
   4. Nothing passes through anything: body, arm sections, tip, outriggers, feet, target (arm_slide may slide in arm_fixed; outriggers may slide in the body). Nothing below the ground.
   5. At the end the arm is folded (tip at or below 0.75 m) and the outriggers are up.
4. LOAD CHART (CAIRN_GRADE): 20 / 16 / 12 / 10 kg at 1.0 / 1.5 / 2.0 / 2.6 m. `act('lift', {kg, reach})` must allow each chart point, refuse 1 kg over it, refuse 15 kg at 1.75 m, refuse anything beyond 2.6 m, and refuse ANY lift while the outriggers are up. Between chart points use the lower (next longer reach) figure.
5. iPad: at most 100,000 triangles, 150 draw calls. 12 shots (travel, travel side, parked, outriggers close, unfold, extend, reach, tip close-up, top view, retract, folded, end).

## Not checked (look at the shots)
That the crab is OUR crab; locking pins and coupler detail; that the motion looks like a machine (no wobble, no snapping).
