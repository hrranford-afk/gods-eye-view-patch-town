# Baguettes and Ballistics: review, 3 December

**Verdict in one line:** a real game with six strong level ideas and great toy charm, but the first minute, the title card and the weapon effects are not ready for strangers yet.

**What I reviewed.** Branch `citylab/cloud-islands` (last game commit 29 Nov, "arcade control panel").
The other branch, `game/finale-gumball`, is older (2 Nov). Everything on it is already in the branch I reviewed.

**How I played.** A headless browser at iPad size (1180 x 820, touch on). All six levels, about 4 game minutes each.
A simple robot player drove at the red toy box, held FIRE and tapped the build buttons.
I used the level buttons on the title card and "Skip race" to reach every battle. I also ran one Kitchen Run with real touch drags.
On level 3 I gave myself cereal and batteries (a cheat from the test script) so I could see lasers quickly.
Pictures are in `shots/review-3dec/`.

---

## 1. What the game is today

1. A toy war on kitchen tables. You drive one toy car, shoot, and build turrets. Trucks and diggers collect cereal for you.
2. You win by smashing the red toy box. You lose if yours is smashed.
3. Six levels: Breakfast table, Pencil case, Drawer (dark), Sink (water), Hob (hot rings), and a big finale.
4. Each level can open with a race (the Kitchen Run) that wins you tools for the battle.
5. Extras: Drift mode, My Track, AR mode, talk boxes with four characters.

**What is in it (from the code).** 6 vehicles. 7 kinds of turret. 4 kinds of drone. 5 bosses plus the Stand Mixer. Boats, dominoes, a Trojan truck, a gumball machine.
**What is saved.** Stars per level (up to 3), your race choice, Drift best scores. Nothing else. All levels are open from the start.
**Sound.** Toy sound effects made in code. No music. Mute is the M key only: there is no mute button for touch.

**Already good (seen in play):**

1. **The look.** Chunky toys, cereal hoops, pencils, dominoes. It reads at a glance. It looks like a toy box, not like a tech demo.
2. **The bosses are real set pieces.** The giant Rubber Duck on the sink and the Toaster Tank on the hob are the best things in the game. See pictures 5 and 6.
3. **Every level has its own rule.** Dark. Water. Hot rings. A ceasefire line. This is rare in a small game and it is the game's biggest strength.
4. **The Baron.** The pixel-art baguette with the monocle is funny. He gloats when you lose. That is a character people remember.
5. **The control panel.** Big buttons (64 x 74 and a 112 FIRE button), clear icons, prices on badges. Good for thumbs.
6. **The touch stick works.** A drag on the left moved the car, and letting go stopped it. No stuck steering in my run.
7. **No errors.** Zero console errors across all seven runs.
8. **The domino run.** Dominoes falling across the table onto a toy box is a great idea and it looks right.

---

## 2. Level by level

A warning that applies to every level: **the enemy is hard on a new player.**
My robot attacked and never defended. In 4 minutes its toy box fell to 39% on level 1, to 0% on level 2 (lost at about 3:30), and to 0% on level 6.
On every level Red set off its domino run at my box inside the first 2 to 3 minutes.
The handover notes already say "starts off really hard". I agree. Level 1 must be gentle.

### Level 1, Breakfast table
1. **What happens.** Diggers and trucks fetch cereal. You capture bottle caps. Red raids and sets off dominoes.
2. **Best moment.** Red's domino run toppling onto your toy box. It is a shock and it is fair.
3. **Dull stretch.** The middle. You drive across, die, wait 3 seconds, drive across again. Your gun barely scratches the red box (their box was still at 98% after 4 minutes).
4. **Broken or rough.** The first tap on GUN says "Something is in the way". You start next to your own box, so the first build fails. This happened on all six levels.
5. **No boss here.** I saw none in 4 minutes.
6. **ONE IDEA (medium): The Spoon.** At 2:30 a giant spoon comes down and scoops the middle bowl. Milk and cereal flood across the table. Everything is pushed aside, and the flood leaves a river of free cereal. The first level teaches the player that this kitchen is alive.

### Level 2, Pencil case
1. **What happens.** Paperclips pay for rockets. A gumball machine gives prizes. Red raids every 90 seconds. The Stapler comes at 4:00.
2. **Best moment.** "COMMANDER DOWN! Their builders stop for 12 seconds." Shooting the red commander's car feels like a real win.
3. **Dull stretch.** Before 4:00 it plays just like level 1 with a green floor.
4. **Broken or rough.** My robot lost before the Stapler arrived, so I did not see the boss.
5. **ONE IDEA (medium): Gumball jackpot.** When the Stapler is beaten it falls onto the gumball machine. The glass bursts. Thirty gumballs roll across the whole table and both sides scramble for prizes.

