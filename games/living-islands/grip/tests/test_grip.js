// Locked test for the grip ledger (grip/grip_model.js). Do not edit to make a broken version pass.
// Run: node grip/tests/test_grip.js     Prints PASS: / FAIL: lines; ends "ALL PASS" (exit 0) or exits 1.
const G = require('../grip_model.js');
process.on('uncaughtException', e => { console.log('FAIL: the test crashed: ' + (e && e.message)); process.exit(1); });
let fails = 0, n = 0;
const ok = (c, m) => { n++; console.log((c ? 'PASS: ' : 'FAIL: ') + m); if (!c) fails++; };
const S = G.SHAPES, C = G.C, T = G.TOOLS;
const piece = (id, kind, extra) => Object.assign({ id, kind, place: 'rest:shore' }, S[kind], extra || {});
/* a refusal: throws 'grip refused: ...' containing `word`, and the ledger is byte for byte what it was */
function refused(L, fn, word, msg) {
  const before = G.snapshot(L); let err = null; try { fn(); } catch (e) { err = e; }
  const same = G.snapshot(L) === before;
  ok(!!err && err.refused === true && /^grip refused: /.test(err.message) && (!word || err.message.indexOf(word) >= 0) && same, msg + (err ? ' [' + err.message.slice(14, 90) + ']' : ' [NOT REFUSED]') + (same ? '' : ' [THE LEDGER CHANGED]'));
}
/* good witnesses, by tool */
const W = {
  reach: () => ({ standDist: 1.1, yawErr: .02 , unfolded: 1 }),
  seat: { grapple: () => ({ handDist: .004, alignErr: .01, jaws: [{ along: -.18, gap: .001 }, { along: .18, gap: .001 }] }),
    pinch: () => ({ handDist: .005, alignErr: .02, padGap: .13 }),
    suction: () => ({ handDist: .003, alignErr: .01, cups: [[-.1, -.07], [-.1, .07], [.1, -.07], [.1, .07]].map(q => ({ u: q[0], v: q[1], gap: .001, vac: .8 })) }),
    magnet: () => ({ handDist: .004, on: true, faceGap: .001 }) },
  lift: () => ({ slip: .001, rise: .02 }),
  carry: () => ({ slip: .001, clear: .15 }),
  lower: dest => ({ slip: .001, dest, horiz: .01 }),
  release: () => ({ bottomGap: .002, slip: .001 }),
  done: () => ({ open: true, handClear: .08, moved: 0 }),
  unfold: () => ({ still: true, yawErr: .01 })
};
function world() {
  const L = G.create();
  G.addRobot(L, { id: 'r0', payload: 25, reachMin: .5, reachMax: 1.6 }); G.addRobot(L, { id: 'r1', payload: 25, reachMin: .5, reachMax: 1.6 });
  G.addPiece(L, piece('p1', 'planks')); G.addPiece(L, piece('c1', 'rope')); G.addPiece(L, piece('g1', 'glass')); G.addPiece(L, piece('m1', 'metal'));
  return L;
}
/* walks one grip from begin to a named phase with good witnesses; returns { id, t } */
function walk(L, rid, pid, upto, dest, t0) {
  let t = t0 || 0; const tool = G.TOOL_FOR[L.pieces[pid].kind]; if (L.robots[rid].tool !== tool) G.mount(L, rid, tool, t);
  const id = G.begin(L, { robot: rid, piece: pid, t }); if (upto === 'approach') return { id, t };
  const steps = [['unfold', W.unfold()], ['reach', W.reach()], ['seat', W.seat[tool]()], ['lift', W.lift()], ['carry', W.carry()], ['lower', W.lower(dest || 'rest:intake:0')], ['release', W.release()], ['done', W.done()]];
  for (const [ph, w] of steps) { t += 2; G.advance(L, id, ph, w, t); G.audit(L); if (ph === upto) break; }
  return { id, t };
}

/* ---------------- 1. the rules table ---------------- */
ok(G.PHASES.join(',') === 'approach,unfold,reach,seat,lift,carry,lower,release,done', 'the phases are approach, unfold, reach, seat, lift, carry, lower, release, done in that order');
ok(G.TOOL_FOR.planks === 'grapple' && G.TOOL_FOR.rope === 'pinch' && G.TOOL_FOR.glass === 'suction' && G.TOOL_FOR.metal === 'magnet', 'timber takes the grapple, rope the padded gripper, glass the suction cups, metal the magnet');
{ const pl = G.plan(Object.assign({ id: 'p', com: 0 }, S.planks, { kind: 'planks' }));
  ok(pl.tool === 'grapple' && pl.points.length === 2 && Math.abs(pl.points[0].along + T.grapple.span / 2) < 1e-9 && Math.abs(pl.points[1].along - T.grapple.span / 2) < 1e-9, 'a plank: two jaw points at -0.18 m and +0.18 m from the centre of mass');
  const off = G.plan(Object.assign({ id: 'p', com: .2 }, S.planks, { kind: 'planks' })); ok(Math.abs(off.at - .2) < 1e-9 && off.points[0].along < .2 && off.points[1].along > .2, 'a plank with its weight off centre: the jaw pairs move with the centre of mass and still straddle it');
  const gl = G.plan(Object.assign({ id: 'g', com: 0, kind: 'glass' }, S.glass)); ok(gl.tool === 'suction' && gl.points.length === 4 && new Set(gl.points.map(q => q.u + ':' + q.v)).size === 4, 'a pane: four different cup points');
  const rp = G.plan(Object.assign({ id: 'c', com: 0, kind: 'rope' }, S.rope)); ok(rp.tool === 'pinch' && Math.abs(rp.close - (2 * S.rope.tube - T.pinch.squeezeMin)) < 1e-9, 'a coil: the gripper closes to the bundle thickness less the squeeze');
  const mt = G.plan(Object.assign({ id: 'm', com: 0, kind: 'metal' }, S.metal)); ok(mt.tool === 'magnet' && mt.points.length === 1, 'a drum: one magnet point on its top'); }
ok(G.holdForce(0) === T.magnet.force && G.holdForce(.005) < G.holdForce(.001) && G.holdForce(1) === 0, 'the magnet holds less with a gap and nothing far away');

