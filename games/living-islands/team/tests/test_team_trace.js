// Locked test: one long beam carried by two robots, logged step by step, with a save and restore after every single step.
// Runs: the full carry, a low-battery shared stop with supported lowering and later recovery, a blocked-route abort,
// and late duplicate completions. Do not edit to make a broken version pass.
const T = require('../team.js');
process.on('uncaughtException', (e) => { console.error('FAIL: the test crashed: ' + (e && e.message)); process.exit(1); });
function check(ok, why) { if (!ok) { console.error('FAIL: ' + why); process.exit(1); } }
const J = (o) => JSON.stringify(o);

const SUP = {
  approach: { distance: 0.4, battery: 0.9, tractionOk: true }, align: { anchorDistance: 0.02, jointLimitsOk: true },
  engage: { supportEngaged: true, gripContact: true, toolLocked: true }, lift: { supportEngaged: true, capacityOk: true, battery: 0.8, targetError: 0.01 },
  carry: { supportEngaged: true, cargoAttached: true, tractionOk: true, battery: 0.7, targetError: 0.01 }, align_dest: { supportEngaged: true, targetError: 0.01 },
  lower: { supportEngaged: true }, return: { armFolded: true, noCargo: true }
};
const SHR = {
  approach: { routeClear: true }, align: { orientationOk: true, collisionFree: true }, engage: { supportedLoadInPlace: true }, lift: { poseContinuous: true, stable: true, levelOk: true },
  carry: { sweptClear: true, terrainOk: true, routeClear: true, corridorWidth: 3, turnClearance: 5, commandedSpeed: 0.8 },
  align_dest: { destinationClear: true, orientationOk: true, collisionFree: true, validSupport: true }, lower: { destSupport: true, stableTarget: true, levelOk: true }, return: {}
};
function W(p, mod) { const w = Object.assign({ supports: { front: Object.assign({}, SUP[p]), rear: Object.assign({}, SUP[p]) } }, SHR[p]); if (mod) mod(w); return w; }
const LOW = { siteReachable: true, destSupport: true, stableTarget: true, supportedWhileLowering: true, siteDistance: 1 };
const REL = { destSupport: true, stableTarget: true, jawsOpen: true };
const adv = (job, p, mod) => (L) => L.advance({ jobId: job, phase: p, witness: W(p, mod), cause: 'team phase ' + p });
const stp = (job, d, mod) => (L) => L.step({ jobId: job, distance: d, witness: W('carry', mod), cause: 'carry ' + d });
const relF = (L) => L.releaseSupport({ jobId: 'job1', anchorId: 'front', completionId: 'rel_f', witness: REL, cause: 'front lets go' });
const relR = (L) => L.releaseSupport({ jobId: 'job1', anchorId: 'rear', completionId: 'rel_r', witness: REL, cause: 'rear lets go' });
const ret = (L) => L.advance({ jobId: 'job1', phase: 'return', witness: W('return'), completionId: 'ret1', cause: 'robots return' });

