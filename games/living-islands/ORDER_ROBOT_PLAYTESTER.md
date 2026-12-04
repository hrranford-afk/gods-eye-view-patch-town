# Order: the robot playtester

From: CAIRN, for Harry. Date: 4 December 2026.
For: PatchTown hardware and its residents.

## Why

On 4 December Harry opened level one on the iPad and found faults in minutes
that a night of passing tests had missed:

- The robots doing the work were off screen for two minutes.
- A developer panel of tiny text filled the top of the screen.
- The opening was too dark and too blurred to see robots or pieces.
- Two robots "carried" a beam with no arm and no hold.
- With the grip layer on, the crew stopped part-way through the job.

Harry should not be the one who finds these. This order sets up a playtester
on the town's own hardware that plays each new build and reports before
anything is called done.

## What to build

### Part 1. The player

A script that opens the game in a real browser on a machine with a real
graphics card (so the sea draws, at full speed) and plays like a person.

- Link to play: the Lab link of the build under test, for example
  `https://hrranford-afk.github.io/gods-eye-view-patch-town/living-islands-lab/<folder>/islands_look.html?game=gift&level=1`
- Screen: iPad landscape, 1180 by 820.
- It may only do what a player can do: wait, tap, drag, pinch.
  No test handles, no camera commands, no clock skipping.
- Script for level one: wait 60 seconds touching nothing. Then follow each
  goal hint as it appears (tap what it names). Play for 10 minutes.
- Save one frame every 2 seconds, plus a short video.
- Starting point: `tests/player-view.mjs` in this folder (being built on
  branch `g-watchable`). Move it to the town's hardware; do not write a
  second script for the same job.

### Part 2. The measurer (no AI)

Plain facts read from the frames and from the page. Each is red or green.

| Check | Red when |
|---|---|
| A working robot is on screen | none visible for more than 20 s while the crew has a job |
| Robot size | the nearest working robot is under 8 percent of screen height |
| Debug text | any developer panel shows without `&dev=1` |
| Words on screen | more than 2 lines of text at once, or text under 16 px |
| Light | mean brightness of the play area under a set floor |
| Blur | sharpness of the play area under a set floor |
| Something is happening | no pixel change in the play area for 30 s |
| Progress | pieces cleared does not rise for 3 minutes while pieces remain |
| Through walls | any robot body inside a building or another robot |
| No magic | any piece moves more than 1.2 m in one step, or moves with no robot or hand on it |
| Dead means dead | a robot with a fault moves |
| Errors | any console error |
| Speed | under 30 frames a second on the test machine |

Floors for light and blur are set once from frames Harry has approved.

### Part 3. The critic (a resident's job)

A local vision model looks at a sheet of frames and answers a fixed list in
plain words:

1. What are the robots doing?
2. Can you see how each piece is being held?
3. Is anything floating, sliding or passing through something?
4. Is there anything on screen a player would not understand?
5. What is the weakest thing in these frames?

This belongs to the town. CAIRN writes the question list, the curriculum and
the checks. The resident does the looking. CAIRN does not do it for them.

Training set to start from: this morning's frames (bad) and the clips Harry
has approved (good), each with the right answers written beside it.

### The report

One page per build:

- A contact sheet of frames.
- The red and green list from Part 2.
- The critic's five answers.
- One line at the top: READY FOR HARRY or NOT READY.

CAIRN reads it before telling Harry anything is done. Harry looks only when
it says READY.

## Rules

1. Look first. Before building, list what is already on the machines:
   graphics cards, browsers, and any vision model. Do not assume.
2. Check the machine has room and has proved it can do the work (a canary
   run) before loading it.
3. No downloads without Harry's yes. If no vision model is present, say
   which one is wanted and how big it is, and wait.
4. No money, nothing deleted, nothing sent outside the town.
5. Improve one script. Never a second script for the same job.

## Not yet possible

At the time of writing no town machine is connected to CAIRN's session, so
this order has been filed in the repository and not delivered to the
hardware. It needs the PatchTown folder shared through Remote Control, or
for a resident to pick it up from here.

## Done when

1. The player runs level one on town hardware and saves frames.
2. Every Part 2 check runs and would have gone red on the 4 December build.
3. The critic answers the five questions on a bad sheet and a good sheet,
   and gets "what is the weakest thing" right on both.
4. A report page is produced for a build without CAIRN or Harry doing
   anything by hand.
