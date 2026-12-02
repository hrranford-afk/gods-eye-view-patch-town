// Locked test for the custody ledger (custody.js). Do not edit to make a broken version pass.
const C = require('../custody.js');
process.on('uncaughtException', (e) => { console.error('FAIL: the test crashed: ' + (e && e.message)); process.exit(1); });
function check(ok, why) { if (!ok) { console.error('FAIL: ' + why); process.exit(1); } }
const J = (o) => JSON.stringify(o);
let passes = 0;
function pass(msg) { passes++; console.log('PASS: ' + msg); }

check(C && typeof C.createLedger === 'function' && typeof C.restoreLedger === 'function' && typeof C.stockCounts === 'function' && typeof C.audit === 'function', 'createLedger, restoreLedger, stockCounts and audit must be exported');

// ---------- good witnesses ----------
const GOOD = {
  approach: { routeClear: true, groundOk: true, battery: 0.9 },
  align: { anchorDistance: 0.01, orientationOk: true, jointLimitsOk: true, collisionFree: true },
  engage: { gripContact: true, toolLocked: true, supportedLoadInPlace: true },
  transfer: { poseContinuous: true, capacityOk: true, stable: true, battery: 0.8 },
  travel: { cargoAttached: true, sweptClear: true, terrainOk: true, battery: 0.7 },
  align_dest: { destinationClear: true, orientationOk: true, collisionFree: true, validSupport: true },
  lower: { destSupport: true, stableTarget: true },
  release: { destSupport: true, stableTarget: true, jawsOpen: true },
  return: { armFolded: true, noCargo: true }
};
const EDGE_W = {
  tender: { itemSupportedOnDeck: true, tenderStable: true },
  dock: { tenderAtDock: true, itemSupportedOnDock: true },
  yard_bay: { bayClear: true, itemSupportedInBay: true }
};
const INSTALL_W = { fastened: true, poseOk: true, orientationOk: true, supported: true };
for (const o of [GOOD, EDGE_W, INSTALL_W]) { Object.values(o).forEach((v) => { if (v && typeof v === 'object') Object.freeze(v); }); Object.freeze(o); } // the ledger must never write to a witness it is given
const STAGES = [{ name: 'frame', sockets: { beam1: 'plank' } }, { name: 'tank', sockets: { m1: 'metal', m2: 'metal' } }];

function world(tool, capacity) {
  const L = C.createLedger();
  L.registerRobot({ robotId: 'r1', tool: tool || 'grapple', capacity: capacity || 5, cause: 'robot arrives' });
  L.defineBuild({ buildId: 'cistern', stages: STAGES, cause: 'owner picks the cistern' });
  return L;
}
function bring(L, id, kind, mass) {
  L.addItem({ id, kind, mass: mass || 2, place: 'water', cause: 'washed up ' + id });
  L.transfer({ id, to: 'tender', witness: EDGE_W.tender, cause: 'loaded on tender' });
  L.transfer({ id, to: 'dock', witness: EDGE_W.dock, cause: 'unloaded at dock' });
  L.transfer({ id, to: 'yard_bay', witness: EDGE_W.yard_bay, cause: 'placed in yard bay' });
}
const STEPS = ['approach', 'align', 'engage', 'transfer', 'travel', 'align_dest', 'lower', 'release', 'return'];
function runTo(L, job, upto, extra) {
  for (const p of STEPS.slice(STEPS.indexOf(L.job(job).phase) + 1)) {
    const a = { jobId: job, phase: p, witness: Object.assign({}, GOOD[p], extra || {}), cause: 'step ' + p };
    if (p === 'release') a.completionId = 'done_' + job;
    L.advance(a);
    if (p === upto) return;
  }
}
// run fn, demand it throws, and demand the ledger is byte-identical afterwards (no change, no log)
function refused(L, fn, why, text) {
  const before = J(L.snapshot()); let err = null;
  try { fn(); } catch (e) { err = e; }
  check(err, why + ' (it must be refused)');
  check(J(L.snapshot()) === before, why + ' (a refused call must change nothing and log nothing)');
  if (text) check(String(err.message).indexOf(text) >= 0, why + ' (the reason must say "' + text + '", it said "' + err.message + '")');
}
// every operation keeps the invariants and the stock view equals items in yard_bay
function sane(L, label) {
  try { C.audit(L); } catch (e) { check(false, label + ': audit failed: ' + e.message); }
  const s = C.stockCounts(L), items = L.items();
  const n = (k) => items.filter((i) => i.kind === k && i.place === 'yard_bay').length;
  check(s.planks === n('plank') && s.rope === n('rope') && s.glass === n('glass') && s.metal === n('metal'), label + ': stock counts must equal the items in yard_bay');
  check(new Set(items.map((i) => i.id)).size === items.length, label + ': item ids must be unique');
  const log = L.log(); log.forEach((e, i) => check(e.n === i + 1, label + ': log numbers must be gapless'));
}

// ---------- 1. adding items ----------
{
  const L = world();
  refused(L, () => L.addItem({ id: 'p1', kind: 'plank', mass: 2, place: 'water' }), 'adding an item without a named cause');
  refused(L, () => L.addItem({ id: 'p1', kind: 'plank', mass: 2, place: 'water', cause: '  ' }), 'adding an item with a blank cause');
  L.addItem({ id: 'p1', kind: 'plank', mass: 2, place: 'water', cause: 'found' });
  check(L.item('p1').place === 'water' && L.where('p1') === 'water', 'a new plank must be in the water where it was added');
  refused(L, () => L.addItem({ id: 'p1', kind: 'rope', mass: 1, place: 'dock', cause: 'again' }), 'duplicate item ids');
  refused(L, () => L.addItem({ id: 'p2', kind: 'banana', mass: 1, place: 'water', cause: 'x' }), 'unknown kind');
  refused(L, () => L.addItem({ id: 'p2', kind: 'plank', mass: 0, place: 'water', cause: 'x' }), 'zero mass');
  refused(L, () => L.addItem({ id: 'p2', kind: 'plank', mass: NaN, place: 'water', cause: 'x' }), 'NaN mass');
  refused(L, () => L.addItem({ id: 'p:2', kind: 'plank', mass: 1, place: 'water', cause: 'x' }), 'an id with a colon');
  refused(L, () => L.addItem({ id: 'p2', kind: 'plank', mass: 1, place: 'moon', cause: 'x' }), 'an unknown place');
  refused(L, () => L.addItem({ id: 'p2', kind: 'plank', mass: 1, place: 'gripper:r1', cause: 'x' }), 'creating an item inside a gripper');
  refused(L, () => L.addItem({ id: 'p2', kind: 'plank', mass: 1, place: 'installed:cistern:beam1', cause: 'x' }), 'creating an item already installed');
  refused(L, () => L.addItem({ id: 'p2', kind: 'plank', mass: 1, place: 'site:cistern:nosuch', cause: 'x' }), 'a place at an undeclared socket');
  refused(L, () => L.addItem({ id: 'p2', kind: 'rope', mass: 1, place: 'site:cistern:beam1', cause: 'x' }), 'wrong material at a socket');
  for (const k of C.KINDS) L.addItem({ id: 'k_' + k, kind: k, mass: 1, place: 'dock', cause: 'kind ' + k });
  check(C.KINDS.join() === 'plank,rope,glass,metal,float,buoy,tin,shell,crate,net', 'the game kinds must be exactly plank, rope, glass, metal, float, buoy, tin, shell, crate, net');
  sane(L, 'after adding');
  pass('adding items: ids, kinds, mass, places, causes');
}

