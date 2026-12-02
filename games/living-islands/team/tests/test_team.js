// Locked test for the team carry ledger (team.js). Do not edit to make a broken version pass.
const T = require('../team.js');
process.on('uncaughtException', (e) => { console.error('FAIL: the test crashed: ' + (e && e.message)); process.exit(1); });
function check(ok, why) { if (!ok) { console.error('FAIL: ' + why); process.exit(1); } }
const J = (o) => JSON.stringify(o);
let passes = 0;
function pass(msg) { passes++; console.log('PASS: ' + msg); }

check(T && typeof T.createTeamLedger === 'function' && typeof T.restoreTeamLedger === 'function' && typeof T.audit === 'function' && typeof T.sweptWidth === 'function', 'createTeamLedger, restoreTeamLedger, audit and sweptWidth must be exported');

function deepFreeze(o) { if (o && typeof o === 'object') { Object.values(o).forEach(deepFreeze); Object.freeze(o); } return o; }
// ---------- good witnesses (built fresh, frozen: the ledger must never write to a witness it is given) ----------
const SUP = {
  approach: { distance: 0.5, battery: 0.9, tractionOk: true },
  align: { anchorDistance: 0.01, jointLimitsOk: true },
  engage: { supportEngaged: true, gripContact: true, toolLocked: true },
  lift: { supportEngaged: true, capacityOk: true, battery: 0.8, targetError: 0.01 },
  carry: { supportEngaged: true, cargoAttached: true, tractionOk: true, battery: 0.7, targetError: 0.01 },
  align_dest: { supportEngaged: true, targetError: 0.01 },
  lower: { supportEngaged: true },
  return: { armFolded: true, noCargo: true },
  resume: { tractionOk: true, battery: 0.5, supportEngaged: true }
};
const SHR = {
  approach: { routeClear: true }, align: { orientationOk: true, collisionFree: true }, engage: { supportedLoadInPlace: true },
  lift: { poseContinuous: true, stable: true, levelOk: true },
  carry: { sweptClear: true, terrainOk: true, routeClear: true, corridorWidth: 3, turnClearance: 5, commandedSpeed: 0.8 },
  align_dest: { destinationClear: true, orientationOk: true, collisionFree: true, validSupport: true },
  lower: { destSupport: true, stableTarget: true, levelOk: true }, return: {}, resume: { faultCleared: true }
};
function W(phase, mod) {
  const w = Object.assign({ supports: { front: Object.assign({}, SUP[phase]), rear: Object.assign({}, SUP[phase]) } }, SHR[phase]);
  if (mod) mod(w);
  return deepFreeze(w);
}
const LOWER_W = () => deepFreeze({ siteReachable: true, destSupport: true, stableTarget: true, supportedWhileLowering: true, siteDistance: 1 });
const REL_W = () => deepFreeze({ destSupport: true, stableTarget: true, jawsOpen: true });
const BEAM = { loadId: 'beam1', kind: 'beam', mass: 4, length: 4, width: 0.4, place: 'yard_bay', anchors: { front: { offset: -1.5, share: 0.5 }, rear: { offset: 1.5, share: 0.5 } } };

function world() {
  const L = T.createTeamLedger();
  L.registerCarrier({ carrierId: 'r1', tool: 'saddle', capacity: 5, maxSpeed: 1.0, cause: 'robot one arrives' });
  L.registerCarrier({ carrierId: 'r2', tool: 'saddle', capacity: 5, maxSpeed: 0.8, cause: 'robot two arrives' });
  L.registerCarrier({ carrierId: 'r3', tool: 'saddle', capacity: 5, maxSpeed: 1.0, cause: 'robot three arrives' });
  L.registerCarrier({ carrierId: 'rj', tool: 'jaw', capacity: 5, maxSpeed: 1.0, cause: 'jaw robot arrives' });
  L.registerCarrier({ carrierId: 'rw', tool: 'saddle', capacity: 0.5, maxSpeed: 1.0, cause: 'weak robot arrives' });
  L.registerCarrier({ carrierId: 'pl', kind: 'player', tool: 'hands', capacity: 1.5, maxSpeed: 0.5, cause: 'the owner can hold' });
  for (const s of ['yard_bay', 'dock', 'trestle', 'rest_a', 'rest_b']) L.defineSite({ siteId: s, cause: 'site ' + s });
  L.addLoad(Object.assign({ cause: 'beam found in the yard' }, BEAM));
  return L;
}
function withJob(extra) {
  const L = world();
  L.createTeamJob(Object.assign({ jobId: 'job1', loadId: 'beam1', assign: { front: 'r1', rear: 'r2' }, dest: 'trestle', route: { length: 10, turns: 1 }, cause: 'owner asks for the long beam' }, extra || {}));
  return L;
}
const ORDER = ['approach', 'align', 'engage', 'lift', 'carry', 'align_dest', 'lower'];
// bring the job up to and including `upto` (a phase name, or 'release' or 'return')
function runTo(L, upto, job) {
  job = job || 'job1';
  const idx = (p) => ORDER.indexOf(p);
  for (const p of ORDER) {
    if (upto === 'release' || upto === 'return' || idx(p) <= idx(upto)) {
      if (L.job(job).phase === p || T.PHASES.indexOf(L.job(job).phase) > T.PHASES.indexOf(p)) continue;
      if (p === 'align_dest') { L.step({ jobId: job, distance: 4, witness: W('carry'), cause: 'carry part one' }); L.step({ jobId: job, distance: 6, witness: W('carry'), cause: 'carry part two' }); }
      L.advance({ jobId: job, phase: p, witness: W(p), cause: 'phase ' + p });
    }
  }
  if (upto === 'release' || upto === 'return') {
    L.releaseSupport({ jobId: job, anchorId: 'front', completionId: 'rel_front', witness: REL_W(), cause: 'front let go' });
    L.releaseSupport({ jobId: job, anchorId: 'rear', completionId: 'rel_rear', witness: REL_W(), cause: 'rear let go' });
  }
  if (upto === 'return') L.advance({ jobId: job, phase: 'return', witness: W('return'), cause: 'phase return' });
}
function refused(L, fn, why, text) {
  const before = J(L.snapshot()); let err = null;
  try { fn(); } catch (e) { err = e; }
  check(err, why + ' (it must be refused)');
  check(J(L.snapshot()) === before, why + ' (a refused call must change nothing and log nothing)');
  if (text) check(String(err.message).indexOf(text) >= 0, why + ' (the reason must say "' + text + '", it said "' + err.message + '")');
}
function sane(L, label) {
  try { T.audit(L); } catch (e) { check(false, label + ': audit failed: ' + e.message); }
  const log = L.log(); log.forEach((e, i) => check(e.n === i + 1, label + ': log numbers must be gapless'));
  const places = L.loads().map((l) => l.place).filter((p) => p.indexOf('team:') !== 0);
  check(new Set(places).size === places.length, label + ': two loads must never share one place');
  check(new Set(L.loads().map((l) => l.id)).size === L.loads().length, label + ': load ids must be unique');
  const held = []; L.reservations().forEach((r) => Object.values(r.assign).forEach((c) => held.push(c)));
  check(new Set(held).size === held.length, label + ': a carrier must be in at most one reservation');
}

// ---------- 1. registration ----------
{
  const L = T.createTeamLedger();
  const ok = { carrierId: 'r1', tool: 'saddle', capacity: 5, maxSpeed: 1, cause: 'x' };
  refused(L, () => L.registerCarrier(Object.assign({}, ok, { cause: undefined })), 'a carrier without a cause');
  refused(L, () => L.registerCarrier(Object.assign({}, ok, { cause: '  ' })), 'a carrier with a blank cause');
  refused(L, () => L.registerCarrier(Object.assign({}, ok, { carrierId: 'a:b' })), 'a carrier id with a colon');
  refused(L, () => L.registerCarrier(Object.assign({}, ok, { tool: 'sword' })), 'an unknown tool');
  refused(L, () => L.registerCarrier(Object.assign({}, ok, { capacity: 0 })), 'zero capacity');
  refused(L, () => L.registerCarrier(Object.assign({}, ok, { maxSpeed: NaN })), 'NaN speed');
  refused(L, () => L.registerCarrier(Object.assign({}, ok, { kind: 'ghost' })), 'an unknown carrier kind');
  refused(L, () => L.registerCarrier(Object.assign({}, ok, { kind: 'player', tool: 'saddle', capacity: 1, maxSpeed: 0.4 })), 'a player with a robot tool');
  refused(L, () => L.registerCarrier(Object.assign({}, ok, { kind: 'player', tool: 'hands', capacity: 1.6, maxSpeed: 0.4 })), 'a player stronger than the rule allows', 'at most 1.5');
  refused(L, () => L.registerCarrier(Object.assign({}, ok, { kind: 'player', tool: 'hands', capacity: 1.5, maxSpeed: 0.6 })), 'a player faster than the rule allows', 'at most 0.5');
  L.registerCarrier(ok);
  refused(L, () => L.registerCarrier(ok), 'a duplicate carrier id');
  L.registerCarrier({ carrierId: 'pl', kind: 'player', tool: 'hands', capacity: 1.5, maxSpeed: 0.5, cause: 'player at the limits' });
  check(L.carriers().length === 2 && L.carriers()[0].width === 1, 'two carriers registered, width defaults to 1');
  L.defineSite({ siteId: 'yard_bay', cause: 'yard' });
  L.defineSite({ siteId: 'dock', cause: 'dock' });
  refused(L, () => L.defineSite({ siteId: 'yard_bay', cause: 'again' }), 'a duplicate site');
  refused(L, () => L.defineSite({ siteId: 'a:b', cause: 'x' }), 'a site id with a colon');
  const b = (m) => Object.assign({ cause: 'x' }, BEAM, m);
  refused(L, () => L.addLoad(b({ cause: '' })), 'a load without a cause');
  refused(L, () => L.addLoad(b({ place: 'nowhere' })), 'a load at an unknown site');
  refused(L, () => L.addLoad(b({ kind: 'banana' })), 'an unknown load kind');
  refused(L, () => L.addLoad(b({ mass: 0 })), 'a zero mass load');
  refused(L, () => L.addLoad(b({ length: -1 })), 'a negative length');
  refused(L, () => L.addLoad(b({ width: NaN })), 'a NaN width');
  refused(L, () => L.addLoad(b({ anchors: {} })), 'a load with no anchors');
  refused(L, () => L.addLoad(b({ anchors: { only: { offset: 0, share: 1 } } })), 'a long beam with a single anchor', 'at least two named support anchors');
  refused(L, () => L.addLoad(b({ anchors: { a: { offset: -1.5, share: 0.5 }, b: { offset: 1.5, share: 0.4 } } })), 'anchor shares that do not add up');
  refused(L, () => L.addLoad(b({ anchors: { a: { offset: -1.5, share: 0.5 }, b: { offset: -1.5, share: 0.5 } } })), 'two anchors at one place on the load');
  refused(L, () => L.addLoad(b({ anchors: { a: { offset: -3, share: 0.5 }, b: { offset: 1.5, share: 0.5 } } })), 'an anchor off the end of the load');
  refused(L, () => L.addLoad(b({ anchors: { a: { offset: -1.5, share: 0.5 }, b: { offset: 1.5, share: 0.5, extra: 1 } } })), 'an anchor with extra fields');
  refused(L, () => L.addLoad(b({ anchors: { 'a:1': { offset: -1.5, share: 0.5 }, b: { offset: 1.5, share: 0.5 } } })), 'an anchor name with a colon');
  refused(L, () => L.addLoad(b({ allowPlayer: 'yes' })), 'allowPlayer that is not a boolean');
  L.addLoad(b({ loadId: 'beam1' }));
  refused(L, () => L.addLoad(b({ loadId: 'beam1', place: 'dock' })), 'a duplicate load id');
  refused(L, () => L.addLoad(b({ loadId: 'beam2' })), 'a second load on a taken site');
  L.addLoad(b({ loadId: 'short', length: 1.5, mass: 1, anchors: { only: { offset: 0, share: 1 } }, place: 'dock' }));
  check(L.load('short').anchors.only.share === 1 && L.where('short') === 'dock', 'a short load may have a single anchor');
  sane(L, 'after registration');
  pass('registration: carriers, player limits, sites, loads, long beam needs two anchors, every refusal changes nothing');
}

