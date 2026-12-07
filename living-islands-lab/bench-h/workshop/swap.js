// TOOL SWAP JOB STATE MACHINE for The Gift workshop (part 3 of 3; uses mounts.js and rack.js).
// A swap is a job with phases: reserve, park, support, unlock, withdraw old, seat new, lock, test, release.
// The old tool is never deleted: it goes to the reserved rack slot, and an abort puts it back on the robot. Every
// physical fact (parked, unloaded, powered off, rack supports the tool, latch unlocked or confirmed) arrives as an
// explicit witness; a missing, unknown or non-true fact is refused, and nothing is ever inferred from a timer.
// No tick, no update, no timer, no random, no page. All changes of the parts go through the rack ledger.
(function () {
  'use strict';
  const M = (typeof module !== 'undefined') ? require('./mounts.js') : window.Workshop.mounts;
  const R = (typeof module !== 'undefined') ? require('./rack.js') : window.Workshop.rack;

  const VERSION = 1;
  const PHASES = ['reserved', 'parked', 'supported', 'unlocked', 'withdrawn', 'seated', 'locked', 'tested', 'released'];
  const STATES = PHASES.concat(['aborted']);
  const LOG_TYPES = ['create', 'reserve', 'park', 'support', 'unlock', 'withdraw', 'seat', 'lock', 'test', 'release', 'abort'];
  const NAME = /^[A-Za-z0-9_-]+$/;
  const WITNESS = {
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
  // the witness an abort needs depends on the phase the job is in
  const ABORT_WITNESS = {
    reserved: ['jobStopped'], parked: ['jobStopped'], supported: ['jobStopped'],
    unlocked: ['jobStopped', 'latchConfirmed'],
    withdrawn: ['jobStopped', 'oldToolRefitted', 'latchConfirmed'],
    seated: ['jobStopped', 'newToolRemoved', 'oldToolRefitted', 'latchConfirmed'],
    locked: ['jobStopped', 'newToolRemoved', 'oldToolRefitted', 'latchConfirmed'],
    tested: ['jobStopped', 'newToolRemoved', 'oldToolRefitted', 'latchConfirmed']
  };

  const fail = (m) => { throw new Error(m); };
  const isName = (s) => typeof s === 'string' && NAME.test(s);
  const isObj = (o) => o !== null && typeof o === 'object' && !Array.isArray(o);
  const sameKeys = (o, keys) => isObj(o) && Object.keys(o).sort().join() === keys.slice().sort().join();
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const J = (o) => JSON.stringify(o);
  const toolPos = (j) => ({ kind: 'robot', robot: j.robot, mount: j.mount, role: 'tool' });
  const slotPos = (j) => ({ kind: 'rack', slot: j.slot });
  const isActive = (j) => j.state !== 'released' && j.state !== 'aborted';

  function needArgs(a, label) { if (!isObj(a)) fail(label + ': needs an argument object'); }
  function needCause(a, label) { if (typeof a.cause !== 'string' || !a.cause.trim()) fail(label + ': a named cause is required'); }
  function needWitness(w, keys, label) {
    if (!isObj(w)) fail(label + ': the witness must be an object');
    for (const k of keys) if (w[k] !== true) fail(label + ': witness ' + k + ' must be exactly true');
  }

  // where must the parts be for this phase? null when they are right, else a plain reason
  function positionsProblem(rack, j) {
    const c = rack.claim(j.job);
    if (!c) return 'job ' + j.job + ' has lost its reservation in the rack';
    for (const k of ['robot', 'mount', 'slot', 'oldTool', 'newTool']) if (c[k] !== j[k]) return 'job ' + j.job + ' no longer matches its reservation in the rack';
    if (J(c.newFrom) !== J(j.newFrom)) return 'job ' + j.job + ' no longer matches its reservation in the rack';
    const at = PHASES.indexOf(j.state);
    const oldAt = J(rack.where(j.oldTool)), newAt = J(rack.where(j.newTool));
    if (at <= 3) { if (oldAt !== J(toolPos(j)) || newAt !== J(j.newFrom)) return 'job ' + j.job + ': the tools are not where the ' + j.state + ' phase needs them'; }
    else if (at === 4) { if (oldAt !== J(slotPos(j)) || newAt !== J(j.newFrom)) return 'job ' + j.job + ': the tools are not where the ' + j.state + ' phase needs them'; }
    else if (oldAt !== J(slotPos(j)) || newAt !== J(toolPos(j))) return 'job ' + j.job + ': the tools are not where the ' + j.state + ' phase needs them';
    return null;
  }

  function checkRobotIdentity(rack, j) {
    const r = rack.robot(j.robot);
    if (!r) fail('job ' + j.job + ' names an unknown robot');
    if (r.serial !== j.serial) fail('job ' + j.job + ' records a serial that is not the robot\'s serial');
  }

  function readJobs(rack, snapJobs) {
    if (!Array.isArray(snapJobs)) fail('jobs must be a list');
    const jobs = clone(snapJobs), names = new Set();
    for (const j of jobs) {
      if (!sameKeys(j, ['job', 'robot', 'serial', 'mount', 'slot', 'oldTool', 'newTool', 'newFrom', 'state', 'phases']) || !isName(j.job)) fail('a job needs exactly job, robot, serial, mount, slot, oldTool, newTool, newFrom, state and phases');
      if (names.has(j.job)) fail('job ' + j.job + ' is listed twice');
      names.add(j.job);
      if (STATES.indexOf(j.state) < 0) fail('job ' + j.job + ' has an unknown state');
      if (!Array.isArray(j.phases)) fail('job ' + j.job + ' needs a list of phases');
      let want;
      if (j.state === 'aborted') {
        const prior = j.phases.slice(0, -1);
        want = prior.length >= 1 && prior.length <= 8 ? PHASES.slice(0, prior.length).concat(['aborted']) : null;
      } else want = PHASES.slice(0, PHASES.indexOf(j.state) + 1);
      if (!want || J(j.phases) !== J(want)) fail('job ' + j.job + ' has phases that do not lead to its state');
      checkRobotIdentity(rack, j);
      if (isActive(j)) { const p = positionsProblem(rack, j); if (p) fail(p); }
    }
    const active = new Set(jobs.filter(isActive).map((j) => j.job));
    for (const c of rack.claims()) if (!active.has(c.job)) fail('the rack holds a reservation for job ' + c.job + ' that has no active job');
    return jobs;
  }

  function readLog(log) {
    if (!Array.isArray(log)) fail('the log must be a list');
    log.forEach((e, i) => {
      if (!isObj(e) || e.n !== i + 1) fail('the log must be numbered 1, 2, 3 with no gaps');
      if (LOG_TYPES.indexOf(e.type) < 0) fail('log entry ' + (i + 1) + ' has an unknown type');
      if (typeof e.cause !== 'string' || !e.cause.trim()) fail('log entry ' + (i + 1) + ' has no cause');
    });
    return clone(log);
  }

  function make(rack, jobs, log) {
    const find = (id) => jobs.find((j) => j.job === id) || null;
    const entry = (type, cause, extra) => { log.push(Object.assign({ n: log.length + 1, type, cause }, extra)); };
    const view = (j) => clone(j);

    // phase order: refuse a repeat, a skip and a step on an aborted job, each with its own plain reason
    function order(j, name, target) {
      if (j.state === 'aborted') fail(name + ': job ' + j.job + ' was aborted and stays aborted');
      const cur = PHASES.indexOf(j.state), tgt = PHASES.indexOf(target);
      if (cur >= tgt) fail(name + ': job ' + j.job + ' is already ' + j.state);
      if (cur < tgt - 1) fail(name + ': job ' + j.job + ' must be ' + PHASES[tgt - 1] + ' first');
    }
    function step(name, target, a, act) {
      needArgs(a, name); needCause(a, name);
      const j = find(a.job);
      if (!j) fail(name + ': unknown job ' + String(a.job));
      order(j, name, target);
      needWitness(a.witness, WITNESS[name], name);
      const p = positionsProblem(rack, j);
      if (p) fail(name + ': ' + p);
      if (act) act(j);
      j.state = target; j.phases.push(target);
      entry(name, a.cause, { job: j.job, state: target });
      return { ok: true, job: j.job, state: target };
    }

    const S = {
      rack,
      reserve(a) {
        needArgs(a, 'reserve'); needCause(a, 'reserve');
        if (!isName(a.job)) fail('reserve: a job needs a plain name');
        if (find(a.job)) fail('reserve: job ' + a.job + ' already exists');
        needWitness(a.witness, WITNESS.reserve, 'reserve');
        rack.reserve({ job: a.job, robot: a.robot, mount: a.mount, slot: a.slot, oldTool: a.oldTool, newTool: a.newTool, cause: a.cause });
        const c = rack.claim(a.job);
        const j = { job: a.job, robot: c.robot, serial: rack.robot(c.robot).serial, mount: c.mount, slot: c.slot, oldTool: c.oldTool, newTool: c.newTool, newFrom: c.newFrom, state: 'reserved', phases: ['reserved'] };
        jobs.push(j);
        entry('reserve', a.cause, { job: j.job, robot: j.robot, mount: j.mount, slot: j.slot, oldTool: j.oldTool, newTool: j.newTool });
        return { ok: true, job: j.job, state: 'reserved' };
      },
      park(a) { return step('park', 'parked', a); },
      support(a) { return step('support', 'supported', a); },
      unlock(a) { return step('unlock', 'unlocked', a); },
      withdraw(a) { return step('withdraw', 'withdrawn', a, (j) => rack.place({ part: j.oldTool, to: slotPos(j), by: j.job, cause: a.cause })); },
      seat(a) { return step('seat', 'seated', a, (j) => rack.place({ part: j.newTool, to: toolPos(j), by: j.job, cause: a.cause })); },
      lock(a) { return step('lock', 'locked', a); },
      test(a) { return step('test', 'tested', a); },
      release(a) { return step('release', 'released', a, (j) => rack.release({ job: j.job, cause: a.cause })); },
      abort(a) {
        needArgs(a, 'abort'); needCause(a, 'abort');
        const j = find(a.job);
        if (!j) fail('abort: unknown job ' + String(a.job));
        if (j.state === 'aborted') fail('abort: job ' + j.job + ' was aborted and stays aborted');
        if (j.state === 'released') fail('abort: job ' + j.job + ' is already released');
        needWitness(a.witness, ABORT_WITNESS[j.state], 'abort');
        const p = positionsProblem(rack, j);
        if (p) fail('abort: ' + p);
        const at = PHASES.indexOf(j.state);
        if (at === 4) rack.place({ part: j.oldTool, to: toolPos(j), by: j.job, cause: a.cause });
        else if (at >= 5) rack.placeAll({ moves: [{ part: j.newTool, to: j.newFrom }, { part: j.oldTool, to: toolPos(j) }], by: j.job, cause: a.cause });
        rack.release({ job: j.job, cause: a.cause });
        const from = j.state;
        j.state = 'aborted'; j.phases.push('aborted');
        entry('abort', a.cause, { job: j.job, from });
        return { ok: true, job: j.job, state: 'aborted', from };
      },

      job(id) { const j = find(id); return j ? view(j) : null; },
      jobs() { return jobs.map(view); },
      active() { return jobs.filter(isActive).map((j) => j.job); },
      toolOn(robot, mount) {
        const r = rack.robot(robot);
        if (!r) return null;
        const m = r.mounts.find((x) => x.mount === mount);
        return m ? m.tool : null;
      },
      log() { return clone(log); },
      snapshot() { return { version: VERSION, rack: rack.snapshot(), jobs: clone(jobs), log: clone(log) }; }
    };
    return S;
  }

  function createSwaps(a) {
    needArgs(a, 'createSwaps'); needCause(a, 'createSwaps');
    if (!a.rack || typeof a.rack.snapshot !== 'function' || typeof a.rack.reserve !== 'function') fail('createSwaps: a rack ledger is required');
    R.audit(a.rack);
    if (a.rack.claims().length) fail('createSwaps: the rack already holds reservations');
    const log = [];
    log.push({ n: 1, type: 'create', cause: a.cause });
    return make(a.rack, [], log);
  }
  function restoreSwaps(snap) {
    if (!sameKeys(snap, ['version', 'rack', 'jobs', 'log'])) fail('a snapshot needs exactly version, rack, jobs and log');
    if (snap.version !== VERSION) fail('unknown snapshot version');
    const rack = R.restoreRack(snap.rack);
    const jobs = readJobs(rack, snap.jobs);
    const log = readLog(snap.log);
    return make(rack, jobs, log);
  }
  function audit(ledger) {
    if (!ledger || typeof ledger.snapshot !== 'function' || !ledger.rack) fail('audit needs a swap ledger');
    restoreSwaps(ledger.snapshot());
    return true;
  }

  const api = { createSwaps, restoreSwaps, audit, PHASES: PHASES.slice(), STATES: STATES.slice(), WITNESS: clone(WITNESS), ABORT_WITNESS: clone(ABORT_WITNESS) };
  if (typeof module !== 'undefined') module.exports = api;
  else { window.Workshop = window.Workshop || {}; window.Workshop.swap = api; }
})();
