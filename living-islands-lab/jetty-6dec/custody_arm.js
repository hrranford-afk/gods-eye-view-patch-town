/* THE GIFT, G1 FOLLOW-UP: THE LOW GRAB POSE AND THE PHYSICAL UNLOAD. Loaded only with &game=gift&custody=1&arm=low (islands_look.html, one more loader line, same pattern as custody_bridge.js). With no such flag this file is never fetched.
   See CUSTODY_ARM.md.
   PART A (pure: no THREE, no DOM, no random, no clock): the numerical inverse kinematics (damped least squares on a residual the page supplies), the rate limited joint step, the finger that stops when it touches, the
     level carry height, the hoist (derrick) kinematics and its witnesses. tests/custody-arm-test.js runs it in plain node.
   PART B (page): the collector's arm joints posed from MEASUREMENTS (the real rig, scale and tilt included), the low grab, the level carry, the low set-down, and the tender's hoist that lifts the plank from the boat to the landing raft.
   Rules kept: nothing moves without a visible cause; the ledger is asked only after the measurement that makes its witness true; a failed step changes nothing; no clip or timer ever makes a witness true. */
(function (root) {
'use strict';
const num = v => typeof v === 'number' && isFinite(v);
const hyp = Math.hypot, clampN = (v, a, b) => v < a ? a : v > b ? b : v;

/* ---------------- tuning (the arm: collector rig measured in the page, scale 1.77) ---------------- */
const ARM = {
  OPEN: .70,            /* finger opening in radians (40 degrees): the clear gap at the tips is then about 24 cm, the plank is 18 cm wide */
  JOINT_RATE: 2.2,      /* rad/s, every joint */
  FINGER_RATE: .9,      /* rad/s */
  HOVER: .16,           /* metres above the grip point where the arm waits before it reaches down */
  DESCEND: .10,         /* m/s of the reach down */
  LIFT: .12,            /* m: the plank is lifted this much off the sand ("slightly") */
  CARRY_RATE: .4,       /* m/s: how fast the arm raises or lowers the plank while the robot walks (the walk is 1.5 m/s: the ground ahead is looked at, not just under) */
  AHEAD_MAX: .3,        /* m: never raised more than this over what is under it for the ground ahead (the arm's reach is limited)  */
  CLEAR: .10,           /* m: the plank's underside stays this far above the highest ground under it while it is carried */
  LOWER: .08,           /* m/s when the plank is set down */
  LIM: [[-1.1, 1.1], [-.2, 3.4], [-3.2, .4], [-1.2, 2.7]],   /* psi (yaw swing), base, mid, tip */
  Q0: [.37, 3.0, -2.8, 1.1],                                  /* the elbow up start for the solver (the shape of the stock unfold) */
  PAD_LAT: .36, PAD_FWD: .98, HEAD: .37, REST_Y: .09,         /* where the grip point stands from the robot (stance), the plank axis angle to the robot's forward, and the plank centre height over the ground it lies on (4 cm sleeper + half the plank thickness + 1 cm) */
  SLEEPER: .05,
  CONTACT_TOL: .0002, CAP: .5
};

/* ---------------- Part A: solver ---------------- */
function solveLinear(A, b) {   /* Gaussian elimination with partial pivoting; returns null when singular */
  const n = b.length, M = A.map((row, i) => row.slice().concat([b[i]]));
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-14) return null; const t = M[c]; M[c] = M[p]; M[p] = t;
    for (let r = c + 1; r < n; r++) { const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
  }
  const x = new Array(n).fill(0); for (let r = n - 1; r >= 0; r--) { let s = M[r][n]; for (let k = r + 1; k < n; k++) s -= M[r][k] * x[k]; x[r] = s / M[r][r]; } return x;
}
const cost = r => { let s = 0; for (const v of r) s += v * v; return s; };
/* Levenberg-Marquardt: fk(q) returns the residual vector (zero when the pose is right). Joint limits clamp. Returns { q, cost, iters }. */
function lm(fk, q0, o) {
  o = o || {}; const lim = o.lim || null, maxIt = o.maxIt || 10, tol = o.tol || 1e-8, h = o.h || 1e-4; let lam = o.lambda || .05, q = q0.slice(), r = fk(q), c = cost(r), it = 0;
  const cl = v => lim ? v.map((x, i) => clampN(x, lim[i][0], lim[i][1])) : v;
  for (; it < maxIt && c > tol; it++) {
    const n = q.length, m = r.length, J = []; for (let i = 0; i < m; i++) J.push(new Array(n).fill(0));
    for (let k = 0; k < n; k++) { const qk = q.slice(); qk[k] += h; const rk = fk(qk); for (let i = 0; i < m; i++) J[i][k] = (rk[i] - r[i]) / h; }
    const JtJ = [], Jtr = new Array(n).fill(0); for (let a = 0; a < n; a++) { JtJ.push(new Array(n).fill(0)); for (let b = 0; b < n; b++) { let s = 0; for (let i = 0; i < m; i++) s += J[i][a] * J[i][b]; JtJ[a][b] = s; } for (let i = 0; i < m; i++) Jtr[a] += J[i][a] * r[i]; }
    let improved = false; for (let tries = 0; tries < 4 && !improved; tries++) {
      const A = JtJ.map((row, a) => row.map((v, b) => v + (a === b ? lam : 0))), d = solveLinear(A, Jtr.map(v => -v)); if (!d) { lam *= 10; continue; }
      const qn = cl(q.map((v, i) => v + d[i])), rn = fk(qn), cn = cost(rn);
      if (cn < c) { q = qn; r = rn; c = cn; lam = Math.max(1e-6, lam * .4); improved = true; } else lam *= 4;
    }
    if (!improved) break;
  }
  return { q, cost: c, iters: it };
}
/* one rate limited step of every joint toward its goal */
function stepJoints(cur, goal, rate, dt) { const m = rate * dt; return cur.map((v, i) => { const d = goal[i] - v; return Math.abs(d) <= m ? goal[i] : v + Math.sign(d) * m; }); }
/* a finger closes toward `want`; `dist(angle)` is the measured clearance between its inner face and the plank (negative means it would be inside the plank). It stops where the clearance is zero:
   returns { a, blocked }. Opening is never blocked. */
function closeFinger(cur, want, dist, tol) {
  tol = tol || ARM.CONTACT_TOL; if (want >= cur) return { a: want, blocked: false };
  if (dist(want) >= 0) return { a: want, blocked: false };
  if (dist(cur) < -tol) return { a: cur, blocked: true, inside: true };   /* already inside: it does not close further (never push through) */
  let lo = want, hi = cur; for (let k = 0; k < 16; k++) { const mid = (lo + hi) / 2; if (dist(mid) >= 0) hi = mid; else lo = mid; if (dist(hi) < tol && dist(hi) >= 0) break; }
  return { a: hi, blocked: true };
}
/* the clear gap between the finger faces when both fingers hold a plank of width wid: width plus what is left open on each side (a finger that touches adds nothing) */
const gapOf = (wid, dL, dR) => wid + clampN(num(dL) ? dL : ARM.CAP, 0, ARM.CAP) + clampN(num(dR) ? dR : ARM.CAP, 0, ARM.CAP);
/* the height of the carried plank's centre: the lift over where it was picked up, but never lower than CLEAR over the highest ground under it (ground heights sampled along the plank) */
function carryY(y0, groundMax, th) { return Math.max(y0 + ARM.LIFT, groundMax + ARM.CLEAR + th / 2); }
/* a value that approaches its goal at a fixed speed (the reach down, the lift, the set-down) */
const approach = (v, goal, speed, dt) => { const m = speed * dt, d = goal - v; return Math.abs(d) <= m ? goal : v + Math.sign(d) * m; };

/* the stance numbers (robot frame: lateral, forward) of the grip point: constants of the pose, used by the bridge to stand the robot */
const STANCE = { lat: ARM.PAD_LAT, fwd: ARM.PAD_FWD, head: ARM.HEAD };

/* ---------------- Part A: the tender's hoist (a derrick on the tender: mast, jib that slews, hoist line, hook, two leg sling) ---------------- */
const HOIST = {
  SLEW_RATE: .55,     /* rad/s of the jib */
  LINE_RATE: .45,     /* m/s of the hoist line */
  JIB: 1.9,           /* m from the mast to the hook (the jib's length) */
  MAST: 1.35,         /* m of mast above its foot */
  LIFT: .40,          /* m the plank is hoisted clear of the deck / raft before it swings */
  EYE_TOL: .012,      /* m: the hook is closed on the sling eye when the measured hook-to-eye distance is within this */
  HORIZ_TOL: .015,    /* m: the hook is over the eye / the plank is over its place */
  SLACK: .02,         /* m: the line is slack when the plank rests and the hook is this far above its eye */
  RAFT_FREE: .05,
  PHASE_LIMIT: 15     /* s: a hoist phase that has not finished by then has failed (counted with dt, never frames or the clock) */
};
/* hook world position from the jib's heading phi (radians, in the deck frame), the line length, the mast foot and the mast top */
function hookAt(foot, phi, line, mastH, jib) { jib = jib === undefined ? HOIST.JIB : jib; return { x: foot.x + Math.cos(phi) * jib, y: foot.y + mastH - line, z: foot.z + Math.sin(phi) * jib }; }
/* the jib heading and line that put the hook over a point (px, pz) at height py: heading from the mast foot, line from the mast top. Returns null when the point is out of the jib's reach (the jib cannot change length). */
function hoistFor(foot, mastH, jib, px, py, pz) {
  jib = jib === undefined ? HOIST.JIB : jib; const dx = px - foot.x, dz = pz - foot.z, d = hyp(dx, dz); if (!(Math.abs(d - jib) <= .12)) return null; return { phi: Math.atan2(dz, dx), line: foot.y + mastH - py };
}
const slewStep = (phi, goal, dt) => { let d = goal - phi; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; const m = HOIST.SLEW_RATE * dt; return Math.abs(d) <= m ? goal : phi + Math.sign(d) * m; };
/* the hoist's clock: the seconds (counted with the dt of each step) spent in the current phase. Returns true once that phase has run past HOIST.PHASE_LIMIT. The clock restarts when the phase changes. */
function phaseExpired(u, dt) { if (u.clkPh !== u.phase) { u.clkPh = u.phase; u.pt = 0; } u.pt += num(dt) ? dt : 0; return u.pt > HOIST.PHASE_LIMIT; }
/* witnesses of the unload, from measurements only; a missing or non-finite number is false */
const U = {
  hooked: m => ({ hookOnEye: num(m.eyeDist) && m.eyeDist <= HOIST.EYE_TOL, lineTight: num(m.slack) && m.slack <= HOIST.EYE_TOL }),
  lifted: m => ({ clearOfDeck: num(m.rise) && m.rise >= .05 }),
  set: m => ({ restsOnLanding: num(m.bottomErr) && Math.abs(m.bottomErr) <= .01, overLanding: num(m.horiz) && m.horiz <= HOIST.HORIZ_TOL, slack: num(m.slack) && m.slack >= HOIST.SLACK - 1e-9 })
};

const CORE = { ARM, HOIST, STANCE, solveLinear, lm, stepJoints, closeFinger, gapOf, carryY, approach, hookAt, hoistFor, slewStep, phaseExpired, U, num };
if (typeof module !== 'undefined' && module.exports) module.exports = CORE;
root.LI_CUSTODY_ARM = { core: CORE };
if (typeof window === 'undefined' || typeof document === 'undefined') return;
/* ====================================================================== Part B: the page ====================================================================== */
const Q0 = new URLSearchParams(location.search);
if (Q0.get('game') !== 'gift' || Q0.get('custody') !== '1' || Q0.get('arm') !== 'low' || Q0.get('physical') === '0') return;
const CU = root.LI_CUSTODY; if (!CU || !CU.page || !CU.int) return;
const I = CU.int, S = I.S, PAD = I.PAD, PLANK = I.PLANK, TOL = I.TOL;
let T = null, X = null; const needTX = () => { if (!T) { T = I.T(); X = I.X(); } return !!(T && X); };
const SOFT = (f, tag) => { try { return f(); } catch (e) { if (L.errs.length < 30) L.errs.push(tag + ' ' + e.message); return undefined; } };
const L = { errs: [], cal: null, ready: false, grips: 0 };

/* the stance of the pose: the stock numbers for the old pad are replaced by the ones of the low pose (the plank axis follows the arm's plane) */
PAD.lat = ARM.PAD_LAT; PAD.fwd = ARM.PAD_FWD; PAD.head = ARM.HEAD;
const TAB_C_LOW = .5;                      /* the grip sits 0.5 m from the plank's centre: 0.1 m from the tail end, the plank reaches out ahead of the fingers */
I.setTab(TAB_C_LOW, PLANK.wid);            /* the width the fingers must close on (replaces the 16 mm strap) */

/* ---- the real rig ---- */
const FING = { inner: .019, y0: -.014, y1: .011, z0: -.001, z1: .097 };   /* the finger meshes in their own space (measured on the collector rig: inner face at x = -.019 for finger_l, +.019 for finger_r) */
const PADL = [0, 0, .165];                                                  /* the pad point in the arm_tip's frame: between the two fingertips */
const rigNodes = node => { node.updateMatrixWorld(true); const g = n => node.getObjectByName(n); const q = { base: g('arm_base'), mid: g('arm_mid'), tip: g('arm_tip'), fl: g('finger_l'), fr: g('finger_r') }; return q.base && q.mid && q.tip && q.fl && q.fr ? q : null; };
const qx = a => new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), a), qy = a => new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), a);
function applyJoints(n, q, fl, fr) {   /* psi: yaw swing of the arm's plane (about the robot's up), then the three pitch joints; fingers swing about their own y (outward is positive) */
  n.base.quaternion.copy(qy(q[0]).multiply(qx(q[1]))); n.mid.quaternion.copy(qx(q[2])); n.tip.quaternion.copy(qx(q[3]));
  if (fl !== undefined) { n.fl.quaternion.copy(qy(fl)); n.fr.quaternion.copy(qy(-fr)); }
}
const padOf = n => { n.tip.updateWorldMatrix(true, false); return n.tip.localToWorld(new T.Vector3(PADL[0], PADL[1], PADL[2])); };
const axisOf = (o, x, y, z) => new T.Vector3(x, y, z).transformDirection(o.matrixWorld);
function corners(f, sgn) { const xi = sgn * FING.inner, pts = []; for (const y of [FING.y0, FING.y1]) for (const z of [FING.z0, FING.z1]) pts.push(f.localToWorld(new T.Vector3(xi, y, z))); return pts; }
/* the clearance between a finger's inner face and the plank's side face: the lowest part of the finger that is beside the plank (below its top face and within its length) */
function clearance(f, sgn, inv, pw) {
  f.updateWorldMatrix(true, false); const fp = f.getWorldPosition(new T.Vector3()).applyMatrix4(inv), side = fp.z >= 0 ? 1 : -1; let d = Infinity;
  for (const c of corners(f, sgn)) { const v = c.applyMatrix4(inv); if (v.y > PLANK.th / 2 + .002 || v.y < -PLANK.th / 2 - .06 || Math.abs(v.x) > PLANK.len / 2) continue; d = Math.min(d, side * v.z - pw / 2); }
  return d;
}
const plankInv = () => { S.mesh.updateMatrixWorld(true); return S.mesh.matrixWorld.clone().invert(); };

