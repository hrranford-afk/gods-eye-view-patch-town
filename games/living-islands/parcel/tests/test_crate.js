// Locked test for PART 3 (crate.js): the crate and contents handoff. Do not edit to make a broken version pass.
// Loads only prices.js, order_ledger.js and crate.js. Pure: no files, no network, no timers, no built-in random (a seeded generator lives inside this file).
// The numbers are hard-coded on purpose: this test does NOT read gift_day.js. A later check must compare them with the game.
const P = require('../prices.js');
const O = require('../order_ledger.js');
const C = require('../crate.js');
process.on('uncaughtException', (e) => { console.error('FAIL: the test crashed: ' + (e && e.message)); process.exit(1); });
function check(ok, why) { if (!ok) { console.error('FAIL: ' + why); process.exit(1); } }
const J = (o) => JSON.stringify(o);
const cp = (o) => JSON.parse(JSON.stringify(o));
function throws(fn) { try { fn(); } catch (e) { return e instanceof Error && e.name === 'Error' && typeof e.message === 'string' && e.message.length >= 8; } return false; }
let groups = 0;
function pass(msg) { groups++; console.log('PASS: ' + msg); }

check(C && ['createYard', 'restoreYard', 'audit'].every((k) => typeof C[k] === 'function'), 'createYard, restoreYard and audit must be exported');
check(J(C.TYPES) === J(['start', 'load', 'arrive', 'unload', 'carry', 'open', 'use']) && J(C.CRATE_PLACES) === J(['tender', 'dock', 'yard_bay']), 'TYPES and CRATE_PLACES must be exactly as listed in the order');

// ---------- witnesses (frozen: the yard must never write to a witness it is given) ----------
const W = {
  load: { tenderLoaded: true }, arrive: { tenderAtDock: true }, unload: { tenderAtDock: true, itemSupportedOnDock: true },
  carry: { bayClear: true, itemSupportedInBay: true }, open: { lidOpen: true }, use: { partAtSite: true, partFitted: true }, delay: { boatCannotLand: true }
};
Object.values(W).forEach(Object.freeze); Object.freeze(W);
const WK = { loadTender: ['load'], arrive: ['arrive'], unloadCrate: ['unload'], carryToYard: ['carry'], openCrate: ['open'], usePart: ['use'], delay: ['delay'] };
const WNAME = { loadTender: 'load', arrive: 'arrive', unloadCrate: 'unload', carryToYard: 'carry', openCrate: 'open', usePart: 'use', delay: 'delay' };
const COST = { jetty: { credit: 14400, cash: 3600 }, cottage: { credit: 68000, cash: 17000 }, cistern: { credit: 4800, cash: 1200 }, hide: { credit: 7200, cash: 1800 }, kiosk: { credit: 33600, cash: 8400 } };
const ENTRIES = P.catalogue();
const costOf = (e) => (COST[e.id] || { credit: e.price, cash: 0 });
const NONE = { none: true };
const mk = () => C.createYard({ cause: 'test yard' });
const place = (Y, id, entry, hour) => Y.placeOrder(Object.freeze({ orderId: id, entryId: entry || 'tools', hour: hour === undefined ? 5 : hour, cause: 'test order' }));
function call(Y, op, a, w) {
  const x = Object.assign({ cause: 'test ' + op }, a);
  if (WNAME[op] && w !== NONE) x.witness = w === undefined ? W[WNAME[op]] : w;
  return Y[op](Object.freeze(x));
}
const snapOf = (Y) => J(Y.snapshot());
function refuse(Y, fn, why) {
  const before = snapOf(Y), n = Y.log().length, m = Y.moneyLog().length;
  check(throws(fn), why + ': must be refused with a plain Error');
  check(snapOf(Y) === before && Y.log().length === n && Y.moneyLog().length === m, why + ': a refused call must change nothing and write nothing in either log');
}
// the whole life of order 'o1' (a tool roll, placed at hour 5, due at hour 31): one named step each
const LIFE = [
  ['place', (Y) => place(Y, 'o1', 'tools', 5)],
  ['load', (Y) => call(Y, 'loadTender', { orderId: 'o1', hour: 6 })],
  ['delay', (Y) => call(Y, 'delay', { orderId: 'o1', hour: 31, weather: 'storm' })],
  ['arrive', (Y) => call(Y, 'arrive', { orderId: 'o1', hour: 55 })],
  ['unload', (Y) => call(Y, 'unloadCrate', { orderId: 'o1', hour: 56 })],
  ['carry', (Y) => call(Y, 'carryToYard', { orderId: 'o1' })],
  ['open', (Y) => call(Y, 'openCrate', { orderId: 'o1', hour: 57 })],
  ['use 1', (Y) => call(Y, 'usePart', { partId: 'o1-p1', useId: 'u1' })],
  ['use 3', (Y) => call(Y, 'usePart', { partId: 'o1-p3', useId: 'u3' })]
];
let seed = 777;
const rnd = () => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return seed / 4294967296; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
// bring a fresh yard with order o1 (tools, hour 5, due 31) to a named step of LIFE
function upTo(name, Y) { Y = Y || mk(); for (const [n, f] of LIFE) { f(Y); if (n === name) break; } return Y; }
const NAMES = LIFE.map((x) => x[0]);