// ---------- 2. P07 one support cannot lift a long beam; failed combinations give readable reasons ----------
{
  const L = world();
  const before = J(L.snapshot());
  const e1 = L.explainLift('beam1', { front: 'r1' });
  check(e1.ok === false && /second support is needed/.test(e1.reason) && /front, rear/.test(e1.reason), 'one robot alone: the reason must say a second support is needed, got: ' + e1.reason);
  refused(L, () => L.createTeamJob({ jobId: 'j', loadId: 'beam1', assign: { front: 'r1' }, dest: 'trestle', route: { length: 5, turns: 0 }, cause: 'solo' }), 'one robot alone on a long beam', 'a second support is needed');
  refused(L, () => L.createTeamJob({ jobId: 'j', loadId: 'beam1', assign: {}, dest: 'trestle', route: { length: 5, turns: 0 }, cause: 'none' }), 'no supports at all', 'supports');
  check(L.jobs().length === 0 && L.reservations().length === 0 && L.where('beam1') === 'yard_bay', 'no lift, no job, no reservation after the solo refusal');
  check(J(L.snapshot()) === before, 'explainLift must not change anything');
  const ex = (assign) => L.explainLift('beam1', assign);
  check(ex({ front: 'r1', rear: 'r2' }).ok === true, 'two good robots: explainLift ok');
  check(/wrong tool/.test(ex({ front: 'r1', rear: 'rj' }).reason) && /saddle, grapple, fork/.test(ex({ front: 'r1', rear: 'rj' }).reason), 'a jaw robot cannot carry a beam: readable reason naming the tools that can');
  check(/can carry 0.5 but its share/.test(ex({ front: 'r1', rear: 'rw' }).reason), 'a weak robot: readable capacity reason');
  check(/cannot hold two anchors/.test(ex({ front: 'r1', rear: 'r1' }).reason), 'one robot cannot be two supports');
  check(/unknown carrier/.test(ex({ front: 'r1', rear: 'ghost' }).reason), 'an unknown carrier is named');
  check(/no anchor named middle/.test(ex({ front: 'r1', rear: 'r2', middle: 'r3' }).reason), 'an anchor the load does not have is refused');
  check(/rules do not let the player/.test(ex({ front: 'r1', rear: 'pl' }).reason), 'the player may not hold a load whose rules forbid it');
  check(ex({ front: 'r1', rear: 'r2', extra: 'r3' }).ok === false, 'a phantom third support is refused');
  check(ex(null).ok === false && L.explainLift('nothing', {}).ok === false, 'bad arguments give a refusal, not a crash');
  refused(L, () => L.createTeamJob({ jobId: 'j', loadId: 'beam1', assign: { front: 'r1', rear: 'rj' }, dest: 'trestle', route: { length: 5, turns: 0 }, cause: 'x' }), 'creating a job with the wrong tool', 'wrong tool');
  refused(L, () => L.createTeamJob({ jobId: 'j', loadId: 'beam1', assign: { front: 'r1', rear: 'rw' }, dest: 'trestle', route: { length: 5, turns: 0 }, cause: 'x' }), 'creating a job over capacity', 'share');
  // capacity edge: share equal to capacity is fine
  const M = world(); M.registerCarrier({ carrierId: 'edge', tool: 'saddle', capacity: 2, maxSpeed: 1, cause: 'exactly enough' });
  check(M.explainLift('beam1', { front: 'r1', rear: 'edge' }).ok === true, 'a share exactly equal to the capacity is allowed');
  refused(L, () => L.createTeamJob({ jobId: 'j', loadId: 'beam1', assign: { front: 'r1', rear: 'r2' }, dest: 'trestle', route: { length: 0, turns: 0 }, cause: 'x' }), 'a zero length route');
  refused(L, () => L.createTeamJob({ jobId: 'j', loadId: 'beam1', assign: { front: 'r1', rear: 'r2' }, dest: 'trestle', route: { length: 5, turns: 1.5 }, cause: 'x' }), 'a fractional turn count');
  refused(L, () => L.createTeamJob({ jobId: 'j', loadId: 'beam1', assign: { front: 'r1', rear: 'r2' }, dest: 'moon', route: { length: 5, turns: 0 }, cause: 'x' }), 'an unknown destination');
  refused(L, () => L.createTeamJob({ jobId: 'j', loadId: 'beam1', assign: { front: 'r1', rear: 'r2' }, dest: 'yard_bay', route: { length: 5, turns: 0 }, cause: 'x' }), 'a destination equal to where the load already is', 'already at');
  refused(L, () => L.createTeamJob({ jobId: 'j', loadId: 'nothing', assign: { front: 'r1', rear: 'r2' }, dest: 'trestle', route: { length: 5, turns: 0 }, cause: 'x' }), 'an unknown load');
  refused(L, () => L.createTeamJob({ jobId: 'j:1', loadId: 'beam1', assign: { front: 'r1', rear: 'r2' }, dest: 'trestle', route: { length: 5, turns: 0 }, cause: 'x' }), 'a job id with a colon');
  refused(L, () => L.createTeamJob({ jobId: 'j', loadId: 'beam1', assign: { front: 'r1', rear: 'r2' }, dest: 'trestle', route: { length: 5, turns: 0 } }), 'a job without a cause');
  pass('P07: one support cannot lift a long beam, and every failed combination has a readable reason');
}

// ---------- 3. P10 two jobs claim one object ----------
{
  const L = withJob();
  check(L.where('beam1') === 'yard_bay' && L.reservations().length === 1, 'a reservation is not possession: the beam stays at the yard bay');
  const r = L.reservations()[0];
  check(r.loadId === 'beam1' && r.dest === 'trestle' && r.assign.front === 'r1' && r.assign.rear === 'r2', 'the reservation holds the load, the destination and every anchor with its carrier');
  check(L.job('job1').phase === 'request' && L.job('job1').status === 'active' && L.job('job1').source === 'yard_bay', 'a new job is at request, active, and remembers its source');
  const mk = (id, assign, dest) => () => L.createTeamJob({ jobId: id, loadId: 'beam1', assign, dest: dest || 'dock', route: { length: 5, turns: 0 }, cause: 'second claim' });
  refused(L, mk('job2', { front: 'r3', rear: 'rj' }), 'a second job on the same beam', 'already reserved');
  refused(L, mk('job1', { front: 'r3', rear: 'r3' }), 'a duplicate job id');
  const M = world();
  M.addLoad(Object.assign({ cause: 'second beam' }, BEAM, { loadId: 'beam2', place: 'dock' }));
  M.createTeamJob({ jobId: 'a', loadId: 'beam1', assign: { front: 'r1', rear: 'r2' }, dest: 'trestle', route: { length: 5, turns: 0 }, cause: 'first' });
  refused(M, () => M.createTeamJob({ jobId: 'b', loadId: 'beam2', assign: { front: 'r3', rear: 'rw' }, dest: 'rest_a', route: { length: 5, turns: 0 }, cause: 'x' }), 'a weak robot', 'share');
  refused(M, () => M.createTeamJob({ jobId: 'b', loadId: 'beam2', assign: { front: 'r1', rear: 'r3' }, dest: 'rest_a', route: { length: 5, turns: 0 }, cause: 'x' }), 'a robot already reserved by another job', 'already reserved by another team job');
  refused(M, () => M.createTeamJob({ jobId: 'b', loadId: 'beam2', assign: { front: 'r3', rear: 'rj' }, dest: 'trestle', route: { length: 5, turns: 0 }, cause: 'x' }), 'a destination reserved by another job', 'taken or reserved');
  M.registerCarrier({ carrierId: 'r4', tool: 'grapple', capacity: 5, maxSpeed: 1, cause: 'a fourth robot' });
  M.createTeamJob({ jobId: 'b', loadId: 'beam2', assign: { front: 'r3', rear: 'r4' }, dest: 'rest_a', route: { length: 5, turns: 0 }, cause: 'independent second job' });
  check(M.reservations().length === 2 && M.loads().length === 2, 'two independent jobs may both exist; still exactly two loads');
  refused(M, () => M.addLoad(Object.assign({ cause: 'x' }, BEAM, { loadId: 'beam3', place: 'rest_a' })), 'a new load on a site reserved as a destination', 'reserved');
  // a destination occupied by another load
  const N = world(); N.addLoad(Object.assign({ cause: 'in the way' }, BEAM, { loadId: 'beam2', place: 'trestle' }));
  refused(N, () => N.createTeamJob({ jobId: 'a', loadId: 'beam1', assign: { front: 'r1', rear: 'r2' }, dest: 'trestle', route: { length: 5, turns: 0 }, cause: 'x' }), 'a destination that is occupied', 'taken or reserved');
  sane(L, 'p10'); sane(M, 'p10 two');
  pass('P10: two jobs cannot claim one beam, one carrier, or one destination; no duplicate custody');
}

