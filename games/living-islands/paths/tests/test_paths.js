// Locked test for PART 3 (paths.js): the path-making job ledger. Do not edit to make a broken version pass.
// Loads only terrain.js, route.js and paths.js. Pure: no files, no network, no timers, no built-in random
// (a seeded generator lives inside this file).
const T = require('../terrain.js');
const R = require('../route.js');
const P = require('../paths.js');
process.on('uncaughtException', (e) => { console.error('FAIL: the test crashed: ' + (e && e.message)); process.exit(1); });
function check(ok, why) { if (!ok) { console.error('FAIL: ' + why); process.exit(1); } }
const J = (o) => JSON.stringify(o);
let groups = 0;
function pass(msg) { groups++; console.log('PASS: ' + msg); }
const cp = (o) => JSON.parse(JSON.stringify(o));

check(P && ['createPaths', 'restorePaths', 'audit', 'rubbleTotals'].every((k) => typeof P[k] === 'function'), 'createPaths, restorePaths, audit and rubbleTotals must be exported');
check(P.RUBBLE_PER_CELL === 40 && P.SEG_LEN === 4 && P.MAX_PATH_CELLS === 12 && P.PASSES_REQUIRED === 3 && P.MAX_PASSES === 12, 'RUBBLE_PER_CELL must be 40, SEG_LEN 4, MAX_PATH_CELLS 12, PASSES_REQUIRED 3 and MAX_PASSES 12');

// ---------- witnesses (frozen: the ledger must never write to a witness it is given) ----------
const WS = {
  survey: { surveyorAtSite: true },
  clear: { toolAtSegment: true, routeClear: true },
  reserve: { rubbleAtSite: true },
  spread: { toolAtSegment: true, routeClear: true },
  compact: { toolAtSegment: true, compactionPasses: 3 },
  open: { routeClear: true },
  rollback: { rubbleGatheredBack: true }
};
Object.values(WS).forEach(Object.freeze); Object.freeze(WS);
const WKEYS = { survey: ['surveyorAtSite'], clear: ['toolAtSegment', 'routeClear'], reserve: ['rubbleAtSite'], spread: ['toolAtSegment', 'routeClear'], compact: ['toolAtSegment'], open: ['routeClear'], rollback: ['rubbleGatheredBack'] };

// ---------- fixture: 6 x 4 ground ----------
//   0  1  2  3  4  5          7 protected dune, 9 wetland, 15 too steep, 8 sand, 10 shingle, 2 bare
//   6  7  8  9 10 11
//  12 13 14 15 16 17
//  18 19 20 21 22 23
const g = (slope, surface) => ({ slope, wetness: 0, protectedHabitat: false, surface });
function ground(tweak) {
  const cells = [];
  for (let i = 0; i < 24; i++) cells.push(g(0, 'grass'));
  cells[7] = { slope: 0, wetness: 0, protectedHabitat: true, surface: 'grass' };
  cells[9] = { slope: 0, wetness: 2, protectedHabitat: false, surface: 'grass' };
  cells[15] = g(30, 'bare');
  cells[8] = g(0, 'sand'); cells[10] = g(5, 'shingle'); cells[2] = g(0, 'bare'); cells[13] = g(10, 'grass');
  if (tweak) tweak(cells);
  return { w: 6, h: 4, cells };
}
const SOURCES = [{ id: 'd1', kind: 'delivery', kg: 400, suitable: true }, { id: 's1', kind: 'salvage', kg: 200, suitable: true }, { id: 'junk', kind: 'salvage', kg: 100, suitable: false }];
const ORIGIN = 700;
function mk(o) {
  o = o || {};
  return P.createPaths({ grid: o.grid || ground(), sources: o.sources || SOURCES, cause: 'test ledger' });
}
const NONE = { none: true };   // pass as the witness to send no witness at all
function call(L, op, a, w) {
  const x = Object.assign({ cause: 'test ' + op }, a || {});
  if (WKEYS[op] && w !== NONE) x.witness = w === undefined ? WS[op] : w;
  return L[op](x);
}
function snapOf(L) { return J(L.snapshot()); }
function sumNeed(L, id) { return L.segment(id).cells.length * 40; }
function refuse(L, op, a, w, why) {
  const before = snapOf(L), n = L.log().length;
  let err = null;
  try { call(L, op, a, w); } catch (e) { err = e; }
  check(err !== null, 'must refuse: ' + why);
  check(err instanceof Error && err.name === 'Error' && typeof err.message === 'string' && err.message.length > 6, 'the refusal must be a plain Error with a plain reason (' + why + '), got ' + (err && err.name) + ': ' + (err && err.message));
  check(snapOf(L) === before, 'a refused call must change nothing (' + why + ')');
  check(L.log().length === n, 'a refused call must write nothing in the log (' + why + ')');
  return err.message;
}
function inv(L, label) {
  P.audit(L);
  const r = L.rubble();
  check(r.origin === ORIGIN || L.sources().reduce((t, s) => t + s.kg, 0) === r.origin, label + ': the origin must be the sum of what the sources were given');
  check(r.stock + r.reserved + r.onGround === r.total && r.total === r.origin, label + ': rubble in stock, reserved and on the ground must add up to the origin (' + J(r) + ')');
  check(r.stock >= 0 && r.reserved >= 0 && r.onGround >= 0, label + ': no rubble count may go negative');
  const lg = L.log();
  check(lg.every((e, i) => e.n === i + 1 && typeof e.cause === 'string' && e.cause.trim() && typeof e.type === 'string'), label + ': the log must be numbered 1, 2, 3 with no gaps and every entry needs a cause');
}
function ok(L, op, a, w, label) {
  const n = L.log().length;
  const r = call(L, op, a, w);
  check(L.log().length === n + 1, (label || op) + ': one successful call must add exactly one log entry');
  inv(L, label || op);
  return r;
}
// bring a routed segment to a state
const STATE_ORDER = ['routed', 'cleared', 'reserved', 'spreading', 'spread', 'compacted', 'open', 'blocked'];
function advance(L, seg, state, src) {
  src = src || 'd1';
  const s = () => L.segment(seg);
  const idx = STATE_ORDER.indexOf(state);
  if (idx >= 1) ok(L, 'clear', { segment: seg }, undefined, 'advance clear');
  if (idx >= 2) ok(L, 'reserve', { segment: seg, from: [{ source: src, kg: s().cells.length * 40 }] }, undefined, 'advance reserve');
  if (state === 'spreading') ok(L, 'spread', { segment: seg, cell: s().cells[0].cell }, undefined, 'advance spread');
  if (idx >= 4 && state !== 'blocked') for (const c of s().cells) ok(L, 'spread', { segment: seg, cell: c.cell }, undefined, 'advance spread');
  if (idx >= 5 && state !== 'blocked') ok(L, 'compact', { segment: seg }, undefined, 'advance compact');
  if (idx >= 6 && state !== 'blocked') ok(L, 'open', { segment: seg }, undefined, 'advance open');
  if (state === 'blocked') ok(L, 'rollback', { segment: seg, cause: 'work stopped, gather the rubble' }, undefined, 'advance rollback');
  check(s().state === state, 'the fixture must reach state ' + state + ', is ' + s().state);
}
// a ledger with path A (0 to 5 along the top) surveyed and routed: segments A-1 (0..3) and A-2 (4, 5)
function withA() {
  const L = mk();
  ok(L, 'survey', { path: 'A', from: 0, to: 5 });
  ok(L, 'legalRoute', { path: 'A' });
  return L;
}

// ===================================================================== creation
{
  const L = mk();
  check(L.log().length === 1 && L.log()[0].n === 1 && L.log()[0].type === 'create' && L.log()[0].cause === 'test ledger', 'a new ledger must have one log entry: #1 create with its cause');
  check(J(L.rubble()) === J({ origin: 700, stock: 700, reserved: 0, onGround: 0, total: 700 }), 'a new ledger must hold all its rubble in stock, got ' + J(L.rubble()));
  check(J(L.sources()) === J([{ id: 'd1', kind: 'delivery', suitable: true, kg: 400, stock: 400 }, { id: 's1', kind: 'salvage', suitable: true, kg: 200, stock: 200 }, { id: 'junk', kind: 'salvage', suitable: false, kg: 100, stock: 100 }]), 'sources must be listed in the order given, with their stock');
  check(L.paths().length === 0 && L.segments().length === 0 && L.finishedCells().length === 0 && J(L.size()) === J({ w: 6, h: 4 }), 'a new ledger has no paths, no segments and nothing finished');
  const bad = [
    ['no arguments', undefined], ['no cause', { grid: ground(), sources: SOURCES }], ['a blank cause', { grid: ground(), sources: SOURCES, cause: '  ' }], ['a number cause', { grid: ground(), sources: SOURCES, cause: 7 }],
    ['no grid', { sources: SOURCES, cause: 'x' }], ['a 17 wide grid', { grid: { w: 17, h: 1, cells: ground().cells.concat(ground().cells).slice(0, 17) }, sources: SOURCES, cause: 'x' }],
    ['a bad cell', { grid: Object.assign(ground(), { cells: ground().cells.map((c, i) => (i === 3 ? { slope: 1 } : c)) }), sources: SOURCES, cause: 'x' }],
    ['sources not a list', { grid: ground(), sources: {}, cause: 'x' }],
    ['a duplicate source', { grid: ground(), sources: [SOURCES[0], SOURCES[0]], cause: 'x' }],
    ['a bad source kind', { grid: ground(), sources: [{ id: 'q', kind: 'quarry', kg: 5, suitable: true }], cause: 'x' }],
    ['a zero source', { grid: ground(), sources: [{ id: 'q', kind: 'delivery', kg: 0, suitable: true }], cause: 'x' }],
    ['a negative source', { grid: ground(), sources: [{ id: 'q', kind: 'delivery', kg: -5, suitable: true }], cause: 'x' }],
    ['a fractional source', { grid: ground(), sources: [{ id: 'q', kind: 'delivery', kg: 1.5, suitable: true }], cause: 'x' }],
    ['a text source amount', { grid: ground(), sources: [{ id: 'q', kind: 'delivery', kg: '5', suitable: true }], cause: 'x' }],
    ['a source without suitable', { grid: ground(), sources: [{ id: 'q', kind: 'delivery', kg: 5 }], cause: 'x' }],
    ['a source with a text suitable', { grid: ground(), sources: [{ id: 'q', kind: 'delivery', kg: 5, suitable: 'yes' }], cause: 'x' }],
    ['a source with an extra field', { grid: ground(), sources: [{ id: 'q', kind: 'delivery', kg: 5, suitable: true, stock: 99 }], cause: 'x' }],
    ['a source with a bad id', { grid: ground(), sources: [{ id: 'a b', kind: 'delivery', kg: 5, suitable: true }], cause: 'x' }]
  ];
  for (const [name, a] of bad) {
    let e = null; try { P.createPaths(a); } catch (x) { e = x; }
    check(e instanceof Error && e.name === 'Error' && e.message.length > 6, 'createPaths must refuse with a plain reason: ' + name + (e ? '' : ' (it did not refuse)'));
  }
  const src = ground(); const sources = cp(SOURCES);
  const L2 = P.createPaths({ grid: src, sources, cause: 'copy check' });
  src.cells[0].slope = 90; sources[0].kg = 1;
  check(L2.rubble().origin === 700 && J(L2.snapshot().grid.cells[0]) === J(g(0, 'grass')), 'the ledger must keep its own copy of the grid and the sources it was given');
  check(P.createPaths({ grid: ground(), sources: [], cause: 'no rubble at all' }).rubble().origin === 0, 'a ledger may start with no rubble sources at all');
  pass('createPaths: validated grid and sources, all rubble in stock, log #1 create, copies of its inputs');
}


