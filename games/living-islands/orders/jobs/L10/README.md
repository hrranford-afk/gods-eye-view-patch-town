# L10 SHOTS: score a film shot by rules

The film-crew robot must learn good shots. This job is the rule judge only: given where the camera is and what it sees,
give the shot a score. Plain node, no browser, no pictures.

## Files you make
1. `film/shot_score.js`
2. `film/package.json` with `{ "type": "commonjs" }`
3. `film/tests/test_shots.js` (your own tests, at least 40 checks, last line `ALL PASS (N checks)`)

## World and camera (metres, degrees)
4. y is up. A camera is `{ pos: [x, y, z], yaw_deg, pitch_deg, roll_deg, fov_deg, aspect }`.
5. Forward `f = [sin(yaw)cos(pitch), sin(pitch), cos(yaw)cos(pitch)]` (yaw 0 looks along +z, yaw 90 along +x, pitch up is +).
   Right `r = [cos(yaw), 0, -sin(yaw)]`. Up `u = f x r` (cross product).
6. Roll is ONLY used for the horizon score, not for projection.
7. `project(camera, p)` returns `{ u, v, in_front }`: `d = p - pos`, `z = d.f`, `x = d.r`, `y = d.u`.
   `in_front` is `z > 0.01`. `tV = tan(fov/2)`, `tH = tV x aspect`. `u = 0.5 + 0.5 x / (z tH)`, `v = 0.5 - 0.5 y / (z tV)`.
   (u = 0 is the left edge, 1 the right edge; v = 0 the top, 1 the bottom.) If not in front, u and v can be anything.

## The shot
8. `score(shot)` with `shot = { type, camera, subject: { min, max, facing_deg? }, obstacles: [{ min, max }], hold_s, orbit_deg_s? }`.
   Boxes are axis-aligned, `min` and `max` are `[x, y, z]`.
9. Refused with `{ ok: false, why }` when: type is not `'wide'`, `'close'` or `'orbit'`; a vector is not 3 finite numbers;
   a box has min above max on any axis; fov_deg not 10 to 120; aspect not 0.5 to 3; yaw/pitch/roll not finite; hold_s not a number 0 or more;
   obstacles not a list; facing_deg given but not finite; type orbit without a finite orbit_deg_s.
10. Otherwise returns `{ ok: true, total, parts: { in_frame, clear, hold, type, thirds, lead, horizon }, why: [ ... ] }`.

## Gates (true or false; if ANY is false, total is 0 and `why` says which, in plain words)
11. `in_frame`: all 8 corners of the subject box are in front and have u and v from 0 to 1.
12. `clear`: the camera point is not inside any obstacle box (edges count as inside), AND the straight line from the camera
    to the subject box centre does not touch any obstacle box (edges count).
13. `hold`: hold_s is at least: wide 4, close 2, orbit 6 (export `MIN_HOLD_S = { wide: 4, close: 2, orbit: 6 }`).
14. `type`: `h` = biggest v minus smallest v of the 8 corners (how tall the subject is on screen).
    wide: h at most 0.35. close: h at least 0.5. orbit: |orbit_deg_s| from 5 to 30, AND the angle between f and the line to the
    subject centre is at most 10 degrees.

## Soft parts (0 to 1)
15. `thirds`: project the subject box centre to (uc, vc). d = distance to the nearest of the four points (1/3 or 2/3, 1/3 or 2/3).
    thirds = max(0, 1 - d / 0.25).
16. `lead`: no facing_deg: 1. Else the facing direction is `[sin(facing), 0, cos(facing)]`; s = that . r.
    |s| < 0.2: 1. s > 0 (moving right on screen): 1 if uc is 0.5 or less, else 0. s < 0: 1 if uc is 0.5 or more, else 0.
17. `horizon`: a = |roll_deg|. a 2 or less: 1. a 10 or more: 0. Between: (10 - a) / 8.
18. `total` = all gates true ? `Math.round(100 x (0.4 thirds + 0.3 lead + 0.3 horizon))` : 0. When a gate is false, the soft parts are still computed
    (lead and thirds use the projected centre even if it is off screen).

## Check
`node orders/jobs/L10/check.js` from `games/living-islands`. Done only when it prints `RESULT PASS`.