// ---------- 4. every witness key of every phase; per-support keys; numbers; unknown supports ----------
{
  const PH = ['approach', 'align', 'engage', 'lift', 'carry', 'align_dest', 'lower', 'return'];
  for (const p of PH) {
    const L = withJob();
    if (p === 'return') runTo(L, 'release'); else if (p !== 'approach') runTo(L, PH[PH.indexOf(p) - 1] === 'carry' ? 'carry' : PH[PH.indexOf(p) - 1]);
    if (p === 'align_dest') { L.step({ jobId: 'job1', distance: 4, witness: W('carry'), cause: 'a' }); L.step({ jobId: 'job1', distance: 6, witness: W('carry'), cause: 'b' }); }
    if (p === 'carry') { /* at lift */ }
    const adv = (w) => () => L.advance({ jobId: 'job1', phase: p, witness: w, cause: 'try ' + p });
    refused(L, () => L.advance({ jobId: 'job1', phase: p, cause: 'x' }), p + ' with no witness');
    refused(L, () => L.advance({ jobId: 'job1', phase: p, witness: W(p) }), p + ' with no cause');
    refused(L, adv({}), p + ' with an empty witness');
    for (const k of Object.keys(SHR[p]).filter((x) => SHR[p][x] === true)) {
      for (const bad of [false, 'UNKNOWN', undefined, 1, null, 'true']) refused(L, adv(W(p, (w) => { if (bad === undefined) delete w[k]; else w[k] = bad; })), p + ' with shared witness ' + k + ' = ' + String(bad), bad === undefined ? k + ' is missing' : k);
    }
    for (const a of ['front', 'rear']) {
      for (const k of Object.keys(SUP[p])) {
        const isNum = typeof SUP[p][k] === 'number';
        for (const bad of (isNum ? [undefined, 'UNKNOWN', NaN, Infinity, null] : [false, 'UNKNOWN', undefined, 1, null])) {
          refused(L, adv(W(p, (w) => { if (bad === undefined) delete w.supports[a][k]; else w.supports[a][k] = bad; })), p + ' with support ' + a + ' ' + k + ' = ' + String(bad), bad === undefined ? k + ' is missing' : (isNum && typeof bad !== 'number' ? k + ' is missing or unknown' : k));
        }
      }
      refused(L, adv(W(p, (w) => { delete w.supports[a]; })), p + ' with no witness for support ' + a, 'waits');
    }
    refused(L, adv(W(p, (w) => { delete w.supports; })), p + ' with no supports witness', 'witness supports is missing');
    refused(L, adv(W(p, (w) => { w.supports.middle = Object.assign({}, SUP[p]); })), p + ' with a witness for a phantom third support', 'not part of this job');
    if (p === 'approach') {
      refused(L, adv(W(p, (w) => { w.supports.rear.distance = 1.01; })), 'approach with a support just over the near limit', 'wait');
      refused(L, adv(W(p, (w) => { w.supports.front.battery = 0.09; })), 'approach with a battery under the move floor', 'below');
    }
    if (p === 'align') refused(L, adv(W(p, (w) => { w.supports.rear.anchorDistance = 0.051; })), 'align with an anchor just outside tolerance', 'over the 0.05');
    if (p === 'lift') {
      refused(L, adv(W(p, (w) => { w.supports.rear.battery = 0.19; })), 'lift with a battery under the lift floor', 'below the 0.2');
      refused(L, adv(W(p, (w) => { w.supports.front.targetError = 0.06; })), 'lift with a support off its target', 'over the 0.05');
    }
    if (p === 'carry') {
      refused(L, adv(W(p, (w) => { w.supports.rear.battery = 0.09; })), 'carry with a battery under the move floor', 'below the 0.1');
      refused(L, adv(W(p, (w) => { w.supports.rear.targetError = 0.06; })), 'carry with a support off its target');
    }
    const good = W(p);
    const r = adv(good)();
    check(r.ok === true && r.replayed === false, p + ' with a full good witness must be accepted');
    check(L.job('job1').phase === p, 'the job must now be at ' + p);
    sane(L, 'after ' + p);
  }
  pass('every phase refuses every missing, false, unknown, phantom or out-of-range witness (shared and per support), and accepts the full witness');
}

// ---------- 5. P08 too far or misaligned: wait, no premature movement ----------
{
  const L = withJob();
  const far = W('approach', (w) => { w.supports.rear.distance = 6; });
  refused(L, () => L.advance({ jobId: 'job1', phase: 'approach', witness: far, cause: 'second robot far' }), 'the second robot too far away', 'support rear (r2): distance 6 is over the 1 allowed');
  check(L.job('job1').phase === 'request' && L.where('beam1') === 'yard_bay', 'nothing moved while waiting for the far robot');
  refused(L, () => L.advance({ jobId: 'job1', phase: 'align', witness: W('align'), cause: 'skip' }), 'aligning before approaching', 'out of order');
  refused(L, () => L.advance({ jobId: 'job1', phase: 'lift', witness: W('lift'), cause: 'skip' }), 'lifting at request', 'out of order');
  refused(L, () => L.step({ jobId: 'job1', distance: 1, witness: W('carry'), cause: 'early step' }), 'a step before carrying', 'no movement yet');
  L.advance({ jobId: 'job1', phase: 'approach', witness: W('approach'), cause: 'both near' });
  const mis = W('align', (w) => { w.supports.front.anchorDistance = 0.4; });
  refused(L, () => L.advance({ jobId: 'job1', phase: 'align', witness: mis, cause: 'misaligned' }), 'a misaligned support', 'support front (r1)');
  refused(L, () => L.advance({ jobId: 'job1', phase: 'engage', witness: W('engage'), cause: 'skip' }), 'engaging before aligning', 'out of order');
  refused(L, () => L.advance({ jobId: 'job1', phase: 'approach', witness: W('approach'), cause: 'again' }), 'going back to approach', 'out of order');
  refused(L, () => L.advance({ jobId: 'job1', phase: 'dance', witness: W('align'), cause: 'x' }), 'an unknown phase');
  refused(L, () => L.advance({ jobId: 'job1', phase: 'release', witness: W('align'), cause: 'x' }), 'advancing to release (release is per support)', 'releaseSupport');
  refused(L, () => L.advance({ jobId: 'nothing', phase: 'align', witness: W('align'), cause: 'x' }), 'advancing an unknown job');
  runTo(L, 'engage');
  // lift needs every support engaged: a support that is not engaged keeps the beam on the ground
  refused(L, () => L.advance({ jobId: 'job1', phase: 'lift', witness: W('lift', (w) => { w.supports.rear.supportEngaged = false; }), cause: 'one not engaged' }), 'lifting with one support not engaged', 'supportEngaged');
  check(L.where('beam1') === 'yard_bay', 'the beam stays on the ground when one support is not engaged');
  pass('P08: a far or misaligned second support means wait; no premature movement, order enforced');
}

// ---------- 6. carry: shared pose, slowest speed, swept width and turns, steps ----------
{
  const L = withJob();
  runTo(L, 'lift');
  check(L.where('beam1') === 'team:job1', 'after the lift the beam is in the custody of the team job, once');
  // targets derive from the one shared pose and each anchor
  const f = L.targetOf('job1', 'front'), r = L.targetOf('job1', 'rear');
  check(f.s === -1.5 && r.s === 1.5 && f.carrier === 'r1' && r.carrier === 'r2' && f.heading === 0, 'targets at the start derive from pose 0 and the anchor offsets');
  check(L.targetOf('job1', 'middle') === null && L.targetOf('nothing', 'front') === null, 'an unknown anchor or job has no target');
  check(L.teamSpeed('job1') === 0.8 && L.teamSpeed('nothing') === null, 'the team speed is the slowest support');
  const swept = T.sweptWidth({ length: 4, width: 0.4 }, false, [1, 1]), turn = T.sweptWidth({ length: 4, width: 0.4 }, true, [1, 1]);
  check(Math.abs(swept - 1.5) < 1e-9 && Math.abs(turn - (Math.sqrt(17) + 0.5)) < 1e-9, 'swept width is the widest part plus margins; a turn needs the whole swing of the length');
  check(Math.abs(T.sweptWidth({ length: 4, width: 2 }, false, [1]) - 2.5) < 1e-9, 'a wide load sets the swept width');
  const L2 = withJob(); runTo(L2, 'lift');
  L2.advance({ jobId: 'job1', phase: 'carry', witness: W('carry'), cause: 'start moving' });
  const step = (d, mod) => () => L2.step({ jobId: 'job1', distance: d, witness: W('carry', mod), cause: 'carry step' });
  refused(L2, step(2, (w) => { w.commandedSpeed = 0.81; }), 'moving faster than the slowest support', 'slowest support (r2, 0.8)');
  refused(L2, step(2, (w) => { w.commandedSpeed = 0; }), 'a zero speed');
  refused(L2, step(2, (w) => { delete w.commandedSpeed; }), 'a missing speed');
  refused(L2, step(2, (w) => { w.corridorWidth = 1.49; }), 'a corridor narrower than the swept width', 'corridorWidth');
  refused(L2, step(2, (w) => { delete w.corridorWidth; }), 'a missing corridor width');
  refused(L2, step(2, (w) => { w.turnClearance = 4.6; }), 'a turn without enough room for the swing', 'turnClearance');
  refused(L2, step(2, (w) => { delete w.turnClearance; }), 'a missing turn clearance on a route with turns');
  refused(L2, step(2, (w) => { w.sweptClear = false; }), 'a blocked route', 'the route is not clear for the whole load');
  refused(L2, step(0), 'a zero distance');
  refused(L2, step(-1), 'a negative distance');
  refused(L2, step(11), 'a step past the end of the route', 'past the end');
  refused(L2, () => L2.step({ jobId: 'job1', distance: 2, witness: W('carry') }), 'a step with no cause');
  refused(L2, () => L2.step({ jobId: 'job1', distance: 2, cause: 'no witness' }), 'a step with no witness');
  refused(L2, () => L2.step({ jobId: 'nothing', distance: 2, witness: W('carry'), cause: 'x' }), 'a step on an unknown job');
  refused(L2, () => L2.advance({ jobId: 'job1', phase: 'align_dest', witness: W('align_dest'), cause: 'too early' }), 'arriving before the end of the route', 'not at the destination yet');
  L2.step({ jobId: 'job1', distance: 2.5, witness: W('carry'), cause: 'first' });
  const f2 = L2.targetOf('job1', 'front'), r2 = L2.targetOf('job1', 'rear');
  check(f2.s === 1 && r2.s === 4 && r2.s - f2.s === 3, 'after a step both targets move with the one shared pose and keep their spacing');
  check(L2.job('job1').pose.s === 2.5, 'the shared pose moved once');
  L2.step({ jobId: 'job1', distance: 7.5, witness: W('carry'), cause: 'rest' });
  check(L2.job('job1').pose.s === 10, 'the pose ends exactly at the end of the route');
  refused(L2, step(0.5), 'a step after the route is finished', 'past the end');
  L2.advance({ jobId: 'job1', phase: 'align_dest', witness: W('align_dest'), cause: 'arrived' });
  // a straight route needs no turn clearance
  const S = withJob({ route: { length: 3, turns: 0 } }); runTo(S, 'lift'); S.advance({ jobId: 'job1', phase: 'carry', witness: W('carry'), cause: 'go' });
  S.step({ jobId: 'job1', distance: 3, witness: W('carry', (w) => { delete w.turnClearance; }), cause: 'straight needs no turn room' });
  check(S.job('job1').pose.s === 3, 'a straight route is carried without turn clearance');
  sane(L2, 'carry');
  pass('carry: one shared pose, targets derived from anchors, slowest speed, swept width and turns, steps end exactly at the destination');
}

