# L9 GLASS: bottles sorted by colour, crushed, laid as road

Owner idea (6 Dec): glass roads from sorted bottle colours. A robot sorts one bottle at a time, crushes a colour bin,
and lays a road panel from the crushed glass (cullet). Every gram is counted. Plain node, no browser.

## Files you make
1. `glass/sort_model.js`
2. `glass/package.json` with `{ "type": "commonjs" }`
3. `glass/tests/test_glass.js` (your own tests, at least 40 checks, last line `ALL PASS (N checks)`)

## Numbers (export them)
4. `COLOURS = ['clear', 'green', 'brown', 'blue']`
5. `PANEL_KG = { clear: 6, green: 4, brown: 4, blue: 1 }` : one road panel needs this much cullet of EACH colour (15 kg).
6. `CULLET_SHARE = 0.97` : crushing gives 97% cullet; the other 3% is fines (dust, kept and counted, not used).

## Functions (a refusal is `{ ok: false, why }` and changes NOTHING)
7. `create({ bottles })` : `bottles` is a list of `{ id, colour, mass_kg }`. id a non-empty string, no repeats;
   colour one of COLOURS; mass_kg a number above 0 and at most 2. Returns `{ ok: true, yard }` or `{ ok: false, why }`.
   All bottles start on the heap. The yard is a plain object (a JSON copy must work the same). Keep your own copy of the input.
8. `sort(yard, id)` : the robot moves ONE bottle from the heap into the bin of its own colour. Refused if the id is not on the heap.
9. `crush(yard, colour)` : crushes every bottle in that colour's bin. For each bottle: cullet[colour] += 0.97 x mass, fines += 0.03 x mass.
   The bottles leave the bin and are listed as crushed. Refused if the colour is unknown or the bin is empty.
10. `lay(yard, panelId)` : lays one road panel. Needs cullet of at least PANEL_KG for EVERY colour. Takes exactly PANEL_KG of each.
    Refused if any colour is short (say which), or panelId is empty or already used. Never uses part of the glass on a refusal.
11. `heap(yard)` ids on the heap (in the input order). `bins(yard)` returns `{ clear: [ids], green: [...], brown: [...], blue: [...] }` (in sort order).
    `crushed(yard)` ids crushed. `cullet(yard)` returns kg per colour. `fines(yard)` kg. `panels(yard)` list of panel ids in order.
12. `mass(yard)` returns `{ heap, bins, cullet, fines, laid, total }` in kg. `laid` = 15 kg x panels. `total` = the sum of the other five.
13. `audit(yard)` returns `{ ok: true }` when: total equals the starting bottle mass (within 1e-9, relative), and every bottle is in
    exactly one place (heap, a bin, or crushed). Otherwise `{ ok: false, why }`.

## Check
`node orders/jobs/L9/check.js` from `games/living-islands`. Done only when it prints `RESULT PASS`.
