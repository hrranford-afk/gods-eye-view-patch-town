/* THE ROLLER'S TELESCOPIC HEAD, page layer. Owner, 5 December (GIFT_MASTER_PLAN.md, "Owner decisions, 5 December, 10:00", item 2).
   VERSION 1, kept behind a switch: loaded only with &headv=1 on a gift page with &level=1, &cart=demo, &head=1 or &head=demo. Without &headv=1 the page loads mounts.js instead (every robot keeps its own head; parts are fitted by flag). With none of those this file is never fetched.
   The motion lives in the pure model head/head_model.js (springs, limits, the acts). This file is the page half:
     1  NECK    three sliding tubes stand on the roller's own periscope; the rig's own `head` node (with its lamp) is lifted on top of them, turned and tilted, and given one big lens on its
                front face, so the way it looks can be read. One head for every page that draws the roller (the plain game, the cart demo, the head demo): it hangs on the robot's node.
                A few low-poly parts, no textures; the lens glows with the robot's own lamp material. The same on every tier.
     2  SENSE   each behaviour is tied to something the game already does (nothing here changes the game: it only reads):
                a  before a grip      the grip layer's own 'approach' (grip_view.js: the robot walks to the piece and shuffles to its stand) : the head rises, swings to the piece and peers down
                                      at it, and stays on it while the boom unfolds and the tool goes down. In the cart demo: the shell opening, then the boom's hand.
                b  setting off        the robot starts to move after standing: neck up, left, right. It is played over the first metres of the drive (nothing waits for it).
                c  a tap              a tap on the ground: the head swings to that point. A tap on the robot itself: it looks at the player.
                d  the battery        the camp's own charge number: under the low mark the neck sinks and the head hangs; back over half it pops up.
                e  a refused grip     the grip layer's refusal and failed-try counters (the ledger said no), the cart ledger's refusal: a tilt and a second look.
                f  idle               nothing of the above: a slow glance now and then.
     3  DEMO    &head=demo: the roller is stood in the open by its bay, the camera stands close at any shape of screen, and the six behaviours are played in turn with a line of words each.
                The demo plays the head only (no crew, no boom); the real timing is in the plain game and in &cart=demo.
   HONEST: the head is not checked against the scenery. It keeps clear of its own boom by a floor on the neck while the boom is out (a rule of thumb, not a collision test). */