// ===================================================================== the whole trip, with the exact place of everything at every step
{
  const Y = mk();
  check(J(Y.money()) === J({ cash: 60000, credit: 940000 }) && Y.crates().length === 0 && Y.parts().length === 0 && Y.bay().length === 0, 'a new yard has the starting funds and nothing in it');
  check(J(Y.log()) === J([{ n: 1, type: 'start', cause: 'test yard' }]) && Y.moneyLog().length === 1 && Y.moneyLog()[0].type === 'start', 'a new yard writes one start entry in its own log and one in the money log');
  check(C.createYard().log()[0].cause.trim().length > 3 && J(C.createYard({ cash: 9, credit: 8 }).money()) === J({ cash: 9, credit: 8 }), 'createYard works with no arguments and takes opening funds');
  for (const bad of [null, 'x', 5, { cause: '' }, { cash: -1 }]) check(throws(() => C.createYard(bad)), 'createYard must throw for ' + J(bad));

  place(Y, 'o1', 'tools', 5);
  check(Y.crate('o1-crate') === null && Y.crates().length === 0 && Y.where('o1-crate') === null && Y.where('o1-p1') === null && Y.bay().length === 0, 'an order that has only been placed has no crate and no parts anywhere');
  check(J(Y.money()) === J({ cash: 60000, credit: 939580 }), 'the order was debited 420 once');

  // the tender leaves with the crate
  const r = call(Y, 'loadTender', { orderId: 'o1', hour: 6 });
  check(J(r) === J({ ok: true, crate: 'o1-crate' }), 'loadTender answers { ok: true, crate }, got ' + J(r));
  check(J(Y.crate('o1-crate')) === J({ id: 'o1-crate', order: 'o1', entry: 'tools', label: 'Order o1: Tool roll', place: 'tender', contains: ['o1-p1', 'o1-p2', 'o1-p3', 'o1-p4'], opened: false }), 'the crate is one labelled item on the tender with its four part ids inside, got ' + J(Y.crate('o1-crate')));
  check(Y.crates().length === 1 && Y.parts().length === 0 && Y.bay().length === 0, 'one crate, no parts outside it, nothing in the yard bay');
  for (const p of ['o1-p1', 'o1-p2', 'o1-p3', 'o1-p4']) check(Y.where(p) === 'crate:o1-crate' && Y.part(p) === null, 'part ' + p + ' exists only inside its closed crate');
  check(Y.where('o1-crate') === 'tender' && Y.inTransit('o1') === true && J(Y.order('o1').state) === J('in_transit'), 'the crate is on the tender and the order is in transit');
  check(J(Y.log().map((e) => e.type)) === J(['start', 'load']) && J(Y.log()[1]) === J({ n: 2, type: 'load', order: 'o1', crate: 'o1-crate', to: 'tender', cause: 'test loadTender' }), 'the load log entry is wrong: ' + J(Y.log()[1]));

  // weather: the boat cannot land, the crate stays on the tender, the reason is visible
  call(Y, 'delay', { orderId: 'o1', hour: 31, weather: 'storm' });
  check(Y.order('o1').state === 'delayed' && Y.where('o1-crate') === 'tender' && Y.statusText('o1').indexOf('storm') >= 0 && Y.inTransit('o1'), 'a delayed ship keeps the order in transit with the reason, and the crate on the tender');
  refuse(Y, () => call(Y, 'arrive', { orderId: 'o1', hour: 54 }), 'arriving before the delayed due hour');
  refuse(Y, () => call(Y, 'unloadCrate', { orderId: 'o1', hour: 55 }), 'unloading a crate while the tender has not arrived (still delayed)');
  refuse(Y, () => call(Y, 'loadTender', { orderId: 'o1', hour: 55 }), 'loading the crate a second time');

  call(Y, 'arrive', { orderId: 'o1', hour: 55 });
  check(Y.order('o1').state === 'arrived' && Y.where('o1-crate') === 'tender' && Y.parts().length === 0 && Y.bay().length === 0, 'arrived: the tender is at the dock, the crate is still aboard, nothing is in the yard');
  check(J(Y.log()[2]) === J({ n: 3, type: 'arrive', order: 'o1', crate: 'o1-crate', at: 'dock', cause: 'test arrive' }), 'the arrive log entry is wrong: ' + J(Y.log()[2]));

  call(Y, 'unloadCrate', { orderId: 'o1', hour: 56 });
  check(Y.order('o1').state === 'unloaded' && Y.where('o1-crate') === 'dock' && Y.crate('o1-crate').place === 'dock' && Y.bay().length === 0 && Y.parts().length === 0, 'unloaded: the crate is on the dock and nothing is in the yard bay');
  check(J(Y.log()[3]) === J({ n: 4, type: 'unload', order: 'o1', crate: 'o1-crate', from: 'tender', to: 'dock', cause: 'test unloadCrate' }), 'the unload log entry is wrong: ' + J(Y.log()[3]));

  call(Y, 'carryToYard', { orderId: 'o1' });
  check(Y.where('o1-crate') === 'yard_bay' && J(Y.bay()) === J(['o1-crate']) && Y.parts().length === 0 && Y.crate('o1-crate').opened === false && Y.order('o1').state === 'unloaded', 'carried: the closed crate is in the yard bay and the parts are still only inside it');
  for (const p of ['o1-p1', 'o1-p2', 'o1-p3', 'o1-p4']) check(Y.where(p) === 'crate:o1-crate' && Y.part(p) === null, 'part ' + p + ' is still only inside the closed crate in the yard');
  check(J(Y.log()[4]) === J({ n: 5, type: 'carry', order: 'o1', crate: 'o1-crate', from: 'dock', to: 'yard_bay', cause: 'test carryToYard' }), 'the carry log entry is wrong');

  const o = call(Y, 'openCrate', { orderId: 'o1', hour: 57 });
  check(J(o) === J({ ok: true, parts: ['o1-p1', 'o1-p2', 'o1-p3', 'o1-p4'] }), 'openCrate answers the part ids, got ' + J(o));
  check(Y.order('o1').state === 'opened' && Y.crate('o1-crate').opened === true && J(Y.crate('o1-crate').contains) === J([]) && Y.where('o1-crate') === 'yard_bay', 'opened: the crate is empty, open and still in the yard bay');
  check(J(Y.parts()) === J([{ id: 'o1-p1', order: 'o1', entry: 'tools', name: 'saw', place: 'yard_bay' }, { id: 'o1-p2', order: 'o1', entry: 'tools', name: 'hammer', place: 'yard_bay' }, { id: 'o1-p3', order: 'o1', entry: 'tools', name: 'plane', place: 'yard_bay' }, { id: 'o1-p4', order: 'o1', entry: 'tools', name: 'knife', place: 'yard_bay' }]), 'the four tools are now items in the yard bay, got ' + J(Y.parts()));
  check(J(Y.bay()) === J(['o1-crate', 'o1-p1', 'o1-p2', 'o1-p3', 'o1-p4']) && Y.where('o1-p2') === 'yard_bay' && J(Y.part('o1-p2')) === J(Y.parts()[1]), 'the crate and the four parts are in the yard bay, each in one place');
  check(J(Y.log()[5]) === J({ n: 6, type: 'open', order: 'o1', crate: 'o1-crate', parts: ['o1-p1', 'o1-p2', 'o1-p3', 'o1-p4'], to: 'yard_bay', cause: 'test openCrate' }), 'the open log entry is wrong: ' + J(Y.log()[5]));

  const u = call(Y, 'usePart', { partId: 'o1-p1', useId: 'u1' });
  check(J(u) === J({ ok: true, replayed: false }) && Y.where('o1-p1') === 'used' && Y.part('o1-p1').place === 'used' && J(Y.bay()) === J(['o1-crate', 'o1-p2', 'o1-p3', 'o1-p4']), 'using the saw takes it out of the yard bay, once');
  check(J(Y.log()[6]) === J({ n: 7, type: 'use', order: 'o1', part: 'o1-p1', use: 'u1', from: 'yard_bay', to: 'used', cause: 'test usePart' }), 'the use log entry is wrong: ' + J(Y.log()[6]));
  check(J(Y.money()) === J({ cash: 60000, credit: 939580 }) && Y.moneyLog().length === 7, 'no step of the trip moved any money (one order, one debit; the money log holds start, order, ship, delay, arrive, unload, opened)');
  check(J(Y.moneyLog().map((e) => e.type)) === J(['start', 'order', 'ship', 'delay', 'arrive', 'unload', 'opened']), 'the money log follows the order: ' + J(Y.moneyLog().map((e) => e.type)));
  pass('the whole trip: placed, on the tender, delayed, arrived, unloaded, carried, opened, used, with the place of every item at every step');
}