/* the measurement the bridge reads (replaces its rigOf): pad point, the clear gap between the fingers (width plus what is open beside the plank), the arm_tip's axes */
function rig(node) {
  if (!node || !needTX()) return null; const n = rigNodes(node); if (!n) return null; const inv = plankInv();
  const dL = clearance(n.fl, -1, inv, PLANK.wid), dR = clearance(n.fr, +1, inv, PLANK.wid), sc = n.tip.getWorldScale(new T.Vector3());
  return { tip: n.tip, pad: padOf(n), gap: gapOf(PLANK.wid, dL, dR), dL, dR, fwd: axisOf(n.tip, 0, 0, 1), side: axisOf(n.tip, 1, 0, 0), sc: sc.x };
}

/* ---- the plank's own numbers ---- */
const gripAnchor = () => { S.mesh.updateMatrixWorld(true); return S.mesh.getObjectByName('grip_tab').getWorldPosition(new T.Vector3()); };   /* where along the plank the fingers close (the old strap's place; the strap itself is hidden) */
const plankAxis = () => { S.mesh.updateMatrixWorld(true); const u = new T.Vector3(1, 0, 0).transformDirection(S.mesh.matrixWorld); u.y = 0; return u.normalize(); };
function carryGoal(y0) { const u = groundUnder(); return Math.min(carryY(y0, Math.max(u, groundAhead()), PLANK.th), u + ARM.CLEAR + PLANK.th / 2 + ARM.AHEAD_MAX); }
function groundAhead() {   /* the highest ground in the next 2.4 m on the way to the socket: the plank is raised before the slope, not after it */
  const k = I.socketPose(); if (!k || !k.p) return -9; S.mesh.updateMatrixWorld(true); const c = S.mesh.getWorldPosition(new T.Vector3()), dx = k.p.x - c.x, dz = k.p.z - c.z, d = Math.hypot(dx, dz) || 1; let m = -9; for (const t of [.8, 1.6, 2.4]) m = Math.max(m, I.gy(c.x + dx / d * Math.min(t, d), c.z + dz / d * Math.min(t, d))); return m;
}
function groundUnder(maxOnly) {   /* the highest ground under the plank (sampled along its length) */
  S.mesh.updateMatrixWorld(true); let m = -9; for (let k = -3; k <= 3; k++) { const p = new T.Vector3(k * PLANK.len / 6, 0, 0).applyMatrix4(S.mesh.matrixWorld); m = Math.max(m, I.gy(p.x, p.z)); } return m;
}

