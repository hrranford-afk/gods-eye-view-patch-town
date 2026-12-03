/* THE GRIP, page layer (&game=gift&crew=1&grip=1, close-up camera with &gripcam=1). See grip/GRIP.md and grip/AUDIT.md.
   Loaded only with those flags (one loader line in islands_look.html). With no flag this file is never fetched.
   The rules live in the pure ledger grip/grip_model.js. This file is the page half:
     1  ARM     the family collector's own arm joints (arm_base, arm_mid, arm_tip) are solved every frame so that the wrist reaches a point (the solver of custody_arm.js, measured on the live rig).
                The roller and the crab have NO arm mesh in their rig (AUDIT.md): they get a two-link tool arm built here in code, mounted on the body.
     2  TOOL    a small tool head hangs on the wrist: timber grapple, padded gripper, four suction cups, magnet disc. Built in code, low triangle count.
     3  PIECE   every short crew piece is one mesh. On the ground it stays where it was put. Once the ledger says 'seat' it is rigidly tied to the tool (a fixed matrix taken at that instant) and
                moves only because the wrist moves. When the ledger says 'release' it stays exactly where it then is. It is never set to a place by name.
     4  LEDGER  each phase is asked of the ledger with numbers MEASURED on the scene that frame (wrist to grip point, jaw opening against the piece's width, underside over the support ...).
                The crew model's own pick and drop timers are held until the ledger has granted 'carry' (pick) and 'release' (drop).
     5  CAMERA  &gripcam=1: a low close camera follows one robot; tap a robot to follow it; a button returns to the island view. A caption line gives the phase and its cause.
   HONEST: suction has no air model (the vacuum number ramps after measured contact) and the magnet no field model (on/off plus a force rule). Tool heads swap on the wrist without a shown change.
   The arm is not checked against the robot's own body or the terrain. The two-robot beam carry is still the crew's own draw (no grip). */
