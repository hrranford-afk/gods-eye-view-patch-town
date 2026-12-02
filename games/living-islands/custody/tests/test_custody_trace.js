// Locked test: one real plank from the water to installed in the cistern frame, logged step by step,
// then the same chain with a save and restore after every single step. Do not edit to make a broken version pass.
const C = require('../custody.js');
process.on('uncaughtException', (e) => { console.error('FAIL: the test crashed: ' + (e && e.message)); process.exit(1); });
function check(ok, why) { if (!ok) { console.error('FAIL: ' + why); process.exit(1); } }
const J = (o) => JSON.stringify(o);

const W = (o) => o;
const EW = { tender: { itemSupportedOnDeck: true, tenderStable: true }, dock: { tenderAtDock: true, itemSupportedOnDock: true }, yard_bay: { bayClear: true, itemSupportedInBay: true } };
const PW = {
  approach: { routeClear: true, groundOk: true, battery: 0.9 },
  align: { anchorDistance: 0.02, orientationOk: true, jointLimitsOk: true, collisionFree: true },
  engage: { gripContact: true, toolLocked: true, supportedLoadInPlace: true },
  transfer: { poseContinuous: true, capacityOk: true, stable: true, battery: 0.8 },
  travel: { cargoAttached: true, sweptClear: true, terrainOk: true, battery: 0.7 },
  align_dest: { destinationClear: true, orientationOk: true, collisionFree: true, validSupport: true },
  lower: { destSupport: true, stableTarget: true },
  release: { destSupport: true, stableTarget: true, jawsOpen: true },
  return: { armFolded: true, noCargo: true }
};
for (const o of [EW, PW]) { Object.values(o).forEach((v) => Object.freeze(v)); Object.freeze(o); }
const adv = (p) => (L) => L.advance(Object.assign({ jobId: 'job1', phase: p, witness: W(PW[p]), cause: 'job phase ' + p }, p === 'release' ? { completionId: 'rel1' } : {}));
// each step: [name, function, expected place of plank after it (null = not yet there), expected plank stock after it]
const CHAIN = [
  ['robot', (L) => L.registerRobot({ robotId: 'rob1', tool: 'grapple', capacity: 5, cause: 'robot on duty' }), null, 0],
  ['build', (L) => L.defineBuild({ buildId: 'cistern', stages: [{ name: 'frame', sockets: { beam1: 'plank' } }, { name: 'tank', sockets: { m1: 'metal', m2: 'metal' } }], cause: 'easy cistern chosen' }), null, 0],
  ['add', (L) => L.addItem({ id: 'plank_007', kind: 'plank', mass: 2, place: 'water', cause: 'plank found floating' }), 'water', 0],
  ['to tender', (L) => L.transfer({ id: 'plank_007', to: 'tender', witness: EW.tender, cause: 'lifted onto tender deck' }), 'tender', 0],
  ['to dock', (L) => L.transfer({ id: 'plank_007', to: 'dock', witness: EW.dock, cause: 'unloaded at dock' }), 'dock', 0],
  ['to yard', (L) => L.transfer({ id: 'plank_007', to: 'yard_bay', witness: EW.yard_bay, cause: 'laid in yard bay' }), 'yard_bay', 1],
  ['reserve', (L) => L.createJob({ jobId: 'job1', itemId: 'plank_007', robotId: 'rob1', dest: 'site:cistern:beam1', cause: 'owner asked for the frame beam' }), 'yard_bay', 1],
  ['approach', adv('approach'), 'yard_bay', 1],
  ['align', adv('align'), 'yard_bay', 1],
  ['engage', adv('engage'), 'yard_bay', 1],
  ['transfer', adv('transfer'), 'gripper:rob1', 0],
  ['travel', adv('travel'), 'gripper:rob1', 0],
  ['align_dest', adv('align_dest'), 'gripper:rob1', 0],
  ['lower', adv('lower'), 'gripper:rob1', 0],
  ['release', adv('release'), 'site:cistern:beam1', 0],
  ['return', adv('return'), 'site:cistern:beam1', 0],
  ['install', (L) => L.install({ itemId: 'plank_007', completionId: 'ins1', witness: { fastened: true, poseOk: true, orientationOk: true, supported: true }, cause: 'beam bolted into frame' }), 'installed:cistern:beam1', 0],
  ['stage', (L) => L.advanceStage({ buildId: 'cistern', cause: 'frame stage complete' }), 'installed:cistern:beam1', 0]
];
const EXPECT_LOG = [
  ['robot', null, null], ['build', null, null], ['add', null, 'water'], ['transfer', 'water', 'tender'], ['transfer', 'tender', 'dock'], ['transfer', 'dock', 'yard_bay'],
  ['reserve', null, 'site:cistern:beam1'],
  ['phase', 'yard_bay', 'yard_bay', 'approach'], ['phase', 'yard_bay', 'yard_bay', 'align'], ['phase', 'yard_bay', 'yard_bay', 'engage'],
  ['phase', 'yard_bay', 'gripper:rob1', 'transfer'], ['phase', 'gripper:rob1', 'gripper:rob1', 'travel'], ['phase', 'gripper:rob1', 'gripper:rob1', 'align_dest'],
  ['phase', 'gripper:rob1', 'gripper:rob1', 'lower'], ['phase', 'gripper:rob1', 'site:cistern:beam1', 'release'], ['phase', 'site:cistern:beam1', 'site:cistern:beam1', 'return'],
  ['install', 'site:cistern:beam1', 'installed:cistern:beam1'], ['stage', null, null]
];

