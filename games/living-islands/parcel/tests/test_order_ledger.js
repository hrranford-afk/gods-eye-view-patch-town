// Locked test for PART 2 (order_ledger.js): the in-game money ledger and the life of every catalogue order. Do not edit to make a broken version pass.
// Loads only prices.js and order_ledger.js. Pure: no files, no network, no timers, no built-in random (a seeded generator lives inside this file).
// The numbers are hard-coded on purpose: this test does NOT read gift_day.js. A later check must compare them with the game.
const P = require('../prices.js');
const O = require('../order_ledger.js');
process.on('uncaughtException', (e) => { console.error('FAIL: the test crashed: ' + (e && e.message)); process.exit(1); });
function check(ok, why) { if (!ok) { console.error('FAIL: ' + why); process.exit(1); } }
const J = (o) => JSON.stringify(o);
const cp = (o) => JSON.parse(JSON.stringify(o));
function throws(fn) { try { fn(); } catch (e) { return e instanceof Error && e.name === 'Error' && typeof e.message === 'string' && e.message.length >= 8; } return false; }
let groups = 0;
function pass(msg) { groups++; console.log('PASS: ' + msg); }

check(O && ['createLedger', 'restoreLedger', 'audit'].every((k) => typeof O[k] === 'function'), 'createLedger, restoreLedger and audit must be exported');
check(J(O.STATES) === J(['placed', 'in_transit', 'delayed', 'arrived', 'unloaded', 'opened', 'cancelled']), 'STATES must be placed, in_transit, delayed, arrived, unloaded, opened, cancelled in that order');
check(J(O.TYPES) === J(['start', 'order', 'cancel', 'ship', 'delay', 'arrive', 'unload', 'opened']), 'TYPES must be start, order, cancel, ship, delay, arrive, unload, opened in that order');

// ---------- witnesses (frozen: the ledger must never write to a witness it is given) ----------
const WS = { ship: { tenderLoaded: true }, delay: { boatCannotLand: true }, arrive: { tenderAtDock: true }, unload: { crateUnloaded: true }, opened: { crateOpen: true } };
Object.values(WS).forEach(Object.freeze); Object.freeze(WS);
const KEY = { ship: 'tenderLoaded', delay: 'boatCannotLand', arrive: 'tenderAtDock', unload: 'crateUnloaded', opened: 'crateOpen' };
const START = { cash: P.START_CASH, credit: P.START_CREDIT };
const COST = { jetty: { credit: 14400, cash: 3600 }, cottage: { credit: 68000, cash: 17000 }, cistern: { credit: 4800, cash: 1200 }, hide: { credit: 7200, cash: 1800 }, kiosk: { credit: 33600, cash: 8400 } };
const ENTRIES = P.catalogue();
const costOf = (e) => (COST[e.id] || { credit: e.price, cash: 0 });
const mk = (o) => O.createLedger(o === undefined ? { cause: 'test ledger' } : o);
function place(L, id, entry, hour) { return L.placeOrder(Object.freeze({ orderId: id, entryId: entry || 'rope', hour: hour === undefined ? 5 : hour, cause: 'test order' })); }
function step(L, op, id, hour, extra, w) {
  const a = Object.assign({ orderId: id, hour, cause: 'test ' + op }, extra || {});
  if (KEY[op] && w !== 'none') a.witness = w === undefined ? WS[op] : w;
  return L[op === 'opened' ? 'open' : op](Object.freeze(a));
}
const snapOf = (L) => J(L.snapshot());
function refuse(L, fn, why) {
  const before = snapOf(L), n = L.log().length;
  check(throws(fn), why + ': must be refused with a plain Error');
  check(snapOf(L) === before && L.log().length === n, why + ': a refused call must change nothing and write nothing in the log');
}
// bring order 'o1' (a rope, placed at hour 5, due at 31) to a given state
const CHAIN = ['placed', 'in_transit', 'arrived', 'unloaded', 'opened'];
function to(L, state, id) {
  id = id || 'o1';
  if (!L.order(id)) place(L, id, 'rope', 5);
  const o = () => L.order(id);
  if (state === 'placed') return;
  step(L, 'ship', id, 6);
  if (state === 'in_transit') return;
  if (state === 'delayed') { step(L, 'delay', id, 31, { weather: 'storm' }); return; }
  step(L, 'arrive', id, 31);
  if (state === 'arrived') return;
  step(L, 'unload', id, 32);
  if (state === 'unloaded') return;
  step(L, 'opened', id, 33);
}
let seed = 12345;
const rnd = () => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return seed / 4294967296; };
const pick = (a) => a[Math.floor(rnd() * a.length)];

// ===================================================================== creating the ledger
{
  const L = mk();
  check(J(L.money()) === J(START), 'a new ledger must hold 60000 cash and 940000 delivery credit, got ' + J(L.money()));
  check(J(L.orders()) === J([]) && L.order('o1') === null && L.order(5) === null && L.order(undefined) === null, 'a new ledger has no orders');
  const lg = L.log();
  check(lg.length === 1 && J(lg[0]) === J({ n: 1, type: 'start', cash: 60000, credit: 940000, cause: 'test ledger' }), 'a new ledger must write one start entry that carries the opening funds, got ' + J(lg));
  check(O.createLedger().log()[0].cause.trim().length > 3 && J(O.createLedger().money()) === J(START), 'a ledger made with no arguments must work and name its own cause');
  const small = O.createLedger({ cash: 5, credit: 100, cause: 'tiny' });
  check(J(small.money()) === J({ cash: 5, credit: 100 }) && J(small.log()[0]) === J({ n: 1, type: 'start', cash: 5, credit: 100, cause: 'tiny' }), 'opening funds may be chosen');
  check(J(O.createLedger({ cash: 0, credit: 0, cause: 'zero' }).money()) === J({ cash: 0, credit: 0 }), 'opening funds of zero are allowed');
  check(J(O.createLedger({ credit: 7, cause: 'half' }).money()) === J({ cash: 60000, credit: 7 }) && J(O.createLedger({ cash: 7, cause: 'half' }).money()) === J({ cash: 7, credit: 940000 }), 'a missing opening amount is the starting amount');
  for (const bad of [{ cash: -1 }, { credit: -1 }, { cash: 1.5 }, { credit: '5' }, { cash: NaN }, { credit: Infinity }, { cash: null }, { credit: null }, { cause: '' }, { cause: '   ' }, { cause: 5 }, null, 'rich', 5])
    check(throws(() => O.createLedger(bad)), 'createLedger must throw for ' + J(bad));
  const s = L.snapshot();
  check(s.version === 1 && s.cash === 60000 && s.credit === 940000 && Array.isArray(s.orders) && Array.isArray(s.log), 'a snapshot has version 1, the money, the orders and the log');
  check(J(Object.keys(s).sort()) === J(['cash', 'credit', 'log', 'orders', 'version']), 'a snapshot has exactly version, cash, credit, orders and log');
  pass('createLedger: the starting funds and the opening log entry');
}

