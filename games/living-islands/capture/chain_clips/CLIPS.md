# Plank chain: six short clips (stepped capture, software GL)

Every clip is STEPPED CAPTURE on a playwright fake clock, software GL (chromium swiftshader, no GPU, no iPad), 1024x768 frames scaled to 800x600, 12 fps, h264 yuv420p. The game's own loop ran on the clock (0.25 s of game time per tick; a frame is 1 to 4 ticks, the speed is burned into each caption). Not real time. No game file was edited.

Driver: `run_clips.js` (one page, one session, so the plank carries through all parts). Captions and encoding: `make_clips.py`. All per-frame data (ledger place, job phase, camera distance, whether the subject projects on screen, each handle call with its frame) is in `meta.json`.

## IMPORTANT: which flags, and why (read this first)

**With `polish=1&gfx=1` the plank, its bench and the lining bracket are NOT DRAWN in the water, on the dock and on the yard bench** (they are drawn again once the robot holds the plank, and on the boat). Proof, same frames, same camera: `evidence/bay_owner_flags_polish1_gfx1_f28.jpg` (empty grass where the bench and plank are) against `evidence/bay_no_polish_f44.jpg` (plank on its two sleepers); and `evidence/grip_owner_flags_f112.jpg` against `evidence/grip_no_polish_f112.jpg` (fingers at the strap, with the plank visible only in the second). The ledger says the same thing in both (place yard_bay). I did not find the cause or separate `polish=1` from `gfx=1` (time box). The camera was on the plank's real position in both (projected position in `meta.json`, `plp`).

So the main clips (`part1.mp4` ... `part6.mp4`, `all_parts.mp4`) use `islands_look.html?game=gift&device=ipad&custody=1` (no `polish=1&gfx=1`, no `dev=1`; clip 6 run adds `giftsave=1`, see below), where the chain can be seen. `owner_flags/` holds clips 1 to 5 as the owner will run them (`...&custody=1&polish=1&gfx=1`, run before the camera was made steeper; clip 6 not shot with those flags): the robot, arm and fingers are visible, the plank is not until lifted. The earlier grip stall under `polish=1&gfx=1` is fixed in this branch: the chain completes with those flags (`owner_flags/meta.json`, ledger reaches installed).

## Camera fix (why the subject stays in frame now)

Per frame, from real world positions: plank mesh (`__custody.plankPos()`; the boat position while it is aboard), boat (`__boat.state().b`), robot rig pad (`__custody.rig(0).pad`), cistern site (`__gift.spots().build.cistern`). A fixed distance and look-at are set through `__li.setView({tx,tz,ty,dist,phi,theta,fov})` (`ty` = subject height, `fov` narrowed for close-ups; the page clamps `dist` to 9 minimum). Causes of the earlier loss, found: (1) the camera height is `sin(phi)*dist` from y=0, not from the subject, so a fixed phi puts it at the wrong height on a hill; (2) `boat_drive.js` line 723 pulls `cam.tx/tz` onto the boat every tick in drive, errand and docking mode, unless `__gift.focus` is active (I call it with a point 0.7 m off the subject during boat modes, so it stays active; `setView` then puts the camera exactly on the subject each frame); (3) the earlier script forced `dist >= 13` and `phi >= .85`. After each frame the subject is projected through the page's real camera: `inFrame` is false in only 2 frames of the six clips (clip 2, frames 34 and 35).

Remaining framing limit: low-poly pines and bushes can still stand between the camera and the subject; clips 3 to 5 use steep views to avoid it.

## The clips (main set, no polish/gfx)

Frame numbers are frames of that clip's own video (the last frame is held 0.5 s). "Real" means the game's own code moved it on the clock; "handle" means I called a function the page's button calls.

