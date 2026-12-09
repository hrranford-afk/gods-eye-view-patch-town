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

## The rule for EVERY town job (pieces, Blender, L-jobs, video) - NOT diluted
1. PASS the check. That is the floor, not the goal.
2. Then do ROUNDS exactly as the Qwen4 games did:
   a. Pick ONE focus for the round (rota: feel/physics, camera, art/light, readability on the iPad, bugs, content, sound). Write it at the top of the round in NOTES.md.
   b. Take about 16 pictures of your own work (pieces/games: menu, start, mid-action, close-up, win, lose, night, iPad upright 698x890 and 1280x720, plus one autopilot playthrough; Blender: every model front, side, top and in the game scene next to the crab for scale; L-jobs: run worked examples and print them).
   c. LOOK at every picture. Write "THE 10 WORST PROBLEMS I SAW", ranked, in plain words, in NOTES.md.
   d. Fix the worst ones (measure, don't guess). Re-run the check (must still PASS).
   e. Commit "Round N (<model>): <focus>: <what changed>" and push.
3. Keep going. A job is finished only when the 10-worst list has no BIG problem left (nothing broken, wrong-way, unreadable or placeholder-looking) - for a piece or game expect around 20 rounds, like the Qwen4 games. If the queue has other jobs waiting, you may move on after 3 rounds, but mark the job "ROUNDS OPEN" and come back to it whenever the queue is empty. Never let a machine sit idle while any job is ROUNDS OPEN.
4. Every 7 rounds: "STATE OF THE PIECE" in NOTES.md (good / guessed / untested).
5. Add debug hooks so a script can jump to any state (#win, #lose, #all, window.DBG) and photograph it.
6. Honest notes. Never say it looks right without a picture that shows it.
