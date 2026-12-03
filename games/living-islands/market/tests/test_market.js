// Locked test for the parcel boat market ledger (market.js). Do not edit to make a broken version pass.
// Pure: no files, no network, no timers, no built-in random.
const M = require('../market.js');
process.on('uncaughtException', (e) => { console.error('FAIL: the test crashed: ' + (e && e.message)); process.exit(1); });
function check(ok, why) { if (!ok) { console.error('FAIL: ' + why); process.exit(1); } }
const J = (o) => JSON.stringify(o);
let passes = 0;
function pass(msg) { passes++; console.log('PASS: ' + msg); }
// a call must be refused with a reason matching `re`, and must change nothing (the whole snapshot stays identical)
function refuses(m, fn, re, why) {
  const before = J(m.snapshot());
  let err = null;
  try { fn(); } catch (e) { err = e; }
  check(err !== null, why + ' (it was accepted)');
  check(re.test(err.message), why + ' (wrong reason: ' + err.message + ')');
  check(J(m.snapshot()) === before, why + ' (a refused call changed the books)');
}
function throws(fn) { try { fn(); } catch (e) { return true; } return false; }

check(M && ['createMarket', 'restoreMarket', 'audit', 'conservation', 'price', 'isBoatDay', 'nextBoatDay', 'checkWitness'].every((k) => typeof M[k] === 'function'), 'createMarket, restoreMarket, audit, conservation, price, isBoatDay, nextBoatDay and checkWitness must be exported');
check(M.STOCK_KINDS.join() === 'planks,rope,glass,metal', 'the four stock kinds must be planks, rope, glass, metal');
check(M.SCHEDULE && M.PRICE && M.RECIPES && M.WORK, 'SCHEDULE, PRICE, RECIPES and WORK tables must be exported');

// ---------- witnesses (frozen: the ledger must never write to a witness it is given) ----------
const WS = {
  receive: { shoreCleared: true, unitsOnDock: true }, sort: { robotHoldsUnit: true, sortingSpaceClear: true },
  clean: { robotHoldsUnit: true, washWaterRunning: true, gradeRead: true }, refine: { robotAtRack: true, rackStationary: true, rackLoadEmpty: true },
  build: { placedInBuild: true, buildSiteClear: true }, arrive: { boatAtDock: true }, load: { loadedOntoBoat: true }, depart: { boatDeparted: true }, abort: { unloadedFromBoat: true }
};
Object.values(WS).forEach(Object.freeze); Object.freeze(WS);
let opn = 0;
const op = () => 'o' + (++opn);
const C = (extra) => Object.assign({ op: op(), cause: 'test' }, extra || {});
function raw(id, kind, kg) { return { id, kind, kg }; }
function fresh() { return M.createMarket({ cause: 'test market' }); }
function rec(m, list) { return m.receive(C({ units: list, witness: WS.receive })); }
function ladder(m, id, grade) {   // raw unit -> sorted -> cleaned with the grade
  m.sort(C({ unit: id, witness: WS.sort }));
  return m.clean(C({ unit: id, grade: grade || 'good', witness: WS.clean }));
}
function dock(m, sale, day, weather) { return m.arrive(C({ sale, day, weather: weather || 'fair', witness: WS.arrive })); }

// ---------- 1. witnesses are exact ----------
{
  const m = fresh();
  const bad = [undefined, null, {}, [], 'yes', 7, { shoreCleared: true }, { unitsOnDock: true }, { shoreCleared: false, unitsOnDock: true }, { shoreCleared: true, unitsOnDock: 1 }, { shoreCleared: true, unitsOnDock: 'true' }, { shoreCleared: true, unitsOnDock: true, extra: true }];
  for (const w of bad) refuses(m, () => m.receive(C({ units: [raw('a', 'planks', 4)], witness: w })), /witness/, 'receive needs both exact witnesses, refused ' + J(w));
  const w = Object.assign({}, WS.receive); Object.freeze(w);
  rec(m, [raw('a', 'planks', 4)]);
  m.sort(C({ unit: 'a', witness: WS.sort })); m.clean(C({ unit: 'a', grade: 'good', witness: WS.clean }));
  check(J(WS.receive) === J({ shoreCleared: true, unitsOnDock: true }), 'the ledger must not modify a witness');
  pass('witnesses must be present, exactly true and known; refused calls change nothing; a witness is never modified');
}
{
  const m = fresh();
  rec(m, [raw('a', 'planks', 4), raw('b', 'planks', 4)]);
  for (const k of Object.keys(WS.sort)) refuses(m, () => m.sort(C({ unit: 'a', witness: Object.assign({}, WS.sort, { [k]: false }) })), /witness/, 'sort refused without ' + k);
  for (const k of Object.keys(WS.sort)) { const w = Object.assign({}, WS.sort); delete w[k]; refuses(m, () => m.sort(C({ unit: 'a', witness: w })), /witness/, 'sort refused when ' + k + ' is missing'); }
  m.sort(C({ unit: 'a', witness: WS.sort })); m.sort(C({ unit: 'b', witness: WS.sort }));
  for (const k of Object.keys(WS.clean)) refuses(m, () => m.clean(C({ unit: 'a', grade: 'good', witness: Object.assign({}, WS.clean, { [k]: 'true' }) })), /witness/, 'clean refused when ' + k + ' is not true');
  pass('sort and clean refuse every missing or non-true witness key one by one');
}

// ---------- 2. the ladder: every step costs time and energy, scrap is waste ----------
{
  const m = fresh();
  rec(m, [raw('p1', 'planks', 4), raw('p2', 'planks', 5), raw('r1', 'rope', 2), raw('g1', 'glass', 3), raw('m1', 'metal', 3)]);
  check(m.totals().work.minutes === 0 && m.totals().work.energy === 0, 'no work has been done yet');
  const s = m.sort(C({ unit: 'p1', witness: WS.sort }));
  check(s.cost.minutes === M.WORK.sort.minutes && s.cost.energy === M.WORK.sort.energy && m.unit('p1').level === 1 && m.unit('p1').grade === 'sorted', 'sorting costs the table minutes and energy and makes level 1');
  check(m.totals().work.minutes === M.WORK.sort.minutes && m.totals().work.energy === M.WORK.sort.energy, 'the work meter shows one sort');
  refuses(m, () => m.sort(C({ unit: 'p1', witness: WS.sort })), /already sorted/, 'a unit cannot be sorted twice');
  refuses(m, () => m.clean(C({ unit: 'p2', grade: 'good', witness: WS.clean })), /sorted first/, 'a raw unit cannot be cleaned before it is sorted');
  refuses(m, () => m.clean(C({ unit: 'p1', grade: 'shiny', witness: WS.clean })), /good, poor or scrap/, 'an unknown grade is refused');
  refuses(m, () => m.sort(C({ unit: 'nope', witness: WS.sort })), /no unit/, 'an unknown unit is refused');
  const c = m.clean(C({ unit: 'p1', grade: 'good', witness: WS.clean }));
  check(c.cost.minutes === M.WORK.clean.minutes && m.unit('p1').level === 2 && m.unit('p1').grade === 'good', 'cleaning a good unit makes level 2 good');
  m.sort(C({ unit: 'p2', witness: WS.sort })); m.clean(C({ unit: 'p2', grade: 'poor', witness: WS.clean }));
  check(m.unit('p2').level === 2 && m.unit('p2').grade === 'poor' && m.unit('p2').status === 'stock', 'a poor unit is still stock at level 2');
  m.sort(C({ unit: 'r1', witness: WS.sort })); m.clean(C({ unit: 'r1', grade: 'scrap', witness: WS.clean }));
  check(m.unit('r1').status === 'waste' && m.unit('r1').grade === 'scrap', 'scrap leaves the ladder as waste');
  const t = m.totals();
  check(t.waste === 1 && t.stock === 4, 'one waste unit, four stock units');
  check(t.work.minutes === 3 * M.WORK.sort.minutes + 3 * M.WORK.clean.minutes && t.work.energy === 3 * M.WORK.sort.energy + 3 * M.WORK.clean.energy, 'the meter is exactly three sorts and three cleans');
  refuses(m, () => m.sort(C({ unit: 'r1', witness: WS.sort })), /waste/, 'waste cannot be worked again');
  pass('each ladder step costs the table robot time and energy; scrap becomes waste; steps cannot be skipped or repeated');
}