// ===================================================================== placing an order debits once
{
  for (const e of ENTRIES) {
    const L = mk(), c = costOf(e);
    const r = place(L, 'o1', e.id, 5);
    check(r.ok === true && r.replayed === false && r.state === 'placed', 'placing ' + e.id + ' must answer ok, not replayed, state placed, got ' + J(r));
    check(J(L.money()) === J({ cash: START.cash - c.cash, credit: START.credit - c.credit }), 'ordering ' + e.id + ' must debit exactly ' + J(c) + ', got ' + J(L.money()));
    const want = { id: 'o1', entry: e.id, cost: { credit: c.credit, cash: c.cash }, placed: 5, due: 31 + e.extra, delays: 0, delayH: 0, state: 'placed', reason: '', hour: 5 };
    check(J(L.order('o1')) === J(want), 'the order for ' + e.id + ' must read ' + J(want) + ', got ' + J(L.order('o1')));
    check(J(L.log()[1]) === J({ n: 2, type: 'order', order: 'o1', entry: e.id, hour: 5, cash: -c.cash, credit: -c.credit, cause: 'test order' }), 'the log entry for ordering ' + e.id + ' is wrong: ' + J(L.log()[1]));
    check(L.log().length === 2 && J(L.orders()) === J([want]), 'one order and one new log entry');
  }
  const L = mk(); place(L, 'o1', 'rope', 23.9); place(L, 'o2', 'rope', 24); place(L, 'o3', 'pump', 100.5);
  check(L.order('o1').due === 31 && L.order('o2').due === 55 && L.order('o3').due === 151, 'the due hour is next morning at 07:00 plus the extra hours (31, 55, 151)');
  check(J(L.orders().map((o) => o.id)) === J(['o1', 'o2', 'o3']), 'orders must be listed sorted by id');
  const M = mk(); place(M, 'zz', 'rope'); place(M, 'aa', 'rope'); place(M, 'mm', 'rope');
  check(J(M.orders().map((o) => o.id)) === J(['aa', 'mm', 'zz']), 'orders must be sorted by id, not by time');
  pass('placeOrder: the exact debit for every catalogue entry, the due hour, one log entry');
}

// ===================================================================== an order id is the idempotency key
{
  const L = mk();
  place(L, 'o1', 'cottage', 5);
  const after = J(L.money()), snap = snapOf(L);
  for (let i = 0; i < 5; i++) {
    const r = place(L, 'o1', 'cottage', 5 + i * 3);
    check(r.ok === true && r.replayed === true && r.state === 'placed', 'placing the same order again must answer ok and replayed, got ' + J(r));
  }
  check(J(L.money()) === after && snapOf(L) === snap, 'a replayed order must debit nothing and change nothing, even with another hour');
  // a replay after the order has moved on, after a save and restore, and after a cancel
  const R = O.restoreLedger(cp(L.snapshot()));
  check(place(R, 'o1', 'cottage', 5).replayed === true && snapOf(R) === snap, 'a replay after save and restore must not debit again');
  to(L, 'in_transit');
  const s2 = snapOf(L);
  check(place(L, 'o1', 'cottage', 5).state === 'in_transit' && snapOf(L) === s2, 'a replay of a shipped order must change nothing and report its state');
  const C = mk(); place(C, 'c1', 'tools'); C.cancelOrder({ orderId: 'c1', hour: 6, cause: 'changed mind' });
  const sc = snapOf(C);
  check(place(C, 'c1', 'tools').state === 'cancelled' && snapOf(C) === sc && J(C.money()) === J(START), 'a replay of a cancelled order must not debit it again and must say it is cancelled');
  refuse(L, () => place(L, 'o1', 'rope', 5), 'the same order id for a different entry');
  refuse(C, () => place(C, 'c1', 'tarp', 5), 'a cancelled order id used for something else');
  for (const bad of ['', 'a b', 'a:b', 'a'.repeat(41), null, undefined, 5, {}]) refuse(L, () => L.placeOrder({ orderId: bad, entryId: 'rope', hour: 5, cause: 'x' }), 'order id ' + J(bad));
  // a save and restore in the middle of a stream of replays
  const S = mk(); let cur = S;
  for (let i = 0; i < 6; i++) { place(cur, 'o9', 'tools', 5); cur = O.restoreLedger(cp(cur.snapshot())); }
  check(cur.money().credit === START.credit - 420 && cur.log().length === 2 && cur.orders().length === 1, 'six placements of one order id with a restore between each must debit once');
  pass('an order id is the idempotency key: replays, restores, reloads and cancels never debit twice');
}

// ===================================================================== you cannot order what you cannot afford
{
  const L = O.createLedger({ cash: 0, credit: 100, cause: 'small purse' });
  check(place(L, 'a', 'rope').ok && place(L, 'b', 'rope').ok, 'two ropes at 38 fit in 100 credit');
  check(J(L.money()) === J({ cash: 0, credit: 24 }), 'after two ropes 24 credit is left');
  refuse(L, () => place(L, 'c', 'rope'), 'a third rope with 24 credit left');
  refuse(L, () => place(L, 'd', 'tarp'), 'a tarp with 24 credit left');
  check(place(L, 'e', 'line').ok && L.money().credit === 0, 'fishing line at exactly 24 uses the last credit');
  refuse(L, () => place(L, 'f', 'line'), 'anything with no credit left');
  try { place(L, 'f', 'line'); } catch (e) { check(e.message.indexOf('Not enough delivery credit. You have £0.') >= 0, 'the refusal must say why in plain words, got "' + e.message + '"'); }
  const B = O.createLedger({ cash: 3599, credit: 940000, cause: 'short of cash' });
  refuse(B, () => place(B, 'j', 'jetty'), 'a jetty with 3599 cash');
  try { place(B, 'j', 'jetty'); } catch (e) { check(e.message.indexOf('Not enough cash. You have £3,599.') >= 0, 'the cash refusal must say why, got "' + e.message + '"'); }
  check(place(B, 'r', 'rope').ok && B.money().cash === 3599, 'a thing paid in credit needs no cash');
  const E = O.createLedger({ cash: 3600, credit: 14400, cause: 'exact' });
  check(place(E, 'j', 'jetty').ok && J(E.money()) === J({ cash: 0, credit: 0 }), 'exactly enough money buys the jetty and leaves nothing');
  // the starting funds: cash is the limit for cottages (60000 / 17000 is 3)
  const S = mk(); let n = 0;
  for (let i = 0; i < 20; i++) { try { place(S, 'k' + i, 'cottage'); n++; } catch (e) { break; } }
  check(n === 3 && J(S.money()) === J({ cash: 60000 - 51000, credit: 940000 - 204000 }), 'only three cottages fit in the starting cash, got ' + n + ' and ' + J(S.money()));
  refuse(S, () => place(S, 'k9', 'cottage'), 'a fourth cottage');
  check(place(S, 'k10', 'jetty').ok, 'a jetty still fits in the cash left (9000)');
  // unknown entries, bad cause, bad hour
  const F = mk();
  for (const bad of ['gold', '', 'ROPE', null, undefined, 5, 'constructor']) refuse(F, () => F.placeOrder({ orderId: 'z', entryId: bad, hour: 5, cause: 'x' }), 'entry ' + J(bad));
  for (const bad of [-1, NaN, Infinity, '5', null, undefined]) refuse(F, () => F.placeOrder({ orderId: 'z', entryId: 'rope', hour: bad, cause: 'x' }), 'hour ' + J(bad));
  for (const bad of ['', '  ', null, undefined, 5]) refuse(F, () => F.placeOrder({ orderId: 'z', entryId: 'rope', hour: 5, cause: bad }), 'cause ' + J(bad));
  refuse(F, () => F.placeOrder(null), 'no arguments');
  refuse(F, () => F.placeOrder(), 'missing arguments');
  refuse(F, () => F.placeOrder('rope'), 'text arguments');
  // forged price: the entry is chosen by id only, so a price can never be sent in
  const G = mk(); G.placeOrder({ orderId: 'p', entryId: 'tools', price: 1, cost: { cash: 0, credit: 0 }, hour: 5, cause: 'cheap' });
  check(G.money().credit === START.credit - 420, 'a price sent with the order must be ignored: the displayed price is charged');
  pass('affordability: exact boundaries, plain reasons, money never below zero, nothing changed on a refusal');
}

