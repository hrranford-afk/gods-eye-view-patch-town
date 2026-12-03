/* THE GIFT, G1 follow-up: the pure part of custody_arm.js (no THREE, no DOM, no random, no clock). Run: node games/living-islands/tests/custody-arm-test.js
   1 the linear solver and the damped least squares on a planar two link arm with a tilted gripper (the same shape of problem the page solves on the real rig)
   2 the rate limited joint step, the finger that stops where it touches, the clear gap, the level carry height, the approach step
   3 the hoist: hook position from jib heading and line, the inverse, the slew step, the unload witnesses (a missing or non-finite number is false)
   Prints PASS: lines; exits 1 with a plain FAIL: line. */
await import('../custody_arm.js');
const C = globalThis.LI_CUSTODY_ARM.core;
let n = 0, bad = 0;
const ok = (c, m) => { n++; if (c) console.log('PASS: ' + m); else { bad++; console.log('FAIL: ' + m); } };
const near = (a, b, t) => Math.abs(a - b) <= t;

/* 1 solver */
{
  const x = C.solveLinear([[2, 1], [1, 3]], [3, 5]); ok(x && near(x[0], .8, 1e-9) && near(x[1], 1.4, 1e-9), 'solveLinear solves a 2x2 system');
  ok(C.solveLinear([[1, 2], [2, 4]], [1, 2]) === null, 'solveLinear says null for a singular matrix');
  /* planar arm: link lengths .62 and .53, a gripper of .29 hanging from the second link; residual = fingertip - target, plus the gripper pointing down */
  const L1 = .62, L2 = .53, L3 = .29, base = [0, .53];
  const fk = q => { const a1 = q[0], a2 = q[0] + q[1], a3 = q[0] + q[1] + q[2]; const x = base[0] + L1 * Math.sin(a1) + L2 * Math.sin(a2) + L3 * Math.sin(a3), y = base[1] + L1 * Math.cos(a1) + L2 * Math.cos(a2) + L3 * Math.cos(a3); return { x, y, dirX: Math.sin(a3), dirY: Math.cos(a3) }; };
  const target = { x: 1.0, y: .09 };
  const res = q => { const f = fk(q); return [f.x - target.x, f.y - target.y, .3 * f.dirX, .3 * (f.dirY + 1)]; };
  const sol = C.lm(res, [.9, .6, 1.7], { maxIt: 30, lim: [[-.5, 3], [-3, 1.5], [-2, 2.5]] });
  const f = fk(sol.q); ok(sol.cost < 1e-8 && near(f.x, 1, 1e-3) && near(f.y, .09, 1e-3), 'lm puts the fingertip on a low target 1.0 m out and 9 cm up (error ' + (Math.hypot(f.x - 1, f.y - .09) * 1000).toFixed(3) + ' mm, ' + sol.iters + ' iterations)');
  ok(f.dirY < -.99, 'and the gripper points straight down (direction y ' + f.dirY.toFixed(4) + ')');
  const far = C.lm(q => { const f2 = fk(q); return [f2.x - 3, f2.y - .09, 0, 0]; }, [.9, .6, 1.7], { maxIt: 30, lim: [[-.5, 3], [-3, 1.5], [-2, 2.5]] });
  ok(far.cost > .1, 'an unreachable target (3 m out) is not hidden: the remaining error stays large (cost ' + far.cost.toFixed(2) + ')');
  const lim = C.lm(res, [1.45, .6, 1.7], { maxIt: 30, lim: [[1.4, 1.5], [-3, 1.5], [-2, 2.5]] }); ok(lim.q[0] >= 1.4 && lim.q[0] <= 1.5, 'joint limits are respected (joint 0 stays within 1.4 to 1.5: ' + lim.q[0].toFixed(3) + ')');
  const r1 = C.lm(res, sol.q, { maxIt: 5 }); ok(r1.iters === 0, 'a solved pose is left alone (0 iterations)');
}

/* 2 steps */
{
  const a = C.stepJoints([0, 0, 3], [1, -1, 3], 1, .25); ok(a[0] === .25 && a[1] === -.25 && a[2] === 3, 'stepJoints moves each joint at most rate x dt toward its goal');
  const b = C.stepJoints([.9, 0], [1, 0], 1, .25); ok(b[0] === 1, 'stepJoints lands exactly on the goal when it is close (no overshoot, no jitter)');
  /* a finger that closes onto a face at angle .30: clearance = (angle - .30) * .17 */
  const dist = ang => (ang - .30) * .17;
  const c1 = C.closeFinger(.70, .65, dist); ok(!c1.blocked && c1.a === .65, 'a finger that has not reached the plank closes freely');
  const c2 = C.closeFinger(.31, .20, dist); ok(c2.blocked && near(c2.a, .30, 2e-3) && dist(c2.a) >= 0 && dist(c2.a) <= 3e-4, 'a finger stops where it touches: it asked for .20 and stands at ' + c2.a.toFixed(5) + ' (clearance ' + (dist(c2.a) * 1000).toFixed(3) + ' mm, never inside)');
  const c3 = C.closeFinger(.29, .20, dist); ok(c3.blocked && c3.a === .29 && c3.inside, 'a finger already inside the plank is never pushed further in');
  const c4 = C.closeFinger(.30, .50, dist); ok(!c4.blocked && c4.a === .50, 'opening is never blocked');
  ok(near(C.gapOf(.18, 0, 0), .18, 1e-12) && near(C.gapOf(.18, .01, .02), .21, 1e-12), 'the clear gap is the plank width plus what is open beside it');
  ok(C.gapOf(.18, -.01, 0) === .18 && C.gapOf(.18, undefined, undefined) === .18 + 2 * C.ARM.CAP && C.gapOf(.18, NaN, 0) === .18 + C.ARM.CAP, 'a finger inside counts as no gap, a finger with nothing beside it (or an unknown number) counts as wide open');
  ok(near(C.carryY(.30, .10, .08), .42, 1e-12), 'level carry: lifted 12 cm over where it was picked up when the ground is low');
  ok(near(C.carryY(.30, .60, .08), .60 + .10 + .04, 1e-12), 'level carry: never lower than 10 cm over the highest ground under the plank');
  let v = 0; for (let k = 0; k < 10; k++) v = C.approach(v, .08, .1, .25); ok(near(v, .08, 1e-12), 'approach reaches its goal at a fixed speed and stops there');
}

