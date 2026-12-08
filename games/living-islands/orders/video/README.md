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