/* ---------------- 2. the full chain for each kind ---------------- */
for (const [pid, kind, dest] of [['p1', 'planks', 'rest:intake:0'], ['c1', 'rope', 'rest:intake:1'], ['g1', 'glass', 'rest:intake:2'], ['m1', 'metal', 'rest:intake:3']]) {
  const L = world(), n0 = L.n; const q = walk(L, 'r0', pid, 'done', dest), g = L.grips[q.id], p = L.pieces[pid];
  ok(g.phase === 'done' && p.place === dest && p.res === null && L.robots.r0.grip === null, kind + ': the chain ends with the piece at ' + dest.slice(5) + ', free, and the robot empty-handed');
  const lines = L.log.slice(n0).filter(e => e.type === 'phase');
  ok(lines.map(e => e.phase).join(',') === G.PHASES.join(',') && lines.every(e => typeof e.cause === 'string' && e.cause.length > 10), kind + ': the log has one line per phase, each with a cause');
  ok(L.log.every((e, i) => e.n === i + 1) && L.n === L.log.length, kind + ': the log is gapless (' + L.n + ' lines)');
}
{ const L = world(); const q = walk(L, 'r0', 'p1', 'reach'); ok(L.pieces.p1.place === 'rest:shore' && L.pieces.p1.res === 'r0', 'before the tool closes the piece still lies on the shore (reserved)');
  G.advance(L, q.id, 'seat', W.seat.grapple(), q.t + 2); ok(L.pieces.p1.place === 'tool:r0' && G.counts(L).tool === 1 && G.counts(L).rest === 3, 'when the tool has closed the piece is in the tool, exactly once');
  G.advance(L, q.id, 'lift', W.lift(), q.t + 4); G.advance(L, q.id, 'carry', W.carry(), q.t + 6); G.advance(L, q.id, 'lower', W.lower('rest:heap:planks:0'), q.t + 8);
  ok(L.pieces.p1.place === 'tool:r0' && L.grips[q.id].dest === 'rest:heap:planks:0', 'while it comes down it is still in the tool');
  G.advance(L, q.id, 'release', W.release(), q.t + 10); ok(L.pieces.p1.place === 'rest:heap:planks:0' && L.robots.r0.grip === q.id, 'when it rests it belongs to the place again; the robot is not free until the tool is open and clear');
  G.advance(L, q.id, 'done', W.done(), q.t + 12); ok(L.robots.r0.grip === null && G.audit(L), 'then the robot is free'); }