// ---------- 2. arrival chain edges ----------
{
  const L = world();
  L.addItem({ id: 'p1', kind: 'plank', mass: 2, place: 'water', cause: 'found' });
  refused(L, () => L.transfer({ id: 'p1', to: 'dock', witness: EDGE_W.dock, cause: 'skip' }), 'jumping from water to dock');
  refused(L, () => L.transfer({ id: 'p1', to: 'yard_bay', witness: EDGE_W.yard_bay, cause: 'skip' }), 'jumping from water to the yard bay');
  refused(L, () => L.transfer({ id: 'zz', to: 'tender', witness: EDGE_W.tender, cause: 'x' }), 'moving an unknown item');
  refused(L, () => L.transfer({ id: 'p1', to: 'tender', cause: 'x' }), 'a transfer with no witness');
  refused(L, () => L.transfer({ id: 'p1', to: 'tender', witness: EDGE_W.tender }), 'a transfer with no cause');
  const steps = [['tender', 'water'], ['dock', 'tender'], ['yard_bay', 'dock']];
  for (const [to, from] of steps) {
    for (const k of Object.keys(EDGE_W[to])) {
      for (const bad of [false, 'UNKNOWN', undefined, 1, null]) {
        const w = Object.assign({}, EDGE_W[to]); if (bad === undefined) delete w[k]; else w[k] = bad;
        refused(L, () => L.transfer({ id: 'p1', to, witness: w, cause: 'x' }), 'a transfer to ' + to + ' with witness ' + k + ' = ' + String(bad));
      }
    }
    const r = L.transfer({ id: 'p1', to, witness: EDGE_W[to], cause: 'move to ' + to });
    check(r.ok === true && L.where('p1') === to, 'a good transfer to ' + to + ' must move the item');
    const last = L.log()[L.log().length - 1];
    check(last.type === 'transfer' && last.from === from && last.to === to && last.cause === 'move to ' + to, 'the log must name from, to and cause of the transfer to ' + to);
    sane(L, 'after ' + to);
  }
  refused(L, () => L.transfer({ id: 'p1', to: 'dock', witness: EDGE_W.dock, cause: 'back' }), 'moving backwards from the yard bay');
  // replay of an arrival with a completion id
  const M = world();
  M.addItem({ id: 'p1', kind: 'plank', mass: 2, place: 'water', cause: 'found' });
  M.transfer({ id: 'p1', to: 'tender', witness: EDGE_W.tender, cause: 'load', completionId: 'load1' });
  const n = M.log().length, snap = J(M.snapshot());
  const again = M.transfer({ id: 'p1', to: 'tender', witness: EDGE_W.tender, cause: 'load', completionId: 'load1' });
  check(again.replayed === true && M.log().length === n && J(M.snapshot()) === snap, 'replaying a transfer completion must do nothing');
  pass('arrival chain water, tender, dock, yard bay needs a witness for every step');
}

// ---------- 3. reservation is not possession, wrong tool/material/capacity, two jobs ----------
{
  const L = world();
  bring(L, 'p1', 'plank', 2);
  const before = J(C.stockCounts(L));
  L.createJob({ jobId: 'j1', itemId: 'p1', robotId: 'r1', dest: 'site:cistern:beam1', cause: 'owner asks' });
  check(L.where('p1') === 'yard_bay' && J(C.stockCounts(L)) === before, 'a reservation is not possession: the plank must stay in the yard bay and stock must not change');
  check(L.reservations().length === 1 && L.reservations()[0].itemId === 'p1' && L.reservations()[0].dest === 'site:cistern:beam1' && L.reservations()[0].robotId === 'r1' && L.reservations()[0].tool === 'grapple', 'the reservation must hold item, destination, robot and tool');
  check(L.job('j1').phase === 'request' && L.job('j1').status === 'active', 'a new job must be at the request phase');
  sane(L, 'after reserve');
  // P10 two jobs claim one object
  L.registerRobot({ robotId: 'r2', tool: 'grapple', capacity: 5, cause: 'second robot' });
  L.defineBuild({ buildId: 'shed', stages: [{ name: 'f', sockets: { beam1: 'plank' } }], cause: 'second build' });
  refused(L, () => L.createJob({ jobId: 'j2', itemId: 'p1', robotId: 'r2', dest: 'site:shed:beam1', cause: 'also wants it' }), 'a second job claiming the same plank', 'already reserved');
  check(L.reservations().length === 1 && L.jobs().length === 1, 'exactly one job must win the plank');
  bring(L, 'p2', 'plank', 2);
  refused(L, () => L.createJob({ jobId: 'j3', itemId: 'p2', robotId: 'r2', dest: 'site:cistern:beam1', cause: 'same destination' }), 'a second job claiming the same destination', 'taken or reserved');
  refused(L, () => L.createJob({ jobId: 'j3', itemId: 'p2', robotId: 'r1', dest: 'site:shed:beam1', cause: 'busy robot' }), 'a robot taking a second job', 'already has a job');
  refused(L, () => L.createJob({ jobId: 'j1', itemId: 'p2', robotId: 'r2', dest: 'site:shed:beam1', cause: 'dup job' }), 'a duplicate job id');
  // wrong tool, wrong material, capacity
  const M = world('magnet', 5);
  bring(M, 'p1', 'plank', 2);
  refused(M, () => M.createJob({ jobId: 'j1', itemId: 'p1', robotId: 'r1', dest: 'site:cistern:beam1', cause: 'x' }), 'a magnet picking a plank', 'wrong tool');
  const N = world('grapple', 5);
  bring(N, 'g1', 'glass', 1);
  refused(N, () => N.createJob({ jobId: 'j1', itemId: 'g1', robotId: 'r1', dest: 'site:cistern:beam1', cause: 'x' }), 'glass sent to a plank socket (wrong material)', 'wrong material');
  bring(N, 'm1', 'metal', 1);
  refused(N, () => N.createJob({ jobId: 'j1', itemId: 'm1', robotId: 'r1', dest: 'site:cistern:m1', cause: 'x' }), 'a grapple on metal', 'wrong tool');
  const B = world('grapple', 5);
  bring(B, 'beam', 'plank', 9);
  refused(B, () => B.createJob({ jobId: 'j1', itemId: 'beam', robotId: 'r1', dest: 'site:cistern:beam1', cause: 'x' }), 'a long beam with a single robot (P07)', 'second');
  const D = world();
  D.addItem({ id: 'p1', kind: 'plank', mass: 2, place: 'dock', cause: 'x' });
  refused(D, () => D.createJob({ jobId: 'j1', itemId: 'p1', robotId: 'r1', dest: 'site:cistern:beam1', cause: 'x' }), 'reserving a plank that is not in the yard bay');
  bring(D, 'p9', 'plank', 2);
  refused(D, () => D.createJob({ jobId: 'j1', itemId: 'p9', robotId: 'r1', dest: 'yard_bay', cause: 'x' }), 'a destination that is not a site socket');
  refused(D, () => D.createJob({ jobId: 'j1', itemId: 'p9', robotId: 'rX', dest: 'site:cistern:beam1', cause: 'x' }), 'an unknown robot');
  refused(D, () => D.createJob({ jobId: 'j1', itemId: 'nope', robotId: 'r1', dest: 'site:cistern:beam1', cause: 'x' }), 'an unknown item');
  refused(D, () => D.createJob({ jobId: 'j1', itemId: 'p9', robotId: 'r1', dest: 'site:cistern:beam1' }), 'a job with no cause');
  pass('reservation is not possession; wrong tool, wrong material, over capacity and double claims are refused with reasons');
}

