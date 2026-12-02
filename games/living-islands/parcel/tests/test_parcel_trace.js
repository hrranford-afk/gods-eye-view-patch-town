// Trace test (repo only, not part of the order): one real order, a hand pump, from the catalogue to a used part, with the exact money,
// order state, crate place, yard bay and part places after every step; then the same chain with a save and restore after every step;
// then a restore from every step followed by the rest of the chain, for both endings (the part is used, or the order is cancelled before shipping).
// Do not edit to make a broken version pass.
const P = require('../prices.js');
const O = require('../order_ledger.js');
const C = require('../crate.js');
process.on('uncaughtException', (e) => { console.error('FAIL: the test crashed: ' + (e && e.message)); process.exit(1); });
function check(ok, why) { if (!ok) { console.error('FAIL: ' + why); process.exit(1); } }
const J = (o) => JSON.stringify(o);
function throws(fn) { try { fn(); } catch (e) { return e; } return null; }

const W = { load: { tenderLoaded: true }, arrive: { tenderAtDock: true }, unload: { tenderAtDock: true, itemSupportedOnDock: true }, carry: { bayClear: true, itemSupportedInBay: true }, open: { lidOpen: true }, use: { partAtSite: true, partFitted: true }, delay: { boatCannotLand: true } };
Object.values(W).forEach(Object.freeze); Object.freeze(W);
// the pump costs 560 credit and arrives a day late (hour 55 when ordered at hour 5)
const FULL = { cash: 60000, credit: 940000 }, PAID = { cash: 60000, credit: 939440 };
// each step: [name, call, money, order state, crate place (null = no crate), bay, part places (id -> place, only parts that exist), types of the last yard log entry]
const COMMON = [
  ['create', (Y) => Y, FULL, null, null, [], {}, 'start'],
  ['order', (Y) => Y.placeOrder({ orderId: 'p1', entryId: 'pump', hour: 5, cause: 'a hand pump for the cistern' }), PAID, 'placed', null, [], {}, 'start']
];
const SHIPPED = [
  ['load', (Y) => Y.loadTender({ orderId: 'p1', hour: 8, witness: W.load, cause: 'crate on the tender' }), PAID, 'in_transit', 'tender', [], {}, 'load'],
  ['delay', (Y) => Y.delay({ orderId: 'p1', hour: 55, weather: 'showers', witness: W.delay, cause: 'a shower, the boat waits' }), PAID, 'delayed', 'tender', [], {}, 'load'],
  ['arrive', (Y) => Y.arrive({ orderId: 'p1', hour: 56, witness: W.arrive, cause: 'tender at the dock' }), PAID, 'arrived', 'tender', [], {}, 'arrive'],
  ['unload', (Y) => Y.unloadCrate({ orderId: 'p1', hour: 57, witness: W.unload, cause: 'lifted onto the dock' }), PAID, 'unloaded', 'dock', [], {}, 'unload'],
  ['carry', (Y) => Y.carryToYard({ orderId: 'p1', witness: W.carry, cause: 'barrowed to the yard bay' }), PAID, 'unloaded', 'yard_bay', ['p1-crate'], {}, 'carry'],
  ['open', (Y) => Y.openCrate({ orderId: 'p1', hour: 58, witness: W.open, cause: 'lid prised open' }), PAID, 'opened', 'yard_bay', ['p1-crate', 'p1-p1'], { 'p1-p1': 'yard_bay' }, 'open'],
  ['use', (Y) => Y.usePart({ partId: 'p1-p1', useId: 'fit-pump', witness: W.use, cause: 'pump fitted to the cistern' }), PAID, 'opened', 'yard_bay', ['p1-crate'], { 'p1-p1': 'used' }, 'use']
];
const CANCELLED = [
  ['cancel', (Y) => Y.cancelOrder({ orderId: 'p1', hour: 6, cause: 'changed my mind' }), FULL, 'cancelled', null, [], {}, 'start']
];
const ENDINGS = { used: COMMON.concat(SHIPPED), cancelled: COMMON.concat(CANCELLED) };
const LOG_TYPES = { used: ['start', 'load', 'arrive', 'unload', 'carry', 'open', 'use'], cancelled: ['start'] };

