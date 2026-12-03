// Locked test: the command layer of the drone survey (the review of "g-fix-cmd"). Pure node. Do not edit to make a broken version pass.
// Each group names a finding of that review and fails (plain "FAIL:" line) if the fault comes back. Runs every group, then exits 1 if any failed.
const D = require('../drones.js');
const T = require('../../paths/terrain.js');
const P = require('../../paths/paths.js');
let passes = 0, fails = 0;
const J = (o) => JSON.stringify(o);
function group(name, f) {
  try { f(); passes++; console.log('PASS: ' + name); } catch (e) { fails++; console.error('FAIL: ' + name + ': ' + (e && e.message || e)); }
}
const check = (ok, why) => { if (!ok) throw new Error(why); };
const N = 16, AT = { x0: 14, z0: -7, cell: 3, n: N }, PAD = { x: 38, z: 17 }, FAIR = { rain: false, wind: 0, dark: false };
const cellAt = (i, j) => j * N + i;
const mkTruth = (f) => { const t = []; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const o = Object.assign({ slope: 2, wetness: 0, protectedHabitat: false, surface: 'grass' }, f ? f(i, j) : {}); t.push({ slope: o.slope, wetness: o.wetness, protectedHabitat: o.protectedHabitat, surface: o.surface, h: 1.5, soil: { kind: 'topsoil', depthCm: 20 } }); } return t; };
const gridOf = (truth) => T.makeGrid({ w: N, h: N, cells: truth.map((t) => ({ slope: t.slope, wetness: t.wetness, protectedHabitat: t.protectedHabitat, surface: t.surface })) });
const fleetOf = (truth, n) => D.createFleet({ at: AT, pad: PAD, truth, drones: n || 2, cause: 'command test' });
const ledgerOf = (grid) => P.createPaths({ grid, sources: [], cause: 'command test' });
const untilIdle = (F, max) => { for (let t = 0; t < (max || 6000); t += 0.5) { F.advance(0.5, FAIR); if (F.drones().every((d) => d.phase === 'pad' && !d.charging) && !F.campaigns().some((c) => c.status === 'active')) return; } throw new Error('the fleet never went idle'); };
const owned = (L) => { const o = []; L.segments().forEach((s) => s.cells.forEach((c) => o.push(c.cell))); return o; };

// ---- finding 1: every route starts at the yard cell, and the first job owns it. Later routes must still be found and built.
group('F1 more than one route can be built from the yard: later routes start beside the owned yard cell, nothing is shared', () => {
  const truth = mkTruth(), grid = gridOf(truth), F = fleetOf(truth), L = ledgerOf(grid), yard = cellAt(5, 5);
  F.order({ kind: 'island', purpose: 'routes', env: FAIR }); untilIdle(F);
  const places = [{ id: 'a', name: 'A', cell: cellAt(9, 5) }, { id: 'b', name: 'B', cell: cellAt(5, 9) }, { id: 'c', name: 'C', cell: cellAt(2, 5) }, { id: 'd', name: 'D', cell: cellAt(5, 2) }];
  const r1 = F.makeJob(L, grid, yard, cellAt(9, 5)); check(r1.ok, 'the first route is built: ' + J(r1));
  const found = F.routes(yard, places.slice(1), owned(L)); check(found.length === 3, 'after the first job the other three places still have a route (' + found.length + ')');
  let n = 1;
  places.slice(1).forEach((p) => {
    const route = F.routes(yard, [p], owned(L))[0]; check(route, 'a route to ' + p.name + ' is listed');
    const r = F.makeJob(L, grid, route.from, route.to); check(r.ok, 'a route to ' + p.name + ' is built: ' + J(r));
    check(J(r.cells) === J(route.cells), 'the job is the route the list showed');
    check(r.cells.every((c) => F.isKnown(c, 'routes')), 'every cell of the job was surveyed');
    n++;
  });
  const all = owned(L); check(L.paths().length === n && new Set(all).size === all.length, 'four jobs, no cell on two paths');
  const mine = (id) => L.segments().filter((s) => s.path === id).reduce((a, s) => a.concat(s.cells.map((c) => c.cell)), []);
  ['path2', 'path3', 'path4'].forEach((id) => check(T.areNeighbours(grid, yard, mine(id)[0]), id + ' starts beside the yard cell'));
});
group('F1 the yard has four free sides: when all are taken the refusal is true', () => {
  const truth = mkTruth(), grid = gridOf(truth), F = fleetOf(truth), L = ledgerOf(grid), yard = cellAt(5, 5);
  F.order({ kind: 'island', purpose: 'routes', env: FAIR }); untilIdle(F);
  [cellAt(9, 5), cellAt(5, 9), cellAt(2, 5), cellAt(5, 2)].forEach((to) => check(F.makeJob(L, grid, yard, to).ok, 'route to ' + to));
  const r = F.makeJob(L, grid, yard, cellAt(12, 8));
  check(r.ok === false && /side of the yard/.test(r.why) && !/fog/.test(r.why), 'a fifth route is refused and says the yard sides are used: ' + J(r));
  check(F.routes(yard, [{ id: 'e', name: 'E', cell: cellAt(12, 8) }], owned(L)).length === 0, 'the list shows no route that cannot be built');
});

