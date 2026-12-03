# G1 plank chain: first uncut footage (stepped capture, software GL)

STEPPED CAPTURE, not real time. Software GL only (chromium swiftshader, no GPU, no iPad; `device=ipad` only selects the page's iPad layout). 1024x768 frames. The game ran on playwright's fake clock, 0.25 s of game time per clock tick (the cap of `capture/capture.js` clock mode), 12 fps output. Some stages capture only every 2nd to 4th tick (speed per stage is in `log.json`: `stages[].speed`). No frame was edited. Nothing was added to the game page.

## Files

| File | What |
|---|---|
| `run_chain.js` | The driver. It uses the exports of `capture/capture.js` (stepping banner, frame names, GL args) and its method (fake clock, `clock.fastForward` per frame), but runs ONE page for the whole chain (capture.js opens a fresh page per shot, which cannot carry a plank from water to cistern). |
| `runB_noPolishGfx/` | RUN B, the complete chain. URL `islands_look.html?game=gift&device=ipad&custody=1&dev=1` (NO `polish=1&gfx=1`, see "Finding"). `chain.mp4` (424 frames, 800 px wide), `frames/frame_NNNNN.jpg` (every 6th frame: 1, 7, 13 ...), `log.json` (every action with its kind, per-stage state samples, job phases). |
| `runA_requestedUrl/` | RUN A, the URL as asked (`...custody=1&polish=1&gfx=1&dev=1`). `chain.mp4` (588 frames), every 6th frame as jpg, `log.json`. Ends stuck (see Finding). |

Frame to stage map, run B (`log.json` has the exact table): 1-30 water; 31-44 rowing to the plank; 45-60 plank on the tender; 61-84 row to the beach landing; 85-96 docking and the dock card; 97-120 plank on the dock; 121-134 carry up the beach; 135-154 plank in the yard bay; 155-235 waiting for robot 0 to be sent and walk; 236-277 arm unfold and align; 278-343 grip and carry; 344-393 set on bracket and return; 394-400 held press (install); 401-424 installed. Run A has the same stages to frame 254, then robot at the bench stuck.

## What is real, what is a button, what is a shortcut (from `log.json`, `actions`)

Real game motion (the page's own loop on the clock, no handle poked): the boat rowing and its autopilot, loading the plank when the boat is within reach, docking glide, the unload and the plank gliding to the dock, the carry up the beach (walked by the game's code once the button started it), robot 0 being sent by the game, walking to the bench, unfolding its arm, the measured align, finger close, lift, carry, set on bracket, fold, the ledger log lines, stage 3 to 4 on the held press. Job phases seen in run B: unfold, engage, carry, dest, open, return.

Button presses and taps, done through the page's own handles (same functions the on-screen buttons call):
1. `__gift.setHour(8)`: setup, daylight. The arrival is 05:00. (Setup, not gameplay.)
2. `__boat.goTo(x,z)` at the plank (re-tapped each block as it drifts) and at the beach berth: a tap on the water. The boat started already in drive mode, so no Row press was needed (a first try pressed `__boat.press()` while driving, which means Dock, and was discarded).
3. `__boat.dockHere()`: the Dock button, called only once the boat was 2.1 m from the beach berth.
4. `__boat.unload()` then `__gift.closeCard()`: the Unload button on the dock card.
5. `__custody.startCarryUp(true)`: the handler of the "Carry it up" card button. The card was not opened on screen; its handler was called directly.
6. `__gift.phys().startAct("site", true)`: the held press on the cistern site that fastens the plank.

SHORTCUT (not how a player gets there): `__gift.phys().forceBuild("cistern", 3)` plus `placed[2]=0, hand=[]` jumps the cistern to its lining stage. This is the same setup `tests/custody-page-test.js` uses. The cistern's earlier stages are not filmed. It happens at frame 154, between the bay and the robot.

## Finding (real, from this run)

With the requested URL (`polish=1&gfx=1`) the robot's job stalls at `align`: `STUCK: the arm cannot reach: the strap is -14 cm off the pad in height`. It never grips, so run A stops with the plank on the bench (place `yard_bay`). Three further page probes (advance-stepped, not filmed) gave: `device=ipad` alone completes the grip; `polish=1&gfx=1` on desktop stalls at align; the page test's own URL completes. So `polish=1` and/or `gfx=1` breaks the measured grip; I did not separate the two. Run B drops them and completes: ledger place goes water, tender, dock, yard_bay, gripper:carrier0, site:cistern:lining1, installed:cistern:lining1 (log lines 1 to 17 visible on the dev overlay in the late frames).

## What the frames show (honest)

Read with the Read tool (original PNGs, not all kept as jpg): run B frames 22, 55, 110, 150, 300, 420; run A frames 20, 52, 110, 330 (plus seven frames of an earlier discarded pass).

- The dev overlay (ledger, job phase, log) is on in every frame (the requested `dev=1`), and is the strongest evidence of the chain: it reads `plank-001 @ water / tender / dock / yard_bay / gripper:carrier0 / installed:cistern:lining1`.
- Plank visible: only on the dock (B 110: a pale-ended board on the grass above the beach). NOT visible in the water frames (B 22), NOT visible on the tender (B 55 shows sand and the sea edge, the boat is out of frame), NOT visible in the bay frame (B 150).
- Robot visible: B 150 shows a robot (a tracked unit with a domed top) at the yard, not holding anything. B 300 (overlay says the plank is in carrier0's gripper) shows no robot and no plank, only grass and a bush. B 420 (overlay says installed) shows grass and no cistern or plank.
- So the camera framing failed in most stages: my follow-camera (`__li.setView` plus `__gift.focus`, smoothed onto the plank or robot position) did not keep the subject in frame. I did not find out why in the time box. The mp4s will therefore NOT show the grip, the carry or the lining as pictures. They show the overlay text stating it, and a few dock and yard frames.
- The sea renders as white and black blocks in the low shots (software GL artefact on this page, also with red speckle in run A). The early frames show the tide out (-0.34 m) with the boat on sand shading.
- Run B had a console error `rotate(NaN)` in an earlier pass (a camera NaN of mine while the plank was aboard, since fixed in the script); the final run B logged none.

## Gaps and not proven

- No clear picture of the robot gripping, carrying or lowering the plank. The chain is proven by the ledger and overlay in this session, not by footage you can cut. A re-shoot needs a camera that tracks the arm tip (`__custody.rig(0).pad`) at close range; the handle for the pad world position exists.
- Water to tender is not seen at all (plank not in frame). No boathook (does not exist in the game).
- Cistern stages before lining are skipped (shortcut). Rain into a finished cistern not filmed.
- Probes and discarded passes are not in the repo; only run_chain.js is.
- Not real time, not a device, not a frame rate. Software GL look differs from a GPU.
- Run A (requested URL) does not complete; run B differs from the requested URL by omitting `polish=1&gfx=1`.
