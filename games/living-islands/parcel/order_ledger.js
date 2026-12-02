// ORDER LEDGER for The Gift (Living Islands): the in-game money ledger and the life of every catalogue order.
// Part 2 of 3. Uses part 1 (prices.js). Pure logic: no page, no timers, no random, no files.
// The log is the source of truth: money and orders are derived from it, and a restore replays it with the same rules as live use.
// Time is never read: an hour comes in as an argument, and every physical fact comes in as an explicit witness.
(function () {
  'use strict';
  const P = (typeof module !== 'undefined') ? require('./prices.js') : window.Parcel.prices;
  const STATES = ['placed', 'in_transit', 'delayed', 'arrived', 'unloaded', 'opened', 'cancelled'];
  const TYPES = ['start', 'order', 'cancel', 'ship', 'delay', 'arrive', 'unload', 'opened'];
  const KEYS = {
    start: 'cash,cause,credit,n,type',
    order: 'cash,cause,credit,entry,hour,n,order,type',
    cancel: 'cash,cause,credit,hour,n,order,type',
    ship: 'cash,cause,credit,hour,n,order,type',
    delay: 'by,cash,cause,credit,hour,n,order,type,weather',
    arrive: 'cash,cause,credit,hour,n,order,type',
    unload: 'cash,cause,credit,hour,n,order,type',
    opened: 'cash,cause,credit,hour,n,order,type'
  };
  const cp = (o) => JSON.parse(JSON.stringify(o));
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const fail = (m) => { throw new Error(m); };
  const isHour = (h) => typeof h === 'number' && isFinite(h) && h >= 0;
  const isInt = (n) => typeof n === 'number' && Number.isInteger(n);
  const keysOf = (o) => Object.keys(o).sort().join();
  // the same data whatever order its keys were written in
  const canon = (o) => JSON.stringify(o, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((r, x) => { r[x] = v[x]; return r; }, {}) : v));

  function need(w, keys, label) {
    if (!w || typeof w !== 'object') fail(label + ': witness is missing');
    for (const k of keys) {
      if (!has(w, k)) fail(label + ': witness ' + k + ' is missing');
      if (w[k] !== true) fail(label + ': witness ' + k + ' is ' + (w[k] === false ? 'false' : 'unknown') + ', not true');
    }
  }

  function build(st) {
    const orders = new Map();
    const logArr = [];
    let cash = 0, credit = 0;

    // Check one log entry against the current state and, only if every check passes, apply it. Live calls and restore both go through here.
    function apply(e) {
      if (!e || typeof e !== 'object') fail('bad log entry');
      if (e.n !== logArr.length + 1) fail('bad log: entry ' + e.n + ' is not number ' + (logArr.length + 1));
      if (TYPES.indexOf(e.type) < 0) fail('bad log: unknown type ' + e.type);
      if (keysOf(e) !== KEYS[e.type]) fail('bad log entry ' + e.n + ': unexpected fields');
      if (typeof e.cause !== 'string' || !e.cause.trim()) fail('bad log entry ' + e.n + ': a named cause is required');
      if (!isInt(e.cash) || !isInt(e.credit)) fail('bad log entry ' + e.n + ': money must be whole numbers');
      if ((e.type === 'start') !== (e.n === 1)) fail('bad log: only entry 1 may be the start');
      if (e.type === 'start') {
        if (e.cash < 0 || e.credit < 0) fail('bad log: opening funds cannot be negative');
        cash = e.cash; credit = e.credit;
        logArr.push(cp(e));
        return null;
      }
      if (!P.isId(e.order)) fail('bad log entry ' + e.n + ': order id must be a plain id');
      if (!isHour(e.hour)) fail('bad log entry ' + e.n + ': hour must be a number of game hours');
      if (e.type === 'order') {
        if (orders.has(e.order)) fail('order ' + e.order + ' already exists');
        const ent = P.entry(e.entry);
        if (!ent) fail('no such catalogue entry: ' + String(e.entry));
        const c = P.cost(ent);
        if (e.cash !== -c.cash || e.credit !== -c.credit) fail('the debit must be exactly the price of ' + ent.id);
        if (cash - c.cash < 0 || credit - c.credit < 0) fail('the funds cannot cover order ' + e.order);
        cash -= c.cash; credit -= c.credit;
        const o = { id: e.order, entry: ent.id, cost: c, placed: e.hour, due: P.etaFor(e.hour, ent.extra), delays: 0, delayH: 0, state: 'placed', reason: '', hour: e.hour };
        orders.set(o.id, o);
        logArr.push(cp(e));
        return o;
      }
      const o = orders.get(e.order);
      if (!o) fail('no such order: ' + e.order);
      if (e.hour < o.hour) fail('order ' + o.id + ': hour ' + e.hour + ' is before its last step at ' + o.hour);
      if (e.type !== 'cancel' && (e.cash !== 0 || e.credit !== 0)) fail('bad log entry ' + e.n + ': only an order or a cancel moves money');
      if (e.type === 'cancel') {
        if (o.state !== 'placed') fail('order ' + o.id + ' cannot be cancelled: ' + (o.state === 'cancelled' ? 'it is already cancelled' : 'it has shipped'));
        const r = P.refund(o.cost);
        if (e.cash !== r.cash || e.credit !== r.credit) fail('a cancel must refund exactly what was paid');
        cash += r.cash; credit += r.credit;
        o.state = 'cancelled'; o.reason = '';
      } else if (e.type === 'ship') {
        if (o.state !== 'placed') fail('order ' + o.id + ' cannot ship from ' + o.state);
        o.state = 'in_transit';
      } else if (e.type === 'delay') {
        if (o.state !== 'in_transit' && o.state !== 'delayed') fail('order ' + o.id + ' is not on the tender, so it cannot be delayed');
        if (e.hour < o.due) fail('order ' + o.id + ' is not due until ' + P.clockText(o.due) + ', so the boat cannot be late yet');
        const d = P.weatherDelay(e.weather);
        if (d <= 0) fail(e.weather + ' weather does not stop the boat landing');
        if (o.delays >= P.MAX_WEATHER_DELAYS) fail('order ' + o.id + ' has already been delayed the most it can be');
        if (e.by !== d) fail('a ' + e.weather + ' delay is ' + d + ' hours');
        o.due += d; o.delays += 1; o.delayH += d; o.state = 'delayed';
        o.reason = 'The boat could not land in ' + e.weather + ' weather: ' + d + ' hours late.';
      } else if (e.type === 'arrive') {
        if (o.state !== 'in_transit' && o.state !== 'delayed') fail('order ' + o.id + ' is not on the tender, so it cannot arrive');
        if (e.hour < o.due) fail('order ' + o.id + ' is not due until ' + P.clockText(o.due));
        o.state = 'arrived'; o.reason = '';
      } else if (e.type === 'unload') {
        if (o.state !== 'arrived') fail('order ' + o.id + ' cannot be unloaded from ' + o.state);
        o.state = 'unloaded';
      } else if (e.type === 'opened') {
        if (o.state !== 'unloaded') fail('order ' + o.id + ' cannot be opened from ' + o.state);
        o.state = 'opened';
      }
      o.hour = e.hour;
      logArr.push(cp(e));
      return o;
    }

    // ---- load: replay the saved log with the same rules ----
    if (!Array.isArray(st.log)) fail('bad snapshot: log');
    for (const e of st.log) apply(e);
    if (st.log.length === 0) fail('bad snapshot: the log must start with the opening funds');
    if (st.cash !== cash || st.credit !== credit) fail('bad snapshot: the money does not match the log');
    if (!Array.isArray(st.orders) || canon(st.orders) !== canon(Array.from(orders.values()).sort(byId))) fail('bad snapshot: the orders do not match the log');

    function byId(a, b) { return a.id < b.id ? -1 : a.id > b.id ? 1 : 0; }
    const args = (a, label) => {
      if (!a || typeof a !== 'object') fail(label + ': arguments missing');
      if (typeof a.cause !== 'string' || !a.cause.trim()) fail(label + ': a named cause is required');
      return a;
    };
    const orderOf = (a, label) => {
      if (!P.isId(a.orderId)) fail(label + ': order id must be a plain id');
      const o = orders.get(a.orderId);
      if (!o) fail(label + ': no such order ' + a.orderId);
      return o;
    };
    const hourOf = (a, label) => { if (!isHour(a.hour)) fail(label + ': hour must be a number of game hours'); return a.hour; };
    const note = (type, f) => apply(Object.assign({ n: logArr.length + 1, type }, f));

    const api = {
      placeOrder(a) {
        args(a, 'placeOrder');
        if (!P.isId(a.orderId)) fail('placeOrder: order id must be a plain id');
        const ent = P.entry(a.entryId);
        if (!ent) fail('placeOrder: no such catalogue entry ' + String(a.entryId));
        const old = orders.get(a.orderId);
        if (old) {
          if (old.entry !== ent.id) fail('placeOrder: order id ' + a.orderId + ' was already used for something else');
          return { ok: true, replayed: true, state: old.state };
        }
        const hour = hourOf(a, 'placeOrder');
        const r = P.affordable({ cash, credit }, ent);
        if (!r.ok) fail('placeOrder: ' + r.why);
        const o = note('order', { order: a.orderId, entry: ent.id, hour, cash: -r.cost.cash, credit: -r.cost.credit, cause: a.cause });
        return { ok: true, replayed: false, state: o.state };
      },
      cancelOrder(a) {
        args(a, 'cancelOrder');
        const o = orderOf(a, 'cancelOrder'), hour = hourOf(a, 'cancelOrder');
        if (o.state === 'cancelled') fail('cancelOrder: order ' + o.id + ' is already cancelled');
        if (o.state !== 'placed') fail('cancelOrder: order ' + o.id + ' has shipped and cannot be cancelled');
        const r = P.refund(o.cost);
        note('cancel', { order: o.id, hour, cash: r.cash, credit: r.credit, cause: a.cause });
        return { ok: true, refund: r };
      },
      ship(a) {
        args(a, 'ship');
        const o = orderOf(a, 'ship'), hour = hourOf(a, 'ship');
        need(a.witness, ['tenderLoaded'], 'ship');
        note('ship', { order: o.id, hour, cash: 0, credit: 0, cause: a.cause });
        return { ok: true };
      },
      delay(a) {
        args(a, 'delay');
        const o = orderOf(a, 'delay'), hour = hourOf(a, 'delay');
        need(a.witness, ['boatCannotLand'], 'delay');
        const by = P.weatherDelay(a.weather);
        note('delay', { order: o.id, hour, weather: a.weather, by, cash: 0, credit: 0, cause: a.cause });
        return { ok: true, by };
      },
      arrive(a) {
        args(a, 'arrive');
        const o = orderOf(a, 'arrive'), hour = hourOf(a, 'arrive');
        need(a.witness, ['tenderAtDock'], 'arrive');
        note('arrive', { order: o.id, hour, cash: 0, credit: 0, cause: a.cause });
        return { ok: true };
      },
      unload(a) {
        args(a, 'unload');
        const o = orderOf(a, 'unload'), hour = hourOf(a, 'unload');
        need(a.witness, ['crateUnloaded'], 'unload');
        note('unload', { order: o.id, hour, cash: 0, credit: 0, cause: a.cause });
        return { ok: true };
      },
      open(a) {
        args(a, 'open');
        const o = orderOf(a, 'open'), hour = hourOf(a, 'open');
        need(a.witness, ['crateOpen'], 'open');
        note('opened', { order: o.id, hour, cash: 0, credit: 0, cause: a.cause });
        return { ok: true };
      },
      money: () => ({ cash, credit }),
      order: (id) => (typeof id === 'string' && orders.has(id) ? cp(orders.get(id)) : null),
      orders: () => Array.from(orders.values()).sort(byId).map(cp),
      // true while the order is on the water: shipped and not yet at the dock
      inTransit: (id) => { const o = orders.get(id); return !!o && (o.state === 'in_transit' || o.state === 'delayed'); },
      statusText(id) {
        const o = orders.get(id); if (!o) fail('statusText: no such order');
        const due = P.clockText(o.due);
        switch (o.state) {
          case 'placed': return 'Order placed and paid. The tender has not left yet. It is due about ' + due + '.';
          case 'in_transit': return 'On the tender, due about ' + due + '.';
          case 'delayed': return o.reason + ' Now due about ' + due + '.';
          case 'arrived': return 'The tender is at the dock with your crate aboard.';
          case 'unloaded': return 'The crate is off the tender.';
          case 'opened': return 'The crate has been opened.';
          default: return 'Cancelled before it shipped. The money was given back.';
        }
      },
      // the weekly paper: a read-only listing of what the ledger allows right now. It cannot order, make stock or make money.
      paper(hour) {
        if (!isHour(hour)) fail('paper: hour must be a number of game hours');
        const entries = P.catalogue().map((e) => {
          const r = P.affordable({ cash, credit }, e);
          return { id: e.id, name: e.name, kind: e.kind, price: e.price, cash: r.cost.cash, credit: r.cost.credit, orderable: r.ok, why: r.why, arrives: P.etaFor(hour, e.extra) };
        });
        const onTheWay = Array.from(orders.values()).filter((o) => o.state === 'placed' || o.state === 'in_transit' || o.state === 'delayed')
          .sort(byId).map((o) => ({ id: o.id, entry: o.entry, state: o.state, due: o.due, reason: o.reason }));
        return { week: Math.floor(hour / P.WEEK_HOURS) + 1, entries, onTheWay };
      },
      log: () => logArr.map(cp),
      snapshot() {
        return { version: 1, cash, credit, orders: api.orders(), log: logArr.map(cp) };
      }
    };
    return api;
  }

  function createLedger(a) {
    a = a === undefined ? {} : a;
    if (!a || typeof a !== 'object') fail('createLedger: arguments must be an object');
    const cash = a.cash === undefined ? P.START_CASH : a.cash, credit = a.credit === undefined ? P.START_CREDIT : a.credit;
    if (!P.isWhole(cash) || !P.isWhole(credit)) fail('createLedger: opening funds must be whole amounts, zero or more');
    const cause = a.cause === undefined ? 'The gift: opening funds' : a.cause;
    if (typeof cause !== 'string' || !cause.trim()) fail('createLedger: a named cause is required');
    const L = build({ log: [{ n: 1, type: 'start', cash, credit, cause }], cash, credit, orders: [] });
    return L;
  }
  function restoreLedger(snap) {
    if (!snap || typeof snap !== 'object' || snap.version !== 1) fail('bad snapshot');
    for (const k of ['orders', 'log']) if (!Array.isArray(snap[k])) fail('bad snapshot: ' + k);
    return build(cp(snap));
  }
  // audit a live ledger: throws if any rule is broken (the same rules restore uses)
  function audit(ledger) { build(cp(ledger.snapshot())); return true; }
  const api = { createLedger, restoreLedger, audit, STATES, TYPES };
  if (typeof module !== 'undefined') module.exports = api; else { window.Parcel = window.Parcel || {}; window.Parcel.ledger = api; }
})();