/* ---- the rest places: the plank lies on two sleepers a hand high; the lining bracket the same (the ground is the support, no raised bench) ---- */
function restYat(x, z, yaw) {   /* centre height of a plank lying on two sleepers 0.64 m apart along the plank (the highest ground under either one) */
  const u = [Math.cos(yaw), -Math.sin(yaw)]; return Math.max(I.gy(x + u[0] * .32, z + u[1] * .32), I.gy(x - u[0] * .32, z - u[1] * .32)) + ARM.SLEEPER + PLANK.th / 2;
}
const lowApi = {
  on: true,
  liftedClear: () => { const cc = S.job && I.simRobot(S.job.i) && I.simRobot(S.job.i).armCtl; const need = groundUnder() + ARM.CLEAR - .01; return I.plankGeom().bottom >= need && !!cc && Math.abs(cc.carryY - carryGoal(cc.y0)) < .01; },   /* the robot does not start walking until the plank is measured clear of the ground on its way */
  restY: rk => restYat(rk.x, rk.z, rk.yaw),
  sockY: k => { const g = Math.max(I.gy(k.p.x + k.ro[0] * .6, k.p.z + k.ro[1] * .6), I.gy(k.p.x + k.ro[0] * 1.4, k.p.z + k.ro[1] * 1.4)); return g + ARM.SLEEPER + PLANK.th / 2; },
  rig,
  lowered: () => { const sr = S.job && I.simRobot(S.job.i), c = sr && sr.armCtl; return !!(c && c.lowered); },
  tick: dt => tick(dt)
};

