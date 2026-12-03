# The Gift: the story engine

Files: `story.js` (the engine), `tests/test_story.js`, `tests/test_story_trace.js`, `tests/test_deck_real.js`, `mutants.py`, `package.json` (`{ "type": "commonjs" }`), this note.
Status: standalone. Nothing in the game loads it. It reads the existing event deck (`../gift/events.json`) as data and changes no existing file. Pure logic: no page, no 3D, no clock, no built-in random.

Run: `node tests/test_story.js`, `node tests/test_story_trace.js`, `node tests/test_deck_real.js` (the only test that reads a file), `python3 mutants.py`.

## Contract

1. The caller supplies the recorded game state each time it asks: `day` (a whole number, 0 for the prelude, 1 is 1 May), and as needed `time` (dawn, day, dusk, night), `tide`, `weather`, `location`, `flags` (a list, or an object of true values), `stock`, `credit_level`, `cash`, `robots`, `since_storm_days`. The engine never reads a wall clock. A `season` given by the caller must agree with the calendar or the call is refused.
2. Order is deterministic: forced events first (letters before everything else, then by opening day, then by id), then at most two drawn events a day chosen with a seeded hash of (seed, day). The same deck, seed, state and log always give the same answer. The order of the events inside the deck does not matter.
3. A letter, and every `once` event, fires at most once per save. A repeatable event (118 of the 260 in the deck) fires at most once a day and not inside its cooldown. See "Decisions for the owner" below.
4. `fire` is atomic and idempotent: everything is validated before anything changes; a refused call leaves the story byte for byte the same; asking again for something that already fired returns the first entry with `replayed: true` and logs nothing.
5. The log is gapless from 1 and never runs backwards in game days. Every entry carries a plain cause (what visibly happened on the map, or which ledger entry applied an effect).
6. The Great Wash (events that set `wash_signs` or `great_wash_done`) is eligible only from day 842 to day 1080 (the end of year three) and happens once. The engine clamps a deck window that opens earlier (the real deck opens it on 841) and refuses a deck whose window runs past day 1080.
7. The engine NEVER creates stock, money or items. An event may offer a choice or a message, or name an effect (stock, cash, credit, counts, food, delivery delay). The engine keeps only soft story state itself (flags and attitude points). The named effect waits as pending until the caller applies it through the game's own ledger and calls `markApplied`; the engine records that exactly once.
8. Save and restore never re-fire or lose a letter. A snapshot is the log plus a summary; restore replays the log through the same checks the live engine uses and refuses anything corrupt.
9. Deck content is checked on load (see the list under `validateDeck`).

## API

```
const S = require('./story.js')            // or window.LivingIslands.story in a page

S.validateDeck(data)  -> { errors: [plain reasons], warnings: [notes] }     never throws
S.loadDeck(data)      -> deck               throws Error('deck rejected: ...') with .reasons
S.createStory(deck, { seed }) -> story
S.restoreStory(deck, snapshot) -> story     throws on anything corrupt
S.audit(story, deck)  -> true               throws 'audit: ...'

story.due(state)      -> { day, items: [{ id, kind, force, slot, order, reason }] }
story.explain(id, state) -> { due, reasons }
story.fire(id, cause, state)  -> { ok, replayed, entry, panel, choices, effects }
story.choose(fireN, choiceId, cause, day) -> { ok, replayed, entry, effects }
story.markApplied(fireN, 'event' | 'choice', cause, day) -> { ok, replayed, entry }
story.pending()       -> effects named but not yet applied by the caller
story.panel(id, state?) -> { id, title, lines, plain }   the plain paper panel text
story.schedule()      -> the letters and Great Wash events with their day windows and needs
story.greatWash(day?) -> { state: early | open | done | closed, doneDay, signsDay }
story.flags(), attitude(), fired(id), firedOn(id), log(), lastDay(), seed()
story.snapshot() -> { version, seed, deckSig, log, summary }
story.audit()

Calendar: S.calOf(day), seasonOf, yearOf, actOf, dayOf(year, month, dom), seasonStart(year, season)
Gate:     S.greatWashGate(day, done) -> { eligible, state, reason }
```

