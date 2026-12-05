// CUSTODY LEDGER for The Gift (Living Islands).
// Pure logic: one id, one custody, one place per item. No page, no 3D, no timers, no random.
// Physical facts (contact, distance, support, route, battery) come in as an explicit `witness`.
(function () {
  'use strict';
  const KINDS = ['plank', 'rope', 'glass', 'metal', 'float', 'buoy', 'tin', 'shell', 'crate', 'net'];
  const FIXED_PLACES = ['water', 'tender', 'dock', 'yard_bay'];
  const PHASES = ['request', 'approach', 'align', 'engage', 'transfer', 'travel', 'align_dest', 'lower', 'release', 'return'];
  const TOOL_IDS = ['jaw', 'grapple', 'saddle', 'fork', 'basket', 'hook', 'magnet', 'clamp', 'suction', 'cradle'];
  // which tool may carry which kind (vocabulary follows reference/engineering/parts.json findTools)
  const TOOLS_FOR = {
    plank: ['jaw', 'grapple', 'saddle', 'fork'], rope: ['jaw', 'hook', 'basket'], glass: ['suction', 'cradle'],
    metal: ['magnet', 'clamp'], float: ['jaw', 'basket'], buoy: ['jaw', 'basket', 'hook'], tin: ['jaw', 'magnet'],
    shell: ['jaw', 'basket'], crate: ['fork', 'basket'], net: ['hook', 'basket']
  };
  const ANCHOR_TOL = 0.05;
  const BATTERY_LIFT = 0.2;
  const BATTERY_MOVE = 0.1;
  const ID = /^[A-Za-z0-9_-]+$/;
  const LAST_RESERVED = PHASES.indexOf('lower');
  const FIRST_CARRIED = PHASES.indexOf('transfer');
  const EDGES = {
    'water>tender': ['itemSupportedOnDeck', 'tenderStable'],
    'tender>dock': ['tenderAtDock', 'itemSupportedOnDock'],
    'dock>yard_bay': ['bayClear', 'itemSupportedInBay']
  };
  const PHASE_WITNESS = {
    approach: ['routeClear', 'groundOk'],
    align: ['orientationOk', 'jointLimitsOk', 'collisionFree'],
    engage: ['gripContact', 'toolLocked', 'supportedLoadInPlace'],
    transfer: ['poseContinuous', 'capacityOk', 'stable'],
    travel: ['cargoAttached', 'sweptClear', 'terrainOk'],
    align_dest: ['destinationClear', 'orientationOk', 'collisionFree', 'validSupport'],
    lower: ['destSupport', 'stableTarget'],
    release: ['destSupport', 'stableTarget', 'jawsOpen'],
    return: ['armFolded', 'noCargo']
  };
  const cp = (o) => JSON.parse(JSON.stringify(o));
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const isId = (s) => typeof s === 'string' && ID.test(s);
  const isNum = (n) => typeof n === 'number' && isFinite(n);
  const byId = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const fail = (m) => { throw new Error(m); };

  function need(w, keys, label) {
    if (!w || typeof w !== 'object') fail(label + ': witness is missing');
    for (const k of keys) {
      if (!has(w, k)) fail(label + ': witness ' + k + ' is missing');
      if (w[k] !== true) fail(label + ': witness ' + k + ' is ' + (w[k] === false ? 'false' : 'unknown') + ', not true');
    }
  }
  function needBattery(w, min, label) {
    if (!w || typeof w !== 'object' || !has(w, 'battery') || !isNum(w.battery)) fail(label + ': witness battery is missing or unknown');
    if (w.battery < min) fail(label + ': battery ' + w.battery + ' is below the ' + min + ' needed');
  }
  function needCause(c, label) { if (typeof c !== 'string' || !c.trim()) fail(label + ': a named cause is required'); }
  function checkStages(stages, label) {
    if (!Array.isArray(stages) || stages.length === 0) fail(label + ': stages needed');
    const seen = new Set();
    for (const sg of stages) {
      if (!sg || typeof sg.name !== 'string' || !sg.sockets || typeof sg.sockets !== 'object') fail(label + ': bad stage');
      const ks = Object.keys(sg.sockets);
      if (ks.length === 0) fail(label + ': a stage needs at least one socket');
      for (const k of ks) { if (!isId(k) || seen.has(k) || KINDS.indexOf(sg.sockets[k]) < 0) fail(label + ': bad socket ' + k); seen.add(k); }
    }
  }

  function build(st) {
    const items = new Map(), robots = new Map(), jobs = new Map(), res = new Map(), builds = new Map(), done = new Map();
    const logArr = [];
    function parsePlace(p) {
      if (typeof p !== 'string') return null;
      if (FIXED_PLACES.indexOf(p) >= 0) return { t: p };
      const parts = p.split(':');
      if (parts.length === 2 && parts[0] === 'gripper' && isId(parts[1])) return { t: 'gripper', robot: parts[1] };
      if (parts.length === 3 && (parts[0] === 'site' || parts[0] === 'installed') && isId(parts[1]) && isId(parts[2])) return { t: parts[0], build: parts[1], socket: parts[2] };
      return null;
    }
    function socketKind(b, s) {
      const bd = builds.get(b); if (!bd) return null;
      for (const sg of bd.stages) if (has(sg.sockets, s)) return sg.sockets[s];
      return null;
    }
    function placeOk(p) {
      const q = parsePlace(p); if (!q) return false;
      if (q.t === 'site' || q.t === 'installed') return socketKind(q.build, q.socket) !== null;
      return true;
    }
    const slotKey = (place) => { const q = parsePlace(place); return q.t === 'installed' ? 'site:' + q.build + ':' + q.socket : place; };

    // ---- load and audit (restore uses exactly the same rules as live operation) ----
    for (const b of st.builds) {
      if (!b || !isId(b.id) || builds.has(b.id)) fail('bad build');
      checkStages(b.stages, 'bad build');
      if (!Number.isInteger(b.stage) || b.stage < 0 || b.stage > b.stages.length) fail('bad build stage count');
      builds.set(b.id, cp(b));
    }
    for (const r of st.robots) {
      if (!r || !isId(r.id) || robots.has(r.id) || TOOL_IDS.indexOf(r.tool) < 0 || !isNum(r.capacity) || r.capacity <= 0) fail('bad robot');
      robots.set(r.id, cp(r));
    }
    for (const it of st.items) {
      if (!it || !isId(it.id) || items.has(it.id)) fail('bad or duplicate item id');
      if (Object.keys(it).sort().join() !== 'id,kind,mass,place') fail('item ' + it.id + ' has unexpected fields');
      if (KINDS.indexOf(it.kind) < 0 || !isNum(it.mass) || it.mass <= 0 || !placeOk(it.place)) fail('bad item ' + it.id);
      items.set(it.id, cp(it));
    }
    const slot = new Map();
    for (const it of items.values()) {
      const q = parsePlace(it.place);
      if (q.t === 'gripper' && !robots.has(q.robot)) fail('item ' + it.id + ' is in the gripper of an unknown robot');
      if (q.t === 'gripper' || q.t === 'site' || q.t === 'installed') {
        const key = slotKey(it.place);
        if (slot.has(key)) fail('two items share one place: ' + it.place);
        slot.set(key, it.id);
        if (q.t !== 'gripper' && socketKind(q.build, q.socket) !== it.kind) fail('item ' + it.id + ' does not match the socket kind');
      }
    }
    for (const j of st.jobs) {
      if (!j || !isId(j.id) || jobs.has(j.id) || !items.has(j.itemId) || !robots.has(j.robotId)) fail('bad job');
      const dq = parsePlace(j.dest);
      if (PHASES.indexOf(j.phase) < 0 || !dq || dq.t !== 'site' || !placeOk(j.dest) || TOOL_IDS.indexOf(j.tool) < 0) fail('bad job ' + j.id);
      if (['active', 'done', 'aborted'].indexOf(j.status) < 0 || typeof j.toolLocked !== 'boolean') fail('bad job status ' + j.id);
      if (j.status === 'done' && j.phase !== 'return') fail('a done job must be at return');
      if (j.status === 'active' && j.phase === 'return') fail('an active job cannot be past return');
      jobs.set(j.id, cp(j));
    }
    for (const r of st.reservations) {
      if (!r || !jobs.has(r.id) || res.has(r.id)) fail('bad reservation');
      res.set(r.id, cp(r));
    }
    const resItems = new Set(), resDest = new Set(), activeRobots = new Set();
    for (const j of jobs.values()) {
      const pi = PHASES.indexOf(j.phase), r = res.get(j.id), it = items.get(j.itemId);
      const reserved = j.status === 'active' && pi <= LAST_RESERVED;
      if (!!r !== reserved) fail('job ' + j.id + ' and its reservation disagree');
      if (j.status === 'active') { if (activeRobots.has(j.robotId)) fail('robot ' + j.robotId + ' has two active jobs'); activeRobots.add(j.robotId); }
      if (reserved) {
        if (r.itemId !== j.itemId || r.dest !== j.dest || r.robotId !== j.robotId || r.tool !== j.tool) fail('reservation ' + j.id + ' does not match its job');
        if (resItems.has(r.itemId) || resDest.has(r.dest)) fail('two reservations claim one item or destination');
        resItems.add(r.itemId); resDest.add(r.dest);
        const want = pi >= FIRST_CARRIED ? 'gripper:' + j.robotId : 'yard_bay';
        if (it.place !== want) fail('job ' + j.id + ' is at ' + j.phase + ' but its item is at ' + it.place);
        if (j.toolLocked !== (pi >= PHASES.indexOf('engage'))) fail('job ' + j.id + ' has the wrong tool lock for its phase');
      } else if (j.status !== 'aborted') {
        if (slotKey(it.place) !== j.dest) fail('job ' + j.id + ' is past release but its item is not at the destination');
      }
    }
    for (const it of items.values()) {
      const q = parsePlace(it.place);
      if (q.t === 'gripper' && !Array.from(jobs.values()).some((x) => x.itemId === it.id && res.has(x.id) && x.robotId === q.robot && PHASES.indexOf(x.phase) >= FIRST_CARRIED)) fail('item ' + it.id + ' is in a gripper without a carrying job');
    }
    for (const b of builds.values()) {
      for (let s = 0; s < b.stage; s++) for (const sock of Object.keys(b.stages[s].sockets)) {
        const o = items.get(slot.get('site:' + b.id + ':' + sock));
        if (!o || o.place !== 'installed:' + b.id + ':' + sock) fail('build ' + b.id + ' is past stage ' + s + ' without socket ' + sock + ' installed');
      }
    }
    for (const c of st.completions) {
      if (!c || !isId(c.id) || done.has(c.id) || typeof c.op !== 'string' || typeof c.ref !== 'string') fail('bad completion');
      done.set(c.id, cp(c));
    }
    st.log.forEach((e, i) => {
      if (!e || e.n !== i + 1 || typeof e.type !== 'string' || typeof e.cause !== 'string' || !e.cause.trim()) fail('bad log at ' + (i + 1));
      logArr.push(cp(e));
    });

    // ---- helpers ----
    const note = (type, f) => { logArr.push(Object.assign({ n: logArr.length + 1, type }, f)); };
    const occupied = (place) => { const k = slotKey(place); return Array.from(items.values()).some((it) => slotKey(it.place) === k); };
    const reservedItem = (id) => Array.from(res.values()).some((x) => x.itemId === id);
    const activeJobOf = (robotId) => Array.from(jobs.values()).find((j) => j.robotId === robotId && j.status === 'active');
    const replay = (cid, op, ref) => {
      if (!done.has(cid)) return false;
      const c = done.get(cid);
      if (c.op !== op || c.ref !== ref) fail('completion id ' + cid + ' was already used for something else');
      return true;
    };
    const args = (a, label) => { if (!a || typeof a !== 'object') fail(label + ': arguments missing'); needCause(a.cause, label); return a; };

    const api = {
      registerRobot(a) {
        args(a, 'registerRobot');
        if (!isId(a.robotId) || robots.has(a.robotId)) fail('registerRobot: bad or duplicate robot id');
        if (TOOL_IDS.indexOf(a.tool) < 0) fail('registerRobot: unknown tool ' + a.tool);
        if (!isNum(a.capacity) || a.capacity <= 0) fail('registerRobot: capacity must be a positive number');
        robots.set(a.robotId, { id: a.robotId, tool: a.tool, capacity: a.capacity });
        note('robot', { robot: a.robotId, tool: a.tool, cause: a.cause });
      },
      swapTool(a) {
        args(a, 'swapTool');
        const r = robots.get(a.robotId); if (!r) fail('swapTool: unknown robot');
        if (TOOL_IDS.indexOf(a.tool) < 0) fail('swapTool: unknown tool ' + a.tool);
        if (Array.from(items.values()).some((it) => it.place === 'gripper:' + a.robotId)) fail('swapTool: the robot is loaded; unload or park first');
        if (activeJobOf(a.robotId)) fail('swapTool: the robot has an active job; finish or cancel it first');
        const from = r.tool; r.tool = a.tool;
        note('tool', { robot: a.robotId, from, to: a.tool, cause: a.cause });
      },
      defineBuild(a) {
        args(a, 'defineBuild');
        if (!isId(a.buildId) || builds.has(a.buildId)) fail('defineBuild: bad or duplicate build id');
        checkStages(a.stages, 'defineBuild');
        builds.set(a.buildId, { id: a.buildId, stages: cp(a.stages), stage: 0 });
        note('build', { build: a.buildId, cause: a.cause });
      },
      addItem(a) {
        args(a, 'addItem');
        if (!isId(a.id)) fail('addItem: item id must be a plain id');
        if (items.has(a.id)) fail('addItem: duplicate item id ' + a.id);
        if (KINDS.indexOf(a.kind) < 0) fail('addItem: unknown kind ' + a.kind);
        if (!isNum(a.mass) || a.mass <= 0) fail('addItem: mass must be a positive number');
        const q = parsePlace(a.place);
        if (!q || !placeOk(a.place) || q.t === 'gripper' || q.t === 'installed') fail('addItem: item must start in water, tender, dock, yard_bay or a site');
        if (q.t === 'site') {
          if (socketKind(q.build, q.socket) !== a.kind) fail('addItem: wrong material for that socket');
          if (occupied(a.place)) fail('addItem: place is taken');
        }
        items.set(a.id, { id: a.id, kind: a.kind, mass: a.mass, place: a.place });
        note('add', { item: a.id, to: a.place, cause: a.cause });
      },
      transfer(a) {
        args(a, 'transfer');
        const it = items.get(a.id); if (!it) fail('transfer: unknown item');
        if (a.completionId !== undefined) {
          if (!isId(a.completionId)) fail('transfer: bad completion id');
          if (replay(a.completionId, 'transfer:' + a.to, it.id)) return { ok: true, replayed: true };
        }
        const edge = it.place + '>' + a.to;
        if (!has(EDGES, edge)) fail('transfer: ' + it.place + ' to ' + a.to + ' is not a legal step');
        need(a.witness, EDGES[edge], 'transfer ' + edge);
        const from = it.place; it.place = a.to;
        if (a.completionId !== undefined) done.set(a.completionId, { id: a.completionId, op: 'transfer:' + a.to, ref: it.id });
        note('transfer', { item: it.id, from, to: a.to, cause: a.cause });
        return { ok: true, replayed: false };
      },
      createJob(a) {
        args(a, 'createJob');
        if (!isId(a.jobId) || jobs.has(a.jobId)) fail('createJob: bad or duplicate job id');
        const it = items.get(a.itemId); if (!it) fail('createJob: unknown item');
        const r = robots.get(a.robotId); if (!r) fail('createJob: unknown robot');
        if (reservedItem(a.itemId)) fail('createJob: item ' + a.itemId + ' is already reserved by another job');
        if (it.place !== 'yard_bay') fail('createJob: item is at ' + it.place + ', not in a yard bay');
        if (activeJobOf(a.robotId)) fail('createJob: robot already has a job');
        const dq = parsePlace(a.dest);
        if (!dq || dq.t !== 'site' || !placeOk(a.dest)) fail('createJob: destination must be a declared site socket');
        if (socketKind(dq.build, dq.socket) !== it.kind) fail('createJob: wrong material, socket wants ' + socketKind(dq.build, dq.socket) + ' but item is ' + it.kind);
        if (Array.from(res.values()).some((x) => x.dest === a.dest) || occupied(a.dest)) fail('createJob: destination is already taken or reserved');
        if (TOOLS_FOR[it.kind].indexOf(r.tool) < 0) fail('createJob: wrong tool, ' + r.tool + ' cannot carry ' + it.kind);
        if (it.mass > r.capacity) fail('createJob: load ' + it.mass + ' is over the capacity ' + r.capacity + '; a second support or robot is needed');
        const job = { id: a.jobId, itemId: it.id, robotId: r.id, tool: r.tool, dest: a.dest, phase: 'request', status: 'active', toolLocked: false };
        jobs.set(job.id, job);
        res.set(job.id, { id: job.id, itemId: it.id, dest: a.dest, robotId: r.id, tool: r.tool });
        note('reserve', { job: job.id, item: it.id, robot: r.id, phase: 'request', to: a.dest, cause: a.cause });
        return { ok: true };
      },
      advance(a) {
        args(a, 'advance');
        const j = jobs.get(a.jobId); if (!j) fail('advance: unknown job');
        if (PHASES.indexOf(a.phase) < 1) fail('advance: unknown phase ' + a.phase);
        if (a.completionId !== undefined) {
          if (!isId(a.completionId)) fail('advance: bad completion id');
          if (replay(a.completionId, 'advance:' + a.phase, j.id)) return { ok: true, replayed: true };
        }
        if (a.phase === 'release' && a.completionId === undefined) fail('advance: release needs a completion id');
        if (j.status !== 'active') fail('advance: job is ' + j.status);
        if (PHASES[PHASES.indexOf(j.phase) + 1] !== a.phase) fail('advance: ' + a.phase + ' is out of order after ' + j.phase);
        const it = items.get(j.itemId), label = 'advance ' + a.phase, w = a.witness;
        need(w, PHASE_WITNESS[a.phase], label);
        if (a.phase === 'approach') needBattery(w, BATTERY_MOVE, label);
        if (a.phase === 'align') {
          if (!isNum(w.anchorDistance)) fail(label + ': witness anchorDistance is missing or unknown');
          if (w.anchorDistance > ANCHOR_TOL) fail(label + ': tool anchor is ' + w.anchorDistance + ' from the object anchor, over ' + ANCHOR_TOL);
        }
        if (a.phase === 'transfer') {
          if (!j.toolLocked) fail(label + ': tool is not locked');
          if (it.place !== 'yard_bay') fail(label + ': item is not in the yard bay');
          needBattery(w, BATTERY_LIFT, label);
        }
        if (a.phase === 'travel') {
          if (!j.toolLocked) fail(label + ': cannot carry without a locked tool');
          needBattery(w, BATTERY_MOVE, label);
        }
        if (['travel', 'align_dest', 'lower', 'release'].indexOf(a.phase) >= 0 && it.place !== 'gripper:' + j.robotId) fail(label + ': nothing is in the gripper');
        if (a.phase === 'release' && occupied(j.dest)) fail(label + ': destination is already occupied');
        if (a.phase === 'return' && Array.from(items.values()).some((o) => o.place === 'gripper:' + j.robotId)) fail(label + ': robot still holds cargo');
        // every check passed: now change state
        const from = it.place;
        if (a.phase === 'engage') j.toolLocked = true;
        if (a.phase === 'transfer') it.place = 'gripper:' + j.robotId;
        if (a.phase === 'release') { it.place = j.dest; res.delete(j.id); }
        if (a.phase === 'return') j.status = 'done';
        j.phase = a.phase;
        if (a.completionId !== undefined) done.set(a.completionId, { id: a.completionId, op: 'advance:' + a.phase, ref: j.id });
        note('phase', { job: j.id, item: it.id, robot: j.robotId, phase: a.phase, from, to: it.place, cause: a.cause });
        return { ok: true, replayed: false };
      },
      abortJob(a) {
        args(a, 'abortJob');
        const j = jobs.get(a.jobId); if (!j) fail('abortJob: unknown job');
        if (j.status !== 'active' || !res.has(j.id)) fail('abortJob: job has no reservation to cancel');
        const it = items.get(j.itemId);
        let to = it.place;
        if (it.place === 'gripper:' + j.robotId) {
          const w = a.witness;
          if (!w || w.stableSupport !== true) fail('abortJob: no stable support witnessed; the item stays supported in the gripper');
          const q = parsePlace(w.place);
          if (!q || !(w.place === 'yard_bay' || w.place === 'dock' || w.place === j.dest)) fail('abortJob: that is not a recorded stable support');
          if (q.t === 'site' && occupied(w.place)) fail('abortJob: that support is taken');
          to = w.place;
        }
        const from = it.place;
        it.place = to; res.delete(j.id); j.status = 'aborted';
        note('abort', { job: j.id, item: it.id, robot: j.robotId, phase: j.phase, from, to, cause: a.cause });
        return { ok: true };
      },
      install(a) {
        args(a, 'install');
        const it = items.get(a.itemId); if (!it) fail('install: unknown item');
        if (!isId(a.completionId)) fail('install: completion id needed');
        if (replay(a.completionId, 'install', it.id)) return { ok: true, replayed: true };
        const q = parsePlace(it.place);
        if (q.t !== 'site') fail('install: item is not at a build site');
        need(a.witness, ['fastened', 'poseOk', 'orientationOk', 'supported'], 'install');
        const from = it.place; it.place = 'installed:' + q.build + ':' + q.socket;
        done.set(a.completionId, { id: a.completionId, op: 'install', ref: it.id });
        note('install', { item: it.id, from, to: it.place, cause: a.cause });
        return { ok: true, replayed: false };
      },
      advanceStage(a) {
        args(a, 'advanceStage');
        const b = builds.get(a.buildId); if (!b) fail('advanceStage: unknown build');
        if (b.stage >= b.stages.length) fail('advanceStage: build is finished');
        for (const sock of Object.keys(b.stages[b.stage].sockets)) {
          const o = Array.from(items.values()).find((x) => x.place === 'installed:' + b.id + ':' + sock);
          if (!o || o.kind !== b.stages[b.stage].sockets[sock]) fail('advanceStage: socket ' + sock + ' has no installed component');
        }
        b.stage += 1;
        note('stage', { build: b.id, stage: b.stage, cause: a.cause });
      },
      item: (id) => (items.has(id) ? cp(items.get(id)) : null),
      items: () => Array.from(items.values()).sort(byId).map(cp),
      where: (id) => (items.has(id) ? items.get(id).place : null),
      reservations: () => Array.from(res.values()).sort(byId).map(cp),
      jobs: () => Array.from(jobs.values()).sort(byId).map(cp),
      job: (id) => (jobs.has(id) ? cp(jobs.get(id)) : null),
      robots: () => Array.from(robots.values()).sort(byId).map(cp),
      builds: () => Array.from(builds.values()).sort(byId).map(cp),
      log: () => logArr.map(cp),
      snapshot() {
        return {
          version: 1, items: api.items(), robots: api.robots(), builds: api.builds(), jobs: api.jobs(), reservations: api.reservations(),
          completions: Array.from(done.values()).sort(byId).map(cp), log: logArr.map(cp)
        };
      }
    };
    return api;
  }
  function createLedger() { return build({ version: 1, items: [], robots: [], builds: [], jobs: [], reservations: [], completions: [], log: [] }); }
  function restoreLedger(snap) {
    if (!snap || typeof snap !== 'object' || snap.version !== 1) fail('bad snapshot');
    for (const k of ['items', 'robots', 'builds', 'jobs', 'reservations', 'completions', 'log']) if (!Array.isArray(snap[k])) fail('bad snapshot: ' + k);
    return build(cp(snap));
  }
  // audit a live ledger: throws if any invariant is broken (same rules restore uses)
  function audit(ledger) { build(cp(ledger.snapshot())); return true; }
  // derived view only: counts of items sitting in a yard bay. Never stored.
  function stockCounts(ledger) {
    const c = { planks: 0, rope: 0, glass: 0, metal: 0 };
    const map = { plank: 'planks', rope: 'rope', glass: 'glass', metal: 'metal' };
    for (const it of ledger.items()) if (it.place === 'yard_bay' && has(map, it.kind)) c[map[it.kind]] += 1;
    return c;
  }
  const api = { createLedger, restoreLedger, stockCounts, audit, PHASES, KINDS, TOOLS_FOR, ANCHOR_TOL, BATTERY_LIFT, BATTERY_MOVE };
  if (typeof module !== 'undefined') module.exports = api; else { window.LivingIslands = window.LivingIslands || {}; window.LivingIslands.custody = api; }
})();
