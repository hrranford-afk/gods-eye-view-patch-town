# L4 EYES: two eye stalks, each with its own target

Owner: "The crab's got multiple eyes now... it follows multiple things? That'd be fun to watch."
Each eye stalk picks its own target every step and turns toward it, slowly, never through the shell. Plain node, no browser.

## Files you make
1. `crew/eyes_model.js` (new file; do not change crew_model.js)
2. `crew/tests/test_eyes.js` (your own tests, at least 40 checks, last line `ALL PASS (N checks)`)

## Angles
3. Angles are degrees, measured from the crab's nose: 0 = straight ahead, positive = to the right, negative = to the left, 180 / -180 = behind.

## Numbers (export them)
4. `LIMITS = { left: { min_deg: -150, max_deg: 60 }, right: { min_deg: -60, max_deg: 150 } }` (outside this the stalk would hit the shell).
5. `TURN_DEG_S = 90` (most a stalk turns in one second).
6. `PRIORITY = { blade: 4, screw: 3, level: 2, collector: 1, robot: 0 }` (bigger = more important).

## Functions
7. `create()` returns `{ left: { yaw: 0, target: null }, right: { yaw: 0, target: null } }` (plain object).
8. `view(s)` returns a copy of the same shape.
9. `step(s, { dt, targets })` returns `{ ok: true, left: <id or null>, right: <id or null> }` or `{ ok: false, why }`.
   `targets` is a list of `{ id, kind, bearing_deg }`.
   Refused (and NOTHING changes) when: `dt` is not a number above 0 and at most 1; `targets` is not a list; a target has no id
   (non-empty string), a repeated id, a kind not in PRIORITY, or a bearing that is not a number from -180 to 180.

## How each step chooses (do exactly this)
10. Sort the targets: higher priority first; same priority: id in alphabetical order (`a < b`).
11. An eye can REACH a target when the bearing is inside that eye's limits (limits included).
12. T1 = the first sorted target that at least one eye can reach. No such target: both eyes get `null` and do not move.
13. If both eyes reach T1, it goes to the eye whose yaw is nearer to it (smaller `|yaw - bearing|`); a tie goes to the left eye.
    If only one eye reaches T1, it goes to that eye.
14. The other eye takes the first sorted target that is not T1 and that it can reach. If there is none, it also takes T1 if it can reach it.
    Otherwise it gets `null`.
15. Turning: each eye with a target turns toward its bearing by at most `90 x dt` degrees (`yaw += clamp(bearing - yaw, -90dt, +90dt)`).
    An eye with `null` does not move. A yaw never leaves its limits.
16. So: when any target can be reached, the two eyes are NEVER both idle, and with two reachable targets they look at two different things.

## Check
`node orders/jobs/L4/check.js` from `games/living-islands`. Done only when it prints `RESULT PASS`.
