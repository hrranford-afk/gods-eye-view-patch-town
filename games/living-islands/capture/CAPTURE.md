# Capture harness for The Gift (opening film)

Rule from the owner: the opening film is captured from actual gameplay only. This harness drives the real page through the handles and page parameters that already exist, records frames, and writes down exactly how every shot was reached. It never edits a game file and never fakes a shot.

New files only, all in `capture/`: `capture.js`, `shotlist.example.json`, `shotlist.smoke.json`, `tests/capture-test.js`, `package.json` (marks this folder CommonJS), this file.

## Run

```
cd games/living-islands
NODE_PATH=$(npm root -g) node capture/capture.js --shots capture/shotlist.example.json --out /some/folder
```

It starts `python3 -m http.server` in `games/living-islands` on a free port, opens `islands_look.html?game=gift&device=ipad` plus each shot's parameters, and writes into `--out` (default `capture/out/<time>`):

- `frames/<shot id>/frame_00001.png ...` the numbered frame sequence
- `<shot id>.mp4` and `<shot id>.gif` per shot (ffmpeg, steady frame rate, honesty tag in the mp4 metadata), plus `film.mp4` and `film.gif` for all captured shots joined in list order
- `log.json` how every shot was reached (written after each shot)

Useful options (`--help` has all of them):