// ---------- 7. release rules and a full job ----------
{
  const L = withJob();
  runTo(L, 'carry');
  refused(L, () => L.releaseSupport({ jobId: 'job1', anchorId: 'rear', completionId: 'x1', witness: REL_W(), cause: 'let go early' }), 'releasing a support in transit', 'in transit');
  L.step({ jobId: 'job1', distance: 10, witness: W('carry'), cause: 'arrive' });
  refused(L, () => L.releaseSupport({ jobId: 'job1', anchorId: 'rear', completionId: 'x1', witness: REL_W(), cause: 'let go early' }), 'releasing a support before lowering', 'in transit');
  L.advance({ jobId: 'job1', phase: 'align_dest', witness: W('align_dest'), cause: 'aligned over trestle' });
  refused(L, () => L.advance({ jobId: 'job1', phase: 'lower', witness: W('lower', (w) => { w.destSupport = false; }), cause: 'nothing to lower onto' }), 'lowering with no destination support', 'destSupport');
  L.advance({ jobId: 'job1', phase: 'lower', witness: W('lower'), cause: 'beam rests on the trestle' });
  check(L.where('beam1') === 'trestle', 'after lowering the beam rests at the destination, still held');
  check(L.reservations().length === 1, 'the reservation is kept until the supports are released');
  const rel = (anchor, id, w) => () => L.releaseSupport({ jobId: 'job1', anchorId: anchor, completionId: id, witness: w || REL_W(), cause: 'let go ' + anchor });
  refused(L, rel('rear', 'x1', deepFreeze({ destSupport: true, stableTarget: true })), 'releasing without jawsOpen', 'jawsOpen');
  refused(L, rel('rear', 'x1', deepFreeze({ destSupport: false, stableTarget: true, jawsOpen: true })), 'releasing without a destination support', 'destSupport');
  refused(L, rel('rear', 'x1', deepFreeze({ destSupport: true, stableTarget: 'UNKNOWN', jawsOpen: true })), 'releasing onto an unknown target', 'stableTarget');
  refused(L, rel('rear', 'x1', {}), 'releasing with an empty witness');
  refused(L, rel('middle', 'x1'), 'releasing an unknown anchor', 'unknown anchor');
  refused(L, () => L.releaseSupport({ jobId: 'job1', anchorId: 'rear', witness: REL_W(), cause: 'no completion id' }), 'a release with no completion id');
  refused(L, () => L.releaseSupport({ jobId: 'job1', anchorId: 'rear', completionId: 'x1', witness: REL_W() }), 'a release with no cause');
  refused(L, () => L.advance({ jobId: 'job1', phase: 'return', witness: W('return'), cause: 'too early' }), 'returning before all supports are released', 'out of order');
  const first = rel('rear', 'rel_rear')();
  check(first.replayed === false && L.job('job1').released.join() === 'rear' && L.job('job1').phase === 'lower', 'the first release is recorded, the job is still at lower');
  const n = L.log().length, snap = J(L.snapshot());
  const again = rel('rear', 'rel_rear')();
  check(again.replayed === true && L.log().length === n && J(L.snapshot()) === snap, 'replaying a release changes nothing');
  refused(L, rel('rear', 'other'), 'releasing the same anchor again', 'already released');
  refused(L, rel('front', 'rel_rear'), 'reusing a completion id for something else', 'already used');
  check(L.job('job1').status === 'active', 'the job stays active until every support is released');
  rel('front', 'rel_front')();
  check(L.job('job1').phase === 'release' && L.job('job1').engaged === false, 'when the last support is released the job is at release');
  refused(L, rel('front', 'late'), 'releasing after everything is released', 'already released');
  refused(L, () => L.advance({ jobId: 'job1', phase: 'return', witness: W('return', (w) => { w.supports.rear.noCargo = false; }), cause: 'still holding' }), 'return while a robot still holds cargo', 'noCargo');
  const c1 = L.advance({ jobId: 'job1', phase: 'return', witness: W('return'), cause: 'robots come home', completionId: 'ret1' });
  check(c1.ok && L.job('job1').status === 'done' && L.reservations().length === 0, 'return finishes the job and drops the reservation');
  check(J(L.job('job1').assign) === '{}', 'a finished job holds no supports');
  check(L.delivered().length === 1 && L.delivered()[0].loadId === 'beam1' && L.delivered()[0].place === 'trestle', 'the beam is delivered exactly once');
  const snap2 = J(L.snapshot());
  const c2 = L.advance({ jobId: 'job1', phase: 'return', witness: W('return'), cause: 'late duplicate', completionId: 'ret1' });
  check(c2.replayed === true && J(L.snapshot()) === snap2 && L.delivered().length === 1 && L.loads().length === 1, 'a duplicate completion changes nothing: no double credit, no phantom second beam');
  refused(L, () => L.advance({ jobId: 'job1', phase: 'return', witness: W('return'), cause: 'again' }), 'a second return without the completion id');
  refused(L, () => L.advance({ jobId: 'job1', phase: 'lower', witness: W('lower'), cause: 'x', completionId: 'ret1' }), 'a completion id used for another phase', 'already used');
  refused(L, () => L.advance({ jobId: 'job1', phase: 'lower', witness: W('lower'), cause: 'x', completionId: 'a:b' }), 'a bad completion id');
  check(L.carriers().every((c) => c.tool === 'saddle' || c.kind === 'player' || c.tool === 'jaw'), 'carriers keep their tools');
  // carriers are free again: a new job with the same robots can be made for another load
  L.addLoad(Object.assign({ cause: 'second beam' }, BEAM, { loadId: 'beam2', place: 'dock' }));
  L.createTeamJob({ jobId: 'job2', loadId: 'beam2', assign: { front: 'r1', rear: 'r2' }, dest: 'rest_a', route: { length: 3, turns: 0 }, cause: 'next beam' });
  sane(L, 'release');
  pass('release: not in transit, one support at a time, idempotent completion, no double credit, carriers freed');
}

