/* THE GRIP, page layer (&game=gift&crew=1&grip=1, close-up camera with &gripcam=1). See grip/GRIP.md and grip/AUDIT.md.
   Loaded only with those flags (one loader line in islands_look.html). With no flag this file is never fetched.
   The rules live in the pure ledger grip/grip_model.js. This file is the page half:
     1  ARM     the family collector's own arm joints (arm_base, arm_mid, arm_tip) are solved every frame so that the wrist reaches a point, tool axis straight down (a small damped least-squares solver, below).
                The roller and the crab have NO arm mesh in their rig (their arm_* nodes are empty, AUDIT.md): they get a two-link tool boom built here in code, mounted on the body.
     2  TOOL    a small tool head hangs on the wrist: timber grapple, padded gripper, four suction cups, magnet disc. Built in code, low triangle count, in real metres (they fit the pieces, not the robot).
     3  PIECE   every crew piece is one mesh. On the ground it stays where it was put. Once the ledger says 'seat' it is rigidly tied to the tool (a fixed matrix taken at that instant) and
                moves only because the wrist moves. When the ledger says 'release' it stays exactly where it then is. It is never set to a place by name.
     4  LEDGER  each phase is asked of the ledger with numbers MEASURED on the scene that frame (wrist to grip point, jaw opening against the piece's width, underside over the support ...).
                The crew model's own pick and drop timers are held until the ledger has granted 'carry' (pick) and 'done' (drop).
     5  ROBOT   it turns at YAW_RATE (never in one step), faces the piece before the arm reaches, and shuffles to the distance its arm needs.
     6  BEAM    the two-robot beam is drawn here too: it rises with the team's lift, comes down with its lower, and stays where it was lowered (no snap to a heap slot). The team has no grip (crew's own model).
     7  CAMERA  &gripcam=1: a low close camera follows one robot; tap a robot to follow it; a button returns to the island view. A caption line gives the phase and its cause.
   SCALE: every attach point is read from the robot node's matrixWorld each frame (physical.js x1.3, polish_robots.js x1.25 or anything else); offsets below are in the robot's own local units.
   TIER CHANGE: the group lives under the gift root, which the page carries to the new scene; the robot nodes are looked up again whenever the camp runtime hands out a new one.
   FRAME LOOP: no objects are created per frame (scratch vectors, in-place witnesses); the caption text is rebuilt five times a second; the ledger keeps its own copy of a witness only when it grants a step.
   HONEST: suction has no air model (the vacuum number ramps after measured contact) and the magnet no field model (on/off plus a force rule). Tool heads swap on the wrist without a shown change.
   There is no slip physics: 'slip' is the measured distance between the piece's grip point and the tool's contact point (it catches a piece that does not follow its tool).
   The arm is not checked against the robot's own body or the terrain. The shuffle moves the crew model's robot directly (slowly), outside its path rules. */
(function (root) {
'use strict';
root.LI_GRIP_VIEW = { on: false };
if (typeof window === 'undefined' || typeof document === 'undefined') return;
const Q0 = new URLSearchParams(location.search);
if (Q0.get('game') !== 'gift' || Q0.get('crew') !== '1' || Q0.get('grip') !== '1' || Q0.get('physical') === '0') return;
const GM = root.LI_GRIP_MODEL; if (!GM) return;
const hyp = Math.hypot, clamp = (v, a, b) => v < a ? a : v > b ? b : v, PI = Math.PI;
const wrap = a => { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a; };
const wrapPi = a => { a = wrap(a); if (a > PI / 2) a -= PI; if (a < -PI / 2) a += PI; return a; };   /* a line has no head or tail: error modulo half a turn */
const toward = (v, g, m) => Math.abs(g - v) <= m ? g : v + Math.sign(g - v) * m;
let A = null, T = null, J = null, CS = null, MD = null, L = null;
const V = { blocked: [], left: [], swapped: [], t: 0, bots: {}, botList: [], pieces: {}, pieceList: [], beams: {}, beamList: [], beamWhy: {}, grp: null, errs: [], jumps: 0, setBacks: 0, edged: [], gaveUp: [], retryLog: [], jumpLog: [], wdt: 0, loose: 0, fallbacks: 0, maxStep: 0, cam: { on: Q0.get('gripcam') === '1', follow: null, saved: null, ang: null, side: 0, chk: 0, off: Number(Q0.get('gripang') || 1.0), zoom: Number(Q0.get('gripzoom') || 1), look: null }, ui: {}, frames: 0, uiT: 0 };
const ERR = (tag, e) => { if (V.errs.length < 30) V.errs.push(tag + ' ' + (e && e.message || e)); };
const rt = () => { try { return A.li().campstart.rt(); } catch (e) { return null; } };
const gy = (x, z) => A.groundY(x, z);

/* ---------------- tuning ---------------- */
const K = { BLOCK_T: 4, BACK_HANG: 8, CLAW_STAND: .668, OVER_MAX: 40, LOWER_REFUSALS: 4, LOWER_GAP: .5, EDGE_OFF: .9, HOVER: .18, DESCEND: .22, LIFT_RATE: .32, LOWER_RATE: .2, WRIST_V: .7, YAW_RATE: 2.0, YAW_HELD: 1.2, TOOL_YAW_RATE: 1.6, JOINT_RATE: 2.2, ROPE_W: 1.3, SHUFFLE_V: .4, PADL: .075, PALLET: .07, SWIVEL: .17, SHELL_OPEN: 1.0, SHELL_RATE: 1.4, READY_UP: .18, LIFT_UP: .16, LIFT_MAX: .7, RETRY_T: 8, BEAM_LIFT: .9, CLAW_V: .45, CLAW_CLOSE: .3, CLAW_SPREAD: .16, CLAW_BACK: .96 };
const DROP = { grapple: .15, pinch: .17, suction: .21, magnet: .12 };   /* m: wrist point to the tool's contact plane (the piece's top face; for the gripper the middle of the rope bundle) */
const HALF = { planks: .04, rope: .07, glass: .01, metal: .22 };      /* m: half height of a piece lying at rest */
const RIG = { LIM: [[-1.1, 1.1], [-.2, 3.4], [-3.2, .4], [-1.2, 2.7]], Q0: [.37, 3.0, -2.8, 1.1] };   /* the family arm's joint limits and elbow-up start, as measured on the live rig for custody_arm.js */
/* per robot kind, in the robot's own LOCAL units (times the node's world scale = metres): turn = angle from straight ahead to the side the arm works on; stand = robot origin to grip point;
   reach = shoulder to grip point (horizontal) the arm can do; mount = boom shoulder; L1, L2 = boom links; carry = where the piece rides (lat, bottom height, fwd); carryYaw = plank axis to robot forward (0 = across) */
const CFG = {
  family: { arm: 'rig', turn: .352, stand: .58, reach: [.3, .68], payload: 25, stow: [0, 0, 0], carry: { lat: .2, bottom: .08, fwd: .544 }, carryYaw: 0 },
  /* the code-built boom lives UNDER THE SHELL on the robot's back: the model's own shell_l / shell_r plates swing up, the boom unfolds out, works, folds back in, and the shell closes over it. Folded, its two links lie flat along the back, one on the other, pointing to the rear (stow: the wrist just over the turntable), inside the shell's own length.
     The boom is short and thick: L1 is the upper link; the forearm is a sleeve of length L2 with a rod that telescopes out of it up to L2x when the piece is further off */
  roller: { arm: 'boom', turn: PI / 2, stand: 1.05, reach: [.2, 1.3], payload: 25, mount: [0, .33, -.1], L1: .42, L2: .42, L2x: .95, stow: [0, .375, -.1], fold: -1, carry: { lat: 1.0, bottom: .35, fwd: 0 }, carryYaw: PI / 2 },
  crab: { arm: 'boom', turn: PI / 2, stand: .9, reach: [.3, 1.3], payload: 25, mount: [-.15, .27, .25], L1: .42, L2: .42, L2x: .9, stow: [-.15, .315, .25], fold: -1,   /* beside the plant pot (which sits at +x), not under it */ carry: { lat: 1.0, bottom: .4, fwd: 0 }, carryYaw: PI / 2 }
};
const cfgOf = kind => CFG[kind] || CFG.crab;
const PIECE_COL = { planks: [0xa88a5c, 0x9a7448, 0xb59868], rope: [0xb19a6b, 0xa68f60, 0xc2ad7c], glass: [0x58b8a4, 0x6fb9a8, 0x4aa38f], metal: [0x8d9291, 0x7b8180, 0x9a6a4a] };
const PAINT = { cream: 0xd8cfae, rust: 0x8a5a3a, iron: 0x4a4f52, yellow: 0xd9a520, blue: 0x5f7f8f, rubber: 0x26282a, pad: 0xe6dcc0 };

/* ---------------- small THREE helpers and scratch ---------------- */
let _mats = {}, _v1, _v2, _v3, _v4, _q1, _q2, _q3, _m1, _m2, _e1, UP, XAX, YAX, ZAX, DOWN;
const mat = (col, o) => { const k = col + JSON.stringify(o || 0); return _mats[k] || (_mats[k] = new T.MeshStandardMaterial(Object.assign({ color: new T.Color(col).convertSRGBToLinear(), roughness: .85, metalness: .05, flatShading: true }, o || {}))); };
const box = (g, w, h, d, x, y, z, m) => { const q = new T.Mesh(new T.BoxGeometry(w, h, d), m); q.position.set(x, y, z); q.castShadow = true; g.add(q); return q; };
const cyl = (g, r0, r1, h, x, y, z, m, seg) => { const q = new T.Mesh(new T.CylinderGeometry(r0, r1, h, seg || 8), m); q.position.set(x, y, z); q.castShadow = true; g.add(q); return q; };
const trisOf = o => { let n = 0; o.traverse(m => { if (m.isMesh && m.geometry) n += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3; }); return n; };

/* ---------------- the tool heads (origin: the wrist point; they hang down -y; x is the tool's long axis) ---------------- */
function buildTool(kind) {
  const g = new T.Group(); g.name = 'grip_tool_' + kind; const cream = mat(PAINT.cream), rust = mat(PAINT.rust), iron = mat(PAINT.iron, { metalness: .3 }), yel = mat(PAINT.yellow), blue = mat(PAINT.blue), rub = mat(PAINT.rubber, { roughness: .95 });
  cyl(g, .055, .06, .05, 0, -.025, 0, rust); cyl(g, .062, .062, .014, 0, -.045, 0, yel);            /* the wrist coupler and its locking collar */
  const ud = g.userData = { kind, parts: {} };
  if (kind === 'grapple') {
    box(g, .46, .05, .08, 0, -.075, 0, cream); box(g, .1, .02, .084, 0, -.075, 0, blue);
    ud.parts.jaws = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const j = new T.Group(); j.position.set(sx * .18, -.1, 0); box(j, .05, .13, .028, 0, -.062, sz * .014, iron); box(j, .05, .028, .03, 0, -.112, -sz * .012, rust); box(j, .054, .03, .05, 0, -.012, sz * .012, yel); j.userData = { sx, sz }; g.add(j); ud.parts.jaws.push(j); }
  } else if (kind === 'pinch') {
    box(g, .16, .05, .12, 0, -.075, 0, cream); box(g, .05, .02, .124, 0, -.075, 0, blue);
    ud.parts.jaws = [];
    for (const sz of [-1, 1]) { const j = new T.Group(); j.position.set(0, -.1, 0); box(j, .12, .16, .022, 0, -.075, sz * .011, iron); box(j, .11, .1, .016, 0, -.09, -sz * .006, mat(PAINT.pad)); box(j, .124, .03, .04, 0, -.01, sz * .012, yel); j.userData = { sz }; g.add(j); ud.parts.jaws.push(j); }
  } else if (kind === 'suction') {
    cyl(g, .022, .022, .08, 0, -.09, 0, iron, 8); const s = new T.Group(); s.position.y = -.08; g.add(s);   /* a stem: a pane lies lower than any other piece and the family arm's wrist does not go that low */
    box(s, .26, .03, .04, 0, -.065, 0, cream); box(s, .04, .03, .18, -.1, -.065, 0, cream); box(s, .04, .03, .18, .1, -.065, 0, cream); box(s, .07, .04, .07, 0, -.07, 0, blue);
    ud.parts.cups = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const c = new T.Group(); c.position.set(sx * .1, -.08, sz * .07); s.add(c); cyl(c, .012, .012, .02, 0, -.01, 0, iron, 6); const cup = cyl(c, .016, .036, .03, 0, -.035, 0, rub, 10); c.userData = { cup, sx, sz }; ud.parts.cups.push(c); }
    ud.parts.lamp = box(g, .03, .02, .03, 0, -.045, .05, new T.MeshStandardMaterial({ color: 0x222222, emissive: new T.Color(0x000000), roughness: .6 }));
  } else {
    cyl(g, .07, .1, .03, 0, -.065, 0, cream, 10); cyl(g, .13, .13, .04, 0, -.1, 0, iron, 12); cyl(g, .134, .134, .014, 0, -.092, 0, yel, 12);
    ud.parts.lamp = box(g, .03, .02, .03, 0, -.052, .08, new T.MeshStandardMaterial({ color: 0x222222, emissive: new T.Color(0x000000), roughness: .6 }));
  }
  g.visible = false; return g;
}
/* the drawn tool shows the state numbers: jaw opening in metres (distance between the inner jaw faces), cup squash and lamp from the vacuum, lamp from the magnet switch */
function drawTool(B) {
  const g = B.tools[B.mounted]; if (!g) return; const ud = g.userData;
  if (ud.kind === 'grapple' || ud.kind === 'pinch') { const js = ud.parts.jaws; for (let i = 0; i < js.length; i++) js[i].position.z = js[i].userData.sz * B.open / 2; }
  else if (ud.kind === 'suction') { const cs = ud.parts.cups; for (let i = 0; i < cs.length; i++) cs[i].userData.cup.scale.y = 1 - .25 * B.vac; ud.parts.lamp.material.emissive.setRGB(B.vac >= .6 ? .1 : .6 * B.vac, B.vac >= .6 ? .9 : .3 * B.vac, .05); }
  else ud.parts.lamp.material.emissive.setRGB(B.magOn ? .95 : 0, B.magOn ? .25 : 0, 0);
}
const openOf = tool => tool === 'grapple' || tool === 'pinch' ? GM.TOOLS[tool].open : 0;