/* ---------------- 3. refusals: each says why and changes nothing ---------------- */
{ const L = world();
  G.addPiece(L, piece('beam', 'planks', S.beam)); G.mount(L, 'r0', 'grapple', 0);
  refused(L, () => G.begin(L, { robot: 'r0', piece: 'beam', t: 0 }), 'two-robot beam carry', 'a 3 m beam is refused for one robot: it needs the two-robot beam carry');
  G.addPiece(L, piece('p22', 'planks', { len: 1.9, mass: 30 })); refused(L, () => G.begin(L, { robot: 'r0', piece: 'p22', t: 0 }), 'too heavy for r0', 'a plank heavier than the robot payload is refused');
  G.addPiece(L, piece('p23', 'planks', { len: 1.9, mass: 45 })); refused(L, () => G.begin(L, { robot: 'r0', piece: 'p23', t: 0 }), 'too heavy for the grapple', 'a plank heavier than the grapple takes is refused');
  G.addPiece(L, piece('p24', 'planks', { len: .4 })); refused(L, () => G.begin(L, { robot: 'r0', piece: 'p24', t: 0 }), 'too short', 'a stub too short for both jaw pairs is refused');
  G.addPiece(L, piece('p25', 'planks', { com: .5 })); refused(L, () => G.begin(L, { robot: 'r0', piece: 'p25', t: 0 }), 'centre of mass', 'a plank whose centre of mass is at its end is refused');
  G.addPiece(L, piece('p26', 'planks', { wid: .4 })); refused(L, () => G.begin(L, { robot: 'r0', piece: 'p26', t: 0 }), 'too wide', 'a plank wider than the open jaws is refused');
  refused(L, () => G.begin(L, { robot: 'r0', piece: 'c1', t: 0 }), 'needs the pinch', 'the wrong tool head is refused (rope with the grapple)');
  refused(L, () => G.begin(L, { robot: 'r0', piece: 'm1', t: 0 }), 'needs the magnet', 'the wrong tool head is refused (metal with the grapple)');
  G.addPiece(L, piece('cu', 'metal', { ferrous: false })); G.mount(L, 'r1', 'magnet', 0); refused(L, () => G.begin(L, { robot: 'r1', piece: 'cu', t: 0 }), 'not iron or steel', 'copper is refused by the magnet (ferrous only)');
  G.addPiece(L, piece('anvil', 'metal', { mass: 32 })); G.addRobot(L, { id: 'big', payload: 60, reachMin: .5, reachMax: 1.6 }); G.mount(L, 'big', 'magnet', 0); refused(L, () => G.begin(L, { robot: 'big', piece: 'anvil', t: 0 }), 'safety factor', 'a load the magnet cannot hold twice over is refused');
  G.addPiece(L, piece('gs', 'glass', { surface: 'sandy' })); G.mount(L, 'r1', 'suction', 0); refused(L, () => G.begin(L, { robot: 'r1', piece: 'gs', t: 0 }), 'sandy', 'sandy glass is refused by the suction cups');
  G.addPiece(L, piece('gt', 'glass', { len: .2, wid: .12 })); refused(L, () => G.begin(L, { robot: 'r1', piece: 'gt', t: 0 }), 'too small', 'a pane too small for four cups is refused');
  G.addPiece(L, piece('ct', 'rope', { R: .3, tube: .2 })); G.mount(L, 'r1', 'pinch', 0); refused(L, () => G.begin(L, { robot: 'r1', piece: 'ct', t: 0 }), 'too thick', 'a bundle thicker than the open gripper is refused');
  refused(L, () => G.begin(L, { robot: 'nobody', piece: 'p1', t: 0 }), 'no robot', 'an unknown robot is refused');
  refused(L, () => G.begin(L, { robot: 'r0', piece: 'nothing', t: 0 }), 'no piece', 'an unknown piece is refused');
  refused(L, () => G.begin(L, { robot: 'r0', piece: 'p1' }), 'time', 'a begin with no time is refused');
  refused(L, () => G.mount(L, 'r0', 'hammer', 0), 'no tool', 'an unknown tool head is refused');
  refused(L, () => G.mount(L, 'r0', 'grapple', 0), 'already carries', 'mounting the head it already carries is refused');
  refused(L, () => G.addPiece(L, piece('p1', 'planks')), 'already known', 'a second piece with the same id is refused');
  refused(L, () => G.addPiece(L, { id: 'x1', kind: 'cheese', mass: 1, place: 'rest:shore' }), 'kind', 'a piece of no known kind is refused');
  refused(L, () => G.addPiece(L, piece('x2', 'planks', { place: 'tool:r0' })), 'resting place', 'a piece that starts in a tool is refused');
  refused(L, () => G.addPiece(L, piece('x3', 'planks', { mass: 0 })), 'mass', 'a piece with no mass is refused');
  refused(L, () => G.addRobot(L, { id: 'r0', payload: 25, reachMin: .5, reachMax: 1.6 }), 'already known', 'a second robot with the same id is refused');
  refused(L, () => G.addRobot(L, { id: 'r9', payload: 25, reachMin: 1.6, reachMax: .5 }), 'reach', 'a robot with an upside-down reach window is refused');
  G.audit(L);
}
{ const L = world(); const a = walk(L, 'r0', 'p1', 'approach');
  G.mount(L, 'r1', 'grapple', 0);
  refused(L, () => G.begin(L, { robot: 'r1', piece: 'p1', t: 1 }), 'already taken', 'a piece another robot is going for is refused (no double take)');
  refused(L, () => G.begin(L, { robot: 'r0', piece: 'c1', t: 1 }), 'already has a grip', 'a robot with a grip in hand cannot begin another');
  refused(L, () => G.mount(L, 'r0', 'pinch', 1), 'cannot change', 'a robot cannot change its tool head with a grip in hand');
  refused(L, () => G.advance(L, a.id, 'seat', W.seat.grapple(), 5), 'the step after approach is unfold', 'a skipped phase is refused (approach straight to seat)');
  refused(L, () => G.advance(L, a.id, 'lift', W.lift(), 5), 'the step after approach', 'a skipped phase is refused (approach straight to lift)');
  refused(L, () => G.advance(L, a.id, 'reach', W.reach(), 1), 'the step after approach is unfold', 'the arm cannot reach before it has unfolded (approach straight to reach)');
  refused(L, () => G.advance(L, a.id, 'unfold', { still: false, yawErr: 0 }, 1), 'still moving', 'unfold: a robot that is still moving keeps its arm folded');
  refused(L, () => G.advance(L, a.id, 'unfold', { yawErr: 0 }, 1), 'still moving', 'unfold: a missing standing-still measurement is refused');
  refused(L, () => G.advance(L, a.id, 'unfold', { still: true, yawErr: .2 }, 1), 'turned', 'unfold: a robot that has not turned to the piece is refused');
  refused(L, () => G.advance(L, a.id, 'unfold', { still: true }, 1), 'turned', 'unfold: a missing heading is refused');
  ok(L.grips[a.id].phase === 'approach', 'refused unfolds change nothing');
  G.advance(L, a.id, 'unfold', { still: true, yawErr: -.12 }, 1); ok(L.grips[a.id].phase === 'unfold' && /unfolds/.test(L.log[L.log.length - 1].cause), 'unfold: standing still at the edge of the heading window is accepted and logged');
  refused(L, () => G.advance(L, a.id, 'reach', { standDist: 1.1, yawErr: 0, unfolded: .9 }, 2), 'not unfolded', 'reach: a half unfolded arm is refused');
  refused(L, () => G.advance(L, a.id, 'reach', { standDist: 1.1, yawErr: 0 }, 2), 'not unfolded', 'reach: a missing unfold measurement is refused');
  refused(L, () => G.advance(L, 'g99', 'reach', W.reach(), 5), 'no grip', 'an unknown grip is refused');
  refused(L, () => G.advance(L, a.id, 'reach', W.reach(), -5), 'backwards', 'time running backwards is refused');
  refused(L, () => G.advance(L, a.id, 'reach', W.reach()), 'backwards', 'a step with no time is refused');
  /* reach */
  refused(L, () => G.advance(L, a.id, 'reach', { standDist: 1.61, yawErr: 0 }, 2), 'out of reach', 'reach: a grip point 1 cm beyond the reach is refused');
  refused(L, () => G.advance(L, a.id, 'reach', { standDist: .49, yawErr: 0 }, 2), 'too close', 'reach: a grip point under the robot is refused');
  refused(L, () => G.advance(L, a.id, 'reach', { standDist: 1.1, yawErr: .2 }, 2), 'turned', 'reach: a robot that has not turned to the piece is refused');
  refused(L, () => G.advance(L, a.id, 'reach', { standDist: 1.1, yawErr: -.2 }, 2), 'turned', 'reach: turned too far the other way is refused');
  refused(L, () => G.advance(L, a.id, 'reach', { yawErr: 0 }, 2), 'no measured distance', 'reach: a missing distance is refused');
  refused(L, () => G.advance(L, a.id, 'reach', { standDist: NaN, yawErr: 0 }, 2), 'no measured distance', 'reach: a NaN distance is refused');
  refused(L, () => G.advance(L, a.id, 'reach', { standDist: 1.1 }, 2), 'turned', 'reach: a missing heading is refused');
  G.advance(L, a.id, 'reach', { standDist: 1.6, yawErr: -.1, unfolded: .95 }, 2); ok(L.grips[a.id].phase === 'reach', 'reach: the edge of the window (1.60 m, 0.10 rad) is accepted');
  /* seat: the grapple */
  const sg = W.seat.grapple, tw = (f) => { const w = sg(); f(w); return w; };
  refused(L, () => G.advance(L, a.id, 'seat', sg(), 2.5), 'time to close', 'seat: a tool that closed in half a second is refused (no instant grip)');
  refused(L, () => G.advance(L, a.id, 'seat', tw(w => { w.handDist = .03; }), 4), 'not on the grip point', 'seat: a hand 3 cm from the grip point is refused');
  refused(L, () => G.advance(L, a.id, 'seat', tw(w => { delete w.handDist; }), 4), 'not measured', 'seat: a hand distance that was not measured is refused');
  refused(L, () => G.advance(L, a.id, 'seat', tw(w => { w.alignErr = .3; }), 4), 'lined up', 'seat: a grapple across the plank is refused');
  refused(L, () => G.advance(L, a.id, 'seat', tw(w => { w.alignErr = -.3; }), 4), 'lined up', 'seat: a grapple across the plank the other way is refused');
  refused(L, () => G.advance(L, a.id, 'seat', tw(w => { w.jaws[1].gap = .01; }), 4), 'not touching', 'seat: one jaw pair 1 cm open is refused');
  refused(L, () => G.advance(L, a.id, 'seat', tw(w => { w.jaws[0].gap = .01; }), 4), 'not touching', 'seat: the other jaw pair 1 cm open is refused');
  refused(L, () => G.advance(L, a.id, 'seat', tw(w => { w.jaws.pop(); }), 4), 'two jaw pairs', 'seat: one jaw pair alone is refused');
  refused(L, () => G.advance(L, a.id, 'seat', tw(w => { w.jaws[0].along = .1; w.jaws[1].along = .46; }), 4), 'centre of mass', 'seat: both jaw pairs on one side of the centre of mass is refused (it would tip out)');
  refused(L, () => G.advance(L, a.id, 'seat', tw(w => { w.jaws[0].along = -.46; w.jaws[1].along = -.1; }), 4), 'centre of mass', 'seat: both jaw pairs on the other side is refused');
  refused(L, () => G.advance(L, a.id, 'seat', tw(w => { w.jaws[0].along = -.69; w.jaws[1].along = .2; }), 4), 'off the end', 'seat: a jaw pair off the end of the timber is refused');
  G.advance(L, a.id, 'seat', sg(), 2 + T.grapple.closeT); ok(L.pieces.p1.place === 'tool:r0', 'seat: accepted exactly when the closing time has passed');
  /* lift */
  refused(L, () => G.advance(L, a.id, 'lift', W.lift(), 2 + T.grapple.closeT + .05), 'settled', 'lift: a lift in the same instant as the grip is refused');
  refused(L, () => G.advance(L, a.id, 'lift', { slip: .02, rise: .02 }, 6), 'slipping', 'lift: a piece slipping 2 cm in the tool is refused');
  refused(L, () => G.advance(L, a.id, 'lift', { rise: .02 }, 6), 'slipping', 'lift: a slip that was not measured is refused');
  refused(L, () => G.advance(L, a.id, 'lift', { slip: 0, rise: .005 }, 6), 'not left', 'lift: a piece that has not left its support is refused');
  G.advance(L, a.id, 'lift', W.lift(), 6);
  /* carry */
  refused(L, () => G.advance(L, a.id, 'carry', { slip: 0, clear: .09 }, 7), 'not clear', 'carry: 9 cm clear of the ground is refused (10 cm needed before the robot walks)');
  refused(L, () => G.advance(L, a.id, 'carry', { slip: 0 }, 7), 'not clear', 'carry: a clearance that was not measured is refused');
  refused(L, () => G.advance(L, a.id, 'carry', { slip: .05, clear: .2 }, 7), 'slipping', 'carry: a slipping piece is refused');
  G.advance(L, a.id, 'carry', { slip: 0, clear: .10 }, 7); ok(L.grips[a.id].phase === 'carry' && C.LIFT_CLEAR === .10, 'carry: exactly 10 cm clear is accepted');
  /* lower */
  const b = walk(L, 'r1', 'c1', 'done', 'rest:intake:0', 0);
  refused(L, () => G.advance(L, a.id, 'lower', W.lower('rest:intake:0'), 9), 'already holds', 'lower: a place that already holds a piece is refused');
  refused(L, () => G.advance(L, a.id, 'lower', { slip: 0, dest: 'rest:intake:1', horiz: .06 }, 9), 'not over its place', 'lower: 6 cm off the mark is refused');
  refused(L, () => G.advance(L, a.id, 'lower', { slip: 0, dest: 'rest:intake:1' }, 9), 'not over its place', 'lower: a position that was not measured is refused');
  refused(L, () => G.advance(L, a.id, 'lower', { slip: 0, horiz: 0 }, 9), 'no destination', 'lower: no destination is refused');
  refused(L, () => G.advance(L, a.id, 'lower', { slip: 0, dest: 'tool:r1', horiz: 0 }, 9), 'no destination', 'lower: another robot\'s tool is not a destination');
  refused(L, () => G.advance(L, a.id, 'lower', { slip: .03, dest: 'rest:intake:1', horiz: 0 }, 9), 'slipping', 'lower: a slipping piece is refused');
  G.advance(L, a.id, 'lower', W.lower('rest:intake:1'), 9);
  /* release */
  refused(L, () => G.advance(L, a.id, 'release', { bottomGap: .05, slip: 0 }, 10), 'not resting', 'release: letting go 5 cm above the support is refused (no drop)');
  refused(L, () => G.advance(L, a.id, 'release', { bottomGap: -.05, slip: 0 }, 10), 'not resting', 'release: a piece pushed 5 cm into its support is refused');
  refused(L, () => G.advance(L, a.id, 'release', { slip: 0 }, 10), 'not resting', 'release: a rest that was not measured is refused');
  refused(L, () => G.advance(L, a.id, 'release', { bottomGap: 0, slip: .04 }, 10), 'slipped', 'release: a piece that slipped on the way down is refused');
  G.advance(L, a.id, 'release', W.release(), 10); ok(L.pieces.p1.place === 'rest:intake:1', 'release: the piece belongs to the intake slot again');
  /* done */
  refused(L, () => G.advance(L, a.id, 'done', W.done(), 10.1), 'time to open', 'done: a tool that opened in a tenth of a second is refused');
  refused(L, () => G.advance(L, a.id, 'done', { open: false, handClear: .1, moved: 0 }, 12), 'still closed', 'done: a tool still closed is refused');
  refused(L, () => G.advance(L, a.id, 'done', { open: true, handClear: .01, moved: 0 }, 12), 'not left', 'done: a hand still on the piece is refused');
  refused(L, () => G.advance(L, a.id, 'done', { open: true, handClear: .1, moved: .05 }, 12), 'moved', 'done: a piece dragged 5 cm by the opening tool is refused');
  refused(L, () => G.advance(L, a.id, 'done', { open: true, handClear: .1 }, 12), 'moved', 'done: an unmeasured move is refused');
  G.advance(L, a.id, 'done', W.done(), 12);
  refused(L, () => G.advance(L, a.id, 'reach', W.reach(), 13), 'nothing', 'a finished grip takes no more steps');
  ok(G.audit(L) && G.counts(L).rest === 4 && G.counts(L).tool === 0, 'after two full grips: four pieces at rest, none in a tool, audit clean');
}
/* seat witnesses of the other three tools */
{ const L = world(); const a = walk(L, 'r0', 'c1', 'reach'), sp = W.seat.pinch;
  refused(L, () => G.advance(L, a.id, 'seat', Object.assign(sp(), { padGap: .14 }), 5), 'not squeezing', 'pinch: pads only touching (no squeeze) are refused');
  refused(L, () => G.advance(L, a.id, 'seat', Object.assign(sp(), { padGap: .2 }), 5), 'not squeezing', 'pinch: an open gripper is refused');
  refused(L, () => G.advance(L, a.id, 'seat', Object.assign(sp(), { padGap: .05 }), 5), 'crushing', 'pinch: crushing the rope is refused');
  refused(L, () => G.advance(L, a.id, 'seat', { handDist: .005, alignErr: .02 }, 5), 'measured', 'pinch: an opening that was not measured is refused');
  refused(L, () => G.advance(L, a.id, 'seat', Object.assign(sp(), { alignErr: .5 }), 5), 'lined up', 'pinch: jaws along the rope instead of across it are refused');
  refused(L, () => G.advance(L, a.id, 'seat', sp(), a.t + .3), 'time to close', 'pinch: closing in 0.3 s is refused');
  G.advance(L, a.id, 'seat', sp(), 5); ok(L.pieces.c1.place === 'tool:r0', 'pinch: a squeezed bundle is held'); }
{ const L = world(); const a = walk(L, 'r0', 'g1', 'reach'), ss = W.seat.suction, tw = f => { const w = ss(); f(w); return w; };
  refused(L, () => G.advance(L, a.id, 'seat', tw(w => { w.cups[2].vac = .3; }), 5), 'not sealed', 'suction: one cup that has not sealed is refused');
  refused(L, () => G.advance(L, a.id, 'seat', tw(w => { w.cups[0].vac = .59; }), 5), 'not sealed', 'suction: a cup just under the vacuum threshold is refused');
  refused(L, () => G.advance(L, a.id, 'seat', tw(w => { w.cups[1].gap = .01; }), 5), 'not on the glass', 'suction: a cup 1 cm off the glass is refused');
  refused(L, () => G.advance(L, a.id, 'seat', tw(w => { w.cups.pop(); }), 5), 'four cups', 'suction: three cups are refused');
  refused(L, () => G.advance(L, a.id, 'seat', tw(w => { w.cups.forEach(q => { q.u += .1; }); }), 5), 'edge', 'suction: cups over the edge of the pane are refused');
  refused(L, () => G.advance(L, a.id, 'seat', tw(w => { w.cups.forEach(q => { q.v += .05; }); }), 5), 'edge', 'suction: cups over the side edge of the pane are refused');
  refused(L, () => G.advance(L, a.id, 'seat', tw(w => { w.cups.forEach(q => { q.u = q.u * .2 + .1; }); }), 5), 'centre of mass', 'suction: four cups all beside the centre of mass are refused');
  refused(L, () => G.advance(L, a.id, 'seat', tw(w => { w.cups.forEach(q => { q.v = Math.abs(q.v) * .5 + .01; }); }), 5), 'centre of mass', 'suction: four cups all on one side of the centre line are refused');
  refused(L, () => G.advance(L, a.id, 'seat', tw(w => { w.alignErr = .4; }), 5), 'lined up', 'suction: a head turned on the pane is refused');
  G.advance(L, a.id, 'seat', tw(w => { w.cups.forEach(q => { q.vac = T.suction.vacMin; }); }), 5); ok(L.pieces.g1.place === 'tool:r0', 'suction: four sealed cups at the threshold hold the pane'); }
{ const L = world(); const a = walk(L, 'r0', 'm1', 'reach'), sm = W.seat.magnet;
  refused(L, () => G.advance(L, a.id, 'seat', Object.assign(sm(), { on: false }), 5), 'not switched on', 'magnet: a magnet that is off is refused');
  refused(L, () => G.advance(L, a.id, 'seat', Object.assign(sm(), { faceGap: .02 }), 5), 'not on the metal', 'magnet: a disc 2 cm off the drum is refused');
  refused(L, () => G.advance(L, a.id, 'seat', { handDist: .004, on: true }, 5), 'not measured', 'magnet: a gap that was not measured is refused');
  refused(L, () => G.advance(L, a.id, 'seat', sm(), a.t + .1), 'time to close', 'magnet: switching and holding in 0.1 s is refused');
  G.advance(L, a.id, 'seat', Object.assign(sm(), { alignErr: 2 }), 5); ok(L.pieces.m1.place === 'tool:r0', 'magnet: a round drum needs no line-up; it is held'); }
{ const L = G.create(); G.addRobot(L, { id: 'r0', payload: 60, reachMin: .5, reachMax: 1.6 }); G.addPiece(L, piece('hv', 'metal', { mass: 28 })); const a = walk(L, 'r0', 'hv', 'reach');
  refused(L, () => G.advance(L, a.id, 'seat', { handDist: .004, on: true, faceGap: .004 }, 5), 'does not hold', 'magnet: a heavy drum with a 4 mm gap is refused (not enough force), though the same gap holds a light one');
  G.advance(L, a.id, 'seat', { handDist: .004, on: true, faceGap: 0 }, 5); ok(L.pieces.hv.place === 'tool:r0', 'magnet: the same heavy drum with no gap is held'); }