(function (root) {
'use strict';
root.LI_GRIP_VIEW = { on: false };
if (typeof window === 'undefined' || typeof document === 'undefined') return;
const Q0 = new URLSearchParams(location.search);
if (Q0.get('game') !== 'gift' || Q0.get('crew') !== '1' || Q0.get('grip') !== '1' || Q0.get('physical') === '0') return;
const GM = root.LI_GRIP_MODEL, AC = root.LI_CUSTODY_ARM && root.LI_CUSTODY_ARM.core; if (!GM || !AC) return;
const hyp = Math.hypot, clamp = (v, a, b) => v < a ? a : v > b ? b : v, PI = Math.PI;
const wrap = a => { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a; };
const wrapPi = a => { a = wrap(a); if (a > PI / 2) a -= PI; if (a < -PI / 2) a += PI; return a; };   /* a line has no head or tail: error modulo half a turn */
const toward = (v, g, m) => Math.abs(g - v) <= m ? g : v + Math.sign(g - v) * m;
let A = null, T = null, J = null, CS = null, MD = null, L = null;
const V = { t: 0, bots: {}, pieces: {}, grp: null, errs: [], teleports: 0, beams: {}, cam: { on: Q0.get('gripcam') === '1', follow: null, saved: null, ang: null, off: Number(Q0.get('gripang') || 1.05), zoom: Number(Q0.get('gripzoom') || 1) }, ui: {}, frames: 0 };
const ERR = (tag, e) => { if (V.errs.length < 30) V.errs.push(tag + ' ' + (e && e.message || e)); };
const rt = () => { try { return A.li().campstart.rt(); } catch (e) { return null; } };
const gy = (x, z) => A.groundY(x, z);

/* ---------------- tuning ---------------- */
const K = { HOVER: .18, DESCEND: .22, LIFT_RATE: .32, LOWER_RATE: .2, WRIST_V: .7, YAW_RATE: 1.3, TOOL_YAW_RATE: 1.6, JOINT_RATE: 2.2, ROPE_W: 1.3, PADL: [0, 0, .075], PALLET: .07 };
const DROP = { grapple: .15, pinch: .17, suction: .13, magnet: .12 };   /* wrist point to the tool's contact plane (the piece's top face; for the gripper the middle of the rope bundle) */
const HALF = { planks: .04, rope: .07, glass: .01, metal: .22 };      /* half height of a piece lying at rest */
/* per robot kind: the arm, where the piece must lie for it (turn: the angle from straight ahead to the arm side), the carry point in the robot's own frame (lateral, height over its origin, forward) */
const CFG = {
  family: { arm: 'rig', turn: .40, reach: [.55, 1.45], payload: 25, carry: { lat: .46, fwd: .92 }, carryBottom: { planks: 1.02, rope: .62, glass: .98, metal: .78 } },
  roller: { arm: 'boom', turn: 1.25, reach: [.25, 1.5], payload: 25, mount: [.56, 1.5, -.1], L1: .95, L2: .95, stow: [.62, 1.25, -.75], carry: { lat: 1.05, fwd: .2 }, carryBottom: { planks: .9, rope: .5, glass: .9, metal: .5 } },
  crab: { arm: 'boom', turn: 0, reach: [.25, 1.55], payload: 25, mount: [0, 1.28, .5], L1: .9, L2: .9, stow: [0, 1.05, -.2], carry: { lat: 0, fwd: 1.25 }, carryBottom: { planks: 1.0, rope: .95, glass: 1.0, metal: .95 }, carryYaw: 0 }
};
const cfgOf = kind => CFG[kind] || CFG.crab;
const PIECE_COL = { planks: [0xa88a5c, 0x9a7448, 0xb59868], rope: [0xb19a6b, 0xa68f60, 0xc2ad7c], glass: [0x58b8a4, 0x6fb9a8, 0x4aa38f], metal: [0x8d9291, 0x7b8180, 0x9a6a4a] };
const PAINT = { cream: 0xd8cfae, rust: 0x8a5a3a, iron: 0x4a4f52, yellow: 0xd9a520, blue: 0x5f7f8f, rubber: 0x26282a, pad: 0xe6dcc0 };

/* ---------------- small THREE helpers ---------------- */
let _mats = {}, _v1, _v2, _v3, _q1, _q2, _m1, _m2, UP;
const mat = (col, o) => { const k = col + JSON.stringify(o || 0); return _mats[k] || (_mats[k] = new T.MeshStandardMaterial(Object.assign({ color: new T.Color(col).convertSRGBToLinear(), roughness: .85, metalness: .05, flatShading: true }, o || {}))); };
const box = (g, w, h, d, x, y, z, m) => { const q = new T.Mesh(new T.BoxGeometry(w, h, d), m); q.position.set(x, y, z); q.castShadow = true; g.add(q); return q; };
const cyl = (g, r0, r1, h, x, y, z, m, seg) => { const q = new T.Mesh(new T.CylinderGeometry(r0, r1, h, seg || 8), m); q.position.set(x, y, z); q.castShadow = true; g.add(q); return q; };
const qx = a => new T.Quaternion().setFromAxisAngle(_v1.set(1, 0, 0), a), qyy = a => new T.Quaternion().setFromAxisAngle(_v1.set(0, 1, 0), a);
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
    box(g, .26, .03, .04, 0, -.065, 0, cream); box(g, .04, .03, .18, -.1, -.065, 0, cream); box(g, .04, .03, .18, .1, -.065, 0, cream); box(g, .07, .04, .07, 0, -.07, 0, blue);
    ud.parts.cups = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const c = new T.Group(); c.position.set(sx * .1, -.08, sz * .07); cyl(c, .012, .012, .02, 0, -.01, 0, iron, 6); const cup = cyl(c, .016, .036, .03, 0, -.035, 0, rub, 10); c.userData = { cup, sx, sz }; g.add(c); ud.parts.cups.push(c); }
    ud.parts.lamp = box(g, .03, .02, .03, 0, -.045, .05, new T.MeshStandardMaterial({ color: 0x222222, emissive: new T.Color(0x000000), roughness: .6 }));
  } else {
    cyl(g, .07, .1, .03, 0, -.065, 0, cream, 10); cyl(g, .13, .13, .04, 0, -.1, 0, iron, 12); cyl(g, .134, .134, .014, 0, -.092, 0, yel, 12);
    ud.parts.lamp = box(g, .03, .02, .03, 0, -.052, .08, new T.MeshStandardMaterial({ color: 0x222222, emissive: new T.Color(0x000000), roughness: .6 }));
  }
  g.visible = false; return g;
}
/* the tool's opening in metres (distance between the inner jaw faces); for suction the lip squash; shows what the state numbers say */
function drawTool(B) {
  const g = B.tools[B.mounted]; if (!g) return; const ud = g.userData;
  if (ud.kind === 'grapple' || ud.kind === 'pinch') for (const j of ud.parts.jaws) j.position.z = j.userData.sz * B.open / 2;
  if (ud.kind === 'suction') { for (const c of ud.parts.cups) c.userData.cup.scale.y = 1 - .25 * B.vac; ud.parts.lamp.material.emissive.setRGB(B.vac >= .6 ? .1 : .6 * B.vac, B.vac >= .6 ? .9 : .3 * B.vac, .05); }
  if (ud.kind === 'magnet') ud.parts.lamp.material.emissive.setRGB(B.magOn ? .95 : 0, B.magOn ? .25 : 0, 0);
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
  const geos = {};
  for (const p of J.pieces) {
    if (p.long) { try { GM.plan(Object.assign({ id: p.id, kind: 'planks', com: 0 }, GM.SHAPES.beam)); } catch (e) { V.beams[p.id] = e.message; } continue; }
    const k = p.kind, geo = geos[k] || (geos[k] = pieceGeo(k)), col = PIECE_COL[k][p.id.charCodeAt(2) % 3];
    const m = new T.Mesh(geo, k === 'glass' ? mat(col, { transparent: true, opacity: .78, roughness: .25 }) : mat(col)); m.castShadow = true; m.receiveShadow = true; m.name = 'grip_piece_' + p.id;
    m.position.set(p.x, gy(p.x, p.z) + HALF[k], p.z); m.rotation.set(0, p.yaw || 0, 0, 'YXZ'); V.grp.add(m);
    V.pieces[p.id] = { id: p.id, kind: k, mesh: m, held: null, sup: gy(p.x, p.z) };
    GM.addPiece(L, Object.assign({ id: p.id, kind: k, place: 'rest:shore' }, GM.SHAPES[k]));
  }
}
const pieceYaw = P => { const e = new T.Euler().setFromQuaternion(P.mesh.quaternion, 'YXZ'); return e.y; };
/* the lowest point of a piece over a height (its underside; for a coil the lowest part of its bundle) */
function bottomOf(P) { P.mesh.updateMatrixWorld(true); if (P.kind === 'rope') { const up = _v1.set(0, 1, 0).applyQuaternion(P.mesh.quaternion); return P.mesh.position.y - .2 * Math.sqrt(Math.max(0, 1 - up.y * up.y)) - .07; } return P.mesh.position.y - HALF[P.kind]; }
const groundUnder = P => { const p = P.mesh.position; let m = gy(p.x, p.z); if (P.kind === 'planks') { const y = pieceYaw(P); for (const s of [-.6, .6]) m = Math.max(m, gy(p.x + Math.cos(y) * s, p.z - Math.sin(y) * s)); } return m; };