// ---------- 4. every witness key, every phase ----------
{
  for (let pi = 0; pi < STEPS.length; pi++) {
    const phase = STEPS[pi];
    const L = world(); bring(L, 'p1', 'plank', 2);
    L.createJob({ jobId: 'j1', itemId: 'p1', robotId: 'r1', dest: 'site:cistern:beam1', cause: 'go' });
    if (pi > 0) runTo(L, 'j1', STEPS[pi - 1]);
    const base = GOOD[phase];
    const attempt = (w, why, text) => refused(L, () => L.advance({ jobId: 'j1', phase, witness: w, cause: 'try', completionId: phase === 'release' ? 'c1' : undefined }), why, text);
    attempt(undefined, phase + ' with no witness at all');
    attempt(null, phase + ' with a null witness');
    attempt({}, phase + ' with an empty witness');
    for (const k of Object.keys(base)) {
      if (k === 'battery') continue;
      for (const bad of [false, 'UNKNOWN', undefined, 0, 'true', null, 1]) {
        if (k === 'anchorDistance' && bad === 0) continue; // a zero gap is a real measurement
        const w = Object.assign({}, base); if (bad === undefined) delete w[k]; else w[k] = bad;
        attempt(w, phase + ' with witness ' + k + ' = ' + String(bad));
      }
    }
    if (has(base, 'battery')) {
      for (const bad of [undefined, 'high', NaN, Infinity, null]) { const w = Object.assign({}, base); if (bad === undefined) delete w.battery; else w.battery = bad; attempt(w, phase + ' with battery ' + String(bad)); }
    }
    // the same witness works once it is all true
    const ok = L.advance({ jobId: 'j1', phase, witness: base, cause: 'good ' + phase, completionId: phase === 'release' ? 'c1' : undefined });
    check(ok.ok === true && L.job('j1').phase === phase, 'a fully true witness must advance ' + phase);
    sane(L, 'after ' + phase);
  }
  // timers and finished animations cannot stand in for a witness
  const L = world(); bring(L, 'p1', 'plank', 2);
  L.createJob({ jobId: 'j1', itemId: 'p1', robotId: 'r1', dest: 'site:cistern:beam1', cause: 'go' });
  runTo(L, 'j1', 'align');
  refused(L, () => L.advance({ jobId: 'j1', phase: 'engage', witness: { animationFinished: true, timerElapsed: true, gripContact: false, toolLocked: true, supportedLoadInPlace: true }, cause: 'anim done' }), 'P01: arm animation finished but no contact');
  check(L.where('p1') === 'yard_bay' && C.stockCounts(L).planks === 1, 'P01: no grip, lift or stock gain without contact');
  refused(L, () => L.advance({ jobId: 'j1', phase: 'engage', witness: { animationFinished: true, contact: true }, cause: 'anim done' }), 'the wrong witness names (a finished animation) in place of grip contact');
  pass('every phase refuses a missing, unknown or false witness value and changes nothing');
}
function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }

