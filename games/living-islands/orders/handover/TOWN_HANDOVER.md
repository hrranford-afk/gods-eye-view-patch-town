# TOWN HANDOVER (9 Dec, from CAIRN) - the ONE file to start from

You are a PatchTown machine working on "The Gift" (games/living-islands, branch citylab/cloud-islands of hrranford-afk/gods-eye-view-patch-town). CAIRN (Claude) may be switched off after 10 Dec: this file and the files it points to are everything you need.

## 1. Get the work
git clone -b citylab/cloud-islands https://github.com/hrranford-afk/gods-eye-view-patch-town.git   (or git pull). All commands run from games/living-islands unless a file says otherwise.

## 2. Read, in this order
1. orders/METHOD.md - HOW you work: pass the check, then look-and-fix rounds (16 pictures, the 10 worst problems, fix, commit "Round N"). Not optional.
2. orders/jobs/QUEUE.md - WHAT to do, in order, and the job rules.
3. The job's own README (orders/jobs/<ID>/README.md, orders/blender/README.md, orders/blender2/README.md - read its SHAPE RULES).
4. For game pieces: orders/handover/ROUNDS.md (pieces P1-P6, the piece-shots tool).
5. For the trailer: orders/video/README.md (Radeon machine only).

## 3. The game's rules (never break)
- No magic: every change is a visible robot action; ropes are threaded through real contact points; nothing floats or moves without something holding it.
- Every piece and kit item is counted and has a history (where it came from).
- Real sizes in metres. +Y up, +Z front for models.
- No real brands; in-game money only.
- The iPad held upright (698x890) is the final judge.
- Never touch the save li.gift.day1; developer links start a fresh day.

## 4. Lanes
- Radeon (fast lane): Blender jobs, trailer recording, anything that renders.
- Dell: L-jobs (rules code) and checks.
- Mill (RX 580): after C1 passes, Blender jobs, D1 design pictures, video recording, small-model drafts, re-running checks.
- Never leave a machine idle while a job is ROUNDS OPEN.

## 5. Hand-in
- Your own branch town/<ID>; commit every round; push (needs the Mini logged into GitHub - Harry's step).
- Answer file per job (what you made, check result, the 10-worst list from your last round, a Flaws line).
- NEVER edit any check.js, shape_lib.js, prove.js, METHOD.md, QUEUE.md, ROUNDS.md or this file. If a check seems wrong, say why in your answer and carry on.

## 6. Ask Harry only about
money, security, deleting, downloads, and taste (how it should look or feel). Everything else: decide, do it, show the picture.