`slot` is `forced`, `draw1` or `draw2`. A drawn event can be fired only if it is in `due(state)`, so the caller cannot add events the draw did not choose. `fire` needs the state so the engine can check the trigger itself (a letter fired at the wrong time or place is refused with the reasons).

### What `validateDeck` rejects (plain reasons)
Duplicate or malformed ids; ids that do not start with their act; unregistered kinds, voices, seasons, tides, times, locations, weather or flags; days outside the act; a repeatable event with no cooldown; a missing visible cause; text shorter than 25 or longer than 260 characters (letters 330, prelude 700); angle brackets (letters are plain paper); real brands; real places; violent or gory words; hopeless or deathly wording; the helper named as an AI in act one; any helper or office line that states a family relation (the one phrase "someone who has always thought of you as family" is allowed; a neighbour or the town may guess); a helper line that names the office, an uncle or the inheritance; a speech about saving the world; a letter that mentions money as a reward or asks the player something; an event setting a derived or game flag; unknown or malformed effects; a letter that is not forced, once-only and in the helper voice; a Great Wash event that repeats or runs past day 1080; a small storm that hauls more than 35 units; a hulk in the act-one storm text; unknown `after` ids and `after` circles. Warning only: a Great Wash event whose deck window opens before day 842 (the engine clamps it).

## Proven (and by what)

- Calendar helpers match the table in `gift_day.js` (CAL_*): season edges, year turns, dayOf and seasonStart, refusal of fractional and negative days. `tests/test_story.js`.
- Great Wash gate: closed on day 841, open on 842 and 1080, closed on 1081, never twice; the live engine and restore both refuse a wash outside it, whatever the deck window says; L9 follows the wash and never precedes it. `test_story.js`, `test_story_trace.js` (a 1080-day run), `test_deck_real.js`.
- Deck validation: 77 bad-deck cases each rejected with the right reason, and a set of near misses accepted. `test_story.js`.
- Eligibility: every trigger field, one at a time, at both edges; derived flags (three attitude points, three stamps); `after` with `wait_days`.
- Order: forced order, draw determinism, independence from deck order and from the time of day, weights, far places and attitude lean.
- Fire: once only, atomic, idempotent, logged gapless, causes required and stored trimmed, time cannot run backwards, refused calls change nothing.
- Effects applied exactly once: pending, `markApplied`, replay is a no-op; the simulated caller ledger equals the effects the log says were applied, once each; restore keeps pending effects.
- Save and restore at EVERY step of a simulated three-year run (237 steps on a built deck, 655 steps on the real deck): each snapshot restores to the same snapshot, each is a prefix of the final log, and a run reloaded from its save at every step (and at odd moments) is the very same run.
- Restore refuses 43 kinds of corrupt save (gaps, reorder, unknown ids, once-event twice, outside window or season, early `after`, repeated apply, forged summary, wrong deck, wrong version, a wash outside the gate or twice, more than two drawn events a day).
- No clock, no built-in random: the trace test makes `Math.random` and `Date.now` throw while the engine runs.
- The real deck loads (260 events) with exactly two notes (the two Great Wash events open on 841), and a three-year run on it delivers P1, P2, L1 to L10 once each.
- `mutants.py`: every one of its deliberate breaks of `story.js` is caught by a plain FAIL line (the count is in the final report and printed by the script).

## NOT proven

- Nothing is wired into any page. No pixel, sound or screen was touched or checked; the panel is text only.
- The simulated caller is a stand-in (a fixed place and weather pattern, flags that follow fixed days). It proves the engine, not the pacing of the real game. The real-deck run is one seed; it says nothing about how often a real player sees each event.
- The 118 repeatable events and the 253 drawn events are not play-tested for dead stretches (that is `gift/test_events.py`, which uses a different stand-in).
- Text rules are word lists. They catch what is listed and nothing else; a human must still read the deck (for example `vacuum`, a generic word for a real brand, is not on the list and appears in three events).
- Great Wash day: `storm.js` chooses it from its own seed (days 842 to 886). The deck's signs event is a drawn event that needs storm or rain weather at the beach, so the deck route is not guaranteed to fire on the same day, or at all, unless the caller reports that weather. The engine gates both but does not unify the two authorities.
- The save format here (`story`) is separate from the page save in `gift_day.js`; how they sit together is not designed.
- Performance in a browser, and the cost of `due` on every frame (it checks all 260 events), are not measured; the node runs take about 1 to 3 seconds for a full three-year trace with a restore at every step.
- Year four (L11, L12, the credit levels 1 and 0) is covered by the real-deck schedule check only, not by a played run.

