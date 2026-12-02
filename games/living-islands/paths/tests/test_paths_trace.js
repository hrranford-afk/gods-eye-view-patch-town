// Trace test: one full path job, survey to open, with the exact rubble in every reservoir and the exact travel cost
// after every step, then the same chain with a save and restore after every step, then a restore from every step
// followed by the rest of the chain, for both endings (the second segment opens, or it fails and is rolled back).
// Do not edit to make a broken version pass.
const T = require('./../terrain.js');
const R = require('./../route.js');
const P = require('./../paths.js');
process.on('uncaughtException', (e) => { console.error('FAIL: the test crashed: ' + (e && e.message)); process.exit(1); });
function check(ok, why) { if (!ok) { console.error('FAIL: ' + why); process.exit(1); } }
const J = (o) => JSON.stringify(o);
const cp = (o) => JSON.parse(JSON.stringify(o));
function throws(fn) { try { fn(); } catch (e) { return e; } return null; }

const W = {
  survey: { surveyorAtSite: true }, clear: { toolAtSegment: true, routeClear: true }, reserve: { rubbleAtSite: true },
  spread: { toolAtSegment: true, routeClear: true }, compact: { toolAtSegment: true, compactionPasses: 4 }, open: { routeClear: true }, rollback: { rubbleGatheredBack: true }
};
Object.values(W).forEach(Object.freeze); Object.freeze(W);

const g = (slope, surface) => ({ slope, wetness: 0, protectedHabitat: false, surface });
const CELLS = [];
for (let i = 0; i < 24; i++) CELLS.push(g(0, 'grass'));
CELLS[7] = { slope: 0, wetness: 0, protectedHabitat: true, surface: 'grass' };
CELLS[9] = { slope: 0, wetness: 3, protectedHabitat: false, surface: 'grass' };
CELLS[15] = g(30, 'bare');
CELLS[2] = g(0, 'bare');
const GRID = { w: 6, h: 4, cells: CELLS };
const SOURCES = [{ id: 'd1', kind: 'delivery', kg: 400, suitable: true }, { id: 's1', kind: 'salvage', kg: 200, suitable: true }];
const ROUTE = [0, 1, 2, 3, 4, 5];

// each step: [name, call, expected [stock, reserved, onGround], expected route cost along cells 0..5, expected log type]
const COMMON = [
  ['create', () => P.createPaths({ grid: GRID, sources: SOURCES, cause: 'work island' }), [600, 0, 0], 19, 'create'],
  ['survey', (L) => L.survey({ path: 'A', from: 0, to: 5, witness: W.survey, cause: 'walk the line' }), [600, 0, 0], 19, 'survey'],
  ['route', (L) => L.legalRoute({ path: 'A', cause: 'plan round the dune' }), [600, 0, 0], 19, 'route'],
  ['clear 1', (L) => L.clear({ segment: 'A-1', witness: W.clear, cause: 'blade over the first stretch' }), [600, 0, 0], 19, 'clear'],
  ['clear 2', (L) => L.clear({ segment: 'A-2', witness: W.clear, cause: 'blade over the second stretch' }), [600, 0, 0], 19, 'clear'],
  ['reserve 1', (L) => L.reserve({ segment: 'A-1', from: [{ source: 'd1', kg: 100 }, { source: 's1', kg: 60 }], witness: W.reserve, cause: 'delivery and heap at the site' }), [440, 160, 0], 19, 'reserve'],
  ['reserve 2', (L) => L.reserve({ segment: 'A-2', from: [{ source: 'd1', kg: 80 }], witness: W.reserve, cause: 'rest of the delivery' }), [360, 240, 0], 19, 'reserve'],
  ['spread 0', (L) => L.spread({ segment: 'A-1', cell: 0, witness: W.spread, cause: 'rake rubble on the first cell' }), [360, 200, 40], 19, 'spread'],
  ['spread 1', (L) => L.spread({ segment: 'A-1', cell: 1, witness: W.spread, cause: 'next cell' }), [360, 160, 80], 19, 'spread'],
  ['spread 2', (L) => L.spread({ segment: 'A-1', cell: 2, witness: W.spread, cause: 'next cell' }), [360, 120, 120], 19, 'spread'],
  ['spread 3', (L) => L.spread({ segment: 'A-1', cell: 3, witness: W.spread, cause: 'last cell of the stretch' }), [360, 80, 160], 19, 'spread'],
  ['compact 1', (L) => L.compact({ segment: 'A-1', witness: W.compact, cause: 'tamper over the stretch, four passes' }), [360, 80, 160], 19, 'compact'],
  ['open 1', (L) => L.open({ segment: 'A-1', witness: W.open, cause: 'first stretch walked and clear' }), [360, 80, 160], 14, 'open'],
  ['spread 4', (L) => L.spread({ segment: 'A-2', cell: 4, witness: W.spread, cause: 'rake rubble' }), [360, 40, 200], 14, 'spread'],
  ['spread 5', (L) => L.spread({ segment: 'A-2', cell: 5, witness: W.spread, cause: 'rake rubble' }), [360, 0, 240], 14, 'spread'],
  ['compact 2', (L) => L.compact({ segment: 'A-2', witness: W.compact, cause: 'tamper over the second stretch' }), [360, 0, 240], 14, 'compact']
];
const ENDINGS = {
  opened: [['open 2', (L) => L.open({ segment: 'A-2', witness: W.open, cause: 'second stretch walked and clear' }), [360, 0, 240], 10, 'open']],
  failed: [['rollback 2', (L) => L.rollback({ segment: 'A-2', witness: W.rollback, cause: 'frost split the new surface' }), [440, 0, 160], 14, 'rollback']]
};
const expectFinished = { opened: ROUTE, failed: [0, 1, 2, 3] };

