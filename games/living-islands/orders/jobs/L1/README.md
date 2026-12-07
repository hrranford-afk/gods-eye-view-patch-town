# L1 PTO: the crab's little rear power take-off

Plain node, no browser. Like a tractor: the crab reverses into the dock, a sleeve locks the shafts, the feet lock, then the clutch goes in.

## Files you make
1. `pto/pto_model.js` (the model)
2. `pto/package.json` with `{ "type": "commonjs" }`
3. `pto/tests/test_pto.js` (your own tests, at least 40 checks, last line `ALL PASS (N checks)`)

## Numbers (export them)
4. `PTO = { power_W: 400, shaft_rpm: 540 }` : the crab's little PTO.
5. `TOOLS = { saw: { ratio: 5.5, max_feed_mm_s: 5 }, drill: { ratio: 2 }, drum: { ratio: 1/27 } }`.
   Tool rpm = 540 x ratio (saw 2970, drill 1080, rope drum 20).
6. `STATES` = this list, in this order:
   `free, reversing, seated, sleeve_locked, feet_locked, clutch_in, running, clutch_out, shaft_stopped, sleeve_unlocked, feet_unlocked`

## Functions
7. `create()` returns a new state: a plain object (a JSON copy of it must work the same). Start: state `free`, guard ON, no tool.
8. `act(s, action, arg)` returns `{ ok: true }` or `{ ok: false, why: '<plain words>' }`.
   A refused act changes NOTHING in `s` (not even the history).
9. `view(s)` returns `{ state, tool, guard_on, shaft_turning, shaft_rpm, tool_rpm, power_W, torque_Nm, cycles }`.
10. `history(s)` returns the list of accepted action names, in order.

## Actions (only these; anything else is refused)
| action | allowed only in state | goes to |
|---|---|---|
| `reverse_in` | free | reversing |
| `seat` | reversing | seated |
| `lock_sleeve` | seated | sleeve_locked |
| `lock_feet` | sleeve_locked | feet_locked |
| `clutch_in` | feet_locked | clutch_in |
| `run` (arg `{ load_W, feed_mm_s }`) | clutch_in | running |
| `clutch_out` | clutch_in or running | clutch_out |
| `stop_shaft` | clutch_out | shaft_stopped |
| `unlock_sleeve` | shaft_stopped | sleeve_unlocked |
| `unlock_feet` | sleeve_unlocked | feet_unlocked |
| `drive_away` | feet_unlocked | free (and `cycles` goes up by 1) |
| `fit_tool` (arg `'saw'`, `'drill'`, `'drum'` or `null` to take it off) | seated, sleeve_locked, feet_locked, shaft_stopped | same state |
| `guard_off` / `guard_on` | any state where the shaft is NOT turning; refused if already off / on | same state |

11. `run` is refused when: the guard is off; no tool is fitted; `load_W` is not a number, is 0 or less, or is above 400;
    the tool is the saw and `feed_mm_s` is not a number above 0 and at most 5.
12. The shaft is turning in `clutch_in`, `running`, `clutch_out`. Then: `shaft_rpm` 540, `tool_rpm` = 540 x ratio (0 with no tool).
    Otherwise both are 0.
13. `power_W` = the run's `load_W` while `running`, else 0.
14. `torque_Nm` = `power_W / (tool_rpm x 2 x pi / 60)` while running, else 0. (Saw at 400 W: 1.286 Nm.)
15. `act` with a state that is not from `create()` is refused (never throws).

## Check
`node orders/jobs/L1/check.js` from `games/living-islands`. Done only when it prints `RESULT PASS`.