| option | meaning |
|---|---|
| `--url URL` or `--base 'path?query'` | a full page URL (no server is started) or the page served from `--root` |
| `--root DIR` | folder served, and the page source read to check `needs` (default `games/living-islands`) |
| `--size 1920x1080` | viewport (default 1280x720; software GL cost scales with pixels) |
| `--only id,id` | run only these shots |
| `--dev` | add the page's own developer overlay (`&dev=1`). Default is CLEAN: `&dev=0`, no overlay. Pass more with `--extra "custody=1"` (every shot) or a shot's `query` |
| `--hide-hud` | hide the game's DOM interface in the frames (canvas only). The default keeps the game's normal clean HUD |
| `--real-time` | record the live page with playwright video instead of stepping (for a real GPU) |
| `--gl-args "..."` or `none` | chromium arguments. Default `--use-gl=swiftshader --enable-unsafe-swiftshader --no-sandbox` (software GL). On a real GPU machine use `--gl-args none` |
| `--step-mode clock\|advance` | see below |
| `--three FILE` | local three.js r128 (default `$THREE_JS`, else `/tmp/three.js` if present, else the page's CDN) |
| `--have "text;text"` | tell the harness a `feature:` need now exists (matches by text) |
| `--dry-run` | validate, check needs, print the plan, open no browser |

Test: `NODE_PATH=$(npm root -g) node capture/tests/capture-test.js` (68 checks; the last part is a short real run of 2 shots x 12 frames; `CAPTURE_TEST_NO_RUN=1` skips it).

## STEPPED CAPTURE, not real time

The default mode is stepped, and it says so everywhere: on screen at the start and for every shot (`STEPPED CAPTURE, not real time: 0.0833 s of game time per frame, 12 fps output (1.00x game speed), step mode clock`), in `log.json` (`banner`, and per shot `stepped.stepSeconds`, `stepped.speed`, `honesty`), and in each mp4's metadata comment. Nothing from this mode is live footage.

How the stepping works (found by trying it, not assumed). The page's loop is `requestAnimationFrame` with the game's own tick of `dt` (capped at 0.25 s in `gift_day.js`). In `clock` mode (default) the harness installs playwright's fake clock after the page has loaded, then per frame calls `clock.fastForward(step)`. That makes the page's own loop run exactly once with `dt = step`, which renders one frame. The log records that the page rendered exactly one frame per captured frame. Sky, sea, robots and the physical sim all move on that same clock. The step cannot exceed 0.25 s in this mode (a shot list that asks for more is rejected with the fix named). In `advance` mode the harness calls `__gift.phys().advance(step)` per frame instead (the approach `tests/physical-page-test.js` uses); that moves the physical sim by any step, but the sky and sea only get a 17 ms clock tick, so use it for jumps, not for smooth motion.

Speed seen here: about 3 s per 960x600 frame including the screenshot (12 frames took about 35 s after a 10 s page load). The old estimate of 5 s per frame was larger; a 1280x720 or bigger frame will cost more.

## The shot list

A JSON file: `{"shots": [ ... ]}` (a bare array also works). Unknown fields are rejected, so a typo is caught by name.

```
{
  "id": "04-yard-bay",                       lower-case letters, digits, - _ ; unique
  "title": "The yard bay",                   free text, for the log
  "query": "stage=yard",                     real page parameters (text or object); do not set dev
  "needs": ["&stage=yard", "handle:__gift.phys().layout", "feature:..."],
  "setup": [ {"call": "__gift.setHour", "args": [9]}, {"wait": 500} ],
  "camera": { "ease": "inOutCubic", "keys": [
      {"t": 0, "anchor": "yard", "dist": 22, "theta": 0.3, "phi": 0.6},
      {"t": 1, "anchor": "yard", "dist": 15, "theta": 0.9, "phi": 0.42} ] },
  "duration": 4, "fps": 12,                  frames = round(duration x fps), 1 to 3000
  "step": 0.0833                             optional game seconds per frame; default 1/fps (1x speed)
}
```

**Start state** is only a page parameter (`query`, for example `stage=yard`, `stage=evening`, `weather=rain`, `cam=bow`) plus `setup` calls. A setup `call` is a plain handle path on the live page, such as `__gift.setHour`, `__gift.addStock`, `__gift.doBuild`, `__gift.clickBtn` (the same button a player taps), `__gift.phys().startAct`, `__gift.phys().advance`, `__boat.teleport`. A path segment ending in `()` is called to get the next object. No other code can be run. Each call and what it returned goes into `log.json`. A call whose handle is missing makes the shot skip; a call that throws makes it fail (logged, run continues).

**Camera.** The page has one camera handle: the orbit set by `__li.setView({tx, tz, ty, dist, theta, phi})` (radians; position = target + dist x (sin theta cos phi, sin phi, cos theta cos phi)), with `__gift.focus` called alongside so a card or robot focus move does not pull it away. There is no free eye-position handle. A key may therefore give a target (`anchor` or `{x,z,y}`) and orbit values, or an `eye` position, which the harness converts to the orbit. Keyframes interpolate between `t` values (0 start, 1 end) with `linear`, `inOutCubic` (default), `inOutSine`, `outCubic` or `inCubic`; a field left out is carried from the key before. Leave out `camera` to keep the game's own framing. The game's bow view exists as `&cam=bow` (and `__boat.bow`); it is a page mode, not a keyframed path. Anchors, read from the page's own handles: `float0..` (loose planks), `tender`, `tender-wp`, `yard` (middle of the four stores), `post`, `dock`, `crate`, `hut`, `stump`, `shore`, `wreck`, `barrel`, `robot0..`, `build:<id>`, `site:<id>` (the build site mark). An anchor the page cannot answer skips the shot.

**Needs** decide whether a shot may run at all.
- `&name=value`: the page source (the `.html` and `.js` files in `--root`) must read that parameter (`get('name')` or `has('name')`). `&custody=1` is skipped today because no page reads `custody`.
- `handle:path`: the handle must exist on the live page after it loads.
- `feature:text`: something that does not exist yet. Always skipped, with the text as the reason, unless `--have` names it.
A skipped shot is printed, written to `log.json` with `status: "skipped"` and its reason, and produces no frames.

## The example list (10 plank chain shots)

Run today against the page at this commit: 01 (floating plank) and 04 (yard bay) capture. 05 and 06 skip (`&custody=1`, not read by any page). 02, 03, 08, 09, 10 skip with a named missing feature. 07 (cistern stakes and string) skips on purpose: its setup runs on real handles, but a frame check showed the stakes were not in view, so it is held back until someone looks at it again (`--have "stakes and string visible"` to try it).

## Honest limits

- Stepped capture is not live footage. It is the real game run on a fake clock with a fixed step. It shows what the game does, not how it feels at speed, and not how a device runs it.
- Software GL (swiftshader), about 3 s per small frame, slower at 1080p. No iPad, no GPU frame rate and no real timing were measured. `device=ipad` only selects the page's iPad interface preset.
- Frames are playwright screenshots of the page, so they include the game's HUD unless `--hide-hud` is given. Cards, toasts and hints appear as the game shows them.
- The camera is the orbit only (above). No free-fly, no lens or focus controls beyond `fov` and `ty` on pages where the sky clock is on (the Gift page turns it on).
- `--real-time` was exercised here only for a 1 s clip under software GL, which is choppy and proves only that the path works (video, cut to the shot start, mp4 and extracted frames). Judge it on a real GPU machine.
- Scripted routes exist only where a handle exists. Several plank chain moments (boathook, gripper, staves, lining, rain into a finished cistern) are not in the game yet or have no proven route; the harness will not fake them.
- The `wait` poll uses the page's own settle time (3.5 s) before setup; a slow machine may need `--ready-timeout`.