/* 3 hoist */
{
  const H = C.HOIST, foot = { x: 10, y: 1, z: 5 };
  const h0 = C.hookAt(foot, 0, .4, H.MAST); ok(near(h0.x, 10 + H.JIB, 1e-12) && near(h0.z, 5, 1e-12) && near(h0.y, 1 + H.MAST - .4, 1e-12), 'the hook is a jib length out from the mast foot, a line length under the mast top');
  const h1 = C.hookAt(foot, Math.PI / 2, .4, H.MAST); ok(near(h1.x, 10, 1e-9) && near(h1.z, 5 + H.JIB, 1e-9), 'slewing a quarter turn swings the hook a quarter turn');
  const inv = C.hoistFor(foot, H.MAST, H.JIB, 10, 1.2, 5 + H.JIB); ok(inv && near(inv.phi, Math.PI / 2, 1e-9) && near(inv.line, 1 + H.MAST - 1.2, 1e-9), 'the inverse gives the heading and line that put the hook over a point');
  ok(C.hoistFor(foot, H.MAST, H.JIB, 10, 1.2, 5 + 3) === null, 'a point outside the jib\'s reach is refused (the jib cannot change length)');
  let phi = 0; for (let k = 0; k < 60; k++) phi = C.slewStep(phi, 1.0, .1); ok(near(phi, 1.0, 1e-12), 'the jib slews to its heading at a fixed rate and stops');
  ok(near(C.slewStep(3.0, -3.0, .1), 3.0 + H.SLEW_RATE * .1, 1e-9), 'the jib turns the short way round (across the 180 degree line)');
  ok(C.U.hooked({ eyeDist: .005, slack: -.001 }).hookOnEye === true && C.U.hooked({ eyeDist: .05, slack: -.001 }).hookOnEye === false && C.U.hooked({ slack: -.001 }).hookOnEye === false, 'hooked: the hook must be within 12 mm of the sling eye, a missing number is false');
  ok(C.U.hooked({ eyeDist: .005, slack: .05 }).lineTight === false && C.U.hooked({ eyeDist: .005 }).lineTight === false, 'hooked: a slack line is not tight, an unknown slack is not tight');
  ok(C.U.lifted({ rise: .06 }).clearOfDeck && !C.U.lifted({ rise: .01 }).clearOfDeck && !C.U.lifted({ rise: NaN }).clearOfDeck, 'lifted: at least 5 cm clear of the deck, NaN is false');
  const s = C.U.set({ bottomErr: .004, horiz: .01, slack: .03 }); ok(s.restsOnLanding && s.overLanding && s.slack, 'set down: rests on the landing within 1 cm, over it within 15 mm, line slack');
  const s2 = C.U.set({ bottomErr: .05, horiz: .01, slack: .03 }); ok(!s2.restsOnLanding, 'set down: 5 cm above the landing is not resting');
  const s3 = C.U.set({ bottomErr: undefined, horiz: undefined, slack: undefined }); ok(!s3.restsOnLanding && !s3.overLanding && !s3.slack, 'set down: nothing measured, nothing true');
  /* the hoist's clock (counted with dt): a swing that can never finish fails within the limit; a normal lift and a normal swing finish inside it */
  const dt = .016, lim = H.PHASE_LIMIT, never = { phase: 'swing' }; let tn = 0, ex = false; while (!ex && tn < 10 * lim) { tn += dt; ex = C.phaseExpired(never, dt); }
  ok(ex && tn > lim && tn <= lim + dt + 1e-9, 'a swing that can never finish is failed after ' + tn.toFixed(2) + ' s (limit ' + lim + ' s, counted with dt)');
  never.phase = 'set'; ok(!C.phaseExpired(never, dt), 'the clock starts again when the phase changes');
  const lf = { phase: 'lift' }; let hy = 0, tl = 0, lx = false; while (hy < H.LIFT - 1e-9 && tl < 10 * lim) { hy = C.approach(hy, H.LIFT, H.LINE_RATE, dt); tl += dt; if (C.phaseExpired(lf, dt)) lx = true; }
  ok(hy >= H.LIFT - 1e-9 && !lx && tl < lim, 'a normal lift completes (' + tl.toFixed(2) + ' s, inside the ' + lim + ' s limit)');
  const aim = 50 * Math.PI / 180, sw = { phase: 'swing' }; let sp = 0, ts = 0, sx = false; while (Math.abs(sp - aim) > 1e-4 && ts < 10 * lim) { sp = C.slewStep(sp, aim, dt); ts += dt; if (C.phaseExpired(sw, dt)) sx = true; }
  ok(Math.abs(sp - aim) <= 1e-4 && !sx && ts < lim, 'a normal swing across 50 degrees completes (' + ts.toFixed(2) + ' s, inside the ' + lim + ' s limit)');
}
console.log('\n' + (n - bad) + ' of ' + n + ' passed');
process.exit(bad ? 1 : 0);