### Level 3, Remote-control drawer
1. **What happens.** It is dark. Enemies show only in light. Batteries buy Laser turrets and the Jet Bike. The Remote Car comes at 3:00.
2. **Best moment.** The glowing battery piles in the dark. Firing a flare and seeing raiders appear.
3. **Dull stretch.** The lasers. This is the laser level and the lasers are tiny dots. See section 3.
4. **Broken or rough.** The garage bar sits over the "?" button and against FIRE (picture 2).
5. **ONE IDEA (small to medium): Someone opens the drawer.** Once a match the drawer slides open. Daylight floods in for 10 seconds and shows every hidden car. Everything loose slides a little. Then it slams shut and it is darker than before. (Level 6 already has code for the fridge light doing this.)

### Level 4, The Sink
1. **What happens.** Water splits the table. A ruler bridge, ferries and boats. The Rubber Duck comes at 4:00.
2. **Best moment.** The Duck. It is huge, bright yellow and silly, and it has a health bar. Best single picture in the game (picture 5).
3. **Dull stretch.** Getting across the water. My robot died on the ruler bridge again and again. One narrow bridge is a queue to die in.
4. **Broken or rough.** This is the heaviest level to draw (737 draw calls against 185 to 440 elsewhere). Test it on the real iPad late in a match.
5. **ONE IDEA (large): Pull the plug.** Drive onto the plug chain. The water drains for 30 seconds. Boats are stranded, the Duck sits in the mud, and everyone can charge across. Then the tap refills it in one big wave.

### Level 5, Hob and oven
1. **What happens.** Rings go cool, warm, red-hot. The cook drops a pan. Red attacks in waves. The Toaster Tank rolls out.
2. **Best moment.** "The cook is putting a pan down! Look for the shadow." Then SMASH. Also the "HOT IN 1" clock painted on the hob.
3. **Dull stretch.** Waiting for rings to cool. Both sides stand still.
4. **Broken or rough.** Words pile on top of each other at the top of the screen: the banner, the toast line and the boss name all at once (picture 6). Hard for anyone to read. Very hard for a dyslexic reader. One tap on ROCKET also failed in my run and I could not find out why.
5. **ONE IDEA (medium): Steal the Toaster Tank.** Use your toaster launcher to land on top of the Toaster Tank. If you land on it, you drive it for 20 seconds and fire flaming toast at their box.

### Level 6, Baguettes and Ballistics (finale)
1. **What happens.** A 60 second build-up behind a ceasefire line. Then war with squads, three lanes, a minimap, a fridge that opens, and The Baguette boss.
2. **Best moment.** "The kettle is boiling. When it clicks, it is war." A countdown before a battle is a great opening.
3. **Dull stretch.** The map is so big that my car sat in empty brown worktop for most of the match. The fight was somewhere else.
4. **Broken or rough.** Four kinds of money on the top bar. A squad panel, a minimap, three button groups and a war banner all at once. The WAR banner is four lines of small text shown while the fight starts. I lost at war time 3:41 without ever seeing The Baguette on screen.
5. **ONE IDEA (medium): You take the last shot.** When their box reaches zero, time slows. The camera drops low. You aim one giant baguette catapult shot yourself. The box bursts, the kitchen light comes on. The player ends the war with their own hand.

### The Kitchen Run (the race before each level)
1. It looks lovely and it is cheap to draw (32 draw calls).
2. It is a second game placed in front of the first one. A new player must read a talk box, then a race card with three choices, then a loadout card, before the battle starts.
3. Steering blind, I fell off, got "Whoops! Back on the road", came 4th, and the race ended at about 45 seconds. That is forgiving. Good.

---

## 3. The lasers and effects

### What is wrong (from the pictures and the code)

1. **A laser is a small ball.** The code draws every shot as a little 6-sided ball. The laser is the smallest one (size 0.3). On screen it is 3 or 4 pale dots. See pictures 3 and 4.
2. **Flat colour.** It uses a plain flat material. No glow, no bright core, no soft halo.
3. **No beam and no trail.** It is fast, so the eye sees separate dots, not a line of light.
4. **No muzzle flash.** Nothing happens at the gun when it fires.
5. **Weak hit.** A hit makes 3 small square crumbs in the laser colour. No flash. No scorch. The target does not blink.
6. **No light on the world.** Level 3 is dark. A laser should light the floor as it flies. It lights nothing.
7. **The sound is the quietest in the game.** One short beep at volume 0.05. The cannon is ten times louder.
8. **No shake for the player's own shots.** Shake exists for wrecks and booms only.
9. **All sparks are flat squares.** Every explosion is the same yellow squares that pop out and vanish. They do not shrink or fade. Each spark is its own draw call, which is also slow.

