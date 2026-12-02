// PLANT GROWTH LEDGER for The Gift (Living Islands, gate G3 groundwork).
// Pure logic: seed lots, a finite seed and sapling stock with named sources, plots and a nursery, named water tanks,
// discrete game-time ticks, gentle growth stages with a recoverable wilt, counted harvests into named stores,
// and one-plant transplants. No page, no 3D, no timers, no random. Every physical fact arrives as an explicit
// `witness`; a missing, unknown or non-true fact is refused. Every call validates first and only then changes
// state, so a refused call changes nothing and logs nothing.
// The file is three layers in one: PART 1 (seed lots and conditions table), PART 2 (the growth ledger),
// PART 3 (harvest and transplant). order/split_parts.py cuts these same sections into three files.
(function () {
  'use strict';
  // ==== UTIL ====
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
  // ==== END UTIL ====

  // ==== PART 1 ====
  const STAGES = ['seed', 'sprout', 'young', 'mature', 'harvestable'];
  const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
  const WEATHERS = ['calm', 'rain', 'wind', 'storm', 'heat'];
  const SURFACES = ['topsoil', 'clay', 'sand', 'gravel', 'rubble', 'bedrock'];
  const NEVER_SOIL = ['gravel', 'rubble', 'bedrock'];   // no lot ever grows here
  const WILT_MAX = 3;
  // fictional seed lots. water[i] = litres a plant of that stage needs each tick; ticks[i] = good ticks needed to leave stage i.
  const LOTS = {
    sunbean: { id: 'sunbean', name: 'Sunbean', kind: 'seed', soil: ['topsoil'], minTopsoilKg: 100, startStage: 'seed',
      water: [1, 1, 2, 2, 0], ticks: [2, 3, 3, 4], minLight: 2, maxExposure: 1, seasons: ['spring', 'summer'], badWeather: ['heat', 'storm'],
      waterCap: 4, yield: { item: 'beans', count: 6 }, seedsPerHarvest: 2, maxHarvests: 1 },
    moonkale: { id: 'moonkale', name: 'Moonkale', kind: 'seed', soil: ['topsoil', 'clay'], minTopsoilKg: 100, startStage: 'seed',
      water: [1, 1, 1, 2, 0], ticks: [2, 2, 3, 3], minLight: 1, maxExposure: 2, seasons: ['spring', 'autumn', 'winter'], badWeather: ['storm'],
      waterCap: 3, yield: { item: 'kale', count: 4 }, seedsPerHarvest: 1, maxHarvests: 3 },
    hearthmint: { id: 'hearthmint', name: 'Hearthmint', kind: 'seed', soil: ['topsoil', 'clay', 'sand'], minTopsoilKg: 100, startStage: 'seed',
      water: [1, 1, 1, 1, 0], ticks: [1, 2, 2, 2], minLight: 1, maxExposure: 2, seasons: ['spring', 'summer', 'autumn'], badWeather: ['heat'],
      waterCap: 3, yield: { item: 'mint', count: 5 }, seedsPerHarvest: 1, maxHarvests: 4 },
    shorepine: { id: 'shorepine', name: 'Shore pine', kind: 'sapling', soil: ['topsoil', 'sand'], minTopsoilKg: 100, startStage: 'young',
      water: [0, 0, 2, 2, 0], ticks: [1, 1, 4, 5], minLight: 1, maxExposure: 3, seasons: ['spring', 'summer', 'autumn', 'winter'], badWeather: [],
      waterCap: 4, yield: { item: 'cones', count: 3 }, seedsPerHarvest: 0, maxHarvests: 4 }
  };
  const LOT_IDS = Object.keys(LOTS).sort();
  const stageIndex = (s) => STAGES.indexOf(s);
  const getLot = (id) => (typeof id === 'string' && has(LOTS, id) ? cp(LOTS[id]) : null);
  function lotOrFail(id, label) { if (typeof id !== 'string' || !has(LOTS, id)) fail(label + ': there is no seed lot named ' + id); return LOTS[id]; }
  function stageOrFail(s, label) { if (stageIndex(s) < 0) fail(label + ': ' + s + ' is not a growth stage'); return stageIndex(s); }
  // is this plot's ground right for the lot? soil = { surface, topsoilKg }
  function soilSuitable(lotId, soil) {
    const lot = lotOrFail(lotId, 'soilSuitable');
    if (!soil || typeof soil !== 'object' || SURFACES.indexOf(soil.surface) < 0 || !isNat(soil.topsoilKg)) fail('soilSuitable: soil must be { surface, topsoilKg }');
    if (NEVER_SOIL.indexOf(soil.surface) >= 0) return { ok: false, reason: soil.surface + ' is not growing soil' };
    if (lot.soil.indexOf(soil.surface) < 0) return { ok: false, reason: lot.name + ' does not grow in ' + soil.surface };
    if (soil.topsoilKg < lot.minTopsoilKg) return { ok: false, reason: lot.name + ' needs ' + lot.minTopsoilKg + ' kg of topsoil, the plot has ' + soil.topsoilKg };
    return { ok: true, reason: 'suitable' };
  }
  function waterNeed(lotId, stage) { const lot = lotOrFail(lotId, 'waterNeed'); return lot.water[stageOrFail(stage, 'waterNeed')]; }
  // good ticks needed to leave a stage; null for harvestable
  function ticksToLeave(lotId, stage) { const lot = lotOrFail(lotId, 'ticksToLeave'), i = stageOrFail(stage, 'ticksToLeave'); return i >= 4 ? null : lot.ticks[i]; }
  function nextStage(stage) { const i = stageOrFail(stage, 'nextStage'); return i >= 4 ? null : STAGES[i + 1]; }
  function checkConditions(c, label) {
    if (!sameKeys(c, ['watered', 'light', 'exposure', 'season', 'weather'])) fail(label + ': conditions must be exactly watered, light, exposure, season, weather');
    if (typeof c.watered !== 'boolean') fail(label + ': watered must be true or false');
    if (!isInt(c.light) || c.light < 0 || c.light > 3) fail(label + ': light must be a whole number 0 to 3');
    if (!isInt(c.exposure) || c.exposure < 0 || c.exposure > 3) fail(label + ': exposure must be a whole number 0 to 3');
    if (SEASONS.indexOf(c.season) < 0) fail(label + ': season must be one of ' + SEASONS.join(', '));
    if (WEATHERS.indexOf(c.weather) < 0) fail(label + ': weather must be one of ' + WEATHERS.join(', '));
  }
  // what one tick of these conditions does to one plant: 'grow' | 'hold' | 'wilt' (a setback, never death)
  function judge(lotId, stage, cond) {
    const lot = lotOrFail(lotId, 'judge'), i = stageOrFail(stage, 'judge');
    checkConditions(cond, 'judge');
    if (i >= 4) return { verdict: 'hold', reason: 'ready to be picked' };
    if (cond.exposure > lot.maxExposure) return { verdict: 'wilt', reason: 'too exposed' };
    if (cond.exposure >= 1 && lot.badWeather.indexOf(cond.weather) >= 0) return { verdict: 'wilt', reason: 'bad weather: ' + cond.weather };
    if (lot.water[i] > 0 && !cond.watered) return i === 0 ? { verdict: 'hold', reason: 'the seed is dry' } : { verdict: 'wilt', reason: 'too dry' };
    if (cond.light < lot.minLight) return { verdict: 'hold', reason: 'too dark' };
    if (lot.seasons.indexOf(cond.season) < 0) return { verdict: 'hold', reason: 'out of season' };
    return { verdict: 'grow', reason: 'good conditions' };
  }
  [STAGES, SEASONS, WEATHERS, SURFACES, LOT_IDS].forEach(Object.freeze);
  const P1 = { STAGES, SEASONS, WEATHERS, SURFACES, WILT_MAX, LOT_IDS, getLot, soilSuitable, waterNeed, ticksToLeave, nextStage, judge };
  // ==== END PART 1 ====

  // ==== PART 2 ====
  const MAX_PLOTS = 24, MAX_TANKS = 6, MAX_STORES = 6, MAX_ORDER = 50, MAX_RAIN = 1000;
  const LOTS2 = P1.LOT_IDS.reduce((o, k) => { o[k] = P1.getLot(k); return o; }, {});
  const lotOrFail2 = (id, label) => { if (typeof id !== 'string' || !has(LOTS2, id)) fail(label + ': there is no seed lot named ' + id); return LOTS2[id]; };
  const STAGE_I = (s) => P1.STAGES.indexOf(s);

  function need(w, keys, label) {
    if (!w || typeof w !== 'object') fail(label + ': witness is missing');
    for (const k of keys) {
      if (!has(w, k)) fail(label + ': witness ' + k + ' is missing');
      if (w[k] !== true) fail(label + ': witness ' + k + ' is ' + (w[k] === false ? 'false' : 'unknown') + ', not true');
    }
  }

  const zeroStock = () => { const o = {}; for (const k of P1.LOT_IDS) o[k] = 0; return o; };
  const itemsSum = (items) => { let t = 0; for (const k of Object.keys(items)) t += items[k]; return t; };
  function soilOk(lotId, plot) { return P1.soilSuitable(lotId, { surface: plot.surface, topsoilKg: plot.topsoilKg }).ok; }

  // ---- validation: the one rule set used by restore, audit, the constructor and every operation ----
  function validate(st) {
    if (!st || typeof st !== 'object' || st.version !== 1) fail('bad snapshot');
    if (!sameKeys(st, ['version', 'tick', 'plots', 'tanks', 'stores', 'plants', 'orders', 'stock', 'seedsFromHarvest', 'water', 'yielded', 'log'])) fail('bad snapshot: unexpected or missing fields');
    if (!isNat(st.tick)) fail('bad tick');
    if (!Array.isArray(st.plots) || st.plots.length < 1 || st.plots.length > MAX_PLOTS) fail('bad plots');
    if (!Array.isArray(st.tanks) || st.tanks.length > MAX_TANKS) fail('bad tanks');
    if (!Array.isArray(st.stores) || st.stores.length > MAX_STORES) fail('bad stores');
    if (!Array.isArray(st.plants) || !Array.isArray(st.orders) || !Array.isArray(st.log)) fail('bad lists');
    const plotById = new Map();
    for (const p of st.plots) {
      if (!sameKeys(p, ['id', 'surface', 'topsoilKg', 'protected', 'nursery', 'shelter', 'hole', 'plant'])) fail('a plot has unexpected fields');
      if (!isId(p.id) || plotById.has(p.id)) fail('bad or repeated plot id');
      if (P1.SURFACES.indexOf(p.surface) < 0) fail('plot ' + p.id + ' has a bad surface');
      if (!isNat(p.topsoilKg) || p.topsoilKg > 5000) fail('plot ' + p.id + ' has bad topsoil');
      if (typeof p.protected !== 'boolean' || typeof p.nursery !== 'boolean' || typeof p.hole !== 'boolean') fail('plot ' + p.id + ' has a bad flag');
      if (!isInt(p.shelter) || p.shelter < 0 || p.shelter > 2) fail('plot ' + p.id + ' has bad shelter');
      if (p.plant !== null && !isId(p.plant)) fail('plot ' + p.id + ' has a bad plant');
      if (p.protected && (p.plant !== null || p.hole)) fail('plot ' + p.id + ' is protected habitat but has a hole or a plant');
      if (p.plant !== null && p.hole) fail('plot ' + p.id + ' has both a hole and a plant');
      if (p.hole && p.surface === 'bedrock') fail('plot ' + p.id + ' has a hole in bedrock');
      plotById.set(p.id, p);
    }
    let tankSum = 0;
    const tankIds = new Set();
    for (const t of st.tanks) {
      if (!sameKeys(t, ['id', 'capacity', 'litres']) || !isId(t.id) || tankIds.has(t.id)) fail('bad tank');
      tankIds.add(t.id);
      if (!isPos(t.capacity) || t.capacity > 100000 || !isNat(t.litres) || t.litres > t.capacity) fail('tank ' + t.id + ' has bad volume');
      tankSum += t.litres;
    }
    const storeIds = new Set(), storeTot = {};
    for (const s of st.stores) {
      if (!sameKeys(s, ['id', 'capacity', 'items']) || !isId(s.id) || storeIds.has(s.id)) fail('bad store');
      storeIds.add(s.id);
      if (!isPos(s.capacity) || s.capacity > 100000) fail('store ' + s.id + ' has bad capacity');
      if (!s.items || typeof s.items !== 'object' || Array.isArray(s.items)) fail('store ' + s.id + ' has bad items');
      for (const k of Object.keys(s.items)) {
        if (!isId(k) || !isPos(s.items[k])) fail('store ' + s.id + ' has a bad item count');
        storeTot[k] = (storeTot[k] || 0) + s.items[k];
      }
      if (itemsSum(s.items) > s.capacity) fail('store ' + s.id + ' holds more than its capacity');
    }
    const yieldItems = {};
    for (const k of P1.LOT_IDS) yieldItems[LOTS2[k].yield.item] = true;
    // plants
    const plantIds = new Set(), perLot = zeroStock(), harvestSeeds = zeroStock(), harvestYield = {};
    let plantWater = 0;
    for (const q of st.plants) {
      if (!sameKeys(q, ['id', 'lot', 'plot', 'stage', 'progress', 'wilt', 'water', 'harvests', 'spent'])) fail('a plant has unexpected fields');
      if (!isId(q.id) || plantIds.has(q.id)) fail('bad or repeated plant id');
      plantIds.add(q.id);
      if (typeof q.lot !== 'string' || !has(LOTS2, q.lot)) fail('plant ' + q.id + ' has an unknown lot');
      const lot = LOTS2[q.lot], si = STAGE_I(q.stage);
      if (si < 0) fail('plant ' + q.id + ' has a bad stage');
      if (si < STAGE_I(lot.startStage)) fail('plant ' + q.id + ' is younger than its lot can start');
      const plot = plotById.get(q.plot);
      if (!plot) fail('plant ' + q.id + ' is on a plot that does not exist');
      if (plot.plant !== q.id) fail('plant ' + q.id + ' and plot ' + q.plot + ' disagree');
      if (plot.protected) fail('plant ' + q.id + ' is on protected habitat');
      if (!isNat(q.progress) || (si < 4 ? q.progress >= lot.ticks[si] : q.progress !== 0)) fail('plant ' + q.id + ' has bad progress');
      if (!isInt(q.wilt) || q.wilt < 0 || q.wilt > P1.WILT_MAX) fail('plant ' + q.id + ' has bad wilt');
      if (!isNat(q.water) || q.water > lot.waterCap) fail('plant ' + q.id + ' has bad water');
      if (!isNat(q.harvests) || q.harvests > lot.maxHarvests) fail('plant ' + q.id + ' has bad harvest count');
      if (typeof q.spent !== 'boolean' || q.spent !== (q.harvests === lot.maxHarvests)) fail('plant ' + q.id + ' has a wrong spent flag');
      if (q.spent && (q.stage !== 'mature' || q.progress !== 0)) fail('plant ' + q.id + ' is spent but not resting as mature');
      if (q.stage === 'harvestable' && q.wilt !== 0) fail('plant ' + q.id + ' is wilted but harvestable');
      if (!soilOk(q.lot, plot)) fail('plant ' + q.id + ' is on soil that does not suit ' + q.lot);
      plantWater += q.water; perLot[q.lot]++;
      harvestSeeds[q.lot] += q.harvests * lot.seedsPerHarvest;
      harvestYield[lot.yield.item] = (harvestYield[lot.yield.item] || 0) + q.harvests * lot.yield.count;
    }
    for (const p of st.plots) {
      if (p.plant === null) continue;
      const q = st.plants.find((x) => x.id === p.plant);
      if (!q) fail('plot ' + p.id + ' names a plant that does not exist');
      if (q.plot !== p.id) fail('plot ' + p.id + ' names plant ' + q.id + ' which lives on plot ' + q.plot);
    }
    // seeds and saplings: a finite stock with named sources
    const orderIds = new Set(), fromTender = zeroStock();
    for (const o of st.orders) {
      if (!sameKeys(o, ['id', 'lot', 'count']) || !isId(o.id) || orderIds.has(o.id)) fail('bad or repeated tender order');
      orderIds.add(o.id);
      if (typeof o.lot !== 'string' || !has(LOTS2, o.lot) || !isPos(o.count) || o.count > MAX_ORDER) fail('tender order ' + o.id + ' is bad');
      fromTender[o.lot] += o.count;
    }
    if (!sameKeys(st.stock, P1.LOT_IDS) || !sameKeys(st.seedsFromHarvest, P1.LOT_IDS)) fail('bad stock fields');
    for (const k of P1.LOT_IDS) {
      if (!isNat(st.stock[k]) || !isNat(st.seedsFromHarvest[k])) fail('bad stock count for ' + k);
      if (st.seedsFromHarvest[k] !== harvestSeeds[k]) fail('seeds saved from harvests of ' + k + ' do not match the plants');
      if (fromTender[k] + st.seedsFromHarvest[k] - perLot[k] !== st.stock[k]) fail('stock of ' + k + ' does not add up: ordered + saved - planted');
    }
    // water: never created
    if (!sameKeys(st.water, ['origin', 'collected', 'used'])) fail('bad water ledger');
    for (const k of ['origin', 'collected', 'used']) if (!isNat(st.water[k])) fail('bad water ledger ' + k);
    if (st.water.origin + st.water.collected !== tankSum + plantWater + st.water.used) fail('water does not add up: ' + (st.water.origin + st.water.collected) + ' came in but tanks, plants and use hold ' + (tankSum + plantWater + st.water.used));
    // harvest counts
    if (!st.yielded || typeof st.yielded !== 'object' || Array.isArray(st.yielded)) fail('bad yield ledger');
    for (const k of Object.keys(st.yielded)) if (!yieldItems[k] || !isPos(st.yielded[k])) fail('bad yield count for ' + k);
    for (const k of Object.keys(yieldItems)) {
      if ((st.yielded[k] || 0) !== (harvestYield[k] || 0)) fail('harvest of ' + k + ' does not match the plants');
      if ((storeTot[k] || 0) !== (st.yielded[k] || 0)) fail('stores hold ' + (storeTot[k] || 0) + ' ' + k + ' but ' + (st.yielded[k] || 0) + ' were harvested');
    }
    for (const k of Object.keys(storeTot)) if (!yieldItems[k]) fail('a store holds an item nobody can harvest: ' + k);
    // log
    const ops = new Set();
    st.log.forEach((e, i) => {
      if (!e || typeof e !== 'object' || e.n !== i + 1 || !isId(e.type) || typeof e.cause !== 'string' || !e.cause.trim()) fail('bad log at ' + (i + 1));
      if (!isId(e.op) || ops.has(e.op) || typeof e.fp !== 'string' || !e.result || typeof e.result !== 'object' || e.result.ok !== true) fail('bad log at ' + (i + 1));
      ops.add(e.op);
    });
    if (st.log.length < 1 || st.log[0].type !== 'create') fail('the log must begin with create');
  }

  function build(st0) {
    validate(st0);
    let S = cp(st0);
    const logArr = S.log; delete S.log;

    // the single door for every change: validate arguments, change a copy, audit the copy, then commit and log.
    // spec = { type, op, cause, args }; mutate(draft) changes the draft (or throws a plain refusal) and returns { result, record }.
    function transact(spec, mutate) {
      if (!spec || typeof spec !== 'object') fail('transact: arguments missing');
      if (!isId(spec.type)) fail('transact: type must be a plain id');
      const label = spec.type;
      needCause(spec.cause, label);
      if (!isId(spec.op)) fail(label + ': an op id (letters, digits, - or _) is required');
      if (typeof mutate !== 'function') fail(label + ': nothing to do');
      const fp = canon({ type: spec.type, args: spec.args });
      for (const e of logArr) {
        if (e.op === spec.op) {
          if (e.fp !== fp) fail(label + ': op ' + spec.op + ' was already used for a different call');
          return Object.assign(cp(e.result), { replayed: true });
        }
      }
      const draft = cp(S);
      const out = mutate(draft) || {};
      const result = Object.assign({}, out.result || {}, { ok: true });
      const entry = Object.assign({}, out.record || {}, { n: logArr.length + 1, type: spec.type, op: spec.op, fp, cause: spec.cause, result });
      try { validate(Object.assign({}, draft, { log: logArr.concat([entry]) })); } catch (e) { fail(label + ': refused, it would break the books: ' + e.message); }
      S = cp(draft); logArr.push(cp(entry));
      return cp(result);
    }
    const findPlot = (d, id, label) => { const p = d.plots.find((x) => x.id === id); if (!p) fail(label + ': there is no plot named ' + id); return p; };
    const findPlant = (d, id, label) => { const p = d.plants.find((x) => x.id === id); if (!p) fail(label + ': there is no plant named ' + id); return p; };
    const findTank = (d, id, label) => { const p = d.tanks.find((x) => x.id === id); if (!p) fail(label + ': there is no tank named ' + id); return p; };
    const argsOf = (a, keys) => { const o = {}; for (const k of keys) o[k] = a[k]; return o; };

    const api = {
      transact,
      tender(a) {
        args(a, 'tender');
        return transact({ type: 'tender', op: a.op, cause: a.cause, args: argsOf(a, ['order', 'lot', 'count', 'witness']) }, (d) => {
          need(a.witness, ['orderDelivered'], 'tender');
          if (!isId(a.order)) fail('tender: the order needs a plain id');
          lotOrFail2(a.lot, 'tender');
          if (!isPos(a.count) || a.count > MAX_ORDER) fail('tender: count must be a whole number from 1 to ' + MAX_ORDER);
          if (d.orders.some((o) => o.id === a.order)) fail('tender: order ' + a.order + ' was already delivered');
          d.orders.push({ id: a.order, lot: a.lot, count: a.count });
          d.stock[a.lot] += a.count;
          return { result: { lot: a.lot, stock: d.stock[a.lot] }, record: { order: a.order, lot: a.lot, count: a.count } };
        });
      },
      prepareHole(a) {
        args(a, 'prepareHole');
        return transact({ type: 'prepareHole', op: a.op, cause: a.cause, args: argsOf(a, ['plot', 'witness']) }, (d) => {
          need(a.witness, ['dibberTouchesGround', 'holeClear'], 'prepareHole');
          const p = findPlot(d, a.plot, 'prepareHole');
          if (p.protected) fail('prepareHole: plot ' + p.id + ' is protected habitat');
          if (p.surface === 'bedrock') fail('prepareHole: nobody can dig bedrock');
          if (p.plant !== null) fail('prepareHole: plot ' + p.id + ' already has a plant');
          if (p.hole) fail('prepareHole: plot ' + p.id + ' already has a hole');
          p.hole = true;
          return { result: { plot: p.id }, record: { plot: p.id } };
        });
      },
      plant(a) {
        args(a, 'plant');
        return transact({ type: 'plant', op: a.op, cause: a.cause, args: argsOf(a, ['plot', 'lot', 'id', 'witness']) }, (d) => {
          const lot = lotOrFail2(a.lot, 'plant');
          need(a.witness, lot.kind === 'sapling' ? ['holePrepared', 'rootBallHeld', 'stemNotGripped'] : ['holePrepared', 'seedPlaced'], 'plant');
          if (!isId(a.id)) fail('plant: the plant needs a plain id');
          const p = findPlot(d, a.plot, 'plant');
          if (p.protected) fail('plant: plot ' + p.id + ' is protected habitat');
          if (p.plant !== null) fail('plant: plot ' + p.id + ' already has a plant');
          if (!p.hole) fail('plant: plot ' + p.id + ' has no prepared hole');
          if (d.plants.some((x) => x.id === a.id)) fail('plant: id ' + a.id + ' is already used');
          const s = P1.soilSuitable(a.lot, { surface: p.surface, topsoilKg: p.topsoilKg });
          if (!s.ok) fail('plant: ' + s.reason);
          if (d.stock[a.lot] < 1) fail('plant: there is no ' + a.lot + ' left in stock');
          d.stock[a.lot] -= 1;
          p.hole = false; p.plant = a.id;
          d.plants.push({ id: a.id, lot: a.lot, plot: p.id, stage: lot.startStage, progress: 0, wilt: 0, water: 0, harvests: 0, spent: false });
          d.plants.sort(byId);
          return { result: { plant: a.id, stage: lot.startStage, stock: d.stock[a.lot] }, record: { plant: a.id, lot: a.lot, plot: p.id } };
        });
      },
      water(a) {
        args(a, 'water');
        return transact({ type: 'water', op: a.op, cause: a.cause, args: argsOf(a, ['plant', 'tank', 'litres', 'witness']) }, (d) => {
          need(a.witness, ['waterFlowing', 'nozzleOverPlant'], 'water');
          if (!isPos(a.litres)) fail('water: litres must be a positive whole number');
          const q = findPlant(d, a.plant, 'water'), t = findTank(d, a.tank, 'water');
          if (a.litres > t.litres) fail('water: tank ' + t.id + ' holds only ' + t.litres + ' L, not ' + a.litres);
          const room = LOTS2[q.lot].waterCap - q.water;
          if (a.litres > room) fail('water: plant ' + q.id + ' can take only ' + room + ' more litres');
          t.litres -= a.litres; q.water += a.litres;
          return { result: { plant: q.id, plantWater: q.water, tankLitres: t.litres }, record: { plant: q.id, tank: t.id, litres: a.litres } };
        });
      },
      collectRain(a) {
        args(a, 'collectRain');
        return transact({ type: 'collectRain', op: a.op, cause: a.cause, args: argsOf(a, ['tank', 'litres', 'witness']) }, (d) => {
          need(a.witness, ['rainFalling', 'inletOpen'], 'collectRain');
          if (!isPos(a.litres) || a.litres > MAX_RAIN) fail('collectRain: litres must be a whole number from 1 to ' + MAX_RAIN);
          const t = findTank(d, a.tank, 'collectRain');
          if (a.litres > t.capacity - t.litres) fail('collectRain: tank ' + t.id + ' has room for only ' + (t.capacity - t.litres) + ' L');
          t.litres += a.litres; d.water.collected += a.litres;
          return { result: { tankLitres: t.litres }, record: { tank: t.id, litres: a.litres } };
        });
      },
      tick(a) {
        args(a, 'tick');
        return transact({ type: 'tick', op: a.op, cause: a.cause, args: argsOf(a, ['tick', 'conditions', 'witness']) }, (d) => {
          need(a.witness, ['clockTicked', 'conditionsRead'], 'tick');
          const c = a.conditions;
          if (!sameKeys(c, ['light', 'exposure', 'season', 'weather'])) fail('tick: conditions must be exactly light, exposure, season, weather');
          if (!isInt(c.light) || c.light < 0 || c.light > 3) fail('tick: light must be a whole number 0 to 3');
          if (!isInt(c.exposure) || c.exposure < 0 || c.exposure > 3) fail('tick: exposure must be a whole number 0 to 3');
          if (P1.SEASONS.indexOf(c.season) < 0) fail('tick: season must be one of ' + P1.SEASONS.join(', '));
          if (P1.WEATHERS.indexOf(c.weather) < 0) fail('tick: weather must be one of ' + P1.WEATHERS.join(', '));
          if (!isInt(a.tick) || a.tick !== d.tick + 1) fail('tick: ticks go one at a time, the next is ' + (d.tick + 1));
          const events = [];
          const tot = { advanced: 0, grew: 0, held: 0, wilted: 0, recovered: 0, waiting: 0 };
          for (const q of d.plants) {              // plants are kept sorted by id, so the order never depends on how they were added
            const lot = LOTS2[q.lot], plot = d.plots.find((x) => x.id === q.plot);
            let ev;
            if (q.spent || q.stage === 'harvestable') ev = 'waiting';
            else {
              const si = STAGE_I(q.stage), n = lot.water[si], watered = n > 0 && q.water >= n;
              if (watered) { q.water -= n; d.water.used += n; }
              const j = P1.judge(q.lot, q.stage, { watered: n === 0 || watered, light: c.light, exposure: Math.max(0, c.exposure - plot.shelter), season: c.season, weather: c.weather });
              if (j.verdict === 'wilt') { q.wilt = Math.min(P1.WILT_MAX, q.wilt + 1); ev = 'wilted'; }
              else if (j.verdict === 'hold') ev = 'held';
              else if (q.wilt > 0) { q.wilt -= 1; ev = 'recovered'; }
              else {
                q.progress += 1; ev = 'grew';
                if (q.progress >= lot.ticks[si]) { q.stage = P1.STAGES[si + 1]; q.progress = 0; ev = 'advanced'; }
              }
            }
            tot[ev]++;
            events.push({ plant: q.id, event: ev, stage: q.stage, wilt: q.wilt });
          }
          d.tick += 1;
          return { result: Object.assign({ tick: d.tick, events }, tot), record: { tick: d.tick, conditions: cp(c), summary: tot } };
        });
      },
      // ---- read-only views (copies) ----
      getTick: () => S.tick,
      getPlot: (id) => { const p = S.plots.find((x) => x.id === id); return p ? cp(p) : null; },
      getPlots: () => cp(S.plots).sort(byId),
      getPlant: (id) => { const p = S.plants.find((x) => x.id === id); return p ? cp(p) : null; },
      getPlants: () => cp(S.plants).sort(byId),
      getTank: (id) => { const p = S.tanks.find((x) => x.id === id); return p ? cp(p) : null; },
      getStore: (id) => { const p = S.stores.find((x) => x.id === id); return p ? cp(p) : null; },
      getStock: (lot) => (has(S.stock, lot) ? S.stock[lot] : null),
      getOrders: () => cp(S.orders),
      getYielded: () => cp(S.yielded),
      getWater: () => cp(S.water),
      getLog: () => logArr.map(cp),
      snapshot: () => cp(Object.assign({}, S, { log: logArr }))
    };
    return api;
  }

  // a new garden: plots (some may be nursery trays), named tanks with their opening volume, named stores
  function createGarden(a) {
    args(a, 'createGarden');
    if (!Array.isArray(a.plots) || !Array.isArray(a.tanks || []) || !Array.isArray(a.stores || [])) fail('createGarden: plots, tanks and stores must be lists');
    const plots = a.plots.map((p) => {
      if (!p || typeof p !== 'object') fail('createGarden: bad plot');
      return { id: p.id, surface: p.surface, topsoilKg: p.topsoilKg, protected: p.protected === true, nursery: p.nursery === true, shelter: p.shelter === undefined ? 0 : p.shelter, hole: false, plant: null };
    });
    const tanks = (a.tanks || []).map((t) => ({ id: t && t.id, capacity: t && t.capacity, litres: t && t.litres }));
    const stores = (a.stores || []).map((s) => ({ id: s && s.id, capacity: s && s.capacity, items: {} }));
    let origin = 0;
    for (const t of tanks) origin += isNat(t.litres) ? t.litres : 0;
    return build({
      version: 1, tick: 0, plots: plots.sort(byId), tanks: tanks.sort(byId), stores: stores.sort(byId), plants: [], orders: [], stock: zeroStock(), seedsFromHarvest: zeroStock(),
      water: { origin, collected: 0, used: 0 }, yielded: {},
      log: [{ n: 1, type: 'create', op: 'create', fp: 'create', cause: a.cause, result: { ok: true } }]
    });
  }
  function restoreGarden(snap) {
    if (!snap || typeof snap !== 'object' || snap.version !== 1) fail('bad snapshot');
    return build(cp(snap));
  }
  function audit(g) { validate(cp(g.snapshot())); return true; }
  // where every litre is, and where it came from
  function waterTotals(g) {
    const s = g.snapshot();
    return { origin: s.water.origin, collected: s.water.collected, inTanks: s.tanks.reduce((x, t) => x + t.litres, 0), inPlants: s.plants.reduce((x, p) => x + p.water, 0), used: s.water.used };
  }
  const P2 = { createGarden, restoreGarden, audit, waterTotals, checkWitness: need, MAX_ORDER };
  // ==== END PART 2 ====

  // ==== PART 3 ====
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
  // ==== END PART 3 ====

  const api = Object.assign({}, P1, P2, P3);
  if (typeof module !== 'undefined') module.exports = api; else { window.LivingIslands = window.LivingIslands || {}; window.LivingIslands.grow = api; }
})();