/* ---- the pose controller: every frame, from camp_start's applyBot ---- */
function newCtl(node) { const n = rigNodes(node); return { q: [0, 0, 0, 0], qg: ARM.Q0.slice(), f: [0, 0], blocked: [false, false], off: ARM.HOVER, stage: 'raise', carry: null, y: null, lowered: false, lowering: false, ret: 0, retY: null, n: null }; }
function calibrate() {   /* where the pad is when the arm is folded (the old rest numbers belong to the old pad): measured once on the real rig at rest, in the same yaw-only way the bridge folds-checks it */
  if (L.cal || !needTX()) return L.cal; const id = (S.sh && S.sh.pose && S.sh.pose.armBot); const node = id !== undefined && id >= 0 ? I.nodeOf(id) : null; if (!node) return null; const n = rigNodes(node); if (!n) return null;
  const save = [n.base, n.mid, n.tip, n.fl, n.fr].map(o => o.quaternion.clone()); applyJoints(n, [0, 0, 0, 0], 0, 0); node.updateMatrixWorld(true);
  const pad = padOf(n), up = node.getWorldPosition(new T.Vector3()), dx = pad.x - up.x, dz = pad.z - up.z, yaw = node.rotation.y;
  PAD.restLat = dx * Math.cos(yaw) - dz * Math.sin(yaw); PAD.restFwd = dx * Math.sin(yaw) + dz * Math.cos(yaw); [n.base, n.mid, n.tip, n.fl, n.fr].forEach((o, i) => o.quaternion.copy(save[i])); node.updateMatrixWorld(true);
  L.cal = { lat: PAD.restLat, fwd: PAD.restFwd }; return L.cal;
}
const yawFrame = (node, dx, dz) => ({ lat: dx * Math.cos(node.rotation.y) - dz * Math.sin(node.rotation.y), fwd: dx * Math.sin(node.rotation.y) + dz * Math.cos(node.rotation.y) });
const fromYawFrame = (node, lat, fwd) => ({ x: lat * Math.cos(node.rotation.y) + fwd * Math.sin(node.rotation.y), z: -lat * Math.sin(node.rotation.y) + fwd * Math.cos(node.rotation.y) });
function goalFor(j, node, c, n, dt) {
  if (!j) return { kind: 'rest' };
  const ph = j.phase, pad = padOf(n), ux = plankAxis();
  if (ph === 'unfold' || ph === 'align' || ph === 'engage') {
    const G = gripAnchor(), horiz = hyp(pad.x - G.x, pad.z - G.z);
    if (c.stage === 'raise') {   /* the arm unfolds to a point a hand above the grip place, then reaches down (the same frame it arrives: it never stands still up there) */
      const H = G.clone(); H.y += ARM.HOVER; c.off = ARM.HOVER; if (pad.distanceTo(H) <= .02) c.stage = 'descend'; else return { kind: 'point', P: H, ux };
    }
    if (horiz > .05) c.off = approach(c.off, ARM.HOVER, ARM.DESCEND * 2, dt);   /* knocked aside on the way down: go back up and come again */
    else if (horiz <= .03) c.off = approach(c.off, 0, ARM.DESCEND, dt);
    const P = G.clone(); P.y += c.off; return { kind: 'point', P, ux };
  }
  if (ph === 'carry' || ph === 'dest' || ph === 'open' || ph === 'putback') {
    if (!c.carry) { const rel = yawFrame(node, pad.x - node.position.x, pad.z - node.position.z); c.carry = { lat: rel.lat, fwd: rel.fwd }; c.y0 = pad.y; c.carryY = pad.y; }
    const w = fromYawFrame(node, c.carry.lat, c.carry.fwd), P = new T.Vector3(node.position.x + w.x, c.carryY, node.position.z + w.z);
    if (ph === 'carry') { c.carryY = approach(c.carryY, carryGoal(c.y0), ARM.CARRY_RATE, dt); c.lowered = false; c.lowering = false; }
    else if (ph === 'dest' || ph === 'putback') {
      const pg = I.plankGeom(); let ty, over;   /* ty: where the plank's centre rests; over: it is above that place */
      if (ph === 'dest') { const m = j.m || {}; ty = lowApi.sockY(j.sk); over = num(m.horiz) && m.horiz <= .02 && Math.abs(m.yawErr) <= .05; }
      else { ty = lowApi.restY(j.rk); over = hyp(pg.c.x - j.rk.x, pg.c.z - j.rk.z) <= .02; }
      if (over) c.lowering = true;
      if (c.lowering && !c.lowered) { const above = pg.c.y - ty; if (above <= .002) c.lowered = true; else c.carryY = pad.y - Math.min(above, ARM.LOWER * dt); }   /* it goes down at 8 cm/s until the plank's underside rests (measured), then it stays */
    }
    return { kind: 'point', P, ux };
  }
  if (ph === 'return') {
    if (c.retY === null) c.retY = pad.y;
    if (c.ret === 0) { if (pad.y >= c.retY + .2) c.ret = 1; return { kind: 'point', P: new T.Vector3(pad.x, c.retY + .22, pad.z), ux: null }; }   /* lift the open fingers straight up, clear of the plank, before the arm folds */
  }
  return { kind: 'rest' };
}
function residual(n, node, P, ux) {
  return q => {
    applyJoints(n, q); n.base.updateMatrixWorld(true); const pad = padOf(n), z = axisOf(n.tip, 0, 0, 1), x = axisOf(n.tip, 1, 0, 0);
    const r = [pad.x - P.x, pad.y - P.y, pad.z - P.z, .3 * z.x, .3 * z.z]; if (ux) r.push(.3 * x.dot(ux)); return r;
  };
}
function ctl(r, s, dt) {
  if (!needTX() || !r.node) return; dt = clampN(dt || .016, 0, .1); const n = rigNodes(r.node); if (!n) return; if (!s.armCtl) s.armCtl = newCtl(r.node); const c = s.armCtl, j = S.job && S.job.i === r.id ? S.job : null;
  if (j && j.phase !== c.lastPhase) { if (j.phase === 'return') { c.retY = null; c.ret = 0; } c.lastPhase = j.phase; }
  applyJoints(n, c.q, c.f[0], c.f[1]); n.base.updateMatrixWorld(true);   /* the clip has just been written over the arm: put back the pose of the last frame before measuring */
  const g = goalFor(j, r.node, c, n, dt);
  if (g.kind === 'point') { const res = lm(residual(n, r.node, g.P, g.ux), c.qg, { lim: ARM.LIM, maxIt: 6, lambda: .05 }); c.qg = res.q; c.err = Math.sqrt(res.cost); }
  else { c.qg = [0, 0, 0, 0]; }
  c.q = stepJoints(c.q, g.kind === 'rest' ? [0, 0, 0, 0] : c.qg, ARM.JOINT_RATE, dt); c.moving = c.q.some((v, i) => Math.abs(v - (g.kind === 'rest' ? 0 : c.qg[i])) > 1e-6);
  /* fingers: the commanded opening follows s.grip (0 open ... 1 closed), a finger stops where it touches the plank */
  const gr = clampN(num(s.grip) ? s.grip : 0, 0, 1), want = g.kind === 'rest' && c.ret === 1 ? 0 : ARM.OPEN * (1 - gr), cmd = [c.f[0], c.f[1]];
  applyJoints(n, c.q); n.base.updateMatrixWorld(true); const inv = plankInv();
  for (let i = 0; i < 2; i++) {
    const f = i ? n.fr : n.fl, sgn = i ? 1 : -1, tgt = approach(c.f[i], want, ARM.FINGER_RATE, dt);
    const dist = a => { f.quaternion.copy(qy(i ? -a : a)); f.updateWorldMatrix(true, false); const d = clearance(f, sgn, inv, PLANK.wid); return d; };
    const res = closeFinger(c.f[i], tgt, dist); c.f[i] = res.a; c.blocked[i] = res.blocked; cmd[i] = res.a;
  }
  applyJoints(n, c.q, c.f[0], c.f[1]); n.base.updateMatrixWorld(true);
  holdPlank(n, c);
}
/* The collector's body is scaled unevenly, so a child of its arm_tip is sheared whenever the arm's orientation changes (it was harmless while the stock arm stood still). The plank is kept RIGID: its pose relative to the tip's orthonormal frame is
   taken the first frame it is in the fingers and re-applied every frame, so it stays exactly the plank it was (level, 1.2 m, no stretch) while the arm lifts and carries it. */