/* ---------------- the pieces ---------------- */
function pieceGeo(kind) {
  if (kind === 'planks') return new T.BoxGeometry(1.4, .08, .2);
  if (kind === 'rope') { const g = new T.TorusGeometry(.2, .07, 5, 10); g.rotateX(PI / 2); return g; }   /* a coil lying flat: its ring in the ground plane */
  if (kind === 'glass') return new T.BoxGeometry(.36, .02, .28);                                          /* a pane (crew.js draws a small bottle shape for glass; with the grip on it is a flat pane the cups can seal on) */
  return new T.CylinderGeometry(.24, .24, .44, 8);
}
function buildPieces() {
  const geos = {}, beamGeo = new T.BoxGeometry(3.0, .12, .24);
  for (const p of J.pieces) {
    if (p.long) {
      try { GM.plan(Object.assign({ id: p.id, kind: 'planks', com: 0 }, GM.SHAPES.beam)); } catch (e) { V.beamWhy[p.id] = e.message; }
      const m = new T.Mesh(beamGeo, mat(0x9a7448)); m.castShadow = true; m.receiveShadow = true; m.name = 'grip_beam_' + p.id; V.grp.add(m);
      const b = { id: p.id, p, mesh: m, set: false, x: p.x, z: p.z, yaw: (p.yaw || 0) - PI / 2, base: gy(p.x, p.z), last: new T.Vector3() }; V.beams[p.id] = b; V.beamList.push(b); continue;
    }
    const k = p.kind, geo = geos[k] || (geos[k] = pieceGeo(k)), col = PIECE_COL[k][p.id.charCodeAt(2) % 3];
    const m = new T.Mesh(geo, k === 'glass' ? mat(col, { transparent: true, opacity: .78, roughness: .25 }) : mat(col)); m.castShadow = true; m.receiveShadow = true; m.name = 'grip_piece_' + p.id;
    m.position.set(p.x, gy(p.x, p.z) + HALF[k], p.z); m.rotation.set(0, p.yaw || 0, 0, 'YXZ'); V.grp.add(m);
    const P = { id: p.id, kind: k, mesh: m, held: null, sup: gy(p.x, p.z), last: m.position.clone() }; V.pieces[p.id] = P; V.pieceList.push(P);
    GM.addPiece(L, Object.assign({ id: p.id, kind: k, place: 'rest:shore' }, GM.SHAPES[k]));
  }
}
const pieceYaw = P => _e1.setFromQuaternion(P.mesh.quaternion, 'YXZ').y;
/* the lowest point of a piece (its underside; for a coil the lowest part of its bundle) */
function bottomOf(P) { if (P.kind === 'rope') { const up = _v4.set(0, 1, 0).applyQuaternion(P.mesh.quaternion); return P.mesh.position.y - .2 * Math.sqrt(Math.max(0, 1 - up.y * up.y)) - .07; } return P.mesh.position.y - HALF[P.kind]; }
function groundUnder(P) { const p = P.mesh.position; let m = gy(p.x, p.z); if (P.kind === 'planks') { const y = pieceYaw(P), c = Math.cos(y) * .6, s = Math.sin(y) * .6; m = Math.max(m, gy(p.x + c, p.z - s), gy(p.x - c, p.z + s)); } return m; }
/* the two-robot beam: drawn from the crew model's own numbers (its lift 0..1), continuous; once the team has lowered it, it stays where it lies */
function drawBeams() {
  for (let i = 0; i < V.beamList.length; i++) {
    const b = V.beamList[i], p = b.p, pl = p.place;
    if (pl.charCodeAt(0) === 116 /* team */) { let T0 = null; for (let j = 0; j < J.teams.length; j++) if (J.teams[j].piece === p.id) T0 = J.teams[j]; if (T0) { const rf = MD.robotOf(J, T0.front), rr = MD.robotOf(J, T0.rear); b.x = (rf.x + rr.x) / 2 - T0.n.x * 1.25; b.z = (rf.z + rr.z) / 2 - T0.n.z * 1.25; b.yaw = Math.atan2(T0.d.x, T0.d.z) - PI / 2; } }
    if (pl.charCodeAt(0) !== 104 /* heap */) { let under = 0; for (let j = 0; j < V.beamList.length; j++) { const o = V.beamList[j]; if (o !== b && o.set && hyp(o.x - b.x, o.z - b.z) < 1.2) under++; } const tb = gy(b.x, b.z) + under * .13; b.base = b.baseSet && pl.charCodeAt(0) === 116 ? toward(b.base, tb, .05) : tb; b.baseSet = true; }   /* carried: the height follows the ground (and a beam already lying there) at no more than 5 cm a step, never in one jump */ else b.set = true;
    b.mesh.position.set(b.x, b.base + .12 + (b.set ? 0 : p.lift * K.BEAM_LIFT), b.z); b.mesh.rotation.y = b.yaw;
  }
}

/* ---------------- the family arm: joints solved so the wrist is at a point and the tool axis points down ---------------- */
function rigNodes(node) { const g = n => node.getObjectByName(n); const q = { base: g('arm_base'), mid: g('arm_mid'), tip: g('arm_tip'), fl: g('finger_l'), fr: g('finger_r') }; return q.base && q.mid && q.tip && q.base.isMesh ? q : null; }
function rigApply(n, q) { n.base.quaternion.setFromAxisAngle(YAX, q[0]).multiply(_q3.setFromAxisAngle(XAX, q[1])); n.mid.quaternion.setFromAxisAngle(XAX, q[2]); n.tip.quaternion.setFromAxisAngle(XAX, q[3]); n.base.updateMatrixWorld(true); }
const SV = { r0: new Float64Array(5), r1: new Float64Array(5), Jm: new Float64Array(20), M: new Float64Array(20), qn: new Float64Array(4), dq: new Float64Array(4), fz: new Uint8Array(4), qs: new Float64Array(4) };
function rigRes(n, q, P, out) { rigApply(n, q); _v1.set(0, 0, K.PADL).applyMatrix4(n.tip.matrixWorld); _v2.set(0, 0, 1).transformDirection(n.tip.matrixWorld); out[0] = _v1.x - P.x; out[1] = _v1.y - P.y; out[2] = _v1.z - P.z; out[3] = .12 * _v2.x; out[4] = .12 * _v2.z;   /* the wrist point counts for more than a perfectly plumb tool */ return out[0] * out[0] + out[1] * out[1] + out[2] * out[2] + out[3] * out[3] + out[4] * out[4]; }
function solve4(M) {   /* Gaussian elimination, 4 by 5 augmented, in place; answer in SV.dq; false when singular */
  for (let c = 0; c < 4; c++) { let p = c; for (let r = c + 1; r < 4; r++) if (Math.abs(M[r * 5 + c]) > Math.abs(M[p * 5 + c])) p = r; if (Math.abs(M[p * 5 + c]) < 1e-14) return false;
    if (p !== c) for (let k = 0; k < 5; k++) { const t = M[c * 5 + k]; M[c * 5 + k] = M[p * 5 + k]; M[p * 5 + k] = t; }
    for (let r = c + 1; r < 4; r++) { const f = M[r * 5 + c] / M[c * 5 + c]; for (let k = c; k < 5; k++) M[r * 5 + k] -= f * M[c * 5 + k]; } }
  for (let r = 3; r >= 0; r--) { let s = M[r * 5 + 4]; for (let k = r + 1; k < 4; k++) s -= M[r * 5 + k] * SV.dq[k]; SV.dq[r] = s / M[r * 5 + r]; } return true;
}
function rigSolve(n, q, P, iters) {   /* damped least squares, numeric Jacobian, joint limits clamp; q is changed in place; returns the remaining error in metres (root of the cost) */
  let lam = .05, c0 = rigRes(n, q, P, SV.r0);
  for (let it = 0; it < iters && c0 > 1e-10; it++) {
    for (let j = 0; j < 4; j++) { const h = 1e-4, v = q[j]; q[j] = v + h; rigRes(n, q, P, SV.r1); q[j] = v; for (let i = 0; i < 5; i++) SV.Jm[i * 4 + j] = (SV.r1[i] - SV.r0[i]) / h; }
    /* a joint that stands on its limit and is pushed further out is held (its column is taken out) and the step is worked out again without it */
    let okStep = false; SV.fz[0] = SV.fz[1] = SV.fz[2] = SV.fz[3] = 0;
    for (let pass = 0; pass < 3; pass++) {
      for (let a = 0; a < 4; a++) { for (let b = 0; b < 4; b++) { let s = 0; if (!SV.fz[a] && !SV.fz[b]) for (let i = 0; i < 5; i++) s += SV.Jm[i * 4 + a] * SV.Jm[i * 4 + b]; SV.M[a * 5 + b] = s + (a === b ? (SV.fz[a] ? 1 : lam) : 0); } let g = 0; if (!SV.fz[a]) for (let i = 0; i < 5; i++) g += SV.Jm[i * 4 + a] * SV.r0[i]; SV.M[a * 5 + 4] = -g; }
      if (!solve4(SV.M)) break; okStep = true; let again = false;
      for (let j = 0; j < 4; j++) if (!SV.fz[j] && ((q[j] <= RIG.LIM[j][0] + 1e-9 && SV.dq[j] < 0) || (q[j] >= RIG.LIM[j][1] - 1e-9 && SV.dq[j] > 0))) { SV.fz[j] = 1; again = true; }
      if (!again) break;
    }
    if (!okStep) { lam *= 4; continue; }
    for (let j = 0; j < 4; j++) SV.qn[j] = clamp(q[j] + SV.dq[j], RIG.LIM[j][0], RIG.LIM[j][1]);
    const c1 = rigRes(n, SV.qn, P, SV.r1);
    if (c1 < c0) { for (let j = 0; j < 4; j++) q[j] = SV.qn[j]; for (let i = 0; i < 5; i++) SV.r0[i] = SV.r1[i]; c0 = c1; lam = Math.max(1e-4, lam * .5); } else lam *= 4;
  }
  return Math.sqrt(c0);
}
function stepJ(cur, goal, m) { let same = true; for (let i = 0; i < 4; i++) { const g = goal ? goal[i] : 0; cur[i] = toward(cur[i], g, m); if (Math.abs(cur[i] - g) > 1e-6) same = false; } return same; }

/* ---------------- the boom for a robot with no arm mesh ---------------- */
function buildBoom(B) {
  const g = new T.Group(); g.name = 'grip_boom_' + B.rid; const cream = mat(PAINT.cream), rust = mat(PAINT.rust), blue = mat(PAINT.blue), iron = mat(PAINT.iron), yel = mat(PAINT.yellow);
  const ud = g.userData = {};
  ud.base = new T.Group(); cyl(ud.base, .1, .13, .1, 0, -.06, 0, iron, 10); cyl(ud.base, .085, .085, .09, 0, .01, 0, rust, 10); g.add(ud.base);
  ud.l1 = new T.Group(); box(ud.l1, .12, .11, 1, 0, 0, .5, cream); box(ud.l1, .128, .118, .14, 0, 0, .3, blue); g.add(ud.l1);
  ud.el = new T.Group(); const e = cyl(ud.el, .07, .07, .13, 0, 0, 0, rust, 10); e.rotation.z = PI / 2; g.add(ud.el);
  ud.l2 = new T.Group(); box(ud.l2, .1, .095, 1, 0, 0, .5, cream); box(ud.l2, .108, .103, .1, 0, 0, .93, yel); g.add(ud.l2);   /* the sleeve */
  ud.l2b = new T.Group(); box(ud.l2b, .06, .058, 1, 0, 0, .5, iron); g.add(ud.l2b);                                                  /* the rod that slides out of it */
  ud.wr = new T.Group(); cyl(ud.wr, .05, .05, .06, 0, .02, 0, iron, 8); g.add(ud.wr);
  V.grp.add(g); return g;
}
/* the robot's frame, read from the node: world scale (matrixWorld), heading, origin */
function frame(B) { const n = B.node; n.updateMatrixWorld(true); B.k = _v1.setFromMatrixColumn(n.matrixWorld, 0).length(); B.fy = n.rotation.y; B.fc = Math.cos(B.fy); B.fs = Math.sin(B.fy); }
const toW = (B, lat, h, fwd, out) => out.set(B.node.position.x + (lat * B.fc + fwd * B.fs) * B.k, B.node.position.y + h * B.k, B.node.position.z + (-lat * B.fs + fwd * B.fc) * B.k);
function shoulder(B, out) { if (B.cfg.arm === 'rig') return B.n.base.getWorldPosition(out); const m = B.cfg.mount; return out.set(m[0], m[1], m[2]).applyMatrix4(B.node.matrixWorld); }
/* one kinematic step: the wrist goes toward B.goal (world) when B.hasGoal, else it stows / folds. Sets B.pad (measured wrist point), B.down (the tool's hanging direction), B.contact; draws arm, tool and the held piece. */
function kin(B, dt) {
  const node = B.node; if (!node) return; frame(B); const rig = B.cfg.arm === 'rig', n = B.n; if (rig && !n) return;
  if (rig && n.fl.visible) { n.fl.visible = false; n.fr.visible = false; }               /* the tool head sits where the two stock fingers were */
  /* the commanded wrist point is kept in the robot's own frame (metres along its lateral, up, forward) so it rides with the robot; it moves toward the goal at WRIST_V */
  let stowed = false;
  if (B.hasGoal || !rig) {
    const st = B.cfg.stow, G0 = B.hasGoal ? B.goal : toW(B, st[0], st[1], st[2], _v2);
    const gx = G0.x - node.position.x, gz = G0.z - node.position.z, gl = gx * B.fc - gz * B.fs, gf = gx * B.fs + gz * B.fc, gh = G0.y - node.position.y;
    if (!B.hasW) { if (rig) { rigApply(n, B.q); _v1.set(0, 0, K.PADL).applyMatrix4(n.tip.matrixWorld); const wx = _v1.x - node.position.x, wz = _v1.z - node.position.z; B.wl[0] = wx * B.fc - wz * B.fs; B.wl[1] = _v1.y - node.position.y; B.wl[2] = wx * B.fs + wz * B.fc; B.unf = false; } else { B.wl[0] = gl; B.wl[1] = gh; B.wl[2] = gf; } B.hasW = true; }
    const dl = gl - B.wl[0], dh = gh - B.wl[1], df = gf - B.wl[2], l = hyp(dl, dh, df), m = K.WRIST_V * dt;
    if (l <= m) { B.wl[0] = gl; B.wl[1] = gh; B.wl[2] = gf; stowed = !B.hasGoal; } else { B.wl[0] += dl * m / l; B.wl[1] += dh * m / l; B.wl[2] += df * m / l; }
    B.w.set(node.position.x + B.wl[0] * B.fc + B.wl[2] * B.fs, node.position.y + B.wl[1], node.position.z - B.wl[0] * B.fs + B.wl[2] * B.fc);
  }
  if (rig) {
    if (B.hasGoal) {
      let er = rigSolve(n, B.qg, B.w, dt > 0 ? 14 : 4);
      if (er > .012 && dt > 0) { for (let j = 0; j < 4; j++) { SV.qs[j] = B.qg[j]; B.qg[j] = RIG.Q0[j]; } const e2 = rigSolve(n, B.qg, B.w, 60); if (e2 < er) B.resolves++; else for (let j = 0; j < 4; j++) B.qg[j] = SV.qs[j]; }   /* stuck: solved again from the elbow-up start; kept when it is better */
      if (B.unf) { B.q[0] = B.qg[0]; B.q[1] = B.qg[1]; B.q[2] = B.qg[2]; B.q[3] = B.qg[3]; } else if (stepJ(B.q, B.qg, K.JOINT_RATE * dt)) B.unf = true;   /* unfolding goes at the joint rate; once unfolded the joints are the solved pose (the wrist point itself is rate limited) */
      B.folded = false;
    } else { B.hasW = false; B.folded = stepJ(B.q, null, K.JOINT_RATE * dt); B.qg[0] = RIG.Q0[0]; B.qg[1] = RIG.Q0[1]; B.qg[2] = RIG.Q0[2]; B.qg[3] = RIG.Q0[3]; }
    rigApply(n, B.q); B.pad.set(0, 0, K.PADL).applyMatrix4(n.tip.matrixWorld); B.down.set(0, 0, 1).transformDirection(n.tip.matrixWorld); { const ang = Math.acos(clamp(-B.down.y, -1, 1)); if (ang > 1e-4) B.down.lerp(_v1.set(0, -1, 0), Math.min(1, K.SWIVEL / ang)).normalize(); }   /* the head hangs on a swivel with SWIVEL radians of play: a wrist within that of plumb carries a plumb tool */
    B.ikErr = B.hasGoal ? B.pad.distanceTo(B.w) : 0;
  } else {
    const c = B.cfg, S0 = shoulder(B, B.S0), k = B.k, L1 = c.L1 * k, L2n = c.L2 * k, L2x = (c.L2x || c.L2) * k, W = B.pad.copy(B.w);
    const sw = _v3.copy(W).sub(S0), R = L1 + L2x - .01; if (sw.length() > R) { W.copy(S0).addScaledVector(sw.normalize(), R); const wx = W.x - node.position.x, wz = W.z - node.position.z; B.wl[0] = wx * B.fc - wz * B.fs; B.wl[1] = W.y - node.position.y; B.wl[2] = wx * B.fs + wz * B.fc; }
    B.down.set(0, -1, 0); B.folded = stowed; B.ikErr = W.distanceTo(B.w);
    /* elbow: in the vertical plane through shoulder and wrist, above the line between them */
    const u = _v3.copy(W).sub(S0), D = Math.max(.05, u.length()), L2 = clamp(D - .5 * L1, L2n, L2x), a = clamp((L1 * L1 - L2 * L2 + D * D) / (2 * D), -L1, L1), hgt = Math.sqrt(Math.max(0, L1 * L1 - a * a)); u.multiplyScalar(1 / D);
    /* the elbow stands up over the line from shoulder to wrist while the boom works; as the wrist comes home to the stow point the elbow swings down to the rear until both links lie flat along the back */
    const st = c.stow, fd = hyp(B.wl[0] - st[0] * k, B.wl[1] - st[1] * k, B.wl[2] - st[2] * k) / (.6 * k), ft = clamp(1 - fd, 0, 1), f = ft * ft * (3 - 2 * ft); B.foldF = f;
    const nrm = _v4.set(0, 1, 0).addScaledVector(u, -u.y).multiplyScalar(1 - f), fl = _v1.set(B.fs * c.fold, 0, B.fc * c.fold); fl.addScaledVector(u, -fl.dot(u)); nrm.addScaledVector(fl, f); if (nrm.lengthSq() < 1e-8) nrm.copy(fl.lengthSq() > 1e-8 ? fl : UP); nrm.normalize();
    const side = B.side.crossVectors(u, nrm).normalize();
    const E = B.E.copy(S0).addScaledVector(u, a).addScaledVector(nrm, hgt), ud = B.boom.userData;
    ud.base.position.copy(S0); ud.base.quaternion.setFromAxisAngle(YAX, B.fy);
    ud.l1.position.copy(S0); ud.l1.quaternion.setFromUnitVectors(ZAX, _v1.copy(E).sub(S0).normalize()); ud.l1.scale.set(1, 1, S0.distanceTo(E));
    ud.el.position.copy(E); ud.el.quaternion.setFromUnitVectors(XAX, side);
    ud.l2.position.copy(E); ud.l2.quaternion.setFromUnitVectors(ZAX, _v1.copy(W).sub(E).normalize()); { const fl2 = E.distanceTo(W); ud.l2.scale.set(1, 1, Math.min(L2n, fl2)); ud.l2b.position.copy(E); ud.l2b.quaternion.copy(ud.l2.quaternion); ud.l2b.scale.set(1, 1, fl2); }
    ud.wr.position.copy(W);
    if (B.sh) { B.sh.a.rotation.z = B.sh.za + K.SHELL_OPEN * B.cov; B.sh.b.rotation.z = B.sh.zb - K.SHELL_OPEN * B.cov; }   /* the two shell plates swing up and out like wing cases */
  }
  /* the tool head: hangs along the wrist's down direction, turned about it by the tool's yaw */
  const tg = B.tools[B.mounted];
  if (B.shown !== B.mounted) { for (const k in B.tools) B.tools[k].visible = k === B.mounted && !B.hid; B.shown = B.mounted; }
  if (tg) { tg.position.copy(B.pad); tg.quaternion.setFromUnitVectors(DOWN, B.down).multiply(_q2.setFromAxisAngle(YAX, B.toolYaw)); tg.updateMatrixWorld(true); drawTool(B); }
  B.contact.copy(B.pad).addScaledVector(B.down, DROP[B.mounted] || .12); if (B.P && B.P.held === B.rid && B.ikErr > B.ikMax) B.ikMax = B.ikErr;
  /* the held piece moves only because the tool moved */
  const P = B.P;
  if (B.cw.on && B.cl) return clawPose(B);
  if (P && P.held === B.rid && tg) {
    if (P.kind === 'rope') ropePose(B, P);
    else { _m1.copy(tg.matrixWorld).multiply(B.rel); _m1.decompose(P.mesh.position, P.mesh.quaternion, _v3); }
    P.mesh.updateMatrixWorld(true);
  }
}
/* a coil pinched at its rim: while the pinch point is less than the ring's diameter above the support the far rim still rests on it and the coil tilts; higher, it hangs straight down from the gripper.
   The coil lies away from the gripper along the jaws' closing direction (it turns with the tool). */