### The fix list, cheapest first

1. **Stretch it.** Make the laser shot a long thin bolt (about 4 long, 0.15 thick) pointing the way it flies. Small. Biggest single gain.
2. **White core, coloured glow.** Draw the bolt white. Add the soft glow sprite the game already has (it is used for flares and hob rings) in cyan around it, with additive blending. Small.
3. **Muzzle flash.** Show one glow sprite at the gun for two frames on each shot. Small.
4. **Hit flash.** On a hit show one bright glow sprite that shrinks in 0.1 seconds, plus 6 sparks that fade. Small.
5. **Blink the target.** The car that is hit turns white for one frame. Small.
6. **Better sound.** Two layers: a sharp zap that drops in pitch, and a short sizzle on the hit. Vary the pitch a little each shot. Make it as loud as the gun. Small.
7. **Light the floor.** Put a soft cyan glow pool on the floor under each bolt (the game already has glow pools for the battery piles). On the dark level this alone will look superb. Small to medium.
8. **Sparks that shrink and fade.** Do this for all weapons, not only lasers. Small to medium.
9. **A real beam for the Laser turret.** A line from the lens to the target for a blink, with a flicker and a charge-up glow on the lens. Medium.
10. **Tiny shake when your own laser hits.** Very small, and off when "reduce motion" is on. Small.
11. **Do not add a full-screen bloom filter.** It costs too much on an iPad. Steps 2, 3, 4 and 7 fake it for almost nothing.

---

## 4. A reason to keep playing

Today there is no reason to come back. Stars are saved but they buy nothing, and every level is already open.

**The three options that fit this game best:**

1. **Stars that unlock things (a sticker album).** Small to build.
   - Each level gets 5 named stickers, not the same 3 stars. For example: "Win", "Win in 6 minutes", "Sink the Duck with a boat", "No truck lost", "Win in the Tank".
   - Stickers unlock things the game already has: the Hover, Mech, Monster and Jet Bike, car colours, Drift cars, a hard mode.
   - Cost: a list of stickers, a check at the end of a match, one album screen. The save code is already there.
2. **Endless mode: "Last Toy Box".** Medium to build.
   - One table. Red waves get bigger for ever. A boss every fifth wave. Your score is the wave you reached. Best score saved.
   - Cost: a wave timer, a score card. It reuses raids, waves and bosses that exist.
3. **A workshop with upgrades that carry over.** Medium to large.
   - Earn golden crumbs each match. Spend them on small lasting upgrades (more starting cereal, tougher trucks, a third drone).
   - Cost: a shop screen and a lot of balance testing. Upgrades can make early levels too easy.

**Do this ONE first: option 1, the sticker album.** It is the cheapest. It uses what is saved already. It gives every level five reasons to replay it, and it makes the vehicles feel earned.

---

## 5. Release checklist

### Must fix before strangers play

1. **The title card.** It is a wall of text over a busy picture (picture 1). The DRIFT button is cut off at the bottom of an iPad screen. The "Skip race" button and both health bars show through it. Make it: the name, one big PLAY button, the level row. Move the tips behind a "How to play" button.
2. **Remove the test line.** The title shows "build 37 · AR: this browser has WebXR but no AR". Hide it.
3. **The first 60 seconds.** Today: talk box, race card with three choices, race, loadout card, then a battle with 10 buttons. For a first play, go straight into level 1 with a 3-step hint: "Drag to drive", "Hold FIRE", "Tap TRUCK".
4. **Make level 1 gentle.** No red domino run and no raid for the first 3 minutes on level 1.
5. **Fix the first build.** The first tap on GUN at the start must work, or the game must show where to stand. "Something is in the way" is the first message a new player gets.
6. **Lock the levels.** Open level 2 after a win on level 1, and so on. Six open levels on day one removes the pull to keep going.
7. **Touch buttons for sound and pause.** Mute is the M key only. There is no pause at all. An iPad player needs both.
8. **Load without the internet.** The 3D library and the fonts come from other websites. If those are slow or blocked the game shows nothing. Put copies inside the game folder. Add a "Loading" screen.
9. **Page header.** The file has no "doctype" line and no "viewport" line. iPads guess the page size without it. Add both and test on the real iPad.
10. **Stop words piling up.** One message at a time at the top of the screen. Queue the rest.
11. **Credits and licence page.** One screen: who made it, and the open-source notices (the 3D library, the fonts, the AR helper file).
12. **Decide what ships.** AR and My Track are "mock-tested only" by the game's own notes. Hide them for the first release.
13. **Fix the lasers** (section 3, steps 1 to 6).
14. **Play every level to the end on the real iPad.** Check speed on level 4 and level 6 after 8 minutes.