function rigidOf(M) { const e = M.elements, z = new T.Vector3(e[8], e[9], e[10]).normalize(), x0 = new T.Vector3(e[0], e[1], e[2]), x = x0.sub(z.clone().multiplyScalar(x0.dot(z))).normalize(), y = new T.Vector3().crossVectors(z, x); return new T.Matrix4().makeBasis(x, y, z).setPosition(e[12], e[13], e[14]); }   /* the tip's z axis is the one the solver holds vertical, so the orthonormal frame is built from it first (a sheared matrix has a tilted x column) */
function holdPlank(n, c) {
  if (S.mesh.parent !== n.tip || S.mesh.matrixAutoUpdate) { c.rel = null; return; }
  n.tip.updateWorldMatrix(true, false); const tw = n.tip.matrixWorld, rt = rigidOf(tw);
  if (!c.rel) { S.mesh.updateMatrixWorld(true); const zt = new T.Vector3(rt.elements[8], rt.elements[9], rt.elements[10]), up = new T.Vector3(0, zt.y < 0 ? -1 : 1, 0), lv = new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(zt, up)), ri = lv.multiply(rt.clone().setPosition(0, 0, 0)).setPosition(rt.elements[12], rt.elements[13], rt.elements[14]); const mw = S.mesh.matrixWorld.elements, ux = new T.Vector3(mw[0], 0, mw[2]).normalize(), lvl = new T.Matrix4().makeBasis(ux, new T.Vector3(0, 1, 0), new T.Vector3().crossVectors(ux, new T.Vector3(0, 1, 0))); lvl.elements[0] = ux.x; lvl.setPosition(mw[12], mw[13], mw[14]); const sc = new T.Vector3(), ql = new T.Quaternion(), pl = new T.Vector3(); S.mesh.matrixWorld.decompose(pl, new T.Quaternion(), sc); lvl.scale(sc); c.rel = ri.invert().multiply(lvl); }   /* the pose is taken against the tip frame as it is when level (z vertical), so a few degrees of tilt while the fingers close are not carried into the plank */
  const target = rt.clone().multiply(c.rel); S.mesh.matrix.copy(tw.clone().invert()).multiply(target); S.mesh.matrixWorldNeedsUpdate = true; S.mesh.updateMatrixWorld(true);
}
function install(sr) { if (!sr.armPose) { sr.armCtl = null; sr.armPose = ctl; } }

function tick(dt) {
  if (!needTX()) return;
  if (!L.ready) { const tab = S.mesh && S.mesh.getObjectByName('grip_tab'); if (tab) { tab.position.x = -TAB_C_LOW; tab.visible = false; L.ready = true; } }
  SOFT(calibrate, 'calibrate'); SOFT(() => hoistTick(dt), 'hoist');
  const j = S.job; if (j && ['unfold', 'align', 'engage', 'carry', 'dest', 'open', 'putback', 'return'].includes(j.phase)) { const sr = I.simRobot(j.i); if (sr) install(sr); }
}
/* ====================================================================== the unload: the tender's hoist and the landing raft ======================================================================
   A small derrick stands on the tender's stern: a mast, a jib that slews about it, a hoist line and a hook. The marked plank carries an iron lifting eye at its middle. On the Unload press the hook is paid out onto the eye
   (the hoist is only "hooked" when the measured hook-to-eye distance is within 12 mm), the plank is hauled clear of the deck (measured rise), the jib slews across the gunwale to a landing raft moored beside the tender, the
   plank is lowered until its underside rests on the raft (measured), the line is paid out slack, and only THEN the ledger is asked (tender to dock) with the raft's measured height as the support. The hook then hauls up out of the eye
   and the jib slews back. Nothing moves except by the jib's slew, the line's pay out, and the plank hanging from the hook. Only the beach landing has a raft; the other landings keep the old unload. */
