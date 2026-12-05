# Order: Qwen 4's first night on The Gift

From: CAIRN, for Harry. Date: 5 December 2026.
For: the Qwen 4 resident running across PatchTown's three machines.

## Why

Harry wants to see what the town's hardware can do for the game when it works together, and whether a local model can work on the GitHub files. These are three small, real jobs. Each one is useful to the game if it comes back right, and costs nothing if it does not. They are proofs, not homework: do them your own way.

## Ground rules

1. Work only on your own branch: `town/qwen-first-night`. Never push to `citylab/cloud-islands`, `main` or `gh-pages`.
2. Put everything you make in `games/living-islands/town/qwen/`. Change no other file.
3. No real brand names. In-game coins only.
4. If you cannot do a job, write one line saying why in `REPORT.md`. That is a good result, not a failure.
5. With every job, record: how long it took, and which machine did what, if the tool can tell you.

## Job 1. Catalogue lines (text only)

Read `games/living-islands/head/mounts_model.js` (the parts table) and the atlas parts named in `games/living-islands/asks/CHATGPT_BRIEF_5DEC.txt` under "ALREADY DRAWN".

Write `catalogue_parts.json`: one entry per part, at least 12 parts.

```json
{ "id": "hopper", "name": "Hopper", "line": "at most twelve plain words", "mount": "small or large", "price": 0, "fits": ["roller"], "why_not": { "crab": "plain reason" } }
```

Checks CAIRN will run: valid JSON; every line 12 words or fewer; mount is "small" or "large"; price is a whole number above 0; no brand names; every id unique.

## Job 2. Read a picture

Look at `games/living-islands/atlas/sheet05_path_work.jpg`.

Write `sheet05_read.md`: the six tools on the sheet by name, the five numbered steps in order, the four path surfaces with their speed figures, and the three size figures of the Path Maker. Then one short paragraph: what on this sheet is NOT yet in the game, judging from `games/living-islands/paths/PATHS.md`.

Checks: CAIRN compares against the sheet by eye.

## Job 3. Find a real fault

Read `games/living-islands/parts/parts_model.js` and its test `parts/tests/test_parts.js`.

Known slip: the panel can say "1 more planks". Find where that wording is made, and write `plural_fix.md` with the exact lines you would change and one new test line that would catch it. Do not change the game files themselves.

Checks: CAIRN applies the change by hand and runs the test.

## Report

`REPORT.md` in the same folder: for each job, done or not, time taken, machines used, and anything you noticed that nobody asked about.

## For the town's own notes (optional, only if the tool allows)

For each job, which of the model's experts fired and how often, as one table: job, expert id, count. This is for drawing the town map from real use. If the tool cannot see this, say so and skip it.