function check1(L, step, ending) {
  const [name, , exp, cost, type] = step;
  const r = L.rubble();
  check(J([r.stock, r.reserved, r.onGround]) === J(exp) && r.origin === 600 && r.total === 600, ending + ' / ' + name + ': rubble must be stock/reserved/ground ' + J(exp) + ' of 600, got ' + J(r));
  check(J(L.travelCost(ROUTE)) === J({ ok: true, cost }), ending + ' / ' + name + ': the route along the top must cost ' + cost + ', got ' + J(L.travelCost(ROUTE)));
  check(L.log()[L.log().length - 1].type === type && L.log().every((e, i) => e.n === i + 1), ending + ' / ' + name + ': the last log entry must be a ' + type + ' and the numbering gapless');
  P.audit(L);
}
for (const ending of Object.keys(ENDINGS)) {
  const STEPS = COMMON.concat(ENDINGS[ending]);
  // 1. straight through, exact numbers after each step
  let L;
  STEPS.forEach((st, i) => { if (i === 0) L = st[1](); else st[1](L); check1(L, st, ending); });
  check(L.log().length === STEPS.length, ending + ': the log must hold one entry per step');
  check(J(L.finishedCells()) === J(expectFinished[ending]), ending + ': the finished cells must be ' + J(expectFinished[ending]) + ' got ' + J(L.finishedCells()));
  const end = J(L.snapshot());
  // a finished step cannot be done again
  for (const [i, st] of STEPS.entries()) { if (i < 1) continue; const e = throws(() => st[1](L)); check(e instanceof Error && e.name === 'Error' && J(L.snapshot()) === end, ending + ' / ' + st[0] + ': doing the same step again must be refused and change nothing'); }
  // 2. a save and restore after every step, 3. a restore from every step, then the rest
  let M;
  STEPS.forEach((st, i) => {
    if (i === 0) M = st[1](); else st[1](M);
    const saved = M.snapshot();
    const back = P.restorePaths(cp(saved));
    check(J(back.snapshot()) === J(saved), ending + ' / ' + st[0] + ': a restore must give the same ledger');
    check1(back, st, ending);
    for (let j = i + 1; j < STEPS.length; j++) STEPS[j][1](back);
    check(J(back.snapshot()) === end, ending + ': a restore after ' + st[0] + ' followed by the rest must end exactly like the straight run');
    M = P.restorePaths(cp(saved));
  });
  check(J(M.snapshot()) === end, ending + ': a save and restore after every step must end exactly like the straight run');
}
// the same chain on a wetland detour: the route must go round, and the costs follow the detour, not the straight line
{
  const cells = CELLS.map((c) => Object.assign({}, c));
  cells[3] = { slope: 0, wetness: 2, protectedHabitat: false, surface: 'grass' };
  const L = P.createPaths({ grid: { w: 6, h: 4, cells }, sources: SOURCES, cause: 'detour island' });
  L.survey({ path: 'A', from: 0, to: 5, witness: W.survey, cause: 'walk the line' });
  const r = L.legalRoute({ path: 'A', cause: 'plan round the wetland' });
  check(r.cells.indexOf(3) < 0 && r.cells[0] === 0 && r.cells[r.cells.length - 1] === 5 && T.chainLegality(L.snapshot().grid, r.cells).ok, 'the route must go round the wet cell on legal ground');
  check(r.cost === R.routeCost(L.snapshot().grid, r.cells).cost, 'the route cost must match the cost query');
  check(L.travelCost(ROUTE).ok === false && /wetland/.test(L.travelCost(ROUTE).reason), 'the straight line stays closed because it crosses the wetland');
}
console.log('PASS: trace: both endings, exact rubble and travel cost after every step, save and restore after every step, restore from every step then the rest, a wetland detour');