(function (root) {
'use strict';
root.LI_HEAD = { on: false };
if (typeof window === 'undefined' || typeof document === 'undefined') return;
const PI = Math.PI, hyp = Math.hypot, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const Q0 = new URLSearchParams(location.search), HQ = Q0.get('head');
if (Q0.get('game') !== 'gift' || HQ === '0') return;
const DEMO = HQ === 'demo', RATE = clamp(Number(Q0.get('headrate') || 1), .25, 8);   /* headrate: the same small steps more often (a capture aid for a slow machine) */
if (!(DEMO || HQ === '1' || Q0.get('level') === '1' || Q0.get('cart') === 'demo')) return;
const MD = root.LI_HEAD_MODEL; if (!MD) return;
const CART_RATE = Q0.get('cart') === 'demo' ? Math.max(1, Math.round(clamp(Number(Q0.get('cartrate') || 1), .25, 8))) : 1;   /* the cart demo's own capture aid runs its steps several times a frame: the head keeps time with it */
/* sizes in the robot's own local units (the node carries the scale) */
const K = { TRAVEL: 1.1, HEAD_S: 1.5, R: [.066, .052, .04], COLLAR: .016, LAP: .07, SEAT: .035, FLOOR: .45, NEAR: 4.5, TAP_HOLD: 2.6 };
const PAL = { cream: 0xd8cfae, blue: 0x5f7f8f, yellow: 0xd9a520, iron: 0x33373a, glass: 0x14181c, white: 0xf3efe2 };
let T = null;
const V = { ready: false, errs: [], t: 0, ri: -1, node: null, hd: null, own: null, P0: null, q0: null, s0: null, neck: null, tubes: [], lens: null, mat: null, cam3: null, k: 1, still: 9, px: 0, pz: 0, key: '', ref: -1, halted: null, wasGoal: false, taps: 0, cap: '', frames: 0 };
const M = MD.create({ seed: 11 }), B = { x: 0, y: 0, z: 0, yaw: 0, base: 1, travel: 1 };
const ERR = (tag, e) => { if (V.errs.length < 30) V.errs.push(tag + ' ' + (e && e.message || e)); };
const H = (x, z) => Math.max(root.__li.H(x, z), -.3);
let _v1, _v2, _e, _q;

/* ---------------- the parts ---------------- */
/* several simple shapes as one mesh, coloured per shape (no textures) */
function merged(parts, name, mat) {
  const pos = [], nor = [], col = [], c = new T.Color();
  for (const [g0, hex, m] of parts) { const g = g0.index ? g0.toNonIndexed() : g0; if (m) g.applyMatrix4(m); const p = g.attributes.position.array, n = g.attributes.normal.array; c.setHex(hex); for (let i = 0; i < p.length; i += 3) { pos.push(p[i], p[i + 1], p[i + 2]); nor.push(n[i], n[i + 1], n[i + 2]); col.push(c.r, c.g, c.b); } g.dispose(); if (g !== g0) g0.dispose(); }
  const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); G.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); G.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  const me = new T.Mesh(G, mat || V.mat); me.name = name; return me;
}
const at = (x, y, z, rx) => { const m = new T.Matrix4(); if (rx) m.makeRotationX(rx); m.setPosition(x, y, z); return m; };
function build(node) {
  if (!V.mat) V.mat = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .8, metalness: .08 });
  if (V.neck) { V.neck.traverse(o => { if (o.geometry) o.geometry.dispose(); }); if (V.neck.parent) V.neck.parent.remove(V.neck); } if (V.lens) { V.lens.traverse(o => { if (o.geometry) o.geometry.dispose(); }); if (V.lens.parent) V.lens.parent.remove(V.lens); } if (V.own && V.own.parent) V.own.parent.remove(V.own);
  let hd = node.getObjectByName('head'); V.own = null;
  if (!hd) { hd = V.own = new T.Group(); hd.name = 'roller_head_own'; hd.position.set(0, .885, .01); hd.add(merged([[new T.BoxGeometry(.19, .12, .2), PAL.blue, at(0, 0, .075)]], 'roller_head_box')); node.add(hd); }   /* a robot drawn from simple shapes has no head of its own: a plain box */
  V.hd = hd; if (!hd.userData.headRest) hd.userData.headRest = { p: hd.position.clone(), q: hd.quaternion.clone(), s: hd.scale.clone() }; const R0 = hd.userData.headRest; V.P0 = R0.p; V.q0 = R0.q; V.s0 = R0.s;
  /* the neck: three tubes, the widest lowest; each has a dark collar at its top (the telescope's rings) and carries a third of the travel */
  const neck = V.neck = new T.Group(); neck.name = 'roller_neck'; neck.position.set(V.P0.x, 0, V.P0.z); V.tubes = [];
  const len = K.TRAVEL / 3 + K.LAP, cols = [PAL.cream, PAL.yellow, PAL.cream];
  for (let i = 0; i < 3; i++) { const r = K.R[i]; const m = merged([[new T.CylinderGeometry(r, r, len, 8, 1, true), cols[i], at(0, -len / 2, 0)], [new T.CylinderGeometry(r + K.COLLAR, r + K.COLLAR, .05, 8, 1, false), PAL.iron, at(0, -.025, 0)]], 'roller_neck_tube' + i); neck.add(m); V.tubes.push(m); }
  neck.add(merged([[new T.CylinderGeometry(K.R[0] + .03, K.R[0] + .04, .07, 8, 1, false), PAL.blue, at(0, V.P0.y - .06 - .035, 0)]], 'roller_neck_foot'));
  node.add(neck);
  /* the face: a pale ring, a dark glass, and a pupil that glows with the robot's own lamp (green at work, amber searching, dim when low). It rides on the head node. */
  const lens = V.lens = new T.Group(); lens.name = 'roller_lens'; const z = V.own ? .18 : .185;
  lens.add(merged([[new T.CylinderGeometry(.074, .074, .03, 10, 1, false), PAL.white, at(0, 0, z, PI / 2)], [new T.CylinderGeometry(.056, .056, .034, 10, 1, false), PAL.glass, at(0, 0, z + .006, PI / 2)], [new T.BoxGeometry(.2, .018, .12), PAL.cream, at(0, .07, .09)]], 'roller_lens_ring'));
  let lampMat = null; const dome = node.getObjectByName('lamp_dome'); if (dome && dome.material && dome.material.emissive) lampMat = dome.material;
  const pupil = new T.Mesh(new T.CylinderGeometry(.03, .03, .012, 8, 1, false).applyMatrix4(at(0, 0, z + .026, PI / 2)), lampMat || new T.MeshBasicMaterial({ color: 0xffc040 })); pupil.name = 'roller_lens_pupil'; lens.add(pupil);
  hd.add(lens); V.node = node;
}
function pose() {
  const hd = V.hd, E = M.height * K.TRAVEL, y0 = V.P0.y - .06;
  for (let i = 0; i < 3; i++) V.tubes[i].position.y = y0 + E * (i + 1) / 3 + i * .014;
  hd.position.set(V.P0.x, V.P0.y + E + K.SEAT, V.P0.z);
  _e.set(-M.pitch, M.yaw, M.roll, 'YXZ'); hd.quaternion.setFromEuler(_e).multiply(V.q0); hd.scale.copy(V.s0).multiplyScalar(K.HEAD_S);
}