// ---------- 5. phase order, alignment, battery, route, carry rules ----------
{
  const L = world(); bring(L, 'p1', 'plank', 2);
  L.createJob({ jobId: 'j1', itemId: 'p1', robotId: 'r1', dest: 'site:cistern:beam1', cause: 'go' });
  refused(L, () => L.advance({ jobId: 'j1', phase: 'transfer', witness: GOOD.transfer, cause: 'skip' }), 'lifting straight after the request', 'out of order');
  refused(L, () => L.advance({ jobId: 'j1', phase: 'travel', witness: GOOD.travel, cause: 'skip' }), 'carrying with no lift', 'out of order');
  refused(L, () => L.advance({ jobId: 'j1', phase: 'request', witness: {}, cause: 'again' }), 'going back to the request phase');
  refused(L, () => L.advance({ jobId: 'j1', phase: 'warp', witness: {}, cause: 'x' }), 'an unknown phase');
  refused(L, () => L.advance({ jobId: 'zz', phase: 'approach', witness: GOOD.approach, cause: 'x' }), 'an unknown job');
  L.advance({ jobId: 'j1', phase: 'approach', witness: Object.assign({}, GOOD.approach, { battery: 0.1 }), cause: 'low but ok' });
  const M = world(); bring(M, 'p1', 'plank', 2);
  M.createJob({ jobId: 'j1', itemId: 'p1', robotId: 'r1', dest: 'site:cistern:beam1', cause: 'go' });
  refused(M, () => M.advance({ jobId: 'j1', phase: 'approach', witness: Object.assign({}, GOOD.approach, { battery: 0.09 }), cause: 'flat' }), 'approaching on a flat battery');
  refused(M, () => M.advance({ jobId: 'j1', phase: 'approach', witness: Object.assign({}, GOOD.approach, { routeClear: false }), cause: 'wall' }), 'P06: a blocked route');
  refused(M, () => M.advance({ jobId: 'j1', phase: 'approach', witness: Object.assign({}, GOOD.approach, { groundOk: false }), cause: 'mud' }), 'P13: wrong terrain');
  M.advance({ jobId: 'j1', phase: 'approach', witness: GOOD.approach, cause: 'go' });
  // P02 alignment
  for (const d of [0.0501, 0.2, 5, -0.0 + NaN, undefined, 'near', null, Infinity]) {
    const w = Object.assign({}, GOOD.align); if (d === undefined) delete w.anchorDistance; else w.anchorDistance = d;
    refused(M, () => M.advance({ jobId: 'j1', phase: 'align', witness: w, cause: 'x' }), 'P02: tool anchor distance ' + String(d));
  }
  M.advance({ jobId: 'j1', phase: 'align', witness: Object.assign({}, GOOD.align, { anchorDistance: 0.05 }), cause: 'on the limit' });
  // P04 carry without a locked tool
  refused(M, () => M.advance({ jobId: 'j1', phase: 'engage', witness: Object.assign({}, GOOD.engage, { toolLocked: false }), cause: 'unlocked' }), 'P04: engage with the tool not locked');
  refused(M, () => M.advance({ jobId: 'j1', phase: 'transfer', witness: GOOD.transfer, cause: 'unlocked' }), 'P04: lifting before the tool is engaged');
  check(M.job('j1').toolLocked === false, 'the tool must not read as locked before engage');
  M.advance({ jobId: 'j1', phase: 'engage', witness: GOOD.engage, cause: 'grip' });
  check(M.job('j1').toolLocked === true && M.where('p1') === 'yard_bay', 'engage locks the tool but the plank is still on the ground');
  // low battery refuses lift (P09 part)
  for (const b of [0.19, 0, -1]) refused(M, () => M.advance({ jobId: 'j1', phase: 'transfer', witness: Object.assign({}, GOOD.transfer, { battery: b }), cause: 'weak' }), 'a lift with battery ' + b);
  refused(M, () => M.advance({ jobId: 'j1', phase: 'transfer', witness: Object.assign({}, GOOD.transfer, { capacityOk: false }), cause: 'heavy' }), 'a lift the capacity witness refuses');
  M.advance({ jobId: 'j1', phase: 'transfer', witness: Object.assign({}, GOOD.transfer, { battery: 0.2 }), cause: 'just enough' });
  check(M.where('p1') === 'gripper:r1' && C.stockCounts(M).planks === 0, 'after the lift the plank is in the gripper and the stock view drops by one');
  refused(M, () => M.advance({ jobId: 'j1', phase: 'travel', witness: Object.assign({}, GOOD.travel, { battery: 0.05 }), cause: 'flat' }), 'P09: travelling on low charge');
  refused(M, () => M.advance({ jobId: 'j1', phase: 'travel', witness: Object.assign({}, GOOD.travel, { sweptClear: false }), cause: 'wall' }), 'P06: travelling through a blocked swept path');
  refused(M, () => M.advance({ jobId: 'j1', phase: 'travel', witness: Object.assign({}, GOOD.travel, { cargoAttached: false }), cause: 'dropped' }), 'travelling with cargo not attached');
  M.advance({ jobId: 'j1', phase: 'travel', witness: GOOD.travel, cause: 'carry' });
  check(M.where('p1') === 'gripper:r1', 'during travel the same plank stays in the same gripper');
  M.advance({ jobId: 'j1', phase: 'align_dest', witness: GOOD.align_dest, cause: 'reach' });
  M.advance({ jobId: 'j1', phase: 'lower', witness: GOOD.lower, cause: 'lower' });
  // P05 release over empty destination
  refused(M, () => M.advance({ jobId: 'j1', phase: 'release', witness: Object.assign({}, GOOD.release, { destSupport: false }), cause: 'air', completionId: 'c1' }), 'P05: releasing over empty space');
  refused(M, () => M.advance({ jobId: 'j1', phase: 'release', witness: Object.assign({}, GOOD.release, { stableTarget: false }), cause: 'wobble', completionId: 'c1' }), 'releasing onto an unstable target');
  refused(M, () => M.advance({ jobId: 'j1', phase: 'release', witness: GOOD.release, cause: 'no id' }), 'a release with no completion id');
  check(M.where('p1') === 'gripper:r1' && M.reservations().length === 1, 'a refused release keeps the plank in the gripper and keeps the reservation');
  refused(M, () => M.advance({ jobId: 'j1', phase: 'return', witness: GOOD.return, cause: 'early' }), 'returning with cargo still held', 'out of order');
  M.advance({ jobId: 'j1', phase: 'release', witness: GOOD.release, cause: 'set down', completionId: 'c1' });
  check(M.where('p1') === 'site:cistern:beam1' && M.reservations().length === 0 && C.stockCounts(M).planks === 0, 'release puts the plank at the site socket, frees the reservation and adds no stock');
  refused(M, () => M.advance({ jobId: 'j1', phase: 'return', witness: Object.assign({}, GOOD.return, { armFolded: false }), cause: 'arm out' }), 'returning with the arm not folded');
  M.advance({ jobId: 'j1', phase: 'return', witness: GOOD.return, cause: 'home' });
  check(M.job('j1').status === 'done', 'the job must be done after return');
  refused(M, () => M.advance({ jobId: 'j1', phase: 'return', witness: GOOD.return, cause: 'again' }), 'advancing a finished job');
  sane(M, 'after the whole job');
  pass('phase order, anchor distance 0.05, battery floors, route, lock, destination support');
}

