// BALANCE SIMULATION for the parcel boat market (pure node, no random). Run: node tests/balance.js
// It plays four strategies with the REAL ledger (market.js) and the REAL numbers of the game (gift_day.js: BUILD_NEEDS, BUILDS, ROBOT_RATE):
//   (a) sell everything raw  (b) sort and clean, then sell  (c) sort, clean, refine, then sell  (d) build with the stock instead.
// It prints the table that MARKET.md copies, then checks two rules and prints PASS: or FAIL: for each.
//   RULE 1: selling must never beat building, per unit of stock, for any build (the early builds are the tightest).
//   RULE 2: refining must beat selling raw by a margin, in cash per robot hour, for every kind and for the mix.
// NOT proven: no human has played this. The numbers are placeholders marked TUNING in market.js. The robot hour here is ONE robot doing
// every step in turn (gathering at the game's measured rate, then the ladder steps), so it is a plain, pessimistic yardstick.
const path = require('path');
const { pathToFileURL } = require('url');
const M = require('../market.js');

const MARGIN_PCT = 125;      // TUNING: refining must pay at least this percent of selling raw, per robot hour
const BATCH = 10;            // raw units of each kind in a test pile
const NOMINAL_KG = { planks: 4, rope: 2, glass: 3, metal: 3 };      // TUNING: weight of one raw unit
// grade of the i-th cleaned unit of a kind (TUNING): 70 percent good, 20 percent poor, 10 percent scrap
const gradeOf = (i) => { const r = i % 10; return r <= 6 ? 'good' : (r <= 8 ? 'poor' : 'scrap'); };

const WS = {
  receive: { shoreCleared: true, unitsOnDock: true }, sort: { robotHoldsUnit: true, sortingSpaceClear: true },
  clean: { robotHoldsUnit: true, washWaterRunning: true, gradeRead: true }, refine: { robotAtRack: true, rackStationary: true, rackLoadEmpty: true },
  arrive: { boatAtDock: true }, load: { loadedOntoBoat: true }, depart: { boatDeparted: true }
};
let k = 0;
const C = (x) => Object.assign({ op: 'b' + (++k), cause: 'balance simulation' }, x);

let FAILS = 0;
function verdict(ok, msg) { console.log((ok ? 'PASS: ' : 'FAIL: ') + msg); if (!ok) FAILS++; }
const pound = (n) => '£' + Math.round(n).toLocaleString('en-GB');
const pad = (s, n) => String(s).padEnd(n);
const rpad = (s, n) => String(s).padStart(n);

// sell a list of unit ids on as many boats as it takes (24 units a boat, boats on days 2, 5, 8, ...), return the cash
function sellAll(m, ids) {
  let cash = 0, day = M.SCHEDULE.firstDay, boats = 0;
  for (let i = 0; i < ids.length; i += M.SCHEDULE.capacity) {
    const chunk = ids.slice(i, i + M.SCHEDULE.capacity), sale = 'sale-' + day;
    m.arrive(C({ sale, day, weather: 'fair', witness: WS.arrive }));
    m.offer(C({ sale, units: chunk })); m.load(C({ sale, units: chunk, witness: WS.load }));
    cash += m.depart(C({ sale, weather: 'fair', witness: WS.depart })).cash;
    day += M.SCHEDULE.every; boats++;
  }
  return { cash, boats };
}

// one pile of raw units, then one strategy. kinds = the kinds in the pile. Returns cash, robot minutes (gather + ladder), units sold.
function play(strategy, kinds, rate) {
  const m = M.createMarket({ cause: 'balance ' + strategy });
  const list = [], byKind = {};
  for (const kd of kinds) { byKind[kd] = []; for (let i = 0; i < BATCH; i++) { const id = kd + i; byKind[kd].push(id); list.push({ id, kind: kd, kg: NOMINAL_KG[kd] }); } }
  m.receive(C({ units: list.slice(0, 60), witness: WS.receive }));
  if (list.length > 60) m.receive(C({ units: list.slice(60), witness: WS.receive }));
  let gather = 0; for (const x of list) gather += 1 / rate[x.kind];      // robot minutes to bring them in
  if (strategy !== 'raw') {
    for (const kd of kinds) byKind[kd].forEach((id) => m.sort(C({ unit: id, witness: WS.sort })));
    for (const kd of kinds) byKind[kd].forEach((id, i) => m.clean(C({ unit: id, grade: gradeOf(i), witness: WS.clean })));
  }
  if (strategy === 'refine') {
    let n = 0;
    for (const kd of kinds) {
      const part = M.PART_IDS.find((p) => M.RECIPES[p].from === kd);
      const good = m.units('stock').filter((u) => u.kind === kd && u.grade === 'good').map((u) => u.id);
      for (let i = 0; i + 1 < good.length; i += 2) { m.refine(C({ part, inputs: [good[i], good[i + 1]], out: ['P' + n], waste: ['W' + n], witness: WS.refine })); n++; }
    }
  }
  const stock = m.units('stock').map((u) => u.id);
  const sold = sellAll(m, stock);
  M.audit(m);
  const t = m.totals();
  const minutes = gather + t.work.minutes;
  return { cash: sold.cash, minutes, hours: minutes / 60, perHour: sold.cash / (minutes / 60), sold: stock.length, boats: sold.boats, energy: t.work.energy, waste: t.waste, raw: list.length };
}

