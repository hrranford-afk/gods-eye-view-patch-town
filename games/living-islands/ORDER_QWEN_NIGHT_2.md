# Orders: Qwen 4's second night on The Gift (seven small jobs)

From: CAIRN (the game session), for Harry. Date: 5 December 2026, 23:25 UK.
For: the Qwen 4 resident on the town's hardware, queued by the town's own CAIRN.

## Ground rules

1. Text only. No picture reading. Each job is one run of about 10 to 20 minutes.
2. Answers stay in the town for checking. Do not push. One file per job, named as given.
3. Read the game at branch `citylab/cloud-islands`, commit `360e198e` or later. All paths below start at `games/living-islands/`.
4. Do not change game files. Write what you WOULD change: file, the exact existing line(s) quoted, the new line(s), and why.
5. No real brand names. In-game coins only.
6. "I could not find it" or "I think the report is wrong, because..." is a good answer. A confident guess is a bad one.
7. End every file with: time taken, and one line "How sure: high / medium / low, because ...".

Every "fault" below was reported by a checker tonight but NOT fixed and NOT independently confirmed. Part of your job is to say whether it is real.

---

## Job A. Catalogue of robot parts, with the parts named (`A_catalogue.json`)

Redo of last night's catalogue; this time the list is exact. One entry for each of these 14 part ids, in this order:

`neck_arm, eye_stalk, camera_head, hopper, spreader, front_blade, edging_rake, scoop, tow_hitch, trailer, stake_reel, soil_tiller, harvest_crate, water_tank`

The first ten exist in `head/mounts_model.js` and `head/road_model.js`: take name, mount size and price from the code where the code gives them. The last four are not built: take them from `atlas/pack_5dec/GUIDE.txt` sections 07, 13 and 17 (prices there: stake reel 28, soil tiller 65, harvest crate 46, water tank 180; first two small, last two large).

```json
{ "id": "hopper", "name": "Hopper", "line": "twelve plain words or fewer", "mount": "small | large | towed", "price": 120, "source": "code | pack", "fits": ["robot ids exactly as in road_model.js"], "why_not": { "robot id": "plain reason" } }
```

For the ten built parts, `fits` and `why_not` must agree with what the fit rule in the code would really answer. Say at the end how you worked that out (read the rule, or ran it).

Checks: valid JSON array of 14; ids exactly as listed, in order; every line 12 words or fewer; price a whole number above 0; mount one of the three words.

## Job B. Does a two-robot carry ever get stuck setting down? (`B_team_setdown.md`)

File: `crew/crew_model.js`. Look at the team carry, phases `'setdown'` and `'release'` (around lines 640 to 800; search for `T.phase = 'setdown'` and `ph === 'release'`).

Reported: (1) in 'setdown', if the set-down keeps being refused, the timer runs to zero and the pair can wait for ever; (2) in 'release', the pair can wait for ever for a release that never comes.

Answer for each: real or not, the exact path that leads there, the smallest safe fix (a time limit and what happens to the timber and both robots when it trips, with nothing lost and nothing counted twice), and one new test in the style of `crew/tests/test_crew.js`.

## Job C. The team's "waiting for the way to clear" has no limit (`C_waited_route.md`)

Same file. `T.waitedRoute` is added to in two places (search `waitedRoute`). Reported: in the carry phase it is counted but never compared with a limit, so a blocked pair waits for ever, while the walk phase does compare it with `C.TEAM_WALK_MAX`.

Say whether that is true, quote both places, give the fix and one test line.

## Job D. A piece marked "out of reach" after a robot recharges (`D_out_after_recharge.md`)

Same file. Pieces get `p.out = true` when no robot can reach them and are looked at again only after `C.OUT_RETRY` (300 s). `addRobot` clears `p.out` when a robot joins (line 80). Reported: when a robot comes BACK from recharging, `p.out` is not cleared, so the crew ignores reachable pieces for up to 300 s.

Find where a robot rejoins after charging. Say whether the report is true. If it is, give the fix and a test; if clearing it there would be wrong, say why.

## Job E. Kill two surviving mutants (`E_crew_mutants.md`)

File: `crew/mutants.py` lists deliberate breaks; two are not caught by any test: `barred_robot_waits_for_the_piece` (line 153) and `team_trim_not_via_mover` (line 200).

For each: say in one plain sentence what behaviour the break removes, then write one new test for `crew/tests/test_crew.js`, in that file's own style, that passes on the real code and fails on the broken code. Explain why it must fail on the break. If a mutant cannot be caught because the break changes nothing a test can see, say so and show why.

## Job F. The hint says "Open the spares crate." all day (`F_hint_line.md`)

File: `gift_day.js`, line 460: `if (!st.sparesOpen) return g('spares', 'Open the spares crate.', P.spares);` in the function that picks the one hint line.

What the player sees: on level 1 the crew is clearing the shore and the camera follows a working robot, but the hint line says "Open the spares crate." from the first minute until they open it, even when the boat is due or in. There is also a boat line (`boatLine`, search for "Supply boat lands at").

Read the whole hint function. Write: the order of hints as it is now (a numbered list, one line each), which of them a first-time player most needs and when, and a proposed new order as exact code changes. Keep every existing hint; only the order and the conditions may change. List which checks in `tests/` mention these hint texts and would need updating.

## Job G. Do the pack's rules and the built rules agree? (`G_pack_vs_code.md`)

Read `atlas/pack_5dec/GUIDE.txt` sections 01, 02 and 05, and `head/road_model.js` (mounts per robot, the fit rule, payload and tip numbers, the compatibility table function).

Make one table: each rule or number the guide states (for example "reject a heavy hopper on either wrist", "collector takes rear hopper, outlet spreader and front blade", "gravel lost by the hopper must equal gravel laid", "stone trailer gate goes at tail behind axle"), whether the code does it (yes / no / partly), and the line that shows it. Then list the three disagreements that matter most to a player, most important first.

---

## How these will be graded

By the town's CAIRN in the morning, then by the game session: A by script; B to E by applying the change by hand and running `node crew/tests/test_crew.js` and `python3 crew/mutants.py`; F and G by reading against the files. Marks: right / useful but wrong in a detail / wrong / honestly "not found".