// ===================================================================== nothing appears early, nothing is made from nothing
{
  // physical count at every step: one crate, and every part in exactly one place
  const Y = mk();
  const count = () => {
    const out = { crates: Y.crates().length, inside: 0, bay: 0, used: 0 };
    for (const c of Y.crates()) out.inside += c.contains.length;
    for (const p of Y.parts()) { if (p.place === 'yard_bay') out.bay++; else if (p.place === 'used') out.used++; }
    return out;
  };
  const want = { place: [0, 0, 0, 0], load: [1, 4, 0, 0], delay: [1, 4, 0, 0], arrive: [1, 4, 0, 0], unload: [1, 4, 0, 0], carry: [1, 4, 0, 0], open: [1, 0, 4, 0], 'use 1': [1, 0, 3, 1], 'use 3': [1, 0, 2, 2] };
  for (const [n, f] of LIFE) {
    f(Y);
    const c = count(), w = want[n];
    check(c.crates === w[0] && c.inside === w[1] && c.bay === w[2] && c.used === w[3], 'after "' + n + '" the yard must hold ' + w[0] + ' crate, ' + w[1] + ' parts inside it, ' + w[2] + ' in the bay and ' + w[3] + ' used, got ' + J(c));
    const ids = [].concat(Y.crates().map((x) => x.id), Y.crates().reduce((a, x) => a.concat(x.contains), []), Y.parts().map((x) => x.id));
    check(new Set(ids).size === ids.length, 'after "' + n + '" no id may be in two places');
    check(Y.crates().length <= 1, 'after "' + n + '" there must never be a second crate for one order');
  }
  // the parts exist only after the lid is witnessed open, for every catalogue entry
  for (const e of ENTRIES) {
    const Z = mk(); place(Z, 'z', e.id, 5);
    const n = P.contents(e.id).length, ids = P.partIds('z', e.id);
    call(Z, 'loadTender', { orderId: 'z', hour: 6 });
    check(Z.crate('z-crate').contains.length === n && Z.parts().length === 0 && Z.crate('z-crate').label === 'Order z: ' + e.name, 'the crate for ' + e.id + ' holds ' + n + ' part ids and no part exists, label "Order z: ' + e.name + '"');
    call(Z, 'arrive', { orderId: 'z', hour: 31 + e.extra });
    call(Z, 'unloadCrate', { orderId: 'z', hour: 40 + e.extra });
    check(Z.parts().length === 0, 'unloading ' + e.id + ' must not make any part');
    call(Z, 'carryToYard', { orderId: 'z' });
    check(Z.parts().length === 0 && J(Z.bay()) === J(['z-crate']), 'carrying ' + e.id + ' to the yard must not make any part');
    call(Z, 'openCrate', { orderId: 'z', hour: 50 + e.extra });
    check(J(Z.parts().map((p) => p.id)) === J(ids) && J(Z.parts().map((p) => p.name)) === J(P.contents(e.id)) && Z.parts().every((p) => p.place === 'yard_bay'), 'opening ' + e.id + ' must make exactly its ' + n + ' parts, in the yard bay');
    ids.forEach((id, i) => {
      check(call(Z, 'usePart', { partId: id, useId: 'use' + i }).ok === true && Z.where(id) === 'used', 'every part of ' + e.id + ' can be used once');
      refuse(Z, () => call(Z, 'usePart', { partId: id, useId: 'again' + i }), 'a second use of ' + id + ' under a new use id');
    });
    check(Z.parts().every((p) => p.place === 'used') && J(Z.bay()) === J(['z-crate']) && J(Z.money()) === J({ cash: 60000 - costOf(e).cash, credit: 940000 - costOf(e).credit }), 'every part used once; the money is the one debit for ' + e.id);
  }
  pass('no instant appearance: the crate is one item, its parts exist only inside it until it is opened, and each is used once');
}