/* ---------------- the arms ---------------- */
function rigNodes(node) { const g = n => node.getObjectByName(n); const q = { base: g('arm_base'), mid: g('arm_mid'), tip: g('arm_tip'), fl: g('finger_l'), fr: g('finger_r') }; return q.base && q.mid && q.tip && q.base.isMesh ? q : null; }
function rigApply(n, q) { n.base.quaternion.copy(qyy(q[0]).multiply(qx(q[1]))); n.mid.quaternion.copy(qx(q[2])); n.tip.quaternion.copy(qx(q[3])); }
const rigPad = n => { n.tip.updateWorldMatrix(true, false); return n.tip.localToWorld(new T.Vector3(K.PADL[0], K.PADL[1], K.PADL[2])); };
const rigDown = n => new T.Vector3(0, 0, 1).transformDirection(n.tip.matrixWorld);
function buildBoom(B) {
  const g = new T.Group(); g.name = 'grip_boom_' + B.rid; const cream = mat(PAINT.cream), rust = mat(PAINT.rust), blue = mat(PAINT.blue), iron = mat(PAINT.iron);
  const ud = g.userData = {};
  ud.base = new T.Group(); cyl(ud.base, .1, .13, .1, 0, -.06, 0, iron, 10); cyl(ud.base, .085, .085, .09, 0, .01, 0, rust, 10); g.add(ud.base);
  ud.l1 = new T.Group(); box(ud.l1, .085, .085, 1, 0, 0, .5, cream); box(ud.l1, .09, .09, .12, 0, 0, .3, blue); g.add(ud.l1);
  ud.el = new T.Group(); const e = cyl(ud.el, .07, .07, .13, 0, 0, 0, rust, 10); e.rotation.z = PI / 2; g.add(ud.el);
  ud.l2 = new T.Group(); box(ud.l2, .065, .065, 1, 0, 0, .5, cream); box(ud.l2, .07, .07, .1, 0, 0, .75, yel()); g.add(ud.l2);
  ud.wr = new T.Group(); cyl(ud.wr, .05, .05, .06, 0, .02, 0, iron, 8); g.add(ud.wr);
  V.grp.add(g); return g;
}
const yel = () => mat(PAINT.yellow);
const frameOf = node => { const y = node.rotation.y, c = Math.cos(y), s = Math.sin(y); return { y, c, s, toW: (lat, h, fwd) => new T.Vector3(node.position.x + lat * c + fwd * s, node.position.y + h, node.position.z - lat * s + fwd * c), toL: p => { const dx = p.x - node.position.x, dz = p.z - node.position.z; return { lat: dx * c - dz * s, h: p.y - node.position.y, fwd: dx * s + dz * c }; } }; };
const shoulderOf = B => { if (B.cfg.arm === 'rig') return B.n.base.getWorldPosition(new T.Vector3()); const s = B.node.scale.x || 1, m = B.cfg.mount; return B.node.localToWorld(new T.Vector3(m[0] / s, m[1] / s, m[2] / s)); };
/* one kinematic step: the wrist goes toward goal (world; null = stow / fold). Sets B.pad (measured wrist point) and B.down (the tool's hanging direction), draws arm, tool and the held piece. */
function kin(B, dt) {
  const node = B.node; if (!node) return; node.updateMatrixWorld(true);
  const goal = B.goalFn ? B.goalFn() : null;
  if (B.cfg.arm === 'rig') {
    const n = B.n; if (!n) return;
    if (n.fl.visible) { n.fl.visible = false; n.fr.visible = false; }                      /* the tool head sits where the two stock fingers were */
    rigApply(n, B.q); n.base.updateMatrixWorld(true);
    if (goal) {
      if (!B.w) B.w = rigPad(n);
      const d = _v2.copy(goal).sub(B.w), l = d.length(), m = K.WRIST_V * dt; if (l <= m) B.w.copy(goal); else B.w.addScaledVector(d, m / l);
      const P = B.w, res = q => { rigApply(n, q); n.base.updateMatrixWorld(true); const pd = rigPad(n), z = rigDown(n); return [pd.x - P.x, pd.y - P.y, pd.z - P.z, .3 * z.x, .3 * z.z]; };
      const o = AC.lm(res, B.qg, { lim: AC.ARM.LIM, maxIt: dt > 0 ? 8 : 3, lambda: .05 }); B.qg = o.q; B.ikErr = Math.sqrt(o.cost);
      B.q = AC.stepJoints(B.q, B.qg, K.JOINT_RATE, B.unfolded ? Math.max(dt, .05) : dt); if (!B.unfolded && B.q.every((v, i) => Math.abs(v - B.qg[i]) < 1e-6)) B.unfolded = true;
    } else { B.w = null; B.unfolded = false; B.q = AC.stepJoints(B.q, [0, 0, 0, 0], K.JOINT_RATE, dt); B.qg = AC.ARM.Q0.slice(); }
    rigApply(n, B.q); n.base.updateMatrixWorld(true); B.pad = rigPad(n); B.down = rigDown(n); B.folded = !goal && B.q.every(v => Math.abs(v) < 1e-6);
  } else {
    const S0 = shoulderOf(B), F = frameOf(node), st = B.cfg.stow, G0 = goal || F.toW(st[0], st[1], st[2]);
    if (!B.wl) B.wl = F.toL(G0);                                                          /* the wrist is kept in the robot's own frame so it rides with the robot */
    const gl = F.toL(G0), dl = [gl.lat - B.wl.lat, gl.h - B.wl.h, gl.fwd - B.wl.fwd], l = hyp(dl[0], dl[1], dl[2]), m = K.WRIST_V * dt;
    if (l <= m) B.wl = gl; else B.wl = { lat: B.wl.lat + dl[0] * m / l, h: B.wl.h + dl[1] * m / l, fwd: B.wl.fwd + dl[2] * m / l };
    let W = F.toW(B.wl.lat, B.wl.h, B.wl.fwd); const sw = _v2.copy(W).sub(S0), R = B.cfg.L1 + B.cfg.L2 - .01; if (sw.length() > R) { W = S0.clone().addScaledVector(sw.normalize(), R); B.wl = F.toL(W); }
    B.pad = W; B.down = new T.Vector3(0, -1, 0); B.folded = !goal && l <= m + 1e-9; B.ikErr = goal ? W.distanceTo(goal) : 0;
    /* elbow: in the vertical plane through shoulder and wrist, above the line between them */
    const d = W.clone().sub(S0), D = Math.max(.05, d.length()), a = clamp((B.cfg.L1 * B.cfg.L1 - B.cfg.L2 * B.cfg.L2 + D * D) / (2 * D), -B.cfg.L1, B.cfg.L1), hgt = Math.sqrt(Math.max(0, B.cfg.L1 * B.cfg.L1 - a * a));
    const u = d.clone().multiplyScalar(1 / D), side = new T.Vector3().crossVectors(u, UP); if (side.lengthSq() < 1e-6) side.set(1, 0, 0); side.normalize(); const nrm = new T.Vector3().crossVectors(side, u).normalize(); if (nrm.y < 0) nrm.negate();
    const E = S0.clone().addScaledVector(u, a).addScaledVector(nrm, hgt), ud = B.boom.userData, zAx = new T.Vector3(0, 0, 1);
    ud.base.position.copy(S0); ud.base.quaternion.copy(qyy(F.y));
    ud.l1.position.copy(S0); ud.l1.quaternion.setFromUnitVectors(zAx, E.clone().sub(S0).normalize()); ud.l1.scale.set(1, 1, S0.distanceTo(E));
    ud.el.position.copy(E); ud.el.quaternion.setFromUnitVectors(_v3.set(1, 0, 0), side);
    ud.l2.position.copy(E); ud.l2.quaternion.setFromUnitVectors(zAx, W.clone().sub(E).normalize()); ud.l2.scale.set(1, 1, E.distanceTo(W));
    ud.wr.position.copy(W);
  }
  /* the tool head: hangs along the wrist's down direction, turned about it by the tool's yaw */
  const tg = B.tools[B.mounted];
  for (const k in B.tools) B.tools[k].visible = k === B.mounted;
  if (tg) { tg.position.copy(B.pad); _q1.setFromUnitVectors(_v1.set(0, -1, 0), B.down); tg.quaternion.copy(_q1).multiply(qyy(B.toolYaw)); tg.updateMatrixWorld(true); drawTool(B); }
  B.contact = B.pad.clone().addScaledVector(B.down, DROP[B.mounted] || .12);
  /* the held piece moves only because the tool moved */
  const P = B.pid && V.pieces[B.pid];
  if (P && P.held === B.rid && tg) {
    if (P.kind === 'rope') ropePose(B, P);
    else { _m1.copy(tg.matrixWorld).multiply(B.rel); _m1.decompose(P.mesh.position, P.mesh.quaternion, _v3); }
    P.mesh.updateMatrixWorld(true);
  }
}
/* a coil pinched at its rim: while the pinch point is less than the ring's diameter above the support the far rim still rests on it and the coil tilts; higher, it hangs straight down from the gripper */
function ropePose(B, P) {
  const R = .2, pw = B.contact, h = Math.max(0, pw.y - (B.ys + .07)), th = h >= 2 * R ? PI / 2 : Math.asin(h / (2 * R)), d = B.ropeD;
  P.mesh.position.set(pw.x + d.x * R * Math.cos(th), pw.y - R * Math.sin(th), pw.z + d.z * R * Math.cos(th));
  const ax = _v1.set(d.z, 0, -d.x);                                                      /* horizontal axis across the pull direction */
  P.mesh.quaternion.setFromAxisAngle(ax, -th).multiply(_q2.setFromAxisAngle(_v2.set(0, 1, 0), B.ropeYaw));
  B.ropeTh = th; B.ropeH = h;
}

