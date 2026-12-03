# WORKSHOP PAGE: watch each piece alone

(Not the tool-swap ledger described in `WORKSHOP.md`, which is untouched. This is the page `workshop/index.html`, its driver `workshop/workshop.js`, and tests. The name clash is why this file is `WORKSHOP_PAGE.md`.)

Open `workshop/index.html` (Lab index links to it). Add `?stage=drones` to open a stage; `?nofont=1` is still accepted but does nothing: the page uses system fonts and loads nothing from outside; `?fast=1` skips the replay (tests use both).

## What it is
Four stages. Each runs ONE REAL game module with big step buttons. Nothing moves unless a button is pressed. Every press says in short lines what happened and "Because: ...", then a green "Checked" line (the driver's own check that the counts changed as the sentence says) or a red "DOES NOT MATCH". A refused press shows the module's own words and changes nothing. Each stage has Reset, Auto-play slowly, a collapsible log, and a replay of the model's own frames (slow or quick).

| stage | real module | what the buttons do |
|---|---|---|
| 1 Crew | `crew/crew_model.js` + `team/team.js` | Place junk (3 pieces, hauler + sorter), Hauler picks up, Carry, Drop at sorting yard, Sorter sorts (stock +1 only now), Place long beam (new small job), Beam next step (walk, engage, lift, carry0, carry, align_dest, lower, release, done; team ledger box) |
| 2 Plank | `custody/custody.js` + witness builders of `custody_bridge.js` part A | 15 steps water to fitted. Each step needs a measurement turned into a witness. "Spoil the next measurement" shows the ledger refusing. Out-of-order presses are refused by the real ledger |
| 3 Drones | `drones/drones.js` | Put a drone on the pad, send for routes, "Fly on" one stage at a time (climb, fly, survey, home, descend, upload). Fog lifts only at the end of the upload. Soil sample. Refusals: nothing new, too far (32 m, link 28 m), rain, busy |
| 4 Boat sale | `market/market.js` | Receive 8 raw units, sort, clean, refine, Next day, boat arrives (day 2, 5, 8 ...; storm cancels), offer (cap 24), load, sail (cash = sum of quoted values). Big haul button to test the cap |

## How it stays honest
- `workshop.js` never changes a model itself. It calls `step`, `order`, `advance`, `transfer`, `sort` ... and reads results. The crew model runs 0.1 s at a time with the model's own `audit()` after every step.
- Preconditions that would need no model run (e.g. "Carry" with nothing in the hands) are refused before anything steps.
- Frames for the replay are snapshots taken while the real model ran.
- Drawing uses only `view()` (model state).

## What is NOT the real thing
- Drawing is a 2D top-down canvas (crew, drones) or plain tables (plank, market). The game's 3D meshes (`physical.js`, `crew.js`, `drones_world.js`) need the whole island page, so they are not used. The page says so under each picture.
- Stage 2 measurements are typed in by the page (good and deliberately bad sets), not read from a sensor.
- `custody_bridge.js` is not a CommonJS file (repo root is ES modules). Only its pure part A is used: it leaves `LI_CUSTODY.core` on the global, and in node `workshop.js` hands it the ledger first. Part B (page layer) returns early because the URL has no `game=gift`.
- The crew scene is small (3 pieces, 2 robots with bays; beam: 2 haulers, no bays). Real model, a tiny job.
- The long-beam team walks from the shore, not from bays, so the two haulers do not have to cross.

## Tests
- `tests/test_workshop_driver.js` (node, 7 PASS lines + ALL PASS): every stage from outside against the real module.
- `mutants_page.py`: 19 deliberate breaks of `workshop.js`, each must be killed by that test.
- `tests/workshop-page-test.js` (headless chromium, 210 checks): zero console errors, no sideways scroll, button size (48 px, text 18 px), clicks change the model as stated, refusals, Reset, Auto-play, dark contrast, replay disables buttons. Run with `NODE_PATH=$(npm root -g) node games/living-islands/workshop/tests/workshop-page-test.js`, not from a folder named story or crew. `SHOTS=dir` writes screenshots.
- Software rendering in headless chromium only. No iPad, no touch.