// ===================================================================== cancel: refund exactly the debit, only before shipping
{
  for (const e of ENTRIES) {
    const L = mk(); place(L, 'o1', e.id, 5);
    const r = L.cancelOrder({ orderId: 'o1', hour: 6, cause: 'changed my mind' });
    const c = costOf(e);
    check(r.ok === true && J(r.refund) === J({ cash: c.cash, credit: c.credit }), 'cancelling ' + e.id + ' must report the exact refund ' + J(c) + ', got ' + J(r));
    check(J(L.money()) === J(START), 'cancelling ' + e.id + ' must give back exactly the debit (never more, never less), got ' + J(L.money()));
    check(L.order('o1').state === 'cancelled' && L.order('o1').reason === '' && L.order('o1').hour === 6, 'a cancelled order has state cancelled');
    check(J(L.log()[2]) === J({ n: 3, type: 'cancel', order: 'o1', hour: 6, cash: c.cash, credit: c.credit, cause: 'changed my mind' }), 'the cancel log entry for ' + e.id + ' is wrong: ' + J(L.log()[2]));
    refuse(L, () => L.cancelOrder({ orderId: 'o1', hour: 7, cause: 'again' }), 'cancelling ' + e.id + ' a second time');
    check(J(L.money()) === J(START), 'a second cancel must not refund again');
  }
  for (const st of ['in_transit', 'delayed', 'arrived', 'unloaded', 'opened']) {
    const L = mk(); to(L, st);
    refuse(L, () => L.cancelOrder({ orderId: 'o1', hour: 40, cause: 'too late' }), 'cancelling an order that is ' + st);
  }
  const L = mk(); place(L, 'a', 'cottage'); place(L, 'b', 'tools');
  L.cancelOrder({ orderId: 'a', hour: 5, cause: 'x' });
  check(J(L.money()) === J({ cash: 60000, credit: 940000 - 420 }) && L.order('b').state === 'placed', 'cancelling one order must not touch another');
  refuse(L, () => L.cancelOrder({ orderId: 'zzz', hour: 5, cause: 'x' }), 'cancelling an unknown order');
  refuse(L, () => L.cancelOrder({ orderId: 'b', hour: 4, cause: 'x' }), 'cancelling before the order was placed');
  refuse(L, () => L.cancelOrder({ orderId: 'b', hour: 'soon', cause: 'x' }), 'cancelling with a text hour');
  refuse(L, () => L.cancelOrder({ orderId: 'b', hour: 6, cause: '' }), 'cancelling with no cause');
  refuse(L, () => L.cancelOrder({ orderId: 5, hour: 6, cause: 'x' }), 'cancelling with a number for an id');
  refuse(L, () => L.cancelOrder(null), 'cancelling with no arguments');
  refuse(L, () => step(L, 'ship', 'a', 6), 'shipping a cancelled order');
  refuse(L, () => step(L, 'arrive', 'a', 40), 'arriving a cancelled order');
  const R = O.restoreLedger(cp(L.snapshot()));
  check(J(R.money()) === J(L.money()) && R.order('a').state === 'cancelled', 'a restore must keep the refund and the cancelled state');
  refuse(R, () => R.cancelOrder({ orderId: 'a', hour: 9, cause: 'x' }), 'cancelling again after a restore');
  pass('cancel: refunds exactly the debit before shipping, once; refused after shipping');
}

// ===================================================================== ship, delay, arrive: the tender's schedule
{
  const L = mk(); place(L, 'o1', 'rope', 5);
  refuse(L, () => step(L, 'arrive', 'o1', 31), 'arriving before shipping');
  refuse(L, () => step(L, 'delay', 'o1', 31, { weather: 'storm' }), 'delaying before shipping');
  refuse(L, () => step(L, 'unload', 'o1', 31), 'unloading before shipping');
  refuse(L, () => step(L, 'opened', 'o1', 31), 'opening before shipping');
  for (const [w, name] of [['none', 'no witness'], [{}, 'an empty witness'], [{ tenderLoaded: false }, 'a false witness'], [{ tenderLoaded: 'true' }, 'text for a witness'], [{ tenderLoaded: 1 }, 'a number for a witness'], [{ tenderLoaded: null }, 'a null witness'], [{ tenderAtDock: true }, 'the wrong witness'], [null, 'a null witness object'], ['yes', 'a text witness']])
    refuse(L, () => step(L, 'ship', 'o1', 6, null, w), 'shipping with ' + name);
  refuse(L, () => step(L, 'ship', 'o1', 4), 'shipping before the order was placed');
  refuse(L, () => step(L, 'ship', 'nope', 6), 'shipping an unknown order');
  refuse(L, () => step(L, 'ship', 'o1', 'soon'), 'shipping with a text hour');
  check(step(L, 'ship', 'o1', 6).ok && L.order('o1').state === 'in_transit' && L.order('o1').hour === 6 && L.inTransit('o1') === true, 'shipping with the witness puts the order in transit');
  check(J(L.log()[2]) === J({ n: 3, type: 'ship', order: 'o1', hour: 6, cash: 0, credit: 0, cause: 'test ship' }), 'the ship log entry is wrong: ' + J(L.log()[2]));
  refuse(L, () => step(L, 'ship', 'o1', 7), 'shipping twice');
  // not due yet: the tender's schedule decides, not a witness
  refuse(L, () => step(L, 'arrive', 'o1', 30.9), 'arriving before the due hour even with the witness');
  refuse(L, () => step(L, 'arrive', 'o1', 0), 'arriving at hour 0');
  for (const [w, name] of [['none', 'no witness'], [{}, 'an empty witness'], [{ tenderAtDock: false }, 'a false witness (the tender could not land)'], [{ tenderAtDock: 'true' }, 'text for a witness'], [{ tenderAtDock: 1 }, 'a number for a witness'], [{ tenderAtDock: undefined }, 'an unknown witness'], [{ boatCannotLand: true }, 'the wrong witness']])
    refuse(L, () => step(L, 'arrive', 'o1', 31, null, w), 'arriving with ' + name);
  check(L.order('o1').state === 'in_transit' && L.inTransit('o1') && /tender/i.test(L.statusText('o1')) && L.statusText('o1').indexOf('day 2, 07:00') >= 0, 'while the tender cannot land the order stays in transit with a visible status, got "' + L.statusText('o1') + '"');
  // nothing ever arrives by itself: time passing in other calls changes nothing
  const before = snapOf(L);
  L.paper(100000); L.paper(31); L.statusText('o1'); L.money(); L.orders(); L.order('o1'); L.log(); L.snapshot();
  O.audit(L);
  check(snapOf(L) === before && L.order('o1').state === 'in_transit', 'no call may move an order along by itself: arrival needs the witness');
  check(step(L, 'arrive', 'o1', 31).ok && L.order('o1').state === 'arrived' && L.order('o1').hour === 31 && L.inTransit('o1') === false && L.order('o1').reason === '', 'arriving at the due hour with the witness puts the order at the dock');
  check(J(L.log()[3]) === J({ n: 4, type: 'arrive', order: 'o1', hour: 31, cash: 0, credit: 0, cause: 'test arrive' }), 'the arrive log entry is wrong');
  refuse(L, () => step(L, 'arrive', 'o1', 32), 'arriving twice');
  refuse(L, () => step(L, 'delay', 'o1', 32, { weather: 'storm' }), 'delaying an order that has arrived');
  check(J(L.money()) === J({ cash: 60000, credit: 940000 - 38 }), 'shipping and arriving move no money');
  pass('ship and arrive: the tender needs its witness and its schedule, never a timer');
}