group('F1 the words under the route list are true: no "send drones" when the paths are used up or the ground is all surveyed', () => {
  const H = D.routeHint;
  check(H({ found: 2, jobs: 0 }).head === 'Routes the drones found', 'with routes the list is titled so');
  const first = H({ found: 0, jobs: 0, free: 3, sides: -1, reach: 200, seen: 0 }); check(/No route found yet/.test(first.head) && /Send drones to survey/.test(first.fine), 'nothing surveyed: send drones');
  const used = H({ found: 0, jobs: 4, free: 2, sides: 0, reach: 200, seen: 40 }); check(!/Send drones|yet/.test(used.head + used.fine) && /side of the yard/.test(used.fine), 'all four sides used: says so, not send drones: ' + J(used));
  const none = H({ found: 0, jobs: 3, free: 0, sides: 1, reach: 200, seen: 40 }); check(/Every place/.test(none.head) && !/Send drones/.test(none.fine), 'every place has a path: says so');
  const done = H({ found: 0, jobs: 0, free: 3, sides: -1, reach: 200, seen: 200 }); check(!/Send drones/.test(done.fine) && /surveyed/.test(done.fine), 'all in reach surveyed and still no route: the ground is the problem, not the survey');
  const truth = mkTruth(), grid = gridOf(truth), F = fleetOf(truth), L = ledgerOf(grid), yard = cellAt(5, 5);
  F.order({ kind: 'island', purpose: 'routes', env: FAIR }); untilIdle(F);
  [cellAt(9, 5), cellAt(5, 9), cellAt(2, 5), cellAt(5, 2)].forEach((to) => F.makeJob(L, grid, yard, to));
  check(D.startsOf(grid, yard, owned(L)).length === 0 && D.startsOf(grid, yard, []).length === 1, 'startsOf: no free side left after four jobs; a free yard is its own start');
});