// ===================================================================== survey and legal route
{
  const L = mk();
  const r = ok(L, 'survey', { path: 'A', from: 0, to: 5 });
  check(r.ok === true && r.path === 'A' && J(L.path('A')) === J({ id: 'A', from: 0, to: 5, state: 'surveyed', segments: [] }), 'a survey must record the path as surveyed with no segments');
  check(L.log()[1].type === 'survey' && L.log()[1].path === 'A' && L.log()[1].from === 0 && L.log()[1].to === 5, 'the survey must be logged as #2 survey with the path and its ends');
  check(L.segments().length === 0 && L.path('nope') === null && L.segment('nope') === null, 'a survey alone makes no segments, and unknown names give null');
  refuse(L, 'survey', { path: 'A', from: 6, to: 11 }, undefined, 'surveying a path name that is taken');
  refuse(L, 'survey', { path: 'A', from: 0, to: 5 }, undefined, 'repeating a survey exactly');
  for (const p of ['', 'a b', 5, undefined, null, 'x/y']) refuse(L, 'survey', { path: p, from: 6, to: 11 }, undefined, 'a path name of ' + J(p));
  for (const c of [24, -1, 1.5, '0', undefined, null, NaN]) { refuse(L, 'survey', { path: 'Z', from: c, to: 11 }, undefined, 'a start of ' + J(c)); refuse(L, 'survey', { path: 'Z', from: 6, to: c }, undefined, 'an end of ' + J(c)); }
  refuse(L, 'legalRoute', { path: 'nope' }, null, 'routing a path nobody surveyed');
  refuse(L, 'legalRoute', { path: undefined }, null, 'routing no path');

  const rr = ok(L, 'legalRoute', { path: 'A' }, null);
  check(rr.ok && J(rr.cells) === J([0, 1, 2, 3, 4, 5]) && J(rr.segments) === J(['A-1', 'A-2']) && rr.cost === 19, 'route A must run straight along the top: cells 0..5, segments A-1 and A-2, cost 19, got ' + J(rr));
  check(J(L.path('A')) === J({ id: 'A', from: 0, to: 5, state: 'routed', segments: ['A-1', 'A-2'] }), 'a routed path lists its segments');
  check(J(L.segment('A-1')) === J({ id: 'A-1', path: 'A', index: 1, state: 'routed', cells: [0, 1, 2, 3].map((c) => ({ cell: c, work: 'natural', rubble: 0 })), allot: [], passes: 0, reason: null }), 'segment A-1 must be a routed segment of cells 0 to 3, untouched ground, no rubble');
  check(J(L.segment('A-2').cells.map((c) => c.cell)) === J([4, 5]) && L.segment('A-2').index === 2, 'segment A-2 must be cells 4 and 5');
  const lg = L.log()[2];
  check(lg.type === 'route' && lg.path === 'A' && J(lg.segments) === J(['A-1', 'A-2']) && J(lg.cells) === J([0, 1, 2, 3, 4, 5]), 'the route must be logged as #3 route with the path, segments and cells');
  check(/already routed/.test(refuse(L, 'legalRoute', { path: 'A' }, null, 'routing the same path twice')), 'routing a routed path must say it is already routed');
  check(J(L.cell(2)) === J({ cell: 2, terrain: g(0, 'bare'), segment: 'A-1', work: 'natural', rubble: 0, finished: false }) && J(L.cell(20)) === J({ cell: 20, terrain: g(0, 'grass'), segment: null, work: 'none', rubble: 0, finished: false }), 'cell views must show the terrain, the owning segment, the work state and the rubble');
  refuse(L, 'survey', { path: 'D', from: 1, to: 11 }, undefined, 'a survey that starts on a cell a segment owns');
  refuse(L, 'survey', { path: 'D', from: 11, to: 4 }, undefined, 'a survey that ends on a cell a segment owns');

  // path B along row 2 must go round the steep cell 15, and stays off path A's cells
  ok(L, 'survey', { path: 'B', from: 12, to: 17 });
  const rb = ok(L, 'legalRoute', { path: 'B' }, null);
  const ownedA = [0, 1, 2, 3, 4, 5];
  const want = R.planRoute(L.snapshot().grid, 12, 17, { avoid: ownedA });
  check(rb.ok && J(rb.cells) === J(want.cells) && rb.cost === want.cost, 'the route must be the cheapest legal route that avoids cells other segments own (the planner\'s answer), got ' + J(rb.cells));
  check(rb.cells.length >= 7 && rb.cells.indexOf(15) < 0 && rb.cells.indexOf(7) < 0 && rb.cells.indexOf(9) < 0, 'the route must go round the steep cell 15 and never cross 7 (dune), 9 (wetland) or 15 (steep)');
  check(T.chainLegality(L.snapshot().grid, rb.cells).ok && rb.cells[0] === 12 && rb.cells[rb.cells.length - 1] === 17, 'the route must be a legal chain from the start to the end');
  check(rb.segments.length === 2 && L.segment('B-1').cells.length === 4 && L.segment('B-2').cells.length === rb.cells.length - 4, 'a route of ' + rb.cells.length + ' cells must split into 4 and the rest');
  const joined = L.segment('B-1').cells.concat(L.segment('B-2').cells).map((c) => c.cell);
  check(J(joined) === J(rb.cells), 'the segments must hold the route cells in order, with no cell dropped or doubled');
  check(T.areNeighbours(L.snapshot().grid, L.segment('B-1').cells[3].cell, L.segment('B-2').cells[0].cell), 'one segment must end next to where the next begins');

  // a path boxed in by other segments cannot be routed, and a refusal changes nothing
  ok(L, 'survey', { path: 'C', from: 6, to: 11 });
  const msg = refuse(L, 'legalRoute', { path: 'C' }, null, 'a route with no way through');
  check(/no legal route/.test(msg), 'the reason must say there is no legal route, got "' + msg + '"');
  check(L.path('C').state === 'surveyed', 'a path that could not be routed stays surveyed');

  // bad ends are found at the legal route step, with the plain reason
  const E = mk();
  ok(E, 'survey', { path: 'P', from: 7, to: 11 }); check(/protected habitat/.test(refuse(E, 'legalRoute', { path: 'P' }, null, 'a start on the protected dune')), 'the reason must name the protected habitat');
  ok(E, 'survey', { path: 'W', from: 6, to: 9 }); check(/wetland/.test(refuse(E, 'legalRoute', { path: 'W' }, null, 'an end in the wetland')), 'the reason must name the wetland');
  ok(E, 'survey', { path: 'S', from: 14, to: 15 }); check(/too steep/.test(refuse(E, 'legalRoute', { path: 'S' }, null, 'an end on the steep cell')), 'the reason must name the steep ground');
  check(E.segments().length === 0, 'refused routes must leave no segments behind');

  // a wall of protected dune across the whole width
  const wall = mk({ grid: ground((c) => { for (const i of [3, 9, 15, 21]) c[i] = { slope: 0, wetness: 0, protectedHabitat: true, surface: 'grass' }; }) });
  ok(wall, 'survey', { path: 'A', from: 0, to: 5 });
  check(/no legal route from 0 to 5/.test(refuse(wall, 'legalRoute', { path: 'A' }, null, 'a wall of protected habitat across the island')), 'the reason must read "no legal route from 0 to 5"');
  // the same wall made of wetland or steep ground
  const wet = mk({ grid: ground((c) => { for (const i of [3, 9, 15, 21]) c[i] = { slope: 0, wetness: 3, protectedHabitat: false, surface: 'grass' }; }) });
  ok(wet, 'survey', { path: 'A', from: 0, to: 5 }); refuse(wet, 'legalRoute', { path: 'A' }, null, 'a wall of wetland');
  const steep = mk({ grid: ground((c) => { for (const i of [3, 9, 15, 21]) c[i] = g(40, 'grass'); }) });
  ok(steep, 'survey', { path: 'A', from: 0, to: 5 }); refuse(steep, 'legalRoute', { path: 'A' }, null, 'a wall of steep ground');

  // lengths: one short path of up to 12 cells, in segments of up to 4
  const row = (n) => mk({ grid: { w: 16, h: 1, cells: Array.from({ length: 16 }, () => g(0, 'grass')) } });
  for (const [to, sizes] of [[0, [1]], [3, [4]], [4, [4, 1]], [7, [4, 4]], [9, [4, 4, 2]], [11, [4, 4, 4]]]) {
    const Lr = row(); ok(Lr, 'survey', { path: 'R', from: 0, to });
    const x = ok(Lr, 'legalRoute', { path: 'R' }, null);
    check(J(Lr.segments().map((s) => s.cells.length)) === J(sizes) && x.cells.length === to + 1, 'a route of ' + (to + 1) + ' cells must split into segments of ' + J(sizes) + ', got ' + J(Lr.segments().map((s) => s.cells.length)));
    check(Lr.segments().every((s, i) => s.id === 'R-' + (i + 1) && s.index === i + 1 && s.path === 'R'), 'segments must be named after their path and numbered from 1');
  }
  const Ll = row(); ok(Ll, 'survey', { path: 'R', from: 0, to: 12 });
  check(/short/.test(refuse(Ll, 'legalRoute', { path: 'R' }, null, 'a route of 13 cells')), 'a route longer than 12 cells must be refused as longer than the short path limit');
  ok(Ll, 'survey', { path: 'Q', from: 15, to: 0 });
  refuse(Ll, 'legalRoute', { path: 'Q' }, null, 'a route of 16 cells');
  check(Ll.segments().length === 0, 'a too-long route must leave no segments');
  pass('survey and legal route: reroutes round protected, wet and steep ground, refuses with a plain reason, splits into segments of four, one short path');
}

