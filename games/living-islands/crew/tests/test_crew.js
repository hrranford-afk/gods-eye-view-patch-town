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
  return { apron: { x: 0, z: 0 }, junk, heaps, intake, robots, walkable: o.walkable, team: o.noTeam ? null : TEAM, external: !!o.external };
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

// THE separation rule, one number everywhere (model C.HARD, audit(), this test, the page test, CREW.md): two robots are never closer than this, except the two that hold one beam
const SEP_RULE = 1.3;
check(M.C.HARD === SEP_RULE, 'the model must use the one separation number ' + SEP_RULE);
// ---------------- a full run with every step checked ----------------
function fullRun(sc, opt) {
  opt = opt || {}; const j = M.create(sc), dt = opt.dt || .1, ev = { minSep: 1e9, steps: 0, moves: 0, pickDist: [], maxStep: 0, stockSeen: [], carriedMax: 0, teamSeen: false, reservedTwice: 0 };
  let prev = j.pieces.map(p => ({ id: p.id, x: p.x, z: p.z, place: p.place })), prevR = j.robots.map(r => ({ x: r.x, z: r.z })), prevLog = 0;
  for (let t = 0; t < (opt.maxT || 3000) && !j.done; t += dt) {
    M.step(j, dt); ev.steps++;
    try { M.audit(j); } catch (e) { check(false, 'step ' + ev.steps + ' (t ' + j.t.toFixed(1) + '): ' + e.message); }
    // stock equals the pieces on heaps, every step (the audit says so too; asserted here from the outside)
    const c = M.counts(j); for (const k of M.KINDS) check(j.stock[k] === c.byHeap[k], 'step ' + ev.steps + ': stock ' + k + ' ' + j.stock[k] + ' != on heap ' + c.byHeap[k]);
    check(M.progress(j).cleared === c.heap + c.used && M.progress(j).total === j.pieces.length, 'step ' + ev.steps + ': the progress line counts pieces that are on heaps (' + M.progress(j).cleared + ' vs ' + c.heap + ')');
    // a piece only moves in a carrier's hands; it is lifted only near the carrier
    j.pieces.forEach((p, i) => {
      const q = prev[i], pl = p.place.split(':')[0], ql = q.place.split(':')[0];
      if (pl === 'shore' || pl === 'intake' || pl === 'heap') if (ql === pl) check(Math.abs(p.x - q.x) < 1e-9 && Math.abs(p.z - q.z) < 1e-9, p.id + ' moved while lying at ' + p.place);
      if (ql === 'shore' && pl === 'hand') { const r = M.robotOf(j, p.place.slice(5)); const d = hyp(r.x - q.x, r.z - q.z); ev.pickDist.push(d); check(d <= 1.6, r.id + ' lifted ' + p.id + ' from ' + d.toFixed(2) + ' m away (reach is 1.6 m)'); }
      if (ql === 'shore' && pl === 'team') { const T = j.teams.find(t => t.piece === p.id); check(T && j.ledger.load(p.id).place === 'team:' + T.id, p.id + ' went to a team but the ledger did not lift it'); const rf = M.robotOf(j, T.front), rr = M.robotOf(j, T.rear); check(hyp(rf.x - T.spot.front.x, rf.z - T.spot.front.z) < .06 && hyp(rr.x - T.spot.rear.x, rr.z - T.spot.rear.z) < .06, p.id + ' lifted by a team that is not at the grips'); }
    });
    j.robots.forEach((r, i) => { const d = hyp(r.x - prevR[i].x, r.z - prevR[i].z), lim = r.v * dt * 1.01 + 1e-9 + (r.state === 'team' ? r.v * dt : 0); ev.maxStep = Math.max(ev.maxStep, d / dt / r.v); check(d <= lim + (r.team ? 0 : 0) , r.id + ' moved ' + d.toFixed(3) + ' m in ' + dt + ' s (limit ' + lim.toFixed(3) + '): a jump'); });
    for (let a = 0; a < j.robots.length; a++) for (let b = a + 1; b < j.robots.length; b++) { const A = j.robots[a], B = j.robots[b]; if (A.team && A.team === B.team && j.teams.find(T => T.id === A.team).phase !== 'walk') continue; const d = hyp(A.x - B.x, A.z - B.z); ev.minSep = Math.min(ev.minSep, d); check(d >= SEP_RULE - 1e-6, 'step ' + ev.steps + ': ' + A.id + ' and ' + B.id + ' are ' + d.toFixed(3) + ' m apart (the rule is ' + SEP_RULE + ' m)'); }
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
  check(ev.minSep >= SEP_RULE - 1e-6, 'two robots came within ' + ev.minSep.toFixed(2) + ' m of each other');
  pass('robots keep apart: closest approach ' + ev.minSep.toFixed(2) + ' m (the rule is ' + SEP_RULE + ' m, checked at every step of every run in this file)');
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
  const backs = {}; j.log.filter(e => e.type === 'back' || e.type === 'letgo').forEach(e => { backs[e.piece] = (backs[e.piece] || 0) + 1; });   // the power rule (4 December): a robot that can no longer carry its piece sets it down, logged, and the piece is offered again
  check(Object.keys(claimed).every(k => claimed[k] <= 2 + 2 * (backs[k] || 0)), 'a piece was claimed more often than twice, plus twice for each logged set-down (it is hauled and sorted again)');   // twice: hauler to intake, then sorter to heap
  const haulerClaims = claims.filter(e => e.robot !== 'r2'), hc = {}; haulerClaims.forEach(e => { hc[e.piece] = (hc[e.piece] || 0) + 1; });
  check(Object.keys(hc).every(k => hc[k] <= 1 + (backs[k] || 0)), 'no two haulers took the same piece (one more only after a logged set-down)');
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
  // FINDING 8: two robots = one hauler and one sorter. The sorter is the second pair of arms for the beams, so the job CAN finish.
  const sc2 = scene({ robots: 2 }); sc2.robots[1].role = 'sorter';
  const { j } = fullRun(sc2, { maxT: 4000 });
  check(j.done && M.counts(j).heap === 24, 'one hauler and one sorter must finish the whole job, beams too (did ' + M.counts(j).heap + ' of 24)');
  check(j.teams.filter(T => T.done && !T.aborted).length === 2 && j.teams.every(T => [T.front, T.rear].sort().join() === 'r0,r1'), 'the two beams were carried by the hauler and the sorter together');
  check(j.log.filter(e => e.type === 'set' && e.robot === 'r1' && /heap/.test(e.text)).length >= 20, 'the sorter still did the sorting');
  pass('one hauler + one sorter: the sorter helps carry the 2 beams when its pad is empty; 24 of 24 cleared in ' + j.t.toFixed(0) + ' s');
  // one robot alone cannot lift a beam: it is said in words, the beams stay, counted, nothing vanishes
  const { j: k } = fullRun(scene({ robots: 1 }), { maxT: 2500 }); const longs = k.pieces.filter(p => p.long);
  check(!k.done && longs.every(p => p.place === 'shore' && /two robots/.test(p.unreach || '')), 'one robot: the beams stay on the shore and the reason names two robots: ' + longs[0].unreach);
  check(M.counts(k).heap === 22 && M.progress(k).cannot === 2 && k.teams.length === 0, 'one robot clears the 22 short pieces; the 2 beams are counted as cannot move');
  check(M.notes(k).some(t => /long timbers stay on the shore/.test(t) && /two robots/.test(t)), 'the player is told in plain words: ' + M.notes(k).join(' '));
  const L = M.create(scene()).ledger; const e = L.explainLift('j01', { front: 'r0' });
  check(!e.ok && /needs 2 supports/.test(e.reason), 'the ledger explains why one robot cannot lift: ' + e.reason);
  pass('one robot alone: 22 cleared, the beams stay: "' + M.notes(k)[0] + '"');
}
{
  const { j } = fullRun(scene({ noTeam: true }), { maxT: 3000 });
  check(!j.done && j.pieces.filter(p => p.long).every(p => p.place === 'shore') && j.pieces.filter(p => !p.long).every(p => p.place.indexOf('heap:') === 0), 'without the ledger the long pieces stay put and every short piece is still cleared');
  pass('without team/ the long pieces stay on the shore (nothing vanishes), the 22 short pieces are cleared');
}
// ---------------- FINDING 2: robots walk ROUND ground they may not walk; every step is checked; a piece with no way stays on the shore ----------------
{
  // a band right across the beach between the yard and the junk, with one gap at the east end
  const band = (x, z) => z > 12 && z < 13.5 && x < 9;
  let inBand = 0, steps = 0, eastMost = -1e9;
  const { j } = fullRun(scene({ noLong: true, walkable: (x, z) => !band(x, z) }), { onStep: (j) => { for (const r of j.robots) { steps++; if (band(r.x, r.z)) inBand++; if (r.z > 11.5 && r.z < 14) eastMost = Math.max(eastMost, r.x); } } });
  check(inBand === 0, 'a robot stood on ground it may not walk: ' + inBand + ' robot-steps inside the band (of ' + steps + ')');
  check(j.done && M.counts(j).heap === 24, 'with a gap in the band the crew still clears all 24 (did ' + M.counts(j).heap + ')');
  check(eastMost >= 9, 'the robots went round by the gap (east-most crossing at x ' + eastMost.toFixed(1) + ')');
  pass('walking round: a band across the beach with one gap: 0 of ' + steps + ' robot-steps inside it, all 24 pieces cleared through the gap');
}
{
  // FOUND ON THE PAGE: a strip of bad ground thinner than one step (4 cm), in a ring round the place where the sorter stands at the rope heap. A step can land beyond it, so a robot gets in;
  // the old code then could not get out (its first step landed in the strip), set its piece back down and claimed the next one again five times a second, for ever.
  const sx = -2.5, sz = 10 - 1.15, strip = (x, z) => { const d = Math.hypot(x - sx, z - sz); return d > .05 && d < .09; };
  let inStrip = 0;
  const { j } = fullRun(scene({ noLong: true, walkable: (x, z) => !strip(x, z) }), { maxT: 3000, onStep: (j) => { for (const r of j.robots) if (strip(r.x, r.z)) inStrip++; } });
  const claims = {}; j.log.filter(e => e.type === 'claim').forEach(e => { claims[e.piece] = (claims[e.piece] || 0) + 1; }); const most = Math.max(...Object.keys(claims).map(k => claims[k]));
  check(inStrip === 0, 'a robot stood in the thin strip of bad ground: ' + inStrip + ' robot-steps');
  check(j.done && M.counts(j).heap === 24, 'with a thin strip of bad ground round a standing place the crew still clears all 24 (did ' + M.counts(j).heap + ', ' + j.log.filter(e => e.type === 'back').length + ' pieces set back)');
  check(most <= 4, 'no piece is claimed over and over (the most claims of one piece: ' + most + ')');
  pass('a strip of bad ground thinner than a step round a standing place: no robot stands in it, none is trapped behind it, all 24 cleared, no piece claimed more than ' + most + ' times');
}
{
  // the same band with NO gap: nothing beyond it can be reached. Every piece is refused with a reason, stays where it lies, and no robot ever stands in the band. Then the band opens (the tide goes out).
  let open = false; const band = (x, z) => !open && z > 12 && z < 13.5;
  const j = M.create(scene({ walkable: (x, z) => !band(x, z) })), at0 = J(j.pieces.map(p => [p.id, p.x, p.z]));
  let inBand = 0;
  for (let t = 0; t < 400; t += .1) { M.step(j, .1); M.audit(j); for (const r of j.robots) if (band(r.x, r.z)) inBand++; }
  const c = M.counts(j), pr = M.progress(j);
  check(inBand === 0, 'no way through: a robot stood in the band ' + inBand + ' times');
  check(c.shore === 24 && c.heap === 0 && J(j.pieces.map(p => [p.id, p.x, p.z])) === at0, 'no way through: every piece stays exactly where it lies');
  check(pr.cannot === 24 && c.cannot === 24, 'no way through: all 24 are counted as "cannot reach" (' + pr.cannot + ')');
  check(j.pieces.every(p => typeof p.unreach === 'string' && /way/.test(p.unreach) && p.res === null), 'every piece carries the reason in plain words: ' + j.pieces[3].unreach);
  check(j.log.filter(e => e.type === 'cannot').length >= 24 && /stays on the shore/.test(j.log.find(e => e.type === 'cannot').text), 'the log says so: ' + j.log.find(e => e.type === 'cannot').text);
  check(!j.done && j.refused === 0 && j.teams.length === 0, 'the job stays open, no team formed for a beam with no way, no ledger refusals (' + j.refused + ')');
  check(j.robots.every(r => !r.piece && (r.state === 'idle' || r.state === 'park')), 'the robots are free, none is stuck on a trip: ' + j.robots.map(r => r.state).join());
  open = true;
  for (let t = 0; t < 3000 && !j.done; t += .1) { M.step(j, .1); M.audit(j); }
  check(j.done && M.counts(j).heap === 24, 'when the way opens the pieces are tried again and the job finishes (' + M.counts(j).heap + ' of 24)');
  pass('no way: 24 pieces refused with "' + 'there is no dry, open way' + '...", all stay put, counted as cannot reach, 0 robot-steps in the band; when the way opens they are cleared');
}
{
  // a walled pen round some of the pieces: those stay, the rest are cleared (walking round the pen)
  const wall = (x, z) => { const inO = x > -12.6 && x < -4.4 && z > 13.4 && z < 19.6, inI = x > -11.6 && x < -5.4 && z > 14.4 && z < 18.6; return inO && !inI; };
  const sc = scene({ noLong: true, walkable: (x, z) => !wall(x, z) }), inside = sc.junk.filter(p => p.x > -11.6 && p.x < -5.4 && p.z > 14.4 && p.z < 18.6).map(p => p.id), onWall = sc.junk.filter(p => wall(p.x, p.z)).length;
  check(inside.length >= 2 && inside.length <= 12, 'the pen holds some pieces (' + inside.length + ', ' + onWall + ' lie on the wall itself)');
  const j = M.create(sc); let bad = 0;
  for (let t = 0; t < 2500; t += .1) { M.step(j, .1); M.audit(j); for (const r of j.robots) if (wall(r.x, r.z)) bad++; }
  const c = M.counts(j);
  check(bad === 0, 'a robot stepped onto the wall ' + bad + ' times');
  check(inside.every(id => { const p = M.pieceOf(j, id); return p.place === 'shore' && p.unreach; }), 'the pieces in the pen stay on the shore with a reason');
  check(c.heap === 24 - c.cannot && c.shore === c.cannot && c.cannot >= inside.length && c.cannot <= inside.length + onWall, 'every other piece is cleared: ' + c.heap + ' on heaps, ' + c.cannot + ' cannot be reached');
  check(M.line(j) === 'Cleared ' + c.heap + ' of 24. ' + c.cannot + ' out of reach.' && !j.done && j.finished, 'the line counts only what is on the heaps, says how many are out of reach, and the job is over but not called done: ' + M.line(j));
  pass('a pen: ' + c.cannot + ' pieces walled in stay on the shore with a reason, ' + c.heap + ' are cleared round it, 0 steps on the wall');
}
{
  // the way closes WHILE robots are out: a robot on its way to a piece lets it be; a robot carrying one sets it back down on the ground (logged), nothing is lost
  let shut = false; const band = (x, z) => shut && z > 12 && z < 13.5;
  const j = M.create(scene({ noLong: true, walkable: (x, z) => !band(x, z) })); let inBand = 0, backs = 0;
  const resv = {}, twice = []; const slots = () => { const seen = {}; for (const r of j.robots) if (r.slot && r.slot.heap !== undefined && r.piece) { const key = r.slot.heap + ':' + r.slot.n; if (seen[key]) twice.push(key + ' at ' + j.t.toFixed(1)); seen[key] = r.id; resv[r.piece] = r.slot.n; } };
  for (let t = 0; t < 900; t += .1) {
    if (!shut && j.robots.some(r => r.state === 'to_drop' && r.z > 15) && j.robots.every(r => r.z < 11.5 || r.z > 14)) shut = true;
    const was = j.robots.map(r => [r.x, r.z]);
    slots(); M.step(j, .1); M.audit(j); for (const r of j.robots) if (band(r.x, r.z)) inBand++;
    j.robots.forEach((r, i) => check(hyp(r.x - was[i][0], r.z - was[i][1]) <= r.v * .1 * 1.01 + 1e-9, r.id + ' jumped ' + hyp(r.x - was[i][0], r.z - was[i][1]).toFixed(2) + ' m when the way shut'));
  }
  check(shut, 'the way was shut while a robot carried a piece');
  backs = j.log.filter(e => e.type === 'back').length;
  check(inBand === 0, 'after the way shut a robot still walked into the band (' + inBand + ' steps)');
  check(backs >= 1 && /back down on the shore/.test(j.log.find(e => e.type === 'back').text), 'the robot with a piece and no way on sets it back down, and the log says so');
  const c = M.counts(j); check(c.shore + c.hand + c.intake + c.heap === 24 && c.hand === 0, 'all 24 pieces are still somewhere real, none is held for ever: ' + J(c));
  check(M.KINDS.every(k => j.heaps[k].pend === 0) && j.intake.every(s => !s.res), 'no heap slot or pad slot stays reserved by a robot that gave up');
  shut = false; for (let t = 0; t < 3000 && !j.done; t += .1) { slots(); M.step(j, .1); M.audit(j); }
  check(j.done, 'when the way opens again the job finishes');
  check(twice.length === 0, 'no two robots ever hold the same heap slot, set-backs or not: ' + twice.slice(0, 3).join('; '));
  const sets = j.log.filter(e => e.type === 'set' && e.slot !== undefined); check(sets.length >= 20 && sets.every(e => resv[e.piece] === e.slot), 'every piece went on exactly the heap slot that was reserved for it (' + sets.length + ' set-downs, ' + sets.filter(e => resv[e.piece] !== e.slot).length + ' on another slot)');
  check(M.KINDS.every(k => { const at = j.pieces.filter(p => p.place.indexOf('heap:' + k + ':') === 0).map(p => p.place); return new Set(at).size === at.length; }), 'no two pieces lie in one heap slot');
  pass('the way shuts mid-job: ' + backs + ' piece(s) set back down on the ground, reservations given up, 0 steps into the band, the job finishes when it opens');
}
{
  // route(): straight when clear, round an obstacle, null when there is none; every point of a route is legal ground
  const box = { x0: -20, x1: 20, z0: -20, z1: 20 }, wallJ = { t: 0, box, walkable: (x, z) => !(Math.abs(x) < .6 && z > -5 && z < 5) }, r1 = M.route(wallJ, -4, 0, 4, 0), r0 = M.route({ t: 0, box, walkable: () => true }, -4, 0, 4, 0);
  check(r0.length === 1 && r0[0][0] === 4, 'a clear way is one straight leg');
  check(r1 && r1.length >= 2, 'a wall in the way gives a route with a corner');
  let cur = [-4, 0], len = 0, legal = true; for (const p of r1) { const d = hyp(p[0] - cur[0], p[1] - cur[1]); for (let u = 0; u <= d; u += .05) if (!wallJ.walkable(cur[0] + (p[0] - cur[0]) * u / d, cur[1] + (p[1] - cur[1]) * u / d)) legal = false; len += d; cur = p; }
  check(legal && cur[0] === 4 && cur[1] === 0 && len > 12 && len < 16, 'the route goes round the end of the wall on legal ground (' + len.toFixed(1) + ' m)');
  check(M.route({ t: 0, box, walkable: (x, z) => !(Math.abs(x) < .6) }, -4, 0, 4, 0) === null, 'an endless wall: no route');
  check(M.route(wallJ, -4, 0, 0, 0) === null, 'a goal inside the wall: no route');
  pass('route(): straight when clear, ' + len.toFixed(1) + ' m round a 10 m wall on legal ground, null when there is no way');
  // FOUND ON THE PAGE: the first leg of a route (from where the robot stands to the first grid cell) was not tested, so a robot at the edge of an obstacle was sent into it, and its claim was cut at once.
  // 400 routes among random round obstacles: the FIRST and the LAST leg of every route is a straight legal line. (A leg between two grid cells may still clip a round edge: the walk tests every step and looks again.)
  { let seed = 7, badLeg = 0, midLeg = 0, routes = 0; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    for (let n = 0; n < 400; n++) { const discs = []; for (let q = 0; q < 14; q++) discs.push([rnd() * 30 - 15, rnd() * 30 - 15, .6 + rnd() * 1.6]);
      const w = (x, z) => discs.every(d => Math.hypot(x - d[0], z - d[1]) >= d[2]), Jr = { t: 0, box, walkable: w };
      const edge = () => { const d = discs[Math.floor(rnd() * discs.length)], a = rnd() * 6.283; return [d[0] + Math.sin(a) * (d[2] + .01), d[1] + Math.cos(a) * (d[2] + .01)]; };   // a point just outside an obstacle
      const a = edge(), b = edge(); if (!w(a[0], a[1]) || !w(b[0], b[1])) continue;
      const rt = M.route(Jr, a[0], a[1], b[0], b[1]); if (!rt) continue; routes++; let c = a; rt.forEach((q, qi) => { if (!M.clearWay(Jr, c[0], c[1], q[0], q[1])) { if (qi === 0 || qi === rt.length - 1) badLeg++; else midLeg++; } c = q; }); }
    check(routes > 100 && badLeg === 0, 'the first and the last leg of a route must be a straight legal line: ' + badLeg + ' bad legs in ' + routes + ' routes that start and end at the edge of an obstacle');
    pass('route(): ' + routes + ' routes from the edge of one obstacle to the edge of another: the first and the last leg are straight legal lines (' + midLeg + ' legs between grid cells clip an edge; the walk tests every step)'); }
}

// ---------------- FINDING 3: a blocked beam corridor does not freeze the job ----------------
{
  // blocked from the start: the beam's way is measured BEFORE a team forms; nobody lifts it; the rest of the job goes on
  const box = (x, z) => x > -8.5 && x < -5.5 && z > 12 && z < 14;
  const { j } = fullRun(scene({ walkable: (x, z) => !box(x, z) }), { maxT: 2500, onStep: (j) => { for (const r of j.robots) check(!box(r.x, r.z), r.id + ' walked into the blocked ground'); } });
  const longs = j.pieces.filter(p => p.long), c = M.counts(j);
  check(longs.every(p => p.place === 'shore' && /blocked|narrow/.test(p.unreach || '')), 'both beams stay on the shore with the reason: ' + longs.map(p => p.unreach).join(' / '));
  check(j.teams.length === 0 && j.refused === 0, 'no team forms for a beam whose way is blocked, and the ledger is not asked 59,000 times (' + j.teams.length + ' teams, ' + j.refused + ' refusals)');
  check(c.heap === 22 && c.cannot === 2, 'the 22 short pieces are cleared, the 2 beams are counted as cannot move yet: ' + J({ heap: c.heap, cannot: c.cannot }));
  check(j.robots.every(r => r.state !== 'team' && !r.team && !r.piece), 'no robot is left holding a beam: ' + j.robots.map(r => r.state).join());
  pass('blocked beam way from the start: "' + longs[0].unreach + '", 0 teams, 0 refusals, 22 of 24 cleared, the robots are free');
}
{
  // the way is blocked AFTER the lift: bounded refusals, then the real set-down (team.js abortJob with its safe-lowering witness), the robots are freed, the beam is tried again later
  let shut = false, T0 = null, at = null, lastLift = null; const box = (x, z) => shut && x > -9.5 && x < -4.5 && z > 12 && z < 14;
  const { j } = fullRun(scene({ walkable: (x, z) => !box(x, z) }), { maxT: 700, onStep: (j) => {
    if (!shut && !T0) { const T = j.teams.find(q => q.phase === 'carry' && q.s > 1 && q.s < 4 && q.piece === 'j01'); if (T && j.robots.every(r => !(r.z > 11 && r.z < 15))) { shut = true; T0 = T; } }
    if (T0 && T0.done && !at) at = { t: j.t, refused: j.refused };
    { const q = M.pieceOf(j, 'j01'); if (T0 && !at && lastLift !== null) check(q.lift >= lastLift - .1 / M.C.LOWER_T - 1e-6, 'the beam dropped ' + (lastLift - q.lift).toFixed(2) + ' of its height in one step (a drop, not a lowering)'); lastLift = q.lift; }
    for (const r of j.robots) check(!box(r.x, r.z), r.id + ' walked into the blocked ground');
  } });
  check(T0, 'the way was shut while a team carried j01');
  const p = M.pieceOf(j, 'j01'), L = j.ledger, job = L.job(T0.id);
  check(T0.done && T0.aborted && at, 'the team stops (it does not hold the beam for ever)');
  check(T0.refused >= 1 && T0.refused <= M.C.TEAM_REFUSE_MAX, 'the refusals are bounded: ' + T0.refused + ' (limit ' + M.C.TEAM_REFUSE_MAX + ')');
  check(j.log.some(e => e.type === 'refused' && /blocked or too narrow/.test(e.text)), 'the refusal says why in words');
  check(job.status === 'aborted' && L.log().some(e => e.type === 'abort' && e.job === T0.id && /^ground_j01/.test(e.to)), 'the team ledger records the abort with a set-down on a ground site: ' + job.status);
  check(p.place === 'shore' && p.site && L.load('j01').place === p.site && /^ground_/.test(p.site) && p.lift === 0, 'the beam lies on the ground, and the ledger and the model agree where: ' + p.site);
  check(p.z < 19.5 && p.z > 14 && Math.abs(p.x + 7) < .01, 'it lies where the team stood when it stopped, not at the start and not at the heap (z ' + p.z.toFixed(1) + ')');
  check(j.log.some(e => e.type === 'team_stop') && j.log.some(e => e.type === 'team_end' && /nothing is lost/.test(e.text)), 'the log says the team set it down and why');
  { const t0 = j.log.find(e => e.type === 'team_stop').t, t1 = j.log.find(e => e.type === 'team_end').t; check(t1 - t0 >= M.C.LOWER_T - .2, 'the set-down is a real lowering that takes time (' + (t1 - t0).toFixed(1) + ' s, not a drop)'); }
  check(/blocked|narrow/.test(p.unreach || '') || p.res, 'the beam is marked "cannot move yet" with the reason');
  check(M.KINDS.every(k => j.heaps[k].pend >= 0) && j.refused <= 2 * M.C.TEAM_REFUSE_MAX, 'total refusals stay small: ' + j.refused);
  TEAM.audit(L);
  // the haulers are free again and the short pieces go on; when the way opens the beam is lifted again from where it lies and the job finishes
  const before = M.counts(j).heap; shut = false;
  for (let t = 0; t < 3000 && !j.done; t += .1) { M.step(j, .1); M.audit(j); }
  check(j.done && M.counts(j).heap === 24 && M.pieceOf(j, 'j01').place.indexOf('heap:planks:') === 0, 'when the way opens the beam is carried from where it lies and all 24 are cleared (was ' + before + ')');
  check(j.teams.filter(T => T.piece === 'j01').length === 2 && L.load('j01').place === j.teams.filter(T => T.piece === 'j01')[1].dest, 'a second team job carried it, one custody record each');
  TEAM.audit(L);
  pass('beam way blocked after the lift: ' + T0.refused + ' refusals (bounded), set down on the ground through team.js abortJob, robots freed, carried again when the way opened: 24 of 24');
}
{
  // ---------------- NIGHT3-J4: a team whose way stays blocked is stopped, and its piece is on the ground ----------------
  let shut = false, T0 = null; const box = (x, z) => shut && x > -9.5 && x < -4.5 && z > 12 && z < 14;
  const j = M.create(scene({ walkable: (x, z) => !box(x, z) }));
  for (let t = 0; t < 700 && !T0; t += .1) { M.step(j, .1); M.audit(j);
    const T = j.teams.find(q => q.phase === 'carry' && q.s > 1 && q.s < 4 && q.piece === 'j01');
    if (T && j.robots.every(r => !(r.z > 11 && r.z < 15))) { shut = true; T0 = T; } }
  check(T0, 'NIGHT3-J4: the way was shut while a team carried j01');
  for (let t = 0; t < 400 && !T0.done; t += .1) { M.step(j, .1); M.audit(j); }
  const p = M.pieceOf(j, 'j01');
  check(T0.done && T0.aborted, 'NIGHT3-J4: a team whose way stays blocked is stopped, not left waiting for ever (phase ' + T0.phase + ', waited ' + (T0.waitedRoute || 0).toFixed(0) + ' s of ' + M.C.TEAM_WALK_MAX + ')');
  check(p.place === 'shore' && p.site && /^ground_/.test(p.site) && p.lift === 0, 'NIGHT3-J4: its piece is on the ground where the team stood: ' + p.place + ' ' + p.site);
  check(j.log.some(e => e.type === 'team_stop'), 'NIGHT3-J4: the log says the team stopped and why');
  pass('NIGHT3-J4: a blocked way stops the team (after ' + M.C.TEAM_WALK_MAX + ' s) and the piece lies on the ground (' + p.site + ')');
}
{
  // the plan and the carry use ONE measure: beamWay() is the corridor() of the team
  const w = (x, z) => !(x > -8.5 && x < -5.5 && z > 12 && z < 14);
  check(M.beamWay(w, { x: -7, z: 20 }, { x: -7, z: 10 }) === 0 && M.beamWay(() => true, { x: -7, z: 20 }, { x: -7, z: 10 }) === 3, 'beamWay measures the blocked way as 0 and the open way as 3');
  const j = M.create(scene()); let T = null; for (let t = 0; t < 600 && !T; t += .1) { M.step(j, .1); T = j.teams[0]; }
  check(T && M.corridor(j, T) === M.beamWay(j.walkable, T.c0, j.heaps.planks), 'the team corridor is the same number as beamWay for the same line');
  pass('one corridor measure for the plan and the carry (beamWay === corridor)');
}

// ---------------- the battery ----------------
{
  const { j } = fullRun(scene({ noLong: true, charge: [.9, .2, .9] }), { onStep: (j) => { for (const r of j.robots) check(r.charge >= 0 && r.charge <= 1, r.id + ' charge out of range'); } });
  check(j.done, 'the job finishes with a low battery on the way');
  check(j.log.some(e => e.type === 'recharge' && e.robot === 'r1'), 'the robot at 20 percent goes to charge before it takes a piece');
  check(j.log.some(e => e.type === 'ready' && e.robot === 'r1'), 'and comes back when it is charged');
  const first = j.log.find(e => e.robot === 'r1' && (e.type === 'claim' || e.type === 'recharge')); check(first.type === 'recharge', 'a robot under the low mark does not start a trip');
  // ONE RULE for every robot, with or without tools (owner, 4 December): no tool-only reserve. At 50 percent both take a piece.
  for (const tools of [false, true]) {
    const j2 = M.create(scene({ noLong: true, charge: [.5, .5, .5] })); j2.toolSets = tools; for (let t = 0; t < 5; t += .1) M.step(j2, .1);
    const f2 = j2.log.find(e => e.robot === 'r0' && (e.type === 'claim' || e.type === 'recharge' || e.type === 'sun'));
    check(f2 && f2.type === 'claim', 'a robot at 50 percent takes a piece, ' + (tools ? 'with' : 'without') + ' tools (one rule, no reserve for tools only): ' + (f2 && f2.type));
  }
  // a piece is started only with the charge to finish it: the walk and the work, by the model's own rates
  { const j3 = M.create(scene({ noLong: true, charge: [.31, .9, .9] })); j3.toolSets = true; for (let t = 0; t < 5; t += .1) M.step(j3, .1);
    const f3 = j3.log.find(e => e.robot === 'r0' && (e.type === 'claim' || e.type === 'recharge' || e.type === 'sun'));
    check(f3 && f3.type !== 'claim', 'a robot whose charge does not last the trip (31 percent, 45 s of tool work) does not start it: ' + (f3 && f3.type)); }
  // NEVER A DEAD END: a robot that is low and has no way home stops and charges in the sun where it stands, then carries on
  { const wall = (x, z) => !(z < -1 && z > -2.4);   // a strip of bad ground between the yard and the bays: nobody gets home
    const sc = scene({ noLong: true, n: 8, charge: [.5, .5, .5], walkable: wall }); sc.robots.forEach(r => { r.z = 1; r.x = r.bay.x; });
    const j4 = M.create(sc); j4.robots.forEach(r => { r.at = { via: [] }; }); let minC = 1, zero = 0, suns = 0, sunMove = 0; const last = {};
    for (let t = 0; t < 4000 && !j4.done; t += .1) { M.step(j4, .1); M.audit(j4); for (const r of j4.robots) { minC = Math.min(minC, r.charge); if (r.charge <= 0) zero++; if (r.state === 'sun') { suns++; if (last[r.id] && (last[r.id].s === 'sun') && (last[r.id].x !== r.x || last[r.id].z !== r.z)) sunMove++; } last[r.id] = { s: r.state, x: r.x, z: r.z }; } }
    check(j4.done, 'with no way home at all the job still finishes: ' + M.line(j4) + ' ' + j4.robots.map(r => r.state + ' ' + r.why).join('; '));
    check(j4.log.some(e => e.type === 'sun') && j4.log.some(e => e.type === 'ready' && /sun/.test(e.text)), 'a low robot stopped in the sun and carried on afterwards');
    check(!j4.log.some(e => e.type === 'recharge'), 'none set off for a bay it cannot reach');
    check(minC > 0 && zero === 0, 'no robot ever stood at 0 (lowest ' + minC.toFixed(3) + ')'); check(sunMove === 0, 'a robot charging in the sun does not move');
    pass('power: no way home = charge in the sun where it stands, then carry on; lowest charge in the run ' + (minC * 100).toFixed(0) + ' percent, ' + j4.log.filter(e => e.type === 'sun').length + ' sun stops'); }
  // no sun at night: it does not charge (and the model says so), and charges again by day
  { const j5 = M.create(scene({ noLong: true, n: 4, robots: 1, charge: [.2] })); j5.robots[0].bay = null; j5.daylight = false; for (let t = 0; t < 30; t += .1) M.step(j5, .1);
    check(j5.robots[0].state === 'sun' && Math.abs(j5.robots[0].charge - .2) < 1e-9, 'at night the panel gives nothing'); j5.daylight = true; for (let t = 0; t < 30; t += .1) M.step(j5, .1); check(j5.robots[0].charge > .3, 'by day it charges');
    j5.robots[0].panel = 0; const c0 = j5.robots[0].charge; j5.robots[0].state = 'sun'; M.step(j5, .1); check(j5.robots[0].charge === c0, 'a broken panel (the hook: panel 0) gives nothing'); }
  // a robot that can no longer carry its piece sets it down, logged, where it stands; the piece is offered again at once
  { const j6 = M.create(scene({ noLong: true, n: 4, noSorter: true, robots: 2, charge: [.9, .9] })); let held = null;
    for (let t = 0; t < 200 && !held; t += .1) { M.step(j6, .1); held = j6.robots.find(r => r.state === 'to_drop'); }
    check(!!held, 'a robot carries a piece'); const pid = held.piece; held.charge = M.C.CARRY_MIN - .01; M.step(j6, .1); M.audit(j6);
    const p = M.pieceOf(j6, pid), e = j6.log[j6.log.length - 1];
    check(p.place === 'shore' && Math.hypot(p.x - held.x, p.z - held.z) < 1e-9 && p.res === null && !p.unreach, 'the piece is on the ground where the robot stands, free, not marked unreachable');
    check(j6.log.some(q => q.type === 'back' && q.piece === pid && /its charge is low/.test(q.text)), 'the set-down is in the log with its reason');
    check(held.state === 'sun' || held.state === 'recharge' || held.state === 'idle', 'the robot then goes to charge: ' + held.state);
    for (let t = 0; t < 3000 && !j6.done; t += .1) { M.step(j6, .1); M.audit(j6); } check(j6.done && j6.log.filter(q => q.type === 'claim' && q.piece === pid).length >= 2, 'the piece is taken again and the job finishes'); }
  pass('battery: a robot at 20 percent goes to its bay, charges, and comes back; none goes below 0 or above 1');
}


// ---------------- one source of truth for a heap slot (g-grip-slot): the lowest slot no piece lies in and nothing has reserved ----------------
{
  const j = M.create(scene({ noSorter: true, noLong: true, robots: 3 })), pl = j.pieces.filter(p => p.kind === 'planks');
  check(M.freeHeapSlot(j, 'planks') === 0 && M.heapSlotTaken(j, 'planks').size === 0, 'a bare heap: slot 0 is free');
  pl[0].place = 'heap:planks:2'; j.robots[0].slot = { heap: 'planks', n: 0 }; j.teams.push({ done: false, slot: 3 }); j.robots[1].slot = { heap: 'rope', n: 1 }; j.robots[2].slot = { intake: 0 };
  check(J([...M.heapSlotTaken(j, 'planks')].sort()) === J([0, 2, 3]), 'taken = a piece lying there, a robot that reserved it, a team that reserved it; other heaps and intake slots do not count: ' + J([...M.heapSlotTaken(j, 'planks')]));
  { const jr = M.create(scene({ noSorter: true, noLong: true, robots: 3 })); jr.pieces.find(p => p.kind === 'planks').place = 'heap:planks:1'; jr.heaps.planks.n = 1; jr.heaps.planks.pend = 1; jr.robots[0].slot = { heap: 'planks', n: 2 }; const got = M.reserveHeapSlot(jr, 'planks', 'r1'); check(got === 0 && jr.heaps.planks.pend === 2, 'reserving takes the lowest slot nobody holds (0, with a piece in 1 and a robot on 2: a hole), not the count of pieces and reservations (2), and counts the reservation: ' + got); }
  check(M.freeHeapSlot(j, 'planks') === 1 && M.freeHeapSlot(j, 'rope') === 0 && M.freeHeapSlot(j, 'glass') === 0, 'the free slot is the lowest one nobody holds (1 on planks, with 3 taken above it)');
  j.teams[0].done = true; j.robots[0].slot = null; check(J([...M.heapSlotTaken(j, 'planks')]) === J([2]), 'a finished team and a robot that gave its reservation up hold nothing');
  // a robot that could not set its piece on a slot (the tool was refused again and again) puts it down at the heap's edge and the piece is offered again on ANOTHER slot
  const j2 = M.create(scene({ noSorter: true, noLong: true, robots: 3 })), q = j2.pieces.find(p => p.kind === 'rope'), r = j2.robots[0];
  check(M.edgeBack(j2, r.id, 'x') === false, 'edgeBack: nothing happens to a robot that is not setting a piece down, and without the page tool');
  j2.toolSets = true; q.place = 'hand:' + r.id; r.state = 'to_drop'; r.piece = q.id; r.slot = { heap: 'rope', n: 0 }; check(M.edgeBack(j2, r.id, 'x') === false && r.state === 'to_drop', 'edgeBack: a robot that is still carrying (not setting down) is left alone'); r.piece = null; r.slot = null; r.state = 'idle';
  q.place = 'hand:' + r.id; q.res = r.id; r.piece = q.id; r.state = 'drop'; r.slot = { heap: 'rope', n: 0 }; j2.heaps.rope.pend = 1;
  check(M.edgeBack(j2, r.id, 'the place would not take it') === true && r.state === 'back' && q.place === 'hand:' + r.id, 'edgeBack: the robot goes to state back with the piece still in its hand (the tool sets it down)');
  check(M.setDown(j2, r.id, r.x, r.z, 0) && q.place === 'shore' && r.slot === null && j2.heaps.rope.pend === 0 && j2.heaps.rope.n === 0, 'edgeBack: the tool set it on the ground: the piece is on the shore, counted once, the reservation is given up');
  check(M.freeHeapSlot(j2, 'rope') === 1 && J(j2.heaps.rope.bad) === J([0]), 'edgeBack: the slot that could not be used is not offered again: the next piece takes slot 1 (bad ' + J(j2.heaps.rope.bad) + ')');
  M.audit(j2); M.backDone(j2, r.id);
  pass('heap slots: one function says which slot is free (pieces lying there, robots and teams that reserved it); a given-up reservation frees it');
}
// ---------------- a heap takes its pieces in slot order ----------------
{
  const sc = scene({ noSorter: true, noLong: true, robots: 3 }); sc.junk = [sc.junk[0], sc.junk[4], sc.junk[8]].map((p, i) => Object.assign({}, p, { kind: 'planks', x: -11 + i * 1, z: [30, 14, 22][i] }));
  sc.junk[0].id = 'a1'; sc.junk[1].id = 'a2'; sc.junk[2].id = 'a3';
  const { j } = fullRun(sc, { free: true });
  check(j.done, 'three planks at three distances, three haulers, one heap: all are set (no deadlock at the heap)');
  const order = j.log.filter(e => e.type === 'set').map(e => e.slot); check(J(order.slice().sort()) === J([0, 1, 2]) && j.pieces.every(p => p.place === 'heap:planks:' + order[j.log.filter(e => e.type === 'set').findIndex(e => e.piece === p.id)]), 'the planks went on slots 0, 1, 2, each on the slot it was given, each used once: ' + J(order));
  const claimed = {}; j.log.filter(e => e.type === 'claim').forEach(e => { const m = /reserves planks heap slot (\d+)/.exec(e.text); if (m) claimed[e.piece] = +m[1]; });
  check(j.log.filter(e => e.type === 'set').every(e => claimed[e.piece] === e.slot) && Object.keys(claimed).length === 3, 'each plank was set on the very slot named when its robot took it: ' + J(claimed) + ' vs ' + J(order));
  { const jq = M.create(scene({ noSorter: true, noLong: true, robots: 3 })); jq.toolSets = true; const rq = jq.robots[0], q = jq.pieces.find(p => p.kind === 'rope'); q.place = 'hand:' + rq.id; q.res = rq.id; rq.state = 'drop'; rq.piece = q.id; rq.slot = { heap: 'rope', n: 2 }; jq.heaps.rope.pend = 1; rq.timer = 1;
    check(M.released(jq, rq.id) === true && q.place === 'heap:rope:2', 'a piece is set on the slot its robot reserved (2), not on the heap\'s count (0): ' + q.place); }
  pass('heap order: three haulers, one heap: each piece goes to the slot it reserved (0, 1, 2, each once); nobody waits on a robot that waits on them');
}
// ---------------- two sorters never take one piece ----------------
{
  const { j } = fullRun(scene({ robots: 4, noLong: true }), { maxT: 3000 });
  check(j.done, 'four robots (two haulers, two sorters) clear the shore');
  const by = {}; j.log.filter(e => e.type === 'claim' && (e.robot === 'r2' || e.robot === 'r3')).forEach(e => { by[e.piece] = (by[e.piece] || 0) + 1; });
  const bk = {}; j.log.filter(e => e.type === 'back' || e.type === 'letgo').forEach(e => { bk[e.piece] = (bk[e.piece] || 0) + 1; });   // a logged set-down (the power rule) offers the piece again
  check(Object.keys(by).every(k => by[k] <= 1 + (bk[k] || 0)), 'no piece was claimed by two sorters (one more only after a logged set-down)');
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
// ---------------- idle robots: no walk home in the middle of the job; home when there is nothing left ----------------
{
  const j = M.create(scene()); let parksEarly = 0, parks = 0, asides = 0; const was = {};
  for (let t = 0; t < 2400 && !j.done; t += .1) {
    M.step(j, .1); M.audit(j);
    for (const r of j.robots) { if (r.state === 'park' && was[r.id] !== 'park') { parks++; if (!j.pieces.every(p => p.place.indexOf('heap:') === 0 || (p.place === 'shore' && p.unreach))) parksEarly++; } if (r.state === 'aside' && was[r.id] !== 'aside') asides++; was[r.id] = r.state; }
  }
  check(j.done, 'finishes');
  check(parksEarly === 0, 'a robot walked home ' + parksEarly + ' times while there was still work on the shore (no walk home after four idle seconds mid-job)');
  check(asides >= 1, 'an idle robot standing at a standing place steps aside instead of walking home (' + asides + ' times)');
  for (let t = 0; t < 120; t += .1) { M.step(j, .1); M.audit(j); }
  check(j.robots.every(r => r.at && r.at.bay && r.state === 'idle' && hyp(r.x - r.bay.x, r.z - r.bay.z) < .01), 'when the shore is clear every robot walks home and parks at its own bay: ' + j.robots.map(r => r.state + (r.at.bay ? '@bay' : '')).join());
  pass('idle robots: 0 walks home mid-job, ' + asides + ' steps aside from a standing place, all three parked at their bays after the end');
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
  { // the heap stacks and the counted mark, on a live job with pieces on heaps (found missing by the mutant run: nothing else reaches these two checks)
    const mkMid = (f) => { const k = M.create(scene({ noLong: true })); for (let t = 0; t < 150; t += .1) M.step(k, .1); M.audit(k); f(k); return throws(() => M.audit(k)); };
    const heapK = k => M.KINDS.find(q => k.heaps[q].stack.some(e => e !== 0));
    check(mkMid(k => { const st = k.heaps[heapK(k)].stack; st.splice(st.findIndex(e => e !== 0), 1); }), 'audit must catch a heap stack that forgets a piece lying on its heap');
    check(mkMid(k => { const st = k.heaps[heapK(k)].stack; const i = st.findIndex(e => e !== 0); st.push(st[i]); }), 'audit must catch a heap stack that names one piece twice');
    check(mkMid(k => { const sh = k.pieces.find(p => p.place === 'shore'); k.heaps[sh.kind].stack.push(sh.id); }), 'audit must catch a heap stack that holds a piece that is not on that heap');
    check(mkMid(k => { const st = k.heaps[heapK(k)].stack, i = st.findIndex(e => e !== 0); st[i] = 5; }), 'audit must catch a heap stack entry that is neither 0 nor a piece id');
    check(mkMid(k => { k.pieces.find(p => p.place === 'shore').credited = true; }), 'audit must catch a piece counted in the stock that lies on the shore');
    check(mkMid(k => { const p = k.pieces.find(q => q.place.indexOf('heap:') === 0); p.place = 'used'; }), 'audit must catch a piece used for a build that was never counted');
    pass('audit: heap stacks (forgotten, doubled, foreign, bad entry) and a counted piece off its heap are caught');
  }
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
  refuse('a piece counted in the stock that lies on the shore', s => { const p = s.pieces.find(q => q.place === 'shore' && !q.res); p.credited = true; });
  refuse('the pieces missing', s => { delete s.pieces; }); refuse('the team ledger damaged', s => { s.ledgerSnap.loads = 'x'; });
  refuse('the team ledger dropped', s => { s.ledgerSnap = { version: 1, carriers: [], sites: [], loads: [], jobs: [], reservations: [], completions: [], log: [] }; s.teams = [{ id: 'team9' }]; });
  { const tj = M.create(scene()); for (let t = 0; t < 900; t += .1) { M.step(tj, .1); if (tj.pieces.some(p => p.place.indexOf('team:') === 0)) break; } const sn = JSON.parse(JSON.stringify(M.snapshot(tj))); sn.ledgerSnap.loads.forEach(l => { if (/^team:/.test(l.place)) l.place = 'shore_' + l.id; }); const m = throws(() => M.restore(sn, opt)); check(m && /damaged/.test(m), 'a save whose team ledger disagrees with the pieces must be refused, got ' + m); }
  pass('damaged saves are refused: 19 kinds of damage (a piece removed, added, doubled, moved, stock raised, bad robot, bad ledger), nothing is restored from them');
}
// ---------------- the mode the GAME runs: external (the camp charges a parked robot and the page hands it back with rejoin) ----------------
// what crew.js does round the model: a robot parked at its bay to charge or shelter is the camp's; it charges there and is handed back
function extStep(j, dt, o) {
  o = o || {};
  for (const r of j.robots) {
    if ((r.state === 'recharge' || r.state === 'home') && r.parked) { r.charge = Math.min(1, r.charge + .02 * dt); if (!o.noRejoin && (r.state === 'home' ? r.charge >= M.C.JOIN : r.charge >= .8) && !j.paused) M.rejoin(j, r.id, r.bay.x, r.bay.z, 0, r.charge); }
    else if (r.state === 'sun') r.charge = Math.min(1, r.charge + M.MV.sunRate(1, !o.night) * dt);   // the page charges a robot that stands in the sun (camp_start.js tsun), as it charges one in its bay
    else if (o.drain && o.drain(r)) r.charge = Math.max(0, r.charge - o.drain(r) * dt);
  }
  M.step(j, dt); M.audit(j);
}
{
  const j = M.create(scene({ external: true, charge: [.9, .35, .9] }));
  check(j.external && j.robots[1].state === 'recharge' && j.robots[1].parked && /charging first/.test(j.robots[1].why), 'external: a robot under half charge charges at its bay before it joins');
  let handed = 0, minC = 1; const st = {};
  for (let t = 0; t < 4000 && !j.done; t += .1) { extStep(j, .1); for (const r of j.robots) { minC = Math.min(minC, r.charge); if (st[r.id] === 'recharge' && r.state === 'idle') handed++; st[r.id] = r.state; } }
  check(j.done && M.counts(j).heap === 24, 'external mode: the job finishes (' + M.counts(j).heap + ' of 24)');
  check(handed >= 1 && j.log.some(e => e.type === 'ready' && e.robot === 'r1'), 'external mode: a charged robot is handed back with rejoin() and works again (' + handed + ' hand-backs)');
  check(j.teams.filter(T => T.done && !T.aborted).length === 2 && minC > .1, 'external mode: both beams carried, no battery ran flat (lowest ' + minC.toFixed(2) + ')');
  check(M.rejoin(j, 'r0', 0, 0, 0, 1) === false, 'rejoin() refuses a robot that is not at home charging or sheltering');
  pass('external mode (the game\'s mode): starts with one robot charging first, ' + handed + ' hand-backs through rejoin(), 24 of 24, lowest battery ' + minC.toFixed(2));
}

// ---------------- FINDING 4: the shelter rule (rain, night) is in the model ----------------
{
  // sheltering from the start: nothing is taken, nothing moves
  const j = M.create(scene()); M.setPaused(j, true, 'rain'); const at0 = J(j.pieces);
  for (let t = 0; t < 300; t += .1) { M.step(j, .1); M.audit(j); }
  check(j.log.filter(e => e.type === 'claim' || e.type === 'team').length === 0 && M.counts(j).shore === 24, 'in the rain no robot takes a piece (' + j.log.filter(e => e.type === 'claim').length + ' claims)');
  check(J(j.pieces) === at0, 'in the rain no piece moves');
  check(j.robots.every(r => r.state === 'home' && r.parked && hyp(r.x - r.bay.x, r.z - r.bay.z) < .01 && /sheltering from the rain/.test(r.why)), 'the robots stay at their bays, and say why: ' + j.robots[0].why);
  check(M.notes(j).some(t => /sheltering from the rain/.test(t)), 'the player is told: ' + M.notes(j)[0]);
  M.setPaused(j, false);
  for (let t = 0; t < 3000 && !j.done; t += .1) { M.step(j, .1); M.audit(j); }
  check(j.done, 'when the rain stops the job runs and finishes');
  pass('shelter from the start: 0 claims in 300 s of rain, robots at their bays ("sheltering from the rain"), the job runs when it clears');
}
for (const ext of [false, true]) {
  // the rain starts in the middle: what is in a hand is finished (set down where it was going), what was only claimed is let be, a beam not lifted is let be, a lifted beam is carried to the heap; then all go home
  for (const tPause of [20, 45, 140, 401]) {
    const j = M.create(scene({ external: ext })), stp = (dt) => ext ? extStep(j, dt) : (M.step(j, dt), M.audit(j));
    while (j.t < tPause) stp(.1);
    const held = j.pieces.filter(p => /^(hand|team):/.test(p.place)).map(p => p.id), claimed = j.pieces.filter(p => p.res && !/^(hand|team):/.test(p.place) && !j.robots.some(r => r.piece === p.id && r.state === 'pick')).map(p => p.id), claimedAt = J(claimed.map(id => { const p = M.pieceOf(j, id); return [id, p.place, p.x, p.z]; })), heap0 = M.counts(j).heap, n0 = j.log.length;
    M.setPaused(j, true, 'night');
    let tHome = null; for (let t = 0; t < 400; t += .1) { stp(.1); if (tHome === null && j.robots.every(r => (r.state === 'home' || r.state === 'recharge') && r.parked)) tHome = j.t - tPause; }
    const after = j.log.filter(e => e.n > n0 || j.log.indexOf(e) >= n0);
    check(tHome !== null, (ext ? 'external, ' : '') + 'pause at ' + tPause + ': every robot gets home and parks (' + j.robots.map(r => r.state + ':' + r.parked).join() + ')');
    check(j.log.slice(n0).filter(e => e.type === 'claim' || e.type === 'team').length === 0, 'pause at ' + tPause + ': no new piece is taken after the shelter starts');
    check(J(claimed.map(id => { const p = M.pieceOf(j, id); return [id, p.place, p.x, p.z]; })) === claimedAt, 'pause at ' + tPause + ': a piece that was only claimed (not yet lifted) is let be where it lies');
    check(j.robots.every(r => hyp(r.x - r.bay.x, r.z - r.bay.z) < .01), 'pause at ' + tPause + ': "home" is its own bay, for every robot');
    check(held.every(id => /^(intake|heap):/.test(M.pieceOf(j, id).place)), 'pause at ' + tPause + ': every piece that was in a hand or a team is set down where it was going: ' + held.map(id => id + ' ' + M.pieceOf(j, id).place).join());
    check(j.pieces.every(p => !/^(hand|team):/.test(p.place) && p.res === null), 'pause at ' + tPause + ': nothing is left in a hand and nothing stays reserved');
    check(M.KINDS.every(k => j.heaps[k].pend === 0) && j.intake.every(s => !s.res) && j.teams.every(T => T.done), 'pause at ' + tPause + ': no slot stays reserved, no team is left open');
    const c = M.counts(j); check(c.shore + c.intake + c.heap === 24 && c.heap >= heap0, 'pause at ' + tPause + ': all 24 pieces are on the shore, the pad or a heap');
    const frozen = J(j.pieces); for (let t = 0; t < 60; t += .1) stp(.1); check(J(j.pieces) === frozen, 'pause at ' + tPause + ': nothing moves while the crew shelters');
    if (tPause === 20) check(j.teams.length === 1 && j.teams[0].aborted && M.pieceOf(j, j.teams[0].piece).place === 'shore' && j.log.some(e => e.type === 'team_end' && /sheltering/.test(e.text)), 'pause at 20: the team was walking to the beam: it lets the beam be (never lifted), and says why');
    if (tPause === 45) check(held.length === 1 && M.pieceOf(j, held[0]).long && M.pieceOf(j, held[0]).place.indexOf('heap:planks:') === 0 && !j.teams[0].aborted, 'pause at 45: the team held the beam in the air: it carries it to the heap first');
    if (tPause === 140) check(held.length === 3, 'pause at 140: three pieces were in hands (' + held.length + ')');
    if (ext) check(M.rejoin(j, 'r0', j.robots[0].bay.x, j.robots[0].bay.z, 0, .9) === false, 'external: the page cannot put a robot back to work while the crew shelters');
    M.setPaused(j, false);
    for (let t = 0; t < 4000 && !j.done; t += .1) stp(.1);
    check(j.done && M.counts(j).heap === 24, (ext ? 'external, ' : '') + 'pause at ' + tPause + ': after the shelter the job finishes (' + M.counts(j).heap + ' of 24)');
    if (tPause === 401 && !ext) pass('shelter in mid-job (4 moments): held pieces are finished (' + held.length + ' at t 401), claimed ones let be (' + claimed.length + '), all robots home in ' + tHome.toFixed(0) + ' s, nothing moves in the shelter, the job finishes after');
  }
}
pass('shelter in external mode (the game\'s mode): the same four moments, rejoin() refused while sheltering, the job finishes after');

// ---------------- FINDING 7: the battery of a team (before it forms, and while it works) ----------------
{
  // while it works: the batteries fall fast (as in the game, where the camp owns the drain). The team stops SAFELY, the robots charge, nobody stands at 0.00 for ever.
  for (const rate of [.002, .006]) {
    const j = M.create(scene({ external: true, charge: [.55, .55, .9] })); let stuckAtZero = 0, stops = 0, lowest = 1, lifted = false;
    for (let t = 0; t < 6000 && !j.done; t += .1) { extStep(j, .1, { drain: r => r.state === 'team' ? rate : 0 }); for (const r of j.robots) { if (r.state === 'team') lowest = Math.min(lowest, r.charge); if (r.state === 'team' && r.charge <= .1) stuckAtZero++; } }
    stops = j.log.filter(e => e.type === 'team_end' && /battery/.test(e.text)).length; lifted = j.log.some(e => e.type === 'team_stop' && /battery/.test(e.text));
    check(stuckAtZero === 0 && lowest >= M.C.TEAM_LOW - .02, 'drain ' + rate + ': no robot stands in a team with a flat battery (lowest in a team ' + lowest.toFixed(2) + ', ' + stuckAtZero + ' steps under 10 percent)');
    check(stops >= 1, 'drain ' + rate + ': the team stopped for the battery at least once (' + stops + ')');
    check(j.refused <= 2 * M.C.TEAM_REFUSE_MAX, 'drain ' + rate + ': the ledger was not asked thousands of times (' + j.refused + ' refusals)');
    check(j.log.some(e => e.type === 'recharge'), 'drain ' + rate + ': the low robots go to charge');
    check(M.counts(j).heap >= 22 && j.pieces.every(p => !/^team:/.test(p.place) || !j.done), 'drain ' + rate + ': the short pieces are cleared and no beam is left in the air (' + M.counts(j).heap + ' of 24)');
    TEAM.audit(j.ledger);
    if (rate === .006) pass('team battery while working: at two drain rates the team stops safely for a low battery (' + stops + ' times, a lifted beam set down: ' + lifted + '), lowest ' + lowest.toFixed(2) + ', ' + j.refused + ' refusals, robots go to charge');
  }
  // before it forms: two haulers at half charge and beams far away: they charge first; no team is ever formed that cannot finish on its batteries
  const sc = scene({ charge: [.52, .52, .9] }); sc.junk.forEach(p => { if (p.long) p.z += 16; });
  const j = M.create(sc); const formed = []; let n0 = 0;
  for (let t = 0; t < 5000 && !j.done; t += .1) { M.step(j, .1); M.audit(j); for (; n0 < j.teams.length; n0++) { const T = j.teams[n0], p = M.pieceOf(j, T.piece); formed.push([T.front, T.rear].map(id => { const r = M.robotOf(j, id); return r.charge - M.teamNeed(j, r, p); })); } }
  check(j.done && formed.length === 2, 'far beams, half-charged haulers: the job still finishes with 2 team jobs (' + formed.length + ')');
  check(formed.every(f => f.every(m => m >= M.C.TEAM_LOW)), 'every team was formed with enough battery for its whole carry: margins ' + J(formed.map(f => f.map(m => +m.toFixed(2)))));
  check(j.log.filter(e => e.type === 'team_end').length === 0, 'so no team had to stop');
  const firstTeam = j.log.find(e => e.type === 'team'), firstCharge = j.log.find(e => e.type === 'recharge');
  check(firstCharge && firstCharge.t < firstTeam.t, 'the haulers charged before the first beam (charge at ' + firstCharge.t + ' s, team at ' + firstTeam.t + ' s)');
  pass('team battery before forming: half-charged haulers charge first; both teams formed with margin ' + J(formed.map(f => f.map(m => +m.toFixed(2)))) + ' over what the carry needs; no team stopped');
}

// ---------------- FINDING 9: start with the robots that are free now; the others join when they are free ----------------
{
  const sc = scene(), late = sc.robots.splice(1, 2);
  const j = M.create(sc); let directSets = 0;
  check(j.robots.length === 1, 'the job starts with the one robot that is free');
  while (j.t < 150) { M.step(j, .1); M.audit(j); }
  directSets = j.log.filter(e => e.type === 'set' && /heap/.test(e.text)).length;
  check(directSets >= 1 && j.teams.length === 0, 'one robot alone works at once: it carries straight to the heaps (' + directSets + ' set), no beam yet');
  M.addRobot(j, late[0]); check(throws(() => M.addRobot(j, late[0])), 'a robot cannot join twice');
  while (j.t < 300) { M.step(j, .1); M.audit(j); }
  M.addRobot(j, late[1]);
  for (let t = 0; t < 4000 && !j.done; t += .1) { M.step(j, .1); M.audit(j); }
  check(j.done && M.counts(j).heap === 24, 'with the late robots the job finishes (' + M.counts(j).heap + ' of 24)');
  check(j.log.filter(e => e.type === 'join').length === 2 && j.teams.filter(T => !T.aborted).length === 2, 'two joined later (logged), and the beams waited for the second hauler');
  check(j.log.some(e => e.type === 'set' && e.robot === 'r2'), 'the late sorter sorted');
  // a robot called away to another job finishes what it holds, goes home, and stays out
  const k = M.create(scene({ noLong: true })); while (!(k.robots[0].state === 'to_drop')) M.step(k, .1);
  const held = k.robots[0].piece; M.leave(k, 'r0'); let n = 0; while (!(k.robots[0].state === 'home' && k.robots[0].parked) && n++ < 3000) { M.step(k, .1); M.audit(k); }
  check(k.robots[0].state === 'home' && k.robots[0].parked && /^(intake|heap)/.test(M.pieceOf(k, held).place), 'a robot called away sets its piece down where it was going, then goes home');
  const trips = k.robots[0].trips; for (let t = 0; t < 3000 && !k.done; t += .1) { M.step(k, .1); M.audit(k); }
  check(k.done && k.robots[0].trips === trips && M.rejoin(k, 'r0', 0, 0, 0, 1) === false, 'it takes no more pieces, and the others finish the job');
  pass('late joiners: starts with 1 free robot (' + directSets + ' pieces set before help came), 2 join later, 24 of 24; a robot called away finishes its piece and leaves');
}
// ================= the heaps and the GAME's stock (FINDINGS 1, 5, 6): one stack per heap, a piece is counted once by id, a spent piece leaves by id, the cap loses nothing =================
// a stand-in for the game: its stock numbers, its cap, and what a save of it holds
function mkGame(st, cap) { const g = { s: Object.assign({ planks: 0, rope: 0, glass: 0, metal: 0 }, st || {}), cap: cap || 60, added: 0, stock: k => g.s[k], add: k => { if (g.s[k] >= g.cap) return false; g.s[k]++; g.added++; return true; } }; return g; }
const sumStock = g => M.KINDS.reduce((n, k) => n + g.s[k], 0);
// the rule at every step: on each heap, the game's own units + the crew pieces counted there === the game's stock of that kind; and every piece is somewhere, once
function bookOk(j, g, tag) {
  for (const k of M.KINDS) { const v = M.heapView(j, k); check(v.x.length + v.n === g.s[k], tag + ': the ' + k + ' heap shows ' + v.x.length + ' game units + ' + v.n + ' counted crew pieces but the stock is ' + g.s[k]);
    const slots = v.x.concat(Object.keys(v.at).map(id => v.at[id])).sort((a, b) => a - b); slots.forEach((q, i) => check(q === i, tag + ': the ' + k + ' heap slots are not 0..n-1, each used once (' + slots.join() + ')')); }
  const c = M.counts(j); check(c.shore + c.hand + c.team + c.intake + c.heap + c.used === 24, tag + ': the 24 pieces are not all somewhere: ' + J(c));
}
{
  // FINDING 1, with the game's stock: save the game and the crew together, reload, carry on, several times. The stock ends at start + 24, never more.
  const base = { planks: 3, rope: 0, glass: 5, metal: 1 }, opt = { team: TEAM, external: false };
  let g = mkGame(base), j = M.create(scene()), reloads = 0; M.reconcile(j, g);
  const marks = [30, 90, 150, 260, 420, 700]; let mi = 0, peak = 0;
  for (let n = 0; n < 60000 && !(j.done && mi >= marks.length); n++) {
    M.step(j, .1); M.reconcile(j, g); M.audit(j); bookOk(j, g, 't ' + j.t.toFixed(0)); peak = Math.max(peak, sumStock(g));
    if (mi < marks.length && j.t >= marks[mi]) {   // the page is closed and opened again: both saves were written in the same breath
      mi++; const gameSave = JSON.stringify(g.s), crewSave = JSON.stringify(M.snapshot(j)), before = { stock: sumStock(g), counts: J(M.counts(j)), cred: J(M.credited(j)) };
      g = mkGame(JSON.parse(gameSave)); j = M.restore(JSON.parse(crewSave), opt); M.reconcile(j, g); reloads++;
      check(sumStock(g) === before.stock && J(M.counts(j)) === before.counts && J(M.credited(j)) === before.cred, 'reload ' + reloads + ': the stock, the pieces and what was counted are unchanged (stock ' + before.stock + ' -> ' + sumStock(g) + ')');
      check(g.added === 0, 'reload ' + reloads + ': nothing is counted into the stock a second time by the reload itself');
    }
  }
  check(j.done && reloads === 6, 'the job finishes after 6 reloads (' + reloads + ')');
  check(M.KINDS.every(k => g.s[k] === base[k] + 6) && peak === 9 + 24, 'after 6 reloads the stock is the start value + 6 of each kind, 24 in all, and was never higher: ' + J(g.s) + ' (peak ' + peak + ')');
  // and after the end: reload three times more, nothing changes (the bug was +24 per reload)
  for (let q = 0; q < 3; q++) { const gs = JSON.stringify(g.s), cs = JSON.stringify(M.snapshot(j)); g = mkGame(JSON.parse(gs)); j = M.restore(JSON.parse(cs), opt); for (let t = 0; t < 30; t += .1) { M.step(j, .1); M.reconcile(j, g); M.audit(j); } }
  check(sumStock(g) === 33 && M.counts(j).heap === 24 && M.counts(j).shore === 0 && g.added === 0, 'three reloads after the end: stock still 33, 24 pieces on the heaps, none back on the shore, nothing counted again');
  pass('reload with the game\'s stock: 6 reloads in mid-job and 3 after the end; stock 9 -> 33 (+24 exactly, peak 33), every piece counted once by id');
}
{
  // FINDING 5: a build takes stock. The top thing of that heap leaves, by id; no other piece changes slot; nothing is in a build AND on the heap.
  const g = mkGame({ planks: 3 }), j = M.create(scene({ noLong: true })); M.reconcile(j, g);
  check(J(M.heapView(j, 'planks').x) === '[0,1,2]', 'the 3 planks the game already had lie in slots 0, 1, 2');
  while (M.counts(j).byHeap.planks < 3) { M.step(j, .1); M.reconcile(j, g); M.audit(j); bookOk(j, g, 'fill'); }
  const v0 = M.heapView(j, 'planks'), top = Object.keys(v0.at).find(id => v0.at[id] === 5), lower = Object.keys(v0.at).filter(id => id !== top);
  check(g.s.planks === 6 && v0.size === 6 && top && J(lower.map(id => v0.at[id]).sort()) === '[3,4]', 'three crew planks lie in slots 3, 4, 5 above the game\'s three; the stock is 6');
  g.s.planks--;                                             // a build takes one plank from the heap
  M.reconcile(j, g); M.audit(j); bookOk(j, g, 'after a build took a plank');
  const v1 = M.heapView(j, 'planks');
  check(M.pieceOf(j, top).place === 'used' && v1.at[top] === undefined, 'the top plank (' + top + ') left the heap: it is marked used, by id, and is no longer drawn there');
  check(lower.every(id => v1.at[id] === v0.at[id]) && J(v1.x) === J(v0.x), 'no other piece changed its slot');
  check(v1.size === 5 && g.s.planks === 5 && j.log.some(e => e.type === 'used' && e.piece === top), 'the heap holds 5 things for a stock of 5, and the log names the piece that was used');
  g.s.planks += 2;                                          // a delivery from elsewhere adds two
  M.reconcile(j, g); bookOk(j, g, 'after a delivery'); const v2 = M.heapView(j, 'planks');
  check(J(v2.x) === '[0,1,2,5,6]' && lower.every(id => v2.at[id] === v0.at[id]), 'new stock from elsewhere lies on top (slots 5, 6); the crew pieces below did not jump');
  g.s.planks -= 4; M.reconcile(j, g); M.audit(j); bookOk(j, g, 'after four more were spent');   // four more spent: two game units from the top, then the two crew planks
  check(lower.every(id => M.pieceOf(j, id).place === 'used') && J(M.heapView(j, 'planks').x) === '[0,1,2]' && j.used.planks === 3, 'spending goes from the top down: 2 game units, then the 2 crew planks (used, by id)');
  for (let t = 0; t < 3000 && !j.done; t += .1) { M.step(j, .1); M.reconcile(j, g); M.audit(j); bookOk(j, g, 'rest'); }
  const c = M.counts(j); check(j.done && c.used === 3 && c.heap === 21 && M.line(j) === 'Cleared 24 of 24', 'the job still finishes: 21 on the heaps + 3 used in a build = 24 cleared: ' + M.line(j));
  check(g.s.planks === 3 + 6 - 1 + 2 - 4 && g.added === 24, 'the plank stock is start 3 + 6 crew - 1 + 2 - 4 = 6, and exactly 24 pieces were ever counted in');
  pass('spent stock leaves the heap: the top piece goes by id (used), the others keep their slots, new stock lies on top; heap things === stock at every step');
}
{
  // FINDING 6: the game's stock cap (60). A piece the stock cannot count is not brought; nothing is lost; the player is told.
  for (const sorter of [true, false]) {
    const g = mkGame({ glass: 58 }), j = M.create(scene({ noLong: true, noSorter: !sorter })); M.reconcile(j, g);
    for (let t = 0; t < 2500; t += .1) { M.step(j, .1); M.reconcile(j, g); M.audit(j); bookOk(j, g, 'cap'); check(g.s.glass <= 60, 'the stock went over its cap'); }
    const gl = j.pieces.filter(p => p.kind === 'glass'), c = M.counts(j);
    check(g.s.glass === 60 && M.credited(j).glass === 2, (sorter ? '' : 'no sorter: ') + 'two glass pieces fit under the cap and are counted: stock ' + g.s.glass);
    check(gl.filter(p => p.place.indexOf('heap:') === 0).length === 2 && gl.filter(p => p.place === 'shore').length === 4 && gl.every(p => !p.res), (sorter ? '' : 'no sorter: ') + 'the other four glass pieces are NOT brought to the full heap: they stay on the shore: ' + gl.map(p => p.place.split(':')[0]).join());
    check(c.heap === 20 && c.waiting === 4 && !j.done && M.progress(j).waiting === 4, 'everything else is cleared (20), 4 wait, the job is not called done');
    check(M.notes(j).some(t => /glass heap is full \(60\)/.test(t) && /4 pieces wait/.test(t)), 'the player is told in plain words: ' + M.notes(j).join(' '));
    check(j.robots.every(r => !r.piece && r.state !== 'to_drop'), 'no robot stands holding a piece it cannot set down');
    g.s.glass -= 3; M.reconcile(j, g); M.audit(j);            // a build uses three glass: the two crew pieces on top, then one of the game's
    check(gl.filter(p => p.place === 'used').length === 2 && g.s.glass === 57, 'a build uses 3 glass: the two crew pieces on top leave by id');
    for (let t = 0; t < 2500; t += .1) { M.step(j, .1); M.reconcile(j, g); M.audit(j); bookOk(j, g, 'cap2'); check(g.s.glass <= 60, 'the stock went over its cap'); }
    check(g.s.glass === 60 && gl.filter(p => p.place === 'shore').length === 1 && M.credited(j).glass === 5, 'now three more fit: they are fetched and counted; one still waits (stock ' + g.s.glass + ')');
    check(g.added === 18 + 5, 'pieces counted into the stock: 18 others + 5 glass = 23, each once (' + g.added + ')');
    if (!sorter) pass('stock cap: with and without a sorter, 2 of 6 glass fit under 60, 4 wait on the shore ("' + 'The glass heap is full (60)' + '..."), none lost; after a build uses 3, three more are fetched');
  }
  // the race: the cap is reached by a delivery from elsewhere WHILE a robot carries a piece. It is set on the heap, seen, not counted, and counted later. Never lost, never over the cap.
  const g = mkGame({ glass: 57 }), j = M.create(scene({ noLong: true, noSorter: true })); M.reconcile(j, g); let hit = null;
  for (let t = 0; t < 2000 && !hit; t += .1) { M.step(j, .1); M.reconcile(j, g); M.audit(j); const r = j.robots.find(q => q.state === 'to_drop' && M.pieceOf(j, q.piece).kind === 'glass'); if (r && g.s.glass < 60) { g.s.glass = 60; hit = r.piece; } }
  check(hit, 'a delivery filled the glass stock while a robot carried glass');
  for (let t = 0; t < 120; t += .1) { M.step(j, .1); M.reconcile(j, g); M.audit(j); check(g.s.glass <= 60, 'the stock went over its cap'); }
  const p = M.pieceOf(j, hit), v = M.heapView(j, 'glass');
  check(p.place.indexOf('heap:glass:') === 0 && p.credited === false && v.at[hit] !== undefined && g.s.glass === 60, 'the carried piece is set on the heap, is seen there (it has a slot) and is NOT counted: stock stays 60');
  check(M.notes(j).some(t => /not counted yet/.test(t)), 'the player is told: ' + M.notes(j).join(' '));
  g.s.glass -= 1; M.reconcile(j, g); M.audit(j);
  check(p.credited === true && g.s.glass === 60 && p.place.indexOf('heap:glass:') === 0, 'when one glass is used there is room: the waiting piece is counted (once)');
  pass('stock cap race: a piece set down on a heap that filled meanwhile stays on the heap, visible and uncounted, and is counted when there is room');
}
// ---------------- the grip layer's three calls: setDown, backDone, letLie (J.toolSets: the page draws a real tool) ----------------
{
  // a robot with a piece in hand and no way on, with a tool: it STANDS in 'back', the piece is still in its hand; only setDown writes it to the shore, where the tool let go; only backDone frees the robot
  let shut = false; const band = (x, z) => shut && z > 12 && z < 13.5;
  /* the page's tool, played by the test: the ledger's seat and release are what take and set a piece when J.toolSets is on (the model never does it on its own clock) */
  const playTool = j => { for (const q of j.robots) { if (q.state === 'pick' && q.timer <= 0) M.gripped(j, q.id); if (q.state === 'drop' && q.timer <= 0) M.released(j, q.id); } };
  const j = M.create(scene({ noLong: true, walkable: (x, z) => !band(x, z) })); j.toolSets = true; let r = null;
  for (let t = 0; t < 900 && !r; t += .1) {
    if (!shut && j.robots.some(q => q.state === 'to_drop' && q.z > 15) && j.robots.every(q => q.z < 11.5 || q.z > 14)) shut = true;
    M.step(j, .1); playTool(j); M.audit(j); r = j.robots.find(q => q.state === 'back') || null;
  }
  check(r && r.piece, 'with a tool a robot that has no way on stands in state back with the piece still in its hand');
  const p = M.pieceOf(j, r.piece), at0 = [r.x, r.z], nBack0 = j.log.filter(e => e.type === 'back').length;
  check(p.place === 'hand:' + r.id && nBack0 === 0, 'in state back the piece is NOT on the shore yet (it is written there only after the tool lets go): ' + p.place);
  check(M.backDone(j, r.id) === false && r.state === 'back', 'backDone before the piece is set down does nothing: the robot is not freed');
  for (let t = 0; t < 20; t += .1) { M.step(j, .1); M.audit(j); }
  check(r.state === 'back' && r.piece === p.id && p.place === 'hand:' + r.id && hyp(r.x - at0[0], r.z - at0[1]) < 1e-9, 'the robot stays in back, holding the piece, and does not move, until the page says so');
  check(M.setDown(j, r.id, NaN, 3) === false && M.setDown(j, r.id, 3, undefined) === false && p.place === 'hand:' + r.id, 'setDown with no place is refused: the piece stays in the hand');
  const other = j.robots.find(q => q !== r && q.state !== 'back'); check(other && M.setDown(j, other.id, 1, 1, 0) === false && M.backDone(j, other.id) === false, 'setDown and backDone on a robot that is not in back are refused');
  const hand = j.robots.find(q => q !== r && q.piece && q.state !== 'back' && M.pieceOf(j, q.piece).place === 'hand:' + q.id); if (hand) check(M.setDown(j, hand.id, 1, 1, 0) === false && M.pieceOf(j, hand.piece).place === 'hand:' + hand.id, 'setDown on a robot that is carrying but not in back is refused');
  const lx = r.x + 0.37, lz = r.z - 0.21;
  check(M.setDown(j, r.id, lx, lz, 1.25) === true, 'setDown is accepted for a robot in back');
  check(p.place === 'shore' && p.x === lx && p.z === lz && p.yaw === 1.25 && p.res === null && r.piece === null, 'the piece is written to the shore where it lies (x, z, yaw), no longer reserved, no longer in the hand');
  check(r.state === 'back', 'setDown does not free the robot: its tool is still opening');
  check(j.log.filter(e => e.type === 'back').length === 1 && typeof p.unreach === 'string' && p.unreach !== 'no way on' && /cut/.test(p.unreach), 'the set-down is logged once and the piece is marked with the reason the robot had (the way is cut), kept in back until the tool let go');
  check(M.setDown(j, r.id, 9, 9, 0) === false && p.x === lx, 'a second setDown does nothing (the robot has no piece)');
  M.audit(j);
  check(M.backDone(j, r.id) === true && r.state === 'idle' && r.backWhy === null && r.why === 'ready', 'backDone frees the robot: idle, ready');
  check(M.backDone(j, r.id) === false, 'backDone on a robot that is already free is refused');
  shut = false; for (let t = 0; t < 3000 && !j.done; t += .1) { M.step(j, .1); playTool(j); M.audit(j); for (const q of j.robots) if (q.state === 'back') { if (q.piece) M.setDown(j, q.id, q.x, q.z, 0); else M.backDone(j, q.id); } }   // the page's tool, as it does
  check(j.done && j.robots.every(q => q.state !== 'back') && M.counts(j).heap === 24, 'afterwards the job runs to the end, every piece cleared, no robot stuck in back');
  { /* THE LEDGER LEADS: with the page's tools on and no tool answering (a tier change rebuilds the robots), the model takes nothing and sets nothing on its own clock */
    const j4 = M.create(scene({ noLong: true })); j4.toolSets = true; let hand = 0; for (let t = 0; t < 200; t += .1) { M.step(j4, .1); hand += j4.pieces.filter(q => q.place.indexOf('hand:') === 0).length; }
    check(hand === 0 && j4.robots.some(q => q.state === 'pick'), 'with the tools on and no tool answering, no piece is ever in a hand: the model waits in pick for the ledger');
    const rp = j4.robots.find(q => q.state === 'pick'); for (let t = 0; t < 60 && rp.state === 'pick'; t += .1) { M.step(j4, .1); if (rp.state === 'pick' && rp.timer <= 0) M.gripped(j4, rp.id); } let set = 0; for (let t = 0; t < 200 && rp.state !== 'drop'; t += .1) M.step(j4, .1);
    const pid = rp.piece; for (let t = 0; t < 30; t += .1) { M.step(j4, .1); if (M.pieceOf(j4, pid).place.indexOf('hand:') !== 0) set++; }
    check(rp.state === 'drop' && set === 0, 'and a carried piece is not set down until the ledger says released: the model waits in drop (' + rp.state + ')');
    check(M.released(j4, rp.id) === true && M.pieceOf(j4, pid).place.indexOf('hand:') !== 0, 'released sets it at its place');
  }
  { // setDown with no usable yaw leaves the piece's own yaw alone (the tool did not say how it lies)
    let sh2 = false; const band2 = (x, z) => sh2 && z > 12 && z < 13.5; const j2 = M.create(scene({ noLong: true, walkable: (x, z) => !band2(x, z) })); j2.toolSets = true; let r2 = null;
    for (let t = 0; t < 900 && !r2; t += .1) { if (!sh2 && j2.robots.some(q => q.state === 'to_drop' && q.z > 15) && j2.robots.every(q => q.z < 11.5 || q.z > 14)) sh2 = true; M.step(j2, .1); playTool(j2); r2 = j2.robots.find(q => q.state === 'back') || null; }
    const p2 = M.pieceOf(j2, r2.piece); p2.yaw = .7; check(M.setDown(j2, r2.id, r2.x + .2, r2.z, undefined) === true && p2.yaw === .7 && p2.place === 'shore', 'setDown with no yaw keeps the yaw the piece had (it is not set to undefined)');
  }
  // without a tool (J.toolSets false) a robot in back sets the piece down itself and goes on (a page reloaded without the grip layer)
  const k = M.create(scene({ noLong: true })); k.toolSets = false; const rr = k.robots[0]; rr.state = 'back'; rr.backWhy = 'x';
  M.step(k, .1); check(rr.state === 'idle', 'with no tool a robot in back is not left standing');
  pass('setDown/backDone: in back the piece stays in the hand, setDown writes it to the shore at the place and yaw the tool gave, only backDone frees the robot; wrong-state and bad calls refused; the job still ends');
}
{
  // letLie: the tool could not close on the piece: the robot lets it lie, is not sent to it again; another robot may take it
  const j = M.create(scene({ noLong: true, noSorter: true, robots: 2 })); let r = null;
  for (let t = 0; t < 300 && !r; t += .1) { M.step(j, .1); r = j.robots.find(q => q.state === 'pick' && q.piece && M.pieceOf(j, q.piece).place === 'shore') || null; }
  check(r, 'a robot reached a piece and is picking it');
  const walker = j.robots.find(q => q.state === 'to_pick');
  if (walker) check(M.letLie(j, walker.id, 'x') === false, 'letLie on a robot that has not reached its piece is refused');
  const id = r.piece, p = M.pieceOf(j, id), px = p.x, pz = p.z, rid = r.id, other = j.robots.find(q => q !== r), n0 = j.log.length;
  check(M.letLie(j, rid, 'the claw would not close') === true, 'letLie is accepted for a robot that is picking');
  check(p.place === 'shore' && p.x === px && p.z === pz && p.res === null && !p.unreach, 'the piece lies where it lay, free, and is not marked as unreachable for everyone');
  check(p.bar && p.bar[rid] === 1 && !p.bar[other.id], 'only this robot is barred from the piece');
  check(r.piece === null && r.state === 'idle' && r.slot === null, 'the robot is free and holds nothing');
  const e = j.log.slice(n0).find(x => x.type === 'cannot' && x.piece === id); check(e && /would not close/.test(e.text), 'the log says it was left where it lies and why');
  check(M.letLie(j, rid, 'again') === false, 'letLie on a robot that holds nothing is refused');
  const claimedBy = {}; for (let t = 0; t < 3000 && !j.done; t += .1) { M.step(j, .1); M.audit(j); const q = j.robots.find(z => z.piece === id); if (q) claimedBy[q.id] = 1; }
  check(!claimedBy[rid], 'the barred robot is never sent to that piece again');
  check(claimedBy[other.id] && j.done && p.place.indexOf('heap:') === 0, 'another robot takes it and the job ends with the piece on its heap');
  { // a sorter picking from the pad: the piece is on the pad, not on the shore, so letLie does nothing (the guard is on where the piece lies)
    const js = M.create(scene({ noLong: true })); let sr = null;
    for (let t = 0; t < 900 && !sr; t += .1) { M.step(js, .1); sr = js.robots.find(q => q.role === 'sorter' && q.state === 'pick' && q.piece && M.pieceOf(js, q.piece).place.indexOf('intake') === 0) || null; }
    check(sr, 'a sorter is picking a piece from the pad');
    const ps = M.pieceOf(js, sr.piece), pl0 = ps.place;
    check(M.letLie(js, sr.id, 'x') === false && ps.place === pl0 && !ps.bar && sr.state === 'pick' && sr.piece === ps.id, 'letLie on a piece that is not lying on the shore is refused and changes nothing');
  }
  // one robot only, and it is barred: the piece stays on the shore, the rest is cleared, the robot does not wait for it
  const k = M.create(scene({ noLong: true, noSorter: true, robots: 1 })); let r1 = null;
  for (let t = 0; t < 300 && !r1; t += .1) { M.step(k, .1); r1 = k.robots.find(q => q.state === 'pick' && q.piece) || null; }
  const id1 = r1.piece; check(M.letLie(k, r1.id, 'no grip') === true, 'one robot: letLie accepted');
  for (let t = 0; t < 3000; t += .1) { M.step(k, .1); M.audit(k); }
  const c = M.counts(k), q1 = M.pieceOf(k, id1);
  check(q1.place === 'shore' && q1.res === null && c.heap === 23 && !k.done, 'one robot, barred: that piece stays on the shore, the other 23 are cleared, the job is not called done');
  check(k.robots[0].free === true && k.robots[0].state !== 'pick' && k.robots[0].state !== 'to_pick', 'the barred robot counts as having nothing to do (it goes home), it does not keep trying');
  pass('letLie: the piece lies where it was, free; only that robot is barred; it is never sent again; another robot takes it; with one robot it stays on the shore and the robot is free');
}
// ---------------- a dead robot (switched off, a named fault): setDead ----------------
{
  const j = M.create(scene({ noLong: true })); const r0 = j.robots[0], x0 = r0.x, z0 = r0.z;
  check(M.setDead(j, 'nobody', true) === false, 'setDead on a robot that is not in the crew is refused');
  check(M.setDead(j, 'r0', true) === true && r0.dead === true && j.log.some(e => e.type === 'dead' && e.robot === 'r0'), 'setDead marks the robot and says so in the log');
  for (let t = 0; t < 120; t += .1) { M.step(j, .1); M.audit(j); }
  check(r0.x === x0 && r0.z === z0 && !r0.piece && r0.state === 'idle' && j.log.every(e => !(e.type === 'claim' && e.robot === 'r0')), 'a dead robot does not move and is never sent for a piece');
  check(j.robots.filter(q => q !== r0).some(q => q.trips > 0) && M.counts(j).heap > 0, 'the others go on clearing');
  const rc = M.create(scene({ noLong: true, external: true })), q = rc.robots[0]; q.state = 'recharge'; q.parked = true; M.setDead(rc, 'r0', true);
  check(M.rejoin(rc, 'r0', q.x, q.z, 0, .95) === false && q.state === 'recharge', 'a dead robot is not taken back into the crew (rejoin refused)');
  M.setDead(rc, 'r0', false); check(M.rejoin(rc, 'r0', q.x, q.z, 0, .95) === true, 'a mended robot may rejoin');
  M.setDead(j, 'r0', false); for (let t = 0; t < 3000 && !j.done; t += .1) { M.step(j, .1); M.audit(j); }
  check(j.done && r0.trips > 0 && j.log.some(e => e.type === 'mended'), 'once mended the robot works again and the job ends');
  pass('setDead: a dead robot stays put and gets no piece, cannot rejoin, the others finish; mended it works again');
}

// ================= THE ONE MOVER (4 December): the crew on a ground map with a footprint per robot kind =================
const KINDS_FP = { family: { across: .79, along: 1.17 }, roller: { across: .73, along: 1.58 }, crab: { across: 1.43, along: 1.24 } };
function groundScene(o) {
  o = o || {}; const sc = scene(Object.assign({ noLong: true, n: 12 }, o)), rocks = o.rocks || [{ x: 0, z: 12.5, r: 1.2, kind: 'rock', name: 'a rock' }], sea = { y: 0 };
  // the beach falls away to the north: dry up to z = 27 (the junk lies between z = 15 and 25)
  sc.ground = M.MV.create({ H: (x, z) => 3 - Math.max(0, z - 12) * .2 + 0 * x, sea: () => sea.y, solids: () => rocks, kinds: KINDS_FP });
  ['family', 'roller', 'crab'].forEach((k, i) => { if (sc.robots[i]) sc.robots[i].kind = k; }); sc.sea = sea; sc.rocks = rocks; return sc;
}
{
  const sc = groundScene(), j = M.create(sc), G = sc.ground; let worst = 1e9, arrive = 0, badGround = 0, badPose = 0;
  const REACH = { family: [1.21, .352], roller: [2.18, Math.PI / 2], crab: [1.87, Math.PI / 2] };
  for (const r of j.robots) check(M.setReach(j, r.id, REACH[r.kind][0], REACH[r.kind][1]), 'the page tells the model each robot\'s arm distance');
  check(M.setReach(j, 'nobody', 1, 0) === false && M.setReach(j, 'r0', 0, 0) === false, 'setReach refuses an unknown robot or no distance');
  let nlog = 0;
  for (let t = 0; t < 4000 && !j.done; t += .1) {
    M.step(j, .1); M.audit(j);
    for (const r of j.robots) { if (!G.ok(r.kind, r.x, r.z) && !(r.at && r.at.bay)) badGround++; }
    for (let a = 0; a < j.robots.length; a++) for (let b = a + 1; b < j.robots.length; b++) { const A = j.robots[a], B = j.robots[b]; if ((A.at && A.at.bay && B.at && B.at.bay && !A.moving && !B.moving)) continue; worst = Math.min(worst, hyp(A.x - B.x, A.z - B.z) - M.hardOf(j, A, B)); }
    for (; nlog < j.log.length; nlog++) { const e = j.log[nlog]; if (e.type !== 'arrive') continue; const r = M.robotOf(j, e.robot); arrive++;
      check(r.spot && hyp(r.x - r.spot.x, r.z - r.spot.z) < .06, e.robot + ' stands on the working place the map gave it');
      if (G.poseWhy(r.kind, r.spot.x, r.spot.z, r.spot.yaw)) badPose++; }
  }
  check(j.done, 'three kinds of robot with their own footprints clear the shore on the map: ' + M.line(j) + ' ' + j.robots.map(r => r.state + ' ' + r.why).join('; '));
  check(badGround === 0, 'no robot ever stood where the map forbids its kind (' + badGround + ' robot-steps)');
  check(worst >= -1e-6, 'no two robots ever closer than their two drawn bodies (closest ' + worst.toFixed(3) + ' m beyond)');
  check(arrive >= 12 && badPose === 0, 'every one of ' + arrive + ' working places is legal for the whole drawn body');
  check(M.hardOf(j, j.robots[0], j.robots[2]) > 1.3 && Math.abs(M.hardOf(M.create(scene()), { kind: null }, { kind: null }) - 1.3) < 1e-9, 'separation is the two bodies of the kinds; 1.3 m for robots with no kind, as before');
  pass('one mover: family, roller and crab clear 12 pieces; ground, bodies and working places legal at every step (closest pair ' + worst.toFixed(2) + ' m clear)');
}
// a piece with no legal place to stand at it is refused BY NAME; none stalls; when the way clears it is taken again
{
  const sc = groundScene({ n: 4, robots: 2, noSorter: true }); sc.junk[0].x = 0; sc.junk[0].z = 12.5 + 1.2 + .3;   // 0.3 m from the rock's wall
  sc.rocks.push({ x: 0, z: 15.8, r: 1.2, kind: 'rock', name: 'a rock' }); sc.rocks.push({ x: -1.9, z: 14.2, r: 1.0, kind: 'rock', name: 'a rock' }); sc.rocks.push({ x: 1.9, z: 14.2, r: 1.0, kind: 'rock', name: 'a rock' });   // rocks all round it
  const j = M.create(sc); for (const r of j.robots) M.setReach(j, r.id, 1.2, 0);
  for (let t = 0; t < 600 && M.counts(j).heap < 3; t += .1) { M.step(j, .1); M.audit(j); }
  const p = j.pieces[0], said = j.log.filter(e => e.type === 'cannot' && e.piece === p.id).map(e => e.text);
  check(M.counts(j).heap === 3 && p.place === 'shore', 'the other pieces are cleared; the walled-in piece stays on the shore: ' + M.line(j));
  check(said.length >= 1 && said.some(t => /a rock is in the way/.test(t)), 'the refusal names what is in the way: ' + said[0]);
  check(/a rock is in the way/.test(p.unreach || '') && M.notes(j).some(n => /a rock is in the way/.test(n)), 'when no robot has a place the piece is named in the notes');
  check(j.robots.every(r => ['idle', 'park', 'aside', 'recharge', 'sun'].indexOf(r.state) >= 0), 'no robot is stuck on it: ' + j.robots.map(r => r.state).join());
  const t0 = j.t; sc.rocks.length = 0; for (let t = 0; t < 200 && !j.done; t += .1) { M.step(j, .1); M.audit(j); }
  const again = j.log.find(e => e.type === 'claim' && e.piece === p.id);
  check(j.done && again && again.t - t0 < M.C.RETRY - 5, 'when the way clears the piece is taken again at once (after ' + (again ? (again.t - t0).toFixed(1) : '?') + ' s, not the ' + M.C.RETRY + ' s retry) and the job finishes');
  pass('named refusals: "' + said[0] + '"; retried when the way clears');
}
// moveBody: the tool layer's own body moves go through the same map
{
  const sc = groundScene({ n: 4, robots: 2, noSorter: true }), j = M.create(sc), G = sc.ground; j.toolSets = true; for (const r of j.robots) M.setReach(j, r.id, 1.2, 0);
  let r = null; for (let t = 0; t < 300 && !r; t += .1) { M.step(j, .1); r = j.robots.find(q => q.state === 'pick'); }
  check(!!r, 'a robot is at work on a piece'); const other = j.robots.find(q => q !== r);
  check(other.state === 'pick' || M.moveBody(j, other.id, other.x + 1, other.z, .04).moved === 0, 'a robot that is not at work on a piece is not moved by the tool layer');
  const x0 = r.x, z0 = r.z, a = M.moveBody(j, r.id, r.x + 1, r.z, .04); check(Math.abs(a.moved - .04) < 1e-9 && Math.abs(r.x - x0 - .04) < 1e-9 && r.z === z0, 'a legal shuffle moves the body by what was asked');
  check(M.moveBody(j, r.id, r.x + 9, r.z, 5).moved <= .25 + 1e-9, 'never more than a quarter metre in one call, whatever is asked');
  r.x = 0; r.z = 12.5 + 1.2 + G.kind(r.kind).r + .5; let n = 0, last = null; while (n++ < 200) { const q = M.moveBody(j, r.id, 0, 12.5, .04); if (!q.moved) { last = q.why; break; } }
  check(last && last.name === 'a rock' && G.ok(r.kind, r.x, r.z) && Math.abs(r.z - (12.5 + 1.2 + G.kind(r.kind).r)) < .03, 'shuffling at a rock it stops at the wall and is told "a rock"');
  r.x = -9; r.z = 24; n = 0; last = null; while (n++ < 400) { const q = M.moveBody(j, r.id, -9, 40, .04); if (!q.moved) { last = q.why; break; } }
  check(last && last.code === 'sea' && G.ok(r.kind, r.x, r.z), 'shuffling at the sea it stops on dry ground and is told "the sea"');
  other.x = r.x + 3; other.z = r.z; n = 0; last = null; while (n++ < 200) { const q = M.moveBody(j, r.id, other.x, other.z, .04); if (!q.moved) { last = q.why; break; } }
  check(last && last.code === 'robot' && hyp(r.x - other.x, r.z - other.z) >= M.hardOf(j, r, other) - 1e-6, 'shuffling at another robot it stops a body apart and is told which robot');
  M.setDead(j, r.id, true); const xd = r.x; check(M.moveBody(j, r.id, r.x - 1, r.z, .04).moved === 0 && r.x === xd, 'a faulted robot is never moved'); M.setDead(j, r.id, false);
  check(M.moveBody(j, r.id, NaN, 0, .04).moved === 0 && M.moveBody(j, 'nobody', 0, 0, .04).moved === 0, 'bad input moves nothing');
  const j2 = M.create(scene({ noLong: true, n: 4, walkable: (x, z) => x < 3 })); j2.toolSets = true; let r2 = null; for (let t = 0; t < 300 && !r2; t += .1) { M.step(j2, .1); r2 = j2.robots.find(q => q.state === 'pick'); }
  r2.x = 2.9; r2.z = 3; n = 0; while (n++ < 50 && M.moveBody(j2, r2.id, 9, 3, .04).moved) { /* walk at the bad ground */ } check(r2.x < 3 && r2.x > 2.9, 'on a job with only walkable() the body move stops at its edge too (x = ' + r2.x.toFixed(3) + ')');
  pass('moveBody: every tool-layer body move is tested by the one map (wall, sea, other robot, faulted robot)');
}
// the ledger leads: gripped() and released() put the piece in the hand and at its place at that instant
{
  const j = M.create(scene({ noLong: true, n: 4, robots: 2, noSorter: true })); j.toolSets = true; let r = null;
  check(M.gripped(j, 'r0') === false && M.released(j, 'r0') === false, 'gripped and released are refused when the robot is not at that step');
  for (let t = 0; t < 300 && !r; t += .1) { M.step(j, .1); r = j.robots.find(q => q.state === 'pick'); } const pid = r.piece, p = M.pieceOf(j, pid);
  check(p.place === 'shore', 'while the tool closes the piece is still on the shore'); check(M.gripped(j, r.id) === true && p.place === 'hand:' + r.id, 'the instant the ledger grants the seat the piece is in that hand'); M.audit(j);
  check(M.gripped(j, r.id) === false, 'not twice'); const picks = j.log.filter(e => e.type === 'pick' && e.piece === pid).length;
  r.timer = 0; M.step(j, .1); check(r.state === 'to_drop' && p.place === 'hand:' + r.id && j.log.filter(e => e.type === 'pick' && e.piece === pid).length === picks && picks === 1, 'the model then carries it; the lift is logged once');
  for (let t = 0; t < 300 && r.state !== 'drop'; t += .1) M.step(j, .1); check(r.state === 'drop' && p.place === 'hand:' + r.id, 'at the heap it is still in the hand while the tool lowers');
  const slot = r.slot.n, k = r.slot.heap; check(M.released(j, r.id) === true && p.place === 'heap:' + k + ':' + slot && r.piece === null && r.state === 'drop', 'the instant the ledger grants the release the piece is on its reserved slot; the robot is still opening its tool'); M.audit(j);
  check(M.released(j, r.id) === false, 'not twice'); r.timer = 0; M.step(j, .1); check(r.state !== 'drop' && j.stock[k] === 1, 'then the robot is free and the stock counts one');
  const j1 = M.create(scene({ noLong: true, n: 4 })); check(M.gripped(j1, 'r0') === false, 'without the page\'s tools the model keeps its own timing');
  pass('ledger leads: the piece changes hands in the crew model at the ledger\'s own instant, once');
}
// heap slots: where each lies, and a bad mark is cleared when the heap changes
{
  const j = M.create(scene({ noLong: true, n: 8, noSorter: true, robots: 2 })), h = j.heaps.metal, q0 = M.heapSlotXZ(j, 'metal', 0), q1 = M.heapSlotXZ(j, 'metal', 1), q3 = M.heapSlotXZ(j, 'metal', 3), g5 = M.heapSlotXZ(j, 'glass', 5);
  check(Math.abs(hyp(q1.x - h.x, q1.z - h.z) - 1) < 1e-9 && Math.abs(hyp(q0.x - q1.x, q0.z - q1.z) - .55) < 1e-9 && Math.abs(hyp(q3.x - q0.x, q3.z - q0.z) - .55) < 1e-9, 'metal slots: a row of three 0.55 m apart, 1 m out from the heap, the next row 0.55 m further out');
  check(g5.lay === 5 && Math.abs(g5.x - M.heapSlotXZ(j, 'glass', 0).x) < 1e-9, 'glass panes stack in one place, one layer each');
  h.bad = [0, 1]; check(M.freeHeapSlot(j, 'metal') === 2, 'a slot marked bad is passed over');
  j.heaps.rope.bad = [0];
  for (let t = 0; t < 2000 && j.heaps.metal.n < 1; t += .1) M.step(j, .1);
  check(j.heaps.metal.n === 1 && j.heaps.metal.bad.length === 0, 'once the heap has changed (a piece was set on it) its bad marks are cleared');
  check(j.heaps.rope.n > 0 || j.heaps.rope.bad.length === 1, 'a heap that has not changed keeps its marks');
  pass('heap slots: one geometry for tool and robot; bad marks clear when the heap changes');
}
// a robot standing still in the way is gone round
{
  const sc = scene({ noLong: true, n: 4, robots: 2, noSorter: true }), j = M.create(sc), a = j.robots[0], b = j.robots[1];
  for (let t = 0; t < 300 && a.state !== 'to_pick'; t += .1) M.step(j, .1);
  const tg = a.path[a.path.length - 1]; M.setDead(j, b.id, true); b.state = 'idle'; b.path = []; b.moving = false; if (b.piece) { const p = M.pieceOf(j, b.piece); p.res = null; b.piece = null; if (b.slot) { if (b.slot.heap !== undefined) j.heaps[b.slot.heap].pend--; b.slot = null; } }
  a.path = [tg]; b.x = (a.x + tg[0]) / 2; b.z = (a.z + tg[1]) / 2; b.at = { via: [] }; const bx = b.x, bz = b.z;
  let arrived = false; for (let q = 0; q < 1500 && !arrived; q++) { M.step(j, .1); M.audit(j); arrived = a.state === 'pick' || a.state === 'to_drop'; }
  check(arrived, 'a robot whose straight way is blocked by one that stands still goes round it and arrives (it used to wait for ever): ' + a.state + ' ' + a.why);
  check(b.x === bx && b.z === bz, 'the standing (switched off) robot never moved');
  pass('walking: a standing robot in the way is gone round');
}
// ================= GRIP LAYER ON BY DEFAULT (5 December): waiting for a tool, low power in every state, the team through the mover, an honest end, and the crew mutants =================
// a robot that waits for its tool does not drain as if working; after a bounded wait it gives up by name, the piece stays where the ledger says, the robot is free
{
  const j = M.create(scene({ noLong: true, n: 4, robots: 2, noSorter: true })); j.toolSets = true; let r = null;   // the tool is away: nobody ever answers
  for (let t = 0; t < 300 && !r; t += .1) { M.step(j, .1); r = j.robots.find(q => q.state === 'pick'); }
  check(r, 'a robot is picking with the tool away'); const pid = r.piece, p = M.pieceOf(j, pid), rid = r.id;
  for (let t = 0; t < 5; t += .1) M.step(j, .1);
  const c0 = r.charge; let minC = 1, left = null, t0 = j.t;
  for (let t = 0; t < 60; t += .1) { M.step(j, .1); M.audit(j); minC = Math.min(minC, r.charge); }
  check(r.state === 'pick' && Math.abs(r.charge - c0) < 1e-9, 'a robot waiting for its tool uses no charge as if it were working (' + c0.toFixed(4) + ' -> ' + r.charge.toFixed(4) + ' in 60 s)');
  for (let t = 0; t < M.C.TOOL_WAIT + 10 && !left; t += .1) { M.step(j, .1); M.audit(j); minC = Math.min(minC, r.charge); if (r.state !== 'pick') left = j.t; }
  check(left && left - t0 < M.C.TOOL_WAIT + 70, 'after a bounded wait the robot gives up (it waited ' + (left ? (left - t0).toFixed(0) : 'for ever') + ' s)');
  const said = j.log.filter(e => e.type === 'cannot' && e.robot === rid && e.piece === pid);
  check(said.length === 1 && /its tool did not close on the piece/.test(said[0].text), 'it says why, by name: ' + (said[0] && said[0].text));
  check(p.place === 'shore' && p.res === null && r.piece === null && j.robots.every(q => q.piece !== pid || q.id !== rid), 'the piece lies where the ledger says (on the shore), nobody holds it, the robot is free');
  check(p.bar && p.bar[rid] > j.t, 'this robot is kept off that piece for a while, so it does not wait on it again at once');
  check(minC > .5, 'no robot ran down while it waited (lowest ' + minC.toFixed(2) + ')');
  pass('tool away in pick: no drain while waiting, a bounded wait, a named give-up, the piece left on the shore, the robot free');
}
{
  // the same in drop: the piece is in the hand and the tool never sets it down: after the bound it is set down with a ledger entry and the robot is free
  const j = M.create(scene({ noLong: true, n: 4, robots: 2, noSorter: true })); j.toolSets = true; let r = null;
  for (let t = 0; t < 900 && !r; t += .1) { M.step(j, .1); for (const q of j.robots) if (q.state === 'pick' && q.timer <= 0) M.gripped(j, q.id); r = j.robots.find(q => q.state === 'drop'); }   // the tool seats but never releases
  check(r && r.piece, 'a robot is setting a piece down with the tool away'); const pid = r.piece, p = M.pieceOf(j, pid), rid = r.id, n0 = j.log.length;
  for (let t = 0; t < 5; t += .1) M.step(j, .1);
  const c0 = r.charge; for (let t = 0; t < 60; t += .1) { M.step(j, .1); M.audit(j); }
  check(r.state === 'drop' && p.place === 'hand:' + rid && Math.abs(r.charge - c0) < 1e-9, 'waiting to set a piece down uses no charge as if working');
  let left = null; for (let t = 0; t < M.C.TOOL_WAIT + 10 && !left; t += .1) { M.step(j, .1); M.audit(j); if (r.state !== 'drop') left = j.t; }
  const back = j.log.slice(n0).find(e => e.type === 'back' && e.piece === pid);
  check(left && back && /its tool did not set the piece down/.test(back.text), 'after a bounded wait the piece is set down with a logged, named reason: ' + (back && back.text));
  check(p.place === 'shore' && p.res === null && r.piece === null && r.state !== 'drop' && r.state !== 'back', 'the piece lies on the shore, the robot holds nothing and is free');
  pass('tool away in drop: no drain while waiting, a bounded wait, the piece set down with a ledger entry, the robot free');
}
{
  // 'back' with no tool to answer is bounded too
  const j = M.create(scene({ noLong: true, n: 4, robots: 2, noSorter: true })); j.toolSets = true; let r = null;
  for (let t = 0; t < 900 && !r; t += .1) { M.step(j, .1); for (const q of j.robots) if (q.state === 'pick' && q.timer <= 0) M.gripped(j, q.id); r = j.robots.find(q => q.state === 'to_drop'); }
  r.charge = .05; M.step(j, .1); check(r.state === 'back' && r.piece, 'a carrier that falls low with a tool on the page stands in back until the tool lets go');
  const pid = r.piece; for (let t = 0; t < M.C.TOOL_WAIT + 10 && r.state === 'back'; t += .1) { M.step(j, .1); M.audit(j); }
  check(r.state !== 'back' && M.pieceOf(j, pid).place === 'shore' && !r.piece, 'with no tool to answer it sets the piece down itself after the bound and is free');
  pass('back: a tool that never answers does not hold a robot for ever');
}
// low power in every state: the same set-down-and-charge path
{
  const j = M.create(scene({ noLong: true, n: 4, robots: 2, noSorter: true })); let r = null;
  for (let t = 0; t < 300 && !r; t += .1) { M.step(j, .1); r = j.robots.find(q => q.state === 'to_pick'); }
  const pid = r.piece; r.charge = .1; M.step(j, .1);
  check(r.state !== 'to_pick' && !r.piece && M.pieceOf(j, pid).res === null && M.pieceOf(j, pid).place === 'shore' && j.log.some(e => e.type === 'letgo' && e.piece === pid && /charge is low/.test(e.text)), 'low charge on the way to a piece: the piece is let be (logged), the robot goes to charge');
  check(['sun', 'home', 'recharge'].indexOf(r.state) >= 0, 'and charges: ' + r.state);
  const k = M.create(scene({ noLong: true, n: 4, robots: 2, noSorter: true })); let c = null;
  for (let t = 0; t < 900 && !c; t += .1) { M.step(k, .1); c = k.robots.find(q => q.state === 'to_drop'); }
  const cid = c.piece, n0 = k.log.length; c.charge = .1; M.step(k, .1); M.audit(k);
  check(!c.piece && M.pieceOf(k, cid).place === 'shore' && k.log.slice(n0).some(e => e.type === 'back' && e.piece === cid && /charge is low/.test(e.text)), 'low charge while carrying: the piece is set down on the shore with a ledger entry');
  check(M.pieceOf(k, cid).unreach === null && ['sun', 'home', 'recharge'].indexOf(c.state) >= 0, 'it is offered again at once and the robot goes to charge: ' + c.state);
  // the twin in drop (set down before it is placed) and in pick with the piece in the hand
  const d = M.create(scene({ noLong: true, n: 4, robots: 2, noSorter: true })); let q = null;
  for (let t = 0; t < 900 && !q; t += .1) { M.step(d, .1); q = d.robots.find(x => x.state === 'drop'); }
  const did = q.piece; q.charge = .1; M.step(d, .1); M.audit(d);
  check(!q.piece && M.pieceOf(d, did).place === 'shore' && d.log.some(e => e.type === 'back' && e.piece === did && /charge is low/.test(e.text)), 'low charge while setting a piece down: set down on the shore with a ledger entry, not carried on');
  pass('low power: walking to a piece (let be), carrying (set down), setting down (set down); all with a ledger entry, then the robot charges');
}
// a spot taken by another robot is not offered again
{
  const sc = groundScene({ n: 4, robots: 2, noSorter: true }), j = M.create(sc); for (const r of j.robots) M.setReach(j, r.id, 1.2, 0);
  const a = j.robots[0], b = j.robots[1], p = j.pieces[0]; b.x = a.x + 2.6; b.z = a.z; b.at = { via: [] }; a.at = { via: [] };
  check(M.pathTo(j, a, p, M.C.STAND) && a.spot, 'the first robot is given a working place'); const sa = { x: a.spot.x, z: a.spot.z };
  const w = M.pathTo(j, b, p, M.C.STAND);
  check(w && b.spot && hyp(b.spot.x - sa.x, b.spot.z - sa.z) >= M.hardOf(j, a, b) - 1e-6, 'the second robot is not given the place the first has taken (' + (b.spot ? hyp(b.spot.x - sa.x, b.spot.z - sa.z).toFixed(2) : '-') + ' m apart)');
  pass('working places: one robot, one place; a place another robot has taken is not offered');
}
// a refusal by the one mover is named in the log, by the robot that met it
{
  const sc = groundScene({ n: 4, robots: 2, noSorter: true }); sc.junk[0].x = 0; sc.junk[0].z = 12.5 + 1.2 + .3;
  sc.rocks.push({ x: 0, z: 15.8, r: 1.2, kind: 'rock', name: 'a rock' }); sc.rocks.push({ x: -1.9, z: 14.2, r: 1.0, kind: 'rock', name: 'a rock' }); sc.rocks.push({ x: 1.9, z: 14.2, r: 1.0, kind: 'rock', name: 'a rock' });
  const j = M.create(sc); for (const r of j.robots) M.setReach(j, r.id, 1.2, 0);
  for (let t = 0; t < 400; t += .1) { M.step(j, .1); M.audit(j); }
  check(j.log.some(e => e.type === 'cannot' && e.robot && e.piece === j.pieces[0].id && /leaves .* for now: .*rock/.test(e.text)), 'the robot that found no place to stand says so, by name, in the log');
  pass('no place to stand: the robot\'s own named refusal is in the log');
}
// the game's cap counts pieces that lie on a heap and are not counted yet
{
  const g = mkGame({ glass: 59 }), j = M.create(scene({ noLong: true, n: 4, noSorter: true })); M.reconcile(j, g);
  check(M.heapRoom(j, 'glass') && M.fetchRoom(j, 'glass'), 'one glass fits under the cap');
  const p = j.pieces.find(q => q.kind === 'glass') || null, gl = p || (j.pieces[0].kind = 'glass', j.pieces[0]);
  gl.place = 'heap:glass:0'; j.heaps.glass.stack.push(gl.id); j.heaps.glass.n++; j.stock.glass++; gl.credited = false;   // a piece lies on the heap and the game could not count it
  check(!M.heapRoom(j, 'glass') && !M.fetchRoom(j, 'glass'), 'a piece that lies on the heap uncounted takes the one place that was left: no room to bring another');
  pass('cap: pieces lying uncounted on a heap take room under the cap');
}
// the ledger leads: gripped and released need the page's tools, and only once
{
  const j = M.create(scene({ noLong: true, n: 4, robots: 2, noSorter: true })); let r = null;   // toolSets is OFF: the model keeps its own timing
  for (let t = 0; t < 300 && !r; t += .1) { M.step(j, .1); r = j.robots.find(q => q.state === 'pick'); }
  const p = M.pieceOf(j, r.piece); check(M.gripped(j, r.id) === false && p.place === 'shore' && !r.took, 'without the page\'s tools gripped is refused: the piece stays on the shore');
  const k = M.create(scene({ noLong: true, n: 4, robots: 2, noSorter: true })); k.toolSets = true; let d = null;
  for (let t = 0; t < 900 && !d; t += .1) { M.step(k, .1); for (const q of k.robots) if (q.state === 'pick' && q.timer <= 0) M.gripped(k, q.id); d = k.robots.find(q => q.state === 'drop'); }
  d.placed = true; const pid = d.piece; check(M.released(k, d.id) === false && M.pieceOf(k, pid).place === 'hand:' + d.id, 'a piece that is placed already is not released again');
  pass('gripped needs the tools; released is once');
}
// a pad piece set down by a hauler is held for that robot until its tool has opened
{
  const j = M.create(scene({ noLong: true, n: 4 })); j.toolSets = true; let h = null;
  for (let t = 0; t < 900 && !h; t += .1) { M.step(j, .1); for (const q of j.robots) { if (q.state === 'pick' && q.timer <= 0) M.gripped(j, q.id); } h = j.robots.find(q => q.role === 'hauler' && q.state === 'drop' && q.slot && q.slot.intake !== undefined); }
  const si = h.slot.intake, pid = h.piece; h.timer = 3;   // the tool is still lowering
  check(M.released(j, h.id) === true && j.intake[si].piece === pid && j.intake[si].res === h.id && h.holdSlot === si, 'the piece is on the pad but the pad slot is still the hauler\'s while its tool opens');
  const sorter = j.robots.find(q => q.role === 'sorter'); let took = false;
  for (let t = 0; t < 2.5; t += .1) { M.step(j, .1); if (j.log.some(e => e.type === 'claim' && e.piece === pid && e.robot === sorter.id)) took = true; }
  check(!took && j.intake[si].res === h.id, 'nobody is sent to the pad piece while the tool is still opening');
  for (let t = 0; t < 3; t += .1) M.step(j, .1); check(h.state !== 'drop' && (j.intake[si].res === null || j.intake[si].res !== h.id) && h.holdSlot === null, 'when the tool has opened the hold is given up');
  pass('pad piece: held for its hauler while the tool opens, then free');
}
// a standing robot in a narrow channel is gone round by the other lane (the wait and the step aside have no room: the walls are close)
{
  const wall = (x, z) => Math.abs(z) < 3 && !(Math.abs(x) < .3 || Math.abs(x - 4) < .3);   // two channels 0.6 m wide, 3 m apart in the middle of the yard, open yard at each end
  const sc = scene({ noLong: true, n: 4, robots: 2, noSorter: true, walkable: (x, z) => !wall(x, z) }), j = M.create(sc), a = j.robots[0], b = j.robots[1];
  a.x = 0; a.z = -2.5; a.yaw = 0; a.at = { via: [] }; b.x = 0; b.z = 0; b.at = { via: [] }; M.setDead(j, b.id, true); b.state = 'idle'; b.path = []; b.moving = false;
  a.path = [[0, 7]]; a.state = 'to_pick'; const q0 = j.pieces[0]; q0.res = a.id; a.piece = q0.id; q0.x = 0; q0.z = 7; a.slot = null;
  let through = false; for (let t = 0; t < 120 && !through; t += .1) { M.step(j, .1); through = a.z > 5; }
  check(through, 'a robot whose channel is blocked by one standing still goes round it by the other lane (' + a.state + ' ' + a.why + ' at ' + a.x.toFixed(1) + ',' + a.z.toFixed(1) + ')');
  pass('walking: a standing robot in a narrow channel is gone round by the other lane');
}
// THE TEAM CARRY GOES THROUGH THE MOVER: a team robot is never put on ground the mover refuses
{
  const hole = { on: false, x: 0, z: 0 }, HR = .3, sc = scene({ walkable: (x, z) => !(hole.on && hyp(x - hole.x, z - hole.z) < HR) }), j = M.create(sc);
  let T = null, bad = 0, said = null, ended = false, held = false;
  const robotsOnHole = () => j.robots.some(r => hole.on && hyp(r.x - hole.x, r.z - hole.z) < HR - 1e-6);
  for (let t = 0; t < 1500 && !ended; t += .1) {
    M.step(j, .1); M.audit(j); if (robotsOnHole()) bad++;
    T = T || j.teams[0] || null;
    if (T && !hole.on && T.phase === 'lift') { const k = Math.floor(T.len / 2) + .5; hole.on = true; hole.x = T.spot.rear.x + T.d.x * k; hole.z = T.spot.rear.z + T.d.z * k; }   // a hole on the rear robot's line, between two of the metre marks the corridor measure samples
    if (T && T.done && T.aborted) ended = true;
  }
  check(T && hole.on && ended, 'the team formed, a hole appeared on its line, and the carry ended safely (not lifted through it)');
  check(bad === 0, 'no team robot was ever put on ground the mover refuses (' + bad + ' robot-steps on the hole)');
  const pid = T.piece, p = M.pieceOf(j, pid);
  check(j.log.some(e => e.type === 'cannot' && e.piece === pid && /no legal ground/.test(e.text)), 'the refusal is named in the log: ' + J(j.log.filter(e => e.piece === pid && e.type === 'cannot').map(e => e.text)));
  check(p.place === 'shore' && /no legal ground/.test(p.unreach || ''), 'the timber is left on the shore with the reason');
  hole.on = false; for (let t = 0; t < 3000 && !j.done; t += .1) { M.step(j, .1); M.audit(j); }
  check(j.done && p.place.indexOf('heap:planks:') === 0, 'and when the ground is clear again it is retried and carried: ' + M.line(j));
  pass('team carry through the mover: a team robot never stands on refused ground; with none legal the timber is left, named, and retried');
}
// the job ends honestly when what is left cannot be reached
{
  const ring = { on: true }, sc = scene({ noLong: true, n: 6, walkable: (x, z) => !(ring.on && hyp(x - (-11 + (2 * 7 % 23)), z - (15 + (2 * 5 % 9) * 1.2)) < 3) }), j = M.create(sc), lost = j.pieces[2];
  let fin = null, first = null; for (let t = 0; t < 2500 && !fin; t += .1) { M.step(j, .1); M.audit(j); if (lost.tries >= 1 && first === null) first = j.t; if (first !== null && j.t - first > 30 && j.t - first < 30.2) check(lost.tries === 1 && !lost.out, 'a refusal is counted at most once in ' + M.C.RETRY + ' s, however often the way is looked at (' + lost.tries + ' after 30 s)'); if (j.finished) fin = j.t; }
  check(fin && !j.done, 'the job ends without the piece nobody can reach (at ' + (fin || 0).toFixed(0) + ' s)');
  check(M.line(j) === 'Cleared 5 of 6. 1 out of reach.', 'the line says so in few words: ' + M.line(j));
  check(lost.place === 'shore' && lost.out && /dry, open way|no place/.test(lost.unreach) && M.progress(j).out === 1, 'the piece stays on the shore, in the ledger, marked out of reach with its reason: ' + lost.unreach);
  const n0 = j.log.length, ua = lost.unreachAt, tr = lost.tries; for (let t = 0; t < 250; t += .1) { M.step(j, .1); M.audit(j); }
  check(!j.log.slice(n0).some(e => e.type === 'claim' || e.type === 'cannot') && lost.unreachAt === ua && lost.tries === tr, 'it is not tried again every 45 s for ever (last refused at ' + ua.toFixed(0) + ' s, still)');
  check(j.robots.every(r => ['idle', 'park', 'sun', 'home', 'recharge', 'aside'].indexOf(r.state) >= 0 && !r.piece), 'and every robot is free');
  ring.on = false; for (let t = 0; t < 1500 && !j.done; t += .1) { M.step(j, .1); M.audit(j); }
  check(j.done && !j.finished && lost.place.indexOf('heap:') === 0 && !lost.out, 'when the ground clears the piece is looked at again (every ' + M.C.OUT_RETRY + ' s), taken, and the job is open and done: ' + M.line(j));
  pass('honest end: "' + 'Cleared 5 of 6. 1 out of reach.' + '", the piece stays where it lies, nothing is retried for ever');
}
// a piece the tool lifts every time but can never set on its heap (the arm cannot get over the slot): each lift is a refusal that is kept, so the job ends honestly (it was reset on every lift: the piece went round for ever, seen at q=low)
{
  const j = M.create(scene({ noLong: true, n: 3, robots: 1, noSorter: true })); j.toolSets = true; let edges = 0, fin = null;
  for (let t = 0; t < 4000 && !fin; t += .1) { M.step(j, .1); M.audit(j);
    for (const q of j.robots) { if (q.state === 'pick' && q.timer <= 0) M.gripped(j, q.id); if (q.state === 'drop' && q.piece && !q.placed && q.slot && q.slot.heap !== undefined) { const pp = M.pieceOf(j, q.piece); if (pp.kind === 'rope' || edges < 99) { if (M.edgeBack(j, q.id, 'it could not be brought over the heap')) edges++; } }
      if (q.state === 'back' && q.piece) M.setDown(j, q.id, q.x, q.z, 0); if (q.state === 'back' && !q.piece) M.backDone(j, q.id); }
    if (j.finished) fin = j.t; }
  const out = j.pieces.filter(p => p.out);
  check(fin && out.length === j.pieces.filter(p => p.place.indexOf('heap:') !== 0).length && out.length >= 1 && out.every(p => p.tries >= M.C.REFUSE_MAX), 'a piece lifted every time and never set on its heap is out of reach after ' + M.C.REFUSE_MAX + ' refusals (' + edges + ' set-backs, ended at ' + (fin || 0).toFixed(0) + ' s): ' + M.line(j));
  pass('a lift does not wipe the refusals: lifting and setting back for ever ends honestly');
}
// the only robot's tool cannot close on a piece (letLie): nobody else can take it, so it is named, counted, and the job ends without it
{
  const j = M.create(scene({ noLong: true, n: 3, robots: 1, noSorter: true })); j.toolSets = true; let bad = null, fin = null;
  for (let t = 0; t < 4000 && !fin; t += .1) { M.step(j, .1); M.audit(j);
    for (const q of j.robots) { if (q.state === 'pick' && q.piece && q.timer <= 0) { if (!bad) bad = q.piece; if (q.piece === bad) M.letLie(j, q.id, 'the claw would not close'); else M.gripped(j, q.id); } if (q.state === 'drop' && q.timer <= 0) M.released(j, q.id); }
    if (j.finished || j.done) fin = j.t; }
  const p = bad && M.pieceOf(j, bad);
  check(fin && j.finished && p && p.out && p.place === 'shore' && /claw would not close/.test(p.unreach) && /1 out of reach/.test(M.line(j)), 'a piece the one robot cannot hold is out of reach, by name, on the shore, and the job ends: ' + M.line(j));
  pass('letLie by the only robot: the job ends honestly');
}
// one robot is fit, the other is faulty: the long timbers wait for a second robot, the line says so and names the fix; when the second robot joins they are taken up at once (not after OUT_RETRY)
{
  const sc = scene({ robots: 2, noSorter: true }), late = sc.robots.splice(1, 1)[0];
  const j = M.create(sc); j.mendHint = 'mend the roller'; let fin = null;
  for (let t = 0; t < 6000 && !fin; t += .1) { M.step(j, .1); M.audit(j); if (j.finished) fin = j.t; }
  check(fin && M.line(j) === 'Cleared 22 of 24. 2 long timbers need two robots: mend the roller.', 'the end line names the cause and the fix: ' + M.line(j));
  j.mendHint = null; check(M.line(j) === 'Cleared 22 of 24. 2 long timbers need two robots.', 'without a known fix it still says why: ' + M.line(j));
  const t0 = j.t, mid = j.pieces.filter(p => p.out).length; M.addRobot(j, late);
  check(!j.finished && mid === 2 && j.pieces.every(p => !p.out) && j.pieces.filter(p => p.long).every(p => p.retryAt === 0), 'the second robot joins: the job is open again, nothing is out of reach, and the waiting timbers are due now');
  let team = null; for (let t = 0; t < 120 && !team; t += .1) { M.step(j, .1); M.audit(j); team = j.teams.length ? j.t - t0 : null; }
  check(team !== null && team < 100 && j.log.some(e => e.type === 'team'), 'a team forms at once for the waiting timber (' + (team === null ? 'never' : team.toFixed(0) + ' s') + ', not after ' + M.C.OUT_RETRY + ' s)');
  for (let t = 0; t < 4000 && !j.done; t += .1) { M.step(j, .1); M.audit(j); }
  check(j.done && M.line(j) === 'Cleared 24 of 24', 'and the whole job finishes: ' + M.line(j));
  const o2 = M.create(scene({ robots: 1, noLong: true, n: 3, noSorter: true })); o2.pieces[0].out = true; o2.pieces[0].unreach = 'the sea is where a robot would have to stand'; o2.pieces[0].place = 'shore'; o2.finished = true;
  check(M.line(o2).indexOf('Cleared') === 0 && !/two robots/.test(M.line(o2)), 'other causes keep their own short count: ' + M.line(o2));
  pass('long timbers waiting for a second robot: plain reason and fix on the line, taken up at once when it joins');
}
// the tide: a piece refused because the sea is over its ground is tried again soon after the sea goes down (not only after RETRY seconds)
{
  const sc = groundScene({ n: 4, robots: 2, noSorter: true, rocks: [] }), j = M.create(sc); sc.sea.y = 2.5;
  for (let t = 0; t < 400 && !j.pieces.every(p => p.unreach); t += .1) { M.step(j, .1); M.audit(j); }
  check(j.pieces.every(p => p.unreach && p.place === 'shore'), 'with the sea over the shore every piece is refused and lies where it is: ' + J(j.pieces.map(p => p.unreach)));
  const t1 = Math.max.apply(null, j.pieces.map(p => p.unreachAt)); for (let t = 0; t < 12; t += .1) { M.step(j, .1); M.audit(j); }
  check(!j.log.some(e => e.type === 'claim' && e.t > t1 - 1), 'nothing is claimed while the sea is up');
  sc.sea.y = 0; const t0 = j.t; let got = null; for (let t = 0; t < 30 && !got; t += .1) { M.step(j, .1); M.audit(j); got = j.log.find(e => e.type === 'claim' && e.t > t0); }
  check(got && got.t - t0 < 20 && j.t - t1 < M.C.RETRY - 5, 'when the sea goes down the pieces are tried again at once (after ' + (got ? (got.t - t0).toFixed(1) : '?') + ' s), not after the ' + M.C.RETRY + ' s wait');
  pass('the way changed (the tide): refused pieces are tried again soon');
}
// a piece is not given up because the water moves: however often the way is looked at, a refusal counts at most once in RETRY seconds
{
  const sc = groundScene({ n: 4, robots: 2, noSorter: true, rocks: [] }), j = M.create(sc); sc.sea.y = 2.5; let k = 0;
  for (let t = 0; t < 100; t += .1) { if (Math.round(t * 10) % 40 === 0) sc.sea.y = 2.5 + (k++ % 2) * .1; M.step(j, .1); M.audit(j); }
  check(j.pieces.every(p => p.unreach) && j.pieces.every(p => !p.out && p.tries >= 1 && p.tries <= 3), 'a tide that keeps moving does not use up the refusals: ' + J(j.pieces.map(p => p.tries)));
  pass('refusals are counted once per ' + M.C.RETRY + ' s, not once per look');
}

console.log('ALL PASS');
