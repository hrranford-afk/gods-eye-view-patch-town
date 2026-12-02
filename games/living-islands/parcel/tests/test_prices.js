// Locked test for PART 1 (prices.js): the catalogue table and the pure money maths. Do not edit to make a broken version pass.
// Pure: no files, no network, no timers, no built-in random.
// The numbers below are hard-coded on purpose: this test does NOT read gift_day.js. A later check must compare them with the game.
const P = require('../prices.js');
process.on('uncaughtException', (e) => { console.error('FAIL: the test crashed: ' + (e && e.message)); process.exit(1); });
function check(ok, why) { if (!ok) { console.error('FAIL: ' + why); process.exit(1); } }
const J = (o) => JSON.stringify(o);
function throws(fn) { try { fn(); } catch (e) { return e instanceof Error && e.name === 'Error' && typeof e.message === 'string' && e.message.length >= 8; } return false; }
let groups = 0;
function pass(msg) { groups++; console.log('PASS: ' + msg); }

check(P && ['catalogue', 'entry', 'cost', 'split', 'affordable', 'refund', 'etaFor', 'weatherDelay', 'contents', 'crateId', 'partIds', 'crateLabel', 'clockText', 'pound', 'isId', 'isWhole'].every((k) => typeof P[k] === 'function'),
  'catalogue, entry, cost, split, affordable, refund, etaFor, weatherDelay, contents, crateId, partIds, crateLabel, clockText, pound, isId and isWhole must be exported');
check(!Object.keys(P).some((k) => /tick|update|timer|random|now|clock$|^set|^add|^give|^grant|^mint/i.test(k)), 'prices must export no timer, random, clock or way to make money: ' + Object.keys(P).join(','));

// ---------------------------------------------------------------- constants copied from the game (hard-coded here)
{
  check(P.START_CASH === 60000 && P.START_CREDIT === 940000, 'START_CASH must be 60000 and START_CREDIT 940000');
  check(P.CREDIT_PERCENT === 80 && P.CASH_PERCENT === 20, 'CREDIT_PERCENT must be 80 and CASH_PERCENT 20');
  check(P.MAX_WEATHER_DELAYS === 2, 'MAX_WEATHER_DELAYS must be 2');
  check(P.DAY_HOURS === 24 && P.ARRIVAL_HOUR === 7 && P.WEEK_HOURS === 168, 'DAY_HOURS must be 24, ARRIVAL_HOUR 7 and WEEK_HOURS 168');
  check(J(P.WEATHER_DELAY) === J({ storm: 24, fog: 5, rain: 3, showers: 1, overcast: 0, fair: 0, clear: 0, goldenhour: 0 }), 'WEATHER_DELAY must be storm 24, fog 5, rain 3, showers 1, overcast 0, fair 0, clear 0, goldenhour 0 in that order');
  pass('every number copied from the game has its exact value');
}

// ---------------------------------------------------------------- the table
const TABLE = [
  ['rope', 'Rope, 30 m', 'item', 38, 0], ['tools', 'Tool roll', 'item', 420, 0], ['seeds', 'Seed tin', 'item', 65, 0],
  ['oil', 'Lamp oil', 'item', 54, 0], ['tarp', 'Tarp', 'item', 120, 0], ['pump', 'Hand pump', 'item', 560, 24],
  ['nails', 'Nails, a tin', 'item', 28, 0], ['paint', 'Tin of paint', 'item', 46, 0], ['line', 'Fishing line', 'item', 24, 0],
  ['blanket', 'Wool blanket', 'item', 80, 0],
  ['battery', 'Bigger battery', 'kit', 180, 0], ['solar', 'Solar panel', 'kit', 140, 0],
  ['jetty', 'Jetty (finish the repair)', 'build', 18000, 0], ['cottage', 'Cottage', 'build', 85000, 24],
  ['cistern', 'Rain cistern', 'build', 6000, 0], ['hide', 'Wildlife hide', 'build', 9000, 0], ['kiosk', 'Kiosk', 'build', 42000, 24]
].map((r) => ({ id: r[0], name: r[1], kind: r[2], price: r[3], extra: r[4] }));
const COST = { jetty: { credit: 14400, cash: 3600 }, cottage: { credit: 68000, cash: 17000 }, cistern: { credit: 4800, cash: 1200 }, hide: { credit: 7200, cash: 1800 }, kiosk: { credit: 33600, cash: 8400 } };
const costOf = (e) => (COST[e.id] ? COST[e.id] : { credit: e.price, cash: 0 });

