# The Gift: honest playtest, 3 Dec 2026

Written by a game designer who played it cold. No game code was changed.

**The verdict in one line:** the world is lovely to look at, but in the first three minutes the player does almost nothing, and the game tells them three different things to do at once.

## How this was tested

1. Headless Chromium, software drawing (no real graphics card).
2. Run 1: plain `?game=gift`. Three game-minutes, following the on-screen hint.
3. Run 2: `?game=gift&menu=1&crew=1&story=1`. Three game-minutes, same way, plus rowing.
4. Four shorter looks before that, to learn the buttons.
5. Console errors in all six loads: **none**.
6. Pictures are in `shots/playtest-3dec/`.

Only minutes 0 to 3 were really played. Minutes 3 to 10 below come from reading `GIFT_FIRST_DAY.md`. They are marked.

---

## 1. The first ten minutes as they are today

### Minute 0 to 1 (played)

1. Dawn. Warm light. A beach, a hut, a blue tarp, crates, a rowing boat. It looks good. (Picture 1.)
2. One line at the bottom says: "Tap the spares crate on the dock."
3. I tap it. A card opens. I press "Open it". That is the whole of the first action. It takes 3 seconds.
4. The stock numbers jump from 0 to "Planks 3, Rope 2, Glass 1, Metal 3". Nothing is seen being carried. The numbers just change.
5. Tapping the crate swings the camera down to the rowing boat. The camp and the robots are now off screen.
6. The next hint says "Fit a battery to the stalled robot." The stalled robot is not in view. Nothing points to it.
7. I zoom out and drag twice. I find the robot. That cost about 10 seconds of hunting.
8. I tap the robot. The card says "Flat battery". It also says "The missing part is a track link". Two faults in one card. Confusing.
9. I press "Fit a battery". A message says "Hold on the charging post to fit the battery."
10. At once the camera goes back to the boat and the hint changes to "Row to the glow."
11. The battery is never fitted. That robot stays dead for the rest of both runs.

### Minute 1 to 2 (played)

1. A message appears: "The frame needs a long beam. A robot takes one end. You take the other." Then "Wait for the robot." No robot comes into view.
2. Planks drop from 3 to 1. The jetty bar moves from 3.5 to 6.5. A robot has fitted planks on the jetty. Nobody told me. I did not see it happen, because the camera was on the boat.
3. In run 2 I rowed. The stick works. The boat reaches 1.0 metres a second.
4. "The keel scrapes the sand. Slow, or back off." My boat stuck there. It ended up drawn on the grass. I never reached the plank. (My rowing was done by a script and was clumsy. A person may do better. A new player can still get stuck the same way.)
5. One robot drives out, comes home, charges, and drives out again. It carries nothing yet.

### Minute 2 to 3 (played)

1. At about 2 minutes 30 seconds the first robot load reaches the heap. Metal goes from 3 to 5.
2. That is the only robot delivery in three minutes.
3. The second working robot spent all three minutes on one "task" at the jetty.
4. The third robot is still dead.
5. With `&story=1`, no letter or note appeared in three minutes.
6. With `&crew=1`, a bar says "Cleared 0 of 16" and "sorter charging first: 30 percent". I did not see the number go up. (Picture 2.)
7. The Menu button opens: "Test: skip to...", "Start: Easy", sound sliders, "Test controls". No build list. A player sees tester tools. I did not find the build menu in three minutes, even with `&menu=1`.

### Minute 3 to 10 (NOT played, from the docs)

1. Three quiet jobs: get dry, find water, look along the shore.
2. A boat on the horizon. A fog horn. A crate is left on the beach.
3. You fit a part to a robot and give it an order (planks, rope, glass or metal).
4. The docs say: one load per robot about every 3 minutes. With three robots, one load a minute.
5. The first build (rain cistern) needs 2 loads. So the first thing you build arrives around minute 6 to 8, if nothing confuses you.

### The blunt summary

1. Things I chose to do in three minutes: two taps and some rowing.
2. Things that happened by themselves and that I could not see: most of it.
3. Dead time: about two and a half minutes out of three.
4. Biggest confusion: three instructions at once. The yellow box says "Row out and bring in the plank". The hint says "Fit a battery". The message says "Hold on the charging post".
5. While rowing, the hint line was not on screen in my pictures. Only a glowing ring.

---

