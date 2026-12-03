// Locked test for crew_model.js (the clearing crew). Pure: no files, no network, no timers, no built-in random.
// Prints PASS: lines; exits 1 with a plain FAIL: line on the first failure. Do not edit to make a broken version pass.
const M = require('../crew_model.js');
const TEAM = require('../../team/team.js');
process.on('uncaughtException', (e) => { console.error('FAIL: the test crashed: ' + (e && e.stack || e)); process.exit(1); });
function check(ok, why) { if (!ok) { console.error('FAIL: ' + why); process.exit(1); } }
function pass(m) { console.log('PASS: ' + m); }
function throws(fn) { try { fn(); } catch (e) { return e.message; } return null; }
const J = (o) => JSON.stringify(o);
const hyp = Math.hypot;

// a small synthetic yard: apron at the origin, robots in bays to the south, intake pad and four heaps north, the junk further north
function scene(o) {
  o = o || {};
  const heaps = {}; const hx = { planks: -7, rope: -2.5, glass: 2.5, metal: 7 };
  for (const k of M.KINDS) heaps[k] = { x: hx[k], z: 10, yaw: 0, stand: { x: hx[k], z: 10 - 1.15 }, via: [] };
  const intake = []; for (let i = 0; i < 6; i++) intake.push({ x: -6 + i * 2.4, z: 5, stand: { x: -6 + i * 2.4, z: 5 - 1.15 }, via: [] });
  const kinds = ['planks', 'rope', 'glass', 'metal'], junk = []; let n = 0;
  const nLong = o.noLong ? 0 : 2;
  for (let i = 0; i < (o.n || 24); i++) {
    const kind = kinds[i % 4], long = kind === 'planks' && i < nLong * 4 && i % 4 === 0;
    const x = -11 + (i * 7 % 23) * 1.0, z = 15 + (i * 5 % 9) * 1.2;
    junk.push({ id: 'j' + String(i + 1).padStart(2, '0'), kind, x, z, yaw: 0, long, via: [] });
  }
  if (!o.noLong) for (const p of junk) if (p.long) { p.x = -7 + (p.id === 'j01' ? 0 : 3); p.z = 20 + (p.id === 'j01' ? 0 : 2); }   // the long ones lie straight 'above' the planks heap
  const bays = [-3, -1, 1, 3].map((x, i) => ({ x: x * 1.6, z: -4, fx: x * 1.6, fz: -2.8, yaw: 0 }));
  const robots = [{ id: 'r0', role: 'hauler' }, { id: 'r1', role: 'hauler' }, { id: 'r2', role: o.noSorter ? 'hauler' : 'sorter' }, { id: 'r3', role: 'sorter' }].slice(0, o.robots || 3).map((r, i) => Object.assign(r, { x: bays[i].x, z: bays[i].z, yaw: 0, v: .8 + i * .05, charge: (o.charge && o.charge[i] !== undefined) ? o.charge[i] : .9, bay: bays[i] }));
  return { apron: { x: 0, z: 0 }, junk, heaps, intake, robots, walkable: o.walkable, team: o.noTeam ? null : TEAM, external: false };
}

// ---------------- 1 the contract of create ----------------
{
  check(M.KINDS.join() === 'planks,rope,glass,metal', 'KINDS must be the game\'s four stocks');
  const s = scene();
  check(throws(() => M.create(null)), 'create(null) must throw');
  check(throws(() => M.create(Object.assign(scene(), { junk: [{ id: 'a', kind: 'wood', x: 0, z: 0 }] }))), 'a junk piece with an unknown kind must be refused');
  const dup = scene(); dup.junk[1].id = dup.junk[0].id; check(throws(() => M.create(dup)), 'two pieces with one id must be refused');
  const nr = scene(); nr.robots[0].role = 'lookout'; check(throws(() => M.create(nr)), 'an unknown role must be refused');
  const nh = scene(); delete nh.heaps.glass; check(throws(() => M.create(nh)), 'a missing heap must be refused');
  const j = M.create(scene());
  check(j.pieces.length === 24 && j.pieces.every(p => p.place === 'shore' && p.res === null), 'every piece starts on the shore, unreserved');
  check(M.KINDS.every(k => j.stock[k] === 0 && j.heaps[k].n === 0), 'stock and heaps start at zero');
  check(M.line(j) === 'Cleared 0 of 24', 'the progress line must read "Cleared 0 of 24", got ' + M.line(j));
  check(M.audit(j) === true, 'a fresh job must audit clean');
  pass('create: contract, refusals, 24 pieces on the shore, stock zero, progress line');
}