{
  const cat = P.catalogue();
  check(Array.isArray(cat) && cat.length === 17, 'the catalogue must hold exactly 17 entries: ten things, two kits, five builds');
  check(J(cat) === J(TABLE), 'the catalogue must be exactly the game table, in order, with keys id, name, kind, price, extra: got ' + J(cat));
  cat[0].price = 1; cat.pop(); cat.push({ id: 'free' });
  check(J(P.catalogue()) === J(TABLE), 'changing the list the catalogue returned must not change the next answer');
  for (const t of TABLE) {
    check(J(P.entry(t.id)) === J(t), 'entry(' + t.id + ') must be the table row');
    const e = P.entry(t.id); e.price = 0;
    check(P.entry(t.id).price === t.price, 'entry(' + t.id + ') must be a copy');
  }
  for (const bad of ['', 'ROPE', 'rope ', 'free', 'constructor', 'toString', '__proto__', null, undefined, 5, {}, [], true]) check(P.entry(bad) === null, 'entry must answer null for ' + J(bad));
  check(TABLE.filter((t) => t.kind === 'item').length === 10 && TABLE.filter((t) => t.kind === 'kit').length === 2 && TABLE.filter((t) => t.kind === 'build').length === 5, 'there must be 10 items, 2 kits and 5 builds');
  check(P.entry('pump').extra === 24 && P.entry('cottage').extra === 24 && P.entry('kiosk').extra === 24 && P.entry('jetty').extra === 0, 'only the pump, the cottage and the kiosk are slower, by 24 hours');
  pass('the catalogue is the fixed table, returned as copies');
}

// ---------------------------------------------------------------- split
{
  const rows = [[18000, 14400, 3600], [85000, 68000, 17000], [6000, 4800, 1200], [9000, 7200, 1800], [42000, 33600, 8400],
    [0, 0, 0], [1, 1, 0], [2, 2, 0], [3, 2, 1], [4, 3, 1], [5, 4, 1], [7, 6, 1], [12, 10, 2], [15, 12, 3], [25, 20, 5], [1234, 987, 247], [999999, 799999, 200000]];
  for (const [t, cr, ca] of rows) {
    const s = P.split(t);
    check(J(Object.keys(s).sort()) === J(['cash', 'credit']), 'split must answer exactly credit and cash');
    check(s.credit === cr && s.cash === ca, 'split(' + t + ') must be credit ' + cr + ' and cash ' + ca + ', got ' + J(s));
  }
  for (let t = 0; t <= 3000; t++) { const s = P.split(t); check(s.credit + s.cash === t && s.credit === Math.round(t * 0.8) && s.cash >= 0, 'split(' + t + ') must add back to the total with credit rounded from 80 percent'); }
  for (const bad of [-1, 1.5, '5', null, undefined, NaN, Infinity, {}, [], true]) check(throws(() => P.split(bad)), 'split must throw a plain error for ' + J(bad));
  pass('split: 80 percent delivery credit, the rest cash, always adding back to the total');
}

