// Locked test for PART 3 (swap.js): the tool swap job state machine. Do not edit to make a broken version pass.
// Loads only mounts.js, rack.js and swap.js. Pure: no files, no network, no timers, no built-in random
// (a seeded generator lives inside this file).
const M = require('../mounts.js');
const R = require('../rack.js');
const S = require('../swap.js');
process.on('uncaughtException', (e) => { console.error('FAIL: the test crashed: ' + (e && e.message)); process.exit(1); });
function check(ok, why) { if (!ok) { console.error('FAIL: ' + why); process.exit(1); } }
const J = (o) => JSON.stringify(o);
const cp = (o) => JSON.parse(JSON.stringify(o));
let groups = 0;
function pass(msg) { groups++; console.log('PASS: ' + msg); }
function deepFreeze(o) { if (o && typeof o === 'object') { Object.freeze(o); Object.values(o).forEach(deepFreeze); } return o; }
function plain(e) { return e instanceof Error && e.name === 'Error' && typeof e.message === 'string' && e.message.length > 6; }

check(S && ['createSwaps', 'restoreSwaps', 'audit'].every((k) => typeof S[k] === 'function'), 'createSwaps, restoreSwaps and audit must be exported');
const PH = ['reserved', 'parked', 'supported', 'unlocked', 'withdrawn', 'seated', 'locked', 'tested', 'released'];
check(J(S.PHASES) === J(PH) && J(S.STATES) === J(PH.concat(['aborted'])), 'PHASES must be reserved, parked, supported, unlocked, withdrawn, seated, locked, tested, released and STATES the same plus aborted');
const WK = {
  reserve: ['replacementAtWorkshop'],
  park: ['robotStationary', 'onWorkshopGround', 'unloaded', 'powerOff'],
  support: ['robotParked', 'powerOff', 'rackSupportsOldTool'],
  unlock: ['robotParked', 'powerOff', 'latchUnlocked'],
  withdraw: ['robotParked', 'powerOff', 'oldToolOnRack'],
  seat: ['robotParked', 'powerOff', 'newToolSeated'],
  lock: ['robotParked', 'powerOff', 'latchConfirmed'],
  test: ['unloaded', 'powerOnTestPassed'],
  release: ['workshopClear']
};
const AW = {
  reserved: ['jobStopped'], parked: ['jobStopped'], supported: ['jobStopped'], unlocked: ['jobStopped', 'latchConfirmed'],
  withdrawn: ['jobStopped', 'oldToolRefitted', 'latchConfirmed'],
  seated: ['jobStopped', 'newToolRemoved', 'oldToolRefitted', 'latchConfirmed'], locked: ['jobStopped', 'newToolRemoved', 'oldToolRefitted', 'latchConfirmed'], tested: ['jobStopped', 'newToolRemoved', 'oldToolRefitted', 'latchConfirmed']
};
check(J(S.WITNESS) === J(WK), 'WITNESS must list the facts every step needs: ' + J(WK));
check(J(S.ABORT_WITNESS) === J(AW), 'ABORT_WITNESS must list the facts an abort needs in each phase: ' + J(AW));

const STEPS = ['park', 'support', 'unlock', 'withdraw', 'seat', 'lock', 'test', 'release'];
const wit = (keys) => { const o = {}; keys.forEach((k) => { o[k] = true; }); return Object.freeze(o); };
const WIT = {}; Object.keys(WK).forEach((k) => { WIT[k] = wit(WK[k]); });
const AWIT = {}; Object.keys(AW).forEach((k) => { AWIT[k] = wit(AW[k]); });
const cr = (c) => ({ kind: 'crate', crate: c });
const rk = (s) => ({ kind: 'rack', slot: s });
const on = (r, m, role) => ({ kind: 'robot', robot: r, mount: m, role: role || 'tool' });

function mkRack() {
  const L = R.createRack({ slots: ['s1', 's2', 's3', 's4'], cause: 'test rack' });
  const o = (fn, a) => { L[fn](Object.assign({ cause: 'set up' }, a)); };
  o('addCrate', { id: 'c1', delivered: true }); o('addCrate', { id: 'c2', delivered: false });
  o('addRobot', { id: 'rS', frame: 'S', serial: 'SN-001' }); o('addRobot', { id: 'rM', frame: 'M', serial: 'SN-002' });
  const part = (id, cls, at, condition) => o('addPart', { id, class: cls, condition: condition || 'good', at });
  part('jaw1', 'jaw', on('rS', 'W1')); part('blade1', 'blade', on('rS', 'F1')); part('basket1', 'basket', on('rS', 'D1'));
  part('red1', 'reducer', on('rM', 'W2', 'adapter')); part('jaw2', 'jaw', on('rM', 'W2'), 'worn'); part('hblade1', 'heavy_blade', on('rM', 'F2'));
  part('grap1', 'grapple', rk('s1')); part('scoop1', 'scoop', rk('s3'));
  part('hook1', 'hook', cr('c1')); part('tamp1', 'tamper', cr('c1')); part('gant1', 'gantry', cr('c1')); part('trl1', 'trailer', cr('c1'));
  part('plant1', 'planter', cr('c2'));
  return L;
}
function mk() { return S.createSwaps({ rack: mkRack(), cause: 'test workshop' }); }
const RES = (o) => Object.assign({ job: 'j1', robot: 'rS', mount: 'W1', slot: 's2', oldTool: 'jaw1', newTool: 'grap1', witness: WIT.reserve, cause: 'test reserve' }, o || {});
const SPEC = (o) => { const r = RES(o); delete r.witness; delete r.cause; return r; };
function snapOf(L) { return J(L.snapshot()); }
function call(L, op, job, w, cause) {
  return L[op]({ job: job || 'j1', witness: w === undefined ? WIT[op] : w, cause: cause === undefined ? 'test ' + op : cause });
}
function refuse(L, fn, why, word) {
  const before = snapOf(L), n = L.log().length, rn = L.rack.log().length;
  let err = null;
  try { fn(); } catch (e) { err = e; }
  check(err !== null, 'must refuse: ' + why);
  check(plain(err), 'the refusal must be a plain Error with a plain reason (' + why + '), got ' + (err && err.name) + ': ' + (err && err.message));
  check(snapOf(L) === before, 'a refused call must change nothing, not even in the rack (' + why + ')');
  check(L.log().length === n && L.rack.log().length === rn, 'a refused call must write nothing in either log (' + why + ')');
  if (word) check(err.message.toLowerCase().indexOf(word.toLowerCase()) >= 0, 'the reason for (' + why + ') must mention "' + word + '", got: ' + err.message);
  return err.message;
}
// the number of tools never changes and each one is in exactly one place; the log is gapless
function inv(L, label) {
  S.audit(L);
  R.audit(L.rack);
  const parts = L.rack.parts();
  check(parts.length === 13, label + ': no tool may be lost or made: 13 parts expected, got ' + parts.length);
  const used = new Set();
  for (const p of parts) { const k = J(p.place); if (p.place.kind === 'rack' || p.place.kind === 'robot') { check(!used.has(k), label + ': two tools in one place ' + k); used.add(k); } }
  const c = L.rack.counts();
  check(c.crate + c.rack + c.robot + c.transit === 13, label + ': every tool must be in exactly one place');
  check(c.transit === 0, label + ': a swap job must never leave a tool in transit');
  for (const lg of [L.log(), L.rack.log()]) check(lg.every((e, i) => e.n === i + 1 && typeof e.cause === 'string' && e.cause.trim() && typeof e.type === 'string'), label + ': the logs must be numbered 1, 2, 3 with no gaps and every entry needs a cause');
}
function ok(L, fn, label) {
  const n = L.log().length;
  const r = fn();
  check(L.log().length === n + 1, (label || 'call') + ': one successful call must add exactly one entry to the swap log');
  inv(L, label || 'call');
  return r;
}
function rackOk(L, fn) { const n = L.log().length; fn(); check(L.log().length === n, 'a call on the rack must not write to the swap log'); inv(L, 'rack call'); }
function advance(L, to, job) {
  const upto = PH.indexOf(to);
  for (let i = PH.indexOf(L.job(job || 'j1').state) + 1; i <= upto; i++) ok(L, () => call(L, STEPS[i - 1], job), 'advance ' + STEPS[i - 1]);
}
function jobAt(state) {
  const L = mk();
  ok(L, () => L.reserve(RES()), 'reserve');
  if (state === 'aborted') { advance(L, 'supported'); ok(L, () => L.abort({ job: 'j1', witness: AWIT.supported, cause: 'stop' }), 'abort'); }
  else advance(L, state);
  return L;
}
// where must the tools of the standard job be in each state? [jaw1, grap1]
function expectTools(L, state, label) {
  const at = PH.indexOf(state);
  let exp;
  if (state === 'aborted' || at <= 3) exp = [on('rS', 'W1'), rk('s1')];
  else if (at === 4) exp = [rk('s2'), rk('s1')];
  else exp = [rk('s2'), on('rS', 'W1')];
  check(J(L.rack.where('jaw1')) === J(exp[0]) && J(L.rack.where('grap1')) === J(exp[1]), label + ': in state ' + state + ' the old tool must be at ' + J(exp[0]) + ' and the new tool at ' + J(exp[1]) + ', got ' + J(L.rack.where('jaw1')) + ' and ' + J(L.rack.where('grap1')));
  const tool = (state === 'aborted' || at <= 3) ? 'jaw1' : at === 4 ? null : 'grap1';
  check(L.toolOn('rS', 'W1') === tool, label + ': in state ' + state + ' the W1 mount must hold ' + tool + ', holds ' + L.toolOn('rS', 'W1'));
}