/* ---------------- what the game is doing (read only) ---------------- */
const WORK = { unfold: 1, hover: 1, descend: 1, close: 1, giveup: 1, raise: 1 }, SET = { over: 1, lowering: 1, open: 1 };
const free = () => M.mood === 'rest' || M.mood === 'idle' || M.mood === 'droop';
function sense(dt, sim) {
  const sr = sim.robots[V.ri]; if (!sr) return;
  MD.setCharge(M, typeof sr.charge === 'number' ? sr.charge : 1);                                         /* d */
  { let room = sr.state !== 'bay'; const bays = sim.YP && sim.YP.bays ? sim.YP.bays : []; for (const b of bays) if (hyp(b.x - B.x, b.z - B.z) < 3.0) room = false; MD.setRoom(M, room); }   /* parked in its bay or under the canopy: the pole stays right down */
  const sp = hyp(B.x - V.px, B.z - V.pz) / dt; V.px = B.x; V.pz = B.z; const moving = sp > .06 && sp < 20;
  let want = null, key = '', floor = 0, busy = false;
  const cart = root.__cart && root.__cart.ready && root.__cart.ready() ? root.__cart : null;
  if (cart) {                                                                                               /* the cart demo: its own boom and ledger */
    const r = cart.roller(); if (r) { const out = r.fold < .98; floor = out ? K.FLOOR : 0; busy = out || r.cov > 0;
      if (out && r.hand) { want = _v2.set(r.hand[0], r.hand[1] - .1, r.hand[2]); key = 'hand'; } else if (r.cov > 0 && r.cov < 1 && r.fold >= .98) { const tb = cart.timber(); if (tb) { want = _v2.set(tb.x, tb.y, tb.z); key = 'timber'; } }
      const hl = cart.halted(); if (hl && hl !== V.halted) MD.refused(M, want); V.halted = hl;                /* e */
      if (r.goal && !V.wasGoal && !busy && !M.low) MD.scan(M); V.wasGoal = !!r.goal; }                          /* b */
  } else {
    const G = root.__grip && root.__grip.peek ? root.__grip.peek('r' + V.ri) : null;
    if (G) {
      const st = G.st, P = G.P; busy = st !== 'idle' && st !== 'approach' && !(st === 'fold' && G.folded);   /* on the walk to a piece the boom is still away: it may look left and right as it sets off */
      if (G.cfg && G.cfg.arm === 'boom' && busy && st !== 'refused') floor = K.FLOOR;
      if (P && P.mesh) { const pp = P.mesh.position;
        if (st === 'approach') { if (hyp(pp.x - B.x, pp.z - B.z) < K.NEAR * V.k) { want = pp; key = 'p' + G.grips; } }   /* a: the look is over before the boom is granted its unfold */
        else if (WORK[st]) { want = pp; key = 'p' + G.grips; }
        else if (SET[st] && G.dest) { want = _v2.set(G.dest.x, G.dest.sup, G.dest.z); key = 'd' + G.grips; } }
      const ref = (G.refusals | 0) + (G.retries | 0) + (st === 'refused' ? 1 : 0); if (V.ref >= 0 && ref > V.ref) MD.refused(M, want); V.ref = ref;   /* e */
    }
    if (moving) { if (V.still > .8 && !busy && !want && !M.low && M.mood !== 'tap') MD.scan(M); V.still = 0; } else V.still += dt;   /* b */
  }
  MD.setFloor(M, floor);
  if (want) { if (M.mood === 'peer' && V.key === key) MD.track(M, want); else if (free() || M.mood === 'scan' || (M.mood === 'peer' && V.key !== key)) { MD.peer(M, want); V.key = key; } }
  else if (M.mood === 'peer') { MD.rest(M); V.key = ''; }
}