// ---------- 6. replay of completions ----------
{
  const L = world(); bring(L, 'p1', 'plank', 2);
  L.createJob({ jobId: 'j1', itemId: 'p1', robotId: 'r1', dest: 'site:cistern:beam1', cause: 'go' });
  runTo(L, 'j1', 'return');
  const snap = J(L.snapshot()), n = L.log().length, stock = J(C.stockCounts(L));
  const rep = L.advance({ jobId: 'j1', phase: 'release', witness: GOOD.release, cause: 'again', completionId: 'done_j1' });
  check(rep.replayed === true, 'P12: a replayed completion must say it was replayed');
  check(J(L.snapshot()) === snap && L.log().length === n && J(C.stockCounts(L)) === stock, 'P12: replaying the release adds no stock, no item, no log line');
  check(L.items().length === 1, 'P12: still exactly one item');
  refused(L, () => L.advance({ jobId: 'j1', phase: 'approach', witness: GOOD.approach, cause: 'x', completionId: 'done_j1' }), 'reusing a completion id for a different step');
  L.install({ itemId: 'p1', completionId: 'ins1', witness: INSTALL_W, cause: 'fasten' });
  const s2 = J(L.snapshot());
  check(L.install({ itemId: 'p1', completionId: 'ins1', witness: INSTALL_W, cause: 'fasten' }).replayed === true && J(L.snapshot()) === s2, 'replaying an install does nothing');
  // a replay survives save and load
  const R = C.restoreLedger(JSON.parse(J(L.snapshot())));
  const s3 = J(R.snapshot());
  R.advance({ jobId: 'j1', phase: 'release', witness: GOOD.release, cause: 'again', completionId: 'done_j1' });
  check(J(R.snapshot()) === s3, 'a replayed completion must still do nothing after save and load');
  pass('replayed completions are idempotent, also across save and load');
}

// ---------- 7. save/load at every boundary ----------
{
  const L0 = world(); bring(L0, 'p1', 'plank', 2);
  L0.createJob({ jobId: 'j1', itemId: 'p1', robotId: 'r1', dest: 'site:cistern:beam1', cause: 'go' });
  let L = L0;
  const reload = () => { const s = J(L.snapshot()); const R = C.restoreLedger(JSON.parse(s)); check(J(R.snapshot()) === s, 'a restored ledger must give back an identical snapshot'); return R; };
  L = reload();
  check(L.reservations().length === 1 && L.job('j1').phase === 'request', 'restore must keep the reservation and the phase');
  for (const p of STEPS) {
    const a = { jobId: 'j1', phase: p, witness: GOOD[p], cause: 'step ' + p }; if (p === 'release') a.completionId = 'c1';
    const n = L.log().length; L.advance(a);
    check(L.log().length === n + 1, 'each good step logs exactly one line');
    L = reload();
    const holders = L.items().filter((i) => i.id === 'p1');
    check(holders.length === 1 && typeof holders[0].place === 'string', 'P11: after reload at ' + p + ' there must be exactly one plank at exactly one place');
    check(L.job('j1').phase === p, 'P11: the phase must survive reload at ' + p);
    check((L.reservations().length === 1) === (STEPS.indexOf(p) <= STEPS.indexOf('lower')), 'P11: the reservation must survive reload until release, then be gone (' + p + ')');
    sane(L, 'after reload at ' + p);
  }
  const last = L.log().length;
  L.install({ itemId: 'p1', completionId: 'i1', witness: INSTALL_W, cause: 'fasten' });
  check(L.log()[last].n === last + 1, 'log numbering must carry on after a restore');
  pass('save and load at every phase boundary keeps one plank, one place, reservation and phase');
}

// ---------- 8. restore rejects corrupt data ----------
{
  const L = world(); bring(L, 'p1', 'plank', 2); bring(L, 'p2', 'plank', 2);
  L.createJob({ jobId: 'j1', itemId: 'p1', robotId: 'r1', dest: 'site:cistern:beam1', cause: 'go' });
  runTo(L, 'j1', 'transfer');
  const good = L.snapshot();
  const mut = (f) => { const s = JSON.parse(J(good)); f(s); return s; };
  const bad = (f, why) => { let t = false; try { C.restoreLedger(mut(f)); } catch (e) { t = true; } check(t, 'restore must reject: ' + why); };
  C.restoreLedger(JSON.parse(J(good)));
  for (const v of [null, undefined, 5, 'x', [], {}]) { let t = false; try { C.restoreLedger(v); } catch (e) { t = true; } check(t, 'restore must reject ' + J(v)); }
  bad((s) => { s.version = 2; }, 'a wrong version');
  for (const k of ['items', 'robots', 'builds', 'jobs', 'reservations', 'completions', 'log']) bad((s) => { s[k] = {}; }, k + ' not an array');
  bad((s) => { s.items.push(Object.assign({}, s.items[0])); }, 'a duplicate item id');
  bad((s) => { s.items[0].place = 'nowhere'; }, 'an item at an unknown place');
  bad((s) => { s.items[0].kind = 'banana'; }, 'an unknown kind');
  bad((s) => { s.items[0].mass = -1; }, 'a negative mass');
  bad((s) => { s.items[0].lod = 'high'; }, 'a view field on an item');
  bad((s) => { delete s.items[0].mass; }, 'an item without mass');
  bad((s) => { s.items.find((i) => i.id === 'p2').place = 'gripper:r1'; }, 'two items in one gripper');
  bad((s) => { s.items.find((i) => i.id === 'p1').place = 'yard_bay'; }, 'a job past lift whose item is still in the bay');
  bad((s) => { s.reservations = []; }, 'an active job with no reservation');
  bad((s) => { s.reservations[0].dest = 'site:cistern:m1'; }, 'a reservation that disagrees with its job');
  bad((s) => { s.reservations.push({ id: 'ghost', itemId: 'p2', dest: 'site:cistern:m1', robotId: 'r1', tool: 'grapple' }); }, 'a reservation with no job');
  bad((s) => { s.jobs[0].toolLocked = false; }, 'a carrying job whose tool is not locked');
  bad((s) => { s.jobs[0].status = 'aborted'; }, 'an aborted job that still holds a reservation');
  bad((s) => { s.jobs[0].phase = 'warp'; }, 'an unknown phase');
  bad((s) => { s.jobs[0].status = 'weird'; }, 'an unknown job status');
  bad((s) => { s.log[3].n = 99; }, 'a gap in the log numbers');
  bad((s) => { s.log.pop(); s.log[s.log.length - 1].n = 7; }, 'a wrong log number');
  bad((s) => { s.log[0].cause = ''; }, 'a log line with no cause');
  bad((s) => { s.robots[0].tool = 'laser'; }, 'an unknown tool');
  bad((s) => { s.robots[0].capacity = 0; }, 'zero capacity');
  bad((s) => { s.builds[0].stage = 1; }, 'a build past a stage with nothing installed');
  bad((s) => { s.builds[0].stage = 9; }, 'a build stage beyond the last');
  bad((s) => { s.items.push({ id: 'x1', kind: 'rope', mass: 1, place: 'site:cistern:beam1' }); }, 'the wrong material at a socket');
  bad((s) => { s.items.push({ id: 'x1', kind: 'plank', mass: 1, place: 'gripper:ghost' }); }, 'an item in the gripper of an unknown robot');
  bad((s) => { s.completions.push({ id: 'c', op: 7, ref: 'j1' }); }, 'a bad completion record');
  bad((s) => { s.items.push({ id: 'x1', kind: 'plank', mass: 1, place: 'site:cistern:beam1' }); s.items.push({ id: 'x2', kind: 'plank', mass: 1, place: 'installed:cistern:beam1' }); }, 'two items on one socket');
  bad((s) => { s.jobs.push(Object.assign({}, s.jobs[0], { id: 'j9' })); }, 'two active jobs for one robot');
  pass('restore rejects corrupt data (' + 'many kinds' + ')');
}

