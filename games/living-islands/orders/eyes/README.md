# Order: give the town better eyes (7 Dec). The owner said yes to the download.

The owner's words: "Should we have a go with this? I think this is an important part of the game progression."
So: the owner APPROVES downloading Qwen's own eyes (the ~1 GB vision file for the Qwen 4 model the Radeon already runs).
That approval is for that one file only. Any other model download: ask the owner first.

## The test pictures (real iPad screenshots taken by the owner; he found the faults himself)
- `E_full.jpg`, `E_robot.jpg`: the collector robot watering a garden (robot-only crop is `_robot`).
- `F_full.jpg`, `F_robot.jpg`: the same robot resting.
- `G_full.jpg`, `G_robot.jpg`: the crab robot building a workbench.
The game's Claude holds the answer key (the owner's own faults). It is NOT in this folder.

## Do, for each model you test (gemma3:12b first as the baseline, then Qwen's own eyes)
Round 1, open question, on each `_robot` picture:
  "This is a robot in a game. Describe each part you can see. Then list anything that looks wrong:
   parts that float with nothing holding them, parts that are doubled, parts that pass through other parts,
   parts that should be joined but are not. Only what you can see."
Round 2, one question at a time, on each `_robot` picture (answer yes or no, then one sentence why):
  1. "Is any arm or beam floating, not attached to the body?"
  2. "Are there two arms where you would expect one?"
  3. "Does any part stick out through a curved shell or cover?"
  4. "Do the parts of each arm meet at the joints, or are there gaps?"
  5. "Is the robot holding anything in its claws or hand?"
Write `orders/eyes/answers/<model>.md`: model name, file, machine, seconds per picture, and its words UNEDITED.

## How it is graded
Against the owner's own faults, per picture. A model earns "the town's eyes" if it finds the owner's faults
in round 2 without inventing faults that are not there. The game's Claude grades and tells the owner.
Send the answers back as a zip, like the night results.