/* the arm measured again (display scale changed): only with an empty hand, and the new window is the one that counts */
{ const L = world(); G.setReach(L, 'r0', .6, 2.0, 0); const a = walk(L, 'r0', 'p1', 'unfold');
  refused(L, () => G.setReach(L, 'r0', .5, 1.6, 1), 'holding', 'the reach cannot be measured again with a grip in hand');
  refused(L, () => G.setReach(L, 'r1', 1.6, .5, 1), 'reach window', 'an upside-down reach window is refused when measured again');
  refused(L, () => G.setReach(L, 'nobody', .5, 1.6, 1), 'no robot', 'measuring an unknown robot is refused');
  refused(L, () => G.advance(L, a.id, 'reach', { standDist: .55, yawErr: 0 }, 2), 'too close', 'after measuring again the new near limit counts (0.55 m is now too close)');
  G.advance(L, a.id, 'reach', { standDist: 1.9, yawErr: 0, unfolded: 1 }, 2); ok(L.grips[a.id].phase === 'reach' && /measured again/.test(L.log.filter(e => e.type === 'robot').pop().cause), 'after measuring again the new far limit counts (1.90 m is reached) and the log says so'); }

/* ---------------- 4. a witness is never written to; the ledger keeps its own copy ---------------- */
{ const L = world(); const a = walk(L, 'r0', 'p1', 'reach'); const w = W.seat.grapple(); Object.freeze(w); Object.freeze(w.jaws); w.jaws.forEach(Object.freeze);
  G.advance(L, a.id, 'seat', w, 5); const kept = L.grips[a.id].w.seat; ok(kept !== w && kept.jaws !== w.jaws && kept.jaws[0].along === -.18, 'the ledger keeps its own copy of a witness and never writes to the one it is given'); }