// ---------- 3. refining: units in = units out + waste, real recipes ----------
{
  check(M.RECIPES.sawn_timber.minutes === 30 && M.RECIPES.sawn_timber.energy === 3 && M.RECIPES.sawn_timber.inputs === 2 && M.RECIPES.sawn_timber.outputs === 1 && M.RECIPES.sawn_timber.waste === 1, 'sawn_timber copies the real card (2 planks, 1 timber, 1 waste, 30 min, energy 3)');
  check(M.RECIPES.tin_sheet.minutes === 20 && M.RECIPES.tin_sheet.energy === 2 && M.RECIPES.tin_sheet.from === 'metal', 'tin_sheet copies the real card (20 min, energy 2)');
  for (const k of M.PART_IDS) { const r = M.RECIPES[k]; check(r.inputs === r.outputs + r.waste, k + ': units in must equal units out plus waste'); check(r.minutes >= 1 && r.energy > 0, k + ' costs time and energy'); }
  const m = fresh();
  rec(m, [raw('p1', 'planks', 4), raw('p2', 'planks', 4), raw('p3', 'planks', 4), raw('m1', 'metal', 3), raw('m2', 'metal', 3)]);
  ladder(m, 'p1', 'good'); ladder(m, 'p2', 'good'); ladder(m, 'p3', 'poor'); ladder(m, 'm1', 'good'); ladder(m, 'm2', 'good');
  const w0 = m.totals().work;
  refuses(m, () => m.refine(C({ part: 'sawn_timber', inputs: ['p1', 'p3'], out: ['t1'], waste: ['w1'], witness: WS.refine })), /good/, 'a poor unit cannot be refined');
  refuses(m, () => m.refine(C({ part: 'sawn_timber', inputs: ['p1', 'm1'], out: ['t1'], waste: ['w1'], witness: WS.refine })), /made from planks/, 'wrong kind refused');
  refuses(m, () => m.refine(C({ part: 'sawn_timber', inputs: ['p1'], out: ['t1'], waste: ['w1'], witness: WS.refine })), /exactly 2/, 'wrong number of inputs refused');
  refuses(m, () => m.refine(C({ part: 'sawn_timber', inputs: ['p1', 'p1'], out: ['t1'], waste: ['w1'], witness: WS.refine })), /twice/, 'the same unit twice refused');
  refuses(m, () => m.refine(C({ part: 'sawn_timber', inputs: ['p1', 'p2'], out: ['t1', 't2'], waste: ['w1'], witness: WS.refine })), /name 1 new id/, 'making two parts from two units is refused (no unit from nothing)');
  refuses(m, () => m.refine(C({ part: 'sawn_timber', inputs: ['p1', 'p2'], out: ['t1'], waste: [], witness: WS.refine })), /waste/, 'hiding the waste is refused');
  refuses(m, () => m.refine(C({ part: 'sawn_timber', inputs: ['p1', 'p2'], out: ['p3'], waste: ['w1'], witness: WS.refine })), /already exists/, 'a new id that already exists is refused');
  refuses(m, () => m.refine(C({ part: 'sawn_timber', inputs: ['p1', 'p2'], out: ['t1'], waste: ['t1'], witness: WS.refine })), /differ/, 'the part and its waste need different ids');
  refuses(m, () => m.refine(C({ part: 'plank_gold', inputs: ['p1', 'p2'], out: ['t1'], waste: ['w1'], witness: WS.refine })), /no recipe/, 'an unknown recipe is refused');
  for (const k of Object.keys(WS.refine)) refuses(m, () => m.refine(C({ part: 'sawn_timber', inputs: ['p1', 'p2'], out: ['t1'], waste: ['w1'], witness: Object.assign({}, WS.refine, { [k]: false }) })), /witness/, 'refine refused without ' + k);
  check(J(m.totals().work) === J(w0), 'refused refines cost nothing');
  const before = m.totals();
  const r = m.refine(C({ part: 'sawn_timber', inputs: ['p1', 'p2'], out: ['t1'], waste: ['w1'], witness: WS.refine }));
  const t = m.totals();
  check(r.cost.minutes === 30 && r.cost.energy === 3 && t.work.minutes === before.work.minutes + 30 && t.work.energy === before.work.energy + 3, 'refining adds the recipe minutes and energy to the meter');
  check(m.unit('p1').status === 'consumed' && m.unit('p2').status === 'consumed', 'the inputs are used up');
  check(m.unit('t1').level === 3 && m.unit('t1').kind === 'sawn_timber' && m.unit('t1').status === 'stock' && m.unit('t1').src === 'refine', 'the part is a level 3 stock unit');
  check(m.unit('w1').status === 'waste' && m.unit('w1').grade === 'offcut', 'the waste is a real waste unit');
  check(m.unit('t1').kg + m.unit('w1').kg === 8 && m.unit('w1').kg >= 1, 'the weight of the two inputs is all accounted for (part plus waste)');
  check(t.consumed === before.consumed + 2 && t.waste === before.waste + 1 && t.stock === before.stock - 2 + 1, 'two units in, one part and one waste out');
  check(t.counts.intake + t.counts.made + t.counts.offcuts === t.stock + t.offered + t.boat + t.sold + t.built + t.consumed + t.waste, 'every unit ever made is somewhere');
  refuses(m, () => m.sort(C({ unit: 't1', witness: WS.sort })), /already sorted/, 'a part cannot be sorted');
  refuses(m, () => m.clean(C({ unit: 't1', grade: 'good', witness: WS.clean })), /sorted first/, 'a part cannot be cleaned');
  M.audit(m);
  pass('refining follows the real recipes, uses up its inputs, names its waste, charges time and energy, and every unit is accounted for');
}