// ---- finding 2: the list says "Surveyed all along", so Build must plan on the same surveyed ground, not on the true ground.
group('F2 Build plans on surveyed ground only: a cheaper way through fog does not refuse a route the list showed', () => {
  // rows 5 to 7 are surveyed. Their middle columns are steep (dear). Row 4 is fog and is cheap shingle: the true best way runs through fog.
  const truth = mkTruth((i, j) => (j >= 5 && j <= 7 && i >= 5 && i <= 9 ? { slope: 14 } : j === 4 && i >= 3 && i <= 11 ? { surface: 'shingle', slope: 0 } : {})), grid = gridOf(truth), F = fleetOf(truth, 3), L = ledgerOf(grid);
  const a = cellAt(4, 6), b = cellAt(10, 6);
  [4, 7, 10].forEach((i) => F.order({ kind: 'spot', purpose: 'routes', cell: cellAt(i, 6), env: FAIR })); untilIdle(F);
  check(!F.isKnown(cellAt(7, 4), 'routes') && F.isKnown(cellAt(7, 5), 'routes'), 'row 4 is fog, rows 5 to 7 are surveyed');
  const rs = F.routes(a, [{ id: 'b', name: 'B', cell: b }]); check(rs.length === 1 && rs[0].cells.every((c) => F.isKnown(c, 'routes')), 'the list shows a route over surveyed ground');
  const snap = J(L.snapshot());
  const r = F.makeJob(L, grid, a, b);
  check(r.ok === true, 'Build makes the route the list showed: ' + J(r));
  check(J(r.cells) === J(rs[0].cells), 'the job is exactly the listed route');
  check(r.cells.every((c) => F.isKnown(c, 'routes')) && J(L.snapshot()) !== snap, 'every cell of the job was surveyed by a drone');
});
group('F2 the ledger can be told to keep off cells (legalRoute avoid) and refuses a bad list', () => {
  const grid = gridOf(mkTruth()), L = ledgerOf(grid);
  L.survey({ path: 'p', from: cellAt(1, 1), to: cellAt(4, 1), cause: 'x', witness: { surveyorAtSite: true } });
  const plain = ledgerOf(grid); plain.survey({ path: 'p', from: cellAt(1, 1), to: cellAt(4, 1), cause: 'x', witness: { surveyorAtSite: true } });
  const straight = plain.legalRoute({ path: 'p', cause: 'y' }).cells;
  const bad = J(L.snapshot());
  ['x', [1.5], [-1], [999], [null]].forEach((a) => { let e = null; try { L.legalRoute({ path: 'p', cause: 'y', avoid: a }); } catch (x) { e = x; } check(e && J(L.snapshot()) === bad, 'a bad avoid list ' + J(a) + ' is refused and changes nothing'); });
  const r = L.legalRoute({ path: 'p', cause: 'y', avoid: [straight[1]] });
  check(!r.cells.includes(straight[1]) && r.cells[0] === cellAt(1, 1) && r.cells[r.cells.length - 1] === cellAt(4, 1), 'the route keeps off the listed cell');
});

// ---- finding 3: recall while drones are already flying home must not say "nothing is in the air"
group('F3 recall with drones already coming home: says so, and is not a refusal', () => {
  const truth = mkTruth(), F = fleetOf(truth);
  F.order({ kind: 'island', purpose: 'routes', env: FAIR }); F.advance(8, FAIR);
  check(F.drones().every((d) => d.phase !== 'pad'), 'both drones are in the air');
  F.advance(1, { rain: true, wind: 0, dark: false });
  check(F.drones().every((d) => d.phase === 'home' || d.phase === 'descend'), 'the rain sends them home');
  const r = F.recall(FAIR); check(r.ok === true && r.n === 0 && r.homing === 2, 'recall says they are already coming home: ' + J(r));
  const idle = fleetOf(truth), r2 = idle.recall(FAIR); check(r2.ok === false && r2.n === 0 && r2.homing === 0, 'with every drone on the pad recall is a plain no: ' + J(r2));
});
// ---- finding 5: restore must refuse impossible drones
group('F5 restore refuses a timer that never ends, a bad target, a stop off its cell, a flat battery in flight', () => {
  const truth = mkTruth(), F = fleetOf(truth);
  F.order({ kind: 'spot', purpose: 'routes', cell: cellAt(2, 2), env: FAIR }); for (let t = 0; t < 30 && !F.drones().some((d) => d.phase === 'fly'); t++) F.advance(1, FAIR);
  const snap = F.snapshot(), d0 = snap.drones.find((d) => d.phase === 'fly'), i = snap.drones.indexOf(d0);
  check(D.restoreFleet(snap).drones().length === 2, 'the honest snapshot restores');
  const bad = (name, f) => { const s = JSON.parse(J(snap)); f(s.drones[i], s); let e = null; try { D.restoreFleet(s); } catch (x) { e = x; } check(e, name + ' is refused'); };
  bad('a timer of a billion seconds', (d) => { d.left = 1e9; });
  bad('a timer of null in the air', (d) => { d.left = null; });
  bad('a target that is not a number', (d) => { d.tx = 'x'; });
  bad('a stop that is off its cell', (d) => { d.mission.stops[0].x += 20; });
  bad('a battery that cannot cover the survey', (d) => { d.phase = 'survey'; d.left = 3; d.battery = 0.17; });
  const sv = fleetOf(truth); sv.order({ kind: 'spot', purpose: 'routes', cell: cellAt(8, 6), env: FAIR }); for (let t = 0; t < 40 && !sv.drones().some((d) => d.phase === 'survey'); t++) sv.advance(1, FAIR);
  const ss = sv.snapshot(), sd = ss.drones.find((d) => d.phase === 'survey'); check(sd, 'a drone is surveying'); sd.left = 1e9; let e2 = null; try { D.restoreFleet(ss); } catch (x) { e2 = x; } check(e2, 'a survey that never ends is refused');
  const tight = JSON.parse(J(ss)), td = tight.drones.find((d) => d.phase === 'survey'); td.left = 3; td.battery = D.returnCost(Math.hypot(td.x - td.hx, td.z - td.hz), td.agl) + D.CFG.reserve + 0.001;
  let e3 = null; try { D.restoreFleet(tight); } catch (x) { e3 = x; } check(e3, 'a drone that cannot pay for the rest of its survey and the way home is refused');
  td.left = 0; D.restoreFleet(tight);
});
// ---- finding 6: a drone that was out when the sweep was ordered joins it when it lands
group('F6 a drone that was away when Survey the island was ordered joins the sweep after it lands', () => {
  const truth = mkTruth(), F = fleetOf(truth);
  check(F.order({ kind: 'spot', purpose: 'routes', cell: cellAt(8, 6), env: FAIR }).ok, 'one drone goes to a spot');
  const away = F.drones().find((d) => d.phase !== 'pad').id;
  const r = F.order({ kind: 'island', purpose: 'routes', env: FAIR }); check(r.ok && r.drones.indexOf(away) >= 0, 'the sweep counts the drone that is away: ' + J(r));
  untilIdle(F);
  const by = new Set(F.log().filter((e) => e.type === 'survey' && e.drone === away).map((e) => e.cell));
  check(by.size > 1, 'the drone that was away flew sweep spots too (' + by.size + ')');
});