// ===================================================================== weather delays
{
  const L = mk(); place(L, 'o1', 'rope', 5); step(L, 'ship', 'o1', 6);
  refuse(L, () => step(L, 'delay', 'o1', 30.9, { weather: 'storm' }), 'a delay before the due hour');
  refuse(L, () => step(L, 'delay', 'o1', 31, { weather: 'fair' }), 'a delay in fair weather');
  for (const w of ['clear', 'overcast', 'goldenhour']) refuse(L, () => step(L, 'delay', 'o1', 31, { weather: w }), 'a delay in ' + w + ' weather');
  for (const w of ['hail', 'STORM', '', null, undefined, 5, 'constructor']) refuse(L, () => step(L, 'delay', 'o1', 31, { weather: w }), 'a delay in the weather ' + J(w));
  for (const [w, name] of [['none', 'no witness'], [{ boatCannotLand: false }, 'a false witness'], [{ boatCannotLand: 'true' }, 'text for a witness'], [{}, 'an empty witness'], [{ tenderAtDock: true }, 'the wrong witness']])
    refuse(L, () => step(L, 'delay', 'o1', 31, { weather: 'storm' }, w), 'a delay with ' + name);
  const r = step(L, 'delay', 'o1', 31, { weather: 'storm' });
  check(r.ok === true && r.by === 24, 'a storm delay answers ok and 24 hours');
  const o = L.order('o1');
  check(o.state === 'delayed' && o.due === 55 && o.delays === 1 && o.delayH === 24 && o.hour === 31 && o.placed === 5, 'one storm: delayed, due 55, one delay of 24 hours, got ' + J(o));
  check(o.reason === 'The boat could not land in storm weather: 24 hours late.', 'the visible reason must read "The boat could not land in storm weather: 24 hours late.", got "' + o.reason + '"');
  check(L.inTransit('o1') === true && L.statusText('o1') === o.reason + ' Now due about day 3, 07:00.', 'a delayed order is still in transit and its status shows the reason, got "' + L.statusText('o1') + '"');
  check(J(L.log()[3]) === J({ n: 4, type: 'delay', order: 'o1', hour: 31, weather: 'storm', by: 24, cash: 0, credit: 0, cause: 'test delay' }), 'the delay log entry is wrong: ' + J(L.log()[3]));
  refuse(L, () => step(L, 'arrive', 'o1', 54.9), 'arriving before the delayed due hour');
  refuse(L, () => step(L, 'arrive', 'o1', 31), 'arriving at the old due hour after a delay');
  refuse(L, () => step(L, 'delay', 'o1', 54, { weather: 'rain' }), 'a second delay before the new due hour');
  step(L, 'delay', 'o1', 55, { weather: 'rain' });
  const p = L.order('o1');
  check(p.due === 58 && p.delays === 2 && p.delayH === 27 && p.state === 'delayed' && p.reason === 'The boat could not land in rain weather: 3 hours late.', 'a second delay (rain, 3 hours) must stack: due 58, 2 delays, 27 hours, got ' + J(p));
  refuse(L, () => step(L, 'delay', 'o1', 58, { weather: 'storm' }), 'a third delay (the most is two)');
  refuse(L, () => step(L, 'delay', 'o1', 58, { weather: 'fog' }), 'a third delay in fog');
  refuse(L, () => step(L, 'arrive', 'o1', 57.9), 'arriving before the last due hour');
  check(L.order('o1').state === 'delayed' && L.inTransit('o1'), 'a ship that cannot land keeps the order in transit with its reason');
  refuse(L, () => step(L, 'arrive', 'o1', 58, null, { tenderAtDock: false }), 'arriving when the tender still cannot land');
  step(L, 'arrive', 'o1', 58);
  check(L.order('o1').state === 'arrived' && L.order('o1').reason === '' && L.order('o1').delays === 2 && L.order('o1').due === 58, 'after two delays the boat lands: arrived, reason cleared, delay history kept');
  // every weather in the table
  const W = P.WEATHER_DELAY;
  for (const k of Object.keys(W)) {
    const M = mk(); place(M, 'w', 'rope', 5); step(M, 'ship', 'w', 6);
    if (W[k] > 0) {
      step(M, 'delay', 'w', 31, { weather: k });
      check(M.order('w').due === 31 + W[k] && M.order('w').delayH === W[k], 'weather ' + k + ' must delay by ' + W[k]);
    } else refuse(M, () => step(M, 'delay', 'w', 31, { weather: k }), 'weather ' + k);
  }
  // delays use the item's own due hour (the pump is a day slower)
  const Q = mk(); place(Q, 'p', 'pump', 5); step(Q, 'ship', 'p', 6);
  refuse(Q, () => step(Q, 'delay', 'p', 31, { weather: 'storm' }), 'a delay before the pump is due at hour 55');
  step(Q, 'delay', 'p', 55, { weather: 'fog' });
  check(Q.order('p').due === 60, 'a fog delay moves the pump to hour 60');
  pass('weather delays: hours added, at most two, the reason stays visible, the order stays in transit');
}