// ---------- 8. P09 low battery during a team carry: shared stop, supported lowering, recovery ----------
{
  const L = withJob();
  runTo(L, 'carry');
  L.step({ jobId: 'job1', distance: 4, witness: W('carry'), cause: 'half way' });
  const fault = (fl, carrierId, w) => () => L.reportFault({ jobId: 'job1', carrierId, fault: fl, witness: w, cause: 'fault ' + fl });
  refused(L, fault('battery', 'r2', { battery: 0.5 }), 'a battery fault with a healthy battery', 'no fault');
  refused(L, fault('battery', 'r2', { battery: 0.1 }), 'a battery fault exactly at the move floor', 'no fault');
  refused(L, fault('battery', 'r2', {}), 'a battery fault with no number');
  refused(L, fault('battery', 'r2', { battery: 'UNKNOWN' }), 'a battery fault with an unknown number');
  refused(L, fault('battery', 'r2'), 'a fault with no witness');
  refused(L, fault('traction', 'r2', { tractionLost: false }), 'a traction fault that is not witnessed true', 'no fault');
  refused(L, fault('traction', 'r2', {}), 'a traction fault with nothing witnessed');
  refused(L, fault('battery', 'r3', { battery: 0.01 }), 'a fault from a robot that is not in the job', 'not a support');
  refused(L, fault('smoke', 'r2', { battery: 0.01 }), 'an unknown fault kind', 'fault must be battery or traction');
  refused(L, () => L.reportFault({ jobId: 'job1', carrierId: 'r2', fault: 'battery', witness: { battery: 0.01 } }), 'a fault with no cause');
  fault('battery', 'r2', { battery: 0.05 })();
  const jp = L.job('job1');
  check(jp.status === 'paused' && jp.pause.carrierId === 'r2' && jp.pause.fault === 'battery', 'a battery fault pauses the whole job and names the robot');
  check(L.where('beam1') === 'team:job1' && L.reservations().length === 1 && jp.pose.s === 4, 'the beam stays supported by the team, the reservation and the pose are kept');
  // everyone pauses: no movement of any kind
  refused(L, () => L.step({ jobId: 'job1', distance: 1, witness: W('carry'), cause: 'push on' }), 'moving while paused', 'the team is paused');
  refused(L, () => L.advance({ jobId: 'job1', phase: 'align_dest', witness: W('align_dest'), cause: 'push on' }), 'advancing while paused', 'the team is paused (r2 battery)');
  refused(L, () => L.releaseSupport({ jobId: 'job1', anchorId: 'front', completionId: 'z', witness: REL_W(), cause: 'let go' }), 'releasing while paused');
  refused(L, fault('traction', 'r1', { tractionLost: true }), 'a second fault while already paused');
  refused(L, () => L.recoverJob({ jobId: 'job1', assign: { front: 'r3', rear: 'r2' }, route: { length: 5, turns: 0 }, cause: 'too early' }), 'recovering a job that is not set down', 'secured set-down');
  refused(L, () => L.secureLoad({ jobId: 'job1', witness: { loadSecured: true, stableTarget: true }, cause: 'too early' }), 'securing a load that was not set down');
  // lowering to a reachable support needs every witness
  const low = (w, site) => () => L.lowerToSupport({ jobId: 'job1', siteId: site || 'rest_a', witness: w, cause: 'lower to rest_a' });
  refused(L, low(undefined), 'lowering with no witness', 'until rescue');
  for (const k of ['siteReachable', 'destSupport', 'stableTarget', 'supportedWhileLowering']) {
    for (const bad of [false, 'UNKNOWN', undefined]) {
      const w = JSON.parse(J(LOWER_W())); if (bad === undefined) delete w[k]; else w[k] = bad;
      refused(L, low(deepFreeze(w)), 'lowering with ' + k + ' = ' + String(bad), 'until rescue');
    }
  }
  refused(L, low(deepFreeze(Object.assign({}, LOWER_W(), { siteDistance: 2.5 }))), 'lowering to a support too far away', 'over the 2 allowed');
  refused(L, low(deepFreeze((() => { const w = JSON.parse(J(LOWER_W())); delete w.siteDistance; return w; })())), 'lowering with no distance witnessed');
  refused(L, low(LOWER_W(), 'moon'), 'lowering to an unknown support', 'not a recorded support');
  refused(L, low(LOWER_W(), 'trestle'), 'lowering to the destination by the side door', 'normal lower step');
  const OTHER = world(); void OTHER;
  check(L.where('beam1') === 'team:job1' && L.job('job1').status === 'paused', 'when safe lowering is not possible the team stays paused and supported');
  // rescue without lowering: resume once the fault is cleared and every support is witnessed
  refused(L, () => L.resume({ jobId: 'job1', witness: W('resume', (w) => { w.supports.rear.battery = 0.15; }), cause: 'weak swap' }), 'resuming with a still weak battery', 'below the 0.2');
  refused(L, () => L.resume({ jobId: 'job1', witness: W('resume', (w) => { w.faultCleared = false; }), cause: 'not cleared' }), 'resuming with the fault not cleared', 'faultCleared');
  refused(L, () => L.resume({ jobId: 'job1', witness: W('resume', (w) => { w.supports.front.supportEngaged = false; }), cause: 'not engaged' }), 'resuming with a support no longer engaged', 'supportEngaged');
  refused(L, () => L.resume({ jobId: 'job1', witness: W('resume', (w) => { w.supports.front.tractionOk = false; }), cause: 'no traction' }), 'resuming with no traction', 'tractionOk');
  // a safe lowering
  refused(L, () => L.lowerToSupport({ jobId: 'job1', siteId: 'rest_a', witness: LOWER_W() }), 'lowering with no cause');
  low(LOWER_W())();
  const js = L.job('job1');
  check(js.status === 'setdown' && js.setDown.siteId === 'rest_a' && js.setDown.secured === false && js.setDown.fromPhase === 'carry' && js.setDown.progress === 4, 'the exact location and progress of the set-down are recorded');
  check(L.where('beam1') === 'rest_a' && L.loads().length === 1, 'the same beam now rests at rest_a: not teleported, not deleted, not copied');
  check(L.reservations().length === 1 && Object.keys(L.reservations()[0].assign).length === 2, 'the reservation (beam, destination, both supports) is kept until the load is secured');
  const sd = L.log()[L.log().length - 1];
  check(sd.type === 'setdown' && sd.from === 'team:job1' && sd.to === 'rest_a' && sd.progress === 4, 'the log says exactly where the beam was set down');
  refused(L, () => L.step({ jobId: 'job1', distance: 1, witness: W('carry'), cause: 'x' }), 'moving a set-down job', 'setdown');
  refused(L, () => L.advance({ jobId: 'job1', phase: 'align_dest', witness: W('align_dest'), cause: 'x' }), 'advancing a set-down job', 'secure it and recover');
  refused(L, () => L.recoverJob({ jobId: 'job1', assign: { front: 'r3', rear: 'r2' }, route: { length: 5, turns: 0 }, cause: 'not secured' }), 'recovering before the load is secured', 'secured set-down');
  refused(L, () => L.lowerToSupport({ jobId: 'job1', siteId: 'rest_b', witness: LOWER_W(), cause: 'again' }), 'lowering a load that is already down', 'paused first');
  // other jobs cannot take the reserved robots, the reserved load or the reserved destination
  L.addLoad(Object.assign({ cause: 'other beam' }, BEAM, { loadId: 'beam2', place: 'dock' }));
  refused(L, () => L.createTeamJob({ jobId: 'job9', loadId: 'beam2', assign: { front: 'r1', rear: 'r3' }, dest: 'rest_b', route: { length: 5, turns: 0 }, cause: 'steal the robot' }), 'taking a robot that is still reserved', 'already reserved by another team job');
  refused(L, () => L.createTeamJob({ jobId: 'job9', loadId: 'beam1', assign: { front: 'r3', rear: 'rj' }, dest: 'rest_b', route: { length: 5, turns: 0 }, cause: 'steal the beam' }), 'a second job on the set-down beam', 'already reserved');
  refused(L, () => L.createTeamJob({ jobId: 'job9', loadId: 'beam2', assign: { front: 'r3', rear: 'rj' }, dest: 'rest_a', route: { length: 5, turns: 0 }, cause: 'use the place' }), 'a job to the support where the beam rests', 'taken or reserved');
  refused(L, () => L.secureLoad({ jobId: 'job1', witness: { loadSecured: false, stableTarget: true }, cause: 'not yet' }), 'securing an unsecured load', 'loadSecured');
  refused(L, () => L.secureLoad({ jobId: 'job1', witness: { loadSecured: true }, cause: 'not stable' }), 'securing with no stable target', 'stableTarget');
  refused(L, () => L.secureLoad({ jobId: 'job1', cause: 'no witness' }), 'securing with no witness');
  L.secureLoad({ jobId: 'job1', witness: { loadSecured: true, stableTarget: true }, cause: 'beam chocked on rest_a' });
  check(L.job('job1').setDown.secured === true && J(L.reservations()[0].assign) === '{}', 'when secured the robots are free but the beam and the destination stay reserved');
  check(L.job('job1').status === 'setdown' && L.where('beam1') === 'rest_a', 'a secured set-down keeps its record and location');
  refused(L, () => L.secureLoad({ jobId: 'job1', witness: { loadSecured: true, stableTarget: true }, cause: 'twice' }), 'securing twice');
  refused(L, () => L.createTeamJob({ jobId: 'job9', loadId: 'beam1', assign: { front: 'r3', rear: 'rj' }, dest: 'rest_b', route: { length: 5, turns: 0 }, cause: 'steal the beam' }), 'a new job on a secured set-down beam', 'already reserved');
  // later recovery with a different second robot
  const rec = (assign, route) => () => L.recoverJob({ jobId: 'job1', assign, route: route || { length: 6, turns: 0 }, cause: 'recover with fresh robots' });
  refused(L, rec({ front: 'r1' }), 'recovering with only one support', 'a second support is needed');
  refused(L, rec({ front: 'r1', rear: 'rj' }), 'recovering with the wrong tool', 'wrong tool');
  refused(L, rec({ front: 'r1', rear: 'r3' }, { length: 0, turns: 0 }), 'recovering over a zero length route');
  refused(L, () => L.recoverJob({ jobId: 'job1', assign: { front: 'r1', rear: 'r3' }, route: { length: 6, turns: 0 } }), 'recovering with no cause');
  rec({ front: 'r1', rear: 'r3' })();
  const jr = L.job('job1');
  check(jr.status === 'active' && jr.phase === 'request' && jr.source === 'rest_a' && jr.recoveries === 1 && jr.setDown === null && jr.pose.s === 0 && jr.assign.rear === 'r3', 'the recovered job restarts from the request phase at the set-down place with fresh robots');
  check(L.reservations().length === 1 && L.reservations()[0].assign.rear === 'r3' && L.reservations()[0].dest === 'trestle', 'the one reservation now names the new robots and the same destination');
  sane(L, 'recovered');
  // finish the job from rest_a to the trestle
  for (const p of ['approach', 'align', 'engage', 'lift']) L.advance({ jobId: 'job1', phase: p, witness: W(p), cause: p + ' again' });
  L.advance({ jobId: 'job1', phase: 'carry', witness: W('carry', (w) => { w.turnClearance = 0; w.commandedSpeed = 1; }), cause: 'go' });
  L.step({ jobId: 'job1', distance: 6, witness: W('carry', (w) => { w.commandedSpeed = 1; }), cause: 'carry the rest' });
  L.advance({ jobId: 'job1', phase: 'align_dest', witness: W('align_dest'), cause: 'over trestle' });
  L.advance({ jobId: 'job1', phase: 'lower', witness: W('lower'), cause: 'down' });
  L.releaseSupport({ jobId: 'job1', anchorId: 'front', completionId: 'rf', witness: REL_W(), cause: 'front' });
  L.releaseSupport({ jobId: 'job1', anchorId: 'rear', completionId: 'rr', witness: REL_W(), cause: 'rear' });
  L.advance({ jobId: 'job1', phase: 'return', witness: W('return'), cause: 'home' });
  check(L.where('beam1') === 'trestle' && L.delivered().length === 1 && L.loads().filter((l) => l.id === 'beam1').length === 1, 'the recovered job delivers the same beam once');
  sane(L, 'finished after recovery');
  // a traction fault pauses too, and resume works with the load still carried
  const M = withJob(); runTo(M, 'carry'); M.step({ jobId: 'job1', distance: 2, witness: W('carry'), cause: 'a bit' });
  M.reportFault({ jobId: 'job1', carrierId: 'r1', fault: 'traction', witness: { tractionLost: true }, cause: 'wheel slips in mud' });
  check(M.job('job1').status === 'paused' && M.job('job1').pause.fault === 'traction', 'traction loss pauses everyone');
  M.resume({ jobId: 'job1', witness: W('resume'), cause: 'rescue frees the wheel' });
  check(M.job('job1').status === 'active' && M.job('job1').pause === null && M.where('beam1') === 'team:job1', 'resume continues the same carry');
  M.step({ jobId: 'job1', distance: 1, witness: W('carry'), cause: 'move on' });
  // a fault before the lift pauses without any load movement
  const P = withJob(); runTo(P, 'align');
  P.reportFault({ jobId: 'job1', carrierId: 'r2', fault: 'battery', witness: { battery: 0 }, cause: 'battery died while aligning' });
  check(P.job('job1').status === 'paused' && P.where('beam1') === 'yard_bay', 'a fault before the lift pauses with the beam still on the ground');
  refused(P, () => P.lowerToSupport({ jobId: 'job1', siteId: 'rest_a', witness: LOWER_W(), cause: 'x' }), 'lowering a load that is not being carried', 'not being carried');
  pass('P09: a low battery or lost traction pauses everyone, supported lowering records the exact place, reservation kept until secured, later recovery finishes the job');
}

