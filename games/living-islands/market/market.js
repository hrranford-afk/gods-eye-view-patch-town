// PARCEL BOAT MARKET ledger for The Gift (Living Islands). Standalone, pure logic, not wired into any page.
// Salvage units climb a value ladder (0 raw, 1 sorted, 2 cleaned and graded, 3 refined part). Every step costs
// robot minutes and energy, and sometimes makes waste, so extra value is earned, never free. A parcel boat comes on a
// fixed schedule, takes what the player loads, and the ledger returns the CASH DELTA. It never touches the game.
// Same style as ../custody, ../grow, ../paths, ../soil: every call needs an op id and a plain cause, validates first and
// only then changes (on a copy, audited before it is committed), writes one gapless numbered log entry, refuses with a plain
// reason, is idempotent on replay, and takes every physical fact as an explicit witness (missing, unknown or non-true: refused).
// No timer, no random, no file, no network. All money is in-game pounds. Every number marked TUNING is a placeholder.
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
  function canon(o) {
    if (Array.isArray(o)) return '[' + o.map(canon).join(',') + ']';
    if (o && typeof o === 'object') return '{' + Object.keys(o).sort().map((k) => JSON.stringify(k) + ':' + canon(o[k])).join(',') + '}';
    return JSON.stringify(o === undefined ? null : o);
  }
  function needCause(c, label) { if (typeof c !== 'string' || !c.trim()) fail(label + ': a named cause is required'); }
  const args = (a, label) => { if (!a || typeof a !== 'object') fail(label + ': arguments missing'); needCause(a.cause, label); return a; };
  // every witness key must be present and exactly true; unknown extra keys are refused too
  function need(w, keys, label) {
    if (!w || typeof w !== 'object' || Array.isArray(w)) fail(label + ': a witness is required (' + keys.join(', ') + ')');
    for (const k of keys) {
      if (!has(w, k)) fail(label + ': witness "' + k + '" is missing');
      if (w[k] !== true) fail(label + ': witness "' + k + '" is not true');
    }
    for (const k of Object.keys(w)) if (keys.indexOf(k) < 0) fail(label + ': witness "' + k + '" is not known here');
  }
  // ==== END UTIL ====

  // ==== TABLES (every number is TUNING, a placeholder until a human plays it) ====
  const STOCK_KINDS = ['planks', 'rope', 'glass', 'metal'];             // the game's four stocks (gift_day.js STOCKS)
  const GRADES = { 0: ['raw'], 1: ['sorted'], 2: ['good', 'poor'], 3: ['part'] };
  const WASTE_GRADES = ['scrap', 'offcut'];                             // a unit that left the ladder as waste
  const STATUSES = ['stock', 'offered', 'boat', 'sold', 'built', 'consumed', 'waste'];
  const WEATHERS = ['storm', 'fog', 'rain', 'showers', 'overcast', 'fair', 'clear', 'goldenhour'];   // keys of gift_day.js WEATHER_DELAY
  const CANCEL_WEATHER = ['storm'];                                     // TUNING: only a storm cancels a boat
  // the parcel boat schedule, in game days (day 1 is the arrival day)
  const SCHEDULE = { firstDay: 2, every: 3, capacity: 24 };            // TUNING: boat on days 2, 5, 8, ...; at most 24 units aboard
  // price table, whole pounds
  const PRICE = {
    perKgRaw: 1,                                                        // level 0: raw junk, paid by weight only
    sorted: { planks: 12, rope: 8, glass: 9, metal: 10 },               // level 1: paid by kind
    goodPct: 220, poorPct: 150,                                         // level 2: percent of the sorted price (cleaned and graded)
    part: { sawn_timber: 380, coiled_rope: 190, glass_pane: 250, tin_sheet: 280 }   // level 3: refined parts
  };
  // robot work per ladder step (minutes are whole game minutes, energy is whole abstract units, as in buildpack/buildcard.js)
  const WORK = { sort: { minutes: 1, energy: 1 }, clean: { minutes: 1, energy: 1 } };   // per unit
  // refining recipes. sawn_timber and tin_sheet copy the real cards (buildpack/cards/crane_quay.json: saw_timber 30 min, energy 3, waste 1;
  // flatten_tin 20 min, energy 2, waste 1). glass_pane and coiled_rope have no card yet: placeholders in the same shape.
  const RECIPES = {
    sawn_timber: { from: 'planks', inputs: 2, outputs: 1, waste: 1, minutes: 30, energy: 3 },
    tin_sheet: { from: 'metal', inputs: 2, outputs: 1, waste: 1, minutes: 20, energy: 2 },
    glass_pane: { from: 'glass', inputs: 2, outputs: 1, waste: 1, minutes: 25, energy: 3 },
    coiled_rope: { from: 'rope', inputs: 2, outputs: 1, waste: 1, minutes: 15, energy: 1 }
  };
  const PART_IDS = Object.keys(RECIPES);
  const MAX_UNITS_PER_CALL = 60, MAX_KG = 40;
  // ==== END TABLES ====

  // ==== PURE RULES ====
  const isBoatDay = (day) => isInt(day) && day >= SCHEDULE.firstDay && (day - SCHEDULE.firstDay) % SCHEDULE.every === 0;
  const nextBoatDay = (day) => {
    if (!isInt(day)) fail('nextBoatDay: day must be a whole number');
    if (day <= SCHEDULE.firstDay) return SCHEDULE.firstDay;
    return SCHEDULE.firstDay + Math.ceil((day - SCHEDULE.firstDay) / SCHEDULE.every) * SCHEDULE.every;
  };
  // what the boat pays for one unit (whole pounds). Waste is worth nothing.
  function price(u) {
    if (!u || typeof u !== 'object') fail('price: a unit is required');
    if (u.status === 'waste' || u.grade === 'scrap' || u.grade === 'offcut') return 0;
    if (u.level === 0) return u.kg * PRICE.perKgRaw;
    if (u.level === 1) return PRICE.sorted[u.kind];
    if (u.level === 2) return Math.round(PRICE.sorted[u.kind] * (u.grade === 'good' ? PRICE.goodPct : PRICE.poorPct) / 100);
    if (u.level === 3) return PRICE.part[u.kind];
    fail('price: unknown level');
  }
  const stormy = (weather) => {
    if (WEATHERS.indexOf(weather) < 0) fail('the weather "' + weather + '" is not known (' + WEATHERS.join(', ') + ')');
    return CANCEL_WEATHER.indexOf(weather) >= 0;
  };
  // ==== END PURE RULES ====

  // ==== AUDIT: the books must always balance ====
  function validate(S) {
    if (!S || typeof S !== 'object' || S.version !== 1) fail('bad snapshot');
    if (!S.units || typeof S.units !== 'object' || Array.isArray(S.units)) fail('units must be an object');
    if (!Array.isArray(S.log) || !Array.isArray(S.sales)) fail('log and sales must be lists');
    if (!isNat(S.cashPaid) || !S.work || !isNat(S.work.minutes) || !isNat(S.work.energy)) fail('cash and work totals must be whole numbers');
    if (!S.counts || !['intake', 'made', 'offcuts'].every((k) => isNat(S.counts[k]))) fail('counts are missing');
    const cnt = {}; STATUSES.forEach((s) => { cnt[s] = 0; });
    let total = 0, dock = 0, made = 0, offcuts = 0;
    for (const id of Object.keys(S.units)) {
      const u = S.units[id]; total++;
      if (!u || u.id !== id || !isId(id)) fail('unit ' + id + ' has a bad id');
      if (STATUSES.indexOf(u.status) < 0) fail('unit ' + id + ' has an unknown status');
      cnt[u.status]++;
      if (!isInt(u.level) || u.level < 0 || u.level > 3) fail('unit ' + id + ' has a bad level');
      if (!isInt(u.kg) || u.kg < 1 || u.kg > 4 * MAX_KG) fail('unit ' + id + ' has a bad weight');
      if (u.src !== 'dock' && u.src !== 'refine') fail('unit ' + id + ' has no known origin');
      const isW = u.status === 'waste';
      if (isW) { if (WASTE_GRADES.indexOf(u.grade) < 0) fail('waste unit ' + id + ' has a bad grade'); }
      else if (GRADES[u.level].indexOf(u.grade) < 0) fail('unit ' + id + ' grade does not fit its level');
      const kinds = u.level === 3 && !isW ? PART_IDS : STOCK_KINDS;
      if (kinds.indexOf(u.kind) < 0) fail('unit ' + id + ' has a kind that does not fit its level');
      if (u.level === 3 && !isW && u.src !== 'refine') fail('unit ' + id + ' is a part but was not refined');
      if (u.src === 'dock') { dock++; if (u.level > 2 || (u.grade === 'offcut')) fail('unit ' + id + ' came from the dock with a refined history'); }
      else if (isW) offcuts++; else made++;
      const inSale = u.status === 'offered' || u.status === 'boat' || u.status === 'sold';
      if (inSale) {
        const sl = S.sales.find((x) => x.id === u.sale);
        if (!sl) fail('unit ' + id + ' is in a sale that does not exist');
        const listed = sl.offered.indexOf(id) >= 0;
        if (!listed) fail('unit ' + id + ' is not listed as offered in its sale');
      } else if (u.sale !== null) fail('unit ' + id + ' is not in a sale but names one');
    }
    if (dock !== S.counts.intake || made !== S.counts.made || offcuts !== S.counts.offcuts) fail('the unit counts do not match the units');
    // log: gapless, ops unique; work and consumed units recomputed from it
    const ops = new Set(); let minutes = 0, energy = 0, consumed = 0, wasteLogged = 0, madeLogged = 0, intakeLogged = 0, scrapLogged = 0;
    S.log.forEach((e, i) => {
      if (!e || e.n !== i + 1) fail('the log has a gap or a bad number at entry ' + (i + 1));
      if (ops.has(e.op)) fail('op ' + e.op + ' appears twice in the log'); ops.add(e.op);
      if (e.cost) { minutes += e.cost.minutes; energy += e.cost.energy; }
      if (e.type === 'refine') { consumed += e.inputs.length; madeLogged += e.outputs.length; wasteLogged += e.waste.length; if (e.inputs.length !== e.outputs.length + e.waste.length) fail('log entry ' + e.n + ' does not account for every unit'); }
      if (e.type === 'receive') intakeLogged += e.units.length;
      if (e.type === 'clean' && e.grade === 'scrap') scrapLogged++;
    });
    if (minutes !== S.work.minutes || energy !== S.work.energy) fail('the work totals do not match the log');
    if (consumed !== cnt.consumed) fail('consumed units do not match the log');
    if (intakeLogged !== S.counts.intake || madeLogged !== S.counts.made || wasteLogged !== S.counts.offcuts) fail('the counts do not match the log');
    if (cnt.waste !== wasteLogged + scrapLogged) fail('waste units do not match the log');
    if (total !== S.counts.intake + S.counts.made + S.counts.offcuts) fail('a unit appeared or vanished');
    // sales: offered = loaded + kept + still waiting, no unit twice, cash adds up
    const seenDay = new Set(); let cash = 0;
    for (const sl of S.sales) {
      if (!sl || !isId(sl.id) || !['docked', 'sailed', 'cancelled', 'aborted'].includes(sl.state)) fail('a sale is badly formed');
      if (!isInt(sl.day) || !isBoatDay(sl.day) || seenDay.has(sl.day)) fail('sale ' + sl.id + ' is on a day with no boat or a second boat');
      seenDay.add(sl.day);
      if (WEATHERS.indexOf(sl.weather) < 0) fail('sale ' + sl.id + ' has an unknown weather');
      if (!isNat(sl.cash)) fail('sale ' + sl.id + ' has a bad cash figure');
      const all = [].concat(sl.loaded, sl.kept);
      const pending = sl.offered.filter((id) => all.indexOf(id) < 0);
      if (new Set(sl.offered).size !== sl.offered.length) fail('sale ' + sl.id + ' lists a unit twice');
      if (all.length + pending.length !== sl.offered.length || new Set(all).size !== all.length) fail('sale ' + sl.id + ': units offered are not units loaded plus kept plus waiting');
      if (all.some((id) => sl.offered.indexOf(id) < 0)) fail('sale ' + sl.id + ' moved a unit that was never offered');
      for (const id of pending) { const u = S.units[id]; if (!u || u.status !== 'offered' || u.sale !== sl.id) fail('sale ' + sl.id + ': waiting unit ' + id + ' is not waiting'); }
      for (const id of sl.loaded) { const u = S.units[id]; if (!u || u.sale !== sl.id || u.status !== (sl.state === 'sailed' ? 'sold' : 'boat')) fail('sale ' + sl.id + ': loaded unit ' + id + ' is in the wrong place'); }
      for (const id of sl.kept) { const u = S.units[id]; if (!u || u.sale === sl.id) fail('sale ' + sl.id + ': kept unit ' + id + ' is still in this sale'); }
      if (sl.state !== 'docked' && pending.length) fail('sale ' + sl.id + ' is closed but units still wait');
      if (sl.state === 'cancelled' && sl.offered.length) fail('sale ' + sl.id + ' was cancelled but has units');
      if (sl.state === 'aborted' && sl.loaded.length) fail('sale ' + sl.id + ' was aborted but still has loaded units');
      if (sl.loaded.length > SCHEDULE.capacity) fail('sale ' + sl.id + ' is over the boat capacity');
      if (sl.state === 'sailed') {
        if (!sl.loaded.length) fail('sale ' + sl.id + ' sailed empty');
        const sum = sl.loaded.reduce((a, id) => a + price(S.units[id]), 0);
        if (sum !== sl.cash) fail('sale ' + sl.id + ' paid ' + sl.cash + ' but its units are worth ' + sum);
      } else if (sl.cash !== 0) fail('sale ' + sl.id + ' paid cash but did not sail');
      if (CANCEL_WEATHER.indexOf(sl.weather) >= 0 && sl.state !== 'cancelled') fail('sale ' + sl.id + ' went ahead in a ' + sl.weather);
      cash += sl.cash;
    }
    if (cash !== S.cashPaid) fail('cash paid does not match the sales');
    if (cnt.offered + cnt.boat !== S.sales.reduce((a, sl) => a + (sl.state === 'docked' ? sl.offered.filter((id) => sl.kept.indexOf(id) < 0).length : 0), 0)) fail('units in a sale do not match the open sales');
    if (S.sales.filter((x) => x.state === 'docked').length > 1) fail('two boats are docked at once');
  }
  // ==== END AUDIT ====

  const listOf = (a, key, label) => {
    const v = a[key];
    if (!Array.isArray(v) || v.length < 1 || v.length > MAX_UNITS_PER_CALL) fail(label + ': ' + key + ' must be a list of 1 to ' + MAX_UNITS_PER_CALL + ' unit ids');
    for (const id of v) if (!isId(id)) fail(label + ': "' + id + '" is not a plain id');
    if (new Set(v).size !== v.length) fail(label + ': a unit is listed twice');
    return v;
  };
  const getUnit = (d, id, label, status) => {
    const u = d.units[id];
    if (!u) fail(label + ': there is no unit named ' + id);
    if (status && u.status !== status) fail(label + ': unit ' + id + ' is ' + u.status + ', not ' + status);
    return u;
  };
  const getSale = (d, id, label) => { const s = d.sales.find((x) => x.id === id); if (!s) fail(label + ': there is no sale named ' + id); return s; };
  const docked = (d, id, label) => { const s = getSale(d, id, label); if (s.state !== 'docked') fail(label + ': sale ' + id + ' is ' + s.state + ', the boat is not at the dock'); return s; };

  function createMarket(opts) {
    opts = opts || {};
    needCause(opts.cause, 'createMarket');
    return build({ version: 1, cause: opts.cause, units: {}, sales: [], cashPaid: 0, work: { minutes: 0, energy: 0 }, counts: { intake: 0, made: 0, offcuts: 0 }, log: [] }, false);
  }

  function build(st0, skipReplay) {
    validate(st0);
    let S = cp(st0);
    const logArr = S.log; delete S.log;
    const header = { cause: S.cause };

    // the one door for every change: check the call, change a copy, audit the copy, then commit and log.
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
      const entry = Object.assign({}, out.record || {}, { n: logArr.length + 1, type: spec.type, op: spec.op, fp, cause: spec.cause, args: cp(spec.args), result });
      try { validate(Object.assign({}, draft, { log: logArr.concat([entry]) })); } catch (e) { fail(label + ': refused, it would break the books: ' + e.message); }
      S = cp(draft); logArr.push(cp(entry));
      return cp(result);
    }
    const argsOf = (a, keys) => { const o = {}; for (const k of keys) o[k] = a[k]; return o; };
    const addWork = (d, c) => { d.work.minutes += c.minutes; d.work.energy += c.energy; };

    const api = {
      transact,
      // the player clears the shore: raw units arrive at the dock yard. Each has a plain id, a kind and a weight.
      receive(a) {
        args(a, 'receive');
        return transact({ type: 'receive', op: a.op, cause: a.cause, args: argsOf(a, ['units', 'witness']) }, (d) => {
          need(a.witness, ['shoreCleared', 'unitsOnDock'], 'receive');
          if (!Array.isArray(a.units) || a.units.length < 1 || a.units.length > MAX_UNITS_PER_CALL) fail('receive: units must be a list of 1 to ' + MAX_UNITS_PER_CALL);
          const ids = [];
          for (const x of a.units) {
            if (!x || typeof x !== 'object' || !isId(x.id)) fail('receive: every unit needs a plain id');
            if (d.units[x.id] || ids.indexOf(x.id) >= 0) fail('receive: unit ' + x.id + ' already exists');
            if (STOCK_KINDS.indexOf(x.kind) < 0) fail('receive: unit ' + x.id + ' has an unknown kind (' + STOCK_KINDS.join(', ') + ')');
            if (!isInt(x.kg) || x.kg < 1 || x.kg > MAX_KG) fail('receive: unit ' + x.id + ' weight must be a whole number of kg from 1 to ' + MAX_KG);
            ids.push(x.id);
            d.units[x.id] = { id: x.id, kind: x.kind, level: 0, grade: 'raw', kg: x.kg, status: 'stock', sale: null, src: 'dock' };
          }
          d.counts.intake += ids.length;
          return { result: { received: ids.length }, record: { units: ids } };
        });
      },
      // level 0 to 1: sort by kind. Costs robot time and energy.
      sort(a) {
        args(a, 'sort');
        return transact({ type: 'sort', op: a.op, cause: a.cause, args: argsOf(a, ['unit', 'witness']) }, (d) => {
          need(a.witness, ['robotHoldsUnit', 'sortingSpaceClear'], 'sort');
          if (!isId(a.unit)) fail('sort: the unit needs a plain id');
          const u = getUnit(d, a.unit, 'sort', 'stock');
          if (u.level !== 0) fail('sort: unit ' + u.id + ' is already sorted');
          u.level = 1; u.grade = 'sorted';
          addWork(d, WORK.sort);
          return { result: { unit: u.id, level: 1, cost: cp(WORK.sort) }, record: { unit: u.id, cost: cp(WORK.sort) } };
        });
      },
      // level 1 to 2: clean and grade. The grade is read by the robot from the unit: good, poor, or scrap (scrap becomes waste).
      clean(a) {
        args(a, 'clean');
        return transact({ type: 'clean', op: a.op, cause: a.cause, args: argsOf(a, ['unit', 'grade', 'witness']) }, (d) => {
          need(a.witness, ['robotHoldsUnit', 'washWaterRunning', 'gradeRead'], 'clean');
          if (!isId(a.unit)) fail('clean: the unit needs a plain id');
          if (['good', 'poor', 'scrap'].indexOf(a.grade) < 0) fail('clean: grade must be good, poor or scrap');
          const u = getUnit(d, a.unit, 'clean', 'stock');
          if (u.level !== 1) fail('clean: unit ' + u.id + ' must be sorted first (it is level ' + u.level + ')');
          if (a.grade === 'scrap') { u.status = 'waste'; u.grade = 'scrap'; } else { u.level = 2; u.grade = a.grade; }
          addWork(d, WORK.clean);
          return { result: { unit: u.id, grade: a.grade, cost: cp(WORK.clean) }, record: { unit: u.id, grade: a.grade, cost: cp(WORK.clean) } };
        });
      },
      // level 2 to 3: refine good units into a part. Inputs are used up; the part and the waste get new ids. Units in = units out + waste.
      refine(a) {
        args(a, 'refine');
        return transact({ type: 'refine', op: a.op, cause: a.cause, args: argsOf(a, ['part', 'inputs', 'out', 'waste', 'witness']) }, (d) => {
          need(a.witness, ['robotAtRack', 'rackStationary', 'rackLoadEmpty'], 'refine');
          const r = RECIPES[a.part];
          if (!r) fail('refine: there is no recipe for ' + a.part + ' (' + PART_IDS.join(', ') + ')');
          const inputs = listOf(a, 'inputs', 'refine');
          if (inputs.length !== r.inputs) fail('refine: ' + a.part + ' needs exactly ' + r.inputs + ' units');
          if (!Array.isArray(a.out) || a.out.length !== r.outputs || !a.out.every(isId)) fail('refine: name ' + r.outputs + ' new id for the part');
          if (!Array.isArray(a.waste) || a.waste.length !== r.waste || !a.waste.every(isId)) fail('refine: name ' + r.waste + ' new id for the waste');
          const fresh = a.out.concat(a.waste);
          if (new Set(fresh).size !== fresh.length) fail('refine: new ids must differ from each other');
          for (const id of fresh) if (d.units[id]) fail('refine: id ' + id + ' already exists');
          let kg = 0;
          for (const id of inputs) {
            const u = getUnit(d, id, 'refine', 'stock');
            if (u.kind !== r.from) fail('refine: ' + a.part + ' is made from ' + r.from + ', unit ' + id + ' is ' + u.kind);
            if (u.level !== 2 || u.grade !== 'good') fail('refine: unit ' + id + ' must be cleaned and graded good');
            kg += u.kg;
          }
          for (const id of inputs) d.units[id].status = 'consumed';
          const wkg = Math.max(1, Math.floor(kg / 4));
          for (const id of a.out) d.units[id] = { id, kind: a.part, level: 3, grade: 'part', kg: kg - wkg, status: 'stock', sale: null, src: 'refine' };
          for (const id of a.waste) d.units[id] = { id, kind: r.from, level: 2, grade: 'offcut', kg: wkg, status: 'waste', sale: null, src: 'refine' };
          d.counts.made += a.out.length; d.counts.offcuts += a.waste.length;
          const cost = { minutes: r.minutes, energy: r.energy };
          addWork(d, cost);
          return { result: { part: a.part, out: a.out.slice(), waste: a.waste.slice(), cost }, record: { part: a.part, inputs: inputs.slice(), outputs: a.out.slice(), waste: a.waste.slice(), cost } };
        });
      },
      // stock used in a build: gone from sale for good. A built thing is never stock again.
      useInBuild(a) {
        args(a, 'useInBuild');
        return transact({ type: 'useInBuild', op: a.op, cause: a.cause, args: argsOf(a, ['units', 'build', 'witness']) }, (d) => {
          need(a.witness, ['placedInBuild', 'buildSiteClear'], 'useInBuild');
          if (!isId(a.build)) fail('useInBuild: the build needs a plain id');
          const ids = listOf(a, 'units', 'useInBuild');
          for (const id of ids) getUnit(d, id, 'useInBuild', 'stock');
          for (const id of ids) d.units[id].status = 'built';
          return { result: { build: a.build, used: ids.length }, record: { units: ids, build: a.build } };
        });
      },
      // the parcel boat is due. A storm day cancels it (the cancel is logged). Otherwise it docks.
      arrive(a) {
        args(a, 'arrive');
        return transact({ type: 'arrive', op: a.op, cause: a.cause, args: argsOf(a, ['sale', 'day', 'weather', 'witness']) }, (d) => {
          if (!isId(a.sale)) fail('arrive: the sale needs a plain id');
          if (d.sales.some((x) => x.id === a.sale)) fail('arrive: sale ' + a.sale + ' already exists');
          if (!isInt(a.day)) fail('arrive: the day must be a whole number');
          if (!isBoatDay(a.day)) fail('arrive: there is no parcel boat on day ' + a.day + ' (the next one is day ' + nextBoatDay(a.day) + ')');
          if (d.sales.some((x) => x.day === a.day)) fail('arrive: the boat for day ' + a.day + ' has already come');
          if (d.sales.some((x) => x.day > a.day)) fail('arrive: a later boat has already come');
          if (d.sales.some((x) => x.state === 'docked')) fail('arrive: the last boat has not left yet');
          const storm = stormy(a.weather);
          if (!storm) need(a.witness, ['boatAtDock'], 'arrive');
          const sl = { id: a.sale, day: a.day, weather: a.weather, state: storm ? 'cancelled' : 'docked', offered: [], loaded: [], kept: [], cash: 0 };
          d.sales.push(sl);
          return { result: { sale: a.sale, state: sl.state }, record: { sale: a.sale, day: a.day, weather: a.weather, state: sl.state } };
        });
      },
      // name units for this boat. They leave stock but are not yet aboard.
      offer(a) {
        args(a, 'offer');
        return transact({ type: 'offer', op: a.op, cause: a.cause, args: argsOf(a, ['sale', 'units']) }, (d) => {
          if (!isId(a.sale)) fail('offer: the sale needs a plain id');
          const sl = docked(d, a.sale, 'offer');
          const ids = listOf(a, 'units', 'offer');
          for (const id of ids) { getUnit(d, id, 'offer', 'stock'); if (sl.offered.indexOf(id) >= 0) fail('offer: unit ' + id + ' was already offered to this boat'); }
          const live = sl.offered.filter((id) => sl.kept.indexOf(id) < 0).length;
          if (live + ids.length > SCHEDULE.capacity) fail('offer: the boat holds ' + SCHEDULE.capacity + ' units, ' + live + ' are already named');
          for (const id of ids) { d.units[id].status = 'offered'; d.units[id].sale = sl.id; sl.offered.push(id); }
          return { result: { offered: ids.length }, record: { sale: sl.id, units: ids } };
        });
      },
      // put offered units on the boat. Needs the witness that they were really carried aboard.
      load(a) {
        args(a, 'load');
        return transact({ type: 'load', op: a.op, cause: a.cause, args: argsOf(a, ['sale', 'units', 'witness']) }, (d) => {
          need(a.witness, ['loadedOntoBoat'], 'load');
          if (!isId(a.sale)) fail('load: the sale needs a plain id');
          const sl = docked(d, a.sale, 'load');
          const ids = listOf(a, 'units', 'load');
          for (const id of ids) getUnit(d, id, 'load', 'offered');
          for (const id of ids) if (d.units[id].sale !== sl.id) fail('load: unit ' + id + ' was offered to another boat');
          if (sl.loaded.length + ids.length > SCHEDULE.capacity) fail('load: the boat holds ' + SCHEDULE.capacity + ' units');
          for (const id of ids) { d.units[id].status = 'boat'; sl.loaded.push(id); }
          return { result: { loaded: ids.length, aboard: sl.loaded.length }, record: { sale: sl.id, units: ids } };
        });
      },
      // change of mind: an offered unit that is not aboard goes back to stock
      keep(a) {
        args(a, 'keep');
        return transact({ type: 'keep', op: a.op, cause: a.cause, args: argsOf(a, ['sale', 'units']) }, (d) => {
          if (!isId(a.sale)) fail('keep: the sale needs a plain id');
          const sl = docked(d, a.sale, 'keep');
          const ids = listOf(a, 'units', 'keep');
          for (const id of ids) { getUnit(d, id, 'keep', 'offered'); if (d.units[id].sale !== sl.id) fail('keep: unit ' + id + ' was offered to another boat'); }
          for (const id of ids) { d.units[id].status = 'stock'; d.units[id].sale = null; sl.kept.push(id); }
          return { result: { kept: ids.length }, record: { sale: sl.id, units: ids } };
        });
      },
      // the boat leaves with what is aboard and the ledger returns the cash. Everything offered must be loaded or kept first.
      depart(a) {
        args(a, 'depart');
        return transact({ type: 'depart', op: a.op, cause: a.cause, args: argsOf(a, ['sale', 'weather', 'witness']) }, (d) => {
          need(a.witness, ['boatDeparted'], 'depart');
          if (!isId(a.sale)) fail('depart: the sale needs a plain id');
          const sl = docked(d, a.sale, 'depart');
          if (stormy(a.weather)) fail('depart: the boat will not sail in a ' + a.weather);
          const all = sl.loaded.concat(sl.kept);
          const waiting = sl.offered.filter((id) => all.indexOf(id) < 0);
          if (waiting.length) fail('depart: ' + waiting.length + ' offered unit(s) are neither loaded nor kept (' + waiting.slice(0, 3).join(', ') + ')');
          if (!sl.loaded.length) fail('depart: nothing is aboard');
          let cash = 0;
          for (const id of sl.loaded) cash += price(d.units[id]);
          for (const id of sl.loaded) d.units[id].status = 'sold';
          sl.state = 'sailed'; sl.cash = cash; d.cashPaid += cash;
          return { result: { sale: sl.id, cash, sold: sl.loaded.length, kept: sl.kept.length }, record: { sale: sl.id, weather: a.weather, cash } };
        });
      },
      // the dock is abandoned (a storm builds, or the player changes their mind): everything comes back to stock
      abort(a) {
        args(a, 'abort');
        return transact({ type: 'abort', op: a.op, cause: a.cause, args: argsOf(a, ['sale', 'witness']) }, (d) => {
          need(a.witness, ['unloadedFromBoat'], 'abort');
          if (!isId(a.sale)) fail('abort: the sale needs a plain id');
          const sl = docked(d, a.sale, 'abort');
          const back = sl.offered.filter((id) => sl.kept.indexOf(id) < 0);
          for (const id of back) { d.units[id].status = 'stock'; d.units[id].sale = null; sl.kept.push(id); }
          sl.loaded = []; sl.state = 'aborted';
          return { result: { sale: sl.id, returned: back.length }, record: { sale: sl.id } };
        });
      },
      // reads (no change, no log)
      quote(ids) {
        if (!Array.isArray(ids)) fail('quote: a list of unit ids is required');
        let sum = 0;
        for (const id of ids) { const u = S.units[id]; if (!u) fail('quote: there is no unit named ' + id); sum += price(u); }
        return sum;
      },
      unit(id) { return S.units[id] ? cp(S.units[id]) : null; },
      units(status) { return Object.keys(S.units).sort().map((k) => S.units[k]).filter((u) => !status || u.status === status).map(cp); },
      sale(id) { const s = S.sales.find((x) => x.id === id); return s ? cp(s) : null; },
      totals() {
        const t = { stock: 0, offered: 0, boat: 0, sold: 0, built: 0, consumed: 0, waste: 0, cashPaid: S.cashPaid, work: cp(S.work), counts: cp(S.counts) };
        for (const k of Object.keys(S.units)) t[S.units[k].status]++;
        return t;
      },
      log() { return cp(logArr); },
      snapshot() { return Object.assign(cp(S), { log: cp(logArr) }); }
    };
    // a snapshot is only believed if replaying its own log from nothing gives exactly the same books
    if (!skipReplay && logArr.length) {
      const m = createMarket({ cause: header.cause });
      for (const e of logArr) {
        let r;
        try { r = m[e.type](Object.assign({ op: e.op, cause: e.cause }, cp(e.args))); } catch (x) { fail('bad snapshot: entry ' + e.n + ' cannot be replayed (' + x.message + ')'); }
        if (canon(Object.assign({}, r, {})) !== canon(e.result)) fail('bad snapshot: entry ' + e.n + ' gives a different result when replayed');
      }
      if (canon(m.snapshot()) !== canon(api.snapshot())) fail('bad snapshot: the books do not match the log');
    }
    return api;
  }

  function restoreMarket(snap) {
    if (!snap || typeof snap !== 'object' || snap.version !== 1) fail('bad snapshot');
    return build(cp(snap), false);
  }
  function audit(m) { validate(cp(m.snapshot())); return true; }
  // the one-line rule: units offered = sold + kept + aboard (+ still waiting), per sale
  function conservation(m, saleId) {
    const sl = m.sale(saleId); if (!sl) fail('conservation: there is no sale named ' + saleId);
    const pending = sl.offered.length - sl.loaded.length - sl.kept.length;
    return { offered: sl.offered.length, sold: sl.state === 'sailed' ? sl.loaded.length : 0, aboard: sl.state === 'docked' ? sl.loaded.length : 0, kept: sl.kept.length, waiting: pending };
  }

  const api = { createMarket, restoreMarket, audit, conservation, price, isBoatDay, nextBoatDay, checkWitness: need,
    STOCK_KINDS, PART_IDS, RECIPES, PRICE, WORK, SCHEDULE, WEATHERS, CANCEL_WEATHER, MAX_UNITS_PER_CALL };
  if (typeof module !== 'undefined') module.exports = api; else { window.LivingIslands = window.LivingIslands || {}; window.LivingIslands.market = api; }
})();