// ---------- 4. prices: the ladder is earned ----------
{
  const m = fresh();
  rec(m, [raw('a', 'planks', 4), raw('b', 'planks', 8), raw('c', 'planks', 4), raw('d', 'planks', 4)]);
  check(m.quote(['a']) === 4 * M.PRICE.perKgRaw && m.quote(['b']) === 8 * M.PRICE.perKgRaw, 'level 0 is paid by weight');
  m.sort(C({ unit: 'a', witness: WS.sort })); m.sort(C({ unit: 'b', witness: WS.sort })); m.sort(C({ unit: 'c', witness: WS.sort })); m.sort(C({ unit: 'd', witness: WS.sort }));
  check(m.quote(['a']) === M.PRICE.sorted.planks && m.quote(['b']) === M.PRICE.sorted.planks, 'level 1 is paid by kind, not by weight');
  m.clean(C({ unit: 'a', grade: 'good', witness: WS.clean })); m.clean(C({ unit: 'b', grade: 'poor', witness: WS.clean })); m.clean(C({ unit: 'c', grade: 'scrap', witness: WS.clean }));
  const good = Math.round(M.PRICE.sorted.planks * M.PRICE.goodPct / 100), poor = Math.round(M.PRICE.sorted.planks * M.PRICE.poorPct / 100);
  check(m.quote(['a']) === good && m.quote(['b']) === poor && m.quote(['c']) === 0, 'level 2 good and poor are a percent of the sorted price; scrap is worth nothing');
  check(good > poor && poor > M.PRICE.sorted.planks, 'good beats poor beats merely sorted');
  for (const k of M.STOCK_KINDS) check(M.PRICE.sorted[k] > 4 * M.PRICE.perKgRaw / 4 * 0 + 0 && Number.isInteger(M.PRICE.sorted[k]), k + ' has a whole-pound sorted price');
  for (const k of M.PART_IDS) {
    const r = M.RECIPES[k], inGood = Math.round(M.PRICE.sorted[r.from] * M.PRICE.goodPct / 100) * r.inputs;
    check(Number.isInteger(M.PRICE.part[k]) && M.PRICE.part[k] > inGood, k + ': a part sells for more than the good units that went into it');
  }
  check(M.price({ status: 'waste', grade: 'offcut', level: 2, kind: 'planks', kg: 3 }) === 0, 'waste is worth nothing');
  check(throws(() => M.price(null)), 'price of nothing is refused');
  pass('prices climb with every step and are whole pounds; scrap and waste are worth nothing; a part beats its inputs');
}

// ---------- 5. the schedule and the weather ----------
{
  const S = M.SCHEDULE;
  check(S.firstDay === 2 && S.every === 3, 'the placeholder schedule is day 2, then every 3 days');
  const days = []; for (let d = -2; d <= 20; d++) if (M.isBoatDay(d)) days.push(d);
  check(J(days) === J([2, 5, 8, 11, 14, 17, 20]), 'boat days are 2, 5, 8, 11, 14, 17, 20: ' + J(days));
  check(!M.isBoatDay(1.5) && !M.isBoatDay('2') && !M.isBoatDay(null) && !M.isBoatDay(0), 'odd days are not boat days');
  check(M.nextBoatDay(0) === 2 && M.nextBoatDay(2) === 2 && M.nextBoatDay(3) === 5 && M.nextBoatDay(5) === 5 && M.nextBoatDay(6) === 8, 'nextBoatDay finds the next boat on or after a day');
  const m = fresh();
  refuses(m, () => dock(m, 's1', 3), /no parcel boat on day 3/, 'no boat on an off day');
  refuses(m, () => dock(m, 's1', 2.5), /arrive: the day must be a whole number/, 'a fractional day is refused');
  refuses(m, () => dock(m, 's1', 2, 'tornado'), /not known/, 'an unknown weather is refused');
  refuses(m, () => m.arrive(C({ sale: 's1', day: 2, weather: 'fair' })), /witness/, 'a boat that docks needs the boatAtDock witness');
  refuses(m, () => m.arrive(C({ sale: 's1', day: 2, weather: 'fair', witness: { boatAtDock: false } })), /witness/, 'a false boatAtDock witness is refused');
  for (const w of ['fog', 'rain', 'showers', 'overcast', 'fair', 'clear', 'goldenhour']) {
    const x = fresh(); const r = dock(x, 's1', 2, w);
    check(r.state === 'docked', 'the boat docks in ' + w);
  }
  const r = m.arrive(C({ sale: 's1', day: 2, weather: 'storm' }));
  check(r.state === 'cancelled' && m.sale('s1').state === 'cancelled', 'a storm cancels the boat');
  check(m.log().length === 1 && m.log()[0].type === 'arrive' && m.log()[0].state === 'cancelled', 'a cancelled boat is written in the log');
  refuses(m, () => dock(m, 's2', 2), /already come/, 'the cancelled boat of day 2 cannot be tried again');
  refuses(m, () => m.offer(C({ sale: 's1', units: ['x'] })), /not at the dock/, 'nothing can be offered to a cancelled boat');
  dock(m, 's2', 5);
  refuses(m, () => dock(m, 's3', 8), /not left/, 'a second boat cannot dock while the first is at the dock');
  refuses(m, () => dock(m, 's2', 8), /already exists/, 'a sale id cannot be reused');
  M.audit(m);
  pass('the boat comes on day 2, 5, 8 ...; a storm cancels it (logged); a boat needs the dock witness; no second boat on a day');
}

