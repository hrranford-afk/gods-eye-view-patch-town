// TOOL INVENTORY AND RACK-SLOT LEDGER for The Gift workshop tool swap (part 2 of 3; uses mounts.js).
// Every part (a tool, or the W2 reducer) has a unique id and is in exactly ONE place: a crate, a rack slot, a robot
// mount, or in transit. Nothing is ever deleted: parts are added once and then only move. A swap job reserves a
// robot, a rack slot, an old tool and a new tool (a reservation is not possession: nothing moves), and only the job
// that holds the reservation may then move those parts. Pure logic: no page, no timers, no random, no files.
(function () {
  'use strict';
  const M = (typeof module !== 'undefined') ? require('./mounts.js') : window.Workshop.mounts;

  const VERSION = 1;
  const MAX_SLOTS = 12;
  const CONDITIONS = ['good', 'worn', 'broken'];
  const LOG_TYPES = ['create', 'crate', 'deliver', 'robot', 'wear', 'add', 'condition', 'remove', 'place', 'placeAll', 'reserve', 'release'];
  const NAME = /^[A-Za-z0-9_-]+$/;

  const fail = (m) => { throw new Error(m); };
  const isInt = (n) => typeof n === 'number' && Number.isInteger(n);
  const isName = (s) => typeof s === 'string' && NAME.test(s);
  const isObj = (o) => o !== null && typeof o === 'object' && !Array.isArray(o);
  const sameKeys = (o, keys) => isObj(o) && Object.keys(o).sort().join() === keys.slice().sort().join();
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const J = (o) => JSON.stringify(o);
  const CLASSES = M.TOOL_CLASSES.concat([M.REDUCER]);

  function needArgs(a, label) { if (!isObj(a)) fail(label + ': needs an argument object'); return a; }
  function needCause(a, label) { if (typeof a.cause !== 'string' || !a.cause.trim()) fail(label + ': a named cause is required'); }
  function needWitness(w, keys, label) {
    if (!isObj(w)) fail(label + ': the witness must be an object');
    for (const k of keys) if (w[k] !== true) fail(label + ': witness ' + k + ' must be exactly true');
  }

  // ---------------------------------------------------------------- places
  function normPlace(p) {
    if (!isObj(p)) fail('a place must be an object');
    if (p.kind === 'crate') { if (!sameKeys(p, ['kind', 'crate']) || !isName(p.crate)) fail('a crate place needs exactly kind and a crate name'); return { kind: 'crate', crate: p.crate }; }
    if (p.kind === 'rack') { if (!sameKeys(p, ['kind', 'slot']) || !isName(p.slot)) fail('a rack place needs exactly kind and a slot name'); return { kind: 'rack', slot: p.slot }; }
    if (p.kind === 'transit') { if (!sameKeys(p, ['kind'])) fail('a transit place has only a kind'); return { kind: 'transit' }; }
    if (p.kind === 'robot') {
      if (!sameKeys(p, ['kind', 'robot', 'mount', 'role']) || !isName(p.robot) || M.TOOL_MOUNTS.indexOf(p.mount) < 0 || (p.role !== 'tool' && p.role !== 'adapter')) fail('a robot place needs exactly kind, a robot name, a tool mount class and a role of tool or adapter');
      return { kind: 'robot', robot: p.robot, mount: p.mount, role: p.role };
    }
    return fail('unknown place kind');
  }
  const samePlace = (a, b) => J(a) === J(b);
  const placeText = (p) => p.kind === 'crate' ? 'crate ' + p.crate : p.kind === 'rack' ? 'rack slot ' + p.slot : p.kind === 'robot' ? 'robot ' + p.robot + ' ' + p.mount + (p.role === 'adapter' ? ' adapter' : '') : 'transit';

  const robotIn = (st, id) => st.robots.find((r) => r.id === id) || null;
  const partIn = (st, id) => st.parts.find((p) => p.id === id) || null;
  const crateIn = (st, id) => st.crates.find((c) => c.id === id) || null;
  function checkPlaceExists(st, p) {
    if (p.kind === 'crate' && !crateIn(st, p.crate)) fail('unknown crate ' + p.crate);
    if (p.kind === 'rack' && st.slots.indexOf(p.slot) < 0) fail('unknown rack slot ' + p.slot);
    if (p.kind === 'robot') {
      const r = robotIn(st, p.robot);
      if (!r) fail('unknown robot ' + p.robot);
      if (M.mountsOf(r.frame).indexOf(p.mount) < 0) fail('robot ' + p.robot + ' has no ' + p.mount + ' mount');
      if (p.role === 'adapter' && p.mount !== 'W2') fail('only the W2 wrist has an adapter place');
    }
  }
  function occupant(st, p) { return (p.kind === 'rack' || p.kind === 'robot') ? (st.parts.find((x) => samePlace(x.place, p)) || null) : null; }
  function othersOnRobot(st, robot, except) {
    return st.parts.filter((x) => x.place.kind === 'robot' && x.place.robot === robot && !samePlace(x.place, except)).map((x) => x.class);
  }
  const claimOfPart = (st, id) => st.claims.find((c) => c.oldTool === id || c.newTool === id) || null;
  const claimOfRobot = (st, id) => st.claims.find((c) => c.robot === id) || null;
  const claimOfSlot = (st, s) => st.claims.find((c) => c.slot === s || (c.newFrom.kind === 'rack' && c.newFrom.slot === s)) || null;
  function logAdd(st, type, cause, extra) { st.log.push(Object.assign({ n: st.log.length + 1, type, cause }, extra)); }

  // may this part go on this robot place right now? (the position must be empty; the class must fit)
  function checkSeatable(st, part, to) {
    if (occupant(st, to)) fail('the ' + placeText(to) + ' place already holds part ' + occupant(st, to).id);
    if (to.role === 'tool' && part.class === M.REDUCER) fail('a reducer is an adapter: it goes in the adapter place');
    if (to.role === 'adapter' && part.class !== M.REDUCER) fail('only a reducer goes in an adapter place');
    const f = M.fits(robotIn(st, to.robot).frame, to.mount, part.class, othersOnRobot(st, to.robot, to));
    if (!f.ok) fail(f.reason);
  }

  // one move of one part, with every rule. Returns { from, to }.
  function moveCore(st, partId, toIn, by) {
    if (!isName(partId)) fail('a part must be named');
    const part = partIn(st, partId);
    if (!part) fail('unknown part ' + partId);
    const to = normPlace(toIn);
    checkPlaceExists(st, to);
    const from = part.place;
    if (samePlace(from, to)) fail('part ' + partId + ' is already there');
    for (const p of [from, to]) if (p.kind === 'crate' && !crateIn(st, p.crate).delivered) fail('crate ' + p.crate + ' has not been delivered');
    let kind = null;
    if (by === undefined) {
      const pc = claimOfPart(st, partId);
      if (pc) fail('part ' + partId + ' is claimed by job ' + pc.job);
      if (from.kind === 'robot' || to.kind === 'robot') fail('only a swap job may change what is on a robot');
      if (to.kind === 'rack') { const sc = claimOfSlot(st, to.slot); if (sc) fail('rack slot ' + to.slot + ' is reserved by job ' + sc.job); }
    } else {
      if (!isName(by)) fail('by must name a job');
      const c = st.claims.find((x) => x.job === by);
      if (!c) fail('unknown job ' + by);
      const tool = { kind: 'robot', robot: c.robot, mount: c.mount, role: 'tool' };
      const slot = { kind: 'rack', slot: c.slot };
      if (partId === c.oldTool && samePlace(from, tool) && samePlace(to, slot)) kind = 'withdraw';
      else if (partId === c.newTool && samePlace(from, c.newFrom) && samePlace(to, tool)) kind = 'seat';
      else if (partId === c.newTool && samePlace(from, tool) && samePlace(to, c.newFrom)) kind = 'unseat';
      else if (partId === c.oldTool && samePlace(from, slot) && samePlace(to, tool)) kind = 'refit';
      else fail('job ' + by + ' may not move part ' + partId + ' from ' + placeText(from) + ' to ' + placeText(to));
    }
    if (to.kind === 'rack' && occupant(st, to)) fail('rack slot ' + to.slot + ' is not empty');
    if (to.kind === 'robot') {
      if (kind === 'seat' && part.condition === 'broken') fail('tool ' + partId + ' is broken and cannot be fitted');
      checkSeatable(st, part, to);
    }
    part.place = to;
    return { from, to };
  }

  // ---------------------------------------------------------------- snapshot checks
  function readState(snap) {
    if (!sameKeys(snap, ['version', 'slots', 'crates', 'robots', 'parts', 'claims', 'log'])) fail('a snapshot needs exactly version, slots, crates, robots, parts, claims and log');
    if (snap.version !== VERSION) fail('unknown snapshot version');
    const st = clone(snap);
    if (!Array.isArray(st.slots) || st.slots.length > MAX_SLOTS || !st.slots.every(isName) || new Set(st.slots).size !== st.slots.length) fail('slots must be a list of at most ' + MAX_SLOTS + ' different plain names');
    if (!Array.isArray(st.crates)) fail('crates must be a list');
    const crateIds = new Set();
    for (const c of st.crates) {
      if (!sameKeys(c, ['id', 'delivered']) || !isName(c.id) || typeof c.delivered !== 'boolean') fail('a crate needs exactly an id and delivered as true or false');
      if (crateIds.has(c.id)) fail('crate ' + c.id + ' is listed twice');
      crateIds.add(c.id);
    }
    if (!Array.isArray(st.robots)) fail('robots must be a list');
    const serials = new Set(), robotIds = new Set();
    for (const r of st.robots) {
      if (!sameKeys(r, ['id', 'frame', 'serial', 'wear']) || !isName(r.id) || M.FRAME_IDS.indexOf(r.frame) < 0 || !isName(r.serial) || !isInt(r.wear) || r.wear < 0) fail('a robot needs exactly an id, a known frame, a serial and a whole wear count');
      if (robotIds.has(r.id)) fail('robot ' + r.id + ' is listed twice');
      if (serials.has(r.serial)) fail('serial ' + r.serial + ' belongs to two robots');
      robotIds.add(r.id); serials.add(r.serial);
    }
    if (!Array.isArray(st.parts)) fail('parts must be a list');
    const ids = new Set();
    for (const p of st.parts) {
      if (!sameKeys(p, ['id', 'class', 'mass', 'condition', 'place']) || !isName(p.id)) fail('a part needs exactly an id, class, mass, condition and place');
      if (ids.has(p.id)) fail('part ' + p.id + ' is listed twice');
      ids.add(p.id);
      if (CLASSES.indexOf(p.class) < 0) fail('part ' + p.id + ' has an unknown class');
      if (p.mass !== M.massOf(p.class)) fail('part ' + p.id + ' has the wrong mass for its class');
      if (CONDITIONS.indexOf(p.condition) < 0) fail('part ' + p.id + ' has an unknown condition');
      const np = normPlace(p.place);
      if (!samePlace(np, p.place)) fail('part ' + p.id + ' has a malformed place');
      checkPlaceExists(st, np);
    }
    const seen = new Set();
    for (const p of st.parts) {
      if (p.place.kind !== 'rack' && p.place.kind !== 'robot') continue;
      const k = J(p.place);
      if (seen.has(k)) fail('two parts are in the ' + placeText(p.place));
      seen.add(k);
    }
    for (const p of st.parts) {
      if (p.place.kind !== 'robot') continue;
      if (p.place.role === 'tool' && p.class === M.REDUCER) fail('a reducer cannot sit in a tool place');
      if (p.place.role === 'adapter' && p.class !== M.REDUCER) fail('only a reducer can sit in an adapter place');
      const f = M.fits(robotIn(st, p.place.robot).frame, p.place.mount, p.class, othersOnRobot(st, p.place.robot, p.place));
      if (!f.ok) fail('part ' + p.id + ' does not fit its robot place: ' + f.reason);
    }
    if (!Array.isArray(st.claims)) fail('claims must be a list');
    const jobs = new Set(), cRobots = new Set(), cTools = new Set(), cSlots = new Set();
    for (const c of st.claims) {
      if (!sameKeys(c, ['job', 'robot', 'mount', 'slot', 'oldTool', 'newTool', 'newFrom']) || !isName(c.job)) fail('a claim needs exactly job, robot, mount, slot, oldTool, newTool and newFrom');
      if (jobs.has(c.job)) fail('job ' + c.job + ' holds two claims');
      jobs.add(c.job);
      const r = robotIn(st, c.robot);
      if (!r) fail('job ' + c.job + ' claims an unknown robot');
      if (M.mountsOf(r.frame).indexOf(c.mount) < 0) fail('job ' + c.job + ' claims a mount the robot does not have');
      if (st.slots.indexOf(c.slot) < 0) fail('job ' + c.job + ' claims an unknown rack slot');
      const o = partIn(st, c.oldTool), n = partIn(st, c.newTool);
      if (!o || !n || o === n) fail('job ' + c.job + ' needs two different known tools');
      if (o.class === M.REDUCER || n.class === M.REDUCER) fail('job ' + c.job + ' cannot swap a reducer');
      const nf = normPlace(c.newFrom);
      if (!samePlace(nf, c.newFrom) || (nf.kind !== 'rack' && nf.kind !== 'crate')) fail('job ' + c.job + ' has a bad place for the new tool to come from');
      checkPlaceExists(st, nf);
      if (nf.kind === 'crate' && !crateIn(st, nf.crate).delivered) fail('job ' + c.job + ' takes the new tool from an undelivered crate');
      if (nf.kind === 'rack' && nf.slot === c.slot) fail('job ' + c.job + ' uses one slot for both tools');
      if (cRobots.has(c.robot)) fail('robot ' + c.robot + ' is claimed by two jobs');
      cRobots.add(c.robot);
      for (const t of [c.oldTool, c.newTool]) { if (cTools.has(t)) fail('part ' + t + ' is claimed by two jobs'); cTools.add(t); }
      for (const s of [c.slot].concat(nf.kind === 'rack' ? [nf.slot] : [])) { if (cSlots.has(s)) fail('rack slot ' + s + ' is claimed by two jobs'); cSlots.add(s); }
      const toolPos = { kind: 'robot', robot: c.robot, mount: c.mount, role: 'tool' }, slotPos = { kind: 'rack', slot: c.slot };
      if (!samePlace(o.place, toolPos) && !samePlace(o.place, slotPos)) fail('job ' + c.job + ': the old tool is neither on the robot nor in the reserved slot');
      if (!samePlace(n.place, nf) && !samePlace(n.place, toolPos)) fail('job ' + c.job + ': the new tool is neither where it came from nor on the robot');
      const so = occupant(st, slotPos);
      if (so && so !== o) fail('job ' + c.job + ': the reserved slot holds another part');
      if (nf.kind === 'rack') { const no = occupant(st, nf); if (no && no !== n) fail('job ' + c.job + ': the slot the new tool came from holds another part'); }
    }
    if (!Array.isArray(st.log)) fail('the log must be a list');
    st.log.forEach((e, i) => {
      if (!isObj(e) || e.n !== i + 1) fail('the log must be numbered 1, 2, 3 with no gaps');
      if (LOG_TYPES.indexOf(e.type) < 0) fail('log entry ' + (i + 1) + ' has an unknown type');
      if (typeof e.cause !== 'string' || !e.cause.trim()) fail('log entry ' + (i + 1) + ' has no cause');
    });
    return st;
  }

  // ---------------------------------------------------------------- the ledger
  function make(st0) {
    let st = st0;
    const run = (fn) => { const d = clone(st); const r = fn(d); st = d; return r; };

    const L = {
      addCrate(a) {
        needArgs(a, 'addCrate'); needCause(a, 'addCrate');
        return run((d) => {
          if (!isName(a.id)) fail('addCrate: a crate needs a plain name');
          if (crateIn(d, a.id)) fail('addCrate: crate ' + a.id + ' already exists');
          if (typeof a.delivered !== 'boolean') fail('addCrate: delivered must be true or false');
          d.crates.push({ id: a.id, delivered: a.delivered });
          logAdd(d, 'crate', a.cause, { crate: a.id, delivered: a.delivered });
          return { ok: true, crate: a.id };
        });
      },
      deliverCrate(a) {
        needArgs(a, 'deliverCrate'); needCause(a, 'deliverCrate');
        return run((d) => {
          const c = crateIn(d, a.crate);
          if (!c) fail('deliverCrate: unknown crate ' + String(a.crate));
          if (c.delivered) fail('deliverCrate: crate ' + c.id + ' is already delivered');
          needWitness(a.witness, ['crateAtWorkshop'], 'deliverCrate');
          c.delivered = true;
          logAdd(d, 'deliver', a.cause, { crate: c.id });
          return { ok: true, crate: c.id };
        });
      },
      addRobot(a) {
        needArgs(a, 'addRobot'); needCause(a, 'addRobot');
        return run((d) => {
          if (!isName(a.id)) fail('addRobot: a robot needs a plain name');
          if (robotIn(d, a.id)) fail('addRobot: robot ' + a.id + ' already exists');
          if (M.FRAME_IDS.indexOf(a.frame) < 0) fail('addRobot: the frame must be one of ' + M.FRAME_IDS.join(', '));
          if (!isName(a.serial)) fail('addRobot: a robot needs a plain serial');
          if (d.robots.some((r) => r.serial === a.serial)) fail('addRobot: serial ' + a.serial + ' already belongs to a robot');
          d.robots.push({ id: a.id, frame: a.frame, serial: a.serial, wear: 0 });
          logAdd(d, 'robot', a.cause, { robot: a.id, frame: a.frame, serial: a.serial });
          return { ok: true, robot: a.id };
        });
      },
      wearRobot(a) {
        needArgs(a, 'wearRobot'); needCause(a, 'wearRobot');
        return run((d) => {
          const r = robotIn(d, a.robot);
          if (!r) fail('wearRobot: unknown robot ' + String(a.robot));
          if (!isInt(a.points) || a.points < 1) fail('wearRobot: points must be a whole number of at least 1');
          r.wear += a.points;
          logAdd(d, 'wear', a.cause, { robot: r.id, points: a.points });
          return { ok: true, robot: r.id, wear: r.wear };
        });
      },
      addPart(a) {
        needArgs(a, 'addPart'); needCause(a, 'addPart');
        return run((d) => {
          if (!isName(a.id)) fail('addPart: a part needs a plain name');
          if (partIn(d, a.id)) fail('addPart: part ' + a.id + ' already exists');
          if (CLASSES.indexOf(a.class) < 0) fail('addPart: unknown part class ' + String(a.class));
          if (CONDITIONS.indexOf(a.condition) < 0) fail('addPart: the condition must be one of ' + CONDITIONS.join(', '));
          const at = normPlace(a.at);
          checkPlaceExists(d, at);
          const part = { id: a.id, class: a.class, mass: M.massOf(a.class), condition: a.condition, place: at };
          if (at.kind === 'crate' || at.kind === 'rack' || at.kind === 'robot') {
            if (at.kind === 'rack') { const sc = claimOfSlot(d, at.slot); if (sc) fail('addPart: rack slot ' + at.slot + ' is reserved by job ' + sc.job); if (occupant(d, at)) fail('addPart: rack slot ' + at.slot + ' is not empty'); }
            if (at.kind === 'robot') { const rc = claimOfRobot(d, at.robot); if (rc) fail('addPart: robot ' + at.robot + ' is reserved by job ' + rc.job); checkSeatable(d, part, at); }
          }
          d.parts.push(part);
          logAdd(d, 'add', a.cause, { part: a.id, class: a.class, at });
          return { ok: true, part: a.id };
        });
      },
      setCondition(a) {
        needArgs(a, 'setCondition'); needCause(a, 'setCondition');
        return run((d) => {
          const p = partIn(d, a.part);
          if (!p) fail('setCondition: unknown part ' + String(a.part));
          if (CONDITIONS.indexOf(a.condition) < 0) fail('setCondition: the condition must be one of ' + CONDITIONS.join(', '));
          if (p.condition === a.condition) fail('setCondition: part ' + p.id + ' is already ' + a.condition);
          const from = p.condition;
          p.condition = a.condition;
          logAdd(d, 'condition', a.cause, { part: p.id, from, to: a.condition });
          return { ok: true, part: p.id, condition: p.condition };
        });
      },
      remove(a) {
        needArgs(a, 'remove'); needCause(a, 'remove');
        return run((d) => {
          const p = partIn(d, a.part);
          if (!p) fail('remove: unknown part ' + String(a.part));
          const c = claimOfPart(d, p.id);
          if (c) fail('remove: part ' + p.id + ' is claimed by job ' + c.job);
          if (p.place.kind === 'robot') fail('remove: only a swap job may take a tool off a robot');
          if (p.place.kind === 'transit') fail('remove: part ' + p.id + ' is already in transit');
          if (p.place.kind === 'crate' && !crateIn(d, p.place.crate).delivered) fail('remove: crate ' + p.place.crate + ' has not been delivered');
          const from = p.place;
          p.place = { kind: 'transit' };
          logAdd(d, 'remove', a.cause, { part: p.id, from });
          return { ok: true, part: p.id, from: clone(from) };
        });
      },
      place(a) {
        needArgs(a, 'place'); needCause(a, 'place');
        return run((d) => {
          const m = moveCore(d, a.part, a.to, a.by);
          logAdd(d, 'place', a.cause, { part: a.part, from: m.from, to: m.to, by: a.by === undefined ? null : a.by });
          return { ok: true, part: a.part, from: clone(m.from), to: clone(m.to) };
        });
      },
      placeAll(a) {
        needArgs(a, 'placeAll'); needCause(a, 'placeAll');
        return run((d) => {
          if (a.by === undefined) fail('placeAll: only a swap job may move several parts, name the job in by');
          if (!Array.isArray(a.moves) || a.moves.length < 1) fail('placeAll: moves must be a list with at least one move');
          const done = [];
          for (const mv of a.moves) {
            if (!sameKeys(mv, ['part', 'to'])) fail('placeAll: a move needs exactly part and to');
            const r = moveCore(d, mv.part, mv.to, a.by);
            done.push({ part: mv.part, from: r.from, to: r.to });
          }
          logAdd(d, 'placeAll', a.cause, { moves: done, by: a.by });
          return { ok: true, moves: clone(done) };
        });
      },
      reserve(a) {
        needArgs(a, 'reserve'); needCause(a, 'reserve');
        return run((d) => {
          if (!isName(a.job)) fail('reserve: a job needs a plain name');
          if (d.claims.some((c) => c.job === a.job)) fail('reserve: job ' + a.job + ' already holds a reservation');
          const r = robotIn(d, a.robot);
          if (!r) fail('reserve: unknown robot ' + String(a.robot));
          if (M.TOOL_MOUNTS.indexOf(a.mount) < 0 || M.mountsOf(r.frame).indexOf(a.mount) < 0) fail('reserve: robot ' + r.id + ' has no ' + String(a.mount) + ' mount');
          if (d.slots.indexOf(a.slot) < 0) fail('reserve: unknown rack slot ' + String(a.slot));
          const o = partIn(d, a.oldTool), n = partIn(d, a.newTool);
          if (!o) fail('reserve: unknown old tool ' + String(a.oldTool));
          const toolPos = { kind: 'robot', robot: r.id, mount: a.mount, role: 'tool' };
          if (!samePlace(o.place, toolPos)) fail('reserve: the old tool ' + o.id + ' is not on the ' + a.mount + ' mount of robot ' + r.id);
          if (!n) fail('reserve: unknown new tool ' + String(a.newTool));
          if (n === o) fail('reserve: the new tool must be a different part from the old tool');
          const rc = claimOfRobot(d, r.id);
          if (rc) fail('reserve: robot ' + r.id + ' is already reserved by job ' + rc.job);
          for (const t of [o, n]) { const pc = claimOfPart(d, t.id); if (pc) fail('reserve: part ' + t.id + ' is already claimed by job ' + pc.job); }
          const sc = claimOfSlot(d, a.slot);
          if (sc) fail('reserve: rack slot ' + a.slot + ' is already reserved by job ' + sc.job);
          if (n.class === M.REDUCER) fail('reserve: a reducer is an adapter, not a tool to swap');
          const p = n.place;
          if (p.kind === 'robot') fail('reserve: the new tool ' + n.id + ' is on a robot, it must be in the rack or a delivered crate');
          if (p.kind === 'transit') fail('reserve: the new tool ' + n.id + ' is in transit, it must be in the rack or a delivered crate');
          if (p.kind === 'crate' && !crateIn(d, p.crate).delivered) fail('reserve: crate ' + p.crate + ' has not been delivered');
          if (p.kind === 'rack') { const fc = claimOfSlot(d, p.slot); if (fc) fail('reserve: rack slot ' + p.slot + ' is already reserved by job ' + fc.job); }
          if (n.condition === 'broken') fail('reserve: the new tool ' + n.id + ' is broken');
          if (occupant(d, { kind: 'rack', slot: a.slot })) fail('reserve: rack slot ' + a.slot + ' is not empty');
          const f = M.fits(r.frame, a.mount, n.class, othersOnRobot(d, r.id, toolPos));
          if (!f.ok) fail('reserve: ' + f.reason);
          d.claims.push({ job: a.job, robot: r.id, mount: a.mount, slot: a.slot, oldTool: o.id, newTool: n.id, newFrom: clone(p) });
          logAdd(d, 'reserve', a.cause, { job: a.job, robot: r.id, mount: a.mount, slot: a.slot, oldTool: o.id, newTool: n.id });
          return { ok: true, job: a.job };
        });
      },
      release(a) {
        needArgs(a, 'release'); needCause(a, 'release');
        return run((d) => {
          const i = d.claims.findIndex((c) => c.job === a.job);
          if (i < 0) fail('release: unknown job ' + String(a.job));
          d.claims.splice(i, 1);
          logAdd(d, 'release', a.cause, { job: a.job });
          return { ok: true, job: a.job };
        });
      },

      // ------------------------------------------------ views (always copies)
      where(id) { const p = partIn(st, id); return p ? clone(p.place) : null; },
      part(id) { const p = partIn(st, id); if (!p) return null; const c = claimOfPart(st, id); return Object.assign(clone(p), { claimedBy: c ? c.job : null }); },
      parts() { return st.parts.map((p) => L.part(p.id)); },
      slot(id) {
        if (st.slots.indexOf(id) < 0) return null;
        const o = occupant(st, { kind: 'rack', slot: id }), c = claimOfSlot(st, id);
        return { slot: id, part: o ? o.id : null, reservedBy: c ? c.job : null };
      },
      slots() { return st.slots.map((s) => L.slot(s)); },
      crate(id) { const c = crateIn(st, id); return c ? { id: c.id, delivered: c.delivered, parts: st.parts.filter((p) => p.place.kind === 'crate' && p.place.crate === id).map((p) => p.id) } : null; },
      crates() { return st.crates.map((c) => L.crate(c.id)); },
      robot(id) {
        const r = robotIn(st, id);
        if (!r) return null;
        const c = claimOfRobot(st, id);
        const at = (mount, role) => { const o = occupant(st, { kind: 'robot', robot: id, mount, role }); return o ? o.id : null; };
        const mounts = M.mountsOf(r.frame).map((m) => ({ mount: m, tool: at(m, 'tool'), adapter: m === 'W2' ? at(m, 'adapter') : null }));
        const mass = st.parts.filter((p) => p.place.kind === 'robot' && p.place.robot === id).reduce((t, p) => t + p.mass, 0);
        return { id: r.id, frame: r.frame, serial: r.serial, wear: r.wear, mass, budget: M.grossBudget(r.frame), mounts, reservedBy: c ? c.job : null };
      },
      robots() { return st.robots.map((r) => L.robot(r.id)); },
      claim(job) { const c = st.claims.find((x) => x.job === job); return c ? clone(c) : null; },
      claims() { return clone(st.claims); },
      counts() {
        const out = { parts: st.parts.length, crate: 0, rack: 0, robot: 0, transit: 0, slots: st.slots.length, freeSlots: 0, claims: st.claims.length, classes: {} };
        for (const p of st.parts) { out[p.place.kind]++; out.classes[p.class] = (out.classes[p.class] || 0) + 1; }
        out.freeSlots = st.slots.filter((s) => !occupant(st, { kind: 'rack', slot: s })).length;
        const sorted = {};
        for (const k of Object.keys(out.classes).sort()) sorted[k] = out.classes[k];
        out.classes = sorted;
        return out;
      },
      log() { return clone(st.log); },
      snapshot() { return clone({ version: VERSION, slots: st.slots, crates: st.crates, robots: st.robots, parts: st.parts, claims: st.claims, log: st.log }); }
    };
    return L;
  }

  function createRack(a) {
    needArgs(a, 'createRack'); needCause(a, 'createRack');
    if (!Array.isArray(a.slots) || a.slots.length > MAX_SLOTS || !a.slots.every(isName) || new Set(a.slots).size !== a.slots.length) fail('createRack: slots must be a list of at most ' + MAX_SLOTS + ' different plain names');
    const st = { slots: a.slots.slice(), crates: [], robots: [], parts: [], claims: [], log: [] };
    logAdd(st, 'create', a.cause, { slots: st.slots.length });
    return make(st);
  }
  function restoreRack(snap) { return make(readState(snap)); }
  function audit(ledger) {
    if (!ledger || typeof ledger.snapshot !== 'function') fail('audit needs a rack ledger');
    readState(ledger.snapshot());
    return true;
  }
  function counts(ledger) { return ledger.counts(); }

  const api = { createRack, restoreRack, audit, counts, MAX_SLOTS, CONDITIONS: CONDITIONS.slice(), CLASSES: CLASSES.slice() };
  if (typeof module !== 'undefined') module.exports = api;
  else { window.Workshop = window.Workshop || {}; window.Workshop.rack = api; }
})();