## Decisions for the owner (and conflicts with the canon)

1. Great Wash opens on 841 in the deck. `a3_great_wash_signs` and `a3_great_wash` have `day_min` 841; the canon says 842. The engine clamps both; the deck is untouched. Suggest changing both to 842.
2. "Every letter and event fires at most once per save." Letters and the 142 once-only events obey it strictly. The deck also has 118 repeatable events (cooldowns of days to months). The engine lets them fire again after the cooldown, at most once a day. If the canon means literally once for all 260, say so and the repeat rule is one line.
3. L9 window. The deck lets L9 arrive only on days 842 to 960, but the gate (and `gift_day.js` `LETTER_DAYS`) runs to 1080. A wash after day 960 would leave L9 unable to arrive. `storm.js` seeds the wash in days 842 to 886, so it holds today, but the two numbers disagree.
4. The first storm has two authors. `storm.js` starts it on day 2 itself; the deck's `a1_first_storm` needs the caller to report weather `storm` at `home_beach` on day 2 or 3, and the deck flag `storm_seen` (which L3 needs) is set only by that event. A page must report the storm to the engine or pass `storm_seen` itself.
5. Letters need the player in the right place: L1 at dawn on the beach, L2 at dusk in the yard, L3, L4 and the rest in the yard. The caller must report `location` and `time`.
6. L3: `GIFT_LETTERS.md` and the deck say day 2; `gift_day.js` `LETTER_DAYS.L3` says from day 3 (the morning after the storm). L4: `GIFT_LETTERS.md` still says "first change of season", the deck and `gift_day.js` say the first winter (day 211); the letters note is stale.
7. L11 (a4_L11_last) names a stock effect (planks 10, rope 6, metal 6, glass 4). That is allowed by the engine only because the caller applies it through a ledger; the owner may prefer the last parcel to arrive as a delivery rather than from a letter.
8. 33 events and a set of flags use the internal kind `uncle` and the flag prefix `uncle_`. They are never in the text, but `due()` reports `kind: "uncle"`, so a page must not show it.
9. The deck's flag registry has 13 game-set flags (`robot_started`, `has_boat`, the `built_*` flags and so on) and 81 events need one or more of them in `flags_all` or `flags_any`; the caller must supply those.
10. Brand check: `vacuum` (p0_flat, a1_cousin_belt, a1_cousin_board) is a real brand used as a common noun; the deck's own tests accept it. The engine's list does not include it. Suggest "vacuum robot".
11. Nothing in the deck or in the letters shows or names the helper as an AI in act one, states a relation as fact in an official voice, names a real place, or is gory. The rules found no hit (the one-line family phrase is not used in the deck at all).

## Letters and the first 20 events: built, not wired, or on paper

BUILT = in the playable page (`islands_look.html?game=gift` loads `gift_day.js` at line 57 and `storm.js` at line 61). NOT WIRED = some code or data exists but the player cannot reach it. PAPER = only in documents or the deck JSON.