// ===================================================================== the job order, every operation in every state
{
  const OPS = {
    clear: (s) => ({ segment: s }), reserve: (s, L) => ({ segment: s, from: [{ source: 'd1', kg: L.segment(s).cells.length * 40 }] }),
    spread: (s, L) => { const c = L.segment(s).cells.find((x) => x.rubble === 0) || L.segment(s).cells[0]; return { segment: s, cell: c.cell }; },
    compact: (s) => ({ segment: s }), open: (s) => ({ segment: s }), rollback: (s) => ({ segment: s })
  };
  const ALLOWED = { clear: ['routed'], reserve: ['cleared'], spread: ['reserved', 'spreading'], compact: ['spread'], open: ['compacted'], rollback: ['routed', 'cleared', 'reserved', 'spreading', 'spread', 'compacted'] };
  const NEXT = { clear: 'cleared', reserve: 'reserved', compact: 'compacted', open: 'open', rollback: 'blocked' };
  let tried = 0, refused = 0, allowed = 0;
  for (const state of STATE_ORDER) {
    const base = withA();
    advance(base, 'A-1', state);
    const snap = base.snapshot();
    for (const op of Object.keys(OPS)) {
      const L = P.restorePaths(cp(snap));
      tried++;
      if (ALLOWED[op].indexOf(state) >= 0) {
        allowed++;
        const r = ok(L, op, OPS[op]('A-1', L), undefined, op + ' in ' + state);
        check(r.ok === true && r.segment === 'A-1', op + ' in state ' + state + ' must work');
        const now = L.segment('A-1').state;
        if (op === 'spread') check(now === (L.segment('A-1').cells.every((c) => c.rubble > 0) ? 'spread' : 'spreading'), 'spread must give spreading until the last cell, then spread');
        else check(now === NEXT[op], op + ' in state ' + state + ' must lead to ' + NEXT[op] + ', got ' + now);
      } else {
        refused++;
        const m = refuse(L, op, OPS[op]('A-1', L), undefined, op + ' while the segment is ' + state);
        if (state === 'blocked') check(/blocked/.test(m) && /stays blocked/.test(m), 'a blocked segment must say it is blocked and stays blocked, got "' + m + '"');
        else if (STATE_ORDER.indexOf(state) > STATE_ORDER.indexOf(ALLOWED[op][ALLOWED[op].length - 1])) check(op === 'rollback' ? /open and finished/.test(m) : new RegExp('segment A-1 is already ' + state).test(m), op + ' on a segment that is ' + state + ' must say it is already ' + state + ', got "' + m + '"');
        else check(/first/.test(m), op + ' on a segment that is ' + state + ' must say what has to come first, got "' + m + '"');
      }
    }
  }
  check(tried === 48 && allowed === 12 && refused === 36, 'the order matrix must try every operation in every state (' + tried + ', ' + allowed + ', ' + refused + ')');
  // no skipping: the whole job order in one go works, and each step needs the one before
  const L = withA();
  refuse(L, 'reserve', { segment: 'A-1', from: [{ source: 'd1', kg: 160 }] }, undefined, 'reserving rubble before clearing');
  refuse(L, 'spread', { segment: 'A-1', cell: 0 }, undefined, 'spreading before reserving');
  refuse(L, 'compact', { segment: 'A-1' }, undefined, 'compacting before spreading');
  refuse(L, 'open', { segment: 'A-1' }, undefined, 'opening before compacting');
  refuse(L, 'clear', { segment: 'nope' }, undefined, 'clearing a segment that does not exist');
  for (const op of Object.keys(OPS)) refuse(L, op, { segment: undefined }, undefined, op + ' with no segment');
  advance(L, 'A-1', 'open');
  advance(L, 'A-2', 'open');
  pass('job order: survey, route, clear, reserve, spread, compact, open; every call in every state either does exactly its step or refuses with the plain reason');
}

// ===================================================================== witnesses
{
  const base = withA();
  const states = { survey: null, clear: 'routed', reserve: 'cleared', spread: 'reserved', compact: 'spread', open: 'compacted', rollback: 'cleared' };
  const argsFor = (op, L) => ({
    survey: { path: 'N', from: 18, to: 23 }, clear: { segment: 'A-1' }, reserve: { segment: 'A-1', from: [{ source: 'd1', kg: 160 }] }, spread: { segment: 'A-1', cell: 0 },
    compact: { segment: 'A-1' }, open: { segment: 'A-1' }, rollback: { segment: 'A-1' }
  })[op];
  const bads = [['missing', undefined], ['null', null], ['a number', 1], ['a string', 'true'], ['an empty object', {}], ['an array', [true]]];
  let n = 0;
  for (const op of Object.keys(states)) {
    const L = P.restorePaths(cp(base.snapshot()));
    if (states[op]) advance(L, 'A-1', states[op]);
    // a good witness works (on a copy), a missing witness argument is refused
    refuse(L, op, argsFor(op, L), NONE, op + ' with no witness at all');
    for (const [name, w] of bads) { if (w === undefined) continue; refuse(L, op, argsFor(op, L), w, op + ' with a witness that is ' + name); n++; }
    for (const key of WKEYS[op]) {
      const keep = Object.assign({}, WS[op]);
      for (const [name, v] of [['false', false], ['text "true"', 'true'], ['the number 1', 1], ['null', null], ['undefined', undefined], ['an object', {}], ['0', 0]]) {
        const w = Object.assign({}, keep, { [key]: v }); if (v === undefined) w[key] = undefined;
        refuse(L, op, argsFor(op, L), w, op + ' with ' + key + ' ' + name); n++;
      }
      const w2 = Object.assign({}, keep); delete w2[key];
      const m = refuse(L, op, argsFor(op, L), w2, op + ' with ' + key + ' missing'); n++;
      check(m.indexOf(key) >= 0, 'the refusal for a missing ' + key + ' must name it, got "' + m + '"');
    }
    // a witness meant for another step does not help
    const other = Object.keys(WS).filter((k) => k !== op && JSON.stringify(WS[k]) !== JSON.stringify(WS[op]));
    for (const k of other) { if (WKEYS[op].every((key) => WS[k][key] === true)) continue; refuse(L, op, argsFor(op, L), WS[k], op + ' with the witness for ' + k); n++; }
    // good witnesses are not changed by the ledger, extra true keys are tolerated, and the same frozen witness works
    const fw = Object.freeze(Object.assign({}, WS[op], { somethingElse: true }));
    const L2 = P.restorePaths(cp(L.snapshot()));
    ok(L2, op, argsFor(op, L2), fw, op + ' with a frozen witness');
    check(J(fw) === J(Object.assign({}, WS[op], { somethingElse: true })), 'the ledger must never write to a witness');
  }
  // every step needs a named cause
  for (const op of ['survey', 'legalRoute', 'clear', 'reserve', 'spread', 'compact', 'open', 'rollback']) {
    const L = withA();
    const prep = { legalRoute: null, clear: null, reserve: 'cleared', spread: 'reserved', compact: 'spread', open: 'compacted', rollback: 'cleared', survey: null }[op];
    if (prep) advance(L, 'A-1', prep);
    const a = op === 'legalRoute' ? (ok(L, 'survey', { path: 'M', from: 18, to: 23 }), { path: 'M' }) : argsFor(op, L);
    for (const cause of [undefined, '', '   ', 7, null, {}]) {
      const x = Object.assign({}, a, { cause });
      if (WKEYS[op]) x.witness = WS[op];
      const before = snapOf(L);
      let e = null; try { L[op](x); } catch (er) { e = er; }
      check(e instanceof Error && snapOf(L) === before, op + ' must refuse a cause of ' + J(cause) + ' and change nothing');
    }
    let e = null; try { L[op](undefined); } catch (er) { e = er; }
    check(e instanceof Error && e.name === 'Error', op + ' must refuse missing arguments with a plain error');
  }
  check(n > 100, 'the witness matrix must be large');
  pass('witnesses: every physical fact must be present and exactly true, for every step and every key; causes are required');
}

// ===================================================================== compaction pass count is a witness, not a guess
{
  const L = withA();
  advance(L, 'A-1', 'spread');
  const w = (p) => ({ toolAtSegment: true, compactionPasses: p });
  for (const [name, p] of [['zero', 0], ['one', 1], ['two', 2], ['negative', -3], ['thirteen', 13], ['a hundred', 100], ['fractional', 2.5], ['3.0000001', 3.0000001], ['text', '3'], ['true', true], ['null', null], ['NaN', NaN], ['infinity', Infinity], ['an array', [3]]]) {
    refuse(L, 'compact', { segment: 'A-1' }, w(p), 'compaction passes of ' + name);
  }
  const miss = refuse(L, 'compact', { segment: 'A-1' }, { toolAtSegment: true }, 'compaction passes missing');
  check(/compactionPasses/.test(miss) && /missing/.test(miss), 'a missing pass count must be named in the reason and called missing, got "' + miss + '"');
  const few = refuse(L, 'compact', { segment: 'A-1' }, w(2), 'two passes');
  check(/3/.test(few) && /2/.test(few), 'the reason for too few passes must say how many were seen and how many are needed, got "' + few + '"');
  refuse(L, 'compact', { segment: 'A-1' }, { toolAtSegment: false, compactionPasses: 5 }, 'plenty of passes with no tool at the segment');
  for (const p of [3, 4, 7, 12]) {
    const L2 = P.restorePaths(cp(L.snapshot()));
    const r = ok(L2, 'compact', { segment: 'A-1' }, w(p), 'compact with ' + p + ' passes');
    check(r.passes === p && L2.segment('A-1').passes === p && L2.log()[L2.log().length - 1].passes === p, 'the pass count seen must be recorded in the segment, the result and the log');
  }
  // a timer cannot compact: nothing happens by itself
  const before = snapOf(L);
  for (const n of Object.keys(L)) check(!/tick|update|step|advance|timer|time|wait|auto/i.test(n), 'there must be no timer, tick or automatic entry point: ' + n);
  check(snapOf(L) === before, 'nothing changes by itself');
  pass('compaction needs a seen pass count of 3 to 12, never a guess');
}