// ---------- 9. loaded tool swap ----------
{
  const L = world(); bring(L, 'p1', 'plank', 2);
  refused(L, () => L.swapTool({ robotId: 'r1', tool: 'fork' }), 'a swap with no cause');
  refused(L, () => L.swapTool({ robotId: 'r1', tool: 'laser', cause: 'x' }), 'swapping to an unknown tool');
  refused(L, () => L.swapTool({ robotId: 'zz', tool: 'fork', cause: 'x' }), 'swapping an unknown robot');
  L.createJob({ jobId: 'j1', itemId: 'p1', robotId: 'r1', dest: 'site:cistern:beam1', cause: 'go' });
  refused(L, () => L.swapTool({ robotId: 'r1', tool: 'fork', cause: 'reserved tool' }), 'a swap while a job holds the tool');
  runTo(L, 'j1', 'transfer');
  refused(L, () => L.swapTool({ robotId: 'r1', tool: 'fork', cause: 'while loaded' }), 'P14: a swap while the plank is in the gripper', 'loaded');
  check(L.robots()[0].tool === 'grapple', 'the tool must be unchanged after a refused swap');
  L.advance({ jobId: 'j1', phase: 'travel', witness: GOOD.travel, cause: 'carry' });
  refused(L, () => L.swapTool({ robotId: 'r1', tool: 'fork', cause: 'while carrying' }), 'a swap while carrying', 'loaded');
  runTo(L, 'j1', 'return');
  refused(L, () => L.swapTool({ robotId: 'r1', tool: 'laser', cause: 'x' }), 'an unknown tool after the job');
  L.swapTool({ robotId: 'r1', tool: 'fork', cause: 'empty and parked' });
  check(L.robots()[0].tool === 'fork' && L.log()[L.log().length - 1].type === 'tool', 'an empty idle robot may swap its tool and the swap is logged');
  sane(L, 'after swap');
  pass('a loaded or reserved robot cannot swap its tool; an empty idle one can');
}

// ---------- 10. interrupted placement leaves a stable support ----------
{
  const L = world(); bring(L, 'p1', 'plank', 2);
  L.createJob({ jobId: 'j1', itemId: 'p1', robotId: 'r1', dest: 'site:cistern:beam1', cause: 'go' });
  runTo(L, 'j1', 'lower');
  const stock = J(C.stockCounts(L));
  refused(L, () => L.abortJob({ jobId: 'j1', cause: 'rain' }), 'P18: aborting mid-placement with no support witness');
  refused(L, () => L.abortJob({ jobId: 'j1', cause: 'rain', witness: { stableSupport: false, place: 'yard_bay' } }), 'P18: aborting with unstable support');
  refused(L, () => L.abortJob({ jobId: 'j1', cause: 'rain', witness: { stableSupport: true, place: 'water' } }), 'P18: aborting into the water');
  refused(L, () => L.abortJob({ jobId: 'j1', cause: 'rain', witness: { stableSupport: true, place: 'installed:cistern:beam1' } }), 'P18: aborting straight to installed');
  refused(L, () => L.abortJob({ jobId: 'j1', witness: { stableSupport: true, place: 'yard_bay' } }), 'P18: aborting with no cause');
  check(L.where('p1') === 'gripper:r1' && L.reservations().length === 1, 'P18: while no support is witnessed the plank stays supported in the gripper and stays reserved');
  L.abortJob({ jobId: 'j1', cause: 'rain stopped the job', witness: { stableSupport: true, place: 'yard_bay' } });
  check(L.where('p1') === 'yard_bay' && L.reservations().length === 0 && L.job('j1').status === 'aborted', 'P18: after a witnessed set-down the plank is in the yard bay and the reservation is gone');
  check(J(C.stockCounts(L)) !== stock && C.stockCounts(L).planks === 1, 'P18: the plank counts once in stock again, never twice');
  sane(L, 'after abort');
  refused(L, () => L.abortJob({ jobId: 'j1', cause: 'again' }), 'aborting twice');
  refused(L, () => L.advance({ jobId: 'j1', phase: 'return', witness: GOOD.return, cause: 'x' }), 'advancing an aborted job');
  L.createJob({ jobId: 'j2', itemId: 'p1', robotId: 'r1', dest: 'site:cistern:beam1', cause: 'resume' });
  runTo(L, 'j2', 'return');
  check(L.where('p1') === 'site:cistern:beam1' && C.stockCounts(L).planks === 0 && L.items().length === 1, 'P18: a resumed job places the same plank once');
  const M = world(); bring(M, 'p1', 'plank', 2);
  M.createJob({ jobId: 'j1', itemId: 'p1', robotId: 'r1', dest: 'site:cistern:beam1', cause: 'go' });
  runTo(M, 'j1', 'engage');
  M.abortJob({ jobId: 'j1', cause: 'owner cancelled' });
  check(M.where('p1') === 'yard_bay' && M.reservations().length === 0, 'cancelling before the lift frees the reservation and leaves the plank in the bay');
  const K = world(); bring(K, 'p1', 'plank', 2);
  K.createJob({ jobId: 'j1', itemId: 'p1', robotId: 'r1', dest: 'site:cistern:beam1', cause: 'go' });
  runTo(K, 'j1', 'lower');
  K.abortJob({ jobId: 'j1', cause: 'tide', witness: { stableSupport: true, place: 'site:cistern:beam1' } });
  check(K.where('p1') === 'site:cistern:beam1' && K.reservations().length === 0, 'a plank resting on the site socket stays there, not installed, no reservation');
  sane(K, 'after abort at site');
  refused(K, () => K.advanceStage({ buildId: 'cistern', cause: 'not installed' }), 'a stage advance with the plank only resting, not installed');
  // P09: battery dies mid carry -> stays supported, then a witnessed set-down recovers it
  const Q = world(); bring(Q, 'p1', 'plank', 2);
  Q.createJob({ jobId: 'j1', itemId: 'p1', robotId: 'r1', dest: 'site:cistern:beam1', cause: 'go' });
  runTo(Q, 'j1', 'transfer');
  refused(Q, () => Q.advance({ jobId: 'j1', phase: 'travel', witness: Object.assign({}, GOOD.travel, { battery: 0.01 }), cause: 'flat' }), 'P09: travel on a dead battery');
  check(Q.where('p1') === 'gripper:r1', 'P09: after the battery stop the plank stays supported in the gripper');
  Q.abortJob({ jobId: 'j1', cause: 'battery stop, set down at the yard', witness: { stableSupport: true, place: 'yard_bay' } });
  check(Q.where('p1') === 'yard_bay' && Q.items().length === 1, 'P09: recovery puts the one plank on a recorded support');
  pass('interrupted placement leaves the plank at one stable support; no double credit');
}

