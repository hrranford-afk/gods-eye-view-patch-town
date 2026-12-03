# Speed probe (iPad baseline for The Gift)

G0 says iPad performance is unknown. This page records a first baseline.

## Run it on the iPad (five steps)

1. Open `games/living-islands/probe/probe.html` on the iPad, in Safari, from the same place the game is served.
2. Tap a scene (Gift first day, Gift yard stage, or Look page) and a quality (Low or High).
3. Tap **Start test**. Do not touch the screen. First an empty "Do nothing" box runs, then the game. About 1 minute.
4. Read the numbers. Tap **Copy result**. If it cannot copy, a text box appears: press and hold, then Copy.
5. Paste the text to the team. Tap **Run again** for the next scene or quality.

Add `?short=1` to the address for a 20 second test run (3 s settle, 5 s sample). Use it only to check the page works.

## What the numbers mean

- Median frame: the usual time between frames in ms. 16.7 is 60 fps.
- 95th percentile: 1 frame in 20 is slower than this.
- Worst frame: the single longest frame.
- Frames per second: frames counted over the time measured.
- Over 33 ms / over 50 ms: how many frames were slower than 30 fps / 20 fps. These are the visible stutters.
- Compare the game with the "Do nothing" floor. The floor shows what the iPad does with nothing to draw.
- Settle time is 10 s before measuring; sampling is 30 s.

## Finding a one-off freeze: add `?log=1`

Use `probe.html?log=1` (the numbers are the same; the copied text gets a LOG block). It lists every frame over 50 ms with its time (seconds after measuring started), and for the three worst: the game state at that moment (stage, clock mode, weather, quality, sound state, last toast, JS heap MB), what changed in the last half second, and the game's own timers, fetches, big JSON.stringify and storage writes in the 3 s before. Steps on the iPad: open `probe.html?log=1`, choose Gift first day and Low, Start test, do not touch, Copy result, paste. To split the cause, run again with `&extra=sound%3D0`, then `&extra=storm%3D0`, then `&extra=physical%3D0`, then `&extra=waves%3D0` (one at a time) and see which one removes the freeze. Test: `probe/tests/probe-log-test.js`.

## Honest limits

- It is a PROXY frame-time probe, not a GPU measurement. The game runs in an iframe on the same origin, so it shares the page's event loop. This page counts its own animation frames. If the game is slow, those frames get long. It does not read the GPU.
- The iPad may lock to 60 fps (16.7 ms). A good result looks the same as the floor.
- Safari may slow background or low-power work. Charge the iPad, turn Low Power Mode off, and close other apps.
- The test here was software only (headless Chromium, software GL on Linux). It proves the page works. It says nothing about real iPad speed.
- In the software test the game page was not in the served folder (it lives on another branch), so the iframe showed a not-found page. The probe numbers there are only the floor.
- The result text holds no names or IDs: a device class (for example "iPad-class tablet, Safari 17"), screen sizes, date and the game address path.

Test: `NODE_PATH=$(npm root -g) node games/living-islands/probe/tests/probe-test.js`