function ropePose(B, P) {
  const R = .2, pw = B.contact, h = Math.max(0, pw.y - (B.ys + .07)), th = h >= 2 * R ? PI / 2 : Math.asin(h / (2 * R)), dx = -Math.sin(B.toolYaw) * B.ropeSign, dz = -Math.cos(B.toolYaw) * B.ropeSign;
  P.mesh.position.set(pw.x + dx * R * Math.cos(th), pw.y - R * Math.sin(th), pw.z + dz * R * Math.cos(th));
  P.mesh.quaternion.setFromAxisAngle(_v1.set(dz, 0, -dx), -th);
  B.ropeTh = th; B.ropeH = h; B.rdx = dx; B.rdz = dz;
}

/* ---------------- measurements for the ledger ---------------- */
/* the grip point of a piece (world, into B.gp) and the yaw the tool must have there (B.gpYaw; NaN: any) */
function gripPoint(B, P) {
  const p = P.mesh.position;
  if (P.kind === 'rope') { const S0 = shoulder(B, _v1), dx = S0.x - p.x, dz = S0.z - p.z, l = hyp(dx, dz) || 1; B.gp.set(p.x + dx / l * .2, p.y, p.z + dz / l * .2); B.gpYaw = Math.atan2(dx, dz); return; }   /* the rim point nearest the shoulder; the jaws close along the line to the coil's centre */
  B.gp.set(p.x, p.y + HALF[P.kind], p.z); B.gpYaw = P.kind === 'metal' ? NaN : pieceYaw(P);
}
/* the grip point as it is NOW on the piece (it moved with the piece): for the slip number */
function gripNow(B, P, out) { if (P.kind === 'rope') return out.set(P.mesh.position.x - B.rdx * .2 * Math.cos(B.ropeTh), P.mesh.position.y + .2 * Math.sin(B.ropeTh), P.mesh.position.z - B.rdz * .2 * Math.cos(B.ropeTh)); return out.copy(B.gripL).applyMatrix4(P.mesh.matrixWorld); }
const slipOf = (B, P) => B.cw.on ? Math.abs(P.mesh.position.distanceTo(B.pad) - B.seatDist) : Math.abs(gripNow(B, P, _v1).distanceTo(B.contact) - B.seatDist);
function seatWitness(B, P) {
  const tg = B.tools[B.mounted], w = B.wit.seat; w.handDist = B.contact.distanceTo(B.gp); w.alignErr = isNaN(B.gpYaw) ? 0 : wrapPi(B.toolYaw - B.gpYaw);
  P.mesh.updateMatrixWorld(true); const inv = _m2.copy(P.mesh.matrixWorld).invert();
  if (B.mounted === 'grapple') { const wid = P.mesh.geometry.parameters.depth; for (let i = 0; i < 2; i++) { w.jaws[i].along = _v1.set(i ? .18 : -.18, 0, 0).applyMatrix4(tg.matrixWorld).applyMatrix4(inv).x; w.jaws[i].gap = B.open - wid; } }
  else if (B.mounted === 'pinch') w.padGap = B.open;
  else if (B.mounted === 'suction') { const cs = tg.userData.parts.cups; for (let i = 0; i < 4; i++) { const q = cs[i].getWorldPosition(_v1).addScaledVector(B.down, .05).applyMatrix4(inv); w.cups[i].u = q.x; w.cups[i].v = q.z; w.cups[i].gap = Math.max(0, q.y - .01); w.cups[i].vac = B.vac; } }
  else { w.on = B.magOn; w.faceGap = Math.max(0, B.contact.y - (P.mesh.position.y + HALF.metal)); }
  return w;
}
function ask(B, to, w) { try { B.cause = GM.advance(L, B.gid, to, w, V.t); B.refusal = null; B.phase = to; B.phaseT = V.t; B.capDirty = true; return true; } catch (e) { if (!e.refused) throw e; const r = e.message.slice(14); if (r !== B.refusal) { B.refusal = r; B.refusals++; B.capDirty = true; } return false; } }

/* a refused 'lower' (the place already holds a piece) is asked again at most every LOWER_GAP s; after LOWER_REFUSALS refusals the robot does not wait for ever:
   the crew model puts it in 'back' and the tool sets the piece down on the ground at the heap's edge (ledger place rest:edge:<kind>:<id>), where it lies on the shore and is offered again after the model's RETRY */
/* the same honest way out when the piece cannot be got over its place at all (the arm cannot reach it and the body cannot walk nearer): after OVER_MAX s it is set down where it hangs, on the ground by the heap */
function overWatch(B, mr, dt) {
  B.overT = (B.overT || 0) + dt;
  if (B.overT > K.OVER_MAX && !B.back && MD.edgeBack(J, B.rid, 'it could not be brought over ' + B.dest.key.slice(5) + ' in ' + K.OVER_MAX + ' s')) { B.edge = /^rest:heap:/.test(B.dest.key) ? 'reach' : false; B.overT = 0; }
}
function tryLower(B, mr, w) {
  if (ask(B, 'lower', w)) { B.lowerRef = 0; return true; }
  if (!/already holds a piece/.test(B.refusal || '') || B.back) return false;
  if (V.t - (B.lowerT === undefined ? -9 : B.lowerT) >= K.LOWER_GAP) { B.lowerT = V.t; B.lowerRef = (B.lowerRef || 0) + 1; }
  if (B.lowerRef >= K.LOWER_REFUSALS && MD.edgeBack(J, B.rid, 'the place ' + B.dest.key.slice(5) + ' would not take it (' + B.lowerRef + ' refusals)')) { B.edge = 'refused'; B.lowerRef = 0; }
  return false;
}

/* ---------------- where a piece is set down (into B.dest) ---------------- */
function destOf(B, mr, P) {
  const k = P.kind, D = B.dest;
  if (mr.role === 'hauler' && mr.slot && mr.slot.intake !== undefined) { const s = J.intake[mr.slot.intake]; D.key = 'rest:intake:' + s.i; D.x = s.x; D.z = s.z; D.sup = gy(s.x, s.z) + K.PALLET; D.yaw = NaN; return; }
  /* at the foot of the heap, on the side the robots come from: a small neat stack per kind */
  const h = J.heaps[mr.slot.heap], n = mr.slot.n | 0, dx = h.stand.x - h.x, dz = h.stand.z - h.z, l = hyp(dx, dz) || 1, ux = dx / l, uz = dz / l, vx = uz, vz = -ux;
  let out = 1.0, lat = 0, lay = 0, hh = 2 * HALF[k];
  if (k === 'planks') { lat = (n % 3 - 1) * .25; lay = Math.floor(n / 3); }
  else if (k === 'glass') { lay = n; hh = .022; }
  else if (k === 'rope') { lat = (n % 2 - .5) * .6; lay = Math.floor(n / 2); hh = .145; }
  else { lat = (n % 3 - 1) * .55; out = 1.0 + Math.floor(n / 3) * .55; }
  D.x = h.x + ux * out + vx * lat; D.z = h.z + uz * out + vz * lat; D.key = 'rest:heap:' + mr.slot.heap + ':' + n; D.sup = gy(D.x, D.z) + lay * hh; D.yaw = k === 'planks' ? Math.atan2(vx, vz) - PI / 2 : NaN;
}

/* ---------------- one robot's grip: the phase machine ---------------- */
function newBot(m) {
  const sim = rt().sim(), sr = sim.robots[m.i], cfg = cfgOf(sr.kind);
  const B = { rid: m.id, i: m.i, kind: sr.kind, cfg, node: null, n: null, k: 1, kL: 0, fy: 0, fc: 1, fs: 0, q: [0, 0, 0, 0], qg: RIG.Q0.slice(), w: new T.Vector3(), wl: [0, 0, 0], hasW: false, unf: false, tools: {}, mounted: null, shown: undefined, toolYaw: 0, relYaw: 0, open: 0, vac: 0, magOn: false,
    st: 'idle', phase: null, phaseT: 0, cause: 'idle', refusal: null, refusals: 0, gid: null, P: null, rel: new T.Matrix4(), gripL: new T.Vector3(), seatDist: 0, goal: new T.Vector3(), hasGoal: false, pad: new T.Vector3(), down: new T.Vector3(0, -1, 0), contact: new T.Vector3(), folded: true, ppad: new T.Vector3(), pdy: -1, ptw: 0, grips: 0, ikErr: 0, ikMax: 0, resolves: 0, retries: 0, adj: 0, foldF: 1, cov: 0, sh: null, cx: 0, cz: 0, stT: 0, clearNow: 0, cl: null, cw: { on: false, tool: null, X: [0, 0], Y: [0, 0], use: [true, true], kp: 1, side: 0, yaw0: 0, fy0: 0, off: new T.Vector3(), pq0: new T.Quaternion(), G: [new T.Vector3(), new T.Vector3()], Gc: new T.Vector3(), rs: new T.Vector3(), unf: 0 },
    gp: new T.Vector3(), gpYaw: 0, p0: new T.Vector3(), tries: 0, lastWhy: null, back: null, dest: { key: '', x: 0, z: 0, sup: 0, yaw: NaN }, fix: { x: 0, z: 0, yaw: 0 }, setAt: new T.Vector3(), S0: new T.Vector3(), E: new T.Vector3(), side: new T.Vector3(), hov: 0, lift: 0, arc: 0, up: 0, y0: 0, ys: 0, ropeSign: 1, ropeTh: 0, ropeH: 0, rdx: 0, rdz: 1, capDirty: true, moved: false, seatHand: null, liftClear: null, maxYawStep: 0,
    wit: { unfold: { still: false, yawErr: 0 }, reach: { standDist: 0, yawErr: 0, unfolded: 0 }, seat: { handDist: 0, alignErr: 0, jaws: [{ along: 0, gap: 0 }, { along: 0, gap: 0 }], padGap: 0, cups: [0, 1, 2, 3].map(() => ({ u: 0, v: 0, gap: 0, vac: 0 })), on: false, faceGap: 0 }, lift: { slip: 0, rise: 0 }, carry: { slip: 0, clear: 0 }, lower: { slip: 0, dest: '', horiz: 0 }, release: { bottomGap: 0, slip: 0 }, done: { open: true, handClear: 0, moved: 0 } } };
  for (const k of ['grapple', 'pinch', 'suction', 'magnet']) { B.tools[k] = buildTool(k); V.grp.add(B.tools[k]); }
  return B;
}
function bind(B) {
  const r = rt(), node = r && r.node(B.i); if (!node) return false;
  if (node !== B.node) { B.node = node; B.n = B.cfg.arm === 'rig' ? rigNodes(node) : null; if (B.cfg.arm === 'rig' && !B.n) B.cfg = CFG.crab; if (B.cfg.arm === 'boom' && !B.boom) B.boom = buildBoom(B); if (B.cfg.arm === 'rig') B.hasW = false;   /* the boom's wrist point is kept in metres in the robot's frame: a new node (tier change) does not move it */
    B.cl = B.kind === 'crab' ? clawNodes(node) : null; B.sh = null; if (B.cfg.arm === 'boom') { const a = node.getObjectByName('shell_l'), b = node.getObjectByName('shell_r'); if (a && b) B.sh = { a, b, za: a.rotation.z, zb: b.rotation.z }; } }
  const sr = r.sim().robots[B.i]; if (!B.hook) B.hook = () => { try { kin(B, 0); } catch (e) { ERR('pose', e); } };   /* the camp calls this after it has placed the robot and played its clip: arm, tool and held piece are set on the robot as drawn */
  if (sr && sr.armPose !== B.hook) sr.armPose = B.hook;
  return true;
}
/* the ledger knows the robot's reach in metres: measured from the node's scale; told again (when the hand is empty) if the scale changed */
function measureRobot(B) {
  frame(B); if (Math.abs(B.k - B.kL) < 1e-4) return; const c = B.cfg, lo = c.reach[0] * B.k, hi = c.reach[1] * B.k;
  if (!L.robots[B.rid]) GM.addRobot(L, { id: B.rid, payload: c.payload, reachMin: lo, reachMax: hi, claws: B.cl ? 2 : 0 }); else GM.setReach(L, B.rid, lo, hi, V.t);
  B.kL = B.k;
}
/* the model is told the heading; the robot is turned to it at YAW_RATE (yaw() below); the error is measured on the drawn robot */
const yawTo = (B, mr, x, z) => { const want = Math.atan2(x - mr.x, z - mr.z) - B.cfg.turn; mr.yaw = want; return wrap(B.node.rotation.y - want); };
/* shuffle: the robot moves along the line to the point until it stands at the distance its arm needs; returns the remaining error */
/* THE ONE MOVER: the tool layer never writes a robot's place itself. Every body move is asked of the crew model (moveBody), which asks the ground map (mover/mover.js): not into the sea, a building, a heap or another robot.
   A move that is refused is counted (blockT, with the name of what is in the way) so the robot can say so and let the piece be instead of standing there. */