// ---------- 11. build stages need installed components ----------
{
  const L = world(); bring(L, 'p1', 'plank', 2);
  refused(L, () => L.advanceStage({ buildId: 'cistern', cause: 'timer ran out' }), 'P16: a build stage with no component', 'no installed component');
  refused(L, () => L.advanceStage({ buildId: 'nope', cause: 'x' }), 'advancing an unknown build');
  refused(L, () => L.advanceStage({ buildId: 'cistern' }), 'advancing with no cause');
  refused(L, () => L.install({ itemId: 'p1', completionId: 'i1', witness: INSTALL_W, cause: 'x' }), 'installing an item that is in the yard bay');
  L.createJob({ jobId: 'j1', itemId: 'p1', robotId: 'r1', dest: 'site:cistern:beam1', cause: 'go' });
  runTo(L, 'j1', 'return');
  refused(L, () => L.advanceStage({ buildId: 'cistern', cause: 'placed only' }), 'P16: a stage advance when the plank only rests on the socket');
  for (const k of Object.keys(INSTALL_W)) for (const bad of [false, 'UNKNOWN', undefined]) {
    const w = Object.assign({}, INSTALL_W); if (bad === undefined) delete w[k]; else w[k] = bad;
    refused(L, () => L.install({ itemId: 'p1', completionId: 'i1', witness: w, cause: 'x' }), 'install with witness ' + k + ' = ' + String(bad));
  }
  refused(L, () => L.install({ itemId: 'p1', witness: INSTALL_W, cause: 'x' }), 'install with no completion id');
  refused(L, () => L.install({ itemId: 'p1', completionId: 'i1', witness: INSTALL_W }), 'install with no cause');
  L.install({ itemId: 'p1', completionId: 'i1', witness: INSTALL_W, cause: 'bolted' });
  check(L.where('p1') === 'installed:cistern:beam1', 'an installed plank sits at installed:<build>:<socket>');
  refused(L, () => L.install({ itemId: 'p1', completionId: 'i2', witness: INSTALL_W, cause: 'again' }), 'installing an already installed plank');
  L.advanceStage({ buildId: 'cistern', cause: 'frame complete' });
  check(L.builds()[0].stage === 1, 'the build must be at stage 1 after the frame');
  refused(L, () => L.advanceStage({ buildId: 'cistern', cause: 'no metal' }), 'the next stage with no metal installed');
  const last = L.log()[L.log().length - 1];
  check(last.type === 'stage' && last.stage === 1, 'the stage advance must be logged');
  sane(L, 'after stage');
  const R = C.restoreLedger(JSON.parse(J(L.snapshot())));
  check(R.builds()[0].stage === 1 && R.where('p1') === 'installed:cistern:beam1', 'a restored build keeps its stage and its installed plank');
  // the wrong kind installed in a socket cannot pass a stage (two-socket stage)
  const M = world('magnet', 5); bring(M, 'm1', 'metal', 1); bring(M, 'm2', 'metal', 1);
  M.defineBuild({ buildId: 'tank', stages: [{ name: 'shell', sockets: { a: 'metal', b: 'metal' } }], cause: 'tank' });
  M.createJob({ jobId: 'j1', itemId: 'm1', robotId: 'r1', dest: 'site:tank:a', cause: 'go' });
  runTo(M, 'j1', 'return');
  M.install({ itemId: 'm1', completionId: 'i1', witness: INSTALL_W, cause: 'bolt a' });
  refused(M, () => M.advanceStage({ buildId: 'tank', cause: 'half done' }), 'a stage with one of two sockets installed');
  M.createJob({ jobId: 'j2', itemId: 'm2', robotId: 'r1', dest: 'site:tank:b', cause: 'go' });
  runTo(M, 'j2', 'return');
  M.install({ itemId: 'm2', completionId: 'i2', witness: INSTALL_W, cause: 'bolt b' });
  M.advanceStage({ buildId: 'tank', cause: 'both in' });
  refused(M, () => M.advanceStage({ buildId: 'tank', cause: 'again' }), 'advancing a finished build');
  pass('a build stage cannot advance without an installed component');
}

// ---------- 11b. occupied places, capacity boundary ----------
{
  const L = world('grapple', 2); bring(L, 'p1', 'plank', 2); // mass equals capacity: allowed
  L.createJob({ jobId: 'j1', itemId: 'p1', robotId: 'r1', dest: 'site:cistern:beam1', cause: 'at the limit' });
  check(L.reservations().length === 1, 'a load exactly equal to the capacity must be allowed');
  L.addItem({ id: 'squatter', kind: 'plank', mass: 1, place: 'site:cistern:beam1', cause: 'something already lies on the socket' });
  refused(L, () => L.addItem({ id: 'squatter2', kind: 'plank', mass: 1, place: 'site:cistern:beam1', cause: 'again' }), 'two items on one site socket');
  runTo(L, 'j1', 'lower');
  refused(L, () => L.advance({ jobId: 'j1', phase: 'release', witness: GOOD.release, cause: 'set down', completionId: 'c1' }), 'releasing onto an occupied socket', 'occupied');
  check(L.where('p1') === 'gripper:r1', 'a refused release keeps the plank supported in the gripper');
  refused(L, () => L.abortJob({ jobId: 'j1', cause: 'blocked', witness: { stableSupport: true, place: 'site:cistern:beam1' } }), 'a set-down onto an occupied socket');
  L.abortJob({ jobId: 'j1', cause: 'blocked, back to the bay', witness: { stableSupport: true, place: 'dock' } });
  check(L.where('p1') === 'dock' && L.items().length === 2, 'a set-down on the dock keeps both items');
  sane(L, 'after occupied');
  pass('occupied sockets refuse release and set-down; a load equal to capacity is allowed');
}