/* ---------------- a tap (c) ---------------- */
function groundAt(cx, cy) {
  const c = V.cam3; if (!c) return null; const el = document.querySelector('canvas'), r = el ? el.getBoundingClientRect() : { left: 0, top: 0, width: innerWidth, height: innerHeight };
  c.updateMatrixWorld(true); const o = c.position, d = _v1.set((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1, .5).unproject(c).sub(o).normalize(); let t0 = 0;
  for (let t = 1; t < 600; t += .5) { if (o.y + d.y * t <= H(o.x + d.x * t, o.z + d.z * t)) { let a = t0, b = t; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (o.y + d.y * m <= H(o.x + d.x * m, o.z + d.z * m)) b = m; else a = m; } return { x: o.x + d.x * b, y: o.y + d.y * b, z: o.z + d.z * b }; } t0 = t; }
  return null;
}
function tapped(cx, cy) {
  if (!V.ready) return; const p = groundAt(cx, cy); if (!p) return; V.taps++;
  const onMe = hyp(p.x - B.x, p.z - B.z) < 1.0 * V.k, tg = onMe && V.cam3 ? V.cam3.position : p;   /* a tap on the robot: it looks at you */
  V.lastTap = { x: +p.x.toFixed(2), z: +p.z.toFixed(2), onMe }; MD.lookAt(M, tg, { mood: 'tap', hold: K.TAP_HOLD, h: onMe ? .75 : .6 }); if (DEMO) D.hold = Math.max(D.hold, K.TAP_HOLD + .5);
}
function wire() {
  let down = null, n = 0;
  addEventListener('pointerdown', e => { if (!(e.target && e.target.tagName === 'CANVAS')) return; n++; down = n > 1 ? null : { x: e.clientX, y: e.clientY, t: e.timeStamp }; }, true);
  const up = e => { if (!(e.target && e.target.tagName === 'CANVAS') && !n) return; n = Math.max(0, n - 1); const d = down; down = null; if (e.type === 'pointerup' && d && !n && hyp(e.clientX - d.x, e.clientY - d.y) < 10 && e.timeStamp - d.t < 700) { try { tapped(e.clientX, e.clientY); } catch (x) { ERR('tap', x); } } };
  addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true);
}