### part1.mp4, 52 frames: plank floating, tender reaches it and loads it (0.47 MB)
- Frames 1-24 (0.25 s of game time each): plank on the water, nothing pressed. Game clock set to 08:00 by `__gift.setHour(8)` (handle, setup; arrival is 05:00). The game clock strip still reads 05:00 in the HUD (the strip lags; the ledger and tide are at 08:00).
- Frame 24: handle `__boat.goTo(plank)` (a tap on the water), repeated at frame 36 because the plank drifts. The boat started already in drive mode.
- Frames 25-37 (0.5 s each): REAL, the boat's autopilot rows to the plank. Frame 38: REAL, the game loads the plank (ledger place water to tender). Frames 38-52: plank aboard.
- Saw (read frames 5, 30, 36, 48): plank visible as a pale-ended board on the water inside a red ring in 5, 30 and 36; the boat visible in 30 and 36 (rowing in, low tide, sand showing through the water); frame 48 (loaded) shows the sea and a boat-shaped shadow but NOT the boat or the plank aboard (boat not drawn from this near, steep view; I did not find out why). The sea is partly black and white blocks (software GL), the red ring is drawn by make_clips.py at the plank's real projected position, only on `water` frames, and is named as such in the caption.

### part2.mp4, 55 frames: row to the dock, dock, unload (0.53 MB)
- Frame 0: handle `__boat.goTo(beach berth)`. Frames 1-20 (0.75 s each): REAL boat autopilot. Frame 20: handle `__boat.dockHere()` (Dock button) at 2.7 m from the berth. Frames 21-28: REAL docking glide, docked at 28. Frame 29: handle `__boat.unload()` plus `__gift.closeCard()` (Unload button). Frame 30 on: REAL, the game lifts the plank onto the dock (place dock).
- Saw (frames 6, 24, 33, 50): sea band and sand at 6; at 24 a crate and rock, the boat itself NOT visible; 33 the same with the toast "Unloaded"; 50 the plank on the grass above the beach, pale end visible, plus a second loose plank. The tender hull is mostly not drawn in this clip (same problem as part 1 frame 48). The unloading is therefore shown by the toast, the ledger place in the caption and the plank appearing on dry ground, not by seeing the plank leave the boat.

### part3.mp4, 44 frames: carried up the beach to the yard bench (0.35 MB)
- Handle before frame 1: `__custody.startCarryUp(true)` (the Carry it up button handler; the card was not opened). Frames 1-14 (1.0 s each, 12x): REAL, the game walks the plank up its path; frame 14 place yard_bay. Frames 15-44 (0.25 s): plank on the bench.
- Saw (frames 3, 16, 24, 42): frame 3 plank on the sand beside a rope coil; 16, 24, 42 the plank resting on two sleepers (the bench) in the yard, a dark pine shadow beside it. I did not see the plank in transit between the beach and the bench in a frame I read.

### part4.mp4, 176 frames: robot to the bench, arm unfolds, fingers on the strap, lift, carry (1.62 MB)
- Handle at the start (not photographed): the SHORTCUT `__gift.phys().forceBuild("cistern",3)` plus `placed[2]=0, hand=[]` (same set-up as `tests/custody-page-test.js`): jumps the cistern to its lining stage. The earlier cistern stages are not played. The wait before the game sends robot 0 is cut (not photographed).
- Frames 1-72 (0.5 s): REAL, the game sends robot 0 and it drives to the bench (job phase walk). 73-109: REAL, arm unfolds (phase unfold; close-up on the pad, fov 11). 110-116: REAL, phase engage, fingers close (gap 0.029 to 0.020 m, read from the rig). 117-176: REAL, phase carry, plank lifted off the bench and carried (frames 117+ at 0.25 to 0.5 s each, steep follow view). No handle was touched in this clip.
- Saw (frames 60, 100, 112, 135): 60 the robot at a distance on grass; 100 the arm unfolded with the fingers at the plank's strap end, plank on the bench; 112 (engage) the fingers at the strap, the plank on the sleepers; 135 the plank held by the arm and carried, robot driving. The fingers are on the strap in 100 and 112, but at this zoom I cannot count the finger gap by eye; the gap figure in the caption is the page's own measurement. The finger meshes are not hidden by the arm in this view.