// ---------- 12. stock is only a derived view ----------
{
  const L = world();
  check(J(C.stockCounts(L)) === J({ planks: 0, rope: 0, glass: 0, metal: 0 }), 'empty stock is planks 0, rope 0, glass 0, metal 0 (keys in that order)');
  const kinds = ['plank', 'plank', 'rope', 'glass', 'metal', 'net', 'crate'];
  kinds.forEach((k, i) => { bring(L, 'i' + i, k, 1); sane(L, 'bring ' + k); });
  check(J(C.stockCounts(L)) === J({ planks: 2, rope: 1, glass: 1, metal: 1 }), 'stock must count only plank, rope, glass, metal items in the yard bay');
  const s = C.stockCounts(L); s.planks = 99;
  check(C.stockCounts(L).planks === 2, 'editing a stock result must not change the ledger');
  const snap = L.snapshot();
  check(!('stock' in snap) && !('counts' in snap) && !('planks' in snap), 'the ledger must not store stock as a second source of truth');
  L.addItem({ id: 'far', kind: 'plank', mass: 1, place: 'dock', cause: 'on the dock' });
  check(C.stockCounts(L).planks === 2, 'a plank on the dock is not stock');
  L.createJob({ jobId: 'j1', itemId: 'i0', robotId: 'r1', dest: 'site:cistern:beam1', cause: 'go' });
  check(C.stockCounts(L).planks === 2, 'reserved planks are still in stock until lifted');
  runTo(L, 'j1', 'transfer'); check(C.stockCounts(L).planks === 1, 'a lifted plank leaves the stock view'); sane(L, 'lifted');
  runTo(L, 'j1', 'return'); check(C.stockCounts(L).planks === 1, 'a placed plank is not stock'); sane(L, 'placed');
  check(J(C.stockCounts(C.restoreLedger(JSON.parse(J(L.snapshot()))))) === J(C.stockCounts(L)), 'restore must give the same stock view');
  pass('stock counts are a derived view of items in yard_bay after every operation');
}

// ---------- 13. identity does not depend on any view ----------
{
  const run = (extra) => {
    const L = world(); bring(L, 'p1', 'plank', 2);
    L.createJob({ jobId: 'j1', itemId: 'p1', robotId: 'r1', dest: 'site:cistern:beam1', cause: 'go' });
    const seen = [];
    for (const p of STEPS) {
      const a = { jobId: 'j1', phase: p, witness: Object.assign({}, GOOD[p], extra(p)), cause: 'step ' + p, lod: extra(p).lod, camera: extra(p).camera };
      if (p === 'release') a.completionId = 'c1';
      L.advance(a); seen.push(L.where('p1'));
    }
    return { snap: J(L.snapshot()), seen: seen.join('|'), keys: Object.keys(L.item('p1')).sort().join() };
  };
  const a = run(() => ({})), b = run((p) => ({ lod: p.length % 2 ? 'low' : 'high', camera: { x: p.length, y: 2 }, zoom: 3 }));
  check(a.snap === b.snap, 'P17: changing render detail or camera must not change the ledger at all');
  check(a.seen === b.seen, 'P17: the plank must be in the same places whatever the view');
  check(a.keys === 'id,kind,mass,place', 'an item record must hold only id, kind, mass and place; no view data');
  check(a.snap.indexOf('lod') < 0 && a.snap.indexOf('camera') < 0, 'no view data may reach the snapshot');
  pass('identity and custody are independent of render detail and camera');
}

// ---------- 14. atomic failure, aliasing, log ----------
{
  const L = world(); bring(L, 'p1', 'plank', 2);
  const w = JSON.parse(J(GOOD.approach)); L.createJob({ jobId: 'j1', itemId: 'p1', robotId: 'r1', dest: 'site:cistern:beam1', cause: 'go' });
  L.advance({ jobId: 'j1', phase: 'approach', witness: w, cause: 'a' });
  check(J(w) === J(GOOD.approach), 'the ledger must not change the witness it is given');
  const listed = L.items(); listed[0].place = 'moon'; listed[0].id = 'hacked';
  check(L.where('p1') === 'yard_bay' && L.item('hacked') === null, 'changing a returned item must not change the ledger');
  const sn = L.snapshot(); sn.items.length = 0; sn.log.length = 0;
  check(L.items().length === 1 && L.log().length > 0, 'changing a snapshot must not change the ledger');
  const lg = L.log(); lg[0].cause = 'x'; check(L.log()[0].cause !== 'x', 'changing a returned log must not change the ledger');
  const jb = L.job('j1'); jb.phase = 'release'; check(L.job('j1').phase === 'approach', 'changing a returned job must not change the ledger');
  const ro = L.reservations(); ro[0].itemId = 'zz'; check(L.reservations()[0].itemId === 'p1', 'changing a returned reservation must not change the ledger');
  const stages = JSON.parse(J(STAGES)); const M = C.createLedger(); M.defineBuild({ buildId: 'b', stages, cause: 'x' }); stages[0].sockets.zz = 'rope';
  check(!('zz' in M.builds()[0].stages[0].sockets), 'changing the stages you passed must not change the build');
  refused(M, () => M.defineBuild({ buildId: 'b', stages: STAGES, cause: 'dup' }), 'a duplicate build id');
  refused(M, () => M.defineBuild({ buildId: 'c', stages: [], cause: 'x' }), 'a build with no stages');
  refused(M, () => M.defineBuild({ buildId: 'c', stages: [{ name: 's', sockets: {} }], cause: 'x' }), 'a stage with no sockets');
  refused(M, () => M.defineBuild({ buildId: 'c', stages: [{ name: 's', sockets: { a: 'banana' } }], cause: 'x' }), 'a socket with an unknown kind');
  refused(M, () => M.defineBuild({ buildId: 'c', stages: [{ name: 's', sockets: { a: 'plank' } }, { name: 't', sockets: { a: 'plank' } }], cause: 'x' }), 'the same socket name twice');
  refused(M, () => M.registerRobot({ robotId: 'r', tool: 'laser', capacity: 1, cause: 'x' }), 'a robot with an unknown tool');
  refused(M, () => M.registerRobot({ robotId: 'r', tool: 'jaw', capacity: 0, cause: 'x' }), 'a robot with no capacity');
  M.registerRobot({ robotId: 'r', tool: 'jaw', capacity: 1, cause: 'x' });
  refused(M, () => M.registerRobot({ robotId: 'r', tool: 'jaw', capacity: 1, cause: 'x' }), 'a duplicate robot id');
  for (const e of L.log()) check(typeof e.cause === 'string' && e.cause.trim().length > 0 && typeof e.type === 'string', 'every log line needs a type and a named cause');
  sane(L, 'end');
  pass('refused calls change nothing; nothing leaks through copies; every log line has a cause');
}
console.log('PASS: all ' + passes + ' custody groups passed');