/* ---------------- the demo (&head=demo) ---------------- */
const D = { i: -1, t: 0, hold: 0, site: null, props: null, cam: null, steps: null, loops: 0 };
if (DEMO) { try { const st = document.createElement('style'); st.textContent = '#gd > *:not(#gd-right):not(#gd-fade):not(#gd-menu):not(#gs-panel),#gd-right > *:not(#gd-menu-btn):not(#gs-chip),#gd-hint,#gd-strip,#gd-phys,#gd-left,#gd-toast,#gd-compass,#gd-ledgerline,#gd-ledger-btn,#gd-notes-btn,#bd,#bd-main,#mn-goal,#mn-say,#crew-hud,.gd-stopchip{display:none !important}'; document.documentElement.appendChild(st); } catch (e) { /* no page */ } }
function setCap(t) { if (t === V.cap) return; V.cap = t; if (!D.el) { const e = D.el = document.createElement('div'); e.id = 'head-cap'; e.style.cssText = 'position:fixed;left:14px;top:14px;z-index:9;max-width:min(640px,calc(100vw - 190px));padding:9px 16px;border-radius:12px;background:rgba(244,238,222,.94);color:#2b2620;font:700 16px/1.3 Georgia,serif;text-align:left;pointer-events:none;box-shadow:0 2px 8px rgba(0,0,0,.25)'; document.body.appendChild(e); } D.el.textContent = t; }
function demoSite(sim, scene) {
  /* open, dry, gentle ground near the bay with nothing tall within 5 m, nor between the robot and where the camera will stand (the cart demo's way of finding room) */
  const s = sim.robots[V.ri], bay = sim.YP && sim.YP.bays ? sim.YP.bays[s.bay] : null, bx = bay ? bay.x : s.x, bz = bay ? bay.z : s.z, obs = [], v = new T.Vector3(), m4 = new T.Matrix4(), sc = new T.Vector3(), q = new T.Quaternion(), bb = new T.Box3(); let best = null;
  try { scene.updateMatrixWorld(true); scene.traverse(o => { if (!o.isMesh || !o.geometry || !o.visible) return; const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox(); const hb = g.boundingBox.max.y - g.boundingBox.min.y, rb = Math.max(g.boundingBox.max.x - g.boundingBox.min.x, g.boundingBox.max.z - g.boundingBox.min.z) / 2;
    if (o.isInstancedMesh) { for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m4); m4.premultiply(o.matrixWorld); m4.decompose(v, q, sc); if (hb * sc.y > .7 && rb * sc.x < 9) obs.push({ x: v.x, z: v.z, r: Math.min(2, rb * sc.x * .6) }); } }
    else { bb.copy(g.boundingBox).applyMatrix4(o.matrixWorld); const h = bb.max.y - bb.min.y, r = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z) / 2; if (h > .7 && r < 9 && bb.min.y > -2) obs.push({ x: (bb.min.x + bb.max.x) / 2, z: (bb.min.z + bb.max.z) / 2, r: Math.min(4, r) }); } }); } catch (e) { ERR('site', e); }
  for (let X = bx - 30; X <= bx + 30; X += 1.5) for (let Z = bz - 30; Z <= bz + 30; Z += 1.5) { let lo = 1e9, hi = -1e9; for (let i = 0; i < 9; i++) { const h = root.__li.H(X + (i % 3 - 1) * 3, Z + ((i / 3 | 0) - 1) * 3); lo = Math.min(lo, h); hi = Math.max(hi, h); } if (lo < 1.3) continue;
    for (let a = 0; a < 8; a++) { const yaw = a * PI / 4, ca = yaw + .62, cx = Math.sin(ca), cz = Math.cos(ca); let ok = true;
      for (const o of obs) { const dx = o.x - X, dz = o.z - Z, d = hyp(dx, dz); if (d < 5 + o.r) { ok = false; break; } const tt = clamp(dx * cx + dz * cz, 0, 16), dd = hyp(dx - cx * tt, dz - cz * tt); if (dd < 2 + o.r) { ok = false; break; } }
      if (!ok || root.__li.H(X + cx * 12, Z + cz * 12) < .2) continue; const score = (hi - lo) * 3 + hyp(X - bx, Z - bz) * .05; if (!best || score < best.sc) best = { x: X, z: Z, yaw, sc: score }; } }
  return best || { x: bx, z: bz, yaw: 0, sc: -1 };
}
function demoSeat(node, sim, scene) {
  if (!D.site) D.site = demoSite(sim, scene); const S0 = D.site, sr = sim.robots[V.ri]; sr.x = S0.x; sr.z = S0.z; sr.yaw = S0.yaw;
  if (D.gOff === undefined) { const w = _v1.setFromMatrixPosition(node.matrixWorld); D.gOff = clamp(w.y - H(w.x, w.z), -.1, .4); }
  const p = _v1.set(S0.x, H(S0.x, S0.z) + D.gOff, S0.z); if (node.parent) { node.parent.updateMatrixWorld(true); node.parent.worldToLocal(p); }
  node.rotation.order = 'YXZ'; node.position.copy(p); node.rotation.set(0, S0.yaw, 0); node.visible = true;
}
const rel = (lat, fwd, up) => { const s = Math.sin(B.yaw), c = Math.cos(B.yaw), x = B.x + lat * c + fwd * s, z = B.z - lat * s + fwd * c; return { x, y: H(x, z) + (up || 0), z }; };
function demoProps(scene) {
  const g = D.props = new T.Group(); g.name = 'head_demo_props';
  const plank = D.plank = merged([[new T.BoxGeometry(1.4, .07, .2), 0x9a7b55, null]], 'head_demo_plank'); g.add(plank);
  const ring = D.ring = new T.Mesh(new T.RingGeometry(.28, .4, 20).applyMatrix4(new T.Matrix4().makeRotationX(-PI / 2)), new T.MeshBasicMaterial({ color: 0xfff2c0, transparent: true, opacity: .9, depthWrite: false })); ring.name = 'head_demo_tap'; ring.visible = false; g.add(ring);
  scene.add(g);
}
function demoScript(dt, scene) {
  if (!D.props) demoProps(scene); { let o = D.props; while (o.parent) o = o.parent; if (o !== scene) scene.add(D.props); }
  const piece = rel(1.55, .6, .06); D.plank.position.set(piece.x, piece.y, piece.z); D.plank.rotation.y = B.yaw + .5;
  if (!D.steps) { const tap = (lat, fwd) => () => { const p = rel(lat, fwd, .03); D.ring.position.set(p.x, p.y + .04, p.z); D.ring.visible = true; MD.lookAt(M, p, { mood: 'tap', hold: 2.6, h: .6 }); };
    D.steps = [
      ['a  Before a grip: up, round to the piece, a good look down. Then the boom goes in', 5.5, () => MD.peer(M, piece)],
      ['b  Before setting off: neck up, a look left, a look right', 4, () => MD.scan(M)],
      ['c  A tap on the ground: the head swings to the tap', 3.4, tap(-1.7, 1.3)],
      ['c  And to the next tap, behind it', 3.6, tap(1.3, -2.2)],
      ['d  Low battery: the neck sinks and the head hangs', 5.5, () => { D.ring.visible = false; MD.setCharge(M, .1); }],
      ['d  Charged: it pops up', 3.2, () => MD.setCharge(M, .9)],
      ['e  A grip is refused: a tilt, then a second look', 1.6, () => MD.peer(M, piece)], ['e  A grip is refused: a tilt, then a second look', 4.2, () => MD.refused(M, piece)],
      ['f  Nothing to do: a slow look round now and then', 7, () => { MD.rest(M); M.idleAt = M.t + .8; }], ['f  Nothing to do: a slow look round now and then', 5, () => { M.idleAt = Math.min(M.idleAt, M.t + .5); }]
    ]; }
  if (D.hold > 0) { D.hold -= dt; return; }
  D.t -= dt; if (D.t <= 0) { D.i = (D.i + 1) % D.steps.length; if (D.i === 0) D.loops++; const s = D.steps[D.i]; D.t = s[1]; setCap(s[0]); s[2](); }
}
/* The demo owns the camera (as the cart demo does): close on the roller from its front quarter, the whole reach of the neck and both looking sides inside the view at any shape of screen. */
function demoCamera(dt, camera3, cam) {
  if (!camera3) return; const asp = camera3.aspect || innerWidth / Math.max(1, innerHeight), tv = Math.tan((camera3.fov || 30) * PI / 360), k = V.k, tall = (K.TRAVEL + 1.15) * k, wide = 2.5 * k;
  const d = Math.max(.92 * tall / (.7 * 2 * tv), .8 * wide / (.8 * 2 * tv * asp)), el = .3, base = B.yaw + .62, hd = d * Math.cos(el), hrel = d * Math.sin(el), cy = B.y + tall * .52;
  const ex = B.x + Math.sin(base) * hd, ez = B.z + Math.cos(base) * hd; camera3.position.set(ex, Math.max(cy + hrel, H(ex, ez) + 1), ez); camera3.lookAt(B.x, cy, B.z); camera3.updateMatrixWorld(true);
  if (cam) { const yT = 'ty' in cam ? (cam.ty = cy) : 0, f = (cy - yT) / hrel, hor = hd * (1 + f), py = cy + hrel; cam.theta = base; cam.tx = B.x - Math.sin(base) * hd * f; cam.tz = B.z - Math.cos(base) * hd * f; cam.dist = hyp(hor, py); cam.phi = Math.atan2(py, hor); }
}