// ---- finding 9: words the player reads
group('F12 the goal after a job names what the player can do: build another route, or survey more', () => {
  const g = (o) => D.nextGoal(Object.assign({ stage: 'done', dark: false, out: 0, known: 20, found: 0, jobs: 1, more: false }, o));
  check(g({ found: 2 }).id === 'D03' && /waits for a robot\./.test(g({ found: 2 }).text) && /Build another route/.test(g({ found: 2 }).text), 'with a route still to build: ' + g({ found: 2 }).text);
  check(/Survey more ground/.test(g({ more: true }).text), 'with ground left to survey: ' + g({ more: true }).text);
  check(g({}).text === 'Your path waits for a robot.', 'with nothing left, only the plain truth: ' + g({}).text);
  check(g({ out: 1, found: 2 }).id === 'D02', 'a drone in the air still comes first');
});
group('F9 the player reads "squares", never "cells", and never a raw ledger error', () => {
  const truth = mkTruth(), grid = gridOf(truth), F = fleetOf(truth), L = ledgerOf(grid);
  F.order({ kind: 'spot', purpose: 'routes', cell: cellAt(7, 7), env: FAIR }); untilIdle(F);
  F.log().forEach((e) => check(!/\bcells?\b/i.test(e.text), 'log text says squares: ' + e.text));
  const bad = { segments: () => [], paths: () => [], survey: () => { throw new Error('survey: cell 5 already belongs to segment X-1'); }, legalRoute: () => { throw new Error('x'); } };
  const r = F.makeJob(bad, grid, cellAt(6, 7), cellAt(8, 7)); check(r.ok === false && !/segment|survey:|ledger|cell/i.test(r.why), 'a ledger refusal is shown in plain words: ' + r.why);
});

console.log((fails ? 'FAILED ' + fails + ' OF ' : 'ALL ') + (passes + fails) + ' GROUPS' + (fails ? '' : ' PASSED'));
process.exit(fails ? 1 : 0);