/* ---------------- measurements for the ledger ---------------- */
/* the grip point of a piece (world) and the yaw the tool must have there (null: any) */
function gripPoint(B, P) {
  const p = P.mesh.position, y = pieceYaw(P);
  if (P.kind === 'rope') { const S0 = shoulderOf(B), dx = S0.x - p.x, dz = S0.z - p.z, l = hyp(dx, dz) || 1; return { p: new T.Vector3(p.x + dx / l * .2, p.y, p.z + dz / l * .2), yaw: Math.atan2(dx, dz), d: { x: -dx / l, z: -dz / l } }; }   /* the rim point nearest the shoulder; the jaws close along the line to the coil's centre */
  return { p: new T.Vector3(p.x, p.y + HALF[P.kind], p.z), yaw: P.kind === 'metal' ? null : y };
}
function seatWitness(B, P, gp) {
  const tg = B.tools[B.mounted], w = { handDist: B.contact.distanceTo(gp.p) };
  if (gp.yaw !== null) w.alignErr = wrapPi(B.toolYaw - gp.yaw);
  P.mesh.updateMatrixWorld(true); const inv = _m2.copy(P.mesh.matrixWorld).invert();
  if (B.mounted === 'grapple') { const wid = P.mesh.geometry.parameters.depth; w.jaws = [-.18, .18].map(x => ({ along: new T.Vector3(x, 0, 0).applyMatrix4(tg.matrixWorld).applyMatrix4(inv).x, gap: B.open - wid })); }
  else if (B.mounted === 'pinch') w.padGap = B.open;
  else if (B.mounted === 'suction') w.cups = tg.userData.parts.cups.map(c => { const q = c.getWorldPosition(new T.Vector3()).addScaledVector(B.down, .05).applyMatrix4(inv); return { u: q.x, v: q.z, gap: Math.max(0, q.y - .01), vac: B.vac }; });
  else { w.on = B.magOn; w.faceGap = Math.max(0, B.contact.y - (P.mesh.position.y + HALF.metal)); }
  return w;
}
const slipOf = (B, P) => { if (P.kind === 'rope') return 0; const tg = B.tools[B.mounted]; _m1.copy(tg.matrixWorld).multiply(B.rel); return _v3.setFromMatrixPosition(_m1).distanceTo(P.mesh.position); };
const ask = (B, to, w) => { try { B.cause = GM.advance(L, B.gid, to, w, V.t); B.refusal = null; B.phase = to; B.phaseT = V.t; return true; } catch (e) { if (!e.refused) throw e; B.refusal = e.message.slice(14); return false; } };

/* ---------------- where a piece is set down ---------------- */
function destOf(B, mr, P) {
  const k = P.kind;
  if (mr.role === 'hauler' && mr.slot && mr.slot.intake !== undefined) { const s = J.intake[mr.slot.intake]; return { key: 'rest:intake:' + s.i, x: s.x, z: s.z, sup: gy(s.x, s.z) + K.PALLET, yaw: null }; }
  const h = J.heaps[mr.slot.heap], n = mr.slot.n | 0, dx = h.x - h.stand.x, dz = h.z - h.stand.z, l = hyp(dx, dz) || 1, ux = dx / l, uz = dz / l, vx = uz, vz = -ux;
  let fwd = 1.2, lat = 0, lay = 0, hh = 2 * HALF[k];
  if (k === 'planks') { lat = (n % 3 - 1) * .25; lay = Math.floor(n / 3); }
  else if (k === 'glass') { lay = n; hh = .022; }
  else { fwd = 1.0 + (n % 2) * .56; lay = Math.floor(n / 2); if (k === 'rope') hh = .145; }
  const x = h.stand.x + ux * fwd + vx * lat, z = h.stand.z + uz * fwd + vz * lat;
  return { key: 'rest:heap:' + mr.slot.heap + ':' + n, x, z, sup: gy(x, z) + lay * hh, yaw: k === 'planks' ? Math.atan2(ux, uz) + PI / 2 : null };
}