/* ---------------- 5. snapshot and restore after every step give the same end ---------------- */
{ const run = (snapEach) => { let L = world(); const hop = () => { if (snapEach) L = G.restore(G.snapshot(L)); };
    let t = 0; for (const [rid, pid, dest] of [['r0', 'p1', 'rest:intake:0'], ['r1', 'g1', 'rest:intake:1'], ['r0', 'm1', 'rest:heap:metal:0'], ['r1', 'c1', 'rest:heap:rope:0']]) {
      const tool = G.TOOL_FOR[L.pieces[pid].kind]; if (L.robots[rid].tool !== tool) { G.mount(L, rid, tool, t); hop(); }
      const id = G.begin(L, { robot: rid, piece: pid, t }); hop();
      for (const [ph, w] of [['unfold', W.unfold()], ['reach', W.reach()], ['seat', W.seat[tool]()], ['lift', W.lift()], ['carry', W.carry()], ['lower', W.lower(dest)], ['release', W.release()], ['done', W.done()]]) { t += 2; G.advance(L, id, ph, w, t); hop(); G.audit(L); } }
    return G.snapshot(L); };
  const a = run(false), b = run(true); ok(a === b, 'four grips with a save and restore after every single step end byte for byte the same as without');
  const L = G.restore(a); ok(L.n === L.log.length && L.n === 2 + 4 + 4 + 4 * 9, 'the restored log has every line: 2 robots, 4 pieces, 4 tool mounts, 4 grips of 9 lines (' + L.n + ')'); }
{ let threw = 0; for (const s of ['{}', 'null', '{"v":2}', '[]']) { try { G.restore(s); } catch (e) { threw++; } } ok(threw === 4, 'restore refuses things that are not a grip ledger'); }