// ===================================================================== refusals at every step: nothing changes, nothing is logged
{
  const Y = mk(); place(Y, 'o1', 'tools', 5); place(Y, 'o2', 'rope', 5);
  // before the tender leaves
  refuse(Y, () => call(Y, 'arrive', { orderId: 'o1', hour: 31 }), 'arriving before loading');
  refuse(Y, () => call(Y, 'unloadCrate', { orderId: 'o1', hour: 31 }), 'unloading a crate that does not exist');
  refuse(Y, () => call(Y, 'carryToYard', { orderId: 'o1' }), 'carrying a crate that does not exist');
  refuse(Y, () => call(Y, 'openCrate', { orderId: 'o1', hour: 31 }), 'opening a crate that does not exist');
  refuse(Y, () => call(Y, 'usePart', { partId: 'o1-p1', useId: 'u' }), 'using a part that does not exist yet');
  for (const [w, name] of [[NONE, 'no witness'], [{}, 'an empty witness'], [{ tenderLoaded: false }, 'a false witness'], [{ tenderLoaded: 'true' }, 'text for a witness'], [{ tenderLoaded: 1 }, 'a number for a witness'], [{ tenderAtDock: true }, 'the wrong witness']])
    refuse(Y, () => call(Y, 'loadTender', { orderId: 'o1', hour: 6 }, w), 'loading with ' + name);
  refuse(Y, () => call(Y, 'loadTender', { orderId: 'nope', hour: 6 }), 'loading an unknown order');
  refuse(Y, () => call(Y, 'loadTender', { orderId: 'o1', hour: 4 }), 'loading before the order was placed');
  refuse(Y, () => call(Y, 'loadTender', { orderId: 5, hour: 6 }), 'loading with a number for the order');
  refuse(Y, () => Y.loadTender(null), 'loading with no arguments');
  refuse(Y, () => Y.loadTender({ orderId: 'o1', hour: 6, witness: W.load }), 'loading with no cause');
  Y.cancelOrder({ orderId: 'o2', hour: 6, cause: 'changed my mind' });
  check(J(Y.money()) === J({ cash: 60000, credit: 939580 }) && Y.crate('o2-crate') === null, 'a cancelled order has no crate and its money is back');
  refuse(Y, () => call(Y, 'loadTender', { orderId: 'o2', hour: 7 }), 'loading a cancelled order');

  call(Y, 'loadTender', { orderId: 'o1', hour: 6 });
  refuse(Y, () => Y.cancelOrder({ orderId: 'o1', hour: 7, cause: 'too late' }), 'cancelling after the tender left');
  // on the tender, in transit
  refuse(Y, () => call(Y, 'unloadCrate', { orderId: 'o1', hour: 31 }), 'unloading while in transit');
  refuse(Y, () => call(Y, 'carryToYard', { orderId: 'o1' }), 'carrying a crate that is still on the tender');
  refuse(Y, () => call(Y, 'openCrate', { orderId: 'o1', hour: 31 }), 'opening a crate that is still on the tender');
  refuse(Y, () => call(Y, 'arrive', { orderId: 'o1', hour: 30.9 }), 'arriving before the due hour');
  for (const [w, name] of [[NONE, 'no witness'], [{ tenderAtDock: false }, 'a false witness'], [{ tenderAtDock: 'yes' }, 'text'], [{}, 'an empty witness']])
    refuse(Y, () => call(Y, 'arrive', { orderId: 'o1', hour: 31 }, w), 'arriving with ' + name);
  call(Y, 'arrive', { orderId: 'o1', hour: 31 });
  refuse(Y, () => call(Y, 'arrive', { orderId: 'o1', hour: 32 }), 'arriving twice');
  // at the dock on the tender
  refuse(Y, () => call(Y, 'carryToYard', { orderId: 'o1' }), 'carrying a crate that has not been unloaded');
  refuse(Y, () => call(Y, 'openCrate', { orderId: 'o1', hour: 32 }), 'opening a crate that has not been unloaded');
  for (const [w, name] of [[NONE, 'no witness'], [{ tenderAtDock: true }, 'only the tender witness'], [{ itemSupportedOnDock: true }, 'only the support witness'], [{ tenderAtDock: true, itemSupportedOnDock: false }, 'a false support'], [{ tenderAtDock: false, itemSupportedOnDock: true }, 'a false tender'], [{ tenderAtDock: 'true', itemSupportedOnDock: true }, 'text'], [{ tenderAtDock: true, itemSupportedOnDock: undefined }, 'an unknown support']])
    refuse(Y, () => call(Y, 'unloadCrate', { orderId: 'o1', hour: 32 }, w), 'unloading with ' + name);
  refuse(Y, () => call(Y, 'unloadCrate', { orderId: 'o1', hour: 30 }), 'unloading before the arrival hour');
  call(Y, 'unloadCrate', { orderId: 'o1', hour: 32 });
  refuse(Y, () => call(Y, 'unloadCrate', { orderId: 'o1', hour: 33 }), 'unloading twice');
  // on the dock: opening needs the yard
  refuse(Y, () => call(Y, 'openCrate', { orderId: 'o1', hour: 33 }), 'opening a crate that is on the dock, not at the yard');
  refuse(Y, () => call(Y, 'usePart', { partId: 'o1-p1', useId: 'u' }), 'using a part still inside a closed crate on the dock');
  for (const [w, name] of [[NONE, 'no witness'], [{ bayClear: true }, 'only the bay witness'], [{ itemSupportedInBay: true }, 'only the support witness'], [{ bayClear: false, itemSupportedInBay: true }, 'a false bay'], [{ bayClear: true, itemSupportedInBay: false }, 'a false support'], [{ bayClear: 1, itemSupportedInBay: true }, 'a number']])
    refuse(Y, () => call(Y, 'carryToYard', { orderId: 'o1' }, w), 'carrying with ' + name);
  call(Y, 'carryToYard', { orderId: 'o1' });
  refuse(Y, () => call(Y, 'carryToYard', { orderId: 'o1' }), 'carrying twice');
  refuse(Y, () => call(Y, 'unloadCrate', { orderId: 'o1', hour: 34 }), 'unloading a crate that is already in the yard');
  // in the yard: opening needs a witness that the lid is open
  for (const [w, name] of [[NONE, 'no witness'], [{ lidOpen: false }, 'a lid that is not open'], [{ lidOpen: 'open' }, 'text'], [{ lidOpen: 1 }, 'a number'], [{}, 'an empty witness'], [{ bayClear: true }, 'the wrong witness']])
    refuse(Y, () => call(Y, 'openCrate', { orderId: 'o1', hour: 33 }, w), 'opening with ' + name);
  refuse(Y, () => call(Y, 'openCrate', { orderId: 'o1', hour: 20 }), 'opening before the unload hour');
  refuse(Y, () => call(Y, 'usePart', { partId: 'o1-p1', useId: 'u' }), 'using a part still inside the closed crate in the yard');
  try { call(Y, 'usePart', { partId: 'o1-p1', useId: 'u' }); } catch (e) { check(/closed crate|inside/i.test(e.message), 'the refusal must say the part is still inside its closed crate, got "' + e.message + '"'); }
  check(Y.parts().length === 0 && J(Y.bay()) === J(['o1-crate']), 'refused opens made no parts');
  call(Y, 'openCrate', { orderId: 'o1', hour: 33 });
  refuse(Y, () => call(Y, 'openCrate', { orderId: 'o1', hour: 34 }), 'opening twice (that would make the parts twice)');
  check(Y.parts().length === 4, 'still exactly four parts');
  // using
  for (const [w, name] of [[NONE, 'no witness'], [{ partAtSite: true }, 'only the site witness'], [{ partFitted: true }, 'only the fitted witness'], [{ partAtSite: true, partFitted: false }, 'a part not fitted'], [{ partAtSite: false, partFitted: true }, 'a part not at the site'], [{ partAtSite: 'true', partFitted: true }, 'text']])
    refuse(Y, () => call(Y, 'usePart', { partId: 'o1-p2', useId: 'u2' }, w), 'using a part with ' + name);
  for (const bad of ['', 'o1-p9', 'o1-crate', 'o9-p1', null, undefined, 5, {}]) refuse(Y, () => call(Y, 'usePart', { partId: bad, useId: 'ux' }), 'using the part ' + J(bad));
  for (const bad of ['', 'a b', null, undefined, 5, 'a'.repeat(41)]) refuse(Y, () => call(Y, 'usePart', { partId: 'o1-p2', useId: bad }), 'using with the use id ' + J(bad));
  refuse(Y, () => Y.usePart({ partId: 'o1-p2', useId: 'u2', witness: W.use }), 'using with no cause');
  call(Y, 'usePart', { partId: 'o1-p2', useId: 'u2' });
  refuse(Y, () => call(Y, 'usePart', { partId: 'o1-p2', useId: 'u3' }), 'a second use of the same part under another use id');
  refuse(Y, () => call(Y, 'usePart', { partId: 'o1-p3', useId: 'u2' }), 'a use id reused for another part');
  pass('every wrong step is refused with a plain reason and changes nothing in either log');
}