// ===================================================================== creation
{
  const L = mk();
  check(L.log().length === 1 && J(L.log()[0]) === J({ n: 1, type: 'create', cause: 'test workshop' }), 'a new swap ledger must have one log entry: #1 create with its cause, got ' + J(L.log()));
  check(L.jobs().length === 0 && L.active().length === 0 && L.job('j1') === null && L.toolOn('zz', 'W1') === null && L.toolOn('rS', 'W2') === null, 'a new swap ledger has no jobs');
  check(L.toolOn('rS', 'W1') === 'jaw1' && L.toolOn('rM', 'W2') === 'jaw2' && L.toolOn('rS', 'H1') === null, 'toolOn must name the tool on a mount, or null');
  check(typeof L.rack.snapshot === 'function' && L.rack.parts().length === 13, 'the ledger must expose its rack');
  const rack = mkRack();
  const L2 = S.createSwaps({ rack, cause: 'shared' });
  check(L2.rack === rack, 'the swap ledger must use the rack it is given');
  for (const [name, a] of [['no arguments', undefined], ['null', null], ['no cause', { rack: mkRack() }], ['a blank cause', { rack: mkRack(), cause: ' ' }], ['no rack', { cause: 'x' }], ['a rack that is not a ledger', { rack: { slots: [] }, cause: 'x' }], ['a null rack', { rack: null, cause: 'x' }]]) {
    let e = null; try { S.createSwaps(a); } catch (x) { e = x; }
    check(plain(e), 'createSwaps must refuse with a plain reason: ' + name + (e ? '' : ' (it did not refuse)'));
  }
  const busy = mkRack(); busy.reserve({ job: 'old', robot: 'rS', mount: 'W1', slot: 's2', oldTool: 'jaw1', newTool: 'grap1', cause: 'x' });
  let e = null; try { S.createSwaps({ rack: busy, cause: 'x' }); } catch (x) { e = x; }
  check(plain(e), 'createSwaps must refuse a rack that already holds reservations');
  for (const v of [null, {}, 'x', { snapshot() {}, rack: null }]) { let e2 = null; try { S.audit(v); } catch (x) { e2 = x; } check(plain(e2), 'audit must throw a plain Error for ' + J(v)); }
  pass('createSwaps: uses the rack it is given, needs a cause, refuses a busy rack');
}