const SETUP = [
  ['site yard', (L) => L.defineSite({ siteId: 'yard_bay', cause: 'yard bay exists' }), null],
  ['site rest', (L) => L.defineSite({ siteId: 'rest_a', cause: 'rest bay exists' }), null],
  ['site trestle', (L) => L.defineSite({ siteId: 'trestle', cause: 'trestle exists' }), null],
  ['robot r1', (L) => L.registerCarrier({ carrierId: 'r1', tool: 'saddle', capacity: 5, maxSpeed: 1, cause: 'robot one on duty' }), null],
  ['robot r2', (L) => L.registerCarrier({ carrierId: 'r2', tool: 'saddle', capacity: 5, maxSpeed: 0.8, cause: 'robot two on duty' }), null],
  ['robot r3', (L) => L.registerCarrier({ carrierId: 'r3', tool: 'grapple', capacity: 5, maxSpeed: 1, cause: 'robot three on duty' }), null],
  ['beam', (L) => L.addLoad({ loadId: 'beam1', kind: 'beam', mass: 4, length: 4, width: 0.4, place: 'yard_bay', anchors: { front: { offset: -1.5, share: 0.5 }, rear: { offset: 1.5, share: 0.5 } }, cause: 'long beam in the yard' }), 'yard_bay'],
  ['reserve', (L) => L.createTeamJob({ jobId: 'job1', loadId: 'beam1', assign: { front: 'r1', rear: 'r2' }, dest: 'trestle', route: { length: 10, turns: 1 }, cause: 'owner asks for the trestle beam' }), 'yard_bay']
];
const CARRY = [
  ['approach', adv('job1', 'approach'), 'yard_bay'], ['align', adv('job1', 'align'), 'yard_bay'], ['engage', adv('job1', 'engage'), 'yard_bay'],
  ['lift', adv('job1', 'lift'), 'team:job1'], ['start carry', adv('job1', 'carry'), 'team:job1'],
  ['step 1', stp('job1', 4), 'team:job1'], ['step 2', stp('job1', 6), 'team:job1'],
  ['align_dest', adv('job1', 'align_dest'), 'team:job1'], ['lower', adv('job1', 'lower'), 'trestle'],
  ['release front', relF, 'trestle'], ['release rear', relR, 'trestle'], ['return', ret, 'trestle']
];
const LOWBAT = [
  ['approach', adv('job1', 'approach'), 'yard_bay'], ['align', adv('job1', 'align'), 'yard_bay'], ['engage', adv('job1', 'engage'), 'yard_bay'],
  ['lift', adv('job1', 'lift'), 'team:job1'], ['start carry', adv('job1', 'carry'), 'team:job1'], ['step 1', stp('job1', 4), 'team:job1'],
  ['fault', (L) => L.reportFault({ jobId: 'job1', carrierId: 'r2', fault: 'battery', witness: { battery: 0.04 }, cause: 'robot two battery nearly flat' }), 'team:job1'],
  ['lower to support', (L) => L.lowerToSupport({ jobId: 'job1', siteId: 'rest_a', witness: LOW, cause: 'set the beam down on rest bay' }), 'rest_a'],
  ['secure', (L) => L.secureLoad({ jobId: 'job1', witness: { loadSecured: true, stableTarget: true }, cause: 'beam chocked on rest bay' }), 'rest_a'],
  ['recover with r3', (L) => L.recoverJob({ jobId: 'job1', assign: { front: 'r1', rear: 'r3' }, route: { length: 6, turns: 0 }, cause: 'robot three takes the rear' }), 'rest_a'],
  ['approach again', adv('job1', 'approach'), 'rest_a'], ['align again', adv('job1', 'align'), 'rest_a'], ['engage again', adv('job1', 'engage'), 'rest_a'],
  ['lift again', adv('job1', 'lift'), 'team:job1'], ['start carry again', adv('job1', 'carry', (w) => { w.commandedSpeed = 1; }), 'team:job1'],
  ['step 3', stp('job1', 6, (w) => { w.commandedSpeed = 1; }), 'team:job1'],
  ['align_dest', adv('job1', 'align_dest'), 'team:job1'], ['lower', adv('job1', 'lower'), 'trestle'],
  ['release front', relF, 'trestle'], ['release rear', relR, 'trestle'], ['return', ret, 'trestle']
];
const BLOCKED = [
  ['approach', adv('job1', 'approach'), 'yard_bay'], ['align', adv('job1', 'align'), 'yard_bay'], ['engage', adv('job1', 'engage'), 'yard_bay'],
  ['lift', adv('job1', 'lift'), 'team:job1'], ['start carry', adv('job1', 'carry'), 'team:job1'], ['step 1', stp('job1', 3), 'team:job1'],
  ['blocked step refused', (L) => { let err = null; try { stp('job1', 1, (w) => { w.sweptClear = false; })(L); } catch (e) { err = e; } check(err && /route is not clear/.test(err.message), 'the blocked step must be refused with a readable reason'); }, 'team:job1'],
  ['abort with set-down', (L) => L.abortJob({ jobId: 'job1', siteId: 'rest_a', witness: LOW, cause: 'route blocked by a fallen tree' }), 'rest_a'],
  ['new job later', (L) => L.createTeamJob({ jobId: 'job2', loadId: 'beam1', assign: { front: 'r3', rear: 'r1' }, dest: 'trestle', route: { length: 8, turns: 0 }, cause: 'another route is open now' }), 'rest_a']
];

