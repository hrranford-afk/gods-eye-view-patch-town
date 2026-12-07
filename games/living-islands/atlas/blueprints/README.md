# Blueprints as data (from ChatGPT, checked by the game's Claude)

Each building is one JSON file (pieces with positions, joints, steps, cutting, checks, totals)
and one SVG drawn by code from that JSON. Metres. Origin and axes are stated in each file.
The generator script that came with them is not stored; the JSON is the source.

## A_Workbench_top (received 6 December 2026)
Checked by hand, all agree: cuts balance (1.5 = 0.7 + 0.003 + 0.7 + 0.003 + 0.094; 2.4 = 1.8 + 0.003 + 0.597);
batten 0.900 to 0.922, board 0.922 to 0.960; top screws bite 0.017 into the batten with 0.005 spare;
fixture screws go 0.048 into the legs; masses match the densities; 12 instances = 2 battens + 2 boards + 8 screws.

Open points before it is built:
1. The steps ask for TWO crabs. The game has one. Another robot must hold, or the piece must rest safely while the crab changes tool.
2. Step 1 removes the old top (about 65 kg at 520 kg/m3, with a vice and tools on it). That is a bigger job than plate 20's "frame already there".
3. The new top is 0.45 deep on a frame 0.70 deep, so the battens stick out 0.125 front and back. A third board (0.675 deep) would cover the frame.
4. New stock and tools it introduces: a 1.5 x 0.10 x 0.022 strip, a pilot bit, a small socket driver.

## A_Workbench_top_3boards (owner's decision, 6 December 2026, 18:30)
Three boards, so the top (1.800 x 0.675) covers the frame. Derived from the two-board file by the
game's Claude: battens and fixture screws unchanged, a third board and two more screws added, the
top centred on the frame. 15 instances = 2 battens + 3 boards + 10 screws. Step 1 changed (CAIRN's
default, to keep the first job small): build on a bare frame beside the old bench; the old top stays.
BUILD FROM THIS FILE, not the two-board one. No SVG yet for this version.

## 6 Dec, evening: second delivery (A three boards, B stone store)

Files: A_Workbench_Three_Boards.json/.svg and B_Stone_Store.json/.svg, from ChatGPT, unchanged.
A_Workbench_Three_Boards.json is now the build source for the workbench top. It replaces
A_Workbench_top.json (two boards) and A_Workbench_top_3boards.json (CAIRN's own derivation, same numbers).

Checked by CAIRN with a script (not by eye only):
- A: 15 pieces = 5 timber + 10 screws. All four cutting rows balance with a 3 mm kerf
  (offcuts 3 x 0.597 and 1 x 0.094). Top surface 0.960. Depth 0.675 (-0.1125 to 0.5625).
  Board screws end 5 mm above the batten underside. Fixture screws sit over legs 0.60 apart.
- B: 129 pieces = 46 parts + 83 fixings. All four cutting rows balance. Door stays 1.84 wide
  and 2.03 high under the front crossbeam. Bin is 0.40 x 1.20 outside, ends 0.324 fit inside.
  Shelf top 0.938. Clear aisle between shelf and bin 1.147. Total mass about 823 kg.

Open points before building:
- A: battens are 0.70 long, boards cover 0.675, so each batten shows 12.5 mm front and back. Harmless; keep or trim to 0.675.
- A: needs four things the game does not have yet: locating stops, tool cradle, pilot bit, small driver.
- B is a whole one-bay solar shed with the bin and shelf inside it, not just the stone store of plate 20.
  It needs a winch gantry, guy lines, cast shoes, precast footings (76.8 kg each) and lifts a 177 kg roof.
  Plan: build in two jobs. Job B1 = bin + shelf only (steps 37 to 50, the shelf hung on the existing camp bay).
  Job B2 = the frame and roof (steps 1 to 36), after the gantry exists. That job is really the shed.
- B: roof plan runs y 0.025 to 2.875 and x 0.05 to 1.95; posts' inner faces are at 0.08 and 1.92, so the
  roof corners bite 3 cm into the nominal posts. The file handles this with cut-back posts (solid_boxes_world).
  The builder must use those solids, not the nominal boxes.
- B: every density, fixing size and "NEW stock item" is PROPOSED and must be added to the ledger first.

## 7 Dec, midday: A0 workbench frame and foundations (ChatGPT, with its own rules code)
Files: A0_Workbench_Frame.json/.svg, A0_Pencil_Study.png; rules in frame/frame_model.js, test frame/tests/test_frame.js
(paths changed by CAIRN only so they run from the game folder; logic unchanged).
Checked by CAIRN: its 205 checks pass here; four legs at exactly blueprint A's leg heads (x 0.1/1.7, y -0.075/0.525), tops 0.900,
1.25 m long so 0.35 m is buried; all cutting rows balance; 54 pieces, 23 steps. Hand attack held: bad step numbers and wrong order
refused with the state unchanged, audit after every step, survives save/load, catches a doubled and a lost piece, last step twice refused.
Design: each leg's foot is a steel crossbar buried in a 400 x 280 x 400 mm pocket on a gravel bed, sand packed back in 100 mm lifts,
a jig holds the post while packing; four rails, two diagonal braces; level check at the end (each head 900 mm within 1 mm).
Tools ride under the crab's shell; the saw stays at the camp bench (matches the owner's wish).
Open: claw reach, shell fit, travel time, live probe readings and soil behaviour are not checked in the game yet.