// ===================================================================== the full story
{
  const L = mk();
  check(J(L.rack.robot('rS')) === J(mkRack().robot('rS')), 'the fixture must start the same each time');
  const robot0 = J(L.rack.robot('rS')), other0 = J(L.rack.robot('rM'));
  const r = ok(L, () => L.reserve(RES()), 'reserve');
  check(J(r) === J({ ok: true, job: 'j1', state: 'reserved' }), 'reserve must return ok, job and state, got ' + J(r));
  expectTools(L, 'reserved', 'story');
  check(J(L.job('j1')) === J({ job: 'j1', robot: 'rS', serial: 'SN-001', mount: 'W1', slot: 's2', oldTool: 'jaw1', newTool: 'grap1', newFrom: rk('s1'), state: 'reserved', phases: ['reserved'] }), 'the job view is wrong: ' + J(L.job('j1')));
  check(J(L.active()) === J(['j1']) && L.rack.claim('j1') !== null && L.rack.robot('rS').reservedBy === 'j1', 'a reserved job is active and holds a claim in the rack');
  check(J(L.log()[1]) === J({ n: 2, type: 'reserve', cause: 'test reserve', job: 'j1', robot: 'rS', mount: 'W1', slot: 's2', oldTool: 'jaw1', newTool: 'grap1' }), 'the reserve log entry is wrong: ' + J(L.log()[1]));
  let state = 'reserved';
  const snaps = [snapOf(L)];
  STEPS.forEach((op, i) => {
    const n = L.log().length, rn = L.rack.log().length;
    const res = ok(L, () => call(L, op, 'j1', undefined, 'cause of ' + op), op);
    state = PH[i + 1];
    check(J(res) === J({ ok: true, job: 'j1', state }), op + ' must return ok, job and state ' + state + ', got ' + J(res));
    check(L.job('j1').state === state && J(L.job('j1').phases) === J(PH.slice(0, i + 2)), op + ': the job must be ' + state + ' with its phases so far, got ' + J(L.job('j1')));
    expectTools(L, state, op);
    check(J(L.log()[n]) === J({ n: n + 1, type: op, cause: 'cause of ' + op, job: 'j1', state }), op + ' log entry wrong: ' + J(L.log()[n]));
    const moved = op === 'withdraw' || op === 'seat' || op === 'release';
    check(L.rack.log().length === rn + (moved ? 1 : 0), op + ': the rack log must grow only when a tool or the reservation moves, grew by ' + (L.rack.log().length - rn));
    check(L.rack.claims().length === (op === 'release' ? 0 : 1) && J(L.active()) === J(op === 'release' ? [] : ['j1']), op + ': the job must hold its claim until it is released');
    // a save and restore at every phase boundary gives the same ledger and the same single tool in one place
    const saved = L.snapshot();
    const back = S.restoreSwaps(deepFreeze(cp(saved)));
    check(J(back.snapshot()) === J(saved), op + ': a restore must give an identical ledger');
    expectTools(back, state, 'restored ' + op);
    inv(back, 'restored ' + op);
    snaps.push(J(saved));
    // doing the same step again is always refused, and changes nothing
    refuse(L, () => call(L, op), 'the same step again: ' + op, 'already');
  });
  check(L.toolOn('rS', 'W1') === 'grap1' && J(L.rack.where('jaw1')) === J(rk('s2')) && L.rack.slot('s2').part === 'jaw1', 'at the end the new tool is on the robot and the old tool is kept on the rack');
  check(L.rack.robot('rS').reservedBy === null && L.rack.slot('s1').reservedBy === null && L.rack.slot('s2').reservedBy === null && L.active().length === 0, 'a released job frees the robot and both slots');
  check(J(L.rack.robot('rM')) === other0, 'the other robot must be untouched');
  const after = L.rack.robot('rS');
  check(after.serial === 'SN-001' && after.wear === 0 && after.id === 'rS' && after.frame === 'S' && after.mass === 4, 'the robot keeps its serial, wear and frame across the swap');
  check(J(Object.assign({}, after, { mounts: null })) === J(Object.assign({}, JSON.parse(robot0), { mounts: null })), 'nothing about the robot may change except its tools');
  check(L.log().map((e) => e.type).join() === 'create,reserve,park,support,unlock,withdraw,seat,lock,test,release', 'the swap log must hold one entry per step in order');
  check(L.rack.log().filter((e) => e.type === 'place').length === 2 && L.rack.log().filter((e) => e.type === 'reserve').length === 1 && L.rack.log().filter((e) => e.type === 'release').length === 1, 'the rack log must show one reserve, two moves and one release');
  const placeLog = L.rack.log().filter((e) => e.type === 'place');
  check(placeLog.every((e) => e.by === 'j1' && e.cause.indexOf('cause') >= 0), 'the moves must be logged with the job and the cause of the step');
  // every restore from the middle, continued, ends exactly like the straight run
  const end = snapOf(L);
  for (let i = 0; i < snaps.length - 1; i++) {
    const R2 = S.restoreSwaps(cp(JSON.parse(snaps[i])));
    for (let j = i; j < STEPS.length; j++) call(R2, STEPS[j], 'j1', undefined, 'cause of ' + STEPS[j]);
    check(snapOf(R2) === end, 'a restore from phase ' + PH[i] + ' followed by the rest must end exactly like the straight run');
  }
  pass('the full story: nine phases, the old tool kept on the rack, restore at every boundary, every repeat refused');
}

// ===================================================================== witnesses
{
  const BADV = [['missing', undefined, true], ['false', false], ['the text true', 'true'], ['the number 1', 1], ['zero', 0], ['null', null], ['an object', {}], ['an array', [true]], ['the text yes', 'yes']];
  function check1(L, op, w, key, label) {
    const m = refuse(L, () => (op === 'abort' ? L.abort({ job: 'j1', witness: w, cause: 'x' }) : L[op]({ job: 'j1', witness: w, cause: 'x' })), op + ' with ' + label, key);
    return m;
  }
  const states = STEPS.map((op, i) => [op, PH[i]]);
  for (const [op, st] of states) {
    const L = jobAt(st);
    for (const key of WK[op]) {
      for (const [name, v, omit] of BADV) {
        const w = Object.assign({}, WIT[op]);
        if (omit) delete w[key]; else w[key] = v;
        check1(L, op, w, key, key + ' ' + name);
      }
    }
    for (const [name, w] of [['no witness', undefined], ['a null witness', null], ['a text witness', 'true'], ['a number witness', 1], ['an array witness', [true, true]], ['an empty witness', {}], ['the witness true', true]]) {
      refuse(L, () => L[op]({ job: 'j1', witness: w, cause: 'x' }), op + ' with ' + name);
    }
    refuse(L, () => L[op]({ job: 'j1', witness: WIT[op] }), op + ' without a cause');
    refuse(L, () => L[op]({ job: 'j1', witness: WIT[op], cause: '   ' }), op + ' with a blank cause');
    refuse(L, () => L[op]({ job: 'j1', witness: WIT[op], cause: 5 }), op + ' with a number cause');
    refuse(L, () => L[op]({ job: 'zz', witness: WIT[op], cause: 'x' }), op + ' for an unknown job', 'unknown job');
    refuse(L, () => L[op]({ witness: WIT[op], cause: 'x' }), op + ' with no job');
    refuse(L, () => L[op](), op + ' with no arguments');
    refuse(L, () => L[op](null), op + ' with a null argument');
    // a witness with other extra true facts is fine, and a witness is never changed
    const extra = Object.freeze(Object.assign({ extraFact: true }, WIT[op]));
    ok(L, () => L[op]({ job: 'j1', witness: extra, cause: 'ok' }), op + ' with extra facts');
  }
  for (const st of PH.slice(0, 8)) {
    const L = jobAt(st);
    for (const key of AW[st]) for (const [name, v, omit] of BADV) {
      const w = Object.assign({}, AWIT[st]); if (omit) delete w[key]; else w[key] = v;
      check1(L, 'abort', w, key, 'abort in ' + st + ' with ' + key + ' ' + name);
    }
    for (const w of [undefined, null, 'x', 7, [], {}]) refuse(L, () => L.abort({ job: 'j1', witness: w, cause: 'x' }), 'abort in ' + st + ' with a bad witness ' + J(w));
    refuse(L, () => L.abort({ job: 'j1', witness: AWIT[st] }), 'abort in ' + st + ' without a cause');
    // the step's own witness is not enough for an abort, and the abort witness of an earlier phase may not be enough later
    if (AW[st].length > 1) refuse(L, () => L.abort({ job: 'j1', witness: wit(['jobStopped']), cause: 'x' }), 'abort in ' + st + ' with only jobStopped');
  }
  for (const key of WK.reserve) for (const [name, v, omit] of BADV) {
    const L = mk(); const w = Object.assign({}, WIT.reserve); if (omit) delete w[key]; else w[key] = v;
    refuse(L, () => L.reserve(RES({ witness: w })), 'reserve with ' + key + ' ' + name, key);
  }
  for (const w of [undefined, null, 'x', 1, [], {}, true]) { const L = mk(); refuse(L, () => L.reserve(RES({ witness: w })), 'reserve with the witness ' + J(w), 'witness'); }
  pass('every step and abort refuses a missing, false, text, number, null or non-object witness, naming the fact, and changes nothing');
}