// ===================================================================== ONLY a finished segment changes travel cost
{
  const ALL = []; for (let i = 0; i < 24; i++) for (let j = 0; j < 24; j++) ALL.push([i, j]);
  const digest = (L) => J(ALL.map(([a, b]) => L.travelRoute(a, b)));
  const costs = (L) => J(ALL.map(([a, b]) => { const r = L.travelRoute(a, b); return r.ok ? r.cost : -1; }));
  const pristine = mk();
  const D0 = digest(pristine);
  const A = [0, 1, 2, 3, 4, 5];
  check(J(pristine.travelCost(A)) === J({ ok: true, cost: 19 }) && J(pristine.travelRoute(0, 5)) === J({ ok: true, cells: A, cost: 19 }), 'with nothing built the route along the top costs 19 (4+3+4+4+4)');
  check(D0 === J(ALL.map(([a, b]) => R.planRoute(pristine.snapshot().grid, a, b, { finished: [] }))), 'with nothing finished every route must equal the planner\'s answer with no finished cells');

  // no speed bonus at any unfinished stage
  for (const state of ['routed', 'cleared', 'reserved', 'spreading', 'spread', 'compacted']) {
    const L = withA();
    advance(L, 'A-1', state);
    advance(L, 'A-2', state, 's1');
    check(J(L.travelCost(A)) === J({ ok: true, cost: 19 }), 'a segment that is ' + state + ' must give no speed bonus: the route must still cost 19, got ' + J(L.travelCost(A)));
    check(digest(L) === D0, 'while every segment is ' + state + ' every route answer must equal the answer for untouched ground');
    check(J(L.finishedCells()) === J([]) && L.cell(1).finished === false, 'a segment that is ' + state + ' is not finished');
  }
  // one finished segment, one half done
  const L = withA();
  advance(L, 'A-1', 'open');
  check(J(L.finishedCells()) === J([0, 1, 2, 3]) && L.cell(2).finished === true && L.cell(4).finished === false, 'only the cells of the open segment are finished, in ascending order');
  check(J(L.travelCost(A)) === J({ ok: true, cost: 2 + 2 + 2 + 4 + 4 }), 'with A-1 open the route costs 2+2+2 for cells 1,2,3 then 4+4: 14, got ' + J(L.travelCost(A)));
  check(J(L.travelCost([0, 1])) === J({ ok: true, cost: 2 }) && J(L.travelCost([4, 5])) === J({ ok: true, cost: 4 }) && J(L.travelCost([3, 4])) === J({ ok: true, cost: 4 }), 'entering a finished cell costs 2, entering an unfinished cell next to it still costs its base');
  const half = ['reserved', 'spreading', 'spread', 'compacted'];
  for (const st of half) {
    const M = P.restorePaths(cp(L.snapshot()));
    advance(M, 'A-2', st, 's1');
    check(J(M.travelCost(A)) === J({ ok: true, cost: 14 }), 'a half-finished path (A-1 open, A-2 ' + st + ') must be cheaper only by the finished part: 14, got ' + J(M.travelCost(A)));
    check(costs(M) === costs(L), 'a half-finished path must change no route answer beyond what the finished segment already did (A-2 ' + st + ')');
  }
  const sn = L.snapshot().grid;
  const fin = L.finishedCells();
  check(digest(L) === J(ALL.map(([a, b]) => R.planRoute(sn, a, b, { finished: fin }))), 'travelRoute must equal the route planner with the finished cells listed, for every pair of cells');
  let cheaper = 0;
  for (const [a, b] of ALL) { const x = L.travelRoute(a, b), y = pristine.travelRoute(a, b); if (x.ok) { check(y.ok && x.cost <= y.cost, 'finishing a segment must never make a route dearer or open a closed way'); if (x.cost < y.cost) cheaper++; } else check(!y.ok, 'finishing a segment must not close a way'); }
  check(cheaper > 20, 'finishing a segment must make some routes cheaper');
  // finish the rest
  advance(L, 'A-2', 'open', 's1');
  check(J(L.finishedCells()) === J(A) && J(L.travelCost(A)) === J({ ok: true, cost: 10 }), 'with both segments open the route costs 2 x 5 = 10, got ' + J(L.travelCost(A)));
  // illegal ground stays closed, whatever is finished
  check(L.travelCost([6, 7, 8]).ok === false && /protected habitat/.test(L.travelCost([6, 7, 8]).reason) && /wetland/.test(L.travelCost([8, 9]).reason) && /too steep/.test(L.travelCost([14, 15]).reason), 'a route across a dune, wetland or steep ground stays refused with its plain reason');
  const tr = L.travelRoute(6, 8);
  check(tr.ok && tr.cells.indexOf(7) < 0, 'a travel route must still go round the dune');
  check(L.travelRoute(7, 8).ok === false && /protected habitat/.test(L.travelRoute(7, 8).reason), 'a route that starts on the dune is refused');
  // queries change nothing and repeat exactly
  const before = snapOf(L), n = L.log().length;
  const d1 = digest(L), d2 = digest(L);
  check(d1 === d2 && snapOf(L) === before && L.log().length === n, 'travel queries must give the same answer each time and change nothing');
  check(throws(() => L.travelRoute(99, 0)) && throws(() => L.travelRoute(0, -1)) && throws(() => L.travelRoute('a', 0)), 'a travel route outside the grid must throw');
  const bad = L.travelCost([0, 4]);
  check(bad.ok === false && /neighbours/.test(bad.reason), 'a cost query for a broken chain must be refused with the plain reason');
  pass('only an open segment changes travel cost: no bonus at any unfinished stage, a half-finished path is cheaper only by its finished part, illegal ground stays closed');
}
function throws(fn) { try { fn(); } catch (e) { return true; } return false; }

// ===================================================================== a blocked or failed segment stays blocked
{
  const L = withA();
  advance(L, 'A-1', 'open');
  advance(L, 'A-2', 'spread', 's1');
  const before = L.travelCost([0, 1, 2, 3, 4, 5]);
  ok(L, 'rollback', { segment: 'A-2', cause: 'the roller broke down' }, undefined, 'fail A-2');
  check(J(L.travelCost([0, 1, 2, 3, 4, 5])) === J(before) && before.cost === 14, 'a failed segment must give no bonus and must not change what is finished: still 14');
  check(J(L.finishedCells()) === J([0, 1, 2, 3]), 'a failed segment is never finished');
  for (const [op, a] of [['clear', {}], ['reserve', { from: [{ source: 'd1', kg: 80 }] }], ['spread', { cell: 4 }], ['compact', {}], ['open', {}], ['rollback', {}]]) {
    const m = refuse(L, op, Object.assign({ segment: 'A-2' }, a), undefined, op + ' on a blocked segment');
    check(/blocked/.test(m), 'the refusal must say the segment is blocked, got "' + m + '"');
  }
  refuse(L, 'survey', { path: 'again', from: 4, to: 5 }, undefined, 'surveying over cells of a blocked segment');
  refuse(L, 'legalRoute', { path: 'A' }, null, 'routing path A again');
  ok(L, 'survey', { path: 'N', from: 11, to: 17 });
  const rn = ok(L, 'legalRoute', { path: 'N' }, null);
  check(rn.cells.indexOf(4) < 0 && rn.cells.indexOf(5) < 0, 'a new route must keep off the cells of a blocked segment');
  check(L.cell(4).work === 'natural' && L.cell(4).rubble === 0 && L.cell(4).segment === 'A-2' && L.cell(4).finished === false, 'the cells of a blocked segment show untouched ground, owned by the blocked segment');
  check(L.segment('A-2').reason === 'the roller broke down' && L.segment('A-2').state === 'blocked', 'a blocked segment keeps the reason it was stopped for');
  check(L.path('A').state === 'routed', 'the path stays routed');
  check(L.segment('A-1').state === 'open' && L.segment('A-1').allot.length === 1, 'the other segments of the path are untouched');
  // an open segment is finished for good
  refuse(L, 'rollback', { segment: 'A-1' }, undefined, 'rolling back a finished segment');
  pass('a blocked segment stays blocked: nothing can advance it, its cells give no bonus and are not reused, finished segments are never rolled back');
}

// ===================================================================== rubble is a finite counted stock
{
  const L = withA();
  ok(L, 'clear', { segment: 'A-1' }); ok(L, 'clear', { segment: 'A-2' });
  const R1 = (from) => ({ segment: 'A-1', from });
  const cases = [
    ['an empty list', []], ['not a list', 'd1'], ['an object', { source: 'd1', kg: 160 }], ['no list', undefined],
    ['an entry that is not an object', [5]], ['an entry with no kg', [{ source: 'd1' }]], ['an entry with no source', [{ kg: 160 }]], ['an extra key', [{ source: 'd1', kg: 160, extra: 1 }]],
    ['an unknown source', [{ source: 'zz', kg: 160 }]], ['a source that is not a name', [{ source: 7, kg: 160 }]], ['the same source twice', [{ source: 'd1', kg: 80 }, { source: 'd1', kg: 80 }]],
    ['zero kg', [{ source: 'd1', kg: 0 }, { source: 's1', kg: 160 }]], ['negative kg', [{ source: 'd1', kg: -40 }, { source: 's1', kg: 200 }]], ['fractional kg', [{ source: 'd1', kg: 159.5 }, { source: 's1', kg: 0.5 }]], ['text kg', [{ source: 'd1', kg: '160' }]],
    ['too little', [{ source: 'd1', kg: 120 }]], ['too much', [{ source: 'd1', kg: 200 }]], ['one kg short', [{ source: 'd1', kg: 159 }]], ['one kg over', [{ source: 'd1', kg: 161 }]],
    ['unsuitable rubble', [{ source: 'junk', kg: 100 }, { source: 'd1', kg: 60 }]], ['more than a source has', [{ source: 's1', kg: 250 }, { source: 'd1', kg: -90 }]]
  ];
  for (const [name, from] of cases) refuse(L, 'reserve', R1(from), undefined, 'reserving ' + name);
  const um = refuse(L, 'reserve', R1([{ source: 'junk', kg: 100 }, { source: 'd1', kg: 60 }]), undefined, 'unsuitable rubble');
  check(/not suitable/.test(um) && /junk/.test(um), 'the reason for unsuitable rubble must name the source and say it is not suitable, got "' + um + '"');
  const ex = refuse(L, 'reserve', R1([{ source: 'd1', kg: 120 }]), undefined, 'too little');
  check(/160/.test(ex), 'the reason must say how many kg the segment needs, got "' + ex + '"');
  check(L.rubble().stock === 700 && L.rubble().reserved === 0, 'nothing may be reserved by refused calls');
  // a split reservation
  const input = [{ source: 'd1', kg: 100 }, { source: 's1', kg: 60 }];
  const r = ok(L, 'reserve', R1(input));
  check(r.ok && r.reserved === 160, 'the reserve must report the 160 kg reserved');
  input[0].kg = 1; input.push({ source: 'junk', kg: 5 });
  check(J(L.segment('A-1').allot) === J([{ source: 'd1', kg: 100 }, { source: 's1', kg: 60 }]), 'the ledger must keep its own copy of what it was asked to reserve');
  check(J(L.sources().map((s) => s.stock)) === J([300, 140, 100]) && J(L.rubble()) === J({ origin: 700, stock: 540, reserved: 160, onGround: 0, total: 700 }), 'reserving moves rubble from stock to reserved, never creates it: stock 540, reserved 160');
  const lg = L.log()[L.log().length - 1];
  check(lg.type === 'reserve' && lg.segment === 'A-1' && J(lg.from) === J([{ source: 'd1', kg: 100 }, { source: 's1', kg: 60 }]), 'the reserve must be logged with the segment and where the rubble came from');
  // the second segment competes for what is left
  const M = mk({ sources: [{ id: 'd1', kind: 'delivery', kg: 200, suitable: true }] });
  ok(M, 'survey', { path: 'A', from: 0, to: 5 }); ok(M, 'legalRoute', { path: 'A' }, null);
  ok(M, 'clear', { segment: 'A-1' }); ok(M, 'clear', { segment: 'A-2' });
  ok(M, 'reserve', { segment: 'A-1', from: [{ source: 'd1', kg: 160 }] });
  const left = refuse(M, 'reserve', { segment: 'A-2', from: [{ source: 'd1', kg: 80 }] }, undefined, 'reserving rubble that is already reserved');
  check(/40/.test(left), 'the reason must say how much the source has left, got "' + left + '"');
  check(M.rubble().stock === 40 && M.sources()[0].stock === 40, 'only 40 kg is left in stock');
  ok(M, 'rollback', { segment: 'A-1', cause: 'give the rubble to the other segment' });
  check(M.rubble().stock === 200, 'rolling back must return all 160 kg to the source');
  ok(M, 'reserve', { segment: 'A-2', from: [{ source: 'd1', kg: 80 }] });
  check(M.rubble().stock === 120 && M.rubble().reserved === 80, 'the returned rubble can be reserved again by another segment');
  // a salvage heap and a delivery are the only kinds; stock never goes up
  const S = L.sources();
  check(S.every((s) => s.stock <= s.kg) && S.map((s) => s.kind).join() === 'delivery,salvage,salvage', 'a source never holds more than it was given');
  pass('rubble is finite and counted: reserved before use, from named suitable sources, exact amounts, never created, and atomic when refused');
}