// ===================================================================== using a part is idempotent on its use id
{
  const Y = upTo('open');
  const r1 = call(Y, 'usePart', { partId: 'o1-p4', useId: 'knife-1' });
  const snap = snapOf(Y), n = Y.log().length;
  for (let i = 0; i < 4; i++) {
    const r = call(Y, 'usePart', { partId: 'o1-p4', useId: 'knife-1' });
    check(r.ok === true && r.replayed === true && r1.replayed === false, 'repeating a use with the same use id must answer replayed and change nothing');
  }
  check(snapOf(Y) === snap && Y.log().length === n && Y.parts().filter((p) => p.place === 'used').length === 1, 'a replayed use must not use a second part or write a second log entry');
  const R = C.restoreYard(JSON.parse(snap));
  check(call(R, 'usePart', { partId: 'o1-p4', useId: 'knife-1' }).replayed === true && snapOf(R) === snap, 'a replayed use after save and restore still changes nothing');
  refuse(R, () => call(R, 'usePart', { partId: 'o1-p1', useId: 'knife-1' }), 'the same use id for another part after a restore');
  pass('a part is used exactly once, and a repeated use id changes nothing, even after a restore');
}

// ===================================================================== money through the yard: debit once, cancel before shipping only
{
  const Y = mk();
  place(Y, 'a', 'cottage', 5);
  const r = place(Y, 'a', 'cottage', 5);
  check(r.replayed === true && J(Y.money()) === J({ cash: 43000, credit: 872000 }), 'the yard must debit a cottage once even if the placement is repeated');
  const R = C.restoreYard(JSON.parse(snapOf(Y)));
  place(R, 'a', 'cottage', 6);
  check(J(R.money()) === J({ cash: 43000, credit: 872000 }) && R.orders().length === 1, 'a restored yard must not debit the same order again');
  const c = Y.cancelOrder({ orderId: 'a', hour: 6, cause: 'cancel' });
  check(c.ok && J(c.refund) === J({ cash: 17000, credit: 68000 }) && J(Y.money()) === J({ cash: 60000, credit: 940000 }), 'a cancel before shipping refunds exactly the debit');
  refuse(Y, () => place(Y, 'b', 'gold'), 'ordering something that is not in the catalogue');
  const Z = C.createYard({ cash: 0, credit: 37, cause: 'tiny' });
  refuse(Z, () => place(Z, 'x', 'rope'), 'ordering a rope with 37 credit');
  check(J(Z.money()) === J({ cash: 0, credit: 37 }) && Z.orders().length === 0 && Z.crates().length === 0, 'an order that cannot be paid for changes nothing and makes no crate');
  const n = Y.paper(10);
  check(n.entries.length === 17 && J(Y.paper(10)) === J(n) && n.entries.every((e) => e.orderable), 'the yard offers the weekly paper from the ledger');
  pass('money through the yard: one debit, an exact refund, no crate for an order that was not paid');
}

// ===================================================================== weather in the middle of the trip
{
  const Y = mk(); place(Y, 'o1', 'pump', 5); call(Y, 'loadTender', { orderId: 'o1', hour: 6 });
  refuse(Y, () => call(Y, 'delay', { orderId: 'o1', hour: 54, weather: 'storm' }), 'a delay before the pump is due at hour 55');
  call(Y, 'delay', { orderId: 'o1', hour: 55, weather: 'fog' });
  call(Y, 'delay', { orderId: 'o1', hour: 60, weather: 'rain' });
  refuse(Y, () => call(Y, 'delay', { orderId: 'o1', hour: 63, weather: 'storm' }), 'a third delay');
  check(Y.order('o1').due === 63 && Y.order('o1').delayH === 8 && Y.where('o1-crate') === 'tender' && Y.inTransit('o1'), 'two delays (fog 5, rain 3) put the pump at hour 63, still in transit, the crate still on the tender');
  check(Y.statusText('o1') === 'The boat could not land in rain weather: 3 hours late. Now due about day 3, 15:00.', 'the visible status gives the reason and the new due time, got "' + Y.statusText('o1') + '"');
  refuse(Y, () => call(Y, 'arrive', { orderId: 'o1', hour: 62 }), 'arriving before the last due hour');
  refuse(Y, () => call(Y, 'arrive', { orderId: 'o1', hour: 70 }, { tenderAtDock: false }), 'arriving when the tender still cannot land');
  check(Y.where('o1-crate') === 'tender' && Y.order('o1').state === 'delayed', 'a ship that cannot land keeps the order in transit and the crate on the tender');
  call(Y, 'arrive', { orderId: 'o1', hour: 63 });
  check(Y.order('o1').state === 'arrived' && Y.order('o1').reason === '', 'after the last delay the boat lands');
  pass('weather delays keep the order in transit with a visible reason, and the crate does not move until the tender is at the dock');
}

// ===================================================================== snapshot and restore at every state
{
  const A = mk(); const trace = [];
  for (const [n, f] of LIFE) { f(A); trace.push(snapOf(A)); }
  for (let k = 0; k < LIFE.length; k++) {
    const B = mk();
    for (let i = 0; i <= k; i++) LIFE[i][1](B);
    const R = C.restoreYard(JSON.parse(snapOf(B)));
    check(snapOf(R) === trace[k], 'after "' + NAMES[k] + '" a restore must give an identical yard');
    check(J(R.money()) === J(B.money()) && J(R.crates()) === J(B.crates()) && J(R.parts()) === J(B.parts()) && J(R.bay()) === J(B.bay()) && J(R.orders()) === J(B.orders()), 'after "' + NAMES[k] + '" the money, the crate, the parts and the yard bay must be the same after a restore');
    check(C.audit(R) === true && C.audit(B) === true, 'audit must pass at "' + NAMES[k] + '"');
    // the one crate or the parts are in one place, with and without the restore
    for (const Y of [B, R]) {
      check(Y.crates().length === (k >= 1 ? 1 : 0), 'there must be exactly one crate from the moment the tender is loaded, at "' + NAMES[k] + '"');
      const ids = [].concat(Y.crates().map((x) => x.id), Y.crates().reduce((a, x) => a.concat(x.contains), []), Y.parts().map((x) => x.id));
      check(new Set(ids).size === ids.length && ids.length === (k < 1 ? 0 : k < 6 ? 5 : 5), 'every item is in exactly one place at "' + NAMES[k] + '"');
    }
    for (let i = k + 1; i < LIFE.length; i++) LIFE[i][1](R);
    check(snapOf(R) === trace[trace.length - 1], 'carrying on after a restore at "' + NAMES[k] + '" must end identical, with the log numbered on');
  }
  // a restored yard refuses the steps that were already taken
  const R = C.restoreYard(JSON.parse(snapOf(upTo('carry'))));
  refuse(R, () => call(R, 'unloadCrate', { orderId: 'o1', hour: 58 }), 'unloading again after a restore');
  refuse(R, () => call(R, 'carryToYard', { orderId: 'o1' }), 'carrying again after a restore');
  refuse(R, () => call(R, 'loadTender', { orderId: 'o1', hour: 58 }), 'loading again after a restore');
  const before = J(R.money()); place(R, 'o1', 'tools', 5); check(J(R.money()) === before, 'placing again after a restore must not debit');
  // copies
  const s = A.snapshot(); s.crates.pop(); s.parts.length = 0; s.ledger.cash = 1; s.log.length = 0; s.uses.u1 = 'x';
  check(snapOf(A) === trace[trace.length - 1], 'changing a snapshot must not change the yard');
  const good = JSON.parse(snapOf(A)), R2 = C.restoreYard(good); good.crates.length = 0; good.parts.length = 0; good.uses = {}; good.log.length = 0;
  check(snapOf(R2) === trace[trace.length - 1], 'changing the data given to a restore afterwards must not change the yard');
  pass('snapshot and restore at every state: the same money, the same one crate or parts in one place');
}