/* ---------------- 6. the audit catches a ledger that was tampered with ---------------- */
{ const tamper = (f, word, msg) => { const L = world(); const a = walk(L, 'r0', 'p1', 'carry'); walk(L, 'r1', 'c1', 'done', 'rest:intake:0'); f(L, a); let e = null; try { G.audit(L); } catch (x) { e = x; } ok(!!e && /^grip audit: /.test(e.message) && e.message.indexOf(word) >= 0, 'audit: ' + msg + (e ? '' : ' [NOT CAUGHT]')); };
  tamper(L => { L.log.splice(3, 1); }, 'log', 'a log line removed is caught');
  tamper(L => { L.log[4].n = 99; }, 'gap', 'a log line renumbered is caught');
  tamper(L => { L.pieces.p1.place = 'rest:shore'; }, 'phase', 'a carried piece written back to the shore is caught');
  tamper(L => { L.pieces.g1.place = 'tool:r0'; }, 'two pieces', 'a second piece in one tool is caught');
  tamper(L => { L.pieces.g1.place = 'tool:r1'; }, 'no grip', 'a piece in a tool with no grip is caught');
  tamper(L => { L.pieces.g1.place = 'rest:intake:0'; }, 'two pieces lie', 'two pieces on one intake slot is caught');
  tamper(L => { L.pieces.m1.place = 'limbo'; }, 'nowhere', 'a piece that is nowhere is caught');
  tamper(L => { L.pieces.m1.res = 'r1'; }, 'reserved by nobody', 'a reservation with no grip is caught');
  tamper(L => { L.robots.r0.grip = null; }, 'no grip', 'a robot that forgot its grip is caught');
  tamper(L => { L.robots.r0.tool = 'magnet'; }, 'tool it does not carry', 'a tool head swapped under a grip is caught');
  tamper((L, a) => { delete L.grips[a.id]; }, 'grip', 'a deleted grip record is caught');
  tamper((L, a) => { L.grips[a.id].phase = 'done'; }, 'grip', 'an open grip marked done is caught');
  tamper(L => { L.robots.r1.grip = 'g1'; }, 'not its own', 'a robot pointing at another robot\'s grip is caught');
  tamper(L => { L.pieces.p1.res = null; }, 'not reserved', 'a held piece with no reservation is caught');
  tamper(L => { L.n++; }, 'counter', 'a log counter that ran ahead is caught');
  tamper(L => { delete L.grips.g2; }, 'missing', 'a finished grip record removed is caught');
  { const L = world(); walk(L, 'r0', 'p1', 'approach'); L.robots.r0.grip = null; L.pieces.p1.res = null; let e = null; try { G.audit(L); } catch (x) { e = x; } ok(!!e && /open but its robot/.test(e.message), 'audit: an open grip nobody holds is caught'); }
  { const L = world(); walk(L, 'r0', 'p1', 'carry'); const o = JSON.parse(G.snapshot(L)); o.pieces.p1.place = 'rest:shore'; let e = null; try { G.restore(JSON.stringify(o)); } catch (x) { e = x; } ok(!!e && /^grip audit: /.test(e.message), 'restore audits what it loads: a saved ledger with a carried piece written back to the shore is refused'); } }

/* ---------------- 7. every phase has a cause with the measured numbers in it ---------------- */
{ const L = world(); walk(L, 'r0', 'm1', 'done', 'rest:intake:2'); const by = {}; L.log.filter(e => e.type === 'phase').forEach(e => { by[e.phase] = e.cause; });
  ok(/1\.10 m/.test(by.reach) && /N/.test(by.seat) && /20 mm/.test(by.lift) && /15 cm/.test(by.carry) && /intake:2/.test(by.lower) && /2 mm/.test(by.release) && /8 cm/.test(by.done), 'the causes carry the measured numbers (reach 1.10 m, lift 20 mm, clear 15 cm, rest 2 mm, hand 8 cm clear)');
  ok(L.log.filter(e => e.type === 'phase').every((e, i, a) => i === 0 || e.t >= a[i - 1].t), 'the phase times never run backwards'); }

/* ---- the crab's own claws ---- */
{ const L = G.create(); G.addRobot(L, { id: 'cr', payload: 25, reachMin: .5, reachMax: 2.6, claws: 2 }); G.addRobot(L, { id: 'one', payload: 25, reachMin: .5, reachMax: 2.6, claws: 1 }); G.addRobot(L, { id: 'no', payload: 25, reachMin: .5, reachMax: 2.6 });
  G.addPiece(L, piece('p1', 'planks')); G.addPiece(L, piece('p2', 'planks', { mass: 22 })); G.addPiece(L, piece('c1', 'rope')); G.addPiece(L, piece('c2', 'rope', { tube: .1 })); G.addPiece(L, piece('g1', 'glass'));
  refused(L, () => G.addRobot(L, { id: 'x', payload: 25, reachMin: .5, reachMax: 1, claws: 3 }), 'claws is', 'a robot with three claws is refused');
  refused(L, () => G.begin(L, { robot: 'no', piece: 'p1', tool: 'claws', t: 0 }), 'has not the claws', 'claws: a robot with no claws cannot use them');
  refused(L, () => G.begin(L, { robot: 'one', piece: 'p1', tool: 'claws', t: 0 }), 'has not the claws', 'claws: one claw is not enough for a timber');
  refused(L, () => G.begin(L, { robot: 'cr', piece: 'g1', tool: 'claws', t: 0 }), 'does not take glass', 'claws: glass is not taken in the claws');
  refused(L, () => G.begin(L, { robot: 'cr', piece: 'p1', tool: 'grapple', t: 0 }), 'not a claw grip', 'a tool head cannot be named as a claw grip');
  refused(L, () => G.begin(L, { robot: 'cr', piece: 'p2', tool: 'claws', t: 0 }), 'too heavy for the claws', 'claws: a timber over the claw limit is refused');
  refused(L, () => G.begin(L, { robot: 'cr', piece: 'c2', tool: 'claw', t: 0 }), 'too thick for the open claw', 'claw: a bundle thicker than the open claw is refused');
  const id = G.begin(L, { robot: 'cr', piece: 'p1', tool: 'claws', t: 0 }); ok(L.grips[id].tool === 'claws' && L.robots.cr.tool === null, 'claws: the grip begins with no tool head mounted');
  G.advance(L, id, 'unfold', W.unfold(), 1); G.advance(L, id, 'reach', W.reach(), 2);
  const len = L.pieces.p1.len, cw = () => ({ handDist: .005, alignErr: .01, jaws: [{ along: -len / 2, gap: .001 }, { along: len / 2, gap: .002 }], level: .01 }), tw = f => { const w = cw(); f(w); return w; };
  refused(L, () => G.advance(L, id, 'seat', tw(w => { w.jaws[1].gap = .02; }), 4), 'not pressing', 'claws: a claw 20 mm off the end is refused');
  refused(L, () => G.advance(L, id, 'seat', tw(w => { w.jaws[0].gap = -.02; }), 4), 'not pressing', 'claws: a claw pushed 20 mm into the timber is refused');
  refused(L, () => G.advance(L, id, 'seat', tw(w => { w.jaws.pop(); }), 4), 'both claws', 'claws: one claw measured is refused');
  refused(L, () => G.advance(L, id, 'seat', tw(w => { w.jaws[1].along = -len / 2; }), 4), 'two ends', 'claws: both claws on the same end is refused');
  refused(L, () => G.advance(L, id, 'seat', tw(w => { w.jaws[1].along = len / 2 - .1; }), 4), 'two ends', 'claws: a claw on the side, not the end, is refused');
  refused(L, () => G.advance(L, id, 'seat', tw(w => { w.level = .05; }), 4), 'not level', 'claws: claws 50 mm out of level are refused');
  refused(L, () => G.advance(L, id, 'seat', tw(w => { delete w.level; }), 4), 'not level', 'claws: a missing level measurement is refused');
  refused(L, () => G.advance(L, id, 'seat', tw(w => { w.alignErr = .3; }), 4), 'lined up', 'claws: a timber not square to the claws is refused');
  refused(L, () => G.advance(L, id, 'seat', cw(), 2.1), 'time to close', 'claws: closing takes its time');
  let tc = 10; ok(L.pieces.p1.place === 'rest:shore', 'claws: refused seats change nothing');
  G.advance(L, id, 'seat', cw(), 4); ok(L.pieces.p1.place === 'tool:cr' && /level/.test(L.log[L.log.length - 1].cause), 'claws: both claws on the ends, level: the timber is in the claws');
  { const L2 = G.create(); G.addRobot(L2, { id: 'cr', payload: 25, reachMin: .5, reachMax: 2.6, claws: 2 }); G.addPiece(L2, piece('pc', 'planks', { com: .68 })); const i2 = G.begin(L2, { robot: 'cr', piece: 'pc', tool: 'claws', t: 0 }); G.advance(L2, i2, 'unfold', W.unfold(), 1); G.advance(L2, i2, 'reach', W.reach(), 2); const l2 = L2.pieces.pc.len;
    refused(L2, () => G.advance(L2, i2, 'seat', { handDist: .005, alignErr: 0, jaws: [{ along: -l2 / 2, gap: 0 }, { along: l2 / 2, gap: 0 }], level: 0 }, 4), 'centre of mass', 'claws: a centre of mass at the very end is refused'); }
  for (const [ph, w] of [['lift', W.lift()], ['carry', W.carry()], ['lower', W.lower('rest:heap:planks:0')], ['release', W.release()], ['done', W.done()]]) { tc += 2; G.advance(L, id, ph, w, tc); } G.audit(L);
  ok(L.pieces.p1.place === 'rest:heap:planks:0' && !L.robots.cr.grip, 'claws: the whole grip runs to done and the audit passes');
  const ic = G.begin(L, { robot: 'one', piece: 'c1', tool: 'claw', t: 30 }); G.advance(L, ic, 'unfold', W.unfold(), 31); G.advance(L, ic, 'reach', W.reach(), 32);
  refused(L, () => G.advance(L, ic, 'seat', { handDist: .005, alignErr: 0, padGap: .16 }, 34), 'not squeezing', 'claw: an open pincer does not hold the rope');
  refused(L, () => G.advance(L, ic, 'seat', { handDist: .005, alignErr: 0, padGap: .05 }, 34), 'crushing', 'claw: a crushing pincer is refused');
  G.advance(L, ic, 'seat', { handDist: .005, alignErr: 0, padGap: .13 }, 34); ok(L.pieces.c1.place === 'tool:one', 'claw: one claw squeezes the coil and holds it');
  const snap = G.snapshot(L), L3 = G.restore(snap); G.audit(L3); ok(L3.robots.cr.claws === 2 && L3.grips[ic].tool === 'claw', 'claws survive snapshot and restore'); }
