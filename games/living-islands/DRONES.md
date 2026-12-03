# Drones (&drones=1)

Open: `islands_look.html?game=gift&menu=1&drones=1` (needs `&menu=1`).

You no longer mark paths by hand. You command drones. They fly out, look at the ground, come home and tell you. Only then does the map change.

## The flag

| URL | What loads |
|---|---|
| default page | nothing new. Hash 8d962c0c, 88,790 triangles. |
| `&game=gift&menu=1` | the build menu as before. Tabs NOW, NEXT, PATHS. Mark a path is still there. |
| `&game=gift&menu=1&drones=1` | `drones/drones.js`, `drones_world.js`, `drones_map.js`. The PATHS tab becomes MAP. |
| `&drones=1` without `&menu=1` | nothing. |

Edits outside new files: three small hooks in `menu.js` (tab label, map view, goal chip) and one loader line in `islands_look.html`. `gift_day.js`, `camp_start.js`, `physical.js`, `custody*`, `polish*`, `spotter.js`, `story_glue.js`: zero lines.

## What you do

1. Open the menu. Tap MAP.
2. Every square is dark with a `?`. Nobody has looked yet.
3. Tap **Survey the island** and pick Routes, Soil, Water or Everything. Or tap **Send a drone here**, tap a square, pick what to find out.
4. Watch the drones fly on the map and in the 3D yard. Each has a battery bar and one plain sentence.
5. When a drone lands and uploads, its squares light up. Ground, soil depth, water, steep, routes.
6. A route the drones found shows **Build this route**. That makes a job in the paths ledger. It says: Waiting for a robot. No robot can do this yet.

## The rules (numbers are in `drones.js`, `CFG`)

| Rule | Number |
|---|---|
| Cruise speed | 4 m/s |
| Climb and descent | 2 m/s, to 6 m above the ground |
| Battery drain | flying 2% per s, climbing 2% per s, landing 0.8% per s, hovering 0.8% per s |
| Charging | 2% per s on the pad. Empty to full in 50 s. |
| Reserve | A drone must still have 15% when it lands. It never launches on a trip it cannot finish. |
| Radio link | 28 m from the pad. Further is refused: too far. |
| Survey time at a spot | Routes 3 s, Water 3 s, Soil 6 s, Everything 9 s |
| What one spot sees | every square whose centre is within 4.6 m |
| Upload | 2 s on the pad after landing. The map changes at the upload and not before. |
| Weather | Rain: stays down, or turns for home. Wind over 8 m/s: same. Dark: stays down. |
| Fleet | 2 drones, each with its own parking slot on the pad. |

A refused order says why in plain words and changes nothing. Reasons: too far, too wet, too windy, too dark, off the map, no drone free, battery low (with the percent it has and the percent the trip needs), nothing new to find.

## Witness

A drone's survey is the witness the paths ledger asks for. A route job is made only if every square of the route was surveyed by a drone for routes. The ledger records which drone. A soil sample feeds the soil ledger the same way. The old two-tap player witness is gone from this view.

## The 3D drone

A small quad-rotor, about 500 triangles, muted sage paint with rust patches, a lamp. A pad of about 130 triangles. The body draws the model's state and nothing else. It is where the model says, at the model's speed, and it turns at a limited rate. It cannot move by itself.

## Next goal chip (D01 to D06)

The chip is checked in this order, after the camp is set up (stage done). The first rule that fits is shown.

| id | when | the chip says |
|---|---|---|
| D01 | the quiet time, and it is dark | Drones fly by day. Wait for light. |
| D02 | the quiet time, a drone is in the air | A drone is out. Watch the map. |
| D03 | the quiet time, a route job is made | Your path waits for a robot. (then "Build another route." if one is found, or "Survey more ground." if ground in reach is unsurveyed) |
| D04 | the quiet time, a drone found a route | A drone found a route. Build it. |
| D05 | the quiet time, ground surveyed, no route | No route yet. Survey more ground. |
| D06 | the quiet time, nothing surveyed | Send a drone to survey. |

## Command layer (review g-fix-cmd)

- More than one route can be built. The first job owns the yard square, so later routes start on the cheapest free square beside it. A square is never on two paths. When all four sides are used the map says so.
- Build plans on surveyed ground only (the ground the list uses) and tells the path book to keep off the fog, so the job is exactly the route the list showed.
- `recall` says "They are already coming home." when drones are flying home. It says "Nothing is in the air." only when that is true.
- "Survey the island" also signs up a drone that is away on a spot trip: it joins the sweep when it lands. (If every drone is away the order is still refused: "Every drone is busy.")
- A saved fleet is refused if a timer is longer than its phase can last, a target or a stop is off its square, or a drone cannot pay for the rest of its survey and the way home.
- A soil sample does NOT feed the soil ledger from this page. `soilWitness` and `soilMass` exist and are tested in `test_drones_ledgers.js`, but `drones_map.js` never calls them. The soil layer on the map only shows what the drones measured.
- The goal after a job is "Your path waits for a robot." plus "Build another route." or "Survey more ground." when either is true. When neither is true it is only the plain sentence: that is a dead end and the top remaining gap (no robot job exists).

## Tests

| What | Run |
|---|---|
| model, 29 groups | `node drones/tests/test_drones.js` |
| model with the paths and soil ledgers, 3 groups | `node drones/tests/test_drones_ledgers.js` |
| command layer (review g-fix-cmd), 10 groups | `node drones/tests/test_drones_cmd.js` |
| mutants, 179 of 179 caught | `JOBS=8 python3 drones/mutants.py` |
| page, 61 checks (adds the confirm buttons and a reload that restores the map and the job) | `NODE_PATH=$(npm root -g) node tests/drones-page-test.js` (add `DRONES_SHOTS=dir` for pictures) |

The page test runs headless Chromium on software GL (swiftshader). It proves: flag off unchanged; flag on zero console errors; a survey order sends drones that fly, return and reveal squares; the 3D bodies sit where the model says and never fly faster than 4 m/s; the map changes only at a landing; refused orders say why and change nothing; a route job exists only after a drone found the route.

## Honest gaps

- The map is only the 48 m window round the yard. Anything outside is not on it.
- Soil depth is a rule on heights and surface, not real geology. The map says what the rule says.
- How the camp got two drones is not modelled. No cost, no repair, no loss.
- Drones fly in real seconds. They do not follow any game speed-up.
- The 3D height is height above the ground under the drone.
- No robot can build the routes yet. The job waits. That is said on the screen.
- No crash model. A drone that is called home by weather lands with at least the reserve.
- 21 squares at the corners are beyond the 28 m link. A sweep can still see some of them from a nearer spot. A tap on them is refused.
- On the map the ground view marks wet or steep squares with a cross. Many squares have one. They are a fair reading of the rule, and they are many.
- A drone seen from far away in the 3D view is small and reads as dark strokes. Close up it shows its body, arms, dome and lamp.
- Saving to the browser on reload is tested in the model (snapshot and restore). It is not proven on a real device.
- Proven on software GL in headless Chromium. Nothing here is proven on an iPad or a real GPU.
