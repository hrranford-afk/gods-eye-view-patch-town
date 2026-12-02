# Sound check: listen to the Gift on the iPad

A page with one card for every sound the Gift can make. You press Play, listen, and tap Good, Weird or Too loud. Nobody has heard the game's audio yet, so your ears are the test.

The page is `soundcheck/soundcheck.html`. It loads `../audio.js`, `../audio_song.js` and `../gift_sound.js`, so it must sit beside them (when deployed: `living-islands-lab/soundcheck/soundcheck.html`).

## Five steps on the iPad
1. Open the page in Safari. Turn the iPad volume up to about half, and switch the silent switch off (no orange showing; or turn off silent mode in Control Centre).
2. Tap the big **Start sound** button once. The line under it should say "Sound is on".
3. Open a group (Ambience, The song, Sea and weather, Boat, Robots and building, Storm, Interface) and press **Play** on a card. **Stop** ends it. **Stop all** at the top ends everything. Start with "A calm day as the Gift plays it" in The song: it is what a player hears when nothing is happening.
4. After each sound tap **Good**, **Weird** or **Too loud** (you can pick two), and type a few words if you like ("sounds like a squeaky toy"). Tags are kept on the iPad, so you can stop and come back.
5. At the end press **Copy my notes**, paste the text into a message and send it back. If it does not copy by itself, the text is shown below the button: press and hold it, choose Copy.

## What to send back
The pasted text, one line per sound you marked: `cue id | tags | note`. Please also say which iPad it is and, for the song, the "Island sound" line shown on the card (it names the scale and speed).

## Things to know
- Beds (sea, wind, rain) fade in over about two seconds. Gulls come every 8 to 25 seconds, so wait for them.
- Song cues play at the **Music level** slider (starts at 35%, the Gift's own level).
- "Start to finish" cues run the Gift's real sound code with pretend game state. They show the sounds and their timing, not the real game.
- "Keep other sounds on" lets you layer cues; by default each Play silences the rest.
- After Stop, a long sound (a chord, thunder) can still ring; the page mutes for a few seconds so it dies away.
- The sea never goes fully silent: the quiet floor is part of the game (card: "The quiet floor").

## Honest limits
- Headless testing cannot judge how anything sounds. The tests prove the page, the buttons, the remembered tags and the copied text, and that the audio engine starts and counts voices. They do not prove that any sound is good.
- Not tried on a real iPad yet. Safari's silent switch may still mute WebAudio on older iOS; the page asks for the "playback" audio session, which helps on iOS 16.4 and later.
- Not here: the real moment-to-moment triggering in the game, robot "idle" and "broken" sounds (the code has no separate sound for them), and the opening film sound (`opening_sound.js`).

## Test
`NODE_PATH=$(npm root -g) node games/living-islands/soundcheck/soundcheck-test.js` (serves the folder with `python3 -m http.server`; set `SHOTS=dir` for screenshots).