// ===================================================================== spread and compact move and change, never create
{
  const L = withA();
  advance(L, 'A-1', 'reserved');
  const st0 = L.rubble();
  check(st0.reserved === 160 && st0.onGround === 0, 'before spreading all 160 kg are reserved');
  for (const c of [4, 5, 6, 24, -1, 1.5, '0', undefined, null]) refuse(L, 'spread', { segment: 'A-1', cell: c }, undefined, 'spreading onto cell ' + J(c) + ' which is not in the segment');
  const r = ok(L, 'spread', { segment: 'A-1', cell: 2 });
  check(r.ok && r.cell === 2 && r.kg === 40 && r.state === 'spreading', 'spreading one cell must put 40 kg on it and leave the segment spreading, got ' + J(r));
  check(J(L.rubble()) === J({ origin: 700, stock: 540, reserved: 120, onGround: 40, total: 700 }), 'spreading moves 40 kg from reserved onto the ground: reserved 120, on the ground 40');
  check(J(L.cell(2)) === J({ cell: 2, terrain: g(0, 'bare'), segment: 'A-1', work: 'spread', rubble: 40, finished: false }) && L.cell(1).work === 'cleared' && L.cell(1).rubble === 0, 'only the spread cell shows rubble');
  refuse(L, 'spread', { segment: 'A-1', cell: 2 }, undefined, 'spreading the same cell twice');
  refuse(L, 'compact', { segment: 'A-1' }, undefined, 'compacting while a cell is still bare');
  const lg = L.log()[L.log().length - 1];
  check(lg.type === 'spread' && lg.segment === 'A-1' && lg.cell === 2 && lg.kg === 40, 'the spread must be logged with the segment, the cell and 40 kg');
  for (const c of [0, 3]) ok(L, 'spread', { segment: 'A-1', cell: c });
  check(L.segment('A-1').state === 'spreading', 'with three cells of four spread the segment is still spreading');
  const last = ok(L, 'spread', { segment: 'A-1', cell: 1 });
  check(last.state === 'spread' && L.segment('A-1').state === 'spread', 'the last cell must make the segment spread');
  check(J(L.rubble()) === J({ origin: 700, stock: 540, reserved: 0, onGround: 160, total: 700 }), 'all 160 kg are on the ground: reserved 0');
  // compaction: surface state changes, the rubble count does not
  const beforeCells = J(L.segment('A-1').cells.map((c) => c.rubble)), beforeRub = J(L.rubble()), beforeSrc = J(L.sources());
  const c = ok(L, 'compact', { segment: 'A-1' });
  check(c.ok && c.passes === 3, 'compacting must report the passes seen');
  check(J(L.segment('A-1').cells.map((x) => x.rubble)) === beforeCells && J(L.rubble()) === beforeRub && J(L.sources()) === beforeSrc, 'compacting must not change the rubble count anywhere');
  check(L.segment('A-1').cells.every((x) => x.work === 'compacted') && L.cell(0).work === 'compacted' && L.cell(0).finished === false && J(L.finishedCells()) === J([]), 'compacted cells show compacted work but are not finished until opened');
  check(L.cell(0).terrain.surface === 'grass', 'the terrain facts of a cell are not rewritten by the work');
  ok(L, 'open', { segment: 'A-1' });
  check(J(L.rubble()) === beforeRub && L.segment('A-1').state === 'open' && L.cell(0).finished === true, 'opening changes no rubble count and finishes the segment');
  check(L.log().map((e) => e.type).join() === 'create,survey,route,clear,reserve,spread,spread,spread,spread,compact,open', 'the log must read create, survey, route, clear, reserve, 4 x spread, compact, open');
  pass('spread moves exactly 40 kg per cell from reserved to the ground; compact and open change state but never the rubble count');
}

// ===================================================================== rollback returns the reserved rubble
{
  for (const state of ['routed', 'cleared', 'reserved', 'spreading', 'spread', 'compacted']) {
    const L = withA();
    advance(L, 'A-1', 'open');                       // a finished neighbour that must stay untouched
    advance(L, 'A-2', state, 's1');
    const other = J(L.segment('A-1'));
    const reservedHere = L.segment('A-2').allot.reduce((t, a) => t + a.kg, 0);
    const r = ok(L, 'rollback', { segment: 'A-2', cause: 'stopped at ' + state }, undefined, 'rollback from ' + state);
    const s = L.segment('A-2');
    check(s.state === 'blocked' && s.reason === 'stopped at ' + state && s.allot.length === 0 && s.passes === 0 && s.cells.every((c) => c.work === 'natural' && c.rubble === 0), 'rollback from ' + state + ' must leave a blocked segment on natural ground with no rubble and its cause as the reason');
    check(r.returned.reduce((t, a) => t + a.kg, 0) === reservedHere && (state === 'routed' || state === 'cleared' ? r.returned.length === 0 : r.returned.length === 1 && r.returned[0].source === 's1' && r.returned[0].kg === 80), 'rollback from ' + state + ' must return exactly the reserved rubble to its own source');
    check(L.sources().find((x) => x.id === 's1').stock === 200 && L.sources().find((x) => x.id === 'd1').stock === 240, 'after the rollback from ' + state + ' the source holds everything it was given back: s1 200, d1 240 (160 is on the open segment)');
    check(J(L.rubble()) === J({ origin: 700, stock: 540, reserved: 0, onGround: 160, total: 700 }), 'after the rollback from ' + state + ' only the open segment holds rubble');
    check(J(L.segment('A-1')) === other, 'a rollback must not touch other segments');
    const lg = L.log()[L.log().length - 1];
    check(lg.type === 'rollback' && lg.segment === 'A-2' && lg.cause === 'stopped at ' + state && J(lg.returned) === J(r.returned), 'the rollback must be logged with the segment, the cause and what was returned');
  }
  // a split reservation goes back to each of its own sources
  const L = withA();
  advance(L, 'A-1', 'cleared');
  ok(L, 'reserve', { segment: 'A-1', from: [{ source: 'd1', kg: 100 }, { source: 's1', kg: 60 }] });
  ok(L, 'spread', { segment: 'A-1', cell: 0 }); ok(L, 'spread', { segment: 'A-1', cell: 3 });
  const r = ok(L, 'rollback', { segment: 'A-1', cause: 'storm warning' });
  check(J(r.returned) === J([{ source: 'd1', kg: 100 }, { source: 's1', kg: 60 }]) && J(L.sources().map((s) => s.stock)) === J([400, 200, 100]), 'a split reservation must go back to each source in full, including what was already spread');
  check(J(L.rubble()) === J({ origin: 700, stock: 700, reserved: 0, onGround: 0, total: 700 }), 'after rolling back everything the ledger holds all its rubble in stock again');
  refuse(L, 'rollback', { segment: 'A-1' }, undefined, 'rolling back twice');
  refuse(L, 'rollback', { segment: 'A-1', cause: 'again' }, undefined, 'rolling back a blocked segment again');
  pass('rollback: reserved and spread rubble go back to the sources that gave it, the segment stays blocked, nothing else changes');
}

// ===================================================================== views are copies, arguments are not kept
{
  const L = withA();
  advance(L, 'A-1', 'spreading');
  const before = snapOf(L);
  const s = L.segment('A-1'); s.state = 'open'; s.cells[0].rubble = 999; s.allot.push({ source: 'x', kg: 1 });
  const p = L.path('A'); p.segments.push('zz'); p.state = 'x';
  L.paths()[0].from = 99; L.segments()[0].cells.pop(); L.sources()[0].stock = 0; L.log()[0].cause = 'changed'; L.log().push({ n: 99 });
  const c = L.cell(0); c.terrain.slope = 99; c.rubble = 5;
  const f = L.finishedCells(); f.push(1);
  const rr = L.rubble(); rr.stock = 1;
  const tr = L.travelRoute(0, 5); tr.cells.push(9); tr.cost = 0;
  const sn = L.snapshot(); sn.sources[0].stock = 0; sn.grid.cells[0].slope = 50; sn.log.pop(); sn.segments.pop();
  const sz = L.size(); sz.w = 99;
  check(snapOf(L) === before, 'changing anything a view returned must never change the ledger');
  const a = { segment: 'A-1', cell: 1, cause: 'frozen args' };
  Object.freeze(a);
  Object.keys(WS).forEach(() => {});
  L.spread(Object.assign({}, a, { witness: WS.spread }));
  check(L.segment('A-1').cells[1].rubble === 40, 'a spread with ordinary arguments must work');
  const frozen = Object.freeze({ path: 'FZ', from: 18, to: 23, cause: 'frozen', witness: WS.survey });
  L.survey(frozen);
  check(L.path('FZ').to === 23, 'frozen arguments must be accepted');
  pass('views return copies; the ledger keeps nothing that aliases its arguments');
}

// ===================================================================== no invisible stock, no timer
{
  const L = withA();
  const names = Object.keys(L);
  check(!names.some((k) => /^(add|give|create|spawn|set|grant|refill|deliver|stock|make|grow|mint)/i.test(k)), 'the ledger must offer no way to invent rubble: ' + names.join(','));
  check(!names.some((k) => /tick|update|step|advance|timer|time|auto|wait|run/i.test(k)), 'there must be no timer or tick entry point');
  const exported = Object.keys(P);
  check(!exported.some((k) => /^(add|give|spawn|grant|refill|deliver|mint)/i.test(k)), 'the module must export no way to invent rubble');
  // no operation takes an amount of rubble from nowhere: spreading and compacting cannot use unreserved rubble
  refuse(L, 'spread', { segment: 'A-1', cell: 0 }, undefined, 'spreading rubble nobody reserved');
  advance(L, 'A-1', 'cleared');
  refuse(L, 'spread', { segment: 'A-1', cell: 0 }, undefined, 'spreading rubble nobody reserved, after clearing');
  refuse(L, 'compact', { segment: 'A-1' }, undefined, 'compacting with no rubble');
  check(L.rubble().total === 700, 'total rubble must stay 700');
  pass('no way to invent rubble, no timer, no tick');
}