// ---------------------------------------------------------------- cost
{
  for (const t of TABLE) {
    const c = P.cost(t);
    check(J(Object.keys(c).sort()) === J(['cash', 'credit']), 'cost of ' + t.id + ' must have exactly credit and cash');
    check(c.credit === costOf(t).credit && c.cash === costOf(t).cash, 'cost of ' + t.id + ' must be ' + J(costOf(t)) + ', got ' + J(c));
    c.cash = 99;
    check(P.cost(t).cash === costOf(t).cash, 'cost must be a fresh copy each time');
    check(J(P.cost(Object.freeze(Object.assign({}, t)))) === J(costOf(t)), 'cost must work on a frozen entry');
  }
  const forged = [
    ['a lower price', Object.assign({}, TABLE[0], { price: 1 })], ['a higher price', Object.assign({}, TABLE[0], { price: 39 })], ['a changed name', Object.assign({}, TABLE[1], { name: 'Tool roll!' })],
    ['a changed kind', Object.assign({}, TABLE[1], { kind: 'build' })], ['a changed extra', Object.assign({}, TABLE[1], { extra: 24 })], ['an extra field', Object.assign({}, TABLE[1], { free: true })],
    ['a missing field', { id: 'rope', name: 'Rope, 30 m', kind: 'item', price: 38 }], ['an unknown id', Object.assign({}, TABLE[0], { id: 'gold' })], ['a text price', Object.assign({}, TABLE[0], { price: '38' })],
    ['a build at an item price', Object.assign({}, TABLE[12], { price: 18 })], ['null', null], ['the id as text', 'rope'], ['a number', 5], ['a list', []], ['an empty object', {}]
  ];
  for (const [name, f] of forged) check(throws(() => P.cost(f)), 'cost must refuse ' + name);
  check(P.cost(P.entry('cottage')).cash === 17000 && P.cost(P.entry('cottage')).credit === 68000, 'a cottage costs 68000 credit and 17000 cash');
  pass('cost: items and kits are all delivery credit, builds are split, a forged entry is refused');
}

// ---------------------------------------------------------------- affordable
{
  for (const t of TABLE) {
    const c = costOf(t);
    const exact = P.affordable({ cash: c.cash, credit: c.credit }, t);
    check(exact.ok === true && exact.why === '' && J(exact.cost) === J(c), 'exactly enough money must be affordable for ' + t.id + ', got ' + J(exact));
    const noCredit = P.affordable({ cash: c.cash + 1000, credit: c.credit - 1 }, t);
    check(noCredit.ok === false && noCredit.why === 'Not enough delivery credit. You have ' + P.pound(c.credit - 1) + '.' && J(noCredit.cost) === J(c), 'one pound short of credit must be refused with the credit reason for ' + t.id + ', got ' + J(noCredit));
    if (c.cash > 0) {
      const noCash = P.affordable({ cash: c.cash - 1, credit: c.credit + 1000 }, t);
      check(noCash.ok === false && noCash.why === 'Not enough cash. You have ' + P.pound(c.cash - 1) + '.', 'one pound short of cash must be refused with the cash reason for ' + t.id + ', got ' + J(noCash));
    } else {
      check(P.affordable({ cash: 0, credit: c.credit }, t).ok === true, 'a thing paid in credit needs no cash: ' + t.id);
    }
    check(P.affordable({ cash: P.START_CASH, credit: P.START_CREDIT }, t).ok === true, 'the starting funds must cover ' + t.id);
  }
  check(P.affordable({ cash: 0, credit: 0 }, P.entry('rope')).why === 'Not enough delivery credit. You have £0.', 'no money at all reads "Not enough delivery credit. You have £0."');
  check(P.affordable({ cash: 5, credit: 5 }, P.entry('cottage')).why === 'Not enough cash. You have £5.', 'cash is checked before credit when both are short');
  check(P.affordable({ cash: 1, credit: 1234567 }, P.entry('jetty')).why === 'Not enough cash. You have £1.', 'a short build reads the cash shortage');
  check(P.affordable({ cash: 99999, credit: 1234 }, P.entry('jetty')).why === 'Not enough delivery credit. You have £1,234.', 'pounds are written with commas');
  const funds = Object.freeze({ cash: 100, credit: 100 }), ent = Object.freeze(P.entry('tarp'));
  check(P.affordable(funds, ent).ok === false && funds.cash === 100 && funds.credit === 100, 'affordable must not change the funds');
  const r = P.affordable({ cash: 0, credit: 500 }, P.entry('tools')); r.cost.credit = 0;
  check(P.affordable({ cash: 0, credit: 500 }, P.entry('tools')).cost.credit === 420, 'affordable must return a fresh cost');
  for (const bad of [null, undefined, 5, 'x', [], {}, { cash: 1 }, { credit: 1 }, { cash: -1, credit: 5 }, { cash: 5, credit: -1 }, { cash: 1.5, credit: 5 }, { cash: '5', credit: 5 }, { cash: 5, credit: NaN }, { cash: Infinity, credit: 5 }])
    check(throws(() => P.affordable(bad, P.entry('rope'))), 'affordable must throw for the funds ' + J(bad));
  check(throws(() => P.affordable({ cash: 10, credit: 10 }, Object.assign({}, P.entry('rope'), { price: 1 }))), 'affordable must refuse a forged price rather than let it through');
  check(throws(() => P.affordable({ cash: 10, credit: 10 }, null)) && throws(() => P.affordable({ cash: 10, credit: 10 }, 'rope')), 'affordable must refuse a missing entry');
  pass('affordable: exact boundary for every entry, plain reasons in the game words, nothing changed');
}