// ---------- 6. selling: offer, load, keep, depart ----------
function stocked() {
  const m = fresh();
  rec(m, [raw('p1', 'planks', 4), raw('p2', 'planks', 4), raw('r1', 'rope', 2), raw('g1', 'glass', 3), raw('m1', 'metal', 3), raw('m2', 'metal', 4)]);
  return m;
}
{
  const m = stocked();
  dock(m, 's1', 2);
  const o = m.offer(C({ sale: 's1', units: ['p1', 'p2', 'r1', 'g1'] }));
  check(o.offered === 4 && m.unit('p1').status === 'offered', 'offered units leave stock');
  refuses(m, () => m.offer(C({ sale: 's1', units: ['p1'] })), /is offered, not stock/, 'a unit cannot be offered twice');
  refuses(m, () => m.offer(C({ sale: 's1', units: ['m1', 'nope'] })), /no unit/, 'one bad unit in a list refuses the whole list');
  check(m.unit('m1').status === 'stock', 'the good unit in a refused list was not touched');
  refuses(m, () => m.offer(C({ sale: 's1', units: ['m1', 'm1'] })), /twice/, 'a unit listed twice is refused');
  refuses(m, () => m.offer(C({ sale: 's1', units: [] })), /list of 1/, 'an empty offer is refused');
  refuses(m, () => m.offer(C({ sale: 'zz', units: ['m1'] })), /no sale named/, 'an unknown sale is refused');
  // load witness
  for (const w of [undefined, {}, { loadedOntoBoat: false }, { loadedOntoBoat: 'true' }, { loadedOntoBoat: 1 }, { loadedOntoBoat: true, boatDeparted: true }, { boatDeparted: true }, null]) refuses(m, () => m.load(C({ sale: 's1', units: ['p1'], witness: w })), /witness/, 'load needs exactly the loadedOntoBoat witness, refused ' + J(w));
  refuses(m, () => m.load(C({ sale: 's1', units: ['m1'], witness: WS.load })), /is stock, not offered/, 'only offered units can be loaded');
  const l = m.load(C({ sale: 's1', units: ['p1', 'p2', 'r1'], witness: WS.load }));
  check(l.loaded === 3 && l.aboard === 3 && m.unit('p1').status === 'boat', 'loaded units are on the boat');
  m.keep(C({ sale: 's1', units: ['g1'] }));
  check(m.unit('g1').status === 'stock' && m.unit('g1').sale === null, 'a kept unit goes back to stock');
  refuses(m, () => m.keep(C({ sale: 's1', units: ['p1'] })), /is boat, not offered/, 'a unit already aboard cannot be kept (abort the sale instead)');
  refuses(m, () => m.offer(C({ sale: 's1', units: ['g1'] })), /already offered to this boat/, 'a kept unit is not offered again to the same boat');
  const cv = M.conservation(m, 's1');
  check(cv.offered === 4 && cv.aboard === 3 && cv.kept === 1 && cv.sold === 0 && cv.waiting === 0, 'offered 4 = aboard 3 + kept 1: ' + J(cv));
  // departing
  for (const w of [undefined, {}, { boatDeparted: false }, { boatDeparted: 'true' }, { boatDeparted: true, loadedOntoBoat: true }, { loadedOntoBoat: true }, null]) refuses(m, () => m.depart(C({ sale: 's1', weather: 'fair', witness: w })), /witness/, 'depart needs exactly the boatDeparted witness, refused ' + J(w));
  refuses(m, () => m.depart(C({ sale: 's1', weather: 'storm', witness: WS.depart })), /will not sail/, 'the boat will not sail in a storm');
  refuses(m, () => m.depart(C({ sale: 's1', weather: 'hurricane', witness: WS.depart })), /not known/, 'an unknown weather at departure is refused');
  const d = m.depart(C({ sale: 's1', weather: 'rain', witness: WS.depart }));
  const want = m.unit('p1').kg * M.PRICE.perKgRaw + m.unit('p2').kg * M.PRICE.perKgRaw + m.unit('r1').kg * M.PRICE.perKgRaw;
  check(d.cash === want && d.sold === 3 && d.kept === 1, 'the cash is the sum of the prices of the units aboard: ' + d.cash + ' vs ' + want);
  check(m.totals().cashPaid === want && m.totals().sold === 3 && m.totals().stock === 3, 'the ledger shows the cash and the units sold');
  const cv2 = M.conservation(m, 's1');
  check(cv2.offered === 4 && cv2.sold === 3 && cv2.aboard === 0 && cv2.kept === 1 && cv2.waiting === 0, 'offered 4 = sold 3 + kept 1: ' + J(cv2));
  refuses(m, () => m.load(C({ sale: 's1', units: ['m1'], witness: WS.load })), /not at the dock/, 'a sailed boat cannot be loaded');
  refuses(m, () => m.offer(C({ sale: 's1', units: ['m1'] })), /not at the dock/, 'a sailed boat takes no offers');
  refuses(m, () => m.depart(C({ sale: 's1', weather: 'fair', witness: WS.depart })), /not at the dock/, 'a boat cannot leave twice');
  refuses(m, () => m.offer(C({ sale: 's1', units: ['p1'] })), /not at the dock|is sold, not stock/, 'a sold unit is gone for good');
  M.audit(m);
  pass('offer, load (with witness), keep and depart (with witness): exact cash, units offered = sold + kept + aboard, a sailed boat is closed');
}
{
  const m = stocked();
  dock(m, 's1', 2);
  m.offer(C({ sale: 's1', units: ['p1', 'p2'] }));
  m.load(C({ sale: 's1', units: ['p1'], witness: WS.load }));
  refuses(m, () => m.depart(C({ sale: 's1', weather: 'fair', witness: WS.depart })), /neither loaded nor kept/, 'a unit that is offered but neither loaded nor kept blocks departure');
  m.keep(C({ sale: 's1', units: ['p2'] }));
  const m2 = stocked(); dock(m2, 's1', 2);
  refuses(m2, () => m2.depart(C({ sale: 's1', weather: 'fair', witness: WS.depart })), /nothing is aboard/, 'an empty boat does not sail');
  m2.offer(C({ sale: 's1', units: ['p1'] }));
  const ab = m2.abort(C({ sale: 's1', witness: WS.abort }));
  check(ab.returned === 1 && m2.unit('p1').status === 'stock' && m2.sale('s1').state === 'aborted', 'abort returns offered units to stock and closes the sale');
  refuses(m2, () => m2.abort(C({ sale: 's1', witness: WS.abort })), /not at the dock/, 'an aborted sale cannot be aborted again');
  const m3 = stocked(); dock(m3, 's1', 2);
  m3.offer(C({ sale: 's1', units: ['p1', 'p2'] })); m3.load(C({ sale: 's1', units: ['p1', 'p2'], witness: WS.load }));
  refuses(m3, () => m3.abort(C({ sale: 's1', witness: {} })), /witness/, 'abort needs the unloadedFromBoat witness');
  m3.abort(C({ sale: 's1', witness: WS.abort }));
  check(m3.totals().stock === 6 && m3.totals().boat === 0 && m3.totals().cashPaid === 0, 'after an abort all six units are stock and no cash was paid');
  check(M.conservation(m3, 's1').kept === 2 && M.conservation(m3, 's1').aboard === 0, 'the aborted units are counted as kept');
  dock(m3, 's2', 5); m3.offer(C({ sale: 's2', units: ['p1', 'p2'] })); m3.load(C({ sale: 's2', units: ['p1', 'p2'], witness: WS.load }));
  check(m3.depart(C({ sale: 's2', weather: 'fair', witness: WS.depart })).cash > 0, 'units from an aborted sale can be sold on the next boat');
  M.audit(m3);
  pass('departure needs every offered unit loaded or kept; an empty boat does not sail; abort returns all units; next boat can sell them');
}
{
  const m = fresh();
  const list = []; for (let i = 0; i < 30; i++) list.push(raw('u' + i, 'planks', 1));
  rec(m, list);
  dock(m, 's1', 2);
  const ids = list.map((x) => x.id);
  refuses(m, () => m.offer(C({ sale: 's1', units: ids.slice(0, 25) })), /holds 24/, 'the boat holds 24 units: 25 are refused');
  m.offer(C({ sale: 's1', units: ids.slice(0, 20) }));
  refuses(m, () => m.offer(C({ sale: 's1', units: ids.slice(20, 25) })), /holds 24/, 'a second offer that goes over 24 is refused');
  m.keep(C({ sale: 's1', units: ids.slice(0, 5) }));
  m.offer(C({ sale: 's1', units: ids.slice(20, 25) }));
  check(m.sale('s1').offered.length === 25 && m.unit('u24').status === 'offered', 'kept units free their places on the boat');
  const big = []; for (let i = 0; i < 61; i++) big.push('u' + (i % 30) + 'x' + i);
  refuses(m, () => m.offer(C({ sale: 's1', units: big })), /list of 1 to 60/, 'more than 60 ids in one call are refused');
  pass('boat capacity is counted from the units named, and kept units free their place');
}
{
  const m = stocked();
  m.useInBuild(C({ units: ['m1', 'm2'], build: 'cistern', witness: WS.build }));
  check(m.unit('m1').status === 'built' && m.totals().built === 2, 'units used in a build are built, not stock');
  dock(m, 's1', 2);
  refuses(m, () => m.offer(C({ sale: 's1', units: ['m1'] })), /is built, not stock/, 'a built thing is not sellable stock');
  refuses(m, () => m.useInBuild(C({ units: ['m1'], build: 'jetty', witness: WS.build })), /is built, not stock/, 'a built unit cannot be built twice');
  for (const k of Object.keys(WS.build)) refuses(m, () => m.useInBuild(C({ units: ['p1'], build: 'jetty', witness: Object.assign({}, WS.build, { [k]: false }) })), /witness/, 'useInBuild refused without ' + k);
  refuses(m, () => m.useInBuild(C({ units: ['p1'], build: 'bad id', witness: WS.build })), /plain id/, 'a build needs a plain id');
  m.offer(C({ sale: 's1', units: ['p1'] }));
  refuses(m, () => m.useInBuild(C({ units: ['p1'], build: 'jetty', witness: WS.build })), /is offered, not stock/, 'a unit offered to the boat cannot also go into a build');
  pass('built things are never sellable stock, and offered units cannot be built with');
}

