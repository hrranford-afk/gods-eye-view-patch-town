# P2 WINCH: A-frame winch, trial lift 50 mm, pause, lift, brake

Page: `pieces/winch/index.html`. Check: `node games/living-islands/pieces/winch/check.js` (never edit it). Kit and hook: `pieces/lib/README.md`.
Sources: `atlas/pack_6dec_buildings/Pencil/16_Winch.jpg` (winch head with positive brake, removable drive module that docks, guyed A-frame with head pulley, sling, pivot shoe, ground frame, ground-screw anchors) and `atlas/blueprints/STONE_STORE_STRESS_TEST.md` (CAIRN decisions 2, 3, 9: tilt-up raising, LIFT RULES, kit list "winch + drum + brake, A-frame (3 poles), 6 ground screws").
GUESSED (not in the repo, game values; say so in NOTES.md if you change them): head height, drum size, leg length, rig rating 250 kg.

## Spec
1. Real metres, ground y = 0. Objects named exactly:
   | name | what | size |
   |---|---|---|
   | `leg_1`, `leg_2`, `leg_3` | the three A-frame poles (one object each, a straight pole) | 2.6 - 4.5 m long |
   | `head_pulley` | pulley at the A-frame head | top 2.6 - 3.6 m above ground |
   | `drum` | winch drum (rope wound on it) | diameter 0.15 - 0.40 m, length 0.20 - 0.60 m |
   | `brake` | positive brake on the drum (spring on, power off) | |
   | `winch_frame` | bolted base / ground frame | |
   | `drive` | removable drive module = the crab's rear PTO; docks to the winch | |
   | `anchor_1` .. `anchor_6` | ground screws (winch frame, A-frame feet, guy) | |
   | `load` | the timber or block being lifted; starts ON the ground | |
2. `state()` returns `{drumAngle (radians, total turned), brake (true = holding), ropeOnDrum, ropeOut, ropeTotal (m)}`.
3. Actions, in this order (log names): `anchors_set`, `thread_rope` (over the head pulley), `dock_drive`, `hook_sling`, `take_slack`, `trial_lift`, `trial_pause`, `check_anchors`, `lift`, `hold`.
4. LIFT RULES (STONE_STORE decision 3), all measured by the check every 0.05 s:
   1. TRIAL LIFT 50 mm and pause: during `trial_pause` (at least 2 s) the load hangs 40 - 60 mm off the ground, brake on, and it goes no higher before the pause ends.
   2. Brake holds whenever the drive stops: the drum never turns with the brake on; brake off and drum stopped for more than 0.5 s is a fail.
   3. No magic: the load moves only when the drum turns.
   4. Rope counted: ropeOnDrum + ropeOut = ropeTotal (1 mm) at all times.
   5. No side pull: the load stays within 0.1 m of its vertical line.
   6. Never release a sling under load: `act('unhook')` while the load is up is refused.
   7. Over the rig rating is refused: `act('lift', {kg: 1000})`.
   8. `act('stop_drive')` mid-lift: `state().brake` is true at once.
5. Nothing passes through anything: load, drum, brake, drive, winch_frame, legs (legs may meet at the head; drum may touch brake and frame).
6. Ledger (`ledger()`): balances at every moment; counts at least the 6 ground screws and the sling (used >= 7).
7. The load is lifted at the end at least 0.5 m.
8. iPad: at most 100,000 triangles, 150 draw calls. 12 shots (start, anchors, threaded, docked, slack, trial lift close, brake close in the pause, load close in the pause, lift, hold, end).

## Not checked (look at the shots)
Rope really runs drum -> head pulley -> sling; guy lines; brake looks like the plate; the drive is OUR crab's PTO module (no other robot).
