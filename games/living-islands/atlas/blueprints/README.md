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