// ---------- 7. idempotent replay, ids, causes ----------
{
  const m = fresh();
  const o = { op: 'same-1', cause: 'first', units: [raw('a', 'rope', 2)], witness: WS.receive };
  const r1 = m.receive(o);
  const r2 = m.receive(Object.assign({}, o));
  check(r2.replayed === true && r2.received === 1 && !r1.replayed, 'the same op and arguments replay the first result');
  check(m.log().length === 1 && m.totals().stock === 1, 'a replay logs nothing new and changes nothing');
  refuses(m, () => m.receive({ op: 'same-1', cause: 'first', units: [raw('b', 'rope', 2)], witness: WS.receive }), /already used/, 'the same op with other arguments is refused');
  refuses(m, () => m.receive({ op: 'x2', units: [raw('b', 'rope', 2)], witness: WS.receive }), /cause/, 'a call without a cause is refused');
  refuses(m, () => m.receive({ op: 'x2', cause: '   ', units: [raw('b', 'rope', 2)], witness: WS.receive }), /cause/, 'a blank cause is refused');
  refuses(m, () => m.receive({ cause: 'c', units: [raw('b', 'rope', 2)], witness: WS.receive }), /op id/, 'a call without an op id is refused');
  refuses(m, () => m.receive({ op: 'bad op!', cause: 'c', units: [raw('b', 'rope', 2)], witness: WS.receive }), /op id/, 'an op id with odd characters is refused');
  refuses(m, () => m.receive(null), /arguments missing/, 'no arguments at all is refused');
  refuses(m, () => rec(m, [raw('a', 'rope', 2)]), /already exists/, 'a unit id cannot be received twice');
  refuses(m, () => rec(m, [raw('b', 'brass', 2)]), /unknown kind/, 'an unknown kind is refused');
  refuses(m, () => rec(m, [raw('b', 'rope', 0)]), /whole number of kg/, 'a weight of 0 is refused');
  refuses(m, () => rec(m, [raw('b', 'rope', 1.5)]), /whole number of kg/, 'a fractional weight is refused');
  refuses(m, () => rec(m, [raw('b', 'rope', 41)]), /whole number of kg/, 'a very heavy unit is refused');
  refuses(m, () => rec(m, [raw('c', 'rope', 2), raw('c', 'rope', 2)]), /already exists/, 'two new units with one id in a call are refused');
  refuses(m, () => rec(m, [raw('c', 'rope', 2), raw('b d', 'rope', 2)]), /plain id/, 'a bad id in the second unit refuses the first too');
  check(m.unit('c') === null, 'nothing was received from a refused list');
  refuses(m, () => rec(m, []), /list of 1/, 'an empty receive is refused');
  const d = fresh(); dock(d, 's1', 2);
  const a1 = { op: 'dep-x', cause: 'c', sale: 's1', units: [] };
  rec(d, [raw('a', 'rope', 2)]); d.offer(C({ sale: 's1', units: ['a'] })); d.load(C({ sale: 's1', units: ['a'], witness: WS.load }));
  const dep = d.depart({ op: 'dep-1', cause: 'go', sale: 's1', weather: 'fair', witness: WS.depart });
  const dep2 = d.depart({ op: 'dep-1', cause: 'go', sale: 's1', weather: 'fair', witness: WS.depart });
  check(dep2.replayed === true && dep2.cash === dep.cash && d.totals().cashPaid === dep.cash, 'a replayed depart pays once only');
  pass('replay is idempotent (no double payment), ops are unique, every call needs a cause and plain ids, bad input changes nothing');
}

