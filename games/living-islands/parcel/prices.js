// PRICES for The Gift catalogue order (Living Islands): the fixed catalogue table and the pure money maths.
// Part 1 of 3. No page, no 3D, no timers, no random, no files. Every number marked "copied" comes from
// games/living-islands/gift_day.js at origin/citylab/cloud-islands and must be checked against it by a later test.
(function () {
  'use strict';
  // ---- copied from gift_day.js (START_CASH, START_CREDIT) ----
  const START_CASH = 60000;
  const START_CREDIT = 940000;
  // ---- copied from gift_day.js (BUILDS: credit = Math.round(total * .8), cash = total - credit) ----
  const CREDIT_PERCENT = 80;
  const CASH_PERCENT = 20;
  // ---- copied from gift_day.js (WEATHER_DELAY and MAX_WEATHER_DELAYS) ----
  const WEATHER_DELAY = { storm: 24, fog: 5, rain: 3, showers: 1, overcast: 0, fair: 0, clear: 0, goldenhour: 0 };
  const MAX_WEATHER_DELAYS = 2;
  // ---- copied from gift_day.js etaFor: next morning at 07:00 plus the item's extra hours ----
  const DAY_HOURS = 24;
  const ARRIVAL_HOUR = 7;
  // ---- ours, not from the game: one weekly paper issue is 7 days ----
  const WEEK_HOURS = 168;
  // ---- copied from gift_day.js (CATALOGUE, KITS, BUILDS totals). extra = hours added to the usual next-morning arrival.
  // For a build, price is the whole total; the game's text "tomorrow morning" is extra 0 and "the morning after next" is extra 24. ----
  const TABLE = [
    ['rope', 'Rope, 30 m', 'item', 38, 0], ['tools', 'Tool roll', 'item', 420, 0], ['seeds', 'Seed tin', 'item', 65, 0],
    ['oil', 'Lamp oil', 'item', 54, 0], ['tarp', 'Tarp', 'item', 120, 0], ['pump', 'Hand pump', 'item', 560, 24],
    ['nails', 'Nails, a tin', 'item', 28, 0], ['paint', 'Tin of paint', 'item', 46, 0], ['line', 'Fishing line', 'item', 24, 0],
    ['blanket', 'Wool blanket', 'item', 80, 0],
    ['battery', 'Bigger battery', 'kit', 180, 0], ['solar', 'Solar panel', 'kit', 140, 0],
    ['jetty', 'Jetty (finish the repair)', 'build', 18000, 0], ['cottage', 'Cottage', 'build', 85000, 24],
    ['cistern', 'Rain cistern', 'build', 6000, 0], ['hide', 'Wildlife hide', 'build', 9000, 0], ['kiosk', 'Kiosk', 'build', 42000, 24]
  ];
  // ---- ours, in our own words (from the game's "use" lines): what is physically inside the crate of one order ----
  const CONTENTS = {
    rope: ['rope coil'], tools: ['saw', 'hammer', 'plane', 'knife'], seeds: ['seed tin'], oil: ['lamp oil tin'], tarp: ['tarp'],
    pump: ['hand pump'], nails: ['nail tin'], paint: ['paint tin'], line: ['fishing line', 'hooks', 'floats'], blanket: ['wool blanket'],
    battery: ['battery pack'], solar: ['solar panel'],
    jetty: ['jetty planks', 'jetty rope'], cottage: ['cottage frame'], cistern: ['cistern tank'], hide: ['hide boards'], kiosk: ['kiosk frame']
  };
  const ID = /^[A-Za-z0-9_-]{1,40}$/;
  const fail = (m) => { throw new Error(m); };
  const isWhole = (n) => typeof n === 'number' && Number.isInteger(n) && n >= 0;
  const isId = (s) => typeof s === 'string' && ID.test(s);
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const mk = (r) => ({ id: r[0], name: r[1], kind: r[2], price: r[3], extra: r[4] });

  function catalogue() { return TABLE.map(mk); }
  function entry(id) {
    if (typeof id !== 'string') return null;
    const r = TABLE.find((x) => x[0] === id);
    return r ? mk(r) : null;
  }
  // the entry must be exactly the catalogue entry at its displayed price; anything else is refused
  function canon(e) {
    if (!e || typeof e !== 'object' || typeof e.id !== 'string') fail('That is not a catalogue entry.');
    const real = entry(e.id);
    if (!real) fail('That is not a catalogue entry: ' + e.id + '.');
    if (JSON.stringify(Object.keys(e).sort()) !== JSON.stringify(Object.keys(real).sort())) fail('That is not the catalogue entry as displayed.');
    for (const k of Object.keys(real)) if (e[k] !== real[k]) fail('That is not the catalogue entry at the displayed price.');
    return real;
  }
  function split(total) {
    if (!isWhole(total)) fail('A total must be a whole amount of money.');
    const credit = Math.round(total * CREDIT_PERCENT / 100);
    return { credit, cash: total - credit };
  }
  // what one order of this entry costs: an item or kit is all delivery credit; a build is split 80 and 20
  function cost(e) {
    const r = canon(e);
    return r.kind === 'build' ? split(r.price) : { credit: r.price, cash: 0 };
  }
  function checkFunds(f, label) {
    if (!f || typeof f !== 'object' || !isWhole(f.cash) || !isWhole(f.credit)) fail(label + ' needs whole amounts of cash and credit.');
  }
  const pound = (n) => (n < 0 ? '-' : '') + '£' + String(Math.abs(Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  function affordable(funds, e) {
    checkFunds(funds, 'Funds');
    const c = cost(e);
    if (c.cash > funds.cash) return { ok: false, cost: c, why: 'Not enough cash. You have ' + pound(funds.cash) + '.' };
    if (c.credit > funds.credit) return { ok: false, cost: c, why: 'Not enough delivery credit. You have ' + pound(funds.credit) + '.' };
    return { ok: true, cost: c, why: '' };
  }
  // what comes back when an order is cancelled: exactly what was paid, minus anything already given back, never more
  function refund(paid, already) {
    checkFunds(paid, 'A payment');
    const a = already === undefined ? { cash: 0, credit: 0 } : already;
    checkFunds(a, 'A refund so far');
    if (a.cash > paid.cash || a.credit > paid.credit) fail('More was refunded than was paid.');
    return { cash: paid.cash - a.cash, credit: paid.credit - a.credit };
  }
  function etaFor(hour, extra) {
    if (typeof hour !== 'number' || !isFinite(hour) || hour < 0) fail('An hour must be a number of game hours, zero or more.');
    if (!isWhole(extra)) fail('Extra hours must be a whole number.');
    return (Math.floor(hour / DAY_HOURS) + 1) * DAY_HOURS + ARRIVAL_HOUR + extra;
  }
  function weatherDelay(weather) {
    if (typeof weather !== 'string' || !has(WEATHER_DELAY, weather)) fail('Unknown weather: ' + String(weather) + '.');
    return WEATHER_DELAY[weather];
  }
  function contents(id) {
    if (typeof id !== 'string' || !has(CONTENTS, id)) fail('No such catalogue entry: ' + String(id) + '.');
    return CONTENTS[id].slice();
  }
  function crateId(orderId) { if (!isId(orderId)) fail('An order id must be a plain id.'); return orderId + '-crate'; }
  function partIds(orderId, entryId) {
    if (!isId(orderId)) fail('An order id must be a plain id.');
    return contents(entryId).map((n, i) => orderId + '-p' + (i + 1));
  }
  function crateLabel(orderId, entryId) {
    if (!isId(orderId)) fail('An order id must be a plain id.');
    const e = entry(entryId); if (!e) fail('No such catalogue entry: ' + String(entryId) + '.');
    return 'Order ' + orderId + ': ' + e.name;
  }
  function clockText(hour) {
    if (typeof hour !== 'number' || !isFinite(hour) || hour < 0) fail('An hour must be a number of game hours, zero or more.');
    const d = Math.floor(hour / DAY_HOURS) + 1, hr = hour % DAY_HOURS;
    return 'day ' + d + ', ' + String(Math.floor(hr)).padStart(2, '0') + ':' + String(Math.floor((hr % 1) * 60)).padStart(2, '0');
  }
  const api = {
    START_CASH, START_CREDIT, CREDIT_PERCENT, CASH_PERCENT, MAX_WEATHER_DELAYS, DAY_HOURS, ARRIVAL_HOUR, WEEK_HOURS,
    WEATHER_DELAY: Object.assign({}, WEATHER_DELAY),
    catalogue, entry, cost, split, affordable, refund, etaFor, weatherDelay, contents, crateId, partIds, crateLabel, clockText, pound, isId, isWhole
  };
  if (typeof module !== 'undefined') module.exports = api; else { window.Parcel = window.Parcel || {}; window.Parcel.prices = api; }
})();