### part5.mp4, 30 frames: set on the cistern bracket, held press fastens it (0.31 MB)
- Frames 1-7 are the end of the part 4 loop: REAL, phase dest (frames 1-5, plank on the arm at the cistern), open (6), return (7), place site:cistern:lining1. Frame 8: handle `__gift.phys().startAct("site", true)` (the held press). Frame 14 on: REAL, the game fastens it, ledger place installed:cistern:lining1.
- Saw (frames 2, 10, 20, 29): the robot beside the cistern staves in 2; "Setting this stage 38 percent. Keep holding." in 10; "Rain cistern: lining." toast and Work 2.5 of 10.5 in 20 and 29. The installed plank itself is NOT identifiable among the staves in any frame I read, and the set-down on the bracket is only 5 frames long. The ledger text, the toast and the progress bar are the evidence, not a clear picture of the plank on the bracket.

### part6.mp4, 70 frames: rain filling the cistern (0.26 MB)
- Before frame 1 (handle, not photographed): a second held press `startAct("site")` finishes the cistern (stage Lid and gutter); `__gift.save()`; the page reloaded with `&weather=rain` (the game's URL parameter: weather cannot be switched at run time here) and `giftsave=1` (saving is off under automation without it). After the reload the cistern is a finished cistern that catches rain (11 L stored, build cistern, gutter drawn).
- Each frame = one handle call `__gift.phys().advance(100)` (100 s of the game's own rain at 1.6 L/s) plus one clock tick: a TIME-LAPSE, 1203x at 12 fps, not real motion. The water number is the game's (`__custody.state().water.ml`): 171 L at frame 1 to 11,239 L of 12,000 at frame 70. Nothing was filled by hand (`fillWater` not used). No overflow was reached.
- Saw (frames 1, 25, 50, 70): a white tank with the gutter and inlet on top, the gauge tube down its side; the blue gauge fill is a sliver at 1, about a third at 25, about two thirds at 50 and nearly full at 70 (matching 4.0, 8.0 and 11.2 kL). The sky is dull and the page's rain streaks are not visible in these frames; the "rain" shows in the HUD weather word and the water number. Camera swings about the tank. Clips 5 and 6 come from two runs (see below), so the tank here is not the one whose plank you saw installed in part 5, but the same chain and driver.

### all_parts.mp4 (2.65 MB): the six clips in order, 800x600.

## Runs

- Clips 1 to 5: run `np2`, URL `islands_look.html?game=gift&device=ipad&custody=1`.
- Clip 6: a repeat run (`np3`) of the same chain, only clip 6 photographed, URL with `&giftsave=1`. (First attempt hung because the fake clock was installed twice; second reloaded into a fresh game because saving is off under automation; both fixed in the driver.)
- `owner_flags/`: run with `&polish=1&gfx=1`, earlier camera values for clips 3 to 5 (lower camera; clip 3 frames 20-28 are partly blocked by a pine).
- Earlier tries (hour 12:30 for high tide): the unload refuses (`itemSupportedOnDock` false), so the run stays at 08:00 (low tide; the plank sits 5 cm under the sand flat at 05:00 and is invisible there, which is why a ring marks it on water frames).

## What is NOT shown

- A clean look at the plank floating: the sea is black or sand-coloured in software GL, the ring marks it; the plank is seen on the water only in some frames.
- The tender hull in part 1 frame 48 onwards and most of part 2.
- Cistern stages before lining (shortcut), the plank clearly on the bracket (part 5), rain streaks (part 6), real-time rain (part 6 is a time-lapse by handle).
- Anything on a real GPU or iPad, any frame-rate claim, sound.
- The clips under the owner's exact flags show no plank on the water, dock or bench (see top).