// ---------- 8. the log is gapless and the snapshot is believed only if it balances ----------
{
  const m = stocked();
  ladder(m, 'p1', 'good'); ladder(m, 'p2', 'good');
  m.refine(C({ part: 'sawn_timber', inputs: ['p1', 'p2'], out: ['t1'], waste: ['w1'], witness: WS.refine }));
  dock(m, 's1', 2); m.offer(C({ sale: 's1', units: ['t1', 'r1', 'g1'] })); m.load(C({ sale: 's1', units: ['t1', 'r1'], witness: WS.load })); m.keep(C({ sale: 's1', units: ['g1'] }));
  m.depart(C({ sale: 's1', weather: 'fair', witness: WS.depart }));
  const log = m.log();
  check(log.every((e, i) => e.n === i + 1), 'the log is numbered 1, 2, 3 without gaps');
  check(new Set(log.map((e) => e.op)).size === log.length, 'every op appears once');
  check(log.length === 11, 'the log has one entry per accepted call (11), got ' + log.length);
  const snap = m.snapshot();
  const j = J(snap);
  const m2 = M.restoreMarket(JSON.parse(j));
  check(J(m2.snapshot()) === j, 'restore gives back the same books');
  m2.receive(C({ units: [raw('late', 'rope', 3)], witness: WS.receive }));
  check(m2.log().length === 12 && m.log().length === 11, 'a restored ledger carries on from the log and is independent');
  const old = m2.depart({ op: log[log.length - 1].op, cause: log[log.length - 1].cause, sale: 's1', weather: 'fair', witness: WS.depart });
  check(old.replayed === true, 'a restored ledger still knows the ops it has seen');
  M.audit(m); M.audit(m2);
  const T = (name, fn, replayOnly) => { const s = JSON.parse(j); fn(s); check(throws(() => M.restoreMarket(s)), 'restore must reject a snapshot with ' + name); const s2 = JSON.parse(j); fn(s2); if (!replayOnly) check(throws(() => M.checkSnapshot(s2)), 'the books audit alone must reject a snapshot with ' + name); };
  T('more cash paid', (s) => { s.cashPaid += 1; });
  T('less cash paid', (s) => { s.cashPaid -= 1; });
  T('a sale paying more', (s) => { s.sales[0].cash += 1; s.cashPaid += 1; });
  T('a unit gone', (s) => { delete s.units.m2; });
  T('an extra unit', (s) => { s.units.extra = { id: 'extra', kind: 'rope', level: 0, grade: 'raw', kg: 2, status: 'stock', sale: null, src: 'dock' }; });
  T('an extra unit and the count raised', (s) => { s.units.extra = { id: 'extra', kind: 'rope', level: 0, grade: 'raw', kg: 2, status: 'stock', sale: null, src: 'dock' }; s.counts.intake += 1; });
  T('a sold unit back in stock', (s) => { s.units.t1.status = 'stock'; s.units.t1.sale = null; });
  T('a stock unit marked sold', (s) => { s.units.m1.status = 'sold'; });
  T('a unit with a better level', (s) => { s.units.m1.level = 2; s.units.m1.grade = 'good'; }, true);
  T('a unit with a better grade', (s) => { s.units.r1.grade = 'sorted'; });
  T('a heavier unit', (s) => { s.units.m1.kg += 5; }, true);
  T('a different kind', (s) => { s.units.m1.kind = 'glass'; }, true);
  T('a part that was never refined', (s) => { s.units.m1.level = 3; s.units.m1.grade = 'part'; s.units.m1.kind = 'tin_sheet'; });
  T('an unknown status', (s) => { s.units.m1.status = 'lost'; });
  T('a log entry removed', (s) => { s.log.splice(3, 1); });
  T('the log emptied', (s) => { s.log.length = 0; });
  T('a log gap', (s) => { s.log[4].n = 9; });
  T('a repeated op', (s) => { s.log[4].op = s.log[3].op; });
  T('a changed log cost', (s) => { s.log[1].cost.minutes += 1; });
  T('a changed work total', (s) => { s.work.energy += 1; });
  T('a changed log argument', (s) => { s.log[0].args.units[0].id = 'p9'; }, true);
  T('a changed log result', (s) => { s.log[s.log.length - 1].result.cash += 1; }, true);
  T('a different sale day', (s) => { s.sales[0].day = 5; }, true);
  T('a sale day with no boat', (s) => { s.sales[0].day = 3; });
  T('a storm sale that sailed', (s) => { s.sales[0].weather = 'storm'; });
  T('an unknown weather', (s) => { s.sales[0].weather = 'hail'; });
  T('a unit loaded that was never offered', (s) => { s.sales[0].offered.pop(); });
  T('a unit listed twice', (s) => { s.sales[0].loaded.push(s.sales[0].loaded[0]); });
  T('a kept unit also loaded', (s) => { s.sales[0].loaded.push(s.sales[0].kept[0]); });
  T('consumed units resurrected', (s) => { s.units.p1.status = 'stock'; });
  T('waste made worth something', (s) => { s.units.w1.status = 'stock'; });
  T('a bad version', (s) => { s.version = 2; });
  T('units not an object', (s) => { s.units = []; });
  T('a missing counts block', (s) => { delete s.counts; });
  T('a lowered intake count', (s) => { s.counts.intake -= 1; });
  check(throws(() => M.restoreMarket(null)) && throws(() => M.restoreMarket('x')) && throws(() => M.restoreMarket({})) && throws(() => M.restoreMarket(undefined)), 'restore must reject null, text, an empty object and nothing');
  pass('log is gapless; restore replays the log and rejects 35 kinds of corrupt snapshot; a restored ledger remembers its ops');
}

// ---------- 9. conservation across a messy sequence, audited after every call ----------
{
  const m = fresh();
  const kinds = M.STOCK_KINDS; const ids = [];
  const list = []; for (let i = 0; i < 24; i++) { const id = 'u' + i; ids.push(id); list.push(raw(id, kinds[i % 4], 1 + (i % 5))); }
  rec(m, list); M.audit(m);
  let total = 24;
  const count = (t) => t.stock + t.offered + t.boat + t.sold + t.built + t.consumed + t.waste;
  check(count(m.totals()) === total, 'all units counted at the start');
  for (let i = 0; i < 24; i++) { m.sort(C({ unit: ids[i], witness: WS.sort })); M.audit(m); }
  const grades = ['good', 'good', 'poor', 'scrap'];
  for (let i = 0; i < 24; i++) { m.clean(C({ unit: ids[i], grade: Math.floor(i / 4) % 4 === 3 ? 'scrap' : (Math.floor(i / 4) % 4 === 2 ? 'poor' : 'good'), witness: WS.clean })); M.audit(m); }
  check(m.totals().waste === 4, 'four scrap units');
  // refine every pair of good units of one kind
  let n = 0;
  for (const k of kinds) {
    const good = m.units('stock').filter((u) => u.kind === k && u.grade === 'good').map((u) => u.id);
    for (let i = 0; i + 1 < good.length; i += 2) {
      const part = Object.keys(M.RECIPES).find((p) => M.RECIPES[p].from === k);
      m.refine(C({ part, inputs: [good[i], good[i + 1]], out: ['T' + n], waste: ['W' + n], witness: WS.refine })); n++; M.audit(m);
      total += 2;   // the part and the waste are new units; the inputs stay as consumed units
    }
  }
  const t = m.totals();
  check(count(t) === total && t.counts.intake + t.counts.made + t.counts.offcuts === total, 'after refining, every unit is still somewhere: ' + count(t) + ' of ' + total);
  check(t.consumed === 2 * n && t.counts.made === n && t.counts.offcuts === n, 'consumed = 2 per refine; one part and one waste per refine');
  dock(m, 's1', 2);
  const stock = m.units('stock').map((u) => u.id);
  const offered = stock.slice(0, 12);
  m.offer(C({ sale: 's1', units: offered })); M.audit(m);
  m.load(C({ sale: 's1', units: offered.slice(0, 8), witness: WS.load })); M.audit(m);
  m.keep(C({ sale: 's1', units: offered.slice(8) })); M.audit(m);
  const cv = M.conservation(m, 's1');
  check(cv.offered === 12 && cv.aboard === 8 && cv.kept === 4 && cv.waiting === 0 && cv.sold === 0, 'offered 12 = aboard 8 + kept 4');
  const sum = offered.slice(0, 8).reduce((a, id) => a + m.quote([id]), 0);
  const d = m.depart(C({ sale: 's1', weather: 'overcast', witness: WS.depart })); M.audit(m);
  check(d.cash === sum, 'cash paid equals the quoted sum of the units loaded');
  const cv2 = M.conservation(m, 's1');
  check(cv2.offered === 12 && cv2.sold === 8 && cv2.kept === 4 && cv2.aboard === 0, 'offered 12 = sold 8 + kept 4');
  check(count(m.totals()) === total, 'no unit appeared or vanished in the whole sequence');
  check(m.totals().cashPaid === d.cash, 'the only cash is the one sale');
  pass('across 24 units, sorting, cleaning, refining and one sale, the books balance after every call and no unit appears or vanishes');
}

