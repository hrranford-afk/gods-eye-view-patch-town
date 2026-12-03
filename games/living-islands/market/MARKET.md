# THE PARCEL BOAT MARKET (ledger only)

Standalone. Pure logic. Not wired into any page.
Same style as `../custody`, `../grow`, `../paths`, `../soil`.
All money is in-game pounds. The boat has no brand and no real place.

Files:
- `market.js` the ledger (node and browser)
- `tests/test_market.js`, `tests/test_market_trace.js` locked tests
- `tests/balance.js` the balance simulation
- `mutants.py` the mutant runner
- `package.json` `{"type":"commonjs"}`

Run:
`node tests/test_market.js && node tests/test_market_trace.js && node tests/balance.js && python3 mutants.py`

Every number below is a placeholder. All are marked TUNING in `market.js`.

## The idea

After the shore is cleared, the player can:
- build with the stock,
- sell it to the parcel boat,
- or keep it.

The more you do with it, the more it is worth.
But every step costs robot time, energy, and sometimes waste.
So extra value is earned. It is never free.

## The value ladder

| level | what it is | what the boat pays |
|---|---|---|
| 0 | raw junk | by weight (1 pound a kg), but never as much as the sorted price of its kind: sorting always pays more, for every weight from 1 to 40 kg |
| 1 | sorted by kind | by kind |
| 2 | cleaned and graded: good or poor | by kind, times a grade percent |
| 3 | a refined part | by part |
| (none) | a built thing | NOT sellable. Never stock again. |