/* ---- LEAVE: a robot called off a piece it was only walking to; nothing touched, nobody barred ---- */
{ const L = G.create(); G.addRobot(L, { id: 'a', payload: 25, reachMin: .3, reachMax: 1.4 }); G.addPiece(L, piece('g1', 'glass', { surface: 'clean' })); G.mount(L, 'a', 'suction', 0);
  const ga = G.begin(L, { robot: 'a', piece: 'g1', t: 1 }), n0 = L.log.length;
  refused(L, () => G.leave(L, ga, '', 2), 'reason', 'leave: the reason must be named');
  refused(L, () => G.leave(L, ga, 'its charge is low', 0), 'backwards', 'leave: time must not run backwards');
  const cause = G.leave(L, ga, 'its charge is low', 2);
  ok(/a leaves g1 before its tool was out \(its charge is low\)/.test(cause), 'leave: the cause names robot, piece and reason');
  ok(L.pieces.g1.place === 'rest:shore' && L.pieces.g1.res === null && L.robots.a.grip === null && L.grips[ga].phase === 'left' && !(L.pieces.g1.barred || []).length, 'leave: the piece lies where it lay, free; the robot is free; nobody is barred');
  ok(L.log.length === n0 + 1 && L.log[L.log.length - 1].phase === 'left' && L.log[L.log.length - 1].piece === 'g1', 'leave: it is in the log');
  ok(G.audit(L) === true && G.counts(L).gaveUp === 0, 'leave: the audit passes; it is not a give-up');
  refused(L, () => G.leave(L, ga, 'again', 3), 'cannot be left', 'leave: not twice');
  const gb = G.begin(L, { robot: 'a', piece: 'g1', t: 4 }); ok(L.pieces.g1.res === 'a' && L.robots.a.grip === gb, 'leave: the same robot may come back for the piece');
  G.advance(L, gb, 'unfold', { still: true, yawErr: 0 }, 5);
  refused(L, () => G.leave(L, gb, 'its charge is low', 6), 'cannot be left', 'leave: once the tool is out the grip ends by done or by a counted give-up, not by leaving');
  ok(L.robots.a.grip === gb && L.pieces.g1.res === 'a', 'leave: a refused leave changes nothing');
  const L2 = G.restore(G.snapshot(L)); ok(L2.grips[ga].phase === 'left' && G.audit(L2) === true, 'leave: survives snapshot and restore'); }