## 2. The core loop

**In one line:** tell a robot what to fetch, watch it carry the piece to the heap, spend the heap on a building.

**Is it fun yet? No. Not yet.**

Why not:

1. The loop does not start in the first three minutes. The opening is a string of small errands (crate, battery, plank, rowing) placed in front of it.
2. The player's choices are tiny. Tap what glows. The interesting choice (what should the robots fetch, what do I build first) comes much later.
3. The good part happens off screen. Robots fit jetty planks while the camera sits on an empty boat.
4. The pace is slow for a first meeting. One delivery in three minutes is calm, but with nothing to do it reads as "nothing is happening".
5. There is no win yet. Nothing lights up, lands, opens or cheers in the first three minutes.

Why it could be:

1. The pieces are real. Stock went down by 2 planks and the jetty really gained them. That is the owner's rule working. It is rare and it is good.
2. The robots look like characters when you get close. (Picture 3.)
3. The island at dawn makes you want to stay.

---

## 3. Where to lean in (the three most special things)

1. **Robots you can watch up close, doing a real job with a real arm.**
   Picture 3 was an accident. The camera ended up next to a robot: a big rusty wheel, a yellow lamp, a little "zz" sleep badge. It was the most charming thing I saw in either run. The game never takes you there on purpose. A "follow this robot" view, with the arm really gripping the plank, is the heart of this game.

2. **Every piece accounted for.**
   Planks 3 became 1 and the jetty grew. That is true bookkeeping, and no other calm game does it. Today it is silent. Say it out loud on screen: "Old carrier took 2 planks to the jetty." Then the rule becomes something the player enjoys, not just something the code obeys.

3. **A crew of different robots working together.**
   The atlas sheets show this best: two robots carrying one beam, a carrier and a small sorter placing glass. The message "A robot takes one end. You take the other" is that same idea. Three robots clearing a shore into four neat heaps is the "lots of things moving" the owner asks for. It exists (`&crew=1`). It is switched off, and it starts by charging.

Weather and sea: I could not judge them. Software drawing does not draw the sea. I would still put them fourth. They are mood. The three above are play.

---

## 4. What to cut or delay

These cost a lot and add little to a first playable level.

1. **Rowing as a must-do step in minute one.** It is the easiest place to get stuck. Keep the boat. Make it optional until the shore is clear.
2. **Money.** 60,000 cash and 940,000 credit. Level one needs only planks, rope, glass, metal.
3. **Drones, commander map, fog of war.** One small island does not need a map of itself.
4. **The 260-event story deck and the day-842 clock.** One letter at the start and one at the end is enough for now.
5. **The six-island map, the sea chart, land buying.**
6. **The maxed-out sea and the top graphics tier.** Lovely later. It does not make minute one more fun.
7. **Tool swapping beyond the gripper.** One arm that really grips beats twelve tools that are words in a list.
8. **Farming, soil, path making, mining, selling to the parcel boat.** All "routes after level one" in the master plan. Leave them there.
9. **"Person-hours" on the jetty panel.** Show "3 of 7 planks" instead.
10. **Test tools in the player's Menu.**

---

## 5. Top 7 changes, ranked by fun gained per effort

Each one is a single job. Each says what the player would see change.

1. **One instruction at a time, and the camera goes to it.**
   The player sees one goal line only. The camera glides to the thing it names and stays there until it is done.
   *Test can judge* (one goal text on screen; the glowing target is in view within 2 seconds).

2. **The crew starts working at second 10, by default.**
   No "charging first". Three robots roll to the shore straight away. The first piece lands on a heap inside 30 seconds. "Cleared 1 of 16" ticks up in big letters.
   *Test can judge* (first piece on a heap before 30 seconds; counter rises).

3. **Fixing the dead robot is a 20-second win.**
   Tap the robot, tap "Fit battery". The battery is seen going in. The lamp eyes come on. It drives off to join the others. The camera does not leave until it has.
   *Needs the eye* (a test can check the robot wakes; only eyes can say it feels good).

4. **A "where it went" line every time the stock changes.**
   "Old carrier took 2 planks to the jetty." "Roller brought 2 metal from the east shore." Tap the line and the camera shows you.
   *Test can judge* (every stock change has a line; totals add up).