// ===================================================================== save and restore
function rich() {
  const L = P.createPaths({ grid: ground(), sources: [{ id: 'd1', kind: 'delivery', kg: 500, suitable: true }, { id: 's1', kind: 'salvage', kg: 300, suitable: true }, { id: 'junk', kind: 'salvage', kg: 100, suitable: false }], cause: 'rich ledger' });
  ok(L, 'survey', { path: 'A', from: 0, to: 5 }); ok(L, 'legalRoute', { path: 'A' }, null);
  ok(L, 'survey', { path: 'D', from: 10, to: 11 }); ok(L, 'legalRoute', { path: 'D' }, null);
  ok(L, 'survey', { path: 'B', from: 12, to: 17 }); ok(L, 'legalRoute', { path: 'B' }, null);
  advance(L, 'A-1', 'open'); advance(L, 'A-2', 'spreading', 's1');
  advance(L, 'D-1', 'compacted', 's1');
  advance(L, 'B-1', 'reserved');
  advance(L, 'B-2', 'blocked');
  const free = []; for (let i = 0; i < 24; i++) if (!L.cell(i).segment && T.isLegal(L.snapshot().grid.cells[i])) free.push(i);
  ok(L, 'survey', { path: 'C', from: free[0], to: free[1] });
  return L;
}
{
  const L = rich();
  const states = L.segments().map((s) => s.state).join();
  check(states === 'open,spreading,compacted,reserved,blocked', 'the rich ledger must hold segments in five states, got ' + states);
  const snap = L.snapshot();
  check(J(Object.keys(snap)) === J(['version', 'grid', 'sources', 'origin', 'paths', 'segments', 'log']), 'a snapshot has version, grid, sources, origin, paths, segments and log');
  const frozen = cp(snap);
  const M = P.restorePaths(snap);
  check(J(snap) === J(frozen), 'restore must not change the snapshot it is given');
  check(J(M.snapshot()) === J(snap), 'restore must give a ledger with an identical snapshot');
  check(J(M.log()) === J(L.log()) && J(M.rubble()) === J(L.rubble()) && J(M.finishedCells()) === J(L.finishedCells()) && J(M.paths()) === J(L.paths()), 'restore must keep the log, the rubble, the finished cells and the paths');
  snap.sources[0].stock = 0; snap.log.pop(); snap.segments.pop();
  check(J(M.snapshot()) === J(frozen), 'changing the snapshot after restoring must not change the restored ledger');
  // a restored ledger carries on exactly like the original, with the numbering continuing
  const n = L.log().length;
  const lastCell = L.segment('A-2').cells.find((c) => c.rubble === 0).cell;
  for (const X of [L, M]) {
    ok(X, 'spread', { segment: 'A-2', cell: lastCell });
    ok(X, 'compact', { segment: 'A-2' }, undefined, 'compact A-2'); ok(X, 'open', { segment: 'A-2' });
    ok(X, 'open', { segment: 'D-1' });
    ok(X, 'rollback', { segment: 'B-1', cause: 'after the restore' });
  }
  check(J(L.snapshot()) === J(M.snapshot()) && M.log().length === n + 5 && M.log()[n].n === n + 1, 'a restored ledger must carry on numbering where it stopped and behave exactly like the original');
  check(J(M.travelRoute(0, 11)) === J(L.travelRoute(0, 11)) && M.finishedCells().length === 8, 'a restored ledger must give the same travel costs');
  // the replay of an operation done before the save is still refused after the restore
  const R2 = P.restorePaths(cp(rich().snapshot()));
  refuse(R2, 'open', { segment: 'A-1' }, undefined, 'opening a segment again after a restore');
  refuse(R2, 'reserve', { segment: 'B-1', from: [{ source: 'd1', kg: 160 }] }, undefined, 'reserving again after a restore');
  refuse(R2, 'clear', { segment: 'B-2' }, undefined, 'clearing a blocked segment after a restore');
  pass('snapshot and restore: identical state, own copies, numbering carries on, replays still refused');
}

// the whole story, with a save and restore after every single step, and a restore from every step followed by the rest
{
  const A2 = (id, c) => ({ segment: id, cell: c });
  const W = (x) => x;
  const STEPS = [
    ['survey', { path: 'A', from: 0, to: 5 }], ['legalRoute', { path: 'A' }], ['survey', { path: 'B', from: 12, to: 17 }], ['legalRoute', { path: 'B' }],
    ['clear', { segment: 'A-1' }], ['clear', { segment: 'A-2' }], ['clear', { segment: 'B-1' }],
    ['reserve', { segment: 'A-1', from: [{ source: 'd1', kg: 100 }, { source: 's1', kg: 60 }] }], ['reserve', { segment: 'A-2', from: [{ source: 'd1', kg: 80 }] }], ['reserve', { segment: 'B-1', from: [{ source: 'd1', kg: 160 }] }],
    ['spread', A2('A-1', 0)], ['spread', A2('A-1', 1)], ['spread', A2('A-1', 2)], ['spread', A2('A-1', 3)], ['spread', A2('A-2', 5)], ['spread', A2('A-2', 4)],
    ['compact', { segment: 'A-1' }], ['open', { segment: 'A-1' }], ['spread', A2('B-1', 12)], ['rollback', { segment: 'B-1', cause: 'storm warning' }],
    ['compact', { segment: 'A-2' }], ['open', { segment: 'A-2' }]
  ];
  const run = (L, from) => { for (let i = from; i < STEPS.length; i++) call(L, STEPS[i][0], STEPS[i][1]); };
  const full = mk(); run(full, 0); P.audit(full);
  const end = snapOf(full);
  let L = mk();
  check(full.log().length === STEPS.length + 1 && full.log().map((e) => e.n).join() === Array.from({ length: STEPS.length + 1 }, (_, i) => i + 1).join(), 'the story must log one numbered entry per step');
  for (let i = 0; i < STEPS.length; i++) {
    const before = snapOf(L);
    call(L, STEPS[i][0], STEPS[i][1]);
    P.audit(L);
    const saved = L.snapshot();
    const back = P.restorePaths(cp(saved));
    check(J(back.snapshot()) === J(saved), 'step ' + (i + 1) + ' (' + STEPS[i][0] + '): a save and restore must give the same ledger');
    check(snapOf(L) !== before, 'step ' + (i + 1) + ' must change something');
    // an interrupted step: a refused repeat changes nothing, before and after the save
    refuse(L, STEPS[i][0], STEPS[i][1], undefined, 'repeating step ' + (i + 1) + ' (' + STEPS[i][0] + ')');
    refuse(back, STEPS[i][0], STEPS[i][1], undefined, 'repeating step ' + (i + 1) + ' after a restore');
    // a restore from here followed by the rest ends in the same place as the uninterrupted story
    run(back, i + 1);
    check(snapOf(back) === end, 'restoring after step ' + (i + 1) + ' and doing the rest must end exactly like the uninterrupted story');
    L = P.restorePaths(cp(saved));
  }
  check(snapOf(L) === end && full.finishedCells().join() === '0,1,2,3,4,5', 'the story must end with the path open, all cells 0 to 5 finished');
  check(J(full.rubble()) === J({ origin: 700, stock: 460, reserved: 0, onGround: 240, total: 700 }), 'the story must end with 240 kg on the ground and 460 kg in stock');
  check(full.segment('B-1').state === 'blocked' && full.travelCost([0, 1, 2, 3, 4, 5]).cost === 10, 'the story must end with B-1 blocked and the path costing 10');
  pass('the whole story: exact rubble at every step, save and restore after every step, restore from every step then the rest');
}