// ===================================================================== the park witness names what is wrong
{
  const L = jobAt('reserved');
  const msg = (k) => refuse(L, () => L.park({ job: 'j1', witness: Object.assign({}, WIT.park, { [k]: false }), cause: 'x' }), 'park with ' + k + ' false', k);
  for (const k of WK.park) msg(k);
  const L2 = jobAt('parked');
  refuse(L2, () => L2.support({ job: 'j1', witness: Object.assign({}, WIT.support, { powerOff: false }), cause: 'x' }), 'support while powered', 'powerOff');
  refuse(L2, () => L2.support({ job: 'j1', witness: Object.assign({}, WIT.support, { robotParked: false }), cause: 'x' }), 'support while not parked', 'robotParked');
  const L3 = jobAt('unlocked');
  refuse(L3, () => L3.withdraw({ job: 'j1', witness: Object.assign({}, WIT.withdraw, { robotParked: false }), cause: 'x' }), 'withdraw while the robot moved', 'robotParked');
  const L4 = jobAt('withdrawn');
  refuse(L4, () => L4.seat({ job: 'j1', witness: Object.assign({}, WIT.seat, { powerOff: false }), cause: 'x' }), 'seat while powered', 'powerOff');
  const L5 = jobAt('locked');
  refuse(L5, () => L5.test({ job: 'j1', witness: Object.assign({}, WIT.test, { unloaded: false }), cause: 'x' }), 'a power-on test while loaded', 'unloaded');
  refuse(L5, () => L5.test({ job: 'j1', witness: Object.assign({}, WIT.test, { powerOnTestPassed: false }), cause: 'x' }), 'a failed power-on test', 'powerOnTestPassed');
  check(L5.job('j1').state === 'locked', 'a failed test leaves the job locked');
  // the failed test is recoverable: abort and the old tool is back
  ok(L5, () => L5.abort({ job: 'j1', witness: AWIT.locked, cause: 'test failed, put the old tool back' }), 'abort after a failed test');
  expectTools(L5, 'aborted', 'failed test');
  pass('the park and later witnesses: moving, loaded, powered and failed tests are refused by name and recoverable');
}

// ===================================================================== order: repeat, skip, aborted
{
  const NEED = { park: 1, support: 2, unlock: 3, withdraw: 4, seat: 5, lock: 6, test: 7, release: 8 };
  const all = PH.concat(['aborted']);
  for (const st of all) {
    for (const op of STEPS) {
      const L = jobAt(st);
      const t = NEED[op], cur = PH.indexOf(st);
      if (st === 'aborted') refuse(L, () => call(L, op), op + ' on an aborted job', 'aborted');
      else if (cur >= t) refuse(L, () => call(L, op), op + ' when the job is already ' + st, 'already ' + st);
      else if (cur < t - 1) { const m = refuse(L, () => call(L, op), op + ' when the job is ' + st + ' and must be ' + PH[t - 1] + ' first', PH[t - 1]); check(/first/.test(m), op + ' skipping ahead must say what must come first, got: ' + m); }
      else ok(L, () => call(L, op), op + ' in the right order from ' + st);
    }
  }
  const L = jobAt('released');
  refuse(L, () => L.abort({ job: 'j1', witness: AWIT.tested, cause: 'x' }), 'abort of a released job', 'released');
  const A = jobAt('aborted');
  refuse(A, () => A.abort({ job: 'j1', witness: AWIT.supported, cause: 'x' }), 'abort twice', 'aborted');
  refuse(A, () => A.reserve(RES({ witness: WIT.reserve })), 'a job name used again after it was aborted', 'j1');
  refuse(L, () => L.reserve(RES()), 'a job name used again after it was released', 'j1');
  { const X = mk(); refuse(X, () => X.abort({ job: 'zz', witness: AWIT.reserved, cause: 'x' }), 'abort of an unknown job', 'unknown job'); }
  pass('order: a repeat says already, a skip says what comes first, an aborted job stays aborted, a finished job name is never reused');
}

// ===================================================================== reserve through the swap ledger: compatibility and conflicts
{
  const L = mk();
  const bad = [
    ['an unknown robot', { robot: 'zz' }, 'robot'], ['a mount the robot does not have (frame S has no W2)', { mount: 'W2' }, 'mount'], ['a drive bay', { mount: 'B1' }, 'mount'],
    ['an unknown slot', { slot: 'zz' }, 'slot'], ['an old tool that is not on that mount', { oldTool: 'blade1' }, 'not on'], ['an unknown old tool', { oldTool: 'zz' }, 'old tool'],
    ['an unknown new tool', { newTool: 'zz' }, 'new tool'], ['the same tool for old and new', { newTool: 'jaw1' }, 'different'], ['a new tool that is already on a robot', { newTool: 'basket1' }, 'robot'],
    ['a new tool in a crate that has not been delivered', { newTool: 'plant1' }, 'delivered'], ['a reducer as the new tool', { newTool: 'red1' }, 'reducer'], ['a slot that is not empty', { slot: 's3' }, 'not empty'],
    ['a scoop (F1) on the W1 mount', { newTool: 'scoop1' }, 'mismatch'], ['a gantry (D2) on the small frame wrist', { newTool: 'gant1' }, 'mismatch'], ['a tamper from a crate on the wrist', { newTool: 'tamp1' }, 'mismatch'],
    ['a job name that is not plain', { job: 'a b' }, 'job'], ['no job name', { job: undefined }, 'job'], ['no cause', { cause: undefined }, 'cause'], ['a blank cause', { cause: ' ' }, 'cause']
  ];
  for (const [name, o, word] of bad) refuse(L, () => L.reserve(RES(o)), name, word);
  refuse(L, () => L.reserve(RES({ robot: 'rM', mount: 'F2', oldTool: 'hblade1', newTool: 'scoop1', slot: 's2' })), 'a small scoop (F1) on the heavy front rail F2', 'mismatch');
  refuse(L, () => L.reserve(RES({ robot: 'rM', mount: 'W2', oldTool: 'jaw2', newTool: 'tamp1', slot: 's2' })), 'a tamper (F1) on the large wrist', 'mismatch');
  refuse(L, () => L.reserve(RES({ robot: 'rM', mount: 'W1', oldTool: 'jaw2', newTool: 'hook1', slot: 's2' })), 'the mule has no W1 mount', 'mount');
  ok(L, () => L.reserve(RES({ robot: 'rM', mount: 'W2', oldTool: 'jaw2', newTool: 'hook1', slot: 's2' })), 'a W1 tool through the reducer on the large wrist');
  ok(L, () => L.abort({ job: 'j1', witness: AWIT.reserved, cause: 'x' }), 'abort that one');
  // conflicts
  ok(L, () => L.reserve(RES({ job: 'a1' })), 'first job');
  refuse(L, () => L.reserve(RES({ job: 'a2', mount: 'F1', oldTool: 'blade1', newTool: 'scoop1', slot: 's4' })), 'a robot that is already in a job', 'reserved');
  refuse(L, () => L.reserve(RES({ job: 'a2', robot: 'rM', mount: 'W2', oldTool: 'jaw2', newTool: 'hook1', slot: 's2' })), 'a slot that is already reserved', 'reserved');
  refuse(L, () => L.reserve(RES({ job: 'a2', robot: 'rM', mount: 'W2', oldTool: 'jaw2', newTool: 'grap1', slot: 's4' })), 'a tool that is already claimed', 'claimed');
  refuse(L, () => L.reserve(RES({ job: 'a2', robot: 'rM', mount: 'W2', oldTool: 'jaw2', newTool: 'hook1', slot: 's1' })), 'the slot the other new tool waits in', 'reserved');
  refuse(L, () => L.reserve(RES({ job: 'a1' })), 'the same job again', 'a1');
  // two jobs on different robots, slots and tools run side by side, interleaved, and end right
  ok(L, () => L.reserve(RES({ job: 'a2', robot: 'rM', mount: 'W2', oldTool: 'jaw2', newTool: 'hook1', slot: 's4' })), 'second job');
  check(J(L.active()) === J(['a1', 'a2']), 'both jobs are active');
  const order = [['a1', 'park'], ['a2', 'park'], ['a2', 'support'], ['a1', 'support'], ['a1', 'unlock'], ['a2', 'unlock'], ['a2', 'withdraw'], ['a1', 'withdraw'], ['a1', 'seat'], ['a2', 'seat'], ['a2', 'lock'], ['a1', 'lock'], ['a1', 'test'], ['a2', 'test'], ['a2', 'release'], ['a1', 'release']];
  for (const [j, op] of order) { ok(L, () => call(L, op, j), j + ' ' + op); }
  check(L.toolOn('rS', 'W1') === 'grap1' && L.toolOn('rM', 'W2') === 'hook1' && J(L.rack.where('jaw1')) === J(rk('s2')) && J(L.rack.where('jaw2')) === J(rk('s4')) && L.rack.robot('rM').mounts[0].adapter === 'red1' && L.rack.claims().length === 0, 'two interleaved jobs must both end right: new tools on the robots, old tools kept on the rack');
  check(L.rack.crate('c1').parts.indexOf('hook1') < 0 && L.rack.counts().crate === 4, 'the new tool taken from the delivered crate has left it');
  pass('reserve through the ledger: incompatible mounts refused with a plain reason, no robot, slot or tool claimed twice, two jobs side by side');
}

