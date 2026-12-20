# C1 COMMISSION THE MILL (RX 580) (20 Dec, from CAIRN; owner asked for it)

The mill is older hardware with an AMD RX 580 (8 GB). Goal: prove it can do real town work, then give it a lane. Nothing is trusted until the check below passes ON THE MILL.

## Downloads the owner has allowed for this job (nothing else)
- The graphics driver: on Linux the standard Mesa/RADV driver from the distro; on Windows the AMD Adrenalin driver from amd.com.
- git, Node.js (LTS), ffmpeg, Blender (LTS), Vulkan tools (vulkaninfo), and llama.cpp built with Vulkan (GGML_VULKAN=ON). ROCm does NOT support the RX 580: do not try it.
- ONE small model for the speed test: a 7-8B instruct model in Q4_K_M GGUF (about 4-5 GB), from the same source the town already uses.
- Playwright + its Chromium (npm i playwright; npx playwright install chromium).

## Steps
1. Install the above. Clone/pull citylab/cloud-islands.
2. From games/living-islands run: `node orders/commission/check.js`
   It runs the canary itself and writes `orders/commission/answers/mill_report.json`.
3. Speed tests it asks you for (it tells you the exact commands): llama-bench on the GPU; one Blender render timed.
4. Hand in: answers/mill_report.json and answers/MILL_<model>.md (what worked, the numbers, what is slow, Flaws line). Branch town/C1-mill.

## Lane after it passes
- Blender jobs B2-B6 and every picture the D1 design rounds need (renders).
- Trailer recording (orders/video) if its browser shows "Hardware accelerated".
- Small-model work: first drafts, NOTES.md summaries, re-running checks. Heavy L-jobs stay on the Dell and the Radeon.
- Never idle: when its lane is empty, it re-runs every RESULT PASS job's check and the rounds of any ROUNDS OPEN job it can render for.