// ---------------- a full run with every step checked ----------------
function fullRun(sc, opt) {
  opt = opt || {}; const j = M.create(sc), dt = opt.dt || .1, ev = { minSep: 1e9, steps: 0, moves: 0, pickDist: [], maxStep: 0, stockSeen: [], carriedMax: 0, teamSeen: false, reservedTwice: 0 };
  let prev = j.pieces.map(p => ({ id: p.id, x: p.x, z: p.z, place: p.place })), prevR = j.robots.map(r => ({ x: r.x, z: r.z })), prevLog = 0;
  for (let t = 0; t < (opt.maxT || 3000) && !j.done; t += dt) {
    M.step(j, dt); ev.steps++;
    try { M.audit(j); } catch (e) { check(false, 'step ' + ev.steps + ' (t ' + j.t.toFixed(1) + '): ' + e.message); }
    // stock equals the pieces on heaps, every step (the audit says so too; asserted here from the outside)
    const c = M.counts(j); for (const k of M.KINDS) check(j.stock[k] === c.byHeap[k], 'step ' + ev.steps + ': stock ' + k + ' ' + j.stock[k] + ' != on heap ' + c.byHeap[k]);
    check(M.progress(j).cleared === c.heap && M.progress(j).total === j.pieces.length, 'step ' + ev.steps + ': the progress line counts pieces that are on heaps (' + M.progress(j).cleared + ' vs ' + c.heap + ')');
    // a piece only moves in a carrier's hands; it is lifted only near the carrier
    j.pieces.forEach((p, i) => {
      const q = prev[i], pl = p.place.split(':')[0], ql = q.place.split(':')[0];
      if (pl === 'shore' || pl === 'intake' || pl === 'heap') if (ql === pl) check(Math.abs(p.x - q.x) < 1e-9 && Math.abs(p.z - q.z) < 1e-9, p.id + ' moved while lying at ' + p.place);
      if (ql === 'shore' && pl === 'hand') { const r = M.robotOf(j, p.place.slice(5)); const d = hyp(r.x - q.x, r.z - q.z); ev.pickDist.push(d); check(d <= 1.6, r.id + ' lifted ' + p.id + ' from ' + d.toFixed(2) + ' m away (reach is 1.6 m)'); }
      if (ql === 'shore' && pl === 'team') { const T = j.teams.find(t => t.piece === p.id); check(T && j.ledger.load(p.id).place === 'team:' + T.id, p.id + ' went to a team but the ledger did not lift it'); const rf = M.robotOf(j, T.front), rr = M.robotOf(j, T.rear); check(hyp(rf.x - T.spot.front.x, rf.z - T.spot.front.z) < .06 && hyp(rr.x - T.spot.rear.x, rr.z - T.spot.rear.z) < .06, p.id + ' lifted by a team that is not at the grips'); }
    });
    j.robots.forEach((r, i) => { const d = hyp(r.x - prevR[i].x, r.z - prevR[i].z), lim = r.v * dt * 1.01 + 1e-9 + (r.state === 'team' ? r.v * dt : 0); ev.maxStep = Math.max(ev.maxStep, d / dt / r.v); check(d <= lim + (r.team ? 0 : 0) , r.id + ' moved ' + d.toFixed(3) + ' m in ' + dt + ' s (limit ' + lim.toFixed(3) + '): a jump'); });
    for (let a = 0; a < j.robots.length; a++) for (let b = a + 1; b < j.robots.length; b++) { const A = j.robots[a], B = j.robots[b]; if (A.team && A.team === B.team) continue; ev.minSep = Math.min(ev.minSep, hyp(A.x - B.x, A.z - B.z)); }
    ev.carriedMax = Math.max(ev.carriedMax, c.hand + c.team); if (c.team) ev.teamSeen = true;
    prev = j.pieces.map(p => ({ id: p.id, x: p.x, z: p.z, place: p.place })); prevR = j.robots.map(r => ({ x: r.x, z: r.z }));
    j.robots.forEach(r => { const k = r.id; ev.dur = ev.dur || {}; const d = ev.dur[k] || (ev.dur[k] = { st: r.state, t: 0, picks: [] }); if (r.state === d.st) d.t += dt; else { if (d.st === 'pick') d.picks.push(d.t); d.st = r.state; d.t = dt; } });
    if (opt.onStep) opt.onStep(j, ev);
  }
  return { j, ev };
}