// ---------- 10. cash is only what the units earn: a full ladder beats a raw dump ----------
{
  const run = (steps) => {
    const m = fresh();
    rec(m, [raw('a', 'planks', 4), raw('b', 'planks', 4)]);
    if (steps >= 1) { m.sort(C({ unit: 'a', witness: WS.sort })); m.sort(C({ unit: 'b', witness: WS.sort })); }
    if (steps >= 2) { m.clean(C({ unit: 'a', grade: 'good', witness: WS.clean })); m.clean(C({ unit: 'b', grade: 'good', witness: WS.clean })); }
    let ids = ['a', 'b'];
    if (steps >= 3) { m.refine(C({ part: 'sawn_timber', inputs: ['a', 'b'], out: ['t'], waste: ['w'], witness: WS.refine })); ids = ['t']; }
    dock(m, 's', 2); m.offer(C({ sale: 's', units: ids })); m.load(C({ sale: 's', units: ids, witness: WS.load }));
    return { cash: m.depart(C({ sale: 's', weather: 'fair', witness: WS.depart })).cash, work: m.totals().work };
  };
  const r0 = run(0), r1 = run(1), r2 = run(2), r3 = run(3);
  check(r0.cash < r1.cash && r1.cash < r2.cash && r2.cash < r3.cash, 'the same two planks pay more at each step: ' + [r0.cash, r1.cash, r2.cash, r3.cash].join(' < '));
  check(r0.work.minutes === 0 && r1.work.minutes > r0.work.minutes && r2.work.minutes > r1.work.minutes && r3.work.minutes > r2.work.minutes, 'and each step costs more robot minutes: ' + [r0.work.minutes, r1.work.minutes, r2.work.minutes, r3.work.minutes].join(' < '));
  check(r0.work.energy === 0 && r1.work.energy > 0 && r3.work.energy > r2.work.energy, 'and more energy');
  pass('the same two planks pay more at every ladder step, and every step costs more robot minutes and energy');
}

// ---------- 10b. the books audit, one broken rule at a time, on a ledger that has every state in it ----------
function rich() {
  const m = fresh();
  rec(m, [raw('p1', 'planks', 4), raw('p2', 'planks', 4), raw('p3', 'planks', 4), raw('r1', 'rope', 2), raw('g1', 'glass', 3), raw('g2', 'glass', 3), raw('m1', 'metal', 3), raw('m2', 'metal', 3), raw('m3', 'metal', 3), raw('m4', 'metal', 3)]);
  ladder(m, 'p1', 'good'); ladder(m, 'p2', 'good'); ladder(m, 'p3', 'poor'); ladder(m, 'r1', 'scrap'); ladder(m, 'm3', 'good');
  m.sort(C({ unit: 'g1', witness: WS.sort }));
  m.refine(C({ part: 'sawn_timber', inputs: ['p1', 'p2'], out: ['t1'], waste: ['w1'], witness: WS.refine }));
  m.useInBuild(C({ units: ['m1'], build: 'cistern', witness: WS.build }));
  m.arrive(C({ sale: 's2', day: 2, weather: 'storm' }));
  dock(m, 's5', 5); m.offer(C({ sale: 's5', units: ['t1', 'p3', 'g1'] })); m.load(C({ sale: 's5', units: ['t1', 'p3'], witness: WS.load })); m.keep(C({ sale: 's5', units: ['g1'] }));
  m.depart(C({ sale: 's5', weather: 'fair', witness: WS.depart }));
  dock(m, 's8', 8); m.offer(C({ sale: 's8', units: ['g1', 'g2'] })); m.load(C({ sale: 's8', units: ['g2'], witness: WS.load })); m.abort(C({ sale: 's8', witness: WS.abort }));
  dock(m, 's11', 11); m.offer(C({ sale: 's11', units: ['g1', 'g2', 'm2', 'm3'] })); m.load(C({ sale: 's11', units: ['g2', 'm2'], witness: WS.load })); m.keep(C({ sale: 's11', units: ['g1'] }));
  return m;
}
{
  const m = rich(); M.audit(m);
  const t = m.totals();
  check(t.stock === 2 && t.offered === 1 && t.boat === 2 && t.sold === 2 && t.built === 1 && t.consumed === 2 && t.waste === 2, 'the rich ledger has units in every state: ' + J(t));
  check(m.sale('s2').state === 'cancelled' && m.sale('s5').state === 'sailed' && m.sale('s8').state === 'aborted' && m.sale('s11').state === 'docked', 'and sales in every state');
  const j = J(m.snapshot());
  check(M.checkSnapshot(JSON.parse(j)) === true && M.restoreMarket(JSON.parse(j)).totals().cashPaid === m.totals().cashPaid, 'the rich snapshot itself is accepted');
  const syn = (o) => Object.assign({ id: 'sx', day: 14, weather: 'fair', state: 'aborted', offered: [], loaded: [], kept: [], cash: 0 }, o);
  let nX = 0;
  const X = (name, fn) => {
    nX++;
    const s = JSON.parse(j); fn(s);
    check(throws(() => M.checkSnapshot(s)), 'the books audit must reject: ' + name);
    const s2 = JSON.parse(j); fn(s2);
    check(throws(() => M.restoreMarket(s2)), 'restore must reject: ' + name);
  };
  const sl = (s, id) => s.sales.find((x) => x.id === id);
  X('more cash than the sales paid', (s) => { s.cashPaid += 1; });
  X('a sale that paid more than its units are worth', (s) => { sl(s, 's5').cash += 1; s.cashPaid += 1; });
  X('a boat at the dock that already paid', (s) => { sl(s, 's11').cash = 5; s.cashPaid += 5; });
  X('a bad cash figure', (s) => { s.sales.push(syn({ cash: -1 })); });
  X('a log gap', (s) => { s.log[3].n = 99; });
  X('a log call the ledger does not have', (s) => { s.log[3].type = 'snapshot'; });
  X('a repeated op', (s) => { s.log[3].op = s.log[2].op; });
  X('more energy than the log shows', (s) => { s.work.energy += 1; });
  X('more minutes than the log shows', (s) => { s.work.minutes += 1; });
  X('a consumed unit back in stock', (s) => { s.units.p1.status = 'stock'; });
  X('a unit with the wrong origin', (s) => { s.units.m4.src = 'refine'; });
  X('a new dock unit with the counts raised', (s) => { s.units.zz = { id: 'zz', kind: 'rope', level: 0, grade: 'raw', kg: 1, status: 'stock', sale: null, src: 'dock' }; s.counts.intake += 1; });
  X('a receive entry that lists fewer units than arrived', (s) => { s.log[0].units.pop(); });
  X('a refine entry whose parts are not in the log counts', (s) => { s.log.find((e) => e.type === 'refine').outputs.push('t9'); });
  X('a stock unit quietly turned into waste', (s) => { s.units.m4.status = 'waste'; s.units.m4.grade = 'scrap'; });
  X('a refine that used three units and made two', (s) => { s.log.find((e) => e.type === 'refine').inputs.push('m4'); s.units.m4.status = 'consumed'; });
  X('a loaded unit that was never offered', (s) => { sl(s, 's11').offered = sl(s, 's11').offered.filter((x) => x !== 'g2'); });
  X('a unit offered twice', (s) => { sl(s, 's11').offered.push('m3'); });
  X('a kept unit that is still in the sale', (s) => { sl(s, 's11').kept.push('g2'); });
  X('a waiting unit that is not waiting', (s) => { s.units.m3.status = 'stock'; s.units.m3.sale = null; });
  X('a loaded unit that is not on the boat', (s) => { s.units.g2.status = 'stock'; s.units.g2.sale = null; });
  X('a sold unit that is not marked sold', (s) => { s.units.t1.status = 'boat'; });
  X('a closed sale with a unit still waiting', (s) => { s.units.m4.status = 'offered'; s.units.m4.sale = 's8'; sl(s, 's8').offered.push('m4'); });
  X('a cancelled sale that held units', (s) => { sl(s, 's2').offered.push('m4'); sl(s, 's2').kept.push('m4'); });
  X('an aborted sale that still has loaded units', (s) => { s.units.m4.status = 'boat'; s.units.m4.sale = 's8'; sl(s, 's8').offered.push('m4'); sl(s, 's8').loaded.push('m4'); });
  X('a boat with more than 24 loaded', (s) => {
    const q = sl(s, 's11');
    for (let i = 0; i < 25; i++) { const id = 'x' + i; s.units[id] = { id, kind: 'rope', level: 0, grade: 'raw', kg: 1, status: 'boat', sale: 's11', src: 'dock' }; q.offered.push(id); q.loaded.push(id); s.log[0].units.push(id); }
    s.counts.intake += 25;
  });
  X('a boat that sailed empty', (s) => { s.sales.push(syn({ state: 'sailed' })); });
  X('a boat that sailed in a storm', (s) => { s.sales.push(syn({ weather: 'storm' })); });
  X('a sale in unknown weather', (s) => { s.sales.push(syn({ weather: 'hail' })); });
  X('a sale on a day with no boat', (s) => { s.sales.push(syn({ day: 13 })); });
  X('two sales on one day', (s) => { s.sales.push(syn({ day: 11 })); });
  X('two boats at the dock', (s) => { s.sales.push(syn({ state: 'docked' })); });
  X('a sale with an unknown state', (s) => { s.sales.push(syn({ state: 'lost' })); });
  X('a sale with a bad id', (s) => { s.sales.push(syn({ id: 'bad id' })); });
  X('a unit that names a sale that does not exist', (s) => { s.units.m3.sale = 'nope'; });
  X('a stock unit that names a sale', (s) => { s.units.m4.sale = 's5'; });
  X('a unit that is not listed in its sale', (s) => { sl(s, 's11').offered = sl(s, 's11').offered.filter((x) => x !== 'm3'); });
  X('a unit with an unknown status', (s) => { s.units.m4.status = 'lost'; });
  X('a unit whose id does not match its name', (s) => { s.units.m4.id = 'm9'; });
  X('a unit with an impossible level', (s) => { s.units.m4.level = 9; });
  X('a unit with a grade that does not fit its level', (s) => { s.units.m4.grade = 'good'; });
  X('a unit with a kind that does not fit its level', (s) => { s.units.m4.kind = 'tin_sheet'; });
  X('a part that came from the dock', (s) => { s.units.m4.level = 3; s.units.m4.grade = 'part'; s.units.m4.kind = 'tin_sheet'; });
  X('a unit with no weight', (s) => { s.units.m4.kg = 0; });
  X('a unit with no known origin', (s) => { s.units.m4.src = 'sky'; });
  X('a waste unit with a stock grade', (s) => { s.units.r1.grade = 'good'; });
  X('a bad version', (s) => { s.version = 2; });
  X('units that are a list', (s) => { s.units = []; });
  X('no counts', (s) => { delete s.counts; });
  X('negative cash', (s) => { s.cashPaid = -1; });
  X('negative work', (s) => { s.work.minutes = -1; });
  X('no work block', (s) => { delete s.work; });
  X('no sales list', (s) => { s.sales = null; });
  pass('the books audit rejects ' + nX + ' separately broken rules, on its own and through restore');
}

