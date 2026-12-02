// CRATE and CONTENTS HANDOFF for The Gift (Living Islands): the one physical crate of an order, from the tender to the dock to the yard bay,
// and the parts that exist only inside it until it is opened. Part 3 of 3. Uses part 1 (prices.js) and part 2 (order_ledger.js).
// Pure logic: no page, no timers, no random, no files. Every physical fact arrives as an explicit witness; nothing is inferred from time.
// Custody places follow custody/custody.js: tender, dock, yard_bay (a used part is in the place 'used').
(function () {
  'use strict';
  const P = (typeof module !== 'undefined') ? require('./prices.js') : window.Parcel.prices;
  const O = (typeof module !== 'undefined') ? require('./order_ledger.js') : window.Parcel.ledger;
  const TYPES = ['start', 'load', 'arrive', 'unload', 'carry', 'open', 'use'];
  const CRATE_PLACES = ['tender', 'dock', 'yard_bay'];
  const cp = (o) => JSON.parse(JSON.stringify(o));
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const fail = (m) => { throw new Error(m); };
  const byId = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const canon = (o) => JSON.stringify(o, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((r, x) => { r[x] = v[x]; return r; }, {}) : v));

  function need(w, keys, label) {
    if (!w || typeof w !== 'object') fail(label + ': witness is missing');
    for (const k of keys) {
      if (!has(w, k)) fail(label + ': witness ' + k + ' is missing');
      if (w[k] !== true) fail(label + ': witness ' + k + ' is ' + (w[k] === false ? 'false' : 'unknown') + ', not true');
    }
  }

  function build(st) {
    const L = O.restoreLedger(st.ledger);
    const crates = new Map(), parts = new Map(), uses = new Map();
    const logArr = [];

    // ---- load and audit (restore uses exactly the same rules as live operation) ----
    if (!Array.isArray(st.crates) || !Array.isArray(st.parts) || !Array.isArray(st.log) || !st.uses || typeof st.uses !== 'object' || Array.isArray(st.uses)) fail('bad snapshot');
    const CK = 'contains,entry,id,label,opened,order,place';
    for (const c of st.crates) {
      if (!c || typeof c !== 'object' || Object.keys(c).sort().join() !== CK) fail('bad crate');
      if (!P.isId(c.order) || c.id !== P.crateId(c.order) || crates.has(c.id)) fail('bad or duplicate crate id');
      if (CRATE_PLACES.indexOf(c.place) < 0 || typeof c.opened !== 'boolean') fail('bad crate ' + c.id);
      crates.set(c.id, cp(c));
    }
    const PK = 'entry,id,name,order,place';
    for (const p of st.parts) {
      if (!p || typeof p !== 'object' || Object.keys(p).sort().join() !== PK) fail('bad part');
      if (typeof p.id !== 'string' || parts.has(p.id)) fail('bad or duplicate part id');
      if (p.place !== 'yard_bay' && p.place !== 'used') fail('bad part ' + p.id);
      parts.set(p.id, cp(p));
    }
    for (const k of Object.keys(st.uses)) { if (!P.isId(k) || typeof st.uses[k] !== 'string') fail('bad use record'); uses.set(k, st.uses[k]); }
    const orders = L.orders();
    for (const o of orders) {
      const c = crates.get(o.id + '-crate');
      if (o.state === 'placed' || o.state === 'cancelled') {
        if (c) fail('order ' + o.id + ' has a crate before it shipped');
        continue;
      }
      if (!c || c.order !== o.id || c.entry !== o.entry) fail('order ' + o.id + ' has shipped but has no crate');
      if (c.label !== P.crateLabel(o.id, o.entry)) fail('crate ' + c.id + ' has the wrong label');
      const pids = P.partIds(o.id, o.entry), names = P.contents(o.entry);
      if (o.state === 'in_transit' || o.state === 'delayed' || o.state === 'arrived') {
        if (c.place !== 'tender') fail('crate ' + c.id + ' must still be on the tender');
      } else if (c.place === 'tender') fail('crate ' + c.id + ' is unloaded but still on the tender');
      if (o.state === 'opened') {
        if (c.place !== 'yard_bay' || !c.opened || c.contains.length !== 0) fail('crate ' + c.id + ' is open but is not empty in the yard bay');
        pids.forEach((id, i) => {
          const p = parts.get(id);
          if (!p || p.order !== o.id || p.entry !== o.entry || p.name !== names[i]) fail('part ' + id + ' is missing or wrong');
        });
      } else {
        if (c.opened || canon(c.contains) !== canon(pids)) fail('crate ' + c.id + ' must still be closed with all its parts inside');
      }
    }
    for (const c of crates.values()) { const o = L.order(c.order); if (!o || o.state === 'placed' || o.state === 'cancelled') fail('crate ' + c.id + ' has no shipped order'); }
    for (const p of parts.values()) { const o = L.order(p.order); if (!o || o.state !== 'opened') fail('part ' + p.id + ' exists but its crate was never opened'); if (P.partIds(p.order, p.entry).indexOf(p.id) < 0) fail('part ' + p.id + ' does not belong to its order'); }
    const usedParts = new Set(uses.values());
    if (usedParts.size !== uses.size) fail('a part has two use records');
    for (const p of parts.values()) if ((p.place === 'used') !== usedParts.has(p.id)) fail('part ' + p.id + ' use record and place disagree');
    for (const id of usedParts) if (!parts.has(id)) fail('a use record names a part that does not exist');
    st.log.forEach((e, i) => {
      if (!e || e.n !== i + 1 || TYPES.indexOf(e.type) < 0 || typeof e.cause !== 'string' || !e.cause.trim()) fail('bad log at ' + (i + 1));
      if ((e.type === 'start') !== (i === 0)) fail('bad log at ' + (i + 1));
      logArr.push(cp(e));
    });
    if (logArr.length === 0) fail('bad snapshot: log is empty');
    const count = (t) => logArr.filter((e) => e.type === t).length;
    const opened = orders.filter((o) => o.state === 'opened').length;
    const inState = (...ss) => orders.filter((o) => ss.indexOf(o.state) >= 0).length;
    const inYard = Array.from(crates.values()).filter((c) => c.place === 'yard_bay').length;
    if (count('load') !== crates.size || count('arrive') !== inState('arrived', 'unloaded', 'opened') || count('unload') !== inState('unloaded', 'opened') ||
      count('carry') !== inYard || count('open') !== opened || count('use') !== uses.size) fail('the log does not match the crates and parts');

    // ---- helpers ----
    const note = (type, f) => { logArr.push(Object.assign({ n: logArr.length + 1, type }, f)); };
    const args = (a, label) => {
      if (!a || typeof a !== 'object') fail(label + ': arguments missing');
      if (typeof a.cause !== 'string' || !a.cause.trim()) fail(label + ': a named cause is required');
      return a;
    };
    const crateFor = (a, label) => {
      if (!P.isId(a.orderId)) fail(label + ': order id must be a plain id');
      const c = crates.get(P.crateId(a.orderId));
      if (!c) fail(label + ': order ' + a.orderId + ' has no crate (it has not shipped)');
      return c;
    };
    const wrap = (label, fn) => function (a) { args(a, label); return fn(a); };

    const api = {
      // ---- money and the order life, straight from the ledger ----
      placeOrder(a) { return L.placeOrder(a); },
      cancelOrder(a) { return L.cancelOrder(a); },
      delay(a) { return L.delay(a); },
      // the tender leaves with the crate on it: the one crate comes into being here, on the tender
      loadTender: wrap('loadTender', (a) => {
        const o = L.order(a.orderId);
        if (o && crates.has(P.crateId(a.orderId))) fail('loadTender: order ' + a.orderId + ' already has its crate');
        L.ship(a);
        const id = P.crateId(a.orderId);
        crates.set(id, { id, order: o.id, entry: o.entry, label: P.crateLabel(o.id, o.entry), place: 'tender', contains: P.partIds(o.id, o.entry), opened: false });
        note('load', { order: o.id, crate: id, to: 'tender', cause: a.cause });
        return { ok: true, crate: id };
      }),
      arrive: wrap('arrive', (a) => {
        const c = crateFor(a, 'arrive');
        L.arrive(a);
        note('arrive', { order: c.order, crate: c.id, at: 'dock', cause: a.cause });
        return { ok: true, crate: c.id };
      }),
      unloadCrate: wrap('unloadCrate', (a) => {
        const c = crateFor(a, 'unloadCrate');
        if (c.place !== 'tender') fail('unloadCrate: the crate is at ' + c.place + ', not on the tender');
        need(a.witness, ['tenderAtDock', 'itemSupportedOnDock'], 'unloadCrate');
        L.unload({ orderId: a.orderId, hour: a.hour, witness: { crateUnloaded: true }, cause: a.cause });
        c.place = 'dock';
        note('unload', { order: c.order, crate: c.id, from: 'tender', to: 'dock', cause: a.cause });
        return { ok: true };
      }),
      carryToYard: wrap('carryToYard', (a) => {
        const c = crateFor(a, 'carryToYard');
        if (c.place !== 'dock') fail('carryToYard: the crate is at ' + c.place + ', not on the dock');
        need(a.witness, ['bayClear', 'itemSupportedInBay'], 'carryToYard');
        c.place = 'yard_bay';
        note('carry', { order: c.order, crate: c.id, from: 'dock', to: 'yard_bay', cause: a.cause });
        return { ok: true };
      }),
      // opening needs the crate in the yard bay and a witness that the lid is open; only then do the parts exist, in the yard bay
      openCrate: wrap('openCrate', (a) => {
        const c = crateFor(a, 'openCrate');
        if (c.opened) fail('openCrate: the crate is already open');
        if (c.place !== 'yard_bay') fail('openCrate: the crate is at ' + c.place + ', not in the yard bay');
        need(a.witness, ['lidOpen'], 'openCrate');
        L.open({ orderId: a.orderId, hour: a.hour, witness: { crateOpen: true }, cause: a.cause });
        const names = P.contents(c.entry), ids = c.contains.slice();
        ids.forEach((id, i) => parts.set(id, { id, order: c.order, entry: c.entry, name: names[i], place: 'yard_bay' }));
        c.contains = []; c.opened = true;
        note('open', { order: c.order, crate: c.id, parts: ids, to: 'yard_bay', cause: a.cause });
        return { ok: true, parts: ids };
      }),
      // a part from an order can be used exactly once; the use id is the key, so a replay changes nothing
      usePart: wrap('usePart', (a) => {
        if (!P.isId(a.useId)) fail('usePart: a use id is needed');
        if (typeof a.partId !== 'string') fail('usePart: a part id is needed');
        if (uses.has(a.useId)) {
          if (uses.get(a.useId) !== a.partId) fail('usePart: use id ' + a.useId + ' was already used for something else');
          return { ok: true, replayed: true };
        }
        const p = parts.get(a.partId);
        if (!p) fail('usePart: ' + (crateHolding(a.partId) ? 'part ' + a.partId + ' is still inside its closed crate' : 'no such part ' + a.partId));
        if (p.place !== 'yard_bay') fail('usePart: part ' + p.id + ' has already been used');
        need(a.witness, ['partAtSite', 'partFitted'], 'usePart');
        p.place = 'used'; uses.set(a.useId, p.id);
        note('use', { order: p.order, part: p.id, use: a.useId, from: 'yard_bay', to: 'used', cause: a.cause });
        return { ok: true, replayed: false };
      }),
      // ---- views (copies only) ----
      money: () => L.money(),
      order: (id) => L.order(id),
      orders: () => L.orders(),
      inTransit: (id) => L.inTransit(id),
      statusText: (id) => L.statusText(id),
      paper: (hour) => L.paper(hour),
      crate: (id) => (crates.has(id) ? cp(crates.get(id)) : null),
      crates: () => Array.from(crates.values()).sort(byId).map(cp),
      part: (id) => (parts.has(id) ? cp(parts.get(id)) : null),
      parts: () => Array.from(parts.values()).sort(byId).map(cp),
      // where is it: a crate's place, 'crate:<id>' for a part still inside its closed crate, a part's place once it exists, else null
      where(id) {
        if (crates.has(id)) return crates.get(id).place;
        if (parts.has(id)) return parts.get(id).place;
        const h = crateHolding(id); return h ? 'crate:' + h : null;
      },
      // what is physically in the yard bay right now: ids, sorted
      bay: () => Array.from(crates.values()).filter((c) => c.place === 'yard_bay').map((c) => c.id).concat(Array.from(parts.values()).filter((p) => p.place === 'yard_bay').map((p) => p.id)).sort(),
      log: () => logArr.map(cp),
      moneyLog: () => L.log(),
      snapshot() {
        const u = {}; Array.from(uses.keys()).sort().forEach((k) => { u[k] = uses.get(k); });
        return { version: 1, ledger: L.snapshot(), crates: api.crates(), parts: api.parts(), uses: u, log: logArr.map(cp) };
      }
    };
    function crateHolding(partId) {
      for (const c of crates.values()) if (c.contains.indexOf(partId) >= 0) return c.id;
      return null;
    }
    return api;
  }

  function createYard(a) {
    a = a === undefined ? {} : a;
    if (!a || typeof a !== 'object') fail('createYard: arguments must be an object');
    const cause = a.cause === undefined ? 'The yard opens' : a.cause;
    if (typeof cause !== 'string' || !cause.trim()) fail('createYard: a named cause is required');
    const L = O.createLedger(a);
    return build({ version: 1, ledger: L.snapshot(), crates: [], parts: [], uses: {}, log: [{ n: 1, type: 'start', cause }] });
  }
  function restoreYard(snap) {
    if (!snap || typeof snap !== 'object' || snap.version !== 1 || !snap.ledger) fail('bad snapshot');
    return build(cp(snap));
  }
  function audit(yard) { build(cp(yard.snapshot())); return true; }
  const api = { createYard, restoreYard, audit, TYPES, CRATE_PLACES };
  if (typeof module !== 'undefined') module.exports = api; else { window.Parcel = window.Parcel || {}; window.Parcel.crate = api; }
})();