// ===================================================================== corrupt data is rejected
{
  const good = rich().snapshot();
  const seg = (s, id) => s.segments.find((x) => x.id === id);
  const path = (s, id) => s.paths.find((x) => x.id === id);
  const BAD = [
    ['a wrong version', (s) => { s.version = 2; }], ['a version that is text', (s) => { s.version = '1'; }], ['a missing field', (s) => { delete s.origin; }], ['an extra field', (s) => { s.extra = 1; }],
    ['a grid with a wrong cell count', (s) => { s.grid.cells.pop(); }], ['a bad grid cell', (s) => { s.grid.cells[3].slope = -1; }], ['a grid wider than 16', (s) => { s.grid.w = 17; }],
    ['source stock above what it was given', (s) => { s.sources[0].stock = s.sources[0].kg + 1; }], ['negative source stock', (s) => { s.sources[0].stock = -1; }], ['fractional source stock', (s) => { s.sources[0].stock += 0.5; }],
    ['a duplicate source id', (s) => { s.sources[1].id = s.sources[0].id; }], ['a bad source kind', (s) => { s.sources[0].kind = 'quarry'; }], ['a suitable flag that is text', (s) => { s.sources[0].suitable = 'yes'; }],
    ['an origin that does not match the sources', (s) => { s.origin += 1; }], ['a source given more than the origin says', (s) => { s.sources[0].kg += 40; s.sources[0].stock += 40; }],
    ['rubble that vanished from stock', (s) => { s.sources[0].stock -= 40; }], ['rubble invented in stock', (s) => { s.sources[0].stock += 40; }],
    ['an allotment from an unknown source', (s) => { seg(s, 'B-1').allot[0].source = 'zz'; }], ['an allotment listed twice', (s) => { seg(s, 'B-1').allot.push({ source: 'd1', kg: 40 }); }],
    ['an allotment of zero', (s) => { seg(s, 'B-1').allot[0].kg = 0; }], ['a negative allotment', (s) => { seg(s, 'B-1').allot[0].kg = -160; }],
    ['a reserved segment holding the wrong amount', (s) => { seg(s, 'B-1').allot[0].kg = 120; s.sources[0].stock += 40; }],
    ['an open segment with no allotment', (s) => { seg(s, 'A-1').allot = []; s.sources[0].stock += 160; }], ['a blocked segment that still holds rubble', (s) => { seg(s, 'B-2').allot = [{ source: 'd1', kg: 160 }]; s.sources[0].stock -= 160; }],
    ['a blocked segment without a reason', (s) => { seg(s, 'B-2').reason = null; }], ['a blocked segment with a blank reason', (s) => { seg(s, 'B-2').reason = '  '; }],
    ['an open segment with a reason', (s) => { seg(s, 'A-1').reason = 'x'; }], ['a segment in an unknown state', (s) => { seg(s, 'A-1').state = 'finished'; }],
    ['a cell holding 41 kg', (s) => { seg(s, 'A-1').cells[0].rubble = 41; }], ['a spreading segment with every cell spread', (s) => { seg(s, 'A-2').cells.forEach((c) => { c.rubble = 40; c.work = 'spread'; }); }],
    ['a spreading segment with no cell spread', (s) => { seg(s, 'A-2').cells.forEach((c) => { c.rubble = 0; c.work = 'cleared'; }); }],
    ['an open segment with a cell still only spread', (s) => { seg(s, 'A-1').cells[0].work = 'spread'; }], ['an open segment whose cell has no rubble', (s) => { seg(s, 'A-1').cells[0].rubble = 0; }],
    ['a compacted segment with two passes', (s) => { seg(s, 'D-1').passes = 2; }], ['a compacted segment with 13 passes', (s) => { seg(s, 'D-1').passes = 13; }],
    ['passes on a segment that is not compacted', (s) => { seg(s, 'B-1').passes = 3; }], ['an open segment with no passes', (s) => { seg(s, 'A-1').passes = 0; }],
    ['a reserved segment with rubble already on a cell', (s) => { seg(s, 'B-1').cells[0].rubble = 40; seg(s, 'B-1').cells[0].work = 'spread'; }],
    ['a blocked segment with a cell not natural', (s) => { seg(s, 'B-2').cells[0].work = 'cleared'; }],
    ['two segments sharing a cell', (s) => { seg(s, 'D-1').cells[0].cell = 0; }], ['a path that does not start where its first segment starts', (s) => { path(s, 'A').from = 1; }],
    ['a path that does not end where its last segment ends', (s) => { path(s, 'A').to = 4; }], ['segments listed in the wrong order', (s) => { path(s, 'A').segments.reverse(); }],
    ['a segment with the wrong index', (s) => { seg(s, 'A-2').index = 1; }], ['a segment id that does not match its path', (s) => { seg(s, 'A-2').id = 'A-9'; }],
    ['a chain broken between segments', (s) => { seg(s, 'A-2').cells[0].cell = 20; }], ['a path crossing a protected cell', (s) => { s.grid.cells[1].protectedHabitat = true; }],
    ['a path crossing wetland', (s) => { s.grid.cells[2].wetness = 2; }], ['a path crossing steep ground', (s) => { s.grid.cells[3].slope = 40; }],
    ['a surveyed path that has segments', (s) => { path(s, 'C').segments = ['A-1']; }], ['a routed path with no segments', (s) => { path(s, 'A').segments = []; }],
    ['a routed path with no segments and none left over', (s) => { path(s, 'D').segments = []; s.segments = s.segments.filter((x) => x.id !== 'D-1'); s.sources[1].stock += 80; }],
    ['a segment that its path does not list', (s) => { path(s, 'A').segments = ['A-1']; path(s, 'A').to = 3; }],
    ['two paths sharing cells', (s) => { const d = path(s, 'D'); d.from = 18; d.to = 19; seg(s, 'D-1').cells[0].cell = 18; seg(s, 'D-1').cells[1].cell = 19; }],
    ['a routed path in an unknown state', (s) => { path(s, 'A').state = 'walked'; }],
    ['a segment with no path', (s) => { s.paths = s.paths.filter((p) => p.id !== 'D'); }], ['a duplicate path', (s) => { s.paths.push(cp(path(s, 'A'))); }], ['a path in an unknown state', (s) => { path(s, 'C').state = 'done'; }],
    ['a path with a cell outside the grid', (s) => { path(s, 'C').to = 24; }],
    ['a segment of five cells', (s) => { seg(s, 'A-1').cells.push({ cell: 4, work: 'compacted', rubble: 40 }); }], ['a short segment that is not last', (s) => { seg(s, 'A-1').cells.pop(); }],
    ['a segment with no cells', (s) => { seg(s, 'A-2').cells = []; }], ['a cell record with an extra field', (s) => { seg(s, 'A-1').cells[0].extra = 1; }], ['a cell with unknown work', (s) => { seg(s, 'A-1').cells[0].work = 'paved'; }],
    ['a segment with an extra field', (s) => { seg(s, 'A-1').extra = 1; }], ['a segment missing a field', (s) => { delete seg(s, 'A-1').reason; }],
    ['a log with a gap', (s) => { s.log[3].n = 9; }], ['a log that starts at 0', (s) => { s.log.forEach((e) => { e.n -= 1; }); }], ['a log entry of an unknown type', (s) => { s.log[2].type = 'teleport'; }],
    ['a log entry with a blank cause', (s) => { s.log[2].cause = ''; }], ['a log that is not a list', (s) => { s.log = {}; }], ['sources that are not a list', (s) => { s.sources = {}; }],
    ['paths that are not a list', (s) => { s.paths = null; }]
  ];
  check(BAD.length >= 60, 'at least 60 kinds of corrupt data must be tried');
  for (const [name, f] of BAD) {
    const s = cp(good); f(s);
    let e = null; try { P.restorePaths(s); } catch (x) { e = x; }
    check(e instanceof Error && e.name === 'Error' && e.message.length > 6, 'restore must reject ' + name + (e ? ' with a plain reason (got ' + e.name + ': ' + e.message + ')' : ' (it was accepted)'));
  }
  for (const [name, v] of [['null', null], ['undefined', undefined], ['a string', 'x'], ['a number', 1], ['an array', []], ['an empty object', {}]]) {
    let e = null; try { P.restorePaths(v); } catch (x) { e = x; }
    check(e instanceof Error && e.name === 'Error', 'restore must reject ' + name);
  }
  check(P.restorePaths(cp(good)) && P.audit(P.restorePaths(cp(good))) === true, 'the unbroken snapshot must restore');
  // corrupt data that only one rule can catch, on a straight 16 x 1 strip: every other count is kept consistent
  const strip = () => {
    const X = P.createPaths({ grid: { w: 16, h: 1, cells: Array.from({ length: 16 }, () => g(0, 'grass')) }, sources: [{ id: 'd1', kind: 'delivery', kg: 400, suitable: true }, { id: 's1', kind: 'salvage', kg: 200, suitable: true }, { id: 'x1', kind: 'salvage', kg: 50, suitable: true }], cause: 'strip' });
    ok(X, 'survey', { path: 'R', from: 0, to: 6 }); ok(X, 'legalRoute', { path: 'R' }, null);
    ok(X, 'clear', { segment: 'R-1' }); ok(X, 'reserve', { segment: 'R-1', from: [{ source: 'd1', kg: 100 }, { source: 's1', kg: 60 }] });
    for (const c of [0, 1, 2, 3]) ok(X, 'spread', { segment: 'R-1', cell: c });
    return X;
  };
  check(strip().segment('R-1').state === 'spread', 'the strip fixture must hold a spread segment');
  const STRIP_BAD = [
    ['a spread segment holding the wrong amount of rubble', (s) => { seg(s, 'R-1').allot = [{ source: 'd1', kg: 100 }, { source: 's1', kg: 20 }]; s.sources[1].stock += 40; }],
    ['one source listed twice in an allotment, balance kept', (s) => { seg(s, 'R-1').allot = [{ source: 'd1', kg: 100 }, { source: 'd1', kg: 60 }]; s.sources[0].stock -= 60; s.sources[1].stock += 60; }],
    ['an allotment of zero kg', (s) => { seg(s, 'R-1').allot.push({ source: 'x1', kg: 0 }); }],
    ['a segment of five cells on a legal chain', (s) => { seg(s, 'R-1').cells.push({ cell: 4, work: 'natural', rubble: 0 }); seg(s, 'R-2').cells.shift(); }, true],
    ['a short segment that is not the last', (s) => { seg(s, 'R-2').cells.unshift({ cell: 3, work: 'natural', rubble: 0 }); seg(s, 'R-1').cells.pop(); }, true],
    ['a last segment of five cells', (s) => { seg(s, 'R-2').cells.push({ cell: 8, work: 'natural', rubble: 0 }); s.paths[0].to = 8; }, 7]
  ];
  const plainStrip = (to) => {
    const X = P.createPaths({ grid: { w: 16, h: 1, cells: Array.from({ length: 16 }, () => g(0, 'grass')) }, sources: SOURCES, cause: 'plain strip' });
    ok(X, 'survey', { path: 'R', from: 0, to: to || 6 }); ok(X, 'legalRoute', { path: 'R' }, null);
    return X;
  };
  for (const [name, f, plainOne] of STRIP_BAD) {
    const s = (plainOne ? plainStrip(plainOne === true ? 6 : plainOne) : strip()).snapshot(); f(s);
    let e = null; try { P.restorePaths(s); } catch (x) { e = x; }
    check(e instanceof Error && e.name === 'Error' && e.message.length > 6, 'restore must reject ' + name + (e ? '' : ' (it was accepted)'));
  }
  {
    const X = P.createPaths({ grid: { w: 16, h: 1, cells: Array.from({ length: 16 }, () => g(0, 'grass')) }, sources: SOURCES, cause: 'long strip' });
    ok(X, 'survey', { path: 'T', from: 0, to: 11 }); ok(X, 'legalRoute', { path: 'T' }, null);
    const s = X.snapshot();
    s.segments.push({ id: 'T-4', path: 'T', index: 4, state: 'routed', cells: [{ cell: 12, work: 'natural', rubble: 0 }], allot: [], passes: 0, reason: null });
    s.paths[0].segments.push('T-4'); s.paths[0].to = 12;
    let e = null; try { P.restorePaths(s); } catch (x) { e = x; }
    check(e instanceof Error && e.name === 'Error' && /short path/.test(e.message), 'restore must reject a path of 13 cells as longer than the short path limit');
  }
  check(P.audit(P.restorePaths(cp(good))) === true, 'audit of a good ledger must be true');
  let ea = null; try { P.audit({ snapshot: () => { const s = cp(good); s.sources[0].stock += 40; return s; } }); } catch (x) { ea = x; }
  check(ea instanceof Error && ea.name === 'Error', 'audit must throw for a ledger whose snapshot has invented rubble');
  const LR = rich();
  check(P.rubbleTotals(LR).total === 900 && P.rubbleTotals(LR).origin === 900, 'rubbleTotals must report the ledger rubble totals');
  check(J(P.rubbleTotals(LR)) === J(LR.rubble()), 'rubbleTotals must equal the ledger own rubble view');
  pass('restore rejects ' + BAD.length + ' kinds of corrupt data with a plain reason, including lost or invented rubble, log gaps and broken chains');
}