// ===================================================================== unload and open (state only; the crate itself is part 3)
{
  const L = mk(); to(L, 'in_transit');
  refuse(L, () => step(L, 'unload', 'o1', 31), 'unloading an order still in transit');
  refuse(L, () => step(L, 'opened', 'o1', 31), 'opening an order still in transit');
  step(L, 'arrive', 'o1', 31);
  refuse(L, () => step(L, 'opened', 'o1', 32), 'opening an order that has not been unloaded');
  for (const [w, name] of [['none', 'no witness'], [{ crateUnloaded: false }, 'a false witness'], [{ crateUnloaded: 'true' }, 'text'], [{}, 'an empty witness'], [{ crateOpen: true }, 'the wrong witness']])
    refuse(L, () => step(L, 'unload', 'o1', 32, null, w), 'unloading with ' + name);
  refuse(L, () => step(L, 'unload', 'o1', 30), 'unloading before the arrival hour');
  check(step(L, 'unload', 'o1', 32).ok && L.order('o1').state === 'unloaded' && L.order('o1').hour === 32, 'unloading with the witness');
  refuse(L, () => step(L, 'unload', 'o1', 33), 'unloading twice');
  for (const [w, name] of [['none', 'no witness'], [{ crateOpen: false }, 'a false witness'], [{ crateOpen: 'open' }, 'text'], [{}, 'an empty witness'], [{ crateUnloaded: true }, 'the wrong witness']])
    refuse(L, () => step(L, 'opened', 'o1', 33, null, w), 'opening with ' + name);
  refuse(L, () => step(L, 'opened', 'o1', 31), 'opening before the unload hour');
  check(step(L, 'opened', 'o1', 33).ok && L.order('o1').state === 'opened', 'opening with the witness');
  refuse(L, () => step(L, 'opened', 'o1', 34), 'opening twice');
  refuse(L, () => step(L, 'unload', 'o1', 34), 'unloading an opened order');
  refuse(L, () => step(L, 'arrive', 'o1', 34), 'arriving an opened order');
  refuse(L, () => step(L, 'ship', 'o1', 34), 'shipping an opened order');
  check(J(L.log().map((e) => e.type)) === J(['start', 'order', 'ship', 'arrive', 'unload', 'opened']), 'the log types follow the life of the order');
  check(L.statusText('o1') === 'The crate has been opened.' && J(L.money()) === J({ cash: 60000, credit: 940000 - 38 }), 'opening moves no money');
  const texts = {};
  for (const st of ['placed', 'in_transit', 'delayed', 'arrived', 'unloaded', 'opened']) { const M = mk(); to(M, st); texts[st] = M.statusText('o1'); }
  check(new Set(Object.values(texts)).size === 6 && texts.placed.indexOf('paid') >= 0 && texts.arrived.indexOf('dock') >= 0 && texts.unloaded.indexOf('off the tender') >= 0, 'every state has its own status text: ' + J(texts));
  const C = mk(); place(C, 'o1'); C.cancelOrder({ orderId: 'o1', hour: 5, cause: 'x' });
  check(/Cancelled/.test(C.statusText('o1')) && /given back/.test(C.statusText('o1')), 'a cancelled order says so');
  refuse(L, () => L.statusText('nope'), 'the status of an unknown order');
  check(L.inTransit('nope') === false && mk().inTransit('o1') === false, 'an unknown order is not in transit');
  pass('unload and open: each needs the one before it, its witness and a later hour');
}

// ===================================================================== a refused call changes nothing, logs nothing, the log has no gaps
{
  const L = mk();
  const logOk = () => { const lg = L.log(); lg.forEach((e, i) => check(e.n === i + 1, 'log entry numbers must run 1, 2, 3 with no gaps, entry ' + i + ' is ' + e.n)); return lg; };
  place(L, 'a', 'rope'); try { place(L, 'bad', 'gold'); } catch (e) { /* refused */ }
  place(L, 'b', 'tarp'); try { L.cancelOrder({ orderId: 'zz', hour: 5, cause: 'x' }); } catch (e) { /* refused */ }
  step(L, 'ship', 'a', 6); try { step(L, 'ship', 'a', 7); } catch (e) { /* refused */ }
  L.cancelOrder({ orderId: 'b', hour: 7, cause: 'x' });
  const lg = logOk();
  check(J(lg.map((e) => e.type)) === J(['start', 'order', 'order', 'ship', 'cancel']), 'the log has the five real changes in order, got ' + J(lg.map((e) => e.type)));
  for (const e of lg) check(typeof e.cause === 'string' && e.cause.trim().length > 0 && typeof e.cash === 'number' && typeof e.credit === 'number', 'every log entry needs a named cause and the money it moved');
  pass('the log is numbered with no gaps and refused calls leave no trace');
}

// ===================================================================== save and restore at every state
{
  const script = [
    ['place', (L) => place(L, 'o1', 'cottage', 5)], ['place 2', (L) => place(L, 'o2', 'tools', 6)], ['cancel 2', (L) => L.cancelOrder({ orderId: 'o2', hour: 7, cause: 'x' })],
    ['ship', (L) => step(L, 'ship', 'o1', 8)], ['delay', (L) => step(L, 'delay', 'o1', 55, { weather: 'fog' })], ['delay 2', (L) => step(L, 'delay', 'o1', 60, { weather: 'showers' })],
    ['arrive', (L) => step(L, 'arrive', 'o1', 61)], ['unload', (L) => step(L, 'unload', 'o1', 62)], ['open', (L) => step(L, 'opened', 'o1', 63)]
  ];
  const A = mk(); const trace = [];
  for (const [name, f] of script) { f(A); trace.push([name, snapOf(A), J(A.money())]); }
  // restoring after every step gives the same thing, and carrying on from the restored copy gives the same ending
  for (let k = 0; k < script.length; k++) {
    const B = mk();
    for (let i = 0; i <= k; i++) script[i][1](B);
    const R = O.restoreLedger(JSON.parse(J(B.snapshot())));
    check(snapOf(R) === trace[k][1], 'after "' + script[k][0] + '" a restore must give an identical ledger');
    check(J(R.money()) === trace[k][2] && J(R.orders()) === J(B.orders()), 'after "' + script[k][0] + '" a restore must keep the same money and orders');
    check(O.audit(R) === true && O.audit(B) === true, 'audit must pass for a good ledger at "' + script[k][0] + '"');
    for (let i = k + 1; i < script.length; i++) script[i][1](R);
    check(snapOf(R) === trace[trace.length - 1][1], 'carrying on after a restore at "' + script[k][0] + '" must end identical, and the numbering must carry on');
  }
  // a restored ledger's own order ids still guard against a second debit
  const R = O.restoreLedger(cp(A.snapshot()));
  const m = J(R.money()); place(R, 'o1', 'cottage', 5); check(J(R.money()) === m, 'a restored ledger must not debit a known order again');
  // snapshots are copies
  const snap = A.snapshot(); snap.cash = 1; snap.orders[0].state = 'placed'; snap.log.pop();
  check(A.money().cash !== 1 && A.order('o1').state === 'opened' && A.log().length === 10, 'changing a snapshot must not change the ledger');
  const good = cp(A.snapshot()), R2 = O.restoreLedger(good); good.cash = 0; good.log.length = 1; good.orders.length = 0;
  check(R2.log().length === 10 && R2.orders().length === 2, 'changing the data given to a restore afterwards must not change the ledger');
  const reordered = cp(A.snapshot()); reordered.orders = reordered.orders.map((o) => { const x = {}; Object.keys(o).reverse().forEach((k) => { x[k] = o[k]; }); return x; });
  check(snapOf(O.restoreLedger(reordered)) === snapOf(A), 'a snapshot with its keys in another order is still good');
  pass('snapshot and restore at every state: the same money, the same orders, the same numbering');
}

