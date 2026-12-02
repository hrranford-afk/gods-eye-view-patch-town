# The wrack ledger V2 (The Gift, level 1 story "what the storm left")

Files: `story_haul.js` (part 1), `wrack_ledger.js` (part 2), `jetty_moment.js` (part 3), `tests/test_story_haul.js`, `tests/test_wrack_ledger.js`, `tests/test_jetty_moment.js`, `tests/test_wrack_trace.js`, `mutants.py`, `package.json` (`{ "type": "commonjs" }`), this note.
Status: standalone. Nothing in the game loads it, and no existing file was changed. Pure logic: no files, no network, no clock, no timers, no built-in random (a seeded hash is used).
It extends the earlier wrack line ledger (four places, a log, snapshot and restore) with the level 1 story: three sources, five places, special and clue pieces, a total fixed first, and the jetty moment.

Run: `node tests/test_story_haul.js`, `node tests/test_wrack_ledger.js`, `node tests/test_jetty_moment.js`, `node tests/test_wrack_trace.js`, `python3 mutants.py`.
Each part works in node and in a page: `window.Wrack.haul`, `window.Wrack.ledger`, `window.Wrack.jetty`. Part 3 loads part 1 and takes the ledger (part 2) as an argument.

## The story, in one paragraph

The small day-2 storm knocks down three things: the old boathouse on the cliff (grey planks and tin lids), the fishing line on the pier (rope and net), and a drifting glass-float barge that stays offshore and sheds floats and shells. There is no grounded hulk. When the player repairs the jetty and fits a plank from the boathouse, its nail-hole pattern matches the ruined boathouse: the shed is gone, but its bones are in the jetty. That repair finishes the story. Tone: hopeful, nothing gory, no readable lettering on any piece, no real brands.

## Contract

1. The total is fixed first (default 53, a parameter from 24 to 2000) and split by source: boathouse 24, pier_line 14, barge 15 at 53 (shares 24:14:15, largest remainder). Beach + adrift + sunk = total is asserted in code (`checkSplit`) before any piece is made, and `checkHaul` re-checks the finished list.
2. Every piece has one source, one id and one place (`beach`, `adrift`, `sunk`, then `pockets` and `used` once the player has it). The id moves on pickup and use. An id is never in two places and never lost.
3. One special piece per source is out at sea or sunk (boathouse: a heavy latch, sunk; pier line: a rope coil, adrift; barge: a glass float, adrift). One clue piece per source always lies ashore, so nothing blocks the puzzle. Clue marks are unique to their piece. The barge also keeps a fifth of its pieces (rounded down) offshore.
4. A real choice: cistern 2 metal + 1 plank, hide 3 planks + 1 rope, jetty 4 planks + 2 rope. Rope is scarce on purpose: 3 units in the whole haul, 2 ashore, 1 adrift. Planks are plentiful (at least 8 ashore, 16 at 53). Tin counts as metal. From the beach the cistern fits with either rope build, but the hide and the jetty together do not.
5. No readable lettering: a mark is a colour and a mark ("faded blue paint", "a ring of rust") with no digit and no word about writing. A boathouse plank also has a `nailPattern` id such as `N7`, one shared pattern per haul; no other piece has one.
6. Heavy pieces (weight 4 or 5) never go adrift. Light beach pieces may wash out in a later storm and come back on a later tide (`setAdrift`, `landAdrift`).
7. Sunk pieces stay sunk. `recover(id, witness)` is refused unless the witness says a recovery tool is fitted and the ledger knows that tool. Today no tool is known (`RECOVERY_TOOLS_TODAY` is empty), so nothing recovers a sunk piece. A later game can build a ledger with `createLedger({ recoveryTools: [...] })`.
8. Every call validates first, then changes. A call that throws changes nothing and logs nothing. The log is gapless from 1.
9. The jetty moment returns `a1_jetty_bones` exactly once: the first time a boathouse plank whose `nailPattern` equals the socket's pattern is fitted to the jetty. It never fires for a plank from another source, a piece that is not a plank, a different pattern, another build, or a piece that has not been used. It is remembered in the ledger meta (`meta.story.fired`), so it survives save and restore.

## API