function bodyTo(B, mr, tx, tz, len, dt) { const q = MD.moveBody(J, B.rid, tx, tz, len); if (q.moved > 1e-6) B.moved = true; if (q.moved < len * .5 && q.why) { B.blockT = (B.blockT || 0) + dt; B.blockWhy = q.why.name; } else B.blockT = 0; return q.moved; }
function shuffle(B, mr, x, z, dt) { const dx = mr.x - x, dz = mr.z - z, d = hyp(dx, dz) || 1, err = B.cfg.stand * B.k + B.adj - d; if (Math.abs(err) <= .02) return 0; const s = clamp(err, -K.SHUFFLE_V * dt, K.SHUFFLE_V * dt), m = bodyTo(B, mr, mr.x + dx / d * s, mr.z + dz / d * s, Math.abs(s), dt); return err - (s < 0 ? -m : m); }
const slewTool = (B, want, dt) => { B.toolYaw += clamp(wrapPi(want - B.toolYaw), -K.TOOL_YAW_RATE * dt, K.TOOL_YAW_RATE * dt); return Math.abs(wrapPi(want - B.toolYaw)); };
function carryGoal(B, P) { const c = B.cfg.carry, hang = (DROP[B.mounted] || .12) + (P.kind === 'rope' ? .47 : 2 * HALF[P.kind]); toW(B, c.lat, c.bottom, c.fwd, B.goal); B.goal.y += hang; }
const holdModel = mr => { if (mr.state === 'pick' || mr.state === 'drop') mr.timer = Math.max(mr.timer, .6); };

/* ---------------- the crab's own claws ----------------
   Each claw is ONE rigid link on its shoulder pivot: it can swing (yaw a) and dip (pitch b), nothing else. It cannot reach: the crab walks and turns its body until the piece lies where the claws can close on it.
   A claw's pose is commanded as where its contact point sits in the shoulder's frame: X sideways, Y up (local units); the forward distance follows from the link being rigid.
   Timber: both claws press on the two END faces and the plank rides level between them. Rope: the left claw's pincer closes sideways on the coil's bundle. */
function clawNodes(node) {
  const out = []; node.updateMatrixWorld(true);
  for (const nm of ['claw_l', 'claw_r']) {
    const o = node.getObjectByName(nm), jaw = o && o.getObjectByName(nm + '_jaw'); if (!o || !jaw || !o.geometry || !jaw.geometry || !o.parent) return null;
    const tip = m => { const pos = m.geometry.attributes.position, best = new T.Vector3(), v = new T.Vector3(); let bz = -1e9; for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i); if (m === jaw) v.applyMatrix4(jaw.matrix); v.multiply(o.scale).applyQuaternion(o.quaternion); if (v.z > bz) { bz = v.z; best.copy(v); } } return best; };   /* the foremost point of the finger, in the shoulder's frame, from the pivot */
    const tF = tip(o), tJ = tip(jaw), inner = Math.abs(o.position.x + tF.x) < Math.abs(o.position.x + tJ.x) ? tF : tJ;
    out.push({ node: o, jaw, q0: o.quaternion.clone(), jq0: jaw.quaternion.clone(), sx: o.position.x >= 0 ? 1 : -1, v: inner.clone().multiplyScalar(K.CLAW_BACK), vr: tF.clone().add(tJ).multiplyScalar(.5 * K.CLAW_BACK), gap0: Math.abs(tF.x - tJ.x), jl: Math.max(.05, tJ.length() * .6), a: 0, b: 0, z: 0, c: new T.Vector3() });
  }
  return out;
}
const clawV = (B, i) => B.cw.tool === 'claw' ? B.cl[i].vr : B.cl[i].v;
/* the rigid link: the swing and dip that put the contact point at X, Y; the forward distance z falls out */
function clawSolve(c, v, X, Y) { const Bm = hyp(v.y, v.z), b = Math.acos(clamp(Y / Bm, -1, 1)) - Math.atan2(v.z, v.y), zp = v.y * Math.sin(b) + v.z * Math.cos(b), Am = hyp(v.x, zp), a = Math.atan2(zp, v.x) - Math.acos(clamp(X / Am, -1, 1)); c.a = a; c.b = b; c.z = -v.x * Math.sin(a) + zp * Math.cos(a); }
/* where the contact point WOULD be (world) with the claw at X, Y: for the body's walk */
function clawAt(B, i, X, Y, out) { const c = B.cl[i], sa = c.a, sb = c.b, sz = c.z; clawSolve(c, clawV(B, i), X, Y); out.set(X, Y, c.z).add(c.node.position).applyMatrix4(c.node.parent.matrixWorld); c.a = sa; c.b = sb; c.z = sz; return out; }
function clawPose(B) {
  const W = B.cw, P = B.P; let n = 0; B.pad.set(0, 0, 0); W.kp = _v1.setFromMatrixColumn(B.cl[0].node.parent.matrixWorld, 0).length();
  for (let i = 0; i < 2; i++) { const c = B.cl[i]; clawSolve(c, clawV(B, i), W.X[i], W.Y[i]);
    c.node.quaternion.setFromAxisAngle(YAX, c.a).multiply(_q3.setFromAxisAngle(XAX, c.b)).multiply(c.q0);
    c.jaw.quaternion.copy(c.jq0); if (W.tool === 'claw' && i === 0) c.jaw.quaternion.premultiply(_q3.setFromAxisAngle(YAX, -c.sx * (B.open / W.kp - c.gap0) / c.jl));   /* the pincer's own jaw opens and shuts sideways */
    c.c.set(W.X[i], W.Y[i], c.z).add(c.node.position).applyMatrix4(c.node.parent.matrixWorld); if (W.use[i]) { B.pad.add(c.c); n++; } }
  B.pad.multiplyScalar(1 / n); B.contact.copy(B.pad); B.ikErr = 0;
  /* the held piece moves only because the claws moved: it keeps its place between them and turns with the body */
  if (P && P.held === B.rid) { const dy = B.fy - W.fy0; _q3.setFromAxisAngle(YAX, dy); P.mesh.position.copy(W.off).applyQuaternion(_q3).add(B.pad); P.mesh.quaternion.copy(_q3).multiply(W.pq0); P.mesh.updateMatrixWorld(true); }
}
/* the body is walked (at SHUFFLE_V) to model position rx, rz; true when it moved this step */
function walkTo(B, mr, rx, rz, dt) { const dx = rx - mr.x, dz = rz - mr.z, d = hyp(dx, dz); if (d < 1e-4) return false; return bodyTo(B, mr, rx, rz, Math.min(d, K.SHUFFLE_V * dt), dt) > 1e-6; }
function stepClaw(B, dt, mr) {
  const W = B.cw, P = B.P, T0 = GM.TOOLS[W.tool], two = W.tool === 'claws', cl = B.cl, node = B.node, kp = W.kp || B.k, n = two ? 2 : 1;
  B.hasGoal = false; B.cov = toward(B.cov, 0, K.SHELL_RATE * dt);                         /* the boom stays folded under the closed shell */
  const rest = () => { let at = true; for (let i = 0; i < 2; i++) { const v = clawV(B, i); W.X[i] = toward(W.X[i], v.x, K.CLAW_V * dt / kp); W.Y[i] = toward(W.Y[i], v.y, K.CLAW_V * dt / kp); if (W.X[i] !== v.x || W.Y[i] !== v.y) at = false; } if (!two) B.open = toward(B.open, cl[0].gap0 * kp, .3 * dt); return at; };
  if (B.st === 'idle' || B.st === 'fold') { const at = rest(); kin(B, dt); if (at) { W.on = false; for (let i = 0; i < 2; i++) { cl[i].node.quaternion.copy(cl[i].q0); cl[i].jaw.quaternion.copy(cl[i].jq0); } B.st = 'idle'; B.phase = null; B.cause = 'idle'; B.capDirty = true; } return; }
  const pc = P.mesh.position, th = pieceYaw(P), len = L.pieces[P.id].len || 0;
  /* the points the claws must come onto (world): the two end faces of the timber at mid height, or the coil's rim beside the left claw */
  const targets = fy => { if (two) { const ax = Math.cos(th), az = -Math.sin(th), s = (ax * Math.cos(fy) - az * Math.sin(fy)) * cl[0].sx >= 0 ? 1 : -1; W.G[0].set(pc.x + s * ax * len / 2, pc.y, pc.z + s * az * len / 2); W.G[1].set(pc.x - s * ax * len / 2, pc.y, pc.z - s * az * len / 2); W.Gc.copy(pc); } else { W.G[0].set(pc.x + cl[0].sx * .2 * Math.cos(fy), pc.y, pc.z - cl[0].sx * .2 * Math.sin(fy)); W.Gc.copy(W.G[0]); } };
  const openX = i => two ? cl[i].sx * (len / 2 + K.CLAW_SPREAD) / kp - cl[i].node.position.x : cl[i].vr.x;
  const mid = (X, Y, out) => { out.set(0, 0, 0); for (let i = 0; i < n; i++) out.add(clawAt(B, i, X(i), Y(i), _v4)); return out.multiplyScalar(1 / n); };
  if (B.st === 'approach') {
    if (mr.state !== 'pick') { rest(); return kin(B, dt); }
    holdModel(mr); frame(B);
    if (!W.side) { if (two) { const nx = -Math.sin(th), nz = -Math.cos(th); W.side = (pc.x - mr.x) * nx + (pc.z - mr.z) * nz >= 0 ? 1 : -1; W.yaw0 = Math.atan2(W.side * nx, W.side * nz); } else { W.side = 1; W.yaw0 = Math.atan2(pc.x - mr.x, pc.z - mr.z); } }   /* timber: broadside on, from the side it came from; rope: as it came */
    const want = W.yaw0; mr.yaw = want; const yawErr = wrap(node.rotation.y - want); targets(want);
    /* where the claws' contact points will be, in the body's own frame, once they are spread and dipped to the piece: the body walks until that spot is on the piece */
    const m = mid(openX, i => clawV(B, i).y + (pc.y - clawAt(B, i, clawV(B, i).x, clawV(B, i).y, _v3).y) / kp, _v2), dx = m.x - node.position.x, dz = m.z - node.position.z, oL = dx * B.fc - dz * B.fs, oF = dx * B.fs + dz * B.fc, cw = Math.cos(want), sw = Math.sin(want);
    const rx = W.Gc.x - (cw * oL + sw * oF), rz = W.Gc.z - (-sw * oL + cw * oF); walkTo(B, mr, rx, rz, dt); rest(); kin(B, dt);
    if (!B.moved && Math.abs(yawErr) <= .03 && hyp(node.position.x - mr.x, node.position.z - mr.z) < .02) { const wu = B.wit.unfold; wu.still = !B.moved; wu.yawErr = yawErr; if (B.phase !== 'approach' || ask(B, 'unfold', wu)) { B.st = B.phase === 'reach' ? 'hover' : 'unfold'; B.stT = V.t; } }
    return;
  }
  targets(B.fy);
  const dip = rate => { let ok = true; for (let i = 0; i < n; i++) { const e = W.G[i].y - cl[i].c.y; W.Y[i] += clamp(e, -rate * dt, rate * dt) / kp; if (Math.abs(e) > .003) ok = false; } return ok; };   /* each claw dips until its contact point is MEASURED at the piece's mid height */
  if (B.st === 'unfold') {                                                               /* the claws spread wide, then dip to the piece */
    holdModel(mr); let wide = true; for (let i = 0; i < n; i++) { const x = openX(i); W.X[i] = toward(W.X[i], x, K.CLAW_V * dt / kp); if (W.X[i] !== x) wide = false; }
    if (!two) { B.open = toward(B.open, T0.open, .3 * dt); if (B.open !== T0.open) wide = false; }
    const low = wide && dip(K.CLAW_V); kin(B, dt); W.unf = wide && low ? 1 : .5;
    if (wide && low) { const w = B.wit.reach; _v1.set(0, 0, 0); for (let i = 0; i < n; i++) _v1.add(cl[i].node.getWorldPosition(_v2)); _v1.multiplyScalar(1 / n); w.standDist = hyp(W.Gc.x - _v1.x, W.Gc.z - _v1.z); w.yawErr = wrap(node.rotation.y - W.yaw0); w.unfolded = W.unf; if (ask(B, 'reach', w)) { B.st = 'hover'; B.stT = V.t; } }
    return;
  }
  if (B.st === 'hover' || B.st === 'close') {
    holdModel(mr); mr.yaw = W.yaw0; dip(K.DESCEND);
    if (V.t - B.stT > 3 * K.RETRY_T || (V.stall === B.rid && B.st === 'close')) { B.st = failedTry(B, mr) ? 'giveup' : 'approach'; B.stT = V.t; return kin(B, dt); }
    const ex = W.Gc.x - B.pad.x, ez = W.Gc.z - B.pad.z, e = hyp(ex, ez); if (e > .005) walkTo(B, mr, mr.x + ex, mr.z + ez, dt * .5);   /* also while the claws close: a swinging claw draws back a little, the body follows */
    if (B.st === 'hover') {                                                             /* the body creeps by the measured miss until the open claws stand square about the piece */
      kin(B, dt); if (e <= .006 && hyp(node.position.x - mr.x, node.position.z - mr.z) < .01) { B.st = 'close'; B.closeT = V.t; } return;
    }
    const w = B.wit.seat; let shut = true;
    if (two) { const ax = Math.cos(th), az = -Math.sin(th);
      for (let i = 0; i < 2; i++) { const c = cl[i], along = (c.c.x - pc.x) * ax + (c.c.z - pc.z) * az, gap = Math.abs(along) - len / 2; if (gap > .0015) { W.X[i] -= c.sx * Math.min(K.CLAW_CLOSE * dt, gap) / kp; shut = false; } }   /* each claw swings in until it is measured ON its end face: the last step is exactly the gap that is left */
      kin(B, dt);
      for (let i = 0; i < 2; i++) { const c = cl[i]; w.jaws[i].along = (c.c.x - pc.x) * ax + (c.c.z - pc.z) * az; w.jaws[i].gap = Math.abs(w.jaws[i].along) - len / 2; }
      w.handDist = B.pad.distanceTo(pc); w.alignErr = wrapPi(Math.atan2(-(cl[0].c.z - cl[1].c.z), cl[0].c.x - cl[1].c.x) - th); w.level = cl[0].c.y - cl[1].c.y;
    } else { const pl = L.grips[B.gid].plan; B.open = Math.max(pl.close, B.open - (T0.open - pl.close) / T0.closeT * dt); if (B.open > pl.close) shut = false; kin(B, dt);
      w.handDist = B.pad.distanceTo(W.G[0]); w.alignErr = wrapPi(Math.atan2(-(W.G[0].z - pc.z), W.G[0].x - pc.x) - B.fy); w.padGap = B.open; }
    if (!shut || V.t - B.closeT < T0.closeT) return;
    if (ask(B, 'seat', w)) { MD.gripped(J, B.rid); P.held = B.rid; W.fy0 = B.fy; W.off.copy(pc).sub(B.pad); W.pq0.copy(P.mesh.quaternion); B.seatDist = pc.distanceTo(B.pad); B.seatHand = w.handDist; B.ys = P.sup; B.st = 'raise'; }
    return;
  }
  const lift = d => { for (let i = 0; i < n; i++) W.Y[i] += d / kp; };
  if (B.st === 'giveup') {                                                               /* the claws swing apart and tip up off the piece, then the ledger is asked to let it lie */
    holdModel(mr); let wide = true; for (let i = 0; i < n; i++) { const x = openX(i); W.X[i] = toward(W.X[i], x, K.CLAW_CLOSE * dt / kp); if (W.X[i] !== x) wide = false; } if (!two) { B.open = toward(B.open, T0.open, .3 * dt); if (B.open !== T0.open) wide = false; }
    let hc = 1e9; for (let i = 0; i < n; i++) hc = Math.min(hc, cl[i].c.y - (two ? pc.y + HALF.planks : pc.y)); if (wide && hc < GM.C.HAND_CLEAR + .01) lift(K.LIFT_RATE * dt);
    kin(B, dt); if (wide && hc >= GM.C.HAND_CLEAR + .01) tryGiveUp(B, mr, hc); return;
  }
  if (B.st === 'raise') {
    holdModel(mr); const rise0 = bottomOf(P) - P.sup, high = W.Y[0] >= clawV(B, 0).y;
    if ((V.t - B.phaseT >= GM.C.SETTLE || B.phase !== 'seat') && (!high || B.clearNow < GM.C.LIFT_CLEAR + .03) && rise0 < K.LIFT_MAX) lift(K.LIFT_RATE * dt);   /* the claws tip up to where they are carried, and further while the ground is still too near */
    kin(B, dt);
    const slip = slipOf(B, P), rise = bottomOf(P) - P.sup, clear = bottomOf(P) - groundUnder(P); B.clearNow = clear;
    if (B.phase === 'seat') { if (rise >= GM.C.RISE_MIN) { const w = B.wit.lift; w.slip = slip; w.rise = rise; ask(B, 'lift', w); } return; }
    if (clear >= GM.C.LIFT_CLEAR && (high || rise >= K.LIFT_MAX)) { const w = B.wit.carry; w.slip = slip; w.clear = clear; if (ask(B, 'carry', w)) { B.st = 'carry'; mr.timer = 0; B.liftClear = clear; B.ys = -1e3; } }
    return;
  }
  if (two && P.held === B.rid) { const d = (cl[0].c.y - cl[1].c.y) * .25 / kp; W.Y[0] -= d; W.Y[1] += d; }   /* on a slope the body leans: each claw dips or tips up until both contact points are measured at one height, so the timber rides level */
  if (B.st === 'carry') { if (mr.state === 'drop') { B.st = 'over'; destOf(B, mr, P); W.yaw0 = mr.yaw; holdModel(mr); } return kin(B, dt); }
  if (B.st === 'over') {                                                                 /* the body turns and walks until the piece it holds hangs over its place */
    holdModel(mr); overWatch(B, mr, dt); frame(B); const D = B.dest; let want = W.yaw0; if (!isNaN(D.yaw)) want = B.fy + wrapPi(D.yaw - th);
    mr.yaw = want; const dx = pc.x - node.position.x, dz = pc.z - node.position.z, oL = dx * B.fc - dz * B.fs, oF = dx * B.fs + dz * B.fc, cw = Math.cos(want), sw = Math.sin(want);
    walkTo(B, mr, D.x - (cw * oL + sw * oF), D.z - (-sw * oL + cw * oF), dt); kin(B, dt);
    const horiz = hyp(pc.x - D.x, pc.z - D.z), yawOk = isNaN(D.yaw) || Math.abs(wrapPi(D.yaw - pieceYaw(P))) < .03;
    if (!B.moved && horiz < .03 && yawOk) { const w = B.wit.lower; w.slip = slipOf(B, P); w.dest = D.key; w.horiz = horiz; if (tryLower(B, mr, w)) { B.st = 'lowering'; B.ys = D.sup; } }
    return;
  }
  if (B.st === 'lowering') {
    holdModel(mr); const D = B.dest, gap = bottomOf(P) - D.sup; if (gap > .002) lift(-Math.min(gap, K.LOWER_RATE * dt));
    kin(B, dt); const g2 = bottomOf(P) - D.sup;
    if (g2 <= .004) { const w = B.wit.release; w.bottomGap = g2; w.slip = slipOf(B, P); if (ask(B, 'release', w)) { P.held = null; P.justSet = true; P.sup = D.sup; B.setAt.copy(pc); B.st = 'open'; if (B.back) MD.setDown(J, B.rid, pc.x, pc.z, pieceYaw(P)); else MD.released(J, B.rid); } }
    return;
  }
  if (B.st === 'open') {                                                                 /* the claws swing apart (the pincer opens), then tip up off the piece */
    holdModel(mr); let isOpen = true;
    if (two) for (let i = 0; i < 2; i++) { const x = openX(i); W.X[i] = toward(W.X[i], x, K.CLAW_CLOSE * dt / kp); if (W.X[i] !== x) isOpen = false; }
    else { B.open = Math.min(T0.open, B.open + (T0.open - L.grips[B.gid].plan.close) / T0.openT * dt); isOpen = B.open >= T0.open - 1e-6; }
    const timeOk = V.t - B.phaseT >= T0.openT; if (isOpen && timeOk) lift(K.LIFT_RATE * dt);
    kin(B, dt); let hc = 1e9; for (let i = 0; i < n; i++) hc = Math.min(hc, cl[i].c.y - (two ? pc.y + HALF.planks : pc.y));
    if (isOpen && timeOk && hc >= GM.C.HAND_CLEAR + .01) { const w = B.wit.done; w.open = true; w.handClear = hc; w.moved = pc.distanceTo(B.setAt); if (ask(B, 'done', w)) { B.st = 'fold'; B.P = null; B.gid = null; mr.timer = 0; if (B.back) { MD.backDone(J, B.rid); B.back = null; } } }
    return;
  }
  kin(B, dt);
}

