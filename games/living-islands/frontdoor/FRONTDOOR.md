# Front door prototype (The Gift)

A standalone prototype of the front-of-house screens. New files only. Nothing in the game was edited and nothing loads these files.

Files in `games/living-islands/frontdoor/`:
- `frontdoor.html`: one page, styles and script inline, its own tiny router on the hash.
- `test_frontdoor.py`: Playwright test (software GL chromium, `python3 -m http.server` from the repo root).
- `FRONTDOOR.md`: this note.

Open it at `/games/living-islands/frontdoor/frontdoor.html` from a static server run at the repo root.

## What exists

Routes (ASCII, on the hash): `#title`, `#how-1`, `#how-2`, `#how-3`, `#settings`, `#credits`. `#how` goes to step 1. Anything else goes to `#title`.

1. **Title.** A quiet card with "The Gift" and one line, over a calm shot (the still target frame `targets/opening/06-wrack-line.jpg`, with a plain gradient behind it if the picture is missing). Big Begin. A smaller Continue, disabled with a plain reason when there is no save. How to play, Settings, Credits. Begin fades the card away. The shot behind it is not touched, so there is no camera cut. A demo note then says the game would already be playable.
2. **How to play.** Three steps, one screen each: the sea brings things; robots carry them but only with the right fitting; you build and care for a place. Drawn shapes in inline SVG, no game footage. Next, Back, Skip.
3. **Settings.** Graphics (Auto, Low, High, Ultra, one plain line each), Sound (on/off and volume), Text size (three), Reduce motion, Start again (two taps, no browser dialog).
4. **Credits.** The neutral line "A game by the owner and a team of helpers" (nothing in the repo says otherwise). Sources are read from `games/baguettes-and-ballistics/THIRD_PARTY.md`, `games/living-islands/gpusim/THIRD_PARTY.md`, `games/living-islands/approaches/approaches2/assets/LICENSES.md` and `games/living-islands/rubble/vendor/rapier-0.21-compat/LICENSE` and README. Then a plain "Credits to be completed." because art, sound and helper names are not in any repo note.

Look and touch: colour tokens on `:root`, light and dark by device (or `data-theme`), safe-area insets, phone and iPad widths, no sideways scroll, every button and the slider at least 52 px, short plain words. Every action is a tap. There are no hold gestures.

## What it does not do

- It is not wired into the game. No existing file was changed.
- No real save. Continue reads a demo key, `li.frontdoor.demo.save`, only to decide if it is enabled. Start again clears only that key. The real key `li.gift.day1` is never read or written.
- No real settings are applied to the game. Text size and Reduce motion do change this prototype page itself. Graphics, Sound and volume change nothing.
- Stored keys: `li.quality` (the game's own key for graphics; Auto removes it, because the game treats a missing key as its default), and `li.frontdoor.demo.settings` (text size, reduce motion, sound on/off, volume).
- No sound plays. No live camera. The calm shot is a painted target still standing in for it.
- Target frame 06 still shows the whirlpool (README says 06 and 07 keep a weak dying swirl). Swap the picture when a calm re-render exists.

## How it would be wired into islands_look.html later

None of this is done. These are the hook points.

1. **Where it lives.** Either keep `frontdoor.html` as the entry page and send Begin to `islands_look.html?game=gift`, or lift the markup and script into an overlay `div` inside `islands_look.html`. The overlay is better: the card then fades over the real running camera, which is what "no cut" needs.
2. **Title card over the live shot.** Start the gift scene with the camera on a calm opening view. Show the card above the canvas with `pointer-events` on the card only. On Begin, add the `leaving` class (1.6 s fade), and give the player control at once. The first two seconds after control must be playable, so do not wait for the fade.
3. **Begin.** Call the game's new-game start (the same path used when `load()` in `gift_day.js` returns null). Replace the demo note with nothing.
4. **Continue.** Replace `hasSave()` with the game's own loader. `gift_day.js` reads `localStorage.getItem('li.gift.day1')` in a try/catch in its `load()` function (around line 613). Enable Continue when that returns a state. On click, start from that state.
5. **Start again.** Replace `ldel(K_SAVE)` with the game's `wipeSave()` in `gift_day.js`. Keep the two-step confirmation.
6. **Graphics.** The game already reads `li.quality` at the top of `islands_look.html` (`ULS`, around line 119) and writes it in `setQuality(q, user)` (around line 3014). Wire the four choices to `setQuality('low'|'high'|'ultra', true)`. Auto means: remove the key and let `autoQ()` decide. The game only knows low, high and ultra, which is why the prototype never stores the word "auto".
7. **Sound.** Connect on/off and volume to the master gain in the audio code (see `GIFT_SOUND.md`). Not looked into here.
8. **Text size and Reduce motion.** Move the two attributes (`data-size`, `data-motion`) to the game page root so the in-game panels follow them. Respect `prefers-reduced-motion` when nothing is stored, as the prototype does.
9. **How to play.** Show it from the title, and optionally once before the first Begin. Replace the SVGs with the game's own art when it exists.
10. **Router.** Inside the game keep it to the overlay: `#title`, `#how-1..3`, `#settings`, `#credits`. Do not clash with any existing hash use in `islands_look.html`; check before enabling.
11. **Settings from inside the game.** The same Settings panel can open over the paused game from a menu button.
12. **Test.** Re-run `test_frontdoor.py` after wiring, and add a check that the first two seconds after Begin accept input.