/* ---------------- one robot's grip: the phase machine ---------------- */
function newBot(m) {
  const sim = rt().sim(), sr = sim.robots[m.i], cfg = cfgOf(sr.kind);
  const B = { rid: m.id, i: m.i, kind: sr.kind, cfg, node: null, n: null, q: [0, 0, 0, 0], qg: AC.ARM.Q0.slice(), w: null, wl: null, tools: {}, mounted: null, toolYaw: 0, open: 0, vac: 0, magOn: false, st: 'idle', phase: null, cause: 'idle', refusal: null, gid: null, pid: null, rel: new T.Matrix4(), goalFn: null, pad: new T.Vector3(), down: new T.Vector3(0, -1, 0), contact: new T.Vector3(), folded: true, grips: 0 };
  for (const k of ['grapple', 'pinch', 'suction', 'magnet']) { B.tools[k] = buildTool(k); V.grp.add(B.tools[k]); }
  GM.addRobot(L, { id: m.id, payload: cfg.payload, reachMin: cfg.reach[0], reachMax: cfg.reach[1] });
  return B;
}
function bind(B) {
  const r = rt(), node = r && r.node(B.i); if (!node) return false;
  if (node !== B.node) { B.node = node; B.n = B.cfg.arm === 'rig' ? rigNodes(node) : null; if (B.cfg.arm === 'rig' && !B.n) { B.cfg = Object.assign({}, CFG.crab, { mount: [0, 1.0, .3] }); } if (B.cfg.arm === 'boom' && !B.boom) B.boom = buildBoom(B); }
  const sr = r.sim().robots[B.i]; if (sr && sr.armPose !== B.hook) { B.hook = (rr, s, dt) => { try { kin(B, 0); if (V.cam.on && V.cam.follow === B.rid) camTick(B); } catch (e) { ERR('pose', e); } }; sr.armPose = B.hook; }
  return true;
}
const yawTo = (B, mr, p, dt) => { const want = Math.atan2(p.x - mr.x, p.z - mr.z) - B.cfg.turn; mr.yaw = mr.yaw + clamp(wrap(want - mr.yaw), -K.YAW_RATE * dt, K.YAW_RATE * dt); return wrap(B.node.rotation.y - want); };
const slewTool = (B, want, dt) => { const d = wrapPi(want - B.toolYaw); B.toolYaw += clamp(d, -K.TOOL_YAW_RATE * dt, K.TOOL_YAW_RATE * dt); return Math.abs(wrapPi(want - B.toolYaw)); };
const carryGoal = (B, P) => { const F = frameOf(B.node), c = B.cfg.carry, hang = (DROP[B.mounted] || .12) + (P.kind === 'rope' ? .47 : 2 * HALF[P.kind]); return F.toW(c.lat, B.cfg.carryBottom[P.kind] + hang, c.fwd); };