/* the tool lets go of a piece it could not close on: witness, ledger, and the crew model lets the piece lie for another robot */
function tryGiveUp(B, mr, handClear) {
  const P = B.P, w = { tries: B.tries, open: true, handClear, moved: P.mesh.position.distanceTo(B.p0), why: B.lastWhy || 'the tool did not get onto the piece' };
  try { B.cause = GM.giveUp(L, B.gid, w, V.t); } catch (e) { if (!e.refused) throw e; B.refusal = e.message.slice(14); B.capDirty = true; return false; }
  if (B.swap) { B.swap = false; (B.noClaw = B.noClaw || {})[P.id] = true; V.swapped.push({ t: +V.t.toFixed(1), rid: B.rid, pid: P.id, why: w.why }); B.phase = 'gaveup'; B.capDirty = true; B.st = 'fold'; B.P = null; B.gid = null; B.hasGoal = false; B.refusal = null; holdModel(mr); return true; }
  MD.letLie(J, B.rid, w.why); V.gaveUp.push({ t: +V.t.toFixed(1), rid: B.rid, pid: P.id, kind: P.kind, tool: L.grips[B.gid].tool, tries: B.tries, why: w.why });
  if (V.stall === B.rid) V.stall = null; B.phase = 'gaveup'; B.capDirty = true; B.st = 'fold'; B.P = null; B.gid = null; B.hasGoal = false; B.refusal = null; mr.timer = 0; return true;
}
/* one more failed try: logged with what was measured; true when the robot should now give the piece up (it lies on the shore and the crew model can let it lie) */
function failedTry(B, mr) {
  const P = B.P, cp = MD.pieceOf(J, P.id); B.retries++; B.tries++; B.lastWhy = B.refusal || B.lastWhy;
  if (V.retryLog.length < 60) V.retryLog.push({ t: +V.t.toFixed(1), rid: B.rid, robot: B.kind, pid: P.id, kind: P.kind, tool: B.cw.on ? B.cw.tool : B.mounted, st: B.st, why: B.refusal, miss: +B.contact.distanceTo(B.gp).toFixed(4), tilt: +Math.acos(clamp(-B.down.y, -1, 1)).toFixed(3), ikErr: +B.ikErr.toFixed(4) });
  if (B.tries >= GM.C.GIVE_UP_TRIES && !!cp && B.cw.on && cp.place.indexOf('intake:') === 0 && mr.state === 'pick') { B.swap = true; return true; }   /* the crab could not get its claws round a piece on the pad: it gives the CLAWS up (the ledger bars that tool for it) and takes the piece with its arm instead */
  return B.tries >= GM.C.GIVE_UP_TRIES && !!cp && cp.place === 'shore' && mr.state === 'pick';
}
function stepBot(B, dt) {
  if (!bind(B)) return; const mr = MD.robotOf(J, B.rid); if (!mr) return; B.moved = false;
  /* the crew model has no legal way on with the piece (its state 'back'): the tool sets the piece down where the robot stands; the model writes it to the shore when the tool says it is released */
  if (!B.back && B.P && B.P.held === B.rid && (B.st === 'carry' || B.st === 'over') && mr.state === 'back') { const D = B.dest, pp = B.P.mesh.position; B.back = B.P.id; D.key = 'rest:shore'; D.x = pp.x; D.z = pp.z;
    if (B.edge) { const hp = J.heaps[B.P.kind], dx = hp.stand.x - hp.x, dz = hp.stand.z - hp.z, l = hyp(dx, dz) || 1, vx = dz / l, vz = -dx / l, sg = ((pp.x - hp.x) * vx + (pp.z - hp.z) * vz) >= 0 ? 1 : -1; D.key = 'rest:edge:' + B.P.kind + ':' + B.P.id; const off = B.edge === 'refused' ? K.EDGE_OFF : 0; D.x = pp.x + vx * sg * off; D.z = pp.z + vz * sg * off; V.edged.push({ t: +V.t.toFixed(1), rid: B.rid, pid: B.P.id, kind: B.P.kind, place: D.key }); B.edge = false; }
    D.sup = groundUnder(B.P); D.yaw = NaN; B.cw.yaw0 = mr.yaw; B.hov = B.pad.y; B.st = 'over'; V.setBacks++; }
  if (mr.parked) B.yawD = B.node.rotation.y;   /* on its charging post the camp turns it; the rate-limited heading starts again from where it stands */
  if (B.st !== 'over') B.overT = 0;
  const P = B.P, tool = B.mounted, T0 = GM.TOOLS[tool] || null;
  /* the crew model called the robot off a piece it was only walking to (low charge, shelter, the way cut, no place to stand): the ledger's 'leave' ends the grip, nobody is barred, the tool was never out */
  if (B.P && B.gid && B.st === 'approach' && B.phase === 'approach' && (mr.piece !== B.P.id || (mr.state !== 'to_pick' && mr.state !== 'pick'))) {
    try { B.cause = GM.leave(L, B.gid, B.leaveWhy || mr.why || 'the crew called it off', V.t); } catch (e) { if (!e.refused) throw e; }
    V.left.push({ t: +V.t.toFixed(1), rid: B.rid, pid: B.P.id, why: B.leaveWhy || mr.why || '' }); B.phase = null; B.capDirty = true; B.st = 'fold'; B.P = null; B.gid = null; B.hasGoal = false; B.refusal = null; B.leaveWhy = null; B.blockT = 0; }
  /* a new job: the tool head for the piece, the ledger's 'approach' */
  if ((B.st === 'idle' || B.st === 'fold') && (mr.state === 'to_pick' || mr.state === 'pick') && mr.piece && V.pieces[mr.piece] && !mr.team) {
    const np = V.pieces[mr.piece], nt = GM.TOOL_FOR[np.kind];
    try { measureRobot(B); const own = !B.cl || Q0.get('claws') === '0' || (B.noClaw && B.noClaw[np.id]) ? null : np.kind === 'planks' ? 'claws' : np.kind === 'rope' ? 'claw' : null;
      if (own) { const W = B.cw; B.gid = GM.begin(L, { robot: B.rid, piece: np.id, t: V.t, tool: own }); if (!W.on) for (let i = 0; i < 2; i++) { const c = B.cl[i]; W.X[i] = c.v.x; W.Y[i] = c.v.y; } W.on = true; W.tool = own; W.side = 0; W.unf = 0; W.use[1] = own === 'claws'; B.open = own === 'claw' ? B.cl[0].gap0 * B.k : 0; }
      else { B.cw.on = false; if (L.robots[B.rid].tool !== nt) { GM.mount(L, B.rid, nt, V.t); B.mounted = nt; B.open = openOf(nt); B.vac = 0; B.magOn = false; }
      B.gid = GM.begin(L, { robot: B.rid, piece: np.id, t: V.t }); } B.P = np; B.st = 'approach'; B.phase = 'approach'; B.phaseT = V.t; B.cause = L.log[L.log.length - 1].cause; B.refusal = null; B.hasGoal = false; B.grips++; B.adj = 0; B.cx = B.cz = 0; B.capDirty = true; B.tries = 0; B.lastWhy = null; B.p0.copy(np.mesh.position); }
    catch (e) { if (!e.refused) throw e;
      if (/is already taken by/.test(e.message) && np.held == null) { holdModel(mr); B.refusal = e.message.slice(14); B.capDirty = true; return kin(B, dt); }   /* another robot's tool is still letting go of this piece (it set it down a moment ago): wait and ask the ledger again next step */
      B.refusal = e.message.slice(14); B.st = 'refused'; B.P = np; V.fallbacks++; B.capDirty = true; }
    return kin(B, dt);
  }
  if (B.st === 'refused') {                                                               /* the ledger said no to the whole job: the crew's old carry takes it (counted: the page test wants none) */
    mr.byHand = !(mr.state === 'idle' || mr.piece !== P.id);   /* the model may take and set this one piece on its own clock (the counted fallback) */
    const cp = MD.pieceOf(J, P.id); if (cp && cp.place.indexOf('hand:') === 0) P.mesh.position.set(mr.x + Math.sin(mr.yaw) * .42, gy(mr.x, mr.z) + .95, mr.z + Math.cos(mr.yaw) * .42);
    if (mr.state === 'idle' || mr.piece !== P.id) { B.st = 'idle'; B.P = null; } return kin(B, dt);
  }
  if (B.cw.on && B.cl) return stepClaw(B, dt, mr);
  { const open = B.st !== 'idle' && B.st !== 'approach' && !(B.st === 'fold' && B.folded); B.cov = B.sh ? toward(B.cov, open ? 1 : 0, K.SHELL_RATE * dt) : (open ? 1 : 0); }   /* the shell is open from before the unfold until the arm is folded back under it */
  if (B.st === 'idle' || B.st === 'fold') { B.hasGoal = false; kin(B, dt); if (B.st === 'fold' && B.folded && B.cov === 0) { B.st = 'idle'; B.phase = null; B.cause = 'idle'; B.capDirty = true; } return; }
  if (B.st === 'approach') {
    if (mr.state !== 'pick') { B.hasGoal = false; return kin(B, dt); }
    holdModel(mr); frame(B); gripPoint(B, P); const se = shuffle(B, mr, B.gp.x, B.gp.z, dt), yawErr = yawTo(B, mr, B.gp.x, B.gp.z);
    kin(B, dt);
    if (B.blockT > K.BLOCK_T) { const cp = MD.pieceOf(J, P.id), why = 'the robot cannot stand where its arm reaches: ' + (B.blockWhy || 'something') + ' is in the way'; B.blockT = 0;   /* the map refused its last steps for BLOCK_T seconds: a named refusal, the piece lies for another robot */
      if (B.phase === 'approach') { if (cp && (cp.place === 'shore' || cp.place.indexOf('intake:') === 0) && MD.noStand(J, B.rid, why)) { V.blocked.push({ t: +V.t.toFixed(1), rid: B.rid, pid: P.id, why }); B.leaveWhy = why; return; } }   /* (the ledger's 'leave' follows at the next step, above) */
      else { B.refusal = why; if (failedTry(B, mr)) { B.st = 'giveup'; B.stT = V.t; return; } } }   /* the tool was already out: a failed try like any other, given up after the ledger's count */
    if (se === 0 && Math.abs(yawErr) <= GM.C.YAW_TOL - .02) { const S0 = shoulder(B, _v1), w = B.wit.reach; w.standDist = hyp(B.gp.x - S0.x, B.gp.z - S0.z); w.yawErr = yawErr; if (B.phase === 'approach') { const wu = B.wit.unfold; wu.still = !B.moved; wu.yawErr = yawErr;   /* stood still this step: the shuffle did not move it */ if (ask(B, 'unfold', wu)) { B.st = 'unfold'; B.stT = V.t; } }
      else if (B.phase === 'unfold') { B.st = 'unfold'; B.stT = V.t; }
      else { B.st = 'hover'; B.stT = V.t; if (isNaN(B.gpYaw)) B.gpYaw = B.toolYaw; B.hov = K.HOVER; } }
    return;
  }
  /* UNFOLD: the robot stands; the arm comes off its back (the family arm out of its fold) to a point over the piece, higher than the hover. Only an unfolded arm is granted 'reach'. */
  if (B.st === 'unfold') {
    holdModel(mr); frame(B); B.goal.set(B.gp.x, B.gp.y + DROP[tool] + K.HOVER + K.READY_UP, B.gp.z); B.hasGoal = B.cov >= 1; kin(B, dt);   /* first the shell opens, then the arm comes out */
    const unf = B.cfg.arm === 'rig' ? (B.unf ? 1 : 0) : 1 - B.foldF;
    if (unf >= GM.C.UNFOLDED && B.pad.distanceTo(B.goal) < .03) { const S0 = shoulder(B, _v1), w = B.wit.reach; w.standDist = hyp(B.gp.x - S0.x, B.gp.z - S0.z); w.yawErr = yawTo(B, mr, B.gp.x, B.gp.z); w.unfolded = unf; if (ask(B, 'reach', w)) { B.st = 'hover'; B.stT = V.t; if (isNaN(B.gpYaw)) B.gpYaw = B.toolYaw; B.hov = K.HOVER + K.READY_UP; } }
    else if (V.t - B.stT > 2 * K.RETRY_T) { if (failedTry(B, mr)) { B.st = 'giveup'; B.stT = V.t; return; } B.adj = (B.retries % 2 ? -1 : 1) * .08 * (1 + (B.retries >> 1) % 3); B.st = 'approach'; B.hasGoal = false; }
    return;
  }
  /* GIVE UP: the open tool goes back up off the piece; the ledger is shown it is open and clear and that the piece has not moved, then the arm folds */
  if (B.st === 'giveup') {
    holdModel(mr); B.open = openOf(tool); B.vac = 0; B.magOn = false; B.goal.set(B.gp.x, B.gp.y + DROP[tool] + K.HOVER + K.READY_UP, B.gp.z); B.hasGoal = true; kin(B, dt);
    const hc = B.contact.y - (P.kind === 'rope' ? P.mesh.position.y : P.mesh.position.y + HALF[P.kind]); if (hc >= GM.C.HAND_CLEAR + .01) tryGiveUp(B, mr, hc);
    return;
  }
  if (B.st === 'hover' || B.st === 'descend' || B.st === 'close') {
    holdModel(mr); const al = slewTool(B, B.gpYaw, dt);
    B.goal.set(B.gp.x + B.cx, B.gp.y + DROP[tool] + B.hov, B.gp.z + B.cz); B.hasGoal = true;
    kin(B, dt);
    /* a tool that hangs a few degrees off plumb touches down beside the point under its wrist: once the wrist is still, the wrist is moved by the measured miss */
    if (B.st === 'descend' && B.pad.distanceTo(B.goal) < .004) { B.cx = clamp(B.cx + .5 * (B.gp.x - B.contact.x), -.08, .08); B.cz = clamp(B.cz + .5 * (B.gp.z - B.contact.z), -.08, .08); }
    /* the arm does not get there (the ground slopes, a joint is at its end): the tool goes back up, the robot stands a little nearer or further and tries again */
    if (V.t - B.stT > (B.st === 'close' ? 2.5 : 1) * K.RETRY_T || (V.stall === B.rid && B.st === 'close')) {   /* V.stall: a test makes this robot's close time out at once (nothing else is changed: the tries, the back-off and the ledger's checks are the real ones) */ B.open = openOf(tool); B.vac = 0; B.magOn = false; if (failedTry(B, mr)) { B.st = 'giveup'; B.stT = V.t; B.capDirty = true; return; } B.adj = (B.retries % 2 ? -1 : 1) * .08 * (1 + (B.retries >> 1) % 3); B.cx = B.cz = 0; B.st = 'approach'; B.hasGoal = false; B.capDirty = true; return; }
    if (B.st === 'hover') { if (B.pad.distanceTo(B.goal) < .02 && al < .03) B.st = 'descend'; return; }
    /* down until the tool's contact plane is measured ON the grip point's height (not to a commanded zero): the last step is exactly the gap that is left */
    if (B.st === 'descend') { const gapV = B.contact.y - B.gp.y; if (gapV > .0015) B.hov -= Math.min(K.DESCEND * dt, gapV); else if (gapV < -.0015) B.hov += Math.min(K.DESCEND * dt, -gapV); else if (hyp(B.contact.x - B.gp.x, B.contact.z - B.gp.z) < .015 && B.pad.distanceTo(B.goal) < .004) { B.st = 'close'; B.closeT = V.t; } return; }
    /* close: the jaws travel until they meet the piece (the opening is compared with the piece's own measured width); cups pump down; the magnet switches on */
    const pl = L.grips[B.gid].plan, rate = (T0.open - pl.close) / T0.closeT;
    if (tool === 'grapple' || tool === 'pinch') B.open = Math.max(pl.close, B.open - rate * dt);
    else if (tool === 'suction') B.vac = Math.min(1, B.vac + dt / T0.closeT * .9);
    else B.magOn = V.t - B.closeT >= .15;
    drawTool(B);
    if (V.t - B.closeT < T0.closeT || (tool === 'suction' && B.vac < T0.vacMin)) return;
    if (ask(B, 'seat', seatWitness(B, P))) { MD.gripped(J, B.rid);
      P.held = B.rid; B.tools[tool].updateMatrixWorld(true); P.mesh.updateMatrixWorld(true); B.rel.copy(B.tools[tool].matrixWorld).invert().multiply(P.mesh.matrixWorld);
      B.gripL.copy(B.gp).applyMatrix4(_m2.copy(P.mesh.matrixWorld).invert()); B.seatHand = B.contact.distanceTo(B.gp);
      B.ys = P.sup; B.y0 = B.pad.y; B.lift = 0; if (P.kind === 'rope') { B.ropeSign = Math.cos(B.toolYaw - B.gpYaw) >= 0 ? 1 : -1; B.arc = 0; ropePose(B, P); P.mesh.updateMatrixWorld(true); }   /* the closing pads draw the bundle the last millimetres (at most HAND_TOL) into the jaws */
      B.seatDist = gripNow(B, P, _v1).distanceTo(B.contact);
      B.st = 'raise';
    }
    return;
  }
  if (B.st === 'raise') {
    holdModel(mr);
    if (V.t - B.phaseT >= GM.C.SETTLE || B.phase !== 'seat') { if (P.kind === 'rope' && B.arc < PI / 2) B.arc = Math.min(PI / 2, B.arc + K.ROPE_W * dt); else if (B.lift < K.LIFT_UP || B.clearNow < GM.C.LIFT_CLEAR + .03) B.lift = Math.min(B.lift + K.LIFT_RATE * dt, K.LIFT_MAX); }   /* up by LIFT_UP, and further while the ground under the piece (a slope under a plank's end) is still too near */
    if (P.kind === 'rope') { const R = .2, c = Math.cos(B.arc), s = Math.sin(B.arc); B.goal.set(B.gp.x + B.rdx * 2 * R * (1 - c), B.y0 + 2 * R * s + B.lift, B.gp.z + B.rdz * 2 * R * (1 - c)); }   /* the far rim stays where it lies while the near rim is raised */
    else B.goal.set(B.gp.x, B.y0 + B.lift, B.gp.z);
    kin(B, dt);
    const slip = slipOf(B, P), rise = P.kind === 'rope' ? B.ropeH : P.mesh.position.y - HALF[P.kind] - P.sup, clear = bottomOf(P) - groundUnder(P); B.clearNow = clear;
    if (B.phase === 'seat') { if (rise >= GM.C.RISE_MIN) { const w = B.wit.lift; w.slip = slip; w.rise = rise; ask(B, 'lift', w); } return; }
    if (clear >= GM.C.LIFT_CLEAR) { const w = B.wit.carry; w.slip = slip; w.clear = clear; if (ask(B, 'carry', w)) { B.st = 'carry'; mr.timer = 0; B.relYaw = wrap(B.toolYaw - B.fy); B.liftClear = clear; B.ys = -1e3; } }
    return;
  }
  if (B.st === 'carry') {
    frame(B); if (P.kind === 'planks' || P.kind === 'glass') B.relYaw += clamp(wrapPi(B.cfg.carryYaw - B.relYaw), -K.TOOL_YAW_RATE * dt, K.TOOL_YAW_RATE * dt);
    B.toolYaw = B.fy + B.relYaw; carryGoal(B, P);
    if (mr.state === 'drop') { B.st = 'over'; destOf(B, mr, P); B.hov = B.pad.y; holdModel(mr); }
    return kin(B, dt);
  }
  if (B.st === 'over' || B.st === 'lowering') {
    holdModel(mr); const D = B.dest; frame(B);
    /* where the wrist must be for the piece to end on its place: measured from where the piece hangs under it now (a coil lies down one ring radius beyond the gripper) */
    let wx, wz; if (P.kind === 'rope') { wx = D.x - B.rdx * .2; wz = D.z - B.rdz * .2; } else { wx = D.x + B.pad.x - P.mesh.position.x; wz = D.z + B.pad.z - P.mesh.position.z; }
    if (B.st === 'over') {
      overWatch(B, mr, dt); let se = shuffle(B, mr, wx, wz, dt); const yawErr = yawTo(B, mr, wx, wz);
      if (B.back && B.overT > K.BACK_HANG) {   /* a set-back never waits for ever on a place the arm cannot quite reach: after BACK_HANG seconds the piece goes down where it hangs */
        D.x = P.mesh.position.x; D.z = P.mesh.position.z; D.sup = groundUnder(P); kin(B, dt); const w = B.wit.lower; w.slip = slipOf(B, P); w.dest = D.key; w.horiz = 0;
        if (tryLower(B, mr, w)) { B.st = 'lowering'; B.ys = D.sup; B.hov = B.pad.y; B.fix.x = B.pad.x; B.fix.z = B.pad.z; B.fix.yaw = B.toolYaw; } return; }
      if (B.back && B.blockT > K.BLOCK_T) se = 0;   /* a set-back goes down where the piece hangs: a body the map will not let shuffle any further lowers it from where it stands */
      if (!isNaN(D.yaw)) B.relYaw += clamp(wrapPi(D.yaw - B.toolYaw), -K.TOOL_YAW_RATE * dt, K.TOOL_YAW_RATE * dt);
      B.toolYaw = B.fy + B.relYaw;
      const hang = B.pad.y - bottomOf(P), top = D.sup + hang + K.HOVER; if (se === 0 && Math.abs(yawErr) < .1) B.hov = toward(B.hov, top, K.LIFT_RATE * dt);
      const there = se === 0 && Math.abs(yawErr) < .1; if (there) B.goal.set(wx, B.hov, wz); else { carryGoal(B, P); B.hov = B.pad.y; }
      kin(B, dt);
      const horiz = hyp(B.pad.x - wx, B.pad.z - wz), yawOk = isNaN(D.yaw) || Math.abs(wrapPi(D.yaw - B.toolYaw)) < .03;
      if (there && yawOk && Math.abs(B.hov - top) < 1e-6 && horiz < .03 && B.ikErr < .01) { const w = B.wit.lower; w.slip = slipOf(B, P); w.dest = D.key; w.horiz = horiz; if (tryLower(B, mr, w)) { B.st = 'lowering'; B.ys = D.sup; B.fix.x = wx; B.fix.z = wz; B.fix.yaw = B.toolYaw; } }
      return;
    }
    B.toolYaw = B.fix.yaw; const gap = P.kind === 'rope' ? B.ropeH : bottomOf(P) - D.sup;
    if (gap > .002) B.hov -= Math.min(gap, K.LOWER_RATE * dt);
    B.goal.set(B.fix.x, B.hov, B.fix.z); kin(B, dt);
    const g2 = P.kind === 'rope' ? B.ropeH : bottomOf(P) - D.sup;
    if (g2 <= .004 && B.pad.distanceTo(B.goal) < .01) { const w = B.wit.release; w.bottomGap = g2; w.slip = slipOf(B, P); if (ask(B, 'release', w)) { P.held = null; P.justSet = true; P.sup = D.sup; B.setAt.copy(P.mesh.position); B.st = 'open'; B.up = 0; if (B.back) MD.setDown(J, B.rid, P.mesh.position.x, P.mesh.position.z, pieceYaw(P)); else MD.released(J, B.rid); } }
    return;
  }
  if (B.st === 'open') {
    holdModel(mr); const rate = (T0.open - L.grips[B.gid].plan.close) / T0.openT;
    if (tool === 'grapple' || tool === 'pinch') B.open = Math.min(T0.open, B.open + rate * dt);
    else if (tool === 'suction') B.vac = Math.max(0, B.vac - dt / T0.openT * 1.2);
    else B.magOn = false;
    const isOpen = tool === 'grapple' || tool === 'pinch' ? B.open >= T0.open - 1e-6 : tool === 'suction' ? B.vac === 0 : !B.magOn, timeOk = V.t - B.phaseT >= T0.openT;
    if (isOpen && timeOk) B.up = Math.min(.2, B.up + K.LIFT_RATE * dt);
    B.goal.set(B.fix.x, B.hov + B.up, B.fix.z); kin(B, dt);
    if (isOpen && timeOk && B.up >= GM.C.HAND_CLEAR + .01) { const w = B.wit.done; w.open = true; w.handClear = B.contact.y - (P.kind === 'rope' ? P.mesh.position.y : P.mesh.position.y + HALF[P.kind]); w.moved = P.mesh.position.distanceTo(B.setAt); if (ask(B, 'done', w)) { B.st = 'fold'; B.P = null; B.gid = null; B.hasGoal = false; mr.timer = 0; if (B.back) { MD.backDone(J, B.rid); B.back = null; } } }
    return;
  }
}