// ===================================================================== abort from every phase
{
  for (const st of PH.slice(0, 8)) {
    const L = jobAt(st);
    const rl = L.rack.log().length, at = PH.indexOf(st);
    const r = ok(L, () => L.abort({ job: 'j1', witness: AWIT[st], cause: 'stop at ' + st }), 'abort from ' + st);
    check(J(r) === J({ ok: true, job: 'j1', state: 'aborted', from: st }), 'abort must return ok, job, state aborted and the phase it left, got ' + J(r));
    check(L.job('j1').state === 'aborted' && J(L.job('j1').phases) === J(PH.slice(0, at + 1).concat(['aborted'])), 'the aborted job must keep the phases it passed, got ' + J(L.job('j1').phases));
    expectTools(L, 'aborted', 'abort from ' + st);
    check(L.rack.claims().length === 0 && L.active().length === 0 && L.rack.robot('rS').reservedBy === null && L.rack.slot('s1').reservedBy === null && L.rack.slot('s2').reservedBy === null, 'an abort must release the robot, the slots and the tools');
    check(J(L.log()[L.log().length - 1]) === J({ n: L.log().length, type: 'abort', cause: 'stop at ' + st, job: 'j1', from: st }), 'the abort log entry is wrong: ' + J(L.log()[L.log().length - 1]));
    const added = L.rack.log().slice(rl).map((e) => e.type).join();
    check(added === (at <= 3 ? 'release' : at === 4 ? 'place,release' : 'placeAll,release'), 'abort from ' + st + ' must move tools only when it must, rack log gained: ' + added);
    refuse(L, () => call(L, 'park'), 'a step after an abort', 'aborted');
    refuse(L, () => L.abort({ job: 'j1', witness: AWIT[st], cause: 'again' }), 'a second abort', 'aborted');
    // the robot is free again: a new job runs through
    ok(L, () => L.reserve(RES({ job: 'j2' })), 'a new job on the same robot');
    advance(L, 'released', 'j2');
    expectTools(L, 'released', 'after abort and a new job');
    check(L.job('j1').state === 'aborted' && L.job('j2').state === 'released', 'the aborted job stays aborted');
  }
  // the old tool never needs to be good to be put back
  const B = jobAt('seated');
  B.rack.setCondition({ part: 'jaw1', condition: 'broken', cause: 'it cracked' });
  ok(B, () => B.abort({ job: 'j1', witness: AWIT.seated, cause: 'put the cracked jaw back' }), 'abort with a broken old tool');
  check(B.toolOn('rS', 'W1') === 'jaw1' && B.rack.part('jaw1').condition === 'broken', 'the broken old tool is put back, never deleted');
  pass('abort from every phase: the old tool is back on the robot, the new tool where it came from, nothing lost, the robot free again');
}

// ===================================================================== an interrupted swap recovers from every boundary
{
  for (const st of PH.slice(0, 8)) {
    const L = jobAt(st);
    const snap = cp(L.snapshot());
    const a = S.restoreSwaps(cp(snap)), b = S.restoreSwaps(cp(snap));
    check(a.rack !== b.rack && a.rack !== L.rack, 'a restored ledger must have its own rack');
    expectTools(a, st, 'restored in ' + st); inv(a, 'restored in ' + st);
    ok(a, () => a.abort({ job: 'j1', witness: AWIT[st], cause: 'recover' }), 'recover ' + st);
    expectTools(a, 'aborted', 'recovered from ' + st);
    check(a.rack.counts().robot === 6 && a.rack.counts().rack === 2, 'a recovered swap must leave 6 tools on robots and 2 in the rack');
    advance(b, 'released', 'j1');
    expectTools(b, 'released', 'carried on from ' + st);
    check(snapOf(L) === J(snap), 'working on a restored ledger must never change the one it came from');
  }
  pass('an interrupted swap recovers from a restore at every phase: abort puts the old tool back, carrying on finishes it, no tool lost or duplicated');
}

// ===================================================================== crates, the reducer and swapping back
{
  const L = mk();
  refuse(L, () => L.reserve(RES({ newTool: 'plant1' })), 'a replacement still in an undelivered crate', 'delivered');
  rackOk(L, () => L.rack.deliverCrate({ crate: 'c2', witness: { crateAtWorkshop: true }, cause: 'the tender arrived' }));
  ok(L, () => L.reserve(RES({ newTool: 'plant1' })), 'now the crate is delivered');
  advance(L, 'seated');
  check(L.toolOn('rS', 'W1') === 'plant1' && L.rack.crate('c2').parts.length === 0 && J(L.rack.claim('j1').newFrom) === J(cr('c2')), 'the new tool came out of the crate');
  ok(L, () => L.abort({ job: 'j1', witness: AWIT.seated, cause: 'wrong tool' }), 'abort');
  check(J(L.rack.where('plant1')) === J(cr('c2')) && L.toolOn('rS', 'W1') === 'jaw1', 'an abort puts the new tool back in its crate');
  // a W1 tool on the large wrist goes through the reducer, and the reducer stays
  const M2 = mk();
  ok(M2, () => M2.reserve(RES({ job: 'm1', robot: 'rM', mount: 'W2', oldTool: 'jaw2', newTool: 'hook1', slot: 's2' })), 'mule reserve');
  advance(M2, 'released', 'm1');
  check(M2.toolOn('rM', 'W2') === 'hook1' && M2.rack.robot('rM').mounts[0].adapter === 'red1' && M2.rack.robot('rM').mass === 5, 'the reducer stays on the wrist and the load stays 5');
  check(M2.rack.part('jaw2').condition === 'worn' && J(M2.rack.where('jaw2')) === J(rk('s2')), 'the old tool is kept with its condition');
  // the heavy front rail
  rackOk(M2, () => M2.rack.place({ part: 'scoop1', to: cr('c1'), cause: 'make room' }));
  refuse(M2, () => M2.reserve(RES({ job: 'm2', robot: 'rM', mount: 'F2', oldTool: 'hblade1', newTool: 'scoop1', slot: 's3' })), 'a small scoop on the heavy rail', 'mismatch');
  // swap back: the same robot, the old tool back again, the same single tool in one place
  const B = mk();
  ok(B, () => B.reserve(RES()), 'first swap');
  advance(B, 'released');
  ok(B, () => B.reserve(RES({ job: 'j2', oldTool: 'grap1', newTool: 'jaw1', slot: 's1' })), 'swap back');
  advance(B, 'released', 'j2');
  expectTools(B, 'aborted', 'swapped back');
  check(B.rack.counts().parts === 13 && B.rack.slot('s1').part === 'grap1' && B.rack.slot('s2').part === null, 'swapping back puts everything where it started');
  check(B.jobs().length === 2 && B.job('j1').state === 'released' && B.job('j2').state === 'released', 'both jobs are kept in the record');
  pass('crates, the reducer and swapping back: the old tool is always kept and each tool is in one place');
}