// ===================================================================== restore rejects corrupt data
{
  const A = upTo('use 3'); place(A, 'o2', 'rope', 5); call(A, 'loadTender', { orderId: 'o2', hour: 6 }); place(A, 'o3', 'tarp', 5);
  const B = mk(); place(B, 'x1', 'line', 5); call(B, 'loadTender', { orderId: 'x1', hour: 6 }); call(B, 'arrive', { orderId: 'x1', hour: 31 });
  const D = mk(); place(D, 'u1', 'rope', 5); call(D, 'loadTender', { orderId: 'u1', hour: 6 }); call(D, 'arrive', { orderId: 'u1', hour: 31 }); call(D, 'unloadCrate', { orderId: 'u1', hour: 32 });
  const base = cp(A.snapshot()), baseB = cp(B.snapshot()), baseD = cp(D.snapshot());
  C.restoreYard(cp(base)); C.restoreYard(cp(baseB)); C.restoreYard(cp(baseD));
  const bad = (name, f, b) => { const s = cp(b || base); f(s); check(throws(() => C.restoreYard(s)), 'restore must reject ' + name); };
  const crate = (s, id) => s.crates.find((c) => c.id === id);
  bad('a crate on the dock while its order is on the tender', (s) => { crate(s, 'o2-crate').place = 'dock'; });
  bad('a crate in the yard bay while its order is on the tender', (s) => { crate(s, 'o2-crate').place = 'yard_bay'; });
  bad('a crate still on the tender after it was unloaded', (s) => { crate(s, 'o1-crate').place = 'tender'; });
  bad('a crate in a place that does not exist', (s) => { crate(s, 'o1-crate').place = 'water'; });
  bad('a crate in the dock after its order was opened', (s) => { crate(s, 'o1-crate').place = 'dock'; });
  bad('a crate for an order that was only placed', (s) => { s.crates.push({ id: 'o3-crate', order: 'o3', entry: 'tarp', label: 'Order o3: Tarp', place: 'tender', contains: ['o3-p1'], opened: false }); });
  bad('a crate for an order that does not exist', (s) => { s.crates.push({ id: 'o9-crate', order: 'o9', entry: 'tarp', label: 'Order o9: Tarp', place: 'tender', contains: ['o9-p1'], opened: false }); s.log.push({ n: s.log.length + 1, type: 'load', cause: 'x' }); });
  bad('a shipped order with no crate', (s) => { s.crates = s.crates.filter((c) => c.id !== 'o2-crate'); });
  bad('two crates with one id', (s) => { s.crates.push(cp(crate(s, 'o2-crate'))); });
  bad('a crate with the wrong id for its order', (s) => { crate(s, 'o2-crate').id = 'crate-o2'; });
  bad('a crate with the wrong label', (s) => { crate(s, 'o2-crate').label = 'Order o2: Tool roll'; });
  bad('a crate that names the wrong entry', (s) => { crate(s, 'o2-crate').entry = 'tarp'; });
  bad('a crate with an extra field', (s) => { crate(s, 'o2-crate').free = true; });
  bad('a crate with a missing field', (s) => { delete crate(s, 'o2-crate').label; });
  bad('a closed crate that is marked open', (s) => { crate(s, 'o2-crate').opened = true; });
  bad('a closed crate with a part id missing', (s) => { crate(s, 'o2-crate').contains = []; });
  bad('a closed crate with a part id that is not its own', (s) => { crate(s, 'o2-crate').contains = ['o2-p2']; });
  bad('a closed crate holding a different part id (a stranger)', (s) => { crate(s, 'o2-crate').contains = ['o1-p1']; });
  bad('a part that exists outside its closed crate', (s) => { s.parts.push({ id: 'o2-p1', order: 'o2', entry: 'rope', name: 'rope coil', place: 'yard_bay' }); });
  bad('an open crate that still holds part ids', (s) => { crate(s, 'o1-crate').contains = ['o1-p2']; });
  bad('an open crate that is not marked open', (s) => { crate(s, 'o1-crate').opened = false; });
  bad('an opened order with a part missing', (s) => { s.parts = s.parts.filter((p) => p.id !== 'o1-p2'); });
  bad('an opened order with an extra part', (s) => { s.parts.push({ id: 'o1-p5', order: 'o1', entry: 'tools', name: 'saw', place: 'yard_bay' }); });
  bad('a part with the wrong name', (s) => { s.parts.find((p) => p.id === 'o1-p2').name = 'anvil'; });
  bad('a part of the wrong entry', (s) => { s.parts.find((p) => p.id === 'o1-p2').entry = 'rope'; });
  bad('a part of the wrong order', (s) => { s.parts.find((p) => p.id === 'o1-p2').order = 'o2'; });
  bad('two parts with one id', (s) => { s.parts.push(cp(s.parts[0])); });
  bad('a part in a place that does not exist', (s) => { s.parts[1].place = 'dock'; });
  bad('a part with an extra field', (s) => { s.parts[1].free = 1; });
  bad('a part whose crate was never opened', (s) => { s.parts.push({ id: 'x-p1', order: 'o2', entry: 'rope', name: 'rope coil', place: 'yard_bay' }); });
  bad('a used part with no use record', (s) => { delete s.uses.u1; });
  bad('a use record for a part that is still in the bay', (s) => { s.uses.u9 = 'o1-p2'; });
  bad('a use record for a part that does not exist', (s) => { s.uses.u9 = 'o1-p9'; s.log.push({ n: s.log.length + 1, type: 'use', cause: 'x' }); });
  bad('two use records for one part', (s) => { s.uses.u9 = 'o1-p1'; s.log.push({ n: s.log.length + 1, type: 'use', cause: 'x' }); });
  bad('a part marked used with no use record', (s) => { s.parts.find((p) => p.id === 'o1-p2').place = 'used'; });
  bad('a use record that is not text', (s) => { s.uses.u1 = 5; });
  bad('a gap in the yard log', (s) => { s.log[3].n = 99; });
  bad('a yard log entry removed', (s) => { s.log.splice(2, 1); });
  bad('a yard log with an extra load entry', (s) => { s.log.push({ n: s.log.length + 1, type: 'load', cause: 'x' }); });
  bad('a yard log with an extra open entry', (s) => { s.log.push({ n: s.log.length + 1, type: 'open', cause: 'x' }); });
  bad('a yard log with an extra use entry', (s) => { s.log.push({ n: s.log.length + 1, type: 'use', cause: 'x' }); });
  bad('a yard log with an extra arrive entry', (s) => { s.log.push({ n: s.log.length + 1, type: 'arrive', cause: 'x' }); });
  bad('a yard log with an extra unload entry', (s) => { s.log.push({ n: s.log.length + 1, type: 'unload', cause: 'x' }); });
  bad('a yard log with an extra carry entry', (s) => { s.log.push({ n: s.log.length + 1, type: 'carry', cause: 'x' }); });
  bad('a yard log entry of an unknown type', (s) => { s.log.push({ n: s.log.length + 1, type: 'teleport', cause: 'x' }); });
  bad('a yard log entry with a blank cause', (s) => { s.log[1].cause = ' '; });
  bad('a yard log with a second start', (s) => { s.log.push({ n: s.log.length + 1, type: 'start', cause: 'x' }); });
  bad('an empty yard log', (s) => { s.log = []; });
  bad('a yard log that is not a list', (s) => { s.log = {}; });
  bad('the money changed in the ledger part', (s) => { s.ledger.cash += 1; });
  bad('a ledger log entry removed', (s) => { s.ledger.log.splice(3, 1); });
  bad('a ledger that is missing', (s) => { delete s.ledger; });
  bad('crates that are not a list', (s) => { s.crates = {}; });
  bad('parts that are not a list', (s) => { s.parts = null; });
  bad('uses that are a list', (s) => { s.uses = []; });
  bad('uses that are missing', (s) => { delete s.uses; });
  bad('a version that is not 1', (s) => { s.version = 2; });
  bad('a crate left on the tender after it was unloaded', (s) => { crate(s, 'u1-crate').place = 'tender'; }, baseD);
  bad('an unloaded crate in the yard with no carry entry', (s) => { crate(s, 'u1-crate').place = 'yard_bay'; }, baseD);
  bad('a crate on the tender after it arrived and was unloaded (arrived order with the crate at the dock)', (s) => { crate(s, 'x1-crate').place = 'dock'; }, baseB);
  bad('an arrived order with the crate in the yard', (s) => { crate(s, 'x1-crate').place = 'yard_bay'; }, baseB);
  bad('a log that says the crate was carried when it was not', (s) => { s.log.push({ n: s.log.length + 1, type: 'carry', cause: 'x' }); }, baseB);
  for (const b of [null, undefined, 'text', 5, [], true, {}, { version: 1 }]) check(throws(() => C.restoreYard(b)), 'restore must reject a snapshot that is ' + J(b));
  pass('restore rejects every listed kind of corrupt data and accepts the good ones');
}