// ===================================================================== a long random-looking run
function lcg(seed) { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }
const RUN = { ok: 0, refused: 0, replays: 0, open: 0, blocked: 0, segments: 0, steps: 0, opCount: {}, seen: {} };
function randomRun(seed, steps) {
  const rnd = lcg(seed);
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const SF = ['grass', 'sand', 'bare', 'shingle'];
  const W2 = 10, H2 = 10;
  const cells = [];
  for (let i = 0; i < W2 * H2; i++) {
    const r = rnd();
    if (r < 0.1) cells.push({ slope: 3, wetness: 0, protectedHabitat: true, surface: 'grass' });
    else if (r < 0.17) cells.push({ slope: 0, wetness: 2 + Math.floor(rnd() * 2), protectedHabitat: false, surface: 'sand' });
    else if (r < 0.22) cells.push({ slope: 16 + Math.floor(rnd() * 40), wetness: 0, protectedHabitat: false, surface: 'bare' });
    else cells.push({ slope: Math.floor(rnd() * 16), wetness: Math.floor(rnd() * 2), protectedHabitat: false, surface: pick(SF) });
  }
  const L = P.createPaths({ grid: { w: W2, h: H2, cells }, sources: [{ id: 'd1', kind: 'delivery', kg: 2400, suitable: true }, { id: 's1', kind: 'salvage', kg: 1200, suitable: true }, { id: 'junk', kind: 'salvage', kg: 400, suitable: false }], cause: 'random run' });
  const grid = L.snapshot().grid;
  const NEXT = { routed: 'clear', cleared: 'reserve', reserved: 'spread', spreading: 'spread', spread: 'compact', compacted: 'open' };
  const OPSL = ['clear', 'reserve', 'spread', 'compact', 'open', 'rollback'];
  let counter = 0, okCount = 0, refusedCount = 0, replays = 0;
  const seen = { open: 0, blocked: 0, spreading: 0, compacted: 0, reserved: 0, spread: 0, routedPaths: 0 };
  const opCount = {};
  for (let step = 0; step < steps; step++) {
    let op, a, w;
    const r = rnd();
    const segs = L.segments(), ps = L.paths();
    if (r < 0.1 || ps.length === 0) {
      op = 'survey'; const from = Math.floor(rnd() * 100);
      const fx = from % 10, fy = Math.floor(from / 10);
      const tx = Math.max(0, Math.min(9, fx + Math.floor(rnd() * 7) - 3)), ty = Math.max(0, Math.min(9, fy + Math.floor(rnd() * 7) - 3));
      a = { path: rnd() < 0.1 && ps.length ? pick(ps).id : 'P' + (counter++), from, to: ty * 10 + tx };
    } else if (r < 0.2) {
      op = 'legalRoute'; const surveyed = ps.filter((p) => p.state === 'surveyed');
      a = { path: surveyed.length && rnd() < 0.8 ? pick(surveyed).id : pick(ps).id };
    } else {
      const s = segs.length && rnd() > 0.04 ? pick(segs) : { id: 'ghost', state: 'routed', cells: [{ cell: 0, rubble: 0 }] };
      op = rnd() < 0.7 && NEXT[s.state] ? NEXT[s.state] : (rnd() < 0.12 ? 'rollback' : pick(OPSL));
      a = { segment: s.id };
      if (op === 'reserve') {
        const need = s.cells.length * 40, k = rnd();
        if (k < 0.55) a.from = [{ source: 'd1', kg: need }];
        else if (k < 0.8) { const x = 40 * (1 + Math.floor(rnd() * (need / 40 - 0.001))); a.from = need > 40 ? [{ source: 'd1', kg: x }, { source: 's1', kg: need - x }] : [{ source: 's1', kg: need }]; }
        else if (k < 0.88) a.from = [{ source: 'junk', kg: need }];
        else if (k < 0.94) a.from = [{ source: 'd1', kg: need + 1 }];
        else a.from = [{ source: 'zz', kg: need }];
      }
      if (op === 'spread') { const free = s.cells.filter((c) => c.rubble === 0); a.cell = free.length && rnd() > 0.1 ? pick(free).cell : Math.floor(rnd() * 100); }
    }
    a.cause = rnd() < 0.03 ? '' : 'random step ' + step;
    if (WKEYS[op]) {
      w = Object.assign({}, WS[op]);
      if (op === 'compact') w.compactionPasses = rnd() < 0.7 ? 3 + Math.floor(rnd() * 4) : Math.floor(rnd() * 15);
      if (rnd() < 0.1) { const k = pick(Object.keys(w).filter((x) => x !== 'compactionPasses').concat(['toolAtSegment'])); if (rnd() < 0.5) delete w[k]; else w[k] = pick([false, 'true', 1, null]); }
      a.witness = w;
    }
    const before = snapOf(L), n = L.log().length;
    let err = null, res;
    try { res = L[op](a); } catch (e) { err = e; }
    opCount[op] = (opCount[op] || 0) + (err ? 0 : 1);
    if (err) {
      refusedCount++;
      check(err instanceof Error && err.name === 'Error' && err.message.length > 6, 'step ' + step + ': a refusal must be a plain Error, got ' + err.name + ': ' + err.message);
      check(snapOf(L) === before && L.log().length === n, 'step ' + step + ': a refused ' + op + ' must change nothing and log nothing');
    } else {
      okCount++;
      check(res && res.ok === true && L.log().length === n + 1, 'step ' + step + ': a successful ' + op + ' must add exactly one log entry');
      check(L.log()[n].type === { legalRoute: 'route' }[op] || L.log()[n].type === op, 'step ' + step + ': the log entry type must name the operation');
      // replay: the very same call again must be refused and change nothing
      const mid = snapOf(L);
      let again = null; try { L[op](a); } catch (e) { again = e; }
      check(again instanceof Error && snapOf(L) === mid && L.log().length === n + 1, 'step ' + step + ': repeating a successful ' + op + ' exactly must be refused and change nothing');
      replays++;
    }
    P.audit(L);
    const rub = L.rubble();
    check(rub.stock + rub.reserved + rub.onGround === 4000 && rub.origin === 4000, 'step ' + step + ': rubble must always add up to 4000, got ' + J(rub));
    if (step % 15 === 0) {
      const sn = L.snapshot();
      check(J(P.restorePaths(cp(sn)).snapshot()) === J(sn), 'step ' + step + ': a restore must be identical');
      const open = L.segments().filter((s) => s.state === 'open').reduce((t, s) => t.concat(s.cells.map((c) => c.cell)), []).sort((x, y) => x - y);
      check(J(L.finishedCells()) === J(open), 'step ' + step + ': the finished cells must be exactly the cells of the open segments');
      for (let q = 0; q < 3; q++) {
        const f = Math.floor(rnd() * 100), t = Math.floor(rnd() * 100);
        const x = L.travelRoute(f, t), base = R.planRoute(grid, f, t, {}), want = R.planRoute(grid, f, t, { finished: open });
        check(J(x) === J(want), 'step ' + step + ': travel routes must equal the planner with the open segments finished');
        if (x.ok) { check(base.ok && x.cost <= base.cost, 'step ' + step + ': finished segments must never make a route dearer'); for (const c of x.cells) check(T.isLegal(grid.cells[c]), 'a travel route must never cross illegal ground'); }
        else check(!base.ok, 'step ' + step + ': finished segments must never open a closed way');
      }
    }
    for (const s of L.segments()) { if (seen[s.state] !== undefined) seen[s.state] = Math.max(seen[s.state], 1); }
  }
  const fin = L.segments();
  RUN.ok += okCount; RUN.refused += refusedCount; RUN.replays += replays; RUN.steps += steps;
  RUN.open += fin.filter((x) => x.state === 'open').length; RUN.blocked += fin.filter((x) => x.state === 'blocked').length; RUN.segments += fin.length;
  for (const k of Object.keys(opCount)) RUN.opCount[k] = (RUN.opCount[k] || 0) + opCount[k];
  for (const k of Object.keys(seen)) RUN.seen[k] = (RUN.seen[k] || 0) + seen[k];
  for (const s2 of fin) RUN.seen['end_' + s2.state] = 1;
}
for (let k = 0; k < 8; k++) randomRun(31337 + k * 977, 400);
{
  check(RUN.open >= 30 && RUN.blocked >= 15 && RUN.segments >= 60, 'the random runs must reach open and blocked segments (open ' + RUN.open + ', blocked ' + RUN.blocked + ', segments ' + RUN.segments + ')');
  check(['open', 'blocked', 'spreading', 'compacted', 'reserved', 'spread'].every((k) => RUN.seen[k] > 0), 'the random runs must visit every segment state');
  check(['survey', 'legalRoute', 'clear', 'reserve', 'spread', 'compact', 'open', 'rollback'].every((k) => RUN.opCount[k] > 20), 'the random runs must succeed at every kind of call many times: ' + J(RUN.opCount));
  check(RUN.ok > 500 && RUN.refused > 800 && RUN.replays === RUN.ok && RUN.steps === 3200, 'the random runs must mix many successes and many refusals (' + RUN.ok + ' ok, ' + RUN.refused + ' refused)');
  pass('3200 random-looking calls on 8 islands (with wrong witnesses and bad arguments mixed in): rubble always adds up, refusals change nothing, every replay refused, restores identical');
}

// ---- legalRoute may be told to keep off more cells (the drone map keeps a route off fog); owned cells are still always avoided
{
  const g = T.makeGrid({ w: 6, h: 3, cells: Array.from({ length: 18 }, () => ({ slope: 0, wetness: 0, protectedHabitat: false, surface: 'grass' })) });
  const mk = () => { const L = P.createPaths({ grid: g, sources: [], cause: 'avoid test' }); L.survey({ path: 'a', from: 6, to: 11, cause: 'x', witness: { surveyorAtSite: true } }); return L; };
  const plain = mk().legalRoute({ path: 'a', cause: 'y' }).cells;
  check(J(plain) === J([6, 7, 8, 9, 10, 11]), 'the plain route runs straight along the row: ' + J(plain));
  const L2 = mk(), r2 = L2.legalRoute({ path: 'a', cause: 'y', avoid: [8] });
  check(!r2.cells.includes(8) && r2.cells[0] === 6 && r2.cells[r2.cells.length - 1] === 11 && r2.cells.length === 8, 'an avoided cell is kept off and the route goes round it: ' + J(r2.cells));
  const L3 = mk(), before = J(L3.snapshot());
  for (const bad of ['x', 5, [1.5], [-1], [18], [null], [[1]]]) { let e = null; try { L3.legalRoute({ path: 'a', cause: 'y', avoid: bad }); } catch (x) { e = x; } check(e && /avoid must be a list of cells/.test(e.message) && J(L3.snapshot()) === before, 'a bad avoid list ' + J(bad) + ' is refused and changes nothing'); }
  const L4 = mk(), r4 = L4.legalRoute({ path: 'a', cause: 'y', avoid: [] }); check(J(r4.cells) === J(plain), 'an empty avoid list changes nothing');
  const L5 = P.createPaths({ grid: g, sources: [], cause: 'avoid test' });
  L5.survey({ path: 'a', from: 0, to: 5, cause: 'x', witness: { surveyorAtSite: true } }); L5.legalRoute({ path: 'a', cause: 'y' });
  L5.survey({ path: 'b', from: 6, to: 11, cause: 'x', witness: { surveyorAtSite: true } }); const rb = L5.legalRoute({ path: 'b', cause: 'y', avoid: [7] });
  check(rb.cells.every((c) => c >= 6) && !rb.cells.includes(7), 'owned cells and avoided cells both stay off');
  pass('legalRoute avoid: extra cells are kept off, bad lists are refused and change nothing, owned cells are still avoided');
}

console.log('PASS: ' + groups + ' test groups passed');