// ---------- 9. blocked route abort with safe set-down; later a new job ----------
{
  const L = withJob();
  runTo(L, 'carry');
  L.step({ jobId: 'job1', distance: 3, witness: W('carry'), cause: 'first stretch' });
  const blocked = W('carry', (w) => { w.sweptClear = false; });
  refused(L, () => L.step({ jobId: 'job1', distance: 1, witness: blocked, cause: 'blocked' }), 'a route that is no longer clear', 'the route is not clear for the whole load');
  refused(L, () => L.abortJob({ jobId: 'job1', cause: 'blocked route' }), 'aborting a carried load without a witnessed support', 'no safe set-down witnessed');
  refused(L, () => L.abortJob({ jobId: 'job1', siteId: 'rest_a', witness: deepFreeze(Object.assign({}, LOWER_W(), { stableTarget: false })), cause: 'blocked route' }), 'aborting onto an unstable support', 'until rescue');
  refused(L, () => L.abortJob({ jobId: 'job1', siteId: 'moon', witness: LOWER_W(), cause: 'blocked' }), 'aborting onto an unknown support');
  refused(L, () => L.abortJob({ jobId: 'job1', siteId: 'trestle', witness: LOWER_W(), cause: 'blocked' }), 'aborting onto the reserved destination', 'reserved');
  refused(L, () => L.abortJob({ jobId: 'job1', siteId: 'rest_a', witness: LOWER_W() }), 'aborting with no cause');
  check(L.where('beam1') === 'team:job1' && L.reservations().length === 1, 'every refused abort leaves the team holding the beam with the reservation');
  L.abortJob({ jobId: 'job1', siteId: 'rest_a', witness: LOWER_W(), cause: 'route blocked by a fallen tree' });
  check(L.job('job1').status === 'aborted' && L.where('beam1') === 'rest_a' && L.reservations().length === 0, 'abort sets the beam down safely at a recorded support and drops every reservation');
  check(J(L.job('job1').assign) === '{}' && L.loads().length === 1, 'the supports are free, no beam was copied or deleted');
  const lg = L.log()[L.log().length - 1];
  check(lg.type === 'abort' && lg.from === 'team:job1' && lg.to === 'rest_a' && lg.phase === 'carry', 'the log says where the beam was set down and from which phase');
  refused(L, () => L.abortJob({ jobId: 'job1', cause: 'again' }), 'aborting an aborted job');
  refused(L, () => L.step({ jobId: 'job1', distance: 1, witness: W('carry'), cause: 'x' }), 'moving an aborted job');
  refused(L, () => L.advance({ jobId: 'job1', phase: 'align_dest', witness: W('align_dest'), cause: 'x' }), 'advancing an aborted job');
  sane(L, 'aborted');
  // the beam can be carried again later by a new job
  L.createTeamJob({ jobId: 'job2', loadId: 'beam1', assign: { front: 'r3', rear: 'r1' }, dest: 'dock', route: { length: 4, turns: 0 }, cause: 'try the other way' });
  check(L.job('job2').source === 'rest_a' && L.reservations().length === 1, 'a later job starts from where the beam was set down');
  // abort before the lift needs no witness and moves nothing
  const M = withJob(); runTo(M, 'engage');
  M.abortJob({ jobId: 'job1', cause: 'owner changed their mind' });
  check(M.job('job1').status === 'aborted' && M.where('beam1') === 'yard_bay' && M.reservations().length === 0, 'abort before the lift releases everything and the beam never moved');
  // abort from a paused carry and from a set-down
  const P = withJob(); runTo(P, 'carry'); P.reportFault({ jobId: 'job1', carrierId: 'r1', fault: 'battery', witness: { battery: 0.02 }, cause: 'low' });
  P.abortJob({ jobId: 'job1', siteId: 'rest_b', witness: LOWER_W(), cause: 'give up while paused' });
  check(P.job('job1').status === 'aborted' && P.where('beam1') === 'rest_b' && P.job('job1').pause === null, 'a paused carry can be aborted with a safe set-down');
  const Q = withJob(); runTo(Q, 'carry'); Q.reportFault({ jobId: 'job1', carrierId: 'r1', fault: 'battery', witness: { battery: 0.02 }, cause: 'low' });
  Q.lowerToSupport({ jobId: 'job1', siteId: 'rest_b', witness: LOWER_W(), cause: 'down' });
  Q.abortJob({ jobId: 'job1', cause: 'give up after set-down' });
  check(Q.job('job1').status === 'aborted' && Q.where('beam1') === 'rest_b' && Q.reservations().length === 0 && Q.job('job1').setDown === null, 'a set-down job can be aborted without moving the beam');
  // abort at lower (beam already on the destination) leaves it there
  const R = withJob(); runTo(R, 'lower');
  R.abortJob({ jobId: 'job1', cause: 'stop after lowering' });
  check(R.where('beam1') === 'trestle' && R.job('job1').status === 'aborted', 'an abort after lowering leaves the beam on its destination support');
  sane(Q, 'q'); sane(R, 'r');
  pass('blocked route: readable refusal, abort needs a witnessed safe set-down, reservations drop, the beam is never lost, a later job can carry it');
}

// ---------- 10. the player as a support ----------
{
  const L = world();
  L.addLoad(Object.assign({ cause: 'light beam' }, BEAM, { loadId: 'light', mass: 2, allowPlayer: true, place: 'dock' }));
  check(L.explainLift('light', { front: 'r1', rear: 'pl' }).ok === true, 'a robot and the player can carry a light beam when the rules allow');
  check(/rules do not let the player/.test(L.explainLift('beam1', { front: 'r1', rear: 'pl' }).reason), 'the player cannot hold a load the rules forbid');
  L.addLoad(Object.assign({ cause: 'heavy but allowed' }, BEAM, { loadId: 'heavy', mass: 4, allowPlayer: true, place: 'rest_a' }));
  check(/can carry 1.5 but its share/.test(L.explainLift('heavy', { front: 'r1', rear: 'pl' }).reason), 'the player is limited by capacity too');
  L.createTeamJob({ jobId: 'jp', loadId: 'light', assign: { front: 'r1', rear: 'pl' }, dest: 'trestle', route: { length: 4, turns: 0 }, cause: 'owner helps' });
  const P = (phase, mod) => {
    const w = { supports: { front: Object.assign({}, SUP[phase]), rear: ({ approach: { distance: 0.5, stamina: 0.9 }, align: { anchorDistance: 0.01 }, engage: { supportEngaged: true, holdActionVisible: true }, lift: { supportEngaged: true, holdActionVisible: true, capacityOk: true, stamina: 0.8, targetError: 0.01 }, carry: { supportEngaged: true, holdActionVisible: true, cargoAttached: true, stamina: 0.7, targetError: 0.01 }, align_dest: { supportEngaged: true, holdActionVisible: true, targetError: 0.01 }, lower: { supportEngaged: true, holdActionVisible: true }, return: { handsFree: true } })[phase] } };
    Object.assign(w, SHR[phase], phase === 'carry' ? { commandedSpeed: 0.5 } : {});
    if (mod) mod(w);
    return deepFreeze(w);
  };
  const adv = (p, mod) => () => L.advance({ jobId: 'jp', phase: p, witness: P(p, mod), cause: 'phase ' + p });
  adv('approach')(); adv('align')();
  refused(L, adv('engage', (w) => { w.supports.rear.holdActionVisible = false; }), 'the player engaging with no visible hold action', 'holdActionVisible');
  refused(L, adv('engage', (w) => { delete w.supports.rear.holdActionVisible; }), 'the player engaging with the hold action missing');
  adv('engage')();
  refused(L, adv('lift', (w) => { w.supports.rear.stamina = 0.15; }), 'the player lifting when too tired', 'below the 0.2');
  refused(L, adv('lift', (w) => { w.supports.rear.holdActionVisible = false; }), 'the player lifting with no visible hold', 'holdActionVisible');
  refused(L, adv('lift', (w) => { w.supports.rear.battery = 0.9; delete w.supports.rear.stamina; }), 'the player witnessed by a battery number instead of stamina');
  adv('lift')();
  adv('carry')();
  check(L.teamSpeed('jp') === 0.5, 'with the player in the team the slowest speed is the player speed');
  refused(L, () => L.step({ jobId: 'jp', distance: 1, witness: P('carry', (w) => { w.commandedSpeed = 0.6; }), cause: 'too fast for the player' }), 'moving faster than the player can walk', 'slowest support (pl, 0.5)');
  refused(L, () => L.reportFault({ jobId: 'jp', carrierId: 'pl', fault: 'traction', witness: { tractionLost: true }, cause: 'x' }), 'a traction fault for the player', 'no traction');
  L.reportFault({ jobId: 'jp', carrierId: 'pl', fault: 'battery', witness: { stamina: 0.02 }, cause: 'the owner is out of breath' });
  check(L.job('jp').status === 'paused' && L.job('jp').pause.carrierId === 'pl', 'a tired player pauses the whole team');
  L.lowerToSupport({ jobId: 'jp', siteId: 'rest_b', witness: LOWER_W(), cause: 'set down for a rest' });
  check(L.where('light') === 'rest_b', 'the light beam is set down at a recorded support');
  refused(L, () => L.swapTool({ carrierId: 'pl', tool: 'jaw', cause: 'x' }), 'swapping the tool of the player', 'no tool');
  // player release needs holdReleased
  const R = world(); R.addLoad(Object.assign({ cause: 'light' }, BEAM, { loadId: 'light', mass: 2, allowPlayer: true, place: 'dock' }));
  R.createTeamJob({ jobId: 'jp', loadId: 'light', assign: { front: 'r1', rear: 'pl' }, dest: 'trestle', route: { length: 2, turns: 0 }, cause: 'owner helps' });
  for (const p of ['approach', 'align', 'engage', 'lift', 'carry']) R.advance({ jobId: 'jp', phase: p, witness: (() => { const w = JSON.parse(J(W(p))); const pw = P(p); w.supports.rear = JSON.parse(J(pw.supports.rear)); if (p === 'carry') { w.commandedSpeed = 0.5; w.corridorWidth = 3; } return deepFreeze(w); })(), cause: p });
  R.step({ jobId: 'jp', distance: 2, witness: P('carry'), cause: 'walk' });
  R.advance({ jobId: 'jp', phase: 'align_dest', witness: P('align_dest'), cause: 'there' });
  R.advance({ jobId: 'jp', phase: 'lower', witness: P('lower'), cause: 'down' });
  refused(R, () => R.releaseSupport({ jobId: 'jp', anchorId: 'rear', completionId: 'pr', witness: REL_W(), cause: 'player lets go' }), 'the player releasing without holdReleased', 'holdReleased');
  R.releaseSupport({ jobId: 'jp', anchorId: 'rear', completionId: 'pr', witness: deepFreeze({ destSupport: true, stableTarget: true, holdReleased: true }), cause: 'player lets go' });
  R.releaseSupport({ jobId: 'jp', anchorId: 'front', completionId: 'fr', witness: REL_W(), cause: 'robot lets go' });
  refused(R, () => R.advance({ jobId: 'jp', phase: 'return', witness: W('return'), cause: 'x' }), 'the player returning with a robot witness', 'handsFree');
  R.advance({ jobId: 'jp', phase: 'return', witness: deepFreeze({ supports: { front: SUP.return, rear: { handsFree: true } } }), cause: 'done' });
  check(R.job('jp').status === 'done' && R.where('light') === 'trestle', 'a robot and the player carried the light beam');
  sane(L, 'player'); sane(R, 'player done');
  pass('the player is a support kind with its own limits: visible hold action, stamina, speed and capacity, rules must allow it');
}

