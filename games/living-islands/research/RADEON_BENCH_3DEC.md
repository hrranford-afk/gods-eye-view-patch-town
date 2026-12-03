# Radeon bench, real numbers (owner's Mac, Chrome 158, 3 Dec 2026, 09:37, full run)

GPU: AMD Radeon VII via ANGLE Metal (Chrome is using it, not the Intel chip). WebGL 2 and WebGPU both work.

| Test | Result |
|---|---|
| Fill rate | 104 Gpixels/s at 1080p and at 4K |
| Triangles, depth + lit | 4.05 G/s at 20 M triangles (4.9 ms a frame); 60 fps needs 1.2 G/s |
| Shader maths (rough) | 6.7 TFLOPS |
| Memory copy | 563 to 963 GB/s inside the card |
| VRAM | at least 31 4K textures (2.77 GB) and 17 float fields (4.56 GB) fit; test stopped on its 6 s time budget |
| World sim (WebGL2 water) | 4096x4096 grid at 1087 steps/s; WebGPU 595 steps/s |
| Agents | 1,000,000 at 1817 steps/s (WebGL2), 2845 (WebGPU) |
| CPU to GPU link | SLOW: 0.75 GB/s (4K float fields), 0.36 GB/s (4K textures with mipmaps) |
| GPU to CPU readback | TOO SLOW: 31 ms per 1024x1024 float read; async 49 reads/s, 45 ms latency |

## What it means for the Gift
1. Drawing is not the limit. The game page is about 90,000 triangles; this card can take 20 M a frame. The Max tier can be generous.
2. Never read simulation results back to the CPU every frame. Keep water, waves and wildlife on the GPU. The boat uses an analytic CPU twin of the wave formula, which is fine; a readback of a grid would not be.
3. Big uploads are the slow part. Load Max models and big textures one at a time, after the first frame. This also fits the start-up stall suspect.
4. The Radeon figures are the reference for the Ultra and Max tiers; the iPad is still unmeasured.