// ===================================================================== broken tools, wear and identity
{
  const L = jobAt('withdrawn');
  L.rack.setCondition({ part: 'grap1', condition: 'broken', cause: 'dropped on the floor' });
  refuse(L, () => call(L, 'seat'), 'seating a new tool that broke after the reservation', 'broken');
  check(L.job('j1').state === 'withdrawn' && L.rack.counts().robot === 5, 'a refused seat leaves the job withdrawn with the mount empty');
  ok(L, () => L.abort({ job: 'j1', witness: AWIT.withdrawn, cause: 'new tool is broken' }), 'abort');
  expectTools(L, 'aborted', 'broken new tool');
  // a broken OLD tool is exactly what a swap is for, and it is kept
  const K = mk();
  K.rack.setCondition({ part: 'jaw1', condition: 'broken', cause: 'cracked' });
  ok(K, () => K.reserve(RES()), 'reserve with a broken old tool');
  advance(K, 'released');
  check(J(K.rack.where('jaw1')) === J(rk('s2')) && K.rack.part('jaw1').condition === 'broken' && K.rack.counts().parts === 13, 'a broken old tool is kept on the rack, not deleted');
  // identity and wear history
  const W = mk();
  const rob0 = W.rack.robot('rS');
  ok(W, () => W.reserve(RES()), 'reserve');
  advance(W, 'parked');
  W.rack.wearRobot({ robot: 'rS', points: 2, cause: 'scuffed while parked' });
  advance(W, 'released', 'j1');
  const rob1 = W.rack.robot('rS');
  check(rob1.serial === rob0.serial && rob1.id === rob0.id && rob1.frame === rob0.frame && rob1.wear === 2, 'the robot keeps its serial and its wear history across a swap, got ' + J(rob1));
  check(W.job('j1').serial === 'SN-001', 'the job records the serial of the robot');
  const back = S.restoreSwaps(cp(W.snapshot()));
  check(back.rack.robot('rS').wear === 2 && back.rack.robot('rS').serial === 'SN-001', 'a restore keeps serial and wear');
  const noJob = mk(); const w0 = noJob.rack.robots().map((r) => J({ id: r.id, frame: r.frame, serial: r.serial, wear: r.wear }));
  ok(noJob, () => noJob.reserve(RES({ robot: 'rM', mount: 'W2', oldTool: 'jaw2', newTool: 'hook1', slot: 's2' })), 'mule job');
  advance(noJob, 'tested');
  check(J(noJob.rack.robots().map((r) => J({ id: r.id, frame: r.frame, serial: r.serial, wear: r.wear }))) === J(w0), 'a swap must not change any robot identity or wear');
  pass('broken tools are never seated but always kept; the robot keeps its serial and wear history across swaps');
}

// ===================================================================== going round the job through the rack
{
  const L = jobAt('reserved');
  refuse(L, () => L.rack.place({ part: 'jaw1', to: rk('s2'), cause: 'sneak' }), 'moving the old tool without the job', 'claimed');
  refuse(L, () => L.rack.remove({ part: 'jaw1', cause: 'sneak' }), 'removing the old tool', 'claimed');
  refuse(L, () => L.rack.place({ part: 'grap1', to: rk('s4'), cause: 'sneak' }), 'moving the new tool', 'claimed');
  // the rack lets the job's own holder move the tool, but the swap ledger notices
  L.rack.place({ part: 'jaw1', to: rk('s2'), by: 'j1', cause: 'behind the back of the swap ledger' });
  refuse(L, () => call(L, 'park'), 'a step when the tools are not where the phase needs them', 'not where');
  refuse(L, () => L.abort({ job: 'j1', witness: AWIT.reserved, cause: 'x' }), 'an abort when the tools are not where the phase needs them', 'not where');
  let e = null; try { S.audit(L); } catch (x) { e = x; }
  check(plain(e), 'audit must throw when the swap ledger and the rack disagree');
  L.rack.place({ part: 'jaw1', to: on('rS', 'W1'), by: 'j1', cause: 'put it back' });
  check(S.audit(L) === true, 'audit passes again when the tools are back');
  ok(L, () => call(L, 'park'), 'the job carries on');
  // a reservation dropped behind the back
  L.rack.release({ job: 'j1', cause: 'oops' });
  refuse(L, () => call(L, 'support'), 'a step after the rack dropped the reservation', 'reservation');
  e = null; try { S.audit(L); } catch (x) { e = x; }
  check(plain(e), 'audit must throw when the rack lost a reservation');
  // a reservation made in the rack with no job
  const L2 = mk();
  L2.rack.reserve({ job: 'ghost', robot: 'rS', mount: 'W1', slot: 's2', oldTool: 'jaw1', newTool: 'grap1', cause: 'direct' });
  e = null; try { S.audit(L2); } catch (x) { e = x; }
  check(plain(e), 'audit must throw for a reservation that has no job');
  refuse(L2, () => L2.reserve(RES()), 'a job on a robot the rack has reserved elsewhere', 'reserved');
  pass('going round the swap ledger through the rack is noticed: the next step and audit refuse');
}