/* ---------------- the frame (after the camp has placed the robots and the cart demo its roller) ---------------- */
function frame(dt, scene, camera3, cam) {
  try {
    if (!root.__li || !root.__li.ready || !root.__li.campstart || !root.THREE) return; const rt = root.__li.campstart.rt(); if (!rt) return; const sim = rt.sim(); if (!sim) return;
    if (!T) { T = root.THREE; _v1 = new T.Vector3(); _v2 = new T.Vector3(); _e = new T.Euler(); _q = new T.Quaternion(); wire(); }
    if (V.ri < 0) { V.ri = sim.robots.findIndex(r => r.kind === 'roller'); if (V.ri < 0) return; }
    const node = rt.node(V.ri); if (!node) return; if (node !== V.node || !V.neck || V.neck.parent !== node) build(node);
    V.cam3 = camera3; if (DEMO) demoSeat(node, sim, scene);
    node.updateMatrixWorld(true); const e = node.matrixWorld.elements; V.k = hyp(e[0], e[1], e[2]); B.x = e[12]; B.y = e[13]; B.z = e[14]; B.yaw = node.rotation.y; B.base = V.P0.y * V.k; B.travel = K.TRAVEL * V.k;
    if (!V.ready) { V.ready = true; V.px = B.x; V.pz = B.z; }
    if (dt > 0) { V.frames++; for (let n = DEMO ? Math.max(1, Math.round(RATE)) : CART_RATE; n > 0; n--) { const d = DEMO && RATE < 1 ? dt * RATE : dt; V.t += d; if (DEMO) demoScript(d, scene); else sense(d, sim); MD.step(M, d, B); } }
    pose(); if (DEMO) demoCamera(dt, camera3, cam);
  } catch (e) { ERR('frame', e); }
}
const trisOf = o => { let n = 0; o.traverse(m => { if (m.isMesh && m.geometry) { const g = m.geometry; n += (g.index ? g.index.count : g.attributes.position.count) / 3; } }); return n; };
root.LI_HEAD = { on: true, frame };
root.__head = {
  ready: () => V.ready, demo: DEMO, errs: () => V.errs.slice(), model: () => M, MD, K, caption: () => V.cap, loops: () => D.loops, step: () => D.i, taps: () => V.taps, lastTap: () => V.lastTap || null,
  state: () => ({ height: M.height, yaw: M.yaw, pitch: M.pitch, roll: M.roll, mood: M.mood, target: M.target ? { x: M.target.x, y: M.target.y, z: M.target.z } : null, low: M.low, floor: M.floor, acts: M.acts, log: M.log.slice() }),
  body: () => Object.assign({ k: V.k, ri: V.ri }, B),
  /* measured on the drawn scene: where the head node is, which way its face points, how many tubes there are and where their tops stand */
  drawn: () => { if (!V.ready) return null; V.node.updateMatrixWorld(true); const p = new T.Vector3().setFromMatrixPosition(V.hd.matrixWorld), f = new T.Vector3(0, 0, 1).transformDirection(V.hd.matrixWorld), tops = V.tubes.map(t => new T.Vector3().setFromMatrixPosition(t.matrixWorld).y); let o = V.neck, top = null; while (o) { top = o; o = o.parent; }
    return { head: [p.x, p.y, p.z], face: [f.x, f.y, f.z], tubes: V.tubes.length, tops, lens: !!(V.lens && V.lens.parent === V.hd), inScene: !!(top && top.isScene), rigHead: !V.own, tris: trisOf(V.neck) + trisOf(V.lens), visible: V.node.visible && V.neck.visible }; },
  screenOf: (x, y, z) => { const c = V.cam3; if (!c) return null; const v = new T.Vector3(x, y, z).project(c), el = document.querySelector('canvas'), r = el.getBoundingClientRect(); return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height, front: v.z < 1 }; },
  groundAt: (cx, cy) => groundAt(cx, cy), site: () => D.site, H: (x, z) => H(x, z)
};
})(typeof window !== 'undefined' ? window : globalThis);
