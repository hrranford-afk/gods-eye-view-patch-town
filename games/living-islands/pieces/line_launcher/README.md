# P3 LINE LAUNCHER: compressed air, throw-bag over a beam (can miss), messenger line pulls the rope through

Page: `pieces/line_launcher/index.html`. Check: `node games/living-islands/pieces/line_launcher/check.js` (never edit it). Kit and hook: `pieces/lib/README.md`.
Sources: `GIFT_MASTER_PLAN.md` lines 375-376 (LINE LAUNCHER: fires a light messenger line with a soft weighted bag over the beam or pulley, arborist style, powered by compressed air from a receiver filled by the crab's PTO air pump; the messenger line then pulls the real rope through; misses are possible: re-fire. Simplest way first: within reach -> by hand; out of reach -> crane arm; high or far -> line launcher). Beam height from `atlas/blueprints/STONE_STORE_STRESS_TEST.md` (headers at about 2.2 m).
GUESSED (game values, not in the repo): tank limit and firing pressure (the reference used 8 bar limit, 5 bar to fire), bag size (arborist throw bags are about 0.1-0.2 m long, 0.25-0.45 kg).

## Spec
1. Real metres, ground y = 0, g = 9.81 m/s2. Objects named exactly:
   | name | what | size |
   |---|---|---|
   | `beam` | the beam the line goes over | top 2.0 - 3.0 m above ground |
   | `tank` | the compressed-air receiver (filled by the crab's PTO pump) | longest side 0.3 - 1.2 m |
   | `launcher` | the barrel the bag is fired from (the bag may sit in it) | |
   | `bag` | the weighted throw-bag | longest side 0.06 - 0.25 m |
   | `messenger` | the light messenger line (not a solid) | |
   | `rope` | the real rope pulled through (not a solid) | |
2. `state()` returns `{pressure (bar), maxPressure, minFire, messengerOverBeam, ropeOverBeam}`.
3. Actions, in order (log names): `pump`, `aim`, `fire`, `bag_over`, `tie_rope`, `pull_through`.
   `reset({miss:true})` gives a run where the first throw misses: `pump`, `aim`, `fire`, `miss`, `retrieve`, (`pump` again if needed), `fire`, `bag_over`, `tie_rope`, `pull_through`. The check runs both.
4. Rules, measured every 0.02 s in both runs:
   1. The tank starts empty; pressure never above `maxPressure`; pressure rises only during a `pump` step.
   2. Free flight is real: while the bag flies forward in a `fire` step it falls at g (8 - 11.5 m/s2 measured). It never moves faster than 25 m/s (no jumps).
   3. Nothing passes through: the bag never goes into the beam, tank or launcher (it may sit in the launcher), never below the ground.
   4. The throw that counts crosses the beam line with its lowest point ABOVE the beam top. In the miss run the first throw does not.
   5. At the end `ropeOverBeam` is true.
   6. Limits refused: `act('fire')` with the tank empty; `act('pump', {bar: maxPressure + 1})` (relief valve).
   7. Ledger counts the bag, the messenger line and the rope (used >= 3) and balances.
5. iPad: at most 100,000 triangles, 150 draw calls. 12 shots (start, pump close, aim, launch, mid-flight, over the beam close, landed, messenger over, tie rope close, pull half, rope over close, end).

## Not checked (look at the shots)
The messenger line follows the bag and lies over the beam; the rope looks pulled, not grown; the pump is driven by OUR crab's PTO; the miss looks like a real miss.
