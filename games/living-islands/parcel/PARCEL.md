# PARCEL: the catalogue order ledger (gate G1.6 groundwork)

Standalone logic for The Gift: one real order from the catalogue, paid once, carried by the tender, delivered in one labelled crate to the dock, unloaded, carried to the yard bay, opened, and a physical part from it used exactly once. Nothing appears from nowhere and nothing is inferred from time. NOT wired into any page. No existing file was changed.

Three parts, each with its own locked test (`tests/`), plus a trace test that is for this repo only (it is not in the town order).

| Part | File | What it is | Uses |
|---|---|---|---|
| 1 | `prices.js` | the fixed catalogue table and the pure money maths | nothing |
| 2 | `order_ledger.js` | the money ledger and the life of every order, with idempotency | part 1 |
| 3 | `crate.js` | the crate, its contents, the places (tender, dock, yard bay), the parts | parts 1 and 2 |

Run: `node tests/test_prices.js`, `node tests/test_order_ledger.js`, `node tests/test_crate.js`, `node tests/test_parcel_trace.js`, `python3 mutants.py`.

## Contract

1. An order is placed from a fixed catalogue entry, by id, at the displayed price. A price can never be sent in.
2. Money is in-game pounds only. The ledger debits cash and delivery credit exactly once per order. The order id is the idempotency key: placing the same id and entry again (a replay, a page reload, a save and restore) changes nothing and answers `replayed: true`. The same id for a different entry is refused.
3. You cannot order what you cannot afford: the call throws a plain reason ("Not enough delivery credit. You have £0.") and nothing changes. Cash is checked before credit.
4. Items and kits cost delivery credit only. Builds cost 80 percent delivery credit and 20 percent cash (`credit = Math.round(total * 0.8)`, `cash = total - credit`).
5. The order states are `placed`, `in_transit`, `delayed`, `arrived`, `unloaded`, `opened`, and `cancelled`. Only a witness plus the right previous state moves an order on.
6. The tender keeps its schedule: due hour is next morning 07:00 plus the entry's extra hours. Arrival needs the due hour to have come AND the witness `tenderAtDock: true`. Neither alone is enough. No call ever moves an order along by itself.
7. Weather: `delay` (witness `boatCannotLand`) adds the weather's hours, at most `MAX_WEATHER_DELAYS` (2), only at or after the due hour and only for weather that delays. The order stays in transit (state `delayed`) with a visible reason ("The boat could not land in storm weather: 24 hours late."). A tender that still cannot land (witness false) leaves the order in transit.
8. Cancel: allowed only while the order is `placed` (before shipping). It refunds exactly the debit (cash and credit as paid). A second cancel and any cancel after shipping are refused.
9. The crate is ONE physical item (`<order>-crate`, label `Order <id>: <name>`) that comes into being when the tender is loaded (`loadTender`, witness `tenderLoaded`). It lists the ids of its parts (`<order>-p1`, `-p2`, ...). Those parts exist ONLY inside the closed crate: no part item exists, `parts()` and `bay()` hold none of them.
10. Custody follows `custody/custody.js` places: `tender`, then `dock` (witness `tenderAtDock` and `itemSupportedOnDock`), then `yard_bay` (witness `bayClear` and `itemSupportedInBay`).
11. Opening needs the crate in the yard bay and the witness `lidOpen`. Then, in one step, the crate becomes empty and open and its parts become items in the yard bay. Nothing appears before that.
12. A part can be used exactly once (`usePart`, witness `partAtSite` and `partFitted`). The use id is the idempotency key: the same use id for the same part answers `replayed: true`; a second use of a used part under another id is refused; a use id reused for another part is refused.
13. The weekly paper (`paper(hour)`) only LISTS the catalogue with what the ledger allows right now (orderable, why not, arrival hour) and the orders still on their way. It is read-only, returns copies, and offers no way to order, make stock or make money.
14. Failed calls change nothing and log nothing (both logs). Every refusal is a plain `Error` with a plain reason. Logs are numbered 1, 2, 3 with no gaps.
15. Every physical fact (tender loaded, tender at the dock, boat cannot land, crate unloaded, item supported, bay clear, lid open, part at site, part fitted) arrives as an explicit witness. Missing, unknown or non-`true` is refused. There is no tick, update or timer anywhere, and no built-in random.
16. Snapshot and restore at every state give the same money, the same one crate, or the same parts in one place. A restore uses exactly the same rules as live use and rejects corrupt data.

## API

### prices.js
`START_CASH 60000`, `START_CREDIT 940000`, `CREDIT_PERCENT 80`, `CASH_PERCENT 20`, `MAX_WEATHER_DELAYS 2`, `DAY_HOURS 24`, `ARRIVAL_HOUR 7`, `WEEK_HOURS 168`, `WEATHER_DELAY` (copy).
`catalogue()` (17 entries as copies: ten things, two kits, five builds), `entry(id)` (copy or null), `cost(entry)` `{credit, cash}`, `split(total)`, `affordable(funds, entry)` `{ok, why, cost}`, `refund(paid, already?)`, `etaFor(hour, extra)`, `weatherDelay(name)`, `contents(entryId)`, `partIds(orderId, entryId)`, `crateId(orderId)`, `crateLabel(orderId, entryId)`, `clockText(hour)`, `pound(n)`, `isId(s)`, `isWhole(n)`.