function stepBot(B, dt) {
  if (!bind(B)) return; const mr = MD.robotOf(J, B.rid); if (!mr) return;
  const P = B.pid ? V.pieces[B.pid] : null, T0 = GM.TOOLS[B.mounted] || null;
  /* a new job: the tool head for the piece, the ledger's 'approach' */
  if ((B.st === 'idle' || B.st === 'fold') && mr.state === 'to_pick' && mr.piece && V.pieces[mr.piece] && !mr.team) {
    const np = V.pieces[mr.piece], tool = GM.TOOL_FOR[np.kind];
    try { if (L.robots[B.rid].tool !== tool) { GM.mount(L, B.rid, tool, V.t); B.mounted = tool; B.open = openOf(tool); B.vac = 0; B.magOn = false; }
      B.gid = GM.begin(L, { robot: B.rid, piece: np.id, t: V.t }); B.pid = np.id; B.st = 'approach'; B.phase = 'approach'; B.phaseT = V.t; B.cause = L.log[L.log.length - 1].cause; B.refusal = null; B.goalFn = null; B.grips++; }
    catch (e) { if (!e.refused) throw e; B.refusal = e.message.slice(14); B.st = 'refused'; B.pid = np.id; }
    return kin(B, dt);
  }
  if (B.st === 'refused') {                                                               /* the ledger said no to the whole job: the crew's old carry takes it (counted as a teleport: the page test wants none) */
    const p0 = V.pieces[B.pid], cp = MD.pieceOf(J, B.pid); if (p0 && cp && cp.place.indexOf('hand:') === 0) { p0.mesh.position.set(mr.x + Math.sin(mr.yaw) * .42, gy(mr.x, mr.z) + .95, mr.z + Math.cos(mr.yaw) * .42); V.teleports++; }
    if (mr.state === 'idle' || mr.state === 'to_pick' && mr.piece !== B.pid) B.st = 'idle'; return kin(B, dt);
  }
  if (B.st === 'idle' || B.st === 'fold') { B.goalFn = null; kin(B, dt); if (B.st === 'fold' && B.folded) { B.st = 'idle'; B.phase = null; B.cause = 'idle'; } return; }
  const hold = () => { if (mr.state === 'pick' || mr.state === 'drop') mr.timer = Math.max(mr.timer, .6); };
  if (B.st === 'approach') {
    if (mr.state !== 'pick') { B.goalFn = null; return kin(B, dt); }
    hold(); const gp = gripPoint(B, P), yawErr = yawTo(B, mr, gp.p, dt), S0 = shoulderOf(B);
    kin(B, dt);
    if (ask(B, 'reach', { standDist: hyp(gp.p.x - S0.x, gp.p.z - S0.z), yawErr })) { B.st = 'hover'; B.gp = gp; if (gp.yaw === null) gp.yaw = B.toolYaw; B.hov = K.HOVER; }
    return;
  }
  if (B.st === 'hover' || B.st === 'descend' || B.st === 'close') {
    hold(); const gp = B.gp, tool = B.mounted; const al = slewTool(B, gp.yaw, dt);
    B.goalFn = () => _v3.set(gp.p.x, gp.p.y + DROP[tool] + B.hov, gp.p.z).clone();
    kin(B, dt);
    const tgt = B.goalFn();
    if (B.st === 'hover') { if (B.pad.distanceTo(tgt) < .02 && al < .03) B.st = 'descend'; return; }
    if (B.st === 'descend') { B.hov = Math.max(0, B.hov - K.DESCEND * dt); if (B.hov === 0 && B.contact.distanceTo(gp.p) < .008) { B.st = 'close'; B.closeT = V.t; } return; }
    /* close: the jaws travel until they meet the piece (the opening is compared with the piece's own measured width); cups pump down; the magnet switches on */
    const pl = L.grips[B.gid].plan, rate = (T0.open - pl.close) / T0.closeT;
    if (tool === 'grapple' || tool === 'pinch') B.open = Math.max(pl.close, B.open - rate * dt);
    if (tool === 'suction') B.vac = Math.min(1, B.vac + dt / T0.closeT * .9);
    if (tool === 'magnet') B.magOn = V.t - B.closeT >= .15;
    drawTool(B);
    const w = seatWitness(B, P, gp);
    if (ask(B, 'seat', w)) {
      P.held = B.rid; B.tools[tool].updateMatrixWorld(true); P.mesh.updateMatrixWorld(true); B.rel.copy(B.tools[tool].matrixWorld).invert().multiply(P.mesh.matrixWorld);
      B.ys = P.sup; B.y0 = B.pad.y; B.lift = 0; if (P.kind === 'rope') { B.ropeD = gp.d; B.ropeYaw = pieceYaw(P); B.arc = 0; }
      B.st = 'raise'; B.seatAt = { hand: B.contact.clone(), grip: gp.p.clone(), dist: w.handDist };
    }
    return;
  }
  if (B.st === 'raise') {
    hold(); const gp = B.gp, tool = B.mounted, cg = carryGoal(B, P);
    if (V.t - B.phaseT >= GM.C.SETTLE || B.phase !== 'seat') {
      if (P.kind === 'rope' && B.arc < PI / 2) B.arc = Math.min(PI / 2, B.arc + K.ROPE_W * dt); else B.lift = Math.min(B.lift + K.LIFT_RATE * dt, Math.max(.02, cg.y - B.y0));
    }
    B.goalFn = () => {
      if (P.kind === 'rope') { const R = .2, c = Math.cos(B.arc), s = Math.sin(B.arc); return new T.Vector3(gp.p.x + gp.d.x * 2 * R * (1 - c), B.y0 + 2 * R * s + B.lift, gp.p.z + gp.d.z * 2 * R * (1 - c)); }
      return new T.Vector3(gp.p.x, B.y0 + B.lift, gp.p.z); };
    kin(B, dt);
    const slip = slipOf(B, P), rise = P.kind === 'rope' ? B.ropeH : P.mesh.position.y - HALF[P.kind] - P.sup, clear = bottomOf(P) - groundUnder(P);
    if (B.phase === 'seat') { ask(B, 'lift', { slip, rise }); return; }
    if (B.phase === 'lift' && ask(B, 'carry', { slip, clear })) { B.st = 'carry'; mr.timer = 0; B.relYaw = wrap(B.toolYaw - B.node.rotation.y); B.liftClear = clear; }
    return;
  }
  if (B.st === 'carry') {
    if (B.cfg.carryYaw !== undefined && P.kind === 'planks') B.relYaw += clamp(wrapPi(B.cfg.carryYaw + PI / 2 - B.relYaw - wrapPi(0)), -K.TOOL_YAW_RATE * dt, K.TOOL_YAW_RATE * dt);
    B.toolYaw = B.node.rotation.y + B.relYaw; B.ys = -1e3;
    B.goalFn = () => carryGoal(B, P);
    if (mr.state === 'drop') { B.st = 'over'; B.dest = destOf(B, mr, P); B.hov = null; hold(); }
    return kin(B, dt);
  }
  if (B.st === 'over' || B.st === 'lowering') {
    hold(); const D = B.dest, tool = B.mounted;
    /* where the wrist must be for the piece to stand over its place: measured from where the piece hangs under it now */
    const off = () => P.kind === 'rope' ? { x: B.ropeD.x * .2 * (1 - 2 * Math.cos(B.ropeTh || 0)) * -1 - B.ropeD.x * 0, z: B.ropeD.z * .2 * (1 - 2 * Math.cos(B.ropeTh || 0)) * -1 } : { x: B.pad.x - P.mesh.position.x, z: B.pad.z - P.mesh.position.z };
    const o = off(), wx = D.x + o.x, wz = D.z + o.z;
    const yawErr = yawTo(B, mr, { x: wx, z: wz }, dt);
    if (B.st === 'over') {
      if (D.yaw !== null) { B.relYaw += clamp(wrapPi(D.yaw - B.toolYaw), -K.TOOL_YAW_RATE * dt, K.TOOL_YAW_RATE * dt); }
      B.toolYaw = B.node.rotation.y + B.relYaw;
      if (B.hov === null) B.hov = B.pad.y;
      const hang = B.pad.y - bottomOf(P), top = D.sup + hang + K.HOVER; B.hov = toward(B.hov, top, K.LIFT_RATE * dt);
      B.goalFn = () => new T.Vector3(wx, B.hov, wz); kin(B, dt);
      const horiz = hyp(B.pad.x - wx, B.pad.z - wz), yawOk = D.yaw === null || Math.abs(wrapPi(D.yaw - B.toolYaw)) < .03;
      if (Math.abs(yawErr) < .1 && yawOk && Math.abs(B.hov - top) < 1e-6 && horiz < .03 && ask(B, 'lower', { slip: slipOf(B, P), dest: D.key, horiz })) { B.st = 'lowering'; B.ys = D.sup; B.fix = { x: wx, z: wz, yaw: B.toolYaw }; }
      return;
    }
    B.toolYaw = B.fix.yaw; const gap = bottomOf(P) - D.sup, restGap = P.kind === 'rope' ? (B.ropeH || 0) : gap;
    if (restGap > .002) B.hov -= Math.min(restGap, K.LOWER_RATE * dt);
    B.goalFn = () => P.kind === 'rope' ? new T.Vector3(D.x - B.ropeD.x * .2 * (2 * Math.cos(B.ropeTh || 0) - 1) * 1, B.hov, D.z - B.ropeD.z * .2 * (2 * Math.cos(B.ropeTh || 0) - 1)) : new T.Vector3(B.fix.x, B.hov, B.fix.z);
    kin(B, dt);
    const g2 = P.kind === 'rope' ? (B.ropeH || 0) : bottomOf(P) - D.sup;
    if (g2 <= .004 && B.pad.distanceTo(B.goalFn()) < .01 && ask(B, 'release', { bottomGap: g2, slip: slipOf(B, P) })) { P.held = null; P.sup = D.sup; B.setAt = P.mesh.position.clone(); B.st = 'open'; B.up = 0; mr.timer = 0; }
    return;
  }
  if (B.st === 'open') {
    const tool = B.mounted, rate = (T0.open - L.grips[B.gid].plan.close) / T0.openT;
    if (tool === 'grapple' || tool === 'pinch') B.open = Math.min(T0.open, B.open + rate * dt);
    if (tool === 'suction') B.vac = Math.max(0, B.vac - dt / T0.openT * 1.2);
    if (tool === 'magnet') B.magOn = false;
    const isOpen = tool === 'grapple' || tool === 'pinch' ? B.open >= T0.open - 1e-6 : tool === 'suction' ? B.vac === 0 : !B.magOn;
    if (isOpen && V.t - B.phaseT >= T0.openT) B.up = Math.min(.2, B.up + K.LIFT_RATE * dt);
    const base = B.goalFn(), y0 = base.y; B.goalFn2 = B.goalFn2 || null; const gf = () => new T.Vector3(base.x, y0 + B.up, base.z); const keep = B.goalFn; B.goalFn = gf; kin(B, dt); B.goalFn = keep;
    const gpN = gripPoint(B, P);
    if (isOpen && ask(B, 'done', { open: true, handClear: B.contact.y - gpN.p.y, moved: P.mesh.position.distanceTo(B.setAt) })) { B.st = 'fold'; B.pid = null; B.gid = null; B.goalFn = null; }
    return;
  }
}