// ===================================================================== restore rejects corrupt data
{
  const A = mk(); place(A, 'o1', 'cottage', 5); place(A, 'o2', 'tools', 5); place(A, 'o3', 'rope', 5); A.cancelOrder({ orderId: 'o3', hour: 6, cause: 'x' });
  step(A, 'ship', 'o1', 8); step(A, 'delay', 'o1', 55, { weather: 'storm' }); step(A, 'delay', 'o1', 79, { weather: 'fog' }); step(A, 'arrive', 'o1', 84);
  place(A, 'o4', 'rope', 85); place(A, 'o5', 'rope', 85); step(A, 'ship', 'o4', 86); step(A, 'ship', 'o5', 86); step(A, 'delay', 'o5', 103, { weather: 'storm' });
  const base = cp(A.snapshot()), empty = cp(mk().snapshot());
  const bad = (name, f, b) => { const s = cp(b || base); f(s); check(throws(() => O.restoreLedger(s)), 'restore must reject ' + name); };
  // make the saved money agree with the log again, so a test can show that the rule being broken is the only thing wrong
  const fixMoney = (s) => { s.cash = s.log.reduce((a, e) => a + e.cash, 0); s.credit = s.log.reduce((a, e) => a + e.credit, 0); };
  const ord = (s, id) => s.orders.find((o) => o.id === id);
  O.restoreLedger(cp(base)); O.restoreLedger(cp(empty));
  bad('more cash than the log shows', (s) => { s.cash += 1; });
  bad('less credit than the log shows', (s) => { s.credit -= 1; });
  bad('a negative cash', (s) => { s.cash = -5; });
  bad('a changed order state', (s) => { s.orders[0].state = 'opened'; });
  bad('a changed due hour', (s) => { s.orders[0].due += 1; });
  bad('a changed delay count', (s) => { s.orders[0].delays = 1; });
  bad('a changed delay total', (s) => { s.orders[0].delayH += 1; });
  bad('a changed cost on an order', (s) => { s.orders[0].cost.cash = 0; });
  bad('a changed reason', (s) => { s.orders[0].reason = 'free'; });
  bad('an order with no log entry', (s) => { s.orders.push({ id: 'ghost', entry: 'rope', cost: { credit: 0, cash: 0 }, placed: 1, due: 31, delays: 0, delayH: 0, state: 'placed', reason: '', hour: 1 }); });
  bad('a missing order', (s) => { s.orders.pop(); });
  bad('an order list that is not a list', (s) => { s.orders = {}; });
  bad('a log that is not a list', (s) => { s.log = 'none'; });
  bad('an empty log', (s) => { s.log = []; });
  bad('a gap in the log numbers', (s) => { s.log[3].n = 9; });
  bad('a log entry removed from the middle', (s) => { s.log.splice(2, 1); });
  bad('a log entry that starts at zero', (s) => { s.log.forEach((e, i) => { e.n = i; }); });
  bad('an order debited twice (a duplicated order entry)', (s) => { const e = cp(s.log[2]); e.n = s.log.length + 1; s.log.push(e); fixMoney(s); });
  bad('a refund counted twice (a duplicated cancel entry)', (s) => { const e = cp(s.log.find((x) => x.type === 'cancel')); e.n = s.log.length + 1; s.log.push(e); fixMoney(s); });
  bad('a refund bigger than the debit', (s) => { s.log.find((x) => x.type === 'cancel').credit += 1; });
  bad('a refund smaller than the debit', (s) => { s.log.find((x) => x.type === 'cancel').credit -= 1; });
  bad('a debit smaller than the price', (s) => { s.log[1].credit += 1; });
  bad('a debit bigger than the price', (s) => { s.log[2].cash -= 1; });
  bad('a debit with the wrong sign', (s) => { s.log[2].credit = -s.log[2].credit; });
  bad('an order of an unknown catalogue entry', (s) => { s.log[2].entry = 'gold'; });
  bad('money moved by a ship entry', (s) => { s.log.find((x) => x.type === 'ship').cash = 5; });
  bad('money moved by a delay entry', (s) => { s.log.find((x) => x.type === 'delay').credit = -5; });
  bad('a cancel after the order arrived', (s) => { s.log.push({ n: s.log.length + 1, type: 'cancel', order: 'o1', hour: 90, cash: 17000, credit: 68000, cause: 'x' }); fixMoney(s); ord(s, 'o1').state = 'cancelled'; ord(s, 'o1').hour = 90; ord(s, 'o1').reason = ''; });
  bad('a cancel while the order is on the tender', (s) => { s.log.push({ n: s.log.length + 1, type: 'cancel', order: 'o4', hour: 90, cash: 0, credit: 38, cause: 'x' }); fixMoney(s); ord(s, 'o4').state = 'cancelled'; ord(s, 'o4').hour = 90; });
  bad('a cancel while the order is delayed', (s) => { s.log.push({ n: s.log.length + 1, type: 'cancel', order: 'o5', hour: 110, cash: 0, credit: 38, cause: 'x' }); fixMoney(s); ord(s, 'o5').state = 'cancelled'; ord(s, 'o5').hour = 110; ord(s, 'o5').reason = ''; });
  bad('a cancel of an order that was already cancelled', (s) => { const e = cp(s.log.find((x) => x.type === 'cancel')); e.n = s.log.length + 1; s.log.push(e); fixMoney(s); });
  bad('a third delay', (s) => { s.log.push({ n: s.log.length + 1, type: 'delay', order: 'o1', hour: 90, weather: 'storm', by: 24, cash: 0, credit: 0, cause: 'x' }); });
  bad('a delay of the wrong size', (s) => { s.log.find((x) => x.type === 'delay').by = 23; });
  bad('a delay in fair weather', (s) => { const e = s.log.find((x) => x.type === 'delay'); e.weather = 'fair'; e.by = 0; });
  bad('a delay in unknown weather', (s) => { s.log.find((x) => x.type === 'delay').weather = 'hail'; });
  bad('a delay before the due hour', (s) => { s.log.filter((x) => x.type === 'delay')[1].hour = 56; });
  bad('an arrival before the due hour', (s) => { s.log.find((x) => x.type === 'arrive').hour = 83; });
  bad('an arrival with the wrong order state (arrive twice)', (s) => { const e = cp(s.log.find((x) => x.type === 'arrive')); e.n = s.log.length + 1; s.log.push(e); });
  bad('an unload of an order still on the water', (s) => { s.log.push({ n: s.log.length + 1, type: 'unload', order: 'o2', hour: 90, cash: 0, credit: 0, cause: 'x' }); });
  bad('an opened entry before the unload', (s) => { s.log.push({ n: s.log.length + 1, type: 'opened', order: 'o1', hour: 90, cash: 0, credit: 0, cause: 'x' }); });
  bad('a ship entry for a shipped order', (s) => { s.log.push({ n: s.log.length + 1, type: 'ship', order: 'o1', hour: 90, cash: 0, credit: 0, cause: 'x' }); });
  bad('a step for an unknown order', (s) => { s.log.push({ n: s.log.length + 1, type: 'ship', order: 'zzz', hour: 90, cash: 0, credit: 0, cause: 'x' }); });
  bad('a step at an earlier hour than the last step of its order', (s) => { s.log.push({ n: s.log.length + 1, type: 'unload', order: 'o1', hour: 80, cash: 0, credit: 0, cause: 'x' }); ord(s, 'o1').state = 'unloaded'; });
  bad('an unknown log type', (s) => { s.log[2].type = 'gift'; });
  bad('an extra field in a log entry', (s) => { s.log[2].free = true; });
  bad('a missing field in a log entry', (s) => { delete s.log[2].hour; });
  bad('a blank cause', (s) => { s.log[2].cause = '   '; });
  bad('a missing cause', (s) => { delete s.log[2].cause; });
  bad('a negative hour', (s) => { s.log[2].hour = -1; });
  bad('a text hour', (s) => { s.log[2].hour = '5'; });
  bad('a text hour on a later step', (s) => { s.log.find((x) => x.type === 'ship').hour = 'x'; });
  bad('a negative hour on the start of a ship step', (s) => { s.log.find((x) => x.type === 'arrive').hour = -3; });
  bad('a fractional amount of money', (s) => { s.log[0].cash = 0.5; s.cash = 0.5; }, empty);
  bad('a bad order id in the log', (s) => { s.log[2].order = 'a b'; });
  bad('two start entries', (s) => { s.log.push({ n: s.log.length + 1, type: 'start', cash: 1, credit: 1, cause: 'x' }); s.cash = 1; s.credit = 1; });
  bad('a log that does not begin with the start entry', (s) => { s.log[0].type = 'order'; });
  bad('negative opening funds', (s) => { s.log[0].cash = -1; s.cash = -1; }, empty);
  bad('a debit the funds cannot cover', (s) => { s.log[0].cash = 100; s.log[0].credit = 100; fixMoney(s); });
  bad('a version that is not 1', (s) => { s.version = 2; });
  for (const b of [null, undefined, 'text', 5, [], true]) check(throws(() => O.restoreLedger(b)), 'restore must reject a snapshot that is ' + J(b));
  check(throws(() => O.restoreLedger({ version: 1 })) && throws(() => O.restoreLedger({ version: 1, orders: [], log: [], cash: 0, credit: 0 })), 'restore must reject a snapshot with missing parts');
  pass('restore rejects every listed kind of corrupt data and accepts the good one');
}

