# VIDEO ORDER V1: first YouTube cut of The Gift (8 Dec, from CAIRN)

Run this on the machine with the Radeon, in a real browser with the GPU on (not software rendering).
This is a recording job: do not change any game file.

## What to record (live pages, all developer links, they never touch the saved game)
Base: https://hrranford-afk.github.io/gods-eye-view-patch-town/living-islands-lab/
| clip | page | button to press |
|---|---|---|
| 1 bench | bench-h/islands_look.html?game=gift&level=1&bench=1&benchrate=6 | Build the bench |
| 2 bin | store-a/islands_look.html?game=gift&level=1&store=1&storerate=6 | Build the stone bin |
| 3 store part 1 | store-b/islands_look.html?game=gift&level=1&store=2&storerate=6 | Build the stone store (part 1) |
| 4 roof | store-c/islands_look.html?game=gift&level=1&store=3&storerate=8 | Build the stone store (part 2) |


## V1 IS A TRAILER, NOT A SCREEN RECORDING (owner: "show off everything the Gift has")
Make it feel like a film trailer: slow wide openers, then faster cuts, a quiet beat, then the big finish.
Every scene below is a live page under the base above. For each: open it, wait for it to settle, record 20-60 s, keep the best 3-12 s.
If a scene does not load or looks broken, SKIP it and list it in the answer file. Never edit game files.

| # | beat | page (after base) | what to catch |
|---|---|---|---|
| 1 | cold open | macro_sea_view.html | close water, light on waves (no UI) |
| 2 | the world | islands_look.html?flow=1&seabed=1&weather=auto&macro=1&boats=2 | the six islands from high up, boats moving |
| 3 | dawn | islands_look.html?game=gift&level=1 | the opening of day 1: arrival at the island |
| 4 | the crew | workshop-page/ (or workshop/index.html) | robots, one plank, the drone, the parcel boat |
| 5 | the jetty | islands_look.html?game=gift&level=1&jetty=demo | piles going in |
| 6 | the road | islands_look.html?game=gift&level=1&road=demo | the road being laid |
| 7 | the bench | clip 1 above | the crab at work, the saw |
| 8 | the bin | clip 2 | stones going in |
| 9 | the store | clip 3 | frame going up, ropes threaded |
| 10 | the roof | clip 4 | crane arm, panels |
| 11 | weather turns | islands_look.html?wxsea=gale&weather=auto | storm, big sea (music: thunder.m4a under it) |
| 12 | rain | islands_look.html?weather=auto&moods=1 (press Storm / Sun shower buttons if shown) | rain on the camp (rain_tin.m4a) |
| 13 | night | islands_look.html?lightnight=1 | lights at night |
| 14 | the inside | cutaway.html | the cutaway view |
| 15 | finish | islands_look.html?mood=rainbow&moods=1 | rainbow over the island, slow pull back |
| 16 | end card | text | "The Gift" / "Made by Harry, his robots and his town." |

Camera: where a page lets you orbit/zoom by mouse drag or wheel, do one slow smooth move per shot (Playwright mouse.move in small steps over 4-8 s). Hide the UI where a Hide button exists for wide shots; keep step captions on build shots so viewers follow the story.
Pace: scenes 1-3 slow (6-10 s each), 4-10 quick cuts on the beat (2-5 s), 11-13 moody, 14-15 slow, total 90-150 s.
Music: trapdoor_techno.m4a for the build montage (4-10), county_file.m4a for open and finish, thunder/rain_tin under 11-12. Cut on the beat. Fades on every music change. (Owner may swap tracks: taste is his.)
Also make a 30-40 s vertical cut (1080x1920) from the same footage for Shorts.

## How
1. `node games/living-islands/orders/video/record.mjs` (Playwright, headed Chromium with GPU: launch args `--use-angle=d3d11` on Windows or `--use-gl=angle` / default on Linux with the Radeon; 1920x1080, deviceScaleFactor 1). It waits for the button, clicks it, records until the end card ("... is built") or 6 minutes. Raw files go to orders/video/raw/.
2. Check each clip plays smoothly (aim 30 fps or better; if under 20 fps lower storerate is NOT the fix, check the GPU is used: chrome://gpu).
3. Edit with ffmpeg (orders/video/edit.sh):
   - 4 s title card: "The Gift - robots building an island, piece by piece", 
   - each clip trimmed to its best 40-70 s (cut dead waiting time), 1 s crossfades, small caption per clip ("The bench", "The stone bin", "The stone store", "The roof"),
   - music: games/living-islands/music/county_file.m4a then crossing_over.m4a (owner's own tracks, approved), fade in/out,
   - 5 s end card: "Made by Harry, his robots and his town."
   - Output orders/video/out/the_gift_v1.mp4, 1920x1080, H.264, AAC, under 5 minutes.
4. Take 6 stills from the final file (orders/video/out/still_1..6.png) and look at them: is anything broken, black, or unreadable?

Answer file orders/video/answers/V1_<model>.md: fps per clip, length, what looks good, what looks wrong.
Do NOT upload to YouTube; the owner uploads it himself. Push only the answer file and stills (not the mp4, it is big) on branch town/video-v1; put the mp4 where the owner can open it on the machine and say where.