// ===================================================================== arguments and witnesses are never changed or kept
{
  const L = mk();
  const args = deepFreeze(RES());
  ok(L, () => L.reserve(args), 'frozen reserve arguments');
  for (const op of STEPS) { const a = deepFreeze({ job: 'j1', witness: cp(WIT[op]), cause: 'frozen ' + op }); ok(L, () => L[op](a), 'frozen ' + op); }
  const M2 = mk();
  const w = cp(WIT.reserve); const a = { job: 'j1', robot: 'rS', mount: 'W1', slot: 's2', oldTool: 'jaw1', newTool: 'grap1', witness: w, cause: 'keep' };
  M2.reserve(a);
  a.job = 'zz'; a.cause = 'changed'; w.replacementAtWorkshop = false; a.robot = 'rM';
  check(M2.job('j1') !== null && M2.job('zz') === null && M2.log()[1].cause === 'keep' && M2.job('j1').robot === 'rS', 'the ledger must keep its own copy of what it was given');
  const v = M2.job('j1'); v.state = 'released'; v.phases.push('x'); v.newFrom.slot = 'zz';
  M2.jobs()[0].oldTool = 'zz'; M2.log().pop(); M2.active().pop(); M2.snapshot().jobs.pop(); M2.snapshot().rack.parts.pop();
  check(M2.job('j1').state === 'reserved' && J(M2.job('j1').phases) === J(['reserved']) && M2.job('j1').newFrom.slot === 's1' && M2.job('j1').oldTool === 'jaw1' && M2.log().length === 2 && M2.active().length === 1 && M2.snapshot().jobs.length === 1 && M2.rack.parts().length === 13, 'changing anything a view returned must never change the ledger');
  const q = M2.snapshot();
  check(J(Object.keys(q)) === J(['version', 'rack', 'jobs', 'log']) && q.version === 1, 'a snapshot must have exactly version, rack, jobs and log in that order');
  check(J(Object.keys(q.jobs[0])) === J(['job', 'robot', 'serial', 'mount', 'slot', 'oldTool', 'newTool', 'newFrom', 'state', 'phases']), 'a job in a snapshot must have its keys in this order: job, robot, serial, mount, slot, oldTool, newTool, newFrom, state, phases');
  pass('arguments and witnesses are never changed, never kept, and every view is a copy');
}

// ===================================================================== restore rejects corrupt snapshots
function baseState() {
  const L = mk();
  L.reserve(RES({ job: 'j0' })); advance(L, 'released', 'j0');
  L.reserve(RES({ job: 'j3', robot: 'rM', mount: 'W2', oldTool: 'jaw2', newTool: 'hook1', slot: 's4' })); advance(L, 'parked', 'j3');
  L.abort({ job: 'j3', witness: AWIT.parked, cause: 'changed my mind' });
  L.reserve(RES({ job: 'j1', oldTool: 'grap1', newTool: 'jaw1', slot: 's1' })); advance(L, 'locked', 'j1');
  L.reserve(RES({ job: 'j2', robot: 'rM', mount: 'W2', oldTool: 'jaw2', newTool: 'hook1', slot: 's4' })); advance(L, 'withdrawn', 'j2');
  return L;
}
{
  const L = baseState();
  inv(L, 'base');
  check(J(L.jobs().map((j) => j.job + ':' + j.state)) === J(['j0:released', 'j3:aborted', 'j1:locked', 'j2:withdrawn']), 'the base state must have a released, an aborted, a locked and a withdrawn job, got ' + J(L.jobs().map((j) => j.job + ':' + j.state)));
  const snap = L.snapshot(), sj = J(snap);
  const back = S.restoreSwaps(deepFreeze(cp(snap)));
  check(J(back.snapshot()) === sj, 'a restore must give an identical ledger');
  // it carries on numbering and behaves like the original
  const n = L.log().length;
  call(L, 'seat', 'j2'); call(back, 'seat', 'j2');
  check(J(L.snapshot()) === J(back.snapshot()) && back.log().length === n + 1 && back.log()[n].n === n + 1, 'a restored ledger must carry on numbering and behave exactly like the original');
  const given = cp(snap); const gj = J(given); S.restoreSwaps(given).abort({ job: 'j1', witness: AWIT.locked, cause: 'x' });
  check(J(given) === gj, 'restoring must not change the snapshot it was given');
  const bad = [];
  const add = (name, fn) => bad.push([name, fn]);
  const job = (s, id) => s.jobs.find((j) => j.job === id);
  add('wrong version', (s) => { s.version = 2; });
  for (const k of ['version', 'rack', 'jobs', 'log']) add('missing ' + k, (s) => { delete s[k]; });
  add('an extra top-level field', (s) => { s.extra = 1; });
  add('a corrupt rack (version)', (s) => { s.rack.version = 9; });
  add('a corrupt rack (a tool in two places)', (s) => { s.rack.parts.find((p) => p.id === 'scoop1').place = { kind: 'rack', slot: 's2' }; });
  add('jobs not a list', (s) => { s.jobs = {}; });
  add('a job that is not an object', (s) => { s.jobs[0] = 'x'; });
  add('a job with an extra field', (s) => { s.jobs[0].x = 1; });
  for (const k of ['job', 'robot', 'serial', 'mount', 'slot', 'oldTool', 'newTool', 'newFrom', 'state', 'phases']) add('a job without ' + k, (s) => { delete s.jobs[0][k]; });
  add('a duplicate job name', (s) => { s.jobs[1].job = 'j0'; });
  add('a job name that is not plain', (s) => { s.jobs[0].job = 'a b'; });
  add('an unknown state', (s) => { job(s, 'j1').state = 'half'; });
  add('a state that is a number', (s) => { job(s, 'j1').state = 4; });
  add('phases that do not lead to the state', (s) => { job(s, 'j1').phases = ['reserved', 'parked']; });
  add('phases out of order', (s) => { job(s, 'j1').phases = ['parked', 'reserved', 'supported', 'unlocked', 'withdrawn', 'seated', 'locked']; });
  add('phases not a list', (s) => { job(s, 'j1').phases = 'reserved'; });
  add('an aborted job whose phases do not end in aborted', (s) => { job(s, 'j3').phases = ['reserved', 'parked']; });
  add('an aborted job with only aborted in its phases', (s) => { job(s, 'j3').phases = ['aborted']; });
  add('an aborted job with skipped phases', (s) => { job(s, 'j3').phases = ['reserved', 'supported', 'aborted']; });
  add('a released job with short phases', (s) => { job(s, 'j0').phases = ['reserved', 'released']; });
  add('an unknown robot', (s) => { job(s, 'j0').robot = 'zz'; });
  add('a serial that is not the robot serial', (s) => { job(s, 'j0').serial = 'SN-999'; });
  add('an active job turned into a released job (the rack still holds its claim)', (s) => { const j = job(s, 'j1'); j.state = 'released'; j.phases = PH.slice(); });
  add('a claim in the rack with no job', (s) => { s.jobs = s.jobs.filter((j) => j.job !== 'j2'); });
  add('a job with a different mount from its claim', (s) => { job(s, 'j2').mount = 'F2'; });
  add('a job with a different old tool from its claim', (s) => { job(s, 'j2').oldTool = 'hblade1'; });
  add('a job with a different new tool from its claim', (s) => { job(s, 'j2').newTool = 'tamp1'; });
  add('a job with a different slot from its claim', (s) => { job(s, 'j2').slot = 's3'; });
  add('a job with a different place for the new tool to come from', (s) => { job(s, 'j1').newFrom = { kind: 'rack', slot: 's3' }; });
  add('a withdrawn job whose tools are where a reserved job needs them', (s) => { const j = job(s, 'j2'); j.state = 'reserved'; j.phases = ['reserved']; });
  add('a locked job whose tools are where a withdrawn job needs them', (s) => { const j = job(s, 'j1'); j.state = 'withdrawn'; j.phases = PH.slice(0, 5); });
  add('a withdrawn job whose tools are where a seated job needs them', (s) => { const j = job(s, 'j2'); j.state = 'seated'; j.phases = PH.slice(0, 6); });
  add('phases that hold an unknown name', (s) => { job(s, 'j1').phases = ['reserved', 'parked', 'supported', 'unlocked', 'withdrawn', 'seated', 'plugged']; });
  add('an aborted job that went past every phase', (s) => { job(s, 'j3').phases = PH.concat(['aborted']); });
  add('a new-tool origin that is not a place', (s) => { job(s, 'j2').newFrom = 'the crate'; });
  add('a robot that is a number', (s) => { job(s, 'j0').robot = 7; });
  add('a rack with an extra field', (s) => { s.rack.extra = 1; });
  add('a log gap', (s) => { s.log[3].n = 99; });
  add('a log starting at 0', (s) => { s.log.forEach((e, i) => { e.n = i; }); });
  add('a repeated log number', (s) => { s.log[2].n = 2; });
  add('an unknown log type', (s) => { s.log[1].type = 'steal'; });
  add('a blank log cause', (s) => { s.log[1].cause = ' '; });
  add('a missing log cause', (s) => { delete s.log[1].cause; });
  add('a log entry that is not an object', (s) => { s.log[1] = 4; });
  add('the log not a list', (s) => { s.log = {}; });
  for (const [name, fn] of bad) {
    const s = cp(snap); fn(s);
    let e = null; try { S.restoreSwaps(s); } catch (x) { e = x; }
    check(plain(e), 'restore must reject: ' + name + (e ? '' : ' (it did not)'));
  }
  for (const v of [null, 'abc', 7, [], undefined, true]) { let e = null; try { S.restoreSwaps(v); } catch (x) { e = x; } check(plain(e), 'restore must reject a snapshot that is ' + J(v)); }
  check(bad.length >= 55, 'the corruption table must hold at least 55 cases, has ' + bad.length);
  pass('snapshot and restore: identical, carries on numbering, copies, and ' + bad.length + ' kinds of corrupt snapshot rejected');
}