Four kinds: planks, rope, glass, metal (the game's own stocks).

## What each step costs (TUNING)

| step | robot minutes | energy | waste |
|---|---|---|---|
| sort (level 0 to 1) | 1 per unit | 1 | none |
| clean (level 1 to 2) | 1 per unit | 1 | a `scrap` grade becomes waste |
| saw timber: 2 good planks to 1 sawn timber | 30 | 3 | 1 unit |
| flatten tin: 2 good metal to 1 tin sheet | 20 | 2 | 1 unit |
| cut glass pane: 2 good glass to 1 pane | 25 | 3 | 1 unit |
| coil rope: 2 good rope to 1 coiled rope | 15 | 1 | 1 unit |

The first two refining rows copy the real build cards
(`buildpack/cards/crane_quay.json`: `saw_timber`, `flatten_tin`).
The glass and rope rows have no card yet. They are placeholders in the same shape.
The units rule from `buildpack/buildcard.js` holds:
units in = units out + waste.
Only GOOD units can be refined. Poor units can only be sold at level 2.

## Prices (whole pounds, TUNING)

| | planks | rope | glass | metal |
|---|---|---|---|---|
| level 0, per kg | 1 | 1 | 1 | 1 |
| level 1, sorted | 12 | 8 | 9 | 10 |
| level 2 good (220 percent of sorted) | 26 | 18 | 20 | 22 |
| level 2 poor (150 percent of sorted) | 18 | 12 | 14 | 15 |
| level 3 part | sawn timber 380 | coiled rope 190 | glass pane 250 | tin sheet 280 |

Scrap and offcuts are waste. Waste is worth nothing.

## The schedule (TUNING)

| rule | value |
|---|---|
| first boat | game day 2 |
| then every | 3 days (2, 5, 8, 11 ...) |
| most units aboard | 24 |
| one boat per boat day | yes |
| days must come in order | yes |
| weather that cancels the boat | storm only |

Weather is an explicit input.
Words: storm, fog, rain, showers, overcast, fair, clear, goldenhour.
(These are the keys of `WEATHER_DELAY` in `gift_day.js`.)
The storm layer (`storm.js`) shows no simple "is today a storm day" call.
So the caller says the weather. The ledger does not look it up.

A cancelled boat is written in the log.
Nothing can be offered to it.
The next boat is the next boat day.

## How a sale goes

1. `arrive` the boat comes (or is cancelled by a storm)
2. `offer` name units for this boat. They leave stock.
3. `load` put offered units aboard. Needs a witness.
4. `keep` change of mind: an offered unit goes back to stock.
5. `depart` the boat leaves and the ledger returns the cash. Needs a witness.
6. `abort` the dock is given up. Every unit comes back to stock.

The ledger returns the cash. It never touches the game.
The caller adds `cash` to the game's own ledger (`gift_day.js` `spend` and `START_CASH`).
The ledger keeps only `cashPaid`, a running total of what it has told you.

## The witnesses

A witness is a plain fact that must be exactly `true`.
Missing, unknown, `false`, `"true"` or `1`: refused.
Extra keys: refused. The ledger never changes a witness it is given.

| call | witness keys |
|---|---|
| `receive` | shoreCleared, unitsOnDock |
| `sort` | robotHoldsUnit, sortingSpaceClear |
| `clean` | robotHoldsUnit, washWaterRunning, gradeRead |
| `refine` | robotAtRack, rackStationary, rackLoadEmpty |
| `useInBuild` | placedInBuild, buildSiteClear |
| `arrive` (not a storm) | boatAtDock |
| `load` | **loadedOntoBoat** |
| `depart` | **boatDeparted** |
| `abort` | unloadedFromBoat |

`offer`, `keep` have no witness. They are only a decision.

## The rules that never break

- Units are individual. Each has an id, a kind, a level, a grade and a weight.
- Every call needs an `op` id and a plain `cause`.
- Check first, then change. A refused call changes nothing and logs nothing.
- The log is numbered 1, 2, 3 with no gaps.
- Same `op` and same arguments: the first result, marked `replayed`. Nothing is paid twice.
- Same `op` and different arguments: refused.
- Conservation, per sale: **units offered = sold + kept + aboard (+ still waiting)**.
- Conservation, per refine: **units in = parts out + waste**.
- No unit appears or vanishes. Every unit is in exactly one place:
  stock, offered, boat, sold, built, consumed, waste.
- `snapshot()` and `restoreMarket()`: a saved copy is only believed if replaying
  its own log from nothing gives exactly the same books.
  Corrupt data is rejected.

## Why a call is refused (plain words)

| you did | the ledger says |
|---|---|
| gave no cause, or a blank one | a named cause is required |
| a witness is missing, false or odd | witness "x" is missing / is not true / is not known here |
| reused an op with other arguments | op was already used for a different call |
| named a unit that is not there | there is no unit named x |
| used a unit in the wrong place | unit x is built, not stock (or offered, boat, sold ...) |
| sorted a unit twice | already sorted |
| cleaned before sorting | must be sorted first |
| refined a poor or uncleaned unit | must be cleaned and graded good |
| refined the wrong kind | sawn timber is made from planks |
| gave the wrong number of inputs | needs exactly 2 units |
| hid the waste or made too many parts | name 1 new id for the part / the waste |
| asked for a boat on the wrong day | there is no parcel boat on day 3 (the next one is day 5) |
| asked for a boat out of order | a later boat has already come |
| a second boat on the same day | the boat for that day has already come |
| a boat while one is docked | the last boat has not left yet (the player sends it away with `abort`; the workshop page has a button for it, and it is the one clear step when a storm comes after docking) |
| unknown weather | the weather is not known |
| offered to a cancelled or sailed boat | the boat is not at the dock |
| offered more than 24 | the boat holds 24 units |
| left units neither loaded nor kept | offered units are neither loaded nor kept |
| sailed an empty boat | nothing is aboard |
| sailed in a storm | the boat will not sail in a storm |
| sold something built | unit x is built, not stock |
| a change would break the books | refused, it would break the books |
| corrupt saved data | bad snapshot |

## The balance simulation

`node tests/balance.js`

It plays four strategies using the REAL ledger code
and the REAL game numbers from `gift_day.js`:
`BUILD_NEEDS`, `BUILDS` (build prices) and `ROBOT_RATE`.

Pile: 10 raw units of each kind (40 in the mixed pile).
Grades: 70 percent good, 20 percent poor, 10 percent scrap.
One robot does every step in turn: gathering at the game's measured rate, then each ladder step.
Boat waiting days are NOT counted.

### Table 1. Mixed pile, 40 raw units

| strategy | units sold | robot hours | cash | cash per robot hour |
|---|---|---|---|---|
| (a) sell everything raw | 40 | 0.50 | £120 | £238 |
| (b) sort and clean, then sell | 36 | 1.84 | £720 | £392 |
| (c) sort, clean, refine, then sell | 24 | 6.34 | £3,504 | £553 |

### Table 2. Cash per robot hour, one kind at a time

| strategy | planks | rope | glass | metal |
|---|---|---|---|---|
| (a) raw | £312 | £156 | £234 | £252 |
| (b) sorted and cleaned | £472 | £325 | £364 | £407 |
| (c) refined | £613 | £505 | £466 | £614 |
| (c) over (a) | x1.96 | x3.24 | x1.99 | x2.44 |

### Table 3. Cash one raw unit brings

| | planks | rope | glass | metal |
|---|---|---|---|---|
| sold raw | £4 | £2 | £3 | £3 |
| best ladder | £120 | £61 | £80 | £89 |

### Table 4. (d) Build with the stock instead

| build | units | build price | per unit | cash part (20%) | best sale of same units | sale / price | sale / cash part | robot hours of (c) to earn the cash part | same by (a) |
|---|---|---|---|---|---|---|---|---|---|
| jetty | 6 | £18,000 | £3,000 | £3,600 | £603 | 3.4% | 17% | 6.5 h | 15.1 h |
| cottage | 16 | £85,000 | £5,313 | £17,000 | £1,799 | 2.1% | 11% | 30.7 h | 71.4 h |
| cistern | 4 | £6,000 | £1,500 | £1,200 | £388 | 6.5% | 32% | 2.2 h | 5.0 h |
| hide | 4 | £9,000 | £2,250 | £1,800 | £422 | 4.7% | 23% | 3.3 h | 7.6 h |
| kiosk | 13 | £42,000 | £3,231 | £8,400 | £1,389 | 3.3% | 17% | 15.2 h | 35.3 h |

(d) Gathering the stock for a build is quick (the game's robots bring about 78 units an hour).
So (d) is not a cash rate. It is finished buildings: about £295,000 of building per robot hour of gathering.
That is an asset, not cash. Builds also need the 20 percent cash part and time to build, which this does not count.

### The two rules the simulation checks

**RULE 1.** Selling must never beat building, per unit of stock.
For every build, the best sale of the same units is far under the build price.
Tightest case: the cistern. Selling its 4 units after the full ladder
brings 32 percent of even the cash part (6.5 percent of the build price).
PASS for all five builds.

**RULE 2.** Refining must beat selling raw by a margin.
The margin is x1.25 per robot hour. The real result is x1.96 to x3.24 for each kind.
PASS for every kind and for the mixed pile.

Also checked and PASS:
- The ladder pays at every step per robot hour: raw < sorted < refined, for every kind.
- Cash rises at every step.
- Robot time rises at every step.
- Waste rises at every step (0, then 4, then 16 units in the mixed pile).

The placeholder numbers held the rule at the first try. No number was adjusted.

### What this means for play

- Selling is a side income to raise the cash part of a build.
  It is never a better use of stock than building.
- Refined sales bring about £550 per robot hour in the mixed pile.
  The cistern's cash part would take about 2 robot hours.
- Selling raw is the weakest. That is on purpose.

### Honest caveat

**No human has played this.**
All numbers are placeholders.
The simulation is a calculator, not a playtest.

## What is NOT proven

- That the prices feel fair or fun. Nobody has played it.
- That 24 units, 3 days, or day 2 are good numbers.
- That the grade split (70 / 20 / 10) matches real salvage. It is a made-up pattern.
- That the game's robots really reach the measured gather rate on a real shore.
- That refined parts are never needed by a build. Today's builds use raw stock only (`BUILD_NEEDS`).
  If a later build asks for parts, the balance has to be run again.
- That the Easy start changes the result. Checked in the maths only: Easy's cistern is cheaper in stock,
  so the stock-versus-price gap is wider, not narrower.
- Anything about waiting days. The simulation ignores them.
- Anything about the storm layer. Weather is passed in by hand.

## What is NOT built

- No screen. No menu. No page.
- No boat model. No 3D boat. No sound.
- No dock loading animation. No counting animation.
- No wiring into `gift_day.js`, the cash ledger, the menu, the robots or the crews.
- No demand, no price changes day to day, no haggling.
- No random luck. The ledger has no random at all.
- No pricing for built things. They cannot be sold.

## Mutant runner

`python3 mutants.py` copies `market.js` and the tests to a temp folder,
makes one deliberate break at a time, and demands a plain `FAIL:` line.
Result at the end of this work: **188 of 188 caught.**

Checks that only change an error message (not what is accepted)
are not mutated. Examples: the shape guards at the top of the audit.
A few checks were removed from the code because another check always catches the same fault
(a mutant of such a check could never be caught, and the code is shorter without it).

## Test counts

| run | result |
|---|---|
| `tests/test_market.js` | 16 blocks PASS |
| `tests/test_market_trace.js` | 3 blocks PASS (29 steps, restore after every step, restart from every step) |
| `tests/balance.js` | 17 rules PASS |
| `mutants.py` | 188 of 188 caught |
| repo `physical-test` / `gift-day-test` / `custody-bridge-test` | 92 / 115 / 298 (unchanged) |