/* ---- GIVE UP: a robot that cannot close on a piece lets it lie; it is barred for that robot and tool, free for another ---- */
{ const L = G.create(); G.addRobot(L, { id: 'a', payload: 25, reachMin: .3, reachMax: 1.4 }); G.addRobot(L, { id: 'b', payload: 25, reachMin: .3, reachMax: 1.4 });
  G.addPiece(L, piece('g1', 'glass', { surface: 'clean' })); G.addPiece(L, piece('g2', 'glass', { surface: 'clean' }));
  G.mount(L, 'a', 'suction', 0); G.mount(L, 'b', 'suction', 0);
  const ga = G.begin(L, { robot: 'a', piece: 'g1', t: 1 }), good = () => ({ tries: 3, open: true, handClear: .08, moved: 0, why: 'a cup is not on the glass' }), but = o => Object.assign(good(), o);
  refused(L, () => G.giveUp(L, ga, but({ tries: 2 }), 5), 'not tried often enough', 'give up: two tries are not enough');
  refused(L, () => G.giveUp(L, ga, but({ tries: undefined }), 5), 'not tried often enough', 'give up: the tries must be counted');
  refused(L, () => G.giveUp(L, ga, but({ open: false }), 5), 'still shut', 'give up: a closed tool may not leave');
  refused(L, () => G.giveUp(L, ga, but({ handClear: .01 }), 5), 'backed off', 'give up: the tool must be clear of the piece');
  refused(L, () => G.giveUp(L, ga, but({ moved: .05 }), 5), 'moved', 'give up: a piece the tries moved is not just left');
  refused(L, () => G.giveUp(L, ga, but({ why: '' }), 5), 'reason', 'give up: the last refusal must be named');
  refused(L, () => G.giveUp(L, ga, good(), 0), 'backwards', 'give up: time must not run backwards');
  const before = G.counts(L);
  const cause = G.giveUp(L, ga, good(), 5), after = G.counts(L);
  ok(/gives g1 up after 3 tries with the suction \(a cup is not on the glass\)/.test(cause), 'give up: the cause names robot, piece, tries, tool and the refusal');
  ok(L.pieces.g1.place === 'rest:shore' && L.pieces.g1.res === null && L.robots.a.grip === null && L.grips[ga].phase === 'gaveup', 'give up: the piece lies where it lay, free; the robot is free');
  ok(after.total === before.total && after.rest === before.rest && after.tool === 0 && after.gaveUp === 1 && after.barred.join() === 'g1', 'give up: the counts balance and the barred piece is named');
  ok(L.log[L.log.length - 1].phase === 'gaveup' && L.log[L.log.length - 1].piece === 'g1', 'give up: it is in the log');
  ok(G.audit(L) === true, 'give up: the audit passes');
  refused(L, () => G.begin(L, { robot: 'a', piece: 'g1', t: 6 }), 'gave g1 up', 'give up: the same robot with the same tool is not sent again');
  refused(L, () => G.giveUp(L, ga, good(), 7), 'cannot be given up', 'give up: not twice');
  const gb = G.begin(L, { robot: 'b', piece: 'g1', t: 8 }); ok(L.pieces.g1.res === 'b', 'give up: another robot may take the piece');
  G.advance(L, gb, 'unfold', { still: true, yawErr: 0 }, 9); G.advance(L, gb, 'reach', W.reach(), 10); G.advance(L, gb, 'seat', W.seat.suction(), 12);
  refused(L, () => G.giveUp(L, gb, good(), 13), 'cannot be given up', 'give up: a piece in the tool cannot be given up, it must be set down');
  const g2 = G.begin(L, { robot: 'a', piece: 'g2', t: 14 }); ok(!!g2, 'give up: the robot that gave up takes other pieces');
  const L2 = G.restore(G.snapshot(L)); ok(L2.pieces.g1.barred.length === 1 && G.counts(L2).gaveUp === 1, 'give up: survives snapshot and restore');
  const bad1 = JSON.parse(G.snapshot(L)); bad1.pieces.g1.barred[0].tool = 'magnet'; let e1 = null; try { G.audit(bad1); } catch (e) { e1 = e; } ok(e1 && /barred with no given-up grip/.test(e1.message), 'give up: the audit catches a bar with no grip behind it');
  const bad2 = JSON.parse(G.snapshot(L)); bad2.pieces.g1.barred = []; let e2 = null; try { G.audit(bad2); } catch (e) { e2 = e; } ok(e2 && /not barred/.test(e2.message), 'give up: the audit catches a given-up grip whose piece is not barred');
  const bad3 = JSON.parse(G.snapshot(L)); bad3.robots.a.grip = ga; let e3 = null; try { G.audit(bad3); } catch (e) { e3 = e; } ok(!!e3, 'give up: the audit catches a robot that still points at a given-up grip'); }
/* ---------------- the refused lower and the ground place at the heap's edge (g-grip-slot) ----------------
   a place that already holds a piece refuses a lower for ever; the page then sets the piece down on its own named ground place beside the heap (rest:edge:<kind>:<id>), which is a real place of the ledger */
{
  const L = world(), G2 = G;
  G.addPiece(L, piece('c2', 'rope', { place: 'rest:heap:rope:4' }));
  const a = walk(L, 'r0', 'c1', 'carry', 'rest:heap:rope:4');
  let n = 0; for (let i = 0; i < 5; i++) { refused(L, () => G.advance(L, a.id, 'lower', W.lower('rest:heap:rope:4'), 20 + i), 'already holds', 'edge: a lower onto an occupied heap slot is refused every time (try ' + (i + 1) + ')'); n++; }
  ok(L.grips[a.id].phase === 'carry' && L.pieces.c1.place === 'tool:r0' && L.pieces.c1.res === 'r0', 'edge: after the refusals the piece is still in the tool, nothing moved or lost');
  const edge = 'rest:edge:rope:c1'; G.advance(L, a.id, 'lower', W.lower(edge), 30); ok(L.grips[a.id].dest === edge, 'edge: the tool lowers the piece onto its own named ground place ' + edge);
  G.advance(L, a.id, 'release', W.release(), 32); G.advance(L, a.id, 'done', W.done(), 34); G.audit(L);
  ok(L.pieces.c1.place === edge && L.pieces.c1.res === null && L.robots.r0.grip === null && G.counts(L).total === 5, 'edge: the piece lies at the named place, free, nothing lost, nothing made twice');
  const second = world(); G.addPiece(second, piece('c2', 'rope')); const x = walk(second, 'r0', 'c1', 'done', 'rest:edge:rope:c1'), y = walk(second, 'r1', 'c2', 'carry', 'rest:edge:rope:c1', 40);
  refused(second, () => G.advance(second, y.id, 'lower', W.lower('rest:edge:rope:c1'), 60), 'already holds', 'edge: two pieces cannot be set down on one edge place');
  ok(L.pieces.c2.place === 'rest:heap:rope:4' && G.audit(L) === true, 'edge: the occupied heap slot is untouched and the audit passes');
  refused(L, () => G.addPiece(L, piece('c9', 'rope', { place: edge })), 'already holds', 'edge: a new piece cannot be put on an edge place that holds one');
  G.mount(L, 'r1', 'pinch', 45); const again = G.begin(L, { robot: 'r1', piece: 'c1', t: 50 }); ok(!!again && L.pieces.c1.res === 'r1', 'edge: the piece offered again is taken from the edge place by a robot');
  const L3 = G.restore(G.snapshot(L)); ok(L3.pieces.c1.place === edge && G.audit(L3) === true, 'edge: survives snapshot and restore');
  const bad = JSON.parse(G.snapshot(second)); bad.pieces.c2.place = edge; bad.pieces.c2.res = null; Object.keys(bad.grips).forEach(k => { if (bad.grips[k].piece === 'c2') delete bad.grips[k]; }); bad.robots.r1.grip = null; let e = null; try { G.audit(bad); } catch (er) { e = er; } ok(!!e && /two pieces lie at/.test(e.message), 'edge: the audit catches two pieces on one edge place');
}
console.log(fails ? 'FAILED ' + fails + ' of ' + n : 'ALL PASS (' + n + ' checks)');
process.exit(fails ? 1 : 0);