// ===================================================================== a long seeded random run, with restores in the middle
{
  let seed = 777001;
  const rnd = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor((seed / 2147483648) * n); };
  const pick = (a) => a[rnd(a.length)];
  let L = mk();
  const wear = { rS: 0, rM: 0 }, wins = { reserve: 0, step: 0, abort: 0, release: 0, restore: 0, rack: 0 };
  let k = 0;
  const withBad = (w) => { const ks = Object.keys(w); if (!ks.length) return w; const o = Object.assign({}, w); const key = pick(ks); const v = pick([false, 'true', 1, null, undefined]); if (v === undefined) delete o[key]; else o[key] = v; return o; };
  for (let i = 0; i < 3000; i++) {
    const before = snapOf(L), n = L.log().length;
    const act = L.active();
    const kind = rnd(12);
    let fn, key = 'step';
    if (kind <= 2) {
      key = 'reserve';
      const robot = pick(['rS', 'rM']), r = L.rack.robot(robot), m = pick(r.mounts), want = m.mount === 'W2' ? 'W1' : m.mount;
      const cand = L.rack.parts().filter((p) => (p.place.kind === 'rack' || p.place.kind === 'crate') && M.mountOf(p.class) === want).map((p) => p.id);
      const free = L.rack.slots().filter((x) => x.part === null).map((x) => x.slot);
      const good = m.tool && cand.length && free.length && rnd(6);
      fn = () => L.reserve({ job: 'j' + (k++), robot, mount: m.mount, slot: good ? pick(free) : pick(['s1', 's2', 's3', 's4']), oldTool: m.tool || 'jaw1', newTool: good ? pick(cand) : pick(L.rack.parts().map((p) => p.id)), witness: rnd(9) ? WIT.reserve : withBad(WIT.reserve), cause: 'random' });
    } else if (kind <= 8 && act.length) {
      const j = L.job(pick(act)), idx = PH.indexOf(j.state);
      const op = rnd(8) ? STEPS[idx] : pick(STEPS);
      key = op === 'release' ? 'release' : 'step';
      fn = () => L[op]({ job: j.job, witness: rnd(8) ? WIT[op] : withBad(WIT[op]), cause: 'random ' + op });
    } else if (kind === 9 && act.length) {
      key = 'abort';
      const j = L.job(pick(act));
      fn = () => L.abort({ job: j.job, witness: rnd(6) ? AWIT[j.state] : withBad(AWIT[j.state]), cause: 'random abort' });
    } else if (kind === 10) {
      key = 'rack';
      const pickPart = pick(L.rack.parts()).id, r = pick(['rS', 'rM']);
      fn = () => { const c = pick([0, 1, 2]); if (c === 0) { L.rack.wearRobot({ robot: r, points: 1, cause: 'random' }); wear[r]++; } else if (c === 1) L.rack.setCondition({ part: pickPart, condition: pick(['good', 'worn', 'broken']), cause: 'random' }); else L.rack.place({ part: pickPart, to: pick([rk('s1'), rk('s2'), rk('s3'), rk('s4'), cr('c1'), cr('c2')]), cause: 'random' }); };
    } else if (kind === 11) {
      key = 'restore';
      const snap = cp(L.snapshot());
      L = S.restoreSwaps(snap);
      wins.restore++;
      check(snapOf(L) === J(snap), 'random run ' + i + ': a restore must be identical');
      inv(L, 'random run ' + i + ' restore');
      continue;
    } else { fn = () => L.park({ job: 'zz', witness: WIT.park, cause: 'random' }); }
    let err = null;
    try { fn(); } catch (e) { err = e; }
    if (err) {
      check(plain(err), 'random run ' + i + ' ' + key + ': a refused call must be a plain Error, got ' + (err && err.name) + ': ' + (err && err.message));
      if (key === 'rack') check(L.log().length === n, 'random run ' + i + ': a rack call must not touch the swap log');
      else check(snapOf(L) === before && L.log().length === n, 'random run ' + i + ' ' + key + ': a refused call must change nothing and log nothing');
    } else if (key !== 'rack') {
      wins[key]++;
      check(L.log().length === n + 1, 'random run ' + i + ' ' + key + ': a successful call must add exactly one swap log entry');
    } else wins.rack++;
    inv(L, 'random run ' + i + ' ' + key);
    for (const id of L.active()) check(L.rack.claim(id) !== null, 'random run ' + i + ': an active job must hold its claim');
    check(L.rack.robot('rS').serial === 'SN-001' && L.rack.robot('rM').serial === 'SN-002' && L.rack.robot('rS').wear === wear.rS && L.rack.robot('rM').wear === wear.rM, 'random run ' + i + ': a robot must keep its serial and wear history');
    check(L.jobs().filter((j) => j.state === 'released' || j.state === 'aborted').every((j) => L.rack.claim(j.job) === null), 'random run ' + i + ': a finished job must hold no claim');
  }
  for (const [kind, min] of [['reserve', 20], ['step', 50], ['abort', 10], ['release', 10], ['restore', 100]]) check(wins[kind] >= min, 'the random run must reach every kind of call: ' + kind + ' succeeded only ' + wins[kind] + ' times (need ' + min + ') ' + J(wins));
  pass('3000 seeded random calls with restores (' + J(wins) + '): each tool in one place, refusals change nothing, logs gapless, serial and wear kept');
}

console.log('ALL PASS: ' + groups + ' groups');
