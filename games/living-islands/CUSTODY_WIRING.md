# The Gift: one plank with an identity (gate G1), wired behind `&custody=1`

Off by default. With no flag, `islands_look.html?game=gift` loads neither new file and every hook is a no-op; the default look page (no `game` parameter) is untouched (hash `8d962c0c`, 88,790 triangles).

- Flag: `&custody=1` on a Gift page (`game=gift`, physical layer on). `&custody=1&dev=1` also shows the developer overlay (ledger state, plank place, job phase, the measured numbers, the log).
- Loader: `islands_look.html`, one line, the same `document.write` pattern as `physical.js`: loads `custody/custody.js` (the tested pure ledger, unchanged) and `custody_bridge.js`.

## What was built

| File | Change |
|---|---|
| `custody_bridge.js` (new) | Part A (pure, `tests/custody-bridge-test.js`): measurements to witnesses, shadow ledger, audit against the game's counters, save and restore, the cistern water ledger. Part B (page): the plank mesh, bench, bracket, gutter, the measured grip, the job, the overlay. |
| `physical.js` | Small hooks, all behind `CU()` (null without the flag): float loop, heap piece count, ferry and lift (the marked plank is kept back from count-based errands), targets, activate, info, marker, save and restore (`cust`), the stage gate, the errand abort exception for a robot holding the plank. |
| `boat_drive.js` | Unload hook (the marked plank goes to the dock, not the stock), the deck draws one plank box fewer when the marked plank is aboard, `page.mounted()` read-only handle. |
| `camp_start.js` | Read-only `node(i)`, `nodes(i)`, `levelY(i,x,z,yaw)`; two flags on the sim robot that only the bridge sets (`armHold`, `grip`, `level`). |
| `islands_look.html` | The one loader line. |
| `tests/custody-bridge-test.js`, `tests/custody-page-test.js` (new) | Pure node test, and the page test (software GL). |

`tests/look-test.js` was not edited. `custody/custody.js` was not changed (its own tests and 76 of 76 mutants still pass).

## The chain

1. Water to tender: the marked plank (id `plank-001`, the first of the three floating planks, a pale painted end) is a ledger item. The boat must be within 2.9 m, have room, and move slowly. The mesh then rides on the boat's own hull node.
2. Tender to dock: unloading at a landing lifts it onto dry ground above the landing, not into the stock.
3. Dock to yard bay: the existing carry code (a path walked by distance, only while a person holds, or has pressed the button) to a bench near the plank heap. Only then does `stock.planks` count it.
4. The cistern's lining stage wants a plank: robot 0 (a family collector, the only easy-start carrier with an arm) reserves it, walks, unfolds its arm. The page measures where the pad between its two fingers is in the world (arm_tip and the finger meshes of the real rig, scale and tilt included) against the plank's grip strap, nudges the robot by that error, closes the fingers until the measured gap equals the strap's thickness, and only then asks the ledger (align, engage, transfer). The plank mesh is parented to the `arm_tip` node and moves with it. It is set on the lining bracket, the fingers open (measured gap), and the unit is counted placed in the same step the ledger moves it.
5. The stage advances only on a held press with the plank installed at its socket (`installed:cistern:lining1`); a unit counted as placed with no plank on the bracket does not move the stage.
6. The finished cistern has a drawn gutter, inlet, gauge and overflow spout. Its water is a saved volume in whole millilitres, separate from material stock: rain only (the game's own weather word: showers 0.8, rain 1.6, storm 3.0 litres a second, the barrel's rate for rain), capacity 12,000 litres (the card's own figure, and what a 2.6 m ring 2.2 m high holds), overflow counted, `rained = stored + overflow + drawn` always, saved and loaded. Nothing in the game draws water yet; the one way out (`waterDraw`) needs a named use and a real volume and is left unwired.

Stock rule: the plank is one of the stock units. While it is in the yard bay one stock unit is held back from every count-based errand (the dock job cannot take it). The game stock may hold more planks than the ledger, never fewer.

## Cost and the cistern picture (read this)

No recipe, price or cost was changed. The easy cistern stays 2 metal + 1 plank; stock is otherwise counts.

The cistern picture shows more material than the recipe pays for. The stakes, the string, the stone ring and everything else the picture shows are visual site setup, not stock. The things added here (the grip strap, the bench, the lining bracket, the gutter, inlet, gauge and spout) are likewise visual site furniture; none is stock and none costs anything.

## The gap, and what was changed (honest)

The collector's arm has ONE grab pose (`arm_unfold`): the pad between the fingers ends up about 0.27 m above the robot's origin, 1.09 m ahead and 0.41 m to the side. Its fingers close from a 2.4 cm gap. So it cannot pick a plank off the ground, and it cannot pinch a plank's 8 cm thickness. No contact was faked. What was added instead:

1. an iron grip strap, 16 mm thick, on the plank's tail end (the plank is the one component changed for the grip);
2. the yard bench and the lining bracket stand at the height the arm reaches (supports brought to the arm);
3. stabilising feet for stationary work (`levelY`: the contract says parking feet deploy): the robot stands level while it holds the plank, so the pad height is a known function of the ground.

Changing more than one component is a deviation from the brief ("change ONE component"): items 2 and 3 follow from 1 and from the arm having one pose.

## Not done or not proven (all phases)

See the report: software GL only, no iPad, no frame rate; the carry sweeps only a 1 m corridor along a straight or A-star route (the plank reaches 2.3 m ahead of the robot and is not swept); the `arm_stow` clip is not played at the return (the arm snaps to rest as the robot is released, as for every robot today); the errand is not saved, so a load mid-carry rolls the plank back to the bench rather than resuming the carry; only the easy-start cistern and one plank are covered; the water has no consumer.