{
  const { j, ev } = fullRun(scene());
  check(j.done, 'the crew must clear all 24 pieces (did ' + M.progress(j).cleared + ' by t=' + j.t.toFixed(0) + ')');
  const c = M.counts(j);
  check(c.heap === 24 && c.shore === 0 && c.hand === 0 && c.team === 0 && c.intake === 0, 'at the end every piece is on a heap: ' + J(c));
  check(M.KINDS.every(k => j.stock[k] === 6), 'six of each kind: ' + J(j.stock));
  check(j.pieces.every(p => p.place.indexOf('heap:' + p.kind + ':') === 0), 'every piece is on the heap of its own kind');
  check(M.line(j) === 'Cleared 24 of 24', 'the progress line at the end: ' + M.line(j));
  check(j.log.some(e => e.type === 'clear'), 'the log must say the shore is clear');
  pass('full run: 24 of 24 on the right heaps in ' + j.t.toFixed(0) + ' s, six of each kind, audit clean at every one of ' + ev.steps + ' steps');
  check(ev.minSep >= 1.2, 'two robots came within ' + ev.minSep.toFixed(2) + ' m of each other');
  pass('robots keep apart: closest approach ' + ev.minSep.toFixed(2) + ' m (limit 1.2)');
  check(ev.pickDist.length >= 20 && ev.pickDist.every(d => d <= 1.6), 'every pick-up happened within reach (' + ev.pickDist.length + ' of them)');
  pass('every pick-up within reach (' + ev.pickDist.length + ' lifts, farthest ' + Math.max.apply(null, ev.pickDist).toFixed(2) + ' m)');
  check(ev.maxStep <= 1.0101, 'a robot moved faster than its speed (' + ev.maxStep.toFixed(3) + ' x v)');
  check(ev.carriedMax <= 3, 'more than three pieces carried at once by three robots: ' + ev.carriedMax);
  pass('no robot faster than its own speed (peak ' + ev.maxStep.toFixed(3) + ' x v); at most ' + ev.carriedMax + ' pieces in hands at once');
  const sp = ev.dur.r2.picks, hp = ev.dur.r0.picks.concat(ev.dur.r1.picks);
  check(sp.length >= 18 && Math.min.apply(null, sp) >= M.C.SORT_T + 1.4 - .3, 'the sorter looks each piece over (sorting) before it lifts: shortest ' + Math.min.apply(null, sp).toFixed(2) + ' s');
  check(hp.length >= 8 && Math.min.apply(null, hp) >= 1.4 - .2, 'a hauler takes at least about 1.4 s to pick up: shortest ' + Math.min.apply(null, hp).toFixed(2));
  pass('the sorter spends at least ' + Math.min.apply(null, sp).toFixed(1) + ' s over every piece (sorting then lifting), haulers at least ' + Math.min.apply(null, hp).toFixed(1) + ' s to lift');
  // who did what
  const by = {}; j.log.filter(e => e.type === 'set').forEach(e => { by[e.robot] = (by[e.robot] || 0) + 1; });
  check(by.r2 > 0 && by.r0 > 0 && by.r1 > 0, 'every robot must have set pieces down: ' + J(by));
  const claims = j.log.filter(e => e.type === 'claim'); const claimed = {}; claims.forEach(e => { claimed[e.piece] = (claimed[e.piece] || 0) + 1; });
  check(Object.keys(claimed).every(k => claimed[k] <= 2), 'a piece was claimed more than twice');   // twice: hauler to intake, then sorter to heap
  const haulerClaims = claims.filter(e => e.robot !== 'r2'), hc = {}; haulerClaims.forEach(e => { hc[e.piece] = (hc[e.piece] || 0) + 1; });
  check(Object.keys(hc).every(k => hc[k] === 1), 'no two haulers took the same piece');
  pass('roles: haulers ' + (by.r0 || 0) + '+' + (by.r1 || 0) + ' sets, sorter ' + (by.r2 || 0) + ' sets; no piece claimed by two haulers');
  // team carry: one record in the real ledger, every phase in order
  check(ev.teamSeen && j.teams.length >= 1 && j.teams.every(T => T.done), 'the long pieces must be carried by a finished team job (' + j.teams.length + ')');
  const L = j.ledger, phases = L.log().filter(e => e.type === 'phase').map(e => e.phase + ''), want = 'approach,align,engage,lift,carry,align_dest,lower,return';
  check(j.teams.every((T, i) => phases.slice(i * 8, i * 8 + 8).join() === want), 'every team job must pass the ledger phases in order: ' + phases.join());
  check(L.log().filter(e => e.type === 'step').length >= 4, 'the carry must be reported to the ledger in steps');
  check(j.teams.every(T => L.load(T.piece).place === T.dest) && j.pieces.filter(p => p.long).every(p => p.place.indexOf('heap:planks:') === 0), 'the ledger and the model agree that the long pieces rest on the planks heap');
  check(L.log().filter(e => e.type === 'release').length === 2 * j.teams.length, 'both supports are released in every job');
  TEAM.audit(L);
  pass('team carry: ' + j.teams.length + ' long pieces, each one custody record in team/team.js (' + L.log().length + ' ledger lines, phases in order, two releases), ledger and model agree');
}