const HO = { foot: { x: -1.9, y: .25, z: 0 }, side: 1, theta: 50 * Math.PI / 180, plankY: .29, eyeOff: PLANK.th / 2 + .03 };   /* boat-local frame: x toward the bow, y up, z to the side (the rowing tender, 4.4 m by 1.5 m); eyeOff: the eye's height over the plank's centre */
const HOL = { x: HO.foot.x + HOIST.JIB * Math.cos(HO.theta), z: HO.foot.z + HO.side * HOIST.JIB * Math.sin(HO.theta) };   /* the raft's centre in the boat frame: one jib length from the mast, outside the hull */
const phiEye = 0, phiRaft = Math.atan2(HOL.z - HO.foot.z, HOL.x - HO.foot.x);
L.h = null; L.unl = null; L.raft = null; L.raftT = 1e9; L.hm = null; L.carryRaft = false;
const tideNow = () => X.C().tide();
const raftTop = () => tideNow() + .33;
function raftWorld(berth) { const y = berth.yaw, c = Math.cos(y), sn = Math.sin(y); return { x: berth.x + HOL.x * c + HOL.z * sn, z: berth.z - HOL.x * sn + HOL.z * c, yaw: y }; }
function berthNow() { const bd = I.bdPage(); const l = bd && bd.landings && bd.landings().find(q => q.id === 'beach'); return l && l.berth || null; }
function raftPoseNow(dt) {   /* the raft is moored at the beach berth; it follows the berth (the tide moves it) except while a lift is in progress */
  if (L.unl) return L.raft; L.raftT += dt; if (L.raft && L.raftT < 1) return L.raft; L.raftT = 0; const b = berthNow(); if (b) L.raft = raftWorld(b); return L.raft;
}
function buildHoist() {
  const mat = (c, o) => new T.MeshStandardMaterial(Object.assign({ color: new T.Color(c).convertSRGBToLinear(), roughness: .8, metalness: .15, flatShading: true }, o || {}));
  const g = new T.Group(); g.name = 'tender_hoist'; const add = (n, geo, m) => { const q = new T.Mesh(geo, m); q.name = n; q.castShadow = true; g.add(q); return q; };
  const iron = mat(0x4a4f52), wood = mat(0x8a6a44);
  const mast = add('hoist_mast', new T.CylinderGeometry(.045, .055, HOIST.MAST, 8), iron); mast.position.set(HO.foot.x, HO.foot.y + HOIST.MAST / 2, HO.foot.z);
  const plate = add('hoist_base', new T.BoxGeometry(.32, .04, .32), iron); plate.position.set(HO.foot.x, HO.foot.y + .02, HO.foot.z);
  const jibG = new T.Group(); jibG.name = 'hoist_jibG'; jibG.position.set(HO.foot.x, HO.foot.y + HOIST.MAST, HO.foot.z); g.add(jibG);
  const jib = new T.Mesh(new T.BoxGeometry(HOIST.JIB, .07, .07), wood); jib.name = 'hoist_jib'; jib.position.x = HOIST.JIB / 2; jib.castShadow = true; jibG.add(jib);
  const line = add('hoist_line', new T.CylinderGeometry(.009, .009, 1, 5), mat(0xc8b890)); const hook = new T.Group(); hook.name = 'hoist_hook'; g.add(hook);
  const ring = new T.Mesh(new T.TorusGeometry(.05, .012, 6, 12), iron); ring.rotation.y = Math.PI / 2; ring.position.y = .05; ring.castShadow = true; hook.add(ring);   /* the hook's ring, its plane across the eye's ring so the two are linked */
  const sw = new T.Mesh(new T.BoxGeometry(.03, .05, .03), iron); sw.position.y = .115; hook.add(sw);
  g.userData = { jibG, line, hook }; g.visible = false; return g;
}
function buildRaft() {
  const g = new T.Group(); g.name = 'landing_raft'; const m = new T.MeshStandardMaterial({ color: new T.Color(0x9a7a50).convertSRGBToLinear(), roughness: .9, flatShading: true }), d = new T.MeshStandardMaterial({ color: new T.Color(0x3b4a52).convertSRGBToLinear(), roughness: .8, flatShading: true });
  const deck = new T.Mesh(new T.BoxGeometry(1.9, .08, 1.0), m); deck.name = 'raft_deck'; deck.receiveShadow = true; deck.castShadow = true; g.add(deck);
  for (let i = -1; i <= 1; i += 2) { const f = new T.Mesh(new T.CylinderGeometry(.16, .16, 1.0, 10), d); f.rotation.x = Math.PI / 2; f.position.set(i * .62, -.2, 0); f.name = 'raft_float'; g.add(f); }
  const b = new T.Mesh(new T.CylinderGeometry(.06, .07, .22, 8), d); b.position.set(.8, .15, .4); b.name = 'raft_bollard'; g.add(b);
  g.visible = false; return g;
}
function mkHoistMeshes(md) {
  if (!L.hm) { L.hm = buildHoist(); L.rm = buildRaft(); I.X().V().group.add(L.rm); const eye = new T.Mesh(new T.TorusGeometry(.03, .008, 6, 12), new T.MeshStandardMaterial({ color: new T.Color(0x4a4f52).convertSRGBToLinear(), roughness: .7, metalness: .2, flatShading: true })); eye.name = 'lift_eye'; eye.position.y = HO.eyeOff; S.mesh.add(eye); }
  if (L.hm.parent !== md) md.add(L.hm);
}
const eyeWorld = () => { S.mesh.updateMatrixWorld(true); return S.mesh.getObjectByName('lift_eye').getWorldPosition(new T.Vector3()); };
const hookL = h => new T.Vector3(HO.foot.x + Math.cos(h.phi) * HOIST.JIB, h.hookY, HO.foot.z + Math.sin(h.phi) * HOIST.JIB);
const hoistEyeDeckY = () => HO.plankY + HO.eyeOff;     /* boat frame: the eye's height with the plank lying on the deck */
function drawHoist(md) {
  const h = L.h, ud = L.hm.userData, hk = hookL(h), top = HO.foot.y + HOIST.MAST; ud.jibG.rotation.y = -h.phi; ud.hook.position.copy(hk);
  const len = Math.max(.02, top - (hk.y + .16)); ud.line.scale.y = len; ud.line.position.set(hk.x, hk.y + .16 + len / 2, hk.z); L.hm.visible = md.visible !== false;
}
function drawRaft(rp) { const m = L.rm; if (!rp) { m.visible = false; return; } m.visible = true; m.position.set(rp.x, raftTop() - .04, rp.z); m.rotation.set(0, rp.yaw, 0, 'YXZ'); }
const uToast = (t, ms) => { try { X.A().toast(t, ms || 3600); } catch (e) { /* none */ } };
const measure = () => {   /* every number the phases need, measured on the live scene */
  const md = I.bdPage().mounted(); md.updateMatrixWorld(true); const h = L.h, hk = hookL(h), eyeW = eyeWorld(), eyeL = md.worldToLocal(eyeW.clone()), pg = I.plankGeom();
  const rp = L.raft, rtL = rp ? md.worldToLocal(new T.Vector3(rp.x, raftTop(), rp.z)) : null, cW = pg.c;
  return { md, hk, eyeW, eyeL, eyeDist: hk.distanceTo(eyeL), rise: eyeL.y - hoistEyeDeckY(), bottomRaft: rp ? pg.bottom - raftTop() : NaN, horizRaft: rp ? hyp(cW.x - rp.x, cW.z - rp.z) : NaN, slack: eyeL.y - hk.y, rtL, pg };
};
function hoistTick(dt) {
  const bd = I.bdPage(), md = bd && bd.mounted && bd.mounted(); if (!md || !S.mesh) return; mkHoistMeshes(md);
  if (!L.h) L.h = { phi: phiEye, hookY: hoistEyeDeckY() + .45 };
  const rp = raftPoseNow(dt); drawRaft(rp); const u = L.unl, h = L.h;
  if (!u) { drawHoist(md); return; }
  u.t += dt; const m = measure(), goTo = (phi, y) => { h.phi = slewStep(h.phi, phi, dt); h.hookY = approach(h.hookY, y, HOIST.LINE_RATE, dt); };
  const follow = () => { const hk = hookL(h); S.mesh.position.set(hk.x, Math.max(hk.y - HO.eyeOff, u.rest), hk.z); S.mesh.rotation.set(0, 0, 0, 'YXZ'); };   /* the plank hangs from the hook by its eye, and cannot go below what it rests on */
  const ph = u.phase;
  if (['lower', 'lift', 'swing', 'set'].includes(ph) && phaseExpired(u, dt)) { hoistFailed(u, ph); drawHoist(md); return; }   /* the time limit: a phase that cannot finish (the boat or raft moved away) fails instead of hanging */
  if (ph === 'lower') { u.rest = HO.plankY; goTo(phiEye, hoistEyeDeckY()); const w = U.hooked({ eyeDist: m.eyeDist, slack: Math.max(0, h.hookY - m.eyeL.y) }); if (w.hookOnEye && w.lineTight && Math.abs(h.phi - phiEye) < 1e-3) { u.hooked = { eyeDist: m.eyeDist }; u.phase = 'lift'; uToast('The hook is in the eye. The hoist takes the weight.', 2600); } }
  else if (ph === 'lift') { goTo(phiEye, hoistEyeDeckY() + HOIST.LIFT); follow(); const mm = measure(); if (U.lifted({ rise: mm.rise }).clearOfDeck && h.hookY >= hoistEyeDeckY() + HOIST.LIFT - 1e-6) { u.lifted = { rise: mm.rise }; u.phase = 'swing'; } }
  else if (ph === 'swing') {   /* the jib aims at the raft where it is now (from the boat's frame, every step), not where it was when the lift began */
    const aim = m.rtL ? Math.atan2(m.rtL.z - HO.foot.z, m.rtL.x - HO.foot.x) : phiRaft; goTo(aim, hoistEyeDeckY() + HOIST.LIFT); follow(); const mm = measure(), off = Math.atan2(Math.sin(h.phi - aim), Math.cos(h.phi - aim));
    if (Math.abs(off) < 1e-4 && mm.horizRaft <= HOIST.HORIZ_TOL) u.phase = 'set';
  }
  else if (ph === 'set') {
    u.rest = m.rtL.y + PLANK.th / 2; goTo(phiRaft, u.rest + HO.eyeOff - .03); follow(); const mm = measure(), w = U.set({ bottomErr: mm.bottomRaft, horiz: mm.horizRaft, slack: mm.slack });
    if (w.restsOnLanding && w.overLanding && w.slack) { u.set = { bottomErr: mm.bottomRaft, horiz: mm.horizRaft, slack: mm.slack }; u.phase = 'commit'; commitUnload(u, mm); }
  }
  else if (ph === 'free') { goTo(phiRaft, u.rest + HO.eyeOff + .30); if (h.hookY >= u.rest + HO.eyeOff + .30 - 1e-6) u.phase = 'return'; }
  else if (ph === 'return') { goTo(phiEye, hoistEyeDeckY() + .45); if (Math.abs(h.phi - phiEye) < 1e-4 && Math.abs(h.hookY - (hoistEyeDeckY() + .45)) < 1e-4) { L.unl = null; L.carryRaft = false; } }
  else if (ph === 'back-lift') { u.rest = 0; goTo(h.phi, hoistEyeDeckY() + HOIST.LIFT); follow(); if (h.hookY >= hoistEyeDeckY() + HOIST.LIFT - 1e-6) u.phase = 'back-swing'; }
  else if (ph === 'back-swing') { goTo(phiEye, hoistEyeDeckY() + HOIST.LIFT); follow(); if (Math.abs(h.phi - phiEye) < 1e-4) u.phase = 'back-set'; }
  else if (ph === 'back-set') { u.rest = HO.plankY; goTo(phiEye, hoistEyeDeckY() - .03); follow(); const mm = measure(); if (mm.rise <= .003) u.phase = 'back-free'; }
  else if (ph === 'back-free') { goTo(phiEye, hoistEyeDeckY() + .45); if (Math.abs(h.hookY - (hoistEyeDeckY() + .45)) < 1e-4) L.unl = null; }
  drawHoist(md);
}
/* a hoist phase ran out of time: the ledger is not asked and nothing is dismounted. A plank not yet hooked has not moved, so the hook goes home; a plank on the hook is lowered back onto the deck (the same path as a refusal) */
function hoistFailed(u, ph) {
  S.refusal = 'the hoist gave up on the ' + ph + ' in time: the plank stays on the tender'; uToast('The hoist gave up: the plank stays on the tender.', 3600);
  u.phase = ph === 'lower' ? 'return' : 'back-lift';
}
function commitUnload(u, mm) {
  const bd = I.bdPage(); I.dismountToWorld(); const pq = new T.Quaternion(); S.mesh.getWorldQuaternion(pq); const e = new T.Euler().setFromQuaternion(pq, 'YXZ'), w = S.mesh.getWorldPosition(new T.Vector3());
  S.sh.pose = Object.assign(S.sh.pose || {}, { dock: { x: w.x, z: w.z, yaw: e.y, raft: true } }); L.carryRaft = true;
  u.cause = 'hoisted from the tender to the landing raft: the hook closed on the eye within ' + (u.hooked.eyeDist * 1000).toFixed(0) + ' mm, the plank rose ' + (u.lifted.rise * 100).toFixed(0) + ' cm clear of the deck, swung across the gunwale, and came to rest on the raft (underside ' + (mm.bottomRaft * 1000).toFixed(1) + ' mm from it, ' + (mm.horizRaft * 1000).toFixed(0) + ' mm off its mark, line paid out ' + (mm.slack * 100).toFixed(0) + ' cm slack)';
  bd.unload();   /* the same press the player made: the bridge now asks the ledger, with the raft as the support */
  if (I.where() === 'dock') { u.phase = 'free'; uToast('The plank is on the landing raft.', 3000); }
  else { S.refusal = 'the raft did not take it: ' + (S.refusal || 'the ledger said no'); L.carryRaft = false; bd.mounted().attach(S.mesh); u.phase = 'back-lift'; }
}
lowApi.unloadStart = (r, Lnd, keep) => {
  if (!Lnd || Lnd.id !== 'beach') return null; if (!needTX() || !I.bdPage() || !I.bdPage().mounted()) return null;
  const u = L.unl; if (u && u.phase === 'commit') return null;
  if (u) { S.refusal = 'its hoist is still working.'; return keep(); }
  const bd = I.bdPage(); if (I.where() !== 'tender') return null; mkHoistMeshes(bd.mounted()); const b = berthNow(); if (b) { L.raft = raftWorld(b); L.raftT = 0; } if (!L.h) L.h = { phi: phiEye, hookY: hoistEyeDeckY() + .45 };
  L.unl = { phase: 'lower', t: 0 }; S.refusal = 'its hoist is swinging it onto the raft.'; uToast('The tender\'s hoist reaches for the plank.', 3200); return keep();
};
lowApi.holds = () => !!(L.unl && ['lift', 'swing', 'set', 'commit', 'back-lift', 'back-swing', 'back-set'].includes(L.unl.phase));
lowApi.raftTop = raftTop;
lowApi.unloadCause = Lnd => (L.unl && L.unl.cause) || ('the tender is at the ' + Lnd.id + ' landing; the plank is lifted onto the dock');
lowApi.dockPose = () => (S.sh.pose && S.sh.pose.dock) || null;
lowApi.reset = () => { L.unl = null; L.carryRaft = false; };
CU.low = lowApi;
root.__custodyArm = { core: CORE, unl: () => L.unl && Object.assign({}, L.unl), hoist: () => L.h && { phi: L.h.phi, hookY: L.h.hookY }, measure: () => { const q = measure(); return { eyeDist: q.eyeDist, rise: q.rise, bottomRaft: q.bottomRaft, horizRaft: q.horizRaft, slack: q.slack }; }, raft: () => L.raft && Object.assign({ top: raftTop() }, L.raft), HO, HOL, phiRaft, support: () => { const pg = I.plankGeom(), tops = S.bracket.children.map(c => new T.Box3().setFromObject(c).max.y); return { bottom: pg.bottom, tops, vis: S.bracket.visible, ty: lowApi.sockY(I.socketPose()), c: pg.c.toArray(), nz: pg.nz.toArray(), ux: pg.ux.toArray(), tip: (() => { const t = rigNodes(I.nodeOf(0)).tip; t.updateWorldMatrix(true, false); const e = t.matrixWorld.elements; return [e.slice(0, 3), e.slice(4, 7), e.slice(8, 11)]; })() }; }, errs: () => L.errs.slice(), tab: () => { const t = S.mesh && S.mesh.getObjectByName('grip_tab'); return t ? t.visible : null; }, ground: (x, z) => I.gy(x, z), rackTop: () => { const bb = new T.Box3().setFromObject(S.rackMesh.children[0]); return bb.max.y; }, ctl: () => { const j = S.job; const sr = j && I.simRobot(j.i); const c = sr && sr.armCtl; return c ? { q: c.q.slice(), qg: c.qg.slice(), f: c.f.slice(), blocked: c.blocked.slice(), stage: c.stage, off: c.off, err: c.err, lowered: c.lowered, carryY: c.carryY } : null; }, rig: i => { const q = rig(I.nodeOf(i)); return q && { pad: q.pad.toArray(), gap: q.gap, dL: q.dL, dR: q.dR }; }, cal: () => L.cal, grip: () => gripAnchor().toArray(), clearance: () => { const n = rigNodes(I.nodeOf(0)); const inv = plankInv(); return { l: clearance(n.fl, -1, inv, PLANK.wid), r: clearance(n.fr, 1, inv, PLANK.wid) }; } };
})(typeof window !== 'undefined' ? window : globalThis);