// run a chain; after each step optionally save and restore through plain JSON; verify the beam, the log and the audit every step
function runChain(chain, restoreEach) {
  let L = T.createTeamLedger();
  const trace = [];
  chain.forEach(([name, fn, place]) => {
    const before = L.log().length;
    fn(L);
    if (restoreEach) {
      const snap = J(L.snapshot());
      L = T.restoreTeamLedger(JSON.parse(snap));
      check(J(L.snapshot()) === snap, 'step ' + name + ': restore must give back an identical snapshot');
    }
    try { T.audit(L); } catch (e) { check(false, 'step ' + name + ': audit failed: ' + e.message); }
    const beams = L.loads().filter((l) => l.id === 'beam1');
    if (place === null) check(beams.length === 0, 'step ' + name + ': the beam must not exist yet');
    else {
      check(beams.length === 1 && L.loads().length === 1, 'step ' + name + ': there must be exactly one beam');
      check(beams[0].place === place, 'step ' + name + ': the beam must be at ' + place + ' but is at ' + beams[0].place);
    }
    check(L.log().every((e, k) => e.n === k + 1), 'step ' + name + ': the log must stay gapless');
    check(L.log().length >= before, 'step ' + name + ': the log never shrinks');
    trace.push(name + ':' + (beams[0] ? beams[0].place : '-') + ':' + L.reservations().length);
  });
  return { L, trace };
}
function both(label, chain) {
  const plain = runChain(chain, false), saved = runChain(chain, true);
  check(J(saved.L.snapshot()) === J(plain.L.snapshot()), label + ': the run with a restore after every step must end identical to the straight run');
  check(J(saved.L.log()) === J(plain.L.log()), label + ': the logs must be identical with and without restores');
  check(saved.trace.join('|') === plain.trace.join('|'), label + ': the beam and reservation trace must be identical');
  console.log('PASS: ' + label + ' (' + chain.length + ' steps, restored after every one, identical results)');
  return plain;
}

// ---- 1. the full two-robot beam carry ----
const full = both('full two-robot beam carry', SETUP.concat(CARRY));
{
  const L = full.L, log = L.log();
  check(L.job('job1').status === 'done' && L.reservations().length === 0 && L.where('beam1') === 'trestle', 'at the end the job is done, nothing is reserved, the beam is on the trestle');
  const custody = log.filter((e) => e.type === 'phase' && e.from !== e.to).map((e) => e.from + '>' + e.to);
  check(custody.join(' ') === 'yard_bay>team:job1 team:job1>trestle', 'the only custody moves are into the team and onto the trestle, got ' + custody.join(' '));
  const phases = log.filter((e) => e.type === 'phase').map((e) => e.phase);
  check(phases.join() === 'approach,align,engage,lift,carry,align_dest,lower,return', 'the phases happen in order, got ' + phases.join());
  check(log.filter((e) => e.type === 'step').map((e) => e.to).join() === '4,10', 'two carry steps reach 4 then 10');
  check(J(L.loads().map((l) => [l.id, l.mass, l.length])) === J([['beam1', 4, 4]]), 'the beam keeps its id, mass and length');
  check(L.delivered().length === 1, 'one delivery');
  check(log.length === 20, 'the log has exactly one line for each of the 20 steps, it has ' + log.length);
  console.log('PASS: full carry log: custody moves, phase order, steps, one delivery');
}
// late duplicate completions: replay after a restore at the end changes nothing
{
  let L = T.createTeamLedger();
  SETUP.concat(CARRY).forEach(([, fn]) => { fn(L); L = T.restoreTeamLedger(JSON.parse(J(L.snapshot()))); });
  const snap = J(L.snapshot());
  for (const [id, call] of [['rel_f', relF], ['rel_r', relR], ['ret1', ret]]) {
    const r = call(L);
    check(r.replayed === true && J(L.snapshot()) === snap, 'replaying completion ' + id + ' must change nothing');
    check(L.delivered().length === 1 && L.loads().length === 1, 'replaying completion ' + id + ' must give no second credit and no second beam');
  }
  console.log('PASS: every completion id replays without effect, even after a restore');
}

