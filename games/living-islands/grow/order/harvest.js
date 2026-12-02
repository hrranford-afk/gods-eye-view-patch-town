// harvest.js (reference layer cut from grow.js; not part of any order)
(function () {
  'use strict';
  const P1 = (typeof module !== 'undefined') ? require('./seed_lots.js') : window.Grow.seedlots;
  const P2 = (typeof module !== 'undefined') ? require('./plant_ledger.js') : window.Grow.ledger;
  const cp = (o) => JSON.parse(JSON.stringify(o));
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const ID = /^[A-Za-z0-9_-]+$/;
  const isId = (s) => typeof s === 'string' && s.length <= 40 && ID.test(s);
  const isInt = (n) => typeof n === 'number' && Number.isInteger(n);
  const isNat = (n) => isInt(n) && n >= 0;
  const isPos = (n) => isInt(n) && n > 0;
  const fail = (m) => { throw new Error(m); };
  const sameKeys = (o, keys) => !!o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).sort().join() === keys.slice().sort().join();
  const byId = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  function canon(o) {
    if (Array.isArray(o)) return '[' + o.map(canon).join(',') + ']';
    if (o && typeof o === 'object') return '{' + Object.keys(o).sort().map((k) => JSON.stringify(k) + ':' + canon(o[k])).join(',') + '}';
    return JSON.stringify(o === undefined ? null : o);
  }
  function needCause(c, label) { if (typeof c !== 'string' || !c.trim()) fail(label + ': a named cause is required'); }
  const args = (a, label) => { if (!a || typeof a !== 'object') fail(label + ': arguments missing'); needCause(a.cause, label); return a; };
    // harvest one plant into a named store. Yields are counted; seeds saved go back to the stock with the plant named as the source.
  function harvest(g, a) {
    args(a, 'harvest');
    return g.transact({ type: 'harvest', op: a.op, cause: a.cause, args: { plant: a.plant, store: a.store, witness: a.witness } }, (d) => {
      P2.checkWitness(a.witness, ['fruitInHand', 'storeOpen'], 'harvest');
      const q = d.plants.find((x) => x.id === a.plant);
      if (!q) fail('harvest: there is no plant named ' + a.plant);
      const s = d.stores.find((x) => x.id === a.store);
      if (!s) fail('harvest: there is no store named ' + a.store);
      const lot = P1.getLot(q.lot);
      if (q.spent) fail('harvest: plant ' + q.id + ' has given all it will');
      if (q.stage !== 'harvestable') fail('harvest: plant ' + q.id + ' is ' + q.stage + ', not harvestable');
      let have = 0;
      for (const k of Object.keys(s.items)) have += s.items[k];
      if (have + lot.yield.count > s.capacity) fail('harvest: store ' + s.id + ' has room for only ' + (s.capacity - have) + ', not ' + lot.yield.count);
      s.items[lot.yield.item] = (s.items[lot.yield.item] || 0) + lot.yield.count;
      d.yielded[lot.yield.item] = (d.yielded[lot.yield.item] || 0) + lot.yield.count;
      d.stock[q.lot] += lot.seedsPerHarvest; d.seedsFromHarvest[q.lot] += lot.seedsPerHarvest;
      q.harvests += 1; q.stage = 'mature'; q.progress = 0;
      q.spent = q.harvests >= lot.maxHarvests;
      return { result: { plant: q.id, item: lot.yield.item, count: lot.yield.count, seeds: lot.seedsPerHarvest, store: s.id, harvests: q.harvests, spent: q.spent },
        record: { plant: q.id, store: s.id, item: lot.yield.item, count: lot.yield.count, seeds: lot.seedsPerHarvest } };
    });
  }
  // move one plant, with its identity, from a nursery plot to a plot with a prepared hole
  function transplant(g, a) {
    args(a, 'transplant');
    return g.transact({ type: 'transplant', op: a.op, cause: a.cause, args: { plant: a.plant, to: a.to, witness: a.witness } }, (d) => {
      P2.checkWitness(a.witness, ['holePrepared', 'rootBallHeld', 'stemNotGripped', 'carrierClear'], 'transplant');
      const q = d.plants.find((x) => x.id === a.plant);
      if (!q) fail('transplant: there is no plant named ' + a.plant);
      const from = d.plots.find((x) => x.id === q.plot), to = d.plots.find((x) => x.id === a.to);
      if (!to) fail('transplant: there is no plot named ' + a.to);
      if (!from.nursery) fail('transplant: plant ' + q.id + ' is not in the nursery');
      if (q.stage === 'seed') fail('transplant: a seed has no root ball to move');
      if (to.nursery) fail('transplant: plot ' + to.id + ' is a nursery tray, not a plot');
      if (to.protected) fail('transplant: plot ' + to.id + ' is protected habitat');
      if (to.plant !== null) fail('transplant: plot ' + to.id + ' already has a plant');
      if (!to.hole) fail('transplant: plot ' + to.id + ' has no prepared hole');
      const s = P1.soilSuitable(q.lot, { surface: to.surface, topsoilKg: to.topsoilKg });
      if (!s.ok) fail('transplant: ' + s.reason);
      from.plant = null; to.plant = q.id; to.hole = false; q.plot = to.id;
      return { result: { plant: q.id, from: from.id, to: to.id }, record: { plant: q.id, from: from.id, to: to.id } };
    });
  }
  const P3 = { harvest, transplant };
    const api = P3;
  if (typeof module !== 'undefined') module.exports = api; else { window.Grow = window.Grow || {}; window.Grow.harvest = api; }
})();