### order_ledger.js
`createLedger({cash?, credit?, cause?})`, `restoreLedger(snapshot)`, `audit(ledger)`.
Ledger: `placeOrder({orderId, entryId, hour, cause})`, `cancelOrder({orderId, hour, cause})`, `ship` (`tenderLoaded`), `delay({.., weather})` (`boatCannotLand`), `arrive` (`tenderAtDock`), `unload` (`crateUnloaded`), `open` (`crateOpen`), each `({orderId, hour, witness, cause})`.
Views (copies): `money()`, `order(id)`, `orders()`, `inTransit(id)`, `statusText(id)`, `paper(hour)`, `log()`, `snapshot()`.
The log is the source of truth. Money and orders are derived from it, and restore replays it with the same checks.

### crate.js
`createYard(opts)`, `restoreYard(snapshot)`, `audit(yard)`. A yard owns one ledger and the physical state.
Yard: `placeOrder`, `cancelOrder`, `delay` (straight to the ledger), `loadTender`, `arrive`, `unloadCrate`, `carryToYard`, `openCrate`, `usePart`.
Views (copies): `money`, `order`, `orders`, `inTransit`, `statusText`, `paper`, `crate(id)`, `crates()`, `part(id)`, `parts()`, `where(id)`, `bay()`, `log()` (the yard log), `moneyLog()` (the ledger log), `snapshot()`.
`where(id)` answers a crate's place, `crate:<crate id>` for a part still inside its closed crate, a part's place (`yard_bay` or `used`) once it exists, else null.

## Numbers copied from the game (do not change)

Copied from `games/living-islands/gift_day.js` at `origin/citylab/cloud-islands`; each is marked in `prices.js` and hard-coded in `tests/test_prices.js` (the tests do NOT read `gift_day.js`).

| Constant | Value | Game name |
|---|---|---|
| starting cash and credit | 60000 and 940000 | `START_CASH`, `START_CREDIT` |
| catalogue and kit prices and extra hours | table in `prices.js` | `CATALOGUE`, `KITS` |
| build totals | 18000, 85000, 6000, 9000, 42000 | `BUILDS[].total` |
| build split | 80 percent credit, 20 percent cash | `BUILDS` map |
| weather delay hours | storm 24, fog 5, rain 3, showers 1, others 0 | `WEATHER_DELAY` |
| most delays | 2 | `MAX_WEATHER_DELAYS` |
| arrival | next morning 07:00 plus extra | `etaFor` |

Ours (not game numbers): `WEEK_HOURS 168`, the crate contents per entry (`CONTENTS`, from the game's "use" lines), the extra hours of a build (0 for "tomorrow morning", 24 for "the morning after next", read from `BUILDS[].hours`).

**A later check must compare these with the game.** It was run once by hand against `gift_day.js` when this was written (`CORE` from `globalThis.LI_GIFT.core`: starting funds, every catalogue, kit and build price, split and extra, `WEATHER_DELAY`, `etaFor` on ten inputs, the delay maximum by running `resolveDelivery`, and `placeOrder` money): zero differences. That script is not in the repo.

## Proven (by the locked tests and the mutants)

- Exact constants, table, split, cost, affordability boundary for every entry, refund, eta and weather numbers (test_prices).
- One debit per order for every catalogue entry, across replays, saves and restores and a cancelled replay; exact refund; refusals of every wrong state, witness, hour and id; the due hour and two-delay maximum; the visible reason; the weekly paper agrees with what `placeOrder` would accept across 15 fundings; 150 random runs where money always equals the opening funds minus the cost of the orders not cancelled (test_order_ledger).
- One crate per shipped order and none before; parts only after the lid witness; exact place of every item at each step; nothing early; each part used once; replay of a use is idempotent; restore at every state and the same ending after a restore; every listed kind of corrupt snapshot rejected; 120 random runs (test_crate).
- `python3 mutants.py`: 165 broken versions, each caught by its own part's locked test alone.

## NOT proven

- That the page will drive these calls. The module is not wired in. The witnesses are the contract; real scene instrumentation must produce them (the physical contract section 2: a timer may pace an animation but never prove contact).
- The game numbers stay equal to `gift_day.js`. A later check must compare them (see above); nothing here stops the game drifting.
- Physical truth of a witness. The ledger believes a `true`; it cannot tell a measured fact from a guess.
- Real time. Hours are arguments. Nothing proves the clock the page uses matches the schedule, or that weather names match the game's weather states at the landing.
- Parts of one order that are not interchangeable (the crate contents list is our own wording; the game has no per-part table yet), and anything between orders (stock totals, `stockCounts`, the build sites). Using a part does not connect to `custody.js` jobs or builds.
- Two yards, two tabs or two devices sharing one save. Idempotency is by id inside one snapshot only.
- Part of an order lost, damaged or returned (`a1_kind_parcel_returned`). Cancelling after shipping is only refused.
- Save size, ordering limits (the game keeps 40 orders), and the order text shown to the player.
