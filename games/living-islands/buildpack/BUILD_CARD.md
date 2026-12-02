# Build cards: how a town idea becomes a piece in the build pack

A build card is one small JSON file describing one structure. A checker (`buildcard.js`) refuses cards that break our rules, so ideas can come from the town, ChatGPT or anyone, and only valid ones reach the pack.

The vocabulary comes from two places: the game's own ids (`gift_day.js` STOCKS and FINDS) and the owner's engineering pack (`parts.json`: tools, mounts, findTools). The pack is marked PROPOSED game rules, so nothing here is a verified dimension or rating.

## The flow (one card at a time)
1. **Idea** (town or ChatGPT) is written as a card in `cards/<id>.json`.
2. **Check:** `node tests/test_buildcard.js` (and `validateCard(card)` in code). A card that fails is sent back with the plain error lines.
3. **Picture ask:** `cardToAsk(card)` (in `card_ask.js`) writes one small ChatGPT picture ask from the card. One picture per message.
4. **Picture back:** saved under the name in `card.image`. CAIRN checks it against the rails (no text, no danger, calm sea, robots with one lamp eye).
5. **Pack:** the card and its picture go into the build pack. The picture is the target the model and the page are built to.

## Fields
| field | meaning |
|---|---|
| id, name | snake_case id and a display name |
| outcome | power, visitors, workshop or wildlife |
| level | the first level where it can be built |
| level_reason | optional sentence: why it is not earlier |
| parts | exact parts and counts (the pieces that go into the building) |
| recipes | how a part is made from other parts (see below). Optional, empty if nothing is made |
| tender_order | parts that arrive by an explicit tender (Parcel Post) order |
| tools | the pack tools the card needs (see below) |
| stages | 3 or 4 build stages; their parts must add up to `parts` exactly (nothing copied, nothing lost) |
| size | footprint in metres and live triangle count (300 to 4000) |
| image | plain file name of the picture |
| clue | colour and mark only: a clue is never writing |
| rails | lettering false and danger_shown false |
| story | one sentence, 200 characters or fewer, no gore words, no links |
| earns | cash_per_day (in-game money) or protects (a sentence) |

Removed from the old format, each now gives a plain error: `refine` (now `recipes`), `fittings` (now `tools`), `ship_order` (now `tender_order`), `lucky_find` (gone).

## Part ids are the game's ids
- Stocks: `planks`, `rope`, `glass`, `metal`.
- Finds: `float`, `rope`, `plank`, `buoy`, `tin`, `shell`, `crate`, `net`. Only a real object from one of these ids counts as found. Old names (`rope_coil`, `grey_plank`, `tin_lid`, `fish_box`) are refused with a hint.
- Made parts: `sawn_timber`, `tin_sheet`, `metal_pipe`, `glass_pane`, `turbine_wheel`, `pulley_block`, `binoculars`. A made part is allowed only if a recipe on the card makes it or it is a tender order. Nothing is ever "a lucky find": if it is not a real find id, it is a tender order.

## Tools (from parts.json)
Each part lists which tools can move it (`findTools`); a card lists the tools it needs and every part's tool set must be covered by at least one listed tool. Any one of a part's tools is enough. Every listed tool must also be needed (it moves a part, or does a recipe). The invented fittings (timber sling, winding drum, glass cradle) and the tow skid are gone. Each tool has a mount (W1 W2 F1 F2 D1 D2 H1) from `parts.json`; the board shows it, e.g. "Fork saddle (D2)". Multi-tool strings in the pack (suction + cradle) mean a crew or sequential tasks, so one tool covering a part is the rule here.

parts.json has `findTools` only for the eight finds and a pane. Stocks and made parts are moved **like the nearest real find (OUR ASSUMPTION)**: planks and sawn timber like a plank, rope like rope, glass like a float (bottles, not panes), metal, tin sheet and pipe like a tin, a glass pane like the pack's pane, a turbine wheel like a crate, a pulley block and binoculars like a shell. See `MOVES_LIKE` in `buildcard.js`.

## Recipes (the only way to make a part)
```
{ "id": "saw_timber", "inputs": [{ "part": "plank", "count": 2 }], "output": { "part": "sawn_timber", "count": 1 },
  "time": 30, "energy": 3, "waste": 1, "by": "workshop_rack" }
```
- `time` is whole game minutes, `energy` an abstract unit above 0, `waste` whole units (0 or more) of what is left over or lost.
- `by` is a listed tool, or `workshop_rack`, the one stationary rack (tools are changed only unloaded, parked and powered off).
- The output must be a made part and must be used by the card; inputs must be reachable.

## Conservation
The checker follows every part to its origin. Each part in `parts` must be a stock or find, or the output of a listed recipe whose inputs are themselves reachable (checked in a loop, so a chain works and a circle does not), or a tender order. A part may not be both ordered and made.

**Units rule (TUNING):** every piece, of any part, counts as 1 unit. A recipe must balance exactly: units in = units out + waste. More out than in is "mass from nothing"; fewer out plus waste than in is "does not account for every unit" (say what is left over). Counts are not weights; a real mass rule needs the pack's validated numbers.

## Status
The four starter cards (viewing platform, turbine shed, crane quay, wildlife hide) come from the ChatGPT recipe picture. **All counts, times, energy and waste values are TUNING guesses.** The turbine shed and crane quay are marked level 3 or later with a `level_reason`; their stories are unchanged. The viewing platform and hide stay at level 1 (the hide's tender orders are glazing and binoculars). The checker and the picture-ask maker are finished and tested. Nothing is wired into the playable page yet.

## Old ideas that could not be kept
- **Tow skid, timber sling, winding drum, glass cradle as fittings:** not in the pack. Replaced by the pack's tools (grapple, hook, jaw, cradle and so on); there is no tow-skid equivalent.
- **Metal and tins moved by the tow skid:** the pack moves tins with jaw or magnet only.
- **Free refining on a bare claw:** every conversion now needs a time, energy, waste and a rack or tool.
- **Binoculars and the turbine wheel as "lucky finds":** not real find ids, so they became tender orders.
- **Metal pipe and glass panes by ship:** kept, but only as explicit tender orders; they are not made from stock (the pack says panes are never made from bottle stock and pipes are not fabricated).
- **Old stock id `plank`:** the game's stock is `planks`; `plank` now means the grey-plank find.
- **Old recipe ratios** (3 tin lids to a sheet, 2 grey planks to a timber): kept as 2 to 1 with 1 waste, so the units balance. These are guesses.
