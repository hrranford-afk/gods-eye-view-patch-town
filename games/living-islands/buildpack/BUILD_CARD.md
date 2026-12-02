# Build cards: how a town idea becomes a piece in the build pack

A build card is one small JSON file describing one structure. A checker (`buildcard.js`) refuses cards that break our rules, so ideas can come from the town, ChatGPT or anyone, and only valid ones reach the pack.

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
| parts | exact parts and counts. Stocks: plank, rope, glass, metal. Finds: float, rope_coil, grey_plank, buoy, tin_lid, shell, fish_box, net. Made parts: sawn_timber, tin_sheet, metal_pipe, glass_pane, turbine_wheel, pulley_block, binoculars |
| refine | steps that turn raw finds into a needed part: `count` is how many of `from` make ONE of `to`; `needs` is bare_claw or a fitting |
| ship_order, lucky_find | parts that arrive by Parcel Post order or as a rare storm find |
| stages | 3 or 4 build stages; their parts must add up to `parts` exactly (nothing copied, nothing lost) |
| fittings | the robot fittings needed to move the parts, exactly (timber_sling, winding_drum, glass_cradle, tow_skid) |
| size | footprint in metres and live triangle count (300 to 4000) |
| image | plain file name of the picture |
| clue | colour and mark only: a clue is never writing |
| rails | lettering false and danger_shown false |
| story | one sentence, 200 characters or fewer, no gore words, no links |
| earns | cash_per_day (in-game money) or protects (a sentence) |

## The no-magic rule in the card
Every part needs a way to be moved. A plank needs a timber sling, rope a winding drum, glass a padded cradle, tin and pipe a tow skid. A card that lists the wrong fittings fails. If no robot has the fitting yet, the part stays where it is and the game says what is needed.

## Status
The four starter cards (viewing platform, turbine shed, crane quay, wildlife hide) come from the ChatGPT recipe picture. Their counts are starting guesses (TUNING). The checker and the picture-ask maker are finished and tested. Nothing is wired into the playable page yet.