/* ---------------- the close-up camera and the caption ---------------- */
function camHook(dt) {
  const c = V.cam, B = V.bots[c.follow]; if (!c.on || !B || !B.node) return; const cam = A.C().camera, node = B.node, k = B.k || 2;
  if (c.shot) { shotCam(c, B, cam); return; }
  dt = clamp(V.t - (c.lastT === undefined ? V.t : c.lastT), 0, .5) || (dt || .016) * (c.lastT === V.t ? 0 : 1); c.lastT = V.t;   /* the camera eases in the crew's own time, so a recorded clip and a live page move alike */
  const near = B.st !== 'idle' && B.st !== 'approach' && B.st !== 'carry' && B.st !== 'fold' && B.st !== 'refused'; c.zf = c.zf === undefined ? 1 : toward(c.zf, near ? .62 : 1, dt * .5);   /* closer while the tool works */
  const asp = cam.aspect || 1.5, tf = Math.tan((cam.fov || 30) * PI / 360), ht = .75 * k, dist = Math.max(ht / .34 / (2 * tf), 1.6 * k / (2 * tf * asp)) * c.zoom * c.zf;
  /* a side of the robot from which nothing stands in the way (trees, rocks, huts): looked for once a second, kept while it stays clear */
  const toolAng = hyp(B.pad.x - node.position.x, B.pad.z - node.position.z) > .15 * k ? Math.atan2(B.pad.x - node.position.x, B.pad.z - node.position.z) + .55 : node.rotation.y + B.cfg.turn;   /* the camera stands on the tool's side of the robot, a little round so the arm is seen from the side */
  c.chk -= dt; if (c.chk <= 0) { c.chk = 1; const base = toolAng + c.off; if (camBlocked(node, base + c.side, dist) > 0) { let best = c.side, bn = 1e9; for (let i = 0; i < CAM_SIDES.length; i++) { const nb = camBlocked(node, base + CAM_SIDES[i], dist) + Math.abs(CAM_SIDES[i]) * .6;   /* a side near the tool is preferred: a far side wins only when the near ones are well blocked */ if (nb < bn) { bn = nb; best = CAM_SIDES[i]; } } c.side = best; } }
  const want = toolAng + c.off + c.side; c.ang = c.ang === null ? want : c.ang + wrap(want - c.ang) * Math.min(1, dt * 1.5);
  _v1.set(node.position.x, node.position.y + .3 * k, node.position.z).lerp(B.pad, .45 + .35 * (1 - c.zf) / .38); if (B.P && c.zf < 1) _v1.y -= .25 * (1 - c.zf) / .38;
  if (!c.look) c.look = _v1.clone(); else c.look.lerp(_v1, Math.min(1, dt * 5));
  const el = .24, px = c.look.x + Math.sin(c.ang) * Math.cos(el) * dist, pz = c.look.z + Math.cos(c.ang) * Math.cos(el) * dist, py = Math.max(c.look.y + Math.sin(el) * dist, gy(px, pz) + .7, A.tide() + .6);
  cam.position.set(px, py, pz); cam.up.set(0, 1, 0); cam.lookAt(c.look); cam.updateMatrixWorld(true); V.frames++;
}
/* THE TOOL SHOT (&gripcam=2, used by the clip maker): the camera stands SHOT_D from the tool head, side-on to the arm, a little above, and looks at the tool head.
   Of eight places on that ring it takes the first from which a ray to the tool head meets nothing (looked for when a grip starts, when the set-down starts, and whenever the view is blocked). */