// ---------- 11. swapping a tool while loaded or reserved ----------
{
  const L = withJob();
  refused(L, () => L.swapTool({ carrierId: 'r1', tool: 'jaw', cause: 'swap while reserved' }), 'swapping a tool while reserved', 'reserved or loaded');
  runTo(L, 'carry');
  refused(L, () => L.swapTool({ carrierId: 'r2', tool: 'jaw', cause: 'swap while loaded' }), 'swapping a tool while loaded', 'reserved or loaded');
  refused(L, () => L.swapTool({ carrierId: 'r3', tool: 'sword', cause: 'x' }), 'swapping to an unknown tool');
  refused(L, () => L.swapTool({ carrierId: 'ghost', tool: 'jaw', cause: 'x' }), 'swapping an unknown carrier');
  refused(L, () => L.swapTool({ carrierId: 'r3', tool: 'jaw' }), 'swapping with no cause');
  L.swapTool({ carrierId: 'r3', tool: 'grapple', cause: 'free robot swaps' });
  check(L.carriers().find((c) => c.id === 'r3').tool === 'grapple', 'a free robot may swap');
  const lg = L.log()[L.log().length - 1];
  check(lg.type === 'tool' && lg.from === 'saddle' && lg.to === 'grapple', 'the swap is logged with from and to');
  L.reportFault({ jobId: 'job1', carrierId: 'r1', fault: 'battery', witness: { battery: 0 }, cause: 'low' });
  refused(L, () => L.swapTool({ carrierId: 'r1', tool: 'jaw', cause: 'swap while paused' }), 'swapping while the team is paused');
  L.lowerToSupport({ jobId: 'job1', siteId: 'rest_a', witness: LOWER_W(), cause: 'down' });
  refused(L, () => L.swapTool({ carrierId: 'r1', tool: 'jaw', cause: 'swap before secured' }), 'swapping before the set-down is secured');
  L.secureLoad({ jobId: 'job1', witness: { loadSecured: true, stableTarget: true }, cause: 'secured' });
  L.swapTool({ carrierId: 'r1', tool: 'jaw', cause: 'now free' });
  check(L.carriers().find((c) => c.id === 'r1').tool === 'jaw', 'after the set-down is secured the robots are free to swap');
  refused(L, () => L.recoverJob({ jobId: 'job1', assign: { front: 'r1', rear: 'r2' }, route: { length: 3, turns: 0 }, cause: 'with a jaw' }), 'recovering with a robot that now has the wrong tool', 'wrong tool');
  pass('swapping a tool while reserved, loaded, paused or set down is refused; free robots may swap; the new tool is checked');
}

// ---------- 12. corrupt snapshots are rejected ----------
{
  const L = withJob(); runTo(L, 'carry'); L.step({ jobId: 'job1', distance: 4, witness: W('carry'), cause: 'half' });
  const good = L.snapshot();
  check(J(T.restoreTeamLedger(JSON.parse(J(good))).snapshot()) === J(good), 'a good snapshot restores identically');
  const bad = (name, fn, text) => {
    const s = JSON.parse(J(good)); fn(s);
    let err = null; try { T.restoreTeamLedger(s); } catch (e) { err = e; }
    check(err, 'a corrupt snapshot must be rejected: ' + name);
    if (text) check(String(err.message).indexOf(text) >= 0, name + ': the reason must say "' + text + '", it said "' + err.message + '"');
  };
  bad('wrong version', (s) => { s.version = 2; });
  bad('missing array', (s) => { delete s.loads; });
  for (const nul of [null, undefined, 5, 'x']) { let e2 = null; try { T.restoreTeamLedger(nul); } catch (e) { e2 = e; } check(e2, 'a snapshot that is not an object must be rejected'); }
  bad('duplicate carrier', (s) => { s.carriers.push(s.carriers[0]); }, 'duplicate');
  bad('carrier with unknown tool', (s) => { s.carriers[0].tool = 'sword'; });
  bad('player over the limit', (s) => { s.carriers.push({ id: 'px', kind: 'player', tool: 'hands', capacity: 9, maxSpeed: 0.4, width: 1 }); });
  bad('duplicate site', (s) => { s.sites.push(s.sites[0]); });
  bad('duplicate load', (s) => { s.loads.push(s.loads[0]); }, 'duplicate');
  bad('load with a view field', (s) => { s.loads[0].lod = 3; }, 'unexpected fields');
  bad('load at an unknown place', (s) => { s.loads[0].place = 'moon'; });
  bad('long beam with one anchor', (s) => { s.loads[0].anchors = { only: { offset: 0, share: 1 } }; });
  bad('two loads in one place', (s) => { s.loads.push(Object.assign(JSON.parse(J(s.loads[0])), { id: 'clone', place: 'team:job1' })); s.loads[0].place = 'trestle'; s.loads[1].place = 'trestle'; });
  bad('a phantom second beam in the team custody', (s) => { s.loads.push(Object.assign(JSON.parse(J(s.loads[0])), { id: 'phantom' })); });
  bad('load carried by a job that does not exist', (s) => { s.loads[0].place = 'team:ghost'; });
  bad('job with unknown load', (s) => { s.jobs[0].loadId = 'ghost'; });
  bad('job with a bad phase', (s) => { s.jobs[0].phase = 'dance'; });
  bad('job with a bad status', (s) => { s.jobs[0].status = 'asleep'; });
  bad('job with extra field', (s) => { s.jobs[0].mood = 'happy'; }, 'unexpected fields');
  bad('job without its reservation', (s) => { s.reservations = []; }, 'reservation');
  bad('reservation with no job', (s) => { s.reservations.push({ jobId: 'ghost', loadId: 'beam1', dest: 'dock', assign: {} }); });
  bad('reservation that disagrees', (s) => { s.reservations[0].dest = 'dock'; }, 'does not match');
  bad('reservation with other carriers', (s) => { s.reservations[0].assign.rear = 'r3'; }, 'does not match');
  bad('one carrier on two anchors', (s) => { s.jobs[0].assign.rear = 'r1'; s.reservations[0].assign.rear = 'r1'; }, 'two jobs');
  bad('job missing an anchor', (s) => { delete s.jobs[0].assign.rear; delete s.reservations[0].assign.rear; }, 'exactly the anchors');
  bad('load not where its phase says', (s) => { s.loads[0].place = 'yard_bay'; }, 'its load is at');
  bad('engaged flag wrong', (s) => { s.jobs[0].engaged = false; }, 'engaged');
  bad('moved before carrying', (s) => { s.jobs[0].phase = 'engage'; s.jobs[0].engaged = true; s.loads[0].place = 'yard_bay'; }, 'moved before carrying');
  bad('pose off the route', (s) => { s.jobs[0].pose.s = 99; }, 'outside its route');
  bad('released anchor in transit', (s) => { s.jobs[0].released = ['front']; }, 'releases');
  bad('fault on an active job', (s) => { s.jobs[0].pause = { carrierId: 'r1', fault: 'battery' }; }, 'not paused');
  bad('set-down record on an active job', (s) => { s.jobs[0].setDown = { siteId: 'rest_a', secured: false, fromPhase: 'carry', progress: 4 }; }, 'not set down');
  bad('log gap', (s) => { s.log[3].n = 99; }, 'bad log');
  bad('log without cause', (s) => { s.log[2].cause = ''; }, 'bad log');
  bad('duplicate completion', (s) => { s.completions = [{ id: 'c', op: 'x', ref: 'y' }, { id: 'c', op: 'x', ref: 'y' }]; });
  // a done job still holding supports; a job with its load missing at the destination
  const D = withJob(); runTo(D, 'return');
  const dg = D.snapshot();
  const badD = (name, fn) => { const s = JSON.parse(J(dg)); fn(s); let err = null; try { T.restoreTeamLedger(s); } catch (e) { err = e; } check(err, 'a corrupt finished snapshot must be rejected: ' + name); };
  check(J(T.restoreTeamLedger(JSON.parse(J(dg))).snapshot()) === J(dg), 'a finished job restores identically');
  badD('done job still holds supports', (s) => { s.jobs[0].assign = { front: 'r1', rear: 'r2' }; });
  badD('done job with its load elsewhere', (s) => { s.loads[0].place = 'dock'; });
  badD('done job with a reservation', (s) => { s.reservations.push({ jobId: 'job1', loadId: 'beam1', dest: 'trestle', assign: {} }); });
  badD('done job not at return', (s) => { s.jobs[0].phase = 'lower'; });
  badD('live job past release', (s) => { s.jobs[0].status = 'active'; s.reservations.push({ jobId: 'job1', loadId: 'beam1', dest: 'trestle', assign: { front: 'r1', rear: 'r2' } }); s.jobs[0].assign = { front: 'r1', rear: 'r2' }; });
  // paused and set-down audits
  const Pz = withJob(); runTo(Pz, 'carry'); Pz.reportFault({ jobId: 'job1', carrierId: 'r2', fault: 'battery', witness: { battery: 0 }, cause: 'low' });
  const pg = Pz.snapshot();
  check(J(T.restoreTeamLedger(JSON.parse(J(pg))).snapshot()) === J(pg), 'a paused job restores identically');
  const badP = (g, name, fn) => { const s = JSON.parse(J(g)); fn(s); let err = null; try { T.restoreTeamLedger(s); } catch (e) { err = e; } check(err, 'a corrupt snapshot must be rejected: ' + name); };
  badP(pg, 'paused with no fault', (s) => { s.jobs[0].pause = null; });
  badP(pg, 'paused with an unknown fault', (s) => { s.jobs[0].pause.fault = 'smoke'; });
  badP(pg, 'paused by a robot not in the job', (s) => { s.jobs[0].pause.carrierId = 'r3'; });
  Pz.lowerToSupport({ jobId: 'job1', siteId: 'rest_a', witness: LOWER_W(), cause: 'down' });
  const sg = Pz.snapshot();
  check(J(T.restoreTeamLedger(JSON.parse(J(sg))).snapshot()) === J(sg), 'a set-down job restores identically');
  badP(sg, 'set down with the load somewhere else', (s) => { s.loads[0].place = 'rest_b'; });
  badP(sg, 'set down with no record', (s) => { s.jobs[0].setDown = null; });
  badP(sg, 'set down with a bad record', (s) => { s.jobs[0].setDown.fromPhase = 'approach'; });
  badP(sg, 'set down with a pose that disagrees', (s) => { s.jobs[0].pose.s = 1; });
  badP(sg, 'set down with supports not engaged', (s) => { s.jobs[0].engaged = false; });
  Pz.secureLoad({ jobId: 'job1', witness: { loadSecured: true, stableTarget: true }, cause: 'secure' });
  const eg = Pz.snapshot();
  check(J(T.restoreTeamLedger(JSON.parse(J(eg))).snapshot()) === J(eg), 'a secured set-down restores identically');
  badP(eg, 'secured with supports still held', (s) => { s.jobs[0].assign = { front: 'r1', rear: 'r2' }; s.reservations[0].assign = { front: 'r1', rear: 'r2' }; });
  pass('restore rejects corrupt data: duplicates, phantom beams, reservation mismatch, wrong place for phase, log gaps, bad faults, bad set-downs');
}