// ---- 2. low battery shared stop, supported lowering, later recovery ----
const low = both('low-battery shared stop, supported lowering and later recovery', SETUP.concat(LOWBAT));
{
  const L = low.L, log = L.log();
  const types = log.map((e) => e.type);
  for (const t of ['fault', 'setdown', 'secure', 'recover']) check(types.indexOf(t) >= 0, 'the log must contain a ' + t + ' line');
  const sd = log.find((e) => e.type === 'setdown');
  check(sd.to === 'rest_a' && sd.progress === 4 && sd.phase === 'carry' && sd.from === 'team:job1', 'the set-down line records the exact place, progress and phase');
  const f = log.find((e) => e.type === 'fault');
  check(f.carrier === 'r2' && f.fault === 'battery' && f.at === 'team:job1' && f.anchor === 'rear', 'the fault line names the robot and the beam still supported by the team');
  check(L.job('job1').status === 'done' && L.job('job1').recoveries === 1 && L.where('beam1') === 'trestle' && L.loads().length === 1 && L.delivered().length === 1, 'the recovered job delivers the same single beam once');
  const custody = log.filter((e) => (e.type === 'phase' || e.type === 'setdown') && e.from !== e.to).map((e) => e.from + '>' + e.to);
  check(custody.join(' ') === 'yard_bay>team:job1 team:job1>rest_a rest_a>team:job1 team:job1>trestle', 'the beam moved yard, team, rest, team, trestle and nowhere else; got ' + custody.join(' '));
  console.log('PASS: low-battery log: fault, set-down place, secure, recover, one delivery');
}
// stopped and supported until rescue (before lowering): saved and restored, then resumed
{
  let L = T.createTeamLedger();
  SETUP.concat(LOWBAT.slice(0, 7)).forEach(([, fn]) => { fn(L); L = T.restoreTeamLedger(JSON.parse(J(L.snapshot()))); });
  check(L.job('job1').status === 'paused' && L.where('beam1') === 'team:job1' && L.reservations().length === 1, 'after the fault and a restore the team is still paused, supporting the beam, reservation kept');
  let err = null; try { stp('job1', 1)(L); } catch (e) { err = e; }
  check(err && /paused/.test(err.message), 'a paused team must refuse to move');
  const rw = { supports: { front: { tractionOk: true, battery: 0.6, supportEngaged: true }, rear: { tractionOk: true, battery: 0.6, supportEngaged: true } }, faultCleared: true };
  L.resume({ jobId: 'job1', witness: rw, cause: 'battery swapped by rescue' });
  L = T.restoreTeamLedger(JSON.parse(J(L.snapshot())));
  stp('job1', 6)(L);
  adv('job1', 'align_dest')(L); adv('job1', 'lower')(L);
  check(L.where('beam1') === 'trestle' && L.job('job1').phase === 'lower', 'after a rescue the same carry completes without any set-down');
  console.log('PASS: stopped and supported until rescue, restored, resumed, carry completes');
}

// ---- 3. blocked-route abort ----
const blocked = both('blocked-route abort with safe set-down and a later job', SETUP.concat(BLOCKED));
{
  const L = blocked.L;
  check(L.job('job1').status === 'aborted' && L.where('beam1') === 'rest_a' && L.job('job2').source === 'rest_a' && L.reservations().length === 1 && L.reservations()[0].jobId === 'job2', 'the first job is aborted, the beam rests at rest_a, a later job holds the only reservation');
  const ab = L.log().find((e) => e.type === 'abort');
  check(ab.from === 'team:job1' && ab.to === 'rest_a' && ab.phase === 'carry', 'the abort line records where the beam was set down');
  console.log('PASS: blocked-route abort log: where the beam was set down, later job starts there');
}

console.log('TRACE ' + full.trace.join(' -> '));
console.log('ALL OK: trace groups passed');