const SHOT = [PI / 2, -PI / 2, PI / 4, -PI / 4, 3 * PI / 4, -3 * PI / 4, 0, PI], SHOT_EL = .32; let SHOT_D = 2.3;   /* set each frame from the lens: the page's camera is a long lens with a far near-plane, so the same framing (about 1.5 m of scene top to bottom) is taken from further off */
function shotPos(B, a, out) { const n = B.node, base = Math.atan2(B.pad.x - n.position.x, B.pad.z - n.position.z) + a, ty = B.pad.y - .12; out.set(B.pad.x + Math.sin(base) * Math.cos(SHOT_EL) * SHOT_D, ty + Math.sin(SHOT_EL) * SHOT_D, B.pad.z + Math.cos(base) * Math.cos(SHOT_EL) * SHOT_D); out.y = Math.max(out.y, gy(out.x, out.z) + .45, A.tide() + .5); return out; }
const SHOTC = [PI / 3, -PI / 3, PI / 4, -PI / 4, PI / 2, -PI / 2, 0];   /* claws: from the front quarter, so the timber is seen along its length between the two claws */
function shotClear(B, a, bg) { const from = shotPos(B, a, _v2), dx = from.x - B.pad.x, dz = from.z - B.pad.z, d = hyp(dx, dz); if (from.y < gy(from.x, from.z) + .5) return false;   /* nothing solid (tree, rock, hut) on the ground line from the tool to the camera, and the ground itself does not rise into the view */
  for (let t = 1.2; t < d + .4; t += .5) { const x = B.pad.x + dx * t / d, z = B.pad.z + dz * t / d; if (!A.free(x, z, .3)) return false; if (gy(x, z) > B.pad.y - .12 + (from.y - B.pad.y + .12) * t / d - .15) return false; }
  if (bg) for (let t = 2.2; t < 7; t += .6) if (!A.free(B.pad.x - dx * t / d, B.pad.z - dz * t / d, .5)) return false;   /* and nothing standing behind the robot either */
  return true; }
function shotCam(c, B, cam) {
  { const tf = Math.tan((cam.fov || 30) * PI / 360); const hh = B.cw.on ? 1.15 : .75; SHOT_D = Math.max(hh / tf, (cam.near || .1) * 1.6); if (SHOT_D * tf > hh + .05) { if (c.fov0 === undefined) c.fov0 = cam.fov; cam.fov = 2 * Math.atan((hh + .05) / SHOT_D) * 180 / PI; cam.updateProjectionMatrix(); } }   /* the lens cannot come nearer than its near plane: for the tool shot it is zoomed instead (put back when the shot ends) */
  const key = B.st === 'over' || B.st === 'lowering' || B.st === 'open' ? 2 : B.st === 'carry' ? 1 : 0;
  if (c.sKey !== key || c.sA === undefined || V.t - (c.sChk || 0) > 1) { const fresh = c.sKey !== key || c.sA === undefined; c.sKey = key; c.sChk = V.t; if (fresh || !shotClear(B, c.sA)) { const ring = B.cw.on ? SHOTC : SHOT; let pick = c.sA === undefined ? ring[0] : c.sA, got = false; for (let pass = 0; pass < 2 && !got; pass++) for (let i = 0; i < ring.length; i++) if (shotClear(B, ring[i], pass === 0)) { pick = ring[i]; got = true; break; } c.sA = pick; } }
  const dts = clamp(V.t - (c.sT === undefined ? V.t : c.sT), 0, .5); c.sT = V.t; c.sAng = c.sAng === undefined ? c.sA : c.sAng + wrap(c.sA - c.sAng) * Math.min(1, dts * 2.5);
  shotPos(B, c.sAng, cam.position); cam.up.set(0, 1, 0); cam.lookAt(_v3.set(B.pad.x, B.pad.y - .12, B.pad.z)); cam.updateMatrixWorld(true); V.frames++;
}
/* for a clip only: the other robots, their tools and what they hold are not drawn, so nothing walks through the shot */
function soloApply() { const on = V.solo; for (let i = 0; i < V.botList.length; i++) { const B = V.botList[i], hide = !!on && B.rid !== on; if (!B.node || (!hide && !B.hid)) continue; B.node.visible = !hide; if (B.boom) B.boom.visible = !hide; if (hide) { for (const k in B.tools) B.tools[k].visible = false; B.shown = '_'; } else B.shown = '_'; B.hid = hide; }
  for (let i = 0; i < V.pieceList.length; i++) { const P = V.pieceList[i]; P.mesh.visible = !(on && P.held && P.held !== on); } }
const CAM_SIDES = [0, .7, -.7, 1.4, -1.4, 2.2, -2.2, PI];
function camBlocked(node, ang, dist) { let n = 0; const sx = Math.sin(ang), sz = Math.cos(ang); for (let d = 3; d < dist + 1; d += 1) { if (!A.free(node.position.x + sx * d, node.position.z + sz * d, .35)) n++; }
  for (let i = 0; i < V.botList.length; i++) { const o = V.botList[i].node; if (!o || o === node) continue; const rx = o.position.x - node.position.x, rz = o.position.z - node.position.z, al = rx * sx + rz * sz; if (al > .5 && al < dist + 1 && Math.abs(rx * sz - rz * sx) < 1.6) n += 2; }   /* another robot standing in the line of sight */
  return n; }
function xb() { try { return A.li().xboat; } catch (e) { return null; } }
function follow(rid) { const c = V.cam; if (!V.bots[rid]) return false; const x = xb(); if (!c.on && x) { x.camHook(camHook); x.noBlur(true); } c.on = true; c.follow = rid; c.ang = null; c.look = null; c.side = 0; c.chk = 0; V.uiT = 0; return true; }
function island() { const c = V.cam; if (!c.on) return; c.on = false; const x = xb(); if (x) { x.camHook(null); x.noBlur(false); } V.uiT = 0; }
function buildUi() {
  const cap = document.createElement('div'); cap.id = 'grip-cap'; cap.setAttribute('aria-live', 'polite');
  cap.style.cssText = 'position:fixed;left:50%;bottom:calc(152px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:41;background:rgba(32,28,22,.82);color:#f3ead4;font:600 15px/1.35 system-ui,sans-serif;padding:8px 14px;border-radius:12px;border:1px solid rgba(255,235,190,.35);pointer-events:none;text-align:center;max-width:min(92vw,720px);box-sizing:border-box';
  const btn = document.createElement('button'); btn.id = 'grip-island'; btn.type = 'button'; btn.textContent = 'Island view';
  btn.style.cssText = 'position:fixed;left:calc(12px + env(safe-area-inset-left,0px));top:calc(236px + env(safe-area-inset-top,0px));z-index:42;min-height:44px;min-width:44px;padding:8px 14px;border-radius:12px;border:1px solid rgba(255,235,190,.5);background:rgba(32,28,22,.86);color:#f3ead4;font:600 15px system-ui,sans-serif;cursor:pointer;pointer-events:auto';
  btn.addEventListener('click', e => { e.stopPropagation(); island(); });
  const host = (A.root && A.root()) || document.body; host.appendChild(cap); host.appendChild(btn); V.ui = { cap, btn };
  /* tap a robot to follow it: a short tap that did not drag, nearest crew robot on the screen */
  let dn = null;
  window.addEventListener('pointerdown', e => { dn = { x: e.clientX, y: e.clientY, t: performance.now() }; }, true);
  window.addEventListener('pointerup', e => { if (!dn) return; const d = hyp(e.clientX - dn.x, e.clientY - dn.y), dt = performance.now() - dn.t; dn = null; if (d > 8 || dt > 500 || (e.target && e.target.closest && e.target.closest('button,a,input,.gd-card'))) return; const hit = pickRobot(e.clientX, e.clientY); if (hit) follow(hit); }, true);
}
function screenOf(p) { const cam = A.C().camera, v = p.clone().project(cam); if (v.z > 1 || v.z < -1) return null; return { x: (v.x * .5 + .5) * innerWidth, y: (-v.y * .5 + .5) * innerHeight }; }
function pickRobot(x, y) { let best = null, bd = 1e9; for (const rid in V.bots) { const B = V.bots[rid]; if (!B.node) continue; const k = B.k || 2, s = screenOf(new T.Vector3(B.node.position.x, B.node.position.y + .3 * k, B.node.position.z)), s2 = screenOf(new T.Vector3(B.node.position.x, B.node.position.y + .8 * k, B.node.position.z)); if (!s || !s2) continue; const rad = Math.max(36, Math.abs(s2.y - s.y) * 1.6), d = hyp(s.x - x, s.y - y); if (d < rad && d < bd) { bd = d; best = rid; } } return best; }
const PHASE_SAY = { approach: 'APPROACH', unfold: 'UNFOLD', reach: 'REACH', seat: 'GRIP CLOSED', lift: 'LIFT', carry: 'CARRY', lower: 'LOWER', release: 'RELEASE', done: 'DONE', gaveup: 'GAVE UP' };
function captionOf(rid) {
  const B = V.bots[rid]; if (!B) return ''; const mr = MD.robotOf(J, rid), who = B.kind + ' ' + rid + (B.cw.on ? ', own ' + B.cw.tool : B.mounted ? ', ' + B.mounted : '');
  if (mr && mr.team) { const p = mr.piece; return who + ' - TEAM CARRY: ' + (V.beamWhy[p] ? V.beamWhy[p].slice(14).replace(/^[a-z0-9]+ /, 'the beam ') : 'two robots carry the long beam'); }
  if (B.st === 'refused') return who + ' - NO GRIP: ' + B.refusal;
  if (!B.phase) return who + ' - ' + (mr ? mr.why || 'ready' : 'ready');
  return who + ' - ' + PHASE_SAY[B.phase] + ': ' + B.cause + (B.refusal ? '  (next step waits: ' + B.refusal + ')' : '');
}
function uiTick(dt) {
  if (!V.ui.cap) return; V.uiT -= dt; if (V.uiT > 0) return; V.uiT = .2;
  const c = V.cam, rid = c.follow || V.botList[0].rid, t = (c.on ? '' : 'Tap a robot for a close-up.  ') + captionOf(rid); if (V.ui.cap.textContent !== t) V.ui.cap.textContent = t;
  const d = c.on ? '' : 'none'; if (V.ui.btn.style.display !== d) V.ui.btn.style.display = d;
}