// ---------- 10c. smaller things the ladder tests above must also pin down ----------
{
  check(M.WORK.sort.minutes >= 1 && M.WORK.sort.energy >= 1 && M.WORK.clean.minutes >= 1 && M.WORK.clean.energy >= 1, 'sorting and cleaning each cost at least 1 minute and 1 energy');
  const m = fresh(); rec(m, [raw('a', 'rope', 2), raw('b', 'rope', 2)]);
  check(m.log()[0].cause === 'test' && m.log()[0].type === 'receive' && Array.isArray(m.log()[0].units) && m.log()[0].args.units.length === 2, 'the log keeps the cause, the call and its arguments');
  m.sort(C({ unit: 'a', witness: WS.sort }));
  refuses(m, () => m.refine(C({ part: 'coiled_rope', inputs: ['a', 'b'], out: ['c'], waste: ['d'], witness: WS.refine })), /cleaned and graded/, 'units that are only sorted, or raw, cannot be refined');
  dock(m, 'sx', 2);
  refuses(m, () => m.offer(C({ sale: 'sx', units: ['bad id'] })), /plain id/, 'a unit name with odd characters is refused before anything else');
  refuses(m, () => rec(m, [raw('__proto__', 'rope', 2)]), /plain id/, 'the id __proto__ is refused');
  rec(m, [raw('constructor', 'rope', 2)]);
  check(m.unit('constructor') !== null && m.unit('toString') === null && m.totals().stock === 3, 'an id like a built-in name is just a name');
}

// ---------- 11. boats come in order; the one door changes a copy and audits it before committing ----------
{
  const m = fresh();
  m.arrive(C({ sale: 's5', day: 5, weather: 'storm' }));
  refuses(m, () => dock(m, 's2', 2), /later boat/, 'an earlier boat cannot come after a later one');
  refuses(m, () => dock(m, 's5b', 5), /already come/, 'the same day cannot have two boats');
  dock(m, 's8', 8);
  M.audit(m);
  // a custom change that throws half way must leave nothing behind
  const m2 = fresh(); rec(m2, [raw('a', 'rope', 2)]);
  const before = J(m2.snapshot());
  check(throws(() => m2.transact({ type: 'custom', op: 'c1', cause: 'test', args: {} }, (d) => { d.cashPaid = 77; d.units.a.status = 'sold'; throw new Error('half way'); })), 'a throwing change is refused');
  check(J(m2.snapshot()) === before, 'a change that throws half way leaves the books untouched (it works on a copy)');
  // a custom change that would break the books is refused before it is committed
  check(throws(() => m2.transact({ type: 'custom', op: 'c2', cause: 'test', args: {} }, (d) => { d.cashPaid = 5; return { result: {} }; })), 'a change that breaks the books is refused');
  check(J(m2.snapshot()) === before && m2.log().length === 1, 'and nothing is logged for it');
  check(throws(() => m2.transact({ type: 'custom', op: 'c3', cause: 'test', args: {} }, (d) => { delete d.units.a; return { result: {} }; })), 'a unit that vanishes is refused');
  check(throws(() => m2.transact({ type: 'custom', op: 'c4', cause: 'test', args: {} }, (d) => { d.units.ghost = { id: 'ghost', kind: 'rope', level: 0, grade: 'raw', kg: 1, status: 'stock', sale: null, src: 'dock' }; return { result: {} }; })), 'a unit that appears from nowhere is refused');
  check(J(m2.snapshot()) === before, 'the books are still exactly as they were');
  pass('boats come in day order; a change works on a copy and is audited before it is committed');
}

console.log('ALL ' + passes + ' MARKET TESTS PASSED');