// ===================================================================== several orders at once
{
  const Y = mk();
  place(Y, 'a', 'tools', 5); place(Y, 'b', 'line', 5); place(Y, 'c', 'rope', 5);
  for (const id of ['a', 'b', 'c']) call(Y, 'loadTender', { orderId: id, hour: 6 });
  check(Y.crates().length === 3 && J(Y.crates().map((c) => c.id)) === J(['a-crate', 'b-crate', 'c-crate']) && J(Y.crates().map((c) => c.contains.length)) === J([4, 3, 1]), 'three orders make three crates with their own parts inside');
  for (const id of ['a', 'b', 'c']) call(Y, 'arrive', { orderId: id, hour: 31 });
  call(Y, 'unloadCrate', { orderId: 'b', hour: 32 });
  check(Y.where('a-crate') === 'tender' && Y.where('b-crate') === 'dock' && Y.where('c-crate') === 'tender', 'unloading one crate moves only that crate');
  call(Y, 'carryToYard', { orderId: 'b' });
  call(Y, 'openCrate', { orderId: 'b', hour: 33 });
  check(J(Y.parts().map((p) => p.id)) === J(['b-p1', 'b-p2', 'b-p3']) && J(Y.crate('a-crate').contains) === J(['a-p1', 'a-p2', 'a-p3', 'a-p4']) && Y.where('a-p1') === 'crate:a-crate' && Y.where('c-p1') === 'crate:c-crate', 'opening one crate makes only its parts; the others stay inside their closed crates');
  refuse(Y, () => call(Y, 'usePart', { partId: 'a-p1', useId: 'ua' }), 'using a part of a crate that is still on the tender');
  call(Y, 'usePart', { partId: 'b-p2', useId: 'ub' });
  check(Y.where('b-p2') === 'used' && Y.where('b-p1') === 'yard_bay' && Y.parts().length === 3 && J(Y.bay()) === J(['b-crate', 'b-p1', 'b-p3']), 'using one part leaves the rest of the crate alone');
  check(J(Y.money()) === J({ cash: 60000, credit: 940000 - 420 - 24 - 38 }), 'three orders were debited once each');
  const ids = [].concat(Y.crates().map((x) => x.id), Y.crates().reduce((a, x) => a.concat(x.contains), []), Y.parts().map((x) => x.id));
  check(new Set(ids).size === ids.length && ids.length === 3 + 4 + 1 + 3, 'every item is in one place: 3 crates, parts of a and c inside, b parts outside');
  place(Y, 'd', 'tarp', 40);
  const w = Y.paper(40).onTheWay.map((o) => o.id);
  check(J(w) === J(['d']), 'the weekly paper lists only d as still on its way (a and c have arrived, b is opened), got ' + J(w));
  pass('several orders at once: each has its own crate and its own parts');
}