| Id | What | Status | Evidence |
|---|---|---|---|
| P1 | Cover letter from the office | PAPER | text only in `research/GIFT_LETTERS.md` and `gift/events.json` (`p0_P1`); no js or html contains it |
| P2 | Personal letter | PAPER | same files (`p0_P2`); no js or html contains it |
| L1 | The key | BUILT | `gift_day.js` line 152 `LETTER1`, `readLetter1` line 1143 |
| L2 | The evening | BUILT | `gift_day.js` line 153 `LETTER2`, `readLetter2` line 1440 |
| L3 | The first storm | BUILT | `storm.js` line 346 `L3`, `letterOf` line 348, `readL9` line 776 (shows L3 or L9), `gift_day.js` line 1267 (crate opens it); first storm `FIRST_GH` `storm.js` line 331 |
| L4 | The first winter | NOT WIRED | only the day constant `LETTER_DAYS.L4` in `gift_day.js` line 398 and `letterOk` (tested in `tests/story-v2-test.js` line 59); no text, no panel |
| L5 | The first guest | PAPER | `research/GIFT_LETTERS.md`, `gift/events.json` (`a1_L5_guest`); no code |
| L6 | The thin edge | PAPER | `a2_L6_thin`; no code |
| L7 | The stamp | PAPER | `a2_L7_stamp`; no code |
| L8 | The neighbour | PAPER | `a2_L8_neighbour`; no code |
| L9 | The Great Wash | BUILT | `storm.js` line 347 `L9`, `l9Due` line 344, `l9Check` line 780, `gift_day.js` line 398 (842 to 1080) and line 1267 |
| L10 | The quiet year | PAPER | `a3_L10_quiet`; no code |
| L11 | The last big parcel | PAPER | `a4_L11_last`; no code |
| L12 | After | PAPER | `a4_L12_after`; no code |

Letters: BUILT 4 (L1, L2, L3, L9), NOT WIRED 1 (L4), PAPER 9 (P1, P2, L5, L6, L7, L8, L10, L11, L12). Total 14.

| # | Event id | Status | Evidence |
|---|---|---|---|
| 1 | p0_P1 | PAPER | as P1 |
| 2 | p0_P2 | PAPER | as P2 |
| 3 | p0_flat | PAPER | scene text only in `gift/events.json`; no code |
| 4 | p0_street | PAPER | same |
| 5 | p0_office | PAPER | same |
| 6 | p0_station | PAPER | same |
| 7 | p0_quay | PAPER | same |
| 8 | a1_L1_key | BUILT | as L1 (the page reads its own `LETTER1`, not the deck record) |
| 9 | a1_L2_evening | BUILT | as L2 (same) |
| 10 | a1_coat_hook | PAPER | no coat text in any js or html |
| 11 | a1_chair_lamp | PAPER | no chair text in any js or html |
| 12 | a1_shelf_letters | PAPER | no shelf text in any js or html |
| 13 | a1_drawer_key | NOT WIRED | `gift_day.js` lines 401 to 403: `KEY_USES` lists the drawer as the third use, but nothing opens it (`opened[2]` is always false) |
| 14 | a1_oiled_tool | PAPER | no hand saw text in any js or html |
| 15 | a1_cairns_noticed | PAPER | no cairn line on the west skerry in code (`camp_start.js` has a cairn prop for a camp kit, unrelated) |
| 16 | a1_first_storm | BUILT | the storm itself: `storm.js` `FIRST_GH` line 331, `NHEAP_SMALL` line 70 (8 heaps, about 35 units, no hulk); the deck record's text and effects are not read |
| 17 | a1_L3_storm | BUILT | as L3 |
| 18 | a1_hoard_first | PAPER | no Hoard in any top-level js or html |
| 19 | a1_hoard_stamp | PAPER | same |
| 20 | a1_hoard_take | PAPER | same |

First 20 events: BUILT 4 (8, 9, 16, 17), NOT WIRED 1 (13), PAPER 15.

## How a page would use it (when it is wired; not done here)

1. `const deck = S.loadDeck(eventsJson)`; show `deck.warnings` to the builder.
2. `let story = S.createStory(deck, { seed })` on a new game; `S.restoreStory(deck, saved.story)` on load, inside a try (a refused save should fall back to a new story and say so, not crash).
3. At the points the page already has (dawn, dusk, night, arrival at a place), build the state from the game's own records and call `story.due(state)`.
4. For each item, when the thing visibly happens on the map, call `story.fire(id, 'what happened', state)`. Show `result.panel` as a paper panel. If `result.effects` is not empty, apply it through the custody ledger, the ledger and the stock functions, then `story.markApplied(result.entry.n, 'event', 'which ledger entry', day)`. If `result.choices` is not empty, show them and call `story.choose(...)`, then apply the choice effects the same way.
5. Save `story.snapshot()` with the page save. Never save the engine's private state any other way.
