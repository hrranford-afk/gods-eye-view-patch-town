// Locked test: one small market story (clear the shore, climb the ladder, a storm day, a sale, a second sale), logged step by step,
// then the same story with a save and restore after every single step, and a restart from every saved step. Do not edit to make a broken version pass.
// Pure: no files, no network, no timers, no built-in random.
const M = require('../market.js');
process.on('uncaughtException', (e) => { console.error('FAIL: the test crashed: ' + (e && e.message)); process.exit(1); });
function check(ok, why) { if (!ok) { console.error('FAIL: ' + why); process.exit(1); } }
const J = (o) => JSON.stringify(o);

const WS = {
  receive: { shoreCleared: true, unitsOnDock: true }, sort: { robotHoldsUnit: true, sortingSpaceClear: true },
  clean: { robotHoldsUnit: true, washWaterRunning: true, gradeRead: true }, refine: { robotAtRack: true, rackStationary: true, rackLoadEmpty: true },
  build: { placedInBuild: true, buildSiteClear: true }, arrive: { boatAtDock: true }, load: { loadedOntoBoat: true }, depart: { boatDeparted: true }, abort: { unloadedFromBoat: true }
};
Object.values(WS).forEach(Object.freeze); Object.freeze(WS);

// the story: each step is [name, function(ledger) -> result]
const STEPS = [];
let n = 0;
const step = (name, f) => STEPS.push([n++ + ' ' + name, f]);
const op = (k) => 'trace-' + k;
step('clear the shore: eight raw units', (m) => m.receive({ op: op(0), cause: 'the shore is cleared', witness: WS.receive, units: [
  { id: 'pl1', kind: 'planks', kg: 5 }, { id: 'pl2', kind: 'planks', kg: 4 }, { id: 'pl3', kind: 'planks', kg: 6 }, { id: 'ro1', kind: 'rope', kg: 2 },
  { id: 'gl1', kind: 'glass', kg: 3 }, { id: 'gl2', kind: 'glass', kg: 2 }, { id: 'me1', kind: 'metal', kg: 3 }, { id: 'me2', kind: 'metal', kg: 4 }] }));
['pl1', 'pl2', 'pl3', 'ro1', 'gl1', 'me1', 'me2'].forEach((id, i) => step('sort ' + id, (m) => m.sort({ op: op('s' + i), cause: 'sort by kind', unit: id, witness: WS.sort })));
[['pl1', 'good'], ['pl2', 'good'], ['pl3', 'poor'], ['ro1', 'scrap'], ['me1', 'good'], ['me2', 'good']].forEach((x, i) => step('clean ' + x[0] + ' ' + x[1], (m) => m.clean({ op: op('c' + i), cause: 'wash and grade', unit: x[0], grade: x[1], witness: WS.clean })));
step('refine two planks into sawn timber', (m) => m.refine({ op: op('r1'), cause: 'saw the good planks', part: 'sawn_timber', inputs: ['pl1', 'pl2'], out: ['tim1'], waste: ['off1'], witness: WS.refine }));
step('refine two metal into a tin sheet', (m) => m.refine({ op: op('r2'), cause: 'flatten the tin', part: 'tin_sheet', inputs: ['me1', 'me2'], out: ['tin1'], waste: ['off2'], witness: WS.refine }));
step('build the cistern with a raw glass unit', (m) => m.useInBuild({ op: op('b1'), cause: 'cover the hatch', units: ['gl2'], build: 'cistern', witness: WS.build }));
step('day 2: the boat is in a storm and is cancelled', (m) => m.arrive({ op: op('a1'), cause: 'day 2 boat', sale: 'sale-2', day: 2, weather: 'storm' }));
step('day 5: the boat docks in fog', (m) => m.arrive({ op: op('a2'), cause: 'day 5 boat', sale: 'sale-5', day: 5, weather: 'fog', witness: WS.arrive }));
step('offer four units', (m) => m.offer({ op: op('o1'), cause: 'what to sell', sale: 'sale-5', units: ['tim1', 'tin1', 'pl3', 'gl1'] }));
step('load three of them', (m) => m.load({ op: op('l1'), cause: 'carry aboard', sale: 'sale-5', units: ['tim1', 'tin1', 'pl3'], witness: WS.load }));
step('keep the glass', (m) => m.keep({ op: op('k1'), cause: 'changed my mind', sale: 'sale-5', units: ['gl1'] }));
step('the boat departs', (m) => m.depart({ op: op('d1'), cause: 'boat leaves', sale: 'sale-5', weather: 'fog', witness: WS.depart }));
step('day 8: the boat docks and is abandoned', (m) => m.arrive({ op: op('a3'), cause: 'day 8 boat', sale: 'sale-8', day: 8, weather: 'fair', witness: WS.arrive }));
step('offer the glass', (m) => m.offer({ op: op('o2'), cause: 'sell the glass', sale: 'sale-8', units: ['gl1'] }));
step('abort day 8', (m) => m.abort({ op: op('x1'), cause: 'rain coming', sale: 'sale-8', witness: WS.abort }));
step('day 11: the boat docks and takes the glass', (m) => m.arrive({ op: op('a4'), cause: 'day 11 boat', sale: 'sale-11', day: 11, weather: 'clear', witness: WS.arrive }));
step('offer and load the glass', (m) => { m.offer({ op: op('o3'), cause: 'sell the glass', sale: 'sale-11', units: ['gl1'] }); return m.load({ op: op('l3'), cause: 'carry aboard', sale: 'sale-11', units: ['gl1'], witness: WS.load }); });
step('the second boat departs', (m) => m.depart({ op: op('d3'), cause: 'boat leaves', sale: 'sale-11', weather: 'clear', witness: WS.depart }));