// ===================================================================== the weekly paper only lists what the ledger allows
{
  const L = mk();
  const p = L.paper(5);
  check(J(Object.keys(p).sort()) === J(['entries', 'onTheWay', 'week']) && p.week === 1 && p.entries.length === 17 && p.onTheWay.length === 0, 'the paper has a week, 17 entries and an empty on-the-way list');
  check(J(p.entries.map((e) => e.id)) === J(ENTRIES.map((e) => e.id)), 'the paper lists exactly the catalogue entries in catalogue order');
  p.entries.forEach((e, i) => {
    const t = ENTRIES[i], c = costOf(t);
    check(J(Object.keys(e).sort()) === J(['arrives', 'cash', 'credit', 'id', 'kind', 'name', 'orderable', 'price', 'why']), 'a paper entry has exactly arrives, cash, credit, id, kind, name, orderable, price and why');
    check(e.name === t.name && e.kind === t.kind && e.price === t.price && e.cash === c.cash && e.credit === c.credit && e.orderable === true && e.why === '' && e.arrives === 31 + t.extra, 'the paper entry for ' + t.id + ' must show the real price, cost and arrival: ' + J(e));
  });
  check(L.paper(0).week === 1 && L.paper(167.9).week === 1 && L.paper(168).week === 2 && L.paper(335).week === 2 && L.paper(336).week === 3, 'the paper week changes every 168 hours');
  check(L.paper(5).entries[0].arrives === 31 && L.paper(24).entries[0].arrives === 55 && L.paper(24).entries[5].arrives === 79, 'the paper shows when each thing would arrive from that hour');
  for (const bad of [-1, NaN, '5', null, undefined, Infinity]) check(throws(() => L.paper(bad)), 'paper must throw for the hour ' + J(bad));
  // it lists only what the ledger allows: orderable agrees with a real order, across many fundings
  const funds = [[0, 0], [0, 38], [0, 37], [0, 100], [3599, 14400], [3600, 14399], [3600, 14400], [17000, 68000], [16999, 68000], [60000, 940000], [0, 940000], [100000, 0], [1200, 4800], [1199, 4800], [8400, 33600]];
  for (const [cash, credit] of funds) {
    const M = O.createLedger({ cash, credit, cause: 'paper check' });
    const pp = M.paper(5);
    for (const e of pp.entries) {
      const N = O.restoreLedger(cp(M.snapshot()));
      let ok = true; try { N.placeOrder({ orderId: 'x', entryId: e.id, hour: 5, cause: 'try' }); } catch (err) { ok = false; }
      check(e.orderable === ok, 'with ' + cash + ' cash and ' + credit + ' credit the paper must say ' + e.id + (ok ? ' can' : ' cannot') + ' be ordered, it said ' + e.orderable);
      check(e.orderable === (e.why === ''), 'a thing that cannot be ordered must say why: ' + e.id);
    }
  }
  const S = O.createLedger({ cash: 0, credit: 100, cause: 'small' });
  check(S.paper(5).entries.find((e) => e.id === 'rope').orderable && !S.paper(5).entries.find((e) => e.id === 'tools').orderable && S.paper(5).entries.find((e) => e.id === 'tools').why === 'Not enough delivery credit. You have £100.', 'a thing that does not fit the credit is listed as not orderable with the reason');
  // the paper changes nothing and cannot be used to make stock or money
  const snap = snapOf(L), q = L.paper(200); q.entries[0].price = 0; q.entries.pop(); q.week = 99; q.onTheWay.push({ id: 'free' });
  check(snapOf(L) === snap && L.paper(200).entries.length === 17 && L.paper(200).entries[0].price === 38 && L.paper(200).week === 2, 'the paper must be a copy: changing it changes nothing');
  check(!Object.keys(L).some((k) => /^(add|give|create|spawn|set|grant|refill|deliver|stock|make|mint|credit|cash|deposit|topup)/i.test(k)), 'the ledger must offer no way to invent money or stock: ' + Object.keys(L).join(','));
  check(!Object.keys(L).some((k) => /tick|update|timer|time|auto|wait|run|step|advance|random/i.test(k)) && !Object.keys(O).some((k) => /tick|update|timer|random/i.test(k)), 'there must be no timer or tick entry point');
  // on the way
  const M = mk(); place(M, 'a', 'rope', 5); place(M, 'b', 'tools', 5); place(M, 'c', 'tarp', 5); place(M, 'd', 'oil', 5); place(M, 'e', 'seeds', 5);
  step(M, 'ship', 'b', 6); step(M, 'ship', 'c', 6); step(M, 'delay', 'c', 31, { weather: 'rain' }); step(M, 'ship', 'd', 6); step(M, 'arrive', 'd', 31); M.cancelOrder({ orderId: 'e', hour: 6, cause: 'x' });
  const w = M.paper(40).onTheWay;
  check(J(w) === J([{ id: 'a', entry: 'rope', state: 'placed', due: 31, reason: '' }, { id: 'b', entry: 'tools', state: 'in_transit', due: 31, reason: '' }, { id: 'c', entry: 'tarp', state: 'delayed', due: 34, reason: 'The boat could not land in rain weather: 3 hours late.' }]), 'the paper lists the orders still on their way (placed, in transit, delayed) sorted by id, got ' + J(w));
  pass('the weekly paper lists only what the ledger allows and creates nothing');
}

