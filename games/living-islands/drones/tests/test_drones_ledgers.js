// Locked test: a drone's survey is the witness the paths ledger and the soil ledger ask for. Needs ../drones.js, ../../paths/*.js and ../../soil/soil.js.
const D = require('../drones.js');
const T = require('../../paths/terrain.js');
const P = require('../../paths/paths.js');
const Soil = require('../../soil/soil.js');
process.on('uncaughtException', (e) => { console.error('FAIL: the test crashed: ' + (e && e.stack || e)); process.exit(1); });
function check(ok, why) { if (!ok) { console.error('FAIL: ' + why); process.exit(1); } }
let passes = 0; const pass = (m) => { passes++; console.log('PASS: ' + m); };
const J = (o) => JSON.stringify(o);
const throws = (f) => { try { f(); } catch (e) { return e.message; } return null; };
const N = 16, AT = { x0: 14, z0: -7, cell: 3, n: N }, PAD = { x: 38, z: 17 }, FAIR = { rain: false, wind: 0, dark: false };
const TRUTH = []; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) TRUTH.push({ slope: (i + j) % 6 === 0 ? 7 : 2, wetness: j >= 13 ? 3 : 0, protectedHabitat: false, surface: 'grass', h: j >= 13 ? 0.1 : 1.5, soil: { kind: j % 2 ? 'sand' : 'topsoil', depthCm: 10 + i } });
const GRID = T.makeGrid({ w: N, h: N, cells: TRUTH.map((t) => ({ slope: t.slope, wetness: t.wetness, protectedHabitat: t.protectedHabitat, surface: t.surface })) });
const cellAt = (i, j) => j * N + i;
const fleet = () => D.createFleet({ at: AT, pad: PAD, truth: TRUTH, cause: 'ledger test' });
const ledger = () => P.createPaths({ grid: GRID, sources: [], cause: 'drone ledger test' });
const idle = (F) => { for (let t = 0; t < 3000; t += 0.5) { F.advance(0.5, FAIR); if (F.drones().every((d) => d.phase === 'pad') && !F.campaigns().some((c) => c.status === 'active')) return; } };