5. **Tap a robot to ride along with it.**
   A close follow view. You watch the arm reach, grip and lift the plank. Use the real grip that already exists behind `&custody=1&arm=low`.
   *Needs the eye.*

6. **Take rowing off the must-do path.**
   The first plank is on the beach, not in the water. The boat is there if you want it. The yellow goal never says "row" until the shore is clear.
   *Test can judge* (the level can be finished without touching the boat).

7. **A real Menu: the build list, and no test tools.**
   Menu shows what you can build, what each needs, and what you are short of. "Skip to" and "Test controls" move behind `&dev=1`.
   *Test can judge.*

---

## 6. What a really fun first playable level should contain

**Name:** Clear the shore, mend the jetty.

**Length:** 12 to 15 minutes. Something new every minute.

**Robots: 5.**
1. Two haulers. Working from the start.
2. One small sorter. Stacks the heaps.
3. One arm robot. Dead at the start. You fix it in minute 1. It then does the gripping.
4. One lookout on stilts. Does no carrying. Turns its head and points at new pieces. It makes the camp feel alive.

**Rubbish: 16 pieces on the shore, 4 kinds.**
Planks, rope, glass, metal. One long beam that needs two robots.

**Buildings and built things: 7.** Each one rises in three visible steps, from its own heap.
1. Sorting yard with four heaps (there from the start, fills up).
2. Charging post.
3. Lean-to shelter.
4. Rain cistern.
5. Lantern posts along the path (4 small ones, cheap, so the player builds often).
6. Lookout hide.
7. The jetty, mended plank by plank. The big one.

**The goal, always on screen:** "Shore: 9 of 16 cleared. Jetty: 3 of 7 planks."

**What the player does each minute:**
1. Minute 1: open the crate, fix the dead robot. First win.
2. Minutes 2 to 5: point robots at kinds of rubbish. Ride along with one. Build the charging post and the lean-to.
3. Minutes 5 to 9: the long beam. Two robots carry it together. Build the cistern and the lanterns.
4. Minutes 9 to 13: last pieces. Last jetty planks. A light shower passes and the robots shelter for 20 seconds.
5. Minute 13 to 15: the reward.

**The reward moment:**
The last plank goes in. Dusk falls. The lanterns light one by one along the path to the jetty. A fog horn. The parcel boat comes in and lands a crate on the mended jetty. The camera lifts and shows the whole camp, every robot still moving. The tally reads "16 of 16. Nothing lost."

**Rules for the level:**
1. The player never waits more than 20 seconds with nothing to tap.
2. No money. No rowing needed. No map.
3. Every stock change has a "where it went" line.

---

## 7. Flaws in this review

1. **Only three game-minutes were played per run.** Minutes 3 to 10 are from the docs, not from play.
2. **Software drawing is very slow.** At full size the game ran about 15 times slower than real life. I played on a small window to get three real game-minutes, and made it big only for pictures.
3. **The small window crowds the buttons.** Some taps had to be sent straight to the game because a panel covered the target. On an iPad this may not happen.
4. **The sea is not drawn in software.** I did not judge water, waves, weather, storm or night.
5. **I heard no sound.** Sound may carry a lot of the calm feeling.
6. **A script played, not a person.** It followed the hint and tapped what glowed. Its rowing was crude. A person might fit the battery by holding on the charging post, and might row to the plank. The camera jump and the three goals at once are real either way.
7. **I did not see the crew counter move.** In the three-minute crew run the crew bar was not in my pictures. I cannot say whether the crew cleared anything.
8. **Not played:** `&custody=1&arm=low`, `&moods=1`, `&drones=1`, the storm, the evening, the night, day 2, the build cards. My praise for the arm grip comes from the docs and the atlas, not from seeing it.
9. **Loading took 35 seconds** before the first picture. That is the test machine, not a fair measure.
10. **One pass, one seed, one island.** Another seed may give different robots.

## Pictures

1. `shots/playtest-3dec/1_opening.jpg`: the opening view and first hint.
2. `shots/playtest-3dec/2_boat_view_goal_and_crew_banner.jpg`: boat view, yellow goal box, "Cleared 0 of 16".
3. `shots/playtest-3dec/3_robot_close_up.jpg`: a robot close up, by accident. The best thing I saw.
4. `shots/playtest-3dec/4_jetty_after_three_minutes.jpg`: the jetty after three minutes. Planks were fitted with no word to the player.