function fresh() { return M.createMarket({ cause: 'trace market' }); }
function expectEnd(m) {
  const t = m.totals();
  const sale5 = m.sale('sale-5'), sale11 = m.sale('sale-11');
  const p = M.PRICE;
  check(sale5.cash === p.part.sawn_timber + p.part.tin_sheet + Math.round(p.sorted.planks * p.poorPct / 100), 'the day 5 boat paid timber + tin sheet + one poor plank: ' + sale5.cash);
  check(sale11.cash === p.sorted.glass, 'the day 11 boat paid one sorted (level 1) glass: ' + sale11.cash);
  check(t.cashPaid === sale5.cash + sale11.cash, 'the total cash is the two sales');
  check(m.sale('sale-2').state === 'cancelled' && m.sale('sale-8').state === 'aborted', 'the storm sale was cancelled and the abandoned one aborted');
  check(M.conservation(m, 'sale-5').offered === 4 && M.conservation(m, 'sale-5').sold === 3 && M.conservation(m, 'sale-5').kept === 1, 'day 5: offered 4 = sold 3 + kept 1');
  check(M.conservation(m, 'sale-8').offered === 1 && M.conservation(m, 'sale-8').kept === 1 && M.conservation(m, 'sale-8').sold === 0, 'day 8: offered 1 = kept 1');
  check(M.conservation(m, 'sale-11').offered === 1 && M.conservation(m, 'sale-11').sold === 1, 'day 11: offered 1 = sold 1');
  check(t.built === 1 && t.consumed === 4 && t.waste === 3, 'one built, four consumed, three waste (one scrap and two offcuts): ' + J(t));
  check(t.stock + t.offered + t.boat + t.sold + t.built + t.consumed + t.waste === t.counts.intake + t.counts.made + t.counts.offcuts, 'every unit is somewhere');
  check(t.work.minutes === 7 * M.WORK.sort.minutes + 6 * M.WORK.clean.minutes + M.RECIPES.sawn_timber.minutes + M.RECIPES.tin_sheet.minutes, 'robot minutes are 7 sorts + 6 cleans + both refines: ' + t.work.minutes);
  check(t.work.energy === 7 * M.WORK.sort.energy + 6 * M.WORK.clean.energy + M.RECIPES.sawn_timber.energy + M.RECIPES.tin_sheet.energy, 'energy is the same sum');
}

// ---------- straight run ----------
const A = fresh();
const results = [];
STEPS.forEach(([name, f], i) => {
  const r = f(A); results.push(J(r));
  M.audit(A);
  check(A.log().every((e, k) => e.n === k + 1), name + ': log is gapless');
});
expectEnd(A);
const snaps = [];
{
  const B = fresh();
  STEPS.forEach(([name, f], i) => { f(B); snaps.push(J(B.snapshot())); });
}
console.log('PASS: the story runs to the end with the books balanced after every step (' + STEPS.length + ' steps)');

// ---------- save and restore after every step ----------
{
  let m = fresh();
  STEPS.forEach(([name, f], i) => {
    const r = f(m);
    check(J(r) === results[i], name + ': a restored ledger must give the same result as the straight run');
    const j = J(m.snapshot());
    check(j === snaps[i], name + ': the books must be identical to the straight run');
    m = M.restoreMarket(JSON.parse(j));
    check(J(m.snapshot()) === j, name + ': restore must give back the same books');
  });
  expectEnd(m);
  console.log('PASS: save and restore after every step gives exactly the same books and results');
}

// ---------- restart from every saved step ----------
{
  for (let cut = 0; cut < STEPS.length; cut++) {
    let m = M.restoreMarket(JSON.parse(snaps[cut]));
    for (let i = cut + 1; i < STEPS.length; i++) STEPS[i][1](m);
    check(J(m.snapshot()) === snaps[STEPS.length - 1], 'restart after step ' + cut + ' must end in the same books');
    // replaying the steps already done is harmless (idempotent) and pays nothing twice
    const before = m.totals().cashPaid;
    for (let i = 0; i <= cut; i++) { const r = STEPS[i][1](m); check(r.replayed === true, 'replaying step ' + i + ' must be a replay'); }
    check(m.totals().cashPaid === before && J(m.snapshot()) === snaps[STEPS.length - 1], 'replaying finished steps changes nothing and pays nothing twice (cut ' + cut + ')');
  }
  console.log('PASS: a restart from every one of the ' + STEPS.length + ' saved steps ends in the same books, and replaying finished steps pays nothing twice');
}
console.log('ALL TRACE TESTS PASSED');
