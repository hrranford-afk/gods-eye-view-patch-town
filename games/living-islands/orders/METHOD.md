# THE METHOD (set in stone, 9 Dec): how PatchTown drives local models

Learned from the 21 Qwen4 games (realcodebear/qwen4-games: one model, 22 improvement rounds per game).
Their method, read from each game's NOTES.md:
1. **Small, whole thing.** One self-contained page per game/piece, no build step. The model can hold all of it in its head.
2. **Many rounds, one FOCUS each.** Round N picks one focus (feel, camera, art, bugs, content...) and only that.
3. **It looks at its own work every round.** About 16 screenshots (title, start, mid-action, close-up, win/lose, night...) plus autopilot playthroughs, then it writes "the 10 worst problems I saw", ranked, in plain words, and fixes those.
4. **Measured, not guessed.** "The light rig measured instead of guessed"; camera distances authored per shot; numbers it can check.
5. **Notes are memory.** NOTES.md keeps a compressed history of every round and what is still wrong, so the next round (or the next model) starts informed.
6. **Debug hooks.** Test hashes (#win, #lose, #all) and a window.DBG object, so a script can jump to any state and photograph it.
7. **Commit every round** ("Round N (model): focus: what changed"), so nothing is lost and progress is visible.

## What PatchTown adds on top (our rules)
- A strict `check.js` per job: ends in RESULT PASS, proven to FAIL on an empty page and on cheat pages. Never edited by the worker.
- No magic, every piece counted, real sizes, the iPad upright (698x890) is the final judge.

## The rule for EVERY town job (pieces, Blender, L-jobs, video)
1. PASS the check (the floor, not the goal).
2. Then do rounds: render/screenshot your own work (pieces: tests/piece-shots.js; Blender: a picture of every model from front, side, top; L-jobs: print a worked example), LOOK at every picture, write the worst things you see (5-10, ranked) in NOTES.md, fix the top ones, re-run the check, commit "Round N".
3. At least 3 rounds after the first PASS before calling a job done; more if the worst list is still about big things.
4. Every 7 rounds: "STATE OF THE PIECE" in NOTES.md (good / guessed / untested).
5. Honest notes. Never say it looks right without a picture that shows it.