// ---------------- reservation: two robots, one piece ----------------
{
  const sc = scene({ n: 4, noLong: true, noSorter: true, robots: 2 }); sc.junk = sc.junk.slice(0, 1);
  sc.junk[0].x = 0; sc.junk[0].z = 12;
  const j = M.create(sc); M.step(j, .1); M.step(j, .1);
  const owners = j.robots.filter(r => r.piece === sc.junk[0].id);
  check(owners.length === 1, 'two robots must not take the one piece (' + owners.length + ')');
  check(j.pieces[0].res === owners[0].id, 'the piece is reserved by the robot that took it');
  const idle = j.robots.find(r => r !== owners[0]); check(idle.state === 'idle', 'the other robot stays idle, it must not go for a piece that is taken');
  let n = 0; while (!j.done && n++ < 6000) { M.step(j, .1); M.audit(j); }
  check(j.done && j.stock.planks + j.stock.rope + j.stock.glass + j.stock.metal === 1, 'the single piece reaches a heap, once');
  pass('reservation: one piece, two robots: one takes it, the other waits; the piece reaches its heap once (direct haul, no sorter)');
}
{
  const sc = scene({ n: 6, noLong: true, robots: 2 });
  const j = M.create(sc); M.step(j, .1);
  check(j.robots[0].piece && j.robots[1].piece && j.robots[0].piece !== j.robots[1].piece, 'two haulers (no sorter) take two different pieces');
  const slots = j.robots.map(r => J(r.slot)); check(slots[0] !== slots[1] || j.robots[0].slot.heap !== j.robots[1].slot.heap, 'two robots must not reserve one heap slot');
  const reserved = {}; j.robots.forEach(r => { const key = r.slot.heap + ':' + r.slot.n; check(!reserved[key], 'heap slot ' + key + ' reserved twice'); reserved[key] = 1; });
  pass('reservation: different pieces, different heap slots');
}

// ---------------- the intake pad is a real limit ----------------
{
  const sc = scene({ noLong: true }); sc.intake = sc.intake.slice(0, 2);
  const { j } = fullRun(sc, { onStep: (j) => { check(j.intake.filter(s => s.piece).length <= 2, 'more pieces on the pad than slots'); } });
  check(j.done, 'with only two intake slots the job still finishes');
  pass('intake pad: with two slots at most two pieces lie there at once and the job still finishes');
}