// ---------- 13. reads are copies; nothing aliases the ledger or the witness ----------
{
  const L = withJob();
  L.job('job1').assign.front = 'r3'; L.jobs()[0].phase = 'lift'; L.loads()[0].place = 'moon'; L.carriers().find((c) => c.id === 'r1').capacity = 99; L.reservations()[0].dest = 'x'; L.log().pop(); L.sites().pop(); L.load('beam1').anchors.front.share = 7;
  check(L.job('job1').assign.front === 'r1' && L.job('job1').phase === 'request' && L.where('beam1') === 'yard_bay' && L.carriers().find((c) => c.id === 'r1').capacity === 5 && L.reservations()[0].dest === 'trestle' && L.load('beam1').anchors.front.share === 0.5, 'reads must return copies');
  const assign = { front: 'r1', rear: 'r2' };
  const M = world(); M.createTeamJob({ jobId: 'job1', loadId: 'beam1', assign, dest: 'trestle', route: { length: 5, turns: 0 }, cause: 'x' });
  assign.rear = 'r3'; check(M.job('job1').assign.rear === 'r2', 'the job must not alias the arguments');
  const anchors = { a: { offset: -1.5, share: 0.5 }, b: { offset: 1.5, share: 0.5 } };
  M.addLoad(Object.assign({ cause: 'x' }, BEAM, { loadId: 'b2', place: 'dock', anchors })); anchors.a.share = 0.9;
  check(M.load('b2').anchors.a.share === 0.5, 'the load must not alias the arguments');
  check(L.load('nothing') === null && L.job('nothing') === null && L.where('nothing') === null, 'unknown reads give null');
  pass('reads are copies and inputs are copied');
}

// ---------- 14. the log: every operation is a gapless line with a cause ----------
{
  const L = withJob(); runTo(L, 'return');
  const log = L.log();
  check(log.length > 20 && log.every((e, i) => e.n === i + 1 && typeof e.cause === 'string' && e.cause.length > 3), 'every log line is numbered from 1 without gaps and has a named cause');
  const types = log.map((e) => e.type);
  for (const t of ['carrier', 'site', 'load', 'reserve', 'phase', 'step', 'release']) check(types.indexOf(t) >= 0, 'the log must contain a ' + t + ' line');
  const reserve = log.find((e) => e.type === 'reserve');
  check(reserve.job === 'job1' && reserve.load === 'beam1' && reserve.assign.front === 'r1' && reserve.from === 'yard_bay' && reserve.to === 'trestle', 'the reserve line names the job, load, supports and places');
  const lift = log.find((e) => e.type === 'phase' && e.phase === 'lift');
  check(lift.from === 'yard_bay' && lift.to === 'team:job1', 'the lift line shows the custody move into the team job');
  const lower = log.find((e) => e.type === 'phase' && e.phase === 'lower');
  check(lower.from === 'team:job1' && lower.to === 'trestle', 'the lower line shows the custody move onto the destination');
  const custody = log.filter((e) => e.type === 'phase' && e.from !== e.to).map((e) => e.from + '>' + e.to);
  check(custody.join(' ') === 'yard_bay>team:job1 team:job1>trestle', 'the only custody moves of the beam are into the team and onto the destination');
  const rl = log.filter((e) => e.type === 'release');
  check(rl.length === 2 && rl[0].last === false && rl[1].last === true && rl[1].at === 'trestle', 'two release lines, the last one marked');
  pass('log: gapless, every line has a cause, custody moves are exactly yard bay to team to destination');
}

// ---------- 15. exact boundaries: the limit itself is allowed, a hair beyond is not ----------
{
  const L = withJob({ route: { length: 0.3, turns: 0 } });
  const adv = (p, mod) => L.advance({ jobId: 'job1', phase: p, witness: W(p, mod), cause: 'boundary ' + p });
  adv('approach', (w) => { for (const a of ['front', 'rear']) { w.supports[a].distance = 1; w.supports[a].battery = 0.1; } });
  adv('align', (w) => { for (const a of ['front', 'rear']) w.supports[a].anchorDistance = 0.05; });
  adv('engage');
  adv('lift', (w) => { for (const a of ['front', 'rear']) { w.supports[a].battery = 0.2; w.supports[a].targetError = 0.05; } });
  adv('carry', (w) => { w.corridorWidth = 1.5; w.commandedSpeed = 0.8; for (const a of ['front', 'rear']) { w.supports[a].battery = 0.1; w.supports[a].targetError = 0.05; } });
  const stp = (mod, d) => () => L.step({ jobId: 'job1', distance: d || 0.1, witness: W('carry', mod), cause: 'tiny step' });
  const base = (w) => { w.corridorWidth = 3; };
  // every support is checked on every step
  for (const a of ['front', 'rear']) {
    for (const [k, bad] of [['battery', 0.09], ['targetError', 0.06], ['tractionOk', false], ['cargoAttached', false], ['supportEngaged', false], ['battery', undefined], ['battery', 'UNKNOWN']]) {
      refused(L, stp((w) => { base(w); if (bad === undefined) delete w.supports[a][k]; else w.supports[a][k] = bad; }), 'a step with support ' + a + ' ' + k + ' = ' + String(bad), k);
    }
    refused(L, stp((w) => { base(w); delete w.supports[a]; }), 'a step with no witness for support ' + a, 'waits');
  }
  refused(L, stp((w) => { base(w); w.supports.third = Object.assign({}, SUP.carry); }), 'a step with a phantom support', 'not part of this job');
  refused(L, stp((w) => { base(w); delete w.supports; }), 'a step with no supports witness', 'witness supports is missing');
  refused(L, stp((w) => { base(w); w.corridorWidth = 1.49; }), 'a step in a corridor 0.01 too narrow', 'corridorWidth');
  stp(base)();
  stp(base)();
  stp(base)();
  check(L.job('job1').pose.s === 0.3, 'three steps of 0.1 end exactly at the route length 0.3, not at a rounding error (' + L.job('job1').pose.s + ')');
  L.advance({ jobId: 'job1', phase: 'align_dest', witness: W('align_dest', (w) => { for (const a of ['front', 'rear']) w.supports[a].targetError = 0.05; }), cause: 'arrive' });
  // lowering exactly at the distance limit is allowed
  const M = withJob(); runTo(M, 'carry');
  M.reportFault({ jobId: 'job1', carrierId: 'r1', fault: 'battery', witness: { battery: 0.0999 }, cause: 'just below the floor' });
  M.lowerToSupport({ jobId: 'job1', siteId: 'rest_a', witness: deepFreeze(Object.assign({}, LOWER_W(), { siteDistance: 2 })), cause: 'exactly at the reach' });
  check(M.where('beam1') === 'rest_a', 'lowering to a support exactly at the reach limit is allowed');
  // another load already resting on a support: no lowering there
  const N = withJob(); runTo(N, 'carry');
  N.addLoad(Object.assign({ cause: 'in the way' }, BEAM, { loadId: 'beam2', place: 'rest_b' }));
  N.reportFault({ jobId: 'job1', carrierId: 'r1', fault: 'battery', witness: { battery: 0 }, cause: 'low' });
  refused(N, () => N.lowerToSupport({ jobId: 'job1', siteId: 'rest_b', witness: LOWER_W(), cause: 'onto another beam' }), 'lowering onto a support that is taken', 'is taken');
  refused(N, () => N.abortJob({ jobId: 'job1', siteId: 'rest_b', witness: LOWER_W(), cause: 'onto another beam' }), 'aborting onto a support that is taken', 'is taken');
  refused(N, () => N.resume({ jobId: 'job1', witness: W('resume', (w) => { delete w.supports.rear; }), cause: 'x' }), 'resuming with a support not witnessed', 'waits');
  N.resume({ jobId: 'job1', witness: W('resume'), cause: 'ok' });
  refused(N, () => N.resume({ jobId: 'job1', witness: W('resume'), cause: 'again' }), 'resuming a job that is not paused', 'not paused');
  // an aborted job is not a delivery
  const A = withJob(); runTo(A, 'engage'); A.abortJob({ jobId: 'job1', cause: 'cancel' });
  check(A.delivered().length === 0, 'an aborted job delivers nothing');
  // unknown anchor name for a release is named; a phantom support in a team of one load
  pass('exact boundaries are allowed, a hair beyond is refused, every support is checked on every step, float steps end exactly');
}

// ---------- 16. more corrupt snapshots, built from clean ones ----------
{
  const L = world();
  L.registerCarrier({ carrierId: 'r4', tool: 'saddle', capacity: 5, maxSpeed: 1, cause: 'fourth robot' });
  L.addLoad(Object.assign({ cause: 'second beam' }, BEAM, { loadId: 'beam2', place: 'dock' }));
  L.createTeamJob({ jobId: 'a', loadId: 'beam1', assign: { front: 'r1', rear: 'r2' }, dest: 'trestle', route: { length: 5, turns: 0 }, cause: 'one' });
  L.createTeamJob({ jobId: 'b', loadId: 'beam2', assign: { front: 'r3', rear: 'r4' }, dest: 'rest_a', route: { length: 5, turns: 0 }, cause: 'two' });
  const good = L.snapshot();
  check(J(T.restoreTeamLedger(JSON.parse(J(good))).snapshot()) === J(good), 'a snapshot with two independent jobs restores identically');
  const bad = (name, fn, text) => {
    const s = JSON.parse(J(good)); fn(s);
    let err = null; try { T.restoreTeamLedger(s); } catch (e) { err = e; }
    check(err, 'a corrupt snapshot must be rejected: ' + name);
    if (text) check(String(err.message).indexOf(text) >= 0, name + ': the reason must say "' + text + '", it said "' + err.message + '"');
  };
  bad('two loads in one place', (s) => { s.loads[1].place = 'yard_bay'; }, 'share one place');
  bad('two jobs on one load', (s) => { s.jobs[1].loadId = 'beam1'; s.reservations[1].loadId = 'beam1'; }, 'claim one load');
  bad('two jobs to one destination', (s) => { s.jobs[1].dest = 'trestle'; s.reservations[1].dest = 'trestle'; }, 'claim one load or destination');
  bad('one robot in two jobs', (s) => { s.jobs[1].assign.front = 'r1'; s.reservations[1].assign.front = 'r1'; }, 'in two jobs');
  bad('a destination occupied by another load', (s) => { s.loads[1].place = 'trestle'; s.jobs[1].source = 'trestle'; }, 'occupied');
  bad('a job with an unknown destination', (s) => { s.jobs[0].dest = 'moon'; s.reservations[0].dest = 'moon'; });
  bad('a job with an unknown source', (s) => { s.jobs[0].source = 'moon'; });
  bad('a job with a fractional turn count', (s) => { s.jobs[0].route.turns = 0.5; });
  bad('a job with a zero length route', (s) => { s.jobs[0].route.length = 0; });
  bad('a job with a NaN pose', (s) => { s.jobs[0].pose.s = null; });
  bad('a job with a negative recovery count', (s) => { s.jobs[0].recoveries = -1; });
  bad('a reservation with extra fields', (s) => { s.reservations[0].mood = 1; });
  bad('a carrier with extra fields', (s) => { s.carriers[0].mood = 1; });
  bad('a site with extra fields', (s) => { s.sites[0].mood = 1; });
  bad('an anchor share that is too big', (s) => { s.loads[0].anchors.front.share = 0.9; });
  pass('restore rejects two loads in one place, two jobs on one load or destination, a robot in two jobs, occupied destinations, bad routes and extra fields');
}

console.log('ALL OK: ' + passes + ' groups passed');