// ---------------------------------------------------------------- refund
{
  for (const t of TABLE) {
    const c = P.cost(t), r = P.refund(c);
    check(J(r) === J({ cash: c.cash, credit: c.credit }) && r !== c, 'refund of ' + t.id + ' must be exactly what was paid, as a new object, got ' + J(r));
  }
  check(J(P.refund({ cash: 3600, credit: 14400 }, { cash: 600, credit: 0 })) === J({ cash: 3000, credit: 14400 }), 'refund must give back only what is left after an earlier refund');
  check(J(P.refund({ cash: 3600, credit: 14400 }, { cash: 3600, credit: 14400 })) === J({ cash: 0, credit: 0 }), 'refund after a full refund must be nothing, never more');
  check(throws(() => P.refund({ cash: 5, credit: 5 }, { cash: 6, credit: 0 })) && throws(() => P.refund({ cash: 5, credit: 5 }, { cash: 0, credit: 6 })), 'refund must refuse to give back more than was paid');
  for (const bad of [null, 5, {}, { cash: 1 }, { cash: -1, credit: 0 }, { cash: 0.5, credit: 0 }, { cash: '1', credit: 0 }]) check(throws(() => P.refund(bad)), 'refund must throw for the payment ' + J(bad));
  check(throws(() => P.refund({ cash: 1, credit: 1 }, { cash: -1, credit: 0 })) && throws(() => P.refund({ cash: 1, credit: 1 }, 'all')), 'refund must throw for a bad refund-so-far');
  const paid = Object.freeze({ cash: 7, credit: 9 });
  check(J(P.refund(paid, Object.freeze({ cash: 1, credit: 2 }))) === J({ cash: 6, credit: 7 }), 'refund must work on frozen data');
  pass('refund: exactly the payment, never more');
}

// ---------------------------------------------------------------- etaFor, weatherDelay
{
  const rows = [[5, 0, 31], [0, 0, 31], [23.9, 0, 31], [24, 0, 55], [47.99, 0, 55], [48, 0, 79], [5, 24, 55], [100.5, 24, 151], [7, 0, 31], [8, 5, 36]];
  for (const [h, x, want] of rows) check(P.etaFor(h, x) === want, 'etaFor(' + h + ', ' + x + ') must be ' + want + ', got ' + P.etaFor(h, x));
  for (const t of TABLE) check(P.etaFor(5, t.extra) === 31 + t.extra, 'an order at hour 5 for ' + t.id + ' arrives at hour ' + (31 + t.extra));
  for (const bad of [-1, NaN, Infinity, '5', null, undefined, {}]) check(throws(() => P.etaFor(bad, 0)), 'etaFor must throw for the hour ' + J(bad));
  for (const bad of [-1, 1.5, '0', null, NaN, Infinity]) check(throws(() => P.etaFor(5, bad)), 'etaFor must throw for the extra ' + J(bad));
  check(throws(() => P.etaFor(5)), 'etaFor needs the extra hours');
  const W = { storm: 24, fog: 5, rain: 3, showers: 1, overcast: 0, fair: 0, clear: 0, goldenhour: 0 };
  for (const k of Object.keys(W)) check(P.weatherDelay(k) === W[k], 'weatherDelay(' + k + ') must be ' + W[k]);
  for (const bad of ['hail', 'STORM', ' storm', '', 'constructor', 'toString', '__proto__', null, undefined, 3, {}, []]) check(throws(() => P.weatherDelay(bad)), 'weatherDelay must throw for ' + J(bad));
  P.WEATHER_DELAY.storm = 0;
  check(P.weatherDelay('storm') === 24, 'changing the exported weather table must not change the answers');
  pass('etaFor and weatherDelay use the game numbers');
}