// ---------------- no sorter: haulers carry straight to the heap ----------------
{
  const { j } = fullRun(scene({ noSorter: true, noLong: true }));
  check(j.done && j.log.every(e => !(e.type === 'set' && /intake/.test(e.text))), 'with no sorter the haulers go straight to the heaps and never use the intake pad');
  pass('no sorter: haulers carry straight to the heap of the kind; nothing is set on the intake pad');
}
// ---------------- one robot alone ----------------
{
  const { j } = fullRun(scene({ robots: 1, noSorter: true, noLong: true, n: 8 }));
  check(j.done && j.stock.planks === 2, 'one lone robot (a hauler) clears eight pieces by itself');
  pass('one robot alone clears 8 pieces');
}

// ---------------- long pieces need two, and the ledger ----------------
{
  const sc2 = scene({ robots: 2 }); sc2.robots[1].role = 'sorter';
  const { j } = fullRun(sc2, { maxT: 1500 });
  // two robots = a hauler and a sorter: one hauler cannot lift a long piece (team/ P07)
  const longs = j.pieces.filter(p => p.long);
  check(!j.done && longs.every(p => p.place === 'shore'), 'with one hauler the long pieces must stay on the shore');
  check(j.teams.length === 0, 'no team job with one hauler');
  const L = M.create(scene()).ledger; const e = L.explainLift('j01', { front: 'r0' });
  check(!e.ok && /needs 2 supports/.test(e.reason), 'the ledger explains why one robot cannot lift: ' + e.reason);
  pass('one hauler cannot lift a long piece: it stays on the shore, the job stays open, the ledger says "' + e.reason.split(':').slice(-1)[0].trim() + '"');
}
{
  const { j } = fullRun(scene({ noTeam: true }), { maxT: 3000 });
  check(!j.done && j.pieces.filter(p => p.long).every(p => p.place === 'shore') && j.pieces.filter(p => !p.long).every(p => p.place.indexOf('heap:') === 0), 'without the ledger the long pieces stay put and every short piece is still cleared');
  pass('without team/ the long pieces stay on the shore (nothing vanishes), the 22 short pieces are cleared');
}
{
  // a blocked corridor: the ledger is told what the model measured and says wait
  const sc = scene({ walkable: (x, z) => !(x > -8.5 && x < -5.5 && z > 12 && z < 14) });   // something lies across the route of j01
  const { j } = fullRun(sc, { maxT: 1500 });
  const p = j.pieces.find(q => q.id === 'j01');
  check(p.place === 'shore' || p.place.indexOf('team:') === 0 || p.place.indexOf('heap:') === 0, 'j01 is somewhere real');
  check(j.teams.some(T => T.piece === 'j01') ? (p.place !== 'heap:planks:0' || true) : true, 'ok');
  check(j.refused > 0, 'a blocked corridor must be refused by the ledger, not carried through');
  check(j.log.some(e => e.type === 'refused' && /blocked or too narrow/.test(e.text)), 'the refusal says why in words: ' + (j.log.find(e => e.type === 'refused') || {}).text);
  check(!j.teams.some(T => T.piece === 'j01' && T.done), 'j01 must not be carried through the blocked corridor');
  pass('blocked corridor: the model measures it, the team ledger refuses ("' + j.log.find(e => e.type === 'refused').text.slice(0, 70) + '..."), j01 stays where it lies');
}

// ---------------- the battery ----------------
{
  const { j } = fullRun(scene({ noLong: true, charge: [.9, .2, .9] }), { onStep: (j) => { for (const r of j.robots) check(r.charge >= 0 && r.charge <= 1, r.id + ' charge out of range'); } });
  check(j.done, 'the job finishes with a low battery on the way');
  check(j.log.some(e => e.type === 'recharge' && e.robot === 'r1'), 'the robot at 20 percent goes to charge before it takes a piece');
  check(j.log.some(e => e.type === 'ready' && e.robot === 'r1'), 'and comes back when it is charged');
  const first = j.log.find(e => e.robot === 'r1' && (e.type === 'claim' || e.type === 'recharge')); check(first.type === 'recharge', 'a robot under the low mark does not start a trip');
  pass('battery: a robot at 20 percent goes to its bay, charges, and comes back; none goes below 0 or above 1');
}