/* ---------------- the close-up camera and the caption ---------------- */
function camTick(B) {
  const C0 = A.C(), cam = C0.camera, node = B.node; if (!cam || !node) return;
  const c = V.cam, want = node.rotation.y + c.off; c.ang = c.ang === null ? want : c.ang + wrap(want - c.ang) * .04;
  const asp = cam.aspect || 1.5, tf = Math.tan((cam.fov || 30) * PI / 360), dist = Math.max(1.55 / .36 / (2 * tf), 3.1 / (2 * tf * asp)) * c.zoom;
  const look = _v1.set(node.position.x, node.position.y + .75, node.position.z).lerp(B.pad, .4).clone();
  c.look = c.look ? c.look.lerp(look, .25) : look.clone();
  const el = .2, px = c.look.x + Math.sin(c.ang) * Math.cos(el) * dist, pz = c.look.z + Math.cos(c.ang) * Math.cos(el) * dist; let py = c.look.y + Math.sin(el) * dist;
  py = Math.max(py, gy(px, pz) + .7, A.tide() + .6);
  cam.position.set(px, py, pz); cam.lookAt(c.look); cam.updateMatrixWorld(true);
  /* the page's own look-at point (it steers the focus band and the shadow frustum): where this view line meets sea level */
  const k = py / Math.max(.5, py - c.look.y), tx = px + (c.look.x - px) * Math.min(k, 6), tz = pz + (c.look.z - pz) * Math.min(k, 6); C0.cam.tx = tx; C0.cam.tz = tz;
  V.frames++;
}
function follow(rid) { const c = V.cam; if (!V.bots[rid]) return false; if (!c.on) c.saved = Object.assign({}, A.C().cam); c.on = true; c.follow = rid; c.ang = null; c.look = null; uiTick(); return true; }
function island() { const c = V.cam; if (!c.on) return; c.on = false; if (c.saved) { try { A.li().setView(c.saved); } catch (e) { ERR('view', e); } } uiTick(); }
function buildUi() {
  const cap = document.createElement('div'); cap.id = 'grip-cap'; cap.setAttribute('aria-live', 'polite');
  cap.style.cssText = 'position:fixed;left:50%;bottom:calc(12px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:41;background:rgba(32,28,22,.82);color:#f3ead4;font:600 15px/1.35 system-ui,sans-serif;padding:8px 14px;border-radius:12px;border:1px solid rgba(255,235,190,.35);pointer-events:none;text-align:center;max-width:min(92vw,720px);box-sizing:border-box';
  const btn = document.createElement('button'); btn.id = 'grip-island'; btn.type = 'button'; btn.textContent = 'Island view';
  btn.style.cssText = 'position:fixed;right:calc(12px + env(safe-area-inset-right,0px));top:calc(64px + env(safe-area-inset-top,0px));z-index:42;min-height:44px;min-width:44px;padding:8px 14px;border-radius:12px;border:1px solid rgba(255,235,190,.5);background:rgba(32,28,22,.86);color:#f3ead4;font:600 15px system-ui,sans-serif;cursor:pointer';
  btn.addEventListener('click', e => { e.stopPropagation(); island(); });
  const host = (A.root && A.root()) || document.body; host.appendChild(cap); host.appendChild(btn); V.ui = { cap, btn };
  /* tap a robot to follow it: a short tap that did not drag, nearest crew robot on the screen */
  let down = null;
  window.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; }, true);
  window.addEventListener('pointerup', e => { if (!down) return; const d = hyp(e.clientX - down.x, e.clientY - down.y), dt = performance.now() - down.t; down = null; if (d > 8 || dt > 500 || (e.target && e.target.closest && e.target.closest('button,a,input,.gd-card'))) return; const hit = pickRobot(e.clientX, e.clientY); if (hit) follow(hit); }, true);
}
function screenOf(p) { const cam = A.C().camera, v = p.clone().project(cam); if (v.z > 1 || v.z < -1) return null; return { x: (v.x * .5 + .5) * innerWidth, y: (-v.y * .5 + .5) * innerHeight }; }
function pickRobot(x, y) { let best = null, bd = 1e9; for (const rid in V.bots) { const B = V.bots[rid]; if (!B.node) continue; const s = screenOf(new T.Vector3(B.node.position.x, B.node.position.y + .7, B.node.position.z)), s2 = screenOf(new T.Vector3(B.node.position.x, B.node.position.y + 1.6, B.node.position.z)); if (!s || !s2) continue; const rad = Math.max(36, Math.abs(s2.y - s.y) * 1.2), d = hyp(s.x - x, s.y - y); if (d < rad && d < bd) { bd = d; best = rid; } } return best; }
const PHASE_SAY = { approach: 'APPROACH', reach: 'REACH', seat: 'GRIP CLOSED', lift: 'LIFT', carry: 'CARRY', lower: 'LOWER', release: 'RELEASE', done: 'DONE' };
function captionOf(rid) {
  const B = V.bots[rid]; if (!B) return ''; const mr = MD.robotOf(J, rid), who = B.kind + ' ' + rid + (B.mounted ? ', ' + B.mounted : '');
  if (mr && mr.team) { const p = mr.piece; return who + ' - TEAM CARRY: ' + (V.beams[p] ? V.beams[p].slice(14).replace(/^[a-z0-9]+ /, 'the beam ') : 'two robots carry the long beam') ; }
  if (!B.phase) return who + ' - ' + (mr ? mr.why || 'ready' : 'ready');
  return who + ' - ' + PHASE_SAY[B.phase] + ': ' + B.cause + (B.refusal ? '  (next step waits: ' + B.refusal + ')' : '');
}
function uiTick() {
  if (!V.ui.cap) return; const c = V.cam, rid = c.follow || Object.keys(V.bots)[0];
  const t = (c.on ? '' : 'Tap a robot for a close-up.  ') + captionOf(rid); if (V.ui.cap.textContent !== t) V.ui.cap.textContent = t;
  V.ui.btn.style.display = c.on ? '' : 'none';
}