// ===================================================================== views are copies; inputs are never changed
{
  const Y = upTo('open');
  const c = Y.crate('o1-crate'); c.place = 'tender'; c.contains.push('x'); c.opened = false;
  check(Y.crate('o1-crate').place === 'yard_bay' && Y.crate('o1-crate').contains.length === 0 && Y.crate('o1-crate').opened === true, 'changing a crate a view returned must not change the yard');
  const cs = Y.crates(); cs.pop();
  check(Y.crates().length === 1, 'changing the crates list must not change the yard');
  const p = Y.part('o1-p2'); p.place = 'used'; p.name = 'x';
  const ps = Y.parts(); ps[0].place = 'used'; ps.pop();
  check(Y.part('o1-p2').place === 'yard_bay' && Y.part('o1-p2').name === 'hammer' && Y.parts().length === 4, 'changing a part a view returned must not change the yard');
  check(Y.parts().filter((x) => x.place === 'yard_bay').length === 4 && Y.part('o1-p1').place === 'yard_bay', 'only a real use may take a part out of the yard bay');
  const b = Y.bay(); b.push('free'); const l = Y.log(); l.pop(); const m = Y.moneyLog(); m.pop(); const o = Y.order('o1'); o.state = 'placed'; const os = Y.orders(); os.pop(); const mo = Y.money(); mo.cash = 0;
  check(Y.bay().length === 5 && Y.log().length === 6 && Y.moneyLog().length === 7 && Y.order('o1').state === 'opened' && Y.orders().length === 1 && Y.money().cash === 60000, 'changing any list or object a view returned must not change the yard');
  check(Y.crate('nope') === null && Y.part('nope') === null && Y.order('nope') === null && Y.where('nope') === null && Y.where(null) === null && Y.where(5) === null, 'unknown ids answer null');
  check(!Object.keys(Y).some((k) => /^(add|give|create|spawn|set|grant|refill|deliver|stock|make|mint|credit|cash|deposit|topup|unpack|appear|teleport)/i.test(k)), 'the yard must offer no way to invent a part, a crate or money: ' + Object.keys(Y).join(','));
  check(!Object.keys(Y).some((k) => /tick|update|timer|time|auto|wait|run|step|advance|random/i.test(k)) && !Object.keys(C).some((k) => /tick|update|timer|random/i.test(k)), 'there must be no timer or tick entry point');
  pass('every view is a copy, frozen inputs are never changed, and the yard has no door to make things');
}

// ===================================================================== a long random run
{
  const IDS = ['a', 'b', 'c'], WEATHER = ['storm', 'fog', 'rain', 'fair'];
  const OPS = ['place', 'place', 'cancel', 'loadTender', 'delay', 'arrive', 'unloadCrate', 'carryToYard', 'openCrate', 'usePart', 'usePart', 'restore', 'replay'];
  let refused = 0, done = 0;
  for (let run = 0; run < 120; run++) {
    let Y = C.createYard({ cash: Math.floor(rnd() * 70000), credit: 5000 + Math.floor(rnd() * 100000), cause: 'random run' });
    let hour = 5; const usedIds = new Set();
    for (let k = 0; k < 90; k++) {
      const op = pick(OPS), id = pick(IDS), before = snapOf(Y), n = Y.log().length, mn = Y.moneyLog().length;
      hour += rnd() < 0.5 ? 0 : Math.floor(rnd() * 30);
      let ok = true;
      try {
        if (op === 'place') place(Y, id, pick(ENTRIES).id, hour);
        else if (op === 'replay') { const o = Y.order(id); place(Y, id, o ? o.entry : 'rope', hour); }
        else if (op === 'cancel') Y.cancelOrder({ orderId: id, hour, cause: 'r' });
        else if (op === 'restore') Y = C.restoreYard(JSON.parse(snapOf(Y)));
        else if (op === 'usePart') { const pid = id + '-p' + (1 + Math.floor(rnd() * 4)); call(Y, 'usePart', { partId: pid, useId: 'u' + Math.floor(rnd() * 8) }, rnd() < 0.15 ? { partAtSite: true, partFitted: false } : undefined); }
        else if (op === 'delay') call(Y, 'delay', { orderId: id, hour, weather: pick(WEATHER) });
        else call(Y, op, { orderId: id, hour }, rnd() < 0.15 ? { x: false } : undefined);
      } catch (e) {
        ok = false; refused++;
        check(e instanceof Error && e.name === 'Error', 'run ' + run + ': a refusal must be a plain Error, got ' + (e && e.name) + ': ' + (e && e.message));
        check(snapOf(Y) === before && Y.log().length === n && Y.moneyLog().length === mn, 'run ' + run + ': a refused ' + op + ' must change nothing and log nothing');
      }
      if (ok) done++;
      // invariants
      const os = Y.orders(), cr = Y.crates(), pr = Y.parts();
      let spent = 0;
      for (const o of os) {
        const e = P.entry(o.entry), want = o.state === 'placed' || o.state === 'cancelled' ? 0 : 1;
        const my = cr.filter((c) => c.order === o.id);
        check(my.length === want, 'run ' + run + ': an order has exactly one crate once shipped and none before, order ' + o.id + ' is ' + o.state + ' with ' + my.length);
        if (my.length) {
          const c = my[0], ids = P.partIds(o.id, o.entry), outside = pr.filter((p) => p.order === o.id);
          check(o.state === 'opened' ? c.place === 'yard_bay' : o.state === 'unloaded' ? (c.place === 'dock' || c.place === 'yard_bay') : c.place === 'tender', 'run ' + run + ': the crate place must follow the order state');
          if (o.state === 'opened') check(c.contains.length === 0 && outside.length === ids.length, 'run ' + run + ': an opened crate is empty and all its parts exist');
          else check(J(c.contains) === J(ids) && outside.length === 0, 'run ' + run + ': a closed crate holds all its part ids and no part exists outside it');
        }
        if (o.state !== 'cancelled') spent += costOf(e).credit * 1000 + costOf(e).cash;
      }
      const usedParts = pr.filter((p) => p.place === 'used').length;
      check(usedParts === Object.keys(Y.snapshot().uses).length, 'run ' + run + ': every used part has exactly one use record');
      check(Y.money().cash >= 0 && Y.money().credit >= 0 && C.audit(Y) === true, 'run ' + run + ': money never below zero and audit passes');
      Y.log().forEach((e, i) => { if (e.n !== i + 1) check(false, 'run ' + run + ': the yard log must have no gaps'); });
      if (k % 23 === 0) check(snapOf(C.restoreYard(JSON.parse(snapOf(Y)))) === snapOf(Y), 'run ' + run + ': a restore must give an identical yard');
    }
  }
  check(refused > 2500 && done > 1500, 'the random run must try many refusals and many good steps: ' + refused + ' refused, ' + done + ' done');
  pass('120 random runs of 90 steps: one crate per shipped order, parts only after opening, refusals change nothing');
}

console.log('PASS: ' + groups + ' test groups passed');