### Can wait

1. Music.
2. The level set pieces in section 2.
3. Endless mode and the workshop.
4. AR and My Track.
5. Slimming the `shots` folder (37 MB, not needed by players).
6. A second language.

---

## 6. Making money, honestly

No promises on income. Most small browser games earn very little. The aim of the first step is to learn if strangers like it.

1. **Free on the web, with a tip or pay-what-you-want page.**
   - Effort: small. A few days after the checklist above.
   - Catch: most people pay nothing. Income is usually tiny. But it is the fastest way to get real players and real comments.
2. **A paid version on an indie games storefront (browser or download).**
   - Effort: small to medium. A store page, pictures, a short video, a price.
   - Catch: nobody finds it unless you bring them. The store takes a share.
3. **A free demo plus a paid full game.**
   - Effort: medium. Levels 1 and 2 free, the rest paid. Needs a simple unlock.
   - Catch: a browser game is easy to copy, so the lock is only polite. The demo must end on a high (the Stapler boss).
4. **A wrapped app for a tablet app store.**
   - Effort: large. A developer account with a yearly fee, a wrapper, store review, icons, age rating, privacy forms, updates.
   - Catch: slow, and the store takes a share. But this game is built for the iPad, and a paid toy game with no ads suits parents. This is the best long-term home for it.
5. **Licensing to a web games portal.**
   - Effort: medium. They ask for their own code to be added, and often ads.
   - Catch: low pay per game, and ads do not suit this game.

**Recommended first step:** route 1 with the shape of route 3. Put levels 1 and 2 on the web for free with a pay-what-you-want button and a "tell me when the full game is out" email box. Watch ten strangers play. Then decide on the app-store build.

**Names.** Use no real brand names anywhere. "Micro Machines-style" is in the README: keep that phrase out of any store page or advert.

---

## 7. Top 10 jobs, by impact for effort

1. **Laser bolt: stretch it, white core, cyan glow, muzzle flash, hit flash.** (needs the eye)
2. **Simple title card: name, PLAY, level row. Tips behind a button. Nothing cut off at 1180 x 820. No test line.** (test can judge)
3. **First-play path: skip talk and race the first time, 3 hints, and the first GUN tap always builds.** (test can judge)
4. **Gentle level 1: no red domino run or raid before 3:00.** (test can judge)
5. **Sticker album: 5 stickers per level, saved, unlocking vehicles. Levels unlock in order.** (test can judge)
6. **Pause and mute buttons for touch.** (test can judge)
7. **Bundle the 3D library and fonts in the folder, add doctype, viewport and a loading screen.** (test can judge)
8. **One message at a time: queue banners and toasts so words never overlap.** (test can judge)
9. **Laser sound and laser floor-glow on the dark level; sparks that shrink and fade for all weapons.** (needs the eye)
10. **One set piece: "Someone opens the drawer" on level 3 (reuses the fridge light code).** (needs the eye)

---

## 8. Flaws in this review

1. **I did not play on a real iPad.** It was a headless browser with software graphics. Frames took 180 to 330 ms there, so I cannot say how fast the game is on an iPad. I made game time run faster to fit about 4 game minutes into each run.
2. **A robot played, not a person.** It drove at the red box and never defended. So "the enemy is too hard" is a strong hint, not proof. A person would do better.
3. **I never won a level.** I did not see a win screen, the stars being given, or the finale ending.
4. **Bosses I did not see on screen:** the Stapler, the Remote Car (only its banner), The Baguette, the Stand Mixer. I saw the Duck and the Toaster Tank.
5. **I heard nothing.** Sound was judged from the code only.
6. **Not played:** Drift mode, My Track, AR, the Classic box race, the gumball prizes, squads on level 6.
7. **Touch was partly faked.** Button taps and one race used real touch events. Battle driving was steered by the script, not by drags.
8. **Level 3 used a cheat** for cereal and batteries, so I did not feel how long lasers take to earn.
9. **One browser page closed by itself** in the first Kitchen Run. The second try was fine. I could not tell if that was the game or the test machine.
10. **The level ideas are untested.** They are ideas, sized by guess from reading the code.