// ---------------------------------------------------------------- contents and ids
{
  const C = {
    rope: ['rope coil'], tools: ['saw', 'hammer', 'plane', 'knife'], seeds: ['seed tin'], oil: ['lamp oil tin'], tarp: ['tarp'], pump: ['hand pump'], nails: ['nail tin'], paint: ['paint tin'],
    line: ['fishing line', 'hooks', 'floats'], blanket: ['wool blanket'], battery: ['battery pack'], solar: ['solar panel'],
    jetty: ['jetty planks', 'jetty rope'], cottage: ['cottage frame'], cistern: ['cistern tank'], hide: ['hide boards'], kiosk: ['kiosk frame']
  };
  for (const t of TABLE) {
    check(J(P.contents(t.id)) === J(C[t.id]), 'contents of ' + t.id + ' must be ' + J(C[t.id]) + ', got ' + J(P.contents(t.id)));
    P.contents(t.id).push('free');
    check(P.contents(t.id).length === C[t.id].length, 'contents must be a fresh copy');
    const ids = P.partIds('o7', t.id);
    check(J(ids) === J(C[t.id].map((n, i) => 'o7-p' + (i + 1))), 'partIds of ' + t.id + ' must be o7-p1, o7-p2 and so on, got ' + J(ids));
  }
  check(throws(() => P.contents('gold')) && throws(() => P.contents('constructor')) && throws(() => P.contents(null)) && throws(() => P.partIds('o1', 'gold')), 'contents and partIds must throw for an unknown entry');
  check(P.crateId('o7') === 'o7-crate' && P.crateId('A_b-9') === 'A_b-9-crate', 'crateId must be the order id then -crate');
  check(P.crateLabel('o7', 'rope') === 'Order o7: Rope, 30 m' && P.crateLabel('x', 'cottage') === 'Order x: Cottage', 'a crate is labelled "Order <id>: <name>"');
  const long = 'a'.repeat(40);
  for (const bad of ['', 'a b', 'a:b', 'a/b', 'a.b', 'a'.repeat(41), null, undefined, 5, {}, ['o1']]) {
    check(throws(() => P.crateId(bad)) && throws(() => P.partIds(bad, 'rope')) && throws(() => P.crateLabel(bad, 'rope')), 'crateId, partIds and crateLabel must throw for the id ' + J(bad));
    check(P.isId(bad) === false, 'isId must be false for ' + J(bad));
  }
  check(P.isId('o1') && P.isId('A-b_9') && P.isId(long) && P.isId('7'), 'isId must accept plain ids up to 40 characters');
  check(throws(() => P.crateLabel('o1', 'gold')), 'crateLabel must throw for an unknown entry');
  check(P.isWhole(0) && P.isWhole(7) && !P.isWhole(-1) && !P.isWhole(1.5) && !P.isWhole('1') && !P.isWhole(NaN) && !P.isWhole(null), 'isWhole must be true only for whole numbers of zero or more');
  pass('contents, part ids, crate ids and labels');
}

// ---------------------------------------------------------------- words
{
  check(P.clockText(31) === 'day 2, 07:00' && P.clockText(5) === 'day 1, 05:00' && P.clockText(0) === 'day 1, 00:00' && P.clockText(31.5) === 'day 2, 07:30' && P.clockText(48) === 'day 3, 00:00' && P.clockText(167) === 'day 7, 23:00', 'clockText must read "day 2, 07:00" style');
  for (const bad of [-1, NaN, '5', null, Infinity]) check(throws(() => P.clockText(bad)), 'clockText must throw for ' + J(bad));
  check(P.pound(0) === '£0' && P.pound(1234567) === '£1,234,567' && P.pound(940000) === '£940,000' && P.pound(-5) === '-£5' && P.pound(999) === '£999' && P.pound(1000) === '£1,000', 'pound must write money like £1,234');
  pass('clockText and pound');
}

console.log('PASS: ' + groups + ' test groups passed');
