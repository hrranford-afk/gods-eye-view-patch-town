// PATH-MAKING LEDGER for The Gift (Living Islands), part 3 of 3 (uses terrain.js and route.js).
// Pure logic: a path is a chain of segments on a bounded terrain grid. Each segment goes through the job order
// survey -> legal route -> clear -> reserve delivered rubble -> spread -> compact -> open. Rubble is a finite
// counted stock with named sources, reserved before use and never created. ONLY an open (finished) segment
// changes travel cost. No page, no 3D, no timers, no random. Every physical fact arrives as an explicit
// `witness`; a missing, unknown or non-true fact is refused. Every call validates first and only then changes
// state, so a refused call changes nothing and logs nothing.
(function () {
  'use strict';
  const T = (typeof module !== 'undefined') ? require('./terrain.js') : window.Paths.terrain;
  const R = (typeof module !== 'undefined') ? require('./route.js') : window.Paths.route;

  const RUBBLE_PER_CELL = 40;   // kg of rubble that one cell of path takes
  const SEG_LEN = 4;            // most cells in one segment
  const MAX_PATH_CELLS = 12;    // one short path
  const PASSES_REQUIRED = 3;    // roller or tamper passes before a segment counts as compacted
  const MAX_PASSES = 12;
  const STATES = ['routed', 'cleared', 'reserved', 'spreading', 'spread', 'compacted', 'open'];
  const WORK = ['natural', 'cleared', 'spread', 'compacted'];
  const SOURCE_KINDS = ['delivery', 'salvage'];
  const LOG_TYPES = ['create', 'survey', 'route', 'clear', 'reserve', 'spread', 'compact', 'open', 'rollback'];
  const ID = /^[A-Za-z0-9_-]+$/;

  const cp = (o) => JSON.parse(JSON.stringify(o));
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const isId = (s) => typeof s === 'string' && ID.test(s);
  const isInt = (n) => typeof n === 'number' && Number.isInteger(n);
  const isNat = (n) => isInt(n) && n >= 0;
  const isPos = (n) => isInt(n) && n > 0;
  const fail = (m) => { throw new Error(m); };
  const sameKeys = (o, keys) => !!o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).sort().join() === keys.slice().sort().join();

  function need(w, keys, label) {
    if (!w || typeof w !== 'object') fail(label + ': witness is missing');
    for (const k of keys) {
      if (!has(w, k)) fail(label + ': witness ' + k + ' is missing');
      if (w[k] !== true) fail(label + ': witness ' + k + ' is ' + (w[k] === false ? 'false' : 'unknown') + ', not true');
    }
  }
  function needPasses(w, label) {
    if (!w || typeof w !== 'object') fail(label + ': witness is missing');
    if (!has(w, 'compactionPasses')) fail(label + ': witness compactionPasses is missing');
    if (!isInt(w.compactionPasses) || w.compactionPasses > MAX_PASSES) fail(label + ': witness compactionPasses is unknown, not a whole number of passes up to ' + MAX_PASSES);
    if (w.compactionPasses < PASSES_REQUIRED) fail(label + ': only ' + w.compactionPasses + ' compaction passes seen, ' + PASSES_REQUIRED + ' are needed');
  }
  function needCause(c, label) { if (typeof c !== 'string' || !c.trim()) fail(label + ': a named cause is required'); }
  const args = (a, label) => { if (!a || typeof a !== 'object') fail(label + ': arguments missing'); needCause(a.cause, label); return a; };

  // the one rule set used by restore, audit and the constructor
  function validate(st) {
    if (!st || typeof st !== 'object' || st.version !== 1) fail('bad snapshot');
    if (!sameKeys(st, ['version', 'grid', 'sources', 'origin', 'paths', 'segments', 'log'])) fail('bad snapshot: unexpected or missing fields');
    try { T.validateGrid(st.grid); } catch (e) { fail('bad grid: ' + e.message); }
    const n = st.grid.w * st.grid.h;
    if (!Array.isArray(st.sources)) fail('bad sources');
    const src = new Map();
    let originSum = 0;
    st.sources.forEach((s) => {
      if (!sameKeys(s, ['id', 'kind', 'suitable', 'kg', 'stock']) || !isId(s.id) || src.has(s.id)) fail('bad or duplicate rubble source');
      if (SOURCE_KINDS.indexOf(s.kind) < 0) fail('source ' + s.id + ' has a bad kind');
      if (typeof s.suitable !== 'boolean') fail('source ' + s.id + ' has a bad suitable flag');
      if (!isPos(s.kg) || !isNat(s.stock) || s.stock > s.kg) fail('source ' + s.id + ' has bad rubble counts');
      src.set(s.id, { kg: s.kg, stock: s.stock, allotted: 0 });
      originSum += s.kg;
    });
    if (!isNat(st.origin)) fail('bad origin');
    if (st.origin !== originSum) fail('rubble origin is ' + st.origin + ' but the sources were given ' + originSum);
    if (!Array.isArray(st.paths) || !Array.isArray(st.segments)) fail('bad paths or segments');
    const pathById = new Map(), segById = new Map(), owner = new Map();
    st.segments.forEach((s) => {
      if (!sameKeys(s, ['id', 'path', 'index', 'state', 'cells', 'allot', 'passes', 'reason']) || !isId(s.id) || segById.has(s.id)) fail('bad or duplicate segment');
      segById.set(s.id, s);
    });
    st.paths.forEach((p) => {
      if (!sameKeys(p, ['id', 'from', 'to', 'state', 'segments']) || !isId(p.id) || pathById.has(p.id)) fail('bad or duplicate path');
      if (!isInt(p.from) || !isInt(p.to) || p.from < 0 || p.to < 0 || p.from >= n || p.to >= n) fail('path ' + p.id + ' has a cell outside the grid');
      if (p.state !== 'surveyed' && p.state !== 'routed') fail('path ' + p.id + ' has a bad state');
      if (!Array.isArray(p.segments)) fail('path ' + p.id + ' has bad segments');
      pathById.set(p.id, p);
      if (p.state === 'surveyed') { if (p.segments.length !== 0) fail('path ' + p.id + ' is only surveyed but has segments'); return; }
      if (p.segments.length === 0) fail('path ' + p.id + ' is routed but has no segments');
      let total = 0, prevLast = null, seqCells = [];
      p.segments.forEach((sid, k) => {
        const s = segById.get(sid);
        if (!s || s.path !== p.id || s.index !== k + 1 || s.id !== p.id + '-' + (k + 1)) fail('path ' + p.id + ' does not own its segment ' + sid);
        if (!Array.isArray(s.cells) || s.cells.length < 1 || s.cells.length > SEG_LEN) fail('segment ' + sid + ' has a bad cell count');
        if (k < p.segments.length - 1 && s.cells.length !== SEG_LEN) fail('segment ' + sid + ' is short but not last');
        total += s.cells.length;
        s.cells.forEach((c) => { if (!sameKeys(c, ['cell', 'work', 'rubble']) || !isInt(c.cell)) fail('segment ' + sid + ' has a bad cell record'); seqCells.push(c.cell); });
      });
      if (total > MAX_PATH_CELLS) fail('path ' + p.id + ' is longer than the short path limit');
      const chain = T.chainLegality(st.grid, seqCells);
      if (!chain.ok) fail('path ' + p.id + ' is not a legal chain: ' + chain.reason);
      if (seqCells[0] !== p.from || seqCells[seqCells.length - 1] !== p.to) fail('path ' + p.id + ' does not run from its start to its end');
      seqCells.forEach((c) => { if (owner.has(c)) fail('cell ' + c + ' belongs to two segments'); owner.set(c, p.id); });
    });
    if (segById.size !== st.segments.length) fail('duplicate segment');
    st.segments.forEach((s) => {
      const p = pathById.get(s.path);
      if (!p || p.segments.indexOf(s.id) < 0) fail('segment ' + s.id + ' has no path');
      const cnt = s.cells.length, need2 = cnt * RUBBLE_PER_CELL;
      const isB = s.state === 'blocked';
      if (!isB && STATES.indexOf(s.state) < 0) fail('segment ' + s.id + ' has a bad state');
      s.cells.forEach((c) => {
        if (WORK.indexOf(c.work) < 0) fail('segment ' + s.id + ' has a bad work state');
        if (!isNat(c.rubble)) fail('segment ' + s.id + ' has bad rubble');
      });
      if (!Array.isArray(s.allot)) fail('segment ' + s.id + ' has a bad allotment');
      const seenSrc = new Set();
      let allotSum = 0;
      s.allot.forEach((a) => {
        if (!sameKeys(a, ['source', 'kg']) || !src.has(a.source) || seenSrc.has(a.source) || !isPos(a.kg)) fail('segment ' + s.id + ' has a bad rubble allotment');
        seenSrc.add(a.source); allotSum += a.kg; src.get(a.source).allotted += a.kg;
      });
      const expectAll = (work, rub) => { s.cells.forEach((c) => { if (c.work !== work || c.rubble !== rub) fail('segment ' + s.id + ' is ' + s.state + ' but a cell shows ' + c.work + ' with ' + c.rubble + ' kg'); }); };
      const st2 = s.state;
      if (st2 === 'routed' || st2 === 'cleared' || isB) {
        expectAll(st2 === 'cleared' ? 'cleared' : 'natural', 0);
        if (allotSum !== 0) fail('segment ' + s.id + ' is ' + st2 + ' but holds reserved rubble');
      } else if (st2 === 'reserved') { expectAll('cleared', 0); if (allotSum !== need2) fail('segment ' + s.id + ' holds the wrong amount of reserved rubble');
      } else if (st2 === 'spreading') {
        let k = 0;
        s.cells.forEach((c) => {
          if (c.work === 'spread' && c.rubble === RUBBLE_PER_CELL) k++;
          else if (!(c.work === 'cleared' && c.rubble === 0)) fail('segment ' + s.id + ' is spreading but a cell shows ' + c.work + ' with ' + c.rubble + ' kg');
        });
        if (k < 1 || k >= cnt) fail('segment ' + s.id + ' is spreading but has ' + k + ' spread cells');
        if (allotSum !== need2) fail('segment ' + s.id + ' holds the wrong amount of reserved rubble');
      } else if (st2 === 'spread') { expectAll('spread', RUBBLE_PER_CELL); if (allotSum !== need2) fail('segment ' + s.id + ' holds the wrong amount of reserved rubble');
      } else { expectAll('compacted', RUBBLE_PER_CELL); if (allotSum !== need2) fail('segment ' + s.id + ' holds the wrong amount of reserved rubble'); }
      if (st2 === 'compacted' || st2 === 'open') { if (!isInt(s.passes) || s.passes < PASSES_REQUIRED || s.passes > MAX_PASSES) fail('segment ' + s.id + ' has a bad compaction pass count'); } else if (s.passes !== 0) fail('segment ' + s.id + ' has passes but is not compacted');
      if (isB) { if (typeof s.reason !== 'string' || !s.reason.trim()) fail('segment ' + s.id + ' is blocked without a reason'); } else if (s.reason !== null) fail('segment ' + s.id + ' has a reason but is not blocked');
    });
    src.forEach((v, id) => { if (v.kg !== v.stock + v.allotted) fail('rubble from ' + id + ' does not add up: ' + v.kg + ' given, ' + v.stock + ' in stock and ' + v.allotted + ' reserved'); });
    if (!Array.isArray(st.log)) fail('bad log');
    st.log.forEach((e, i) => { if (!e || typeof e !== 'object' || e.n !== i + 1 || LOG_TYPES.indexOf(e.type) < 0 || typeof e.cause !== 'string' || !e.cause.trim()) fail('bad log at ' + (i + 1)); });
  }

  function build(st) {
    validate(st);
    const grid = cp(st.grid), W = grid.w, N = grid.w * grid.h;
    const sources = new Map(st.sources.map((s) => [s.id, cp(s)]));
    const paths = new Map(st.paths.map((p) => [p.id, cp(p)]));
    const segs = new Map(st.segments.map((s) => [s.id, cp(s)]));
    const logArr = st.log.map(cp);
    const origin = st.origin;
    const owner = new Map();
    segs.forEach((s) => s.cells.forEach((c) => owner.set(c.cell, s.id)));
    const note = (type, cause, f) => { logArr.push(Object.assign({ n: logArr.length + 1, type, cause }, f)); };
    const cellOk = (i) => isInt(i) && i >= 0 && i < N;
    const needOf = (s) => s.cells.length * RUBBLE_PER_CELL;
    const sortNum = (a) => a.slice().sort((x, y) => x - y);

    function getPath(id, label) { if (!isId(id) || !paths.has(id)) fail(label + ': there is no path named ' + id); return paths.get(id); }
    function getSeg(id, label) { if (!isId(id) || !segs.has(id)) fail(label + ': there is no segment named ' + id); return segs.get(id); }
    function gate(s, allowed, label) {
      if (s.state === 'blocked') fail(label + ': segment ' + s.id + ' is blocked and stays blocked');
      if (allowed.indexOf(s.state) >= 0) return;
      if (STATES.indexOf(s.state) > STATES.indexOf(allowed[allowed.length - 1])) fail(label + ': segment ' + s.id + ' is already ' + s.state);
      fail(label + ': segment ' + s.id + ' is ' + s.state + ', it must be ' + allowed[0] + ' first');
    }
    const finished = () => sortNum(Array.from(segs.values()).filter((s) => s.state === 'open').reduce((a, s) => a.concat(s.cells.map((c) => c.cell)), []));

    function survey(a) {
      args(a, 'survey');
      need(a.witness, ['surveyorAtSite'], 'survey');
      if (!isId(a.path)) fail('survey: a path needs a plain name');
      if (paths.has(a.path)) fail('survey: path ' + a.path + ' is already surveyed');
      for (const [name, c] of [['from', a.from], ['to', a.to]]) {
        if (!cellOk(c)) fail('survey: ' + name + ' cell ' + c + ' is outside the grid');
        if (owner.has(c)) fail('survey: cell ' + c + ' already belongs to segment ' + owner.get(c));
      }
      paths.set(a.path, { id: a.path, from: a.from, to: a.to, state: 'surveyed', segments: [] });
      note('survey', a.cause, { path: a.path, from: a.from, to: a.to });
      return { ok: true, path: a.path };
    }

    function legalRoute(a) {
      args(a, 'legalRoute');
      const p = getPath(a.path, 'legalRoute');
      if (p.state !== 'surveyed') fail('legalRoute: path ' + p.id + ' is already routed');
      if (a.avoid !== undefined && (!Array.isArray(a.avoid) || a.avoid.some((c) => !cellOk(c)))) fail('legalRoute: avoid must be a list of cells on the grid');
      const keep = new Set(owner.keys()); (a.avoid || []).forEach((c) => keep.add(c));   // the caller may also rule cells out (a drone map keeps the route off the fog)
      const r = R.planRoute(grid, p.from, p.to, { avoid: sortNum(Array.from(keep)) });
      if (!r.ok) fail('legalRoute: ' + r.reason);
      if (r.cells.length > MAX_PATH_CELLS) fail('legalRoute: the legal route is ' + r.cells.length + ' cells, longer than the short path limit of ' + MAX_PATH_CELLS);
      const ids = [];
      for (let k = 0; k * SEG_LEN < r.cells.length; k++) {
        const id = p.id + '-' + (k + 1);
        segs.set(id, { id, path: p.id, index: k + 1, state: 'routed', cells: r.cells.slice(k * SEG_LEN, (k + 1) * SEG_LEN).map((c) => ({ cell: c, work: 'natural', rubble: 0 })), allot: [], passes: 0, reason: null });
        ids.push(id);
      }
      ids.forEach((id) => segs.get(id).cells.forEach((c) => owner.set(c.cell, id)));
      p.state = 'routed'; p.segments = ids;
      note('route', a.cause, { path: p.id, segments: ids.slice(), cells: r.cells.slice() });
      return { ok: true, path: p.id, segments: ids.slice(), cells: r.cells.slice(), cost: r.cost };
    }

    function clear(a) {
      args(a, 'clear');
      const s = getSeg(a.segment, 'clear');
      need(a.witness, ['toolAtSegment', 'routeClear'], 'clear');
      gate(s, ['routed'], 'clear');
      s.state = 'cleared'; s.cells.forEach((c) => { c.work = 'cleared'; });
      note('clear', a.cause, { segment: s.id });
      return { ok: true, segment: s.id };
    }

    function reserve(a) {
      args(a, 'reserve');
      const s = getSeg(a.segment, 'reserve');
      need(a.witness, ['rubbleAtSite'], 'reserve');
      gate(s, ['cleared'], 'reserve');
      if (!Array.isArray(a.from) || a.from.length === 0) fail('reserve: say which sources the rubble comes from');
      const seen = new Set();
      let sum = 0;
      for (const f of a.from) {
        if (!sameKeys(f, ['source', 'kg'])) fail('reserve: each entry needs exactly a source and kg');
        const src = sources.get(f.source);
        if (!isId(f.source) || !src) fail('reserve: there is no rubble source named ' + f.source);
        if (seen.has(f.source)) fail('reserve: source ' + f.source + ' is listed twice');
        seen.add(f.source);
        if (!isPos(f.kg)) fail('reserve: kg from ' + f.source + ' must be a positive whole number');
        if (!src.suitable) fail('reserve: rubble from ' + f.source + ' is not suitable');
        if (f.kg > src.stock) fail('reserve: source ' + f.source + ' has only ' + src.stock + ' kg left, not ' + f.kg);
        sum += f.kg;
      }
      if (sum !== needOf(s)) fail('reserve: the segment needs exactly ' + needOf(s) + ' kg of rubble, not ' + sum);
      for (const f of a.from) sources.get(f.source).stock -= f.kg;
      s.allot = a.from.map((f) => ({ source: f.source, kg: f.kg }));
      s.state = 'reserved';
      note('reserve', a.cause, { segment: s.id, from: s.allot.map(cp) });
      return { ok: true, segment: s.id, reserved: sum };
    }

    function spread(a) {
      args(a, 'spread');
      const s = getSeg(a.segment, 'spread');
      need(a.witness, ['toolAtSegment', 'routeClear'], 'spread');
      gate(s, ['reserved', 'spreading'], 'spread');
      const c = s.cells.find((x) => x.cell === a.cell);
      if (!c) fail('spread: cell ' + a.cell + ' is not in segment ' + s.id);
      if (c.rubble > 0) fail('spread: cell ' + a.cell + ' already has its rubble');
      c.rubble = RUBBLE_PER_CELL; c.work = 'spread';
      s.state = s.cells.every((x) => x.rubble > 0) ? 'spread' : 'spreading';
      note('spread', a.cause, { segment: s.id, cell: c.cell, kg: RUBBLE_PER_CELL });
      return { ok: true, segment: s.id, cell: c.cell, kg: RUBBLE_PER_CELL, state: s.state };
    }

    function compact(a) {
      args(a, 'compact');
      const s = getSeg(a.segment, 'compact');
      need(a.witness, ['toolAtSegment'], 'compact');
      needPasses(a.witness, 'compact');
      gate(s, ['spread'], 'compact');
      s.cells.forEach((c) => { c.work = 'compacted'; });
      s.passes = a.witness.compactionPasses; s.state = 'compacted';
      note('compact', a.cause, { segment: s.id, passes: s.passes });
      return { ok: true, segment: s.id, passes: s.passes };
    }

    function open(a) {
      args(a, 'open');
      const s = getSeg(a.segment, 'open');
      need(a.witness, ['routeClear'], 'open');
      gate(s, ['compacted'], 'open');
      s.state = 'open';
      note('open', a.cause, { segment: s.id });
      return { ok: true, segment: s.id };
    }

    function rollback(a) {
      args(a, 'rollback');
      const s = getSeg(a.segment, 'rollback');
      need(a.witness, ['rubbleGatheredBack'], 'rollback');
      if (s.state === 'open') fail('rollback: segment ' + s.id + ' is open and finished, it is not rolled back');
      gate(s, ['routed', 'cleared', 'reserved', 'spreading', 'spread', 'compacted'], 'rollback');
      const returned = s.allot.map(cp);
      for (const r of s.allot) sources.get(r.source).stock += r.kg;
      s.allot = []; s.passes = 0; s.state = 'blocked'; s.reason = a.cause;
      s.cells.forEach((c) => { c.work = 'natural'; c.rubble = 0; });
      note('rollback', a.cause, { segment: s.id, returned });
      return { ok: true, segment: s.id, returned };
    }

    const segCopy = (s) => cp(s);
    function snapshot() {
      return cp({
        version: 1, grid, sources: Array.from(sources.values()), origin, paths: Array.from(paths.values()),
        segments: Array.from(segs.values()), log: logArr
      });
    }
    function rubble() {
      let stock = 0, reserved = 0, onGround = 0;
      sources.forEach((s) => { stock += s.stock; });
      segs.forEach((s) => {
        let a = 0, g = 0;
        s.allot.forEach((x) => { a += x.kg; });
        s.cells.forEach((c) => { g += c.rubble; });
        reserved += a - g; onGround += g;
      });
      return { origin, stock, reserved, onGround, total: stock + reserved + onGround };
    }
    function cellView(i) {
      if (!cellOk(i)) fail('cell: ' + i + ' is outside the grid');
      const sid = owner.get(i) || null;
      const view = { cell: i, terrain: cp(grid.cells[i]), segment: sid, work: 'none', rubble: 0, finished: false };
      if (sid) {
        const s = segs.get(sid), c = s.cells.find((x) => x.cell === i);
        view.work = c.work; view.rubble = c.rubble; view.finished = s.state === 'open';
      }
      return view;
    }
    const api = {
      survey, legalRoute, clear, reserve, spread, compact, open, rollback,
      path: (id) => (paths.has(id) ? cp(paths.get(id)) : null),
      paths: () => Array.from(paths.values()).map(cp),
      segment: (id) => (segs.has(id) ? segCopy(segs.get(id)) : null),
      segments: () => Array.from(segs.values()).map(segCopy),
      sources: () => Array.from(sources.values()).map(cp),
      rubble, cell: cellView, finishedCells: finished,
      travelRoute: (from, to) => R.planRoute(grid, from, to, { finished: finished() }),
      travelCost: (cells) => R.routeCost(grid, cells, { finished: finished() }),
      log: () => logArr.map(cp), snapshot, size: () => ({ w: W, h: grid.h })
    };
    return api;
  }

  // a new ledger. grid: { w, h, cells }. sources: [{ id, kind: 'delivery' | 'salvage', kg, suitable }]
  function createPaths(a) {
    args(a, 'createPaths');
    let grid;
    try { grid = T.makeGrid(a.grid); } catch (e) { fail('createPaths: ' + e.message); }
    if (!Array.isArray(a.sources)) fail('createPaths: sources must be a list');
    const seen = new Set();
    const sources = a.sources.map((s) => {
      if (!sameKeys(s, ['id', 'kind', 'kg', 'suitable'])) fail('createPaths: each source needs exactly id, kind, kg and suitable');
      if (!isId(s.id) || seen.has(s.id)) fail('createPaths: bad or duplicate source id');
      seen.add(s.id);
      if (SOURCE_KINDS.indexOf(s.kind) < 0) fail('createPaths: source ' + s.id + ' must be a delivery or a salvage heap');
      if (!isPos(s.kg)) fail('createPaths: source ' + s.id + ' needs a positive whole number of kg');
      if (typeof s.suitable !== 'boolean') fail('createPaths: source ' + s.id + ' needs suitable true or false');
      return { id: s.id, kind: s.kind, suitable: s.suitable, kg: s.kg, stock: s.kg };
    });
    const st = {
      version: 1, grid, sources, origin: sources.reduce((t, s) => t + s.kg, 0), paths: [], segments: [],
      log: [{ n: 1, type: 'create', cause: a.cause, w: grid.w, h: grid.h }]
    };
    return build(st);
  }
  function restorePaths(snap) {
    if (!snap || typeof snap !== 'object' || snap.version !== 1) fail('bad snapshot');
    return build(cp(snap));
  }
  function audit(ledger) { validate(cp(ledger.snapshot())); return true; }
  function rubbleTotals(ledger) { return ledger.rubble(); }

  const api = {
    createPaths, restorePaths, audit, rubbleTotals,
    RUBBLE_PER_CELL, SEG_LEN, MAX_PATH_CELLS, PASSES_REQUIRED, MAX_PASSES, STATES, SOURCE_KINDS
  };
  if (typeof module !== 'undefined') module.exports = api; else { window.Paths = window.Paths || {}; window.Paths.paths = api; }
})();