function runChain(restoreEach) {
  let L = C.createLedger();
  const trace = [];
  CHAIN.forEach(([name, fn, place, stock], i) => {
    fn(L);
    if (restoreEach) {
      const before = J(L.snapshot());
      L = C.restoreLedger(JSON.parse(before));
      check(J(L.snapshot()) === before, 'step ' + name + ': restore must give back an identical snapshot');
    }
    try { C.audit(L); } catch (e) { check(false, 'step ' + name + ': audit failed: ' + e.message); }
    const planks = L.items().filter((it) => it.id === 'plank_007');
    if (place === null) check(planks.length === 0, 'step ' + name + ': the plank must not exist yet');
    else {
      check(planks.length === 1, 'step ' + name + ': there must be exactly one plank_007');
      check(planks[0].place === place, 'step ' + name + ': the plank must be at ' + place + ' but is at ' + planks[0].place);
    }
    check(L.items().length === (place === null ? 0 : 1), 'step ' + name + ': there must be exactly ' + (place === null ? 0 : 1) + ' item');
    check(C.stockCounts(L).planks === stock, 'step ' + name + ': plank stock must be ' + stock + ' (items in yard_bay), it is ' + C.stockCounts(L).planks);
    check(L.log().length === i + 1, 'step ' + name + ': the log must have exactly ' + (i + 1) + ' lines');
    trace.push(name + ':' + (planks[0] ? planks[0].place : '-') + ':' + C.stockCounts(L).planks);
  });
  return { L, trace };
}

const plain = runChain(false);
const L = plain.L;
const log = L.log();
check(log.length === EXPECT_LOG.length, 'the log must have ' + EXPECT_LOG.length + ' lines, it has ' + log.length);
log.forEach((e, i) => {
  const x = EXPECT_LOG[i];
  check(e.n === i + 1, 'log line ' + (i + 1) + ' must be numbered ' + (i + 1));
  check(e.type === x[0], 'log line ' + (i + 1) + ' must be type ' + x[0] + ', it is ' + e.type);
  if (x[1] !== null) check(e.from === x[1], 'log line ' + (i + 1) + ' (' + x[0] + ') must come from ' + x[1] + ', it is ' + e.from);
  if (x[2] !== null) check(e.to === x[2], 'log line ' + (i + 1) + ' (' + x[0] + ') must go to ' + x[2] + ', it is ' + e.to);
  if (x[3]) check(e.phase === x[3], 'log line ' + (i + 1) + ' must be phase ' + x[3] + ', it is ' + e.phase);
  check(typeof e.cause === 'string' && e.cause.length > 3, 'log line ' + (i + 1) + ' must have a named cause');
  if (e.type === 'phase' || e.type === 'transfer' || e.type === 'install' || e.type === 'add' || e.type === 'reserve') check(e.item === 'plank_007', 'log line ' + (i + 1) + ' must name plank_007');
});
check(log[log.length - 1].stage === 1, 'the last log line must say stage 1');
// the custody changes, in order, are exactly these places
const moves = log.filter((e) => e.from !== undefined && e.to !== undefined && e.from !== e.to).map((e) => e.from + '>' + e.to);
check(moves.join(' ') === 'water>tender tender>dock dock>yard_bay yard_bay>gripper:rob1 gripper:rob1>site:cistern:beam1 site:cistern:beam1>installed:cistern:beam1', 'the custody moves must be exactly water, tender, dock, yard bay, gripper, site, installed in that order; got ' + moves.join(' '));
check(L.job('job1').status === 'done' && L.reservations().length === 0, 'at the end the job is done and nothing is reserved');
check(L.builds()[0].stage === 1 && L.where('plank_007') === 'installed:cistern:beam1', 'at the end the frame stage is complete and the plank is installed');
check(J(L.items()) === J([{ id: 'plank_007', kind: 'plank', mass: 2, place: 'installed:cistern:beam1' }]), 'the plank must keep its id, kind and mass through the whole chain');
console.log('PASS: single plank chain, water to installed, ' + log.length + ' log lines in order');

// same chain, save and restore after every single step (through plain JSON)
const saved = runChain(true);
check(J(saved.L.snapshot()) === J(plain.L.snapshot()), 'the chain with a restore after every step must end identical to the straight chain');
check(J(saved.L.log()) === J(plain.L.log()), 'the logs must be identical with and without restores');
check(saved.trace.join('|') === plain.trace.join('|'), 'the place and stock trace must be identical with and without restores');
console.log('PASS: same chain with save and restore after every step gives identical results (' + CHAIN.length + ' restores)');

// a replay of the release and install at the very end changes nothing, even after restore
{
  const R = C.restoreLedger(JSON.parse(J(saved.L.snapshot())));
  const before = J(R.snapshot());
  R.advance({ jobId: 'job1', phase: 'release', witness: PW.release, cause: 'late duplicate', completionId: 'rel1' });
  R.install({ itemId: 'plank_007', completionId: 'ins1', witness: { fastened: true, poseOk: true, orientationOk: true, supported: true }, cause: 'late duplicate' });
  check(J(R.snapshot()) === before, 'late duplicate completions must change nothing');
  console.log('PASS: late duplicate completions change nothing');
}

// developer trace (what the page would show beside the close-up): id, phase, place per step
console.log('TRACE ' + plain.trace.join(' -> '));