// ===================================================================== inputs are never changed, results are copies
{
  const L = mk();
  const a = Object.freeze({ orderId: 'o1', entryId: 'cottage', hour: 5, cause: 'frozen' });
  check(L.placeOrder(a).ok, 'placeOrder must work on frozen arguments');
  const o = L.order('o1'); o.state = 'opened'; o.cost.cash = 0; o.due = 0;
  check(L.order('o1').state === 'placed' && L.order('o1').cost.cash === 17000 && L.order('o1').due === 55, 'changing an order a view returned must not change the ledger');
  const os = L.orders(); os[0].state = 'cancelled'; os.pop();
  check(L.orders().length === 1 && L.orders()[0].state === 'placed', 'changing the list orders() returned must not change the ledger');
  const m = L.money(); m.cash = 1e9; m.credit = 1e9;
  check(L.money().cash === 43000 && L.money().credit === 872000, 'changing the money a view returned must not change the ledger');
  const lg = L.log(); lg[0].cash = 1; lg.pop();
  check(L.log().length === 2 && L.log()[0].cash === 60000, 'changing the log a view returned must not change the ledger');
  check(J(step(L, 'ship', 'o1', 6)) === J({ ok: true }), 'ship answers { ok: true }');
  pass('frozen inputs are never changed and every view is a copy');
}

// ===================================================================== a long random run: the money always adds up
{
  const IDS = ['a', 'b', 'c', 'd', 'e', 'f', 'g'], WEATHER = ['storm', 'fog', 'rain', 'showers', 'fair', 'clear', 'hail'];
  const OPS = ['place', 'place', 'cancel', 'ship', 'delay', 'arrive', 'unload', 'opened', 'replay', 'restore'];
  let refused = 0, done = 0;
  for (let run = 0; run < 150; run++) {
    let L = O.createLedger({ cash: Math.floor(rnd() * 70000), credit: Math.floor(rnd() * 200000), cause: 'random run' });
    const opening = L.money(); let hour = 5;
    for (let k = 0; k < 70; k++) {
      const op = pick(OPS), id = pick(IDS), before = snapOf(L), n = L.log().length;
      hour += rnd() < 0.5 ? 0 : Math.floor(rnd() * 30);
      let ok = true;
      try {
        if (op === 'place') place(L, id, pick(ENTRIES).id, hour);
        else if (op === 'replay') { const o = L.order(id); if (o) place(L, id, o.entry, hour); else place(L, id, 'rope', hour); }
        else if (op === 'cancel') L.cancelOrder({ orderId: id, hour, cause: 'r' });
        else if (op === 'delay') step(L, 'delay', id, hour, { weather: pick(WEATHER) });
        else if (op === 'restore') { L = O.restoreLedger(JSON.parse(J(L.snapshot()))); }
        else step(L, op, id, hour, null, rnd() < 0.2 ? { [KEY[op]]: false } : undefined);
      } catch (e) {
        ok = false; refused++;
        check(e instanceof Error && e.name === 'Error', 'run ' + run + ': a refusal must be a plain Error, got ' + (e && e.name) + ': ' + (e && e.message));
        check(snapOf(L) === before && L.log().length === n, 'run ' + run + ': a refused ' + op + ' must change nothing and log nothing');
      }
      if (ok) done++;
      // invariants
      const m = L.money(), os = L.orders();
      check(m.cash >= 0 && m.credit >= 0 && Number.isInteger(m.cash) && Number.isInteger(m.credit), 'run ' + run + ': money must never go below zero or break into fractions, got ' + J(m));
      let spent = { cash: 0, credit: 0 };
      for (const o of os) {
        const c = costOf(P.entry(o.entry));
        check(J(o.cost) === J({ credit: c.credit, cash: c.cash }), 'run ' + run + ': an order keeps the price it was bought at');
        if (o.state !== 'cancelled') { spent.cash += c.cash; spent.credit += c.credit; }
        const debits = L.log().filter((e) => e.type === 'order' && e.order === o.id).length, refunds = L.log().filter((e) => e.type === 'cancel' && e.order === o.id).length;
        check(debits === 1 && refunds === (o.state === 'cancelled' ? 1 : 0), 'run ' + run + ': an order is debited exactly once and refunded at most once');
        check(o.delays <= 2 && o.due === P.etaFor(o.placed, P.entry(o.entry).extra) + o.delayH && (o.state === 'delayed') === (o.delays > 0 && o.reason !== ''), 'run ' + run + ': delays and the due hour must agree');
      }
      check(m.cash === opening.cash - spent.cash && m.credit === opening.credit - spent.credit, 'run ' + run + ': money must equal the opening funds minus the cost of every order that is not cancelled, got ' + J(m));
      L.log().forEach((e, i) => { if (e.n !== i + 1) check(false, 'run ' + run + ': the log must be numbered with no gaps'); });
      check(O.audit(L) === true, 'run ' + run + ': audit must pass');
      if (k % 17 === 0) check(snapOf(O.restoreLedger(JSON.parse(J(L.snapshot())))) === snapOf(L), 'run ' + run + ': a restore must give an identical ledger');
    }
  }
  check(refused > 3000 && done > 1500, 'the random run must try many refusals and many good steps: ' + refused + ' refused, ' + done + ' done');
  pass('150 random runs of 70 steps: money adds up, one debit per order, refusals change nothing');
}

console.log('PASS: ' + groups + ' test groups passed');