function verify(Y, step, ending, label) {
  const [name, , money, state, place, bay, parts, lastType] = step;
  check(J(Y.money()) === J(money), label + ' / ' + name + ': the money must be ' + J(money) + ', got ' + J(Y.money()));
  const o = Y.order('p1');
  check((o ? o.state : null) === state, label + ' / ' + name + ': the order must be ' + state + ', got ' + (o && o.state));
  check((Y.crate('p1-crate') ? Y.crate('p1-crate').place : null) === place, label + ' / ' + name + ': the crate must be ' + place);
  check(J(Y.bay()) === J(bay), label + ' / ' + name + ': the yard bay must hold ' + J(bay) + ', got ' + J(Y.bay()));
  const got = {}; Y.parts().forEach((p) => { got[p.id] = p.place; });
  check(J(got) === J(parts), label + ' / ' + name + ': the parts must be at ' + J(parts) + ', got ' + J(got));
  const inside = Y.crates().reduce((a, c) => a + c.contains.length, 0), expectInside = place && state !== 'opened' ? 1 : 0;
  check(inside === expectInside, label + ' / ' + name + ': ' + expectInside + ' part id(s) must still be inside the closed crate, got ' + inside);
  check(Y.log()[Y.log().length - 1].type === lastType && LOG_TYPES[ending].indexOf(lastType) >= 0, label + ' / ' + name + ': the last yard log entry must be ' + lastType);
  check(Y.log().every((e, i) => e.n === i + 1) && Y.moneyLog().every((e, i) => e.n === i + 1), label + ' / ' + name + ': both logs must be numbered with no gaps');
  check(C.audit(Y) === true, label + ' / ' + name + ': audit must pass');
}
function snap(Y) { return J(Y.snapshot()); }

for (const ending of Object.keys(ENDINGS)) {
  const steps = ENDINGS[ending];
  // 1. straight through
  let Y = C.createYard({ cause: 'trace yard' });
  const snaps = [];
  for (const s of steps) { s[1](Y); verify(Y, s, ending, ending + ' straight'); snaps.push(snap(Y)); }
  const final = snaps[snaps.length - 1];
  // 2. save and restore after every step, keep going on the restored copy
  Y = C.createYard({ cause: 'trace yard' });
  steps.forEach((s, i) => {
    s[1](Y); Y = C.restoreYard(JSON.parse(snap(Y)));
    verify(Y, s, ending, ending + ' restored after each step');
    check(snap(Y) === snaps[i], ending + ' / ' + s[0] + ': restoring after each step must give the same yard as going straight through');
  });
  check(snap(Y) === final, ending + ': the chain with a restore after every step must end identical');
  // 3. restore from step k, then run the rest
  for (let k = 0; k < steps.length; k++) {
    let R = C.createYard({ cause: 'trace yard' });
    for (let i = 0; i <= k; i++) steps[i][1](R);
    R = C.restoreYard(JSON.parse(snap(R)));
    for (let i = k + 1; i < steps.length; i++) { steps[i][1](R); verify(R, steps[i], ending, ending + ' restored at ' + steps[k][0]); }
    check(snap(R) === final, ending + ': a restore at "' + steps[k][0] + '" followed by the rest of the chain must end identical');
    // a resent step after the restore changes nothing
    const before = snap(R);
    const err = throws(() => steps[Math.max(1, k)][1](R));
    check(err === null || (err instanceof Error && err.name === 'Error'), ending + ' / ' + steps[k][0] + ': a resent step must be answered or refused with a plain error');
    check(snap(R) === before, ending + ' / ' + steps[k][0] + ': a resent step must change nothing');
  }
}
// the ledger alone follows the same money at every step
{
  const L = O.createLedger({ cause: 'trace ledger' });
  const e = P.entry('pump');
  check(J(P.cost(e)) === J({ credit: 560, cash: 0 }) && P.etaFor(5, e.extra) === 55, 'the pump costs 560 credit and is due at hour 55 when ordered at hour 5');
  L.placeOrder({ orderId: 'p1', entryId: 'pump', hour: 5, cause: 'x' });
  check(J(L.money()) === J(PAID) && L.order('p1').due === 55, 'the ledger debits 560 once and the pump is due at hour 55');
}
console.log('PASS: trace: 2 endings, each straight through, restored after every step, and restored at every step then carried on');