/* ---------------- hooks called by crew.js ---------------- */
function begin(o) {
  A = o.A; T = o.T; J = o.J; CS = o.S; MD = o.MD; L = GM.create();
  _v1 = new T.Vector3(); _v2 = new T.Vector3(); _v3 = new T.Vector3(); _v4 = new T.Vector3(); _q1 = new T.Quaternion(); _q2 = new T.Quaternion(); _q3 = new T.Quaternion(); _m1 = new T.Matrix4(); _m2 = new T.Matrix4(); _e1 = new T.Euler();
  UP = new T.Vector3(0, 1, 0); XAX = new T.Vector3(1, 0, 0); YAX = new T.Vector3(0, 1, 0); ZAX = new T.Vector3(0, 0, 1); DOWN = new T.Vector3(0, -1, 0);
  V.grp = new T.Group(); V.grp.name = 'grip'; A.groot().add(V.grp);
  buildPieces(); for (const m of CS.map) { const B = newBot(m); V.bots[m.id] = B; V.botList.push(B); }
  drawBeams(); for (const b of V.beamList) b.last.copy(b.mesh.position); buildUi(); V.started = true;
  if (V.cam.on) { const want = 'r' + (Q0.get('gripbot') || ''), first = V.bots[want] ? want : CS.map[0].id; V.cam.on = false; follow(first); }
}
/* no piece may move unless a tool holds it, and none may jump: counted every tick (the page test wants zero of both) */
function watch(dt) {
  if (!(dt > 0)) return; const lim = 5.5 * dt + .03;   /* a held piece rides 2 m from a robot that turns at 2 rad/s and walks: under 5.5 m/s; a 0.9 m pop in a 0.1 s tick is caught */
  for (let i = 0; i < V.pieceList.length; i++) { const P = V.pieceList[i], d = P.mesh.position.distanceTo(P.last); if (d > 1e-7) { if (!P.held && !P.justSet) V.loose++; if (d > lim) { V.jumps++; if (V.jumpLog.length < 20) V.jumpLog.push(P.id + ' moved ' + d.toFixed(2) + ' m in ' + dt.toFixed(2) + ' s, held by ' + P.held + (P.held ? ' in ' + V.bots[P.held].st + '; its robot moved ' + hyp(V.bots[P.held].node.position.x - V.bots[P.held].px, V.bots[P.held].node.position.z - V.bots[P.held].pz).toFixed(2) + ' m and turned ' + wrap(V.bots[P.held].node.rotation.y - V.bots[P.held].pfy).toFixed(2) + ' rad, its wrist moved ' + V.bots[P.held].pad.distanceTo(V.bots[P.held].ppad).toFixed(2) + ' m, tool axis y ' + V.bots[P.held].pdy.toFixed(2) + ' to ' + V.bots[P.held].down.y.toFixed(2) + ', tool yaw ' + V.bots[P.held].ptw.toFixed(2) + ' to ' + V.bots[P.held].toolYaw.toFixed(2) : '')); } if (d > V.maxStep) V.maxStep = d; P.last.copy(P.mesh.position); } P.justSet = false; }
  for (let i = 0; i < V.botList.length; i++) { const B = V.botList[i]; if (B.node) { B.px = B.node.position.x; B.pz = B.node.position.z; B.pfy = B.node.rotation.y; B.ppad.copy(B.pad); B.pdy = B.down.y; B.ptw = B.toolYaw; } }
  for (let i = 0; i < V.beamList.length; i++) { const b = V.beamList[i], d = b.mesh.position.distanceTo(b.last); if (d > lim && V.t > dt) { V.jumps++; if (V.jumpLog.length < 20) V.jumpLog.push('beam ' + b.id + ' moved ' + d.toFixed(2) + ' m in ' + dt.toFixed(2) + ' s (' + b.p.place + ')'); } b.last.copy(b.mesh.position); }
}
function tick(dt) {
  if (!V.started) return; V.t += dt; watch(V.wdt); V.wdt = dt;   /* what moved since the last look happened in the tick before this one (and in the frame's own robot placing after it) */
  if (V.grp.parent !== A.groot()) A.groot().add(V.grp);
  if (V.botList.length < CS.map.length) for (const m of CS.map) if (!V.bots[m.id]) { const B = newBot(m); V.bots[m.id] = B; V.botList.push(B); }   /* a robot that joins the crew late */
  for (let i = 0; i < V.botList.length; i++) { try { stepBot(V.botList[i], dt); } catch (e) { ERR('step ' + V.botList[i].rid, e); } }
  drawBeams();
  if ((V.n = (V.n || 0) + 1) % 30 === 0) { try { GM.audit(L); } catch (e) { ERR('audit', e); } }
  if (V.solo || V.soloWas) { soloApply(); V.soloWas = V.solo; }
  uiTick(dt);
}
/* the robot's heading: turned at YAW_RATE toward what the model wants, never in one step */
function yaw(rid, want, dt) { const B = V.bots[rid]; if (!B) return want; if (B.yawD === undefined) B.yawD = want; else { const yr = (B.P && B.P.held === rid ? K.YAW_HELD : K.YAW_RATE) * dt, s = clamp(wrap(want - B.yawD), -yr, yr);   /* slower with a piece on the tool: it swings on a long arm */ if (Math.abs(s) > B.maxYawStep) B.maxYawStep = Math.abs(s); B.yawD = wrap(B.yawD + s); } return B.yawD; }
/* does the ledger agree with the crew model about where every piece is? (EXACTLY, at every step: the ledger leads. The instant it grants a seat or a release the crew model is told, see gripped() and released() in crew_model.js; no window is allowed) */
function consistent() {
  const bad = [];
  for (const cp of J.pieces) { if (cp.long) continue; const lp = L.pieces[cp.id]; if (!lp) { bad.push(cp.id + ' unknown'); continue; } const pl = cp.place;
    if (lp.place.indexOf('tool:') === 0) { const rid = lp.place.slice(5), mr = MD.robotOf(J, rid); if (!(mr && mr.piece === cp.id && pl === 'hand:' + rid)) bad.push(cp.id + ' ledger ' + lp.place + ' crew ' + pl); }
    else { const want = pl === 'shore' ? 'rest:shore' : 'rest:' + pl, heapOk = (pl.indexOf('heap:') === 0 && lp.place.indexOf('rest:heap:' + cp.kind + ':') === 0) || (pl === 'shore' && lp.place.indexOf('rest:edge:' + cp.kind + ':') === 0); if (lp.place !== want && !heapOk) bad.push(cp.id + ' ledger ' + lp.place + ' crew ' + pl); } }
  const c = GM.counts(L), n = J.pieces.filter(p => !p.long).length; if (c.total !== n) bad.push('ledger has ' + c.total + ' pieces, crew has ' + n + ' short ones');
  return bad;
}
const v3 = v => v ? [+v.x.toFixed(4), +v.y.toFixed(4), +v.z.toFixed(4)] : null;
const inScene = () => { let o = V.grp, top = null; while (o) { top = o; o = o.parent; } return !!(top && top === A.C().scene); };
const api = {
  on: true, begin, tick, yaw, rebind: () => { for (let i = 0; i < V.botList.length; i++) bind(V.botList[i]); },   /* a test or clip tool that holds the crew's own frame tick still calls this each frame instead (the camp hands out fresh robot records) */
  draws: p => !!V.started, drives: rid => { const B = V.bots[rid]; if (!B) return false; const mr = MD.robotOf(J, rid); return !(mr && mr.team); },
  /* where a robot of this kind stands to work (metres from the thing, the angle to its working side). The crab takes timber and rope in its own claws: close, straight in front (CLAW_STAND, measured on the page) */
  reachOf: (kind, k) => CFG[kind] ? Object.assign({ dist: CFG[kind].stand * k, turn: CFG[kind].turn }, kind === 'crab' && Q0.get('claws') !== '0' ? { by: { planks: { dist: K.CLAW_STAND * k, turn: 0 }, rope: { dist: K.CLAW_STAND * k, turn: 0 } } } : {}) : null, blocked: () => V.blocked.slice(), left: () => V.left.slice(), swapped: () => V.swapped.slice(),
  follow, island, consistent, ledger: () => L, errs: () => V.errs.slice(), jumps: () => { watch(V.wdt); return V.jumps; }, jumpLog: () => V.jumpLog.slice(), loose: () => V.loose, fallbacks: () => V.fallbacks, gaveUp: () => V.gaveUp.slice(), edged: () => V.edged.slice(), dests: () => { const o = {}; for (const rid in V.bots) o[rid] = V.bots[rid].dest.key; return o; }, stall: rid => { V.stall = rid; }, retryLog: () => V.retryLog.slice(), setBacks: () => V.setBacks, maxStep: () => V.maxStep, beamWhy: () => Object.assign({}, V.beamWhy), inScene,
  state: () => { const o = {}; for (const rid in V.bots) { const B = V.bots[rid], P = B.P; o[rid] = { kind: B.kind, arm: B.cfg.arm, st: B.st, phase: B.phase, cause: B.cause, refusal: B.refusal, refusals: B.refusals, tool: B.cw.on ? B.cw.tool : B.mounted, claws: B.cw.on ? { X: B.cw.X.slice(), Y: B.cw.Y.slice(), a: [B.cl[0].a, B.cl[1].a], b: [B.cl[0].b, B.cl[1].b], c: [v3(B.cl[0].c), v3(B.cl[1].c)] } : null, pid: P ? P.id : null, grips: B.grips, open: B.open, vac: B.vac, mag: B.magOn, k: B.k, pad: v3(B.pad), contact: v3(B.contact), back: B.back || null, adj: B.adj, lowerRef: B.lowerRef || 0, stand: B.cfg.stand * B.k, blockT: B.blockT || 0, dest: B.dest ? { key: B.dest.key, x: B.dest.x, z: B.dest.z, sup: B.dest.sup, yaw: B.dest.yaw } : null, hov: B.hov, moved: !!B.moved, ikErr: B.ikErr, ikMax: B.ikMax, resolves: B.resolves, retries: B.retries, piece: P ? v3(P.mesh.position) : null, held: !!(P && P.held === B.rid), slip: P && P.held === B.rid ? slipOf(B, P) : null, downY: B.down.y, node: B.node ? v3(B.node.position) : null, yaw: B.node ? B.node.rotation.y : null, seatHand: B.seatHand, liftClear: B.liftClear, maxYawStep: B.maxYawStep, toolAt: B.tools[B.mounted] ? v3(B.tools[B.mounted].position) : null, shoulder: B.node && (B.cfg.arm !== 'rig' || B.n) ? v3(shoulder(B, new T.Vector3())) : null }; } return o; },
  pieces: () => { const o = {}; for (const id in V.pieces) { const P = V.pieces[id]; o[id] = { kind: P.kind, pos: v3(P.mesh.position), yaw: pieceYaw(P), held: P.held, bottom: +bottomOf(P).toFixed(4), sup: +P.sup.toFixed(4), place: L.pieces[id].place }; } return o; },
  beams: () => V.beamList.map(b => ({ id: b.id, pos: v3(b.mesh.position), yaw: b.yaw, set: b.set, lift: b.p.lift, place: b.p.place, ground: gy(b.x, b.z) })),
  cam: () => { const c = V.cam, B = V.bots[c.follow]; if (!c.on || !B || !B.node) return { on: c.on, follow: c.follow, btn: V.ui.btn ? V.ui.btn.style.display !== 'none' : false }; const k = B.k, a = screenOf(new T.Vector3(B.node.position.x, B.node.position.y, B.node.position.z)), b = screenOf(new T.Vector3(B.node.position.x, B.node.position.y + .68 * k, B.node.position.z)), h = screenOf(B.pad), P = B.P, pp = P ? screenOf(P.mesh.position) : null; return { on: true, follow: c.follow, frames: V.frames, w: innerWidth, h: innerHeight, feet: a, top: b, hand: h, piece: pp, caption: V.ui.cap ? V.ui.cap.textContent : '', btn: V.ui.btn ? V.ui.btn.style.display !== 'none' : false }; },
  /* test hook: can the family arm put its wrist at (dist metres out along its working side, h metres over its origin) with the tool axis down? returns the error in metres and the tool axis */
  rigProbe: (rid, dist, h, ang) => { const B = V.bots[rid]; if (!B || !B.n) return null; frame(B); const a = ang === undefined ? B.cfg.turn : ang, P = new T.Vector3(B.node.position.x + Math.sin(B.fy + a) * dist, B.node.position.y + h, B.node.position.z + Math.cos(B.fy + a) * dist), q = RIG.Q0.slice(); rigSolve(B.n, q, P, 80); rigApply(B.n, q); const pad = new T.Vector3(0, 0, K.PADL).applyMatrix4(B.n.tip.matrixWorld), dn = new T.Vector3(0, 0, 1).transformDirection(B.n.tip.matrixWorld); rigApply(B.n, B.q); return { err: +pad.distanceTo(P).toFixed(3), down: +dn.y.toFixed(3), q: q.map(v => +v.toFixed(2)) }; },
  shot: on => { if (!on && V.cam.fov0 !== undefined) { const cm = A.C().camera; cm.fov = V.cam.fov0; cm.updateProjectionMatrix(); V.cam.fov0 = undefined; } V.cam.shot = !!on; V.cam.sA = undefined; V.cam.sAng = undefined; }, solo: rid => { V.solo = rid || null; },
  caption: () => { V.uiT = 0; uiTick(0); return V.ui.cap ? V.ui.cap.textContent : ''; }, pickRobot,
  peek: rid => V.bots[rid] || null,   /* read only, no copy: the roller's head (head.js) reads the stage, the piece and the refusal counts each frame */
  tris: () => { const o = { pieces: 0, tools: 0, booms: 0 }; for (const id in V.pieces) o.pieces += trisOf(V.pieces[id].mesh); for (const b of V.beamList) o.pieces += trisOf(b.mesh); for (const rid in V.bots) { const B = V.bots[rid]; for (const k in B.tools) o.tools += trisOf(B.tools[k]); if (B.boom) o.booms += trisOf(B.boom); } return o; },
  toolTris: () => { const o = {}; const B = V.botList[0]; for (const k in B.tools) o[k] = trisOf(B.tools[k]); return o; }, K, CFG
};
root.LI_GRIP_VIEW = api; root.__grip = api;
})(typeof window !== 'undefined' ? window : globalThis);