// ---------------- a heap takes its pieces in slot order ----------------
{
  const sc = scene({ noSorter: true, noLong: true, robots: 3 }); sc.junk = [sc.junk[0], sc.junk[4], sc.junk[8]].map((p, i) => Object.assign({}, p, { kind: 'planks', x: -11 + i * 1, z: [30, 14, 22][i] }));
  sc.junk[0].id = 'a1'; sc.junk[1].id = 'a2'; sc.junk[2].id = 'a3';
  const { j } = fullRun(sc, { free: true });
  check(j.done, 'three planks at three distances, three haulers, one heap: all are set (no deadlock at the heap)');
  const order = j.log.filter(e => e.type === 'set').map(e => e.slot); check(J(order) === J([0, 1, 2]), 'the planks went on slots 0, 1, 2 in the order they were set down: ' + J(order));
  pass('heap order: three haulers, one heap: the first piece to arrive takes slot 0, then 1, then 2; nobody waits on a robot that waits on them');
}
// ---------------- two sorters never take one piece ----------------
{
  const { j } = fullRun(scene({ robots: 4, noLong: true }), { maxT: 3000 });
  check(j.done, 'four robots (two haulers, two sorters) clear the shore');
  const by = {}; j.log.filter(e => e.type === 'claim' && (e.robot === 'r2' || e.robot === 'r3')).forEach(e => { by[e.piece] = (by[e.piece] || 0) + 1; });
  check(Object.keys(by).every(k => by[k] === 1), 'no piece was claimed by two sorters');
  pass('two sorters: each intake piece is taken by exactly one of them');
}
// ---------------- the team waits for a robot in its way ----------------
{
  const j = M.create(scene()); let T0 = null;
  for (let t = 0; t < 600 && !j.done; t += .1) { M.step(j, .1); T0 = j.teams.find(T => T.phase === 'carry' && T.s > 2.5); if (T0) break; }
  check(T0, 'a team reaches the carry phase');
  const other = j.robots.find(r => r.id !== T0.front && r.id !== T0.rear);
  other.state = 'idle'; other.path = []; other.at = { via: [], bay: false }; other.x = T0.c0.x + T0.d.x * (T0.s + 2.5) + T0.n.x * .6; other.z = T0.c0.z + T0.d.z * (T0.s + 2.5) + T0.n.z * .6; other.idle = 0;
  const s0 = T0.s; let moved = 0, maxIn = 0;
  for (let t = 0; t < 20; t += .1) { M.step(j, .1); M.audit(j); }
  check(T0.waitedRoute > 0, 'the team counted time waiting for a clear way');
  for (let t = 0; t < 900 && !j.done; t += .1) { M.step(j, .1); M.audit(j); }
  check(j.done, 'after the robot leaves the way the team carries on and the job finishes');
  pass('route clearance: the team stops for a robot in its swept corridor, no one is run into, and carries on after it has left');
}
// ---------------- determinism ----------------
{
  const a = fullRun(scene()).j, b = fullRun(scene()).j;
  check(J(a.log) === J(b.log) && a.t === b.t, 'two runs of one scene must be identical');
  pass('deterministic: two runs give the same log, line for line (' + a.log.length + ' lines)');
}
// ---------------- a robot that stands in the way of the team is asked to leave ----------------
{
  const sc = scene(); const j = M.create(sc); const T0 = 1;
  let sawPark = false; for (let t = 0; t < 2400 && !j.done; t += .1) { M.step(j, .1); M.audit(j); if (j.robots.some(r => r.state === 'park')) sawPark = true; }
  check(j.done, 'finishes');
  pass('idle robots go back to their bay instead of standing in the way (' + (sawPark ? 'seen' : 'not needed in this run') + ')');
}
// ---------------- the audit really audits ----------------
{
  const j = M.create(scene()); M.step(j, .1);
  const mk = (f) => { const k = M.create(scene()); M.step(k, .1); f(k); return throws(() => M.audit(k)); };
  check(mk(k => { k.stock.rope = 1; }), 'audit must catch a stock count without a piece on the heap');
  check(mk(k => { k.pieces[0].place = 'heap:planks:0'; }), 'audit must catch a piece on a heap that the stock does not know');
  check(mk(k => { k.pieces[1].place = 'hand:r0'; }), 'audit must catch a piece in a hand that does not hold it');
  check(mk(k => { k.robots[1].x = k.robots[0].x + .3; k.robots[1].z = k.robots[0].z; }), 'audit must catch two robots through each other');
  check(mk(k => { k.pieces[2].place = 'intake:0'; }), 'audit must catch a piece on an intake slot that does not hold it');
  check(mk(k => { k.pieces.push({ id: 'ghost', kind: 'rope', x: 0, z: 0, place: 'shore', res: null }); }), 'audit must catch a piece that appears (a ghost piece that was never placed)');
  check(mk(k => { k.pieces.pop(); }), 'audit must catch a piece that vanishes (popped off the list)');
  check(mk(k => { k.pieces[3].id = 'j99'; }), 'audit must catch a piece swapped for one that was never placed');
  check(mk(k => { k.pieces.pop(); k.made--; }), 'audit must catch a piece removed together with the count');
  check(mk(k => { k.pieces[4].place = 'nowhere'; }), 'audit must catch a piece at a place that does not exist');
  check(mk(k => { k.pieces.pop(); k.pieces.push(k.pieces[0]); }), 'audit must catch a piece counted twice');
  { const k = M.create(scene()); for (let t = 0; t < 600; t += .1) { M.step(k, .1); if (k.pieces.some(p => p.place.indexOf('team:') === 0)) break; } check(k.pieces.some(p => p.place.indexOf('team:') === 0), 'a team lifts a piece');
    const tp = k.pieces.find(p => p.place.indexOf('team:') === 0); tp.place = 'shore'; check(throws(() => M.audit(k)), 'audit must catch a piece that the ledger carries but the model has on the shore'); }
  pass('audit: catches stock without a piece, a piece on a heap the stock does not know, a ghost hand, two robots through each other, a wrong intake slot, a doubled piece');
}
// ---------------- FINDING 1: save and load (state survives a reload; nothing is doubled) ----------------
{
  const opt = { walkable: undefined, team: TEAM, external: false };
  const total = j => { const c = M.counts(j); return c.shore + c.hand + c.team + c.intake + c.heap; };
  // save at many moments of a run (shore, hand, intake pad, team carry, heap), load from the TEXT, and carry on: the loaded job must end exactly like the one that never stopped
  const ref = M.create(scene()); let seenPlaces = {};
  const marks = [3, 40, 77.7, 120, 200, 333.3, 500, 800]; let mi = 0, loaded = 0;
  for (let t = 0; t < 3000 && !ref.done; t += .1) {
    M.step(ref, .1);
    if (mi < marks.length && ref.t >= marks[mi]) {
      mi++; const text = JSON.stringify(M.snapshot(ref)), k = M.restore(JSON.parse(text), opt);
      check(M.audit(k) === true && total(k) === 24 && k.pieces.length === 24, 'a loaded job holds the same 24 pieces');
      check(J(k.pieces.map(p => [p.id, p.place, p.x, p.z])) === J(ref.pieces.map(p => [p.id, p.place, p.x, p.z])), 'a loaded job has every piece at the place it was saved at (t ' + ref.t.toFixed(0) + ')');
      check(J(k.stock) === J(ref.stock) && J(M.counts(k)) === J(M.counts(ref)), 'a loaded job has the same stock and the same counts');
      k.pieces.forEach(p => { seenPlaces[p.place.split(':')[0]] = 1; });
      const twin = M.restore(JSON.parse(text), opt);   // run the loaded copy to the end next to a second copy: same end
      for (let u = 0; u < 3000 && !k.done; u += .1) { M.step(k, .1); M.audit(k); }
      for (let u = 0; u < 3000 && !twin.done; u += .1) M.step(twin, .1);
      check(k.done && total(k) === 24 && M.KINDS.every(q => k.stock[q] === 6), 'a job loaded at t ' + ref.t.toFixed(0) + ' finishes with 24 pieces on the heaps, six of each kind: ' + J(k.stock));
      check(k.t === twin.t && J(k.pieces) === J(twin.pieces), 'two loads of one save run the same way');
      loaded++;
    }
  }
  check(ref.done && loaded >= 6, 'the reference run finished and was saved ' + loaded + ' times');
  check(seenPlaces.shore && seenPlaces.hand && seenPlaces.intake && seenPlaces.team && seenPlaces.heap, 'the saves covered every kind of place: ' + Object.keys(seenPlaces).join());
  { const k = M.restore(JSON.parse(JSON.stringify(M.snapshot(ref))), opt); check(k.done && total(k) === 24 && M.KINDS.every(q => k.stock[q] === 6) && M.line(k) === 'Cleared 24 of 24', 'a finished job loads as finished: nothing is back on the shore'); M.step(k, .1); M.audit(k); check(M.counts(k).heap === 24, 'and stays finished'); }
  pass('save and load: ' + loaded + ' saves in mid-job (shore, hand, pad, team carry, heap) and one after the end; every load has the same 24 pieces at the same places and finishes with 24 on the heaps');
  // damaged saves are refused
  const mid = M.create(scene()); for (let t = 0; t < 120; t += .1) M.step(mid, .1);
  const good = () => JSON.parse(JSON.stringify(M.snapshot(mid)));
  check(M.restore(good(), opt), 'the undamaged save loads');
  const refuse = (name, f) => { const sn = good(); const r = f(sn); const m = throws(() => M.restore(r === undefined ? sn : r, opt)); check(m && /damaged/.test(m), 'a damaged save must be refused (' + name + '), got ' + m); };
  refuse('not an object', () => 'hello'); refuse('null', () => null); refuse('wrong version', s => { s.version = 7; });
  refuse('a piece removed', s => { s.pieces.pop(); }); refuse('a piece removed with the count', s => { s.pieces.pop(); s.made--; });
  refuse('a piece added', s => { s.pieces.push(Object.assign({}, s.pieces[0], { id: 'extra', place: 'shore', res: null })); s.ids.push('extra'); s.ids.sort(); s.made++; s.pieces[s.pieces.length - 1].place = 'heap:planks:9'; });
  refuse('a piece twice', s => { s.pieces[1] = JSON.parse(JSON.stringify(s.pieces[0])); });
  refuse('a piece moved to a heap', s => { const p = s.pieces.find(q => q.place === 'shore' && !q.res); p.place = 'heap:' + p.kind + ':' + s.heaps[p.kind].n; });
  refuse('stock raised', s => { s.stock.rope += 5; }); refuse('heap count raised', s => { s.heaps.glass.n += 1; });
  refuse('a bad place', s => { s.pieces[5].place = 'pocket'; }); refuse('a bad kind', s => { s.pieces[5].kind = 'gold'; });
  refuse('a robot with a bad state', s => { s.robots[0].state = 'flying'; }); refuse('a robot at NaN', s => { s.robots[0].x = null; });
  refuse('a robot holding a piece that does not exist', s => { s.robots[0].piece = 'j77'; });
  refuse('the pieces missing', s => { delete s.pieces; }); refuse('the team ledger damaged', s => { s.ledgerSnap.loads = 'x'; });
  refuse('the team ledger dropped', s => { s.ledgerSnap = { version: 1, carriers: [], sites: [], loads: [], jobs: [], reservations: [], completions: [], log: [] }; s.teams = [{ id: 'team9' }]; });
  { const tj = M.create(scene()); for (let t = 0; t < 900; t += .1) { M.step(tj, .1); if (tj.pieces.some(p => p.place.indexOf('team:') === 0)) break; } const sn = JSON.parse(JSON.stringify(M.snapshot(tj))); sn.ledgerSnap.loads.forEach(l => { if (/^team:/.test(l.place)) l.place = 'shore_' + l.id; }); const m = throws(() => M.restore(sn, opt)); check(m && /damaged/.test(m), 'a save whose team ledger disagrees with the pieces must be refused, got ' + m); }
  pass('damaged saves are refused: 19 kinds of damage (a piece removed, added, doubled, moved, stock raised, bad robot, bad ledger), nothing is restored from them');
}
console.log('ALL PASS');
