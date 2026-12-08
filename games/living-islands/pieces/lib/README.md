# pieces/lib: the shared kit for piece pages

Small on purpose. A piece page MAY use it; it must still publish the page hook below, because the checks and the shot taker only talk to the hook.

## Files
1. `kit.js` (browser, classic script) -> `window.PieceKit`. Real metres, kilograms, seconds. Ground is y = 0.
2. `obb.js` (browser) -> `window.PieceOBB`: oriented boxes and the "no pass-through" test.
3. `harness.js` (node, CommonJS): serves the repo, opens a page in headless chromium, measures it from outside. Used by `tests/piece-shots.js` and every `pieces/<name>/check.js`. Pages never load it.
4. `../vendor/three.min.js` is three.js r128 (same file as `rubble/vendor/three/three.min.js`), sets `window.THREE`.

Load order in a page (pieces/<name>/index.html):
```html
<script src="../../vendor/three.min.js"></script>
<script src="../lib/obb.js"></script>
<script src="../lib/kit.js"></script>
```

## kit.js
1. `PieceKit.stage({ground, sky, groundColor, shadows, fov})` -> `{renderer, scene, camera, lights:{hemi, sun}, ground, onFrame:[], frames}`. Sky, hemisphere + sun, a square ground (side `ground` m, default 20) named `ground`, render loop. Push `dt => ...` into `onFrame`.
2. `PieceKit.orbit(camera, dom, {target:[x,y,z], dist, yaw, pitch})` -> orbit camera. Drag turns, wheel/pinch zooms. `set({target, dist, yaw, pitch})`.
3. `PieceKit.player(steps, reset)` -> step-player. `steps = [{name, dur, run(u), data}]` in order. `run(u)` SETS the scene for progress `u` (0..1) of that step; it must not add to it. `reset()` puts the scene back to time 0. Then `seek(t)` reaches any time exactly, and fast-forward is `fastForward()`. Also `play(speed)`, `pause()`, `tick(dt)` (put it in `onFrame`), `t`, `duration`, `log()` -> `[{name, t, data}]` of steps started so far, `current()`, `setSteps(list)` (to rebuild after a reset with options, e.g. a miss).
4. `PieceKit.ledger()` -> `add(kind, n, note)` with kind `used | made | offcuts | staged` (stock, pieces) or `dug | back | heaps` (dirt, m3); `balance()` -> `{stock, dirt, ok}` where stock is used = made + offcuts + staged and dirt is dug = back + heaps; `get()`; `clear()`. Clear it in `reset()` and add in step `run(u)` when `u` reaches 1, so seek gives the same numbers every time.
5. `PieceKit.solids(objects, allow, tol)` -> pairs passing through each other now (for your own debugging; the checks measure it themselves).
6. `PieceKit.stats(scene)` -> `{triangles, drawCalls}`.
7. Shape helpers: `box(name, [x,y,z], colour, centred)`, `cyl(name, r, len, colour, segs, centred)` (base at y = 0 unless centred), `rope(name, r, colour)` + `aim(mesh, a, b)` to stretch a rope between two points, `mat(colour)`.
8. `PieceKit.expose(api)` -> publishes `window.__piece` and sets `ready: true`. Getters are kept (`get duration() { return player.duration }`).

## obb.js ("nothing passes through anything")
Each named object is measured as ONE box in its own frame (all visible meshes under it). Two boxes pass through each other when they overlap by more than `tol` (2 mm) on every separating axis. Touching is allowed. Hidden objects are skipped. So: name each solid part (a leg, a drum, a load) as its own object; a long L-shaped group is one big box, so split it if it must sit close to other things. Ropes and lines are not solids; do not list them.

## The page hook: window.__piece (the contract the checks read)
| field | what |
|---|---|
| `ready` | true when the scene is built |
| `scene`, `camera` | the three.js scene and the camera the player sees |
| `shots` | 12 entries `{name, setup()}`; `setup` puts the scene and camera in place (may return a promise). Cover menu/start, mid-action, close-ups, end. |
| `duration`, `seek(t)` | length of the whole piece in seconds; `seek` sets the scene to time `t` exactly (the kit player does this) |
| `log()` | actions started up to now: `[{name, t, data}]`, in order |
| `state()` | the piece's own numbers (see its README), e.g. brake, drum angle, pressure |
| `ledger()` | `{used, made, offcuts, staged, dug, back, heaps}` or null when nothing is counted |
| `act(name, args)` | try an action now; returns `{ok:true}` or `{ok:false, reason:'plain words'}`. Limits are refused here. |
| `reset(opts)` | start again with options (e.g. `{miss:true}`, `{seed: 7}`), then `seek` works on the new run |

Object names that a piece's check looks for are listed in that piece's README. The check finds them with `scene.getObjectByName(name)` and measures them itself (sizes, positions, pass-through), so the page cannot just say it is right.

## Commands (run from the repo root)
```
NODE_PATH=/opt/node22/lib/node_modules node games/living-islands/pieces/<name>/check.js            # last line RESULT PASS
NODE_PATH=/opt/node22/lib/node_modules node games/living-islands/tests/piece-shots.js <name>       # 24 pictures in pieces/<name>/shots/
```
Both take `--dir <folder>` to test another copy of the page served at the same address (that is how PROOF.md was made).