// ---------- the paths ledger ----------
{
  const L = ledger(), F = fleet(), snap0 = J(L.snapshot());
  const r0 = F.makeJob(L, GRID, cellAt(5, 5), cellAt(9, 5));
  check(r0.ok === false && /still in the fog/.test(r0.why) && J(L.snapshot()) === snap0, 'before any survey no job is made and the ledger is untouched: ' + J(r0));
  check(throws(() => L.survey({ path: 'p1', from: cellAt(5, 5), to: cellAt(9, 5), cause: 'a player tapped', witness: {} })) !== null && J(L.snapshot()) === snap0, 'the ledger itself refuses a survey with no witness (the witness matters)');
  // two drones survey two spots, but the way between them is partly fog
  F.order({ kind: 'spot', purpose: 'routes', cell: cellAt(4, 5), env: FAIR }); F.order({ kind: 'spot', purpose: 'routes', cell: cellAt(10, 5), env: FAIR }); idle(F);
  const r1 = F.makeJob(L, GRID, cellAt(4, 5), cellAt(10, 5));
  check(r1.ok === false && /still in the fog/.test(r1.why) && J(L.snapshot()) === snap0, 'the two ends are surveyed but the middle is fog: refused, and the ledger is untouched');
  // survey the middle too
  F.order({ kind: 'spot', purpose: 'routes', cell: cellAt(7, 5), env: FAIR }); idle(F);
  const r2 = F.makeJob(L, GRID, cellAt(4, 5), cellAt(10, 5));
  check(r2.ok === true && r2.path === 'path1' && r2.cells.length === 7 && r2.by.length >= 1, 'with the whole route surveyed a job is made: ' + J(r2));
  check(L.paths().length === 1 && L.paths()[0].state === 'routed' && L.segments().every((s) => s.state === 'routed'), 'the job is in the ledger, routed, waiting: nothing is cleared, spread or opened');
  r2.cells.forEach((k) => check(F.isKnown(k, 'routes'), 'every cell of the job was surveyed by a drone (cell ' + k + ')'));
  const lg = L.log(); check(/A drone surveyed this route: D\d/.test(lg[lg.length - 2].cause), 'the ledger cause names the drone: ' + lg[lg.length - 2].cause);
  check(L.log().length === 3 && L.log().every((e, i) => e.n === i + 1), 'the ledger log has create, survey and route with no gaps');
  const r3 = F.makeJob(L, GRID, cellAt(4, 5), cellAt(10, 5)); check(r3.ok === false && /on a path already/.test(r3.why), 'the same route twice is refused: it is on a path already');
  const Rt = require('../../paths/route.js'); check(L.travelCost(r2.cells).cost === Rt.routeCost(GRID, r2.cells).cost, 'no speed bonus: a routed segment is not finished, so the ledger prices it as untouched ground');
  pass('paths ledger: a job is made only from a route a drone surveyed end to end; fog on the way refuses and leaves the ledger untouched; the cause names the drone');
}
{
  const L = ledger(), F = fleet(); F.order({ kind: 'island', purpose: 'routes', env: FAIR }); idle(F);
  const tooLong = F.makeJob(L, GRID, cellAt(1, 1), cellAt(14, 11)); check(tooLong.ok === false && /Too far\. A path is up to 12 steps\./.test(tooLong.why), 'a route longer than 12 steps is refused with the ledger limit: ' + J(tooLong));
  const wet = F.makeJob(L, GRID, cellAt(4, 5), cellAt(5, 14)); check(wet.ok === false && L.paths().length === 0, 'a route into standing water is refused and nothing is made');
  const ok = F.makeJob(L, GRID, cellAt(5, 5), cellAt(9, 7)); check(ok.ok && L.paths().length === 1, 'after a full sweep a short route is built');
  const snap = L.snapshot(); const R2 = P.restorePaths(snap); check(J(R2.snapshot()) === J(snap), 'the ledger with a drone job restores identically');
  pass('paths ledger after a sweep: too long and wet routes are refused, a short one is built, the ledger restores');
}

// ---------- the soil ledger ----------
{
  const F = fleet(); F.order({ kind: 'spot', purpose: 'soil', cell: cellAt(7, 7), env: FAIR }); idle(F);
  const block = []; for (let j = 6; j <= 8; j++) for (let i = 6; i <= 8; i++) block.push(cellAt(i, j));
  const cells = block.map((k) => ({ mass: F.soilMass(k) }));
  check(cells.every((c) => c.mass && c.mass.bedrock === 1300), 'the nine sampled cells give soil ledger cells');
  const patch = Soil.createPatch({ w: 3, h: 3, cells, cause: 'drone soil samples' });
  const total = Soil.totalMass(patch), want = cells.reduce((a, c) => a + Object.values(c.mass).reduce((x, y) => x + y, 0), 0);
  check(total === want, 'the patch holds exactly the mass the samples said (' + total + ' kg)');
  const wit = F.soilWitness(block[4]); check(wit.ok, 'the centre cell has a soil witness');
  const sweepCell = 4, before = J(patch.snapshot());
  check(throws(() => patch.scoop({ sweep: [{ cell: sweepCell, kg: 20 }], witness: { toolTouchesGround: true, withinReach: true }, cause: 'no drone fact' })) !== null && J(patch.snapshot()) === before, 'the soil ledger refuses a scoop without the groundExcavatable witness');
  const r = patch.scoop({ sweep: [{ cell: sweepCell, kg: 20 }], witness: Object.assign({}, wit.witness, { toolTouchesGround: true, withinReach: true }), cause: 'scoop on a surveyed cell' });
  check(r && patch.log().length === 2 && Soil.totalMass(patch) === total, 'with the drone fact and the tool facts the scoop works and mass is conserved');
  check(F.soilMass(cellAt(0, 0)) === null, 'a cell no drone sampled gives no soil cell: no sample, no soil data');
  pass('soil ledger: drone samples become soil cells with the sampled mass; the drone supplies the groundExcavatable witness only; the tool facts stay with the physical layer');
}
console.log('ALL ' + passes + ' GROUPS PASSED');
