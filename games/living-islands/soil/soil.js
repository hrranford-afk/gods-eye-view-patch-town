// SOIL PATCH LEDGER for The Gift (Living Islands).
// Pure logic: a bounded patch (up to 12 x 12 cells) of integer dry mass by material, a bucket, a trailer,
// named piles, ground deposits, a sea/sediment reservoir, and a SEPARATE water ledger.
// No page, no 3D, no timers, no random, no per-grain simulation. Physical facts (tool touches ground,
// bucket over the opening, roller contact, waves reach the cell) arrive as an explicit `witness`; a missing,
// unknown or non-true fact is refused. Every call validates first and only then changes state, so a refused
// call changes nothing and logs nothing.
(function () {
  'use strict';
  const MATERIALS = ['topsoil', 'clay', 'sand', 'gravel', 'rubble', 'bedrock'];
  // top-down order in which a tool meets excavatable layers (bedrock is below everything and never excavatable)
  const LAYERS = ['rubble', 'topsoil', 'sand', 'clay', 'gravel'];
  // illustrative tuning, kg per cubic metre (a cell is 1 m x 1 m); NOT geotechnical measurements
  const DENS_LOOSE = { topsoil: 1100, clay: 1500, sand: 1500, gravel: 1600, rubble: 1300, bedrock: 2600 };
  const DENS_PACKED = { topsoil: 1500, clay: 1900, sand: 1700, gravel: 1800, rubble: 1700 };
  // litres of water one kg of dry material can hold, per mille (bedrock holds none)
  const RETAIN = { topsoil: 250, clay: 300, sand: 100, gravel: 50, rubble: 50 };
  const MAX_SIDE = 12;
  const SLOPE_MM = 350;       // height difference between neighbours above which loose material slumps
  const SLUMP_MAX = 35;       // most kg one neighbour pair may exchange in one pass
  const SLUMP_PASSES = 8;     // most passes one slump call may run
  const COMPACT_STEP = 100;   // most kg one roller pass packs in one cell
  const ERODE_STEP = 40;      // most kg one wave attack takes from one coastal cell
  const BED_MIN_TOPSOIL = 100;
  const MAX_RAIN = 100000;
  const ID = /^[A-Za-z0-9_-]+$/;
  const SOURCES = ['rain'];
  const SINKS = ['drainage', 'plantUse', 'overflow'];

  const cp = (o) => JSON.parse(JSON.stringify(o));
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const isId = (s) => typeof s === 'string' && ID.test(s);
  const isInt = (n) => typeof n === 'number' && Number.isInteger(n);
  const isNat = (n) => isInt(n) && n >= 0;
  const isPos = (n) => isInt(n) && n > 0;
  const fail = (m) => { throw new Error(m); };
  const zm = () => ({ topsoil: 0, clay: 0, sand: 0, gravel: 0, rubble: 0, bedrock: 0 });
  const zp = () => ({ topsoil: 0, clay: 0, sand: 0, gravel: 0, rubble: 0 });
  const sumOf = (m) => { let t = 0; for (const k of MATERIALS) t += m[k] || 0; return t; };
  const sameKeys = (o, keys) => !!o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).sort().join() === keys.slice().sort().join();

  function need(w, keys, label) {
    if (!w || typeof w !== 'object') fail(label + ': witness is missing');
    for (const k of keys) {
      if (!has(w, k)) fail(label + ': witness ' + k + ' is missing');
      if (w[k] !== true) fail(label + ': witness ' + k + ' is ' + (w[k] === false ? 'false' : 'unknown') + ', not true');
    }
  }
  function needCause(c, label) { if (typeof c !== 'string' || !c.trim()) fail(label + ': a named cause is required'); }
  const args = (a, label) => { if (!a || typeof a !== 'object') fail(label + ': arguments missing'); needCause(a.cause, label); return a; };

  function capWater(c) { let t = 0; for (const k of LAYERS) t += Math.floor(c.mass[k] * RETAIN[k] / 1000); return t; }

  // ---- validation: the one rule set used by restore, audit and the constructor ----
  function validateMassObj(m, label, withBedrock) {
    const keys = withBedrock ? MATERIALS : LAYERS;
    if (!sameKeys(m, keys)) fail(label + ' has the wrong material fields');
    for (const k of keys) if (!isNat(m[k])) fail(label + ' has a bad ' + k + ' mass');
  }
  function validate(st) {
    if (!st || typeof st !== 'object' || st.version !== 1) fail('bad snapshot');
    const top = ['version', 'w', 'h', 'bucketCapacity', 'trailerCapacity', 'cells', 'deposits', 'piles', 'bucket', 'trailer', 'sediment', 'water', 'origin', 'log'];
    if (!sameKeys(st, top)) fail('bad snapshot: unexpected or missing fields');
    if (!isInt(st.w) || !isInt(st.h) || st.w < 1 || st.h < 1 || st.w > MAX_SIDE || st.h > MAX_SIDE) fail('bad patch size');
    const n = st.w * st.h;
    if (!isPos(st.bucketCapacity) || !isPos(st.trailerCapacity)) fail('bad capacity');
    if (!Array.isArray(st.cells) || st.cells.length !== n) fail('bad cell count');
    let cellWater = 0;
    const plantIds = new Set();
    const tot = zm();
    st.cells.forEach((c, i) => {
      if (!sameKeys(c, ['mass', 'packed', 'coastal', 'protected', 'bed', 'plant', 'water'])) fail('cell ' + i + ' has unexpected fields');
      validateMassObj(c.mass, 'cell ' + i + ' mass', true);
      validateMassObj(c.packed, 'cell ' + i + ' packed', false);
      for (const k of LAYERS) if (c.packed[k] > c.mass[k]) fail('cell ' + i + ' has more packed ' + k + ' than ' + k);
      if (typeof c.coastal !== 'boolean' || typeof c.protected !== 'boolean' || typeof c.bed !== 'boolean') fail('cell ' + i + ' has a bad flag');
      if (c.plant !== null && !isId(c.plant)) fail('cell ' + i + ' has a bad plant');
      if (c.plant !== null) {
        if (!c.bed) fail('cell ' + i + ' has a plant but no bed');
        if (plantIds.has(c.plant)) fail('plant id ' + c.plant + ' is used twice');
        plantIds.add(c.plant);
      }
      if (c.bed && c.protected) fail('cell ' + i + ' is both bed and protected vegetation');
      if (!isNat(c.water)) fail('cell ' + i + ' has bad water');
      if (c.water > capWater(c)) fail('cell ' + i + ' holds more water than its material can hold');
      cellWater += c.water;
      for (const k of MATERIALS) tot[k] += c.mass[k];
    });
    const seenDep = new Set();
    if (!Array.isArray(st.deposits)) fail('bad deposits');
    st.deposits.forEach((d) => {
      if (!sameKeys(d, ['cell', 'mass']) || !isInt(d.cell) || d.cell < 0 || d.cell >= n || seenDep.has(d.cell)) fail('bad deposit');
      seenDep.add(d.cell);
      validateMassObj(d.mass, 'deposit', true);
      if (d.mass.bedrock !== 0) fail('a deposit cannot hold bedrock');
      if (sumOf(d.mass) <= 0) fail('an empty deposit must not be listed');
      for (const k of MATERIALS) tot[k] += d.mass[k];
    });
    const seenPile = new Set();
    if (!Array.isArray(st.piles)) fail('bad piles');
    st.piles.forEach((p) => {
      if (!sameKeys(p, ['id', 'cell', 'mass']) || !isId(p.id) || seenPile.has(p.id) || !isInt(p.cell) || p.cell < 0 || p.cell >= n) fail('bad pile');
      seenPile.add(p.id);
      validateMassObj(p.mass, 'pile ' + p.id, true);
      if (p.mass.bedrock !== 0) fail('a pile cannot hold bedrock');
      for (const k of MATERIALS) tot[k] += p.mass[k];
    });
    for (const [name, cap] of [['bucket', st.bucketCapacity], ['trailer', st.trailerCapacity]]) {
      const x = st[name];
      if (!sameKeys(x, ['mass'])) fail(name + ' has unexpected fields');
      validateMassObj(x.mass, name, true);
      if (x.mass.bedrock !== 0) fail('the ' + name + ' cannot hold bedrock');
      if (sumOf(x.mass) > cap) fail('the ' + name + ' holds more than its capacity');
      for (const k of MATERIALS) tot[k] += x.mass[k];
    }
    if (!sameKeys(st.sediment, ['mass'])) fail('sediment has unexpected fields');
    validateMassObj(st.sediment.mass, 'sediment', true);
    if (st.sediment.mass.bedrock !== 0) fail('sediment cannot hold bedrock');
    for (const k of MATERIALS) tot[k] += st.sediment.mass[k];
    if (!sameKeys(st.origin, ['mass'])) fail('origin has unexpected fields');
    validateMassObj(st.origin.mass, 'origin', true);
    for (const k of MATERIALS) if (tot[k] !== st.origin.mass[k]) fail('dry ' + k + ' mass is ' + tot[k] + ' but ' + st.origin.mass[k] + ' was given at the start');
    if (!sameKeys(st.water, ['rain', 'drainage', 'plantUse', 'overflow'])) fail('bad water ledger');
    for (const k of ['rain', 'drainage', 'plantUse', 'overflow']) if (!isNat(st.water[k])) fail('bad water ledger ' + k);
    const wsum = cellWater + st.water.drainage + st.water.plantUse + st.water.overflow;
    if (st.water.rain !== wsum) fail('water does not add up: rain in is ' + st.water.rain + ' but cells and sinks hold ' + wsum);
    if (!Array.isArray(st.log)) fail('bad log');
    st.log.forEach((e, i) => { if (!e || typeof e !== 'object' || e.n !== i + 1 || typeof e.type !== 'string' || typeof e.cause !== 'string' || !e.cause.trim()) fail('bad log at ' + (i + 1)); });
  }

  function build(st) {
    validate(st);
    const W = st.w, H = st.h, N = W * H;
    const caps = { bucket: st.bucketCapacity, trailer: st.trailerCapacity };
    const cells = st.cells.map(cp);
    const dep = Array.from({ length: N }, () => zm());
    st.deposits.forEach((d) => { dep[d.cell] = cp(d.mass); });
    const piles = new Map();
    st.piles.forEach((p) => piles.set(p.id, { id: p.id, cell: p.cell, mass: cp(p.mass) }));
    const bucket = cp(st.bucket), trailer = cp(st.trailer), sediment = cp(st.sediment), origin = cp(st.origin);
    const water = cp(st.water);
    const logArr = st.log.map(cp);
    const note = (type, f) => { logArr.push(Object.assign({ n: logArr.length + 1, type }, f)); };

    const cellOk = (i) => isInt(i) && i >= 0 && i < N;
    const looseOf = (c, k) => c.mass[k] - c.packed[k];
    const looseTotal = (c) => { let t = 0; for (const k of LAYERS) t += looseOf(c, k); return t; };
    function heightMm(i) {
      const c = cells[i];
      let t = 0;
      for (const k of LAYERS) t += Math.floor(looseOf(c, k) * 1000 / DENS_LOOSE[k]) + Math.floor(c.packed[k] * 1000 / DENS_PACKED[k]);
      t += Math.floor(c.mass.bedrock * 1000 / DENS_LOOSE.bedrock);
      for (const k of LAYERS) t += Math.floor(dep[i][k] * 1000 / DENS_LOOSE[k]);
      return t;
    }
    // water a cell can no longer hold after its material changed leaves through the overflow sink, counted
    function settle(i) {
      const c = cells[i], cap = capWater(c);
      if (c.water > cap) { water.overflow += c.water - cap; c.water = cap; }
    }
    // plan how much to take from one cell: top-down by layer, loose before packed. Pure.
    function planTake(c, kg, looseOnly) {
      const plan = [];
      let left = kg;
      for (const k of LAYERS) {
        if (left <= 0) break;
        const l = Math.min(left, looseOf(c, k));
        left -= l;
        let p = 0;
        if (!looseOnly) { p = Math.min(left, c.packed[k]); left -= p; }
        if (l + p > 0) plan.push({ k, l, p });
      }
      return plan;
    }
    const planSum = (plan) => plan.reduce((a, x) => a + x.l + x.p, 0);
    function applyTake(c, plan, into) {
      for (const x of plan) { c.mass[x.k] -= x.l + x.p; c.packed[x.k] -= x.p; if (into) into[x.k] += x.l + x.p; }
    }
    // take `amount` kg from a flat mass object in layer order (rubble first ... gravel last). Pure plan.
    function planFlat(m, amount) {
      const out = zm();
      let left = amount;
      for (const k of LAYERS) { const t = Math.min(left, m[k]); out[k] = t; left -= t; }
      return out;
    }
    const moveFlat = (from, to, m) => { for (const k of MATERIALS) { from[k] -= m[k]; to[k] += m[k]; } };
    const nz = (m) => { const o = {}; for (const k of MATERIALS) if (m[k]) o[k] = m[k]; return o; };

    function checkAmount(a, have, label) {
      if (a.amount === undefined) return have;
      if (!isPos(a.amount)) fail(label + ': amount must be a positive whole number of kg');
      if (a.amount > have) fail(label + ': only ' + have + ' kg available, not ' + a.amount);
      return a.amount;
    }
    function checkCells(list, label) {
      if (!Array.isArray(list) || list.length === 0) fail(label + ': cells needed');
      const seen = new Set();
      for (const i of list) {
        if (!cellOk(i)) fail(label + ': cell ' + i + ' is outside the patch');
        if (seen.has(i)) fail(label + ': cell ' + i + ' listed twice');
        seen.add(i);
      }
    }
    const noGround = (i, label, what) => {
      const c = cells[i];
      if (c.protected) fail(label + ': cell ' + i + ' is protected vegetation, ' + what);
      if (c.bed) fail(label + ': cell ' + i + ' is a bed, ' + what);
    };

    const api = {
      scoop(a) {
        args(a, 'scoop');
        need(a.witness, ['toolTouchesGround', 'groundExcavatable', 'withinReach'], 'scoop');
        if (!Array.isArray(a.sweep) || a.sweep.length === 0) fail('scoop: the tool sweep is empty');
        const seen = new Set();
        for (const s of a.sweep) {
          if (!s || typeof s !== 'object' || !cellOk(s.cell)) fail('scoop: the sweep names a cell outside the patch');
          if (!isPos(s.kg)) fail('scoop: the swept amount must be a positive whole number of kg');
          if (seen.has(s.cell)) fail('scoop: cell ' + s.cell + ' is in the sweep twice');
          seen.add(s.cell);
          noGround(s.cell, 'scoop', 'it cannot be excavated');
        }
        let room = caps.bucket - sumOf(bucket.mass);
        if (room <= 0) fail('scoop: the bucket is full');
        const plans = [];
        let total = 0;
        for (const s of a.sweep) {
          const plan = planTake(cells[s.cell], Math.min(s.kg, room), false);
          const t = planSum(plan);
          room -= t; total += t;
          plans.push({ cell: s.cell, plan, t });
        }
        if (total <= 0) fail('scoop: the sweep touches nothing excavatable (bedrock or empty ground)');
        // every check passed: now change state
        for (const p of plans) { applyTake(cells[p.cell], p.plan, bucket.mass); settle(p.cell); }
        note('scoop', { taken: total, cells: plans.filter((p) => p.t > 0).map((p) => ({ cell: p.cell, kg: p.t })), cause: a.cause });
        return { ok: true, taken: total };
      },
      tip(a) {
        args(a, 'tip');
        need(a.witness, ['bucketOverTarget', 'targetClear', 'targetVisible'], 'tip');
        const t = a.target;
        if (!t || typeof t !== 'object') fail('tip: a target is needed');
        const have = sumOf(bucket.mass);
        if (have <= 0) fail('tip: the bucket is empty');
        const q = checkAmount(a, have, 'tip');
        let label;
        if (has(t, 'cell')) {
          if (!cellOk(t.cell)) fail('tip: target cell is outside the patch');
          const c = cells[t.cell];
          if (c.protected) fail('tip: cell ' + t.cell + ' is protected vegetation');
          if (c.plant !== null) fail('tip: cell ' + t.cell + ' has a planted seedling');
          label = 'cell ' + t.cell;
        } else if (has(t, 'pile')) {
          if (!piles.has(t.pile)) fail('tip: there is no pile named ' + t.pile);
          label = 'pile ' + t.pile;
        } else fail('tip: target must be a cell or a named pile');
        const m = planFlat(bucket.mass, q);
        // every check passed: now change state
        if (has(t, 'cell')) { for (const k of LAYERS) { bucket.mass[k] -= m[k]; cells[t.cell].mass[k] += m[k]; } }
        else moveFlat(bucket.mass, piles.get(t.pile).mass, m);
        note('tip', { to: label, kg: q, mass: nz(m), cause: a.cause });
        return { ok: true, moved: q };
      },
      loadTrailer(a) {
        args(a, 'loadTrailer');
        need(a.witness, ['bucketOverTrailerOpening', 'trailerOpeningClear'], 'loadTrailer');
        const have = sumOf(bucket.mass);
        if (have <= 0) fail('loadTrailer: the bucket is empty');
        const room = caps.trailer - sumOf(trailer.mass);
        if (room <= 0) fail('loadTrailer: the trailer is full');
        const q = Math.min(checkAmount(a, have, 'loadTrailer'), room);
        const m = planFlat(bucket.mass, q);
        moveFlat(bucket.mass, trailer.mass, m);
        note('load', { kg: q, mass: nz(m), cause: a.cause });
        return { ok: true, moved: q };
      },
      unloadTrailer(a) {
        args(a, 'unloadTrailer');
        need(a.witness, ['trailerOverTarget', 'targetClear', 'targetVisible'], 'unloadTrailer');
        const p = piles.get(a.pile);
        if (!p) fail('unloadTrailer: there is no pile named ' + a.pile);
        const have = sumOf(trailer.mass);
        if (have <= 0) fail('unloadTrailer: the trailer is empty');
        const q = checkAmount(a, have, 'unloadTrailer');
        const m = planFlat(trailer.mass, q);
        moveFlat(trailer.mass, p.mass, m);
        note('unload', { to: 'pile ' + a.pile, kg: q, mass: nz(m), cause: a.cause });
        return { ok: true, moved: q };
      },
      spill(a) {
        args(a, 'spill');
        need(a.witness, ['spillObserved', 'landsOnGround'], 'spill');
        if (a.from !== 'bucket' && a.from !== 'trailer') fail('spill: spills come from the bucket or the trailer');
        if (!cellOk(a.cell)) fail('spill: landing cell is outside the patch');
        const src = a.from === 'bucket' ? bucket : trailer;
        const have = sumOf(src.mass);
        if (have <= 0) fail('spill: the ' + a.from + ' is empty');
        const q = checkAmount(a, have, 'spill');
        const m = planFlat(src.mass, q);
        moveFlat(src.mass, dep[a.cell], m);
        note('spill', { from: a.from, cell: a.cell, kg: q, mass: nz(m), cause: a.cause });
        return { ok: true, moved: q };
      },
      spread(a) {
        args(a, 'spread');
        need(a.witness, ['toolOverDeposit', 'targetClear', 'targetVisible'], 'spread');
        if (!cellOk(a.cell)) fail('spread: cell is outside the patch');
        const c = cells[a.cell];
        if (sumOf(dep[a.cell]) <= 0) fail('spread: there is no deposit on cell ' + a.cell);
        if (c.protected) fail('spread: cell ' + a.cell + ' is protected vegetation');
        if (c.plant !== null) fail('spread: cell ' + a.cell + ' has a planted seedling');
        const m = cp(dep[a.cell]);
        for (const k of LAYERS) { c.mass[k] += m[k]; dep[a.cell][k] = 0; }
        note('spread', { cell: a.cell, kg: sumOf(m), mass: nz(m), cause: a.cause });
        return { ok: true, moved: sumOf(m) };
      },
      compact(a) {
        args(a, 'compact');
        need(a.witness, ['rollerContact', 'rollerOnGround'], 'compact');
        checkCells(a.cells, 'compact');
        for (const i of a.cells) noGround(i, 'compact', 'it must not be rolled');
        const plans = [];
        let total = 0;
        for (const i of a.cells) {
          const c = cells[i], plan = [];
          let left = COMPACT_STEP;
          for (const k of LAYERS) { const l = Math.min(left, looseOf(c, k)); left -= l; if (l > 0) plan.push({ k, l }); }
          const t = plan.reduce((x, y) => x + y.l, 0);
          total += t;
          plans.push({ cell: i, plan, t });
        }
        if (total <= 0) fail('compact: nothing loose under the roller');
        for (const p of plans) for (const x of p.plan) cells[p.cell].packed[x.k] += x.l;
        note('compact', { kg: total, cells: plans.filter((p) => p.t > 0).map((p) => ({ cell: p.cell, kg: p.t })), cause: a.cause });
        return { ok: true, packed: total };
      },
      // one or more settling passes; bounded and conservative. At rest it moves nothing, changes nothing, logs nothing.
      slump(a) {
        args(a, 'slump');
        const passes = a.passes === undefined ? 1 : a.passes;
        if (!isInt(passes) || passes < 1 || passes > SLUMP_PASSES) fail('slump: passes must be a whole number from 1 to ' + SLUMP_PASSES);
        let moved = 0;
        const touched = new Set();
        const pair = (x, y) => {
          if (cells[x].protected || cells[x].bed || cells[y].protected || cells[y].bed) return 0;
          const d = heightMm(x) - heightMm(y), ad = Math.abs(d);
          if (ad <= SLOPE_MM) return 0;
          const hi = d > 0 ? x : y, lo = d > 0 ? y : x;
          const q = Math.min(SLUMP_MAX, looseTotal(cells[hi]), Math.max(1, Math.floor((ad - SLOPE_MM) * DENS_LOOSE.topsoil / 2000)));
          if (q <= 0) return 0;
          const plan = planTake(cells[hi], q, true);
          for (const s of plan) { cells[hi].mass[s.k] -= s.l; cells[lo].mass[s.k] += s.l; }
          touched.add(hi);
          return planSum(plan);
        };
        for (let p = 0; p < passes; p++) {
          let pm = 0;
          for (let i = 0; i < N; i++) {          // deterministic order: row by row, east neighbour then south neighbour
            if (i % W < W - 1) pm += pair(i, i + 1);
            if (i + W < N) pm += pair(i, i + W);
          }
          moved += pm;
          if (pm === 0) break;
        }
        for (const i of Array.from(touched).sort((p, q) => p - q)) settle(i);
        if (moved > 0) note('slump', { kg: moved, cause: a.cause });
        return { ok: true, moved };
      },
      erode(a) {
        args(a, 'erode');
        need(a.witness, ['wavesReachCells'], 'erode');
        checkCells(a.cells, 'erode');
        for (const i of a.cells) if (!cells[i].coastal) fail('erode: cell ' + i + ' is not on the coast');
        const plans = [];
        let total = 0;
        for (const i of a.cells) {
          const plan = planTake(cells[i], ERODE_STEP, false), t = planSum(plan);
          total += t;
          plans.push({ cell: i, plan, t });
        }
        if (total <= 0) fail('erode: nothing erodible on those cells');
        for (const p of plans) { applyTake(cells[p.cell], p.plan, sediment.mass); settle(p.cell); }
        note('erode', { kg: total, cells: plans.filter((p) => p.t > 0).map((p) => ({ cell: p.cell, kg: p.t })), cause: a.cause });
        return { ok: true, eroded: total };
      },
      rain(a) {
        args(a, 'rain');
        need(a.witness, ['rainFalling'], 'rain');
        if (!isPos(a.amount) || a.amount > MAX_RAIN) fail('rain: amount must be a positive whole number of litres up to ' + MAX_RAIN);
        const base = Math.floor(a.amount / N), extra = a.amount % N;
        let kept = 0, over = 0;
        cells.forEach((c, i) => {
          const share = base + (i < extra ? 1 : 0), take = Math.min(share, capWater(c) - c.water);
          kept += take; over += share - take; c.water += take;
        });
        water.rain += a.amount; water.overflow += over;
        note('rain', { litres: a.amount, kept, overflow: over, cause: a.cause });
        return { ok: true, kept, overflow: over };
      },
      drain(a) {
        args(a, 'drain');
        need(a.witness, ['drainagePathOpen'], 'drain');
        let out = 0;
        for (const c of cells) out += Math.ceil(c.water / 4);
        if (out <= 0) fail('drain: no water in the ground to drain');
        for (const c of cells) c.water -= Math.ceil(c.water / 4);
        water.drainage += out;
        note('drain', { litres: out, cause: a.cause });
        return { ok: true, drained: out };
      },
      addBed(a) {
        args(a, 'addBed');
        need(a.witness, ['bedFramed', 'siteCleared'], 'addBed');
        if (!cellOk(a.cell)) fail('addBed: cell is outside the patch');
        const c = cells[a.cell];
        if (c.protected) fail('addBed: cell ' + a.cell + ' is protected vegetation');
        if (c.bed) fail('addBed: cell ' + a.cell + ' is already a bed');
        if (c.mass.topsoil < BED_MIN_TOPSOIL) fail('addBed: a bed needs ' + BED_MIN_TOPSOIL + ' kg of topsoil, cell has ' + c.mass.topsoil);
        c.bed = true;
        note('bed', { cell: a.cell, cause: a.cause });
        return { ok: true };
      },
      plant(a) {
        args(a, 'plant');
        need(a.witness, ['seedlingInBed'], 'plant');
        if (!cellOk(a.cell)) fail('plant: cell is outside the patch');
        if (!isId(a.id)) fail('plant: plant id must be a plain id');
        const c = cells[a.cell];
        if (!c.bed) fail('plant: cell ' + a.cell + ' is not a bed');
        if (c.plant !== null) fail('plant: cell ' + a.cell + ' already has a plant');
        if (cells.some((x) => x.plant === a.id)) fail('plant: id ' + a.id + ' is already used');
        c.plant = a.id;
        note('plant', { cell: a.cell, plant: a.id, cause: a.cause });
        return { ok: true };
      },
      plantUse(a) {
        args(a, 'plantUse');
        need(a.witness, ['plantRooted'], 'plantUse');
        if (!cellOk(a.cell)) fail('plantUse: cell is outside the patch');
        if (!isPos(a.amount)) fail('plantUse: amount must be a positive whole number of litres');
        const c = cells[a.cell];
        if (c.plant === null) fail('plantUse: cell ' + a.cell + ' has no plant');
        if (a.amount > c.water) fail('plantUse: cell ' + a.cell + ' holds only ' + c.water + ' L, not ' + a.amount);
        c.water -= a.amount; water.plantUse += a.amount;
        note('plantUse', { cell: a.cell, plant: c.plant, litres: a.amount, cause: a.cause });
        return { ok: true };
      },
      // ---- read-only views (copies) ----
      size: () => ({ w: W, h: H }),
      cell: (i) => (cellOk(i) ? cp(cells[i]) : null),
      heightMm: (i) => (cellOk(i) ? heightMm(i) : null),
      bucket: () => cp({ mass: bucket.mass, total: sumOf(bucket.mass), capacity: caps.bucket }),
      trailer: () => cp({ mass: trailer.mass, total: sumOf(trailer.mass), capacity: caps.trailer }),
      pile: (id) => (piles.has(id) ? cp(piles.get(id)) : null),
      deposit: (i) => (cellOk(i) ? cp(dep[i]) : null),
      sediment: () => cp(sediment.mass),
      water: () => cp(water),
      waterInCells: () => cells.reduce((s, c) => s + c.water, 0),
      log: () => logArr.map(cp),
      // dry mass by material, split by reservoir
      inventory() {
        const g = zm(), d = zm(), p = zm();
        for (const c of cells) for (const k of MATERIALS) g[k] += c.mass[k];
        for (const m of dep) for (const k of MATERIALS) d[k] += m[k];
        for (const x of piles.values()) for (const k of MATERIALS) p[k] += x.mass[k];
        return cp({ ground: g, deposits: d, piles: p, bucket: bucket.mass, trailer: trailer.mass, sediment: sediment.mass });
      },
      snapshot() {
        return cp({
          version: 1, w: W, h: H, bucketCapacity: caps.bucket, trailerCapacity: caps.trailer,
          cells, deposits: dep.map((m, cell) => ({ cell, mass: m })).filter((d) => sumOf(d.mass) > 0),
          piles: Array.from(piles.values()).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)),
          bucket, trailer, sediment, water, origin, log: logArr
        });
      }
    };
    return api;
  }

  // a new patch. cells[i] = { mass: {topsoil, clay, sand, gravel, rubble, bedrock}, packed?: {...}, coastal?, protected? }
  function createPatch(a) {
    args(a, 'createPatch');
    if (!isInt(a.w) || !isInt(a.h) || a.w < 1 || a.h < 1 || a.w > MAX_SIDE || a.h > MAX_SIDE) fail('createPatch: the patch is 1 to ' + MAX_SIDE + ' cells each way');
    const n = a.w * a.h;
    if (!Array.isArray(a.cells) || a.cells.length !== n) fail('createPatch: ' + n + ' cells are needed');
    const cells = a.cells.map((c, i) => {
      if (!c || typeof c !== 'object') fail('createPatch: bad cell ' + i);
      const mass = zm(), packed = zp();
      for (const k of Object.keys(c.mass || {})) { if (MATERIALS.indexOf(k) < 0) fail('createPatch: cell ' + i + ' has unknown material ' + k); mass[k] = c.mass[k]; }
      for (const k of Object.keys(c.packed || {})) { if (LAYERS.indexOf(k) < 0) fail('createPatch: cell ' + i + ' cannot pack ' + k); packed[k] = c.packed[k]; }
      return { mass, packed, coastal: c.coastal === true, protected: c.protected === true, bed: false, plant: null, water: 0 };
    });
    const origin = zm();
    for (const c of cells) for (const k of MATERIALS) origin[k] += isNat(c.mass[k]) ? c.mass[k] : 0;
    const piles = (a.piles || []).map((p) => ({ id: p && p.id, cell: p && p.cell, mass: zm() }));
    const st = {
      version: 1, w: a.w, h: a.h, bucketCapacity: a.bucketCapacity === undefined ? 180 : a.bucketCapacity,
      trailerCapacity: a.trailerCapacity === undefined ? 2000 : a.trailerCapacity,
      cells, deposits: [], piles, bucket: { mass: zm() }, trailer: { mass: zm() }, sediment: { mass: zm() },
      water: { rain: 0, drainage: 0, plantUse: 0, overflow: 0 }, origin: { mass: origin },
      log: [{ n: 1, type: 'create', w: a.w, h: a.h, cause: a.cause }]
    };
    return build(st);
  }
  function restorePatch(snap) {
    if (!snap || typeof snap !== 'object' || snap.version !== 1) fail('bad snapshot');
    return build(cp(snap));
  }
  // audit a live ledger: throws if any invariant is broken (same rules restore uses)
  function audit(ledger) { validate(cp(ledger.snapshot())); return true; }
  // dry mass by material across every reservoir (ground, deposits, piles, bucket, trailer, sediment)
  function massTotals(ledger) {
    const inv = ledger.inventory(), t = zm();
    for (const r of Object.keys(inv)) for (const k of MATERIALS) t[k] += inv[r][k];
    return t;
  }
  function totalMass(ledger) { return sumOf(massTotals(ledger)); }
  // water: rain in, and where every litre is now
  function waterTotals(ledger) {
    const w = ledger.water();
    return { in: w.rain, inCells: ledger.waterInCells(), drainage: w.drainage, plantUse: w.plantUse, overflow: w.overflow };
  }
  const api = {
    createPatch, restorePatch, audit, massTotals, totalMass, waterTotals,
    MATERIALS, LAYERS, SOURCES, SINKS, DENS_LOOSE, DENS_PACKED, MAX_SIDE, SLOPE_MM, SLUMP_MAX, SLUMP_PASSES, COMPACT_STEP, ERODE_STEP, BED_MIN_TOPSOIL
  };
  if (typeof module !== 'undefined') module.exports = api; else { window.LivingIslands = window.LivingIslands || {}; window.LivingIslands.soil = api; }
})();