async function main() {
  await import(pathToFileURL(path.join(__dirname, '..', '..', 'gift_day.js')).href);
  const K = globalThis.LI_GIFT.core;
  const RATE = {}; for (const kd of M.STOCK_KINDS) RATE[kd] = K.ROBOT_RATE[kd];          // units a minute, one robot, measured in the game
  const NEEDS = K.BUILD_NEEDS, BUILDS = K.BUILDS;
  const ALL = M.STOCK_KINDS.slice();
  const STRATS = [['raw', '(a) sell everything raw'], ['sorted', '(b) sort and clean, then sell'], ['refine', '(c) sort, clean, refine, then sell']];

  console.log('BALANCE SIMULATION (placeholders, no human has played this)\n');
  console.log('Robot rate (game, units a minute): ' + M.STOCK_KINDS.map((x) => x + ' ' + RATE[x]).join(', '));
  console.log('Pile: ' + BATCH + ' raw units of each kind; grades 70% good, 20% poor, 10% scrap; weights ' + M.STOCK_KINDS.map((x) => x + ' ' + NOMINAL_KG[x] + 'kg').join(', ') + '\n');

  // ---- table 1: the mixed pile, all four kinds ----
  const mix = {};
  console.log('TABLE 1. A mixed pile of ' + BATCH * 4 + ' raw units, one robot');
  console.log(pad('strategy', 38) + rpad('units sold', 11) + rpad('boats', 6) + rpad('robot hours', 12) + rpad('cash', 10) + rpad('cash/robot-hour', 17));
  for (const [s, name] of STRATS) {
    const r = play(s, ALL, RATE); mix[s] = r;
    console.log(pad(name, 38) + rpad(r.sold, 11) + rpad(r.boats, 6) + rpad(r.hours.toFixed(2), 12) + rpad(pound(r.cash), 10) + rpad(pound(r.perHour), 17));
  }

  // ---- table 2: by kind ----
  console.log('\nTABLE 2. Cash per robot hour, one kind at a time (' + BATCH + ' raw units each)');
  console.log(pad('strategy', 38) + M.STOCK_KINDS.map((x) => rpad(x, 10)).join(''));
  const per = {};
  for (const [s, name] of STRATS) {
    per[s] = {};
    for (const kd of ALL) per[s][kd] = play(s, [kd], RATE);
    console.log(pad(name, 38) + ALL.map((kd) => rpad(pound(per[s][kd].perHour), 10)).join(''));
  }
  console.log(pad('(c) over (a), times', 38) + ALL.map((kd) => rpad((per.refine[kd].perHour / per.raw[kd].perHour).toFixed(2), 10)).join(''));

  // ---- table 3: (d) build with the stock instead: what one unit of stock is worth built, against the best it could ever sell for ----
  // best sale value per RAW unit of a kind = the refined part price for two good units, scaled by the good share (the rest sells as poor, scrap is lost)
  const bestPerRaw = {};
  for (const kd of ALL) {
    const r = per.refine[kd];
    bestPerRaw[kd] = r.cash / r.raw;
  }
  const rawPerRaw = {}; for (const kd of ALL) rawPerRaw[kd] = per.raw[kd].cash / per.raw[kd].raw;
  console.log('\nTABLE 3. Cash a raw unit brings, by kind (raw dump, and the best ladder in the pile above)');
  console.log(pad('', 24) + ALL.map((kd) => rpad(kd, 10)).join(''));
  console.log(pad('sold raw, per unit', 24) + ALL.map((kd) => rpad(pound(rawPerRaw[kd]), 10)).join(''));
  console.log(pad('best ladder, per unit', 24) + ALL.map((kd) => rpad(pound(bestPerRaw[kd]), 10)).join(''));

  console.log('\nTABLE 4. (d) Build with the stock instead, using the game\'s real BUILD_NEEDS and build prices');
  console.log(pad('build', 9) + rpad('units', 6) + rpad('robot-hrs', 10) + rpad('build price', 12) + rpad('per unit', 10) + rpad('cash part', 11) + rpad('best sale', 11) + rpad('sale/build', 11) + rpad('sale/cash pt', 13) + rpad('hrs to earn cash pt (c)', 24) + rpad('(a)', 8));
  const rows = [];
  for (const b of BUILDS) {
    const need = NEEDS[b.id], units = Object.keys(need).reduce((a, x) => a + need[x], 0);
    let gatherMin = 0, bestSale = 0, rawSale = 0;
    for (const kd of Object.keys(need)) { gatherMin += need[kd] / RATE[kd]; bestSale += need[kd] * bestPerRaw[kd]; rawSale += need[kd] * rawPerRaw[kd]; }
    const row = { id: b.id, units, hrs: gatherMin / 60, total: b.total, cash: b.cash, perUnit: b.total / units, cashPerUnit: b.cash / units, bestSale, rawSale, ratio: bestSale / b.total, cashRatio: bestSale / b.cash,
      earnC: b.cash / mix.refine.perHour, earnA: b.cash / mix.raw.perHour };
    rows.push(row);
    console.log(pad(b.id, 9) + rpad(units, 6) + rpad(row.hrs.toFixed(2), 10) + rpad(pound(b.total), 12) + rpad(pound(row.perUnit), 10) + rpad(pound(b.cash), 11) + rpad(pound(bestSale), 11) + rpad((row.ratio * 100).toFixed(1) + '%', 11) + rpad((row.cashRatio * 100).toFixed(0) + '%', 13) + rpad(row.earnC.toFixed(2) + ' h', 24) + rpad(row.earnA.toFixed(2) + ' h', 8));
  }
  const dHr = rows.reduce((a, r) => a + r.total, 0) / rows.reduce((a, r) => a + r.hrs, 0);
  console.log('\n(d) building all five from stock: ' + pound(dHr) + ' of finished building per robot hour of gathering (an asset, not cash).');
  console.log('    "best sale" = the same units sold after the whole ladder. "hrs to earn cash pt" = robot hours of (c) or (a) needed to raise the 20 percent local-work cash of that build.');

  // ---- the rules ----
  console.log('');
  const EASY = K.EASY && K.EASY.needs ? K.EASY.needs : {};
  for (const r of rows) {
    verdict(r.ratio < 1 && r.bestSale < r.total, 'RULE 1 ' + r.id + ': best sale ' + pound(r.bestSale) + ' of its stock is under the build price ' + pound(r.total) + ' (' + (r.ratio * 100).toFixed(1) + '%)');
  }
  const tight = rows.reduce((a, r) => (r.cashRatio > a.cashRatio ? r : a), rows[0]);
  verdict(rows.every((r) => r.cashRatio < 1), 'RULE 1 (stricter): selling the stock never raises even the cash part of a build; tightest is ' + tight.id + ' at ' + (tight.cashRatio * 100).toFixed(0) + '%');
  for (const kd of ALL) {
    const c = per.refine[kd].perHour, a = per.raw[kd].perHour;
    verdict(c * 100 >= a * MARGIN_PCT, 'RULE 2 ' + kd + ': refining ' + pound(c) + '/h vs raw ' + pound(a) + '/h (x' + (c / a).toFixed(2) + ', needs x' + (MARGIN_PCT / 100).toFixed(2) + ')');
  }
  verdict(mix.refine.perHour * 100 >= mix.raw.perHour * MARGIN_PCT, 'RULE 2 mixed pile: refining ' + pound(mix.refine.perHour) + '/h vs raw ' + pound(mix.raw.perHour) + '/h');
  verdict(mix.raw.perHour < mix.sorted.perHour && mix.sorted.perHour < mix.refine.perHour, 'the ladder pays at every step per robot hour: raw < sorted < refined (' + pound(mix.raw.perHour) + ' < ' + pound(mix.sorted.perHour) + ' < ' + pound(mix.refine.perHour) + ')');
  verdict(ALL.every((kd) => per.raw[kd].perHour < per.sorted[kd].perHour && per.sorted[kd].perHour < per.refine[kd].perHour), 'the same holds for every kind alone');
  verdict(ALL.every((kd) => per.refine[kd].cash > per.sorted[kd].cash && per.sorted[kd].cash > per.raw[kd].cash), 'total cash from the same pile rises at every step');
  verdict(mix.refine.hours > mix.sorted.hours && mix.sorted.hours > mix.raw.hours, 'and so does the robot time: extra value is earned, never free');
  verdict(mix.refine.waste > mix.sorted.waste && mix.sorted.waste > mix.raw.waste, 'and so does the waste (' + mix.raw.waste + ' < ' + mix.sorted.waste + ' < ' + mix.refine.waste + ' units)');
  // the early build cash part should take a sensible number of robot hours to earn by selling: not instant, not never (a feel check, TUNING)
  verdict(rows.every((r) => r.earnA > 0.2), 'selling raw never pays a build\'s cash part in under 12 robot minutes');
  console.log(FAILS ? '\n' + FAILS + ' BALANCE RULE(S) FAILED' : '\nALL BALANCE RULES HOLD (placeholders, unplayed)');
  process.exit(FAILS ? 1 : 0);
}
main().catch((e) => { console.error('FAIL: the simulation crashed: ' + (e && e.stack || e)); process.exit(1); });
