# GIFT_SPOTTER: a lookout robot, a second robot type for the Gift (3 Dec 2026)

Owner decision: the water robot (pontoon) is dropped (ROBOT_RADICAL.md, end) and the tall three-legged stilt robot, the SPOTTER, is wired into the Gift as scenery with one job. Flag: `&spotter=1` on a Gift page (`islands_look.html?game=gift&spotter=1`). Off by default.

Tags: VERIFIED = run in this pass (software GL, not a device). TUNING = a design number. UNVERIFIED = not shown.

## What it does
- Model: `assets/collector/world_robots/robot_596e2ce906_live.glb` (recipe seed 5, plan `spotter`, 2,300 triangles, about 2.0 m high at the camp robots' 1.6 exaggeration). No new asset.
- Post: the most seaward dry ground 3.2 m beside the jetty (the dock end when the ground reaches it, else the tide line; with nothing dry enough, the highest free ground of the scan). It faces the sea and sweeps its head +-0.55 rad across it (one sweep in about 18 s).
- Job: the storm layer knows when the next storm is due (`nextDue`). When it is due within 1.5 game hours and has not started, the lookout turns its head to the weather, its lamp goes from a dim pulse to a quick amber blink, it walks up to higher ground (alert ground 1.55 m: the surge peaks at 1.3 m) and the page shows ONE toast ("The lookout on the shore has turned its lamp to the sea. Weather is coming in: there is time to bring the boat in."). Hand play first hears of a storm at the due hour, when the storm layer's own toast ("The glass is dropping") shows. In the storm the lamp is steady; afterwards it goes back to watching. Information only: it never starts, delays or changes a storm, the tide, the stock or the save. At the pace measured in the page test (0.0026 game hours per second of play) 1.5 game hours is about ten minutes of play (UNVERIFIED at other clock speeds: waiting for dawn runs the clock faster).
- Lamp (a status light, no face, no speech): dim pulse = watching, quick blink = weather coming, steady = the storm is on. The visor glow strip stays dark.

## The physical contract
- No magic movement. The body turns at most 1.6 rad/s and steps forward only along the way it faces and only while it faces its goal within 0.6 rad, at most 0.6 m/s (the physical layer's robot maximum is 0.9). The head is a real joint (the model's own `head` node, turned about the vertical) at most 1.4 rad/s and 1.35 rad off the front. Nothing appears at the post: it starts on the yard side and walks (about 20 s). VERIFIED: pure test (no step longer than speed x dt, no sideways slide, a turn is not a move) and the page test (distance walked is distance moved, never faster than 0.6 m/s).
- Real walking with the model's `walk` clip, its time driven by the distance moved. HONEST: the clip is a loop, not planted feet, and there is no foot IK, so the feet may slide a little on the ground (turns, slopes, a changed pace). Standing, the legs are still.
- It carries nothing and has no arm clip. It is not a robot of the camp routine (`camp_start.js` does not know it: the sim still has the same robots), it does not enter the plank custody chain (`custody_bridge.js`, `custody/custody.js` and `boat_drive.js` are untouched; `&custody=1` behaves as before: one plank, no error), it is not a tap target, and it writes nothing to the save.
- UNVERIFIED: it does not avoid other robots or people on its way; it does not look at the world's actual wind (the weather bearing is the storm's own swirl place when the storm runs, else a seeded side of the dock bearing).

## Wiring (small)
- `spotter.js` (new): PART A pure (post, step, head, rule, lamp), PART B page (lazy load, placement, head joint, walk clip, lamp).
- `islands_look.html`: one loader line, only on a gift page with `spotter=1`. No flag: the file is never fetched.
- `gift_day.js`: `SPT()` handle, `attachSpotter()` (returns at once without the flag), one call in `start()`, one guarded call in `tick()`.
- Loading: one GLB, requested only after 1.5 s of play, after the camp's own robots are ready (at most 20 s of waiting), over fetch on http or the base64 twin `.js` on file://. If it fails nothing is drawn, the lookout logic still runs and no error is raised (the browser itself notes the failed request).

## Tests
`node tests/spotter-test.js` (82 checks, pure); `python3 tests/spotter_mutants.py` (68 mutants of `spotter.js` and its three hooks, all caught); `NODE_PATH=$(npm root -g) node tests/spotter-page-test.js` (41 checks, headless software GL: flag off unchanged, flag on zero console errors, walk, head joint, legs, custody unchanged, the warning, a missing model); pictures: `NODE_PATH=$(npm root -g) node tests/spotter-render.js th=3.5 wth=3.5` writes `shots/spotter-dock.png`, `spotter-yard.png`, `spotter-alert.png`.

## Gaps
1. In the pictures the head turn is hard to see at this distance; the numbers (head -0.55 rad, joint quaternion) are in the page test. A close-up was tried and dropped (the free camera aims at the ground).
2. The post is often the fallback "highest free ground" (the shore beside the jetty is crowded with crates, planks and rocks), so it can stand a little inland of the tide line.
3. The Lab URL needs `&spotter=1` and a Gift page; the world robots of `?world=NNN&life=1` are a different layer and not affected.