/* ---------------- hooks called by crew.js ---------------- */
function begin(o) {
  A = o.A; T = o.T; J = o.J; CS = o.S; MD = o.MD; L = GM.create();
  _v1 = new T.Vector3(); _v2 = new T.Vector3(); _v3 = new T.Vector3(); _q1 = new T.Quaternion(); _q2 = new T.Quaternion(); _m1 = new T.Matrix4(); _m2 = new T.Matrix4(); UP = new T.Vector3(0, 1, 0);
  V.grp = new T.Group(); V.grp.name = 'grip'; A.groot().add(V.grp);
  buildPieces(); for (const m of CS.map) V.bots[m.id] = newBot(m);
  buildUi(); V.started = true;
  if (V.cam.on) { const want = 'r' + (Q0.get('gripbot') || ''), first = V.bots[want] ? want : CS.map[0].id; V.cam.on = false; follow(first); }
}
function tick(dt) {
  if (!V.started) return; V.t += dt;
  for (const rid in V.bots) { try { stepBot(V.bots[rid], dt); } catch (e) { ERR('step ' + rid, e); } }
  if ((V.n = (V.n || 0) + 1) % 30 === 0) { try { GM.audit(L); } catch (e) { ERR('audit', e); } }
  uiTick();
}
/* does the ledger agree with the crew model about where every piece is? (the two short windows in which the hand already has it and the crew model has not yet said so are allowed) */
function consistent() {
  const bad = [];
  for (const cp of J.pieces) { if (cp.long) continue; const lp = L.pieces[cp.id]; if (!lp) { bad.push(cp.id + ' unknown'); continue; } const pl = cp.place;
    if (lp.place.indexOf('tool:') === 0) { const rid = lp.place.slice(5), mr = MD.robotOf(J, rid); if (!(mr && mr.piece === cp.id && (pl === 'hand:' + rid || mr.state === 'pick' || mr.state === 'drop'))) bad.push(cp.id + ' ledger ' + lp.place + ' crew ' + pl); }
    else { const want = pl === 'shore' ? 'rest:shore' : 'rest:' + pl; if (lp.place !== want && !(pl.indexOf('hand:') === 0 && MD.robotOf(J, pl.slice(5)).state === 'drop')) bad.push(cp.id + ' ledger ' + lp.place + ' crew ' + pl); } }
  const c = GM.counts(L), n = J.pieces.filter(p => !p.long).length; if (c.total !== n) bad.push('ledger has ' + c.total + ' pieces, crew has ' + n + ' short ones');
  return bad;
}
const v3 = v => v ? [+v.x.toFixed(4), +v.y.toFixed(4), +v.z.toFixed(4)] : null;
const api = {
  on: true, begin, tick, draws: p => !!(V.started && p && !p.long), drives: rid => { const B = V.bots[rid]; if (!B) return false; const mr = MD.robotOf(J, rid); return !(mr && mr.team); },
  follow, island, consistent, ledger: () => L, errs: () => V.errs.slice(), teleports: () => V.teleports, beams: () => Object.assign({}, V.beams),
  state: () => { const o = {}; for (const rid in V.bots) { const B = V.bots[rid], P = B.pid && V.pieces[B.pid]; o[rid] = { kind: B.kind, arm: B.cfg.arm, st: B.st, phase: B.phase, cause: B.cause, refusal: B.refusal, tool: B.mounted, pid: B.pid, grips: B.grips, open: B.open, vac: B.vac, mag: B.magOn, pad: v3(B.pad), contact: v3(B.contact), ikErr: B.ikErr, piece: P ? v3(P.mesh.position) : null, held: !!(P && P.held === B.rid), grip: P ? v3(gripPoint(B, P).p) : null, node: B.node ? v3(B.node.position) : null, seatAt: B.seatAt ? { dist: B.seatAt.dist } : null, liftClear: B.liftClear }; } return o; },
  pieces: () => { const o = {}; for (const id in V.pieces) { const P = V.pieces[id]; o[id] = { kind: P.kind, pos: v3(P.mesh.position), held: P.held, bottom: +bottomOf(P).toFixed(4), sup: +P.sup.toFixed(4), place: L.pieces[id].place }; } return o; },
  cam: () => { const c = V.cam, B = V.bots[c.follow]; if (!c.on || !B || !B.node) return { on: c.on, follow: c.follow }; const a = screenOf(new T.Vector3(B.node.position.x, B.node.position.y, B.node.position.z)), b = screenOf(new T.Vector3(B.node.position.x, B.node.position.y + 1.4, B.node.position.z)), h = screenOf(B.pad), P = B.pid && V.pieces[B.pid], pp = P ? screenOf(P.mesh.position) : null; return { on: true, follow: c.follow, frames: V.frames, w: innerWidth, h: innerHeight, feet: a, top: b, hand: h, piece: pp, caption: V.ui.cap ? V.ui.cap.textContent : '', btn: V.ui.btn ? V.ui.btn.style.display !== 'none' : false }; },
  caption: () => V.ui.cap ? V.ui.cap.textContent : '', tris: () => { const o = { pieces: 0, tools: 0, booms: 0 }; for (const id in V.pieces) o.pieces += trisOf(V.pieces[id].mesh); for (const rid in V.bots) { const B = V.bots[rid]; for (const k in B.tools) o.tools += trisOf(B.tools[k]); if (B.boom) o.booms += trisOf(B.boom); } return o; },
  toolTris: () => { const o = {}; const B = V.bots[Object.keys(V.bots)[0]]; for (const k in B.tools) o[k] = trisOf(B.tools[k]); return o; }, K, CFG
};
root.LI_GRIP_VIEW = api; root.__grip = api;
})(typeof window !== 'undefined' ? window : globalThis);
