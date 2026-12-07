# Order: can the town run the game and take its own pictures? (7 Dec)
The owner asks whether the town can run the game and screenshot it itself. Find out, and do it.

1. Try `node orders/shots/shot_playwright.js` (from games/living-islands). It opens the live workbench link,
   taps the button itself, and saves 4 pictures to `orders/shots/out/`. Best, because no person is needed.
   If it says NO PLAYWRIGHT: do NOT install anything. Installing is a download: write that in NOTES.md for the owner.
2. If 1 cannot run: `sh orders/shots/shot_safari.sh` on the Mac. It uses Safari and the Mac's own screencapture
   (nothing to download). It needs one tap from a person, and macOS will ask once to allow screen recording.
3. Show the LAST picture to the eyes model (from orders/eyes) and ask: "Is the crab holding anything? Do its arm parts meet at the joints?"
4. Write `orders/shots/NOTES.md`: which way worked, on which machine, how long, and the eyes model's words unedited.
Done when `node orders/shots/check.js` says PASS. Send the pictures and NOTES.md back in the zip.
Why it matters: with its own pictures and its own eyes, the town can check what it builds before the owner sees it.