```
const H = require('./story_haul.js')
H.planHaul(seed, total = 53)   -> 53 pieces { id, kind, source, place, mark, nailPattern, weight, x, z, special, clue }
H.splitTotal(total)            -> { boathouse, pier_line, barge }
H.placeSplit(total)            -> { source: { n, beach, adrift, sunk } }   asserts the sums
H.checkSplit(split, total), H.checkHaul(items, total)   throw on any broken rule
H.stockOf(items)  -> { planks, rope, glass, metal, net, float, shell }     (tin counts as metal)
H.canBuild(stock, 'jetty' | ['hide', 'jetty'])
H.RECIPES, H.STOCK, H.KINDS, H.SOURCES, H.PLACES, H.HEAVY_MIN, H.ROPE_UNITS, H.JETTY_EVENT, H.noLettering(mark)

const L = require('./wrack_ledger.js')
L.createLedger(opts?) / L.restoreLedger(snapshot, opts?)
ledger.add(piece)  (place beach by default, or adrift, or sunk)   pickUp(id)  use(id)  setAdrift(id)  landAdrift(id, x, z)
ledger.sink(id)  moveOnBeach(id, x, z)  recover(id, witness)
ledger.onBeach() adrift() sunk() pockets() used()   sorted copies      where(id)  item(id)
ledger.counts() -> { beach, adrift, sunk, pockets, used, total }
ledger.getMeta() setMeta(o)   log() -> [{ n, type, id }]   snapshot() -> { version: 2, beach, adrift, sunk, pockets, used, meta, log }

const M = require('./jetty_moment.js')
M.onInstall(ledger, itemId, { build: 'jetty', nailPattern: 'N7' }) -> 'a1_jetty_bones' the first time, else null
M.hasFired(ledger), M.canRepair(ledger)   (can what is in the pockets pay for the jetty)
```

Use order for a repair: `pickUp(id)`, `use(id)`, then `onInstall(ledger, id, socket)`. The caller then tells the story engine (`story.js` `fire('a1_jetty_bones', cause)`); this folder does not load it.

## Proven (by the tests and the mutant run)

- Same seed, same haul, with no shared state; ids are unique and do not overlap between seeds; totals from 24 to 2000 split exactly and every place count matches the plan.
- Exactly 53 pieces by default: 47 ashore, 5 adrift, 1 sunk; 24 / 14 / 15 by source.
- Rope is 3 units (2 ashore, 1 adrift) at every total; each of the three builds, and cistern with either rope build, is possible from the beach; the hide and the jetty together are not; with the adrift rope they are.
- One special and one clue per source, clue marks unique, no heavy piece adrift, one shared nail pattern, no lettering in any mark.
- The ledger holds every id in exactly one of five places, never copies, refuses heavy pieces adrift, refuses recover today, logs every success once and every failure never, and its snapshots are order-independent plain data.
- Restore rejects: a wrong version, unknown places or fields, an item naming the wrong place, duplicate ids, a missing source, lettering, bad weights and positions, a heavy piece adrift, a damaged log (gaps, unknown types, unknown ids, duplicate adds, items without an add event).
- The jetty moment fires once, only for the right plank and pattern, survives save and restore, keeps other meta, and refuses a piece that was not used.
- The full level 1 trace (storm, pickups, jetty repair, a later storm, a tide, a second storm) keeps the total at 53 with a save and restore after every step, and ends in exactly the same ledger as a run with no saves.
- `python3 mutants.py`: 210 deliberate breaks, all caught; the three locked tests alone catch all of them (part 1: 80, part 2: 102, part 3: 28), so the trace test is a second line of defence only.

## NOT proven

- The recovery success path is only tested with a made-up tool on a test ledger. No real recovery tool exists, and nothing in the game decides which tool recovers which piece.
- The wash-away and tide rules are not part of this folder. The trace test uses its own tiny hash storm to show the ledger keeps every id, but the real later-storm module (and any rule about how far or how often things move) is not built or tested here.
- "No readable lettering" is checked as words and digits in the mark text. The pictures, models and textures that draw the pieces are not checked.
- Hopeful tone, no brands and nothing gory are not machine-checkable here, beyond the mark vocabulary.
- The haul is never connected to the real game: no page, no `story.js` wiring, no 3D, no real positions, no real storm day. `x` and `z` are plain numbers on a 60 by 20 beach.
- The weights, the clue marks and the nail pattern id are design choices; the tests fix their rules, not whether they feel right in play.
- The exact composition per source (which kinds in which order) is one deterministic recipe; other recipes that meet every rule would also be valid, and the tests accept them only where a rule names the count.
- No concurrency, no very large saves, no performance limits are tested.
